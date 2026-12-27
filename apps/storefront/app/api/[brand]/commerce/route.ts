import { NextRequest, NextResponse } from "next/server";
import { isBrandSlug } from "@/lib/brands";
import { CommerceError, completeOrder, createCart, getCart, mutateCart, productByHandle, shippingOptions } from "@/lib/medusa";
import { available, validQuantity } from "@/lib/format";
import type { Address, Cart } from "@/lib/types";
import {makeSession,readSession,signingSecret} from "@/lib/session";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
function diagnostic(status:number):string {
  if(status===400)return "invalid_request";
  if(status===403)return "forbidden";
  if(status===404)return "not_found";
  if(status===409)return "cart_conflict";
  if(status===413)return "payload_too_large";
  if(status===429)return "rate_limited";
  if(status>=500)return "service_unavailable";
  return "commerce_rejected";
}
const idOk=(v:unknown):v is string=>typeof v==="string"&&/^[a-zA-Z0-9_-]{1,150}$/.test(v);
function value(v:unknown,max=120):string { if(typeof v!=="string"||!v.trim()||v.trim().length>max)throw new CommerceError(400,"Please provide all required checkout fields.");return v.trim();}
function address(data:Record<string,unknown>):Address{
  return {first_name:value(data.first_name),last_name:value(data.last_name),address_1:value(data.address_1,180),address_2:typeof data.address_2==="string"?data.address_2.slice(0,120):"",
    city:value(data.city),postal_code:value(data.postal_code,20),country_code:"fr",phone:typeof data.phone==="string"?data.phone.slice(0,40):""}
}
export async function POST(req:NextRequest,{params}:{params:Promise<{brand:string}>}){
  const {brand}=await params;
  if(!isBrandSlug(brand))return NextResponse.json({error:"Unknown brand.",diagnostic_code:"unknown_brand"},{status:404});
  const slug=brand;
  // JSON-only, same-origin mutation surface; cart and order IDs live in HttpOnly brand-scoped cookies.
  const content=req.headers.get("content-type")||"";
  if(!content.startsWith("application/json"))return NextResponse.json({error:"JSON required.",diagnostic_code:"json_required"},{status:415});
  const origin=req.headers.get("origin");
  const expectedHost=req.headers.get("x-forwarded-host")||req.headers.get("host")||req.nextUrl.host;
  if(origin){
    try{if(new URL(origin).host!==expectedHost)return NextResponse.json({error:"Cross-origin request rejected.",diagnostic_code:"origin_mismatch"},{status:403});}
    catch{return NextResponse.json({error:"Invalid origin.",diagnostic_code:"invalid_origin"},{status:403});}
  }
  const cartName=`cart_${brand}`,orderName=`order_${brand}`;
  let secret:string;
  try {secret=signingSecret()}catch{return NextResponse.json({error:"Storefront sessions are not configured.",diagnostic_code:"session_configuration"},{status:503});}
  let cart:Cart|null=null, cartId=readSession(req.cookies.get(cartName)?.value,brand,"cart",secret);
  const options={httpOnly:true,sameSite:"strict" as const,secure:process.env.STOREFRONT_SECURE_COOKIE==="true",path:"/",maxAge:60*60*24*7};
  function result(payload:unknown,replaceCart?:string,clearCart=false,orderId?:string){
    const res=NextResponse.json(payload,{headers:{"Cache-Control":"no-store"}});
    if(replaceCart)res.cookies.set(cartName,makeSession(slug,"cart",replaceCart,secret),options);
    if(clearCart)res.cookies.set(cartName,"",{...options,maxAge:0});
    if(orderId)res.cookies.set(orderName,makeSession(slug,"order",orderId,secret),options);
    return res;
  }
  try{
    if((await req.clone().text()).length>8192)throw new CommerceError(413,"Request too large.");
    const body=await req.json() as Record<string,unknown>;
    const action=body.action;
    if(cartId&&idOk(cartId)){
      try{cart=await getCart(brand,cartId);}
      catch(e){if(e instanceof CommerceError&&e.status===404){cart=null;cartId=undefined;}else throw e;}
    }
    if(action==="get")return result({cart},undefined,!cart);
    if(action==="add"){
      if(!idOk(body.variantId)||!validQuantity(body.quantity)||typeof body.handle!=="string")throw new CommerceError(400,"Invalid item selection.");
      const product=await productByHandle(brand,body.handle);
      const variant=product?.variants?.find(v=>v.id===body.variantId);
      if(!variant||!available(variant))throw new CommerceError(409,"This variant is not available.");
      if(!cart){cart=await createCart(brand);cartId=cart.id;}
      cart=await mutateCart(brand,cart.id,"/line-items",{variant_id:variant.id,quantity:body.quantity});
      return result({cart},cartId);
    }
    if(!cart)throw new CommerceError(409,"Your bag is empty or has expired.");
    switch(action){
      case "quantity":
      case "remove": {
        if(!idOk(body.lineId)||!cart.items?.some(i=>i.id===body.lineId))throw new CommerceError(400,"Invalid bag item.");
        if(action==="quantity"&&!validQuantity(body.quantity))throw new CommerceError(400,"Invalid quantity.");
        cart=await mutateCart(brand,cart.id,`/line-items/${body.lineId}`,{quantity:body.quantity},action==="remove"?"DELETE":"POST");
        return result({cart});
      }
      case "address": {
        const email=value(body.email,254);
        if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new CommerceError(400,"Enter a valid email address.");
        if(!body.address||typeof body.address!=="object")throw new CommerceError(400,"Enter a shipping address.");
        const shipping_address=address(body.address as Record<string,unknown>);
        cart=await mutateCart(brand,cart.id,"",{email,shipping_address,billing_address:shipping_address});
        return result({cart,...await shippingOptions(brand,cart.id)});
      }
      case "shipping-options":
        return result({cart,...await shippingOptions(brand,cart.id)});
      case "shipping": {
        if(!idOk(body.optionId))throw new CommerceError(400,"Select a shipping option.");
        const {shipping_options}=await shippingOptions(brand,cart.id);
        if(!shipping_options.some(s=>s.id===body.optionId))throw new CommerceError(400,"This shipping option is no longer available.");
        cart=await mutateCart(brand,cart.id,"/shipping-methods",{option_id:body.optionId});
        return result({cart});
      }
      case "complete":{
        if(body.confirmDemo!==true)throw new CommerceError(400,"Confirm that this is a simulated order.");
        if(!cart.email||!cart.shipping_address||!cart.shipping_methods?.length||!cart.items?.length)throw new CommerceError(400,"Complete the address and shipping steps first.");
        const order=await completeOrder(brand,cart);
        return result({order:{id:order.id,display_id:order.display_id,total:order.total,currency_code:order.currency_code,status:order.status}},undefined,true,order.id);
      }
      default:throw new CommerceError(400,"Unsupported commerce action.");
    }
  }catch(err){
    const status=err instanceof CommerceError?err.status:500;
    return NextResponse.json({error:err instanceof CommerceError?err.message:"Unable to process the request. Please try again.",diagnostic_code:diagnostic(status)},{status,headers:{"Cache-Control":"no-store"}});
  }
}

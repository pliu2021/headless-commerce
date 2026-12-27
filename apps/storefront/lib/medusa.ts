import "server-only";
import { BrandSlug, getBrand } from "./brands";
import type { Cart, Order, PaymentCollection, Product, Region, ShippingOption } from "./types";
const backend=()=>process.env.MEDUSA_BACKEND_URL?.replace(/\/$/,"")||"http://127.0.0.1:9000";
export class CommerceError extends Error {
  constructor(public status:number,message:string) { super(message); this.name="CommerceError"; }
}
export function keyFor(brand:BrandSlug) {
  return process.env[`MEDUSA_PUBLISHABLE_KEY_${brand.toUpperCase()}`]||process.env.MEDUSA_PUBLISHABLE_KEY;
}
export async function medusa<T>(brand:BrandSlug,path:string,init?:RequestInit):Promise<T> {
  const key=keyFor(brand);
  if(!key)throw new CommerceError(503,"Commerce connection has not been configured.");
  const hdr= new Headers(init?.headers);
  hdr.set("x-publishable-api-key",key); hdr.set("accept","application/json");
  if(init?.body)hdr.set("content-type","application/json");
  let res: Response;
  try {
    res=await fetch(backend()+path,{...init,headers:hdr,cache:"no-store",signal:AbortSignal.timeout(12000)});
  }catch{throw new CommerceError(503,"Commerce service is temporarily unavailable.");}
  let json: {message?:string;type?:string} & T;
  try {json=await res.json();}catch{throw new CommerceError(res.status>=400?res.status:502,"Unexpected response from the commerce service.");}
  if(!res.ok){
    if(res.status>=500)throw new CommerceError(503,"Commerce service is temporarily unavailable.");
    throw new CommerceError(res.status, json.message?.slice(0,200)||"Commerce service rejected this request.");
  }
  return json;
}
export async function regionFor(brand:BrandSlug):Promise<Region>{
  const {regions}=await medusa<{regions:Region[]}>(brand,"/store/regions?limit=100");
  const explicit=process.env.MEDUSA_REGION_ID;
  const region=regions.find(r=>explicit ? r.id===explicit : r.currency_code.toLowerCase()==="eur"&&r.countries?.some(c=>c.iso_2.toLowerCase()==="fr"));
  if(!region)throw new CommerceError(503,"France/EUR region is not configured in Medusa.");
  return region;
}
export const PRODUCT_FIELDS="+metadata,+variants.calculated_price,+variants.inventory_quantity";
export async function catalog(brand:BrandSlug):Promise<{products:Product[];region:Region}>{
  const region=await regionFor(brand);
  const qs=new URLSearchParams({region_id:region.id,country_code:"fr",limit:"100",fields:PRODUCT_FIELDS});
  const result=await medusa<{products:Product[]}>(brand,`/store/products?${qs}`);
  const order=getBrand(brand).visuals.map(v=>v.handle);
  const products=result.products.filter(p=>order.includes(p.handle)).sort((a,b)=>order.indexOf(a.handle)-order.indexOf(b.handle));
  return {products,region};
}
export async function productByHandle(brand:BrandSlug,handle:string) {
  if(!getBrand(brand).visuals.some(v=>v.handle===handle))return null;
  const {products}=await catalog(brand); return products.find(p=>p.handle===handle)||null;
}
export const CART_FIELDS = "+items.total,+items.metadata";
export async function getCart(brand:BrandSlug,id:string):Promise<Cart>{
  const {cart}=await medusa<{cart:Cart}>(brand,`/store/carts/${encodeURIComponent(id)}?fields=${encodeURIComponent(CART_FIELDS)}`);
  if(cart.completed_at)throw new CommerceError(404,"This cart has been completed.");
  return cart;
}
export async function createCart(brand:BrandSlug){
  const region=await regionFor(brand);
  const sales_channel_id=process.env[`MEDUSA_SALES_CHANNEL_ID_${brand.toUpperCase()}`];
  const {cart}=await medusa<{cart:Cart}>(brand,"/store/carts",{method:"POST",body:JSON.stringify({region_id:region.id,...(sales_channel_id?{sales_channel_id}:{}),metadata:{demo_brand:brand}})});
  return cart;
}
export async function mutateCart(brand:BrandSlug,id:string,pathSuffix:string,payload:unknown,method="POST"){
  await medusa<unknown>(brand,`/store/carts/${encodeURIComponent(id)}${pathSuffix}`,{method,body:method==="DELETE"?undefined:JSON.stringify(payload)});
  return getCart(brand,id);
}
export function shippingOptions(brand:BrandSlug,id:string) {
  return medusa<{shipping_options:ShippingOption[]}>(brand,`/store/shipping-options?cart_id=${encodeURIComponent(id)}`);
}
export async function ensurePaymentCollection(brand:BrandSlug,cart:Cart):Promise<string> {
  if(cart.payment_collection?.id)return cart.payment_collection.id;
  const {payment_collection}=await medusa<{payment_collection:PaymentCollection}>(brand,"/store/payment-collections",{method:"POST",body:JSON.stringify({cart_id:cart.id})});
  return payment_collection.id;
}
export async function createPaymentSession(brand:BrandSlug,collection:string,providerId:string,data:Record<string,unknown>={}):Promise<PaymentCollection> {
  const {payment_collection}=await medusa<{payment_collection:PaymentCollection}>(brand,`/store/payment-collections/${encodeURIComponent(collection)}/payment-sessions`,{method:"POST",body:JSON.stringify({provider_id:providerId,data})});
  return payment_collection;
}
export async function completePreparedCart(brand:BrandSlug,cartId:string):Promise<Order> {
  const res=await medusa<{type:string;order?:Order;error?:{message?:string}}>(brand,`/store/carts/${encodeURIComponent(cartId)}/complete`,{method:"POST"});
  if(res.type!=="order"||!res.order)throw new CommerceError(409,res.error?.message?.slice(0,180)||"The cart could not be completed. Review checkout details.");
  return res.order;
}
export async function completeOrder(brand:BrandSlug,cart:Cart):Promise<Order> {
  const collection=await ensurePaymentCollection(brand,cart);
  // Development-only payment provider (Medusa internal system provider).
  if(!cart.payment_collection?.payment_sessions?.some(s=>s.provider_id==="pp_system_default")){
    await createPaymentSession(brand,collection,"pp_system_default");
  }
  return completePreparedCart(brand,cart.id);
}

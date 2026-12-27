"use client";
import {useState} from "react";
import Link from "next/link";
import type {Product,Variant} from "@/lib/types";
import {available,money} from "@/lib/format";
import {useCart} from "./cart-state";
import {Arrow} from "./chrome";
export function ProductBuy({product}:{product:Product}){
  const variants=product.variants||[];
  const [selection,setSelection]=useState(variants.find(available)?.id||variants[0]?.id||"");
  const [added,setAdded]=useState(false);
  const {brand,request,loading,ready,busy,error,clearError}=useCart();
  const v=variants.find(v=>v.id===selection);
  const canBuy=!!v&&available(v)&&typeof v.calculated_price?.calculated_amount==="number";
  const label=(v:Variant)=>v.title||v.options?.map(o=>o.value).join(" / ")||"Standard";
  async function add(){
    setAdded(false);clearError();if(!ready||busy||!canBuy||!v)return;
    try{await request({action:"add",handle:product.handle,variantId:v.id,quantity:1});setAdded(true);}catch{}
  }
  return <div className="product-buy" data-testid="product-purchase" data-cart-state={loading?"initializing":ready?"ready":"error"}>
    <div className="price" data-testid="detail-price">{money(v?.calculated_price?.calculated_amount,v?.calculated_price?.currency_code||"eur")}</div>
    <fieldset className="variant-fieldset" disabled={!ready||busy}><legend className="eyebrow">Select finish / colour</legend><div className="variant-row">
      {variants.map(variant=><label key={variant.id} className={`variant-choice ${selection===variant.id?"selected":""}`}><input type="radio" name="variant" value={variant.id} checked={selection===variant.id} onChange={()=>{setSelection(variant.id);setAdded(false);clearError();}} data-testid="variant-option"/>{label(variant)}</label>)}
    </div></fieldset>
    <p className={`stock-status ${canBuy?"in-stock":""}`} data-testid="inventory-status"><span className="dot"/>{canBuy?(typeof v.inventory_quantity==="number"&&v.inventory_quantity>0?`In stock · ${v.inventory_quantity} available`:"Available"):"Unavailable"}</p>
    <button className="primary-button full" disabled={!ready||!canBuy||busy} onClick={add} data-testid="add-to-cart">{loading?"Preparing bag…":busy?"Updating bag…":"Add to bag"}<Arrow/></button>
    {added&&<div className="add-success" role="status">Added to your bag. <Link href={`/${brand}/cart`}>View bag <Arrow/></Link></div>}
    {error&&<p className="error-message" role="alert">{error}</p>}
    {!loading&&!ready&&<button type="button" className="secondary-button" disabled={busy} onClick={()=>void request({action:"get"}).catch(()=>{})}>Retry bag connection</button>}
    <p className="muted fineprint">Test product only. Real checkout mechanics, simulated payment. Nothing will ship.</p>
  </div>
}

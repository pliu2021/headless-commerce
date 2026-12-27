"use client";
import {useState,type FormEvent} from "react";
import {useRouter} from "next/navigation";
import Link from "next/link";
import {useCart} from "./cart-state";
import {OrderSummary} from "./cart-view";
import {Arrow} from "./chrome";
import {readPersonalization} from "@/lib/liserelle-personalization";
import {money} from "@/lib/format";
import type {Address,ShippingOption} from "@/lib/types";
import type {PayPalMode} from "@/lib/paypal";
const emptyAddress:Address={first_name:"",last_name:"",address_1:"",address_2:"",city:"",postal_code:"",country_code:"fr",phone:""};
const testAddress:Address={first_name:"Demo",last_name:"Customer",address_1:"10 Rue de Démonstration",address_2:"",city:"Nantes",postal_code:"44000",country_code:"fr",phone:""};
export function CheckoutView({paypalMode}:{paypalMode?:PayPalMode}){
 const {brand,cart,loading,busy,error,request,clearError}=useCart();
 const router=useRouter();
 const fr=brand==="liserelle";
 const tr=(en:string,frText:string)=>fr?frText:en;
 const [fields,setFields]=useState<Address>(emptyAddress);
 const [email,setEmail]=useState("");
 const [step,setStep]=useState(1);
 const [shipping,setShipping]=useState<ShippingOption[]>([]);
 const [optionId,setOptionId]=useState("");
 const [confirm,setConfirm]=useState(false);
 const [paymentMethod,setPaymentMethod]=useState<"system"|"paypal">("system");
 const [placing,setPlacing]=useState(false);
 const [done,setDone]=useState(false);
 function change(k:keyof Address,v:string){setFields(f=>({...f,[k]:v}));}
 async function submitAddress(e:FormEvent){
  e.preventDefault();clearError();
  try{const data=await request({action:"address",email,address:fields});setShipping(data.shipping_options||[]);setOptionId(data.shipping_options?.[0]?.id||"");setStep(2);}catch{}
 }
 async function submitShipping(e:FormEvent){
  e.preventDefault();if(!optionId)return;clearError();
  try{await request({action:"shipping",optionId});setStep(3);}catch{}
 }
 async function complete(){
  if(!confirm||placing)return;
  setPlacing(true);clearError();
  try{
   if(paypalMode&&paymentMethod==="paypal"){
    const d=await request({action:"paypal-start",confirmDemo:true});
    // The BFF checks an exact sandbox or loopback origin, path and order token.
    if(d.approvalUrl)window.location.assign(d.approvalUrl);
    else throw new Error("PayPal sandbox approval destination is unavailable.");
   }else{
    const d=await request({action:"complete",confirmDemo:true});
    if(d.order){setDone(true);router.replace(`/${brand}/order/${d.order.id}`);}
   }
  }catch{setPlacing(false);}
 }
 if(loading)return <div className="status-panel" role="status">Loading checkout…</div>;
 if(done)return <div className="status-panel" role="status">Order created. Opening confirmation…</div>;
 if(!cart?.items?.length)return <div className="status-panel"><h2>No items to check out.</h2><Link href={`/${brand}/collection`} className="primary-button">Explore collection <Arrow/></Link></div>;
 return <div className="commerce-grid">
  <div className="checkout-main">
   <div className="demo-banner"><span className="dot"/><div><strong>Simulation environment</strong><p>Use fictional contact details. No real payment information is collected and nothing will ship.</p></div></div>
   <ol className="checkout-progress" aria-label="Checkout progress">{["Details","Delivery","Review"].map((v,i)=><li className={i+1===step?"current":i+1<step?"finished":""} key={v}><span>{i+1}</span>{v}</li>)}</ol>
   {step===1&&<form onSubmit={submitAddress} className="checkout-form">
    <div className="form-heading"><h2>{tr("Contact & delivery","Contact et livraison")}</h2><button className="text-link" type="button" onClick={()=>{setFields(testAddress);setEmail("guest@example.invalid");}} data-testid="fill-demo-details">{tr("Use demo details","Utiliser des coordonnées fictives")}</button></div>
    <label>{tr("Email address","E-mail de test")}<input name="email" type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="guest@example.invalid" data-testid="checkout-email"/></label>
    <div className="form-grid">
      <label>{tr("First name","Prénom")}<input name="first_name" data-testid="checkout-first-name" autoComplete="given-name" required value={fields.first_name} onChange={e=>change("first_name",e.target.value)}/></label>
      <label>{tr("Last name","Nom")}<input name="last_name" data-testid="checkout-last-name" autoComplete="family-name" required value={fields.last_name} onChange={e=>change("last_name",e.target.value)}/></label>
    </div>
    <label>{tr("Address","Adresse")}<input name="address_1" data-testid="checkout-address" autoComplete="address-line1" required value={fields.address_1} onChange={e=>change("address_1",e.target.value)}/></label>
    <label>Apartment, suite (optional)<input name="address_2" autoComplete="address-line2" value={fields.address_2} onChange={e=>change("address_2",e.target.value)}/></label>
    <div className="form-grid"><label>{tr("City","Ville")}<input name="city" data-testid="checkout-city" autoComplete="address-level2" required value={fields.city} onChange={e=>change("city",e.target.value)}/></label><label>{tr("Postal code","Code postal")}<input name="postal_code" data-testid="checkout-postal" autoComplete="postal-code" required value={fields.postal_code} onChange={e=>change("postal_code",e.target.value)}/></label></div>
    <label>{tr("Country","Pays")}<input value="France" readOnly name="country" data-testid="checkout-country" aria-label="Country, France only"/></label>
    <button type="submit" className="primary-button full" disabled={busy} data-testid="submit-address">{busy?tr("Checking delivery…","Vérification…"):tr("Continue to delivery","Continuer vers la livraison")}<Arrow/></button>
   </form>}
   {step===2&&<form className="checkout-form" onSubmit={submitShipping}>
      <div className="form-heading"><h2>{tr("Delivery","Livraison")}</h2><button type="button" className="text-link" onClick={()=>setStep(1)}>Edit details</button></div>
      {shipping.length? <fieldset><legend className="eyebrow">Available demo shipping options</legend>{shipping.map(o=><label key={o.id} className={`shipping-choice ${optionId===o.id?"selected":""}`}><input type="radio" name="shipping" value={o.id} checked={optionId===o.id} onChange={()=>setOptionId(o.id)} data-testid="shipping-option"/><span>{o.name}</span><strong>{money(o.amount??o.calculated_price?.calculated_amount,cart.currency_code)}</strong></label>)}</fieldset>:<p className="error-message">There are no shipping options for this address. Check the region setup.</p>}
      <button type="submit" className="primary-button full" disabled={busy||!optionId} data-testid="submit-shipping">{busy?"Updating…":"Review order"} <Arrow/></button>
   </form>}
   {step===3&&<div className="checkout-form">
      <div className="form-heading"><h2>{tr("Review & test payment","Vérification et paiement de test")}</h2><button className="text-link" onClick={()=>setStep(2)}>Edit delivery</button></div>
      <div className="review-block"><p className="eyebrow">Delivery</p><p>{fields.first_name} {fields.last_name}<br/>{fields.address_1}, {fields.postal_code} {fields.city}, France<br/>{email}</p></div>
      {fr&&<div className="review-block"><p className="eyebrow">Vos compositions</p>{cart.items?.map(line=>{const p=readPersonalization(line.metadata);return p?<p key={line.id}>{p.name} · Fil n° {p.thread} · Tissu {p.supplier_fabric_code} · Qté : {line.quantity}</p>:null})}</div>}
      <div className="review-block">
       <p className="eyebrow">{tr("Payment provider","Mode de paiement de test")}</p>
       {paypalMode?<fieldset>
        <legend className="fineprint muted">Choose a simulated payment method.</legend>
        <label className="shipping-choice"><input type="radio" name="payment" value="system" checked={paymentMethod==="system"} onChange={()=>{setPaymentMethod("system");setConfirm(false);}} data-testid="payment-system"/><span>Medusa system / manual payment</span></label>
        <label className="shipping-choice"><input type="radio" name="payment" value="paypal" checked={paymentMethod==="paypal"} onChange={()=>{setPaymentMethod("paypal");setConfirm(false);}} data-testid="payment-paypal"/><span>PayPal {paypalMode==="mock"?"local simulator":"sandbox test"}</span></label>
       </fieldset>:<p>Medusa system / manual payment</p>}
       {paymentMethod==="paypal"&&paypalMode
        ?<p className="fineprint muted" data-testid="paypal-disclaimer">{paypalMode==="mock"?"Local PayPal API simulator only; no external PayPal request.":"Official PayPal sandbox only; use a sandbox buyer identity, never your real PayPal login."} No real charge or shipment.</p>
        :<p className="fineprint muted">No charge, card, bank details or external provider.</p>}
      </div>
      <label className="confirm-demo"><input type="checkbox" checked={confirm} onChange={e=>setConfirm(e.target.checked)} data-testid="confirm-demo"/><span>I understand this will create a simulated order in the development database, with no real payment or shipment.</span></label>
      <button className="primary-button full" disabled={!confirm||busy||placing} onClick={complete} data-testid="place-demo-order">{paymentMethod==="paypal"&&paypalMode?(placing?"Opening sandbox approval…":"Continue to PayPal test"):(placing?"Creating order…":"Place simulated order")} <Arrow/></button>
   </div>}
   {error&&<p role="alert" className="error-message">{error}</p>}
  </div>
  <OrderSummary cart={cart} checkout/>
 </div>
}

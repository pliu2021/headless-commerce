"use client";
import {useState} from "react";
import {readPersonalization,validateName,THREADS,MAX_QUANTITY,type ThreadId} from "@/lib/liserelle-personalization";
import Link from "next/link";
import {useCart} from "./cart-state";
import {visualFor} from "@/lib/brands";
import {money,itemTotal} from "@/lib/format";
import type {Cart,LineItem} from "@/lib/types";
import {ProductArt} from "./catalog";
import {Arrow} from "./chrome";

export function OrderSummary({cart,checkout=false}:{cart:Cart;checkout?:boolean}){
 const {brand}=useCart();
 const fr=brand==="liserelle";
 return <aside className="summary-card" aria-label="Order summary">
   <h2>{fr?"Récapitulatif":"Summary"}</h2>
   <div className="summary-row"><span>{fr?"Sous-total":"Subtotal"}</span><span data-testid="cart-subtotal">{money(cart.item_subtotal??cart.subtotal,cart.currency_code)}</span></div>
   <div className="summary-row"><span>{fr?"Livraison":"Shipping"}</span><span>{cart.shipping_methods?.length?money(cart.shipping_total,cart.currency_code):(fr?"À la commande":"At checkout")}</span></div>
   {Boolean(cart.tax_total)&&<div className="summary-row"><span>Tax</span><span>{money(cart.tax_total,cart.currency_code)}</span></div>}
   {Boolean(cart.discount_total)&&<div className="summary-row"><span>Discount</span><span>−{money(cart.discount_total,cart.currency_code)}</span></div>}
   <div className="summary-row summary-total"><span>Total</span><span data-testid="cart-total">{money(cart.total,cart.currency_code)}</span></div>
   {!checkout&&<Link className="primary-button full" href={`/${brand}/checkout`} data-testid="checkout-link">{fr?"Continuer vers la commande":"Continue to checkout"} <Arrow/></Link>}
   <p className="fineprint muted">Demo commerce. No real payment, shipping or shipment.</p>
 </aside>
}
function CartRow({item,currency}:{item:LineItem;currency:string}){
 const {brand,busy,request}=useCart();
 const visual=visualFor(brand,item.product_handle||item.product?.handle||"");
 const personal=brand==="liserelle"?readPersonalization(item.metadata):null;
 const [editing,setEditing]=useState(false),[name,setName]=useState(personal?.name||""),[thread,setThread]=useState<ThreadId>(personal?.thread||"9");
 async function save(){try{await request({action:"personalize",lineId:item.id,quantity:item.quantity,personalization:{name,thread,fabric:"rose"}});setEditing(false)}catch{}}

 async function update(quantity:number){try{await request({action:"quantity",lineId:item.id,quantity})}catch{}}
 async function remove(){try{await request({action:"remove",lineId:item.id})}catch{}}
 return <article className="cart-row" data-testid="cart-item">
   {visual&&<div className="cart-art"><ProductArt art={visual.art} alt={visual.alt}/></div>}
   <div className="cart-product">
     <h2>{item.product_title||item.title}</h2><p className="muted">{item.variant_title}</p>
     {personal&&<><p className="personalization-details" data-testid="personalization-details">Prénom : {personal.name} · Rose rayé ({personal.supplier_fabric_code}) · Fil n° {personal.thread} ({personal.supplier_thread_code})</p><button className="remove-button" type="button" disabled={busy} onClick={()=>{setName(personal.name);setThread(personal.thread);setEditing(!editing)}} data-testid="personalize-edit">{editing?"Annuler":"Modifier"}</button>{editing&&<div className="liserelle-edit"><label>Prénom<input value={name} onChange={e=>setName(e.target.value)} maxLength={128} data-testid="edit-name" aria-invalid={!validateName(name).valid}/></label><label>Couleur du fil<select value={thread} onChange={e=>setThread(e.target.value as ThreadId)} data-testid="edit-thread">{Object.entries(THREADS).map(([k,v])=><option key={k} value={k}>N° {k} · {v.label}</option>)}</select></label><button className="primary-button" disabled={busy||!validateName(name).valid} onClick={()=>void save()} data-testid="personalize-save">Enregistrer</button></div>}</>}

     <div className="quantity-controls">
       <div className="quantity-stepper"><button aria-label="Decrease quantity" disabled={busy||item.quantity<=1} onClick={()=>update(item.quantity-1)} data-testid="quantity-decrease">−</button><span data-testid="line-quantity">{item.quantity}</span><button aria-label="Increase quantity" disabled={busy||item.quantity>=(brand==="liserelle"?MAX_QUANTITY:99)} onClick={()=>update(item.quantity+1)} data-testid="quantity-increase">+</button></div>
       <button className="remove-button" disabled={busy} onClick={remove} data-testid="remove-item">{brand==="liserelle"?"Retirer":"Remove"}</button>
     </div>
   </div>
   <span className="line-price" data-testid="line-total">{money(item.total??item.subtotal??itemTotal(item.quantity,item.unit_price),currency)}</span>
 </article>
}
export function CartView(){
 const {brand,cart,loading,error,request}=useCart();
 if(loading)return <div className="status-panel" role="status">Loading your bag…</div>;
 if(error&&!cart)return <div className="status-panel"><p className="error-message" role="alert">{error}</p><button className="secondary-button" onClick={()=>void request({action:"get"}).catch(()=>{})}>Try again</button></div>;
 if(!cart?.items?.length)return <div className="status-panel"><h2>Your bag is empty.</h2><p>Find something that belongs with you.</p><Link className="primary-button" href={`/${brand}/collection`}>Discover collection <Arrow/></Link></div>;
 return <div className="commerce-grid"><div className="cart-lines">{cart.items.map(i=><CartRow key={i.id} item={i} currency={cart.currency_code}/>)}{error&&<p className="error-message" role="alert">{error}</p>}</div><OrderSummary cart={cart}/></div>
}

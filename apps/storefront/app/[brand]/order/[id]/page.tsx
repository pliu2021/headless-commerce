import {notFound} from "next/navigation";
import {cookies} from "next/headers";
import Link from "next/link";
import type {Metadata} from "next";
import type {Order} from "@/lib/types";
import {medusa} from "@/lib/medusa";
import {isBrandSlug} from "@/lib/brands";
import {readPersonalization} from "@/lib/liserelle-personalization";
import {money} from "@/lib/format";
import {Arrow} from "@/components/chrome";
import {readSession,signingSecret} from "@/lib/session";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Order confirmation",robots:{index:false,follow:false,nocache:true}};
export default async function Confirmation({params}:{params:Promise<{brand:string;id:string}>}){
 const {brand,id}=await params;if(!isBrandSlug(brand)||!/^order_[a-zA-Z0-9_-]+$/.test(id))notFound();
 // Only the order ID issued to this browser after successful completion is allowed.
 const jar=await cookies();let allowed:string|undefined;try{allowed=readSession(jar.get(`order_${brand}`)?.value,brand,"order",signingSecret());}catch{}if(allowed!==id)notFound();
 let order:Order|undefined;
 try{({order}=await medusa<{order:Order}>(brand,`/store/orders/${encodeURIComponent(id)}?fields=${encodeURIComponent("+payment_status,+items.metadata")}`));}catch{}
 return <section className="section-wrap confirmation-page" data-testid="order-confirmation">
  <div className="confirmation-mark" aria-hidden="true">✓</div><p className="eyebrow">Simulated order confirmed</p>
  <h1>Thank you.</h1><p className="confirmation-lead">Your order was created in the development commerce database.</p>
  <div className="confirmation-details"><span className="eyebrow">Order reference</span><strong data-testid="order-id">{id}</strong>{order?.display_id&&<p>Order #{order.display_id}</p>}{order?.total!==undefined&&<p data-testid="order-total">Total: {money(order.total,order.currency_code)}</p>}</div>
  {!order&&<p className="notice">The order was created successfully; additional details are temporarily unavailable.</p>}
  {brand==="liserelle"&&order?.items?.map(line=>{const p=readPersonalization(line.metadata);return p?<p key={line.id} data-testid="order-personalization">Prénom : {p.name} · Fil n° {p.thread} · Tissu {p.supplier_fabric_code} · Qté : {line.quantity}</p>:null})}
  <p>No money was charged, and nothing will be shipped.</p>
  {process.env.INVOICE_PREVIEW_ENABLED==="1"&&brand==="liserelle"&&order?.payment_status==="authorized"&&<p data-testid="invoice-pending">Facture de test disponible après capture simulée.</p>}
  {process.env.INVOICE_PREVIEW_ENABLED==="1"&&order&&(brand!=="liserelle"||["captured","refunded","partially_refunded"].includes(order.payment_status||""))&&<p><a href={`/api/${brand}/invoice/${id}`} data-testid="invoice-download" className="primary-button" download>Télécharger la facture commerciale (TEST)</a></p>}
  <Link href={`/${brand}/collection`} className="primary-button">Return to the collection <Arrow/></Link>
 </section>
}

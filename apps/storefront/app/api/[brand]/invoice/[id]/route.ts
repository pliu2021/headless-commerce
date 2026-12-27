import {NextRequest,NextResponse} from "next/server";
import {isBrandSlug} from "@/lib/brands";
import {medusa,CommerceError} from "@/lib/medusa";
import {readSession,signingSecret} from "@/lib/session";
import {invoiceConfig,InvoiceError,isInvoiceOrderId,type InvoiceOrder} from "@/lib/invoice-model";
import {invoiceStoreDir,issueInvoice} from "@/lib/invoice-store";
export const dynamic="force-dynamic";
export const runtime="nodejs";
const headers={"Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"};
const fail=(status:number,error:string)=>NextResponse.json({error},{status,headers});
export async function GET(req:NextRequest,{params}:{params:Promise<{brand:string;id:string}>}){
 const {brand,id}=await params;
 if(!isBrandSlug(brand)||!isInvoiceOrderId(id))return fail(404,"Document indisponible.");
 // Do not fetch order data or the persisted document until owner session matches.
 try{if(readSession(req.cookies.get("order_"+brand)?.value,brand,"order",signingSecret())!==id)return fail(404,"Document indisponible.")}catch{return fail(404,"Document indisponible.")}
 if(process.env.INVOICE_PREVIEW_ENABLED!=="1")return fail(404,"Document indisponible.");
 try{
  const cfg=invoiceConfig(),dir=invoiceStoreDir();
  const record=await issueInvoice(dir,brand,id,cfg,async()=>{
   const fields="+sales_channel_id,+payment_status,+items.metadata,+items.product_handle,+items.total,+items.tax_total,+items.discount_total,+items.is_tax_inclusive,+shipping_methods.total,+shipping_methods.tax_total,+shipping_methods.discount_total,+shipping_methods.is_tax_inclusive";
   const {order}=await medusa<{order:InvoiceOrder}>(brand,"/store/orders/"+encodeURIComponent(id)+"?fields="+encodeURIComponent(fields));
   const channel=process.env["MEDUSA_SALES_CHANNEL_ID_"+brand.toUpperCase()];
   if(!channel||order.sales_channel_id!==channel||order.id!==id)throw new CommerceError(404,"Document indisponible.");
   return order;
  });
  return new NextResponse(new Uint8Array(Buffer.from(record.pdf,"base64")),{status:200,headers:{...headers,"Content-Type":"application/pdf","Content-Disposition":'attachment; filename="'+record.invoice.number+'.pdf"'}});
 }catch(e){
  // Diagnostics deliberately omit order identifiers, addresses and exception text.
  if(e instanceof InvoiceError)console.warn("invoice preview rejected",e.code);
  else console.warn("invoice preview unavailable");
  if(e instanceof CommerceError&&e.status===404)return fail(404,"Document indisponible.");
  if(e instanceof InvoiceError&&["order_not_issuable","unsupported_adjustment","tax_mismatch","inconsistent_total"].includes(e.code))return fail(409,"Ce document de test ne peut pas être émis pour cette commande.");
  return fail(503,"Génération temporairement indisponible.");
 }
}

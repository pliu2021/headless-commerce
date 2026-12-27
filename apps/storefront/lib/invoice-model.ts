import {LISERELLE_HANDLE,readPersonalization} from "./liserelle-personalization.ts";
// Explicitly test-only commercial invoice domain. No tax inference or real tax invoice.
export type TaxMode="import_due"|"fr_vat_collected";
type Address={first_name?:string;last_name?:string;company?:string;address_1?:string;address_2?:string;city?:string;postal_code?:string;country_code?:string;province?:string};
type TaxLine={rate:number};
type OrderLine={id:string;title?:string;product_title?:string;product_handle?:string;variant_title?:string;metadata?:unknown;quantity?:number;unit_price?:number;amount?:number;total?:number;tax_total?:number;discount_total?:number;is_tax_inclusive?:boolean;tax_lines?:TaxLine[];name?:string};
export type InvoiceOrder={id:string;display_id?:number;currency_code:string;created_at:string;status?:string;payment_status?:string;sales_channel_id?:string;total:number;tax_total:number;discount_total:number;credit_line_total?:number;original_total?:number;billing_address?:Address|null;shipping_address?:Address|null;items?:OrderLine[];shipping_methods?:OrderLine[]};
export type InvoiceConfig={sellerName:string;sellerAddress:string[];registrationReference?:string;taxMode:TaxMode};
export type InvoiceLine={description:string;quantity:number;unitPrice:number;unitPriceIncludesTax:boolean;net:number;tax:number;gross:number;rate:number|null};
export type Invoice={version:1;preview:true;number:string;orderId:string;orderDisplayId:number|null;brand:string;issuedAt:string;orderedAt:string;currency:"EUR";seller:InvoiceConfig;buyer:string[];lines:InvoiceLine[];net:number;tax:number;gross:number;taxNotice:string};
export class InvoiceError extends Error{readonly code:string;constructor(code:string,message:string){super(message);this.name="InvoiceError";this.code=code}}
const safeOrder=/^order_[A-Za-z0-9_-]{1,140}$/;
export function isInvoiceOrderId(id:string){return safeOrder.test(id)}
export function isInvoiceBrand(brand:string){return /^[a-z][a-z0-9-]{0,39}$/.test(brand)}
const error=(code:string,message:string):never=>{throw new InvoiceError(code,message)};
export function text(value:unknown,label:string,max=180):string{
 if(typeof value!=="string"||!value.trim()||value.trim().length>max||/[\u0000-\u001f\u007f]/.test(value))return error("invalid_data",label+" manquant ou invalide");
 return value.trim();
}
function optional(value:unknown,label:string,max=180){return typeof value==="string"&&value.trim()?text(value,label,max):""}
export function cents(value:unknown,label:string):number{
 // Medusa stores major amounts; fractional computed taxes are rounded for document cents.
 if(typeof value!=="number"||!Number.isFinite(value)||value<0||value>1e9)return error("invalid_data",label+" invalide");
 return Math.round((value+Number.EPSILON)*100);
}
export function vatFromGross(grossCents:number,rate:number){
 if(!Number.isSafeInteger(grossCents)||grossCents<0||!Number.isFinite(rate)||rate<=0||rate>100)return error("invalid_tax","TVA invalide");
 const net=Math.round(grossCents*100/(100+rate));return {net,tax:grossCents-net};
}
export function invoiceConfig(env:Record<string,string|undefined>=process.env):InvoiceConfig{
 if(env.INVOICE_PREVIEW_ENABLED!=="1")return error("disabled","La génération de factures de test est désactivée");
 const taxMode=env.INVOICE_TAX_MODE;
 if(taxMode!=="import_due"&&taxMode!=="fr_vat_collected")return error("tax_configuration","Régime fiscal explicite requis");
 let address:unknown;try{address=JSON.parse(env.INVOICE_SELLER_ADDRESS_LINES||"")}catch{return error("seller_configuration","Adresse vendeur requise")}
 if(!Array.isArray(address)||address.length<1||address.length>6)return error("seller_configuration","Adresse vendeur invalide");
 return {sellerName:text(env.INVOICE_SELLER_NAME,"Nom légal vendeur"),sellerAddress:address.map(v=>text(v,"Adresse vendeur")),registrationReference:optional(env.INVOICE_SELLER_REGISTRATION_REFERENCE,"Référence d'immatriculation"),taxMode};
}
function billing(a:Address|null|undefined):string[]{
 if(!a)return error("invalid_data","Adresse de facturation manquante");
 const cc=text(a.country_code,"Pays").toLowerCase();
 if(cc!=="fr")return error("unsupported_destination","Cette prévisualisation est limitée à la France");
 return [optional(a.company,"Société"),text(a.first_name,"Prénom")+" "+text(a.last_name,"Nom"),text(a.address_1,"Adresse"),optional(a.address_2,"Complément"),text(a.postal_code,"Code postal")+" "+text(a.city,"Ville"),optional(a.province,"Région"),"FRANCE"].filter(Boolean);
}
function formatDate(value:string,label:string){const d=new Date(value);if(!Number.isFinite(d.valueOf()))return error("invalid_data",label+" invalide");return d.toISOString()}
function normalizeLine(line:OrderLine,mode:TaxMode,brand:string,shipping=false):InvoiceLine{
 const quantity=shipping?1:line.quantity;
 if(typeof quantity!=="number"||!Number.isSafeInteger(quantity)||quantity<=0||quantity>100000)return error("invalid_data","Quantité invalide");
 let description=shipping?"Livraison - "+text(line.name,"Transport"):text(line.product_title||line.title,"Article")+(line.variant_title&&line.variant_title!=="Default variant"?" / "+text(line.variant_title,"Variante"):"");
 if(brand==="liserelle"&&!shipping){
  const p=readPersonalization(line.metadata);
  if(line.product_handle!==LISERELLE_HANDLE||!p)return error("invalid_data","Composition de commande manquante ou invalide");
  description+=" | Prénom : "+p.name+" | Fil n° "+p.thread+" ("+p.supplier_thread_code+") | Tissu : "+p.supplier_fabric_code;
 }
 const gross=cents(line.total,"Total ligne"),tax=cents(line.tax_total,"TVA ligne");
 if(tax>gross)return error("inconsistent_total","TVA supérieure au total");
 if(cents(line.discount_total??0,"Remise ligne")!==0)return error("unsupported_adjustment","Remises non prises en charge pour cette version");
 const unitPrice=cents(shipping?line.amount:line.unit_price,"Prix unitaire");
 const net=gross-tax;
 const includesTax=line.is_tax_inclusive===true;
 if((includesTax?gross:net)!==unitPrice*quantity)return error("inconsistent_total","Le prix unitaire et la quantité ne concordent pas");
 if(mode==="import_due"){
  if(tax!==0)return error("tax_mismatch","Le régime sans TVA perçue ne correspond pas à la commande");
  return {description,quantity,unitPrice,unitPriceIncludesTax:includesTax,net,tax,gross,rate:null};
 }
 // The preview supports a single explicit 20% French VAT rate, never guesses it.
 if(!Array.isArray(line.tax_lines)||line.tax_lines.length!==1||line.tax_lines[0].rate!==20)
   return error("tax_mismatch","La commande doit comporter une ligne de TVA française à 20 %");
 const expected=vatFromGross(gross,20);
 if(Math.abs(expected.tax-tax)>1||Math.abs(expected.net-net)>1)return error("tax_mismatch","La taxe stockée ne concorde pas au taux configuré");
 return {description,quantity,unitPrice,unitPriceIncludesTax:includesTax,net,tax,gross,rate:20};
}
export function createInvoice(order:InvoiceOrder,brand:string,cfg:InvoiceConfig,now=new Date()):Invoice{
 if(!isInvoiceOrderId(order.id)||!isInvoiceBrand(brand))return error("invalid_data","Référence commande invalide");
 if(order.currency_code?.toLowerCase()!=="eur")return error("unsupported_currency","EUR requis");
 // Authorised/captured system orders only. Cancellation/refund before the first
 // document is blocked. After issuance the stored original remains immutable.
 if(order.status==="canceled"||order.status==="cancelled"||!["authorized","captured"].includes(order.payment_status||""))
   return error("order_not_issuable","Commande non autorisée, annulée ou remboursée");
 if(brand==="liserelle"&&order.payment_status!=="captured")return error("order_not_issuable","La capture de test est requise avant la facture LISERELLE");
 if(cents(order.credit_line_total??0,"Avoir")!==0||cents(order.discount_total,"Remise")!==0)
   return error("unsupported_adjustment","Avoirs/remises non pris en charge");
 const gross=cents(order.total,"Total"),tax=cents(order.tax_total,"TVA");
 if(order.original_total!==undefined&&cents(order.original_total,"Total original")!==gross)
   return error("unsupported_adjustment","Commande modifiée après création");
 if(!order.items?.length||order.items.length>200||!order.shipping_methods?.length)return error("invalid_data","Lignes de commande manquantes");
 const lines=[...order.items.map(l=>normalizeLine(l,cfg.taxMode,brand)),...order.shipping_methods.map(l=>normalizeLine(l,cfg.taxMode,brand,true))];
 const sum=(field:"net"|"tax"|"gross")=>lines.reduce((n,l)=>n+l[field],0);
 if(sum("gross")!==gross||sum("tax")!==tax||sum("net")+tax!==gross)return error("inconsistent_total","Le total des lignes ne concorde pas à la commande");
 if(cfg.taxMode==="fr_vat_collected"&&tax<=0)return error("tax_mismatch","Aucune TVA perçue dans la commande");
 const orderedAt=formatDate(order.created_at,"Date commande"),issuedAt=formatDate(now.toISOString(),"Date émission");
 // Full globally unique Medusa ID, not an incrementing memory counter. This is
 // deliberately a TEST reference, not a statutory sequential invoice number.
 return {version:1,preview:true,number:"TEST-"+order.id,brand,orderId:order.id,orderDisplayId:order.display_id??null,issuedAt,orderedAt,currency:"EUR",seller:cfg,buyer:billing(order.billing_address),lines,net:sum("net"),tax,gross,
 taxNotice:cfg.taxMode==="fr_vat_collected"?"TVA française à 20 % selon les données de la commande de test. Aucune immatriculation fiscale vérifiée.":"TVA non perçue par le vendeur dans ce scénario. Taxes et droits d'importation éventuels selon le régime applicable; aucun montant d'importation certifié."};
}

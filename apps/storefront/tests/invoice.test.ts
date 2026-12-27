import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createInvoice,invoiceConfig,vatFromGross,type InvoiceConfig,type InvoiceOrder} from "../lib/invoice-model.ts";
import {renderInvoice} from "../lib/invoice-pdf.ts";
import {issueInvoice,readInvoice} from "../lib/invoice-store.ts";
const cfg:InvoiceConfig={sellerName:"Vendeur Exemple (TEST)",sellerAddress:["Adresse de démonstration","Ville Exemple"],taxMode:"fr_vat_collected"};
const order:InvoiceOrder={id:"order_test_vat",display_id:15,currency_code:"eur",created_at:"2026-12-27T09:00:00Z",status:"pending",payment_status:"captured",total:32.90,tax_total:5.48,discount_total:0,credit_line_total:0,original_total:32.90,billing_address:{first_name:"Démo",last_name:"Client",address_1:"1 Rue Exemple",postal_code:"44000",city:"Nantes",country_code:"fr"},items:[{id:"item_test",product_title:"Pochette test",quantity:1,unit_price:32.90,total:32.90,tax_total:5.48,discount_total:0,is_tax_inclusive:true,tax_lines:[{rate:20}]}],shipping_methods:[{id:"shipping_test",name:"Standard",amount:0,total:0,tax_total:0,discount_total:0,is_tax_inclusive:true,tax_lines:[{rate:20}]}]};
test("VAT inclusive 32.90 rounds exactly to 27.42 HT + 5.48 TVA",async()=>{
 assert.deepEqual(vatFromGross(3290,20),{net:2742,tax:548});
 const inv=createInvoice(order,"orvel",cfg);assert.equal(inv.net,2742);assert.equal(inv.tax,548);assert.equal(inv.gross,3290);assert.equal(inv.number,"TEST-order_test_vat");
 const pdf=await renderInvoice(inv);assert.equal(Buffer.from(pdf).subarray(0,5).toString(),"%PDF-");assert.ok(pdf.length>1500);
});
test("Explicit tax mode configuration; no invented exemption or mismatched tax",()=>{
 assert.throws(()=>invoiceConfig({}),/désactivée/);
 assert.throws(()=>invoiceConfig({INVOICE_PREVIEW_ENABLED:"1"}),/Régime fiscal/);
 assert.throws(()=>createInvoice(order,"orvel",{...cfg,taxMode:"import_due"}),/TVA/);
 const n={...order,total:32.90,original_total:32.90,tax_total:0,items:order.items!.map(l=>({...l,tax_total:0,tax_lines:[]})),shipping_methods:order.shipping_methods!.map(l=>({...l,tax_total:0,tax_lines:[]}))};
 const inv=createInvoice(n,"orvel",{...cfg,taxMode:"import_due"});assert.equal(inv.net,3290);assert.equal(inv.tax,0);assert.match(inv.taxNotice,/importation/);assert.doesNotMatch(inv.taxNotice,/exonér/);
});
test("Refuse refunded/canceled/unpaid, altered totals, wrong rate, discounts before issuance",()=>{
 for(const patch of [{payment_status:"refunded"},{status:"canceled"},{payment_status:"not_paid"},{credit_line_total:1},{discount_total:1},{total:33,original_total:33},{tax_total:5.49},{original_total:34},{currency_code:"usd"},{billing_address:null},{items:order.items!.map(l=>({...l,tax_lines:[{rate:10}]}))}]){
  assert.throws(()=>createInvoice({...order,...patch},"orvel",cfg));
 }
});
test("Concurrent retries persist immutable bytes; future refund doesn't rewrite original; isolated brand and invalid path",async()=>{
 const dir=await mkdtemp(join(tmpdir(),"invoice-test-"));try{
  const [a,b]=await Promise.all([issueInvoice(dir,"orvel",order.id,cfg,async()=>order),issueInvoice(dir,"orvel",order.id,cfg,async()=>order)]);
  assert.deepEqual(a,b);assert.equal((await readInvoice(dir,"orvel",order.id))?.pdf,a.pdf);
  const c=await issueInvoice(dir,"orvel",order.id,{...cfg,sellerName:"Changed"},async()=>{throw new Error("Refunded, original must not be reloaded")});assert.deepEqual(c,a);
  assert.equal(await readInvoice(dir,"veyrun",order.id),null);
  await assert.rejects(readInvoice(dir,"orvel","../x"));
  await assert.rejects(issueInvoice(dir,"orvel","order_refunded",cfg,async()=>({...order,id:"order_refunded",payment_status:"refunded"})));
  assert.equal(await readInvoice(dir,"orvel","order_refunded"),null);
 }finally{await rm(dir,{recursive:true,force:true})}
});

test("LISERELLE invoice requires captured payment and canonical per-line personalization",()=>{
 const base={...order,items:order.items!.map(l=>({...l,product_handle:"liserelle-personalized-pouch",metadata:{personalization:{schema_version:1,name:"Éléonore",thread:"26",supplier_thread_code:"Cotton thread color 26",supplier_fabric_code:"Red"}}}))};
 const inv=createInvoice(base,"liserelle",cfg);assert.match(inv.lines[0].description,/Éléonore/);assert.match(inv.lines[0].description,/Cotton thread color 26/);assert.match(inv.lines[0].description,/Red/);
 assert.throws(()=>createInvoice({...base,payment_status:"authorized"},"liserelle",cfg),/capture/);
 assert.throws(()=>createInvoice({...base,items:order.items},"liserelle",cfg),/Composition/);
});

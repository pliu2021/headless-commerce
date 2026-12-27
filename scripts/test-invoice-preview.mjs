// Local synthetic end-to-end: real Medusa/Next, real PDF, no external charge.
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
const front=process.env.INVOICE_TEST_FRONTEND||"http://127.0.0.1:3100",backend=process.env.MEDUSA_BACKEND_URL||"http://127.0.0.1:9100";
for(const url of [front,backend]){const u=new URL(url);assert.equal(u.protocol,"http:");assert.ok(["127.0.0.1","localhost"].includes(u.hostname),"loopback only");}
const seed=readFileSync(process.env.INVOICE_TEST_SEED_LOG||"apps/commerce/runtime/data/seed.log","utf8").split(/\r?\n/).find(l=>l.startsWith("DEMO_CONTRACT="));
const contract=JSON.parse(seed.slice("DEMO_CONTRACT=".length));const key=contract.publishable_keys.orvel;
const result={test_only:true,checks:[]};
const pass=(name,data={})=>{result.checks.push({name,passed:true,...data});console.log("PASS",name,JSON.stringify(data))};
const out=process.env.INVOICE_TEST_OUTPUT||".runtime/invoice-evidence";mkdirSync(out,{recursive:true});
let jar={},adminToken;
async function request(base,path,method="GET",body,headers={}){
 const response=await fetch(base+path,{method,headers:{...(body!==undefined?{"content-type":"application/json"}:{}),...headers},...(body!==undefined?{body:JSON.stringify(body)}:{})});
 return response;
}
async function json(response){const data=await response.json();assert.ok(response.ok,JSON.stringify({status:response.status,error:data.error||data.message}));return data}
async function shop(action,body={}){const res=await request(front,"/api/orvel/commerce","POST",{action,...body},{cookie:Object.entries(jar).map(([k,v])=>k+"="+v).join("; "),origin:front});for(const c of res.headers.getSetCookie()){const [k,v]=c.split(";")[0].split("=");jar[k]=v;}return json(res)}
async function admin(path,method="GET",body){return json(await request(backend,path,method,body,{...(adminToken?{authorization:"Bearer "+adminToken}:{})}))}
const invoicePath=id=>"/api/orvel/invoice/"+id;
const ownerCookie=()=> "order_orvel="+jar.order_orvel;
async function download(id,cookie=ownerCookie()){return request(front,invoicePath(id),"GET",undefined,{cookie})}
async function makeOrder(){
 jar={};
 const {products}=await json(await request(backend,"/store/products?region_id="+contract.region_id,"GET",undefined,{"x-publishable-api-key":key}));
 const product=products.find(p=>p.handle==="orvel-arc-one");assert.ok(product);
 await shop("add",{handle:product.handle,variantId:product.variants[0].id,quantity:1});
 const address={first_name:"Demo",last_name:"Buyer",address_1:"12 Test Street",city:"Nantes",postal_code:"44000",country_code:"fr"};
 const checkout=await shop("address",{email:"demo-invoice@example.invalid",address});const option=checkout.shipping_options.find(o=>o.name==="Standard Shipping");assert.ok(option);
 await shop("shipping",{optionId:option.id});const {order}=await shop("complete",{confirmDemo:true});assert.ok(jar.order_orvel&&order.id);
 return order;
}
async function refund(id){
 adminToken ||= (await admin("/auth/user/emailpass","POST",{email:process.env.MEDUSA_DEMO_ADMIN_EMAIL||"demo-admin@example.invalid",password:process.env.MEDUSA_DEMO_ADMIN_PASSWORD||"Demo-Only-Not-Production-2026!"})).token;
 const path="/admin/orders/"+id+"?fields=id,email,status,payment_status,*payment_collections.payments";
 const {order}=await admin(path);assert.equal(order.email,"demo-invoice@example.invalid");
 const pay=order.payment_collections.flatMap(p=>p.payments)[0];assert.equal(pay.provider_id,"pp_system_default");
 if(order.payment_status==="authorized")await admin("/admin/payments/"+pay.id+"/capture","POST",{});
 await admin("/admin/payments/"+pay.id+"/refund","POST",{});
 const refunded=(await admin(path)).order;assert.equal(refunded.payment_status,"refunded");
 return refunded.payment_status;
}
try{
 const order=await makeOrder();assert.equal(order.currency_code,"eur");assert.equal(order.total,357);
 pass("real Medusa system-order creation",{total:order.total,currency:order.currency_code});
 const owner=ownerCookie();const id=order.id;
 for(const [name,path,cookie] of [["no session",invoicePath(id),""],["forged order ID",invoicePath(id),"order_orvel="+id],["wrong order",invoicePath("order_other"),owner],["wrong brand","/api/veyrun/invoice/"+id,owner.replace("order_orvel","order_veyrun")],["tampered session",invoicePath(id),owner.slice(0,-3)+"AAA"]]){const r=await request(front,path,"GET",undefined,{cookie});assert.equal(r.status,404,name);pass(name+" denied");}
 const [a,b]=await Promise.all([download(id),download(id)]);assert.equal(a.status,200,await (a.status===200?Promise.resolve(""):a.text()));assert.equal(b.status,200);assert.equal(a.headers.get("content-type"),"application/pdf");assert.match(a.headers.get("cache-control"),/no-store/);assert.match(a.headers.get("content-disposition"),/attachment/);
 const bytes=Buffer.from(await a.arrayBuffer()),other=Buffer.from(await b.arrayBuffer());assert.deepEqual(bytes,other);assert.equal(bytes.subarray(0,5).toString(),"%PDF-");const sha=createHash("sha256").update(bytes).digest("hex");const pdf=out+"/invoice-real-order.pdf";writeFileSync(pdf,bytes);
 const text=execFileSync("pdftotext",["-layout",pdf,"-"],{encoding:"utf8"});for(const token of ["SPÉCIMEN TEST","FACTURE COMMERCIALE","Demo Buyer","357,00 EUR","TVA non perçue","12 Test Street"])assert.ok(text.includes(token),token);
 assert.ok(text.includes("349,00 EUR")&&text.includes("8,00 EUR"));pass("actual PDF text and amount reconciliation",{gross:357,net:357,tax:0,shipping:8,pdf_sha256:sha,pdf_bytes:bytes.length});
 pass("parallel retries are byte-identical");
 assert.equal(await refund(id),"refunded");const r=await download(id);assert.equal(r.status,200);assert.deepEqual(Buffer.from(await r.arrayBuffer()),bytes);pass("real system refund preserves immutable issued original");
 const second=await makeOrder();await refund(second.id);const no=await download(second.id);assert.equal(no.status,409,await no.text());pass("real system refund before issuance blocked");
 console.log("ALL INVOICE CHECKS PASSED",result.checks.length);
}catch(e){console.error(e);result.error=String(e);process.exitCode=1}
finally{writeFileSync(out+"/summary.json",JSON.stringify(result,null,2)+"\n")}

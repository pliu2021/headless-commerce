import {test,expect,type Page} from "@playwright/test";
import {readFileSync,existsSync,mkdirSync,writeFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {createHash,randomUUID} from "node:crypto";
const frontend=process.env.DEMO_BASE_URL||"http://127.0.0.1:3000";
const mockOrigin=`http://127.0.0.1:${process.env.PAYPAL_MOCK_PORT||"9100"}`;
const mock=process.env.PAYPAL_SANDBOX_MODE==="mock";
const backend=process.env.MEDUSA_TEST_URL||"http://127.0.0.1:9000";
function envValue(name:string){if(process.env[name])return process.env[name]!;for(const p of [".env","apps/storefront/.env.local"]){if(existsSync(p)){const l=readFileSync(p,"utf8").split(/\r?\n/).find(s=>s.startsWith(name+"="));if(l)return l.slice(name.length+1)}}return ""}
async function added(page:Page){
 const response=page.waitForResponse(r=>r.url().endsWith("/api/liserelle/commerce")&&r.request().method()==="POST"&&r.request().postDataJSON().action==="add");
 await page.getByTestId("add-to-cart").click();
 const res=await response;expect(res.ok(),`real add HTTP ${res.status()}`).toBeTruthy();await expect(page.getByText("Ajouté au panier.")).toBeVisible();
 return res.json();
}
test("LISERELLE: original design, actual price, separate personalized cart lines, edit, tamper rejection",async({page,request,browser} )=>{
 test.setTimeout(240_000);
 const key=envValue("MEDUSA_PUBLISHABLE_KEY_LISERELLE");expect(key).toBeTruthy();
 const product=await request.get(backend+"/store/products?limit=100",{headers:{"x-publishable-api-key":key}});expect(product.ok()).toBeTruthy();
 const {products}=await product.json();expect(products).toHaveLength(1);expect(products[0].handle).toBe("liserelle-personalized-pouch");expect(products[0].variants).toHaveLength(1);const variantId=products[0].variants[0].id;
 await page.goto("/liserelle");
 const studio=page.getByTestId("liserelle-configurator");await expect(studio).toHaveAttribute("data-cart-state","ready");await expect(page.getByTestId("detail-price")).toContainText("32,90");
 await expect(studio.locator('input[name="thread"]:enabled')).toHaveCount(26);await expect(page.getByTestId("thread-24")).toBeDisabled();await expect(studio.locator('input[name="fabric"]:enabled')).toHaveCount(1);
 await page.getByTestId("personalization-name").fill("123");await expect(page.getByTestId("add-to-cart")).toBeDisabled();
 await page.getByTestId("personalization-name").fill("Anaïs");await page.getByTestId("thread-9").check();const first=await added(page);const id=first.cart.id;
 expect(first.cart.items).toHaveLength(1);expect(first.cart.items[0].metadata.personalization.name).toBe("Anaïs");expect(first.cart.items[0].unit_price).toBe(32.9);
 const forged=await request.post(backend+`/store/carts/${id}/line-items`,{headers:{"x-publishable-api-key":key},data:{variant_id:variantId,quantity:1,metadata:{personalization:{schema_version:1,name:"Camille",thread:"24",supplier_thread_code:"Cotton thread color 24",supplier_fabric_code:"Red"}}}});expect(forged.status()).toBe(400);
 const noncanonical=await page.request.post("/api/liserelle/commerce",{data:{action:"add",handle:products[0].handle,variantId,quantity:1,personalization:{name:"Camille",thread:"9",fabric:"rose",price:0}}});expect(noncanonical.status()).toBe(400);
 await page.getByTestId("personalization-name").fill("Éléonore");await page.getByTestId("thread-26").check();const second=await added(page);expect(second.cart.items).toHaveLength(2);expect(Math.round(second.cart.total*100)).toBe(6580);
 await page.goto("/liserelle/cart");await expect(page.getByTestId("cart-item")).toHaveCount(2);
 const row=page.getByTestId("cart-item").filter({hasText:"Anaïs"});await row.getByTestId("personalize-edit").click();await row.getByTestId("edit-name").fill("Camille");await row.getByTestId("edit-thread").selectOption("1");await row.getByTestId("personalize-save").click();
 await expect(page.getByTestId("personalization-details").filter({hasText:"Camille"})).toContainText("Cotton thread color 1");await page.reload();await expect(page.getByTestId("personalization-details").filter({hasText:"Camille"})).toBeVisible();await expect(page.getByTestId("cart-item")).toHaveCount(2);
 await page.setViewportSize({width:375,height:812});await page.goto("/liserelle");await expect(studio).toHaveAttribute("data-cart-state","ready");await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
 mkdirSync("docs/evidence/liserelle",{recursive:true});await page.screenshot({path:"docs/evidence/liserelle/mobile.png",fullPage:true});
 await page.setViewportSize({width:1440,height:1000});await page.goto("/liserelle");await expect(studio).toHaveAttribute("data-cart-state","ready");await page.screenshot({path:"docs/evidence/liserelle/desktop.png",fullPage:true});
 const evidence={test_only:true,price:32.9,thread_options:26,confirmed_fabrics:1,distinct_cart_lines:2,edit_persisted:true,raw_tampering_denied:true,mobile_no_overflow:true};
 writeFileSync("docs/evidence/liserelle/cart-checks.json",JSON.stringify(evidence,null,2));
 if(!mock)return;
 // Same browser, same cart, same two edited compositions through mock approval,
 // actual Admin capture and PDF. Never configure a real PayPal credential.
 await page.goto("/liserelle/cart");await expect(page.getByTestId("cart-item")).toHaveCount(2);
 const auth=await request.post(backend+"/auth/user/emailpass",{data:{email:envValue("MEDUSA_DEMO_ADMIN_EMAIL")||"demo-admin@example.invalid",password:envValue("MEDUSA_DEMO_ADMIN_PASSWORD")||"Demo-Only-Not-Production-2026!"}});expect(auth.ok()).toBeTruthy();const adminToken=(await auth.json()).token;
 const headers={authorization:"Bearer "+adminToken};
 const admin=async(path:string,method="GET",data?:unknown)=>{const a=await request.fetch(backend+path,{method,headers,...(data!==undefined?{data}:{})});expect(a.ok(),`admin ${method} HTTP ${a.status()}`).toBeTruthy();return a.json()};
 const sku=products[0].variants[0].sku||"LISERELLE-PERSONALIZED-POUCH-RED";
 const stock=async()=>{const r=await admin("/admin/inventory-items?sku="+encodeURIComponent(sku)+"&fields=*location_levels");const item=r.inventory_items.find((i:{sku:string})=>i.sku===sku);expect(item).toBeTruthy();return {reserved:Number(item.location_levels[0].reserved_quantity),stocked:Number(item.location_levels[0].stocked_quantity)}};
 const before=await stock();
 const post=(data:Record<string,unknown>)=>page.request.post(frontend+"/api/liserelle/commerce",{headers:{origin:new URL(frontend).origin},data});
 async function checkout(){await page.goto("/liserelle/cart");await page.getByTestId("checkout-link").click();await page.getByTestId("fill-demo-details").click();await page.getByTestId("checkout-email").fill("liserelle-demo@example.invalid");await page.getByTestId("submit-address").click();await expect(page.getByTestId("shipping-option").first()).toBeVisible();await page.getByText("Standard Shipping",{exact:true}).click();await page.getByTestId("submit-shipping").click();await expect(page.getByTestId("payment-paypal")).toBeVisible();await page.getByTestId("payment-paypal").check();await page.getByTestId("confirm-demo").check();}
 async function start(){const wait=page.waitForResponse(r=>r.url().endsWith("/api/liserelle/commerce")&&r.request().method()==="POST"&&r.request().postDataJSON().action==="paypal-start");await page.getByTestId("place-demo-order").click();expect((await wait).ok()).toBeTruthy();await page.waitForURL(u=>u.origin===mockOrigin&&u.pathname==="/approve");const token=new URL(page.url()).searchParams.get("token");expect(token).toBeTruthy();return token!}
 await checkout();expect((await post({action:"paypal-start",confirmDemo:true,amount:0.01})).status()).toBe(400);
 const canceled=await start();expect((await post({action:"paypal-complete",token:"forged-token"})).status()).toBe(409);
 expect((await page.request.get(frontend+"/api/liserelle/invoice/order_forged")).status()).toBe(404);
 await page.getByTestId("mock-paypal-cancel").click();await expect(page.getByTestId("paypal-result")).toHaveAttribute("data-state","done");await expect(page.getByTestId("order-confirmation")).toHaveCount(0);expect((await post({action:"paypal-complete",token:canceled})).status()).toBe(409);
 await checkout();const approved=await start();expect(approved).not.toBe(canceled);expect((await post({action:"paypal-complete",token:approved,amount:0.01})).status()).toBe(400);
 await page.getByTestId("mock-paypal-approve").click();await expect(page.getByTestId("order-confirmation")).toBeVisible({timeout:60_000});const orderId=(await page.getByTestId("order-id").innerText()).trim();expect(orderId).toMatch(/^order_/);
 const orderPath="/admin/orders/"+orderId+"?fields=id,email,total,currency_code,status,payment_status,fulfillment_status,*items,*payment_collections.payments";
 let order=(await admin(orderPath)).order;expect(order.payment_status).toBe("authorized");expect(order.fulfillment_status).toBe("not_fulfilled");expect(Math.round(order.total*100)).toBe(7380);expect(order.items).toHaveLength(2);expect(order.items.map((i:{metadata:{personalization:{name:string;thread:string}}})=>i.metadata.personalization.name).sort()).toEqual(["Camille","Éléonore"].sort());expect(order.items.map((i:{metadata:{personalization:{thread:string}}})=>i.metadata.personalization.thread).sort()).toEqual(["1","26"]);expect(order.items.every((i:{unit_price:number})=>Number(i.unit_price)===32.9)).toBeTruthy();
 const payment=order.payment_collections.flatMap((c:{payments:{provider_id:string;id:string;amount:number}[]})=>c.payments).find((p:{provider_id:string})=>p.provider_id==="pp_paypal_sandbox");expect(payment).toBeTruthy();expect(Math.round(Number(payment.amount)*100)).toBe(7380);const reserved=await stock();expect(reserved.reserved-before.reserved).toBe(2);expect(reserved.stocked).toBe(before.stocked);
 const invoiceUrl=frontend+"/api/liserelle/invoice/"+orderId;expect((await page.request.get(invoiceUrl)).status()).toBe(409);
 await admin("/admin/payments/"+payment.id+"/capture","POST",{});order=(await admin(orderPath)).order;expect(order.payment_status).toBe("captured");await page.reload();await expect(page.getByTestId("invoice-download")).toBeVisible();await expect(page.getByTestId("order-personalization")).toHaveCount(2);
 const [pdf,retry]=await Promise.all([page.request.get(invoiceUrl),page.request.get(invoiceUrl)]);expect(pdf.ok(),`invoice HTTP ${pdf.status()}`).toBeTruthy();expect(retry.ok()).toBeTruthy();expect(pdf.headers()["content-type"]).toBe("application/pdf");expect(pdf.headers()["cache-control"]).toContain("no-store");const bytes=await pdf.body();expect(bytes.equals(await retry.body())).toBeTruthy();expect(bytes.subarray(0,5).toString()).toBe("%PDF-");
 const file="docs/evidence/liserelle/actual-personalized-test-order.pdf";writeFileSync(file,bytes);const text=execFileSync("pdftotext",["-layout",file,"-"],{encoding:"utf8"}).replace(/\s+/g," ");for(const v of ["SPÉCIMEN TEST","Camille","Éléonore","Cotton thread color 1","Cotton thread color 26","32,90 EUR","73,80 EUR","8,00 EUR","TVA non perçue"]){expect(text.includes(v),`PDF contains ${v}`).toBeTruthy()}
 expect((await request.get(invoiceUrl)).status()).toBe(404);const other=await browser.newContext();try{await other.addCookies([{name:"order_liserelle",value:orderId,url:frontend}]);expect((await other.request.get(invoiceUrl)).status()).toBe(404)}finally{await other.close()}
 await admin("/admin/payments/"+payment.id+"/refund","POST",{amount:73.8,idempotency_key:"liserelle-"+randomUUID()});order=(await admin(orderPath)).order;expect(order.payment_status).toBe("refunded");const refunded=await page.request.get(invoiceUrl);expect(refunded.ok()).toBeTruthy();expect((await refunded.body()).equals(bytes)).toBeTruthy();
 writeFileSync("docs/evidence/liserelle/payment-invoice-checks.json",JSON.stringify({...evidence,provider:"pp_paypal_sandbox",mock_only:true,cancel_preserved_cart:true,tampered_amount_and_token_denied:true,actual_order:true,cart_total:73.8,shipping:8,stock_reserved:2,capture_confirmed:true,invoice_before_capture_denied:true,invoice_pdf_sha256:createHash("sha256").update(bytes).digest("hex"),invoice_authorization_denied:true,invoice_retries_identical:true,refund_confirmed:true,refund_preserved_original_pdf:true},null,2));
});

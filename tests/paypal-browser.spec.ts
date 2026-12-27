import {test,expect,type Page,type APIRequestContext,type Response,type ConsoleMessage} from "@playwright/test";
import {existsSync,readFileSync} from "node:fs";

const mock=process.env.PAYPAL_SANDBOX_MODE==="mock";
const frontend=process.env.DEMO_BASE_URL||"http://127.0.0.1:3000";
const backend=process.env.MEDUSA_TEST_URL||"http://127.0.0.1:9000";
const origin=new URL(frontend).origin;
const mockOrigin=`http://127.0.0.1:${process.env.PAYPAL_MOCK_PORT||"9100"}`;
const testMode="pp_paypal_sandbox";
if(mock){
 for(const target of [frontend,backend,mockOrigin]){
  const url=new URL(target);
  if(url.protocol!=="http:"||!["127.0.0.1","localhost","[::1]","commerce","backend","medusa"].includes(url.hostname))
   throw new Error("PayPal browser verification may only target local HTTP demo services.");
 }
}
test.skip(!mock,"PayPal browser integration is explicit opt-in and uses the loopback mock only.");

function value(name:string,fallback:string){
 if(process.env[name])return process.env[name]!;
 if(existsSync(".env")){
  const line=readFileSync(".env","utf8").split(/\r?\n/).find(s=>s.startsWith(name+"="));
  if(line)return line.slice(name.length+1);
 }
 return fallback;
}
async function post(page:Page,brand:string,data:Record<string,unknown>){
 return page.request.post(`${frontend}/api/${brand}/commerce`,{headers:{origin},data});
}
async function prepare(page:Page,brand:"orvel"|"veyrun",handle:string){
 await page.goto(`/${brand}/products/${handle}`);
 await expect(page.getByTestId("product-purchase")).toHaveAttribute("data-cart-state","ready");
 await page.getByTestId("variant-option").last().check();
 await page.getByTestId("add-to-cart").click();
 await expect(page.getByText("Added to your bag.")).toBeVisible();
 await page.goto(`/${brand}/cart`);
 await expect(page.getByTestId("cart-item")).toHaveCount(1);
 await page.getByTestId("checkout-link").click();
 await page.getByTestId("fill-demo-details").click();
 await page.getByTestId("checkout-email").fill(`paypal-${brand}-${Date.now()}@example.invalid`);
 await page.getByTestId("submit-address").click();
 await expect(page.getByTestId("shipping-option").first()).toBeVisible();
 await page.getByTestId("shipping-option").first().check();
 await page.getByTestId("submit-shipping").click();
 await expect(page.getByTestId("payment-paypal")).toBeVisible();
 await expect(page.getByTestId("payment-system")).toBeChecked();
 await page.getByTestId("payment-paypal").check();
 await expect(page.getByTestId("paypal-disclaimer")).toContainText("Local PayPal API simulator only");
 await expect(page.locator("input[autocomplete=cc-number],input[name=card_number],input[type=password]")).toHaveCount(0);
 await expect(page.getByTestId("place-demo-order")).toBeDisabled();
 await page.getByTestId("confirm-demo").check();
}
async function start(page:Page,brand:string){
 const response=page.waitForResponse(r=>r.url().endsWith(`/api/${brand}/commerce`)&&r.request().method()==="POST"&&r.request().postDataJSON().action==="paypal-start");
 await page.getByTestId("place-demo-order").click();
 const res=await response;
 expect(res.ok(),`sandbox start HTTP ${res.status()}`).toBeTruthy();
 // The browser immediately navigates off the storefront after consuming the
 // JSON response. Chromium may discard that network body's identifier, so
 // assert the real successful POST above and the actual browser destination.
 await page.waitForURL(url=>url.origin===mockOrigin&&url.pathname==="/approve",{waitUntil:"domcontentloaded"});
 const approval=new URL(page.url());
 expect(approval.origin).toBe(mockOrigin);
 expect(approval.pathname).toBe("/approve");
 expect(approval.searchParams.getAll("token")).toHaveLength(1);
 const token=approval.searchParams.get("token");
 expect(token).toBeTruthy();
 await expect(page.getByTestId("mock-paypal-approve")).toBeVisible();
 await expect(page.getByTestId("mock-paypal-cancel")).toBeVisible();
 return token!;
}
async function followMockCallback(page:Page,brand:string,kind:"return"|"cancel",token:string){
 const path=`/${brand}/checkout/paypal/${kind}`;
 const observations:string[]=[];
 let formCspBlocked=false;
 // Do not log full URLs, query strings, provider IDs, or console messages.
 // The sanitized navigation evidence will distinguish route failures from CSP.
 const watch=(response:Response)=>{
  if(!response.request().isNavigationRequest())return;
  try{
   const url=new URL(response.url());
   const label=url.origin===mockOrigin&&url.pathname==="/approve"?"mock /approve"
    :url.origin===origin&&url.pathname===path?`storefront ${path}`
    :url.origin===origin?"storefront other route":"other origin/route";
   observations.push(`${response.request().method()} ${label} HTTP ${response.status()}`);
  }catch{observations.push("unrecognized navigation");}
 };
 const watchConsole=(message:ConsoleMessage)=>{
  if(/form-action/i.test(message.text())&&/content security policy|violat|refus/i.test(message.text()))formCspBlocked=true;
 };
 page.on("response",watch);
 page.on("console",watchConsole);
 try{
  const callback=page.waitForResponse(response=>{
   if(!response.request().isNavigationRequest()||response.request().method()!=="GET")return false;
   const url=new URL(response.url());
   return url.origin===origin&&url.pathname===path;
  },{timeout:20_000}).catch(()=>undefined);
  await page.getByTestId(kind==="return"?"mock-paypal-approve":"mock-paypal-cancel").click();
  const response=await callback;
  expect(Boolean(response),`Expected storefront callback GET ${path}; navigation: ${observations.join("; ")||"none"}; CSP form-action blocked: ${formCspBlocked}`).toBeTruthy();
  if(!response)throw Error("No browser callback navigation observed");
  expect(response.status(),`Callback GET ${path}`).toBe(200);
  const url=new URL(response.url());
  expect(url.searchParams.getAll("token").length===1&&url.searchParams.get("token")===token,"Callback token matches initiated local approval").toBeTruthy();
 }finally{
  page.off("response",watch);
  page.off("console",watchConsole);
 }
}
async function assertAdminOrder(request:APIRequestContext,orderId:string,total:number){
 const auth=await request.post(backend+"/auth/user/emailpass",{data:{email:value("MEDUSA_DEMO_ADMIN_EMAIL","demo-admin@example.invalid"),password:value("MEDUSA_DEMO_ADMIN_PASSWORD","Demo-Only-Not-Production-2026!")}});
 expect(auth.ok(),"synthetic Admin authentication").toBeTruthy();
 const {token}=await auth.json();
 const res=await request.get(backend+"/admin/orders/"+encodeURIComponent(orderId)+"?fields=id,currency_code,status,payment_status,fulfillment_status,*items,*payment_collections.payments,*fulfillments",{headers:{authorization:"Bearer "+token}});
 expect(res.ok()).toBeTruthy();
 const {order}=await res.json();
 expect(order.id).toBe(orderId);
 expect(order.status).toBe("pending");
 expect(order.payment_status).toBe("authorized");
 expect(order.fulfillment_status).toBe("not_fulfilled");
 expect(order.currency_code).toBe("eur");
 const payment=order.payment_collections.flatMap((pc:{payments:{provider_id:string;amount:number;currency_code:string}[]})=>pc.payments||[]).find((p:{provider_id:string})=>p.provider_id===testMode);
 expect(payment,"the actual Medusa order uses PayPal test provider").toBeTruthy();
 expect(Number(payment.amount)).toBe(total);
 expect(payment.currency_code.toLowerCase()).toBe("eur");
}
test("PayPal local approval creates an actual authorized Medusa order; rejects brand, amount and forged token tampering",async({page,request})=>{
 await prepare(page,"orvel","orvel-arc-one");
 const attack=await post(page,"orvel",{action:"paypal-start",confirmDemo:true,amount:0.01,brand:"veyrun"});
 expect(attack.status()).toBe(400);
 const saved=await post(page,"orvel",{action:"get"});
 expect(saved.ok()).toBeTruthy();
 const {cart}=await saved.json();
 const total=Number(cart.total);
 expect(total).toBeGreaterThan(0);
 const token=await start(page,"orvel");
 const ordinaryBag=await post(page,"orvel",{action:"get"});
 expect(ordinaryBag.ok()).toBeTruthy();
 const ordinarySession=(await ordinaryBag.json()).cart.payment_collection.payment_sessions[0];
 expect(ordinarySession.provider_id).toBe(testMode);
 expect(ordinarySession.data).toBeUndefined();
 const wrongBrand=await post(page,"veyrun",{action:"paypal-complete",token});
 expect([400,403,409]).toContain(wrongBrand.status());
 const badToken=await post(page,"orvel",{action:"paypal-complete",token:"forged-paypal-token"});
 expect(badToken.status()).toBe(409);
 const injected=await post(page,"orvel",{action:"paypal-complete",token,amount:0.01});
 expect(injected.status()).toBe(400);
 await followMockCallback(page,"orvel","return",token);
 await expect(page.getByTestId("order-confirmation")).toBeVisible({timeout:60_000});
 await expect(page.getByText("No money was charged, and nothing will be shipped.")).toBeVisible();
 const id=(await page.getByTestId("order-id").innerText()).trim();
 expect(id).toMatch(/^order_/);
 await assertAdminOrder(request,id,total);
 const repeated=await post(page,"orvel",{action:"paypal-complete",token});
 expect(repeated.status()).toBe(409);
});
test("PayPal local cancel on the second brand preserves the bag and rejects callback replay",async({page})=>{
 await prepare(page,"veyrun","veyrun-traverse-28");
 const token=await start(page,"veyrun");
 await followMockCallback(page,"veyrun","cancel",token);
 await expect(page.getByTestId("paypal-result")).toHaveAttribute("data-state","done");
 await expect(page.getByRole("heading",{name:"Test payment canceled."})).toBeVisible();
 await expect(page.getByTestId("order-confirmation")).toHaveCount(0);
 const replay=await post(page,"veyrun",{action:"paypal-complete",token});
 expect(replay.status()).toBe(409);
 await page.goto("/veyrun/cart");
 await expect(page.getByTestId("cart-item")).toHaveCount(1);
});
test("Unapproved PayPal order cannot complete by visiting a return URL directly",async({page})=>{
 await prepare(page,"orvel","orvel-form-dock");
 const token=await start(page,"orvel");
 await page.goto(`${frontend}/orvel/checkout/paypal/return?token=${encodeURIComponent(token)}`);
 await expect(page.getByTestId("paypal-result")).toHaveAttribute("data-state","error",{timeout:60_000});
 await expect(page.getByRole("heading",{name:"Test payment not completed."})).toBeVisible();
 await expect(page.getByTestId("order-confirmation")).toHaveCount(0);
 await page.goto("/orvel/cart");
 await expect(page.getByTestId("cart-item")).toHaveCount(1);
 // A total change invalidates the signed browser approval state too.
 const bag=await post(page,"orvel",{action:"get"});
 expect(bag.ok()).toBeTruthy();
 const line=(await bag.json()).cart.items[0];
 const change=await post(page,"orvel",{action:"quantity",lineId:line.id,quantity:2});
 expect(change.ok()).toBeTruthy();
 const stale=await post(page,"orvel",{action:"paypal-complete",token});
 expect(stale.status()).toBe(409);
});

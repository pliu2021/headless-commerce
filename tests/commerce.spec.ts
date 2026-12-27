import { test, expect, type Page, type APIRequestContext } from "@playwright/test";
import { existsSync, readFileSync, mkdirSync, writeFileSync } from "node:fs";
const backend=process.env.MEDUSA_TEST_URL||"http://127.0.0.1:9000";
const evidence="docs/evidence";
function envValue(name:string,fallback:string) {
  if(process.env[name])return process.env[name]!;
  if(existsSync(".env")){
    const line=readFileSync(".env","utf8").split(/\r?\n/).find(s=>s.startsWith(name+"="));
    if(line)return line.slice(name.length+1);
  }
  return fallback;
}
async function expectAdminOrder(request:APIRequestContext, id:string) {
  const auth=await request.post(backend+"/auth/user/emailpass",{data:{
    email:envValue("MEDUSA_DEMO_ADMIN_EMAIL","demo-admin@example.invalid"),
    password:envValue("MEDUSA_DEMO_ADMIN_PASSWORD","Demo-Only-Not-Production-2026!")
  }});
  expect(auth.ok(),"Admin test identity authentication").toBeTruthy();
  const {token}=await auth.json();
  expect(token).toBeTruthy();
  const orderRes=await request.get(backend+"/admin/orders/"+encodeURIComponent(id)+"?fields=*items,*payment_collections.payments,*fulfillments",{headers:{authorization:"Bearer "+token}});
  expect(orderRes.ok(),"Actual Medusa admin order exists").toBeTruthy();
  const {order}=await orderRes.json();
  expect(order.id).toBe(id);
  expect(order.status).toBe("pending");
  expect(order.payment_status).toBe("authorized");
  expect(order.fulfillment_status).toBe("not_fulfilled");
  expect(order.items?.length).toBeGreaterThan(0);
  expect(order.payment_collections?.flatMap((c:{payments?:{provider_id:string}[]})=>c.payments||[]).some((p:{provider_id:string})=>p.provider_id==="pp_system_default")).toBeTruthy();
  return {id:order.id,display_id:order.display_id,status:order.status,payment_status:order.payment_status,fulfillment_status:order.fulfillment_status,system_payment:true};
}
const safeCodes=["invalid_request","forbidden","not_found","cart_conflict","payload_too_large","rate_limited","service_unavailable","commerce_rejected","unknown_brand","json_required","origin_mismatch","invalid_origin","session_configuration"];
function waitForCommerce(page:Page,brand:string,action:string){
  return page.waitForResponse(response=>{
    if(!response.url().endsWith(`/api/${brand}/commerce`)||response.request().method()!=="POST")return false;
    try{return response.request().postDataJSON().action===action;}catch{return false;}
  },{timeout:20_000}).catch(()=>null);
}
async function assertCommerce(response:Awaited<ReturnType<typeof waitForCommerce>>,action:string){
  expect(response,`The browser must issue its real ${action} POST`).not.toBeNull();
  if(!response)throw new Error(`No ${action} POST observed`);
  const result=await response.json().catch(()=>({}));
  // Do not leak request bodies, cookie IDs, response messages, or session data into CI.
  const code=safeCodes.includes(result?.diagnostic_code)?result.diagnostic_code:"unclassified";
  expect(response.ok(),`Cart ${action} HTTP ${response.status()} / ${code}`).toBeTruthy();
}
async function add(page:Page,brand:string,handle:string, name:string) {
  const initialized=waitForCommerce(page,brand,"get");
  await page.goto(`/${brand}/products/${handle}`);
  await expect(page.getByRole("heading",{level:1,name})).toBeVisible();
  await expect(page.getByTestId("detail-price")).toBeVisible();
  await expect(page.getByTestId("variant-option")).toHaveCount(2);
  await assertCommerce(await initialized,"get");
  // A server-rendered button must not be usable before the client's actual cart session GET.
  await expect(page.getByTestId("product-purchase"),"Client session must initialize successfully before any click").toHaveAttribute("data-cart-state","ready");
  await page.getByTestId("variant-option").last().check();
  await expect(page.getByTestId("add-to-cart")).toBeEnabled();
  // Require the real browser request, not just an optimistic DOM message.
  const posted=waitForCommerce(page,brand,"add");
  await page.getByTestId("add-to-cart").click();
  await assertCommerce(await posted,"add");
  await expect(page.getByText("Added to your bag.")).toBeVisible();
  await page.goto(`/${brand}/cart`);
  await expect(page.getByTestId("cart-item").filter({hasText:name})).toBeVisible();
}
async function checkout(page:Page,brand:string){
  await page.getByTestId("checkout-link").click();
  await expect(page.getByText("Simulation environment")).toBeVisible();
  await page.getByTestId("fill-demo-details").click();
  // Unique synthetic email, never a real person's address.
  await page.getByTestId("checkout-email").fill(`demo-${brand}-${Date.now()}@example.invalid`);
  await expect(page.getByTestId("checkout-country")).toHaveValue("France");
  await page.getByTestId("submit-address").click();
  const options=page.getByTestId("shipping-option");
  await expect(options.first()).toBeVisible();
  await options.first().check();
  await page.getByTestId("submit-shipping").click();
  await expect(page.getByText("Medusa system / manual payment")).toBeVisible();
  await expect(page.getByTestId("place-demo-order")).toBeDisabled();
  await expect(page.locator("input[autocomplete=cc-number],input[name=card_number]")).toHaveCount(0);
  await page.getByTestId("confirm-demo").check();
  await page.getByTestId("place-demo-order").click();
  await expect(page.getByTestId("order-confirmation")).toBeVisible({timeout:60_000});
  const id=(await page.getByTestId("order-id").innerText()).trim();
  expect(id).toMatch(/^order_/);
  await expect(page.getByTestId("order-total")).toContainText("€");
  await expect(page.getByText("No money was charged, and nothing will be shipped.")).toBeVisible();
  mkdirSync(evidence,{recursive:true});
  await page.screenshot({path:`${evidence}/${brand}-simulation-order.png`,fullPage:true});
  return id;
}
test("ORVÉL desktop: managed variant, quantity, removal, brand-isolated cart, system payment and real Admin order",async({page,request,browser})=>{
  await add(page,"orvel","orvel-arc-one","Arc One");
  await expect(page.getByTestId("line-quantity")).toHaveText("1");
  await page.getByTestId("quantity-increase").click();
  await expect(page.getByTestId("line-quantity")).toHaveText("2");
  await page.getByTestId("quantity-decrease").click();
  await expect(page.getByTestId("line-quantity")).toHaveText("1");
  await add(page,"orvel","orvel-form-dock","Form Dock");
  await expect(page.getByTestId("cart-item")).toHaveCount(2);
  await page.getByTestId("cart-item").filter({hasText:"Form Dock"}).getByTestId("remove-item").click();
  await expect(page.getByTestId("cart-item")).toHaveCount(1);
  await page.goto("/veyrun/cart");
  await expect(page.getByRole("heading",{name:"Your bag is empty."})).toBeVisible();
  await page.goto("/orvel/cart");
  await expect(page.getByTestId("cart-item").filter({hasText:"Arc One"})).toBeVisible();
  const id=await checkout(page,"orvel");
  const order=await expectAdminOrder(request,id);
  const privateWindow=await browser.newContext();
  try{
    const unrelatedPage=await privateWindow.newPage();
    await unrelatedPage.goto(`/orvel/order/${id}`);
    await expect(unrelatedPage.getByTestId("order-confirmation")).toHaveCount(0);
  }finally{await privateWindow.close();}
  writeFileSync(`${evidence}/orvel-order.json`,JSON.stringify(order,null,2));
});
test("VEYRUN mobile: second brand uses same real commerce flow",async({page,request})=>{
  await page.setViewportSize({width:375,height:812});
  await add(page,"veyrun","veyrun-traverse-28","Traverse 28");
  const id=await checkout(page,"veyrun");
  const order=await expectAdminOrder(request,id);
  writeFileSync(`${evidence}/veyrun-order.json`,JSON.stringify(order,null,2));
  await page.goto("/veyrun/cart");
  await expect(page.getByRole("heading",{name:"Your bag is empty."})).toBeVisible();
});
test("Basic security: admin auth, origin check, method whitelist, no session tampering",async({request,browser})=>{
  const noAuth=await request.get(backend+"/admin/orders");
  expect([401,403]).toContain(noAuth.status());
  const crossOrigin=await request.post("/api/orvel/commerce",{headers:{origin:"https://other.invalid"},data:{action:"get"}});
  expect(crossOrigin.status()).toBe(403);
  const invalid=await request.post("/api/orvel/commerce",{data:{action:"unsupported"}});
  expect([400,409]).toContain(invalid.status());
  const nonJson=await request.post("/api/orvel/commerce",{data:"abc",headers:{"Content-Type":"text/plain"}});
  expect(nonJson.status()).toBe(415);
  const context=await browser.newContext();
  try {
    await context.addCookies([{name:"order_orvel",value:"order_forged_test_value",url:process.env.DEMO_BASE_URL||"http://127.0.0.1:3000"}]);
    const p=await context.newPage();
    await p.goto("/orvel/order/order_forged_test_value");
    await expect(p.getByTestId("order-confirmation")).toHaveCount(0);
  }finally{await context.close();}
});

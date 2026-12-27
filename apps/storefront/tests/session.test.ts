import {test} from "node:test";
import assert from "node:assert/strict";
import {makeSession,readSession} from "../lib/session.ts";
import {money,available,minPrice,validQuantity,safeJsonLd} from "../lib/format.ts";
const secret="test-key-not-for-production-123456789012345";
test("HMAC-backed brand/intent-scoped session can be read",()=>{
 const token=makeSession("orvel","cart","cart_012",secret,1000);
 assert.equal(readSession(token,"orvel","cart",secret,1001),"cart_012");
 assert.equal(readSession(token,"veyrun","cart",secret,1001),undefined);
 assert.equal(readSession(token,"orvel","order",secret,1001),undefined);
 assert.equal(readSession(token,"orvel","paypal",secret,1001),undefined);
 assert.equal(readSession(token,"orvel","cart","different-key-not-for-production-123456",1001),undefined);
});
test("tampered, forged and expired sessions are rejected",()=>{
 const token=makeSession("orvel","order","order_abc",secret,1000);
 const [payload,mac]=token.split(".");
 assert.equal(readSession(payload+"."+("A".repeat(mac.length)),"orvel","order",secret,1001),undefined);
 assert.equal(readSession("order_abc","orvel","order",secret,1001),undefined);
 assert.equal(readSession(token,"orvel","order",secret,1000+8*86400000),undefined);
 assert.equal(readSession(token+"bad","orvel","order",secret,1001),undefined);
});
test("Medusa v2 major-unit price representation and inventory",()=>{
 assert.equal(money(349,"eur"),"€349");
 assert.equal(money(null),"—");
 assert.equal(available({id:"x",manage_inventory:true,inventory_quantity:0}),false);
 assert.equal(available({id:"x",manage_inventory:true,inventory_quantity:2}),true);
 assert.equal(available({id:"x",manage_inventory:false}),true);
 assert.equal(minPrice({id:"x",handle:"h",title:"t",variants:[{id:"v",calculated_price:{calculated_amount:349}}]}),349);
 assert.equal(validQuantity(2),true);assert.equal(validQuantity(100),false);assert.equal(validQuantity(0),false);
});
test("JSON-LD serialization escapes script termination",()=>assert.equal(safeJsonLd({value:"</script>"}).includes("</script>"),false));

test("PayPal callback state is distinct from cart/order state and scoped by brand",()=>{
 const signed=makeSession("orvel","paypal","sandbox-order-42",secret,1000);
 assert.equal(readSession(signed,"orvel","paypal",secret,1001),"sandbox-order-42");
 assert.equal(readSession(signed,"veyrun","paypal",secret,1001),undefined);
 assert.equal(readSession(signed,"orvel","cart",secret,1001),undefined);
 assert.equal(readSession(signed,"orvel","order",secret,1001),undefined);
});

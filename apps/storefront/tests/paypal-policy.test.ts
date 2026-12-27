import {test} from "node:test";
import assert from "node:assert/strict";
import {safePayPalApproval} from "../lib/paypal-policy.ts";
const token="ORDER-SANDBOX-42";
test("only exact PayPal sandbox or configured loopback approval endpoint is allowed",()=>{
 assert.equal(safePayPalApproval(`https://www.sandbox.paypal.com/checkoutnow?token=${token}`,token,"sandbox"),`https://www.sandbox.paypal.com/checkoutnow?token=${token}`);
 assert.equal(safePayPalApproval(`http://127.0.0.1:9100/approve?token=${token}`,token,"mock"),`http://127.0.0.1:9100/approve?token=${token}`);
 assert.equal(safePayPalApproval(`http://127.0.0.1:9333/approve?token=${token}`,token,"mock","9333"),`http://127.0.0.1:9333/approve?token=${token}`);
});
test("reject live PayPal, fake domains, mismatched token, ambiguous query and alternate destination",()=>{
 for(const bad of [
  `https://www.paypal.com/checkoutnow?token=${token}`,
  `https://www.sandbox.paypal.com.evil.invalid/checkoutnow?token=${token}`,
  `http://www.sandbox.paypal.com/checkoutnow?token=${token}`,
  `https://fake@www.sandbox.paypal.com/checkoutnow?token=${token}`,
  `https://www.sandbox.paypal.com/other?token=${token}`,
  `https://www.sandbox.paypal.com/checkoutnow?token=DIFFERENT`,
  `https://www.sandbox.paypal.com/checkoutnow?token=${token}&token=${token}`,
  `https://www.sandbox.paypal.com/checkoutnow?token=${token}&redirect=https://evil.invalid`,
  `https://www.sandbox.paypal.com/checkoutnow?token=${token}#fragment`,
  `http://127.0.0.1:9100/approve?token=${token}`
 ])assert.equal(safePayPalApproval(bad,token,"sandbox"),undefined);
 assert.equal(safePayPalApproval(`http://127.0.0.1:9102/approve?token=${token}`,token,"mock"),undefined);
 assert.equal(safePayPalApproval(`http://127.0.0.1:9100/approve?token=${token}`,token,"mock","9100@evil.invalid"),undefined);
 assert.equal(safePayPalApproval(`http://127.0.0.1:9100/approve?token=${token}`,token,"mock","70000"),undefined);
});

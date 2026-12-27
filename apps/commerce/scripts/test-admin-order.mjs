// Optional second step: mutate ONLY synthetic orders created by test-store.mjs.
// This exercises internal system payment capture and manual fulfillment; no carrier/Stripe API.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
const base=process.env.MEDUSA_BACKEND_URL||'http://127.0.0.1:9000';
const target=new URL(base);
if(target.protocol!=='http:' || !['127.0.0.1','localhost','[::1]','commerce','backend','medusa'].includes(target.hostname)) throw new Error('Tests may only target local HTTP demo services');
const previous=JSON.parse(readFileSync(process.env.TEST_EVIDENCE_FILE||'runtime/data/store-test-evidence.json','utf8'));
assert.equal(previous.orders.length,2,'first run test-store.mjs');
const checkoutEvidence=previous.checks.filter(c=>c.payment_provider==='pp_system_default');
assert.equal(checkoutEvidence.length,2);
const evidence={checks:[],backend:base};
let token;
async function call(path,method='GET',body){
  const res=await fetch(base+path,{method,headers:{...(token&&{'authorization':`Bearer ${token}`}),...(body!==undefined&&{'content-type':'application/json'})},...(body!==undefined&&{body:JSON.stringify(body)})});
  const text=await res.text();assert.ok(res.ok,`${method} ${path}: ${res.status} ${text.slice(0,2000)}`);return JSON.parse(text);
}
function pass(name,detail={}){evidence.checks.push({name,passed:true,...detail});console.log('PASS',name,JSON.stringify(detail));}
async function getOrder(id){return (await call('/admin/orders/'+id+'?fields=id,email,status,payment_status,fulfillment_status,*items,*payment_collections.payments,*fulfillments,*shipping_methods')).order;}
try {
 token=(await call('/auth/user/emailpass','POST',{email:process.env.MEDUSA_DEMO_ADMIN_EMAIL||'demo-admin@example.invalid',password:process.env.MEDUSA_DEMO_ADMIN_PASSWORD||'Demo-Only-Not-Production-2026!'})).token;assert.ok(token);
 for(const demo of previous.orders){
  assert.ok(checkoutEvidence.some(c=>c.order_id===demo.id));
  let order=await getOrder(demo.id);
  assert.equal(order.email,'demo-buyer@example.invalid','synthetic test customer required');
  assert.equal(order.items.length,1);
  const line=order.items[0]; const pay=order.payment_collections.flatMap(pc=>pc.payments)[0];
  assert.equal(pay.provider_id,'pp_system_default','refusing non-system payment');
  assert.equal(order.payment_status,'authorized','expected demo order authorization');
  assert.equal(order.fulfillment_status,'not_fulfilled');
  await call('/admin/payments/'+pay.id+'/capture','POST',{});
  order=await getOrder(demo.id);assert.equal(order.payment_status,'captured');
  pass(demo.brand+' mock payment capture',{order_id:demo.id,payment_status:order.payment_status,provider:pay.provider_id});
  const i=(await call('/admin/inventory-items?sku='+encodeURIComponent(line.variant_sku)+'&fields=*location_levels')).inventory_items.find(x=>x.sku===line.variant_sku);assert.ok(i);
  const level=i.location_levels[0];assert.ok(Number(level.reserved_quantity)>0);
  const shippingOption=order.shipping_methods[0]?.shipping_option_id;assert.ok(shippingOption,'demo shipping option required');
  await call('/admin/orders/'+demo.id+'/fulfillments','POST',{items:[{id:line.id,quantity:line.quantity}],location_id:level.location_id,shipping_option_id:shippingOption,no_notification:true,metadata:{fictional_demo:true}});
  order=await getOrder(demo.id);assert.equal(order.fulfillment_status,'fulfilled');assert.ok(order.fulfillments.length>0);
  const after=(await call('/admin/inventory-items/'+i.id+'?fields=*location_levels')).inventory_item.location_levels.find(x=>x.location_id===level.location_id);
  assert.equal(Number(after.reserved_quantity),Number(level.reserved_quantity)-line.quantity);
  assert.equal(Number(after.stocked_quantity),Number(level.stocked_quantity)-line.quantity);
  pass(demo.brand+' manual order fulfillment & stock decrement',{order_id:demo.id,fulfillment_status:order.fulfillment_status,stocked_before:Number(level.stocked_quantity),stocked_after:Number(after.stocked_quantity),reserved_before:Number(level.reserved_quantity),reserved_after:Number(after.reserved_quantity)});
 }
 console.log('ALL CHECKS PASSED',evidence.checks.length);
} catch(err){evidence.error=String(err.stack||err);console.error(err);process.exitCode=1;}
finally{writeFileSync(process.env.ADMIN_TEST_EVIDENCE_FILE||'runtime/data/admin-order-evidence.json',JSON.stringify(evidence,null,2)+'\n')}

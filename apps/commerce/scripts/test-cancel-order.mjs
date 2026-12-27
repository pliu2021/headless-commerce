// Create a separate synthetic pending order, then cancel it via the Admin API.
// This verifies reservation release and cancellation of a system-only authorization.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
const base=process.env.MEDUSA_BACKEND_URL||'http://127.0.0.1:9000';
const target=new URL(base);
if(target.protocol!=='http:' || !['127.0.0.1','localhost','[::1]','commerce','backend','medusa'].includes(target.hostname)) throw new Error('Tests may only target local HTTP demo services');
let config={};
if(process.env.MEDUSA_PUBLISHABLE_KEY_ORVEL && process.env.MEDUSA_REGION_ID && process.env.MEDUSA_SALES_CHANNEL_ID_ORVEL){config={key:process.env.MEDUSA_PUBLISHABLE_KEY_ORVEL,region:process.env.MEDUSA_REGION_ID,channel:process.env.MEDUSA_SALES_CHANNEL_ID_ORVEL};}else{
  const line=readFileSync(process.env.DEMO_SEED_LOG||'runtime/data/seed.log','utf8').split(/\r?\n/).find(x=>x.startsWith('DEMO_CONTRACT='));
  if(!line) throw new Error('Missing local seed contract');const c=JSON.parse(line.slice('DEMO_CONTRACT='.length));
  config={key:c.publishable_keys.orvel,region:c.region_id,channel:c.sales_channels.orvel};
}
const evidence={backend:base,checks:[]};let token;
async function call(path,{key,admin=false,method='GET',body}={}){
 const res=await fetch(base+path,{method,headers:{...(key&&{'x-publishable-api-key':key}),...(admin&&token&&{'authorization':`Bearer ${token}`}),...(body!==undefined&&{'content-type':'application/json'})},...(body!==undefined&&{body:JSON.stringify(body)})});
 const text=await res.text();assert.ok(res.ok,`${method} ${path}: ${res.status} ${text.slice(0,2000)}`);return JSON.parse(text);
}
function pass(name,detail={}){evidence.checks.push({name,passed:true,...detail});console.log('PASS',name,JSON.stringify(detail));}
const orderFields='?fields=id,email,status,payment_status,fulfillment_status,*items,*payment_collections.payments,*fulfillments';
async function getOrder(id){return (await call('/admin/orders/'+id+orderFields,{admin:true})).order;}
try {
 token=(await call('/auth/user/emailpass',{method:'POST',body:{email:process.env.MEDUSA_DEMO_ADMIN_EMAIL||'demo-admin@example.invalid',password:process.env.MEDUSA_DEMO_ADMIN_PASSWORD||'Demo-Only-Not-Production-2026!'}})).token;assert.ok(token);
 const key=config.key;const product=(await call('/store/products?region_id='+config.region+'&handle=orvel-form-dock&fields='+encodeURIComponent('+metadata,+variants.calculated_price'),{key})).products[0];
 assert.ok(product);assert.equal(product.metadata.fictional,true);assert.equal(product.metadata.brand,'orvel');const variant=product.variants[0];
 const item=(await call('/admin/inventory-items?sku='+encodeURIComponent(variant.sku)+'&fields=*location_levels',{admin:true})).inventory_items.find(x=>x.sku===variant.sku);assert.ok(item);const level=item.location_levels[0];
 const reservedBefore=Number(level.reserved_quantity),stockBefore=Number(level.stocked_quantity);assert.ok(stockBefore>reservedBefore);
 const {cart}=await call('/store/carts',{key,method:'POST',body:{region_id:config.region,sales_channel_id:config.channel}});const cartId=cart.id;
 await call('/store/carts/'+cartId+'/line-items',{key,method:'POST',body:{variant_id:variant.id,quantity:1}});
 const address={first_name:'Demo',last_name:'Cancel Test',address_1:'12 Test Street',city:'Nantes',postal_code:'44000',country_code:'fr'};
 await call('/store/carts/'+cartId,{key,method:'POST',body:{shipping_address:address,billing_address:address,email:'demo-buyer@example.invalid'}});
 const option=(await call('/store/shipping-options?cart_id='+cartId,{key})).shipping_options.find(x=>x.name==='Standard Shipping');assert.ok(option);
 await call('/store/carts/'+cartId+'/shipping-methods',{key,method:'POST',body:{option_id:option.id}});
 const pc=(await call('/store/payment-collections',{key,method:'POST',body:{cart_id:cartId}})).payment_collection;
 await call('/store/payment-collections/'+pc.id+'/payment-sessions',{key,method:'POST',body:{provider_id:'pp_system_default',data:{}}});
 const complete=await call('/store/carts/'+cartId+'/complete',{key,method:'POST'});assert.equal(complete.type,'order');const orderId=complete.order.id;
 let order=await getOrder(orderId);assert.equal(order.email,'demo-buyer@example.invalid');assert.equal(order.status,'pending');assert.equal(order.payment_status,'authorized');assert.equal(order.fulfillment_status,'not_fulfilled');assert.equal(order.payment_collections.flatMap(p=>p.payments)[0].provider_id,'pp_system_default');
 const mid=(await call('/admin/inventory-items/'+item.id+'?fields=*location_levels',{admin:true})).inventory_item.location_levels.find(x=>x.location_id===level.location_id);assert.equal(Number(mid.reserved_quantity),reservedBefore+1);
 pass('separate synthetic authorized order and reservation',{order_id:orderId,payment_status:order.payment_status,reserved_before:reservedBefore,reserved_after:Number(mid.reserved_quantity)});
 await call('/admin/orders/'+orderId+'/cancel',{admin:true,method:'POST',body:{}});
 order=await getOrder(orderId);assert.equal(order.status,'canceled');const pay=order.payment_collections.flatMap(p=>p.payments)[0];assert.ok(pay?.canceled_at || order.payment_status==='canceled' || order.payment_status==='not_paid');
 const after=(await call('/admin/inventory-items/'+item.id+'?fields=*location_levels',{admin:true})).inventory_item.location_levels.find(x=>x.location_id===level.location_id);assert.equal(Number(after.reserved_quantity),reservedBefore);assert.equal(Number(after.stocked_quantity),stockBefore);
 pass('admin cancel releases reservation and preserves stock',{order_id:orderId,status:order.status,payment_status:order.payment_status,system_payment_canceled:!!pay?.canceled_at,reserved_before:Number(mid.reserved_quantity),reserved_after:Number(after.reserved_quantity),stocked_before:stockBefore,stocked_after:Number(after.stocked_quantity)});
 console.log('ALL CHECKS PASSED',evidence.checks.length);
} catch(err){evidence.error=String(err.stack||err);console.error(err);process.exitCode=1;}
finally{writeFileSync(process.env.CANCEL_TEST_EVIDENCE_FILE||'runtime/data/cancel-test-evidence.json',JSON.stringify(evidence,null,2)+'\n')}

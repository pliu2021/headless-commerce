// Run only against your own development database and manual payment provider.
// This integration test creates a fictional order and optionally fulfills it manually.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
const base=process.env.MEDUSA_BACKEND_URL||'http://127.0.0.1:9000';
const target=new URL(base);
if(target.protocol!=='http:' || !['127.0.0.1','localhost','[::1]','commerce','backend','medusa'].includes(target.hostname)) throw new Error('Tests may only target local HTTP demo services');
const seedLog=process.env.DEMO_SEED_LOG||'runtime/data/seed.log';
const line=readFileSync(seedLog,'utf8').split(/\r?\n/).find(x=>x.startsWith('DEMO_CONTRACT='));
if(!line) throw new Error('Missing DEMO_CONTRACT in '+seedLog);
const contract=JSON.parse(line.slice('DEMO_CONTRACT='.length));
const evidence={backend:base, engine:'Medusa v2', region_id:contract.region_id, checks:[], orders:[]};
function pass(name,detail={}){evidence.checks.push({name,passed:true,...detail});console.log('PASS',name,JSON.stringify(detail));}
async function call(path,{key,token,method='GET',body,status}={}){
 const res=await fetch(base+path,{method,headers:{...(key&&{'x-publishable-api-key':key}),...(token&&{'authorization':`Bearer ${token}`}),...(body!==undefined&&{'content-type':'application/json'})},...(body!==undefined&&{body:JSON.stringify(body)})});
 const text=await res.text();let data;try{data=JSON.parse(text)}catch{data=text}
 if(status){assert.ok(status.includes(res.status),`${method} ${path}: ${res.status} ${text}`)}else assert.ok(res.ok,`${method} ${path}: ${res.status} ${text.slice(0,2000)}`);
 return data;
}
try {
 await call('/health'); pass('backend health');
 const login=await call('/auth/user/emailpass',{method:'POST',body:{email:process.env.MEDUSA_DEMO_ADMIN_EMAIL||'demo-admin@example.invalid',password:process.env.MEDUSA_DEMO_ADMIN_PASSWORD||'Demo-Only-Not-Production-2026!'}});
 assert.ok(login.token);const token=login.token;pass('admin synthetic login');
 const expected={orvel:['orvel-arc-one','orvel-halo-headphones','orvel-form-dock'],veyrun:['veyrun-traverse-28','veyrun-meridian-shell','veyrun-ridge-flask']};
 const productsByBrand={};
 for(const brand of ['orvel','veyrun']){
  const key=contract.publishable_keys[brand];
  const regions=await call('/store/regions',{key});assert.ok(regions.regions.some(r=>r.id===contract.region_id&&r.currency_code==='eur'));
  const products=await call('/store/products?region_id='+contract.region_id+'&fields='+encodeURIComponent('+metadata,+variants.calculated_price,+variants.inventory_quantity'),{key});
  assert.deepEqual(products.products.map(p=>p.handle).sort(),[...expected[brand]].sort());
  assert.ok(products.products.every(p=>p.metadata.brand===brand&&p.variants.length===2&&p.variants.every(v=>v.manage_inventory&&v.calculated_price?.calculated_amount===contract.products.find(x=>x.handle===p.handle).price)));
  productsByBrand[brand]=products.products;
  const foreign=await call('/store/products?handle='+expected[brand==='orvel'?'veyrun':'orvel'][0],{key});assert.equal(foreign.products.length,0);
  pass(brand+' actual catalog and sales-channel isolation',{products:products.products.map(p=>({handle:p.handle,variants:p.variants.length,price:p.variants[0].calculated_price.calculated_amount}))});
 }
 // Verify administrative edits against a demo product, restoring original values.
 const demo=productsByBrand.orvel.find(p=>p.handle==='orvel-form-dock');
 const update=await call('/admin/products/'+demo.id,{method:'POST',token,body:{subtitle:'Temporary integration test edit'}});
 assert.equal(update.product.subtitle,'Temporary integration test edit');
 await call('/admin/products/'+demo.id,{method:'POST',token,body:{subtitle:demo.subtitle}});
 pass('admin product edit and restore',{id:demo.id});
 for(const brand of ['orvel','veyrun']){
  const key=contract.publishable_keys[brand];const product=productsByBrand[brand][0];const variant=product.variants[0];
  const inventory=await call('/admin/inventory-items?sku='+encodeURIComponent(variant.sku)+'&fields=*location_levels',{token});
  const item=inventory.inventory_items.find(i=>i.sku===variant.sku);assert.ok(item,'inventory item found');const level=item.location_levels[0];assert.ok(level.stocked_quantity>0);const initialStock=Number(level.stocked_quantity),initialReserved=Number(level.reserved_quantity);
  pass(brand+' inventory queried',{sku:variant.sku,stocked:initialStock,reserved:initialReserved});
  // Administrative inventory change and exact restoration; only demo data.
  const updateLevel=await call('/admin/inventory-items/'+item.id+'/location-levels/'+level.location_id+'?fields=*location_levels',{token,method:'POST',body:{stocked_quantity:initialStock+1}});
  assert.ok(updateLevel.inventory_item.location_levels.some(l=>l.location_id===level.location_id&&Number(l.stocked_quantity)===initialStock+1));
  await call('/admin/inventory-items/'+item.id+'/location-levels/'+level.location_id+'?fields=*location_levels',{token,method:'POST',body:{stocked_quantity:initialStock}});
  pass(brand+' inventory administrative adjustment restored');
  let {cart}=await call('/store/carts',{key,method:'POST',body:{region_id:contract.region_id,sales_channel_id:contract.sales_channels[brand]}});assert.ok(cart.id);const cartId=cart.id;
  ({cart}=await call('/store/carts/'+cartId+'/line-items',{key,method:'POST',body:{variant_id:variant.id,quantity:1}}));assert.equal(cart.items[0].quantity,1);
  const lineId=cart.items[0].id;
  ({cart}=await call('/store/carts/'+cartId+'/line-items/'+lineId,{key,method:'POST',body:{quantity:2}}));assert.equal(cart.items[0].quantity,2);
  ({cart}=await call('/store/carts/'+cartId+'/line-items/'+lineId,{key,method:'POST',body:{quantity:1}}));assert.equal(cart.items[0].quantity,1);
  await call('/store/carts/'+cartId+'/line-items/'+lineId,{key,method:'POST',body:{quantity:initialStock+50},status:[400,409,422]});
  pass(brand+' cart add/update and managed-stock rejection',{cart_id:cartId});
  const address={first_name:'Demo',last_name:'Buyer',address_1:'12 Test Street',city:'Nantes',postal_code:'44000',country_code:'fr',phone:'',company:'',address_2:'',province:''};
  ({cart}=await call('/store/carts/'+cartId,{key,method:'POST',body:{email:'demo-buyer@example.invalid',shipping_address:address,billing_address:address}}));assert.equal(cart.email,'demo-buyer@example.invalid');
  const opts=await call('/store/shipping-options?cart_id='+cartId,{key});const option=opts.shipping_options.find(o=>o.name==='Standard Shipping');assert.ok(option);assert.equal(Number(option.amount),8);
  ({cart}=await call('/store/carts/'+cartId+'/shipping-methods',{key,method:'POST',body:{option_id:option.id}}));assert.equal(Number(cart.shipping_total),8);
  pass(brand+' guest checkout address & actual shipping option',{price:8});
  const {payment_collection:pc}=await call('/store/payment-collections',{key,method:'POST',body:{cart_id:cartId}});assert.ok(pc.id);
  const payment=await call('/store/payment-collections/'+pc.id+'/payment-sessions',{key,method:'POST',body:{provider_id:'pp_system_default',data:{}}});
  assert.ok(payment.payment_collection.payment_sessions.some(ps=>ps.provider_id==='pp_system_default'));
  const complete=await call('/store/carts/'+cartId+'/complete',{key,method:'POST'});
  assert.equal(complete.type,'order',JSON.stringify(complete));
  const order=complete.order;assert.ok(order.id);pass(brand+' system-only simulated payment and order creation',{order_id:order.id,display_id:order.display_id,total:order.total,payment_provider:'pp_system_default'});
  const adminOrder=await call('/admin/orders/'+order.id+'?fields=*items,*payment_collections.payments,*fulfillments',{token});
  assert.equal(adminOrder.order.id,order.id);assert.equal(adminOrder.order.items.length,1);
  pass(brand+' admin order retrieval',{status:adminOrder.order.status,payment_status:adminOrder.order.payment_status,fulfillment_status:adminOrder.order.fulfillment_status});
  const after=await call('/admin/inventory-items/'+item.id+'?fields=*location_levels',{token});const afterLevel=after.inventory_item.location_levels.find(l=>l.location_id===level.location_id);assert.equal(Number(afterLevel.reserved_quantity),initialReserved+1);
  pass(brand+' order reserved managed inventory',{reserved_before:initialReserved,reserved_after:Number(afterLevel.reserved_quantity)});
  evidence.orders.push({brand,id:order.id,display_id:order.display_id});
 }
 console.log('ALL CHECKS PASSED',evidence.checks.length);
} catch(err){evidence.error=String(err.stack||err);console.error(err);process.exitCode=1;}
finally{writeFileSync(process.env.TEST_EVIDENCE_FILE||'runtime/data/store-test-evidence.json',JSON.stringify(evidence,null,2)+'\n')}

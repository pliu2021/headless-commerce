// Actual Medusa + PostgreSQL, local PayPal REST-shaped simulator only.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'

if(process.env.PAYPAL_SANDBOX_MODE!=='mock'||process.env.PAYPAL_MOCK_TEST_CONTROL!=='true')throw Error('Explicit mock test mode required')
if(process.env.PAYPAL_SANDBOX_CLIENT_ID||process.env.PAYPAL_SANDBOX_CLIENT_SECRET)throw Error('No external PayPal credentials allowed in mock tests')
const base=process.env.MEDUSA_BACKEND_URL||'http://127.0.0.1:9000', target=new URL(base)
if(target.protocol!=='http:'||!['127.0.0.1','localhost'].includes(target.hostname))throw Error('Test only against localhost Medusa')
const mock=`http://127.0.0.1:${Number(process.env.PAYPAL_MOCK_PORT||'9100')}`
const bearer=process.env.PAYPAL_MOCK_TOKEN||'';assert.ok(bearer.length>=32)
const contract=JSON.parse(readFileSync(process.env.DEMO_SEED_LOG||'apps/commerce/runtime/data/seed.log','utf8').split(/\r?\n/).find(x=>x.startsWith('DEMO_CONTRACT=')).slice('DEMO_CONTRACT='.length))
const evidence={mode:'LOCAL API SIMULATOR (not PayPal sandbox)',checks:[],actualBackend:'Medusa 2.25.5 with PostgreSQL',no_real_payment:true,verified_real_webhook:false};let adminToken
function pass(name,details={}){evidence.checks.push({name,passed:true,...details});console.log('PASS',name,JSON.stringify(details))}
async function call(path,{key,admin=false,method='GET',body,status}={}){
 const res=await fetch(base+path,{method,headers:{...(key&&{'x-publishable-api-key':key}),...(admin&&adminToken&&{authorization:`Bearer ${adminToken}`}),...(body!==undefined&&{'content-type':'application/json'})},...(body!==undefined&&{body:JSON.stringify(body)}),redirect:'error'});
 const t=await res.text();let data;try{data=JSON.parse(t)}catch{data={}}
 if(status)assert.ok(status.includes(res.status),`${method} ${path}: expected ${status}, got ${res.status} ${String(data.message||data.error||'').slice(0,200)}`)
 else assert.ok(res.ok,`${method} ${path}: ${res.status} ${String(data.message||data.error||'').slice(0,200)}`)
 return {data,status:res.status}
}
async function remote(path,body){const res=await fetch(mock+path,{method:body?'POST':'GET',headers:{authorization:`Bearer ${bearer}`,accept:'application/json',...(body&&{'content-type':'application/json'})},...(body&&{body:JSON.stringify(body)}),redirect:'error'});assert.ok(res.ok,`mock ${path}: ${res.status}`);return res.json()}
const stats=()=>remote('/__test/stats')
async function approve(s,action='approve'){
 const url=new URL(s.data.approval_url);assert.equal(url.origin,mock);assert.equal(url.pathname,'/approve');assert.equal(url.searchParams.get('token'),s.data.order_id)
 const res=await fetch(mock+'/approve',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({token:s.data.order_id,action}),redirect:'manual'});assert.equal(res.status,303);assert.equal(new URL(res.headers.get('location')).searchParams.get('token'),s.data.order_id);assert.ok(res.headers.get('location').endsWith(`/${action==='approve'?'return':'cancel'}?token=${s.data.order_id}`))
}
const address={first_name:'Demo',last_name:'Test',address_1:'12 Fictional Street',city:'Nantes',postal_code:'44000',country_code:'fr'}
async function create(brand,extra={},rejectBrand=false){
 const key=contract.publishable_keys[brand], handle=brand==='orvel'?'orvel-form-dock':'veyrun-ridge-flask'
 const product=(await call(`/store/products?region_id=${contract.region_id}&handle=${handle}&fields=${encodeURIComponent('+metadata,+variants.calculated_price')}`,{key})).data.products[0]
 assert.equal(product.metadata.fictional,true); const v=product.variants[0]
 const cart=(await call('/store/carts',{key,method:'POST',body:{region_id:contract.region_id,sales_channel_id:contract.sales_channels[brand],metadata:{demo_brand:brand}}})).data.cart
 await call('/store/carts/'+cart.id+'/line-items',{key,method:'POST',body:{variant_id:v.id,quantity:1}})
 await call('/store/carts/'+cart.id,{key,method:'POST',body:{shipping_address:address,billing_address:address,email:'paypal-test@example.invalid'}})
 const opt=(await call('/store/shipping-options?cart_id='+cart.id,{key})).data.shipping_options.find(o=>o.name==='Standard Shipping')
 const updated=(await call('/store/carts/'+cart.id+'/shipping-methods',{key,method:'POST',body:{option_id:opt.id}})).data.cart
 const amount=Number(v.calculated_price.calculated_amount)+Number(opt.amount);assert.equal(Number(updated.total),amount)
 const pc=(await call('/store/payment-collections',{key,method:'POST',body:{cart_id:cart.id}})).data.payment_collection
 const response=await call('/store/payment-collections/'+pc.id+'/payment-sessions',{key,method:'POST',body:{provider_id:'pp_paypal_sandbox',data:{brand,...extra}},...(rejectBrand?{status:[400]}:{})})
 if(rejectBrand)return
 const session=response.data.payment_collection.payment_sessions.find(s=>s.provider_id==='pp_paypal_sandbox')
 assert.ok(session?.id);assert.equal(session.data.amount,amount.toFixed(2));assert.equal(session.data.currency_code,'EUR');assert.equal(session.data.session_id,session.id);assert.equal(session.data.mode,'mock');assert.equal(session.data.intent,'AUTHORIZE');assert.match(session.data.order_id,/^MOCK-ORDER-/)
 const order=await remote('/v2/checkout/orders/'+session.data.order_id);assert.equal(order.purchase_units[0].custom_id,session.id);assert.equal(order.purchase_units[0].amount.value,amount.toFixed(2));assert.equal(order.purchase_units[0].amount.currency_code,'EUR')
 return {brand,key,cart,pc,session,amount,variant:v}
}
async function complete(t){const c=await call('/store/carts/'+t.cart.id+'/complete',{key:t.key,method:'POST'});assert.equal(c.data.type,'order',String(c.data.error?.message||''));assert.equal(Number(c.data.order.total),t.amount);return c.data.order}
async function reject(t){const c=await call('/store/carts/'+t.cart.id+'/complete',{key:t.key,method:'POST',status:[200,400,409,422]});assert.notEqual(c.data.type,'order');assert.equal(c.data.order,undefined)}
const getOrder=async id=>(await call('/admin/orders/'+id+'?fields=id,email,status,total,currency_code,payment_status,fulfillment_status,*payment_collections.payments,*payment_collections.payments.refunds,*items',{admin:true})).data.order
const payment=o=>o.payment_collections.flatMap(pc=>pc.payments)[0]
try{
 const health=await fetch(mock+'/health').then(r=>r.json());assert.equal(health.mode,'local_mock');assert.equal(health.live,false);assert.equal(health.webhook_signature_verification,false);pass('local mock is explicitly non-PayPal and loopback')
 adminToken=(await call('/auth/user/emailpass',{method:'POST',body:{email:process.env.MEDUSA_DEMO_ADMIN_EMAIL||'demo-admin@example.invalid',password:process.env.MEDUSA_DEMO_ADMIN_PASSWORD||'Demo-Only-Not-Production-2026!'}})).data.token;assert.ok(adminToken)
 const providers=(await call('/admin/payments/payment-providers',{admin:true})).data.payment_providers;assert.ok(providers.some(p=>p.id==='pp_paypal_sandbox'&&p.is_enabled));assert.ok(providers.some(p=>p.id==='pp_system_default'));pass('real Medusa registered opt-in PayPal provider alongside system provider')
 let t=await create('orvel',{amount:'0.01',currency_code:'USD',order_id:'fake-order',session_id:'payses_forged'});assert.equal(t.session.data.amount,'97.00');pass('untrusted client amount/currency/order/session ignored',{amount:t.amount,currency:'EUR'})
 const beforeBrand=await stats();await create('orvel',{brand:'veyrun'},true);assert.equal((await stats()).orders,beforeBrand.orders);pass('raw Store API rejects brand differing from actual cart sales channel');
 const pre=await stats();await reject(t);assert.equal((await stats()).authorizations,pre.authorizations);pass('unapproved cart cannot create a paid order')
 for(const kind of ['amount','currency','session']){
   t=await create('orvel');await approve(t.session);await remote('/__test/tamper-order',{order_id:t.session.data.order_id,kind});const before=await stats();await reject(t);assert.equal((await stats()).authorizations,before.authorizations);pass('reject remote '+kind+' mismatch before authorization')
 }
 t=await create('veyrun');await approve(t.session,'cancel');const beforeCancel=await stats();await reject(t);assert.equal((await stats()).authorizations,beforeCancel.authorizations);pass('buyer cancellation does not create authorization or order')
 for(const brand of ['orvel','veyrun']){
  const t=await create(brand);await approve(t.session);const before=await stats();const o=await complete(t);let a=await getOrder(o.id);let p=payment(a);assert.equal(a.payment_status,'authorized');assert.equal(a.fulfillment_status,'not_fulfilled');assert.equal(p.provider_id,'pp_paypal_sandbox');assert.equal(Number(p.amount),t.amount);assert.equal((await stats()).authorizations,before.authorizations+1);pass(brand+' real order after mock authorization, exact total and no fulfillment',{order_id:o.id,total:t.amount,payment_status:a.payment_status})
  // Retried completion cannot duplicate the remote authorization.
  const dup=await call('/store/carts/'+t.cart.id+'/complete',{key:t.key,method:'POST',status:[200,400,409,422]});if(dup.data.type==='order')assert.equal(dup.data.order.id,o.id);assert.equal((await stats()).authorizations,before.authorizations+1);pass(brand+' repeated order completion idempotent')
  if(brand==='veyrun'){
   await call('/admin/orders/'+o.id+'/cancel',{admin:true,method:'POST',body:{}});a=await getOrder(o.id);p=payment(a);assert.equal(a.status,'canceled');assert.ok(p.canceled_at);const remoteOrder=await remote('/v2/checkout/orders/'+t.session.data.order_id);assert.equal(remoteOrder.purchase_units[0].payments.authorizations[0].status,'VOIDED');pass('admin order cancellation voids actual simulated authorization',{order_id:o.id,status:a.status});continue
  }
  await call('/admin/payments/'+p.id+'/capture',{method:'POST',body:{amount:1},status:[401,403]})
  await call('/admin/payments/'+p.id+'/capture',{admin:true,method:'POST',body:{amount:1},status:[400]});assert.equal((await stats()).captures,before.captures);pass('unauthenticated or partial capture rejected')
  await call('/admin/payments/'+p.id+'/capture',{admin:true,method:'POST',body:{}});a=await getOrder(o.id);p=payment(a);assert.equal(a.payment_status,'captured');assert.ok(p.captured_at);assert.equal((await stats()).captures,before.captures+1);const captureId=p.data?.capture_id;assert.ok(captureId);assert.equal((await remote('/v2/payments/captures/'+captureId)).amount.value,t.amount.toFixed(2));pass('admin full simulated capture exact amount',{order_id:o.id,payment_status:a.payment_status})
  await call('/admin/payments/'+p.id+'/capture',{admin:true,method:'POST',body:{},status:[200,400,409,422]});assert.equal((await stats()).captures,before.captures+1);pass('capture retry cannot duplicate simulated charge')
  const refundKey='synthetic-'+randomUUID();await call('/admin/payments/'+p.id+'/refund',{admin:true,method:'POST',body:{amount:10,idempotency_key:refundKey}});a=await getOrder(o.id);p=payment(a);assert.equal(a.payment_status,'partially_refunded');assert.equal((await stats()).refunds,before.refunds+1);pass('admin partial refund reflected in order and mock capture',{refund_amount:10,payment_status:a.payment_status})
  await call('/admin/payments/'+p.id+'/refund',{admin:true,method:'POST',body:{amount:10,idempotency_key:refundKey},status:[200,400,409,422]});assert.equal((await stats()).refunds,before.refunds+1);pass('same refund idempotency key cannot refund twice')
  await call('/admin/payments/'+p.id+'/refund',{admin:true,method:'POST',body:{amount:t.amount-10,idempotency_key:'synthetic-'+randomUUID()}});a=await getOrder(o.id);assert.equal(a.payment_status,'refunded');assert.equal((await stats()).refunds,before.refunds+2);assert.equal((await remote('/v2/payments/captures/'+captureId)).status,'REFUNDED');pass('remaining refund produces fully refunded order',{payment_status:a.payment_status,total:t.amount})
 }
 await call('/hooks/paypal-sandbox',{method:'POST',body:{id:'FAKE-EVENT',event_type:'PAYMENT.CAPTURE.COMPLETED'},status:[403]});await call('/hooks/payment/paypal_sandbox',{method:'POST',body:{id:'FAKE-EVENT'},status:[404]});pass('forged webhook refused: mock cannot validate actual PayPal signature')
 console.log('ALL CHECKS PASSED',evidence.checks.length)
}catch(err){console.error(String(err.message||err));evidence.error=String(err.message||err).slice(0,500);process.exitCode=1}
finally{writeFileSync(process.env.PAYPAL_TEST_EVIDENCE_FILE||'.runtime/paypal-backend-evidence.json',JSON.stringify(evidence,null,2)+'\n')}

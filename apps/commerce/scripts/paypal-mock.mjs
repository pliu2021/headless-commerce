// PayPal REST-shaped local simulator. NO PayPal calls, accounts, credentials,
// card details, real transactions, or accepted webhook signatures. Loopback only.
import { createServer } from 'node:http'
import { randomBytes, timingSafeEqual } from 'node:crypto'

if (process.env.PAYPAL_SANDBOX_MODE !== 'mock') throw Error('Explicit mock mode required')
if (process.env.PAYPAL_SANDBOX_CLIENT_ID || process.env.PAYPAL_SANDBOX_CLIENT_SECRET || process.env.PAYPAL_SANDBOX_WEBHOOK_ID) throw Error('Real sandbox credentials forbidden in mock mode')
const token = process.env.PAYPAL_MOCK_TOKEN || ''
const port = Number(process.env.PAYPAL_MOCK_PORT || '9100')
const origin = process.env.PAYPAL_STOREFRONT_ORIGIN || 'http://127.0.0.1:3000'
if (token.length < 32 || !Number.isInteger(port) || port < 1024 || port > 65535) throw Error('Private random token and valid port required')
const u=new URL(origin)
if(!['127.0.0.1','localhost'].includes(u.hostname)||u.origin!==origin)throw Error('Local test storefront origin required')
const orders=new Map(), authorizations=new Map(), captures=new Map(), refunds=new Map(), requests=new Map()
const id=prefix=>`MOCK-${prefix}-${randomBytes(12).toString('hex')}`
const equal=(a,b)=>{if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;return timingSafeEqual(Buffer.from(a),Buffer.from(b))}
const json=(res,status,value)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(JSON.stringify(value))}
const redirect=(res,url)=>{res.writeHead(303,{location:url,'cache-control':'no-store','referrer-policy':'no-referrer'});res.end()}
const money=x=>x?.currency_code==='EUR'&&typeof x.value==='string'&&/^[1-9]\d{0,4}\.\d{2}$|^0\.(?:0[1-9]|[1-9]\d)$/.test(x.value)&&Number(x.value)<=10000
const cents=x=>Math.round(Number(x.value)*100)
const matchMoney=(a,b)=>money(a)&&money(b)&&a.value===b.value&&a.currency_code===b.currency_code
async function body(req){let s='';for await(const chunk of req){s+=chunk;if(s.length>65536)throw Error('request too large')}return s}
function fail(res,msg='Invalid simulated PayPal state'){json(res,422,{name:'UNPROCESSABLE_ENTITY',message:msg})}
function sendIdempotent(req,res,key,raw,create){
  if(!/^[a-f0-9]{36}$/.test(key||''))return fail(res,'Missing stable request ID')
  const route=String(req.url).split('?')[0]; const mapKey=`${req.method}:${route}:${key}`
  const old=requests.get(mapKey)
  if(old){if(old.raw!==raw)return json(res,409,{message:'Conflicting idempotent request'});return json(res,old.status,old.value)}
  const result=create()
  if(!result)return fail(res)
  // Clone so later remote status mutations do not alter the original response.
  const snapshot=structuredClone(result.value);requests.set(mapKey,{raw,status:result.status,value:snapshot});return json(res,result.status,snapshot)
}
function publicOrder(o){return {id:o.id,intent:o.intent,status:o.status,purchase_units:o.purchase_units,links:[{rel:'payer-action',href:`http://127.0.0.1:${port}/approve?token=${o.id}`}]}}
function callback(url,orderId){const dest=new URL(url);dest.searchParams.set('token',orderId);return dest.href}
function safeCallback(url,kind){try{const v=new URL(url);return v.origin===origin&&new RegExp(`^/[a-z][a-z0-9-]{0,40}/checkout/paypal/${kind}$`).test(v.pathname)&&!v.username&&!v.password&&!v.search&&!v.hash}catch{return false}}
const server=createServer(async(req,res)=>{
 try{
  const url = new URL(req.url,`http://127.0.0.1:${port}`), path=url.pathname, method=req.method
  if(method==='GET'&&path==='/health')return json(res,200,{mode:'local_mock',live:false,webhook_signature_verification:false})
  if(path==='/approve'&&(method==='GET'||method==='POST')){
    const form=method==='POST'?new URLSearchParams(await body(req)):url.searchParams
    const order=orders.get(form.get('token'))
    if(!order)return json(res,404,{message:'Synthetic order not found'})
    if(method==='GET'){
      res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store','content-security-policy':`default-src 'none'; style-src 'unsafe-inline'; form-action 'self' ${origin}; base-uri 'none'; frame-ancestors 'none'`,'referrer-policy':'no-referrer'})
      return res.end(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Local PayPal API simulator</title><style>body{font:18px system-ui;max-width:34rem;margin:5rem auto;padding:1rem;background:#f1f5f9;color:#14213d}button{padding:1rem;margin:.5rem;border-radius:.5rem;font:inherit}strong{color:#7a3110}</style><h1>Local PayPal API simulator</h1><p><strong>NOT PAYPAL. No real money, account or payment details.</strong></p><p>Simulated authorization: EUR ${order.purchase_units[0].amount.value}</p><form method="POST" action="/approve"><input type="hidden" name="token" value="${order.id}"><button name="action" value="approve" data-testid="mock-paypal-approve">Approve simulated payment</button><button name="action" value="cancel" data-testid="mock-paypal-cancel">Cancel simulation</button></form></html>`)
    }
    if(!['CREATED','PAYER_ACTION_REQUIRED','APPROVED'].includes(order.status))return fail(res)
    if(form.get('action')==='approve'){order.status='APPROVED';return redirect(res,callback(order.return_url,order.id))}
    if(form.get('action')==='cancel'){order.status='CANCELED';return redirect(res,callback(order.cancel_url,order.id))}
    return fail(res)
  }
  if(method==='POST'&&path==='/v1/oauth2/token'){
    if(!equal(req.headers.authorization,`Basic ${Buffer.from(`mock:${token}`).toString('base64')}`))return json(res,401,{error:'invalid_client'})
    if(await body(req)!=='grant_type=client_credentials')return fail(res)
    return json(res,200,{access_token:token,token_type:'Bearer',expires_in:3600})
  }
  if(!equal(req.headers.authorization,`Bearer ${token}`))return json(res,401,{message:'Invalid test credentials'})
  if(path==='/v1/notifications/verify-webhook-signature')return json(res,403,{message:'Local mock cannot verify PayPal signatures'})
  // Explicit test-only fault injection; never present on a real PayPal endpoint.
  if(method==='POST'&&process.env.PAYPAL_MOCK_TEST_CONTROL==='true'&&path==='/__test/tamper-order'){
    const b=JSON.parse(await body(req)),order=orders.get(b.order_id)
    if(!order||!['amount','currency','session'].includes(b.kind))return fail(res)
    if(b.kind==='amount')order.purchase_units[0].amount.value='0.01'
    if(b.kind==='currency')order.purchase_units[0].amount.currency_code='USD'
    if(b.kind==='session')order.purchase_units[0].custom_id='payses_tampered'
    return json(res,200,{changed:true})
  }
  if(method==='GET'&&path==='/__test/stats'&&process.env.PAYPAL_MOCK_TEST_CONTROL==='true')return json(res,200,{orders:orders.size,authorizations:authorizations.size,captures:captures.size,refunds:refunds.size})
  if(method==='POST'&&path==='/v2/checkout/orders'){
    const raw=await body(req), b=JSON.parse(raw), unit=b.purchase_units?.[0], context=b.payment_source?.paypal?.experience_context
    return sendIdempotent(req,res,req.headers['paypal-request-id'],raw,()=>{
      if(b.intent!=='AUTHORIZE'||b.purchase_units?.length!==1||!money(unit?.amount)||unit.custom_id!==unit.reference_id||!/^payses_[A-Za-z0-9_-]+$/.test(unit.custom_id)||context?.shipping_preference!=='NO_SHIPPING'||!safeCallback(context?.return_url,'return')||!safeCallback(context?.cancel_url,'cancel'))return
      const o={id:id('ORDER'),intent:'AUTHORIZE',status:'PAYER_ACTION_REQUIRED',purchase_units:[{custom_id:unit.custom_id,reference_id:unit.reference_id,amount:unit.amount}],return_url:context.return_url,cancel_url:context.cancel_url};orders.set(o.id,o)
      return {status:201,value:publicOrder(o)}
    })
  }
  let m=path.match(/^\/v2\/checkout\/orders\/([\w-]+)(\/authorize)?$/)
  if(m){const o=orders.get(m[1]);if(!o)return json(res,404,{message:'Test order not found'})
    if(method==='GET'&&!m[2])return json(res,200,publicOrder(o))
    if(method==='POST'&&m[2]){const raw=await body(req);return sendIdempotent(req,res,req.headers['paypal-request-id'],raw,()=>{
      if(o.status!=='APPROVED')return
      const a={id:id('AUTH'),status:'CREATED',amount:structuredClone(o.purchase_units[0].amount),custom_id:o.purchase_units[0].custom_id,supplementary_data:{related_ids:{order_id:o.id}}};authorizations.set(a.id,a)
      o.status='COMPLETED';o.purchase_units[0].payments={authorizations:[a]};return {status:201,value:publicOrder(o)}
    })}
  }
  m=path.match(/^\/v2\/payments\/authorizations\/([\w-]+)(\/(capture|void))?$/)
  if(m){const a=authorizations.get(m[1]);if(!a)return json(res,404,{message:'Test auth not found'})
    if(method==='GET'&&!m[2])return json(res,200,a)
    if(method==='POST'&&m[3]==='capture'){const raw=await body(req),b=JSON.parse(raw);return sendIdempotent(req,res,req.headers['paypal-request-id'],raw,()=>{
      if(a.status!=='CREATED'||!matchMoney(b.amount,a.amount)||b.final_capture!==true)return
      const o=orders.get(a.supplementary_data.related_ids.order_id), c={id:id('CAPTURE'),status:'COMPLETED',amount:structuredClone(a.amount),custom_id:a.custom_id,supplementary_data:{related_ids:{order_id:o.id,authorization_id:a.id}}};captures.set(c.id,c);a.status='CAPTURED';o.purchase_units[0].payments.captures=[c];return {status:201,value:c}
    })}
    if(method==='POST'&&m[3]==='void'){const raw=await body(req);return sendIdempotent(req,res,req.headers['paypal-request-id'],raw,()=>{if(a.status!=='CREATED'&&a.status!=='VOIDED')return;a.status='VOIDED';return {status:200,value:{status:'VOIDED'}}})}
  }
  m=path.match(/^\/v2\/payments\/captures\/([\w-]+)(\/refund)?$/)
  if(m){const c=captures.get(m[1]);if(!c)return json(res,404,{message:'Test capture not found'})
    if(method==='GET'&&!m[2])return json(res,200,c)
    if(method==='POST'&&m[2]){const raw=await body(req),b=JSON.parse(raw);return sendIdempotent(req,res,req.headers['paypal-request-id'],raw,()=>{
      const already=[...refunds.values()].filter(r=>r.capture_id===c.id).reduce((n,r)=>n+cents(r.amount),0)
      if(!['COMPLETED','PARTIALLY_REFUNDED'].includes(c.status)||!money(b.amount)||already+cents(b.amount)>cents(c.amount))return
      const r={id:id('REFUND'),status:'COMPLETED',amount:b.amount,capture_id:c.id};refunds.set(r.id,r);c.status=already+cents(b.amount)===cents(c.amount)?'REFUNDED':'PARTIALLY_REFUNDED';return {status:201,value:r}
    })}
  }
  m=path.match(/^\/v2\/payments\/refunds\/([\w-]+)$/)
  if(m&&method==='GET'){const r=refunds.get(m[1]);return r?json(res,200,r):json(res,404,{message:'Test refund not found'})}
  return json(res,404,{message:'Unknown simulated endpoint'})
 }catch{return json(res,400,{message:'Invalid test request'})}
})
server.listen(port,'127.0.0.1',()=>console.log('LOCAL MOCK PAYPAL READY — no real PayPal requests'))

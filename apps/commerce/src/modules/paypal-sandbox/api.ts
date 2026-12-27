import { createHash } from 'node:crypto'
import { PayPalOptions, unavailable, invalid, validateOptions } from './config'

export type Money = { currency_code: string; value: string }
export type PaymentResource = { id: string; status: string; amount?: Money; custom_id?: string; supplementary_data?: { related_ids?: { order_id?: string; authorization_id?: string } } }
export type Order = { id: string; intent: string; status: string; purchase_units?: Array<{ reference_id?: string; custom_id?: string; amount?: Money; payments?: { authorizations?: PaymentResource[]; captures?: PaymentResource[] } }>; links?: Array<{ rel?: string; href?: string }> }
export function requestId(...parts: string[]) {
  // Deterministic 36-character operation identifier, independent of client inputs.
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 36)
}
export function validId(id: unknown): id is string {
  return typeof id === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(id)
}
export class PayPalApi {
  private token?: { value: string; expires: number }
  readonly base: string
  constructor(readonly options: PayPalOptions) {
    validateOptions(options)
    this.base = options.mode === 'mock' ? `http://127.0.0.1:${options.mockPort}` : 'https://api-m.sandbox.paypal.com'
  }
  private async accessToken() {
    if (this.token && this.token.expires > Date.now() + 30000) return this.token.value
    const pair = this.options.mode === 'mock' ? `mock:${this.options.mockToken}` : `${this.options.clientId}:${this.options.clientSecret}`
    let res: Response
    try {
      res = await fetch(this.base + '/v1/oauth2/token', {method:'POST', headers:{authorization:`Basic ${Buffer.from(pair).toString('base64')}`, 'content-type':'application/x-www-form-urlencoded', accept:'application/json'}, body:'grant_type=client_credentials', redirect:'error', signal:AbortSignal.timeout(10000)})
    } catch { return unavailable() }
    if (!res.ok) unavailable('PayPal test authentication failed. Confirm sandbox configuration.')
    const body = await res.json().catch(()=>null) as {access_token?: string; expires_in?: number} | null
    if (!body?.access_token || typeof body.access_token !== 'string' || typeof body.expires_in !== 'number' || body.expires_in <= 0) unavailable()
    this.token = {value:body.access_token,expires:Date.now()+body.expires_in*1000}
    return this.token.value
  }
  async call<T>(path: string, method='GET', body?: unknown, idempotency?: string): Promise<T> {
    if (!/^\/v[12]\/[A-Za-z0-9_\-/]+$/.test(path) || path.includes('//')) invalid('Invalid PayPal API path.')
    let res: Response
    try {
      const token = await this.accessToken()
      res = await fetch(this.base+path, {method, headers:{authorization:`Bearer ${token}`,accept:'application/json',...(body!==undefined||method==='POST'?{'content-type':'application/json'}:{}),...(idempotency?{'PayPal-Request-Id':idempotency}:{}), Prefer:'return=representation'}, body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(12000)})
    } catch { return unavailable() }
    if (!res.ok) {
      // Do not log response bodies: PayPal may include payer data or credentials.
      if (res.status === 401) this.token=undefined
      if ([400,404,409,422].includes(res.status)) invalid('PayPal rejected this test payment or its state.')
      unavailable()
    }
    if (res.status===204) return undefined as T
    return await res.json().catch(()=>unavailable()) as T
  }
  order(id: string) { if (!validId(id)) invalid('Invalid PayPal order.'); return this.call<Order>(`/v2/checkout/orders/${id}`) }
  authorization(id: string) { if (!validId(id)) invalid('Invalid PayPal authorization.'); return this.call<PaymentResource>(`/v2/payments/authorizations/${id}`) }
  capture(id: string) { if (!validId(id)) invalid('Invalid PayPal capture.'); return this.call<PaymentResource>(`/v2/payments/captures/${id}`) }
  approvalUrl(order: Order): string {
    const href=order.links?.find(l=>l.rel==='payer-action'||l.rel==='approve')?.href
    if (!href) return invalid('PayPal test order did not include an approval URL.')
    let url: URL
    try { url=new URL(href) } catch { return invalid('Invalid PayPal approval URL.') }
    const expected=this.options.mode==='mock'?`${this.base}/approve`:'https://www.sandbox.paypal.com/checkoutnow'
    if (`${url.origin}${url.pathname}`!==expected || url.username || url.password || url.hash || url.searchParams.getAll('token').length!==1 || url.searchParams.get('token')!==order.id || [...url.searchParams.keys()].some(k=>k!=='token')) invalid('Unexpected PayPal test approval URL.')
    return url.href
  }
  async verifyWebhook(data: Record<string, unknown>, headers: Record<string, unknown>) {
    // Do NOT simulate successful PayPal signatures; the local mock cannot verify them.
    if (this.options.mode!=='sandbox' || !this.options.webhookId) invalid('PayPal sandbox webhook verification not configured.')
    const lower=Object.fromEntries(Object.entries(headers).map(([k,v])=>[k.toLowerCase(),v]))
    const header=(name:string)=>{ const v=lower[name]; if(typeof v!=='string'||!v||v.length>4096) invalid('Missing or invalid PayPal webhook signature header.'); return v as string }
    const cert=header('paypal-cert-url')
    let u: URL
    try {u=new URL(cert)} catch {return invalid('Invalid PayPal webhook certificate URL.')}
    if(u.protocol!=='https:'||!['api.sandbox.paypal.com','api-m.sandbox.paypal.com'].includes(u.hostname)||!u.pathname.startsWith('/v1/notifications/certs/')||u.username||u.password||u.port||u.search||u.hash) invalid('Unexpected sandbox certificate URL.')
    if (!validId(data.id) || typeof data.event_type!=='string' || data.event_type.length>100) invalid('Invalid PayPal webhook event.')
    const result=await this.call<{verification_status?:string}>('/v1/notifications/verify-webhook-signature','POST',{
      transmission_id:header('paypal-transmission-id'),transmission_time:header('paypal-transmission-time'),cert_url:cert,
      auth_algo:header('paypal-auth-algo'),transmission_sig:header('paypal-transmission-sig'),webhook_id:this.options.webhookId,webhook_event:data,
    })
    if(result.verification_status!=='SUCCESS') invalid('PayPal sandbox webhook signature failed verification.')
    // An authenticated event is acknowledged only. No asynchronous cart completion,
    // capture/refund or order mutation until live sandbox reconciliation is verified.
    return true
  }
}

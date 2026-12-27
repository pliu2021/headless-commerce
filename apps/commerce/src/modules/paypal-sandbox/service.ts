import { createHmac, timingSafeEqual } from 'node:crypto'
import { AbstractPaymentProvider, BigNumber } from '@medusajs/framework/utils'
import type { Logger, BigNumberInput, InitiatePaymentInput, InitiatePaymentOutput, UpdatePaymentInput, UpdatePaymentOutput, AuthorizePaymentInput, AuthorizePaymentOutput, CapturePaymentInput, CapturePaymentOutput, RefundPaymentInput, RefundPaymentOutput, CancelPaymentInput, CancelPaymentOutput, DeletePaymentInput, DeletePaymentOutput, RetrievePaymentInput, RetrievePaymentOutput, GetPaymentStatusInput, GetPaymentStatusOutput, ProviderWebhookPayload, WebhookActionResult } from '@medusajs/framework/types'
import { PayPalApi, Order, PaymentResource, Money, requestId, validId } from './api'
import { PayPalOptions, invalid, validateOptions } from './config'

export function euro(amount: BigNumberInput, currency: string): string {
  // Medusa v2 amounts are major currency units, NOT cents. Reject rather than
  // round fractional cents and restrict this demo to the configured EUR region.
  if (typeof currency !== 'string' || currency.toUpperCase() !== 'EUR') invalid('Only EUR is enabled in the PayPal test region.')
  const value = (() => { try { return new BigNumber(amount).bigNumber } catch { return invalid('Invalid PayPal test amount.') } })()
  if (!value || !value.isFinite() || value.lte(0) || value.gt(10000) || (value.decimalPlaces() ?? 3) > 2) invalid('PayPal test amount must be positive EUR with at most two decimals, up to 10000 EUR.')
  return value.toFixed(2)
}
function eqMoney(money: Money | undefined, amount: string) {
  if (!money || typeof money.value !== 'string' || typeof money.currency_code!=='string' || euro(money.value,money.currency_code)!==amount) invalid('PayPal amount or currency does not match the Medusa payment.')
}
const stateKeys = ['session_id','order_id','brand','amount','currency_code','mode','intent','approval_url','status','authorization_id','capture_id','last_refund_id'] as const
export type State = Record<string, unknown> & {
  session_id: string; order_id: string; brand:string; amount: string; currency_code: 'EUR'; mode:'mock'|'sandbox'; intent:'AUTHORIZE'; approval_url: string; status: string;
  authorization_id?: string; capture_id?: string; last_refund_id?: string; state_sig?: string
}
class PayPalSandboxProvider extends AbstractPaymentProvider<PayPalOptions> {
  static identifier = 'paypal'
  protected api: PayPalApi
  protected opts: PayPalOptions
  constructor(container: {logger:Logger}, options: PayPalOptions) {
    super(container,options); this.opts=options; this.api=new PayPalApi(options)
  }
  static validateOptions(options: Record<string, unknown>) { validateOptions(options as PayPalOptions) }
  private signature(data: State) { return createHmac('sha256',this.opts.stateSecret).update(JSON.stringify(stateKeys.map(k=>data[k]??null))).digest('hex') }
  private sign(data: State): State { const d={...data}; delete d.state_sig; return {...d,state_sig:this.signature(d)} }
  private checked(data: Record<string,unknown>|undefined, sessionId?: string): State {
    if (!data || !validId(data.session_id) || !data.session_id.startsWith('payses_') || !validId(data.order_id) || typeof data.brand!=='string' || !this.opts.brands.includes(data.brand) || typeof data.amount!=='string' || euro(data.amount,String(data.currency_code))!==data.amount || data.currency_code!=='EUR' || data.mode!==this.opts.mode || data.intent!=='AUTHORIZE' || typeof data.status!=='string' || typeof data.approval_url!=='string' || typeof data.state_sig!=='string' || !/^[a-f0-9]{64}$/.test(data.state_sig) || (sessionId && data.session_id!==sessionId)) invalid('PayPal test session integrity check failed. Restart checkout.')
    const state=Object.fromEntries([...stateKeys,'state_sig'].filter(k=>data[k]!==undefined).map(k=>[k,data[k]])) as State
    if (!timingSafeEqual(Buffer.from(state.state_sig!,'hex'),Buffer.from(this.signature(state),'hex'))) invalid('PayPal test session integrity check failed. Restart checkout.')
    return state
  }
  private unit(order: Order, state: State) {
    if(order?.id!==state.order_id || order.intent!=='AUTHORIZE'||order.purchase_units?.length!==1) invalid('Unexpected PayPal test order identity or intent.')
    const unit=order.purchase_units![0]
    if(unit.custom_id!==state.session_id||unit.reference_id!==state.session_id) invalid('PayPal order belongs to a different Medusa session.')
    eqMoney(unit.amount,state.amount)
    return unit
  }
  private resource(resource: PaymentResource | undefined, amount: string): PaymentResource {
    if(!resource || !validId(resource.id) || typeof resource.status!=='string') invalid('PayPal test payment resource is missing.')
    eqMoney(resource.amount,amount)
    return resource
  }
  private async remote(state: State) { const order=await this.api.order(state.order_id); this.unit(order,state); return order }
  private async create(amount: string, sessionId:string, brand:string, previousOrder?:string):Promise<State> {
    if(!this.opts.brands.includes(brand) || !validId(sessionId) || !sessionId.startsWith('payses_')) invalid('Invalid PayPal test brand or session.')
    const origin=this.opts.storefrontOrigin
    const order=await this.api.call<Order>('/v2/checkout/orders','POST',{
      intent:'AUTHORIZE',purchase_units:[{reference_id:sessionId,custom_id:sessionId,description:`${brand} sandbox test (no real purchase)`,amount:{currency_code:'EUR',value:amount}}],
      payment_source:{paypal:{experience_context:{brand_name:`${brand} — sandbox test`,landing_page:'NO_PREFERENCE',user_action:'CONTINUE',shipping_preference:'NO_SHIPPING',return_url:`${origin}/${brand}/checkout/paypal/return`,cancel_url:`${origin}/${brand}/checkout/paypal/cancel`}}},
    },requestId('create',sessionId,amount,previousOrder||''))
    if(!validId(order?.id)||!['CREATED','PAYER_ACTION_REQUIRED','APPROVED'].includes(order.status)) invalid('PayPal test order was not created in a payable state.')
    const state:State={order_id:order.id,session_id:sessionId,brand,amount,currency_code:'EUR',mode:this.opts.mode,intent:'AUTHORIZE',approval_url:this.api.approvalUrl(order),status:order.status}
    this.unit(order,state)
    return this.sign(state)
  }
  async initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
    const sessionId=input.data?.session_id,brand=input.data?.brand
    if(typeof brand!=='string'||!validId(sessionId)) invalid('Missing PayPal test brand or Medusa session ID.')
    // Only the Medusa-supplied amount, currency, and generated session ID are used.
    const state=await this.create(euro(input.amount,input.currency_code),sessionId,brand)
    return {id:state.order_id,data:state,status:'requires_more'}
  }
  async updatePayment(input:UpdatePaymentInput):Promise<UpdatePaymentOutput> {
    const s=this.checked(input.data,input.context?.session_id), amount=euro(input.amount,input.currency_code)
    const remote=await this.remote(s)
    if(amount===s.amount) return {data:s,status:this.sessionStatus(remote,s)}
    // If a cart changes after approval, never authorize the old total. A new
    // remote order requires fresh payer approval. An already authorized amount
    // cannot be silently changed; Medusa must cancel/replace the session.
    if(!['CREATED','PAYER_ACTION_REQUIRED','APPROVED'].includes(remote.status)) invalid('Cancel this PayPal test payment before changing its amount.')
    const next=await this.create(amount,s.session_id,s.brand,s.order_id)
    return {data:next,status:'requires_more'}
  }
  private sessionStatus(order:Order,s:State):AuthorizePaymentOutput['status'] {
    const p=this.unit(order,s).payments
    if(p?.captures?.length) {
      if(p.captures.length!==1) invalid('Unexpected multiple PayPal test captures.')
      const cap=this.resource(p.captures[0],s.amount)
      return cap.status==='COMPLETED'?'captured':cap.status==='PENDING'?'requires_more':'error'
    }
    if(p?.authorizations?.length) {
      if(p.authorizations.length!==1) invalid('Unexpected multiple PayPal test authorizations.')
      const auth=this.resource(p.authorizations[0],s.amount)
      if(auth.status==='CREATED')return 'authorized'
      if(['VOIDED','EXPIRED','DENIED'].includes(auth.status)) return 'canceled'
      if(auth.status==='PENDING')return 'requires_more'
      if(auth.status==='CAPTURED'&&s.capture_id)return 'captured'
      return 'error'
    }
    return ['CREATED','PAYER_ACTION_REQUIRED','APPROVED'].includes(order.status)?'requires_more':'error'
  }
  private stateFromOrder(order:Order,s:State):State {
    const p=this.unit(order,s).payments
    const auth=p?.authorizations?.length===1?this.resource(p.authorizations[0],s.amount):undefined
    const cap=p?.captures?.length===1?this.resource(p.captures[0],s.amount):undefined
    return this.sign({...s,status:order.status,...(auth?{authorization_id:auth.id}:{}),...(cap?{capture_id:cap.id}:{})})
  }
  async authorizePayment(input:AuthorizePaymentInput):Promise<AuthorizePaymentOutput> {
    const s=this.checked(input.data,input.context?.session_id)
    if(s.status==='CANCELED_LOCAL')return {data:s,status:'canceled'}
    let order=await this.remote(s)
    if(order.status==='APPROVED') {
      // A payer-approved order is NOT yet authorized; Medusa initiates it here.
      order=await this.api.call<Order>(`/v2/checkout/orders/${s.order_id}/authorize`,'POST',{},requestId('authorize',s.order_id))
      this.unit(order,s)
    }
    const status=this.sessionStatus(order,s)
    const data=this.stateFromOrder(order,s)
    if(status==='authorized'&&(!data.authorization_id||order.status!=='COMPLETED')) invalid('PayPal did not confirm an authorization.')
    if(status==='captured'&&!data.capture_id) invalid('PayPal did not confirm a capture ID.')
    return {data,status}
  }
  async capturePayment(input:CapturePaymentInput):Promise<CapturePaymentOutput> {
    const s=this.checked(input.data), order=await this.remote(s), p=this.unit(order,s).payments
    if(!s.authorization_id||p?.authorizations?.length!==1||p.authorizations[0].id!==s.authorization_id) invalid('PayPal test authorization not found.')
    const auth=this.resource(await this.api.authorization(s.authorization_id),s.amount)
    if(auth.id!==s.authorization_id||!['CREATED','CAPTURED'].includes(auth.status)) invalid('PayPal test authorization cannot be captured.')
    // One full capture only. Medusa v2 currently doesn't give its capture amount
    // to providers, so the Admin HTTP route is also guarded against partial captures.
    const cap=s.capture_id ? await this.api.capture(s.capture_id) : await this.api.call<PaymentResource>(`/v2/payments/authorizations/${auth.id}/capture`,'POST',{amount:{currency_code:'EUR',value:s.amount},final_capture:true},requestId('capture',s.order_id,auth.id))
    this.resource(cap,s.amount)
    if(cap.status!=='COMPLETED'||(s.capture_id&&s.capture_id!==cap.id)) invalid('PayPal test capture is not completed; reconcile before retrying.')
    return {data:this.sign({...s,capture_id:cap.id,status:'CAPTURED'})}
  }
  async refundPayment(input:RefundPaymentInput):Promise<RefundPaymentOutput> {
    const s=this.checked(input.data), amount=euro(input.amount,s.currency_code)
    if(!s.capture_id||Number(amount)>Number(s.amount)||!validId(input.context?.idempotency_key)) invalid('PayPal test refund requires a completed capture and stable refund ID.')
    await this.remote(s)
    const cap=this.resource(await this.api.capture(s.capture_id),s.amount)
    if(cap.id!==s.capture_id||!['COMPLETED','PARTIALLY_REFUNDED','REFUNDED'].includes(cap.status)) invalid('PayPal test capture cannot be refunded.')
    const refund=this.resource(await this.api.call<PaymentResource>(`/v2/payments/captures/${s.capture_id}/refund`,'POST',{amount:{currency_code:'EUR',value:amount}},requestId('refund',s.capture_id,input.context!.idempotency_key!)),amount)
    if(refund.status!=='COMPLETED') invalid('PayPal test refund is not completed; reconcile before retrying.')
    return {data:this.sign({...s,last_refund_id:refund.id,status:'REFUND_COMPLETED'})}
  }
  async cancelPayment(input:CancelPaymentInput):Promise<CancelPaymentOutput> {
    const s=this.checked(input.data), order=await this.remote(s), p=this.unit(order,s).payments
    if(s.capture_id||p?.captures?.length) invalid('Captured PayPal test payments require a refund, not cancellation.')
    if(!p?.authorizations?.length) return {data:this.sign({...s,status:'CANCELED_LOCAL'})}
    if(p.authorizations.length!==1) invalid('Unexpected multiple PayPal test authorizations.')
    const a=this.resource(p.authorizations[0],s.amount)
    let auth=this.resource(await this.api.authorization(a.id),s.amount)
    if(auth.id!==a.id) invalid('PayPal test authorization identity mismatch.')
    if(auth.status==='CREATED') {
      await this.api.call(`/v2/payments/authorizations/${a.id}/void`,'POST',undefined,requestId('void',s.order_id,a.id))
      auth=this.resource(await this.api.authorization(a.id),s.amount)
    }
    if(!['VOIDED','EXPIRED','DENIED'].includes(auth.status)) invalid('PayPal authorization cannot be voided. Reconcile test payment first.')
    return {data:this.sign({...s,authorization_id:a.id,status:'VOIDED'})}
  }
  async deletePayment(input:DeletePaymentInput):Promise<DeletePaymentOutput> {
    // The failed-create compensation may provide only original untrusted input.
    // There is no PayPal order cancellation endpoint for an unapproved order.
    if(!input.data?.state_sig)return {data:{}}
    return this.cancelPayment(input)
  }
  async getPaymentStatus(input:GetPaymentStatusInput):Promise<GetPaymentStatusOutput> {
    const s=this.checked(input.data,input.context?.session_id)
    if(s.status==='CANCELED_LOCAL')return {data:s,status:'canceled'}
    const order=await this.remote(s)
    return {data:this.stateFromOrder(order,s),status:this.sessionStatus(order,s)}
  }
  async retrievePayment(input:RetrievePaymentInput):Promise<RetrievePaymentOutput> {
    const s=this.checked(input.data,input.context?.session_id),order=await this.remote(s)
    // Never persist PayPal payer details, unneeded metadata, tokens or secrets.
    return {data:this.stateFromOrder(order,s)}
  }
  async getWebhookActionAndData(payload:ProviderWebhookPayload['payload']):Promise<WebhookActionResult> {
    await this.api.verifyWebhook(payload.data,payload.headers)
    // Verified event acknowledgment is intentionally read-only in this milestone.
    // Do not automatically complete a cart or recapture after a replayed event.
    return {action:'not_supported'}
  }
}
export default PayPalSandboxProvider

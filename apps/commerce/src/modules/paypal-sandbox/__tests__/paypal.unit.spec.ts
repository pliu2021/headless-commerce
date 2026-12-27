import { euro } from '../service'
import { PayPalApi, requestId } from '../api'
import { modeFromEnv, validateOptions, PayPalOptions } from '../config'

const options:PayPalOptions={mode:'mock',storefrontOrigin:'http://127.0.0.1:3000',brands:['orvel','veyrun'],stateSecret:'fictional-secret-for-unit-test-only-0000',mockPort:9100,mockToken:'fictional-mock-token-for-unit-test-only-0000'}

describe('PayPal sandbox-only safety',()=>{
  it('accepts major currency units and refuses fractions, non-EUR and excessive sums',()=>{
    expect(euro('349','eur')).toBe('349.00')
    expect(euro('0.01','EUR')).toBe('0.01')
    expect(()=>euro('0.001','EUR')).toThrow()
    expect(()=>euro('10','USD')).toThrow()
    expect(()=>euro('-10','EUR')).toThrow()
    expect(()=>euro('10000.01','EUR')).toThrow()
  })
  it('keeps localhost mock and fixed PayPal sandbox transports separate',()=>{
    expect(new PayPalApi(options).base).toBe('http://127.0.0.1:9100')
    expect(new PayPalApi({...options,mode:'sandbox',clientId:'fictional-unit-test-id',clientSecret:'fictional-unit-test-secret'}).base).toBe('https://api-m.sandbox.paypal.com')
    expect(()=>validateOptions({...options,mode:'live'} as unknown as PayPalOptions)).toThrow()
    expect(()=>validateOptions({...options,mode:'sandbox'})).toThrow()
    expect(()=>validateOptions({...options,clientId:'fake-real-credential'})).toThrow()
    expect(()=>validateOptions({...options,storefrontOrigin:'https://example.invalid'})).toThrow()
    expect(()=>validateOptions({...options,stateSecret:'short'})).toThrow()
  })
  it('rejects live mode environment with no fallback',()=>{
    const old=process.env.PAYPAL_SANDBOX_MODE
    try {process.env.PAYPAL_SANDBOX_MODE='live';expect(()=>modeFromEnv()).toThrow()}
    finally {if(old===undefined)delete process.env.PAYPAL_SANDBOX_MODE;else process.env.PAYPAL_SANDBOX_MODE=old}
  })
  it('allows only exact local and sandbox approval destinations bound to order',()=>{
    const mock=new PayPalApi(options)
    const sandbox=new PayPalApi({...options,mode:'sandbox',clientId:'fictional-unit-test-id',clientSecret:'fictional-unit-test-secret'})
    const order=(href:string)=>({id:'MOCK-ORDER-1',intent:'AUTHORIZE',status:'CREATED',links:[{rel:'payer-action',href}]})
    expect(mock.approvalUrl(order('http://127.0.0.1:9100/approve?token=MOCK-ORDER-1'))).toContain('127.0.0.1:9100')
    expect(sandbox.approvalUrl(order('https://www.sandbox.paypal.com/checkoutnow?token=MOCK-ORDER-1'))).toContain('sandbox.paypal.com')
    expect(()=>sandbox.approvalUrl(order('https://www.paypal.com/checkoutnow?token=MOCK-ORDER-1'))).toThrow()
    expect(()=>mock.approvalUrl(order('http://127.0.0.1:9100/approve?token=another'))).toThrow()
  })
  it('does not simulate successful webhook signature verification',async()=>{
    await expect(new PayPalApi(options).verifyWebhook({id:'fake',event_type:'PAYMENT.CAPTURE.COMPLETED'},{})).rejects.toThrow()
  })
  it('generates stable distinct operation identifiers',()=>{
    expect(requestId('authorize','order')).toEqual(requestId('authorize','order'))
    expect(requestId('capture','order')).not.toEqual(requestId('authorize','order'))
    expect(requestId('refund','capture','a')).not.toEqual(requestId('refund','capture','b'))
    expect(requestId('authorize','order')).toMatch(/^[a-f0-9]{36}$/)
  })
})

import { authenticate, defineMiddlewares, MedusaRequest, MedusaResponse, MedusaNextFunction } from '@medusajs/framework/http'
import { BigNumber, ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils'
import { PAYPAL_PROVIDER_ID, modeFromEnv } from '../modules/paypal-sandbox/config'
import {liserelleRoutes} from './liserelle-middleware'

export default defineMiddlewares({routes:[
  ...liserelleRoutes,
  // Raw Store API requests also bind the supplied brand to the actual cart's
  // sales channel, not client metadata. The test accepts synthetic email only.
  {matcher:'/store/payment-collections/:id/payment-sessions',method:'POST',middlewares:[async (req: MedusaRequest,res:MedusaResponse,next:MedusaNextFunction)=>{
    const body=req.body as {provider_id?:string;data?:{brand?:unknown}}|undefined
    if(body?.provider_id!==PAYPAL_PROVIDER_ID){next();return}
    if(modeFromEnv()==='off'){res.status(403).json({message:'PayPal test provider is disabled.'});return}
    const query=req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const {data:links}=await query.graph({entity:'cart_payment_collection',fields:['cart_id'],filters:{payment_collection_id:req.params.id}})
    if(links.length!==1||!links[0].cart_id){res.status(400).json({message:'PayPal test payment must belong to a cart.'});return}
    const {data:carts}=await query.graph({entity:'cart',fields:['id','sales_channel_id','email','currency_code'],filters:{id:links[0].cart_id}})
    const cart=carts[0]
    if(!cart?.sales_channel_id||cart.currency_code?.toLowerCase()!=='eur'||!cart.email?.endsWith('@example.invalid')){res.status(400).json({message:'Use the EUR test cart and synthetic example.invalid email.'});return}
    const {data:channels}=await query.graph({entity:'sales_channel',fields:['name'],filters:{id:cart.sales_channel_id}})
    const slug=channels[0]?.name.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
    if(!slug||body.data?.brand!==slug){res.status(400).json({message:'PayPal test brand does not match the cart channel.'});return}
    next()
  }]},
  // The provider interface does not currently receive capture amount. Reject a
  // partial amount at the Admin entry point before Medusa records any capture.
  {matcher:'/admin/payments/:id/capture',method:'POST',middlewares:[authenticate('user',['session','bearer','api-key']),async (req: MedusaRequest,res:MedusaResponse,next:MedusaNextFunction)=>{
    const service=req.scope.resolve(Modules.PAYMENT)
    const payment=await service.retrievePayment(req.params.id)
    const amount=(req.body as {amount?:unknown}|undefined)?.amount
    if(payment.provider_id===PAYPAL_PROVIDER_ID && amount!==undefined && (typeof amount!=='number' && typeof amount!=='string' || !new BigNumber(amount as string|number).bigNumber!.eq(new BigNumber(payment.amount).bigNumber!))) {
      res.status(400).json({message:'PayPal test provider supports a full capture only.'}); return
    }
    next()
  }]},
  // Standard Medusa webhook route queues before verification. Require our
  // synchronous, signature-verified read-only test endpoint instead.
  {matcher:'/hooks/payment/:provider',method:'POST',middlewares:[(req:MedusaRequest,res:MedusaResponse,next:MedusaNextFunction)=>{
    if(['paypal_sandbox',PAYPAL_PROVIDER_ID].includes(req.params.provider)) {res.status(404).json({message:'Use the sandbox webhook verification endpoint.'});return}
    next()
  }]},
]})

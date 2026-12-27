import type {MedusaRequest,MedusaResponse,MedusaNextFunction} from "@medusajs/framework/http"
import {ContainerRegistrationKeys} from "@medusajs/framework/utils"
import {LISERELLE_HANDLE,MAX_QUANTITY,readPersonalization,samePersonalization,validLiserelleQuantity} from "../lib/liserelle-personalization"
type CartLine={id:string;variant_id?:string;product_handle?:string;quantity:number;metadata?:unknown}
type Cart={id:string;sales_channel_id?:string;email?:string;currency_code?:string;items?:CartLine[]}
type Body={variant_id?:string;quantity?:number;metadata?:unknown}
const fail=(res:MedusaResponse,message="Invalid LISERELLE personalization.")=>res.status(400).json({message})
async function context(req:MedusaRequest){
 const query=req.scope.resolve(ContainerRegistrationKeys.QUERY)
 const {data:carts}=await query.graph({entity:"cart",fields:["id","sales_channel_id","email","currency_code","items.id","items.variant_id","items.product_handle","items.quantity","items.metadata"],filters:{id:req.params.id}})
 const cart=carts[0] as unknown as Cart|undefined
 if(!cart?.sales_channel_id)return {query,cart,brand:""}
 const {data:channels}=await query.graph({entity:"sales_channel",fields:["name"],filters:{id:cart.sales_channel_id}})
 return {query,cart,brand:channels[0]?.name||""}
}
async function add(req:MedusaRequest,res:MedusaResponse,next:MedusaNextFunction){
 const body=req.body as Body
 const {query,cart,brand}=await context(req)
 if(!cart||!body?.variant_id){next();return}
 const {data:variants}=await query.graph({entity:"product_variant",fields:["id","product.handle"],filters:{id:body.variant_id}})
 const isLiserelle=variants[0]?.product?.handle===LISERELLE_HANDLE
 if(!isLiserelle&&brand!=="LISERELLE"){next();return}
 if(!isLiserelle||brand!=="LISERELLE"||!validLiserelleQuantity(body.quantity)){fail(res);return}
 const p=readPersonalization(body.metadata)
 if(!p){fail(res);return}
 const existing=cart.items?.filter(i=>i.variant_id===body.variant_id).reduce((n,i)=>{const a=readPersonalization(i.metadata);return n+(a&&samePersonalization(a,p)?i.quantity:0)},0)||0
 if(existing+Number(body.quantity)>MAX_QUANTITY){fail(res,"Maximum 10 personalized pieces per composition.");return}
 next()
}
async function update(req:MedusaRequest,res:MedusaResponse,next:MedusaNextFunction){
 const {cart,brand}=await context(req)
 const body=req.body as Body
 const item=cart?.items?.find(i=>i.id===req.params.line_id)
 if(brand!=="LISERELLE"&&item?.product_handle!==LISERELLE_HANDLE){next();return}
 if(!item||brand!=="LISERELLE"||item.product_handle!==LISERELLE_HANDLE){fail(res);return}
 // Raw quantity zero invokes Medusa removal. Metadata is never accepted from
 // a different line or partial replacement; the full canonical record is mandatory.
 if(body?.quantity===0&&body.metadata===undefined){next();return}
 if(!validLiserelleQuantity(body?.quantity)||!readPersonalization(body.metadata===undefined?item.metadata:body.metadata)){fail(res);return}
 next()
}
async function complete(req:MedusaRequest,res:MedusaResponse,next:MedusaNextFunction){
 const {cart,brand}=await context(req)
 if(brand!=="LISERELLE"&&!cart?.items?.some(i=>i.product_handle===LISERELLE_HANDLE)){next();return}
 if(brand!=="LISERELLE"||cart?.currency_code?.toLowerCase()!=="eur"||!cart.email?.endsWith("@example.invalid")||!cart.items?.length||cart.items.some(i=>i.product_handle!==LISERELLE_HANDLE||!validLiserelleQuantity(i.quantity)||!readPersonalization(i.metadata))){fail(res,"Use a valid personalized EUR test cart and synthetic example.invalid buyer.");return}
 next()
}
export const liserelleRoutes=[
 {matcher:"/store/carts/:id/line-items",method:"POST" as const,middlewares:[add]},
 {matcher:"/store/carts/:id/line-items/:line_id",method:"POST" as const,middlewares:[update]},
 {matcher:"/store/carts/:id/complete",method:"POST" as const,middlewares:[complete]},
]

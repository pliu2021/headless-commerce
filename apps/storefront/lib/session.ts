import {createHmac,timingSafeEqual} from "node:crypto";
import type {BrandSlug} from "./brands";
export type SessionPurpose="cart"|"order"|"paypal";
type Payload={v:1;brand:BrandSlug;purpose:SessionPurpose;id:string;exp:number};
const maxAge=7*24*60*60*1000;
const safeId=(value:string)=>/^[a-zA-Z0-9_-]{1,150}$/.test(value);
export function signingSecret():string {
 const secret=process.env.STOREFRONT_SESSION_SECRET;
 if(!secret||Buffer.byteLength(secret)<32)throw new Error("Storefront session secret is missing or too short.");
 return secret;
}
function signature(payload:string,secret:string){return createHmac("sha256",secret).update(payload).digest();}
export function makeSession(brand:BrandSlug,purpose:SessionPurpose,id:string,secret:string,now=Date.now()):string{
 if(Buffer.byteLength(secret)<32||!safeId(id))throw new Error("Invalid session parameters");
 const payload=Buffer.from(JSON.stringify({v:1,brand,purpose,id,exp:now+maxAge} satisfies Payload)).toString("base64url");
 return payload+"."+signature(payload,secret).toString("base64url");
}
export function readSession(token:string|undefined,brand:BrandSlug,purpose:SessionPurpose,secret:string,now=Date.now()):string|undefined {
 if(!token||token.length>1024||Buffer.byteLength(secret)<32)return;
 const [payload,mac,...rest]=token.split(".");if(!payload||!mac||rest.length)return;
 if(!/^[A-Za-z0-9_-]+$/.test(payload)||!/^[A-Za-z0-9_-]+$/.test(mac))return;
 try{
  const actual=Buffer.from(mac,"base64url"),expected=signature(payload,secret);
  // Enforce canonical encoding to reject non-significant-bit variations.
  if(actual.toString("base64url")!==mac||actual.length!==expected.length||!timingSafeEqual(actual,expected))return;
  const data=JSON.parse(Buffer.from(payload,"base64url").toString("utf8")) as Payload;
  if(data.v!==1||data.brand!==brand||data.purpose!==purpose||typeof data.id!=="string"||!safeId(data.id)||!Number.isSafeInteger(data.exp)||data.exp<=now||data.exp>now+maxAge+60000)return;
  return data.id;
 }catch{return;}
}

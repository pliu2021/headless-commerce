import "server-only";
import { CommerceError, createPaymentSession, ensurePaymentCollection } from "./medusa";
import type { BrandSlug } from "./brands";
import type { Cart, PaymentCollection, PaymentSession } from "./types";

import {safePayPalApproval,type PayPalMode} from "./paypal-policy";
export type {PayPalMode} from "./paypal-policy";
export const PAYPAL_PROVIDER="pp_paypal_sandbox";
const safeId=(value:unknown):value is string=>typeof value==="string"&&/^[a-zA-Z0-9_-]{1,150}$/.test(value);
export function paypalMode():PayPalMode|undefined {
 const mode=process.env.PAYPAL_SANDBOX_MODE;
 return mode==="mock"||mode==="sandbox"?mode:undefined;
}
/** Only the server chooses the provider and accepts a matching approval URL. */
export function approvalUrl(raw:unknown,token:string,mode:PayPalMode):string {
 const url=safePayPalApproval(raw,token,mode,process.env.PAYPAL_MOCK_PORT||"9100");
 if(!url)throw new CommerceError(502,"Unexpected PayPal approval destination. No redirect was made.");
 return url;
}
function currentSession(collection:PaymentCollection|undefined|null):PaymentSession|undefined {
 const sessions=collection?.payment_sessions;
 // Medusa checkout authorizes the selected active session. Refuse ambiguous sessions.
 if(!sessions||sessions.length!==1||sessions[0].provider_id!==PAYPAL_PROVIDER)return undefined;
 return sessions[0];
}
function matchingData(session:PaymentSession|undefined,cart:Cart,mode:PayPalMode) {
 const d=session?.data;
 if(!session||!d||d.mode!==mode||!safeId(d.order_id)||d.intent!=="AUTHORIZE"||d.currency_code!=="EUR"||cart.currency_code.toLowerCase()!=="eur")return;
 // Monetary values here are informational, sourced entirely from Medusa.
 // The provider independently verifies the latest PayPal amount, currency and remote status.
 if(typeof cart.total!=="number"||!Number.isFinite(cart.total)||cart.total<=0||typeof d.amount!=="string"||!/^(0|[1-9][0-9]*)\.[0-9]{2}$/.test(d.amount)||Number(d.amount)!==cart.total)return;
 return {token:d.order_id,rawUrl:d.approval_url};
}
export function verifyPayPalSession(cart:Cart,token:string,mode:PayPalMode):void {
 if(!safeId(token)||matchingData(currentSession(cart.payment_collection),cart,mode)?.token!==token)
  throw new CommerceError(409,"This PayPal test session no longer matches your bag. Start a new sandbox checkout.");
}
export async function beginPayPal(brand:BrandSlug,cart:Cart,mode:PayPalMode,activeToken?:string) {
 const existing=matchingData(currentSession(cart.payment_collection),cart,mode);
 if(existing&&existing.token===activeToken)return {token:existing.token,approvalUrl:approvalUrl(existing.rawUrl,existing.token,mode)};
 const collection=await ensurePaymentCollection(brand,cart);
 const payment=await createPaymentSession(brand,collection,PAYPAL_PROVIDER,{brand});
 const created=matchingData(currentSession(payment),cart,mode);
 if(!created)throw new CommerceError(502,"PayPal test session is inconsistent with the bag. No redirect was made.");
 return {token:created.token,approvalUrl:approvalUrl(created.rawUrl,created.token,mode)};
}

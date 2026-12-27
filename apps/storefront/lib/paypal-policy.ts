export type PayPalMode="mock"|"sandbox";
/** Fail closed for provider-supplied redirect destinations. Not an approval check. */
export function safePayPalApproval(raw:unknown,token:string,mode:PayPalMode,mockPort="9100"):string|undefined {
 if(typeof raw!=="string"||raw.length>2048||!/^[a-zA-Z0-9_-]{1,150}$/.test(token))return;
 if(mode==="mock"&&(!/^[1-9][0-9]{0,4}$/.test(mockPort)||Number(mockPort)>65535))return;
 let url:URL;
 try{url=new URL(raw);}catch{return;}
 const expected=mode==="mock"?`http://127.0.0.1:${mockPort}`:"https://www.sandbox.paypal.com";
 const path=mode==="mock"?"/approve":"/checkoutnow";
 if(url.origin!==expected||url.pathname!==path||url.username||url.password||url.hash||url.searchParams.getAll("token").length!==1||url.searchParams.get("token")!==token)return;
 // No redirect-like query parameter supplied by an upstream can pivot to an
 // arbitrary destination. The Orders API approval links use the order token.
 if([...url.searchParams.keys()].some(key=>key!=="token"))return;
 return url.href;
}

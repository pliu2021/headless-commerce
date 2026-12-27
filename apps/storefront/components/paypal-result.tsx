"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {useRouter} from "next/navigation";
import Link from "next/link";
import {useCart} from "./cart-state";

export function PayPalResult({kind}:{kind:"return"|"cancel"}){
 const {brand,request}=useCart();
 const router=useRouter();
 const [status,setStatus]=useState<"working"|"done"|"error">("working");
 const once=useRef(false);
 const token=useRef<string|undefined>(undefined);
 const handle=useCallback(async()=>{
  setStatus("working");
  try{
   const t=token.current;
   if(kind==="return"){
    if(!t)throw new Error("Missing test approval reference.");
    // Sandbox redirect parameters are untrusted. The BFF checks the signed
    // session and the provider independently confirms the remote approval.
    const d=await request({action:"paypal-complete",token:t});
    if(!d.order?.id)throw new Error("No simulated order was completed.");
    setStatus("done");
    router.replace(`/${brand}/order/${d.order.id}`);
   }else{
    await request({action:"paypal-cancel",...(t?{token:t}:{})});
    setStatus("done");
   }
  }catch{setStatus("error");}
 },[kind,brand,request,router]);
 useEffect(()=>{
  if(once.current)return;
  once.current=true;
  const query=new URLSearchParams(window.location.search);
  const candidates=query.getAll("token");
  token.current=candidates.length===1?candidates[0]:undefined;
  void Promise.resolve().then(handle);
 },[handle]);
 return <div className="status-panel" data-testid="paypal-result" data-state={status}>
  <p className="eyebrow">PayPal sandbox test · no real payment</p>
  {status==="working"&&<><h1>{kind==="return"?"Checking your test payment…":"Canceling sandbox checkout…"}</h1><p role="status">Please wait while the development store verifies the test session.</p></>}
  {status==="done"&&<><h1>{kind==="cancel"?"Test payment canceled.":"Order created."}</h1><p>{kind==="cancel"?"No order was placed through this callback. Your bag is still available.":"Opening your simulated order confirmation…"}</p></>}
  {status==="error"&&<><h1>Test payment not completed.</h1><p role="alert">This test session could not be verified. No order confirmation was issued. Return to your bag or retry once if the service was temporarily unavailable.</p>{kind==="return"&&<button type="button" className="primary-button" onClick={()=>void handle()} data-testid="retry-paypal">Retry test verification</button>}</>}
  {status!=="working"&&<Link href={`/${brand}/checkout`} className="text-link">Return to checkout</Link>}
 </div>;
}

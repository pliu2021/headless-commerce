import type {Metadata} from "next";
import {notFound} from "next/navigation";
import {paypalMode} from "@/lib/paypal";
import {PayPalResult} from "@/components/paypal-result";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"PayPal sandbox test",robots:{index:false,follow:false,nocache:true},referrer:"no-referrer"};
export default async function PayPalResultPage({params}:{params:Promise<{brand:string;result:string}>}){
 const {result}=await params;
 if(!paypalMode()||(result!=="return"&&result!=="cancel"))notFound();
 return <section className="section-wrap commerce-page"><PayPalResult kind={result}/></section>;
}

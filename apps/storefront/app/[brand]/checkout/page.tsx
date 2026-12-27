import type {Metadata} from "next";
import Link from "next/link";
import {CheckoutView} from "@/components/checkout-view";
import {paypalMode} from "@/lib/paypal";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Demo checkout",robots:{index:false,follow:false}};
export default async function CheckoutPage({params}:{params:Promise<{brand:string}>}){
 const {brand}=await params;const fr=brand==="liserelle";return <section className="section-wrap commerce-page"><div className="page-intro"><p className="eyebrow">{fr?"Commande de test":"Guest checkout"}</p><h1>{fr?"Votre composition.":"Make it yours."}</h1><Link href={`/${brand}/cart`} className="text-link">{fr?"Retour au panier":"Back to bag"}</Link></div><CheckoutView paypalMode={paypalMode()}/></section>;
}

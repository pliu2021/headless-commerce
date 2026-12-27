import type {Metadata} from "next";
import Link from "next/link";
import {CartView} from "@/components/cart-view";
export const metadata:Metadata={title:"Your bag",robots:{index:false,follow:false}};
export default async function CartPage({params}:{params:Promise<{brand:string}>}){
 const {brand}=await params;const fr=brand==="liserelle";return <section className="section-wrap commerce-page"><div className="page-intro"><p className="eyebrow">{fr?"Votre composition":"Your selection"}</p><h1>{fr?"Votre panier.":"Shopping bag."}</h1><Link href={`/${brand}/collection`} className="text-link">{fr?"Continuer à personnaliser":"Continue exploring"}</Link></div><CartView/></section>;
}

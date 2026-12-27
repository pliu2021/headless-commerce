import Link from "next/link";
import {getBrand} from "@/lib/brands";
import {ProductArt} from "@/components/catalog";
import {Arrow} from "@/components/chrome";
export default function Page(){
 return <main className="atelier-page" id="main">
   <div className="atelier-top"><span>COMMERCE ATELIER</span><span>01 — 02 / DESIGN STUDIES</span></div>
   <div className="atelier-intro"><p className="eyebrow">One technology. Two perspectives.</p><h1>A study in<br/>online retail.</h1><p>Two original fictional brands, built on one shared commerce engine. Explore distinct identities and test actual catalog, bag, and guest checkout workflows. No real payment.</p></div>
   <div className="atelier-tiles">{(["orvel","veyrun"] as const).map(s=>{const b=getBrand(s);return <Link key={s} href={`/${s}`} className={`atelier-tile ${s}`}><ProductArt art={b.visuals[0].art} alt={b.visuals[0].alt}/><div><h2>{b.wordmark}</h2><p>{b.tagline}.</p><span>Enter concept store <Arrow/></span></div></Link>})}</div>
   <div className="atelier-end">Private design demonstration. All products and brands fictional. No live commerce.</div>
 </main>
}

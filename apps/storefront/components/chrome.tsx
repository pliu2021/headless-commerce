"use client";
import Link from "next/link";
import type {Brand} from "@/lib/brands";
import {useCart} from "./cart-state";
export function Arrow({className=""}:{className?:string}){
  return <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M3 12h16M13 6l6 6-6 6"/></svg>;
}
export function BagIcon(){
  return <svg width="20" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M5 8h14l2 13H3L5 8zM9 10V6a3 3 0 0 1 6 0v4"/></svg>;
}
export function Header({brand}:{brand:Brand}){
  const {cart}=useCart();
  const count=cart?.items?.reduce((sum,item)=>sum+item.quantity,0)||0;
  if(brand.slug==="liserelle")return <header className="masthead"><div className="masthead-inner"><Link href="/liserelle" className="brand" aria-label="Liserelle, accueil">LISERELLE<span>ATELIER DE PERSONNALISATION</span></Link><span className="edition">ÉDITION PRIVÉE · DÉMONSTRATION</span><Link href="/liserelle/cart" className="bag-toggle" data-testid="cart-link"><BagIcon/><span>Panier <span className="bag-count">{count}</span></span></Link></div></header>;
  return <header className="site-header">
    <Link href={`/${brand.slug}`} className="wordmark" aria-label={`${brand.name} homepage`}>{brand.wordmark}</Link>
    <nav aria-label="Primary navigation" className="main-nav">
      <Link href={`/${brand.slug}/collection`}>Collection</Link>
      <Link className="story-nav" href={`/${brand.slug}#story`}>{brand.slug==="orvel"?"Studio":"Field notes"}</Link>
    </nav>
    <Link href={`/${brand.slug}/cart`} className="bag-link" data-testid="cart-link"><BagIcon/><span className="bag-label">Bag</span>{" "}<span className="bag-count">{count}</span><span className="sr-only"> items</span></Link>
  </header>
}
export function Footer({brand}:{brand:Brand}){
  if(brand.slug==="liserelle")return <footer className="footer"><div><Link href="/liserelle" className="footer-brand">LISERELLE</Link><span>Un prénom, une attention.</span></div><p>Prototype privé · France · 2026</p></footer>;
  return <footer className="site-footer">
    <div><Link href={`/${brand.slug}`} className="wordmark">{brand.wordmark}</Link><p className="footer-tagline">{brand.tagline}</p></div>
    <div><p className="eyebrow">Explore</p><Link href={`/${brand.slug}/collection`}>Collection</Link><Link href={`/${brand.slug}#story`}>{brand.slug==="orvel"?"Our studio":"Field notes"}</Link></div>
    <div><p className="eyebrow">Studio demonstration</p><p>Fictional brand and product concepts.<br/>Orders are simulated. No real payment.</p><Link href={`/${brand.other}`}>Explore {brand.other==="orvel"?"ORVÉL":"VEYRUN"} <Arrow/></Link></div>
    <div className="copyright">© 2026 {brand.name} concept. <Link href="/">Commerce atelier / technology demo</Link></div>
  </footer>
}

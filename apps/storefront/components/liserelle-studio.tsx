"use client";
import {useEffect,useId,useRef,useState,type CSSProperties,type FormEvent} from "react";
import Image from "next/image";
import Link from "next/link";
import {useCart} from "./cart-state";
import {BagIcon} from "./chrome";
import {available} from "@/lib/format";
import type {Product} from "@/lib/types";
import {FABRIC,THREADS,MAX_NAME,MAX_QUANTITY,parts,validateName,type ThreadId} from "@/lib/liserelle-personalization";
const euro=(amount:number|null)=>amount===null?"—":new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"}).format(amount);
const otherFabrics=[["Bleu","#a6bbc8"],["Vert","#a7b49c"],["Jaune","#e5cc84"],["Violet","#c7b9d1"]];
const swatch=(color:string)=>({"--swatch":color} as CSSProperties);
export function LiserellePreview({name,thread}:{name:string;thread:ThreadId}){
 const ref=useRef<SVGTextElement>(null),id=useId().replace(/:/g,"");
 const preview=parts(name).slice(0,MAX_NAME).join("");
 const [size,setSize]=useState(145);
 const color=THREADS[thread].color;
 useEffect(()=>{
  let cancelled=false;
  const fit=()=>{if(cancelled||!ref.current)return;const length=ref.current.getComputedTextLength();if(length>0){const actual=parseFloat(ref.current.getAttribute("font-size")||"145");setSize(Math.min(175,Math.max(32,actual*665/length)))}};
  void document.fonts.ready.then(fit);
  return()=>{cancelled=true};
 },[preview,thread]);
 return <figure className="product-visual">
  <div className="photo-stage"><div className="preview-mark"><span className="preview-dot"/>APERÇU EN DIRECT</div>
   <div className="image-surface has-photo" role="img" aria-label={`Aperçu de la trousse Rose rayé, prénom ${preview||"non saisi"}, fil n° ${thread} ${THREADS[thread].label}`}>
    <Image src="/liserelle/pouch-base.webp" alt="" fill sizes="(max-width:760px) 100vw, 58vw" unoptimized className="pouch-photo" preload/>
    <svg className="embroidery-overlay" viewBox="0 0 1000 1000" aria-hidden="true" focusable="false" preserveAspectRatio="none">
     <defs><filter id={id} x="-14%" y="-30%" width="128%" height="160%">
      <feTurbulence type="fractalNoise" baseFrequency=".57 .38" numOctaves="2" seed="12" result="grain"/>
      <feColorMatrix in="grain" type="matrix" values="0 0 0 0 .11 0 0 0 0 .06 0 0 0 0 .04 .30 0 0 0 .03" result="grain-shade"/>
      <feComposite in="grain-shade" in2="SourceAlpha" operator="in" result="fiber"/><feBlend in="SourceGraphic" in2="fiber" mode="multiply" result="textured"/><feDropShadow in="textured" dx="1.8" dy="3.2" stdDeviation="1.5" floodColor="#3b2630" floodOpacity=".42"/>
     </filter></defs>
     <g className="embroidery-layer">
      <text x="500" y="540" dy=".30em" textAnchor="middle" fill="#3c2935" opacity=".27" fontSize={size} transform="translate(0 3)">{preview}</text>
      <text ref={ref} x="500" y="540" dy=".30em" textAnchor="middle" fill={color} fontSize={size} stroke={color} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" paintOrder="stroke fill" filter={`url(#${id})`}>{preview}</text>
      <text x="500" y="540" dy=".30em" textAnchor="middle" fill="none" stroke="#fff" strokeWidth="1.35" strokeDasharray="2.4 3.8" strokeLinecap="round" strokeOpacity=".22" fontSize={size}>{preview}</text>
     </g>
    </svg>
   </div><div className="stage-label"><span>Rose rayé</span><span> / </span><span>Fil n° {thread} · {THREADS[thread].label}</span></div>
  </div>
  <figcaption className="caption"><span>Les détails prennent forme au fil de vos choix.</span><span>Aperçu indicatif · couleurs et écriture approchées.</span></figcaption><div className="visual-footer" aria-hidden="true"><span>VOTRE PRÉNOM</span><span>VOTRE COULEUR</span><span>VOTRE TROUSSE</span></div>
 </figure>
}
export function LiserelleStudio({product,error=false}:{product:Product|null;error?:boolean}){
 const [name,setName]=useState("Camille"),[thread,setThread]=useState<ThreadId>("9"),[quantity,setQuantity]=useState(1),[added,setAdded]=useState(false);
 const {ready,loading,busy,error:cartError,request,clearError}=useCart();
 const variant=product?.variants?.find(v=>v.title==="Red");
 const price=typeof variant?.calculated_price?.calculated_amount==="number"?variant.calculated_price.calculated_amount:null;
 const validated=validateName(name);
 const canBuy=!!variant&&price!==null&&available(variant)&&ready&&!busy&&validated.valid&&quantity>=1&&quantity<=MAX_QUANTITY;
 async function add(e:FormEvent){e.preventDefault();if(!canBuy||!variant||!product)return;clearError();setAdded(false);try{await request({action:"add",handle:product.handle,variantId:variant.id,quantity,personalization:{name:validated.value,thread,fabric:FABRIC.id}});setAdded(true)}catch{}}
 function reset(){setName("Camille");setThread("9");setQuantity(1);setAdded(false);clearError()}
 return <>
 <section className="product-grid" aria-labelledby="product-heading">
  <div className="product-intro"><p className="eyebrow">L’ESPRIT DE L’ATELIER</p><h1 id="product-heading">Une trousse.<br/>Une signature.</h1><p className="product-size">26,5 × 17 × 6,5 cm · Dimensions fournisseur</p><div className="price-line"><span className="price" data-testid="detail-price">{euro(price)}</span><span className="demo-label">{price===null?"Catalogue déconnecté":"Prix du catalogue Medusa · Test"}</span></div><p className="lede">Inspirée du geste artisanal, la trousse se compose à la commande. Des rayures délicates, un prénom, un fil choisi avec soin.</p></div>
  <LiserellePreview name={validated.value} thread={thread}/>
  <form className="customiser" id="customiser" noValidate onSubmit={add} data-testid="liserelle-configurator" data-cart-state={loading?"initializing":ready?"ready":"error"}>
   <fieldset className="field color-line"><legend>Couleur de la trousse <span className="selection">Rose rayé</span></legend><div className="swatches" id="fabrics">
    <label className="swatch fabric-option"><input type="radio" name="fabric" value="rose" defaultChecked/><span className="fabric-swatch" style={swatch(FABRIC.color)} aria-hidden="true"/><span className="swatch-text">Rose rayé<br/><small>Réf. Red</small></span></label>
    {otherFabrics.map(([label,color])=><label key={label} className="swatch fabric-option unavailable"><input type="radio" name="fabric" value={label} disabled/><span className="fabric-swatch" style={swatch(color)} aria-hidden="true"/><span className="swatch-text">{label}<br/><small>À confirmer</small></span></label>)}
   </div><p className="field-help supplier-note">Seul le coloris fournisseur « Red » est identifié. Les autres teintes restent à confirmer.</p></fieldset>
   <div className="field name-field"><label htmlFor="liserelle-name" className="label-row">Votre prénom <span>{parts(validated.value).length} / {MAX_NAME}</span></label><input id="liserelle-name" data-testid="personalization-name" autoComplete="off" maxLength={128} value={name} onChange={e=>{setName(e.target.value);setAdded(false)}} aria-invalid={!validated.valid} aria-describedby="liserelle-name-help"/><p className={validated.valid?"field-help":"field-error"} id="liserelle-name-help">{validated.valid?"16 caractères maximum · Prénom fictif uniquement.":validated.message}</p></div>
   <fieldset className="field"><legend>Couleur du fil <span className="selection">N° {thread} · {THREADS[thread].label}</span></legend><div className="swatches thread-swatches">
   {Object.entries(THREADS).map(([key,v])=><label key={key} className="swatch thread-option" title={`N° ${key} · ${v.label}`}><input type="radio" name="thread" value={key} checked={thread===key} onChange={()=>{setThread(key as ThreadId);setAdded(false)}} aria-label={`N° ${key} · ${v.label}`} data-testid={`thread-${key}`}/><span className="thread-swatch" style={swatch(v.color)} aria-hidden="true"/><span className="swatch-text">{key}</span></label>)}
   <label className="swatch thread-option unavailable" title="N° 24 indisponible"><input type="radio" name="thread" value="24" disabled aria-label="N° 24 indisponible" data-testid="thread-24"/><span className="thread-swatch" style={swatch("#d9d4cf")} aria-hidden="true"/><span className="swatch-text">24</span></label>
   </div><p className="field-help supplier-note">26 teintes du nuancier fournisseur. N° 24 absent de la photo, non sélectionnable. Nuances à l’écran approximatives.</p></fieldset>
   <div className="order-main"><div className="quantity-field"><label htmlFor="liserelle-quantity">Quantité</label><div className="stepper"><button type="button" disabled={quantity<=1} onClick={()=>setQuantity(q=>Math.max(1,q-1))} aria-label="Diminuer la quantité">−</button><input id="liserelle-quantity" type="number" min={1} max={MAX_QUANTITY} value={quantity} readOnly aria-label="Quantité"/><button type="button" disabled={quantity>=MAX_QUANTITY} onClick={()=>setQuantity(q=>Math.min(MAX_QUANTITY,q+1))} aria-label="Augmenter la quantité">+</button></div></div><div className="total-field"><span>Total articles</span><strong data-testid="liserelle-line-total">{euro(price===null?null:price*quantity)}</strong></div></div>
   <button className="add-button" type="submit" disabled={!canBuy} data-testid="add-to-cart"><BagIcon/>{loading?"Connexion au panier…":busy?"Mise à jour…":"Ajouter au panier"}</button>
   <div className="form-footer"><span>Simulation uniquement · Aucun paiement réel</span><button type="button" onClick={reset}>Réinitialiser</button></div>
   {added&&<p role="status" className="liserelle-preview-status">Ajouté au panier. <Link className="text-link" href="/liserelle/cart">Voir le panier</Link></p>}
   {(error||!product)&&<p role="status" className="field-error">Catalogue indisponible. Achat désactivé.</p>}
   {product&&variant&&!available(variant)&&<p role="status" className="field-error">Stock de test indisponible.</p>}
   {cartError&&<p role="alert" className="field-error">{cartError}</p>}
   {!loading&&!ready&&<button type="button" className="secondary-button" disabled={busy} onClick={()=>void request({action:"get"}).catch(()=>{})}>Réessayer la connexion</button>}
  </form>
 </section>
 <section className="atelier-note" id="story" aria-labelledby="atelier-heading"><figure className="atelier-image"><Image src="/liserelle/atelier-detail.webp" width={1536} height={1024} alt="Illustration originale de trousse rayée et bobines de fil" unoptimized/><figcaption>Ambiance d’inspiration · Image conceptuelle</figcaption></figure><div className="atelier-copy"><div className="note-head"><p className="eyebrow">L’INSPIRATION ARTISANALE</p><h2 id="atelier-heading">Le soin du détail.<br/>Le plaisir du sur-mesure.</h2><p>Une attention pensée pour une personne, pas pour tout le monde. Le prénom devient un motif intime, et les couleurs font de chaque composition un cadeau singulier.</p></div><div className="note-details"><article><h3>Choisir les nuances</h3><p>Associez les rayures et le fil de broderie à votre goût.</p></article><article><h3>Écrire son prénom</h3><p>Regardez chaque lettre apparaître directement à l’écran.</p></article><article><h3>Vérifier la composition</h3><p>Retrouvez vos choix dans le panier de test.</p></article></div></div></section>
 <section className="demo-note" aria-label="À propos de ce prototype"><span className="demo-pill">PROTOTYPE</span><p>LISERELLE est un concept de boutique inspiré de l’artisanat. Visuels conceptuels, références fournisseur et rendu approximatifs. Catalogue et commandes dans un environnement de test uniquement. Aucun paiement, envoi ni donnée client réelle.</p></section>
 </>;
}

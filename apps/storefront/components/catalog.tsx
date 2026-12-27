import Link from "next/link";
import Image from "next/image";
import type { Brand } from "@/lib/brands";
import type {Product} from "@/lib/types";
import {minPrice,money} from "@/lib/format";
import {Arrow} from "./chrome";

export function ProductArt({art,alt,hero=false,className=""}:{art:string;alt:string;hero?:boolean;className?:string}){
  // Original SVG illustrations are resolution-independent and served locally.
  return <Image src={art} alt={alt} width={1200} height={900} unoptimized preload={hero}
    className={`product-art ${className}`} sizes={hero?"(max-width: 760px) 100vw, 58vw":"(max-width: 760px) 100vw, 34vw"}/>;
}

export function CatalogGrid({brand,products,error}:{brand:Brand;products:Product[];error?:boolean}){
  return <>
    {error&&<aside className="notice" role="status">Live catalog unavailable. These original product illustrations are design previews only. Purchasing is disabled until Medusa is connected.</aside>}
    {!error&&!products.length&&<aside className="notice" role="status">No published products are currently available.</aside>}
    <div className="catalog-grid">
      {brand.visuals.map((visual,i)=>{
        const product=products.find(p=>p.handle===visual.handle);
        const price=product?minPrice(product):null;
        const variants=product?.variants||[];
        const card=<>
          <div className="card-art"><ProductArt art={visual.art} alt={visual.alt}/><span className="card-index">0{i+1} / 03</span></div>
          <div className="card-copy">
            <div className="card-title"><h3>{product?.title||visual.name}</h3>{product&&price!==null&&<span data-testid="product-price">{money(price,variants[0]?.calculated_price?.currency_code||"eur")}</span>}</div>
            <div className="card-meta"><span>{visual.short}</span><span>{product?<Arrow/>:"Concept preview"}</span></div>
          </div>
        </>;
        return product ? <Link className="product-card" key={visual.handle} href={`/${brand.slug}/products/${visual.handle}`} data-testid="product-card">{card}</Link> : <article className="product-card unavailable" key={visual.handle}>{card}</article>;
      })}
    </div>
  </>
}

export function CollectionIntro({brand,products,error,home=false}:{brand:Brand;products:Product[];error?:boolean;home?:boolean}){
  return <section className="section-wrap" id="collection" aria-labelledby="collection-title">
    <div className="section-heading">
      <div><p className="eyebrow">{home?"01 / Explore collection":brand.label}</p><h2 id="collection-title">{brand.collectionTitle}</h2><p>{brand.collectionDescription}</p></div>
      {home&&<Link href={`/${brand.slug}/collection`} className="text-link">View the collection <Arrow/></Link>}
    </div>
    <CatalogGrid brand={brand} products={products} error={error}/>
  </section>
}

export function Hero({brand}:{brand:Brand}){
  const visual=brand.visuals[0];
  return <section className="hero">
    <div className="hero-copy">
      <p className="eyebrow hero-label"><span className="dot"/> {brand.label}</p>
      <h1>{brand.headline.map(line=><span key={line}>{line}</span>)}</h1>
      <p className="hero-description">{brand.introduction}</p>
      <Link className="primary-button hero-button" href={`/${brand.slug}/collection`}>{brand.slug==="orvel"?"Discover the collection":"Explore the equipment"} <Arrow/></Link>
      <p className="hero-note">{brand.note}</p>
    </div>
    <div className="hero-image">
      <ProductArt art={visual.art} alt={visual.alt} hero />
      <div className="hero-image-caption"><span>{brand.heroCaption}</span><span>{brand.storyNumber}</span></div>
    </div>
  </section>
}
export function BrandStory({brand}:{brand:Brand}){
  const visual=brand.visuals[1];
  return <section className="brand-story" id="story">
    <div className="story-image"><ProductArt art={visual.art} alt={visual.alt}/></div>
    <div className="story-copy"><p className="eyebrow">{brand.slug==="orvel"?"02 / Our approach":"02 / The terrain"}</p><h2>{brand.storyHeadline}</h2><p>{brand.storyBody}</p><span className="story-index">{brand.storyNumber}</span></div>
  </section>
}

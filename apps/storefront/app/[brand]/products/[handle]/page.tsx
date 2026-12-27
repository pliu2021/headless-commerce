import {notFound} from "next/navigation";
import type {Metadata} from "next";
import Link from "next/link";
import {getBrand,isBrandSlug,visualFor} from "@/lib/brands";
import {productByHandle} from "@/lib/medusa";
import type {Product} from "@/lib/types";
import {safeJsonLd,minPrice,available} from "@/lib/format";
import {ProductArt} from "@/components/catalog";
import {LiserelleStudio} from "@/components/liserelle-studio";
import {ProductBuy} from "@/components/product-buy";
export const dynamic="force-dynamic";
export async function generateMetadata({params}:{params:Promise<{brand:string;handle:string}>}):Promise<Metadata>{
 const {brand,handle}=await params;if(!isBrandSlug(brand))return {};
 const b=getBrand(brand),v=visualFor(brand,handle);if(!v)return {};
 return {title:v.name+" / "+b.name,description:v.editorial+" "+v.short,alternates:{canonical:`/${brand}/products/${handle}`},openGraph:{title:v.name+" — "+b.name,description:v.editorial,images:[v.art]}};
}
export default async function ProductPage({params}:{params:Promise<{brand:string;handle:string}>}){
 const {brand,handle}=await params;if(!isBrandSlug(brand))notFound();
 const b=getBrand(brand),v=visualFor(brand,handle);if(!v)notFound();
 let product:Product|null=null;let error=false;
 try{product=await productByHandle(brand,handle);}catch{error=true;}
 if(!product&&!error)notFound();
 const site=(process.env.NEXT_PUBLIC_SITE_URL||"http://localhost:3000").replace(/\/$/,"");
 const price=product&&minPrice(product);
 const breadcrumbLd={"@context":"https://schema.org","@type":"BreadcrumbList",itemListElement:[
  {"@type":"ListItem",position:1,name:b.name,item:site+"/"+brand},
  {"@type":"ListItem",position:2,name:"Collection",item:site+"/"+brand+"/collection"},
  {"@type":"ListItem",position:3,name:product?.title||v.name,item:site+"/"+brand+"/products/"+handle}
 ]};
 const jsonLd=product&&{"@context":"https://schema.org","@type":"Product",name:product.title,description:product.description||v.short,image:site+v.art,brand:{"@type":"Brand",name:b.name},...(price!==null?{offers:{"@type":"Offer",price:price,priceCurrency:"EUR",url:site+`/${brand}/products/${handle}`,availability:product.variants?.some(available)?"https://schema.org/InStock":"https://schema.org/OutOfStock"}}:{})};
 if(brand==="liserelle")return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:safeJsonLd(breadcrumbLd)}}/>{jsonLd&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:safeJsonLd(jsonLd)}}/>}<LiserelleStudio product={product} error={error}/></>;
 return <div className="detail-page">
   <script type="application/ld+json" dangerouslySetInnerHTML={{__html:safeJsonLd(breadcrumbLd)}}/>
   {jsonLd&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:safeJsonLd(jsonLd)}}/>}
   <nav className="breadcrumb" aria-label="Breadcrumb"><Link href={`/${brand}`}>Home</Link><span>/</span><Link href={`/${brand}/collection`}>Collection</Link><span>/</span><span>{product?.title||v.name}</span></nav>
   <section className="detail-grid">
    <div className="detail-art"><ProductArt art={v.art} alt={v.alt} hero/><span className="detail-caption">ORIGINAL PRODUCT STUDY / 2026</span></div>
    <div className="detail-copy">
     <p className="eyebrow">{b.name} / {v.short}</p><h1>{product?.title||v.name}</h1><p className="detail-edition">{v.editorial}</p><p>{product?.description||"Original design concept, not a physical product."}</p>
     {product?<ProductBuy product={product}/>:<p className="notice" role="status">Live commerce unavailable. Purchasing is disabled.</p>}
    </div>
   </section>
   <section className="spec-section"><p className="eyebrow">Design details</p><h2>Considered in every detail.</h2><div className="spec-grid">{v.spec.map((s,i)=><div key={s}><span>0{i+1}</span><h3>{s}</h3></div>)}</div><p className="fineprint muted">Fictional concept features. Not a real product specification.</p></section>
 </div>;
}

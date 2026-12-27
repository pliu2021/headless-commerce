import {notFound} from "next/navigation";
import type {Metadata} from "next";
import {getBrand,isBrandSlug} from "@/lib/brands";
import {catalog} from "@/lib/medusa";
import {LiserelleStudio} from "@/components/liserelle-studio";
import {CatalogGrid} from "@/components/catalog";
import type {Product} from "@/lib/types";
export const dynamic="force-dynamic";
export async function generateMetadata({params}:{params:Promise<{brand:string}>}):Promise<Metadata>{
 const {brand}=await params;if(!isBrandSlug(brand))return {};
 const b=getBrand(brand);return {title:"Collection / "+b.name,description:b.collectionDescription,alternates:{canonical:`/${brand}/collection`}};
}
export default async function Collection({params}:{params:Promise<{brand:string}>}){
 const {brand}=await params;if(!isBrandSlug(brand))notFound();
 const b=getBrand(brand);let products:Product[]=[];let error=false;
 try{({products}=await catalog(brand));}catch{error=true;}
 if(brand==="liserelle")return <LiserelleStudio product={products[0]||null} error={error}/>;
 return <div className="section-wrap collection-page">
   <div className="page-intro"><p className="eyebrow">{b.label}</p><h1>{b.collectionTitle}</h1><p>{b.collectionDescription}</p><p className="fineprint muted" data-testid="catalog-live-status">{error?"Design preview — live catalog disconnected":`${products.length} objects · Live Medusa catalog · EUR`}</p></div>
   <CatalogGrid brand={b} products={products} error={error}/>
 </div>
}

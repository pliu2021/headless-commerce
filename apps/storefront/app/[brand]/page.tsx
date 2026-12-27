import {notFound} from "next/navigation";
import {getBrand,isBrandSlug} from "@/lib/brands";
import {catalog} from "@/lib/medusa";
import {LiserelleStudio} from "@/components/liserelle-studio";
import {Hero,CollectionIntro,BrandStory} from "@/components/catalog";
import {safeJsonLd} from "@/lib/format";
import type {Product} from "@/lib/types";
export const dynamic="force-dynamic";
export default async function Home({params}:{params:Promise<{brand:string}>}){
 const {brand}=await params;if(!isBrandSlug(brand))notFound();
 const b=getBrand(brand);let products:Product[]=[];let error=false;
 try{({products}=await catalog(brand));}catch{error=true;}
 if(brand==="liserelle")return <LiserelleStudio product={products[0]||null} error={error}/>;
 return <>
 <script type="application/ld+json" dangerouslySetInnerHTML={{__html:safeJsonLd({"@context":"https://schema.org","@type":"WebSite",name:b.name,url:(process.env.NEXT_PUBLIC_SITE_URL||"http://localhost:3000").replace(/\/$/,"")+"/"+brand,description:b.introduction})}}/>
 <Hero brand={b}/><CollectionIntro brand={b} products={products} error={error} home/><BrandStory brand={b}/>
 </>;
}

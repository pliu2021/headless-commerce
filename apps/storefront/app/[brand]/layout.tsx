import type {Metadata} from "next";
import {notFound} from "next/navigation";
import {brandSlugs,getBrand,isBrandSlug} from "@/lib/brands";
import {CartProvider} from "@/components/cart-state";
import {Header,Footer} from "@/components/chrome";
import {safeJsonLd} from "@/lib/format";
export async function generateMetadata({params}:{params:Promise<{brand:string}>}):Promise<Metadata>{
 const {brand}=await params;if(!isBrandSlug(brand))return {};
 const b=getBrand(brand);
 return {title:b.name+" — "+b.tagline,description:b.introduction,alternates:{canonical:`/${b.slug}`},
 robots:{index:false,follow:false},openGraph:{title:b.name+" — "+b.tagline,description:b.introduction,images:[b.visuals[0].art],type:"website"}};
}
export function generateStaticParams(){return brandSlugs.map(brand=>({brand}))}
export default async function BrandLayout({children,params}:{children:React.ReactNode;params:Promise<{brand:string}>}){
 const {brand}=await params;if(!isBrandSlug(brand))notFound();
 const b=getBrand(brand);
 return <div className={`brand-shell brand-${b.slug}`} lang={brand==="liserelle"?"fr":"en"}><script type="application/ld+json" dangerouslySetInnerHTML={{__html:safeJsonLd({"@context":"https://schema.org","@type":"Brand",name:b.name,description:`Fictional concept: ${b.tagline}`})}}/><CartProvider brand={brand} key={brand}><Header brand={b}/><main id="main">{children}</main><Footer brand={b}/></CartProvider></div>;
}

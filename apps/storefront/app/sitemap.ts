import type {MetadataRoute} from "next";
import {brandSlugs} from "@/lib/brands";
import {catalog} from "@/lib/medusa";
export const dynamic="force-dynamic";
// Validate sitemap structure without allowing any indexing in the demo.
// Only actual published catalog products appear; carts/checkout/orders never do.
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
 const origin=(process.env.NEXT_PUBLIC_SITE_URL||"http://localhost:3000").replace(/\/$/,"");
 const paths=["/"];
 for(const brand of brandSlugs){
  paths.push("/"+brand,"/"+brand+"/collection");
  try{const{products}=await catalog(brand);paths.push(...products.map(p=>`/${brand}/products/${p.handle}`));}catch{}
 }
 return paths.map(path=>({url:origin+path}));
}

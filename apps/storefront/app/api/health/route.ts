import {NextResponse} from "next/server";
import {catalog} from "@/lib/medusa";
import {signingSecret} from "@/lib/session";
export const dynamic="force-dynamic";
export const runtime="nodejs";
// Demo readiness checks the actual runtime configuration, not the always-renderable design preview.
// Return only a boolean; never expose keys, backend URLs, cart data or exception contents.
export async function GET(){
  try{
    signingSecret();
    const [orvel,veyrun]=await Promise.all([catalog("orvel"),catalog("veyrun")]);
    if(!orvel.products.length||!veyrun.products.length)throw new Error("Unseeded catalog");
    return NextResponse.json({ready:true},{headers:{"Cache-Control":"no-store"}});
  }catch{return NextResponse.json({ready:false},{status:503,headers:{"Cache-Control":"no-store"}});}
}

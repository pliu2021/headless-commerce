import type {Metadata} from "next";
import "./globals.css";
import "./liserelle.css";
export const metadata:Metadata={
 title:{default:"Commerce Atelier | Three brand concepts",template:"%s | Commerce Atelier"},
 description:"An original, reusable headless commerce design study featuring fictional premium audio, technical outdoor, and personalized accessory brands.",
 robots:{index:false,follow:false,nocache:true},
 metadataBase:new URL(process.env.NEXT_PUBLIC_SITE_URL||"http://localhost:3000"),
};
export default function RootLayout({children}:{children:React.ReactNode}){
 return <html lang="en"><body><a href="#main" className="skip-link">Skip to content</a>{children}</body></html>;
}

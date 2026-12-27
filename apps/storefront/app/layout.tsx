import type {Metadata} from "next";
import "./globals.css";
export const metadata:Metadata={
 title:{default:"Commerce Atelier | Two brand concepts",template:"%s | Commerce Atelier"},
 description:"An original, reusable headless commerce design study featuring fictional premium audio and technical outdoor brands.",
 robots:{index:false,follow:false,nocache:true},
 metadataBase:new URL(process.env.NEXT_PUBLIC_SITE_URL||"http://localhost:3000"),
};
export default function RootLayout({children}:{children:React.ReactNode}){
 return <html lang="en"><body><a href="#main" className="skip-link">Skip to content</a>{children}</body></html>;
}

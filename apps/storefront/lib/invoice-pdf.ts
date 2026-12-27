import { PDFDocument,StandardFonts,rgb,type PDFFont,type PDFPage } from "pdf-lib";
import type {Invoice} from "./invoice-model.ts";
const ink=rgb(.10,.12,.15),muted=rgb(.35,.38,.42),rule=rgb(.82,.84,.86),red=rgb(.65,.12,.15);
function safe(s:string,font:PDFFont):string{
 // Standard PDF WinAnsi font supports French. Non-Latin text must be supplied
 // as a matching Latin transliteration by the seller, never silently replaced.
 try{font.encodeText(s);return s}catch{throw new Error("Texte non pris en charge: fournir une translittération latine vérifiée")}
}
const amount=(n:number)=> (n/100).toFixed(2).replace(".",",")+" EUR";
function wrap(s:string,font:PDFFont,size:number,width:number):string[]{
 safe(s,font);const out:string[]=[];let row="";
 for(const word of s.split(/\s+/)){
  const candidate=row?row+" "+word:word;
  if(font.widthOfTextAtSize(candidate,size)<=width){row=candidate;continue}
  if(row){out.push(row);row=""}
  if(font.widthOfTextAtSize(word,size)<=width){row=word;continue}
  // Only unusually long identifiers are broken character-by-character.
  for(const ch of word){if(font.widthOfTextAtSize(row+ch,size)>width){out.push(row);row=""}row+=ch}
 }
 if(row.trim())out.push(row.trimEnd());return out;
}
export async function renderInvoice(inv:Invoice):Promise<Uint8Array>{
 const doc=await PDFDocument.create();doc.setTitle("Facture commerciale - TEST");doc.setAuthor("Headless commerce - environnement de test");doc.setCreationDate(new Date(inv.issuedAt));doc.setModificationDate(new Date(inv.issuedAt));
 const font=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);
 const W=595.28,H=841.89,margin=44;let p:PDFPage,y=0;
 function draw(t:string,x:number,yy:number,size=10,f=font,color=ink){p.drawText(safe(t,f),{x,y:yy,size,font:f,color})}
 function line(yy:number){p.drawLine({start:{x:margin,y:yy},end:{x:W-margin,y:yy},thickness:.6,color:rule})}
 function newPage(){p=doc.addPage([W,H]);p.drawRectangle({x:0,y:H-39,width:W,height:39,color:rgb(.98,.93,.93)});draw("SPÉCIMEN TEST - AUCUNE VALEUR FISCALE / AUCUN PAIEMENT RÉEL",margin,H-25,10,bold,red);y=H-62;}
 function room(h:number){if(y-h<70)newPage()}
 function para(t:string,size=10,f=font,color=ink){for(const row of wrap(t,f,size,W-margin*2)){room(size+5);draw(row,margin,y,size,f,color);y-=size+5;}}
 function heading(t:string){room(32);y-=7;para(t,11,bold);y-=3;}
 newPage();para("FACTURE COMMERCIALE",24,bold);y-=4;para(inv.number,10,bold);para("Émise le "+inv.issuedAt.slice(0,10)+" | Commande du "+inv.orderedAt.slice(0,10));para("Référence commande : "+inv.orderId);if(inv.orderDisplayId!==null)para("N° commande : "+inv.orderDisplayId);para("Devise : EUR");
 heading("VENDEUR - PERSONNE PHYSIQUE (CHINE)");para(inv.seller.sellerName,12,bold);for(const l of inv.seller.sellerAddress)para(l);para("CHINE");if(inv.seller.registrationReference)para("Référence déclarée : "+inv.seller.registrationReference);
 heading("CLIENT - ADRESSE DE FACTURATION");for(const a of inv.buyer)para(a);y-=8;
 heading("DÉTAIL DE LA COMMANDE");
 for(const l of inv.lines){
  const words=wrap(l.description,bold,11,W-margin*2);
  room(words.length*16+55);line(y);y-=16;for(const w of words){draw(w,margin,y,11,bold);y-=15}
  para("Qté : "+l.quantity+" | Prix unitaire : "+amount(l.unitPrice)+(l.unitPriceIncludesTax?" TTC":" HT"));
  para("HT : "+amount(l.net)+"  |  TVA : "+amount(l.tax)+(l.rate===null?" (non perçue)":" (20 %)")+"  |  Total : "+amount(l.gross),10,font);y-=5;
 }
 room(95);line(y);y-=22;para("Total hors taxe : "+amount(inv.net),12,bold);para("TVA perçue : "+amount(inv.tax),12,bold);para("TOTAL COMMANDE : "+amount(inv.gross),17,bold);y-=8;
 para(inv.taxNotice,9,font,muted);para("Document de démonstration. Ne constitue ni une facture fiscale française, ni une fapiao chinoise, ni une preuve de paiement. Aucun envoi réel.",9,font,red);
 const pages=doc.getPages();for(let i=0;i<pages.length;i++){p=pages[i];line(46);draw("SPÉCIMEN TEST | "+inv.brand.toUpperCase()+" | "+(i+1)+"/"+pages.length,margin,30,9,font,muted)}
 return doc.save();
}

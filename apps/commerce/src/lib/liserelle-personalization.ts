// Supplier-reference test contract. No availability, manufacturing or font guarantee.
export const LISERELLE_HANDLE="liserelle-personalized-pouch";
export const MAX_NAME=16,MAX_QUANTITY=10;
export const FABRIC={id:"rose",label:"Rose rayé",supplierCode:"Red",color:"#e7b6be"} as const;
export const THREADS={
 "1":{label:"Écru",color:"#dfd3c6"},"2":{label:"Noir",color:"#0f1013"},"3":{label:"Blanc",color:"#dadff2"},"4":{label:"Rouge",color:"#b81d23"},"5":{label:"Orange",color:"#e34826"},"6":{label:"Rose vif",color:"#f28ba6"},"7":{label:"Fuchsia",color:"#d23f7e"},"8":{label:"Rose pâle",color:"#dca7ae"},"9":{label:"Bordeaux",color:"#6d131d"},"10":{label:"Violet foncé",color:"#382042"},"11":{label:"Beige",color:"#aa8f6c"},"12":{label:"Brun camel",color:"#6f4a29"},"13":{label:"Jaune",color:"#e9c552"},"14":{label:"Café",color:"#302420"},"15":{label:"Vert clair",color:"#abf577"},"16":{label:"Vert",color:"#2a704d"},"17":{label:"Vert foncé",color:"#192d29"},"18":{label:"Kaki foncé",color:"#333429"},"19":{label:"Bleu gris",color:"#8aa3bb"},"20":{label:"Bleu turquoise",color:"#2b7cab"},"21":{label:"Bleu roi",color:"#1e3361"},"22":{label:"Gris",color:"#99999b"},"23":{label:"Gris foncé",color:"#232328"},"25":{label:"Marine",color:"#1a1b26"},"26":{label:"Lavande",color:"#a38fbd"},"27":{label:"Bleu profond",color:"#151a2c"}
} as const;
export type ThreadId=keyof typeof THREADS;
export type Personalization={schema_version:1;name:string;thread:ThreadId;supplier_thread_code:string;supplier_fabric_code:"Red"};
export type PersonalizationInput={name:string;thread:ThreadId;fabric:"rose"};
const record=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==="object"&&!Array.isArray(v);
export const isThread=(v:unknown):v is ThreadId=>typeof v==="string"&&Object.prototype.hasOwnProperty.call(THREADS,v);
export function parts(value:string){return Array.from(value.normalize("NFC"))}
export function validateName(value:unknown){
 if(typeof value!=="string"||value.length>128||/[\u0000-\u001f\u007f]/.test(value))return {valid:false,value:"",message:"Prénom invalide."};
 const normalized=value.normalize("NFC").trim().replace(/ +/g," ");
 // Western Latin letters supported by the French PDF and preview font;
 // no digits, controls, markup, emoji or standalone combining marks.
 if(!normalized||parts(normalized).length>MAX_NAME)return {valid:false,value:normalized,message:"Saisissez 1 à 16 caractères."};
 if(!/^[A-Za-zÀ-ÖØ-öø-ÿŒœŠšŽžŸ]+(?:[ '\u2019-][A-Za-zÀ-ÖØ-öø-ÿŒœŠšŽžŸ]+)*$/u.test(normalized))return {valid:false,value:normalized,message:"Lettres latines, espaces, apostrophes et traits d’union uniquement."};
 return {valid:true,value:normalized,message:""};
}
export function normalizePersonalization(input:unknown):Personalization{
 if(!record(input)||Object.keys(input).sort().join(",")!=="fabric,name,thread"||input.fabric!==FABRIC.id||!isThread(input.thread))throw new Error("Composition non disponible.");
 const name=validateName(input.name);if(!name.valid)throw new Error(name.message);
 return {schema_version:1,name:name.value,thread:input.thread,supplier_thread_code:"Cotton thread color "+input.thread,supplier_fabric_code:"Red"};
}
export function readPersonalization(metadata:unknown):Personalization|null{
 // Persisted metadata is not accepted unless it is canonical and exact.
 if(!record(metadata)||Object.keys(metadata).join(",")!=="personalization"||!record(metadata.personalization))return null;
 const p=metadata.personalization;
 if(Object.keys(p).sort().join(",")!=="name,schema_version,supplier_fabric_code,supplier_thread_code,thread"||p.schema_version!==1||p.supplier_fabric_code!=="Red"||!isThread(p.thread))return null;
 try{const canonical=normalizePersonalization({name:p.name,thread:p.thread,fabric:"rose"});return p.name===canonical.name&&p.supplier_thread_code===canonical.supplier_thread_code?canonical:null}catch{return null}
}
export function samePersonalization(a:Personalization,b:Personalization){return a.name===b.name&&a.thread===b.thread&&a.supplier_fabric_code===b.supplier_fabric_code}
export function validLiserelleQuantity(v:unknown){return typeof v==="number"&&Number.isSafeInteger(v)&&v>=1&&v<=MAX_QUANTITY}

import {mkdir,readFile,writeFile,link,unlink} from "node:fs/promises";
import {join,isAbsolute} from "node:path";
import {randomUUID} from "node:crypto";
import {createInvoice,isInvoiceBrand,isInvoiceOrderId,type Invoice,type InvoiceConfig,type InvoiceOrder} from "./invoice-model.ts";
import { renderInvoice } from "./invoice-pdf.ts";
type Stored={invoice:Invoice;pdf:string};
export function invoiceStoreDir(env:Record<string,string|undefined>=process.env){const dir=env.INVOICE_STORE_DIR;if(!dir||!isAbsolute(dir))throw new Error("Absolute private INVOICE_STORE_DIR required");return dir}
function file(dir:string,brand:string,id:string){if(!isInvoiceOrderId(id)||!isInvoiceBrand(brand))throw new Error("Invalid invoice path");return join(dir,brand+"-"+id+".json")}
export async function readInvoice(dir:string,brand:string,id:string):Promise<Stored|null>{
 try{const item=JSON.parse(await readFile(file(dir,brand,id),"utf8")) as Stored;
  if(item.invoice?.version!==1||item.invoice.preview!==true||item.invoice.brand!==brand||item.invoice.orderId!==id||typeof item.pdf!=="string"||!Buffer.from(item.pdf,"base64").subarray(0,5).equals(Buffer.from("%PDF-")))throw new Error("Invalid private invoice snapshot");
  return item;
 }catch(e){if((e as NodeJS.ErrnoException).code==="ENOENT")return null;throw e}
}
export async function issueInvoice(dir:string,brand:string,id:string,cfg:InvoiceConfig,loadOrder:()=>Promise<InvoiceOrder>):Promise<Stored>{
 const existing=await readInvoice(dir,brand,id);if(existing)return existing;
 const order=await loadOrder();if(order.id!==id)throw new Error("Order mismatch");
 const invoice=createInvoice(order,brand,cfg),pdf=await renderInvoice(invoice),record={invoice,pdf:Buffer.from(pdf).toString("base64")};
 await mkdir(dir,{recursive:true,mode:0o700});
 const final=file(dir,brand,id),temp=join(dir,"."+randomUUID()+".tmp");
 // Immutable single-file record. Atomic no-replace link means concurrent
 // retries use the winner's exact invoice number, issue date and PDF bytes.
 try{await writeFile(temp,JSON.stringify(record),{mode:0o600,flag:"wx"});
  try{await link(temp,final);return record}catch(e){if((e as NodeJS.ErrnoException).code!=="EEXIST")throw e;const winner=await readInvoice(dir,brand,id);if(!winner)throw new Error("Invoice snapshot unavailable");return winner}
 }finally{await unlink(temp).catch(()=>{})}
}

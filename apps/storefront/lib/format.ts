import type { Variant, Product } from "./types";
export function money(amount: number | null | undefined,currency="eur") {
  return typeof amount === "number" && Number.isFinite(amount) ? new Intl.NumberFormat("en-IE",{style:"currency",currency:currency.toUpperCase(),minimumFractionDigits:0,maximumFractionDigits:2}).format(amount) : "—";
}
export function available(v: Variant): boolean {
  return v.manage_inventory===false || v.allow_backorder===true || (typeof v.inventory_quantity==="number"&&v.inventory_quantity>0);
}
export function minPrice(p: Product) {
  const values=p.variants?.flatMap(v=>typeof v.calculated_price?.calculated_amount==="number" ? [v.calculated_price.calculated_amount] : [])??[];
  return values.length ? Math.min(...values):null;
}
export function itemTotal(quantity: number, unitPrice:number) { return quantity * unitPrice; }
export function validQuantity(n: unknown): n is number { return typeof n ==="number"&&Number.isSafeInteger(n)&&n>=1&&n<=99; }
export function safeJsonLd(value: unknown) { return JSON.stringify(value).replace(/</g,"\\u003c"); }

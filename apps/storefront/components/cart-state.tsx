"use client";
import { createContext,useCallback,useContext,useEffect,useRef,useState, type ReactNode } from "react";
import type { BrandSlug } from "@/lib/brands";
import type { Cart, Order, ShippingOption } from "@/lib/types";
type Response={cart?:Cart|null;shipping_options?:ShippingOption[];order?:Order;approvalUrl?:string;error?:string};
type Context={cart:Cart|null;loading:boolean;ready:boolean;busy:boolean;error:string|null;brand:BrandSlug;request:(action:Record<string,unknown>)=>Promise<Response>;clearError:()=>void};
const CartContext=createContext<Context|null>(null);
export function CartProvider({brand,children}:{brand:BrandSlug;children:ReactNode}){
  const [cart,setCart]=useState<Cart|null>(null),[loading,setLoading]=useState(true),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState<string|null>(null);
  const loaded=useRef(false);
  const request=useCallback(async (action:Record<string,unknown>)=>{
    setBusy(true);setError(null);
    if(action.action==="get")setReady(false);
    try{
      const res=await fetch(`/api/${brand}/commerce`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(action)});
      let data:Response;
      try{data=await res.json() as Response;}catch{throw new Error("Commerce service returned an unexpected response.");}
      if(!res.ok||data.error)throw new Error(data.error||"Commerce service unavailable.");
      if("cart" in data)setCart(data.cart||null);
      if(data.order)setCart(null);
      if(action.action==="get")setReady(true);
      return data;
    }catch(err){
      const message=err instanceof Error?err.message:"Please try again.";
      setError(message);throw err;
    }finally{setBusy(false);setLoading(false);}
  },[brand]);
  useEffect(()=>{
    if(loaded.current)return;
    loaded.current=true;
    void request({action:"get"}).catch(()=>{});
  },[request]);
  return <CartContext.Provider value={{cart,loading,ready,busy,error,brand,request,clearError:()=>setError(null)}}>{children}</CartContext.Provider>
}
export function useCart(){const c=useContext(CartContext);if(!c)throw new Error("Missing CartProvider");return c;}

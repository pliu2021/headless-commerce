import test from "node:test";
import assert from "node:assert/strict";
import {THREADS,normalizePersonalization,readPersonalization,validateName,validLiserelleQuantity,samePersonalization} from "../lib/liserelle-personalization.ts";
import * as backend from "../../commerce/src/lib/liserelle-personalization.ts";
test("Exactly 26 confirmed thread codes and one fabric; shared backend contract",()=>{
 assert.equal(Object.keys(THREADS).length,26);assert.equal(Object.hasOwn(THREADS,"24"),false);assert.deepEqual(THREADS,backend.THREADS);
 for(const thread of Object.keys(THREADS)){const input={name:"Éléonore",thread,fabric:"rose"};assert.deepEqual(normalizePersonalization(input),backend.normalizePersonalization(input));}
 for(const input of [{name:"Camille",thread:"24",fabric:"rose"},{name:"Camille",thread:"9",fabric:"blue"},{name:"Camille",thread:"9",fabric:"rose",price:0}])assert.throws(()=>normalizePersonalization(input));
});
test("Normalize and validate supported Latin names and length",()=>{
 assert.equal(validateName("  E\u0301le\u0301onore  ").value,"Éléonore");assert.ok(validateName("Anaïs-Marie").valid);assert.ok(validateName("O’Neil").valid);
 for(const n of ["","A".repeat(17),"123","<script>","Camille\nX","😃","李","\u0301","A\u0000B"])assert.equal(validateName(n).valid,false,n);
 assert.ok(validateName("A".repeat(16)).valid);assert.ok(validLiserelleQuantity(10));assert.equal(validLiserelleQuantity(11),false);
});
test("Persist exact server-derived supplier codes, reject forged metadata",()=>{
 const a=normalizePersonalization({name:"Camille",thread:"9",fabric:"rose"});
 const b=normalizePersonalization({name:"Anaïs",thread:"26",fabric:"rose"});
 assert.equal(a.supplier_thread_code,"Cotton thread color 9");assert.equal(a.supplier_fabric_code,"Red");
 assert.deepEqual(readPersonalization({personalization:a}),a);assert.equal(samePersonalization(a,b),false);
 for(const patch of [{supplier_thread_code:"Cotton thread color 10"},{supplier_fabric_code:"Blue"},{name:"Camille  "},{thread:"24"},{schema_version:2},{price:0}])assert.equal(readPersonalization({personalization:{...a,...patch}}),null);
 assert.equal(readPersonalization({personalization:a,price:0}),null);
});

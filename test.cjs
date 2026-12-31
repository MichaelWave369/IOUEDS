"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const C=require("./core.js");
const read=n=>fs.readFileSync(path.join(__dirname,n),"utf8").replace(/^\uFEFF/,"");
test("sample contradiction retained, duplicates grouped, unresolved gap",()=>{
 const a=C.evaluate(C.sample());
 assert.equal(a[0].status,"CONFLICT_REVIEW_REQUIRED");assert.equal(a[0].recordCount,3);
 assert.equal(a[0].supportingFamilies,1);assert.equal(a[0].challengingFamilies,1);
 assert.equal(a[1].status,"UNRESOLVED");assert.ok(a[1].debt.length);
});
test("all five statuses and explicit conflicting family",()=>{
 const d=C.sample(),c=d.claims[0],a=d.evidence[0],b=d.evidence[1],z=d.evidence[2];
 const x=evidence=>C.evaluate({...d,claims:[c],evidence})[0];
 assert.equal(x([]).status,"UNRESOLVED");assert.equal(x([a,b]).status,"LIMITED_SUPPORT");
 assert.equal(x([a,{...b,family:"BENCH_NEW"}]).status,"QUALIFIED_SUPPORT");
 assert.equal(x([z]).status,"CHALLENGED");assert.equal(x([a,{...z,family:a.family}]).status,"CONFLICT_REVIEW_REQUIRED");
});
test("strict shape ID type scope duplicates and unknown claim",()=>{
 for(const mut of [
 d=>d.extra=true,d=>d.syntheticOnly=1,d=>d.claims[0].id="lower",d=>d.claims[0].text=42,
 d=>d.claims[0].scope="real-world",d=>d.claims.push({...d.claims[0]}),
 d=>d.evidence.push({...d.evidence[0]}),d=>d.evidence[0].claimId="MISSING",
 d=>d.evidence[0].relation="proof",d=>d.evidence[0].family="x",d=>d.evidence[0].note="a\nline",
 d=>d.evidence[0].unexpected="bad",d=>d.claims[0].text="x".repeat(401)
 ]){const d=C.sample();mut(d);assert.throws(()=>C.validate(d));}
});
test("workset limits, Unicode and empty fixture",()=>{
 assert.equal(C.evaluate(C.empty()).length,0);
 const d=C.empty();d.claims=Array.from({length:C.LIMIT+1},(_,i)=>({id:"C"+i,text:"x",scope:"synthetic-fixture-only"}));assert.throws(()=>C.validate(d));
 const e=C.sample();e.evidence=Array.from({length:C.EMAX+1},(_,i)=>({...e.evidence[0],id:"E"+i}));assert.throws(()=>C.validate(e));
 const x=C.sample();x.claims[0].text="invented lantern 🌙";assert.doesNotThrow(()=>C.validate(x));
});
test("receipt ordering, repeatable digest, exact replay, no authority",async()=>{
 const d=C.sample();const r=await C.receipt(d);
 const x={...d,claims:[...d.claims].reverse(),evidence:[...d.evidence].reverse()};
 assert.deepEqual(await C.receipt(x),r);assert.deepEqual(await C.verify(C.canonical(r)),r);
 assert.equal(r.payload.authority,"NONE");assert.match(r.sha256,/^[a-f0-9]{64}$/);
 const crypto=require("node:crypto");assert.equal(crypto.createHash("sha256").update(C.canonical(r.payload)).digest("hex"),r.sha256);
});
test("tampered, forged, noncanonical, missing fields, oversized import",async()=>{
 const r=await C.receipt(C.sample()),raw=C.canonical(r);
 for(const text of [raw+"\n","{",raw.replace('"sha256":','"sha256":"'+r.sha256+'","sha256":'),"x".repeat(C.MAX*3+1),JSON.stringify(r,null,2)])await assert.rejects(()=>C.verify(text));
 for(const mut of [w=>w.sha256="a".repeat(64),w=>w.payload.workset.evidence[0].note="changed",w=>w.payload.policy="future",w=>w.payload.authority="RELEASE",w=>w.payload.review[0].status="QUALIFIED_SUPPORT",w=>w.extra=true]){
  const w=structuredClone(r);mut(w);await assert.rejects(()=>C.verify(C.canonical(w)));
 }
 const forged=structuredClone(r);forged.payload.review[0].status="QUALIFIED_SUPPORT";forged.sha256=require("node:crypto").createHash("sha256").update(C.canonical(forged.payload)).digest("hex");await assert.rejects(()=>C.verify(C.canonical(forged)));
});
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.value="";this.textContent="";this.listeners={};this.disabled=false;this.files=[];this.className="";} 
 append(...n){this.children.push(...n);if(this.tag==="select"&&!this.value&&this.children[0])this.value=this.children[0].value;}
 replaceChildren(){this.children=[];if(this.tag==="select")this.value="";}
 addEventListener(name,fn){this.listeners[name]=fn;}
 click(){return this.listeners.click?.();}
 focus(){}
}
test("actual browser entrypoint script under isolated synthetic DOM: edit, export, refuse import, safe text",async()=>{
 const html=read("index.html"),elements={};
 for(const m of html.matchAll(/<([a-z]+)[^>]*\bid="([^"]+)"/g))elements[m[2]]=new Element(m[1]);
 const doc={getElementById:id=>elements[id],createElement:tag=>new Element(tag)};
 const sandbox={document:doc,TextEncoder,TextDecoder,crypto:globalThis.crypto,confirm:()=>true,Blob,URL,setTimeout};sandbox.globalThis=sandbox;
 vm.createContext(sandbox);vm.runInContext(read("core.js"),sandbox);vm.runInContext(read("app.js"),sandbox);
 await elements.sample.click();assert.match(elements.summary.textContent,/2 \/ 36 claims/);
 await elements.create.click();const initial=elements.receipt.value;assert.ok(initial.length);
 elements.receipt.value=initial.slice(0,-1);await elements.import.click();assert.match(elements.message.className,/error/);assert.match(elements.summary.textContent,/2 \/ 36 claims/);
 elements["claim-id"].value="C3";elements["claim-text"].value="<img src=x onerror=alert(1)>";elements.scope.value="synthetic-fixture-only";await elements["add-claim"].click();
 function descendants(e){return [e,...e.children.flatMap(descendants)];}
 assert.ok(descendants(elements.reviews).some(e=>e.textContent.includes("<img src=x")));
 assert.ok(!descendants(elements.reviews).some(e=>e.tag==="img"));
 assert.equal(elements.download.disabled,true);
 await elements.create.click();assert.equal(elements.download.disabled,false);
 const valid=elements.receipt.value;assert.equal((await C.verify(valid)).payload.workset.claims.length,3);
 elements.receipt.value=initial;await elements.import.click();assert.match(elements.summary.textContent,/2 \/ 36 claims/);
 await elements.clear.click();assert.match(elements.summary.textContent,/0 \/ 36 claims/);
});
test("static local-only entrypoint, no HTML injection or network/storage API",()=>{
 const html=read("index.html"),js=read("app.js")+read("core.js");
 assert.match(html,/connect-src 'none'/);assert.match(html,/script-src 'self'/);
 assert.deepEqual([...html.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]),["core.js","app.js"]);
 assert.doesNotMatch(html,/https?:|<iframe|<form|\son\w+=/i);
 assert.doesNotMatch(js,/\b(fetch|XMLHttpRequest|WebSocket|EventSource|localStorage|sessionStorage|indexedDB|sendBeacon|innerHTML|outerHTML|insertAdjacentHTML|eval)\b/);
 assert.match(js,/\.textContent=/);
});

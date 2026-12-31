(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.IOUEDS=api;})(globalThis,function(){
"use strict";
const SCHEMA="ioueds.synthetic.workbench.v1", POLICY="ioueds.synthetic.qualitative.v1";
const MAX=65536, LIMIT=36, EMAX=108;
const ID=/^[A-Z][A-Z0-9_-]{0,31}$/;
const HASH=/^[0-9a-f]{64}$/;
const relations=["support","challenge","inconclusive"];
const require=(ok,why)=>{if(!ok)throw new Error(why);};
function object(x,keys){require(x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k)),"Unexpected or missing fields");}
function string(x,max){require(typeof x==="string"&&x.length>0&&x.length<=max&&x===x.trim()&&!/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]|[\ud800-\udfff]/u.test(x),"Invalid bounded text");}
function id(x){require(typeof x==="string"&&ID.test(x),"Invalid identifier");}
function canonical(x){
 if(x===null||typeof x==="boolean"||typeof x==="string")return JSON.stringify(x);
 if(typeof x==="number"){require(Number.isSafeInteger(x),"Unsupported number");return JSON.stringify(x);}
 if(Array.isArray(x))return "["+x.map(canonical).join(",")+"]";
 require(x&&typeof x==="object","Unsupported value");return "{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canonical(x[k])).join(",")+"}";
}
function bytes(x){return new TextEncoder().encode(x);}
function validate(d){
 object(d,["schema","syntheticOnly","claims","evidence"]);
 require(d.schema===SCHEMA&&d.syntheticOnly===true,"Synthetic-only schema required");
 require(Array.isArray(d.claims)&&d.claims.length<=LIMIT&&Array.isArray(d.evidence)&&d.evidence.length<=EMAX,"Workset limits exceeded");
 let claims=new Set(), ev=new Set();
 for(const c of d.claims){object(c,["id","text","scope"]);id(c.id);string(c.text,400);require(c.scope==="synthetic-fixture-only","Scope overclaim refused");require(!claims.has(c.id),"Duplicate claim ID");claims.add(c.id);}
 for(const e of d.evidence){object(e,["id","claimId","family","relation","note"]);id(e.id);id(e.claimId);id(e.family);string(e.note,400);require(relations.includes(e.relation),"Invalid evidence relation");require(claims.has(e.claimId),"Unknown claim");require(!ev.has(e.id),"Duplicate evidence ID");ev.add(e.id);}
 require(bytes(canonical(d)).length<=MAX,"Canonical workset too large");
 return d;
}
function sorted(d){validate(d);return {schema:SCHEMA,syntheticOnly:true,claims:[...d.claims].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0),evidence:[...d.evidence].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)};}
function evaluate(d){
 const x=sorted(d);return x.claims.map(c=>{
  const records=x.evidence.filter(e=>e.claimId===c.id);
  const groups=new Map();
  for(const e of records){if(!groups.has(e.family))groups.set(e.family,new Set());groups.get(e.family).add(e.relation);}
  let support=0,challenge=0,inconclusive=0;
  const families=[...groups].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([family,rel])=>{if(rel.has("support"))support++;if(rel.has("challenge"))challenge++;if(rel.has("inconclusive"))inconclusive++;return {family,relations:relations.filter(r=>rel.has(r))};});
  const status=support&&challenge?"CONFLICT_REVIEW_REQUIRED":challenge?"CHALLENGED":support>=2?"QUALIFIED_SUPPORT":support?"LIMITED_SUPPORT":"UNRESOLVED";
  const debt=[];
  if(!records.length)debt.push("Record at least one synthetic evidence item.");
  if(support<2)debt.push("Fewer than two distinct declared supporting families.");
  if(challenge)debt.push("Preserve and examine every challenge; a tally cannot resolve disagreement.");
  if(inconclusive)debt.push("Clarify inconclusive evidence or retain uncertainty.");
  debt.push("Declared families do not prove source independence.","Review scope and assumptions; no truth or release attestation.");
  return {claimId:c.id,status,recordCount:records.length,declaredFamilyCount:families.length,supportingFamilies:support,challengingFamilies:challenge,inconclusiveFamilies:inconclusive,families,debt};
 });
}
function parseCanonical(raw){
 require(typeof raw==="string"&&bytes(raw).length<=MAX*3,"Import size exceeded");
 let value;try{value=JSON.parse(raw);}catch(_){throw new Error("Malformed JSON");}
 // Canonical equality rejects duplicate keys, alternate field ordering and number encodings.
 require(raw===canonical(value),"Import must be exact canonical JSON (duplicate or noncanonical fields refused)");
 return value;
}
async function digest(x){
 require(globalThis.crypto&&globalThis.crypto.subtle,"SHA-256 unavailable in this browser");
 const raw=await globalThis.crypto.subtle.digest("SHA-256",bytes(canonical(x)));
 return Array.from(new Uint8Array(raw),v=>v.toString(16).padStart(2,"0")).join("");
}
async function receipt(d){
 const payload={schema:"ioueds.synthetic.receipt.v1",policy:POLICY,scope:"synthetic-fixture-only",authority:"NONE",workset:sorted(d),review:evaluate(d)};
 const wrapper={payload,sha256:await digest(payload)};
 require(bytes(canonical(wrapper)).length<=MAX*3,"Receipt too large");return wrapper;
}
async function verify(raw){
 const w=parseCanonical(raw);object(w,["payload","sha256"]);require(typeof w.sha256==="string"&&HASH.test(w.sha256),"Invalid receipt digest");
 const p=w.payload;object(p,["schema","policy","scope","authority","workset","review"]);
 const generated=await receipt(p.workset);
 require(canonical(generated)===raw,"Receipt digest, policy or deterministic review mismatch");
 return generated;
}
function empty(){return {schema:SCHEMA,syntheticOnly:true,claims:[],evidence:[]};}
function sample(){return {schema:SCHEMA,syntheticOnly:true,claims:[{id:"C1",text:"In the invented lantern trial, the blue shade reduces glare.",scope:"synthetic-fixture-only"},{id:"C2",text:"In the same invented trial, the brass stand remains stable.",scope:"synthetic-fixture-only"}],evidence:[{id:"E1",claimId:"C1",family:"BENCH_A",relation:"support",note:"Synthetic bench note: fewer simulated glare events."},{id:"E2",claimId:"C1",family:"BENCH_A",relation:"support",note:"Invented duplicate of the same bench source."},{id:"E3",claimId:"C1",family:"BENCH_B",relation:"challenge",note:"Invented second bench recorded the opposite."},{id:"E4",claimId:"C2",family:"BENCH_C",relation:"inconclusive",note:"Synthetic reading failed to settle the claim."}]};}
return Object.freeze({SCHEMA,POLICY,MAX,LIMIT,EMAX,canonical,validate,evaluate,sorted,receipt,verify,empty,sample});
});

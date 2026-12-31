(function(){
"use strict";
const C=globalThis.IOUEDS,$=id=>document.getElementById(id);
let data=C.empty(),revision=0,operation=0,verified=null,editingClaim=null,editingEvidence=null;
const val=id=>$(id).value.trim();
function node(tag,text){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;}
function msg(text,error=false){$("message").textContent=text;$("message").className=error?"error":"ok";}
function receiptState(text){$("receipt-state").textContent=text;}
function invalidated(){revision++;operation++;verified=null;$("download").disabled=true;$("receipt").value="";receiptState("Workset changed. Create a fresh receipt.");}
function resetForms(){
 editingClaim=null;editingEvidence=null;
 for(const id of ["claim-id","claim-text","evidence-id","family","note"]){$(id).value="";}
 $("claim-id").disabled=false;$("evidence-id").disabled=false;
 $("scope").value="synthetic-fixture-only";$("relation").value="support";
 $("add-claim").textContent="Add claim";$("add-evidence").textContent="Add evidence";
}
function apply(next){C.validate(next);data=C.sorted(next);invalidated();resetForms();render();}
function action(label,fn){const b=node("button",label);b.type="button";b.addEventListener("click",()=>{try{fn();}catch(e){msg(e.message,true);}});return b;}
function render(){
 $("summary").textContent=data.claims.length+" / "+C.LIMIT+" claims · "+data.evidence.length+" / "+C.EMAX+" evidence records";
 const target=$("target"),selected=target.value;target.replaceChildren();
 for(const c of data.claims){const opt=node("option",c.id+" — "+c.text);opt.value=c.id;target.append(opt);}
 if(data.claims.some(c=>c.id===selected))target.value=selected;
 $("add-evidence").disabled=!data.claims.length;
 const review=$("reviews");review.replaceChildren();
 const assessed=C.evaluate(data);
 if(!assessed.length)review.append(node("p","No claims yet. Add one or load the invented sample."));
 for(const c of data.claims){
  const a=assessed.find(x=>x.claimId===c.id),card=node("article");card.className="claim";
  const label=node("span",a.status.replaceAll("_"," "));label.className="pill";
  card.append(node("h3",c.id+" — "+c.text),label,node("p",a.recordCount+" records · "+a.declaredFamilyCount+" declared families · Support "+a.supportingFamilies+" / Challenge "+a.challengingFamilies+" / Inconclusive "+a.inconclusiveFamilies),node("p","Scope: synthetic fixture only; claims are unreviewed assertions."));
  const controls=node("div");controls.className="actions";
  controls.append(action("Edit claim",()=>{editingClaim=c.id;$("claim-id").value=c.id;$("claim-id").disabled=true;$("claim-text").value=c.text;$("scope").value=c.scope;$("add-claim").textContent="Save claim edit";$("claim-text").focus();}),action("Remove claim",()=>{if(data.evidence.some(e=>e.claimId===c.id))throw Error("Remove the linked evidence explicitly first.");if(confirm("Remove this invented claim?"))apply({...data,claims:data.claims.filter(x=>x.id!==c.id)});}));
  card.append(controls,node("h4","Evidence and declared family"));
  const records=data.evidence.filter(e=>e.claimId===c.id);
  if(!records.length)card.append(node("p","No evidence recorded."));
  for(const family of a.families){
   card.append(node("h5",family.family+" — "+family.relations.join(" / ")));
   const list=node("ul");
   for(const e of records.filter(x=>x.family===family.family)){
    const li=node("li",e.id+" ["+e.relation+"] "+e.note);
    li.append(node("br"),action("Edit",()=>{editingEvidence=e.id;$("evidence-id").value=e.id;$("evidence-id").disabled=true;$("target").value=e.claimId;$("family").value=e.family;$("relation").value=e.relation;$("note").value=e.note;$("add-evidence").textContent="Save evidence edit";$("note").focus();}),action("Remove",()=>{if(confirm("Remove this invented evidence record?"))apply({...data,evidence:data.evidence.filter(x=>x.id!==e.id)});}));
    list.append(li);
   }
   card.append(list);
  }
  card.append(node("h4","Evidence debt and review checklist"));const debt=node("ul");for(const d of a.debt)debt.append(node("li",d));card.append(debt);review.append(card);
 }
}
function bind(id,fn){$(id).addEventListener("click",async()=>{try{await fn();}catch(e){msg(e.message,true);}});}
bind("sample",()=>{if(data.claims.length&&!confirm("Replace this unsaved invented workset?"))return;apply(C.sample());msg("Invented lantern fixture loaded.");});
bind("clear",()=>{if(data.claims.length&&!confirm("Clear this unsaved workset?"))return;apply(C.empty());msg("Workset cleared.");});
bind("add-claim",()=>{const claim={id:val("claim-id"),text:val("claim-text"),scope:val("scope")};const claims=editingClaim?data.claims.map(c=>c.id===editingClaim?claim:c):[...data.claims,claim];if(editingClaim&&claim.id!==editingClaim)throw Error("Claim identifier cannot change during edit");apply({...data,claims});msg("Claim recorded (unreviewed).");});
bind("add-evidence",()=>{const e={id:val("evidence-id"),claimId:val("target"),family:val("family"),relation:val("relation"),note:val("note")};if(editingEvidence&&e.id!==editingEvidence)throw Error("Evidence identifier cannot change during edit");apply({...data,evidence:editingEvidence?data.evidence.map(x=>x.id===editingEvidence?e:x):[...data.evidence,e]});msg("Invented evidence recorded.");});
bind("create",async()=>{const current=revision,op=++operation;const w=await C.receipt(data);if(current!==revision||op!==operation)return;verified=C.canonical(w);$("receipt").value=verified;$("download").disabled=false;receiptState("SHA-256 "+w.sha256+" · integrity only, authority NONE");msg("Canonical receipt ready.");});
$("receipt").addEventListener("input",()=>{operation++;verified=null;$("download").disabled=true;receiptState("Edited text is unverified.");});
bind("download",()=>{if(!verified||$("receipt").value!==verified)throw Error("Create or verify the exact receipt first.");const url=URL.createObjectURL(new Blob([verified],{type:"application/json"}));const a=node("a");a.href=url;a.download="ioueds-synthetic-receipt.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);msg("Receipt download requested; no persistence by application.");});
async function importRaw(raw){const current=revision,op=++operation;const w=await C.verify(raw);if(current!==revision||op!==operation)return;if(data.claims.length&&!confirm("Replace the current unsaved workset with this verified invented receipt?"))return;apply(w.payload.workset);verified=raw;$("receipt").value=raw;$("download").disabled=false;receiptState("Verified and replayed SHA-256 "+w.sha256+" · authority NONE");msg("Receipt verified; workset loaded.");}
bind("import",()=>importRaw($("receipt").value));
$("file").addEventListener("change",async()=>{try{const f=$("file").files[0];if(!f)return;if(f.size>C.MAX*3)throw Error("File exceeds import limit");const current=revision,op=++operation;const raw=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(await f.arrayBuffer());if(current!==revision||op!==operation)return;await importRaw(raw);}catch(e){msg(e.message,true);}finally{$("file").value="";}});
resetForms();render();$("download").disabled=true;receiptState("No receipt yet.");
})();

/* spill.js · webapp 44 of 59 · v1.3.0 · graphs (inline SVG) + WebMCP tools. - Cedwyn editors */
/* Header: "44 of 59" in the header's own numbering slot (.ghf-v2-name small) until the area registry gives the slot; the
   header's third row stays hidden except for the shared Garden banner (same rule as Tithe H3 v0.1.1). */
(function(){
var d=document,SLOT="44",OF="59",WORD={en:"of",cy:"o",es:"de"};
function lg(){var l=(d.documentElement.getAttribute("lang")||"en").slice(0,2).toLowerCase();return WORD[l]?l:"en";}
function num(){var n=d.querySelector(".ghf-v2-chain .ghf-v2-name");if(!n)return false;
 var s=n.querySelector("small");
 if(s&&!s.hasAttribute("data-spill-slot"))return true;
 var t=SLOT+" "+WORD[lg()]+" "+OF;
 if(!s){s=d.createElement("small");s.setAttribute("data-spill-slot","");n.appendChild(s);}
 if(s.textContent!==t){s.textContent="";var a=d.createElement("a");a.className="cw-parcel-link";a.href="/parcels/";a.setAttribute("data-parcel-slot",SLOT);a.setAttribute("data-parcel-of",OF);a.style.color="inherit";a.style.textDecoration="none";a.textContent=t;s.appendChild(a);}
 return true;}
function strip(){var up=d.querySelector(".ghf-v2-up");if(!up)return false;
 var want=up.classList.contains("cw-gdn-on")?"":"none";
 if((up.style.getPropertyValue("display")||"")!==want){
  if(want){up.style.setProperty("display","none","important");up.setAttribute("aria-hidden","true");}
  else{up.style.removeProperty("display");up.removeAttribute("aria-hidden");}
  try{window.dispatchEvent(new Event("resize"));}catch(e){}}
 return true;}
function both(){var a=num(),b=strip();return a&&b;}
var n=0,iv=setInterval(function(){if(both()||++n>150){clearInterval(iv);var h=d.querySelector(".ghf-v2");
 if(h)new MutationObserver(both).observe(h,{childList:true,subtree:true,attributes:true,attributeFilter:["class","style"]});}},100);
d.addEventListener("ghf-lang-change",function(){setTimeout(both,0);});
})();

/* Page: graphs of the spill queue (by status, by target, per day, by decade), guest book, WebMCP tools. */
(function(){
"use strict";
var BASE="/spill/api",d=document;
function $(i){return d.getElementById(i);}
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
function hbars(id,rows,o){var el=$(id);if(!el)return;o=o||{};rows=rows.filter(function(r){return r.a>0;});
 if(!rows.length){el.innerHTML='<svg viewBox="0 0 340 28" role="img" aria-label="none yet"><text class="empty" x="0" y="18">none yet</text></svg>';return;}
 var lw=o.lw||110,W=340,bh=18,g=6,H=rows.length*(bh+g),mx=Math.max.apply(null,rows.map(function(r){return r.a;}))||1,s='';
 rows.forEach(function(r,i){var y=i*(bh+g),w=Math.max(2,(W-lw-40)*r.a/mx);
  s+='<text class="lab" x="0" y="'+(y+13)+'">'+esc(String(r.l).slice(0,o.lc||18))+'</text><rect class="trk" x="'+lw+'" y="'+y+'" width="'+(W-lw-40)+'" height="'+bh+'" rx="3"/><rect class="'+(r.c||"b1")+'" x="'+lw+'" y="'+y+'" width="'+w+'" height="'+bh+'" rx="3"/><text class="val" x="'+(lw+w+4)+'" y="'+(y+13)+'">'+r.a+'</text>';});
 el.innerHTML='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(id)+'">'+s+'</svg>';}
function cols(id,rows){var el=$(id);if(!el)return;
 if(!rows.length){el.innerHTML='<svg viewBox="0 0 340 28" role="img" aria-label="none yet"><text class="empty" x="0" y="18">none yet</text></svg>';return;}
 var W=340,H=120,b=18,n=rows.length,cw=(W-10)/n,mx=Math.max.apply(null,rows.map(function(r){return r.a;}))||1,s='<line class="ax" x1="0" y1="'+(H-b)+'" x2="'+W+'" y2="'+(H-b)+'"/>';
 rows.forEach(function(r,i){var h=Math.max(1,(H-b-14)*r.a/mx),x=5+i*cw;s+='<rect class="b1" x="'+(x+1)+'" y="'+(H-b-h)+'" width="'+Math.max(1,cw-2)+'" height="'+h+'" rx="2"/>';
  if(r.a&&n<=31)s+='<text class="val" text-anchor="middle" x="'+(x+cw/2)+'" y="'+(H-b-h-3)+'">'+r.a+'</text>';
  if(i===0||i===n-1||n<=8||i%Math.ceil(n/6)===0)s+='<text class="lab" text-anchor="middle" x="'+(x+cw/2)+'" y="'+(H-4)+'">'+esc(r.l)+'</text>';});
 el.innerHTML='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(id)+'">'+s+'</svg>';}
var SC={"new":"b1",queued:"b2",accepted:"ok",released:"ok",declined:"bad",duplicate:"warn"};

function gauge(label,value,max,detail){
 var pct=max>0?Math.min(1,value/max):0,ang=Math.PI*(1-pct);
 var x=60+48*Math.cos(ang),y=58-48*Math.sin(ang);
 var arc=pct<=0?"":'<path d="M12 58 A48 48 0 '+(pct>0.5?1:0)+' 1 '+x.toFixed(1)+' '+y.toFixed(1)+'" fill="none" stroke="#2e7d4f" stroke-width="10" stroke-linecap="round"/>';
 return '<button type="button" class="spw-gauge" data-title="'+esc(label)+'" data-detail="'+esc(detail)+'"><svg viewBox="0 0 120 66" role="img" aria-label="'+esc(label)+' '+value+'"><path d="M12 58 A48 48 0 0 1 108 58" fill="none" stroke="#d8dee6" stroke-width="10" stroke-linecap="round"/>'+arc+'</svg><b>'+value+'</b><span>'+esc(label)+'</span></button>';
}
function gauges(s){
 var el=$("sp-gauges");if(!el)return;
 var st=s.by_status||{},waiting=(st.new||0)+(st.queued||0),done=(st.accepted||0)+(st.released||0);
 el.innerHTML=
  gauge("items spilled",s.total||0,s.total||1,(s.total||0)+" items stored in Spill. Stored is not catalogued: each still needs checking and its own catalogue record.")+
  gauge("waiting",waiting,s.total||1,waiting+" of "+(s.total||0)+" items are new or queued, still waiting to be checked and catalogued.")+
  gauge("accepted / released",done,s.total||1,done+" of "+(s.total||0)+" items have been accepted or released. Declined: "+(st.declined||0)+". Duplicate: "+(st.duplicate||0)+".")+
  gauge("today / daily intake",s.today_stored||0,s.day_cap||150,(s.today_stored||0)+" items stored today, daily intake cap "+(s.day_cap||150)+".");
 var a=$("sp-asof");if(a)a.textContent="Counts as of "+new Date().toLocaleString("en-GB")+".";
 el.querySelectorAll(".spw-gauge").forEach(function(b){b.addEventListener("click",function(){
   $("sp-modal-title").textContent=b.getAttribute("data-title");
   $("sp-modal-body").textContent=b.getAttribute("data-detail");
   $("sp-modal").hidden=false;});});
 var c=$("sp-modal-close");if(c)c.onclick=function(){$("sp-modal").hidden=true;};
 var m=$("sp-modal");if(m)m.onclick=function(e){if(e.target===m)m.hidden=true;};
}
function draw(s){
 gauges(s);
 $("sp-total").textContent=s.total;$("sp-today").textContent=s.today_stored+" / "+s.day_cap;
 hbars("g-status",["new","queued","accepted","released","declined","duplicate"].map(function(k){return{l:k,a:(s.by_status||{})[k]||0,c:SC[k]};}).concat([]),{lw:80});
 hbars("g-target",Object.keys(s.by_target||{}).sort(function(a,b){return s.by_target[b]-s.by_target[a];}).map(function(k){return{l:k,a:s.by_target[k]};}),{lw:110});
 hbars("g-conf",["high","medium","low"].map(function(k){return{l:k,a:(s.by_confidence||{})[k]||0,c:k==="high"?"ok":k==="medium"?"b1":"warn"};}),{lw:70});
 var days=[],m={};(s.per_day_30||[]).forEach(function(x){m[x.day]=x.n;});for(var i=29;i>=0;i--){var t=new Date(Date.now()-i*864e5).toISOString().slice(0,10);days.push({l:t.slice(8,10)+"/"+t.slice(5,7),a:m[t]||0});}
 cols("g-day",days);
 cols("g-decade",(s.by_decade||[]).map(function(x){return{l:x.decade,a:x.n};}));}
function gb(r){var tb=$("gb-rows");if(!tb||!r||!r.rows)return;var gn=$("gb-n");if(gn)gn.textContent="("+r.rows.length+")";tb.innerHTML=r.rows.slice(0,20).map(function(x){return"<tr><td>"+esc(x.version)+"</td><td>"+esc((x.at||"").slice(0,10))+"</td><td>"+esc(x.change)+"</td><td>"+esc(x.who)+"</td></tr>";}).join("");}
function get(p){return fetch(BASE+p,{cache:"no-store"}).then(function(r){return r.json();});}
function load(){get("/stats").then(draw).catch(function(){$("sp-total").textContent="unavailable";});get("/guestbook").then(gb).catch(function(){});}
load();setInterval(load,5*60*1000);
var cp=$("sp-copy");if(cp)cp.addEventListener("click",function(){var t=$("sp-cmd").textContent;try{navigator.clipboard.writeText(t).then(function(){cp.textContent="Copied";setTimeout(function(){cp.textContent="Copy";},1500);});}catch(e){}});


/* Keep an in-progress human submission safe if the shared site shell replaces form controls.
   The draft is tab-local only; it is cleared only after the server confirms storage. */
var SOURCE_DRAFT_KEY="cedwyn-spill-source-form:v1";
function readSourceDraft(){try{return JSON.parse(sessionStorage.getItem(SOURCE_DRAFT_KEY)||"{}");}catch(e){return {};}}
function writeSourceDraft(draft){try{sessionStorage.setItem(SOURCE_DRAFT_KEY,JSON.stringify(draft));}catch(e){}}
function restoreSourceDraft(){
 var form=$("source-form");if(!form)return;
 var draft=readSourceDraft();
 Object.keys(draft).forEach(function(name){
  var el=form.elements.namedItem(name);if(!el)return;
  if(el.type==="checkbox")el.checked=!!draft[name];
  else if(typeof draft[name]==="string" && el.value!==draft[name])el.value=draft[name];
 });
}
function saveSourceDraft(ev){
 var form=$("source-form"),el=ev.target;if(!form||!el||!el.name||!form.contains(el))return;
 var draft=readSourceDraft();
 draft[el.name]=el.type==="checkbox"?el.checked:el.value;
 writeSourceDraft(draft);
 /* Re-apply after other site-shell listeners have run; this prevents a stale shell
    render from blanking a value the user has just entered. */
 window.requestAnimationFrame(function(){
  var current=$("source-form"),live=current&&current.elements.namedItem(el.name);
  if(!live)return;
  if(live.type==="checkbox")live.checked=!!draft[el.name];
  else if(live.value!==draft[el.name])live.value=draft[el.name];
 });
}
d.addEventListener("input",saveSourceDraft,true);
d.addEventListener("change",saveSourceDraft,true);
restoreSourceDraft();
var sourceDraftObserver=new MutationObserver(function(){restoreSourceDraft();});
var sourceFormNode=$("source-form");
if(d.body)sourceDraftObserver.observe(d.body,{childList:true,subtree:true});
window.addEventListener("pageshow",restoreSourceDraft);


/* Agent batch form: forward the complete protocol envelope unchanged.
   This same-origin form gives browser-only agents a safe POST path without reconstructing
   the batch or substituting manual-form defaults for the original session metadata. */
var agentBatchForm=$("agent-batch-form");
if(agentBatchForm){
 agentBatchForm.addEventListener("submit",function(ev){
  ev.preventDefault();
  var status=$("agent-batch-status"),button=$("agent-batch-submit"),field=$("agent-batch-json");
  var raw=field?field.value:"",payload;
  try{payload=JSON.parse(raw);}catch(error){if(status)status.textContent="Not submitted: invalid JSON — "+error.message;return;}
  var bytes=new TextEncoder().encode(raw).length;
  var missing=[];
  if(!payload||Array.isArray(payload)||typeof payload!=="object")missing.push("top-level JSON object");
  else{
   if(typeof payload.agent!=="string"||!payload.agent.trim())missing.push("agent");
   if(typeof payload.session_id!=="string"||!payload.session_id.trim())missing.push("session_id");
   if(typeof payload.window_from!=="string"||!payload.window_from.trim())missing.push("window_from");
   if(typeof payload.window_to!=="string"||!payload.window_to.trim())missing.push("window_to");
   if(payload.catalogue_checked!==true)missing.push("catalogue_checked must be true");
   if(!Array.isArray(payload.items)||payload.items.length<1||payload.items.length>25)missing.push("items must contain 1–25 entries");
  }
  if(missing.length){if(status)status.textContent="Not submitted: "+missing.join("; ");return;}
  if(bytes>32768){if(status)status.textContent="Not submitted: "+bytes+" bytes exceeds the 32 KB protocol limit; split the batch.";return;}
  if(button)button.disabled=true;
  if(status)status.textContent="Sending the exact batch JSON to the review queue…";
  fetch(BASE+"/submit",{method:"POST",headers:{"content-type":"application/json"},body:raw})
   .then(function(response){return response.json().then(function(result){if(!response.ok)throw new Error(result.error||"HTTP "+response.status);return result;});})
   .then(function(result){
    var rows=result.results||[];
    var lines=rows.map(function(row){return (row.result||"unknown")+": "+(row.id||row.title||"item")+(row.error?" — "+row.error:"");});
    if(status)status.textContent="Server response: "+result.stored+" stored. "+lines.join(" | ")+(result.watermark?" | watermark advanced to "+result.watermark.last_window_to:"");
    load();
   })
   .catch(function(error){if(status)status.textContent="Submission failed: "+String(error.message||error);})
   .finally(function(){if(button)button.disabled=false;});
 });
}

/* Human source intake uses the same moderated queue as agent submissions. */
var sourceForm=$("source-form");
if(sourceForm){
 sourceForm.addEventListener("submit",function(ev){
  ev.preventDefault();
  var status=$("source-form-status"),button=$("source-submit"),fd=new FormData(sourceForm),now=new Date().toISOString();
  var val=function(k){return String(fd.get(k)||"").trim();};
  var ids=function(k){return val(k).split(/[,;\s]+/).map(function(x){return x.trim();}).filter(Boolean);};
  var submitter=val("submitter")||"Manual source form";
  var item={
   title:val("title"),fact:val("fact"),date:val("date"),source:val("source"),source_url:val("source_url"),
   confidence:val("confidence"),target:"catalogue",conversation_at:now,
   source_assessment:{
    assessment_scope:"statement_level",source_relationship:val("source_relationship"),source_relationship_basis:val("source_relationship_basis"),source_kind:val("source_kind"),
    source_reliability:val("source_reliability"),information_credibility:Number(val("information_credibility")),
    source_reliability_basis:val("source_reliability_basis"),information_credibility_basis:val("information_credibility_basis"),
    access_status:val("access_status"),authenticity_status:val("authenticity_status"),completeness_status:val("completeness_status"),
    independent_origin_id:val("independent_origin_id"),corroborating_origin_ids:ids("corroborating_origin_ids"),derived_from:ids("derived_from"),
    assessed_by:submitter,limitations:"Submitter-provided provisional assessment. Editor must verify source provenance, directness, independent origins and contradictions before publication."
   }
  };
  if(button)button.disabled=true;
  if(status)status.textContent="Submitting to the review queue…";
  fetch(BASE+"/submit",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({
   items:[item],sender:"manual-source-form",
   batch:{agent:submitter,session_id:"manual-source-form",window_from:"start",window_to:now,catalogue_checked:fd.get("catalogue_checked")==="on"}
  })}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"HTTP "+r.status);return j;});})
  .then(function(result){
   var first=(result.results||[])[0]||{};
   if(first.result==="stored"){
    if(status)status.textContent="Received as "+first.id+". It is awaiting source verification and editorial review; it is not yet published.";
    try{sessionStorage.removeItem(SOURCE_DRAFT_KEY);}catch(e){}
    sourceForm.reset();
   }else if(first.result==="duplicate"){
    if(status)status.textContent="Possible duplicate: "+first.id+" ("+first.status+"). No new item was stored.";
   }else if(first.result==="rejected"){
    if(status)status.textContent="Not submitted: "+first.error;
   }else if(status)status.textContent="No item stored. "+JSON.stringify(first);
  }).catch(function(error){if(status)status.textContent="Submission failed: "+String(error.message||error);})
  .finally(function(){if(button)button.disabled=false;});
 });
}

/* WebMCP: the same tools as POST /spill/api/mcp, registered on document.modelContext (current) or navigator.modelContext (legacy) */
var TOOLS=null;
function call(name,args){return fetch(BASE+"/mcp",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:Date.now(),method:"tools/call",params:{name:name,arguments:args||{}}})}).then(function(r){return r.json();}).then(function(j){if(j.error)throw new Error(j.error.message);var res=j.result||{};if(res.isError)throw new Error((res.content&&res.content[0]&&res.content[0].text)||"tool error");return res.structuredContent||res;});}
function mc(){if(d.modelContext&&typeof d.modelContext.registerTool==="function")return d.modelContext;if(navigator.modelContext&&typeof navigator.modelContext.registerTool==="function")return navigator.modelContext;return null;}
fetch(BASE+"/mcp",{cache:"no-store"}).then(function(r){return r.json();}).then(function(j){TOOLS=j.tools||[];
 var ctx=mc(),done=[];window.__cedwynSpillMCP={available:!!ctx,tools:TOOLS.map(function(t){return t.name;}),run:call,endpoint:BASE+"/mcp",protocol:"/spill/protocol.json",registered:done};
 if(!ctx)return;TOOLS.forEach(function(t){try{var ro=!/submit|sign/.test(t.name);var p=ctx.registerTool({name:t.name,description:t.description,inputSchema:t.inputSchema,annotations:{readOnlyHint:ro,destructiveHint:false},
  execute:function(input){return call(t.name,input||{}).then(function(r){return{content:[{type:"text",text:JSON.stringify(r)}]};},function(e){return{content:[{type:"text",text:String(e.message||e)}],isError:true};});}});
  if(p&&p.then)p.then(function(){done.push(t.name);},function(){});else done.push(t.name);}catch(e){}});
}).catch(function(){});
})();

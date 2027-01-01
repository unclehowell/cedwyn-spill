/* Spill webapp 44 of 59 · v1.6.9 · the funnel, and every row's own record. - Cedwyn editors */
/* Header: "44 of 59" in the header's own numbering slot (.ghf-v2-name small) until the area registry gives
   the slot; the header's third row stays hidden except for the shared Garden banner (same rule as Tithe H3). */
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

/* The dashboard. Every gauge, bar, column and row opens the records behind its number. */
(function(){
"use strict";
var d=document,V="1.6.9";
var STORE={spill:"data/spill.json",central:"data/central.json",kf:"data/kissed-frogs.json"};
var API={stats:"/spill/api/stats",guestbook:"/spill/api/guestbook",submit:"/spill/api/submit",mcp:"/spill/api/mcp"};
function $(i){return d.getElementById(i);}
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
function num(n){return (n==null?0:Number(n)).toLocaleString("en-GB");}
function dayOf(iso){return (iso||"").slice(0,10);}
function today(){return new Date().toISOString().slice(0,10);}
function centuryOf(s){var y=yearOf(s);return y?String(Math.floor(y/100)*100)+"s":"";}
function yearOf(s){var m=/(\d{4})/.exec(String(s||""));if(!m)return 0;var y=parseInt(m[1],10);return (y>=1000&&y<=2100)?y:0;}
function decadeOf(s){var m=/(\d{4})/.exec(String(s||""));if(!m)return"";var y=parseInt(m[1],10);if(y<1000||y>2100)return"";return (Math.floor(y/10)*10)+"s";}

/* ---------------- data stores ---------------- */
var store={},loading={};
function load(key){
 if(store[key])return Promise.resolve(store[key]);
 if(loading[key])return loading[key];
 loading[key]=fetch(STORE[key],{cache:"no-store"}).then(function(r){
   if(!r.ok)throw new Error(key+" store "+r.status);return r.json();
 }).then(function(j){store[key]=j;return j;}).catch(function(e){delete loading[key];throw e;});
 return loading[key];
}
function stats(){
 return load("spill").then(function(j){
   if(!j||!j.counts)throw new Error("no counts in the spill store");
   return j.counts;
 }).catch(function(){
   return fetch(API.stats,{cache:"no-store"}).then(function(r){if(!r.ok)throw new Error("stats "+r.status);return r.json();});
 });
}

/* ---------------- records modal ---------------- */
var PAGE=60,cur=null,rows=[],shown=0,q="";
function dlg(){return $("rec");}
function openRec(spec){
 if(/^#item\//.test(location.hash||""))itemHashClear();
 cur=spec;q="";shown=0;rows=[];
 var qe=$("rec-q");if(qe)qe.value="";
 $("rec-t").textContent=spec.title||"Records";
 $("rec-n").textContent="Loading the records…";
 var ne=$("rec-note");if(ne){ne.textContent=spec.note||"";ne.hidden=!spec.note;}
 $("rec-l").innerHTML="";$("rec-more").hidden=true;$("rec-src").textContent="";
 var el=dlg();if(!el)return;
 if(el.showModal){try{el.showModal();}catch(e){el.setAttribute("open","");}}else{el.hidden=false;el.setAttribute("open","");}
 Promise.resolve().then(function(){return spec.rows();}).then(function(list){
   rows=list||[];paint();
   if(qe)try{qe.focus({preventScroll:true});}catch(e){}
 }).catch(function(e){
   rows=[];
   $("rec-n").textContent=(spec.store==="spill")
     ?"The item list stays locked until the Spill admin password is added."
     :"This list could not be read from its store in this deployment. Nothing is being shown rather than a partial count.";
   $("rec-src").textContent=spec.sourceNote||"";
 });
}
function closeRec(){var el=dlg();if(!el)return;var qe=$("rec-q"),qw=qe&&qe.parentNode;if(qw)qw.hidden=false;var bk=$("rec-back");if(bk)bk.hidden=true;if(/^#item\//.test(location.hash||""))itemHashClear();if(el.close)try{el.close();}catch(e){el.removeAttribute("open");}else{el.hidden=true;el.removeAttribute("open");}}
function matches(r){
 if(!q)return true;
 var hay=(r.t+" "+(r.k||"")+" "+(r.meta||[]).join(" ")).toLowerCase();
 return q.split(/\s+/).filter(Boolean).every(function(w){return hay.indexOf(w)>=0;});
}
function paint(){
 if(!cur)return;
 var list=rows.filter(matches),total=rows.length;
 var head=(cur.title||"Records");
 if(q)head+=" · search";
 $("rec-t").textContent=head;
 var n=$("rec-n");
 var line=list.length===total?num(total)+" record"+(total===1?"":"s"):num(list.length)+" of "+num(total)+" records";
 if(cur.count!=null){
   var c=num(cur.count);
   if(cur.count===total)line+=" · matches the number on the page ("+c+")";
   else if(!q)line+=" · the page counts "+c+"; this store holds "+num(total)+" (synced "+esc((store[cur.store]&&store[cur.store].synced_utc||"").slice(0,16).replace("T"," "))+" UTC)";
 }
 n.textContent=line;
 var ol=$("rec-l");ol.innerHTML="";
 if(!list.length){ol.innerHTML='<li class="rec-empty">No records match.</li>';$("rec-more").hidden=true;$("rec-src").textContent=cur.sourceNote||"";return;}
 var slice=list.slice(0,shown+PAGE);
 ol.innerHTML=slice.map(rowHTML).join("");
 shown=slice.length;
 $("rec-more").hidden=shown>=list.length;
 if(!$("rec-more").hidden)$("rec-more").textContent="Show "+(list.length-shown>PAGE?PAGE:list.length-shown)+" more of "+num(list.length);
 $("rec-src").textContent=cur.sourceNote||"";
}
/* Every catalogue ID the page shows is a link to its own record. The store carries the record's own page
   where the catalogue publishes one; otherwise the catalogue's record view answers /catalogue/?id=ID.
   KF ids resolve to their register page. An id with no page anywhere stays plain text. */
var ID_RE=/\b((?:EV|MR|AR|WIKI|MED|CC|KF|SP)-\d{2,6})\b/g;
function idUrl(id){
 if(!id)return "";
 /* A Spill reference opens its own detail view: every public-safe field the store holds for that item. */
 if(/^SP-\d+$/.test(id))return "#item/"+id;
 if(/^KF-\d+$/.test(id)){
  var kf=store.kf;
  if(kf&&kf.items){for(var i=0;i<kf.items.length;i++){if(kf.items[i].id===id&&kf.items[i].page)return kf.items[i].page;}}
  return "";
 }
 var cen=store.central;
 if(cen&&cen.items&&cen.items[id]&&cen.items[id].page)return cen.items[id].page;
 if(/^(EV|MR|AR|WIKI|MED|CC)-\d+$/.test(id))return "/catalogue/?id="+encodeURIComponent(id);
 return "";
}
function idAnchor(id){var u=idUrl(id);return u?'<a class="rec-id" href="'+esc(u)+'">'+esc(id)+"</a>":esc(id);}
function linkIds(text){
 var t=String(text==null?"":text),out="",last=0,m;
 ID_RE.lastIndex=0;
 while((m=ID_RE.exec(t))){
  var id=m[1],u=idUrl(id);
  out+=esc(t.slice(last,m.index));
  out+=u?'<a class="rec-id" href="'+esc(u)+'">'+esc(id)+"</a>":esc(id);
  last=m.index+id.length;
 }
 out+=esc(t.slice(last));
 return out;
}
function rowHTML(r){
 var meta=(r.meta||[]).filter(Boolean).map(function(x,i){
  // the first meta field is the record's own reference: link it wherever it resolves
  if(i===0&&r.ref)return "<span>"+idAnchor(r.ref)+"</span>";
  return "<span>"+linkIds(x)+"</span>";
 }).join("");
 var titleHTML=linkIds(r.t);
 var titleHasLink=/<a /.test(titleHTML);
 var idLinked=!!(r.ref&&idUrl(r.ref));
 var chip=r.chip?'<span class="rec-c rec-c-'+(r.tone||"n")+'">'+esc(r.chip)+"</span>":"";
 if(r.href&&!titleHasLink&&!idLinked)titleHTML='<a class="rec-title" href="'+esc(r.href)+'">'+titleHTML+"</a>";
 if(r.href&&!idLinked)meta+='<span class="rec-go"><a href="'+esc(r.href)+'">open record \u2197</a></span>';
 var inner='<span class="rec-t">'+titleHTML+"</span>"+chip+'<span class="rec-m">'+meta+"</span>";
 if(r.item)return '<li class="rec-li-item"><span class="rec-r rec-r-flat" data-item="'+esc(r.item)+'" role="button" tabindex="0" aria-label="Open '+esc(r.item)+': every published detail of this item"><span class="rec-in">'+inner+'</span><span class="rec-chev" aria-hidden="true">\u203a</span></span></li>';
 return '<li><span class="rec-r rec-r-flat">'+inner+"</span></li>";
}


/* ---------------- one item, every published detail ----------------
   A Spill reference opens this: the item's own record rather than a restatement of the row. The store
   carries only fields cleared for public use; anything not cleared is named here, never guessed. */
var lastList=null;
function hashItem(){var m=/^#item\/(SP-\d+)$/.exec(location.hash||"");return m?m[1]:"";}
function itemById(id){
 var sp=store.spill;if(!sp||!sp.items)return null;
 for(var i=0;i<sp.items.length;i++){if(sp.items[i].id===id)return sp.items[i];}
 return null;
}
var MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
function fmtDay(iso){
 var m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso||""));if(!m)return String(iso||"");
 return parseInt(m[3],10)+" "+MON[parseInt(m[2],10)-1]+" "+m[1];
}
function releasedId(it){var m=/([A-Z]{2}-\d{4,6})/.exec((it&&it.release)||"");return m?m[1]:"";}
function drow(k,v){return v?'<dt>'+esc(k)+'</dt><dd>'+v+"</dd>":"";}
function renderItem(id){
 var it=itemById(id);
 cur={detail:true,id:id};
 var el=dlg();if(!el)return;
 var qe=$("rec-q"),qw=qe&&qe.parentNode;if(qe)qe.value="";
 if(qw)qw.hidden=true;
 var back=$("rec-back");if(back)back.hidden=!lastList;
 $("rec-more").hidden=true;
 var ne=$("rec-note");if(ne){ne.hidden=true;ne.textContent="";}
 if(!it){
  $("rec-t").textContent="Item "+id;
  $("rec-n").textContent="This item is not in the published store, so there is nothing to open for it.";
  $("rec-l").innerHTML="";
  $("rec-src").textContent="";
 }else{
  var miss=[];
  var h='<li class="rec-item"><div class="ri">';
  h+='<p class="ri-ref">'+esc(it.id)+'</p>';
  h+='<h3 class="ri-h">'+(it.title?linkIds(it.title):"Title withheld")+"</h3>";
  var sub=[it.status||"",it.target||"",it.conf?it.conf+" confidence":""].filter(Boolean).map(function(x){return '<span class="rec-c rec-c-'+toneFor(it.status)+'">'+esc(x)+"</span>";}).join(" ");
  h+='<p class="ri-sub">'+sub+"</p>";
  if(it.fact){h+='<p class="ri-fact">'+linkIds(it.fact)+"</p>";}else{miss.push("the item's own text");}
  var rel=releasedId(it);
  h+='<dl class="ri-dl">';
  h+=drow("Date",esc(it.date||"undated"));
  h+=drow("Received",esc(fmtDay(it.received)));
  if(rel)h+=drow(it.release_source==="matched"?"Matched to":"Filed as",idAnchor(rel));
  if(it.source){h+=drow("Source",esc(it.source)+(it.source_url?'<span class="ri-go"><a href="'+esc(it.source_url)+'" rel="noopener">open the source \u2197</a></span>':""));}
  else{miss.push("the source citation");}
  h+="</dl>";
  if(it.withheld||!(it.title))h+='<p class="ri-note">This row is withheld: its title and text are not published. What it does show is its reference, date, target, confidence and status.</p>';
  if(miss.length)h+='<p class="ri-note">Not published for this item: '+esc(miss.join("; "))+". The page shows only the fields cleared for public use, never a reconstruction of them.</p>";
  h+="</div></li>";
  $("rec-t").textContent="Item "+it.id;
  $("rec-n").textContent=(it.status||"")+" \u00b7 "+(it.date||"undated");
  $("rec-l").innerHTML=h;
  $("rec-src").textContent="";
 }
 if(el.showModal){try{if(!el.open)el.showModal();}catch(e){el.setAttribute("open","");}}else{el.hidden=false;el.setAttribute("open","");}
}
function openItem(id,fromHash){
 if(!fromHash){
  if(cur&&!cur.detail)lastList=cur;
  try{history.pushState({spillItem:id},"","#item/"+id);}catch(e){location.hash="item/"+id;}
 }
 renderItem(id);
}
function itemHashClear(){try{history.replaceState(null,"",location.pathname+location.search);}catch(e){}}
window.addEventListener("hashchange",function(){
 var id=hashItem();
 if(id)renderItem(id);
 else if(cur&&cur.detail)closeRec();
});

/* ---------------- normalisers: one shape for every store ---------------- */
function spillRows(filter){
 return load("spill").then(function(j){
  var items=(j.items||[]);
  return items.filter(filter||function(){return true;}).map(function(it){
    var released=it.release&&/^[A-Z]{2}-\d{4}$/.test(it.release)?it.release:"";
    var withheld=!(it.title)||it.withheld===true;
    return {
      t: withheld? "Withheld item" : it.title,
      chip: it.status||"", tone: toneFor(it.status),
      ref: it.id||"", item: it.id||"",
      meta: withheld? [it.id||"", it.date||"undated", "title withheld"]
                      : [it.id||"", it.date||"undated", it.target||"", it.conf?it.conf+" confidence":""],
      href: released?recordLink(released):"",
      k: (it.id||"")+" "+(it.date||"")+" "+(it.target||"")+" "+(it.status||"")
    };
  });
 });
}
/* The items that got filed into the catalogue from Spill: the released ones, each with the catalogue
   record it became. An item with no catalogue record recorded says so rather than borrowing one. */
function filedRows(filter){
 return load("spill").then(function(j){
  return (j.items||[]).filter(function(it){return it.status==="released";}).filter(filter||function(){return true;}).map(function(it){
   var rel=it.release||"";
   var how=it.release_source==="matched"?"matched to ":"filed as ";
   return {t:(it.title||"Withheld item"),chip:"filed",tone:"ok",ref:"",item:it.id||"",
    meta: rel? [how+rel, it.date||""] : ["no catalogue record named", it.date||""],
    href:"",k:(it.id||"")+" "+(it.title||"")+" "+rel};
  });
 });
}
function centralRows(filter){
 return load("central").then(function(j){
  var out=[];
  Object.keys(j.items||{}).forEach(function(id){
    var it=j.items[id];
    if(filter&&!filter(it))return;
    out.push({t:it.title||id,chip:it.kind||"",tone:"n",ref:id,meta:[id,it.date_display||"",it.status||""],href:recordLink(id),k:id+" "+(it.kind||"")+" "+(it.status||"")});
  });
  out.sort(function(a,b){return a.meta[0]<b.meta[0]?-1:1;});
  return out;
 });
}
function kfRows(filter){
 return load("kf").then(function(j){
  return (j.items||[]).filter(filter||function(){return true;}).map(function(it){
    return {t:it.title||it.id,chip:it.status||"",tone:"n",ref:it.id,meta:[it.id,it.date||"",it.place||"",it.origin||""],href:it.page||"",k:it.id+" "+(it.status||"")+" "+(it.place||"")};
  });
 });
}
/* A record's own page when the catalogue gives one, else the catalogue's record view (?id=). */
function recordLink(id){
 var it=store.central&&store.central.items?store.central.items[id]:null;
 if(it&&it.page)return it.page;
 return id?"/catalogue/?id="+encodeURIComponent(id):"";
}
function toneFor(s){return s==="accepted"||s==="released"?"ok":s==="declined"?"bad":s==="duplicate"||s==="queued"?"warn":"n";}

/* ---------------- controls ---------------- */
function gauge(o){
 var pct=o.max>0?Math.min(1,(o.value||0)/o.max):0;
 var off=(276.46*(1-pct)).toFixed(2);
 return '<button type="button" class="gauge'+(o.warn?" warn":"")+'" data-open="'+esc(o.key)+'" aria-label="'+esc(o.label+" "+num(o.value)+". Open the records")+'">'+
  '<svg class="ring" viewBox="0 0 104 104" aria-hidden="true"><circle class="track" cx="52" cy="52" r="44"/><circle class="arc" cx="52" cy="52" r="44" stroke-dasharray="276.46" stroke-dashoffset="276.46" data-off="'+off+'"/></svg>'+
  '<span class="gnum">'+num(o.value)+'</span><span class="glab">'+esc(o.label)+"</span></button>";
}
/* The funnel: a tapering graphic, one band per stage, each band a tap target onto its items.
   Labels only: the count and one word. Widths are the counts, so the taper is the numbers. */
function funnel(stages){
 var W=360,H=186,cx=W/2,pad=10,n=stages.length,max=(stages[0]&&stages[0].n)||1;
 var gap=3,bh=(H-pad*2-gap*(n-1))/n;
 var widths=stages.map(function(st){return Math.max(W*0.30, W*0.44+W*0.46*((st.n||0)/max));});
 widths.push(widths[widths.length-1]*0.78);
 var svg='<svg class="funnel" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="xMidYMid meet" role="group" aria-label="The spill funnel">';
 stages.forEach(function(st,i){
  var y0=pad+i*(bh+gap), y1=y0+bh;
  var tw=widths[i]/2, bw=widths[i+1]/2;
  var pts=[(cx-tw).toFixed(1)+','+y0.toFixed(1),(cx+tw).toFixed(1)+','+y0.toFixed(1),
           (cx+bw).toFixed(1)+','+y1.toFixed(1),(cx-bw).toFixed(1)+','+y1.toFixed(1)].join(' ');
  var cy=y0+bh/2;
  svg+='<g class="fb fb-'+(i+1)+'" data-open="'+esc(st.key)+'" role="button" tabindex="0" '
   +'aria-label="'+esc(st.label+": "+num(st.n)+" items. Open them")+'">'
   +'<polygon points="'+pts+'"/>'
   +'<text class="fn-n" x="'+(cx-5)+'" y="'+(cy+1).toFixed(1)+'" text-anchor="end" dominant-baseline="middle">'+num(st.n)+'</text>'
   +'<text class="fn-l" x="'+(cx+3)+'" y="'+(cy+1).toFixed(1)+'" text-anchor="start" dominant-baseline="middle">'+esc(st.label)+'</text>'
   +"</g>";
 });
 svg+="</svg>";
 return svg;
}
function hbar(o){
 var w=o.max>0?Math.max(1,Math.round(100*(o.value||0)/o.max)):0;
 return '<button type="button" class="hbar" data-open="'+esc(o.key)+'"><span>'+esc(o.label)+'</span><span class="track2"><i style="width:'+w+'%"></i></span><b>'+num(o.value)+"</b></button>";
}
function colChart(items,labelEvery){
 var max=Math.max.apply(null,items.map(function(x){return x.value;}).concat([1]));
 var every=labelEvery||(items.length<=10?1:Math.ceil(items.length/6));
 var dense=items.length>14?" dense":"";
 var bars=items.map(function(x){
  var h=Math.max(1,Math.round(100*x.value/max));
  var v=(dense&&!x.value)?"":String(x.value||0);
  return '<button type="button" data-open="'+esc(x.key)+'" style="height:'+h+'%" data-v="'+v+'" aria-label="'+esc(x.label+" · "+num(x.value)+" items. Open the records")+'"></button>';
 }).join("");
 var labels=items.map(function(x,i){
  return '<span>'+(i%every===0||i===items.length-1?esc(x.short):"")+"</span>";
 }).join("");
 return '<div class="bars'+dense+'">'+bars+'</div><div class="blab'+dense+'">'+labels+"</div>";
}

/* ---------------- build ---------------- */
var OPENS={};
function hidePanel(id){var el=$(id);if(el){var p=el.closest?el.closest(".chart"):null;if(p)p.hidden=true;}}
function build(){
 return Promise.all([stats().catch(function(){return null;}),load("central").catch(function(){return null;}),load("kf").catch(function(){return null;}),load("spill").catch(function(){return null;})]).then(function(res){
  var s=res[0],cen=res[1],kf=res[2],spj=res[3];
  if(!s){
   /* No queue store in this deployment: say so rather than show counters with no records behind them. */
   var dash=$("dash");if(dash)dash.hidden=true;
   var n0=$("sp-asof");if(n0)n0.textContent="The queue store (data/spill.json) is not in this deployment yet, so the queue panels are hidden. The catalogue and Kissed Frogs records below are live.";
  }
  var st=(s&&s.by_status)||{},waiting=(st.new||0)+(st.queued||0),done=(st.accepted||0)+(st.released||0);
  var total=(s&&s.total)||0;
  OPENS={};
  var g=[];
  function add(key,def){OPENS[key]=def;return key;}
  /* the funnel counts come from the store's own rows, so the stages always reconcile with the lists */
  var sp=(spj&&spj.items)||[],hasRows=sp.length>0;
  function cnt(f){return sp.filter(f).length;}
  var nAll=hasRows?sp.length:total;
  var nWait=hasRows?cnt(function(i){return i.status==="new"||i.status==="queued";}):waiting;
  var nAcc=hasRows?cnt(function(i){return i.status==="accepted";}):(st.accepted||0);
  var nRel=hasRows?cnt(function(i){return i.status==="released";}):(st.released||0);
  var nDec=hasRows?cnt(function(i){return i.status==="declined";}):(st.declined||0);
  var nDup=hasRows?cnt(function(i){return i.status==="duplicate";}):(st.duplicate||0);
  var nFiled=hasRows?sp.filter(function(i){return i.status==="released"&&i.release;}).length:nRel;
  /* stages nest, so the funnel always narrows: spilled > waiting > screened > filed.
     screened = everything that has left the queue, and the outcomes below it add up to exactly that. */
  var nScreened=nAll-nWait;
  var fun=[
   {key:add("sp-total",{title:"Items spilled",count:nAll,store:"spill",rows:function(){return spillRows();}}),label:"spilled",n:nAll},
   {key:add("sp-wait",{title:"Waiting to be checked and catalogued",count:nWait,store:"spill",rows:function(){return spillRows(function(i){return i.status==="new"||i.status==="queued";});}}),label:"waiting",n:nWait},
   {key:add("sp-screened",{title:"Screened: out of the queue",count:nScreened,store:"spill",note:"Accepted, filed, declined and duplicate together: "+num(nScreened)+" of "+num(nAll)+".",rows:function(){return spillRows(function(i){return i.status!=="new"&&i.status!=="queued";});}}),label:"screened",n:nScreened},
   {key:add("sp-filed",{title:"Filed in the catalogue from Spill",count:nRel,store:"spill",note:hasRows?(nRel-nFiled)+" of these carry no catalogue record in the store.":"Count from the live stats endpoint; item rows stay locked without the queue store.",rows:function(){return filedRows();}}),label:"filed",n:nRel}
  ];
  if(!s){$("d-gauges").innerHTML="";}
  else{$("d-gauges").innerHTML=funnel(fun);}
  if(!s)hidePanel("c-funnel");
  if(!s){["c-status","c-target","c-day","c-decade","c-conf"].forEach(hidePanel);}
  var statusOrder=["new","queued","accepted","released","declined","duplicate"];
  var stMax=Math.max.apply(null,statusOrder.map(function(k){return st[k]||0;}).concat([1]));
  $("c-status").innerHTML=statusOrder.map(function(k){return hbar({key:add("st-"+k,{title:"Status: "+k,count:st[k]||0,store:"spill",rows:function(){return spillRows(function(i){return i.status===k;});}}),label:k,value:st[k]||0,max:stMax});}).join("");

  var tg=(s&&s.by_target)||{},tKeys=Object.keys(tg).sort(function(a,b){return tg[b]-tg[a];});
  var tMax=Math.max.apply(null,tKeys.map(function(k){return tg[k];}).concat([1]));
  $("c-target").innerHTML=tKeys.map(function(k){return hbar({key:add("tg-"+k,{title:"Target: "+k,count:tg[k],store:"spill",rows:function(){return spillRows(function(i){return i.target===k;});}}),label:k,value:tg[k],max:tMax});}).join("");

  var days=[],m={};((s&&s.per_day_30)||[]).forEach(function(x){m[x.day]=x.n;});
  for(var i=29;i>=0;i--){var t=new Date(Date.now()-i*864e5).toISOString().slice(0,10);days.push({day:t,n:m[t]||0});}
  $("c-day").innerHTML=colChart(days.map(function(x){return {key:add("day-"+x.day,{title:"Stored "+x.day,count:x.n,store:"spill",rows:function(){return spillRows(function(it){return dayOf(it.received)===x.day;});}}),label:"Stored "+x.day,short:x.day.slice(8)+"/"+x.day.slice(5,7),value:x.n};}),days.length);

  var cent={};((s&&s.by_decade)||[]).forEach(function(x){var k=String(x.decade).slice(0,2)+"00s";cent[k]=(cent[k]||0)+x.n;});
  var centKeys=Object.keys(cent).sort();
  var hasQueue=!!(store.spill&&store.spill.items&&store.spill.items.length);
  $("c-decade").innerHTML=colChart(centKeys.map(function(k){
   var n=cent[k];
   var note=num(n)+" item"+(n===1?"":"s")+" spilled in this century."+(hasQueue?"":" The records below are the published catalogue records for it; item rows stay locked until the Spill admin password is added.");
   return {key:add("cen-"+k,{
     title:"Records dated "+k,count:hasQueue?n:null,store:hasQueue?"spill":"central",note:note,
     rows:hasQueue
       ? function(){return spillRows(function(it){return centuryOf(it.date)===k;});}
       : function(){return centralRows(function(r){return centuryOf(r.date_display)===k;});}}),
    label:"Records dated "+k,short:k.slice(0,4),value:n};
  }));

  var cf=(s&&s.by_confidence)||{},cMax=Math.max.apply(null,["high","medium","low"].map(function(k){return cf[k]||0;}).concat([1]));
  $("c-conf").innerHTML=["high","medium","low"].map(function(k){return hbar({key:add("cf-"+k,{title:"Confidence: "+k,count:cf[k]||0,store:"spill",rows:function(){return spillRows(function(i){return i.conf===k;});}}),label:k,value:cf[k]||0,max:cMax});}).join("");

  if(!cen)hidePanel("c-kinds");
  var kindCounts={};
  if(cen){Object.keys(cen.items||{}).forEach(function(id){var k=cen.items[id].kind||"other";kindCounts[k]=(kindCounts[k]||0)+1;});}
  var kindKeys=Object.keys(kindCounts).sort(function(a,b){return kindCounts[b]-kindCounts[a];});
  var kMax=Math.max.apply(null,kindKeys.map(function(k){return kindCounts[k];}).concat([1]));
  $("c-kinds").innerHTML=kindKeys.map(function(k){return hbar({key:add("kind-"+k,{title:"Catalogue: "+k,count:kindCounts[k],store:"central",rows:function(){return centralRows(function(r){return r.kind===k;});}}),label:k,value:kindCounts[k],max:kMax});}).join("");

  if(!kf)hidePanel("c-kf");
  var kfBy={};
  if(kf){(kf.items||[]).forEach(function(it){kfBy[it.status]=(kfBy[it.status]||0)+1;});}
  var kfKeys=Object.keys(kfBy).sort(function(a,b){return kfBy[b]-kfBy[a];});
  var kfMax=Math.max.apply(null,kfKeys.map(function(k){return kfBy[k];}).concat([1]));
  $("c-kf").innerHTML=kfKeys.map(function(k){return hbar({key:add("kfs-"+k,{title:"Kissed Frogs: "+k,count:kfBy[k],store:"kf",rows:function(){return kfRows(function(it){return it.status===k;});}}),label:k,value:kfBy[k],max:kfMax});}).join("");

  var asof=$("sp-asof");
  if(asof&&s){
   var synced=(store.spill&&store.spill.synced_utc)||"";
   var rec=[];
   if(cen&&cen.total&&cen.total!==cen.count)rec.push(num(cen.count)+" of "+num(cen.total)+" catalogue records have their own published page and are the ones listed");
   if(kf&&kf.total&&kf.total!==kf.count)rec.push(num(kf.count)+" of "+num(kf.total)+" screened Kissed Frogs entries have their own page"+(kf.database_total?" (the register database holds "+num(kf.database_total)+")":""));
   if(kf&&kf.database_total&&(!kf.total||kf.total===kf.count))rec.push("the Kissed Frogs register database holds "+num(kf.database_total));
   asof.textContent=(synced?"Synced "+synced.slice(0,16).replace("T"," ")+" UTC · ":"")+"stored is not catalogued; each item still needs its own catalogue record before it counts as evidence."+(rec.length?" · "+rec.join("; ")+".":"");
  }
  d.querySelectorAll("#dash .arc, #linked .arc").forEach(function(c){var off=c.getAttribute("data-off");c.style.strokeDashoffset=off;});
 }).catch(function(e){
  var n=$("sp-asof");if(n)n.textContent="The dashboard could not be read in this deployment. Reload in a moment; the stores are rebuilt from their sources.";
 });
}

/* The same build runs on live /spill/ and on the beta channel at /preview/spill/. The beta one says so. */
(function(){
 var p=location.pathname||"";
 if(!/^\/preview\//.test(p))return;
 d.documentElement.setAttribute("data-spill-channel","beta");
 var f=d.getElementById("sp-beta-foot");
 if(f){f.hidden=false;f.setAttribute("title","Beta channel: the next release, shown before it goes live at /spill/");}
})();

/* open any control */
d.addEventListener("click",function(ev){
 var b=ev.target.closest?ev.target.closest("[data-open]"):null;
 if(!b)return;
 var k=b.getAttribute("data-open"),def=OPENS[k];
 if(!def)return;
 ev.preventDefault();
 openRec(def);
});
d.addEventListener("click",function(ev){
 var a=ev.target.closest?ev.target.closest("a"):null;
 if(!a){
  var it=ev.target.closest?ev.target.closest("[data-item]"):null;
  if(it){ev.preventDefault();openItem(it.getAttribute("data-item"));return;}
 }
 if(ev.target&&ev.target.id==="rec-x"){closeRec();return;}
 if(ev.target&&ev.target.id==="rec-back"){if(lastList)openRec(lastList);return;}
 if(ev.target&&ev.target.id==="rec-more"){paint();return;}
});
d.addEventListener("input",function(ev){
 if(ev.target&&ev.target.id==="rec-q"){q=ev.target.value.trim().toLowerCase();shown=0;paint();}
});
(function(){
 var el=dlg();if(!el)return;
 el.addEventListener("click",function(ev){if(ev.target===el)closeRec();});
 el.addEventListener("cancel",function(){cur=null;});
})();
d.addEventListener("keydown",function(ev){var t=ev.target;if(t&&t.getAttribute&&t.getAttribute("data-item")&&(ev.key==="Enter"||ev.key===" ")){ev.preventDefault();openItem(t.getAttribute("data-item"));return;}if(ev.key==="Escape"&&dlg()&&dlg().hasAttribute("open"))closeRec();});

build();
(function(){var id=hashItem();if(!id)return;load("spill").then(function(){if(itemById(id))renderItem(id);}).catch(function(){});})();

/* ---------------- guest book + copy ---------------- */
function gb(r){var tb=$("gb-rows");if(!tb||!r||!r.rows)return;var gn=$("gb-n");if(gn)gn.textContent="("+r.rows.length+")";tb.innerHTML=r.rows.slice(0,20).map(function(x){return"<tr><td>"+esc(x.version)+"</td><td>"+esc((x.at||"").slice(0,10))+"</td><td>"+esc(x.change)+"</td><td>"+esc(x.who)+"</td></tr>";}).join("");}
fetch(API.guestbook,{cache:"no-store"}).then(function(r){return r.json();}).then(gb).catch(function(){});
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
if(d.body)sourceDraftObserver.observe(d.body,{childList:true,subtree:true});
window.addEventListener("pageshow",restoreSourceDraft);

/* Agent batch form: forward the complete protocol envelope unchanged. */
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
  fetch(API+"/submit",{method:"POST",headers:{"content-type":"application/json"},body:raw})
   .then(function(response){return response.json().then(function(result){if(!response.ok)throw new Error(result.error||"HTTP "+response.status);return result;});})
   .then(function(result){
    var rows=result.results||[];
    var lines=rows.map(function(row){return (row.result||"unknown")+": "+(row.id||row.title||"item")+(row.error?" — "+row.error:"");});
    if(status)status.textContent="Server response: "+result.stored+" stored. "+lines.join(" | ")+(result.watermark?" | watermark advanced to "+result.watermark.last_window_to:"");
    build();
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
  fetch(API+"/submit",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({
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

/* WebMCP: the same tools as POST /spill/api/mcp */
var TOOLS=null;
function call(name,args){return fetch(API.mcp,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:Date.now(),method:"tools/call",params:{name:name,arguments:args||{}}})}).then(function(r){return r.json();}).then(function(j){if(j.error)throw new Error(j.error.message);var res=j.result||{};if(res.isError)throw new Error((res.content&&res.content[0]&&res.content[0].text)||"tool error");return res.structuredContent||res;});}
function mc(){if(d.modelContext&&typeof d.modelContext.registerTool==="function")return d.modelContext;if(navigator.modelContext&&typeof navigator.modelContext.registerTool==="function")return navigator.modelContext;return null;}
fetch(API.mcp,{cache:"no-store"}).then(function(r){return r.json();}).then(function(j){TOOLS=j.tools||[];
 var ctx=mc(),done=[];window.__cedwynSpillMCP={available:!!ctx,tools:TOOLS.map(function(t){return t.name;}),run:call,endpoint:API.mcp,protocol:"/spill/protocol.json",registered:done};
 if(!ctx)return;TOOLS.forEach(function(t){try{var ro=!/submit|sign/.test(t.name);var p=ctx.registerTool({name:t.name,description:t.description,inputSchema:t.inputSchema,annotations:{readOnlyHint:ro,destructiveHint:false},
  execute:function(input){return call(t.name,input||{}).then(function(r){return{content:[{type:"text",text:JSON.stringify(r)}]};},function(e){return{content:[{type:"text",text:String(e.message||e)}],isError:true};});}});
  if(p&&p.then)p.then(function(){done.push(t.name);},function(){});else done.push(t.name);}catch(e){}});
}).catch(function(){});
})();

// Talking to the server: the API, the state of drives, calibrations and files.
"use strict";

// ------------------------------------------------ server state
async function refresh(){
  let st;try{st=await api("/api/state")}catch(e){$("meta").textContent="No connection to the server: "+e.message;return}
  const t=st.tools;
  S.drives=st.drives||[];S.drive=st.drive;
  {const sel=$("cdWay");if(sel.options.length<2)for(const w of st.cd_ways||[]){const o=document.createElement("option");o.value=w;o.textContent=w;sel.appendChild(o)}sel.value=st.cd_writer||"auto"}
  renderMeta(st);
  // DVD and CD keep their own images and calibrations; the page shows those of the chosen media
  const cd=D.media==="cd",nm=k=>(cd?"cd-":"")+k+".iso";
  S.allFiles=st.files;S.files=cd?{random:st.files.cd_random||{exists:false},picture:st.files.cd_picture||{exists:false}}:st.files;
  S.tools=t;S.allGeos=st.geos;S.geos=st.geos.filter(g=>(g.media||"dvd")===D.media);S.colour=st.colour||{};colourStatus();
  const fr=S.files.random,fp=S.files.picture;
  $("fRandom").textContent=fr.exists?`${nm("random")}: ${fmtSize(fr.size)}, ${fmtTime(fr.mtime)}`:`${nm("random")} does not exist yet`;
  $("fPicture").textContent=fp.exists?`${nm("picture")}: ${fmtSize(fp.size)}, ${fmtTime(fp.mtime)}`:`${nm("picture")} does not exist yet`;
  if(!S.geo||!S.geos.find(g=>g.id===S.geo)){let saved=null;try{saved=localStorage.getItem("ds.geo."+D.media)}catch(e){}
    const g=S.geos.find(g=>g.id===saved)||S.geos.find(g=>g.usable);S.geo=g?g.id:null;applyGeoZone()}
  renderGeos();updateButtons();
}
function renderGeos(){
  const box=$("geos");box.innerHTML="";
  if(!S.geos.length){box.innerHTML='<p class="hint">No calibrations yet. Do steps 1–3 or load an existing one.</p>';return}
  for(const g of S.geos){
    const d=document.createElement("div");d.className="geo"+(g.id===S.geo?" sel":"");
    const iv=(g.intervals||[]).map(a=>a.map(x=>(+x).toFixed(2)).join("–")).join(", ");
    d.innerHTML=`<div class="gacts"><button class="gbtn" title="Rename"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg></button><button class="gbtn del" title="Delete"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/><path d="M10 11v6M14 11v6"/></svg></button></div><div class="n"></div><div class="d"></div>`;
    d.querySelector(".n").textContent=g.label||g.name;
    if(g.label){const sm=document.createElement("span");sm.className="gid";sm.textContent=g.name;d.querySelector(".n").appendChild(sm)}
    const[bRen,bDel]=d.querySelectorAll(".gacts button");
    bRen.onclick=e=>{e.stopPropagation();renameGeo(g)};bDel.onclick=e=>{e.stopPropagation();deleteGeo(g)};
    if(g.intervals&&g.intervals.length>1){const iv=g.intervals.map(x=>[+x[0],+x[1]]).sort((p,q)=>p[0]-q[0]),gaps=[];for(let i=1;i<iv.length;i++)if(iv[i][0]>iv[i-1][1])gaps.push(`${iv[i-1][1].toFixed(2)}–${iv[i][0].toFixed(2)}`);
      if(gaps.length){const gl=document.createElement("div");gl.className="gaps";gl.innerHTML='<span></span><button class="btn sec">Measure the gaps</button><label class="br"><input type="checkbox"> Draw across the gaps</label>';
        const cb=gl.querySelector("input"),wide=iv.some((x,i)=>i&&x[0]-iv[i-1][1]>2);cb.checked=!!bridges()[g.id];cb.disabled=wide;
        gl.querySelector("label").title=wide?"A gap is wider than 2 mm: measure it":"The picture is drawn over the unmeasured rings too; it may be a little off there";
        gl.querySelector("label").onclick=e=>e.stopPropagation();cb.onchange=()=>setBridge(g.id,cb.checked);
        gl.children[0].textContent=`Not measured: ${gaps.join(", ")} mm`;
        if(g.correction){gl.children[1].disabled=true;gl.children[1].title="disc-probe cannot continue a geometry that has its correction pass (geo --resume refuses it); draw across the gaps, or measure again at another speed"}
        gl.children[1].onclick=async e=>{e.stopPropagation();
          if(await ask("The same measuring disc must be in the drive. It reads only the missing radii; the result is a new calibration, selected when it is done.",{title:"Measure the gaps?",ok:"Measure"}))run("geo_resume",{geo:g.id})};
        d.appendChild(gl)}}
    d.querySelector(".n").insertAdjacentHTML("beforeend",(g.correction?'<span class="tag ok">correction</span>':'')+(g.uploaded?'<span class="tag">loaded</span>':'')+(g.usable?'':'<span class="tag bad">unusable</span>'));
    d.querySelector(".d").textContent=`${fmtTime(g.mtime)} · measured ${iv||"?"} mm`+(g.residual!=null?` · error ${(+g.residual).toFixed(2)}°`:"")+(g.error?" · "+g.error:"");
    d.onclick=()=>{S.geo=g.id;applyGeoZone();renderGeos();updateButtons()};
    box.appendChild(d);
  }
}
function geoSel(){return S.geos.find(g=>g.id===S.geo)}
async function renameGeo(g){const v=await modal({title:"Rename calibration",icon:"info",ok:"Rename",msg:`A name that says what it is for, e.g. “Verbatim DVD+RW · iHAS”. Leave it empty to go back to ${g.name}.`,input:{value:g.label||"",label:"Name"}});
  if(v==null)return;
  try{await api("/api/geo-rename",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:g.id,label:String(v)})});await refresh();renderGeos()}
  catch(e){say("Cannot rename: "+e.message)}}
async function deleteGeo(g){
  if(!await ask(`“${g.label||g.name}” is moved to the deleted-calibrations folder in the work folder${typeof curTune==="function"&&tunes()[g.id]?", and its fine-tune is removed":""}.`,{title:"Delete calibration?",ok:"Delete",danger:true}))return;
  try{await api("/api/geo-delete",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:g.id})});
    try{const t=tunes();if(t[g.id]){delete t[g.id];saveTunes(t)}}catch(e){}
    if(S.geo===g.id)S.geo=null;await refresh();renderGeos();updateButtons()}
  catch(e){say("Cannot delete: "+e.message)}}
function measured(){const g=geoSel();if(!g||!g.intervals||!g.intervals.length)return null;
  return[Math.min(...g.intervals.map(a=>+a[0])),Math.max(...g.intervals.map(a=>+a[1]))]}
function applyGeoZone(){const m=measured();if(!m){checkZone();return}
  $("rIn").value=Math.max(24.6,+(m[0]+ZONE_MARGIN).toFixed(2));$("rMax").value=Math.min(56,+(m[1]-ZONE_MARGIN).toFixed(2));checkZone();draw()}
// The zone a picture may use: inside what the calibration measured (disc-probe refuses anything outside),
// and inside the recordable area of a DVD (about 22–58.5 mm) when there is no calibration.
// 0.1 mm inside on both ends: right at the measured edge disc-probe can still refuse (it did at 24.5 on the Verbatim)
const ZONE_MARGIN=.1;
// parts between the measured intervals (a geometry can leave holes where it could not read)
function geoGaps(){const g=geoSel();if(!g||!g.intervals||g.intervals.length<2)return[];const iv=g.intervals.map(x=>[+x[0],+x[1]]).sort((p,q)=>p[0]-q[0]),out=[];
  for(let i=1;i<iv.length;i++)if(iv[i][0]>iv[i-1][1])out.push([iv[i-1][1],iv[i][0]]);return out}
function zoneGaps(a,b){return geoGaps().filter(([x,y])=>y>a&&x<b)}
// per calibration: draw across its narrow gaps anyway (the model runs over them unchecked)
function bridges(){try{return JSON.parse(localStorage.getItem("ds.bridge")||"{}")}catch(e){return{}}}
function bridging(){return!!(S.geo&&bridges()[S.geo]&&geoGaps().every(([x,y])=>y-x<=2))}
function setBridge(id,on){const b=bridges();if(on)b[id]=true;else delete b[id];try{localStorage.setItem("ds.bridge",JSON.stringify(b))}catch(e){}checkZone();draw();if($("dCal").open)renderGeos()}
function zoneLimits(){const m=measured();return m?{lo:+(m[0]+ZONE_MARGIN).toFixed(2),hi:+(m[1]-ZONE_MARGIN).toFixed(2),from:"the measured range of this calibration (less 0.1 mm)"}:D.media==="cd"?{lo:25,hi:58,from:"the program area of a CD"}:{lo:22,hi:58.5,from:"the recordable area of a DVD"}}
function checkZone(){
  const L=zoneLimits(),a=+$("rIn").value,b=+$("rMax").value;let w="",note="",badIn=false,badOut=false;
  if(!isFinite(a)||!isFinite(b)){w="Enter both radii of the zone.";badIn=!isFinite(a);badOut=!isFinite(b)}
  else if(a<L.lo-1e-6){w=`Inner ${a.toFixed(2)} mm is below ${L.lo.toFixed(2)} mm, the start of ${L.from}: nothing can be written there.`;badIn=true}
  else if(b>L.hi+1e-6){w=`Outer ${b.toFixed(2)} mm is beyond ${L.hi.toFixed(2)} mm, the end of ${L.from}: nothing can be written there.`;badOut=true}
  else if(!(b>a+2)){w="The outer radius must be at least 2 mm larger than the inner one.";badIn=badOut=true}
  else{const g=zoneGaps(a,b);if(g.length&&bridging()){note=`Drawn across ${g.map(([x,y])=>`${x.toFixed(2)}–${y.toFixed(2)} mm`).join(" and ")} (not measured): the picture may be a little off there.`}
    else if(g.length){w=`The zone crosses ${g.map(([x,y])=>`${x.toFixed(2)}–${y.toFixed(2)} mm`).join(" and ")}, which this calibration did not measure: disc-probe refuses it. Measure the gaps, or tick “Draw across the gaps” (Calibration → Calibrations), or keep the zone inside one measured part.`;badIn=badOut=true}}
  $("zoneWarn").textContent=w||note;$("zoneWarn").title=w||note;$("zoneWarn").classList.toggle("note",!w&&!!note);$("rIn").classList.toggle("bad",badIn);$("rMax").classList.toggle("bad",badOut);
  if(typeof updateButtons==="function"&&!checkZone.inner){checkZone.inner=true;try{updateButtons()}finally{checkZone.inner=false}}
  return!w;
}
function updateButtons(){
  const busy=S.busy,t=S.tools||{};
  const dis=(id,c)=>{$(id).disabled=busy||!!c};
  const burner=D.media==="cd"?t.cdburn:t.growisofs;
  dis("bRndBurn",!S.files.random||!S.files.random.exists||!burner);
  dis("bPicBurn",!S.files.picture||!S.files.picture.exists||!burner);
  const g=geoSel(),zoneOk=checkZone.inner?!$("zoneWarn").textContent:checkZone(),noImg=!D.layers.some(l=>l.visible)||!g||!g.usable||!zoneOk;dis("bImage",noImg);dis("bImageBurn",noImg||!(D.media==="cd"?t.cdburn:t.growisofs));
  for(const id of["bImage","bImageBurn"])$(id).title=zoneOk?"":"The zone cannot be written: "+$("zoneWarn").textContent;
  dis("bConvert",!D.layers.some(l=>l.visible));
  for(const id of["bRndMake","bTiming","bGeo"])dis(id,false);
  dis("bRndBoth",!(D.media==="cd"?t.cdburn:t.growisofs));dis("bBlank",!(D.media==="cd"?t.cdburn:t["dvd+rw-format"]));dis("bEject",!t.eject);
  document.querySelectorAll("button[data-run]").forEach(b=>b.disabled=busy);
}
document.querySelectorAll("button[data-run]").forEach(b=>b.onclick=()=>run(b.dataset.run));
$("bEject").onclick=()=>run("eject");
$("bBlank").onclick=async()=>{if(await ask("A full blank of a DVD-RW takes 15–25 minutes and erases everything on it.",{title:"Blank the DVD-RW?",ok:"Blank",danger:true}))run("blank")};
const bs=()=>$("burnSpeed").value;
$("bRndMake").onclick=()=>run("random_make",{sectors:$("rndSectors").value});
$("bRndBoth").onclick=async()=>{if(await ask("random.iso is made and burned right away. Everything on the disc will be overwritten.",{title:"Make and burn random.iso?",ok:"Make and burn",danger:true}))run("random_make",{sectors:$("rndSectors").value,burn:true,burn_speed:bs()})};
$("bRndBurn").onclick=async()=>{if(await ask("Everything on the disc will be overwritten.",{title:"Burn random.iso?",ok:"Burn",danger:true}))run("burn",{file:"random",burn_speed:bs()})};
$("bTiming").onclick=()=>run("timing",{speed:$("tSpeed").value,sectors:$("tSectors").value});
$("bGeo").onclick=async()=>{if(!await geoPreflight())return;run("geo",{speed:$("gSpeed").value,sectors:$("gSectors").value,ranges:$("gRanges").value,no_correction:$("gNoCorr").checked})};
$("bPicBurn").onclick=async()=>{if(await ask("Everything on the disc will be overwritten.",{title:"Burn picture.iso?",ok:"Burn",danger:true}))run("burn",{file:"picture",burn_speed:bs()})};
$("bRefresh").onclick=refresh;
$("bGeoUp").onclick=()=>$("geoFiles").click();
$("geoFiles").onchange=async e=>{
  const files=[...e.target.files];e.target.value="";if(!files.length)return;
  files.sort((a,b)=>(b.name==="summary.json")-(a.name==="summary.json"));
  let folder="";
  try{for(const f of files){const j=await api(`/api/geo-upload?name=${encodeURIComponent(f.name)}&folder=${encodeURIComponent(folder)}`,{method:"POST",body:f});folder=j.folder}
    await refresh();S.geo="u/"+folder;applyGeoZone();renderGeos();updateButtons();
    if(!geoSel())say("The files were uploaded, but there is no summary.json among them.");
  }catch(err){say("Upload failed: "+err.message)}
};

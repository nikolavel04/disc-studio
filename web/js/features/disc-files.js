// Files on a picture DVD.
"use strict";

const F={on:false,at:"inner",list:[],total:0,plan:null,planErr:"",planKey:""};
try{Object.assign(F,JSON.parse(localStorage.getItem("ds.files")||"{}"),{list:[],total:0,plan:null})}catch(e){}
const saveF=()=>{try{localStorage.setItem("ds.files",JSON.stringify({on:F.on,at:F.at}))}catch(e){}};
function filesParams(){return F.on&&F.list.length?{files:true,files_at:F.at}:{}}
const gb=n=>n>=1e9?(n/1e9).toFixed(2)+" GB":n>=1e6?(n/1e6).toFixed(1)+" MB":n>=1e3?(n/1e3).toFixed(0)+" kB":n+" B";
const DVD_BYTES=2295104*2048;
async function loadFiles(){try{const j=await api("/api/files");F.list=j.files;F.total=j.total}catch(e){F.list=[];F.total=0}renderFiles();planFiles()}
function renderFiles(){const box=$("fList");box.innerHTML="";
  if(!F.list.length)box.innerHTML='<div class="empty">No files yet. Add files or a folder; they are copied to the computer with the drive.</div>';
  for(const f of F.list){const r=document.createElement("div");r.className="fr";r.innerHTML='<span class="fp"></span><span class="fs"></span><button title="Remove">✕</button>';
    r.children[0].textContent=f.path;r.children[0].title=f.path;r.children[1].textContent=gb(f.size);
    r.children[2].onclick=async()=>{try{const j=await api("/api/files/delete",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({path:f.path})});F.list=j.files;F.total=j.total;renderFiles();planFiles()}catch(e){say("Cannot remove: "+e.message)}};
    box.appendChild(r)}
  const frac=Math.min(1,F.total/DVD_BYTES);$("fCapUsed").style.width=(frac*100)+"%";
  $("fCapTxt").textContent=`${F.list.length} file${F.list.length===1?"":"s"} · ${gb(F.total)} of about ${gb(DVD_BYTES)}`;
  $("fOn").checked=F.on;$("fAt").value=F.at;$("fClear").disabled=!F.list.length;filesBadge()}
// disc-probe plans where the files go (the same plan the ISO is written with) and what is left for the picture
async function planFiles(){const box=$("fPlan");const key=[S.geo,F.at,F.total,F.list.length].join("|");
  if(!F.list.length){F.plan=null;box.className="verdict";draw();return}
  if(key===F.planKey&&(F.plan||F.planErr)){showPlan();return}
  F.planKey=key;box.className="verdict on";box.textContent="Planning where the files go…";
  try{const j=await api(`/api/files/layout?geo=${encodeURIComponent(S.geo||"")}&at=${F.at}`);F.plan=j.layout;F.planErr=""}
  catch(e){F.plan=null;F.planErr=e.message}
  showPlan();draw()}
function filesConflict(){const pl=F.plan;if(!F.on||!pl)return"";const a=+$("rIn").value,b=+$("rMax").value,ranges=pl.picture_radius_mm||[];
  const fits=ranges.some(([x,y])=>a>=x-1e-3&&b<=y+1e-3);if(fits)return"";
  const occ=(pl.occupied_radius_mm||[]).map(([x,y])=>`${x.toFixed(1)}–${y.toFixed(1)} mm`).join(", ");
  return`The files take ${occ}, inside the picture's zone (${a}–${b} mm): that part of the picture is left out.`}
function showPlan(){const box=$("fPlan"),pl=F.plan;box.className="verdict on";
  if(F.planErr){box.classList.add("bad");box.innerHTML="<b>These files cannot go on the disc</b><div></div>";box.children[1].textContent=F.planErr;return}
  if(!pl){box.className="verdict";return}
  const occ=(pl.occupied_radius_mm||[]).map(([x,y])=>`${x.toFixed(2)}–${y.toFixed(2)} mm`).join(", "),pic=(pl.picture_radius_mm||[]).map(([x,y])=>`${x.toFixed(2)}–${y.toFixed(2)} mm`).join(", ");
  const c=filesConflict();box.classList.add(c?"noisy":"ok");
  box.innerHTML="<b></b><div></div><div class='vd'></div>";box.children[0].textContent=c?"⚠ The files cut into the picture":"✓ The files fit beside the picture";
  box.children[1].textContent=c?c+(F.at==="inner"?" Move the zone out, or put the files at the outer edge.":" Make the zone smaller, or put the files at the inner edge."):`Files on ${occ}; the picture can use ${pic}.`;
  box.children[2].textContent=`${pl.file_count} files · ${gb(pl.file_bytes)} · ${pl.file_sectors.toLocaleString("en")} sectors${S.geo?"":" · nominal radii (no calibration selected)"}`}
function filesBadge(){const b=$("mFiles");b.textContent=F.on&&F.list.length?`Files on the disc… (${gb(F.total)})`:"Files on the disc…"}
async function uploadFiles(list){if(!list.length)return;const up=$("fUp"),bar=up.querySelector(".bar>div");up.classList.add("on");
  const total=list.reduce((s,f)=>s+f.size,0);let done=0;
  for(const f of list){const rel=f.webkitRelativePath||f.name;$("fUpTxt").textContent=`${rel} (${gb(f.size)})`;
    try{await new Promise((ok,bad)=>{const x=new XMLHttpRequest();x.open("POST","/api/files/put?path="+encodeURIComponent(rel));
      x.upload.onprogress=e=>{bar.style.width=((done+e.loaded)/Math.max(1,total)*100)+"%"};
      x.onload=()=>{if(x.status===200){const j=JSON.parse(x.responseText);F.list=j.files;F.total=j.total;ok()}else{let m=x.statusText;try{m=JSON.parse(x.responseText).error}catch(e){}bad(new Error(m))}};
      x.onerror=()=>bad(new Error("the connection broke"));x.send(f)})}
    catch(e){up.classList.remove("on");renderFiles();say(`Cannot add ${rel}: ${e.message}`);return}
    done+=f.size;bar.style.width=(done/Math.max(1,total)*100)+"%";renderFiles()}
  up.classList.remove("on");if(!F.on){F.on=true;saveF()}renderFiles();planFiles()}
$("fAdd").onclick=()=>$("fPick").click();$("fAddDir").onclick=()=>$("fPickDir").click();
$("fPick").onchange=e=>{const l=[...e.target.files];e.target.value="";uploadFiles(l)};
$("fPickDir").onchange=e=>{const l=[...e.target.files];e.target.value="";uploadFiles(l)};
$("fClear").onclick=async()=>{if(!await ask("All files are removed from the list (and from the computer with the drive).",{title:"Remove all files?",ok:"Remove",danger:true}))return;
  try{const j=await api("/api/files/clear",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});F.list=j.files;F.total=j.total;renderFiles();planFiles()}catch(e){say(e.message)}};
$("fOn").onchange=()=>{F.on=$("fOn").checked;saveF();renderFiles();showPlan();draw()};
$("fAt").onchange=()=>{F.at=$("fAt").value;saveF();planFiles()};
$("mFiles").onclick=async()=>{$("dFiles").showModal();await loadFiles()};
// the files' ring is shown on the disc while editing
{const was=tuneMarks;window.__filesRing=(g,px)=>{const pl=F.plan;if(!F.on||!pl||D.tool==="tune")return;g.save();
    for(const[a,b]of pl.occupied_radius_mm||[]){g.beginPath();g.arc(0,0,b,0,2*Math.PI);g.arc(0,0,Math.max(a,22),0,2*Math.PI,true);g.fillStyle="rgba(80,170,220,.28)";g.fill();
      g.strokeStyle="rgba(120,200,240,.8)";g.lineWidth=1*px;g.setLineDash([4*px,3*px]);g.beginPath();g.arc(0,0,b,0,2*Math.PI);g.stroke();g.setLineDash([]);
      g.fillStyle="rgba(200,235,255,.95)";g.font=`${11*px}px sans-serif`;g.textAlign="center";g.fillText("files",0,-(a+b)/2+4*px)}
    g.restore()}}
for(const id of["rIn","rMax"])$(id).addEventListener("input",()=>{if(F.plan)showPlan()});
// before making the picture: a word if the files cut into it
{const was=makeImage;makeImage=async burn=>{if(F.on&&F.list.length){if(!F.plan&&!F.planErr)await planFiles();
    if(F.planErr){say("These files cannot go on the disc: "+F.planErr);return}
    const c=filesConflict();if(c&&!await modal({title:"The files cut into the picture",icon:"warn",msg:c,ok:"Make it anyway",cancel:"Cancel"}))return;
    D.filesNote=`Files on the disc: ${F.list.length} (${gb(F.total)}), ${F.at}.`}else D.filesNote=null
  return was(burn)}}
loadFiles();

$("cdWay").onchange=async()=>{try{const j=await api("/api/cd-writer",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({way:$("cdWay").value})});$("cdWay").value=j.way}catch(e){say(e.message)}};

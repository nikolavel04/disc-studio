// The burn history.
"use strict";

// ---- the disc as a small picture: the design's black and white on the light disc colours, hub and hole clear
function discThumb(size=320){const N=Math.min(900,Math.round(size*1.25)),{out}=compose(N,false),c=document.createElement("canvas");c.width=c.height=size;const g=c.getContext("2d"),k=size/N,mm=N/DISC;
  const t=document.createElement("canvas");t.width=t.height=N;const tg=t.getContext("2d"),im=tg.createImageData(N,N),d=im.data,h=N/2;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=y*N+x,j=i*4,r=Math.hypot(x+.5-h,y+.5-h)/mm;if(r>60||r<7.5)continue;
    if(r<22){d[j]=74;d[j+1]=80;d[j+2]=92;d[j+3]=255;continue}
    const dark=out&&out[i]===1;d[j]=dark?18:205;d[j+1]=dark?16:208;d[j+2]=dark?24:218;d[j+3]=255}
  tg.putImageData(im,0,0);g.imageSmoothingQuality="high";g.drawImage(t,0,0,size,size);return c}
const geoLabel=id=>{const g=(S.allGeos||S.geos||[]).find(x=>x.id===id);return g?(g.label||g.name||id):(id||"")};
// ---- burn history: a snapshot of the design goes with every picture that is made
async function uploadSnapshot(){
  const files=await projectFiles(),th=discThumb(720),png=await new Promise(r=>th.toBlob(r,"image/png"));
  const t=curTune?curTune():null,meta={project:D.projName||"",media:D.media,output:D.output,zone:[+$("rIn").value,+$("rMax").value],
    calibration:{id:S.geo,label:geoLabel(S.geo)},fine_tune:!!(t&&t.on),
    layers:D.layers.filter(l=>l.visible!==false).map(l=>({type:l.type,name:l.type==="text"?(l.text||"").replace(/\s+/g," ").slice(0,40):(l.name||l.type)})),
    mosaic:D.mosaic?{disc:D.mosaic.disc+1,discs:Math.ceil(D.mosaic.cols*D.mosaic.rows/4),tiles:(D.layers.filter(l=>/^Tile /.test(l.name||"")).map(l=>l.name.slice(5)))}:null,
    files:(typeof F!=="undefined"&&F.on&&D.media!=="cd")?F.list.length:0};
  files.push({name:"thumb.png",data:new Uint8Array(await png.arrayBuffer())},{name:"meta.json",data:new TextEncoder().encode(JSON.stringify(meta))});
  await api("/api/snapshot?media="+D.media,{method:"POST",body:makeZip(files)})}
{const was=run;run=async(action,params)=>{if(action==="image"){try{await uploadSnapshot()}catch(e){log("The design snapshot for the burn history could not be saved: "+e.message)}}return was(action,params)}}
const HS={list:[],photoFor:null};
const hsDur=s=>s>=3600?`${Math.floor(s/3600)} h ${Math.round(s%3600/60)} min`:s>=60?`${Math.floor(s/60)} min ${Math.round(s%60)} s`:`${Math.round(s)} s`;
const hsUrl=(id,name)=>`/api/history/file?id=${encodeURIComponent(id)}&name=${encodeURIComponent(name)}&v=${Date.now()%100000}`;
async function hsLoad(){try{const r=await api("/api/history");HS.list=r.history||[];$("hsFolder").textContent="Kept in "+r.folder}catch(e){HS.list=[];$("hsList").innerHTML=`<div class="hsEmpty">Cannot load the history: ${e.message}</div>`;return}hsRender()}
function hsRender(){const f=$("hsFilter").value,L=HS.list.filter(e=>!f||e.media===f),box=$("hsList");box.innerHTML="";
  const ok=L.filter(e=>e.status==="ok").length;$("hsSum").textContent=L.length?`${L.length} burn${L.length>1?"s":""}: ${ok} finished${L.length-ok?`, ${L.length-ok} not`:""}`:"";
  if(!L.length){box.innerHTML='<div class="hsEmpty">No burned discs yet. Every picture you burn is kept here, with the design it was made from.</div>';return}
  for(const e of L){const m=e.meta||{},it=document.createElement("div");it.className="hsItem";
    const pics=document.createElement("div");pics.className="hsPics";
    const th=document.createElement("div");th.className="hsDisc"+(e.thumb?"":" none");if(e.thumb){th.style.backgroundImage=`url("${hsUrl(e.id,"thumb.png")}")`;th.title="The design";th.onclick=()=>hsView(e,"thumb.png")}else th.textContent="no picture";
    pics.appendChild(th);
    if(e.photo){const ph=document.createElement("div");ph.className="hsPhoto";ph.style.backgroundImage=`url("${hsUrl(e.id,e.photo)}")`;ph.title="Your photo of the disc";ph.onclick=()=>hsView(e,e.photo);pics.appendChild(ph)}
    const main=document.createElement("div");main.className="hsMain";
    const top=document.createElement("div");top.className="hsTop";const when=document.createElement("b");when.textContent=new Date(e.started*1000).toLocaleString();
    const st=document.createElement("span");st.className="hsBadge "+e.status;st.textContent={ok:"burned",failed:"failed",cancelled:"cancelled"}[e.status]||e.status;
    const md=document.createElement("span");md.className="hsBadge media";md.textContent=(e.media||"dvd").toUpperCase();top.append(when,md,st);
    if(m.mosaic){const mz=document.createElement("span");mz.className="hsBadge";mz.textContent=`mosaic disc ${m.mosaic.disc} of ${m.mosaic.discs}`;top.appendChild(mz)}
    const sub=document.createElement("div");sub.className="hsSub";
    sub.textContent=[m.calibration&&m.calibration.label?"Calibration: "+m.calibration.label:"",m.zone?`zone ${m.zone[0]}–${m.zone[1]} mm`:"",m.fine_tune?"fine-tune on":"",
      e.speed?`${e.speed}x`:"auto speed",e.ended&&e.started?hsDur(e.ended-e.started):"",e.cd_writer?e.cd_writer:""].filter(Boolean).join(" · ");
    const sub2=document.createElement("div");sub2.className="hsSub";
    sub2.textContent=(m.project?m.project+": ":"")+(m.layers&&m.layers.length?m.layers.map(l=>l.name).join(", "):e.thumb?"":"burned from an existing picture file, no design kept")+(m.files?` · ${m.files} file${m.files>1?"s":""}`:"");
    sub.title=sub.textContent;sub2.title=sub2.textContent;
    const note=document.createElement("textarea");note.className="hsNote";note.placeholder="Notes: how did it come out? (light, angle, what to change)";note.value=e.note||"";
    note.onchange=async()=>{try{await api("/api/history/note",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:e.id,note:note.value})});e.note=note.value}catch(err){say("Cannot save the note: "+err.message)}};
    main.append(top,sub,sub2,note);
    const btns=document.createElement("div");btns.className="hsBtns";
    const bP=document.createElement("button");bP.className="btn sec";bP.textContent=e.photo?"Change photo…":"Add photo…";bP.title="A photo of the burned disc, to compare later";bP.onclick=()=>{HS.photoFor=e;$("hsPhotoFile").click()};
    const bO=document.createElement("button");bO.className="btn sec";bO.textContent="Open design";bO.disabled=!e.design;bO.title=e.design?"Load the design this disc was made from":"No design was kept for this burn";bO.onclick=()=>hsOpen(e);
    const bD=document.createElement("button");bD.className="btn sec";bD.textContent="Delete";bD.onclick=()=>hsDelete(e);
    btns.append(bP,bO);if(e.photo){const bX=document.createElement("button");bX.className="btn sec";bX.textContent="Remove photo";bX.onclick=async()=>{await api("/api/history/photo-delete",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:e.id})});hsLoad()};btns.appendChild(bX)}
    btns.appendChild(bD);it.append(pics,main,btns);box.appendChild(it)}}
function hsView(e,name){$("hsViewT").textContent=(name==="thumb.png"?"Design · ":"Photo · ")+new Date(e.started*1000).toLocaleString();const im=$("hsViewImg");im.className=name==="thumb.png"?"design":"";im.src=hsUrl(e.id,name);$("dHsView").showModal()}
async function hsOpen(e){if(D.layers.length&&!await ask("The current design will be replaced by the one this disc was made from.",{title:"Open this design?",ok:"Open"}))return;
  try{const r=await fetch(hsUrl(e.id,"design.dstudio"));if(!r.ok)throw new Error("HTTP "+r.status);const files=await readZip(await r.blob());
    if(D.mosaic){D.mosaic=null;if(typeof mzBar==="function")mzBar()}
    const media=(e.meta&&e.meta.media)||e.media;if(media&&media!==D.media){$("mediaSel").value=media;await $("mediaSel").onchange()}
    await openProject(files);D.touched=true;$("dHistory").close();draw();updateButtons();log("Opened the design of the disc burned "+new Date(e.started*1000).toLocaleString()+".")}
  catch(err){say("Cannot open the design: "+err.message)}}
async function hsDelete(e){if(!await ask("The entry, its design and photo are deleted. The disc itself is not touched.",{title:"Delete this entry?",ok:"Delete",danger:true}))return;
  try{await api("/api/history/delete",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:e.id})});hsLoad()}catch(err){say("Cannot delete: "+err.message)}}
$("hsPhotoFile").onchange=async ev=>{const f=ev.target.files[0];ev.target.value="";const e=HS.photoFor;if(!f||!e)return;
  try{let blob=f;if(f.size>6e6||!/jpeg|png|webp/.test(f.type)){const im=await loadImg(f),k=Math.min(1,2400/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement("canvas");
      c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);c.getContext("2d").drawImage(im,0,0,c.width,c.height);blob=await new Promise(r=>c.toBlob(r,"image/jpeg",.9))}
    await api("/api/history/photo?id="+encodeURIComponent(e.id),{method:"POST",headers:{"Content-Type":blob.type||"image/jpeg"},body:blob});hsLoad()}
  catch(err){say("Cannot add the photo: "+err.message)}};
$("hsFilter").onchange=hsRender;
$("mHistory").onclick=()=>{dsCloseMenus();$("dHistory").showModal();hsLoad()};
{const was=jobFinished;jobFinished=async j=>{if($("dHistory").open)hsLoad();return was(j)}}

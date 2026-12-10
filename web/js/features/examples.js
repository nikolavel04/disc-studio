// Example pictures.
"use strict";

// Ring pictures shipped with the app (and any the user puts in <workdir>/examples). Picking one finds the ring in
// the picture (the dark pixels' centre, outer and inner radius) and scales it so the ring fills the writable zone.
const EX={list:null,sel:null};
async function exOpen(){$("dExamples").showModal();if(!EX.list)await exLoad();exUI()}
async function exLoad(){const g=$("exGrid");g.innerHTML='<p class="hint">Loading…</p>';
  try{const r=await api("/api/examples");EX.list=r.examples||[];
    $("exFolder").textContent="Your own pictures appear here too: put PNG or JPG files in "+r.folder+" (black art on white works best).";}
  catch(e){g.innerHTML='<p class="hint">Cannot load the examples: '+e.message+'</p>';return}
  g.innerHTML="";for(const x of EX.list){const it=document.createElement("div");it.className="exItem";it.tabIndex=0;it.dataset.id=x.id;
    const disc=document.createElement("div");disc.className="exDisc";const im=document.createElement("img");im.loading="lazy";im.alt="";im.src="/api/example?id="+encodeURIComponent(x.id);disc.appendChild(im);
    const nm=document.createElement("span");nm.textContent=x.name;nm.title=x.name;it.append(disc,nm);
    if(x.own){const o=document.createElement("span");o.className="own";o.textContent="your picture";it.appendChild(o)}
    it.onclick=()=>{EX.sel=x.id;exUI()};it.ondblclick=()=>{EX.sel=x.id;exUI();exAdd(false)};
    it.onkeydown=e=>{if(e.key==="Enter"){EX.sel=x.id;exUI();exAdd(false)}};g.appendChild(it)}
  if(!EX.list.length)g.innerHTML='<p class="hint">No examples.</p>'}
function exUI(){for(const it of $("exGrid").children)it.classList&&it.classList.toggle("on",it.dataset&&it.dataset.id===EX.sel);
  $("exAdd").disabled=!EX.sel;$("exBurn").disabled=!EX.sel||!!S.busy}
// the ring in the picture: centre of the dark pixels' box, and their outer and inner radius (robust percentiles)
function ringOf(im){const W=im.naturalWidth,H=im.naturalHeight,k=Math.min(1,420/Math.max(W,H)),w=Math.max(1,Math.round(W*k)),h=Math.max(1,Math.round(H*k));
  const c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d",{willReadFrequently:true});g.fillStyle="#fff";g.fillRect(0,0,w,h);g.drawImage(im,0,0,w,h);
  const d=g.getImageData(0,0,w,h).data;let x0=w,y0=h,x1=-1,y1=-1;const pts=[];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const j=(y*w+x)*4;if(.299*d[j]+.587*d[j+1]+.114*d[j+2]<128){pts.push(x,y);if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}}
  if(x1<0)return{cx:W/2,cy:H/2,ro:Math.hypot(W,H)/2,ri:0};
  const cx=(x0+x1+1)/2,cy=(y0+y1+1)/2,ds=new Float32Array(pts.length/2);for(let i=0;i<ds.length;i++)ds[i]=Math.hypot(pts[2*i]+.5-cx,pts[2*i+1]+.5-cy);
  ds.sort();const q=f=>ds[Math.min(ds.length-1,Math.max(0,Math.floor(f*ds.length)))];
  return{cx:cx/k,cy:cy/k,ro:q(.999)/k,ri:q(.001)/k}}
async function exAdd(burn){const x=(EX.list||[]).find(e=>e.id===EX.sel);if(!x)return;
  let blob,im;try{const r=await fetch("/api/example?id="+encodeURIComponent(x.id));if(!r.ok)throw new Error("HTTP "+r.status);blob=await r.blob();im=await loadImg(blob)}
  catch(e){say("Cannot open the example: "+e.message);return}
  const ring=ringOf(im),rIn=+$("rIn").value,rMax=+$("rMax").value,out=rMax-.4,inn=rIn+.4;
  let s=out/ring.ro,note="";   // mm per picture pixel: the outer edge of the ring on the outer edge of the zone
  if(ring.ri>ring.ro*.2&&ring.ri*s<inn){note=`The ring is wider than this zone: its inner edge (${(ring.ri*s).toFixed(1)} mm) is inside the zone's ${rIn} mm, so a thin inner strip is not burned.`}
  if($("exReplace").checked){if(D.mosaic){D.mosaic=null;if(typeof mzBar==="function")mzBar()}D.layers=[];D.sel=null}
  if(D.output!=="bw"){D.output="bw";applyOutput()}
  const l={type:"image",name:x.name+(/\.\w+$/.test(x.name)?"":".png"),img:im,blob,key:newKey(),cx:-(ring.cx-im.naturalWidth/2)*s,cy:-(ring.cy-im.naturalHeight/2)*s,rot:0,mirror:false,
    w:im.naturalWidth*s,mode:"thr",thr:128,con:0,bri:0,inv:$("exInv").checked,clear:false};
  addLayer(l);D.touched=true;$("dExamples").close();
  log(`Example “${x.name}”: ring ${(2*ring.ro*s).toFixed(1)} mm across, from ${(ring.ri*s).toFixed(1)} to ${(ring.ro*s).toFixed(1)} mm (zone ${rIn}–${rMax} mm on ${D.media==="cd"?"CD":"DVD"}).`);
  if(note)log(note);
  if(burn)setTimeout(()=>makeImage(true),350);else if(note)say(note,{title:"The ring is a little too wide",icon:"info"})}
$("tExamples").onclick=exOpen;$("mExamples").onclick=()=>{dsCloseMenus();exOpen()};
$("exAdd").onclick=()=>exAdd(false);$("exBurn").onclick=()=>exAdd(true);

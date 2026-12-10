// The design: layers in disc millimetres, the layer list.
"use strict";

// ------------------------------------------------ design: layers
// Every layer lives in disc millimetres: (0,0) is the centre, +x right, +y down, as seen on the shiny side.
const DISC=120;
const D={layers:[],sel:null,tool:"move",nextId:1,draws:0,view:"edit",output:"bw",loading:false,brush:1.5,pen:"dark",color:"#000000",eraser:3,
  media:(()=>{try{return localStorage.getItem("ds.media")==="cd"?"cd":"dvd"}catch(e){return"dvd"}})()};
const C={sig:null,pending:null,lut:null,labels:null,preview:null,loadedAt:null}; // colour conversion state
const rad=a=>a*Math.PI/180;
const selLayer=()=>D.layers.find(l=>l.id===D.sel)||null;
let keySeq=0;const newKey=()=>"k"+(++keySeq)+"-"+Date.now().toString(36);
function addLayer(l){Object.assign(l,{id:D.nextId++,visible:true});D.layers.push(l);select(l.id);changed()}
function select(id){D.sel=id;renderLayers();renderProps();if(typeof toolOptions==="function"&&D.tool!=="move")toolOptions()}
function changed(){draw();updateButtons()}
function loadImg(blob){return new Promise((ok,bad)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=()=>bad(new Error("cannot open the picture"));im.src=URL.createObjectURL(blob)})}

$("bAddImg").onclick=()=>$("picFile").click();
async function addImageFiles(files,at){let n=0;for(const f of files){try{const im=await loadImg(f);
    const l={type:"image",name:f.name,img:im,blob:f,key:newKey(),cx:0,cy:0,rot:0,mirror:false,w:100,mode:"thr",thr:128,con:0,bri:0,inv:false,clear:false};
    fitImage(l,false);if(at){l.w*=.5;l.cx=at[0]+n*4;l.cy=at[1]+n*4}
    if(D.tool==="tune"){l.ref="1";l.refA=1;l.mode="thr";fitImage(l,true);Object.assign(T,{stage:"rim",rim:[],hole:[],arrow:null,dot:null,traced:[],pts:[],fit:null})}   // a photo for fine-tuning: shown as it is, never burned
    addLayer(l);n++;if(D.tool==="tune")toolOptions()}catch(err){say("Cannot open "+f.name)}}}
$("picFile").onchange=async e=>{const fs=[...e.target.files];e.target.value="";await addImageFiles(fs)};
$("bAddText").onclick=()=>addLayer({type:"text",name:"Text",text:"Your text",font:"sans-serif",custom:"",size:7,bold:true,italic:false,ink:"dark",color:"#000000",
  spacing:0,arc:false,arcR:45,flip:false,cx:0,cy:-38,rot:0,mirror:false});
$("bAddDraw").onclick=()=>newDrawLayer();
function newDrawLayer(){D.draws++;const l={type:"draw",name:"Drawing "+D.draws,strokes:[],pen:"dark",color:"#000000",brush:1.5,scale:1,cx:0,cy:0,rot:0,mirror:false};addLayer(l);return l}
function fitImage(l,fill){const R=+$("rMax").value,G=imgGeom(l),iw=G.sw,ih=G.sh;
  l.w=fill?2*R*iw/Math.min(iw,ih):2*R*iw/Math.hypot(iw,ih);l.cx=0;l.cy=0}
function setTool(t){D.tool=t;for(const[id,n]of[["tMove","move"],["tDraw","draw"],["tErase","erase"],["tCrop","crop"]])$(id).classList.toggle("on",t===n);
  $("cv").classList.toggle("draw",t==="draw"||t==="erase");
  if(t==="crop"){const l=selLayer();if(!l||l.type!=="image"){const im=D.layers.slice().reverse().find(x=>x.type==="image"&&x.visible);if(im)select(im.id)}}
  toolOptions();brushCursor(null);draw()}
$("tMove").onclick=()=>setTool("move");
$("tDraw").onclick=()=>{setTool("draw");const l=selLayer();if(!l||l.type!=="draw"){const d=D.layers.slice().reverse().find(x=>x.type==="draw");d?select(d.id):newDrawLayer()}};

function renderLayers(){
  const box=$("layers");box.innerHTML="";
  if(!D.layers.length){box.innerHTML='<div class="layer"><span class="nm file">No layers. Add an image, text or a drawing.</span></div>';return}
  const types={image:"IMG",text:"TXT",draw:"DRAW"};
  for(let i=D.layers.length-1;i>=0;i--){const l=D.layers[i];
    const row=document.createElement("div");row.className="layer"+(l.id===D.sel?" sel":"")+(l.visible?"":" hidden");row.dataset.id=l.id;
    row.innerHTML=`<span class="grip" title="Drag to change the order"><svg viewBox="0 0 10 16" width="8" height="13" fill="currentColor" aria-hidden="true"><circle cx="2.5" cy="3" r="1.3"/><circle cx="7.5" cy="3" r="1.3"/><circle cx="2.5" cy="8" r="1.3"/><circle cx="7.5" cy="8" r="1.3"/><circle cx="2.5" cy="13" r="1.3"/><circle cx="7.5" cy="13" r="1.3"/></svg></span><span class="ty">${types[l.type]}</span><span class="nm"></span>`;row.querySelector(".nm").textContent=l.name;
    const btn=(txt,title,fn)=>{const b=document.createElement("button");b.className="icon";b.textContent=txt;b.title=title;b.onclick=e=>{e.stopPropagation();fn()};row.appendChild(b)};
    btn(l.visible?"👁":"–",l.visible?"Hide":"Show",()=>{l.visible=!l.visible;renderLayers();changed()});
    btn("⧉","Duplicate",()=>duplicate(l));
    btn("✕","Delete",()=>removeLayer(l));
    row.onclick=()=>{if(layerDrag.justDropped)return;select(l.id)};box.appendChild(row)}
}
// drag a row up or down the list to change the order (works with mouse, pen and touch)
const layerDrag={s:null,justDropped:false};
$("layers").addEventListener("pointerdown",e=>{const row=e.target.closest(".layer[data-id]");if(!row||e.button!==0||e.target.closest("button"))return;
  layerDrag.s={id:+row.dataset.id,y:e.clientY,row,active:false,pid:e.pointerId}});
document.addEventListener("pointermove",e=>{const s=layerDrag.s;if(!s||e.pointerId!==s.pid)return;
  if(!s.active){if(Math.abs(e.clientY-s.y)<5)return;s.active=true;s.row.classList.add("dragging");document.body.classList.add("dragLayer")}
  const rows=[...$("layers").querySelectorAll(".layer[data-id]")];rows.forEach(r=>r.classList.remove("dropBefore","dropAfter"));
  let at=rows.length;for(let i=0;i<rows.length;i++){const b=rows[i].getBoundingClientRect();if(e.clientY<b.top+b.height/2){at=i;break}}
  s.at=at;if(at<rows.length)rows[at].classList.add("dropBefore");else rows[rows.length-1].classList.add("dropAfter");e.preventDefault()});
document.addEventListener("pointerup",e=>{const s=layerDrag.s;if(!s||e.pointerId!==s.pid)return;layerDrag.s=null;
  if(!s.active)return;document.body.classList.remove("dragLayer");
  const shown=D.layers.slice().reverse(),from=shown.findIndex(l=>l.id===s.id);let to=s.at;   // the list shows the top layer first
  if(from>=0&&to!=null){const [l]=shown.splice(from,1);if(to>from)to--;shown.splice(to,0,l);D.layers=shown.reverse()}
  layerDrag.justDropped=true;setTimeout(()=>{layerDrag.justDropped=false},0);renderLayers();changed()});
function duplicate(l){const c=Object.assign({},l,{strokes:l.strokes?l.strokes.map(s=>({...s,pts:s.pts.map(p=>p.slice())})):undefined,
    erase:l.erase?l.erase.map(s=>({...s,pts:s.pts.map(p=>p.slice())})):undefined,crop:l.crop?l.crop.slice():l.crop});
  delete c.id;c.name=l.name+" copy";c.cx+=3;c.cy+=3;const i=D.layers.indexOf(l);addLayer(c);D.layers.pop();D.layers.splice(i+1,0,c);renderLayers();changed()}
async function removeLayer(l){if(l.type==="draw"&&l.strokes.length&&!await ask(`“${l.name}” and all its strokes will be removed.`,{title:"Delete the drawing?",ok:"Delete",danger:true}))return;D.touched=true;
  D.layers.splice(D.layers.indexOf(l),1);if(D.sel===l.id)D.sel=D.layers.length?D.layers[D.layers.length-1].id:null;renderLayers();renderProps();changed()}

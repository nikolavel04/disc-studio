// Pointer input: select, move, resize, rotate, pan, pinch, draw.
"use strict";

// ------------------------------------------------ pointer: select, move, resize, rotate, pan, pinch, draw
const ptr=new Map();let last=null,stroke=null,op=null;
function toLocal(l,x,y){let dx=x-l.cx,dy=y-l.cy;const c=Math.cos(rad(l.rot)),s=Math.sin(rad(l.rot));let lx=dx*c+dy*s,ly=-dx*s+dy*c;if(l.mirror)lx=-lx;const sc=l.scale||1;return[lx/sc,ly/sc]}
function hitTest(e){const[x,y]=toMm(e),i=Math.floor((x+60)/DISC*MASK_N),j=Math.floor((y+60)/DISC*MASK_N);
  if(i<0||j<0||i>=MASK_N||j>=MASK_N)return null;
  for(let n=D.layers.length-1;n>=0;n--){const l=D.layers[n];if(l.visible&&layerMask(l)[j*MASK_N+i])return l.id}return null}
function pinchInfo(){const p=[...ptr.values()];const dx=p[1].x-p[0].x,dy=p[1].y-p[0].y;return{d:Math.hypot(dx,dy),a:Math.atan2(dy,dx),x:(p[0].x+p[1].x)/2,y:(p[0].y+p[1].y)/2}}
function scaleLayer(l,f){if(l.type==="image")l.w=Math.max(2,Math.min(400,l.w*f));else if(l.type==="text"){if(l.arc)l.arcR=Math.max(8,Math.min(58,l.arcR*f));else l.size=Math.max(.5,Math.min(60,l.size*f))}else l.scale=Math.max(.05,Math.min(10,l.scale*f))}
function sizeOf(l){return{w:l.w,size:l.size,arcR:l.arcR,scale:l.scale}}
function setSize(l,s,f){f=Math.max(.02,f);if(l.type==="image")l.w=Math.max(2,Math.min(400,s.w*f));else if(l.type==="text")l.size=Math.max(.5,Math.min(60,s.size*f));else l.scale=Math.max(.05,Math.min(10,s.scale*f))}
const wrap=a=>((a+540)%360)-180;
function manualRotate(l){if(l.radial){l.radial="";renderProps()}}
cv.addEventListener("pointerdown",e=>{cv.setPointerCapture(e.pointerId);ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(ptr.size===2){op=null;last=pinchInfo();if(stroke){stroke=null}return}
  if(e.button===2)return;
  if(D.tool==="tune"){tuneClick(e);return}
  if(D.tool==="draw"){let l=selLayer();if(!l||l.type!=="draw")l=newDrawLayer();if(!l.visible){l.visible=true;renderLayers()}
    const[x,y]=toMm(e);stroke={pen:D.pen,color:D.color,size:D.brush/(l.scale||1),pts:[toLocal(l,x,y)]};l.strokes.push(stroke);D.interacting=true;draw();return}
  if(D.tool==="erase"){let l=selLayer();const id=hitTest(e);if(id&&(!l||!l.visible)){select(id);l=selLayer()}
    if(!l||!l.visible){say("Select the layer to erase from first, or start on a layer.");return}
    const sp=eraseSpace(l),[x,y]=toMm(e);stroke={erase:true,size:D.eraser*sp.f,pts:[sp.to(x,y)]};(l.erase=l.erase||[]).push(stroke);D.interacting=true;draw();return}
  if(D.tool==="crop"){let l=selLayer();let h=l&&l.type==="image"?handleAt(e,l):null;
    if(!h){const id=hitTest(e),t=id&&D.layers.find(x=>x.id===id);if(t&&t.type==="image"){if(id!==D.sel)select(id);l=t;h=handleAt(e,l)||{kind:"move"}}}
    if(h&&(h.kind==="resize"||h.kind==="rotate")){const i=h.i,sides=h.kind==="resize"?{top:i===0,right:i===1,bottom:i===2,left:i===3}:{top:i<2,bottom:i>=2,left:i===0||i===3,right:i===1||i===2};
      op={kind:"crop",l,sides,start:{cx:l.cx,cy:l.cy,rot:l.rot,mirror:l.mirror,w:l.w,crop:(l.crop||[0,0,1,1]).slice()}};D.interacting=true;draw();return}
    if(h&&h.kind==="move"){op={kind:"move",l,p0:toMm(e),start:{cx:l.cx,cy:l.cy,rot:l.rot,size:sizeOf(l)}};D.interacting=true;draw();return}
    op={kind:"pan",sx:e.clientX,sy:e.clientY,px:V.px,py:V.py};D.interacting=true;return}
  if(nearArrow(e)){const b=cv.getBoundingClientRect(),o=toScreen(0,0);op={kind:"viewrot",a0:Math.atan2(e.clientY-b.top-o[1],e.clientX-b.left-o[0]),rot0:V.rot,o};D.interacting=true;return}
  let l=selLayer(),h=handleAt(e,l);
  if(!h){const id=hitTest(e);if(id){if(id!==D.sel)select(id);l=selLayer();h={kind:"move"}}
    else if(D.sel){D.sel=null;renderLayers();renderProps();l=null}}   // a click outside every layer deselects
  const p0=toMm(e);
  if(h&&l){op={kind:h.kind,l,p0,start:{cx:l.cx,cy:l.cy,rot:l.rot,size:sizeOf(l)}};
    if(h.kind==="resize"){const cs=corners(l),a=cs[h.i],b=cs[(h.i+1)%4],mx=(a[0]+b[0])/2-l.cx,my=(a[1]+b[1])/2-l.cy,n=Math.hypot(mx,my)||1;op.n=[mx/n,my/n];op.d0=n}
    if(h.kind==="rotate")manualRotate(l)}
  else op={kind:"pan",sx:e.clientX,sy:e.clientY,px:V.px,py:V.py};
  D.interacting=true;draw()});
cv.addEventListener("pointermove",e=>{
  if(!ptr.has(e.pointerId)){ // hover: show what a drag would do
    const hot=nearArrow(e);if(hot!==!!V.arrowHot){V.arrowHot=hot;draw()}
    if(hot){cv.style.cursor=ROTATE_CURSOR;brushCursor(null);return}
    if(D.tool==="tune"){cv.style.cursor="crosshair";return}
    if(D.tool==="draw"||D.tool==="erase"){cv.style.cursor="none";brushCursor(e);return}
    if(D.tool==="crop"){const l=selLayer(),h=l&&l.type==="image"?handleAt(e,l):null;
      cv.style.cursor=!h?"default":h.kind==="resize"?resizeCursor(h.angle):h.kind==="rotate"?(h.i%2?"nesw-resize":"nwse-resize"):"move";return}
    if(D.tool!=="move")return;const h=handleAt(e,selLayer());
    cv.style.cursor=!h?(hitTest(e)?"move":"grab"):h.kind==="rotate"?ROTATE_CURSOR:h.kind==="resize"?resizeCursor(h.angle):"move";return}
  const prev=ptr.get(e.pointerId);ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});
  const l=selLayer();
  if(D.tool==="draw"||D.tool==="erase")brushCursor(e);
  if(stroke&&l){const[x,y]=toMm(e),p=stroke.erase?eraseSpace(l).to(x,y):toLocal(l,x,y),q=stroke.pts[stroke.pts.length-1];if(Math.hypot(p[0]-q[0],p[1]-q[1])>=Math.max(.05,stroke.size/5)){stroke.pts.push(p);draw()}return}
  if(ptr.size===2&&last){const n=pinchInfo(),{ppm}=viewInfo();
    if(l){scaleLayer(l,n.d/last.d);l.rot=wrap(l.rot+(n.a-last.a)*180/Math.PI);manualRotate(l);
      if(!(l.type==="text"&&l.arc)){const c=Math.cos(rad(-V.rot)),s=Math.sin(rad(-V.rot)),dx=(n.x-last.x)/ppm,dy=(n.y-last.y)/ppm;l.cx+=dx*c-dy*s;l.cy+=dx*s+dy*c}}
    else{V.zoom=Math.max(.3,Math.min(12,V.zoom*n.d/last.d));V.rot=wrap(V.rot+(n.a-last.a)*180/Math.PI);viewUI()}
    last=n;draw();return}
  if(!op)return;
  if(op.kind==="viewrot"){const b=cv.getBoundingClientRect(),a=Math.atan2(e.clientY-b.top-op.o[1],e.clientX-b.left-op.o[0]);
    let v=op.rot0+(a-op.a0)*180/Math.PI;if(e.shiftKey)v=Math.round(v/15)*15;V.rot=wrap(v);viewUI();draw();return}
  const p=toMm(e);
  if(op.kind==="pan"){const{ppm}=viewInfo();V.px=op.px-(e.clientX-op.sx)/ppm;V.py=op.py-(e.clientY-op.sy)/ppm;draw();return}
  const L=op.l;
  if(op.kind==="crop"){cropTo(L,op,p,e.shiftKey);draw();return}
  if(op.kind==="move"){
    if(L.type==="text"&&L.arc){L.rot=wrap(op.start.rot+(Math.atan2(p[1]-L.cy,p[0]-L.cx)-Math.atan2(op.p0[1]-L.cy,op.p0[0]-L.cx))*180/Math.PI)}
    else{L.cx=op.start.cx+p[0]-op.p0[0];L.cy=op.start.cy+p[1]-op.p0[1]}}
  else if(op.kind==="resize"){const d1=(p[0]-L.cx)*op.n[0]+(p[1]-L.cy)*op.n[1];setSize(L,op.start.size,d1/op.d0)}
  else if(op.kind==="rotate"){let a=op.start.rot+(Math.atan2(p[1]-L.cy,p[0]-L.cx)-Math.atan2(op.p0[1]-L.cy,op.p0[0]-L.cx))*180/Math.PI;
    if(e.shiftKey)a=Math.round(a/15)*15;L.rot=wrap(a)}
  draw()});
const up=e=>{ptr.delete(e.pointerId);last=ptr.size===2?pinchInfo():null;
  if(!ptr.size){stroke=null;op=null;if(D.interacting){D.interacting=false;draw()}}};
cv.addEventListener("pointerup",up);cv.addEventListener("pointercancel",up);
cv.addEventListener("pointerleave",()=>{brushCursor(null);if(V.arrowHot){V.arrowHot=false;draw()}});
cv.addEventListener("dblclick",e=>{if(D.tool!=="move")return;const id=hitTest(e),l=id&&D.layers.find(x=>x.id===id);if(!l)return;
  if(l.type==="image"){select(l.id);setTool("crop")}else if(l.type==="text"){select(l.id);const t=document.querySelector("#props textarea");if(t){t.focus();t.select()}}
  else if(l.type==="draw"){select(l.id);setTool("draw")}});
cv.addEventListener("wheel",e=>{e.preventDefault();const l=selLayer();
  if(e.ctrlKey||e.metaKey||!l){setZoom(V.zoom*Math.pow(1.0015,-e.deltaY),e);return}
  if(e.altKey){V.rot=wrap(V.rot+((e.deltaY||e.deltaX)>0?3:-3));viewUI();draw();return}
  if(e.shiftKey){l.rot=wrap(l.rot+((e.deltaY||e.deltaX)>0?2:-2));manualRotate(l)}else scaleLayer(l,Math.pow(1.0015,-e.deltaY));draw()},{passive:false});
document.addEventListener("keydown",e=>{const t=e.target;if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.tagName==="SELECT"))return;const l=selLayer();if(!l)return;
  const st=e.shiftKey?2:0.5,mv={ArrowLeft:[-st,0],ArrowRight:[st,0],ArrowUp:[0,-st],ArrowDown:[0,st]}[e.key];
  if(mv){const c=Math.cos(rad(-V.rot)),s=Math.sin(rad(-V.rot));l.cx+=mv[0]*c-mv[1]*s;l.cy+=mv[0]*s+mv[1]*c;e.preventDefault();draw()}   // arrows follow the screen
  else if(e.key==="Delete")removeLayer(l);
});
window.addEventListener("resize",draw);
for(const id of["bg","orig","cBg","cShowConv"])$(id).oninput=draw;
for(const id of["rIn","rMax"])$(id).oninput=()=>{checkZone();draw()};

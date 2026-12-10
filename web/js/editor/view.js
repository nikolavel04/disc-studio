// The view (zoom, turn, pan), the selection box, crop, brush cursor, tool options, radial placement.
"use strict";

// ------------------------------------------------ view: zoom, turn and pan the disc on screen (the design does not change)
const V={zoom:1,rot:0,px:0,py:0};
const FIT=.94;   // at 100% the disc takes 94% of the shorter side of the work area
function viewInfo(){const b=cv.getBoundingClientRect();return{b,ppm:Math.min(b.width||640,b.height||640)*FIT/DISC*V.zoom}}   // css px per mm
// V.px, V.py: the pan, in mm along the screen (not the disc), so the view always turns around the disc's centre
function toMm(e){const{b,ppm}=viewInfo(),ux=(e.clientX-b.left-b.width/2)/ppm+V.px,uy=(e.clientY-b.top-b.height/2)/ppm+V.py,c=Math.cos(rad(-V.rot)),s=Math.sin(rad(-V.rot));
  return[ux*c-uy*s,ux*s+uy*c]}
function toScreen(x,y){const{b,ppm}=viewInfo(),c=Math.cos(rad(V.rot)),s=Math.sin(rad(V.rot));return[b.width/2+(x*c-y*s-V.px)*ppm,b.height/2+(x*s+y*c-V.py)*ppm]}
function setZoom(z,e){const before=e?toMm(e):null;V.zoom=Math.max(.3,Math.min(12,z));
  if(before){const after=toMm(e),c=Math.cos(rad(V.rot)),s=Math.sin(rad(V.rot)),dx=before[0]-after[0],dy=before[1]-after[1];V.px+=dx*c-dy*s;V.py+=dx*s+dy*c}viewUI();draw()}
function viewUI(){$("oZoom").textContent=Math.round(V.zoom*100)+"%";$("sViewRot").value=V.rot;$("oViewRot").textContent=Math.round(V.rot)+"°"}
$("bZoomIn").onclick=()=>setZoom(V.zoom*1.4);$("bZoomOut").onclick=()=>setZoom(V.zoom/1.4);
$("bViewL").onclick=()=>{V.rot=wrap(V.rot-15);viewUI();draw()};$("bViewR").onclick=()=>{V.rot=wrap(V.rot+15);viewUI();draw()};
$("sViewRot").oninput=()=>{V.rot=+$("sViewRot").value;viewUI();draw()};
$("bViewReset").onclick=()=>{V.zoom=1;V.rot=0;V.px=0;V.py=0;viewUI();draw()};

// the whole 120 mm disc as a picture of M px: colour, converted colour, or black and white
function discImage(M){const c0=discImage0(M);return D.tool==="tune"&&T.show&&D.output!=="colour"?applyTune(c0):c0}
function discImage0(M){
  const k=M/DISC,h=M/2,[c,g]=tmpCanvas(7,M);
  if(D.output==="colour"){g.save();ring(g,M,k,h);g.clip();
    if($("cShowConv").checked&&C.preview){g.drawImage(C.preview,0,0,M,M);const hy=hybridOverlay(Math.min(M,1400));if(hy)g.drawImage(hy,0,0,M,M)}
    else g.drawImage(composeColour(M),0,0);g.restore();return c}
  const showOrig=$("orig").checked,showGrey=!showOrig&&D.greyView&&D.view==="edit",r=compose(M,showOrig,showGrey),im=g.createImageData(M,M),p=im.data;
  for(let i=0,j=0;i<M*M;i++,j+=4){const v=r.out[i];if(!v)continue;
    if(showOrig&&r.src[i]>=0){p[j]=r.rgb[i*3];p[j+1]=r.rgb[i*3+1];p[j+2]=r.rgb[i*3+2]}
    else if(showGrey&&r.grey[i]>=0){const q=r.grey[i]/255;p[j]=18+q*187;p[j+1]=16+q*192;p[j+2]=24+q*194}
    else if(v===1){p[j]=18;p[j+1]=16;p[j+2]=24}else{p[j]=205;p[j+1]=208;p[j+2]=218}p[j+3]=255}
  g.putImageData(im,0,0);return c;
}
function drawNow(){
  const r=cv.getBoundingClientRect(),W=r.width||640,H=r.height||640,dpr=window.devicePixelRatio||1,dp=Math.min(dpr,2400/Math.max(W,H));
  const NW=Math.round(W*dp),NH=Math.round(H*dp);if(cv.width!==NW||cv.height!==NH){cv.width=NW;cv.height=NH}
  const ppm=Math.min(W,H)*FIT/DISC*V.zoom,px=1/(ppm*dp);       // px = one device pixel in mm
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,NW,NH);
  ctx.setTransform(dp,0,0,dp,0,0);ctx.translate(W/2-V.px*ppm,H/2-V.py*ppm);ctx.rotate(rad(V.rot));ctx.scale(ppm,ppm);
  // the disc: data area and rim (the picture goes on top), then a clear hub with a real hole
  const photoOnly=D.tool==="tune"&&!T.show;   // fine-tuning: only the photo, so its edges are easy to see
  const gr=ctx.createRadialGradient(0,0,22,0,0,60);gr.addColorStop(0,"#4a5059");gr.addColorStop(.6,"#565c66");gr.addColorStop(1,"#3b4048");
  if(!photoOnly){ctx.fillStyle=gr;ctx.beginPath();ctx.arc(0,0,60,0,2*Math.PI);ctx.arc(0,0,22,0,2*Math.PI,true);ctx.fill();
  const M=Math.round(Math.min(D.interacting?Math.max(NW,NH):2048,Math.min(W,H)*FIT*dp*V.zoom));
  ctx.imageSmoothingEnabled=true;
  ctx.save();ctx.beginPath();ctx.arc(0,0,60,0,2*Math.PI);ctx.arc(0,0,22,0,2*Math.PI,true);ctx.clip();ctx.drawImage(discImage(Math.max(64,M)),-60,-60,120,120);ctx.restore()}
  for(const rl of D.layers)if(rl.visible&&rl.ref&&rl.type==="image"){const G=imgGeom(rl);ctx.save();ctx.globalAlpha=photoOnly?1:rl.refA==null?.85:rl.refA;
    ctx.translate(rl.cx,rl.cy);ctx.rotate(rad(rl.rot));if(rl.mirror)ctx.scale(-1,1);ctx.drawImage(rl.img,G.sx,G.sy,G.sw,G.sh,-G.W/2,-G.H/2,G.W,G.H);ctx.restore()}
  if(!photoOnly){
  ctx.fillStyle="rgba(205,212,225,.10)";ctx.beginPath();ctx.arc(0,0,22,0,2*Math.PI);ctx.arc(0,0,7.5,0,2*Math.PI,true);ctx.fill();   // clear plastic
  ctx.fillStyle="rgba(205,212,225,.10)";ctx.beginPath();ctx.arc(0,0,17,0,2*Math.PI);ctx.arc(0,0,11,0,2*Math.PI,true);ctx.fill();    // stacking ring
  ctx.strokeStyle="rgba(220,225,235,.35)";ctx.lineWidth=1.2*px;
  for(const rr of[60,22,17,11,7.5]){ctx.beginPath();ctx.arc(0,0,rr,0,2*Math.PI);ctx.stroke()}
  const m=measured();
  if(m){ctx.strokeStyle="rgba(111,211,155,.85)";ctx.lineWidth=2.2*px;ctx.setLineDash([]);for(const rr of m){ctx.beginPath();ctx.arc(0,0,rr,0,2*Math.PI);ctx.stroke()}}
  ctx.strokeStyle="rgba(180,140,255,.9)";ctx.lineWidth=1.8*px;ctx.setLineDash([9*px,7*px]);
  for(const rr of[+$("rIn").value,+$("rMax").value]){ctx.beginPath();ctx.arc(0,0,rr,0,2*Math.PI);ctx.stroke()}ctx.setLineDash([])}
  // 12 o'clock of the disc; grab it to turn the whole view
  const big=V.arrowHot?1.25:1,u=Math.min(1,10*px)*big;   // about 1.4 mm, never more than ~14 screen px
  ctx.fillStyle=V.arrowHot?"#d4b8ff":"rgba(180,140,255,.85)";
  ctx.beginPath();ctx.moveTo(0,-61.2);ctx.lineTo(-1.4*u/ Math.max(u,1e-9)*Math.min(1.4,14*px*big),-61.2-2.4*Math.min(1,10*px*big/1.4));ctx.lineTo(1.4*u/Math.max(u,1e-9)*Math.min(1.4,14*px*big),-61.2-2.4*Math.min(1,10*px*big/1.4));ctx.closePath();ctx.fill();
  if(D.tool==="tune")tuneMarks(ctx,px);
  if(window.__filesRing)window.__filesRing(ctx,px);
  if(D.bounds&&D.view==="edit")for(const bl of D.layers)if(bl.visible&&bl.type==="image"&&!bl.ref){const G=imgGeom(bl);ctx.save();
    ctx.translate(bl.cx,bl.cy);ctx.rotate(rad(bl.rot));if(bl.mirror)ctx.scale(-1,1);
    ctx.lineWidth=1.3*px;ctx.strokeStyle="rgba(0,0,0,.7)";ctx.strokeRect(-G.W/2,-G.H/2,G.W,G.H);
    ctx.setLineDash([5*px,4*px]);ctx.strokeStyle="#ffd27a";ctx.strokeRect(-G.W/2,-G.H/2,G.W,G.H);ctx.setLineDash([]);
    const m=Math.min(4,G.W/4,G.H/4);ctx.strokeStyle="#ffd27a";ctx.lineWidth=1.8*px;   // corner marks to cut along
    for(const[sx,sy]of[[-1,-1],[1,-1],[1,1],[-1,1]]){const x=sx*G.W/2,y=sy*G.H/2;ctx.beginPath();ctx.moveTo(x-sx*m,y);ctx.lineTo(x,y);ctx.lineTo(x,y-sy*m);ctx.stroke()}
    if(bl.mirror)ctx.scale(-1,1);   // the size on a dark tag, the same size on screen at any zoom
    const t=`${G.W.toFixed(1)} × ${G.H.toFixed(1)} mm`,fs=13*px*dp;ctx.font=`600 ${fs}px sans-serif`;const tw=ctx.measureText(t).width,ph=fs*1.5,pw=tw+fs*.9,x0=-G.W/2,y0=-G.H/2-ph-3*px;
    ctx.fillStyle="rgba(20,18,26,.88)";ctx.beginPath();ctx.roundRect?ctx.roundRect(x0,y0,pw,ph,ph/2):ctx.rect(x0,y0,pw,ph);ctx.fill();ctx.strokeStyle="rgba(255,210,122,.6)";ctx.lineWidth=1*px;ctx.stroke();
    ctx.fillStyle="#ffd27a";ctx.textAlign="left";ctx.textBaseline="middle";ctx.fillText(t,x0+fs*.45,y0+ph/2);ctx.restore()}
  if(D.tool!=="tune"&&typeof geoGaps==="function")for(const[x,y]of geoGaps()){ctx.save();ctx.beginPath();ctx.arc(0,0,y,0,2*Math.PI);ctx.arc(0,0,x,0,2*Math.PI,true);
    ctx.fillStyle=bridging()?"rgba(230,180,60,.22)":"rgba(230,60,80,.35)";ctx.fill();ctx.strokeStyle="rgba(255,110,130,.9)";ctx.lineWidth=1*px;ctx.setLineDash([3*px,3*px]);
    for(const r of[x,y]){ctx.beginPath();ctx.arc(0,0,r,0,2*Math.PI);ctx.stroke()}ctx.restore()}
  const l=selLayer();
  if(l&&l.visible&&D.tool==="crop"&&l.type==="image"){const G=imgGeom(l);   // the whole picture, faint, so you see what is cut away
    ctx.save();ctx.translate(l.cx,l.cy);ctx.rotate(rad(l.rot));if(l.mirror)ctx.scale(-1,1);const x0=-G.W/2-G.sx*G.k,y0=-G.H/2-G.sy*G.k;
    ctx.globalAlpha=.32;ctx.drawImage(l.img,x0,y0,G.iw*G.k,G.ih*G.k);ctx.globalAlpha=1;ctx.strokeStyle="rgba(255,255,255,.55)";ctx.lineWidth=1.2*px;
    ctx.setLineDash([5*px,5*px]);ctx.strokeRect(x0,y0,G.iw*G.k,G.ih*G.k);ctx.setLineDash([]);ctx.restore()}
  if(l&&l.visible&&(D.tool==="move"||(D.tool==="crop"&&l.type==="image")))selection(l,px);
  ctx.setTransform(1,0,0,1,0,0);
  if(!D.layers.length){ctx.fillStyle="#9b9b9b";ctx.font=`${Math.round(14*dp)}px system-ui`;ctx.textAlign="left";ctx.fillText("Add an image, text or a drawing (left toolbar, Layer menu or right click)",12*dp,NH-12*dp)}
}
const ARROW=[0,-63.4];   // where the 12 o'clock arrow is, in mm
function nearArrow(e){const b=cv.getBoundingClientRect(),s=toScreen(ARROW[0],ARROW[1]);return Math.hypot(e.clientX-b.left-s[0],e.clientY-b.top-s[1])<16}

// ------------------------------------------------ selection box with handles
// The box turns with the layer. Edges resize (the centre stays), corners rotate (Shift: 15° steps).
const measure=document.createElement("canvas").getContext("2d");
function localBox(l){ // the layer's box in mm, in its own turned frame, around (cx, cy)
  if(l.type==="image"){const G=imgGeom(l);return[-G.W/2,-G.H/2,G.W/2,G.H/2]}
  if(l.type==="text"){if(l.arc)return null;measure.font=fontOf(l,10);if("letterSpacing"in measure)measure.letterSpacing=(l.spacing*10)+"px";
    const lines=l.text.split("\n");let w=0;for(const t of lines)w=Math.max(w,measure.measureText(t).width/10);const h=lines.length*l.size*1.18;
    return[-w/2-.3,-h/2,w/2+.3,h/2]}
  if(l.type==="draw"){if(!l.strokes.length)return null;let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
    for(const s of l.strokes)for(const q of s.pts){x0=Math.min(x0,q[0]-s.size/2);y0=Math.min(y0,q[1]-s.size/2);x1=Math.max(x1,q[0]+s.size/2);y1=Math.max(y1,q[1]+s.size/2)}
    const sc=l.scale;return[x0*sc,y0*sc,x1*sc,y1*sc]}
  return null}
function toDisc(l,x,y){const X=l.mirror?-x:x,c=Math.cos(rad(l.rot)),s=Math.sin(rad(l.rot));return[l.cx+X*c-y*s,l.cy+X*s+y*c]}
function corners(l){const b=localBox(l);if(!b)return null;return[[b[0],b[1]],[b[2],b[1]],[b[2],b[3]],[b[0],b[3]]].map(q=>toDisc(l,q[0],q[1]))}
function selection(l,px){
  const cs=corners(l);ctx.strokeStyle="rgba(242,195,107,.95)";ctx.lineWidth=1.6*px;ctx.setLineDash([8*px,6*px]);
  if(!cs){const mk=layerMask(l);let x0=MASK_N,y0=MASK_N,x1=-1,y1=-1;    // curved text: a box around what it covers
    for(let y=0;y<MASK_N;y++)for(let x=0;x<MASK_N;x++)if(mk[y*MASK_N+x]){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
    if(x1>=0){const s=DISC/MASK_N;ctx.strokeRect(x0*s-60,y0*s-60,(x1-x0+1)*s,(y1-y0+1)*s)}ctx.setLineDash([]);return}
  ctx.beginPath();cs.forEach((q,i)=>i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]));ctx.closePath();ctx.stroke();ctx.setLineDash([]);
  ctx.fillStyle="#f2c36b";ctx.strokeStyle="#141118";ctx.lineWidth=1.2*px;
  for(const q of cs){ctx.beginPath();ctx.arc(q[0],q[1],5*px,0,2*Math.PI);ctx.fill();ctx.stroke()}
  for(let i=0;i<4;i++){const a=cs[i],b=cs[(i+1)%4],mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;ctx.beginPath();ctx.rect(mx-3.5*px,my-3.5*px,7*px,7*px);ctx.fill();ctx.stroke()}
}
const ROTATE_CURSOR='url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2724%27 height=%2724%27%3E%3Cpath d=%27M19 12a7 7 0 1 1-2.05-4.95%27 fill=%27none%27 stroke=%27white%27 stroke-width=%274%27/%3E%3Cpath d=%27M19 12a7 7 0 1 1-2.05-4.95%27 fill=%27none%27 stroke=%27black%27 stroke-width=%272%27/%3E%3Cpath d=%27M20 3v6h-6z%27 fill=%27black%27 stroke=%27white%27/%3E%3C/svg%3E") 12 12, crosshair';
function handleAt(e,l){ // which part of the selected layer's box is under the pointer (screen px)
  const cs=l&&l.visible?corners(l):null;if(!cs)return null;const b=cv.getBoundingClientRect(),P=[e.clientX-b.left,e.clientY-b.top],S=cs.map(q=>toScreen(q[0],q[1]));
  for(let i=0;i<4;i++)if(Math.hypot(P[0]-S[i][0],P[1]-S[i][1])<13)return{kind:"rotate",i};
  for(let i=0;i<4;i++){const a=S[i],c=S[(i+1)%4],dx=c[0]-a[0],dy=c[1]-a[1],L2=dx*dx+dy*dy||1,t=Math.max(0,Math.min(1,((P[0]-a[0])*dx+(P[1]-a[1])*dy)/L2));
    if(Math.hypot(P[0]-a[0]-t*dx,P[1]-a[1]-t*dy)<7)return{kind:"resize",i,angle:Math.atan2(dx,-dy)*180/Math.PI}}
  let inside=false;for(let i=0,j=3;i<4;j=i++){const a=S[i],c=S[j];if((a[1]>P[1])!==(c[1]>P[1])&&P[0]<(c[0]-a[0])*(P[1]-a[1])/(c[1]-a[1])+a[0])inside=!inside}
  return inside?{kind:"move"}:null}
function resizeCursor(angle){const a=((angle%180)+180)%180;return a<22.5||a>=157.5?"ew-resize":a<67.5?"nwse-resize":a<112.5?"ns-resize":"nesw-resize"}

// ------------------------------------------------ crop: edges and corners cut the picture; the other side stays where it is
function cropTo(L,op,p,keepRatio){
  const s=op.start,c0=s.crop,iw=L.img.naturalWidth,ih=L.img.naturalHeight,k=s.w/((c0[2]-c0[0])*iw),W0=s.w,H0=(c0[3]-c0[1])*ih*k;
  const f={cx:s.cx,cy:s.cy,rot:s.rot,mirror:s.mirror},[lx,ly]=toLocal(f,p[0],p[1]),m=1;   // at least 1 mm stays
  let l_=-W0/2,r_=W0/2,t_=-H0/2,b_=H0/2;
  if(op.sides.left)l_=Math.min(lx,r_-m);if(op.sides.right)r_=Math.max(lx,l_+m);
  if(op.sides.top)t_=Math.min(ly,b_-m);if(op.sides.bottom)b_=Math.max(ly,t_+m);
  let x0=c0[0]+(l_+W0/2)/k/iw,x1=c0[2]+(r_-W0/2)/k/iw,y0=c0[1]+(t_+H0/2)/k/ih,y1=c0[3]+(b_-H0/2)/k/ih;
  x0=Math.max(0,Math.min(x0,x1-m/k/iw));x1=Math.min(1,Math.max(x1,x0+m/k/iw));y0=Math.max(0,Math.min(y0,y1-m/k/ih));y1=Math.min(1,Math.max(y1,y0+m/k/ih));
  l_=-W0/2+(x0-c0[0])*iw*k;r_=W0/2+(x1-c0[2])*iw*k;t_=-H0/2+(y0-c0[1])*ih*k;b_=H0/2+(y1-c0[3])*ih*k;
  L.crop=[x0,y0,x1,y1];L.w=r_-l_;const d=toDisc(f,(l_+r_)/2,(t_+b_)/2);L.cx=d[0];L.cy=d[1]}
function resetCrop(l){if(!l||l.type!=="image"||!l.crop)return;const G=imgGeom(l),f={cx:l.cx,cy:l.cy,rot:l.rot,mirror:l.mirror};
  const lx=-G.W/2-G.sx*G.k+G.iw*G.k/2,ly=-G.H/2-G.sy*G.k+G.ih*G.k/2,d=toDisc(f,lx,ly);l.cx=d[0];l.cy=d[1];l.w=G.iw*G.k;l.crop=null;draw();renderProps()}

// ------------------------------------------------ brush cursor: a circle as big as the brush, on its own layer
function brushCursor(e){const o=$("ov"),r=o.getBoundingClientRect(),dpr=window.devicePixelRatio||1;
  if(o.width!==Math.round(r.width*dpr)||o.height!==Math.round(r.height*dpr)){o.width=Math.round(r.width*dpr);o.height=Math.round(r.height*dpr)}
  const g=o.getContext("2d");g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,o.width,o.height);
  if(!e||(D.tool!=="draw"&&D.tool!=="erase"))return;const{ppm}=viewInfo(),size=D.tool==="draw"?D.brush:D.eraser,rad_=Math.max(1.5,size*ppm/2);
  const x=(e.clientX-r.left)*dpr,y=(e.clientY-r.top)*dpr;g.lineWidth=1.5*dpr;
  g.beginPath();g.arc(x,y,rad_*dpr,0,2*Math.PI);g.strokeStyle="rgba(0,0,0,.75)";g.stroke();
  g.beginPath();g.arc(x,y,rad_*dpr-1.4*dpr,0,2*Math.PI);g.strokeStyle="rgba(255,255,255,.95)";g.lineWidth=1.2*dpr;g.stroke();
  if(D.tool==="erase"){g.beginPath();g.moveTo(x-3*dpr,y);g.lineTo(x+3*dpr,y);g.stroke()}else{g.beginPath();g.arc(x,y,1.2*dpr,0,2*Math.PI);g.fillStyle="#fff";g.fill()}}

// ------------------------------------------------ options of the active tool, in the option bar
function toolOptions(){const box=$("toolOpts"),t=D.tool;box.innerHTML="";box.style.display=t==="move"?"none":"";if(t==="tune"){tuneBar(box);return}
  const lab=txt=>{const s=document.createElement("span");s.className="optl";s.textContent=txt;box.appendChild(s)};
  const range=(key,min,max,step)=>{const r=document.createElement("input");r.type="range";r.min=min;r.max=max;r.step=step;r.value=D[key];r.style.width="120px";
    const o=document.createElement("output");o.className="file";o.style.minWidth="50px";o.textContent=(+D[key]).toFixed(1)+" mm";
    r.oninput=()=>{D[key]=+r.value;o.textContent=(+r.value).toFixed(1)+" mm"};box.append(r,o)};
  const btn=(txt,fn,dis)=>{const b=document.createElement("button");b.className="sec";b.textContent=txt;b.disabled=!!dis;b.style.margin="0";b.onclick=fn;box.appendChild(b)};
  if(t==="draw"){lab("Brush");range("brush",.2,12,.1);
    if(D.output==="colour"){lab("Colour");const c=document.createElement("input");c.type="color";c.value=D.color;c.oninput=()=>{D.color=c.value};box.appendChild(c)}
    else{lab("Ink");const s=document.createElement("select");for(const[v,n]of[["dark","dark"],["light","light"]]){const op_=document.createElement("option");op_.value=v;op_.textContent=n;s.appendChild(op_)}s.value=D.pen;s.onchange=()=>{D.pen=s.value};box.appendChild(s)}}
  if(t==="erase"){const l=selLayer();lab("Eraser");range("eraser",.3,20,.1);lab(l?"erases from “"+l.name.slice(0,24)+"”":"click a layer to erase from it");
    btn("Restore erased parts",()=>{if(l){l.erase=[];draw();toolOptions()}},!l||!(l.erase&&l.erase.length))}
  if(t==="crop"){const l=selLayer(),ok=l&&l.type==="image";lab(ok?"Drag the edges or corners of the picture":"Select a picture to crop it");
    btn("Reset crop",()=>{resetCrop(l);toolOptions()},!ok||!l.crop);btn("Done",()=>setTool("move"))}}

// ------------------------------------------------ radial placement: the top of a layer faces the centre (or away)
function radialize(l){const d=Math.hypot(l.cx,l.cy);if(d<.01||(l.type==="text"&&l.arc))return;
  l.rot=wrap(Math.atan2(-l.cx,l.cy)*180/Math.PI+(l.radial==="out"?180:0))}

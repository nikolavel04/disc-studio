// Drawing the design: compositing, dithering, the canvas.
"use strict";

// ------------------------------------------------ rendering
// Black and white: each layer is drawn on its own canvas, then classified per pixel: 0 = nothing, 1 = dark,
// 2 = light. Layers stack bottom to top; outside the drawing zone nothing is drawn (random data stays there).
// Colour: the layers are simply painted in their own colours; disc-probe maps that picture to textures.
const pool=[];
function tmpCanvas(i,N){let c=pool[i];if(!c){c=document.createElement("canvas");pool[i]=c}if(c.width!==N){c.width=c.height=N}
  const g=c.getContext("2d",{willReadFrequently:true});g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation="source-over";g.filter="none";g.clearRect(0,0,N,N);return[c,g]}
function place(g,l,k,h){g.translate(h+l.cx*k,h+l.cy*k);g.rotate(rad(l.rot));if(l.mirror)g.scale(-1,1)}
function fontOf(l,k){return`${l.italic?"italic ":""}${l.bold?"bold ":""}${Math.max(1,l.size*k)}px ${l.custom?JSON.stringify(l.custom)+", ":""}${l.font}`}
// An image may be cropped: crop = [x0, y0, x1, y1] as fractions of the picture. w is the width in mm of what is left.
function imgGeom(l){const iw=l.img.naturalWidth,ih=l.img.naturalHeight,c=l.crop||[0,0,1,1],sx=c[0]*iw,sy=c[1]*ih,sw=Math.max(1,(c[2]-c[0])*iw),sh=Math.max(1,(c[3]-c[1])*ih),k=l.w/sw;
  return{iw,ih,sx,sy,sw,sh,k,W:l.w,H:sh*k}}   // k = mm per picture pixel
// Erasing is kept on the layer, in the layer's own space, so it follows moving, turning, resizing and cropping:
// images in picture pixels, text in tenths of its size, drawings in their own millimetres.
function eraseSpace(l){
  if(l.type==="image"){const G=imgGeom(l);return{f:1/G.k,to:(x,y)=>{const q=toLocal(l,x,y);return[(q[0]+G.W/2)/G.k+G.sx,(q[1]+G.H/2)/G.k+G.sy]}}}
  if(l.type==="text"){const u=l.size/10;return{f:1/u,to:(x,y)=>{const q=toLocal(l,x,y);return[q[0]/u,q[1]/u]}}}
  return{f:1/(l.scale||1),to:(x,y)=>toLocal(l,x,y)}}
// a frame around a picture, burned with it: a guide for cutting the picture out of the disc
function paintFrame(g,l,k,h,col){const G=imgGeom(l),w=(l.frameW||.5),W=G.W,H=G.H;g.save();place(g,l,k,h);g.scale(k,k);
  g.strokeStyle=col;g.lineWidth=w;g.lineCap="square";g.lineJoin="miter";
  if(l.frame==="corners"){const m=Math.min(6,W/3,H/3);g.beginPath();
    for(const[sx,sy]of[[-1,-1],[1,-1],[1,1],[-1,1]]){const x=sx*(W/2+w/2),y=sy*(H/2+w/2);g.moveTo(x-sx*m,y);g.lineTo(x,y);g.lineTo(x,y-sy*m)}g.stroke()}
  else g.strokeRect(-W/2-w/2,-H/2-w/2,W+w,H+w);   // just outside the picture, so none of it is covered
  g.restore()}
function paintErase(g,l,k){ // called inside the layer's own frame
  if(!l.erase||!l.erase.length)return;g.save();g.globalCompositeOperation="destination-out";g.filter="none";g.globalAlpha=1;
  if(l.type==="image"){const G=imgGeom(l);g.translate(-G.W/2*k,-G.H/2*k);g.scale(G.k*k,G.k*k);g.translate(-G.sx,-G.sy)}
  else if(l.type==="text"){const u=l.size/10;g.scale(u*k,u*k)}else g.scale(k,k);
  g.lineCap="round";g.lineJoin="round";g.strokeStyle=g.fillStyle="#000";
  for(const s of l.erase){g.lineWidth=s.size;g.beginPath();
    if(s.pts.length===1){g.arc(s.pts[0][0],s.pts[0][1],s.size/2,0,2*Math.PI);g.fill()}
    else{g.moveTo(s.pts[0][0],s.pts[0][1]);for(const q of s.pts.slice(1))g.lineTo(q[0],q[1]);g.stroke()}}
  g.restore()}
function paintLayer(g,l,k,h,colour){
  g.save();
  if(l.type==="image"){place(g,l,k,h);const G=imgGeom(l);g.imageSmoothingQuality="high";
    if(colour)g.filter=`brightness(${1+l.bri/100}) contrast(${1+l.con/100}) invert(${l.inv?1:0})`;
    g.drawImage(l.img,G.sx,G.sy,G.sw,G.sh,-G.W/2*k,-G.H/2*k,G.W*k,G.H*k)}
  else if(l.type==="text"){g.fillStyle=colour?(l.color||"#000"):"#000";g.font=fontOf(l,k);g.textAlign="center";g.textBaseline="middle";
    if("letterSpacing"in g)g.letterSpacing=(l.spacing*k)+"px";
    if(l.arc){g.translate(h+l.cx*k,h+l.cy*k);g.rotate(rad(l.rot));if(l.mirror)g.scale(-1,1);
      const txt=l.text.replace(/\s*\n\s*/g," "),R=l.arcR*k,sp=l.spacing*k;if("letterSpacing"in g)g.letterSpacing="0px";
      const ws=[...txt].map(ch=>g.measureText(ch).width),W=ws.reduce((a,b)=>a+b,0)+sp*Math.max(0,ws.length-1);let pos=0;
      [...txt].forEach((ch,i)=>{const mid=(pos+ws[i]/2)/R;g.save();
        if(l.flip){g.rotate(W/(2*R)-mid);g.translate(0,R)}else{g.rotate(mid-W/(2*R));g.translate(0,-R)}
        g.fillText(ch,0,0);g.restore();pos+=ws[i]+sp})}
    else{place(g,l,k,h);const lines=l.text.split("\n"),lh=l.size*1.18*k;lines.forEach((t,i)=>g.fillText(t,0,(i-(lines.length-1)/2)*lh))}}
  else if(l.type==="draw"){place(g,l,k,h);g.scale(l.scale,l.scale);g.lineCap="round";g.lineJoin="round";
    for(const s of l.strokes){g.globalCompositeOperation=s.pen==="erase"?"destination-out":"source-over";
      const c=s.pen==="light"?"#fff":colour?(s.color||l.color||"#000"):"#000";g.strokeStyle=c;g.fillStyle=c;g.lineWidth=s.size*k;
      if(s.pts.length===1){g.beginPath();g.arc(s.pts[0][0]*k,s.pts[0][1]*k,s.size*k/2,0,7);g.fill()}
      else{g.beginPath();g.moveTo(s.pts[0][0]*k,s.pts[0][1]*k);for(const p of s.pts.slice(1))g.lineTo(p[0]*k,p[1]*k);g.stroke()}}}
  paintErase(g,l,k);
  g.restore();
}
// ---- black and white from grey: threshold, error diffusion, ordered and screens
// error diffusion kernels: [dx, dy, weight] (weights are divided by the sum), run in serpentine order
const KERNELS={dith:[[1,0,7],[-1,1,3],[0,1,5],[1,1,1]],
  atk:[[1,0,1],[2,0,1],[-1,1,1],[0,1,1],[1,1,1],[0,2,1],[0,0,2]],            // Atkinson: 6/8 of the error, crisp and contrasty
  jjn:[[1,0,7],[2,0,5],[-2,1,3],[-1,1,5],[0,1,7],[1,1,5],[2,1,3],[-2,2,1],[-1,2,3],[0,2,5],[1,2,3],[2,2,1]],
  stucki:[[1,0,8],[2,0,4],[-2,1,2],[-1,1,4],[0,1,8],[1,1,4],[2,1,2],[-2,2,1],[-1,2,2],[0,2,4],[1,2,2],[2,2,1]],
  sierra:[[1,0,5],[2,0,3],[-2,1,2],[-1,1,4],[0,1,5],[1,1,4],[2,1,2],[-1,2,2],[0,2,3],[1,2,2]],
  burkes:[[1,0,8],[2,0,4],[-2,1,2],[-1,1,4],[0,1,8],[1,1,4],[2,1,2]]};
const DITHER_MODES=[["thr","Threshold"],["dith","Floyd–Steinberg"],["atk","Atkinson"],["jjn","Jarvis–Judice–Ninke"],["stucki","Stucki"],["sierra","Sierra"],["burkes","Burkes"],
  ["bayer","Ordered (Bayer 8×8)"],["noise","Random noise"],["half","Halftone dots"],["lines","Line screen"],["rings","Ring screen"],["spiral","Spiral screen"]];
const SCREENS={half:1,lines:1,rings:1,spiral:1};
const BAYER=(()=>{const m=[[0]];let a=m;for(let s=1;s<8;s*=2){const b=[];for(let y=0;y<2*s;y++){b.push([]);for(let x=0;x<2*s;x++){const q=a[y%s][x%s];
  b[y].push(4*q+[[0,2],[3,1]][Math.floor(y/s)][Math.floor(x/s)])}}a=b}return a})();
function dither(l,gray,foot,cls,N){
  const thr=l.thr,mode=l.mode||"thr";
  const K=KERNELS[mode];
  if(K){let sum=0;const ks=K.filter(q=>q[0]||q[1]);if(mode==="atk")sum=8;else for(const q of ks)sum+=q[2];
    for(let y=0;y<N;y++){const rev=y&1;for(let xx=0;xx<N;xx++){const x=rev?N-1-xx:xx,i=y*N+x;if(!foot[i])continue;   // only inside the picture
        const old=gray[i],nv=old<thr?0:255;cls[i]=nv?2:1;const e=(old-nv)/sum;
        for(const[dx0,dy,w]of ks){const dx=rev?-dx0:dx0,X=x+dx,Y=y+dy;if(X<0||X>=N||Y>=N)continue;const j=Y*N+X;if(foot[j])gray[j]+=e*w}}}
    return}
  const o=thr-128;
  if(mode==="bayer"){for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=y*N+x;if(foot[i])cls[i]=gray[i]<(BAYER[y&7][x&7]+.5)*4+o?1:2}return}
  if(mode==="noise"){let s=1234567;for(let i=0;i<gray.length;i++){s=(s*1103515245+12345)>>>0;if(foot[i])cls[i]=gray[i]<(s>>>8)/65536*255+o?1:2}return}
  if(SCREENS[mode]){   // screens are measured in millimetres on the disc, so they come out the same at every resolution
    const k=N/DISC,h=N/2,cell=Math.max(.15,l.cell||1.2),an=rad(l.angle==null?45:l.angle),ca=Math.cos(an),sa=Math.sin(an),T=2*Math.PI;
    for(let y=0;y<N;y++){const my=(y+.5-h)/k;for(let x=0;x<N;x++){const i=y*N+x;if(!foot[i])continue;const mx=(x+.5-h)/k;let f;
      if(mode==="half"){const u=(mx*ca+my*sa)/cell,v=(-mx*sa+my*ca)/cell;f=.5+.25*(Math.cos(T*u)+Math.cos(T*v))}
      else if(mode==="lines"){const u=(mx*ca+my*sa)/cell;f=.5+.5*Math.cos(T*u)}
      else if(mode==="rings"){f=.5+.5*Math.cos(T*Math.hypot(mx,my)/cell)}
      else{const r=Math.hypot(mx,my),t=Math.atan2(my,mx);f=.5+.5*Math.cos(T*(r/cell+t/T))}
      cls[i]=gray[i]<f*255+o?1:2}}return}
  for(let i=0;i<gray.length;i++)if(foot[i])cls[i]=gray[i]<thr?1:2}
function classify(l,d,n,N,grey){
  const cls=new Uint8Array(n);
  if(l.type==="image"){
    const gray=new Float32Array(n),foot=new Uint8Array(n),con=1+l.con/100,bri=l.bri*1.28;
    for(let i=0,j=0;i<n;i++,j+=4){if(d[j+3]<128)continue;foot[i]=1;let v=.299*d[j]+.587*d[j+1]+.114*d[j+2]+bri;v=(v-128)*con+128;if(l.inv)v=255-v;gray[i]=v}
    if(grey){grey.set(gray);grey.foot=foot}       // the grey picture itself, for the plain grey view
    dither(l,gray,foot,cls,N);
    if(l.clear)for(let i=0;i<n;i++)if(cls[i]===2)cls[i]=0;
  }else if(l.type==="text"){const ink=l.ink==="light"?2:1;for(let i=0,j=3;i<n;i++,j+=4)if(d[j]>=128)cls[i]=ink}
  else{for(let i=0,j=0;i<n;i++,j+=4)if(d[j+3]>=128)cls[i]=d[j]<128?1:2}
  return cls;
}
// black and white: {out: Uint8Array (0 outside the zone, 1 dark, 2 light), rgb: original colours or null}
function compose(N,wantRgb,wantGrey){
  const n=N*N,k=N/DISC,h=N/2,out=new Uint8Array(n).fill($("bg").value==="dark"?1:2);
  const rgb=wantRgb?new Uint8ClampedArray(n*3):null,src=wantRgb?new Int16Array(n).fill(-1):null,datas=[];
  const grey=wantGrey?new Int16Array(n).fill(-1):null,lg=wantGrey?new Float32Array(n):null;
  D.layers.forEach((l,li)=>{if(!l.visible||l.ref)return;const[c,g]=tmpCanvas(0,N);paintLayer(g,l,k,h,false);const d=g.getImageData(0,0,N,N).data,
    isImg=l.type==="image",cls=classify(l,d,n,N,wantGrey&&isImg?lg:null);
    if(wantRgb&&isImg)datas[li]=d;
    for(let i=0;i<n;i++)if(cls[i]){out[i]=cls[i];if(src)src[i]=(wantRgb&&isImg)?li:-1;if(grey)grey[i]=isImg?Math.max(0,Math.min(255,Math.round(lg[i]))):-1}
    if(isImg&&l.frame){g.clearRect(0,0,N,N);paintFrame(g,l,k,h,"#000");const fd=g.getImageData(0,0,N,N).data;   // its frame, burned dark
      for(let i=0,j=3;i<n;i++,j+=4)if(fd[j]>=128){out[i]=1;if(src)src[i]=-1;if(grey)grey[i]=-1}}});
  const a=+$("rIn").value*k,b=+$("rMax").value*k,a2=a*a,b2=b*b;
  for(let y=0;y<N;y++){const dy=y+.5-h;for(let x=0;x<N;x++){const dx=x+.5-h,r=dx*dx+dy*dy;if(r<a2||r>b2)out[y*N+x]=0}}
  if(rgb)for(let i=0;i<n;i++){if(src[i]>=0){const d=datas[src[i]],j=i*4;rgb[i*3]=d[j];rgb[i*3+1]=d[j+1];rgb[i*3+2]=d[j+2]}}
  return{out,rgb,src,grey};
}
// colour: the whole 120 mm disc painted in the layers' own colours over the background colour
function composeColour(N,slot){
  const k=N/DISC,h=N/2,[c,g]=tmpCanvas(slot||3,N);g.fillStyle=$("cBg").value;g.fillRect(0,0,N,N);
  for(const l of D.layers){if(!l.visible||l.ref)continue;const[t,tg]=tmpCanvas(4,N);paintLayer(tg,l,k,h,true);
    if(l.type==="image"&&l.clear){const id=tg.getImageData(0,0,N,N),d=id.data;for(let j=0;j<d.length;j+=4)if(d[j]>235&&d[j+1]>235&&d[j+2]>235)d[j+3]=0;tg.putImageData(id,0,0)}
    g.drawImage(t,0,0);if(l.type==="image"&&l.frame)paintFrame(g,l,k,h,"#000")}
  return c;
}
// the converted view: disc-probe's predicted photo leaves zones without colour hatched; where the hybrid fill wrote
// A5/B9 there, show it as dark and light grey (read from the converted labels)
let hyCache=null,hyLabels=null;
function hybridOverlay(N){
  const L=C.lut;if(!L||!L.a3||!C.labels||!L.hybrid)return null;
  if(hyCache&&hyCache.N===N&&hyCache.at===C.loadedAt)return hyCache.c;
  if(!hyLabels||hyLabels.at!==C.loadedAt){ // the labels at their own size, read once per conversion
    const W=C.labels.naturalWidth,lc=document.createElement("canvas");lc.width=lc.height=W;const lg=lc.getContext("2d",{willReadFrequently:true});lg.drawImage(C.labels,0,0);
    const d=lg.getImageData(0,0,W,W).data,v=new Uint8Array(W*W);for(let i=0;i<v.length;i++)v[i]=d[i*4];hyLabels={at:C.loadedAt,W,v}}
  const A=L.a3,iA5=L.textures.indexOf("A5"),iB9=L.textures.indexOf("B9"),cam=L.camera,fl=L.flash,W=hyLabels.W,lab=hyLabels.v;
  const dark=new Float32Array(N*N),all=new Float32Array(N*N),f=N/W;
  for(let row=0;row<W;row++){const Y=60-(row+.5)*120/W,orow=Math.min(N-1,Math.floor(row*f))*N;
    for(let col=0;col<W;col++){const v=lab[row*W+col];if(v!==iA5&&v!==iB9)continue;const X=(col+.5)*120/W-60,r=Math.hypot(X,Y);if(r<A.annulus[0]||r>=A.annulus[1])continue;
      const cx=cam[0]-X,cy=cam[1]-Y,cl=Math.hypot(cx,cy,cam[2]),fx=fl[0]-X,fy=fl[1]-Y,fll=Math.hypot(fx,fy,fl[2]),sx=cx/cl+fx/fll,sy=cy/cl+fy/fll;
      const dt=Math.abs(-sx*Y+sy*X)/r*A.scale;if(dt>=A.lo&&dt<=A.hi)continue;
      const o=orow+Math.min(N-1,Math.floor(col*f));all[o]++;if(v===iA5)dark[o]++}}
  const c=document.createElement("canvas");c.width=c.height=N;const g=c.getContext("2d"),out=g.createImageData(N,N),o=out.data;
  for(let i=0;i<N*N;i++){if(!all[i])continue;const s=dark[i]/all[i],gv=Math.round(175-135*s);o[i*4]=gv;o[i*4+1]=gv;o[i*4+2]=gv+12;o[i*4+3]=255}
  g.putImageData(out,0,0);hyCache={N,at:C.loadedAt,c};return c}
// where a layer covers the disc, at a small size: for clicking on it and for the selection box
const MASK_N=360;
function layerMask(l){const[c,g]=tmpCanvas(5,MASK_N);paintLayer(g,l,MASK_N/DISC,MASK_N/2,true);const d=g.getImageData(0,0,MASK_N,MASK_N).data,m=new Uint8Array(MASK_N*MASK_N);
  for(let i=0,j=3;i<m.length;i++,j+=4)m[i]=d[j]>=64?1:0;return m}

const cv=$("cv"),ctx=cv.getContext("2d");
let drawPending=false;
function draw(){for(const l of D.layers)if(l.radial)radialize(l);
  if(D.view!=="edit")realDesignSoon();autosaveSoon();colourStatusSoon();if(drawPending)return;drawPending=true;requestAnimationFrame(()=>{drawPending=false;drawNow();syncProps()})}
function ring(g,N,k,h){const a=+$("rMax").value*k,b=+$("rIn").value*k;g.beginPath();g.moveTo(h+a,h);g.arc(h,h,a,0,2*Math.PI);g.moveTo(h+b,h);g.arc(h,h,b,2*Math.PI,0,true);g.closePath()}

// Fine-tune from a photo of a burned test pattern.
"use strict";

// Burned radial lines can come out wavy where the calibration's smooth curve misses small bends of the spiral.
// 1. The photo is straightened: clicks on the disc's edge, the hole's edge, the arrow (and the dot) give the perspective
//    the photo was taken with, and the photo is redrawn as if taken straight from above.
// 2. Every spoke is traced in the straightened photo, every 0.2 mm.
// 3. The angle error is modelled as a function of the radius and, where enough spokes say so, of the angle around the disc.
// 4. Every picture made afterwards is turned back by that error, pixel by pixel, before it is burned.
const T={stage:"rim",rim:[],hole:[],arrow:null,dot:null,mirror:false,fitErr:null,traced:[],pts:[],K:"auto",add:true,show:false,busy:false,fit:null};
const TKEY="ds.finetune",HOLE_R=7.5;
function tunes(){try{return JSON.parse(localStorage.getItem(TKEY)||"{}")}catch(e){return{}}}
function saveTunes(t){try{localStorage.setItem(TKEY,JSON.stringify(t))}catch(e){say("Cannot keep the fine-tune in this browser: "+e.message)}}
function curTune(){const t=tunes()[S.geo||""];return t&&(t.e||t.coef||t.parts)?t:null}
const interp=(arr,r0,step,r)=>{const f=(r-r0)/step,i=Math.floor(f);if(i<0)return arr[0];if(i>=arr.length-1)return arr[arr.length-1];return arr[i]+(arr[i+1]-arr[i])*(f-i)};
function tuneAt(t,r,a){   // radians; a = angle around the disc
  if(t.parts){let s=0;for(const p of t.parts)s+=tuneAt(p,r,a);return s}
  if(t.e)return interp(t.e,t.r0,t.step,r);
  let s=interp(t.coef[0],t.r0,t.step,r);for(let k=1;2*k<t.coef.length;k++)s+=interp(t.coef[2*k-1],t.r0,t.step,r)*Math.cos(k*a)+interp(t.coef[2*k],t.r0,t.step,r)*Math.sin(k*a);return s}
function tuneMax(t){let m=0;for(let r=24;r<=58;r+=.5)for(let i=0;i<48;i++)m=Math.max(m,Math.abs(tuneAt(t,r,i/48*2*Math.PI)));return m*180/Math.PI}
function tuneNote(){const t=curTune();return t&&t.on?`\n\nFine-tune is applied (up to ${tuneMax(t).toFixed(2)}°).`:""}
function applyTune(c){const t=curTune();if(!t||!t.on)return c;
  const N=c.width,k=N/DISC,h=N/2,src=c.getContext("2d").getImageData(0,0,N,N).data,o=document.createElement("canvas");o.width=o.height=N;
  const og=o.getContext("2d"),im=og.createImageData(N,N),d=im.data,u32s=new Uint32Array(src.buffer),u32d=new Uint32Array(d.buffer);
  const simple=!!t.e&&!t.parts;
  for(let y=0;y<N;y++){const dy=y+.5-h;for(let x=0;x<N;x++){const dx=x+.5-h,i=y*N+x,r=Math.hypot(dx,dy)/k;
    if(r<20||r>59.5){u32d[i]=u32s[i];continue}
    const a0=Math.atan2(dy,dx),a=a0+(simple?interp(t.e,t.r0,t.step,r):tuneAt(t,r,a0)),rr=r*k,sx=Math.round(h+rr*Math.cos(a)-.5),sy=Math.round(h+rr*Math.sin(a)-.5);   // a line that lands at +e must be drawn at −e
    u32d[i]=sx>=0&&sy>=0&&sx<N&&sy<N?u32s[sy*N+sx]:u32s[i]}}
  og.putImageData(im,0,0);return o}
function tunePhoto(){const s=selLayer();if(s&&s.ref&&s.type==="image")return s;return D.layers.slice().reverse().find(l=>l.ref&&l.type==="image"&&l.visible)||null}
function tunePattern(){const p=D.layers.slice().reverse().find(l=>l.pattern&&l.pattern.kind==="spokes");
  return{count:p?p.pattern.count:(T.count||24),rIn:p&&p.pattern.rIn!=null?p.pattern.rIn:+$("rIn").value,rMax:p&&p.pattern.rMax!=null?p.pattern.rMax:+$("rMax").value}}
const wrapPi=a=>{a=(a+Math.PI)%(2*Math.PI);if(a<0)a+=2*Math.PI;return a-Math.PI};
function photoPx(l,x,y){return eraseSpace(l).to(x,y)}                                  // disc mm → pixel of the original photo
function photoToDisc(l,px,py){const G=imgGeom(l);return toDisc(l,(px-G.sx)*G.k-G.W/2,(py-G.sy)*G.k-G.H/2)}

// ---- small linear algebra
function solve(A,b){const n=b.length,M=A.map((r,i)=>[...r,b[i]]);
  for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r;[M[c],M[p]]=[M[p],M[c]];
    if(Math.abs(M[c][c])<1e-12)return null;for(let r=0;r<n;r++){if(r===c)continue;const f=M[r][c]/M[c][c];for(let k=c;k<=n;k++)M[r][k]-=f*M[c][k]}}
  return M.map((r,i)=>r[n]/r[i])}
const hApply=(H,x,y)=>{const w=H[6]*x+H[7]*y+1;return[(H[0]*x+H[1]*y+H[2])/w,(H[3]*x+H[4]*y+H[5])/w]};
function hInv(H){const m=[H[0],H[1],H[2],H[3],H[4],H[5],H[6],H[7],1],
  a=m[4]*m[8]-m[5]*m[7],b=m[2]*m[7]-m[1]*m[8],c=m[1]*m[5]-m[2]*m[4],d=m[5]*m[6]-m[3]*m[8],e=m[0]*m[8]-m[2]*m[6],f=m[2]*m[3]-m[0]*m[5],g=m[3]*m[7]-m[4]*m[6],h=m[1]*m[6]-m[0]*m[7],i=m[0]*m[4]-m[1]*m[3];
  return[a/i,b/i,c/i,d/i,e/i,f/i,g/i,h/i]}

// ---- the perspective of the photo, from the two circles, the arrow and (if clicked) the dot
function fitPerspective(){const P=tunePattern(),R=P.rMax,dotA=Math.PI/P.count,dotR=P.rMax-2*Math.min(3,(P.rMax-P.rIn)/6);
  const c0=[0,0];T.hole.forEach(p=>{c0[0]+=p[0]/T.hole.length;c0[1]+=p[1]/T.hole.length});
  const S=T.rim.reduce((s,p)=>s+Math.hypot(p[0]-c0[0],p[1]-c0[1]),0)/T.rim.length,nq=p=>[(p[0]-c0[0])/S,(p[1]-c0[1])/S];
  const rim=T.rim.map(nq),hole=T.hole.map(nq),arrow=nq(T.arrow),dot=T.dot?nq(T.dot):null;
  let best=null;
  for(const mir of(T.dot?[false,true]:[T.mirror])){   // with the dot clicked, both ways are tried and the dot decides
    const ax=mir?-arrow[0]:arrow[0],phi=-Math.PI/2-Math.atan2(arrow[1],ax),s=60,c=Math.cos(phi),sn=Math.sin(phi),f=mir?-1:1;
    let h=[s*c*f,-s*sn,0,s*sn*f,s*c,0,0,0];
    const res=h=>{const r=[];for(const q of rim){const p=hApply(h,q[0],q[1]);r.push(Math.hypot(p[0],p[1])-60)}
      for(const q of hole){const p=hApply(h,q[0],q[1]);r.push((Math.hypot(p[0],p[1])-HOLE_R)*2)}
      const pa=hApply(h,arrow[0],arrow[1]);r.push(pa[0]*3,(pa[1]+R)*3);
      if(dot){const pd=hApply(h,dot[0],dot[1]);r.push(wrapPi(Math.atan2(pd[1],pd[0])-dotA)*dotR*2)}return r};
    let lam=1e-3,cur=res(h),cost=cur.reduce((s,v)=>s+v*v,0);
    for(let it=0;it<200;it++){const J=[];for(let j=0;j<8;j++){const e=j<6?1e-4*Math.max(1,Math.abs(h[j])):1e-6,hh=h.slice();hh[j]+=e;const rr=res(hh);J.push(rr.map((v,i)=>(v-cur[i])/e))}
      const A=[...Array(8)].map((_,a)=>[...Array(8)].map((_,b)=>J[a].reduce((s,v,i)=>s+v*J[b][i],0))),g=[...Array(8)].map((_,a)=>-J[a].reduce((s,v,i)=>s+v*cur[i],0));
      let ok=false;for(let tries=0;tries<10&&!ok;tries++){const AA=A.map((r,i)=>r.map((v,j)=>i===j?v*(1+lam)+1e-9:v)),d=solve(AA,g);if(!d){lam*=10;continue}
        const hn=h.map((v,i)=>v+d[i]),rn=res(hn),cn=rn.reduce((s,v)=>s+v*v,0);if(cn<cost){h=hn;cur=rn;const imp=cost-cn;cost=cn;lam=Math.max(1e-9,lam/3);ok=true;if(imp<1e-12)it=999}else lam*=10}
      if(!ok)break}
    const rms=Math.sqrt(T.rim.concat(T.hole).reduce((s,q)=>{const p=hApply(h,...nq(q)),t=T.rim.includes(q)?60:HOLE_R;const v=Math.hypot(p[0],p[1])-t;return s+v*v},0)/(T.rim.length+T.hole.length));
    if(!best||cost<best.cost)best={h,cost,mir,rms}}
  // photo pixel → disc mm
  const h=best.h,H=[h[0]/S,h[1]/S,h[2]-(h[0]*c0[0]+h[1]*c0[1])/S,h[3]/S,h[4]/S,h[5]-(h[3]*c0[0]+h[4]*c0[1])/S,h[6]/S,h[7]/S];
  const w0=1-(h[6]*c0[0]+h[7]*c0[1])/S;for(let i=0;i<8;i++)H[i]/=w0;
  return{H,rms:best.rms,mirror:best.mir}}
async function straighten(l){const f=fitPerspective(),Hi=hInv(f.H),src=l.img,iw=src.naturalWidth,ih=src.naturalHeight;
  const sc=document.createElement("canvas");sc.width=iw;sc.height=ih;const sg=sc.getContext("2d");sg.drawImage(src,0,0);const sd=sg.getImageData(0,0,iw,ih).data;
  const N=2048,P=N/DISC,o=document.createElement("canvas");o.width=o.height=N;const og=o.getContext("2d"),im=og.createImageData(N,N),d=im.data;
  for(let y=0;y<N;y++){const my=(y+.5)/P-60;for(let x=0;x<N;x++){const mx=(x+.5)/P-60,[px,py]=hApply(Hi,mx,my),j=(y*N+x)*4;
    const x0=Math.floor(px-.5),y0=Math.floor(py-.5),fx=px-.5-x0,fy=py-.5-y0;if(x0<0||y0<0||x0+1>=iw||y0+1>=ih){d[j+3]=0;continue}
    for(let ch=0;ch<3;ch++){const a=sd[(y0*iw+x0)*4+ch],b=sd[(y0*iw+x0+1)*4+ch],c=sd[((y0+1)*iw+x0)*4+ch],e=sd[((y0+1)*iw+x0+1)*4+ch];
      d[j+ch]=(a*(1-fx)+b*fx)*(1-fy)+(c*(1-fx)+e*fx)*fy}d[j+3]=255}}
  og.putImageData(im,0,0);
  const img=await new Promise((ok,bad)=>{o.toBlob(b=>{const i=new Image();i.onload=()=>ok(i);i.onerror=bad;i.src=URL.createObjectURL(b)})});
  l.orig={img:l.img,cx:l.cx,cy:l.cy,rot:l.rot,mirror:l.mirror,w:l.w,crop:l.crop};
  Object.assign(l,{img,cx:0,cy:0,rot:0,mirror:false,w:DISC,crop:null});T.rectData=d;T.rectN=N;T.fitErr=f.rms;T.mirrorFound=f.mirror;return f}
function unstraighten(l){if(l&&l.orig){Object.assign(l,l.orig);delete l.orig}T.rectData=null}

// ---- tracing the spokes in the straightened photo
function traceSpokes(){const d=T.rectData,N=T.rectN,P=N/DISC,Pt=tunePattern(),st=2*Math.PI/Pt.count,out=[];
  const rgb=(x,y)=>{const px=(x+60)*P-.5,py=(y+60)*P-.5,x0=Math.floor(px),y0=Math.floor(py),fx=px-x0,fy=py-y0;if(x0<0||y0<0||x0+1>=N||y0+1>=N)return null;
    const r=[0,0,0];for(let ch=0;ch<3;ch++){const a=d[(y0*N+x0)*4+ch],b=d[(y0*N+x0+1)*4+ch],c=d[((y0+1)*N+x0)*4+ch],e=d[((y0+1)*N+x0+1)*4+ch];r[ch]=(a*(1-fx)+b*fx)*(1-fy)+(c*(1-fx)+e*fx)*fy}return r};
  const med=a=>{const s=a.slice().sort((p,q)=>p-q);return s[s.length>>1]};
  for(let i=0;i<Pt.count;i++){const t0=i*st-Math.PI/2,pts=[];let cur=t0;
    const rA=Pt.rIn+.6,rB=Pt.rMax-(i===0?5.5:.6);   // the arrow's barbs leave the 12 o'clock spoke near its end
    for(let r=rA;r<=rB;r+=.2){const w=Math.min(1.6,.35*r*st),n=Math.round(2*w/.04)+1,prof=[],col=[];
      for(let j=0;j<n;j++){const u=-w+j*.04,a=cur+u/r,c=rgb(r*Math.cos(a),r*Math.sin(a));if(!c){prof.length=0;break}col.push(c)}
      if(col.length!==n)continue;const m=[0,1,2].map(ch=>med(col.map(c=>c[ch])));
      for(const c of col)prof.push(Math.hypot(c[0]-m[0],c[1]-m[1],c[2]-m[2]));
      const sm=prof.map((_,j)=>{let s=0,c=0;for(let q=j-3;q<=j+3;q++)if(q>=0&&q<n){s+=prof[q];c++}return s/c});
      let bi=0;for(let j=1;j<n;j++)if(sm[j]>sm[bi])bi=j;const conf=sm[bi]/(med(sm)+4);
      if(conf<2.4||bi===0||bi===n-1)continue;
      const y0=sm[bi-1],y1=sm[bi],y2=sm[bi+1],off=(y0-y2)/(2*(y0-2*y1+y2)||1),u=-w+(bi+Math.max(-.5,Math.min(.5,off)))*.04,a=cur+u/r;
      if(Math.abs(wrapPi(a-t0))*r>2.5)continue;pts.push([r,a,conf]);cur=cur*.3+a*.7}
    // throw away points that do not follow their neighbours
    const keep=pts.filter((p,j)=>{const nb=pts.slice(Math.max(0,j-4),j+5).map(q=>wrapPi(q[1]-t0)*q[0]);return Math.abs(wrapPi(p[1]-t0)*p[0]-med(nb))<.25});
    // a line that was really followed is long and smooth; one that jumps around was not found (glare, dark parts)
    const lat=keep.map(q=>wrapPi(q[1]-t0)*q[0]),jumps=lat.slice(1).map((v,j)=>Math.abs(v-lat[j])).sort((x,y)=>x-y),jump=jumps.length?jumps[jumps.length>>1]:9;
    const expect=(rB-rA)/.2;out.push({i,t0,pts:keep,off:keep.length<Math.max(25,expect*.33),jump})}
  // and one that disagrees with all the others is left out too
  const good=out.filter(s=>!s.off);
  if(good.length>=4){const med=a=>{const s=a.slice().sort((p,q)=>p-q);return s[s.length>>1]};
    for(const s of good){const dev=[];for(const[r,a]of s.pts){const others=[];for(const o of good){if(o===s)continue;let best=null,bd=.3;for(const q of o.pts){const d=Math.abs(q[0]-r);if(d<bd){bd=d;best=q}}if(best)others.push(wrapPi(best[1]-o.t0)*r)}
        if(others.length>=2)dev.push(Math.abs(wrapPi(a-s.t0)*r-med(others)))}
      s.dev=dev.length?med(dev):0}
    const md=med(good.map(s=>s.dev));for(const s of good)if(s.dev>Math.max(.6,4*md))s.off=true}
  return out}

// ---- the model: error(r, angle) = a0(r) + Σk ak(r)·cos(k·angle) + bk(r)·sin(k·angle)
function tuneSamples(){const Pt=tunePattern(),st=2*Math.PI/Pt.count,S=[];
  if(!T.hand)for(const s of T.traced)if(!s.off)for(const[r,a]of s.pts)S.push([r,a,wrapPi(a-s.t0),s.i]);
  for(const[x,y]of T.pts){const r=Math.hypot(x,y),a=Math.atan2(y,x),i=((Math.round((a+Math.PI/2)/st)%Pt.count)+Pt.count)%Pt.count;S.push([r,a,wrapPi(a-(i*st-Math.PI/2)),i])}
  return S}
function tuneModel(S,K){const Pt=tunePattern(),r0=Math.max(21,Pt.rIn-1),r1=Math.min(59,Pt.rMax+1),step=.25,sg=!T.hand&&T.traced.length?.3:.5,nb=2*K+1;
  const off=(()=>{const v=S.map(s=>s[2]).sort((a,b)=>a-b);return v[v.length>>1]})();
  const basis=a=>{const f=[1];for(let k=1;k<=K;k++)f.push(Math.cos(k*a),Math.sin(k*a));return f};
  const F=S.map(s=>basis(s[1])),coef=[...Array(nb)].map(()=>[]);
  for(let r=r0;r<=r1+1e-9;r+=step){const A=[...Array(nb)].map(()=>Array(nb).fill(0)),b=Array(nb).fill(0);let sw=0;
    S.forEach((s,i)=>{const dd=s[0]-r;if(Math.abs(dd)>3*sg)return;const w=Math.exp(-dd*dd/(2*sg*sg)),f=F[i],e=s[2]-off;sw+=w;
      for(let p=0;p<nb;p++){b[p]+=w*f[p]*e;for(let q=0;q<nb;q++)A[p][q]+=w*f[p]*f[q]}});
    const x=sw>.3?solve(A.map((row,p)=>row.map((v,q)=>p===q&&p>0?v+.02*sw:v)),b):null;
    for(let p=0;p<nb;p++)coef[p].push(x?x[p]:NaN)}
  for(const arr of coef){const known=arr.map((v,i)=>isNaN(v)?-1:i).filter(i=>i>=0);if(!known.length)return null;   // gaps: straight lines between what was measured
    for(let i=0;i<arr.length;i++)if(isNaN(arr[i])){const lo=known.filter(j=>j<i).pop(),hi=known.find(j=>j>i);arr[i]=lo==null?arr[hi]:hi==null?arr[lo]:arr[lo]+(arr[hi]-arr[lo])*(i-lo)/(hi-lo)}}
  // a photo a little off centre adds error ∝ 1/r to the first harmonic: that is not the disc, take it out; so is a turn of the whole picture
  if(K>=1)for(const p of[1,2]){let num=0,den=0;coef[p].forEach((v,i)=>{const r=r0+i*step;num+=v/r;den+=1/(r*r)});const beta=num/den;coef[p]=coef[p].map((v,i)=>v-beta/(r0+i*step))}
  const m0=coef[0].reduce((s,v)=>s+v,0)/coef[0].length;coef[0]=coef[0].map(v=>v-m0);
  const t={r0,step,coef},ev=s=>tuneAt(t,s[0],s[1]);
  const res=S.map(s=>s[2]-off),mres=res.reduce((a,b)=>a+b,0)/res.length;
  const before=Math.sqrt(res.reduce((a,v)=>a+(v-mres)**2,0)/res.length),afterArr=S.map((s,i)=>res[i]-ev(s)),ma=afterArr.reduce((a,b)=>a+b,0)/afterArr.length;
  const after=Math.sqrt(afterArr.reduce((a,v)=>a+(v-ma)**2,0)/afterArr.length);
  return{t,K,off:off+m0,before:before*180/Math.PI,after:after*180/Math.PI,lines:new Set(S.map(s=>s[3])).size,n:S.length}}
function tuneFit(){const S=tuneSamples();if(S.length<10)return null;const lines=new Set(S.map(s=>s[3])),Kmax=lines.size<4?0:Math.min(4,Math.floor((lines.size-1)/2));
  if(T.K!=="auto"){const m=tuneModel(S,Math.min(+T.K,Kmax));if(m)m.auto=false;return m}
  let best=null;const all=[];for(let K=0;K<=Kmax;K++){const m=tuneModel(S,K);if(m)all.push(m)}
  const lo=Math.min(...all.map(m=>m.after));for(const m of all)if(m.after<=lo*1.08){best=m;break}   // the simplest model that is about as good
  if(best)best.auto=true;return best}

// ---- clicks
function tuneClick(e){const[x,y]=toMm(e),ph=tunePhoto();if(T.busy)return;
  if(!ph){say("Add the photo of the burned disc first.");return}
  const px=()=>photoPx(ph,x,y);
  if(T.stage==="rim"){T.rim.push(px())}
  else if(T.stage==="hole"){T.hole.push(px())}
  else if(T.stage==="arrow"){T.arrow=px();T.stage="dot"}
  else if(T.stage==="dot"){T.dot=px();goStraighten();return}
  else if(T.stage==="lines"){const r=Math.hypot(x,y);if(r<20||r>59.8)return;
    if(e.shiftKey){let bi=-1,bd=1.5;T.pts.forEach((q,i)=>{const d=Math.hypot(q[0]-x,q[1]-y);if(d<bd){bd=d;bi=i}});if(bi>=0)T.pts.splice(bi,1)}
    else{let hit=null,bd=1.2;if(!T.hand)for(const s of T.traced)for(const[pr,pa]of s.pts){const d=Math.hypot(pr*Math.cos(pa)-x,pr*Math.sin(pa)-y);if(d<bd){bd=d;hit=s}}
      if(hit)hit.off=!hit.off;else T.pts.push([x,y])}
    T.fit=tuneFit()}
  else return;
  toolOptions();draw()}
async function goStraighten(){const ph=tunePhoto();T.busy=true;toolOptions();await new Promise(r=>setTimeout(r,30));
  try{const f=await straighten(ph);T.stage="check";if(T.dot&&f.mirror!==T.mirror){T.mirror=f.mirror}}
  catch(err){say("Straightening the photo failed: "+err.message);T.stage="rim"}
  T.busy=false;renderProps();toolOptions();draw()}
function goTrace(){T.busy=true;toolOptions();setTimeout(()=>{T.traced=traceSpokes();T.stage="lines";T.fit=tuneFit();T.busy=false;toolOptions();draw()},30)}
function realign(){const ph=tunePhoto();unstraighten(ph);Object.assign(T,{hand:false,stage:"rim",rim:[],hole:[],arrow:null,dot:null,traced:[],pts:[],fit:null});renderProps();toolOptions();draw()}

// ---- what is drawn over the disc
function tuneMarks(g,px){const ph=tunePhoto(),Pt=tunePattern(),st=2*Math.PI/Pt.count;g.save();
  const dot=(x,y,col,r_)=>{g.fillStyle=col;g.beginPath();g.arc(x,y,(r_||3)*px,0,2*Math.PI);g.fill();g.strokeStyle="#000";g.lineWidth=1*px;g.stroke()};
  if(ph&&!ph.orig){for(const p of T.rim)dot(...photoToDisc(ph,...p),"#ffd27a");for(const p of T.hole)dot(...photoToDisc(ph,...p),"#7ad7ff");
    if(T.arrow)dot(...photoToDisc(ph,...T.arrow),"#b8ff7a",4)}
  if(T.stage==="check"||T.stage==="lines"){g.lineWidth=1.2*px;g.strokeStyle="rgba(255,210,120,.9)";g.setLineDash([6*px,5*px]);
    for(const r of[60,HOLE_R]){g.beginPath();g.arc(0,0,r,0,2*Math.PI);g.stroke()}
    g.strokeStyle="rgba(120,220,255,.6)";g.setLineDash([4*px,4*px]);
    for(let i=0;i<Pt.count;i++){const a=i*st-Math.PI/2;g.beginPath();g.moveTo(Pt.rIn*Math.cos(a),Pt.rIn*Math.sin(a));g.lineTo(Pt.rMax*Math.cos(a),Pt.rMax*Math.sin(a));g.stroke()}
    g.setLineDash([])}
  if(T.stage==="lines"){
    if(!T.hand)for(const s of T.traced)for(const[r,a]of s.pts){g.fillStyle=s.off?"rgba(150,150,150,.5)":"rgba(255,210,122,.9)";g.fillRect(r*Math.cos(a)-.9*px,r*Math.sin(a)-.9*px,1.8*px,1.8*px)}
    for(const[x,y]of T.pts)dot(x,y,"#ffd27a");
    const f=T.fit;if(f){g.strokeStyle="rgba(255,120,200,.95)";g.lineWidth=1.4*px;
      const Pt2=tunePattern(),show=T.hand?[...new Set(T.pts.map(([x,y])=>((Math.round((Math.atan2(y,x)+Math.PI/2)/(2*Math.PI/Pt2.count))%Pt2.count)+Pt2.count)%Pt2.count))].map(i=>({i,t0:i*2*Math.PI/Pt2.count-Math.PI/2,pts:[1]})):T.traced;
      for(const s of show){if(s.off||!s.pts.length)continue;g.beginPath();let first=true;
        for(let r=Pt.rIn;r<=Pt.rMax;r+=.25){const b=s.t0+tuneAt(f.t,r,s.t0)+(f.off||0),X=r*Math.cos(b),Y=r*Math.sin(b);first?g.moveTo(X,Y):g.lineTo(X,Y);first=false}g.stroke()}}}
  g.restore()}
function tuneChart(f,old){const c=document.createElement("canvas"),W=190,H=38,dpr=window.devicePixelRatio||1;c.width=W*dpr;c.height=H*dpr;c.style.width=W+"px";c.style.height=H+"px";c.className="tuneChart";
  const g=c.getContext("2d");g.scale(dpr,dpr);const Pt=tunePattern(),sets=[old&&{t:old,col:"#777"},f&&{t:f.t,col:"#ff78c8"}].filter(Boolean);
  const curve=t=>{const v=[];for(let i=0;i<=60;i++){const r=Pt.rIn+(Pt.rMax-Pt.rIn)*i/60;let s=0;for(let k=0;k<12;k++)s+=tuneAt(t,r,k/12*2*Math.PI)/12;v.push(s*180/Math.PI)}return v};
  const vs=sets.map(s=>({col:s.col,v:curve(s.t)})),mx=Math.max(.05,...vs.map(s=>Math.max(...s.v.map(Math.abs))));
  g.strokeStyle="#444";g.beginPath();g.moveTo(0,H/2);g.lineTo(W,H/2);g.stroke();
  for(const s of vs){g.strokeStyle=s.col;g.lineWidth=1.5;g.beginPath();s.v.forEach((v,i)=>{const X=i/60*W,Y=H/2-v/mx*(H/2-3);i?g.lineTo(X,Y):g.moveTo(X,Y)});g.stroke()}
  g.fillStyle="#999";g.font="9px sans-serif";g.fillText("±"+mx.toFixed(2)+"°",3,9);c.title="Mean angle error along the radius (inner → outer). Grey: the fine-tune in use.";return c}

// ---- the option bar
function tuneBar(box){const ph=tunePhoto(),cur=curTune();
  const lab=(t,cls)=>{const s=document.createElement("span");s.className="optl"+(cls?" "+cls:"");s.textContent=t;box.appendChild(s);return s};
  const btn=(t,fn,dis,main)=>{const b=document.createElement("button");b.className=main?"btn":"sec";b.textContent=t;b.disabled=!!dis||T.busy;b.style.margin="0";b.onclick=fn;box.appendChild(b);return b};
  const chk=(t,v,fn,title)=>{const lb=document.createElement("label");const c=document.createElement("input");c.type="checkbox";c.checked=!!v;c.onchange=()=>fn(c.checked);lb.append(c," "+t);if(title)lb.title=title;box.appendChild(lb)};
  if(!S.geo){lab("Choose a calibration first (Calibration → Calibrations).","step");btn("Close",()=>setTool("move"));return}
  if(T.busy)lab(T.stage==="check"?"Tracing the lines…":"Straightening the photo…","step");
  else if(!ph){lab("Burn Spokes (Layer → Insert test pattern), photograph the disc from above, then","step");btn("Add the photo…",()=>$("picFile").click(),false,true)}
  else if(T.stage==="rim"){lab(`1/4 · Click 6 or more points on the outer edge of the disc, all around (${T.rim.length})`,"step");
    btn("Undo",()=>{T.rim.pop();toolOptions();draw()},!T.rim.length);btn("Next",()=>{T.stage="hole";toolOptions()},T.rim.length<5,true)}
  else if(T.stage==="hole"){lab(`2/4 · Click 5 or more points on the edge of the centre hole, all around (${T.hole.length})`,"step");
    btn("Undo",()=>{T.hole.length?T.hole.pop():(T.stage="rim");toolOptions();draw()});btn("Next",()=>{T.stage="arrow";toolOptions()},T.hole.length<4,true)}
  else if(T.stage==="arrow"){lab("3/4 · Click the tip of the arrow","step");btn("Back",()=>{T.stage="hole";toolOptions()})}
  else if(T.stage==="dot"){lab("4/4 · Click the small dot (about 3 o'clock), or skip it if you cannot see it","step");
    chk("photo is mirrored",T.mirror,v=>{T.mirror=v},"Only needed when you skip the dot: tick it if the dot is anticlockwise from the arrow");
    btn("Skip",()=>{T.dot=null;goStraighten()},false,true);btn("Back",()=>{T.arrow=null;T.stage="arrow";toolOptions();draw()})}
  else if(T.stage==="check"){lab(`Straightened · edges fit within ${T.fitErr.toFixed(2)} mm${T.mirrorFound?" · photo was mirrored":""}. Do the dashed circles and spokes sit on the disc?`,"step");
    lab("Then:");btn("Trace the lines automatically",()=>{T.hand=false;goTrace()},false,true);btn("Click points by hand",()=>{T.hand=true;T.traced=[];T.stage="lines";T.fit=tuneFit();toolOptions();draw()});btn("Align again",realign)}
  else{const f=T.fit,on=T.traced.filter(s=>!s.off&&s.pts.length).length;
    const seg=document.createElement("span");seg.className="seg";
    for(const[v,n,tip]of[[false,"Auto","Lines traced by the program; click a line to leave it out or take it back; click elsewhere to add a point"],[true,"By hand","Click along the burned lines yourself; Shift-click removes a point, Backspace the last one"]]){
      const b=document.createElement("button");b.textContent=n;b.title=tip;b.className=!!T.hand===v?"on":"";
      b.onclick=()=>{if(!!T.hand===v)return;T.hand=v;if(!v&&!T.traced.length){goTrace();return}T.fit=tuneFit();toolOptions();draw()};seg.appendChild(b)}
    box.appendChild(seg);
    lab(f?`${f.n} points on ${f.lines} lines · error ${f.before.toFixed(2)}° → ${f.after.toFixed(2)}° left`:T.hand?"Click along the burned lines, inner to outer edge, on several lines":`${on} lines traced: click a line to leave it out or in; click elsewhere to add a point`,"step");
    lab("Detail around the disc");const sel=document.createElement("select");for(const[v,n]of[["auto","auto"+(f&&f.auto?" ("+f.K+")":"")],["0","0 · same everywhere"],["1","1"],["2","2"],["3","3"],["4","4"]]){const o=document.createElement("option");o.value=v;o.textContent=n;sel.appendChild(o)}
    sel.value=T.K;sel.onchange=()=>{T.K=sel.value;T.fit=tuneFit();toolOptions();draw()};box.appendChild(sel);
    box.appendChild(tuneChart(f,cur));
    if(cur)chk("burned with the fine-tune in use",T.add,v=>{T.add=v},"Ticked: what you measured is what is left, so it is added to the fine-tune in use.");
    btn("Save fine-tune",()=>{const f=T.fit;if(!f){say("Trace the lines or click points along them first.");return}
      const all=tunes(),old=all[S.geo];const meas={r0:f.t.r0,step:f.t.step,coef:f.t.coef};
      const parts=old&&T.add&&old.on?[...(old.parts||[old.e?{r0:old.r0,step:old.step,e:old.e}:{r0:old.r0,step:old.step,coef:old.coef}]),meas]:[meas];
      all[S.geo]={parts,on:true,points:f.n,lines:f.lines,K:f.K,date:new Date().toISOString()};saveTunes(all);
      say(`Pictures made with this calibration are now corrected by up to ${tuneMax(all[S.geo]).toFixed(2)}°. Burn the pattern again and check it the same way.`,{title:"Fine-tune saved",icon:"done"});toolOptions();draw()},!f,true);
    if(T.hand)btn("Clear my points",()=>{T.pts=[];T.fit=tuneFit();toolOptions();draw()},!T.pts.length);else btn("Trace again",goTrace);btn("Align again",realign)}
  if(cur){chk("show it",T.show,v=>{T.show=v;draw()},"Shows the design as it will really be burned: bent by the fine-tune");
    chk("use fine-tune",cur.on,v=>{const all=tunes();all[S.geo].on=v;saveTunes(all);toolOptions()},`Saved ${new Date(cur.date).toLocaleString()} from ${cur.points} points on ${cur.lines} lines`);
    btn("Remove",async()=>{if(await ask("The pictures will be made from the calibration alone again.",{title:"Remove the fine-tune?",ok:"Remove",danger:true})){const all=tunes();delete all[S.geo];saveTunes(all);toolOptions();draw()}})}
  btn("Done",()=>setTool("move"))}
$("mTune").onclick=async()=>{if(D.view!=="edit")await setView("edit");const ph=tunePhoto();
  if(!ph||!ph.orig)Object.assign(T,{stage:"rim",rim:[],hole:[],arrow:null,dot:null,traced:[],pts:[],fit:null});
  if(ph)select(ph.id);setTool("tune")};
document.addEventListener("keydown",e=>{if(D.tool!=="tune"||document.querySelector("dialog[open]"))return;const t=e.target;if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.tagName==="SELECT"))return;
  if(e.key!=="Backspace")return;e.preventDefault();
  if(T.stage==="rim")T.rim.pop();else if(T.stage==="hole")T.hole.pop();else if(T.stage==="lines"&&T.pts.length){T.pts.pop();T.fit=tuneFit()}toolOptions();draw()});
function log(msg){const l=$("log");if(!l)return;l.append("[Disc Studio] "+msg+"\n");l.scrollTop=l.scrollHeight}

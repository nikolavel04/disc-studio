// The panorama ring.
"use strict";

// ---- panorama ring: a wide picture wrapped around the disc
const PN={img:null,name:"",fromLayer:null},PNDEF={ang:0,top:"rim",wrap:"1",seam:"blend",mode:"atk",thr:128,con:20,bri:0,keep:true};
const PANO=new Map();     // layer key -> {img, name, params}: the ring can be made again from its picture
{const s=$("pnMode");for(const[v,n]of DITHER_MODES){const o=document.createElement("option");o.value=v;o.textContent=n;s.appendChild(o)}}
function pnParams(){return{rIn:+$("pnIn").value,rOut:+$("pnOut").value,ang:+$("pnAng").value,top:$("pnTop").value,wrap:+$("pnWrap").value,seam:$("pnSeam").value,
  keep:$("pnKeep").checked,mode:$("pnMode").value,thr:+$("pnThr").value,con:+$("pnCon").value,bri:+$("pnBri").value}}
function pnSet(o){for(const[k,id]of[["ang","pnAng"],["top","pnTop"],["wrap","pnWrap"],["seam","pnSeam"],["mode","pnMode"],["thr","pnThr"],["con","pnCon"],["bri","pnBri"]])if(o[k]!=null)$(id).value=String(o[k]);
  if(o.keep!=null)$("pnKeep").checked=!!o.keep;if(o.rOut!=null)$("pnOut").value=o.rOut;if(o.rIn!=null)$("pnIn").value=o.rIn}
function pnZone(){$("pnOut").value=Math.min(59,+$("rMax").value);$("pnIn").value=+$("rIn").value}
// the inner radius that keeps the picture's proportions at the ring's middle (or the zone's inner edge)
function pnKeepIn(){if(!PN.img||!$("pnKeep").checked)return;const P=pnParams(),copies=P.wrap*(P.seam==="mirror"?2:1),a=PN.img.naturalWidth/PN.img.naturalHeight*copies;
  let r=P.rOut*(a-Math.PI)/(a+Math.PI);r=Math.max(+$("rIn").value,Math.min(P.rOut-2,r));$("pnIn").value=r.toFixed(1)}
// out(r,θ) = picture(u,v): θ from 12 o'clock clockwise; with the top towards the centre the picture runs the other way, so it reads upright at the bottom
function pnRender(P,ppm,img){const rO=P.rOut,rI=Math.min(P.rIn,rO-.5),N=Math.max(8,Math.round(2*rO*ppm)),W=img.naturalWidth,H=img.naturalHeight;
  const sc=Math.min(1,2600/Math.max(W,H)),sw=Math.max(1,Math.round(W*sc)),sh=Math.max(1,Math.round(H*sc)),sc2=document.createElement("canvas");sc2.width=sw;sc2.height=sh;
  const sg=sc2.getContext("2d",{willReadFrequently:true});sg.drawImage(img,0,0,sw,sh);const src=sg.getImageData(0,0,sw,sh).data;
  const c=document.createElement("canvas");c.width=c.height=N;const g=c.getContext("2d"),im=g.createImageData(N,N),d=im.data,h=N/2,th0=P.ang*Math.PI/180,blend=P.seam==="blend",bw=blend?.06:0,Wp=sw*(1-bw);
  const samp=(x,y,o)=>{x=Math.max(0,Math.min(sw-1.001,x));y=Math.max(0,Math.min(sh-1.001,y));const x0=x|0,y0=y|0,fx=x-x0,fy=y-y0,i00=(y0*sw+x0)*4,i10=i00+4,i01=i00+sw*4,i11=i01+4;
    for(let ch=0;ch<3;ch++)o[ch]=(src[i00+ch]*(1-fx)+src[i10+ch]*fx)*(1-fy)+(src[i01+ch]*(1-fx)+src[i11+ch]*fx)*fy;
    o[3]=(src[i00+3]*(1-fx)+src[i10+3]*fx)*(1-fy)+(src[i01+3]*(1-fx)+src[i11+3]*fx)*fy};
  const a=[0,0,0,0],b=[0,0,0,0];
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const dx=(x+.5-h)/ppm,dy=(y+.5-h)/ppm,r=Math.hypot(dx,dy);if(r<rI||r>rO)continue;
    let f=((Math.atan2(dx,-dy)-th0)/(2*Math.PI))%1;if(f<0)f+=1;f*=P.wrap*(P.seam==="mirror"?2:1);const k=Math.floor(f);f-=k;
    if(P.seam==="mirror"&&(k&1))f=1-f;if(P.top==="centre")f=1-f;
    const v=P.top==="centre"?(r-rI)/(rO-rI):(rO-r)/(rO-rI),sy=v*(sh-1),j=(y*N+x)*4;
    if(blend){const sx=f*Wp,ov=bw*sw;samp(sx,sy,a);if(sx<ov){samp(sx+Wp,sy,b);const t=sx/ov;for(let ch=0;ch<4;ch++)a[ch]=b[ch]*(1-t)+a[ch]*t}}
    else samp(f*(sw-1),sy,a);
    d[j]=a[0];d[j+1]=a[1];d[j+2]=a[2];d[j+3]=a[3]<128?0:255}
  g.putImageData(im,0,0);return c}
function pnUI(){for(const[i,o,u]of[["pnOut","oPnOut"," mm"],["pnIn","oPnIn"," mm"],["pnAng","oPnAng","°"],["pnThr","oPnThr",""],["pnCon","oPnCon",""],["pnBri","oPnBri",""]])$(o).textContent=$(i).value+u;
  $("pnIn").disabled=$("pnKeep").checked&&!!PN.img;const cv=$("pnPrev"),g=cv.getContext("2d");g.clearRect(0,0,300,300);
  const k=300/124,h=150;g.fillStyle="#cdd0da";g.beginPath();g.arc(h,h,60*k,0,7);g.moveTo(h+7.5*k,h);g.arc(h,h,7.5*k,0,7,true);g.fill("evenodd");
  g.fillStyle="#4a505c";g.beginPath();g.arc(h,h,+$("rIn").value*k,0,7);g.moveTo(h+7.5*k,h);g.arc(h,h,7.5*k,0,7,true);g.fill("evenodd");
  const note=$("pnNote");$("pnMake").disabled=!PN.img;
  if(!PN.img){note.innerHTML="<b>Choose a picture first</b><div>A wide one works best: about 4 times as wide as it is high, or more.</div>";return}
  const P=pnParams(),ring=pnRender(P,2.6,PN.img);
  if(document.body.classList.contains("colourmode"))g.drawImage(ring,h-P.rOut*k,h-P.rOut*k,2*P.rOut*k,2*P.rOut*k);
  else{const n=ring.width,rg=ring.getContext("2d"),id=rg.getImageData(0,0,n,n),dd=id.data,gray=new Float32Array(n*n),foot=new Uint8Array(n*n),cls=new Uint8Array(n*n),con=1+P.con/100,bri=P.bri*1.28;
    for(let i=0,j=0;i<n*n;i++,j+=4){if(dd[j+3]<128)continue;foot[i]=1;gray[i]=(.299*dd[j]+.587*dd[j+1]+.114*dd[j+2]+bri-128)*con+128}
    dither({mode:P.mode,thr:P.thr},gray,foot,cls,n);for(let i=0,j=0;i<n*n;i++,j+=4)if(foot[i]){const dk=cls[i]===1;dd[j]=dk?18:205;dd[j+1]=dk?16:208;dd[j+2]=dk?24:218}
    rg.putImageData(id,0,0);g.drawImage(ring,h-P.rOut*k,h-P.rOut*k,2*P.rOut*k,2*P.rOut*k)}
  const copies=P.wrap*(P.seam==="mirror"?2:1),along=2*Math.PI*(P.rIn+P.rOut)/2/copies,across=P.rOut-P.rIn,want=PN.img.naturalWidth/PN.img.naturalHeight,got=along/across,st=got/want;
  const zi=+$("rIn").value,zo=+$("rMax").value,out=P.rOut>zo+.01||P.rIn<zi-.01;
  note.className="verdict on "+(out?"bad":Math.abs(st-1)>.25?"noisy":"ok");
  note.innerHTML=`<b>${PN.name}</b><div>Ring ${P.rIn.toFixed(1)}–${P.rOut.toFixed(1)} mm, ${copies>1?copies+" copies":"once"} around. `+
    (Math.abs(st-1)<=.05?"The picture keeps its proportions.":`The picture is ${st>1?"stretched":"squeezed"} ${Math.round(Math.abs(st-1)*100)}% along the ring`+(st>1.05&&$("pnKeep").checked?": it is not wide enough to go once around this zone. Choose <i>twice</i> around (or the mirror seam), or a wider picture.":"."))+
    (out?` <b>Outside the zone ${zi}–${zo} mm: those parts are not burned.</b>`:"")+"</div>"}
// a new picture: how many times around fits its proportions best
function pnBestWrap(){if(!PN.img||!$("pnKeep").checked)return;let best=1,bd=1e9;const P=pnParams(),zi=+$("rIn").value,m=P.seam==="mirror"?2:1;
  for(let w=1;w<=4;w++){const a=PN.img.naturalWidth/PN.img.naturalHeight*w*m,r=Math.max(zi,Math.min(P.rOut-2,P.rOut*(a-Math.PI)/(a+Math.PI))),
    st=(Math.PI*(r+P.rOut)/(w*m))/(P.rOut-r)/(PN.img.naturalWidth/PN.img.naturalHeight),d=Math.abs(Math.log(st))+(w-1)*.05;if(d<bd){bd=d;best=w}}
  $("pnWrap").value=String(best)}
async function pnPick(blob,name,fromLayer){try{PN.img=await loadImg(blob);PN.name=name||"panorama";PN.blob=blob;PN.fromLayer=fromLayer||null;pnBestWrap();pnKeepIn();pnUI()}catch(e){say("Cannot open the picture: "+e.message)}}
function pnOpen(){const l=selLayer(),saved=l&&PANO.get(l.key);
  if(saved){PN.img=saved.img;PN.name=saved.name;PN.blob=saved.blob;PN.fromLayer=l;pnSet(saved.params);$("pnMake").textContent="Update the ring"}
  else{if(!PN.img){pnZone();pnSet(PNDEF)}PN.fromLayer=null;$("pnMake").textContent="Make the ring"}
  $("dPano").showModal();pnKeepIn();pnUI()}
$("pnPick").onclick=()=>$("pnFile").click();$("pnFile").onchange=e=>{const f=e.target.files[0];e.target.value="";if(f)pnPick(f,f.name.replace(/\.[^.]+$/,""))};
$("pnUseSel").onclick=()=>{const l=selLayer();if(!l||l.type!=="image"){say("Select a picture layer on the disc first.");return}const s=PANO.get(l.key);s?pnPick(s.blob,s.name):pnPick(l.blob,(l.name||"picture").replace(/\.[^.]+$/,""))};
for(const id of["pnOut","pnIn","pnAng","pnThr","pnCon","pnBri"])$(id).oninput=()=>{if(id==="pnOut")pnKeepIn();pnUI()};
for(const id of["pnTop","pnWrap","pnSeam","pnMode"])$(id).onchange=()=>{pnKeepIn();pnUI()};
$("pnKeep").onchange=()=>{pnKeepIn();pnUI()};
$("pnReset").onclick=()=>{pnZone();pnSet(PNDEF);pnKeepIn();pnUI()};
$("pnMake").onclick=async()=>{if(!PN.img)return;const P=pnParams(),c=pnRender(P,12,PN.img),blob=await new Promise(r=>c.toBlob(r,"image/png")),img=await loadImg(blob);
  const props={img,blob,key:newKey(),w:2*P.rOut,cx:0,cy:0,rot:0,mirror:false,mode:P.mode,thr:P.thr,con:P.con,bri:P.bri,inv:false,clear:false,crop:null};
  const old=PN.fromLayer&&D.layers.includes(PN.fromLayer)?PN.fromLayer:null;
  if(old){Object.assign(old,props);PANO.set(old.key,{img:PN.img,blob:PN.blob,name:PN.name,params:P});select(old.id);changed()}
  else{const l=Object.assign({type:"image",name:"Panorama: "+PN.name+".png"},props);PANO.set(l.key,{img:PN.img,blob:PN.blob,name:PN.name,params:P});addLayer(l)}
  D.touched=true;$("dPano").close();log(`Panorama ring “${PN.name}”: ${P.rIn.toFixed(1)}–${P.rOut.toFixed(1)} mm, ${P.wrap}× around${P.seam==="mirror"?" (mirrored)":""}.`)};
$("tPano").onclick=pnOpen;$("mPano").onclick=()=>{dsCloseMenus();pnOpen()};

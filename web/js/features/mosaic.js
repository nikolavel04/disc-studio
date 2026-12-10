// Mosaic across discs.
"use strict";

// Tracks are circles, so a tile cut at any angle around the disc is the same as one cut at 3 o'clock, turned by
// that angle. Each tile is burned turned by the angle of its place; turned back after cutting, all tiles have their
// tracks the same way to the picture and catch the light alike.
const MZ={img:null,blob:null,name:"",key:null};
const mzN=()=>({cols:Math.max(1,Math.min(16,+$("mzCols").value||1)),rows:Math.max(1,Math.min(16,+$("mzRows").value||1))});
function mzMax(margin){const a=+$("rIn").value,R=+$("rMax").value;   // the largest square (with its margin) in the ring, one per quarter
  const A=1.25,B=2*a,C=a*a-R*R,T=(-B+Math.sqrt(B*B-4*A*C))/(2*A);return Math.max(5,Math.floor((T-2*margin)*10)/10)}
const mzLabel=(c,r)=>String.fromCharCode(65+r)+(c+1);
function mzCrop(cols,rows){const iw=MZ.img.naturalWidth,ih=MZ.img.naturalHeight,ar=cols/rows;let x0=0,y0=0,x1=1,y1=1;   // the picture cut to the mosaic's shape, centred
  if(iw/ih>ar){const w=ih*ar/iw;x0=(1-w)/2;x1=x0+w}else{const h=iw/ar/ih;y0=(1-h)/2;y1=y0+h}return[x0,y0,x1,y1]}
function mzUI(){const m=+$("mzMargin").value,mx=mzMax(m),sz=$("mzSize");sz.max=mx;if(+sz.value>mx)sz.value=mx;
  $("oMzSize").textContent=(+sz.value).toFixed(1)+" mm";$("oMzMargin").textContent=m.toFixed(1)+" mm";$("oMzCon").textContent=$("mzCon").value;$("oMzBri").textContent=$("mzBri").value;$("oMzThr").textContent=$("mzThr").value;
  const{cols,rows}=mzN(),n=cols*rows,discs=Math.ceil(n/4),s=+sz.value;
  $("mzSum").innerHTML="";const b=document.createElement("b"),d=document.createElement("div");
  b.textContent=MZ.img?`${n} tiles on ${discs} disc${discs>1?"s":""}`:"Choose a picture first";
  d.textContent=`Finished picture ${(cols*s/10).toFixed(1)} × ${(rows*s/10).toFixed(1)} cm (tiles ${s.toFixed(1)} mm; largest that fits this zone: ${mx.toFixed(1)} mm)`+(n%4?` · the last disc has ${n%4} tile${n%4>1?"s":""}`:"");
  $("mzSum").append(b,d);$("mzCreate").disabled=!MZ.img;
  const cv=$("mzPrev"),g=cv.getContext("2d");g.clearRect(0,0,300,300);if(!MZ.img)return;
  const[x0,y0,x1,y1]=mzCrop(cols,rows),iw=MZ.img.naturalWidth,ih=MZ.img.naturalHeight,sc=Math.min(300/cols,300/rows),W=cols*sc,H=rows*sc,ox=(300-W)/2,oy=(300-H)/2;
  g.drawImage(MZ.img,x0*iw,y0*ih,(x1-x0)*iw,(y1-y0)*ih,ox,oy,W,H);
  if($("mzPv").checked&&!document.body.classList.contains("colourmode"))mzBW(g,ox,oy,W,H);
  g.strokeStyle=$("mzPv").checked?"rgba(160,120,255,.75)":"rgba(255,210,122,.9)";g.lineWidth=1;
  for(let c=0;c<=cols;c++){g.beginPath();g.moveTo(ox+c*sc,oy);g.lineTo(ox+c*sc,oy+H);g.stroke()}for(let r=0;r<=rows;r++){g.beginPath();g.moveTo(ox,oy+r*sc);g.lineTo(ox+W,oy+r*sc);g.stroke()}
  g.font=`bold ${Math.max(9,Math.min(16,sc/4))}px sans-serif`;g.textAlign="center";g.textBaseline="middle";
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const t=mzLabel(c,r),x=ox+(c+.5)*sc,y=oy+(r+.5)*sc;g.fillStyle="rgba(0,0,0,.55)";g.fillText(t,x+1,y+1);g.fillStyle="#ffd27a";g.fillText(t,x,y)}}
for(const id of["mzCols","mzRows","mzSize","mzMargin","mzCon","mzBri","mzThr"])$(id).oninput=mzUI;$("mzMode").onchange=mzUI;
// the preview in black and white: the same contrast, brightness and picture mode the tiles get, on the light disc colours
function mzBW(g,ox,oy,W,H){const N=300,id=g.getImageData(0,0,N,N),d=id.data,n=N*N,gray=new Float32Array(n),foot=new Uint8Array(n),cls=new Uint8Array(n),
    con=1+(+$("mzCon").value)/100,bri=(+$("mzBri").value)*1.28;
  for(let y=Math.floor(oy);y<Math.min(N,Math.ceil(oy+H));y++)for(let x=Math.floor(ox);x<Math.min(N,Math.ceil(ox+W));x++){const i=y*N+x,j=i*4;foot[i]=1;
    let v=.299*d[j]+.587*d[j+1]+.114*d[j+2]+bri;gray[i]=(v-128)*con+128}
  dither({mode:$("mzMode").value,thr:+$("mzThr").value},gray,foot,cls,N);
  for(let i=0;i<n;i++)if(foot[i]){const j=i*4;if(cls[i]===1){d[j]=18;d[j+1]=16;d[j+2]=24}else{d[j]=205;d[j+1]=208;d[j+2]=218}}
  g.putImageData(id,0,0)}
$("mzPv").checked=(()=>{try{return localStorage.getItem("ds.mzPv")==="1"}catch(e){return false}})();
$("mzPv").onchange=()=>{try{localStorage.setItem("ds.mzPv",$("mzPv").checked?"1":"0")}catch(e){}mzUI()};
$("mzReset").onclick=()=>{$("mzCols").value=4;$("mzRows").value=4;$("mzMargin").value=1.2;$("mzSize").value=mzMax(1.2);$("mzFrame").value="corners";$("mzLabels").checked=true;
  $("mzMode").value="atk";$("mzThr").value=128;$("mzCon").value=20;$("mzBri").value=0;mzUI()};
$("tMosaic").onclick=()=>$("mMosaic").click();
{const s=$("mzMode");for(const[v,n]of DITHER_MODES){const o=document.createElement("option");o.value=v;o.textContent=n;s.appendChild(o)}s.value="atk"}
$("mzPick").onclick=()=>$("mzFile").click();
$("mzFile").onchange=async e=>{const f=e.target.files[0];e.target.value="";if(!f)return;try{MZ.img=await loadImg(f);MZ.blob=f;MZ.name=f.name;MZ.key=newKey();mzUI()}catch(err){say("Cannot open "+f.name)}};
$("mzUseSel").onclick=()=>{const l=selLayer()||D.layers.slice().reverse().find(x=>x.type==="image");if(!l||l.type!=="image"){say("Select a picture on the disc first.");return}
  MZ.img=l.img;MZ.blob=l.blob;MZ.name=l.name;MZ.key=l.key;$("mzCon").value=l.con||0;$("mzBri").value=l.bri||0;$("mzThr").value=l.thr==null?128:l.thr;if(l.mode)$("mzMode").value=l.mode;mzUI()};
$("mMosaic").onclick=()=>{if(D.mosaic){const m=D.mosaic;$("mzCols").value=m.cols;$("mzRows").value=m.rows;$("mzSize").value=m.s;$("mzMargin").value=m.margin;$("mzFrame").value=m.frame;
    $("mzLabels").checked=m.labels;$("mzMode").value=m.mode;$("mzThr").value=m.thr==null?128:m.thr;$("mzCon").value=m.con;$("mzBri").value=m.bri}
  else if(!MZ.img){const l=selLayer();if(l&&l.type==="image"){MZ.img=l.img;MZ.blob=l.blob;MZ.name=l.name;MZ.key=l.key}}
  $("dMosaic").showModal();mzUI()};
// the layers of one disc: up to four tiles (cropped, turned by their place), their cut guides and labels
function mzLayers(k){const m=D.mosaic,out=[],a=+$("rIn").value,T=m.s+2*m.margin,rc=a+T/2;
  for(let q=0;q<4;q++){const idx=k*4+q;if(idx>=m.cols*m.rows)break;const c=idx%m.cols,r=Math.floor(idx/m.cols),th=q*90,t=rad(th);
    const[x0,y0,x1,y1]=m.crop,fx=(x1-x0)/m.cols,fy=(y1-y0)/m.rows;
    out.push({type:"image",name:`Tile ${mzLabel(c,r)}`,img:MZ.img,blob:MZ.blob,key:MZ.key,cx:rc*Math.cos(t),cy:rc*Math.sin(t),rot:th,mirror:false,w:m.s,
      crop:[x0+c*fx,y0+r*fy,x0+(c+1)*fx,y0+(r+1)*fy],mode:m.mode,thr:m.thr==null?128:m.thr,con:m.con,bri:m.bri,inv:false,clear:false,frame:m.frame,frameW:.4,mosaicTile:mzLabel(c,r)});
    if(m.labels){const lr=a+T*.62,la=t-Math.atan2(T/2+4.5,lr);   // just beside its own tile, nearer to it than to the next one   // next to the tile, in the free part of the ring, turned like the tile
      out.push({type:"text",name:`Label ${mzLabel(c,r)}`,text:`${mzLabel(c,r)} ▲`,font:"sans-serif",custom:"",size:3.2,bold:true,italic:false,ink:"dark",color:"#000000",
        spacing:0,arc:false,arcR:45,flip:false,cx:lr*Math.cos(la),cy:lr*Math.sin(la),rot:th,mirror:false})}}
  return out}
function mzShow(k){const m=D.mosaic;m.disc=k;D.layers=[];D.sel=null;for(const l of mzLayers(k))Object.assign(l,{id:D.nextId++,visible:true}),D.layers.push(l);
  $("mzDisc").value=k;renderLayers();renderProps();changed()}
function mzBar(){const m=D.mosaic,bar=$("mosaicBar");bar.style.display=m?"":"none";if(!m)return;const s=$("mzDisc"),n=Math.ceil(m.cols*m.rows/4);s.innerHTML="";
  for(let k=0;k<n;k++){const o=document.createElement("option");o.value=k;const tiles=[];for(let q=0;q<4;q++){const i=k*4+q;if(i<m.cols*m.rows)tiles.push(mzLabel(i%m.cols,Math.floor(i/m.cols)))}
    o.textContent=`${k+1} · ${tiles.join(" ")}`;s.appendChild(o)}s.value=m.disc;$("mzOf").textContent=`of ${n}`}
$("mzCreate").onclick=async()=>{if(!MZ.img)return;
  if(D.layers.length&&!D.mosaic&&!await ask("The design on the disc is replaced by the mosaic's tiles (Undo brings it back).",{title:"Make the mosaic?",ok:"Make it"}))return;
  const{cols,rows}=mzN();D.mosaic={cols,rows,s:+$("mzSize").value,margin:+$("mzMargin").value,frame:$("mzFrame").value,labels:$("mzLabels").checked,
    mode:$("mzMode").value,thr:+$("mzThr").value,con:+$("mzCon").value,bri:+$("mzBri").value,crop:mzCrop(cols,rows),disc:0,name:MZ.name};
  $("dMosaic").close();mzBar();mzShow(0)};
$("mzDisc").onchange=()=>mzShow(+$("mzDisc").value);
$("mzEdit").onclick=()=>$("mMosaic").click();
$("mzLeave").onclick=async()=>{if(!await ask("The mosaic's tiles stay on the disc as ordinary layers.",{title:"Leave the mosaic?",ok:"Leave"}))return;D.mosaic=null;mzBar()};
// the map: the whole picture with its tiles, their labels, disc and place
function mzMapDraw(){const m=D.mosaic,cv=$("mzMapCv"),g=cv.getContext("2d"),N=720,pad=24;g.fillStyle="#111";g.fillRect(0,0,N,N);
  const sc=Math.min((N-2*pad)/m.cols,(N-2*pad)/m.rows),W=m.cols*sc,H=m.rows*sc,ox=(N-W)/2,oy=(N-H)/2,iw=MZ.img.naturalWidth,ih=MZ.img.naturalHeight,[x0,y0,x1,y1]=m.crop;
  g.globalAlpha=.75;g.drawImage(MZ.img,x0*iw,y0*ih,(x1-x0)*iw,(y1-y0)*ih,ox,oy,W,H);g.globalAlpha=1;
  const place=["3 o'clock","6 o'clock","9 o'clock","12 o'clock"];
  for(let r=0;r<m.rows;r++)for(let c=0;c<m.cols;c++){const i=r*m.cols+c,x=ox+c*sc,y=oy+r*sc;g.strokeStyle="#ffd27a";g.lineWidth=1.5;g.strokeRect(x,y,sc,sc);
    g.fillStyle="rgba(0,0,0,.6)";g.fillRect(x+3,y+3,Math.min(sc-6,110),Math.min(sc-6,36));g.fillStyle="#ffd27a";g.font=`bold ${Math.min(16,sc/4)}px sans-serif`;g.textAlign="left";g.textBaseline="top";
    g.fillText(mzLabel(c,r),x+7,y+6);g.fillStyle="#ddd";g.font=`${Math.min(11,sc/6)}px sans-serif`;g.fillText(`disc ${Math.floor(i/4)+1} · ${place[i%4]}`,x+7,y+6+Math.min(18,sc/3.6))}
  g.fillStyle="#999";g.font="12px sans-serif";g.textAlign="center";g.fillText(`${m.name||"mosaic"} · ${m.cols}×${m.rows} tiles of ${m.s.toFixed(1)} mm · ${(m.cols*m.s/10).toFixed(1)} × ${(m.rows*m.s/10).toFixed(1)} cm`,N/2,N-14)}
$("mzMap").onclick=()=>{mzMapDraw();$("dMzMap").showModal()};
$("mzMapDl").onclick=()=>$("mzMapCv").toBlob(b=>{const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="mosaic-map.png";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)});
// burning them all: disc after disc, asking for the next blank one in between
$("mzBurnAll").onclick=async()=>{const m=D.mosaic,n=Math.ceil(m.cols*m.rows/4);
  if(!await ask(`${n-m.disc} disc${n-m.disc>1?"s":""} from disc ${m.disc+1}: each is made and burned, and between them you are asked for the next blank disc.`,{title:"Burn the mosaic?",ok:"Start"}))return;
  m.burning=true;D.skipBurnAsk=true;makeImage(true)};
{const was=jobFinished;jobFinished=async j=>{const m=D.mosaic;
  if(m&&m.burning&&/picture/i.test(j.title||"")&&/burn/i.test(j.step||"")){const n=Math.ceil(m.cols*m.rows/4);
    if(j.status!=="ok"){m.burning=false;D.skipBurnAsk=false;return was(j)}
    if(m.disc+1>=n){m.burning=false;D.skipBurnAsk=false;await modal({title:"The mosaic is burned",icon:"done",ok:"Show the map",cancel:"Close",msg:`All ${n} discs are done. Cut the tiles along their guides, turn each so its ▲ points up, and lay them out as on the map.`}).then(x=>{if(x)$("mzMap").click()});return}
    const go=await modal({title:`Disc ${m.disc+1} of ${n} is burned`,icon:"disc",msg:`Take it out and put a blank disc in for disc ${m.disc+2}.`,ok:`Burn disc ${m.disc+2}`,cancel:"Stop here"});
    if(!go){m.burning=false;D.skipBurnAsk=false;return}
    mzShow(m.disc+1);setTimeout(()=>makeImage(true),300);return}
  return was(j)}}

// The eraser and crop tools, and test patterns.
"use strict";

(function(){
$("tErase").onclick=()=>setTool("erase");$("tCrop").onclick=()=>setTool("crop");
$("mToolErase").onclick=()=>setTool("erase");$("mToolCrop").onclick=()=>setTool("crop");
const baseOutput=applyOutput;applyOutput=()=>{baseOutput();if(D.tool!=="move")toolOptions()};
document.addEventListener("keydown",e=>{const t=e.target;if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.tagName==="SELECT"))return;
  if(document.querySelector("dialog[open]")||e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key.toLowerCase();
  if(k==="e")setTool("erase");else if(k==="c")setTool("crop");else if(e.key==="Escape"&&D.tool!=="move")setTool("move");
  else if(e.key==="Enter"&&D.tool==="crop")setTool("move");
  else if((e.key==="["||e.key==="]")&&(D.tool==="draw"||D.tool==="erase")){const key=D.tool==="draw"?"brush":"eraser";   // brush size, like Photoshop
    D[key]=Math.max(.2,Math.min(20,+(D[key]*(e.key==="]"?1.25:.8)).toFixed(2)));toolOptions()}});

// ---- test patterns: straight lines (and rings) inside the drawing zone, as a normal drawing layer
const PAT={crosses:{name:"Crosses",count:[2,48,8],size:["Cross size",2,30,10],rad:true},bigcross:{name:"Big cross"},
  grid:{name:"Grid",size:["Spacing",2,30,10]},spokes:{name:"Spokes",count:[4,72,24]},rings:{name:"Rings",count:[2,20,6]}};
let kind="crosses";
function patUI(){const d=PAT[kind],show=(id,on)=>{$(id).style.display=on?"":"none";$(id).nextElementSibling.style.display=on?"":"none";$(id).previousElementSibling.style.display=on?"":"none"};
  document.querySelectorAll(".patK").forEach(b=>b.classList.toggle("on",b.dataset.k===kind));
  show("pCount",!!d.count);if(d.count){$("pCount").min=d.count[0];$("pCount").max=d.count[1]}
  show("pSize",!!d.size);if(d.size){$("pSizeL").textContent=d.size[0];$("pSize").min=d.size[1];$("pSize").max=d.size[2]}
  show("pRad",!!d.rad);$("pRad").min=+$("rIn").value;$("pRad").max=+$("rMax").value;
  $("oLine").textContent=(+$("pLine").value).toFixed(1)+" mm";$("oCount").textContent=$("pCount").value;$("oSize").textContent=(+$("pSize").value).toFixed(1)+" mm";$("oRad").textContent=(+$("pRad").value).toFixed(1)+" mm";
  $("pZone").textContent=`${(+$("rIn").value).toFixed(1)}–${(+$("rMax").value).toFixed(1)} mm`}
document.querySelectorAll(".patK").forEach(b=>b.onclick=()=>{kind=b.dataset.k;const d=PAT[kind];if(d.count)$("pCount").value=d.count[2];if(d.size)$("pSize").value=d.size[3];patUI()});
for(const id of["pLine","pCount","pSize","pRad"])$(id).oninput=patUI;
$("mPattern").onclick=$("tPattern").onclick=()=>{$("pRad").value=((+$("rIn").value)+(+$("rMax").value))/2;$("pColour").value=D.color;$("pInk").value=D.pen;patUI();$("dPattern").showModal()};
function patternLines(kind,o){
  const a=o.rIn,b=o.rMax,S=[],seg=(x1,y1,x2,y2)=>S.push([[x1,y1],[x2,y2]]);
  if(kind==="crosses"){const h=o.size/2;for(let i=0;i<o.count;i++){const t=i/o.count*2*Math.PI-Math.PI/2,x=o.rad*Math.cos(t),y=o.rad*Math.sin(t),u=Math.cos(t),v=Math.sin(t);
    seg(x-u*h,y-v*h,x+u*h,y+v*h);seg(x+v*h,y-u*h,x-v*h,y+u*h)}}
  if(kind==="bigcross")for(const[u,v]of[[0,-1],[1,0],[0,1],[-1,0]])seg(u*a,v*a,u*b,v*b);
  if(kind==="spokes"){for(let i=0;i<o.count;i++){const t=i/o.count*2*Math.PI-Math.PI/2,u=Math.cos(t),v=Math.sin(t);seg(u*a,v*a,u*b,v*b)}
    // which way round: an arrow on the 12 o'clock spoke and a dot a quarter turn clockwise (3 o'clock), between two spokes
    const h=Math.min(3,(b-a)/6);seg(-h,-(b-h*1.6),0,-b);seg(h,-(b-h*1.6),0,-b);
    const t=Math.PI/o.count,rd=b-2*h,cx=rd*Math.cos(t),cy=rd*Math.sin(t),pts=[];for(let j=0;j<=24;j++){const q=j/24*2*Math.PI;pts.push([cx+h*.45*Math.cos(q),cy+h*.45*Math.sin(q)])}S.push(pts);
    const pts2=[];for(let j=0;j<=24;j++){const q=j/24*2*Math.PI;pts2.push([cx+h*.2*Math.cos(q),cy+h*.2*Math.sin(q)])}S.push(pts2)}
  if(kind==="grid"){const s=o.size;for(let c=-Math.floor(b/s)*s;c<=b;c+=s){if(Math.abs(c)>=b)continue;const yb=Math.sqrt(b*b-c*c);
      const parts=Math.abs(c)<a?[[Math.sqrt(a*a-c*c),yb]]:[[-yb,yb]];   // lines through the hole stop at the zone
      for(const[y1,y2]of parts){if(Math.abs(c)<a){seg(c,y1,c,y2);seg(c,-y1,c,-y2);seg(y1,c,y2,c);seg(-y1,c,-y2,c)}else{seg(c,y1,c,y2);seg(y1,c,y2,c)}}}}
  if(kind==="rings")for(let i=0;i<o.count;i++){const r=a+(b-a)*(i+.5)/o.count,pts=[];for(let j=0;j<=180;j++){const t=j/180*2*Math.PI;pts.push([r*Math.cos(t),r*Math.sin(t)])}S.push(pts)}
  return S}
$("pInsert").onclick=()=>{
  const o={rIn:+$("rIn").value,rMax:+$("rMax").value,count:+$("pCount").value,size:+$("pSize").value,rad:+$("pRad").value},line=+$("pLine").value;
  const pen=D.output==="colour"?"dark":$("pInk").value,color=$("pColour").value;
  D.draws++;addLayer({type:"draw",name:"Test pattern: "+PAT[kind].name,pattern:{kind,count:o.count,rIn:o.rIn,rMax:o.rMax},strokes:patternLines(kind,o).map(pts=>({pen,color,size:line,pts})),
    pen,color,brush:line,scale:1,cx:0,cy:0,rot:0,mirror:false});
  $("dPattern").close()};
})();

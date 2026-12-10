// Templates: mixtape, birthday, gift.
"use strict";

// ---- templates: text layers laid out on arcs
const TPL={t:"mixtape",v:{}};
const TPL_FORMS={
  mixtape:[["title","Title","text","Summer Mixtape"],["sub","Under the title","text","for Alex · "+new Date().getFullYear()],["tracks","Tracks (one per line)","area","Midnight City\nDreams\nSweater Weather\nRibs\nYoung Folks\nKids\nTake On Me\nDancing in the Dark\nHeat Waves\nSunflower"],
    ["numbers","Numbers","check",true],["font","Font","font","sans-serif"]],
  birthday:[["name","Name","text","Alex"],["age","Age","text","7"],["wish","Greeting","text","Happy Birthday"],["date","Date","text",new Date().toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"})],["stars","Stars","check",true],["font","Font","font","sans-serif"]],
  gift:[["to","For","text","Alex"],["msg","Dedication (one line each)","area","For all the songs we sang\nin the car with the windows down.\nThank you for every one of them."],["from","From","text","Sam"],["date","Date","text",new Date().toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"})],["hearts","Hearts","check",true],["font","Font","font","serif"]]};
const FONT_OPTS=[["sans-serif","Sans"],["serif","Serif"],["monospace","Mono"],["cursive","Script"],["fantasy","Fantasy"]];
function tplForm(){const f=$("tplForm");f.innerHTML="";const vals=TPL.v[TPL.t]||(TPL.v[TPL.t]={});
  for(const[key,label,kind,def]of TPL_FORMS[TPL.t]){if(vals[key]==null)vals[key]=def;const sp=document.createElement("span");sp.textContent=label;let el;
    if(kind==="area"){f.appendChild(sp);el=document.createElement("textarea");el.value=vals[key];el.oninput=()=>{vals[key]=el.value;tplDraw()};f.appendChild(el);continue}
    if(kind==="check"){el=document.createElement("label");const cb=document.createElement("input");cb.type="checkbox";cb.checked=!!vals[key];cb.onchange=()=>{vals[key]=cb.checked;tplDraw()};el.append(cb," show");f.append(sp,el,document.createElement("span"));continue}
    if(kind==="font"){el=document.createElement("select");for(const[v,n]of FONT_OPTS){const o=document.createElement("option");o.value=v;o.textContent=n;el.appendChild(o)}el.value=vals[key];el.onchange=()=>{vals[key]=el.value;tplDraw()}}
    else{el=document.createElement("input");el.type="text";el.value=vals[key];el.oninput=()=>{vals[key]=el.value;tplDraw()}}
    f.append(sp,el)}
  for(const b of $("tplPick").children)b.classList.toggle("on",b.dataset.t===TPL.t);tplDraw()}
const T_TXT=o=>Object.assign({type:"text",name:"Text",font:"sans-serif",custom:"",size:4,bold:false,italic:false,ink:"dark",color:"#000000",spacing:0,arc:true,arcR:40,flip:false,cx:0,cy:0,rot:0,mirror:false},o);
// arcs need room: a line of text on a circle of radius R fits in about 2.6·R of arc (150°)
function fitSize(text,R,size,font,bold,maxArc=Math.PI*.85){const g=document.createElement("canvas").getContext("2d");g.font=`${bold?"bold ":""}${size*10}px ${font}`;
  const w=g.measureText(text).width/10;return w>R*maxArc?Math.max(1.6,size*R*maxArc/w):size}
function tplLayers(){const v=TPL.v[TPL.t],rI=+$("rIn").value,rO=+$("rMax").value,band=rO-rI,font=v.font||"sans-serif",out=[];
  const arc=(text,R,size,o={})=>{if(!String(text||"").trim())return;const s=fitSize(text,R,size,font,o.bold,o.maxArc);out.push(T_TXT(Object.assign({name:text.slice(0,30),text,arcR:+R.toFixed(2),size:+s.toFixed(2),font},o)))};
  if(TPL.t==="mixtape"){const ts=String(v.tracks||"").split("\n").map(s=>s.trim()).filter(Boolean).map((s,i)=>v.numbers?`${i+1}. ${s}`:s);
    const tS=Math.min(7,band*.2),title=rO-tS*.75;arc(v.title,title,tS,{bold:true,spacing:.3});arc(v.sub,title-tS*.95,tS*.48,{italic:true});
    const ls=Math.max(2,Math.min(3.2,band/9)),step=ls*1.32;
    // read from the top down: under the title towards the hub, then on from the hub towards the rim ("Bottom arc")
    let rt=title-tS*.95-tS*.48-step*.9,i=0;
    while(i<ts.length&&rt-ls/2>=rI+.3){arc(ts[i],rt,ls*.92,{maxArc:Math.PI*.55});rt-=step;i++}
    let rb=rI+ls*.75;while(i<ts.length&&rb+ls/2<=rO-.3){arc(ts[i],rb,ls,{flip:true,maxArc:Math.PI*.7});rb+=step;i++}
    if(i<ts.length)log(`Template: ${ts.length-i} track${ts.length-i>1?"s do":" does"} not fit and ${ts.length-i>1?"are":"is"} left out.`)}
  else if(TPL.t==="birthday"){const tS=Math.min(7.5,band*.24),R=rO-tS*.75;arc(v.wish,R,tS,{bold:true,spacing:.4});
    arc(v.date,rO-tS*.35,tS*.45,{flip:true,italic:true});arc(v.name,rO-tS*.35-tS*1.15,tS*1.15,{bold:true,flip:true,spacing:.5});
    if(String(v.age||"").trim()){const mid=(rI+rO)/2;for(const s of[1,-1])out.push(T_TXT({arc:false,name:"Age",text:String(v.age).trim(),size:Math.min(14,band*.5),bold:true,cx:s*mid,cy:0,rot:0,font}))}
    if(v.stars){const mid=(rI+rO)/2;[[-60,.7],[-30,.45],[30,.45],[60,.7],[-120,.55],[120,.55],[-150,.4],[150,.4]].forEach(([a,s])=>{const rr=mid+(a%60===0?2:-3);
      out.push(T_TXT({arc:false,name:"Star",text:"★",size:Math.max(2.5,band*s*.25),cx:+(rr*Math.sin(a*Math.PI/180)).toFixed(2),cy:+(-rr*Math.cos(a*Math.PI/180)).toFixed(2),rot:a,font:"sans-serif"}))})}}
  else{const tS=Math.min(6.5,band*.2),R=rO-tS*.75;arc("For "+String(v.to||"").trim(),R,tS,{bold:true,italic:true,spacing:.2,font});
    const lines=String(v.msg||"").split("\n").map(s=>s.trim()).filter(Boolean),ls=Math.max(2.2,Math.min(3.6,band/8)),step=ls*1.4;
    const sign=[v.from?"— "+String(v.from).trim():"",String(v.date||"").trim()].filter(Boolean).join(" · ");
    // the lower half reads from the hub outwards: the dedication first, the signature last, at the rim
    const items=lines.map(t=>[t,ls,{flip:true,italic:true,maxArc:Math.PI*.75}]);if(sign)items.push([sign,ls*.8,{flip:true}]);
    const room=Math.max(1,Math.floor((band-ls)/step)+1),use=items.slice(0,room);if(items.length>room)log(`Template: ${items.length-room} line${items.length-room>1?"s do":" does"} not fit.`);
    use.forEach(([t,s,o],j)=>arc(t,rO-ls*.8-(use.length-1-j)*step,s,o));
    if(v.hearts){const mid=(rI+rO)/2;for(const s of[1,-1])out.push(T_TXT({arc:false,name:"Heart",text:"♥",size:Math.min(8,band*.28),cx:s*mid,cy:0,rot:0,font:"sans-serif"}))}}
  return out}
function tplDraw(){const cv=$("tplPrev"),g=cv.getContext("2d"),k=300/124,h=150;g.clearRect(0,0,300,300);
  g.fillStyle="#cdd0da";g.beginPath();g.arc(h,h,60*k,0,7);g.moveTo(h+7.5*k,h);g.arc(h,h,7.5*k,0,7,true);g.fill("evenodd");
  g.fillStyle="#4a505c";g.beginPath();g.arc(h,h,+$("rIn").value*k,0,7);g.moveTo(h+7.5*k,h);g.arc(h,h,7.5*k,0,7,true);g.fill("evenodd");
  g.strokeStyle="#7c5cd6aa";g.setLineDash([3,3]);g.beginPath();g.arc(h,h,+$("rMax").value*k,0,7);g.stroke();g.setLineDash([]);
  const c=document.createElement("canvas");c.width=c.height=600;const cg=c.getContext("2d"),kk=600/DISC;
  for(const l of tplLayers()){cg.save();paintLayer(cg,l,kk,300,false);cg.restore()}
  const id=cg.getImageData(0,0,600,600),d=id.data;for(let j=0;j<d.length;j+=4)if(d[j+3]>100){d[j]=18;d[j+1]=16;d[j+2]=24;d[j+3]=255}else d[j+3]=0;cg.putImageData(id,0,0);
  g.drawImage(c,h-60*k,h-60*k,120*k,120*k)}
function tplOpen(){$("dTemplates").showModal();tplForm()}
for(const b of $("tplPick").children)b.onclick=()=>{TPL.t=b.dataset.t;tplForm()};
$("tplMake").onclick=()=>{const ls=tplLayers();if(!ls.length){say("Fill in at least one line first.");return}
  if($("tplReplace").checked){if(D.mosaic){D.mosaic=null;if(typeof mzBar==="function")mzBar()}D.layers=[];D.sel=null}
  for(const l of ls)addLayer(l);D.touched=true;$("dTemplates").close();log(`Template “${TPL.t}”: ${ls.length} text layers.`)};
$("tTemplates").onclick=tplOpen;$("mTemplates").onclick=()=>{dsCloseMenus();tplOpen()};

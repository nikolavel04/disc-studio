// Our own windows instead of the browser's alert and confirm; windows that open, close and move on springs.
"use strict";

const ICONS={
  info:'<path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z"/><path d="M12 11v5.5M12 7.6v.1"/>',
  question:'<path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8 1c0 1.7-2.4 2.2-2.4 3.7M12 17v.1"/>',
  warn:'<path d="M10.3 4.2L2.8 17.4A2 2 0 0 0 4.5 20.4h15a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4.5M12 17v.1"/>',
  save:'<path d="M5 3h11l4 4v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 1-2z"/><path d="M8 3v5h7V3M7 21v-7h10v7"/>'};
function modal({title="Disc Studio",msg="",ok="OK",cancel="Cancel",danger=false,icon="info",input=null}={}){
  return new Promise(resolve=>{
    const d=$("dAsk"),yes=$("askYes"),no=$("askNo"),field=$("askField"),inp=$("askInput");let done=false;
    $("askTitle").textContent=title;$("askMsg").textContent=msg;$("askMsg").style.display=msg?"":"none";
    $("askIcon").className="askIcon"+(icon==="warn"||danger?" warn":"");
    $("askIcon").innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'+(ICONS[danger?"warn":icon]||ICONS.info)+'</svg>';
    yes.textContent=ok;yes.className="btn"+(danger?" danger-ok":"");no.textContent=cancel||"";no.style.display=cancel?"":"none";
    field.classList.toggle("on",!!input);
    if(input){$("askLabel").textContent=input.label||"";$("askSuffix").textContent=input.suffix||"";inp.value=input.value||""}
    const finish=v=>{if(done)return;done=true;d.close();resolve(v)};
    yes.onclick=()=>finish(input?inp.value:true);no.onclick=()=>finish(input?null:false);
    inp.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();yes.click()}};
    d.onclose=()=>{if(!done){done=true;resolve(input?null:false)}};
    d.showModal();setTimeout(()=>{if(input){inp.focus();inp.select()}else yes.focus()},30)})}
function ask(msg,o={}){return modal({title:o.title||"Please confirm",msg,ok:o.ok||"OK",cancel:o.cancel||"Cancel",danger:!!o.danger,icon:"question"})}
function say(msg,o={}){return modal({title:o.title||"Disc Studio",msg:String(msg),ok:"OK",cancel:null,icon:o.icon||(/fail|cannot|error|must|no /i.test(msg)?"warn":"info")})}
// ---------------------------------------------------------------- motion: windows open, close and move on springs
const Motion=(function(){
  const reduce=matchMedia("(prefers-reduced-motion: reduce)");
  // a spring turned into a CSS linear() easing: k stiffness, c damping (mass 1)
  function spring(k,c,v0=0){let x=0,v=v0,t=0;const dt=1/120,pts=[];let still=0;
    while(t<3){const a=-k*(x-1)-c*v;v+=a*dt;x+=v*dt;t+=dt;pts.push(x);if(Math.abs(x-1)<.0008&&Math.abs(v)<.01){if(++still>20)break}else still=0}
    const step=Math.max(1,Math.floor(pts.length/70)),s=[0];for(let i=step;i<pts.length;i+=step)s.push(+pts[i].toFixed(4));s.push(1);
    return{ease:"linear("+s.join(",")+")",ms:Math.round(t*1000)}}
  const ok=CSS.supports("animation-timing-function","linear(0, 1)");
  const S={open:ok?spring(260,19):{ease:"cubic-bezier(.18,.9,.28,1.12)",ms:420},bump:ok?spring(520,14):{ease:"ease-out",ms:300},
    menu:ok?spring(420,24):{ease:"cubic-bezier(.2,.8,.3,1)",ms:300}};
  document.documentElement.style.setProperty("--spring",S.menu.ease);
  // where the last click was: a window grows out of the button that opened it
  let lastDown=null;addEventListener("pointerdown",e=>{lastDown={x:e.clientX,y:e.clientY,t:performance.now()}},true);
  const stop=d=>{for(const a of d.getAnimations({subtree:true}))a.cancel()};
  function opened(d){if(reduce.matches)return;stop(d);
    const r=d.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
    let dx=0,dy=18;if(lastDown&&performance.now()-lastDown.t<900){dx=(lastDown.x-cx)*.42;dy=(lastDown.y-cy)*.42}
    d.animate([{transform:`translate(${dx}px,${dy}px) scale(.78)`},{transform:"none"}],{duration:S.open.ms,easing:S.open.ease});
    d.animate([{opacity:0,filter:"blur(8px) saturate(.6)"},{opacity:1,filter:"none"}],{duration:230,easing:"cubic-bezier(.2,.7,.3,1)"});
    try{d.animate([{opacity:0,backdropFilter:"blur(0px)"},{opacity:1,backdropFilter:"blur(2px)"}],{duration:300,easing:"ease-out",pseudoElement:"::backdrop"})}catch(e){}
    const body=d.querySelector(".db");if(body)[...body.children].slice(0,9).forEach((c,i)=>
      c.animate([{opacity:0,transform:"translateY(10px)"},{opacity:1,transform:"none"}],{duration:420,delay:70+i*28,easing:S.menu.ease,fill:"backwards"}))}
  for(const m of["showModal","show"]){const f=HTMLDialogElement.prototype[m];
    HTMLDialogElement.prototype[m]=function(...a){const was=this.open;f.apply(this,a);if(!was)opened(this)}}
  const close=HTMLDialogElement.prototype.close;
  HTMLDialogElement.prototype.close=function(v){
    if(!this.open||this.dataset.closing)return;if(reduce.matches)return close.call(this,v);
    this.dataset.closing="1";this.style.pointerEvents="none";stop(this);
    const cs=getComputedStyle(this).transform,from=cs==="none"?"none":cs;
    const a=this.animate([{transform:from,opacity:1,filter:"none"},{transform:"translateY(10px) scale(.9)",opacity:0,filter:"blur(6px)"}],{duration:190,easing:"cubic-bezier(.4,0,.9,.6)",fill:"forwards"});
    try{this.animate([{opacity:1},{opacity:0}],{duration:200,easing:"ease-in",fill:"forwards",pseudoElement:"::backdrop"})}catch(e){}
    const done=()=>{if(!this.dataset.closing)return;delete this.dataset.closing;this.style.pointerEvents="";close.call(this,v);stop(this);this.style.transform=""};
    a.finished.then(done,done);setTimeout(done,400)};
  document.querySelectorAll("dialog").forEach(d=>{d.addEventListener("cancel",e=>{e.preventDefault();d.close()});
    // a press on the backdrop (outside the window) closes it on release; remembered here, so a drag that starts
    // inside (a slider, a text selection) and ends outside does not close it
    d.addEventListener("pointerdown",e=>{const r=d.getBoundingClientRect();
      d._downOut=e.target===d&&!(e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom)},true)});
  return{spring,S,reduce}})();



const $=id=>document.getElementById(id);
const S={geos:[],files:{},tools:{},busy:false};
// the chosen calibration is remembered per media (DVD, CD), so a reload keeps it
{let geo=null;Object.defineProperty(S,"geo",{enumerable:true,get:()=>geo,set:v=>{geo=v;if(v)try{localStorage.setItem("ds.geo."+(typeof D!=="undefined"?D.media:"dvd"),v)}catch(e){}}})}
const SPEEDS=[["auto","auto"],[2770,"2x (2770)"],[5540,"4x (5540)"],[8310,"6x (8310)"],[11080,"8x (11080)"],[16620,"12x (16620)"],[22160,"16x (22160)"]];
for(const id of ["tSpeed","gSpeed"]){const s=$(id);for(const[v,t]of SPEEDS){const o=document.createElement("option");o.value=v;o.textContent=t;s.appendChild(o)}}
try{const v=localStorage.getItem("ds.speed");if(v){$("tSpeed").value=v;$("gSpeed").value=v}}catch(e){}
$("tSpeed").onchange=()=>{$("gSpeed").value=$("tSpeed").value;try{localStorage.setItem("ds.speed",$("tSpeed").value)}catch(e){}};

async function api(path,opt){
  const r=await fetch(path,Object.assign({credentials:"same-origin"},opt||{}));
  let j=null;try{j=await r.json()}catch(e){}
  if(!r.ok)throw new Error((j&&j.error)||("HTTP "+r.status));
  return j;
}
async function run(action,params){
  try{await api("/api/run",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(Object.assign({action},params||{}))});
    logPos=0;$("log").textContent=[D.filesNote,D.note].filter(Boolean).map(m=>"[Disc Studio] "+m+"\n").join("");D.note=D.filesNote=null;pollJob();return true}
  catch(e){say("Cannot start: "+e.message);return false}
}
const fmtSize=b=>(b/1e9).toFixed(2)+" GB";
const fmtTime=t=>new Date(t*1000).toLocaleString();
function fmtDur(s){if(s==null)return"";s=Math.max(0,Math.round(s));const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return(h?h+":"+String(m).padStart(2,"0"):m)+":"+String(x).padStart(2,"0")}

// Window sizes, draggable windows, context menus.
"use strict";

(function(){
function sizeGl(){const w=$("work").getBoundingClientRect(),s=Math.floor(Math.min(w.width,w.height)*.94);if(s>0){$("gl").style.width=s+"px";$("gl").style.height=s+"px"}}
sizeGl();window.addEventListener("resize",()=>{sizeGl();if(D.view!=="edit")realDraw()});
const baseView=setView;setView=async vw=>{sizeGl();await baseView(vw)};

// ---- windows move by their title bar, like real windows
// windows are carried on a spring: they follow the pointer with a little lag, hang and swing from where you hold them,
// lift while carried and glide to rest when let go
document.querySelectorAll("dialog").forEach(d=>{const h=d.querySelector(".dh");
  let st=null,raf=0;
  const bounds=(x,y,w)=>[Math.max(-w+90,Math.min(innerWidth-90,x)),Math.max(0,Math.min(innerHeight-44,y))];
  function frame(now){const s=st;if(!s){raf=0;return}const dt=Math.min(.05,(now-(s.t||now))/1000)||1/60;s.t=now;
    const K=s.held?1400:300,C=s.held?75:35;   // stiff while held, softer glide after
    for(let left=dt;left>1e-6;left-=1/240){const h_=Math.min(1/240,left);   // small steps keep a stiff spring stable on slow frames
      for(const ax of["x","y"]){const a=K*(s.target[ax]-s.pos[ax])-C*s.vel[ax];s.vel[ax]+=a*h_;s.pos[ax]+=s.vel[ax]*h_}}
    {const[bx,by]=bounds(s.pos.x,s.pos.y,d.offsetWidth);if(bx!==s.pos.x){s.pos.x=bx;s.vel.x*=-.3}if(by!==s.pos.y){s.pos.y=by;s.vel.y*=-.3}}
    const tilt=s.held?Math.max(-.8,Math.min(.8,s.vel.x*.0008)):0;s.tilt+=(tilt-s.tilt)*Math.min(1,dt*8);   // barely a lean, no swinging
    s.lift+=((s.held?1:0)-s.lift)*Math.min(1,dt*12);
    d.style.left=s.pos.x+"px";d.style.top=s.pos.y+"px";
    d.style.transform=`rotate(${s.tilt.toFixed(3)}deg) scale(${(1+.006*s.lift).toFixed(4)})`;
    const moving=Math.hypot(s.target.x-s.pos.x,s.target.y-s.pos.y)>.3||Math.hypot(s.vel.x,s.vel.y)>4||Math.abs(s.tilt)>.03||s.lift>.002;
    if(s.held||moving)raf=requestAnimationFrame(frame);else{d.style.transform="";d.style.transformOrigin="";st=null;raf=0}}
  h.addEventListener("pointerdown",e=>{if(e.button!==0||e.target.closest("button,a,input,select,textarea"))return;
    const r=d.getBoundingClientRect();for(const a of d.getAnimations())a.finish();
    if(!d.classList.contains("moved")){d.classList.add("moved");d.style.left=r.left+"px";d.style.top=r.top+"px"}
    const pos=st?st.pos:{x:parseFloat(d.style.left),y:parseFloat(d.style.top)};
    st={held:true,pid:e.pointerId,off:{x:e.clientX-pos.x,y:e.clientY-pos.y},pos:{...pos},target:{...pos},vel:st?st.vel:{x:0,y:0},tilt:st?st.tilt:0,lift:st?st.lift:0,t:0,hist:[]};
    d.style.transformOrigin=`${st.off.x}px ${st.off.y}px`;d.classList.add("lifted");h.setPointerCapture(e.pointerId);e.preventDefault();
    if(Motion.reduce.matches){st.reduce=true}else if(!raf)raf=requestAnimationFrame(frame)});
  h.addEventListener("pointermove",e=>{const s=st;if(!s||!s.held||e.pointerId!==s.pid)return;
    const w=d.offsetWidth,[x,y]=bounds(e.clientX-s.off.x,e.clientY-s.off.y,w);s.target={x,y};
    s.hist.push([performance.now(),e.clientX,e.clientY]);if(s.hist.length>6)s.hist.shift();
    if(s.reduce){d.style.left=x+"px";d.style.top=y+"px";s.pos={x,y}}});
  const drop=e=>{const s=st;if(!s||!s.held||e.pointerId!==s.pid)return;s.held=false;d.classList.remove("lifted");
    if(s.reduce){st=null;return}
    // throw: keep going a little in the direction you let go, then settle inside the window
    const H=s.hist,n=H.length;if(n>=2&&performance.now()-H[n-1][0]<80){const dt=Math.max(16,H[n-1][0]-H[0][0])/1000,vx=(H[n-1][1]-H[0][1])/dt,vy=(H[n-1][2]-H[0][2])/dt;
      const[x,y]=bounds(s.target.x+vx*.06,s.target.y+vy*.06,d.offsetWidth);s.target={x,y}}
    if(!raf)raf=requestAnimationFrame(frame)};
  h.addEventListener("pointerup",drop);h.addEventListener("pointercancel",drop);
  d.addEventListener("close",()=>{cancelAnimationFrame(raf);raf=0;st=null;d.classList.remove("moved","lifted");d.style.left=d.style.top=d.style.transform=d.style.transformOrigin=""})});

// ---- our own right-click menu, with what makes sense where you click
const box=document.createElement("div");box.id="ctx";document.body.appendChild(box);
function hide(){box.classList.remove("open")}
function show(x,y,items){
  box.innerHTML="";
  for(const it of items){if(!it)continue;
    if(it==="-"){const s=document.createElement("div");s.className="sep";box.appendChild(s);continue}
    if(it.title){const t=document.createElement("div");t.className="lbl";t.textContent=it.title;box.appendChild(t);continue}
    const b=document.createElement("button");b.className="mi"+(it.on?" on":"");b.disabled=!!it.disabled;b.append(it.label);
    if(it.k){const k=document.createElement("span");k.className="k";k.textContent=it.k;b.appendChild(k)}
    b.onclick=()=>{hide();it.fn()};box.appendChild(b)}
  while(box.lastChild&&box.lastChild.className==="sep")box.lastChild.remove();
  box.classList.add("open");const r=box.getBoundingClientRect();
  box.style.left=Math.min(x,innerWidth-r.width-4)+"px";box.style.top=Math.min(y,innerHeight-r.height-4)+"px"}
window.showCtx=show;
document.addEventListener("pointerdown",e=>{if(!e.target.closest("#ctx"))hide()});
document.addEventListener("keydown",e=>{if(e.key==="Escape")hide()});
window.addEventListener("blur",hide);
const click=id=>()=>$(id).click();
function layerItems(l){const im=l.type==="image",dr=l.type==="draw",arc=l.type==="text"&&l.arc;
  return[{title:l.name},undoItems[0](),undoItems[1](),"-",
    {label:"Duplicate",k:"Ctrl+J",fn:click("mDup")},{label:"Delete",k:"Del",fn:click("mDel")},{label:l.visible?"Hide":"Show",fn:click("mHide")},"-",
    {label:"Bring forward",k:"Ctrl+]",fn:click("mUp"),disabled:D.layers.indexOf(l)===D.layers.length-1},{label:"Send backward",k:"Ctrl+[",fn:click("mDown"),disabled:D.layers.indexOf(l)===0},"-",
    arc?null:{label:"Radial: top towards the centre",on:l.radial==="in",fn:click("mRadIn")},arc?null:{label:"Radial: top towards the rim",on:l.radial==="out",fn:click("mRadOut")},
    arc?null:{label:"Radial: off",on:!l.radial,fn:click("mRadOff")},"-",
    im?{label:"Fit picture",fn:click("mFit")}:null,im?{label:"Fill with picture",fn:click("mFill")}:null,
    {label:"Centre",fn:click("mCentre")},{label:"Rotation 0°",fn:click("mRot0")},
    dr?"-":null,dr?{label:"Draw on it",k:"B",fn:()=>{select(l.id);$("tDraw").click()}}:null,
    l.type==="text"?"-":null,l.type==="text"?{label:"Edit text",fn:()=>{const t=document.querySelector("#props textarea");if(t){t.focus();t.select()}}}:null]}
const newItems=()=>[{label:"New image…",fn:click("mAddImg")},{label:"New text",fn:click("mAddText")},{label:"New drawing",fn:click("mAddDraw")}];
const undoItems=[()=>({label:"Undo",k:"Ctrl+Z",fn:click("mUndo"),disabled:$("mUndo").disabled}),()=>({label:"Redo",k:"Ctrl+Shift+Z",fn:click("mRedo"),disabled:$("mRedo").disabled})];
function canvasItems(){return[undoItems[0](),undoItems[1](),"-",...newItems(),{label:"Insert test pattern…",fn:click("mPattern")},"-",
  {label:"Zoom in",k:"Ctrl++",fn:click("bZoomIn")},{label:"Zoom out",k:"Ctrl+−",fn:click("bZoomOut")},{label:"Reset view",k:"Ctrl+0",fn:click("bViewReset")},"-",
  {label:"Real preview",k:"2",fn:()=>setView("real")},{label:"3D",k:"3",fn:()=>setView("3d")},"-",
  {label:"Export preview image…",fn:click("mExport")},D.output==="colour"?{label:"Convert colours",fn:click("bConvert"),disabled:$("bConvert").disabled}:null]}
function viewItems(){return[{label:"Back to editing",k:"1",fn:()=>setView("edit")},
  D.view==="3d"?{label:"Real preview (flat)",k:"2",fn:()=>setView("real")}:{label:"3D",k:"3",fn:()=>setView("3d")},"-",
  {label:"Reset pose",fn:click("rPose")},{label:"Orbit",on:$("rOrbit").checked,fn:()=>{$("rOrbit").checked=!$("rOrbit").checked;$("rOrbit").onchange()}},
  {label:"Photo colours",on:$("rPhoto").checked,fn:()=>{$("rPhoto").checked=!$("rPhoto").checked;realDraw()}},"-",
  {label:"Export image…",fn:click("mExport")}]}
function copyText(t){if(navigator.clipboard&&window.isSecureContext)return navigator.clipboard.writeText(t);
  const a=document.createElement("textarea");a.value=t;document.body.appendChild(a);a.select();try{document.execCommand("copy")}finally{a.remove()}}
document.addEventListener("contextmenu",e=>{
  const t=e.target;if(t.closest("input,textarea,select"))return;   // fields keep the browser's own menu (copy, paste)
  e.preventDefault();if(!t.closest("#app"))return;
  let items;
  if(t===$("cv")){const id=hitTest(e);if(id){if(id!==D.sel){select(id);draw()}items=layerItems(selLayer())}else items=canvasItems()}
  else if(t===$("gl"))items=viewItems();
  else if(t.closest("#layers")){const row=t.closest(".layer"),rows=[...$("layers").querySelectorAll(".layer")];const i=row?rows.indexOf(row):-1;
    const l=i>=0?D.layers[D.layers.length-1-i]:null;if(l){select(l.id);draw();items=layerItems(l)}else items=newItems()}
  else if(t.closest("#pConsole"))items=[{label:"Copy log",fn:()=>copyText($("log").textContent)},{label:"Clear log",fn:()=>{$("log").textContent=""}},"-",
    {label:"Fold console",fn:()=>$("pConsole").classList.add("shut")},{label:"Close console",fn:()=>Panels.hide("pConsole")},{label:"Cancel the job",fn:click("bCancel"),disabled:$("bCancel").disabled}];
  else if(t.closest("#pLayers"))items=newItems();
  else if(t.closest("#work"))items=D.view==="edit"?canvasItems():viewItems();
  else items=[undoItems[0](),undoItems[1](),"-",{label:"Save…",k:"Ctrl+S",fn:click("bSave")},{label:"Open…",k:"Ctrl+O",fn:click("bOpen")},"-",{label:"Keyboard and mouse",fn:click("mKeys")}];
  show(e.clientX,e.clientY,items)});
})();

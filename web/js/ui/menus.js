// Menus, windows, panels and keyboard shortcuts.
"use strict";

// ================================================ menus, modals, panels, shortcuts
(function(){
const body=document.body;
// ---- menu bar: click opens, hovering moves between open menus, click outside or Esc closes
const menus=[...document.querySelectorAll("#menubar .menu")];let menuOpen=false;
function closeMenus(){menus.forEach(m=>m.classList.remove("open"));menuOpen=false}
menus.forEach(m=>{const t=m.querySelector(".mt");
  t.addEventListener("click",e=>{e.stopPropagation();const was=m.classList.contains("open");closeMenus();if(!was){m.classList.add("open");menuOpen=true;syncMenus()}});
  t.addEventListener("mouseenter",()=>{if(menuOpen&&!m.classList.contains("open")){closeMenus();m.classList.add("open");menuOpen=true;syncMenus()}});
  m.querySelector(".dd").addEventListener("click",e=>{if(e.target.closest(".mi"))closeMenus()})});
document.addEventListener("click",e=>{if(!e.target.closest("#menubar"))closeMenus()});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeMenus()});

// ---- modals
const open=(id,tab)=>{const d=$(id);if(!d.open)d.showModal();if(tab)showTab(d,tab);else if(d.querySelector(".tabs"))showTab(d,(d.querySelector(".tab.on")||d.querySelector(".tab")).dataset.tab)};
document.querySelectorAll("dialog").forEach(d=>{
  d.addEventListener("click",e=>{if(e.target.closest("[data-close]")){d.close();return}
    if(e.target===d&&d._downOut){const r=d.getBoundingClientRect();if(!(e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom))d.close()}d._downOut=false});
  d.querySelectorAll(".tab").forEach(t=>t.addEventListener("click",()=>showTab(d,t.dataset.tab)))});
// Tabs: the panes are stacked in one grid cell, so the window is always as big as the largest one, without
// measuring anything (no jumps, no scrollbars); a pill slides behind the chosen tab, stretching as it goes.
function tabStack(d){if(d._stack)return d._stack;const panes=[...d.querySelectorAll(".tp")];if(!panes.length)return null;
  const st=document.createElement("div");st.className="tpStack";panes[0].before(st);panes.forEach(p=>st.appendChild(p));return d._stack=st}
function tabPill(d,animate){const tabs=d.querySelector(".tabs"),on=tabs&&tabs.querySelector(".tab.on");if(!on)return;
  let pill=tabs.querySelector(".tabPill");if(!pill){pill=document.createElement("span");pill.className="tabPill";tabs.prepend(pill);animate=false}
  const x1=on.offsetLeft,w1=on.offsetWidth,x0=parseFloat(pill.style.left)||x1,w0=parseFloat(pill.style.width)||w1;
  pill.style.left=x1+"px";pill.style.width=w1+"px";pill.style.top=on.offsetTop+"px";pill.style.height=on.offsetHeight+"px";
  if(animate&&!(window.Motion&&Motion.reduce.matches)&&(x0!==x1||w0!==w1)){const lo=Math.min(x0,x1),hi=Math.max(x0+w0,x1+w1);
    pill.animate([{left:x0+"px",width:w0+"px"},{left:(x1>x0?x0+ (hi-lo-w0)*.15:lo)+"px",width:(hi-lo)*.82+"px",offset:.45},{left:x1+"px",width:w1+"px"}],
      {duration:520,easing:window.Motion?Motion.S.menu.ease:"cubic-bezier(.2,.8,.3,1)"})}}
function showTab(d,id){const tabs=[...d.querySelectorAll(".tab")],from=tabs.findIndex(t=>t.classList.contains("on")),to=tabs.findIndex(t=>t.dataset.tab===id);
  tabStack(d);const prev=d.querySelector(".tp.on"),pane=d.querySelector("#"+id);
  tabs.forEach(t=>t.classList.toggle("on",t.dataset.tab===id));d.querySelectorAll(".tp").forEach(p=>p.classList.toggle("on",p.id===id));
  tabPill(d,from>=0&&d.open);
  if(pane&&prev&&prev!==pane&&d.open&&!(window.Motion&&Motion.reduce.matches)){const dir=to>from?1:-1,e=window.Motion?Motion.S.menu.ease:"ease-out";
    prev.classList.add("leaving");const out=prev.animate([{opacity:1,transform:"none"},{opacity:0,transform:`translateX(${-dir*28}px)`}],{duration:200,easing:"cubic-bezier(.4,0,1,1)"});
    out.finished.then(()=>prev.classList.remove("leaving"),()=>prev.classList.remove("leaving"));
    pane.animate([{opacity:0,transform:`translateX(${dir*28}px)`},{opacity:1,transform:"none"}],{duration:420,delay:60,easing:e,fill:"backwards"})}}
window.tabSize=()=>{};window.tabStack=tabStack;
$("mCalList").onclick=()=>open("dCal","tCalList");$("mCalRnd").onclick=()=>open("dCal","tCalRnd");
$("mCalTiming").onclick=()=>open("dCal","tCalTiming");$("mCalGeo").onclick=()=>open("dCal","tCalGeo");
$("optCal").onclick=()=>open("dCal","tCalList");
$("mColourSet").onclick=()=>open("dColour");$("mBurnSet").onclick=()=>open("dBurn");
$("mKeys").onclick=()=>open("dKeys");$("mAbout").onclick=()=>open("dAbout");
// a job started from a modal: close it so the console is in view
["bRndMake","bRndBurn","bRndBoth","bTiming","bGeo"].forEach(id=>$(id).addEventListener("click",()=>setTimeout(()=>{if(S.busy)$("dCal").close()},400)));

// ---- side panels fold on their header
document.querySelectorAll(".pnl>.ph").forEach(h=>h.addEventListener("click",e=>{if(!e.target.closest("button"))h.parentElement.classList.toggle("shut")}));


// ---- views: the whole page gets the "real" class, so the light panel shows and edit-only parts hide
const baseSetView=setView;const names={edit:"Edit",real:"Real preview","3d":"3D"};
setView=async vw=>{await baseSetView(vw);body.classList.toggle("real",D.view!=="edit");
  $("tEdit").classList.toggle("on",D.view==="edit");$("tReal").classList.toggle("on",D.view==="real");$("t3d").classList.toggle("on",D.view==="3d");
  $("statusView").textContent=names[D.view];draw()};
$("vEdit").onclick=()=>setView("edit");$("vReal").onclick=()=>setView("real");$("v3d").onclick=()=>setView("3d");
$("tEdit").onclick=()=>setView("edit");$("tReal").onclick=()=>setView("real");$("t3d").onclick=()=>setView("3d");
$("tEdit").classList.add("on");$("vEdit").classList.add("on");
$("sZoomIn").onclick=()=>$("bZoomIn").click();$("sZoomOut").onclick=()=>$("bZoomOut").click();

// ---- checkable menu items mirror their settings
function syncMenus(){
  $("mOrig").classList.toggle("on",$("orig").checked);$("mConv").classList.toggle("on",$("cShowConv").checked);
  $("mBW").classList.toggle("on",D.output==="bw");$("mColour").classList.toggle("on",D.output==="colour");
  for(const[m,id]of[["mConsole","pConsole"],["mPanProps","pProps"],["mPanLayers","pLayers"],["mPanLight","pLight"]])$(m).classList.toggle("on",!$(id).classList.contains("gone"));
  const l=selLayer();for(const id of["mDup","mDel","mHide","mUp","mDown","mRadIn","mRadOut","mRadOff","mCentre","mRot0"])$(id).disabled=!l;
  for(const id of["mFit","mFill"])$(id).disabled=!l||l.type!=="image";
  if(l){$("mRadIn").classList.toggle("on",l.radial==="in");$("mRadOut").classList.toggle("on",l.radial==="out");$("mRadOff").classList.toggle("on",!l.radial)}
  $("mConvert").disabled=$("bConvert").disabled}
$("mOrig").onclick=()=>{$("orig").checked=!$("orig").checked;draw()};
$("mConv").onclick=()=>{$("cShowConv").checked=!$("cShowConv").checked;draw()};
$("mBW").onclick=()=>{D.output="bw";applyOutput()};$("mColour").onclick=()=>{D.output="colour";applyOutput()};
$("mConvert").onclick=()=>$("bConvert").click();

// ---- layer commands
const L=()=>selLayer();
const moveLayer=d=>{const l=L();if(!l)return;const i=D.layers.indexOf(l),j=i+d;if(j<0||j>=D.layers.length)return;D.layers.splice(i,1);D.layers.splice(j,0,l);renderLayers();changed()};
$("mAddImg").onclick=()=>$("picFile").click();$("mAddText").onclick=()=>$("bAddText").click();$("mAddDraw").onclick=()=>$("bAddDraw").click();
$("mDup").onclick=()=>{if(L())duplicate(L())};$("mDel").onclick=()=>{if(L())removeLayer(L())};
$("mHide").onclick=()=>{const l=L();if(l){l.visible=!l.visible;renderLayers();changed()}};
$("mUp").onclick=()=>moveLayer(1);$("mDown").onclick=()=>moveLayer(-1);

const radial=v=>{const l=L();if(!l)return;l.radial=v;if(v)radialize(l);renderProps();draw()};
$("mRadIn").onclick=()=>radial("in");$("mRadOut").onclick=()=>radial("out");$("mRadOff").onclick=()=>radial("");
$("mFit").onclick=()=>{const l=L();if(l&&l.type==="image"){fitImage(l,false);draw()}};$("mFill").onclick=()=>{const l=L();if(l&&l.type==="image"){fitImage(l,true);draw()}};
$("mCentre").onclick=()=>{const l=L();if(l){l.cx=0;l.cy=0;draw()}};$("mRot0").onclick=()=>{const l=L();if(l){l.rot=0;manualRotate(l);draw()}};

// ---- file commands
$("mNew").onclick=async()=>{if(D.layers.length&&!await ask("The current design will be replaced. Save it first if you need it.",{title:"Start a new design?",ok:"New design"}))return false;
  D.layers=[];D.sel=null;D.nextId=1;D.draws=0;D.touched=true;D.projName="";C.sig=null;renderLayers();renderProps();draw();$("projInfo").textContent="new design";return true};
$("mExport").onclick=()=>{let c=$("cv");if(D.view!=="edit"){realDraw();c=$("gl")}
  c.toBlob(b=>{if(!b){say("Cannot export this view.");return}const a=document.createElement("a");a.href=URL.createObjectURL(b);
    a.download=(D.projName||"disc-design")+"-"+(D.view==="edit"?"edit":D.view==="3d"?"3d":"preview")+".png";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)},"image/png")};
idbGet("autosave").then(s=>{if(s&&s.layers){const m=$("mRestore");m.disabled=false;m.innerHTML=`Restore last design<span class="k">${new Date(s.at).toLocaleString()}</span>`;
  m.onclick=async()=>{const cur=await idbGet("autosave");if(D.layers.length&&!await ask("The current design will be replaced by the one saved automatically.",{title:"Restore the last design?",ok:"Restore"}))return;
    try{await openProject(await readZip(cur.zip));$("projInfo").textContent="restored"}catch(e){say("Cannot restore: "+e.message)}}}}).catch(()=>{});

// ---- the calibration in use, on the option bar
const baseRenderGeos=renderGeos;renderGeos=()=>{baseRenderGeos();const g=geoSel();$("optCal").textContent=g?(g.label||g.name):"none — choose…";$("optCal").title=g?g.name:""};
renderGeos();

// ---- keyboard shortcuts (not while typing)
document.addEventListener("keydown",e=>{
  const t=e.target;if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.tagName==="SELECT"))return;if(document.querySelector("dialog[open]"))return;
  const c=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();
  if(c&&k==="s"){e.preventDefault();$("bSave").click()}
  else if(c&&k==="o"){e.preventDefault();$("bOpen").click()}
  else if(c&&k==="j"){e.preventDefault();$("mDup").click()}
  else if(c&&e.key==="]"){e.preventDefault();moveLayer(1)}
  else if(c&&e.key==="["){e.preventDefault();moveLayer(-1)}
  else if(c&&(e.key==="+"||e.key==="=")){e.preventDefault();$("bZoomIn").click()}
  else if(c&&e.key==="-"){e.preventDefault();$("bZoomOut").click()}
  else if(c&&e.key==="0"){e.preventDefault();$("bViewReset").click()}
  else if(!c&&!e.altKey&&k==="v")setTool("move");
  else if(!c&&!e.altKey&&k==="b")$("tDraw").click();
  else if(!c&&!e.altKey&&e.key==="1")setView("edit");
  else if(!c&&!e.altKey&&e.key==="2")setView("real");
  else if(!c&&!e.altKey&&e.key==="3")setView("3d")});

// ---- the console reports a running job in its header even when folded
const baseUpdate=updateButtons;updateButtons=()=>{baseUpdate();$("consoleState").textContent=S.busy?"● running":"";syncMenus()};
window.addEventListener("resize",()=>draw());
})();

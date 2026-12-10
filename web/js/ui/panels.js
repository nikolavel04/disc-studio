// Panels: hidden, reordered, detached and docked.
"use strict";

const Panels=(function(){
  const side=$("side"),ids=["pLight","pProps","pLayers","pConsole"],KEY="ds.panels";
  const SV='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">';
  const IC={out:SV+'<path d="M14 4h6v6"/><path d="M20 4l-8 8"/><path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/></svg>',
    dock:SV+'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/><path d="M10 9l-3 3 3 3"/></svg>',
    x:SV+'<path d="M6 6l12 12M18 6L6 18"/></svg>'};
  const mark=document.createElement("div");mark.id="dockMark";document.body.appendChild(mark);
  const ghost=document.createElement("div");ghost.id="sideGhost";document.body.appendChild(ghost);
  let st={order:ids.slice(),gone:{},float:{},shut:{}};
  try{const s=JSON.parse(localStorage.getItem(KEY)||"null");if(s&&s.order)st=Object.assign(st,s)}catch(e){}
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}};
  const P=id=>$(id);
  function headerButtons(pn){const h=pn.querySelector(".ph");h.querySelectorAll(".pbtn").forEach(b=>b.remove());
    const fl=pn.classList.contains("floating");
    const mk=(ic,title,fn,first)=>{const b=document.createElement("button");b.className="pbtn"+(first?" first":"");b.innerHTML=IC[ic];b.title=title;
      b.onclick=e=>{e.stopPropagation();fn()};h.appendChild(b)};
    mk(fl?"dock":"out",fl?"Attach to the side panel":"Detach into its own window",()=>fl?dock(pn.id):detach(pn.id),!h.querySelector(".r"));
    mk("x","Close the panel (View menu brings it back)",()=>hide(pn.id))}
  function apply(){
    for(const id of st.order){const pn=P(id);if(pn)side.appendChild(pn)}
    for(const id of ids){const pn=P(id),f=st.float[id];pn.classList.toggle("gone",!!st.gone[id]);pn.classList.toggle("shut",!!st.shut[id]);
      pn.classList.toggle("floating",!!f);
      if(f){pn.style.left=Math.min(innerWidth-120,Math.max(0,f.x))+"px";pn.style.top=Math.min(innerHeight-40,Math.max(0,f.y))+"px";pn.style.width=f.w+"px";pn.style.height=f.h+"px"}
      else pn.style.left=pn.style.top=pn.style.width=pn.style.height="";
      headerButtons(pn)}
    // with Layers away from the side panel, the last panel left there takes the free height
    const docked=[...side.querySelectorAll(":scope>.pnl")].filter(pn=>!pn.classList.contains("floating")&&!pn.classList.contains("gone")&&!(pn.id==="pLight"&&D.view!=="real"));
    docked.forEach(pn=>pn.classList.remove("fill"));if(!docked.some(pn=>pn.id==="pLayers")&&docked.length)docked[docked.length-1].classList.add("fill");
    if(typeof sizeGl==="function")sizeGl();if(typeof draw==="function")draw()}
  function hide(id){st.gone[id]=true;save();apply();syncMenu()}
  function show(id){delete st.gone[id];save();apply();syncMenu()}
  function detach(id,x,y){const pn=P(id),r=pn.getBoundingClientRect();
    const DEF={pProps:[300,340],pLayers:[300,260],pConsole:[380,300],pLight:[330,380]}[id];
    st.float[id]={x:x!=null?x:Math.max(10,r.left-DEF[0]-30),y:y!=null?y:Math.max(60,r.top),w:Math.max(260,Math.round(r.width))||DEF[0],h:DEF[1]};
    save();apply();pop(pn)}
  function dock(id,at){delete st.float[id];st.order=st.order.filter(x=>x!==id);
    if(at==null)at=st.order.length;st.order.splice(at,0,id);save();apply();pop(P(id))}
  function pop(pn){if(Motion.reduce.matches)return;pn.animate([{transform:"scale(.94)",opacity:.4},{transform:"none",opacity:1}],{duration:Motion.S.menu.ms,easing:Motion.S.menu.ease})}
  function syncMenu(){for(const[m,id]of[["mConsole","pConsole"],["mPanProps","pProps"],["mPanLayers","pLayers"],["mPanLight","pLight"]])$(m).classList.toggle("on",!st.gone[id])}
  for(const[m,id]of[["mConsole","pConsole"],["mPanProps","pProps"],["mPanLayers","pLayers"],["mPanLight","pLight"]])
    $(m).onclick=()=>{st.gone[id]?show(id):hide(id);if(id==="pLight"&&!st.gone[id]&&D.view!=="real")say("The Light panel shows in the real preview (View → Real preview).",{title:"Light panel"})};
  $("mPanReset").onclick=()=>{st={order:ids.slice(),gone:{},float:{},shut:{}};save();apply();syncMenu()};
  // folding is remembered too
  new MutationObserver(()=>{let ch=false;for(const id of ids){const s=P(id).classList.contains("shut");if(!!st.shut[id]!==s){s?st.shut[id]=true:delete st.shut[id];ch=true}}if(ch)save()})
    .observe(side,{attributes:true,attributeFilter:["class"],subtree:true});
  // floating windows remember their size
  const ro=new ResizeObserver(()=>{let ch=false;for(const id of ids){const pn=P(id),f=st.float[id];if(!f||pn.classList.contains("shut"))continue;
    const w=pn.offsetWidth,h=pn.offsetHeight;if(w&&h&&(w!==f.w||h!==f.h)){f.w=w;f.h=h;ch=true}}if(ch)save()});
  ids.forEach(id=>ro.observe(P(id)));
  // where a panel would go in the side panel, for a pointer at y
  function slot(y){const docked=[...side.querySelectorAll(":scope>.pnl:not(.floating):not(.gone)")].filter(pn=>pn.offsetHeight);
    let at=docked.length,ref=null;for(let i=0;i<docked.length;i++){const b=docked[i].getBoundingClientRect();if(y<b.top+b.height/2){at=i;ref=b;break}}
    const sb=side.getBoundingClientRect();let line;if(ref)line=ref.top;else if(docked.length)line=docked[docked.length-1].getBoundingClientRect().bottom;else line=sb.top+4;
    const before=at<docked.length?docked[at].id:null;return{line,before,sb}}
  function orderIndex(before,self){const o=st.order.filter(x=>x!==self);return before?o.indexOf(before):o.length}
  const inSide=(x,y)=>{const b=side.getBoundingClientRect();return x>=b.left-30&&x<=b.right&&y>=b.top&&y<=b.bottom};
  // drag a panel by its title: along the side panel to reorder, out of it to detach; a floating one onto it to dock
  let drag=null,suppress=false;
  side.addEventListener("pointerdown",e=>{const h=e.target.closest(".pnl>.ph");if(!h||e.button!==0||e.target.closest("button"))return;
    const pn=h.parentElement,r=pn.getBoundingClientRect();
    drag={pn,pid:e.pointerId,x0:e.clientX,y0:e.clientY,off:{x:e.clientX-r.left,y:e.clientY-r.top},on:false,fl:pn.classList.contains("floating")};
    h.setPointerCapture(e.pointerId)});
  side.addEventListener("pointermove",e=>{const d=drag;if(!d||e.pointerId!==d.pid)return;
    if(!d.on){if(Math.hypot(e.clientX-d.x0,e.clientY-d.y0)<5)return;d.on=true;d.pn.classList.add(d.fl?"moving":"pdrag");document.body.style.cursor="grabbing"}
    const x=e.clientX,y=e.clientY,over=inSide(x,y);
    if(d.fl){d.pn.style.left=(x-d.off.x)+"px";d.pn.style.top=Math.max(0,y-d.off.y)+"px"}
    if(over){const s=slot(y);mark.style.display="block";mark.style.left=(s.sb.left+6)+"px";mark.style.width=(s.sb.width-12)+"px";mark.style.top=(s.line-1.5)+"px";ghost.style.display="none";d.slot=s}
    else{mark.style.display="none";d.slot=null;
      if(!d.fl){const w=Math.max(260,d.pn.offsetWidth),hh=Math.min(320,Math.max(120,d.pn.offsetHeight));ghost.style.display="block";
        ghost.style.left=(x-d.off.x)+"px";ghost.style.top=(y-d.off.y)+"px";ghost.style.width=w+"px";ghost.style.height=hh+"px"}}});
  const end=e=>{const d=drag;if(!d||e.pointerId!==d.pid)return;drag=null;mark.style.display=ghost.style.display="none";document.body.style.cursor="";
    d.pn.classList.remove("pdrag","moving");if(!d.on)return;suppress=true;setTimeout(()=>suppress=false,0);
    const x=e.clientX,y=e.clientY,id=d.pn.id;
    if(d.slot){dock(id,orderIndex(d.slot.before,id));return}
    if(d.fl){const f=st.float[id];f.x=parseFloat(d.pn.style.left);f.y=parseFloat(d.pn.style.top);save();return}
    detach(id,x-d.off.x,y-d.off.y)};
  side.addEventListener("pointerup",end);side.addEventListener("pointercancel",end);
  side.addEventListener("click",e=>{if(suppress&&e.target.closest(".ph")){e.stopPropagation();e.preventDefault()}},true);
  // right-click on a panel title
  side.addEventListener("contextmenu",e=>{const h=e.target.closest(".pnl>.ph");if(!h)return;e.preventDefault();e.stopPropagation();const pn=h.parentElement,fl=pn.classList.contains("floating");
    if(typeof showCtx==="function")showCtx(e.clientX,e.clientY,[{title:h.firstChild.textContent.trim()},
      {label:pn.classList.contains("shut")?"Unfold":"Fold",fn:()=>pn.classList.toggle("shut")},
      {label:fl?"Attach to the side panel":"Detach into its own window",fn:()=>fl?dock(pn.id):detach(pn.id)},
      {label:"Close panel",fn:()=>hide(pn.id)},"-",{label:"Reset panels",fn:()=>$("mPanReset").click()}])},true);
  addEventListener("resize",()=>{for(const id of ids){const f=st.float[id];if(f)apply()}});
  apply();syncMenu();
  return{hide,show,detach,dock,apply}})();

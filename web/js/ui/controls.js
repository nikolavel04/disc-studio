// Number steppers, drop-down lists, checkboxes and tooltips in the app's own style.
"use strict";

// The native controls stay underneath (every value, onchange and oninput keeps working); only their look and popups change.
(()=>{
const chev=d=>`<svg viewBox="0 0 10 10" aria-hidden="true"><path d="${d?"M2 3.5l3 3 3-3":"M2 6.5l3-3 3 3"}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const fire=el=>{el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}))};
const inTop=el=>{try{el.hidePopover&&el.matches(":popover-open")&&el.hidePopover();el.showPopover&&el.showPopover()}catch(e){}};
// ---- number steppers: two small buttons inside the field; hold to repeat
function wrapNum(inp){if(inp.closest("ds-num")||inp.dataset.noStep)return;const w=document.createElement("ds-num");
  if(/%/.test(inp.style.width)){w.style.width=inp.style.width;inp.style.width="100%"}
  inp.replaceWith(w);w.appendChild(inp);const b=document.createElement("span");b.className="nspB";
  b.innerHTML=`<button type="button" tabindex="-1" title="">${chev(0)}</button><button type="button" tabindex="-1" title="">${chev(1)}</button>`;w.appendChild(b);
  const[up,dn]=b.children;let t=null;
  const step=d=>{if(inp.disabled||inp.readOnly)return;const before=inp.value;try{d>0?inp.stepUp():inp.stepDown()}catch(e){const s=+inp.step||1;inp.value=(+inp.value||0)+d*s}
    if(inp.value!==before)fire(inp)};
  const stop=()=>{clearTimeout(t);t=null};
  for(const[btn,d]of[[up,1],[dn,-1]]){btn.addEventListener("pointerdown",e=>{e.preventDefault();inp.focus({preventScroll:true});step(d);
      let delay=380;const rep=()=>{step(d);delay=Math.max(35,delay*.8);t=setTimeout(rep,delay)};t=setTimeout(rep,delay)});
    for(const ev of["pointerup","pointerleave","pointercancel"])btn.addEventListener(ev,stop)}
  const sync=()=>w.classList.toggle("dis",inp.disabled);sync();new MutationObserver(sync).observe(inp,{attributes:true,attributeFilter:["disabled"]})}
const scanNums=root=>{if(root.nodeType!==1)return;if(root.matches&&root.matches("input[type=number]"))wrapNum(root);else root.querySelectorAll&&root.querySelectorAll("input[type=number]").forEach(wrapNum)};
scanNums(document.body);
new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes)scanNums(n)}).observe(document.body,{childList:true,subtree:true});
// ---- drop-down lists
const pop=document.createElement("div");pop.id="dsPop";pop.setAttribute("popover","manual");pop.setAttribute("role","listbox");document.body.appendChild(pop);
let cur=null,items=[],hi=-1,lastPtr="mouse",typed="",typedT=0;
const check=`<svg viewBox="0 0 12 12" width="12" height="12"><path d="M2.5 6.2l2.4 2.4 4.6-5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
function setHi(i,scroll){if(hi>=0&&items[hi])items[hi].el.classList.remove("hi");hi=i;if(i>=0&&items[i]){items[i].el.classList.add("hi");if(scroll)items[i].el.scrollIntoView({block:"nearest"})}}
function closeSel(){if(!cur)return;cur.classList.remove("dsOpen");const s=cur;cur=null;pop.classList.remove("on");setTimeout(()=>{if(!cur)try{pop.hidePopover?pop.hidePopover():pop.style.display="none"}catch(e){}},130);return s}
function choose(i){const it=items[i];if(!it||it.o.disabled)return;const s=closeSel();if(s&&s.value!==it.o.value){s.value=it.o.value;fire(s)}s&&s.focus({preventScroll:true})}
function openSel(s){if(cur===s){closeSel();return}closeSel();cur=s;s.classList.add("dsOpen");pop.innerHTML="";items=[];
  const add=o=>{if(o.hidden||o.style.display==="none")return;const el=document.createElement("div");el.className="o"+(o.selected?" sel":"")+(o.disabled?" dis":"");el.setAttribute("role","option");
    const ck=document.createElement("span");ck.className="ck";if(o.selected)ck.innerHTML=check;const tx=document.createElement("span");tx.textContent=o.textContent;el.append(ck,tx);
    const i=items.length;items.push({o,el});el.onpointerenter=()=>setHi(i);el.onclick=()=>choose(i);pop.appendChild(el)};
  for(const c of s.children){if(c.tagName==="OPTGROUP"){const g=document.createElement("div");g.className="g";g.textContent=c.label;pop.appendChild(g);for(const o of c.children)add(o)}else if(c.tagName==="OPTION")add(c)}
  const host=s.closest("dialog[open]")||document.body;   // inside a modal dialog, or the dialog makes it inert
  if(pop.parentNode!==host){try{pop.hidePopover&&pop.matches(":popover-open")&&pop.hidePopover()}catch(e){}host.appendChild(pop)}
  try{pop.showPopover?(pop.matches(":popover-open")||pop.showPopover()):(pop.style.display="block")}catch(e){}
  const r=s.getBoundingClientRect(),vh=innerHeight,vw=innerWidth;pop.style.minWidth=r.width+"px";pop.style.maxHeight="320px";
  const h=Math.min(pop.scrollHeight+2,320),below=vh-r.bottom-8,above=r.top-8,up=below<h&&above>below;
  if(up){pop.style.maxHeight=Math.min(320,above)+"px";pop.style.top=Math.max(4,r.top-4-Math.min(h,above))+"px"}else{pop.style.maxHeight=Math.min(320,Math.max(120,below))+"px";pop.style.top=(r.bottom+4)+"px"}
  pop.style.left=Math.max(4,Math.min(r.left,vw-pop.offsetWidth-4))+"px";pop.classList.toggle("up",up);
  const si=items.findIndex(x=>x.o.selected);setHi(si,true);requestAnimationFrame(()=>pop.classList.add("on"))}
document.addEventListener("pointerdown",e=>{lastPtr=e.pointerType||"mouse";if(cur&&!pop.contains(e.target)&&e.target!==cur)closeSel()},true);
document.addEventListener("mousedown",e=>{const s=e.target.closest&&e.target.closest("select");if(!s||s.multiple||s.size>1||s.disabled||lastPtr==="touch"||e.button!==0)return;
  e.preventDefault();s.focus({preventScroll:true});openSel(s)},true);
document.addEventListener("keydown",e=>{
  if(cur){const k=e.key,n=items.length,nx=(i,d)=>{for(let j=0;j<n;j++){i=(i+d+n)%n;if(!items[i].o.disabled)return i}return i};
    if(k==="Escape"||k==="Tab"){e.preventDefault();e.stopPropagation();const s=closeSel();s&&s.focus();return}
    if(k==="ArrowDown"){e.preventDefault();setHi(nx(hi<0?-1:hi,1),true);return}
    if(k==="ArrowUp"){e.preventDefault();setHi(nx(hi<0?0:hi,-1),true);return}
    if(k==="Home"||k==="End"){e.preventDefault();setHi(k==="Home"?nx(-1,1):nx(0,-1),true);return}
    if(k==="Enter"||k===" "){e.preventDefault();e.stopPropagation();if(hi>=0)choose(hi);return}
    if(k.length===1){const now=Date.now();typed=(now-typedT<700?typed:"")+k.toLowerCase();typedT=now;const i=items.findIndex(x=>x.o.textContent.trim().toLowerCase().startsWith(typed));if(i>=0)setHi(i,true);e.preventDefault()}
    return}
  const s=e.target;if(s&&s.tagName==="SELECT"&&!s.multiple&&!(s.size>1)&&(e.key===" "||e.key==="Enter"||e.key==="F4"||(e.altKey&&(e.key==="ArrowDown"||e.key==="ArrowUp")))){e.preventDefault();e.stopPropagation();openSel(s)}},true);
addEventListener("resize",closeSel);addEventListener("blur",closeSel);
document.addEventListener("scroll",e=>{if(cur&&!pop.contains(e.target))closeSel()},true);
document.addEventListener("close",()=>closeSel(),true);   // a dialog closing takes its list with it
// ---- tooltips: the title moves to data-tip the moment the pointer arrives, so the browser's own never shows
const tip=document.createElement("div");tip.id="dsTip";tip.setAttribute("popover","manual");tip.setAttribute("role","tooltip");document.body.appendChild(tip);
let tEl=null,tT=null,warmUntil=0;
const hideTip=()=>{clearTimeout(tT);tT=null;if(tip.classList.contains("on"))warmUntil=Date.now()+350;tip.classList.remove("on");tEl=null;setTimeout(()=>{if(!tip.classList.contains("on"))try{tip.hidePopover&&tip.hidePopover()}catch(e){}},140)};
function placeTip(el){const r=el.getBoundingClientRect(),vw=innerWidth,vh=innerHeight,w=tip.offsetWidth,h=tip.offsetHeight;let x,y;
  if(el.closest("#tools")){x=r.right+8;y=r.top+r.height/2-h/2}
  else{x=r.left+r.width/2-w/2;y=r.bottom+7;if(y+h>vh-4)y=r.top-h-7}
  tip.style.left=Math.max(4,Math.min(x,vw-w-4))+"px";tip.style.top=Math.max(4,Math.min(y,vh-h-4))+"px"}
function showTip(el){if(!el.isConnected||!el.dataset.tip)return;tip.textContent=el.dataset.tip;const host=el.closest("dialog[open]")||document.body;
  if(tip.parentNode!==host){try{tip.hidePopover&&tip.matches(":popover-open")&&tip.hidePopover()}catch(e){}host.appendChild(tip)}inTop(tip);if(!tip.showPopover)tip.style.display="block";placeTip(el);tip.classList.add("on")}
document.addEventListener("pointerover",e=>{if(e.pointerType==="touch")return;const el=e.target.closest&&e.target.closest("[title],[data-tip]");
  if(el&&el.hasAttribute("title")){el.dataset.tip=el.getAttribute("title");el.removeAttribute("title")}
  if(el===tEl)return;hideTip();if(!el||!el.dataset.tip||(cur&&pop.contains(el)))return;tEl=el;
  tT=setTimeout(()=>{if(tEl===el)showTip(el)},Date.now()<warmUntil?40:500)},true);
document.addEventListener("pointerout",e=>{if(tEl&&(!e.relatedTarget||!tEl.contains(e.relatedTarget)))hideTip()},true);
for(const ev of["pointerdown","keydown","wheel"])document.addEventListener(ev,()=>{if(tEl||tip.classList.contains("on"))hideTip()},true);
document.addEventListener("scroll",()=>{if(tEl)hideTip()},true);
})();

const dsCloseMenus=()=>{document.querySelectorAll('#menubar .menu.open').forEach(m=>m.classList.remove('open'))};

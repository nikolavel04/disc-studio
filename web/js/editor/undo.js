// Undo and redo, the README window, the resizable side panel.
"use strict";

(function(){
// ---- undo and redo: a snapshot of the design after every change settles (and after each drag)
const Hs={stack:[],pos:-1,lock:false,timer:null};
const copyLayers=ls=>ls.map(l=>{const o={...l};if(o.strokes)o.strokes=o.strokes.map(s=>({...s,pts:s.pts.map(q=>q.slice())}));
  if(o.erase)o.erase=o.erase.map(s=>({...s,pts:s.pts.map(q=>q.slice())}));if(o.crop)o.crop=o.crop.slice();return o});
function snap(){return{layers:copyLayers(D.layers),sel:D.sel,nextId:D.nextId,draws:D.draws,bg:$("bg").value,cBg:$("cBg").value,rIn:$("rIn").value,rMax:$("rMax").value,output:D.output}}
function sig(st){return JSON.stringify({l:st.layers.map(l=>{const o={};for(const k in l)if(k!=="img"&&k!=="blob")o[k]=l[k];return o}),b:st.bg,c:st.cBg,i:st.rIn,m:st.rMax,o:st.output})}
function record(){if(Hs.lock||D.interacting||D.loading||ptr.size)return;const st=snap(),sg=sig(st);
  if(Hs.pos>=0&&Hs.stack[Hs.pos].sig===sg)return;Hs.stack.splice(Hs.pos+1);Hs.stack.push({st,sig:sg});
  if(Hs.stack.length>150)Hs.stack.shift();Hs.pos=Hs.stack.length-1;ui()}
function soon(){clearTimeout(Hs.timer);Hs.timer=setTimeout(record,350)}
function restore(st){Hs.lock=true;
  D.layers=copyLayers(st.layers);D.sel=D.layers.some(l=>l.id===st.sel)?st.sel:null;D.nextId=st.nextId;D.draws=st.draws;
  $("bg").value=st.bg;$("cBg").value=st.cBg;$("rIn").value=st.rIn;$("rMax").value=st.rMax;
  if(D.output!==st.output){D.output=st.output;applyOutput()}
  renderLayers();renderProps();checkZone();draw();Hs.lock=false;ui()}
function undo(){clearTimeout(Hs.timer);record();if(Hs.pos>0){Hs.pos--;restore(Hs.stack[Hs.pos].st)}}
function redo(){if(Hs.pos<Hs.stack.length-1){Hs.pos++;restore(Hs.stack[Hs.pos].st)}}
function reset(){Hs.stack=[];Hs.pos=-1;record()}
function ui(){const u=Hs.pos>0,r=Hs.pos<Hs.stack.length-1;$("tUndo").disabled=$("mUndo").disabled=!u;$("tRedo").disabled=$("mRedo").disabled=!r}
const baseDraw=draw;draw=function(){baseDraw();if(!Hs.lock)soon()};
const baseOpen=openProject;openProject=async f=>{await baseOpen(f);reset()};
const baseNew=$("mNew").onclick;$("mNew").onclick=async()=>{if(await baseNew())reset()};
$("tUndo").onclick=undo;$("tRedo").onclick=redo;$("mUndo").onclick=undo;$("mRedo").onclick=redo;
document.addEventListener("keydown",e=>{const t=e.target;if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.tagName==="SELECT"))return;
  if(document.querySelector("dialog[open]"))return;const c=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();
  if(c&&k==="z"&&!e.shiftKey){e.preventDefault();undo()}else if(c&&(k==="y"||(k==="z"&&e.shiftKey))){e.preventDefault();redo()}});
const baseUB=updateButtons;updateButtons=()=>{baseUB();ui()};   // syncMenus lives inside another block
setTimeout(reset,600);

// ---- README: Markdown rendered here, escaped first, so nothing in it can run
function md(src){
  const esc=s=>s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  const slug=s=>s.toLowerCase().replace(/<[^>]+>/g,"").replace(/[^\p{L}\p{N} -]/gu,"").trim().replace(/ /g,"-");
  const inline=s=>{const codes=[];s=esc(s).replace(/`([^`]+)`/g,(m,c)=>{codes.push(c);return"\u0000"+(codes.length-1)+"\u0000"});
    s=s.replace(/\*\*([^*]+)\*\*/g,"<strong>$1</strong>").replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\w)/g,"$1<em>$2</em>");
    s=s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,(m,t,u)=>/^#/.test(u)?`<a href="${u}">${t}</a>`:/^https?:\/\//.test(u)?`<a href="${u}" target="_blank" rel="noopener noreferrer">${t}</a>`:t);
    return s.replace(/\u0000(\d+)\u0000/g,(m,i)=>"<code>"+codes[+i]+"</code>")};
  // GitHub-only parts (the logo and badges) are left out here; "<!-- app: ... -->" lines are shown only here
  src=src.replace(/<!-- github-only -->[\s\S]*?<!-- \/github-only -->\n?/g,"").replace(/^<!-- app: (.*) -->$/gm,"$1");
  const L=src.replace(/\r/g,"").split("\n"),out=[];let i=0;
  const isBlockStart=l=>/^(#{1,6}\s|```|>|\s*([-*]|\d+\.)\s|\|)/.test(l)||/^-{3,}\s*$/.test(l);
  while(i<L.length){const l=L[i];
    if(!l.trim()){i++;continue}
    if(l.startsWith("```")){const lang=esc(l.slice(3).trim()),code=[];i++;while(i<L.length&&!L[i].startsWith("```"))code.push(L[i++]);i++;
      out.push(`<pre><code${lang?` class="lang-${lang}"`:""}>${esc(code.join("\n"))}</code></pre>`);continue}
    let m=l.match(/^(#{1,6})\s+(.*)$/);if(m){const h=inline(m[2]);out.push(`<h${m[1].length} id="${slug(h)}">${h}</h${m[1].length}>`);i++;continue}
    if(/^-{3,}\s*$/.test(l)){out.push("<hr>");i++;continue}
    if(l.startsWith(">")){const q=[];while(i<L.length&&L[i].startsWith(">"))q.push(L[i++].replace(/^>\s?/,""));out.push("<blockquote>"+md(q.join("\n"))+"</blockquote>");continue}
    if(l.startsWith("|")&&i+1<L.length&&/^\|?\s*:?-{2,}/.test(L[i+1])){
      const cells=r=>r.trim().replace(/^\||\|$/g,"").split("|").map(c=>inline(c.trim()));const head=cells(l);i+=2;const rows=[];
      while(i<L.length&&L[i].startsWith("|"))rows.push(cells(L[i++]));
      out.push("<table><thead><tr>"+head.map(c=>`<th>${c}</th>`).join("")+"</tr></thead><tbody>"+rows.map(r=>"<tr>"+r.map(c=>`<td>${c}</td>`).join("")+"</tr>").join("")+"</tbody></table>");continue}
    if(/^\s*([-*]|\d+\.)\s/.test(l)){ // lists, nested by indentation
      const items=[];while(i<L.length&&(/^\s*([-*]|\d+\.)\s/.test(L[i])||(L[i].trim()&&/^\s{2,}/.test(L[i])&&items.length))){
        const mm=L[i].match(/^(\s*)([-*]|\d+\.)\s+(.*)$/);if(mm)items.push({ind:mm[1].length,ord:/\d/.test(mm[2]),text:mm[3]});else items[items.length-1].text+=" "+L[i].trim();i++}
      const build=(arr,from,ind)=>{let h="",k=from;const ord=arr[from].ord;h+=ord?"<ol>":"<ul>";
        while(k<arr.length&&arr[k].ind>=ind){if(arr[k].ind>ind){const r=build(arr,k,arr[k].ind);h=h.replace(/<\/li>$/,"")+r.h+"</li>";k=r.k;continue}
          h+=`<li>${inline(arr[k].text)}</li>`;k++}
        return{h:h+(ord?"</ol>":"</ul>"),k}};
      out.push(build(items,0,items[0].ind).h);continue}
    const para=[];while(i<L.length&&L[i].trim()&&!isBlockStart(L[i]))para.push(L[i++]);
    if(!para.length)para.push(L[i++]);out.push(`<p>${inline(para.join(" "))}</p>`)}
  return out.join("\n")}
let readmeText=null;
$("mReadme").onclick=async()=>{$("dReadme").showModal();
  if(readmeText===null){try{const r=await fetch("/api/readme",{credentials:"same-origin"});if(!r.ok)throw new Error("HTTP "+r.status);readmeText=await r.text();$("readme").innerHTML=md(readmeText)}
    catch(e){$("readme").textContent="Cannot load the README: "+e.message}}};
$("readme").addEventListener("click",e=>{const a=e.target.closest('a[href^="#"]');if(!a)return;e.preventDefault();
  const t=$("readme").querySelector(`[id="${CSS.escape(decodeURIComponent(a.getAttribute("href").slice(1)))}"]`);if(t)t.scrollIntoView({behavior:"smooth",block:"start"})});
$("bReadmeDl").onclick=()=>{if(readmeText===null)return;const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([readmeText],{type:"text/markdown"}));
  a.download="README.md";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)};

// ---- the right panel is as wide as you drag it (remembered in this browser)
const grip=$("sideGrip"),root=document.documentElement;
try{const w=+localStorage.getItem("ds.sideW");if(w>=220&&w<=700)root.style.setProperty("--side-w",w+"px")}catch(e){}
let rs=null;
grip.addEventListener("pointerdown",e=>{e.preventDefault();grip.setPointerCapture(e.pointerId);rs={x:e.clientX,w:$("side").getBoundingClientRect().width};grip.classList.add("on");document.body.classList.add("resizing")});
grip.addEventListener("pointermove",e=>{if(!rs)return;const w=Math.max(220,Math.min(700,Math.min(innerWidth-300,rs.w+(rs.x-e.clientX))));
  root.style.setProperty("--side-w",w+"px");window.dispatchEvent(new Event("resize"))});
const endRs=()=>{if(!rs)return;rs=null;grip.classList.remove("on");document.body.classList.remove("resizing");
  try{localStorage.setItem("ds.sideW",Math.round($("side").getBoundingClientRect().width))}catch(e){}};
grip.addEventListener("pointerup",endRs);grip.addEventListener("pointercancel",endRs);
grip.addEventListener("dblclick",()=>{root.style.setProperty("--side-w","330px");try{localStorage.removeItem("ds.sideW")}catch(e){}window.dispatchEvent(new Event("resize"))});
})();

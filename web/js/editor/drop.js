// Dropping pictures or a project from a folder.
"use strict";

(function(){
const st=$("stage");let depth=0;
const hasFiles=e=>e.dataTransfer&&[...e.dataTransfer.types].includes("Files");
st.addEventListener("dragenter",e=>{if(!hasFiles(e))return;e.preventDefault();depth++;st.classList.add("dropping")});
st.addEventListener("dragover",e=>{if(!hasFiles(e))return;e.preventDefault();e.dataTransfer.dropEffect="copy"});
st.addEventListener("dragleave",()=>{if(--depth<=0){depth=0;st.classList.remove("dropping")}});
st.addEventListener("drop",async e=>{if(!hasFiles(e))return;e.preventDefault();depth=0;st.classList.remove("dropping");
  const fs=[...e.dataTransfer.files],proj=fs.find(f=>/\.(dstudio|zip)$/i.test(f.name));
  if(proj){const dt=new DataTransfer();dt.items.add(proj);$("projFile").files=dt.files;$("projFile").dispatchEvent(new Event("change"));return}
  const imgs=fs.filter(f=>f.type.startsWith("image/")||/\.(png|jpe?g|gif|webp|bmp|svg|avif)$/i.test(f.name));
  if(!imgs.length){say("Only pictures (PNG, JPG, WebP, GIF, SVG…) or a .dstudio project can be dropped here.");return}
  if(D.view!=="edit"&&typeof setView==="function")setView("edit");
  let at=null;if(D.view==="edit"){const[x,y]=toMm(e),R=+$("rMax").value;if(Math.hypot(x,y)<=R)at=[x,y]}   // dropped on the disc: there, half size
  if(D.tool!=="move")setTool("move");await addImageFiles(imgs,at)});
// dropping next to the stage must not open the picture in the browser tab instead
for(const ev of["dragover","drop"])window.addEventListener(ev,e=>{if(hasFiles(e))e.preventDefault()});
})();

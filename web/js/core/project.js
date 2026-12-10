// Project files (.dstudio) and the autosave.
"use strict";

// ------------------------------------------------ project files (.dstudio) and autosave
// A .dstudio file is a zip: project.json (everything about the design) plus the original pictures in assets/.
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(u8){let c=0xFFFFFFFF;for(let i=0;i<u8.length;i++)c=CRC[(c^u8[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}
function makeZip(files){ // stored (no compression): pictures are compressed already
  const enc=new TextEncoder(),parts=[],central=[];let off=0;
  for(const f of files){const nm=enc.encode(f.name),crc=crc32(f.data),sz=f.data.length,h=new DataView(new ArrayBuffer(30)),c=new DataView(new ArrayBuffer(46));
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(12,0x21,true);h.setUint32(14,crc,true);h.setUint32(18,sz,true);h.setUint32(22,sz,true);h.setUint16(26,nm.length,true);
    c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(14,0x21,true);c.setUint32(16,crc,true);c.setUint32(20,sz,true);c.setUint32(24,sz,true);c.setUint16(28,nm.length,true);c.setUint32(42,off,true);
    parts.push(h,nm,f.data);central.push(c,nm);off+=30+nm.length+sz}
  const size=central.reduce((a,b)=>a+b.byteLength,0),e=new DataView(new ArrayBuffer(22));
  e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,size,true);e.setUint32(16,off,true);
  return new Blob([...parts,...central,e],{type:"application/zip"})}
async function readZip(blob){
  const b=new Uint8Array(await blob.arrayBuffer()),dv=new DataView(b.buffer);let e=-1;
  for(let i=b.length-22;i>=Math.max(0,b.length-65557);i--)if(dv.getUint32(i,true)===0x06054b50){e=i;break}
  if(e<0)throw new Error("this is not a .dstudio file");
  const n=dv.getUint16(e+10,true),out={},dec=new TextDecoder();let p=dv.getUint32(e+16,true);
  for(let k=0;k<n;k++){if(dv.getUint32(p,true)!==0x02014b50)throw new Error("the file is damaged");
    const method=dv.getUint16(p+10,true),csz=dv.getUint32(p+20,true),nl=dv.getUint16(p+28,true),xl=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),lo=dv.getUint32(p+42,true);
    const name=dec.decode(b.subarray(p+46,p+46+nl)),start=lo+30+dv.getUint16(lo+26,true)+dv.getUint16(lo+28,true);let data=b.subarray(start,start+csz);
    if(method===8)data=new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
    else if(method!==0)throw new Error("unsupported compression in "+name);
    if(!name.endsWith("/"))out[name]=data;p+=46+nl+xl+cl}
  return out}
const EXT={"image/png":"png","image/jpeg":"jpg","image/gif":"gif","image/webp":"webp","image/bmp":"bmp","image/svg+xml":"svg"};
async function projectFiles(){
  const assets=[],layers=[],seen=new Map();
  for(const l of D.layers){const o={};for(const[k,v]of Object.entries(l))if(!["img","blob","id","key"].includes(k))o[k]=v;
    if(l.type==="image"){let name=seen.get(l.blob);if(!name){name=`assets/picture${seen.size+1}.${EXT[l.blob.type]||"png"}`;seen.set(l.blob,name);assets.push({name,data:new Uint8Array(await l.blob.arrayBuffer())})}
      o.asset=name;o.mime=l.blob.type||"image/png"}
    layers.push(o)}
  const project={format:"disc-studio-project",version:1,app:"Disc Studio "+(window.APP_VERSION||"1"),saved:new Date().toISOString(),output:D.output,
    zone:{r_in:+$("rIn").value,r_max:+$("rMax").value},bw:{background:$("bg").value},
    colour:Object.assign({background:$("cBg").value},colourParams()),calibration:S.geo,layers};
  return[{name:"project.json",data:new TextEncoder().encode(JSON.stringify(project,null,1))},...assets]}
async function openProject(files){
  const raw=files["project.json"];if(!raw)throw new Error("there is no project.json inside");
  const pr=JSON.parse(new TextDecoder().decode(raw));
  if(pr.format!=="disc-studio-project")throw new Error("this is not a Disc Studio project");
  if(pr.version>1)say("This project was saved by a newer Disc Studio; some parts may be missing.");
  const layers=[],blobs={};
  for(const o of pr.layers||[]){const l=Object.assign({},o);
    if(l.type==="image"){const data=files[o.asset];if(!data)throw new Error("missing picture "+o.asset);
      blobs[o.asset]=blobs[o.asset]||new Blob([data],{type:o.mime||"image/png"});l.blob=blobs[o.asset];l.img=await loadImg(l.blob);l.key=newKey();delete l.asset;delete l.mime}
    layers.push(l)}
  D.loading=true;
  D.layers=[];D.nextId=1;for(const l of layers){l.id=D.nextId++;D.layers.push(l)}
  D.draws=layers.filter(l=>l.type==="draw").length;D.sel=D.layers.length?D.layers[D.layers.length-1].id:null;
  if(pr.zone){$("rIn").value=pr.zone.r_in;$("rMax").value=pr.zone.r_max}
  if(pr.bw)$("bg").value=pr.bw.background||"light";
  const c=pr.colour||{};if(c.background)$("cBg").value=c.background;
  for(const[id,key]of[["cPhone","phone"],["cFlash","flash_mm"],["cHeight","height"],["cMap","mapping"],["cDith","dither"]])if(c[key]!=null)$(id).value=String(c[key]);
  if(c.arrow!=null)$("cArrow").checked=!!c.arrow;if(c.hybrid!=null)$("cHybrid").checked=!!c.hybrid;
  if(pr.calibration&&S.geos.find(g=>g.id===pr.calibration))S.geo=pr.calibration;
  D.output=pr.output==="colour"?"colour":"bw";C.sig=null;
  renderGeos();renderLayers();checkZone();applyOutput();D.loading=false;
}
$("bSave").onclick=async()=>{
  const clean=n=>(n.trim().replace(/\.dstudio$/i,"")||"disc-design").replace(/[^\p{L}\p{N} ._-]+/gu,"").slice(0,80)||"disc-design";
  if(window.showSaveFilePicker){   // the system's own save dialog (Chrome/Edge on https or on this computer)
    try{const h=await window.showSaveFilePicker({suggestedName:(D.projName||"disc-design")+".dstudio",types:[{description:"Disc Studio project",accept:{"application/zip":[".dstudio"]}}]});
      const w=await h.createWritable();await w.write(makeZip(await projectFiles()));await w.close();D.projName=clean(h.name);$("projInfo").textContent="saved "+h.name}
    catch(e){if(e.name!=="AbortError")say("Saving failed: "+e.message,{icon:"warn"})}
    return}
  const pics=new Set(D.layers.filter(l=>l.type==="image").map(l=>l.blob)).size;
  const name=await modal({title:"Save project",icon:"save",ok:"Save",input:{value:D.projName||"disc-design",suffix:".dstudio",label:"File name"},
    msg:`${D.layers.length} layer${D.layers.length===1?"":"s"}, ${pics} picture${pics===1?"":"s"}. The file goes to your browser's download folder.`});
  if(name==null)return;const n=clean(name);D.projName=n;
  try{const zip=makeZip(await projectFiles()),a=document.createElement("a");a.href=URL.createObjectURL(zip);a.download=n+".dstudio";document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),5000);$("projInfo").textContent="saved "+n+".dstudio"}catch(e){say("Saving failed: "+e.message,{icon:"warn"})}};
$("bOpen").onclick=()=>$("projFile").click();
$("projFile").onchange=async e=>{const f=e.target.files[0];e.target.value="";if(!f)return;
  if(D.layers.length&&!await ask("The current design will be replaced. Save it first if you need it.",{title:"Open “"+f.name+"”?",ok:"Open"}))return;
  try{await openProject(await readZip(f));D.projName=f.name.replace(/\.(dstudio|zip)$/i,"");$("projInfo").textContent="opened "+f.name}
  catch(err){say("Cannot open "+f.name+": "+err.message)}};
// autosave: the same .dstudio file, kept in this browser (IndexedDB), so a refresh loses nothing
let idbHandle=null;
function idb(){return idbHandle||(idbHandle=new Promise((ok,bad)=>{const r=indexedDB.open("disc-studio",1);r.onupgradeneeded=()=>r.result.createObjectStore("kv");r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error)}))}
async function idbSet(k,v){const db=await idb();return new Promise((ok,bad)=>{const t=db.transaction("kv","readwrite");t.objectStore("kv").put(v,k);t.oncomplete=ok;t.onerror=()=>bad(t.error)})}
async function idbGet(k){const db=await idb();return new Promise((ok,bad)=>{const q=db.transaction("kv").objectStore("kv").get(k);q.onsuccess=()=>ok(q.result);q.onerror=()=>bad(q.error)})}
let autoT=null,autoReady=false;
function autosaveSoon(){if(!autoReady||D.loading||(!D.layers.length&&!D.touched))return;clearTimeout(autoT);autoT=setTimeout(async()=>{
  try{await idbSet("autosave",{zip:makeZip(await projectFiles()),at:Date.now(),layers:D.layers.length})}catch(e){}},1500)}
async function offerRestore(){
  try{const s=await idbGet("autosave");
    if(s&&s.layers){const box=$("projInfo");box.textContent="";const b=document.createElement("button");b.className="sec";
      b.textContent=`↺ Restore last design (${new Date(s.at).toLocaleString()})`;
      b.onclick=async()=>{try{await openProject(await readZip(s.zip));box.textContent="restored"}catch(e){say("Cannot restore: "+e.message)}};box.appendChild(b)}}
  catch(e){}
  autoReady=true}

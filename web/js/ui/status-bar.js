// The status bar: the drive and the outside tools.
"use strict";

const TOOL_INFO=[["disc-probe",null,"the measuring and picture program (--discprobe)"],
  ["growisofs","dvd+rw-tools","burns DVDs"],["dvd+rw-format","dvd+rw-tools","blanks DVD-RW"],["dvd+rw-mediainfo","dvd+rw-tools","reads a DVD's size"],
  ["cdrdao","cdrdao","burns CDs"],["wodim","wodim","burns and blanks CDs, reads a CD's size"],["eject","eject","opens the tray"]];
function renderMeta(st){const m=$("meta"),t=st.tools||{};m.innerHTML="";
  const add=(txt,cls,title,fn)=>{const s=document.createElement("span");s.textContent=txt;if(cls)s.className=cls;if(title)s.title=title;if(fn)s.onclick=fn;m.appendChild(s);return s};
  const sep=()=>add("·","sepm");
  add("drive "+st.drive,"drv","Click to choose the drive",()=>$("mDrive").click());
  for(const[name,pkg,what]of TOOL_INFO){sep();
    let ok,title;
    if(name==="disc-probe"){ok=st.discprobe_ok&&st.python_ok;title=ok?`disc-probe: ${what}`:(!st.discprobe_ok?"disc-probe was not found: start Disc Studio with --discprobe <folder>":"disc-probe's Python (.venv) was not found: create it, or start with --python")}
    else{ok=!!t[name];title=ok?`${name}: ${what}`:`${name} is missing (${what}): sudo apt install ${pkg}`}
    add(name+" "+(ok?"✓":"✗"),ok?"ok":"no",title)}
  if(st.root){sep();add("running as root","grpm","Disc Studio runs as root: files it writes belong to root")}}

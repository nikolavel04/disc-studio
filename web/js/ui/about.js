// Support and About.
"use strict";

$("mSupport").onclick=()=>$("dSupport").showModal();
$("dSupport").querySelector("a.kofi").addEventListener("click",()=>setTimeout(()=>$("dSupport").close(),200));

// ---- About: version and what this computer runs, for a bug report
async function aboutLoad(){try{const a=await api("/api/about");window.APP_VERSION=a.version;$("abVer").textContent="Version "+a.version;
    $("abAuthor").textContent=a.author?" Made by "+a.author+".":"";const r=$("abRepo");if(a.repo){r.href=a.repo;r.hidden=false}else r.hidden=true;
    const rows=[["Disc Studio",a.version],["disc-probe",a.discprobe_version],["disc-probe folder",a.discprobe],["Python",a.python],["System",a.os+" · kernel "+a.kernel],
      ["Drive",a.drive+(a.drive_name?" · "+a.drive_name:"")],["Work folder",a.workdir],["Port",String(a.port)]];
    const t=$("abInfo");t.innerHTML="";for(const[k,v]of rows){const tr=document.createElement("tr"),a1=document.createElement("td"),b1=document.createElement("td");a1.textContent=k;b1.textContent=v;tr.append(a1,b1);t.appendChild(tr)}
    $("abCopy").onclick=async()=>{const txt=rows.map(([k,v])=>`${k}: ${v}`).join("\n")+"\nBrowser: "+navigator.userAgent;
      try{await navigator.clipboard.writeText(txt);$("abCopy").textContent="Copied ✓"}catch(e){const ta=document.createElement("textarea");ta.value=txt;document.body.appendChild(ta);ta.select();
        try{document.execCommand("copy");$("abCopy").textContent="Copied ✓"}catch(e2){say(txt,{title:"System info"})}ta.remove()}
      setTimeout(()=>$("abCopy").textContent="Copy system info",1800)}}
  catch(e){$("abVer").textContent="Version unknown"}}
$("mAbout").addEventListener("click",aboutLoad);$("abReadme").onclick=()=>{$("dAbout").close();$("mReadme").click()};
api("/api/about").then(a=>{window.APP_VERSION=a.version}).catch(()=>{});

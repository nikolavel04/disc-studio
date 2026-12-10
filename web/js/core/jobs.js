// The job panel: progress, the log, the end of a job.
"use strict";

// ------------------------------------------------ job panel
let logPos=0,lastStatus=null,timer=null;
$("toggleLog").onclick=()=>{const p=$("jobpanel");p.classList.toggle("small");$("toggleLog").textContent=p.classList.contains("small")?"Show log":"Hide log"};
$("bCancel").onclick=async()=>{if(await ask("Stopping a burn leaves the disc unfinished. A measurement keeps what it has measured so far.",{title:"Cancel the job?",ok:"Cancel the job",cancel:"Keep running",danger:true}))await api("/api/cancel",{method:"POST"})};
ICONS.done='<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16.2 9.5"/>';
ICONS.disc='<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.4"/><path d="M12 6.2a5.8 5.8 0 0 1 5.8 5.8"/>';
// when a job ends, say so in a window (burning takes long: you may be away from the screen)
async function jobFinished(j){const long=(j.elapsed||0)>=20,burn=/burn/i.test(j.step||"")||/picture|random|burn/i.test(j.title||"");
  if(!long&&j.status==="ok")return;const t=fmtDur(j.elapsed||0);
  if(j.status==="ok"&&burn){document.title="✓ Burned · Disc Studio";
    const eject=await modal({title:"The disc is burned",icon:"disc",msg:`${j.title} finished in ${t}. Take the disc out and look at it under a light.`,ok:"Eject the disc",cancel:"Close"});
    document.title="Disc Studio";if(eject)run("eject")}
  else if(j.status==="ok")await modal({title:j.title+" is done",icon:"done",msg:`Finished in ${t}.`,ok:"OK",cancel:null});
  else if(j.status==="failed")await modal({title:j.title+" failed",icon:"warn",msg:`It stopped after ${t}. The console log says why.`,ok:"OK",cancel:null});
  else if(j.status==="cancelled")await modal({title:j.title+" was cancelled",icon:"info",msg:`Stopped after ${t}.`,ok:"OK",cancel:null})}
async function pollJob(){
  clearTimeout(timer);
  try{const j=await api("/api/job?since="+logPos);
    if(j.status!=="none"){
      const log=$("log"),stick=log.scrollTop+log.clientHeight>=log.scrollHeight-30;
      if(j.lines.length){const live=log.querySelector("#live");if(live)live.remove();log.append(j.lines.join("\n")+"\n")}
      logPos=j.next;let live=log.querySelector("#live");
      if(j.live){if(!live){live=document.createElement("span");live.id="live";log.appendChild(live)}live.textContent=j.live}else if(live)live.remove();
      if(stick)log.scrollTop=log.scrollHeight;
      const names={running:"running",ok:"done",failed:"failed",cancelled:"cancelled"};
      $("jobtitle").innerHTML="";$("jobtitle").append(j.title+" ");const s=document.createElement("span");s.className="st-"+j.status;s.textContent="· "+(names[j.status]||j.status);$("jobtitle").append(s);
      let info=`step ${j.step_no}/${j.steps}: ${j.step}`;if(j.stage)info+=` · ${j.stage}`;
      info+=` · ${fmtDur(j.elapsed)}`;if(j.eta!=null&&j.status==="running")info+=` · about ${fmtDur(j.eta)} left in this step`;
      $("jobinfo").textContent=info;
      const sp=j.step_progress,run_=j.status==="running";
      const bs_=$("barStep");bs_.classList.toggle("ind",run_&&sp==null);bs_.firstElementChild.style.width=((sp||0)*100)+"%";
      $("pStep").textContent=sp!=null?Math.round(sp*100)+"%":run_?"…":"";
      const bar=$("bar");bar.firstElementChild.style.width=((j.progress||0)*100)+"%";$("pAll").textContent=j.progress!=null?Math.round(j.progress*100)+"%":"";
      S.busy=j.status==="running";$("bCancel").disabled=!S.busy;
      if(lastStatus==="running"&&j.status!=="running"){refresh();jobFinished(j);
        if(j.status==="ok"&&/^Colour/.test(j.title)){C.sig=C.pending;loadColourResult()}}
      lastStatus=j.status;updateButtons();
    }
  }catch(e){}
  timer=setTimeout(pollJob,S.busy?1000:4000);
}
renderLayers();renderProps();applyOutput();
refresh().then(()=>{if(S.colour&&S.colour.ready)loadColourResult();pollJob();offerRestore()});

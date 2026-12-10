// CD discs.
"use strict";

const CD_SPEEDS=[["auto","auto"],[1411,"8x (1411) · recommended"],[2822,"16x (2822)"],[4234,"24x (4234)"],[705,"4x (705)"]];
const DVD_SPEEDS=SPEEDS;
function fillSpeeds(list){for(const id of["tSpeed","gSpeed"]){const s=$(id),v=s.value;s.innerHTML="";for(const[x,t]of list){const o=document.createElement("option");o.value=x;o.textContent=t;s.appendChild(o)}
  if([...s.options].some(o=>o.value===v))s.value=v;else s.value=list[1][0]}}
try{$("alongTrack").value=localStorage.getItem("ds.alongTrack")||"0"}catch(e){}
$("alongTrack").onchange=()=>{try{localStorage.setItem("ds.alongTrack",$("alongTrack").value)}catch(e){}};
function applyMedia(first){const cd=D.media==="cd";document.body.classList.toggle("cdmedia",cd);$("mediaSel").value=D.media;
  fillSpeeds(cd?CD_SPEEDS:DVD_SPEEDS);
  const nm=k=>(cd?"cd-":"")+k+".iso";
  $("bImage").textContent="Make "+nm("picture");$("bPicBurn").textContent=`Burn existing ${nm("picture")}…`;
  $("bRndMake").textContent="Make "+nm("random");$("bRndBurn").textContent="Burn "+nm("random");
  $("gRanges").placeholder=cd?"default (CD route: 2000-356000)":"default";
  if(cd&&!first&&!$("gRanges").value)$("gRanges").value="2000-356000";if(!cd&&$("gRanges").value==="2000-356000")$("gRanges").value="";
  $("rndSectors").value=cd?359600:2295104;
  // a CD picture is black and white, and has no files beside it
  const oc=$("outMode").querySelector('option[value="colour"]');oc.disabled=cd;if(cd&&D.output==="colour"){$("outMode").value="bw";$("outMode").dispatchEvent(new Event("change"))}
  if(typeof F!=="undefined"){$("fOn").disabled=cd;$("mFiles").disabled=cd;$("mFiles").title=cd?"Files on the disc are for DVD only":""}
  if(!first)S.geo=null}
$("mediaSel").onchange=async()=>{D.media=$("mediaSel").value;try{localStorage.setItem("ds.media",D.media)}catch(e){}applyMedia();await refresh();checkZone();draw();if(typeof refreshVerdicts==="function")refreshVerdicts()};
applyMedia(true);
// every disc action carries the media
{const was=run;run=(action,params)=>was(action,Object.assign({},params||{},{media:D.media},
    action==="image"&&D.media==="cd"?{along_track:$("alongTrack").value,files:false}:{}))}
// the random disc's size: a CD is read by disc-probe info
{const wasScan=scanDisc;scanDisc=async quiet=>{if(D.media!=="cd")return wasScan(quiet);const info=$("scanInfo");info.className="file";info.textContent="Reading the CD (disc-probe info, up to half a minute)…";$("bScan").disabled=true;
  try{const c=await api("/api/capacity?media=cd");$("rndSectors").value=c.sectors;info.textContent=`${c.media}: ${c.disc_sectors.toLocaleString("en")} sectors; ${c.sectors.toLocaleString("en")} used, leaving room for the lead-out`;if(c.note){info.className="stale";info.textContent+=" · "+c.note}}
  catch(e){info.className=quiet?"file":"stale";info.textContent="Could not read the CD: "+e.message+" (an 80-minute CD-R holds 359,849 sectors; 359,600 is safe)"}
  $("bScan").disabled=false}}
// blanking a CD-RW is quick; say so
$("bBlank").onclick=async()=>{const cd=D.media==="cd";
  if(await ask(cd?"A minimal blank of a CD-RW takes a minute or two and erases everything on it.":"A full blank of a DVD-RW takes 15–25 minutes and erases everything on it.",{title:cd?"Blank the CD-RW?":"Blank the DVD-RW?",ok:"Blank",danger:true}))run("blank")};
// the light model of the real preview was measured on DVD; for a CD it is only a guide
{const wasJF=jobFinished;jobFinished=async j=>{if(D.media==="cd"&&/CD picture/.test(j.title||"")&&j.status==="ok"&&!/burn/i.test(j.step||"")){
    await modal({title:"cd-picture.iso is ready",icon:"disc",ok:"OK",cancel:null,msg:"Burn it with Burn existing cd-picture.iso (cdrdao, Mode 2 Form 1). On a first CD, look at radial lines: if they are twisted, the along-track frames are off, and the fine-tune from a photo corrects it."});return}
  return wasJF(j)}}

// ================================================ small things around CD and the calibration window
// the windows with tabs start their size afresh each time they open
document.querySelectorAll("dialog").forEach(d=>{if(d.querySelector(".tabs"))window.tabStack(d)});
// the Blank item says which disc it blanks
{const was=applyMedia;applyMedia=first=>{was(first);$("bBlank").textContent=D.media==="cd"?"Blank CD-RW…":"Blank DVD-RW…"};applyMedia(true)}
// a job that uses the drive started from the calibration window: the window steps aside, the console shows it
{const wasRun=run;run=async(action,params)=>{const ok=await wasRun(action,params);
  if(ok&&["random_make","burn","blank","timing","geo","geo_resume"].includes(action))for(const id of["dCal","dBurn"])if($(id).open)$(id).close();return ok}}
// a burned random disc is not looked at under a light: it goes on to the drive check
{const was=jobFinished;jobFinished=async j=>{
  if(j.status==="ok"&&(/random/i.test(j.title||"")||/random/i.test(j.step||""))&&/burn/i.test(j.step||"")){
    const go=await modal({title:"The random-data disc is burned",icon:"disc",msg:`${j.step} finished in ${fmtDur(j.elapsed||0)}. Leave it in the drive: the drive check reads it next.`,ok:"Go to drive check",cancel:"Later"});
    if(go){openCalTab("tCalTiming");refreshVerdicts()}return}
  return was(j)}}

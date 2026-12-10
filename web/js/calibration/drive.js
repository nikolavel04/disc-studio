// The drive, the disc size, the drive check verdict, new geometries.
"use strict";

function renderDrives(){const box=$("driveList");box.innerHTML="";
  if(!S.drives||!S.drives.length){box.innerHTML='<div class="file">No optical drive was found (/dev/sr*).</div>';return}
  for(const d of S.drives){const b=document.createElement("button");b.className=d.path===S.drive?"on":"";
    b.innerHTML=`<span>${d.path===S.drive?"●":"○"}</span><span></span><span class="dv"></span>`;b.children[1].textContent=d.name;b.children[2].textContent=d.path;
    b.onclick=async()=>{try{await api("/api/drive",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({drive:d.path})});await refresh();renderDrives()}
      catch(e){say("Cannot change the drive: "+e.message)}};box.appendChild(b)}}
$("mDrive").onclick=async()=>{await refresh();renderDrives();$("dDrive").showModal()};

async function scanDisc(quiet){const info=$("scanInfo");info.className="file";info.textContent="Reading the disc…";$("bScan").disabled=true;
  try{const c=await api("/api/capacity");$("rndSectors").value=c.sectors;
    info.textContent=`${c.media}${c.status?" ("+c.status+")":""}: ${c.sectors.toLocaleString("en")} sectors (${(c.sectors*2048/1e9).toFixed(2)} GB)`;
    if(c.note){info.className="stale";info.textContent+=" · "+c.note}}
  catch(e){info.className=quiet?"file":"stale";info.textContent="Could not read the disc: "+e.message+(quiet?" (enter the sectors by hand, or try again)":"")}
  $("bScan").disabled=false}
$("bScan").onclick=()=>scanDisc(false);
{const was=$("mCalRnd").onclick;$("mCalRnd").onclick=()=>{was();scanDisc(true)}}

// ================================================ the drive check says what it found; geometry warns before a bad start
const VERDICT_TITLE={ok:"✓ Drive check passed",noisy:"⚠ Drive check: noisy",bad:"✕ Drive check: jitter too high",clv:"✕ Drive check: not CAV",failed:"✕ Drive check did not finish"};
// the calibration window on one of its tabs (window.open is not this: it would open a browser tab)
function openCalTab(tab){const d=$("dCal");if(!d.open)d.showModal();const b=d.querySelector(`.tab[data-tab="${tab}"]`);if(b)b.click()}
// read speeds in kB/s: CD 1x = 176.4, DVD 1x = 1385; the disc a result was measured on decides, else the mode
const kbx=(s,disc)=>{const cd=disc?/\bCD\b|CD-R/i.test(disc)&&!/DVD/i.test(disc):D.media==="cd";return s?`${Math.round(s/(cd?176.4:1385))}x (${s})`:"default speed"};
async function timingLast(){try{return (await api("/api/timing-last?media="+D.media)).timing}catch(e){return null}}
function showVerdict(box,t,extra){box.className="verdict on "+(t?t.level:"noisy");
  if(!t){box.innerHTML=`<b>No ${D.media==="cd"?"CD":"DVD"} drive check yet</b> for this drive. Run it first (2. Drive check).`;return}
  box.innerHTML=`<b></b><div></div><div class="vd"></div>`;box.children[0].textContent=VERDICT_TITLE[t.level]||t.level;box.children[1].textContent=t.message;
  box.children[2].textContent=`${t.disc||"disc"} · speed ${kbx(t.speed,t.disc)} · reads ${t.sectors} · cache ${t.cache||"?"} · ${new Date(t.when*1000).toLocaleString()}${extra||""}`}
async function refreshVerdicts(){const t=await timingLast();showVerdict($("tmVerdict"),t);showVerdict($("geoVerdict"),t,"");S.timing=t;
  if(t&&t.level==="ok"&&t.speed){for(const id of["gSpeed"]){const sel=$(id);if([...sel.options].some(o=>+o.value===+t.speed))sel.dataset.suggest=t.speed}}}
// the calibration window refreshes them when it opens and when its tabs change
{const d=$("dCal");d.querySelectorAll(".tab").forEach(t=>t.addEventListener("click",()=>{if(t.dataset.tab==="tCalTiming"||t.dataset.tab==="tCalGeo")refreshVerdicts()}));
  for(const id of["mCalTiming","mCalGeo"]){const was=$(id).onclick;$(id).onclick=()=>{was();refreshVerdicts()}}}
async function geoPreflight(){const t=await timingLast(),sp=+$("gSpeed").value||null,problems=[];let hard=false;
  if(!t)problems.push("There is no drive check for this drive yet, so nobody knows whether it turns at constant speed (CAV).");
  else{if(t.level==="clv"){hard=true;problems.push(t.message)}
    else if(t.level==="failed"){hard=true;problems.push(t.message)}
    else if(t.level==="bad"){hard=true;problems.push(t.message)}
    else if(t.level==="noisy")problems.push(t.message);
    if((t.speed||null)!==sp)problems.push(`The drive check ran at ${kbx(t.speed)}, the geometry would run at ${kbx(sp)}. The drive may not be CAV at this speed.`);
    if(+t.sectors!==+$("gSectors").value)problems.push(`The drive check read ${t.sectors} sector(s) at a time, the geometry would read ${$("gSectors").value}.`);
    if(Date.now()/1000-t.when>3*86400)problems.push("The last drive check is more than 3 days old; was it the same disc?")}
  if(!problems.length)return true;
  return await modal({title:hard?"The drive check says this will not work":"Check before measuring",icon:hard?"warn":"info",danger:hard,
    msg:problems.join("\n\n")+(hard?"\n\nA geometry measured like this is likely wrong and costs an hour.":""),ok:"Start anyway",cancel:"Cancel"})}
// when a drive check ends: its verdict, in a window
{const was=jobFinished;jobFinished=async j=>{if(/timing/i.test(j.title||"")&&j.status==="ok"){const t=await timingLast();refreshVerdicts();
    if(t){const good=t.level==="ok";await modal({title:VERDICT_TITLE[t.level],icon:good?"done":"warn",msg:t.message+(good?`\n\nNext: 3. Geometry at ${kbx(t.speed)}.`:""),ok:good?"Go to geometry":"OK",cancel:good?"Later":null}).then(go=>{if(go&&good){const sel=$("gSpeed");if(t.speed&&[...sel.options].some(o=>+o.value===+t.speed))sel.value=t.speed;$("gSectors").value=t.sectors;openCalTab("tCalGeo");refreshVerdicts()}});return}}
  return was(j)}}

$("bZoneFit").onclick=()=>{if(!measured()){say("Select a calibration first: the zone is fitted to what it measured.");return}applyGeoZone()};
// ================================================ a new geometry is selected and its zone applied when it is measured
{const was=jobFinished;jobFinished=async j=>{
  if(/geometry|\bgeo\b/i.test(j.title||"")&&j.status==="ok"){const before=new Set(S.geos.map(g=>g.id));await refresh();
    const fresh=S.geos.filter(g=>!before.has(g.id)),pick=(fresh.length?fresh:S.geos).filter(g=>g.usable).sort((a,b)=>(b.mtime||0)-(a.mtime||0))[0];
    if(pick&&(fresh.length||pick.id!==S.geo)){S.geo=pick.id;applyGeoZone();renderGeos();updateButtons();
      const m=measured();await modal({title:"New calibration ready",icon:"done",ok:"OK",cancel:null,
        msg:`${pick.label||pick.name} is now selected${pick.correction?" (with correction)":""}.${m?`\n\nZone set to ${$("rIn").value}–${$("rMax").value} mm (measured ${m[0].toFixed(2)}–${m[1].toFixed(2)} mm).`:""}\n\nRename it in Calibration → Calibrations, so you know which disc it is for.`});return}
    if(fresh.length&&!pick){await modal({title:"The geometry is not usable",icon:"warn",ok:"OK",cancel:null,msg:"The measurement finished, but the result cannot be used for pictures. The console says why."});return}}
  return was(j)}}

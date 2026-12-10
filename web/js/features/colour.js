// Black and white or colour, and the colour conversion.
"use strict";

// ------------------------------------------------ output mode and colour conversion
function applyOutput(){document.body.classList.toggle("colourmode",D.output==="colour");$("outMode").value=D.output;
  $("cFlashL").style.display=$("cPhone").value==="custom"?"":"none";renderProps();draw();if(D.view==="real")realDraw();updateButtons()}
$("outMode").onchange=()=>{D.output=$("outMode").value;applyOutput()};
$("cPhone").onchange=()=>{$("cFlashL").style.display=$("cPhone").value==="custom"?"":"none";draw()};
for(const id of["cFlash","cHeight","cMap","cDith","cArrow","cHybrid"])$(id).addEventListener("input",draw);
function colourParams(){return{phone:$("cPhone").value,flash_mm:+$("cFlash").value,height:+$("cHeight").value,mapping:$("cMap").value,dither:$("cDith").value,arrow:$("cArrow").checked,hybrid:$("cHybrid").checked}}
function designSig(){ // what the colour conversion depends on
  return JSON.stringify({l:D.layers.filter(l=>l.visible&&!l.ref).map(l=>{const o={};for(const[k,v]of Object.entries(l))if(!["img","blob","id","name","visible"].includes(k))o[k]=v;return o}),
    bg:$("cBg").value,c:colourParams()})}
let statusT=null;function colourStatusSoon(){clearTimeout(statusT);statusT=setTimeout(colourStatus,400)}
function colourStatus(){const el=$("cStatus");if(!el)return;
  if(!S.colour||!S.colour.ready){el.className="file";el.textContent="Not converted yet.";return}
  if(C.sig&&C.sig===designSig()){el.className="fresh";el.textContent="✓ Converted, up to date."}
  else{el.className="stale";el.textContent=C.sig?"The design changed since the last conversion.":"A conversion from earlier is on the server; convert again for this design."}}
async function uploadColour(){const c=applyTune(composeColour(2000,6)),blob=await new Promise(r=>c.toBlob(r,"image/png"));return(await api("/api/picture",{method:"POST",body:blob})).picture}
$("bConvert").onclick=async()=>{
  if(!D.layers.some(l=>l.visible)){say("Add something to the design first.");return}
  if($("cPhone").value==="custom"&&!(+$("cFlash").value>=10&&+$("cFlash").value<=60)){say("Lens to flash must be between 10 and 60 mm.");return}
  try{const pic=await uploadColour();C.pending=designSig();await run("colour",Object.assign({picture:pic},colourParams()))}
  catch(e){say("Uploading the design failed: "+e.message)}};
async function loadColourResult(){ // after a conversion: disc-probe's predicted photo, texture labels and their light model
  try{const v=Date.now();C.lut=await api("/api/colour/lut.json?v="+v);
    C.labels=await new Promise((ok,bad)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=bad;im.src="/api/colour/labels.png?v="+v});
    C.preview=await new Promise((ok,bad)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=()=>ok(null);im.src="/api/colour/preview.png?v="+v});
    C.loadedAt=v;R.colourDirty=true;R.colourPose=true;if(D.view==="real")realDraw();draw()}catch(e){C.lut=null}}

async function makeImage(burn){
  if(!checkZone()){await modal({title:"This zone cannot be written",icon:"warn",msg:$("zoneWarn").textContent+"\n\nFit sets it to the selected calibration; or change the zone in the option bar.",ok:"Fit the zone",cancel:"Close"}).then(f=>{if(f)applyGeoZone()});return}
  {const t=curTune(),log=m=>{D.note=m};if(t&&t.on)log("Fine-tune for this calibration is applied: up to "+tuneMax(t).toFixed(2)+"°.");
    else log(t?"Fine-tune exists but is switched off.":"No fine-tune for this calibration.")}
  if(burn&&!D.skipBurnAsk&&!await ask("picture.iso is made and burned right away. Everything on the disc will be overwritten."+tuneNote(),{title:"Make and burn?",ok:"Make and burn",danger:true}))return;
  try{
    if(D.output==="colour"){
      if($("cPhone").value==="custom"&&!(+$("cFlash").value>=10&&+$("cFlash").value<=60)){say("Lens to flash must be between 10 and 60 mm.");return}
      const pic=await uploadColour();C.pending=designSig();
      await run("image",Object.assign({colour:true,geo:S.geo,picture:pic,r_in:$("rIn").value,r_max:$("rMax").value,burn:!!burn,burn_speed:bs()},filesParams(),bridging()?{bridge_gaps:true}:{},colourParams()));return}
    const N=3000,{out}=compose(N,false),[c,g]=tmpCanvas(2,N),im=g.createImageData(N,N),p=im.data;
    for(let i=0,j=0;i<N*N;i++,j+=4){const v=out[i]===1?0:255;p[j]=p[j+1]=p[j+2]=v;p[j+3]=255}  // outside the zone: light, nothing drawn
    g.putImageData(im,0,0);const cc=applyTune(c);
    const blob=await new Promise(r=>cc.toBlob(r,"image/png"));
    const j=await api("/api/picture",{method:"POST",body:blob});
    await run("image",Object.assign({geo:S.geo,picture:j.picture,r_in:$("rIn").value,r_max:$("rMax").value,burn:!!burn,burn_speed:bs()},filesParams(),bridging()?{bridge_gaps:true}:{}))}
  catch(e){say("Uploading the design failed: "+e.message)}
}
$("bImage").onclick=()=>makeImage(false);$("bImageBurn").onclick=()=>makeImage(true);

// The Properties panel of the selected layer.
"use strict";

// ------------------------------------------------ properties panel
function renderProps(){
  const box=$("props");box.innerHTML="";const l=selLayer(),col=D.output==="colour";
  if(!l){box.innerHTML='<p class="empty">Select a layer to change it.</p>';return}
  const grid=document.createElement("div");grid.className="grid2";
  const h=document.createElement("h3");h.textContent=l.name;box.appendChild(h);
  const range=(label,key,min,max,step,unit)=>{const s=document.createElement("span");s.textContent=label;const r=document.createElement("input");r.type="range";r.min=min;r.max=max;r.step=step;r.dataset.key=key;
    const o=document.createElement("output");o.dataset.out=key;o.dataset.unit=unit||"";r.oninput=()=>{l[key]=+r.value;if(key==="rot")manualRotate(l);o.textContent=fmtv(l[key],unit);draw()};grid.append(s,r,o)};
  const extra=[];
  const check=(label,key,cb)=>{const lb=document.createElement("label");const c=document.createElement("input");c.type="checkbox";c.dataset.key=key;c.onchange=()=>{l[key]=c.checked;if(cb)cb();draw()};lb.append(c," "+label);extra.push(lb)};
  const select_=(label,key,opts,cb)=>{const lb=document.createElement("label");lb.append(label+" ");const s=document.createElement("select");s.dataset.key=key;
    for(const[v,t]of opts){const o=document.createElement("option");o.value=v;o.textContent=t;s.appendChild(o)}s.onchange=()=>{l[key]=s.value;if(cb)cb();draw()};lb.append(s);extra.push(lb)};
  const colour=(label,key)=>{const lb=document.createElement("label");lb.append(label+" ");const c=document.createElement("input");c.type="color";c.dataset.key=key;c.oninput=()=>{l[key]=c.value;draw()};lb.append(c);extra.push(lb)};
  const button=(label,fn)=>{const b=document.createElement("button");b.className="sec";b.textContent=label;b.onclick=()=>{fn();syncProps();draw()};extra.push(b)};
  if(l.type==="text"){const ta=document.createElement("textarea");ta.dataset.key="text";ta.oninput=()=>{l.text=ta.value;l.name="Text: "+(ta.value.split("\n")[0].slice(0,24)||"(empty)");renderLayers();draw()};box.appendChild(ta)}
  range("X","cx",-60,60,0.1,"mm");range("Y","cy",-60,60,0.1,"mm");range("Rotation","rot",-180,180,0.5,"°");
  if(l.type==="image"&&l.ref)range("Opacity","refA",.1,1,.01,"");
  if(l.type==="image"&&!l.ref){select_("Frame on the disc","frame",[["","none"],["outline","outline"],["corners","corner marks"]],()=>{if(l.frame&&!l.frameW)l.frameW=.5;renderProps()});
    if(l.frame)range("Frame line","frameW",.2,3,.05,"mm")}
  if(l.type==="image"){range("Width","w",5,300,0.5,"mm");if(!col)range("Threshold","thr",1,254,1,"");range("Contrast","con",-80,150,1,"");range("Brightness","bri",-100,100,1,"");
    if(!col&&SCREENS[l.mode]){if(l.cell==null)l.cell=1.2;if(l.angle==null)l.angle=45;range(l.mode==="half"?"Dot spacing":"Line spacing","cell",.2,6,.05,"mm");
      if(l.mode==="half"||l.mode==="lines")range("Screen angle","angle",-90,90,1,"°")}}
  if(l.type==="text"){range("Size","size",1,40,0.1,"mm");range("Spacing","spacing",-1,6,0.05,"mm");range("Arc radius","arcR",8,58,0.1,"mm")}
  if(l.type==="draw"){range("Scale","scale",0.1,5,0.01,"×")}
  box.appendChild(grid);
  const row=document.createElement("div");row.className="row";row.style.marginTop="6px";
  if(!(l.type==="text"&&l.arc)){select_("Radial","radial",[["","off"],["in","top towards the centre"],["out","top towards the rim"]],()=>{if(l.radial)radialize(l);syncProps()})}
  if(l.type==="image"){select_("Use","ref",[["","burn it"],["1","reference only (not burned)"]],()=>{if(l.ref&&l.refA==null)l.refA=.85;renderProps()});
    if(!col&&!l.ref)select_("Mode","mode",DITHER_MODES,()=>renderProps());check("Invert","inv");check("Mirror","mirror");check("White is transparent","clear");
    button("Fit",()=>fitImage(l,false));button("Fill",()=>fitImage(l,true));button("Centre",()=>{l.cx=0;l.cy=0});button("Rotation 0°",()=>{l.rot=0});
    button("Crop",()=>setTool("crop"));if(l.crop)button("Reset crop",()=>resetCrop(l))}
  if(l.type==="text"){select_("Font","font",[["sans-serif","Sans"],["serif","Serif"],["monospace","Mono"],["cursive","Script"],["fantasy","Fantasy"]]);
    const lb=document.createElement("label");lb.append("or font name ");const fi=document.createElement("input");fi.type="text";fi.dataset.key="custom";fi.placeholder="e.g. DejaVu Serif";fi.style.width="140px";fi.oninput=()=>{l.custom=fi.value;draw()};lb.append(fi);extra.push(lb);
    if(col)colour("Colour","color");else select_("Ink","ink",[["dark","Dark"],["light","Light"]]);
    check("Bold","bold");check("Italic","italic");check("Curved","arc",()=>{if(l.arc){l.cx=0;l.cy=0;l.rot=0}syncProps()});check("Bottom arc","flip");check("Mirror","mirror")}
  if(l.type==="draw"){check("Mirror","mirror");
    button("Undo stroke",()=>{l.strokes.pop()});button("Clear",async()=>{if(await ask("All strokes of this drawing will be removed.",{title:"Clear the drawing?",ok:"Clear",danger:true})){l.strokes=[];draw()}});button("Draw",()=>setTool("draw"))}
  button("Erase",()=>setTool("erase"));if(l.erase&&l.erase.length)button("Restore erased parts",()=>{l.erase=[];if(D.tool==="erase")toolOptions()});
  row.append(...extra);box.appendChild(row);syncProps();
}
function fmtv(v,u){return(u==="mm"||u==="×"?(+v).toFixed(u==="×"?2:1):u==="°"?(+v).toFixed(1):String(Math.round(v)))+(u&&u!=="×"?" "+u:u)}
function syncProps(){const l=selLayer();if(!l)return;
  document.querySelectorAll("#props [data-key]").forEach(el=>{const v=l[el.dataset.key]??(el.dataset.key==="radial"?"":undefined);if(el.type==="checkbox")el.checked=!!v;else if(document.activeElement!==el&&v!=null)el.value=v});
  document.querySelectorAll("#props [data-out]").forEach(o=>o.textContent=fmtv(l[o.dataset.out],o.dataset.unit))}

// The real preview and 3D (WebGL with disc-probe's light model).
"use strict";

// ------------------------------------------------ real preview (WebGL)
// A port of disc-probe's simulate.render(): for every point it takes the in-plane parts of the unit vectors
// towards the camera and towards the light. Their sum along the track picks the colour the texture's period
// sends to the camera (a measured table per texture); across the track it picks the grooves' own rainbow.
// Model coordinates: mm, x right, y UP (the page's y is down).
const R={gl:null,ready:false,timer:null,dirty:true,colourDirty:true,colourPose:false,cam:[0,70,330],flash:[-43.66,89.79,330],raf:0};
const VS="uniform mat4 uMVP;attribute vec2 a;varying vec2 v;void main(){v=vec2((a.x+1.)*.5,(1.-a.y)*.5);gl_Position=uMVP*vec4(a*60.,0.,1.);}";
// 3D: the disc lies on the x/y plane (mm, y up, as the model); the camera orbits it. All maths column-major, like WebGL.
const ORTHO=[1/60,0,0,0,0,1/60,0,0,0,0,1,0,0,0,0,1];
const vsub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],vdot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],vcross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],vnorm=a=>{const n=Math.hypot(...a)||1;return a.map(x=>x/n)};
function mPersp(fovy,aspect,near,far){const f=1/Math.tan(fovy/2),nf=1/(near-far);return[f/aspect,0,0,0,0,f,0,0,0,0,(far+near)*nf,-1,0,0,2*far*near*nf,0]}
function mLook(e,c,u){const z=vnorm(vsub(e,c)),x=vnorm(vcross(u,z)),y=vcross(z,x);return[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-vdot(x,e),-vdot(y,e),-vdot(z,e),1]}
function mMul(a,b){const o=new Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+j]*b[i*4+k];o[i*4+j]=s}return o}
const R3={th:40,ph:0,dist:240,lamp:[-120,140,330],last:null};
function eye3(){const t=rad(R3.th),f=rad(R3.ph);return{eye:[R3.dist*Math.sin(t)*Math.sin(f),-R3.dist*Math.sin(t)*Math.cos(f),R3.dist*Math.cos(t)],up:[-Math.cos(t)*Math.sin(f),Math.cos(t)*Math.cos(f),Math.sin(t)]}}
const FS=`precision highp float;varying vec2 v;
uniform sampler2D uD,uL,uLab,uX,uCmf;uniform vec3 uCam,uFl;uniform mat3 uM;
uniform float uRin,uRmax,uExp,uSat,uK,uOff,uColour,uRows,uDark,uLight,uRandom,uGroove,uPix;
uniform float uA3,uXN,uXK,uXRows,uStep,uFitted,uLevel,uLampAng,uPass,uAnnIn,uAnnOut,uVeil,uBack;
vec3 lut(float row,float i){vec3 e=texture2D(uL,vec2((clamp(i,0.,260.)+.5)/261.,(row+.5)/uRows)).rgb;return e*e*uK-uOff;}
float lab(vec2 p){return floor(texture2D(uLab,p).r*255.+.5);}
vec4 xyzA(float row,float t){vec4 e=texture2D(uX,vec2((clamp(t/uStep,0.,uXN-1.)+.5)/uXN,(row+.5)/uXRows));return vec4(e.rgb*e.rgb*uXK,e.a);}
vec3 enc(vec3 c){return mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
// disc-probe's simulate_a3 (the colour model): XYZ per texture, groove rainbow, flash glare, the dye's veil
vec4 a3(float X,float Y,float r,vec2 s){
 float ca=X/r,sa=Y/r,dT=abs(-s.x*sa+s.y*ca),dR=s.x*ca+s.y*sa;vec3 d=uFl-vec3(X,Y,0.);float irr=dot(uFl,uFl)/dot(d,d);
 vec3 tex=vec3(0.);float att=0.;
 if(r>=uAnnIn&&r<uAnnOut){
  if(r<uRin)att=.4;
  else if(r<uRmax+.6){float o=.25*uPix;vec4 q=xyzA(lab(v+vec2(-o,-o)),dT)+xyzA(lab(v+vec2(o,-o)),dT)+xyzA(lab(v+vec2(-o,o)),dT)+xyzA(lab(v+vec2(o,o)),dT);tex=q.rgb*.25;att=q.a*.25;}}
 vec3 rgb=max(uM*(tex*irr),0.);float clear=1.;
 if(uFitted<.5){
  float wt=exp(-.5*pow(dT/uLampAng,2.)),lam=740.*abs(dR);
  vec3 cmf=texture2D(uCmf,vec2(((lam-380.)/5.+.5)/81.,.5)).rgb*2.*step(380.,lam)*step(lam,780.);
  vec3 rain=cmf*(wt*irr*((r>22.6&&r<58.7)?6.:0.));
  float wg=1./(1.+exp(clamp((length(vec2(dT,dR))/2.-uLampAng)/(.12*uLampAng),-60.,60.)));
  float g=(rgb.r+rgb.g+rgb.b)/3.;rgb=g+.6*(rgb-g);
  rgb+=max(uM*rain,0.)+(60.*wg*irr*vec3(.95,1.,1.05)+.04*uVeil*vec3(.8,.62,1.))*clamp(1.-.15*att,0.,1.);
  clear=wg<.01?1.:0.;}
 else rgb+=.04*uVeil*vec3(.8,.62,1.)*clamp(1.-.15*att,0.,1.);   // the room in the mirror; written marks darken it
 return vec4(rgb,(r>24.&&r<58.&&clear>.5)?1.:0.);}
void main(){float X=(v.x-.5)*120.,Y=(.5-v.y)*120.,r=length(vec2(X,Y));
 if(r>60.||r<7.5){gl_FragColor=vec4(0.);return;}
 if(uBack>.5){   // seen from behind: the label side
  if(r<16.5){gl_FragColor=vec4(.78,.8,.84,.16);return;}
  vec3 c=mix(vec3(.90,.90,.93),vec3(.80,.80,.86),smoothstep(17.,60.,r));
  if(r<22.)c=vec3(.62,.64,.68);if(r>58.6)c*=.78;
  gl_FragColor=vec4(c,1.);return;}
 if(r<22.||r>58.6){gl_FragColor=vec4(.78,.8,.84,r<16.5?.16:.24);return;}
 vec3 pc=uCam-vec3(X,Y,0.),pf=uFl-vec3(X,Y,0.);vec2 s=pc.xy/length(pc)+pf.xy/length(pf);
 if(uA3>.5){vec4 q=a3(X,Y,r,s);if(uPass>.5){gl_FragColor=vec4(min(q.rgb/16.,1.),q.a);return;}
  gl_FragColor=vec4(enc(clamp(q.rgb*(.85/max(uLevel,1e-6))*uExp,0.,1.)),1.);return;}
 float i=abs(-s.x*Y+s.y*X)/r/.005,j=abs(s.x*X+s.y*Y)/r/.005;vec3 sig;
 if(r<uRin)sig=lut(uRandom,i);
 else if(r<uRmax+.6){
  if(uColour>.5){float o=.25*uPix;   // four labels inside the screen pixel, mixed like the eye mixes a dither
   sig=(lut(lab(v+vec2(-o,-o)),i)+lut(lab(v+vec2(o,-o)),i)+lut(lab(v+vec2(-o,o)),i)+lut(lab(v+vec2(o,o)),i))*.25;}
  else{vec4 d=texture2D(uD,v);sig=d.g>.5?mix(lut(uLight,i),lut(uDark,i),d.r):lut(uLight,i);}
 }else sig=vec3(0.);
 vec3 rgb=(sig+.15*lut(uGroove,j)+.05*.177)*4.*uExp;
 float g=dot(rgb,vec3(.2126,.7152,.0722));rgb=clamp(g+uSat*(rgb-g),0.,1.);
 rgb=mix(12.92*rgb,1.055*pow(rgb,vec3(1./2.4))-.055,step(.0031308,rgb));
 gl_FragColor=vec4(rgb,1.);}`;
const LUT_K=.72,LUT_OFF=.09;
function lutPixels(rows,n){ // linear rows -> RGBA bytes, sqrt-encoded so faint values keep detail
  const px=new Uint8Array(n*rows.length*4);
  rows.forEach((row,ri)=>{for(let i=0;i<n;i++){for(let ch=0;ch<3;ch++){const v=row?row[i*3+ch]:-LUT_OFF;px[(ri*n+i)*4+ch]=Math.round(Math.sqrt(Math.min(1,Math.max(0,(v+LUT_OFF)/LUT_K)))*255)}px[(ri*n+i)*4+3]=255}});
  return px}
function glTexture(gl,filter){const tx=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tx);
  for(const[p,v]of[[gl.TEXTURE_MIN_FILTER,filter],[gl.TEXTURE_MAG_FILTER,filter],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,p,v);return tx}
async function realInit(){
  if(R.ready)return true;
  const c=$("gl"),gl=c.getContext("webgl",{premultipliedAlpha:false});
  if(!gl){say("This browser has no WebGL, so the real preview is not available.");return false}
  let t;try{t=await api("/api/simlut")}catch(e){say("Cannot load the light model: "+e.message);return false}
  const sh=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s};
  const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);gl.useProgram(pr);
  const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const loc=gl.getAttribLocation(pr,"a");gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
  R.steps=t.steps;
  R.bwLut=glTexture(gl,gl.LINEAR);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,t.steps,4,0,gl.RGBA,gl.UNSIGNED_BYTE,lutPixels([t.dark,t.light,t.random,t.groove],t.steps));
  R.desTex=glTexture(gl,gl.LINEAR);R.colLut=glTexture(gl,gl.LINEAR);R.labTex=glTexture(gl,gl.NEAREST);R.xTex=glTexture(gl,gl.LINEAR);R.cmfTex=glTexture(gl,gl.LINEAR);
  R.fbTex=glTexture(gl,gl.NEAREST);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,96,96,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  R.fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,R.fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,R.fbTex,0);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  const u=n=>gl.getUniformLocation(pr,n);
  R.u={};for(const n of["uMVP","uD","uL","uLab","uX","uCmf","uM","uCam","uFl","uRin","uRmax","uExp","uSat","uK","uOff","uColour","uRows","uDark","uLight","uRandom","uGroove","uPix",
    "uA3","uXN","uXK","uXRows","uStep","uFitted","uLevel","uLampAng","uPass","uAnnIn","uAnnOut","uVeil","uBack"])R.u[n]=u(n);
  gl.uniform1i(R.u.uD,0);gl.uniform1i(R.u.uL,1);gl.uniform1i(R.u.uLab,2);gl.uniform1i(R.u.uX,3);gl.uniform1i(R.u.uCmf,4);gl.uniform1f(R.u.uK,LUT_K);gl.uniform1f(R.u.uOff,LUT_OFF);
  R.gl=gl;R.bwPose={cam:t.camera.slice(),flash:t.flash.slice()};R.cam=t.camera.slice();R.flash=t.flash.slice();
  R.flashOff=[t.flash[0]-t.camera[0],t.flash[1]-t.camera[1]];R.ready=true;return true;
}
function realDesignSoon(){if(!R.ready)return;clearTimeout(R.timer);R.timer=setTimeout(()=>{R.dirty=true;realDraw()},200)}
function realUpload(){ // black and white design as a texture: R = dark, G = inside the zone (linear filtering mixes dither like the eye)
  const N=1536,{out}=compose(N,false),px=new Uint8Array(N*N*4);
  for(let i=0;i<N*N;i++){const v=out[i];px[i*4]=v===1?255:0;px[i*4+1]=v?255:0;px[i*4+3]=255}
  const gl=R.gl;gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,R.desTex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,N,N,0,gl.RGBA,gl.UNSIGNED_BYTE,px);R.dirty=false;
}
function realColourUpload(){ // the converted labels and one light-model row per texture, then random data and grooves
  const gl=R.gl,L=C.lut,n=L.steps,rows=L.rows.slice();R.rowRandom=rows.length;rows.push(L.random);R.rowGroove=rows.length;rows.push(L.groove);
  R.colRows=rows.length;const b9=L.textures.indexOf("B9");R.rowLight=b9>=0?b9:R.rowRandom;
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,R.colLut);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,n,rows.length,0,gl.RGBA,gl.UNSIGNED_BYTE,lutPixels(rows,n));
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,R.labTex);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,gl.LUMINANCE,gl.UNSIGNED_BYTE,C.labels);
  const A=L.a3;R.a3=!!A;
  if(A){ // XYZ curves (sqrt-encoded, alpha = how much the texture darkens the mirror) and the colour matching functions
    const m=A.xyz.length,n3=A.n;let xk=1e-6;for(const row of A.xyz)for(const v of row)if(v>xk)xk=v;
    const px=new Uint8Array(n3*m*4);A.xyz.forEach((row,ri)=>{for(let i=0;i<n3;i++){for(let ch=0;ch<3;ch++)px[(ri*n3+i)*4+ch]=Math.round(Math.sqrt(Math.max(0,row[i*3+ch])/xk)*255);px[(ri*n3+i)*4+3]=Math.round(A.att[ri]*255)}});
    gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,R.xTex);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,n3,m,0,gl.RGBA,gl.UNSIGNED_BYTE,px);
    const nc=A.cmf.length/3,cp=new Uint8Array(nc*4);for(let i=0;i<nc;i++){for(let ch=0;ch<3;ch++)cp[i*4+ch]=Math.round(Math.min(1,A.cmf[i*3+ch]/2)*255);cp[i*4+3]=255}
    gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,R.cmfTex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,nc,1,0,gl.RGBA,gl.UNSIGNED_BYTE,cp);
    const M=A.m;R.a3u={xn:n3,xk,rows:m,step:A.step,fitted:A.fitted?1:0,ann:A.annulus,m:[M[0],M[3],M[6],M[1],M[4],M[7],M[2],M[5],M[8]]}}
  R.colourDirty=false;
}
function designPose(){if(!C.lut)return;R.cam=C.lut.camera.slice();R.flash=C.lut.flash.slice();R.flashOff=[R.flash[0]-R.cam[0],R.flash[1]-R.cam[1]];
  $("rCH").value=Math.round(R.cam[2]);$("rLH").value=Math.round(R.flash[2])}
function realDraw(){
  if(!R.ready||D.view==="edit")return;const is3d=D.view==="3d";
  const c=$("gl"),css=c.getBoundingClientRect().width||640,N=Math.round(Math.min(1100,css*(window.devicePixelRatio||1)));
  if(c.width!==N){c.width=c.height=N}
  const gl=R.gl,col=D.output==="colour";
  gl.viewport(0,0,N,N);if(is3d){gl.clearColor(.06,.05,.08,1);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)}else{gl.clearColor(0,0,0,0);gl.disable(gl.BLEND)}
  gl.clear(gl.COLOR_BUFFER_BIT);gl.uniformMatrix4fv(R.u.uMVP,false,new Float32Array(ORTHO));
  if(col&&!C.lut){$("rInfo").textContent="Press “Convert colours” first: the colour preview shows the converted textures.";return}
  if(col){if(R.colourDirty)realColourUpload();if(R.colourPose){designPose();R.colourPose=false}
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,R.colLut);gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,R.labTex);
    gl.uniform1f(R.u.uRows,R.colRows);gl.uniform1f(R.u.uLight,R.rowLight);gl.uniform1f(R.u.uDark,R.rowLight);gl.uniform1f(R.u.uRandom,R.rowRandom);gl.uniform1f(R.u.uGroove,R.rowGroove)}
  else{if(R.dirty)realUpload();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,R.desTex);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,R.bwLut);
    gl.uniform1f(R.u.uRows,4);gl.uniform1f(R.u.uDark,0);gl.uniform1f(R.u.uLight,1);gl.uniform1f(R.u.uRandom,2);gl.uniform1f(R.u.uGroove,3)}
  R.cam[2]=+$("rCH").value;R.flash[2]=+$("rLH").value;
  let cam=R.cam,flash=R.flash,mvp=ORTHO;
  if(is3d){const{eye,up}=eye3(),f=vnorm(eye.map(x=>-x)),r=vcross(f,up);cam=eye;
    flash=$("rMode").value==="phone"?[0,1,2].map(i=>eye[i]+r[i]*R.flashOff[0]+up[i]*R.flashOff[1]):[R3.lamp[0],R3.lamp[1],+$("rLH").value];
    mvp=mMul(mPersp(rad(35),1,10,4000),mLook(eye,[0,0,0],up))}
  const useA3=col&&R.a3&&$("rModel").value==="a3";
  gl.uniform1f(R.u.uBack,is3d&&cam[2]<0?1:0);
  gl.uniform1f(R.u.uColour,col?1:0);gl.uniform1f(R.u.uPix,1/N);gl.uniform1f(R.u.uA3,useA3?1:0);gl.uniform1f(R.u.uPass,0);
  gl.uniform3fv(R.u.uCam,cam);gl.uniform3fv(R.u.uFl,flash);gl.uniform1f(R.u.uRin,+$("rIn").value);gl.uniform1f(R.u.uRmax,+$("rMax").value);
  gl.uniform1f(R.u.uExp,+$("rExp").value);gl.uniform1f(R.u.uSat,$("rPhoto").checked?.6:1);
  if(useA3){const a=R.a3u;gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,R.xTex);gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,R.cmfTex);
    gl.uniform1f(R.u.uXN,a.xn);gl.uniform1f(R.u.uXK,a.xk);gl.uniform1f(R.u.uXRows,a.rows);gl.uniform1f(R.u.uStep,a.step);gl.uniform1f(R.u.uFitted,a.fitted);
    gl.uniform1f(R.u.uVeil,+$("rVeil").value);gl.uniform1f(R.u.uAnnIn,a.ann[0]);gl.uniform1f(R.u.uAnnOut,a.ann[1]);gl.uniformMatrix3fv(R.u.uM,false,new Float32Array(a.m));
    gl.uniform1f(R.u.uLampAng,Math.max(3/Math.hypot(...cam),.004));
    // auto exposure as disc-probe does: the 98th percentile of the disc's brightness, from a small render read back
    gl.bindFramebuffer(gl.FRAMEBUFFER,R.fb);gl.viewport(0,0,96,96);gl.uniform1f(R.u.uPass,1);gl.uniform1f(R.u.uPix,1/96);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    const px=new Uint8Array(96*96*4);gl.readPixels(0,0,96,96,gl.RGBA,gl.UNSIGNED_BYTE,px);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    const vals=[];for(let i=0;i<px.length;i+=4)if(px[i+3]>127)vals.push((px[i]+px[i+1]+px[i+2])/3/255*16);
    vals.sort((a,b)=>a-b);const level=vals.length?Math.max(vals[Math.floor(.98*(vals.length-1))],1e-3):1;
    gl.uniform1f(R.u.uLevel,level);gl.uniform1f(R.u.uPass,0);gl.uniform1f(R.u.uPix,1/N);gl.viewport(0,0,N,N)}
  gl.uniformMatrix4fv(R.u.uMVP,false,new Float32Array(mvp));gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  $("oLH").textContent=$("rLH").value+" mm";$("oCH").textContent=$("rCH").value+" mm";$("oExp").textContent=(+$("rExp").value).toFixed(2)+"×";$("oVeil").textContent=(+$("rVeil").value).toFixed(1)+"×";
  $("rInfo").textContent=(col&&C.sig!==designSig()?"Showing the last conversion; the design changed since. ":"")+(is3d?
    `3D: drag to turn the disc, Shift + drag moves the lamp, wheel = distance · ${cam[2]<0?"back (label side) · ":""}tilt ${Math.round(R3.th)}°, turn ${Math.round(R3.ph)}°, camera ${Math.round(R3.dist)} mm away`+
    ($("rMode").value==="lamp"?` · lamp at x ${R3.lamp[0].toFixed(0)}, y ${R3.lamp[1].toFixed(0)}, ${$("rLH").value} mm high`:" · flash on the camera"):
    `light at x ${R.flash[0].toFixed(0)}, y ${R.flash[1].toFixed(0)}, ${R.flash[2]} mm high · camera at x ${R.cam[0].toFixed(0)}, y ${R.cam[1].toFixed(0)}, ${R.cam[2]} mm high`);
}
function realPoint(e){ // pointer -> light position; the light can go well past the rim (x2.5)
  const b=$("gl").getBoundingClientRect(),x=((e.clientX-b.left)/b.width-.5)*120*2.5,y=-((e.clientY-b.top)/b.height-.5)*120*2.5;
  if($("rMode").value==="phone"){R.cam[0]=x;R.cam[1]=y;R.flash[0]=x+R.flashOff[0];R.flash[1]=y+R.flashOff[1]}else{R.flash[0]=x;R.flash[1]=y}
  requestAnimationFrame(realDraw);
}
$("gl").addEventListener("pointermove",e=>{
  if(D.view==="3d"){if(!e.buttons||!R3.last)return;const dx=e.clientX-R3.last[0],dy=e.clientY-R3.last[1];R3.last=[e.clientX,e.clientY];
    if(e.shiftKey){const f=rad(R3.ph),c=Math.cos(f),s=Math.sin(f),k=1.2;   // the lamp follows the screen: right = (cos, sin), down = -(-sin, cos)
      R3.lamp[0]+=(dx*c+dy*s)*k;R3.lamp[1]+=(dx*s-dy*c)*k}
    else{R3.ph=wrap(R3.ph-dx*.4);R3.th=((R3.th+dy*.3)%360+360)%360}   // all the way round, the back included
    requestAnimationFrame(realDraw);return}
  if(e.pointerType==="mouse"||e.buttons)realPoint(e)});
$("gl").addEventListener("pointerdown",e=>{$("gl").setPointerCapture(e.pointerId);if(D.view==="3d"){R3.last=[e.clientX,e.clientY];return}realPoint(e)});
$("gl").addEventListener("wheel",e=>{if(D.view!=="3d")return;e.preventDefault();R3.dist=Math.max(140,Math.min(1200,R3.dist*Math.pow(1.0015,e.deltaY)));requestAnimationFrame(realDraw)},{passive:false});
$("rMode").onchange=()=>{if($("rMode").value==="lamp"){const p=D.output==="colour"&&C.lut?C.lut.camera:R.bwPose.cam;R.cam[0]=p[0];R.cam[1]=p[1]}realDraw()};
$("rPose").onclick=()=>{if(D.view==="3d"){R3.th=0;R3.ph=0;R3.dist=D.output==="colour"&&C.lut?C.lut.camera[2]:330;R3.lamp=[-120,140,330];
    if(D.output==="colour"&&C.lut){R.flashOff=[C.lut.flash[0]-C.lut.camera[0],C.lut.flash[1]-C.lut.camera[1]]}realDraw();return}
  if(D.output==="colour"&&C.lut)designPose();else{R.cam=R.bwPose.cam.slice();R.flash=R.bwPose.flash.slice();R.flashOff=[R.flash[0]-R.cam[0],R.flash[1]-R.cam[1]];$("rCH").value=R.cam[2];$("rLH").value=R.flash[2]}realDraw()};
for(const id of["rLH","rCH","rExp","rPhoto","rModel","rVeil"])$(id).oninput=realDraw;
$("rOrbit").onchange=()=>{cancelAnimationFrame(R.raf);if(!$("rOrbit").checked)return;const t0=performance.now();
  const step=now=>{if(!$("rOrbit").checked||D.view==="edit")return;
    if(D.view==="3d"){R3.ph=wrap(R3.ph+.6);realDraw();R.raf=requestAnimationFrame(step);return}
    const a=(now-t0)/4000*Math.PI*2,rr=140;
    if($("rMode").value==="phone"){R.cam[0]=rr*Math.cos(a);R.cam[1]=rr*Math.sin(a);R.flash[0]=R.cam[0]+R.flashOff[0];R.flash[1]=R.cam[1]+R.flashOff[1]}else{R.flash[0]=rr*Math.cos(a);R.flash[1]=rr*Math.sin(a)}
    realDraw();R.raf=requestAnimationFrame(step)};R.raf=requestAnimationFrame(step)};
async function setView(vw){
  if(vw!=="edit"&&!(await realInit()))return;
  D.view=vw;$("vEdit").classList.toggle("on",vw==="edit");$("vReal").classList.toggle("on",vw==="real");$("v3d").classList.toggle("on",vw==="3d");
  $("designSec").classList.toggle("real",vw!=="edit");$("gl").style.cursor=vw==="3d"?"grab":"crosshair";$("gl").style.borderRadius=vw==="3d"?"12px":"50%";
  $("rCH").disabled=vw==="3d";
  if(vw!=="edit"){R.dirty=true;realDraw();if($("rOrbit").checked)$("rOrbit").onchange()}else draw();
}
$("vEdit").onclick=()=>setView("edit");$("vReal").onclick=()=>setView("real");$("v3d").onclick=()=>setView("3d");
window.addEventListener("resize",()=>{if(D.view!=="edit")realDraw()});
for(const id of["rIn","rMax"])$(id).addEventListener("input",()=>{if(D.view!=="edit")realDraw()});

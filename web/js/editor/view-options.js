// Grey view and picture bounds.
"use strict";

D.greyView=(()=>{try{return localStorage.getItem("ds.greyView")==="1"}catch(e){return false}})();
function syncGrey(){$("mGrey").classList.toggle("on",D.greyView&&!$("orig").checked)}
$("mGrey").onclick=()=>{D.greyView=!(D.greyView&&!$("orig").checked);if(D.greyView)$("orig").checked=false;try{localStorage.setItem("ds.greyView",D.greyView?"1":"0")}catch(e){}syncGrey();draw()};
{const was=$("mOrig").onclick;$("mOrig").onclick=()=>{was();syncGrey()}}
syncGrey();

// ================================================ picture bounds, as a guide for cutting a small picture out of the disc
D.bounds=(()=>{try{return localStorage.getItem("ds.bounds")==="1"}catch(e){return false}})();   // off until turned on, then remembered
$("mBounds").classList.toggle("on",D.bounds);
$("mBounds").onclick=()=>{D.bounds=!D.bounds;try{localStorage.setItem("ds.bounds",D.bounds?"1":"0")}catch(e){}$("mBounds").classList.toggle("on",D.bounds);draw()};

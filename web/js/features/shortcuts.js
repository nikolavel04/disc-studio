// Shortcuts, and stopping the server.
"use strict";

// ---- shortcuts and stopping the server
async function scLoad(){try{const r=await api("/api/shortcut"),s=r.state;
    $("scState").textContent=(s.menu||s.desktop||s.autostart)?"Now: "+[s.menu?"in the menu":"",s.desktop?"on the desktop":"",s.autostart?"starts at login":""].filter(Boolean).join(", ")+".":"No shortcut yet.";
    if(s.menu||s.desktop||s.autostart){$("scMenu").checked=s.menu;$("scDesk").checked=s.desktop;$("scAuto").checked=s.autostart}}catch(e){$("scState").textContent="Cannot read the shortcuts: "+e.message}}
$("mShortcut").onclick=()=>{dsCloseMenus();$("dShortcut").showModal();scLoad()};
$("scApply").onclick=async()=>{try{const r=await api("/api/shortcut",{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({menu:$("scMenu").checked,desktop:$("scDesk").checked,autostart:$("scAuto").checked,terminal:$("scTerm").checked})});
    const s=r.state,made=[s.menu?"the applications menu":"",s.desktop?"the desktop":"",s.autostart?"start at login":""].filter(Boolean);
    $("dShortcut").close();say(made.length?`Disc Studio is now in ${made.join(", ")}.\n\nThe shortcut starts the server with the same settings as now and opens the app in the browser. If the server is running already, it only opens the browser.`:"All Disc Studio shortcuts are removed.",{title:"Shortcuts saved",icon:"done"})}
  catch(e){say("Cannot make the shortcut: "+e.message)}};
$("mQuit").onclick=async()=>{dsCloseMenus();if(S.busy){say("A job is running. Wait until it ends, or cancel it first.");return}
  if(!await ask("The server stops and this page stops working until Disc Studio is started again (from its shortcut or the terminal).",{title:"Stop the server?",ok:"Stop it",danger:true}))return;
  try{await api("/api/quit",{method:"POST"});setTimeout(()=>say("The Disc Studio server has stopped. You can close this tab.",{title:"Stopped",icon:"info"}),400)}catch(e){say("Cannot stop it: "+e.message)}};

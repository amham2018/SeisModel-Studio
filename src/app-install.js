/* The online edition as a program of its own: a window and an icon through the browser, and the last version kept for work without internet. */
const studioInstall=(()=>{
'use strict';
const K=studioKit,F=K.field,here=/\/online\.html$/.test(location.pathname)&&(location.protocol==='https:'||location.hostname==='localhost'&&location.search.includes('offline')),alone=()=>matchMedia('(display-mode: standalone)').matches;let ask=null,ready=false;
const W=K.dialog({id:'installWindow',title:'Install and work offline',main:'<div class="inPage"><img src="'+(document.querySelector('link[rel=icon]')?.href||'')+'" alt="" width="84" height="84"><h3 id="inHead"></h3><p id="inText"></p>'+F.button('inGo','Install',{main:true})+'<dl><dt>Without internet</dt><dd id="inOffline"></dd><dt>Your work</dt><dd>Projects stay in this browser and in the files that you save. Your models are not sent anywhere.</dd><dt>Updates</dt><dd>With internet, the newest version opens by itself.</dd></dl></div>'});
function draw(){
 const fox=/Firefox\//.test(navigator.userAgent),done=alone();$('inHead').textContent=done?'SeisModel Studio runs as its own program':'Give SeisModel Studio its own window and icon';$('inGo').hidden=!ask||done;
 $('inText').textContent=done?'You can start it from the desktop, the Start menu or the taskbar.':!here?'This works in the online edition, at amham2018.github.io/SeisModel-Studio.':ask?'One click, no download, no warning from Windows. Remove it like any other program.':fox?'Firefox on Windows can put this page on the taskbar from the address bar, if your version offers it. Edge and Chrome install it as a program.':'Open the menu of the browser and choose Install, or Apps and then Install this site.';
 $('inOffline').textContent=ready?'This version is kept on your computer and starts without a connection. Published grids are kept after you open them once.':here?'This version is being stored on your computer. It takes a few seconds.':'The file that you opened already works without a connection.';
}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();ask=e;if(W.box.open)draw()});addEventListener('appinstalled',()=>{ask=null;if(W.box.open)draw()});
W.click('inGo',async()=>{const e=ask;ask=null;e?.prompt();await e?.userChoice.catch(()=>{});draw()});W.hooks.open=draw;W.hooks.draw=draw;
if(here&&'serviceWorker' in navigator){
 const l=document.createElement('link');l.rel='manifest';l.href='app.webmanifest';document.head.append(l);
 // The first visit is over before the worker starts, so the page is stored once by hand.
 const keep=async()=>{try{await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready;const box=await caches.open('seismodel-studio'),key=location.origin+location.pathname;if(!await box.match(key)){const r=await fetch(key);if(r.ok)await box.put(key,r)}ready=!!await box.match(key);if(W.box.open)draw()}catch{}};
 if(document.readyState==='complete')setTimeout(keep,4000);else addEventListener('load',()=>setTimeout(keep,4000),{once:true});
}
return {open:W.open,box:W.box,get ready(){return ready}};
})();
window.studioInstall=studioInstall;

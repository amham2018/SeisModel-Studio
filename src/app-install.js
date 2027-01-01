/* The online edition as a program of its own: a window and an icon through the browser, and the last version kept for work without internet. */
const studioInstall=(()=>{
'use strict';
const K=studioKit,F=K.field,here=/\/(?:online\.html|index\.html)?$/.test(location.pathname)&&(location.protocol==='https:'&&!location.hostname.endsWith('.invalid')||location.hostname==='localhost'&&location.search.includes('offline')),alone=()=>matchMedia('(display-mode: standalone)').matches;let ask=null,ready=false;
const W=K.dialog({id:'installWindow',title:'Install and work offline',main:'<div class="inPage"><img src="'+(document.querySelector('link[rel=icon]')?.href||'')+'" alt="" width="84" height="84"><h3 id="inHead"></h3><p id="inText"></p>'+F.button('inGo','Install',{main:true})+'<dl><dt>Without internet</dt><dd id="inOffline"></dd><dt>Your work</dt><dd>Projects stay in this browser and in the files that you save. Your models are not sent anywhere.</dd><dt>Updates</dt><dd>With internet, the newest version opens by itself.</dd></dl><h4>Check of this computer</h4><dl id="inCheck"></dl></div>'});
// Everything a program of its own needs, looked up now and not assumed
async function check(){
 const gpu=await (async()=>{try{const a=await navigator.gpu?.requestAdapter();return a?a.info?.description||a.info?.vendor||'Found':''}catch{return ''}})(),room=await navigator.storage?.estimate?.().catch(()=>null),safe=await navigator.storage?.persisted?.().catch(()=>false),gb=v=>(v/1073741824).toFixed(v<1e10?1:0)+' GB';
 const list=[['Own window',alone()?'Yes':ask?'Ready to install':here?'Not installed, or open in the browser':'Needs the online edition'],['Starts without internet',ready?'Yes':here?'Not yet':'This file does'],['Opens .seismodel, .sgy and .las by double click','launchQueue' in window?(alone()?'Yes':'After the install'):'Not in this browser'],['Graphics card',gpu?gpu+', fast waves':'Not offered by the browser, the processor does the work'],['Room for saved data',room?.quota?gb(room.usage||0)+' used of '+gb(room.quota):'Unknown'],['Saved data is protected',safe?'Yes':'The browser may clear it when the disk is full. Installing protects it.']];
 $('inCheck').replaceChildren(...list.flatMap(([a,b])=>[Object.assign(document.createElement('dt'),{textContent:a}),Object.assign(document.createElement('dd'),{textContent:b})]));return list}
// A button in the top bar for as long as the browser offers the install
const button=Object.assign(document.createElement('button'),{type:'button',id:'inTop',textContent:'Install',title:'Give SeisModel Studio its own window and icon',hidden:true});button.onclick=()=>W.open();
const offer=()=>{const a=$('asOpen');if(a&&!button.isConnected)a.before(button);button.hidden=!ask||alone()};
function draw(){
 offer();check();
 const fox=/Firefox\//.test(navigator.userAgent),done=alone();$('inHead').textContent=done?'SeisModel Studio runs as its own program':'Give SeisModel Studio its own window and icon';$('inGo').hidden=!ask||done;
 $('inText').textContent=done?'You can start it from the desktop, the Start menu or the taskbar.':!here?'This works in the online edition, at amham2018.github.io/SeisModel-Studio.':ask?'One click, no download, no warning from Windows. Remove it like any other program.':fox?'Firefox on Windows can put this page on the taskbar from the address bar, if your version offers it. Edge and Chrome install it as a program.':'Open the menu of the browser and choose Install, or Apps and then Install this site.';
 $('inOffline').textContent=ready?'This version is kept on your computer and starts without a connection. Published grids are kept after you open them once.':here?'This version is being stored on your computer. It takes a few seconds.':'The file that you opened already works without a connection.';
}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();ask=e;offer();if(W.box.open)draw()});addEventListener('appinstalled',()=>{ask=null;offer();navigator.storage?.persist?.().catch(()=>{});if(W.box.open)draw()});
if(alone())navigator.storage?.persist?.().catch(()=>{});
W.click('inGo',async()=>{const e=ask;ask=null;e?.prompt();await e?.userChoice.catch(()=>{});draw()});W.hooks.open=draw;W.hooks.draw=draw;
if(here&&'serviceWorker' in navigator){
 const l=document.createElement('link');l.rel='manifest';l.href='app.webmanifest';document.head.append(l);
 // The first visit is over before the worker starts, so the page is stored once by hand.
 const keep=async()=>{try{await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready;const box=await caches.open('seismodel-studio'),key=location.origin+location.pathname;if(!await box.match(key)){const r=await fetch(key);if(r.ok)await box.put(key,r)}const start=new URL('online.html',location.href).href;if(key!==start&&!await box.match(start)){const r=await fetch(start);if(r.ok)await box.put(start,r)}ready=!!await box.match(key)&&!!await box.match(start);if(W.box.open)draw()}catch{}};
 if(document.readyState==='complete')setTimeout(keep,4000);else addEventListener('load',()=>setTimeout(keep,4000),{once:true});
}
// The jump list of the icon: right-click it on the taskbar
const jumps={shoot:()=>studioWaves.open(),earths:()=>studioEarthLibrary.open(),projects:()=>$('wsModelName').click(),data:()=>studioMenu.run('Saved data')};
async function arrive(){const f=jumps[new URLSearchParams(location.search).get('open')];if(!f)return;await K.ready();f()}
addEventListener('load',()=>setTimeout(()=>arrive().catch(()=>{}),300),{once:true});
return {open:W.open,box:W.box,check,get ready(){return ready}};
})();
window.studioInstall=studioInstall;

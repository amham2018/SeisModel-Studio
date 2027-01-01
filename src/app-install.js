/* The online edition as a program of its own: a window and an icon through the browser, and the last version kept for work without internet. */
const studioInstall=(()=>{
'use strict';
const K=studioKit,F=K.field,here=/\/(?:online\.html|index\.html)?$/.test(location.pathname)&&(location.protocol==='https:'&&!location.hostname.endsWith('.invalid')||location.hostname==='localhost'&&location.search.includes('offline')),alone=()=>matchMedia('(display-mode: standalone)').matches;let ask=null,ready=false;
const W=K.dialog({id:'installWindow',title:'Install and work offline',main:'<div class="inPage"><img src="'+(document.querySelector('link[rel=icon]')?.href||'')+'" alt="" width="84" height="84"><h3 id="inHead"></h3><section id="inWin"><h4>Portable Windows program</h4><p>One .exe file, nothing to install. Save it anywhere, also on a USB stick, and start it. It works without internet and keeps your projects in a folder beside it.</p><a id="inExe" class="inMain" href="https://github.com/amham2018/SeisModel-Studio/releases/download/windows/SeisModel-Studio.exe">Download the .exe</a><p class="inSmall">Windows may say that the publisher is unknown, because the file is not signed yet. Choose More info, then Run anyway. GitHub builds, scans and tests every version. <a href="https://github.com/amham2018/SeisModel-Studio/releases/tag/windows" target="_blank" rel="noopener">Version and checksum</a></p></section><section id="inWeb"><h4>App through the browser</h4><p id="inText"></p>'+F.button('inGo','Install',{main:true})+F.button('inEdge','Open in Edge')+F.button('inCopy','Copy the address')+'</section><dl><dt>Without internet</dt><dd id="inOffline"></dd><dt>Your work</dt><dd>Projects stay in this browser and in the files that you save. Your models are not sent anywhere.</dd><dt>Updates</dt><dd>With internet, the newest version opens by itself.</dd></dl><h4>Check of this computer</h4><dl id="inCheck"></dl></div>'});
// Everything a program of its own needs, looked up now and not assumed
async function check(){
 const gpu=await (async()=>{try{const a=await navigator.gpu?.requestAdapter();return a?a.info?.description||a.info?.vendor||'Found':''}catch{return ''}})(),room=await navigator.storage?.estimate?.().catch(()=>null),safe=await navigator.storage?.persisted?.().catch(()=>false),gb=v=>(v/1073741824).toFixed(v<1e10?1:0)+' GB';
 const list=[['Own window',alone()?'Yes':ask?'Ready to install':here?'Not installed, or open in the browser':'Needs the online edition'],['Starts without internet',ready?'Yes':here?'Not yet':'This file does'],['Opens .seismodel, .sgy and .las by double click','launchQueue' in window?(alone()?'Yes':'After the install'):'Not in this browser'],['Graphics card',gpu?gpu+', fast waves':'Not offered by the browser, the processor does the work'],['Room for saved data',room?.quota?gb(room.usage||0)+' used of '+gb(room.quota):'Unknown'],['Saved data is protected',safe?'Yes':'The browser may clear it when the disk is full. Installing protects it.']];
 $('inCheck').replaceChildren(...list.flatMap(([a,b])=>[Object.assign(document.createElement('dt'),{textContent:a}),Object.assign(document.createElement('dd'),{textContent:b})]));return list}
// What to do in each browser. Only Edge, Chrome and their relatives let a page ask for the install itself.
const site='https://amham2018.github.io/SeisModel-Studio/',agent=navigator.userAgent,windows=/Windows/.test(agent),kind=/Edg\//.test(agent)?'edge':/Firefox\//.test(agent)?'firefox':/Chrome\//.test(agent)?'chrome':/Safari\//.test(agent)?'safari':'',program=location.hostname.endsWith('.invalid');
const how={edge:'In the menu … of Edge choose Apps, then Install this site as an app. If you see Open in app in the address bar instead, it is installed already.',chrome:'In the menu ⋮ of Chrome choose Cast, save and share, then Install page as app. If you see Open in app in the address bar instead, it is installed already.',safari:'On a Mac choose File, then Add to Dock.',firefox:windows?'Firefox cannot install a site as a program, but Edge is on every Windows computer. Press Open in Edge and then Install there. Work saved in Firefox stays in Firefox: save a project file to take it with you.':'Firefox cannot install a site as a program. Open the address in Chrome or Edge and press Install there.'};
// A button in the top bar, in every browser. It is gone only in the installed program
const button=Object.assign(document.createElement('button'),{type:'button',id:'inTop',textContent:'Install',title:'Give SeisModel Studio its own window and icon'});
async function install(){const e=ask;ask=null;e.prompt();await e.userChoice?.catch(()=>{});offer();if(W.box.open)draw()}
button.onclick=()=>windows||!ask?W.open():install().catch(()=>W.open());
const offer=()=>{const a=$('asOpen');if(a&&!button.isConnected)a.before(button);button.hidden=alone()||program};
function draw(){
 offer();check();
 const done=alone()||program;$('inWin').hidden=done||!windows;$('inHead').textContent=done?'SeisModel Studio runs as its own program':'SeisModel Studio on your desktop';$('inGo').hidden=!ask||done;$('inEdge').hidden=!!ask||done||!windows||kind==='edge'||kind==='chrome'&&here;$('inCopy').hidden=!!ask||done;
 $('inText').textContent=done?'You can start it from the desktop, the Start menu or the taskbar.':ask?'One click, no warning from Windows, and it updates by itself. Remove it like any other program.':(here?'':'The program is installed from the site, '+site+'. ')+(how[kind]||'Open the site in Edge or Chrome and press Install there.');
 $('inOffline').textContent=ready?'This version is kept on your computer and starts without a connection. Published grids are kept after you open them once.':here?'This version is being stored on your computer. It takes a few seconds.':'The file that you opened already works without a connection.';
}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();ask=e;offer();if(W.box.open)draw()});addEventListener('appinstalled',()=>{ask=null;offer();navigator.storage?.persist?.().catch(()=>{});if(W.box.open)draw()});
if(alone())navigator.storage?.persist?.().catch(()=>{});
W.click('inGo',install);W.click('inEdge',()=>{const a=document.createElement('a');a.href='microsoft-edge:'+site+'?open=install';a.click();W.say('If Edge did not open, copy the address and paste it there.')});W.click('inCopy',async()=>{try{await navigator.clipboard.writeText(site);W.say('Copied: '+site)}catch{W.say('The address is '+site)}});W.hooks.open=draw;W.hooks.draw=draw;
if(here&&'serviceWorker' in navigator){
 const l=document.createElement('link');l.rel='manifest';l.href='app.webmanifest';document.head.append(l);
 // The first visit is over before the worker starts, so the page is stored once by hand.
 const keep=async()=>{try{await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready;const box=await caches.open('seismodel-studio'),key=location.origin+location.pathname;if(!await box.match(key)){const r=await fetch(key);if(r.ok)await box.put(key,r)}const start=new URL('online.html',location.href).href;if(key!==start&&!await box.match(start)){const r=await fetch(start);if(r.ok)await box.put(start,r)}ready=!!await box.match(key)&&!!await box.match(start);if(W.box.open)draw()}catch{}};
 if(document.readyState==='complete')setTimeout(keep,4000);else addEventListener('load',()=>setTimeout(keep,4000),{once:true});
}
// The jump list of the icon: right-click it on the taskbar
const jumps={install:()=>W.open(),shoot:()=>studioWaves.open(),earths:()=>studioEarthLibrary.open(),projects:()=>$('wsModelName').click(),data:()=>studioMenu.run('Saved data')};
async function arrive(){const f=jumps[new URLSearchParams(location.search).get('open')];if(!f)return;await K.ready();f()}
offer();addEventListener('load',()=>{offer();setTimeout(()=>arrive().catch(()=>{}),300)},{once:true});
return {open:W.open,box:W.box,check,get ready(){return ready}};
})();
window.studioInstall=studioInstall;

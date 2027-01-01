/* The start page: new and recent work on the left, and six examples that run by themselves. */
const studioHome=(()=>{
'use strict';
const K=studioKit,key='seismodel.home',kept=()=>{try{return localStorage.getItem(key)!=='off'}catch{return false}};
const pictures={salt:'@@SEIS_PICTURE:src/home/salt.webp@@',waves:'@@SEIS_PICTURE:src/home/waves.webp@@',space:'@@SEIS_PICTURE:src/home/space.webp@@',inversion:'@@SEIS_PICTURE:src/home/inversion.webp@@',picture:'@@SEIS_PICTURE:src/home/picture.webp@@',find:'@@SEIS_PICTURE:src/home/find.webp@@',kinds:'@@SEIS_PICTURE:src/home/kinds.webp@@',oil:'@@SEIS_PICTURE:src/home/oil.webp@@',squeeze:'@@SEIS_PICTURE:src/home/squeeze.webp@@'};
const build=(name,o={},shoot)=>studioEarthLibrary.build(name,{section:'psf',...o},shoot),command=(menu,name)=>studioDesk.menus[menu].find(a=>a?.[0]===name)[2]();
const shows=[
 ['salt','Watch salt rise','Seven million years as a movie. Sediment presses on salt, and walls and minibasins grow.',()=>studioBasin.demo('salt','block')],
 ['waves','Shoot through a salt basin','A real wave-equation shot. The record grows while the wave travels.',()=>build('grown-minibasins',{detail:'Quick',seed:2,section:'convolution'},true)],
 ['oil','Follow oil into its traps','Forty-five million years. The source rock gets hot, oil climbs through the sands and fills the traps over salt.',()=>studioBasin.demo('oil','charge')],
 ['squeeze','Bury mud too fast','Water is trapped, pressure builds up and the rock stays slow. See the drilling window of any well.',()=>studioBasin.demo('rapid','pressure')],
 ['space','Turn a volume in 3D','Salt and sands inside the seismic. Drag to turn, pull a frame to move a section.',async()=>{await build('grown-minibasins',{shape:'volume',detail:'Quick',seed:3,section:'convolution'});command('View','3D only')}],
 ['inversion','Recover the velocity','Full-waveform inversion starts from a smooth guess, and the layers and faults come back step by step.',()=>studioRecover.demo()],
 ['picture','Turn a picture into seismic','Load a drawing or a cliff photo. Its colours become rocks, and you see how seismic would show them.',()=>studioPicture.open()],
 ['find','Find the oil','A hidden basin, five wells and a budget. You see only the seismic. Everyone gets the same basin of the day.',()=>studioProspect.open()],
 ['kinds','Make it look like field data','One earth as broadband marine, an old line, desert or mountains.',async()=>{await build('growth-delta',{detail:'Quick',section:'convolution'});studioDataKinds.open()}]
];
const starts=[['Choose a detailed earth','library',()=>studioEarthLibrary.open()],['Compose a basin','geology',()=>studioEarthLibrary.compose()],['Grow a basin through time','time',()=>studioBasin.open()],['Studies and ready models','inspired',()=>studioStart.open()],['Find the best target of a basin','inspired',async()=>{await build('growth-delta',{detail:'Quick',section:'convolution'});studioDecide.open();await studioDecide.run()}],['Import a velocity grid','grid',()=>studioMenu.run('Import grid')],['Open a file of any kind','open',()=>studioOpenAny.open()],['Guided work','guide',()=>studioGuides.open()]];
const W=K.dialog({id:'homeWindow',title:'Start',main:'<div class="hmPage"><div class="hmLeft"><h2>Build an earth. Shoot it. See what seismic shows.</h2><h3>Start</h3><div id="hmStarts" class="hmList"></div><h3>Recent projects</h3><div id="hmRecent" class="hmList"></div><label class="rsTick"><input type="checkbox" id="hmKeep"> Show this page when the program opens</label></div><div class="hmRight"><h3>Examples that run by themselves</h3><div id="hmShows" class="hmShows"></div></div></div>'});
let working=false;
async function go(f){if(working)return;working=true;W.box.classList.add('hmBusy');W.say('One moment…');try{await K.ready();await studioMovies.box.close();await f();W.say('');if(W.box.open)W.close()}catch(e){if(e)W.say(e.message,true)}finally{working=false;W.box.classList.remove('hmBusy')}}
const row=(text,small,f)=>{const b=document.createElement('button'),t=document.createElement('span');b.type='button';t.textContent=text;b.append(t);if(small){const s=document.createElement('small');s.textContent=small;b.append(s)}b.onclick=f;return b};
for(const [text,,f] of starts)$('hmStarts').append(row(text,'',()=>{W.close();f()}));
for(const [k,title,text,f] of shows){const b=document.createElement('button'),im=document.createElement('img'),t=document.createElement('b'),s=document.createElement('span');b.type='button';im.src=pictures[k];im.alt='';t.textContent=title;s.textContent=text;b.append(im,t,s);b.onclick=()=>go(f);$('hmShows').append(b)}
async function recent(){const host=$('hmRecent');try{const list=[...(await studioProjects.latestProjects()).values()].sort((a,b)=>b.date-a.date).slice(0,6);host.replaceChildren(...list.map(e=>row(e.name||'Untitled model',new Date(e.date).toLocaleString([],{dateStyle:'medium',timeStyle:'short'}),()=>go(()=>studioProjects.openEntry(e)))));if(!list.length)host.append(Object.assign(document.createElement('p'),{textContent:'Models you change are kept here, on this computer.'}))}catch{host.replaceChildren(Object.assign(document.createElement('p'),{textContent:'This browser keeps no local projects.'}))}}
$('hmKeep').onchange=e=>{try{localStorage.setItem(key,e.target.checked?'on':'off')}catch{}};
W.hooks.open=()=>{$('hmKeep').checked=kept();recent()};
// Opens by itself, except for a link to a model, on small screens and when a script drives the page.
function arrive(){if(navigator.webdriver||!kept()||innerWidth<=950||/^#m1=/.test(location.hash)||/[?&](example|view|find|open)=/.test(location.search))return;W.open()}
return {open:W.open,arrive,shows,go,box:W.box};
})();
window.studioHome=studioHome;

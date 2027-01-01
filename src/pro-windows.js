// One frame for every window: icon, title, tools, enlarge and close. The title and the close button are the ones the window already has.
const studioWindows=(()=>{
'use strict';
const icon=name=>'<svg class="pro-icon" viewBox="0 0 256 256" aria-hidden="true">'+studioIconSet[name]+'</svg>';
const icons={bornWindow:'scatter',galleryWindow:'database',sendWindow:'toimage',sectionEarthWindow:'toearth',openAnyWindow:'importing',netWindow:'neurons',automateWindow:'repeat',mappingWindow:'ruler',surfaceWindow:'mesh',wellPanel:'wellpair',volumeWindow:'cube',trackWindow:'crosshair',landWindow:'contour',visibilityWindow:'eye',plumeWindow:'cloud',boreholeWindow:'borehole',anglesWindow:'anglearc',kindsWindow:'label',basinWindow:'hourglass',moviesWindow:'film',homeWindow:'house',fieldsWindow:'magnet',scenarioWindow:'branches',reportWindow:'notes',guidesWindow:'guide',traceInspector:'tracecheck',surveyDesigner:'designer',fxLab:'wand',transformLab:'totransform',waveSetup:'wavelet',methodSetup:'method',methodCompare:'versus',outputSet:'sheets',trainingSet:'cap',geologyBuilder:'pickaxe',faultGallery:'faultset',shareWindow:'link',wellsWindow:'well',realWindow:'recorded',waveLab:'seismic',waveVolume:'cube',scienceLab:'tracefile',modelLab:'lab',prestackLine:'gather',reservoirWindow:'pools',propertyWindow:'grains',fieldSurvey:'vessel',quality:'quality',qStudy:'quality',qFlat:'quality',qOrbit:'cube',psLab:'quality',volumeView:'cube',studioHelp:'help',wsSettings:'gear',wsLog:'log',wsInfo:'summary',commandMenu:'all',runComparison:'compare',studioProjects:'projects',datasetLibrary:'library',linkedViewer:'paired',tuneDialog:'effects',geoQC:'geology',regionalMapDialog:'mapping',projectRelink:'importing',libraryPrompt:'library',wellTie:'tie',spectrumWindow:'spectrum',studioToolWindow:'gear',startWindow:'newdoc',prospectWindow:'drop',earthLibrary:'geology',earthEdit:'pencil',trapWindow:'trap',pictureWindow:'picture',wellPlanWindow:'deviated',targetWindow:'aim',siteWindow:'turbine',decideWindow:'signpost',studyWindow:'target',riskWindow:'bars',doubtWindow:'bell',outcropWindow:'cliff',partsWindow:'partsof',physicsWindow:'atom',besideWindow:'beside',overburdenWindow:'sinking',blendWindow:'sweep',quakeWindow:'quake',fractureWindow:'fractures',electricWindow:'bolt',equationWindow:'integral',recoverWindow:'exchange',nearWindow:'diving',turnWindow:'sigma',likeWindow:'alike',noiseLab:'trace',rankWindow:'podium',figureWindow:'camera',pageWindow:'webpage',earthRun:'toimage',mapWindow:'network',ownWindow:'code',proofWindow:'shield',installWindow:'computer'};
const small=()=>innerWidth<700,redraw=()=>dispatchEvent(new Event('resize'));
const place=(w,s)=>{for(const [k,v] of Object.entries(s))v===null?w.style.removeProperty(k):w.style.setProperty(k,v,'important');w.studioMoved?.()};
const fresh={position:null,left:null,top:null,right:null,bottom:null,margin:null,width:null,height:null};
// Keep the window where it is before it is moved or resized, so that it no longer recentres itself.
function pin(w){const r=w.getBoundingClientRect();place(w,{position:'fixed',left:r.left+'px',top:r.top+'px',right:'auto',bottom:'auto',margin:'0'});return r}
function inside(w){if(!w.style.left||w.classList.contains('pro-max')||w.classList.contains('pro-docked'))return;const r=w.getBoundingClientRect();if(!r.width)return;place(w,{left:Math.max(80-r.width,Math.min(innerWidth-80,r.left))+'px',top:Math.max(0,Math.min(innerHeight-40,r.top))+'px'})}
const stored=new WeakMap();
function enlarge(w,b){
 const on=w.classList.toggle('pro-max');if(on){stored.set(w,Object.fromEntries(Object.keys(fresh).map(k=>[k,w.style.getPropertyValue(k)||null])));place(w,fresh)}else place(w,stored.get(w));
 b.setAttribute('aria-pressed',on);b.title=on?'Restore size':'Enlarge';b.setAttribute('aria-label',b.title);inside(w);redraw();
}
const label=b=>(b.getAttribute('aria-label')||b.textContent).trim();
// The title bar covers the padding of the window.
const edges=w=>{const s=getComputedStyle(w);for(const k of ['top','right','left'])w.style.setProperty('--win-'+k,s.getPropertyValue('padding-'+k))};
function frame(w){
 if(w.querySelector(':scope>.pro-win')||w.id==='stCommandDialog')return;
 const own=s=>[...w.querySelectorAll(s)].filter(n=>n.closest('dialog,[popover]')===w),buttons=own('button');
 const title=document.getElementById(w.getAttribute('aria-labelledby'))||own('h2,h3,strong')[0]||Object.assign(document.createElement('strong'),{textContent:w.getAttribute('aria-label')||''});
 let close=buttons.find(b=>/^close\b/i.test(label(b)));
 if(!close){const leave=buttons.find(b=>/^(cancel|back|done)\b/i.test(label(b)));close=document.createElement('button');close.type='button';close.textContent='Close';close.onclick=()=>leave?leave.click():w.close()}
 const old=[title.parentElement,close.parentElement],bar=document.createElement('div'),mark=document.createElement('span'),tools=document.createElement('span'),big=document.createElement('button');
 bar.className='pro-win';mark.className='pro-win-icon';mark.innerHTML=icon(icons[w.id]||'summary');title.classList.add('pro-win-title');tools.className='pro-win-tools';
 Object.assign(big,{type:'button',title:'Enlarge',innerHTML:icon('enlarge')});big.setAttribute('aria-label','Enlarge');big.className='pro-win-big';big.onclick=()=>enlarge(w,big);
 close.classList.add('pro-win-close');close.title='Close';if(!/^close/i.test(label(close)))close.setAttribute('aria-label','Close');
 const out=document.createElement('button');Object.assign(out,{type:'button',className:'pro-win-out',title:'Open in its own window, or back in the workspace',innerHTML:icon('pane')});out.setAttribute('aria-label','Own window or workspace');out.onclick=()=>detach(w);out.hidden=w.localName!=='dialog'||!w.id||inFront.has(w.id);close.addEventListener('click',()=>{const i=docked.indexOf(w);if(i>=0){docked.splice(i,1);tell()}back(w)});
 bar.append(mark,title,tools,out,big,close);w.prepend(bar);w.classList.add('pro-window');if(w.localName!=='dialog'||w.open)edges(w);// a closed dialog is measured when it opens

 for(const row of old)if(row&&row!==w&&row!==bar&&!row.children.length)row.classList.add('pro-win-gone');
 if(w.id&&window.studioSpectrum?.serves(w.id)){const b=document.createElement('button');b.type='button';b.className='pro-win-spectrum';b.title='Spectrum of this window';b.innerHTML=icon('spectrum')+'<span>Spectrum</span>';b.onclick=()=>studioSpectrum.open(w);tools.append(b)}
 if(!out.hidden&&window.studioAssistant){const b=document.createElement('button');Object.assign(b,{type:'button',className:'pro-win-help',title:'What is this window for?',innerHTML:icon('help')});b.setAttribute('aria-label','Explain this window');b.onclick=()=>studioAssistant.window(w);bar.insertBefore(b,out)}
 if(w.localName==='dialog'&&!w.querySelector('[autofocus]')){bar.tabIndex=-1;bar.autofocus=true}
 let grab=null;
 bar.addEventListener('pointerdown',e=>{if(e.button||small()||w.classList.contains('pro-max')||w.classList.contains('pro-docked')||e.target.closest('button,input,select'))return;const r=pin(w);grab={x:e.clientX-r.left,y:e.clientY-r.top};bar.setPointerCapture(e.pointerId);e.preventDefault()});
 bar.addEventListener('pointermove',e=>{if(!grab)return;place(w,{left:e.clientX-grab.x+'px',top:Math.max(0,e.clientY-grab.y)+'px'})});
 const drop=()=>{if(grab){grab=null;inside(w)}};bar.addEventListener('pointerup',drop);bar.addEventListener('pointercancel',drop);
 bar.addEventListener('dblclick',e=>{if(!e.target.closest('button')&&!w.classList.contains('pro-docked'))big.click()});
 // The browser's own corner grip changes width and height.
 w.addEventListener('pointerdown',e=>{const r=w.getBoundingClientRect();if(e.target===w&&r.right-e.clientX<20&&r.bottom-e.clientY<20)pin(w)},true);
}
// Called once, when every window of the page exists. Windows made later are framed as they appear.
/* Windows open inside the workspace, one tab each. Short questions stay in front of the page. */
const inFront=new Set(['libraryPrompt','projectRelink','wsSettings','wsLog','wsInfo','commandMenu','stCommandDialog','studioProjects','tuneDialog','qFlat','qOrbit','qStudy','psLab','mappingWindow','shareWindow','startWindow','guidesWindow','studioHelp','sendWindow']),floatKey='seismodel.floating.v1',openers=new Map(),docked=[],modal=HTMLDialogElement.prototype.showModal;
let loose=new Set(),front=null,turn=0;const used=new WeakMap(),from=new WeakMap();try{loose=new Set(JSON.parse(localStorage.getItem(floatKey))||[])}catch{}
const docks=w=>w.classList.contains('pro-window')&&!!w.id&&!inFront.has(w.id)&&!loose.has(w.id)&&innerWidth>950,tell=()=>document.dispatchEvent(new Event('studio-dock'));
// A window that is left for another tab keeps its run. Only its own close button, or the one of its tab, ends it.
const parked=new Set(),running=w=>[...w.querySelectorAll('button')].some(b=>/^stop$/i.test(b.textContent.trim())&&!b.disabled&&!b.closest('[hidden]')),keeps=w=>w.id==='scienceLab'||running(w),park=w=>{if(keeps(w))parked.add(w);w.close()};
addEventListener('close',e=>{if(!parked.delete(e.target))return;e.stopImmediatePropagation();if(e.target===front){front=null;tell()}document.dispatchEvent(new Event('studio-parked'))},true);
const nameOf=w=>w.querySelector('.pro-win-title')?.textContent.trim()||'Window';
HTMLDialogElement.prototype.showModal=function(){
 if(this.open)return;if(!docks(this)){this.classList.remove('pro-docked');modal.call(this);return}
 const was=front;front=this;if(was&&was!==this){if(from.get(was)!==this)from.set(this,was);if(was.open)park(was)}else if(!was)from.delete(this);this.classList.remove('pro-max');this.classList.add('pro-docked');place(this,fresh);if(!docked.includes(this))docked.push(this);used.set(this,++turn);this.show();
 // Ten tabs are enough. The one left longest ago goes, unless it is calculating.
 while(docked.length>10){const old=docked.filter(w=>w!==this&&!running(w)).sort((a,b)=>(used.get(a)||0)-(used.get(b)||0))[0];if(!old)break;shut(old)}tell();
};
// A window that was opened from another one gives the place back to it when it is closed. After Apply or Use the model is what you want to see.
const back=w=>{const f=from.get(w);from.delete(w);if(f&&f!==w)setTimeout(()=>{if(!front&&docked.includes(f)&&!f.open)bring(f)},40)};
document.addEventListener('close',e=>{const w=e.target;if(w===front){front=null;tell();}
 // Cancel and Apply finish a setup window, so its tab goes too.
 if(['waveSetup','methodSetup'].includes(w.id)&&docked.includes(w)){docked.splice(docked.indexOf(w),1);tell()}},true);
const leave=()=>{if(front)park(front)},shut=w=>{const i=docked.indexOf(w);if(i>=0)docked.splice(i,1);const busyThere=!w.open&&keeps(w),here=w===front;if(w.open){w.close();if(here)back(w)}else if(busyThere)w.dispatchEvent(new Event('close'));tell()};
const bring=w=>{if(w===front)return;// The SEG-Y window keeps its survey; its command would begin anew.
 const f=w.id!=='scienceLab'&&openers.get(w.id);f&&f();if(front!==w&&!w.open)setTimeout(()=>{if(!w.open)w.showModal()},60)};
// Called after a command: the command that opened a window brings it back later.
const opened=f=>{if(front)openers.set(front.id,f)};
function detach(w){const out=w.classList.contains('pro-docked');out?loose.add(w.id):loose.delete(w.id);try{localStorage.setItem(floatKey,JSON.stringify([...loose]))}catch{}if(out)shut(w);else w.close();setTimeout(()=>w.showModal())}
// The window in front hears a key first, also when the focus went away after a drag. It may use Escape to put a tool down.
let asking=false;const heard=e=>{asking=true;try{return !front.dispatchEvent(new KeyboardEvent('keydown',{key:e.key,code:e.code,ctrlKey:e.ctrlKey,metaKey:e.metaKey,shiftKey:e.shiftKey,altKey:e.altKey,cancelable:true}))}finally{asking=false}};
document.addEventListener('keydown',e=>{
 if(asking||e.defaultPrevented||!front||document.querySelector('dialog:modal,:popover-open'))return;if(e.key!=='Escape'){if(e.target===document.body&&heard(e)){e.preventDefault();e.stopPropagation()}return}
 if(e.target.matches?.('input[type=search]')&&e.target.value)return;if(heard(e)){e.preventDefault();e.stopPropagation();return}
 e.preventDefault();e.stopPropagation();if(front.dispatchEvent(new Event('cancel',{cancelable:true})))shut(front);
},true);
let ready=false;
function all(){
 for(const w of document.querySelectorAll('dialog'))frame(w);if(ready)return;ready=true;
 new MutationObserver(list=>{if(list.some(m=>[...m.addedNodes].some(n=>n.localName==='dialog')))all()}).observe(document.body,{childList:true});
}
new MutationObserver(list=>{for(const {target:w} of list)if(w.localName==='dialog'&&w.open){edges(w);if(small())place(w,fresh);else inside(w)}}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
addEventListener('resize',()=>{for(const w of document.querySelectorAll('.pro-window')){if(w.localName==='dialog'&&w.open)edges(w);inside(w)}});
return {frame,all,icon,back,pin,place,small,inside,fresh,opened,leave,shut,bring,nameOf,running,get docked(){return docked},get front(){return front}};
})();

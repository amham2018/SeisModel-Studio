// One frame for every window: icon, title, tools, enlarge and close. The title and the close button are the ones the window already has.
const studioWindows=(()=>{
'use strict';
const icon=name=>'<svg class="pro-icon" viewBox="0 0 256 256" aria-hidden="true">'+studioIconSet[name]+'</svg>';
const icons={mappingWindow:'survey',surfaceWindow:'earth',wellPanel:'well',volumeWindow:'seismic',trackWindow:'pick',landWindow:'geology',visibilityWindow:'check',scenarioWindow:'grains',reportWindow:'notes',guidesWindow:'inspired',traceInspector:'trace',surveyDesigner:'designer',fxLab:'effects',transformLab:'display',waveSetup:'wavelet',methodSetup:'method',methodCompare:'compare',outputSet:'export',trainingSet:'library',geologyBuilder:'geology',faultGallery:'inspired',shareWindow:'export',wellsWindow:'well',realWindow:'seismic',waveLab:'seismic',waveVolume:'cube',scienceLab:'seismic',modelLab:'lab',prestackLine:'flow',reservoirWindow:'time',propertyWindow:'grains',fieldSurvey:'designer',quality:'quality',qStudy:'quality',qFlat:'quality',qOrbit:'cube',psLab:'quality',volumeView:'cube',studioHelp:'help',wsSettings:'gear',wsLog:'log',wsInfo:'summary',commandMenu:'all',runComparison:'compare',studioProjects:'projects',datasetLibrary:'library',linkedViewer:'link',tuneDialog:'effects',geoQC:'geology',regionalMapDialog:'regional',projectRelink:'importing',libraryPrompt:'library',wellTie:'tie',spectrumWindow:'spectrum',studioToolWindow:'gear'};
const small=()=>innerWidth<700,redraw=()=>dispatchEvent(new Event('resize'));
const place=(w,s)=>{for(const [k,v] of Object.entries(s))v===null?w.style.removeProperty(k):w.style.setProperty(k,v,'important');w.studioMoved?.()};
const fresh={position:null,left:null,top:null,right:null,bottom:null,margin:null,width:null,height:null};
// Keep the window where it is before it is moved or resized, so that it no longer recentres itself.
function pin(w){const r=w.getBoundingClientRect();place(w,{position:'fixed',left:r.left+'px',top:r.top+'px',right:'auto',bottom:'auto',margin:'0'});return r}
function inside(w){if(!w.style.left||w.classList.contains('pro-max'))return;const r=w.getBoundingClientRect();if(!r.width)return;place(w,{left:Math.max(80-r.width,Math.min(innerWidth-80,r.left))+'px',top:Math.max(0,Math.min(innerHeight-40,r.top))+'px'})}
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
 bar.append(mark,title,tools,big,close);w.prepend(bar);w.classList.add('pro-window');edges(w);
 for(const row of old)if(row&&row!==w&&row!==bar&&!row.children.length)row.classList.add('pro-win-gone');
 if(w.id&&window.studioSpectrum?.serves(w.id)){const b=document.createElement('button');b.type='button';b.className='pro-win-spectrum';b.title='Spectrum of this window';b.innerHTML=icon('spectrum')+'<span>Spectrum</span>';b.onclick=()=>studioSpectrum.open(w);tools.append(b)}
 if(w.localName==='dialog'&&!w.querySelector('[autofocus]')){bar.tabIndex=-1;bar.autofocus=true}
 let grab=null;
 bar.addEventListener('pointerdown',e=>{if(e.button||small()||w.classList.contains('pro-max')||e.target.closest('button,input,select'))return;const r=pin(w);grab={x:e.clientX-r.left,y:e.clientY-r.top};bar.setPointerCapture(e.pointerId);e.preventDefault()});
 bar.addEventListener('pointermove',e=>{if(!grab)return;place(w,{left:e.clientX-grab.x+'px',top:Math.max(0,e.clientY-grab.y)+'px'})});
 const drop=()=>{if(grab){grab=null;inside(w)}};bar.addEventListener('pointerup',drop);bar.addEventListener('pointercancel',drop);
 bar.addEventListener('dblclick',e=>{if(!e.target.closest('button'))big.click()});
 // The browser's own corner grip changes width and height.
 w.addEventListener('pointerdown',e=>{const r=w.getBoundingClientRect();if(e.target===w&&r.right-e.clientX<20&&r.bottom-e.clientY<20)pin(w)},true);
}
// Called once, when every window of the page exists. Windows made later are framed as they appear.
let ready=false;
function all(){
 for(const w of document.querySelectorAll('dialog'))frame(w);if(ready)return;ready=true;
 new MutationObserver(list=>{if(list.some(m=>[...m.addedNodes].some(n=>n.localName==='dialog')))all()}).observe(document.body,{childList:true});
}
new MutationObserver(list=>{for(const {target:w} of list)if(w.localName==='dialog'&&w.open){edges(w);if(small())place(w,fresh);else inside(w)}}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
addEventListener('resize',()=>{for(const w of document.querySelectorAll('.pro-window')){if(w.localName==='dialog'&&w.open)edges(w);inside(w)}});
return {frame,all,icon,pin,place,small,inside,fresh};
})();

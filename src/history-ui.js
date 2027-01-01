/* The history of the model: every state by the name of its change, with a small picture. A click goes there. */
const studioHistory=window.studioHistory=(()=>{
'use strict';
const make=(t,o={},...k)=>{const n=Object.assign(document.createElement(t),o);n.append(...k);return n},names=new Map(),pictures=new Map();
const box=make('div',{id:'historyPanel',popover:'manual'}),list=make('ol',{id:'hyList'}),close=make('button',{type:'button',id:'hyClose',textContent:'Close',onclick:()=>box.hidePopover()});box.setAttribute('role','dialog');box.setAttribute('aria-label','History of the model');box.append(make('div',{id:'hyHead'},make('b',{textContent:'History'}),close),list,make('p',{textContent:'Click a state to go there. Later states stay until you change something.'}));document.body.append(box);
const PARTS={layers:'Layers',customBodies:'Bodies',customFaults:'Faults',geoHistory:'Geological events',interpretation:'Horizons',wells:'Wells',realSections:'Real sections',surfaces:'Surfaces',mapping:'Map and units',bookmarks:'Saved views',notes:'Notes on the sections',processing:'Processing workflow',regionalProject:'Regional model',projectName:'Project name',layerShape:'Shape of the layers'},QUIET=new Set(['objectCounts','applicationVersion','projectSchema','libraryId','importGrid']);
let words=null;const known=()=>words||=new Map(studioFinder.settings().map(s=>[s.id,s.name.replace(/\s*\(.*?\)/g,'')])),short=v=>{const t=typeof v==='boolean'?v?'on':'off':String(v);return t.length>26?t.slice(0,25)+'…':t};
// The name of a change, from what is different.
function change(a,b){
 if(!a)return 'Start';const p=JSON.parse(a),q=JSON.parse(b),same=k=>JSON.stringify(p[k])===JSON.stringify(q[k]),keys=[...new Set([...Object.keys(p),...Object.keys(q)])].filter(k=>!QUIET.has(k)&&!same(k));
 if(keys.includes('externalGrid')&&q.externalGrid)return q.externalGrid.name;if(keys.includes('benchmarkGrid')&&q.benchmarkGrid)return 'Published grid '+q.benchmarkGrid;if(keys.includes('structure')&&q.structure)return 'Earth: '+q.structure;
 const m=known(),told=keys.filter(k=>PARTS[k]||m.has(k)||$(k)?.labels?.[0]).map(k=>{if(PARTS[k])return PARTS[k];const n=$(k),name=m.get(k)||n.labels[0].firstChild?.textContent?.trim()||k,v=q[k];return name+(v===undefined||typeof v==='object'?'':' '+(n?.localName==='select'?short([...n.options].find(o=>o.value===String(v))?.textContent.trim()||v):short(v)))});
 if(!told.length)return keys.length?'Settings':'No change';return told.slice(0,2).join(', ')+(told.length>2?' and '+(told.length-2)+' more':'');
}
const nameOf=(before,text)=>{if(!names.has(text)){let t='Settings';try{t=change(before,text)}catch{}names.set(text,t)}return names.get(text)};
function picture(){try{const now=studioProjects.states().now,src=$('view');if(!now||!src?.width||window.studioResults?.shown)return;const c=make('canvas',{width:112,height:64}),g=c.getContext('2d');g.drawImage(src,0,0,112,64);pictures.set(now,c.toDataURL('image/jpeg',.7));for(const k of pictures.keys())if(pictures.size>60)pictures.delete(k)}catch{}}
function draw(){
 if(!box.matches(':popover-open'))return;const {past,now,next}=studioProjects.states(),all=[...past,now,...next],at=past.length;list.replaceChildren(...all.map((t,i)=>{const b=make('button',{type:'button',disabled:i===at,onclick:async()=>{for(const n of list.querySelectorAll('button'))n.disabled=true;try{await studioProjects.go(i-at)}catch(e){$('status').textContent=e.message}draw()}},pictures.has(t)?make('img',{src:pictures.get(t),alt:''}):make('i'),make('span',{textContent:nameOf(all[i-1],t)}));if(i===at)b.setAttribute('aria-current','step');if(i>at)b.className='hyLater';return make('li',{},b)}));list.querySelector('[aria-current]')?.scrollIntoView({block:'nearest'});
}
for(const ms of [900,2500])setTimeout(picture,ms);document.addEventListener('seismodel-generated',()=>setTimeout(()=>{picture();draw()},700));document.addEventListener('studio-history',()=>{const s=studioProjects.states();if(s.now)nameOf(s.past.at(-1),s.now);draw()});
return {toggle(){if(box.matches(':popover-open'))return box.hidePopover();studioProjects.flush();picture();box.showPopover();draw()},get shown(){return box.matches(':popover-open')},
 // A step that was asked for in words keeps those words as its name.
 call(t){const s=studioProjects.states();if(s.now&&t)names.set(s.now,t)},names:()=>{const s=studioProjects.states(),all=[...s.past,s.now,...s.next];return all.map((t,i)=>nameOf(all[i-1],t))},change};
})();

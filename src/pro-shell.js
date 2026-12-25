// Desktop frame around the existing controls. Every command runs the control that already exists.
(()=>{
'use strict';
const root=document.documentElement,by=id=>document.getElementById(id),one=s=>document.querySelector(s);
const make=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n};
const press=id=>()=>by(id).click(),shell=window.studioShell;
const page=i=>()=>{shell.step(i);show('settings')};
const named=(area,text)=>()=>[...document.querySelectorAll(area+' button')].find(b=>b.textContent.trim()===text)?.click();
const toggled=id=>()=>by(id).getAttribute('aria-pressed')==='true';
const regional=()=>document.body.dataset.modelingWorkflow==='regional';

/* Menus: label, command, shortcut, state. A null entry draws a line. */
const property=(label,key)=>[label,()=>one('[data-property='+key+']').click(),'',()=>one('[data-property='+key+']').getAttribute('aria-pressed')==='true'];
const view=(label,key)=>[label,()=>shell.layout(key),'',()=>root.dataset.layout===key];
const menus={
 File:()=>[['Open project…',press('workflowLoad'),'Ctrl+O'],['Save project',press('wsSave'),'Ctrl+S'],['Save as…',()=>window.studioProjects.saveAs(),'Ctrl+Shift+S'],['Projects and recovery…',press('wsModelName')],null,
  ['Import velocity grid…',page(1)],['Dataset library…',named('#wsResults','Dataset library')],null,['Export data…',page(4)],['Export seismic SEG-Y',press('segy')]],
 Edit:()=>[['Undo',press('wsUndo'),'Ctrl+Z',null,by('wsUndo').disabled],['Redo',press('wsRedo'),'Ctrl+Y',null,by('wsRedo').disabled],null,['Find a tool…',press('bFind'),'Ctrl+K'],['Preferences…',press('wsPreferences')]],
 Survey:()=>[['Survey geometry',page(0)],['Survey designer…',press('planOpen')],null,['Inspired models',press('chooseInspired'),'',()=>!regional()],['Regional modeling',press('chooseRegional'),'',regional],
  ...(regional()?[null,...[...document.querySelectorAll('#regionalSteps button')].map(b=>[b.textContent.trim(),()=>{shell.parameters(true);b.click()},'',()=>b.getAttribute('aria-current')==='true'])]:[])],
 Earth:()=>[['Earth model',page(1)],['Geology builder…',press('geologyOpen')],['Features, faults and bodies',page(3)],null,property('Show Vp','velocity'),property('Show Vs','shear'),property('Show density','density'),property('Show impedance','impedance')],
 Modelling:()=>[['Method and wavelet',page(2)],['Method setup…',press('methodSetupOpen')],['Wavelet setup…',press('waveSetupOpen')],['Effects and noise',page(3)],null,['Wave equation…',press('wsWave')],['Scientific labs…',press('wsScience')],null,['Generate',press('run'),'Ctrl+Enter'],['Update while editing',press('liveUpdate'),'',()=>by('liveUpdate').checked]],
 Processing:()=>[['Processing workflow',page(6)],['Transform lab…',press('openTransformLab')],['Effects and corrections…',press('openFxLab')]],
 Interpretation:()=>[['Interpretation',page(9)],['Rock physics',page(7)],['Prestack and AVO',page(13)],['Project lab',page(11)],null,['Compare runs…',press('wsCompare')],['Linked sections…',named('#wsResults','Linked sections')],['Capture baseline',press('wsBaseline')],null,['Trace QC…',press('traceQC')],['Image quality…',press('openQuality')]],
 View:()=>[view('Side by side','split'),view('Stacked','stack'),view('Seismic only','seismic'),view('Earth only','earth'),['3D volume…',press('openVolume')],null,['Display settings',()=>show('display')],['Wiggle traces',press('toggleWiggle'),'',toggled('toggleWiggle')],['Link cursors',press('wsLink'),'L',toggled('wsLink')],['Fit views',fit,'F'],null,
  ['Hide panels',panels,'P',()=>root.classList.contains('pro-hidden')],['Light interface',()=>{root.dataset.theme=root.dataset.theme==='light'?'dark':'light';redraw()},'',()=>root.dataset.theme==='light']],
 Help:()=>[['Help',press('studioHelpTab'),'F1'],['Model summary…',press('wsSummary')],['Activity log…',press('wsActivity')],null,['About and licence…',press('wsAbout')]],
};
const redraw=()=>window.dispatchEvent(new Event('resize'));
function fit(){window.studioViews.fit()}
function panels(){root.classList.toggle('pro-hidden');redraw()}
const bar=make('div',{id:'proMenu'}),menubar=make('div');menubar.setAttribute('role','menubar');menubar.setAttribute('aria-label','Main menu');
bar.append(make('span',{className:'pro-name',textContent:'SeisModel Studio'}),menubar,by('wsName'),one('.b-search'));
one('.topbar').before(bar);
let open=null;
function closeMenu(focus){if(!open)return;open.drop.remove();open.head.setAttribute('aria-expanded','false');if(focus)open.head.focus();open=null}
function openMenu(head,first){
 closeMenu();
 const drop=make('div',{className:'pro-drop'});drop.setAttribute('role','menu');drop.setAttribute('aria-label',head.textContent);
 for(const item of menus[head.textContent]()){
  if(!item){drop.append(make('hr'));continue}
  const [label,run,keys='',state,off]=item,on=state?.();
  const b=make('button',{type:'button',disabled:!!off},make('i',{textContent:on?'✓':''}),make('span',{textContent:label}),make('kbd',{textContent:keys}));
  b.setAttribute('role',state?'menuitemcheckbox':'menuitem');if(state)b.setAttribute('aria-checked',String(!!on));
  b.onclick=()=>{closeMenu(true);run()};b.onpointerenter=()=>b.focus({preventScroll:true});drop.append(b);
 }
 const r=head.getBoundingClientRect();document.body.append(drop);
 drop.style.top=r.bottom+'px';drop.style.left=Math.max(0,Math.min(r.left,innerWidth-drop.offsetWidth-4))+'px';
 head.setAttribute('aria-expanded','true');open={head,drop};if(first)drop.querySelector('button:enabled')?.focus();
 drop.onkeydown=e=>{
  const all=[...drop.querySelectorAll('button:enabled')],i=all.indexOf(document.activeElement);
  if(e.key==='ArrowDown')all[(i+1)%all.length].focus();else if(e.key==='ArrowUp')all[(i-1+all.length)%all.length].focus();
  else if(e.key==='Home')all[0].focus();else if(e.key==='End')all.at(-1).focus();
  else if(e.key==='Escape')closeMenu(true);else if(e.key==='Tab'){closeMenu(true);return}
  else if(e.key==='ArrowRight'||e.key==='ArrowLeft')turn(e.key==='ArrowRight'?1:-1,true);else return;
  e.preventDefault();e.stopPropagation();
 };
}
const heads=Object.keys(menus).map((label,i)=>{
 const b=make('button',{type:'button',textContent:label,tabIndex:i?-1:0});b.setAttribute('role','menuitem');b.setAttribute('aria-haspopup','menu');b.setAttribute('aria-expanded','false');
 b.onclick=e=>{open?.head===b?closeMenu(true):openMenu(b,e.detail===0)};b.onpointerenter=()=>{if(open&&open.head!==b)openMenu(b)};
 b.onkeydown=e=>{if(e.key==='ArrowDown')openMenu(b,true);else if(e.key==='ArrowRight'||e.key==='ArrowLeft')turn(e.key==='ArrowRight'?1:-1,!!open);else if(e.key==='Escape')closeMenu(true);else return;e.preventDefault();e.stopPropagation()};
 menubar.append(b);return b;
});
function turn(by,show){const i=heads.indexOf(open?.head||document.activeElement),b=heads[(i+by+heads.length)%heads.length];heads.forEach(h=>{h.tabIndex=h===b?0:-1});if(show)openMenu(b,true);else b.focus()}
document.addEventListener('pointerdown',e=>{if(open&&!open.drop.contains(e.target)&&!menubar.contains(e.target))closeMenu()},true);

for(const n of by('bFind').childNodes)if(n.nodeType===3&&n.textContent.trim())n.textContent='Find a tool';

/* Options bar */
const hint=make('span',{id:'proTool'});by('modelingWorkflow').prepend(hint,by('displayPosition'));

/* Tool strip */
const strip=make('div',{id:'proTools'});strip.setAttribute('role','toolbar');strip.setAttribute('aria-label','Tools');strip.setAttribute('aria-orientation','vertical');by('wsStage').prepend(strip);
const icon=d=>'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="'+d+'"/></svg>';
let tool='select';
const tools={
 select:['Select layer (V)','M5 2.5v13l3.4-3.2 2.2 5 2-.9-2.2-4.9h4.8z','Click a layer in the earth model'],
 measure:['Measure (M)','M2.5 13.5l11-11 4 4-11 11zM6 10l1.8 1.8M8.5 7.5l1.8 1.8M11 5l1.8 1.8','Click two points on a section'],
 body:['Place body','M10 3c4 0 7 2.6 7 6.2S14 17 10 17s-7-3.2-7-7S6 3 10 3zM10 7.5v5M7.5 10h5','Click the earth model to place the body centre'],
};
function choose(name){
 if(tool==='measure'&&name!=='measure'&&by('wsMeasure').getAttribute('aria-pressed')==='true')window.studioViews.measure();
 if(name==='measure'&&by('wsMeasure').getAttribute('aria-pressed')!=='true')window.studioViews.measure();
 if(name==='body'){page(3)();by('rdPick').closest('details').open=true;by('rdPick').click()}
 tool=root.dataset.tool=name;for(const b of strip.querySelectorAll('[data-tool]'))b.setAttribute('aria-pressed',String(b.dataset.tool===name));
 hint.textContent=tools[name][2];
}
const add=(label,d,run,name)=>{const b=make('button',{type:'button',title:label,innerHTML:icon(d),onclick:run});b.setAttribute('aria-label',label);if(name)b.dataset.tool=name;strip.append(b);return b};
for(const [name,[label,d]] of Object.entries(tools))add(label,d,()=>choose(name),name);
strip.append(make('hr'));
const scale=z=>()=>{by(z>1?'zoomIn':'zoomOut').click();by(z>1?'vpPlus':'vpMinus').click()};
add('Zoom in','M12.5 12.5L17.5 17.5M14 8.5a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0M6 8.5h5M8.5 6v5',scale(2));
add('Zoom out','M12.5 12.5L17.5 17.5M14 8.5a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0M6 8.5h5',scale(.5));
add('Fit views (F)','M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4M7 7h6v6H7z',()=>fit());
strip.append(make('hr'));
const state=(b,id)=>{const sync=()=>b.setAttribute('aria-pressed',by(id).getAttribute('aria-pressed')||'false');new MutationObserver(sync).observe(by(id),{attributes:true});sync()};
state(add('Wiggle traces','M6 2v2c0 1.5 4 1.500 4 3s-6 1.500-6 3 5 1.500 5 3-3 1.500-3 3v2M14 2v2c0 1.500 3 1.500 3 3s-5 1.500-5 3 4 1.500 4 3-2 1.500-2 3v2',press('toggleWiggle')),'toggleWiggle');
state(add('Link cursors (L)','M8 12l4-4M9 5.500l2-2a3.500 3.500 0 0 1 5 5l-2 2M11 14.500l-2 2a3.500 3.500 0 0 1-5-5l2-2',press('wsLink')),'wsLink');
add('Inspect trace','M10 2v16M10 4c4 0 4 3 0 3s-5 3 0 3 6 3 0 3',press('traceQC'));
add('3D volume','M3 6.500l7-3.500 7 3.500v7L10 17l-7-3.500zM3 6.500l7 3.500 7-3.500M10 10v7',press('openVolume'));
strip.append(make('hr'));
add('Geology builder','M2 6c4-3 6 3 10 0s4-1 6-1M2 11c4-3 6 3 10 0s4-1 6-1M2 16c4-3 6 3 10 0s4-1 6-1M12 3L8 18',press('geologyOpen'));
add('Transform lab','M3 17V3M3 17h14M4 14c2 0 2-9 4.500-9S11 14 13 14s2-4 4-4',press('openTransformLab'));

/* One header line for each document */
const seismicTitle=make('strong'),earthTitle=make('strong');
one('.seismic-section').prepend(make('div',{className:'pro-head'},seismicTitle,one('.plot-actions')));
one('.model-section').prepend(make('div',{className:'pro-head'},earthTitle,one('.property-tabs')));
document.addEventListener('studio-draw',()=>{
 if(!D)return;const c=D.c,m=val('display');
 seismicTitle.textContent=(m==='Inline section'?'Inline '+(c.il+num('iy')*c.step):m==='Crossline section'?'Crossline '+(c.xl+num('ix')*c.step):'Slice')+', '+c.domain.toLowerCase();
 earthTitle.textContent=c.importGrid?c.importGrid.name||'Imported grid':c.structure+(c.overridePreset?', edited':'');
});

/* Docked panels */
const aside=one('#workspace>aside'),model=make('section',{id:'proModel'});model.setAttribute('aria-label','Layers');
model.innerHTML='<div class="pro-tabs"><button type="button" aria-selected="true" tabindex="-1">Layers</button></div><div class="pro-cols" aria-hidden="true"><span></span><span>Name</span><span>Top, m</span><span>Vp, m/s</span></div><div id="proLayers" role="listbox" tabindex="0" aria-label="Layers of the earth model"></div>'+
 '<form id="proEdit"><label>Top, m<input type="number" step="any" data-k="0"></label><label>Vp, m/s<input type="number" step="any" data-k="1"></label><label>Density<input type="number" step="any" data-k="2"></label><label>Vs, m/s<input type="number" step="any" data-k="3"></label><footer><button type="button" id="proSplit">Split layer</button><button type="button" id="proDelete">Delete</button></footer><p role="status"></p></form>';
const pages=make('div',{className:'pro-tabs'});pages.setAttribute('role','tablist');pages.setAttribute('aria-label','Settings');
const display=make('div',{id:'proDisplay'},by('advancedDisplay'),by('propertyDisplay'));
aside.prepend(model,pages);by('parameterScroll').after(display);by('advancedDisplay').open=true;by('propertyDisplay').open=true;
const tabs=[['Survey',0],['Earth',1],['Wavelet',2],['Effects',3],['Process',6],['Display',null]].map(([label,i])=>{
 const b=make('button',{type:'button',textContent:label});b.setAttribute('role','tab');b.onclick=()=>i===null?show('display'):page(i)();pages.append(b);return [b,i];
});
function show(which){root.dataset.proPage=which;if(root.classList.contains('pro-hidden'))panels();shell.parameters(true);mark()}
function mark(){
 const at=[...document.querySelectorAll('.step-button')].findIndex(b=>b.getAttribute('aria-selected')==='true'),d=root.dataset.proPage==='display';
 for(const [b,i] of tabs)b.setAttribute('aria-selected',String(i===null?d:!d&&i===at));
}
for(const b of document.querySelectorAll('.step-button'))b.addEventListener('click',()=>{if(root.dataset.proPage==='display')root.dataset.proPage='settings';mark()});

/* Layers: k lies between interface k and k+1. The list, both outlines and the fields share one selection. */
const list=by('proLayers'),edit=by('proEdit'),note=edit.querySelector('p'),fields=[...edit.querySelectorAll('input')];
let selected=-1;
const why=c=>!c?'Generate a model first.':c.importGrid?'An imported grid has no layers to edit.':c.regional?'Edit regional horizons in the Survey menu.':c.geoHistory&&geologyHistory.on(c)?'Layers are shaped by geological events. Use the geology builder.':'';
function pick(k,scroll=true){
 selected=k;[...list.children].forEach((r,i)=>r.setAttribute('aria-selected',String(i===k)));
 if(scroll)list.children[k]?.scrollIntoView({block:'nearest'});
 const c=D?.c,reason=why(c),row=!reason&&c.layers[k];
 for(const f of fields){f.disabled=!row;f.value=row?Number(Number(row[f.dataset.k]??row[1]/1.8).toFixed(f.dataset.k==='2'?3:1)):''}
 by('proSplit').disabled=by('proDelete').disabled=!row;
 note.textContent=reason||(row?'':'Select a layer here or in the earth model.');note.hidden=!note.textContent;outline();
}
function fill(){
 const c=D?.c,reason=why(c);
 list.replaceChildren(...(reason?[]:c.layers.map((a,k)=>{
  const r=make('div',{id:'proLayer'+k},make('i'),make('span',{textContent:'Layer '+(k+1)}),make('span',{textContent:String(Math.round(a[0]))}),make('span',{textContent:String(Math.round(a[1]))}));
  r.firstChild.style.background='rgb('+velocityColor(a[1]).slice(0,3).map(Math.round).join()+')';r.setAttribute('role','option');r.onclick=()=>pick(k,false);return r;
 })));
 pick(reason||selected>=c.layers.length?-1:selected,false);
}
list.onkeydown=e=>{const n=list.children.length,k={ArrowDown:selected+1,ArrowUp:selected-1,Home:0,End:n-1}[e.key];if(k===undefined||!n)return;e.preventDefault();pick(Math.max(0,Math.min(n-1,k)));list.setAttribute('aria-activedescendant','proLayer'+selected)};
document.addEventListener('seismodel-generated',fill);
// Write the generated layers to the editable table, change them there, then use the normal update path.
function change(work){
 const c=D?.c;if(why(c))return;
 const rows=c.layers.map(a=>[a[0],a[1],a[2],a[3]??a[1]/1.8]);work(rows);
 const preset=by('overridePreset');if(earthPresets[c.structure]&&!preset.checked){preset.checked=true;preset.dispatchEvent(new Event('change',{bubbles:true}))}
 by('layers').replaceChildren();rows.forEach(row);refreshGeology();
 by('layers').rows[0].querySelector('input').dispatchEvent(new Event('change',{bubbles:true}));
 if(!by('liveUpdate').checked)note.textContent='Press Generate to update the seismic.',note.hidden=false;
}
edit.onsubmit=e=>e.preventDefault();
for(const f of fields)f.onchange=()=>{
 const k=selected,q=Number(f.dataset.k),v=f.valueAsNumber,rows=D.c.layers;
 const low=q===0?(k?rows[k-1][0]:0):q===1?340:q===2?.1:0,high=q===0?(rows[k+1]?.[0]??Infinity):q===1?12000:q===2?5:rows[k][1]/1.16;
 if(!Number.isFinite(v)||v<low||v>high){note.hidden=false;note.textContent='Enter a value from '+Math.round(low*10)/10+(Number.isFinite(high)?' to '+Math.round(high*10)/10:'')+'.';return}
 change(r=>{if(q===1&&r[k][3])r[k][3]*=v/r[k][1];r[k][q]=v});
};
by('proSplit').onclick=()=>change(r=>{const a=r[selected],next=r[selected+1]?.[0]??a[0]+200;r.splice(selected+1,0,[(a[0]+next)/2,...a.slice(1)])});
by('proDelete').onclick=()=>{if(D.c.layers.length<2)return;change(r=>r.splice(selected,1))};

/* Outline of the selected layer on the earth model and on a depth section */
const ns='http://www.w3.org/2000/svg',overlay=cv=>{const s=document.createElementNS(ns,'svg');s.setAttribute('class','pro-pick');s.setAttribute('preserveAspectRatio','none');s.setAttribute('aria-hidden','true');cv.after(s);return s};
const earth=by('model'),seismic=by('view'),onEarth=overlay(earth),onSeismic=overlay(seismic);
let cache={};
function edges(k){
 const c=D.c,y=clamp(num('iy'),c.ny-1);if(cache.D===D&&cache.y===y&&cache.k===k)return cache.e;
 const n=Math.min(c.nx,400),e=Array.from({length:n},(_,i)=>{const x=Math.round(i*(c.nx-1)/Math.max(1,n-1)),b=earthColumn(c,x,y).bounds;return [x/Math.max(1,c.nx-1),b[k],b[k+1]??c.maxDepth]});
 cache={D,y,k,e};return e;
}
function trace(svg,cv,right,z,bottom){
 svg.replaceChildren();const {w,h}=studioPlotSizes.get(cv)||{};if(!w)return;
 const L=STUDIO_PLOT_LEFT,T=STUDIO_PLOT_TOP,W=w-L-right,H=h-T-STUDIO_PLOT_BOTTOM,at=v=>v.toFixed(1);
 svg.setAttribute('viewBox','0 0 '+w+' '+h);
 const px=u=>L+(u-z.x)*z.zx*W,py=d=>Math.max(T-9,Math.min(T+H+9,T+(d/bottom-z.y)*z.zy*H));
 const line=j=>e.map((p,i)=>(i?'L':'M')+at(px(p[0]))+' '+at(py(p[j]))).join('');
 const e=edges(selected),clip='<clipPath id="'+cv.id+'Clip"><rect x="'+L+'" y="'+T+'" width="'+W+'" height="'+H+'"/></clipPath>',d=line(1)+line(2);
 svg.innerHTML=clip+'<g clip-path="url(#'+cv.id+'Clip)"><path class="under" d="'+d+'"/><path d="'+d+'"/></g>';
}
function outline(){
 const c=D?.c;if(selected<0||why(c)||!c.layers[selected]){onEarth.replaceChildren();onSeismic.replaceChildren();return}
 trace(onEarth,earth,STUDIO_MODEL_RIGHT,vpZoom,c.maxDepth);
 if(c.domain==='Depth'&&val('display')==='Inline section'&&by('reliefOrbit').hidden)trace(onSeismic,seismic,20,zoom,(c.ns-1)*c.dz);else onSeismic.replaceChildren();
}
for(const cv of [earth,seismic]){const axes=cv.parentElement.querySelector('.studio-native-axes');new MutationObserver(outline).observe(axes,{childList:true})}
let down=null;
earth.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY]});
earth.addEventListener('click',e=>{
 if(tool!=='select'||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>4||why(D?.c))return;
 const c=D.c,p=studioPlotPointer(earth,e),{w,h}=studioPlotSizes.get(earth),u=(p.x-STUDIO_PLOT_LEFT)/(w-STUDIO_PLOT_LEFT-STUDIO_MODEL_RIGHT),v=(p.y-STUDIO_PLOT_TOP)/(h-STUDIO_PLOT_TOP-STUDIO_PLOT_BOTTOM);
 if(u<0||u>1||v<0||v>1)return;
 const x=clamp((vpZoom.x+u/vpZoom.zx)*(c.nx-1),c.nx-1),z=(vpZoom.y+v/vpZoom.zy)*c.maxDepth,b=earthColumn(c,x,clamp(num('iy'),c.ny-1)).bounds;
 let k=-1;while(k+1<b.length&&z>=b[k+1])k++;pick(k);
});
document.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey||e.defaultPrevented||document.querySelector('dialog[open]')||e.target.matches('input,textarea,select,[contenteditable=true]'))return;
 if(e.key==='v')choose('select');else if(e.key==='p')panels();
});
new MutationObserver(()=>{const on=by('wsMeasure').getAttribute('aria-pressed')==='true';if(on&&tool!=='measure')choose('measure');else if(!on&&tool==='measure')choose('select')}).observe(by('wsMeasure'),{attributes:true,attributeFilter:['aria-pressed']});
if(!root.dataset.theme)root.dataset.theme='dark';
root.dataset.proPage='settings';choose('select');mark();fill();redraw();
})();

// Main frame: header with workspaces, command bar, model tree, linked sections and a live well log. Every command runs the control that already exists.
(()=>{
'use strict';
const root=document.documentElement,by=id=>document.getElementById(id),one=s=>document.querySelector(s);
const make=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n};
const press=id=>()=>by(id).click(),shell=window.studioShell;
const page=i=>()=>openTool(i);
const named=(area,text)=>()=>[...document.querySelectorAll(area+' button')].find(b=>b.textContent.trim()===text)?.click();
const toggled=id=>()=>by(id).getAttribute('aria-pressed')==='true';
const regional=()=>document.body.dataset.modelingWorkflow==='regional',regionPanel=()=>regional()&&document.body.dataset.regionalView!=='tool';
const designer=()=>by(regional()?'regionalExpand':'planOpen').click();

const icon=name=>'<svg class="pro-icon" viewBox="0 0 256 256" aria-hidden="true">'+studioIconSet[name]+'</svg>';

/* Workspaces: name, groups, then [label, icon, command, state]. State makes a toggle. */
const redraw=()=>window.dispatchEvent(new Event('resize'));
const fit=()=>window.studioViews.fit();
const view=key=>[()=>shell.layout(key),()=>root.dataset.layout===key];
const lab=op=>()=>window.openTransformLab(op);
const aside=one('#workspace>aside');
const treePane=()=>{root.classList.toggle('pro-no-left');redraw()},treeShown=()=>!root.classList.contains('pro-no-left');
const settingsPane=()=>shell.parameters(!shell.docked()),settingsShown=()=>shell.docked();
const part=(i,id,title,ic)=>()=>openTool(i,()=>by(id)?.closest('details'),title,ic||{labFaultList:'fault',rdBody:'body',geoMode:'inspired',anisoPanel:'earth',ghost:'wave',multiples:'flow',noise:'trace'}[id]);
const dark=()=>{const t=by('bTheme');t.value=root.dataset.theme==='dark'?'studio-light':'graphite-pro';t.dispatchEvent(new Event('change',{bubbles:true}));redraw()};
const importGrid=()=>openTool(1,()=>{by('earthGridTab').click();return by('rdImport').closest('details')},'Import grid','importing');
const ribbon={
 Project:{Project:[['New model','inspired',()=>studioStart.open()],['Guided work','flow',()=>studioGuides.open()],['Open','open',press('workflowLoad')],['Save','save',press('wsSave')],['Save as','saveas',()=>window.studioProjects.saveAs()],['Projects','projects',press('wsModelName')],['Datasets','library',named('#wsResults','Dataset library')]],
  Data:[['Import grid','importing',()=>importGrid()],['Export','export',page(4)],['Output set','library',()=>studioOutputs.open()],['Share','link',()=>studioShare.open()],['Report','notes',()=>studioReport.open()],['Training data','library',()=>studioTrainingSet.open()]],
  Build:[['Earth model','earth',page(1)],['Geology','geology',press('geologyOpen')],['Wavelet','wavelet',press('waveSetupOpen')],['Effects','effects',page(3)]],
  Results:[['Real sections','seismic',()=>studioSections.open()],['3D view','cube',()=>layoutSpace(),()=>inSpace()],['Compare','compare',press('wsCompare')],['Well tie','tie',()=>studioWellTie.open()],['Trace QC','trace',press('traceQC')],['Spectrum','spectrum',()=>studioSpectrum.open()]],
  Application:[['All commands','all',press('wsCommands')],['Preferences','gear',press('wsPreferences')],['Help','help',press('studioHelpTab')]]},
 Survey:{Geometry:[['Survey geometry','survey',page(0)],['Survey designer','designer',designer],['Can it be seen?','check',()=>studioVisibility.open()],['Map and units','survey',()=>studioMapping.open()]],
  Workflow:[['Inspired models','inspired',press('chooseInspired'),()=>!regional()],['Regional model','regional',press('chooseRegional'),regional]],'Regional steps':[]},
 Geology:{Model:[['Earth model','earth',page(1)],['Import grid','importing',()=>importGrid()],['Model from data','importing',()=>studioSurfaces.open()],['Land surface','geology',()=>studioLand.open()]],Structure:[['Geology builder','geology',press('geologyOpen')],['Fault gallery','inspired',()=>studioFaultGallery.open()],['Features','inspired',part(3,'geoMode','Features')],['Faults, texture','fault',part(3,'labFaultList','Faults and texture')],['Bodies','body',part(3,'rdBody','Bodies')],['Structural geology','rock',page(14)],['Geomechanics','grains',page(15)]],
  Well:[['Wells','well',()=>studioWells.open()],['Well panel','well',()=>studioWellPanel.open()],['Well tie','tie',()=>studioWellTie.open()],['Well log','well',()=>logging(),()=>root.classList.contains('pro-log')],['Save log (LAS)','export',()=>saveLog()]]},
 Modelling:{Method:[['Method','method',press('methodSetupOpen')],['Wavelet','wavelet',press('waveSetupOpen')],['Ray paths','mig',press('rayVisible'),()=>by('rayVisible').checked],['Output set','export',()=>studioOutputs.open()]],
  Effects:[['Effects','effects',page(3)],['Ghosts','wave',part(3,'ghost','Ghosts')],['Multiples','flow',part(3,'multiples','Secondary events')],['Noise','trace',part(3,'noise','Noise')]],Advanced:[['Test many models','grains',()=>studioScenarios.open()],['Wave equation','seismic',press('wsWave')],['3D waves','cube',()=>studioWaveVolume.open()],['Reservoir model','grains',()=>studioReservoirModel.open()],['Reservoir, 4D','time',()=>studioReservoirWindow.open()],['Field survey','designer',()=>studioFieldSurvey.open()],['Scientific lab','lab',press('wsScience')],['Compute','compute',page(16)]]},
 Processing:{Workflow:[['Workflow','flow',page(6)],['Spectrum','spectrum',()=>studioSpectrum.open()],['Transform lab','display',lab()],['Corrections','effects',press('openFxLab')]],
  Transforms:[['F-K filter','fk',lab('tpFk')],['Tau-P filter','taup',lab('tpTaup')],['Curvelet','curvelet',lab('tpCurvelet')],['F-X prediction','fx',lab('tpFx')],['Cadzow','summary',lab('tpCadzow')],['Reconstruction','wiggle',lab('tpPocs')]],
  '3D denoise':[['Structural smoothing','pick',lab('tpSmooth3')],['RNA prediction','fx',lab('tpRna')],['Rank reduction','summary',lab('tpRank3')],['Diffusion','flow',lab('tpDiffuse')],['Non-local means','compare',lab('tpNlm')]],
  Imaging:[['Phase-shift migration','mig',lab('tpPhase')],['Stolt migration','mig',lab('tpStolt')],['Multiple prediction','flow',lab('tpSrme')],['Structure filter','pick',lab('tpStructure')]]},
 Interpretation:{Interpret:[['Horizon tracking','pick',()=>studioTracker.open()],['Horizons','pick',page(9)],['Rock physics','rock',page(7)],['Prestack, AVO','prestack',page(13)],['Prestack line, 3D','flow',()=>studioPrestackLine.open()],['Attributes','fx',page(10)],['Tuning','wavelet',page(12)],['4D, uncertainty','time',page(8)],['Project lab','notes',page(11)]],
  Wells:[['Wells','well',()=>studioWells.open()],['Well panel','well',()=>studioWellPanel.open()],['Well tie','tie',()=>studioWellTie.open()]],
  Compare:[['Real sections','seismic',()=>studioSections.open()],['Real volume','cube',()=>studioVolume.open()],['Compare runs','compare',press('wsCompare')],['Linked sections','link',named('#wsResults','Linked sections')],['Capture baseline','camera',press('wsBaseline')]],Quality:[['Spectrum','spectrum',()=>studioSpectrum.open()],['Trace QC','trace',press('traceQC')],['Benchmarks','check',page(5)],['Image quality','quality',press('openQuality')],['Model summary','summary',press('wsSummary')]]},
 View:{Layout:[['Side by side','split',...view('split')],['Stacked','stack',...view('stack')],['Seismic only','seismic',...view('seismic')],['Earth only','earth',...view('earth')],['3D and sections','trio',()=>layoutSpace('trio'),view('trio')[1]],['3D only','space',()=>layoutSpace('space'),view('space')[1]]],
  Display:[['Display settings','display',()=>displayPanel(),()=>displayShown()],['Well log','well',()=>logging(),()=>root.classList.contains('pro-log')],['Fit views','fit',fit],['Focus mode','focus',press('bFocus')]],
  Panels:[['Model tree','pane',treePane,treeShown],['Dock settings','gear',settingsPane,settingsShown]],Application:[['Dark colours','theme',dark,()=>root.dataset.theme==='dark'],['Preferences','gear',press('wsPreferences')],['Activity log','log',press('wsActivity')],['About','about',press('wsAbout')]]},
 Layer:{Selection:[['Previous','up',()=>pick(Math.max(0,selected-1))],['Next','down',()=>pick(Math.min(list.children.length-1,selected+1))]],Edit:[['Split layer','cut',press('proSplit')],['Delete layer','remove',press('proDelete')]],Finish:[['Clear selection','close',()=>pick(-1)]]},
};
const head=make('div',{id:'proTop'}),title=make('div',{className:'pro-title'}),tabRow=make('div',{className:'pro-tabs'}),body=make('div',{className:'pro-commands'});
const quick=make('div',{className:'pro-quick'});for(const [label,ic,id] of [['Undo','undo','wsUndo'],['Redo','redo','wsRedo'],['Save','save','wsSave']]){const b=make('button',{type:'button',title:label,innerHTML:icon(ic),onclick:press(id)});b.setAttribute('aria-label',label);quick.append(b);if(id!=='wsSave'){const sync=()=>{b.disabled=by(id).disabled};new MutationObserver(sync).observe(by(id),{attributes:true});sync()}}
const logo=make('span',{className:'pro-mark',innerHTML:'<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M3 9c9-6 13 6 26 0M3 14c9-6 13 6 26 0M3 19c9-6 13 6 26 0M3 24c9-6 13 6 26 0"/></svg>'});
title.append(logo,make('span',{className:'pro-name'},make('small',{innerHTML:'SeisModel Studio <i>by Ameur Hamdane</i>'}),by('wsName')),tabRow,one('.b-search'),quick,by('wsExecution'));
tabRow.setAttribute('role','tablist');tabRow.setAttribute('aria-label','Workspaces');head.append(title,body);one('.topbar').before(head);
for(const n of by('bFind').childNodes)if(n.nodeType===3&&n.textContent.trim())n.textContent='Find a tool';
const toggles=[],ribbonTabs={};
function command([label,ic,run,on]){
 const b=make('button',{type:'button',innerHTML:icon(ic),title:label},make('span',{textContent:label}));
 b.onclick=()=>{run();setTimeout(states)};if(on)toggles.push([b,on]);return b;
}
function group(name,items){const g=make('div',{className:'pro-group'},...items.map(command));g.setAttribute('role','group');g.setAttribute('aria-label',name);return g}
for(const [name,groups] of Object.entries(ribbon)){
 const b=make('button',{type:'button',textContent:name}),p=make('div',{className:'pro-panel'},...Object.entries(groups).map(([g,items])=>group(g,items)));
 b.setAttribute('role','tab');p.setAttribute('role','tabpanel');p.setAttribute('aria-label',name);b.onclick=()=>ribbonTab(name);tabRow.append(b);body.append(p);ribbonTabs[name]=[b,p];
}
ribbonTabs.Layer[0].className='pro-context';ribbonTabs.Layer[0].replaceChildren(make('i'),make('span'));
const regionBox=ribbonTabs.Survey[1].lastChild;
function ribbonTab(name){for(const [k,[b,p]] of Object.entries(ribbonTabs)){b.setAttribute('aria-selected',String(k===name));b.tabIndex=k===name?0:-1;p.hidden=k!==name}states()}
tabRow.onkeydown=e=>{const all=[...tabRow.children].filter(b=>!b.hidden),i=all.indexOf(document.activeElement),k={ArrowRight:(i+1)%all.length,ArrowLeft:(i-1+all.length)%all.length,Home:0,End:all.length-1}[e.key];if(k===undefined)return;e.preventDefault();all[k].click();all[k].focus()};
function states(){
 for(const [b,on] of toggles)b.setAttribute('aria-pressed',String(!!on()));
 regionBox.hidden=!regional();
 if(regional())regionBox.replaceChildren(command(['Map and geology','regional',press('regionalExpand')]),...[...document.querySelectorAll('#regionalSteps button')].map(r=>{const b=command([r.textContent.trim(),'regional',()=>{show('settings');r.click()}]);b.setAttribute('aria-pressed',String(regionPanel()&&r.getAttribute('aria-current')==='true'));return b}));
}

/* Toolbar of the sections: layout, tools, position, and tabs for finished results */
const deck=by('wsDeck'),toolbar=make('div',{id:'proTools'}),results=one('.studio-result-tabs');
deck.prepend(toolbar);toolbar.setAttribute('role','toolbar');toolbar.setAttribute('aria-label','Section tools');
new MutationObserver(states).observe(root,{attributes:true,attributeFilter:['data-layout','data-theme']});
new MutationObserver(states).observe(aside,{attributes:true,attributeFilter:['hidden']});
let tool='select';
const tools={select:['Select layer (V)','cursor'],move:['Move features: drag bodies, faults, geology and noise (G)','move'],measure:['Measure (M)','ruler'],body:['Place body','body'],spectrum:['Spectrum windows: drag boxes on the seismic (S)','spectrum']};
function choose(name){
 if(tool==='measure'&&name!=='measure'&&by('wsMeasure').getAttribute('aria-pressed')==='true')window.studioViews.measure();
 if(name==='measure'&&by('wsMeasure').getAttribute('aria-pressed')!=='true')window.studioViews.measure();
 if(name==='body'){part(3,'rdBody','Bodies')();by('rdPick').click()}
 const was=tool;tool=root.dataset.tool=name;if(name==='spectrum'){if(!studioSpectrum.windows.drawing)studioSpectrum.windows.start()}else if(was==='spectrum')studioSpectrum.windows.stop();
 if((name==='move')!==(was==='move')){earth.style.cursor='';seismic.style.removeProperty('cursor');if(name==='move')queueMicrotask(()=>moving.paint());else moving.paint();redraw()}
 for(const b of toolbar.querySelectorAll('[data-tool]'))b.setAttribute('aria-pressed',String(b.dataset.tool===name));
}
const add=(label,ic,run,name)=>{const b=make('button',{type:'button',title:label,innerHTML:icon(ic),onclick:run});b.setAttribute('aria-label',label);if(name)b.dataset.tool=name;toolbar.append(b);return b},rule=()=>toolbar.append(make('hr'));
const windows=[['Side by side','split'],['Stacked','stack'],['Seismic only','seismic'],['Earth only','earth'],['3D and sections','trio'],['3D only','space']].map(([label,key])=>{const b=add(label,key,()=>{if(inSpace()||!['trio','space'].includes(key))flatLayout();['trio','space'].includes(key)?layoutSpace(key):shell.layout(key)});toggles.push([b,view(key)[1]]);return b});rule();toolbar.append(by('displayPosition'));{const r=make('hr'),box=by('displayPosition'),sync=()=>{r.hidden=box.hidden};toolbar.append(r);new MutationObserver(sync).observe(box,{attributes:true,attributeFilter:['hidden']});sync()}
for(const [name,[label,ic]] of Object.entries(tools))add(label,ic,()=>choose(name),name);rule();
const scale=z=>()=>{by(z>1?'zoomIn':'zoomOut').click();by(z>1?'vpPlus':'vpMinus').click()};
add('Zoom in','zoomin',scale(2));add('Zoom out','zoomout',scale(.5));add('Fit views (F)','fit',fit);rule();
const state=(b,id)=>{const sync=()=>{b.setAttribute('aria-pressed',by(id).getAttribute('aria-pressed')||'false');b.disabled=by(id).disabled};new MutationObserver(()=>{sync();states()}).observe(by(id),{attributes:true});sync()};
state(add('Wiggle traces','wiggle',press('toggleWiggle')),'toggleWiggle');state(add('Link cursors (L)','link',press('wsLink')),'wsLink');add('Inspect trace','trace',press('traceQC'));{const b=add('Well log','well',()=>logging());toggles.push([b,()=>root.classList.contains('pro-log')])}toggles.push([add('Display settings','display',()=>displayPanel()),()=>displayShown()]);
toolbar.append(results,by('wsPreset'));by('wsPreset').title='Saved layouts';document.body.append(by('wsExit'));
// Show the slider that moves the current section.
for(const [id,key] of [['ix','C'],['iy','I'],['slice','T']])by(id).closest('.slice-dragger').dataset.for=key;

/* One header row above each section */
const seismicTitle=make('strong'),earthTitle=make('strong');
one('.seismic-section').prepend(make('div',{className:'pro-head'},seismicTitle,by('sectionScale'),one('.plot-actions')));
one('.model-section').prepend(make('div',{className:'pro-head'},earthTitle,one('.property-tabs')));
document.addEventListener('studio-draw',()=>{
 if(!D)return;const c=D.c,m=val('display');toolbar.dataset.section=m[0];
 seismicTitle.textContent='Seismic, '+(m==='Inline section'?'inline '+(c.il+num('iy')*c.step):m==='Crossline section'?'crossline '+(c.xl+num('ix')*c.step):'slice')+', '+c.domain.toLowerCase();seismicTitle.title=seismicTitle.textContent;
 earthTitle.textContent=c.importGrid?c.importGrid.name||'Imported grid':c.structure+(c.overridePreset?', edited':'');earthTitle.title=earthTitle.textContent;
});

/* Settings pane on the right */
const settings=make('div',{className:'pro-pane-head'},make('strong'));
const closer=make('button',{type:'button',innerHTML:icon('close'),title:'Close settings',onclick:()=>shell.parameters(false)});closer.setAttribute('aria-label','Close settings');settings.append(closer);
const edit=make('form',{id:'proEdit',innerHTML:'<strong></strong><label>Top, m<input type="number" step="any" data-k="0"></label><label>Vp, m/s<input type="number" step="any" data-k="1"></label><label>Density, g/cm³<input type="number" step="any" data-k="2"></label><label>Vs, m/s<input type="number" step="any" data-k="3"></label><footer><button type="button" id="proSplit">Split layer</button><button type="button" id="proDelete">Delete</button></footer>'}),note=make('p');note.setAttribute('role','status');edit.append(note);
aside.prepend(settings);ribbonTabs.Layer[1].append(edit);
// Display settings are a strip above their own section, folded until needed.
const strips=[by('advancedDisplay'),by('propertyDisplay')],stripShown=n=>n.getClientRects().length>0;
for(const n of strips){n.classList.add('pro-strip');n.open=false}
one('.seismic-section>.pro-head').after(strips[0]);one('.model-section>.pro-head').after(strips[1]);
// Side by side, both strips open together at one height, so both sections keep the same depth scale.
const paired=()=>root.dataset.layout==='split'&&strips.every(stripShown);
function levelStrips(){for(const n of strips)n.style.removeProperty('min-height');if(paired()&&strips.every(n=>n.open)){const h=Math.max(...strips.map(n=>n.offsetHeight));for(const n of strips)n.style.setProperty('min-height',h+'px','important')}}
const displayShown=()=>strips.some(n=>n.open&&stripShown(n));
function foldDisplay(on){for(const n of strips)if(stripShown(n))n.open=on;levelStrips();states()}
function displayPanel(){const on=!displayShown();if(on)leaveTool();foldDisplay(on)}
for(const n of strips){
 n.querySelector('summary').addEventListener('click',e=>{if(e.target.closest('.studio-help'))return;e.preventDefault();const on=!n.open;if(paired())foldDisplay(on);else{n.open=on;states()}});
 n.addEventListener('toggle',()=>{if(paired())for(const m of strips)m.open=n.open;levelStrips();states()});
}
{const watch=new ResizeObserver(levelStrips);for(const n of strips)for(const c of n.children)watch.observe(c);watch.observe(one('.seismic-section'));watch.observe(one('.model-section'))}
function show(which){if(which==='display'){leaveTool();foldDisplay(true);return}root.dataset.proPage=which;shell.reveal();mark()}
@@SEIS_INCLUDE:src/pro-tools.js@@
function mark(){const p=one('.step-button[aria-selected=true]');settings.querySelector('strong').textContent=(regionPanel()?'Regional model':(p?.textContent||'Model').replace(/\?.*$/s,'').trim())}
for(const b of document.querySelectorAll('.step-button'))b.addEventListener('click',()=>{root.dataset.proPage='settings';setTimeout(mark)});

/* Panels move by their header, as before */
for(const [key,area] of [['properties',settings],['seismic',one('.seismic-section .pro-head')],['earth',one('.model-section .pro-head')]]){const h=one('.ws-move[data-panel='+key+']');area.prepend(h);area.classList.add('ws-movable');area.addEventListener('pointerdown',h.grab)}

/* Model tree */
const explorer=make('div',{id:'proExplorer'}),tree=make('div',{id:'proTree',tabIndex:0});tree.setAttribute('role','tree');tree.setAttribute('aria-label','Project explorer');
explorer.append(make('div',{className:'pro-pane-head'},make('strong',{textContent:'Model tree'})),tree);by('wsStage').prepend(explorer);
const grip=make('div',{className:'pro-grip'});explorer.append(grip);
grip.onpointerdown=e=>{grip.setPointerCapture(e.pointerId);grip.onpointermove=m=>{explorer.style.width=Math.max(170,Math.min(420,m.clientX))+'px'}};grip.onlostpointercapture=()=>{grip.onpointermove=null;redraw()};
const closed=new Set(),list=make('div',{id:'proLayers'});list.setAttribute('role','group');
const flag=id=>({on:()=>by(id).checked,set:()=>by(id).click()});
function branch(){
 const c=D?.c,named2=(a,n)=>a?.length?a.map((b,i)=>({name:b.name||b.label||n+' '+(i+1),run:part(3,n==='Fault'?'labFaultList':'rdBody',n==='Fault'?'Faults and texture':'Bodies'),icon:n==='Fault'?'fault':'body'})):[];
 const events=(()=>{try{return JSON.parse(by('geoHistory').value||'[]')}catch{return []}})();
 return [{name:'Survey',icon:'survey',run:page(0),info:c?c.nx+' × '+c.ny:''},
  {name:'Earth model',icon:'earth',run:page(1),kids:[{name:'Layers',icon:'inspired',run:page(1),info:c&&!why(c)?'Vp, m/s':'',list:true},
   {name:'Geological events',icon:'geology',run:press('geologyOpen'),info:String(events.length||''),kids:events.map((a,i)=>({name:(i+1)+'. '+(a.name||geologyHistory.types[a.type]?.name||a.type),icon:'geology',run:()=>studioGeology.open(i)}))},
   {name:'Faults',icon:'fault',run:part(3,'labFaultList','Faults and texture'),kids:named2(c?.customFaults,'Fault')},{name:'Bodies',icon:'body',run:part(3,'rdBody','Bodies'),kids:named2(c?.customBodies,'Body')}]},
  {name:'Seismic modelling',icon:'method',run:press('methodSetupOpen'),kids:[{name:'Wavelet',icon:'wavelet',run:press('waveSetupOpen'),info:c?.freq?c.freq+' Hz':''},{name:'Effects and noise',icon:'effects',run:page(3)}]},
  {name:'Seismic',icon:'seismic',run:()=>show('display'),kids:[{name:'Wiggle traces',check:{on:toggled('toggleWiggle'),set:press('toggleWiggle')}},{name:'Velocity overlay',check:flag('seisVpOverlay')},{name:'Ray paths',check:flag('rayVisible')},{name:'Reference grid',check:flag('surveyGrid')}]},
  ...(window.studioResults?resultTree():[]),
  {name:'Wells',icon:'well',run:()=>studioWells.open(),info:String(window.studioWells?.list.length||''),kids:(window.studioWells?.list||[]).map(w=>({name:w.name,check:{on:()=>w.show,set:()=>studioWells.toggle(w.id)}}))},
  {name:'Real sections',icon:'seismic',run:()=>studioSections.open(),info:String(window.studioSections?.list.length||''),kids:(window.studioSections?.list||[]).map(s=>({name:s.name,icon:'seismic',run:()=>{studioSections.choose(s.id);studioResults.show('real')}}))},
  {name:'Processing workflow',icon:'flow',run:page(6)},{name:'Interpretation',icon:'pick',run:page(9)}];
}
function grow(){
 const at=document.activeElement?.closest?.('#proTree [role=treeitem]')?.dataset.path;tree.replaceChildren();
 const place=(nodes,level,path)=>{for(const n of nodes){
  const key=path+'/'+n.name,nest=n.list||n.kids?.length,row=make('div',{tabIndex:-1});row.dataset.path=key;row.style.setProperty('--level',level);row.setAttribute('role','treeitem');row.setAttribute('aria-level',level+1);
  if(nest)row.setAttribute('aria-expanded',String(!closed.has(key)));
  const twist=make('b',{textContent:nest?(closed.has(key)?'▸':'▾'):''});row.append(twist);
  if(n.check){const box=make('input',{type:'checkbox',checked:n.check.on(),tabIndex:-1});box.setAttribute('aria-label',n.name);row.append(box);box.onclick=e=>{e.stopPropagation();n.check.set();setTimeout(grow,60)};row.onclick=()=>box.click()}
  else{row.insertAdjacentHTML('beforeend',icon(n.icon));row.onclick=()=>n.run()}
  row.append(make('span',{textContent:n.name}));if(n.info)row.append(make('em',{textContent:n.info}));if(n.remove){const x=make('button',{type:'button',textContent:'×',title:'Remove '+n.name,tabIndex:-1,className:'mr-remove',onclick:e=>{e.stopPropagation();n.remove()}});x.setAttribute('aria-label','Remove '+n.name);row.append(x)}
  const flip=()=>{closed.has(key)?closed.delete(key):closed.add(key);grow()};row.flip=nest?flip:null;twist.onclick=e=>{if(nest){e.stopPropagation();flip()}};row.ondblclick=()=>nest&&flip();
  tree.append(row);if(at===key)row.focus({preventScroll:true});
  if(nest&&!closed.has(key)){if(n.list)tree.append(list);else place(n.kids,level+1,key)}
 }};place(branch(),0,'');
}
tree.onkeydown=e=>{
 const rows=[...tree.querySelectorAll('[role=treeitem]')],now=e.target.closest('[role=treeitem]'),i=rows.indexOf(now),go=r=>{if(!r)return;if(r.parentElement===list)pick([...list.children].indexOf(r));r.focus()};
 if(e.key==='ArrowDown')go(rows[i+1]);else if(e.key==='ArrowUp')go(rows[Math.max(0,i-1)]);else if(e.key==='Home')go(rows[0]);else if(e.key==='End')go(rows.at(-1));
 else if(e.key==='ArrowRight'){if(now?.getAttribute('aria-expanded')==='false')now.flip()}else if(e.key==='ArrowLeft'){if(now?.getAttribute('aria-expanded')==='true')now.flip()}
 else if(e.key==='Enter'||e.key===' ')now?.click();else return;e.preventDefault();
};

/* Layers: k lies between interface k and k+1. The list, both outlines and the fields share one selection. */
const fields=[...edit.querySelectorAll('input')];
let selected=-1;
const why=c=>!c?'Generate a model first.':c.importGrid?'An imported grid has no layers to edit.':c.regional?'Edit regional horizons on the Survey tab.':c.geoHistory&&geologyHistory.on(c)?'Layers are shaped by geological events. Use the geology builder.':'';
function pick(k,scroll=true){
 selected=k;ribbonTabs.Layer[0].hidden=k<0;if(k>=0){ribbonTabs.Layer[0].lastChild.textContent='Layer '+(k+1);ribbonTabs.Layer[0].firstChild.style.background=list.children[k]?.children[1].style.background}if(k<0&&!ribbonTabs.Layer[1].hidden)ribbonTab('Project');[...list.children].forEach((r,i)=>r.setAttribute('aria-selected',String(i===k)));
 if(scroll)list.children[k]?.scrollIntoView({block:'nearest'});
 const c=D?.c,reason=why(c),row=!reason&&c.layers[k];
 for(const f of fields){f.disabled=!row;f.value=row?Number(Number(row[f.dataset.k]??row[1]/1.8).toFixed(f.dataset.k==='2'?3:1)):''}
 by('proSplit').disabled=by('proDelete').disabled=!row;
 edit.firstChild.textContent=row?'Layer '+(k+1):'';edit.hidden=!row&&!reason;edit.classList.toggle('blocked',!row);note.textContent=reason;note.hidden=!reason;outline();queueLog();
}
function fill(){
 const c=D?.c,reason=why(c);
 list.replaceChildren(...(reason?[]:c.layers.map((a,k)=>{
  const r=make('div',{id:'proLayer'+k,tabIndex:-1},make('b'),make('i'),make('span',{textContent:'Layer '+(k+1)}),make('em',{textContent:String(Math.round(a[1])),title:'Vp, m/s'}));r.setAttribute('aria-level','3');
  r.children[1].style.background='rgb('+velocityColor(a[1]).slice(0,3).map(Math.round).join()+')';r.setAttribute('role','treeitem');r.onclick=()=>pick(k,false);return r;
 })));
 pick(reason||selected>=c.layers.length?-1:selected,false);
}
document.addEventListener('seismodel-generated',()=>{fill();grow();states()});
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
const ns='http://www.w3.org/2000/svg',overlay=cv=>{const s=document.createElementNS(ns,'svg');s.setAttribute('class','pro-pick');s.setAttribute('preserveAspectRatio','none');s.setAttribute('aria-hidden','true');cv.parentElement.append(s);return s};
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

/* Drag the top of the selected layer directly in the earth model */
const frame=earth.parentElement;
let drag=null;
const place=e=>{
 const p=studioPlotPointer(earth,e),{w,h}=studioPlotSizes.get(earth)||{},W=w-STUDIO_PLOT_LEFT-STUDIO_MODEL_RIGHT,H=h-STUDIO_PLOT_TOP-STUDIO_PLOT_BOTTOM,u=(p.x-STUDIO_PLOT_LEFT)/W,v=(p.y-STUDIO_PLOT_TOP)/H;
 return {u:vpZoom.x+u/vpZoom.zx,z:(vpZoom.y+v/vpZoom.zy)*D.c.maxDepth,m:D.c.maxDepth/vpZoom.zy/H,inside:u>=0&&u<=1&&v>=0&&v<=1};
};
function onTop(e){
 if(!D||busy||tool!=='select'||selected<0||why(D.c)||e.target!==earth)return null;
 const q=place(e);if(!q.inside)return null;const line=edges(selected),i=Math.round(q.u*(line.length-1));
 return Math.abs(line[i][1]-q.z)<6*q.m?q:null;
}
frame.addEventListener('pointermove',e=>{
 if(!drag){earth.style.cursor=onTop(e)?'ns-resize':'';return}
 e.stopImmediatePropagation();const rows=D.c.layers,k=selected,low=k?rows[k-1][0]+1:0,high=(rows[k+1]?.[0]??Infinity)-1;
 drag.top=Math.round(Math.max(low,Math.min(high,rows[k][0]+place(e).z-drag.z)));fields[0].value=drag.top;
 const H=studioPlotSizes.get(earth).h-STUDIO_PLOT_TOP-STUDIO_PLOT_BOTTOM,line=onEarth.querySelector('.moving')||onEarth.querySelector('g')?.appendChild(document.createElementNS(ns,'path'));
 if(line){line.setAttribute('class','moving');line.setAttribute('d',onEarth.querySelector('.under').getAttribute('d').split('M').slice(0,2).join('M'));line.setAttribute('transform','translate(0 '+(drag.top-rows[k][0])/D.c.maxDepth*vpZoom.zy*H+')')}
},true);
frame.addEventListener('pointerdown',e=>{const q=e.button===0&&onTop(e);if(!q)return;e.stopImmediatePropagation();e.preventDefault();drag={z:q.z,top:null};down=null;earth.setPointerCapture(e.pointerId)},true);
frame.addEventListener('pointerup',e=>{if(!drag)return;e.stopImmediatePropagation();const top=drag.top;drag=null;down=null;outline();if(top!==null&&top!==D.c.layers[selected][0])change(r=>{r[selected][0]=top})},true);
frame.addEventListener('pointercancel',()=>{if(drag){drag=null;pick(selected,false)}},true);

/* Well log beside the earth model, on the same depth axis. It follows the pointer; a click keeps the well in place. */
const logBox=make('div',{id:'proLog'}),logTitle=make('strong'),logCanvas=make('canvas'),logSave=make('button',{type:'button',innerHTML:icon('export'),title:'Save log as LAS',onclick:()=>saveLog()});
logSave.setAttribute('aria-label','Save log as LAS');logCanvas.setAttribute('role','img');logBox.append(make('div',{className:'pro-head'},logTitle,logSave),logCanvas);
const modelBox=one('.model-section');modelBox.append(logBox);
const wells=[[earth,()=>STUDIO_MODEL_RIGHT,()=>vpZoom],[seismic,()=>20,()=>zoom]].map(([cv,right,z])=>{const n=make('i',{className:'pro-well'});cv.parentElement.append(n);return {cv,right,z,n}});
const clamp01=f=>Math.max(0,Math.min(1,f));let wellAt=.5,hover=null,queued=false;
const wellX=()=>{const c=D.c;return Math.round(Math.max(0,Math.min(1,hover??wellAt))*(c.nx-1))};
const curves={velocity:['Vp',1500,5500,1000],density:['Density',1.5,3,1],impedance:['Impedance',2,15,1],shear:['Vs',0,3500,1000]};
// A log title in full, or its short name where the track is too narrow for it.
const trackName=(g,key,width)=>{const full=key==='synthetic'?'Synthetic':curves[key][0];return g.measureText(full).width<=width?full:{Density:'Rho',Impedance:'AI',Synthetic:'Syn'}[full]||full};
function logging(on=!root.classList.contains('pro-log')){root.classList.toggle('pro-log',on);redraw();states();drawLog()}
function queueLog(){if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;drawLog();if(window.studioSpace?.on)window.studioSpace.view.wells()})}}
function drawLog(){
 const on=D&&root.classList.contains('pro-log')&&logBox.checkVisibility(),inline=on&&val('display')==='Inline section'&&by('reliefOrbit').hidden;
 for(const m of wells){const {w,h}=studioPlotSizes.get(m.cv)||{},z=m.z(),u=on&&w?(wellX()/Math.max(1,D.c.nx-1)-z.x)*z.zx:-1;m.n.hidden=!(u>=0&&u<=1&&(m.cv===earth||inline));if(!m.n.hidden)Object.assign(m.n.style,{left:m.cv.offsetLeft+STUDIO_PLOT_LEFT+u*(w-STUDIO_PLOT_LEFT-m.right())+'px',top:m.cv.offsetTop+STUDIO_PLOT_TOP+'px',height:h-STUDIO_PLOT_TOP-STUDIO_PLOT_BOTTOM+'px'})}
 if(!on)return;
 const c=D.c,x=wellX(),y=clamp(num('iy'),c.ny-1),size=studioPlotSizes.get(earth);if(!size)return;
 const w=logBox.clientWidth,h=size.h,ratio=devicePixelRatio||1,T=STUDIO_PLOT_TOP,H=h-T-STUDIO_PLOT_BOTTOM,g=logCanvas.getContext('2d'),css=getComputedStyle(root),ink=css.getPropertyValue('--text').trim(),line=css.getPropertyValue('--line').trim(),soft=css.getPropertyValue('--muted').trim();
 logCanvas.style.top=earth.getBoundingClientRect().top-modelBox.getBoundingClientRect().top-modelBox.clientTop+'px';logCanvas.style.height=h+'px';
 logCanvas.width=Math.round(w*ratio);logCanvas.height=Math.round(h*ratio);g.scale(ratio,ratio);
 const synth=c.domain==='Depth'&&D.arr?.length>=c.nx*c.ny*c.ns,keys=['velocity','density',...(w>200?['impedance','shear']:synth?[]:['impedance']),...(synth?['synthetic']:[])],gap=5,W=(w-gap*(keys.length+1))/keys.length;
 const column=c.importGrid?{x,y}:earthColumn(c,x,y),rows=Math.max(1,Math.round(H)),depths=Array.from({length:rows},(_,j)=>(vpZoom.y+(j+.5)/rows/vpZoom.zy)*c.maxDepth);
 logTitle.textContent=(realLog?realLog.name+' at ':'Well ')+Math.round(x*c.dx)+' m';logTitle.title=realLog?'Black: earth model. Orange: loaded log.':'';logCanvas.setAttribute('aria-label','Log at '+Math.round(x*c.dx)+' m along the line');
 g.font='11px '+css.getPropertyValue('--font');g.textAlign='center';
 logCanvas.title=keys.some(k=>['Rho','AI','Syn'].includes(trackName(g,k,W)))?'Rho: density. AI: acoustic impedance. Syn: synthetic.':'';
 const bottom=column.bounds&&selected>=0&&!why(c)?[column.bounds[selected],column.bounds[selected+1]??c.maxDepth]:null,row=z=>T+Math.max(0,Math.min(1,(z/c.maxDepth-vpZoom.y)*vpZoom.zy))*H;
 keys.forEach((key,n)=>{
  const L=gap+n*(W+gap);
  if(key==='synthetic'){
   const from=(y*c.nx+x)*c.ns;let max=0;for(let j=0;j<c.ns;j++)max=Math.max(max,Math.abs(D.arr[from+j]));
   const mid=L+W/2,at=z=>{const s=z/c.dz,j=Math.floor(s),f=s-j;return j>=c.ns-1?0:(D.arr[from+j]*(1-f)+D.arr[from+j+1]*f)/(max||1)};
   for(const side of [1,-1]){g.beginPath();g.moveTo(mid,T);depths.forEach((z,j)=>g.lineTo(mid+Math.max(0,side*at(z))*side*W/2,T+j+.5));g.lineTo(mid,T+H);g.fillStyle=side>0?'#c8372d':'#2f64b8';g.fill()}
  }else{
   const [label,lo,hi]=curves[key],values=depths.map(z=>earthProperty(key,c,column,z)),at=v=>L+Math.max(0,Math.min(1,(v-lo)/(hi-lo)))*W;
   if(key==='velocity')values.forEach((v,j)=>{g.fillStyle='rgb('+velocityColor(v).slice(0,3).map(Math.round).join()+')';g.fillRect(L,T+j,at(v)-L,1.3)});
   g.beginPath();values.forEach((v,j)=>g[j?'lineTo':'moveTo'](at(v),T+j+.5));g.strokeStyle=ink;g.lineWidth=1.2;g.stroke();
   if(realLog){let on=false;g.beginPath();depths.forEach((z,j)=>{const v=z<realLog.z[0]||z>realLog.z.at(-1)?NaN:key==='impedance'?wellTie.lerp(realLog.z,realLog.vp,z)*wellTie.lerp(realLog.z,realLog.rho,z)/1000:wellTie.lerp(realLog.z,realLog[key==='velocity'?'vp':key==='density'?'rho':'vs'],z);if(Number.isFinite(v))g[on?'lineTo':'moveTo'](at(v),T+j+.5);on=Number.isFinite(v)});g.strokeStyle=studioSeries()[1];g.lineWidth=1.4;g.stroke()}
   g.fillStyle=soft;g.fillText(key==='velocity'||key==='shear'?lo/1000+'–'+hi/1000:lo+'–'+hi,L+W/2,T-4);
  }
  g.fillStyle=ink;g.fillText(trackName(g,key,W),L+W/2,T-(key==='synthetic'?4:15));
  g.strokeStyle=line;g.lineWidth=1;g.strokeRect(L+.5,T+.5,W-1,H-1);
 });
 if(bottom){g.strokeStyle=css.getPropertyValue('--accent').trim();g.lineWidth=1.5;for(const z of bottom){g.beginPath();g.moveTo(0,row(z));g.lineTo(w,row(z));g.stroke()}}
}
// The modelled log at the well, for the well tie and the spectrum window.
function modelLog(){
 if(!D)return null;const c=D.c,x=wellX(),y=clamp(num('iy'),c.ny-1),column=c.importGrid?{x,y}:earthColumn(c,x,y),step=Math.max(.5,Math.min(2,c.maxDepth/8000)),n=Math.floor(c.maxDepth/step)+1,z=Float64Array.from({length:n},(_,j)=>j*step),v=key=>z.map(q=>earthProperty(key,c,column,q));
 return {x,y,name:'Model at '+Math.round(x*c.dx)+' m',z,vp:v('velocity'),rho:v('density'),vs:v('shear')};
}
let realLog=null;
window.studioFrame={
 tool:name=>{if(tool!==name&&(name==='spectrum'||tool==='spectrum'))choose(name)},
 fraction:()=>hover??wellAt,log:modelLog,
 reflectivity(){const log=modelLog();if(!log)return null;const {t}=wellTie.timeDepth(log,0),n=Math.ceil(t.at(-1))+2,{rc}=wellTie.reflectivity(log,t,1,n);return {name:'Earth reflectivity at the well',data:rc,w:1,h:n,step:1}},
 overlay(log){realLog=log;if(log&&!root.classList.contains('pro-log'))logging(true);else queueLog()},get overlaid(){return realLog},
 place(f){wellAt=clamp01(f);hover=null;queueLog()}
};
/* Spectrum windows on the seismic section: draw a box, move it, or pull an edge. */
{
 const layer=overlay(seismic),area=seismic.parentElement,W=studioSpectrum.windows;layer.setAttribute('class','pro-pick pro-spec');let grab=null;
 const box=()=>{const {w,h}=studioPlotSizes.get(seismic)||{};return w?{w,h,L:STUDIO_PLOT_LEFT,T:STUDIO_PLOT_TOP,W:w-STUDIO_PLOT_LEFT-20,H:h-STUDIO_PLOT_TOP-STUDIO_PLOT_BOTTOM}:null};
 const usable=()=>D&&val('display')!=='Depth slice'&&!/slice/i.test(val('display'))&&by('reliefOrbit').hidden;
 const spot=e=>{const b=box(),q=W.extent(),p=studioPlotPointer(seismic,e),u=(p.x-b.L)/b.W,v=(p.y-b.T)/b.H;return {px:p.x,py:p.y,x:(zoom.x+u/zoom.zx)*(q.w-1),z:(zoom.y+v/zoom.zy)*(q.h-1)*q.step,inside:u>=0&&u<=1&&v>=0&&v<=1}};
 const edgesOf=q=>{const b=box(),e=W.extent(),X=x=>b.L+(x/Math.max(1,e.w-1)-zoom.x)*zoom.zx*b.W,Y=z=>b.T+(z/((e.h-1)*e.step)-zoom.y)*zoom.zy*b.H;return {l:X(q.first),r:X(q.last),t:Y(q.from),b:Y(q.to)}};
 const hit=e=>{const p=spot(e);if(!p.inside)return null;for(let i=W.list.length-1;i>=0;i--){const q=edgesOf(W.list[i]),n=6;if(p.px<q.l-n||p.px>q.r+n||p.py<q.t-n||p.py>q.b+n)continue;return {i,l:Math.abs(p.px-q.l)<n,r:Math.abs(p.px-q.r)<n,t:Math.abs(p.py-q.t)<n,b:Math.abs(p.py-q.b)<n,p}}return {i:-1,p}};
 const paintBoxes=()=>{
  layer.replaceChildren();const b=box();if(!b||!usable()||!(W.visible||tool==='spectrum'))return;layer.setAttribute('viewBox','0 0 '+b.w+' '+b.h);const colors=studioSeries(),clip='<clipPath id="specClip"><rect x="'+b.L+'" y="'+b.T+'" width="'+b.W+'" height="'+b.H+'"/></clipPath>';
  layer.innerHTML=clip+'<g clip-path="url(#specClip)">'+W.list.map((q,i)=>{const r=edgesOf(q),w=Math.max(2,r.r-r.l),h=Math.max(2,r.b-r.t),at='x="'+r.l.toFixed(1)+'" y="'+r.t.toFixed(1)+'" width="'+w.toFixed(1)+'" height="'+h.toFixed(1)+'"';return '<rect class="under" '+at+'/><rect '+at+' stroke="'+(W.color(i)||'#666')+'" class="'+(i===W.current?'on':'')+'"/><g transform="translate('+Math.max(b.L,r.l).toFixed(1)+' '+Math.max(b.T,r.t).toFixed(1)+')"><rect class="tag" width="17" height="17" fill="'+(W.color(i)||'#666')+'"/><text x="8.5" y="13">'+(i+1)+'</text></g>'}).join('')+(grab?.box?'<rect class="new" x="'+Math.min(grab.p.px,grab.box.px)+'" y="'+Math.min(grab.p.py,grab.box.py)+'" width="'+Math.abs(grab.p.px-grab.box.px)+'" height="'+Math.abs(grab.p.py-grab.box.py)+'" />':'')+'</g>';
 };
 area.addEventListener('pointerdown',e=>{
  if(tool!=='spectrum'||e.button||e.target!==seismic||!box()||!usable())return;const h=hit(e);if(!h)return;e.stopImmediatePropagation();e.preventDefault();seismic.setPointerCapture(e.pointerId);
  grab={...h,start:h.i>=0?{...W.list[h.i]}:null};if(h.i>=0)W.select(h.i);
 },true);
 area.addEventListener('pointermove',e=>{
  if(tool!=='spectrum'||e.target!==seismic||!box()||!usable())return;e.stopImmediatePropagation();
  if(!grab){const h=hit(e);seismic.style.setProperty('cursor',!h?'':h.i<0?'crosshair':(h.l||h.r)&&(h.t||h.b)?(h.l===h.t?'nwse-resize':'nesw-resize'):h.l||h.r?'ew-resize':h.t||h.b?'ns-resize':'move');return}
  const p=spot(e),q=grab.start;if(!q){grab.box=p;paintBoxes();return}
  let dx=p.x-grab.p.x,dz=p.z-grab.p.z;const n={...q},edge=grab.l||grab.r||grab.t||grab.b,k=W.extent();
  if(edge){if(grab.l)n.first=Math.min(q.last,q.first+dx);else if(grab.r)n.last=Math.max(q.first,q.last+dx);if(grab.t)n.from=Math.min(q.to-7*k.step,q.from+dz);else if(grab.b)n.to=Math.max(q.from+7*k.step,q.to+dz)}
  else{dx=Math.round(Math.max(-q.first,Math.min(k.w-1-q.last,dx)));dz=Math.max(-q.from,Math.min((k.h-1)*k.step-q.to,dz));n.first+=dx;n.last+=dx;n.from+=dz;n.to+=dz}
  W.set(grab.i,n);
 },true);
 const end=e=>{if(!grab)return;e.stopImmediatePropagation();const g=grab,p=g.box;grab=null;if(p&&Math.abs(p.px-g.p.px)>5&&Math.abs(p.py-g.p.py)>5&&W.add({from:g.p.z,to:p.z,first:g.p.x,last:p.x})<0)by('spNote').textContent='Four windows at most. Remove one first.';paintBoxes()};
 area.addEventListener('pointerup',end,true);area.addEventListener('pointercancel',()=>{grab=null;paintBoxes()},true);
 area.addEventListener('click',e=>{if(tool==='spectrum'&&e.target===seismic)e.stopImmediatePropagation()},true);
 new MutationObserver(paintBoxes).observe(area.querySelector('.studio-native-axes'),{childList:true});
 document.addEventListener('studio-spectrum-windows',()=>{if(tool!=='spectrum')seismic.style.removeProperty('cursor');paintBoxes()});
}
@@SEIS_INCLUDE:src/pro-move.js@@
@@SEIS_INCLUDE:src/pro-menu.js@@
function saveLog(){
 if(!D)return;const c=D.c,x=wellX(),y=clamp(num('iy'),c.ny-1),column=c.importGrid?{x,y}:earthColumn(c,x,y),step=c.dz>0?c.dz:5,n=Math.floor(c.maxDepth/step),f=(v,d)=>v.toFixed(d).padStart(12);
 const item=(a,unit,value,text)=>(a+'.'+unit).padEnd(12)+' '+String(value).padEnd(20)+': '+text;
 const text=['~Version',item('VERS','',"2.0",'CWLS LAS version 2.0'),item('WRAP','','NO','One line per depth'),'~Well',item('STRT','M',0,'Start depth'),item('STOP','M',n*step,'Stop depth'),item('STEP','M',step,'Step'),item('NULL','',-999.25,'Null value'),item('COMP','','','Company'),item('WELL','','Pseudo-well X '+Math.round(x*c.dx)+' m, Y '+Math.round(y*c.dy)+' m','Synthetic log from the earth model'),'~Curve',item('DEPT','M','','Depth'),item('VP','M/S','','P-wave velocity'),item('VS','M/S','','S-wave velocity'),item('RHOB','G/C3','','Density'),item('AI','MRAYL','','Acoustic impedance'),'~A',
  ...Array.from({length:n+1},(_,j)=>{const z=j*step,v=k=>earthProperty(k,c,column,z);return f(z,2)+f(v('velocity'),2)+f(v('shear'),2)+f(v('density'),4)+f(v('impedance'),4)})].join('\n')+'\n';
 const a=make('a',{href:URL.createObjectURL(new Blob([text],{type:'text/plain'})),download:'pseudo-well-'+Math.round(x*c.dx)+'m.las'});a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
for(const m of wells){
 const u=e=>{if(!D||m.cv===seismic&&(val('display')!=='Inline section'||!by('reliefOrbit').hidden))return null;const p=studioPlotPointer(m.cv,e),{w}=studioPlotSizes.get(m.cv)||{},z=m.z(),q=(p.x-STUDIO_PLOT_LEFT)/(w-STUDIO_PLOT_LEFT-m.right());return q>=0&&q<=1?z.x+q/z.zx:null};
 m.cv.addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;hover=u(e);queueLog()});
 m.cv.addEventListener('pointerleave',()=>{hover=null;queueLog()});
 m.cv.addEventListener('click',e=>{const q=u(e);if(q!==null&&tool==='select'){wellAt=q;queueLog()}});
 new MutationObserver(queueLog).observe(m.cv.parentElement.querySelector('.studio-native-axes'),{childList:true});
}
document.addEventListener('studio-draw',queueLog);document.addEventListener('studio-wells',()=>grow());
new ResizeObserver(()=>root.style.setProperty('--pro-top',head.offsetHeight+'px')).observe(head);
new ResizeObserver(()=>{root.classList.toggle('pro-tight',modelBox.clientWidth<400);queueLog()}).observe(modelBox);
document.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey||e.defaultPrevented||document.querySelector('dialog[open]')||e.target.matches('input,textarea,select,[contenteditable=true]'))return;
 if(e.key==='v')choose('select');else if(e.key==='g')choose(tool==='move'?'select':'move');else if(e.key==='s')choose(tool==='spectrum'?'select':'spectrum');else if((e.key==='Delete'||e.key==='Backspace')&&tool==='spectrum'&&studioSpectrum.windows.current>=0)studioSpectrum.windows.remove(studioSpectrum.windows.current);else if(e.key==='p'){const hide=settingsShown()||treeShown();root.classList.toggle('pro-no-left',hide);shell.parameters(!hide);redraw();states()}
});
new MutationObserver(()=>{const on=by('wsMeasure').getAttribute('aria-pressed')==='true';if(on&&tool!=='measure')choose('measure');else if(!on&&tool==='measure')choose('select')}).observe(by('wsMeasure'),{attributes:true,attributeFilter:['aria-pressed']});
root.dataset.proPage='settings';ribbonTab('Project');root.classList.add('pro-log');choose('select');fill();grow();mark();states();redraw();
for(const id of ['liveUpdate','rayVisible','seisVpOverlay','surveyGrid'])by(id).addEventListener('change',()=>{states();grow()});
new MutationObserver(()=>{states();setTimeout(mark)}).observe(document.body,{attributes:true,attributeFilter:['data-modeling-workflow']});
@@SEIS_INCLUDE:src/pro-designs.js@@
@@SEIS_INCLUDE:src/pro-links.js@@
@@SEIS_INCLUDE:src/pro-results.js@@
@@SEIS_INCLUDE:src/pro-space.js@@
wearDesign();
})();

// Keep the same inputs, canvases and event handlers across all layouts.
(()=>{
'use strict';
const root=document.documentElement, by=id=>document.getElementById(id), one=s=>document.querySelector(s);
const main=by('workspace'), article=one('#workspace>article'), inspector=one('#workspace>aside');
const nav=by('workspaceNavigation'), bar=by('modelingWorkflow'), header=one('.topbar-inner');
const tabs=one('.studio-result-tabs'), monitor=by('studioResourceMonitor');
const narrow=matchMedia('(max-width:950px)');
const key='seismodel.workspace.v1';
let preferences={};
try{preferences=JSON.parse(localStorage.getItem(key))||{}}catch{}
const persist=()=>{try{localStorage.setItem(key,JSON.stringify(preferences))}catch{}};
const icons={
 save:'M4 3h13l4 4v14H3V3h1M7 3v6h9V3M7 21v-8h10v8',
 undo:'M9 5 3 11l6 6M4 11h10q7 0 7 8',redo:'M15 5l6 6-6 6M20 11H10q-7 0-7 8',
 left:'M3 4h18v16H3zM9 4v16',right:'M3 4h18v16H3zM15 4v16',
 single:'M3 4h18v16H3z',split:'M3 4h18v16H3zM12 4v16',stack:'M3 4h18v16H3zM3 12h18',
 cube:'m3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10',
 qc:'M4 19V9h4v10zM11 19V4h4v15zM18 19v-7h3v7z',
 pick:'M4 20l4-1 13-13-4-4L4 15zM14 5l4 4M3 22h17',
 lab:'M9 3h6m-5 0v7l-6 9q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8',
 wave:'M2 12h4l3-9 5 18 3-9h5',gear:'M3 6h5m4 0h9M3 12h11m4 0h3M3 18h3m4 0h11M8 4h4v4H8zM14 10h4v4h-4zM6 16h4v4H6z',
 down:'m6 9 6 6 6-6',close:'m6 6 12 12M18 6 6 18',
 clock:'M12 3a9 9 0 1 0 .01 0M12 7v5l4 2',summary:'M3 4h18v16H3zM3 10h18M3 15h18M11 10v10',
 layers:'m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 compare:'M9 4H3v16h6M15 4h6v16h-6M12 2v20',plus:'M12 5v14M5 12h14',folder:'M3 5h7l2 3h9v12H3z',
 help:'M12 2a10 10 0 1 0 .01 0M9 9a3 3 0 1 1 4 3q-1 .3-1 2M12 17v.1',
 expand:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',dot:'M12 5a7 7 0 1 0 .01 0M12 8v8M8 12h8',
};
const svg=name=>'<svg aria-hidden="true" class="ws-icon" viewBox="0 0 24 24"><path d="'+icons[name]+'"/></svg>';
function node(tag,id,parent,html){
 const el=document.createElement(tag);if(id)el.id=id;
 if(html)el.innerHTML=html;
 if(parent)parent.append(el);return el;
}
function button(parent,id,label,symbol,fn,text=false){
 const b=node('button',id,parent,(symbol?svg(symbol):'')+(text?'<span>'+label+'</span>':''));
 b.type='button';b.title=label;b.setAttribute('aria-label',label);if(fn)b.addEventListener('click',fn);return b;
}
function resize(){requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')))}
const openDialog=(dialog,title)=>{
 const row=node('div',null,dialog);row.className='ws-modal-head';
 const heading=node('h2',null,row);heading.textContent=title;dialog.setAttribute('aria-label',title);
 button(row,null,'Close','close',()=>dialog.close());
};
const stage=node('div','wsStage');main.before(stage);
const explorer=node('div','wsExplorer',stage);
stage.append(main);
const rail=node('div','wsRail',explorer);
const mode=node('div','wsMode',rail);
mode.append(by('chooseInspired'),by('chooseRegional'));
by('chooseInspired').innerHTML=svg('layers')+'Inspired';by('chooseRegional').innerHTML=svg('cube')+'Regional';
by('chooseInspired').title='Inspired models';by('chooseRegional').title='Regional modeling';
function group(label,id){
 const block=node('details',id,rail);block.open=preferences[id]!==false;
 node('summary',null,block,svg('down')+label);
 block.ontoggle=()=>{preferences[id]=block.open;persist()};return block;
}
const modelName=button(rail,'wsModelName','Projects and recovery','folder',()=>window.studioProjects.open(),true);
function describeModel(){
 const c=typeof D==='undefined'?null:D?.c;
 modelName.querySelector('span').textContent=c?c.dim+' / '+c.nx+' × '+c.ny+' bins / '+c.ns+' samples':'Projects and recovery';
}
document.addEventListener('seismodel-generated',describeModel);
describeModel();
const models=group('Modeling','wsModelGroup');models.append(nav);
const steps=[...nav.querySelectorAll('.step-button')];
for(const b of steps){b.title=b.textContent.trim();b.setAttribute('aria-label',b.title);b.setAttribute('role','tab')}
one('#workspaceNavigation .workflow').setAttribute('role','tablist');
one('#workspaceNavigation .workflow').setAttribute('aria-orientation','vertical');
const tools=group('Analysis','wsAnalysis'), data=group('Results','wsResults');
const resultLabels={seismic:'Seismic',rdOutput:'Research',sg47Results:'Structure',dem48Results:'Particles',pre46Results:'Gathers',labResults:'Lab',studioRGBResults:'RGB',tunResults:'Resolution'};
const tv=[...tabs.querySelectorAll('[data-result]')];
const toolActions=[];
function leaveFocus(){if(root.dataset.focus)by('bFocus').click()}
function step(i){
 leaveFocus();steps[i].click();
}
for(const [i,name,ico] of [[6,'Processing','wave'],[9,'Interpretation','pick'],[7,'Rock physics','lab'],[13,'Prestack','layers'],[11,'Project lab','clock']]){
 const btn=button(tools,null,name,ico,()=>step(i),true);toolActions.push([btn,i]);
}
button(models,"wsWave","Wave equation","wave",()=>{},true);
button(tools,"wsScience","Scientific lab","lab",()=>window.studioModelLab.open(),true);
button(tools,"wsSegy","SEG-Y tools","wave",()=>by("scienceLab").showModal(),true);
button(tools,'wsQC','Advanced QC','qc',()=>by('openQuality').click(),true);
button(data,'wsSeismic','Seismic section','wave',()=>layout('seismic'),true);
button(data,'wsEarth','Earth model','layers',()=>layout('earth'),true);
button(data,'wsVolume','3D survey','cube',()=>by('openVolume').click(),true);
button(data,'wsCompare','Compare runs','compare',()=>window.studioComparison.open(),true);
const build=node('div','wsBuild',explorer);
build.append(by('studioBuildVersion'));build.append(' / Local compute');
const brand=one('.topbar .brand'), oldMeta=brand.nextElementSibling;
oldMeta.hidden=true;
brand.innerHTML='<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#2767df"/><path d="M4 16h4l3-8 4 17 4-19 3 10h6" fill="none" stroke="white" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.3"/></svg>SeisModel <span>Studio</span>';
const project=node('div','wsProject');brand.after(project);
button(project,'wsName','Projects and revisions',null,null).textContent='Untitled project';
project.insertAdjacentHTML('beforeend',svg('down'));
const themeTools=one('.b-theme-tools'), search=one('.b-search');
header.insertBefore(search,themeTools);
const file=node('div','wsFiles');header.insertBefore(file,themeTools);
button(file,'wsUndo','Undo / Ctrl+Z','undo');
button(file,'wsRedo','Redo / Ctrl+Y','redo');
file.append(by('workflowLoad'));
by('workflowLoad').title='Open project / Ctrl+O';
by('workflowLoad').setAttribute('aria-label','Open project');
button(file,'wsSave','Save project / Ctrl+S','save');
by('bFind').insertAdjacentHTML('beforeend','<kbd>Ctrl K</kbd>');
const settings=node('dialog','wsSettings',document.body);
openDialog(settings,'Workspace settings');
const options=node('div','wsOptions',settings);
options.append(one('.b-theme-control'));
node('label',null,options,'Interface density<select id="wsDensity"><option value="compact">Compact</option><option value="standard">Standard</option><option value="comfortable">Comfortable</option></select>');
node('label',null,options,'Error popups<select id="wsErrorPopups"><option value="on">On</option><option value="off">Off</option></select>');
const errors=by('wsErrorPopups');
errors.value=preferences.errorPopups===false?'off':'on';
errors.onchange=()=>{
 preferences.errorPopups=errors.value==='on';
 persist();
 document.dispatchEvent(new Event('studio-error-preference'));
};
document.dispatchEvent(new Event('studio-error-preference'));
const density=by('wsDensity');
function setDensity(value){root.dataset.density=density.value=preferences.density=value;persist();resize()}
setDensity(['compact','standard','comfortable'].includes(preferences.density)?preferences.density:'compact');
density.onchange=()=>setDensity(density.value);
for(const [key,label,property,values] of [
 ['textSize','Text size','--ws-size',[10,10.5,11,12,13,14]],
 ['fieldHeight','Control height','--ws-control',[19,21,24,26,28,32,36]]
]){
 const field=node('label',null,options,label);
 const select=node('select','ws'+key,field);
 select.add(new Option('Automatic',''));
 for(const px of values)select.add(new Option(px+' px',String(px)));
 select.value=values.includes(preferences[key])?String(preferences[key]):'';
 const apply=()=>root.style.setProperty(property,select.value?select.value+'px':'');
 apply();
 select.onchange=()=>{preferences[key]=Number(select.value);apply();persist();resize()};
}
const shortcuts=node('details','wsShortcuts',settings);
shortcuts.open=true;
node('summary',null,shortcuts,'Keyboard shortcuts');
const list=node('dl',null,shortcuts);
for(const [action,keys] of [
 ['Find a tool','Ctrl+K'],['Help','F1'],['Open project','Ctrl+O'],['Save','Ctrl+S'],
 ['Save as','Ctrl+Shift+S'],['Generate','Ctrl+Enter'],['Fit view','F'],['Link views','L'],
 ['Measure','M'],['Spectrum windows','S'],['Bookmark','B'],['Exit focus','Esc']
]){
 const pair=node('div',null,list);
 node('dt',null,pair,action);
 node('kbd',null,node('dd',null,pair),keys);
}
const settingsFooter=node('footer',null,settings);
const reset=button(settingsFooter,'wsReset','Reset workspace layout','undo',()=>{
 preferences.side='right';preferences.plotOrder='seismic';delete preferences.tabs;for(const id of Object.keys(resultLabels)){const tab=tv.find(b=>b.dataset.result===id);if(tab)tabs.append(tab)}tv.splice(0,tv.length,...tabs.querySelectorAll('[data-result]'));placementSettings();preferences.width=292;preferences.ratio=56;preferences.rail=182;
 parameters(true);showRail(true);layout('split');sizes();settings.close();
},true);
button(settingsFooter,'wsDone','Done',null,()=>settings.close(),true);
settings.querySelector('h2').insertAdjacentHTML('afterbegin',svg('gear'));
button(themeTools,'wsPreferences','Workspace settings','gear',()=>settings.showModal());
themeTools.append(by('studioHelpTab'));
by('studioHelpTab').innerHTML=svg('help');by('studioHelpTab').title='Help / F1';by('studioHelpTab').setAttribute('aria-label','Help');
const navToggle=by('workspaceMenuToggle');
navToggle.hidden=true;
const left=button(null,'wsLeft','Project explorer','left',()=>showRail(!railVisible()));
bar.prepend(left);
const right=button(bar,'wsRight','Properties inspector','right',()=>parameters(!inspectorVisible()));
const picker=by('advancedToolsPicker');
by('workspaceTab').options[0].textContent='Advanced tools';
const layouts=node('div','wsLayouts');picker.after(layouts);
const layoutButtons={};
for(const [id,label,symbol] of [['split','Side by side','split'],['stack','Stacked','stack'],['seismic','Seismic only','single'],['earth','Earth only','layers'],['trio','3D and sections','cube'],['quad','Four views','cube'],['space','3D only','cube']]){
 layoutButtons[id]=button(layouts,null,label,symbol,()=>layout(id));
}
const preset=node('select','wsPreset',null,'<option value="split">Modeling</option><option value="stack">Stacked views</option><option value="seismic">Interpretation</option><option value="earth">Earth properties</option><option value="quad">Four views</option><option value="trio">3D and sections</option><option value="space">3D only</option><option value="qc">Quality control</option><option value="volume">3D survey</option><option value="rock">Rock physics</option><option value="analysis">Analysis</option><option value="compare">Compare runs</option><option value="store">Save layout…</option><option value="custom">Custom layout</option>');
preset.setAttribute('aria-label','Workspace preset');layouts.before(preset);
const runbox=node('div','wsExecution',bar);bar.append(right);
const live=by('liveUpdate').closest('label'), run=by('run'), cancel=by('studioCancelModel');
runbox.append(live,run,cancel);
run.title='Regenerate model / Ctrl+Enter';cancel.title='Cancel generation';
icons.play='M6 4v16l13-8z';run.innerHTML=svg('play')+'Generate';cancel.textContent='Stop';
live.childNodes.forEach(n=>{if(n.nodeType===3&&n.textContent.trim())n.textContent=' Live'});
const execution=node('details','wsCompute',inspector);
node('summary',null,execution,svg('gear')+'Compute settings');
const dock=one('.run-dock');execution.append(dock);
const label=one('.desktop-controls-label');
label.replaceChildren();label.insertAdjacentHTML('afterbegin',svg('gear')+'Properties');
button(label,'wsCollapse','Hide inspector','right',()=>parameters(false));
const inspectorTools=node('div','wsInspectorTools');
label.after(inspectorTools);
const searchField=node('input','wsFieldSearch',inspectorTools);
searchField.type='search';searchField.placeholder='Find a property…';searchField.setAttribute('aria-label','Find a property in this panel');
const controls=by('parameterScroll');
let lastField;
function nextProperty(){
 const term=searchField.value.trim().toLowerCase();
 const hits=[...controls.querySelectorAll('label[for]')].filter(el=>el.checkVisibility()&&el.innerText.toLowerCase().includes(term)&&el.control);
 if(!hits.length){searchField.setCustomValidity('No visible matching property');searchField.reportValidity();return}
 lastField=hits[(hits.indexOf(lastField)+1)%hits.length];
 lastField.control.scrollIntoView({block:'center'});lastField.control.focus();
}
searchField.oninput=()=>{searchField.setCustomValidity('');lastField=null};
searchField.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();nextProperty()}};
button(inspectorTools,null,'Next matching property','down',nextProperty);
controls.addEventListener('change',e=>{
 const n=e.target;if(n.matches('input[type=number],input[type=text]'))n.classList.toggle('ws-changed',n.value!==n.defaultValue);
});
window.addEventListener('resize',sizes);
const deck=node('div','wsDeck');tabs.before(deck);deck.append(tabs);
const actions=node('div','wsDeckActions',deck);
button(actions,'wsBaseline','Capture baseline','plus',()=>window.studioComparison.snapshot(),true);
button(actions,'wsSummary','Model summary','summary',()=>panel('summary'));
actions.append(by('bFocus'));
by('bFocus').setAttribute('aria-label','Toggle focus mode');by('bFocus').title='Focus active view';
const exitFocus=button(themeTools,'wsExit','Exit focus','expand',leaveFocus,true);
const info=node('dialog','wsInfo',document.body);openDialog(info,'Model summary');
const dashboard=one('.desktop-dashboard'), footer=one('.studio-footer');
function panel(type){
 const summary=type==='summary';
 info.querySelector('h2').textContent=summary?'Model summary':'About SeisModel Studio';
 info.setAttribute('aria-label',info.querySelector('h2').textContent);
 if(summary)info.append(dashboard);else info.append(footer);
 info.showModal();
 info.onclose=()=>{article.append(summary?dashboard:footer)};
}
button(build,'wsAbout','About and license','help',()=>panel('about'));
const status=node('div','wsStatus');monitor.before(status);
status.append(monitor);
const job=node('div','wsJob',status);job.append(by('progress'),by('status'),by('liveInfo'));
const log=node('dialog','wsLog',document.body);openDialog(log,'Activity');
const history=node('ol','wsHistory',log);
function report(){
 const msg=by('status').textContent.trim()||by('liveInfo').textContent.trim();
 if(!msg||history.firstChild?.dataset.message===msg)return;
 const item=document.createElement('li');item.dataset.message=msg;const stamp=node('time',null,item);
 stamp.textContent=new Date().toLocaleTimeString();
 node('span',null,item).textContent=msg.replaceAll(' · ', ', ');
 history.prepend(item);if(history.childElementCount>80)history.lastChild.remove();
}
new MutationObserver(report).observe(job,{subtree:true,childList:true,characterData:true});
node('span','wsCoordinates',status);
button(status,'wsActivity','Activity','clock',()=>log.showModal(),true);
const railVisible=()=>!explorer.hidden,inspectorVisible=()=>!inspector.hidden&&!floating;let floating=false;
function showRail(on){
 explorer.hidden=!on;left.setAttribute('aria-pressed',String(on));
 if(on&&narrow.matches)parameters(false);
 if(!narrow.matches){preferences.explorer=on;persist()}resize();
}
// The same settings, either docked beside the sections or in a window of their own.
function float(on){
 if(on===floating)return;floating=on;inspector.hidden=!on;root.toggleAttribute('data-tool-window',on);right.setAttribute('aria-pressed','false');
 if(on){inspector.popover='manual';inspector.showPopover()}else inspector.removeAttribute('popover');
 placementSettings();resize();
}
const reveal=()=>{if(floating||inspectorVisible())return;narrow.matches||!window.studioTool?parameters(true):window.studioTool.open()};
function parameters(on){
 if(floating)window.studioTool.leave();
 inspector.hidden=!on;right.setAttribute('aria-pressed',String(on));
 if(on&&narrow.matches)showRail(false);
 if(!narrow.matches){preferences.docked=on;persist()}placementSettings();resize();
}
function refreshPanels(){
 showRail(!narrow.matches&&preferences.explorer!==false);
 parameters(!narrow.matches&&preferences.docked===true);
}
const ratio=v=>{if(v===undefined)return preferences.ratio??null;if(v===null)delete preferences.ratio;else preferences.ratio=v;sizes();persist();resize()};
window.studioShell={ratio,parameters,showRail,layout,step,float,reveal,docked:inspectorVisible,narrow:()=>narrow.matches};
function selections(){
 const i=steps.findIndex(b=>b.getAttribute('aria-selected')==='true');
 for(const [button,index] of toolActions)button.setAttribute('aria-current',String(i===index));
 steps.forEach((b,j)=>{b.tabIndex=j===(i<5?i:0)?0:-1;b.setAttribute('aria-controls','step'+j)});
}
for(const b of steps)b.addEventListener('click',()=>{
 window.studioTool?.whole();reveal();selections();by('parameterScroll').scrollTop=0;
});
function roving(container,buttons,vertical){
 container.addEventListener('keydown',e=>{
  const items=buttons.filter(b=>!b.disabled&&b.checkVisibility()),i=items.indexOf(e.target);
  if(i<0)return;
  const pos={Home:0,End:items.length-1,[vertical?'ArrowDown':'ArrowRight']:(i+1)%items.length,[vertical?'ArrowUp':'ArrowLeft']:(i-1+items.length)%items.length}[e.key];
  if(pos===undefined)return;
  e.preventDefault();items[pos].click();items[pos].focus();
 });
}
roving(nav,steps,true);roving(tabs,tv,false);
for(const b of tv){
 b.title=b.textContent;b.textContent=resultLabels[b.dataset.result]||b.title;
 b.draggable=true;
 b.ondragstart=e=>e.dataTransfer.setData('application/x-seismodel-tab',b.dataset.result);
 b.ondragover=e=>e.preventDefault();
 b.ondrop=e=>{
  e.preventDefault();const source=tv.find(t=>t.dataset.result===e.dataTransfer.getData('application/x-seismodel-tab'));
  if(source){tabs.insertBefore(source,b);tv.splice(0,tv.length,...tabs.querySelectorAll('[data-result]'));preferences.tabs=tv.map(t=>t.dataset.result);persist()}
 };
 b.addEventListener('click',()=>{article.scrollTop=0;resize()});
}
for(const id of Array.isArray(preferences.tabs)?preferences.tabs:[]){const tab=tv.find(b=>b.dataset.result===id);if(tab)tabs.append(tab)}
tv.splice(0,tv.length,...tabs.querySelectorAll('[data-result]'));
const share=()=>Math.min(Math.max(30,Number(preferences.ratio)||50),70)/100;
function sizes(){
 const width=Math.min(Math.max(238,Number(preferences.width)||292),Math.min(480,innerWidth*.4));
 const side=Math.min(Math.max(160,Number(preferences.rail)||182),310);
 const ratio=Math.min(Math.max(30,Number(preferences.ratio)||50),70);
 for(const [id,n] of [['wsInspectorGrip',width],['wsExplorerGrip',side],['wsSplitGrip',ratio]])by(id)?.setAttribute('aria-valuenow',Math.round(n));
 root.style.setProperty('--ws-width',width+'px');root.style.setProperty('--ws-rail',side+'px');
 root.style.setProperty('--ws-a',ratio+'fr');root.style.setProperty('--ws-b',(100-ratio)+'fr');root.style.setProperty('--ws-share',ratio/100);
}
function grip(parent,id,title,prop,measure){
 const g=node('div',id,parent);g.className='ws-grip';g.tabIndex=0;g.role='separator';g.setAttribute('aria-label',title);
 const [lo,hi]=prop==='width'?[238,480]:prop==='rail'?[160,310]:[30,70];
 g.setAttribute('aria-valuemin',lo);g.setAttribute('aria-valuemax',hi);
 function move(value){

  preferences[prop]=Math.max(lo,Math.min(hi,value));sizes();
  g.setAttribute('aria-valuenow',preferences[prop]);
 }
 g.setAttribute('aria-orientation','vertical');g.onpointerdown=e=>{g.setPointerCapture(e.pointerId);g.onpointermove=m=>move(Math.round(measure(m)))};
 g.onlostpointercapture=()=>{g.onpointermove=null;persist();resize()};
 g.onkeydown=e=>{
  if(['Home','End'].includes(e.key)){e.preventDefault();move(e.key==='Home'?lo:hi);persist();resize();return}
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();const sign=(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1)*(prop==='width'&&root.dataset.inspectorSide==='right'?-1:1);
  move((preferences[prop]||{width:292,rail:182,ratio:50}[prop])+sign*(prop==='ratio'?3:10));persist();resize();
 };
 g.ondblclick=()=>{delete preferences[prop];sizes();persist();resize()};
 return g;
}
grip(inspector,'wsInspectorGrip','Resize inspector','width',e=>{
 const r=main.getBoundingClientRect(),side=root.dataset.inspectorSide;
 if(side!=='middle')return side==='left'?e.clientX-r.left:r.right-e.clientX;
 // The left edge moves too, because both plots share what is left over.
 const a=share();return (e.clientX-r.left-6-(r.width-12)*a)/(1-a);
});
grip(explorer,'wsExplorerGrip','Resize explorer','rail',e=>e.clientX);
const splitter=grip(article,'wsSplitGrip','Resize plots','ratio',e=>{
 const r=article.getBoundingClientRect();return 100*(root.dataset.inspectorSide==='middle'?(e.clientX-r.x-3)/(r.width-12-inspector.offsetWidth):root.dataset.layout==='stack'?(e.clientY-r.y-(root.dataset.design?0:deck.offsetHeight))/(r.height-deck.offsetHeight):(e.clientX-r.x)/r.width)
});
function layout(value,activate=true){
 if(!Object.hasOwn(layoutButtons,value))value='split';
 if(activate){leaveFocus();tv.find(t=>t.dataset.result==='seismic').click()}
 root.dataset.layout=preset.value=preferences.layout=value;
 splitter.setAttribute('aria-orientation',value==='stack'?'horizontal':'vertical');
 for(const [id,b] of Object.entries(layoutButtons))b.setAttribute('aria-pressed',String(id===value));
 for(const [id,mode] of [['wsEarth','earth'],['wsSeismic','seismic']])by(id).setAttribute('aria-current',String(mode===value));
 if(narrow.matches&&activate){showRail(false);parameters(false)}
 article.scrollTop=0;placementSettings();persist();resize();
}
@@SEIS_INCLUDE:src/layout-profiles.js@@
@@SEIS_INCLUDE:src/panel-order.js@@
new MutationObserver(()=>{placementSettings();resize()}).observe(movable.seismic.el,{attributes:true,attributeFilter:['class']});
preset.onchange=()=>{
 const p=preset.value;preset.value=preferences.layout;
 if(p.startsWith('saved-'))applyNamed(Number(p.slice(6)));
 else if(p==='store'){preferences.custom=layoutState();persist();preset.value='custom'}
 else if(p==='custom'){restoreLayout(preferences.custom)}
 else if(p==='qc')by('openQuality').click();
 else if(p==='volume')by('openVolume').click();
 else if(p==='compare')window.studioComparison.open();
 else if(p==='rock'||p==='analysis')step(p==='rock'?7:6);
 else{layout(p);if(p==='seismic'&&document.body.dataset.modelingWorkflow!=='regional')step(9)}
 preset.querySelector('[value=custom]').disabled=!preferences.custom;
};
preset.querySelector('[value=custom]').disabled=!preferences.custom;
function workflow(){
 const regional=document.body.dataset.modelingWorkflow==='regional';
 for(const el of [tools,models])el.hidden=regional;
 for(const el of [run])el.hidden=regional;
 if(!regional)runbox.prepend(live);
 if(regional)reveal();
 selections();
}
new MutationObserver(workflow).observe(document.body,{attributes:true,attributeFilter:['data-modeling-workflow']});
const regionalSteps=by('regionalSteps');
if(regionalSteps){
 const groupEl=group('Regional model','wsRegion');models.before(groupEl);
 const links=Array.from(regionalSteps.querySelectorAll('button'),(el,i)=>{
  const link=button(groupEl,null,el.textContent,['cube','wave','layers','gear','qc'][i],()=>{reveal();el.click()},true);
  return {el,link};
 });
 function syncRegion(){
  for(const {el,link} of links)link.setAttribute('aria-current',String(el.getAttribute('aria-current')==='true'));
 }
 new MutationObserver(syncRegion).observe(regionalSteps,{subtree:true,attributes:true,attributeFilter:['aria-current']});
 syncRegion();
}
const mobileClose=e=>{if(narrow.matches&&article.contains(e.target)){showRail(false);parameters(false)}};
article.addEventListener('pointerdown',mobileClose);
narrow.addEventListener('change',refreshPanels);
function focusChanged(){
 if(root.dataset.focus)root.dataset.maximized=root.dataset.layout==='earth'?'earth':'seismic';
 else delete root.dataset.maximized;
 placementSettings();
 resize();
}
new MutationObserver(focusChanged).observe(root,{attributes:true,attributeFilter:['data-focus']});
const resultView=()=>studioResultViews.find(v=>v.visible());
function command(e){
 if(e.altKey||e.defaultPrevented||document.querySelector('dialog[open]')||e.key==='Escape'&&document.querySelector(':popover-open'))return;// an open menu closes first
 const editing=e.target.matches('input,textarea,select,[contenteditable=true]'), ctrl=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();
 const shortcuts=ctrl?{o:()=>by('workflowLoad').click(),s:()=>e.shiftKey?window.studioProjects.saveAs():by('wsSave').click(),
 enter:()=>{const b=run.hidden?by('regionalCreate'):run;if(!b.disabled)b.click()},
 ...(!editing?{z:()=>by(e.shiftKey?'wsRedo':'wsUndo').click(),y:()=>by('wsRedo').click()}:{})}:
 editing?{}:{f:()=>(resultView()||window.studioViews).fit(),l:()=>window.studioViews.link(),m:()=>(resultView()||window.studioViews).measure(),b:()=>window.studioViews.bookmark(),escape:leaveFocus};
 if(Object.hasOwn(shortcuts,k)){e.preventDefault();shortcuts[k]()}
}
document.addEventListener('keydown',command);
sizes();refreshPanels();workflow();layout(preferences.layout,false);report();
})();

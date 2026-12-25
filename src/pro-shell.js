// Ribbon frame around the existing controls. Every command runs the control that already exists.
(()=>{
'use strict';
const root=document.documentElement,by=id=>document.getElementById(id),one=s=>document.querySelector(s);
const make=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n};
const press=id=>()=>by(id).click(),shell=window.studioShell;
const page=i=>()=>{shell.step(i);show('settings')};
const named=(area,text)=>()=>[...document.querySelectorAll(area+' button')].find(b=>b.textContent.trim()===text)?.click();
const toggled=id=>()=>by(id).getAttribute('aria-pressed')==='true';
const regional=()=>document.body.dataset.modelingWorkflow==='regional';

/* Icons: small two-colour drawings on a 24-unit grid. K dark, B blue, G green, Y yellow, R red, W white. */
const ink={K:'var(--pro-ink,#4a4a4a)',B:'#2f7fc4',G:'#3f9b4f',Y:'#f0bd2d',R:'#cc3b2e',W:'#fff',S:'#b9c3cb'};
const art={
 open:'Y2 6h7l2 2h9v11H2z|K2 19l3-8h18l-3 8z',save:'B3 3h15l3 3v15H3z|W7 3h9v6H7zM6 13h12v8H6z',saveas:'B3 3h13l3 3v7H3z|W6 3h8v5H6z|G14 15h3v-3h3v3h3v3h-3v3h-3v-3h-3z',
 projects:'S3 4h18v16H3z|B3 4h18v4H3z|K6 11h12v1.500H6zM6 15h9v1.500H6z',library:'B4 4h4v16H4z|G9 4h4v16H9z|R14 5l4-1 4 15-4 1z',
 undo:'B9 4v4h4c10 0 9 12 3 13 4-5 2-8-3-8H9v4L2 10.500z',redo:'B15 4v4h-4C1 8 2 20 8 21c-4-5-2-8 3-8h4v4l7-6.500z',find:'K15 13.500l7 7-2 2-7-7z|B10 2a8 8 0 1 0 .01 0z|W10 4.500a5.500 5.500 0 1 0 .01 0z',
 run:'G3 3h18v18H3z|W9 7l8 5-8 5z',stop:'R4 4h16v16H4z',gear:'K10 2h4l.6 3 2.400 1.200L19.800 5l2 3.400-2.200 2v3.200l2.200 2-2 3.400-2.800-1.200L14.600 19l-.6 3h-4l-.6-3L7 17.800 4.200 19l-2-3.400 2.200-2v-3.200l-2.200-2 2-3.400L7 6.200 9.400 5z|W12 8.500a3.500 3.500 0 1 0 .01 0z',
 import:'S3 3h12v18H3z|G22 9.500h-7V6l-6 6 6 6v-3.500h7z',export:'S3 3h12v18H3z|B9 9.500h7V6l6 6-6 6v-3.500H9z',
 survey:'S2 2h20v20H2z|B4 4h7v7H4zM13 13h7v7h-7z|G13 4h7v7h-7zM4 13h7v7H4z',designer:'S2 5h20v14H2z|R5 8h2v2H5zM11 8h2v2h-2zM17 8h2v2h-2z|B5 14h2v2H5zM11 14h2v2h-2zM17 14h2v2h-2z',
 inspired:'Y2 5q5-4 10 0t10 0v5q-5 4-10 0T2 10z|G2 11q5-4 10 0t10 0v5q-5 4-10 0T2 16z|B2 17q5-4 10 0t10 0v5H2z',regional:'B12 2a10 10 0 1 0 .01 0z|G6 6l5-2 2 4-3 3-1 5-4-5zM15 11l5-1-1 6-4 2z',
 geology:'Y2 4h8v5H2zM12 7h10v5H12z|G2 9h8v5H2zM12 12h10v5H12z|B2 14h8v6H2zM12 17h10v5H12z|K10 2h2v20h-2z',fault:'Y2 5h7l2 5H2zM13 8h9v5h-7z|B2 12h10l2 5H2zM15.500 15H22v5h-5z|R9 2h2l7 20h-2z',body:'S2 4h20v16H2z|R12 7c5 0 7 2 7 5s-3 5-7 5-7-2-7-5 2-5 7-5z',
 vp:'B3 14h4v7H3z|G8 10h4v11H8z|Y13 6h4v15h-4z|R18 3h4v18h-4z',method:'K11 2h2v3h-2z|Y4 5h16v3H4z|B12 9l8 12h-3l-5-8-5 8H4z',wavelet:'S2 11.500h20v1H2z|B2 13c4 0 4 5 6 5s2-14 4-14 2 14 4 14 2-5 6-5v-2c-4 0-5 4-6 4S14 2 12 2 9 15 8 15s-2-4-6-4z',
 effects:'K4 3h2v18H4zM11 3h2v18h-2zM18 3h2v18h-2z|B2 7h6v4H2z|Y9 13h6v4H9z|G16 6h6v4h-6z',wave:'B12 10a2 2 0 1 0 .01 0z|K12 5a7 7 0 1 0 .01 0zm0 2a5 5 0 1 1-.01 0z|G12 1a11 11 0 1 0 .01 0zm0 1.500a9.500 9.500 0 1 1-.01 0z',lab:'K8 2h8v2h-1v5l6 11v2H3v-2L9 9V4H8z|G7.500 15h9l2.500 5H5z',
 flow:'B2 3h8v5H2zM14 10h8v5h-8zM2 17h8v5H2z|K5 8h2v9H5zM7 11.500h7v2H7z',fk:'S2 3h20v18H2z|B12 3l8 18H4z|W12 9l4 12H8z',taup:'S2 3h20v18H2z|R4 6l15 8-1 2L4 8z|B4 17L19 7l1 2L5 19z',curvelet:'S2 3h20v18H2z|B4 17q8-14 16-9l-1 2Q11 7 6 19z|G9 19q5-8 11-6l-1 2q-4-1-8 5z',fx:'S2 3h20v18H2z|B4 9h16v2H4z|G4 14h16v2H4z',mig:'S2 3h20v18H2z|R3 18Q12 2 21 18h-2.500Q12 7 5.500 18z|G10.500 16h3v3h-3z',
 pick:'S2 4h20v16H2z|R3 13q5-7 9-3t9-3v2.500q-5 6-9 2T3 16z',rock:'Y3 12l5-8h8l5 8-5 8H8z|K7 10h3v3H7zM13 7h3v3h-3zM12 14h3v3h-3z',prestack:'S2 2h20v20H2z|B4 5q12 0 16 6v2Q16 7 4 7z|R4 11q12 0 16 8v2Q15 13 4 13z',notes:'S4 2h16v20H4z|B7 6h10v2H7zM7 10h10v2H7z|G7 14h7v2H7z',
 compare:'B2 3h9v18H2z|Y13 3h9v18h-9z',link:'K3 9h9v2H5v5h7v2H3zM12 9h9v9h-9v-2h7v-5h-7z|B8 12.500h8v2H8z',camera:'K2 7h5l2-3h6l2 3h5v13H2z|W12 9a4.500 4.500 0 1 0 .01 0z|B12 11a2.500 2.500 0 1 0 .01 0z',trace:'S2 2h20v20H2z|B11 3q6 3 0 5t0 5 0 5l0 3h2v-2q-6-3 0-6t0-5 0-5z',quality:'S2 2h20v20H2z|G5 13h3v6H5z|Y10 9h3v10h-3z|B15 5h3v14h-3z',summary:'S2 3h20v18H2z|B2 3h20v5H2z|K10 8h1.500v13H10zM2 13.500h20V15H2z',
 split:'S2 3h20v18H2z|B3 4h8.500v16H3z|Y12.500 4H21v16h-8.500z',stack:'S2 3h20v18H2z|B3 4h18v7.500H3z|Y3 12.500h18V20H3z',seismic:'S2 3h20v18H2z|R3 7q9-5 18 0v3q-9-5-18 0z|B3 14q9-5 18 0v3q-9-5-18 0z',earth:'Y2 3h20v6H2z|G2 9h20v6H2z|B2 15h20v6H2z',cube:'B12 2l9 5-9 5-9-5z|G3 8.500l8 4.500v9l-8-4.500z|Y21 8.500L13 13v9l8-4.500z',
 display:'B2 3h20v14H2z|W4 5h16v10H4z|R5 6h3v8H5z|G10 6h3v8h-3z|Y15 6h3v8h-3z|K8 19h8v2H8z',wiggle:'S2 2h20v20H2z|K6 2q5 3 0 6t0 7 0 7h1.500q-5-4 0-7t0-7 0-6zM14 2q5 3 0 6t0 7 0 7h1.500q-5-4 0-7t0-7 0-6z',fit:'B3 3h7v3H6v4H3zM14 3h7v7h-3V6h-4zM3 14h3v4h4v3H3zM18 14h3v7h-7v-3h4z|S8 8h8v8H8z',pane:'S2 3h20v18H2z|B3 4h6v16H3z',paneR:'S2 3h20v18H2z|B15 4h6v16h-6z',theme:'K12 2a10 10 0 1 0 .01 0z|Y12 4a8 8 0 0 1 0 16z',log:'K12 2a10 10 0 1 0 .01 0z|W12 4a8 8 0 1 0 .01 0z|K11 6h2v6l4 3-1 1.500-5-3.500z',help:'B12 2a10 10 0 1 0 .01 0z|W8 9q0-4 4-4t4 3.500q0 2.500-3 4V14h-2v-3q3-1 3-2.500T12 7t-2 2zM11 16h2v2.500h-2z',about:'B12 2a10 10 0 1 0 .01 0z|W11 6h2v2.500h-2zM11 10.500h2V18h-2z',
 cut:'Y2 4h20v7H2z|B2 13h20v7H2z|R2 11.250h20v1.500H2z',remove:'S3 5h18v14H3z|R7 7l10 10-1.500 1.500L5.500 8.500zM17 7L7 17l1.500 1.500L18.500 8.500z',up:'B12 4l8 9h-5v7H9v-7H4z',down:'B12 20l8-9h-5V4H9v7H4z',
 cursor:'K6 2l12 11h-6l3 7-2.500 1-3-7L6 18z',ruler:'Y2 16L16 2l6 6L8 22z|K7 11l3 3-1 1-3-3zM11 7l3 3-1 1-3-3z',zoomin:'K15 13.500l7 7-2 2-7-7z|B10 2a8 8 0 1 0 .01 0z|W10 4a6 6 0 1 0 .01 0z|K9 7h2v2h2v2h-2v2H9v-2H7V9h2z',zoomout:'K15 13.500l7 7-2 2-7-7z|B10 2a8 8 0 1 0 .01 0z|W10 4a6 6 0 1 0 .01 0z|K7 9h6v2H7z',
};
const icon=name=>'<svg data-pro viewBox="0 0 24 24" aria-hidden="true">'+art[name].split('|').map(s=>'<path fill="'+ink[s[0]]+'" d="M'+s.slice(1)+'"/>').join('')+'</svg>';

/* Ribbon: tab, groups, then [label, icon, command, state, small]. State makes a toggle. */
const redraw=()=>window.dispatchEvent(new Event('resize'));
const fit=()=>window.studioViews.fit();
const prop=key=>()=>one('[data-property='+key+']').getAttribute('aria-pressed')==='true';
const showProp=key=>()=>one('[data-property='+key+']').click();
const view=key=>[()=>shell.layout(key),()=>root.dataset.layout===key];
const lab=op=>()=>window.openTransformLab(op);
const s=true,pane=side=>()=>{root.classList.toggle('pro-no-'+side);redraw()},shown=side=>()=>!root.classList.contains('pro-no-'+side);
const section=(i,id)=>()=>{page(i)();const d=by(id)?.closest('details');if(d){d.open=true;d.scrollIntoView({block:'start'})}};
const ribbon={
 Home:{Project:[['Open','open',press('workflowLoad')],['Save','save',press('wsSave')],['Save as…','saveas',()=>window.studioProjects.saveAs(),,s],['Projects…','projects',press('wsModelName'),,s],['Dataset library…','library',named('#wsResults','Dataset library'),,s]],
  Edit:[['Undo','undo',press('wsUndo'),,s],['Redo','redo',press('wsRedo'),,s],['Find a tool…','find',press('bFind'),,s]],
  Transfer:[['Import grid','import',page(1)],['Export data','export',page(4)]],
  Model:[['Earth model','earth',page(1)],['Geology builder','geology',press('geologyOpen')],['Method, wavelet','wavelet',page(2)],['Effects, noise','effects',page(3)]],
  Synthetic:[['Generate','run',press('run')],['Live update','flow',press('liveUpdate'),()=>by('liveUpdate').checked,s],['Stop','stop',press('studioCancelModel'),,s]],
  Window:[['3D volume','cube',press('openVolume')],['Compare runs…','compare',press('wsCompare'),,s],['Linked sections…','link',named('#wsResults','Linked sections'),,s],['Trace QC…','trace',press('traceQC'),,s]],
  Options:[['Preferences','gear',press('wsPreferences')],['Help','help',press('studioHelpTab')]]},
 Survey:{Geometry:[['Survey geometry','survey',page(0)],['Survey designer','designer',press('planOpen')]],
  Workflow:[['Inspired models','inspired',press('chooseInspired'),()=>!regional()],['Regional model','regional',press('chooseRegional'),regional]],'Regional steps':[]},
 'Earth Modelling':{Model:[['Earth model','earth',page(1)],['Import grid','import',page(1)]],Structure:[['Geology builder','geology',press('geologyOpen')],['Geological features','inspired',section(3,'geoMode')],['Faults, texture','fault',section(3,'labFaultList')],['Bodies','body',section(3,'rdBody')]],
  'Show property':[['Vp','vp',showProp('velocity'),prop('velocity')],['Vs','vp',showProp('shear'),prop('shear'),s],['Density','vp',showProp('density'),prop('density'),s],['Impedance','vp',showProp('impedance'),prop('impedance'),s]]},
 'Seismic Modelling':{Method:[['Method','method',page(2)],['Method setup…','gear',press('methodSetupOpen'),,s],['Ray paths','mig',press('rayVisible'),()=>by('rayVisible').checked,s]],Source:[['Wavelet setup','wavelet',press('waveSetupOpen')]],
  'Effects and noise':[['Effects','effects',page(3)],['Ghosts','wave',section(3,'ghost'),,s],['Multiples','flow',section(3,'multiples'),,s],['Noise','trace',section(3,'noise'),,s]],Advanced:[['Wave equation','wave',press('wsWave')],['Scientific labs','lab',press('wsScience')]],Synthetic:[['Generate','run',press('run')]]},
 Processing:{Workflow:[['Processing workflow','flow',page(6)],['Transform lab','display',lab()],['Effects, corrections','effects',press('openFxLab')]],
  Transforms:[['F-K filter','fk',lab('tpFk')],['Tau-P filter','taup',lab('tpTaup')],['Curvelet denoise','curvelet',lab('tpCurvelet')],['F-X prediction','fx',lab('tpFx'),,s],['Cadzow','fx',lab('tpCadzow'),,s],['Reconstruction','trace',lab('tpPocs'),,s]],
  Imaging:[['Phase-shift migration','mig',lab('tpPhase')],['Stolt migration','mig',lab('tpStolt'),,s],['Multiple prediction','flow',lab('tpSrme'),,s],['Structure filter','pick',lab('tpStructure'),,s]]},
 Interpretation:{Interpret:[['Interpretation','pick',page(9)],['Rock physics','rock',page(7)],['Prestack, AVO','prestack',page(13)],['Project lab','notes',page(11)]],
  Compare:[['Compare runs','compare',press('wsCompare')],['Linked sections','link',named('#wsResults','Linked sections'),,s],['Capture baseline','camera',press('wsBaseline'),,s]],'Quality control':[['Trace QC','trace',press('traceQC')],['Image quality','quality',press('openQuality')],['Model summary','summary',press('wsSummary')]]},
 View:{Windows:[['Side by side','split',...view('split')],['Stacked','stack',...view('stack')],['Seismic only','seismic',...view('seismic'),s],['Earth only','earth',...view('earth'),s],['3D volume','cube',press('openVolume'),,s]],
  Display:[['Display settings','display',()=>show('display')],['Wiggle traces','wiggle',press('toggleWiggle'),toggled('toggleWiggle'),s],['Link cursors','link',press('wsLink'),toggled('wsLink'),s],['Fit views','fit',fit,,s]],
  Panes:[['Explorer','pane',pane('left'),shown('left')],['Settings','paneR',pane('right'),shown('right')]],Interface:[['Dark colours','theme',()=>{root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';redraw()},()=>root.dataset.theme==='dark'],['Activity log…','log',press('wsActivity'),,s],['Preferences…','gear',press('wsPreferences'),,s],['About…','about',press('wsAbout'),,s]]},
 Layer:{Selection:[['Previous layer','up',()=>pick(Math.max(0,selected-1))],['Next layer','down',()=>pick(Math.min(list.children.length-1,selected+1))]],Edit:[['Split layer','cut',press('proSplit')],['Delete layer','remove',press('proDelete')]],'Selected layer':[['Clear selection','cursor',()=>pick(-1)]]},
};
const head=make('div',{id:'proTop'}),title=make('div',{className:'pro-title'}),tabRow=make('div',{className:'pro-ribbon-tabs'}),body=make('div',{className:'pro-ribbon'});
const quick=make('div',{className:'pro-quick'});for(const [label,ic,id] of [['Save','save','wsSave'],['Undo','undo','wsUndo'],['Redo','redo','wsRedo']]){const b=make('button',{type:'button',title:label,innerHTML:icon(ic),onclick:press(id)});b.setAttribute('aria-label',label);quick.append(b);if(id!=='wsSave'){const sync=()=>{b.disabled=by(id).disabled};new MutationObserver(sync).observe(by(id),{attributes:true});sync()}}
const caption=make('span',{textContent:'SeisModel Studio'});
title.append(quick,make('span',{className:'pro-caption'},by('wsName'),caption),one('.b-search'));
tabRow.setAttribute('role','tablist');tabRow.setAttribute('aria-label','Ribbon');head.append(title,tabRow,body);one('.topbar').before(head);
for(const n of by('bFind').childNodes)if(n.nodeType===3&&n.textContent.trim())n.textContent='Find a tool';
const toggles=[],ribbonTabs={};
function command([label,ic,run,on,small]){
 const b=make('button',{type:'button',className:small?'small':'large',innerHTML:icon(ic),title:label},make('span',{textContent:label.replace(/…$/,small?'…':'')}));
 b.onclick=()=>{run();setTimeout(states)};if(on)toggles.push([b,on]);return b;
}
function group(name,items){
 const box=make('div',{className:'pro-items'});let column=null;
 for(const item of items){const b=command(item);if(!item[4]){box.append(b);column=null;continue}if(!column||column.children.length===3){column=make('div',{className:'pro-column'});box.append(column)}column.append(b)}
 const g=make('div',{className:'pro-group'},box,make('span',{textContent:name}));g.setAttribute('role','group');g.setAttribute('aria-label',name);return g;
}
for(const [name,groups] of Object.entries(ribbon)){
 const b=make('button',{type:'button',textContent:name}),p=make('div',{className:'pro-panel'},...Object.entries(groups).map(([g,items])=>group(g,items)));
 b.setAttribute('role','tab');p.setAttribute('role','tabpanel');p.setAttribute('aria-label',name);b.onclick=()=>ribbonTab(name);tabRow.append(b);body.append(p);ribbonTabs[name]=[b,p];
}
ribbonTabs.Layer[0].className='pro-context';
const regionBox=ribbonTabs.Survey[1].lastChild;
function ribbonTab(name){for(const [k,[b,p]] of Object.entries(ribbonTabs)){b.setAttribute('aria-selected',String(k===name));b.tabIndex=k===name?0:-1;p.hidden=k!==name}states()}
tabRow.onkeydown=e=>{const all=[...tabRow.children].filter(b=>!b.hidden),i=all.indexOf(document.activeElement),k={ArrowRight:(i+1)%all.length,ArrowLeft:(i-1+all.length)%all.length,Home:0,End:all.length-1}[e.key];if(k===undefined)return;e.preventDefault();all[k].click();all[k].focus()};
function states(){
 for(const [b,on] of toggles)b.setAttribute('aria-pressed',String(!!on()));
 regionBox.hidden=!regional();
 if(regional())regionBox.firstChild.replaceChildren(...[...document.querySelectorAll('#regionalSteps button')].map(r=>{const b=command([r.textContent.trim(),'regional',()=>{show('settings');r.click()}]);b.setAttribute('aria-pressed',String(r.getAttribute('aria-current')==='true'));return b}));
 docs();
}

/* Window tabs and the toolbar of the active window */
const deck=by('wsDeck'),docRow=make('div',{className:'pro-docs'}),toolbar=make('div',{id:'proTools'}),results=one('.studio-result-tabs');
const windows=[['Section window','split'],['Stacked window','stack'],['Seismic window','seismic'],['Earth window','earth']].map(([label,key])=>{const b=make('button',{type:'button',textContent:label,onclick:()=>{shell.layout(key);states()}});docRow.append(b);return [b,key]});
docRow.append(results);deck.prepend(docRow,toolbar);toolbar.setAttribute('role','toolbar');toolbar.setAttribute('aria-label','Window tools');
function docs(){const main=results.querySelector('[data-result=seismic]').getAttribute('aria-selected')==='true';for(const [b,key] of windows)b.setAttribute('aria-pressed',String(main&&root.dataset.layout===key))}
new MutationObserver(docs).observe(results,{subtree:true,attributes:true,attributeFilter:['aria-selected']});
new MutationObserver(states).observe(root,{attributes:true,attributeFilter:['data-layout','data-theme']});
let tool='select';
const tools={select:['Select layer (V)','cursor'],measure:['Measure (M)','ruler'],body:['Place body','body']};
function choose(name){
 if(tool==='measure'&&name!=='measure'&&by('wsMeasure').getAttribute('aria-pressed')==='true')window.studioViews.measure();
 if(name==='measure'&&by('wsMeasure').getAttribute('aria-pressed')!=='true')window.studioViews.measure();
 if(name==='body'){page(3)();by('rdPick').closest('details').open=true;by('rdPick').click()}
 tool=root.dataset.tool=name;for(const b of toolbar.querySelectorAll('[data-tool]'))b.setAttribute('aria-pressed',String(b.dataset.tool===name));
}
const add=(label,ic,run,name)=>{const b=make('button',{type:'button',title:label,innerHTML:icon(ic),onclick:run});b.setAttribute('aria-label',label);if(name)b.dataset.tool=name;toolbar.append(b);return b},rule=()=>toolbar.append(make('hr'));
for(const [name,[label,ic]] of Object.entries(tools))add(label,ic,()=>choose(name),name);rule();
const scale=z=>()=>{by(z>1?'zoomIn':'zoomOut').click();by(z>1?'vpPlus':'vpMinus').click()};
add('Zoom in','zoomin',scale(2));add('Zoom out','zoomout',scale(.5));add('Fit views (F)','fit',fit);rule();
const state=(b,id)=>{const sync=()=>b.setAttribute('aria-pressed',by(id).getAttribute('aria-pressed')||'false');new MutationObserver(()=>{sync();states()}).observe(by(id),{attributes:true});sync()};
state(add('Wiggle traces','wiggle',press('toggleWiggle')),'toggleWiggle');state(add('Link cursors (L)','link',press('wsLink')),'wsLink');add('Inspect trace','trace',press('traceQC'));add('Display settings','display',()=>show('display'));rule();
toolbar.append(by('displayPosition'),by('wsExecution'));
// Show the slider that moves the current section.
for(const [id,key] of [['ix','C'],['iy','I'],['slice','T']])by(id).closest('.slice-dragger').dataset.for=key;

/* Coloured header above each section */
const seismicTitle=make('strong'),earthTitle=make('strong');
one('.seismic-section').prepend(make('div',{className:'pro-head'},seismicTitle),make('div',{className:'pro-sub'},one('.plot-actions'),by('sectionScale')));
one('.model-section').prepend(make('div',{className:'pro-head earth'},earthTitle),make('div',{className:'pro-sub'},one('.property-tabs')));
document.addEventListener('studio-draw',()=>{
 if(!D)return;const c=D.c,m=val('display');toolbar.dataset.section=m[0];
 seismicTitle.textContent='Synthetic seismic ['+(m==='Inline section'?'inline '+(c.il+num('iy')*c.step):m==='Crossline section'?'crossline '+(c.xl+num('ix')*c.step):'slice')+', '+c.domain.toLowerCase()+']';
 earthTitle.textContent=c.importGrid?c.importGrid.name||'Imported grid':c.structure+(c.overridePreset?' [edited]':'');
});

/* Settings pane on the right */
const aside=one('#workspace>aside'),settings=make('div',{className:'pro-pane-head'},make('strong'));
const closer=make('button',{type:'button',textContent:'×',title:'Close settings',onclick:pane('right')});closer.setAttribute('aria-label','Close settings');settings.append(closer);
const edit=make('form',{id:'proEdit',innerHTML:'<strong></strong><label>Top, m<input type="number" step="any" data-k="0"></label><label>Vp, m/s<input type="number" step="any" data-k="1"></label><label>Density, g/cm³<input type="number" step="any" data-k="2"></label><label>Vs, m/s<input type="number" step="any" data-k="3"></label><footer><button type="button" id="proSplit">Split layer</button><button type="button" id="proDelete">Delete</button></footer>'}),note=make('p');note.setAttribute('role','status');edit.append(note);
const display=make('div',{id:'proDisplay'},by('advancedDisplay'),by('propertyDisplay'));
aside.prepend(settings,edit);by('parameterScroll').after(display);by('advancedDisplay').open=true;by('propertyDisplay').open=true;
function show(which){root.dataset.proPage=which;if(root.classList.contains('pro-no-right'))pane('right')();shell.parameters(true);mark()}
function mark(){const p=one('.step-button[aria-selected=true]');settings.firstChild.textContent='Settings for ‘'+(root.dataset.proPage==='display'?'Display':regional()?'Regional model':(p?.textContent||'Model').replace(/\?.*$/s,'').trim())+'’'}
for(const b of document.querySelectorAll('.step-button'))b.addEventListener('click',()=>{root.dataset.proPage='settings';setTimeout(mark)});

/* Explorer tree */
const explorer=make('div',{id:'proExplorer'}),tree=make('div',{id:'proTree',tabIndex:0});tree.setAttribute('role','tree');tree.setAttribute('aria-label','Project explorer');
explorer.append(make('div',{className:'pro-pane-head'},make('strong',{textContent:'Explorer'})),tree);by('wsStage').prepend(explorer);
const grip=make('div',{className:'pro-grip'});explorer.append(grip);
grip.onpointerdown=e=>{grip.setPointerCapture(e.pointerId);grip.onpointermove=m=>{explorer.style.width=Math.max(170,Math.min(420,m.clientX))+'px'}};grip.onlostpointercapture=()=>{grip.onpointermove=null;redraw()};
const closed=new Set(),list=make('div',{id:'proLayers'});list.setAttribute('role','group');
const flag=id=>({on:()=>by(id).checked,set:()=>by(id).click()});
function branch(){
 const c=D?.c,named2=(a,n)=>a?.length?a.map((b,i)=>({name:b.name||b.label||n+' '+(i+1),run:section(3,n==='Fault'?'labFaultList':'rdBody'),icon:n==='Fault'?'fault':'body'})):[];
 const events=(()=>{try{return JSON.parse(by('geoHistory').value||'[]')}catch{return []}})();
 return [{name:'Survey',icon:'survey',run:page(0),info:c?c.nx+' × '+c.ny:''},
  {name:'Earth model',icon:'earth',run:page(1),kids:[{name:'Layers',icon:'inspired',run:page(1),info:c&&!why(c)?'Vp, m/s':'',list:true},
   {name:'Geological events',icon:'geology',run:press('geologyOpen'),info:String((Array.isArray(events)?events:events.events||[]).length||'')},
   {name:'Faults',icon:'fault',run:section(3,'labFaultList'),kids:named2(c?.customFaults,'Fault')},{name:'Bodies',icon:'body',run:section(3,'rdBody'),kids:named2(c?.customBodies,'Body')}]},
  {name:'Seismic modelling',icon:'method',run:page(2),kids:[{name:'Wavelet',icon:'wavelet',run:press('waveSetupOpen'),info:c?.freq?c.freq+' Hz':''},{name:'Effects and noise',icon:'effects',run:page(3)}]},
  {name:'Seismic',icon:'seismic',run:()=>show('display'),kids:[{name:'Wiggle traces',check:{on:toggled('toggleWiggle'),set:press('toggleWiggle')}},{name:'Velocity overlay',check:flag('seisVpOverlay')},{name:'Ray paths',check:flag('rayVisible')},{name:'Reference grid',check:flag('surveyGrid')}]},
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
  row.append(make('span',{textContent:n.name}));if(n.info)row.append(make('em',{textContent:n.info}));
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
 selected=k;ribbonTabs.Layer[0].hidden=k<0;if(k<0&&!ribbonTabs.Layer[1].hidden)ribbonTab('Home');[...list.children].forEach((r,i)=>r.setAttribute('aria-selected',String(i===k)));
 if(scroll)list.children[k]?.scrollIntoView({block:'nearest'});
 const c=D?.c,reason=why(c),row=!reason&&c.layers[k];
 for(const f of fields){f.disabled=!row;f.value=row?Number(Number(row[f.dataset.k]??row[1]/1.8).toFixed(f.dataset.k==='2'?3:1)):''}
 by('proSplit').disabled=by('proDelete').disabled=!row;
 edit.firstChild.textContent=row?'Settings for ‘Layer '+(k+1)+'’':'';edit.hidden=!row&&!reason;edit.classList.toggle('blocked',!row);note.textContent=reason;note.hidden=!reason;outline();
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
 if(e.key==='v')choose('select');else if(e.key==='p'){const hide=!root.classList.contains('pro-no-left');for(const side of ['left','right'])root.classList.toggle('pro-no-'+side,hide);redraw();states()}
});
new MutationObserver(()=>{const on=by('wsMeasure').getAttribute('aria-pressed')==='true';if(on&&tool!=='measure')choose('measure');else if(!on&&tool==='measure')choose('select')}).observe(by('wsMeasure'),{attributes:true,attributeFilter:['aria-pressed']});
root.dataset.theme='light';root.dataset.proPage='settings';ribbonTab('Home');choose('select');fill();grow();mark();states();redraw();
for(const id of ['liveUpdate','rayVisible','seisVpOverlay','surveyGrid'])by(id).addEventListener('change',()=>{states();grow()});
new MutationObserver(()=>{states();setTimeout(mark)}).observe(document.body,{attributes:true,attributeFilter:['data-modeling-workflow']});
})();

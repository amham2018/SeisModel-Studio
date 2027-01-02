/* Menu bar: one menu for each stage of the work. */
head.append(title,body);one('.topbar').before(head);for(const n of by('bFind').childNodes)if(n.nodeType===3&&n.textContent.trim())n.textContent='Find a tool';
const toggles=[],menuPop=make('div',{id:'dkMenu'});menuPop.setAttribute('popover','auto');menuPop.setAttribute('role','menu');document.body.append(menuPop);
tabRow.setAttribute('role','menubar');tabRow.setAttribute('aria-label','Functions');let menuOf=null;
const stageOfMenu={Earth:'earth',Survey:'survey',Waves:'waves',Noise:'noise',Image:'image',Results:'output'};
function runCommand(f){f();setTimeout(()=>{studioWindows.opened(f);states()})}
function menuEntry([label,ic,f,on]){
 const b=make('button',{type:'button',innerHTML:icon(ic),tabIndex:-1,onclick:()=>{const k=stageOfMenu[menuOf?.textContent];menuPop.hidePopover();if(k&&k!==stageOn)stage(k);runCommand(f)}},make('span',{textContent:label}));
 b.setAttribute('role',on?'menuitemcheckbox':'menuitem');if(on)b.setAttribute('aria-checked',String(!!on()));return b;
}
function regionEntries(){return regional()?['Region',...[...document.querySelectorAll('#regionalSteps button')].map(r=>[r.textContent.trim(),'regional',()=>{show('settings');r.click()},()=>r.getAttribute('aria-current')==='true'])]:[]}
function openTop(b,focus){
 const list=menus[b.textContent].concat(b.textContent==='Survey'?regionEntries():[]);menuPop.setAttribute('aria-label',b.textContent);const cols=[];for(const a of list)Array.isArray(a)?cols.at(-1).push(menuEntry(a)):cols.push([make('h4',{textContent:a})]);
 menuPop.replaceChildren(...cols.map(c=>make('div',{},...c)));if(!menuPop.matches(':popover-open'))menuPop.showPopover();menuOf=b;for(const x of tabRow.children)x.setAttribute('aria-expanded',String(x===b));
 const r=b.getBoundingClientRect();studioWindows.place(menuPop,{left:Math.max(4,Math.min(innerWidth-menuPop.offsetWidth-6,r.left))+'px',top:r.bottom+'px'});if(focus)menuPop.querySelector('button')?.focus();
}
menuPop.addEventListener('toggle',e=>{if(e.newState==='closed'){menuOf=null;for(const x of tabRow.children)x.setAttribute('aria-expanded','false')}});
for(const name of Object.keys(menus)){
 const b=make('button',{type:'button',textContent:name});b.setAttribute('role','menuitem');b.setAttribute('aria-haspopup','menu');b.setAttribute('aria-expanded','false');let was=false;
 b.onpointerdown=()=>{was=menuOf===b};b.onclick=e=>{if(was){was=false;if(menuPop.matches(':popover-open'))menuPop.hidePopover();return}openTop(b,!e.detail)};b.onpointerenter=()=>{if(menuOf&&menuOf!==b)openTop(b)};b.tabIndex=name==='File'?0:-1;tabRow.append(b);
}
const menuStep=(e,from)=>{const all=[...tabRow.children],i=all.indexOf(from),n=all[(i+(e.key==='ArrowRight'?1:all.length-1))%all.length];e.preventDefault();return n};
tabRow.onkeydown=e=>{const b=e.target;if(['ArrowRight','ArrowLeft'].includes(e.key)){const n=menuStep(e,b);n.focus();if(menuOf)openTop(n)}else if(e.key==='ArrowDown'){e.preventDefault();openTop(b,true)}};
menuPop.addEventListener('keydown',e=>{const all=[...menuPop.querySelectorAll('button')],i=all.indexOf(e.target);if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();all[(i+(e.key==='ArrowDown'?1:all.length-1))%all.length]?.focus()}else if(['ArrowRight','ArrowLeft'].includes(e.key)&&menuOf)openTop(menuStep(e,menuOf),true);else if(e.key!=='Escape')return;e.stopPropagation()});
function states(){regionRun.hidden=!regional();for(const [b,on] of toggles)b.setAttribute('aria-pressed',String(!!on()));stepsNow()}

/* The six stages. Each one says what is set, and whether it waits for an update. */
const picked=id=>by(id)?.selectedOptions?.[0]?.text||'',many=(n,one,more=one+'s')=>n.toLocaleString('en')+' '+(n===1?one:more);
const noisesOn=()=>noiseKinds.filter(([id])=>Number(by(id).value)>0);
const shotIds=['wave','waves3','field','prestack','reservoir'];
const stages={
 earth:{name:'Earth',run:page(1),say:()=>{const c=D?.c;return c?c.importGrid?c.importGrid.name||'Imported grid':c.regional?'Regional model':c.structure:'No model'},
  // A detailed earth or a grid has no layers, events or faults of its own to list.
  get parts(){return D?.c.importGrid?[['Model','earth',page(1)],...(earthModels.parse(D.c.importGrid.benchmarkId)?[['Geology','geology',()=>studioEarthLibrary.open()]]:[]),['Draw','pick',()=>studioEarthEdit.open()],['Anisotropy','ellipse',part(1,'anisoPanel','Anisotropy')],['Rock','rock',page(7)]]:regional()?[['Model','regional',page(1)],['Map','regional',()=>by('regionalExpand').click()],['Features','shapes',part(3,'geoMode','Features')],['Faults','fault',part(3,'labFaultList','Faults and texture')],['Bodies','body',part(3,'rdBody','Bodies')],['Anisotropy','ellipse',part(1,'anisoPanel','Anisotropy')],['Rock','rock',page(7)]]:[['Draw','pick',()=>studioEarthEdit.open()],['Layers','earth',page(1)],['History','geology',press('geologyOpen')],['Features','shapes',part(3,'geoMode','Features')],['Faults','fault',part(3,'labFaultList','Faults and texture')],['Bodies','body',part(3,'rdBody','Bodies')],['Anisotropy','ellipse',part(1,'anisoPanel','Anisotropy')],['Rock','rock',page(7)]]}},
 survey:{name:'Survey',run:page(0),say:()=>D?many(D.c.nx*D.c.ny,'trace')+', '+Number(D.c.dx.toPrecision(4))+' m':'',parts:[['Geometry','survey',page(0)],['Designer','designer',designer],['Field survey','vessel',()=>studioFieldSurvey.open()]]},
 waves:{name:'Waves',run:page(2),say:()=>{const r=window.studioResults?.list.filter(r=>shotIds.includes(r.id))||[],old=r.some(q=>q.state==='old');return old?'Shots are older':r.length?r[0].name:picked('modelMethod').split(/[,(:]/)[0]+(D?.c.freq?', '+D.c.freq+' Hz':'')},
  parts:[['Method','method',page(2)],['Wavelet','wavelet',()=>openTool(2,null,'Wavelet')],['Shots','seismic',()=>studioWaves.open()],fx('Ghosts','mirror'),fx('Secondary events','multiple','Multiples'),fx('Attenuation','decay')]},
 noise:{name:'Noise',run:()=>openTool(3,effect('Noise'),'Noise','trace'),say:()=>{const a=noisesOn();return a.length?a.length<3?a.map(q=>q[1]).join(', '):a.length+' kinds':'None'},parts:[['Kind of data','label',()=>studioDataKinds.open()],['Like my data','alike',()=>studioLike.open()],['In the shots','trace',()=>studioNoiseLab.open()],fx('Noise','speckle'),fx('Trace defects','broken','Traces'),fx('Amplitude','updown'),fx('Spatial effects','heatmap','Spatial'),fx('Imaging artifacts','smiles','Artifacts')]},
 image:{name:'Image',run:page(6),say:()=>window.studioLabSources?.runs().some(r=>r.id==='processed')?'Processed':'As modelled',parts:[['Shots to image','mig',()=>studioPrestackLine.open()],['Workflow','flow',page(6)],['Transforms','display',lab()],['Corrections','wand',press('openFxLab')]]},
 output:{name:'Output',run:page(4),say:()=>{const n=window.studioResults?.list.length||0;return n?many(n,'result'):'Seismic of the model'},parts:[['Files','export',page(4)],['Earth to image','toimage',()=>studioEarthRun.open()],['Figure','camera',()=>studioFigure.open()],['Output set','sheets',()=>studioOutputs.open()],['Training data','cap',()=>studioTrainingSet.open()],['Checks','check',page(5)]]}
};
const stageKeys=Object.keys(stages),stageOfPage=[1,0,2,3,5,5,4,0,2,5,5,5,2,2,0,0,2].map(i=>stageKeys[i]),stageButtons={},subNav=make('div',{id:'dkParts'});let stageOn='earth',changed=-1,partOn='';
subNav.setAttribute('role','group');subNav.setAttribute('aria-label','Parts of this stage');
const stepRow=make('div',{className:'dk-row'});stepRow.setAttribute('role','group');stepRow.setAttribute('aria-label','Stages from the earth to the output');
stageKeys.forEach((k,i)=>{const b=make('button',{type:'button',onclick:()=>goTo(k)()},make('b',{textContent:(i+1)+'  '+stages[k].name}),make('span'));b.dataset.stage=k;stageButtons[k]=b;stepRow.append(b)});
const stepNote=make('p');stepNote.setAttribute('role','status');body.append(stepRow,by('wsExecution'),stepNote);
// A regional model is made by its own button. The one beside the stages presses it.
const regionRun=make('button',{type:'button',id:'dkRegion',textContent:'Generate',onclick:()=>by('regionalCreate').click()});by('run').after(regionRun);new MutationObserver(()=>{regionRun.disabled=by('regionalCreate').disabled}).observe(by('regionalCreate'),{attributes:true,attributeFilter:['disabled']});
const goTo=k=>()=>{stage(k,stages[k].parts[0][0]);runCommand(stages[k].run)};
function stage(k,name=''){stageOn=k;partOn=name;const parts=stages[k].parts,room=parts.length>5?4:5,shown=parts.slice(0,room),chosen=parts.find(a=>a[0]===name);if(chosen&&!shown.includes(chosen))shown[room-1]=chosen;subNav.replaceChildren(...shown.map(([label,,f])=>{const b=make('button',{type:'button',textContent:label,onclick:()=>{partOn=label;stage(k,label);runCommand(f)}});b.setAttribute('aria-pressed',String(label===partOn));return b}));
 if(parts.length>room){const rest=parts.filter(a=>!shown.includes(a)),more=make('select',{title:'More parts of this stage',onchange:()=>{const a=rest[more.value];if(a){stage(k,a[0]);runCommand(a[2])}}},new Option('More','',true,true),...rest.map((a,i)=>new Option(a[0],i)));more.setAttribute('aria-label','More parts of this stage');subNav.append(more)}
 ;for(const [q,b] of Object.entries(stageButtons))b.setAttribute('aria-current',String(q===k))}
function stepsNow(){
 if(!window.studioResults)return;const waiting=changed>=0,old=window.studioResults.list.some(r=>shotIds.includes(r.id)&&r.state==='old');
 stageKeys.forEach((k,i)=>{const b=stageButtons[k];let t='';try{t=stages[k].say()}catch{}b.lastChild.textContent=waiting&&i===changed?'Changed':t;b.title=t;b.dataset.state=waiting&&i>=changed||k==='waves'&&old?'wait':D?'done':''});
 const n=stageKeys.length-changed;stepNote.textContent=waiting?busy?'Updating…':by('liveUpdate').checked?'':'Press Generate to update '+many(n,'stage')+'.':'';
}
// The first stage that a changed setting belongs to.
document.addEventListener('change',e=>{
 const n=e.target;if(!n.id||n.closest('#proTop,#proTools,.pro-strip,#mainResult,.pro-preview,[data-run]'))return;const pageOf=n.closest('.workflow-page'),box=n.closest('dialog');let k=null;
 if(pageOf&&aside.contains(pageOf)){const i=Number(pageOf.id.slice(4));k=i===3?n.closest('details')&&!noiseKinds.some(q=>q[0]===n.id)?(effect('Noise')()?.contains(n)||effect('Trace defects')()?.contains(n)||effect('Amplitude')()?.contains(n)?'noise':by('geoMode')?.closest('details').contains(n)||by('labFaultList')?.closest('details').contains(n)||by('rdBody')?.closest('details').contains(n)?'earth':'waves'):'noise':[0,1,2].includes(i)?stageOfPage[i]:null}
 else if(box?.id==='geologyBuilder')k='earth';else if(['waveSetup','methodSetup'].includes(box?.id))k='waves';
 if(k)queueMicrotask(()=>{if(!liveDirty&&!busy)return;const i=stageKeys.indexOf(k);changed=changed<0?i:Math.min(changed,i);stepsNow()});
},true);
document.addEventListener('seismodel-generated',()=>{changed=-1;stepsNow();const list=stages.earth.parts.map(q=>q[0]);if(stageOn==='earth'&&[...subNav.children].map(b=>b.textContent).join()!==list.join())stage('earth',list.includes(partOn)?partOn:list.find(q=>q==='Model'||q==='Layers'))});

/* Tabs of the windows that are open in the workspace. The model is always the first one. */
const dockTabs=make('div',{id:'dkTabs',hidden:true});dockTabs.setAttribute('role','tablist');dockTabs.setAttribute('aria-label','Open windows');head.append(dockTabs);
function paintTabs(){
 const list=studioWindows.docked,now=studioWindows.front;dockTabs.hidden=!list.length;root.toggleAttribute('data-docked',!!now);
 const tab=(text,on,run,close)=>{const b=make('div',{className:'dk-tab'},make('button',{type:'button',textContent:text,onclick:run}));b.firstChild.setAttribute('role','tab');b.firstChild.setAttribute('aria-selected',String(on));if(close){const x=make('button',{type:'button',innerHTML:icon('close'),title:'Close '+text,onclick:close});x.setAttribute('aria-label','Close '+text);b.append(x);b.title=text;b.onauxclick=e=>{if(e.button===1){e.preventDefault();close()}}}return b};
 dockTabs.replaceChildren(tab('Model',!now,()=>studioWindows.leave()),...list.map(w=>tab(studioWindows.nameOf(w),w===now,()=>studioWindows.bring(w),()=>studioWindows.shut(w))));
 if(list.length>1){const all=make('button',{id:'dkAll',type:'button',textContent:'Close all',title:'Close every window and show the model',onclick:()=>{for(const w of [...studioWindows.docked])studioWindows.shut(w)}});dockTabs.append(all)}
 markRuns();
}
// A light on the tab of a window that is still calculating.
function markRuns(){const tabs=dockTabs.querySelectorAll('.dk-tab');studioWindows.docked.forEach((w,i)=>{const on=studioWindows.running(w),t=tabs[i+1];if(t&&t.classList.contains('dk-run')!==on){t.classList.toggle('dk-run',on);t.title=studioWindows.nameOf(w)+(on?', running':'')}})}
setInterval(()=>{if(studioWindows.docked.length&&!document.hidden)markRuns()},700);
document.addEventListener('studio-dock',()=>{paintTabs();placeDock()});
const placeDock=()=>{const r=by('workspace').getBoundingClientRect();for(const [k,v] of [['x',r.left],['y',r.top],['w',r.width],['h',r.height]])root.style.setProperty('--dock-'+k,Math.round(v)+'px')};
new ResizeObserver(placeDock).observe(by('workspace'));new ResizeObserver(()=>requestAnimationFrame(placeDock)).observe(head);addEventListener('resize',placeDock);

function startDesk(){
 stage('earth','Layers');paintTabs();placeDock();stepsNow();
 for(const id of ['noise','modelMethod','freq','structure','dim','wave'])by(id)?.addEventListener('change',()=>setTimeout(stepsNow,60));
 document.addEventListener('close',()=>setTimeout(stepsNow),true);
 // The new colours are chosen once. A later choice of the user stays.
 try{if(!localStorage.getItem('seismodel.desk.v1')){localStorage.setItem('seismodel.desk.v1','1');const t=by('bTheme');if(t.value==='studio-light'){t.value='graphite-pro';t.dispatchEvent(new Event('change',{bubbles:true}))}if(!shell.narrow()){shell.parameters(true);spaceAuto.first=spaceAuto.wide=false;keepSpace();shell.layout('quad')}}}catch{}
 openTool(1);
}
window.studioDesk={menus,stages,go:k=>goTo(k)(),get stage(){return stageOn},get changed(){return changed<0?null:stageKeys[changed]}};

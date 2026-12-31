// Workstation tools use the same inputs and actions as the model and export engines.
(()=>{
'use strict';
const by=id=>document.getElementById(id);
const button=(label,action)=>{
    const node=document.createElement('button');
    node.type='button';
    node.textContent=label;
    node.addEventListener('click',action);
    return node;
};
const normalize=value=>value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[-/]/g,' ');
const regional=()=>document.body.dataset.modelingWorkflow==='regional';
const terms=value=>normalize(value).trim().split(/\s+/).filter(Boolean);

// Group-level filters keep dependent controls together and never modify the model.
const effects=by('effectsPanel');
const filters=document.createElement('div');
filters.id='stFilters';
filters.innerHTML='<input id="stEffectQuery" type="search" placeholder="Find effects" aria-label="Find effects"><select id="stEffectScope" aria-label="Filter effect groups"><option value="all">All effects</option><option value="active">Active</option><option value="changed">Modified</option><option value="favorite">Favorites</option></select><div id="stEmpty" role="status" hidden>No matching groups</div>';
effects.querySelector('.fxTools').after(filters);
const query=by('stEffectQuery'), scope=by('stEffectScope');
const favoriteKey='seismodel.effects.favorites';
let favorites=new Set();
try{ favorites=new Set(JSON.parse(localStorage.getItem(favoriteKey)||'[]')); }catch{}
const groups=[];
let heading;
for(const panel of effects.querySelectorAll(':scope > :is(details,h4)')){
    if(panel.tagName==='H4'){ heading=panel; continue; }
    const summary=panel.querySelector('summary'), name=summary.firstChild.textContent.trim();
    const labels=[...panel.querySelectorAll('label')].map(label=>label.textContent);
    const controls=[...panel.querySelectorAll('input,select')];
    const star=button('☆',event=>{
        event.preventDefault();
        event.stopPropagation();
        if(favorites.has(name))favorites.delete(name);
        else favorites.add(name);
        try{localStorage.setItem(favoriteKey,JSON.stringify([...favorites]));}catch{}
        updateStar();
        filterEffects();
    });
    function updateStar(){
        const saved=favorites.has(name);
        star.textContent=saved?'★':'☆';
        star.setAttribute('aria-label','Favorite '+name);
        star.setAttribute('aria-pressed',String(saved));
        star.title=(saved?'Remove from':'Add to')+' favorites';
    }
    star.className='st-star';
    updateStar();
    summary.append(star);
    const badge=summary.querySelector('.effect-count');
    const group={panel,name,heading,badge,controls,keywords:normalize([heading.textContent,name,...labels].join(' '))};
    groups.push(group);

    // Only reversible, zero-strength parameters are bypassable. A manual edit
    // invalidates the remembered values to prevent overwriting a user's changes.
    const strength=new Set(('qFactor freqDecay divergence gainDecay ghost receiverGhost multiples internalMultiples converted waterMultiple psfSigma smiles swings noise burstNoise spikeNoise coloredNoise linearNoise surfaceNoise blendNoise stripeNoise bandNoise swellNoise humNoise groundRoll interferenceNoise scatterNoise machineNoise staticJitter gainJitter deadTraces polarityFlip clipLevel dcBias latSmooth latPatch latStripe latTrend surfAmpComp latOracle rdQVar rdWaveVar rdPhase rdFoot rdMissingIL rdMissingXL rdLowNoise rdShift rdIllum rdPolarity geoFaultShadow geoSaltShadow geoPhaseVar geoAlias geoLineMistie geoMigNoise geoEdgeDiff').split(' '));
    const sliders=controls.filter(c=>strength.has(c.id));
    if(!sliders.length)continue;
    const toggle=button('Bypass group',()=>{
        const previous=group.restore;
        group.restore=previous?null:sliders.map(c=>c.value);
        sliders.forEach((c,i)=>{c.value=previous?previous[i]:'0';});
        changing=true;
        try{sliders[0].dispatchEvent(new Event('input',{bubbles:true}));}
        finally{changing=false;}
        filterEffects();
    });
    toggle.className='st-bypass';
    toggle.title='Set strengths to zero. Restore them before editing strengths or loading another model.';
    group.toggle=toggle;
    group.sliders=sliders;
    summary.after(toggle);
}
let changing=false;
function filterEffects(){
    const search=terms(query.value);
    let any=false;
    const visibleHeadings=new Set();
    for(const group of groups){
        const {panel,name,heading,badge,controls,toggle,sliders,keywords}=group;
        if(toggle){
            const enabled=sliders.some(c=>Number(c.value)!==0);
            if(enabled)group.restore=null;
            toggle.textContent=group.restore?'Restore strengths':'Bypass group';
            toggle.setAttribute('aria-pressed',String(!!group.restore));
            toggle.disabled=!enabled&&!group.restore;
        }
        const active=badge?.textContent.includes('active');
        const changed=controls.some(c=>c.id in effectDefaults?Number(c.value)!==effectDefaults[c.id]:
            c.tagName==='SELECT'?[...c.options].some(o=>o.defaultSelected&&!o.selected):c.value!==c.defaultValue)
            || (['bodyEffects','faultEffects','geologyPanel'].includes(panel.id)&&active);
        const visible=search.every(term=>keywords.includes(term))&&
            ({all:true,active:active||group.restore,changed,favorite:favorites.has(name)})[scope.value];
        panel.classList.toggle('st-filtered',!visible);
        if(visible){any=true;visibleHeadings.add(heading);}
    }
    for(const title of effects.querySelectorAll(':scope > h4'))title.classList.toggle('st-filtered',!visibleHeadings.has(title));
    by('stEmpty').hidden=any;
}
function resetBypass(){
    for(const group of groups)group.restore=null;
    filterEffects();
}
function allEffects(){query.value='';scope.value='all';filterEffects();}
function updateEffects(event){
    if(!effects.contains(event.target))return;
    if(!changing)for(const group of groups)if(group.sliders?.includes(event.target))group.restore=null;
    filterEffects();
}
for(const type of ['change','input'])document.addEventListener(type,updateEffects);
for(const id of ['cleanEffects','demoEffects'])by(id).addEventListener('click',resetBypass);
document.addEventListener('seismodel-project-load',resetBypass);
const counts=new MutationObserver(filterEffects);
for(const group of groups)if(group.badge)counts.observe(group.badge,{childList:true});
filterEffects();

// Keep the existing #save handler for compatibility, outside the data picker.
const file=by('studioExportType'), go=by('studioExportGo'), picker=file.closest('.studio-export-picker');
file.querySelector('[value=save]')?.remove();
by('save').classList.remove('studio-original-export');
by('save').classList.add('st-legacy-save');
const save=button('Save project (.json)',()=>window.studioProjects?window.studioProjects.save():by('save').click());
save.id='stSaveProject';
const project=document.createElement('section');
project.className='st-file-group wide';
project.innerHTML='<strong>Project file</strong><p>Includes model settings, regional horizons, benchmark references and named picks. An imported grid is saved inside the project file. Export generated data and lab results separately.</p>';
const load=by('load');
project.append(save,load);
const files=document.createElement('strong');
files.textContent='Data export';
files.className='wide';
picker.before(project,files);
const review=document.createElement('div');
review.id='stExportPreview';
review.className='wide';
review.setAttribute('role','status');
go.classList.add('wide');
go.textContent='Export data';
picker.parentElement.append(review,go);
function size(bytes){
    if(bytes>=2**30)return (bytes/2**30).toFixed(2)+' GiB';
    if(bytes>=2**20)return (bytes/2**20).toFixed(2)+' MiB';
    return (bytes/1024).toFixed(1)+' KiB';
}
function preview(){
    const id=file.value, grid=['exportNpy','exportParquet'].includes(id);
    const seismic=['pairsegy','segy','latRaw','latRef','su','rsf','raw'].includes(id)||(grid&&by('arrayDataset').value==='seismic');
    const material=['vpsegy','vssegy','densitysegy','impedancesegy','epsilonsegy','deltasegy','dipsegy','vpexport'].includes(id)||(grid&&!seismic);
    by('exportDomain').parentElement.hidden=!seismic;
    by('exportSamplingFields').hidden=!seismic||by('exportDomain').value==='default';
    by('traceExportBackend').parentElement.hidden=!['segy','su','vpsegy','vssegy','impedancesegy','densitysegy','epsilonsegy','deltasegy','dipsegy','latRaw','latRef'].includes(id);
    const label=file.selectedOptions[0]?.textContent;
    review.replaceChildren();
    const title=document.createElement('strong'), line=document.createElement('span');
    title.textContent=label;
    review.append(title,line);
    try{
        if(!D||liveDirty||busy){
            line.textContent=!D?'Generate a model before exporting.':busy?'Updating model…':'Model changed. Regenerate before exporting.';
            return;
        }
        const c=seismic?readExportSampling(D.c):D.c;
        const traces=c.nx*c.ny;
        const depthSamples=D.c.domain==='Depth'?D.c.ns:Math.floor(D.c.maxDepth/D.c.dz+1e-9)+1;
        const n=material?depthSamples:c.ns;
        if(material||seismic){
            const m=material||c.domain==='Depth';
            const traceBytes=ns=>3600+traces*(240+ns*4);
            const bytes=id==='pairsegy'?traceBytes(n)+traceBytes(depthSamples)
                :id==='su'?traceBytes(n)-3600:id==='exportParquet'?traces*n*40
                :['rsf','raw','vpexport','exportNpy'].includes(id)?traces*n*4:traceBytes(n);
            line.textContent=traces.toLocaleString()+' traces × '+n.toLocaleString()+' samples / '+(m?c.dz+' m':c.dt+' ms')
                +(id==='pairsegy'?' + depth velocity':'')+' / ≈ '+size(bytes);
        }else if(['png','modelpng'].includes(id)){
            const canvas=by(id==='png'?'view':'model');
            line.textContent=canvas.width+' × '+canvas.height+' px / current view';
        }else line.textContent=traces.toLocaleString()+' bins / '+c.nx+' × '+c.ny;
    }catch(error){line.textContent=error.message;}
}
for(const id of ['studioExportType','arrayDataset','exportDomain','exportInterval','exportMaximum']){
    for(const type of ['input','change'])by(id).addEventListener(type,preview);
}
document.addEventListener('seismodel-generated',preview);
new MutationObserver(preview).observe(by('step4'),{attributes:true,attributeFilter:['hidden']});
new MutationObserver(preview).observe(by('liveInfo'),{childList:true});
new MutationObserver(preview).observe(by('run'),{attributes:true,attributeFilter:['disabled']});
preview();

// Command palette. Search live workflows and route to the visible control,
// including controls whose original buttons are hidden behind a picker.
const finder=by('bFind'), panel=by('bSearchPanel'), input=by('bSearchInput'), results=by('bSearchResults');
const dialog=document.createElement('dialog');
dialog.id='stCommandDialog';
dialog.setAttribute('aria-label','Find a tool or workflow');
dialog.append(panel);
document.body.append(dialog);
finder.setAttribute('aria-haspopup','dialog');
finder.setAttribute('aria-keyshortcuts','Control+k Meta+k');
input.placeholder='Search, or say what to do';
const dismiss=button('Esc',()=>close());
dismiss.title='Close command palette';
dismiss.setAttribute('aria-label','Close command palette (Esc)');
input.setAttribute('aria-label','Find a tool or workflow');
results.setAttribute('role','group');
dismiss.id='stDismiss';
panel.querySelector('label').append(dismiss);
const tabs=[...by('workspaceNavigation').querySelectorAll('[data-step]')];
const stages=[...by('regionalSteps').querySelectorAll('button')];
const stageFor=node=>stages.find(tab=>by(tab.getAttribute('aria-controls')).contains(node));
const text=node=>node?.textContent.trim().replace(/\s+/g,' ')||'';
const qcButtons=()=>[...by('quality').querySelectorAll('.analysisNav button')].filter(node=>node.closest('dialog')===by('quality')&&text(node)!=='?');
function qc(command){
    const box=by('quality');
    by('openQuality').click();
    if(!box.open||!command)return;
    const wait=new MutationObserver(()=>{
        if(!box.open||!command.disabled||by('qStop').disabled){
            wait.disconnect();
            if(box.open&&!command.disabled)command.click();
        }
    });
    if(!command.disabled){command.click();return;}
    wait.observe(command,{attributes:true,attributeFilter:['disabled']});
    wait.observe(by('qStop'),{attributes:true,attributeFilter:['disabled']});
    wait.observe(box,{attributes:true,attributeFilter:['open']});
}
function catalog(){
    const entries=[];
    const add=(label,group,node,opts={})=>entries.push({label,group,node,...opts,search:normalize([label,group,opts.alias].join(' '))});
    if(regional()){
        for(const stage of stages)add(text(stage),'Regional modeling',by(stage.getAttribute('aria-controls')),{stage,workflow:true});
    }
    {
        add('Method','Modelling',null,{run:()=>by('methodSetupOpen').click(),alias:'forward modelling sampling illumination shadow salt survey checks platform gap offset'});
        add('Wavelet','Modelling',null,{run:()=>by('waveSetupOpen').click(),alias:'source signature pulse'});
        add('Output set','Modelling',null,{run:()=>studioOutputs.open(),alias:'final outputs deliverables package near mid far stacks intercept gradient fluid impedance avo inversion zip'});
        add('Training data','Project',null,{run:()=>studioTrainingSet.open(),alias:'machine learning deep learning ai dataset labels patches numpy npz segmentation mask synthetic batch classes salt u-net pytorch recipe blind test'});
        for(const tab of tabs)if(tab.dataset.step!=='2'&&!(regional()&&tab.dataset.step<2))add(text(tab.querySelector('span')||tab),'Workflow',by('step'+tab.dataset.step),{tab,workflow:true});
    }
    add('Save project (.json)','Project',regional()?by('save'):save);
    add('Load project (.json)','Project',load,{alias:'open'});
    if(window.studioProjects)add('Projects and recovery','Project',null,{run:()=>window.studioProjects.open(),alias:'recent revisions history'});
    add('Advanced QC','Seismic section',null,{run:()=>qc(),alias:'quality control'});
    for(const command of qcButtons())add(text(command),'Advanced QC',null,{run:()=>qc(command),alias:command.title});
    add('Seismic display','Seismic section',by('advancedDisplay').querySelector('summary'),{display:true});
    for(const [group,list] of Object.entries(window.studioFunctions||{}))for(const [label,,run] of list)if(!entries.some(e=>e.label===label))add(label,group,null,{run});
    for(const option of file.options)add(option.textContent,'Data export',go,{kind:option.value});
    for(const group of groups)add(group.name,'Effects',group.panel.querySelector('summary'),{effect:true});
    const regions=regional()?['#regionalWorkspace','#parameterScroll > .workflow-page:not(#step0,#step1)','#anisoPanel']:['#parameterScroll > .workflow-page'];
    regions.push('#workspace .seismic-section','#workspace .model-section','#workspace .run-dock');
    const seen=new Set([load,save,by('save'),by('studioExportGo'),by('openQuality')]);
    for(const node of document.querySelectorAll(regions.map(s=>s+' :is(label,button[id])').join(','))){
        const target=node.tagName==='LABEL'?node.control:node;
        if(!target||target.disabled||target.type==='hidden'||target.hidden||seen.has(target))continue;
        if(node.closest('dialog,.studio-help-content,.st-file-group,.studio-original-export,#stFilters,#displayPosition[hidden]'))continue;
        if(regional()&&node.closest('.run-dock details,#run'))continue;
        const page=node.closest('.workflow-page'), stage=regional()?stageFor(node):null;
        const tab=!stage&&page?tabs[+page.id.slice(4)]:null;
        const title=node.tagName==='LABEL'?[...node.childNodes].filter(n=>n.nodeType===Node.TEXT_NODE).map(n=>n.textContent).join(' ').trim():text(node);
        if(!title||title.length>96)continue;
        if(target.id==='arrayDataset'&&!['exportNpy','exportParquet'].includes(file.value))continue;
        seen.add(target);
        add(title,text(stage)||text(tab?.querySelector('span')||tab)||'Workspace',target,{tab,stage});
    }
    return entries;
}
function close(){
    if(dialog.open)dialog.close();
    panel.hidden=true;
    finder.setAttribute('aria-expanded','false');
}
function choose(entry){
    close();
    if(entry.run){entry.run();return;}
    if(document.documentElement.dataset.focus==='1')by('bFocus').click();
    let node=entry.node;
    const stage=entry.stage||(regional()&&stageFor(node));
    // Method and wavelet settings live in their own windows.
    const own=!stage&&node.closest('#step2');
    if(own&&!window.studioShell?.docked()){
        by(node.matches('#modelMethod,#domain,#dz,#ns,#dt,#seed,#enginePanel *,#rayInfo *')?'methodSetupOpen':'waveSetupOpen').click();
        requestAnimationFrame(()=>{if(node.getClientRects().length){node.scrollIntoView({block:'nearest'});node.focus({preventScroll:true})}});
        return;
    }
    const page=node.closest('.workflow-page');
    const tab=entry.tab||(!stage&&page?tabs[+page.id.slice(4)]:null);
    if(tab||stage){
        window.studioShell?.reveal();
        if(page?.id==='step3')allEffects();
        (stage||tab).click();
    }else if(node.closest('.seismic-section,.model-section')){
        document.querySelector('[data-result="seismic"]')?.click();
    }
    if(entry.kind){
        file.value=entry.kind;
        file.dispatchEvent(new Event('change',{bubbles:true}));
        if(go.disabled)node=file;
    }
    if(entry.display||entry.effect)node.parentElement.open=true;
    const display=node.closest('#advancedDisplay [role=tabpanel]');
    if(display)by(display.getAttribute('aria-labelledby'))?.click();
    if(node.closest('#earthGridPanel'))by('earthGridTab').click();
    if(node.closest('#earthAnaloguePanel'))by('earthAnalogueTab').click();
    if(node.id==='structure')node=document.querySelector('.studio-preset-trigger')||node;
    if(node.id==='palette'||node.id==='vpPalette')node=by(node.id+'Trigger');
    for(let p=node.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;
    requestAnimationFrame(()=>{
        if(entry.workflow||!node.getClientRects().length){
            const active=stage?by(stage.getAttribute('aria-controls')):page;
            node=active?.querySelector('h2,h3')||active||node;
            if(!node.hasAttribute('tabindex'))node.tabIndex=-1;
        }
        node.scrollIntoView({block:'nearest',inline:'nearest'});
        node.focus({preventScroll:true});
    });
}
let index=[], matches=[];
function render(){
    const tokens=terms(input.value), query=normalize(input.value.trim());
    const found=index.filter(entry=>tokens.every(term=>entry.search.includes(term)));
    if(query){
        const rank=entry=>normalize(entry.label)===query?0:normalize(entry.label).startsWith(query)?1:normalize(entry.label).includes(query)?2:3;
        found.sort((a,b)=>rank(a)-rank(b));
    }
    matches=found.slice(0,50);
    results.replaceChildren();
    for(const entry of matches){
        const item=button(entry.label,()=>choose(entry)), context=document.createElement('small');
        context.textContent=entry.group;
        item.append(context);
        results.append(item);
    }
    results.scrollTop=0;
    window.studioAsk?.show(input.value,found.length);
    by('bSearchStatus').textContent=found.length?(found.length>50?'First 50 of ':'')+found.length+' results / ↑ ↓ to navigate / Home and End in results / Enter to open':'No matching tools or workflows';
}
window.studioFinder={close,settings:()=>catalog().filter(e=>e.node?.id&&e.node.matches('input[type=number],input[type=range]')).map(e=>({id:e.node.id,name:e.label}))};
function open(){
    if(document.querySelector('dialog:modal'))return;
    index=catalog();
    input.value='';
    render();
    panel.hidden=false;
    finder.setAttribute('aria-expanded','true');
    dialog.showModal();
    input.focus();
}
dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
dialog.addEventListener('pointerdown',event=>{if(event.target===dialog)close();});
finder.addEventListener('click',open);
input.addEventListener('input',render);
dialog.addEventListener('keydown',event=>{
    if(event.isComposing || event.keyCode===229)return;
    const items=[...results.children], i=items.indexOf(document.activeElement);
    if(event.key==='Escape'){event.preventDefault();close();}
    else if(i>=0 && (event.key==='Home'||event.key==='End')){
        event.preventDefault();
        items[event.key==='Home'?0:items.length-1].focus();
    }
    else if(event.key==='ArrowDown'){event.preventDefault();items[Math.min(i+1,items.length-1)]?.focus();}
    else if(event.key==='ArrowUp'){event.preventDefault();if(i<=0)input.focus();else items[i-1].focus();}
    else if(event.key==='Enter'&&document.activeElement===input&&window.studioAsk?.enter(matches.length)){event.preventDefault();close();}
    else if(event.key==='Enter'&&document.activeElement===input&&matches.length){event.preventDefault();choose(matches[0]);}
});
// Before the tool windows see the key, so that it also works inside them.
window.addEventListener('keydown',event=>{
    if(!event.isComposing && event.keyCode!==229 && (event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){
        event.preventDefault();
        if(!event.repeat)open();
    }
},true);
})();

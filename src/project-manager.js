// Project files keep the model recipe and interpretation. Generated arrays stay in the lab.
(()=>{
'use strict';
const ui=document.createElement('dialog');
ui.id='studioProjects';
ui.setAttribute('aria-labelledby','projectTitle');
ui.innerHTML=`
    <div class="project-row project-head"><h2 id="projectTitle">Projects</h2>
    <button type="button" id="projectClose">Close</button></div>
    <label for="projectName">Project name</label>
    <div class="project-row">
        <input id="projectName" maxlength="80" type="text" required>
        <button type="button" id="projectRename">Rename</button>
        <button type="button" id="projectSaveAs" class="primary">Save as…</button>
    </div>
    <div class="project-row">
        <button type="button" id="projectLoad">Open file…</button>
        <button type="button" id="projectDownload">Save project JSON</button>
        <label><input id="projectAutosave" type="checkbox" checked> Autosave on this device</label>
    </div>
    <p>Includes settings, regional horizons, benchmark references bookmarks, processing steps, interpretation sets wells with their logs, real sections, surfaces and map settings.
    Save and Save as put an imported grid into the project file (.seismodel). The JSON file holds settings only, so keep the grid file with it. Export generated data and Lab results separately.</p>
    <div id="projectMessage" role="status"></div>
    <div class="project-head"><h3>Local snapshots</h3></div>
    <div class="project-row">
        <input type="text" id="projectSnapshotName" aria-label="Snapshot name" maxlength="80" placeholder="Snapshot name">
        <button type="button" id="projectSnapshot">Capture settings</button>
    </div>
    <h3>Recent projects and recovery</h3>
    <p>Local copies are limited to this browser. Clearing site data removes them. Each reopened session saves edits separately. Compare copies before removing older drafts.</p>
    <p id="projectStorage" role="status"></p>
    <div id="projectList"></div>
    <div id="projectComparison" tabindex="-1" hidden></div>`;
document.body.append(ui);

const id=()=>crypto.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const cleanName=s=>typeof s==='string'?s.trim().slice(0,80):'';
const note=s=>$('projectMessage').textContent=s;
const filename=(name,end='.json')=>(name.replace(/[<>:"/\\|?*\u0000-\u001f]+/g,'-').trim()||'seismodel_project')+end;
const auto=$('projectAutosave');
try{auto.checked=localStorage.getItem('seismodel.autosave')!=='off';}catch{}
let libraryId=id();
let projectName='Untitled model',projectId=id(),history=[],future=[],current='',saved='',timer=null,writing=false;
let state='New project',recovery=false;
// The file of this project on the computer, in the Windows program.
let place=null;
function paint(){
    const name=$('wsName');
    name.textContent=projectName+(saved!==current||timer?' •':'')+(recovery?' / Recover':'');
    name.title=projectName+' / '+state+' / Open projects';
    name.setAttribute('aria-label',name.title);
    studioHost.title(projectName,saved!==current||!!timer);
    $('wsUndo').disabled=!history.length&&!timer||writing;
    $('wsRedo').disabled=!future.length||!!timer||writing;
}
function feedback(message,important=false){
    state=message;
    note(message);
    if(important||!ui.open&&message.startsWith('Downloaded'))$('status').textContent=message;
    paint();
}
// Logs and real sections are stored once. The journal holds references to them.
const full=text=>window.studioSections?studioSections.full(studioWells.full(text)):text,light=text=>studioWells.light(studioSections.light(text));
function capture(name=projectName){
    if(regionalSurveyPending)throw Error('Wait for regional survey data before saving.');
    const c=config(true,false);
    validate(c);
    effectsConfig(c);
    waveValidate(c);
    let externalGrid;
    if(researchGrid&&!researchGrid.benchmarkId){
        const {name,size,nx,ny,nz,dz,rho,sha256,units}=researchGrid;
        externalGrid={name,size,nx,ny,nz,dz,rho,sha256,units,stamp:studioGrids.stamp(researchGrid)};
        studioGrids.keep(researchGrid);
    }
    return JSON.stringify({...c,projectSchema:1,applicationVersion:document.querySelector('meta[name="version"]').content,
        objectCounts:{layers:c.layers.length,bodies:c.customBodies?.length||0,faults:c.customFaults?.length||0},importGrid:undefined,benchmarkGrid:researchGrid?.benchmarkId,
        externalGrid,regionalProject:regionalProjectRecord(),projectName:name,libraryId,
        bookmarks:window.studioViews?.record()||[],processing:window.studioLabSources.recipe(),interpretation:window.studioInterpretation.record(),wells:window.studioWells?.record(),realSections:window.studioSections?.record(),surfaces:window.studioSurfaces?.record(),mapping:window.studioMapping?.record(),notes:window.studioNotes?.record()});
}
// Keep history bounded. No generated trace volume is retained by the project journal.
function remember(stack,record){
    if(!record)return;
    stack.push(record);
    let size=0;
    for(let i=stack.length-1;i>=0;i--){
        size+=stack[i].length;
        if(size>12*1048576||stack.length-i>50){stack.splice(0,i+1);break;}
    }
}
function changed(immediate=false){
    clearTimeout(timer);
    if(immediate)return commit();
    timer=setTimeout(commit,400);
    state='Edited';
    paint();
}
function commit(){
    clearTimeout(timer);
    timer=null;
    try{
        const text=capture();
        if(text!==current){
            remember(history,current);
            future=[];
            current=text;
            state='Edited';
            if(auto.checked)persist('draft',text);
        }
    }catch(error){state='Autosave paused / '+error.message;}
    paint();
    document.dispatchEvent(new Event('studio-history'));
}
function flush(){if(timer)commit();}
function loaded(c,opts){
    clearTimeout(timer);timer=null;
    projectName=cleanName(c.projectName)||cleanName(opts.filename?.replace(/\.(json|seismodel)$/i,''))||'Untitled model';
    if(!opts.history){
        // Keep the source copy intact when several tabs resume the same project.
        projectId=id();
        libraryId=typeof c.libraryId==='string'&&/^[a-z0-9-]{8,80}$/i.test(c.libraryId)?c.libraryId:id();
        // A new model started inside the app can be undone. An opened file starts its own history.
        place=opts.hostFile||null;
        if(opts.keep)remember(history,current);else history=[];
        future=[];
    }
    try{current=capture();}catch{current=JSON.stringify(c);}
    if(!opts.history){
        saved=opts.draft?'':current;
        if(!opts.openId)persist('recent',current);
    }else if(auto.checked)persist('draft',current);
    state=opts.history?'Restored settings':opts.draft?'Recovered local draft':'Opened project';
    paint();
}
async function travel(back,steps=1){
    if(writing)return;
    flush();
    const from=back?history:future,to=back?future:history;
    const text=from.at(-steps);
    if(!text)return;
    const previous=current;
    writing=true;
    paint();
    try{
        // Picking and renaming do not invalidate the generated traces.
        const a=JSON.parse(previous),b=JSON.parse(text);
        const model=c=>JSON.stringify({...c,interpretation:undefined,bookmarks:undefined,processing:undefined,wells:undefined,realSections:undefined,surfaces:undefined,mapping:undefined,notes:undefined,projectName:undefined});
        if(model(a)===model(b)){
            if(JSON.stringify(a.interpretation)!==JSON.stringify(b.interpretation))
                window.studioInterpretation.restore(window.studioInterpretation.validate(b.interpretation),true);
            if(JSON.stringify(a.wells)!==JSON.stringify(b.wells))window.studioWells.restore(window.studioWells.validate(b.wells));
            if(JSON.stringify(a.realSections)!==JSON.stringify(b.realSections))window.studioSections.restore(window.studioSections.validate(b.realSections));
            if(JSON.stringify(a.surfaces)!==JSON.stringify(b.surfaces))window.studioSurfaces.restore(window.studioSurfaces.validate(b.surfaces));
            if(JSON.stringify(a.notes)!==JSON.stringify(b.notes))window.studioNotes.restore(window.studioNotes.validate(b.notes));
            if(JSON.stringify(a.mapping)!==JSON.stringify(b.mapping))window.studioMapping.restore(window.studioMapping.validate(b.mapping));
            window.studioViews.restore(b.bookmarks);
            window.studioLabSources.restoreRecipe(b.processing);
            projectName=b.projectName;
            current=text;
            if(auto.checked)persist('draft',current);
        }else if(!await studioApplyProject(text,{history:true}))return;
        remember(to,previous);
        for(let i=1;i<steps;i++)remember(to,from.pop());
        from.pop();
    }finally{writing=false;paint();document.dispatchEvent(new Event('studio-history'));}
}
async function save(asCopy=false,withGrid=false){
    try{
        flush();
        let target=null;
        if(studioHost.here&&(asCopy||withGrid)){
            target=!asCopy&&place||await studioHost.pick(filename(asCopy&&ui.open?cleanName($('projectName').value)||projectName:projectName,'.seismodel'));
            if(!target){feedback('Not saved');return false;}
            if(target!==place&&!asCopy){projectName=cleanName(target.name.replace(/\.[^.]+$/,''))||projectName;flush();}
        }
        const name=asCopy?cleanName(target?target.name.replace(/\.[^.]+$/,''):$('projectName').value):projectName;
        if(!name)throw Error('Enter a project name.');
        studioCheckAllocation(studioTrackedBytes([regionalState])*8,'Project export');
        const text=asCopy?JSON.stringify({...JSON.parse(capture(name)),libraryId:id()}):capture(name),content=full(text);
        if(new Blob([content]).size>45*1048576)throw Error('The project exceeds the 45 MiB import limit. Reduce the regional grid size or the number of well logs and real sections.');
        const before=current,grid=withGrid&&researchGrid&&!researchGrid.benchmarkId?researchGrid:null,file=filename(name,grid?'.seismodel':'.json');
        if(grid){studioCheckAllocation(grid.values.byteLength*2,'Project export');feedback('Packing the grid…');}
        const body=[grid?await studioProjectPack.write(content,grid):content],type=grid?'application/gzip':'application/json';
        if(target){await studioHost.write(target.file,new Blob(body,{type}));place=target;}
        else download(file,body,type);
        if(asCopy){
            projectId=id();libraryId=JSON.parse(text).libraryId;
            projectName=name;
            history=[];future=[];
        }
        // Edits made while a grid was packed stay unsaved.
        saved=text;
        if(current===before)current=text;
        persist('recent',text);
        feedback(target?'Saved '+target.path:'Downloaded '+file+(grid?' / Includes the imported grid.':researchGrid&&!researchGrid.benchmarkId?' / Keep the original velocity file to reopen.':''));
        if(target)$('status').textContent='Saved '+target.path;
        if(asCopy&&ui.open)ui.close();
        return true;
    }catch(error){feedback('Project save error: '+error.message,true);return false;}
}
// The metadata store lets the browser list recent files without reading all model grids.
let connection;
function openDatabase(){
    if(!connection)connection=new Promise((resolve,reject)=>{
        const request=indexedDB.open('seismodel-studio-projects',1);
        request.onupgradeneeded=()=>{
            request.result.createObjectStore('entries');
            request.result.createObjectStore('models');
        };
        request.onsuccess=()=>{
            const db=request.result;
            db.onclose=()=>{connection=null;};
            db.onversionchange=()=>{db.close();connection=null;};
            resolve(db);
        };
        request.onerror=()=>reject(request.error);
    }).catch(error=>{
        // A transient open failure must not poison subsequent draft writes.
        connection=null;
        throw error;
    });
    return connection;
}
async function database(action,key,meta,text){
    const db=await openDatabase();
    return new Promise((resolve,reject)=>{
        const read=action==='list'||action==='get';
        const tx=db.transaction(['entries','models'],read?'readonly':'readwrite');
        const entries=tx.objectStore('entries'), models=tx.objectStore('models');
        let request,removed=false;
        if(action==='list')request=entries.getAll();
        else if(action==='get')request=models.get(key);
        else if(action==='delete'){
            // Check and remove under the same write lock, including legacy entries.
            request=entries.get(key);
            request.onsuccess=()=>{
                const stored=request.result;
                if(!stored||stored.versionId!==meta.versionId||stored.date!==meta.date)return;
                entries.delete(key);
                models.delete(key);
                removed=true;
            };
        }
        else {entries.put(meta,key);models.put(text,key);}
        tx.oncomplete=()=>resolve(action==='delete'?removed:request?.result);
        tx.onabort=()=>reject(tx.error||new DOMException('Transaction aborted','AbortError'));
    });
}
function storageError(){
    feedback('Local storage unavailable or full. Download project JSON to keep your changes.',true);
}
let projectWrite=0;
async function persist(kind,text,label=''){
    const key=kind==='snapshot'?id():projectId;
    const revision=kind==='snapshot'?null:++projectWrite;
    const content=full(text);
    const entry={key,versionId:id(),kind,libraryId,name:projectName,label,date:Date.now()};
    try{
        try{
            await database('put',key,entry,content);
        }catch(error){
            // Retry once only while this draft is still the latest project write.
            if(kind!=='draft'||!['AbortError','UnknownError','InvalidStateError'].includes(error?.name))throw error;
            if(revision!==projectWrite||key!==projectId||current!==text||!auto.checked)return;
            await database('put',key,entry,content);
        }
        if(kind==='draft'&&revision===projectWrite&&current===text&&key===projectId)feedback('Autosaved on this device');
        if(kind==='snapshot')feedback('Snapshot saved on this device');
        if(ui.open)list();
    }catch{storageError();}
}
function node(tag,value){
    const el=document.createElement(tag);
    el.textContent=value;
    return el;
}
function action(label,fn){
    const b=node('button',label);
    b.type='button';
    b.onclick=async()=>{
        try{await fn();}catch(error){feedback(error.message||'Unable to open local copy.',true);}
    };
    return b;
}
function compare(record,title){
    const a=JSON.parse(light(record)),b=JSON.parse(capture());
    const panel=$('projectComparison');
    const table=node('table',''),head=table.createTHead().insertRow();
    head.append(node('th','Parameter'),node('th','Selected'),node('th','Current'));
    const body=table.createTBody();
    // Locate one concrete difference per setting without expanding large grids.
    function firstChange(left,right,path){
        if(left===right)return null;
        if(Array.isArray(left)&&Array.isArray(right)){
            if(left.length!==right.length)return [path+'.length',left.length,right.length];
            for(let i=0;i<left.length;i++){
                const change=firstChange(left[i],right[i],path+'['+i+']');
                if(change)return change;
            }
            return null;
        }
        const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
        if(object(left)&&object(right)){
            for(const key of new Set([...Object.keys(left),...Object.keys(right)])){
                const change=firstChange(Object.hasOwn(left,key)?left[key]:undefined,Object.hasOwn(right,key)?right[key]:undefined,path+'.'+key);
                if(change)return change;
            }
            return null;
        }
        return [path,left,right];
    }
    for(const key of new Set([...Object.keys(a),...Object.keys(b)])){
        const label=$(key)?.labels?.[0]?.textContent.trim()||key;
        const change=firstChange(a[key],b[key],label);
        if(!change)continue;
        const [path,left,right]=change;
        const row=body.insertRow();
        row.insertCell().textContent=path;
        const text=[left,right].map(v=>v===undefined?'—':JSON.stringify(v));
        let offset=0;
        while(offset<text[0].length&&text[0][offset]===text[1][offset])offset++;
        const start=Math.max(0,offset-50);
        for(const value of text){
            row.insertCell().textContent=(start?'…':'')+value.slice(start,start+140)+(value.length>start+140?'…':'');
        }
    }
    panel.replaceChildren(node('h3',title+' / Changed settings ('+body.rows.length+')'));
    if(body.rows.length)panel.append(node('p','First difference per setting. Array indexes start at zero. A dash means the field is absent.'));
    if(body.rows.length)panel.append(table);
    panel.hidden=false;
    panel.focus();
}
let estimateRevision=0;
async function refreshStorage(){
    const revision=++estimateRevision;
    const status=$('projectStorage');
    const unavailable='Site storage estimate unavailable. Save project JSON for a separate backup.';
    status.textContent='Checking site storage…';
    try{
        const {usage,quota}=await navigator.storage.estimate();
        if(revision!==estimateRevision)return;
        if(!Number.isFinite(usage)||usage<0||!Number.isFinite(quota)||quota<=0){
            status.textContent=unavailable;
            return;
        }
        const mib=bytes=>bytes>0&&bytes<1048576?'<1':Math.floor(bytes/1048576).toLocaleString();
        const remaining=Math.max(0,quota-usage);
        const warning=usage>=quota*.9?'Low storage. Save project JSON for a separate backup. ':'';
        status.textContent=warning+'Estimated site storage including other data on this origin — '+
            mib(usage)+' MiB used, '+mib(remaining)+' MiB remaining under the browser quota.';
    }catch{
        if(revision===estimateRevision)status.textContent=unavailable;
    }
}
async function bringBack(item,text){
    flush();
    return studioApplyProject(text,{openId:item.kind==='snapshot'?null:item.key,draft:item.kind!=='recent'});
}
async function openEntry(item){
    const text=await database('get',item.key);
    if(!text)throw Error('This local copy is no longer available.');
    if(!await bringBack(item,text))throw Error($('status').textContent);
}
async function list(){
    refreshStorage();
    const host=$('projectList');
    try{
        const entries=await database('list');
        host.replaceChildren();
        if(!entries.length)host.append(node('p','No local copies yet.'));
        for(const item of entries.sort((a,b)=>b.date-a.date)){
            const line=node('div','');
            line.className='project-row project-entry';
            const info=node('div',''),title=item.label?item.name+' / '+item.label:item.name;
            const kind={snapshot:'Snapshot',draft:'Autosave',recent:'Project'}[item.kind];
            const details=kind+' / '+new Date(item.date).toLocaleString()+' / '+item.key.slice(-8);
            info.append(node('strong',title),node('small',details));
            const get=async()=>{
                const text=await database('get',item.key);
                if(!text)throw Error('This local copy is no longer available.');
                return text;
            };
            line.append(info,action('Compare',async()=>compare(await get(),title)),
                action(item.kind==='draft'?'Recover':'Open',async()=>{
                    const ok=await bringBack(item,await get());
                    if(ok)ui.close();else note($('status').textContent);
                }),
                action('Remove',async()=>{
                    if(!confirm('Remove “'+title+'” from this browser?\n'+details))return;
                    const removed=await database('delete',item.key,item);
                    $('projectComparison').hidden=true;
                    await list();
                    if(!removed)note('This copy changed or was removed. Review the refreshed list before removing a copy.');
                }));
            host.append(line);
        }
    }catch{host.replaceChildren(node('p','This browser cannot access local project storage.'));}
}
async function relink(meta,stored){
    if(typeof meta.name!=='string'||![meta.nx,meta.ny,meta.nz,meta.size].every(v=>Number.isSafeInteger(v)&&v>0)||
       ![meta.dz,meta.rho].every(v=>Number.isFinite(v)&&v>0))throw Error('Invalid velocity file reference');
    const matches=g=>g&&['nx','ny','nz','size','dz','rho','units'].every(k=>meta[k]===g[k])&&
        (meta.sha256?meta.sha256===g.sha256:g.name===meta.name);
    if(stored){if(!matches(stored))throw Error('The grid in the project file does not match its settings.');return stored;}
    if(meta.stamp&&researchGrid?.stamp===meta.stamp)return researchGrid;
    const kept=await studioGrids.find(meta.stamp);
    if(kept&&matches(kept))return kept;
    if(matches(researchGrid))return researchGrid;
    const dialog=document.createElement('dialog');
    dialog.id='projectRelink';
    dialog.setAttribute('aria-label','Relink velocity file');
    const input=document.createElement('input');
    input.type='file';input.accept='.npy,.bin,.sgy,.segy';input.setAttribute('aria-label','Original velocity grid');
    const info=node('p','Select '+meta.name+' / '+[meta.nx,meta.ny,meta.nz].join(' × ')+' samples.'+
        (meta.sha256?' The file fingerprint must match.':' Match by filename and dimensions. Verify the file source.'));
    dialog.append(node('h2','Relink velocity file'),info,input,action('Cancel',()=>dialog.close()));
    document.body.append(dialog);
    return new Promise((resolve,reject)=>{
        let linked;
        dialog.onclose=()=>{
            dialog.remove();
            if(linked)resolve(linked);else reject(Error('Velocity file relinking cancelled. Project unchanged.'));
        };
        input.onchange=async()=>{
            const file=input.files[0];
            if(!file)return;
            input.disabled=true;
            try{
                if(file.size!==meta.size)throw Error('File size differs. Choose the original velocity file.');
                const grid=await window.studioReadGrid(file,{...meta,linked:true});
                if(!matches(grid))throw Error('Grid does not match. Select the original file.');
                linked=grid;
                if(dialog.open)dialog.close();
            }catch(error){info.textContent=error.message;input.value='';input.disabled=false;}
        };
        dialog.showModal();
    });
}
function open(copy=false){
    flush();recovery=false;paint();
    $('projectName').value=projectName+(copy?' copy':'');
    $('projectTitle').textContent=copy?'Save a copy':'Projects';
    $('projectComparison').hidden=true;
    note(state);
    if(!ui.open)ui.showModal();
    if(copy)$('projectName').select();
    list();
}
$('projectClose').onclick=()=>ui.close();
$('projectLoad').onclick=()=>{ui.close();studioHost.here?studioHost.choose():$('file').click();};
$('projectDownload').onclick=()=>save();
$('projectRename').onclick=()=>{
    const name=cleanName($('projectName').value);
    if(!name)return note('Enter a project name.');
    flush();projectName=name;changed(true);
    note('Project renamed');
};
$('projectSaveAs').onclick=()=>save(true,true);
$('projectSnapshot').onclick=()=>{
    try{
        const label=cleanName($('projectSnapshotName').value)||'Snapshot '+new Date().toLocaleTimeString();
        persist('snapshot',capture(),label);
        $('projectSnapshotName').value='';
    }catch(error){note(error.message);}
};
auto.onchange=()=>{
    try{localStorage.setItem('seismodel.autosave',auto.checked?'on':'off');}catch{}
    if(auto.checked){flush();if(current)persist('draft',current);}
    else note('Autosave paused. Existing local copies remain available.');
};
const commands={open:()=>open(),save:()=>save(false,true),saveAs:()=>studioHost.here?save(true,true):open(true),undo:()=>travel(true),redo:()=>travel(false)};
async function latestProjects(){
    const entries=await database('list');
    const latest=new Map();
    for(const entry of entries){
        if(!entry.libraryId||entry.kind==='snapshot')continue;
        if(!latest.has(entry.libraryId)||entry.date>latest.get(entry.libraryId).date)
            latest.set(entry.libraryId,entry);
    }
    return latest;
}
window.studioProjects={...commands,states:()=>({past:[...history],now:current,next:[...future].reverse()}),go:n=>n?travel(n<0,Math.abs(n)):null,steps:()=>history.length,capture,changed,loaded,flush,relink,latestProjects,openEntry,
    identity:()=>({libraryId,projectName}),readSettings:key=>database('get',key)};
for(const [id,action] of Object.entries({wsName:'open',wsSave:'save',wsUndo:'undo',wsRedo:'redo'}))$(id).onclick=commands[action];
document.addEventListener('visibilitychange',()=>{if(document.hidden)flush();});
window.addEventListener('pagehide',flush);
try{saved=current=capture();}catch{}
paint();
database('list').then(items=>{
    if(items.some(item=>item.kind==='draft')&&saved===current&&!timer){recovery=true;paint();}
}).catch(()=>{state='Local storage unavailable';paint();});
})();

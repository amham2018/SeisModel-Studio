// Local dataset library. Store model parameters separately from computed samples.
(()=>{
const id=s=>document.getElementById(s);
function add(parent,tag,text){
 const n=document.createElement(tag);parent.append(n);if(text)n.textContent=text;return n;
}
function action(parent,label,fn){
 const b=add(parent,'button',label);b.type='button';b.onclick=fn;return b;
}
function modal(name,title){
 const d=add(document.body,'dialog');d.id=name;d.className='studioLibrary';d.setAttribute('aria-label',title);
 const head=add(d,'div');head.className='libRow';add(head,'h2',title);action(head,'Close',()=>d.close());
 return d;
}
const library=modal('datasetLibrary','Dataset library'),menu=modal('commandMenu','Workstation commands'),viewer=modal('linkedViewer','Linked sections');
const row=add(library,'div');row.className='libRow';
const name=add(row,'input');name.placeholder='Dataset name';name.maxLength=80;name.setAttribute('aria-label','Dataset name');
const capture=action(row,'Store current run',store);
add(library,'p','Local to this browser. Backups include project settings and stored runs. Restore project opens the project state. Restore settings opens a run’s original settings. Imported grids require the original file.');
const info=add(library,'output');info.role='status';
const filters=add(library,'div');filters.className='libRow';
const query=add(filters,'input');query.type='search';query.id='datasetSearch';
query.placeholder='Find project, dataset or survey';query.setAttribute('aria-label',query.placeholder);
const domain=add(filters,'select');domain.id='datasetDomain';domain.setAttribute('aria-label','Vertical domain');
domain.add(new Option('All domains',''));domain.add(new Option('Depth','Depth'));domain.add(new Option('Time','Time'));
const totals=add(filters,'span');totals.id='libraryCount';totals.role='status';
const list=add(library,'div');
function filterRuns(){
 const terms=query.value.trim().toLowerCase().split(/\s+/);
 let count=0,bytes=0;
 for(const group of list.querySelectorAll('details')){
  let visible=false;
  for(const section of group.querySelectorAll('section')){
   section.hidden=(domain.value&&domain.value!==section.dataset.domain)||!terms.every(t=>section.dataset.keywords.includes(t));
   if(!section.hidden){visible=true;count++;bytes+=Number(section.dataset.bytes)}
  }
  group.hidden=!visible;
 }
 totals.textContent=count+' '+(count===1?'run':'runs')+' / '+(bytes/1048576).toFixed(2)+' MiB samples';
}
query.oninput=domain.onchange=filterRuns;
let db;
function database(){
 return db??=new Promise((resolve,reject)=>{
  const request=indexedDB.open('seismodel.datasets',2);
  request.onupgradeneeded=()=>{for(const s of ['records','samples','projects'])if(!request.result.objectStoreNames.contains(s))request.result.createObjectStore(s)};
  request.onerror=()=>reject(request.error);
  request.onblocked=()=>info.textContent='Close older SeisModel tabs to finish the library upgrade.';
  request.onsuccess=()=>{
   request.result.onversionchange=()=>{request.result.close();db=null};
   resolve(request.result);
  };
 });
}
async function write(record,arr){
 const conn=await database();
 return new Promise((resolve,reject)=>{
  const tx=conn.transaction(['records','samples','projects'],'readwrite');
  tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  if(arr===null){
   for(const s of ['records','samples'])tx.objectStore(s).delete(record.key);
   const {libraryId}=JSON.parse(record.settings);
   if(libraryId){
    const remaining=tx.objectStore('records').openCursor();
    remaining.onsuccess=()=>{
     const cursor=remaining.result;
     if(!cursor)tx.objectStore('projects').delete(libraryId);
     else if(JSON.parse(cursor.value.settings).libraryId!==libraryId)cursor.continue();
    };
   }
  }
  else{if(arr)tx.objectStore('samples').put(arr,record.key);tx.objectStore('records').put(record,record.key)}
 });
}
async function read(key,store='samples'){
 const conn=await database();
 return new Promise((resolve,reject)=>{
  const req=key?conn.transaction(store).objectStore(store).get(key):conn.transaction('records').objectStore('records').getAll();
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 });
}
const error=e=>info.textContent=e.message||'Local storage unavailable';
function current(){
 if(!D||busy||liveDirty)throw Error('Generate an up-to-date model first.');
 return D;
}
async function store(){
 capture.disabled=true;
 try{
  const {arr,c}=current();
  if(arr.byteLength>256*1024*1024)throw Error('Above the 256 MiB local limit. Use data export.');
  studioCheckAllocation(arr.byteLength,'Local dataset',[D]);
  const settings=studioProjects.capture();
  const created=new Date().toISOString();
  const record={key:crypto.randomUUID?.()||crypto.getRandomValues(new Uint32Array(4)).join('-'),created,version:id('studioBuildVersion').textContent,
   name:name.value.trim()||JSON.parse(settings).projectName+' / '+created.slice(11,19),settings,
   c:Object.fromEntries(['nx','ny','ns','nout','domain','dt','dz','dx','dy','dim','x0','y0','il','xl','step','az','modelMethod','freq','seed'].map(k=>[k,c[k]])),
   bytes:arr.byteLength};
  if(c.regional)record.c.regional={zone:c.regional.zone,south:c.regional.south};
  await write(record,arr.slice());name.value='';info.textContent='Stored '+record.name;await refresh();
 }catch(e){error(e)}finally{capture.disabled=false}
}
async function refresh(){
 try{
  const records=await read();
  const current=studioProjects.identity();
  const latest=await studioProjects.latestProjects().catch(()=>new Map());
  list.replaceChildren();
  if(!records.length)add(list,'p','No stored runs yet.');
  const groups=new Map();
  for(const r of records.sort((a,b)=>b.created.localeCompare(a.created))){
   const metadata=JSON.parse(r.settings),project=metadata.libraryId||'legacy:'+metadata.projectName;
   if(!groups.has(project)){
    const group=add(list,'details');group.open=true;
    const active=project===current.libraryId;
    const recent=latest.get(project);
    const imported=await read(project,'projects');
    const useRecent=recent&&recent.date>=Math.max(imported?.date||0,Date.parse(r.created));
    const useImported=imported&&imported.date>=Date.parse(r.created);
    const title=active?current.projectName:useRecent?recent.name:useImported?imported.name:metadata.projectName;
    add(group,'summary',title+' / '+(metadata.libraryId?.slice(0,8)||'Legacy'));
    async function settings(){
     if(active){
      const text=studioProjects.capture();
      if(JSON.parse(text).libraryId!==project)throw Error('Project changed. Reopen the library.');
      return text;
     }
     if(!useRecent)return useImported?imported.settings:r.settings;
     const text=await studioProjects.readSettings(recent.key);
     if(!text||JSON.parse(text).libraryId!==project)throw Error('Project changed. Reopen the library.');
     return text;
    }
    action(group,'Back up project',async()=>{
     try{
      const text=await settings();
      await backup(records.filter(item=>{
       const m=JSON.parse(item.settings);return (m.libraryId||'legacy:'+m.projectName)===project;
      }),text);
     }catch(e){error(e)}
    });
    if(!active)action(group,'Restore project',async()=>{
     try{
      if(await ask('Restore '+title+'? Save unsaved work first.')&&await studioApplyProject(await settings()))library.close();
     }catch(e){error(e)}
    });
    groups.set(project,group);
   }
   const item=add(groups.get(project),'section'),c=r.c;
   add(item,'strong',r.name);
   const unit=c.domain==='Depth'?' m':' ms',interval=verticalStep(c);
   const extent=(base,count)=>base+'–'+(base+(count-1)*c.step);
   const fields=[
    [c.dim,c.modelMethod,c.domain,metadata.structure].filter(Boolean).join(' / '),
    'IL '+extent(c.il,c.ny)+' / XL '+extent(c.xl,c.nx)+' / Bin '+c.dx+(c.ny>1?' × '+c.dy:'')+' m',
    c.ns+' samples / '+interval+unit+' interval / 0–'+Number(((c.ns-1)*interval).toFixed(5))+unit,
    [r.version,r.created.slice(0,19)+' UTC',(r.bytes/1048576).toFixed(2)+' MiB','Seed '+c.seed].join(' / ')
   ];
   add(item,'p',fields.join('\n')).className='runMetadata';
   item.dataset.domain=c.domain;item.dataset.bytes=r.bytes;
   item.dataset.keywords=[item.parentElement.querySelector('summary').textContent,r.name,...fields].join(' ').toLowerCase();
   const buttons=add(item,'div');buttons.className='libRow';
   const cmd=(label,fn)=>action(buttons,label,async()=>{try{await fn()}catch(e){error(e)}});
   async function data(){
    studioCheckAllocation(r.bytes,'Recall dataset',[D]);
    const arr=await read(r.key);if(arr?.byteLength!==r.bytes)throw Error('Samples unavailable');
    return {arr,c};
   }
   cmd('Inspect',async()=>openViews(await data(),r.name));
   cmd('Compare',async()=>{
    if(c.nout!==1)throw Error('Comparison requires one trace per bin.');
    studioLabSources.retain(r.name,studioLabSources.cached(r.key)||await data(),r.key);library.close();studioComparison.open();
   });
   if(studioLabSources.cached(r.key))cmd('Unload comparison',async()=>{studioLabSources.release(r.key);await refresh()});
   cmd('Restore settings',async()=>{
    if(await ask('Replace current settings with '+r.name+'? Save unsaved work first.')&&await studioApplyProject(r.settings))library.close();
   });
   cmd('Rename',async()=>{const n=(await ask('Dataset name',r.name))?.trim();if(n){r.name=n.slice(0,80);await write(r);await refresh()}});
   cmd('Settings JSON',()=>download('settings.json',[r.settings],'application/json'));
   cmd('Float32 samples',async()=>download('samples.f32',[(await data()).arr]));
   cmd('Delete',async()=>{if(await ask('Delete local dataset '+r.name+'?')){await write(r,null);studioLabSources.release(r.key);await refresh()}});
  }
  filterRuns();
 }catch(e){error(e)}
}
function ask(message,value){
 return new Promise(resolve=>{
  const d=modal('libraryPrompt',message),form=add(d,'form');form.method='dialog';
  const input=value===undefined?null:add(form,'input');
  if(input){input.value=value;input.maxLength=80;input.setAttribute('aria-label',message)}
  const submit=add(form,'button',input?'Rename':message.startsWith('Delete')?'Delete':'Restore');
  submit.value='accept';
  d.onclose=()=>{resolve(d.returnValue==='accept'?(input?input.value:true):null);d.remove()};
  d.showModal();input?.select();
 });
}
const picker=add(document.body,'input');picker.type='file';picker.hidden=true;picker.accept='.seispack';
action(row,'Import backup',()=>picker.click());
const limit=512*1048576;
async function digest(blob){
 if(!crypto.subtle)throw Error('Backup verification requires HTTPS or a local file.');
 const hash=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
 return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
}
async function backup(records,settings){
 const project=new Blob([settings]);
 if(project.size>48*1048576)throw Error('Project settings exceed 48 MiB.');
 studioCheckAllocation(project.size*3,'Project settings',[D]);
 const descriptor=[project.size,await digest(project)];
 const chunks=[project],manifest=[];let size=project.size;
 for(const r of records){
  const meta=new Blob([JSON.stringify({...r,key:undefined})]);
  size+=meta.size+r.bytes;
  if(size>limit||meta.size>48*1048576)throw Error('Backup exceeds the 512 MiB package or 48 MiB metadata limit.');
  studioCheckAllocation(size+2*r.bytes+meta.size,'Project backup',[D]);
  const arr=await read(r.key);
  if(arr?.byteLength!==r.bytes)throw Error('Missing samples for '+r.name);
  const chunk=new Blob([meta,arr]);
  manifest.push([meta.size,arr.byteLength,await digest(chunk)]);chunks.push(chunk);
 }
 const header=new Blob([JSON.stringify({format:'SeisPack-2',project:descriptor,manifest})]);
 if(header.size>1048576)throw Error('Too many runs for one package.');
 const prefix=new DataView(new ArrayBuffer(4));prefix.setUint32(0,header.size);
 download('project-'+records[0].key+'.seispack',[prefix.buffer,header,...chunks],'application/octet-stream');
 info.textContent='Backed up '+records.length+' stored runs. Keep original external grids separately.';
}
async function importPack(file){
 const invalid=()=>{throw Error('Invalid or damaged project backup.')};
 if(file.size>limit+1048580||file.size<5)invalid();
 const length=new DataView(await file.slice(0,4).arrayBuffer()).getUint32(0);
 if(length>1048576)invalid();
 let start=4+length;
 const {format,manifest,project}=JSON.parse(await file.slice(4,start).text());
 if(!['SeisPack-1','SeisPack-2'].includes(format)||!Array.isArray(manifest)||!manifest.length||file.size-start>limit)invalid();
 studioCheckAllocation(file.size*3,'Import backup',[D]);
 const entries=[],libraryId=crypto.getRandomValues(new Uint32Array(4)).join('-');
 let imported;
 if(format==='SeisPack-2'){
  if(!Array.isArray(project))invalid();
  const [bytes,hash]=project;
  if(!Number.isSafeInteger(bytes)||bytes<1||bytes>48*1048576||start+bytes>file.size)invalid();
  const chunk=file.slice(start,start+bytes);start+=bytes;
  if(await digest(chunk)!==hash)invalid();
  const model=JSON.parse(await chunk.text());
  normalizeProject(structuredClone(model));
  if(typeof model.projectName!=='string')invalid();
  imported={name:model.projectName,date:Date.now(),settings:JSON.stringify({...model,libraryId})};
 }
 for(const [m,n,hash] of manifest){
  if(!Number.isSafeInteger(m)||m<1||m>48*1048576||!Number.isSafeInteger(n)||n<4||n>256*1048576||n%4||start+m+n>file.size)invalid();
  const chunk=file.slice(start,start+m+n);start+=m+n;
  if(await digest(chunk)!==hash)invalid();
  const r=JSON.parse(await chunk.slice(0,m).text()),c=r.c;
  const settings=JSON.parse(r.settings);
  normalizeProject(structuredClone(settings));
  if(typeof settings.projectName!=='string'||typeof r.name!=='string'||typeof r.created!=='string'||typeof r.version!=='string'||
     ![c.nx,c.ny,c.ns,c.nout].every(v=>Number.isSafeInteger(v)&&v>0)||4*c.nx*c.ny*c.ns*c.nout!==n||r.bytes!==n||
     ![c.il,c.xl,c.step,verticalStep(c)].every(Number.isFinite)||verticalStep(c)<=0)invalid();
  r.settings=JSON.stringify({...settings,libraryId});r.key=crypto.getRandomValues(new Uint32Array(4)).join('-');
  const arr=new Float32Array(await chunk.slice(m).arrayBuffer());
  if(!arr.every(Number.isFinite))invalid();
  entries.push([r,arr]);
 }
 if(start!==file.size)invalid();
 const conn=await database();
 await new Promise((resolve,reject)=>{
  const tx=conn.transaction(['records','samples','projects'],'readwrite');
  tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  try{
   if(imported)tx.objectStore('projects').add(imported,libraryId);
   for(const [r,arr] of entries){
    tx.objectStore('records').add(r,r.key);tx.objectStore('samples').add(arr,r.key);
   }
  }catch(e){tx.abort();reject(e)}
 });
 await refresh();info.textContent='Imported '+entries.length+' runs as a separate project.';
}
picker.onchange=async()=>{
 const file=picker.files[0];picker.value='';
 if(file)try{await importPack(file)}catch(e){error(e)}
};

function openLibrary(){query.value=domain.value='';library.showModal();info.textContent='';refresh()}
const tools=add(viewer,'div');tools.className='libRow';
const zoom=add(tools,'select');zoom.setAttribute('aria-label','Vertical zoom');
for(const k of [1,2,4,8,16,32])zoom.add(new Option('Vertical '+k+'×',k));
zoom.onchange=drawViews;
action(tools,'Reset view',()=>{zoom.value='1';drawViews()});
const scale=add(tools,'span');scale.className='libScale';
const readout=add(viewer,'output');readout.role='status';
const grid=add(viewer,'div');grid.className='libGrid';
let source,label,x,y,z,peak,start,count;
const panels=['Inline','Crossline','Horizontal slice','Trace'].map((title,i)=>{
 const box=add(grid,'div');add(box,'strong',title);
 const cv=add(box,'canvas');cv.tabIndex=0;cv.setAttribute('aria-label',title+' / click or use arrow keys');
 cv.onclick=e=>{
  const {cols,rows,value}=section(i);
  const [u,v]=sectionPick(cv,e,cols,rows,value);
  if(i===0||i===2)x=u;
  if(i===1)y=u;
  if(i===2)y=v;else z=start+v;
  drawViews();
 };
 cv.onkeydown=e=>{
  const a=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft'),b=Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp');
  if(!a&&!b)return;e.preventDefault();
  if(i===1)y+=a;else x+=a;
  if(i===2)y+=b;else z+=b;
  drawViews();
 };
 return cv;
});
function openViews(data,title){
 if(data.c.nout!==1)throw Error('Linked sections require one trace per bin.');
 source=data;label=title;const {nx,ny,ns}=data.c;
 x=nx>>1;y=ny>>1;z=ns>>1;peak=0;
 for(let j=0;j<data.arr.length;j++)peak=Math.max(peak,Math.abs(data.arr[j]));
 peak=peak||1;zoom.value='1';
 grid.classList.toggle('lineOnly',ny===1);
 for(const i of [1,2])panels[i].parentElement.hidden=ny===1;
 viewer.showModal();drawViews();
}
viewer.onclose=()=>{if(!viewer.open)source=null};
new ResizeObserver(()=>{if(viewer.open&&source)drawViews()}).observe(grid);
const look=studioLook(()=>{if(source)drawViews()});
panels.forEach((cv,i)=>studioDisplays.add(cv,{name:['Inline','Crossline','Slice','Trace'][i],fields:look.fields}));
function section(i){
 const {arr,c:{nx,ny,ns}}=source;
 const cols=i===1?ny:i===3?1:nx,rows=i===2?ny:count;
 const value=k=>{
  const u=Math.floor(k/rows),v=k%rows;
  const a=i===1||i===3?x:u,b=i===1?u:i===2?v:y;
  return arr[(b*nx+a)*ns+(i===2?z:start+v)];
 };
 return {cols,rows,value};
}
function drawViews(){
 const lut=look.lut,gain=look.scale,size=Math.abs(gain),end=((peak||1)/size).toPrecision(4);
 scale.textContent=lut?look.palette+(gain<0?', reversed':'')+'  /  −'+end+' to +'+end:(gain<0?'Red −':'Blue −')+end+'  /  White 0  /  '+(gain<0?'Blue +':'Red +')+end;
 const {arr,c}=source,{nx,ny,ns}=c;
 const clamp=(j,n)=>Math.max(0,Math.min(n-1,j));
 x=clamp(x,nx);y=clamp(y,ny);z=clamp(z,ns);
 count=Math.ceil(ns/Number(zoom.value));start=clamp(z-(count>>1),ns-count+1);
 const sample=(a,b,t)=>arr[(b*nx+a)*ns+t];
 const unit=c.domain==='Depth'?' m':' ms',coord=t=>(t*verticalStep(c)).toFixed(2);
 const il=c.il+y*c.step,xl=c.xl+x*c.step;
 readout.textContent=label+' / IL '+il+' / XL '+xl+' / '+coord(z)+unit+' / Amplitude '+sample(x,y,z).toPrecision(5)+' / '+(ny===1?'2D line / ':'')+'Click or use arrows';
 panels.forEach((cv,i)=>{
  if(cv.parentElement.hidden)return;
  const dpr=Math.min(devicePixelRatio||1,3);
  const w=Math.max(1,Math.round(cv.clientWidth*dpr)),h=Math.max(1,Math.round(cv.clientHeight*dpr));
  if(cv.width!==w)cv.width=w;if(cv.height!==h)cv.height=h;
  const g=cv.getContext('2d');
  const xx=i===1?y:x,yy=i===2?y:z-start;
  const {cols:n,rows:m,value}=section(i);
  const range=coord(start)+'–'+coord(start+count-1)+unit;
  const xs='XL '+c.xl+'–'+(c.xl+(nx-1)*c.step),ys='IL '+c.il+'–'+(c.il+(ny-1)*c.step);
  cv.previousElementSibling.textContent=[
   'Inline '+il+' / '+xs+' / '+range,'Crossline '+xl+' / '+ys+' / '+range,
   'Slice '+coord(z)+unit+' / '+xs+' / '+ys,'Trace / '+range+' / ±'+peak.toPrecision(4)
  ][i];
  if(i===3){
   const css=getComputedStyle(document.documentElement);g.fillStyle=css.getPropertyValue('--panel').trim();g.fillRect(0,0,w,h);
   g.strokeStyle=studioSeries()[0];g.lineWidth=dpr;g.beginPath();
   // Draw every sample, including extrema sharing a pixel row.
   for(let j=0;j<count;j++)g.lineTo(w*(.5+.46*Math.max(-1,Math.min(1,sample(x,y,start+j)*gain/peak))),(j+.5)*h/count);
   g.stroke();
  }else{
   const img=g.createImageData(w,h),p=img.data;
   for(let j=0;j<h;j++){
    for(let k=0;k<w;k++){
     const strongest=value(sectionPeakIndex(k,j,w,h,n,m,value));
     const v=Math.max(-1,Math.min(1,strongest*gain/peak)),q=255-Math.min(255,Math.abs(v)*255),o=(j*w+k)*4;
     if(lut){const c=3*Math.round(127.5+127.5*v);p[o]=lut[c];p[o+1]=lut[c+1];p[o+2]=lut[c+2];p[o+3]=255;continue}
     p[o]=v>0?255:q;p[o+1]=q;p[o+2]=v<0?255:q;p[o+3]=255;
    }
   }
   g.putImageData(img,0,0);
  }
  g.fillStyle='rgba(0,133,104,.68)';if(i!==3)g.fillRect(Math.floor(sectionCenter(xx,n,w)*w),0,2*dpr,h);
  g.fillRect(0,Math.floor(sectionCenter(yy,m,h)*h),w,2*dpr);
 });
}
const actions=[
 ['Project',[['Projects and recovery','wsName'],['Open project','workflowLoad'],['Save project','wsSave'],['Dataset library',openLibrary],['Export data',()=>studioShell.step(4)]]],
 ['View',[['Linked sections',()=>openViews(current(),'Current run')],['Side by side',()=>studioShell.layout('split')],['Stacked',()=>studioShell.layout('stack')],['3D and sections',()=>studioSpace.open('trio')],['3D only',()=>studioSpace.open('space')],['Display settings','wsPreferences']]],
 ['Analysis',[['Processing',()=>studioShell.step(6)],['Interpretation',()=>studioShell.step(9)],['Compare runs','wsCompare'],['Advanced QC','openQuality'],['Activity','wsActivity'],['Help','studioHelpTab']]]
];
function execute(fn){
 try{if(typeof fn==='string')id(fn).click();else fn()}catch(e){alert(e.message)}
}
const commands=add(menu,'div');commands.className='libCommands';
for(const [title,entries] of actions){
 const group=add(commands,'div');add(group,'h3',title);
 for(const [name,fn] of entries){
  const b=action(group,name,()=>{menu.close();execute(fn)});
  if(['Processing','Interpretation','Export data'].includes(name))b.dataset.inspired='1';
 }
}
const launcher=action(id('wsFiles'),'☰',()=>{
 for(const b of commands.querySelectorAll('[data-inspired]'))b.disabled=document.body.dataset.modelingWorkflow==='regional';
 menu.showModal();
});
launcher.id='wsCommands';launcher.title='Workstation menu';launcher.setAttribute('aria-label',launcher.title);launcher.setAttribute('aria-haspopup','dialog');
for(const [name,fn] of [actions[0][1][3],actions[1][1][0]]){
 const b=action(id('wsResults'),name,()=>execute(fn));b.title=name;
 b.prepend(id(name==='Dataset library'?'wsModelName':'wsVolume').querySelector('svg').cloneNode(true));
}
})();

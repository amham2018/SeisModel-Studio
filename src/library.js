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
add(library,'p','Local to this browser. Export settings and samples separately for backup. Restore replaces current settings. Imported grids require the original file.');
const info=add(library,'output');info.role='status';
const list=add(library,'div');
let db;
function database(){
 return db??=new Promise((resolve,reject)=>{
  const request=indexedDB.open('seismodel.datasets',1);
  request.onupgradeneeded=()=>{for(const s of ['records','samples'])request.result.createObjectStore(s)};
  request.onerror=()=>reject(request.error);
  request.onsuccess=()=>resolve(request.result);
 });
}
async function write(record,arr){
 const conn=await database();
 return new Promise((resolve,reject)=>{
  const tx=conn.transaction(['records','samples'],'readwrite');
  tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  if(arr===null){for(const s of ['records','samples'])tx.objectStore(s).delete(record.key)}
  else{if(arr)tx.objectStore('samples').put(arr,record.key);tx.objectStore('records').put(record,record.key)}
 });
}
async function read(key){
 const conn=await database();
 return new Promise((resolve,reject)=>{
  const req=key?conn.transaction('samples').objectStore('samples').get(key):conn.transaction('records').objectStore('records').getAll();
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
   name:name.value.trim()||JSON.parse(settings).projectName+' · '+created.slice(11,19),settings,
   c:Object.fromEntries(['nx','ny','ns','nout','domain','dt','dz','dx','dy','dim','x0','y0','il','xl','step','az','modelMethod','freq','seed'].map(k=>[k,c[k]])),
   bytes:arr.byteLength};
  if(c.regional)record.c.regional={zone:c.regional.zone,south:c.regional.south};
  await write(record,arr.slice());name.value='';info.textContent='Stored '+record.name;await refresh();
 }catch(e){error(e)}finally{capture.disabled=false}
}
async function refresh(){
 try{
  const records=await read();list.replaceChildren();
  if(!records.length)add(list,'p','No stored runs yet.');
  const groups=new Map();
  for(const r of records.sort((a,b)=>b.created.localeCompare(a.created))){
   const project=JSON.parse(r.settings).projectName;
   if(!groups.has(project)){const group=add(list,'details');group.open=true;add(group,'summary',project);groups.set(project,group)}
   const item=add(groups.get(project),'section'),c=r.c;
   add(item,'strong',r.name);
   add(item,'p',[r.version,r.created.slice(0,19)+' UTC',c.modelMethod,c.domain,[c.nx,c.ny,c.ns].join(' × '),(r.bytes/1048576).toFixed(2)+' MiB','Seed '+c.seed].join(' · '));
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
    studioLabSources.retain(r.name,await data());library.close();studioComparison.open();
   });
   cmd('Restore settings',async()=>{
    if(confirm('Replace current settings with '+r.name+'? Save unsaved work first.')&&await studioApplyProject(r.settings))library.close();
   });
   cmd('Rename',async()=>{const n=prompt('Dataset name',r.name)?.trim();if(n){r.name=n.slice(0,80);await write(r);await refresh()}});
   cmd('Settings JSON',()=>download('settings.json',[r.settings],'application/json'));
   cmd('Float32 samples',async()=>download('samples.f32',[(await data()).arr]));
   cmd('Delete',async()=>{if(confirm('Delete local dataset '+r.name+'?')){await write(r,null);await refresh()}});
  }
 }catch(e){error(e)}
}
function openLibrary(){library.showModal();info.textContent='';refresh()}
const readout=add(viewer,'output');readout.role='status';
const grid=add(viewer,'div');grid.className='libGrid';
let source,label,x,y,z,peak;
const panels=['Inline','Crossline','Horizontal slice','Trace'].map((title,i)=>{
 const box=add(grid,'div');add(box,'strong',title);
 const cv=add(box,'canvas');cv.width=640;cv.height=320;cv.tabIndex=0;cv.setAttribute('aria-label',title+' · click or use arrow keys');
 cv.onclick=e=>{
  const {nx,ny,ns}=source.c;
  const pos=(v,n)=>Math.min(n-1,Math.floor(v*n));
  const u=e.offsetX/cv.clientWidth,v=e.offsetY/cv.clientHeight;
  if(i===0||i===2)x=pos(u,nx);
  if(i===1)y=pos(u,ny);
  if(i===2)y=pos(v,ny);else z=pos(v,ns);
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
 x=nx>>1;y=ny>>1;z=ns>>1;peak=1e-12;
 const stride=Math.max(1,Math.floor(data.arr.length/100000));
 for(let j=0;j<data.arr.length;j+=stride)peak=Math.max(peak,Math.abs(data.arr[j]));
 viewer.showModal();drawViews();
}
viewer.onclose=()=>source=null;
function drawViews(){
 const {arr,c}=source,{nx,ny,ns}=c;
 const clamp=(j,n)=>Math.max(0,Math.min(n-1,j));
 x=clamp(x,nx);y=clamp(y,ny);z=clamp(z,ns);
 const sample=(a,b,t)=>arr[(b*nx+a)*ns+t];
 readout.textContent=label+' · IL '+(c.il+y*c.step)+' · XL '+(c.xl+x*c.step)+' · '+(z*verticalStep(c)).toFixed(2)+(c.domain==='Depth'?' m':' ms')+' · Amplitude '+sample(x,y,z).toPrecision(5)+' · '+(ny===1?'2D line · ':'')+'Click or use arrows';
 panels.forEach((cv,i)=>{
  const g=cv.getContext('2d'),w=cv.width,h=cv.height;
  const xx=i===1?y:x,yy=i===2?y:z,n=i===1?ny:nx,m=i===2?ny:ns;
  g.fillStyle='#101926';g.fillRect(0,0,w,h);
  if(i===3){
   g.strokeStyle='#84cdff';g.beginPath();
   for(let j=0;j<h;j++)g.lineTo(w*(.5+.46*sample(x,y,Math.floor(j*ns/h))/peak),j);
   g.stroke();
  }else{
   const img=g.createImageData(w,h),p=img.data;
   for(let j=0;j<h;j++)for(let k=0;k<w;k++){
    const a=Math.floor(k*n/w),b=Math.floor(j*m/h);
    const v=sample(i===1?x:a,i===1?a:i===2?b:y,i===2?z:b)/peak;
    const q=255-Math.min(255,Math.abs(v)*255),o=(j*w+k)*4;
    p[o]=v>0?255:q;p[o+1]=q;p[o+2]=v<0?255:q;p[o+3]=255;
   }
   g.putImageData(img,0,0);
  }
  g.fillStyle='#008568';if(i!==3)g.fillRect((xx+.5)*w/n,0,2,h);
  g.fillRect(0,(yy+.5)*h/m,w,2);
 });
}
const actions=[
 ['Project',[['Projects and recovery','wsName'],['Open project','workflowLoad'],['Save project','wsSave'],['Dataset library',openLibrary],['Export data',()=>studioShell.step(4)]]],
 ['View',[['Linked sections',()=>openViews(current(),'Current run')],['Side by side',()=>studioShell.layout('split')],['Stacked',()=>studioShell.layout('stack')],['3D survey','openVolume'],['Display settings','wsPreferences']]],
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

/* Data on the disk of this computer. Every model and every run is kept as files in the private storage of the browser,
   and read in parts when it is shown, so that the list may be much larger than the memory. */
const studioStore=window.studioStore=(()=>{
'use strict';
const ROOM='seismodel-data',FOLDERS={velocity:'Earths, P velocity',seismic:'Seismic of the model',shots:'Shots',shots3:'3D shots',parts:'Shot in its parts',loss:'Lost above the target',equation:'Equation shots',image:'Prestack line',processed:'Processed seismic',inversion:'Inversion',reservoir:'Reservoir, 4D',field:'Field survey',network:'Networks'};
const list=[],rest=ms=>new Promise(r=>setTimeout(r,ms||0)),changed=()=>document.dispatchEvent(new Event('studio-store'));let dir=null,disk=false,auto=true,full=false,last='',timer=0,work=Promise.resolve(),seq=0,limit=3e8;
try{auto=localStorage.getItem('seismodel.store')!=='off'}catch{}
const ready=(async()=>{
 try{dir=await (await navigator.storage.getDirectory()).getDirectoryHandle(ROOM,{create:true});const q=await navigator.storage.estimate();limit=Math.min(2e10,.6*(q.quota||1e9));const names=[];for await(const [n] of dir.entries())names.push(n);disk=true;
  for(const n of names)if(n.endsWith('.json'))try{const it=JSON.parse(await (await (await dir.getFileHandle(n)).getFile()).text()),f=await (await dir.getFileHandle(it.id+'.f32')).getFile();if(f.size===it.bytes&&FOLDERS[it.folder]){it.blob=f;it.show=false;list.push(it)}}catch{}
  list.sort((a,b)=>a.at-b.at);
 }catch{dir=null;disk=false}
 changed();
})();
const used=()=>list.reduce((s,i)=>s+i.bytes,0);
async function file(name,data){const h=await dir.getFileHandle(name,{create:true}),w=await h.createWritable();try{await w.write(data);await w.close()}catch(e){try{await w.abort()}catch{}throw e}return h.getFile()}
// One thing after the other, so that two runs do not write at once.
function add(it,data){
 const job=work.then(async()=>{
  await ready;const bytes=data.byteLength;if(used()+bytes>limit){full=true;changed();return null}full=false;
  const {n,rows,lines=1}=it;if(n*rows*lines*4!==bytes)throw Error('The size of this data does not fit.');let peak=0,lo=Infinity,hi=-Infinity;for(let i=0;i<data.length;i++){const v=data[i];if(v>hi)hi=v;if(v<lo)lo=v;if(!(i&0xffffff)&&i)await rest()}peak=Math.max(Math.abs(lo),Math.abs(hi))||1;if(!Number.isFinite(peak)||hi===lo&&it.folder!=='velocity')return null;
  let project=null;try{const c=D?.c;if(c&&!busy&&!liveDirty){const t=studioProjects.capture();if(t.length<3e5)project=t}}catch{}
  const q={...(project?{project}:{}),...it,id:Date.now().toString(36)+'-'+(seq++)+Math.random().toString(36).slice(2,6),lines,at:Date.now(),bytes,peak,lo,hi,place:.5};
  if(disk)try{const blob=await file(q.id+'.f32',data);await file(q.id+'.json',JSON.stringify(q));q.blob=blob}catch(e){for(const end of ['.f32','.json'])try{await dir.removeEntry(q.id+end)}catch{}if(/quota|space/i.test(e.name+e.message)){full=true;changed();return null}disk=false;limit=used()+3e8}
  q.blob||=new Blob([data]);q.show=false;list.push(q);changed();return q;
 });work=job.catch(()=>{});return job;
}
async function remove(items){for(const it of items){const i=list.indexOf(it);if(i<0)continue;list.splice(i,1);if(dir)for(const end of ['.json','.f32'])try{await dir.removeEntry(it.id+end)}catch{}}full=false;changed()}
// One line of traces, read from the disk. Traces stand one after the other.
async function section(it,line=0){const size=it.n*it.rows*4,at=Math.max(0,Math.min(it.lines-1,line))*size;return new Float32Array(await it.blob.slice(at,at+size).arrayBuffer())}
/* What is kept by itself */
const title=c=>c.importGrid?.name||c.structure;
function sign(c){const q={};for(const [k,v] of Object.entries(c))if(k!=='importGrid'&&typeof v!=='function')q[k]=v;return JSON.stringify(q)+(c.importGrid?.benchmarkId||c.importGrid?.name||'')}
async function model(){
 const d=D;if(!d||!auto||busy||liveDirty)return;const {c}=d,key=sign(c);if(key===last)return;const n=c.nx*c.ny*c.ns;if(!d.arr||d.arr.length<n)return;last=key;
 const line=c.ny<2,base={earth:title(c),x:[0,(c.nx-1)*c.dx],y:[0,(c.ny-1)*c.dy],line};
 await add({...base,folder:'seismic',name:(c.wave==='Custom'?'Own wavelet':c.wave==='Ormsby'||c.wave==='Klauder'||c.wave==='Butterworth'?c.wave:Math.round(c.freq)+' Hz')+(c.noise?', '+c.noise+' % noise':'')+', '+title(c),method:c.modelMethod,n:c.nx,rows:c.ns,lines:c.ny,z:[0,(c.ns-1)*verticalStep(c)],unit:c.domain==='Time'?'ms':'m'},d.arr.subarray(0,n));
 // The earth changes less often than the seismic.
 const rock=JSON.stringify([title(c),c.importGrid?.benchmarkId,c.layers,c.relief,c.fault,c.water,c.lx,c.ly,c.dx,c.nx,c.ny,c.maxDepth,c.customBodies,c.customFaults,c.geoHistory,c.layerShape,Object.entries(c).filter(([k])=>k.startsWith('geo')||k==='seed')]);if(rock===model.rock)return;
 const nx=Math.min(c.nx,line?400:100),ny=line?1:Math.min(c.ny,40),nz=240,out=new Float32Array(nx*ny*nz);let t=performance.now();
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){if(D!==d)return;const x=Math.round(i/(nx-1)*(c.nx-1)),y=ny<2?0:Math.round(j/(ny-1)*(c.ny-1)),col=c.importGrid?{x,y,bounds:[],bodies:[]}:earthColumn(c,x,y);for(let k=0;k<nz;k++)out[(j*nx+i)*nz+k]=earthProperty('velocity',c,col,k/(nz-1)*c.maxDepth);if(performance.now()-t>9){await rest();t=performance.now()}}
 model.rock=rock;await add({...base,folder:'velocity',name:title(c),n:nx,rows:nz,lines:ny,z:[0,c.maxDepth],unit:'m',rock:true},out);
}
const KIND={wave:['shots','Shot'],waves3:['shots3','3D shot'],prestack:['image','Prestack line'],reservoir:['reservoir','Reservoir'],field:['field','Field survey']};
function result(id,panels){
 if(!auto||!KIND[id]||!panels?.length||!D)return;const [folder,what]=KIND[id],c=D.c,Lx=(c.nx-1)*c.dx,seen=new Set();
 for(const p of panels.slice(0,6)){
  if(!p||p.pixel||!(p.w>1)||!(p.h>1)||p.w*p.h>3e7)continue;const a=new Float32Array(p.w*p.h);for(let i=0;i<p.w;i++)for(let j=0;j<p.h;j++){const v=p.get(i,j);a[i*p.h+j]=Number.isFinite(v)?v:0}
  let x=[Number(p.x?.(0)),Number(p.x?.(p.w-1))],z=[Number(p.y?.(0)),Number(p.y?.(p.h-1))];const fits=x.every(Number.isFinite)&&x[1]>x[0]&&x[0]>=-.01*Lx&&x[1]<=1.01*Lx;if(!fits)x=[0,Lx];if(!z.every(Number.isFinite)||z[1]<=z[0])z=[0,p.h-1];
  const own=(p.title||what).replace(/\s+/g,' ').trim(),depth=/\bm\b|depth/i.test(p.ylabel||'')&&!/\bm?s\b|time/i.test(p.ylabel||'');if(seen.has(own))continue;seen.add(own);add({folder,name:own.slice(0,70)+', '+title(c),earth:title(c),n:p.w,rows:p.h,lines:1,x,y:[0,0],z,unit:depth?'m':'ms',line:true,loose:!fits},a).catch(()=>{});
 }
}
// Anything else that a window makes: one section of n columns with rows numbers each. rock: a velocity in m/s. Places are in m, or ms.
function keep(folder,name,{n,rows,x,z,unit='m',rock=false,plain=false},data){if(!auto||!D||!(n>1)||!(rows>1))return;const c=D.c;add({folder,name:String(name).slice(0,90)+', '+title(c),earth:title(c),n,rows,lines:1,x,y:[0,0],z,unit,line:true,...(rock?{rock:true}:{}),...(plain?{plain:true}:{})},Float32Array.from(data)).catch(()=>{})}
// Seismic after the processing workflow, on the same traces as the model.
function processed(d){if(!auto||!d?.c||!d.arr)return;const c=d.c,n=c.nx*c.ny*c.ns;if(d.arr.length<n)return;add({folder:'processed',name:'Processed, '+title(c),earth:title(c),n:c.nx,rows:c.ns,lines:c.ny,x:[0,(c.nx-1)*c.dx],y:[0,(c.ny-1)*c.dy],z:[0,(c.ns-1)*verticalStep(c)],unit:c.domain==='Time'?'ms':'m',line:c.ny<2},d.arr.slice(0,n)).catch(()=>{})}
document.addEventListener('seismodel-generated',()=>{clearTimeout(timer);timer=setTimeout(()=>model().catch(()=>{}),3000)});
// A stored section as a panel, for the seismic window.
async function panel(it){const a=await section(it,Math.round(it.place*(it.lines-1))),{n,rows,x,z}=it;return {title:it.name,w:n,h:rows,get:(i,j)=>a[i*rows+j],x:i=>x[0]+i*(x[1]-x[0])/(n-1),y:j=>z[0]+j*(z[1]-z[0])/(rows-1),xlabel:'Distance (m)',ylabel:it.unit==='ms'?'Time (ms)':'Depth (m)',lo:it.rock||it.plain?it.lo:-it.peak,hi:it.rock||it.plain?it.hi:it.peak,...(it.rock||it.plain?{color:t=>[...velocityColor(1500+4000*Math.max(0,Math.min(1,t)))].slice(0,3)}:{})}}
const open=async it=>studioResults.send(it.name,[await panel(it)],it.id);
return {add,keep,processed,remove,section,open,panel,result,save:()=>{last='';return model()},list,FOLDERS,ready,used,get disk(){return disk},get full(){return full},get limit(){return limit},get auto(){return auto},set auto(v){auto=v;try{localStorage.setItem('seismodel.store',v?'on':'off')}catch{}if(v)model().catch(()=>{})}};
})();

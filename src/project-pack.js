// Project file with its imported grid: gzip of an 8-byte mark, the header length, a JSON header and the samples of each array.
const studioProjectPack=(()=>{
'use strict';
const mark='SEISPRJ1',limit=1<<30,squeeze=(parts,stream)=>new Response(new Blob(parts).stream().pipeThrough(stream));
const arrays=g=>Object.entries(g).filter(([,v])=>v instanceof Float32Array||v instanceof Uint8Array).map(([k,v])=>[k,v instanceof Uint8Array?Float32Array.from(v):v]);
async function write(text,grid){
 const list=arrays(grid),own=Object.fromEntries(Object.entries(grid).filter(([,v])=>v===null||['string','number','boolean'].includes(typeof v)));
 const head=new TextEncoder().encode(JSON.stringify({project:text,grid:own,arrays:list.map(([name,v])=>({name,length:v.length}))})),front=new Uint8Array(12);
 front.set(new TextEncoder().encode(mark));new DataView(front.buffer).setUint32(8,head.length,true);
 const total=12+head.length+list.reduce((a,[,v])=>a+v.byteLength,0);if(total>limit)throw Error('The grid is too large for a project file. Save the project JSON and keep the grid file.');
 return squeeze([front,head,...list.map(([,v])=>v)],new CompressionStream('gzip')).blob();
}
// Unpacks to a fixed limit, so that a small damaged file cannot fill the memory.
async function read(file){
 const parts=[];let size=0,need=limit;
 const reader=file.stream().pipeThrough(new DecompressionStream('gzip')).getReader();
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>need)throw Error('too large');parts.push(value);if(size%67108864<value.length)studioCheckAllocation(size*2,'Project import')}}
 catch(e){reader.cancel().catch(()=>{});throw Error(e.message==='too large'?'The project file is larger than 1 GiB.':/memory|allocation/i.test(e.message)?e.message:'The project file is damaged or incomplete.')}
 const all=new Uint8Array(size);let at=0;for(const p of parts){all.set(p,at);at+=p.length}
 const bad=()=>Error('The project file is damaged or incomplete.');
 if(size<12||new TextDecoder().decode(all.subarray(0,8))!==mark)throw Error('This is not a SeisModel Studio project file.');
 const n=new DataView(all.buffer).getUint32(8,true);if(12+n>size)throw bad();
 let head;try{head=JSON.parse(new TextDecoder().decode(all.subarray(12,12+n)))}catch{throw bad()}
 const grid={},{nx,ny,nz,dz,rho}=head.grid||{};
 if(![nx,ny,nz].every(v=>Number.isSafeInteger(v)&&v>0)||nx<2||nz<2||!(dz>0)||!(rho>0)||!Array.isArray(head.arrays)||typeof head.project!=='string')throw bad();
 for(const [k,v] of Object.entries(head.grid))if(v===null||['string','number','boolean'].includes(typeof v))grid[k]=v;
 at=12+n;
 for(const {name,length} of head.arrays){
  if(!['values','rhoValues','vsValues','epsValues','deltaValues','dipValues','rocks'].includes(name)||length!==nx*ny*nz||at+4*length>size)throw bad();
  const a=new Float32Array(all.buffer.slice(at,at+4*length)),positive=name==='values'||name==='rhoValues';at+=4*length;
  for(const v of a)if(!Number.isFinite(v)||positive&&!(v>0))throw bad();
  grid[name]=name==='rocks'?Uint8Array.from(a):a;
 }
 if(!grid.values||at!==size)throw bad();
 return {text:head.project,grid};
}
return {write,read};
})();

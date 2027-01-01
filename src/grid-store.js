/* Earths that are grids: changed by words, drawn, built from a section or loaded. The recent ones stay in memory and on the disk of
   this computer, so that undo, the history, the saved data and the draft of yesterday find them again without the file. */
const studioGrids=window.studioGrids=(()=>{
'use strict';
const ROOM='seismodel-grids',MOST=30,ROOMY=1.5e9,near=new Map();let dir=null,work=Promise.resolve();
const ready=(async()=>{try{dir=await (await navigator.storage.getDirectory()).getDirectoryHandle(ROOM,{create:true})}catch{dir=null}})(),bytes=g=>Object.values(g).reduce((a,v)=>a+(v?.byteLength||0),0),safe=s=>typeof s==='string'&&/^[a-z0-9-]{8,64}$/i.test(s);
function stamp(g){if(!safe(g.stamp))g.stamp=crypto.randomUUID();return g.stamp}
function keep(g){
 if(!g||g.benchmarkId)return;const id=stamp(g),fresh=!near.has(id);near.delete(id);near.set(id,g);let sum=0;const list=[...near].reverse();list.forEach(([k,v],i)=>{sum+=bytes(v);if(i>0&&(i>=12||sum>4e8))near.delete(k)});
 if(fresh&&bytes(g)<2e8)work=work.then(()=>disk(id,g)).catch(()=>{});
}
async function disk(id,g){
 await ready;if(!dir)return;const name=id+'.pack';try{await dir.getFileHandle(name);return}catch{}const blob=await studioProjectPack.write('',g),h=await dir.getFileHandle(name,{create:true}),w=await h.createWritable();try{await w.write(blob);await w.close()}catch(e){try{await w.abort()}catch{}await dir.removeEntry(name).catch(()=>{});throw e}
 const all=[];for await(const [n,f] of dir.entries())if(f.kind==='file'){const q=await f.getFile();all.push([n,q.lastModified,q.size])}all.sort((a,b)=>b[1]-a[1]);let sum=0;for(const [i,[n,,size]] of all.entries()){sum+=size;if(i&&(i>=MOST||sum>ROOMY))await dir.removeEntry(n).catch(()=>{})}
}
async function find(id){if(!safe(id))return null;if(near.has(id))return near.get(id);await ready;await work;if(!dir)return null;try{const {grid}=await studioProjectPack.read(await (await dir.getFileHandle(id+'.pack')).getFile());near.set(id,grid);return grid}catch{return null}}
return {stamp,keep,find,near};
})();

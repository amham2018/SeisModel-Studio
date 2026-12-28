// Runs transform operators over a survey. Only the lines in progress are copied, one per worker.
function stageFx(op){return advancedFx.has(op)?advancedFx:panelFx.has(op)?panelFx:null;}
function openPanelPool(count){
 const waiting=new Map(),queue=[];let workers=[],next=0,url='',closed=false;
 const local=async({k,a,p,m})=>{await new Promise(r=>setTimeout(r,0));return panelFx.run(k,a,p,m);};
 const fail=error=>{for(const w of waiting.values())w.reject(error);for(const w of queue)w.reject(error);waiting.clear();queue.length=0;};
 if(typeof Worker==='function'){
  url=URL.createObjectURL(new Blob([transformProcessingLibrary.toString()+';const lib=transformProcessingLibrary();self.onmessage=({data:d})=>{try{const b=lib.run(d.k,d.a,d.p,d.m);self.postMessage({id:d.id,b},[b.buffer]);}catch(e){self.postMessage({id:d.id,error:e.message});}};'],{type:'text/javascript'}));
  workers=Array.from({length:count},()=>{const w=new Worker(url);w.onmessage=({data:d})=>{const job=waiting.get(d.id);waiting.delete(d.id);w.busy=false;pump();if(job)d.error?job.reject(Error(d.error)):job.resolve(d.b);};w.onerror=e=>fail(Error(e.message||'Processing worker failed'));return w;});
 }
 function pump(){for(const w of workers)if(!w.busy&&queue.length){const {resolve,reject,...job}=queue.shift(),id=++next;waiting.set(id,{resolve,reject});w.busy=true;w.postMessage({id,...job},[job.a.buffer]);}}
 return {size:Math.max(1,count),
  call(k,a,p,m){if(closed)return Promise.reject(Error('Processing cancelled'));if(!workers.length)return local({k,a,p,m});return new Promise((resolve,reject)=>{queue.push({k,a,p,m,resolve,reject});pump();});},
  close(){closed=true;for(const w of workers)w.terminate();if(url)URL.revokeObjectURL(url);fail(Error('Processing cancelled'));}};
}
// Interval velocity against two-way time, averaged over a line of the earth model.
function panelVelocity(c,pass,i){
 const sum=new Float64Array(c.ns),picks=9,step=5;
 for(let q=0;q<picks;q++){const k=Math.round((pass.n-1)*(q+.5)/picks),col=pass.kind==='inline'?earthColumn(c,k,i):earthColumn(c,i,k);let t=0,j=0,v=1500;for(let z=0;j<c.ns&&z<40000;z+=step){v=earthMaterial(c,col,z+step/2)[0];t+=2000*step/v;while(j<c.ns&&j*c.dt<=t)sum[j++]+=v/picks;}while(j<c.ns)sum[j++]+=v/picks;}
 return sum;
}
const panelNeeds=(op,p)=>op==='tpPhase'&&!p.source;
function panelPlan(op,p,c){const n=Math.max(...panelFx.passes(op,p,c).map(q=>q.count)),each=panelFx.bytes(op,p,c);let workers=Math.max(1,Math.min(cpuCount(),n,8));while(workers>1&&workers*each>268435456)workers--;return {workers,bytes:workers*each,each};}
// Reads src and writes out. They may be the same array, because lines of one pass never overlap. Blocks of inlines do, so they read a copy.
async function runPanels(op,p,c,src,out,tick,stopped){
 panelFx.check(op,p,c);const plan=panelPlan(op,p,c),pool=openPanelPool(plan.workers),passes=panelFx.passes(op,p,c);
 try{for(const [s,pass] of passes.entries()){let next=0,done=0;let from=s?out:src;if(pass.kind==='block'){if(from===out)from=out.slice();out.fill(0);}
  await Promise.all(Array.from({length:Math.min(pool.size,pass.count)},async()=>{while(next<pass.count){const i=next++;
   const m=panelFx.meta(c,pass,panelNeeds(op,p)?panelVelocity(c,pass,i):undefined),b=await pool.call(op,panelFx.take(from,c,pass,i),p,m);panelFx.put(out,c,pass,i,b);done++;await tick((s+done/pass.count)/passes.length,done,pass.count,pass.kind);if(stopped())throw Error('Processing cancelled. Previous result retained.');}}));}
  return out;}finally{pool.close();}
}

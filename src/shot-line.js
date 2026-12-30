// Shots along an inline that fill regular midpoint gathers, for the prestack line.
// Shots lie on the midpoint grid, so every gather holds the same offsets. The receivers lie towards larger X.
function shotLineLayout(bins,spacing,width,max,count){
 const wanted=max/(count-1)/2,r=wanted/spacing,fits=h=>Math.floor(max/(2*h)+1e-9)+1;let half=r>=1?Math.round(r)*spacing:spacing/Math.round(1/r);if(fits(half)<3)half=spacing/Math.ceil(4*spacing/max-1e-9);const n=fits(half);
 if(n>221)throw Error('Use fewer traces per gather.');
 const known=new Map(),shots=[];
 bins.forEach((m,i)=>{for(let k=0;k<n;k++){const s=m-k*half,g=m+k*half;if(s<-1e-6||g>width+1e-6)continue;const key=Math.round(s*1000);if(!known.has(key)){known.set(key,shots.length);shots.push({x:Math.max(0,s),live:[]});}shots[known.get(key)].live.push({bin:i,k});}});
 shots.sort((a,b)=>a.x-b.x);for(const s of shots)s.live.sort((a,b)=>a.k-b.k);
 return {shots,half,count:n,max:2*half*(n-1),spacing:half<spacing?half:spacing};
}
// A line source leaves half an integration in the wavelet, with a 45° phase shift. This takes it out of a trace in place, so that the
// peak becomes that of the wavelet times √(v/r) in a uniform medium.
function shotLinePhase(data,ns,dt){
 const n=2**Math.ceil(Math.log2(ns+Math.ceil(.5/dt))),re=new Float64Array(n),im=new Float64Array(n);
 for(let at=0;at<data.length;at+=ns){
  re.fill(0);im.fill(0);for(let j=0;j<ns;j++)re[j]=data[at+j];qFFT(re,im);
  for(let k=0;k<n;k++){const f=k<=n/2?k:k-n,w=2*Math.PI*Math.abs(f)/(n*dt),a=2*Math.sqrt(Math.PI*w)*(k===n/2?0:1),b=f<0?-a:a,x=re[k],y=im[k];re[k]=a*x-b*y;im[k]=a*y+b*x;}
  // The inverse transform through the conjugate.
  for(let k=0;k<n;k++)im[k]=-im[k];qFFT(re,im);for(let j=0;j<ns;j++)data[at+j]=re[j]/n;
 }
 return data;
}
const studioShotLine=(()=>{
 const W=()=>window.studioWaveParts,wait=()=>new Promise(r=>setTimeout(r));
 // o: {c, y, bins (m), spacing, max, count, freq, ns, dt, rays, elastic, free, shotDepth, receiverDepth, margin}
 function plan(o){
  const {c}=o,{width,depth}=W().extents(c),{vmin,vmax,smin,seabed}=W().range(c,o.y),layout=shotLineLayout(o.bins,o.spacing,width,o.max,o.count),s={c,y:o.y,line:c.il+o.y*c.step,zero:false,freq:o.freq,record:(o.ns-1)*o.dt,sample:Number((o.dt*1000).toFixed(6)),side:o.margin,free:o.free,elastic:o.elastic,rays:o.rays,direct:false,pressure:true,type:'explosion',q:{mode:'off'},width,depth,shots:layout.shots.length,geometry:layout};
  const zs=o.free?o.shotDepth:0,zr=o.free?o.receiverDepth:0;if(zs>=depth||zr>=depth)throw Error('Source or receiver is below the model.');
  s.traces=layout.shots.reduce((a,q)=>a+q.live.length,0);
  if(o.rays){
   // A gather joins every second point, so points in steps of two follow each other and share their rays.
   const turn=l=>l.map((p,i)=>[Math.round(p.x/layout.spacing)&1,i]).sort((a,b)=>a[0]-b[0]||l[a[1]].x-l[b[1]].x).map(q=>q[1]),order=turn(layout.shots),rank=[],known=new Map(),stations=[],live=order.map(i=>layout.shots[i]).map(q=>q.live.map(({k})=>{const x=Math.min(width,q.x+2*k*layout.half),key=Math.round(x*1000);if(!known.has(key)){known.set(key,stations.length);stations.push({x,z:zr});}return known.get(key);}));
   const row=turn(stations);row.forEach((from,to)=>{rank[from]=to;});s.order=order;
   s.depths=[zs,zr];s.layout={shots:order.map(i=>({x:layout.shots[i].x,z:zs})),stations:row.map(i=>stations[i]),live:live.map(l=>l.map(i=>rank[i]))};return W().raySettings(s,vmin,smin);
  }
  // Every shot sees the part of the model below its receivers, with a margin on both sides.
  const p=s.plan=wavePlan({width:layout.max+2*o.margin,depth,dx:c.dx,vmin:(o.elastic?smin:vmin)*.98,vmax:vmax*1.05,freq:o.freq,record:s.record,sample:s.sample,free:o.free,aniso:!o.elastic&&anisotropic(c),elastic:o.elastic,seabed,tilt:c.anisoMode==='TTI'}),node=z=>Math.max(o.free?1:0,Math.round(z/p.hz));
  p.nx+=2;s.zs=node(zs);s.zr=node(zr);if(s.zs>=p.nz-1||s.zr>=p.nz-1)throw Error('Source or receiver is below the model.');
  s.depths=[s.zs*p.hz,s.zr*p.hz];s.before=Math.ceil(o.margin/p.h);s.runs=s.shots;s.width=width;return s;
 }
 let pace=1.1e-5;
 // Seconds for the finite-difference runs, with one more run for the direct wave.
 function seconds(s){
  if(s.rays){
   // Points traced by each worker times the faces of the model, which are about two per reflector and column.
   const {shots,stations}=s.layout,n=Math.min(Math.max(shots.length,stations.length),cpuCount()),reach=s.geometry.max/s.geometry.spacing,places=new Set([...shots,...stations].map(p=>Math.round(p.x*1000))).size;s.work=(places/n+Math.min(reach/2,places))*s.plan.columns*(2*pre46Column(s.c,s.c.nx>>1,s.y,true,1).length+1);return s.work*pace+2;
  }
  const w=W(),p=s.plan,k=w.kind(p),work=p.cells*p.nt*(s.shots+1)*w.rate[k];return w.gpu()?work/w.rate.acoustic/w.speed():work*1e-9/Math.min(s.shots+1,cpuCount());
 }
 // Traces of each shot go to take(shot, traces) as they are ready, in the order of the line.
 async function run(s,{stopped,say,take}){
  const workers=[],tell={workers,stopped,say};let watch=0;const halt=new Promise((_,no)=>{watch=setInterval(()=>{if(stopped())no(Error('Cancelled'));},60);});halt.catch(()=>{});
  try{await Promise.race([halt,(s.rays?rays:waves)(s,tell,take)]);}finally{clearInterval(watch);for(const w of workers)w.terminate();}
 }
 async function rays(s,tell,take){
  seconds(s);const begun=performance.now(),{shots}=await W().runRays(s,tell),{ns}=s.plan;if(s.work)pace=Math.max(1e-7,(performance.now()-begun)/1000/s.work);
  for(let k=0;k<shots.length;k++){take(s.order[k],shotLinePhase(shots[k].traces.slice(0,shots[k].count*ns),ns,s.sample/1000));shots[k]=null;if(k%8===7){await wait();if(tell.stopped())return;}}
 }
 async function waves(s,tell,take){
  const w=W(),p=s.plan,{shots,half,count}=s.geometry,nz=p.nz,nx=Math.floor(s.width/p.h+1e-9)+1,full={...s,plan:{...p,nx,pad:0}},{vp,rho,model,aniso}=await w.build(full,tell),fields=model?{...model}:{vp,rho,...(aniso?{eps:aniso.eps,delta:aniso.delta,...(aniso.dip?{dip:aniso.dip}:{})}:{})},names=Object.keys(fields).filter(k=>fields[k]?.length===nx*nz);
  const cut=x=>{const from=Math.floor(x/p.h+1e-6)-s.before,out={...fields};for(const k of names){const a=new Float32Array(p.nx*nz);for(let i=0;i<p.nx;i++){const q=Math.max(0,Math.min(nx-1,from+i))*nz;a.set(fields[k].subarray(q,q+nz),i*nz);}out[k]=a;}return {model:out,x:x/p.h-from};};
  // The direct wave: the same shot in uniform rock like that at the source.
  const rock=x=>{const q=Math.max(0,Math.min(nx-1,Math.round(x/p.h)))*nz+s.zs;return names.map(k=>fields[k][q]);},alone=x=>{const values=rock(x),out={...fields};names.forEach((k,i)=>{out[k]=new Float32Array(p.nx*nz).fill(values[i]);});return {model:out,x:s.before+x/p.h-Math.floor(x/p.h+1e-6)};};
  const direct=new Map(),order=[];for(const q of shots){const key=rock(q.x).map(v=>v.toPrecision(5)).join();q.rock=key;if(!direct.has(key)){direct.set(key,null);order.push({key,x:q.x});}order.push({shot:q});}
  const total=order.length,part=new Float64Array(total),held=new Map();let next=0,due=0,done=0;
  const message=j=>{const {key,x,shot}=order[j],one=shot?cut(shot.x):alone(x),list=shot?shot.live.map(l=>l.k):Array.from({length:count},(_,k)=>k),receivers=list.map(k=>({x:Math.min(p.nx-1,one.x+2*k*half/p.h),z:s.zr})),options={shot:{x:one.x,z:s.zs,...(p.elastic?{type:'explosion'}:{})},receivers,frames:0};return {plan:p,model:one.model,options};};
  const give=(j,traces)=>{const {key,shot}=order[j],{ns}=p;if(key)direct.set(key,traces);else held.set(j,traces);
   // A shot leaves once its direct wave is known and earlier shots have left.
   while(due<total){const q=order[due];if(q.key){if(!direct.get(q.key))break;due++;continue;}const a=held.get(due),d=direct.get(q.shot.rock);if(!a||!d)break;held.delete(due);q.shot.live.forEach(({k},i)=>{for(let t=0;t<ns;t++)a[i*ns+t]-=d[k*ns+t];});take(done++,shotLinePhase(a,ns,s.sample/1000));due++;}},pressure=(m,n)=>m.traces.length>n*p.ns?m.traces.slice(0,n*p.ns):m.traces,size=j=>order[j].shot?order[j].shot.live.length:count;
  const progress=on=>tell.say('Shot '+Math.min(s.shots,done+1)+' of '+s.shots+(on||''),.05+.95*part.reduce((a,b)=>a+b,0)/total);
  if(await w.probe()){
   const begun=performance.now(),kind=p.elastic?'elastic':p.aniso?'aniso':'acoustic';let ran=0;
   try{for(;next<total;next++){const j=next,{model,options}=message(j),solve=q=>p.elastic?waveSolveElastic(p,model,{...q,prepare:true}):(p.aniso?waveSolveAniso:waveSolve)(p,model.vp,model.rho,{...(p.aniso?{eps:model.eps,delta:model.delta,dip:model.dip||null}:{}),...q,prepare:true}),r=await waveGPURun(kind,p,solve,[options],f=>{part[j]=f;progress(' on the GPU');},()=>{if(tell.stopped())throw Error('Cancelled');});part[j]=1;ran++;give(j,pressure(r.results[0],size(j)));}
    w.speed(Math.max(1e7,p.cells*p.nt*ran*w.rate[w.kind(p)]/w.rate.acoustic/((performance.now()-begun)/1000)));w.keep();return;}
   catch(e){if(tell.stopped()||/unstable|non-finite/.test(e.message))throw e;}
  }
  const url=URL.createObjectURL(new Blob([waveWorkerSource()],{type:'text/javascript'})),begun=performance.now(),first=next,crew=Math.min(total-next,cpuCount());
  try{await Promise.all(Array.from({length:crew},()=>new Promise((resolve,reject)=>{
   const worker=new Worker(url);tell.workers.push(worker);let j;
   const go=()=>{if(next>=total){worker.terminate();resolve();return;}j=next++;const {model,options}=message(j),list=Object.values(model).filter(a=>a instanceof Float32Array).map(a=>a.buffer);worker.postMessage(p.elastic?{plan:p,model,options}:{plan:p,vp:model.vp,rho:model.rho,options:{...(p.aniso?{eps:model.eps,delta:model.delta,dip:model.dip||null}:{}),...options}},list);};
   worker.onerror=e=>reject(Error(e.message||'Worker failed'));
   worker.onmessage=({data:m})=>{if(tell.stopped())return;if(m.error){reject(Error(m.error));return;}if(m.progress!==undefined){part[j]=m.progress;progress();return;}part[j]=1;try{give(j,pressure(m,size(j)));go();}catch(e){reject(e);}};
   go();
  })));}finally{URL.revokeObjectURL(url);}
  w.rate[w.kind(p)]=Math.max(2,(performance.now()-begun)*1e6*crew/(p.cells*p.nt*(total-first)));w.keep();
 }
 return {plan,seconds,run};
})();

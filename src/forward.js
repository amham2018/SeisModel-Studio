// The engine functions form one self-contained library, which workers rebuild from its source.
function engineLibrary(){
@@SEIS_INCLUDE:src/forward-core.js@@
@@SEIS_INCLUDE:src/forward-options.js@@
@@SEIS_INCLUDE:src/forward-illumination.js@@
@@SEIS_INCLUDE:src/forward-elastic.js@@
@@SEIS_INCLUDE:src/forward-run.js@@
return {engineSurvey,engineClock,engineColumn,engineIllumination,engineSurveyBasis,engineNames,engineUnmigrated,engineLine,engineEikonal,engineOptions,enginePlan,engineCompute,engineJob,engineCache,engineBackgroundKey,engineReadKernels,engineOperator,engineWavelet,engineLineFor,engineNodes,engineHalfVelocity,engineERMSource,engineResample,engineCalibrate};
}
const forwardEngines=engineLibrary(),{engineNames,engineUnmigrated}=forwardEngines;
@@SEIS_INCLUDE:src/forward-gpu.js@@
function engineWorkerSource(){
 return workerSource()+'\nconst waveLimits='+JSON.stringify(waveLimits)+';const waveKernel='+JSON.stringify(waveKernel)+';const forwardKernel='+JSON.stringify(forwardKernel)+';'+[waveCompiled,waveTimeCorrection,waveTaps,waveReceivers,waveSolve,...(typeof volumeElasticColumn==='function'?[volumeElasticAverage,volumeElasticLayers,volumeElasticLoss,volumeElasticColumn]:[]),...(typeof waveQuality==='function'?[elasticRelaxation,waveQuality]:[]),engineLibrary].map(String).join('\n')+
 ';const {engineJob}=engineLibrary();const held=new Map();self.onmessage=({data:m})=>{try{if(m.context){held.clear();held.set(m.run,m.context);}const a={...m.args,...held.get(m.run)};let last=0;const r=engineJob(m.kind,a,v=>{const t=performance.now();if(t-last>80){last=t;self.postMessage({id:m.id,progress:v});}});const move=Object.values(r).filter(v=>ArrayBuffer.isView(v)).map(v=>v.buffer);self.postMessage({id:m.id,result:r},[...new Set(move)]);}catch(e){self.postMessage({id:m.id,error:e.message});}};';
}
// Workers stay alive between runs, so their traveltime tables and line models can be reused.
// Each task slot always goes to the same worker for that reason.
// Several runs can share the pool: the section, a preview, a comparison. Each one ends only its own tasks.
const enginePool={workers:[],run:0,next:0,waiting:new Map(),
 make(){const url=URL.createObjectURL(new Blob([engineWorkerSource()],{type:'text/javascript'})),w=new Worker(url);setTimeout(()=>URL.revokeObjectURL(url),10000);w.queue=[];w.sent=0;w.active=null;w.onmessage=({data:m})=>{const job=this.waiting.get(m.id);if(!job)return;if(m.progress!==undefined){job.tick(m.progress);return;}this.waiting.delete(m.id);w.active=null;this.pump(w);m.error?job.reject(Error(m.error)):job.resolve(m.result);};w.onerror=e=>this.fail(Error(e.message||'Modelling worker failed'));return w;},
 start(count){if(this.workers.length>count&&!this.waiting.size)this.stop();while(this.workers.length<count)this.workers.push(this.make());},
 pump(w){if(w.active||!w.queue.length)return;const {id,kind,args,run,context}=w.queue.shift();w.active={id,run};w.postMessage({id,kind,args,run,context:w.sent===run?null:context});w.sent=run;},
 call(kind,{c,p,...args},slot,tick,run){return new Promise((resolve,reject)=>{if(!this.workers.length)throw Error(engineCancelled);const id=++this.next,w=this.workers[slot%this.workers.length];this.waiting.set(id,{resolve,reject,tick,run});w.queue.push({id,kind,args,run,context:{c,p}});this.pump(w);});},
 cancel(run,error){const mine=[...this.waiting].filter(([,j])=>j.run===run);for(const [id] of mine)this.waiting.delete(id);this.workers.forEach((w,i)=>{w.queue=w.queue.filter(q=>q.run!==run);if(w.active?.run!==run)return;w.terminate();const n=this.workers[i]=this.make();n.queue=w.queue;this.pump(n);});for(const [,j] of mine)j.reject(error);},
 fail(error){const all=[...this.waiting.values()];this.waiting.clear();this.stop();for(const j of all)j.reject(error);},
 stop(){for(const w of this.workers)w.terminate();this.workers=[];}
};
let engineKernels=null,engineLoaded=null,engineLast=null; // modelled PSFs with their key, loaded PSFs, last run
const engineCancelled='Modelling cancelled';
async function generateEngine(c,arr,cancelled,progress){
 const o=forwardEngines.engineOptions(c),threads=typeof Worker==='undefined'?1:cpuCount(),plan=forwardEngines.enginePlan(c,o,threads),started=performance.now();
 studioCheckAllocation(plan.bytes,'Forward modelling');if(plan.seconds>3600)throw Error('This run would take about '+Math.round(plan.seconds/3600)+' hours. Limit the maximum frequency, choose Fast accuracy, or use a faster method.');
 let kernels=null,key='';
 if(o.method==='psf'&&o.kernel==='loaded'){if(!engineLoaded)throw Error('Load a PSF file first.');kernels=engineLoaded;}
 if(o.method==='psf'&&o.kernel==='modelled'){key=JSON.stringify([c,o]);if(c.importGrid)key+=c.importGrid.name+c.importGrid.values.length+c.importGrid.values[0];if(engineKernels?.key===key)kernels=engineKernels.kernels;}
 const run=++enginePool.run,timer=setInterval(()=>{if(cancelled())enginePool.cancel(run,Error(engineCancelled));},50);let note='';
 try{
  enginePool.start(threads);studioPerf.workerLimit=threads;studioPerf.workers=threads;studioPerf.workerBytes=plan.bytes;
  const usable=navigator.gpu&&plan.erm&&(o.backend==='GPU'||o.backend==='Automatic'&&await engineRealGPU()),halt=()=>{if(cancelled())throw Error(engineCancelled);},guard=async work=>{try{return await work();}catch(e){if(e.message===engineCancelled)throw e;note='GPU unavailable ('+e.message+'). CPU used.';return null;}};
  const model=(c,p,y,tick)=>guard(async()=>{
    const {g,erm:e}=p,line=forwardEngines.engineLineFor(c,p,y),{vp,rho}=forwardEngines.engineHalfVelocity(line,g,e,g.x0),wave=forwardEngines.engineWavelet(c,p.o.threshold,p.o.high),signature=Float32Array.from({length:e.nt},(_,t)=>{const s=(t+.5-e.lead)*e.dt;return Math.abs(s)>wave.half?0:waveValue(c,s);});
    const receivers=forwardEngines.engineNodes(c,p).map(i=>({x:Math.max(0,Math.min(e.nx-1,(i%g.nx)*g.hx/e.h)),z:0})),r=await engineGPUSolve(e,vp,rho,{reflect:forwardEngines.engineERMSource(c,p.o,line,g,e),receivers,signature,order:p.o.order},tick,halt);studioPerf.gpuBytes=r.bytes;return forwardEngines.engineResample(r.traces,e.ns,e.sample/1000,p.nt,p.dt);
  });
  const backward=(p,{series,vp,rho},tick)=>guard(async()=>{const e={...p.erm,lead:0,nt:(p.erm.ns-1)*p.erm.every},r=await engineGPUSolve(e,vp,rho,{inject:series,receiverZ:0,order:p.o.order},tick,halt);studioPerf.gpuBytes=r.bytes;return r.image;});
  // GPU lines run one after another, because they share one device.
  let chain=Promise.resolve();const queue=work=>usable?(...a)=>chain=chain.then(()=>note?null:work(...a)):null,solve=queue(model),extrapolate=queue(backward);
  if(o.backend==='GPU'&&!navigator.gpu)note='WebGPU is unavailable in this browser. CPU used.';
  const r=await forwardEngines.engineCompute(c,{workers:threads,kernels,progress:v=>progress(v*.97),solve,extrapolate,run:(kind,args,slot,tick)=>enginePool.call(kind,args,slot,tick||(()=>{}),run)});
  if(cancelled())return false;arr.set(r.data);
  if(key&&r.stats.kernels)engineKernels={key,kernels:r.stats.kernels};
  // Noise, statics and gain effects, in blocks.
  const n=c.nx*c.ny,block=Math.max(1,Math.min(256,Math.ceil(n/threads)));await Promise.all(Array.from({length:Math.ceil(n/block)},async(_,k)=>{const start=k*block,end=Math.min(n,start+block),q=await enginePool.call('effects',{c,p:plan,data:arr.slice(start*c.ns,end*c.ns),start},k,()=>{},run);arr.set(q.data,start*c.ns);}));
  if(cancelled())return false;progress(1);engineLast={method:o.method,seconds:(performance.now()-started)/1000,backend:r.stats.backend,notes:[...plan.notes,...(note?[note]:[])],plan,threads};return true;
 }catch(e){if(e.message===engineCancelled||cancelled())return false;enginePool.cancel(run,e);throw e;}
 finally{clearInterval(timer);studioPerf.workers=0;studioPerf.workerLimit=0;studioPerf.workerBytes=0;engineSummary();}
}
// Settings checked before a run.
const engineFields=['engineThreshold','engineLateral','engineVertical','enginePeriod','engineRatio','engineStations','enginePoints','engineCourant','engineAccuracy','engineDensity','engineHigh','engineAngle','engineSmooth','enginePad','engineDims','engineOrder','enginePML','engineBackend','engineBase','engineMigration','psfKernel','psfTilt','psfEdge','psfSize','psfBlur','illSpread','illNear','illFar','illMute','illExtra','illGap','illGapAt','illAmp','kirOblique','kirSpread','elDiffraction','elWave','elTime','elConversions','rfMultiples','rfTransmission','rfSurface','rfSeabed','migVelocity','migSmooth','migAngle','migSpacing','migNoise','migRecord'];
function engineValidate(c){
 const stack=c.angleStack&&c.angleStack!=='Off'&&engineStacks(c.modelMethod);if(c.modelMethod==='elastic'&&c.elWave==='PS'){if(c.angleStack!=='On')throw Error('Converted waves need an angle: they vanish at vertical incidence. Set Section to Angle stack.');if(!(c.angleTo>0))throw Error('Converted waves vanish at 0°. Choose a larger angle.');if(c.elConversions==='Off')throw Error('A converted-wave section needs Conversions on the way set to On.');}
 if(stack&&c.angleStack!=='On'&&!(c.angleTo-c.angleFrom>=5))throw Error('Intercept and gradient need a range of at least 5°.');
 if(stack&&!(c.angleFrom>=0&&c.angleTo<=60&&c.angleFrom<=c.angleTo))throw Error('Check the angle stack: angles from 0 to 60°, smallest first.');
 if(!engineNames[c.modelMethod])return;
 for(const id of engineFields){const n=$(id);if(n.type==='number'&&(!n.value||!n.checkValidity()))throw Error('Check '+n.labels[0].textContent+': '+n.min+' to '+n.max+'.');if(n.dataset.low&&+n.value>0&&+n.value<+n.dataset.low)throw Error('Check '+n.labels[0].textContent+': 0, or '+n.dataset.low+' to '+n.max+'.');}
 if(c.modelMethod==='psf'&&c.psfKernel==='Survey'){if(!(c.illFar>c.illNear))throw Error('The longest offset must exceed the nearest offset.');if(c.illGap>0&&c.illGapAt>(c.nx-1)*c.dx)throw Error('The gap lies outside the line, which ends at '+(c.nx-1)*c.dx+' m.');}
 if(c.modelMethod==='elastic'&&c.elDiffraction==='Unmigrated'){c.stage='Unmigrated elastic'+(c.elWave==='PS'?', converted wave'+(c.elTime==='PS'?', PS time':''):'');if(c.domain==='Depth')throw Error('An unmigrated section has no depth axis. Set Vertical domain to Time, or Diffractions to Migrated.');}
 else if(engineUnmigrated(c.modelMethod)){c.stage='Unmigrated zero-offset';if(c.domain==='Depth')throw Error('An unmigrated zero-offset section has no depth axis. Set Vertical domain to Time, or choose Exploding reflector + migration.');}
 else c.stage=c.modelMethod==='elastic'&&c.elDiffraction==='Migrated'?'Migrated elastic'+(c.elWave==='PS'?', converted wave'+(c.elTime==='PS'&&c.domain!=='Depth'?', PS time':''):''):c.modelMethod==='elastic'?(c.elWave==='PS'?'Converted-wave layered response'+(c.elTime==='PS'&&c.domain!=='Depth'?', PS time':''):'Elastic layered response'):c.modelMethod==='reflectivity'?'1D layered response':c.modelMethod==='psf'?'Approximate migrated':c.domain==='Depth'?'Depth migrated':c.engineMigration==='kirchhoff'?'Time migrated':'Depth migrated, vertical time';
}
// Methods whose reflection coefficients can be those of an angle stack.
const engineStacks=m=>m==='convolution'||m==='psf'||m==='ermmig'||m==='elastic';
const engineTimer={value:0};
function engineUI(){
 const m=val('modelMethod'),box=$('enginePanel');box.hidden=!engineNames[m];
 const base=m==='ermmig'?val('engineBase'):m,active=new Set([m,...(m==='elastic'&&val('elDiffraction')!=='Off'?['scatter']:[]),'base-'+base,...(m==='ermmig'?['mig-'+val('engineMigration')]:[]),...(m==='psf'?['kernel-'+val('psfKernel')]:[])]);
 for(const n of document.querySelectorAll('#enginePanel [data-for],#engineAdvanced [data-for]'))n.hidden=!n.dataset.for.split(' ').some(k=>active.has(k));
 $('engineDimsBox').hidden=val('dim')!=='3D'||!(m==='oneway'||m==='ermmig'&&base==='oneway'&&val('engineMigration')==='oneway');
 for(const n of document.querySelectorAll('#enginePanel [data-mirror],#engineAdvanced [data-mirror]'))if(document.activeElement!==n)n.value=$(n.dataset.mirror).value;
 $('methodStack').hidden=!engineStacks(m);for(const n of document.querySelectorAll('[data-stack]'))n.hidden=val('angleStack')==='Off';for(const n of document.querySelectorAll('[data-mute]'))n.hidden=val('angleStack')!=='Off';for(const n of document.querySelectorAll('[data-ps]'))n.hidden=val('elWave')!=='PS'||val('domain')==='Depth';for(const n of document.querySelectorAll('[data-loss]'))n.hidden=m==='elastic'||val('rfMultiples')!=='None';
 const text={elastic:'P and S waves in the layers below every trace, at the incidence angles you choose: exact reflection coefficients, conversions, transmission losses and internal multiples with their own moveout. Records P waves or converted waves. '+(val('elDiffraction')==='Off'?'Flat layers below each trace, no diffractions.':val('elDiffraction')==='Migrated'?'The response is carried to the surface by one-way waves and migrated back, so faults have the resolution of a migrated section.':'The response is carried to the surface by one-way waves, so edges diffract and dipping beds move. Not migrated.'),reflectivity:'Exact response of the layers below every trace: primaries, all internal multiples and transmission losses, with an optional free surface. Vertical paths, no diffractions or dips.',psf:'Migrated section. Each reflection is imaged with a point response that follows local velocity, dip, frequency and Q. The responses are analytical unless you choose modelled ones.',kirchhoff:'Unmigrated zero-offset section. First-arrival times from an eikonal solver, single scattering. No multiples, later arrivals or shadow-zone energy.',erm:'Unmigrated zero-offset section from the full acoustic wave equation at half velocity. The most complete engine and the slowest.',oneway:'Unmigrated zero-offset section by phase-shift extrapolation. Includes diffractions, focusing and later arrivals. Beds steeper than the aperture, turning waves and backscatter are left out.',ermmig:'Models a zero-offset section, then migrates it. '+(num('migVelocity')===100&&!num('migSmooth')?'Both steps use the same velocity.':'The migration velocity differs from the true one.')};
 $('engineNote').textContent=text[m]||'';clearTimeout(engineTimer.value);engineTimer.value=setTimeout(engineSummary,250);
}
const engineSkipped=c=>['ghost','receiverGhost','multiples','internalMultiples','converted','waterMultiple','diffStrength','gasStrength','karstStrength','impStrength','swings','geoTransmission','geoTail','geoShadow','geoScatter'].some(k=>Number(c[k])>0||c[k]===true||c[k]==='On')?' Ghosts, multiples, converted waves and event-based geological effects are set but do not apply to this method.':'';
function engineSummary(){
 const out=$('engineInfo'),m=val('modelMethod');if(!engineNames[m]||!out)return;let text='';
 try{
  if(D?.c.modelMethod===m&&engineLast?.method===m&&!liveDirty){const {plan:p,seconds,backend,threads,notes}=engineLast,g=p.g||p.grid;if(p.reflectivity&&!p.scatter)text='Last run '+seconds.toFixed(1)+' s on '+threads+' CPU thread'+(threads>1?'s':'')+' / up to '+p.layers+' interfaces × '+p.nf+' frequencies. ';else text='Last run '+seconds.toFixed(1)+' s on '+(backend==='GPU'?'GPU':threads+' CPU thread'+(threads>1?'s':''))+' / '+(p.g?g.nx+(g.ny>1?' × '+g.ny:'')+' × '+g.nz+' nodes of '+g.hx.toFixed(1)+' × '+g.dz.toFixed(1)+' m':p.patches.length+' patch'+(p.patches.length>1?'es':'')+', lateral sampling '+g.hx.toFixed(1)+' m')+(p.erm&&p.model==='erm'?' / finite differences '+p.erm.nx+' × '+p.erm.nz+' at '+p.erm.h.toFixed(2)+' m, '+(p.erm.dt*1000).toFixed(2)+' ms, '+p.erm.points.toFixed(1)+' points per shortest wavelength':'')+'. '+notes.join(' ');}
  else if(D&&!busy){const c=config(true);c.maxDepth=D.c.maxDepth;if(c.domain==='Depth')c.ns=Math.round(c.maxDepth/c.dz)+1;engineValidate(c);const p=forwardEngines.enginePlan(c,undefined,cpuCount());text='Estimated memory '+Math.max(1,Math.round(p.bytes/1048576))+' MiB'+(p.seconds>2?' / about '+(p.seconds<90?Math.round(p.seconds)+' s':Math.round(p.seconds/60)+' min')+' on the CPU':'')+'. '+p.notes.join(' ');}
  if(D&&text)text+=engineSkipped(D.c.modelMethod===m&&!liveDirty?D.c:config(true));
 }catch(e){text=e.message;}
 out.textContent=text;$('psfExport').disabled=!engineKernels;$('psfFileInfo').textContent=engineLoaded?engineLoaded.items.length+' kernels loaded ('+engineLoaded.source+').':'';
}
function engineStart(){
 const threads=$('engineThreads');for(const o of $('cpuThreads').options)threads.add(new Option(o.text,o.value));
 for(const n of document.querySelectorAll('#enginePanel [data-mirror],#engineAdvanced [data-mirror]')){const target=$(n.dataset.mirror);n.addEventListener('change',()=>{target.value=n.value;target.dispatchEvent(new Event('input',{bubbles:true}));target.dispatchEvent(new Event('change',{bubbles:true}));});target.addEventListener('change',()=>{n.value=target.value;});}
 for(const id of ['engineBase','engineMigration','psfKernel','dim'])$(id).addEventListener('change',engineUI);$('enginePanel').addEventListener('change',engineUI);
 document.addEventListener('seismodel-generated',()=>setTimeout(engineSummary));
 $('psfExport').onclick=()=>{if(engineKernels){const k=engineKernels.kernels;download('modelled_psfs.json',[JSON.stringify({format:'seismodel-psf',...k,items:k.items.map(a=>({...a,values:Array.from(a.values,v=>+v.toPrecision(6))}))})],'application/json');}};
 $('psfFile').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>4e8)throw Error('PSF file is too large.');engineLoaded=forwardEngines.engineReadKernels(await file.text());requestLive();}catch(error){engineLoaded=null;$('status').textContent='Error: '+error.message;}engineSummary();};
 engineUI();
}

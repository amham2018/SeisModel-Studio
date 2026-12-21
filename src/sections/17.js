
function studioTaskMetrics(t,now){if(!t)return {elapsed:0,rate:0,fraction:0,remaining:null};const elapsed=Math.max(0,((t.end??now)-t.start)/1000),seconds=t.writeStart==null?0:Math.max(0,((t.end??now)-t.writeStart)/1000),rate=seconds>0?t.bytes/seconds:0,fraction=t.total?Math.min(1,t.bytes/t.total):0;return {elapsed,rate,fraction,remaining:t.state==='Writing'&&rate>0?Math.max(0,(t.total-t.bytes)/rate):null};}
function studioEstimateSurvey(){
 const output=$('studioVolumeEstimate');
 try {
  const c=config(true),limit=Number($('studioMemoryBudget').value)*1073741824;
  const depth=c.domain==='Depth';
  // Avoid a full depth scan while editing. Generation checks the actual bounds.
  if(depth)c.ns=c.importGrid?c.importGrid.nz:
   Math.ceil((Math.max(5,...c.layers.map(a=>a[0]))+Math.max(0,c.water)+150)/c.dz)+1;
  const retained=studioRetainedBytes();
  const q=studioVolumeBudget(c,limit,retained,true);
  const size=bytes=>bytes<1048576?(bytes/1024).toFixed(1)+' KiB':
   bytes<1073741824?(bytes/1048576).toFixed(1)+' MiB':(bytes/1073741824).toFixed(2)+' GiB';
  output.textContent=q.traces.toLocaleString()+' traces · output '+size(q.bytes)+
   ' · retained '+size(retained)+' · estimated working memory '+size(q.work)+
   (q.allowed?'':' — exceeds selected budget by '+size(q.work-limit))+
   (depth?' (nominal depth, checked again before allocation)':c.regional?' (requested time samples, checked again before allocation)':'');
 }catch(err){output.textContent='Enter valid survey parameters.';}
}
document.addEventListener('seismodel-generated',studioEstimateSurvey);
for(const id of ['dim','lx','ly','dx','dy','water','domain','dz','ns','structure','studioMemoryBudget','cpuThreads','surfAmpComp','latLimit'])$(id).addEventListener('change',studioEstimateSurvey);for(const id of ['lx','ly','dx','dy'])$(id).addEventListener('input',studioEstimateSurvey);studioEstimateSurvey();

(()=>{const e=id=>document.getElementById(id),panel=e('studioResourceMonitor'),toggle=e('studioResourceToggle'),detail=e('studioResourceDetails'),pause=e('studioResourcePauseLive'),fmt=n=>!Number.isFinite(n)?'Unavailable':n>=1073741824?(n/1073741824).toFixed(2)+' GiB':(n/1048576).toFixed(1)+' MiB';const cores=Math.max(1,navigator.hardwareConcurrency||1);let timer=null,last=performance.now(),recent=[],lag=0;
const write=(id,value)=>{const n=e(id);if(n.textContent!==value)n.textContent=value;};
function update(){const now=performance.now();if(now-last>=950){lag=Math.max(0,now-last-1000);last=now;recent.push(lag);if(recent.length>15)recent.shift();}const peak=Math.max(0,...recent),working=busy||labJobActive||traceExportBusy||largeProcessing,pressure=lag>=250,tracked=studioRetainedBytes();const heap=performance.memory?.usedJSHeapSize;
panel.dataset.state=pressure?'pressure':working?'working':'idle';write('studioResourceState',pressure?'UI busy':traceExportBusy?'Exporting':working?'Working':'Idle');write('studioResourceMemory',fmt(tracked));write('studioResourceCPU',studioPerf.workers+'/'+cores);write('studioResourceLag',Math.round(lag)+' ms');if(!detail.hidden){const t=studioPerf.exportTask,m=studioPerf.modelTask,q=studioTaskMetrics(t,now);write('studioTaskModel',m?m.state:'Not generated');write('studioTaskActive',traceExportBusy?'File export':busy?'Model generation':labJobActive?labJobLabel:largeProcessing?'Working':'Idle');write('studioTaskExport',t?t.state+' / '+Math.floor(q.fraction*100)+'%':'Not started');write('studioTaskBytes',t?fmt(t.bytes)+' / '+fmt(t.total):'—');write('studioTaskRate',q.rate?fmt(q.rate)+'/s':'—');write('studioTaskTime',t?q.elapsed.toFixed(1)+' s / '+(q.remaining===null?'—':q.remaining.toFixed(1)+' s'):'—');write('studioTaskMethod',t?t.method+' / '+(t.backend||'CPU'):'—');e('studioTaskProgress').value=traceExportBusy?q.fraction:busy?e('progress').value:labJobActive?labJobFraction:t&&['Saved','Download prepared'].includes(t.state)?1:0;e('studioTaskCancel').hidden=!traceExportBusy;write('studioResourceMemoryFull',fmt(tracked));write('studioResourceModel',fmt(D?.arr?.byteLength||0));write('studioResourceHeap',fmt(heap));write('studioResourceSlots',studioPerf.workers+' / '+(studioPerf.workerLimit||cpuCount()));write('studioResourceCores',String(cores));write('studioResourcePeak',Math.round(peak)+' ms');pause.textContent=e('liveUpdate').checked?'Pause':'Resume';}}
function stop(){if(timer!==null)clearInterval(timer);timer=null;}
function start(){stop();last=performance.now();lag=0;recent=[];update();if(!document.hidden)timer=setInterval(update,1000);}
toggle.onclick=()=>{detail.hidden=!detail.hidden;toggle.setAttribute('aria-expanded',String(!detail.hidden));write('studioResourceChevron',detail.hidden?'▴':'▾');if(!detail.hidden){write('studioResourceMemoryFull',e('studioResourceMemory').textContent);write('studioResourceCores',String(cores));pause.textContent=e('liveUpdate').checked?'Pause':'Resume';}};
e('studioTaskCancel').onclick=()=>{traceExportCancel=true;};pause.onclick=()=>{const input=e('liveUpdate');input.checked=!input.checked;input.dispatchEvent(new Event('change',{bubbles:true}));pause.textContent=input.checked?'Pause':'Resume';};
document.addEventListener('visibilitychange',()=>document.hidden?stop():start());window.addEventListener('pagehide',stop);window.addEventListener('pageshow',start);start();})();

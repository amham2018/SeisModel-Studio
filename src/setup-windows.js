// The two setup windows: far-field signature, and numerical settings of the modelling method.
const setupChanged=n=>{for(const e of ['input','change'])n.dispatchEvent(new Event(e,{bubbles:true}));};
// Borrows panel controls while open. Edits stay inside the window until Apply. Cancel restores every value.
function setupWindow(id,{borrow=[],paint,check,reset}){
 const box=$(id),error=box.querySelector('.setupError');let before=[],marks=[],applied=false,waiting=0;
 const fields=()=>[...box.querySelectorAll('input[id]:not([type=file]),select[id]')].filter(n=>ids.includes(n.id)||n.dataset.mirror);
 const wrong=()=>fields().find(n=>n.getClientRects().length&&!n.disabled&&n.type==='number'&&(!n.value||(({valid:v,rangeUnderflow:a,rangeOverflow:b,badInput:c})=>!v&&(a||b||c))(n.validity))),reason=()=>{const n=wrong();if(n)return 'Check '+(n.labels[0]?.firstChild.textContent||n.id)+': '+(n.min===''?'up to '+n.max:n.max===''?'at least '+n.min:n.min+' to '+n.max)+'.';try{check();return '';}catch(e){return e.message;}};
 const refresh=()=>{cancelAnimationFrame(waiting);waiting=requestAnimationFrame(()=>{if(!box.open)return;const text=reason();error.textContent=text;paint(text);});};
 // The page listens at document level for live updates. While the window is open it must not hear them.
 for(const type of ['input','change'])box.addEventListener(type,e=>{if(box.open){e.stopPropagation();refresh();}});
 const open=()=>{
  marks=borrow.flatMap(([find,to])=>find().map(n=>{const mark=document.createComment('setup');n.before(mark);$(to).append(n);return [n,mark];}));
  before=fields().map(n=>[n,n.value]);applied=undone=false;error.textContent='';box.showModal();box.querySelector('.setupMain>div').scrollTop=0;refresh();
 };
 // Escape: finish the active edit here, or its change event would reach the page after closing.
 box.addEventListener('cancel',()=>document.activeElement?.blur());box.addEventListener('keydown',e=>e.stopPropagation());
 let undone=false;const restore=()=>{const changed=before.filter(([n,v])=>n.value!==v);for(const [n,v] of changed)n.value=v;if(changed.some(([n])=>n.id==='modelMethod'))$('modelMethod').dispatchEvent(new Event('change'))};
 box.addEventListener('close',()=>{
  const changed=applied?before.filter(([n,v])=>n.value!==v):[];if(!applied&&!undone)restore();
  for(const [n,mark] of marks)mark.replaceWith(n);marks=[];updateDomain();updateWave();engineUI();setupChips();
  if(applied)for(const [n] of changed)setupChanged(n);
 });
 box.querySelector('form').addEventListener('submit',e=>{e.preventDefault();const text=reason();if(text){error.textContent=text;wrong()?.focus();return;}applied=true;box.close();});
 // The close event comes a moment later. Nothing may read cancelled values until then, and what is set in between stays.
 box.querySelector('.setupCancel').onclick=()=>{restore();undone=true;box.close()};
 box.querySelector('.setupReset').onclick=()=>{reset(fields());refresh();};
 return {open,refresh};
}
const setupReading=()=>({wave:val('wave'),...Object.fromEntries([...wavePreviewParameters,...Object.keys(sourceDefaults)].map(k=>[k,$(k).type==='number'?num(k):val(k)]))});
const sourceGroups={srcGhost:'Source ghost',srcRecGhost:'Receiver ghost',srcBubble:'Bubble',srcArray:'Arrays',srcSensor:'Sensor response',srcFilter:'Recording filter'};
function setupChips(){
 for(const n of document.querySelectorAll('[data-source]'))n.checked=val(n.dataset.source)==='On';
 const c=setupReading(),on=Object.keys(sourceGroups).filter(k=>c[k]==='On');let text='';
 if(on.length){if(c.srcGhost==='On')text+='Source at '+c.srcDepth+' m. ';if(c.srcRecGhost==='On')text+=c.srcReceiver==='Dual sensor'?'Dual sensor, no receiver ghost. ':'Receiver at '+c.srcRecDepth+(c.srcRecDeep>c.srcRecDepth?'–'+c.srcRecDeep:'')+' m. ';if(c.srcBubble==='On')text+='Bubble '+Math.round(1000*waveBubblePeriod(c))+' ms. ';if(c.srcArray==='On'&&!c.srcAngle)text+='Array length has no effect at 0° take-off. ';}
 if(c.srcFinal!=='As recorded')text+=c.srcFinal+'. ';
 $('sourceNote').textContent=text+setupDoubles(c);
}
// Effects that would act twice.
function setupDoubles(c){
 const twice=[];if(c.srcGhost==='On'&&Number(val('ghost'))>0)twice.push('source ghost');if(c.srcRecGhost==='On'&&Number(val('receiverGhost'))>0)twice.push('receiver ghost');
 return (twice.length?'The '+twice.join(' and ')+' in Effects & correction is also on, so it acts twice. ':'')+(c.srcBubble==='On'&&c.wave==='Air gun'?'The Air gun pulse already has a bubble. Choose another pulse or turn one off. ':'')+(c.wave==='Custom'&&Object.keys(sourceGroups).some(k=>c[k]==='On')?'A measured signature may already contain these effects. ':'');
}
const sourcePresets={
 'Conventional marine streamer':{srcGhost:'On',srcDepth:6,srcRecGhost:'On',srcRecDepth:8,srcRecDeep:0,srcReceiver:'Pressure',srcBubble:'On',srcPeriodFrom:'Air gun',srcVolume:250,srcPressure:2000,srcBubbleAmp:8,srcArray:'On',srcSensor:'Off',srcFilter:'On',srcLowCut:3,srcHighCut:200,srcVelocity:1500},
 'Broadband slanted streamer':{srcGhost:'On',srcDepth:6,srcRecGhost:'On',srcRecDepth:8,srcRecDeep:50,srcReceiver:'Pressure',srcBubble:'On',srcPeriodFrom:'Air gun',srcVolume:250,srcPressure:2000,srcBubbleAmp:8,srcArray:'On',srcSensor:'Off',srcFilter:'On',srcLowCut:2,srcHighCut:200,srcVelocity:1500},
 'Dual-sensor streamer':{srcGhost:'On',srcDepth:6,srcRecGhost:'On',srcRecDepth:20,srcRecDeep:0,srcReceiver:'Dual sensor',srcBubble:'On',srcPeriodFrom:'Air gun',srcVolume:250,srcPressure:2000,srcBubbleAmp:8,srcArray:'On',srcSensor:'Off',srcFilter:'On',srcLowCut:2,srcHighCut:200,srcVelocity:1500},
 'Single air gun, high resolution':{srcGhost:'On',srcDepth:3,srcRecGhost:'On',srcRecDepth:2,srcRecDeep:0,srcReceiver:'Pressure',srcBubble:'On',srcPeriodFrom:'Air gun',srcVolume:40,srcPressure:2000,srcBubbleAmp:45,srcArray:'Off',srcSensor:'Off',srcFilter:'On',srcLowCut:3,srcHighCut:400,srcVelocity:1500},
 'Buried charge and geophones':{srcGhost:'On',srcDepth:12,srcGhostR:60,srcRecGhost:'Off',srcBubble:'Off',srcArray:'Off',srcSensor:'On',srcNatural:10,srcDamping:70,srcFilter:'On',srcLowCut:3,srcHighCut:200,srcVelocity:800},
 'Vibrators and geophone groups':{srcGhost:'Off',srcRecGhost:'Off',srcBubble:'Off',srcArray:'On',srcGuns:4,srcGunStep:12.5,srcLines:1,srcSync:0,srcGroup:25,srcSensor:'On',srcNatural:10,srcDamping:70,srcFilter:'On',srcLowCut:3,srcHighCut:200,srcVelocity:1800}
};
const signatureOf=c=>{waveValidate({...c,domain:'Time',dt:.02,layers:[]});return {c,half:waveHalf(c)};};
// Samples, spectrum and extent of a pulse for the plots.
function signatureData(c){
 const {half}=signatureOf(c),top=Math.max(4*waveHigh(c),100),dt=1/(8*top),m=Math.ceil(half/dt);let n=1024;while(n<8*m)n*=2;if(n>524288)throw Error('The signature is too long to display.');
 const re=new Float64Array(n),im=new Float64Array(n),pulse=Float64Array.from({length:2*m+1},(_,j)=>re[(j-m+n)%n]=waveValue(c,(j-m)*dt));qFFT(re,im);
 const amp=Float64Array.from({length:n/2},(_,k)=>Math.hypot(re[k],im[k])*dt),size=pulse.reduce((a,v)=>Math.max(a,Math.abs(v)),0);let from=0,to=pulse.length-1;while(Math.abs(pulse[from])<.01*size)from++;while(Math.abs(pulse[to])<.01*size)to--;
 return {pulse,dt,m,amp,df:1/(n*dt),size,from:(from-m)*dt,to:(to-m)*dt};
}
const setupBase=c=>({...c,...Object.fromEntries(Object.keys(sourceGroups).map(k=>[k,'Off'])),srcFinal:'As recorded'});
function setupPlot(canvas,curves,[x0,x1],[y0,y1],xs,ys,title,unit){
 const {ctx,w,h}=studioPlotCanvas($(canvas)),css=getComputedStyle($(canvas)),color=(n,f)=>css.getPropertyValue(n).trim()||f,L=40,R=12,T=20,B=32,X=v=>L+(v-x0)/(x1-x0)*(w-L-R),Y=v=>T+(y1-v)/(y1-y0)*(h-T-B);
 ctx.fillStyle=color('--panel','#fff');ctx.fillRect(0,0,w,h);ctx.font='10.5px system-ui, sans-serif';ctx.fillStyle=color('--muted','#4b6175');ctx.strokeStyle=color('--line','#d3dfe8');ctx.lineWidth=1;ctx.textAlign='left';ctx.fillText(title,L,13);
 ctx.textAlign='right';for(const v of ys){ctx.beginPath();ctx.moveTo(L,Y(v));ctx.lineTo(w-R,Y(v));ctx.stroke();ctx.fillText(String(v),L-5,Y(v)+4);}
 ctx.textAlign='center';for(const v of xs){ctx.beginPath();ctx.moveTo(X(v),T);ctx.lineTo(X(v),h-B);ctx.stroke();ctx.fillText(String(v),X(v),h-B+13);}ctx.fillText(unit,(L+w-R)/2,h-4);
 ctx.save();ctx.beginPath();ctx.rect(L,T,w-L-R,h-T-B);ctx.clip();
 for(const [i,f] of curves.entries()){ctx.beginPath();for(let k=0;k<=w;k++){const v=x0+(x1-x0)*k/w;k?ctx.lineTo(X(v),Y(f(v))):ctx.moveTo(X(v),Y(f(v)));}ctx.strokeStyle=i?color('--accent','#126580'):color('--muted','#4b6175');ctx.lineWidth=i?2:1.2;ctx.setLineDash(i?[]:[5,4]);ctx.stroke();}
 ctx.restore();ctx.setLineDash([]);
}
const setupTicks=(a,b)=>{const raw=(b-a)/6,p=10**Math.floor(Math.log10(raw)),step=[1,2,5,10].map(v=>v*p).find(v=>v>=raw),out=[];for(let v=Math.ceil(a/step)*step;v<=b+1e-9;v+=step)out.push(+v.toFixed(6));return out;};
const setupList=(id,rows)=>$(id).replaceChildren(...rows.flatMap(([a,b])=>{const t=document.createElement('dt'),d=document.createElement('dd');t.textContent=a;d.textContent=b;return [t,d];}));
function paintWaveSetup(error){
 for(const n of document.querySelectorAll('#waveSetup [data-period]'))n.hidden=n.dataset.period!==val('srcPeriodFrom');
 for(const box of document.querySelectorAll('#waveSetup [data-group]'))for(const n of box.querySelectorAll('input,select'))if(n.id!==box.dataset.group)n.disabled=val(box.dataset.group)!=='On'&&!(n.id==='srcDepth'&&val('srcBubble')==='On');
 $('waveSetupExport').disabled=!!error;if(error){setupList('waveSetupFacts',[]);$('waveSetupNote').textContent='';return;}
 const c=setupReading(),a=signatureData(setupBase(c)),b=signatureData(c),at=c=>t=>waveValue(c,t/1000),relative=waveSourceActive(c)&&c.srcScale==='Relative to pulse',lim=Math.max(1,b.size)*1.1;
 const from=Math.min(a.from,b.from)*1050-5,to=Math.max(a.to,b.to)*1050+5;setupPlot('waveSetupTime',[at(setupBase(c)),at(c)],[from,to],[-lim,lim],setupTicks(from,to),lim>1.2?setupTicks(-lim,lim):[-1,0,1],relative?'Amplitude relative to the pulse':'Normalized amplitude','Time (ms)');
 const top=Math.max(...a.amp),most=Math.max(...b.amp),ref=relative?top:most,db=(d,r)=>f=>{const x=f/d.df,k=Math.floor(x),u=x-k;return Math.max(-80,20*Math.log10(Math.max(1e-9,((d.amp[k]||0)*(1-u)+(d.amp[k+1]||0)*u)/r)));};
 let edge=0;a.amp.forEach((v,k)=>{if(v>.01*top)edge=k*a.df;});const high=Math.max(20,Math.ceil(edge*1.1/10)*10),roof=relative?12:3;setupPlot('waveSetupSpectrum',[db(a,top),db(b,ref)],[0,high],[-48,roof],setupTicks(0,high),[-48,-36,-24,-12,0],'Amplitude (dB)','Frequency (Hz)');
 const band=d=>{const m=Math.max(...d.amp);let lo=-1,hi=0,peak=0;d.amp.forEach((v,k)=>{if(v>=m*.3162){if(lo<0)lo=k;hi=k;}if(v===m)peak=k;});return [lo*d.df,hi*d.df,peak*d.df];},[lo,hi,peak]=band(b),cos=Math.cos(c.srcAngle*Math.PI/180),notch=d=>[1,2].map(k=>(k*c.srcVelocity/(2*d*cos)).toFixed(0)).join(', ')+' Hz',rows=[['Peak frequency',peak.toFixed(1)+' Hz'],['Band at −10 dB',lo.toFixed(1)+'–'+hi.toFixed(1)+' Hz'],['Length above 1%',((b.to-b.from)*1000).toFixed(0)+' ms']];
 if(c.srcGhost==='On')rows.push(['Source ghost delay',(2000*c.srcDepth*cos/c.srcVelocity).toFixed(1)+' ms'],['Source ghost notches',notch(c.srcDepth)]);
 if(c.srcRecGhost==='On'&&c.srcReceiver!=='Dual sensor'){rows.push(['Receiver ghost delay',(2000*c.srcRecDepth*cos/c.srcVelocity).toFixed(1)+' ms']);if(c.srcReceiver==='Pressure'&&!(c.srcRecDeep>c.srcRecDepth))rows.push(['Receiver ghost notches',notch(c.srcRecDepth)]);}
 if(c.srcBubble==='On')rows.push(['Bubble period',(1000*waveBubblePeriod(c)).toFixed(0)+' ms'],['Pulse / first bubble',c.srcBubbleAmp?(100/c.srcBubbleAmp).toFixed(1):'no bubble']);
 setupList('waveSetupFacts',rows);$('waveSetupNote').textContent=(c.srcArray==='On'&&!c.srcAngle?'Array length has no effect at 0° take-off. ':'')+setupDoubles(c);
}
// Starting points. Everything not named here goes back to its default.
const methodPresets={
 'Quick look':{modelMethod:'psf',engineAccuracy:'Fast'},
 'Interpretation section':{modelMethod:'psf',engineDensity:'Model'},
 'Image of a streamer survey':{modelMethod:'psf',psfKernel:'Survey',engineDensity:'Model'},
 'Short streamer, no shots beyond the line':{modelMethod:'psf',psfKernel:'Survey',engineDensity:'Model',illFar:2500,illExtra:0},
 'Platform gap in the survey':{modelMethod:'psf',psfKernel:'Survey',engineDensity:'Model',illFar:4000,illGap:1500},
 'Far angles of a survey, 25–35°':{modelMethod:'psf',psfKernel:'Survey',engineDensity:'Model',angleStack:'On',angleFrom:25,angleTo:35},
 'Internal multiples':{modelMethod:'reflectivity',engineDensity:'Model'},
 'Marine multiples, free surface':{modelMethod:'reflectivity',engineDensity:'Model',rfSurface:95,rfSeabed:'On'},
 'Elastic far angles, all multiples':{modelMethod:'elastic',engineDensity:'Model',angleStack:'On',angleFrom:20,angleTo:35},
 'Converted waves (PS), 10–30°':{modelMethod:'elastic',engineDensity:'Model',elWave:'PS',angleStack:'On',angleFrom:10,angleTo:30},
 'Elastic with diffractions, 5–35°':{modelMethod:'elastic',engineDensity:'Model',elDiffraction:'Unmigrated',angleStack:'On',angleFrom:5,angleTo:35},
 'Converted waves, migrated, 10–30°':{modelMethod:'elastic',engineDensity:'Model',elDiffraction:'Migrated',elWave:'PS',angleStack:'On',angleFrom:10,angleTo:30},
 'AVO intercept, 0–30°':{modelMethod:'psf',engineDensity:'Model',angleStack:'Intercept',angleFrom:0,angleTo:30},
 'AVO gradient, 0–30°':{modelMethod:'psf',engineDensity:'Model',angleStack:'Gradient',angleFrom:0,angleTo:30},
 'Near angle stack, 5–15°':{modelMethod:'psf',engineDensity:'Model',angleStack:'On',angleFrom:5,angleTo:15},
 'Far angle stack, 25–35°':{modelMethod:'psf',engineDensity:'Model',angleStack:'On',angleFrom:25,angleTo:35},
 'Unmigrated, with diffractions':{modelMethod:'oneway',engineDensity:'Model'},
 'Migrated with 6 % low velocity':{modelMethod:'ermmig',engineDensity:'Model',migVelocity:94},
 'Migrated with 6 % high velocity':{modelMethod:'ermmig',engineDensity:'Model',migVelocity:106},
 'Migrated field data':{modelMethod:'ermmig',engineDensity:'Model',migSmooth:200,migNoise:8,migRecord:'Survey only',migAngle:45},
 'Reference image, reverse time':{modelMethod:'ermmig',engineDensity:'Model',engineBase:'erm',engineMigration:'rtm'}
};
const methodNames={convolution:'Conventional 1D convolution',ray:'Ray tracing',eikonal:'Eikonal / fast sweeping',fmm:'Eikonal / fast marching',dijkstra:'Dijkstra / shortest paths'};
// What a section made with these settings holds, and what it leaves out.
function methodHolds(c){
 const m=c.modelMethod,ray=['ray','eikonal','fmm','dijkstra'].includes(m),layered=m==='reflectivity'||m==='elastic',wave=m==='erm'||m==='ermmig'&&c.engineBase==='erm',on=v=>Number(v)>0,stack=c.angleStack&&c.angleStack!=='Off'&&engineStacks(m);
 return [
  ['Primary reflections',true],
  ['Amplitude change with angle',stack||m==='convolution'&&c.elasticMode==='zoeppritz'||ray],
  ['Internal multiples',layered&&c.rfMultiples!=='None'||wave||m==='convolution'&&on(c.internalMultiples)],
  ['Free-surface multiples',layered&&on(c.rfSurface)&&c.elWave!=='PS'||m==='reflectivity'&&on(c.rfSurface)||m==='convolution'&&on(c.multiples)],
  ['Transmission losses',m==='elastic'||m==='reflectivity'&&(c.rfMultiples!=='None'||c.rfTransmission!=='Off')||wave],
  ['Converted waves',m==='elastic'&&(c.elWave==='PS'||stack&&c.elConversions!=='Off')||m==='convolution'&&!!c.converted],
  ['Diffractions and bow ties',engineUnmigrated(m,c)],
  ['Shadows and gaps of the survey',m==='psf'&&c.psfKernel==='Survey'],
  ['Limited dip and lateral resolution',m==='psf'||m==='ermmig'||m==='elastic'&&c.elDiffraction==='Migrated'],
  ['Migration artefacts',m==='ermmig'],
  ['Absorption (Q)',on(c.qFactor)]];
}
@@SEIS_INCLUDE:src/method-checks.js@@
function paintMethodSetup(error,refresh=()=>{}){
 const m=val('modelMethod');$('methodSetupTitle').textContent='Method — '+(engineNames[m]||methodNames[m]);$('engineAdvanced').hidden=!engineNames[m];$('methodSetup').querySelector('.setupReset').hidden=!engineNames[m]&&m!=='convolution';
 $('methodSetupText').textContent=engineNames[m]?'What this section holds, and estimates for these settings.':m==='convolution'?'Each trace is the sum of its reflections convolved with the wavelet. There is no grid, aperture or migration to set. Full 1D reflectivity adds exact internal multiples and transmission losses. Use the Wavelet window for the signature and Effects for ghosts, multiples and lateral smoothing.':'Traces reflected rays through the overburden and stacks them at migrated positions. More angles, stations and smaller cells improve accuracy and take longer.';
 {let c=null;try{c=config(true)}catch{}$('methodHolds').replaceChildren(...(c?methodHolds(c):[]).map(([t,yes])=>{const n=document.createElement('li');n.textContent=t;n.className=yes?'':'no';n.setAttribute('aria-label',t+(yes?': yes':': no'));return n;}));}
 {let c=null;try{if(D&&!error)c=engineNames[m]?engineTrial():{...config(true),maxDepth:D.c.maxDepth}}catch{}if(c&&c.regional)c=null;paintMethodChecks(c,refresh);methodLight.paint(c);}
 const rows=[];let note='';
 if(engineNames[m]&&!error)try{
  const c=engineTrial(),p=forwardEngines.enginePlan(c,undefined,cpuCount()),g=p.g,w=forwardEngines.engineWavelet(c,p.o.threshold,p.o.high);
  rows.push(['Modelled band',w.low.toFixed(1)+'–'+w.high.toFixed(1)+' Hz'],['Velocity range',p.s.vmin.toFixed(0)+'–'+p.s.vmax.toFixed(0)+' m/s'],['Lateral resolution, about',(p.s.vmin/(4*effectFreq(c)*Math.sin(p.o.angle*Math.PI/180))).toFixed(0)+' m']);
  if(p.reflectivity)rows.splice(2,1,['Interfaces, up to',String(p.layers)],['Frequencies',String(p.nf)],...(p.elastic?[['Plane waves per trace',String(p.waves)]]:[]),...(p.scatter?[['Wave grid',g.nx+' × '+g.nz],['Wave passes',String(p.scatter.rays.length)]]:[]));
  else if(g)rows.push(['Grid',g.nx+(g.ny>1?' × '+g.ny:'')+' × '+g.nz],['Node spacing',g.hx.toFixed(1)+' × '+g.dz.toFixed(1)+' m'],['Record',(p.record*1000).toFixed(0)+' ms'],...(p.model==='oneway'?[['Frequencies',String(p.nf)]]:[]));else rows.push(['Lateral node spacing',p.grid.hx.toFixed(1)+' m'],['Patches',String(p.patches.length)]);
  if(p.erm)rows.push(['Finite-difference cell',p.erm.h.toFixed(2)+' m'],['Finite-difference cells',(p.erm.cells/1e6).toFixed(2)+' million'],['Time step',(p.erm.dt*1000).toFixed(3)+' ms'],['Time steps',String(p.erm.nt)],['Points per shortest wavelength',p.erm.points.toFixed(1)]);
  rows.push(['Memory, estimated',Math.max(1,Math.round(p.bytes/1048576))+' MiB'],['CPU time, estimated',p.seconds<1?'under 1 s':p.seconds<90?Math.round(p.seconds)+' s':Math.round(p.seconds/60)+' min']);note=p.notes.join(' ')+engineSkipped(c);
 }catch(e){note=e.message;}
 setupList('methodSetupFacts',rows);$('methodSetupNote').textContent=note;
}
// The current settings on the last model extent, for estimates.
function engineTrial(){const c=config(true);c.maxDepth=D?D.c.maxDepth:3000;if(c.domain==='Depth')c.ns=Math.round(c.maxDepth/c.dz)+1;engineValidate(c);return c;}
{
 const defaults=list=>{for(const n of list){const v=sourceDefaults[n.id]??engineDefaults[n.id];if(v!==undefined)n.value=String(v);}};
 const wrap=id=>$(id).parentElement,wave=setupWindow('waveSetup',{
  borrow:[[()=>[wrap('wave'),wrap('freq'),$('ormsbyControls'),$('klauderControls'),...document.querySelectorAll('#step2 [data-wave]'),wrap('wavePhaseType'),wrap('wavePhase')],'waveSetupPulse']],
  paint:paintWaveSetup,check:()=>signatureOf(setupReading()),reset:list=>defaults(list.filter(n=>n.id in sourceDefaults))}),
 method=setupWindow('methodSetup',{borrow:[[()=>[wrap('modelMethod'),$('depthSampling'),$('timeSamples'),$('timeInterval'),wrap('seed')],'methodSetupBasic']],
  paint:text=>paintMethodSetup(text,()=>method.refresh()),check:()=>{if(engineNames[val('modelMethod')])engineTrial();else engineValidate({modelMethod:val('modelMethod'),angleStack:val('angleStack'),angleFrom:num('angleFrom'),angleTo:num('angleTo')});},reset:list=>{defaults(list.filter(n=>n.closest('#engineAdvanced,#methodStack')));engineUI();}});
 for(const name of Object.keys(methodPresets))$('methodSetupPreset').add(new Option(name,name));
 $('methodSetupPreset').onchange=()=>{const p=methodPresets[val('methodSetupPreset')];if(!p)return;for(const [k,v] of Object.entries({...engineDefaults,...p}))$(k).value=String(v);if(p.illGap&&D)$('illGapAt').value=String(Math.round((D.c.nx-1)*D.c.dx/2));$('modelMethod').dispatchEvent(new Event('change'));$('methodStackRange').value='';engineUI();method.refresh();};
 $('methodStackRange').onchange=()=>{const a=val('methodStackRange').split(',');if(a[1]){$('angleFrom').value=a[0];$('angleTo').value=a[1];method.refresh();}};for(const id of ['angleFrom','angleTo'])$(id).addEventListener('input',()=>{$('methodStackRange').value='';});for(const id of ['psfKernel','angleStack','rfMultiples','elWave','elDiffraction'])$(id).addEventListener('change',engineUI);
 $('methodCompareOpen').onclick=()=>studioMethodCompare.open();
 $('waveSetupOpen').onclick=()=>{$('waveSetupPreset').value='';wave.open();};$('methodSetupOpen').onclick=()=>{$('methodSetupPreset').value='';$('methodStackRange').value='';method.open();};
 for(const name of Object.keys(sourcePresets))$('waveSetupPreset').add(new Option(name,name));
 $('waveSetupPreset').onchange=()=>{const p=sourcePresets[val('waveSetupPreset')];if(!p)return;for(const [k,v] of Object.entries({...sourceDefaults,...p}))$(k).value=String(v);wave.refresh();};
 for(const n of document.querySelectorAll('[data-source]'))n.addEventListener('change',()=>{$(n.dataset.source).value=n.checked?'On':'Off';setupChanged($(n.dataset.source));});
 for(const k of [...Object.keys(sourceDefaults),'wave','ghost','receiverGhost'])$(k).addEventListener('change',()=>{updateWave();setupChips();});
 // Same text layout that the Custom wavelet reads.
 $('waveSetupExport').onclick=()=>{const c=setupReading(),d=signatureData(c),step=Math.min(.002,1/(8*waveHigh(c))),rows=['# time ms, amplitude\n'];for(let k=Math.floor(d.from/step)-2;k<=Math.ceil(d.to/step)+2;k++)rows.push((k*step*1000).toFixed(4)+', '+waveValue(c,k*step).toPrecision(7)+'\n');download('far_field_signature.csv',rows,'text/csv');};
 setupChips();
}

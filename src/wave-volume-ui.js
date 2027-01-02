// Window for 3D acoustic shots, small 3D surveys and zero-offset volumes on the generated model.
const studioWaveVolume=(()=>{
'use strict';
const box=$('waveVolume'),HOME={az:.6,el:.5,zoom:1},FRAMES=60;
let job=0,workers=[],scan=null,result=null,live=null,timer=0,rate=80,seen=null,view={...HOME},line={x:0,y:0},palette='',fields={},boxes={},recording=false,shown=0,chosen=false,pick={x:0,y:0},map=null,image=null,spot={x:0,y:0},gpu=null,gpuReady=false,gpuRate=1500,nativeRate=90*Math.max(2,navigator.hardwareConcurrency||4),solidRate=400,nativeSolid=30*Math.max(2,navigator.hardwareConcurrency||4),places={wave:0,image:0},viewed='wave';
const say=(t,bad)=>{if(!box.open&&t&&(bad||running()||/^3D waves: /.test($('status').textContent)))$('status').textContent='3D waves: '+t;$('w3Status').textContent=t;$('w3Status').classList.toggle('rsBad',!!bad)},fmt=(v,d=3)=>String(Number(v.toPrecision(d))),clip=(v,a,b)=>Math.max(a,Math.min(b,v)),running=()=>!$('w3Stop').hidden;
const n=id=>{const e=$(id);if(!e.value||!e.checkValidity())throw Error('Check '+e.labels[0].firstChild.textContent.trim().replace(/ \(.*/,'').toLowerCase()+'.');return Number(e.value)};
const imaging=()=>!!image&&$('w3Mode2').value!=='wave',turned=()=>$('w3Mode2').value==='turned';
const extent=c=>({width:(c.nx-1)*c.dx,length:c.ny>1?(c.ny-1)*c.dy:0,depth:c.importGrid?(c.importGrid.nz-1)*c.importGrid.dz:c.maxDepth});
const column=(c,x,y)=>{const i=clip(x/c.dx,0,c.nx-1),j=c.ny>1?clip(y/c.dy,0,c.ny-1):0;return c.importGrid?{x:i,y:j}:earthColumn(c,i,j)};
// Velocity range and mean time to the base, from a coarse scan.
function range(c){
 const f0=$('w3Soft').value.trim(),soft=f0===''||!(Number(f0)>=0)?shearFloor(c,true):Number(f0);if(scan?.c===c&&scan.soft===soft)return scan;const {width,length,depth}=extent(c),mx=Math.min(c.nx,24),my=Math.min(c.ny,16);let vmin=Infinity,vmax=0,slow=0,count=0,smin=Infinity,bed=Infinity,low=0;const flat=anisotropic(c)?{...c,anisoMode:'VTI'}:null,wet=c.importGrid&&!c.importGrid.vsValues;
 for(let i=0;i<mx;i++)for(let j=0;j<my;j++){const col=column(c,i*width/Math.max(1,mx-1),j*length/Math.max(1,my-1));if(!c.importGrid){bed=Math.min(bed,col.water);low=Math.max(low,col.water)}for(let k=0;k<200;k++){const z=(k+.5)*depth/200,v=earthMaterial(c,col,z)[0],w=wet&&Math.abs(v-1500)<30?0:firmShear(earthShear(c,col,z,v),v,soft),[e,d]=flat?anisoValues(flat,col,z):[0,0];if(w>0)smin=Math.min(smin,w*Math.sqrt(Math.max(.3,1+Math.min(0,.5*(e-d)*v*v/(w*w)))));vmin=Math.min(vmin,v*Math.sqrt(1+2*Math.min(0,d)));vmax=Math.max(vmax,v*Math.sqrt(1+2*Math.max(0,e,d)));slow+=1/v;count++}}
 return scan={c,soft,vmin,vmax,smin:Math.min(smin,vmin),seabed:low-bed<.5&&low>0?low:0,wet:c.importGrid?vmin<1550:bed>0&&bed<Infinity,slow:slow/count};
}
// The GPU is opened once and kept. Automatic leaves software adapters alone, because the CPU engine is faster.
const onGPU=()=>val('w3Device')==='GPU'||val('w3Device')==='Automatic'&&gpuReady,gpuLimits=(aniso,lossy)=>({cells:gpu?volumeGPUCells(gpu,aniso,lossy):volumeGPULimits.cells,work:volumeGPULimits.work}),solidLimits=(lossy,tilt)=>({cells:gpu?volumeElasticCells(gpu,lossy,tilt):volumeElasticLimits.cells,work:volumeElasticLimits.work,edge:volumeElasticLimits.edge}),solid=()=>$('w3Mode').value==='shot'&&$('w3Physics').value==='elastic';
async function openGPU(){if(gpu?.lost)gpu=null;return gpu||=await volumeGPUOpen()}
// Values typed while the GPU starts stay.
let typed=false,sized='',startFreq='',freqTyped=false;for(const t of ['input','change'])box.addEventListener(t,()=>{typed=true},true);
async function probe(){if(window.studioHost?.here)try{await studioNative.look();if(!running())describe()}catch{}try{if(!gpuReady&&await engineRealGPU()){await openGPU();gpuReady=true;if(!typed&&D&&!busy&&!liveDirty&&!running()&&!live)reset();describe()}}catch{gpuReady=false}}
// One session per run. Without a working GPU the run moves to the CPU, on the same grid.
async function session(p,model,options,native=false){if(native)try{return await studioNative.session(p,model,options)}catch(e){if(/Invalid (velocity|elastic)|Anisotropic waves/.test(e.message))throw e;return {failed:e.message}}try{const g=await openGPU();return model.c33?await volumeElasticSession(g,p,model):await volumeGPUSession(g,p,model,options)}catch(e){if(/Invalid (velocity|elastic)/.test(e.message))throw e;return {failed:e.message}}}
const onCPU=(p,q)=>{const c=volumePlan({...q,limits:null,threads:cpuCount(),grid:p});c.vmax=p.vmax;return c};
function settings(){
 if(!D||busy||liveDirty)throw Error('Generate an up-to-date model first.');const c=D.c;if(c.nx<2)throw Error('The survey needs at least two traces along X.');
 const elastic=solid(),aniso=anisotropic(c),tilt=aniso&&c.anisoMode==='TTI';if(elastic&&!onGPU()&&!studioNative.here)throw Error(navigator.gpu?'3D elastic waves run on the GPU only. '+(val('w3Device')==='CPU'?'Set Run on to Automatic or GPU.':'No fast GPU was found. Set Run on to GPU to try the one here.'):'3D elastic waves need the Windows program, or a browser with WebGPU such as Chrome or Edge.');
 const e=extent(c),{vmin:slowest,vmax,smin,seabed,soft}=range(c),vmin=elastic?smin:slowest,zero=$('w3Mode').value==='zero',flat=c.ny<2,k=zero?.5:1,x0=n('w3X0'),x1=n('w3X1'),width=x1-x0,y0=flat?0:n('w3Y0'),length=flat?n('w3Width'):n('w3Y1')-y0,depth=n('w3Depth');
 if(!(width>0&&x1<=e.width+1e-6))throw Error('X must run from 0 to '+fmt(e.width,6)+' m.');if(!flat&&!(length>0&&y0+length<=e.length+1e-6))throw Error('Y must run from 0 to '+fmt(e.length,6)+' m.');if(depth>e.depth+1e-6)throw Error('The model ends at '+fmt(e.depth,6)+' m depth.');
 const dy=flat?Math.min(c.dx,length/16):c.dy,light=tilt?elastic?[2,2]:[4,2.5]:aniso&&!elastic?[1.4,1.4]:[1,1],q={mode:val('w3Q')};if(q.mode==='uniform')Object.assign(q,{qp:n('w3Qp'),qs:elastic?n('w3Qs'):n('w3Qp')/2});
 const lossy=q.mode!=='off',loss=lossy?elasticRelaxation(n('w3Freq')):null,s={c,zero,flat,elastic,aniso,tilt,soft:elastic?soft:0,q:lossy?q:null,light,cost:lossy?light.map((v,i)=>v*(elastic?2:i?1.6:tilt?1.3:1.8)):light,parts:elastic?4:1,x0,y0,depth,free:!zero&&$('w3Free').checked,freq:n('w3Freq')};
 const nsx=zero?1:n('w3NX'),nsy=zero?1:n('w3NY'),shots=nsx*nsy;if(shots>400)throw Error(shots+' shots are too many. The limit is 400.');
 // Rock is stiffer for the highest frequencies than at the peak.
 const least=c.customBodies?.some(b=>b.qp)?10:Math.max(10,q.qp||(q.mode==='rock'?7:14)*(vmax/1000)**2.2),firm=lossy?Math.sqrt(loss.factor(least)[0]):1;
 const request={width,length,depth,dx:c.dx,dy,vmin:vmin*k*.99,vmax:vmax*k*1.05*firm,loss,freq:s.freq,record:n('w3Record'),sample:Number(val('w3Sample')),accuracy:val('w3Accuracy'),free:s.free,...(aniso&&!elastic?{aniso}:{}),tilt,...(elastic&&seabed<depth?{seabed}:{})},all=cpuCount();
 s.request=request;s.gpu=onGPU();s.native=!s.gpu&&studioNative.here;if(s.gpu)request.limits=elastic?solidLimits(lossy,tilt):gpuLimits(aniso,lossy);
 // A grid that is too large for the graphics card runs in the memory of the computer.
 if(s.gpu&&studioNative.here&&val('w3Device')==='Automatic')try{volumePlan({...request,threads:1})}catch{s.gpu=false;s.native=true}
 if(s.native)request.limits=elastic?studioNative.solidLimits(lossy,tilt):studioNative.limits(aniso,tilt,lossy);s.plan=volumePlan({...request,threads:s.gpu||s.native?1:all});
 const p=s.plan,low=s.free&&!elastic?1:0,node=(v,h,m,what)=>{const i=Math.round(v/h);if(i<0||i>=m)throw Error(what+' lies outside the model area.');return i};
 const line1=(at,count,id,h,m)=>{const gap=count>1?n(id):0,q=Array.from({length:count},(_,i)=>node(at+(i-(count-1)/2)*gap,h,m,count>1?'A shot':'The shot'));if(new Set(q).size<count)throw Error('Shots fall on the same grid node. Use a wider shot spacing.');return q};
 s.sx=zero?[]:line1(n('w3X')-x0,nsx,'w3DX',p.hx,p.nx);s.sy=zero?[]:line1(n('w3Y')-y0,nsy,'w3DY',p.hy,p.ny);const sz=zero?0:Math.max(s.free&&!(elastic&&$('w3Source').value==='force')?1:low,node(n('w3SZ'),p.hz,p.nz,'The shot'));s.shots=zero?[null]:s.sx.flatMap(x=>s.sy.map(y=>({x,y,z:sz,...(elastic?{type:$('w3Source').value}:{})})));
 // The movie follows the shot in the middle.
 s.filmed=(nsx>>1)*nsy+(nsy>>1);s.shot=s.shots[s.filmed];s.far=!zero&&$('w3Far').value?n('w3Far'):Infinity;s.receiverZ=zero?0:Math.max(low,node(n('w3RZ'),p.hz,p.nz,'The receivers'));
 // Pressure is zero at the free surface. Hydrophones below it stay below it on a coarse grid.
 if(elastic&&s.free&&!s.receiverZ&&n('w3RZ')>0&&range(c).wet)s.receiverZ=1;s.hushed=elastic&&s.free&&!s.receiverZ;
 const gx=Math.max(1,Math.round(n('w3GX')/p.hx)),gy=Math.max(1,Math.round(n('w3GY')/p.hy)),ox=s.shot?s.shot.x%gx:0,oy=s.shot?s.shot.y%gy:0;s.rx=[];s.ry=[];for(let i=ox;i<p.nx;i+=gx)s.rx.push(i);for(let j=oy;j<p.ny;j+=gy)s.ry.push(j);
 const stations=s.rx.length*s.ry.length;if(stations>60000)throw Error(stations+' receivers are too many. Use a wider trace spacing (limit 60000).');
 s.live=s.shots.map(q=>{const a=[];s.rx.forEach((i,b)=>s.ry.forEach((j,d)=>{if(!q||Math.hypot((i-q.x)*p.hx,(j-q.y)*p.hy)<=s.far+1e-6)a.push(b*s.ry.length+d)}));return Int32Array.from(a)});if(s.live.some(a=>!a.length))throw Error('A shot has no receiver within the largest offset.');
 const traces=s.traces=s.live.reduce((a,q)=>a+q.length,0);if(traces*p.ns*4*s.parts>1.5e9)throw Error('The records need '+(traces*p.ns*4*s.parts/1e9).toFixed(1)+' GB. Use fewer shots, a wider trace spacing or a smaller largest offset.');
 s.slices=s.shot?{x:s.shot.x,y:s.shot.y,z:p.nz>>1}:{x:p.nx>>1,y:p.ny>>1,z:p.nz>>1};// Shots run side by side where memory allows. Every team of workers takes one shot at a time.
 const budget=Math.min(8,Number($('studioMemoryBudget').value))*1073741824*.7,store=traces*p.ns*4*s.parts+p.nx*p.ny*p.nz*((elastic?tilt?44:32:tilt?24:aniso?16:8)+(lossy?elastic?8:4:0))+FRAMES*4*3*65536;s.teams=1;s.bytes=(s.gpu||s.native?0:p.bytes)+store+s.live[0].length*p.ns*4;
 if(!s.gpu&&!s.native)for(let t=Math.min(shots,all);t>1;t--){const q=volumePlan({...request,threads:Math.floor(all/t)}),bytes=q.bytes*t+store+t*s.live[0].length*p.ns*4;if(bytes<budget){s.teams=t;s.plan=q;s.bytes=bytes;break}}
 return s;
}
const seconds=s=>{const p=s.plan;return Math.ceil(s.shots.length/s.teams)*(p.work*s.cost[s.gpu?1:0]/((s.elastic?s.native?nativeSolid:solidRate:s.gpu?gpuRate:s.native?nativeRate:rate*p.slabs)*1e6)+p.nx*p.ny*p.nz*3e-7)+p.nx*p.ny*p.nz*1.2e-6},lasts=t=>t<90?Math.max(1,Math.round(t))+' s':t<5400?Math.round(t/60)+' min':fmt(t/3600,2)+' h';
function describe(){
 const c=D?.c;$('w3Shot').hidden=$('w3Mode').value==='zero';$('w3Line').hidden=!(solid()&&!onGPU()&&!studioNative.here);box.querySelector('.w3Soft').hidden=!solid();for(const e of box.querySelectorAll('.w3Loss'))e.hidden=$('w3Q').value!=='uniform'||e.classList.contains('w3LossS')&&!solid();for(const e of box.querySelectorAll('.w3Waves'))e.hidden=$('w3Mode').value==='zero'||e.classList.contains('w3Solid')&&!solid();for(const [e,id] of [[box.querySelectorAll('.w3Many')[0],'w3NX'],[box.querySelectorAll('.w3Many')[1],'w3NY']])e.hidden=!(Number($(id).value)>1);$('w3WidthRow').hidden=!c||c.ny>1;for(const e of box.querySelectorAll('.w3Line'))e.hidden=!!c&&c.ny<2;if(running())return;
 if(!studioModelCurrent()){$('w3Plan').textContent='';$('w3Run').disabled=false;say('The model is not up to date. Run updates it first.');return}
 try{const s=settings(),p=s.plan,t=seconds(s);$('w3Plan').textContent=p.nx+' × '+p.ny+' × '+p.nz+' nodes of '+[p.hx,p.hy,p.hz].map(v=>fmt(v)).join(' × ')+' m, '+fmt(p.cells/1e6)+' million cells with edges, '+p.nt+' steps, '+(s.shots.length>1?s.shots.length+' shots, ':'')+s.traces+' traces'+(s.aniso?', '+s.c.anisoMode+' rock':'')+(s.q?', attenuation':'')+(s.soft?', shear at least '+s.soft+' m/s':'')+(s.shot?'. On this grid the shot is '+fmt(s.shot.z*p.hz)+' m deep and the receivers '+fmt(s.receiverZ*p.hz)+' m':'')+'. About '+lasts(t)+(s.gpu?' on the GPU.':s.native?' on all cores of this computer.':' on '+p.slabs*s.teams+' threads.');$('w3Run').disabled=false;if($('w3Status').classList.contains('rsBad'))say('')}
 catch(e){$('w3Plan').textContent='';$('w3Run').disabled=true;say(e.message,true)}
}
// Values that suit the model and finish in well under a minute on this computer.
function reset(whole){
 const c=D.c,e=extent(c),{vmin,slow}=range(c),put=(id,v)=>{$(id).value=v},round=(v,d)=>Math.round(v/d)*d,flat=c.ny<2,across=flat?Math.min(800,e.width/2):e.length;
 const deep=Math.min(e.depth,5000);put('w3Depth',fmt(deep,6));put('w3NX',1);put('w3NY',1);put('w3Far','');put('w3Record',clip(Math.ceil(2.3*slow*deep*10)/10,.5,6));put('w3Sample',4);
 const place=(f,freq)=>{put('w3Smooth',Math.round(.4/slow/freq/10)*10);const w=round(Math.max(8*c.dx,e.width*f),c.dx),l=flat?across:round(Math.max(8*c.dy,across*f),c.dy),x0=Math.max(0,round((e.width-w)/2,c.dx)),y0=flat?0:Math.max(0,round((e.length-l)/2,c.dy));put('w3X0',x0);put('w3X1',Math.min(e.width,x0+w));put('w3Y0',y0);put('w3Y1',flat?0:Math.min(e.length,y0+l));put('w3Width',Math.round(l));put('w3X',round(x0+w/2,c.dx));put('w3Y',flat?Math.round(l/2):round(y0+l/2,c.dy));put('w3Freq',freq);const g=Math.max(c.dx,w/100);put('w3DX',fmt(Math.max(c.dx,round(w/8,c.dx)),6));put('w3DY',fmt(Math.max(flat?c.dx:c.dy,round(l/8,flat?c.dx:c.dy)),6));put('w3GX',fmt(g,4));put('w3GY',fmt(Math.max(flat?c.dx:c.dy,l/100),4))};
 let done=false;// The widest area that allows a useful frequency.
 for(const [f,list] of whole===true?[[1,[12,10,8,6,5,4,3,2.5,2]]]:[[1,[25,20,15,12,10]],[.7,[15,12,10]],[1,[8]],[.5,[10,8]],[.7,[8]],[1,[6]],[.5,[6]],[.35,[8,6]],[.2,[8,6,5]],[.1,[8,6,5]],[.05,[8,5]],[.02,[8,5,3]]]){for(const q of list)try{place(f,q);if(seconds(settings())<(whole===true?90:40)){done=true;break}}catch{}if(done)break}
 if(!done)place(1,8);startFreq=$('w3Freq').value;freqTyped=false;
}
/* Model on the grid. Every node takes the average over its cell where the two ends of the cell differ. */
async function build(s,stopped){
 const {c,plan:p}=s,threads=cpuCount(),run=++enginePool.run,rows=s.flat?1:p.ny,plane=p.ny*p.nz,all=s.elastic?volumeElasticModel(p.nx*plane,!!s.q,s.tilt):{vp:new Float32Array(p.nx*plane),rho:new Float32Array(p.nx*plane),...(s.q?{loss:new Float32Array(p.nx*plane)}:{}),...(s.aniso?Object.fromEntries(['eps','delta',...(s.tilt?['ax','ay']:[])].map(k=>[k,new Float32Array(p.nx*plane)])):{})},block=Math.max(1,Math.ceil(p.nx/threads/6));let done=0,raised=0;
 const watch=setInterval(()=>{if(stopped())enginePool.cancel(run,Error(engineCancelled))},60);
 try{
  enginePool.start(threads);await Promise.all(Array.from({length:Math.ceil(p.nx/block)},async(_,k)=>{
   const from=k*block,to=Math.min(p.nx,from+block),q=await enginePool.call('grid',{c,p:{nz:p.nz,hx:p.hx,hy:p.hy,hz:p.hz,x0:s.x0,y0:s.y0,rows,depth:s.depth,elastic:s.elastic,tilt:s.tilt,q:s.q,soft:s.soft,freq:s.freq,run},from,to},k,()=>{},run);
   for(const k in all){const whole=all[k],part=q[k];if(rows===p.ny)whole.set(part,from*plane);else for(let i=from;i<to;i++){const a=part.subarray((i-from)*p.nz,(i-from+1)*p.nz);for(let j=0;j<p.ny;j++)whole.set(a,(i*p.ny+j)*p.nz)}}
   raised+=(q.raised?.[0]||0)*(rows===p.ny?1:p.ny);done+=to-from;if(!stopped()){$('w3Progress').value=.1*done/p.nx;say('Building the 3D model…')}
  }));
 }finally{clearInterval(watch)}
 s.raised=raised/(p.nx*plane);return all;
}
// Velocity on the three planes, thinned like the film.
function planes(s,vp,slices=s.slices){
 const p=s.plan,thin=m=>Math.max(1,Math.ceil(m/256)),[ax,ay,az]=[thin(p.nx),thin(p.ny),thin(p.nz)],mx=Math.ceil(p.nx/ax),my=Math.ceil(p.ny/ay),mz=Math.ceil(p.nz/az),at=(i,j,k)=>vp[(i*p.ny+j)*p.nz+k],{x,y,z}=slices,make=(a,b,f)=>{const q=new Float32Array(a*b);for(let i=0;i<a;i++)for(let j=0;j<b;j++)q[i*b+j]=f(i,j);return q};
 return {mx,my,mz,xz:make(mx,mz,(i,k)=>at(i*ax,y,k*az)),yz:make(my,mz,(j,k)=>at(x,j*ay,k*az)),xy:make(mx,my,(i,j)=>at(i*ax,j*ay,z))};
}
const sizeOf=c=>[c.nx,c.ny,c.dx,c.dy].join();
// Settings that fit the model. They return to defaults when the size of the survey changes.
function adopt(){if(!studioModelCurrent()||seen===D.c)return;const size=sizeOf(D.c);seen=D.c;if(size!==sized||!$('w3X1').value)reset();else if(Number($('w3Depth').value)>extent(D.c).depth)$('w3Depth').value=fmt(Math.floor(extent(D.c).depth),6);sized=size}
async function go(){
 if(!studioModelCurrent()){
  const id=++job;$('w3Run').hidden=true;$('w3Stop').hidden=$('w3Progress').hidden=false;$('w3Progress').value=0;say('Updating the model…');
  try{if(!await studioModelReady(()=>id!==job)||id!==job)return}catch(e){if(id===job){finish();say(e.message,true)}return}
  $('w3Run').hidden=false;$('w3Stop').hidden=$('w3Progress').hidden=true;adopt()
 }
 if(studioNative.here)await studioNative.look().catch(()=>{});let s;try{s=settings();studioCheckAllocation(s.bytes,'3D wave modelling')}catch(e){say(e.message,true);return}
 play(false);const id=++job,d=D,p=s.plan,started=performance.now();let built=false,again=false;const stopped=()=>id!==job||!built&&(busy||D!==d);$('w3Fields').disabled=true;$('w3Run').hidden=true;$('w3Stop').hidden=$('w3Progress').hidden=false;$('w3Progress').value=0;let url='',on=null,note='',model=null;
 const away=async why=>{on?.close?.();on=null;
  // Elastic waves go on with the engine of the program, where there is one.
  if(s.elastic&&s.gpu&&studioNative.here){s.gpu=false;s.native=true;note=' GPU not used: '+why.replace(/\.$/,'')+'.';on=await session(p,model,{},true);if(stopped())throw Error(engineCancelled);if(on.failed)throw Error(on.failed);return}
  if(s.elastic&&s.native)throw Error('The engine of the program stopped: '+why.replace(/\.$/,'')+'.');if(s.elastic)throw Error('The GPU stopped: '+why+'. 3D elastic waves have no CPU version.');note=(s.native?' Engine of the program not used: ':' GPU not used: ')+why.replace(/\.$/,'')+'.';s.gpu=s.native=false;s.plan=onCPU(p,s.request)};
 try{
  model=await build(s,stopped);if(stopped())throw Error(engineCancelled);built=true;const speeds=s.elastic?model.c33.map((v,i)=>Math.sqrt(v/model.rho[i])):model.vp,fast=i=>s.elastic?Math.sqrt(Math.max(1,model.c11[i]/model.c33[i])):(s.aniso?Math.sqrt(1+2*Math.max(0,model.eps[i])):1)*(s.q?Math.sqrt(volumeFirm(p.fade,model.loss[i])):1);
  let top=0,low=Infinity;for(let i=0;i<speeds.length;i++){const v=speeds[i],w=v*fast(i);if(w>top)top=w;if(v<low)low=v}if(!(low>0))throw Error('The model holds an invalid velocity.');p.vmax=top*(s.zero?.5:1);if(p.vmax*p.dt*1.2863*Math.hypot(1/p.hx,1/p.hy,1/p.hz)>=.99)throw Error('The fastest layer was missed by the plan. Choose a higher accuracy.');
  const base=planes(s,speeds);
  live={s,base,vp:speeds,rock:s.aniso&&!s.elastic?model:null,solid:s.elastic&&studioNative.here?model:null,frames:[],parts:new Map()};result=null;image=null;views();fields={};map=null;line={x:s.shot?nearest(s.rx,s.shot.x):s.rx.length>>1,y:s.shot?nearest(s.ry,s.shot.y):s.ry.length>>1};$('w3Sort').value='shot';$('w3Map').value='slice';shown=s.filmed;if(s.elastic){const o=$('w3Part').options[0];o.disabled=s.hushed;o.textContent=s.hushed?'Pressure (zero at the surface)':'Pressure';if(s.hushed&&$('w3Part').value==='0')$('w3Part').value='1'}choices();buttons();draw();
  url=URL.createObjectURL(new Blob([volumeWorkerSource()],{type:'text/javascript'}));
  if(s.gpu||s.native){on=await session(p,model,{zero:s.zero},s.native);if(stopped())throw Error(engineCancelled);if(on.failed)await away(on.failed)}
  const order=[s.filmed,...s.shots.keys()].filter((k,i)=>!i||k!==s.filmed),part=new Float64Array(s.shots.length),begun=performance.now(),records=s.shots.map(()=>null);let next=0,done=0;
  const tick=()=>{const f=part.reduce((x,v)=>x+v,0)/part.length,left=(performance.now()-begun)/1000*(1/Math.max(f,.001)-1);$('w3Progress').value=.1+.9*f;say('Propagating waves '+Math.round(100*f)+' %'+(s.shots.length>1?', '+done+' of '+s.shots.length+' shots':'')+(f>.05&&left>2?', about '+lasts(left)+' left':''))};
  await Promise.all(Array.from({length:s.teams},async()=>{while(next<order.length){
   const k=order[next++],tell=f=>{part[k]=f;tick()};let traces=null;if(on)try{traces=await onGPUShot(on,s,k,stopped,tell)}catch(e){if(stopped())throw Error(engineCancelled);if(/unstable/.test(e.message))throw e;
    // A GPU that was reset gets a second chance, because 3D elastic waves have no other way to run.
    if(s.elastic&&s.gpu&&!again){again=true;say('The GPU was reset. Trying again…');on?.close?.();gpu=null;on=await session(p,model,{zero:s.zero});if(stopped())throw Error(engineCancelled);if(on.failed)await away(on.failed);traces=await onGPUShot(on,s,k,stopped,tell)}else{await away(e.message);if(on)traces=await onGPUShot(on,s,k,stopped,tell)}}traces||=await propagate(s,k,model,url,stopped,tell);if(stopped())throw Error(engineCancelled);
   records[k]=traces;part[k]=1;done++;if(!result){result=Object.assign(live,{records,done,run:id});scale();shown=k;chosen=false}else if(k===s.filmed&&!chosen)shown=k;result.done=done;choices();draw();tick();
  }}));
  const speed=p.work*s.cost[s.gpu?1:0]*s.shots.length/(performance.now()-begun)/1000;if(s.elastic){if(s.native)nativeSolid=clip(speed,1,1e5);else solidRate=clip(speed,.5,1e5)}else if(s.gpu)gpuRate=clip(speed,5,1e5);else if(s.native)nativeRate=clip(speed,20,1e5);else if(!note)rate=clip(speed/(p.slabs*s.teams),5,2000);finish();say((s.zero?'Zero-offset volume':s.elastic?'Elastic 3D '+(s.shots.length>1?'survey of '+s.shots.length+' shots':'shot'):s.shots.length>1?'3D survey of '+s.shots.length+' shots':'3D shot')+' with '+s.traces+' traces in '+lasts2((performance.now()-started)/1000)+(s.gpu?' on the GPU.':s.native?' on all cores.':'.')+note+(s.raised>5e-5?' Epsilon raised to delta in '+fmt(100*s.raised,2)+'% of cells.':''));if(box.open&&live.frames.length&&waveMotion()){$('w3Frame').value=0;play(true)}window.studioResults?.deliver('waves3',true);
 }catch(e){if(id===job){finish();if(!result)live=live?.frames.length?live:null;say(e.message===engineCancelled?'Stopped, because the model changed.'+kept(id):e.message+kept(id),e.message!==engineCancelled)}}
 finally{on?.close?.();if(url)URL.revokeObjectURL(url)}
}
const lasts2=t=>t<90?fmt(t)+' s':lasts(t),kept=run=>result&&result.run===run&&result.done<result.s.shots.length?' '+result.done+' of '+result.s.shots.length+' shots are kept.':'',nearest=(list,v)=>list.reduce((a,q,i)=>Math.abs(q-v)<Math.abs(list[a]-v)?i:a,0);
// One job on a team of workers, one per slab. take gets the result of each slab.
async function team(p,model,url,stopped,make,progress,take){
 const plane=p.ny*p.nz,links=Array.from({length:p.slabs-1},()=>new MessageChannel());
 await Promise.all(Array.from({length:p.slabs},(_,n)=>new Promise((ok,no)=>{
  const w=new Worker(url);workers.push(w);w.onerror=e=>no(Error(e.message||'The 3D run failed.'));
  w.onmessage=({data:m})=>{
   if(stopped()){no(Error(engineCancelled));return}if(m.error){no(Error(m.error));return}
   if(m.progress!==undefined){if(!n)progress(m.progress);return}if(m.frame!==undefined){film(m);return}
   take(m.done);w.terminate();workers=workers.filter(q=>q!==w);ok();
  };
  const clamp=v=>clip(v,0,p.nx-1),a=clamp(p.cuts[n]-volumeLimits.halo-p.edge-1),b=clamp(p.cuts[n+1]-p.edge+volumeLimits.halo)+1,own=x=>x.slice(a*plane,b*plane),m={first:a};for(const k of ['vp','rho','loss','eps','delta','ax','ay'])if(model[k])m[k]=own(model[k]);const parts=Object.values(m).filter(ArrayBuffer.isView).map(v=>v.buffer),q={left:links[n-1]?.port2||null,right:links[n]?.port1||null};
  w.postMessage({plan:p,part:n,model:m,links:q,...make},[...parts,...Object.values(q).filter(Boolean)]);
 })));
}
const stations=(s,k)=>Array.from(s.live[k],r=>[s.rx[Math.floor(r/s.ry.length)],s.ry[r%s.ry.length]]);
const shotOptions=(s,k)=>{const filmed=k===s.filmed;return {shot:s.shots[k],receivers:stations(s,k),receiverZ:s.receiverZ,frames:filmed?FRAMES:0,slices:filmed?s.slices:null}},halt=stopped=>()=>{if(stopped())throw Error(engineCancelled)};
async function onGPUShot(on,s,k,stopped,progress){return (await on.shot(shotOptions(s,k),m=>m.frame!==undefined?film(m):progress(m.progress),halt(stopped))).traces}
// One shot. The filmed one also sends its wavefield.
async function propagate(s,k,model,url,stopped,progress){
 const p=s.plan,options=shotOptions(s,k),traces=new Float32Array(options.receivers.length*p.ns);
 await team(p,model,url,stopped,{options},progress,q=>q.ids.forEach((r,i)=>traces.set(q.traces.subarray(i*p.ns,(i+1)*p.ns),r*p.ns)));
 return traces;
}

/* 3D image of the recorded shots */
// Smooths values with a triangle of the given full width at half height, along each axis.
function smooth(a,p,width){
 const line=new Float64Array(Math.max(p.nx,p.ny,p.nz)),pass=(o,step,n,half)=>{for(let twice=0;twice<2;twice++){let sum=0;const at=i=>line[i<0?0:i>=n?n-1:i];for(let i=0;i<n;i++)line[i]=a[o+i*step];for(let i=-half;i<=half;i++)sum+=at(i);for(let i=0;i<n;i++){a[o+i*step]=sum/(2*half+1);sum+=at(i+half+1)-at(i-half)}}},{nx,ny,nz}=p,h=d=>Math.round(width/2/d);
 if(h(p.hz))for(let q=0;q<nx*ny;q++)pass(q*nz,1,nz,h(p.hz));if(h(p.hy))for(let i=0;i<nx;i++)for(let k=0;k<nz;k++)pass(i*ny*nz+k,nz,ny,h(p.hy));if(h(p.hx))for(let q=0;q<ny*nz;q++)pass(q,ny*nz,nx,h(p.hx));
 return a;
}
// Velocity is smoothed as slowness.
function smoothed(vp,p,width,factor){const a=smooth(Float32Array.from(vp,v=>1/v),p,width);for(let i=0;i<a.length;i++)a[i]=factor/a[i];return a}
// Anisotropy of the imaging, smoothed like the velocity.
function smoothRock(rock,p,width){
 const m={};if(!rock)return m;for(const k of ['eps','delta','ax','ay'])if(rock[k])m[k]=smooth(rock[k].slice(),p,width);for(let i=0;i<m.eps.length;i++)if(m.eps[i]<m.delta[i])m.eps[i]=m.delta[i];return m;
}
// Elastic rock of the imaging. Speeds are smoothed as slowness, other values as shares of them. Water stays as it is, so the seabed keeps its place.
function smoothSolid(m,p,width,factor){
 const n=m.rho.length,w=Float32Array.from(m.c66,v=>v>0?1:0),sum=smooth(w.slice(),p,width),one=f=>{const a=new Float32Array(n);for(let i=0;i<n;i++)a[i]=w[i]?f(i):0;smooth(a,p,width);for(let i=0;i<n;i++)if(w[i])a[i]/=sum[i];return a},slow=k=>one(i=>Math.sqrt(m.rho[i]/m[k][i])),out={};for(const k in m)out[k]=m[k].slice();
 const rho=one(i=>m.rho[i]),c33=slow('c33'),c66=slow('c66'),a=one(i=>m.c11[i]/m.c33[i]),b=one(i=>m.c13[i]/m.c33[i]),d=one(i=>m.c55[i]?m.c55[i]/m.c66[i]:1),e=m.n55&&one(i=>m.n55[i]/m.c66[i]),ax=m.ax&&one(i=>m.ax[i]),ay=m.ay&&one(i=>m.ay[i]),f=factor*factor;
 for(let i=0;i<n;i++){if(!w[i]){for(const k of ['c11','c13','c33'])out[k][i]*=f;continue}const r=out.rho[i]=rho[i],M=out.c33[i]=r*f/c33[i]**2,u=out.c66[i]=r*f/c66[i]**2;out.c11[i]=a[i]*M;out.c13[i]=b[i]*M;if(m.c55[i]){out.c55[i]=d[i]*u;out.rhoz[i]=r}if(e)out.n55[i]=e[i]*u;if(ax){out.ax[i]=ax[i];out.ay[i]=ay[i]}}
 delete out.tp;delete out.ts;return out;
}
const imageEngine=s=>s.elastic?studioNative.here?'native':'':onGPU()&&!(s.native&&val('w3Device')==='Automatic')?'GPU':studioNative.here?'native':'';
function imagePlan(s,vmin,vmax,fast){return volumePlan({...s.request,loss:null,vmin,vmax,free:false,threads:fast?1:Math.max(1,Math.floor(cpuCount()/s.teams)),limits:fast==='GPU'?gpuLimits(s.aniso):fast?s.elastic?studioNative.solidLimits(false,s.tilt):studioNative.limits(s.aniso,s.tilt,false):null,grid:s.plan})}
function imageNote(){
 const s=result?.s,show=!!s&&!s.zero;$('w3Image').hidden=!show;if(!show||running())return;$('w3Migrate').disabled=s.elastic&&!(studioNative.here&&live.solid);if($('w3Migrate').disabled){$('w3ImageNote').textContent=studioNative.here?'Run the shots again to image them.':'Elastic shots are imaged by the Windows program.';return}
 const p=s.plan,way=imageEngine(s),t=s.elastic?result.done*1.6*p.work*s.light[0]/nativeSolid/1e6:s.light[way==='GPU'?1:0]*(way?result.done*1.3*p.work/(way==='GPU'?gpuRate:nativeRate):Math.ceil(result.done/s.teams)*1.3*p.work/(rate*p.slabs))/1e6;$('w3ImageNote').textContent='Reverse time migration of '+result.done+(result.done>1?' shots':' shot')+'. About '+lasts(t)+'.'+(s.free?' With the free surface on, surface multiples appear as extra layers. Run without it for a clean image.':'')+(s.shots.length<4?' More shots give a cleaner image.':'')+(s.q?' It does not restore what attenuation took.':'')+(s.elastic?' It gives two images: from P waves, and from P waves that came back as S.':'');
}
async function migrate(){
 if(!result||running())return;let scaleBy,width,extra;try{[scaleBy,width,extra]=[n('w3Scale')/100,n('w3Smooth'),n('w3Mute')/1000]}catch(e){say(e.message,true);return}
 play(false);const r=result,{s,records}=r,p0=s.plan,id=++job,stopped=()=>id!==job,todo=s.shots.map((_,k)=>k).filter(k=>records[k]),started=performance.now();$('w3Fields').disabled=true;$('w3Run').hidden=true;$('w3Migrate').disabled=true;$('w3Stop').hidden=$('w3Progress').hidden=false;$('w3Progress').value=0;let url='',mine=null,on=null,note='',fast=imageEngine(s);say('Preparing the velocity model…');buttons();
 try{
  await new Promise(f=>setTimeout(f,20));const solid=s.elastic?smoothSolid(r.solid,p0,width,scaleBy):null,vp=solid?solid.c33.map((v,i)=>Math.sqrt(v/solid.rho[i])):smoothed(r.vp,p0,width,scaleBy),rock=solid?{}:smoothRock(r.rock,p0,width);let top=0,low=Infinity;for(let i=0;i<vp.length;i++){const v=vp[i],w=solid?v*Math.sqrt(Math.max(1,solid.c11[i]/solid.c33[i])):rock.eps?v*Math.sqrt(1+2*Math.max(0,rock.eps[i])):v;if(w>top)top=w;if(v<low)low=v}
  if(solid)low=s.request.vmin;let p=imagePlan(s,low,top*1.01,fast),teams=fast?1:s.teams;const nodes=p.nx*p.ny*p.nz;p.vmax=top;studioCheckAllocation((fast?0:teams*(p.bytes*1.4+nodes*8))+nodes*(24+(solid?60:0)+4*Object.keys(rock).length),'3D imaging');
  const model=solid||{vp,rho:new Float32Array(nodes).fill(2),...rock},away=why=>{if(solid)throw Error('The engine of the program stopped: '+why.replace(/\.$/,'')+'.');on?.close?.();on=null;note=(fast==='GPU'?' GPU not used: ':' Engine of the program not used: ')+why.replace(/\.$/,'')+'.';fast='';p=onCPU(p,{...s.request,loss:null,vmin:low,vmax:top*1.01,free:false})};if(fast){on=await session(p,model,{},fast==='native');if(stopped())throw Error(engineCancelled);if(on.failed)away(on.failed)}
  const part=new Float64Array(todo.length),begun=performance.now(),num=new Float32Array(nodes),den=new Float32Array(nodes),numS=solid&&new Float32Array(nodes),denS=solid&&new Float32Array(nodes),plane=p.ny*p.nz;let next=0,done=0;url=URL.createObjectURL(new Blob([volumeWorkerSource()],{type:'text/javascript'}));
  const tick=()=>{const f=part.reduce((x,v)=>x+v,0)/part.length,left=(performance.now()-begun)/1000*(1/Math.max(f,.001)-1);$('w3Progress').value=f;say('Imaging '+Math.round(100*f)+' %'+(todo.length>1?', '+done+' of '+todo.length+' shots':'')+(f>.05&&left>2?', about '+lasts(left)+' left':''))};
  await Promise.all(Array.from({length:teams},async()=>{while(next<todo.length){
   const i=next++,k=todo[i],q=s.shots[k],receivers=stations(s,k),v0=r.vp[(q.x*p.ny+q.y)*p.nz+q.z],motion=!!solid&&(s.hushed||r.solid.c66[(receivers[0][0]*p.ny+receivers[0][1])*p.nz+s.receiverZ]>0),echo=[q.type==='force'?0:2*q.z*p.hz/v0,motion?0:2*s.receiverZ*p.hz/v0].filter(t=>t>0),ghosts=s.free&&echo.length?echo:null,late=1.2/s.freq+extra+(ghosts?ghosts.reduce((a,t)=>a+t,0):0),mute=Float32Array.from(receivers,([x,y])=>Math.hypot((x-q.x)*p.hx,(y-q.y)*p.hy)/v0+late);
   const options={shot:q,receivers,receiverZ:s.receiverZ,traces:records[k],weights:volumeWeights(s.rx,s.ry,s.live[k],q,s.far,p.hx,p.hy),mute,ghosts,motion},tell=f=>{part[i]=f;tick()},add=o=>{const a=o.from[0]*plane;for(let e=0;e<o.num.length;e++){num[a+e]+=o.num[e];den[a+e]+=o.den[e]}if(o.numS)for(let e=0;e<nodes;e++){numS[e]+=o.numS[e];denS[e]+=o.denS[e]}};let fresh=true;
   if(on)try{add(await on.image(options,m=>tell(m.progress),halt(stopped)));fresh=false}catch(e){if(stopped())throw Error(engineCancelled);if(/unstable/.test(e.message))throw e;away(e.message)}
   if(fresh)await team(p,model,url,stopped,{image:true,options},tell,add);
   if(stopped())throw Error(engineCancelled);part[i]=1;done++;image={...image,num,den,numS,denS};develop();if(!mine){spot={x:s.shot.x,y:s.shot.y};places.image=p.nz>>1}image=mine={...image,done,of:todo.length,scale:scaleBy,width};if(done===1){$('w3Mode2').value=viewed='image';views();turn()}else draw();tick();
  }}));
  finish();say('3D image from '+done+(done>1?' shots':' shot')+' in '+lasts2((performance.now()-started)/1000)+(fast==='GPU'?' on the GPU.':fast?' on all cores.':'.')+note);
 }catch(e){if(id===job){finish();say(e.message,true)}}
 finally{on?.close?.();if(url)URL.revokeObjectURL(url)}
}
// Reflectivity from the sums. Weakly lit nodes are held back by a share of the mean light at their depth.
function develop(){
 const {num,den}=turned()&&image.numS?{num:image.numS,den:image.denS}:image;
 const {nz}=result.s.plan,mean=new Float64Array(nz),count=den.length/nz,data=new Float32Array(den.length);for(let i=0;i<den.length;i++)mean[i%nz]+=den[i]/count;let light=Math.max(...mean)*1e-9;for(let i=0;i<den.length;i++)data[i]=num[i]/(den[i]+.03*mean[i%nz]+light||1);
 const from=Math.ceil(nz*.12),a=[],step=Math.max(1,Math.floor(data.length/80000))|1;for(let i=0;i<data.length;i+=step)if(i%nz>=from&&data[i])a.push(Math.abs(data[i]));a.sort((x,y)=>x-y);image={...image,data,level:a[Math.floor(a.length*.985)]||1,stamp:(image?.stamp||0)+1};
}
// Switches between the movie in time and the image in depth. The slider moves through the one on view.
function views(){const e=$('w3Mode2');e.hidden=!image;if(!image)e.value=viewed='wave';e.options[2].hidden=e.options[2].disabled=!image?.numS}
function turn(){play(false);if(imaging()&&image.num&&image.numS)develop();const f=$('w3Frame'),on=imaging();f.max=on?result.s.plan.nz-1:Math.max(0,live.frames.length-1);f.value=on?places.image:places.wave;f.setAttribute('aria-label',on?'Depth':'Time');$('w3Power').disabled=on;choices();buttons();draw()}
// Traces on a regular grid of positions: the receivers of one shot, or the shots into one receiver.
function gather(){
 const {s,records}=result,ns=s.plan.ns,ny=s.ry.length,part=s.elastic?Number($('w3Part').value):0,offset=k=>part*s.live[k].length*ns;
 if(imaging()){const {nx,ny,nz,hz}=s.plan,all=n=>Array.from({length:n},(_,i)=>i);return {key:'i'+image.stamp,xs:all(nx),ys:all(ny),at:(i,j)=>(i*ny+j)*nz,from:()=>image.data,line:spot,rows:nz,step:hz,image:true}}
 if($('w3Sort').value==='receiver'&&s.shots.length>1){const r=line.x*ny+line.y,m=s.sy.length;return {key:'r'+part+'/'+r+'/'+result.done,xs:s.sx,ys:s.sy,at:(i,j)=>{const k=i*m+j,a=records[k];if(!a)return -1;const q=find(s.live[k],r);return q<0?-1:q*ns+offset(k)},from:(i,j)=>records[i*m+j],line:pick}}
 const a=records[shown],ids=s.live[shown],full=ids.length===s.rx.length*ny;let slots=null;if(a&&!full){slots=new Int32Array(s.rx.length*ny).fill(-1);ids.forEach((r,i)=>{slots[r]=i*ns})}
 return {key:'s'+part+'/'+shown,xs:s.rx,ys:s.ry,at:(i,j)=>{if(!a)return -1;const o=full?(i*ny+j)*ns:slots[i*ny+j];return o<0?-1:o+offset(shown)},from:()=>a,line};
}
function find(a,v){let lo=0,hi=a.length-1;while(lo<=hi){const m=lo+hi>>1;if(a[m]===v)return m;if(a[m]<v)lo=m+1;else hi=m-1}return -1}
// Midpoints per bin of half the trace spacing, over the finished shots.
function foldMap(){
 const {s,records,done}=result;if(map?.done===done)return map;const gx=(s.rx[1]??s.rx[0]+2)-s.rx[0],gy=(s.ry[1]??s.ry[0]+2)-s.ry[0],nx=2*s.rx.length-1,ny=2*s.ry.length-1,a=new Float32Array(nx*ny);let top=0;
 s.shots.forEach((q,k)=>{if(!records[k])return;for(const r of s.live[k]){const i=Math.round((q.x+s.rx[Math.floor(r/s.ry.length)]-2*s.rx[0])/gx),j=Math.round((q.y+s.ry[r%s.ry.length]-2*s.ry[0])/gy);if(i>=0&&j>=0&&i<nx&&j<ny)top=Math.max(top,++a[i*ny+j])}});
 return map={done,nx,ny,a,top,bin:[gx*s.plan.hx/2,gy*s.plan.hy/2]};
}
function choices(){
 const s=live?.s,many=!!result&&s.shots.length>1;$('w3PartBox').hidden=!result?.s.elastic||imaging();$('w3Choice').hidden=!many||imaging();if(!many)return;const receiver=$('w3Sort').value==='receiver',sel=$('w3Which');sel.closest('label').hidden=receiver;
 if(sel.options.length!==s.shots.length||sel.owner!==s){sel.owner=s;sel.replaceChildren(...s.shots.map((q,k)=>new Option((k+1)+': '+Math.round(s.x0+q.x*s.plan.hx)+', '+Math.round(s.y0+q.y*s.plan.hy)+' m',k)))}
 [...sel.options].forEach((o,k)=>{o.disabled=!result.records[k]});sel.value=shown;
}
function finish(){job++;workers.forEach(w=>w.terminate());workers=[];$('w3Fields').disabled=false;$('w3Run').hidden=false;$('w3Stop').hidden=$('w3Progress').hidden=true;imageNote();buttons();const t=$('w3Status').textContent;describe();if(!$('w3Status').classList.contains('rsBad'))say(t);draw()}
function stop(){if(!running())return;const id=job;finish();if(!result&&live&&!live.frames.length)live=null;say('Stopped.'+(image&&image.done<image.of?' The image holds '+image.done+' of '+image.of+' shots.':kept(id)));choices();draw()}
// Joins the parts of a film frame. The newest one is shown while the run goes on.
function film(m){
 const {base:b,parts,frames}=live;let q=parts.get(m.frame);if(!q)parts.set(m.frame,q={time:m.time,xz:new Float32Array(b.mx*b.mz),xy:new Float32Array(b.mx*b.my),yz:null,got:0});q.xz.set(m.xz,m.from*b.mz);q.xy.set(m.xy,m.from*b.my);if(m.yz)q.yz=m.yz;
 if(++q.got===live.s.plan.slabs){parts.delete(m.frame);q.peak=peak([q.xz,q.xy,q.yz]);frames[m.frame]=q;$('w3Frame').max=frames.length-1;$('w3Frame').value=m.frame;cube();buttons()}
}
function peak(list){const a=[];for(const q of list){const step=Math.max(1,Math.floor(q.length/4000));for(let i=0;i<q.length;i+=step)if(q[i])a.push(Math.abs(q[i]))}if(!a.length)return 1;a.sort((x,y)=>x-y);return a[Math.floor(a.length*.985)]||a.at(-1)||1}
function buttons(){$('w3Space').disabled=!live?.frames.length||live.s.c!==D?.c;$('w3Play').disabled=$('w3Frame').disabled=!live?.frames.length;$('w3Segy').disabled=!result||running();$('w3Segy').textContent=imaging()?'Save image volume (SEG-Y)':'Save record (SEG-Y)';$('w3Png').disabled=!live?.frames.length;$('w3Movie').disabled=!live?.frames.length||running()||recording||!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream}
function draw(){window.studioResults?.changed('waves3');if(!box.open)return;cube();records()}
// Records or the image on view, for the main window.
let mainWay='x';
function output(){
 if(!result||!result.records[shown])return null;const t0=gather(),{s}=result,p=s.plan,deep=!!t0.image,level=deep?image.level:result.level,ns=t0.rows||p.ns,dt=t0.step||p.sample,{xs,ys,at,from,line:l}=t0,power=deep?0:num('w3Power'),one=(i,q,t)=>{const o=at(i,q);return o<0?0:from(i,q)[o+t]*(t*dt/1000)**power},where=v=>fmt(v/1000,4),X=i=>s.x0+xs[i]*p.hx,Y=i=>s.y0+ys[i]*p.hy,name=deep?turned()?'Converted S image':'Image':s.zero?'Zero offset':t0.xs===s.sx?'Receiver gather':'Shot '+(shown+1);
 const side=x=>({w:x?xs.length:ys.length,h:ns,get:x?(i,t)=>one(i,l.y,t):(i,t)=>one(l.x,i,t),lo:-level,hi:level,title:name+(x?' along X, Y '+where(Y(l.y)):' along Y, X '+where(X(l.x)))+' km',short:x?'Along X':'Along Y',xlabel:x?'X (m)':'Y (m)',ylabel:deep?'Depth (m)':s.zero?'Two-way time (ms)':'Time (ms)',x:x?i=>Math.round(X(i)):i=>Math.round(Y(i)),y:j=>j*dt,sx:x&&xs.length>1?(X(xs.length-1)-X(0))/(xs.length-1):ys.length>1?(Y(ys.length-1)-Y(0))/(ys.length-1):0,ux:'m',sy:dt,uy:deep?'m':'ms'});
 if(mainWay==='map'){const j=slot(),q=[];for(let i=0;i<xs.length;i++)for(let k=0;k<ys.length;k++)q.push(Math.abs(one(i,k,j)));q.sort((a,b)=>a-b);const top=q[Math.floor(.98*q.length)]||1;return [{w:xs.length,h:ys.length,get:(i,k)=>one(i,k,j),lo:-top,hi:top,vertical:false,title:name+(deep?', depth ':', time ')+Math.round(j*dt)+(deep?' m':' ms'),xlabel:'X (m)',ylabel:'Y (m)',x:i=>Math.round(X(i)),y:i=>Math.round(Y(i)),sx:0,sy:0}]}
 return mainWay==='both'&&ys.length>1?[side(true),side(false)]:[side(mainWay!=='y')];
}


/* Three planes in space, drawn from back to front */
const waveLook=studioLook(()=>cube(),{gain:false,name:'Wave palette'}),rockLook=studioLook(()=>cube(),{velocity:true});
studioDisplays.add('#w3Cube',{name:'3D wavefield',fit:'w3Home',fields:()=>[studioDisplays.linked('w3Gain','Wave gain (dB)'),...waveLook.fields(),studioDisplays.linked('w3Earth','Velocity'),...rockLook.fields()]});
function paint(name,rows,cols,wave,level,shown){
 const b=live.base,key=name+'Canvas',cv=live[key]||(live[key]=Object.assign(document.createElement('canvas'),{width:rows,height:cols})),g=cv.getContext('2d'),im=g.createImageData(rows,cols),v=shown[name],earth=$('w3Earth').checked;
 let lo=Infinity,hi=0;for(const q of [b.xz,b.yz,b.xy])for(let i=0;i<q.length;i+=7){if(q[i]<lo)lo=q[i];if(q[i]>hi)hi=q[i]}[lo,hi]=rockLook.span(lo,hi);const waves=waveLook.lut,rock=earth&&rockLook.lut,sign=waveLook.scale,span=Math.max(1,hi-lo),shade=name==='xz'?1:name==='yz'?.92:.97;
 for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
  const o=i*cols+j,k=4*(j*rows+i),u=earth?Math.max(0,Math.min(1,(v[o]-lo)/span)):.15,w=wave?wave[o]*level*sign:0,a=Math.min(1,Math.abs(w))**.8;
  // Pale sand to slate for velocity, red and blue for pressure.
  const r=3*Math.round(255*u),t=3*Math.round(127.5+127.5*Math.max(-1,Math.min(1,w))),base=rock?[rock[r],rock[r+1],rock[r+2]]:[242-132*u,236-108*u,220-72*u],top=waves?[waves[t],waves[t+1],waves[t+2]]:w>0?[196,30,38]:[24,74,176];for(let c=0;c<3;c++)im.data[k+c]=shade*(base[c]*(1-a)+top[c]*a);im.data[k+3]=255;
 }
 g.putImageData(im,0,0);return cv;
}
function cube(target){
 const cv=target||$('w3Cube'),{ctx:g,w:W,h:H}=studioPlotCanvas(cv),css=getComputedStyle(document.documentElement),v=k=>css.getPropertyValue(k).trim(),font=v('--font');g.clearRect(0,0,W,H);
 if(!live){g.fillStyle=v('--muted');g.textAlign='center';g.font='11.5px '+font;g.fillText(D?'Press Run to send a wave through the 3D model.':'Generate a model first.',W/2,H/2);$('w3Time').textContent='';return}
 const {s,frames}=live,p=s.plan,deep=imaging(),slices=deep?{x:spot.x,y:spot.y,z:Number($('w3Frame').value)}:s.slices,b=deep?planes(s,live.vp,slices):live.base,f=deep?{...planes(s,image.data,slices),peak:image.level}:frames[Number($('w3Frame').value)],lx=(p.nx-1)*p.hx,ly=(p.ny-1)*p.hy,lz=(p.nz-1)*p.hz,ca=Math.cos(view.az),sa=Math.sin(view.az),ce=Math.cos(view.el),se=Math.sin(view.el);
 // x to the right, y into the picture, z down, seen from above.
 const vec=(x,y,z)=>[x*ca-y*sa,z*ce-(x*sa+y*ca)*se],corners=[0,lx].flatMap(x=>[0,ly].flatMap(y=>[0,lz].map(z=>[x,y,z]))),shown=corners.map(q=>vec(...q)),lim=[0,1].map(i=>[Math.min(...shown.map(q=>q[i])),Math.max(...shown.map(q=>q[i]))]),k=Math.min((W-170)/(lim[0][1]-lim[0][0]),(H-64)/(lim[1][1]-lim[1][0]))*view.zoom,cx=W/2-k*(lim[0][0]+lim[0][1])/2,cy=H/2-k*(lim[1][0]+lim[1][1])/2,at=(x,y,z)=>{const q=vec(x,y,z);return [cx+k*q[0],cy+k*q[1]]};
 const level=f?10**(num('w3Gain')/20)/f.peak/1.6:0,images={xz:paint('xz',b.mx,b.mz,f?.xz,level,b),yz:paint('yz',b.my,b.mz,f?.yz,level,b),xy:paint('xy',b.mx,b.my,f?.xy,level,b)},X=slices.x*p.hx,Y=slices.y*p.hy,Z=slices.z*p.hz;
 // Part of a plane. u runs along the image, v down it.
 const quad=(image,origin,du,dv,nu,nv,u0,u1,v0,v1)=>{if(u1-u0<1e-9||v1-v0<1e-9)return;const o=at(...origin),a=vec(...du),c=vec(...dv);g.save();g.transform(k*a[0]/nu,k*a[1]/nu,k*c[0]/nv,k*c[1]/nv,o[0],o[1]);g.imageSmoothingQuality='high';g.drawImage(image,u0*nu,v0*nv,(u1-u0)*nu,(v1-v0)*nv,u0*nu,v0*nv,(u1-u0)*nu,(v1-v0)*nv);g.restore()};
 const xz=()=>quad(images.xz,[0,Y,0],[lx,0,0],[0,0,lz],b.mx,b.mz,0,1,0,1),yz=(a,c)=>quad(images.yz,[X,0,0],[0,ly,0],[0,0,lz],b.my,b.mz,a,c,0,1),xy=(a,c,d,e)=>quad(images.xy,[0,0,Z],[lx,0,0],[0,ly,0],b.mx,b.my,a,c,d,e);
 const fy=ca>0,fx=sa>0,x=X/lx,y=Y/ly,left=[0,x],right=[x,1],near=[0,y],back=[y,1],sidesX=fx?[right,left]:[left,right],half=r=>{xy(...sidesX[0],...r);yz(...r);xy(...sidesX[1],...r)};
 const edge=(a,c)=>{const q=at(...a),r=at(...c);g.beginPath();g.moveTo(...q);g.lineTo(...r);g.stroke()},edges=front=>{g.strokeStyle=v(front?'--text':'--muted');g.globalAlpha=front?.75:.4;g.lineWidth=1;const bx=fx?lx:0,by=fy?ly:0,ox=lx-bx,oy=ly-by;
  if(front){edge([ox,oy,0],[ox,oy,lz]);edge([0,oy,0],[lx,oy,0]);edge([ox,0,0],[ox,ly,0])}else{edge([bx,by,0],[bx,by,lz]);edge([0,by,lz],[lx,by,lz]);edge([bx,0,lz],[bx,ly,lz]);edge([bx,oy,0],[bx,oy,lz]);edge([ox,by,0],[ox,by,lz]);edge([0,oy,lz],[lx,oy,lz]);edge([ox,0,lz],[ox,ly,lz]);edge([0,by,0],[lx,by,0]);edge([bx,0,0],[bx,ly,0])}g.globalAlpha=1};
 edges(false);half(fy?back:near);xz();half(fy?near:back);edges(true);
 if(s.shots.length>1)for(const q of s.shots){const [a,c]=at(q.x*p.hx,q.y*p.hy,q.z*p.hz);g.beginPath();g.arc(a,c,2.6,0,7);g.fillStyle='#ffd23f';g.strokeStyle='#222';g.lineWidth=1;g.fill();g.stroke()}
 if(s.shot&&!deep){const [a,c]=at(X,Y,s.shot.z*p.hz);g.beginPath();for(let i=0;i<10;i++){const r=i%2?3:7,t=-Math.PI/2+i*Math.PI/5;g.lineTo(a+r*Math.cos(t),c+r*Math.sin(t))}g.closePath();g.fillStyle='#ffd23f';g.strokeStyle='#222';g.lineWidth=1.2;g.fill();g.stroke()}
 // Names and ends of the axes on the near edges.
 g.fillStyle=v('--text');g.font='11px '+font;const ox=fx?0:lx,oy=fy?0:ly,mid=at(lx/2,ly/2,lz/2),label=(q,text)=>{const d=[q[0]-mid[0],q[1]-mid[1]],r=Math.hypot(...d)||1,a=q[0]+14*d[0]/r,c=q[1]+14*d[1]/r+4;g.textAlign=d[0]>20?'left':d[0]<-20?'right':'center';g.fillText(text,a,c)},km=q=>fmt(q/1000,4);
 label(at(lx/2,oy,lz),'X '+km(s.x0)+'–'+km(s.x0+lx)+' km');label(at(ox,ly/2,lz),'Y '+km(s.y0)+'–'+km(s.y0+ly)+' km');{const e=[[ox,oy],[ox,ly-oy],[lx-ox,oy],[lx-ox,ly-oy]].reduce((a,q)=>at(...q,0)[0]>at(...a,0)[0]?q:a),q=at(...e,lz/2);label(q,'Depth');label([q[0],q[1]+15],Math.round(s.depth)+' m')}
 $('w3Time').textContent=deep?Math.round(Z)+' m':f?Math.round(f.time)+' ms':'';
}
/* Record: two sections and a slice at the time of the film */
function scale(){const {s}=result,all=result.records[shown]||result.records.find(Boolean),size=all.length/s.parts,part=s.elastic?Number($('w3Part').value):0,traces=all.subarray(part*size,(part+1)*size),ns=s.plan.ns,a=[],step=Math.max(1,Math.floor(traces.length/60000))|1,power=num('w3Power');for(let i=0;i<traces.length;i+=step){const q=Math.abs(traces[i])*((i%ns)*s.plan.sample/1000)**power;if(q)a.push(q)}a.sort((x,y)=>x-y);result.level=a[Math.floor(a.length*.98)]||1}
const slot=()=>{if(imaging())return Number($('w3Frame').value);const {s,frames}=live,f=frames[Number($('w3Frame').value)];return f?clip(Math.round(f.time/s.plan.sample),0,s.plan.ns-1):0};
function records(){
 window.studioResults?.changed('waves3');
 const css=getComputedStyle(document.documentElement),v=k=>css.getPropertyValue(k).trim(),t0=result&&gather();
 for(const id of ['w3InX','w3InY','w3Slice']){
  const {ctx:g,w:W0,h:H0}=studioPlotCanvas($(id));g.clearRect(0,0,W0,H0);g.font='10.5px '+v('--font');g.fillStyle=v('--muted');if(!result){if(id==='w3InY'){g.textAlign='center';g.fillText(running()?'The record appears when the first shot ends.':'The record appears here.',W0/2,H0/2)}continue}
  const {s}=result,deep=!!t0.image,level=deep?image.level:result.level,p=s.plan,ns=t0.rows||p.ns,dt=t0.step||p.sample,{xs,ys,at,from,line:l,key}=t0,power=deep?0:num('w3Power'),slice=id==='w3Slice',fold=!deep&&slice&&s.shots.length>1&&$('w3Map').value==='fold'?foldMap():null,alongX=id!=='w3InY',j=slot(),L=50,T=17,B=28,W=W0-L-10,H=H0-T-B,cols=fold?fold.nx:alongX?xs.length:ys.length,rows=fold?fold.ny:slice?ys.length:ns,amp=t=>(t*dt/1000)**power,one=(i,q,t)=>{const o=at(i,q);return o<0?0:from(i,q)[o+t]*amp(t)},get=slice?(i,q)=>one(i,q,j):alongX?(i,t)=>one(i,l.y,t):(i,t)=>one(l.x,i,t);
  const {image:raster,left,top}=studioRaster(g,L,T,W,H),rw=raster.width,rh=raster.height;boxes[id]={L,T,W,H,cols,rows,fold};
  if(fold){for(let i=0;i<rw;i++)for(let q=0;q<rh;q++){const u=fold.a[Math.floor((i+.5)*cols/rw)*fold.ny+Math.floor((q+.5)*rows/rh)]/Math.max(1,fold.top),k=4*(q*rw+i);for(let c=0;c<3;c++)raster.data[k+c]=[244-226*u,247-155*u,244-187*u][c];raster.data[k+3]=255}}
  else{fields[id]=studioField(fields[id],[s,key,slice?j:alongX?l.y:l.x,power,rw,rh],()=>studioInterpolate(get,Array.from({length:rw},(_,i)=>clip((i+.5)*cols/rw-.5,0,cols-1)),Array.from({length:rh},(_,i)=>clip((i+.5)*rows/rh-.5,0,rows-1)),cols,rows));studioRecolor(raster,fields[id].data,10**(num('w3Level')/20)/(slice&&!deep?Math.max(peak([fields[id].data]),.02*level):level)/2*Number(val('polarity')),paletteLUT(palette||undefined))}
  g.putImageData(raster,left,top);
  const X=i=>s.x0+xs[i]*p.hx,Y=i=>s.y0+ys[i]*p.hy,ax=fold?s.x0+s.rx[0]*p.hx:X(0),ay=fold?s.y0+s.ry[0]*p.hy:Y(0),bx=fold?s.x0+s.rx.at(-1)*p.hx:X(xs.length-1),by=fold?s.y0+s.ry.at(-1)*p.hy:Y(ys.length-1),first=alongX?ax:ay,last=alongX?bx:by,line2=(a,b,c,d)=>{g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke()},shots=t0.xs===s.sx,what=shots?'Shots a':'A',into=shots?', receiver at '+[s.x0+s.rx[line.x]*p.hx,s.y0+s.ry[line.y]*p.hy].map(q=>fmt(q/1000,4)).join(', ')+' km':'';
  g.strokeStyle=v('--line2')||v('--line');g.strokeRect(L+.5,T+.5,W-1,H-1);g.fillStyle=v('--text');g.textAlign='left';g.font='600 11px '+v('--font');g.fillText(fold?'Fold up to '+fold.top+' in bins of '+fold.bin.map(q=>fmt(q)).join(' × ')+' m':slice?(deep?'Depth slice at '+Math.round(j*dt)+' m':'Time slice at '+Math.round(j*dt)+' ms'):alongX?what+'long X at Y '+fmt(Y(l.y)/1000,4)+' km'+into:what+'long Y at X '+fmt(X(l.x)/1000,4)+' km'+into,L,12);
  g.font='10.5px '+v('--font');g.fillStyle=v('--muted');g.textAlign='center';for(const t of studioTicks(first/1000,last/1000+1e-9,Math.max(2,W/80))){const x=L+(t*1000-first)/Math.max(1e-9,last-first)*W*(cols-1)/cols+W/cols/2;g.fillRect(x,T+H,1,4);g.fillText(t,x,T+H+14)}g.fillText(alongX?'X (km)':'Y (km)',L+W/2,T+H+25);
  g.textAlign='right';const a=slice?ay/1000:0,b=slice?by/1000:(ns-1)*dt;for(const t of studioTicks(a,b+1e-9,Math.max(2,H/32))){const y=T+(t-a)/Math.max(1e-9,b-a)*H*(rows-1)/rows+H/rows/2;g.fillRect(L-4,y,4,1);g.fillText(t,L-7,y+4)}g.save();g.translate(11,T+H/2);g.rotate(-Math.PI/2);g.textAlign='center';g.fillText(slice?'Y (km)':deep?'Depth (m)':s.zero?'TWT (ms)':'Time (ms)',0,0);g.restore();
  const cx=L+(l.x+.5)/xs.length*W;
  if(slice){
   // Shots on the map. The one on view is filled, and in a receiver gather the ring marks the receiver.
   if(s.shots.length>1&&t0.xs!==s.sx&&!deep||fold){const px=x=>L+((s.x0+x*p.hx-ax)/Math.max(1e-9,bx-ax)*(cols-1)+.5)/cols*W,py=y=>T+((s.y0+y*p.hy-ay)/Math.max(1e-9,by-ay)*(rows-1)+.5)/rows*H;g.save();g.beginPath();g.rect(L,T,W,H);g.clip();s.shots.forEach((q,k)=>{g.beginPath();g.arc(px(q.x),py(q.y),k===shown?4.5:2.6,0,7);g.fillStyle=k===shown?'#ffd23f':'#fffc';g.strokeStyle='#222';g.lineWidth=1.2;g.fill();g.stroke()});g.restore()}
   if(!fold){g.strokeStyle='#0009';g.lineWidth=1;g.setLineDash([5,4]);line2(cx,T,cx,T+H);const y=T+(l.y+.5)/ys.length*H;line2(L,y,L+W,y)}
  }else{g.strokeStyle='#0009';g.lineWidth=1;g.setLineDash([5,4]);const y=T+(j+.5)/ns*H,x=alongX?cx:L+(l.y+.5)/ys.length*W;line2(L,y,L+W,y);line2(x,T,x,T+H)}g.setLineDash([]);
 }
}
const point=(id,e)=>{const b=boxes[id];if(!result||!b)return null;const q=studioPlotPointer($(id),e),u=(q.x-b.L)/b.W,w=(q.y-b.T)/b.H;return u>=0&&u<1&&w>=0&&w<1?{i:Math.floor(u*b.cols),j:Math.floor(w*b.rows),b}:null};
for(const id of ['w3InX','w3InY','w3Slice']){
 const cv=$(id),choose=e=>{const q=point(id,e);if(!q||q.b.fold)return;const l=gather().line;if(id==='w3InX')l.x=q.i;else if(id==='w3InY')l.y=q.i;else{l.x=q.i;l.y=q.j}imaging()?draw():records()};
 cv.addEventListener('pointerdown',e=>{if(e.button||!result)return;cv.setPointerCapture(e.pointerId);choose(e)});cv.addEventListener('pointermove',e=>{if(e.buttons&1)choose(e);const q=point(id,e);if(!q){$('w3Read').textContent='';return}const {s}=result,p=s.plan,out=$('w3Read');
  if(q.b.fold){const f=q.b.fold;out.textContent='Bin at X '+Math.round(s.x0+s.rx[0]*p.hx+q.i*f.bin[0])+' m, Y '+Math.round(s.y0+s.ry[0]*p.hy+q.j*f.bin[1])+' m, fold '+f.a[q.i*f.ny+q.j];return}
  const {xs,ys,at,from,line:l,image:deep,step}=gather(),i=id==='w3InY'?l.x:q.i,j=id==='w3InX'?l.y:id==='w3InY'?q.i:q.j,t=id==='w3Slice'?slot():q.j,shots=xs===s.sx,o=at(i,j),other=deep?null:shots?{x:s.rx[line.x],y:s.ry[line.y]}:s.shots[shown];
  out.textContent=(shots?'Shot at ':'')+'X '+Math.round(s.x0+xs[i]*p.hx)+' m, Y '+Math.round(s.y0+ys[j]*p.hy)+' m'+(other?', offset '+Math.round(Math.hypot((xs[i]-other.x)*p.hx,(ys[j]-other.y)*p.hy))+' m':'')+', '+(deep?Math.round(t*step)+' m deep, ':Math.round(t*p.sample)+' ms, ')+(o<0?'not recorded':(deep?'image ':'amplitude ')+from(i,j)[o+t].toPrecision(3))});
}
$('w3Sort').onchange=()=>{const s=result?.s;if(!s)return;pick={x:Math.floor(shown/s.sy.length),y:shown%s.sy.length};choices();records()};$('w3Which').onchange=()=>{chosen=true;shown=Number($('w3Which').value);const {s}=result,q=s.shots[shown];line={x:nearest(s.rx,q.x),y:nearest(s.ry,q.y)};records()};$('w3Map').onchange=records;$('w3Part').onchange=()=>{if(result){scale();records()}};
{const cv=$('w3Cube');let grab=null;cv.addEventListener('pointerdown',e=>{if(e.button||!live)return;grab={x:e.clientX,y:e.clientY,...view};cv.setPointerCapture(e.pointerId)});cv.addEventListener('pointermove',e=>{if(!grab)return;view.az=grab.az-(e.clientX-grab.x)*.008;view.el=clip(grab.el+(e.clientY-grab.y)*.006,.02,1.5);cube()});for(const t of ['pointerup','pointercancel'])cv.addEventListener(t,()=>{grab=null});cv.addEventListener('wheel',e=>{if(!live)return;e.preventDefault();view.zoom=clip(view.zoom*(e.deltaY<0?1.12:.89),.4,6);cube()},{passive:false});cv.addEventListener('dblclick',()=>$('w3Home').click())}
function play(on){clearInterval(timer);timer=0;$('w3Play').textContent=on?'Pause':'Play';if(on)timer=setInterval(()=>{const f=$('w3Frame');f.value=(Number(f.value)+1)%(Number(f.max)+1);draw()},90)}
// Records the picture while it plays once.
function movie(){
 const type=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));if(!type)return say('This browser cannot record WebM.',true);play(false);recording=true;buttons();
 const cv=document.createElement('canvas'),src=$('w3Cube'),g=cv.getContext('2d');cv.width=src.width&~1;cv.height=src.height&~1;const copy=()=>{g.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()||'#fff';g.fillRect(0,0,cv.width,cv.height);g.drawImage(src,0,0);g.fillStyle='#777';g.font='600 '+Math.round(cv.height/45)+'px sans-serif';g.fillText('SeisModel Studio   '+$('w3Time').textContent,14,cv.height-14)};
 const rec=new MediaRecorder(cv.captureStream(12),{mimeType:type,videoBitsPerSecond:8e6}),bits=[];rec.ondataavailable=e=>{if(e.data.size)bits.push(e.data)};rec.onstop=()=>{recording=false;buttons();if(bits.length){download(imaging()?'image-3d.webm':'wavefield-3d.webm',bits,'video/webm');say('Movie saved.')}};
 let k=0;$('w3Frame').value=0;cube();copy();rec.start();say('Recording the movie…');const tick=setInterval(()=>{if(!box.open||running()){clearInterval(tick);bits.length=0;rec.ondataavailable=null;rec.stop();return}if(++k>Number($('w3Frame').max)){clearInterval(tick);setTimeout(()=>rec.stop(),250);return}$('w3Frame').value=k;cube();copy()},1000/12);
}
function segy(){
 const {s,records,done}=result,part=s.elastic?Number($('w3Part').value):0,unit=['PRESSURE','VERTICAL VELOCITY, POSITIVE DOWN','VELOCITY ALONG X','VELOCITY ALONG Y'][part],{c,plan:p}=s,ns=p.ns,at=(x,y)=>{const q=geom(c,x/c.dx,s.flat?(y-(p.ny-1)*p.hy/2)/(c.dy||1):y/c.dy,0);return [q.mx,q.my]},X=i=>s.x0+i*p.hx,Y=i=>s.y0+i*p.hy,many=s.shots.length>1,ny=s.ry.length,gx=(s.rx[1]??s.rx[0]+2)-s.rx[0],gy=(s.ry[1]??s.ry[0]+2)-s.ry[0],place=s.rx.flatMap(i=>s.ry.map(j=>at(X(i),Y(j)))),parts=[];let count=0;
 const text=[s.zero?'3D ZERO-OFFSET VOLUME, EXPLODING REFLECTORS, UNMIGRATED':many?'3D SHOT RECORDS, '+done+' SHOTS':'3D SHOT RECORD','SEISMODEL STUDIO '+document.querySelector('meta[name=version]').content,s.elastic?'3D '+(s.aniso?s.c.anisoMode:'ISOTROPIC')+' ELASTIC FINITE DIFFERENCE, 8TH ORDER IN SPACE':'3D '+(s.aniso?s.c.anisoMode:'VARIABLE-DENSITY')+' ACOUSTIC FINITE DIFFERENCE, 8TH ORDER IN SPACE','RICKER '+s.freq+' HZ, ZERO TIME AT WAVELET PEAK, RELATIVE '+unit,...(s.elastic?['SOURCE: '+s.shots[0].type.toUpperCase()]:[]),'GRID '+[p.hx,p.hy,p.hz].map(v=>fmt(v,6)).join(' X ')+' M, STEP '+fmt(p.dt*1000,5)+' MS',s.free?'FREE SURFACE':'ABSORBING SURFACE',...(s.q?['ATTENUATION '+(s.q.mode==='uniform'?'QP '+fmt(s.q.qp)+(s.elastic?', QS '+fmt(s.q.qs):''):'QP = 14 VP^2.2, VP IN KM/S'+(s.elastic?', QS = QP/2':''))+', NONE IN WATER']:[]),...(s.flat?['2D MODEL, UNCHANGED ACROSS THE LINE']:[]),...(many?['BYTES 189, 193 = MIDPOINT BIN ALONG Y AND X, BINS OF '+fmt(gx*p.hx/2,6)+' X '+fmt(gy*p.hy/2,6)+' M']:['INLINE BYTE 189 = RECEIVER LINE ALONG X, CROSSLINE BYTE 193 = STATION'])];
 s.shots.forEach((q,k)=>{
  const data=records[k]?.subarray(part*s.live[k].length*ns);if(!data)return;const [sx,sy]=q?at(X(q.x),Y(q.y)):[0,0],out=[];
  // One shot is written line by line along X.
  const order=Array.from(s.live[k],(r,n)=>[r%ny,Math.floor(r/ny),n,r]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  for(const [b,a,n,r] of order){const i=s.rx[a],j=s.ry[b],[rx,ry]=place[r];out.push({data:data.subarray(n*ns,(n+1)*ns),ffid:k+1,channel:out.length+1,offset:q?Math.hypot((i-q.x)*p.hx,(j-q.y)*p.hy):0,sx:q?sx:rx,sy:q?sy:ry,gx:rx,gy:ry,sourceDepth:q?q.z*p.hz:0,receiverDepth:s.receiverZ*p.hz,cdp:many?Math.round((q.x+i-2*s.rx[0])/gx)+1:a+1,il:many?Math.round((q.y+j-2*s.ry[0])/gy)+1:b+1})}
  const file=waveSegy(out,ns,p.sample,text),v=new DataView(file);for(let n=0;n<out.length;n++)v.setInt32(3600+n*(240+4*ns),++count);parts.push(parts.length?new Uint8Array(file,3600):file);
 });
 download(s.zero?'wave3d_zero_offset.sgy':(many?'wave3d_shots':'wave3d_shot')+(s.elastic?['_pressure','_vertical','_x','_y'][part]:'')+'.sgy',parts);
}
// The image as a depth volume: one inline per node along Y, one crossline per node along X.
function segyImage(){
 const {s}=result,{c,plan:p}=s,out=[];for(let j=0;j<p.ny;j++)for(let i=0;i<p.nx;i++){const y=s.y0+j*p.hy,q=geom(c,(s.x0+i*p.hx)/c.dx,s.flat?(y-(p.ny-1)*p.hy/2)/(c.dy||1):y/c.dy,0),o=(i*p.ny+j)*p.nz;out.push({data:image.data.subarray(o,o+p.nz),ffid:1,channel:i+1,offset:0,sx:q.mx,sy:q.my,gx:q.mx,gy:q.my,sourceDepth:0,receiverDepth:0,cdp:i+1,il:j+1})}
 download(turned()?'wave3d_image_converted_depth.sgy':'wave3d_image_depth.sgy',[waveSegy(out,p.nz,p.hz,['3D IMAGE'+(turned()?' FROM CONVERTED S WAVES':'')+', REVERSE TIME MIGRATION OF '+image.done+' SHOTS','SEISMODEL STUDIO '+document.querySelector('meta[name=version]').content,'DEPTH SECTION, INTERVAL '+fmt(p.hz,6)+' M STORED AS MICROSECONDS X 1000','VELOCITY '+fmt(100*image.scale)+' PERCENT OF THE MODEL, SMOOTHED OVER '+fmt(image.width,5)+' M','INLINE BYTE 189 ALONG Y, SPACING '+fmt(p.hy,6)+' M','CROSSLINE BYTE 193 ALONG X, SPACING '+fmt(p.hx,6)+' M'])]);
}
$('w3Form').onsubmit=e=>{e.preventDefault();go()};$('w3Stop').onclick=stop;$('w3Close').onclick=()=>box.close();$('w3Play').onclick=()=>play(!timer);$('w3Frame').oninput=()=>{play(false);places[imaging()?'image':'wave']=Number($('w3Frame').value);draw()};$('w3Mode2').onchange=()=>{places[viewed==='wave'?'wave':'image']=Number($('w3Frame').value);viewed=$('w3Mode2').value;turn()};$('w3Migrate').onclick=migrate;
for(const id of ['w3Gain','w3Earth'])$(id).oninput=()=>cube();$('w3Level').oninput=records;$('polarity').addEventListener('input',()=>{if(box.open)records()});$('w3Power').oninput=()=>{if(result){scale();records()}};$('w3Home').onclick=()=>{view={...HOME};cube()};$('w3Palette').append(studioPaletteSelect(v=>{palette=v;records()}));
for(const id of ['w3Mode','w3Physics','w3Device'])$(id).addEventListener('input',()=>{if(D&&!busy&&!liveDirty&&!running()){const keep=freqTyped?$('w3Freq').value:startFreq||$('w3Freq').value;$('w3Freq').value=keep;if($('w3Mode').value==='zero'||solid())for(const q of [20,15,12,10,8,6,5,4,3]){if(q>Number(keep))continue;$('w3Freq').value=q;try{if(seconds(settings())<60)break}catch{}}}});
$('w3Freq').addEventListener('input',()=>{freqTyped=true});$('w3Form').addEventListener('input',describe);for(const type of ['input','change'])box.addEventListener(type,e=>e.stopPropagation());
$('w3Segy').onclick=()=>imaging()?segyImage():segy();$('w3Whole').onclick=()=>{if(!D||busy||liveDirty)return;reset(true);describe();say('The whole model at '+$('w3Freq').value+' Hz. Higher frequencies take longer.')};$('w3Movie').onclick=movie;$('w3Space').onclick=()=>{play(false);box.close();studioSpace.open('space');let tries=0;const go=()=>{if(studioSpace.view.waves.show()||++tries>60)return;setTimeout(go,100)};setTimeout(go,60)};$('w3Png').onclick=()=>$('w3Cube').toBlob(b=>download(imaging()?'image-3d.png':'wavefield-3d.png',[b],'image/png'));
box.addEventListener('close',()=>play(false));document.addEventListener('seismodel-generated',()=>{if(box.open&&!running()){adopt();describe()}});new ResizeObserver(()=>draw()).observe(box);
return {open(){if(!box.open){box.showModal();typed=false}probe();if(!running()&&D&&!busy&&!liveDirty&&seen!==D.c){seen=D.c;sized=sizeOf(D.c);if(live&&live.s.c!==D.c){live=result=image=null;views()}reset()}if(!running())say('');choices();imageNote();buttons();describe();draw();if(live?.frames.length&&!imaging()&&!running()&&waveMotion())play(true)},film(){if(!result||!live?.frames.length||running())return null;const {s,base:b}=live,p=s.plan,frames=live.film||=live.frames.filter(Boolean).map(f=>({time:f.time,data:f.xz}));return {run:result.run,frames,nx:b.mx,nz:b.mz,x0:s.x0,dx:p.hx*Math.max(1,Math.ceil(p.nx/256)),dz:p.hz*Math.max(1,Math.ceil(p.nz/256)),name:s.shots.length>1?'middle shot':''}},get busy(){return running()},get result(){return result},get live(){return live},get image(){return image},panels:output,get state(){return result?.records?.[shown]?result.s.c===D?.c?'current':'old':'none'},
 controls:()=>[{name:'Show',options:[['x','Along X'],['y','Along Y'],['both','Both ways'],['map','Slice']],get:()=>mainWay,set:v=>{mainWay=v}},...(image?['w3Mode2']:[]),...(!imaging()&&result?.s.shots.length>1?[...($('w3Sort').value==='shot'?['w3Which']:[]),'w3Sort']:[]),...(result?.s.elastic&&!imaging()?['w3Part']:[]),...(imaging()||mainWay==='map'?['w3Frame']:[])],
 marks(){if(!result||imaging()||result.s.zero||mainWay!=='x')return null;const {s}=result,p=s.plan,q=s.shots[shown];return q?{sources:[{x:s.x0+q.x*p.hx,y:s.y0+q.y*p.hy,z:0}],area:s.flat?null:Array.from(s.live[shown]||[],r=>({x:s.x0+s.rx[Math.floor(r/s.ry.length)]*p.hx,y:s.y0+s.ry[r%s.ry.length]*p.hy,z:0})),receivers:Array.from(s.rx,x=>({x:s.x0+x*p.hx,z:0}))}:null}};
})();
window.studioWaveVolume=studioWaveVolume;

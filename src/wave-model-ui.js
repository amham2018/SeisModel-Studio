(()=>{
 const lab=$('waveLab'),fields=['waveLine','waveFreq','waveRecord','waveSide'],shotFields=['waveX','waveSZ','waveShots','waveStep','waveRZ'];
 let result=null,job=0,workers=[],timer=0,known=null,gpuReady=false,gpuSpeed=3e9;const rate={acoustic:5,anisotropic:12,elastic:14,elasticTilt:45,elasticLossy:45,elasticTiltLossy:85,elasticPoint:60,elasticTiltPoint:90,elasticLossyPoint:120,elasticTiltLossyPoint:180},keepSpeed=()=>{try{localStorage.setItem('seismodel.speed.v1',JSON.stringify({rate,gpuSpeed}))}catch{}},kind=p=>p.elastic?'elastic'+(p.tilt?'Tilt':'')+(p.lossy?'Lossy':'')+(p.point?'Point':''):p.aniso?'anisotropic':'acoustic';
 // Measured on this computer in earlier runs, so the first estimate is already a good one.
 try{const q=JSON.parse(localStorage.getItem('seismodel.speed.v1'));if(q?.gpuSpeed>1e7)gpuSpeed=q.gpuSpeed;for(const k in q?.rate)if(k in rate&&q.rate[k]>=2&&q.rate[k]<5e3)rate[k]=q.rate[k]}catch{}
 const elasticOn=()=>$('waveMode').value!=='zero'&&$('wavePhysics').value==='elastic';
 const components=[['Pressure','pressure',11],['Vertical velocity','vertical',12],['Horizontal velocity','horizontal',14]];
 const n=id=>{const el=$(id);if(!el.value||!el.checkValidity())throw Error('Check '+el.labels[0].firstChild.textContent.trim().toLowerCase()+'.');return Number(el.value);};
 const fmt=(v,d=3)=>Number(v.toPrecision(d));
 const status=(text,error)=>{if(!lab.open&&(error||!$('waveProgress').hidden)&&text)$('status').textContent='Wave equation: '+text;$('waveStatus').textContent=text;$('waveStatus').toggleAttribute('data-error',!!error);};
 function dataset(){if(!D||busy||liveDirty)throw Error('Generate an up-to-date model first.');return D.c;}
 function extents(c){return {width:(c.nx-1)*c.dx,depth:c.importGrid?(c.importGrid.nz-1)*c.importGrid.dz:c.maxDepth};}
 // Column sampler at any distance along the inline, clamped to the survey.
 function column(c,x,y){const i=Math.max(0,Math.min(c.nx-1,x/c.dx));return c.importGrid?{x:i,y}:earthColumn(c,i,y);}
 // Velocity grids without S-wave velocity have no water flag, so water is recognized by its velocity.
 const softest=c=>{const t=$('waveSoft').value.trim(),f=Number(t);return t===''||!(f>=0)?shearFloor(c):f},shearAt=(c,col,z,v)=>c.importGrid&&!c.importGrid.vsValues&&Math.abs(v-1500)<30?0:firmShear(earthShear(c,col,z,v),v,soft);
 let soft=0;const rawShear=(c,col,z,v)=>{const k=soft;soft=0;const s=shearAt(c,col,z,v);soft=k;return s};
 // Water has no attenuation.
 const quality=(s,col,z,v)=>waveQuality(s.c,col,z,v,s.q);
 // Velocity range on a coarse scan fixes the grid before the fine model is built.
 function range(c,y){
  if(known?.c===c&&known.y===y&&known.soft===softest(c))return known;soft=softest(c);
  const {width,depth}=extents(c),cols=Math.min(c.nx,160),aniso=anisotropic(c);const fold=[Infinity,0,Infinity,0],seen=new Set();let vmin=Infinity,vmax=0,smin=Infinity,shallow=Infinity,deep=-Infinity;const shear=(col,z)=>shearAt(c,col,z,earthMaterial(c,col,z)[0]);
  for(let i=0;i<cols;i++){
   const col=column(c,cols>1?i*width/(cols-1):0,y);
   let wet=true;const gap=Math.max(2,depth/1500);
   for(let z=0;z<=depth;z+=gap){const v=earthMaterial(c,col,z)[0],a=aniso?anisoValues(c,col,z):null,fast=a?v*Math.sqrt(1+2*Math.max(0,a[0],a[1])):v,slow=a?v*Math.sqrt(1+2*Math.min(0,a[1])):v;if(slow<vmin)vmin=slow;if(fast>vmax)vmax=fast;
    const s=shearAt(c,col,z,v),key=[v,s,...(a||[])].map(x=>x.toFixed(4)).join();
    if(!seen.has(key)){seen.add(key);const [e,d]=a||[0,0],P=wavePointReach(v,0,e,d),S=wavePointReach(v,s,e,d);fold[0]=Math.min(fold[0],P[0]);fold[1]=Math.max(fold[1],P[1]);fold[2]=Math.min(fold[2],S[0]/(S[0]>.1*(s||v)**2?1:Infinity));fold[3]=Math.max(fold[3],S[1]);}
    if(s){
     // Vertically polarized shear waves are slowest near 45 degrees where delta exceeds epsilon.
     smin=Math.min(smin,a?s*Math.sqrt(Math.max(.3,1+Math.min(0,(a[0]-a[1])*(v/s)**2/2))):s);
     if(wet){let lo=Math.max(0,z-gap),hi=z;if(z)for(let k=0;k<12;k++){const m=(lo+hi)/2;if(shear(col,m))hi=m;else lo=m;}shallow=Math.min(shallow,hi);deep=Math.max(deep,hi);wet=false;}
    }}
   if(wet)deep=Infinity;
  }
  // A flat seabed can be placed exactly on the elastic grid.
  return known={c,y,soft,fold,beds:new Map(),vmin,vmax,smin:Math.min(smin,vmin),seabed:deep-shallow<.5&&deep>0?(deep+shallow)/2:0};
 }
 // Seabed depth at any X, or NaN where there is no water.
 function bedDepth(c,y,x){
  const {beds}=range(c,y);if(beds.has(x))return beds.get(x);
  const {depth}=extents(c),col=column(c,x,y),wet=z=>!shearAt(c,col,z,earthMaterial(c,col,z)[0]),gap=Math.max(2,depth/1500);let z=0,b=NaN;
  if(wet(0)){while(z<=depth&&wet(z))z+=gap;if(z<=depth){let lo=z-gap,hi=z;for(let k=0;k<24;k++){const m=(lo+hi)/2;if(wet(m))lo=m;else hi=m;}b=hi;}}
  beds.set(x,b);return b;
 }
 // The layout asked for by the form, in metres.
 function spread(c,y,width){
  const kind=$('waveSpread').value,farthest=n('waveFar');
  if(kind==='table'){const layout=acquisitionTable($('waveTable').value,{shotDepth:n('waveSZ'),receiverDepth:n('waveRZ')});for(const [list,name] of [[layout.shots,'Shot'],[layout.stations,'Receiver']])list.forEach((p,i)=>{if(!(p.x>=-1e-6&&p.x<=width+1e-6))throw Error(name+' '+(i+1)+' is beyond the survey (0 to '+fmt(width,5)+' m).');});return acquisitionTrim(layout,farthest);}
  const o={kind,first:n('waveX'),step:n('waveStep'),count:n('waveShots'),shotDepth:n('waveSZ'),dx:c.dx,width,farthest};
  if(kind==='bottom')Object.assign(o,{start:n('waveNodeX'),spacing:n('waveNodeStep'),nodes:n('waveNodes')});else o.receiverDepth=n('waveRZ');
  if(kind==='moving')Object.assign(o,{near:n('waveNear'),group:n('waveGroup'),channels:n('waveChannels'),side:$('waveSpreadSide').value});
  return acquisitionLayout(o);
 }
 function settings(){
  const c=dataset(),zero=$('waveMode').value==='zero',rays=$('waveMode').value==='rays',line=n('waveLine'),y=c.ny>1?(line-c.il)/c.step:0;
  if(!Number.isInteger(y)||y<0||y>=c.ny)throw Error('Choose an inline on the survey grid.');
  if(c.nx<2)throw Error('At least two crosslines are required.');
  const s={c,y,line:c.il+y*c.step,zero,rays,freq:n('waveFreq'),record:n('waveRecord'),sample:Number($('waveSample').value),side:n('waveSide'),free:!zero&&$('waveFree').checked,shots:1,elastic:elasticOn()};
  s.q={mode:s.elastic&&!rays?$('waveQ').value:'off'};if(s.q.mode==='uniform')Object.assign(s.q,{qp:n('waveQp'),qs:n('waveQs')});
  if(!zero)s.type=s.elastic&&!rays?$('waveSource').value:'explosion';
  const {width,depth}=extents(c),{vmin,vmax,smin,seabed,fold}=range(c,y),k=zero?.5:1;
  s.width=width;s.depth=depth;
  s.layout=zero?acquisitionLayout({kind:'fixed',first:0,step:0,count:1,shotDepth:0,receiverDepth:0,dx:c.dx,width}):spread(c,y,width);s.shots=s.layout.shots.length;s.traces=s.layout.live.reduce((a,l)=>a+l.length,0);
  s.layout.stations.forEach((r,i)=>{if(!r.bed)return;r.z=bedDepth(c,y,r.x);if(!(r.z>0))throw Error('Receiver '+(i+1)+' at '+fmt(r.x,5)+' m needs water above it.');});
  if([...s.layout.shots,...s.layout.stations].some(p=>p.z>=depth))throw Error('Source or receiver is below the model.');
  if(rays)return raySettings(s,vmin,smin);
  // A margin covers thin extremes missed by the coarse scan.
  s.relaxation=s.q.mode==='off'?null:elasticRelaxation(s.freq);
  s.point=null;
  if(pointed()){
   const [slow,fast]=s.elastic?fold.slice(2):fold;if(!(slow>0))throw Error('Shear wave fronts fold in this model because delta is well above epsilon. Point sources do not cover that. Set Spreading to 2D, or use acoustic waves.');
   s.point=wavePointPlan({elastic:s.elastic,vmin:Math.sqrt(slow),vmax:Math.sqrt(fast)*1.05,freq:s.freq,record:s.record});if(s.point.error>.02)throw Error('The slowest and fastest waves are too far apart for a point source over this record. Shorten the record, or set Spreading to 2D.');
  }
  if($('waveMode').value==='shot'&&$('waveAround').checked){const reach=n('waveReach');if(!(reach>=100))throw Error('Take at least 100 m of earth beyond the spread.');s.ends=s.layout.shots.map((q,k)=>{let a=q.x,b=q.x;for(const i of s.layout.live[k]){const x=s.layout.stations[i].x;if(x<a)a=x;if(x>b)b=x}return [a-reach,b+reach]});s.around=Math.max(...s.ends.map(([a,b])=>b-a))}
  s.runs=s.shots*(s.point?s.point.fades.length:1);
  s.plan=wavePlan({width,depth,dx:c.dx,vmin:(s.elastic?smin:vmin)*k*.98,vmax:vmax*k*1.05*(s.relaxation?Math.sqrt(s.relaxation.factor(s.q.mode==='uniform'&&!c.customBodies?.some(b=>b.qp)?s.q.qp:10)[0]):1),freq:s.freq,record:s.record,sample:s.sample,side:s.side,free:s.free,shots:s.runs,aniso:!s.elastic&&anisotropic(c),elastic:s.elastic,seabed,tilt:c.anisoMode==='TTI',lossy:!!s.relaxation,around:s.around||0});
  if(s.plan.span<s.plan.nx)s.from=s.ends.map(([a,b])=>Math.max(0,Math.min(s.plan.nx-s.plan.span,Math.round(s.plan.pad+(a+b)/2/s.plan.h-s.plan.span/2))));
  s.plan.point=!!s.point&&s.elastic;
  if(!zero){
   const node=(z,low)=>Math.max(s.free&&low?1:0,Math.round(z/s.plan.hz));
   s.seabed=seabed;
   for(const p of s.layout.shots)p.node=node(p.z,s.type!=='force');
   // A receiver on the seabed is the last node in the water. Elastic runs take velocity from the first node in rock.
   for(const r of s.layout.stations)r.node=r.bed?Math.max(s.free&&!s.elastic?1:0,Math.floor(r.z/s.plan.hz+1e-6)):node(r.z,!s.elastic);
   if([...s.layout.shots,...s.layout.stations].some(p=>p.node>=s.plan.nz-1))throw Error('Source or receiver is below the model.');
  }
  return s;
 }
 // Ray runs need columns narrow enough for the shortest wavelength on steep reflectors.
 function raySettings(s,vmin,smin){
  const {c}=s;
  if(s.sample>1000/(6*s.freq))throw Error('Output interval is too long for this frequency.');
  const limit=Math.max(s.width/6000,Math.min(vmin/(10*s.freq),s.elastic&&!s.pressure?smin/(6*s.freq):Infinity)),hx=c.dx/Math.ceil(c.dx/limit-1e-9),pad=Math.ceil(Math.max(s.side,3*vmin/s.freq,300)/hx);
  s.plan={rays:true,elastic:s.elastic,aniso:!s.elastic&&anisotropic(c),h:hx,pad,columns:Math.round(s.width/hx)+1,gap:Math.max(1,s.depth/4000,vmin/(40*s.freq)),sample:s.sample,ns:Math.floor(s.record*1000/s.sample+1e-9)+1};
  if(s.free&&!s.elastic)for(const p of [...s.layout.shots,...s.layout.stations])if(!p.bed)p.z=Math.max(1,p.z);
  return s;
 }
 const span=l=>{let a=Infinity,b=-Infinity;for(const v of l){a=Math.min(a,v);b=Math.max(b,v);}return fmt(a,5)===fmt(b,5)?fmt(a,5)+'':fmt(a,5)+' to '+fmt(b,5);};
 const layoutText=s=>{const {shots,stations,dead}=s.layout,d=p=>s.plan.rays?p.z:p.node*s.plan.hz,beds=stations.filter(r=>r.bed),rest=stations.filter(r=>!r.bed);return ' / Source '+span(shots.map(d))+' m, receivers '+[rest.length&&span(rest.map(d))+' m deep',beds.length&&'on the seabed at '+span(beds.map(r=>r.z))+' m'].filter(Boolean).join(' and ')+(shots.length>1||stations.length!==s.c.nx?' / '+shots.length+(shots.length>1?' shots, ':' shot, ')+stations.length+(stations.length>1?' receivers, ':' receiver, ')+s.traces+' traces':'')+(dead?' / '+dead+' channels fall beyond the model':'');};
 // Automatic leaves software adapters alone, because the CPU engine is faster.
 const onGPU=()=>$('waveDevice').value==='GPU'||$('waveDevice').value==='Automatic'&&gpuReady;
 async function probe(){if(!gpuReady&&await engineRealGPU().catch(()=>false)){gpuReady=true;describe();}}
 const threads=s=>Math.max(1,Math.min(s.runs,cpuCount())),canPoint=()=>$('waveMode').value==='shot',pointed=()=>!!D&&canPoint()&&$('waveShape').value==='point';
 const running=()=>!$('waveProgress').hidden;
 function describe(){
  if(running())return;
  if(!studioModelCurrent()){$('wavePlanText').textContent='';$('waveRun').disabled=false;status('The model is not up to date. Run updates it first.');return;}
  try{
   const s=settings(),p=s.plan;
   if(p.rays){$('wavePlanText').textContent='Ray tracing and Kirchhoff summation / '+(p.elastic?'P and converted S waves / ':'')+(anisotropic(s.c)?s.c.anisoMode+' / ':'')+p.columns+' columns at '+fmt(p.h)+' m'+layoutText(s);$('waveRun').disabled=false;status('');return;}
   const seconds=onGPU()?p.cells*p.nt*s.runs*rate[kind(p)]/rate.acoustic/gpuSpeed+.5:p.cells*p.nt*s.runs*rate[kind(p)]*1e-9/threads(s);
   $('wavePlanText').textContent='Grid '+(s.from?p.span+' × '+p.nz+' around each shot':p.nx+' × '+p.nz)+' at '+fmt(p.h)+' m / '+fmt(p.points,2)+' points per shortest wavelength / '+(p.elastic?'Elastic / '+(soft?'shear at least '+soft+' m/s / ':''):'')+(p.lossy?'Attenuation / ':'')+(anisotropic(s.c)?s.c.anisoMode+' / ':'')+p.nt+' steps of '+fmt(p.dt*1000)+' ms'+(s.zero?'':layoutText(s))+(s.point?' / '+s.point.fades.length+' runs per shot for the point source':'')+' / About '+(seconds<90?Math.max(1,Math.round(seconds))+' s':Math.round(seconds/60)+' min')+(onGPU()?' on the GPU':'');
   $('waveRun').disabled=false;status('');if(!result)first();
  }catch(e){$('wavePlanText').textContent='';$('waveRun').disabled=true;const none=tooBig(e)&&!allowed();status(none?'This line is too long for '+(elasticOn()?'elastic waves':'the wave equation')+' at any useful frequency. '+(elasticOn()?'Choose acoustic waves, or r':'R')+'educe the length of the line.':e.message,true);if(!none)offer(e);}
 }
 // The highest peak frequency that the size limits allow, or 0. The settings stay as they are.
 const tooBig=e=>/million cells exceeds|run is too large/.test(e.message);
 function allowed(){
  const box=$('waveFreq'),kept=box.value,works=f=>{box.value=f;try{settings();return true}catch(e){if(!tooBig(e))throw e;return false}};
  try{let f=Math.floor(Number(kept));while(f>1&&!works(f))f-=f>20?2:1;return f>1?f:0}catch{return 0}finally{box.value=kept}
 }
 function offer(e){if(!tooBig(e))return;const f=allowed();if(!f)return;const b=document.createElement('button');b.type='button';b.id='waveFit';b.textContent='Use '+f+' Hz';b.onclick=()=>{$('waveFreq').value=f;describe();status('Peak frequency set to '+f+' Hz, the highest that fits this model.')};$('waveStatus').append(document.createElement('br'),b);
  // Or keep the frequency, and take the earth in pieces.
  const a=$('waveAround');if(a.checked||$('waveMode').value!=='shot')return;a.checked=true;let fits=false;try{fits=!!settings().from}catch{}a.checked=false;if(!fits)return;const q=document.createElement('button');q.type='button';q.id='wavePieces';q.textContent='Only the earth around each shot';q.onclick=()=>{a.checked=true;describe()};$('waveStatus').append(' ',q)}
 // Until a frequency is typed, it follows the size of the model.
 function suit(){
  if(typed||!studioModelCurrent()||running())return;$('waveFreq').value=15;
  try{settings()}catch(e){const f=tooBig(e)&&allowed();if(f)$('waveFreq').value=f}
  describe();if($('waveFreq').value!=='15'&&!$('waveStatus').hasAttribute('data-error'))status('Peak frequency set to '+$('waveFreq').value+' Hz, the highest that fits this model.');
 }
 // Settings that fit the model. They return to defaults when the size of the survey changes.
 const sizeOf=c=>[c.nx,c.ny,c.dx,c.il,c.step].join();
 function adopt(always){if(!studioModelCurrent()||seen===D.c)return;const size=sizeOf(D.c);seen=D.c;if(always||size!==sized||!$('waveLine').value||!$('waveX').value)reset(D.c);sized=size;}
 // Average four sub-samples per cell: slowness of the layered medium uses
 // harmonic bulk modulus and mean density, so thin beds keep correct timing.
 async function build(s,tell){
  const {plan:p,c,y}=s,vp=new Float32Array(p.nx*p.nz),rho=new Float32Array(vp.length),extra=p.aniso?Array.from({length:3},()=>new Float32Array(vp.length)):null;let raised=0;
  studioCheckAllocation(vp.length*(p.aniso?20:8)+(p.elastic?p.cells*4*(6+(p.tilt?4:0)+(p.lossy?4:0)+(p.tilt&&p.lossy?3:0)+(13+(p.tilt||p.lossy||p.point?4:0)+(p.point?25+(p.lossy?18:0):0)+(p.tilt?6:0)+(p.lossy?16:0)+(p.tilt&&p.lossy?3:0))*threads(s))+s.traces*p.ns*12:p.cells*4*(p.aniso?17:11)+s.traces*p.ns*4*(s.point&&onGPU()?s.point.fades.length+1:1))+48*1048576,'Wave-equation modelling',[]);
  let stamp=performance.now();const staggered=p.elastic?elasticModel(p,(i,z)=>{const col=columnAt,q=Math.min(s.depth,z),[v,r]=earthMaterial(c,col,q),a=anisotropic(c)?anisoValues(c,col,q):[0,0],vs=shearAt(c,col,q,v),[qp,qs]=p.lossy&&vs?quality(s,col,q,v):[0,0];return elasticMaterial(v,vs,r*1000,{eps:a[0],delta:a[1],dip:vs?a[2]:0,qp,qs,relaxation:s.relaxation});},4,true):null;let columnAt;
  for(let i=0;i<p.nx;i++){
   const col=column(c,(i-p.pad)*p.h,y);
   if(staggered){columnAt=col;staggered.fill(i);const m=staggered.model;for(let k=i*p.nz;k<(i+1)*p.nz;k++)vp[k]=Math.sqrt(m.c33[k]/m.rho[k]);}
   else for(let j=0;j<p.nz;j++){
    let compliance=0,mass=0,e=0,d=0,dip=0;
    for(let q=0;q<4;q++){const z=Math.max(0,Math.min(s.depth,(j+(q-1.5)/4)*p.h)),[v,r]=earthMaterial(c,col,z);compliance+=1/(r*v*v);mass+=r;if(extra){const a=anisoValues(c,col,z);e+=a[0]/4;d+=a[1]/4;dip+=a[2]/4;}}
    // The pseudo-acoustic equations need epsilon at or above delta.
    if(extra){const k=i*p.nz+j;if(e<d-1e-6)raised++;extra[0][k]=Math.max(e,d);extra[1][k]=d;extra[2][k]=dip;}
    rho[i*p.nz+j]=mass/4;vp[i*p.nz+j]=Math.sqrt(16/(compliance*mass));
   }
   if(performance.now()-stamp>14){
    tell.say('Building model '+Math.round(100*i/p.nx)+'%',.05*i/p.nx);
    await new Promise(r=>setTimeout(r,0));stamp=performance.now();
    if(tell.stopped())throw Error('Cancelled');
   }
  }
  return {vp,rho,model:staggered?.model,aniso:extra&&{eps:extra[0],delta:extra[1],dip:s.c.anisoMode==='TTI'?extra[2]:null},raised:raised/vp.length};
 }
 // Layers under each column, found by scanning the earth model and refining each jump. Ray engines need exact interfaces.
 async function buildRays(s,tell){
  const {plan:p,c,y}=s,bent=anisotropic(c),degree=Math.PI/180,round=c.importGrid?10:1,known=new Map(),columns=[];let stamp=performance.now(),cuts=0;
  const intern=m=>{const key=m.join();if(!known.has(key))known.set(key,m);return known.get(key);};
  for(let i=0;i<p.columns;i++){
   const col=column(c,i*p.h,y),at=z=>{const [v,r]=earthMaterial(c,col,z);return [Math.round(v/round)*round,Math.round(rawShear(c,col,z,v)/round)*round,Math.round(r*1000/round)*round,...(bent?anisoValues(c,col,z).map((v,k)=>k<2?Math.round(v*100)/100:Math.round(v/degree)):[])];};
   const near=(a,b)=>Math.abs(a[0]-b[0])<=.004*a[0]&&Math.abs(a[1]-b[1])<=.004*a[0]&&Math.abs(a[2]-b[2])<=.004*a[2]&&!a[1]===!b[1]&&(!bent||Math.abs(a[3]-b[3])<=.011&&Math.abs(a[4]-b[4])<=.011&&Math.abs(a[5]-b[5])<=3),far=(a,b)=>Math.abs(a[0]-b[0])/a[0]+Math.abs(a[1]-b[1])/a[0]+Math.abs(a[2]-b[2])/a[2]+(!a[1]===!b[1]?0:1)+(bent?Math.abs(a[3]-b[3])+Math.abs(a[4]-b[4])+Math.abs(a[5]-b[5])/100:0),stone=(a,b)=>intern(a.map((v,k)=>k<5?(v+b[k])/2:Math.round((v+b[k])/2)*degree));
   const one={cuts:[],layers:[]};let first=at(0),last=first;
   for(let z=p.gap;z<s.depth;z+=p.gap){
    const m=at(z);
    if(!near(m,first)){let lo=z-p.gap,hi=z;for(let k=0;k<14;k++){const q=(lo+hi)/2,x=at(q);if(far(last,x)<=far(m,x))lo=q;else hi=q;}one.cuts.push(hi);one.layers.push(stone(first,last));first=m;}
    last=m;
   }
   one.layers.push(stone(first,last));columns.push(one);cuts+=one.cuts.length;
   if(performance.now()-stamp>14){tell.say('Building model '+Math.round(100*i/p.columns)+'%',.05*i/p.columns);await new Promise(r=>setTimeout(r,0));stamp=performance.now();if(tell.stopped())throw Error('Cancelled');}
  }
  if(cuts>6e5)throw Error('Too many interfaces for ray tracing. Lower the frequency or choose Shot gathers.');
  const left=Array(p.pad).fill(columns[0]),right=Array(p.pad).fill(columns.at(-1));
  return {...(bent?{aniso:true}:{}),x0:-p.pad*p.h,hx:p.h,bottom:s.depth,edge:p.pad*p.h,columns:[...left,...columns,...right]};
 }
 async function runRays(s,tell){
  const model=await buildRays(s,tell),{shots,stations,live}=s.layout,larger=Math.max(shots.length,stations.length),count=Math.min(larger,cpuCount()),memory=s.pressure?Math.min(2.5e8,1e9/count):Math.min(1.2e8,4e8/count),part=new Float64Array(count),parts=s.elastic&&!s.pressure?3:1,out=shots.map((_,k)=>({count:live[k].length,movie:[],traces:new Float32Array(live[k].length*s.plan.ns*parts)}));
  studioCheckAllocation(count*(memory+6e7)+s.traces*s.plan.ns*8*parts,'Ray-based modelling',[]);
  const url=URL.createObjectURL(new Blob([rayWorkerSource()],{type:'text/javascript'}));let paths=null;
  try{await Promise.all(Array.from({length:count},(_,b)=>new Promise((resolve,reject)=>{
   const w=new Worker(url);tell.workers.push(w);w.onerror=e=>reject(Error(e.message||'Worker failed'));
   w.onmessage=({data:m})=>{
    if(tell.stopped())return;if(m.error){reject(Error(m.error));return;}
    if(m.progress!==undefined){part[b]=m.progress;const f=part.reduce((x,v)=>x+v,0)/count;tell.say('Tracing rays '+Math.round(100*f)+'%',.05+.95*f);return;}
    const {ns}=s.plan;for(const t of m.traces)for(let g=0;g<parts;g++)out[t.shot].traces.set(t.data.subarray(g*ns,(g+1)*ns),(g*out[t.shot].count+t.channel)*ns);
    paths||=m.paths;w.terminate();resolve();
   };
   w.postMessage({model,shots:shots.map(({x,z})=>({x,z})),stations:stations.map(({x,z,bed})=>({x,z,bed:!!bed})),live,freq:s.freq,record:s.record,sample:s.sample,free:s.free,elastic:s.elastic,direct:s.direct!==false,pressure:!!s.pressure,block:[b/count,(b+1)/count],memory});
  })));}finally{URL.revokeObjectURL(url);}
  // Velocity picture for the wavefront display.
  const nx=Math.min(600,s.plan.columns),nz=400,vp=new Float32Array(nx*nz);for(let i=0;i<nx;i++){const {cuts,layers}=model.columns[s.plan.pad+Math.round(i*(s.plan.columns-1)/Math.max(1,nx-1))];for(let j=0,k=0;j<nz;j++){while(k<cuts.length&&cuts[k]<=j*s.depth/(nz-1))k++;vp[i*nz+j]=layers[k][0];}}
  return {shots:out,vp,paths,nx,nz};
 }
 function stop(){job++;workers.forEach(w=>w.terminate());workers=[];$('waveFields').disabled=$('waveShotFields').disabled=false;$('waveRun').textContent='Run';$('waveProgress').hidden=true;}
 async function run(){
  if($('waveProgress').hidden===false){stop();describe();status('Cancelled');return;}
  const id=++job;let s;$('waveProgress').value=0;$('waveProgress').hidden=false;$('waveRun').textContent='Cancel';
  try{
   if(!studioModelCurrent()){status('Updating the model');if(!await studioModelReady(()=>id!==job)||id!==job)return;adopt();}
   if($('waveDevice').value==='Automatic')await probe();if(id!==job)return;s=settings();
  }catch(e){if(id===job){stop();describe();status(e.message,true);}return;}
  const started=performance.now(),tell={get workers(){return workers;},stopped:()=>id!==job,say(text,f){status(text);$('waveProgress').value=f;}};let url;
  $('waveFields').disabled=$('waveShotFields').disabled=true;$('waveRun').textContent='Cancel';$('waveProgress').hidden=false;$('waveProgress').value=0;
  try{
   if(s.plan.rays){
    const r=await runRays(s,tell);if(id!==job)return;result={s,...r};known=null;finish(s,r.paths?61:0,started);return;
   }
   const {vp,rho,model,aniso,raised}=await build(s,tell),p=s.plan,shots=Array(s.shots),part=new Float64Array(s.runs);
   const zero=s.zero?waveReflectors(vp,rho,p.nx,p.nz,aniso?.dip&&aniso.dip.map((a,k)=>{const q=1+2*aniso.eps[k]*Math.sin(a)**2;return Math.sqrt(.5*q+.5*Math.sqrt(Math.max(0,q*q-2*(aniso.eps[k]-aniso.delta[k])*Math.sin(2*a)**2)));})):null;
   // Take seabed depths from the finished grid. On a slope, receivers move to the nearest column of nodes.
   if(p.elastic)for(const r of s.layout.stations)if(r.bed){
    const i=p.pad+Math.round(r.x/p.h);if(!s.seabed)r.x=(i-p.pad)*p.h;let j=0;while(j<p.nz&&!(model.c55[i*p.nz+j]>0))j++;
    if(!j||j>=p.nz)throw Error('No seabed at '+fmt(r.x,5)+' m on the grid.');r.node=j-1;r.rock=j;
   }
   const jobOf=k=>{const from=s.layout.shots[k],pad=p.pad-(s.from?s.from[k]:0),shot={x:pad+from.x/p.h,z:from.node,...(p.elastic?{type:s.type}:{})},receivers=s.layout.live[k].map(k=>{const r=s.layout.stations[k];return {x:pad+r.x/p.h,z:r.node??0,...(r.rock?{zv:r.rock}:{})};});return {...(zero?{}:{shot}),receivers,frames:k?0:60};};
   // A point source takes several runs of a shot. Their weighted sum is the shot.
   const each=s.runs/s.shots,signature=s.point&&wavePointSource(p,s.type==='force'),runOf=j=>{const o=jobOf(Math.floor(j/each));return s.point?{...o,signature,fade:s.point.fades[j%each],weight:s.point.weights[j%each]}:o;};
   const collect=(j,m)=>{const k=Math.floor(j/each),w=s.point?.weights[j%each],film=m.blended?1:w;m.count=s.layout.live[k].length;if(shots[k]?.firm<m.firm)shots[k].firm=m.firm;if(!s.point){shots[k]=m;return;}
    if(!shots[k]){shots[k]=m;for(let i=0;i<m.traces.length;i++)m.traces[i]*=w;for(const f of m.movie)for(let i=0;i<f.data.length;i++)f.data[i]*=film;return;}
    const o=shots[k];for(let i=0;i<m.traces.length;i++)o.traces[i]+=w*m.traces[i];if(!o.movie.length){if(m.movie.length)Object.assign(o,{movie:m.movie.map(f=>({...f,data:f.data.map(v=>v*film)}))});}else m.movie.forEach((f,n)=>{const a=o.movie[n].data;for(let i=0;i<a.length;i++)a[i]+=film*f.data[i];});};
   // The piece of the earth of one shot
   const q=s.from?{...p,nx:p.span}:p,cut=(o,k)=>o&&Object.fromEntries(Object.entries(o).map(([n,v])=>[n,v?.length===p.nx*p.nz&&v.slice?v.slice(s.from[k]*p.nz,(s.from[k]+p.span)*p.nz):v])),whole={earth:{vp:zero?.vp||vp,rho:zero?.rho||rho},model,aniso};let last=null;const piece=k=>!s.from?whole:last?.k===k?last:last={k,earth:cut(whole.earth,k),model:cut(model,k),aniso:cut(aniso,k)};
   let begun=performance.now(),note='',done=false;const count=threads(s);
   if(onGPU())try{
    const solver=m=>p.elastic?o=>waveSolveElastic(o.fade?{...q,fade:o.fade}:q,m.model,o):p.aniso?o=>waveSolveAniso(o.fade?{...q,fade:o.fade}:q,m.earth.vp,m.earth.rho,o):o=>waveSolve(o.fade?{...q,fade:o.fade}:q,m.earth.vp,m.earth.rho,o),halt=()=>{if(id!==job)throw Error('Cancelled');};
    status('Preparing the GPU');await new Promise(r=>setTimeout(r,20));
    const turns=s.from?s.shots:1,runs=s.runs/turns;
    for(let k=0;k<turns;k++){
     const m=piece(k),solve=solver(m),r=await waveGPURun(p.elastic?'elastic':p.aniso?'aniso':'acoustic',q,(o,made)=>solve({...m.aniso,...(zero?{reflect:zero.reflect}:{}),...o,prepare:true,made}),Array.from({length:runs},(_,j)=>runOf(k*runs+j)),g=>{const f=(k+g)/turns;$('waveProgress').value=.05+.95*f;status('Propagating waves '+Math.round(100*f)+'% on the GPU'+(s.shots>1?' / '+s.shots+' shots':''));},halt);
     halt();r.results.forEach((m,j)=>{if(s.point)m.blended=true;collect(k*runs+j,m);});
    }done=true;gpuSpeed=Math.max(1e7,p.cells*p.nt*s.runs*rate[kind(p)]/rate.acoustic/((performance.now()-begun)/1000));
   }catch(e){if(id!==job)return;if(/unstable|non-finite/.test(e.message))throw e;note=' / GPU not used: '+e.message;begun=performance.now();}
   if(!done&&s.from)shots.fill(undefined);if(!done)url=URL.createObjectURL(new Blob([waveWorkerSource()],{type:'text/javascript'}));
   let next=0;
   if(!done)await Promise.all(Array.from({length:count},()=>new Promise((resolve,reject)=>{
    const w=new Worker(url);workers.push(w);let current;
    const go=()=>{
     if(next>=s.runs){resolve();return;}
     current=next++;
     const {shot,receivers,frames,fade,signature}=runOf(current);
     const m=piece(Math.floor(current/each));w.postMessage(p.elastic?{plan:fade?{...q,fade}:q,model:m.model,options:{shot,receivers,frames,...(signature?{signature}:{})}}:{plan:fade?{...q,fade}:q,vp:m.earth.vp,rho:m.earth.rho,options:{...m.aniso,...(zero?{reflect:zero.reflect}:{shot}),receivers,frames,...(signature?{signature}:{})}});
    };
    w.onerror=e=>reject(Error(e.message||'Worker failed'));
    w.onmessage=({data:m})=>{
     if(id!==job)return;
     if(m.error){reject(Error(m.error));return;}
     if(m.progress!==undefined){part[current]=m.progress;const f=part.reduce((a,b)=>a+b,0)/s.runs;$('waveProgress').value=.05+.95*f;status('Propagating waves '+Math.round(100*f)+'%'+(s.shots>1?' / '+s.shots+' shots':''));return;}
     part[current]=1;collect(current,m);go();
    };
    go();
   })));
   if(id!==job)return;
   if(!done){rate[kind(p)]=Math.max(2,(performance.now()-begun)*1e6*count/(p.cells*p.nt*s.runs));}keepSpeed();
   result={s,vp,shots,nx:p.nx,nz:p.nz};known=null;
   finish(s,shots[0].movie.length,started,(done?' / GPU':'')+note+(shots.some(r=>r.firm)?' / Edge layers were strengthened for stability'+(shots.some(r=>r.firm===2)?'. Expect some edge reflections':''):'')+(raised>5e-5?' / Epsilon raised to delta in '+fmt(100*raised,2)+'% of cells':''));
  }catch(e){if(id===job){stop();describe();status(e.message,true);}}
  finally{if(url)URL.revokeObjectURL(url);}
 }
 function finish(s,frames,started,extra=''){
  stop();describe();$('waveSortBox').hidden=s.zero;if(s.zero)$('waveSort').value='shot';choices();$('waveExport').disabled=false;
  $('waveComponentBox').hidden=!s.plan.elastic;if(s.plan.elastic)$('waveComponent').value=s.type==='force'||s.layout.stations.every(r=>!r.bed&&(r.node??r.z)===0)?1:0;
  $('waveFrame').max=Math.max(0,frames-1);$('waveFrame').value=Math.floor(frames/3);$('waveFrame').disabled=$('wavePlay').disabled=!frames;
  filmed++;paint();if(frames&&lab.open&&waveMotion()){$('waveFrame').value=0;play(true);}queueMicrotask(()=>window.studioResults?.deliver('wave',true));status('Complete in '+fmt((performance.now()-started)/1000)+' s / '+s.traces+' traces'+extra);
 }
 const byReceiver=()=>result&&!result.s.zero&&$('waveSort').value==='receiver';
 // Fill the list with shots, or with receivers that recorded something.
 function choices(){
  const {s}=result,{shots,stations,live}=s.layout,on=byReceiver(),used=on?new Set(live.flat()):null;
  $('waveShotName').textContent=on?'Receiver':'Shot';
  $('waveShot').replaceChildren(...(on?stations.map((r,i)=>[r,i]).filter(([,i])=>used.has(i)):shots.map((p,i)=>[p,i])).map(([p,i])=>new Option(s.zero?'Section':(i+1)+' / X '+fmt(p.x,5)+' m',String(i))));
  $('waveShot').disabled=$('waveShot').options.length<2;
 }
 const clean=(k,i,g)=>{const {ns}=result.s.plan,o=(g*result.shots[k].count+i)*ns;return result.shots[k].traces.subarray(o,o+ns);};
 // Noise of the shots, one block per shot and component. View: clean, noisy or noise.
 const trace=(k,i,g)=>{const a=clean(k,i,g),b=result.noise;if(!b||b.view==='clean'||b.part!==g)return a;const n=a.length,o=b.of(k).subarray(i*n,i*n+n);return b.view==='noise'?o:a.map((v,j)=>v+o[j]);};
 // Traces of the gather on display, with their X position.
 function gather(){
  const {s}=result,{shots,stations,live}=s.layout,g=component(),at=Number($('waveShot').value)||0,out=[];
  if(byReceiver())live.forEach((l,k)=>{const i=l.indexOf(at);if(i>=0)out.push({x:shots[k].x,data:trace(k,i,g)});});
  else live[at].forEach((r,i)=>out.push({x:stations[r].x,data:trace(at,i,g)}));
  return out.sort((a,b)=>a.x-b.x);
 }
const component=()=>result?.s.plan.elastic?Number($('waveComponent').value):0;
 function frame(cv,ticks,yMax,xLabel,yLabel){
  const w=cv.clientWidth,h=cv.clientHeight,d=Math.min(devicePixelRatio||1,3);cv.width=w*d;cv.height=h*d;
  const g=cv.getContext('2d'),L=46,T=10,R=w-10,B=h-32;g.scale(d,d);const css=getComputedStyle(document.documentElement);g.fillStyle=css.getPropertyValue('--text').trim();g.strokeStyle=css.getPropertyValue('--line3').trim();g.font='10.5px '+css.getPropertyValue('--font');
  for(let k=0;k<=4;k++){const x=L+(R-L)*k/4,y=T+(B-T)*k/4;g.textAlign='right';g.fillText(String(fmt(yMax*k/4)),L-5,y+3);g.textAlign=k===4?'right':'center';g.fillText(String(fmt(ticks[k],4)),x,B+13);g.beginPath();g.moveTo(L-3,y);g.lineTo(L,y);g.moveTo(x,B);g.lineTo(x,B+3);g.stroke();}
  g.textAlign='center';g.fillText(xLabel,(L+R)/2,h-5);g.save();g.translate(9,(T+B)/2);g.rotate(-Math.PI/2);g.fillText(yLabel,0,0);g.restore();
  return {g,L,T,R,B,d};
 }
 function image(box,fn){
  const {g,L,T,R,B,d}=box,w=Math.round((R-L)*d),h=Math.round((B-T)*d),im=g.createImageData(w,h);
  for(let x=0;x<w;x++)for(let y=0;y<h;y++)fn((x+.5)/w,(y+.5)/h,im.data,(y*w+x)*4);
  g.putImageData(im,Math.round(L*d),Math.round(T*d));
 }
 studioSpectrum.register('waveLab',()=>{if(!result)return [];const list=gather(),ns=result.s.plan.ns,data=new Float32Array(list.length*ns);list.forEach((t,i)=>data.set(t.data,i*ns));return [{name:'Modelled gather',data,w:list.length,h:ns,step:result.s.plan.sample}]});
 let viewer=null,tint='',shownPanel=null;
 const waveLook=studioLook(()=>{if(result)paintMovie()},{gain:false,name:'Wave palette'}),rockLook=studioLook(()=>{if(result)paintMovie()},{velocity:true});
 studioDisplays.add('#waveMovie',{name:'Wavefield over velocity',fields:()=>[studioDisplays.linked('waveGain','Wave gain'),...waveLook.fields(),...rockLook.fields()]});
 function paintGather(){
  document.dispatchEvent(new Event('studio-spectrum'));
  const {s}=result,p=s.plan,list=gather(),count=list.length,power=Number($('waveTGain').value);
  const weight=Float64Array.from({length:p.ns},(_,j)=>((j+1)/p.ns)**power),pool=[],get=(i,j)=>list[i].data[j]*weight[j];
  for(let i=0;i<count;i+=Math.ceil(count/80))for(let j=0;j<p.ns;j+=3)pool.push(Math.abs(get(i,j)));
  pool.sort((x,y)=>x-y);
  const clip=(pool[Math.floor(pool.length*.98)]||1e-30)/10**(Number($('waveGain').value)-.6),lut=paletteLUT(),step=p.sample/1000;
  // Evenly spaced traces form a continuous picture. Others get one column each, labelled with their true X.
  const first=list[0].x,last=list[count-1].x,even=count>1&&last>first&&list.every((t,i)=>Math.abs(t.x-first-i*(last-first)/(count-1))<.02*(last-first)/(count-1)),smooth=even&&count>12;
  viewer??=studioResultView({name:'Modelled gather',canvases:['waveGather'],watch:false,onChange:v=>{if(v.palette!==tint){tint=v.palette;paintMovie();}},enlarge:()=>lab.querySelector('.wavePlots').classList.toggle('waveLarge')});
  const known=component(),names=byReceiver()?'Shot':'Receiver';
  shownPanel={w:count,h:p.ns,get,title:s.zero?'Zero-offset section':(p.elastic?components[known][0]+' / ':'')+count+(count===1?' trace':' traces'),lo:-clip,hi:clip,nearest:!smooth,unit:power?'with time gain':'relative amplitude',
   color:t=>{const q=Math.round(t*255)*3;return [lut[q],lut[q+1],lut[q+2]];},xlabel:(s.zero?'Distance':names+' X')+' (m)',ylabel:s.zero?'Two-way time (s)':'Time (s)',
   x:i=>list[i].x,y:j=>j*step,sx:count>1?(last-first)/(count-1):0,ux:'m',sy:step,uy:'s'};if(lab.open)viewer.show([[shownPanel]]);window.studioResults?.changed('wave');
  $('waveGatherTitle').textContent=s.zero?'Zero-offset section / Inline '+s.line+' / unmigrated':(p.elastic?components[component()][0]:byReceiver()?'Receiver gather':'Shot gather')+' / Inline '+s.line+' / '+(byReceiver()?'Receiver':'Source')+' X '+fmt(s.layout[byReceiver()?'stations':'shots'][Number($('waveShot').value)||0].x,5)+' m';
 }
 // Sources and receivers of the first shot, drawn on the model.
 function markers(box,depth){
  const {s}=result,{g,L,T,R,B}=box;if(s.zero)return;const x=v=>L+(R-L)*v/s.width,y=v=>T+(B-T)*Math.max(0,v)/depth,{shots,stations,live}=s.layout;
  g.fillStyle='#7df0c8';for(const k of live[0])g.fillRect(x(stations[k].x)-1.5,y(stations[k].z)-1.5,3,3);
  g.fillStyle='#ffe14d';shots.forEach((p,i)=>{g.beginPath();g.arc(x(p.x),y(p.z),i?1.5:4,0,7);g.fill();});
 }
 function paintRays(){
  const {s,vp,nx,nz,paths}=result;let lo=Infinity,hi=0;for(const v of vp){if(v<lo)lo=v;if(v>hi)hi=v;}[lo,hi]=rockLook.span(lo,hi);const rock=rockLook.lut;
  const box=frame($('waveMovie'),[0,1,2,3,4].map(k=>s.width*k/4),s.depth,'Distance (m)','Depth (m)'),{g,L,T,R,B}=box;
  image(box,(u,v,data,k)=>{const t=Math.max(0,Math.min(1,(vp[Math.min(nx-1,Math.round(u*(nx-1)))*nz+Math.min(nz-1,Math.round(v*(nz-1)))]-lo)/Math.max(1,hi-lo))),q=70+150*t,c=3*Math.round(255*t);for(let i=0;i<3;i++)data[k+i]=rock?rock[c+i]:q;data[k+3]=255;});
  g.save();g.beginPath();g.rect(L,T,R-L,B-T);g.clip();
  const x=v=>L+(R-L)*v/s.width,y=v=>T+(B-T)*v/s.depth;
  if(paths){
   const longest=paths.rays.reduce((a,r)=>Math.max(a,r.length/2),0),now=Math.round((longest-1)*Number($('waveFrame').value)/60);
   g.strokeStyle='rgba(255,150,60,.55)';g.lineWidth=.8;for(const r of paths.rays){g.beginPath();for(let j=0;j<=now&&2*j<r.length;j+=2)g[j?'lineTo':'moveTo'](x(r[2*j]),y(r[2*j+1]));g.stroke();}
   g.fillStyle='#ff3b30';for(const r of paths.rays)if(2*now<r.length)g.fillRect(x(r[2*now])-1.5,y(r[2*now+1])-1.5,3,3);
   $('waveTime').textContent=Math.round(now*paths.dt*1000)+' ms';
  }
  g.restore();markers(box,s.depth);$('waveMovieTitle').textContent='P rays and wavefront / first shot';
 }
 function paintMovie(){
  if(result.s.plan.rays){paintRays();return;}
  const {s,shots,vp}=result,p=s.plan,{movie,mx,mz,step}=shots[0],f=movie[Number($('waveFrame').value)];if(!f)return;
  let max=0,lo=Infinity,hi=0;for(const v of f.data)max=Math.max(max,Math.abs(v));for(const v of vp){if(v<lo)lo=v;if(v>hi)hi=v;}
  [lo,hi]=rockLook.span(lo,hi);const rock=rockLook.lut,sign=waveLook.scale;
  const colors=waveLook.lut||(tint?paletteLUT(tint):null),span=Math.max(1,hi-lo),clip=Math.max(1e-30,max*.35)/10**(Number($('waveGain').value)-.6),width=s.width;
  const box=frame($('waveMovie'),[0,1,2,3,4].map(k=>width*k/4),(p.nz-1)*p.hz,'Distance (m)','Depth (m)');
  image(box,(u,v,data,k)=>{
   const i=p.pad+u*width/p.h,j=v*(p.nz-1),t=Math.max(0,Math.min(1,(vp[Math.min(p.nx-1,Math.round(i))*p.nz+Math.round(j)]-lo)/span)),shade=70+150*t,r0=3*Math.round(255*t);
   const own=i-(s.from?s.from[0]:0),out=s.from&&(own<0||own>p.span-1),x=Math.max(0,Math.min(mx-1.001,own/step)),y=Math.min(mz-1.001,j/step),a=Math.floor(x),b=Math.floor(y),fx=x-a,fy=y-b,A=Math.min(mx-1,a+1),B=Math.min(mz-1,b+1);
   const z=out?0:Math.max(-1,Math.min(1,((f.data[a*mz+b]*(1-fy)+f.data[a*mz+B]*fy)*(1-fx)+(f.data[A*mz+b]*(1-fy)+f.data[A*mz+B]*fy)*fx)*sign/clip)),m=Math.abs(z),q0=colors?Math.round(127.5+127.5*z)*3:0,c=colors?[colors[q0],colors[q0+1],colors[q0+2]]:z>0?[230,40,40]:[30,80,235];
   for(let q=0;q<3;q++)data[k+q]=(rock?rock[r0+q]:shade)*(1-m)+c[q]*m;data[k+3]=255;
  });
  markers(box,(p.nz-1)*p.hz);
  $('waveTime').textContent=Math.round(f.time)+' ms';
  $('waveMovieTitle').textContent=s.zero?'Upgoing field / half-velocity experiment':(p.elastic?'Vertical velocity over velocity model':'Wavefield over velocity model')+(s.shots>1?' / first shot':'');
 }
 function paint(){if(!lab.open)return;if(result){paintGather();paintMovie();}else first();}
 // Before the first shot: the earth with the shots and the receivers of the plan.
 function first(){
  if(running())return;const P=studioFirst;let s=null;try{s=settings()}catch{}const L=s?.layout;
  if(!P.earth($('waveMovie'),{line:s?s.y:null,title:s?.zero?'Every reflector explodes at once':'The earth with shots and receivers',note:'Press Run. The wave travels here.',over:(f,c)=>{if(!L||s.zero)return;const j=Math.max(1,Math.ceil(L.stations.length/70));for(let i=0;i<L.stations.length;i+=j)P.spike(f,c,L.stations[i].x,L.stations[i].z||0);const k=Math.max(1,Math.ceil(L.shots.length/25));for(let i=0;i<L.shots.length;i+=k)P.star(f,c,L.shots[i].x,L.shots[i].z||0)}}))P.wait($('waveMovie'),'The earth','Wait until the model is up to date.');
  P.wait($('waveGather'),'What the receivers record','The record grows while the wave travels.');
 }
 function play(on){clearInterval(timer);timer=0;$('wavePlay').textContent=on?'Pause':'Play';if(on)timer=setInterval(()=>{const f=$('waveFrame');f.value=(Number(f.value)+1)%(Number(f.max)+1);paintMovie();},110);}
 function exportSegy(){
  const {s}=result,{c,plan:p}=s,first=component(),part=components[first],traces=[],at=x=>{const q=geom(c,x/c.dx,s.y,0);return [q.mx,q.my];},{shots,stations,live}=s.layout,deep=q=>p.rays?q.z:q.node*p.hz;
  const water=x=>s.zero?0:bedDepth(c,s.y,x)||0,wells=stations.map(r=>water(r.x));
  live.forEach((list,k)=>{const [sx,sy]=at(shots[k].x),sourceWater=water(shots[k].x);list.forEach((r,i)=>{
   const q=stations[r],[gx,gy]=at(q.x),X=s.zero?q.x:shots[k].x;
   traces.push({data:trace(k,i,first),id:p.elastic?part[2]:1,ffid:k+1,channel:i+1,offset:q.x-X,sx:s.zero?gx:sx,sy:s.zero?gy:sy,gx,gy,sourceDepth:s.zero?0:deep(shots[k]),receiverDepth:s.zero?0:q.bed?q.z:deep(q),sourceWater,receiverWater:wells[r],cdp:s.zero?i+1:Math.round((q.x+X)/c.dx)+1,il:s.line});
  });});
  const text=[(s.zero?'ZERO-OFFSET SECTION, EXPLODING REFLECTORS, UNMIGRATED':(p.rays?'RAY-BASED ':'')+'SHOT GATHERS'+(stations.some(r=>r.bed)?' / OCEAN BOTTOM RECEIVERS':'')),'SEISMODEL STUDIO '+document.querySelector('meta[name=version]').content,'2D VARIABLE-DENSITY '+(p.elastic?(anisotropic(c)?c.anisoMode+' ':'')+(p.lossy?'VISCOELASTIC':'ELASTIC'):p.aniso?'PSEUDO-ACOUSTIC '+c.anisoMode:'ACOUSTIC')+(p.rays?' RAY TRACING, KIRCHHOFF':' FINITE DIFFERENCE')+' / INLINE '+s.line,'RICKER '+s.freq+' HZ / ZERO TIME AT WAVELET PEAK / '+(p.elastic?part[0].toUpperCase()+(first?', POSITIVE '+(first===1?'DOWN':'WITH X'):''):'RELATIVE PRESSURE'),(p.rays?'COLUMNS '+fmt(p.h,6)+' M / ':'GRID '+fmt(p.h,6)+' M X, '+fmt(p.hz,6)+' M Z / STEP '+fmt(p.dt*1000,6)+' MS / ')+(s.free?'FREE SURFACE':'ABSORBING SURFACE'),...(s.point||p.elastic?[(p.rays?'RAY SOURCE':s.point?'POINT SOURCE WITH 3D SPREADING, SUM OF '+s.point.fades.length+' RUNS IN 2D':'LINE SOURCE ACROSS THE SECTION')+(p.elastic?' / '+(s.type==='force'?'VERTICAL FORCE 1 '+(s.point?'N':'N/M'):'EXPLOSION'):'')]:[]),...(p.lossy?['ATTENUATION '+(s.q.mode==='uniform'?'QP '+s.q.qp+' QS '+s.q.qs:'QP = 14 VP^2.2 (KM/S), QS = QP/2')+' / VELOCITIES AT '+s.freq+' HZ']:[]),'FFID BYTE 9 / CHANNEL 13 / CDP 21 / OFFSET 37 / DEPTHS 41, 49 / WATER 61, 65 / COORDINATES 73-88'];
  download(s.zero?'wave_zero_offset.sgy':p.elastic?(p.rays?'ray':'wave')+'_shots_'+part[1]+'.sgy':(p.rays?'ray':'wave')+'_shots.sgy',[waveSegy(traces,p.ns,p.sample,text)]);
 }
 function mode(){const zero=$('waveMode').value==='zero',rays=$('waveMode').value==='rays',elastic=elasticOn(),layout=$('waveSpread').value;
  if(layout==='table'&&!$('waveTable').value.trim())try{$('waveSpread').value=before;const c=dataset();$('waveTable').value=acquisitionText(spread(c,0,extents(c).width));}catch{$('waveTable').value='S, 0, 8\nR, 0, 8\n';}finally{$('waveSpread').value='table';}
  before=layout;
  for(const [name,on] of [['waveNumbers',layout!=='table'],['waveTableRow',layout==='table'],['waveMoving',layout==='moving'],['waveBottom',layout==='bottom']])for(const el of lab.querySelectorAll('.'+name))el.hidden=!on;
  if(layout==='fixed')$('waveRZ').closest('label').hidden=false;
  $('wavePhysics').options[1].textContent=rays?'Elastic (P and converted S)':'Elastic (P, S and surface waves)';$('waveFree').nextSibling.textContent=rays?'Free surface (ghosts)':'Free surface (ghosts and surface multiples)';
  $('wavePhysicsBox').hidden=zero;$('waveAroundBox').hidden=$('waveMode').value!=='shot';$('waveReachBox').hidden=$('waveMode').value!=='shot'||!$('waveAround').checked;$('waveShapeBox').hidden=!canPoint();$('waveSourceBox').hidden=$('waveQBox').hidden=$('waveSoftBox').hidden=!elastic||rays;$('waveSoft').placeholder=D&&shearFloor(D.c)?'Automatic, '+shearFloor(D.c):'As in the rocks';$('waveQpBox').hidden=$('waveQsBox').hidden=!elastic||rays||$('waveQ').value!=='uniform';
  $('waveDeviceBox').hidden=rays;$('waveNote').textContent=rays?'Rays from every shot and receiver give times, spreading and caustics. A Kirchhoff sum over all interfaces adds exact plane-wave coefficients, so dips, diffractions, bow ties and wide angles are included. '+(elastic?'Elastic runs add the change of P amplitude with angle, waves converted from P to S at a reflector, and three components. ':'')+(D&&anisotropic(D.c)?D.c.anisoMode+' anisotropy bends the rays and changes the coefficients. S waves that an explosion makes in anisotropic rock are left out. ':'')+'Ghosts come from the free surface. Multiples, head waves, surface waves, attenuation and out-of-plane energy are not modelled. Amplitudes are least accurate near critical angles. Use Shot gathers for the full wavefield.':elastic?'Elastic waves in the vertical plane of the inline, with P and S waves, conversions, surface waves and water layers. Vs comes from the earth model. The slowest S wave sets the grid, so runs take longer than acoustic ones. Pressure in rock is the mean normal stress'+(pointed()?'. The source is a point, so waves spread in 3D as in the field. The section is taken as unchanged across the line. ':' in the plane. The source is a line across the section, so waves spread in the plane only. For field amplitudes, set Spreading to 3D. ')+(D&&anisotropic(D.c)?D.c.anisoMode+' anisotropy from the earth model is included. ':'')+($('waveQ').value==='off'?'':'Attenuation keeps Q nearly constant over the signal band, and model velocities apply at the peak frequency. A body with its own Qp uses it, with Qs at half. ')+'Out-of-plane energy is not included. Effects & correction settings do not apply. Display gains do not change exported samples.':(zero?'Reflectors radiate together at time zero through half the model velocity. Shows unmigrated diffractions and bow ties. Multiples, transmission loss and vertical fault-plane reflections are not modelled.':'Acoustic variable-density waves in the vertical plane of the inline. Includes diffractions, refractions, internal multiples and, with a free surface, ghosts and surface multiples.'+(pointed()?' The source is a point, so waves spread in 3D as in the field. The section is taken as unchanged across the line.':' The source is a line across the section, so waves spread in the plane only. For field amplitudes, set Spreading to 3D.'))+(D&&anisotropic(D.c)?' '+D.c.anisoMode+' anisotropy from the earth model is included. A weak slow shear event can follow the P wave where epsilon exceeds delta.':' For VTI or TTI, turn on anisotropy in the earth model.')+(zero?' Shear waves, attenuation':' For shear waves or attenuation, choose Elastic. Attenuation')+' and out-of-plane energy are not included. Effects & correction settings do not apply. Display gains do not change exported samples.';
  $('waveShotFields').hidden=zero;$('waveShotFields').style.display=zero?'none':'';$('waveFree').closest('label').hidden=zero;$('waveFree').closest('label').style.display=zero?'none':'';describe();}
 function reset(c){
  const {width}=extents(c);$('waveLine').value=c.il+Math.floor(c.ny/2)*c.step;$('waveLine').min=c.il;$('waveLine').max=c.il+(c.ny-1)*c.step;$('waveLineBox').hidden=c.ny<2;
  $('waveX').value=Math.round(width/2/c.dx)*c.dx;$('waveX').max=width;
  // A regional line needs a record that reaches its deep layers.
  if(c.regional&&!timed)$('waveRecord').value=Math.min(8,Math.max(3,Math.ceil(extents(c).depth/1450)));else if(!timed&&regional)$('waveRecord').value=3;regional=!!c.regional;
  // Layout defaults that fit this survey.
  $('waveGroup').value=fmt(Math.min(c.dx,width/8),6);$('waveChannels').value=Math.max(1,Math.min(96,Math.floor(width/3/$('waveGroup').value)));$('waveNear').value=fmt(Math.min(100,width/20),3);$('waveNodeStep').value=fmt(Math.max(c.dx,Math.round(width/10/c.dx)*c.dx),6);$('waveNodes').value=Math.floor(width/$('waveNodeStep').value+1e-9)+1;$('waveTable').value='';if($('waveSpread').value==='table')$('waveSpread').value='fixed';
 }
 let timed=false,regional=false,seen=null,sized='',before='fixed',typed=false,filmed=0;
 function open(){if(!lab.open)lab.showModal();if(!running())adopt(true);probe();mode();suit();paint();if(result&&!running()&&Number($('waveFrame').max)&&waveMotion())play(true);}
 $('wsWave').addEventListener('click',open);
 $('waveClose').onclick=()=>lab.close();
 lab.addEventListener('close',()=>play(false));
 $('waveForm').onsubmit=e=>{e.preventDefault();run();};
 $('waveForm').addEventListener('input',e=>{e.stopPropagation();if(['waveMode','wavePhysics','waveShape','waveQ','waveSpread'].includes(e.target.id))mode();else describe();
  // Elastic grids are fine. A lower frequency keeps the first run short, unless one was typed.
  if(e.target.id==='waveFreq')typed=true;if(e.target.id==='waveRecord')timed=true;
  if(['waveMode','wavePhysics','waveShape'].includes(e.target.id)&&!typed&&studioModelCurrent()&&!running()&&!(elasticOn()&&$('waveMode').value==='shot'))suit();
  else if(['waveMode','wavePhysics','waveShape'].includes(e.target.id)&&!typed&&studioModelCurrent()&&!running()){
   $('waveFreq').value=15;for(const q of [15,12,10,8,6,5,4,3]){$('waveFreq').value=q;try{const s=settings(),p=s.plan;if((onGPU()?p.cells*p.nt*s.runs*rate[kind(p)]/rate.acoustic/gpuSpeed:p.cells*p.nt*s.runs*rate[kind(p)]*1e-9/threads(s))<60)break;}catch{}}
   describe();if($('waveFreq').value!=='15'&&!$('waveStatus').hasAttribute('data-error'))status('Peak frequency set to '+$('waveFreq').value+' Hz to keep the run short.');
  }});
 $('waveForm').addEventListener('change',e=>e.stopPropagation());
 $('waveSort').onchange=e=>{e.stopPropagation();if(result){choices();paintGather();}};
 $('waveTableOpen').onclick=()=>$('waveTableFile').click();
 $('waveTableSave').onclick=()=>download('acquisition.csv',[$('waveTable').value],'text/csv');
 $('waveTableFile').onchange=async e=>{
  e.stopPropagation();const files=[...e.target.files];e.target.value='';if(!files.length)return;
  try{
   if(files.reduce((a,f)=>a+f.size,0)>5e7)throw Error('Choose files below 50 MB in total.');
   const texts=await Promise.all(files.map(f=>f.text())),c=dataset(),{width}=extents(c),sps=texts.some(t=>/^(H\d\d|[SRX][^,;\t]{40})/m.test(t));let note='';
   if(sps){const o=geom(c,0,n('waveLine')-c.il?(n('waveLine')-c.il)/c.step:0,0),a=geom(c,1,0,0),b=geom(c,0,0,0),ux=(a.mx-b.mx)/c.dx,uy=(a.my-b.my)/c.dx,{layout,notes}=acquisitionPlace(acquisitionSps(texts),(east,north)=>[(east-o.mx)*ux+(north-o.my)*uy,(north-o.my)*ux-(east-o.mx)*uy],width);$('waveTable').value=acquisitionText(layout);note=notes.length?'SPS import: '+notes.join('. ')+'.':'SPS files imported.';}
   else{if(files.length>1)throw Error('Open one table at a time.');acquisitionTable(texts[0]);$('waveTable').value=texts[0];}
   describe();if(note&&!$('waveStatus').hasAttribute('data-error'))status(note);
  }catch(x){status(x.message,true);}
 };
 $('waveShot').onchange=e=>{e.stopPropagation();paintGather();};
 $('waveComponent').onchange=e=>{e.stopPropagation();paintGather();};
 for(const id of ['waveGain','waveTGain'])$(id).oninput=e=>{e.stopPropagation();paint();};
 $('waveFrame').oninput=e=>{e.stopPropagation();play(false);if(result)paintMovie();};
 $('wavePlay').onclick=()=>play(!timer);
 $('waveExport').onclick=()=>{try{exportSegy();}catch(e){status(e.message,true);}};
 new ResizeObserver(paint).observe($('waveGather'));
 document.addEventListener('seismodel-generated',()=>{if(lab.open&&!running()){adopt();mode();}});
 // Parts that the shots of a prestack line share with this window.
 window.studioWaveLab={open,
  // Records for the noise window: one per shot, clean, of the component on view.
  records(){if(!result||result.s.zero)return null;const {s,shots}=result,p=s.plan,g=component(),{stations,live}=s.layout;return {key:result,part:g,width:s.width,list:s.layout.shots.map((q,k)=>({index:k,sx:q.x,x:live[k].map(r=>stations[r].x),n:live[k].length,ns:p.ns,dt:p.sample/1000,width:s.width,trace:i=>clean(k,i,g)}))}},
  noise(q){if(!result)return;result.noise=q?{...q,part:component()}:null;paintGather()},get noisy(){return result?.noise||null},
  film(){if(!result||result.s.plan.rays)return null;const {s,shots}=result,p=s.plan,{movie,mx,mz,step}=shots[0];return movie.length?{run:filmed,frames:movie,nx:mx,nz:mz,x0:((s.from?s.from[0]:0)-p.pad)*p.h,dx:step*p.h,dz:step*p.hz,name:s.shots>1?'first shot':''}:null},most:()=>{try{settings();return 0}catch(e){return tooBig(e)?allowed():0}},get busy(){return running()},get state(){return result?result.s.c===D?.c?'current':'old':'none'},get zero(){return !!result?.s.zero},get elastic(){return !!result?.s.plan.elastic},panels:()=>result&&shownPanel?[shownPanel]:null,
  marks(){if(!result||result.s.zero)return null;const {shots,stations,live}=result.s.layout,i=Number($('waveShot').value)||0,at=p=>({x:p.x,z:p.z});return byReceiver()?{sources:shots.filter((_,k)=>live[k].includes(i)).map(at),receivers:[at(stations[i])]}:{sources:[at(shots[i])],receivers:live[i].map(r=>at(stations[r]))}}};
 window.studioWaveParts={softest,keep:keepSpeed,extents,range,build,raySettings,runRays,rate,kind,gpu:()=>gpuReady,speed:v=>v?gpuSpeed=v:gpuSpeed,async probe(){await probe();return gpuReady;}};
})();

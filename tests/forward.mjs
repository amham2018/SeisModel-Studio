// Forward modelling engines against exact and full-wave references.
import {f,config,layered} from './forward-lib.mjs';
const only=process.argv[2],check=(name,value,limit)=>{if(!(value<=limit))throw Error(name+' '+value+' exceeds '+limit);console.log(name.padEnd(58),value<.01?value.toExponential(1):value.toFixed(3),'(limit '+limit+')');};
const run=async c=>(await f.engineCompute(c)).data,misfit=(a,b)=>{let e=0,q=0;for(let i=0;i<a.length;i++){e+=(a[i]-b[i])**2;q+=b[i]**2;}return Math.sqrt(e/q);};
const trace=(c,a,i,ref)=>misfit(a.subarray(i*c.ns,(i+1)*c.ns),Float32Array.from({length:c.ns},(_,j)=>ref(j)));
const peak=a=>{let p=0,at=0;a.forEach((v,i)=>{if(Math.abs(v)>p){p=Math.abs(v);at=i;}});return [p,at];};
const engines=[['psf'],['kirchhoff'],['oneway'],['erm'],['ermmig','oneway','oneway'],['ermmig','oneway','phaseshift'],['ermmig','oneway','kirchhoff'],['ermmig','erm','rtm']];
const options=([modelMethod,engineBase,engineMigration],o={})=>({modelMethod,engineBase,engineMigration,...o}),label=e=>e.join('+');
const parts={
 // Flat and 25° beds in constant velocity: arrival time, amplitude and waveform are known exactly.
 async beds(){
  for(const e of engines)for(const deg of [0,25]){
   const migrated=e[0]==='psf'||e[0]==='ermmig',cos=Math.cos(deg*Math.PI/180),tan=Math.tan(deg*Math.PI/180),z=x=>(deg?500:900)+x*tan,R=.09;
   for(const domain of migrated?['Time','Depth']:['Time']){
    if(domain==='Time'&&e[2]==='rtm')continue;
    const c=layered(options(e,{domain,nx:101,freq:20,engineDensity:'Model'}),x=>[[z(x),2000,R]],2000,1800),a=await run(c),x=50*c.dx,t=j=>domain==='Depth'?j*c.dz/1000:j*c.dt/1000;
    const at=j=>migrated?2*(t(j)*1000-z(x))*cos/2000:t(j)-2*z(x)*cos/2000;
    check(label(e)+' '+deg+'° bed, '+domain,trace(c,a,50,j=>R*f.waveValue(c,at(j))),e[0]==='psf'?.01:e[2]==='rtm'?.11:e.includes('erm')?.08:.04);
   }
  }
 },
 // A small body scatters along t = 2√(z² + x²)/v.
 async point(){
  for(const m of ['kirchhoff','oneway','erm']){const c=config({modelMethod:m,nx:101,freq:20,ns:451},()=>2000,(x,z)=>Math.abs(x-1000)<11&&Math.abs(z-900)<10?3:2),a=await run(c);let worst=0;for(const i of [50,65,80])worst=Math.max(worst,Math.abs(peak(a.subarray(i*c.ns,(i+1)*c.ns))[1]*c.dt-1000*Math.hypot(i*20-1000,905)/1000));check(m+' diffraction time error, ms',worst,6);}
 },
 // The one-way engine against the full acoustic engine under a slow lens.
 async lens(){
  const v=(x,z)=>Math.hypot((x-1000)/500,(z-500)/150)<1?1750:z<1100?2300:2900,o={nx:101,freq:15,ns:401,depth:1500},c=config({...o,modelMethod:'erm'},v),b=await run(c),a=await run(config({...o,modelMethod:'oneway'},v));const cut=q=>Float32Array.from({length:61*110},(_,i)=>q[(20+Math.floor(i/110))*c.ns+190+i%110]);check('one-way against full wave below a lens',misfit(cut(a),cut(b)),.25);
 },
 // Adjoint identity and gradient of the misfit with respect to reflectivity, for a fixed velocity.
 async adjoint(){
  for(const m of ['kirchhoff','oneway']){
   const c=config({modelMethod:m,nx:61,depth:1200,ns:301,freq:20},(x,z)=>(z<400+x*.2?1800:z<900?2400:3000)+(x>600?150:0)),op=f.engineOperator(c);let s=7;const rnd=()=>(s=s*16807%2147483647)/2147483647-.5,dot=(a,b)=>a.reduce((q,v,i)=>q+v*b[i],0);
   const r=Float32Array.from(op.reflectivity,rnd),d0=op.forward(r),d=Float32Array.from(d0,rnd),A=dot(d0,d),B=dot(r,op.adjoint(d));check(m+' dot-product test',Math.abs(A-B)/Math.abs(A),2e-4);
   const observed=op.forward(op.reflectivity),r0=Float32Array.from(op.reflectivity,v=>v*.7),g=op.gradient(r0,observed),dir=Float32Array.from(r0,()=>rnd()*.01),J=k=>op.gradient(Float32Array.from(r0,(v,i)=>v+k*dir[i]),observed).misfit,num=(J(1)-J(-1))/2,an=dot(g.gradient,dir);check(m+' gradient against finite differences',Math.abs(num-an)/Math.abs(num),1e-3);
   if(!g.variable.startsWith('reflectivity'))throw Error('The gradient must name its variable.');
  }
 },
 // Consistency: patches, workers, compiled loops, orders, loaded kernels, 3D and Q.
 async consistency(){
  const wavy=(x,z)=>z<500+80*Math.sin(x/300)?2000:z<1000+x*.1?2500:3100;
  {const c=config({nx:400,domain:'Depth'},wavy),p=f.enginePlan(c),one=p.patches[0],a=await run(c);if(p.patches.length<2){const cut=[0,133,266].map((x,i,l)=>({...one,ix0:x,ix1:l[i+1]??400})),b=new Float32Array(a.length);for(const patch of cut)b.set(f.engineJob('psf',{c,p,patch},()=>{}).data,patch.ix0*c.ns);check('PSF patches against one patch',misfit(b,a),.01);}else{const whole=f.engineJob('psf',{c,p,patch:{...one,ix0:0,ix1:400}},()=>{}).data;check('PSF patches against one patch',misfit(a,whole),.01);}}
  {const o={modelMethod:'oneway',nx:61,freq:15},c=config(o,wavy),a=await run(c),b=await run({...c,engineCompiled:false});check('one-way compiled against JavaScript',misfit(a,b),1e-3);const d=(await f.engineCompute({...c},{workers:3})).data;check('one-way split over workers',misfit(d,a),1e-3);}
  {const o={modelMethod:'erm',nx:61,freq:12,ns:301,depth:1200},a=await run(config(o,wavy));for(const engineOrder of [2,4])check('exploding reflector order '+engineOrder+' against 8',misfit(await run(config({...o,engineOrder},wavy)),a),engineOrder===2?.2:.1);}
  {const o={modelMethod:'psf',domain:'Depth'},b2=await run(config({...o,nx:41},(x,z)=>z<900?2000:2500)),c=config({...o,nx:41,ny:11},(x,z)=>z<900?2000:2500),b3=await run(c);check('PSF 3D against 2D, flat bed',misfit(b3.subarray((5*41+20)*c.ns,(5*41+21)*c.ns),b2.subarray(20*c.ns,21*c.ns)),.02);}
  {const o={modelMethod:'psf',nx:41,freq:30},v=(x,z)=>z<1500?2000:2500,a=await run(config(o,v)),b=await run(config({...o,qFactor:60},v)),ratio=peak(b)[0]/peak(a)[0];if(!(ratio>.1&&ratio<.75))throw Error('Q amplitude ratio '+ratio);console.log('Q = 60 lowers the peak to',ratio.toFixed(2));}
 },
 // Ghosts and a strong bubble train last far longer than the pulse. Every engine must reproduce them.
 async signature(){
  const source={srcGhost:'On',srcDepth:12,srcGhostR:95,srcVelocity:1500,srcAngle:0,srcSea:0,srcRecGhost:'On',srcRecDepth:20,srcRecDeep:0,srcRecR:95,srcReceiver:'Pressure',srcBubble:'On',srcPeriodFrom:'Entered',srcPeriod:130,srcBubbleAmp:40,srcBubbleCount:3,srcBubbleDecay:60,srcBubbleHigh:40,srcFinal:'As recorded',srcScale:'Peak = 1'};
  for(const e of engines)for(const domain of e[0]==='psf'||e[0]==='ermmig'?['Time','Depth']:['Time']){
   if(domain==='Time'&&e[2]==='rtm')continue;
   const migrated=e[0]==='psf'||e[0]==='ermmig',c=layered(options(e,{domain,nx:101,freq:20,ns:401,engineDensity:'Model',...source}),()=>[[900,2000,.09]],2000,1800),a=await run(c),t=j=>domain==='Depth'?(j*c.dz-900)/1000:j*c.dt/1000-.9;
   check(label(e)+' with ghosts and bubble, '+domain,trace(c,a,50,j=>.09*f.waveValue(c,t(j))),e.includes('erm')?.05:.02);
  }
 },
 // Expert settings: finer sampling than Accurate must stay close to it, and coarse limits must still run.
 async overrides(){
  const v=(x,z)=>z<400+x*.2?1800:z<900?2400:3000,fine={engineThreshold:.3,engineLateral:.4,engineVertical:.15,enginePeriod:40,engineRatio:5,engineStations:40,enginePoints:7,engineCourant:50},coarse={engineThreshold:20,engineLateral:2.5,engineVertical:.45,enginePeriod:2,engineRatio:50,engineStations:1000,enginePoints:3,engineCourant:98};
  for(const m of ['psf','kirchhoff','oneway','erm']){const o={modelMethod:m,nx:61,freq:12,ns:301,depth:1200},a=await run(config({...o,engineAccuracy:'Accurate'},v));check(m+', finer than Accurate',misfit(await run(config({...o,...fine},v)),a),.08);
   const b=await run(config({...o,...coarse},v));if(!b.every(Number.isFinite)||peak(b)[0]>3*peak(a)[0])throw Error(m+' is unstable at its coarsest settings');console.log(m,'coarsest settings, difference',misfit(b,a).toFixed(2));}
 },
 async refusals(){
  const bad=async(name,o)=>{let ok=false;try{await run(config(o,()=>2000));}catch{ok=true;}if(!ok)throw Error(name+' was accepted');console.log(name,'refused');};
  await bad('Depth output for an unmigrated section',{modelMethod:'erm',domain:'Depth'});await bad('Aperture of 85°',{modelMethod:'psf',engineAngle:85});await bad('Modelled PSF in time',{modelMethod:'psf',psfKernel:'Modelled'});
 }
};
for(const [name,part] of Object.entries(parts))if(!only||only.split(',').includes(name))await part();
console.log('Forward modelling checks passed');

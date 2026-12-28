// 3D elastic waves on WebGPU: water against the acoustic engine, a solid against the exact solution of Stokes, and layers with a
// free surface against the 2D elastic engine, whose line source equals the sum of 3D records across the line.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=n=>readFile(new URL('../src/'+n,import.meta.url),'utf8'),code=(await Promise.all(['wave-kernel.js','volume-kernel.js','wave-model.js','wave-point.js','wave-elastic.js','wave-volume.js','wave-volume-gpu.js','wave-volume-elastic.js'].map(read))).join('\n');
const names=process.env.ONLY?.split(',')||['water','stokes'],browser=await chromium.launch({args:['--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader','--enable-features=Vulkan']});
const cases={
 async water(){
  // The two engines treat the free surface differently, so that case needs the finer grid.
  const rows=[];for(const free of [true,false]){
   const q0={width:330,length:330,depth:264,dx:22,dy:22,vmin:1500,vmax:1900,freq:8,record:.24,sample:4,accuracy:free?'Accurate':'Fast',free},q=volumePlan({...q0,limits:volumeElasticLimits}),N=q.nx*q.ny*q.nz,vp=new Float32Array(N),rho=new Float32Array(N),m=volumeElasticModel(N);
   for(let i=0;i<q.nx*q.ny;i++)volumeElasticColumn(m,i*q.nz,q.nz,q.hz,z=>z>160?[1800,0,1300]:[1500,0,1000]);for(let i=0;i<N;i++){rho[i]=m.rho[i]/1000;vp[i]=Math.sqrt(m.c33[i]/m.rho[i])}
   const a=volumePlan(q0),o={shot:{x:q.nx>>1,y:q.ny>>1,z:3,type:'explosion'},receivers:[[4,4],[8,12],[q.nx>>1,q.ny>>1]],receiverZ:3},S=await volumeElasticSession(gpu,q,m),e=await S.shot(o),c=await volumeSlab(a,0,{vp,rho,first:0},o);S.close();
   rows.push(['Pressure in water'+(free?', free surface':''),far(e.traces.subarray(0,c.traces.length),c.traces),.02]);
  }return rows;
 },
 async stokes(){
  const [vp,vs,rho]=[2600,1500,2200],q=volumePlan({width:432,length:432,depth:360,dx:14.4,dy:14.4,vmin:vs,vmax:vp,freq:8,record:.3,sample:4,accuracy:'Accurate',free:false,limits:volumeElasticLimits}),N=q.nx*q.ny*q.nz,m=volumeElasticModel(N);
  for(let i=0;i<q.nx*q.ny;i++)volumeElasticColumn(m,i*q.nz,q.nz,q.hz,()=>[vp,vs,rho]);
  const s={x:q.nx>>2,y:q.ny>>2,z:q.nz>>2},spots=[[q.nx>>1,q.ny>>1],[(q.nx>>2)*3,q.ny>>1],[q.nx>>1,q.ny>>2]],rz=q.nz>>1,S=await volumeElasticSession(gpu,q,m),r=await S.shot({shot:{...s,type:'force'},receivers:spots,receiverZ:rz});
  const x=await S.shot({shot:{...s,type:'explosion'},receivers:spots,receiverZ:rz});S.close();
  const ricker=t=>{const y=(Math.PI*q.freq*t)**2;return (1-2*y)*Math.exp(-y)},rows=[],n=spots.length,exact=new Float32Array(3*n*q.ns),radial=new Float32Array(3*n*q.ns);
  spots.forEach(([i,j],c)=>{
   const d=[(i-s.x)*q.hx,(j-s.y)*q.hy,(rz-s.z)*q.hz],R=Math.hypot(...d),g=d.map(v=>v/R);
   const u=(b,t)=>{const k=g[b]*g[2],e=b===2?1:0;let near=0;const a=R/vp,z=R/vs,w=400;for(let l=0;l<w;l++){const y=a+(l+.5)/w*(z-a);near+=y*ricker(t-y)*(z-a)/w}return ((3*k-e)*near/R**3+k*ricker(t-R/vp)/(vp*vp*R)-(k-e)*ricker(t-R/vs)/(vs*vs*R))/(4*Math.PI*rho)};
   // An explosion with pressure pulse p(t) = -d/dt of its moment: radial displacement from the potential.
   for(let k=0;k<q.ns;k++){const t=k*q.sample/1000,h=1e-4;[2,0,1].forEach((b,o)=>{exact[(o*n+c)*q.ns+k]=(u(b,t+h)-u(b,t-h))/(2*h)})}
  });
  ['Vertical','X','Y'].forEach((w,o)=>rows.push([w+' velocity of a force',far(r.traces.subarray((o+1)*n*q.ns,(o+2)*n*q.ns),exact.subarray(o*n*q.ns,(o+1)*n*q.ns)),.03]));
  // An explosion sends out no shear wave, so the motion points away from it.
  let side=0,all=0;spots.forEach(([i,j],c)=>{const d=[(rz-s.z)*q.hz,(i-s.x)*q.hx,(j-s.y)*q.hy],R=Math.hypot(...d);for(let k=0;k<q.ns;k++){const v=[1,2,3].map(o=>x.traces[(o*n+c)*q.ns+k]),a=v.reduce((e,y,b)=>e+y*d[b]/R,0),e=v.reduce((e,y)=>e+y*y,0);side+=Math.max(0,e-a*a);all+=e}});rows.push(['Motion across the ray, explosion',Math.sqrt(side/all),.02]);
  return rows;
 },
 // Sum over receivers across the line, for a model that does not change along it.
 async line(sea,vti){
  const at=vti?z=>z<110?[1800,900,1900,.2,.08,.2]:[2800,1500,2300,.1,.12,.1]:sea?z=>z<102?[1500,0,1000]:z<200?[2000,800,2000]:[2800,1500,2300]:z=>z<110?[1800,900,1900]:[2800,1500,2300],slow=sea?800:900,fast=vti?3150:2850,type=sea?'explosion':'force',freq=sea?6:7,record=sea?.24:.3;
  const q=volumePlan({width:sea?264:384,length:sea?1224:600,depth:264,dx:12,dy:12,vmin:slow,vmax:fast,freq,record,sample:4,accuracy:'Balanced',free:true,seabed:sea?102:0,limits:volumeElasticLimits}),N=q.nx*q.ny*q.nz,m=volumeElasticModel(N);for(let i=0;i<q.nx*q.ny;i++)volumeElasticColumn(m,i*q.nz,q.nz,q.hz,at);
  const xs=(sea?[.4,.6,.8]:[.35,.55,.75]).map(v=>Math.round(v*q.nx)),sz=sea?2:0,rz=sea?Math.floor(102/q.hz)-1:0,receivers=xs.flatMap(i=>Array.from({length:q.ny},(_,j)=>[i,j])),shot={x:Math.round(.15*q.nx),y:q.ny>>1,z:sz,type},S=await volumeElasticSession(gpu,q,m),r=await S.shot({shot,receivers,receiverZ:rz});S.close();
  const w=wavePlan({width:sea?264:384,depth:264,dx:20,vmin:slow,vmax:fast,freq,record,sample:4,side:300,free:true,elastic:true});w.elastic=true;
  // Depths of source and receivers must fall on nodes. Three times finer keeps the seabed between two of them.
  const k=sea?3:Math.max(1,Math.round(q.hz/w.hz));w.hz=q.hz/k;w.nz=(q.nz-1)*k+1;const stable=.85/(fast*1.2863*Math.hypot(1/w.h,1/w.hz));w.every=Math.ceil(.004/stable);w.dt=.004/w.every;w.lead=Math.ceil(1.5/freq/w.dt);w.nt=w.lead+(w.ns-1)*w.every;w.cells=w.nx*w.nz;
  const place=i=>w.pad+i*q.hx/w.h,rock=([a,b,r,eps,delta])=>vti?elasticMaterial(a,b,r,{eps,delta,dip:0}):elasticMaterial(a,b,r),flat=elasticModel(w,(i,z)=>rock(at(z))),two=waveSolveElastic(w,flat,{shot:{x:place(shot.x),z:sz*k,type},receivers:xs.map(i=>({x:place(i),z:rz*k}))});
  const ends=j=>Math.sin(Math.PI/2*Math.min(1,(Math.min(j,q.ny-1-j)+.5)/(q.ny/5)))**2,rows=[],sum=new Float32Array(xs.length*q.ns);
  ['Pressure','Vertical','Along X'].forEach((name,c)=>{if(name==='Pressure'&&!rz)return;sum.fill(0);xs.forEach((_,a)=>{for(let j=0;j<q.ny;j++){const o=(c*receivers.length+a*q.ny+j)*q.ns;for(let t=0;t<q.ns;t++)sum[a*q.ns+t]+=r.traces[o+t]*q.hy*ends(j)}});rows.push([name+(sea?', seabed':', free surface'),far(sum,two.traces.subarray(c*xs.length*q.ns,(c+1)*xs.length*q.ns)),.06])});
  // Point sources from 2D runs give the 3D record on the line itself. Source and receivers lie a cell or two from the surface and
  // the seabed, where both engines depend on the spacing, so these runs use the spacing of the 3D grid.
  {const pp={...w,point:true,h:q.hx,hz:q.hz,nx:2*w.pad+q.nx,nz:q.nz};pp.cells=pp.nx*pp.nz;const place=i=>w.pad+i,k=1,c0=wavePointPlan({elastic:true,vmin:slow,vmax:fast,freq,record}),model=elasticModel(pp,(i,z)=>rock(at(z))),signature=wavePointSource(pp,type==='force'),n=xs.length,ns=q.ns,on=new Float32Array(3*n*ns),mine=new Float32Array(n*ns);
   c0.fades.forEach((fade,i)=>waveSolveElastic({...pp,fade},model,{shot:{x:place(shot.x),z:sz*k,type},receivers:xs.map(i=>({x:place(i),z:rz*k})),signature}).traces.forEach((v,j)=>{on[j]+=c0.weights[i]*v}));
   ['Pressure','Vertical','Along X'].forEach((name,c)=>{if(name==='Pressure'&&!rz)return;xs.forEach((_,a)=>mine.set(r.traces.subarray((c*receivers.length+a*q.ny+shot.y)*ns,(c*receivers.length+a*q.ny+shot.y+1)*ns),a*ns));rows.push([name+', '+c0.fades.length+' runs in 2D',far(on.subarray(c*n*ns,(c+1)*n*ns),mine),sea?.03:.01])});}
  const across=r.traces.subarray(3*receivers.length*q.ns);sum.fill(0);let most=0;xs.forEach((_,a)=>{for(let j=0;j<q.ny;j++)for(let t=0;t<q.ns;t++){const v=across[(a*q.ny+j)*q.ns+t];sum[a*q.ns+t]+=v;most=Math.max(most,Math.abs(v))}});rows.push(['Across the line it cancels',Math.max(...sum.map(Math.abs))/most,.01],['Edges stay at level',r.level,.5]);return rows;
 }};
const go=async name=>{
 const p=await browser.newPage();p.on('pageerror',e=>console.log(e.message));p.on('console',m=>m.type()!=='error'&&console.log(m.text().slice(0,900)));await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}));await p.goto('http://localhost/');
 if(!await p.evaluate(async()=>!!await navigator.gpu?.requestAdapter())){assert(!process.env.REQUIRE_WEBGPU,'WebGPU is required');return null}
 await p.addScriptTag({content:code+"\nconst far=(a,b)=>{let e=0,q=0;a.forEach((x,i)=>{e+=(x-b[i])**2;q+=b[i]*b[i]});return Math.sqrt(e/q)};let gpu;const cases={"+Object.values(cases).map(f=>f.toString()).join(',')+"};const go=async n=>{gpu=await volumeGPUOpen();const t=performance.now(),r=['land','sea','vti'].includes(n)?await cases.line(n==='sea',n==='vti'):await cases[n]();console.log(n+' '+((performance.now()-t)/1000).toFixed(1)+' s');return r}"});
 return p.evaluate(n=>go(n),name);
};
const all=[];for(const n of names)all.push(await go(n));if(all.some(r=>!r))console.log('No WebGPU adapter, elastic GPU test skipped');else{let bad=0;for(const [name,v,limit] of all.flat()){console.log(name.padEnd(36),(100*v).toFixed(2)+' %',v<limit?'':'TOO FAR');if(!(v<limit))bad++}assert(!bad);console.log('3D elastic waves on the GPU passed')}
await browser.close();

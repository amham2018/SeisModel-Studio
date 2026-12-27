// 2D wave engines on WebGPU against the CPU: acoustic, VTI and TTI, elastic with tilt and attenuation, and migration. Uses a software adapter without a GPU.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=n=>readFile(new URL('../src/'+n,import.meta.url),'utf8'),code=(await Promise.all(['wave-kernel.js','wave-model.js','wave-point.js','wave-elastic.js','wave-gpu.js'].map(read))).join('\n');
const browser=await chromium.launch({args:['--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader','--enable-features=Vulkan']}),p=await browser.newPage();p.on('pageerror',e=>console.log(e.message));if(process.env.TIMES)p.on('console',m=>console.log(m.text()));
await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}));await p.goto('http://localhost/');
if(!await p.evaluate(async()=>!!await navigator.gpu?.requestAdapter())){assert(!process.env.REQUIRE_WEBGPU,'WebGPU is required');console.log('No WebGPU adapter, GPU test skipped');await browser.close();process.exit(0)}
await p.addScriptTag({content:code});
const out=await p.evaluate(async()=>{
 const far=(a,b)=>{if(a.length!==b.length)return 9;let e=0,q=0;a.forEach((x,i)=>{e+=(x-b[i])**2;q+=b[i]*b[i]});return Math.sqrt(e/q)},rows=[],base={width:400,depth:300,dx:10,vmin:1500,vmax:2600,freq:10,record:.36,sample:2,side:0};
 const compare=async(name,kind,plan,solve,shots)=>{const t0=performance.now(),r=await waveGPURun(kind,plan,(s,made)=>solve({...s,prepare:true,made}),shots);let worst=0,film=0,count=true;
  shots.forEach((s,i)=>{const a=r.results[i],b=solve(s);worst=Math.max(worst,far(a.traces,b.traces));if(s.frames){count=a.movie.length===b.movie.length&&a.movie.every((m,k)=>m.time===b.movie[k].time);film=far(a.movie.at(-1).data,b.movie.at(-1).data)}if(kind==='elastic')count&&=a.firm===b.firm});rows.push([name,worst,film,count]);console.log(name+' '+Math.round(performance.now()-t0)+' ms')};
 const fill=(q,f)=>{const a=new Float32Array(q.nx*q.nz);for(let i=0;i<q.nx;i++)for(let j=0;j<q.nz;j++)a[i*q.nz+j]=f(i*q.h,j*q.hz);return a},deep=(x,z)=>z>130+x*.1,spread=(q,z)=>[{x:3.3,z},{x:q.nx/3,z},{x:q.nx-5.5,z:z+1}];
 for(const free of [true,false]){
  const q=wavePlan({...base,free}),vp=fill(q,(x,z)=>deep(x,z)?2600:1500),rho=fill(q,(x,z)=>deep(x,z)?2.3:1),mid=q.nx>>1;
  await compare('Acoustic, '+(free?'free surface':'absorbing top'),'acoustic',q,o=>waveSolve(q,vp,rho,o),[{shot:{x:mid,z:3},receivers:spread(q,4),frames:12},{shot:{x:12.4,z:5},receivers:spread(q,2).slice(1)}]);
  // The last sample must not depend on where a batch of steps ends.
  if(free){waveGPULimits.steps=1;await compare('Acoustic, one step at a time','acoustic',q,o=>waveSolve(q,vp,rho,o),[{shot:{x:mid,z:3},receivers:spread(q,4),frames:12}]);waveGPULimits.steps=256}
  for(const tilt of [false,true]){
   const q=wavePlan({...base,vmax:3200,free,aniso:true}),vp=fill(q,(x,z)=>deep(x,z)?2600:1500),rho=fill(q,(x,z)=>deep(x,z)?2.3:1),aniso={eps:fill(q,(x,z)=>deep(x,z)?.2:0),delta:fill(q,(x,z)=>deep(x,z)?.08:0),dip:tilt?fill(q,(x,z)=>deep(x,z)?.4:0):null};
   if(free||tilt)await compare((tilt?'TTI':'VTI')+', '+(free?'free surface':'absorbing top'),'aniso',q,o=>waveSolveAniso(q,vp,rho,{...aniso,...o}),[{shot:{x:q.nx>>1,z:3},receivers:spread(q,4),frames:12},{shot:{x:20.5,z:4},receivers:spread(q,4)}]);
  }
  for(const tilt of [false,true])if(free){
   const q=wavePlan({...base,vmax:3200,free,aniso:true}),vp=fill(q,(x,z)=>deep(x,z)?2600:1500),rho=fill(q,(x,z)=>deep(x,z)?2.3:1),aniso={eps:fill(q,(x,z)=>deep(x,z)?.2:0),delta:fill(q,(x,z)=>deep(x,z)?.08:0),dip:tilt?fill(q,(x,z)=>deep(x,z)?.4:0):null},signature=wavePointSource(q);
   await compare((tilt?'TTI':'VTI')+' point source','aniso',q,({fade,...o})=>waveSolveAniso({...q,fade},vp,rho,{...aniso,...o}),[{shot:{x:q.nx>>1,z:3},receivers:spread(q,4),frames:12,fade:3e-7,signature},{shot:{x:20.5,z:4},receivers:spread(q,4),fade:5e-6,signature}]);
  }
  for(const [name,type,z,tilt,lossy] of [['Elastic point source','explosion',3],['Elastic point source, force on top','force',0],['Elastic TTI point source','explosion',3,true],['Elastic TTI point source, force on top','force',0,true],['Lossy point source','explosion',3,false,true],['Lossy TTI point source, force on top','force',0,true,true]]){
   if(!free&&type==='force')continue;const q={...wavePlan({...base,width:300,depth:220,vmin:800,vmax:tilt?3200:2700,freq:6,record:.36,free,elastic:true,tilt,lossy}),point:true},relaxation=lossy?elasticRelaxation(8):null,wet=type==='explosion'&&free,signature=wavePointSource(q,type==='force'),mid=q.nx>>1;
   const model=elasticModel(q,(i,z)=>{const d=z>90+i*q.h*.1;return wet&&!d?elasticMaterial(1500,0,1000):elasticMaterial(d?2600:1600,d?1400:800,d?2300:1900,{eps:tilt&&d?.15:0,delta:tilt&&d?.06:0,dip:tilt&&d?.35:0,qp:lossy?50:0,qs:lossy?25:0,relaxation})});
   await compare(name+', '+(free?'free surface':'absorbing top'),'elastic',q,o=>waveSolveElastic({...q,fade:o.fade},model,o),[{shot:{x:mid,z,type},receivers:spread(q,1),frames:8,fade:1e-6,signature},{shot:{x:mid/2+.4,z,type},receivers:spread(q,z?0:2),fade:2e-5,signature}]);
  }
  for(const [name,tilt,lossy,type,z] of [['Elastic',false,false,'explosion',3],['Elastic, force on top',false,false,'force',0],['Elastic TTI',true,false,'explosion',4],['Elastic with attenuation',false,true,'force',2],['Elastic TTI with attenuation, force on top',true,true,'force',0]]){
   if(!free&&!tilt&&type==='force')continue;
   const q=wavePlan({...base,width:300,depth:220,vmin:800,vmax:3200,freq:6,record:.36,free,elastic:true,tilt,lossy}),relaxation=lossy?elasticRelaxation(8):null,wet=name==='Elastic'&&free;
   const model=elasticModel(q,(i,z)=>{const d=z>90+i*q.h*.1;return wet&&!d?elasticMaterial(1500,0,1000):elasticMaterial(d?2600:1600,d?1400:800,d?2300:1900,{eps:tilt&&d?.15:0,delta:tilt&&d?.06:0,dip:tilt&&d?.35:0,qp:lossy?60:0,qs:lossy?30:0,relaxation})}),mid=q.nx>>1;
   await compare(name+', '+(free?'free surface':'absorbing top'),'elastic',q,o=>waveSolveElastic(q,model,o),[{shot:{x:mid,z,type},receivers:spread(q,1),frames:8},{shot:{x:mid/2+.4,z,type},receivers:spread(q,z?0:2)}]);
  }
 }
 // Exploding reflectors with a given signature, and traces radiated backwards.
 const q=wavePlan({...base,vmin:750,vmax:1300,freq:8,free:false}),v=fill(q,(x,z)=>deep(x,z)?2600:1500),z=waveReflectors(v,fill(q,(x,z)=>deep(x,z)?2.3:1),q.nx,q.nz),signature=Float32Array.from({length:q.nt},(_,t)=>{const y=(Math.PI*8*(t+.5-q.lead)*q.dt)**2;return (1-2*y)*Math.exp(-y)});
 for(const order of [2,4,8])if(order>2)await compare('Exploding reflectors, order '+order,'acoustic',q,o=>waveSolve(q,z.vp,z.rho,{reflect:z.reflect,signature,order,...o}),[{receivers:spread(q,0)}]);
 const inject=new Float32Array(q.nx*q.ns);for(let i=0;i<q.nx;i++)for(let j=0;j<q.ns;j++)inject[i*q.ns+j]=Math.exp(-(((j-150)/12)**2))*Math.cos(i/5);
 const back={...q,lead:0,nt:(q.ns-1)*q.every},opts={inject,receiverZ:0},a=await waveGPURun('acoustic',back,s=>waveSolve(back,z.vp,z.rho,{...opts,...s,prepare:true}),[{}]),b=waveSolve(back,z.vp,z.rho,opts);rows.push(['Reverse time extrapolation',far(a.results[0].image,b.image),0,true]);
 return rows;
});
for(const [name,v,film,same] of out)console.log(name.padEnd(62),(100*v).toExponential(1)+' %',(100*film).toExponential(1)+' %',same?'':'different');
for(const [name,v,film,same] of out)assert(v<2e-3&&film<2e-3&&same,name);
await browser.close();console.log('2D waves on the GPU passed');

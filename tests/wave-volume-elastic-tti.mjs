// 3D elastic waves in tilted rock on WebGPU: against the upright solver with axes that change places, the same rock turned in the plane,
// and 2D runs that add up to a point source. Uses a software adapter without a GPU.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=n=>readFile(new URL('../src/'+n,import.meta.url),'utf8'),code=(await Promise.all(['wave-kernel.js','volume-kernel.js','wave-model.js','wave-point.js','wave-elastic.js','wave-volume.js','wave-volume-gpu.js','wave-volume-elastic.js'].map(read))).join('\n');
const rock=[2600,1400,2200,.2,.08,.15],lost=[...rock,40,20],box={width:336,length:336,depth:336,dx:16,dy:16,vmin:1400,vmax:3150,freq:8,record:.2,sample:4,accuracy:'Fast',free:false};
const make=(q,at,lean,loss)=>{const m=volumeElasticModel(q.nx*q.ny*q.nz,!!loss,!!lean);for(let i=0;i<q.nx*q.ny;i++)volumeElasticColumn(m,i*q.nz,q.nz,q.hz,at,4,loss,lean);return m};
const cases={
 // No tilt: the new steps must repeat the upright solver. Lying axis: X and Z change places.
 async upright(loss){
  const R=loss?elasticRelaxation(8):null,q=volumePlan({...box,tilt:true,limits:volumeElasticLimits,loss:R}),row=loss?lost:rock,at=()=>row,rows=[],c=q.nx>>1,s={x:c,y:c,z:q.nz>>1},far1=[[c+5,c+3],[c-6,c+2],[c,c+6]],run=async(m,o)=>{const S=await volumeElasticSession(gpu,q,m),r=await S.shot(o);S.close();return r.traces},n=3*q.ns;
  for(const type of ['force','explosion']){const o={shot:{...s,type},receivers:far1,receiverZ:s.z+4},a=await run(make(q,at,null,R),o),b=await run(make(q,at,()=>[0,0],R),o);rows.push(['No tilt, '+type,far(b,a),1e-4])}
  return rows;
 },
 async lying(loss){
  // A wide box, because the axis turns upright in the edges, which sends back a little.
  const R=loss?elasticRelaxation(8):null,q=volumePlan({...box,width:528,length:528,depth:528,tilt:true,limits:volumeElasticLimits,loss:R}),h=q.hx;q.hz=q.hy=h;q.nx=q.ny=q.nz=Math.min(q.nx,q.nz);q.X=q.Y=q.Z=q.nx+2*q.edge;const row=loss?lost:rock,at=()=>row,c=q.nx>>1,s={x:c,y:c,z:c,type:'explosion'},n=q.ns,run=async(m,receivers,z)=>{const S=await volumeElasticSession(gpu,q,m),r=await S.shot({shot:s,receivers,receiverZ:z});S.close();return r.traces};
  const a=await run(make(q,at,null,R),[[c+3,c+2]],c+6),b=await run(make(q,at,()=>[1,0],R),[[c+6,c+2]],c+3),d=await run(make(q,at,()=>[0,1],R),[[c+3,c+6]],c+2),t=(x,k)=>x.subarray(k*n,(k+1)*n);
  // Pressure, Z, X, Y of the upright rock appear as pressure, X, Z, Y, and as pressure, Y, X, Z.
  return [['Axis along X, pressure',far(t(b,0),t(a,0)),.03],['along the axis',far(t(b,2),t(a,1)),.03],['across',far(t(b,1),t(a,2)),.045],['aside',far(t(b,3),t(a,3)),.03],['Axis along Y, along the axis',far(t(d,3),t(a,1)),.03],['across',far(t(d,2),t(a,2)),.03]];
 },
 // The same oblique axis in the X plane, and turned by the angle of a 3-4-5 triangle.
 async turned(loss){
  const R=loss?elasticRelaxation(8):null,q=volumePlan({...box,tilt:true,limits:volumeElasticLimits,loss:R}),row=loss?lost:rock,at=()=>row,c=q.nx>>1,z=q.nz>>1,s={x:c,y:c,z,type:'force'},n=q.ns,tilt=Math.sin(.6),run=async(lean,receivers)=>{const S=await volumeElasticSession(gpu,q,make(q,at,()=>lean,R)),r=await S.shot({shot:s,receivers,receiverZ:z+4});S.close();return r.traces};
  const a=await run([tilt,0],[[c+5,c]]),b=await run([.6*tilt,.8*tilt],[[c+3,c+4]]),d=await run([0,tilt],[[c,c+5]]),t=(x,k)=>x.subarray(k*n,(k+1)*n),mix=(x,u,v)=>t(x,2).map((p,i)=>u*p+v*t(x,3)[i]);
  return [['Tilt along Y, vertical',far(t(d,1),t(a,1)),1e-4],['along',far(t(d,3),t(a,2)),1e-4],['Tilt between, vertical',far(t(b,1),t(a,1)),.03],['along',far(mix(b,.6,.8),t(a,2)),.03]];
 },
 // Layers with a free surface against 2D runs that add up to a point source, with the axis in the plane of the section.
 async layers(loss){
  const R=loss?elasticRelaxation(7):null,qs=loss?[40,20]:[],dip=.4,at=z=>z<110?[1800,900,1900,.2,.08,0,...qs]:[2800,1500,2300,.1,.12,0,...qs],k=R?Math.sqrt(R.factor(40)[0]):1;
  const q=volumePlan({width:384,length:240,depth:264,dx:12,dy:12,vmin:900,vmax:3150*k,freq:7,record:.3,sample:4,accuracy:'Balanced',free:true,tilt:true,limits:volumeElasticLimits,loss:R}),xs=[.35,.55,.75].map(v=>Math.round(v*q.nx)),shot={x:Math.round(.15*q.nx),y:q.ny>>1,z:0,type:'force'},rows=[],n=xs.length,ns=q.ns;
  for(const side of [1,-1]){
   const S=await volumeElasticSession(gpu,q,make(q,at,()=>[-Math.sin(dip*side),0],R)),r=await S.shot({shot,receivers:xs.map(i=>[i,shot.y]),receiverZ:0});S.close();rows.push(['Edges stay at level',r.level,.5]);
   const w=wavePlan({width:384,depth:264,dx:20,vmin:900,vmax:3150*k,freq:7,record:.3,sample:4,side:300,free:true,elastic:true,tilt:true,...(loss?{lossy:true}:{})});Object.assign(w,{elastic:true,tilt:true,lossy:!!loss,point:true,h:q.hx,hz:q.hz,nx:2*w.pad+q.nx,nz:q.nz,relaxation:R});if(R)w.fading=R;
   const stable=.85/(3150*k*1.2863*Math.hypot(1/w.h,1/w.hz));w.every=Math.ceil(.004/stable);w.dt=.004/w.every;w.lead=Math.ceil(1.5/7/w.dt);w.nt=w.lead+(w.ns-1)*w.every;w.cells=w.nx*w.nz;
   const c0=wavePointPlan({elastic:true,vmin:900,vmax:3150*k,freq:7,record:.3}),model=elasticModel(w,(i,z)=>{const [a,b,d,eps,delta]=at(z);return elasticMaterial(a,b,d,{eps,delta,dip:dip*side,...(loss?{qp:40,qs:20,relaxation:R}:{})})}),signature=wavePointSource(w,true),on=new Float32Array(3*n*ns);
   c0.fades.forEach((fade,i)=>waveSolveElastic({...w,fade},model,{shot:{x:w.pad+shot.x,z:0,type:'force'},receivers:xs.map(i=>({x:w.pad+i,z:0})),signature}).traces.forEach((v,j)=>{on[j]+=c0.weights[i]*v}));
   ['Vertical','Along X'].forEach((name,c)=>rows.push([name+(side>0?', dip along X':', dip against X'),far(r.traces.subarray((c+1)*n*ns,(c+2)*n*ns),on.subarray((c+1)*n*ns,(c+2)*n*ns)),.04]));
  }
  return rows;
 },
 // Strong random blocks with random axes below water: the energy must die out.
 async still(loss){
  const R=loss?elasticRelaxation(8):null,q=volumePlan({width:320,length:256,depth:272,dx:16,dy:16,vmin:1300,vmax:4600,freq:9,record:2,sample:4,accuracy:'Fast',free:true,tilt:true,limits:volumeElasticLimits,loss:R}),m=volumeElasticModel(q.nx*q.ny*q.nz,!!loss,true);let seed=7;const any=()=>(seed=seed*16807%2147483647)/2147483647,blocks=Array.from({length:216},()=>{const vp=1900+2300*any(),vs=vp*(.45+.12*any()),a=6.3*any(),t=Math.sin(1.57*any());return {row:[vp,vs,1900+700*any(),.25*any(),.12*any(),.2*any(),...(loss?[25+50*any(),15+25*any()]:[])],axis:[t*Math.cos(a),t*Math.sin(a)]}});
  for(let i=0;i<q.nx;i++)for(let j=0;j<q.ny;j++){const at=z=>blocks[(i>>2)%6*36+(j>>2)%6*6+Math.floor(z/60)%6];volumeElasticColumn(m,(i*q.ny+j)*q.nz,q.nz,q.hz,z=>z<40&&i<5?[1500,0,1000,0,0,0,...(loss?[0,0]:[])]:at(z).row,4,R,z=>z<40&&i<5?null:at(z).axis)}
  const S=await volumeElasticSession(gpu,q,m),r=await S.shot({shot:{x:q.nx>>1,y:q.ny>>1,z:3,type:'explosion'},receivers:[[2,2],[q.nx>>1,q.ny>>1],[q.nx-3,q.ny-3]],receiverZ:3});S.close();
  const n=q.ns,power=(a,b)=>{let e=0;for(let k=0;k<r.traces.length;k++)if(k%n>=a*n&&k%n<b*n)e=Math.max(e,Math.abs(r.traces[k]));return e};console.log(q.nt+' steps, firmness '+r.level);return [['Late against early',power(.9,1)/power(0,.3),.05],['Firmness of the edges',r.level,.5]];
 }};
const jobs=(process.env.ONLY||'upright,lying,turned,layers,still').split(','),loss=process.env.LOSS==='1',browser=await chromium.launch({args:['--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader','--enable-features=Vulkan']});let bad=0;
for(const name of jobs){
 const p=await browser.newPage();p.on('pageerror',e=>console.log(e.message));p.on('console',m=>m.type()!=='error'&&console.log(m.text().slice(0,900)));await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}));await p.goto('http://localhost/');
 if(!await p.evaluate(async()=>!!await navigator.gpu?.requestAdapter())){assert(!process.env.REQUIRE_WEBGPU,'WebGPU is required');console.log('No WebGPU adapter, test skipped');break}
 await p.addScriptTag({content:code+"\nconst far=(a,b)=>{let e=0,q=0;a.forEach((x,i)=>{e+=(x-b[i])**2;q+=b[i]*b[i]});return Math.sqrt(e/q)};let gpu;const rock="+JSON.stringify(rock)+",lost="+JSON.stringify(lost)+",box="+JSON.stringify(box)+",make="+make+";const cases={"+Object.values(cases).map(f=>f.toString()).join(',')+"};"});
 const from=Date.now(),rows=await p.evaluate(async([n,l])=>{gpu=await volumeGPUOpen();return cases[n](l)},[name,loss]);console.log(name+(loss?' with loss':'')+' '+((Date.now()-from)/1000).toFixed(0)+' s');
 for(const [what,v,limit] of rows){console.log(' '+what.padEnd(40),(100*v).toPrecision(3)+' %',v<limit?'':'TOO FAR');if(!(v<limit))bad++}await p.close();
}
await browser.close();assert(!bad);console.log('3D elastic waves in tilted rock passed');

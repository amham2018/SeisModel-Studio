// 3D waves on WebGPU against the CPU engine: shots, movies, zero offset and reverse time migration. Uses a software adapter without a GPU.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=n=>readFile(new URL('../src/'+n,import.meta.url),'utf8'),code=(await Promise.all(['wave-kernel.js','volume-kernel.js','wave-model.js','wave-volume.js','wave-volume-gpu.js'].map(read))).join('\n');
const browser=await chromium.launch({args:['--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader','--enable-features=Vulkan']}),p=await browser.newPage();p.on('pageerror',e=>console.log(e.message));
await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}));await p.goto('http://localhost/');
if(!await p.evaluate(async()=>!!await navigator.gpu?.requestAdapter())){assert(!process.env.REQUIRE_WEBGPU,'WebGPU is required');console.log('No WebGPU adapter, GPU test skipped');await browser.close();process.exit(0)}
await p.addScriptTag({content:code});
const out=await p.evaluate(async()=>{
 const gpu=await volumeGPUOpen(),far=(a,b)=>{let e=0,q=0;a.forEach((x,i)=>{e+=(x-b[i])**2;q+=b[i]*b[i]});return Math.sqrt(e/q)},rows=[];
 for(const free of [true,false]){
  const base={width:600,length:500,depth:450,dx:25,dy:25,vmin:2000,vmax:2600,freq:10,record:.4,sample:4,accuracy:'Fast'},q=volumePlan({...base,free}),N=q.nx*q.ny*q.nz,vp=new Float32Array(N),rho=new Float32Array(N);
  for(let i=0,o=0;i<q.nx;i++)for(let j=0;j<q.ny;j++)for(let k=0;k<q.nz;k++,o++){const deep=k*q.hz>220+i*4;vp[o]=deep?2600:2000;rho[o]=deep?2.3:2}
  const shot={x:q.nx>>1,y:q.ny>>1,z:2},xs=[],ys=[];for(let i=0;i<q.nx;i+=2)xs.push(i);for(let j=0;j<q.ny;j+=2)ys.push(j);const receivers=xs.flatMap(i=>ys.map(j=>[i,j])),film=[],film2=[],slices={x:shot.x,y:shot.y,z:q.nz>>1},o={shot,receivers,receiverZ:2,frames:20,slices};
  const S=await volumeGPUSession(gpu,q,{vp,rho}),t0=performance.now(),a=await S.shot(o,m=>m.frame!==undefined&&film.push(m)),t1=performance.now(),b=await volumeSlab(q,0,{vp,rho,first:0},o,{},m=>m.frame!==undefined&&film2.push(m));
  rows.push([(free?'free surface':'absorbing top')+', shot',far(a.traces,b.traces)]);const f=film.at(-3),g=film2.at(-3);rows.push(['movie',Math.max(...['xz','xy','yz'].map(n=>far(f[n],g[n]))),film.length===film2.length&&f.time===g.time]);
  const again=await S.shot(o);rows.push(['same shot again',far(again.traces,a.traces)]);S.close();console.log(t1-t0);
  const ip=volumePlan({...base,free:false,grid:q}),model={vp,rho:rho.slice().fill(2)},d=receivers.map(([x,y])=>Math.hypot((x-shot.x)*q.hx,(y-shot.y)*q.hy)),io={shot,receivers,receiverZ:2,traces:b.traces,weights:volumeWeights(xs,ys,receivers.keys(),shot,Infinity,q.hx,q.hy),mute:d.map(v=>v/2000+.1),ghosts:free?[.02,.02]:null};
  const I=await volumeGPUSession(gpu,ip,model),u=await I.image(io),v=await volumeImageSlab(ip,0,{...model,first:0},io);I.close();rows.push(['image',far(u.num,v.num)],['light',far(u.den,v.den)]);
  const z=volumePlan({...base,vmin:1000,vmax:1300,free}),n=z.nx*z.ny*z.nz,V=new Float32Array(n),D=new Float32Array(n);for(let i=0;i<n;i++){const deep=i%z.nz*z.hz>200;V[i]=deep?2600:2000;D[i]=deep?2.3:2}
  if(free){const Z=await volumeGPUSession(gpu,z,{vp:V,rho:D},{zero:true}),zo={receivers:[[5,5],[9,12]],receiverZ:2},c=await Z.shot(zo),e=await volumeSlab(z,0,{vp:V,rho:D,first:0},zo);rows.push(['zero offset',far(c.traces,e.traces)]);Z.close()}
 }
 return rows;
});
for(const [name,v,ok=true] of out){console.log(name.padEnd(28),(100*v).toExponential(1)+' %');assert(ok&&v<1e-3,name+' '+v)}
await browser.close();console.log('3D waves on the GPU passed');

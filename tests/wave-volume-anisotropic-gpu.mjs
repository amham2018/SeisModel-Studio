// 3D waves in VTI and TTI rock on WebGPU against the CPU engine: shots, movies, zero offset and images. Uses a software adapter without a GPU.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=n=>readFile(new URL('../src/'+n,import.meta.url),'utf8'),code=(await Promise.all(['wave-kernel.js','volume-kernel.js','wave-model.js','wave-volume.js','wave-volume-gpu.js','wave-volume-gpu-rock.js'].map(read))).join('\n');
const browser=await chromium.launch({args:['--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader','--enable-features=Vulkan']}),p=await browser.newPage();p.on('pageerror',e=>console.log(e.message));
await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}));await p.goto('http://localhost/');
if(!await p.evaluate(async()=>!!await navigator.gpu?.requestAdapter())){assert(!process.env.REQUIRE_WEBGPU,'WebGPU is required');console.log('No WebGPU adapter, GPU test skipped');await browser.close();process.exit(0)}
await p.addScriptTag({content:code});
const cases=[[false,true],[false,false],[true,true],[true,false]],pick=process.argv[2];
for(const one of pick?[cases[pick]]:cases){const t0=performance.now(),out=await p.evaluate(async one=>{
 const gpu=await volumeGPUOpen(),far=(a,b)=>{let e=0,q=0;a.forEach((x,i)=>{e+=(x-b[i])**2;q+=b[i]*b[i]});return Math.sqrt(e/q)},rows=[];
 {const [tilt,free]=one;
  const name=(tilt?'TTI':'VTI')+(free?', free surface':', absorbing top'),base={width:400,length:300,depth:300,dx:25,dy:25,vmin:2000,vmax:3200,freq:10,record:.2,sample:4,accuracy:'Fast',tilt};
  const rock=q=>{const N=q.nx*q.ny*q.nz,m=Object.fromEntries(['vp','rho','eps','delta',...(tilt?['ax','ay']:[])].map(k=>[k,new Float32Array(N)]));for(let i=0,o=0;i<q.nx;i++)for(let j=0;j<q.ny;j++)for(let k=0;k<q.nz;k++,o++){const z=k*q.hz,deep=z>150+i*4,wet=z<60;m.vp[o]=wet?2000:deep?2600:2200;m.rho[o]=deep?2.3:2;m.eps[o]=wet?0:deep?.1:.2;m.delta[o]=wet?0:deep?.05:.08;if(tilt&&!wet){m.ax[o]=deep?.2:.5;m.ay[o]=deep?-.4:.3}}return m};
  const q=volumePlan({...base,free}),m=rock(q),shot={x:q.nx>>1,y:q.ny>>1,z:2},xs=[],ys=[];for(let i=0;i<q.nx;i+=2)xs.push(i);for(let j=0;j<q.ny;j+=2)ys.push(j);const receivers=xs.flatMap(i=>ys.map(j=>[i,j])),film=[],film2=[],slices={x:shot.x,y:shot.y,z:q.nz>>1},o={shot,receivers,receiverZ:2,frames:20,slices};
  const S=await volumeGPUSession(gpu,q,m);await S.shot({...o,shot:{...shot,x:shot.x+5},frames:0});const a=await S.shot(o,m=>m.frame!==undefined&&film.push(m)),b=await volumeSlab(q,0,{...m,first:0},o,{},m=>m.frame!==undefined&&film2.push(m));S.close();
  rows.push([name+', second shot',far(a.traces,b.traces)],['movie',Math.max(...['xz','xy','yz'].map(n=>far(film.at(-3)[n],film2.at(-3)[n])))]);
  if(!free){const d=receivers.map(([x,y])=>Math.hypot((x-shot.x)*q.hx,(y-shot.y)*q.hy)),io={shot,receivers,receiverZ:2,traces:b.traces,weights:volumeWeights(xs,ys,receivers.keys(),shot,Infinity,q.hx,q.hy),mute:d.map(v=>v/2000+.1)},I=await volumeGPUSession(gpu,q,m),u=await I.image(io),v=await volumeImageSlab(q,0,{...m,first:0},io);I.close();rows.push(['image',far(u.num,v.num)])}
  else{const z=volumePlan({...base,vmin:1000,vmax:1600,free}),M=rock(z),Z=await volumeGPUSession(gpu,z,M,{zero:true}),zo={receivers:[[5,5],[9,12]],receiverZ:2},c=await Z.shot(zo),e=await volumeSlab(z,0,{...M,first:0},zo);Z.close();rows.push(['zero offset',far(c.traces,e.traces)])}
 }
 return rows;
},one);
for(const [name,v] of out){console.log(name.padEnd(40),(100*v).toExponential(1)+' %');assert(v<1e-3,name+' '+v)}console.log(Math.round((performance.now()-t0)/1000)+' s')}
await browser.close();console.log('Anisotropic 3D waves on the GPU passed');

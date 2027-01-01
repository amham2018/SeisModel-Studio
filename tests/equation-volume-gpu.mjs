// Volumes of the equation engine on the graphics card against the processor. Uses a software adapter without a card.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=n=>readFile(new URL('../src/'+n,import.meta.url),'utf8'),code=(await Promise.all(['wave-gpu.js','equation-engine.js','equation-volume.js','equation-gpu.js','equation-volume-gpu.js','equation-volume-library.js'].map(read))).join('\n');
const browser=await chromium.launch({args:['--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader','--enable-features=Vulkan']}),p=await browser.newPage();p.on('pageerror',e=>console.log(e.message));
await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}));await p.goto('http://localhost/');
if(!await p.evaluate(async()=>!!await navigator.gpu?.requestAdapter())){assert(!process.env.REQUIRE_WEBGPU,'WebGPU is required');console.log('No WebGPU adapter, GPU test skipped');await browser.close();process.exit(0)}
await p.addScriptTag({content:code});
const rows=await p.evaluate(async only=>{
 const finish=it=>{for(;;){const r=it.next();if(r.done)return r.value}},off=(a,b)=>{let e=0,s=0;if(a.length!==b.length)return 9;for(let i=0;i<a.length;i++){e+=(a[i]-b[i])**2;s+=b[i]**2}return Math.sqrt(e/(s||1))},nx=26,ny=22,nz=24,rows=[];
 const rock=()=>{const v={vp:[],vs:[],rho:[],epsilon:[],delta:[],dip:[]};for(let i=0;i<nx;i++)for(let l=0;l<ny;l++)for(let j=0;j<nz;j++){const d=j>12+i*.1+l*.1;v.vp.push(d?3000:2200);v.vs.push(d?1600:1100);v.rho.push(d?2.4:2.1);v.epsilon.push(d?.2:.1);v.delta.push(d?.08:.05);v.dip.push(d?.3:0)}for(const k in v)v[k]=Float32Array.from(v[k]);return v};
 for(const e of waveVolumeLibrary){if(only&&!only.split(',').includes(e.id))continue;const c=waveVolumeEquation.compile(e.text),g={nx,ny,nz,h:10,pad:8,vmax:3000,hz:20,record:.12,sample:.002,top:e.top,x0:100,y0:0,shot:{x:123,y:107,z:62},receivers:[{x:90,y:60,z:42},{x:180,y:120,z:80}]};
  try{const p=finish(waveVolumeEquation.solve(c,g,rock(),{frames:6,prepare:true})),a=await equationVolumeGPU.run(c,p),b=finish(waveVolumeEquation.solve(c,g,rock(),{frames:6}));rows.push([e.id,off(a.traces,b.traces),Math.max(...a.movie.at(-1).map((m,i)=>off(m,b.movie.at(-1)[i]))),a.movie.length===b.movie.length,a.passes])}catch(x){rows.push([e.id,9,9,x.message.slice(0,300)])}}
 return rows;
},process.env.ONLY||'');await browser.close();
for(const r of rows)if(r[3]!==true||!(r[1]<2e-4)||!(r[2]<2e-4)||process.env.ALL)console.log(r.join(' '));
assert(rows.length>0&&rows.every(r=>r[3]===true&&r[1]<2e-4&&r[2]<2e-4));
console.log('Equation volumes on the graphics card passed: '+rows.length+', largest difference '+Math.max(...rows.map(r=>r[1])).toExponential(1));

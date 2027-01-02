/* 3D elastic waves of the Windows program: every rock against the engine of the graphics card, and a solid against the exact solution of Stokes. Arg: names of cases. */
import assert from 'node:assert/strict';
import {execFileSync,spawn,spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright';
if(spawnSync('go',['version']).status!==0||spawnSync('gcc',['--version']).status!==0){console.log('Native engine: no Go or C compiler here, skipped');process.exit(0)}
const dir=mkdtempSync(join(tmpdir(),'native-')),exe=join(dir,'serve'),servers=[];execFileSync('go',['build','-o',exe,'./engine/serve'],{cwd:new URL('../desktop/',import.meta.url).pathname,stdio:'inherit'});
const serve=kind=>new Promise(ok=>{const s=spawn(exe,{env:{...process.env,ENGINE_KIND:String(kind)}});servers.push(s);s.stdout.once('data',d=>ok('http://127.0.0.1:'+String(d).trim()+'/host/native/'))});
const code=['wave-kernel.js','volume-kernel.js','wave-model.js','wave-elastic.js','wave-volume.js','wave-volume-gpu.js','wave-volume-elastic.js','wave-volume-native.js'].map(n=>readFileSync(new URL('../src/'+n,import.meta.url),'utf8')).join('\n');
const cases={plain:{},force:{type:'force'},free:{free:true},push:{free:true,type:'force'},vti:{vti:true,free:true},lossy:{lossy:true},'lossy free':{lossy:true,free:true,type:'force',vti:true},tti:{tilt:true,vti:true},'tti free':{tilt:true,vti:true,free:true},'tti push':{tilt:true,vti:true,free:true,type:'force'},'tti lossy':{tilt:true,vti:true,lossy:true,free:true}};
const names=process.argv.length>2?process.argv.slice(2):['plain','lossy free','tti lossy','stokes'],browser=await chromium.launch({args:['--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader','--enable-features=Vulkan','--disable-web-security']});
const compare=async([o,bases])=>{
 const freq=10,loss=o.lossy?elasticRelaxation(freq):null,p=volumePlan({width:o.tilt?200:280,length:o.tilt?180:240,depth:o.tilt?180:240,dx:20,dy:20,vmin:1000,vmax:3700,freq,record:o.tilt?.16:.2,sample:4,accuracy:'Fast',free:!!o.free,tilt:!!o.tilt,loss,limits:volumeElasticLimits}),n=p.nx*p.ny*p.nz,m=volumeElasticModel(n,!!o.lossy,!!o.tilt);
 for(let i=0;i<p.nx;i++)for(let j=0;j<p.ny;j++)volumeElasticColumn(m,(i*p.ny+j)*p.nz,p.nz,p.hz,z=>{const l=z<(o.type==='force'||o.land?-1:70)?0:z<160+i*p.hx/8?1:2,r=[[1500,0,1000],[2200,1000,2100],[3000,1700,2400]][l];return o.vti||o.lossy?[...r,...(l&&o.vti?[.15,.08,.1]:[0,0,0]),...(o.lossy?l?[40,25]:[0,0]:[])]:r},4,loss,o.tilt?z=>z<70&&o.type!=='force'?null:[.45,-.3]:null);
 const s={x:p.nx>>1,y:p.ny>>1,z:o.type==='force'&&o.free?0:3,type:o.type||'explosion'},receivers=[];for(let i=0;i<p.nx;i+=3)for(let j=0;j<p.ny;j+=2)receivers.push([i,j]);const want={shot:s,receivers,receiverZ:1,frames:5,slices:{x:s.x,y:s.y,z:6}},films=[[],[]],rows=[],gpu=await volumeGPUOpen();
 let t=performance.now();const G=await volumeElasticSession(gpu,p,m),a=await G.shot(want,q=>{if(q.frame!==undefined)films[0].push(q)});G.close();const slow=performance.now()-t,part=(a.traces.length/4),one=(x,c)=>x.subarray(c*part,(c+1)*part);
 for(const base of bases){films[1]=[];studioNative.base=base;const kind=(await studioNative.look()).kind,S=await studioNative.session(p,m);t=performance.now();const b=await S.shot(want,q=>{if(q.frame!==undefined)films[1].push(q)}),fast=performance.now()-t;S.close();
  rows.push([kind,[0,1,2,3].map(c=>far(one(b.traces,c),one(a.traces,c))),Math.max(...films[0].slice(1).map((q,i)=>Math.max(far(films[1][i+1].xz,q.xz),far(films[1][i+1].xy,q.xy),far(films[1][i+1].yz,q.yz)))),Math.round(slow),Math.round(fast),S.way])}
 return rows;
};
const stokes=async bases=>{
 const [vp,vs,rho]=[2600,1500,2200],q=volumePlan({width:432,length:432,depth:360,dx:14.4,dy:14.4,vmin:vs,vmax:vp,freq:8,record:.3,sample:4,accuracy:'Accurate',free:false,limits:volumeElasticLimits}),N=q.nx*q.ny*q.nz,m=volumeElasticModel(N);for(let i=0;i<q.nx*q.ny;i++)volumeElasticColumn(m,i*q.nz,q.nz,q.hz,()=>[vp,vs,rho]);
 const s={x:q.nx>>2,y:q.ny>>2,z:q.nz>>2},spots=[[q.nx>>1,q.ny>>1],[(q.nx>>2)*3,q.ny>>1],[q.nx>>1,q.ny>>2]],rz=q.nz>>1;studioNative.base=bases[0];const S=await studioNative.session(q,m),r=await S.shot({shot:{...s,type:'force'},receivers:spots,receiverZ:rz});S.close();
 const ricker=t=>{const y=(Math.PI*q.freq*t)**2;return (1-2*y)*Math.exp(-y)},n=spots.length,exact=new Float32Array(3*n*q.ns);
 spots.forEach(([i,j],c)=>{const d=[(i-s.x)*q.hx,(j-s.y)*q.hy,(rz-s.z)*q.hz],R=Math.hypot(...d),g=d.map(v=>v/R),u=(b,t)=>{const k=g[b]*g[2],e=b===2?1:0;let near=0;const a=R/vp,z=R/vs,w=400;for(let l=0;l<w;l++){const y=a+(l+.5)/w*(z-a);near+=y*ricker(t-y)*(z-a)/w}return ((3*k-e)*near/R**3+k*ricker(t-R/vp)/(vp*vp*R)-(k-e)*ricker(t-R/vs)/(vs*vs*R))/(4*Math.PI*rho)};
  for(let k=0;k<q.ns;k++){const t=k*q.sample/1000,h=1e-4;[2,0,1].forEach((b,o)=>{exact[(o*n+c)*q.ns+k]=(u(b,t+h)-u(b,t-h))/(2*h)})}});
 return [0,1,2].map(o=>far(r.traces.subarray((o+1)*n*q.ns,(o+2)*n*q.ns),exact.subarray(o*n*q.ns,(o+1)*n*q.ns)));
};
try{
 const bases=await Promise.all([2,1,0].map(serve)),page=await browser.newPage();page.on('pageerror',e=>console.log(e.message));await page.route('http://localhost/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}));await page.goto('http://localhost/');
 if(!await page.evaluate(async()=>!!await navigator.gpu?.requestAdapter())){console.log('No WebGPU adapter, skipped');process.exitCode=0}else{
 await page.addScriptTag({content:code+'\nconst far=(a,b)=>{let e=0,q=0;a.forEach((x,i)=>{e+=(x-b[i])**2;q+=b[i]*b[i]});return q?Math.sqrt(e/q):e?Infinity:0},compare='+compare+',stokes='+stokes});let turn=0;
 for(const name of names){
  if(name==='stokes'){const e=await page.evaluate(b=>stokes(b),bases);console.log('Exact solution, vertical, X and Y',e.map(v=>(100*v).toFixed(2)+' %').join(', '));assert(e.every(v=>v<.03));continue}
  for(const [kind,e,f,slow,fast,way] of await page.evaluate(a=>compare(a),[cases[name],turn++?[bases[turn%3]]:bases])){console.log(name.padEnd(11),kind.padEnd(8),'pressure, vertical, X, Y',e.map(v=>v.toExponential(1)).join(' '),'pictures',f.toExponential(1),slow+' ms, native '+fast+' ms, '+way);if(!process.env.LOOK)assert(e.every(v=>v<2e-3)&&f<2e-3,name)}
 }console.log('Native elastic waves passed')}
}finally{await browser.close();servers.forEach(s=>s.kill());rmSync(dir,{recursive:true,force:true})}

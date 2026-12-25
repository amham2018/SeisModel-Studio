// Analytic checks for wave propagation, absorption, dispersion and multiples.
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const read=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8');
const {acoustic50,ricker50}=new Function(read('acoustic-reference.js')+';return {acoustic50,ricker50}')();
const v=2000;

// 2D Green's function convolved with the source, 7.5 dominant wavelengths away.
{
 const f=25,h=8,D=600,dt=.0005,T=.45,nt=T/dt,pad=Math.ceil(v*T/2/h)+3,nx=2*pad+D/h+1,nz=2*pad+1;
 const a=acoustic50({nx,nz,nt,dt,dx:h,dz:h},new Float64Array(nx*nz).fill(v),[{x:pad,z:pad,samples:ricker50(nt,dt,f)}],[{x:pad+D/h,z:pad}]).traces[0];
 const g=Float64Array.from(a,(_,i)=>{
  const t=(i+1)*dt;if(t*v<=D)return 0;
  const U=Math.acosh(t*v/D);let s=0;
  for(let j=0;j<200;j++){const y=(Math.PI*f*(t-D/v*Math.cosh((j+.5)*U/200)-1.5/f))**2;s+=(1-2*y)*Math.exp(-y)*U/200;}
  return s*h*h/(2*Math.PI*v*v);
 });
 let e=0,p=0;a.forEach((x,i)=>{e+=(x-g[i])**2;p+=g[i]**2;});
 const error=Math.sqrt(e/p);console.log('Green function error at 10 points per wavelength',(100*error).toFixed(2)+'%');
 assert(error<.05,'Acoustic dispersion '+error);
}
// The sponge must suppress edge reflections, compared with a larger model.
for(const f of [10,15,25]){
 const h=f===25?5:10,dt=h/5000,nt=400,run=(q,w)=>acoustic50({nx:2*q+1,nz:2*q+1,nt,dt,dx:h,dz:h,sponge:w},new Float64Array((2*q+1)**2).fill(v),[{x:q,z:q,samples:ricker50(nt,dt,f)}],[{x:q+5,z:q}]).traces[0];
 const a=run(170,0),b=run(60,40);let d=0,p=0;a.forEach((x,i)=>{d=Math.max(d,Math.abs(x-b[i]));p=Math.max(p,Math.abs(x));});
 console.log('Sponge residual at '+f+' Hz',(100*d/p).toFixed(2)+'%');assert(d/p<.05,'Sponge reflection '+d/p);
}
// Constant-Q spectrum: ratio slope gives t/Q, phase gives logarithmic dispersion.
const w=new Function(read('wavelets.js')+';return {waveValue,qBank,qSampler}')();
const spectrum=(fn,f,half,dt)=>{let re=0,im=0;for(let t=-half;t<=half;t+=dt){const x=fn(t),p=2*Math.PI*f*t;re+=x*Math.cos(p)*dt;im-=x*Math.sin(p)*dt;}return [Math.hypot(re,im),Math.atan2(im,re)];};
for(const [s,band,f0] of [[.01,1,25],[.02,1,25],[.02,.7,30]]){
 const c={wave:'Ricker',freq:25},q=w.qSampler(w.qBank(c),s,band,f0),half=1.5;
 for(const f of [10,20,35,50]){
  const [a0,p0]=spectrum(t=>w.waveValue(c,t*band),f,half,.001),[a1,p1]=spectrum(t=>q.value(t*band),f,half,.001);
  assert(Math.abs(Math.log(a0/a1)-Math.PI*f*s)<.02,'Q loss at '+f+' Hz '+Math.log(a0/a1));
  const expected=2*f*s*Math.log(f/f0),d=p1-p0-expected;
  assert(Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))<.02,'Q dispersion at '+f+' Hz');
 }
}
for(const c of [{wave:'Ormsby',freq:25,f1:5,f2:10,f3:40,f4:60},{wave:'Klauder',freq:25,sweepLow:8,sweepHigh:60,sweepDuration:1},{wave:'Gaussian derivative',freq:25}]){
 const q=w.qSampler(w.qBank(c),1e-7,1,25);
 for(const t of [-.03,-.01,0,.004,.02])assert(Math.abs(q.value(t)-w.waveValue(c,t))<.005,c.wave+' Q limit at '+t);
}
// Internal multiple: t = 2t2 - t1, amplitude -r2^2 r1.
const elastic=new Function('earthColumn','migratedRays',read('elastic-engine.js')+';return modeledArrivals')(()=>({water:0,bounds:[500,1000]}),()=>null);
const im=elastic({layers:[[500,2500,2],[1000,3000,2]],internalMultiples:100},0,0,[[.5,.2,500,2000],[.9,.1,1000,2500]]).find(e=>e.kind==='internal proxy');
assert(Math.abs(im.t-1.3)<1e-12&&Math.abs(im.a+.1*.1*.2)<1e-15,'Internal multiple '+im.a);
// The command-line engine must not silently substitute another method.
const dir=mkdtempSync(join(tmpdir(),'seismodel-'));
try{
 const c=JSON.parse(readFileSync(new URL('../native-example.json',import.meta.url),'utf8')),config=join(dir,'c.json'),out=join(dir,'o.sgy'),cli=fileURLToPath(new URL('../native-engine.mjs',import.meta.url));
 const run=change=>{writeFileSync(config,JSON.stringify({...c,...change}));return spawnSync(process.execPath,[cli,config,out,'2'],{encoding:'utf8',timeout:60000});};
 const bad=run({modelMethod:'eikonal'});assert.equal(bad.status,1);assert.match(bad.stderr,/unsupported/);
 const good=run({modelMethod:'convolution',qFactor:80,ghost:20,internalMultiples:50});assert.equal(good.status,0,good.stderr);
}finally{rmSync(dir,{recursive:true,force:true});}
console.log('Propagation, sponge, Q, internal multiple and command-line checks passed');

// Analytic checks for wave-equation modelling on layered and point models.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const w=new Function(readFileSync(new URL('../src/wave-kernel.js',import.meta.url),'utf8')+readFileSync(new URL('../src/wave-model.js',import.meta.url),'utf8')+';return {wavePlan,waveSolve,waveReflectors,waveSegy}')();
const base={width:1600,depth:1200,dx:8,vmin:2000,vmax:2000,freq:20,record:1,sample:2,side:0};
const model=(p,fn)=>{const vp=new Float32Array(p.nx*p.nz),rho=new Float32Array(p.nx*p.nz);for(let i=0;i<p.nx;i++)for(let j=0;j<p.nz;j++){const [v,r]=fn(i*p.h,j*p.h);vp[i*p.nz+j]=v;rho[i*p.nz+j]=r;}return [vp,rho];};
const ricker=t=>{const y=(Math.PI*20*t)**2;return (1-2*y)*Math.exp(-y);};
const green=(R,v,t)=>{const T=t+.1;if(T*v<=R)return 0;const U=Math.acosh(T*v/R),n=600;let s=0;for(let j=0;j<n;j++)s+=ricker(t-R/v*Math.cosh((j+.5)*U/n));return s*U/n/(2*Math.PI);};
const misfit=(a,fn,p,lo=0,hi=p.ns)=>{let e=0,q=0;for(let j=lo;j<hi;j++){const g=fn(j*p.sample/1000);e+=(a[j]-g)**2;q+=g*g;}return Math.sqrt(e/q);};
const trace=(r,p,i)=>r.traces.subarray(i*p.ns,(i+1)*p.ns);

// Uniform medium: absolute amplitude and timing, including absorbing edges.
{
 const p=w.wavePlan({...base,free:false}),[vp,rho]=model(p,()=>[2000,2]),sx=Math.round(400/p.h),z=Math.round(40/p.h);
 const r=w.waveSolve(p,vp,rho,{shot:{x:sx,z},receiverZ:z}),i=Math.round(1200/p.h),R=(i-sx)*p.h;
 const e=misfit(trace(r,p,i),t=>green(R,2000,t),p);
 console.log('Direct wave misfit',(100*e).toFixed(2)+'%','at',p.points.toFixed(1),'points per shortest wavelength');assert(e<.03,'direct '+e);
}
// Free surface: the image source has opposite sign.
{
 const p=w.wavePlan({...base,free:true}),[vp,rho]=model(p,()=>[2000,2]),sx=Math.round(400/p.h),a=Math.round(120/p.h),b=Math.round(200/p.h);
 const r=w.waveSolve(p,vp,rho,{shot:{x:sx,z:a},receiverZ:b}),i=Math.round(800/p.h),x=(i-sx)*p.h,d=Math.hypot(x,(b-a)*p.h),m=Math.hypot(x,(b+a)*p.h);
 const e=misfit(trace(r,p,i),t=>green(d,2000,t)-green(m,2000,t),p);
 console.log('Free surface ghost misfit',(100*e).toFixed(2)+'%');assert(e<.03,'free surface '+e);
}
// Density-only contrast at vertical incidence: reflection from (Z2-Z1)/(Z2+Z1).
{
 const p=w.wavePlan({...base,width:2400,free:false}),J=Math.round(500/p.h),z=(J-.5)*p.h;
 const s={x:p.nx>>1,z:Math.round(40/p.h)},go=r2=>w.waveSolve(p,...model(p,(x,y)=>[2000,y>=J*p.h-1e-6?r2:2]),{shot:s,receiverZ:s.z});
 const a=trace(go(3),p,s.x),b=trace(go(2),p,s.x),diff=a.map((v,j)=>v-b[j]),R=2*(z-s.z*p.h);
 const e=misfit(diff,t=>.2*green(R,2000,t),p);
 console.log('Density reflection misfit',(100*e).toFixed(2)+'%');assert(e<.06,'density '+e);
}
// Exploding reflectors: flat amplitude and time, and a point diffraction hyperbola.
{
 const p=w.wavePlan({...base,vmin:1000,vmax:1000,width:2400,free:false}),J=Math.round(600/p.h),[vp,rho]=model(p,(x,y)=>[2000,y>=J*p.h-1e-6?3:2]),q=w.waveReflectors(vp,rho,p.nx,p.nz);
 const r=w.waveSolve(p,q.vp,q.rho,{reflect:q.reflect,receiverZ:0}),e=misfit(trace(r,p,p.nx>>1),t=>.2*ricker(t-2*J*p.h/2000),p);
 console.log('Zero-offset reflector misfit',(100*e).toFixed(2)+'%');assert(e<.03,'reflector '+e);
 q.reflect.fill(0);const c=p.nx>>1;q.reflect[c*p.nz+J]=1;
 const d=w.waveSolve(p,q.vp,q.rho,{reflect:q.reflect,receiverZ:0});
 const pick=i=>{const a=trace(d,p,i);let k=0;a.forEach((v,j)=>{if(v>a[k])k=j;});return k*p.sample/1000;};
 for(const x of [300,600]){const n=Math.round(x/p.h),want=2*(Math.hypot(n*p.h,J*p.h)-J*p.h)/2000;assert(Math.abs(pick(c+n)-pick(c)-want)<.004,'hyperbola at '+x);}
}
// Compiled and JavaScript loops must agree on a layered model with density and velocity contrasts.
{
 const p=w.wavePlan({...base,width:640,depth:640,record:.5,vmax:3500}),[vp,rho]=model(p,(x,y)=>y>300+x/8?[3500,2.6]:[2000,2]);
 const run=compiled=>w.waveSolve(p,vp,rho,{shot:{x:20,z:2},receiverZ:2,compiled}),a=run(true),b=run(false);
 assert(a.compiled&&!b.compiled,'WebAssembly unavailable');
 let e=0,q=0;a.traces.forEach((v,i)=>{e+=(v-b.traces[i])**2;q+=b.traces[i]**2;});
 console.log('Compiled/JavaScript difference',Math.sqrt(e/q).toExponential(1));assert(Math.sqrt(e/q)<1e-3);
}
assert.throws(()=>w.wavePlan({...base,freq:120}),/Output interval/);
assert.throws(()=>w.wavePlan({...base,width:1e6}),/too large|exceeds/);
{
 const p=w.wavePlan({...base,vmax:5000}),bin=8;assert(Math.abs(bin/p.h-Math.round(bin/p.h))<1e-9||Math.abs(p.h/bin-Math.round(p.h/bin))<1e-9);
 assert.throws(()=>w.waveSolve(p,new Float32Array(3),new Float32Array(3),{shot:{x:0,z:1},receiverZ:1}),/match/);
}
mkdirSync('test-output',{recursive:true});
const data=Float32Array.from({length:50},(_,i)=>Math.sin(i));
writeFileSync('test-output/shot.sgy',new Uint8Array(w.waveSegy([1,2].map(k=>({data,ffid:7,channel:k,offset:-25*k,sx:500000,sy:3000000,gx:500000+25*k,gy:3000000,sourceDepth:6,receiverDepth:9.5,cdp:2000+k,il:1000})),50,2,['SHOT GATHER TEST'])));
console.log('Wave-equation modelling checks passed');

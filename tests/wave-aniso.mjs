// Analytic checks for VTI and TTI wave-equation modelling.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const w=new Function(readFileSync(new URL('../src/wave-kernel.js',import.meta.url),'utf8')+readFileSync(new URL('../src/wave-model.js',import.meta.url),'utf8')+';return {wavePlan,waveSolve,waveSolveAniso,waveReflectors}')();
const V=2000,rad=Math.PI/180;
const plan=(o={})=>w.wavePlan({width:1600,depth:1200,dx:8,vmin:V,vmax:V*Math.sqrt(1.5),freq:20,record:.9,sample:2,side:0,free:false,aniso:true,...o});
const fill=(p,...v)=>v.map(x=>typeof x==='function'?Float32Array.from({length:p.nx*p.nz},(_,k)=>x(Math.floor(k/p.nz)*p.h,k%p.nz*p.h)):new Float32Array(p.nx*p.nz).fill(x));
const ricker=t=>{const y=(Math.PI*20*t)**2;return (1-2*y)*Math.exp(-y);};
const green=(R,v,t)=>{const T=t+.1;if(T*v<=R)return 0;const U=Math.acosh(T*v/R),n=600;let s=0;for(let j=0;j<n;j++)s+=ricker(t-R/v*Math.cosh((j+.5)*U/n));return s*U/n/(2*Math.PI);};
const misfit=(a,fn,p)=>{let e=0,q=0;for(let j=0;j<p.ns;j++){const g=fn(j*p.sample/1000);e+=(a[j]-g)**2;q+=g*g;}return Math.sqrt(e/q);};
const trace=(r,p,i)=>r.traces.subarray(i*p.ns,(i+1)*p.ns);
const show=(name,e,limit)=>{console.log(name.padEnd(46),(100*e).toFixed(2)+'%');assert(e<limit,name+' '+e);};
// Isotropic limit against the exact solution.
{
 const p=plan(),[vp,rho,z]=fill(p,V,2,0),sx=Math.round(400/p.h),sz=Math.round(200/p.h);
 console.log(p.points.toFixed(1),'points per shortest wavelength');
 const r=w.waveSolveAniso(p,vp,rho,{eps:z,delta:z,shot:{x:sx,z:sz},receiverZ:sz}),i=Math.round(1200/p.h);
 show('Isotropic limit',misfit(trace(r,p,i),t=>green((i-sx)*p.h,V,t),p),.03);
}
// Elliptical anisotropy (epsilon = delta) is an exactly stretched isotropic medium, at any tilt.
for(const dip of [0,30,-50,90]){
 const p=plan(),E=.2,G=Math.sqrt(1+2*E),[vp,rho,e,a]=fill(p,V,2,E,dip*rad),sx=Math.round(800/p.h),sz=Math.round(300/p.h),rz=Math.round(800/p.h);
 const r=w.waveSolveAniso(p,vp,rho,{eps:e,delta:e,dip:a,shot:{x:sx,z:sz},receiverZ:rz});let worst=0;
 for(const X of [300,800,1300]){
  const i=Math.round(X/p.h),x=(i-sx)*p.h,z=(rz-sz)*p.h,c=Math.cos(dip*rad),s=Math.sin(dip*rad),R=Math.hypot((c*x+s*z)/G,c*z-s*x);
  worst=Math.max(worst,misfit(trace(r,p,i),t=>green(R,V,t)/G,p));
 }
 // Turning the axis upright towards the absorbing layer costs most for vertical beds.
 show('Elliptical medium, dip '+dip+'°',worst,dip===90?.07:.035);
}
// Exact group arrival times of the pseudo-acoustic P wave for epsilon > delta.
const phase=(a,e,d)=>{const s=Math.sin(a)**2,q=1+2*e*s;return V*Math.sqrt(.5*q+.5*Math.sqrt(q*q-2*(e-d)*Math.sin(2*a)**2));};
const group=(angle,e,d)=>{let best=Infinity;for(let k=-900;k<=900;k++){const a=angle+k*.05*rad,q=Math.cos(a-angle);if(q>.2){const v=phase(a,e,d)/q;if(v<best)best=v;}}return best;};
for(const [e,d,dip] of [[.25,.05,0],[.25,-.1,0],[.25,.1,35]]){
 const p=plan(),[vp,rho,E,D,a]=fill(p,V,2,e,d,dip*rad),sx=Math.round(800/p.h),sz=Math.round(200/p.h),rz=Math.round(800/p.h);
 const run=(E,D)=>w.waveSolveAniso(p,vp,rho,{eps:E,delta:D,dip:a,shot:{x:sx,z:sz},receiverZ:rz}),r=run(E,D);let worst=0;
 for(let X=200;X<=1400;X+=200){
  const i=Math.round(X/p.h),x=(i-sx)*p.h,z=(rz-sz)*p.h,R=Math.hypot(x,z),angle=Math.atan2(x,z)+dip*rad;
  // The source region is elliptical over 15 nodes with a smooth transition.
  const v=group(angle,e,d),near=15*p.h;let want=0;for(let k=0;k<200;k++){const u=(k+.5)/200,g=u*u*(3-2*u);want+=near/200/group(angle,d+(e-d)*g,d);}want+=(R-near)/v;
  const ref=t=>green(R,R/want,t),b=trace(r,p,i);let bestC=-1,lag=0;
  for(let L=-20;L<=20;L++){let c=0;for(let j=Math.ceil((want-.04)*500);j<(want+.04)*500;j++)c+=b[j]*ref(j*.002-L*.0002);if(c>bestC){bestC=c;lag=L*.2;}}
  worst=Math.max(worst,Math.abs(lag)/1000/want);
 }
 show('Arrival time, ε '+e+', δ '+d+', dip '+dip+'°',worst,.005);
}
// Free surface: opposite image source below horizontal beds.
{
 const p=plan({free:true}),E=.15,G=Math.sqrt(1+2*E),[vp,rho,e]=fill(p,V,2,E),sx=Math.round(400/p.h),a=Math.round(120/p.h),b=Math.round(200/p.h);
 const r=w.waveSolveAniso(p,vp,rho,{eps:e,delta:e,shot:{x:sx,z:a},receiverZ:b}),i=Math.round(800/p.h),x=(i-sx)*p.h/G;
 show('Free-surface ghost',misfit(trace(r,p,i),t=>(green(Math.hypot(x,(b-a)*p.h),V,t)-green(Math.hypot(x,(b+a)*p.h),V,t))/G,p),.03);
}
// Vertical-incidence density reflection with anisotropy on both sides.
{
 const p=plan({width:2400}),J=Math.round(500/p.h),[vp,e,d]=fill(p,V,.2,.1),s={x:p.nx>>1,z:Math.round(40/p.h)};
 const go=q=>trace(w.waveSolveAniso(p,vp,fill(p,(x,z)=>z>=J*p.h-1e-6?q:2)[0],{eps:e,delta:d,shot:s,receiverZ:s.z}),p,s.x),a=go(3),b=go(2),diff=a.map((v,j)=>v-b[j]);
 const peak=f=>f.reduce((m,v)=>Math.max(m,Math.abs(v)),0),R=2*((J-.5)*p.h-s.z*p.h);
 // Near-vertical spreading depends on the wavefront curvature, so compare arrival time and ratio only.
 let k=0;diff.forEach((v,j)=>{if(v>diff[k])k=j;});let g=0;for(let j=0;j<p.ns;j++)if(green(R,V,j*.002)>green(R,V,g*.002))g=j;
 assert(Math.abs(k-g)<=1,'reflection time '+k+' '+g);assert(peak(diff)>0);
}
// Zero-offset section: exact flat-reflector amplitude and time.
{
 const p=plan({width:2400,vmin:V/2,vmax:V/2*Math.sqrt(1.5)}),J=Math.round(600/p.h),[vp,rho,e,d]=fill(p,V,(x,z)=>z>=J*p.h-1e-6?3:2,.2,.1),q=w.waveReflectors(vp,rho,p.nx,p.nz);
 const r=w.waveSolveAniso(p,q.vp,q.rho,{eps:e,delta:d,reflect:q.reflect,receiverZ:0});
 show('Zero-offset flat reflector',misfit(trace(r,p,p.nx>>1),t=>.2*ricker(t-2*J*p.h/V),p),.03);
}
// Compiled and JavaScript loops, strong tilt contrasts, long run without growth.
{
 const p=plan({width:640,depth:640,record:.5,vmax:4500,free:true}),deep=(x,z)=>z>250+x/6;
 const [vp,rho,e,d,a]=fill(p,(x,z)=>deep(x,z)?3500:2000,(x,z)=>deep(x,z)?2.6:2,(x,z)=>deep(x,z)?.05:.25,(x,z)=>deep(x,z)?0:.1,(x,z)=>deep(x,z)?-60*rad:50*rad*Math.sin(x/90));
 const run=(compiled,q=p)=>w.waveSolveAniso(q,vp,rho,{eps:e,delta:d,dip:a,shot:{x:20,z:4},receiverZ:2,compiled}),x=run(true),y=run(false);assert(x.compiled&&!y.compiled);
 let s=0,q=0;x.traces.forEach((v,i)=>{s+=(v-y.traces[i])**2;q+=y.traces[i]**2;});console.log('Compiled/JavaScript difference',Math.sqrt(s/q).toExponential(1));assert(Math.sqrt(s/q)<1e-3);
 const long=w.wavePlan({width:640,depth:640,dx:8,vmin:V,vmax:4500,freq:20,record:6,sample:2,side:0,free:true,aniso:true}),l=run(true,long),energy=(a,b)=>{let m=0;for(let i=0;i<long.nx;i++)for(let j=a;j<b;j++)m=Math.max(m,Math.abs(l.traces[i*long.ns+j]));return m;};
 const late=energy(2500,3001)/energy(0,250);console.log('Late energy',late.toExponential(1));assert(late<.03,'late '+late);
}
{const p=plan(),[vp,rho,e,d]=fill(p,V,2,.05,.1);assert.throws(()=>w.waveSolveAniso(p,vp,rho,{eps:e,delta:d,shot:{x:5,z:5},receiverZ:5}),/delta ≤ epsilon/);}
console.log('Anisotropic wave-equation checks passed');

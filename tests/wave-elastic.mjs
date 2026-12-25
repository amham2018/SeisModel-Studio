// Exact and physical checks for elastic wave-equation modelling.
import assert from 'node:assert/strict';
import {wave as w,misfit} from '../validation/compare.mjs';
const show=(name,e,limit)=>{console.log(name.padEnd(52),(100*e).toFixed(3)+'%');assert(e<limit,name+' '+e);};
const plan=o=>w.wavePlan({width:1200,depth:700,dx:10,vmin:1500,vmax:1500,freq:10,record:.9,sample:2,free:false,elastic:true,...o});
const model=(p,f)=>w.elasticModel(p,(i,z)=>{const [vp,vs,rho,e,d]=f(i*p.h,z);return [w.elasticStiffness(vp,vs,rho,e,d),rho];});
const part=(r,p,c,i)=>r.traces.subarray((c*p.nx+i)*p.ns,(c*p.nx+i+1)*p.ns);
const rms=(a,b)=>misfit(a,b).rms;
// Stiffness and thin-layer averages.
{
 const c=w.elasticStiffness(3000,1500,2300,.2,.1),[c11,c13,c33,c55]=c;
 assert(Math.abs((c11-c33)/(2*c33)-.2)<1e-12);assert(Math.abs(((c13+c55)**2-(c33-c55)**2)/(2*c33*(c33-c55))-.1)<1e-12);
 w.elasticAverage([c,c,c]).forEach((v,k)=>assert(Math.abs(v/c[k]-1)<1e-12));
 assert.equal(w.elasticAverage([c,w.elasticStiffness(1500,0,1000)])[3],0);
 assert.throws(()=>w.elasticStiffness(2000,1900,2000,0,-.4),/not physical/);assert.throws(()=>w.elasticStiffness(2000,2100,2000),/not physical/);
}
// In water the elastic solver must give the acoustic result, with and without a free surface.
for(const free of [true,false]){
 const p=plan({free}),q=plan({free,elastic:false}),n=p.nx*p.nz,o={shot:{x:p.nx>>1,z:4},receiverZ:20};
 const a=w.waveSolve(q,new Float32Array(n).fill(1500),new Float32Array(n).fill(1000),o),m=model(p,()=>[1500,0,1000]),b=w.waveSolveElastic(p,m,o),c=w.waveSolveElastic(p,m,{...o,compiled:false});
 show('Water, '+(free?'free':'absorbing')+' surface, against acoustic',rms(b.traces.subarray(0,n/p.nz*p.ns),a.traces),.005);
 assert(b.compiled);show('Compiled against JavaScript',rms(b.traces,c.traces),1e-4);
}
// Vertical force in a uniform fluid against the exact solution.
{
 const p=plan({width:1600,depth:1000}),i=p.nx>>1,x=30*p.h,z=50*p.h,r=w.waveSolveElastic(p,model(p,()=>[1500,0,1000]),{shot:{x:i,z:30,type:'force'},receiverZ:80});
 const ricker=t=>{const y=(Math.PI*10*t)**2;return (1-2*y)*Math.exp(-y);},G=(z,t)=>{const R=Math.hypot(x,z);let s=0;for(let k=0;k<1500;k++)s+=ricker(t-R/1500*Math.cosh((k+.5)*4/1500));return s*4/1500/2/Math.PI;};
 show('Force in water, exact solution',rms(part(r,p,0,i+30),Array.from({length:p.ns},(_,j)=>G(z-.5,j*.002)-G(z+.5,j*.002))),.015);
}
// Reciprocity between a surface force and a buried force, across a layered VTI solid.
{
 const p=plan({vmin:800,vmax:3200,free:true,freq:8,width:1300,depth:600}),m=model(p,(x,z)=>z<200?[1800,800,2000,.2,.1]:[2600,1300,2200]),a=Math.round(400/p.h),b=Math.round(1000/p.h),d=Math.round(300/p.h);
 const u=w.waveSolveElastic(p,m,{shot:{x:a,z:0,type:'force'},receiverZ:d}),v=w.waveSolveElastic(p,m,{shot:{x:b,z:d,type:'force'},receiverZ:0});
 show('Reciprocity, surface and buried force',rms(part(u,p,1,b),part(v,p,1,a)),.01);
}
// Side layers: a narrow model must match a wide one, surface waves included.
{
 const run=side=>{const p=plan({width:1000,depth:600,vmin:800,vmax:3000,freq:8,record:1.4,free:true,side}),r=w.waveSolveElastic(p,model(p,(x,z)=>z<150?[2000,800,2000]:[3000,1600,2300]),{shot:{x:p.pad+Math.round(500/p.h),z:0,type:'force'},receiverZ:0});return part(r,p,1,p.pad+Math.round(100/p.h));};
 show('Side-layer reflections',rms(run(0),run(1500)),.01);
}
// Very soft ground over rock guides waves that once made the side layers unstable.
{
 const p=plan({width:1000,depth:300,vmin:300,vmax:5000,freq:5,record:3.6,sample:4,free:true}),r=w.waveSolveElastic(p,model(p,(x,z)=>z<60+30*Math.sin(x/90)?[1500,300,1700]:[5000,2900,2700]),{shot:{x:40,z:3,type:'force'},receiverZ:0});
 const energy=(a,b)=>{let s=0;for(let i=0;i<p.nx;i++){const t=part(r,p,1,i);for(let j=Math.floor(a*p.ns);j<b*p.ns;j++)s+=t[j]**2;}return s;};
 const e=energy(.75,1)/energy(0,.25);console.log('Soft layer, late over early energy',e.toFixed(3));assert(e<.8);
}
// A flat seabed falls half-way between nodes at its exact depth.
for(const seabed of [15,83,450.3]){const p=plan({vmin:700,vmax:3000,freq:5,seabed}),k=seabed/p.hz;assert(Math.abs(k-Math.floor(k)-.5)<1e-9&&p.hz<=p.h+1e-9);}
console.log('Elastic checks passed');

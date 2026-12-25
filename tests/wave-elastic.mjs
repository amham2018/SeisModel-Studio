// Exact and physical checks for elastic wave-equation modelling.
import assert from 'node:assert/strict';
import {wave as w,misfit} from '../validation/compare.mjs';
const show=(name,e,limit)=>{console.log(name.padEnd(52),(100*e).toFixed(3)+'%');assert(e<limit,name+' '+e);};
const plan=o=>w.wavePlan({width:1200,depth:700,dx:10,vmin:1500,vmax:1500,freq:10,record:.9,sample:2,free:false,elastic:true,...o});
const model=(p,f)=>w.elasticModel(p,(i,z)=>{const [vp,vs,rho,e,d]=f(i*p.h,z);return typeof e==='object'?w.elasticMaterial(vp,vs,rho,e):[w.elasticStiffness(vp,vs,rho,e,d),rho];});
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
// Tilting the axis by 90 degrees swaps the two directions. A layered average of one tilted medium returns it.
{
 const c=w.elasticStiffness(3000,1500,2300,.2,.1),t=w.elasticTilt(c,Math.PI/2),u=w.elasticTilt(c,.6),near=(a,b)=>assert(Math.abs(a-b)<1e-9*c[2]);
 near(t[0],c[2]);near(t[2],c[0]);near(t[1],c[1]);near(t[3],c[3]);near(t[4],0);near(t[5],0);
 w.elasticAverage([u,u,u]).forEach((v,k)=>near(v,u[k]));w.elasticTilt(u,-.6).forEach((v,k)=>near(v,c[k]||0));
}
// Quality factor over the signal band, and phase velocity at the peak frequency.
const relaxation=w.elasticRelaxation(8),modulus=(q,f)=>{const [a,b]=relaxation.factor(q);let re=a,im=0;relaxation.w.forEach((v,l)=>{const o=2*Math.PI*f/v,g=b*relaxation.y[l]/(1+o*o);re-=g;im+=g*o;});return [re,im];};
for(const [q,limit] of [[15,.09],[50,.05],[200,.05]]){
 let worst=0;for(let f=1.2;f<=20.8;f*=1.05){const [a,b]=modulus(q,f);worst=Math.max(worst,Math.abs(a/b/q-1));}show('Constant Q '+q+' from 0.15 to 2.6 times peak',worst,limit);
 const [a,b]=modulus(q,8);assert(Math.abs(Math.sqrt(Math.hypot(a,b))/Math.cos(Math.atan2(b,a)/2)-1)<1e-12);
}
// P wave from an explosion in a lossy solid. Going from 300 to 1100 m must follow the exact Hankel function.
{
 const p=plan({width:1600,depth:1000,vmin:1200,vmax:2700,freq:8,record:1.2,lossy:true}),i=Math.round(250/p.h),j=Math.round(500/p.h),r=w.waveSolveElastic(p,model(p,()=>[2500,1200,2200,{qp:25,qs:20,relaxation}]),{shot:{x:i,z:j,type:'explosion'},receiverZ:j}),n=[300,1100].map(x=>Math.round(x/p.h));
 const hankel=(k,a,x)=>{const zr=k*x,zi=-a*x,m=zr*zr+zi*zi,ir=zr/m,ii=-zi/m;let re=1,im=0,tr=1,ti=0;for(const c of [1/8,9/16,25/24,49/32]){const u=(tr*ir-ti*ii)*c,v=(tr*ii+ti*ir)*c;tr=-v;ti=u;re+=tr;im+=ti;}const g=Math.exp(-a*x)/Math.sqrt(x),c=Math.cos(-zr),s=Math.sin(-zr);return [g*(re*c-im*s),g*(re*s+im*c)];};
 let e=0,q=0,loss=0;
 for(let f=4;f<=16;f+=.5){
  const spectrum=x=>{const t=part(r,p,0,i+x);let a=0,b=0;for(let k=0;k<t.length;k++){a+=t[k]*Math.cos(2*Math.PI*f*k*.002);b-=t[k]*Math.sin(2*Math.PI*f*k*.002);}return [a,b];};
  const [a,b]=modulus(25,f),m=Math.hypot(a,b),z=Math.atan2(b,a)/2,o=2*Math.PI*f/2500/Math.sqrt(m),k=o*Math.cos(z),d=o*Math.sin(z);
  // Conjugate series: waves travel as exp(-ikx) for this transform.
  const [u,v]=n.map(x=>hankel(k,d,x*p.h)),[s,t]=n.map(spectrum),w2=u[0]**2+u[1]**2,g=[(v[0]*u[0]+v[1]*u[1])/w2,(v[1]*u[0]-v[0]*u[1])/w2],want=[s[0]*g[0]-s[1]*g[1],s[0]*g[1]+s[1]*g[0]];
  e+=(t[0]-want[0])**2+(t[1]-want[1])**2;q+=want[0]**2+want[1]**2;loss=Math.exp(-d*(n[1]-n[0])*p.h);
 }
 show('Lossy P wave, exact propagation',Math.sqrt(e/q),.02);assert(loss<.6);
}
// Reciprocity and the two code paths in tilted, lossy layers. Different layers exercise every term.
{
 const p=plan({vmin:800,vmax:3300,free:true,freq:8,width:1300,depth:600,tilt:true,lossy:true}),m=model(p,(x,z)=>z<200?[1800,800,2000,{eps:.2,delta:.1,dip:.5,qp:30,qs:20,relaxation}]:[2600,1300,2200,{eps:.1,dip:-.7,qp:80,qs:50,relaxation}]),a=Math.round(400/p.h),b=Math.round(1000/p.h),d=Math.round(300/p.h);
 const u=w.waveSolveElastic(p,m,{shot:{x:a,z:0,type:'force'},receiverZ:d}),v=w.waveSolveElastic(p,m,{shot:{x:b,z:d,type:'force'},receiverZ:0});
 show('Reciprocity in tilted, lossy layers',rms(part(u,p,1,b),part(v,p,1,a)),.03);
 show('Compiled against JavaScript, tilted and lossy',rms(u.traces,w.waveSolveElastic(p,m,{shot:{x:a,z:0,type:'force'},receiverZ:d,compiled:false}).traces),1e-4);
}
// Waves must not grow: steep tilt at a free surface and under a rough seabed, and strong blocks that run into the edges.
{
 const run=(name,o,f,shot)=>{
  const p=plan({width:800,depth:400,vmin:700,vmax:4600,freq:6,record:3,sample:4,free:true,...o}),r=w.waveSolveElastic(p,model(p,f),{shot,receiverZ:shot.z});
  const energy=(a,b)=>{let s=0;for(let i=0;i<p.nx;i++){const t=part(r,p,1,i);for(let j=Math.floor(a*p.ns);j<b*p.ns;j++)s+=t[j]**2;}return s;},e=energy(.8,1)/energy(0,.3);console.log(name,'edge level',r.firm,'late over early energy',e.toExponential(1));assert(e<.1,name);return r.firm;
 };
 const force={x:40,z:0,type:'force'};
 // Rounding noise left after every wave has gone must not trigger the guard.
 assert.equal(run('Empty model',{free:false,vmin:1200,vmax:3000,record:6},()=>[3000,1700,2300],{x:40,z:20,type:'explosion'}),0);
 assert.equal(run('Steep tilt',{tilt:true},(x,z)=>z<150?[1900,700,2000,{eps:.3,delta:.1,dip:.8}]:[3600,1900,2400,{eps:.2,delta:-.1,dip:-.6}],force),0);
 assert.equal(run('Rough seabed over tilted beds',{tilt:true},(x,z)=>z<120+40*Math.sin(x/70)?[1500,0,1000]:[3000,1500,2300,{eps:.3,delta:.1,dip:.7*Math.sin(x/120)}],{x:40,z:2,type:'explosion'}),0);
 assert(run('Strong blocks',{record:4},(x,z)=>{const h=Math.sin(Math.floor(x/50)*12.9898+Math.floor(z/40)*78.233)*43758.5453,u=h-Math.floor(h);return u<.15?[1500,0,1000]:[1800+2500*u,(1800+2500*u)*(.4+.2*u),1900+500*u,{}];},force)>0,'Guard not used');
}
console.log('Elastic checks passed');

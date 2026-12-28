// Prestack gathers in tilted rock: least time, limits, reciprocity, and arrival times in the elastic wave equation.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {wave as w} from '../validation/compare.mjs';
const r=f=>readFileSync(new URL('../src/'+f,import.meta.url),'utf8'),el=r('elastic-engine.js');
const A=new Function(el.slice(0,el.indexOf('function elasticVs('))+r('wavelets.js')+r('wave-rays-rock.js')+r('prestack-engine.js')+';return {pre46Ray,pre46OffsetRay,pre46Reflect,pre46Anisotropic,pre46Gather,pre46Phase,rayShape}')();
const look=(name,v,limit)=>{console.log(name.padEnd(62)+(v<1e-3?v.toExponential(1):v.toFixed(3)));assert(v<=limit,name+' '+v);},rad=Math.PI/180;
// The energy time to a point is the longest time of all plane waves. The reflection point then takes the least total.
const golden=(f,lo,hi)=>{for(let i=0;i<70;i++){const a=lo+(hi-lo)/3,b=hi-(hi-lo)/3;if(f(a)<f(b))hi=b;else lo=a;}return (lo+hi)/2;};
const energy=(l,x,h,shear)=>{const v=shear?l.vs:l.vp,f=a=>-(x*Math.sin(a)+h*Math.cos(a))/(v*A.rayShape(l.eps,l.delta,l.vs/l.vp,a+l.dip,shear)[0]);let at=0;for(let a=-3;a<3;a+=.02)if(f(a)<f(at))at=a;return -f(golden(f,at-.02,at+.02));};
for(const [mode,dip] of [['PP',.5],['PS',.5],['PP',-1.2],['PS',90*rad]]){
 const l={vp:2600,vs:1300,rho:2.3,h:700,eps:.2,delta:.12,dip};let worst=0;
 for(const x of [0,400,1500,3000]){const f=q=>energy(l,q,l.h,false)+energy(l,q-x,l.h,mode==='PS'),t=A.pre46OffsetRay([l],x,mode);worst=Math.max(worst,Math.abs(t.t-f(golden(f,-2500,4500)))*1000);}
 look(mode+' time against least time, dip '+(dip/rad).toFixed(0)+'°, ms',worst,1e-6);
}
const stack=dip=>[{vp:1500,h:300,fluid:true},{vp:2100,vs:950,rho:2.1,h:400,eps:.15,delta:.1,dip},{vp:2600,vs:1300,rho:2.3,h:600,eps:.25,delta:.05,dip}];
look('Vanishing tilt against VTI, ms',Math.max(...['PP','PS'].flatMap(m=>[0,900,2500].map(x=>Math.abs(A.pre46OffsetRay(stack(1e-9),x,m).t-A.pre46OffsetRay(stack(0),x,m).t)*1000))),1e-6);
look('PP with shot and receiver exchanged, ms',Math.max(...[300,1500].map(x=>Math.abs(A.pre46OffsetRay(stack(.6),x,'PP').t-A.pre46OffsetRay(stack(-.6),x,'PP').t)*1000)),1e-6);
const a={vp:2200,vs:1100,rho:2.1},b={vp:2600,vs:1400,rho:2.3};let worst=0;for(const g of [0,10,30,45]){const q=A.pre46Reflect(a,b,g),x=A.pre46Anisotropic({...a,eps:1e-9,delta:0,dip:.4},b,Math.sin(g*rad)/a.vp);worst=Math.max(worst,Math.abs(q.pp-x.pp),Math.abs(q.ps-x.ps));}
look('Coefficients against isotropic ones',worst,1e-7);assert.equal(A.pre46Anisotropic({...a,eps:.1,delta:.1,dip:.4},b,1/2500),null);
// Weak contrasts approach Rüger's linear term for a vertical axis.
{const c={vp:3000,vs:1500,rho:2.3},d={...c,eps:.02,delta:.01},s=.25;look('Weak VTI contrast against the linear term, relative',Math.abs(A.pre46Anisotropic(c,d,.5/3000).pp/(s/2*(.01+.02*s/(1-s)))-1),.03);}
// Angle gathers hold the phase angle.
{const g=A.pre46Gather([{a:{...a,eps:.2,delta:.1,dip:.4},b,layers:[{...a,eps:.2,delta:.1,dip:.4,h:500}]}],{mode:'PP',axis:'angle',max:30,count:4,ns:800,dt:.002},{wave:'Ricker',freq:25}),o=A.pre46Gather([{a:{...a,eps:.2,delta:.1,dip:.4},b,layers:[{...a,eps:.2,delta:.1,dip:.4,h:500}]}],{mode:'PP',axis:'offset',max:g.events[3].offset,count:2,ns:800,dt:.002},{wave:'Ricker',freq:25});look('Angle from an offset gather against an angle gather, degrees',Math.abs(o.events[1].angle-30),1e-6);}
// Arrival times below water in the elastic wave equation, receivers on both sides.
{
 const water=[1500,0,1000],top=[2100,1000,2050],deep=[3100,1750,2350],T={eps:.2,delta:.08,dip:30*rad},shot=1400,p=w.wavePlan({width:2800,depth:1500,dx:10,vmin:950,vmax:3100,freq:12,record:1.5,sample:2,side:900,free:false,elastic:true,tilt:true,seabed:200}),xs=[-1000,-500,0,500,1000];
 const solve=cut=>w.waveSolveElastic(p,w.elasticModel(p,(i,z)=>z<200?w.elasticMaterial(...water):z<cut?w.elasticMaterial(...top,T):w.elasticMaterial(...deep)),{shot:{x:p.pad+Math.round(shot/p.h),z:Math.round(20/p.hz),type:'explosion'},receivers:xs.map(x=>({x:p.pad+Math.round((shot+x)/p.h),z:Math.round(20/p.hz)}))}).traces;
 const f=solve(900),g=solve(1e9),depth=Math.round(20/p.hz)*p.hz,column=t=>[{vp:1500,h:200-depth,fluid:true},{vp:top[0],vs:top[1],rho:2.05,h:700,...t}],off=[],plain=[];
 xs.forEach((x,i)=>{
  const offset=Math.round((shot+x)/p.h)*p.h-Math.round(shot/p.h)*p.h,time=t=>A.pre46OffsetRay(column(t),Math.abs(offset),'PP').t,want=time({...T,dip:Math.sign(offset||1)*T.dip}),d=Float64Array.from({length:p.ns},(_,j)=>f[i*p.ns+j]-g[i*p.ns+j]);
  const envelope=j=>{let q=0;for(let k=1;k<200;k+=2)q+=2/Math.PI/k*((d[j-k]||0)-(d[j+k]||0));return Math.hypot(d[j],q);};let best=0,peak=0;for(let j=Math.round(want*500)-40;j<=want*500+40;j++){const v=envelope(j);if(v>peak){peak=v;best=j;}}
  const [l,m,n]=[-1,0,1].map(k=>envelope(best+k)),found=(best+(l-n)/(2*(l-2*m+n)))/500;off.push((found-want)*1000);plain.push((found-time({}))*1000);
 });
 console.log('TTI times minus elastic wave equation, ms: '+off.map(v=>v.toFixed(1)).join(', ')+' / isotropic gather '+plain.map(v=>v.toFixed(1)).join(', '));assert(off.every(v=>Math.abs(v)<4),String(off));assert(Math.max(...plain.map(Math.abs))>12);
}
console.log('Tilted prestack gathers passed');

// Which physics matters: every kind of physics against its textbook value, and the comparison.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const S=new Function(readFileSync(new URL('../src/physics-rank.js',import.meta.url),'utf8')+';return physicsRank')();
const o={L:1600,depth:800,f:15,T:.9,sx:300,sz:400,rz:400,every:100,dt:.002},ground=(p,f)=>{const n=p.nx*p.nz,r=Object.fromEntries(['vp','vs','rho','eps','del','qp','qs'].map(k=>[k,new Float32Array(n)]));for(let i=0;i<p.nx;i++)for(let j=0;j<p.nz;j++)Object.entries({vp:2000,vs:1000,rho:2,eps:0,del:0,qp:0,qs:0,...f(j*p.h)}).forEach(([k,v])=>r[k][i*p.nz+j]=v);return r};
const tr=(r,x)=>{const i=r.x.findIndex(v=>Math.abs(v-r.sx-x)<12);return r.data.subarray(i*r.ns,(i+1)*r.ns)},peak=(a,t0=0,t1=9)=>{let k=0,b=0;for(let j=Math.round(t0/o.dt);j<Math.min(a.length,t1/o.dt);j++)if(Math.abs(a[j])>b){b=Math.abs(a[j]);k=j}return {t:k*o.dt,a:a[k]}};
const p=S.plan(o,900,2600),t0=performance.now();
// P wave through even rock: speed, and spreading with the root of the distance
{const r=S.whole('surface',ground(p,()=>({})),o,p),a=peak(tr(r,400)),b=peak(tr(r,1000));console.log(Math.round(performance.now()-t0)+' ms, '+p.nx+' by '+p.nz);assert(Math.abs((b.t-a.t)/.3-1)<.02,'Speed '+(b.t-a.t));assert(Math.abs(a.a/b.a/Math.sqrt(2.5)-1)<.05,'Spreading '+a.a/b.a);
 // Along the beds an anisotropic rock is faster by the root of 1 + 2 epsilon; without anisotropy it is not.
 const q=ground(p,()=>({eps:.2,del:.05})),v=S.whole('surface',q,o,p),s=(peak(tr(v,1000)).t-peak(tr(v,400)).t);assert(Math.abs(600/s/(2000*Math.sqrt(1.4))-1)<.02,'Along the beds '+600/s);
 // Absorption: a ripple of the peak frequency loses exp(-pi f t / Q) and keeps its time.
 const w=S.whole('surface',ground(p,()=>({qp:30,qs:30})),o,p),tone=(y,f)=>{let c=0,z=0;y.forEach((u,j)=>{c+=u*Math.cos(2*Math.PI*f*j*o.dt);z+=u*Math.sin(2*Math.PI*f*j*o.dt)});return Math.hypot(c,z)},loss=(tone(tr(w,1000),15)/tone(tr(w,400),15))/(tone(tr(r,1000),15)/tone(tr(r,400),15));console.log('Left after absorption',loss.toFixed(3),'wanted',Math.exp(-Math.PI*15*.3/30).toFixed(3));assert(Math.abs(loss/Math.exp(-Math.PI*15*.3/30)-1)<.06);assert(Math.abs(peak(tr(w,1000)).t-peak(tr(r,1000)).t)<.008);
 const n=S.whole('loss',ground(p,()=>({qp:30,qs:30})),{...o},p),m=S.whole('',ground(p,()=>({})),o,p);assert(n.data.every((x,k)=>Math.abs(x-m.data[k])<1e-4*Math.abs(peak(tr(m,400)).a)),'Without absorption nothing is lost');
 // The free surface turns the wave around: the echo from 400 m above has the opposite sign and the strength of its path.
 const g=S.whole('',ground(p,()=>({vs:0})),o,p),h=S.whole('surface',ground(p,()=>({vs:0})),o,p),e=tr(g,0).map((x,k)=>x-tr(h,0)[k]),far=peak(tr(h,800)),back=peak(e);assert(Math.abs(back.a/far.a+1)<.05,'Echo of the surface '+back.a/far.a);assert(Math.abs(back.t-far.t)<.006);
 const c=S.compare(m,m,o,()=>.4);assert.equal(c.part,0);assert(Math.abs(c.shift)<.3&&Math.abs(c.db)<1e-6);}
// One flat bed: R from the impedance, and with equal velocity only density makes the echo.
{const q={...o,sz:100,rz:100,sx:800},two=z=>z<500?{vs:0,rho:1}:{vs:0,rho:1.5},r=S.whole('surface',ground(p,two),q,p),e=peak(tr(r,0),.3,.6),d=peak(tr(S.whole('surface',ground(p,()=>({vs:0,rho:1})),q,p),800));assert(Math.abs(e.a/d.a/.2-1)<.07,'Reflection '+e.a/d.a);assert(Math.abs(e.t-.4)<.008);
 const less=S.whole('density',ground(p,two),q,p),full=S.whole('',ground(p,two),q,p);const c=S.compare(r,less,q,x=>Math.hypot(.4,x/2000));assert(peak(tr(S.whole('density',ground(p,two),{...q},p),0),.47,.55).a!==undefined&&c.part>.5);assert.equal(full.ns,less.ns)}
// Shear waves: an interface makes converted waves, and a run without them has none.
{const q={...o,sx:200,sz:100,rz:600},two=z=>z<400?{}:{vp:2600,vs:1500,rho:2.3},a=S.whole('surface',ground(p,two),q,p),b=S.whole('shear',ground(p,two),q,p);assert(S.compare(a,b,q,x=>.45).all>.05);for(const r of [a,b])assert(r.data.every(Number.isFinite))}
console.log('Which physics matters passed');

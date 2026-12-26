import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8');
const lab=read('sections/09.js'),g=lab.slice(lab.indexOf('function labGassmann('),lab.indexOf('function lab4Options('));
const elastic=read('elastic-engine.js');const api=new Function(elastic.slice(0,elastic.indexOf('function elasticVs('))+read('wavelets.js')+g+read('prestack-engine.js')+';return {pre46Ray,pre46OffsetRay,pre46Reflect,pre46Fit,pre46Fluid,pre46Gather}')();
const {pre46Ray,pre46OffsetRay,pre46Reflect,pre46Fit,pre46Fluid,pre46Gather}=api;
const near=(a,b,t=1e-9)=>assert(Math.abs(a-b)<t,a+' != '+b);
const a={vp:2000,vs:1000,rho:2},b={vp:3000,vs:1500,rho:2.3},layers=[{...a,h:500}],p=Math.sin(Math.PI/6)/a.vp;
near(pre46Ray(layers,p,'PP').t,1000/(2000*Math.cos(Math.PI/6)));near(pre46Ray(layers,p,'PP').offset,1000*Math.tan(Math.PI/6));
near(pre46Ray(layers,0,'PS').t,.75);near(pre46Ray(layers,p,'PS').offset,500*(Math.tan(Math.PI/6)+Math.tan(Math.asin(p*1000))));
for(const mode of ['PP','PS']){const r=pre46Ray(layers,p,mode);near(pre46OffsetRay(layers,r.offset,mode).p,p);near(pre46OffsetRay(layers,r.offset,mode).t,r.t);}
near(pre46Reflect(a,b,0).pp,(b.vp*b.rho-a.vp*a.rho)/(b.vp*b.rho+a.vp*a.rho));near(pre46Reflect(a,b,0).ps,0);near(pre46Reflect(a,a,30).pp,0);near(pre46Reflect(a,a,30).ps,0);assert.equal(pre46Reflect(a,b,60),null);
const fit=pre46Fit([0,10,20,30].map(angle=>({angle,pp:.12-.25*Math.sin(angle*Math.PI/180)**2})));near(fit.intercept,.12);near(fit.gradient,-.25);near(fit.rmse,0);
const f={vp:3000,vs:1700,rho:2.25,phi:.2,km:37e6,k1:2.2e6,r1:1.03,k2:.08e6,r2:.2,sat0:.3,sat1:.3};const same=pre46Fluid(f);near(same.vp,f.vp,1e-6);near(same.vs,f.vs,1e-6);near(same.rho,f.rho);const changed=pre46Fluid({...f,sat1:.8});near(changed.rho,f.rho+f.phi*(.8-.3)*(f.r2-f.r1));near(changed.mu,f.rho*f.vs*f.vs,1e-6);assert(changed.bulk<same.bulk);
const wave={wave:'Ricker',freq:25},gather=pre46Gather([{a,b,layers}],{mode:'PP',axis:'offset',max:400,count:3,ns:1000,dt:.001},wave);near(gather.arr[500],pre46Reflect(a,b,0).pp,1e-7);assert(gather.events[2].time>gather.events[0].time);assert(gather.arr.every(Number.isFinite));assert.throws(()=>pre46Fit([{angle:0,pp:0},{angle:0,pp:0}]));assert.throws(()=>pre46Fluid({...f,sat1:2}));console.log('Prestack analytical checks passed');

for(const axis of ['angle','offset']){const dense=pre46Gather([{a,b,layers}],{mode:'PP',axis,max:axis==='angle'?35:400,count:221,ns:1500,dt:.002},wave);assert.equal(dense.arr.length,221*1500);assert.equal(dense.events.length,221);assert.equal(dense.coordinates.length,221);assert(dense.arr.every(Number.isFinite));assert(dense.arr.some(v=>v!==0));near(dense.coordinates[220],axis==='angle'?35:400);}
assert.throws(()=>pre46Gather([{a,b,layers}],{mode:'PP',axis:'angle',max:35,count:222,ns:1500,dt:.002},wave));

const opts={mode:'PP',axis:'angle',max:35,count:221,ns:1500,dt:.002};const full=pre46Gather([{a,b,layers}],opts,wave),part=pre46Gather([{a,b,layers}],opts,wave,17,21);assert.deepEqual(part.arr,full.arr.slice(17*opts.ns,21*opts.ns));assert.deepEqual(part.events,full.events.filter(e=>e.trace>=17&&e.trace<21));

// Arrival times in a marine column against the full elastic wave equation: seabed at 200 m, reflector at 900 m.
{
 const {wave:w}=await import('../validation/compare.mjs');
 const water=[1500,0,1000],top=[2100,950,2050],deep=[3100,1750,2350],shot=700,p=w.wavePlan({width:2600,depth:1500,dx:10,vmin:950,vmax:3100,freq:12,record:1.7,sample:2,side:900,free:false,elastic:true,seabed:200});
 const run=cut=>w.waveSolveElastic(p,w.elasticModel(p,(i,z)=>w.elasticMaterial(...(z<200?water:z<cut?top:deep))),{shot:{x:p.pad+Math.round(shot/p.h),z:Math.round(20/p.hz),type:'explosion'},receivers:[200,700,1200].map(x=>({x:p.pad+Math.round((shot+x)/p.h),z:Math.round(20/p.hz)}))}).traces;
 const a=run(900),b=run(1e9),rock=([vp,vs,rho])=>({vp,vs,rho:rho/1000}),depth=Math.round(20/p.hz)*p.hz,column=[{vp:1500,h:200-depth,fluid:true},{...rock(top),h:700}],worst=[];
 [200,700,1200].forEach((x,i)=>{
  const offset=Math.round((shot+x)/p.h)*p.h-Math.round(shot/p.h)*p.h,time=pre46OffsetRay(column,offset,'PP').t,d=Float64Array.from({length:p.ns},(_,j)=>a[i*p.ns+j]-b[i*p.ns+j]);
  // The envelope ignores the constant phase of a line source. Quadrature by a direct Hilbert sum near the arrival.
  const envelope=j=>{let q=0;for(let k=1;k<200;k+=2)q+=2/Math.PI/k*((d[j-k]||0)-(d[j+k]||0));return Math.hypot(d[j],q);},near=Math.round(time*500);
  let best=near,top=0;for(let j=near-30;j<=near+30;j++){const v=envelope(j);if(v>top){top=v;best=j;}}
  const [l,m,r]=[-1,0,1].map(k=>envelope(best+k)),found=(best+(l-r)/(2*(l-2*m+r)))/500;worst.push(Math.abs(found-time)*1000);
 });
 console.log('Marine PP times against the elastic wave equation: '+worst.map(v=>v.toFixed(2)+' ms').join(', '));assert(worst.every(v=>v<4),String(worst));
 // Water carries no shear wave, so a seabed gives no conversion and the known fluid–solid coefficient.
 const A=rock(water),B=rock(top),q=pre46Reflect(A,B,0);near(q.pp,(B.vp*B.rho-A.vp*A.rho)/(B.vp*B.rho+A.vp*A.rho));assert.equal(pre46Reflect(A,B,20).ps,0);
}

// Flattening moves every arrival to its zero-offset time, and the angle limit removes far arrivals only.
{
 const o={mode:'PP',axis:'offset',max:1500,count:11,ns:1000,dt:.002},e=[{a,b,layers}],flat=pre46Gather(e,{...o,flat:true},wave),cut=pre46Gather(e,{...o,mute:30},wave),raw=pre46Gather(e,o,wave);
 for(let i=0;i<11;i++){const t=flat.arr.subarray(i*1000,(i+1)*1000);let k=0;for(let j=0;j<1000;j++)if(Math.abs(t[j])>Math.abs(t[k]))k=j;if(t.some(v=>v))assert.equal(k,250);}
 assert.deepEqual(flat.events,raw.events);
 for(const v of cut.events){const q=cut.arr.subarray(v.trace*1000,(v.trace+1)*1000);assert.equal(q.some(x=>x!==0),v.pp!==null&&v.angle<=30);}
}

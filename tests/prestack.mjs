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

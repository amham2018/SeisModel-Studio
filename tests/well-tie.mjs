// Spectra and well tie against closed forms and planted answers.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../src/'+f,import.meta.url),'utf8');
const {spectra,wellTie}=new Function(read('spectra.js')+read('well-tie.js')+'return {spectra,wellTie};')();
const near=(a,b,e,m)=>assert(Math.abs(a-b)<=e,(m||'')+' '+a+' against '+b);
// Spectra: a sine reads its amplitude, the density adds up to the mean square, and phase has the stated sign.
{const n=1000,dt=2,f=30,a=Float64Array.from({length:n},(_,i)=>3*Math.cos(2*Math.PI*f*i*dt/1000+.7));
 for(const kind of Object.keys(spectra.tapers)){const s=spectra.analyse({data:a,w:1,h:n,step:dt},{kind,reference:(n-1)/2*dt});near(s.peak,f,s.resolution/4,kind);near(Math.max(...s.amplitude),3,.03,'Amplitude '+kind);{const want=(.7+2*Math.PI*f*(n-1)/2*dt/1000)*180/Math.PI,miss=((s.peakPhase-want)%360+540)%360-180;near(miss,0,.5,'Phase '+kind)}
  near(s.density.reduce((q,v)=>q+v*s.df,0),4.5,.06,'Mean square '+kind);}
 let seed=1;const noise=Float64Array.from({length:40*512},()=>{seed=seed*16807%2147483647;return seed/2147483647-.5}),s=spectra.analyse({data:noise,w:40,h:512,step:4},{kind:'none'});near(s.density.reduce((q,v)=>q+v*s.df,0),s.rms**2,s.rms**2*1e-9,'Parseval');
 const w=wellTie.rotate(wellTie.ricker(25,2,60),50),long=new Float64Array(600);long.set(w,300);const p=spectra.analyse({data:long,w:1,h:600,step:2},{kind:'none'});near(p.peak,25,.5);near(p.peakPhase,50,1.5,'Ricker phase at its envelope peak');near(p.reference,720,1);near(p.band[0],12.06,.1);near(p.band[1],40.87,.1);
 assert.throws(()=>spectra.analyse({data:a,w:1,h:n,step:2},{from:0,to:4}),/8 samples/);assert.throws(()=>spectra.analyse({data:new Float64Array(64),w:1,h:64,step:2}),/only zeros/);}
// LAS: units, nulls, wrapped records and curve names.
const depth=Array.from({length:4001},(_,i)=>1000+i*.5);let v=2500,r=2.3,seed=7;const rand=()=>(seed=seed*16807%2147483647)/2147483647;
const truth=depth.map((z,i)=>{if(i%23===0){v=2300+1700*rand();r=2+.6*rand()}return [z,v,r]});
const text=(feet,wrap)=>['~Version','VERS. 2.0 :','WRAP. '+(wrap?'YES':'NO')+' :','~Well','NULL. -999.25 :','WELL. Test 1 : Name','~Curve','DEPT.'+(feet?'FT':'M')+' : Depth','DT.'+(feet?'US/F':'US/M')+' : Sonic','RHOB.'+(feet?'K/M3':'G/C3')+' : Density','GR.GAPI : Gamma','~A',...truth.map(([z,p,q],i)=>{const row=[feet?z/.3048:z,i===50?-999.25:(feet?304800:1e6)/p,i<40?-999.25:feet?q*1000:q,60].map(x=>x.toFixed(6));return wrap?row[0]+'\n'+row.slice(1).join(' '):row.join(' ')})].join('\n');
const prepare=t=>{const f=wellTie.las(t),get=k=>{const i=wellTie.guess(f.curves,k);return i<0?null:wellTie.convert(f.curves[i],k)};return wellTie.condition({depth:get('depth'),velocity:get('velocity'),density:get('density'),shear:get('shear'),gamma:get('gamma')})};
const log=prepare(text(false,false));for(const other of [prepare(text(true,false)),prepare(text(false,true))])for(const k of ['z','vp','rho'])log[k].forEach((q,i)=>near(other[k][i],q,Math.abs(q)*1e-4,k));
assert.equal(log.estimated,40);assert.equal(log.dropped,1);near(log.rho[0],.31*log.vp[0]**.25,1e-9,'Gardner');assert.throws(()=>wellTie.las('~C\nDEPT.M :\nDT.US/F :\n~A\n1 2 3'),/3 values for 2/);
// Time-depth: constant velocity, checkshots honoured, detail kept.
{const c={z:Float64Array.from([0,500,1000]),vp:Float64Array.from([2000,2500,2500])};const {t}=wellTie.timeDepth(c,100);near(t[1],600,1e-9);near(t[2],1000,1e-9);
 const s=wellTie.timeDepth(log,900,[[1200,1080],[2500,1905]]);near(wellTie.lerp(log.z,s.t,1200),1080,.2);near(wellTie.lerp(log.z,s.t,2500),1905,.2);assert.throws(()=>wellTie.checkshots('100 50\n90 60'),/increasing/);}
// A planted shift and phase are recovered, and the least-squares wavelet returns the true wavelet.
const dt=2,n=1600,{t}=wellTie.timeDepth(log,900),{rc,ai,from,to}=wellTie.reflectivity(log,t,dt,n),w0=wellTie.ricker(30,dt,40),true_=wellTie.rotate(w0,-65),clean=wellTie.convolve(rc,true_);
near(ai[from+5]>0?1:0,1,0);{const a=log.vp[0]*log.rho[0]/1000;let product=1;for(let j=from+1;j<to;j++)product*=(1+rc[j])/(1-rc[j]);near(ai[from+(ai[from]>0?0:1)]*product/ai[to-1],1,1e-6,'Impedance from reflectivity');assert(a>0)}
const noisy=clean.map((q,j)=>(clean[j-9]??0)+.004*(rand()-.5)),best=wellTie.search(rc,w0,noisy,from+60,to-40,40);assert.equal(best.lag,9);assert.equal(best.phase,-65);assert(best.r>.98,'Correlation '+best.r);
near(wellTie.correlate(clean,noisy,from+60,to-40,9),best.r,.02);assert(wellTie.correlate(clean,noisy,from+60,to-40,0)<.7);
const solved=wellTie.deterministic(rc,clean,from+60,to-60,40,.01);let miss=0,all=0;solved.forEach((q,i)=>{miss+=(q-true_[i])**2;all+=true_[i]**2});assert(Math.sqrt(miss/all)<.05,'Wavelet misfit '+Math.sqrt(miss/all));near(wellTie.predictability(clean,clean.map(q=>q*4),from,to).scale,4,1e-9);
{const s=wellTie.statistical([clean],from,to,40),q=new Float64Array(400);q.set(s,160);const e=spectra.analyse({data:q,w:1,h:400,step:dt},{kind:'none'});near(e.peak,30,7,'Statistical wavelet frequency');near(s[40],1,1e-9);}
// Tie points and blocking keep the times.
{const w=wellTie.warp(t,[[1000,1010],[1500,1490]]);near(wellTie.lerp(t,w,1000),1010,.01);near(wellTie.lerp(t,w,1250),1250,.01);assert.throws(()=>wellTie.warp(t,[[1000,1010],[1100,1005]]),/in order/);
 const b=wellTie.blocks(log,t,40,5);assert.equal(b.length,40);near(b.reduce((s,q)=>s+2000*(q.base-q.top)/q.vp,0),t.at(-1)-t[0],1e-6,'Blocked time');b.forEach((q,i)=>assert(q.base-q.top>=5&&(!i||q.top===b[i-1].base)));}
console.log('Spectra and well tie checks passed');

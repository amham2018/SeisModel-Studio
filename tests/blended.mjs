/* Sweeps and shots at once: the pulse after correlation, harmonics, who overlaps, exchange of source and receiver, separation, and the window. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const B=createRequire(import.meta.url)('../src/blended.js'),dt=.004,o={f0:6,f1:60,T:8,taper:.4,harm:[.25]},u=B.pulse(B.sweep(o,dt),o),at=(a,t)=>B.lagAt(a,u.M,u.n,Math.round(t/dt)),top=(a,from,to)=>{let m=0;for(let t=from;t<=to;t+=dt)m=Math.max(m,Math.abs(at(a,t)));return m};
// A flat band of 54 Hz has a peak of 54/125 of a full band. The harmonic of a rising sweep comes ahead of the reflection, never behind it.
assert(Math.abs(at(u.own,0)-54/125)<.03,'Peak '+at(u.own,0));assert(top(u.own,.3,7)<.01*at(u.own,0));assert(top(u.all,-4.5,-1.2)>4*top(u.all,1.2,4.5));
const down={...o,f0:60,f1:6},v=B.pulse(B.sweep(down,dt),down);let ahead=0,behind=0;for(let l=300;l<1100;l++){ahead=Math.max(ahead,Math.abs(B.lagAt(v.all,v.M,v.n,-l)));behind=Math.max(behind,Math.abs(B.lagAt(v.all,v.M,v.n,l)))}assert(behind>4*ahead);
// A line of curved reflections
const K=64,N=24,ns=512,step=100,line={K,N,ns,dt,step,sx:Float64Array.from({length:K},(_,i)=>i*50),d:new Float32Array(K*N*ns),has:new Uint8Array(K*N).fill(1)};
for(let k=0;k<K;k++)for(let i=0;i<N;i++)for(let e=0;e<8;e++){const x=i*step,t0=.25+.2*e+.02*Math.sin((line.sx[k]+x/2)/500+e),t=Math.hypot(t0,x/(1700+150*e)),c=(e%3-1||.6)*Math.exp(-.2*e);for(let j=Math.max(0,Math.floor((t-.06)/dt));j<Math.min(ns,(t+.06)/dt);j++){const w=(Math.PI*25*(j*dt-t))**2;line.d[(k*N+i)*ns+j]+=c*(1-2*w)*Math.exp(-w)}}
assert.equal(B.seat(line,10,500+300),10*N+3);assert.equal(B.seat(line,10,300),6*N+2);assert.equal(B.seat(line,10,500+99*step),-1);assert.deepEqual(B.partners(line,10,{gap:Infinity}),[]);
const gaps=B.partners(line,20,{gap:1,jitter:0,turns:1});assert.deepEqual(gaps.map(p=>[p.j,p.at]),[[21,250],[22,500],[19,-250],[18,-500]]);
const two=B.crew(line,{gap:1,turns:2,apart:800});assert.deepEqual([...two.order.slice(0,4)],[0,16,1,17]);assert.equal(new Set(two.order).size,K);
// The way back is the transpose of the way there.
for(const use of [null,u]){const tool=B.prepare(line,use),plan=Array.from({length:K},(_,k)=>B.partners(line,k,{gap:.8,jitter:.2,turns:2,apart:1000,ahead:use?8:0})),x=line.d.map(()=>Math.random()-.5),y=line.d.map(()=>Math.random()-.5),back=new Float32Array(x.length);let a=0,b=0;for(let k=0;k<K;k++){B.added(line,k,plan[k],tool,x).forEach((v,q)=>{a+=v*y[k*N*ns+q]});B.returned(line,k,plan[k],tool,y,back)}for(let q=0;q<x.length;q++)b+=x[q]*back[q];assert(Math.abs(a-b)<1e-3*Math.max(Math.abs(a),50),'Transpose '+a+' '+b)}
const run=jitter=>{const tool=B.prepare(line,null),plan=Array.from({length:K},(_,k)=>B.partners(line,k,{gap:.9,jitter,turns:2,apart:1000})),d=line.d.slice();for(let k=0;k<K;k++)B.added(line,k,plan[k],tool).forEach((v,q)=>{d[k*N*ns+q]+=v});const g=B.separate(line,d,plan,tool,{});let q;while(!(q=g.next()).done);return [B.ratio(line.d,d),B.ratio(line.d,q.value)]},[before,after]=run(.25),[,regular]=run(0);console.log({before,after,regular});assert(before<5&&after>before+10,'Separation');assert(after>regular+2,'Random time helps');
const html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1600,height:950}}),errors=[];p.setDefaultTimeout(150000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);
 await p.evaluate(()=>studioBlend.open());await p.waitForFunction(()=>studioBlend.one);await p.fill('#vbRounds','4');await p.dispatchEvent('#vbRounds','change');await p.click('#vbGo');await p.waitForFunction(()=>studioBlend.full);const r=await p.evaluate(()=>[studioBlend.full.before,studioBlend.full.after]);console.log(r);assert(r[1]>r[0]+3);
 await p.click('#vbImage');await p.waitForFunction(()=>studioBlend.images);assert(await p.evaluate(()=>studioBlend.images.c.some(v=>v)));await p.selectOption('#vbSet','slip');await p.waitForFunction(()=>!studioBlend.full&&studioBlend.one.o.vib?.T===12);await p.click('#blendWindow [data-tab=sweep]');
 await p.fill('#vbF1','900');await p.dispatchEvent('#vbF1','change');await p.waitForFunction(()=>/400|Hz/.test(blendWindowStatus.textContent));assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Sweeps and shots at once passed');

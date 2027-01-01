/* Like my data: spectra, Q, noise and trace changes are measured on a known section and found again by the match. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const L=createRequire(import.meta.url)('../src/data-like.js'),near=(a,b,e,s='')=>assert(Math.abs(a-b)<=e,s+' '+a+' and '+b);
const rnd=s=>()=>{s=s+0x6d2b79f5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296},gauss=r=>()=>Math.sqrt(-2*Math.log(1-r()))*Math.cos(2*Math.PI*r()),dt=.004,ns=751;
function make({f0=25,q=0,noise=0,gain=0,shift=0}){const g=gauss(rnd(1)),refl=[],F=[];for(let t=.2;t<2.9;t+=.012+.02*Math.abs(g()))refl.push([t,g(),g()*.0005]);for(let f=.25;f<110;f+=.25)F.push(f);let p=0;const out=Array.from({length:4},()=>Array.from({length:10},(_,i)=>{const t=new Float64Array(ns),s=shift*g(),k=1+gain*g();for(const f of F){const A=(f/f0)**2*Math.exp(1-(f/f0)**2),w=2*Math.PI*f;let a=0,b=0;for(const [z,c,d] of refl){const e=c*A*(q?Math.exp(-Math.PI*f*z/q):1),at=z+d*i+s;a+=e*Math.cos(w*at);b+=e*Math.sin(w*at)}for(let j=0;j<ns;j++)t[j]+=a*Math.cos(w*j*dt)+b*Math.sin(w*j*dt)}return t.map(v=>{p+=v*v;return v*k})}));p=Math.sqrt(p/40/ns);for(const r of out)for(const t of r)for(let j=0;j<ns;j++)t[j]+=noise*p*g();return out}
const see=o=>L.measure(make(o),dt,.2,2.9),a=see({});near(a.peak,25,3);assert(a.noise<.01&&a.gain<.01&&a.shift<2e-4&&Math.abs(a.loss)<.0015);near(see({f0:40}).peak,40,6);near(1/see({q:80}).loss,80,20,'Q');near(see({noise:.5}).noise,.25,.06,'Noise');near(see({gain:.2}).gain,.2,.06,'Gain');near(see({shift:.003}).shift,.003,.001,'Shift');
assert.throws(()=>L.measure(make({}),dt,0,.2),/too short/);const w=L.pulse(Float64Array.from({length:60},(_,k)=>k>5&&k<30?1:0),2).split('|');assert.equal(w[0],'0.002');const v=w[1].split(',').map(Number);assert.equal(v.indexOf(1),v.length>>1);near(v[3],v.at(-4),1e-4);
const html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1600,height:950}}),errors=[];p.setDefaultTimeout(90000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);const calm=()=>p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);await calm();
 await p.evaluate(()=>studioEarthLibrary.build('growth-delta',{detail:'Quick',section:'convolution'}));await calm();
 await p.evaluate(()=>{const c={...D.c,...studioDataKinds.clean(),domain:'Time',dt:4,ns:900,freq:32,wave:'Ricker',qFactor:120,bandNoise:2.5,fxBandLow:8,fxBandHigh:70,fxBandSlope:-3,gainJitter:12,staticJitter:2,modelMethod:'convolution',nout:1,angleStack:'Off'};studioSections.add({n:c.nx,ns:900,step:4,t0:0,values:new Float32Array(traceBlock(c,0,c.nx))},{name:'Line 7',source:'test',domain:'Time'})});
 await p.evaluate(()=>studioEarthLibrary.build('rift-blocks',{detail:'Quick',section:'convolution'}));await calm();await p.evaluate(()=>{studioSections.open();$('rsLike').click()});await p.click('#lkFit');await p.waitForFunction(()=>studioLike.made);
 const q=await p.evaluate(()=>{const {want,now,before,set}=studioLike.made;return {want:{...want,S:0,N:0},now:{...now,S:0,N:0},before:{...before,S:0,N:0},set}});near(q.now.peak,q.want.peak,4);near(q.now.noise/q.want.noise,1,.25,'Noise of the model');near(q.set.qFactor,120,50,'Q');near(q.set.staticJitter,2,1.3,'Shifts');near(q.set.gainJitter,12,7,'Gains');assert(Math.abs(q.before.noise-q.want.noise)>4*Math.abs(q.now.noise-q.want.noise));
 await p.click('#lkUse');await p.waitForFunction(()=>!likeWindow.open);await calm();assert.deepEqual(await p.evaluate(()=>[D.c.wave,D.c.qFactor,D.c.bandNoise]),['Custom',q.set.qFactor,q.set.bandNoise]);
 const r=await p.evaluate(()=>[1,2,3].map(s=>studioLike.random(s).set.bandNoise));assert(new Set(r).size===3&&r.every(v=>Math.abs(Math.log(v/q.set.bandNoise))<.36));assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Like my data passed');

/* Automate: the script language, the measures, and runs in the page with the model back in place. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
const require=createRequire(import.meta.url),m={exports:{}};new Function('module',readFileSync(new URL('../src/automate.js',import.meta.url),'utf8'))(m);const A=m.exports;
assert.deepEqual(A.values('10 to 50 by 10'),['10','20','30','40','50']);assert.deepEqual(A.values('0 to 1 in 3'),['0','0.5','1']);assert.deepEqual(A.values('salt, delta'),['salt','delta']);
const s=A.read('# a remark\nBuild {salt, delta}\nPeak frequency {10, 20, 30} Hz\nAbsorption Q (0 = off) = 80');assert.equal(s.runs.length,6);assert.deepEqual(s.vary.map(v=>v.name),['Earth','Peak frequency']);assert.equal(s.runs[4].lines[0].text+'|'+s.runs[4].lines[1].text,'Build delta|Peak frequency 20 Hz');
assert.throws(()=>A.read('a {1 to 100 by 1}'),/list|possible/);assert.throws(()=>A.read('a {1, 2'),/brace/);assert.equal(A.read('').runs.length,0);
// A pure wave of 25 Hz: its strength, its frequency and its difference from itself and from its opposite.
const n=1001,dt=.002,w=Float32Array.from({length:n},(_,j)=>Math.sin(2*Math.PI*25*j*dt)),q=A.measure(w,1,n,dt);assert(Math.abs(q.rms-Math.SQRT1_2)<.01);assert(Math.abs(q.cycles-25)<.2);assert(Math.abs(q.events-100)<3);assert.equal(A.nrms(w,w),0);assert(Math.abs(A.nrms(w,w.map(v=>-v))-200)<1e-6);
const {chromium}=require('playwright'),html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1700,height:950}}),errors=[];p.setDefaultTimeout(90000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);await p.waitForTimeout(500);
 await p.evaluate(()=>studioAutomate.open());
 for(const [k,t] of await p.evaluate(()=>Object.entries(studioAutomate.ready))){await p.fill('#auText',t);const c=await p.evaluate(()=>studioAutomate.understand().runs.length);assert(c>1,k)}
 await p.fill('#auText','Peak frequency 20 Hz\nmake a purple cow');await p.waitForFunction(()=>/Line 2/.test(auNote.textContent));
 const before=await p.evaluate(()=>[D.c.freq,D.c.noise,D.c.qFactor]);await p.fill('#auText','Peak frequency {10, 20} Hz\nAbsorption Q (0 = off) = {0, 60}\nNo noise');await p.click('#auRun');await p.waitForFunction(()=>studioAutomate.set&&!studioAutomate.going);
 const r=await p.evaluate(()=>studioAutomate.set.runs.map(r=>({done:r.done,error:r.error,main:r.main,change:r.change,rms:r.rms})));assert.equal(r.length,4);assert(r.every(q=>q.done),JSON.stringify(r));assert.equal(r[0].change,0);assert(r.slice(1).every(q=>q.change>5));assert(r[2].main<r[0].main,'A higher frequency has a shorter cycle');assert(r[1].rms<.8*r[0].rms,'Absorption takes strength away');
 assert.deepEqual(await p.evaluate(()=>[D.c.freq,D.c.noise,D.c.qFactor]),before);await p.click('#automateWindow [data-tab=table]');assert.equal(await p.locator('#auTable tr').count(),5);await p.click('#automateWindow [data-tab=chart]');
 await p.click('#automateWindow [data-tab=pictures]');await p.locator('.auTile').nth(2).click();await p.click('#auBack');await p.waitForFunction(()=>D?.c.freq===20&&D.c.qFactor===0&&!busy);
 // Two earths, each built once, and a recording.
 await p.evaluate(()=>studioAutomate.use('Build {salt, delta}\nPeak frequency {15, 25} Hz',true));await p.waitForFunction(()=>studioAutomate.set?.runs.length===4&&studioAutomate.set.runs.every(r=>r.done||r.error)&&!studioAutomate.going);assert(await p.evaluate(()=>studioAutomate.set.runs.every(r=>r.done)),await p.evaluate(()=>studioAutomate.set.runs.map(r=>r.error).join()));
 await p.fill('#auText','');await p.click('#auRecord');await p.evaluate(()=>{freq.value=33;for(const t of ['input','change'])freq.dispatchEvent(new Event(t,{bubbles:true}))});await p.waitForFunction(()=>D?.c.freq===33&&!busy&&!liveDirty);await p.evaluate(()=>studioAutomate.open());assert.match(await p.inputValue('#auText'),/= 33$/m);
 await p.evaluate(()=>studioAssistant.window(document.querySelector('#automateWindow')));assert.match(await p.textContent('#asLog'),/runs the same steps many times/);
 assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Automate passed');

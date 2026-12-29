// Several 3D shots per run: each equals the same shot alone, source and receiver can be swapped, gathers, fold, SEG-Y and stop.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch(),p=await browser.newPage({storageState:{cookies:[],origins:[{origin:'http://localhost',localStorage:[{name:'studio-results-main',value:'off'}]}]},viewport:{width:1600,height:950}}),errors=[];
p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(60000);await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/');
const idle=async()=>{await p.waitForTimeout(300);await p.waitForFunction(()=>D&&!busy&&!liveDirty)},set=v=>p.evaluate(v=>{for(const [k,x] of Object.entries(v)){$(k).value=x;for(const t of ['input','change'])$(k).dispatchEvent(new Event(t,{bubbles:true}))}},v),run=async()=>{await p.click('#w3Run');await p.waitForFunction(()=>$('w3Stop').hidden)};
await idle();await set({dim:'3D',lx:1000,ly:800,dx:25,dy:25,structure:'Dome',relief:150,noise:0,water:0});await idle();await p.evaluate(()=>studioWaveVolume.open());assert(!await p.isVisible('#w3DX'));assert(!await p.isVisible('#w3Choice'));
const base={w3Freq:8,w3Record:.6,w3Accuracy:'Fast',w3Depth:800,w3GX:50,w3GY:50,w3SZ:30,w3RZ:30,w3X:500,w3Y:400};
await set({...base,w3NX:3,w3NY:2,w3DX:200,w3DY:200,w3Far:400});assert(await p.isVisible('#w3DX'));assert.match(await p.textContent('#w3Plan'),/6 shots/);await run();assert.match(await p.textContent('#w3Status'),/3D survey of 6 shots with \d+ traces/);
assert.equal(await p.inputValue('#w3Which'),String(await p.evaluate(()=>studioWaveVolume.result.s.filmed)));
const many=await p.evaluate(()=>{
 const {s,records,done,frames}=studioWaveVolume.result,ns=s.plan.ns,ny=s.ry.length,find=(q)=>s.rx.indexOf(q.x)*ny+s.ry.indexOf(q.y),trace=(k,r)=>{const i=s.live[k].indexOf(r);return i<0?null:records[k].subarray(i*ns,(i+1)*ns)},far=(u,v)=>{let e=0,q=0;u.forEach((x,i)=>{e+=(x-v[i])**2;q+=x*x});return Math.sqrt(e/q)};window.firstRun=studioWaveVolume.result;
 // Shots 0 and 3 see each other: same trace with source and receiver swapped.
 const swap=far(trace(0,find(s.shots[3])),trace(3,find(s.shots[0]))),offsets=s.live.every((a,k)=>[...a].every(r=>Math.hypot((s.rx[Math.floor(r/ny)]-s.shots[k].x)*s.plan.hx,(s.ry[r%ny]-s.shots[k].y)*s.plan.hy)<=400.001));
 return {done,swap,offsets,frames:frames.length,teams:s.teams,traces:s.traces,filmed:s.filmed,shots:s.shots.map(q=>[q.x*s.plan.hx,q.y*s.plan.hy])};
});
assert.equal(many.done,6);assert(many.offsets);assert(many.frames>40);assert.deepEqual(many.shots[0],[300,300]);assert.deepEqual(many.shots[5],[700,500]);assert(many.swap<.02,'swap '+many.swap);console.log('Source and receiver swapped',many.swap.toExponential(1),'on',many.teams,'teams');
// Views: another shot, a receiver gather with six traces, and the fold, whose sum is the number of traces.
assert(await p.isVisible('#w3Choice'));await p.selectOption('#w3Which','0');const look=()=>p.evaluate(()=>['w3InX','w3Slice'].map(id=>$(id).toDataURL().length).join()),one=await look();await p.selectOption('#w3Sort','receiver');const two=await look();assert.notEqual(one,two);await p.locator('#w3InX').hover({position:{x:200,y:80}});assert.match(await p.textContent('#w3Read'),/^Shot at X/);
await p.selectOption('#w3Map','fold');assert.notEqual(await look(),two);await p.locator('#w3Slice').hover({position:{x:200,y:80}});assert.match(await p.textContent('#w3Read'),/fold \d+$/);await p.selectOption('#w3Sort','shot');await p.selectOption('#w3Map','slice');
const wait=p.waitForEvent('download');await p.click('#w3Segy');const sgy=await readFile(await (await wait).path()),ns=sgy.readUInt16BE(3220),size=240+4*ns,at=(i,o)=>sgy.readInt32BE(3600+i*size+o);assert.equal(sgy.length,3600+many.traces*size);assert.equal(at(many.traces-1,0),many.traces);assert.equal(at(0,8),1);assert.equal(at(many.traces-1,8),6);
for(let i=0;i<many.traces;i+=97)assert(Math.abs(Math.hypot(at(i,72)-at(i,80),at(i,76)-at(i,84))/100-at(i,36))<1.1,'offset of trace '+i);
// The last shot alone, recorded by the same receivers.
await set({w3NX:1,w3NY:1,w3X:700,w3Y:500});await run();assert(!await p.isVisible('#w3Choice'));
const alone=await p.evaluate(()=>{const a=firstRun,b=studioWaveVolume.result,ns=a.s.plan.ns,at=(r,k,x,y)=>{const i=r.s.rx.indexOf(x),j=r.s.ry.indexOf(y),n=i<0||j<0?-1:r.s.live[k].indexOf(i*r.s.ry.length+j);return n<0?null:r.records[k].subarray(n*ns,(n+1)*ns)};let e=0,q=0,n=0;for(const x of a.s.rx)for(const y of a.s.ry){const u=at(a,5,x,y),v=at(b,0,x,y);if(!u||!v)continue;n++;u.forEach((w,i)=>{e+=(w-v[i])**2;q+=w*w})}return {n,far:Math.sqrt(e/q)}});assert(alone.n>50&&alone.far<1e-5,JSON.stringify(alone));
// Checks, and a stop that keeps the finished shots.
await set({w3NX:5,w3DX:400,w3X:500});assert.match(await p.textContent('#w3Status'),/outside the model area/);await set({w3NX:3,w3DX:2});assert.match(await p.textContent('#w3Status'),/same grid node/);
await set({w3NX:8,w3NY:4,w3DX:100,w3DY:100,w3Far:'',w3Freq:10});await p.click('#w3Run');await p.waitForFunction(()=>studioWaveVolume.result?.s.shots.length===32&&studioWaveVolume.result.done>0);await p.click('#w3Stop');assert.match(await p.textContent('#w3Status'),/^Stopped\. \d+ of 32 shots are kept\./);assert(await p.isEnabled('#w3Segy'));const kept=await p.evaluate(()=>[studioWaveVolume.result.done,studioWaveVolume.result.records.filter(Boolean).length,[...$('w3Which').options].filter(o=>!o.disabled).length]);assert(kept[0]>0&&kept[0]<32&&kept.every(v=>v===kept[0]),kept.join());
assert.deepEqual(errors,[]);await browser.close();console.log('3D shots passed');

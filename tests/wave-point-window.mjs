// Point source in the 2D wave window: amplitudes of the direct wave, runs in the plan, film, SEG-Y and where the choice is offered.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch(),p=await browser.newPage({viewport:{width:1500,height:950}}),errors=[];
p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(60000);await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/');
const idle=async()=>{await p.waitForTimeout(400);await p.waitForFunction(()=>D&&!busy&&!liveDirty)},set=v=>p.evaluate(v=>{for(const [k,x] of Object.entries(v)){const e=$(k);if(e.type==='checkbox')e.checked=x;else e.value=x;for(const t of ['input','change'])e.dispatchEvent(new Event(t,{bubbles:true}))}},v);
const run=async()=>{await p.click('#waveRun');await p.waitForFunction(()=>$('waveProgress').hidden);assert.match(await p.textContent('#waveStatus'),/^Complete/);const w=p.waitForEvent('download');await p.click('#waveExport');return readFile(await (await w).path())};
await idle();await set({lx:2400,structure:'Flat layers',water:0});await idle();await p.evaluate(()=>$('wsWave').click());await p.waitForTimeout(300);
await set({waveFreq:6,waveRecord:1,waveSide:200,waveShots:2,waveStep:200,waveX:400,waveSZ:300,waveRZ:300,waveFree:false,waveDevice:'CPU'});
const text=b=>b.subarray(0,3200).toString('latin1'),traces=b=>{const ns=b.readUInt16BE(3220),size=240+4*ns,out=[];for(let o=3600;o<b.length;o+=size){let e=0;for(let i=0;i<ns;i++)e=Math.max(e,Math.abs(b.readFloatBE(o+240+4*i)));out.push({ffid:b.readInt32BE(o+8),offset:Math.abs(b.readInt32BE(o+36)),peak:e})}return out};
assert.doesNotMatch(await p.textContent('#wavePlanText'),/point source/);const line=await run(),film=()=>p.evaluate(()=>{const c=$('waveMovie'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;return Array.from(d.filter((_,i)=>i%37===0))});assert.doesNotMatch(text(line),/POINT SOURCE/);const before=await film();
await set({waveShape:'point'});assert.match(await p.textContent('#wavePlanText'),/ [5-9] runs per shot for the point source/);assert.match(await p.textContent('#waveNote'),/spread in 3D/);const point=await run();assert.match(text(point),/POINT SOURCE WITH 3D SPREADING/);
// Along the layer of the shot the line source falls with the square root of the distance less than the point source.
const a=traces(line),b=traces(point);assert.equal(a.length,b.length);for(const ffid of [1,2]){const at=(list,x)=>list.filter(q=>q.ffid===ffid).reduce((m,q)=>Math.abs(q.offset-x)<Math.abs(m.offset-x)?q:m),[n,f]=[300,1200],extra=(at(a,f).peak/at(a,n).peak)/(at(b,f).peak/at(b,n).peak),want=Math.sqrt(at(b,f).offset/at(b,n).offset);console.log('Shot '+ffid+': extra decay '+extra.toFixed(3)+', expected about '+want.toFixed(3));assert(Math.abs(extra/want-1)<.12)}
const after=await film();assert(after.some((v,i)=>Math.abs(v-before[i])>20),'film');
// Elastic waves: the same choice, a force in newtons, and three components.
await set({wavePhysics:'elastic',waveSource:'force',waveFreq:3,waveRecord:.6,waveShots:1,waveSide:100});assert.match(await p.textContent('#wavePlanText'),/ [5-9] runs per shot for the point source/);assert.match(await p.textContent('#waveNote'),/spread in 3D/);const force=await run();assert.match(text(force),/RUNS IN 2D \/ VERTICAL FORCE 1 N /);assert.match(text(force),/POINT SOURCE WITH 3D SPREADING/);assert(traces(force).every(q=>q.peak>0));
// Attenuation, zero offset and rays do not offer it.
await set({waveQ:'velocity'});assert(!await p.isVisible('#waveShape'));assert.doesNotMatch(await p.textContent('#wavePlanText'),/point source/);await set({waveQ:'off'});await set({wavePhysics:'acoustic',waveMode:'zero'});assert(!await p.isVisible('#waveShape'));await set({waveMode:'rays'});assert(!await p.isVisible('#waveShape'));await set({waveMode:'shot'});assert(await p.isVisible('#waveShape'));
assert.deepEqual(errors,[]);await browser.close();console.log('Point source window passed');

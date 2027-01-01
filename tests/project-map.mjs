/* The project map: states after a change of the model, what belongs together, and the update of all that is old. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1500,height:900}}),errors=[];p.setDefaultTimeout(40000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);
 const set=(id,v)=>p.evaluate(([id,v])=>{const n=$(id);n.value=v;n.dispatchEvent(new Event('change',{bubbles:true}))},[id,v]),state=k=>p.evaluate(k=>studioMap.state(k),k);
 assert.deepEqual([await state('section'),await state('shots'),await state('wells')],['ready','none','none']);
 await p.evaluate(()=>{studioWaves.change('line');studioWaves.open()});await set('waveFreq','4');await p.click('#waveRun');await p.waitForFunction(()=>!studioWaveLab.busy&&studioMap.state('shots')==='ready');
 await p.evaluate(()=>studioOutputs.open());await set('osMethod','convolution');await p.click('#osRun');await p.waitForFunction(()=>!studioOutputs.working&&studioMap.state('outputs')==='ready');
 await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close()});await set('freq','28');await p.waitForFunction(()=>D?.c.freq===28&&!busy&&!liveDirty);assert.deepEqual(await p.evaluate(()=>studioMap.stale()),['shots','outputs']);
 await p.evaluate(()=>studioMap.open());await p.waitForFunction(()=>pmAll.textContent==='Update 2 results');await p.hover('[data-node=shots]');assert(!await p.locator('[data-node=earth]').evaluate(n=>n.classList.contains('pmDim')));assert(await p.locator('[data-node=line]').evaluate(n=>n.classList.contains('pmDim')));
 await p.click('#pmAll');await p.waitForFunction(()=>!studioMap.going&&!studioMap.stale().length);assert.equal(await p.evaluate(()=>waveFreq.value),'4');assert(await p.evaluate(()=>mapWindow.open&&pmAll.disabled));
 await p.evaluate(async()=>{mapWindow.close();studioQuakes.make();await studioBlend.make({set:'guns'});for(const d of document.querySelectorAll('dialog[open]'))d.close()});await set('freq','32');await p.waitForFunction(()=>D?.c.freq===32&&!busy&&!liveDirty);assert.deepEqual(await p.evaluate(()=>studioMap.stale()),['shots','outputs','blend','quakes']);await p.evaluate(()=>studioMap.open());await p.click('[data-node=blend] .pmRun');await p.waitForFunction(()=>!studioMap.going&&studioMap.state('blend')==='ready');await p.click('[data-node=quakes] .pmRun');await p.waitForFunction(()=>!studioMap.going&&studioMap.state('quakes')==='ready');
 await p.click('[data-node=report] .pmOpen');await p.waitForFunction(()=>[...document.querySelectorAll('dialog[open]')].some(d=>/^Report/.test(d.querySelector('strong')?.textContent||'')));assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Project map passed');

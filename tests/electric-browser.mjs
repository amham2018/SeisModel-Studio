/* The window of the electrical surveys: an oil sand below 1000 m of water, with and without it, and the files. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1500,height:900}}),errors=[];p.setDefaultTimeout(60000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);
 const ready=async()=>{await p.waitForFunction(()=>studioElectric.run&&!$('elRun').disabled);return p.evaluate(()=>$('elTold').textContent)};
 await p.evaluate(async()=>{studioAssistant.show(true);await studioAssistant.ask('Flat layers in 1000 m of water');await studioAssistant.ask('Add an oil sand 100 m thick and 5 km wide at 5 km, 2000 m deep');studioAssistant.show(false)});await p.waitForFunction(()=>D?.c.importGrid&&!busy&&!liveDirty);
 await p.evaluate(()=>studioElectric.open());const note=await ready();assert.match(note,/The oil sand changes .* by up to \d/);
 const r=await p.evaluate(()=>{const r=studioElectric.run,mid=r.places.reduce((b,q,i)=>Math.abs(q.x-5000)<Math.abs(r.places[b].x-5000)?i:b,0),size=v=>Math.hypot(v[0],v[1]);return {n:r.places.length,over:size(r.lines[0][mid][22])/size(r.lines[1][mid][22]),away:size(r.lines[0][0][22])/size(r.lines[1][0][22]),side:r.sounds[0].te[0][0].phase,edi:studioElectric.edi(5)}});
 assert(r.n===45&&r.over>1.08&&Math.abs(r.away-1)<1e-6,JSON.stringify(r).slice(0,200));assert(r.side>20&&r.side<80);assert.match(r.edi,/^>HEAD[\s\S]*>FREQ \/\/16[\s\S]*>ZYXI[\s\S]*>END\n$/);
 for(const t of ['mt','source','rocks','earth']){await p.evaluate(t=>studioElectric.pick(t),t);await p.waitForTimeout(150)}assert.equal(await p.locator('#electricWindowStatus.skBad').count(),0);
 await p.evaluate(()=>studioElectric.pick('rocks'));const field=p.getByLabel('Resistivity of oil sand');await field.fill('200');await field.press('Tab');await p.waitForFunction(()=>$('elRun').disabled);await ready();assert(await p.evaluate(()=>{const r=studioElectric.run;return r.ohm.includes(200)}));
 // On land there is no source on the sea bed.
 await p.evaluate(()=>{electricWindow.close();return studioAssistant.ask('Flat layers in 0 m of water')});await p.waitForFunction(()=>D&&!busy&&!liveDirty&&!D.c.importGrid);await p.evaluate(()=>studioElectric.open());assert.match(await ready(),/needs at least 50 m of water/);assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Electrical surveys window passed');

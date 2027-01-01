/* "Can I see it?": the questions, the physics of a thin bed, and the answer in the program. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const r=createRequire(import.meta.url),x=r('../src/earth-models.js'),M=x.earthModels||x,Q=r('../src/what-if.js')(r('../src/earth-words.js')(M),M),ask=t=>{const q=Q.read(t);return q&&[q.kind,q.hz,q.step.rock,q.step.h??null,q.step.z??null]};
assert.deepEqual(['Can I see a 20 m gas sand 1800 m deep?','How thin can an oil sand be to be seen?','What frequency do I need to see a 10 m coal seam 1200 m deep?','is a 30 m thick oil sand visible at 25 Hz?','Would a CO2 sand 40 m thick be detected?','can you help me?','Can I see the seabed?','add a gas sand'].map(ask),[['see',null,'Gas sand',20,1800],['thin',null,'Oil sand',null,null],['frequency',null,'Coal',10,1200],['see',25,'Oil sand',30,null],['see',null,'CO2 sand',40,null],null,null,null]);
// One bed in uniform rock: far below the tuning thickness the change grows with the thickness, and the largest is at 0.39 of a period both ways.
const nz=1201,g={nx:3,ny:1,nz,dx:100,dy:100,dz:2,values:new Float32Array(3*nz).fill(3000),vsValues:new Float32Array(3*nz).fill(1500),rhoValues:new Float32Array(3*nz).fill(2.3),rocks:new Uint8Array(3*nz).fill(M.rocks.indexOf('Shale'))};
const c=Q.column(g,{do:'body',rock:'Coal',shape:'layer',z:1200,h:2}),f=30,w=Q.weigh(c,f,0),w2=Q.weigh(Q.column(g,{do:'body',rock:'Coal',shape:'layer',z:1200,h:4}),f,0);assert(Math.abs(c.thick-2)<.51);assert(Math.abs(w2.change/w.change-2)<.1,'Growth '+w2.change/w.change);let best=0,at=0;for(let h=4;h<60;h+=1){const k=Q.column(g,{do:'body',rock:'Coal',shape:'layer',z:1200,h}),v=Q.weigh(k,f,0).change;if(v>best){best=v;at=k.thick}}assert(Math.abs(at/(Math.sqrt(6)/(2*Math.PI)/f/2*c.vp)-1)<.1,'Tuning '+at);assert(w.seen);
assert(!Q.weigh(c,f,90).seen);const before=g.values.slice();Q.judge(g,Q.read('Can I see a 20 m gas sand 1800 m deep?'),{hz:30,noise:5});assert.deepEqual(g.values,before);
const html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1500,height:900}}),errors=[];p.setDefaultTimeout(30000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);const say=t=>p.evaluate(async t=>{studioAssistant.show(true);await studioAssistant.ask(t);return document.querySelector('#asLog .asSay:last-child').textContent},t);
 await say('Flat layers in 500 m of water');const a=await say('Can I see a 20 m gas sand 1500 m deep?');assert.match(a,/^Yes\..*a gas sand of 20 m/);assert.match(a,/source on the sea bed/);assert(await p.locator('#asLog .asTrace').isVisible());assert(await p.evaluate(()=>!D.c.importGrid));assert.match(await say('How thin can a gas sand be 1500 m deep?'),/can be seen when it is about \d/);assert.match(await say('What frequency do I need to see a 5 m shale bed 1500 m deep?'),/Hz/);
 await say('Can I see a 20 m gas sand 1500 m deep?');await p.getByRole('button',{name:'Put it in my model'}).last().click();await p.waitForFunction(()=>D?.c.importGrid&&!busy);assert(await p.evaluate(()=>D.c.importGrid.rocks.includes(earthModels.rocks.indexOf('Gas sand'))));assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('What if passed');

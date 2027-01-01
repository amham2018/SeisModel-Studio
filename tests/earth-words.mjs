/* Changes of the earth in words: what is read, what is drawn, and the same in the program. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
const require=createRequire(import.meta.url),E=require('../src/earth-models.js'),W=require('../src/earth-words.js')(E),R=n=>E.rocks.indexOf(n);
const gas=W.read('add a gas sand 60 m thick at 4 km');assert.deepEqual([gas.rock,gas.shape,gas.h,gas.x,gas.unknown],['Gas sand','lens',60,4000,'']);const more=W.read('1800 m deep',gas);assert(more.more);assert.equal(more.z,1800);
assert.deepEqual([W.read('turn the gas sand into sand')].map(s=>[s.do,s.from,s.to]),[['swap','Gas sand','Sand']]);assert.equal(W.read('make the shale 5 % slower').by,-5);assert.equal(W.read('add 10 % noise'),null);assert.equal(W.read('add a purple cow'),null);assert.match(W.read('add a salt dome above the moon').unknown,/moon/);assert.equal(W.read('insert a salt canopy 3 km wide at 5 km, 1200 m deep').w,3000);
// A box of shale under 200 m of water.
const grid=(ny=1)=>{const g={nx:101,ny,nz:201,dx:50,dy:50,dz:10},n=g.nx*ny*g.nz;Object.assign(g,{values:new Float32Array(n).fill(2500),vsValues:new Float32Array(n).fill(1000),rhoValues:new Float32Array(n).fill(2.2),rocks:new Uint8Array(n).fill(1)});for(let i=0;i<g.nx*ny;i++)for(let j=0;j<20;j++){const k=i*g.nz+j;g.values[k]=1500;g.vsValues[k]=0;g.rocks[k]=0}return g},at=(g,x,z,y=0)=>g.rocks[(y*g.nx+x)*g.nz+z];
let g=grid();W.put(g,{...gas,x:2500,z:1000});assert.equal(at(g,50,100),R('Gas sand'));assert.equal(at(g,50,104),1);assert.equal(at(g,20,100),1);const thick=Array.from({length:g.nz},(_,j)=>at(g,50,j)).filter(r=>r===R('Gas sand')).length;assert.equal(thick,6);
g=grid();W.put(g,W.read('put a salt dome 1 km wide at 2.5 km'));assert.equal(at(g,50,199),R('Salt'));assert.equal(at(g,50,30),1);assert.equal(at(g,5,199),1);assert(W.put(g,W.read('replace the salt with shale'))>100);assert(!g.rocks.includes(R('Salt')));
g=grid();W.put(g,W.read('add a layer of chalk 100 m thick at a depth of 900 m'));for(const x of [0,40,100])assert.equal(at(g,x,90),R('Chalk'));W.put(g,W.read('add a reef at the left, 50 m deep'));assert.equal(at(g,25,10),0,'Water stays');
g=grid(41);W.put(g,{...W.read('add a gas sand 1 km wide at 2.5 km, 1000 m deep'),h:80},20);assert.equal(at(g,50,100,20),R('Gas sand'));assert.equal(at(g,50,100,0),1);for(const t of ['salt dome','sand channel','sill','dyke','gas cloud','cavern','ore body','pluton','reef','coal seam'])assert(W.put(grid(11),W.read('add a '+t),5)>20,t);
assert.throws(()=>W.put(grid(),W.read('add a reef at 30 km')),/5 km long/);assert(W.put(grid(),W.read('make the shale 5 % faster'))>1e4);
console.log('Words and bodies passed');
const {chromium}=require('playwright'),html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1700,height:950}}),errors=[];p.setDefaultTimeout(90000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);await p.waitForTimeout(500);
 const ask=t=>p.evaluate(t=>{studioAssistant.show(true);return studioAssistant.ask(t)},t),rock=(x,z)=>p.evaluate(([x,z])=>{const g=D.c.importGrid;return earthModels.rocks[g.rocks[Math.round(x/g.dx)*g.nz+Math.round(z/g.dz)]]},[x,z]);
 await ask('Add a gas sand 120 m thick at 3 km, 1500 m deep');await p.waitForFunction(()=>/changed/.test(D?.c.importGrid?.name));assert.equal(await rock(3000,1500),'Gas sand');assert.equal(await rock(8000,1500),'Unnamed rock');
 await ask('Turn the gas sand into oil sand');assert.equal(await rock(3000,1500),'Oil sand');await ask('Replace the coal with sand');assert.match(await p.textContent('#asLog'),/has no coal/);
 assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Earth in words passed');

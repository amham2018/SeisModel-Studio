// S velocity of the rock: slow in soft beds for new models, one ratio for projects made before the setting.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const html=await readFile(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1500,height:900}}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);const ready=()=>p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);await ready();
 const vs=()=>p.evaluate(()=>D.c.layers.map(a=>[a[1],a[3]])),near=(a,b)=>assert(Math.abs(a-b)<1e-6*b,a+' against '+b);
 // The mudrock line, with its two ends.
 assert.deepEqual(await p.evaluate(()=>[1500,2500,6000,340].map(rockShear)),[250,.862*2500-1172,6000/1.7,340/1.7]);
 for(const [v,s] of await vs())near(s,Math.min(v/1.7,Math.max(250,.862*v-1172)));
 assert.equal(await p.evaluate(()=>geologyHistory.scene(D.c).shear(2500)),.862*2500-1172);
 const text=await p.evaluate(()=>studioProjects.capture()),load=async t=>{await p.evaluate(()=>{window.loaded=null;document.addEventListener('seismodel-project-load',e=>{window.loaded=e.detail},{once:true})});await p.locator('#file').setInputFiles({name:'project.json',mimeType:'application/json',buffer:Buffer.from(t)});await p.waitForFunction(()=>window.loaded);assert((await p.evaluate(()=>window.loaded.ok)));await p.evaluate(()=>{if(!D)$('run').click()});await ready()};
 // A project from before the setting.
 const old=JSON.parse(text);assert.equal(old.vsRule,'rock');delete old.vsRule;old.layers=old.layers.map(a=>a.slice(0,3));await load(JSON.stringify(old));assert.equal(await p.inputValue('#vsRule'),'ratio');for(const [v,s] of await vs())near(s,v/1.8);
 await load(text);assert.equal(await p.inputValue('#vsRule'),'rock');for(const [v,s] of await vs())near(s,Math.min(v/1.7,Math.max(250,.862*v-1172)));
 assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('S velocity rule passed');

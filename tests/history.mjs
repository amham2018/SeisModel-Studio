/* The history of the model: names, jumps, changed earths without a file, and the grid of yesterday. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const c=await browser.newContext({viewport:{width:1500,height:900}}),url='http://localhost:'+server.address().port;let p=await c.newPage();const errors=[],open=async()=>{p.setDefaultTimeout(30000);p.on('pageerror',e=>errors.push(e.message));await p.goto(url);await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);await p.waitForTimeout(500)};await open();
 const quiet=async()=>{await p.waitForTimeout(600);await p.waitForFunction(()=>D&&!busy&&!liveDirty)},names=()=>p.evaluate(()=>studioHistory.names()),ask=t=>p.evaluate(t=>{studioAssistant.show(true);return studioAssistant.ask(t)},t);
 await p.evaluate(()=>{freq.value=30;freq.dispatchEvent(new Event('change',{bubbles:true}))});await quiet();await ask('Put a salt dome 2 km wide at 6 km');await quiet();await ask('Add a gas sand 120 m thick at 2.5 km, 1500 m deep');await quiet();
 let n=await names();assert.match(n[1],/^Dominant frequency 30/);assert.match(n.at(-2),/^Add a salt dome/);assert.match(n.at(-1),/^Add a gas sand/);
 await p.evaluate(()=>studioHistory.toggle());await p.waitForFunction(()=>document.querySelectorAll('#hyList li').length>=4);const all=n.length,at=i=>p.locator('#hyList button').nth(i).click(),grid=()=>p.evaluate(()=>{const g=D.c.importGrid;return g?[earthModels.rocks.indexOf('Salt'),earthModels.rocks.indexOf('Gas sand')].map(r=>g.rocks.includes(r)):null});
 await at(all-2);await p.waitForFunction(()=>document.querySelector('#hyList [aria-current]')&&!busy);await quiet();assert.deepEqual(await grid(),[true,false]);assert.equal(await p.evaluate(()=>document.querySelector('dialog[open]')),null);
 await at(0);await p.waitForFunction(()=>freq.value==='20'&&D&&!busy&&!D.c.importGrid);await quiet();assert.equal((await names()).length,all);
 await at(all-1);await p.waitForFunction(()=>D?.c.importGrid&&!busy);await quiet();assert.deepEqual(await grid(),[true,true]);assert.equal((await names()).length,all);assert.deepEqual(await names(),n);
 // The next day: the same project text finds its grid on the disk.
 const text=await p.evaluate(()=>studioProjects.capture());await p.evaluate(async()=>{for(let i=0;i<100;i++){try{const d=await (await navigator.storage.getDirectory()).getDirectoryHandle('seismodel-grids');await (await d.getFileHandle(D.c.importGrid.stamp+'.pack')).getFile();return}catch{await new Promise(r=>setTimeout(r,100))}}throw Error('No grid on disk')});await p.close();p=await c.newPage();await open();assert(await p.evaluate(t=>studioApplyProject(t,{history:true}),text));await p.waitForFunction(()=>D?.c.importGrid&&!busy);assert.deepEqual(await grid(),[true,true]);
 assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('History passed');

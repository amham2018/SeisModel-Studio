/* Notes on the sections: drawn, written, moved with the ground, undone, and kept in the project. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1700,height:950}}),errors=[];p.setDefaultTimeout(30000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);await p.waitForTimeout(500);
 await p.keyboard.press('n');await p.waitForSelector('.pro-notes:not([hidden])');const b=await p.locator('#view').boundingBox(),drag=async(x0,y0,x1,y1)=>{await p.mouse.move(b.x+x0*b.width,b.y+y0*b.height);await p.mouse.down();await p.mouse.move(b.x+x1*b.width,b.y+y1*b.height,{steps:4});await p.mouse.up()},list=()=>p.evaluate(()=>studioNotes.list.map(n=>({...n})));
 await drag(.3,.3,.45,.5);await p.keyboard.type('Top <salt>');await p.keyboard.press('Enter');let [a]=await list();assert.equal(a.text,'Top <salt>');assert(a.x1>a.x0&&a.z1>a.z0);assert.equal(await p.locator('.pro-noted text').textContent(),'Top <salt>');
 // Its end is pulled, then the whole of it is moved by its words.
 await drag(.45,.5,.55,.6);let [c]=await list();assert(c.x0===a.x0&&c.x1>a.x1);const t=await p.locator('.pro-noted text').boundingBox();await p.mouse.move(t.x+20,t.y+8);await p.mouse.down();await p.mouse.move(t.x+60,t.y+38,{steps:3});await p.mouse.up();const [d]=await list();assert(d.x0>c.x0&&Math.abs((d.x1-d.x0)-(c.x1-c.x0))<1e-6);
 await p.waitForTimeout(700);const text=await p.evaluate(()=>studioProjects.capture());assert.equal(JSON.parse(text).notes.length,1);await p.keyboard.press('Delete');assert.equal((await list()).length,0);await p.waitForTimeout(700);await p.evaluate(()=>studioProjects.undo());await p.waitForFunction(()=>studioNotes.list.length===1);
 await p.evaluate(()=>studioNotes.restore([]));assert(await p.evaluate(t=>studioApplyProject(t,{history:true}),text));await p.waitForFunction(()=>studioNotes.list.length===1&&!busy);assert.equal(await p.evaluate(()=>{try{studioNotes.validate([{on:'seismic',kind:'arrow',tone:'red',text:'',x0:0,x1:0,z0:0,z1:0}]);return ''}catch(e){return e.message}}),'The notes of this project cannot be read.');
 await p.keyboard.press('v');assert(await p.locator('.pro-notes').isHidden());assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Notes passed');

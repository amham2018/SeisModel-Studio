/* Send to: a saved or shown result goes into the other tools, and a velocity becomes the model. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1700,height:950}}),errors=[];p.setDefaultTimeout(30000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);await p.waitForFunction(()=>studioStore.list.length>=2);
 const way=async t=>{await p.locator('#snWays button',{has:p.locator('b',{hasText:new RegExp('^'+t+'$')})}).click()},close=()=>p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close()});
 // The line of the model, from the menu of the section.
 await p.click('#view',{button:'right',position:{x:150,y:150}});await p.getByRole('menuitem',{name:'Send this section to…'}).click();await p.waitForFunction(()=>sendWindow.open);await way('Real sections');await p.waitForFunction(()=>realWindow.open);
 let q=await p.evaluate(()=>{const s=studioSections.list[0],d=studioSections.data(s);return [studioSections.list.length,d.n===D.c.nx,d.ns===D.c.ns,d.values[40*d.ns+200]===D.arr[40*d.ns+200],s.domain,s.place.spacing===D.c.dx]});assert.deepEqual(q,[1,true,true,true,'Depth',true]);await close();
 // Sent twice, it is there once.
 await p.evaluate(()=>studioSend.shown());await p.waitForFunction(()=>sendWindow.open);await way('Neural networks');await p.waitForFunction(()=>/^real:/.test(nnFrom.value));assert.equal(await p.evaluate(()=>studioSections.list.length),1);await close();
 // A saved result, and its spectrum and figure.
 const item=f=>p.evaluate(async f=>{await studioSend.stored(studioStore.list.find(i=>i.folder===f))},f);
 await item('seismic');await way('Spectrum');await p.waitForFunction(()=>spectrumWindow.matches(':popover-open')&&studioSpectrum.curves.length>0);await close();await item('seismic');await way('Figure for a paper');await p.waitForFunction(()=>studioFigure.items.length===1);await close();
 // A velocity becomes the earth.
 const v=await p.evaluate(async()=>{const it=studioStore.list.find(i=>i.folder==='velocity'),a=await studioStore.section(it,0);return [it.n,it.rows,a[50*it.rows+150]]});await item('velocity');assert.equal(await p.locator('#snWays button').count(),4);await way('My model');await p.waitForFunction(()=>D?.c.importGrid&&!busy);
 assert.deepEqual(await p.evaluate(()=>{const g=D.c.importGrid;return [g.nx,g.nz,g.values[50*g.nz+150]]}),v);
 assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Send to passed');

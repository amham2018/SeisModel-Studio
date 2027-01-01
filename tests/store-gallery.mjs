/* The gallery of saved data: pictures, comparison, SEG-Y and the way back to the model. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1700,height:950}}),errors=[];p.setDefaultTimeout(30000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);
 const count=n=>p.waitForFunction(n=>studioStore.list.filter(i=>i.folder==='seismic').length>=n,n);await count(1);
 await p.evaluate(()=>{freq.value=35;freq.dispatchEvent(new Event('change',{bubbles:true}))});await count(2);
 await p.evaluate(()=>studioGallery.open('seismic'));await p.waitForFunction(()=>document.querySelectorAll('.gaTile[data-done]').length===2);assert(await p.isDisabled('#gaOpen'));
 const ids=await p.evaluate(()=>studioStore.list.filter(i=>i.folder==='seismic').map(i=>i.id));
 // The same section does not differ from itself, and the other one does.
 await p.evaluate(id=>studioGallery.compare([id,id]),ids[0]);await p.waitForFunction(()=>/Difference/.test(gaText.textContent));assert.match(await p.textContent('#gaText'),/: 0 %/);await p.evaluate(()=>{studioGallery.box.close()});
 await p.evaluate(l=>studioGallery.compare(l),ids);await p.waitForFunction(()=>studioGallery.held?.l[1].id!==studioGallery.held?.l[0].id);const v=Number((await p.textContent('#gaText')).match(/: ([\d.]+) %/)[1]);assert(v>20&&v<200);
 for(const how of ['rest','swipe','side'])await p.selectOption('#gaHow',how);assert.equal(await p.locator('#gaCompare canvas').count(),2);
 // SEG-Y: size, interval, format and one sample.
 const s=await p.evaluate(async id=>{const it=studioStore.list.find(i=>i.id===id),a=await studioStore.section(it,0),b=studioGallery.segyOf(a,it),v=new DataView(b.buffer),o=3600+5*(240+4*it.rows);return {size:b.length,want:3600+it.n*(240+4*it.rows),dt:v.getInt16(3216),step:1000*(it.z[1]-it.z[0])/(it.rows-1),code:v.getInt16(3224),cdp:v.getInt32(o+20),same:v.getFloat32(o+240+40)===a[5*it.rows+10]}},ids[0]);assert.equal(s.size,s.want);assert(Math.abs(s.dt-s.step)<1);assert.deepEqual([s.code,s.cdp,s.same],[5,6,true]);
 // Back to the first model.
 await p.evaluate(id=>{studioGallery.choose([id])},ids[0]);assert.equal(await p.inputValue('#freq'),'35');await p.click('#gaModel');await p.waitForFunction(()=>freq.value==='20'&&D&&!busy);assert(await p.evaluate(()=>!galleryWindow.open));
 assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Gallery passed');

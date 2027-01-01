// Kept data: stored on disk, listed in folders in the 3D view, shown together, read again after a reload and deleted on request.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const html=await readFile(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1500,height:950}}),errors=[];p.setDefaultTimeout(30000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());const go='http://localhost:'+server.address().port,up=()=>p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty&&window.studioStore);await p.goto(go);await up();
 // A model that rests is kept: its seismic and its earth, with the same numbers.
 await p.waitForFunction(()=>studioStore.list.length===2);assert.deepEqual(await p.evaluate(()=>studioStore.list.map(i=>i.folder).sort()),['seismic','velocity']);assert(await p.evaluate(()=>studioStore.disk));
 assert.equal(await p.evaluate(async()=>{const it=studioStore.list.find(i=>i.folder==='seismic'),a=await studioStore.section(it);let e=a.length===D.c.nx*D.c.ns?0:1;for(let i=0;i<a.length;i++)e=Math.max(e,Math.abs(a[i]-D.arr[i]));return e}),0);
 // The same model is not kept twice.
 await p.evaluate(()=>document.dispatchEvent(new Event('seismodel-generated')));await p.waitForTimeout(3600);assert.equal(await p.evaluate(()=>studioStore.list.length),2);
 // A run with its panel, and a small volume of which one line is read.
 await p.evaluate(async()=>{studioStore.result('wave',[{title:'Shot',w:60,h:80,get:(i,j)=>i===j?1:0,x:i=>i*100,y:j=>j*10,xlabel:'Distance (m)',ylabel:'Time (ms)',lo:-1,hi:1}]);const a=new Float32Array(5*4*10).map((_,i)=>Math.floor(i/40)+1);await studioStore.add({folder:'image',name:'Cube',earth:'x',n:4,rows:10,lines:5,x:[0,300],y:[0,400],z:[0,90],unit:'m'},a)});
 await p.waitForFunction(()=>studioStore.list.length===4);assert.deepEqual(await p.evaluate(async()=>{const it=studioStore.list.find(i=>i.name==='Cube'),a=await studioStore.section(it,3);return [a.length,a[0],a[39]]}),[40,4,4]);
 // All at once in the 3D view.
 await p.evaluate(()=>studioSpace.open('space'));await p.waitForTimeout(800);assert.equal(await p.locator('.kept').count(),4);
 for(const d of await p.locator('.kept').all()){if(await d.getAttribute('open')===null)await d.locator('summary').click();await p.waitForTimeout(100)}
 for(let i=0;i<4;i++){await p.locator('.kept input[type=checkbox]').nth(i).check();await p.waitForTimeout(250)}
 await p.waitForFunction(()=>[...studioSpace.view.scene.items.keys()].filter(k=>studioStore.list.some(i=>k==='kept/'+i.id)).length>=4).catch(async e=>{throw Error(e.message+' '+await p.evaluate(()=>JSON.stringify({drawn:[...studioSpace.view.scene.items.keys()],list:studioStore.list.map(i=>[i.id,i.folder,i.name,i.show]),boxes:[...document.querySelectorAll('.kept input[type=checkbox]')].map(b=>b.checked),busy,status:$('status').textContent})))});assert(await p.evaluate(()=>studioSpace.view.scene.view.behind>0));
 // The same folders in the project tree of the main window.
 await p.evaluate(()=>{for(const i of studioStore.list)i.show=false;document.dispatchEvent(new Event('studio-store'))});await p.waitForTimeout(300);const folder=p.locator('#proTree [data-path="/Saved data/Shots"]');await folder.click();const item=p.locator('#proTree [data-path^="/Saved data/Shots/"]').first();await item.click();await p.waitForFunction(()=>!!studioResults.shown);await item.locator('input').check();await p.waitForFunction(()=>studioStore.list.some(i=>i.show&&i.folder==='shots'));
 // Read again after a reload, flat in the seismic panel, and gone when deleted.
 await p.reload();await up();await p.evaluate(()=>studioStore.ready);assert(await p.evaluate(()=>studioStore.list.length>=4));await p.evaluate(()=>studioStore.open(studioStore.list.find(i=>i.name.startsWith('Shot'))));assert(await p.evaluate(()=>!!studioResults.shown));
 await p.evaluate(()=>studioStore.remove([...studioStore.list]));await p.evaluate(()=>{studioStore.auto=false});await p.reload();await up();await p.evaluate(()=>studioStore.ready);assert.equal(await p.evaluate(()=>studioStore.list.length),0);assert.equal(await p.evaluate(()=>studioStore.auto),false);
 assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Kept data passed');

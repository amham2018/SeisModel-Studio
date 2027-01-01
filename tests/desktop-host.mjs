/* The page inside the Windows program, with a stand-in for the program: project files, exports, recent files, files from a double click, and the question at the end. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const html=readFileSync(new URL('../index.html',import.meta.url)),origin='https://seismodel-studio.invalid/',browser=await chromium.launch(),said=[],alerts=[];
const disk={},files={};let n=0,cancel=false,start=[];const add=path=>{const f=String(++n);files[f]=path;return {file:f,name:path.split('\\').pop(),path,size:disk[path]?.length||0}};
const ops={hello:()=>({files:start.map(add)}),save:r=>{if(cancel)return null;said.push('dialog');return add('C:\\work\\'+(ops.as||r.name))},open:()=>[add('C:\\work\\First.seismodel')],recent:()=>Object.keys(disk).map(p=>({name:p.split('\\').pop(),folder:'C:\\work',date:1,there:true})),reopen:r=>add(Object.keys(disk)[r.index]),title:r=>{ops.now=r.name+(r.dirty?'*':'');return true},theme:()=>true,zoom:r=>{said.push('zoom '+r.value);return true},quit:()=>{said.push('quit');return true}};
try{
 const open=async()=>{const p=await browser.newPage();p.setDefaultTimeout(40000);p.on('dialog',d=>{alerts.push(d.message());d.dismiss()});p.on('pageerror',e=>alerts.push(e.message));
  await p.exposeFunction('standIn',async text=>{const r=JSON.parse(text.slice(4));return [r.id,{value:await ops[r.op](r)}]});
  await p.addInitScript(()=>{Object.defineProperty(window,'chrome',{value:{webview:{postMessage:t=>{if(t.startsWith('ask '))standIn(t).then(([i,v])=>studioHost.answer(i,v))}}}})});
  await p.route('**/*',async r=>{const u=r.request().url(),body=r.request().postDataBuffer();if(u.split('?')[0]===origin)return r.fulfill({contentType:'text/html',body:html});const m=u.match(/host\/(\w+)\/(\d+)(?:\/(\d+)\/(\d+))?$/);if(!m)return r.abort();const path=files[m[2]];let out='';
   if(m[1]==='read')out=disk[path].subarray(+m[3],+m[3]+ +m[4]);if(m[1]==='begin')ops.part=[];if(m[1]==='write'){ops.part.push(body);out=String(body.length)}if(m[1]==='done')disk[path]=Buffer.concat(ops.part);return r.fulfill({body:out,contentType:'application/octet-stream'})});
  await p.goto(origin);await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);return p};
 const p=await open();assert.equal(await p.evaluate(()=>studioHost.here),true);assert.equal(ops.now,'Untitled model');
 // The first save asks for a place and takes its name. The second does not ask.
 ops.as='First.seismodel';assert.equal(await p.evaluate(()=>studioProjects.save()),true);assert.equal(ops.now,'First');assert.deepEqual(said,['dialog']);const a=disk['C:\\work\\First.seismodel'];assert.equal(JSON.parse(a).projectName,'First');
 await p.evaluate(()=>{const f=document.getElementById('freq');f.value=41;f.dispatchEvent(new Event('input',{bubbles:true}));f.dispatchEvent(new Event('change',{bubbles:true}))});await p.waitForTimeout(900);assert.equal(ops.now,'First*');
 await p.keyboard.press('Control+s');await p.waitForFunction(()=>document.getElementById('status').textContent.startsWith('Saved '));assert.equal(ops.now,'First');assert.deepEqual(said,['dialog']);assert.notDeepEqual(disk['C:\\work\\First.seismodel'],a);
 // Save as, cancel, exports, zoom
 ops.as='Second.seismodel';assert.equal(await p.evaluate(()=>studioProjects.saveAs()),true);assert.equal(ops.now,'Second');cancel=true;assert.equal(await p.evaluate(()=>studioProjects.saveAs()),false);cancel=false;ops.as='';
 await p.evaluate(()=>{const b=new Uint8Array(20e6).fill(7);b[17e6]=9;download('big.bin',[b]);const a=document.createElement('a');a.download='note.txt';a.href='data:text/plain,hi';a.click()});await p.waitForFunction(()=>document.getElementById('status').textContent.endsWith('note.txt'));
 assert.equal(disk['C:\\work\\big.bin'].length,20e6);assert.equal(disk['C:\\work\\big.bin'][17e6],9);assert.equal(String(disk['C:\\work\\note.txt']),'hi');
 await p.keyboard.press('Control+-');await p.evaluate(()=>studioHost.saveAndQuit());assert(said.includes('zoom -1')&&said.at(-1)==='quit');
 // Recent files
 await p.evaluate(()=>studioHost.recent());await p.waitForSelector('#reList button');assert.equal(await p.locator('#reList .reRow').count(),4);if(process.env.SHOT)await p.screenshot({path:process.env.SHOT});
 await p.locator('#reList .reRow button').first().click();await p.waitForFunction(()=>studioProjects.identity().projectName==='First');assert.equal(ops.now,'First');await p.close();
 // A double click on a project
 start=['C:\\work\\Second.seismodel'];const q=await open();await q.waitForFunction(()=>studioProjects.identity().projectName==='Second');assert.equal(ops.now,'Second');assert.equal(await q.evaluate(()=>+document.getElementById('freq').value),41);
 assert.deepEqual(alerts,[]);console.log('Page in the Windows program passed');
}finally{await browser.close()}

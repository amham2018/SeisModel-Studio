/* "What if…": the questions, the difference of two sections, and a model that is as before. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1500,height:900}}),errors=[];p.setDefaultTimeout(60000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);const calm=()=>p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);await calm();
 const list={'What if the oil was water?':'replace the oil with brine sand','What if I used 40 Hz?':'40 hz','what would happen if the noise was 20 %?':'20 % noise','What if there was no salt?':'replace the salt with shale','What if there was a gas sand at 4 km?':'add a gas sand at 4 km','What if the shale was 10 % faster?':'make the shale 10 % faster','What if the water was 1000 m deep?':'1000 m of water','What if the peak frequency were 15 Hz?':'15 Hz','What would it look like without the salt?':'replace the salt with shale','What is salt?':null};
 assert.deepEqual(await p.evaluate(l=>l.map(t=>studioSuppose.read(t)),Object.keys(list)),Object.values(list));assert.deepEqual(await p.evaluate(l=>l.filter(Boolean).filter(t=>{const p=studioAsk.plan(t);return !p.steps.length||p.unknown.length||p.problems.length}),Object.values(list)),[]);
 const r=await p.evaluate(()=>{const nx=4,ns=50,x=i=>i/10,a=new Float32Array(nx*ns).map((_,k)=>Math.sin(k%ns/4)),b=new Float32Array(nx*99).map((_,k)=>Math.sin(k%99/8)*(k<99?2:1)),s=(a,ns,step)=>({a,nx,ns,step,deep:false,x,y:j=>j*step}),q=studioSuppose.against(s(a,ns,4),s(b,99,2));return [q.change,q.x,studioSuppose.against(s(a,ns,4),{...s(b,99,2),deep:true})]});assert(Math.abs(r[0]-.5)<.01,r[0]);assert.equal(r[1],0);assert.equal(r[2],null);
 const say=t=>p.evaluate(async t=>{studioAssistant.show(true);await studioAssistant.ask(t);return document.querySelector('#asLog .asSay:last-child').textContent},t),state=()=>p.evaluate(()=>{const s=JSON.parse(studioProjects.capture());return [s.freq,D.arr.reduce((a,v)=>a+v*v,0),D.c.importGrid?.name||'']});
 await say('Salt dome in 400 m of water');await calm();let was=await state();assert.match(await say('What if I used 40 Hz?'),/I tried it: Peak frequency 40 Hz.*changes by \d+ %/);await calm();assert.deepEqual(await state(),was);
 assert.match(await say('What if there was no salt?'),/Replace salt with shale.*changes by \d+/);await calm();assert.deepEqual(await state(),was);assert(await p.locator('#asLog .asTrace').last().isVisible());await p.getByRole('button',{name:'Make this change'}).last().click();await p.waitForFunction(()=>D?.c.importGrid&&!busy&&!liveDirty);assert(await p.evaluate(()=>!D.c.importGrid.rocks.includes(earthModels.rocks.indexOf('Salt'))));
 await p.getByRole('button',{name:'Show it in the main window'}).last().click();await p.waitForFunction(()=>studioResults.panels?.length===3);assert.match(await say('What if pigs could fly?'),/I do not know/);assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('What if runs passed');

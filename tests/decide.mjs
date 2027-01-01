/* Earth to decision: every step runs in order, the best target is the best, another can be chosen, a stop holds, and the report is made. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1600,height:950}}),errors=[];p.setDefaultTimeout(110000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);const calm=()=>p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty),state=()=>p.evaluate(()=>{const b=studioDecide.board;return {done:Object.entries(b.cards).filter(([,v])=>v.done).map(([k])=>k),failed:Object.entries(b.cards).filter(([,v])=>v.failed).map(([k,v])=>k+': '+v.failed),rank:b.rank?.map(r=>r.score),best:b.rank?.indexOf(b.best),title:b.verdict?.title,good:b.verdict?.good.length,bad:b.verdict?.bad.length,pictures:document.querySelectorAll('#evCards canvas').length}});await calm();
 await p.evaluate(()=>studioEarthLibrary.build('growth-delta',{detail:'Quick',section:'convolution'}));await calm();await p.evaluate(()=>{studioDecide.open();$('evAlways').checked=true});await p.click('#evGo');await p.waitForFunction(()=>studioDecide.board?.verdict&&!studioDecide.going);
 let s=await state();assert.deepEqual(s.failed,[]);assert.deepEqual([...s.done].sort(),['study','target','targets','traps','volumes','wellplan']);assert.equal(s.best,0);assert(s.rank.length>1&&s.good+s.bad>4&&s.pictures===6,JSON.stringify(s));assert(s.rank.every((v,i)=>!i||v<=s.rank[0]));
 await p.click('#evTable tbody tr:nth-child(2)');await p.waitForFunction(()=>studioDecide.board.verdict&&!studioDecide.going);const q=await state();assert.equal(q.best,1);assert.notEqual(q.title,s.title);assert(await p.evaluate(()=>Math.abs(studioTarget.plan.o.x-studioDecide.board.best.q.x)<1&&Math.abs(studioStudy.run.b.x-studioDecide.board.best.q.x)<D.c.dx));
 const [file]=await Promise.all([p.waitForEvent('download'),p.click('#evPdf')]);assert.equal(file.suggestedFilename(),'earth-to-decision.pdf');assert(readFileSync(await file.path()).length>2e5);
 await p.click('#evCards .evCard:nth-child(3)');await p.waitForFunction(()=>riskWindow.open&&!decideWindow.open&&studioVolumes.run);assert.equal(await p.evaluate(()=>studioVolumes.run.q===studioDecide.board.best.q),true);await p.evaluate(()=>riskWindow.close());
 // A stop keeps what is there and lets the next run start.
 await p.evaluate(()=>{studioDecide.open();$('evGo').click();$('evStop').click()});await p.waitForTimeout(300);assert.equal(await p.evaluate(()=>studioDecide.going),false);
 await p.evaluate(()=>{decideWindow.close();studioAssistant.show(true);return studioAssistant.ask('What should I drill?')});assert(await p.evaluate(()=>!!studioDecide.board.verdict));assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Earth to decision passed');

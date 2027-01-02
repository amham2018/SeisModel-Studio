/* The assistant: the kind of request, answers from the manual, the reading of a rock column, and the conversation in the page. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
const require=createRequire(import.meta.url);
const load=f=>{const m={exports:{}};new Function('module',readFileSync(new URL('../src/'+f,import.meta.url),'utf8'))(m);return m.exports};
const M=load('assistant.js'),{assistantTerms:terms,assistantTasks:tasks}=load('assistant-terms.js');
for(const [t,k] of [['Review my model','review'],['What next?','next'],['explain this model','explain'],['yes','yes'],['hello','hello'],['what is a ghost?','question'],['salt model in 200 m of water','request'],['what can you do','able']])assert.equal(M.intent(t),k,t);
for(const t of ['What is a ghost?','what are multiples','explain FWI','what does AVO mean','tuning'])assert(M.term(t,terms),t);assert.equal(M.term('what is a banana',terms),null);
const mind=M.index(M.passages([{name:'Manual',text:readFileSync(new URL('../docs/manual.md',import.meta.url),'utf8')}]));
for(const [q,re] of [['how do I make a movie',/movie/i],['can I add wells',/well/i],['how do I invert for velocity',/inversion/i],['how do I find the oil',/oil/i]])assert.match(mind.find(q,1)[0].title,re,q);
// Two beds under water: times, thickness and the sign of the contrast.
const n=601,depth=3000,v=j=>j*5<500?[1500,0,1.03]:j*5<1500?[2000,800,2.1]:[3000,1600,2.3],q=M.column({depth,vp:Float32Array.from({length:n},(_,j)=>v(j)[0]),vs:Float32Array.from({length:n},(_,j)=>v(j)[1]),rho:Float32Array.from({length:n},(_,j)=>v(j)[2])},{freq:25});
assert.equal(q.beds.length,3);assert.equal(q.sea,500);assert(Math.abs(q.time(1500)-(500/1500+1000/2000)*2000)<3);assert(Math.abs(q.beds[2].rc-(6900-4200)/11100)<1e-4);assert.equal(q.beds[1].quarter,20);
const {chromium}=require('playwright'),html=readFileSync(new URL('../index.html',import.meta.url)),sent=[];
// A small language model that gives one order the program knows and one it does not.
const server=createServer((r,s)=>{if(!r.url.startsWith('/v1'))return s.setHeader('content-type','text/html'),s.end(html);if(r.url==='/v1/models')return s.end(JSON.stringify({data:[{id:'small'}]}));let b='';r.on('data',d=>b+=d).on('end',()=>{sent.push(JSON.parse(b));for(const t of ['The frequency ','goes up.\nDO: Peak frequency 31 Hz\n','DO: Paint it purple'])s.write('data: '+JSON.stringify({choices:[{delta:{content:t}}]})+'\n\n');s.end('data: [DONE]\n\n')})}).listen(0),port=await new Promise(r=>server.once('listening',()=>r(server.address().port)));
const browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1700,height:950}}),errors=[];p.setDefaultTimeout(60000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+port);await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy);await p.waitForTimeout(600);
 const names=await p.evaluate(()=>Object.values(studioFunctions).flat().map(m=>m[0]));assert.deepEqual([...new Set([...terms,...tasks].flatMap(t=>t.tools))].filter(k=>!names.includes(k)),[],'Tools that are not there');
 await p.keyboard.press('Control+j');await p.waitForSelector('#asPane:not([hidden])');const last=()=>p.evaluate(()=>document.querySelector('#asLog').lastElementChild.innerText),say=async t=>{await p.fill('#asText',t);await p.press('#asText','Enter');await p.waitForTimeout(250)};
 await say('What is a ghost?');assert.match(await last(),/echo of the wave[\s\S]*In your model/);
 await say('What is the velocity at 3 km, 1200 m deep?');assert.match(await last(),/3 km along the line, 1,200 m deep[\s\S]*Vp \d+/);await say('What about 2000 m?');assert.match(await last(),/3 km along the line, 2,000 m deep/);
 await say('Review my model');assert.match(await last(),/more like a real survey/);await p.locator('#asLog .asReview button',{hasText:'Absorption'}).click();await p.waitForTimeout(200);await p.waitForFunction(()=>!studioAsk.busy);assert.equal(await p.evaluate(()=>D.c.qFactor),120);
 await say('Peak frequency 27 Hz');await p.waitForFunction(()=>!studioAsk.busy);assert.equal(await p.evaluate(()=>D.c.freq),27);assert.equal(await p.locator('#asLog .askDone').count(),1,'The steps before stay in the conversation');
 await say('make a pink elephant');assert.match(await last(),/do not know|did not find/i);
 await p.click('#asGear');await p.selectOption('#asUse','own');await p.fill('#asAddress','http://localhost:'+port+'/v1');await p.click('#asSetup button:text-is("Connect")');await p.waitForFunction(()=>/Connected to small/.test(document.querySelector('#asSetup').innerText));
 await say('Could you make it sharper, please?');await p.waitForFunction(()=>/does not know/.test(document.querySelector('#asLog').lastElementChild.innerText));const t=await last();assert.match(t,/The frequency goes up/);assert.match(t,/Peak frequency 31 Hz/);assert.match(t,/purple/);assert.equal(await p.evaluate(()=>D.c.freq),27,'Nothing runs without the word of the user');
 assert.match(sent[0].messages[0].content,/Peak frequency 27 Hz/);await p.locator('#asLog .asOffers button',{hasText:'Run'}).last().click();await p.waitForFunction(()=>D.c.freq===31&&!studioAsk.busy);
 assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Assistant passed');

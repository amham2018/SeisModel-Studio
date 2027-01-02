/* The built-in language model of the assistant. Without a model file: the clean-up of its steps, and the way through the page with a stand-in.
   MODEL=/path/Qwen3-1.7B-Q4_K_M.gguf runs the real one. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright';
const text=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8'),L=(()=>{const m={exports:{}};new Function('module',text('src/assistant-local.js'))(m);return m.exports})();
assert.deepEqual(L.numbers('water of eight hundred metres, twenty five Hz, 1,200 m and 2.5 km'),[1200,2.5,800,25]);assert.deepEqual(L.numbers('two thousand five hundred, and three shots'),[2500,3]);
const clean=(t,...steps)=>L.tidy(t,{steps}).map(L.sentence);
// A number that nobody said is taken out.
assert.deepEqual(clean('shoot 24 shots each 75 m',{do:'shoot',shots:24,every_m:75,at_km:0,Hz:12}),['Shoot 24 shots every 75 m']);
assert.deepEqual(clean('deeper water please',{do:'set',what:'water depth m',value:250}),['Increase the water']);
assert.deepEqual(clean('crank the noise up to 30 %',{do:'change',what:'noise',way:'more',by:30}),['Noise 30 %']);
assert.deepEqual(clean('compare the two at 5 hertz',{do:'compare'},{do:'set',what:'frequency Hz',value:5}),['Compare acoustic with elastic at 5 Hz']);
assert.deepEqual(clean('a 50 m limestone at 2.4 km depth, 7 km along',{do:'add',rock:'limestone',thick_m:50,depth_m:2400,at_km:2.4}),['Add a limestone 50 m thick at 7 km, 2400 m deep']);
assert.deepEqual(clean('swap it',...['water','noise','frequency'].map(what=>({do:'change',what,way:'more'}))),[]);assert.deepEqual(L.tidy('x',{steps:'no'}),[]);assert(L.asks('what does Q mean?')&&!L.asks('make the water deeper'));
const real=process.env.MODEL,types={js:'text/javascript',wasm:'application/wasm',bin:'application/octet-stream'};
// The stand-in answers from a list, in the shape of the real one.
const stand=`export class Wllama{async loadModel(b){if(!b[0].size)throw Error('no file')}isSupportWebGPU(){return true}async exit(){}async createChatCompletion(q){(window.sent??=[]).push(q);if(q.stream)return (async function*(){for(const t of ['Ghosts make ','notches.'])yield {choices:[{delta:{content:t}}]}})();const u=q.messages.at(-1).content,steps=window.script?.[u]||[];return {usage:{prompt_tokens:900},choices:[{message:{content:JSON.stringify({kind:steps.length?'work':'question',steps})}}]}}}`;
const server=createServer((r,s)=>{const u=r.url.split('?')[0];if(real)for(const [k,v] of [['Cross-Origin-Opener-Policy','same-origin'],['Cross-Origin-Embedder-Policy','require-corp']])s.setHeader(k,v);
 if(u==='/')return s.setHeader('content-type','text/html'),s.end(text('index.html'));if(!/^\/assistant\/(wllama\.(js|wasm)|own\.bin)$/.test(u))return s.writeHead(404),s.end();s.setHeader('content-type',types[u.split('.').pop()]);s.end(!real&&u.endsWith('.js')?stand:readFileSync(new URL('..'+u,import.meta.url)))}).listen(0);
await new Promise(r=>server.once('listening',r));const errors=[],dir=mkdtempSync(join(tmpdir(),'mind-')),browser=await chromium.launchPersistentContext(dir,{viewport:{width:1500,height:950}});
try{
 const p=await browser.newPage();p.setDefaultTimeout(real?170000:30000);p.on('pageerror',e=>errors.push(e.message));if(process.env.LOG)p.on('console',m=>console.log(m.text().slice(0,300)));
 await p.goto('http://localhost:'+server.address().port);await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);await p.click('#asOpen');
 // The small model comes first. It needs no choice and no download.
 if(!real){const own=async(t,re)=>{await p.fill('#asText',t);await p.press('#asText','Enter');await p.waitForFunction(()=>/Do you mean this|Is it this/.test(asLog.lastElementChild.innerText));assert.match(await p.evaluate(()=>asLog.lastElementChild.innerText),re);await p.click('#asLog .asSay:last-child button:text-is("No")')};
  await own('would you kindly tuck a gas sand in there, 30 m thick, 1.8 km down around kilometre 4',/gas sand, 30 m thick, at 4 km, 1800 m deep/i);await own('je voudrais un peu plus de bruit, 12 %',/12/)}
 await p.route('https://api.github.com/**',r=>r.fulfill({status:200,body:'{}',headers:{'access-control-allow-origin':'*'}}));await p.click('#asGear');await p.selectOption('#asUse','in');await p.waitForFunction(()=>/Needed once/.test(asInnerState.textContent));
 assert.match(await p.getAttribute('#asInner a','href'),/releases\/download\/assistant-model\/Qwen3-1\.7B-Q4_K_M\.gguf$/);
 if(real){const t=Date.now();await p.setInputFiles('#asFile',real);await p.waitForFunction(()=>['ready','failed'].includes(assistantLocal.state));console.log('Ready after',Math.round((Date.now()-t)/1000),'s,',await p.evaluate(()=>[assistantLocal.words,assistantLocal.pace.toFixed(0)+' words/s',crossOriginIsolated].join(', ')))}
 else{await p.setInputFiles('#asFile',{name:'other.gguf',mimeType:'',buffer:Buffer.from('GGUF')});await p.waitForFunction(()=>/This is not the file/.test(asInnerState.textContent));
  // A file of the right size, without its 1.1 GB.
  await p.evaluate(async()=>{const get=FileSystemDirectoryHandle.prototype.getFileHandle;FileSystemDirectoryHandle.prototype.getFileHandle=async function(n,...a){return n===assistantLocal.FILE?{getFile:async()=>({size:assistantLocal.SIZE})}:get.call(this,n,...a)};await assistantLocal.load()});await p.waitForFunction(()=>/Runs on the graphics card|Runs on the processor/.test(asInnerState.textContent))}
 await p.click('#asGear');const say=async t=>{await p.fill('#asText',t);await p.press('#asText','Enter');await p.waitForFunction(()=>asGo.textContent==='Send'&&asLog.lastElementChild.className==='asSay')},last=()=>p.evaluate(()=>asLog.lastElementChild.innerText);
 if(!real)await p.evaluate(()=>{window.script={'I fancy a slightly sharper look, 33 hertz or so':[{do:'set',what:'frequency Hz',value:33}],'quiero un poco de ruido, 12 %':[{do:'set',what:'noise %',value:12},{do:'open',window:'No such window'}]}});
 let t=Date.now();await say('I fancy a slightly sharper look, 33 hertz or so');console.log('Steps in',Date.now()-t,'ms');assert.match(await last(),/Do you mean this\?[\s\S]*33/);const before=await p.evaluate(()=>D.c.freq);assert.notEqual(before,33);await p.fill('#asText','yes');await p.press('#asText','Enter');await p.waitForFunction(()=>D.c.freq===33&&!studioAsk.busy&&!busy);
 await say('quiero un poco de ruido, 12 %');assert.match(await last(),/12/);await p.click('#asLog .asSay:last-child button:text-is("No")');assert.match(await last(),/other words/);
 if(!real)await p.evaluate(()=>{Object.defineProperty(assistantLocal,'quick',{value:true})});t=Date.now();await say('Tell me which files my colleague needs to carry on with this work');console.log('Answer in',Date.now()-t,'ms:',(await last()).slice(0,500));
 if(!real){assert.match(await last(),/Ghosts make notches\.[\s\S]*Written by the built-in/);const q=await p.evaluate(()=>sent.at(-1).messages);assert.match(q[1].content,/PAGES\n## [\s\S]*MODEL\nEarth: [\s\S]*QUESTION\nTell/)}
 if(process.env.SHOT)await p.screenshot({path:process.env.SHOT});
 // A plain order needs no model, and the fixed rules stay a choice.
 await p.fill('#asText','Peak frequency 26 Hz');await p.press('#asText','Enter');await p.waitForFunction(()=>D.c.freq===26&&!studioAsk.busy);assert.deepEqual(errors,[]);console.log('Built-in language model passed');
}finally{await browser.close();server.close();server.closeAllConnections?.();rmSync(dir,{recursive:true,force:true})}

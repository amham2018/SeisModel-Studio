/* The assistant with a language model that uses tools: rounds, permission, refusal, a try in a copy, pictures, models without tools, Ollama's own way, and the way through the Windows program. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {execFileSync,spawn,spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright';
const text=f=>readFileSync(new URL('../src/'+f,import.meta.url),'utf8'),load=f=>{const m={exports:{}};new Function('module',text(f))(m);return m.exports},A=load('assistant-agent.js'),M=load('assistant.js');
for(const [t,v] of [['2+3*4',14],['2000/(4*25)',20],['-2^2',-4],['2^3^2',512],['sin(rad(30))',.5],['max(1, 2, sqrt(16))',4],['1e3*2',2000]])assert(Math.abs(A.calculate(t)-v)<1e-9,t);for(const t of ['','2+','alert(1)','constructor(1)','(1','1/0','2 3'])assert.throws(()=>A.calculate(t),undefined,t);
{const known=new Map([['frequency',50],['seabed',9],['salt',30],['model',90],['noise',40]]);assert.deepEqual(M.spell('the frequancy of the seabde, with nosie',known),{text:'the frequency of the seabed, with noise',changed:[['frequancy','frequency'],['seabde','seabed'],['nosie','noise']]});assert.equal(M.spell('a purple elephant',known).changed.length,0)}
/* A language model that follows a script: each request takes the next answer. */
const html=readFileSync(new URL('../index.html',import.meta.url)),sent=[];let script=[],mode='';
const say=(s,a)=>{const put=d=>s.write('data: '+JSON.stringify({choices:[{delta:d}]})+'\n\n');if(a.text)for(const t of a.text.match(/[\s\S]{1,9}/g))put({content:t});(a.calls||[]).forEach(([name,args],index)=>{const j=typeof args==='string'?args:JSON.stringify(args);put({tool_calls:[{index,id:'c'+sent.length+index,type:'function',function:{name,arguments:''}}]});for(const t of j.match(/[\s\S]{1,7}/g))put({tool_calls:[{index,function:{arguments:t}}]})});s.end('data: [DONE]\n\n')};
const server=createServer((r,s)=>{
 const url=r.url;if(url==='/')return s.setHeader('content-type','text/html'),s.end(html);if(url==='/api/version')return mode==='ollama'?s.end('{"version":"0.9"}'):(s.statusCode=404,s.end());if(url==='/v1/models')return s.end(JSON.stringify({data:[{id:'nomic-embed-text'},{id:'clever'}]}));
 let b='';r.on('data',d=>b+=d).on('end',async()=>{
  if(!b)return s.end();const q=JSON.parse(b);sent.push({url,...q});if(mode==='plain'&&q.tools){s.statusCode=400;return s.end('{"error":{"message":"clever does not support tools"}}')}if(mode==='blind'&&q.messages.some(m=>Array.isArray(m.content))){s.statusCode=400;return s.end('{"error":"no images"}')}
  if(mode==='hang'){s.write('data: {"choices":[{"delta":{"content":"Wait"}}]}\n\n');return}const a=script.shift()||{text:'End of the script.'};
  if(url==='/api/chat'){s.write(JSON.stringify({message:{role:'assistant',content:a.text||'',tool_calls:(a.calls||[]).map(([name,args])=>({function:{name,arguments:args}}))}})+'\n');return s.end('{"done":true}\n')}say(s,a)});
}).listen(0),port=await new Promise(r=>server.once('listening',()=>r(server.address().port))),browser=await chromium.launch();
const results=()=>sent.at(-1).messages.filter(m=>m.role==='tool').map(m=>m.content);let dir='',exe=null;
try{
 const open=async(host='http://localhost:'+port,set)=>{const p=await browser.newPage({viewport:{width:1700,height:950}});p.setDefaultTimeout(60000);p.on('pageerror',e=>errors.push(e.message));if(set)await set(p);await p.goto(host);await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);await p.keyboard.press('Control+j');await p.click('#asGear');return p},errors=[];
 const p=await open();await p.selectOption('#asUse','own');await p.fill('#asAddress','http://localhost:'+port+'/v1');await p.click('#asSetup button:text-is("Connect")');await p.waitForFunction(()=>/Connected to clever/.test(asNote.textContent));await p.click('#asGear');
 const ask=async(t,answers)=>{script=answers;sent.length=0;await p.fill('#asText',t);await p.press('#asText','Enter')},done=()=>p.waitForFunction(()=>asGo.textContent==='Send'),log=()=>p.evaluate(()=>asLog.innerText);
 // Two lookups and a sum, then the answer.
 await ask('How thick must a bed be at 3 km, 1200 m deep to be seen?',[{text:'I look.',calls:[['rock_at',{x_km:3,depth_m:1200}],['calculate',{expression:'2500/(4*25)'}]]},{calls:[['search_manual',{question:'tuning thickness'}],['nothing',{}],['calculate','{"expression":']]},{text:'About **25 m**.'}]);await done();
 assert.equal(sent.length,3);assert.match(sent[0].messages[0].content,/THE OPEN MODEL\nEarth: /);assert(sent[0].tools.length>9);const one=results();assert.match(one[0],/"vp":\d+.*"quarter_wavelength_m":\d+/);assert.equal(one[1],'25');assert.match(one[2],/^## /);assert.match(one[3],/no tool with this name/);assert.match(one[4],/not valid JSON/);assert.deepEqual(sent[2].messages.filter(m=>m.tool_calls)[0].tool_calls.map(c=>c.function.name),['rock_at','calculate']);
 const l=await log();assert.match(l,/I look\.[\s\S]*Looking at 3 km, 1200 m[\s\S]*About 25 m/);if(process.env.SHOT)await p.screenshot({path:process.env.SHOT});
 // A change waits for the user. A refusal goes back to the model with its reason.
 const f0=await p.evaluate(()=>D.c.freq);await ask('I would like a sharper picture, whatever it takes',[{calls:[['find_setting',{words:'peak frequency'}]]},{calls:[['change_settings',{changes:[{id:'freq',value:'900'}]}]]},{calls:[['change_settings',{changes:[{id:'freq',value:'33'}]}]]},{calls:[['run_orders',{orders:['Peak frequency 28 Hz','Water depth 150 m']}]]},{text:'It is at 28 Hz now.'}]);
 await p.waitForSelector('#asLog .asOffers button:text-is("No")');assert.match(results()[0],/^freq: Peak frequency/m);assert.match(results()[1],/does not fit/);assert.equal(await p.evaluate(()=>D.c.freq),f0);await p.fill('#asText','not that much');await p.press('#asText','Enter');
 await p.waitForSelector('#asLog .asOffers button:text-is("Run these steps")');assert.match(results()[2],/did not allow this and says: not that much/);await p.fill('#asText','yes');await p.press('#asText','Enter');await done();assert.equal(await p.evaluate(()=>D.c.freq),28);assert.match(results()[3],/^Done\.[\s\S]*Peak frequency 28 Hz/);assert.match(await log(),/It is at 28 Hz now/);
 // A try needs no permission and leaves the model alone. A picture goes to the model, or is left out when it cannot see.
 await ask('What would happen with forty hertz in your opinion?',[{calls:[['try_change',{change:'Peak frequency 40 Hz'}],['look',{what:'seismic'}]]},{text:'It changes.'}]);await done();assert.match(results()[0],/changes by [\d.]+ %[\s\S]*as before/);assert.equal(await p.evaluate(()=>D.c.freq),28);const pic=sent.at(-1).messages.at(-1).content[1].image_url.url;assert(pic.startsWith('data:image/jpeg;base64,')&&pic.length>5000);
 mode='blind';await ask('Please tell me what you think of the section',[{calls:[['look',{what:'velocity'}]]},{text:'I cannot see it.'}]);await done();assert.match(sent.at(-1).messages.at(-1).content,/cannot see pictures/);mode='';
 // On its own: no question. The same call again and again comes to an end.
 await p.click('#asGear');await p.check('#asAlone');await p.click('#asGear');await ask('Get me something a little lower in tone, whichever you like',[{calls:[['change_settings',{changes:[{id:'freq',value:'24'}]}]]},{text:'Done, 24 Hz.'}]);await done();assert.equal(await p.evaluate(()=>D.c.freq),24);
 await ask('Anything odd in here, dear friend?',Array(6).fill({calls:[['model_facts',{}]]}));await done();assert(sent.length<=5&&!sent.at(-1).tools,'Rounds '+sent.length);
 // Stop, and a clear order that needs no model.
 mode='hang';await ask('Tell me a long story about salt',[]);await p.waitForFunction(()=>/Wait/.test(asLog.lastElementChild.innerText));await p.click('#asGo');await done();assert.match(await log(),/Stopped\.$/);mode='';
 await ask('Peak frequency 26 Hz',[]);await p.waitForFunction(()=>D.c.freq===26&&!studioAsk.busy);assert.equal(sent.length,0);
 // A model without tools gives orders as text.
 mode='plain';await ask('Would it be nicer with less detail perhaps?',[{text:'Yes.\nDO: Peak frequency 21 Hz'}]);await done();assert.equal(sent.length,2);assert(!sent[1].tools);assert.match(sent[1].messages[0].content,/starting with DO:/);assert.match(await log(),/Peak frequency: 21|Peak frequency 21/);assert.equal(await p.evaluate(()=>D.c.freq),26);mode='';
 // Without a model: a wrong letter.
 await p.click('#asGear');await p.selectOption('#asUse','');await p.click('#asGear');await p.fill('#asText','What is a multipel?');await p.press('#asText','Enter');await p.waitForFunction(()=>/I read “multipel” as “multiple”/.test(asLog.innerText));assert.deepEqual(errors,[]);await p.close();
 // Ollama's own way, with room for a long conversation, and through the engine of the Windows program.
 mode='ollama';const go=!(spawnSync('go',['version']).status!==0||spawnSync('gcc',['--version']).status!==0);if(!go)console.log('No Go here: the way through the program is skipped');
 if(go){dir=mkdtempSync(join(tmpdir(),'agent-'));execFileSync('go',['build','-o',join(dir,'serve'),'./engine/serve'],{cwd:new URL('../desktop/',import.meta.url).pathname,stdio:'inherit'});exe=spawn(join(dir,'serve'));const inner=await new Promise(ok=>exe.stdout.once('data',d=>ok(String(d).trim()))),origin='https://seismodel-studio.invalid/';
  const w=await open(origin,async p=>{await p.addInitScript(()=>{Object.defineProperty(window,'chrome',{value:{webview:{postMessage:t=>{if(t.startsWith('ask ')){const r=JSON.parse(t.slice(4));setTimeout(()=>studioHost.answer(r.id,{value:r.op==='hello'?{files:[]}:true}))}}}}})});
   await p.route('**/*',async r=>{const q=r.request(),u=q.url();if(u.split('?')[0]===origin)return r.fulfill({contentType:'text/html',body:html});if(!u.startsWith(origin+'host/'))return r.abort();const a=await fetch('http://127.0.0.1:'+inner+u.slice(origin.length-1),{method:q.method(),body:q.method()==='POST'?q.postDataBuffer()||'':undefined});return r.fulfill({status:a.status,body:Buffer.from(await a.arrayBuffer())})})});
  await w.selectOption('#asUse','own');await w.waitForFunction(()=>/No program for language models|Connected/.test(asNote.textContent));await w.fill('#asAddress','http://localhost:'+port+'/v1');await w.click('#asSetup button:text-is("Connect")');await w.waitForFunction(()=>/Connected to clever/.test(asNote.textContent));await w.click('#asGear');
  script=[{calls:[['model_facts',{}]]},{text:'Größe → gut.'}];sent.length=0;await w.fill('#asText','Was ist das für ein Modell, bitte?');await w.press('#asText','Enter');await w.waitForFunction(()=>/Größe → gut/.test(asLog.innerText));
  assert.equal(sent[0].url,'/api/chat');assert.equal(sent[0].options.num_ctx,16384);assert.equal(sent[1].messages.at(-1).role,'tool');assert.equal(sent[1].messages.at(-1).tool_name,'model_facts');assert.match(sent[1].messages.at(-1).content,/Beds in the middle/);if(process.env.SHOT)await w.screenshot({path:process.env.SHOT.replace('.png','-w.png')})}
 assert.deepEqual(errors,[]);console.log('Assistant with tools passed');
}finally{await browser.close();server.close();server.closeAllConnections?.();exe?.kill();if(dir)rmSync(dir,{recursive:true,force:true})}

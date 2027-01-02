/* The 3D waves window with the engine of the Windows program behind it: a shot, the same shot in the page, and its image. */
import assert from 'node:assert/strict';
import {execFileSync,spawn,spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright';
if(spawnSync('go',['version']).status!==0||spawnSync('gcc',['--version']).status!==0){console.log('Native engine: no Go or C compiler here, skipped');process.exit(0)}
const dir=mkdtempSync(join(tmpdir(),'native-')),exe=join(dir,'serve');execFileSync('go',['build','-o',exe,'./engine/serve'],{cwd:new URL('../desktop/',import.meta.url).pathname,stdio:'inherit'});
const server=spawn(exe),port=await new Promise(ok=>server.stdout.once('data',d=>ok(String(d).trim()))),html=readFileSync(new URL('../index.html',import.meta.url)),origin='https://seismodel-studio.invalid/',browser=await chromium.launch(),errors=[];
try{
 const p=await browser.newPage();p.setDefaultTimeout(60000);p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{Object.defineProperty(window,'chrome',{value:{webview:{postMessage:t=>{if(t.startsWith('ask ')){const r=JSON.parse(t.slice(4));setTimeout(()=>studioHost.answer(r.id,{value:r.op==='hello'?{files:[]}:true}))}}}}})});
 await p.route('**/*',async r=>{const q=r.request(),u=q.url();if(u.split('?')[0]===origin)return r.fulfill({contentType:'text/html',body:html});if(!u.startsWith(origin+'host/native/'))return r.abort();const a=await fetch('http://127.0.0.1:'+port+u.slice(origin.length-1),{method:q.method(),body:q.method()==='POST'?q.postDataBuffer()||'':undefined}).catch(()=>null);if(!a)return r.abort();return r.fulfill({status:a.status,body:Buffer.from(await a.arrayBuffer())})});
 await p.goto(origin);await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);await p.evaluate(()=>studioWaveVolume.open());await p.waitForFunction(()=>studioNative.here&&/all cores/.test(document.getElementById('w3Plan').textContent));
 const run=async()=>{await p.evaluate(()=>{document.getElementById('w3Status').textContent='';document.getElementById('w3Run').click()});await p.waitForFunction(()=>/ in .* s/.test(document.getElementById('w3Status').textContent)&&document.getElementById('w3Stop').hidden||document.getElementById('w3Status').classList.contains('rsBad'));return p.textContent('#w3Status')};
 await p.evaluate(()=>{for(const [k,v] of [['w3Freq',4],['w3Record',.9]]){const e=document.getElementById(k);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}});
 const a=await run();assert.match(a,/on all cores\.$/);console.log(a);if(process.env.SHOT)await p.screenshot({path:process.env.SHOT});
 await p.evaluate(()=>document.getElementById('w3Migrate').click());await p.waitForFunction(()=>/^3D image/.test(document.getElementById('w3Status').textContent)||document.getElementById('w3Status').classList.contains('rsBad'));const b=await p.textContent('#w3Status');assert.match(b,/on all cores\.$/);console.log(b);
 // Elastic waves, which the processor of the page cannot do.
 await p.evaluate(()=>{for(const [k,v] of [['w3Physics','elastic'],['w3Freq',3],['w3Record',.7]]){const e=document.getElementById(k);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}});const el=await run();assert.match(el,/^Elastic 3D shot.*on all cores\./);console.log(el);
 // Its two images: P waves, and P waves that came back as S.
 await p.evaluate(()=>document.getElementById('w3Migrate').click());await p.waitForFunction(()=>/^3D image/.test(document.getElementById('w3Status').textContent)||document.getElementById('w3Status').classList.contains('rsBad'));const ei=await p.textContent('#w3Status');assert.match(ei,/^3D image from 1 shot.*on all cores\.$/);console.log(ei);
 const two=await p.evaluate(()=>{const m=document.getElementById('w3Mode2'),f=()=>{const d=studioWaveVolume.image.data;let s=0;for(const v of d)s+=v*v;return s},a=f();m.value='turned';m.dispatchEvent(new Event('change',{bubbles:true}));const b=f(),name=studioWaveVolume.panels()?.[0]?.name||'';return {a,b,name,hidden:m.options[2].hidden}});assert(two.a>0&&two.b>0&&two.a!==two.b&&!two.hidden);console.log(two);if(process.env.SHOT)await p.screenshot({path:process.env.SHOT.replace('.png','-s.png')});
 await p.evaluate(()=>{const m=document.getElementById('w3Mode2');m.value='wave';m.dispatchEvent(new Event('change',{bubbles:true}))});
 await p.evaluate(()=>{for(const [k,v] of [['w3Physics','acoustic'],['w3Freq',4],['w3Record',.9]]){const e=document.getElementById(k);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}});
 // The engine goes away: the page does the work.
 server.kill();await new Promise(r=>setTimeout(r,300));const c=await run();assert.match(c,/Engine of the program not used/);assert(!/on all cores/.test(c));console.log(c);
 assert.deepEqual(errors,[]);console.log('Native engine in the 3D window passed');
}finally{await browser.close();server.kill();rmSync(dir,{recursive:true,force:true})}

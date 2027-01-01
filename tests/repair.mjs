// Errors that can be mended: the question, the fix, undo, no, chains of errors and the tool windows.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const html=await readFile(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1500,height:900}}),errors=[];p.setDefaultTimeout(60000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty&&window.studioRepair);await p.waitForTimeout(400);
 const set=(id,v)=>p.evaluate(([id,v])=>{if(!studioErrorPopup.hidden)studioErrorPopup.querySelector('button').click();const n=$(id);n.focus();n.value=v;for(const t of ['input','change'])n.dispatchEvent(new Event(t,{bubbles:true}))},[id,v]),value=id=>p.inputValue('#'+id);
 const asked=async()=>{await p.waitForSelector('#studioFixYes');return p.innerText('#studioErrorPopup')},idle=()=>p.waitForFunction(()=>!studioRepair.busy&&D&&!liveDirty&&!busy),yes=async()=>{await p.click('#studioFixYes');await p.waitForFunction(()=>!studioRepair.busy);return p.innerText('#studioErrorTitle')};
 // A wavelet that is too sharp: a finer depth step keeps the wish, a lower frequency is the other way.
 await set('freq','400');let t=await asked();assert.match(t,/Nyquist/);assert.match(t,/Depth sample interval/);assert.match(t,/Dominant frequency/);
 // Asking changes nothing.
 assert.deepEqual([await value('freq'),await value('dz')],['400','5']);assert.equal(await yes(),'Fixed');await idle();assert.equal(await value('freq'),'400');assert(Number(await value('dz'))<.938);assert.equal(await p.evaluate(()=>D.c.freq),400);
 await p.click('#studioFixBack');t=await asked();assert.equal(await value('dz'),'5');await p.locator('#studioErrorFix label',{hasText:'frequency'}).first().click();assert.equal(await yes(),'Fixed');await idle();const hz=Number(await value('freq'));assert(hz>20&&hz<=50);assert.equal(await value('dz'),'5');
 // No leaves the setting and does not ask the same again.
 await set('dz','0');await asked();await p.click('#studioFixNo');await p.waitForTimeout(900);assert(await p.isHidden('#studioErrorPopup'));assert.equal(await value('dz'),'0');
 // Every offer for the model passes the checks.
 for(const [k,v] of [['dz',''],['lx','-5'],['water','-50'],['dx','0.0001'],['dz','900']]){const was=await p.evaluate(k=>D.c[k]??null,k);await set(k,v);await asked();const all=await p.evaluate(()=>studioRepair.solve('').filter(o=>o.list).map(o=>{const old=o.list.map(([n])=>n.value);o.list.forEach(([n,v])=>n.value=v);const e=studioRepair.probe();o.list.forEach(([n],i)=>n.value=old[i]);return e}));assert(all.length>0&&all.every(e=>!e),k+' '+all);assert.equal(await yes(),'Fixed',k);await idle();if(v!=='900'&&was!==null)assert.equal(Number(await value(k)),was,k)}
 // A method without the chosen physics.
 await set('lx','2000');await idle();await set('anisoMode','VTI');await idle();await set('modelMethod','ermmig');assert.match(await asked(),/Off \(isotropic\)/);assert.equal(await yes(),'Fixed');await idle();assert.deepEqual(await p.evaluate(()=>[D.c.modelMethod,D.c.anisoMode]),['ermmig','Isotropic']);
 await set('modelMethod','convolution');await idle();await set('wave','Ormsby');await idle();await set('f1','200');await asked();assert.equal(await yes(),'Fixed');await idle();await set('wave','Ricker');await idle();
 // The tool windows.
 await p.evaluate(()=>studioWaves.open());await p.waitForTimeout(300);await set('waveFreq','300');await asked();assert.equal(await yes(),'Fixed');assert(Number(await value('waveFreq'))<=80);assert(!await p.evaluate(()=>$('waveStatus').hasAttribute('data-error')));
 await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();studioTurn.open()});await p.waitForTimeout(300);await set('tnLow','3');await set('tnHigh','2.5');await p.click('#tnRun');assert.match(await asked(),/Lowest/);assert.equal(await yes(),'Fixed');assert.deepEqual([await value('tnLow'),await value('tnHigh')],['2.5','3']);assert(await p.evaluate(()=>studioTurn.going||!!studioTurn.run));await p.evaluate(()=>{if(studioTurn.going)tnStop.click()});await p.waitForFunction(()=>!studioTurn.going);
 // Switched off.
 await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();wsErrorPopups.value='off';wsErrorPopups.dispatchEvent(new Event('change',{bubbles:true}))});await set('dz','0');await p.waitForTimeout(1200);assert(await p.isHidden('#studioErrorPopup'));
 assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Errors that mend themselves passed');

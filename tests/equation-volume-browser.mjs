// The 3D side of the equation window: switch, shoot, turn, receiver lines, saved data.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1500,height:900}}),errors=[];p.setDefaultTimeout(60000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);
 await p.evaluate(()=>{studioEquations.open();studioEquations.use('density')});assert(await p.isHidden('#eqAcross'));const hz=await p.inputValue('#eqHz');await p.selectOption('#eqSpace','volume');assert(await p.isVisible('#eqAcross'));assert.match(await p.inputValue('#eqText'),/dy\(dy\(p\)\)/);assert.match(await p.textContent('#eqPlan'),/ by \d+ by .* receivers/);
 // A small box.
 for(const [k,v] of Object.entries({eqFrom:4,eqTo:4.8,eqDown:.7,eqAcross:.6,eqHz:10,eqTime:.5,eqEngine:'cpu'}))await p.evaluate(([k,v])=>{const n=document.getElementById(k);n.value=v;n.dispatchEvent(new Event('change',{bubbles:true}))},[k,v]);
 await p.click('#eqRun');await p.waitForFunction(()=>studioEquations.run?.volume);assert(await p.evaluate(()=>{const r=studioEquations.run,q=r.g.carpet;return r.all.length===q.xs.length*q.ys.length*r.ns&&r.all.every(Number.isFinite)&&r.movie.length>20}));
 const look=()=>p.evaluate(()=>{const c=document.getElementById('eqMovie'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let s=0;for(let i=0;i<d.length;i+=97)s=(s*31+d[i])>>>0;return s});await p.waitForTimeout(300);const before=await look(),box=await p.locator('#eqMovie').boundingBox();await p.mouse.move(box.x+300,box.y+200);await p.mouse.down();await p.mouse.move(box.x+420,box.y+230,{steps:4});await p.mouse.up();await p.waitForTimeout(300);assert.notEqual(await look(),before,'The block turns');
 await p.click('#equationWindow [data-tab=record]');assert(await p.isVisible('#eqLine'));const one=await p.evaluate(()=>studioEquations.run.traces[500]);await p.evaluate(()=>{eqLine.value=0;eqLine.dispatchEvent(new Event('input',{bubbles:true}))});assert.notEqual(await p.evaluate(()=>studioEquations.run.traces[500]),one);
 await p.waitForFunction(()=>studioStore.list.some(i=>i.folder==='equation'&&i.lines>3));for(const t of ['speed','code'])await p.click(`#equationWindow [data-tab=${t}]`);await p.waitForFunction(()=>eqCode.textContent.includes('[i,l,j'));
 // Back to the line, with its own numbers.
 await p.selectOption('#eqSpace','line');assert.equal(await p.inputValue('#eqHz'),hz);assert(!/dy\(/.test(await p.inputValue('#eqText')));assert(await p.isHidden('#eqAcross'));assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Equation volume window passed');

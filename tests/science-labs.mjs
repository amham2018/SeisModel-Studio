import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
try {
 const p=await browser.newPage({reducedMotion:'reduce',viewport:{width:2048,height:954}});
 const errors=[];
 p.on('pageerror',error=>errors.push(error.message));
 const html=await readFile(new URL('../index.html',import.meta.url));
 await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());
 await p.goto('http://localhost/');
 await p.waitForFunction(()=>!busy&&D&&!liveDirty);
 await p.evaluate(()=>document.fonts.ready);
 await p.evaluate(()=>document.querySelector('#wsAnalysis').open=true);
 await p.click('#wsScience',{timeout:4000});
 for(let i=0;i<5;i++){
  await p.locator('#sNav button').nth(i).click();
  const note=()=>p.textContent('#sNote');
  assert(await p.isEnabled('#sExport'),await note());
  if(i===0){
   assert.match(await note(),/Peak 2000 m/);
   await p.click('#sStack');
   assert.match(await note(),/Constant velocity/);
   const [download]=await Promise.all([p.waitForEvent('download'),p.click('#sExport')]);
   assert.equal((await readFile(await download.path(),'utf8')).split('\n').length,751);
  }
  if(i===1)assert.match(await note(),/36 valid angles/);
  if(i===2)assert.match(await note(),/4950.7/);
  if(i===3){
   assert.match(await note(),/cycles\/m/);
   await p.selectOption('#sSource select',{index:1});
   assert.match(await note(),/Apparent Q 80/);
  }
 }
 const shifts=await p.evaluate(()=>[...document.querySelectorAll('#sTable tr')].slice(1).map(r=>Number(r.cells[1].textContent)).filter(Number.isFinite));
 assert(shifts.some(v=>Math.abs(v-2.8)<.02));
 await p.click('#sClose');
 await p.evaluate(()=>{document.querySelector('#lab4Run').click()});
 await p.waitForFunction(()=>window.sciencePair(),null,{timeout:15000});
 await p.click('#wsScience');
 await p.selectOption('#sSource select',{index:1});
 assert(await p.isEnabled('#sExport'),await p.textContent('#sNote'));
 await p.click('#sClose');
 await p.evaluate(()=>{
  for(const [id,v] of Object.entries({pre46Model:'reference',pre46Axis:'offset',pre46Max:400,pre46Mode:'PP'}))document.getElementById(id).value=v;
  document.getElementById('pre46Run').click();
 });
 await p.waitForFunction(()=>window.scienceGather(),null,{timeout:15000});
 const ms=await p.evaluate(()=>Math.round(window.scienceGather().events.find(e=>e.trace===0&&e.pp&&e.time>.3).time*1000));
 await p.click('#wsScience');
 await p.locator('#sNav button').first().click();
 await p.selectOption('#sSource select',{index:1});
 await p.locator('#sFields input').first().fill(String(ms));
 await p.click('#sRun');
 assert(await p.isEnabled('#sExport'),await p.textContent('#sNote'));
 for(let i=5;i<14;i++){
  await p.locator('#sNav button').nth(i).click();
  if(i===9){
   assert(await p.isDisabled('#sExport'));
   continue;
  }
  assert(await p.isEnabled('#sExport'),await p.textContent('#sNote'));
  assert(await p.locator('#sTable tr').count()>1);
 }
 const [report]=await Promise.all([p.waitForEvent('download'),p.click('#sReport')]);
 assert(JSON.parse(await readFile(await report.path(),'utf8')));
 await p.setViewportSize({width:390,height:844});
 assert(await p.locator('#scienceLab').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 assert.deepEqual(errors,[]);
 console.log('Scientific labs, CSV, 4D and prestack integration passed');
}finally{await browser.close()}

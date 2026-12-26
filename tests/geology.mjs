import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const browser=await chromium.launch();
try{
 const p=await browser.newPage();
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const html=await readFile(new URL('../index.html',import.meta.url));
 await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());
 await p.goto('http://localhost/');await p.evaluate(()=>window.studioShell?.parameters(true));
 p.setDefaultTimeout(5000);
 await p.waitForFunction(()=>D&&!busy&&!liveDirty);
 await p.dispatchEvent('[data-step="3"]','click');
 await p.evaluate(()=>{$('liveUpdate').checked=false;$('geologicalBodies').open=true});
 await p.selectOption('#geoMode','custom');
 assert(await p.isVisible('#geoOptions'));
 await p.fill('#geoPathQ','40');
 await p.press('#geoPathQ','Tab');
 await p.selectOption('#geoTransmission','on');
 await p.selectOption('#geoTail','on');
 await p.evaluate(()=>{
   $('gasStrength').value=100;
   $('rdName').value='A';$('rdVs').value=800;$('rdShape').value='reef';
   $('rdAdd').click();$('rdCopy').click();$('rdToggle').click();$('rdLower').click();
 });
 assert.deepEqual(await p.evaluate(()=>researchBodies.map(b=>[b.name,!!b.hidden])),[['A copy',true],['A',false]]);
 await p.evaluate(()=>generate());
 const result=await p.evaluate(()=>{
   const c=D.c,x=Math.round((c.nx-1)*c.geoX/100),col=earthColumn(c,x,0);
   const control={...c,geoMode:'body'},none={...c,geoTransmission:'off',geoPathQ:0,geoTail:'off'};
   const run=m=>traceBlock(m,x,x+1),actual=run(c),physical=run(control);
   const path=geoPath(c,x,0,eventList(c,x,0)),last=[...path.values()].at(-1);
   return [c.geoMode,c.geoPathQ,col.bodies.length,last.gain<1,last.loss>0,actual.every(Number.isFinite),
   actual.some((v,i)=>v!==physical[i]),run(none).every((v,i)=>v===physical[i]),actual.every((v,i)=>v===D.arr[c.ns*x+i])];
 });
 assert.deepEqual(result,['custom',40,1,true,true,true,true,true,true]);
 await p.click('#geoCompare');
 assert.match(await p.innerText('#geoSummary'),/Residual RMS/);
 await p.click('#geoSpectrum');
 for(const id of ['geoCSV','geoColumn']){
   const [file]=await Promise.all([p.waitForEvent('download'),p.click('#'+id)]);
   assert((await readFile(await file.path(),'utf8')).split('\n').length>100);
 }
 await p.click('#geoClose');
 const round=await p.evaluate(async()=>{
   const saved=studioProjects.capture();
   $('geoMode').value='both';$('geoPathQ').value=0;
   const ok=await studioApplyProject(saved);
   return [ok,config().geoMode,config().geoPathQ,config().geoTail,researchBodies[0]?.hidden];
 });
 assert.deepEqual(round,[true,'custom',40,'on',true]);
 assert.deepEqual(errors,[]);
 console.log('Custom body priority, visibility, response, Q, QC downloads and project reload passed');
}finally{await browser.close()}

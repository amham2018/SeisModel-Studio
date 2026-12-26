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
 await p.waitForFunction(()=>D&&!busy&&!liveDirty,null,{timeout:25000});
 await p.dispatchEvent('[data-step="3"]','click');
 await p.evaluate(()=>{$('liveUpdate').checked=false;$('geologicalBodies').open=true});
 await p.selectOption('#geoMode','custom');
 const open=k=>p.click('[data-tune="'+k+'"]');
 await open('geoTail');
 await p.selectOption('#tune_geoTail','on');
 await p.fill('#tune_geoTailCount','12');
 await p.keyboard.press('Escape');
 assert.deepEqual(await p.evaluate(()=>[val('geoTail'),num('geoTailCount')]),['off',6]);
 await open('geoTail');
 await p.selectOption('#tune_geoTail','on');
 await p.fill('#tune_geoTailCount','12');
 await p.click('#tuneApply');
 await open('geoTail');
 await p.click('#tuneReset');
 assert.equal(await p.inputValue('#tune_geoTailCount'),'6');
 await p.click('#tuneCancel');
 assert.equal(await p.inputValue('#geoTailCount'),'12');
 await open('geoScatter');
 await p.fill('#tune_geoDiffVelocity','20');
 await p.click('#tuneApply');
 assert(await p.isVisible('#tuneError'));
 await p.fill('#tune_geoDiffVelocity','2200');
 await p.click('#tuneApply');
 await p.evaluate(()=>$('marineGhosts').open=true);
 await open('ghostGeometry');
 await p.selectOption('#tune_ghostGeometry','1');
 await p.fill('#tune_fxGhostAngle','60');
 await p.click('#tuneApply');
 const saved=await p.evaluate(()=>studioProjects.capture());
 const c=JSON.parse(saved);
 assert(Math.abs(c.ghostDelay-1000*c.gunDepth/c.ghostWaterVelocity)<1e-8);
 assert.deepEqual(await p.evaluate(async s=>{
   $('geoTailCount').value=6;
   return [await studioApplyProject(s),num('geoTailCount'),num('geoDiffVelocity'),num('fxGhostAngle')];
 },saved),[true,12,2200,60]);
 for(const width of [375,1366]){
   await p.setViewportSize({width,height:680});
   const issues=await p.evaluate(()=>{
     const bad=[],seen=new Set();
     for(const button of document.querySelectorAll('.tuneOpen')){
       button.click();
       const dlg=$('tuneDialog'),main=dlg.querySelector('.tuneMain');
       if(!dlg.open||!$('tuneForm').checkValidity()||main.scrollWidth>main.clientWidth+2||dlg.scrollWidth>dlg.clientWidth+2||$('tuneApply').getBoundingClientRect().bottom>innerHeight)bad.push(button.dataset.tune);
       for(const el of dlg.querySelectorAll('[data-source]'))seen.add(el.dataset.source);
       $('tuneCancel').click();
     }
     return [...bad,...Object.keys(tuningFields).filter(k=>!seen.has(k))];
   });
   assert.deepEqual(issues,[]);
 }
 const tests=await p.evaluate(()=>{
   const c={...config(),geoMode:'custom',geoTransmission:'on',geoTail:'on',geoShadow:'on',geoCavity:'on',geoScatter:'on',gasStrength:90,gasShadow:70,geoPathQ:40,geoX:50,geoY:0,gasWidth:1200,gasThickness:60,karstStrength:50,karstWidth:15000,diffStrength:30,diffSpan:14000,noise:0,ghost:0,receiverGhost:0,geoCoda:60,geoTailCount:6,geoDiffVelocity:0};
   const x=Math.floor(c.nx/2),sample=m=>traceBlock(m,x,x+1);
   const before=sample(c),bad=[];
   for(const [k,v] of Object.entries({geoGasRecovery:100,geoQScale:0,geoTxScale:0,geoTailCount:2,geoKarstScatter:0,geoDiffGain:0})){
     const after=sample({...c,[k]:v});
     if(!after.every(Number.isFinite)||!after.some((a,j)=>a!==before[j]))bad.push(k);
   }
   return bad;
 });
 assert.deepEqual(tests,[]);
 assert.deepEqual(errors,[]);
 console.log('Advanced effect dialogs, mobile sizing, cancel/reset, geometry, persistence and six response checks passed');
}finally{await browser.close()}

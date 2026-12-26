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
 await p.goto('http://localhost/');await p.evaluate(()=>window.studioShell?.parameters(true));
 await p.waitForFunction(()=>!busy&&D&&!liveDirty);
 await p.evaluate(()=>document.fonts.ready);
 await p.evaluate(()=>document.querySelector('#wsAnalysis').open=true);
 await p.dispatchEvent('#wsScience','click');
 for(let i=0;i<5;i++){
  await p.locator('#sNav button[data-lab="'+i+'"]').click();
  const note=()=>p.textContent('#sNote');
  if(process.env.LAB_SHOTS)await p.locator('#scienceLab').screenshot({path:process.env.LAB_SHOTS+'/lab'+i+'.png'});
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
 await p.dispatchEvent('#wsScience','click');
 await p.selectOption('#sSource select',{index:1});
 assert(await p.isEnabled('#sExport'),await p.textContent('#sNote'));
 await p.click('#sClose');
 await p.evaluate(()=>{
  for(const [id,v] of Object.entries({pre46Model:'reference',pre46Axis:'offset',pre46Max:400,pre46Mode:'PP'}))document.getElementById(id).value=v;
  document.getElementById('pre46Run').click();
 });
 await p.waitForFunction(()=>window.scienceGather(),null,{timeout:15000});
 const ms=await p.evaluate(()=>Math.round(window.scienceGather().events.find(e=>e.trace===0&&e.pp&&e.time>.3).time*1000));
 await p.dispatchEvent('#wsScience','click');
 await p.locator('#sNav button[data-lab="0"]').click();
 await p.selectOption('#sSource select',{index:1});
 await p.locator('#sFields input').first().fill(String(ms));
 await p.click('#sRun');
 assert(await p.isEnabled('#sExport'),await p.textContent('#sNote'));
 for(let i=5;i<16;i++){
  const screenshot=async name=>{if(process.env.LAB_SHOTS)await p.locator("#scienceLab").screenshot({path:process.env.LAB_SHOTS+"/"+name+".png"})};
  await p.locator('#sNav button[data-lab="'+i+'"]').click();
  if(i===10){
   await p.fill('#checkshots','500,500\n800,780\n1100,1020');
   await p.click('#sRun');
   assert.match(await p.textContent('#sNote'),/3 checkshots/);
  }
  await screenshot("lab"+i);
  if(i===14){
   assert.match(await p.textContent('#sNote'),/500.0 ms \/ 2000 m/);
   const panel=await p.locator('#sPlot').boundingBox();
   await p.mouse.click(panel.x+panel.width*.5,panel.y+panel.height*176/390);
   assert.equal(await p.locator('#sFields input').first().inputValue(),'500');
   assert.match(await p.textContent('#sNote'),/Peak 2000 m/);
  }
  if(i===9){
   assert(await p.isDisabled('#sExport'));
   const ns=256,stride=240+4*ns,b=Buffer.alloc(3600+stride*96);
   for(const [at,x] of [[3216,2000],[3220,ns],[3224,5],[3500,256],[3502,1]])b.writeUInt16BE(x,at);
   for(let i=0;i<96;i++){
    const h=3600+i*stride;
    b.writeUInt16BE(ns,h+114);b.writeUInt16BE(2000,h+116);
    b.writeInt32BE(1000,h+188);b.writeInt32BE(2000+i,h+192);
    if(i===66)continue;
    for(let j=0;j<ns;j++){
     let a=0;
     for(const [t,r] of [[45,.08],[90,-.12],[107,.06],[168,.1],[201,-.06]]){
      const q=(Math.PI*.05*(j-t-12*Math.sin(i/18+t/90)-(i>35?10:0)))**2;
      a+=r*(1-2*q)*Math.exp(-q);
     }
     b.writeFloatBE(a,h+240+4*j);
    }
   }
   await p.click('#cubeExample');
   await p.waitForFunction(()=>document.querySelector('#sNote').textContent.includes('Inline 1000'));
   await p.click('#cubeOpen');
   await p.waitForSelector('#volumeView[open]',{timeout:6000});
   assert.match(await p.textContent('#volumeNote'),/64 × 48 × 256/);
   await p.click('#volumeClose');
   await p.click('#cubeSettings summary');
   await p.setInputFiles('#sSource input[type=file]',{name:'fault-section.sgy',mimeType:'application/octet-stream',buffer:b});
   const ready=()=>p.waitForFunction(()=>!document.getElementById('sExport').disabled,null,{timeout:6000});
   const capture=async name=>{
    if(process.env.LAB_SHOTS)await p.locator('#scienceLab').screenshot({path:process.env.LAB_SHOTS+'/'+name+'.png'});
   };
   await ready();
   assert.match(await p.textContent('#sNote'),/96 of 96 traces.*1 dead/);
   await capture('section');
   const [runFile]=await Promise.all([p.waitForEvent('download'),p.click('#sReport')]);
   const record=JSON.parse(await readFile(await runFile.path(),'utf8'));
   assert.equal(record.inputFile.sha256.length,64);
   await p.selectOption('#sMetric','-2');await capture('gray');
   await p.selectOption('#sMetric','1');await capture('rms');
   await p.selectOption('#sMetric','-1');
   const box=await p.locator('#sPlot').boundingBox();
   await p.mouse.click(box.x+box.width*.5,box.y+box.height*.5);
   await ready();
   assert.match(await p.textContent('#sNote'),/XL 2043/);
   await capture('trace');
   await p.click('#sInvert');await ready();
   assert.equal(await p.inputValue('#sSource input[type=number]'),'43');
   await capture('trace-inversion');
   await p.click('#sBackSection');await ready();
   assert.equal(await p.locator('#sTable tr').count(),97);
   const cube=Buffer.alloc(3600+stride*32*48);
   b.copy(cube,0,0,3600);
   for(let j=0;j<32*48;j++){
    const il=j%32,xl=47-Math.floor(j/32),h=3600+j*stride;
    const start=3600+stride*(xl+il);
    b.copy(cube,h,start,start+stride);
    cube.writeInt32BE(1000+2*il,h+188);cube.writeInt32BE(2000+xl,h+192);
   }
   await p.setInputFiles('#sSource input[type=file]',{name:'survey.sgy',mimeType:'application/octet-stream',buffer:cube});
   await ready();
   await p.click('#sIndex');await ready();
   assert.match(await p.textContent('#sNote'),/Inline 1000 .*48 of 48/);
   await p.click('[aria-label="Next line"]');await ready();
   assert.equal(await p.inputValue('#sLine'),'1002');
   await capture('inline');
   await p.getByRole('button',{name:'Crossline',exact:true}).click();await ready();
   assert.match(await p.textContent('#sNote'),/Crossline 2000 .*32 of 32/);
   await capture('crossline');
   await p.click('#cubeSettings summary');
   await capture('volume-window');
   await p.click('#cubeOpen');
   await p.waitForFunction(()=>document.querySelector('#volumeView').open||document.querySelector('#cubeInfo').textContent.includes('Error'),null,{timeout:6000}).catch(async e=>{throw Error(await p.textContent('#cubeInfo')+errors+e)});
   await p.waitForFunction(()=>document.querySelector('#volumeReadout').textContent.includes('File trace 752'),null,{timeout:5000});
   const view=async name=>{
    if(process.env.LAB_SHOTS){
     await p.waitForTimeout(350);
     await p.locator('#volumeView').screenshot({path:process.env.LAB_SHOTS+'/'+name+'.png'});
    }
   };
   await p.locator('#volumeView input').nth(2).evaluate(s=>{s.value=100;s.dispatchEvent(new Event('input'))});
   await view('oblique');
   await p.selectOption('#volumeCamera','top');
   await view('plan');
   for(const [index,name] of ['rms-map','semblance','xl-slope','il-slope','tensor'].entries()){
    await p.selectOption('#sliceMetric',String(index+1));
    await p.waitForFunction(()=>document.querySelector('#volumeReadout').textContent.includes(document.querySelector('#sliceMetric').selectedOptions[0].textContent));
    await view(name);
   }
   const [slice]=await Promise.all([p.waitForEvent('download'),p.click('#sliceExport')]);
   assert.equal((await readFile(await slice.path(),'utf8')).trim().split('\n').length,1537);
   await p.selectOption('#sliceMetric','0');
   await p.selectOption('#volumeCamera','front');
   await view('inline-view');
   await p.selectOption('#volumeCamera','iso');
   await p.selectOption('#volumeMode','Volume');
   await p.waitForFunction(()=>/MiB|Using cached/.test(document.querySelector('#volumeNote').textContent));
   if(await p.isVisible('#volumeClip')){
    await p.selectOption('#volumeClip','0');
    await view('clipped');
   }
   await p.selectOption('#volumeMode','Sections');
   await p.click('#volumeTrace');
   await ready();
   assert.match(await p.textContent('#sNote'),/IL 1032 .*XL 2024/);
   await p.click('#sBackSection');await ready();
   await p.click('#cubeSettings summary');
   const rect=await p.locator('#sPlot').boundingBox();
   await p.mouse.click(rect.x+rect.width*.5,rect.y+rect.height*.5);await ready();
   assert.match(await p.textContent('#sNote'),/IL 1028 .*XL 2000/);
   await p.click('#sInvert');await ready();
   assert.equal(await p.inputValue('#sSource input[type=number]'),'1518');
   await p.click('#sBackSection');await ready();
   assert.match(await p.textContent('#sNote'),/Crossline 2000/);
   await p.setViewportSize({width:390,height:844});
   assert(await p.locator('#scienceLab').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
   await p.setViewportSize({width:2048,height:954});
   continue;
  }
  assert(await p.isEnabled('#sExport'),await p.textContent('#sNote'));
  assert(await p.locator('#sTable tr').count()>1);
 }
 const [report]=await Promise.all([p.waitForEvent('download'),p.click('#sReport')]);
 assert(JSON.parse(await readFile(await report.path(),'utf8')));
 await p.setViewportSize({width:390,height:844});
 assert(await p.locator('#scienceLab').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 await p.click('#sClose');
 const load=await p.evaluate(async()=>{
  const before=studioProjects.capture(),c=JSON.parse(before);
  const version=c.projectSchema;
  c.customBodies=[{rx:-10}];c.customFaults=[{dip:120}];
  const ok=await studioApplyProject(JSON.stringify(c));
  return {ok,unchanged:studioProjects.capture()===before,version,message:$('status').textContent};
 });
 assert(!load.ok&&load.unchanged&&load.version===1);
 assert.match(load.message,/Body 1, Fault 1/);
 assert.deepEqual(errors,[]);
 console.log('Scientific labs, CSV, 4D and prestack integration passed');
}finally{await browser.close()}

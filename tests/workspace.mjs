import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const browser=await chromium.launch();
try {
 const p=await browser.newPage({reducedMotion:'reduce'});
 const errors=[];
 p.on('pageerror',error=>errors.push(error.message));
 const html=await readFile(new URL('../index.html',import.meta.url));
 await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());
 await p.goto('http://localhost/');
 await p.waitForFunction(()=>!busy&&D&&!liveDirty);
 await p.evaluate(()=>document.fonts.ready);
 p.setDefaultTimeout(6000);
 // A one-sample impulse in the final row must survive display compression.
 await p.evaluate(()=>{
  window.originalSamples=D.arr;D.arr=new Float32Array(D.arr.length);
  D.arr[D.c.ns-1]=1;
 });
 await p.click('#wsCommands');
 await p.locator('#commandMenu').getByText('Linked sections').click();
 assert.deepEqual(await p.locator('#linkedViewer canvas').first().evaluate(cv=>
  [...cv.getContext('2d').getImageData(0,cv.height-1,1,1).data]),[255,0,0,255]);
 await p.keyboard.press('Escape');
 await p.evaluate(()=>{D.arr=window.originalSamples;delete window.originalSamples});
 await p.keyboard.press('b');
 await p.click('#run');
 await p.waitForFunction(()=>!busy&&D&&!liveDirty);
 assert.equal(await p.locator('#wsBookmarks .ws-probe-row').count(),1);
 await p.selectOption('#workspaceTab','6');
 await p.click('#procLoad');
 const project=await p.evaluate(()=>studioProjects.capture());
 assert(JSON.parse(project).processing.steps.length);
 await p.click('#wsCommands');
 await p.locator('#commandMenu').getByText('Dataset library').click();
 await p.fill('#datasetLibrary input','Audit');
 await p.getByText('Store current run',{exact:true}).click();
 await p.locator('#datasetLibrary section').waitFor();
 await p.reload();
 await p.waitForFunction(()=>!busy&&D&&!liveDirty);
 assert(await p.evaluate(text=>studioApplyProject(text),project));
 await p.waitForFunction(()=>!busy);
 assert.equal(await p.locator('#wsBookmarks .ws-probe-row').count(),1);
 assert.deepEqual(await p.evaluate(()=>studioLabSources.recipe()),JSON.parse(project).processing);
 await p.click('#wsCommands');
 await p.locator('#commandMenu').getByText('Dataset library').click();
 await p.locator('#datasetLibrary').getByText('Inspect',{exact:true}).click();
 assert.equal(await p.locator('#linkedViewer canvas').count(),4);
 const readout=p.locator('#linkedViewer output'),before=await readout.textContent();
 await p.locator('#linkedViewer canvas').first().press('ArrowRight');
 assert.notEqual(before,await readout.textContent());
 assert.equal(await p.locator('#linkedViewer canvas:visible').count(),2);
 await p.selectOption('#linkedViewer select','4');
 await p.keyboard.press('Escape');
 const lib=p.locator('#datasetLibrary');
 for(let j=0;j<3;j++){
  await lib.getByText('Compare',{exact:true}).click();
  await p.locator('#abClose').waitFor();
  assert.equal(await p.evaluate(()=>studioLabSources.runs().filter(r=>r.id.startsWith('saved-')).length),1);
  await p.keyboard.press('Escape');
  await p.click('#wsCommands');
  await p.locator('#commandMenu').getByText('Dataset library').click();
 }
 await lib.getByText('Unload comparison').click();
 await lib.getByText('Unload comparison').waitFor({state:'detached'});
 assert.equal(await p.evaluate(()=>studioLabSources.runs().filter(r=>r.id.startsWith('saved-')).length),0);
 const ready=p.waitForEvent('download');
 await lib.getByText('Back up project').click();
 const buffer=await readFile(await (await ready).path());
 const upload=async()=>{
  const chooser=p.waitForEvent('filechooser');
  await lib.getByText('Import backup').click();
  await (await chooser).setFiles({name:'test.seispack',mimeType:'application/octet-stream',buffer});
 };
 await upload();
 await lib.locator('section').nth(1).waitFor();
 assert.equal(await lib.locator('details').count(),2);
 buffer[buffer.length-1]^=1;
 await upload();
 await lib.getByText(/damaged project backup/).waitFor();
 assert.equal(await lib.locator('section').count(),2);
 await p.keyboard.press('Escape');
 await p.waitForFunction(()=>!busy&&D&&!liveDirty);
 for(const [width,height] of [[1366,768],[1280,720],[1920,1080],[2560,1440],[1440,900],[1024,768],[768,1024],[390,844],[360,800]]){
  await p.setViewportSize({width,height});
  if([1366,1024,390].includes(width)){
   await p.evaluate(()=>studioShell.layout('split'));
   for(const [panel,key] of [['advancedDisplay','palette'],['propertyDisplay','vpPalette']]){
    const details=p.locator('#'+panel);
    await details.evaluate(n=>n.open=true);
    await p.click('#'+key+'Trigger');
    const popup=p.locator('#'+key+'Popup');
    assert(await popup.evaluate(n=>{
     const r=n.getBoundingClientRect();
     return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&
      [24,62].every(y=>n.contains(document.elementFromPoint(r.left+18,r.top+y)));
    }),key+' menu clipped at '+width);
    await p.keyboard.press('Escape');
    assert(await popup.isHidden());
    await details.evaluate(n=>n.open=false);
   }
  }
  for(const mode of ['split','stack','earth','seismic']){
   const result=await p.evaluate(async mode=>{
    studioShell.layout(mode);
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
    const rect=s=>document.querySelector(s).getBoundingClientRect();
    const grip=rect('#wsSplitGrip'),run=rect('#run'),view=rect('#view'),model=rect('#model');
    return {run:run.width>0&&run.right<=innerWidth,divider:grip.width>0&&grip.height>0,
     seismic:view.width>0&&view.top<innerHeight/2,earth:model.width>0&&model.top<innerHeight/2,
     bottom:Math.max(model.bottom,view.bottom),limit:rect('#wsStatus').top};
   },mode);
   const msg=JSON.stringify({width,height,mode,result});
   assert(result.run,msg);
   if(mode==='earth')assert(result.earth,msg);
   else assert(result.seismic,msg);
   if(width>760){
    assert.equal(result.divider,['split','stack'].includes(mode),msg);
    assert(result.bottom<=result.limit+1,msg);
   }
   if(width===1366&&result.divider){
    const grip=await p.locator('#wsSplitGrip').boundingBox();
    const x=grip.x+grip.width/2,y=grip.y+grip.height/2;
    await p.mouse.move(x,y);await p.mouse.down();
    await p.mouse.move(x-(mode==='split'?40:0),y-(mode==='stack'?32:0),{steps:4});await p.mouse.up();
    const moved=await p.locator('#wsSplitGrip').boundingBox();
    assert(Math.abs(moved.x-grip.x)+Math.abs(moved.y-grip.y)>20,msg);
    await p.locator('#wsSplitGrip').dblclick();
   }
  }
 }
 await p.setViewportSize({width:1366,height:768});
 await p.selectOption('#dim','3D');
 await p.fill('#ly','250');
 await p.keyboard.press('Tab');
 await p.waitForFunction(()=>D?.c.ny>1&&!liveDirty&&!busy);
 await p.click('#wsCommands');
 await p.locator('#commandMenu').getByText('Linked sections').click();
 const location=await readout.textContent();
 await p.locator('#linkedViewer canvas').nth(1).press('ArrowLeft');
 assert.notEqual(await readout.textContent(),location);
 await p.keyboard.press('Escape');
 await p.click('#chooseRegional');
 await p.locator('#wsRegion').waitFor();
 const themes=await p.evaluate(()=>{
  const el=document.getElementById('bTheme');
  return Array.from(el.options,opt=>{
   el.value=opt.value;el.dispatchEvent(new Event('change'));
   const panel=document.getElementById('wsRegion');
   return getComputedStyle(panel).backgroundColor==='rgba(0, 0, 0, 0)'&&panel.querySelectorAll('button[aria-current=true]').length===1;
  });
 });
 assert(themes.length>=27&&themes.every(Boolean));
 assert.deepEqual(errors,[]);
 console.log('36 layout checks and divider drags passed');
}finally{await browser.close()}

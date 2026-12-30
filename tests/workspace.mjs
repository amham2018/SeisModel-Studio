import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const browser=await chromium.launch();
try {
 const p=await browser.newPage({reducedMotion:'reduce',viewport:{width:1366,height:768}});
 const errors=[];
 p.on('pageerror',error=>errors.push(error.message));
 const html=await readFile(new URL('../index.html',import.meta.url));
 await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());
 await p.goto('http://localhost/');await p.evaluate(()=>window.studioShell?.parameters(true));
 await p.waitForFunction(()=>!busy&&D&&!liveDirty);
 await p.evaluate(()=>document.fonts.ready);
 p.setDefaultTimeout(6000);
 const axes=p.locator('#seismicFlatFrame .studio-native-axes');
 assert.match(await axes.textContent(),/Crossline \(XL\)/);
 await p.locator('#proTools [aria-label="Display settings"]').click();
 await p.selectOption('#surveyAxes','distance');
 assert.match(await axes.textContent(),/Distance \(m\)/);
 await p.check('#surveyGrid');
 await p.uncheck('#surveyGrid');
 await p.selectOption('#surveyAxes','survey');
 await p.locator('#proTools [aria-label="Display settings"]').click();
 await p.dispatchEvent('#traceQC','click');
 await p.fill('#qcXL','2010');
 await p.click('#qcLocate button');
 await p.click('#qcPeak');
 const expected=await p.evaluate(()=>{
  const a=D.arr.slice(10*D.c.ns,11*D.c.ns);
  return {a:Array.from(a),peak:a.reduce((best,v,i)=>Math.abs(v)>Math.abs(a[best])?i:best,0)};
 });
 assert.equal(Number(await p.inputValue('#qcIndex')),expected.peak);
 const csvReady=p.waitForEvent('download');
 await p.click('#qcCSV');
 const rows=(await readFile(await (await csvReady).path(),'utf8')).trim().split('\n');
 assert.equal(rows.length,expected.a.length+1);
 assert.deepEqual(rows.slice(1).map(line=>Number(line.split(',').at(-1))),expected.a);
 await p.click('#qcJump');
 assert.match(await p.textContent('#cursor'),/IL 1000 \/ XL 2010/);
 await p.reload();
 await p.waitForFunction(()=>D&&!busy&&!liveDirty);
 const wiggle=p.locator('#proTools [aria-label="Wiggle traces"]');
 await p.evaluate(()=>{window.wiggleSamples=D.arr});
 await wiggle.click();
 assert.equal(await p.inputValue('#renderStyle'),'wigglePositive');
 assert.equal(await wiggle.getAttribute('aria-pressed'),'true');
 const raster=()=>p.evaluate(()=>{
  const cv=$('view'),w=cv.width,h=cv.height;
  const data=cv.getContext('2d').getImageData(w*.4,h*.4,w*.4,h*.4).data;
  let white=0,ink=0;
  for(let i=0;i<data.length;i+=4){
   if(data[i]===255&&data[i+1]===255&&data[i+2]===255)white++;
   if(data[i]<150&&data[i+1]<150&&data[i+2]<150)ink++;
  }
  return [white,ink];
 });
 const [paper,ink]=await raster();
 assert(paper>100&&ink>100);
 await p.locator('#proTools [aria-label="Display settings"]').click();
 await p.selectOption('#renderStyle','wigglePositive');
 await p.selectOption('#wiggleBackground','density');
 assert(await p.isVisible('#displayPaletteField'));
 await p.locator('#proTools [aria-label="Display settings"]').click();
 await wiggle.click();
 assert.equal(await p.inputValue('#renderStyle'),'interpolated');
 await wiggle.click();
 assert.equal(await p.inputValue('#renderStyle'),'wigglePositive');
 assert((await raster())[0]<paper);
 await wiggle.click();
 assert(await p.evaluate(()=>D.arr===window.wiggleSamples&&!liveDirty));
 await p.evaluate(()=>delete window.wiggleSamples);
 // Count actual trace strokes at full extent, including the final bin.
 await p.dispatchEvent('[data-step="0"]','click');
 await p.fill('#dx','10');
 await p.keyboard.press('Tab');
 await p.waitForFunction(()=>D?.c.nx===961&&!busy&&!liveDirty);
 await wiggle.click();
 const strokes=interval=>p.evaluate(step=>{
  const ctx=$('view').getContext('2d'),stroke=ctx.stroke;
  let count=0;
  ctx.stroke=function(){
   if(this.strokeStyle===$('traceColor').value)count++;
   return stroke.call(this);
  };
  try{$('traceSkip').value=step;draw();return count}
  finally{ctx.stroke=stroke}
 },interval);
 assert.equal(await strokes(1),961);
 assert.equal(await strokes(4),241);
 assert.equal(await strokes(1),961);
 await p.locator('#proTools [aria-label="Display settings"]').click();
 await p.selectOption('#renderStyle','wiggle');
 await p.click('#spreadTraces');
 assert(await p.evaluate(()=>zoom.zx>1&&num('traceSkip')===1));
 await p.reload();
 await p.waitForFunction(()=>D&&!liveDirty&&!busy);
 // Error notification preferences persist without suppressing status messages.
 await p.dispatchEvent('#wsPreferences','click');
 assert.equal(await p.locator('#wsShortcuts kbd').count(),12);
 assert(!(await p.innerText('#wsSettings')).includes('·'));
 await p.selectOption('#wsErrorPopups','off');
 await p.keyboard.press('Escape');
 await p.reload();
 await p.waitForFunction(()=>D&&!busy&&!liveDirty);
 assert.equal(await p.inputValue('#wsErrorPopups'),'off');
 await p.dispatchEvent('[data-step="3"]','click');
 await p.click('#marineGhosts summary');
 const manual=await p.evaluate(()=>studioProjects.capture());
 await p.selectOption('#ghostGeometry','1');
 await p.fill('#ghostWaterVelocity','0');
 await p.waitForFunction(()=>$('status').textContent.startsWith('Error: Enter a ghost water velocity'));
 assert(!await p.isVisible('#studioErrorPopup'));
 await p.dispatchEvent('#wsPreferences','click');
 assert.equal(await p.locator('#wsShortcuts kbd').count(),12);
 assert(!(await p.innerText('#wsSettings')).includes('·'));
 await p.selectOption('#wsErrorPopups','on');
 await p.keyboard.press('Escape');
 await p.locator('#studioErrorPopup').waitFor();
 assert.match(await p.innerText('#studioErrorMessage'),/water velocity/);
 await p.click('#studioErrorPopup button');
 await p.fill('#ghostWaterVelocity','1480');
 await p.fill('#gunDepth','6.5');
 await p.fill('#receiverDepth','10');
 await p.click('#ghostSwitch');
 await p.click('#receiverGhostSwitch');
 await p.waitForFunction(()=>!busy&&!liveDirty&&D?.c.ghost===50&&D.c.receiverGhost===50);
 const geometry=await p.evaluate(()=>studioProjects.capture());
 const model=JSON.parse(geometry);
 assert.equal(model.ghostDelay,13000/1480);
 assert.equal(model.receiverDelay,20000/1480);
 assert.deepEqual(await p.evaluate(()=>[D.c.ghostDelay,D.c.receiverDelay]),[model.ghostDelay,model.receiverDelay]);
 assert(!await p.isVisible('#ghostDelay'));
 assert.match(await p.innerText('#ghostTiming'),/8.784 ms.*13.514 ms/);
 const legacyModel=JSON.parse(manual);
 for(const k of ['ghostGeometry','ghostWaterVelocity','gunDepth','receiverDepth'])delete legacyModel[k];
 assert(await p.evaluate(t=>studioApplyProject(t),JSON.stringify(legacyModel)));
 await p.waitForFunction(()=>D&&!liveDirty&&!busy);
 assert.equal(await p.inputValue('#ghostGeometry'),'0');
 assert.deepEqual(await p.evaluate(()=>[D.c.ghostDelay,D.c.receiverDelay]),[24,12]);
 assert(await p.evaluate(t=>studioApplyProject(t),geometry));
 await p.waitForFunction(()=>D&&!liveDirty&&!busy);
 assert.deepEqual(await p.evaluate(()=>[D.c.ghostWaterVelocity,D.c.gunDepth,D.c.receiverDepth]),[1480,6.5,10]);
 await p.reload();
 await p.waitForFunction(()=>D&&!liveDirty&&!busy);
 // A one-sample impulse in the final row must survive display compression.
 await p.evaluate(()=>{
  window.originalSamples=D.arr;D.arr=new Float32Array(D.arr.length);
  D.arr[D.c.ns-1]=1;
 });
 await p.dispatchEvent('#wsCommands','click');
 await p.locator('#commandMenu').getByText('Linked sections').click();
 assert.deepEqual(await p.locator('#linkedViewer canvas').first().evaluate(cv=>
  [...cv.getContext('2d').getImageData(0,cv.height-1,1,1).data]),[255,0,0,255]);
 const inline=p.locator('#linkedViewer canvas').first();
 await inline.click({position:{x:1,y:await inline.evaluate(cv=>cv.clientHeight-1)}});
 assert.match(await p.locator('#linkedViewer output').innerText(),/3300.00 m \/ Amplitude 1.0000/);
 await p.keyboard.press('Escape');
 await p.evaluate(()=>{
  D.arr.fill(0);
  studioLabSources.retain('Blank',{c:D.c,arr:D.arr.slice()},'blank');
  D.arr[1]=1;D.arr[2*D.c.ns+1]=-1;
  studioComparison.open();
 });
 await p.waitForFunction(()=>{
  const cv=document.querySelector('#abPanels [data-series="2"] canvas');
  return cv&&cv.width===cv.clientWidth&&cv.height===cv.clientHeight;
 });
 for(const series of [1,2]){
  const cv=p.locator('#abPanels [data-series="'+series+'"] canvas');
  for(const sign of [1,-1]){
   const pixel=await cv.evaluate((el,sign)=>{
    const pixels=el.getContext('2d').getImageData(0,0,el.width,el.height).data;
    for(let k=0;k<pixels.length;k+=4)if(sign*(pixels[k]-pixels[k+2])>100)
     return {x:k/4%el.width+.5,y:Math.floor(k/4/el.width)+.5};
   },sign);
   assert(pixel,'Missing signed impulse in series '+series);
   await cv.hover({position:pixel});
   assert((await p.locator('#abPoint').textContent()).includes('5 m   A 0.000   B '+sign+'.000'));
  }
 }
 await p.click('#abClose');
 await p.evaluate(()=>studioLabSources.release('blank'));
 await p.evaluate(()=>{D.arr=window.originalSamples;delete window.originalSamples});
 await p.keyboard.press('b');
 await p.click('#run');
 await p.waitForFunction(()=>!busy&&D&&!liveDirty);
 assert.equal(await p.locator('#wsBookmarks .ws-probe-row').count(),1);
 await p.selectOption('#workspaceTab','6',{force:true});
 await p.click('#procLoad');
 const sourceChoice=await p.evaluate(()=>{
   const input=document.getElementById('procOriginal');
   if(input.checked)input.click();
   const saved=JSON.parse(studioProjects.capture()).processing;
   input.checked=true;
   studioLabSources.restoreRecipe(saved);
   const restored=input.checked;
   studioLabSources.restoreRecipe({...saved,startFromOriginal:undefined});
   const legacy=input.checked;
   studioLabSources.restoreRecipe(saved);
   return {saved,restored,legacy};
 });
 assert.equal(sourceChoice.restored,false);
 assert.equal(sourceChoice.legacy,true);
 const workflowDownload=p.waitForEvent('download');
 await p.evaluate(()=>document.getElementById('procExport').click());
 const recipeFile=JSON.parse(await readFile(await (await workflowDownload).path(),'utf8'));
 assert.equal(recipeFile.startFromOriginal,false);
 assert.equal(recipeFile.applicationVersion,await p.locator('meta[name="version"]').getAttribute('content'));
 assert.equal(recipeFile.samplingUnit,recipeFile.domain==='Depth'?'m':'s');
 assert.deepEqual(recipeFile.stages,sourceChoice.saved.steps);
 assert(await p.locator('#procSourceNote').isVisible());
 const project=await p.evaluate(()=>studioProjects.capture());
 assert(JSON.parse(project).processing.steps.length);
 await p.dispatchEvent('#wsCommands','click');
 await p.locator('#commandMenu').getByText('Dataset library').click();
 await p.fill('#datasetLibrary input[aria-label="Dataset name"]','Audit');
 await p.getByText('Store current run',{exact:true}).click();
 await p.locator('#datasetLibrary section').waitFor();
 await p.fill('#datasetSearch','audit XL 2000');
 assert.equal(await p.locator('#datasetLibrary section:visible').count(),1);
 await p.selectOption('#datasetDomain','Time');
 assert.equal(await p.locator('#datasetLibrary section:visible').count(),0);
 await p.selectOption('#datasetDomain','Depth');
 assert.equal(await p.locator('#datasetLibrary section:visible').count(),1);
 await p.reload();
 await p.waitForFunction(()=>!busy&&D&&!liveDirty);
 assert(await p.evaluate(text=>studioApplyProject(text),project));
 await p.waitForFunction(()=>!busy);
 assert.equal(await p.locator('#wsBookmarks .ws-probe-row').count(),1);
 assert.deepEqual(await p.evaluate(()=>studioLabSources.recipe()),JSON.parse(project).processing);
 await p.dispatchEvent('#wsCommands','click');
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
  // A closed viewer leads back to the model, so the library is opened again.
  if(!await lib.isVisible()){await p.dispatchEvent('#wsCommands','click');await p.locator('#commandMenu').getByText('Dataset library').click()}
  await lib.getByText('Compare',{exact:true}).click();
  await p.locator('#abClose').waitFor();
  assert.equal(await p.evaluate(()=>studioLabSources.runs().filter(r=>r.id.startsWith('saved-')).length),1);
  await p.keyboard.press('Escape');
  await p.dispatchEvent('#wsCommands','click');
  await p.locator('#commandMenu').getByText('Dataset library').click();
 }
 await lib.getByText('Unload comparison').click();
 await lib.getByText('Unload comparison').waitFor({state:'detached'});
 assert.equal(await p.evaluate(()=>studioLabSources.runs().filter(r=>r.id.startsWith('saved-')).length),0);
 await p.keyboard.press('Escape');
 await p.click('#wsName');
 await p.fill('#projectName','Renamed survey');
 await p.click('#projectRename');
 await p.click('#projectClose');
 await p.dispatchEvent('#wsCommands','click');
 await p.locator('#commandMenu').getByText('Dataset library').click();
 await lib.locator('summary').filter({hasText:'Renamed survey'}).waitFor();
 const ready=p.waitForEvent('download');
 await lib.getByText('Back up project').click();
 const buffer=await readFile(await (await ready).path());
 const upload=async(data=buffer)=>{
  const chooser=p.waitForEvent('filechooser');
  await lib.getByText('Import backup').click();
  await (await chooser).setFiles({name:'test.seispack',mimeType:'application/octet-stream',buffer:data});
 };
 await upload();
 await lib.locator('section').nth(1).waitFor();
 assert.equal(await lib.locator('details').count(),2);
 assert.equal(await lib.locator('summary').filter({hasText:'Renamed survey'}).count(),2);
 const first=4+buffer.readUInt32BE(0);
 const header=JSON.parse(buffer.subarray(4,first));
 assert.equal(header.format,'SeisPack-2');
 const runStart=first+header.project[0];
 assert.equal(JSON.parse(buffer.subarray(first,runStart)).projectName,'Renamed survey');
 const original=JSON.parse(buffer.subarray(runStart,runStart+header.manifest[0][0]));
 assert.equal(JSON.parse(original.settings).projectName,JSON.parse(project).projectName);
 buffer[first]^=1;
 await upload();
 await lib.getByText(/damaged project backup/).waitFor();
 buffer[first]^=1;
 await lib.locator('output').evaluate(el=>el.textContent='');
 buffer[buffer.length-1]^=1;
 await upload();
 await lib.getByText(/damaged project backup/).waitFor();
 assert.equal(await lib.locator('section').count(),2);
 // Older packages contain only run chunks and no separate project state.
 const legacy=Buffer.from(JSON.stringify({format:'SeisPack-1',manifest:header.manifest}));
 const prefix=Buffer.alloc(4);prefix.writeUInt32BE(legacy.length);
 buffer[buffer.length-1]^=1;
 await upload(Buffer.concat([prefix,legacy,buffer.subarray(runStart)]));
 await lib.locator('section').nth(2).waitFor();
 await lib.locator('details').filter({hasText:'Renamed survey'}).getByText('Restore project',{exact:true}).click();
 await p.locator('#libraryPrompt form button').click();
 await lib.waitFor({state:'hidden'});
 const restored=await p.evaluate(()=>JSON.parse(studioProjects.capture()));
 assert.equal(restored.projectName,'Renamed survey');
 assert.notEqual(restored.libraryId,JSON.parse(project).libraryId);
 assert.deepEqual(restored.processing,JSON.parse(project).processing);
 await p.waitForFunction(()=>!busy&&D&&!liveDirty);
 for(const [width,height] of [[1366,768],[1280,720],[1920,1080],[2560,1440],[1440,900],[1024,768],[768,1024],[390,844],[360,800]]){
  await p.setViewportSize({width,height});
  if([1366,1024,390].includes(width)){
   await p.evaluate(()=>studioShell.layout('split'));
   for(const [panel,key] of [['advancedDisplay','palette'],['propertyDisplay','vpPalette']]){
    await p.evaluate(()=>studioTool.show('display'));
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
  await p.evaluate(()=>studioTool.leave());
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
 await p.dispatchEvent('[data-step="0"]','click');
 await p.selectOption('#dim','3D');
 await p.fill('#ly','250');
 await p.keyboard.press('Tab');
 await p.waitForFunction(()=>D?.c.ny>1&&!liveDirty&&!busy);
 await p.selectOption('#display','Crossline section');
 assert.match(await axes.textContent(),/Inline \(IL\)/);
 await p.dispatchEvent('#traceQC','click');
 await p.fill('#qcIL','1001');
 await p.click('#qcLocate button');
 await p.click('#qcJump');
 assert.equal(await p.inputValue('#display'),'Crossline section');
 assert.match(await p.textContent('#cursor'),/IL 1001/);
 await wiggle.click();
 assert.equal(await p.inputValue('#renderStyle'),'wigglePositive');
 await p.selectOption('#display','Time slice');
 assert(await wiggle.isDisabled());
 assert.match(await axes.textContent(),/Crossline \(XL\)/);
 await p.dispatchEvent('#traceQC','click');
 await p.fill('#qcXL','2001');
 await p.click('#qcLocate button');
 await p.click('#qcJump');
 assert.equal(await p.inputValue('#display'),'Time slice');
 assert.match(await p.textContent('#cursor'),/XL 2001/);
 await p.selectOption('#display','Inline section');
 assert.equal(await wiggle.getAttribute('aria-pressed'),'true');
 await wiggle.click();
 await p.dispatchEvent('#wsCommands','click');
 await p.locator('#commandMenu').getByText('Linked sections').click();
 const location=await readout.textContent();
 await p.locator('#linkedViewer canvas').nth(1).press('ArrowLeft');
 assert.notEqual(await readout.textContent(),location);
 await p.keyboard.press('Escape');
 await p.dispatchEvent('#chooseRegional','click');
 await p.locator('#wsRegion button[aria-current=true]').waitFor({state:'attached'});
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

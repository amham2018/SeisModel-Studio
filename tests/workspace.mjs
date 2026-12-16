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
 for(const [width,height] of [[1366,768],[1280,720],[1920,1080],[2560,1440],[1440,900],[1024,768],[768,1024],[390,844],[360,800]]){
  await p.setViewportSize({width,height});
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
 assert.deepEqual(errors,[]);
 console.log('36 layout checks and divider drags passed');
}finally{await browser.close()}

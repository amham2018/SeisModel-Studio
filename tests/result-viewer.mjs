import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
try{
 const page=await browser.newPage({viewport:{width:1500,height:950},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(8000);
 const html=await readFile(new URL('../index.html',import.meta.url));
 await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());
 await page.goto('http://localhost/');await page.evaluate(()=>window.studioShell?.parameters(true));
 const ready=()=>page.waitForFunction(()=>D&&!busy&&!liveDirty&&!labJobActive,null,{timeout:30000});
 await ready();
 const run=async id=>{await page.evaluate(i=>$(i).click(),id);await ready();await page.waitForTimeout(300)};
 const idle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const pixels=id=>page.evaluate(i=>{const c=$(i),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let a=0;for(let k=0;k<d.length;k+=16)a=(a*31+d[k]+3*d[k+1]+7*d[k+2])|0;return a},id);
 const state=name=>page.evaluate(n=>({...studioResultViews.find(v=>v.name===n).state}),name);

 // A small 3D survey, so every plane exists.
 await page.evaluate(()=>{for(const [id,v] of [['dim','3D'],['lx','1200'],['ly','400']])if($(id)){$(id).value=v;$(id).dispatchEvent(new Event('input',{bubbles:true}));$(id).dispatchEvent(new Event('change',{bubbles:true}))}});
 await page.waitForTimeout(600);await ready();
 const c=await page.evaluate(()=>({nx:D.c.nx,ny:D.c.ny,ns:D.c.ns,step:verticalStep(D.c)}));assert(c.ny>2,'Three-dimensional survey');
 const before=await page.evaluate(()=>{let a=0;for(const v of D.arr)a=(a*31+Math.round(v*1e6))|0;return a});

 // Lab: every control changes the picture, and Fit restores it.
 await run('labAttrRun');await run('labAttrCompare');
 const tool=(panel,label)=>page.locator('#'+panel+' [data-rv="'+label+'"]'),lab=label=>tool('labResults',label);
 const plain=await pixels('labCanvas');
 const differs=async(what,fn)=>{const a=await pixels('labCanvas');await fn();await idle();assert.notEqual(await pixels('labCanvas'),a,what)};
 await differs('Gain',()=>lab('More gain').click());await differs('Less gain',()=>lab('Less gain').click());assert.equal(await pixels('labCanvas'),plain);
 await differs('Wiggle on',()=>lab('Wiggle').click());assert.equal(await lab('Wiggle').getAttribute('aria-pressed'),'true');
 await differs('Wiggle off',()=>lab('Wiggle').click());
 await differs('3D on',()=>lab('3D').click());await differs('3D off',()=>lab('3D').click());
 await page.locator('#labResults .rv-more>summary').click();await page.waitForTimeout(150);
 const field=label=>page.locator('#labResults .rv-fields').getByLabel(label,{exact:true});
 await differs('Palette',()=>field('Palette').selectOption('viridis'));await differs('Automatic palette',()=>field('Palette').selectOption(''));
 await differs('Polarity',()=>field('Polarity').selectOption('-1'));await field('Polarity').selectOption('1');
 await differs('Pseudo-relief',()=>field('Style').selectOption('relief'));await field('Style').selectOption('density');
 await differs('Grid',()=>field('Reference grid').check());await field('Reference grid').uncheck();
 await differs('Velocity',()=>field('Interval velocity (Vp)').check());await field('Interval velocity (Vp)').uncheck();
 await idle();assert.equal(await pixels('labCanvas'),plain,'Display settings undo cleanly');
 await page.locator('#labResults .rv-more>summary').click();await page.waitForTimeout(150);

 // Pointer: wheel, pan, double click, exact readout.
 const box=await page.locator('#labCanvas').boundingBox(),at=(u,v)=>[box.x+box.width*u,box.y+box.height*v];
 await page.mouse.move(...at(.25,.4));await page.mouse.wheel(0,-200);await idle();
 let s=await state('Lab results');assert(s.zx>1.1&&s.zy>1.1,'Wheel zoom');
 for(let i=0;i<4;i++)await lab('Zoom in').click();
 s=await state('Lab results');await page.mouse.move(...at(.25,.4));await page.mouse.down();await page.mouse.move(...at(.2,.3),{steps:4});await page.mouse.up();
 const moved=await state('Lab results');assert(moved.x>s.x&&moved.y>s.y,'Drag pans');
 await page.mouse.dblclick(...at(.25,.4));s=await state('Lab results');assert.deepEqual([s.x,s.y,s.zx,s.zy],[0,0,1,1]);
 await idle();
 const probe=await page.evaluate(()=>{const v=studioResultViews.find(v=>v.name==='Lab results'),b=v.box(),r=$('labCanvas').getBoundingClientRect(),i=5,j=40;return {x:r.left+b.px(i),y:r.top+b.py(j),i,j,value:D.arr[(num('iy')*D.c.nx+i)*D.c.ns+j],xl:D.c.xl+i*D.c.step}});
 await page.mouse.move(probe.x,probe.y);
 const words=await page.locator('#labResults .rv-readout').innerText();
 assert.match(words,new RegExp('Crossline '+probe.xl+' / (Depth|Time) '+probe.j*c.step));
 assert(Math.abs(Number(/Input seismic (\S+)/.exec(words)[1])-probe.value)<=Math.abs(probe.value)*1e-3+1e-9,words);

 // Measure: known trace and sample spacing.
 await page.keyboard.press('m');assert.equal(await lab('Measure').getAttribute('aria-pressed'),'true');
 await page.mouse.click(probe.x,probe.y);
 const next=await page.evaluate(()=>{const b=studioResultViews.find(v=>v.name==='Lab results').box(),r=$('labCanvas').getBoundingClientRect();return [r.left+b.px(9),r.top+b.py(60),4*D.c.dx]});
 await page.mouse.click(next[0],next[1]);
 assert.match(await page.locator('#labResults .rv-readout').innerText(),new RegExp('distance '+next[2]+' m / Δ\\w+ '+20*c.step));
 await lab('Measure').click();

 // Trace panel shows and exports the samples under the cursor.
 await lab('Trace').click();await page.locator('#labCanvas').focus();await page.keyboard.press('ArrowRight');
 const saved=page.waitForEvent('download');await page.locator('#labResults .rv-trace button').click();
 const rows=(await readFile(await (await saved).path(),'utf8')).split('\n');assert.equal(rows.length,c.ns+1);
 await lab('Trace').click();
 const image=page.waitForEvent('download');await lab('Image').click();
 assert.equal((await readFile(await (await image).path())).subarray(1,4).toString(),'PNG');

 // Section choice, position and the link to the main section.
 const place=page.locator('#labResults .rv-place');
 await place.locator('select').selectOption('crossline');await place.locator('input').fill('3');await idle();
 assert.equal(await page.inputValue('#labAttrSlice'),'crossline');
 await lab('Link').click();await place.locator('select').selectOption('inline');await place.locator('input').fill('2');await idle();
 assert.deepEqual(await page.evaluate(()=>[val('display'),val('iy')]),['Inline section','2']);
 await lab('Zoom in').click();await idle();assert.equal(await page.evaluate(()=>zoom.zx),(await state('Lab results')).zx);
 await page.evaluate(()=>{$('iy').value=1;$('iy').dispatchEvent(new Event('input',{bubbles:true}))});await idle();
 assert.equal(await place.locator('input').inputValue(),'1');await lab('Link').click();
 await place.locator('select').selectOption('horizontal');await idle();assert(!(await lab('Wiggle').isVisible()),'No wiggles on a map');

 // Horizon picks follow the zoom.
 await page.evaluate(()=>$('labPickStart').click());await page.waitForTimeout(200);
 for(let i=0;i<3;i++)await lab('Zoom in').click();await idle();
 const spot=await page.evaluate(()=>{const s=studioResultViews.find(v=>v.name==='Lab results'),b=s.box(),r=$('labCanvas').getBoundingClientRect(),i=Math.round((s.state.x+.5/s.state.zx)*D.c.nx),j=Math.round((s.state.y+.5/s.state.zy)*D.c.ns);return {x:r.left+b.px(i),y:r.top+b.py(j),i,j}});
 await page.mouse.click(spot.x,spot.y);await page.waitForTimeout(150);
 assert.match(await page.innerText('#labResultText'),/1 picks/);
 const stored=await page.evaluate(()=>{const r=window.studioInterpretation.record();return r.sets[r.active].points.at(-1)});assert.deepEqual([stored.x,stored.j],[spot.i,spot.j],'Pick lands on the clicked sample while zoomed');
 await page.evaluate(()=>$('studioPickStop').click());

 // The other tabs carry the same tools.
 for(const [id,tab,name,canvas] of [['rdCompute','rdOutput','Research result','rdPlot'],['sg47Run','sg47Results','Structural sections','sg47Seis'],['pre46Run','pre46Results','Prestack gather','pre46Canvas'],['tunRun','tunResults','Wedge section','tunSection']]){
  if(id==='pre46Run')await page.evaluate(()=>{$('pre46Model').value='reference'});
  await run(id);await page.waitForFunction(t=>!$(t).hidden,tab,{timeout:20000});await page.click('[data-result='+tab+']');await idle();
  for(const label of ['Wiggle','More gain','Zoom in','3D']){
   const a=await pixels(canvas);await tool(tab,label).click();await idle();assert.notEqual(await pixels(canvas),a,name+' / '+label);
   if(label==='3D')await tool(tab,label).click();
  }
  assert((await state(name)).zx>1);await tool(tab,'Fit').click();assert.equal((await state(name)).zx,1);
 }
 // The older gather controls stay in step.
 await page.click('[data-result=pre46Results]');await tool('pre46Results','Zoom in').click();
 assert(Number(await page.inputValue('#pre46ZoomX'))>1);
 await run('labRGBRun');await page.waitForTimeout(400);
 const rgb=await pixels('studioRGBCanvas');await tool('studioRGBResults','Zoom in').click();await idle();assert.notEqual(await pixels('studioRGBCanvas'),rgb);
 assert(!(await tool('studioRGBResults','Wiggle').isVisible()));
 await tool('studioRGBResults','Enlarge').click();assert(await page.evaluate(()=>!!document.documentElement.dataset.focus));await page.keyboard.press('Escape');

 assert.equal(await page.evaluate(()=>{let a=0;for(const v of D.arr)a=(a*31+Math.round(v*1e6))|0;return a}),before,'Viewing never changes the data');
 await page.setViewportSize({width:390,height:844});await page.click('[data-result=labResults]');await idle();
 assert(await page.locator('#labResults').evaluate(n=>n.scrollWidth<=n.clientWidth+1),'Fits a phone');
 assert.deepEqual(errors,[]);
 console.log('Result viewers: gain, wiggles, palettes, relief, 3D, zoom, pan, measure, trace, link, picks and export passed');
}finally{await browser.close()}

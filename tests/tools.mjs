import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch();
const start=async(setup)=>{const p=await browser.newPage({viewport:{width:1500,height:900}}),errors=[];p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.dismiss());await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/');await ready(p);return {p,errors}};
const ready=p=>p.waitForFunction(()=>D&&!busy&&!liveDirty,null,{timeout:60000});
// How much a plot varies: a blank canvas has one colour.
const inked=(p,s)=>p.locator(s).first().evaluate(cv=>{const d=cv.getContext('2d').getImageData(cv.width*.2,cv.height*.2,cv.width*.6,cv.height*.5).data,set=new Set();for(let i=0;i<d.length;i+=404)set.add(d[i]<<16|d[i+1]<<8|d[i+2]);return set.size});

// Every function of the menu opens a window, or changes the view, without an error.
const everything=async()=>{
 const {p,errors}=await start(),names=await p.evaluate(()=>Object.entries(studioMenu.functions).filter(([g])=>!['View','Project'].includes(g)).flatMap(([g,a])=>a.map(([n],i)=>[g,i,n])));assert(names.length>55);
 const plain=new Set(['Ray paths','Capture baseline','Inspired models','Regional model','3D view']);
 for(const [g,i,n] of names){
  if(n==='Regional model')continue;
  await p.evaluate(([g,i])=>studioMenu.functions[g][i][2](),[g,i]);if(!plain.has(n))await p.waitForFunction(()=>document.querySelector('dialog[open]')||spectrumWindow.matches(':popover-open')||document.documentElement.hasAttribute('data-tool-window'),null,{timeout:8000}).catch(()=>{});await p.waitForTimeout(60);
  const r=await p.evaluate(()=>{const d=[...document.querySelectorAll('dialog[open]')].at(-1),a=document.querySelector('#workspace>aside'),s=spectrumWindow.matches(':popover-open'),tool=document.documentElement.hasAttribute('data-tool-window');return {dialog:d?.id,tool,spectrum:s,title:tool?a.querySelector('.pro-win-title').textContent:'',controls:tool?[...a.querySelectorAll('#parameterScroll :is(input,select,button)')].filter(n=>n.checkVisibility()).length:0,seismic:tool&&a.querySelector('[data-plot=seismic]').checkVisibility()}});
  if(!plain.has(n))assert(r.dialog||r.tool||r.spectrum,g+' / '+n+' opens a window');
  if(r.tool&&!r.dialog&&!r.spectrum){assert(r.controls>0,n+' has controls');assert(r.seismic,n+' shows the seismic')}
  await p.evaluate(()=>{for(const d of [...document.querySelectorAll('dialog[open]')].reverse())d.close();if(spectrumWindow.matches(':popover-open'))studioSpectrum.close();studioTool.leave();if(D&&$('rayVisible').checked)$('rayVisible').click()});
 }
 assert.deepEqual(errors,[]);await p.close();
};
const window1=async()=>{
 const {p,errors}=await start();assert(!await p.isVisible('#workspace>aside'),'Settings start closed');
 // One function, its controls only, the seismic and optional velocity.
 await p.locator('.pro-tabs button',{hasText:'Modelling'}).click();await p.locator('.pro-panel:visible button',{hasText:'Noise'}).click();
 const box='#workspace>aside';assert.equal(await p.textContent(box+' .pro-win-title'),'Noise');assert(await p.isVisible('#noise'));assert(!await p.isVisible('#ghost'));assert(await inked(p,box+' [data-plot=seismic]')>20);assert(!await p.isVisible(box+' [data-plot=velocity]'));
 await p.locator(box+' .pro-win-show',{hasText:'Velocity'}).click();await p.waitForTimeout(150);assert(await inked(p,box+' [data-plot=velocity]')>8);
 // A change reaches the seismic in the window; Before shows what it was.
 const image=()=>p.locator(box+' [data-plot=seismic]').evaluate(c=>c.toDataURL()),a=await image();await p.fill('#noise','40');await p.locator('#noise').dispatchEvent('change');await p.waitForTimeout(100);await ready(p);await p.waitForTimeout(200);const b=await image();assert.notEqual(a,b);
 const hold=await p.locator(box+' .pro-preview-head button',{hasText:'Before'}).boundingBox();await p.mouse.move(hold.x+5,hold.y+5);await p.mouse.down();await p.waitForTimeout(150);assert.match(await p.textContent(box+' .pro-preview-foot'),/Before/);const was=await image();assert.notEqual(was,b);await p.mouse.up();await p.waitForTimeout(150);assert.equal(await image(),b);
 // Zoom, move, dock, close.
 const s=await p.locator(box+' [data-plot=seismic]').boundingBox();await p.mouse.move(s.x+200,s.y+90);await p.mouse.wheel(0,-300);await p.waitForTimeout(150);assert.notEqual(await image(),b);await p.locator(box+' .pro-preview-head button',{hasText:'Fit'}).click();await p.waitForTimeout(150);assert.equal(await image(),b);
 const t=await p.locator(box+' .pro-win').boundingBox();await p.mouse.move(t.x+150,t.y+15);await p.mouse.down();await p.mouse.move(t.x+230,t.y+55,{steps:3});await p.mouse.up();const m=await p.locator(box).boundingBox(),q=await p.locator(box+' .pro-preview').boundingBox();assert(Math.abs(m.x-t.x-80)<3);assert(Math.abs(q.x+q.width-m.x-m.width)<4,'The seismic moves with its window');
 await p.locator(box+' .pro-win-show',{hasText:'Dock'}).click();assert(!await p.isVisible(box+' .pro-win'));assert(await p.isVisible('#noise'));assert(await p.isVisible('#ghost')||await p.locator('#ghost').count()===1);
 await p.locator('.pro-panel:visible button',{hasText:'Ghosts'}).click();assert.equal(await p.textContent(box+' .pro-win-title'),'Ghosts');await p.keyboard.press('Escape');assert(await p.isVisible(box),'Docked again');assert(!await p.isVisible(box+' .pro-win'));await p.click('[aria-label="Close settings"]');assert(!await p.isVisible(box));
 assert.deepEqual(errors,[]);await p.close();
};
const menu=async()=>{
 const {p,errors}=await start(),v=await p.locator('#view').boundingBox(),at=await p.evaluate(()=>{const {w,h}=studioPlotSizes.get(view);return [58+.3*(w-78),24+.4*(h-53)]});
 const open=()=>p.mouse.click(v.x+at[0],v.y+at[1],{button:'right'});await open();const r=await p.locator('#proMenu').boundingBox();assert(Math.abs(r.x-v.x-at[0])<3,'Opens at the pointer');assert.match(await p.textContent('#proMenu>strong'),/Crossline 207\d, 13\d\d m/);
 await p.hover('#proMenu [data-group=Processing]');assert(await p.isVisible('#proMenuSub >> text=Curvelet'));await p.keyboard.press('Escape');assert(!await p.isVisible('#proMenu'));
 await open();await p.locator('#proMenu button',{hasText:'Trace QC here'}).click();assert.match(await p.inputValue('#qcXL'),/^207\d$/);await p.evaluate(()=>traceInspector.close());
 await open();await p.locator('#proMenu button',{hasText:'Place well here'}).click();await p.mouse.move(5,5);await p.waitForTimeout(150);assert.match(await p.textContent('#proLog'),/28\d\d m|29\d\d m/);
 await open();await p.locator('#proMenu button',{hasText:'Add body here'}).click();assert.equal(await p.textContent('#workspace>aside .pro-win-title'),'Bodies');const x=Number(await p.inputValue('#rdX')),z=Number(await p.inputValue('#rdZ'));assert(Math.abs(x-2880)<60&&Math.abs(z-1320)<30);
 const n=await p.locator('#rdBody option').count();await p.click('#rdAdd');assert.equal(await p.locator('#rdBody option').count(),n+1);await ready(p);
 // The preview inside the window has the same menu.
 const s=await p.locator('#workspace>aside [data-plot=seismic]').boundingBox();await p.mouse.click(s.x+s.width/2,s.y+s.height/2,{button:'right'});assert(await p.isVisible('#proMenu'));await p.fill('#proMenu input','noise');assert.equal(await p.locator('#proMenu [role=menuitem]').count(),1);await p.keyboard.press('Enter');await p.waitForTimeout(100);assert.equal(await p.textContent('#workspace>aside .pro-win-title'),'Noise');await p.keyboard.press('Escape');
 await open();await p.locator('#proMenu button',{hasText:'Spectrum around here'}).click();assert.equal(await p.evaluate(()=>studioSpectrum.windows.list.length),1);await p.evaluate(()=>studioSpectrum.close());
 await open();await p.locator('#proMenu button',{hasText:/Edit layer/}).click();await p.waitForTimeout(100);await p.evaluate(()=>document.querySelector('.pro-context').click());assert(await p.isVisible('#proEdit input'));
 await p.locator('#model').click({button:'right',position:{x:150,y:200}});assert.match(await p.textContent('#proMenu>strong'),/Crossline/);await p.keyboard.press('Escape');
 assert.deepEqual(errors,[]);await p.close();
};
// The wavelet window models its unapplied settings: equal to the section that Apply then generates.
const drafts=async()=>{
 const {p,errors}=await start();await p.evaluate(()=>$('waveSetupOpen').click());const settled=()=>p.waitForFunction(()=>{const d=studioPreview.views.get(waveSetup).draft;return d?.a&&!d.busy},null,{timeout:30000});await settled();
 const same=()=>p.evaluate(()=>{const d=studioPreview.views.get(waveSetup).draft;let m=0;for(let i=0;i<d.a.length;i++)m=Math.max(m,Math.abs(d.a[i]-D.arr[i]));return [m,d.a.length===D.arr.length]});assert.deepEqual(await same(),[0,true],'Unchanged settings give the generated samples');
 await p.fill('#freq','35');await p.locator('#freq').dispatchEvent('change');await p.waitForFunction(()=>{const d=studioPreview.views.get(waveSetup).draft;return d?.a&&!d.busy&&d.c.freq===35},null,{timeout:30000});assert((await same())[0]>.01);
 const kept=await p.evaluate(()=>{window.kept=studioPreview.views.get(waveSetup).draft.a.slice();return kept.length});await p.locator('#waveSetup button',{hasText:/^Apply$/}).click();await p.waitForTimeout(300);await ready(p);assert.equal(await p.evaluate(()=>D.c.freq),35);assert.equal(await p.evaluate(()=>{let m=0;for(let i=0;i<kept.length;i++)m=Math.max(m,Math.abs(kept[i]-D.arr[i]));return m}),0,'Apply gives the previewed samples');assert(kept);
 // A 3D time survey can step through lines inside the window.
 await p.evaluate(()=>{for(const [id,v] of [['domain','Time'],['dim','3D'],['dy','100'],['ly','500']]){const n=$(id);n.value=v;for(const t of ['input','change'])n.dispatchEvent(new Event(t,{bubbles:true}))}});await p.waitForTimeout(300);await ready(p);await p.evaluate(()=>studioTool.show(0));await p.waitForTimeout(150);const box='#workspace>aside';
 await p.locator(box+' [aria-label="Section position"]').fill('3');await p.waitForTimeout(150);assert.match(await p.textContent(box+' .pro-preview-head strong'),/Inline 1003/);await p.locator(box+' [aria-label="Section"]').selectOption('crossline');await p.waitForTimeout(150);assert.match(await p.textContent(box+' .pro-preview-head strong'),/Crossline/);assert(await inked(p,box+' [data-plot=seismic]')>20);
 // A processed result appears in the window, with a choice between both.
 await p.locator(box+' [aria-label="Section"]').selectOption('inline');await p.evaluate(()=>studioTool.show(6));await p.waitForTimeout(150);const image=()=>p.locator(box+' [data-plot=seismic]').evaluate(c=>c.toDataURL()),raw=await image(),from=p.locator(box+' [aria-label="Seismic result"]');assert(!await from.isVisible());
 await p.evaluate(()=>$('labProcess').click());await p.waitForFunction(()=>studioLabSources.runs().some(r=>r.id==='processed'),null,{timeout:30000});await p.waitForTimeout(300);assert.equal(await from.inputValue(),'processed');assert.notEqual(await image(),raw);await from.selectOption('original');await p.waitForTimeout(150);assert.equal(await image(),raw);
 // The window stays on a smaller screen.
 await p.setViewportSize({width:1000,height:560});await p.waitForTimeout(250);const r=await p.locator(box).boundingBox();assert(r.x>=0&&r.y>=0&&r.x+r.width<=1000&&r.y+r.height<=560,JSON.stringify(r));
 // Display settings are strips above the sections: folded at first, one height side by side, never in a window.
 await p.setViewportSize({width:1500,height:900});await p.evaluate(()=>{studioTool.leave();studioShell.parameters(false);studioShell.layout('split')});await p.waitForTimeout(200);const button=p.locator('#proTools [aria-label="Display settings"]');
 const strips=()=>p.evaluate(()=>{const r=s=>document.querySelector(s).getBoundingClientRect(),a=r('#advancedDisplay'),b=r('#propertyDisplay'),v=r('#view'),m=r('#model');return {open:[$('advancedDisplay').open,$('propertyDisplay').open],heights:[a.height,b.height],above:a.bottom<=v.top+1&&b.bottom<=m.top+1&&a.left>=r('.seismic-section').left,level:Math.abs(v.top-m.top)<1&&Math.abs(v.height-m.height)<1,room:v.height}});
 let q=await strips();assert.deepEqual(q.open,[false,false]);assert(q.above&&q.level&&q.heights.every(h=>h<30),JSON.stringify(q));
 await button.click();await p.waitForTimeout(200);q=await strips();assert.deepEqual(q.open,[true,true]);assert(q.above&&q.level&&q.room>300,JSON.stringify(q));assert(await p.locator('#paletteTrigger').isVisible()&&await p.locator('#vpPaletteTrigger').isVisible());assert.equal(await p.evaluate(()=>studioShell.docked()||document.documentElement.hasAttribute('data-tool-window')),false);
 await p.click('#advancedDisplay>summary');await p.waitForTimeout(200);assert.deepEqual((await strips()).open,[false,false]);
 await p.evaluate(()=>studioShell.layout('stack'));await p.waitForTimeout(200);await p.click('#propertyDisplay>summary');await p.waitForTimeout(200);assert.deepEqual((await strips()).open,[false,true]);await button.click();await p.evaluate(()=>studioShell.layout('split'));await p.waitForTimeout(200);assert.deepEqual((await strips()).open,[false,false]);
 // A recoloured section equals a section drawn from the start, in every style.
 for(const style of ['interpolated','pseudoRelief','wiggle']){const same=await p.evaluate(async style=>{$('gain').value=1;chooseSeismicStyle(style);const wait=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(r,20))));await wait();const start=$('view').toDataURL();for(const v of [2,3,4,5.5]){$('gain').value=v;$('gain').dispatchEvent(new Event('input',{bubbles:true}))}await wait();const quick=$('view').toDataURL();draw();return [quick!==start,quick===$('view').toDataURL()]},style);assert.deepEqual(same,[true,true],style)}
 assert.deepEqual(errors,[]);await p.close();
};
const results=await Promise.allSettled([everything(),window1(),menu(),drafts()]);await browser.close();for(const r of results)if(r.status==='rejected'){console.error(r.reason);process.exitCode=1}
if(!process.exitCode)console.log('Tool windows, previews and section menu passed');

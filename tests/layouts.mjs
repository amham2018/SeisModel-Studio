import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
try{
 const p=await browser.newPage({viewport:{width:1600,height:900},reducedMotion:'reduce'});
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 p.setDefaultTimeout(8000);
 const html=await readFile(new URL('../index.html',import.meta.url));
 await p.addInitScript(()=>{if(window!==top)return;try{localStorage['seismodel.space.v1']??='{"first":false,"wide":false}'}catch{}});await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());
 const shot=async(name,dialog=false)=>{
  if(!process.env.SHOTS)return;
  await p.waitForTimeout(400);
  await p.mouse.move(0,0);
  await (dialog?p.locator('#wsSettings'):p).screenshot({path:process.env.SHOTS+'/'+name+'.png'});
 };
 const ready=()=>p.waitForFunction(()=>!busy&&D&&!liveDirty,null,{timeout:30000});
 await p.goto('http://localhost/');await p.evaluate(()=>window.studioShell?.parameters(true));await ready();
 await p.evaluate(()=>window.originalData=D);
 await p.dispatchEvent('#wsPreferences','click');
 const store=async name=>{await p.fill('#wsProfileName',name);await p.click('#wsProfileSave')};
 await store('Modeling');
 await p.selectOption('#wsSide','left');
 await p.selectOption('#wsPlotOrder','earth');
 await p.selectOption('#wstextSize','12');
 await p.selectOption('#wsfieldHeight','24');
 await store('Geology');
 await shot('settings',true);
 await store('geology');
 assert.match(await p.innerText('#wsProfileMessage'),/different/);
 await p.click('#wsDone');
 const check=async reversed=>{
  await p.waitForTimeout(400);await p.evaluate(()=>{studioShell.layout('split');studioShell.parameters(true)});
  await p.waitForFunction(flag=>{
   const x=id=>document.querySelector(id).getBoundingClientRect().left;
   return (x('#workspace>aside')<x('#workspace>article'))===flag&&(x('#model')<x('#view'))===flag;
  },reversed);
 };
 await check(true);await shot('geology');
 await p.selectOption('#wsPreset','saved-0');await check(false);
 assert(await p.evaluate(()=>D===window.originalData));
 await p.reload();await ready();
 await p.selectOption('#wsPreset','saved-1');await check(true);
 assert.equal(await p.inputValue('#wstextSize'),'12');
 const width=async()=>p.locator('#workspace>aside').evaluate(n=>n.offsetWidth);
 const before=await width();
 await p.press('#wsInspectorGrip','ArrowRight');
 assert((await width())>before);
 await p.selectOption('#wsPreset','stack');
 await p.waitForFunction(()=>$('model').getBoundingClientRect().top<$('view').getBoundingClientRect().top);
 await shot('stack');
 await p.dispatchEvent('#wsPreferences','click');await p.click('#wsProfileRemove');await p.click('#wsUndoLayout');
 assert.equal(await p.locator('#wsProfileList option').count(),2);
 await p.click('#wsReset');await check(false);
 // Move the three panels by dragging, by keyboard and from the settings.
 const order=()=>p.evaluate(()=>[['properties','#workspace>aside'],['earth','.model-section'],['seismic','.seismic-section']].map(([k,s])=>[document.querySelector(s).getBoundingClientRect(),k]).filter(([r])=>r.width).sort(([a],[b])=>a.left-b.left||a.top-b.top).map(([,k])=>k).join());
 const expectOrder=async(text,why)=>{await p.waitForTimeout(150);assert.equal(await order(),text,(why||'Order')+': '+await p.textContent('#wsOrderStatus')+' '+await p.evaluate(()=>JSON.stringify([document.documentElement.dataset.inspectorSide,document.documentElement.dataset.layout,...['#workspace>aside','.model-section','.seismic-section'].map(s=>document.querySelector(s).getBoundingClientRect().left)])))};
 const drag=async(name,x,y)=>{const b=await p.locator('.ws-move[data-panel='+name+']').boundingBox();await p.mouse.move(b.x+b.width/2,b.y+b.height/2);await p.mouse.down();await p.mouse.move(x-20,y,{steps:4});await p.mouse.move(x,y);};
 const rect=s=>p.locator(s).boundingBox();
 await expectOrder('seismic,earth,properties');
 let r=await rect('.model-section');await drag('properties',r.x+8,r.y+200);
 assert(await p.locator('#wsDropLine').isVisible());if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/drag.png'});await p.mouse.up();await expectOrder('seismic,properties,earth','Drag to the middle');
 const [seis,props,earth]=[await rect('.seismic-section'),await rect('#workspace>aside'),await rect('.model-section')];
 assert(seis.x+seis.width<=props.x+1&&props.x+props.width<=earth.x+1,'No overlap');await shot('middle');
 const wide=await width();await p.press('#wsInspectorGrip','ArrowRight');assert((await width())>wide);
 r=await rect('#wsInspectorGrip');await p.mouse.move(r.x+3,r.y+100);await p.mouse.down();await p.mouse.move(r.x+43,r.y+100,{steps:4});await p.mouse.up();await p.waitForTimeout(150);
 const g=await rect('#wsInspectorGrip');assert(Math.abs(g.x-r.x-40)<4,'Grip follows the pointer');
 r=await rect('#wsSplitGrip');await p.mouse.move(r.x+3,r.y+100);await p.mouse.down();await p.mouse.move(r.x-57,r.y+100,{steps:4});await p.mouse.up();await p.waitForTimeout(150);
 assert(Math.abs((await rect('#wsSplitGrip')).x-r.x+60)<5,'Splitter follows the pointer');
 r=await rect('.seismic-section');await drag('earth',r.x+5,r.y+200);await p.mouse.up();await expectOrder('earth,seismic,properties','Earth model first');
 await p.reload();await ready();await expectOrder('earth,seismic,properties','Order survives a reload');
 const seen=new Set([await order()]);
 await p.focus('.ws-move[data-panel=properties]');for(const key of ['ArrowLeft','ArrowLeft'])  {await p.keyboard.press(key);await p.waitForTimeout(120);seen.add(await order())}
 await p.focus('.ws-move[data-panel=earth]');await p.keyboard.press('ArrowRight');await p.waitForTimeout(120);seen.add(await order());
 await p.focus('.ws-move[data-panel=properties]');for(const key of ['ArrowRight','ArrowRight']){await p.keyboard.press(key);await p.waitForTimeout(120);seen.add(await order())}
 assert.equal(seen.size,6,'All six orders: '+[...seen].join(' | '));
 // Escape abandons a drag.
 const kept=await order();r=await rect('#workspace>aside');await drag('seismic',r.x+r.width-5,r.y+200);await p.keyboard.press('Escape');await p.mouse.up();await expectOrder(kept);
 // The middle column gives way when only one plot shows.
 await p.dispatchEvent('#wsPreferences','click');await p.selectOption('#wsSide','middle');await p.click('#wsDone');
 for(const layout of ['seismic','earth','stack']){await p.selectOption('#wsPreset',layout);await p.waitForTimeout(150);assert.notEqual(await p.evaluate(()=>document.documentElement.dataset.inspectorSide),'middle')}
 // Stacked plots swap up and down.
 const above=()=>p.evaluate(()=>$('model').getBoundingClientRect().top<$('view').getBoundingClientRect().top),was=await above();
 await p.focus('.ws-move[data-panel=earth]');await p.keyboard.press(was?'ArrowDown':'ArrowUp');await p.waitForTimeout(150);assert.equal(await above(),!was);
 await p.dispatchEvent('#wsPreferences','click');await p.click('#wsReset');await expectOrder('seismic,earth,properties');
 await p.setViewportSize({width:390,height:844});await p.dispatchEvent('#wsPreferences','click');
 assert(await p.locator('#wsSettings').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
 await shot('mobile',true);
 assert.deepEqual(errors,[]);
 console.log('Named layouts, panel dragging, reordering, reset, undo, persistence and mobile passed');
}finally{await browser.close()}

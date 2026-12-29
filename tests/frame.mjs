// Main frame: workspaces, command bar, model tree, layer dragging, well log and LAS export.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
const html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
const open=async(width,height)=>{
 const p=await browser.newPage({viewport:{width,height},acceptDownloads:true}),errors=[];p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{try{localStorage['seismodel.space.v1']??='{"first":false,"wide":false}'}catch{}});await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());
 await p.goto('http://localhost/');await p.waitForFunction(()=>D&&!busy&&!liveDirty);await p.evaluate(()=>document.fonts.ready);return {p,errors};
};
const space=(p,name)=>p.locator('.pro-tabs button',{hasText:name}).first().click(),command=(p,name)=>p.locator('.pro-panel:not([hidden]) button',{hasText:name}).first().click();
const change=async(p,work)=>{await p.evaluate(()=>{window.before=D});await work();await p.waitForFunction(()=>D!==window.before&&!busy&&!liveDirty)};
async function layers(){
 const {p,errors}=await open(1500,900),area=await p.locator('#model').boundingBox();
 await p.mouse.click(area.x+area.width*.4,area.y+area.height*.4);
 const k=await p.evaluate(()=>+document.querySelector('#proLayers [aria-selected=true]').id.slice(8));
 const top=()=>p.evaluate(k=>{const c=D.c,cv=$('model'),r=cv.getBoundingClientRect(),{w,h}=studioPlotSizes.get(cv),x=Math.round((c.nx-1)/2),z=earthColumn(c,x,0).bounds[k];return {x:r.x+STUDIO_PLOT_LEFT+(w-STUDIO_PLOT_LEFT-STUDIO_MODEL_RIGHT)/2,y:r.y+STUDIO_PLOT_TOP+z/c.maxDepth*(h-STUDIO_PLOT_TOP-STUDIO_PLOT_BOTTOM),value:c.layers[k][0],z,metres:c.maxDepth/(h-STUDIO_PLOT_TOP-STUDIO_PLOT_BOTTOM)}},k);
 // Dragging a layer top moves the interface by the distance of the pointer. Undo restores it.
 const a=await top();await p.mouse.move(a.x,a.y);assert.equal(await p.evaluate(()=>$('model').style.cursor),'ns-resize');
 await change(p,async()=>{await p.mouse.down();await p.mouse.move(a.x,a.y-8,{steps:4});await p.mouse.up()});
 const b=await top();assert(Math.abs(a.value-b.value-8*a.metres)<=2,'Drag distance '+(a.value-b.value));assert(b.z<a.z);
 await change(p,()=>p.locator('.pro-quick [aria-label=Undo]').click());assert.equal((await top()).value,a.value);
 // The layer workspace edits the same selection.
 const count=()=>p.evaluate(()=>D.c.layers.length),n=await count();await p.mouse.click(area.x+area.width*.4,area.y+area.height*.4);await space(p,'Layer');
 await change(p,()=>command(p,'Split'));assert.equal(await count(),n+1);await change(p,()=>command(p,'Delete'));assert.equal(await count(),n);
 await p.locator('#proTree').getByText('Wiggle traces').click();assert.equal(await p.locator('#toggleWiggle').getAttribute('aria-pressed'),'true');
 // The log uses the depth axis of the earth model, and the LAS file holds the values of the model.
 const align=await p.evaluate(()=>{const r=$('model').getBoundingClientRect(),q=document.querySelector('#proLog canvas').getBoundingClientRect();return [r.top-q.top,r.height-q.height]});assert(align.every(v=>Math.abs(v)<1),String(align));
 await space(p,'Geology');const wait=p.waitForEvent('download');await command(p,'Save log');const text=await readFile(await (await wait).path(),'utf8');
 assert.match(text,/^~Version\nVERS\./);const x=Number(text.match(/X (\d+) m/)[1]),rows=text.split('~A\n')[1].trim().split('\n').map(l=>l.trim().split(/\s+/).map(Number));
 const model=await p.evaluate(({x,z})=>{const c=D.c,col=earthColumn(c,Math.round(x/c.dx),0);return z.map(v=>['velocity','shear','density','impedance'].map(k=>earthProperty(k,c,col,v)))},{x,z:rows.map(r=>r[0])});
 assert(rows.length>100&&rows.every((r,i)=>model[i].every((v,j)=>Math.abs(v-r[j+1])<.006)),'LAS values');
 assert.deepEqual(errors,[]);
}
async function commands(){
 const {p,errors}=await open(1500,900);let count=0;const seen=new Set();
 for(const name of await p.locator('.pro-tabs button:visible').allTextContents()){
  await space(p,name);assert(await p.evaluate(()=>[...document.querySelectorAll('.pro-panel:not([hidden]) .pro-icon')].every(i=>i.childElementCount)),'Icons: '+name);
  for(const b of await p.locator('.pro-panel:not([hidden]) button').all()){
   if(/^(Open|Save|Regional|Save log)/.test(await b.textContent()))continue;
   // The survey designer measures the model before it opens.
   const designer=await b.textContent()==='Survey designer';await b.click();count++;if(designer)await p.waitForFunction(()=>$('surveyDesigner').open);await p.waitForTimeout(40);seen.add(await p.evaluate(()=>document.querySelector('.step-button[aria-selected=true]').dataset.step));
   await p.evaluate(()=>{if(document.documentElement.dataset.focus)$('wsExit').click();document.querySelectorAll('dialog[open]').forEach(d=>d.close());document.querySelectorAll(':popover-open').forEach(d=>d.hidePopover())});
  }
 }
 assert(count>60);assert.deepEqual([...seen].map(Number).sort((a,b)=>a-b),Array.from({length:17},(_,i)=>i).filter(i=>i!==2),'Every settings page has a command, and page 2 opens as the Method and Wavelet windows');assert.deepEqual(errors,[]);
}
async function titles(){
 // Titles and ranges above the log tracks stay inside the panel and never touch each other.
 const {p,errors}=await open(1600,1000),names=new Set();
 await p.evaluate(()=>{const f=CanvasRenderingContext2D.prototype.fillText;window.logTexts=[];CanvasRenderingContext2D.prototype.fillText=function(t,x,y,...a){if(this.canvas.parentElement?.id==='proLog'){const w=this.measureText(t).width;logTexts.push({t,l:x-w/2,r:x+w/2,y})}return f.call(this,t,x,y,...a)}});
 for(const width of [1100,1280,1366,1440,1500,1520,1540,1600,1920,2560,3400]){
  await p.setViewportSize({width,height:1000});await p.waitForTimeout(200);
  const {W,texts}=await p.evaluate(async()=>{const frame=()=>new Promise(requestAnimationFrame);await frame();logTexts.length=0;studioFrame.overlay(null);await frame();await frame();return {W:document.querySelector('#proLog canvas').clientWidth,texts:logTexts.slice()}});
  assert(texts.length>=5,'Log titles at '+width);
  for(const a of texts){names.add(a.t);assert(a.l>=0&&a.r<=W,a.t+' is cut at '+width);for(const b of texts)if(b!==a&&b.y===a.y&&b.l>=a.l)assert(b.l>=a.r+1,a.t+' touches '+b.t+' at '+width)}
 }
 for(const n of ['Rho','AI','Density'])assert(names.has(n),n+' is never shown');assert.deepEqual(errors,[]);await p.close();
}
async function small(){
 const {p,errors}=await open(390,844);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await space(p,'Geology');await command(p,'Bodies');const aside=await p.locator('#workspace>aside').boundingBox(),head=await p.locator('#proTop').boundingBox();assert(aside.y>=head.y+head.height-1,'Settings open below the header');
 await p.locator('[aria-label="Close settings"]').click();assert(!await p.locator('#workspace>aside').isVisible());assert.deepEqual(errors,[]);
}
try{await Promise.all([layers(),commands(),titles(),small()]);console.log('Frame, layer dragging, well log and command checks passed')}finally{await browser.close()}

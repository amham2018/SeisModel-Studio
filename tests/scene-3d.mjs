// The 3D view of the main window, the geology builder and the previews.
import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {chromium} from 'playwright';
const html=await readFile(new URL('../index.html',import.meta.url),'utf8'),b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
async function open(cfg){
 const page=await b.newPage({viewport:{width:1500,height:900}}),errors=[];page.setDefaultTimeout(60000);page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await page.goto('http://localhost/');
 const ready=()=>page.waitForFunction(()=>D&&!busy&&!liveDirty&&studioSpace.view.state.fine);await ready();
 await page.evaluate(()=>{window.set3=o=>{for(const [k,v] of Object.entries(o)){$(k).value=v;for(const t of ['input','change'])$(k).dispatchEvent(new Event(t,{bubbles:true}));}};
  window.at3=q=>{const v=studioSpace.view,r=v.canvas.getBoundingClientRect(),{lo,hi}=v.scene.box;v.scene.measure();const s=v.scene.project(q.map((f,i)=>lo[i]+f*(hi[i]-lo[i])));return [r.x+s.x,r.y+s.y];};
  window.inks=c=>{const n=document.createElement('canvas');n.width=150;n.height=90;const g=n.getContext('2d');g.drawImage(c,0,0,150,90);return [...g.getImageData(0,0,150,90).data];};});
 if(cfg){await page.evaluate(o=>set3(o),cfg);await page.waitForFunction(n=>D&&!busy&&!liveDirty&&(D.c.ny>1)===n,cfg.dim==='3D');await ready();}
 return {page,errors,ready,pos:()=>page.evaluate(()=>[...studioSpace.view.state.pos]),differ:async(f)=>{const a=await page.evaluate(()=>inks(studioSpace.view.canvas));await page.evaluate(f);await page.waitForFunction(a=>inks(studioSpace.view.canvas).filter((v,i)=>Math.abs(v-a[i])>14).length>250,a);}};
}
const small={dim:'3D',lx:3000,ly:2000,dx:50,dy:50,noise:0};
const parts={
 async line(){
  const {page,errors,ready,pos,differ}=await open();
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.layout),'trio');
  assert(await page.evaluate(()=>studioSpace.view.state.frame.line));const c=await pos();assert(c[0]>0&&c[0]<await page.evaluate(()=>D.c.nx-1));
  await differ(()=>studioSpace.view.set('block',false));await differ(()=>studioSpace.view.set('block',true));
  // The spectrum window leaves the seismic free to draw on.
  await page.evaluate(()=>document.activeElement.blur());await page.keyboard.press('s');await page.waitForFunction(()=>{const a=spectrumWindow.getBoundingClientRect(),q=$('view').getBoundingClientRect();return a.width>400&&a.right<=q.left;});await page.keyboard.press('Escape');
  // Two-way time is drawn to its own depth.
  await page.evaluate(()=>set3({domain:'Time'}));await page.waitForFunction(()=>D&&!busy&&!liveDirty&&D.c.domain==='Time');await ready();
  assert.equal(await page.evaluate(()=>studioSpace.view.state.frame.time),true);
  // A layout chosen by hand stays.
  await page.evaluate(()=>studioShell.layout('split'));await page.reload();await page.waitForFunction(()=>window.D!==undefined||typeof D!=='undefined'&&D&&!busy);assert.equal(await page.evaluate(()=>document.documentElement.dataset.layout),'split');
  assert.deepEqual(errors,[]);
 },
 async handle(){
  const {page,errors,pos,differ}=await open(small);const start=await pos();
  const g=await page.evaluate(()=>at3([.25,(studioSpace.view.state.pos[1])/(D.c.ny-1),1])),to=await page.evaluate(()=>at3([.25,.8,1]));
  await page.mouse.move(...g);await page.mouse.down();await page.mouse.move(...to,{steps:6});await page.mouse.up();
  await page.waitForFunction(y=>num('iy')!==y&&studioSpace.view.state.pos[1]===num('iy'),start[1]);
  // The other way: the slider of the main window moves the section in space.
  await page.evaluate(()=>{$('iy').value=7;$('iy').dispatchEvent(new Event('input',{bubbles:true}));$('iy').dispatchEvent(new Event('change',{bubbles:true}));});await page.waitForFunction(()=>studioSpace.view.state.pos[1]===7);
  const p=await page.evaluate(()=>at3([.2,7/(D.c.ny-1),.5]));await page.mouse.move(...p);await page.waitForFunction(()=>/Vp [\d,]+ m\/s/.test(document.querySelector('.scene-section .es-host').shadowRoot.querySelector('.read').textContent));
  // The values under the pointer are those of the model.
  const f=await page.evaluate(([x,y])=>{const r=studioSpace.view.canvas.getBoundingClientRect(),q=studioSpace.view.facts(x-r.x,y-r.y);return q&&{x:q.x,y:q.y,depth:q.depth};},p);assert(f&&f.depth>0);
  const yaw=await page.evaluate(()=>studioSpace.view.scene.view.yaw);await page.mouse.move(p[0],p[1]);await page.keyboard.down('Shift');await page.keyboard.up('Shift');
  const e=await page.evaluate(()=>{const r=studioSpace.view.canvas.getBoundingClientRect();return [r.x+30,r.bottom-90];});await page.mouse.move(...e);await page.mouse.down();await page.mouse.move(e[0]+80,e[1],{steps:4});await page.mouse.up();assert.notEqual(await page.evaluate(()=>studioSpace.view.scene.view.yaw),yaw);
  await page.mouse.click(...e,{button:'right'});await page.keyboard.press('Enter');await page.waitForFunction(()=>[...document.querySelectorAll('*')].some(n=>n.shadowRoot?.textContent.includes('view settings')));await page.keyboard.press('Escape');
  await differ(()=>studioSpace.view.set('volume',true));assert.deepEqual(errors,[]);
 },
 async bodies(){
  const {page,errors,ready}=await open(small);await page.evaluate(()=>{const c=config(true);set3({geoHistory:JSON.stringify([geologyHistory.create('diapir',c)])});});
  await page.waitForFunction(()=>D&&!busy&&!liveDirty&&/diapir/.test(D.c.geoHistory));await ready();await page.evaluate(()=>studioSpace.view.set('block',false));
  await page.waitForFunction(()=>studioSpace.view.state.groups.some(g=>/diapir/i.test(g)));assert(await page.evaluate(()=>studioSpace.view.state.groups.filter(g=>/^Top of|^Seabed/.test(g)).length)>10);assert.deepEqual(errors,[]);
 },
 async windows(){
  const {page,errors}=await open(small);await page.evaluate(()=>{$('geologyOpen').click();const s=$('geoScenario');s.value=[...s.options].find(o=>/salt basin/i.test(o.text)).value;s.onchange();set3({geoViewMode:'b'});});
  await page.waitForFunction(()=>!$('geoSpace').hidden&&$('geoView').hidden&&$('geoSpace').querySelector('.es-canvas'));
  await page.waitForFunction(()=>{const a=inks($('geoSpace').querySelector('.es-canvas'));let n=0;for(let i=0;i<a.length;i+=4)n+=a[i]>150&&a[i+1]<110&&a[i+2]<90;return n>20;});
  await page.evaluate(()=>set3({geoViewMode:'x'}));await page.waitForFunction(()=>!$('geoView').hidden&&$('geoSpace').hidden);await page.locator('#geologyBuilder').evaluate(w=>w.close());
  await page.evaluate(()=>$('waveSetupOpen').click());await page.locator('#waveSetup .pro-win-show',{hasText:'3D'}).click();await page.waitForFunction(()=>{const c=document.querySelector('#waveSetup .es-canvas');return c?.clientHeight>120&&new Set(inks(c)).size>40;});assert.deepEqual(errors,[]);
 }
};
await Promise.all(Object.values(parts).map(f=>f()));await b.close();console.log('PASS 3D view: sections pulled in space, linked sections, beds, bodies, volume, time, geology builder and previews');

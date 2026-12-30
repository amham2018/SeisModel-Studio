// Five designs of the main window: the same model and every function in each one, and the workspace as it was after it.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch(),errors=[];
try{
 const context=await browser.newContext({viewport:{width:1500,height:900}}),p=await context.newPage();p.setDefaultTimeout(30000);p.on('pageerror',e=>errors.push(e.message));await context.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());
 const rest=()=>p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty),load=async()=>{await p.goto('http://localhost/');await rest();await p.waitForTimeout(400)};
 const to=async n=>{await p.evaluate(()=>studioMenu.run('Preferences'));await p.click('#dsPick [data-design='+n+']');await p.click('#wsDone');await p.waitForFunction(n=>studioDesign.now===n,n);await p.waitForTimeout(350)};
 const place=()=>p.evaluate(()=>['.dk-menus','.dk-steps','#proExplorer','#workspace>aside','#proTools','#view','#model','#wsExecution','#wsStatus'].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return [s,...[r.x,r.y,r.width,r.height].map(Math.round)].join()}));
 const shot=async n=>process.env.OUT&&p.screenshot({path:process.env.OUT+'/look-t-'+n+'.png'});
 const change=async f=>{await p.evaluate(()=>{window.before=D});await f();await p.waitForFunction(()=>D!==before&&!busy&&!liveDirty)};
 await load();assert.equal(await p.evaluate(()=>studioDesign.now),'desk');const first=await place(),all=await p.evaluate(()=>Object.values(studioMenu.functions).flat().map(a=>a[0]));assert(all.length>95);
 // Original: every function stands on its ribbon.
 await to('original');assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('.pro-group button span')].map(n=>n.textContent)),all);assert(!await p.locator('.dk-menus').isVisible()&&await p.locator('#proExplorer').isVisible());
 for(const b of await p.locator('.pro-tabs button').all()){await b.click();assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),await b.textContent())}
 await p.click('.pro-tabs button:has-text("Waves")');await shot('original');await p.locator('.pro-panel:not([hidden]) button',{hasText:'Full-waveform inversion'}).click();await p.waitForFunction(()=>studioWindows.front?.id==='recoverWindow');
 {const a=await p.locator('#recoverWindow').boundingBox(),b=await p.locator('.pro-commands').boundingBox(),t=await p.locator('#dkTabs').boundingBox();assert(a.y>=b.y+b.height-1&&a.y>=t.y+t.height-1&&a.y+a.height<=900,JSON.stringify([a,b,t]))}await shot('original-window');await p.evaluate(()=>studioWindows.shut(studioWindows.front));
 for(const [i,name] of ['chain','sheet','block'].entries()){
  await p.evaluate(()=>{window.kept=D});await to(name);assert(await p.evaluate(()=>D===kept),name+': the model stays');
  assert(!await p.locator('.dk-menus').isVisible()&&!await p.locator('#proExplorer').isVisible()&&!await p.locator('#workspace>aside').isVisible(),name);
  const here=await p.evaluate(()=>[...document.querySelectorAll('#dsPanel button')].map(n=>n.textContent));assert.deepEqual(all.filter(n=>!here.includes(n)),[],name+': functions');
  for(const key of await p.evaluate(()=>Object.keys(studioDesign.steps))){await p.evaluate(k=>studioDesign.step(k),key);const q=await p.evaluate(()=>{const n=document.querySelector('#dsPanel'),r=n.getBoundingClientRect();return {over:n.scrollWidth-n.clientWidth,inside:r.right<=innerWidth&&r.bottom<=innerHeight,page:document.documentElement.scrollWidth<=innerWidth,run:document.querySelector('#run').checkVisibility(),labels:[...n.querySelectorAll('section:not([hidden]) .ds-tools button')].filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.textContent)}});assert(q.over<=0&&q.inside&&q.page&&q.run,name+' '+key+JSON.stringify(q));assert.deepEqual(q.labels,[],name+' '+key)}
  // Fields change the model.
  await p.evaluate(()=>studioDesign.step('earth'));const water=p.locator('#dsPanel label',{hasText:'Water depth'}).locator('input');await change(async()=>{await water.fill(String(200+50*i));await water.press('Tab')});assert.equal(await p.evaluate(()=>D.c.water),200+50*i);
  // A page of settings takes the place of the step, and its close button gives it back.
  await p.locator('#dsPanel section:not([hidden]) button',{hasText:'Bodies'}).click();assert(await p.locator('#workspace>aside').isVisible()&&!await p.locator('#dsPanel').isVisible()&&await p.locator('#run').isVisible(),name+': settings');await shot(name+'-settings');
  await p.click('[aria-label="Close settings"]');assert(await p.locator('#dsPanel').isVisible()&&await p.locator('#run').isVisible(),name+': step is back');
  // A window fills the workspace. Its tab closes it.
  await p.locator('#dsPanel section:not([hidden]) button',{hasText:'Detailed earth models'}).click();await p.waitForFunction(()=>studioWindows.front);const w=await p.evaluate(()=>{const r=studioWindows.front.getBoundingClientRect(),q=document.querySelector('#workspace').getBoundingClientRect();return [r.x-q.x,r.y-q.y,r.width-q.width,r.height-q.height,q.width].map(Math.round)});assert(w.slice(0,4).every(v=>Math.abs(v)<=1)&&w[4]>1100,name+': window '+w);assert(await p.locator('#dkTabs').isVisible());await shot(name+'-window');
  await p.locator('#dkTabs [aria-label^="Close "]').first().click();await p.locator('#dsPanel').waitFor({timeout:3000});assert(!await p.evaluate(()=>studioWindows.front),name+': the window stays closed');
  await p.evaluate(()=>document.getElementById('bFocus').click());await p.waitForTimeout(150);assert(await p.locator('#view').isVisible()&&!await p.locator('#dsPanel').isVisible(),name+': focus');await p.evaluate(()=>document.getElementById('bFocus').click());
 }
 // The block turns, is cut, shows the seismic, and gives way to the sections.
 const hash=()=>p.evaluate(()=>{const c=document.getElementById('dsCanvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let h=0;for(let i=0;i<d.length;i+=4)h=(h*31+d[i]+d[i+1]*7+d[i+2]*13)|0;return h}),differs=async(f,what)=>{const a=await hash();await f();await p.waitForTimeout(250);assert.notEqual(await hash(),a,what)};
 await p.evaluate(()=>studioDesign.step('earth'));await differs(()=>p.locator('#dsCanvas').press('ArrowLeft'),'turn');await differs(()=>p.locator('.ds-block-bar label',{hasText:'Cut along'}).locator('input').fill('40'),'cut');await differs(()=>p.selectOption('#dsShow','seismic'),'seismic');
 {const r=await p.locator('#dsCanvas').boundingBox();await differs(()=>p.mouse.click(r.x+r.width*.5,r.y+r.height*.55),'point')}
 await p.locator('#dsNav button',{hasText:'Look'}).click();assert(await p.locator('#view').isVisible()&&!await p.locator('#dsCanvas').isVisible());
 // A detailed earth in 3D lists its rocks.
 await p.evaluate(()=>studioEarthLibrary.build('growth-delta',{shape:'volume',detail:'Quick',section:'convolution'}));await rest();await p.evaluate(()=>{studioWindows.leave();studioDesign.step('earth')});await p.waitForTimeout(500);assert(await p.locator('#dsPanel .ds-layers button').count()>3);await shot('block-volume');
 // The choice and its look are kept after a reload.
 await to('chain');await load();assert.equal(await p.evaluate(()=>studioDesign.now+document.documentElement.dataset.layout),'chainstack');assert(await p.locator('#dsChain').isVisible()&&!await p.locator('#workspace>aside').isVisible());
 const m=await p.locator('#model').boundingBox();await p.evaluate(()=>studioDesign.step('record'));await p.mouse.click(m.x+m.width*.4,m.y+m.height*.6);await p.waitForTimeout(150);assert(await p.locator('#dsPanel #proEdit').isVisible(),'Fields of the layer');
 {const g=await p.locator('#wsSplitGrip').boundingBox(),x=g.x+g.width/2,y=g.y+3;await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x,y+60,{steps:4});await p.mouse.up();await p.waitForTimeout(150);const now=await p.locator('#wsSplitGrip').boundingBox();assert(Math.abs(now.y-g.y-60)<5,'Splitter '+(now.y-g.y))}
 // The regional model has its steps and its own button.
 await p.evaluate(()=>{studioDesign.step('survey');document.getElementById('chooseRegional').click()});await p.waitForTimeout(500);await p.evaluate(()=>document.querySelector('[aria-label="Close settings"]').click());assert(await p.locator('#dkRegion').isVisible()&&await p.locator('#dsPanel section:not([hidden]) h3',{hasText:'Regional steps'}).isVisible());assert(!await p.locator('#run').isVisible(),'One Generate button');await shot('regional');await p.waitForFunction(()=>{if(busy)return false;document.getElementById('chooseInspired').click();return document.body.dataset.modelingWorkflow!=='regional'},null,{polling:300});await rest();
 // A link opens a design for that visit.
 {const q=await context.newPage();await q.goto('http://localhost/?design=block');await q.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&window.studioDesign);assert.equal(await q.evaluate(()=>studioDesign.now+document.documentElement.dataset.theme),'blockdark');assert(await q.locator('#dsCanvas').isVisible());await q.close()}
 // Back in the workspace everything is where it was.
 await to('desk');await p.waitForTimeout(300);assert.deepEqual(await place(),first);await p.setViewportSize({width:800,height:900});await p.waitForTimeout(200);assert(await p.locator('.dk-menus').isVisible());
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
console.log('Designs passed');

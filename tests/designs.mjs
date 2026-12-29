// Four designs of the main window: one click each, the same model, every command within reach.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch(),html=await readFile(new URL('../index.html',import.meta.url)),context=await browser.newContext({viewport:{width:1500,height:900}}),p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(20000);
await p.addInitScript(()=>{try{localStorage['seismodel.space.v1']??='{"first":false,"wide":false}'}catch{}});await context.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());
const ready=()=>p.waitForFunction(()=>D&&!busy&&!liveDirty),load=async()=>{await p.goto('http://localhost/');await ready()},to=async n=>{await p.click('#dsSwitch [data-design='+n+']');await p.waitForFunction(n=>studioDesign.now===n,n);await p.waitForTimeout(250)};
const ink=(s,area=[0,0,1,1])=>p.evaluate(([s,a])=>{const c=document.querySelector(s),d=c.getContext('2d').getImageData(a[0]*c.width,a[1]*c.height,a[2]*c.width,a[3]*c.height).data,seen=new Set();for(let i=0;i<d.length;i+=4)if(d[i+3])seen.add(d[i]<<16|d[i+1]<<8|d[i+2]);return seen.size},[s,area]);
const change=async f=>{await p.evaluate(()=>{window.before=D});await f();await p.waitForFunction(()=>D!==before&&!busy&&!liveDirty)};
await load();
const place=()=>p.evaluate(()=>['.pro-tabs','.pro-commands','#proExplorer','#proTools','#view','#model','#wsExecution','#wsStatus'].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return [s,r.x,r.y,r.width,r.height].join()})),first=await place(),all=await p.evaluate(()=>[...document.querySelectorAll('.pro-group button span')].map(n=>n.textContent));
assert.equal(await p.evaluate(()=>studioDesign.now),'original');assert(all.length>70);
for(const name of ['chain','sheet','block']){
 const model=await p.evaluate(()=>{window.kept=D;return true});await to(name);assert(model&&await p.evaluate(()=>D===kept),name+': the model stays');
 assert(!await p.locator('.pro-commands').isVisible()&&!await p.locator('#proExplorer').isVisible(),name);
 // Every command of the original ribbon is in a step. Layer commands are the layer fields.
 const layer=['Previous','Next','Split layer','Delete layer','Clear selection'],here=await p.evaluate(()=>[...document.querySelectorAll('#dsPanel button')].map(n=>n.textContent));assert.deepEqual([...new Set(all)].filter(n=>!here.includes(n)&&!layer.includes(n)),[],name+': commands');
 // Every step opens, fits its panel, and nothing sticks out of the window.
 for(const key of await p.evaluate(()=>Object.keys(studioDesign.steps))){await p.evaluate(k=>studioDesign.step(k),key);const q=await p.evaluate(()=>{const n=document.querySelector('#dsPanel'),r=n.getBoundingClientRect();return {title:n.querySelector('section:not([hidden]) h2').textContent,over:n.scrollWidth-n.clientWidth,inside:r.right<=innerWidth&&r.bottom<=innerHeight,page:document.documentElement.scrollWidth<=innerWidth,labels:[...n.querySelectorAll('section:not([hidden]) .ds-tools button')].filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.textContent)}});assert(q.over<=0&&q.inside&&q.page,name+' '+key+JSON.stringify(q));assert.deepEqual(q.labels,[],name+' '+key)}
 await p.evaluate(()=>studioDesign.step('earth'));
 // Fields are the settings of the app: they change the model, and follow it.
 const water=p.locator('#dsPanel label',{hasText:'Water depth'}).locator('input'),next=name==='chain'?300:name==='sheet'?200:250;await change(async()=>{await water.fill(String(next));await water.press('Tab')});assert.equal(await p.evaluate(()=>D.c.water),next);
 await p.evaluate(()=>studioDesign.step('source'));const f=p.locator('#dsPanel label',{hasText:'Frequency'}).locator('input');assert(await f.isVisible(),name+': frequency');await change(()=>p.evaluate(v=>{$('freq').value=v;setupChanged($('freq'))},next/10));await p.waitForFunction(v=>[...document.querySelectorAll('#dsPanel label')].find(l=>/^Frequency/.test(l.textContent)).querySelector('input').value===String(v),next/10);
 await p.evaluate(()=>studioDesign.step('earth'));
 // Windows open over the design.
 await p.locator('#dsPanel button',{hasText:'Geology builder'}).click();assert(await p.evaluate(()=>$('geologyBuilder').open));await p.evaluate(()=>$('geologyBuilder').close());
 await p.locator('#dsPanel button',{hasText:'Bodies'}).click();assert(await p.evaluate(()=>document.documentElement.hasAttribute('data-tool-window')));await p.keyboard.press('Escape');
 if(process.env.OUT)await p.screenshot({path:process.env.OUT+'/t-'+name+'.png'});
}
// Block: turning, cutting and what it shows. Look brings the sections back.
const hash=()=>p.evaluate(()=>{const c=$('dsCanvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let h=0;for(let i=0;i<d.length;i+=4)h=(h*31+d[i]+d[i+1]*7+d[i+2]*13)|0;return h}),differs=async(f,what)=>{const a=await hash();await f();await p.waitForTimeout(250);assert.notEqual(await hash(),a,what)};
const c=await p.locator('#dsCanvas').boundingBox();assert(await ink('#dsCanvas')>30);
await differs(async()=>{await p.mouse.move(c.x+c.width/2,c.y+c.height/2);await p.mouse.down();await p.mouse.move(c.x+c.width/2+120,c.y+c.height/2+20,{steps:4});await p.mouse.up()},'turn');
await differs(()=>p.locator('#dsCanvas').press('ArrowLeft'),'keys');await differs(()=>p.locator('.ds-block-bar label',{hasText:'Cut along'}).locator('input').fill('40'),'cut');await differs(()=>p.selectOption('#dsShow','seismic'),'seismic');
// From every side, the two upright faces drawn are the ones turned to the viewer: they lie below the top.
for(const yaw of [20,110,200,290]){await p.evaluate(v=>{Object.assign(studioDesign.block,{yaw:v,tilt:35,cut:[0,0,0],show:'velocity',zoom:.8});studioDesign.draw()},yaw);await p.waitForTimeout(150);const q=await p.evaluate(()=>{const c=$('dsCanvas'),g=c.getContext('2d'),r=devicePixelRatio,w=c.clientWidth,h=c.clientHeight-40,at=(x,y)=>[...g.getImageData(Math.round(x*r),Math.round(y*r),1,1).data];let low=0;for(let y=h+30;y>0;y--)if(at(w/2,y)[3]===255){low=y;break}return {middle:at(w/2,h/2)[3],below:low>h/2+60}});assert(q.middle===255&&q.below,'Closed block at '+yaw+JSON.stringify(q))}
await p.locator('#dsNav button',{hasText:'Look'}).click();assert(await p.locator('#view').isVisible()&&!await p.locator('#dsCanvas').isVisible());await p.locator('#dsNav button',{hasText:'Build earth'}).click();assert(await p.locator('#dsCanvas').isVisible());
await p.evaluate(()=>addEventListener('pointerup',e=>{window.upOn=e.target.closest('#proMenu')?.id},true));await p.locator('#dsCanvas').click({button:'right',delay:300});assert.equal(await p.evaluate(()=>upOn),'proMenu','The button is released over the menu');assert(await p.locator('#proMenu').isVisible());await p.locator('#proMenu button',{hasText:'View settings'}).click();assert(await p.evaluate(()=>$('propertyDisplay').open&&$('model').checkVisibility()));
// Focus mode leaves only the sections, in each design.
for(const name of ['chain','sheet','block']){await to(name);await p.evaluate(()=>$('bFocus').click());await p.waitForTimeout(200);assert(await p.locator('#view').isVisible()&&!await p.locator('#dsPanel').isVisible(),name+': focus');const r=await p.locator('.seismic-section').boundingBox();assert(r.width>1400&&r.height>840,name+': focus '+JSON.stringify(r));await p.evaluate(()=>$('bFocus').click())}
// Signal chain: a layer picked on the section opens its fields. Pictures come from the model.
await to('chain');for(const [k,n] of [['earth',5],['rock',1],['source',1],['waves',1],['survey',1],['record',20]])assert(await ink('#dsChain [data-ds-step='+k+'] canvas')>=n,k);
await p.evaluate(()=>studioDesign.step('record'));const m=await p.locator('#model').boundingBox();await p.mouse.click(m.x+m.width*.5,m.y+m.height*.55);await p.waitForTimeout(150);assert(await p.locator('#dsPanel #proEdit').isVisible());assert.equal(await p.locator('#dsPanel .ds-layers [aria-pressed=true]').count(),1);const parts=await p.evaluate(()=>D.c.layers.length);await change(()=>p.click('#proSplit'));assert.equal(await p.evaluate(()=>D.c.layers.length),parts+1);
// The splitter follows the pointer although the toolbar lies below.
{const g=await p.locator('#wsSplitGrip').boundingBox(),x=g.x+g.width/2,y=g.y+3;await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x,y+60,{steps:4});await p.mouse.up();await p.waitForTimeout(150);const now=await p.locator('#wsSplitGrip').boundingBox();assert(Math.abs(now.y-g.y-60)<5,'Splitter '+(now.y-g.y))}
// The design is kept after a reload, and the regional workflow has its steps.
await load();assert.equal(await p.evaluate(()=>studioDesign.now),'chain');await p.evaluate(()=>studioDesign.step('survey'));await p.evaluate(()=>$('chooseRegional').click());await p.waitForTimeout(400);assert(await p.evaluate(()=>[...document.querySelectorAll('#dsPanel section:not([hidden]) .ds-region')].some(n=>n.checkVisibility())));await p.evaluate(()=>{studioTool.close();$('chooseInspired').click()});
// Back to the original: everything where it was.
await p.waitForTimeout(400);await ready();await to('original');await p.evaluate(()=>{if(!D.c.structure)return});assert.equal(await p.evaluate(()=>document.documentElement.dataset.layout+document.documentElement.dataset.theme),'splitlight');assert.deepEqual(await place(),first);assert(await p.locator('.pro-commands').isVisible()&&!await p.locator('#dsPanel').count());
await p.setViewportSize({width:800,height:900});await p.waitForTimeout(200);assert(!await p.locator('#dsSwitch').isVisible());
assert.deepEqual(errors,[]);await browser.close();console.log('Designs passed');

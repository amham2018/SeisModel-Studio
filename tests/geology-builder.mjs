// Geology builder window, project round trip, 3D, and every modelling method on one history.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFile,mkdir} from 'node:fs/promises';
const only=process.argv[2],html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch(),shots=process.env.OUT;if(shots)await mkdir(shots,{recursive:true});
const open=async()=>{
 const page=await browser.newPage({viewport:{width:1500,height:900}}),errors=[];page.setDefaultTimeout(60000);page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await page.goto('http://localhost/');await page.evaluate(()=>window.studioShell?.parameters(true));const ready=()=>page.waitForFunction(()=>D&&!busy&&!liveDirty);await ready();
 await page.evaluate(()=>{window.put=o=>{for(const [k,v] of Object.entries(o)){$(k).value=v;setupChanged($(k));}};window.off=(a,b)=>{let e=0,q=0;a.forEach((v,i)=>{e+=(v-b[i])**2;q+=b[i]**2;});return Math.sqrt(e/q);};window.go=async o=>{put(o);await generate();while(busy)await new Promise(r=>setTimeout(r,20));if(/^Error/.test($('status').textContent))throw Error($('status').textContent);return D.arr.slice();};});
 return {page,errors,ready};
};
const parts={
 async window(){
  const {page,errors,ready}=await open();await page.evaluate(()=>put({noise:0}));await ready();await page.evaluate(()=>{window.kept=D.arr.slice();});
  await page.locator('[data-step="3"]').dispatchEvent('click');await page.locator('#geologyPanel summary').click();assert.match(await page.locator('#geologyPanel summary').innerText(),/Off/i);
  // Add, edit, reorder, hide, then cancel.
  await page.locator('#geologyOpen').click();await page.locator('#geoType').selectOption('diapir');await page.locator('#geoAddEvent').click();await page.locator('#geoType').selectOption('fault');await page.locator('#geoAddEvent').click();
  assert.deepEqual(await page.locator('#geoEvents .geoPick').allInnerTexts(),['1. Diapir or salt wall','2. Fault with slip and drag']);await page.locator('#geoEvents li:nth-child(2) button[title="Make older"]').click();assert.match(await page.locator('#geoEvents .geoPick').first().innerText(),/Fault/);
  await page.keyboard.press('Escape');await page.waitForTimeout(1100);assert.equal(await page.evaluate(()=>val('geoHistory')+liveDirty+off(D.arr,kept)),'false0');
  // Values are checked. Dragging moves the event. Apply regenerates once.
  await page.locator('#geologyOpen').click();await page.locator('#geoType').selectOption('diapir');await page.locator('#geoAddEvent').click();await page.locator('[data-field=stem]').fill('-4');await page.waitForFunction(()=>/Stem radius/.test($('geologyBuilder').querySelector('.setupError').textContent));await page.locator('#geologyBuilder [type=submit]').click();assert(await page.evaluate(()=>$('geologyBuilder').open));await page.locator('[data-field=stem]').fill('300');
  const box=await page.locator('#geoView').boundingBox(),x0=Number(await page.locator('[data-field=x]').inputValue());await page.mouse.move(box.x+300,box.y+150);await page.mouse.down();await page.mouse.move(box.x+400,box.y+170,{steps:4});await page.mouse.up();assert(Number(await page.locator('[data-field=x]').inputValue())>x0+8);
  await page.locator('#geoFields select').selectOption('Overpressured mud');assert.equal(await page.locator('[data-field=vp]').inputValue(),'1900');
  // Simulated deposits show their facies. Other rock says how to get them.
  await page.locator('#geoViewProperty').selectOption('facies');await page.waitForFunction(()=>/Simulated deposition/.test($('geoViewNote').textContent));await page.locator('#geoScenario').selectOption('Delta cut by growth faults');await page.waitForFunction(()=>/active events\. Preview/.test($('geoViewNote').textContent)&&!$('geologyBuilder').querySelector('.setupError').textContent);assert(await page.evaluate(()=>{const cv=$('geoView'),a=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;let n=0;for(let i=0;i<a.length;i+=4)n+=a[i]===240&&a[i+1]===140&&a[i+2]===58;return n;})>50);await page.locator('#geoViewProperty').selectOption('v');
  await page.locator('#geoScenario').selectOption('Gas field with flat spot');await page.waitForTimeout(300);assert.equal(await page.locator('#geologyBuilder .setupError').textContent(),'');if(shots)await page.screenshot({path:shots+'/geoBuilder.png'});
  await page.locator('#geologyBuilder [type=submit]').click();await ready();assert(await page.evaluate(()=>off(D.arr,kept))>.3);await page.waitForFunction(()=>/5 active/i.test($('geologyPanel').querySelector('summary').innerText));if(shots)await page.screenshot({path:shots+'/geoGas.png'});
  // The flat contact is a horizontal interface in the model, and the saved project keeps the history.
  assert(await page.evaluate(()=>{const p=JSON.parse(D.c.geoHistory).find(a=>a.type==='fluid').p,z=p.contact+D.c.water;let n=0;for(let x=0;x<D.c.nx;x++)n+=earthColumn(D.c,x,0).bodies.some(b=>Math.abs(b.top-z)<.05||Math.abs(b.base-z)<.05);return n;})>10);
  assert(await page.evaluate(async()=>{const text=studioProjects.capture(),was=val('geoHistory');put({geoHistory:''});while(liveDirty||busy)await new Promise(r=>setTimeout(r,50));const ok=await studioApplyProject(text);return ok&&val('geoHistory')===was;}));await ready();
  // TTI dips and prestack refusal use the history. Removal restores the first section exactly.
  assert(await page.evaluate(()=>{const c={...D.c,anisoMode:'TTI'};return eventList(c,100,0).every(e=>e.every(Number.isFinite));}));await page.locator('#geoClear').click();await ready();assert.equal(await page.evaluate(()=>off(D.arr,kept)),0);
  assert.deepEqual(errors,[]);
 },
 async tools(){
  const {page,errors,ready}=await open();await page.evaluate(()=>put({noise:0,structure:'Flat layers'}));await page.waitForTimeout(400);await ready();await page.evaluate(()=>$('geologyOpen').click());const add=async t=>{await page.locator('#geoType').selectOption(t);await page.locator('#geoAddEvent').click();},list=()=>page.evaluate(()=>geologyEvents()),texts=q=>page.locator(q).allInnerTexts();
  // A dome holds one trap. Fill puts gas down to its spill point, and filling again replaces it.
  await add('dome');await page.locator('#geoTrapFind').click();await page.waitForFunction(()=>$('geoTrapList').children.length===1);assert.match((await texts('#geoTrapList li'))[0],/Crest \d+ m, spill \d+ m/);await page.locator('#geoTrapList button').click();let now=await list();assert.deepEqual(now.map(a=>a.type),['dome','fluid']);assert(now[1].p.contact>0);await page.locator('#geoTrapShare').fill('50');await page.locator('#geoTrapFluid').selectOption('Both');await page.locator('#geoTrapList button').click();const next=await list();assert.equal(next.length,2);assert(next[1].p.contact<now[1].p.contact&&next[1].p.cap>0&&next[1].p.cap<next[1].p.contact);
  // A younger tilt spoils the contact. The check says so and repairs it.
  await add('tilt');await page.waitForFunction(()=>/no longer level/.test($('geoChecksList').textContent));assert.equal(await page.locator('#geoTrapList li').count(),0);await page.locator('#geoChecksList button',{hasText:'Make it the youngest'}).click();assert.deepEqual((await list()).map(a=>a.type),['dome','tilt','fluid']);await page.waitForFunction(()=>!/no longer level/.test($('geoChecksList').textContent));
  // History, reading and picking. The section is the same after the history was played.
  await page.locator('#geoScenario').selectOption('Salt basin with diapirs');await page.waitForTimeout(500);const pixels=()=>page.evaluate(()=>{const c=$('geoView'),a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let s=0;for(let i=0;i<a.length;i+=4)s=(s*31+a[i]+3*a[i+1]+7*a[i+2])%1e9;return s;}),today=await pixels();
  await page.evaluate(()=>{$('geoWhen').value=1;$('geoWhen').dispatchEvent(new Event('input',{bubbles:true}));});await page.waitForFunction(()=>/After 1\. Fine layering/.test($('geoWhenText').textContent));assert.notEqual(await pixels(),today);await page.locator('#geoPlay').click();await page.waitForFunction(()=>/After 2/.test($('geoWhenText').textContent));await page.waitForFunction(()=>$('geoWhenText').textContent==='Today'&&$('geoPlay').textContent==='Play history');assert.equal(await pixels(),today);
  const spot=await page.evaluate(()=>{const c={...config(true),geoHistory:val('geoHistory')},e=geologyHistory.scene(c),m=geologyHistory.model(c),o={};for(let z=.9;z>.2;z-=.02){geologyHistory.trace(m,.42*e.L,0,z*e.H,o);if(o.name==='Diapir or salt wall')return (z*e.H+c.water)/(e.H*1.12+c.water);}});await page.locator('#geoView').scrollIntoViewIfNeeded();const box=await page.locator('#geoView').boundingBox();let x=box.x+46+(box.width-108)*.42,y=box.y+8+(box.height-38)*spot;await page.mouse.move(x,y);for(let k=0;k<60&&!/Diapir or salt wall\. Vp 4500/.test(await page.locator('#geoUnder').innerText());k++){y=box.y+12+(box.height-44)*(.98-k*.013);await page.mouse.move(x,y)}assert.match(await page.locator('#geoUnder').innerText(),/Diapir or salt wall\. Vp 4500/);await page.mouse.click(x,y);assert.equal(await page.locator('#geoEvents li[aria-current=true] .geoPick').innerText(),'4. Diapir or salt wall');
  // Another like this keeps the events. An event outside the survey is named and hidden.
  const was=await list();await page.locator('#geoVary').click();const other=await list();assert.deepEqual(other.map(a=>a.type),was.map(a=>a.type));assert.notDeepEqual(other,was);assert.equal(await page.locator('#geologyBuilder .setupError').textContent(),'');
  for(const s of ['Salt lake in a rift','Glaciated shelf with tunnel valleys','Injected sands under an opal front']){await page.locator('#geoScenario').selectOption(s);await page.waitForFunction(()=>/✓|All \d events change/.test($('geoChecksList').textContent));}
  await page.locator('#geoTrapRocks').selectOption('Simulated deposits');await page.locator('#geoTrapFind').click();await page.waitForFunction(()=>/no simulated deposits/.test($('geoTrapNote').textContent));await page.locator('#geologyBuilder [type=submit]').click();await ready();assert.equal((await list()).length,5);assert.deepEqual(errors,[]);
 },
 async map(){
  const {page,errors,ready}=await open();await page.evaluate(()=>put({noise:0,dim:'3D',lx:3000,ly:2000,dx:50,dy:50,structure:'Flat layers'}));await page.waitForTimeout(400);await ready();await page.evaluate(()=>$('geologyOpen').click());await page.locator('#geoType').selectOption('dome');await page.locator('#geoAddEvent').click();await page.locator('#geoTrapFind').click();await page.waitForFunction(()=>$('geoTrapList').children.length===1);await page.locator('#geoViewMode').selectOption('m');await page.waitForFunction(()=>/Traps are green/.test($('geoViewNote').textContent));
  assert(await page.evaluate(()=>{const c=$('geoView'),a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<a.length;i+=4)n+=a[i+1]>a[i]+40&&a[i+1]>a[i+2]+30;return n;})>1000);assert.deepEqual(errors,[]);
 },
 async methods(){
  const {page,errors}=await open();await page.evaluate(()=>{$('liveUpdate').click();put({noise:0,freq:8,engineAccuracy:'Fast',structure:'Dipping layers'});});
  await page.evaluate(()=>put({geoHistory:JSON.stringify([['fault',{slip:300}],['diapir',{}],['leak',{}]].map(([t,p])=>geologyHistory.create(t,config(true),p)))}));
  for(const [m,o] of [['ray',{}],['eikonal',{eikonalStep:80,eikonalShots:11}],['psf',{}],['kirchhoff',{}],['oneway',{}]]){const r=await page.evaluate(async([m,o])=>{const t=performance.now(),h=val('geoHistory'),a=await go({modelMethod:m,...o});const plain=await go({geoHistory:''});put({geoHistory:h});return [off(a,plain),a.every(Number.isFinite),(performance.now()-t)/1000];},[m,o]);console.log(m,r);assert(r[1]&&r[0]>.2,m);}
  assert.deepEqual(errors,[]);
 },
 async volume(){
  const {page,errors}=await open();await page.evaluate(()=>{$('liveUpdate').click();put({noise:0,dim:'3D',lx:3000,ly:2000,dx:50,dy:50,structure:'Dipping layers'});});
  const r=await page.evaluate(async()=>{const list=geologyHistory.scenario('Deepwater channels and lobes',config(true)),t=performance.now(),a=await go({geoHistory:JSON.stringify(list)});return [D.c.ny,a.every(Number.isFinite),(performance.now()-t)/1000];});console.log('3D',r);assert(r[0]>10&&r[1]);
  await page.evaluate(()=>{$('geologyOpen').click();$('geoViewMode').value='z';setupChanged($('geoViewMode'));$('geoViewAt').value=36;setupChanged($('geoViewAt'));});await page.waitForTimeout(500);if(shots)await page.screenshot({path:shots+'/geoSlice.png'});assert.match(await page.locator('#geoViewNote').textContent(),/6 active/);
  assert.deepEqual(errors,[]);
 }
};
try{await Promise.all(Object.entries(parts).filter(([k])=>!only||only===k).map(([,f])=>f()));console.log('Geology builder checks passed');}finally{await browser.close();}

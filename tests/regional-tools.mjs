// Every function of the application with a regional model: the right window opens, and the settings change the result.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
const html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch();
async function start(){
 const page=await browser.newPage({viewport:{width:1600,height:950}}),errors=[];page.setDefaultTimeout(25000);page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await page.goto('http://localhost/');await page.waitForFunction(()=>D&&!busy&&!liveDirty);
 const ready=async()=>{await page.waitForTimeout(60);await page.waitForFunction(()=>!regionalSurveyPending&&D?.c.regional&&!busy&&!liveDirty)};
 await page.evaluate(()=>{window.arrSum=a=>{let s=0;for(let i=0;i<a.length;i+=3)s=(s*31+Math.round(a[i]*1e7))|0;return s};window.sum=()=>arrSum(D.arr);window.put=(id,v)=>{const e=$(id);if(e.type==='checkbox')e.checked=v;else e.value=v;for(const t of ['input','change'])e.dispatchEvent(new Event(t,{bubbles:true}))};
  window.fn=(g,n)=>studioMenu.run(n)});
 return {page,errors,ready};
}
const regional=async a=>{await a.page.evaluate(()=>{$('chooseRegional').click();put('dx',400)});await a.ready()};
async function windows(){
 const a=await start(),{page}=a;
 const names=()=>page.evaluate(async()=>{const o={};for(const [g,l] of Object.entries(studioMenu.functions))for(const [n,,f] of l){
  if(['View','File','Help','Survey'].includes(g)||['Ray paths','Capture baseline','Save log (LAS)','Import grid','Regional model','Inspired models'].includes(n))continue;f();await new Promise(r=>setTimeout(r,120));
  o[g+' / '+n]=[...document.querySelectorAll('.pro-win')].filter(e=>e.getClientRects().length).map(e=>(e.parentElement.querySelector('#proToolTitle')||e.querySelector('strong')||e).textContent.trim().slice(0,40)+(e.parentElement.localName==='aside'&&![...e.parentElement.querySelectorAll('#parameterScroll :is(input,select,button)')].some(x=>x.getClientRects().length)?' EMPTY':'')).join(' + ');
  document.querySelectorAll('dialog[open]').forEach(d=>d.close());[...document.querySelectorAll('.pro-win-close')].filter(x=>x.getClientRects().length).forEach(x=>x.click());await new Promise(r=>setTimeout(r,40))}return o});
 const normal=await names();await regional(a);const same=await names();assert(Object.keys(normal).length>45);
 for(const [k,v] of Object.entries(normal)){assert(!same[k].includes('EMPTY'),k);assert.equal(same[k],k==='Geology / Earth model'?'Regional model':v,k)}
 // The regional steps and the tools take turns, and each gets the shared controls.
 const state=()=>page.evaluate(()=>[document.body.dataset.regionalView,$('regionalWorkspace').hidden,$('regionalGeology').contains($('geoMode')),$('regionalExportMount').contains($('step4'))]);
 await page.evaluate(()=>fn('Survey','Survey geometry'));assert.deepEqual(await state(),['region',false,true,true]);
 await page.evaluate(()=>fn('Effects','Noise'));assert.deepEqual(await state(),['tool',true,false,false]);
 await page.evaluate(()=>document.querySelector('[data-regional-step="2"]').click());assert.deepEqual(await state(),['region',false,true,true]);
 await page.evaluate(()=>fn('Survey','Survey designer'));assert(await page.evaluate(()=>$('regionalMapDialog').open));await page.evaluate(()=>$('regionalMapDialog').close());
 await page.evaluate(()=>$('chooseInspired').click());await page.waitForFunction(()=>D&&!D.c.regional&&!busy&&!liveDirty);
 assert.deepEqual(await page.evaluate(()=>[$('regionalWorkspace').hidden,$('regionalGeology').contains($('geoMode'))]),[true,false]);
 await page.evaluate(()=>fn('Survey','Survey geometry'));assert(await page.locator('#lx').isVisible());
 // Find a tool lists both the regional steps and the tools.
 await regional(a);await page.keyboard.press('Control+k');for(const word of ['Spherical divergence','Horizons']){await page.keyboard.press('Control+a');await page.keyboard.type(word);await page.waitForTimeout(150);assert(await page.evaluate(()=>document.querySelectorAll('#bSearchResults button').length)>0,word)}
 assert.deepEqual(a.errors,[]);await page.close();
}
async function effects(){
 const a=await start(),{page,ready}=a;await regional(a);const base=await page.evaluate(()=>sum()),off=await page.evaluate(()=>Object.fromEntries(['noise','ghost','multiples','converted','qFactor','geoHetero','geoCyclic','geoCompact','geoPressure','gasStrength','anisoMode'].filter(id=>$(id)).map(id=>[id,$(id).type==='checkbox'?$(id).checked:$(id).value])));
 for(const [id,v] of [['noise',25],['multiples',true],['converted',true],['qFactor',40],['geoHetero',8],['geoCyclic',6],['geoCompact',10],['geoPressure',15],['gasStrength',100],['anisoMode','TTI'],['freq',18]]){
  if(!(id in off))off[id]=await page.evaluate(id=>$(id).value,id);await page.evaluate(([id,v])=>{put(id,v);if(id==='anisoMode'){put('anisoTiltMode','Constant');put('anisoTilt',30)}},[id,v]);await ready();
  const now=await page.evaluate(()=>[sum(),$('status').textContent]);assert.notEqual(now[0],base,id+': '+now[1]);assert.match(now[1],/Complete/,id);
  await page.evaluate(([id,v])=>put(id,v),[id,off[id]]);await ready();
 }
 assert.equal(await page.evaluate(()=>sum()),base,'Switching everything off gives the first result');assert.deepEqual(a.errors,[]);await page.close();
}
async function objects(){
 const a=await start(),{page,ready}=a;await page.evaluate(()=>$('labFaultAdd').click());await page.waitForFunction(()=>!busy&&!liveDirty&&D.c.customFaults.length===1);
 await regional(a);const base=await page.evaluate(()=>[sum(),D.c.customFaults.length,$('labFaultList').options.length]);assert.deepEqual(base.slice(1),[0,0],'Faults of the layered model stay there');
 const section=()=>page.evaluate(()=>{const c=D.c,f=x=>regionalColumn(c,x,0);return {left:f(10).bounds.at(-1),right:f(c.nx-10).bounds.at(-1),water:f(c.nx-10).water,order:[...Array(c.nx).keys()].every(x=>{let z=f(x).water;return f(x).bounds.every(b=>{const ok=b>z;z=b;return ok})})}});
 const before=await section(),step=await page.evaluate(()=>num('labFaultThrow'));assert(step>=20);
 await page.evaluate(()=>{fn('Geology','Faults, texture');$('labFaultAdd').click()});await ready();const after=await section(),moved=[after.left-before.left,after.right-before.right].map(Math.abs).sort((p,q)=>p-q);
 assert.notEqual(await page.evaluate(()=>sum()),base[0],'Fault');assert(moved[0]<1&&Math.abs(moved[1]-step)<1,'One side moves by the throw: '+moved);assert.equal(after.water,before.water);assert(after.order);
 // A thrust larger than the cover keeps the surfaces in order below the seabed.
 await page.evaluate(()=>{$('labFaultThrow').value=-9000;$('labFaultUpdate').click()});await ready();assert((await section()).order);await page.evaluate(()=>$('labFaultDelete').click());await ready();assert.equal(await page.evaluate(()=>sum()),base[0]);
 await page.evaluate(()=>{fn('Geology','Bodies');$('rdVp').value=4500;$('rdAdd').click()});await ready();const body=await page.evaluate(()=>[sum(),$('geoMode').value,earthColumn(D.c,Math.floor(D.c.nx/2),0).bodies.length]);
 assert.notEqual(body[0],base[0],'Body');assert.deepEqual(body.slice(1),['custom',1]);
 // Saved projects keep faults and rock settings. Projects of older versions keep the result they had.
 const saved=await page.evaluate(async()=>{$('labFaultThrow').value=300;$('labFaultAdd').click();put('geoCompact',8);await new Promise(r=>setTimeout(r,80));while(busy||liveDirty)await new Promise(r=>setTimeout(r,50));const old=URL.createObjectURL;let blob;URL.createObjectURL=b=>{blob=b;return old.call(URL,b)};$('save').click();URL.createObjectURL=old;return {text:await blob.text(),sum:sum()}});
 const load=async text=>{await page.evaluate(text=>studioApplyProject(text),text);await ready();return page.evaluate(()=>[sum(),D.c.customFaults.length,D.c.geoCompact])};
 assert.deepEqual(await load(saved.text),[saved.sum,1,8]);const older=JSON.parse(saved.text);delete older.regionalProject.rock;const legacy=await load(JSON.stringify(older));assert.deepEqual(legacy,[body[0],0,0]);
 await page.evaluate(()=>$('chooseInspired').click());await page.waitForFunction(()=>D&&!D.c.regional&&!busy&&!liveDirty);assert.deepEqual(a.errors,[]);await page.close();
}
async function labs(){
 const a=await start(),{page,ready}=a;await regional(a);const idle=()=>page.waitForFunction(()=>!labJobActive&&!busy);
 await page.evaluate(()=>fn('Interpretation','Time-lapse'));const four=await page.evaluate(()=>[$('lab4Index').options.length,D.c.regional.horizons.length,$('lab4Run').disabled,$('lab4Index').options[2].textContent]);assert.equal(four[0],four[1]);assert(!four[2]);assert.match(four[3],/below .* Vp/);
 await page.evaluate(()=>{$('lab4Index').value=3;$('lab4Vp').value=8;$('lab4Run').click()});await page.waitForTimeout(200);await idle();assert(!(await page.locator('#lab4Export').isDisabled()),'Time-lapse pair');
 const vp=await page.evaluate(()=>D.c.regional.horizons[2].below[0]);assert(vp>0);
 await page.evaluate(()=>{fn('Interpretation','Uncertainty');$('labEnsN').value=3;$('labEnsRun').click()});await page.waitForTimeout(200);await idle();assert.equal(await page.evaluate(()=>$('labJobStatus').dataset.state),'complete');assert.match(await page.locator('#labJobName').textContent(),/Uncertainty/);
 // Wavelet settings are previewed before Apply.
 await page.evaluate(()=>$('waveSetupOpen').click());await page.waitForTimeout(300);await page.evaluate(()=>{const f=[...$('waveSetup').querySelectorAll('input[type=number]')].find(e=>e.id==='freq'||e.getClientRects().length);f.value=14;for(const t of ['input','change'])f.dispatchEvent(new Event(t,{bubbles:true}))});
 await page.waitForFunction(()=>/Preview of these settings/.test($('waveSetup').querySelector('.pro-preview-foot').textContent));
 assert.deepEqual(a.errors,[]);await page.close();
}
const results=await Promise.allSettled([windows(),effects(),objects(),labs()]);await browser.close();
for(const r of results)if(r.status==='rejected')console.error(r.reason);
if(results.some(r=>r.status==='rejected'))process.exit(1);console.log('Regional tools passed');

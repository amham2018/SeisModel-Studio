// Regional map and geology: layers, survey line, geological column, section, saved projects and exports.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
const html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch();
try{
 const page=await browser.newPage({viewport:{width:1600,height:950}}),errors=[];page.setDefaultTimeout(20000);page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await page.goto('http://localhost/');
 await page.waitForFunction(()=>D&&!busy&&!liveDirty);
 const ready=()=>page.waitForFunction(()=>!regionalSurveyPending&&D?.c.regional&&!busy&&!liveDirty),box=id=>page.locator(id).boundingBox();
 await page.evaluate(()=>$('chooseRegional').click());await ready();
 // The starter is a regional line with a full column between the published seabed and base of sediment.
 const start=await page.evaluate(()=>{
  const c=D.c,r=c.regional,out={km:(c.nx-1)*c.dx/1000,beds:r.horizons.length,ok:true,base:0};
  for(let x=0;x<c.nx;x+=7){const col=regionalColumn(c,x,0),g=geom(c,x,0,0),p=regionalLonLat(g.mx,g.my,r.zone,r.south);let last=col.water;for(const z of col.bounds){if(!(z>last))out.ok=false;last=z}out.base=Math.max(out.base,Math.abs(last-col.water-regionalSample(r.horizons.at(-1).grid,...p)))}
  out.rock=r.horizons.every(h=>h.below[0]>1400&&h.below[1]<h.below[0]*.86&&h.below[2]>1.3);out.qc=r.qc.intervals.map(q=>q.base);return out;
 });
 assert(start.km>75&&start.beds>25&&start.ok&&start.rock);assert(start.base<1e-6,'The published horizon keeps its depth');
 assert.deepEqual(start.qc,['Base of Cenozoic slope mud','Base of Upper Cretaceous turbidites and shale','Base of Albian carbonates','Base of Aptian salt','Base of Sag carbonates','Base of sediment · GlobSed']);
 // Every region has a setting, a column that adds up, and beds that stay in order.
 const all=await page.evaluate(()=>{const named=Object.values(regionalSettings).join(' ').split(' '),bad=[];for(const id of Object.keys(regionalRegions)){if(named.filter(n=>n===id).length!==1)bad.push(id);const s=regionalStrataDefault(id);if(Math.abs(s.units.reduce((a,u)=>a+u.share,0)-100)>1e-9)bad.push(id+' share');s.structure=200;const b=regionalStrataBuild(s,4000);for(let i=0;i<300;i++){const f=regionalStrataAt(b,i*731,i*397);if(f.length!==b.beds.length||Math.abs(f.at(-1)-1)>1e-9||f.some((v,k)=>!(v>(k?f[k-1]:0)))){bad.push(id+' order');break}}}return bad});
 assert.deepEqual(all,[]);
 // Map window.
 await page.evaluate(()=>$('regionalExpand').click());assert(await page.evaluate(()=>$('regionalMapDialog').open));await page.waitForTimeout(400);
 const picture=()=>page.evaluate(()=>$('regionalMap').toDataURL()),water=await picture(),layer=page.locator('.atlas-bar select');
 for(const k of ['sediment','basement','slope']){await layer.selectOption(k);assert.notEqual(await picture(),water,k)}await layer.selectOption('water');assert.equal(await picture(),water);
 const m=await box('#regionalMap');await page.mouse.move(m.x+m.width*.7,m.y+m.height*.6);const text=await page.locator('.atlas-read').first().textContent();assert.match(text,/°S, .*°W +\| +UTM 23S .*Water \d+ m +\| +Sediment \d+ m +\| +Base \d+ m/);
 await page.mouse.wheel(0,-300);assert.notEqual(await picture(),water,'Zoom');await page.locator('.atlas-bar button:text-is("Fit")').click();
 // Measure leaves the survey alone, Draw changes it.
 const drag=async(a,b)=>{await page.mouse.move(m.x+m.width*a[0],m.y+m.height*a[1]);await page.mouse.down();await page.mouse.move(m.x+m.width*b[0],m.y+m.height*b[1],{steps:4});await page.mouse.up()},line=()=>page.evaluate(()=>regionalState.survey.endpoints.join());
 const old=await line();await page.locator('.atlas-bar button:text-is("Measure")').click();await drag([.5,.7],[.8,.8]);assert.equal(await line(),old);
 await page.locator('.atlas-bar button:text-is("Draw")').click();await drag([.5,.7],[.8,.8]);await page.waitForFunction(o=>regionalState.survey.endpoints.join()!==o&&!regionalSurveyPending,old);await ready();
 const [w,s,e,n]=await page.evaluate(()=>regionalGet('santos').extent),ends=(await line()).split(',').map(Number);assert(Math.abs(ends[0]-(w+(e-w)*.5))<.02&&Math.abs(ends[3]-(n-(n-s)*.8))<.02);
 const length=page.locator('.atlas-right fieldset input').first();await length.fill('60');await length.press('Tab');await page.waitForFunction(()=>Math.abs((D.c.nx-1)*D.c.dx-60000)<400&&!busy&&!liveDirty);
 // Section and column.
 const q=await box('.atlas-section');await page.mouse.move(q.x+q.width*.5,q.y+q.height*.6);assert.match(await page.locator('.atlas-read').nth(1).textContent(),/km +\| .* m +\| .*\(.*\).*Vp \d+ m\/s/);
 const keep=()=>page.evaluate(()=>{window.kept=D.arr.slice()}),differs=()=>page.evaluate(()=>D.arr.length!==kept.length||D.arr.some((v,i)=>v!==kept[i]));
 const cell=(r,c)=>page.locator(`.atlas-table tbody tr:nth-child(${r}) td:nth-child(${c}) :is(input,select)`);await keep();
 await cell(4,3).fill('40');await cell(4,3).press('Tab');await page.waitForFunction(()=>D.c.regional.strata.column.units[3].share===40&&!busy&&!liveDirty);assert(await differs());
 await cell(4,3).fill('-1');await cell(4,3).press('Tab');assert.match(await page.locator('.atlas-right .setupError').textContent(),/Share must be/);assert.equal(await page.evaluate(()=>regionalStrataOf(regionalState,'santos').units[3].share),40);
 await cell(2,2).selectOption('Chalk');await page.waitForFunction(()=>D.c.regional.strata.column.units[1].rock==='Chalk'&&!busy&&!liveDirty);
 // Saved projects keep the column. Projects without one stay without one.
 const saved=await page.evaluate(()=>{const r=regionalProjectRecord(),back=regionalReadProject(JSON.parse(JSON.stringify(r))),{strata,...before}=r;return {on:back.strata.on,rock:back.strata.regions.santos.units[1].rock,old:regionalStrataOn(regionalReadProject(before)),column:regionalManifest(D.c).geologicalColumn,listed:regionalManifest(D.c).horizons.length}});
 assert.deepEqual([saved.on,saved.rock,saved.old,saved.listed],[true,'Chalk',false,1]);assert.match(saved.column.note,/Not well data/);assert(saved.column.beds.length>10);
 await page.locator('.atlas-on input').uncheck();await page.waitForFunction(()=>D.c.regional.horizons.length===1&&!busy&&!liveDirty);await page.locator('.atlas-on input').check();await page.waitForFunction(()=>D.c.regional.horizons.length>10&&!busy&&!liveDirty);
 // A region without a published horizon uses the thickness of the column.
 await page.locator('.atlas-left input').fill('irish');assert.equal(await page.locator('.atlas-regions button:visible').count(),1);await page.locator('.atlas-regions button:visible').click();await page.waitForFunction(()=>D.c.regional?.regionId==='irish-sea'&&!busy&&!liveDirty&&!regionalSurveyPending);
 assert.equal(await page.evaluate(()=>{const c=D.c,b=regionalColumn(c,3,0);return Math.round(b.bounds.at(-1)-b.water)}),3000);
 // Every calculation method takes the beds.
 const engines=await page.evaluate(()=>{const c=D.c,events=eventList(c,5,0);return [events.length>=c.layers.length+1,elasticCoefficients?true:false]});assert.deepEqual(engines,[true,true]);
 await page.locator('#regionalMapDialog .pro-win-close').click();assert(await page.evaluate(()=>!!$('regionalMap').closest('#regionalSurvey')));
 assert.deepEqual(errors,[]);console.log('Regional map, line, geological column, section and projects passed');
}finally{await browser.close()}

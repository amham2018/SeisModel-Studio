// Method window and method comparison in the browser: presets, new options, angle stacks, saving, sharing and one line of a 3D survey.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch();
const start=async()=>{
 const p=await browser.newPage({viewport:{width:1600,height:950}});p.errors=[];p.on('pageerror',e=>p.errors.push(e.message));p.setDefaultTimeout(60000);await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/');
 p.idle=async()=>{await p.waitForTimeout(300);await p.waitForFunction(()=>D&&!busy&&!liveDirty);await p.waitForTimeout(100)};await p.idle();
 p.set=v=>p.evaluate(v=>{for(const [k,x] of Object.entries(v)){$(k).value=x;for(const t of ['input','change'])$(k).dispatchEvent(new Event(t,{bubbles:true}))}},v);
 p.keep=()=>p.evaluate(()=>{window.kept=D.arr.slice()});p.off=()=>p.evaluate(()=>{let e=0,q=0;D.arr.forEach((v,i)=>{e+=(v-kept[i])**2;q+=kept[i]**2});return Math.sqrt(e/q)});
 return p;
};
const window_=async()=>{
 const p=await start();await p.set({dim:'2D',lx:3000,dx:25,ns:450,dt:4,domain:'Time',noise:0,structure:'Anticline + fault',relief:350,freq:15});await p.idle();await p.keep();
 // Angle stack in the default method: weaker, and refused with angles in the wrong order.
 await p.evaluate(()=>$('methodSetupOpen').click());assert(await p.isVisible('#angleStack'));assert(!await p.isVisible('#angleFrom'));await p.selectOption('#angleStack','On');await p.selectOption('#methodStackRange','25,35');assert.equal(await p.inputValue('#angleFrom'),'25');
 await p.fill('#angleFrom','50');await p.click('#methodSetup [type=submit]');assert.match(await p.textContent('#methodSetup .setupError'),/smallest first/);await p.fill('#angleFrom','25');await p.click('#methodSetup [type=submit]');await p.idle();
 const far=await p.off();assert(far>.03&&far<.9,'Angle stack '+far);
 const want=await p.evaluate(()=>{const c=D.c,[a,b]=c.layers,n=[25,27.5,30,32.5,35].map(t=>elasticCoefficients(a[1],a[3],a[2],b[1],b[3],b[2],t)?.pp).filter(v=>v!==undefined);return n.reduce((s,v)=>s+v,0)/n.length}),got=await p.evaluate(()=>modeledArrivals(D.c,0,0,eventList(D.c,0,0)).find(e=>e.parent==='Interface 2').a);assert(Math.abs(want-got)<1e-9,want+' '+got);
 // A preset replaces every option. Cancel brings all of them back.
 await p.evaluate(()=>$('methodSetupOpen').click());await p.selectOption('#methodSetupPreset','Migrated field data');assert.equal(await p.inputValue('#migNoise'),'8');assert.equal(await p.inputValue('#angleStack'),'Off');await p.waitForSelector('#migVelocity',{state:'visible'});assert(!await p.isVisible('#rfSurface'));await p.click('#methodSetup .setupCancel');assert.deepEqual(await p.evaluate(()=>[val('modelMethod'),val('migNoise'),val('angleStack')]),['convolution','0','On']);
 // Reflectivity without multiples and losses equals convolution. Multiples change it a little, a free surface more.
 await p.set({angleStack:'Off',modelMethod:'reflectivity',engineDensity:'Model',rfMultiples:'None',rfTransmission:'Off'});await p.idle();assert.equal(await p.evaluate(()=>D.c.stage),'1D layered response');const plain=await p.off();assert(plain<.03,'Primaries '+plain);
 await p.set({rfMultiples:'All'});await p.idle();const all=await p.off();await p.set({rfSurface:100});await p.idle();const free=await p.off();assert(all>plain+.005&&free>all*2,[plain,all,free].join());assert.match(await p.textContent('#engineInfo'),/interfaces ×/);
 // Elastic response: vertical incidence equals the layered response. The preview shows a setup before Apply, and Cancel leaves the section.
 await p.set({rfSurface:0});await p.idle();await p.keep();await p.set({modelMethod:'elastic'});await p.idle();const still=await p.off();assert(still<.02,'Elastic, vertical '+still);assert.equal(await p.evaluate(()=>D.c.stage),'Elastic layered response');await p.keep();
 const foot=t=>p.waitForFunction(t=>new RegExp(t).test(document.querySelector('#methodSetup .pro-preview-foot').textContent),t),peak=()=>p.evaluate(()=>studioPreview.views.get($('methodSetup')).draft?.peak),holds=()=>p.$$eval('#methodHolds li:not(.no)',a=>a.map(n=>n.textContent));
 await p.evaluate(()=>$('methodSetupOpen').click());await p.selectOption('#methodSetupPreset','Converted waves (PS), 10–30°');await foot('Preview of these');assert(await peak()>0);assert((await holds()).includes('Converted waves')&&!(await holds()).includes('Diffractions and bow ties'));
 await p.selectOption('#angleStack','Off');await p.click('#methodSetup [type=submit]');assert.match(await p.textContent('#methodSetup .setupError'),/vanish at vertical incidence/);await p.selectOption('#methodSetupPreset','AVO gradient, 0–30°');await p.waitForFunction(()=>!/Updating/.test(document.querySelector('#methodSetup .pro-preview-foot').textContent));await foot('Preview of these');await p.click('#methodSetup .setupCancel');assert.equal(await p.off(),0);
 await p.evaluate(()=>$('methodSetupOpen').click());await p.selectOption('#methodSetupPreset','Converted waves (PS), 10–30°');await p.click('#methodSetup [type=submit]');await p.idle();assert.match(await p.evaluate(()=>D.c.stage),/^Converted-wave/);const swap=await p.off();assert(swap>.3&&swap<3,'Converted '+swap);await p.evaluate(()=>$('methodSetupOpen').click());await p.selectOption('#methodSetupPreset','Elastic with diffractions, 5–35°');await p.waitForSelector('#methodHolds li:not(.no):has-text("Diffractions")');assert(await p.isVisible('#engineLateral'));await p.click('#methodSetup [type=submit]');await p.idle();assert.equal(await p.evaluate(()=>D.c.stage),'Unmigrated elastic');assert(await p.off()>.2);await p.set({domain:'Time',elDiffraction:'Migrated',elWave:'PS'});await p.idle();assert.equal(await p.evaluate(()=>D.c.stage),'Migrated elastic, converted wave');await p.set({elDiffraction:'Off'});
 await p.set({elWave:'PP',angleStack:'Gradient',angleFrom:0,angleTo:30,modelMethod:'psf'});await p.idle();assert(await p.off()>.3);await p.set({angleStack:'Off'});await p.idle();
 // Migration velocity in the section, the saved project and a shared link.
 await p.evaluate(()=>$('methodSetupOpen').click());await p.selectOption('#methodSetupPreset','Migrated with 6 % high velocity');await p.click('#methodSetup [type=submit]');await p.idle();assert.equal(await p.evaluate(()=>D.c.migVelocity),106);assert.match(await p.textContent('#engineNote'),/differs/);await p.keep();await p.set({migVelocity:100});await p.idle();assert(await p.off()>.02);await p.set({migVelocity:106,migSpacing:100});await p.idle();
 const wait=p.waitForEvent('download');await p.evaluate(()=>studioProjects.save());const file=await readFile(await (await wait).path()),b=await start();await b.setInputFiles('#file',{name:'p.json',mimeType:'application/json',buffer:file});await b.waitForFunction(()=>val('migSpacing')==='100');await b.idle();assert.deepEqual(await b.evaluate(()=>[D.c.modelMethod,D.c.migVelocity,D.c.migSpacing]),['ermmig',106,100]);
 const old=JSON.parse(file);for(const k of Object.keys(old))if(/^(mig|rf|angle)/.test(k))delete old[k];await b.setInputFiles('#file',{name:'old.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(old))});await b.waitForFunction(()=>val('migSpacing')==='0'&&val('migVelocity')==='100');assert.deepEqual(b.errors,[]);await b.close();
 assert.deepEqual(p.errors,[]);await p.close();
};
const compare=async()=>{
 const p=await start();await p.set({dim:'3D',lx:1500,dx:25,ly:500,dy:50,ns:350,dt:4,domain:'Time',noise:0,structure:'Dome',relief:150,freq:12,engineAccuracy:'Fast'});await p.idle();const at=await p.evaluate(()=>[D.c.il+4*D.c.step,D.c.nx]);
 await p.evaluate(()=>studioMethodCompare.open());for(const m of ['convolution','reflectivity','elastic','psf','ermmig','oneway','kirchhoff','erm'])await p.setChecked('#mcList input[value='+m+']',['convolution','reflectivity','psf','oneway'].includes(m));await p.fill('#mcLine',String(at[0]));await p.click('#mcRun');await p.waitForFunction(()=>$('mcStop').hidden);
 assert.match(await p.textContent('#mcStatus'),/4 methods on inline/);const rows=await p.$$eval('#mcTable tbody tr',r=>r.map(t=>[...t.cells].map(c=>c.textContent)));assert.equal(rows.length,4);assert.equal(rows[0][2],'reference');for(const k of [1,2])assert(Number(rows[k][2])>.95,rows[k].join());assert.equal(rows[3][1],'Unmigrated');assert.equal(rows[3][2],'–');
 // The convolution panel is that inline of the generated volume.
 assert(await p.evaluate(()=>{const a=studioMethodCompare.runs[0].a,o=4*D.c.nx*D.c.ns;return a.every((v,i)=>Math.abs(v-D.arr[o+i])<1e-6)}));
 // Other views and the table file, then a stop during a long run.
 await p.selectOption('#mcView','difference');await p.selectOption('#mcReference','psf');assert.equal(await p.$eval('#mcTable tbody tr:nth-child(3) td:nth-child(3)',n=>n.textContent),'reference');const wait=p.waitForEvent('download');await p.click('#mcCsv');assert.equal(String(await readFile(await (await wait).path())).trim().split('\n').length,5);
 for(const m of ['convolution','reflectivity','psf','oneway'])await p.setChecked('#mcList input[value='+m+']',false);await p.setChecked('#mcList input[value=erm]',true);await p.click('#mcRun');await p.waitForTimeout(400);await p.click('#mcStop');assert.equal(await p.textContent('#mcStatus'),'Stopped.');assert(await p.isEnabled('#mcRun'));
 await p.setChecked('#mcList input[value=erm]',false);await p.setChecked('#mcList input[value=psf]',true);await p.click('#mcRun');await p.waitForFunction(()=>$('mcStop').hidden);assert.equal(await p.evaluate(()=>studioMethodCompare.runs.length),1);await p.click('#mcTable tbody button');await p.idle();assert.equal(await p.evaluate(()=>D.c.modelMethod),'psf');assert.equal(await p.evaluate(()=>methodCompare.open),false);
 // The whole volume equals the single line.
 assert(await p.evaluate(()=>{const a=studioMethodCompare.runs[0].a,o=4*D.c.nx*D.c.ns;let e=0,q=0;a.forEach((v,i)=>{e+=(v-D.arr[o+i])**2;q+=v*v});return Math.sqrt(e/q)<.03}));
 // Depth sections leave the unmigrated methods out.
 await p.set({domain:'Depth'});await p.idle();await p.evaluate(()=>studioMethodCompare.open());assert(await p.isDisabled('#mcList input[value=erm]'));assert(await p.isEnabled('#mcList input[value=psf]'));
 assert.deepEqual(p.errors,[]);await p.close();
};
const results=await Promise.allSettled([window_(),compare()]);await browser.close();for(const r of results)if(r.status==='rejected'){console.error(r.reason);process.exitCode=1}
if(!process.exitCode)console.log('Method window and comparison passed');

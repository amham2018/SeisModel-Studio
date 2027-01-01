import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {mkdir,writeFile} from 'node:fs/promises';
const html=await readFile(new URL('../index.html',import.meta.url));
const server=createServer((req,res)=>{res.setHeader('Content-Type','text/html');res.end(html);});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({acceptDownloads:true});
await page.emulateMedia({reducedMotion:'reduce'}); // deterministic theme color checks, without transitional frames
await page.addInitScript(()=>{if(window!==top)return;try{localStorage['seismodel.space.v1']??='{"first":false,"wide":false}'}catch{}});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
await page.route('**/static.cloudflareinsights.com/**',r=>r.abort());
const idle=()=>page.waitForFunction(()=>!busy&&!!D&&!liveDirty,undefined,{timeout:120000});
const generate=async()=>{await page.evaluate(()=>{document.getElementById('run').click()});await idle();};
try{
 await page.goto('http://127.0.0.1:'+server.address().port);await page.evaluate(()=>window.studioShell?.parameters(true));
 await idle();
 { const comparePage=await browser.newPage(); await comparePage.goto(page.url());await comparePage.evaluate(()=>window.studioShell?.parameters(true)); await comparePage.waitForFunction(()=>!!D&&!busy&&!liveDirty,undefined,{timeout:120000});
 await comparePage.evaluate(async()=>{
   const api=studioInterpretation;
   const points=Array.from({length:10},(_,x)=>({x,y:0,j:20,type:'horizon'}));
   api.restore(api.validate({active:0,sets:[{name:'Sand',frame:D.c,points}]}),true);
   studioProjects.changed(true);
   await studioProjects.latestProjects();
   points[9].j=25;
   document.getElementById('wsName').click();
 });
 await comparePage.locator('#projectList button').filter({hasText:'Compare'}).first().click();
 await comparePage.locator("#projectComparison tbody tr").first().waitFor();
 const difference=await comparePage.locator('#projectComparison tbody tr').filter({hasText:'interpretation'}).first().locator('td').allTextContents();
 assert.deepEqual(difference,['interpretation.sets[0].points[9].j','20','25']);
 const storageChecks=await comparePage.evaluate(async()=>{
   const el=id=>document.getElementById(id);
   const check=async estimate=>{
     el('projectClose').click();
     Object.defineProperty(navigator,'storage',{configurable:true,value:{estimate}});
     el('wsName').click();
     await new Promise(resolve=>setTimeout(resolve,0));
     return el('projectStorage').textContent;
   };
   const unit=1048576;
   return [await check(async()=>({usage:95*unit,quota:100*unit})),
     await check(async()=>{throw Error('Unavailable')}),
     await check(async()=>({usage:0,quota:100*unit}))];
 });
 assert.match(storageChecks[0],/Low storage.*95 MiB used, 5 MiB remaining/);
 assert.match(storageChecks[1],/estimate unavailable/);
 assert.match(storageChecks[2],/^Estimated.*0 MiB used, 100 MiB remaining/);
 await comparePage.close(); }
 { const context=await browser.newContext(); const source=await context.newPage(); await source.goto(page.url());await source.evaluate(()=>window.studioShell?.parameters(true)); await source.waitForFunction(()=>!!D&&!busy&&!liveDirty,undefined,{timeout:120000});
 const edit=async(p,name)=>{
   await p.evaluate(name=>{
     document.getElementById('studioPickName').value=name;
     document.getElementById('studioPickRename').click();
   },name);
   await p.waitForFunction(()=>document.getElementById('wsName').title.includes('Autosaved'));
 };
 await edit(source,'Initial draft');
 const viewer=await context.newPage();
 await viewer.goto(page.url());await viewer.evaluate(()=>window.studioShell?.parameters(true));
 await viewer.waitForFunction(()=>!!D&&!busy&&!liveDirty,undefined,{timeout:120000});
 await viewer.evaluate(()=>document.getElementById('wsName').click());
 const remove=viewer.getByRole('button',{name:'Remove',exact:true});
 await remove.waitFor();
 await edit(source,'Revised draft');
 viewer.once('dialog',dialog=>dialog.accept());
 await remove.evaluate(button=>button.onclick());
 const latest=await viewer.evaluate(async()=>{
   const [entry]=(await studioProjects.latestProjects()).values();
   return entry&&JSON.parse(await studioProjects.readSettings(entry.key)).interpretation.sets[0].name;
 });
 assert.equal(latest,'Revised draft');
 viewer.once('dialog',dialog=>dialog.accept());
 await remove.evaluate(button=>button.onclick());
 assert.equal(await viewer.evaluate(async()=>(await studioProjects.latestProjects()).size),0);
 await context.close();
 }
 { const context=await browser.newContext(); const url=page.url(); const source=await context.newPage(); await source.goto(url);await source.evaluate(()=>window.studioShell?.parameters(true)); await source.waitForFunction(()=>!!D&&!busy&&!liveDirty,undefined,{timeout:120000});
 const edit=async(p,name)=>{
   await p.evaluate(name=>{
     document.getElementById('studioPickName').value=name;
     document.getElementById('studioPickRename').click();
   },name);
   await p.waitForFunction(()=>document.getElementById('wsName').title.includes('Autosaved'));
 };
 await edit(source,'Original');
 const recover=async()=>{
   const p=await context.newPage();
   await p.goto(url);await p.evaluate(()=>window.studioShell?.parameters(true));
   await p.waitForFunction(()=>!!D&&!busy&&!liveDirty,undefined,{timeout:120000});
   await p.evaluate(()=>document.getElementById('wsName').click());
   await p.locator('#projectList button').filter({hasText:'Recover'}).first().click();
   await p.waitForFunction(()=>document.getElementById('studioPickName').value==='Original'&&!busy&&!liveDirty);
   return p;
 };
 const first=await recover(),second=await recover();
 await edit(first,'Sand A');
 await edit(second,'Sand B');
 const names=await source.evaluate(async()=>{
   const db=await new Promise(resolve=>{const req=indexedDB.open('seismodel-studio-projects');req.onsuccess=()=>resolve(req.result)});
   const items=await new Promise(resolve=>{const req=db.transaction('models').objectStore('models').getAll();req.onsuccess=()=>resolve(req.result)});
   db.close();
   return items.map(t=>JSON.parse(t).interpretation.sets[0].name).sort();
 });
 assert.deepEqual(names,['Original','Sand A','Sand B']);
 await context.close();
 }
 { const recoveryContext=await browser.newContext();
 const recoveryPage=await recoveryContext.newPage();
 await recoveryPage.addInitScript(()=>{if(window!==top)return;
   const open=IDBFactory.prototype.open;
   IDBFactory.prototype.open=function(name,...args){
     if(name==='seismodel-studio-projects'){
       IDBFactory.prototype.open=open;
       throw new DOMException('Simulated transient outage','UnknownError');
     }
     return open.call(this,name,...args);
   };
 });
 await recoveryPage.goto(page.url());await recoveryPage.evaluate(()=>window.studioShell?.parameters(true));
 await recoveryPage.waitForFunction(()=>!!D&&!busy&&!liveDirty,undefined,{timeout:120000});
 await recoveryPage.evaluate(async()=>{
   const put=IDBObjectStore.prototype.put;
   window.draftAttempts=0;
   IDBObjectStore.prototype.put=function(...args){
     const result=put.apply(this,args);
     if(this.name==='models'&&this.transaction.db.name==='seismodel-studio-projects'){
       if(++window.draftAttempts===1)this.transaction.abort();
     }
     return result;
   };
   document.getElementById('studioPickName').value='Recovered sand';
   document.getElementById('studioPickNew').click();
 });
 await recoveryPage.waitForFunction(()=>document.getElementById('wsName').title.includes('Autosaved'));
 assert.equal(await recoveryPage.evaluate(()=>window.draftAttempts),2);
 const reopened=await recoveryPage.context().newPage(); await recoveryPage.close(); await reopened.goto(page.url());await reopened.evaluate(()=>window.studioShell?.parameters(true));
 await reopened.waitForFunction(()=>!!D&&!busy&&!liveDirty,undefined,{timeout:120000});
 await reopened.evaluate(()=>document.getElementById('wsName').click());
 await reopened.locator('#projectList button').filter({hasText:'Recover'}).first().click();
 await reopened.waitForFunction(()=>studioInterpretation.record().active===1);
 assert.equal(await reopened.locator('#studioPickName').inputValue(),'Recovered sand');
 await reopened.context().close(); }
 {
   const isolated=await browser.newPage();
   await isolated.goto(page.url());await isolated.evaluate(()=>window.studioShell?.parameters(true));
   await isolated.waitForFunction(()=>!!D&&!busy&&!liveDirty,undefined,{timeout:120000});
 const selections=await isolated.evaluate(async()=>{
   const el=id=>document.getElementById(id);
   const state=()=>[studioInterpretation.record().active,el('studioPickSet').value,el('studioPickName').value,el('studioPickSet').options.length];
   el('studioPickName').value='Top sand';
   el('studioPickNew').click();
   el('studioPickSet').value='0';
   el('studioPickSet').dispatchEvent(new Event('change',{bubbles:true}));
   const selected=state();
   await el('wsUndo').onclick();
   const undone=state();
   await el('wsRedo').onclick();
   return [selected,undone,state()];
 });
 assert.deepEqual(selections,[[0,'0','Interpretation 1',2],[1,'1','Top sand',2],[0,'0','Interpretation 1',2]]);
 const savedTrack=await isolated.evaluate(()=>{
   const api=window.studioInterpretation,c=D.c,y=Number(document.getElementById('iy').value);
   D.arr.fill(0);
   for(const x of [0,1,3])D.arr[(y*c.nx+x)*c.ns+20]=1;
   api.restore(api.validate({active:0,sets:[{name:'Gap',frame:c,points:[{type:'horizon',x:0,y,j:20}]}]}),true);
   document.getElementById('labTrack').click();
   const saved=JSON.parse(JSON.stringify(api.record()));
   return api.validate(saved).sets[0].points.map(p=>[p.x,p.j]);
 });
 assert.deepEqual(savedTrack,[[0,20],[1,20]]);
   await isolated.close();
 }

 const lagQC=await page.evaluate(()=>{
   const c={nx:3,ns:64,domain:'Time',dt:2,xl:100,step:2};
   const arr=Float32Array.from({length:192},(_,i)=>{
     const k=i%64-32-(i>=128?4:0);
     return Math.exp(-k*k/12);
   });
   const stop=quantitative.pick({c,arr},0,1,32,3,8).note;
   if(!stop.includes("Stopped before XL 104 (search limit)"))throw Error(stop);
   return [3,4].map(lag=>quantitative.pick({c,arr},0,1,32,lag,8).rows.map(r=>r[1]));
 });
 assert.deepEqual(lagQC,[[64,64],[64,64,72]]);
 const horizonDC=await page.evaluate(()=>{
   const c={nx:3,ns:64,domain:'Time',dt:2,xl:100,step:2};
   const arr=Float32Array.from({length:192},(_,i)=>{
     const x=Math.floor(i/64);
     return (x+1)*8192+Number(i%64===31+x);
   });
   return quantitative.pick({c,arr},0,1,32,3,6).rows.map(r=>r.slice(0,4));
 });
 assert.deepEqual(horizonDC,[[100,62,1,8193],[102,64,1,16385],[104,66,1,24577]]);
 const inlineReads=await page.evaluate(async()=>{
   const survey=await fieldData.survey(fieldData.example());
   const sizes=[];
   const file={size:survey.file.size,slice(start,end){
     if(start>=3600)sizes.push(end-start);
     return survey.file.slice(start,end);
   }};
   const line=await fieldData.lineSection({...survey,file},0,1000,0,64,false);
   const direct=await fieldData.section(survey.file,0,64,false);
   return [sizes,line.rows.length,line.image.rms===direct.image.rms,
     line.rows.every((r,i)=>r[0]===2000+i&&r[1]===i&&r[2]===direct.rows[i][1])];
 });
 assert.deepEqual(inlineReads,[[80896],64,true,true]);
 const cubeReads=await page.evaluate(async()=>{
   const survey=await fieldData.survey(fieldData.example());
   if(survey.lines.some(a=>a.buffer.byteLength!==a.byteLength))throw Error("Oversized SEG-Y line index");
   const sizes=[];
   const file={slice(start,end){
     sizes.push(end-start);
     return survey.file.slice(start,end);
   }};
   const subset=await fieldData.cube({...survey,file},{il:1000,xl:2000,ny:2,nx:2,depth:false});
   return [sizes,[...subset.field.ids],subset.c.dx,subset.c.dy];
 });
 assert.deepEqual(cubeReads,[[2528,2528],[0,1,64,65],25,20]);
 const scalarQC=await page.evaluate(async()=>{
   const bytes=await fieldData.example().arrayBuffer();
   new DataView(bytes).setInt16(3600+70,3);
   const file=new Blob([bytes]);
   const cube=await fieldData.cube(await fieldData.survey(file),{il:1000,xl:2000,ny:2,nx:2,depth:false});
   return [cube.field.grid.summary,(await fieldData.section(file,0,2,false)).note];
 });
 assert.match(scalarQC[0],/Nonstandard coordinate scalar/);
 assert.match(scalarQC[1],/CDP XY unverified/);
 const flatAngles=await page.evaluate(()=>{
   const c={nx:3,ny:1,ns:64,dt:2,domain:'Time',dx:25,dy:25};
   const arr=Float32Array.from({length:192},(_,i)=>i%64===32?1:0);
   const out=new Float32Array(arr.length);
   return [0,1,2].map(x=>{
     saComputeTrace({c,arr},x,0,'azimuth',{w:8,lat:1,lag:3},out);
     return out[x*64+32];
   });
 });
 assert.deepEqual(flatAngles,[0,0,0]);
 const eigenCases=await page.evaluate(()=>{
   const cases=[];
   let seed=117;
   function noise(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1;}
   for(const [n,samples] of [[3,9],[9,17],[25,11],[49,51]]){
     for(const scale of [1,2**-50,2**50]){
       const traces=Array.from({length:n},(_,i)=>Float32Array.from({length:samples},
        (_,k)=>scale*(noise()+Math.sin(k*.4+i*.7))));
       const value=saSpatial(traces,(samples-1)/2,(samples-1)/2,'eigcoh',0);
       cases.push({value,traces:traces.map(a=>Array.from(a))});
     }
   }
   const group=Array.from({length:9},(_,i)=>Float32Array.of(i?0:2,0,i?1:0));
   return {cases,boundary:saSpatial(group,1,1,'eigcoh',0)};
 });
 assert(Math.abs(eigenCases.boundary-2/3)<1e-8);
 await mkdir("test-output",{recursive:true});
 await writeFile("test-output/eigen-cases.json",JSON.stringify(eigenCases.cases));
 const spatialChecks=await page.evaluate(()=>{
   const c={nx:3,ny:1,ns:64,dt:2,domain:'Time',dx:25,dy:25};
   const arr=Float32Array.from({length:192},(_,i)=>i%64===30+2*Math.floor(i/64)?2**-50:0);
   function evaluate(kind){
     const out=new Float32Array(arr.length);
     saComputeTrace({c,arr},1,0,kind,{w:8,lat:1,lag:3},out);
     return out[96];
   }
   const dip=evaluate('dip'),aligned=evaluate('continuity'),raw=evaluate('coherence');
   arr.fill(0);
   return {dip,aligned,raw,silent:evaluate('discontinuity')};
 });
 console.log(spatialChecks);
 assert.equal(spatialChecks.dip,2);
 assert.equal(spatialChecks.aligned,1);
 assert(Math.abs(spatialChecks.raw-1/3)<1e-6);
 assert.equal(spatialChecks.silent,0);
 const weakSignalCases=await page.evaluate(()=>{
   const c={nx:1,ny:1,ns:1024,dt:2,domain:'Time',dx:25,dy:25};
   return [1,2**-50,0].map(scale=>{
     const arr=Float32Array.from({length:c.ns},(_,j)=>scale*Math.cos(j*Math.PI/4+.3));
     const out=new Float32Array(c.ns);
     saComputeTrace({c,arr},0,0,'instfreq',{w:8,lag:3,lat:1},out);
     return out[512];
   });
 });
 console.log(weakSignalCases);
 assert(Math.abs(weakSignalCases[0]-62.5)<.25);
 assert.equal(weakSignalCases[0],weakSignalCases[1]);
 assert.equal(weakSignalCases[2],0);
 const spectralCheck=await page.evaluate(()=>{
   const ricker={wave:'Ricker',freq:25};
   const sweep={wave:'Klauder',sweepDuration:10,sweepLow:10,sweepHigh:1000};
   const a=wavePreviewSpectrum(ricker,25,waveHalf(ricker));
   const b=wavePreviewSpectrum(sweep,1000,waveHalf(sweep));
   if(wavePreviewSpectrum({...sweep,sweepHigh:5000},5000,10)!==null)throw Error("Unbounded spectrum");
   const at=(s,hz)=>s.amplitudes[Math.round(hz/s.df)];
   return {peak:a.peakHz,df:a.df,dc:at(a,0),half:at(a,12.5),maxHz:b.maxHz,
           ratio:at(b,900)/at(b,500),outside:at(b,1200)};
 });
 console.log(spectralCheck);
 assert(spectralCheck.maxHz>=2500);
 assert(Math.abs(spectralCheck.ratio-1)<.05);
 assert(spectralCheck.outside<.01);
 assert(Math.abs(spectralCheck.peak-25)<=spectralCheck.df/2);
 assert(spectralCheck.dc<1e-8);
 assert(Math.abs(spectralCheck.half-.25*Math.exp(.75))<.005);
 // Simulate retained worker memory without allocating a large volume.
 const preview=await page.evaluate(()=>{
   const original=studioPerf.workerBytes;
   const output=document.getElementById('studioVolumeEstimate');
   try{
     studioPerf.workerBytes=Number(document.getElementById('studioMemoryBudget').value)*1073741824;
     document.getElementById('cpuThreads').dispatchEvent(new Event('change'));
     return output.textContent;
   }finally{
     studioPerf.workerBytes=original;
     studioEstimateSurvey();
   }
 });
 assert.match(preview,/retained .*estimated working memory .*exceeds selected budget by [0-9]/);
 assert.doesNotMatch(await page.textContent('#studioVolumeEstimate'),/exceeds selected budget|Enter valid/);
 // Compare production events with hand-calculated vertical-incidence models.
 const arrivals=await page.evaluate(()=>{
   const layers=[[200,2000,2.5],[500,2500,2],[750,2000,1.5]];
   const flat={...D.c,water:150,layers,structure:'Dipping layers',relief:0,
     customFaults:[],customBodies:[],geoMode:'seismic',geoHetero:0,regional:null,importGrid:null};
   const regional={top:[2000,0,2],horizons:layers.map(([,v,r])=>({below:[v,0,r]}))};
   const importGrid={nx:1,ny:1,nz:5,dz:50,rho:2,values:new Float32Array([2000,2000,2500,2500,1500])};
   return {
     layered:eventList(flat,0,0),
     regional:regionalEvents({regional},{water:150,bounds:[350,650,900]}),
     grid:eventList({...flat,nx:1,ny:1,importGrid},0,0)
   };
 });
 // Water contributes 0.2 s. Sediment intervals add 0.2, 0.3 and 0.2 s.
 // Impedance sequence in MRayl: 4 -> 5 -> 5 -> 3.
 const layered=[
   [.4,1/9,350,2000,Math.sqrt(1250000/.4)],
   [.7,0,650,2000,Math.sqrt(2450000/.7)],
   [.9,-1/4,900,2500,Math.sqrt(3700000/.9)]
 ];
 // Equal adjacent grid cells add travel time without an extra reflector.
 const grid=[[.1,1/9,100,2000,2000],[.18,-1/4,200,2500,Math.sqrt(900000/.18)]];
 for(const [name,reference] of Object.entries({layered,regional:layered,grid})){
   assert.equal(arrivals[name].length,reference.length,name);
   reference.forEach((row,i)=>row.forEach((expected,j)=>{
     const actual=arrivals[name][i][j];
     assert(Number.isFinite(actual)&&Math.abs(actual-expected)<=1e-12*Math.max(1,Math.abs(expected)),
       name+' event '+i+' field '+j+': expected '+expected+', got '+actual);
   }));
 }
 await page.dispatchEvent('#studioHelpTab','click');
 await page.fill("#helpSearch","eikonal");
 assert.match(await page.innerText("#helpList"),/Eikonal equation/);
 await page.keyboard.press("Escape");
 assert.equal(await page.isVisible("#studioHelp"),false);
 await page.keyboard.press("F1");
 await page.click("#helpReset");
 await page.selectOption("#helpTopic","Processing");
 assert.equal(await page.locator("#helpList article").count(),await page.locator("#labOp option").count());
 await page.click("#helpClose");
 // Palette menus must remain unbuilt until opened, then retain all choices.
 await page.dispatchEvent('#proTools [aria-label="Display settings"]','click');
 for(const [select,trigger,popup] of [['palette','paletteTrigger','palettePopup'],['vpPalette','vpPaletteTrigger','vpPalettePopup']]){
  assert.equal(await page.locator('#'+popup+' .palette-option').count(),0);
  await page.locator('#'+trigger).evaluate(el=>el.click());
  assert.equal(await page.locator('#'+popup+' .palette-option').count(),await page.locator('#'+select+' option').count());
  assert.equal(await page.locator('#'+popup+' .palette-option[aria-selected=true]').count(),1);
  await page.locator('#'+trigger).evaluate(el=>el.click());
 }
 await page.dispatchEvent('[data-step="0"]','click');
 assert.equal(await page.evaluate(()=>{const b=new ArrayBuffer(64),a=[0,new Uint8Array(b),new DataView(b),new Map([['x',new Uint8Array(32)]])];a.push(a);let deep=a;for(let i=0;i<20000;i++)deep={next:deep};return studioTrackedBytes([deep,a]);}),96);

 const version=(await readFile(new URL('../src/version.txt',import.meta.url),'utf8')).trim();
 assert.equal(await page.locator('#studioBuildVersion').textContent(),'v'+version);
 assert.equal(await page.locator('meta[name=version]').getAttribute('content'),version);
 assert.equal(await page.locator('#structure optgroup[label="Additional geological scenarios"] option').count(),16);
 assert.equal(await page.locator('.studio-preset-trigger canvas').count(),1);
 assert.doesNotMatch(await page.locator('#view + svg .studio-native-title').textContent(),/Post-stack|Post-migration/);
 assert.equal(await page.locator('#labCanvas + #studioLabAxes').count(),1);
 assert.equal(await page.locator('#studioRGBScope').inputValue(),'slice');
 assert.equal(await page.locator('#studioRGBBackend').inputValue(),'auto');
 assert.equal(await page.locator('#studioRGBSlice option').count(),3);
 assert.equal(await page.locator('#studioRGBCanvas + svg.studio-native-axes').count(),1);
 assert.equal(await page.locator('#studioRGBVp').count(),1);
 assert.equal(await page.locator('#studioRGBSeis').count(),1);
 assert(await page.evaluate(()=>['labRGBR','labRGBG','labRGBB'].every(id=>{const f=+document.getElementById(id).value;return f>0&&f<.5/(D.c.domain==='Depth'?D.c.dz:D.c.dt/1000)})));
 assert.equal(await page.locator('[data-result="studioRGBResults"]').count(),1);
 assert.equal(await page.locator('#step5 #physicsTests').count(),1);
 assert.equal(await page.locator('#eventView').inputValue(),'combined');
 await page.evaluate(()=>{const e=document.getElementById('eventView');e.value='isolated';e.dispatchEvent(new Event('change'));});
 assert(await page.locator('#view + svg .studio-native-title').textContent().then(t=>t.includes('Isolated PP')));
 await page.evaluate(()=>{const e=document.getElementById('eventView');e.value='combined';e.dispatchEvent(new Event('change'));});
 assert.equal(await page.locator('#studioExportType option').count(),await page.locator('#step4 button.studio-original-export').count());
 for(const id of ['view','model']){const svg=page.locator('#'+id+' + svg.studio-native-axes');assert.equal(await svg.locator('.studio-native-title').count(),1);assert.equal(await svg.locator('rect').first().getAttribute('y'),'0');}
 assert(!(await page.locator('#workspaceNavigation .b-advanced').isVisible()));
 assert.equal(await page.locator('#workspaceTab optgroup').count(),0);
 assert.equal(await page.locator('#workspaceTab option[value="7"]').count(),1);
 assert.equal(await page.locator('#step0').getByText('Geological datum',{exact:true}).count(),0);
 assert.equal(await page.locator('.survey-water-inline #water').count(),1);
 assert.equal(await page.locator('#step0').getByText('Output mode',{exact:true}).count(),0);
 assert.equal(await page.locator('#renderStyle').inputValue(),'interpolated');
 assert(await page.locator('#compact-seismic-viewer-v506').count()===1);
 assert(await page.locator('#neutral-seismic-viewer-v507').count()===1);
 assert.equal(await page.locator('#gain').count(),1);
 assert.equal(await page.locator('#advancedDisplay #displayStyle #gain').count(),1);
 assert.equal(await page.locator('#gain').getAttribute('type'),'range');
 assert.equal(await page.locator('#gain').inputValue(),'1.5');
 assert.equal(await page.locator('#palette').inputValue(),'Blue / red');
 assert.equal(await page.locator('#pre46Display').inputValue(),'color');
 for(const id of ['view','model']){const frame=page.locator('#'+id+' + svg.studio-native-axes');assert(await frame.locator('text').count()>5,'Native SVG axis labels: '+id);assert((await frame.locator('.studio-native-title').textContent()).trim().length>0,'Native plot heading: '+id);assert.equal(await frame.evaluate(el=>getComputedStyle(el).pointerEvents),'none');}
 assert.equal(await page.getByLabel('Theme',{exact:true}).count(),1);
 assert.equal(await page.locator('#bTheme option').count(),27);
 // Theme the frame and preserve the actual amplitude image inside it.
 const themeChecks=await page.evaluate(async()=>{
  const canvas=$('view'),selector=$('bTheme'),frames=[];
  let pixels;
  for(const option of selector.options){
   selector.value=option.value;selector.dispatchEvent(new Event('change'));
   await new Promise(requestAnimationFrame);
   draw();
   const ctx=canvas.getContext('2d'),tr=ctx.getTransform();
   const x=Math.ceil((STUDIO_PLOT_LEFT+2)*tr.a),y=Math.ceil((STUDIO_PLOT_TOP+2)*tr.d);
   const data=ctx.getImageData(x,y,Math.floor((viewInfo.W-4)*tr.a),Math.floor((viewInfo.H-4)*tr.d)).data;
   pixels??=data;
   const svg=canvas.nextElementSibling;
   const margins=[...svg.querySelectorAll('rect')].slice(0,4).map(r=>getComputedStyle(r).fill);
   frames.push({theme:option.value,background:margins[0],allSides:margins.every(color=>color===getComputedStyle(canvas).backgroundColor),
    same:data.length===pixels.length&&data.every((value,i)=>value===pixels[i])});
  }
  return frames;
 });
 assert.equal(themeChecks.length,27);
 for(const frame of themeChecks){
  assert(frame.same,'Amplitude raster changed in '+frame.theme);
  assert(frame.allSides,'Frame mismatch in '+frame.theme);
 }
 assert.notEqual(themeChecks.find(f=>f.theme==='light').background,themeChecks.find(f=>f.theme==='dark').background);
 assert.equal(await page.locator('#workspaceNavigation svg.workspace-icon').count(),5);
 assert.equal(await page.locator('.plot-actions button:not([aria-label])').count(),0);
 await page.evaluate(()=>studioShell.parameters(true));
 await page.locator('[aria-label="Increase display gain"]').click();
 assert.equal(await page.inputValue('#gain'),'1.6');
 await page.locator('[aria-label="Decrease display gain"]').click();
 assert.equal(await page.inputValue('#gain'),'1.5');
 // Presentation acceptance at requested viewport sizes, both themes and focus.
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:900});
  // Let ResizeObserver and the scheduled axes redraw finish before measuring.
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
  for(const theme of ['Light','Dark']){
   await page.dispatchEvent('#wsPreferences','click');await page.locator('#bTheme').selectOption(theme.toLowerCase());await page.keyboard.press('Escape');
   assert.equal(await page.locator('html').getAttribute('data-theme'),theme.toLowerCase());
   assert.equal(await page.locator('#bTheme').inputValue(),theme.toLowerCase());
   for(const id of ['view','model']){
    const label=page.locator('#'+id+' + svg .studio-native-y-label');
    // The axes are drawn again after the theme and the size have changed.
    await page.waitForFunction(id=>{const el=document.querySelector('#'+id+' + svg .studio-native-y-label');return el&&el.getBoundingClientRect().left>=el.ownerSVGElement.getBoundingClientRect().left+4},id,{timeout:5000}).catch(()=>assert.fail('Vertical plot label fits'));
   }
   assert(await page.evaluate(()=>{const r=document.querySelector('#run').getBoundingClientRect();return r.right<=innerWidth&&r.bottom<=innerHeight}));
   assert(await page.locator('#view').isVisible());
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth), 'Page overflow: '+width+' '+theme);
   const inspectorWasOpen=await page.locator("#workspace>aside").isVisible();
   await page.locator('#bFocus').dispatchEvent('click');
   assert.equal(await page.locator('html').getAttribute('data-focus'),'1');
   assert(!(await page.locator('#workspace>aside').isVisible()));
   assert(await page.locator('#view').isVisible());
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Focus overflow: '+width+' '+theme);
   await page.locator('#wsExit').click();
   assert.equal(await page.locator("#workspace>aside").isVisible(),inspectorWasOpen);
  }
 }
 await page.setViewportSize({width:1440,height:900});
 await page.reload();await page.evaluate(()=>{studioShell.parameters(true);document.querySelectorAll('.dk-row button')[1].click()});await idle();
 for(const [density,minHeight] of [['comfortable',34],['standard',17],['compact',17]]){
  await page.evaluate(value=>{const e=document.getElementById('wsDensity');e.value=value;e.dispatchEvent(new Event('change'))},density);
  assert(await page.locator('#lx').evaluate((el,h)=>el.offsetHeight>=h&&el.clientHeight>=parseFloat(getComputedStyle(el).fontSize),minHeight),density+' survey input');
 }
 assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
 // Search must accept typing and use the original workflow navigation.
 // Composition keys belong to the input method. Home/End edit the query
 // until focus moves into the result list.
 await page.keyboard.press('Control+k');
 const query=page.locator('#bSearchInput');
 const choices=page.locator('#bSearchResults button');
 assert(await page.getByRole('searchbox',{name:'Find a tool or workflow',exact:true}).isVisible());
 assert(await page.getByRole('button',{name:'Close command palette (Esc)',exact:true}).isVisible());
 await query.fill('rock physics');
 await query.dispatchEvent('keydown',{key:'Enter',isComposing:true,bubbles:true,cancelable:true});
 assert(await query.isVisible(),'Composition must not activate the first result');
 await query.fill('');
 assert(await choices.count()>1);
 await query.press('End');
 assert(await query.evaluate(el=>el===document.activeElement));
 await query.press('ArrowDown');
 assert(await choices.first().evaluate(el=>el===document.activeElement));
 await page.keyboard.press('End');
 assert(await choices.last().evaluate(el=>el===document.activeElement));
 await page.keyboard.press('Home');
 assert(await choices.first().evaluate(el=>el===document.activeElement));
 await page.keyboard.press('ArrowUp');
 assert(await query.evaluate(el=>el===document.activeElement));
 await page.keyboard.press('Escape');
 assert(!(await query.isVisible()));
 await page.locator('#bFind').click();
 await page.locator('#bSearchInput').fill('rock physics');
 assert(await page.locator('#bSearchResults button').count()>0);
 await page.locator('#bSearchInput').press('Enter');
 assert.equal(await page.locator('.step-button[data-step="7"]').getAttribute('aria-selected'),'true');
 assert(!(await page.locator('#bSearchPanel').isVisible()));
 await page.keyboard.press('Control+k');
 await page.locator('#bSearchInput').fill('zzzz-no-match');
 assert.equal(await page.locator('#bSearchResults button').count(),0);
 await page.locator('#bSearchInput').press('Escape');
 assert(!(await page.locator('#bSearchPanel').isVisible()));
 await page.locator('.step-button[data-step="0"]').dispatchEvent('click');

 await page.evaluate(()=>{const set=(k,v)=>document.getElementById(k).value=v;document.getElementById('liveUpdate').checked=false;set('dim','3D');set('lx',80);set('ly',100);set('dx',40);set('dy',50);set('domain','Time');set('ns',256);set('dt',4);set('cpuThreads','1');});
 await generate();
 const baseline=await page.evaluate(()=>({c:D.c,arr:Array.from(D.arr)}));
 assert.equal(baseline.arr.length,9*256);assert(baseline.arr.every(Number.isFinite));
 await page.evaluate(()=>{document.getElementById('cpuThreads').value='all'});await generate();
 assert.deepEqual(await page.evaluate(()=>Array.from(D.arr)),baseline.arr);
 // Deliver a worker failure immediately after cancellation, before the watchdog ticks.
 const workerFailure=cancel=>page.evaluate(async cancel=>{
   const original=D,NativeWorker=window.Worker,originalCount=cpuCount;
   let started=0,terminated=0,dispatched=0;
   try{
     cpuCount=()=>2;
     window.Worker=class {
       constructor(){started++;}
       postMessage(){
         if(++dispatched===1)queueMicrotask(()=>{
           if(cancel)document.getElementById('studioCancelModel').click();
           this.onerror({message:'late worker error'});
         });
       }
       terminate(){terminated++;}
     };
     await generate();
     return {started,terminated,state:studioPerf.modelTask.state,retained:D===original,
       workers:studioPerf.workers,bytes:studioPerf.workerBytes,building:studioPerf.building,
       status:document.getElementById('status').textContent};
   }finally{window.Worker=NativeWorker;cpuCount=originalCount;}
 },cancel);
 const cancelled=await workerFailure(true);
 assert.deepEqual(cancelled,{started:2,terminated:2,state:'Cancelled',retained:true,
   workers:0,bytes:0,building:null,status:'Generation cancelled; previous model retained.'});

 const failed=await workerFailure(false);
 assert.deepEqual(failed,{...cancelled,state:'Failed',status:'Error: late worker error'});
 // Actual cancellation handler and recovery. Start and cancel in the same event turn.
 await page.evaluate(()=>{document.getElementById('run').click();document.getElementById('studioCancelModel').click();});
 await page.waitForFunction(()=>!busy);
 assert.deepEqual(await page.evaluate(()=>Array.from(D.arr)),baseline.arr);
 await generate();
 // Save, malformed load, valid legacy-style reload.
 const saved=await page.evaluate(()=>JSON.stringify({...D.c,importGrid:undefined}));
 // Hold a file read open and attempt a second, valid load before it finishes.
 const overlap=await page.evaluate(async text=>{
   const original=D;
   const slow=new File([], 'interrupted.json');
   let finish;
   slow.text=()=>new Promise(resolve=>{finish=resolve;});
   const first=studioApplyProject(slow);
   const second=await studioApplyProject(text);
   const status=document.getElementById('status').textContent;
   while(!finish)await new Promise(resolve=>setTimeout(resolve,5));
   finish('{');
   return {second,status,first:await first,intact:D===original};
 },saved);
 assert.equal(overlap.second,false,JSON.stringify(overlap));
 assert.match(overlap.status,/project load is already in progress/i);
 assert.equal(overlap.first,false);
 assert.equal(overlap.intact,true);
 const load=async (text,ok)=>{
   await page.evaluate(()=>{window.__projectLoadResult=null;document.addEventListener('seismodel-project-load',e=>{window.__projectLoadResult=e.detail},{once:true});});
   await page.locator('#file').setInputFiles({name:'project.json',mimeType:'application/json',buffer:Buffer.from(text)});
   await page.waitForFunction(()=>window.__projectLoadResult!==null);
   const result=await page.evaluate(()=>({result:window.__projectLoadResult,status:document.getElementById('status').textContent}));
   assert.equal(result.result.ok,ok,JSON.stringify(result));
   console.log('Project load:',JSON.stringify(result));
 };
 await load('{"layers":[]}',false);
 assert.deepEqual(await page.evaluate(()=>Array.from(D.arr)),baseline.arr);
 await load(saved,true);
 assert(await page.evaluate(()=>liveDirty&&!D));
 await generate();
 assert.deepEqual(await page.evaluate(()=>Array.from(D.arr)),baseline.arr);
 const legacy=JSON.parse(saved);delete legacy.elasticMode;delete legacy.convertedInterfaces;await load(JSON.stringify(legacy),true);await generate();
 assert.deepEqual(await page.evaluate(()=>Array.from(D.arr)),baseline.arr);
 // Export actual application writer bytes, independently read by Python.
 await mkdir('test-output',{recursive:true});
 // Independent analytical references live in validate_exports.py.
 for(const dim of ['2D','3D']){
   const files=await page.evaluate(async dim=>{
     const nx=3,ny=dim==='2D'?1:2,nz=4;
     const importGrid=ny===1?null:{nx,ny,nz,dz:5,rho:2.25,
       values:Float32Array.from({length:nx*ny*nz},(_,i)=>1800+25*i)};
     const c={...D.c,dim,nx,ny,domain:'Time',maxDepth:15,dz:5,water:10,
       importGrid,regional:null,structure:'Dipping layers',relief:0,customFaults:[],geoMode:'seismic',geoHetero:0,layers:[[100,3000,2.5]]};
     const files={};
     for(const kind of ['velocity','shear','density','impedance']){
       const data=velocityData(c,kind);
       for(const [ext,parts] of [['npy',numpyParts(data)],['parquet',parquetParts(data,kind)]])
         files[kind+'.'+ext]=Array.from(new Uint8Array(await new Blob(parts).arrayBuffer()));
     }
     return files;
   },dim);
   for(const [name,bytes] of Object.entries(files))
     await writeFile('test-output/'+dim+'-'+name,Buffer.from(bytes));
 }
 const line=await page.evaluate(async()=>{
   const c={...D.c,dim:'2D',ny:1,nx:3,ns:5,domain:'Time',dt:2,seed:739,freq:27.5,az:31,dx:25,x0:-500000.123,y0:6123456.789,nout:1,il:10,xl:20,step:2};
   const arr=Float32Array.from({length:15},(_,i)=>(i-7)/4);
   const bytes=async parts=>Array.from(new Uint8Array(await new Blob(parts).arrayBuffer()));
   const sgy=await bytes([traceFile({c,arr,n:c.nx},false,'seismic',true)]);
   return {c,arr:Array.from(arr),sgy,npy:await bytes(numpyParts({c,arr})),parquet:await bytes(parquetParts({c,arr},'seismic'))};
 });
 for(const ext of ['npy','parquet','sgy'])await writeFile('test-output/line.'+ext,Buffer.from(line[ext]));
 await writeFile('test-output/line.json',JSON.stringify({c:line.c,arr:line.arr}));
 const fixtures=await page.evaluate(()=>{const bytes=parts=>new Blob(parts).arrayBuffer().then(b=>Array.from(new Uint8Array(b)));return Promise.all([bytes(numpyParts(D)),bytes(parquetParts(D,'seismic')),bytes([traceFile(D,false,'seismic',true)])]);});
 for(const [i,name] of ['model.npy','model.parquet','model.sgy'].entries())await writeFile('test-output/'+name,Buffer.from(fixtures[i]));
 await writeFile('test-output/expected.json',JSON.stringify(await page.evaluate(()=>({c:D.c,arr:Array.from(D.arr)}))));
 const benchmark=await page.evaluate(async()=>{const c=D.c,n=Math.min(D.n,32),t=performance.now();traceBlock(c,0,n);const cpuMs=performance.now()-t;const start=performance.now();const gpu=await studioGPUConvolve(new Float32Array([1,2,3]),new Float32Array([2,-1]));return {traces:n,cpuMs,gpuMs:performance.now()-start,backend:gpu.backend,result:Array.from(gpu.data)};});
 assert(benchmark.result.every((v,i)=>Math.abs(v-[2,3,4,-3][i])<1e-5));
 await writeFile('test-output/benchmark.json',JSON.stringify(benchmark,null,2));console.log(benchmark);
 // Depth-domain and multi-row-group fixture; bounded moderate-size stress case.
 await page.evaluate(()=>{const set=(k,v)=>document.getElementById(k).value=v;set('dim','3D');set('lx',760);set('ly',950);set('dx',40);set('dy',50);set('domain','Depth');set('dz',5);set('cpuThreads','all');});
 await generate();
 const depth=JSON.parse(await page.evaluate(()=>JSON.stringify({c:D.c,arr:Array.from(D.arr)})));
 assert.equal(depth.c.domain,'Depth');assert.equal(depth.c.nx*depth.c.ny,400);assert(depth.arr.length>65536);assert(depth.arr.every(Number.isFinite));
 // Pass large fixtures through Playwright in chunks rather than serializing each byte as an object.
 const depthFiles=await page.evaluate(()=>{
  const bytes=async parts=>{
   const data=new Uint8Array(await new Blob(parts).arrayBuffer());
   let binary='';
   for(let i=0;i<data.length;i+=16384)binary+=String.fromCharCode(...data.subarray(i,i+16384));
   return btoa(binary);
  };
  return Promise.all([bytes(numpyParts(D)),bytes(parquetParts(D,'seismic')),bytes([traceFile(D,false,'seismic',true)])]);});
 for(const [i,name] of ['depth.npy','depth.parquet','depth.sgy'].entries())await writeFile('test-output/'+name,Buffer.from(depthFiles[i],'base64'));
 await writeFile('test-output/depth-expected.json',JSON.stringify(depth));
 const budgetChecks=await page.evaluate(()=>{const gib=1073741824;return {reject:!studioVolumeBudget({nx:1000,ny:1000,nout:1,domain:'Time',ns:2000},2*gib,0,true).allowed,accept:studioVolumeBudget(D.c,2*gib,0,true).allowed};});
 assert.deepEqual(budgetChecks,{reject:true,accept:true});
 console.log('Depth and bounded stress fixture:',depth.arr.length,'samples');
 // New isolated prestack panel and fluid substitution integration.
 await page.locator('#workspaceTab').selectOption('13',{force:true});
 assert(await page.locator('#step13').isVisible());
 await page.evaluate(()=>{document.getElementById('water').value='300';document.getElementById('geoMode').value='body';document.getElementById('pre46Model').value='reference';});
 await page.locator('#pre46Run').click();
 await page.waitForFunction(()=>!document.getElementById('pre46Run').disabled,{},{timeout:120000});
 assert.match(await page.locator('#pre46Status').textContent(),/^PP angle gather/);
 assert(await page.locator('#pre46Results').isVisible());
 assert.equal(await page.locator('[data-result="pre46Results"]').getAttribute('aria-selected'),'true');
 assert(await page.evaluate(()=>{const c=document.getElementById('pre46Canvas'),a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;return a.some((v,i)=>i%4!==3&&v<240)}));
 assert(await page.locator('#pre46Canvas + svg.studio-native-axes text').count()>5,'Prestack native SVG axes');
 // Display-only transformations, trace selection and view reset.
 const signature=()=>page.evaluate(()=>{const c=document.getElementById('pre46Canvas');return Array.from(c.getContext('2d').getImageData(100,60,300,300).data).reduce((a,v,i)=>(a+v*(i%997+1))%2147483647,0);});
 const initialPlot=await signature();
 await page.locator('#pre46ToolbarTraces').fill('221');
 await page.locator('#pre46ApplySampling').click();
 await page.waitForFunction(()=>!document.getElementById('pre46Run').disabled,{},{timeout:120000});
 assert.match(await page.locator('#pre46ResultSummary').textContent(),/221 traces per gather/);
 assert.equal(await page.locator('#pre46CountRange').inputValue(),'221');
 assert.equal(await page.locator('#pre46Pick').getAttribute('max'),'220');
 await page.locator('#pre46ToolbarTraces').fill('31');
 await page.locator('#pre46GatherCount').fill('3');
 await page.locator('#pre46ApplySampling').click();
 await page.waitForFunction(()=>!document.getElementById('pre46Run').disabled,{},{timeout:120000});
 assert.match(await page.locator('#pre46ResultSummary').textContent(),/31 traces per gather \/ 3 gathers \/ 93 total traces/);
 assert.equal(await page.locator('#pre46GatherSelect option').count(),3);
 await page.locator('#pre46GatherSelect').selectOption('2');
 assert.match(await page.locator('#pre46ResultSummary').textContent(),/viewing 3 \/ 3/);
 await page.locator('#pre46ToolbarTraces').fill('21');
 await page.locator('#pre46GatherCount').fill('1');
 await page.locator('#pre46ApplySampling').click();
 await page.waitForFunction(()=>!document.getElementById('pre46Run').disabled,{},{timeout:120000});
 assert.match(await page.locator('#pre46ResultSummary').textContent(),/21 traces per gather \/ 1 gathers/);
 await page.locator('#pre46Display').selectOption('gray');assert.notEqual(await signature(),initialPlot);
 await page.locator('#pre46Display').selectOption('wiggle');assert(await page.locator('#pre46Results').isVisible());
 await page.locator('#pre46Display').selectOption('wiggleNeg');
 await page.evaluate(()=>{const e=document.getElementById('pre46Pick');e.value=5;e.dispatchEvent(new Event('input'));});
 assert.match(await page.locator('#pre46Selected').textContent(),/Trace 6/);
 assert(await page.locator('#pre46EventRows tr').count()>0);
 assert(!(await page.locator('#pre46EventRows').isVisible()));
 await page.locator('#pre46EventDetails summary').click();
 assert(await page.locator('#pre46EventRows').isVisible());
 await page.locator('#pre46EventDetails summary').click();
 assert(!(await page.locator('#pre46EventRows').isVisible()));
 await page.evaluate(()=>{const e=document.getElementById('pre46ZoomT');e.value=2;e.dispatchEvent(new Event('input'));});
 assert.match(await page.locator('#pre46DisplayInfo').textContent(),/time 2.00/);
 await page.locator('#pre46ResetView').click();assert.equal(await page.locator('#pre46ZoomT').inputValue(),'1');
 await page.evaluate(()=>document.getElementById('pre46Model').value='current');
 await page.locator('#pre46Run').click();
 await page.waitForFunction(()=>!document.getElementById('pre46Run').disabled,{},{timeout:120000});
 // Water and bodies are modelled. A position outside the survey still stops with a reason.
 assert.match(await page.locator('#pre46Status').textContent(),/^PP angle gather/);
 const column=await page.evaluate(()=>{const e=document.getElementById('pre46X'),v=e.value;e.value='999999';document.getElementById('pre46Run').click();return v;});
 await page.waitForFunction(()=>!document.getElementById('pre46Run').disabled,{},{timeout:120000});
 assert.match(await page.locator('#pre46Status').textContent(),/^Error: Column index out of range/);
 await page.evaluate(v=>{document.getElementById('pre46X').value=v;},column);
 assert(await page.locator('#pre46Status').isVisible());
 assert(!(await page.locator('#pre46Results').isVisible()));
 await page.evaluate(()=>{document.getElementById('water').value='0';document.getElementById('geoMode').value='seismic';document.getElementById('lx').value='80';document.getElementById('ly').value='100';});
 await generate();
 await page.evaluate(()=>document.getElementById('pre46Run').click());
 await page.waitForFunction(()=>!document.getElementById('pre46Run').disabled,{},{timeout:120000});
 assert.match(await page.locator('#pre46Status').textContent(),/^PP angle gather/);
 await page.evaluate(()=>document.getElementById('pre46Fit').click());
 assert.match(await page.locator('#pre46Status').textContent(),/^PP AVA fit/);
 await page.evaluate(()=>{document.getElementById('pre46Mode').value='PS';document.getElementById('pre46Axis').value='offset';document.getElementById('pre46Max').value='400';document.getElementById('pre46Run').click();});
 await page.waitForFunction(()=>!document.getElementById('pre46Run').disabled,{},{timeout:120000});
 assert.match(await page.locator('#pre46Status').textContent(),/^PS offset gather/);
 await page.evaluate(()=>document.getElementById('pre46FluidRun').click());
 assert.match(await page.locator('#pre46FluidStatus').textContent(),/^Vp /);
 await page.locator('#workspaceTab').selectOption('14',{force:true});
 // Exercise the actual new reference laboratory controls and canvas.
 await page.locator('#v50Lab>summary').click();
 for(const [button,pattern] of [['#v50Run',/^RTM correlation image/],['#v50Volume',/^3D final pressure slice/]]){
  await page.locator(button).click();
  await page.waitForFunction(()=>/^(RTM correlation image|3D final pressure slice|Error:)/.test(document.getElementById('v50Status').textContent)&&!document.getElementById('v50Run').disabled);
  assert.match(await page.locator('#v50Status').textContent(),pattern);
  assert(await page.evaluate(()=>{const c=document.getElementById('v50Canvas'),a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let lo=255,hi=0;for(let i=0;i<a.length;i+=4){lo=Math.min(lo,a[i]);hi=Math.max(hi,a[i]);}return hi>lo;}));
 }
 await page.locator('#v50ProjectLayers').check();
 await page.locator('#v50Volume').click();
 await page.waitForFunction(()=>/^(3D final pressure slice|Error:)/.test(document.getElementById('v50Status').textContent)&&!document.getElementById('v50Run').disabled);
 assert.match(await page.locator('#v50Status').textContent(),/Current project layers sampled to 200 m depth/);
 assert(await page.evaluate(()=>{const c=document.getElementById('v50Canvas'),a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let lo=255,hi=0;for(let i=0;i<a.length;i+=4){lo=Math.min(lo,a[i]);hi=Math.max(hi,a[i]);}return hi>lo;}));
 await page.locator('#v50ProjectLayers').uncheck();
 const volume={schema:'seismodel-volume/1',nx:11,ny:8,nz:11,dx:20,dy:20,dz:20,vp:Array.from({length:968},(_,i)=>1500+20*Math.floor(i/88)+10*(i%11))};
 const upload=async data=>page.locator('#v50ImportVolume').setInputFiles({name:'velocity.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 await upload(volume);
 await page.locator('#v50Volume').click();
 await page.waitForFunction(()=>/Imported 3D P-wave velocity volume|^Error:/.test(document.getElementById('v50Status').textContent)&&!document.getElementById('v50Run').disabled);
 assert.match(await page.locator('#v50Status').textContent(),/Imported 3D P-wave velocity volume/);
 assert(await page.evaluate(()=>{const c=document.getElementById('v50Canvas'),a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let lo=255,hi=0;for(let i=0;i<a.length;i+=4){lo=Math.min(lo,a[i]);hi=Math.max(hi,a[i]);}return hi>lo;}));
 await upload({...volume,dx:5});
 await page.locator('#v50Volume').click();
 await page.waitForFunction(()=>document.getElementById('v50Status').textContent.startsWith('Error:')&&!document.getElementById('v50Run').disabled);
 assert.match(await page.locator('#v50Status').textContent(),/does not cover target grid/);
 await page.locator('#v50ImportVolume').setInputFiles([]);
 await page.locator('#v50Volume').click();
 await page.waitForFunction(()=>/Synthetic layers|^Error:/.test(document.getElementById('v50Status').textContent)&&!document.getElementById('v50Run').disabled);
 assert.match(await page.locator('#v50Status').textContent(),/Synthetic layers/);
 console.log('Imported volume browser simulation, coverage rejection and recovery passed');

 await page.locator('#v50Velocity').fill('0');await page.locator('#v50Run').click();
 await page.waitForFunction(()=>document.getElementById('v50Status').textContent.startsWith('Error:'));
 assert.match(await page.locator('#v50Status').textContent(),/outside supported ranges/);
 await page.locator('#v50Velocity').fill('1800');await page.locator('#v50Lab>summary').click();
 console.log('Seismic reference laboratory browser controls, output and input validation passed');

 await page.evaluate(()=>{document.getElementById('sg47_nx').value=51;document.getElementById('sg47_nz').value=101;});
 await page.locator('#sg47Run').click();assert.match(await page.locator('#sg47Status').textContent(),/^Complete/);assert(await page.locator('#sg47Results').isVisible());
 const readout=await page.locator('#sg47Readout').textContent();await page.locator('#sg47Geo').click({position:{x:100,y:80}});assert.notEqual(await page.locator('#sg47Readout').textContent(),readout);
 await page.locator('#workspaceTab').selectOption('15',{force:true});
 await page.evaluate(()=>{document.getElementById('dem48_cols').value=8;document.getElementById('dem48_rows').value=6;document.getElementById('dem48_steps').value=20;document.getElementById('sg47_nx').value=31;document.getElementById('sg47_nz').value=31;});
 await page.locator('#dem48Run').click();await page.waitForFunction(()=>document.getElementById('dem48Status').textContent.startsWith('Complete'));
 assert(await page.locator('#dem48Results').isVisible());assert.match(await page.locator('#dem48Readout').textContent(),/48 particles/);
 // Checkpoint controls must not claim a CPU snapshot is a GPU restart file.
 await page.locator('details').filter({has:page.locator('#dem84Save')}).locator('summary').click();
 assert(await page.locator('#dem84Save').isDisabled());
 assert(await page.locator('#dem84Load').isVisible());
 await page.locator('#dem84Load').setInputFiles({name:'bad-checkpoint.json',mimeType:'application/json',buffer:Buffer.from('{}')});
 await page.locator('#dem48Run').click();
 await page.waitForFunction(()=>document.getElementById('dem48Status').textContent.startsWith('Error:'));
 assert.match(await page.locator('#dem48Status').textContent(),/Select WebGPU to resume checkpoint/);
 await page.locator('#dem84Load').setInputFiles([]);
 await page.locator('#dem48Run').click();
 await page.waitForFunction(()=>document.getElementById('dem48Status').textContent.startsWith('Complete'));
 assert(await page.locator('#dem84Save').isDisabled());
 console.log('Checkpoint controls reject CPU resume and recover on a fresh run');
 await page.locator('#dem48Transfer').click();await page.waitForFunction(()=>/^(Particle raster transferred|Error:)/.test(document.getElementById('dem48Status').textContent));assert.equal(await page.locator('#dem48Status').textContent(),'Particle raster transferred');assert(await page.locator('#sg47Results').isVisible());assert.match(await page.locator('#sg47Status').textContent(),/^Complete/);assert.equal(await page.locator('[data-result="sg47Results"]').getAttribute('aria-selected'),'true');
 await page.locator('#workspaceTab').selectOption('16',{force:true});assert(await page.locator('#step16').isVisible());await page.locator('#cp81Cap').fill('1');assert.equal(await page.evaluate(()=>cpuCount()),1);await page.locator('#cp81Mode').selectOption('cpu');await page.locator('#cp81Bench').click();await page.waitForFunction(()=>document.getElementById('cp81Result').textContent.startsWith('CPU stencil'));assert.match(await page.locator('#cp81Estimate').textContent(),/65,536 cells/);assert.deepEqual(errors,[]);
 // A real application path exercises the bundled DTM, horizon units and seismic engine.
 await page.goto('http://127.0.0.1:'+server.address().port);await page.evaluate(()=>window.studioShell?.parameters(true));
 await idle();
 // Exact horizons and coordinates: no geological column and the short line of each region.
 await page.evaluate(()=>{regionalPreferences.layers=false;regionalPreferences.line=0});
 const createRegional=async(beforeGenerate)=>{
  await page.locator('[data-regional-step="4"]').click();
  if(beforeGenerate)await beforeGenerate();
  await page.locator('#regionalCreate').click();
  await idle();
 };
 await page.locator('#chooseRegional').dispatchEvent('click');
 await idle();
 assert(await page.locator('#liveUpdate').isVisible());
 assert(await page.locator('#liveUpdate').isChecked());
 assert(!(await page.locator('[data-regional-step="4"]').isDisabled()));
 assert(await page.locator('#step1').isHidden());
 assert(await page.evaluate(()=>{
  const c=D.c;
  return c.regional.regionId==='santos'&&c.dim==='2D'&&c.dx===100&&c.domain==='Time'&&
    c.wave==='Ricker'&&c.freq===30&&c.regional.horizons[0].name===regionalPublishedName;
 }));
 await page.locator('[data-regional-step="4"]').click();
 await page.locator('#freq').fill('34');
 await page.locator('#freq').press('Tab');
 await page.waitForFunction(()=>!liveDirty&&D?.c.freq===34);
 await page.locator('#liveUpdate').uncheck();
 await page.locator('[data-regional-step="0"]').click();
 await page.locator('#regionalRegion').selectOption('dutch-north-sea');
 await page.waitForFunction(()=>!regionalSurveyPending&&regionalState.survey?.regionId===regionalDefaultId);
 await page.locator('[data-regional-step="2"]').click();
 const dutchDefault=page.locator('#regionalHorizonList details').filter({hasText:'Base of sediment'});
 if(await dutchDefault.count()){
  await dutchDefault.locator('summary').click();
  await dutchDefault.getByRole('button',{name:'Exclude'}).click();
 }
 const horizon={name:'Synthetic regression horizon',crs:'EPSG:4326',reference:'below-seabed',unit:'ft',
  source:{kind:'synthetic',provider:'Regression fixture',reference:'Synthetic grid',license:'CC0',processing:'Assigned constant depths'},
  grid:{x0:3.98,y0:52.99,dx:.14,dy:.12,nx:2,ny:2,values:[1000,1000,1000,1000]},below:[3000,1500,2.3]};
 await page.locator('#regionalImport').setInputFiles({name:'horizon.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(horizon))});
 await page.waitForFunction(()=>regionalState.horizons.some(h=>h.name==='Synthetic regression horizon'));
 await page.evaluate(()=>{document.getElementById('domain').value='Time';document.getElementById('ns').value=8;});
 await createRegional(async()=>{
  await page.locator('#regionalCheck').click();
  await page.waitForFunction(()=>document.getElementById('regionalSyntheticQc').textContent.includes('after automatic extension'));
  assert.deepEqual(await page.locator('#regionalQcIntervals td').allTextContents(),['304.8','304.8','304.8','0.266']);
  assert(await page.evaluate(()=>liveDirty&&Number(document.getElementById('ns').value)===8));
 });
 assert.match(await page.locator('#regionalSyntheticQc').textContent(),/bins checked.*Latest primary/);
 assert(await page.locator('#regionalViewResult').isVisible());
 await page.locator('#regionalViewResult').click();
 assert(await page.evaluate(()=>document.activeElement===document.getElementById('view')));
 assert(await page.evaluate(()=>{
  const {c}=D;
  return c.ns>8 && Number(document.getElementById('ns').value)===c.ns &&
    (c.ns-1)*c.dt/1000>=c.regional.qc.maxPrimaryTwt+waveHalf(c);
 }));
 const regional=await page.evaluate(()=>{
  const c=D.c,col=earthColumn(c,0,0);
  return {water:col.water,thickness:col.bounds[0]-col.water,time:eventList(c,0,0)[0][0],
   vp:earthMaterial(c,col,col.bounds[0]+1)[0],manifest:regionalManifest(c)};
 });
 assert(await page.evaluate(()=>{
   const c={...D.c,geoMode:'custom',customBodies:[{x:0,y:0,z:150,rx:500,ry:500,rz:20,shape:'box',vp:1300,rho:1.4}]};
   const col=earthColumn(c,0,0);
   return $('regionalGeology').contains($('geoMode'))&&col.bodies.length===1&&earthMaterial(c,col,150)[0]===1300&&eventList(c,0,0).length===col.bounds.length+2;
 }));
 assert(regional.water>20 && regional.water<35);
 assert(Math.abs(regional.thickness-304.8)<.001);
 assert(Math.abs(regional.time-2*regional.water/1500-2*304.8/2000)<1e-6);
 assert.equal(regional.vp,3000);
 assert.equal(regional.manifest.survey.crs,'EPSG:32631');
 assert.equal(regional.manifest.bathymetry.license,'CC BY 4.0');
 assert.equal(regional.manifest.horizons[0].source.kind,'synthetic');
 assert.deepEqual(errors,[]);
 const availability = await page.evaluate(async()=>{
  const failed=[];
  for(const [id,r] of Object.entries(regionalRegions)){
   const selection=regionalSelection(r.survey,id),grid=await regionalLoadBathymetry(id);
   const [w,s,e,n]=selection.bounds;
   if(![[w,s],[w,n],[e,s],[e,n],[(w+e)/2,(s+n)/2]].every(([x,y])=>regionalSample(grid,x,y,true)<0))failed.push(id);
  }
  return {count:Object.keys(regionalRegions).length,failed,cacheSize:regionalBathymetryCache.size};
 });
 assert.equal(availability.count,98);
 assert.deepEqual(availability.failed,[]);
 assert(availability.cacheSize<=2);
 await page.locator('[data-regional-step="0"]').click();
 await page.locator('#regionalRegion').selectOption('taranaki');
 await page.waitForFunction(()=>!regionalSurveyPending&&regionalState.survey?.regionId==='taranaki');
 assert.match(await page.locator('#regionalSurveySummary').textContent(),/Taranaki Basin/);
 assert.match(await page.locator('#regionalSurveyStatus').textContent(),/Active \/ Taranaki Basin/);
 await createRegional();
 await page.waitForFunction(()=>!liveDirty&&D?.c.regional?.regionId==='taranaki');
 const newRegion=await page.evaluate(()=>{
  const c=D.c,col=earthColumn(c,0,0),manifest=regionalManifest(c);
  const saved=regionalReadProject(regionalProjectRecord());
  return {water:col.water,source:manifest.bathymetry.title,datum:manifest.outputs.depthDatum,crs:manifest.survey.crs,
   scoped:c.regional.horizons.length,restored:saved.survey.regionId,storedHorizons:saved.horizons.length};
 });
 assert(newRegion.water>0);
 assert.equal(newRegion.crs,'EPSG:32759');
 assert.equal(newRegion.datum,'EGM2008');
 assert.match(newRegion.source,/NOAA ETOPO/);
 assert.equal(newRegion.scoped,1);
 assert.equal(newRegion.restored,'taranaki');
 assert(newRegion.storedHorizons>=3);
 assert.deepEqual(errors,[]);
 await page.locator('[data-regional-step="2"]').click();
 const published=await page.evaluate(()=>{
  const c=D.c,col=earthColumn(c,0,0),manifest=regionalManifest(c);
  const reload=regionalReadProject(regionalProjectRecord());
  return {catalogueSize:Object.keys(globSedRegions).length,depth:col.bounds[0]-col.water,
   source:manifest.horizons[0].source,saved:reload.horizons.find(h=>h.regionId==='taranaki')?.name};
 });
 assert.equal(published.catalogueSize,97);
 assert(published.depth>0);
 assert.equal(published.source.kind,'estimated');
 assert.match(published.source.reference,/10\.25921\/xs0z-z845/);
 assert.equal(published.saved,'Base of sediment · GlobSed');
 assert(await page.locator('#regionalAddPublished').isDisabled());
 await page.locator('#chooseInspired').dispatchEvent('click');
 await idle();
 assert(await page.evaluate(()=>!D.c.regional&&val('lx')==='9600'));
 await page.locator('[data-step="1"]').dispatchEvent('click');
 assert(await page.locator('#step1').isVisible());
 await page.locator('#chooseRegional').dispatchEvent('click');
 assert.equal(await page.locator('#chooseRegional').getAttribute('aria-pressed'),'true');
 assert.equal(await page.evaluate(()=>regionalState.survey.regionId),'taranaki');
 assert.deepEqual(errors,[]);
 await page.locator('[data-regional-step="1"]').click();
 await page.locator('#regionalSeabedMode').selectOption('constant');
 await page.locator('#regionalSeabedDepth').fill('80');
 await page.locator('#regionalSeabedDepth').press('Tab');
 await page.waitForFunction(()=>!regionalSurveyPending&&regionalState.seabed.depth===80);
 await createRegional();
 const assigned=await page.evaluate(()=>{
  const c=D.c,source=regionalManifest(c).bathymetry;
  return {water:earthColumn(c,0,0).water,kind:source.kind,mask:source.coverageMask.title};
 });
 assert.equal(assigned.water,80);
 assert.equal(assigned.kind,'Modeled');
 assert.match(assigned.mask,/NOAA ETOPO/);
 await page.locator('#regionalOutput > summary').click();
 const [project]=await Promise.all([page.waitForEvent('download'),page.locator('#save').click()]);
 const backup=JSON.parse(await readFile(await project.path(),"utf8"));
 assert.equal(backup.objectCounts.layers,backup.layers.length);
 assert.equal(backup.applicationVersion,await page.locator("meta[name=version]").getAttribute("content"));
 await page.locator('#file').setInputFiles(await project.path());
 await page.waitForFunction(()=>!D&&regionalState.seabed.depth===80);
 await page.locator('[data-regional-step="4"]').click();
 await page.locator('#regionalCreate').click();
 await idle();
 assert(await page.evaluate(()=>earthColumn(D.c,0,0).water===80));
 await page.locator('#liveUpdate').check();
 await page.locator('#file').setInputFiles(await project.path());
 await page.waitForFunction(()=>!liveDirty&&D?.c.regional?.seabed.depth===80);
 assert(await page.locator('#liveUpdate').isChecked());
 assert.deepEqual(errors,[]);
 console.log('Dedicated regional workflow and inspired model switching passed');
 await page.reload();await page.evaluate(()=>studioShell.parameters(true));
 await idle();
 // A cosine with eight samples per cycle crosses the phase wrap repeatedly.
 await mkdir('test-output',{recursive:true});
 for(const [kind,domain] of [['phase','Time'],['frequency','Time'],['frequency','Depth']]){
   await page.evaluate(async({kind,domain})=>{
     const c={...D.c,dim:'2D',nx:2,ny:1,nout:1,ns:256,domain,dt:2,dz:2};
     D={...D,c,n:2,arr:Float32Array.from({length:512},(_,j)=>Math.cos(j*Math.PI/4+.3))};
     $('rdAttr').value=kind;
     await $('rdCompute').onclick();
   },{kind,domain});
   const pending=page.waitForEvent('download');
   await page.evaluate(()=>$('rdAttrParquet').click());
   await (await pending).saveAs('test-output/'+kind+'-'+domain+'.parquet');
   const segyPending=page.waitForEvent('download');
   await page.evaluate(async()=>{
     window.showSaveFilePicker=undefined;
     await $('rdAttrSegy').onclick();
   });
   await (await segyPending).saveAs('test-output/'+kind+'-'+domain+'.sgy');
 }
 assert.deepEqual(errors,[]);
 console.log('Browser regression passed');
}catch(err){await mkdir('test-output',{recursive:true});const diagnostics=await page.evaluate(()=>({status:document.getElementById('status')?.textContent,demStatus:document.getElementById('dem48Status')?.textContent,structuralStatus:document.getElementById('sg47Status')?.textContent,liveDirty:typeof liveDirty==='undefined'?null:liveDirty,busy:typeof busy==='undefined'?null:busy,projectLoad:window.__projectLoadResult})).catch(e=>({error:e.message}));await writeFile('test-output/browser-failure.json',JSON.stringify({error:err.stack,diagnostics,pageErrors:errors},null,2));console.error(diagnostics,errors);await page.screenshot({path:'test-output/browser-failure.png',fullPage:true}).catch(()=>{});throw err;}finally{await browser.close();await new Promise(r=>server.close(r));}
// Exercise a fresh workspace independently of the export fixtures above.
await import('./workspace.mjs');

await import('./advanced-effects.mjs');
await import('./effects-workflow.mjs');

await import('./geology.mjs');
await import('./effect-tuning.mjs');

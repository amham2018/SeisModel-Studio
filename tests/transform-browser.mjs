// Transform lab, processing workflows, disk workflow, and migration of the app's own unmigrated section.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFile,mkdir} from 'node:fs/promises';
const only=process.argv[2],html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch(),shots=process.env.OUT;if(shots)await mkdir(shots,{recursive:true});
const open=async()=>{
 const page=await(await browser.newContext({viewport:{width:1500,height:900},acceptDownloads:true})).newPage(),errors=[];page.setDefaultTimeout(60000);page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await page.goto('http://localhost/');await page.evaluate(()=>window.studioShell?.parameters(true));await page.waitForFunction(()=>D&&!busy&&!liveDirty);
 await page.evaluate(()=>{$('liveUpdate').click();window.put=o=>{for(const [k,v] of Object.entries(o)){$(k).value=v;setupChanged($(k));}};window.idle=async()=>{await new Promise(r=>setTimeout(r,30));while(busy||labJobActive)await new Promise(r=>setTimeout(r,20));};
  window.go=async o=>{put(o);await generate();await idle();if(/^Error/.test($('status').textContent))throw Error($('status').textContent);return D.arr.slice();};window.result=()=>studioLabSources.runs().find(r=>r.id==='processed')?.data.arr;
  window.apply=async(op,p={})=>{$('labOp').value=op;setupChanged($('labOp'));fxEditor.write(p);$('labProcess').click();await idle();const text=$('labResultText').textContent;if(/^Error/.test(text))throw Error(text);return result();};
  window.flow=async steps=>{studioLabSources.restoreRecipe({startFromOriginal:true,domain:D.c.domain,dt:D.c.domain==='Depth'?D.c.dz:D.c.dt/1000,steps});$('procExecute').click();await idle();const text=$('labResultText').textContent;if(/^Error/.test(text))throw Error(text);return result();};
  window.miss=(a,b)=>{let e=0,q=0;a.forEach((v,i)=>{e+=(v-b[i])**2;q+=b[i]**2;});return Math.sqrt(e/q);};});
 return {page,errors};
};
const parts={
 async lab(){
  const {page,errors}=await open();await page.evaluate(()=>go({noise:12}));await page.evaluate(()=>studioShell.step(6));await page.locator('#openTransformLab').click();
  const ready=()=>page.waitForFunction(()=>$('tlStatus').textContent!=='Calculating…'&&(!$('tlRun').disabled||$('tlStatus').textContent));await ready();
  for(const op of await page.evaluate(()=>Object.keys(panelFx.ops))){await page.locator('#tlOp').selectOption(op);await ready();const text=await page.locator('#tlStatus').textContent();assert.match(text,['tpSrme','tpStolt','tpPhase'].includes(op)?/time section/:op==='tpKxky'?/3D survey/:/^$/,op+': '+text);}
  await page.locator('#tlOp').selectOption('tpCurvelet');await ready();if(shots)await page.screenshot({path:shots+'/tlSection.png'});
  await page.locator('#tlOp').selectOption('tpTaup');await ready();
  for(const v of ['fk','fx','taup','curvelet']){await page.locator('#tlView').selectOption(v);await page.waitForTimeout(150);assert(await page.evaluate(()=>{const c=$('tlInput'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,s=new Set();for(let i=0;i<d.length;i+=404)s.add(d[i]*65536+d[i+1]*256+d[i+2]);return s.size;})>20,v);if(shots)await page.screenshot({path:shots+'/tl-'+v+'.png'});}
  await page.locator('#lab_dipHigh').fill('-900');await page.waitForFunction(()=>/exceed/.test($('tlStatus').textContent));assert(await page.locator('#tlRun').isDisabled());await page.locator('#tlDefaults').click();await page.waitForFunction(()=>!$('tlRun').disabled);
  // The queued settings survive a project round trip, and the volume result equals the previewed line.
  await page.locator('#lab_wx').fill('28');await page.waitForTimeout(400);await ready();await page.locator('#tlAppend').click();const recipe=await page.evaluate(()=>studioLabSources.recipe());assert.equal(recipe.steps[0].op,'tpTaup');assert.equal(recipe.steps[0].params.wx,28);
  assert(await page.evaluate(async()=>{const t=studioProjects.capture();$('procClear').click();const ok=await studioApplyProject(t);await idle();return ok&&studioLabSources.recipe().steps[0].params.wx===28;}));
  assert(await page.evaluate(async()=>{if(liveDirty||!D)await generate();await idle();const p={...panelFx.defaults('tpFx',D.c)},a=await apply('tpFx',p),pass=panelFx.passes('tpFx',p,D.c)[0],b=panelFx.run('tpFx',panelFx.take(D.arr,D.c,pass,0),p,panelFx.meta(D.c,pass));return a.every((v,i)=>v===b[i]);}),'Worker and page agree');
  assert.deepEqual(errors,[]);
 },
 async workflow(){
  const {page,errors}=await open();await page.evaluate(()=>go({noise:10,dim:'3D',lx:1200,ly:1000,dx:40,dy:40,domain:'Time',ns:300,dt:4}));
  // In-place stages give the same volume as separate runs, in every direction, and never touch the original.
  const r=await page.evaluate(async()=>{const keep=D.arr.slice(),c=D.c,steps=[['tpFx',{along:2,wx:16}],['tpKxky',{}],['tpCadzow',{along:1,wx:16}],['fxHumReject',null],['median',null],['tpStructure',{}],['tpRank3',{wx:8}],['tpSmooth3',{}]].map(([op,p])=>({op,params:{...(stageFx(op)?.defaults(op,c)||{labLo:5,labHi:60,labWindow:5,labLag:4,labPhase:0,labSlope:3,labStrength:3,labRadius:1,labShift:1}),...p}}));
   const all=(await flow(steps)).slice();$('labReset').click();await idle();$('procOriginal').checked=false;let one;for(const s of steps){studioLabSources.restoreRecipe({startFromOriginal:false,domain:c.domain,dt:c.dt/1000,steps:[s]});$('procExecute').click();await idle();one=result();}return [miss(all,one),miss(D.arr,keep),miss(all,keep)];});
  assert(r[0]===0&&r[1]===0&&r[2]>.02,String(r));
  // Every ready-made transform workflow runs on a 3D time volume.
  for(let i=24;i<await page.locator('#procPreset option').count();i++){const [name,text,ok]=await page.evaluate(async i=>{$('procOriginal').checked=true;$('procPreset').value=i;$('procLoad').click();await idle();$('procExecute').click();await idle();return [$('procPreset').selectedOptions[0].text,$('labResultText').textContent,result().every(Number.isFinite)];},i);assert(ok&&/^NRMS/.test(text),name+': '+text);}
  // The preview of a 3D operator equals the same inline of the volume result.
  assert(await page.evaluate(async()=>{$('labReset').click();await idle();const c=D.c,op='tpDiffuse',p=panelFx.defaults(op,c),pass=panelFx.passes(op,p,c)[0],a=await apply(op,p),n=c.nx*c.ns,b=panelFx.run(op,panelFx.take(D.arr,c,pass,0),p,panelFx.meta(c,pass));return a.subarray(0,n).every((v,i)=>v===b[i]);}),'Block preview');
  // Cancel keeps the last finished result.
  assert(await page.evaluate(async()=>{const before=result();$('labOp').value='tpCurvelet';setupChanged($('labOp'));fxEditor.write({along:2});$('labProcess').click();await new Promise(r=>setTimeout(r,60));$('fxCancel').click();await idle();return /cancelled/i.test($('labResultText').textContent)&&result()===before;}),'Cancel');
  if(shots){await page.evaluate(()=>studioShell.step(6));await page.screenshot({path:shots+'/tlWorkflow.png'});}
  assert.deepEqual(errors,[]);
 },
 async migration(){
  // Dipping beds: the unmigrated engine output, migrated here, must match the migrated engine output.
  const {page,errors}=await open();const r=await page.evaluate(async()=>{const base={noise:0,domain:'Time',ns:400,dt:4,dx:20,structure:'Dipping layers',freq:15,engineAccuracy:'Fast'};const mig=await go({...base,modelMethod:'ermmig'}),raw=await go({modelMethod:'erm'}),out=(await apply('tpPhase',{angle:60})).slice(),c=D.c;
   const score=a=>{let ab=0,aa=0,bb=0;for(let x=30;x<c.nx-30;x++)for(let j=60;j<c.ns-40;j++){const u=a[x*c.ns+j],v=mig[x*c.ns+j];ab+=u*v;aa+=u*u;bb+=v*v;}return ab/Math.sqrt(aa*bb);};return [score(raw),score(out)];});
  console.log('Match with the migrated engine: before',r[0].toFixed(3),'after',r[1].toFixed(3));assert(r[1]>r[0]+.15&&r[1]>.85,String(r));assert.deepEqual(errors,[]);
 },
 async disk(){
  // The queued workflow on a saved SEG-Y equals the same workflow in memory.
  const {page,errors}=await open();const r=await page.evaluate(async()=>{await go({noise:10,dim:'3D',lx:1200,ly:800,dx:40,dy:40,domain:'Time',ns:250,dt:4});const c=D.c;$('largeModelStorage').value='opfs';$('largeModelRun').click();for(let i=0;i<400&&(!largeSaved||busy);i++)await new Promise(r=>setTimeout(r,50));if(!largeSaved)return $('largeModelStatus').textContent;
   const steps=[['tpFx',{wx:16}],['fxHumReject',{}],['tpCurvelet',{}]].map(([op,p])=>({op,params:{...stageFx(op).defaults(op,c),...p}})),memory=(await flow(steps)).slice();
   $('largeProcOp').value='workflow';$('largeProcRun').click();for(let i=0;i<400&&(largeProcessing||!largeProcessed);i++)await new Promise(r=>setTimeout(r,50));if(!largeProcessed)return $('largeProcStatus').textContent;const v=new DataView(await(await(await largeProcessed.root.getFileHandle(largeProcessed.key)).getFile()).arrayBuffer()),disk=new Float32Array(memory.length);for(let x=0;x<c.nx*c.ny;x++)for(let j=0;j<c.ns;j++)disk[x*c.ns+j]=v.getFloat32(3600+x*(240+4*c.ns)+240+4*j,false);
   const same=miss(disk,memory);studioLabSources.restoreRecipe({startFromOriginal:true,domain:'Time',dt:.004,steps:[{op:'tpKxky',params:panelFx.defaults('tpKxky',c)}]});$('largeProcRelease').click();await new Promise(r=>setTimeout(r,200));$('largeProcRun').click();await new Promise(r=>setTimeout(r,500));return [same,$('largeProcStatus').textContent];});
  assert(Array.isArray(r),String(r));assert(r[0]<1e-5,'Disk '+r[0]);assert.match(r[1],/one inline at a time/);assert.deepEqual(errors,[]);
 }
};
try{await Promise.all(Object.entries(parts).filter(([k])=>!only||only===k).map(([,f])=>f()));console.log('Transform browser checks passed');}finally{await browser.close();}

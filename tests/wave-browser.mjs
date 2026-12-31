import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const browser=await chromium.launch();
try{
 const page=await browser.newPage({reducedMotion:'reduce',storageState:{cookies:[],origins:[{origin:'http://localhost',localStorage:[{name:'studio-results-main',value:'off'}]}]},viewport:{width:1366,height:850}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(60000);
 const html=await readFile(new URL('../index.html',import.meta.url));
 await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());
 await page.goto('http://localhost/');await page.evaluate(()=>window.studioShell?.parameters(true));
 const settled=()=>page.waitForFunction(()=>D&&!busy&&!liveDirty);
 await settled();
 // A small 3D survey keeps the runs short and exercises inline selection.
 await page.evaluate(()=>{for(const [id,v] of [['dim','3D'],['lx',1200],['dx',20],['ly',100],['dy',50]]){$(id).value=v;$(id).dispatchEvent(new Event('change',{bubbles:true}));}});
 await page.waitForFunction(()=>D.c.nx===61&&D.c.ny===3&&!busy&&!liveDirty);
 const before=await page.evaluate(()=>D.arr.reduce((s,v)=>s+v*v,0));
 await page.dispatchEvent('#wsWave','click');
 const done=()=>page.waitForFunction(()=>/^Complete/.test($('waveStatus').textContent));
 const save=async()=>{const ready=page.waitForEvent('download');await page.click('#waveExport');const b=await readFile(await (await ready).path());return new DataView(b.buffer,b.byteOffset,b.length);};
 await page.fill('#waveFreq','8');await page.fill('#waveRecord','1');await page.fill('#waveSide','100');
 await page.fill('#waveLine','1002');await page.fill('#waveX','200');await page.fill('#waveShots','3');await page.fill('#waveStep','400');
 await page.click('#waveRun');await done();
 let v=await save(),ns=251,stride=240+4*ns;
 assert.equal(v.byteLength,3600+3*61*stride);assert.equal(v.getUint16(3220),ns);
 const last=3600+(3*61-1)*stride;
 assert.equal(v.getInt32(last+8),3);assert.equal(v.getInt32(last+12),61);assert.equal(v.getInt32(last+36),200);assert.equal(v.getInt32(last+188),1002);
 // The far receiver cannot record energy before the fastest straight path.
 const peak=o=>{let m=0;for(let j=0;j<ns;j++)m=Math.max(m,Math.abs(v.getFloat32(o+240+4*j)));return m;};
 const far=3600+60*stride,m=peak(far);let first=0;while(Math.abs(v.getFloat32(far+240+4*first))<.05*m)first++;
 const vmax=await page.evaluate(()=>{let a=0;const col=earthColumn(D.c,30,2);for(let z=0;z<D.c.maxDepth;z+=5)a=Math.max(a,earthMaterial(D.c,col,z)[0]);return a;});
 assert(first*4>1000*1000/(vmax*1.1)-1000/8,'first arrival '+first*4);
 await page.selectOption('#waveShot','2');assert.match(await page.textContent('#waveGatherTitle'),/1000 m/);
 await page.click('#wavePlay');await page.waitForTimeout(300);await page.click('#wavePlay');
 // Invalid requests explain themselves and block the run.
 await page.fill('#waveX','900');assert.match(await page.textContent('#waveStatus'),/beyond the survey/);assert(await page.isDisabled('#waveRun'));
 await page.fill('#waveX','200');await page.fill('#waveFreq','60');assert.match(await page.textContent('#waveStatus'),/Output interval|too large|exceeds/);
 await page.fill('#waveFreq','8');
 await page.selectOption('#waveMode','zero');assert(!await page.isVisible('#waveX'));
 await page.click('#waveRun');await done();
 v=await save();assert.equal(v.byteLength,3600+61*stride);assert.equal(v.getInt32(3600+36),0);assert(peak(3600+30*stride)>0);
 // Cancel keeps the previous result available.
 await page.fill('#waveRecord','6');await page.click('#waveRun');await page.waitForFunction(()=>$('waveRun').textContent==='Cancel');await page.click('#waveRun');
 assert.match(await page.textContent('#waveStatus'),/Cancelled/);assert(!await page.isDisabled('#waveExport'));
 assert.equal(await page.evaluate(()=>D.arr.reduce((s,v)=>s+v*v,0)),before);
 // Elastic run: every component exports with its own trace code, and a surface force is allowed.
 await page.selectOption('#waveMode','shot');await page.selectOption('#wavePhysics','elastic');await page.selectOption('#waveSource','force');
 await page.fill('#waveFreq','4');await page.fill('#waveRecord','1');await page.fill('#waveSZ','0');await page.fill('#waveRZ','0');await page.fill('#waveShots','1');
 assert.match(await page.textContent('#wavePlanText'),/Elastic.*Source 0 m, receivers 0 m/);
 await page.click('#waveRun');await done();
 for(const [value,code] of [['0',11],['1',12],['2',14]]){await page.selectOption('#waveComponent',value);v=await save();assert.equal(v.byteLength,3600+61*stride);assert.equal(v.getInt16(3600+28),code);const e=peak(3600+20*stride);assert(value==='0'?e<1e-6:e>0,'component '+value+' '+e);}
 assert.match(await page.textContent('#waveGatherTitle'),/Horizontal velocity/);
 // Attenuation and TTI change the traces and are named in the export.
 // Each run shows the vertical component first.
 const traces=async()=>{await page.selectOption('#waveComponent','1');v=await save();const t=[];for(let i=20;i<61;i++)for(let j=0;j<ns;j++)t.push(v.getFloat32(3600+i*stride+240+4*j));return t;},change=(a,b)=>Math.sqrt(a.reduce((s,x,i)=>s+(x-b[i])**2,0)/b.reduce((s,x)=>s+x*x,0)),plain=await traces();
 await page.selectOption('#waveQ','uniform');assert(await page.isVisible('#waveQp'));await page.fill('#waveQs','5');assert.match(await page.textContent('#waveStatus'),/Check qs/);
 await page.fill('#waveQp','30');await page.fill('#waveQs','15');assert.match(await page.textContent('#wavePlanText'),/Elastic \/ shear at least 600 m\/s \/ Attenuation/);await page.click('#waveRun');await done();
 const lossy=await traces();assert(change(lossy,plain)>.01&&change(lossy,plain)<1,'attenuation '+change(lossy,plain));assert.match(String.fromCharCode(...new Uint8Array(v.buffer,0,800)),/VISCOELASTIC[^]*QP 30 QS 15/);
 await page.evaluate(()=>{Object.assign(D.c,{anisoMode:'TTI',anisoSource:'Uniform',anisoEps:.2,anisoDelta:.1,anisoTiltMode:'Constant',anisoTilt:30});});await page.selectOption('#waveQ','velocity');assert(!await page.isVisible('#waveQp'));
 assert.match(await page.textContent('#wavePlanText'),/Attenuation \/ TTI/);await page.click('#waveRun');await done();const tilted=await traces();assert(change(tilted,lossy)>.01&&change(tilted,lossy)<2,'tilt '+change(tilted,lossy));assert.match(String.fromCharCode(...new Uint8Array(v.buffer,0,800)),/TTI VISCOELASTIC/);
 await page.evaluate(()=>{D.c.anisoMode='None';});
 await page.setViewportSize({width:390,height:844});
 assert(await page.evaluate(()=>$('waveLab').scrollWidth<=$('waveLab').clientWidth+1),'mobile overflow');
 assert.deepEqual(errors,[]);
 console.log('Shot gathers, zero-offset section, geometry headers, validation, cancel and mobile layout passed');
}finally{await browser.close();}

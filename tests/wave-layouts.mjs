import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const browser=await chromium.launch();
try{
 const page=await browser.newPage({storageState:{cookies:[],origins:[{origin:'http://localhost',localStorage:[{name:'studio-results-main',value:'off'}]}]},viewport:{width:1366,height:850}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(60000);
 const html=await readFile(new URL('../index.html',import.meta.url));
 await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());
 await page.goto('http://localhost/');await page.evaluate(()=>window.studioShell?.parameters(true));await page.waitForFunction(()=>D&&!busy&&!liveDirty);
 await page.evaluate(()=>{for(const [id,v] of [['lx',1200],['dx',20]]){$(id).value=v;$(id).dispatchEvent(new Event('change',{bubbles:true}));}});
 await page.waitForFunction(()=>D.c.nx===61&&!busy&&!liveDirty);
 await page.dispatchEvent('#wsWave','click');
 const water=await page.evaluate(()=>D.c.water),plan=()=>page.textContent('#wavePlanText'),fault=()=>page.textContent('#waveStatus'),ns=251,stride=240+4*ns;
 const run=async()=>{await page.click('#waveRun');await page.waitForFunction(()=>/^Complete/.test($('waveStatus').textContent)||$('waveStatus').hasAttribute('data-error'));assert.match(await fault(),/^Complete/);};
 const save=async()=>{const ready=page.waitForEvent('download');await page.click('#waveExport');const b=await readFile(await (await ready).path()),v=new DataView(b.buffer,b.byteOffset,b.length);return {count:(b.length-3600)/stride,i32:(t,o)=>v.getInt32(3600+t*stride+o),peak:t=>{let m=0;for(let j=0;j<ns;j++)m=Math.max(m,Math.abs(v.getFloat32(3600+t*stride+240+4*j)));return m;},text:String.fromCharCode(...b.subarray(0,960))};};
 await page.fill('#waveFreq','8');await page.fill('#waveRecord','1');await page.fill('#waveSide','100');
 // Moving spread: offsets follow each shot, and channels beyond the model are counted.
 await page.selectOption('#waveSpread','moving');await page.fill('#waveX','300');await page.fill('#waveShots','2');await page.fill('#waveStep','400');await page.fill('#waveNear','50');await page.fill('#waveGroup','37.5');await page.fill('#waveChannels','8');
 assert.match(await plan(),/2 shots, \d+ receivers, 15 traces.*1 channels fall beyond/);await run();
 let f=await save();assert.equal(f.count,15);assert.equal(f.i32(14,8),2);assert.equal(f.i32(14,36),-50);assert(Math.abs(f.i32(7,36)+312.5)<=.5);assert.equal(f.i32(0,64),Math.round(water*100));assert(f.peak(14)>0);
 // Ocean bottom, acoustic: receivers sit at the water depth, and a receiver gather lists shots.
 await page.selectOption('#waveSpread','bottom');assert(!await page.isVisible('#waveRZ'));await page.fill('#waveNodeX','100');await page.fill('#waveNodeStep','500');await page.fill('#waveNodes','3');
 assert.match(await plan(),new RegExp('seabed at '+water+' m'));await run();f=await save();assert.equal(f.count,6);assert.equal(f.i32(0,40),-Math.round(water*100));assert.match(f.text,/OCEAN BOTTOM/);
 await page.selectOption('#waveSort','receiver');assert.equal(await page.locator('#waveShot option').count(),3);await page.selectOption('#waveShot','1');assert.match(await page.textContent('#waveGatherTitle'),/Receiver gather.*Receiver X 600 m/);
 await page.fill('#waveNodes','4');assert.match(await fault(),/last node/);await page.fill('#waveNodes','3');
 // The table starts from the current layout and takes irregular positions.
 await page.selectOption('#waveSpread','table');assert.match(await page.inputValue('#waveTable'),/S, 300, 8\nS, 700, 8\nR, 100, seabed/);
 await page.fill('#waveTable','S, 250.5, 6, 1-2\nS, 700, 9, 2+3\nR, 103.7, 12\nR, 555, seabed\nR, 910.2, 20\n');
 await page.selectOption('#waveMode','rays');assert.match(await plan(),/Ray tracing/);await run();f=await save();
 assert.equal(f.count,4);assert.deepEqual([0,1,2,3].map(t=>f.i32(t,36)),[-147,305,-145,210]);assert.equal(f.i32(0,48),600);assert.match(f.text,/RAY-BASED/);for(let t=0;t<4;t++)assert(f.peak(t)>0);
 // The same table with the wave solver. Without ghosts, which depend on rounded depths, receivers in the water agree closely.
 // Close to the critical angle on the seabed, ray amplitudes are only approximate.
 await page.uncheck('#waveFree');await run();const rays=await save();await page.selectOption('#waveMode','shot');await run();f=await save();
 for(let t=0;t<4;t++){const q=rays.peak(t)/f.peak(t),[a,b]=t%3?[.4,1.5]:[.93,1.07];assert(q>a&&q<b,'peak ratio '+t+' '+q);}
 await page.check('#waveFree');
 for(const [text,message] of [['S, 5000\nR, 0',/Shot 1 is beyond/],['S, 0\nR, zero',/line 2/],['R, 0',/at least one/]]){await page.fill('#waveTable',text);assert.match(await fault(),message);assert(await page.isDisabled('#waveRun'));}
 // Elastic seabed receivers, and rays with conversions.
 await page.selectOption('#waveSpread','bottom');await page.fill('#waveShots','1');await page.fill('#waveFreq','4');await page.selectOption('#wavePhysics','elastic');
 for(const mode of ['shot','rays']){await page.selectOption('#waveMode',mode);await run();for(const c of ['0','1','2']){await page.selectOption('#waveComponent',c);f=await save();assert.equal(f.count,3);assert(f.peak(1)>0,mode+' '+c);}}
 assert(!await page.isVisible('#waveSource')&&!await page.isVisible('#waveQ'));
 await page.evaluate(()=>{D.c.anisoMode='VTI';});await page.fill('#waveFreq','5');assert.equal(await fault(),'');assert.match(await plan(),/converted S waves \/ VTI/);assert(!await page.isDisabled('#waveRun'));await page.evaluate(()=>{D.c.anisoMode='None';});
 // SPS files place points by survey coordinates.
 const point=(k,p,x,depth)=>page.evaluate(([k,p,x,depth])=>{const g=geom(D.c,x/D.c.dx,0,0),a=Array(80).fill(' '),put=(o,n,v)=>[...String(v).padStart(n)].forEach((q,i)=>{a[o-1+i]=q;});put(1,1,k);put(2,10,'1.00');put(12,10,p.toFixed(2));put(24,1,1);put(31,4,depth);put(47,9,g.mx.toFixed(1));put(56,10,g.my.toFixed(1));return a.join('');},[k,p,x,depth]);
 await page.selectOption('#waveSpread','table');
 const s=await point('S',1,400,'7.0'),r=[await point('R',1,100,'10.0'),await point('R',2,130,'10.0'),await point('R',3,900,'10.0')];
 await page.setInputFiles('#waveTableFile',[{name:'a.s01',mimeType:'text/plain',buffer:Buffer.from(s)},{name:'a.r01',mimeType:'text/plain',buffer:Buffer.from(r.join('\n'))}]);
 await page.waitForFunction(()=>/SPS/.test($('waveStatus').textContent));const table=(await page.inputValue('#waveTable')).split('\n').slice(1,5).map(l=>l.split(', ').map(v=>Number.isFinite(+v)?Math.round(+v):v).join());
 assert.deepEqual(table,['S,400,7','R,100,10','R,130,10','R,900,10']);
 // The layout may need a frame or two after the resize.
 await page.setViewportSize({width:390,height:844});await page.waitForFunction(()=>$('waveLab').scrollWidth<=$('waveLab').clientWidth+1,null,{timeout:10000});
 assert.deepEqual(errors,[]);
 console.log('Moving, ocean-bottom and irregular layouts, SPS import, receiver gathers and ray-based shots passed');
}finally{await browser.close();}

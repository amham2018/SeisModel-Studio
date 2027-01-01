// Windows, spectrum and well tie in the browser, with planted answers.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch(),html=await readFile(new URL('../index.html',import.meta.url));
const start=async size=>{const p=await browser.newPage({viewport:size}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(()=>{if(window!==top)return;try{localStorage['seismodel.space.v1']??='{"first":false,"wide":false}'}catch{}});await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/');await p.waitForFunction(()=>D&&!busy&&!liveDirty,null,{timeout:60000});return {p,errors}};
const near=(a,b,e,m)=>assert(Math.abs(a-b)<=e,m+': '+a+' against '+b);
const steady=p=>p.waitForFunction(()=>D&&!busy&&!liveDirty,null,{timeout:60000});
const frames=async()=>{
 const {p,errors}=await start({width:1400,height:850});
 // Every window has one title bar with a title and a close button that can be clicked.
 const names=await p.evaluate(()=>[...document.querySelectorAll('dialog')].filter(d=>!d.parentElement.closest('dialog')&&d.id!=='stCommandDialog').map(d=>d.id));assert(names.length>=22,names.join());
 for(const id of names){
  const found=await p.evaluate(id=>{const d=document.getElementById(id);d.showModal();return new Promise(q=>setTimeout(()=>q((()=>{const bar=d.querySelector(':scope>.pro-win'),r=bar.getBoundingClientRect(),w=d.getBoundingClientRect(),hit=n=>{const q=n.getBoundingClientRect(),e=document.elementFromPoint(q.x+q.width/2,q.y+q.height/2);return e===n||n.contains(e)};return {bars:d.querySelectorAll(':scope>.pro-win').length,close:hit(bar.querySelector('.pro-win-close')),big:hit(bar.querySelector(d.classList.contains('pro-docked')?'.pro-win-out':'.pro-win-big')),title:!!bar.querySelector('.pro-win-title'),wide:Math.abs(r.width-w.width)<3,top:r.top-w.top<3,seen:w.top>=0&&w.bottom<=innerHeight+1}})()),60))},id);
  assert.deepEqual(found,{bars:1,close:true,big:true,title:true,wide:true,top:true,seen:true},id);await p.evaluate(id=>document.getElementById(id).close(),id);
 }
 // Move, enlarge, restore.
 await p.evaluate(()=>document.getElementById('traceQC').click());await p.click('#traceInspector .pro-win-out');await p.waitForFunction(()=>traceInspector.matches(':modal'));const bar=p.locator('#traceInspector>.pro-win'),place=()=>p.evaluate(()=>{const r=document.getElementById('traceInspector').getBoundingClientRect();return [r.x,r.y,r.width]});
 const a=await place(),b=await bar.boundingBox();await p.mouse.move(b.x+200,b.y+18);await p.mouse.down();await p.mouse.move(b.x+290,b.y+58,{steps:4});await p.mouse.up();const c=await place();near(c[0]-a[0],90,2,'Moved right');near(c[1]-a[1],40,2,'Moved down');
 await p.click('#traceInspector .pro-win-big');assert.deepEqual(await place(),[0,0,1400]);await p.click('#traceInspector .pro-win-big');near((await place())[0],c[0],2,'Restored');
 // The spectrum works over a modal window, survives its closing and does not disturb it.
 await p.click('#traceInspector .pro-win-spectrum');await p.selectOption('#spView','phase');assert.equal(await p.locator('#spPlots canvas').count(),1);await p.selectOption('#spView','all');await p.click('#qcDone',{force:true}).catch(()=>{});await p.evaluate(()=>traceInspector.close());await p.waitForTimeout(300);
 assert.deepEqual(await p.evaluate(()=>[spectrumWindow.matches(':popover-open'),spectrumWindow.parentElement===document.body]),[true,true]);
 // The wavelet spectrum follows the settings; the Ricker band is known.
 const curve=name=>p.evaluate(n=>{const c=studioSpectrum.curves.find(c=>c.name===n);return c&&{peak:c.peak,phase:c.peakPhase,band:c.band,rms:c.rms}},name);
 await p.evaluate(()=>{$('freq').value=30;$('freq').dispatchEvent(new Event('input',{bubbles:true}));$('freq').dispatchEvent(new Event('change',{bubbles:true}))});await steady(p);await p.waitForTimeout(500);
 let w=await curve('Wavelet');near(w.peak,30,.2,'Ricker peak');near(w.phase,0,.5,'Ricker phase');near(w.band[0],14.47,.1,'Lower −6 dB');near(w.band[1],49.05,.1,'Upper −6 dB');
 await p.evaluate(()=>{$('wavePhase').value=90;$('wavePhase').dispatchEvent(new Event('input',{bubbles:true}));$('wavePhase').dispatchEvent(new Event('change',{bubbles:true}))});await steady(p);await p.waitForTimeout(500);w=await curve('Wavelet');near(Math.abs(w.phase),90,1,'Rotated phase');
 await p.evaluate(()=>{$('wavePhase').value=0;$('wavePhase').dispatchEvent(new Event('input',{bubbles:true}));$('wavePhase').dispatchEvent(new Event('change',{bubbles:true}))});await steady(p);
 // One trace against a direct sum over the samples.
 await p.selectOption('#spArea','well');await p.selectOption('#spDepth','km');await p.selectOption('#spTaper','none');await p.waitForTimeout(400);
 const [mine,direct]=await p.evaluate(()=>{const s=studioSpectrum.curves.find(c=>c.name==='Generated seismic'),c=D.c,x=Math.round(studioFrame.fraction()*(c.nx-1)),y=Number($('iy').value),k=Math.round(s.peak/s.df),f=k*s.df/1000;let re=0,im=0;for(let j=0;j<c.ns;j++){const v=D.arr[(y*c.nx+x)*c.ns+j];re+=v*Math.cos(2*Math.PI*f*j*c.dz);im-=v*Math.sin(2*Math.PI*f*j*c.dz)}return [s.amplitude[k],2*Math.hypot(re,im)/c.ns]});near(mine/direct,1,1e-6,'Amplitude of one trace');
 const [file]=await Promise.all([p.waitForEvent('download'),p.click('#spCSV')]),rows=(await readFile(await file.path(),'utf8')).trim().split('\n');assert.match(rows[0],/^curve,cycles_per_km,amplitude,amplitude_db,power_density,power_db,phase_deg/);assert(rows.length>100);
 const [png]=await Promise.all([p.waitForEvent('download'),p.click('#spPNG')]);assert.equal((await readFile(await png.path())).readUInt32BE(0),0x89504e47);
 // Sources of a laboratory window come first.
 await p.click('#spClose');await p.evaluate(()=>openTransformLab('tpFk'));await p.waitForFunction(()=>!$('tlRun').disabled,null,{timeout:30000});await p.click('#transformLab .pro-win-spectrum');await p.waitForFunction(()=>studioSpectrum.curves.length===3);assert.deepEqual(await p.evaluate(()=>studioSpectrum.curves.map(c=>c.name)),['Lab input','Lab output','Removed']);
 await p.keyboard.press('Escape');assert.deepEqual(await p.evaluate(()=>[spectrumWindow.matches(':popover-open'),transformLab.open]),[false,true],'Escape closes the front window only');
 assert.deepEqual(errors,[]);await p.close();
};
const tie=async()=>{
 const {p,errors}=await start({width:1400,height:900});
 // A layered log, and a SEG-Y line made from it with a 14 ms delay and a 60 degree phase rotation.
 const made=await p.evaluate(()=>{
  let seed=11;const rand=()=>(seed=seed*16807%2147483647)/2147483647,rows=[];let v=0,r=0;for(let i=0;i<=3200;i++){if(i%40===0){v=2200+1600*rand();r=2.05+.5*rand()}rows.push([600+i*.5,v,r])}
  const las=['~V','VERS. 2.0 :','WRAP. NO :','~W','NULL. -999.25 :','WELL. Test 7 : Name','~C','DEPT.M : Depth','DT.US/F : Sonic','RHOB.G/C3 : Density','~A',...rows.map(([z,v,r],i)=>z+' '+(i===9?-999.25:304800/v).toString()+' '+r)].join('\n');
  const log={z:Float64Array.from(rows,q=>q[0]),vp:Float64Array.from(rows,q=>q[1]),rho:Float64Array.from(rows,q=>q[2])},{t}=wellTie.timeDepth(log,614),dt=2,ns=1200,{rc}=wellTie.reflectivity(log,t,dt,ns),s=wellTie.convolve(rc,wellTie.rotate(wellTie.ricker(28,dt,50),60)),n=12,bytes=new ArrayBuffer(3600+n*(240+4*ns)),d=new DataView(bytes);
  for(const [o,q] of [[3216,2000],[3220,ns],[3224,5],[3500,256],[3502,1]])d.setUint16(o,q);
  for(let i=0;i<n;i++){const o=3600+i*(240+4*ns);d.setInt32(o,i+1);d.setUint16(o+28,1);d.setUint16(o+114,ns);d.setUint16(o+116,2000);d.setInt32(o+188,100+(i>5));d.setInt32(o+192,200+i%6);for(let j=0;j<ns;j++)d.setFloat32(o+240+4*j,1000*(s[j-7]||0)+(i===3?0:4*(rand()-.5)))}
  let b='';for(const q of new Uint8Array(bytes))b+=String.fromCharCode(q);return {las,sgy:btoa(b),t0:t[0],t1:t.at(-1)}});
 await p.evaluate(()=>studioWellTie.open());near(await p.evaluate(()=>studioWellTie.state.out.r),.8,.2,'The model log ties the model seismic');assert.equal(await p.evaluate(()=>studioWellTie.state.out.best.lag),0);
 await p.setInputFiles('#wtFile',{name:'test7.las',mimeType:'text/plain',buffer:Buffer.from(made.las)});await p.waitForFunction(()=>/Test 7/.test($('wtLogNote').textContent));
 await p.setInputFiles('#wtSegy',{name:'line.sgy',mimeType:'application/octet-stream',buffer:Buffer.from(made.sgy,'base64')});await p.waitForFunction(()=>/line\.sgy/.test($('wtSeisNote').textContent));
 await p.fill('#wtIL','100');await p.fill('#wtXL','203');await p.fill('#wtStart','614');await p.selectOption('#wtWave','ricker');await p.fill('#wtFreq','28');await p.waitForFunction(()=>/trace 4 of 12/.test($('wtSeisNote').textContent)&&studioWellTie.state.wave?.key.startsWith('ricker')&&studioWellTie.state.out?.t[0]===614);
 // A position changed while the previous trace is still being read is not forgotten when another field follows at once.
 await p.evaluate(async()=>{const read=fieldData.segy,put=(id,v)=>{$(id).value=v;$(id).dispatchEvent(new Event('input',{bubbles:true}))},wait=ms=>new Promise(r=>setTimeout(r,ms));let calls=0;fieldData.segy=async(...a)=>{calls++;await wait(8);return read(...a)};put('wtXL','201');while(!calls)await wait(5);put('wtXL','203');put('wtStart','614');await wait(1500);fieldData.segy=read});
 assert.match(await p.evaluate(()=>$('wtSeisNote').textContent),/trace 4 of 12/,'The last position is shown');
 await p.waitForTimeout(400);assert(await p.evaluate(()=>studioWellTie.state.out.r)<.6);await p.click('#wtFindPhase');await p.waitForTimeout(300);
 assert.deepEqual(await p.evaluate(()=>[Number($('wtShift').value),Number($('wtPhase').value)]),[14,60],'Planted shift and phase');assert(await p.evaluate(()=>studioWellTie.state.out.r)>.985);
 // Least squares finds the rotated wavelet by itself; the statistical one keeps the spectrum.
 await p.fill('#wtPhase','0');await p.selectOption('#wtWave','least');await p.waitForFunction(()=>studioWellTie.state.wave?.key.startsWith('least'));assert(await p.evaluate(()=>studioWellTie.state.out.r)>.985);
 await p.selectOption('#wtWave','statistical');await p.waitForFunction(()=>studioWellTie.state.wave?.key.startsWith('statistical'));await p.click('#wellTie .pro-win-spectrum');await p.waitForFunction(()=>studioSpectrum.curves.some(c=>c.name==='Tie wavelet'));near(await p.evaluate(()=>studioSpectrum.curves.find(c=>c.name==='Tie wavelet').peak),28,8,'Statistical wavelet');await p.click('#spClose');
 // A tie point picked on the plot moves one event.
 await p.fill('#wtShift','0');await p.selectOption('#wtWave','ricker');await p.waitForTimeout(500);await p.click('#wtTiePoint');const box=await p.locator('#wtTracks').boundingBox();const spot=await p.evaluate(()=>{const w=studioPlotSizes.get(wtTracks).w;return [w*.68,w*.8]});await p.mouse.click(box.x+spot[0]-60,box.y+240);await p.mouse.click(box.x+spot[1],box.y+246);await p.waitForTimeout(300);
 assert.equal(await p.evaluate(()=>studioWellTie.state.pairs.length),1);assert(await p.evaluate(()=>{const {pairs:[q],out}=studioWellTie.state;return q[1]>q[0]&&Math.abs(out.t[0]-614-(q[1]-q[0]))<1e-6}));await p.click('#wtClear');
 // Checkshots, then a bad entry that explains itself.
 await p.fill('#wtShots','700 700\n2100 1700');await p.waitForTimeout(500);near(await p.evaluate(()=>wellTie.lerp(studioWellTie.state.log.z,studioWellTie.state.out.t,2100)),1700,.5,'Checkshot honoured');await p.fill('#wtShots','700 700\n600 900');await p.waitForFunction(()=>/increasing/.test($('wtStatus').textContent));await p.fill('#wtShots','');await p.waitForTimeout(500);
 for(const [id,head] of [['wtSaveTD','depth_m,twt_ms'],['wtSaveCSV','twt_ms,depth_m'],['wtSaveWave','time_ms,amplitude']]){const [f]=await Promise.all([p.waitForEvent('download'),p.click('#'+id)]);assert((await readFile(await f.path(),'utf8')).startsWith(head))}
 // Layers from the log: depths, travel time and Undo.
 await p.evaluate(()=>{$('wtBuild').closest('details').open=true});await p.fill('#wtLayers','30');const before=await p.evaluate(()=>D.c.layers.length);await p.click('#wtBuild');await p.waitForFunction(()=>D&&D.c.structure==='Flat layers'&&!busy&&!liveDirty,null,{timeout:60000});
 const built=await p.evaluate(()=>{const c=D.c,k=earthColumn(c,10,0),s=studioWellTie.state;let slow=0;for(let z=600.25;z<2200;z+=.5)slow+=1000/earthProperty('velocity',c,k,z);return {n:c.layers.length,time:slow,want:s.out.t.at(-1)-s.out.t[0],bottom:c.maxDepth,vp:earthProperty('velocity',c,k,1500.3),log:wellTie.lerp(s.log.z,s.log.vp,1500.3)}});
 assert(built.n>=30&&built.n<=32,String(built.n));near(built.time,built.want,2,'Travel time through the built layers');near(await p.evaluate(()=>{const c=D.c,k=earthColumn(c,10,0);let s=0;for(let z=.25;z<600;z+=.5)s+=1000/earthProperty('velocity',c,k,z);return s}),614,2,'Travel time to the log top');assert(built.bottom>=2200);
 await p.click('#wtClose');assert.match(await p.locator('#proLog strong').textContent(),/Test 7/);await p.evaluate(()=>$('wsUndo').click());await p.waitForFunction(n=>D&&D.c.layers.length===n&&!busy&&!liveDirty,before,{timeout:60000});
 assert.deepEqual(errors,[]);await p.close();
};
const windows=async()=>{
 const {p,errors}=await start({width:1500,height:900});await p.evaluate(()=>document.activeElement.blur());await p.keyboard.press('s');await p.waitForFunction(()=>spectrumWindow.matches(':popover-open')&&$('spArea').value==='own');
 const r=await p.locator('#view').boundingBox(),at=(u,v)=>p.evaluate(([u,v])=>{const {w,h}=studioPlotSizes.get(view);return [58+u*(w-78),24+v*(h-53)]},[u,v]),drag=async(a,b)=>{const s=await at(...a),e=await at(...b);await p.mouse.move(r.x+s[0],r.y+s[1]);await p.mouse.down();await p.mouse.move(r.x+e[0],r.y+e[1],{steps:5});await p.mouse.up();await p.waitForTimeout(350)};
 const list=()=>p.evaluate(()=>studioSpectrum.windows.list.map(q=>({...q}))),zoomed=await p.evaluate(()=>JSON.stringify(zoom));
 await drag([.1,.1],[.4,.3]);await drag([.1,.6],[.5,.8]);let a=await list();assert.equal(a.length,2);near(a[0].from,330,8,'Top');near(a[0].to,990,8,'Base');near(a[0].first,24,2,'First trace');near(a[0].last,96,2,'Last trace');assert.equal(await p.evaluate(()=>JSON.stringify(zoom)),zoomed,'Drawing does not pan');
 // Each window has its own curve, equal to a direct sum over its samples, and the colour of its outline.
 await p.selectOption('#spTaper','none');await p.selectOption('#spDepth','km');await p.waitForTimeout(400);
 const [own,direct,colors,ink]=await p.evaluate(()=>{const c=D.c,q=studioSpectrum.windows.list[1],s=studioSpectrum.curves.find(k=>k.window===q),k=Math.round(s.peak/s.df),f=k*s.df/1000,i0=Math.round(q.from/c.dz),i1=Math.round(q.to/c.dz),y=Number($('iy').value);let sum=0;for(let x=q.first;x<=q.last;x++){let re=0,im=0;for(let j=i0;j<=i1;j++){const v=D.arr[(y*c.nx+x)*c.ns+j],t=2*Math.PI*f*(j-i0)*c.dz;re+=v*Math.cos(t);im-=v*Math.sin(t)}sum+=re*re+im*im}return [s.amplitude[k],2*Math.sqrt(sum/(q.last-q.first+1))/(i1-i0+1),studioSpectrum.curves.filter(k=>k.window).map(k=>k.color),[...document.querySelectorAll('.pro-spec g>rect:not(.under):not(.tag)')].map(n=>n.getAttribute('stroke'))]});near(own/direct,1,1e-6,'Window amplitude');assert.deepEqual(ink,colors);assert.equal(new Set(colors).size,2);
 // Move, resize, type, delete, and keep the colour.
 await drag([.25,.2],[.35,.25]);let b=await list();near(b[0].first-a[0].first,24,1,'Moved traces');near(b[0].from-a[0].from,165,8,'Moved depth');near(b[0].to-b[0].from,a[0].to-a[0].from,1,'Same height');await drag([.3,.8],[.3,.9]);b=await list();near(b[1].to,2970,10,'Pulled base');assert.equal(b[1].from,a[1].from);
 await p.fill('#spFrom','2000');await p.press('#spFrom','Tab');await p.fill('#spLast','2100');await p.evaluate(()=>studioSpectrum.refresh());assert.equal(await p.inputValue('#spLast'),'2100','A refresh keeps what is being typed');await p.press('#spLast','Tab');b=await list();assert.equal(b[1].from,2000);assert.equal(b[1].last,100);
 const [f]=await Promise.all([p.waitForEvent('download'),p.click('#spCSV')]);assert.match(await readFile(await f.path(),'utf8'),/window 2 \(2000-29\d\d m crosslines \d+-2100\)/);
 await p.waitForTimeout(150);const kept=await p.evaluate(()=>studioSpectrum.windows.color(1));await p.click('[aria-label="Remove window 1"]');assert.equal((await list()).length,1);await p.waitForTimeout(200);assert.equal(await p.evaluate(()=>studioSpectrum.curves.filter(c=>c.window).length),1);assert(kept);assert.equal(await p.evaluate(()=>studioSpectrum.windows.color(0)),kept,'Colour stays with its window');
 await p.click('#spClose');assert.equal(await p.evaluate(()=>document.documentElement.dataset.tool),'select');assert.equal(await p.locator('.pro-spec rect').count(),0);await p.keyboard.press('s');await p.waitForTimeout(300);assert.equal((await list()).length,1,'Windows are kept');await p.click('#spClear');assert.equal((await list()).length,0);
 // A time section and a crossline section, checked against the generated samples.
 await p.click('#spClose');await p.evaluate(()=>{for(const [id,v] of [['domain','Time'],['dim','3D'],['dy','40'],['ly','800']]){const n=$(id);n.value=v;n.dispatchEvent(new Event('input',{bubbles:true}));n.dispatchEvent(new Event('change',{bubbles:true}))}});await p.waitForFunction(()=>D.c.domain==='Time'&&D.c.ny===21&&!busy&&!liveDirty,null,{timeout:30000});
 await p.evaluate(()=>{$('display').value='Crossline section';$('display').dispatchEvent(new Event('change',{bubbles:true}));$('ix').value='50';$('ix').dispatchEvent(new Event('input',{bubbles:true}))});await p.click('#proTools [data-tool=spectrum]');await p.waitForTimeout(300);await drag([.2,.2],[.5,.4]);
 const [mine,sum,unit]=await p.evaluate(()=>{const c=D.c,q=studioSpectrum.windows.list[0],s=studioSpectrum.curves.find(k=>k.window),k=Math.round(s.peak/s.df),f=k*s.df,i0=Math.round(q.from/c.dt),i1=Math.round(q.to/c.dt);let t=0;for(let y=q.first;y<=q.last;y++){let re=0,im=0;for(let j=i0;j<=i1;j++){const v=D.arr[(y*c.nx+50)*c.ns+j],a=2*Math.PI*f*(j-i0)*c.dt/1000;re+=v*Math.cos(a);im-=v*Math.sin(a)}t+=re*re+im*im}return [s.amplitude[k],2*Math.sqrt(t/(q.last-q.first+1))/(i1-i0+1),$('spList').textContent]});near(mine/sum,1,1e-6,'Crossline time window');assert.match(unit,/ms, inlines/);
 assert.deepEqual(errors,[]);await p.close();
};
const phone=async()=>{
 const {p,errors}=await start({width:390,height:800});for(const open of ['studioWellTie.open()','studioSpectrum.open()']){await p.evaluate(open);await p.waitForTimeout(400)}
 const fit=await p.evaluate(()=>['wellTie','spectrumWindow'].map(id=>{const r=document.getElementById(id).getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1}));assert.deepEqual(fit,[true,true]);await p.click('#spClose');await p.click('#wtClose');assert.equal(await p.evaluate(()=>document.querySelector('dialog[open]')),null);assert.deepEqual(errors,[]);await p.close();
};
await Promise.all([frames(),tie(),phone()]);await windows();await browser.close();console.log('Windows, spectrum and well tie checks passed');

// Attenuation in the 3D wave window: controls, model, records, zero offset, image, SEG-Y header and a water layer. Elastic runs use a GPU.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch({args:['--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader','--enable-features=Vulkan']}),p=await browser.newPage({storageState:{cookies:[],origins:[{origin:'http://localhost',localStorage:[{name:'studio-results-main',value:'off'}]}]},viewport:{width:1600,height:950}}),errors=[];
p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(150000);await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/');
const idle=async()=>{await p.waitForTimeout(300);await p.waitForFunction(()=>D&&!busy&&!liveDirty)},set=v=>p.evaluate(v=>{for(const [k,x] of Object.entries(v)){$(k).value=x;for(const t of ['input','change'])$(k).dispatchEvent(new Event(t,{bubbles:true}))}},v),status=()=>p.textContent('#w3Status'),run=async(b='#w3Run')=>{await p.click(b);await p.waitForFunction(()=>$('w3Stop').hidden);return status()};
const header=async()=>{const [file]=await Promise.all([p.waitForEvent('download'),p.click('#w3Segy')]);return (await readFile(await file.path())).subarray(0,3200).toString('latin1')};
await idle();await set({dim:'3D',lx:600,ly:600,dx:25,dy:25,structure:'Dome',relief:60,noise:0,water:60});await idle();await p.evaluate(()=>studioWaveVolume.open());
const small={w3Device:'CPU',w3Freq:8,w3Record:.5,w3Accuracy:'Fast',w3Depth:500,w3X0:0,w3X1:600,w3Y0:0,w3Y1:600,w3GX:50,w3GY:50,w3X:300,w3Y:300,w3RZ:440};await set(small);
assert(await p.isHidden('#w3Qp')&&await p.isHidden('#w3Qs'));assert.match(await run(),/^3D shot/);await p.evaluate(()=>{window.dry=studioWaveVolume.result.records[0].slice()});
await set({w3Q:'uniform',w3Qp:5});assert(await p.isVisible('#w3Qp')&&await p.isHidden('#w3Qs'));assert.match(await status(),/Check qp/i);assert(await p.isDisabled('#w3Run'));await set({w3Qp:20});assert.match(await p.textContent('#w3Plan'),/, attenuation\. On this grid the shot is [\d.]+ m deep and the receivers [\d.]+ m\. About/);
assert.match(await run(),/^3D shot/);
const look=()=>p.evaluate(()=>{const {s,records:[a]}=studioWaveVolume.result,ns=s.plan.ns,ny=s.ry.length,band=x=>{// Share of the energy above the peak frequency in records that crossed the rock.
  let low=0,high=0;for(let i=0;i<s.rx.length;i++){const t=x.subarray((i*ny+(ny>>1))*ns,(i*ny+(ny>>1)+1)*ns);for(let f=2;f<=20;f+=2){let c=0,d=0;for(let j=0;j<ns;j++){const w=2*Math.PI*f*j*s.plan.sample/1000;c+=t[j]*Math.cos(w);d+=t[j]*Math.sin(w)}if(f>s.freq)high+=c*c+d*d;else low+=c*c+d*d}}return [high/low,low]};
 return {q:s.q,fade:!!s.plan.fade,same:a.length===dry.length,a:band(a),dry:band(dry),finite:a.every(Number.isFinite)}});
const one=await look();console.log(JSON.stringify(one));assert(one.fade&&one.finite&&one.q.qp===20);assert(one.same&&one.a[1]<.9*one.dry[1]&&one.a[0]<.9*one.dry[0],'High frequencies fade most');
assert.match(await header(),/ATTENUATION QP 20, NONE IN WATER/);
// The grid holds the loss of the rock, none in water, and the rule gives higher Q to faster rock.
const model=await p.evaluate(async()=>{const c=D.c;return typeof engineLibrary==='function'?await (async()=>{enginePool.start(1);const ask=(q,elastic,run=++enginePool.run)=>enginePool.call('grid',{c,p:{nz:40,hx:50,hy:50,hz:12,x0:0,y0:0,rows:3,depth:480,elastic,tilt:false,q,freq:10,run},from:0,to:3},0,()=>{},run),R=elasticRelaxation(10),want=Q=>{const [f,t]=R.factor(Q);return t/f},u=await ask({mode:'uniform',qp:50,qs:25},false),v=await ask({mode:'velocity'},false),e=await ask({mode:'uniform',qp:50,qs:25},true);
  const k=39,vp=v.vp[k];return {water:u.loss[1],deep:u.loss[k]/want(50),rule:v.loss[k]/want(14*(vp/1000)**2.2),top:[e.tp[1],e.ts[1]],rock:[e.tp[k]/want(50),e.ts[k]/want(25)],stiff:e.c33[k]/(e.rho[k]*vp*vp)/R.factor(50)[0]}})():null});console.log(JSON.stringify(model));
assert(model.water===0&&model.top[0]===0&&model.top[1]===0);for(const x of [model.deep,model.rule,...model.rock,model.stiff])assert(Math.abs(x-1)<.002,String(x));
// The image takes the records with attenuation. Zero offset runs as well.
assert.match(await p.textContent('#w3ImageNote'),/does not restore/);const image=()=>p.evaluate(()=>[studioWaveVolume.image.data.some(v=>v),studioWaveVolume.image.data.every(Number.isFinite)]);assert.match(await run('#w3Migrate'),/3D image from 1 shot/);const deep=await image();console.log('Image from deep receivers, all muted',deep);assert(deep[1]);
await set({w3RZ:10,w3Record:.8});await run();assert.match(await run('#w3Migrate'),/3D image from 1 shot/);assert.deepEqual(await image(),[true,true]);
await set({w3Mode:'zero',w3Q:'velocity'});assert(await p.isHidden('#w3Qp'));await set({w3Freq:8});assert.match(await run(),/^Zero-offset volume/);assert.match(await header(),/ATTENUATION QP = 14 VP\^2\.2/);
if(await p.evaluate(async()=>!!await navigator.gpu?.requestAdapter())){
 await set({w3Mode:'shot',w3Physics:'elastic',w3Device:'GPU',w3Q:'uniform',w3Qp:30,w3Qs:15});assert(await p.isVisible('#w3Qs'));await set({...small,w3Device:'GPU',w3Freq:4,w3Record:.4,w3Depth:300,w3RZ:10,w3X0:100,w3X1:500,w3Y0:100,w3Y1:500});
 assert.match(await run(),/^Elastic 3D shot .* on the GPU\.$/);assert(await p.evaluate(()=>{const a=studioWaveVolume.result.records[0];return a.every(Number.isFinite)&&a.some(v=>v)&&!!studioWaveVolume.result.s.plan.fade}));assert.match(await header(),/ATTENUATION QP 30, QS 15/);
}else assert(!process.env.REQUIRE_WEBGPU,'WebGPU is required');
assert.deepEqual(errors,[]);await browser.close();console.log('Attenuation in the 3D wave window passed');

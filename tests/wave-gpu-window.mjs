// The GPU in the 2D wave window: same results as the CPU, cancel, and a GPU that fails.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch({args:['--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader','--enable-features=Vulkan']}),p=await browser.newPage({storageState:{cookies:[],origins:[{origin:'http://localhost',localStorage:[{name:'studio-results-main',value:'off'}]}]},viewport:{width:1500,height:950}}),errors=[];
p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(300000);await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/');
if(!await p.evaluate(async()=>!!await navigator.gpu?.requestAdapter())){assert(!process.env.REQUIRE_WEBGPU,'WebGPU is required');console.log('No WebGPU adapter, GPU window test skipped');await browser.close();process.exit(0)}
const idle=async()=>{await p.waitForTimeout(400);await p.waitForFunction(()=>D&&!busy&&!liveDirty)},set=v=>p.evaluate(v=>{for(const [k,x] of Object.entries(v)){$(k).value=x;for(const t of ['input','change'])$(k).dispatchEvent(new Event(t,{bubbles:true}))}},v),status=()=>p.textContent('#waveStatus');
// Every solver call of a run is caught where its results leave the engine.
await p.evaluate(()=>{const take=waveGPURun;window.gpuRuns=[];waveGPURun=async(...a)=>{const r=await take(...a);gpuRuns.push({kind:a[0],shots:a[3].length,firsts:r.results.map(q=>q.traces||q.image)});return r};window.far=(a,b)=>{let e=0,q=0;a.forEach((x,i)=>{e+=(x-b[i])**2;q+=b[i]*b[i]});return Math.sqrt(e/q)}});
const run=async()=>{await p.click('#waveRun');await p.waitForFunction(()=>$('waveProgress').hidden);return status()},picture=()=>p.evaluate(()=>[...$('waveLab').querySelectorAll('canvas')].map(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;return Array.from(d.filter((_,i)=>i%41===0))}).flat());
await idle();await set({lx:2400});await idle();await p.evaluate(()=>$('wsWave').click());await p.waitForTimeout(400);
await set({waveFreq:5,waveRecord:.6,waveSide:100,waveShots:3,waveStep:200,waveDevice:'Automatic'});assert.doesNotMatch(await p.textContent('#wavePlanText'),/GPU/);
for(const [name,form,kind,shots] of [['acoustic',{},'acoustic',3],['elastic',{wavePhysics:'elastic',waveFreq:3,waveRecord:.25,waveShots:1},'elastic',1],['point source',{wavePhysics:'acoustic',waveShape:'point',waveFreq:5,waveRecord:.6,waveShots:2},'acoustic',12],['elastic point source',{wavePhysics:'elastic',waveFreq:3,waveRecord:.1,waveShots:1},'elastic',0],['zero offset',{waveShape:'line',wavePhysics:'acoustic',waveShots:1,waveMode:'zero',waveFreq:4,waveRecord:.6},'acoustic',1]]){
  await set({...form,waveDevice:'CPU'});assert.doesNotMatch(await run(),/GPU/);const a=await picture();
 await set({waveDevice:'GPU'});assert.match(await p.textContent('#wavePlanText'),/on the GPU/);assert.match(await run(),/ \/ GPU/);const b=await picture(),last=await p.evaluate(()=>{const r=gpuRuns.at(-1);return [r.kind,r.shots]});
 if(shots)assert.deepEqual(last,[kind,shots]);else assert(last[0]===kind&&last[1]>4);const off=a.filter((v,i)=>Math.abs(v-b[i])>3).length/a.length;console.log(name.padEnd(14),'picture samples that differ:',(100*off).toFixed(3)+' %');assert(a.length===b.length&&off<.002,name+' '+off);
}
// Cancel, then a GPU without memory.
await set({waveMode:'shot',waveShots:12,waveStep:100,waveFreq:12,waveRecord:2});await p.click('#waveRun');await p.waitForFunction(()=>/% on the GPU/.test($('waveStatus').textContent));await p.click('#waveRun');assert.match(await status(),/Cancelled/);await p.waitForTimeout(500);
await p.evaluate(()=>{window.keep=GPUDevice.prototype.createBuffer;GPUDevice.prototype.createBuffer=()=>{throw Error('No memory')}});await set({waveShots:1,waveFreq:5,waveRecord:.5});assert.match(await run(),/GPU not used: No memory/);await p.evaluate(()=>{GPUDevice.prototype.createBuffer=keep;$('waveLab').close()});
assert.deepEqual(errors,[]);await browser.close();console.log('2D GPU windows passed');

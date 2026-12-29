// GPU in the 3D window: same record and image as the CPU, stop, and a GPU that fails. Uses a software adapter without a GPU.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch({args:['--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader','--enable-features=Vulkan']}),p=await browser.newPage({storageState:{cookies:[],origins:[{origin:'http://localhost',localStorage:[{name:'studio-results-main',value:'off'}]}]},viewport:{width:1600,height:950}}),errors=[];
p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(90000);await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/');
const idle=async()=>{await p.waitForTimeout(300);await p.waitForFunction(()=>D&&!busy&&!liveDirty)},set=v=>p.evaluate(v=>{for(const [k,x] of Object.entries(v)){$(k).value=x;for(const t of ['input','change'])$(k).dispatchEvent(new Event(t,{bubbles:true}))}},v),press=async id=>{await p.click('#'+id);await p.waitForFunction(()=>$('w3Stop').hidden)},status=()=>p.textContent('#w3Status');
if(!await p.evaluate(async()=>!!await navigator.gpu?.requestAdapter())){assert(!process.env.REQUIRE_WEBGPU,'WebGPU is required');console.log('No WebGPU adapter, GPU window test skipped');await browser.close();process.exit(0)}
await idle();await set({dim:'3D',lx:500,ly:500,dx:25,dy:25,structure:'Dome',relief:100,noise:0,water:0});await idle();await p.evaluate(()=>studioWaveVolume.open());
await p.waitForTimeout(500);await set({w3Freq:7,w3Record:.4,w3Accuracy:'Fast',w3Depth:500,w3GX:50,w3GY:50,w3SZ:30,w3RZ:30,w3NX:2,w3DX:200,w3Device:'CPU'});
await press('w3Run');await press('w3Migrate');await p.evaluate(()=>{window.cpuImage=studioWaveVolume.image.num.slice();window.cpuRecord=studioWaveVolume.result.records[0].slice()});
// The same survey and image on the GPU.
await set({w3Device:'GPU'});assert.match(await p.textContent('#w3Plan'),/on the GPU/);await press('w3Run');assert.match(await status(),/on the GPU\.$/);await press('w3Migrate');assert.match(await status(),/2 shots in .* on the GPU\.$/);
const same=await p.evaluate(()=>{const f=(a,b)=>{let e=0,q=0;a.forEach((x,i)=>{e+=(x-b[i])**2;q+=b[i]*b[i]});return Math.sqrt(e/q)};return [f(studioWaveVolume.result.records[0],cpuRecord),f(studioWaveVolume.image.num,cpuImage),studioWaveVolume.live.frames.length]});console.log('GPU against CPU, record and image',same.slice(0,2).map(v=>v.toExponential(1)).join(', '));assert(same[0]<1e-3&&same[1]<1e-3&&same[2]>40,same.join());
// Stop on the GPU, then a GPU that fails: the run moves to the CPU and says so.
await p.click('#w3Migrate');await p.waitForFunction(()=>$('w3Progress').value>.02);await p.click('#w3Stop');assert.match(await status(),/^Stopped\./);await p.waitForTimeout(400);
await p.evaluate(()=>{GPUDevice.prototype.createBuffer=()=>{throw Error('No memory')}});await set({w3NX:1});await press('w3Run');assert.match(await status(),/^3D shot with .* GPU not used: No memory\.$/);
assert.deepEqual(errors,[]);await browser.close();console.log('3D GPU window passed');

// Exploding reflectors and reverse time migration on the GPU against the CPU.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch({args:['--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader','--enable-features=Vulkan']}),p=await browser.newPage({viewport:{width:1500,height:950}}),errors=[];
p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(60000);await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/');
if(!await p.evaluate(async()=>!!await navigator.gpu?.requestAdapter())){assert(!process.env.REQUIRE_WEBGPU,'WebGPU is required');console.log('No WebGPU adapter, GPU window test skipped');await browser.close();process.exit(0)}
const idle=async()=>{await p.waitForTimeout(400);await p.waitForFunction(()=>D&&!busy&&!liveDirty)},set=v=>p.evaluate(v=>{for(const [k,x] of Object.entries(v)){$(k).value=x;for(const t of ['input','change'])$(k).dispatchEvent(new Event(t,{bubbles:true}))}},v);
// Every solver call of a run is caught where its results leave the engine.
await p.evaluate(()=>{const take=waveGPURun;window.gpuRuns=[];waveGPURun=async(...a)=>{const r=await take(...a);gpuRuns.push({kind:a[0],shots:a[3].length,firsts:r.results.map(q=>q.traces||q.image)});return r};window.far=(a,b)=>{let e=0,q=0;a.forEach((x,i)=>{e+=(x-b[i])**2;q+=b[i]*b[i]});return Math.sqrt(e/q)}});
await idle();await set({lx:1000,ns:200,freq:5,noise:0});await idle();
// Exploding reflectors followed by reverse time migration, both steps on the GPU.
const method=await p.evaluate(async()=>{
 const go=async o=>{for(const [k,v] of Object.entries(o)){$(k).value=v;$(k).dispatchEvent(new Event('input',{bubbles:true}));$(k).dispatchEvent(new Event('change',{bubbles:true}))}clearTimeout(liveTimer);await generate();return D.arr.slice()};
 const a=await go({modelMethod:'ermmig',engineBase:'erm',engineMigration:'rtm',freq:5,noise:0,engineBackend:'CPU'}),n=gpuRuns.length,b=await go({engineBackend:'GPU'});return {off:far(b,a),runs:gpuRuns.length-n,used:engineLast.backend,notes:engineLast.notes.join()};
});console.log('Exploding reflectors and migration',JSON.stringify(method));assert(method.off<2e-3&&method.runs===2&&method.used==='GPU',JSON.stringify(method));
assert.deepEqual(errors,[]);await browser.close();console.log('GPU modelling methods passed');

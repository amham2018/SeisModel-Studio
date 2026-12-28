// 3D elastic waves in the window: run, components, SEG-Y, and the message without a GPU. Uses a software adapter without a GPU.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch({args:['--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader','--enable-features=Vulkan']}),p=await browser.newPage({viewport:{width:1600,height:950}}),errors=[];
p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(100000);await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/');
const idle=async()=>{await p.waitForTimeout(300);await p.waitForFunction(()=>D&&!busy&&!liveDirty)},set=v=>p.evaluate(v=>{for(const [k,x] of Object.entries(v)){$(k).value=x;for(const t of ['input','change'])$(k).dispatchEvent(new Event(t,{bubbles:true}))}},v),status=()=>p.textContent('#w3Status');
if(!await p.evaluate(async()=>!!await navigator.gpu?.requestAdapter())){assert(!process.env.REQUIRE_WEBGPU,'WebGPU is required');console.log('No WebGPU adapter, elastic window test skipped');await browser.close();process.exit(0)}
await idle();await set({dim:'3D',lx:400,ly:400,dx:25,dy:25,structure:'Dome',relief:60,noise:0,water:0});await idle();await p.evaluate(()=>studioWaveVolume.open());await p.waitForTimeout(400);
assert(await p.isHidden('#w3Source'));await set({w3Physics:'elastic'});assert(await p.isVisible('#w3Source'));assert.match(await status(),/GPU/);assert(await p.isDisabled('#w3Run'));
await set({w3Device:'GPU',w3Source:'force',w3Freq:4,w3Record:.4,w3Accuracy:'Fast',w3Depth:400,w3GX:50,w3GY:50,w3SZ:0,w3RZ:0});assert.match(await p.textContent('#w3Plan'),/on the GPU/);
await p.click('#w3Run');await p.waitForFunction(()=>$('w3Stop').hidden);assert.match(await status(),/^Elastic 3D shot .* on the GPU\.$/);
const r=await p.evaluate(()=>{const {s,records}=studioWaveVolume.result,a=records[0],n=a.length/4,at=c=>a.subarray(c*n,(c+1)*n),power=c=>Math.sqrt(at(c).reduce((e,v)=>e+v*v,0)),m=s.rx.length,q=s.ry.length,ns=s.plan.ns;
 // On the line through the shot along X nothing moves across it when the dome is symmetric.
 return {parts:s.parts,length:a.length,want:4*s.live[0].length*ns,power:[0,1,2,3].map(power),z:s.shots[0].z,frames:studioWaveVolume.live.frames.length,image:$('w3Image').hidden,box:$('w3PartBox').hidden,m,q}});console.log(JSON.stringify(r));
assert(r.parts===4&&r.length===r.want&&r.z===0&&r.frames>30&&r.image&&!r.box);assert(r.power[1]>0&&r.power[2]>0&&r.power[3]>0&&Math.abs(r.power[2]/r.power[3]-1)<.3);
const shot=()=>p.evaluate(()=>$('w3InX').toDataURL()),one=await shot();await set({w3Part:1});const two=await shot();await set({w3Part:2});assert(one!==two&&two!==await shot());
const [file]=await Promise.all([p.waitForEvent('download'),p.click('#w3Segy')]);assert.equal(file.suggestedFilename(),'wave3d_shot_x.sgy');
if(process.env.SHOT){await set({w3Part:1,w3Frame:24});await p.locator('#waveVolume').screenshot({path:process.env.SHOT})}
// VTI and TTI rock change the elastic record. An acoustic TTI shot runs on the GPU as well.
const keep=await p.evaluate(()=>{window.before=studioWaveVolume.result.records[0].slice();return true}),again=async(mode,more)=>{await p.click('#w3Close');await set({anisoMode:mode,anisoSource:'Uniform',anisoEps:.2,anisoDelta:.08});await idle();await p.evaluate(()=>studioWaveVolume.open());await set({w3Device:'GPU',w3Freq:4,w3Record:.4,w3Accuracy:'Fast',w3Depth:400,w3GX:50,w3GY:50,w3SZ:0,w3RZ:0,...more});await p.click('#w3Run');await p.waitForFunction(()=>$('w3Stop').hidden);return status()};
assert(keep);assert.match(await again('VTI',{w3Physics:'elastic',w3Source:'force'}),/^Elastic 3D shot .* on the GPU\.$/);const change=await p.evaluate(()=>{const a=studioWaveVolume.result.records[0];if(a.length!==before.length)return -1;let e=0,q=0;a.forEach((v,i)=>{e+=(v-before[i])**2;q+=v*v});return Math.sqrt(e/q)});console.log('VTI against isotropic',change);assert(change>.02&&change<2);
await p.evaluate(()=>{window.before=studioWaveVolume.result.records[0].slice()});await set({anisoTiltMode:'Constant',anisoTilt:40});assert.match(await again('TTI',{w3Physics:'elastic',w3Source:'force',w3Free:'on'}),/^Elastic 3D shot .* on the GPU\.$/);const lean=await p.evaluate(()=>{const {s,records:[a]}=studioWaveVolume.result;let e=0,q=0;a.forEach((v,i)=>{e+=(v-before[i])**2;q+=v*v});return [s.plan.dt>0&&s.tilt,Math.sqrt(e/q),a.every(Number.isFinite)]});console.log('TTI against VTI',lean);assert(lean[0]&&lean[1]>.01&&lean[1]<2&&lean[2]);
{const [f]=await Promise.all([p.waitForEvent('download'),p.click('#w3Segy')]);assert.match((await readFile(await f.path())).subarray(0,3200).toString('latin1'),/3D TTI ELASTIC/)}
assert.match(await again('TTI',{w3Physics:'acoustic',w3Free:'on'}),/^3D shot .* on the GPU\.$/);
await set({w3Mode:'zero'});assert(await p.isHidden('#w3Physics'));assert.deepEqual(errors,[]);await browser.close();console.log('3D elastic window passed');

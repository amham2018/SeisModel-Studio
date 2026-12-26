import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
const engine=await readFile(new URL('../src/dem-engine.js',import.meta.url),'utf8');
const server=createServer((req,res)=>{res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>GPU DEM test</title>');});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const hardware=process.env.HARDWARE_WEBGPU==='1';
let browser;
try{
 browser=await chromium.launch({headless:true,args:hardware?['--enable-unsafe-webgpu']:['--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage();
 await page.goto('http://127.0.0.1:'+server.address().port);await page.evaluate(()=>window.studioShell?.parameters(true));
 await page.addScriptTag({content:engine});
 const result=await page.evaluate(async hardware=>{
  const adapter=await navigator.gpu?.requestAdapter();
  if(!adapter)return {status:'skipped',reason:'No WebGPU adapter'};
  const info=adapter.info||{};if(hardware&&(info.isFallbackAdapter!==false||/swiftshader|llvmpipe|software|lavapipe/i.test([info.vendor,info.architecture,info.device,info.description].join(' '))))throw Error('Physical adapter not established');const device=await adapter.requestDevice();
  const buffers=[];
  try{
   const p={cols:4,rows:4,steps:20,seed:42,radius:1,density:2200,kn:1e6,kt:4e5,kb:5e5,friction:.5,strength:.01,damping:.1,gravity:9.81,extension:.01,dt:.0001};
   const s=dem48Init(p,[[2,2500,2.2,1400]]),n=s.particles.length,q=dem83Pack(s),U=GPUBufferUsage;
   const make=(size,usage,data)=>{const b=device.createBuffer({size,usage});buffers.push(b);if(data)device.queue.writeBuffer(b,0,data);return b;};
   const storage=U.STORAGE|U.COPY_SRC|U.COPY_DST;
   const param=make(80,U.UNIFORM|U.COPY_DST),pos=[make(n*16,storage,q.a),make(n*16,storage)],hist=make(n*n*4,storage),rest=make(n*n*4,storage,q.rest),broken=make(n*4,storage),read=make(n*16+n*4,U.MAP_READ|U.COPY_DST);
   device.pushErrorScope('validation');
   const module=device.createShaderModule({code:dem83Shader});
   const errors=(await module.getCompilationInfo()).messages.filter(m=>m.type==='error');if(errors.length)throw Error(errors.map(m=>m.message).join('; '));
   const pipe=await device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'main'}});
   let densePositions,denseCounts;
   for(let step=0;step<4;step++){
    device.queue.writeBuffer(param,0,dem83Params(s,step));
    const parity=step%2,bind=device.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:[param,pos[parity],pos[1-parity],hist,rest,broken].map((buffer,binding)=>({binding,resource:{buffer}}))});
    const enc=device.createCommandEncoder(),pass=enc.beginComputePass();pass.setPipeline(pipe);pass.setBindGroup(0,bind);pass.dispatchWorkgroups(Math.ceil(n/64));pass.end();
    enc.copyBufferToBuffer(pos[1-parity],0,read,0,n*16);enc.copyBufferToBuffer(broken,0,read,n*16,n*4);device.queue.submit([enc.finish()]);
    await read.mapAsync(GPUMapMode.READ);const bytes=read.getMappedRange().slice(0);read.unmap();
    dem48Step(s);const a=new Float32Array(bytes,0,n*4),counts=new Uint32Array(bytes,n*16,n);
    densePositions=a.slice();denseCounts=counts.slice();
    for(let i=0;i<n;i++){const b=s.particles[i],e=Math.hypot(a[4*i]-b.x,a[4*i+1]-b.z),v=Math.hypot(a[4*i+2]-b.vx,a[4*i+3]-b.vz);if(!(e<=1e-4&&v<=1&&counts[i]===b.broken))throw Error('GPU parity failed at step '+step+' particle '+i);}
   }
   // Exercise the production runner on the CI adapter, including actual device
   // destruction and recreation. The test-only adapter proxy permits software;
   // the application continues to reject fallback adapters.
   const layers=[[2,2500,2.2,1400]],gpu=navigator.gpu,original=gpu.requestAdapter;
   const wrapped=async options=>{const a=await original.call(gpu,options);if(!a)return a;return {info:{isFallbackAdapter:false},requestDevice:opts=>a.requestDevice(opts)};};
   let restart;
   try{
    if(!hardware)Object.defineProperty(gpu,'requestAdapter',{configurable:true,value:wrapped});
    const started=performance.now();const whole=await dem83Run(p,layers);const baselineMs=performance.now()-started;
    let stop=false;
    const partial=await dem83Run(p,layers,state=>{if(state.step>=4)stop=true;},()=>stop);
    if(partial.step!==4)throw Error('Checkpoint test did not stop at step 4');
    if(densePositions.some((v,i)=>v!==partial.gpuCheckpoint.positions[i])||denseCounts.some((v,i)=>v!==partial.gpuCheckpoint.counts[i]))throw Error('Indexed GPU differs from dense GPU at step 4');
    const resumed=await dem83Run(p,layers,()=>{},()=>false,partial.gpuCheckpoint);
    if(resumed.step!==p.steps)throw Error('Restart did not complete');
    restart={baselineMs,splitStep:partial.step,finalStep:resumed.step,historyNonzero:partial.gpuCheckpoint.history.some(v=>v!==0)};
    for(const key of ['positions','history','rest','counts']){
     const a=whole.gpuCheckpoint[key],b=resumed.gpuCheckpoint[key];if(a.length!==b.length||a.some((v,i)=>v!==b[i]))throw Error('GPU restart equivalence failed: '+key);
    }
    restart.status='passed';restart.indexedDenseParity='exact at step 4';
    // Multiword masks, hash collisions, and previously broken bonds.
    const scenarios=[];
    for(const model of [{...p,cols:9,rows:8,steps:32,extension:.04,strength:.0001},{...p,cols:17,rows:9,steps:32,extension:.08,strength:.0001}]){
      const initial=dem48Init(model,layers),packed=dem83Pack(initial),N=initial.particles.length;
      const init={schema:'seismodel-dem-gpu/1',model:JSON.stringify([initial.p,initial.particles.map(q=>[q.vp,q.vs,q.rho,q.lith])]),step:4,positions:packed.a,counts:new Uint32Array(N),rest:packed.rest,history:new Float32Array(N*N)};
      const b=initial.bonds[0];init.rest[b.i*N+b.j]*=-1;init.rest[b.j*N+b.i]*=-1;init.counts[b.i]++;init.counts[b.j]++;
      const started=performance.now();const direct=await dem83Run(model,layers,()=>{},()=>false,init);const elapsedMs=performance.now()-started;
      let pause=false;const part=await dem83Run(model,layers,state=>{if(state.step>=16)pause=true;},()=>pause,init);
      if(part.step!==16)throw Error('Multiword checkpoint did not stop at step 16');
      const again=await dem83Run(model,layers,()=>{},()=>false,dem84GPUDecode(dem84GPUEncode(part.gpuCheckpoint),initial));
      for(const key of ['positions','history','rest','counts'])if(direct.gpuCheckpoint[key].some((v,i)=>v!==again.gpuCheckpoint[key][i]))throw Error('Multiword restart mismatch: '+key);
      if(again.broken<1)throw Error('Broken bond was lost');
      scenarios.push({elapsedMs,particles:N,splitStep:16,finalStep:again.step,broken:again.broken,exact:true});
    }
    restart.scenarios=scenarios;

   }finally{delete gpu.requestAdapter;}
   const err=await device.popErrorScope();if(err)throw Error(err.message);
   return {status:'passed',steps:4,restart,adapter:{vendor:info.vendor,architecture:info.architecture,device:info.device,description:info.description,isFallbackAdapter:info.isFallbackAdapter},hardwareValidated:hardware,mode:hardware?'hardware-requested':'software-requested'};
  }finally{for(const b of buffers)b.destroy();device.destroy();}
 },hardware);
 await mkdir('test-output',{recursive:true});await writeFile('test-output/dem-webgpu.json',JSON.stringify(result,null,2));console.log('WebGPU DEM:',result);
 if(hardware||process.env.REQUIRE_WEBGPU==='1')assert.equal(result.status,'passed');
}finally{await browser?.close();await new Promise(r=>server.close(r));}

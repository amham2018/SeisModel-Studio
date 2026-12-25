// WebGPU version of waveSolve for exploding reflectors: same staggered grid, stencils and layers.
// Returns traces before time correction, or throws, and the caller then uses the CPU.
const engineGPUShader=`
struct U{S:u32,X:u32,Z:u32,N:u32,ns:u32,every:u32,lead:u32,sources:u32,receivers:u32,steps:u32,p0:u32,p1:u32,c:vec4f};
@group(0)@binding(0)var<uniform>u:U;
@group(0)@binding(1)var<storage,read_write>f:array<f32>;
@group(0)@binding(2)var<storage,read>m:array<f32>;
@group(0)@binding(3)var<storage,read>e:array<f32>;
@group(0)@binding(4)var<storage,read>si:array<vec2f>;
@group(0)@binding(5)var<storage,read>ri:array<vec2f>;
@group(0)@binding(6)var<storage,read_write>tr:array<f32>;
@group(0)@binding(7)var<storage,read_write>step:array<u32>;
fn dp(o:u32,k:u32,s:u32)->f32{return u.c.x*(f[o+k+s]-f[o+k])+u.c.y*(f[o+k+2*s]-f[o+k-s])+u.c.z*(f[o+k+3*s]-f[o+k-2*s])+u.c.w*(f[o+k+4*s]-f[o+k-3*s]);}
fn dm(o:u32,k:u32,s:u32)->f32{return u.c.x*(f[o+k]-f[o+k-s])+u.c.y*(f[o+k+s]-f[o+k-2*s])+u.c.z*(f[o+k+2*s]-f[o+k-3*s])+u.c.w*(f[o+k+3*s]-f[o+k-4*s]);}
@compute @workgroup_size(8,8)fn velocity(@builtin(global_invocation_id)g:vec3u){
 if(g.x>=u.X||g.y>=u.Z){return;}let k=(g.x+4)*u.S+g.y+4;let N=u.N;let X=u.X;let z=4*X;
 f[3*N+k]=e[X+g.x]*f[3*N+k]-e[3*X+g.x]*m[N+k]*dp(0,k,u.S);
 f[4*N+k]=e[z+u.Z+g.y]*f[4*N+k]-e[z+3*u.Z+g.y]*m[2*N+k]*dp(0,k,1);
}
@compute @workgroup_size(8,8)fn pressure(@builtin(global_invocation_id)g:vec3u){
 if(g.x>=u.X||g.y>=u.Z){return;}let k=(g.x+4)*u.S+g.y+4;let N=u.N;let X=u.X;let z=4*X;
 let a=e[g.x]*f[N+k]-e[2*X+g.x]*m[k]*dm(3*N,k,u.S);let b=e[z+g.y]*f[2*N+k]-e[z+2*u.Z+g.y]*m[k]*dm(4*N,k,1);
 f[N+k]=a;f[2*N+k]=b;f[k]=a+b;
}
@compute @workgroup_size(64)fn source(@builtin(global_invocation_id)g:vec3u){
 let i=g.x+g.y*65472;if(i>=u.sources){return;}let k=u32(si[i].x);let w=e[4*(u.X+u.Z)+step[0]]*si[i].y*.5;f[u.N+k]+=w;f[2*u.N+k]+=w;f[k]+=2*w;
}
@compute @workgroup_size(64)fn record(@builtin(global_invocation_id)g:vec3u){
 let t=step[0];if(g.x>=u.receivers||t<u.lead||(t-u.lead)%u.every!=0){return;}var v=0.;for(var q=0u;q<8;q++){let r=ri[g.x*8+q];v+=r.y*f[u32(r.x)];}tr[g.x*u.ns+(t-u.lead)/u.every]=v;
}
@compute @workgroup_size(1)fn tick(){step[0]+=1;}`;
// Emulated adapters are far slower than the CPU engine. Automatic never picks one.
async function engineRealGPU(){
 const a=await navigator.gpu?.requestAdapter({powerPreference:'high-performance'}).catch(()=>null),i=a?.info||{};
 return !!a&&!(i.isFallbackAdapter||a.isFallbackAdapter||/swiftshader|llvmpipe|lavapipe|software/i.test([i.vendor,i.architecture,i.device,i.description].join(' ')));
}
async function engineGPUSolve(p,vp,rho,{reflect,receivers,signature,order=8},progress=()=>{},check=()=>{}){
 if(!navigator.gpu)throw Error('WebGPU is unavailable');const adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});if(!adapter)throw Error('No GPU adapter');
 const {nx,nz,h,dt,every,ns,nt,lead}=p,n=p.pmlCells||20,X=nx+2*n,Z=nz+2*n,S=Z+8,N=(X+8)*S,need=N*20,limits=adapter.limits;
 // Indices travel as 32-bit floats, which are exact up to 2^24.
 if(N>=16777216||need>limits.maxStorageBufferBindingSize||need>limits.maxBufferSize||limits.maxStorageBuffersPerShaderStage<7)throw Error('This grid exceeds the limits of the GPU');
 const device=await adapter.requestDevice({requiredLimits:{maxStorageBufferBindingSize:limits.maxStorageBufferBindingSize,maxBufferSize:limits.maxBufferSize}});let lost='';device.lost.then(i=>{lost=i.message||'GPU device lost';});
 try{
  const at=(i,j)=>(i+4)*S+j+4,m=new Float32Array(3*N),r=new Float32Array(N).fill(1);let vmax=0;
  for(let i=0;i<X;i++)for(let j=0;j<Z;j++){const q=Math.max(0,Math.min(nx-1,i-n))*nz+Math.max(0,Math.min(nz-1,j-n)),k=at(i,j);vmax=Math.max(vmax,vp[q]);m[k]=rho[q]*vp[q]*vp[q]*dt/h;r[k]=rho[q];}
  for(let i=0;i<X;i++)for(let j=0;j<Z;j++){const k=at(i,j);m[N+k]=2*dt/h/(r[k]+(i<X-1?r[k+S]:r[k]));m[2*N+k]=2*dt/h/(r[k]+(j<Z-1?r[k+1]:r[k]));}
  const d0=3*vmax*Math.log(1e6)/(2*n*h),e=new Float32Array(4*(X+Z)+nt+1),taper=(count,o)=>{for(let s=0;s<2;s++)for(let i=0;i<count;i++){const x=i+s/2,u=Math.max((n-x)/n,(x-(count-1-n))/n,0),d=d0*u*u*dt;e[o+s*count+i]=Math.exp(-d);e[o+(2+s)*count+i]=Math.exp(-d/2);}};taper(X,0);taper(Z,4*X);e.set(signature,4*(X+Z));
  const source=[];for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const R=reflect[i*nz+j];if(R){const k=at(i+n,j+n);source.push(k,m[k]*2*R/(r[k]*vp[i*nz+j]));}}
  const list=waveReceivers(receivers,0,nx,nz,0),ri=new Float32Array(list.length*16);list.forEach((a,i)=>a.taps.forEach(([x,w],q)=>{if(x>=-4-n&&x<nx+n+4){ri[(i*8+q)*2]=at(x+n,a.z+n);ri[(i*8+q)*2+1]=w;}}));
  const B=GPUBufferUsage,make=(data,usage=B.STORAGE)=>{const size=typeof data==='number'?data:data.byteLength,b=device.createBuffer({size:Math.max(16,size),usage:usage|B.COPY_DST|B.COPY_SRC});if(typeof data!=='number')device.queue.writeBuffer(b,0,data);return b;};
  const head=new ArrayBuffer(64),v=new Uint32Array(head);v.set([S,X,Z,N,ns,every,lead,source.length/2,list.length,nt]);new Float32Array(head).set({2:[1,0,0,0],4:[9/8,-1/24,0,0],8:[1225/1024,-245/3072,49/5120,-5/7168]}[order],12);
  device.pushErrorScope('validation');device.pushErrorScope('out-of-memory');
  const traces=make(list.length*ns*4),buffers=[make(new Uint8Array(head),B.UNIFORM),make(need),make(m),make(e),make(Float32Array.from(source)),make(ri),traces,make(new Uint32Array([0]))],read=device.createBuffer({size:list.length*ns*4,usage:B.MAP_READ|B.COPY_DST});
  const layout=device.createBindGroupLayout({entries:['uniform','storage','read-only-storage','read-only-storage','read-only-storage','read-only-storage','storage','storage'].map((type,binding)=>({binding,visibility:GPUShaderStage.COMPUTE,buffer:{type}}))}),module=device.createShaderModule({code:engineGPUShader}),group=device.createBindGroup({layout,entries:buffers.map((buffer,binding)=>({binding,resource:{buffer}}))}),pipe=Object.fromEntries(await Promise.all(['velocity','pressure','source','record','tick'].map(async entryPoint=>[entryPoint,await device.createComputePipelineAsync({layout:device.createPipelineLayout({bindGroupLayouts:[layout]}),compute:{module,entryPoint}})])));
  const oom=await device.popErrorScope(),bad=await device.popErrorScope();if(oom||bad)throw Error((oom||bad).message);
  const gx=Math.ceil(X/8),gz=Math.ceil(Z/8),rows=Math.ceil(source.length/2/65472)||1,across=Math.ceil(Math.min(65472,source.length/2)/64),rec=Math.ceil(list.length/64);let block=8;
  for(let t=0;t<=nt;){
   const begin=performance.now(),encoder=device.createCommandEncoder(),pass=encoder.beginComputePass();pass.setBindGroup(0,group);
   for(let k=0;k<block&&t<=nt;k++,t++){
    if(t>=lead&&(t-lead)%every===0){pass.setPipeline(pipe.record);pass.dispatchWorkgroups(rec);}if(t===nt){t++;break;}
    pass.setPipeline(pipe.velocity);pass.dispatchWorkgroups(gx,gz);pass.setPipeline(pipe.pressure);pass.dispatchWorkgroups(gx,gz);
    if(signature[t]){pass.setPipeline(pipe.source);pass.dispatchWorkgroups(across,rows);}pass.setPipeline(pipe.tick);pass.dispatchWorkgroups(1);
   }
   pass.end();device.queue.submit([encoder.finish()]);await device.queue.onSubmittedWorkDone();check();if(lost)throw Error(lost);progress(Math.min(1,t/nt));
   // Batches of about 60 ms keep the browser responsive.
   const spent=performance.now()-begin;block=Math.max(1,Math.min(512,Math.round(block*Math.max(.5,Math.min(2,60/spent)))));
  }
  const encoder=device.createCommandEncoder();encoder.copyBufferToBuffer(traces,0,read,0,read.size);device.queue.submit([encoder.finish()]);await read.mapAsync(GPUMapMode.READ);const out=new Float32Array(read.getMappedRange().slice(0));read.unmap();
  if(!out.every(Number.isFinite))throw Error('GPU result is not finite');waveTimeCorrection(out,ns,p.sample,dt,p.freq*4);return {traces:out,bytes:buffers.reduce((s,b)=>s+b.size,read.size)};
 }finally{device.destroy();}
}

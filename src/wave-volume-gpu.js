// WebGPU version of the 3D engine in wave-volume.js: same grid, stencils, absorbing edges, free surface and imaging.
// One session keeps the model on the GPU and runs any number of shots through it.
const volumeGPULimits={cells:1e8,work:2e13},volumeGPUShader=`
struct U{X:u32,Y:u32,Z:u32,E:u32,S:u32,R:u32,free:u32,ns:u32,nx:u32,ny:u32,nz:u32,top:u32,sources:u32,receivers:u32,lead:u32,limit:u32,thin:vec4u,wide:vec4u,cut:vec4u,c1:vec4f,c2:vec4f};
struct T{a:vec4u,b:vec4u,amp:f32,frac:f32,now:f32,time:f32};
@group(0)@binding(0)var<uniform>u:U;
@group(0)@binding(1)var<storage,read_write>P:array<f32>;
@group(0)@binding(2)var<storage,read_write>vx:array<f32>;
@group(0)@binding(3)var<storage,read_write>vy:array<f32>;
@group(0)@binding(4)var<storage,read_write>vz:array<f32>;
@group(0)@binding(5)var<storage,read>r:array<f32>;
@group(0)@binding(6)var<storage,read>K:array<f32>;
@group(0)@binding(7)var<storage,read_write>mv:array<f32>;
@group(0)@binding(8)var<storage,read_write>mp:array<f32>;
@group(0)@binding(9)var<storage,read>e:array<f32>;
@group(0)@binding(10)var<storage,read>src:array<vec2u>;
@group(0)@binding(11)var<storage,read>rec:array<vec2u>;
@group(0)@binding(12)var<storage,read_write>tr:array<f32>;
@group(0)@binding(13)var<storage,read_write>peak:array<f32>;
@group(0)@binding(14)var<storage,read_write>when:array<f32>;
@group(0)@binding(15)var<storage,read_write>num:array<f32>;
@group(0)@binding(16)var<storage,read_write>movie:array<f32>;
@group(0)@binding(17)var<storage,read_write>out:array<f32>;
@group(1)@binding(0)var<uniform>t:T;
const C=vec4f(1225./1024.,-245./3072.,49./5120.,-5./7168.);
const NONE=0xffffffffu;
fn at(i:u32,j:u32,k:u32)->u32{return (i+4)*u.S+(j+4)*u.R+k+4;}
fn ahead(o:u32,s:u32)->f32{return dot(C,vec4f(P[o+s]-P[o],P[o+2*s]-P[o-s],P[o+3*s]-P[o-2*s],P[o+4*s]-P[o-3*s]));}
fn backX(o:u32)->f32{let s=u.S;return dot(C,vec4f(vx[o]-vx[o-s],vx[o+s]-vx[o-2*s],vx[o+2*s]-vx[o-3*s],vx[o+3*s]-vx[o-4*s]));}
fn backY(o:u32)->f32{let s=u.R;return dot(C,vec4f(vy[o]-vy[o-s],vy[o+s]-vy[o-2*s],vy[o+2*s]-vy[o-3*s],vy[o+3*s]-vy[o-4*s]));}
fn backZ(o:u32)->f32{return dot(C,vec4f(vz[o]-vz[o-1],vz[o+1]-vz[o-2],vz[o+2]-vz[o-3],vz[o+3]-vz[o-4]));}
// Place inside the two absorbing strips of an axis with n nodes.
fn slot(q:u32,n:u32)->u32{if(q<u.E){return q;}if(q+u.E+1>=n){return 2*u.E+1+q-n;}return NONE;}
fn placeX(s:u32,j:u32,k:u32)->u32{return (s*u.Y+j)*u.Z+k;}
fn placeY(i:u32,s:u32,k:u32)->u32{let w=2*u.E+1;return w*u.Y*u.Z+(i*w+s)*u.Z+k;}
fn placeZ(i:u32,j:u32,s:u32)->u32{let w=2*u.E+1;return w*(u.Y+u.X)*u.Z+(i*u.Y+j)*w+s;}
fn slotZ(k:u32)->u32{if(u.free==1&&k<u.E){return NONE;}return slot(k,u.Z);}
@compute @workgroup_size(16,4,4)fn velocity(@builtin(global_invocation_id)g:vec3u){
 let i=t.a.x+g.z;let j=t.a.y+g.y;let k=t.a.z+g.x;if(i>=t.b.x||j>=t.b.y||k>=t.b.z){return;}
 let o=at(i,j,k);var x=ahead(o,u.S);var y=ahead(o,u.R);var z=ahead(o,1);
 let a=slot(i,u.X);if(a!=NONE){let q=placeX(a,j,k);let m=e[3*u.X+i]*mv[q]+e[2*u.X+i]*x;mv[q]=m;x+=m;}
 let b=slot(j,u.Y);if(b!=NONE){let q=placeY(i,b,k);let f=4*u.X;let m=e[f+3*u.Y+j]*mv[q]+e[f+2*u.Y+j]*y;mv[q]=m;y+=m;}
 let c=slotZ(k);if(c!=NONE){let q=placeZ(i,j,c);let f=4*(u.X+u.Y);let m=e[f+3*u.Z+k]*mv[q]+e[f+2*u.Z+k]*z;mv[q]=m;z+=m;}
 let d=r[o];vx[o]-=u.c2.x/(d+r[o+u.S])*x;vy[o]-=u.c2.y/(d+r[o+u.R])*y;vz[o]-=u.c2.z/(d+r[o+1])*z;
}
@compute @workgroup_size(16,4,4)fn pressure(@builtin(global_invocation_id)g:vec3u){
 let i=t.a.x+g.z;let j=t.a.y+g.y;let k=t.a.z+g.x;if(i>=t.b.x||j>=t.b.y||k>=t.b.z){return;}
 let o=at(i,j,k);var x=backX(o);var y=backY(o);var z=backZ(o);
 let a=slot(i,u.X);if(a!=NONE){let q=placeX(a,j,k);let m=e[u.X+i]*mp[q]+e[i]*x;mp[q]=m;x+=m;}
 let b=slot(j,u.Y);if(b!=NONE){let q=placeY(i,b,k);let f=4*u.X;let m=e[f+u.Y+j]*mp[q]+e[f+j]*y;mp[q]=m;y+=m;}
 let c=slotZ(k);if(c!=NONE){let q=placeZ(i,j,c);let f=4*(u.X+u.Y);let m=e[f+u.Z+k]*mp[q]+e[f+k]*z;mp[q]=m;z+=m;}
 P[o]-=K[o]*(u.c1.x*x+u.c1.y*y+u.c1.z*z);
}
@compute @workgroup_size(8,8)fn mirrorP(@builtin(global_invocation_id)g:vec3u){if(g.x>=u.Y||g.y>=u.X){return;}let o=at(g.y,g.x,0);P[o]=0;for(var q=1u;q<5;q++){P[o-q]=-P[o+q];}}
@compute @workgroup_size(8,8)fn mirrorV(@builtin(global_invocation_id)g:vec3u){if(g.x>=u.Y||g.y>=u.X){return;}let o=at(g.y,g.x,0);for(var q=1u;q<5;q++){vz[o-q]=vz[o+q-1];}}
@compute @workgroup_size(64)fn source(@builtin(global_invocation_id)g:vec3u){let q=g.x+g.y*4194240;if(q>=u.sources){return;}P[src[q].x]+=bitcast<f32>(src[q].y)*t.amp;}
@compute @workgroup_size(64)fn record(@builtin(global_invocation_id)g:vec3u){let q=g.x+g.y*4194240;if(q>=u.receivers){return;}tr[q*u.ns+t.a.w]=P[rec[q].x];}
// Records played backwards, between their samples.
@compute @workgroup_size(64)fn inject(@builtin(global_invocation_id)g:vec3u){
 let q=g.x+g.y*4194240;if(q>=u.receivers){return;}let o=q*u.ns+t.a.w;let a=tr[o-1];let b=tr[o];let c=tr[o+1];let d=tr[o+2];let f=t.frac;
 P[rec[q].x]+=bitcast<f32>(rec[q].y)*(b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a))));
}
@compute @workgroup_size(16,4,4)fn strongest(@builtin(global_invocation_id)g:vec3u){
 let i=t.a.x+g.z;let j=t.a.y+g.y;let k=t.a.z+g.x;if(i>=t.b.x||j>=t.b.y||k>=t.b.z){return;}
 let o=at(i,j,k);let p=P[o];if(abs(p)>abs(peak[o])){peak[o]=p;when[o]=t.now;}
}
@compute @workgroup_size(16,4,4)fn gather(@builtin(global_invocation_id)g:vec3u){
 if(g.z>=u.nx||g.y>=u.ny||g.x>=u.nz){return;}let o=at(g.z+u.E,g.y+u.E,g.x+u.top);if(when[o]==t.now){num[o]=P[o]*peak[o];}
}
@compute @workgroup_size(16,4,4)fn pack(@builtin(global_invocation_id)g:vec3u){
 if(g.z>=u.nx||g.y>=u.ny||g.x>=u.nz){return;}let o=at(g.z+u.E,g.y+u.E,g.x+u.top);let q=(g.z*u.ny+g.y)*u.nz+g.x;let n=u.nx*u.ny*u.nz;
 let w=when[o]-f32(u.lead);let lit=w>=1&&w<=f32(u.limit);out[q]=select(0.,num[o],lit);out[n+q]=select(0.,peak[o]*peak[o],lit);
}
// Three planes of one movie frame: XZ, XY and YZ.
@compute @workgroup_size(8,8)fn film(@builtin(global_invocation_id)g:vec3u){
 let w=u.wide;let f=t.b.w*(w.x*w.z+w.x*w.y+w.y*w.z);let a=g.y;let b=g.x;
 if(a<w.x&&b<w.z){movie[f+a*w.z+b]=P[at(a*u.thin.x+u.E,u.cut.y+u.E,b*u.thin.z+u.top)];}
 if(a<w.x&&b<w.y){movie[f+w.x*w.z+a*w.y+b]=P[at(a*u.thin.x+u.E,b*u.thin.y+u.E,u.cut.z+u.top)];}
 if(a<w.y&&b<w.z){movie[f+w.x*w.z+w.x*w.y+a*w.z+b]=P[at(u.cut.x+u.E,a*u.thin.y+u.E,b*u.thin.z+u.top)];}
}`;
// Bindings of every stage. A stage may use eight storage buffers on any adapter.
const volumeGPUStages={velocity:[0,1,2,3,4,5,7,9],pressure:[0,1,2,3,4,6,8,9],mirrorP:[0,1],mirrorV:[0,4],source:[0,1,10],record:[0,1,11,12],inject:[0,1,11,12],strongest:[0,1,13,14],gather:[0,1,13,14,15],pack:[0,13,14,15,17],film:[0,1,16]};

// Pipelines of one shader. fixed: bindings that are only read.
async function volumeGPUCompile({device,step},code,stages,fixed){
 const module=device.createShaderModule({code}),out={};
 await Promise.all(Object.entries(stages).map(async([name,list])=>{const layout=device.createBindGroupLayout({entries:list.map(b=>({binding:b,visibility:GPUShaderStage.COMPUTE,buffer:{type:!b?'uniform':fixed.includes(b)?'read-only-storage':'storage'}}))});out[name]={layout,pipeline:await device.createComputePipelineAsync({layout:device.createPipelineLayout({bindGroupLayouts:[layout,step]}),compute:{module,entryPoint:name}})}}));
 return out;
}
async function volumeGPUOpen(){
 if(!navigator.gpu)throw Error('This browser has no WebGPU');const adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});if(!adapter)throw Error('No GPU was found');
 const {maxStorageBufferBindingSize:binding,maxBufferSize:size}=adapter.limits,device=await adapter.requestDevice({requiredLimits:{maxStorageBufferBindingSize:binding,maxBufferSize:size}}),V=GPUShaderStage.COMPUTE,gpu={device,lost:'',most:Math.min(binding,size),stages:{}};
 device.lost.then(i=>{gpu.lost=i.message||'The GPU was reset'});
 gpu.step=device.createBindGroupLayout({entries:[{binding:0,visibility:V,buffer:{type:'uniform',hasDynamicOffset:true}}]});
 gpu.stages=await volumeGPUCompile(gpu,volumeGPUShader,volumeGPUStages,[5,6,9,10,11]);
 return gpu;
}
// Relaxing stresses, see fade3 in volume-kernel.c. past holds three memories per stress and the loss behind them.
const volumeFadeShader=`fn fade(o:u32,n:u32,p:f32,d:f32,r:f32)->f32{var q=p+d;let N=u.more.x;for(var l=0u;l<3;l++){let i=(n+l)*N+o;let m=past[i];let v=u.decay[l]*m+u.gain[l]*r;past[i]=v;q-=.5*(m+v);}return q;}
`;
function volumeGPUFading(code,stages,{aniso=false}={}){
 const swap=(a,b)=>{if(!code.includes(a))throw Error('Shader changed: '+a);code=code.replace(a,()=>b)},n=aniso?6:3;
 swap(aniso?'more:vec4u}':'c2:vec4f}',(aniso?'more:vec4u':'c2:vec4f,soft:vec4f,more:vec4u')+',decay:vec4f,gain:vec4f}');swap('@group(1)','@group(0)@binding(18)var<storage,read_write>past:array<f32>;\n@group(1)');swap('fn slot(',volumeFadeShader+'fn slot(');
 if(aniso)swap('P[N+o]-=E*l+G*n;P[o]-=G*l+K*n;','let loss=past[6*N+o];let v1=-(E*l+G*n);let v2=-(G*l+K*n);if(loss==0){P[N+o]+=v1;P[o]+=v2;return;}P[N+o]=fade(o,0,P[N+o],v1,loss*v1);P[o]=fade(o,3,P[o],v2,loss*v2);');
 else swap('P[o]-=K[o]*(u.c1.x*x+u.c1.y*y+u.c1.z*z);','let v=-K[o]*(u.c1.x*x+u.c1.y*y+u.c1.z*z);let loss=past[3*u.more.x+o];if(loss==0){P[o]+=v;return;}P[o]=fade(o,0,P[o],v,loss*v);');
 swap('P[src[q].x]+=bitcast<f32>(src[q].y)*t.amp;',`let k=src[q].x;let N=u.more.x;let o=k%N;let v=bitcast<f32>(src[q].y)*t.amp;let r=past[${n}*N+o]*v;P[k]+=v-.5*r*(u.gain.x+u.gain.y+u.gain.z);let first=${aniso?'3*(1-k/N)':'0u'};for(var l=0u;l<3;l++){past[(first+l)*N+o]+=u.gain[l]*r;}`);
 return [code,{...stages,pressure:[...stages.pressure,18],source:[...stages.source,18]}];
}
// Largest grid this GPU can hold, in cells with edges.
const volumeGPUCells=(gpu,aniso=false,lossy=false)=>Math.min(volumeGPULimits.cells,Math.floor(gpu.most/(lossy?aniso?28:16:aniso?20:8)));

// Buffers, transfers and the time loop, for one plan.
function volumeGPUTools(gpu,p){
 const {device}=gpu,{nx,ny,nz,X,Y,Z,dt,hx,hy,hz}=p,E=(X-nx)/2,top=p.free?0:E,B=GPUBufferUsage,all=[];
 const make=(size,usage=B.STORAGE|B.COPY_DST|B.COPY_SRC)=>{const b=device.createBuffer({size:Math.max(16,Math.ceil(size/4)*4),usage});all.push(b);return b},free1=b=>{b.destroy();all.splice(all.indexOf(b),1)},put=(b,a)=>{for(let o=0;o<a.byteLength;o+=67108864)device.queue.writeBuffer(b,o,a.buffer,a.byteOffset+o,Math.min(67108864,a.byteLength-o))};
 const close=()=>{for(const b of all)b.destroy();all.length=0};
 const alive=async work=>{device.pushErrorScope('validation');device.pushErrorScope('out-of-memory');let out;try{out=await work()}finally{const oom=await device.popErrorScope(),bad=await device.popErrorScope();if(oom||bad)throw Error(oom?'The GPU ran out of memory':bad.message)}return out};
 const fetch=async(b,size)=>{const read=make(size,B.MAP_READ|B.COPY_DST),c=device.createCommandEncoder();c.copyBufferToBuffer(b,0,read,0,size);device.queue.submit([c.finish()]);await read.mapAsync(GPUMapMode.READ);const out=new Float32Array(read.getMappedRange().slice(0));read.unmap();free1(read);return out};
 const wipe=list=>{const c=device.createCommandEncoder();for(const b of list)Array.isArray(b)?c.clearBuffer(b[0],0,b[1]):c.clearBuffer(b);device.queue.submit([c.finish()])};
 const steps=make(256*256,B.UNIFORM|B.COPY_DST),stepGroup=device.createBindGroup({layout:gpu.step,entries:[{binding:0,resource:{buffer:steps,size:48}}]});
 // Runs steps from..to in batches of about 60 ms, two in flight. wave(run, box) runs the wave step. plan(t) gives {box, sample, frame, amp, frac, now} and the stages before and after the wave step.
 let block=4;
 const march=async(from,to,stage,wave,plan,progress,check)=>{
  const data=new ArrayBuffer(256*256),ints=new Uint32Array(data),floats=new Float32Array(data);let waiting=null,last=performance.now();
  for(let t=from;t<to;){
   const c=device.createCommandEncoder(),pass=c.beginComputePass(),count=Math.min(block,to-t);
   for(let n=0;n<count;n++,t++){
    const s=plan(t),[i0,i1,j0,j1,k0,k1]=s.box||[0,X,0,Y,0,Z],o=n*64;ints.set([i0,j0,k0,s.sample||0,i1,j1,k1,s.frame||0],o);floats.set([s.amp||0,s.frac||0,s.now||0,0],o+8);pass.setBindGroup(1,stepGroup,[n*256]);
    const run=(name,...size)=>{const q=stage(name);pass.setPipeline(q.pipeline);pass.setBindGroup(0,q.group);pass.dispatchWorkgroups(...size)},line=n=>[Math.min(65535,Math.ceil(n/64)),Math.ceil(n/4194240)],box=[Math.ceil((k1-k0)/16),Math.ceil((j1-j0)/4),Math.ceil((i1-i0)/4)],go=list=>{for(const [name,size] of list)run(name,...(size==='box'?box:size==='model'?[Math.ceil(nz/16),Math.ceil(ny/4),Math.ceil(nx/4)]:Array.isArray(size)?size:line(size)))};
    go(s.before||[]);if(s.still)continue;
    wave(run,box,t);go(s.after||[]);
   }
   pass.end();device.queue.writeBuffer(steps,0,data,0,count*256);device.queue.submit([c.finish()]);const done=device.queue.onSubmittedWorkDone();if(waiting)await waiting;waiting=done;
   check();if(gpu.lost)throw Error(gpu.lost);progress(t);const now=performance.now(),spent=now-last;last=now;block=Math.max(1,Math.min(256,Math.round(block*Math.max(.5,Math.min(2,60/Math.max(1,spent))))));
  }
  await waiting;check();
 };
 // Nodes that the fastest wave of a shot has not reached yet are left out.
 const cone=vmax=>(shot,t)=>{if(!shot)return null;const f=(c,h,n)=>{const q=Math.ceil(vmax*t*dt/h)+12;return [Math.max(0,c-q),Math.min(n,c+q+1)]};return [...f(shot.x+E,hx,X),...f(shot.y+E,hy,Y),...f(shot.z+top,hz,Z)]};
 return {make,free1,put,close,alive,fetch,wipe,march,cone};
}
// vp, rho: whole model. zero: exploding reflectors. shot() and image() take the options of volumeSlab and volumeImageSlab and return the same.
async function volumeGPUSession(gpu,p,model,{zero=false}={}){
 const {vp,rho,loss=null}=model,lossy=!!loss,firm=c=>lossy?volumeFirm(p.fade,loss[c]):1,aniso=!!model.eps,tilt=aniso&&!!model.ax,{device}=gpu,{nx,ny,nz,X,Y,Z,dt,every,lead,ns,nt,freq,free,hx,hy,hz}=p,H=volumeLimits.halo,E=p.edge,L0=volumeLimits.edge,top=free?0:E,R=Z+2*H,S=(Y+2*H)*R,N=(X+2*H)*S,clamp=(v,n)=>v<0?0:v>=n?n-1:v,at=(i,j,k)=>(i+H)*S+(j+H)*R+k+H,W=2*L0+1,M=W*(Y*Z+X*Z+X*Y),B=GPUBufferUsage;
 if(Math.max(lossy?aniso?7*N:4*N:0,aniso?4*N:N,M+(tilt?W*X*Y:0))*4>gpu.most)throw Error('This grid is too large for the GPU');
 const kind=(aniso?'rock'+tilt:'plain')+lossy,[code,list]=(q=>lossy?volumeGPUFading(...q,{aniso}):q)(aniso?[volumeRockShader(tilt),volumeRockStages(tilt)]:[volumeGPUShader,volumeGPUStages]),stages=aniso||lossy?gpu[kind]||=await volumeGPUCompile(gpu,code,list,aniso?[3,5,9,10,11]:[5,6,9,10,11]):gpu.stages;
 const tools=volumeGPUTools(gpu,p),{make,free1,put,close,alive,fetch,wipe,march}=tools;
 try{return await alive(async()=>{
  const parts=aniso?[tilt?4:2,3,0,3]:[1,1,1,1],fields=parts.map(n=>make(n*N*4)),r=make((aniso?4:1)*N*4),K=make(aniso?16:N*4),lean=aniso?make(tilt?2*N*4:16):null,room=M+(tilt?W*X*Y:0),mv=make(room*4),mp=make(room*4),uniform=make(224,B.UNIFORM|B.COPY_DST),slots=aniso?6:3,past=lossy?make((slots+1)*N*4):null,rest=[...fields,mv,mp,...(lossy?[[past,slots*N*4]]:[])],slab=new Float32Array(S),bulk=new Float32Array(S),fading=new Float32Array(lossy?S:0);let vmax=0;
  // The model goes up plane by plane, with its halo. Near a shot anisotropy depends on its place, so each run sends that part again.
  const more=aniso?Array.from({length:4},()=>new Float32Array(S)):[],load=(from,to,near=null)=>{const rock=aniso?volumeRock(p,model,near):null;for(let i=from;i<to;i++){const mi=clamp(i-E,nx);let o=0;for(let j=-H;j<Y+H;j++){const q=(mi*ny+clamp(j-E,ny))*nz;for(let k=-H;k<Z+H;k++,o++){const c=q+clamp(k-top,nz),v=zero?vp[c]/2:vp[c],d=zero?2000/v/(tilt?volumeUpright(model,c):1):rho[c]*1000;if(!(v>0&&d>0&&v*d<1e9))throw Error('Invalid velocity or density.');const f=firm(c),s=lossy?v*Math.sqrt(f):v;if(s>vmax)vmax=s;slab[o]=d;bulk[o]=d*v*v*dt*f;if(lossy)fading[o]=loss[c];if(aniso){const g=rock(i,j,k,c),[a,b,x,y]=more;a[o]=bulk[o]*g[0];b[o]=bulk[o]*g[1];x[o]=g[2];y[o]=g[3];const e=s*Math.sqrt(g[0]);if(e>vmax)vmax=e}}}const put1=(b,n,a)=>device.queue.writeBuffer(b,(n*N+(i+H)*S)*4,a);put1(r,0,slab);if(lossy)put1(past,slots,fading);if(aniso){put1(r,1,bulk);put1(r,2,more[0]);put1(r,3,more[1]);if(tilt){put1(lean,0,more[2]);put1(lean,1,more[3])}}else put1(K,0,bulk)}};load(-H,X+H);let last=null;
  const around=shot=>{if(!aniso)return;const range=s=>[Math.max(-H,s.x+E-16),Math.min(X+H,s.x+E+17)];if(last)load(...range(last));last=shot;if(shot)load(...range(shot),shot)},both=list=>aniso?list.flatMap(([k,g,c,i,j,l])=>{const q=volumeRock(p,model,last)(i,j,l,c),a=Math.fround(q[0]),b=Math.fround(q[1]);return [[k,g],[N+k,g*(a+b)/(1+b)]]}):list;
  vmax=p.vmax||vmax;
  const edge=new Float32Array(4*(X+Y+Z)),taper=(o,count,h,start)=>{const d0=3*vmax*Math.log(1e5)/(2*L0*h);for(let s=0;s<2;s++)for(let q=0;q<count;q++){const x=q+s/2,u=Math.min(1,Math.max(start?(L0-x)/L0:0,(x-(count-1-L0))/L0,0)),d=d0*u*u,f=Math.PI*freq*(1-u),b=u?Math.exp(-(d+f)*dt):0;edge[o+(2*s+1)*count+q]=b;edge[o+2*s*count+q]=u?d/(d+f)*(b-1):0}};
  taper(0,X,hx,true);taper(4*X,Y,hy,true);taper(4*(X+Y),Z,hz,!free);const e=make(edge.byteLength);put(e,edge);
  const pairs=list=>{const a=new Uint32Array(Math.max(4,list.length*2)),f=new Float32Array(a.buffer);list.forEach(([k,g],i)=>{a[2*i]=k;f[2*i+1]=g});const b=make(a.byteLength);put(b,a);return b};
  const ricker=t=>(Math.PI*freq*(t+.5-lead)*dt)**2;
  const setup=(buffers,{sources=0,receivers=0,limit=0,thin=[1,1,1],wide=[1,1,1],cut=[0,0,0]})=>{
   const head=new ArrayBuffer(224),a=new Uint32Array(head);if(lossy)new Float32Array(head).set([...p.fade.decay,0,...p.fade.gain,0],44);a.set([X,Y,Z,E,S,R,free?1:0,ns,nx,ny,nz,top,sources,receivers,lead,limit,...thin,0,...wide,0,...cut,0]);new Float32Array(head).set([1/hx,1/hy,1/hz,0,2*dt/hx,2*dt/hy,2*dt/hz,0],28);new Float32Array(head)[31]=2*dt;new Float32Array(head).set([hx,hy,hz].map(h=>Math.sqrt(volumeLimits.calm[1])*Math.min(hx,hy,hz)/h),36);a.set([N,M],40);put(uniform,a);
   const b=[uniform,...(aniso?[fields[0],fields[1],lean,fields[3]]:fields),r,K,mv,mp,e,...buffers],groups={};b[18]=past;return name=>groups[name]||={pipeline:stages[name].pipeline,group:device.createBindGroup({layout:stages[name].layout,entries:list[name].map(binding=>({binding,resource:{buffer:b[binding]}}))})};
  };
  const lid=[Math.ceil(Y/8),Math.ceil(X/8)],wave=aniso?(run,box,t)=>{
   if(t%volumeLimits.calm[0]===0){run('curl',...box.map(n=>n+1));run('calm',...box)}if(free)run('mirrorP',...lid);if(tilt){run('lean',...box);if(free)run('mirrorA',...lid)}
   run('velocity',...box);if(free)run('mirrorV',...lid);if(tilt){run('along',...box);if(free)run('mirrorW',...lid)}run('pressure',...box);
  }:(run,box)=>{if(free)run('mirrorP',Math.ceil(Y/8),Math.ceil(X/8));run('velocity',...box);if(free)run('mirrorV',Math.ceil(Y/8),Math.ceil(X/8));run('pressure',...box)};
  const cone=tools.cone(vmax);
  const point=shot=>{const c=(shot.x*ny+shot.y)*nz+shot.z,q=[shot.x+E,shot.y+E,shot.z+top];return both([[at(...q),firm(c)*vp[c]**2*dt/(hx*hy*hz),c,...q]])};
  return {close,
   shot:({shot=null,receivers,receiverZ,frames=0,slices=null},send=()=>{},check=()=>{})=>alive(async()=>{
    around(shot);const list=shot?point(shot):[];
    if(!shot){const sum=new Map(),low=free?1:0;for(let i=0;i<X;i++)for(let j=0;j<Y;j++){const q=(clamp(i-E,nx)*ny+clamp(j-E,ny))*nz;for(let k=Math.max(1,low);k<nz;k++){const a=vp[q+k-1]*rho[q+k-1]*volumeUpright(model,q+k-1),b=vp[q+k]*rho[q+k]*volumeUpright(model,q+k);if(Math.abs(b-a)>1e-6*(a+b)){const g=(b-a)/(b+a)*dt/hz;for(let e=-2;e<2;e++){const n=k+e;if(n>=low&&n<nz){const o=at(i,j,n+top),old=sum.get(o)||[o,0,q+n,i,j,n+top];old[1]+=g*firm(q+n)*vp[q+n]*(e===-2||e===1?-1/16:9/16);sum.set(o,old)}}}}}for(const q of both([...sum.values()]))list.push(q)}
    const gap=frames&&slices?Math.max(1,Math.ceil((ns-1)/frames)):0,count=gap?Math.floor((ns-1)/gap)+1:0,thin=[nx,ny,nz].map(n=>Math.max(1,Math.ceil(n/256))),wide=[nx,ny,nz].map((n,i)=>Math.ceil(n/thin[i])),[wx,wy,wz]=wide,size=wx*wz+wx*wy+wy*wz;
    const own=[pairs(list),pairs(receivers.map(([x,y])=>[at(x+E,y+E,receiverZ+top),0])),make(receivers.length*ns*4),make(16),make(16),make(16),make(count*size*4)],[,,traces,,,,movie]=own;
    try{
     wipe(rest);const stage=setup(own,{sources:list.length,receivers:receivers.length,thin,wide,cut:slices?[slices.x,slices.y,slices.z]:[0,0,0]}),flat=[Math.ceil(Math.max(wy,wz)/8),Math.ceil(Math.max(wx,wy)/8)];
     await march(0,nt+1,stage,wave,t=>{const s=t-lead,j=s/every,y=ricker(t),read=s>=0&&s%every===0;return {box:cone(shot,t),sample:read?j:0,frame:gap&&read?Math.floor(j/gap):0,amp:shot?(t+.5-lead)*dt*Math.exp(-y):(1-2*y)*Math.exp(-y),still:t===nt,before:read?[['record',receivers.length],...(gap&&j%gap===0?[['film',flat]]:[])]:[],after:y<60?[['source',list.length]]:[]}},t=>send({progress:Math.min(1,t/nt)}),check);
     const out=await fetch(traces,receivers.length*ns*4);waveTimeCorrection(out,ns,p.sample,dt,freq*4);for(const v of out)if(!Number.isFinite(v))throw Error('The wavefield became unstable.');
     if(count){const f=await fetch(movie,count*size*4);for(let n=0;n<count;n++){const a=n*size,b=a+wx*wz,c=b+wx*wy;send({frame:n,time:n*gap*p.sample,from:0,xz:f.slice(a,b),xy:f.slice(b,c),yz:f.slice(c,c+wy*wz)})}}
     return {traces:out,ids:Int32Array.from(receivers.keys())};
    }finally{own.forEach(free1)}
   }),
   image:({shot,receivers,receiverZ,traces,weights,mute,ghosts=null},send=()=>{},check=()=>{})=>alive(async()=>{
    around(shot);const last=(ns-1)*every,forward=lead+Math.ceil(.65*last),limit=Math.min(last,forward-lead-Math.ceil(.5/freq/dt)),share=.4,data=volumeMuted(p,receivers.map((_,n)=>n),traces,mute,ghosts);
    const own=[pairs(point(shot)),pairs(receivers.map(([x,y],n)=>[at(x+E,y+E,receiverZ+top),weights[n]*2*vp[(x*ny+y)*nz+receiverZ]*dt/hz])),make(data.byteLength),make(N*4),make(N*4),make(N*4),make(16),make(nx*ny*nz*8)];put(own[2],data);
    try{
     wipe([...fields,mv,mp]);const stage=setup(own,{sources:aniso?2:1,receivers:receivers.length,limit});
     await march(0,forward,stage,wave,t=>{const y=ricker(t);return {box:cone(shot,t),amp:(t+.5-lead)*dt*Math.exp(-y),now:t+1,after:[...(y<60?[['source',aniso?2:1]]:[]),['strongest','box']]}},t=>send({progress:share*t/forward}),check);
     wipe([...fields,mv,mp]);
     await march(0,last,stage,wave,t=>{const s=ns-1-(t+.5)/every,j=Math.floor(s),now=last-t-1;return {sample:Math.max(0,j),frac:s-j,now:now+lead,after:[...(j>=1&&j+2<ns?[['inject',receivers.length]]:[]),...(now>=1&&now<=limit?[['gather','model']]:[])]}},t=>send({progress:share+(1-share)*t/last}),check);
     await march(0,1,stage,wave,()=>({still:true,before:[['pack','model']]}),()=>{},check);const n=nx*ny*nz,out=await fetch(own[7],n*8),num=out.subarray(0,n);for(const v of num)if(!Number.isFinite(v))throw Error('The wavefield became unstable.');
     return {num,den:out.subarray(n),from:Int32Array.of(0)};
    }finally{own.forEach(free1)}
   })};
 })}catch(e){close();throw e}
}

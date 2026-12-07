function dem48Check(p){for(const k of ['cols','rows','steps','seed'])if(!Number.isInteger(p[k]))throw Error('Integer required: '+k);if(p.cols<4||p.rows<4||p.cols*p.rows>1500||p.steps<1||p.steps>4000||p.cols*p.rows*p.steps>3000000)throw Error('Particle / step budget exceeded');for(const k of ['radius','density','kn','kt','kb','friction','strength','damping','gravity','extension','dt'])if(!Number.isFinite(p[k]))throw Error('Invalid '+k);if(p.radius<=0||p.density<=0||p.kn<=0||p.kt<0||p.kb<0||p.friction<0||p.friction>2||p.strength<0||p.strength>.5||p.damping<0||p.damping>1||p.gravity<0||p.extension<0||p.extension>.4||p.dt<=0)throw Error('Parameters outside supported range');const mass=Math.PI*p.radius*p.radius*p.density,limit=.05*Math.sqrt(mass/(p.kn+p.kt+p.kb));if(p.dt>limit)throw Error('Time step exceeds conservative stability limit '+limit.toExponential(3)+' s');return mass;}
function dem48Pair(a,b,p,m,history){const dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz);if(L<1e-12||L>=2*p.radius)return null;const nx=dx/L,nz=dz/L,tx=-nz,tz=nx,dvx=b.vx-a.vx,dvz=b.vz-a.vz,vn=dvx*nx+dvz*nz,vt=dvx*tx+dvz*tz;const fn=Math.max(0,p.kn*(2*p.radius-L)-p.damping*Math.sqrt(p.kn*m)*vn),trial=(history||0)+vt*p.dt,ft=Math.max(-p.friction*fn,Math.min(p.friction*fn,p.kt*trial));return {fx:-fn*nx+ft*tx,fz:-fn*nz+ft*tz,slip:p.kt?ft/p.kt:0,fn,ft};}
function dem48Init(p,layers){const m=dem48Check(p),particles=[],bonds=[],dx=2*p.radius,dz=Math.sqrt(3)*p.radius,W=(p.cols+.5)*dx,H=(p.rows-1)*dz+2*p.radius;let seed=p.seed>>>0;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};for(let j=0;j<p.rows;j++)for(let i=0;i<p.cols;i++){const x=p.radius+(i+.5*(j%2))*dx,z=p.radius+j*dz;let k=0;const ref=z/H*(layers[layers.length-1][0]*1.2);while(k<layers.length&&ref>=layers[k][0])k++;const a=k?layers[k-1]:[0,2000,2,1100];particles.push({x:x+(rand()-.5)*p.radius*.002,z:z+(rand()-.5)*p.radius*.002,vx:0,vz:0,lith:k,vp:a[1],vs:a[3],rho:a[2],damage:0,degree:0,broken:0});}for(let i=0;i<particles.length;i++)for(let j=i+1;j<particles.length;j++){const a=particles[i],b=particles[j],L=Math.hypot(a.x-b.x,a.z-b.z);if(L<2.02*p.radius){bonds.push({i,j,L,broken:false});a.degree++;b.degree++;}}return {p,m,W,H,particles,bonds,history:new Map(),step:0,broken:0};}
function dem48Step(s){const {p,m,particles:a,bonds}=s,N=a.length,fx=new Float64Array(N),fz=new Float64Array(N),cells=new Map(),size=2*p.radius,cell=(x,z)=>Math.floor(x/size)+','+Math.floor(z/size),next=new Map();const W=s.W*(1+p.extension*(s.step+1)/p.steps);for(let i=0;i<N;i++){const v=a[i],key=cell(v.x,v.z);if(!cells.has(key))cells.set(key,[]);cells.get(key).push(i);fz[i]=m*p.gravity;}for(let i=0;i<N;i++){const v=a[i],cx=Math.floor(v.x/size),cz=Math.floor(v.z/size);for(let x=cx-1;x<=cx+1;x++)for(let z=cz-1;z<=cz+1;z++)for(const j of cells.get(x+','+z)||[]){if(j<=i)continue;const key=i*N+j,q=dem48Pair(v,a[j],p,m,s.history.get(key));if(q){fx[i]+=q.fx;fz[i]+=q.fz;fx[j]-=q.fx;fz[j]-=q.fz;next.set(key,q.slip);}}}s.history=next;for(const b of bonds){if(b.broken)continue;const u=a[b.i],v=a[b.j],dx=v.x-u.x,dz=v.z-u.z,L=Math.hypot(dx,dz);if(L<=1e-12)continue;const strain=(L-b.L)/b.L;if(strain>p.strength){b.broken=true;s.broken++;u.broken++;v.broken++;u.damage=u.broken/u.degree;v.damage=v.broken/v.degree;continue;}const f=p.kb*(L-b.L);fx[b.i]+=f*dx/L;fz[b.i]+=f*dz/L;fx[b.j]-=f*dx/L;fz[b.j]-=f*dz/L;}let kinetic=0,maxSpeed=0;for(let i=0;i<N;i++){const v=a[i],wall=p.kn;fx[i]+=wall*Math.max(0,p.radius-v.x)-wall*Math.max(0,v.x+p.radius-W);fz[i]-=wall*Math.max(0,v.z+p.radius-s.H); // open free top
// Basal displacement is imposed on the initial bottom row; not a moving-wall-only extension.
if(i>=N-p.cols){const target=p.radius+(i%p.cols+.5*((p.rows-1)%2))*2*p.radius;v.x=target*(1+p.extension*(s.step+1)/p.steps);v.z=s.H-p.radius;v.vx=target*p.extension/(p.steps*p.dt);v.vz=0;}else{v.vx=(v.vx+fx[i]/m*p.dt)*Math.exp(-p.damping*p.dt*Math.sqrt(p.kn/m));v.vz=(v.vz+fz[i]/m*p.dt)*Math.exp(-p.damping*p.dt*Math.sqrt(p.kn/m));v.x+=v.vx*p.dt;v.z+=v.vz*p.dt;}if(![v.x,v.z,v.vx,v.vz].every(Number.isFinite)||Math.abs(v.x)>10*W||Math.abs(v.z)>10*s.H)throw Error('Unstable particle motion; reduce time step or loading');const speed=Math.hypot(v.vx,v.vz);maxSpeed=Math.max(maxSpeed,speed);kinetic+=.5*m*speed*speed;}s.step++;s.currentW=W;s.kinetic=kinetic;s.maxSpeed=maxSpeed;return s;}
// Exact nearest-center search, preserving earliest input index on ties.
function dem82Tree(rows,axis=0){if(!rows.length)return null;rows.sort((a,b)=>a.q[axis]-b.q[axis]||a.i-b.i);const m=rows.length>>1;return {row:rows[m],axis,left:dem82Tree(rows.slice(0,m),1-axis),right:dem82Tree(rows.slice(m+1),1-axis)};}
function dem82Nearest(tree,x,z){let best=null,d=Infinity;function visit(n){if(!n)return;const a=n.row,dx=x-a.q[0],dz=z-a.q[1],v=dx*dx+dz*dz;if(v<d||(v===d&&(!best||a.i<best.i))){best=a;d=v;}const q=n.axis?dz:dx;visit(q<0?n.left:n.right);if(q*q<=d)visit(q<0?n.right:n.left);}visit(tree);return best;}
function dem48Raster(p,particles){sg47Validate(p);if(!Array.isArray(particles)||particles.length<1||particles.length>20000)throw Error('Particle count must be 1–20000');const N=p.nx*p.nz;for(const a of particles){if(!Array.isArray(a)||a.length!==7||!a.every(Number.isFinite))throw Error('Invalid particle row');const [x,z,k,v,s,r,d]=a;if(x<0||x>p.width||z<0||z>p.depth||!Number.isInteger(k)||k<0||k>65535||v<=0||s<=0||r<=0||d<0||d>1||v*v<=4*s*s/3)throw Error('Invalid particle properties or coordinates');}const tree=dem82Tree(particles.map((q,i)=>({q,i})));const vp=new Float32Array(N),vs=new Float32Array(N),rho=new Float32Array(N),lith=new Uint16Array(N),damage=new Float32Array(N);for(let i=0;i<p.nx;i++)for(let j=0;j<p.nz;j++){const x=i*p.width/(p.nx-1),z=j*p.depth/(p.nz-1);const a=dem82Nearest(tree,x,z).q;const k=i*p.nz+j;lith[k]=a[2];vp[k]=a[3];vs[k]=a[4];rho[k]=a[5];damage[k]=a[6];}return {p,vp,vs,rho,lith,damage};}
// Embedded worker source, no external fetch; works in standalone HTML.
function dem82WorkerMain(){let stop=false;self.onmessage=async ev=>{const a=ev.data;if(a.type==='cancel'){stop=true;return;}try{stop=false;if(a.type==='raster'){const v=dem48Raster(a.p,a.rows);self.postMessage({type:'raster',value:v},[v.vp.buffer,v.vs.buffer,v.rho.buffer,v.lith.buffer,v.damage.buffer]);return;}const s=dem48Init(a.p,a.layers);while(s.step<a.p.steps&&!stop){const end=Math.min(a.p.steps,s.step+8);while(s.step<end)dem48Step(s);if(s.step%32===0||s.step===a.p.steps)self.postMessage({type:'progress',state:{...s,history:new Map()}});await new Promise(r=>setTimeout(r,0));}self.postMessage({type:'done',state:s,cancelled:stop});}catch(err){self.postMessage({type:'error',message:err.message});}};}
function dem82MakeWorker(){const source=[sg47Validate,dem48Check,dem48Pair,dem48Init,dem48Step,dem82Tree,dem82Nearest,dem48Raster,dem82WorkerMain].map(f=>f.toString()).join('\n')+'\ndem82WorkerMain();';const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));try{return new Worker(url);}finally{URL.revokeObjectURL(url);}}

/* Bounded experimental dense GPU DEM: one invocation owns one particle and its directed pair histories. */
const dem83Shader=`
struct Params { n:u32, cols:u32, rows:u32, steps:u32, radius:f32, mass:f32, kn:f32, kt:f32, kb:f32, friction:f32, strength:f32, damping:f32, gravity:f32, extension:f32, dt:f32, width:f32, height:f32, step:u32, pad0:u32, pad1:u32 }
@group(0) @binding(0) var<uniform> p:Params;
@group(0) @binding(1) var<storage,read> old:array<vec4<f32>>;
@group(0) @binding(2) var<storage,read_write> out:array<vec4<f32>>;
@group(0) @binding(3) var<storage,read_write> hist:array<f32>;
@group(0) @binding(4) var<storage,read_write> rest:array<f32>;
@group(0) @binding(5) var<storage,read_write> broken:array<u32>;
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid:vec3<u32>){
 let i=gid.x;if(i>=p.n){return;}
 let a=old[i];var force=vec2<f32>(0.0,p.mass*p.gravity);var count=0u;
 for(var j=0u;j<p.n;j++){if(i==j){continue;}
 let k=i*p.n+j;let delta=old[j].xy-a.xy;let r=rest[k];
 // Broad phase: nonbonded particles outside the contact bounding box
 // cannot exert force. Clear stale directed friction before skipping.
 let diameter=2.0*p.radius;
 if(r==0.0 && (abs(delta.x)>=diameter || abs(delta.y)>=diameter)){hist[k]=0.0;continue;}
 if(r<0.0 && (abs(delta.x)>=diameter || abs(delta.y)>=diameter)){hist[k]=0.0;count+=1u;continue;}
 let L=length(delta);
 if(L>1e-12 && L<2.0*p.radius){
 let normal=delta/L;let tangent=vec2<f32>(-normal.y,normal.x);let dv=old[j].zw-a.zw;
 let fnorm=max(0.0,p.kn*(2.0*p.radius-L)-p.damping*sqrt(p.kn*p.mass)*dot(dv,normal));
 let ft=clamp(p.kt*(hist[k]+dot(dv,tangent)*p.dt),-p.friction*fnorm,p.friction*fnorm);
 force+=-fnorm*normal+ft*tangent;hist[k]=0.0;if(p.kt>0.0){hist[k]=ft/p.kt;}
 }else{hist[k]=0.0;}
 if(r<0.0){count+=1u;}else if(r>0.0 && L>1e-12){if((L-r)/r>p.strength){rest[k]=-r;count+=1u;}else{force+=p.kb*(L-r)*delta/L;}}
 }
 let fraction=f32(p.step+1u)/f32(p.steps);let W=p.width*(1.0+p.extension*fraction);
 force.x+=p.kn*(max(0.0,p.radius-a.x)-max(0.0,a.x+p.radius-W));force.y-=p.kn*max(0.0,a.y+p.radius-p.height);
 var v=(a.zw+force/p.mass*p.dt)*exp(-p.damping*p.dt*sqrt(p.kn/p.mass));var x=a.xy+v*p.dt;
 if(i>=p.n-p.cols){let basalX=p.radius+(f32(i%p.cols)+0.5*f32((p.rows-1u)%2u))*2.0*p.radius;x=vec2<f32>(basalX*(1.0+p.extension*fraction),p.height-p.radius);v=vec2<f32>(basalX*p.extension/(f32(p.steps)*p.dt),0.0);}
 out[i]=vec4<f32>(x,v);broken[i]=count;
}
`;
// GPU hash-grid bitsets: collisions add candidates, never remove them.
// Ascending bit traversal retains dense reference force summation order.
const dem85Buckets=512;
function dem85Masks(n,rest,history){
 const words=Math.ceil(n/32),bond=new Uint32Array(n*words),prior=new Uint32Array(n*words);
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){const k=i*n+j,w=i*words+(j>>>5),b=1<<(j&31);if(rest[k]!==0)bond[w]|=b;if(history&&history[k]!==0)prior[w]|=b;}
 return {words,bond,prior};
}
const dem85Shader=dem83Shader.replace('@compute @workgroup_size(64)\nfn main',`
@group(0) @binding(6) var<storage,read_write> grid:array<atomic<u32>>;
@group(0) @binding(7) var<storage,read> bondMask:array<u32>;
@group(0) @binding(8) var<storage,read_write> priorMask:array<u32>;
fn cellOf(x:vec2<f32>)->vec2<i32>{return vec2<i32>(floor(x/(2.1*p.radius)));}
fn bucket(c:vec2<i32>)->u32{return ((bitcast<u32>(c.x)*73856093u)^(bitcast<u32>(c.y)*19349663u))&511u;}
@compute @workgroup_size(64)
fn populate(@builtin(global_invocation_id) gid:vec3<u32>){
 let i=gid.x;if(i>=p.n){return;}let words=(p.n+31u)/32u;
 atomicOr(&grid[bucket(cellOf(old[i].xy))*words+i/32u],1u<<(i%32u));
}
@compute @workgroup_size(64)
fn main`).replace('for(var j=0u;j<p.n;j++){if(i==j){continue;}',
`let words=(p.n+31u)/32u;let cell=cellOf(a.xy);
 for(var w=0u;w<words;w++){
 var contacts=0u;
 for(var cx=-1;cx<=1;cx++){for(var cz=-1;cz<=1;cz++){contacts|=atomicLoad(&grid[bucket(cell+vec2<i32>(cx,cz))*words+w]);}}
 let ix=i*words+w;var bits=contacts|bondMask[ix]|priorMask[ix];priorMask[ix]=contacts;
 while(bits!=0u){
 let j=w*32u+firstTrailingBit(bits);bits=bits&(bits-1u);
 if(j>=p.n||i==j){continue;}`).replace('let fraction=f32(p.step+1u)','}\n let fraction=f32(p.step+1u)');
function dem83Budget(p){const n=p.cols*p.rows;dem48Check(p);if(n*n*p.steps>100000000)throw Error('Experimental GPU pair-step budget exceeded; reduce size or use CPU worker');return n*n*16+n*56+80+4*Math.ceil(n/32)*(dem85Buckets+2*n);}
function dem83Pack(s){const n=s.particles.length,a=new Float32Array(n*4),rest=new Float32Array(n*n);s.particles.forEach((q,i)=>a.set([q.x,q.z,q.vx,q.vz],4*i));for(const b of s.bonds){rest[b.i*n+b.j]=rest[b.j*n+b.i]=b.broken?-b.L:b.L;}return {a,rest};}
function dem83Params(s,step){const p=s.p,raw=new ArrayBuffer(80),u=new Uint32Array(raw),f=new Float32Array(raw);u.set([s.particles.length,p.cols,p.rows,p.steps]);f.set([p.radius,s.m,p.kn,p.kt,p.kb,p.friction,p.strength,p.damping,p.gravity,p.extension,p.dt,s.W,s.H],4);u[17]=step;return raw;}
// GPU restart accepts only buffers matching the original model and simulation horizon.
function dem84GPUValidate(s,c){
 const n=s.particles.length,packed=dem83Pack(s);
 if(!c||c.schema!=='seismodel-dem-gpu/1'||!Number.isInteger(c.step)||c.step<0||c.step>s.p.steps||c.model!==JSON.stringify([s.p,s.particles.map(q=>[q.vp,q.vs,q.rho,q.lith])]))throw Error('GPU checkpoint model mismatch');
 for(const [a,T,len] of [[c.positions,Float32Array,n*4],[c.counts,Uint32Array,n],[c.rest,Float32Array,n*n],[c.history,Float32Array,n*n]])if(!(a instanceof T)||a.length!==len||!a.every(Number.isFinite))throw Error('Invalid GPU checkpoint buffer');
 for(let i=0;i<n;i++){let count=0;for(let j=0;j<n;j++){const k=i*n+j,v=c.rest[k];if(Math.abs(v)!==Math.abs(packed.rest[k])||v!==c.rest[j*n+i]||(i===j&&c.history[k]!==0))throw Error('Invalid GPU checkpoint bond or history');if(v<0)count++;}if(c.counts[i]!==count)throw Error('Invalid GPU checkpoint counts');}
 return c;
}
// Bounded JSON interchange for GPU checkpoints; preserve directed history.
function dem84GPUEncode(c){
 if(!c||c.schema!=='seismodel-dem-gpu/1')throw Error('Missing GPU checkpoint');
 const text=JSON.stringify({...c,positions:Array.from(c.positions),counts:Array.from(c.counts),rest:Array.from(c.rest),history:Array.from(c.history)});
 if(new Blob([text]).size>8*1024*1024)throw Error('Checkpoint exceeds 8 MiB export limit');
 return text;
}
function dem84GPUDecode(raw,s){
 if(typeof raw!=='string'||new Blob([raw]).size>8*1024*1024)throw Error('Checkpoint exceeds 8 MiB import limit');
 const c=JSON.parse(raw),n=s.particles.length;
 if(!c||c.schema!=='seismodel-dem-gpu/1')throw Error('Unsupported GPU checkpoint schema');
 for(const [key,T,len] of [['positions',Float32Array,n*4],['counts',Uint32Array,n],['rest',Float32Array,n*n],['history',Float32Array,n*n]]){
 const a=c[key];if(!Array.isArray(a)||a.length!==len||!a.every(v=>Number.isFinite(v)&&(key!=='counts'||Number.isInteger(v)&&v>=0&&v<=n)))throw Error('Invalid checkpoint file buffer');
 c[key]=T.from(a);
 }
 return dem84GPUValidate(s,c);
}
async function dem83Run(p,layers,onProgress=()=>{},isCancelled=()=>false,checkpoint=null){
 dem83Budget(p);const s=dem48Init(p,layers),n=s.particles.length,packed=dem83Pack(s),resume=checkpoint?dem84GPUValidate(s,checkpoint):null,adapter=await navigator.gpu?.requestAdapter({powerPreference:'high-performance'});if(!adapter||adapter.info?.isFallbackAdapter)throw Error('Hardware WebGPU unavailable; choose CPU worker');
 if(resume)s.step=resume.step;
 const device=await adapter.requestDevice(),buffers=[];let lost=false;device.lost.then(()=>{lost=true;});const make=(size,usage,data)=>{const b=device.createBuffer({size,usage});buffers.push(b);if(data)device.queue.writeBuffer(b,0,data);return b;};
 try{
 const U=GPUBufferUsage,storage=U.STORAGE|U.COPY_DST|U.COPY_SRC;
 const param=make(80,U.UNIFORM|U.COPY_DST),pos=[make(n*16,storage,resume?.positions||packed.a),make(n*16,storage)],history=make(n*n*4,storage,resume?.history),rest=make(n*n*4,storage,resume?.rest||packed.rest),broken=make(n*4,storage,resume?.counts),read=make(n*20+n*n*8,U.MAP_READ|U.COPY_DST);
 const masks=dem85Masks(n,packed.rest,resume?.history),grid=make(dem85Buckets*masks.words*4,storage),bondMask=make(masks.bond.byteLength,storage,masks.bond),priorMask=make(masks.prior.byteLength,storage,masks.prior);
 const module=device.createShaderModule({code:dem85Shader});const info=await module.getCompilationInfo();if(info.messages.some(m=>m.type==='error'))throw Error(info.messages.filter(m=>m.type==='error').map(m=>m.message).join('; '));
 const pipeline=await device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'main'}});
 const populate=await device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'populate'}});
 const gridBind=[0,1].map(i=>device.createBindGroup({layout:populate.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:param}},{binding:1,resource:{buffer:pos[i]}},{binding:6,resource:{buffer:grid}}]}));
 const bind=[0,1].map(i=>device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[param,pos[i],pos[1-i],history,rest,broken,grid,bondMask,priorMask].map((buffer,binding)=>({binding,resource:{buffer}}))}));
 let parity=0;const reference=dem48Init(p,layers),checkSteps=Math.min(4,p.steps);if(resume&&resume.step<checkSteps)for(let i=0;i<resume.step;i++)dem48Step(reference);
 async function snapshot(capture=false){const enc=device.createCommandEncoder();enc.copyBufferToBuffer(pos[parity],0,read,0,n*16);enc.copyBufferToBuffer(broken,0,read,n*16,n*4);enc.copyBufferToBuffer(rest,0,read,n*20,n*n*4);if(capture)enc.copyBufferToBuffer(history,0,read,n*20+n*n*4,n*n*4);device.queue.submit([enc.finish()]);await read.mapAsync(GPUMapMode.READ);const bytes=read.getMappedRange().slice(0);read.unmap();const a=new Float32Array(bytes,0,n*4),counts=new Uint32Array(bytes,n*16,n),rs=new Float32Array(bytes,n*20,n*n);if(capture){const hist=new Float32Array(bytes,n*20+n*n*4,n*n);if(!hist.every(Number.isFinite)||!rs.every(Number.isFinite))throw Error('Nonfinite GPU checkpoint buffers');s.gpuCheckpoint={schema:'seismodel-dem-gpu/1',model:JSON.stringify([s.p,s.particles.map(q=>[q.vp,q.vs,q.rho,q.lith])]),step:s.step,positions:a.slice(),counts:counts.slice(),rest:rs.slice(),history:hist.slice()};}s.kinetic=0;s.maxSpeed=0;s.currentW=s.W*(1+p.extension*s.step/p.steps);for(let i=0;i<n;i++){const q=s.particles[i];[q.x,q.z,q.vx,q.vz]=a.subarray(4*i,4*i+4);if(![q.x,q.z,q.vx,q.vz].every(Number.isFinite)||Math.abs(q.x)>10*s.currentW||Math.abs(q.z)>10*s.H)throw Error('Unstable GPU particle motion');q.broken=counts[i];q.damage=q.degree?q.broken/q.degree:0;const speed=Math.hypot(q.vx,q.vz);s.kinetic+=.5*s.m*speed*speed;s.maxSpeed=Math.max(s.maxSpeed,speed);}s.broken=0;for(const b of s.bonds){const left=rs[b.i*n+b.j]<0,right=rs[b.j*n+b.i]<0;if(left!==right)throw Error('GPU bond symmetry failed');b.broken=left;if(left)s.broken++;}}
 while(s.step<p.steps&&!isCancelled()){if(lost)throw Error('GPU device lost');device.queue.writeBuffer(param,0,dem83Params(s,s.step));const enc=device.createCommandEncoder();enc.clearBuffer(grid);const build=enc.beginComputePass();build.setPipeline(populate);build.setBindGroup(0,gridBind[parity]);build.dispatchWorkgroups(Math.ceil(n/64));build.end();const pass=enc.beginComputePass();pass.setPipeline(pipeline);pass.setBindGroup(0,bind[parity]);pass.dispatchWorkgroups(Math.ceil(n/64));pass.end();device.queue.submit([enc.finish()]);parity=1-parity;s.step++;
 if(s.step<=checkSteps)dem48Step(reference);
 if(s.step===checkSteps||s.step%16===0||s.step===p.steps){await snapshot();if(s.step===checkSteps){let err=0,vel=0;for(let i=0;i<n;i++){const a=s.particles[i],b=reference.particles[i];err=Math.max(err,Math.hypot(a.x-b.x,a.z-b.z));vel=Math.max(vel,Math.hypot(a.vx-b.vx,a.vz-b.vz));}if(err>Math.max(1e-5,p.radius*1e-4)||vel>Math.max(.001,p.radius/p.dt*1e-4)||s.bonds.some((b,i)=>b.broken!==reference.bonds[i].broken))throw Error('GPU short-run CPU parity failed; use CPU worker');s.gpuParity={steps:checkSteps,positionError:err,velocityError:vel};}onProgress(s);await new Promise(r=>setTimeout(r,0));}}
 await snapshot(true);if(lost)throw Error('GPU device lost');return s;
 }finally{for(const b of buffers)b.destroy();device.destroy();}
}

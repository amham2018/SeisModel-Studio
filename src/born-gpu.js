/* Born modeling on the graphics card. The steps, the scatterers and the image are those of src/born-kernel.c, and the rock, edges
   and shots come from born.js, so both engines start from the same numbers. One node runs at a time. */
const studioBornGPU=(()=>{
'use strict';
const f=v=>{const t=String(Math.fround(v));return /[.e]/.test(t)?t:t+'.0'},sum=(w,g)=>w.map((c,i)=>f(c)+'*('+g(i+1)+')').join('+');
const SECOND=[8/5,-1/5,8/315,-1/560],HALF=[1225/1024,-245/3072,49/5120,-5/7168],FULL=[.8,-.2,4/105,-1/280];
// Differences of a part c of a list: second, half a point up, half a point down, and centred
const xx=(a,c,s)=>f(-205/72)+'*'+a+'[k].'+c+'+'+sum(SECOND,n=>`${a}[k+${n}u*${s}].${c}+${a}[k-${n}u*${s}].${c}`),up=(a,c,s)=>sum(HALF,n=>`${a}[k+${n}u*${s}].${c}-${a}[k-${n-1}u*${s}].${c}`),down=(a,o,c,s)=>sum(HALF,n=>`${a}[${o}+k+${n-1}u*${s}].${c}-${a}[${o}+k-${n}u*${s}].${c}`),mid=(a,o,c,s)=>sum(FULL,n=>`${a}[${o}+k+${n}u*${s}].${c}-${a}[${o}+k-${n}u*${s}].${c}`);
const grid='@compute @workgroup_size(16,8)fn ',row='@compute @workgroup_size(64)fn ',arg='(@builtin(global_invocation_id)g:vec3u)',cell=`if(g.x>=u.nz||g.y>=u.nx){return;}let o=g.y*u.nz+g.x;let k=u.at+g.y*u.H+g.x;`;
const next='let m=med[k];let now=m.x*(2.*cur[k]-m.x*old[k])+m.y*vec2f(m.z*a+m.w*b,m.w*a+b);';
const code=`struct U{H:u32,W:u32,nx:u32,nz:u32,at:u32,ns:u32,t:u32,s:u32,j:u32,nrec:u32,recAt:u32,dataAt:u32,srcAt:u32,a:u32,b:u32,c:u32};
@group(0)@binding(0)var<storage,read_write>cur:array<vec2f>;@group(0)@binding(1)var<storage,read_write>old:array<vec2f>;@group(0)@binding(2)var<storage,read>med:array<vec4f>;@group(0)@binding(3)var<storage,read>tilt:array<vec4f>;
@group(0)@binding(4)var<storage,read_write>flux:array<vec4f>;@group(0)@binding(5)var<storage,read_write>aux:array<f32>;@group(0)@binding(6)var<storage,read_write>other:array<vec2f>;@group(0)@binding(7)var<storage,read_write>io:array<f32>;@group(1)@binding(0)var<uniform>u:U;
${grid}plain${arg}{if(g.x+16>=u.H||g.y+16>=u.W){return;}let H=u.H;let k=(g.y+8)*H+g.x+8;let a=${xx('cur','x','H')};let b=${xx('cur','y','1u')};${next}old[k]=now;}
// Along the beds and across them, in two passes
${grid}slope${arg}{if(g.x+8>=u.H||g.y+8>=u.W){return;}let H=u.H;let N=H*u.W;let k=(g.y+4)*H+g.x+4;let c=tilt[k];
 flux[k]=vec4f(c.x*(${up('cur','x','H')}),(1.-c.y)*(${up('cur','x','1u')}),c.z*(${mid('cur','0u','x','1u')}),c.z*(${mid('cur','0u','x','H')}));
 flux[N+k]=vec4f((1.-c.x)*(${up('cur','y','H')}),c.y*(${up('cur','y','1u')}),c.z*(${mid('cur','0u','y','1u')}),c.z*(${mid('cur','0u','y','H')}));}
${grid}tilted${arg}{if(g.x+16>=u.H||g.y+16>=u.W){return;}let H=u.H;let N=H*u.W;let k=(g.y+8)*H+g.x+8;
 let a=${down('flux','0u','x','H')}+${down('flux','0u','y','1u')}+${mid('flux','0u','z','H')}+${mid('flux','0u','w','1u')};
 let b=${down('flux','N','x','H')}+${down('flux','N','y','1u')}-(${mid('flux','N','z','H')})-(${mid('flux','N','w','1u')});${next}old[k]=now;}
// The field of the source meets the contrasts. Here "other" is that field, and "aux" holds the scatterers.
${grid}scatter${arg}{${cell}let s=.5*(other[k].x+other[k].y);old[k]+=s*vec2f(aux[2*o],aux[2*o+1]);}
${grid}keep${arg}{${cell}aux[u.s*u.nz*u.nx+o]=.5*(cur[k].x+cur[k].y);}
${grid}correlate${arg}{${cell}let s=aux[u.s*u.nz*u.nx+o];other[o]+=vec2f(s*.5*(cur[k].x+cur[k].y),s*s);}
@compute @workgroup_size(1)fn light(){let k=u32(io[u.srcAt]);cur[k]+=io[u.t]*vec2f(io[u.srcAt+1],io[u.srcAt+2]);}
${row}listen${arg}{if(g.x>=u.nrec){return;}let k=u32(io[u.recAt+3*g.x]);io[u.dataAt+g.x*u.ns+u.j]=.5*(cur[k].x+cur[k].y);}
${row}receive${arg}{if(g.x>=u.nrec){return;}let r=u.recAt+3*g.x;cur[u32(io[r])]+=io[u.dataAt+g.x*u.ns+u.j]*vec2f(io[r+1],io[r+2]);}`;
const names=['plain','slope','tilted','scatter','keep','correlate','light','listen','receive'];
let ready=null;
async function open(){
 const gpu=await waveGPUOpen();if(ready?.gpu===gpu)return ready;
 const {device}=gpu,module=device.createShaderModule({code}),V=GPUShaderStage.COMPUTE,layout=device.createBindGroupLayout({entries:Array.from({length:8},(_,binding)=>({binding,visibility:V,buffer:{type:binding===2||binding===3?'read-only-storage':'storage'}}))}),step=gpu.step;
 const pipe=device.createPipelineLayout({bindGroupLayouts:[layout,step]}),stages=Object.fromEntries(await Promise.all(names.map(async n=>[n,await device.createComputePipelineAsync({layout:pipe,compute:{module,entryPoint:n}})])));
 return ready={gpu,device,layout,step,stages};
}
// Largest share of the card's memory for the kept wave of the source, and for its saved states
const room={shelf:5e8,states:7e8};
async function node(S,g,o,t,tell,check){
 const {gpu,device,layout,step,stages}=await open(),back=!!t.back,F=n=>new Float32Array(n),p=S.plan(g,o,t.row,back||t.imaging),s=S.medium(p,F),{N,H,W,wide,ns,n,stride,steps,cells}=p,{nz}=g,B=GPUBufferUsage,all=[],nrec=s.rec.length;
 device.pushErrorScope('validation');device.pushErrorScope('out-of-memory');let out=null;
 try{
  const make=(size,usage=B.STORAGE|B.COPY_DST|B.COPY_SRC)=>{if(size>gpu.most)throw Error('This grid is too large for the graphics card.');const b=device.createBuffer({size:Math.max(16,Math.ceil(size/4)*4),usage});all.push(b);return b},filled=v=>{const b=make(v.byteLength);device.queue.writeBuffer(b,0,v);return b};
  const med=F(4*N);for(let k=0;k<N;k++){med[4*k]=s.d[k];med[4*k+1]=s.e[k];med[4*k+2]=s.E?s.E[k]:1;med[4*k+3]=s.G?s.G[k]:1}
  const tilt=F(p.tilted?4*N:4);if(p.tilted)for(let k=0;k<N;k++){tilt[4*k]=s.ax[k];tilt[4*k+1]=s.az[k];tilt[4*k+2]=s.mx[k]}
  const c=k=>s.E?[(s.E[k]+s.G[k])/2,(s.G[k]+1)/2]:[1,1],srcAt=steps,recAt=srcAt+3,dataAt=recAt+3*nrec,io=F(dataAt+nrec*ns);io.set(p.w.subarray(0,Math.min(steps,p.w.length)));io.set([s.src,...c(s.src).map(v=>v*s.sign)],srcAt);s.rec.forEach((k,j)=>io.set([k,...c(k).map(v=>v*s.e[k])],recAt+3*j));if(back)io.set(t.row.data,dataAt);
  const piece=back?Math.min(steps,Math.floor(Math.min(room.shelf,gpu.most)/(4*cells))):0,slots=back?Math.min(Math.ceil(steps/piece)+1,Math.max(12,Math.floor(room.states/(16*N)))):0;if(back&&!piece)throw Error('Not enough memory on the graphics card.');let aux;
  if(back)aux=make(piece*4*cells);else{const two=S.scatterers(p,s,t.m||g.m),q=F(2*cells);for(let i=0;i<cells;i++){q[2*i]=two[0][i];q[2*i+1]=(two[1]||two[0])[i]}aux=filled(q)}
  const A=[make(8*N),make(8*N)],b=[make(8*N),make(8*N)],list=filled(io),M=filled(med),T=filled(tilt),flux=make(p.tilted?32*N:16),image=make(back?8*cells:16);
  const bind=(a,other)=>[0,1].map(i=>device.createBindGroup({layout,entries:[a[i],a[1-i],M,T,flux,aux,other[i],list].map((buffer,binding)=>({binding,resource:{buffer}}))})),GA=bind(A,[image,image]),GB=bind(b,back?[image,image]:A);
  const uniform=make(65536,B.UNIFORM|B.COPY_DST),params=new Uint32Array(16384),UG=device.createBindGroup({layout:step,entries:[{binding:0,resource:{buffer:uniform,size:64}}]}),base=[H,W,wide,nz,s.at,ns,0,0,0,nrec,recAt,dataAt,srcAt,0,0,0];
  const whole=[Math.ceil((H-8)/16),Math.ceil((W-8)/8)],part=[Math.ceil(nz/16),Math.ceil(wide/8)],recs=[Math.ceil(nrec/64)];
  let enc=null,pass=null,slot=0,count=0,block=16,waiting=null,last=performance.now(),done=0;const total=back?3*steps:steps;
  const begin=()=>{if(!enc)enc=device.createCommandEncoder();if(!pass){pass=enc.beginComputePass();pass.setBindGroup(1,UG,[0])}},close=()=>{pass?.end();pass=null};
  function run(name,group,size,t=0,at=0,j=0){begin();params.set(base,64*slot);params[64*slot+6]=t;params[64*slot+7]=at;params[64*slot+8]=j;pass.setPipeline(stages[name]);pass.setBindGroup(0,group);pass.setBindGroup(1,UG,[256*slot++]);pass.dispatchWorkgroups(...size)}
  async function flush(){if(!enc)return;close();device.queue.writeBuffer(uniform,0,params,0,64*slot);device.queue.submit([enc.finish()]);enc=null;slot=0;count=0;const d=device.queue.onSubmittedWorkDone();if(waiting)await waiting;waiting=d;check();if(gpu.lost)throw Error(gpu.lost);tell(Math.min(.99,done/total));
   // Batches of about 60 ms keep the browser responsive.
   const now=performance.now(),spent=Math.max(1,now-last);last=now;block=Math.max(1,Math.min(200,Math.round(block*Math.max(.5,Math.min(2,60/spent)))))}
  // Before each step there must be room for what it needs in this batch.
  const turn=async()=>{done++;if(++count>=block||slot>244)await flush()};
  const a={i:0,t:0},e={i:0},walk=(q,G)=>{if(p.tilted)run('slope',G[q.i],whole);run(p.tilted?'tilted':'plain',G[q.i],whole)};
  const lit=()=>{walk(a,GA);a.i^=1;const t=a.t++;if(t<p.w.length)run('light',GA[a.i],[1],t)};
  if(!back){
   for(let t=0;t<steps;t++){
    if(t>=n&&(t-n)%stride===0)run('listen',GB[e.i],recs,0,0,(t-n)/stride);if(t===steps-1)break;
    walk(e,GB);run('scatter',GB[e.i],part);e.i^=1;lit();await turn();
   }
  }else{
   const saved=Array.from({length:slots},()=>make(16*N,B.COPY_DST|B.COPY_SRC)),store=i=>{begin();close();enc.copyBufferToBuffer(A[a.i],0,saved[i],0,8*N);enc.copyBufferToBuffer(A[1-a.i],0,saved[i],8*N,8*N);return {i,t:a.t}},load=c=>{begin();close();enc.copyBufferToBuffer(saved[c.i],0,A[a.i],0,8*N);enc.copyBufferToBuffer(saved[c.i],8*N,A[1-a.i],0,8*N);a.t=c.t};
   const receive=t=>{if(t>=n&&(t-n)%stride===0)run('receive',GB[e.i],recs,0,0,(t-n)/stride)};
   async function reverse(c,to,free){
    const from=c.t;if(a.t!==from)load(c);
    if(to-from<=piece){
     for(let t=from;t<to;t++){run('keep',GA[a.i],part,0,t-from);lit();await turn()}
     for(let t=to-1;t>=from;t--){run('correlate',GB[e.i],part,0,t-from);walk(e,GB);e.i^=1;receive(t);await turn()}
     return;
    }
    const pieces=Math.ceil((to-from)/piece),use=S.share(pieces,free.length);
    const each=Math.ceil(pieces/(use+1))*piece,list=[c];for(let k=1;k<=use&&from+k*each<to;k++){while(a.t<from+k*each){lit();await turn()}list.push(store(free[k-1]))}
    let end=to,rest=free.slice(list.length-1);while(list.length){const q=list.pop();await reverse(q,end,rest);end=q.t;if(q.i!==c.i)rest=[...rest,q.i]}
   }
   receive(steps-1);await reverse(store(0),steps-1,Array.from({length:slots-1},(_,i)=>i+1));
  }
  await flush();await waiting;check();
  const fetch=async(from,at,length)=>{const r=make(length*4,B.MAP_READ|B.COPY_DST),c=device.createCommandEncoder();c.copyBufferToBuffer(from,at*4,r,0,length*4);device.queue.submit([c.finish()]);await r.mapAsync(GPUMapMode.READ);const v=new Float32Array(r.getMappedRange().slice(0));r.unmap();return v};
  if(back){const q=await fetch(image,0,2*cells),I=F(cells),L=F(cells);for(let i=0;i<cells;i++){I[i]=q[2*i];L[i]=q[2*i+1]}out=S.picture(p,s.guard,I,L)}
  else{const data=await fetch(list,dataAt,nrec*ns);if(data.some(v=>!Number.isFinite(v)))throw Error('Unstable wavefield. Lower anisotropy.');out={...t.row,data,ns}}
 }finally{const oom=await device.popErrorScope(),bad=await device.popErrorScope();for(const q of all)q.destroy();if(oom||bad)throw Error(oom?'The graphics card ran out of memory.':bad.message)}
 return out;
}
return {node,room,get able(){return !!navigator.gpu}};
})();

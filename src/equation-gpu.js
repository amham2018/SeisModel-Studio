/* The equation engine on the graphics card. The same loops as on the processor are put into as few passes over the grid as
   their neighbours allow, for a whole time step at once. The processor prepares the rock, the time step, the source and the edges. */
const equationGPU=(()=>{
'use strict';
const NAME=/([A-Za-z]+\d+|S)\[([kij])([^\]]*)\]/g,f=v=>{const t=String(Math.fround(v));return /[.e]/.test(t)?t:t+'.'};
const rename=(loops,map)=>loops.map(l=>({range:l.range,lines:l.lines.map(a=>a.map(s=>s.replace(NAME,(t,n,i,o)=>n==='S'?'0.':(map[n[0]]&&!/^[ABC]/.test(n)?map[n[0]]+n.slice(1):n)+'['+i+o+']')))}));
/* A loop may join a pass when it needs only its own cell from it. Walls stand between passes. */
function schedule(items){
 const levels=[],wrote=new Map(),near=new Map(),far=new Map(),get=(m,k)=>m.has(k)?m.get(k):-1;let floor=0;
 for(const it of items){
  if(it.wall){levels.push({wall:it.wall});floor=levels.length;for(const a of it.wall){wrote.set(a,floor-1);far.set(a,floor-1)}continue}
  let l=floor;const reads=[];for(const [t,e] of it.lines){for(const m of e.matchAll(NAME))if(m[2]==='k')reads.push([m[1],!!m[3]])}const writes=it.lines.map(([t])=>t.slice(0,t.indexOf('[')));
  for(const [a,away] of reads)l=Math.max(l,get(wrote,a)+(away?1:0));for(const a of writes)l=Math.max(l,get(far,a)+1,get(near,a),get(wrote,a));
  while(levels.length<=l)levels.push({loops:[]});levels[l].loops.push(it);for(const [a,away] of reads){const m=away?far:near;m.set(a,Math.max(get(m,a),l))}for(const a of writes)wrote.set(a,l);
 }
 return levels.filter(l=>l.wall||l.loops.length);
}
/* Shader text. F holds what changes, A what stays. */
function write(code,p){
 const {n,R,E,N,X}=p,size=N*X,slow=k=>code.fields[k].slow,fields=[...Array(n).keys()],four=p.order===4,whole=['R','X-R','R','N-R'],number=t=>new Function('X','N','R','E','return '+t)(X,N,R,E),cell=(t,e)=>({range:whole,lines:[[t+'[k]',e]]}),step=[];
 if(p.wall)step.push({wall:fields.map(k=>'U'+k)});
 if(code.rate)for(const k of fields)step.push(cell('V'+k,`(1.5*P${k}[k]-.5*Y${k}[k])*${f(1/p.dt)}`),cell('Y'+k,`P${k}[k]`));
 step.push(...rename(code.loops,{}));if(four){if(p.wall)step.push({wall:fields.map(k=>'O'+k)});step.push(...rename(code.loops,{U:'O',O:'Q',M:'K'}))}
 for(const k of fields)if(slow(k))step.push(cell('U'+k,`U${k}[k]+${f(1.5*p.dt)}*O${k}[k]-${f(.5*p.dt)}*P${k}[k]`),cell('P'+k,`O${k}[k]`));else step.push(cell('P'+k,`P${k}[k]+${f(p.d2)}*O${k}[k]${four?`+${f(p.d4)}*Q${k}[k]`:''}`),cell('U'+k,`U${k}[k]+P${k}[k]`));
 const look=[...(p.wall?[{wall:fields.map(k=>'U'+k)}]:[]),...rename(code.lookLoops,{O:'L'})],plans={step:schedule(step),look:schedule(look)},place=new Map(),still=new Map();let all=0,rest=0;
 const at=a=>{if(!place.has(a)){place.set(a,all);all+=size}return place.get(a)};for(const k of fields){at('U'+k);at('P'+k)}at('L0');
 p.C.forEach((a,i)=>{still.set('C'+i,rest);rest+=size});for(const k in p.W){still.set(k,rest);rest+=p.W[k].length}
 // Results that no other pass needs stay in the registers of their cell.
 const wanted=(plan,l,a)=>{if(!/^[TOQ]/.test(a))return true;for(let i=l+1;i<plan.length;i++){if(plan[i].wall){if(plan[i].wall.includes(a))return true;continue}for(const it of plan[i].loops)for(const [t,e] of it.lines){if([...e.matchAll(NAME)].some(m=>m[1]===a))return true;if(t===a+'[k]')return false}}return false};
 let body='';const names={};for(const [key,plan] of Object.entries(plans)){names[key]=[];plan.forEach((level,l)=>{const name=key+l;names[key].push({name,wall:!!level.wall});
  if(level.wall){body+=`@compute @workgroup_size(64)fn ${name}(@builtin(global_invocation_id)g:vec3u){if(g.x>=${X}){return;}let o=g.x*${N}+${E};${level.wall.map(a=>{const u=at(a),half=code.fields[+a.slice(1)].at>>1,s=p.even?'':'-';let t=!half&&p.top?`F[${u}+o]=0.;`:'';for(let k=1;k<=R+1;k++)t+=`F[${u}+o-${k}]=${s}F[${u}+o+${half?k-1:k}];`;return t}).join('')}}\n`;return}
  const local=new Set(),show=e=>e.replace(NAME,(t,a,i,o)=>{if(still.has(a))return `A[${still.get(a)}+${i}]`;if(!o&&local.has(a))return a+'_';return `F[${at(a)}+k${o.replace(/N/,String(N))}]`});let text='';
  for(const it of level.loops){const full=it.range.join()===whole.join();let t='';for(const [to,e] of it.lines){const a=to.slice(0,to.indexOf('[')),v=show(e.replace(/\bH\b/g,f(p.H)));if(full&&/^[TOQ]/.test(a)){t+=local.has(a)?`${a}_=${v};`:`var ${a}_=${v};`;local.add(a)}else t+=local.has(a)?`${a}_=${v};`:`F[${at(a)}+k]=${v};`}
   if(full)text+=t+'\n';else{const [a,b,c,d]=it.range.map(number);if(b>a&&d>c)text+=`if(i>=${a}&&i<${b}&&j>=${c}&&j<${d}){${t}}\n`}}
  for(const a of local)if(wanted(plan,l,a))text+=`F[${at(a)}+k]=${a}_;`;
  body+=`@compute @workgroup_size(16,8)fn ${name}(@builtin(global_invocation_id)g:vec3u){let j=g.x+${R};let i=g.y+${R};if(i>=${X-R}||j>=${N-R}){return;}let k=i*${N}+j;\n${text}}\n`})}
 // The source, the receivers and the pictures.
 const spots=[];for(const k of fields){const m=new Map();p.g1[k][0].forEach((c,i)=>m.set(c,[p.g1[k][1][i],0]));if(p.g2)p.g2[k][0].forEach((c,i)=>{const v=m.get(c)||[0,0];v[1]=p.g2[k][1][i];m.set(c,v)});for(const [c,[a,b]] of m)spots.push([at('U'+k)+c,slow(k)?0xffffffff:at('P'+k)+c,a,b])}
 const list=new ArrayBuffer(4*(4*spots.length+128*p.listen.length)),whole32=new Uint32Array(list),real=new Float32Array(list);spots.forEach((s,i)=>{whole32[4*i]=s[0];whole32[4*i+1]=s[1];real[4*i+2]=s[2];real[4*i+3]=s[3]});p.listen.forEach((l,r)=>l.forEach(([k,w],i)=>{const o=4*spots.length+128*r+2*i;whole32[o]=k;real[o+1]=w}));
 const traces=p.ns*p.listen.length,films=p.gap?Math.floor((p.ns-1)/p.gap)+1:0;
 body+=`@compute @workgroup_size(64)fn shoot(@builtin(global_invocation_id)g:vec3u){if(g.x>=${spots.length}){return;}let o=g.x*4;let u=B[o];let q=B[o+1];let a=bitcast<f32>(B[o+2]);let b=bitcast<f32>(B[o+3]);if(q==0xffffffffu){F[u]+=t.c*a;}else{let v=t.a*a+t.b*b;F[q]+=v;F[u]+=v;}}
@compute @workgroup_size(64)fn listen(@builtin(global_invocation_id)g:vec3u){if(g.x>=${p.listen.length}){return;}var v=0.;let o=${4*spots.length}+g.x*128;for(var n=0u;n<64;n++){v+=bitcast<f32>(B[o+2*n+1])*F[${at('L0')}+B[o+2*n]];}Z[g.x*${p.ns}+t.sample]=v;}
@compute @workgroup_size(16,8)fn picture(@builtin(global_invocation_id)g:vec3u){if(g.y>=${p.mx}||g.x>=${p.mz}){return;}Z[${traces}+t.film*${p.mx*p.mz}+g.y*${p.mz}+g.x]=F[${at('L0')}+(g.y*${p.fx}+${E})*${N}+g.x*${p.fz}+${E}];}`;
 return {names,list,traces,films,all,rest,still,spots:spots.length,passes:plans.step.length,text:`struct Now{a:f32,b:f32,c:f32,sample:u32,film:u32}
@group(0)@binding(0)var<storage,read_write>F:array<f32>;@group(0)@binding(1)var<storage,read>A:array<f32>;@group(0)@binding(2)var<storage,read>B:array<u32>;@group(0)@binding(3)var<storage,read_write>Z:array<f32>;@group(1)@binding(0)var<uniform>t:Now;\n`+body};
}
async function run(code,p,progress=()=>{},check=()=>{}){
 const gpu=await waveGPUOpen(),{device}=gpu,w=write(code,p),out=w.traces+w.films*p.mx*p.mz,most=gpu.most/4;if(Math.max(w.all,w.rest,out)>most)throw Error('This model needs more memory than the graphics card gives to one page');
 const V=GPUShaderStage.COMPUTE,B=GPUBufferUsage,buffers=[],make=(size,usage)=>{const b=device.createBuffer({size:Math.max(16,size),usage});buffers.push(b);return b};let trouble=null;device.pushErrorScope('out-of-memory');device.pushErrorScope('validation');let scopes=2;const settle=async()=>{while(scopes){scopes--;const e=await device.popErrorScope();if(e)trouble||=e.message}if(trouble)throw Error(trouble)};
 try{
  const layout=device.createBindGroupLayout({entries:['storage','read-only-storage','read-only-storage','storage'].map((type,binding)=>({binding,visibility:V,buffer:{type}}))}),module=device.createShaderModule({code:w.text}),shape=device.createPipelineLayout({bindGroupLayouts:[layout,gpu.step]}),pipe={};
  await Promise.all([...w.names.step.map(a=>a.name),...w.names.look.map(a=>a.name),'shoot','listen','picture'].map(async entryPoint=>{pipe[entryPoint]=await device.createComputePipelineAsync({layout:shape,compute:{module,entryPoint}})}));check();
  const F=make(4*w.all,B.STORAGE),A=make(4*w.rest,B.STORAGE|B.COPY_DST),L=make(w.list.byteLength,B.STORAGE|B.COPY_DST),Z=make(4*out,B.STORAGE|B.COPY_SRC),most=256,now=make(256*most,B.UNIFORM|B.COPY_DST);p.C.forEach((a,i)=>device.queue.writeBuffer(A,4*w.still.get('C'+i),a));for(const k in p.W)device.queue.writeBuffer(A,4*w.still.get(k),p.W[k]);device.queue.writeBuffer(L,0,w.list);
  const group=device.createBindGroup({layout,entries:[F,A,L,Z].map((buffer,binding)=>({binding,resource:{buffer}}))}),time=device.createBindGroup({layout:gpu.step,entries:[{binding:0,resource:{buffer:now,size:256}}]});await settle();check();
  const grid=[Math.ceil((p.N-2*p.R)/16),Math.ceil((p.X-2*p.R)/8)],line=[Math.ceil(p.X/64)],wave=t=>{const y=(Math.PI*p.hz*t)**2;return (1-2*y)*Math.exp(-y)},data=new ArrayBuffer(256*most),R=new Float32Array(data),I=new Uint32Array(data);let block=4,last=performance.now(),waiting=null;
  for(let t=0;t<=p.steps;){
   const many=Math.min(block,p.steps+1-t,most),c=device.createCommandEncoder(),pass=c.beginComputePass();pass.setBindGroup(0,group);const go=(name,size)=>{pass.setPipeline(pipe[name]);pass.dispatchWorkgroups(...size)};
   for(let q=0;q<many;q++,t++){
    const s=(t-p.before)*p.dt,a=wave(s),aa=(wave(s+p.dt)-2*a+wave(s-p.dt))/p.d2,o=64*q,j=(t-p.before)/p.every,read=t>=p.before&&Number.isInteger(j);R[o]=p.d2*a+p.d4*aa;R[o+1]=p.d4*a;R[o+2]=p.dt*(1.5*a-.5*wave(s-p.dt));I[o+3]=read?j:0;I[o+4]=read&&p.gap?Math.floor(j/p.gap):0;pass.setBindGroup(1,time,[256*q]);
    if(read){for(const l of w.names.look)go(l.name,l.wall?line:grid);go('listen',[Math.ceil(p.listen.length/64)]);if(p.gap&&j%p.gap===0)go('picture',[Math.ceil(p.mz/16),Math.ceil(p.mx/8)])}
    if(t===p.steps)continue;for(const l of w.names.step)go(l.name,l.wall?line:grid);if(Math.abs(s)<2/p.hz)go('shoot',[Math.ceil(w.spots/64)]);
   }
   pass.end();device.queue.writeBuffer(now,0,data,0,256*many);device.queue.submit([c.finish()]);const done=device.queue.onSubmittedWorkDone();if(waiting)await waiting;waiting=done;check();if(gpu.lost)throw Error(gpu.lost);progress(Math.min(1,t/p.steps));
   const clock=performance.now(),spent=Math.max(1,clock-last);last=clock;block=Math.max(1,Math.min(most,Math.round(block*Math.max(.5,Math.min(2,60/spent)))));
  }
  await waiting;check();const read=make(4*out,B.MAP_READ|B.COPY_DST),c=device.createCommandEncoder();c.copyBufferToBuffer(Z,0,read,0,4*out);device.queue.submit([c.finish()]);await read.mapAsync(GPUMapMode.READ);const all=new Float32Array(read.getMappedRange().slice(0));read.unmap();
  const traces=all.slice(0,w.traces),s=p.mx*p.mz,movie=Array.from({length:w.films},(_,i)=>all.slice(w.traces+i*s,w.traces+(i+1)*s))
   ,stop=()=>{const e=Error('The wave grows without limit. These equations are not stable in this rock.');e.wave=true;throw e};if(!traces.every(Number.isFinite))stop();let quiet=0;for(const [i,m] of movie.entries()){let e=0;for(const v of m){const a=Math.abs(v);if(a>e||a!==a)e=a}if(!Number.isFinite(e)||quiet&&e>1e6*quiet)stop();if(i*p.gap*p.sample>1.35/p.hz)quiet||=e}
  return {gpu:true,passes:w.passes,traces,ns:p.ns,dt:p.dt,steps:p.steps,order:p.order,movie,mx:p.mx,mz:p.mz,gap:p.gap*p.sample,size:[p.X,p.N]};
 }finally{while(scopes){scopes--;device.popErrorScope().catch(()=>{})}for(const b of buffers)b.destroy()}
}
return {run,write,schedule};
})();

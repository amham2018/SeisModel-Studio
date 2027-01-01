/* The equation engine for volumes on the graphics card. The list of loops of one time step is put into few passes. The arrays
   are spread over up to six buffers, because one buffer of a card has a limit that large volumes pass. */
const equationVolumeGPU=(()=>{
'use strict';
const V=waveVolumeEquation,NAME=/([A-Za-z]+\d+|S)\[([kiljm])([-+]\d+)?\]/g,f=v=>{const t=String(Math.fround(v));return /[.e]/.test(t)?t:t+'.'};
function write(code,p,most){
 const {n,R,E,N,X,Y,w}=p,size=X*Y*N,P2=Y*N,guard=(R+1)*P2,slow=k=>code.fields[k].slow,fields=[...Array(n).keys()],whole=w.whole.join();
 const see=code.direct<0?[...(p.wall?[{wall:fields.map(k=>'U'+k)}]:[]),...w.look]:p.wall?[{wall:['U'+code.direct]}]:[],shown=code.direct<0?'L0':'U'+code.direct,plans={step:equationGPU.schedule(V.turn(code,w,p)),look:equationGPU.schedule(see)},rooms=[],place=new Map(),limit=Math.floor(most)-guard-4;
 const put=(a,c)=>{if(c>limit)throw Error('This volume is larger than the graphics card gives to one buffer');let b=rooms.findIndex(r=>r+c<=limit);if(b<0){if(rooms.length===6)throw Error('This volume needs more memory than the graphics card gives to one page');b=rooms.push(0)-1}place.set(a,[b,rooms[b]+guard]);rooms[b]+=c},room=a=>a[0]==='M'||a[0]==='K'?w.memory[+a.slice(1)]:size,at=a=>{if(!place.has(a))put(a,room(a));return place.get(a)};
 const fixed=[];p.C.forEach((a,i)=>{put('C'+i,size);fixed.push(['C'+i,a])});for(const k in p.W){put(k,p.W[k].length);fixed.push([k,p.W[k]])}for(const k of fields){at('U'+k);at('P'+k)}at(shown);
 const wanted=(plan,l,a)=>{if(!/^[TOQ]/.test(a))return true;for(let i=l+1;i<plan.length;i++){if(plan[i].wall){if(plan[i].wall.includes(a))return true;continue}for(const it of plan[i].loops)for(const [t,e] of it.lines){if([...e.matchAll(NAME)].some(m=>m[1]===a))return true;if(t===a+'[k]')return false}}return false};
 let body='';const names={};for(const [key,plan] of Object.entries(plans)){names[key]=[];plan.forEach((level,q)=>{const name=key+q;names[key].push({name,wall:!!level.wall});
  if(level.wall){body+=`@compute @workgroup_size(8,8)fn ${name}(@builtin(global_invocation_id)g:vec3u){if(g.x>=${Y}||g.y>=${X}){return;}let o=(g.y*${Y}+g.x)*${N}+${E};${level.wall.map(a=>{const [b,u]=at(a),half=code.fields[+a.slice(1)].at>>1&1,s=p.even?'':'-';let t=!half&&p.top?`G${b}[${u}+o]=0.;`:'';for(let k=1;k<=R+1;k++)t+=`G${b}[${u-k}+o]=${s}G${b}[${u+(half?k-1:k)}+o];`;return t}).join('')}}\n`;return}
  const local=new Set(),cell=(a,i,o)=>{const [b,u]=at(a);return `G${b}[${i}+${u+Number(o||0)}]`},show=e=>e.replace(NAME,(t,a,i,o)=>i==='k'&&!o&&local.has(a)?a+'_':cell(a,i,o)).replace(/\bH\b/g,f(p.H));let text='';
  for(const it of level.loops){let t='';for(const [to,e] of it.lines){const a=to.slice(0,to.indexOf('[')),i=to[to.indexOf('[')+1],v=show(e);if(it.range.join()===whole&&/^[TOQ]/.test(a)){t+=local.has(a)?`${a}_=${v};`:`var ${a}_=${v};`;local.add(a)}else t+=i==='k'&&local.has(a)?`${a}_=${v};`:`${cell(a,i)}=${v};`}
   if(it.range.join()===whole)text+=t+'\n';else{const [a,b,c,d,x,y]=it.range,m=it.m;text+=`if(i>=${a}&&i<${b}&&l>=${c}&&l<${d}&&j>=${x}&&j<${y}){let m=u32(i32(i)*${m[0]}+i32(l)*${m[1]}+i32(j)+(${m[2]}));${t}}\n`}}
  for(const a of local)if(wanted(plan,q,a))text+=cell(a,'k')+`=${a}_;`;
  body+=`@compute @workgroup_size(16,4,2)fn ${name}(@builtin(global_invocation_id)g:vec3u){let j=g.x+${R};let l=g.y+${R};let i=g.z+${R};if(i>=${X-R}||l>=${Y-R}||j>=${N-R}){return;}let k=(i*${Y}+l)*${N}+j;\n${text}}\n`})}
 // The source enters the wave and its last change. Entries of one field stand together.
 const spots=[],runs=[];for(const k of fields){const m=new Map();p.g1[k][0].forEach((c,i)=>m.set(c,[p.g1[k][1][i],0]));if(p.g2)p.g2[k][0].forEach((c,i)=>{const v=m.get(c)||[0,0];v[1]=p.g2[k][1][i];m.set(c,v)});if(!m.size)continue;const from=spots.length,[b,u]=at('U'+k),[b2,q]=at('P'+k);for(const [c,[a,d]] of m)spots.push([c,a,d]);runs.push({name:'shoot'+k,count:m.size});
  body+=`@compute @workgroup_size(64)fn shoot${k}(@builtin(global_invocation_id)g:vec3u){if(g.x>=${m.size}){return;}let o=(g.x+${from})*3;let c=B[o];let a=bitcast<f32>(B[o+1]);let d=bitcast<f32>(B[o+2]);${slow(k)?`G${b}[${u}+c]+=t.c*a;`:`let v=t.a*a+t.b*d;G${b}[${u}+c]+=v;G${b2}[${q}+c]+=v;`}}\n`}
 let long=0;const start=3*spots.length,head=start+p.listen.length+1;for(const l of p.listen)long+=l.length;const list=new ArrayBuffer(4*(head+2*long)),u32=new Uint32Array(list),f32=new Float32Array(list);spots.forEach((s,i)=>{u32[3*i]=s[0];f32[3*i+1]=s[1];f32[3*i+2]=s[2]});let c=0;p.listen.forEach((l,i)=>{u32[start+i]=c;for(const [k,v] of l){u32[head+2*c]=k;f32[head+2*c+1]=v;c++}});u32[start+p.listen.length]=c;
 const traces=p.ns*p.listen.length,films=p.gap?Math.floor((p.ns-1)/p.gap)+1:0,cuts=[[p.mx,p.mz],[p.my,p.mz],[p.mx,p.my]],one=cuts.reduce((a,[x,y])=>a+x*y,0),[sb,su]=at(shown),spot=[`((g.y*${p.thin}+${E})*${Y}+${p.cut.l+E})*${N}+g.x*${p.thin}+${E}`,`(${p.cut.i+E}*${Y}+g.y*${p.thin}+${E})*${N}+g.x*${p.thin}+${E}`,`((g.y*${p.thin}+${E})*${Y}+g.x*${p.thin}+${E})*${N}+${p.cut.j+E}`];
 body+=`@compute @workgroup_size(64)fn listen(@builtin(global_invocation_id)g:vec3u){if(g.x>=${p.listen.length}){return;}var v=0.;for(var n=B[${start}+g.x];n<B[${start+1}+g.x];n++){v+=bitcast<f32>(B[${head+1}+2*n])*G${sb}[${su}+B[${head}+2*n]];}Z[g.x*${p.ns}+t.sample]=v;}\n`;let before=0;cuts.forEach(([a,b],i)=>{body+=`@compute @workgroup_size(8,8)fn cut${i}(@builtin(global_invocation_id)g:vec3u){if(g.y>=${a}||g.x>=${b}){return;}Z[${traces+before}+t.film*${one}+g.y*${b}+g.x]=G${sb}[${su}+${spot[i]}];}\n`;before+=a*b});
 while(rooms.length<6)rooms.push(0);
 return {names,runs,list,traces,films,cuts,one,rooms:rooms.map(r=>r+guard),used:rooms.map(r=>r>0),fixed,place,passes:plans.step.length,text:'struct Now{a:f32,b:f32,c:f32,sample:u32,film:u32}\n'+rooms.map((_,i)=>`@group(0)@binding(${i})var<storage,read_write>G${i}:array<f32>;`).join('')+`@group(0)@binding(6)var<storage,read>B:array<u32>;@group(0)@binding(7)var<storage,read_write>Z:array<f32>;@group(1)@binding(0)var<uniform>t:Now;\n`+body};
}
async function run(code,p,progress=()=>{},check=()=>{}){
 const gpu=await waveGPUOpen(),{device}=gpu,w=write(code,p,gpu.most/4),out=w.traces+w.films*w.one;if(out>gpu.most/4)throw Error('The records need more memory than the graphics card gives to one page');
 const S=GPUShaderStage.COMPUTE,B=GPUBufferUsage,buffers=[],make=(size,usage)=>{const b=device.createBuffer({size:Math.max(16,size),usage});buffers.push(b);return b};let trouble=null,scopes=2;device.pushErrorScope('out-of-memory');device.pushErrorScope('validation');const settle=async()=>{while(scopes){scopes--;const e=await device.popErrorScope();if(e)trouble||=e.message}if(trouble)throw Error(trouble)};
 try{
  const layout=device.createBindGroupLayout({entries:Array.from({length:8},(_,binding)=>({binding,visibility:S,buffer:{type:binding===6?'read-only-storage':'storage'}}))}),module=device.createShaderModule({code:w.text}),shape=device.createPipelineLayout({bindGroupLayouts:[layout,gpu.step]}),pipe={};
  await Promise.all([...w.names.step,...w.names.look,...w.runs,{name:'listen'},...w.cuts.map((_,i)=>({name:'cut'+i}))].map(async({name})=>{pipe[name]=await device.createComputePipelineAsync({layout:shape,compute:{module,entryPoint:name}})}));check();
  const G=w.rooms.map((r,i)=>make(w.used[i]?4*r:16,B.STORAGE|B.COPY_DST)),L=make(w.list.byteLength,B.STORAGE|B.COPY_DST),Z=make(4*out,B.STORAGE|B.COPY_SRC),most=256,now=make(256*most,B.UNIFORM|B.COPY_DST);for(const [k,a] of w.fixed){const [b,u]=w.place.get(k);device.queue.writeBuffer(G[b],4*u,a)}device.queue.writeBuffer(L,0,w.list);
  const group=device.createBindGroup({layout,entries:[...G,L,Z].map((buffer,binding)=>({binding,resource:{buffer}}))}),time=device.createBindGroup({layout:gpu.step,entries:[{binding:0,resource:{buffer:now,size:256}}]});await settle();check();
  const grid=[Math.ceil((p.N-2*p.R)/16),Math.ceil((p.Y-2*p.R)/4),Math.ceil((p.X-2*p.R)/2)],flat=[Math.ceil(p.Y/8),Math.ceil(p.X/8)],wave=t=>{const y=(Math.PI*p.hz*t)**2;return (1-2*y)*Math.exp(-y)},data=new ArrayBuffer(256*most),F=new Float32Array(data),I=new Uint32Array(data);let block=2,last=performance.now(),waiting=null;
  for(let t=0;t<=p.steps;){
   const many=Math.min(block,p.steps+1-t,most),c=device.createCommandEncoder(),pass=c.beginComputePass();pass.setBindGroup(0,group);const go=(name,size)=>{pass.setPipeline(pipe[name]);pass.dispatchWorkgroups(...size)};
   for(let q=0;q<many;q++,t++){
    const s=(t-p.before)*p.dt,a=wave(s),aa=(wave(s+p.dt)-2*a+wave(s-p.dt))/p.d2,o=64*q,j=(t-p.before)/p.every,read=t>=p.before&&Number.isInteger(j);F[o]=p.d2*a+p.d4*aa;F[o+1]=p.d4*a;F[o+2]=p.dt*(1.5*a-.5*wave(s-p.dt));I[o+3]=read?j:0;I[o+4]=read&&p.gap?Math.floor(j/p.gap):0;pass.setBindGroup(1,time,[256*q]);
    if(read){for(const l of w.names.look)go(l.name,l.wall?flat:grid);go('listen',[Math.ceil(p.listen.length/64)]);if(p.gap&&j%p.gap===0)w.cuts.forEach(([x,y],i)=>go('cut'+i,[Math.ceil(y/8),Math.ceil(x/8)]))}
    if(t===p.steps)continue;for(const l of w.names.step)go(l.name,l.wall?flat:grid);if(Math.abs(s)<2/p.hz)for(const r of w.runs)go(r.name,[Math.ceil(r.count/64)]);
   }
   pass.end();device.queue.writeBuffer(now,0,data,0,256*many);device.queue.submit([c.finish()]);const done=device.queue.onSubmittedWorkDone();if(waiting)await waiting;waiting=done;check();if(gpu.lost)throw Error(gpu.lost);progress(Math.min(1,t/p.steps));
   const clock=performance.now(),spent=Math.max(1,clock-last);last=clock;block=Math.max(1,Math.min(most,Math.round(block*Math.max(.5,Math.min(2,60/spent)))));
  }
  await waiting;check();const read=make(4*out,B.MAP_READ|B.COPY_DST),c=device.createCommandEncoder();c.copyBufferToBuffer(Z,0,read,0,4*out);device.queue.submit([c.finish()]);await read.mapAsync(GPUMapMode.READ);const all=new Float32Array(read.getMappedRange().slice(0));read.unmap();
  const traces=all.slice(0,w.traces),movie=Array.from({length:w.films},(_,i)=>{let o=w.traces+i*w.one;return w.cuts.map(([x,y])=>all.slice(o,o+=x*y))});if(!traces.every(Number.isFinite)||movie.length>8&&K(movie.at(-1))>1e6*Math.max(...movie.map(K).slice(0,movie.length>>1))){const e=Error('The wave grows without limit. These equations are not stable in this rock.');e.wave=true;throw e}
  const {C,W,g1,g2,S:_,w:_w,listen,...rest}=p;return {gpu:true,passes:w.passes,traces,movie,...rest};
 }finally{while(scopes){scopes--;device.popErrorScope().catch(()=>{})}for(const b of buffers)b.destroy()}
}
const K=m=>{let e=0;for(const a of m)for(const v of a){const q=Math.abs(v);if(q>e||q!==q)e=q}return e};
return {run,write};
})();

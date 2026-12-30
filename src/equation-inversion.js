/* The rock from the records, for any equations of the equation engine. The loops of a time step are linear in the waves, so the
   same loops read backwards give the exact gradient of the misfit for every property of the rock. */
const waveInversionSource=X=>{
'use strict';
const NAME=/^([A-Za-z]\w*)\[([kij])(.*)\]$/;
/* One expression as a sum of terms: number, rock factors, and one array with its offset. */
function terms(s,H){
 const T=s.match(/[A-Za-z]\w*\[[^\]]*\]|\d+\.?\d*(?:e[-+]?\d+)?|\.\d+|[-+*()]|H/gi);let i=0;const one=n=>[{n,by:[],a:null}],times=(a,b)=>a.flatMap(p=>b.map(q=>({n:p.n*q.n,by:[...p.by,...q.by],a:p.a||q.a,off:p.a?p.off:q.off})));
 const sum=()=>{let a=term();while(T[i]==='+'||T[i]==='-'){const s=T[i++]==='-'?-1:1;a=a.concat(term().map(q=>({...q,n:s*q.n})))}return a},term=()=>{let a=atom();while(T[i]==='*'){i++;a=times(a,atom())}return a},atom=()=>{const t=T[i++];if(t==='('){const a=sum();i++;return a}if(t==='-')return atom().map(q=>({...q,n:-q.n}));if(t==='H')return one(H);const m=NAME.exec(t);if(!m)return one(+t);if(/^[ABC]/.test(m[1]))return [{n:1,by:[t],a:null}];let x=0,z=0;for(const q of m[3].match(/[-+]\d+(\*N)?/g)||[])q.endsWith('N')?x+=parseInt(q):z+=parseInt(q);return [{n:1,by:[],a:m[1],off:[x,z]}]};
 return sum();
}
const place=(a,x,z,s=1)=>a+'[k'+(x?(s*x>0?'+':'-')+Math.abs(x)+'*N':'')+(z?(s*z>0?'+':'-')+Math.abs(z):'')+']',num=v=>v<0?'(-'+-v+')':String(v),whole=['R','X-R','R','N-R'],cell=(t,e)=>({range:whole,lines:[[t+'[k]',e]]});
/* The loops backwards. bU is what the misfit says about U, G what it says about a coefficient of the rock. */
function backwards(loops,H){
 const out=[];for(const {range,lines} of [...loops].reverse())for(const [to,e] of [...lines].reverse()){
  const A='b'+to.slice(0,to.indexOf('[')),into=new Map(),grad=new Map(),own=[];
  for(const q of terms(e,H)){
   const far=q.off[0]||q.off[1];if(q.a!=='S'){if('b'+q.a===A)own.push([num(q.n),...q.by,A+'[k]'].join('*'));else{const b='b'+q.a;if(!into.has(b))into.set(b,[]);into.get(b).push([num(q.n),...q.by.map(c=>c.replace('[k]',place('',q.off[0],q.off[1],-1))),place(A,q.off[0],q.off[1],-1)].join('*'));if(far&&range.join()!==whole.join())throw Error('An edge reaches too far.')}}
   q.by.forEach((c,i)=>{if(c[0]!=='C')return;const g='G'+c.slice(1,c.indexOf('[')),rest=q.by.filter((_,l)=>l!==i).join('*')||'1',key=g+'|'+rest;if(!grad.has(key))grad.set(key,{g,rest,list:[]});grad.get(key).list.push(num(q.n)+'*'+place(q.a,...q.off))});
  }
  const part=[...[...into].map(([b,l])=>[b+'[k]',b+'[k]+'+l.join('+')]),...[...grad.values()].map(v=>[v.g+'[k]',v.g+'[k]+'+A+'[k]*'+v.rest+'*('+v.list.join('+')+')'])];if(part.length)out.push({range,lines:part});out.push({range,lines:[[A+'[k]',own.join('+')||'0']]});
 }
 return out;
}
/* Records of other physics have another wavelet. fit finds, for one shot, the filter that brings the records s closest to d, and gives
   the misfit, what is left, and what the misfit says about s. */
function fit(s,d,ns){
 let n=1;while(n<2*ns)n*=2;const traces=s.length/ns,half=n/2+1,cs=Float64Array.from({length:n/2},(_,k)=>Math.cos(2*Math.PI*k/n)),sn=Float64Array.from({length:n/2},(_,k)=>Math.sin(2*Math.PI*k/n));
 const fft=(a,b,back)=>{for(let i=1,j=0;i<n;i++){let m=n>>1;for(;j&m;m>>=1)j^=m;j^=m;if(i<j){[a[i],a[j]]=[a[j],a[i]];[b[i],b[j]]=[b[j],b[i]]}}for(let l=2;l<=n;l*=2)for(let i=0,h=l/2,q=n/l;i<n;i+=l)for(let k=0;k<h;k++){const c=cs[k*q],w=back?sn[k*q]:-sn[k*q],u=i+k,v=u+h,x=a[v]*c-b[v]*w,y=a[v]*w+b[v]*c;a[v]=a[u]-x;b[v]=b[u]-y;a[u]+=x;b[u]+=y}};
 const wave=(x,i)=>{const a=new Float64Array(n),b=new Float64Array(n);for(let j=0;j<ns;j++)a[j]=x[i*ns+j];fft(a,b);return [a,b]},S=[],T=[],up=[new Float64Array(n),new Float64Array(n)],down=new Float64Array(n);for(let i=0;i<traces;i++){const [a,b]=S[i]=wave(s,i),[c,e]=T[i]=wave(d,i);for(let k=0;k<n;k++){up[0][k]+=a[k]*c[k]+b[k]*e[k];up[1][k]+=a[k]*e[k]-b[k]*c[k];down[k]+=a[k]**2+b[k]**2}}
 // The damping follows the energy of s, so the size of s does not matter. Its share of the gradient is kept.
 let energy=0,size=0;for(const v of s)energy+=v*v;const eps=1e-4*energy||1,fr=up[0].map((v,k)=>v/(down[k]+eps)),fi=up[1].map((v,k)=>v/(down[k]+eps)),left=new Float32Array(s.length),adjoint=new Float32Array(s.length);let misfit=0;for(let k=0;k<n;k++)size+=(fr[k]**2+fi[k]**2)/2/n;misfit=eps*size;
 for(let i=0;i<traces;i++){const [a,b]=S[i],[c,e]=T[i],x=new Float64Array(n),y=new Float64Array(n),u=new Float64Array(n),v=new Float64Array(n);for(let k=0;k<n;k++){x[k]=fr[k]*a[k]-fi[k]*b[k]-c[k];y[k]=fr[k]*b[k]+fi[k]*a[k]-e[k];misfit+=(x[k]**2+y[k]**2)/2/n;u[k]=fr[k]*x[k]+fi[k]*y[k];v[k]=fr[k]*y[k]-fi[k]*x[k]}fft(x,y,true);fft(u,v,true);for(let j=0;j<ns;j++){left[i*ns+j]=-x[j]/n;adjoint[i*ns+j]=u[j]/n+2e-4*size*s[i*ns+j]}}
 return {misfit,left,adjoint};
}
/* Shots over one rock: records, misfit and, when wanted, the gradient for the named properties. */
function shoot({text,g,rock,shots,given=0,seen=null,want=null,scale=false},tick=()=>{}){
 const code=typeof text==='string'?X.compile(text):text,n=code.fields.length,ids=[...Array(n).keys()],slow=ids.map(f=>!!code.fields[f].slow);if(want&&code.used.some(w=>w.includes('~')))throw Error('Equations with smooth() cannot be turned around. Use the rock itself.');
 const own=code.used.some(w=>w==='xs'||w==='zs'),result={misfit:0,power:0,records:[],left:[]};let kit=null;const grad=want?Object.fromEntries(want.map(w=>[w,new Float64Array(g.nx*g.nz)])):null,light=want?new Float64Array(g.nx*g.nz):null;
 shots.forEach((shot,number)=>{
  const it=X.solve(code,{...g,shot},rock,{prepare:true,given,order:2});let r;while(!(r=it.next()).done);const p=r.value,{R,E,N}=p,size=N*p.X,lead=p.before/p.every,ns=p.ns+lead,first=p.before,last=p.steps;given=p.every;
  if(!kit){
   const change=ids.flatMap(f=>slow[f]?[cell('U'+f,`U${f}[k]+${1.5*p.dt}*O${f}[k]-${.5*p.dt}*P${f}[k]`),cell('P'+f,`O${f}[k]`)]:[cell('P'+f,`P${f}[k]+${p.d2}*O${f}[k]`),cell('U'+f,`U${f}[k]+P${f}[k]`)]),rate=code.rate?ids.flatMap(f=>[cell('V'+f,`(1.5*P${f}[k]-0.5*Y${f}[k])*${1/p.dt}`),cell('Y'+f,`P${f}[k]`)]):[],make=[...rate,...code.loops],look=code.lookLoops.map(l=>({range:l.range,lines:l.lines.map(a=>a.map(s=>s.replace(/\bO0\[/g,'L0[')))}));
   // Numbers near the limit of 32 bits are slow for the processor. Far ahead of the wave they become zero.
   const calm=change.map(l=>({range:l.range,lines:l.lines.map(([t,e])=>[t,'(('+e+')+1e-20)-1e-20'])})),still=loops=>loops.map(l=>l.range.join()!==whole.join()?l:{range:l.range,lines:l.lines.map(([t,e])=>/^b[UP]\d/.test(t)&&e!=='0'?[t,'(('+e+')+1e-20)-1e-20']:[t,e])});
   const parts=[make,calm,look,...(want?[still(backwards([...make,...change],p.H)),backwards(look,p.H)]:[])],names=new Set(['L0','S','U0']);for(const q of parts)for(const l of q)for(const a of l.lines)for(const m of a.join(' ').matchAll(/([A-Za-z]\w*)\[([kij])/g))names.add(m[1]);for(const f of ids){names.add('U'+f);names.add('P'+f)}
   const list=[...names],memory=new WebAssembly.Memory({initial:Math.ceil(4*(list.length+1)*(size+16)/65536)+1}),a={};let at=16*Math.ceil((R+1)*N/4);for(const q of list){a[q]=new Float32Array(memory.buffer,at,size);at+=16*Math.ceil(size/4)+16}
   const x=new WebAssembly.Instance(new WebAssembly.Module(X.machine(parts.map(loops=>({loops,place:q=>a[q].byteOffset})),{N,X:p.X,R,E,H:p.H})),{m:{m:memory}}).exports;kit={a,x,total:{},list,state:list.filter(q=>/^[UPMY]\d/.test(q)),adjoint:list.filter(q=>/^b/.test(q)),sums:list.filter(q=>/^G/.test(q))};
  }
  const {a,x,state}=kit;p.C.forEach((c,i)=>a['C'+i]?.set(c));for(const k in p.W)a[k]?.set(p.W[k]);
  const each=(b,go)=>{if(!p.wall)return;for(const f of ids){const u=a[b+'U'+f],half=code.fields[f].at>>1;for(let i=0;i<p.X;i++)go(u,i*N+E,half)}},mirror=()=>each('',(u,o,half)=>{if(!half&&p.top)u[o]=0;for(let k=1;k<=R+1;k++)u[o-k]=p.even?u[half?o+k-1:o+k]:-u[half?o+k-1:o+k]}),fold=()=>each('b',(u,o,half)=>{for(let k=R+1;k>0;k--){u[half?o+k-1:o+k]+=p.even?u[o-k]:-u[o-k];u[o-k]=0}if(!half&&p.top)u[o]=0});
  // Inside, the waves have a size of about one.
  let boost=0;for(const [,l] of p.g1)for(const v of l)boost=Math.max(boost,Math.abs(v));boost=1/(p.d2*boost||1);
  const wave=t=>{const y=(Math.PI*p.hz*(t-first)*p.dt)**2;return (1-2*y)*Math.exp(-y)},source=t=>{const w=boost*wave(t);for(let i=0;i<p.S[0].length;i++)a.S[p.S[0][i]]=w*p.S[1][i]},records=new Float32Array(ns*p.listen.length),sample=t=>t%p.every===0?t/p.every:-1;// from the first moment of the source
  const forward=t=>{source(t);mirror();x.f0();x.f1()},clear=()=>{for(const q of kit.list)if(!/^[ABCG]/.test(q))a[q].fill(0)};clear();
  const leap=Math.max(4,Math.ceil(Math.sqrt(last))),marks=[];
  for(let t=0;t<=last;t++){if(want&&t%leap===0&&t<last)marks.push(state.map(q=>a[q].slice()));const j=sample(t);if(j>=0){mirror();x.f2();p.listen.forEach((l,i)=>{let v=0;for(const [k,w] of l)v+=w*a.L0[k];records[i*ns+j]=v/boost});if(light&&j%4===0)for(let i=0;i<g.nx;i++)for(let k=0;k<g.nz;k++)light[i*g.nz+k]+=(a.L0[(i+E)*N+k+E]/boost)**2}if(t<last)forward(t)}
  if(!records.every(Number.isFinite))throw Error('The wave grows without limit in this rock.');
  result.records.push(records);const data=seen?.[number];if(!data){tick(number+1);return}
  let rest;if(scale){// A receiver inside the source hears its push, which other equations describe in another way. Those few do not count.
   const far=a=>{const b=a.slice();g.receivers.forEach((r,i)=>{if(Math.hypot(r.x-shot.x,r.z-shot.z)<6*g.h)b.fill(0,i*ns,(i+1)*ns)});return b},d=far(data);for(const v of d)result.power+=v*v/2;const q=fit(far(records),d,ns);rest=q.adjoint;result.misfit+=q.misfit;result.left.push(q.left)}else{for(const v of data)result.power+=v*v/2;rest=records.map((v,i)=>v-data[i]);let e=0;for(const v of rest)e+=v*v;result.misfit+=e/2;result.left.push(rest.map(v=>-v))}let lift=0;for(const v of rest)lift=Math.max(lift,Math.abs(v));lift=1/(lift||1);const back=1/lift/boost;if(!want){tick(number+1);return}
  // Backwards through time. The waves of a stretch are made again from its first state.
  clear();const kept=Array.from({length:leap},()=>state.map(()=>new Float32Array(size))),load=s=>state.forEach((q,i)=>a[q].set(s[i])),hear=t=>{const j=sample(t);if(j<0)return;mirror();x.f2();p.listen.forEach((l,i)=>{const v=lift*rest[i*ns+j];for(const [k,w] of l)a.bL0[k]+=w*v});x.f4();fold()};
  {// The last sample is heard after the last step.
   load(marks.at(-1));for(let t=(marks.length-1)*leap;t<last;t++)forward(t);hear(last)}
  for(let m=marks.length-1;m>=0;m--){const from=m*leap,to=Math.min(last,from+leap);load(marks[m]);for(let t=from;t<to;t++){state.forEach((q,i)=>kept[t-from][i].set(a[q]));if(t<to-1)forward(t)}for(let t=to-1;t>=from;t--){load(kept[t-from]);source(t);mirror();x.f0();x.f3();fold();hear(t)}}
  // Every shot has its own size, so the sums are brought back to one unit before the next one.
  for(const q of kit.sums){const s=kit.total[q]||=new Float64Array(size),v=a[q];for(let i=0;i<size;i++)s[i]+=v[i]*back;v.fill(0)}
  if(own||number===shots.length-1)chain();tick(number+1);
  // From the coefficients of the loops to the rock at the nodes.
  function chain(){const clamp=(v,b)=>v<0?0:v>b?b:v;code.coefficients.forEach((c,ci)=>{const G=kit.total['G'+ci];if(!G)return;const names=new Set(),js=t=>t.n!==undefined?'('+t.n+')':t.w?(names.add(t.w),'v.'+t.w):t.f?'Math.'+t.f+'('+t.list.map(js)+')':t.o==='^'?'Math.pow('+js(t.a)+','+js(t.b)+')':'('+js(t.a)+t.o+js(t.b)+')',f=new Function('v','return '+js(c.tree)),rocky=[...names].filter(q=>rock[q]),mine=rocky.filter(q=>want.includes(q));if(mine.length){const v={xs:(g.x0||0)+shot.x,zs:shot.z,hz:g.hz,pi:Math.PI},P=c.at,us=P&1?[0,1]:[0],ws=P&2?[0,1]:[0],share=1/us.length/ws.length;
    for(let i=0;i<p.X;i++)for(let j=0;j<N;j++){const s=G[i*N+j];if(!s)continue;const ia=i-E,jb=j-E,spots=[];for(const u of us)for(const w of ws)spots.push(clamp(ia+u,g.nx-1)*g.nz+clamp(jb+w,g.nz-1));v.x=(g.x0||0)+(ia+(P&1)/2)*g.h;v.z=(jb+(P>>1)/2)*g.h;for(const q of rocky){let m=0;for(const k of spots)m+=rock[q][k];v[q]=m*share}for(const q of mine){const c0=v[q],h=1e-3*Math.abs(c0)+1e-4;v[q]=c0+h;const f1=f(v);v[q]=c0-h;const d=(f1-f(v))/(2*h);v[q]=c0;for(const k of spots)grad[q][k]+=s*d*share}}}
   G.fill(0)})}
 });
 return {...result,gradient:grad,light,given};
}
/* The largest time step that stays stable while the rock may change up to its limits. */
function steps({text,g,rock}){const it=X.solve(X.compile(text),g,rock,{prepare:true,order:2});for(;;){const r=it.next();if(r.done)return r.value.every}}
const dot=(a,b)=>{let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s};
// Gaussian average along both axes. cells is the standard deviation.
function smooth(v,nx,nz,sx,sz=sx){
 const pass=(a,n,m,step,jump,s)=>{if(s<.3)return a;const r=Math.ceil(3*s),w=Array.from({length:2*r+1},(_,i)=>Math.exp(-((i-r)**2)/2/s/s)),out=new Float32Array(a.length);for(let l=0;l<m;l++)for(let i=0;i<n;i++){let t=0,k=0;for(let d=-r;d<=r;d++){const q=i+d;if(q<0||q>=n)continue;t+=w[d+r]*a[l*jump+q*step];k+=w[d+r]}out[l*jump+i*step]=t/k}return out};
 return pass(pass(Float32Array.from(v),nz,nx,1,nz,sz),nx,nz,nz,1,sx);
}
/* One band of the search with limited-memory quasi-Newton steps, for one or several properties. limits: name to [low, high]; fixed marks
   cells that stay. measure(rock) gives {misfit, gradient, light}, or a misfit of Infinity where the rock cannot carry the waves. */
async function* search({rock,limits,g,measure,fixed,rounds,soft=1,water=.006}){
 const names=Object.keys(limits),n=g.nx*g.nz,size=names.map(w=>{let s=0,m=0;for(let k=0;k<n;k++)if(!fixed[k]){s+=Math.abs(rock[w][k]);m++}const [a,b]=limits[w];return Math.max(m?s/m:0,.25*(b-a))}),all=names.length*n;
 const pack=r=>{const x=new Float64Array(all);names.forEach((w,p)=>{for(let k=0;k<n;k++)x[p*n+k]=r[w][k]/size[p]});return x},open=x=>{const r={...rock};names.forEach((w,p)=>{r[w]=Float32Array.from(rock[w],(v,k)=>fixed[k]?v:Math.max(limits[w][0],Math.min(limits[w][1],x[p*n+k]*size[p])))});return r},slope=m=>{const q=new Float64Array(all);names.forEach((w,p)=>{for(let k=0;k<n;k++)if(!fixed[k])q[p*n+k]=m.gradient[w][k]*size[p]});return q};
 let now=rock,x=pack(rock),at=await measure(now),q=slope(at);const J0=at.misfit,light=smooth(at.light,g.nx,g.nz,2*soft),mean=light.reduce((a,b)=>a+b/n,0),scale=Float64Array.from(light,(l,i)=>Math.pow((i%g.nz+2)/g.nz,.4)/Math.sqrt(l+water*mean)),shape=r=>{const u=new Float64Array(all);for(let p=0;p<names.length;p++){const t=smooth(Float32Array.from({length:n},(_,k)=>r[p*n+k]*scale[k]),g.nx,g.nz,soft,soft*.6);for(let k=0;k<n;k++)if(!fixed[k])u[p*n+k]=t[k]*scale[k]}return u},old=[];let failed=0;
 yield {rock:now,fit:1,misfit:J0,power:at.power,round:0};if(!(J0>0))return;
 for(let round=1;round<=rounds;round++){
  const r=Float64Array.from(q),al=[];for(const m of [...old].reverse()){const c=dot(m.s,r)/m.sy;al.push(c);for(let i=0;i<all;i++)r[i]-=c*m.y[i]}
  let d=shape(r);if(old.length){const m=old.at(-1),c=m.sy/dot(m.y,shape(m.y));for(let i=0;i<all;i++)d[i]*=c}old.forEach((m,i)=>{const c=al[old.length-1-i]-dot(m.y,d)/m.sy;for(let j=0;j<all;j++)d[j]+=c*m.s[j]});
  if(!(dot(d,q)>0)){old.length=0;d=shape(q)}let peak=0;for(const v of d)peak=Math.max(peak,Math.abs(v));if(!(peak>0))return;
  let len=old.length?Math.min(1,.15/peak):.04/peak,found=null;for(let t=0;t<5;t++,len*=t===1?.3:.4){const trial=open(x.map((v,i)=>v-len*d[i])),m=await measure(trial);if(m.misfit<at.misfit){found=[trial,m];break}}
  if(!found){if(failed++||!old.length)return;old.length=0;continue}failed=0;const next=slope(found[1]),y=pack(found[0]),s=y.map((v,i)=>v-x[i]),c=next.map((v,i)=>v-q[i]),sy=dot(s,c);if(sy>0){old.push({s,y:c,sy});if(old.length>6)old.shift()}
  now=found[0];x=y;q=next;const drop=1-found[1].misfit/at.misfit;at=found[1];yield {rock:now,fit:at.misfit/J0,misfit:at.misfit,power:at.power,round};if(at.misfit<1e-5*J0||drop<.003&&round>3)return;
 }
}
return {terms,backwards,shoot,steps,search,smooth};
};
const waveInversion=waveInversionSource(waveEquation);
if(typeof module!=='undefined')module.exports=waveInversion;

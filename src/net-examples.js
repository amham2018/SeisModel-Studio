/* Sections with known answers for src/net.js: detailed earths, a wavelet, noise, and the answer on every sample.
   And the work of one trainer. Both are also the source of the workers. E is earthModels, N is netLibrary({code}). */
const netExamplesLibrary=((E,N)=>{
const {random,normal}=N,SALT=10,tasks={
 clean:{name:'Remove noise',loss:'values',unit:'Agreement with the clean section'},
 salt:{name:'Find salt',loss:'mask',unit:'Overlap with the true salt'},
 impedance:{name:'Relative impedance',loss:'values',unit:'Agreement with the true impedance'}
};
const rms=a=>{let s=0,n=0;for(const v of a)if(v){s+=v*v;n++}return Math.sqrt(s/Math.max(1,n))||1},scaled=(a,k)=>{for(let i=0;i<a.length;i++)a[i]*=k;return a};
// Gaussian average along the samples (step 1, count ns) or across the traces.
function soft(a,nx,ns,s,across=false){if(!(s>.05))return a;const h=Math.ceil(2.5*s),w=Array.from({length:2*h+1},(_,i)=>Math.exp(-.5*((i-h)/s)**2)),o=new Float32Array(a.length),n=across?nx:ns,step=across?ns:1,lines=across?ns:nx,jump=across?1:ns;for(let l=0;l<lines;l++)for(let i=0;i<n;i++){let v=0,q=0;for(let k=Math.max(-h,-i);k<=Math.min(h,n-1-i);k++){v+=w[k+h]*a[l*jump+(i+k)*step];q+=w[k+h]}o[l*jump+i*step]=v/q}return o}
function wavelet(f,dt,phase,wide){const top=Math.min(.5/dt,3.2*f),h=Math.ceil(1.4/(f*dt)),w=new Float32Array(2*h+1);for(let k=1;k<=60;k++){const q=top*k/60,a=(q/f)**2*Math.exp(1-(q/f)**2)+(wide?(q/(wide*f))**2*Math.exp(1-(q/(wide*f))**2):0);for(let i=-h;i<=h;i++)w[i+h]+=a*Math.cos(2*Math.PI*q*i*dt+phase)}for(let i=-h;i<=h;i++)w[i+h]*=.5+.5*Math.cos(Math.PI*i/(h+1));return scaled(w,1/rms(w))}
function folded(a,nx,ns,w){const h=w.length>>1,o=new Float32Array(nx*ns);for(let i=0;i<nx;i++)for(let j=0;j<ns;j++){const v=a[i*ns+j];if(v)for(let k=Math.max(-h,-j);k<=Math.min(h,ns-1-j);k++)o[i*ns+j+k]+=v*w[k+h]}return o}
/* One line: nx traces of ns samples. o: task, earths, freq (range in Hz), noise (range, as a share of the signal). */
function line(seed,o={}){
 const r=random(seed*2654435761|0),U=(a,b)=>a+(b-a)*r(),pick=l=>l[Math.floor(r()*l.length)],list=(o.earths?.length?o.earths:E.ids.filter(k=>k!=='own')),salty=list.filter(k=>/salt|diapir|minibasin|squeeze|allochthon/i.test(k+E.recipes[k].name)),name=o.task==='salt'&&salty.length&&r()<.75?pick(salty):pick(list),rec=E.recipes[name];
 const f=o.freq?U(...o.freq):Math.exp(U(Math.log(10),Math.log(50))),per=U(9,20),dt=1/(f*per),nx=160,dx=U(10,Math.min(40,E.L/nx)),dz=Math.max(3,Math.min(25,1800/(f*9))),H=Math.min(rec.H,Math.max(1500,U(.5,1)*rec.H)),nz=Math.floor(H/dz)+1,x=U(0,Math.max(0,E.L-nx*dx)),y=U(.2,.8)*E.W;
 const id=E.idOf(name,{seed:1+Math.floor(r()*99999),structure:U(.5,1.4),faults:U(.2,1.6),sand:U(.5,1.8),texture:U(.5,1.6)}),[vp,,rho,rock]=E.part(id,{size:[nx,1,dx,dx,dz,nz],x,y},0,nx),depth=r()<.4,step=depth?2400/(2*f*per):dt,times=new Float64Array(nx*nz);let end=1e9;
 for(let i=0;i<nx;i++){let t=0;for(let j=0;j<nz;j++){times[i*nz+j]=t;t+=2*dz/vp[i*nz+j]}end=Math.min(end,t)}
 const nt=Math.floor(end/dt),ns=depth?Math.floor((nz-1)*dz/step):nt,spikes=new Float32Array(nx*nt);
 for(let i=0;i<nx;i++)for(let j=1;j<nz;j++){const k=i*nz+j,a=vp[k-1]*rho[k-1],b=vp[k]*rho[k],q=(b-a)/(b+a);if(!q)continue;const t=(times[k]-dz/vp[k-1])/dt,n=Math.floor(t);if(n>=0&&n<nt-1){spikes[i*nt+n]+=q*(1-t+n);spikes[i*nt+n+1]+=q*(t-n)}}
 const phase=(r()<.5?0:U(-1,1))*Math.PI/(o.task==='impedance'?9:2),wide=r()<.5?U(1.5,2.2):0;let s=folded(spikes,nx,nt,wavelet(f*(wide?.75:1),dt,phase,wide));
 const where=(i,j)=>{if(depth)return [0,Math.min(nz-1,Math.round(j*step/dz))];const t=j*dt;let a=0,b=nz-1;while(b-a>1){const m=a+b>>1;if(times[i*nz+m]<=t)a=m;else b=m}return [0,a]};
 if(depth){const q=new Float32Array(nx*ns);for(let i=0;i<nx;i++)for(let j=0;j<ns;j++){const z=j*step/dz,k=Math.min(nz-2,Math.floor(z)),t=(times[i*nz+k]+(z-k)*(times[i*nz+k+1]-times[i*nz+k]))/dt,n=Math.floor(t);if(n<nt-1)q[i*ns+j]=s[i*nt+n]*(1-t+n)+s[i*nt+n+1]*(t-n)}s=q}
 s=soft(s,nx,ns,U(0,2.2),true);const fade=U(-.5,1.5);for(let i=0;i<nx;i++)for(let j=0;j<ns;j++)s[i*ns+j]*=Math.exp(-fade*j/ns);s=scaled(s,1/rms(s));
 let answer;if(o.task==='salt'||o.task==='impedance'){answer=new Float32Array(nx*ns);for(let i=0;i<nx;i++)for(let j=0;j<ns;j++){const k=i*nz+where(i,j)[1];answer[i*ns+j]=o.task==='salt'?rock[k]===SALT?1:0:Math.log(vp[k]*rho[k])}
  if(o.task==='impedance'){const fine=soft(soft(answer,nx,ns,.12*per),nx,ns,.8,true),base=soft(fine,nx,ns,1.1*per);answer=fine.map((v,i)=>v-base[i]);answer=scaled(answer,1/rms(answer));for(let i=0;i<answer.length;i++)answer[i]=Math.max(-5,Math.min(5,answer[i]))}}
 else answer=s;
 const level=U(...(o.noise||(o.task==='clean'?[.15,1.2]:[0,.4]))),input=mixed(s,nx,ns,per,level,r),k=1/rms(input);return {nx,ns,per,name,input:scaled(input,k),answer:o.task==='clean'?scaled(answer.slice(),k):answer};
}
/* Noise of several kinds. Together they have the strength asked for. */
function mixed(s,nx,ns,per,level,r){
 const U=(a,b)=>a+(b-a)*r(),n=new Float32Array(nx*ns),add=(a,w)=>{const k=w/rms(a);for(let i=0;i<n.length;i++)n[i]+=k*a[i]},white=()=>Float32Array.from({length:nx*ns},()=>normal(r));
 if(!(level>0))return s.slice();
 if(r()<.5)add(white(),U(.1,.7));{const a=soft(white(),nx,ns,U(.1,.28)*per),b=soft(a,nx,ns,.5*per);add(a.map((v,i)=>v-b[i]),U(.4,1))}
 if(r()<.55){const a=white(),b=soft(soft(a,nx,ns,.2*per),nx,ns,U(.6,1.8),true);add(b,U(.2,.8))}
 if(r()<.55){const a=new Float32Array(nx*ns);for(let q=2+Math.floor(7*r());q--;){const p=(r()<.5?-1:1)*U(.25,1.1)*per/3,at=U(-.3,1.3)*ns,g=U(.4,1),c=U(0,nx),hyper=r()<.3?U(4,30):0;for(let i=0;i<nx;i++){const t=at+(hyper?Math.sqrt(hyper*hyper*per+(p*(i-c))**2):p*(i-c));for(let j=Math.max(0,Math.ceil(t-per));j<=Math.min(ns-1,t+per);j++){const u=(Math.PI*(j-t)/per*1.1)**2;a[i*ns+j]+=g*(1-2*u)*Math.exp(-u)}}}if(a.some(v=>v))add(a,U(.3,1))}
 if(r()<.3){const a=new Float32Array(nx*ns);for(let q=1+Math.floor(4*r());q--;){const i=Math.floor(r()*nx),b=U(0,ns),h=U(2,10)*per;for(let j=Math.max(0,Math.floor(b-h));j<Math.min(ns,b+h);j++)a[i*ns+j]+=normal(r)}add(a,U(.1,.4))}
 const o=s.slice(),k=level/rms(n);for(let i=0;i<o.length;i++)o[i]+=k*n[i];
 if(r()<.3)for(let i=0;i<nx;i++){const g=r()<.02?0:Math.exp(.15*normal(r));for(let j=0;j<ns;j++)o[i*ns+j]*=g}
 return o;
}
/* Salt is larger than what a network sees at once, so it looks at a coarse picture: how loud the section is in blocks of
   traces by samples, as a logarithm. seen gives {a, nx, ns, back}, and back brings an answer to the samples of the section. */
const BLOCK=[2,8];
function seen(task,a,nx,ns){
 if(task!=='salt')return {a,nx,ns,back:y=>y};const [p,q]=BLOCK,n=Math.max(1,Math.ceil(nx/p)),m=Math.max(1,Math.ceil(ns/q)),o=new Float32Array(n*m);let base=0,c=0;for(const v of a)if(v){base+=v*v;c++}base=Math.sqrt(base/Math.max(1,c))||1;
 for(let i=0;i<n;i++)for(let j=0;j<m;j++){let s=0,k=0;for(let u=i*p;u<Math.min(nx,i*p+p);u++)for(let w=Math.max(0,j*q-2);w<Math.min(ns,j*q+q+2);w++){const v=a[u*ns+w];s+=v*v;k++}o[i*m+j]=Math.max(-2.5,Math.min(2.5,.9*Math.log(Math.sqrt(s/Math.max(1,k))/base+.04)+1))}
 const back=y=>{const r=new Float32Array(nx*ns);for(let i=0;i<nx;i++){const u=Math.max(0,Math.min(n-1,(i+.5)/p-.5)),a0=Math.floor(u),a1=Math.min(n-1,a0+1),f=u-a0;for(let j=0;j<ns;j++){const w=Math.max(0,Math.min(m-1,(j+.5)/q-.5)),b0=Math.floor(w),b1=Math.min(m-1,b0+1),g=w-b0;r[i*ns+j]=(1-f)*((1-g)*y[a0*m+b0]+g*y[a0*m+b1])+f*((1-g)*y[a1*m+b0]+g*y[a1*m+b1])}}return r};
 return {a:o,nx:n,ns:m,back};
}
const use=(task,net,a,nx,ns,o)=>{const q=seen(task,a,nx,ns);return q.back(N.use(net,q.a,q.nx,q.ns,o))};
// A line as the network sees it, with the share of salt in each block as the answer
function small(l,task){if(task!=='salt')return l;const q=seen(task,l.input,l.nx,l.ns),[p,b]=BLOCK,t=new Float32Array(q.nx*q.ns);for(let i=0;i<q.nx;i++)for(let j=0;j<q.ns;j++){let s=0,k=0;for(let u=i*p;u<Math.min(l.nx,i*p+p);u++)for(let w=j*b;w<Math.min(l.ns,j*b+b);w++){s+=l.answer[u*l.ns+w];k++}t[i*q.ns+j]=s/k>.5?1:0}return {...l,nx:q.nx,ns:q.ns,input:q.a,answer:t}}
// Patches of n traces by m samples. Half of them are turned from left to right.
function patches(l,count,n,m,r){const out=[];for(let q=0;q<count;q++){const i0=Math.floor(r()*(l.nx-n+1)),j0=Math.floor(r()*Math.max(1,l.ns-m+1)),turn=r()<.5,a=new Float32Array(n*m),b=new Float32Array(n*m);for(let i=0;i<n;i++){const u=(i0+(turn?n-1-i:i))*l.ns+j0,e=Math.min(m,l.ns-j0);a.set(l.input.subarray(u,u+e),i*m);b.set(l.answer.subarray(u,u+e),i*m);for(let j=e;j<m;j++){const w=Math.max(0,e-1-(j-e+1)%Math.max(1,2*e-2));a[i*m+j]=a[i*m+w];b[i*m+j]=b[i*m+w]}}out.push([a,b])}return out}
/* How good an output is, from 0 to 1: overlap of masks, or correlation. */
function score(task,y,t){if(task==='salt'){let a=0,b=0;for(let i=0;i<y.length;i++){const p=y[i]>0,q=t[i]>.5;if(p&&q)a++;if(p||q)b++}return [a,b]}let yy=0,tt=0,yt=0;for(let i=0;i<y.length;i++){yy+=y[i]*y[i];tt+=t[i]*t[i];yt+=y[i]*t[i]}return [yt,Math.sqrt(yy*tt)]}
/* One trainer. It keeps some hundred patches and exchanges the oldest for new ones while it learns. */
function trainer(post){
 const PN=64,PM=128;let o,net,r,pool=[],next=0,made=0,val=null;
 const loss=t=>N.losses[tasks[o.task].loss](t),fill=()=>{const l=small(line(o.seed+made*o.team+o.me,o),o.task);made++;if(l.ns<32)return;for(const p of patches(l,o.each||12,PN,PM,r)){if(pool.length<(o.keep||240))pool.push(p);else{pool[next]=p;next=(next+1)%pool.length}}};
 return d=>{
  if(d.start){o=d.start;const g=N.shape(o.sizes);net=N.machine(g,{learn:true});r=N.random(o.seed+77*o.me);for(let i=0;i<(o.first||6);i++)fill();post({ready:true});return}
  if(d.learn){net.weights=d.learn;let l=0;const B=o.batch||2;for(let b=0;b<B;b++){const [a,t]=pool[Math.floor(r()*pool.length)];l+=net.learn(a,PN,PM,loss(t))/B}const q=net.take();for(let i=0;i<q.length;i++)q[i]/=B;if(d.fill)fill();post({grad:q,loss:l},[q.buffer]);return}
  if(d.check){net.weights=d.check;val||=[0,1,2].map(i=>line(900000007+(i*o.team+o.me)*13,o));let a=0,b=0,z=0;for(const v of val){const y=use(o.task,net,v.input,v.nx,v.ns),s=score(o.task,y,v.answer),w=score(o.task,v.input,v.answer);a+=s[0];b+=s[1];z+=w[0]/(w[1]||1)/val.length}post({score:[a,b],before:z});return}
  if(d.show!==undefined){if(d.weights)net.weights=d.weights;const l=line(d.show,o),y=use(o.task,net,l.input,l.nx,l.ns);post({show:{nx:l.nx,ns:l.ns,per:l.per,name:l.name,input:l.input,answer:l.answer,output:y}})}
 };
}
/* The lead: shares the weights, adds the gradients and takes the steps. open(onmessage) gives {post, close}. */
async function train({task='clean',steps=1000,rate=.002,weights=null,team=4,seed=1,sizes,open,tell=()=>{},stopped=()=>false,...more}){
 const g=N.shape(sizes),net=N.machine(g,{learn:true}),members=[];let w=weights?weights.slice():N.fresh(g,seed);net.weights=w;
 const ask=(m,d)=>new Promise((good,bad)=>{m.good=good;m.bad=bad;m.post(d)}),all=make=>Promise.all(members.map((m,i)=>ask(m,make(i))));
 try{
  for(let i=0;i<team;i++){const m={};Object.assign(m,open(d=>d.error?m.bad(Error(d.error)):m.good(d)));members.push(m)}
  await all(me=>({start:{task,team,me,seed:seed*1000003%800000011,sizes,...more}}));
  const check=async s=>{const a=await all(()=>({check:w}));let p=0,q=0;for(const v of a){p+=v.score[0];q+=v.score[1]}await tell({step:s,score:p/(q||1),before:a.reduce((x,v)=>x+v.before,0)/a.length,weights:w,show:k=>ask(members[0],{show:k,weights:w}).then(v=>v.show)});return p/(q||1)};
  let best=await check(0),kept=w.slice(),mean=null;const every=more.every||100;
  for(let s=1;s<=steps&&!stopped();s++){
   const back=await all(()=>({learn:w,fill:s%(more.refill||3)===0})),q=back[0].grad;for(let i=1;i<team;i++)for(let k=0;k<q.length;k++)q[k]+=back[i].grad[k];let size=0;for(let k=0;k<q.length;k++){q[k]/=team;size+=q[k]*q[k]}size=Math.sqrt(size);if(!Number.isFinite(size))continue;if(size>1)scaled(q,1/size);
   const loss=back.reduce((a,b)=>a+b.loss,0)/team;mean=mean===null?loss:.95*mean+.05*loss;net.step(q,s,rate*Math.min(1,s/40)*(.03+.97*.5*(1+Math.cos(Math.PI*s/steps))));w=net.weights;
   if(s%every===0||s===steps){const v=await check(s);if(v>=best){best=v;kept=w.slice()}}else if(s%5===0)await tell({step:s,loss:mean});
  }
  return {weights:kept,score:best};
 }finally{for(const m of members)m.close()}
}
return {tasks,line,patches,seen,use,score,trainer,train,soft,rms};
});
if(typeof module!=='undefined')module.exports=netExamplesLibrary;

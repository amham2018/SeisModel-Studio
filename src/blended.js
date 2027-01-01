/* Sweeps and overlapping shots. A line of clean records becomes what the crew records: vibrator sweeps with harmonics, correlated with the
   pilot, and sources that start before the last one has finished. And the way back: the overlapping shots are taken apart again.
   line: {K shots, N offsets, ns, dt, step (m between offsets), sx (m, one per shot), d: Float32Array K*N*ns, has: Uint8Array K*N}. */
const blendedLibrary=()=>{
'use strict';
const {PI,sin,cos,max,min,abs,sqrt,round,floor,ceil,log2}=Math;
function fft(re,im,back){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}for(let len=2;len<=n;len<<=1){const w=table(len),h=len>>1;for(let i=0;i<n;i+=len)for(let k=0;k<h;k++){const c=w[2*k],s=back?-w[2*k+1]:w[2*k+1],a=i+k,b=a+h,x=re[b]*c-im[b]*s,y=re[b]*s+im[b]*c;re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y}}if(back)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n}}
const tables=new Map();function table(n){let t=tables.get(n);if(!t){t=new Float64Array(n);for(let k=0;k<n>>1;k++){t[2*k]=cos(2*PI*k/n);t[2*k+1]=-sin(2*PI*k/n)}tables.set(n,t)}return t}
const pow2=n=>2**ceil(log2(n));
const stream=seed=>{let a=(seed*2654435761+97)>>>0;return ()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
/* A sweep and its harmonics. f0, f1 (Hz), T (s), taper (s), low: extra time share on the low end, harm: strengths of harmonics 2, 3, ... */
function sweep({f0=6,f1=80,T=12,taper=.5,low=0,harm=[]},dt){
 const n=max(8,round(T/dt)),pilot=new Float64Array(n),force=new Float64Array(n),freq=new Float64Array(n);let ph=0;
 for(let j=0;j<n;j++){const t=j/(n-1),u=low>0?t**(1+2*low):t,f=f0+(f1-f0)*u,e=min(1,(j*dt)/taper,((n-1-j)*dt)/taper),a=sin(PI/2*max(0,e))**2;freq[j]=f;pilot[j]=a*sin(ph);force[j]=a*(sin(ph)+harm.reduce((s,h,k)=>s+(f*(k+2)<.48/dt?h*sin((k+2)*ph):0),0));ph+=2*PI*f*dt}
 return {pilot,force,freq,n,dt};
}
/* The correlated pulse: what one reflection looks like after correlation with the pilot. Flat between f0 and f1, where it has the strength one.
   own: the fundamental alone. Both are arrays over lags -n ... n. */
function pulse(s,{f0,f1}){
 const M=pow2(2*s.n),run=a=>{const re=new Float64Array(M),im=new Float64Array(M);re.set(a);fft(re,im);return [re,im]},[pr,pi]=run(s.pilot),[gr,gi]=run(s.force),lo=min(f0,f1),hi=max(f0,f1),df=1/(M*s.dt),p=new Float64Array(M/2+1);
 // The pilot is evened out within its band, so that slow and fast parts of the sweep count alike.
 let top=0;for(let k=0;k<=M/2;k++){p[k]=pr[k]**2+pi[k]**2;top=max(top,p[k])}const w=max(1,round(1/df)),even=new Float64Array(M/2+1);let sum=0,c=0;for(let k=0;k<=M/2+w;k++){if(k<=M/2){sum+=p[k];c++}if(k>2*w){sum-=p[k-2*w-1];c--}if(k>=w&&k-w<=M/2)even[k-w]=sum/c}
 const make=(ar,ai)=>{const re=new Float64Array(M),im=new Float64Array(M);for(let k=0;k<=M/2;k++){const q=1/(even[k]+.02*top),r=(ar[k]*pr[k]+ai[k]*pi[k])*q,i=(ai[k]*pr[k]-ar[k]*pi[k])*q;re[k]=r;im[k]=i;if(k&&k<M/2){re[M-k]=r;im[M-k]=-i}}fft(re,im,true);return re};
 return {all:make(gr,gi),own:make(pr,pi),M,n:s.n,lo,hi};
}
const lagAt=(a,M,n,l)=>abs(l)>=n?0:a[(l+M)%M];
/* The order of the crew: every shot once. With several sources in turn, each works on its own stretch of the line, 'apart' metres from the next.
   o: gap (s) between two starts, jitter (s), turns, apart (m). Returns the order, the place in it, and the start of every shot in seconds. */
function crew(line,o){
 const {K,sx}=line,space=K>1?(sx[K-1]-sx[0])/(K-1):1,F=max(1,min(K,o.turns||1)),hop=F>1?max(1,min(ceil(K/F),round((o.apart||0)/space)||1)):K,order=[];for(let b=0;b<K;b+=F*hop)for(let i=0;i<hop;i++)for(let f=0;f<F;f++){const k=b+f*hop+i;if(k<K)order.push(k)}
 const r=stream((o.seed||1)*7919+5),start=new Float64Array(K),place=new Int32Array(K);order.forEach((k,n)=>{place[k]=n;start[k]=n*o.gap+(r()-.5)*2*(o.jitter||0)});return {order,place,start};
}
/* Who overlaps with shot k: the other shots with their start against its own, in samples. ahead, behind (s): how far before and after its own pulse
   a source still sends something (the harmonics of a sweep). */
function partners(line,k,o){
 const {K,ns,dt}=line,out=[];if(!(o.gap>=0)||o.gap===Infinity)return out;if(line.crew?.of!==JSON.stringify(o))line.crew={of:JSON.stringify(o),...crew(line,o)};const {order,place,start}=line.crew,end=ns*dt,n=place[k];
 for(const way of [1,-1])for(let m=n+way;m>=0&&m<K;m+=way){const at=start[order[m]]-start[k];if(at>end+(o.ahead||0)+2*(o.jitter||0)||-at>end+(o.behind||0)+2*(o.jitter||0))break;out.push({j:order[m],at:round(at/dt)})}
 return out;
}
/* The trace of source j at the place x: its own, or the one with source and receiver exchanged. */
function seat(line,j,x){const {K,N,step,sx,has}=line,d=x-sx[j];let k=j,i=round(abs(d)/step);if(d<-.5*step){const space=K>1?(sx[K-1]-sx[0])/(K-1):1;k=round((x-sx[0])/space)}if(k<0||k>=K||i>=N||!has[k*N+i])return -1;return k*N+i}
/* What is added to the records of shot k. use: pulse or null for impulses. data: the clean records. */
function prepare(line,use){
 const {ns}=line,M=pow2(2*ns),kernels=new Map(),kernel=(at,own)=>{const key=own?'own':at;let q=kernels.get(key);if(!q){const re=new Float64Array(M),im=new Float64Array(M);let any=false;for(let l=-ns+1;l<ns;l++){const v=own?lagAt(use.all,use.M,use.n,l)-lagAt(use.own,use.M,use.n,l):lagAt(use.all,use.M,use.n,l-at);if(v){re[(l+M)%M]=v;any=any||abs(v)>1e-5}}fft(re,im);q=any?[re,im]:null;if(kernels.size>4000)kernels.clear();kernels.set(key,q)}return q};
 return {M,kernel,use};
}
function added(line,k,list,tool,data=line.d){
 const {N,ns,step,sx,has}=line,out=new Float32Array(N*ns),{M,kernel,use}=tool;
 if(!use){for(const {j,at} of list)for(let i=0;i<N;i++){if(!has[k*N+i])continue;const q=seat(line,j,sx[k]+i*step);if(q<0)continue;const a=q*ns,b=i*ns;for(let t=max(0,at);t<min(ns,ns+at);t++)out[b+t]+=data[a+t-at]}return out}
 const own=kernel(0,true),all=list.map(p=>({...p,w:kernel(p.at)})).filter(p=>p.w);if(!own&&!all.length)return out;
 // Two real traces go through one transform.
 const re=new Float64Array(M),im=new Float64Array(M),sr=new Float64Array(M),si=new Float64Array(M);
 for(let i=0;i<N;i+=2){sr.fill(0);si.fill(0);let any=false;const take=(pairs,w)=>{if(!pairs.some(q=>q>=0))return;any=true;re.fill(0);im.fill(0);if(pairs[0]>=0)for(let t=0,a=pairs[0]*ns;t<ns;t++)re[t]=data[a+t];if(pairs[1]>=0)for(let t=0,a=pairs[1]*ns;t<ns;t++)im[t]=data[a+t];fft(re,im);const [wr,wi]=w;for(let f=0;f<M;f++){sr[f]+=re[f]*wr[f]-im[f]*wi[f];si[f]+=re[f]*wi[f]+im[f]*wr[f]}},here=[i,i+1].map(q=>q<N&&has[k*N+q]?q:-1);
  if(own)take(here.map(q=>q<0?-1:k*N+q),own);for(const p of all)take(here.map(q=>q<0?-1:seat(line,p.j,sx[k]+q*step)),p.w);if(!any)continue;fft(sr,si,true);if(here[0]>=0)for(let t=0;t<ns;t++)out[i*ns+t]=sr[t];if(here[1]>=0)for(let t=0;t<ns;t++)out[(i+1)*ns+t]=si[t]}
 return out;
}
/* The clean records as the sweep alone would give them: its band, zero phase, no harmonics and no overlap. */
function band(line,use,k){const {N,ns,has,d}=line,out=new Float32Array(N*ns),M=pow2(2*ns),wr=new Float64Array(M),wi=new Float64Array(M),re=new Float64Array(M),im=new Float64Array(M);for(let l=-ns+1;l<ns;l++)wr[(l+M)%M]=lagAt(use.own,use.M,use.n,l);fft(wr,wi);for(let i=0;i<N;i+=2){re.fill(0);im.fill(0);const a=has[k*N+i],b=i+1<N&&has[k*N+i+1];if(!a&&!b)continue;for(let t=0;t<ns;t++){if(a)re[t]=d[(k*N+i)*ns+t];if(b)im[t]=d[(k*N+i+1)*ns+t]}fft(re,im);for(let f=0;f<M;f++){const x=re[f]*wr[f]-im[f]*wi[f];im[f]=re[f]*wi[f]+im[f]*wr[f];re[f]=x}fft(re,im,true);for(let t=0;t<ns;t++){if(a)out[i*ns+t]=re[t];if(b)out[(i+1)*ns+t]=im[t]}}return out}
/* Keeps what is coherent from shot to shot at one offset: overlapping patches, and in each only the strong parts of its two-dimensional spectrum.
   a: K*ns values, cut: level below which parts are dropped. Returns {out, top}: top is the strongest part that was seen. */
function coherent(a,K,ns,cut,{wide=32,tall=64}={}){
 const out=new Float32Array(K*ns),P=min(wide,pow2(K)),hx=max(1,P>>1),ht=tall>>1,re=new Float64Array(P*tall),im=new Float64Array(P*tall),r=new Float64Array(tall),q=new Float64Array(tall),c=new Float64Array(P),s=new Float64Array(P),wx=Float64Array.from({length:P},(_,i)=>sin(PI*(i+.5)/P)),wt=Float64Array.from({length:tall},(_,i)=>sin(PI*(i+.5)/tall));let topest=0;
 const both=back=>{for(let i=0;i<P;i++){const o=i*tall;for(let j=0;j<tall;j++){r[j]=re[o+j];q[j]=im[o+j]}fft(r,q,back);for(let j=0;j<tall;j++){re[o+j]=r[j];im[o+j]=q[j]}}for(let j=0;j<tall;j++){for(let i=0;i<P;i++){c[i]=re[i*tall+j];s[i]=im[i*tall+j]}fft(c,s,back);for(let i=0;i<P;i++){re[i*tall+j]=c[i];im[i*tall+j]=s[i]}}};
 // Two patches, one above the other, share a transform.
 for(let x=-hx;x<K;x+=hx)for(let t=-ht;t<ns;t+=2*ht){re.fill(0);im.fill(0);let any=false;for(let i=0;i<P;i++){const u=x+i;if(u<0||u>=K)continue;for(let j=0;j<tall;j++){const v=t+j,w=wx[i]*wt[j];if(v>=0&&v<ns&&a[u*ns+v]){re[i*tall+j]=a[u*ns+v]*w;any=true}const z=v+ht;if(z>=0&&z<ns&&a[u*ns+z]){im[i*tall+j]=a[u*ns+z]*w;any=true}}}if(!any)continue;both(false);
  for(let i=0;i<P;i++)for(let j=0;j<=tall/2;j++){const k=i*tall+j,m=((P-i)%P)*tall+(tall-j)%tall;if(j===0||j===tall/2?i>((P-i)%P):false)continue;const ar=.5*(re[k]+re[m]),ai=.5*(im[k]-im[m]),br=.5*(im[k]+im[m]),bi=.5*(re[m]-re[k]),A=sqrt(ar*ar+ai*ai),B=sqrt(br*br+bi*bi);topest=max(topest,A,B);const ka=A>=cut?1:0,kb=B>=cut?1:0;if(ka&&kb)continue;const xr=ka*ar,xi=ka*ai,yr=kb*br,yi=kb*bi;re[k]=xr-yi;im[k]=xi+yr;re[m]=xr+yi;im[m]=yr-xi}
  both(true);for(let i=0;i<P;i++){const u=x+i;if(u<0||u>=K)continue;for(let j=0;j<tall;j++){const v=t+j,w=wx[i]*wt[j];if(v>=0&&v<ns)out[u*ns+v]+=re[i*tall+j]*w;const z=v+ht;if(z>=0&&z<ns)out[u*ns+z]+=im[i*tall+j]*w}}}
 return {out,top:topest};
}
/* The same the other way round: what every shot would get back from the records of the others. Needed to step towards the best fit. */
function returned(line,k,list,tool,data,to){
 const {N,ns,step,sx,has}=line,{M,kernel,use}=tool;
 if(!use){for(const {j,at} of list)for(let i=0;i<N;i++){if(!has[k*N+i])continue;const q=seat(line,j,sx[k]+i*step);if(q<0)continue;const a=q*ns,b=(k*N+i)*ns;for(let t=max(0,at);t<min(ns,ns+at);t++)to[a+t-at]+=data[b+t]}return}
 const own=kernel(0,true),all=list.map(p=>({...p,w:kernel(p.at)})).filter(p=>p.w),fr=new Float64Array(M),fi=new Float64Array(M),re=new Float64Array(M),im=new Float64Array(M);
 for(let i=0;i<N;i+=2){const here=[i,i+1].map(q=>q<N&&has[k*N+q]?q:-1);if(here[0]<0&&here[1]<0)continue;fr.fill(0);fi.fill(0);for(let t=0;t<ns;t++){if(here[0]>=0)fr[t]=data[(k*N+i)*ns+t];if(here[1]>=0)fi[t]=data[(k*N+i+1)*ns+t]}fft(fr,fi);
  const give=(seats,[wr,wi])=>{if(!seats.some(q=>q>=0))return;for(let f=0;f<M;f++){re[f]=fr[f]*wr[f]+fi[f]*wi[f];im[f]=fi[f]*wr[f]-fr[f]*wi[f]}fft(re,im,true);for(const [h,a] of [[0,re],[1,im]])if(seats[h]>=0)for(let t=0,o=seats[h]*ns;t<ns;t++)to[o+t]+=a[t]};
  if(own)give(here.map(q=>q<0?-1:k*N+q),own);for(const p of all)give(here.map(q=>q<0?-1:seat(line,p.j,sx[k]+q*step)),p.w)}
}
/* Separation as a generator. d: the recorded shots. Every round steps towards clean shots that, with their overlap, give the records, and keeps
   only what is coherent from shot to shot. The level of what is kept falls from round to round. Yields the share that is done. */
function* separate(line,d,plan,tool,{rounds=12,first=.5,last=.015,wide=16,tall=64}={}){
 const {K,N,ns,has}=line,n=N*ns;let done=0;const all=5+2*rounds,tick=f=>min(1,(done+f)/all);
 const forth=function*(s){const out=new Float32Array(d.length);for(let k=0;k<K;k++){const b=added(line,k,plan[k],tool,s),o=k*n;for(let q=0;q<n;q++)out[o+q]=s[o+q]+b[q];if(k%8===7)yield tick(.5*k/K)}return out},
  back=function*(r){const out=r.slice();for(let k=0;k<K;k++){returned(line,k,plan[k],tool,r,out);if(k%8===7)yield tick(.5+.5*k/K)}return out},size=a=>{let e=0;for(let i=0;i<a.length;i+=3)e+=a[i]*a[i];return sqrt(e)};
 // How much the overlap can strengthen a pattern sets the length of a step.
 let v=d,most=1;for(let r=0;r<5;r++){const a=size(v)||1,w=v.map(q=>q/a);v=yield* back(yield* forth(w));most=size(v);done++}const go=1/(1.05*most);
 let s=new Float32Array(d.length),y=s,tk=1,tops=null;const panel=new Float32Array(K*ns);
 for(let r=0;r<rounds;r++){
  const f=yield* forth(y),e=f;for(let q=0;q<e.length;q++)e[q]=d[q]-f[q];const g=yield* back(e);done++;for(let q=0;q<g.length;q++)g[q]=y[q]+go*g[q];
  const part=first*(last/first)**(r/max(1,rounds-1)),next=new Float32Array(d.length);tops||=new Float64Array(N);
  for(let i=0;i<N;i++){for(let k=0;k<K;k++){const o=(k*N+i)*ns;if(has[k*N+i])panel.set(g.subarray(o,o+ns),k*ns);else panel.fill(0,k*ns,(k+1)*ns)}tops[i]||=coherent(panel,K,ns,Infinity,{wide,tall}).top;const c=coherent(panel,K,ns,part*tops[i],{wide,tall}).out;for(let k=0;k<K;k++)if(has[k*N+i])next.set(c.subarray(k*ns,(k+1)*ns),(k*N+i)*ns);yield tick(i/N)}
  done++;const t=(1+sqrt(1+4*tk*tk))/2,b=(tk-1)/t;tk=t;y=new Float32Array(d.length);for(let q=0;q<y.length;q++)y[q]=next[q]+b*(next[q]-s[q]);s=next;
 }
 // What the others add is now known. Taking it from the records keeps weak detail, the coherent part holds where the overlap is strong. Each counts by its error.
 const b=yield* forth(s);let e=0,w=0;for(let q=0;q<s.length;q++){const a=b[q]-s[q];b[q]=d[q]-a;e+=a*a;w+=s[q]*s[q]}const share=w?e/(e+w):0;for(let q=0;q<s.length;q++)b[q]=share*s[q]+(1-share)*b[q];return b;
}
/* Noise of the ground, in the band of the sweep, with an RMS of one. */
function noise(line,k,use,seed){const {N,ns,has,dt}=line,M=pow2(ns),out=new Float32Array(N*ns),r=stream(seed*131+k),re=new Float64Array(M),im=new Float64Array(M);for(let i=0;i<N;i+=2){for(let t=0;t<M;t++){re[t]=r()+r()+r()-1.5;im[t]=r()+r()+r()-1.5}if(use){fft(re,im);for(let f=0;f<M;f++){const h=min(f,M-f)/(M*dt);if(h<use.lo||h>use.hi)re[f]=im[f]=0}fft(re,im,true)}let e=0;for(let t=0;t<M;t++)e+=re[t]**2+im[t]**2;e=1/sqrt(e/2/M||1);for(let t=0;t<ns;t++){if(has[k*N+i])out[i*ns+t]=re[t]*e;if(i+1<N&&has[k*N+i+1])out[(i+1)*ns+t]=im[t]*e}}return out}
// Strength of a against the difference between b and a, in decibels.
const ratio=(a,b)=>{let s=0,n=0;for(let i=0;i<a.length;i++){s+=a[i]*a[i];n+=(b[i]-a[i])**2}return n?10*Math.log10(s/n):Infinity};
return {sweep,pulse,lagAt,crew,partners,seat,prepare,added,returned,band,coherent,separate,noise,ratio,fft};
};
const blendedShots=blendedLibrary();
if(typeof module!=='undefined')module.exports=blendedShots;

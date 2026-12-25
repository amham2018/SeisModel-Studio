// Multichannel processing in transform domains. Works on one line or time slice at a time, in small overlapping windows,
// so the extra memory does not grow with the survey. The whole library is sent to workers as text: keep it self-contained.
function transformProcessingLibrary(){
 'use strict';
 const {PI,min,max,abs,floor,ceil,round,sqrt,hypot,cos,sin,atan2}=Math,TAU=2*PI,pow2=n=>{let v=1;while(v<n)v*=2;return v;},clamp=(v,a,b)=>max(a,min(b,v)),ease=v=>{v=clamp(v,0,1);return v*v*v*(10+v*(6*v-15));};
 const plans=new Map();
 function fft(re,im,inverse=false){
  const n=re.length;let p=plans.get(n);
  if(!p){const rev=new Uint32Array(n),c=new Float64Array(n/2),s=new Float64Array(n/2);for(let i=0,j=0;i<n;i++){rev[i]=j;let b=n>>1;while(j&b){j^=b;b>>=1;}j|=b;}for(let i=0;i<n/2;i++){c[i]=cos(TAU*i/n);s[i]=-sin(TAU*i/n);}plans.set(n,p={rev,c,s});}
  const {rev,c,s}=p,sign=inverse?-1:1;
  for(let i=0;i<n;i++){const j=rev[i];if(j>i){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t;}}
  for(let h=1,step=n>>1;h<n;h*=2,step>>=1)for(let k=0;k<h;k++){const a=c[k*step],b=sign*s[k*step];for(let i=k;i<n;i+=2*h){const j=i+h,x=re[j]*a-im[j]*b,y=re[j]*b+im[j]*a;re[j]=re[i]-x;im[j]=im[i]-y;re[i]+=x;im[i]+=y;}}
  if(inverse)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n;}
 }
 // Traces to frequency rows [f][x] and back. Two real traces share one FFT.
 function toRows(a,nx,ns,Z){
  const nf=Z/2+1,R=new Float32Array(nf*nx),I=new Float32Array(nf*nx),re=new Float64Array(Z),im=new Float64Array(Z);
  for(let x=0;x<nx;x+=2){re.fill(0);im.fill(0);for(let j=0;j<ns;j++){re[j]=a[x*ns+j];if(x+1<nx)im[j]=a[(x+1)*ns+j];}fft(re,im);
   for(let f=0;f<nf;f++){const g=(Z-f)%Z,k=f*nx+x;R[k]=(re[f]+re[g])/2;I[k]=(im[f]-im[g])/2;if(x+1<nx){R[k+1]=(im[f]+im[g])/2;I[k+1]=(re[g]-re[f])/2;}}}
  return {R,I,nf};
 }
 function fromRows({R,I,nf},nx,ns,Z,out=new Float32Array(nx*ns)){
  const re=new Float64Array(Z),im=new Float64Array(Z);
  for(let x=0;x<nx;x+=2){const two=x+1<nx;for(let f=0;f<nf;f++){const k=f*nx+x,ar=R[k],ai=f&&f<nf-1?I[k]:0,br=two?R[k+1]:0,bi=two&&f&&f<nf-1?I[k+1]:0;re[f]=ar-bi;im[f]=ai+br;if(f&&f<nf-1){re[Z-f]=ar+bi;im[Z-f]=br-ai;}}
   fft(re,im,true);for(let j=0;j<ns;j++){out[x*ns+j]=re[j];if(two)out[(x+1)*ns+j]=im[j];}}
  return out;
 }
 const starts=(n,w)=>{const s=[];if(w>=n)return [0];const step=max(1,floor(w/2));for(let i=0;i+w<n;i+=step)s.push(i);s.push(n-w);return s;};
 // Overlapping windows, blended with weights that add to one.
 function tiles(a,nx,ns,wx,wt,fn){
  wx=min(nx,wx);wt=min(ns,wt);const X=starts(nx,wx),T=starts(ns,wt),bell=n=>Float64Array.from({length:n},(_,i)=>.001+sin(PI*(i+.5)/n)**2),bx=bell(wx),bt=bell(wt),sx=new Float64Array(nx),st=new Float64Array(ns),out=new Float32Array(nx*ns),tile=new Float32Array(wx*wt);
  for(const x of X)for(let i=0;i<wx;i++)sx[x+i]+=bx[i];for(const t of T)for(let j=0;j<wt;j++)st[t+j]+=bt[j];
  for(const x0 of X)for(const t0 of T){for(let i=0;i<wx;i++)tile.set(a.subarray((x0+i)*ns+t0,(x0+i)*ns+t0+wt),i*wt);let live=false;for(const v of tile)if(v){live=true;break;}if(!live)continue;
   const b=fn(tile,wx,wt,x0,t0);for(let i=0;i<wx;i++){const w=bx[i]/sx[x0+i];for(let j=0;j<wt;j++)out[(x0+i)*ns+t0+j]+=w*bt[j]/st[t0+j]*b[i*wt+j];}}
  return out;
 }
 // Hermitian positive system A x = b in place. A holds full rows as separate real and imaginary parts.
 function solve(Ar,Ai,br,bi,n){
  for(let j=0;j<n;j++){let d=Ar[j*n+j];for(let k=0;k<j;k++)d-=Ar[j*n+k]**2+Ai[j*n+k]**2;d=sqrt(max(d,1e-300));Ar[j*n+j]=d;
   for(let i=j+1;i<n;i++){let r=Ar[i*n+j],q=Ai[i*n+j];for(let k=0;k<j;k++){const a=Ar[i*n+k],b=Ai[i*n+k],c=Ar[j*n+k],e=Ai[j*n+k];r-=a*c+b*e;q-=b*c-a*e;}Ar[i*n+j]=r/d;Ai[i*n+j]=q/d;}}
  for(let i=0;i<n;i++){let r=br[i],q=bi[i];for(let k=0;k<i;k++){const a=Ar[i*n+k],b=Ai[i*n+k];r-=a*br[k]-b*bi[k];q-=a*bi[k]+b*br[k];}br[i]=r/Ar[i*n+i];bi[i]=q/Ar[i*n+i];}
  for(let i=n-1;i>=0;i--){let r=br[i],q=bi[i];for(let k=i+1;k<n;k++){const a=Ar[k*n+i],b=-Ai[k*n+i];r-=a*br[k]-b*bi[k];q-=a*bi[k]+b*br[k];}br[i]=r/Ar[i*n+i];bi[i]=q/Ar[i*n+i];}
 }
 const deadTraces=(a,nx,ns)=>Array.from({length:nx},(_,x)=>{for(let j=0;j<ns;j++)if(a[x*ns+j])return false;return true;});
 const median=(v,q=.5)=>{if(!v.length)return 0;let k=floor((v.length-1)*q),lo=0,hi=v.length-1;while(lo<hi){const p=v[k];let i=lo,j=hi;while(i<=j){while(v[i]<p)i++;while(v[j]>p)j--;if(i<=j){const t=v[i];v[i]=v[j];v[j]=t;i++;j--;}}if(k<=j)hi=j;else if(k>=i)lo=i;else break;}return v[k];};
 // Smooth pass band between two dips.
 const dipMask=(p,lo,hi,soft)=>ease((p-lo)/soft+1)*ease((hi-p)/soft+1);

 // ---- F-K
 // Extends the line sideways with fading copies of the edge traces, one frequency at a time.
 function kRow(rows,f,nx,X,re,im){const o=f*nx,{R,I}=rows,pad=X-nx;for(let x=0;x<nx;x++){re[x]=R[o+x];im[x]=I[o+x];}for(let q=0;q<pad;q++){const u=(q+1)/(pad+1),a=ease(1-2*u),b=ease(2*u-1);re[nx+q]=a*R[o+nx-1]+b*R[o];im[nx+q]=a*I[o+nx-1]+b*I[o];}}
 const sizes=(nx,ns)=>[pow2(ceil(nx*1.5)),pow2(ceil(ns*1.5))];
 function fk(a,nx,ns,p,m){
  const [X,Z]=sizes(nx,ns),rows=toRows(a,nx,ns,Z),re=new Float64Array(X),im=new Float64Array(X),lo=p.dipLow/m.step,hi=p.dipHigh/m.step,soft=max(.05,(hi-lo)*p.soft/100);
  for(let f=1;f<rows.nf;f++){kRow(rows,f,nx,X,re,im);fft(re,im);for(let k=0;k<X;k++){let q=0;const s=(k<=X/2?k:k-X)/X,dip=-s*Z/f;q=dipMask(dip,lo,hi,max(soft,Z/(f*X)));if(p.keep)q=1-q;re[k]*=q;im[k]*=q;}fft(re,im,true);for(let x=0;x<nx;x++){rows.R[f*nx+x]=re[x];rows.I[f*nx+x]=im[x];}}
  return fromRows(rows,nx,ns,Z);
 }
 // ---- F-X prediction. One filter fits forward and conjugate backward prediction.
 function fx(a,nx,ns,p){return tiles(a,nx,ns,p.wx,p.wt,(t,n,m)=>{
  const Z=pow2(ceil(m*1.25)),rows=toRows(t,n,m,Z),{R,I,nf}=rows,L=max(1,min(p.length,floor(n/3))),Ar=new Float64Array(L*L),Ai=new Float64Array(L*L),br=new Float64Array(L),bi=new Float64Array(L);
  for(let f=1;f<nf;f++){const r=R.slice(f*n,f*n+n),q=I.slice(f*n,f*n+n);let power=0;for(let x=0;x<n;x++)power+=r[x]*r[x]+q[x]*q[x];if(!power)continue;
   for(let i=0;i<L;i++)for(let j=-1;j<L;j++){let u=0,v=0;for(let x=L;x<n;x++){let ar=r[x-i-1],ai=q[x-i-1],cr=r[x-j-1],ci=q[x-j-1];u+=ar*cr+ai*ci;v+=ar*ci-ai*cr;const y=n-1-x;ar=r[y+i+1];ai=q[y+i+1];cr=r[y+j+1];ci=q[y+j+1];u+=ar*cr+ai*ci;v+=ai*cr-ar*ci;}if(j<0){br[i]=u;bi[i]=v;}else{Ar[i*L+j]=u;Ai[i*L+j]=v;}}
   let load=0;for(let i=0;i<L;i++)load+=Ar[i*L+i]/L;for(let i=0;i<L;i++)Ar[i*L+i]+=load*p.white/100+1e-30;solve(Ar,Ai,br,bi,L);
   for(let x=0;x<n;x++){let u=0,v=0,c=0;if(x>=L){c++;for(let k=0;k<L;k++){u+=br[k]*r[x-k-1]-bi[k]*q[x-k-1];v+=br[k]*q[x-k-1]+bi[k]*r[x-k-1];}}if(x+L<n){c++;for(let k=0;k<L;k++){u+=br[k]*r[x+k+1]+bi[k]*q[x+k+1];v+=br[k]*q[x+k+1]-bi[k]*r[x+k+1];}}R[f*n+x]=u/c;I[f*n+x]=v/c;}}
  return fromRows(rows,n,m,Z);});}
 // ---- F-X Cadzow: keep the strongest singular vectors of the Hankel matrix at each frequency.
 function cadzow(a,nx,ns,p){return tiles(a,nx,ns,p.wx,p.wt,(t,n,m)=>{
  const Z=pow2(ceil(m*1.25)),rows=toRows(t,n,m,Z),{R,I,nf}=rows,K=floor(n/2),L=n-K+1,keep=min(p.rank,K-1),rank=keep+1,Gr=new Float64Array(K*K),Gi=new Float64Array(K*K),V=Array.from({length:rank},()=>[new Float64Array(K),new Float64Array(K)]),count=Float64Array.from({length:n},(_,x)=>min(x+1,K,L,n-x));
  const orth=()=>{for(let i=0;i<rank;i++){const [vr,vi]=V[i];for(let pass=0;pass<2;pass++)for(let j=0;j<i;j++){const [ur,ui]=V[j];let a=0,b=0;for(let k=0;k<K;k++){a+=ur[k]*vr[k]+ui[k]*vi[k];b+=ur[k]*vi[k]-ui[k]*vr[k];}for(let k=0;k<K;k++){vr[k]-=a*ur[k]-b*ui[k];vi[k]-=a*ui[k]+b*ur[k];}}let s=0;for(let k=0;k<K;k++)s+=vr[k]**2+vi[k]**2;s=s>1e-280?1/sqrt(s):0;for(let k=0;k<K;k++){vr[k]*=s;vi[k]*=s;}}};
  for(let f=1;f<nf;f++){const r=Float64Array.from(R.subarray(f*n,f*n+n)),q=Float64Array.from(I.subarray(f*n,f*n+n));let peak=0;for(let x=0;x<n;x++)peak=max(peak,abs(r[x]),abs(q[x]));if(!peak)continue;for(let x=0;x<n;x++){r[x]/=peak;q[x]/=peak;}
   for(let i=0;i<K;i++)for(let j=0;j<=i;j++){let u=0,v=0;for(let l=0;l<L;l++){const ar=r[l+i],ai=q[l+i],br=r[l+j],bi=q[l+j];u+=ar*br+ai*bi;v+=ar*bi-ai*br;}Gr[i*K+j]=Gr[j*K+i]=u;Gi[i*K+j]=v;Gi[j*K+i]=-v;}
   V.forEach(([vr,vi],i)=>{for(let k=0;k<K;k++){vr[k]=cos(1.7*(i+1)*k+i);vi[k]=sin(2.3*(i+1)*k*k+.4*i);}});orth();const nr=new Float64Array(K),ni=new Float64Array(K),size=new Float64Array(rank);
   for(let it=0;it<10;it++){V.forEach(([vr,vi],e)=>{size[e]=0;for(let i=0;i<K;i++){let u=0,v=0;for(let j=0;j<K;j++){const a=Gr[i*K+j],b=Gi[i*K+j];u+=a*vr[j]-b*vi[j];v+=a*vi[j]+b*vr[j];}nr[i]=u;ni[i]=v;size[e]+=u*vr[i]+v*vi[i];}vr.set(nr);vi.set(ni);});orth();}
   // Each kept event is damped by the size of the first rejected one, the noise level.
   const or=new Float64Array(n),oi=new Float64Array(n),floorSize=size[keep];for(let e=0;e<keep;e++){const [vr,vi]=V[e],g=size[e]>0?max(0,1-floorSize/size[e]):0;if(g>0)for(let l=0;l<L;l++){let u=0,v=0;for(let k=0;k<K;k++){u+=r[l+k]*vr[k]-q[l+k]*vi[k];v+=r[l+k]*vi[k]+q[l+k]*vr[k];}u*=g;v*=g;for(let k=0;k<K;k++){or[l+k]+=u*vr[k]+v*vi[k];oi[l+k]+=v*vr[k]-u*vi[k];}}}
   for(let x=0;x<n;x++){R[f*n+x]=or[x]/count[x]*peak;I[f*n+x]=oi[x]/count[x]*peak;}}
  return fromRows(rows,n,m,Z);});}
 // ---- Tau-p: damped least-squares linear Radon, sharpened by energy weights shared by all frequencies.
 function taup(a,nx,ns,p,m){
  const lo=p.dipLow/m.step,hi=p.dipHigh/m.step,reach=max(abs(lo),abs(hi),p.scan/m.step),soft=max(.05,(hi-lo)*p.soft/100),dead=deadTraces(a,nx,ns);
  return tiles(a,nx,ns,p.wx,p.wt,(t,n,mm,x0)=>{
   const Z=pow2(ceil(mm*1.5)),rows=toRows(t,n,mm,Z),{R,I,nf}=rows,np=2*min(200,max(n,ceil(reach*2)))+1,live=[];for(let x=0;x<n;x++)if(!dead[x0+x])live.push(x);const N=live.length;if(!N)return t;
   const dips=Float64Array.from({length:np},(_,i)=>reach*(2*i/(np-1)-1)),mask=dips.map(d=>p.keep===2?1:dipMask(d,lo,hi,soft)),mr=new Float32Array(nf*np),mi=new Float32Array(nf*np),Q=new Float64Array(np).fill(1),Ar=new Float64Array(N*N),Ai=new Float64Array(N*N),br=new Float64Array(N),bi=new Float64Array(N),Tr=new Float64Array(n),Ti=new Float64Array(n);let mid=(n-1)/2;
   const passes=p.sparse?4:1;for(let pass=0;pass<passes;pass++){// The weights need only a sample of the frequencies.
    const E=new Float64Array(np);for(let f=1;f<nf;f+=pass<passes-1?3:1){const w=TAU*f/Z;Tr.fill(0);Ti.fill(0);let any=0;for(let i=0;i<N;i++){br[i]=R[f*n+live[i]];bi[i]=I[f*n+live[i]];any+=br[i]**2+bi[i]**2;}if(!any)continue;
     for(let i=0;i<np;i++){const c=cos(w*dips[i]),s=-sin(w*dips[i]);let u=Q[i],v=0;for(let k=0;k<n;k++){Tr[k]+=u;Ti[k]+=v;const z=u*c-v*s;v=u*s+v*c;u=z;}}
     const load=Tr[0]*p.damp/100+1e-30;for(let i=0;i<N;i++)for(let j=0;j<=i;j++){const k=live[i]-live[j];Ar[i*N+j]=Tr[k]+(i===j?load:0);Ai[i*N+j]=Ti[k];}solve(Ar,Ai,br,bi,N);
     for(let i=0;i<np;i++){const c=cos(w*dips[i]),s=sin(w*dips[i]);let u=0,v=0,g=cos(w*dips[i]*(live[0]-mid)),h=sin(w*dips[i]*(live[0]-mid));for(let k=0,x=live[0];k<N;k++){while(x<live[k]){const z=g*c-h*s;h=g*s+h*c;g=z;x++;}u+=br[k]*g-bi[k]*h;v+=br[k]*h+bi[k]*g;}mr[f*np+i]=u*Q[i];mi[f*np+i]=v*Q[i];E[i]+=(u*u+v*v)*Q[i]*Q[i];}}
    if(pass<passes-1){const top=max(...E)||1;for(let i=0;i<np;i++)Q[i]=E[i]/top+1e-4;}}
   // Model traces for the wanted dips. For "remove", the model is subtracted from the input.
   const out={R:new Float32Array(nf*n),I:new Float32Array(nf*n),nf};for(let f=1;f<nf;f++){const w=TAU*f/Z;for(let i=0;i<np;i++){const q=mask[i];if(q<1e-6)continue;const ur=mr[f*np+i]*q,ui=mi[f*np+i]*q,c=cos(w*dips[i]),s=-sin(w*dips[i]);let g=cos(w*dips[i]*mid),h=sin(w*dips[i]*mid);for(let x=0;x<n;x++){out.R[f*n+x]+=ur*g-ui*h;out.I[f*n+x]+=ur*h+ui*g;const z=g*c-h*s;h=g*s+h*c;g=z;}}}
   const b=fromRows(out,n,mm,Z);if(p.keep===1)for(let x=0;x<n;x++)for(let j=0;j<mm;j++)b[x*mm+j]=dead[x0+x]?0:t[x*mm+j]-b[x*mm+j];return b;});
 }
 // ---- Curvelets: a tight frame of smooth wedges in the F-K plane. Each wedge is wrapped into the smallest rectangle
 // that keeps its points apart, so the coefficients are decimated and the reconstruction is exact.
 const frames=new Map();
 function curveletFrame(X,Z,turns){
  const key=X+'/'+Z+'/'+turns;if(frames.has(key))return frames.get(key);frames.clear();
  const J=max(2,Math.log2(min(X,Z))-3),low=(r,j)=>j?cos(PI/2*ease((r*2**j-2/3)/(2/3))):1,wedges=[],total=new Float64Array(X*Z),signed=(k,n)=>k<n/2?k:k-n;
  const add=(scale,angle,test,twice)=>{const at=[],w=[];for(let x=0;x<X;x++)for(let z=0;z<Z;z++){const q=test(signed(x,X)/(X/2),signed(z,Z)/(Z/2));if(q>1e-7){at.push(x*Z+z);w.push(q);}}if(at.length)wedges.push({scale,angle,twice,at:Int32Array.from(at),w:Float64Array.from(w)});};
  for(let j=0;j<J;j++){const n=turns/2**floor((j+1)/2),count=max(8,n),D=TAU/count;for(let l=0;l<count/2;l++){const mid=l*D;add(j,mid,(u,v)=>{const r=hypot(u,v),rad=sqrt(max(0,low(r,j)**2-low(r,j+1)**2));if(rad<1e-7)return 0;let d=atan2(v,u)-mid;const turn=u===-1||v===-1?PI:TAU;d-=turn*round(d/turn);d=abs(d)/D;return d<1?rad*cos(PI/2*ease(d)):0;},true);}}
  add(J,0,(u,v)=>low(hypot(u,v),J),false);
  const mirror=i=>{const x=floor(i/Z),z=i%Z;return ((X-x)%X)*Z+(Z-z)%Z;};for(const g of wedges)g.at.forEach((i,k)=>{total[i]+=g.w[k]**2;if(g.twice)total[mirror(i)]+=g.w[k]**2;});
  for(const g of wedges){let energy=0;g.at.forEach((i,k)=>{g.w[k]/=sqrt(total[i]);energy+=g.w[k]**2;});
   const options=[];for(let a=1;a<=X;a*=2)for(let b=1;b<=Z;b*=2)if(a*b>=g.at.length)options.push([a,b]);options.sort((p,q)=>p[0]*p[1]-q[0]*q[1]);
   for(const [A,B] of options){const seen=new Uint8Array(A*B);let ok=true;const wrap=new Int32Array(g.at.length);for(let k=0;k<g.at.length;k++){const i=g.at[k],s=(floor(i/Z)%A)*B+i%Z%B;if(seen[s]){ok=false;break;}seen[s]=1;wrap[k]=s;}if(ok){Object.assign(g,{A,B,wrap,norm:sqrt(energy*X*Z)/(A*B)});break;}}}
  const made={J,wedges};frames.set(key,made);return made;
 }
 function fft2(re,im,A,B,inverse=false){const r=new Float64Array(A),q=new Float64Array(A);for(let a=0;a<A;a++)fft(re.subarray(a*B,a*B+B),im.subarray(a*B,a*B+B),inverse);if(A>1)for(let b=0;b<B;b++){for(let a=0;a<A;a++){r[a]=re[a*B+b];q[a]=im[a*B+b];}fft(r,q,inverse);for(let a=0;a<A;a++){re[a*B+b]=r[a];im[a*B+b]=q[a];}}}
 function curveletTile(t,n,m,X,Z,turns,change){
  const frame=curveletFrame(X,Z,turns),re=new Float64Array(X*Z),im=new Float64Array(X*Z),or=new Float64Array(X*Z),oi=new Float64Array(X*Z),mirror=(i,n)=>{const q=i%(2*n);return q<n?q:2*n-1-q;};
  // Even extension fills the padded border without a step.
  const px=(X-n)>>1,pz=(Z-m)>>1;for(let x=0;x<X;x++)for(let z=0;z<Z;z++)re[x*Z+z]=t[mirror(x-px+8*n,n)*m+mirror(z-pz+8*m,m)];fft2(re,im,X,Z);
  const cells=frame.wedges.map(g=>{const cr=new Float64Array(g.A*g.B),ci=new Float64Array(g.A*g.B);for(let k=0;k<g.at.length;k++){const i=g.at[k],s=g.wrap[k];cr[s]=re[i]*g.w[k];ci[s]=im[i]*g.w[k];}fft2(cr,ci,g.A,g.B,true);return {g,cr,ci};});
  change(cells,frame);
  for(const {g,cr,ci} of cells){fft2(cr,ci,g.A,g.B);const two=g.twice?2:1;for(let k=0;k<g.at.length;k++){const i=g.at[k],s=g.wrap[k];or[i]+=two*cr[s]*g.w[k];oi[i]+=two*ci[s]*g.w[k];}}
  fft2(or,oi,X,Z,true);const out=new Float32Array(n*m);for(let x=0;x<n;x++)for(let z=0;z<m;z++)out[x*m+z]=or[(x+px)*Z+z+pz];return out;
 }
 const curveletSize=(nx,ns,p)=>[pow2(max(32,min(nx*1.25,p.tileX))),pow2(max(32,min(ns*1.25,p.tileT)))];
 function curvelet(a,nx,ns,p){
  const [X,Z]=curveletSize(nx,ns,p),wx=min(nx,floor(X*.9)),wt=min(ns,floor(Z*.9));
  return tiles(a,nx,ns,wx,wt,(t,n,m)=>curveletTile(t,n,m,X,Z,p.turns,(cells,frame)=>{
   for(let j=0;j<frame.J;j++){const own=cells.filter(c=>c.g.scale===j),mags=[];for(const {g,cr,ci} of own)for(let k=0;k<cr.length;k++)mags.push(hypot(cr[k],ci[k])/g.norm);const sigma=median(mags)/.8326;
    for(const {g,cr,ci} of own){const cut=p.level*sigma*g.norm;for(let k=0;k<cr.length;k++){const v=hypot(cr[k],ci[k]),q=v<=cut?0:p.shrink?1-cut/v:1;cr[k]*=q;ci[k]*=q;}}}}));
 }
 // ---- POCS: rebuilds dead traces from the strongest wavenumbers of the live ones.
 function pocs(a,nx,ns,p){
  const dead=deadTraces(a,nx,ns);if(!dead.some(Boolean))return Float32Array.from(a);
  const out=tiles(a,nx,ns,p.wx,p.wt,(t,n,m,x0)=>{const Z=pow2(ceil(m*1.25)),X=pow2(2*n),rows=toRows(t,n,m,Z),{R,I,nf}=rows,re=new Float64Array(X),im=new Float64Array(X),live=Array.from({length:n},(_,x)=>!dead[x0+x]);if(!live.some(Boolean)||live.every(Boolean))return t;
   for(let f=1;f<nf;f++){const r=Float64Array.from(R.subarray(f*n,f*n+n)),q=Float64Array.from(I.subarray(f*n,f*n+n));re.fill(0);im.fill(0);re.set(r);im.set(q);let top=0;
    for(let it=0;it<p.passes;it++){fft(re,im);if(!it)for(let k=0;k<X;k++)top=max(top,hypot(re[k],im[k]));const cut=top*.99*(.002/.99)**(it/max(1,p.passes-1));for(let k=0;k<X;k++)if(hypot(re[k],im[k])<cut)re[k]=im[k]=0;fft(re,im,true);if(it<p.passes-1)for(let x=0;x<n;x++)if(live[x]){re[x]=r[x];im[x]=q[x];}}
    for(let x=0;x<n;x++)if(!live[x]){R[f*n+x]=re[x];I[f*n+x]=im[x];}}
   return fromRows(rows,n,m,Z);});
  for(let x=0;x<nx;x++)if(!dead[x])out.set(a.subarray(x*ns,x*ns+ns),x*ns);return out;
 }
 // ---- Short-time spectra. visit(f, re, im, frame) sees all traces of one frame: rows [f][x].
 function shortTime(a,nx,ns,win,visit){
  const N=pow2(max(16,min(win,2*ns))),H=N/2,out=new Float32Array(nx*ns),w=Float64Array.from({length:N},(_,i)=>sin(PI*(i+.5)/N)),t=new Float32Array(nx*N);
  for(let s=-H,frame=0;s<ns;s+=H,frame++){t.fill(0);for(let x=0;x<nx;x++)for(let j=max(0,-s);j<N&&s+j<ns;j++)t[x*N+j]=a[x*ns+s+j]*w[j];const rows=toRows(t,nx,N,N);visit(rows,frame,clamp((s+H)/ns,0,1),N);if(!out)continue;fromRows(rows,nx,N,N,t);for(let x=0;x<nx;x++)for(let j=max(0,-s);j<N&&s+j<ns;j++)out[x*ns+s+j]+=t[x*N+j]*w[j];}
  return out;
 }
 function tfd(a,nx,ns,p){const r=p.reach;return shortTime(a,nx,ns,p.frame,({R,I,nf})=>{const A=new Float64Array(nx);for(let f=0;f<nf;f++){for(let x=0;x<nx;x++)A[x]=hypot(R[f*nx+x],I[f*nx+x]);for(let x=0;x<nx;x++){const near=[];for(let k=max(0,x-r);k<=min(nx-1,x+r);k++)near.push(A[k]);const mid=median(near);if(A[x]>p.level*mid){const g=A[x]?mid/A[x]:0;R[f*nx+x]*=g;I[f*nx+x]*=g;}}}});}
 function gabor(a,nx,ns,p,m){
  const S=[];let N=0;shortTime(a,nx,ns,p.frame,({R,I,nf},k,u,n)=>{N=n;const A=new Float64Array(nf);for(let f=0;f<nf;f++){for(let x=0;x<nx;x++)A[f]+=hypot(R[f*nx+x],I[f*nx+x])/nx;}S[k]=A;});
  const nf=N/2+1,half=max(1,round(p.smooth*N*m.dt)),peak=max(...S.map(A=>max(...A)))||1,cap=10**(p.cap/20),env=S.map((_,k)=>{const E=new Float64Array(nf);for(let f=0;f<nf;f++){let s=0,c=0;for(let i=max(0,k-1);i<=min(S.length-1,k+1);i++)for(let g=max(0,f-half);g<=min(nf-1,f+half);g++){s+=S[i][g];c++;}E[f]=s/c;}return E;});
  // Flat target inside the band, unit gain at the strongest part of the record.
  const out=shortTime(a,nx,ns,p.frame,({R,I},k)=>{const top=max(...env[k])||1;for(let f=0;f<nf;f++){const hz=f/(N*m.dt),band=ease((hz-p.low*.7)/(p.low*.3+1e-9))*ease((p.high*1.2-hz)/(p.high*.2)),g=min(cap,top/max(env[k][f],1e-9*peak))*band;for(let x=0;x<nx;x++){R[f*nx+x]*=g;I[f*nx+x]*=g;}}});
  let i=0,o=0;for(let k=0;k<a.length;k++){i+=a[k]**2;o+=out[k]**2;}const g=o?sqrt(i/o):0;return out.map(v=>v*g);
 }
 const tvband=(a,nx,ns,p,m)=>shortTime(a,nx,ns,p.frame,({R,I,nf},k,u,N)=>{const lo=p.lowTop+(p.lowBase-p.lowTop)*u,hi=p.highTop+(p.highBase-p.highTop)*u;for(let f=0;f<nf;f++){const hz=f/(N*m.dt),g=(lo?ease((hz-lo*.7)/(lo*.6)):1)*ease((hi*1.15-hz)/(hi*.3));for(let x=0;x<nx;x++){R[f*nx+x]*=g;I[f*nx+x]*=g;}}});
 function blue(a,nx,ns,p,m){const Z=pow2(ceil(ns*1.25)),out=new Float32Array(a.length),mid=sqrt(p.low*p.high);for(let x=0;x<nx;x+=2){const n=min(2,nx-x),t=a.subarray(x*ns,(x+n)*ns),rows=toRows(t,n,ns,Z);for(let f=0;f<rows.nf;f++){const hz=f/(Z*m.dt),g=(clamp(hz,p.low,p.high)/mid)**p.slope*(p.edges?ease((hz-p.low*.5)/(p.low*.5))*ease((p.high*1.3-hz)/(p.high*.3)):1);for(let k=0;k<n;k++){rows.R[f*n+k]*=g;rows.I[f*n+k]*=g;}}out.set(fromRows(rows,n,ns,Z),x*ns);}return out;}
 // ---- Local dip by correlation of neighbouring traces over trial shifts.
 function dipField(a,nx,ns,reach,half,wide){
  const trials=max(3,2*ceil(reach*2)+1),best=new Float32Array(nx*ns).fill(-2),dip=new Float32Array(nx*ns),left=new Float32Array(nx*ns),right=new Float32Array(nx*ns),score=[],step=2*reach/(trials-1),at=(x,q)=>{const i=floor(q),u=q-i;return i<0||i>=ns-1?0:a[x*ns+i]*(1-u)+a[x*ns+i+1]*u;};
  const num=new Float32Array(nx*ns),den=new Float32Array(nx*ns),box=(src)=>{const t=new Float64Array(ns+1),o=new Float32Array(nx*ns);for(let x=0;x<nx;x++){for(let j=0;j<ns;j++)t[j+1]=t[j]+src[x*ns+j];for(let j=0;j<ns;j++)o[x*ns+j]=t[min(ns,j+half+1)]-t[max(0,j-half)];}
   if(!wide)return o;const r=new Float32Array(nx*ns);for(let j=0;j<ns;j++){let s=0;for(let x=0;x<min(nx,wide);x++)s+=o[x*ns+j];for(let x=0;x<nx;x++){if(x+wide<nx)s+=o[(x+wide)*ns+j];if(x-wide-1>=0)s-=o[(x-wide-1)*ns+j];r[x*ns+j]=s;}}return r;};
  for(let i=0;i<trials;i++){const d=-reach+i*step;for(let x=0;x<nx;x++)for(let j=0;j<ns;j++){const c=a[x*ns+j],l=x?at(x-1,j-d):c,r=x<nx-1?at(x+1,j+d):c;num[x*ns+j]=c*(l+r);den[x*ns+j]=c*c+(l*l+r*r)/2;}
   const N=box(num),D=box(den);for(let k=0;k<N.length;k++){const v=D[k]>0?N[k]/D[k]:0;if(v>best[k]){best[k]=v;dip[k]=d;}}}
  return {dip,score:best};
 }
 function structure(a,nx,ns,p,m){
  const {dip,score}=dipField(a,nx,ns,p.scan/m.step,max(2,floor(p.length/2)),2),out=new Float32Array(a.length),R=p.reach,gain=Float64Array.from({length:R+1},(_,k)=>Math.exp(-2*(k/(R+1))**2)),read=(b,x,q)=>{const i=floor(q),u=q-i;return i<0||i>=ns-1?NaN:b[x*ns+i]*(1-u)+b[x*ns+i+1]*u;};
  for(let x=0;x<nx;x++)for(let j=0;j<ns;j++){let s=a[x*ns+j],w=1;for(const side of [-1,1]){let q=j,trust=1;for(let k=1;k<=R;k++){const y=x+side*(k-1),n=x+side*k;if(n<0||n>=nx)break;const d=read(dip,y,q);if(d!==d)break;const c=read(score,y,q);trust*=p.edge?ease((c-p.edge/100+.2)/.4):1;if(trust<.02)break;q+=side*d;const v=read(a,n,q);if(v!==v)break;s+=trust*gain[k]*v;w+=trust*gain[k];}}out[x*ns+j]=p.keep?a[x*ns+j]-s/w:s/w;}
  return out;
 }
 // ---- Short-wavelength statics: neighbour shifts, summed, minus their smooth trend.
 function shiftTrace(a,o,ns,s,out){const i=floor(-s),u=-s-i,w=[];if(u<1e-9){for(let j=0;j<ns;j++)out[o+j]=j+i>=0&&j+i<ns?a[o+j+i]:0;return;}let n=0;for(let k=-7;k<=8;k++){const x=PI*(k-u),v=sin(x)/x*(sin(x/8)/(x/8));w.push(v);n+=v;}for(let j=0;j<ns;j++){let z=0;for(let k=0;k<16;k++){const q=j+i+k-7;if(q>=0&&q<ns)z+=w[k]*a[o+q];}out[o+j]=z/n;}}
 function staticShifts(a,nx,ns,p,m){
  const top=max(1,ceil(p.limit*2/m.step)),total=new Float64Array(nx);
  for(let x=1;x<nx;x++){const c=[];for(let l=-top-1;l<=top+1;l++){let s=0;for(let j=max(0,-l);j<min(ns,ns-l);j++)s+=a[x*ns+j+l]*a[(x-1)*ns+j];c.push(s);}let k=1;for(let i=1;i<c.length-1;i++)if(c[i]>c[k])k=i;const d=c[k-1]-2*c[k]+c[k+1],u=d<0?clamp(.5*(c[k-1]-c[k+1])/d,-.5,.5):0;total[x]=total[x-1]+(c[k]>0?k-top-1+u:0);}
  const R=max(2,p.reach);return total.map((v,x)=>{let n=0,s=0,sx=0,sxx=0,sy=0;for(let k=max(0,x-R);k<=min(nx-1,x+R);k++){const w=1-abs(k-x)/(R+1);n+=w;sx+=w*(k-x);sxx+=w*(k-x)**2;sy+=w*total[k];s+=w*(k-x)*total[k];}const d=n*sxx-sx*sx;return clamp(v-(d>1e-9?(sxx*sy-sx*s)/d:sy/n),-p.limit/m.step,p.limit/m.step);});
 }
 function statics(a,nx,ns,p,m){let b=a;for(let pass=0;pass<2;pass++){const s=staticShifts(b,nx,ns,p,m),o=new Float32Array(a.length);for(let x=0;x<nx;x++)shiftTrace(b,x*ns,ns,-s[x],o);b=o;}return b;}
 // ---- Surface multiples of a flat earth: each trace convolved with itself, matched and subtracted.
 function surfaceMultiples(a,nx,ns,p){
  const Z=pow2(2*ns),rows=toRows(a,nx,ns,Z);for(let k=0;k<rows.R.length;k++){const r=rows.R[k],i=rows.I[k];rows.R[k]=r*r-i*i;rows.I[k]=2*r*i;}const M=fromRows(rows,nx,ns,Z),L=p.length|1,h=L>>1;
  return tiles(a,nx,ns,p.reach*2+1,p.wt,(t,n,m,x0,t0)=>{const A=new Float64Array(L*L),b=new Float64Array(L),zero=new Float64Array(L*L),zb=new Float64Array(L),u=(x,j)=>{const q=t0+j;return q<0||q>=ns?0:M[(x0+x)*ns+q];};
   for(let x=0;x<n;x++)for(let i=0;i<L;i++){let s=0;for(let j=0;j<m;j++)s+=t[x*m+j]*u(x,j-i+h);b[i]+=s;for(let k=0;k<=i;k++){let v=0;for(let j=0;j<m;j++)v+=u(x,j-i+h)*u(x,j-k+h);A[i*L+k]+=v;}}
   let load=0;for(let i=0;i<L;i++)load+=A[i*L+i]/L;if(!(load>0))return t;for(let i=0;i<L;i++)A[i*L+i]+=load*p.white/100;solve(A,zero,b,zb,L);const o=new Float32Array(t.length);for(let x=0;x<n;x++)for(let j=0;j<m;j++){let s=0;for(let i=0;i<L;i++)s+=b[i]*u(x,j-i+h);o[x*m+j]=p.keep?s:t[x*m+j]-s;}return o;});
 }
 // ---- Zero-offset migration, exploding reflectors at half velocity.
 const padK=(rows,nx,X)=>{const out={R:new Float32Array(rows.nf*X),I:new Float32Array(rows.nf*X),nf:rows.nf},re=new Float64Array(X),im=new Float64Array(X);for(let f=0;f<rows.nf;f++){re.fill(0);im.fill(0);for(let x=0;x<nx;x++){const w=ease(min(x+1,nx-x)/min(6,nx/4+1));re[x]=w*rows.R[f*nx+x];im[x]=w*rows.I[f*nx+x];}fft(re,im);out.R.set(re,f*X);out.I.set(im,f*X);}return out;};
 const unpadK=(rows,nx,X)=>{const out={R:new Float32Array(rows.nf*nx),I:new Float32Array(rows.nf*nx),nf:rows.nf},re=new Float64Array(X),im=new Float64Array(X);for(let f=0;f<rows.nf;f++){re.set(rows.R.subarray(f*X,f*X+X));im.set(rows.I.subarray(f*X,f*X+X));fft(re,im,true);for(let x=0;x<nx;x++){out.R[f*nx+x]=re[x];out.I[f*nx+x]=im[x];}}return out;};
 function stolt(a,nx,ns,p,m){
  const X=pow2(2*nx),Z=pow2(3*ns),K=padK(toRows(a,nx,ns,Z),nx,X),{nf}=K,out={R:new Float32Array(nf*X),I:new Float32Array(nf*X),nf},H=8,df=1/(Z*m.dt),cr=new Float64Array(nf),ci=new Float64Array(nf),centre=PI*ns/Z;
  for(let k=0;k<X;k++){const kx=(k<=X/2?k:k-X)/(X*m.dx),kv=abs(kx)*p.velocity/2/df;
   // The record is centred on zero time, which keeps the spectrum smooth between bins.
   for(let f=0;f<nf;f++){const c=cos(centre*f),s=sin(centre*f),r=K.R[f*X+k],i=K.I[f*X+k];cr[f]=r*c-i*s;ci[f]=r*s+i*c;}
   for(let f=1;f<nf-1;f++){const q=p.keep?sqrt(max(0,f*f-kv*kv)):hypot(f,kv);if(q<=0||q>=nf-1||p.keep&&f<=kv)continue;const i0=floor(q),u=q-i0;let r=0,i=0;for(let j=1-H;j<=H;j++){let at=i0+j,sr=1;if(at<0||at>=nf)continue;const x=PI*(u-j),w=abs(x)<1e-9?1:sin(x)/x*cos(x/(2*H))**2;r+=w*cr[at];i+=w*ci[at];}
    const g=p.keep?min(4,f/q):f/q,c=cos(centre*q),s=-sin(centre*q);out.R[f*X+k]=g*(r*c-i*s);out.I[f*X+k]=g*(r*s+i*c);}}
  return fromRows(unpadK(out,nx,X),nx,ns,Z);
 }
 function phaseShift(a,nx,ns,p,m){
  const X=pow2(2*nx),Z=pow2(2*ns),K=padK(toRows(a,nx,ns,Z),nx,X),{nf}=K,velocity=j=>(p.source?p.vTop+(p.vBase-p.vTop)*j/max(1,ns-1):m.velocity?.[j]||p.vTop)*p.scale/100,limit=sin(p.angle*PI/180),imR=new Float32Array(ns*X),imI=new Float32Array(ns*X),re=new Float64Array(X),im=new Float64Array(X),block=8,df=1/(Z*m.dt);
  let top=0;for(let k=0;k<K.R.length;k++)top=max(top,abs(K.R[k]),abs(K.I[k]));const used=[];for(let f=1;f<nf;f++){let v=0;for(let k=0;k<X;k++)v=max(v,abs(K.R[f*X+k]),abs(K.I[k+f*X]));if(v>1e-5*top)used.push(f);}
  const V=Float64Array.from({length:ceil(ns/block)},(_,b)=>velocity(min(ns-1,b*block+block/2)));
  for(let k=0;k<X;k++){const kx=abs((k<=X/2?k:k-X)/(X*m.dx));for(const f of used){let r=K.R[f*X+k],i=K.I[f*X+k];if(abs(r)+abs(i)<1e-7*top)continue;const hz=f*df;
    // Image, then step down by one sample in two-way time.
    for(let b=0,j=0;j<ns;b++){const s=V[b]*kx/(2*hz);if(s>=limit)break;const w=(s>limit*.9?ease((limit-s)/(limit*.1)):1)*sqrt(1-s*s),ph=TAU*hz*sqrt(1-s*s)*m.dt,c=cos(ph),q=sin(ph);for(const e=min(ns,j+block);j<e;j++){imR[j*X+k]+=w*r;imI[j*X+k]+=w*i;const z=r*c-i*q;i=r*q+i*c;r=z;}}}}
  const out=new Float32Array(nx*ns);for(let j=0;j<ns;j++){re.set(imR.subarray(j*X,j*X+X));im.set(imI.subarray(j*X,j*X+X));fft(re,im,true);for(let x=0;x<nx;x++)out[x*ns+j]=2*re[x]/Z;}return out;
 }
 // ---- Footprint: caps the harmonics of a known spacing at the level around them, on each time slice. a is [y][x].
 function footprint(a,nx,ny,p){
  const X=pow2(nx*1.25),Y=pow2(ny*1.25),re=new Float64Array(X*Y),im=new Float64Array(X*Y),mirror=(i,n)=>{const q=(i%(2*n)+2*n)%(2*n);return q<n?q:2*n-1-q;};let live=0;for(let y=0;y<Y;y++)for(let x=0;x<X;x++)live+=abs(re[y*X+x]=a[mirror(y,ny)*nx+mirror(x,nx)]);if(!live)return Float32Array.from(a);
  fft2(re,im,Y,X);const A=re.map((v,i)=>hypot(v,im[i])),bad=new Uint8Array(X*Y),near=(k,n,period)=>{if(period<2)return false;const f=min(k,n-k)/n,h=round(f*period);return h>0&&abs(f-h/period)<=p.width/n;};
  for(let y=0;y<Y;y++)for(let x=0;x<X;x++){const fx=near(x,X,p.xPeriod),fy=near(y,Y,p.yPeriod),lowX=min(x,X-x)<=max(2,X*p.reach/100),lowY=min(y,Y-y)<=max(2,Y*p.reach/100);if(fx&&(lowY||fy)||fy&&lowX)bad[y*X+x]=1;}
  const R=ceil(p.width)+3;for(let y=0;y<Y;y++)for(let x=0;x<X;x++)if(bad[y*X+x]){const v=[];for(let q=-R;q<=R;q++)for(let r=-R;r<=R;r++){const i=((y+q+Y)%Y)*X+(x+r+X)%X;if(!bad[i])v.push(A[i]);}const level=median(v),i=y*X+x;if(A[i]>level){re[i]*=level/A[i];im[i]*=level/A[i];}}
  fft2(re,im,Y,X,true);const out=new Float32Array(nx*ny);for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)out[y*nx+x]=re[y*X+x];return out;
 }

 // ---- Descriptions. Choices are stored as numbers so that saved workflows stay plain numeric.
 const dirs=['Inlines','Crosslines','Inlines, then crosslines'],params={
  along:['Direction',0,0,2,1,dirs],mix:['Wet mix (%)',100,0,100,1],
  dipLow:['Lowest dip (ms or m per trace)',c=>-dipOf(c),-10000,10000],dipHigh:['Highest dip (ms or m per trace)',c=>dipOf(c),-10000,10000],scan:['Largest dip searched (ms or m per trace)',c=>dipOf(c),.01,10000],soft:['Edge taper (% of range)',15,1,100],
  wx:['Window width (traces)',36,8,256,1],wt:['Window length (samples)',160,16,2048,1],length:['Filter length',6,1,99,1],white:['Prewhitening (%)',1,.0001,50],rank:['Events kept per window',4,1,30,1],damp:['Damping (%)',1,.001,300],sparse:['Resolution',1,0,1,1,['Least squares','High resolution']],
  level:['Threshold',3,.5,20],shrink:['Shrinkage',0,0,1,1,['Hard','Soft']],turns:['Directions, finest scale',32,16,64,16,null,[16,32,64]],tileX:['Tile width (traces)',128,32,256,32,null,[32,64,128,256]],tileT:['Tile length (samples)',256,64,1024,64,null,[64,128,256,512,1024]],
  passes:['Iterations',40,5,200,1],frame:['Frame length (samples)',64,16,1024,1],reach:['Neighbours each side (traces)',5,1,60,1],low:['Low frequency (Hz or cycles/m)',c=>.03*nyq(c),0,10000],high:['High frequency (Hz or cycles/m)',c=>.4*nyq(c),0,10000],smooth:['Spectral smoothing (Hz or cycles/m)',c=>.05*nyq(c),0,10000],cap:['Maximum gain (dB)',20,1,60],
  lowTop:['Low cut at top',c=>.02*nyq(c),0,10000],highTop:['High cut at top',c=>.5*nyq(c),0,10000],lowBase:['Low cut at base',c=>.01*nyq(c),0,10000],highBase:['High cut at base',c=>.3*nyq(c),0,10000],slope:['Slope exponent',.8,-3,3],edges:['Outside the band',1,0,1,1,['Hold gain','Fade out']],
  edge:['Edge protection (%)',40,0,100],limit:['Largest correction (ms or m)',c=>4*step(c),.01,1000],
  velocity:['Velocity (m/s)',2500,300,9000],angle:['Steepest dip (degrees)',70,5,89],source:['Velocity source',0,0,1,1,['Earth model, averaged over the line','Linear from top to base']],vTop:['Velocity at top (m/s)',1800,300,9000],vBase:['Velocity at base (m/s)',4000,300,9000],scale:['Velocity scale (%)',100,50,150],
  xPeriod:['Crossline spacing of pattern (bins, 0 = none)',8,0,500],yPeriod:['Inline spacing of pattern (bins, 0 = none)',8,0,500],width:['Notch half width (wavenumber bins)',1.5,.5,10]
 };
 const step=c=>c.domain==='Depth'?c.dz:c.dt,dtOf=c=>c.domain==='Depth'?c.dz:c.dt/1000,nyq=c=>.5/dtOf(c),dipOf=c=>+((c.dx||25)*(c.domain==='Depth'?1:2000/3000)).toPrecision(3);
 const keepDips=['Keep this range','Remove this range'],op=(title,group,fn,fields,note,extra={})=>({title,group,fn,fields:Object.fromEntries(fields.map(f=>typeof f==='string'?[f,{}]:[f[0],f[1]])),note,min:8,...extra});
 const ops={
  tpFk:op('F-K dip filter','Transforms',fk,['along',['keep',{choices:keepDips}],'dipLow','dipHigh','soft','mix'],'Passes or removes a fan of dips in the frequency-wavenumber plane, with smooth edges. Dips above the aliasing limit wrap around.'),
  tpTaup:op('Tau-P (linear Radon) dip filter','Transforms',taup,['along',['keep',{choices:[...keepDips,'Keep all coherent dips']}],'dipLow','dipHigh','scan','soft',['wx',{value:32}],'wt','sparse','damp','mix'],'Decomposes local windows into straight events by least squares, then rebuilds or removes a range of dips. High resolution suits short windows and aliased dips. Raise damping to about 100% to remove random noise.'),
  tpFx:op('F-X prediction filter','Transforms',fx,['along','wx','wt','length','white','mix'],'Predicts each frequency from trace to trace. Random noise cannot be predicted and is removed.'),
  tpCadzow:op('F-X rank reduction (Cadzow)','Transforms',cadzow,['along','wx','wt','rank','mix'],'Keeps a few dipping events per window at each frequency. Set the rank to the number of dips that cross in a window.'),
  tpCurvelet:op('Curvelet denoising','Transforms',curvelet,['along','level','shrink','turns','tileX','tileT','mix'],'Splits the section by scale, direction and position. Coefficients below the threshold, in units of the estimated noise, are removed.',{min:16}),
  tpKxky:op('Kx-Ky footprint filter','Transforms',null,['xPeriod','yPeriod','width',['reach',{title:'Lateral extent (% of wavenumbers)',value:10,low:0,high:50,step:'any'}],'mix'],'On each time or depth slice, lowers the harmonics of the acquisition spacing to the level around them. Needs a 3D survey.',{slices:true}),
  tpPocs:op('Trace reconstruction (POCS)','Reconstruction and statics',pocs,['along','wx','wt','passes'],'Fills zero traces from the strongest wavenumbers of the live traces. Live traces do not change. Large regular gaps stay ambiguous.'),
  tpStatics:op('Trim statics','Reconstruction and statics',statics,['along','limit',['reach',{title:'Trend half width (traces)',value:12}],'mix'],'Measures shifts between neighbours and removes only their short-wavelength part. Structure longer than the trend is kept.'),
  tpTfd:op('Time-frequency noise rejection','Noise',tfd,['along','frame','reach',['level',{title:'Threshold (× local median)',value:3}],'mix'],'Compares each time-frequency cell with the same cell on neighbours. Bursts and noisy traces fall back to the median level.'),
  tpStructure:op('Structure-oriented filter','Noise',structure,['along',['keep',{title:'Output',choices:['Smoothed along dip','Removed part: diffractions and faults']}],'scan',['length',{title:'Dip window (samples)',value:15}],['reach',{value:4}],'edge','mix'],'Follows the local dip and averages along it. Edge protection stops at breaks. The removed part shows diffractions and faults.'),
  tpSrme:op('Surface multiple prediction','Multiples',surfaceMultiples,['along',['keep',{title:'Output',choices:['Multiples removed','Predicted multiples']}],['length',{title:'Matching filter (samples)',value:21}],['wt',{value:300}],['reach',{title:'Neighbours each side (traces)',value:7}],'white','mix'],'Predicts surface multiples by convolving each trace with itself, then fits and subtracts them. Valid for gentle dips and zero offset.',{time:true}),
  tpGabor:op('Time-variant spectral whitening','Resolution',gabor,['along',['frame',{value:128}],'low','high','smooth','cap','mix'],'Flattens the spectrum of each time zone inside the band. One gain per line keeps lateral amplitude changes.',{min:1}),
  tpBlue:op('Spectral shaping (blueing)','Resolution',blue,['low','high','slope','edges','mix'],'Multiplies the spectrum by a power of frequency. About 0.8 matches typical reflectivity. The phase does not change.',{min:1}),
  tpTvband:op('Time-variant bandpass','Resolution',tvband,[['frame',{value:128}],'lowTop','highTop','lowBase','highBase','mix'],'Bandpass limits that change steadily from the top to the base of the record.',{min:1}),
  tpStolt:op('Stolt F-K migration','Migration',stolt,['along',['keep',{title:'Output',choices:['Migrate','Demigrate']}],'velocity'],'Exact constant-velocity migration of a zero-offset section, or its inverse. Use on unmigrated sections.',{time:true,line:true}),
  tpPhase:op('Phase-shift migration (Gazdag)','Migration',phaseShift,['along','source','vTop','vBase','scale','angle'],'Zero-offset time migration with velocity that changes with time. Lateral velocity changes are averaged over the line.',{time:true,line:true})
 };
 params.keep=['Selection',0,0,2,1];
 const has=k=>Object.hasOwn(ops,k),wide=c=>c.ny>1;
 const fields=(k,c)=>Object.keys(ops[k].fields).filter(f=>f!=='along'||wide(c));
 // One field with the settings of its operator: [title, default, low, high, step, choices, allowed values].
 function field(k,name,c){const a=params[name],o=ops[k].fields[name]||{},value=o.value??a[1],choices=o.choices||a[5];return {title:o.title||a[0],value:typeof value==='function'?+value(c).toPrecision(3):value,low:o.low??a[2],high:choices?choices.length-1:o.high??a[3],step:o.step??a[4],choices,allowed:a[6]};}
 const defaults=(k,c)=>Object.fromEntries(Object.keys(ops[k].fields).map(f=>[f,field(k,f,c).value]));
 function check(k,p,c){
  if(!has(k))throw Error('Unknown operator '+k);const o=ops[k];
  for(const f of Object.keys(o.fields)){const d=field(k,f,c),v=p[f];if(!Number.isFinite(v)||v<d.low||v>d.high||d.choices&&!Number.isInteger(v)||d.allowed&&!d.allowed.includes(v)||d.step===1&&!Number.isInteger(v))throw Error(d.title+' must be '+(d.allowed?d.allowed.join(', '):d.low+' to '+d.high)+'.');}
  if(o.time&&c.domain!=='Time')throw Error(o.title+' needs a time section. Choose Time under Method & wavelet and generate again.');
  if(o.slices&&!(c.nx>=8&&c.ny>=8))throw Error(o.title+' needs a 3D survey with at least 8 × 8 bins.');
  if(!o.slices)for(const n of [p.along===1?0:c.nx,wide(c)&&p.along?c.ny:0])if(n&&n<o.min)throw Error(o.title+' needs at least '+o.min+' traces along the chosen direction.');
  if('dipLow' in p&&p.keep!==2&&!(p.dipHigh>p.dipLow))throw Error('The highest dip must exceed the lowest dip.');
  for(const [a,b] of [['low','high'],['lowTop','highTop'],['lowBase','highBase']])if(a in o.fields&&!(p[b]>p[a]&&p[b]<=nyq(c)*1.0001))throw Error('Frequencies must rise and stay within Nyquist, '+nyq(c).toPrecision(4)+'.');
  if(k==='tpBlue'&&!(p.low>0))throw Error('Low frequency must be above zero.');if(o.slices&&p.xPeriod<2&&p.yPeriod<2)throw Error('Enter a pattern spacing of at least 2 bins.');
 }
 // Lines or slices of a volume, in an order that never overlaps within one pass.
 function passes(k,p,c){if(ops[k].slices)return [{kind:'slices',count:ceil(c.ns/16),n:c.nx*c.ny}];const d=wide(c)?p.along||0:0;return [...(d!==1?[{kind:'inline',count:c.ny,n:c.nx,dx:c.dx}]:[]),...(d?[{kind:'crossline',count:c.nx,n:c.ny,dx:c.dy}]:[])];}
 function take(arr,c,pass,i){const {ns,nx,ny}=c;if(pass.kind==='inline')return arr.slice(i*nx*ns,(i+1)*nx*ns);if(pass.kind==='crossline'){const o=new Float32Array(ny*ns);for(let y=0;y<ny;y++)o.set(arr.subarray((y*nx+i)*ns,(y*nx+i+1)*ns),y*ns);return o;}const n=nx*ny,m=min(16,ns-i*16),o=new Float32Array(n*m);for(let t=0;t<n;t++)for(let j=0;j<m;j++)o[j*n+t]=arr[t*ns+i*16+j];return o;}
 function put(arr,c,pass,i,b){const {ns,nx,ny}=c;if(pass.kind==='inline')arr.set(b,i*nx*ns);else if(pass.kind==='crossline')for(let y=0;y<ny;y++)arr.set(b.subarray(y*ns,(y+1)*ns),(y*nx+i)*ns);else{const n=nx*ny,m=b.length/n;for(let t=0;t<n;t++)for(let j=0;j<m;j++)arr[t*ns+i*16+j]=b[j*n+t];}}
 const meta=(c,pass,velocity)=>({ns:c.ns,nx:c.nx,ny:c.ny,n:pass.n,step:step(c),dt:dtOf(c),dx:pass.dx||c.dx||25,kind:pass.kind,velocity});
 function run(k,a,p,m){
  const o=ops[k];if(p.mix===0)return Float32Array.from(a);let b;
  if(o.slices){b=new Float32Array(a.length);for(let j=0;j<a.length/m.n;j++)b.set(footprint(a.subarray(j*m.n,(j+1)*m.n),m.nx,m.ny,p),j*m.n);}else b=o.fn(a,m.n,m.ns,p,m);
  const mix=(p.mix??100)/100;for(let i=0;i<b.length;i++){if(mix<1)b[i]=a[i]+(b[i]-a[i])*mix;if(!Number.isFinite(b[i]))throw Error('Nonfinite output in '+o.title+'.');}
  return b;
 }
 // Peak workspace of one line, in bytes, without the volume itself.
 function bytes(k,p,c){return max(...passes(k,p,c).map(q=>{const line=q.kind==='slices'?q.n*16*4:q.n*c.ns*4,[X,Z]=sizes(q.n,c.ns);
  const work=k==='tpStolt'?(Z*2+2)*q.n*4+4*(2*pow2(3*c.ns)/2)*pow2(2*q.n)*4:k==='tpPhase'?(pow2(2*c.ns)*q.n+pow2(2*c.ns)*pow2(2*q.n)+2*c.ns*pow2(2*q.n))*4:k==='tpFk'?(Z+2)*q.n*4+X*16:k==='tpSrme'?(pow2(2*c.ns)+2)*q.n*4+line:k==='tpStructure'?line*8:k==='tpCurvelet'?curveletSize(q.n,c.ns,p).reduce((a,b)=>a*b)*160:k==='tpKxky'?pow2(c.nx*1.25)*pow2(c.ny*1.25)*40:4e6;return 3*line+work;}));}

 // ---- Transform views of one line, for display. Returns columns of samples with axis ranges.
 function view(kind,a,nx,ns,m,p={}){
  if(kind==='fk'){const [X,Z]=[pow2(max(64,nx)),pow2(ns)],rows=toRows(a,nx,ns,Z),h=min(rows.nf,ceil(rows.nf*(p.top||1))),data=new Float32Array(X*h),re=new Float64Array(X),im=new Float64Array(X);for(let f=0;f<h;f++){re.fill(0);im.fill(0);for(let x=0;x<nx;x++){const w=ease(min(x+1,nx-x)/(nx*.1+1));re[x]=w*rows.R[f*nx+x];im[x]=w*rows.I[f*nx+x];}fft(re,im);
    // Positive dip, time increasing with trace number, is drawn to the right.
    for(let k=0;k<X;k++)data[((X-k+X/2)%X)*h+f]=hypot(re[k],im[k]);}return {data,w:X,h,x0:-.5,x1:.5,y0:0,y1:(h-1)/(Z*m.dt)};}
  if(kind==='fx'){const Z=pow2(ns),rows=toRows(a,nx,ns,Z),h=min(rows.nf,ceil(rows.nf*(p.top||1))),data=new Float32Array(nx*h);for(let f=0;f<h;f++)for(let x=0;x<nx;x++)data[x*h+f]=hypot(rows.R[f*nx+x],rows.I[f*nx+x]);return {data,w:nx,h,x0:0,x1:nx-1,y0:0,y1:(h-1)/(Z*m.dt)};}
  if(kind==='taup'){const wx=min(nx,p.wx||64),x0=clamp(round((p.at??.5)*nx-wx/2),0,nx-wx),reach=(p.reach||dipReach(m))/m.step,np=121,data=new Float32Array(np*ns),mid=x0+(wx-1)/2;for(let i=0;i<np;i++){const d=reach*(2*i/(np-1)-1);for(let x=x0;x<x0+wx;x++)for(let j=0;j<ns;j++){const q=j+d*(x-mid),k=floor(q),u=q-k;if(k>=0&&k<ns-1)data[i*ns+j]+=(a[x*ns+k]*(1-u)+a[x*ns+k+1]*u)/wx;}}return {data,w:np,h:ns,x0:-reach*m.step,x1:reach*m.step,y0:0,y1:(ns-1)*m.step,signed:true,traces:[x0,x0+wx-1]};}
  if(kind==='curvelet'){const q={tileX:p.tileX||128,tileT:p.tileT||256},turns=p.turns||32,[X,Z]=curveletSize(nx,ns,q),n=min(nx,floor(X*.9)),mm=min(ns,floor(Z*.9)),E=[];let J=0;const X0=starts(nx,n),T0=starts(ns,mm),t=new Float32Array(n*mm);for(const x of X0)for(const s of T0){for(let i=0;i<n;i++)t.set(a.subarray((x+i)*ns+s,(x+i)*ns+s+mm),i*mm);curveletTile(t,n,mm,X,Z,turns,(cells,f)=>{J=f.J;for(const {g,cr,ci} of cells){if(!g.twice)continue;let e=0;for(let k=0;k<cr.length;k++)e+=(cr[k]**2+ci[k]**2)/(g.norm*g.norm*cr.length);const count=cells.filter(c=>c.g.scale===g.scale).length,l=round(g.angle/PI*count);(E[g.scale]??=new Float64Array(count))[l]+=e/(X0.length*T0.length);}});}
   // Zero angle is flat bedding, and the tangent is the dip in samples per trace. Rows run from coarse to fine.
   const w=turns/2,data=new Float32Array(w*J);for(let j=0;j<J;j++)for(let i=0;i<w;i++){const n=E[j].length,l=round((i/w)*n)%n;data[i*J+(J-1-j)]=sqrt(E[j][l]);}return {data,w,h:J,x0:-90,x1:90,y0:1,y1:J,scales:true};}
  throw Error('Unknown view');
 }
 const dipReach=m=>m.kind?m.dx*(m.dt===m.step?1:.67):10;
 return {ops,params,has,fields,field,defaults,check,passes,take,put,meta,run,bytes,view,curveletTile,fft,staticShifts,rows:toRows,unrows:fromRows};
}
const panelFx=transformProcessingLibrary();

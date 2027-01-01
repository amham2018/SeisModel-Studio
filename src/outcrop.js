/* A piece of the earth as migrated seismic shows it. The image is the reflectivity seen through the band of the wavelet and
   through the steepest dip that the survey images: every wavenumber k of the rock is seen at the frequency v|k|/2. */
const outcropLibrary=()=>{
'use strict';
const {PI,sqrt,exp,cos,sin,max,min,abs,hypot,atan2,ceil,log,log2,round,floor}=Math;
const turns={},table=n=>turns[n]??=[Float64Array.from({length:n/2},(_,i)=>cos(2*PI*i/n)),Float64Array.from({length:n/2},(_,i)=>sin(2*PI*i/n))];
function fft(re,im,back){const n=re.length,[C,S]=table(n),sign=back?1:-1;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}for(let m=2;m<=n;m*=2){const h=m/2,w=n/m;for(let q=0;q<h;q++){const c=C[q*w],s=sign*S[q*w];for(let i=q;i<n;i+=m){const k=i+h,x=re[k]*c-im[k]*s,y=re[k]*s+im[k]*c;re[k]=re[i]-x;im[k]=im[i]-y;re[i]+=x;im[i]+=y}}}if(back)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n}}
const size=n=>2**ceil(log2(n*1.25)),back=(i,n,N)=>{if(i<n)return i;const a=i-n+1,b=N-i;return max(0,min(n-1,a<=b?n-1-a:b))};
function plane(re,im,X,Z,inverse){const a=new Float64Array(Z),b=new Float64Array(Z),c=new Float64Array(X),d=new Float64Array(X);for(let i=0;i<X;i++){const o=i*Z;a.set(re.subarray(o,o+Z));b.set(im.subarray(o,o+Z));fft(a,b,inverse);re.set(a,o);im.set(b,o)}for(let j=0;j<Z;j++){for(let i=0;i<X;i++){c[i]=re[i*Z+j];d[i]=im[i*Z+j]}fft(c,d,inverse);for(let i=0;i<X;i++){re[i*Z+j]=c[i];im[i*Z+j]=d[i]}}}
// Samples of rock are boxes, not points.
const box=x=>abs(x)<1e-9?1:sin(PI*x)/(PI*x);
// The spectrum of a Ricker wavelet with a peak of one, per hertz
const ricker=(f,p)=>2/sqrt(PI)*f*f/p**3*exp(-f*f/(p*p));
/* g: {nx, nz, dx, dz, vp, rho} in columns. The transform is made once and serves every frequency. */
function open(g){
 const {nx,nz,dx,dz,vp,rho}=g,X=size(nx),Z=size(nz),re=new Float64Array(X*Z),im=new Float64Array(X*Z);let m=0;for(let k=0;k<nx*nz;k++)m+=log(vp[k]*rho[k]);m/=nx*nz;
 for(let i=0;i<X;i++)for(let j=0;j<Z;j++){const k=back(i,nx,X)*nz+back(j,nz,Z);re[i*Z+j]=log(vp[k]*rho[k])-m}plane(re,im,X,Z,false);
 const level=Float64Array.from({length:nz},(_,j)=>{let t=0;for(let i=0;i<nx;i++)t+=1/vp[i*nz+j];return nx/t}),low=level.reduce((a,b)=>min(a,b)),high=level.reduce((a,b)=>max(a,b));
 return {...g,X,Z,re,im,level,low,high};
}
/* The image at peak frequency p (Hz), with dips up to dip (degrees). */
function image(s,p,dip=45){
 const {nx,nz,X,Z,dx,dz}=s,steps=max(1,min(5,ceil(log(s.high/s.low)/log(1.35))+1)),speeds=Array.from({length:steps},(_,i)=>steps===1?s.level[nz>>1]:s.low*(s.high/s.low)**(i/(steps-1))),out=new Float32Array(nx*nz),top=dip*PI/180,soft=8*PI/180;
 // The images are real, so one transform makes two of them.
 const shots=[];for(let n=0;n<steps;n+=2){const a=new Float64Array(X*Z),b=new Float64Array(X*Z),v=speeds[n],u=speeds[n+1];for(let i=0;i<X;i++){const kx=(i<=X/2?i:i-X)/(X*dx);for(let j=0;j<Z;j++){if(j===Z/2)continue;const kz=(j<=Z/2?j:j-Z)/(Z*dz);if(!kz)continue;const k=hypot(kx,kz),t=atan2(abs(kx),abs(kz)),w=t<=top?1:t>=top+soft?0:.5+.5*cos(PI*(t-top)/soft);if(!w)continue;const g=w*PI*k*(kz>0?1:-1)*box(kx*dx)*box(kz*dz),q=g*ricker(v*k/2,p)*v/2,r=u?g*ricker(u*k/2,p)*u/2:0,o=i*Z+j;a[o]=-q*s.im[o]-r*s.re[o];b[o]=q*s.re[o]-r*s.im[o]}}plane(a,b,X,Z,true);shots.push(a);if(u)shots.push(b)}
 for(let j=0;j<nz;j++){const u=steps===1?0:min(steps-1.0001,max(0,(steps-1)*log(s.level[j]/s.low)/log(s.high/s.low))),n=floor(u),w=u-n;for(let i=0;i<nx;i++){const o=i*Z+j;out[i*nz+j]=steps===1?shots[0][o]:(1-w)*shots[n][o]+w*shots[n+1][o]}}return out;
}
/* Beds of the piece: thickness of every layer between two boundaries, in all columns. */
function beds(g,least=.02){const {nx,nz,dz,vp,rho}=g,list=[];for(let i=0;i<nx;i+=max(1,floor(nx/60))){let from=-1;for(let j=1;j<nz;j++){const k=i*nz+j;if(abs(log(vp[k]*rho[k]/(vp[k-1]*rho[k-1])))>least){if(from>=0&&j-from>0)list.push((j-from)*dz);from=j}}}return list.sort((a,b)=>a-b)}
/* What a frequency can show at speed v: the thinnest bed with two sides, the smallest width, and the share of the beds. */
function limits(list,v,p,dip){const wave=v/p,thin=wave/4,wide=wave/(4*sin(max(1,dip)*PI/180));let n=0;for(const b of list)if(b>=thin)n++;return {wave,thin,wide,share:list.length?n/list.length:null}}
// The peak frequency at which the given share of the beds is thicker than a quarter of a wavelength
const needed=(list,v,share=.5)=>list.length?v/(4*list[min(list.length-1,floor((1-share)*list.length))]):null;
return {open,image,beds,limits,needed,ricker};
};
const outcrop=outcropLibrary();
if(typeof module!=='undefined')module.exports=outcrop;

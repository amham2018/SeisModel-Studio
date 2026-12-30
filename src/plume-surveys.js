/* Repeated seismic surveys over a growing CO2 plume: images in time, their differences, and what of the plume they show. Pure code. */
const plumeSurveys=(()=>{
'use strict';
const stream=seed=>{let a=(seed*2654435761)>>>0;return ()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
// Ricker wavelet with peak frequency f (Hz) at step dt (s).
function ricker(f,dt){const h=Math.ceil(1.25/f/dt);return Float32Array.from({length:2*h+1},(_,i)=>{const a=(Math.PI*f*(i-h)*dt)**2;return (1-2*a)*Math.exp(-a)})}
function convolve(a,n,ns,w){const h=w.length>>1,out=new Float32Array(n*ns);for(let i=0;i<n;i++)for(let j=0;j<ns;j++){const v=a[i*ns+j];if(!v)continue;const from=Math.max(0,j-h),to=Math.min(ns-1,j+h);for(let k=from;k<=to;k++)out[i*ns+k]+=v*w[k-j+h]}return out}
// Reflections of every trace at its own two-way time, so that slow rock delays what lies below it.
function reflect(g,ns,dt,keep){const n=g.nx*g.ny,a=new Float32Array(n*ns);for(let i=0;i<n;i++){if(keep&&!keep(i))continue;let t=0;for(let j=1;j<g.nz;j++){const k=i*g.nz+j;t+=2*g.dz/g.values[k-1];const p=g.values[k-1]*g.rhoValues[k-1],q=g.values[k]*g.rhoValues[k];if(p===q)continue;const u=t/dt,m=Math.floor(u);if(m>=ns-1)break;const r=(q-p)/(q+p);a[i*ns+m]+=r*(1-(u-m));a[i*ns+m+1]+=r*(u-m)}}return a}
// Lateral detail of a migrated image: a bell with the width of a quarter wavelength, along both directions of the survey.
function blur(a,nx,ny,ns,sx,sy){const run=(src,s,step,count,at)=>{if(count<2||s<.3)return src;const h=Math.ceil(2.5*s),w=Array.from({length:2*h+1},(_,i)=>Math.exp(-.5*((i-h)/s)**2)),out=new Float32Array(src.length);for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const c=at(x,y),to=(y*nx+x)*ns;let sum=0;for(let k=-h;k<=h;k++){const q=c+k;if(q<0||q>=count)continue;sum+=w[k+h];const from=((y*nx+x)+k*step)*ns;for(let j=0;j<ns;j++)out[to+j]+=w[k+h]*src[from+j]}for(let j=0;j<ns;j++)out[to+j]/=sum}return out};return run(run(a,sx,1,nx,x=>x),sy,nx,ny,(x,y)=>y)}
const rms=(a,from=0,to=a.length)=>{let s=0;for(let i=from;i<to;i++)s+=a[i]*a[i];return Math.sqrt(s/Math.max(1,to-from))};
// Band-limited noise with an RMS of one.
function noise(n,ns,w,seed){const r=stream(seed),a=new Float32Array(n*ns);for(let i=0;i<a.length;i++)a[i]=r()+r()+r()-1.5;const b=convolve(a,n,ns,w),k=1/(rms(b)||1);for(let i=0;i<b.length;i++)b[i]*=k;return b}
// Thickness of CO2 under every trace, in metres.
function thickness(g,rock){const n=g.nx*g.ny,out=new Float32Array(n);for(let i=0;i<n;i++){let k=0;for(let j=0;j<g.nz;j++)if(g.rocks[i*g.nz+j]===rock)k++;out[i]=k*g.dz}return out}
// Two-way time added by the plume below its base, in ms.
function delay(a,b){const n=a.nx*a.ny,out=new Float32Array(n);for(let i=0;i<n;i++){let s=0;for(let k=i*a.nz;k<(i+1)*a.nz;k++)s+=1/b.values[k]-1/a.values[k];out[i]=2000*a.dz*s}return out}
// Repeatability of two surveys in a window of samples: 0 % for equal traces, 141 % for unrelated ones.
function nrms(a,b,n,ns,j0,j1){let d=0,p=0,q=0;for(let i=0;i<n;i++)for(let j=j0;j<j1;j++){const u=a[i*ns+j],v=b[i*ns+j];d+=(u-v)**2;p+=u*u;q+=v*v}return p+q?200*Math.sqrt(d)/(Math.sqrt(p)+Math.sqrt(q)):0}
function change(a,b,n,ns,j0,j1){const out=new Float32Array(n);for(let i=0;i<n;i++){let s=0;for(let j=j0;j<j1;j++)s+=(b[i*ns+j]-a[i*ns+j])**2;out[i]=Math.sqrt(s/(j1-j0))}return out}
// Mass in tonnes from the volume of rock that holds CO2.
const mass=(m3,{porosity,saturation,density})=>m3*porosity*saturation*density/1000;
return {ricker,convolve,reflect,blur,noise,rms,thickness,delay,nrms,change,mass};
})();
if(typeof module!=='undefined')module.exports=plumeSurveys;

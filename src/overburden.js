/* What the rock above a depth takes from a wave that goes straight down and comes back: reflections between all beds,
   with every multiple among them, and absorption. Waves are scaled to their energy, so the way up equals the way down. */
const overburdenLibrary=()=>{
'use strict';
const {PI,sqrt,exp,cos,sin,max,min,log10,hypot}=Math;
/* One column: v (m/s), rho, q (0 = no absorption) per sample of dz. Calls put(j, |T|²) for the energy that arrives in sample j, one way. */
function down(v,rho,q,n,dz,f,put){
 let tr=1,ti=0,br=0,bi=0;const w=2*PI*f;put(0,1);
 for(let j=1;j<n;j++){const k=j-1,a=w*dz/v[k],loss=q&&q[k]>0?exp(-a/(2*q[k])):1,c=loss*cos(a),s=-loss*sin(a);
  let x=tr*c-ti*s,y=tr*s+ti*c;const c2=c*c-s*s,s2=2*c*s,ur=br*c2-bi*s2,ui=br*s2+bi*c2,A=v[k]*rho[k],B=v[j]*rho[j];
  if(A===B){tr=x;ti=y;br=ur;bi=ui}else{const r=(B-A)/(B+A),t2=1-r*r,t=sqrt(t2),dr=1-r*ur,di=-r*ui,m=1/(dr*dr+di*di);tr=t*(x*dr+y*di)*m;ti=t*(y*dr-x*di)*m;const gr=(ur*dr+ui*di)*m,gi=(ui*dr-ur*di)*m;br=-r+t2*gr;bi=t2*gi}
  put(j,tr*tr+ti*ti)}
 return hypot(br,bi);
}
// The energy of a Ricker wavelet with peak f: frequencies and their shares
const band=(f,n=48)=>{const l=Array.from({length:n},(_,i)=>{const u=.3+1.6*(i+.5)/n;return [u*f,u**4*exp(-2*u*u)]}),s=l.reduce((t,a)=>t+a[1],0);return l.map(a=>[a[0],a[1]/s])};
/* Loss there and back in dB (0 = nothing lost) at every sample, as the mean over the band of the wavelet. */
function profile(v,rho,q,n,dz,f){const e=new Float64Array(n),l=band(f);for(const [g,w] of l)down(v,rho,q,n,dz,g,(j,p)=>{e[j]+=w*p*p});return Float32Array.from(e,p=>-10*log10(max(1e-30,p)))}
/* Loss at sample at against frequency, with and without absorption */
function spectrum(v,rho,q,n,dz,at,list){const one=(Q,f)=>{let e=0;const l=band(f);for(const [g,w] of l)down(v,rho,Q,at+1,dz,g,(j,p)=>{if(j===at)e+=w*p*p});return -10*log10(max(1e-30,e))};return list.map(f=>{const beds=one(null,f),all=q?one(q,f):beds;return {f,beds,rock:max(0,all-beds),all}})}
// The stretch of depth, a given share of the way long, in which most is lost
function worst(p,at,share=.2){const w=max(2,Math.round(at*share));let best=[-1,0];for(let j=0;j+w<=at;j++){const d=p[j+w]-p[j];if(d>best[0])best=[d,j]}return {from:best[1],to:best[1]+w,loss:best[0]}}
return {down,profile,spectrum,worst,band};
};
const overburden=overburdenLibrary();
if(typeof module!=='undefined')module.exports=overburden;

/* Seismic recorded in a well: paths, slip sources, fibre response, up and down going waves, first arrivals. Pure code. */
const boreholeSeismic=(()=>{
'use strict';
// Transform over two axes of a power-of-two size, rows then columns.
function over(fft,re,im,[N,M]){for(let i=0;i<N;i++)fft(re.subarray(i*M,i*M+M),im.subarray(i*M,i*M+M));const a=new Float64Array(N),b=new Float64Array(N);for(let j=0;j<M;j++){for(let i=0;i<N;i++){a[i]=re[i*M+j];b[i]=im[i*M+j]}fft(a,b);for(let i=0;i<N;i++){re[i*M+j]=a[i];im[i*M+j]=b[i]}}}
const clip=(v,a,b)=>Math.max(a,Math.min(b,v));
// Path from (x, 0): straight down to the kick-off, then an even bend to the final angle. Angle in degrees from vertical, positive towards higher x.
function path({x,kick,angle,td,bend=3}){
 const list=[];let u=x,z=0,a=0;const goal=angle*Math.PI/180,rate=bend/30*Math.PI/180,step=5;for(let s=0;s<=td+1e-6;s+=step){list.push({md:s,x:u,z,a});if(s>=kick&&Math.abs(a)<Math.abs(goal))a=Math.abs(goal-a)<rate*step?goal:a+Math.sign(goal)*rate*step;u+=step*Math.sin(a);z+=step*Math.cos(a)}return list;
}
const at=(list,md)=>{let i=0,j=list.length-1;while(j-i>1){const m=i+j>>1;list[m].md<=md?i=m:j=m}const p=list[i],q=list[j],f=clip((md-p.md)/((q.md-p.md)||1),0,1);return {md,x:p.x+f*(q.x-p.x),z:p.z+f*(q.z-p.z),a:p.a+f*(q.a-p.a)}};
// Moment of slip on a plane that dips by this angle down towards higher x, with the rock above it moving down.
const slip=dip=>{const a=2*dip*Math.PI/180;return {xx:Math.sin(a),zz:-Math.sin(a),xz:-Math.cos(a)}};
// Strain rate of a fibre along the well over a gauge length. v: motion along the well, n stations every ds.
function fibre(v,n,ns,ds,gauge){const out=new Float32Array(n*ns),h=gauge/2/ds,pick=(u,j)=>{const m=Math.min(n-2,Math.floor(u)),f=u-m;return v[m*ns+j]*(1-f)+v[(m+1)*ns+j]*f};for(let i=0;i<n;i++){const a=clip(i-h,0,n-1),b=clip(i+h,0,n-1);if(b-a<.01)continue;for(let j=0;j<ns;j++)out[i*ns+j]=(pick(b,j)-pick(a,j))/((b-a)*ds)}return out}
// Waves that travel down or up the well, split by the sign of their slope in frequency and wavenumber. fft(re, im) works in place on one row.
function split(a,n,ns,down,fft){
 const N=2**Math.ceil(Math.log2(n*1.5)),M=2**Math.ceil(Math.log2(ns*1.2)),re=new Float64Array(N*M),im=new Float64Array(N*M);for(let i=0;i<n;i++)for(let j=0;j<ns;j++)re[i*M+j]=a[i*ns+j];
 over(fft,re,im,[N,M]);for(let i=0;i<N;i++){const k=i<=N/2?i:i-N;for(let j=0;j<M;j++){const w=j<=M/2?j:j-M,s=k*w,keep=!k||!w||i===N/2||j===M/2?.5:s<0===down?1:0,o=i*M+j;re[o]*=keep;im[o]*=keep}}
 for(let i=0;i<im.length;i++)im[i]=-im[i];over(fft,re,im,[N,M]);const out=new Float32Array(n*ns);for(let i=0;i<n;i++)for(let j=0;j<ns;j++)out[i*ns+j]=re[i*M+j]/(N*M);return out;
}
// First arrivals in ms: where a trace first passes a share of its first strong swing, refined between samples.
function first(a,n,ns,dt,share=.25){
 const out=new Float32Array(n).fill(NaN);for(let i=0;i<n;i++){let top=0;for(let j=0;j<ns;j++)top=Math.max(top,Math.abs(a[i*ns+j]));if(!top)continue;let k=0;while(k<ns&&Math.abs(a[i*ns+k])<.2*top)k++;let peak=Math.abs(a[i*ns+k]);while(k<ns-1&&Math.abs(a[i*ns+k+1])>=peak)peak=Math.abs(a[i*ns+ ++k]);let j=k;while(j>0&&Math.abs(a[i*ns+j-1])>share*peak)j--;const u=Math.abs(a[i*ns+j]),v=j?Math.abs(a[i*ns+j-1]):0;out[i]=(j-(u-share*peak)/((u-v)||1))*dt}
 return out;
}
// Velocity between levels from arrival times turned to the vertical, by a straight line over a window of reach metres.
function interval(t,z,offset,reach){const v=t.map((s,i)=>s*z[i]/Math.hypot(z[i],offset[i]));return Float32Array.from(z,(d,i)=>{let n=0,a=0,b=0,c=0,e=0;for(let k=0;k<z.length;k++)if(Math.abs(z[k]-d)<=reach/2&&v[k]===v[k]){n++;a+=z[k];b+=v[k];c+=z[k]*z[k];e+=z[k]*v[k]}const q=(n*e-a*b)/(n*c-a*a);return n>3&&q>0?1000/q:NaN})}
return {path,at,slip,fibre,split,first,interval};
})();
if(typeof module!=='undefined')module.exports=boreholeSeismic;

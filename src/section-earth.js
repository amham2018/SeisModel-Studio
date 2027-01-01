/* From a section to an earth: soft and hard beds and salt on the section become velocity and density in depth, and the earth is made to fit the section. */
const sectionEarth=(()=>{
const {max,min,round,floor,exp,log,abs,sqrt,PI}=Math;
const rms=a=>{let s=0,n=0;for(const v of a)if(v){s+=v*v;n++}return sqrt(s/max(1,n))||1};
const ricker=per=>{const h=Math.ceil(1.3*per),w=new Float64Array(2*h+1);for(let i=-h;i<=h;i++){const u=(PI*i/per)**2;w[i+h]=(1-2*u)*exp(-u)}return w};
// Reflections of one trace: half the steps of the logarithm of impedance, with the wavelet. And the same the other way round.
function forward(L,o,ns,w,out){const h=w.length>>1;out.fill(0);for(let j=1;j<ns;j++){const r=.5*(L[o+j]-L[o+j-1]);if(r)for(let k=max(-h,-j);k<=min(h,ns-1-j);k++)out[j+k]+=r*w[k+h]}return out}
function adjoint(d,ns,w,out){const h=w.length>>1;out.fill(0);for(let j=1;j<ns;j++){let r=0;for(let k=max(-h,-j);k<=min(h,ns-1-j);k++)r+=d[j+k]*w[k+h];out[j]+=.5*r;out[j-1]-=.5*r}return out}
function synthetic(L,nx,ns,per){const w=ricker(per),out=new Float32Array(nx*ns),t=new Float64Array(ns);for(let i=0;i<nx;i++)out.set(forward(L,i*ns,ns,w,t),i*ns);return out}
/* Sea floor: the first strong sample of every trace, smoothed by medians. −1 without water. */
function seabed(a,nx,ns,per){const top=3*rms(a),raw=Array.from({length:nx},(_,i)=>{for(let j=0;j<ns;j++)if(abs(a[i*ns+j])>.35*top){const end=min(ns-1,j+round(.6*per));let m=j;for(let k=j;k<=end;k++)if(abs(a[i*ns+k])>abs(a[i*ns+m]))m=k;return m}return 0}),out=raw.map((_,i)=>{const l=raw.slice(max(0,i-5),i+6).sort((x,y)=>x-y);return l[l.length>>1]});return out.map(v=>max(0,v))}
// Velocity from a table of depth below the sea floor and velocity. The last rows go on below the table.
function along(t,z){if(z<=t[0][0]||t.length<2)return t[0][1];let i=1;while(i<t.length-1&&t[i][0]<z)i++;const [a,v]=t[i-1],[b,u]=t[i];return max(1450,min(6500,v+(u-v)*(z-a)/(b-a)))}
/* Rocks: the softest or hardest share of the beds is sand, the hardest share is limestone, and the rest shale. Writes 1 shale, 2 sand, 5 limestone. */
function rocks(m,nx,ns,{sand='soft',share=.3,lime=0}={}){
 const N=nx*ns,e=new Float32Array(N),s=new Float32Array(N),out=new Uint8Array(N),w=max(1,round(m.per/8)),v=[];for(let p=0;p<N;p++)if(!m.is[p])e[p]=m.L[p]-log(.31*m.trend[p]**1.25);
 // A little smoothing keeps beds whole.
 for(let i=0;i<nx;i++)for(let j=0;j<ns;j++){const p=i*ns+j;if(m.is[p])continue;let a=0,n=0;for(let d=-1;d<=1;d++){const c=max(0,min(nx-1,i+d))*ns;for(let k=max(0,j-w);k<=min(ns-1,j+w);k++)if(!m.is[c+k]){a+=e[c+k];n++}}s[p]=a/n;v.push(s[p])}
 v.sort((a,b)=>a-b);const at=q=>v[max(0,min(v.length-1,round(q*(v.length-1))))]??0,hard=lime>0?at(1-lime):Infinity,cut=sand==='hard'?at(1-lime-share):at(share);
 for(let p=0;p<N;p++)if(!m.is[p])out[p]=s[p]>hard?5:share>0&&(sand==='hard'?s[p]>=cut:s[p]<=cut)?2:1;return out;
}
/* o: bed (from the network, mean 0 and RMS 1), salt (0 to 1) or null, cut, sea (samples) or null, v0, k (trend of velocity), contrast (RMS of ln impedance), saltV, fit (steps).
   s: {a, nx, ns, per, step, deep}. Time in ms, depth in m. */
function build(s,o,{tick}={}){
 const {nx,ns,per,step,deep}=s,N=nx*ns,w=ricker(per),L=new Float32Array(N),is=new Uint8Array(N),depth=new Float32Array(N),trend=new Float32Array(N);
 for(let i=0;i<nx;i++){const sea=o.sea?o.sea[i]:0;let z=(deep?1:.75)*(s.t0||0),zs=null;
  for(let j=0;j<ns;j++){const p=i*ns+j,wet=j<sea;if(!wet&&zs===null)zs=z;const q=!wet&&o.salt&&o.salt[p]>=o.cut;is[p]=wet?1:q?2:0;const v=wet?1500:o.trend?along(o.trend,z-zs):min(6500,o.v0+o.k*(z-zs));trend[p]=v;depth[p]=z;z+=deep?step:v*step/2000}}
 // Impedance: a trend in depth, the beds on it, and salt with its own value. Density follows velocity.
 const zOf=v=>log(v)+log(.31*v**.25),saltZ=log(o.saltV*2.16);for(let p=0;p<N;p++)L[p]=is[p]===1?log(1500*1.03):is[p]===2?saltZ:zOf(trend[p])+o.contrast*o.bed[p];
 // The beds are changed a little until the synthetic fits. Conjugate gradients, trace by trace, held near the start.
 const d=s.a,free=new Float32Array(N);for(let p=0;p<N;p++)free[p]=is[p]===0?1:0;let first=synthetic(L,nx,ns,per),num=0,den=0;for(let p=0;p<N;p++)if(free[p]){num+=first[p]*first[p];den+=d[p]*d[p]}const gain=sqrt(num/(den||1))||1;
 const r=new Float64Array(ns),g=new Float64Array(ns),q=new Float64Array(ns),t=new Float64Array(ns),x=new Float64Array(ns),hold=(o.hold??.02)*w.reduce((a,v)=>a+v*v,0);
 if(o.fit>0)for(let i=0;i<nx;i++){const b=i*ns;forward(L,b,ns,w,r);for(let j=0;j<ns;j++)r[j]=gain*d[b+j]-r[j];x.fill(0);adjoint(r,ns,w,g);for(let j=0;j<ns;j++)g[j]*=free[b+j];q.set(g);let s0=g.reduce((a,v)=>a+v*v,0);const end=1e-6*s0;
  for(let n=0;n<o.fit&&s0>end;n++){forward(q,0,ns,w,t);let c=0;for(let j=0;j<ns;j++)c+=t[j]*t[j]+hold*q[j]*q[j];const al=s0/(c||1);for(let j=0;j<ns;j++){x[j]+=al*q[j];r[j]-=al*t[j]}adjoint(r,ns,w,g);let s1=0;for(let j=0;j<ns;j++){g[j]=(g[j]-hold*x[j])*free[b+j];s1+=g[j]*g[j]}const be=s1/s0;s0=s1;for(let j=0;j<ns;j++)q[j]=g[j]+be*q[j]}
  for(let j=0;j<ns;j++)if(free[b+j])L[b+j]=zOf(trend[b+j])+max(-.6,min(.6,L[b+j]+x[j]-zOf(trend[b+j])))}
 const syn=synthetic(L,nx,ns,per);let a=0,b=0,c=0;for(let p=0;p<N;p++){a+=syn[p]*d[p];b+=syn[p]**2;c+=d[p]**2}
 // Velocity and density of every sample: 0.31 v^1.25 is the impedance.
 const vp=new Float32Array(N),rho=new Float32Array(N);for(let p=0;p<N;p++){if(is[p]===1){vp[p]=1500;rho[p]=1.03}else if(is[p]===2){vp[p]=o.saltV;rho[p]=2.16}else{vp[p]=max(1450,min(6800,exp((L[p]-log(.31))/1.25)));rho[p]=.31*vp[p]**.25}}
 return {L,is,vp,rho,trend,syn,match:a/sqrt(b*c||1),per};
}
/* The regular grid in depth for the model. */
function grid(s,m,{wide,hz,most=360}={}){
 const {nx,ns,step,deep}=s,z=new Float64Array(nx*ns),n=min(nx,most),dx=wide/(n-1);let bottom=1e9,slow=1e9;
 for(let i=0;i<nx;i++){let d=(deep?1:.75)*(s.t0||0);for(let j=0;j<ns;j++){z[i*ns+j]=d;d+=deep?step:m.vp[i*ns+j]*step/2000;if(m.is[i*ns+j]!==1)slow=min(slow,m.vp[i*ns+j])}bottom=min(bottom,z[i*ns+ns-1])}
 const dz=Math.ceil(2*max(bottom/700,min(25,max(2,slow/hz/12))))/2,nz=floor(bottom/dz)+1,out={nx:n,ny:1,nz,dx,dy:25,dz,rho:2.2,values:new Float32Array(n*nz),vsValues:new Float32Array(n*nz),rhoValues:new Float32Array(n*nz),rocks:new Uint8Array(n*nz)};
 for(let i=0;i<n;i++){const b=round(i*(nx-1)/(n-1))*ns;let j=0;for(let k=0;k<nz;k++){while(j<ns-1&&z[b+j+1]<=k*dz)j++;const p=b+j,q=i*nz+k,v=m.vp[p];out.values[q]=v;out.rhoValues[q]=m.rho[p];const r=out.rocks[q]=m.is[p]===1?0:m.is[p]===2?10:m.rocks?.[p]||23;out.vsValues[q]=r===0?0:r===10?v/1.73:r===5?v/1.9:max(250,r===2?.804*v-856:(v-1360)/1.16)}}
 return out;
}
return {ricker,synthetic,seabed,along,rocks,build,grid,rms};
})();
if(typeof module!=='undefined')module.exports=sectionEarth;

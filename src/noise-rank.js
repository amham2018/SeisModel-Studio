/* Which noise hurts the target most. Every kind of noise is put alone into the shots that pass over one place. The
   traces of that place are moved out, filtered and stacked, and the noise that is left is measured at the target. */
const noiseRankLibrary=function(){
'use strict';
const {PI,max,min,abs,sqrt,round,floor,ceil,exp,log10}=Math;
const ricker=(t,f)=>{const a=(PI*f*t)**2;return (1-2*a)*exp(-a)},dB=v=>20*log10(max(1e-9,v));
/* o: {beds:[{t, R, v}], t0, v, f, near, far, dx, ds, both, dt, places}. Times in seconds, lengths in metres. */
function plan(o){
 const side=[];for(let h=o.near;h<=o.far+.1;h+=o.dx)side.push(h);const h=o.both?[...side.filter(v=>v>0).reverse().map(v=>-v),...side]:side,T=min(8,sqrt((o.t0+.2)**2+(o.far/o.v)**2)+.1),ns=max(64,ceil(T/o.dt)),places=o.places||7,mid=o.far/2+500,step=o.dx/2;
 const cmps=Array.from({length:places},(_,k)=>mid+(k-(places-1)/2)*step*2),shots=[];for(let k=ceil((cmps[0]-o.far/2)/o.ds);k*o.ds<=cmps.at(-1)+(o.both?o.far/2:-o.near/2)+.1;k++)shots.push(k*o.ds);
 return {h,ns,cmps,shots,T};
}
// Clean traces by channel: reflections of all beds on their hyperbolas, weaker with time.
function clean(o,p){const m=ceil(1.4/o.f/o.dt);return p.h.map(h=>{const a=new Float32Array(p.ns);for(const b of o.beds){const t=sqrt(b.t*b.t+(h/b.v)**2),k=t/o.dt,A=b.R*o.t0/max(.05,t);for(let j=max(0,ceil(k-m));j<=min(p.ns-1,k+m);j++)a[j]+=A*ricker((j-k)*o.dt,o.f)}return a})}
const records=(o,p,traces)=>p.shots.map((sx,k)=>({index:k,sx,x:p.h.map(h=>sx+h),n:p.h.length,ns:p.ns,dt:o.dt,width:p.cmps.at(-1)+o.far,trace:i=>traces[i]}));
// Filter for the band of the signal: a wavelet of the same frequency that leaves the top of the signal at one.
function filter(o){const m=ceil(1.3/o.f/o.dt),w=Float64Array.from({length:2*m+1},(_,k)=>ricker((k-m)*o.dt,o.f)),e=w.reduce((s,v)=>s+v*v,0);return {m,w:w.map(v=>v/e)}}
// The traces that share each place: shot, channel and offset, without those that the move-out would stretch too much.
function gather(o,p){const most=o.v*o.t0*sqrt(1.35**2-1);return p.cmps.map(c=>{const list=[];p.shots.forEach((sx,k)=>{const h=2*(c-sx);let i=-1,d=.51*o.dx;p.h.forEach((v,q)=>{if(abs(v-h)<d){d=abs(v-h);i=q}});if(i>=0&&abs(p.h[i])<=min(o.far,most))list.push({k,i,h:p.h[i]})});return list})}
/* Runs the layers one by one, and all together at the end. N is the library of noises. */
function* run(o,layers,N){
 const p=plan(o),traces=clean(o,p),list=records(o,p,traces),ref=N.reference([list[0]]),F=filter(o),groups=gather(o,p),W=ceil(.16/o.dt),w=2*W+1,jobs=[...layers.map(q=>[q]),...(layers.length>1?[layers]:[])],others=k=>list[k]||null,fold=Math.round(groups.reduce((s,g)=>s+g.length,0)/groups.length);if(fold<2)throw Error('The target needs more traces. Shoot more often, or reach farther.');
 // The signal on one trace, and on the stack, after the same steps
 let top=0;const z=traces[p.h.reduce((b,h,i)=>abs(h)<abs(p.h[b])?i:b,0)],h0=min(...p.h.map(abs)),at=sqrt(o.t0**2+(h0/o.v)**2)/o.dt;for(let j=max(0,round(at-2));j<=at+2;j++)top=max(top,abs(z[min(p.ns-1,j)]));const amp=h=>o.t0/sqrt(o.t0**2+(h/o.v)**2);
 const pickOut=(trace,h,out,off)=>{for(let j=-W;j<=W;j++){const tau=o.t0+j*o.dt;if(tau<=0)continue;const u=sqrt(tau*tau+(h/o.v)**2)/o.dt,b=floor(u),f=u-b;if(b>=0&&b<p.ns-1)out[off+j+W]=trace(b)*(1-f)+trace(b+1)*f}};
 const pass=(n,i)=>{const a=new Float32Array(p.ns);for(let j=0;j<p.ns;j++){let s=0;for(let k=-F.m;k<=F.m;k++){const q=j+k;if(q>=0&&q<p.ns)s+=F.w[k+F.m]*n[i*p.ns+q]}a[j]=s}return a},out=[];let keep=null;
 for(let g=0;g<jobs.length;g++){
  const need=groups.map(l=>l.map(()=>null)),raw=[],soft=[];let show=null;if(g===jobs.length-1)show=groups[groups.length>>1].map(()=>new Float32Array(w));
  for(let k=0;k<list.length;k++){const wanted=[];groups.forEach((l,c)=>l.forEach((q,e)=>{if(q.k===k)wanted.push([c,e,q])}));if(wanted.length){const n=N.make(list[k],jobs[g],ref,others);for(const [c,e,q] of wanted){const a=new Float32Array(w),b=new Float32Array(w),y=pass(n,q.i),o0=q.i*p.ns;pickOut(j=>n[o0+j],q.h,a,0);pickOut(j=>y[j],q.h,b,0);for(const v of a)raw.push(v*v);for(const v of b)soft.push(v*v);need[c][e]=b;if(show&&c===groups.length>>1)pickOut(j=>n[o0+j]+traces[q.i][j],q.h,show[e],0)}}yield (g+(k+1)/list.length)/jobs.length}
  // Noise left on the stack for a fold of every second, fourth … trace as well
  const mean=a=>sqrt(a.reduce((s,v)=>s+v,0)/max(1,a.length)),left=every=>{let e=0,n=0,sig=0,m=0;need.forEach((l,c)=>{for(let from=0;from<every;from++){const sum=new Float64Array(w);let f=0;l.forEach((b,i)=>{if(i%every===from){f++;sig+=amp(groups[c][i].h);m++;for(let j=0;j<w;j++)sum[j]+=b[j]}});if(f)for(const v of sum){e+=(v/f)**2;n++}}});return {noise:sqrt(e/n),signal:top*sig/m}};
  const one=groups.flat().reduce((s,q)=>s+amp(q.h),0)/groups.flat().length*top,curve=[];for(let e=1;fold/e>=1.5;e*=2){const q=left(e);curve.push({fold:fold/e,ratio:dB(q.signal/q.noise)})}curve.reverse();
  const last=curve.at(-1),before=curve.at(-2),gain=before?last.ratio-before.ratio:3;out.push({name:g<layers.length?N.types[jobs[g][0].type].name:'All together',type:g<layers.length?jobs[g][0].type:'',trace:dB(one/mean(raw)),filtered:dB(one/mean(soft)),stack:last.ratio,curve,gain});if(show)keep=show;
 }
 const middle=groups[groups.length>>1];return {list:out,fold,plan:p,gather:{traces:keep,h:middle.map(q=>q.h),W,w},top};
}
// Folds that bring the ratio to the wanted one. Infinity when more traces hardly help.
const folds=(r,fold,want)=>r.stack>=want?r.curve.find(c=>c.ratio>=want)?.fold??fold:r.gain<.9?Infinity:fold*2**((want-r.stack)/min(3.6,r.gain));
return {run,plan,folds,ricker};
};
const noiseRank=noiseRankLibrary();

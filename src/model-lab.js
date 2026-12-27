// Calculations of the Scientific lab. Every experiment works on columns of the generated model:
// layers from the top down with top and base (m), vp, vs (m/s), rho (g/cm³), eps, delta and the two-way time t0 at the top (s).
const modelLab=(()=>{
'use strict';
const need=(ok,m)=>{if(!ok)throw Error(m)};
function column(c,x,y,depth){
 const grid=c.importGrid,col=grid?{x,y}:earthColumn(c,x,y),water=grid?0:col.water,vti=c.anisoMode&&c.anisoMode!=='None'&&typeof anisoValues==='function',layers=[];let top=0,t=0;
 const cuts=[...(water>0?[water]:[]),...materialEvents(c,x,y).map(e=>e[2]).filter(z=>z>water+1e-6)].filter(z=>z<depth-1e-6).sort((a,b)=>a-b);
 for(const base of [...cuts,depth]){
  if(base<=top+1e-6)continue;const z=(top+base)/2,wet=base<=water+1e-6,[vp,rho]=wet?[1500,1.03]:earthMaterial(c,col,z),vs=wet||grid&&!grid.vsValues&&Math.abs(vp-1500)<30?0:earthShear(c,col,z,vp),[eps,delta]=vti&&vs?anisoValues(c,col,z):[0,0],last=layers.at(-1);
  if(last&&last.vp===vp&&last.vs===vs&&last.rho===rho&&last.eps===eps&&last.delta===delta)last.base=base;else layers.push({top,base,vp,vs,rho,eps,delta,t0:t});
  t+=2*(base-top)/vp;top=base;
 }
 return slices(layers);
}
// Joins runs of slices of about a metre, as in a fault zone, into one layer with the same travel time and mass.
function slices(col){
 const out=[];let joined=false;for(const l of col){const h=l.base-l.top,p=out.at(-1);if(h>1.5||!l.vs||!p||!joined&&p.base-p.top>1.5){out.push(l);joined=h<=1.5&&!!l.vs;continue}
  const x=p.base-p.top,s=x+h,mean=(a,b)=>(x*a+h*b)/s;out[out.length-1]={...p,base:l.base,vp:s/(x/p.vp+h/l.vp),vs:s/(x/p.vs+h/l.vs),rho:mean(p.rho,l.rho),eps:mean(p.eps,l.eps),delta:mean(p.delta,l.delta)};joined=true}
 return out;
}
const time=l=>l.t0+2*(l.base-l.top)/l.vp,at=(col,z)=>{let k=col.findIndex(l=>z<l.base);return k<0?col.length-1:k};
// Times again after a change of velocities.
function clock(col){let t=0;for(const l of col){l.t0=t;t+=2*(l.base-l.top)/l.vp}return col}
// Follows one layer from trace to trace: same rock, best overlap in depth, or the nearest one across a fault. -1 where it is missing.
function follow(cols,i,k){
 const out=new Int32Array(cols.length).fill(-1),like=(a,b)=>Math.abs(a.vp/b.vp-1)<.12&&Math.abs(a.rho/b.rho-1)<.06&&!a.vs===!b.vs;out[i]=k;
 for(const d of [1,-1]){let ref=cols[i][k];for(let q=i+d;q>=0&&q<cols.length;q+=d){let best=-1,score=-Infinity;cols[q].forEach((l,n)=>{if(!like(l,ref))return;const h=ref.base-ref.top,over=Math.min(l.base,ref.base)-Math.max(l.top,ref.top),s=over-20*h*(Math.abs(l.vp/ref.vp-1)+Math.abs(l.rho/ref.rho-1));if(over>-2*h-60&&s>score){score=s;best=n}});out[q]=best;if(best>=0)ref=cols[q][best]}}
 return out;
}
const impedance=l=>l.vp*l.rho,normal=(a,b)=>(impedance(b)-impedance(a))/(impedance(b)+impedance(a));
// Reflection at an angle of incidence. Null beyond the critical angle.
function reflect(a,b,angle){if(!angle)return normal(a,b);const q=pre46Reflect({vp:a.vp,vs:a.vs,rho:a.rho},{vp:b.vp,vs:b.vs,rho:b.rho},angle);return q&&Number.isFinite(q.pp)?q.pp:null}
// Ricker pulse on a fine grid, with an optional phase turn in degrees.
function pulse(freq,phase=0){
 const n=900,half=2.2/freq,dt=half/n,w=Float64Array.from({length:2*n+1},(_,i)=>{const y=(Math.PI*freq*(i-n)*dt)**2;return (1-2*y)*Math.exp(-y)});let v=w;
 if(phase){const h=new Float64Array(w.length),c=Math.cos(phase*Math.PI/180),s=Math.sin(phase*Math.PI/180);for(let i=0;i<w.length;i++){let a=0;for(let k=(i+1)%2;k<w.length;k+=2)a+=w[k]/(i-k);h[i]=2/Math.PI*a}v=w.map((q,i)=>c*q-s*h[i])}
 return {half,at:t=>{const x=t/dt+n;if(x<0||x>=2*n)return 0;const j=Math.floor(x),f=x-j;return v[j]*(1-f)+v[j+1]*f}};
}
// One trace of convolved reflections from time t0. angle in degrees. Q lowers the frequency and strength of later reflections.
const pulses=new Map();
function trace(col,{freq,dt,ns,t0=0,angle=0,Q=0,wave=pulse(freq)}){
 const a=new Float32Array(ns),sharp=wave;for(let k=1;k<col.length;k++){const t=col[k].t0;let r=reflect(col[k-1],col[k],angle);if(!r)continue;
  if(Q){const f=Math.max(1,Math.round(4*peakAfter(freq,t,Q))/4);r*=Math.exp(-Math.PI*f*t/Q);if(!pulses.has(f)){if(pulses.size>400)pulses.clear();pulses.set(f,pulse(f))}wave=pulses.get(f)}else wave=sharp;
  for(let j=Math.max(0,Math.ceil((t-wave.half-t0)/dt)),e=Math.min(ns-1,Math.floor((t+wave.half-t0)/dt));j<=e;j++)a[j]+=r*wave.at(t0+j*dt-t)}
 return a;
}
// Joins the most similar neighbours until n layers are left. Travel time and mass stay the same.
function simplify(col,n){
 const a=col.map(l=>({...l}));while(a.length>n){let k=1,low=Infinity;for(let i=1;i<a.length;i++){const d=!a[i].vs===!a[i-1].vs?Math.abs(normal(a[i-1],a[i])):9;if(d<low){low=d;k=i}}
  const p=a[k-1],q=a[k],x=p.base-p.top,y=q.base-q.top,h=x+y;a.splice(k-1,2,{...p,base:q.base,vp:h/(x/p.vp+y/q.vp),vs:p.vs&&q.vs?h/(x/p.vs+y/q.vs):0,rho:(x*p.rho+y*q.rho)/h})}
 return clock(a);
}
// Repeatable noise with the band of the pulse and unit RMS.
function noise(n,ns,dt,freq,seed=1){
 let s=seed*2654435761>>>0;const rand=()=>{s=s+0x6D2B79F5>>>0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296},gauss=()=>Math.sqrt(-2*Math.log(1-rand()))*Math.cos(2*Math.PI*rand()),w=pulse(freq),m=Math.ceil(1.2/freq/dt),k=Array.from({length:2*m+1},(_,i)=>w.at((i-m)*dt)),g=Math.sqrt(k.reduce((a,v)=>a+v*v,0));
 return Array.from({length:n},()=>{const x=Float64Array.from({length:ns+2*m},gauss),a=new Float32Array(ns);for(let j=0;j<ns;j++){let v=0;for(let i=0;i<k.length;i++)v+=k[i]*x[j+i];a[j]=v/g}return a});
}
const rms=list=>{let e=0,n=0;for(const a of list)for(const v of a){e+=v*v;n++}return Math.sqrt(e/Math.max(1,n))};

/* Resolution */
// Peak frequency of a Ricker pulse after travelling t seconds through rock of quality Q.
function peakAfter(freq,t,Q){if(!Q)return freq;const a=Math.PI*t/Q;return freq*freq/4*(Math.sqrt(a*a+16/freq**2)-a)}
// Tuning thickness of a Ricker pulse, √6/(4π) v/f. Fresnel radius before migration, from the dominant wavelength.
const TUNE=Math.sqrt(6)/(4*Math.PI);
function resolution(col,{freq,Q=0,noise:level=.05}){
 const strong=col.slice(1).reduce((m,l,k)=>Math.max(m,Math.abs(normal(col[k],l))),1e-9);
 return col.map((l,k)=>{
  const h=l.base-l.top,f=peakAfter(freq,l.t0,Q),tuning=TUNE*l.vp/f,above=k?Math.abs(normal(col[k-1],l)):0,below=k<col.length-1?normal(l,col[k+1]):0,upper=k?normal(col[k-1],l):0;
  // A thin layer shows the sum of its two reflections, separated by its two-way time.
  const w=2*Math.PI*f*2*h/l.vp,amp=h>=tuning?Math.max(above,Math.abs(below)):Math.hypot(upper+below*Math.cos(w),below*Math.sin(w)),visible=amp*(Q?Math.exp(-Math.PI*f*l.t0/Q):1)/strong>=level,edge=k===0||k===col.length-1;
  return {k,h,f,tuning,needed:TUNE*l.vp/h,lateral:l.vp/(4*f*1.2826),fresnel:l.t0?Math.sqrt(l.top*l.vp/(f*1.2826)/2):0,visible,state:edge?'edge':!visible?'hidden':h>=tuning?'resolved':'thin'};
 });
}

/* Amplitude against angle */
function angles(a,b,max=45){
 const exact=[],x=[],y=[];for(let q=0;q<=max;q++){const r=reflect(a,b,q);exact.push(r);if(r!==null&&q<=30){x.push(Math.sin(q*Math.PI/180)**2);y.push(r)}}
 need(x.length>2,'The critical angle is too small for a fit.');const mx=x.reduce((s,v)=>s+v,0)/x.length,my=y.reduce((s,v)=>s+v,0)/x.length,G=x.reduce((s,v,i)=>s+(v-mx)*(y[i]-my),0)/x.reduce((s,v)=>s+(v-mx)**2,0),A=my-G*mx;
 return {exact,A,G,fit:exact.map((_,q)=>A+G*Math.sin(q*Math.PI/180)**2),critical:b.vp>a.vp?Math.asin(a.vp/b.vp)*180/Math.PI:90,group:group(A,G)};
}
// Classes of Rutherford and Williams (1989) with class IV of Castagna and Swan (1997).
const group=(A,G)=>Math.abs(A)<=.02?G<0?'II':'':A>0?G<0?'I':'':G<0?'III':'IV';

/* Fluid replacement */
const FLUIDS={brine:[2.6,1.05],oil:[1.1,.78],gas:[.06,.2],co2:[.09,.65]};
// porosity: 0 takes it from the density, with quartz grains and brine.
function replace(l,{fluid='gas',saturation=.8,porosity=0,grain=37}){
 need(l.vs>0,'This layer is water. Click a rock layer.');const phi=porosity||(2.65-l.rho)/(2.65-FLUIDS.brine[1]);need(phi>.02&&phi<.6,'The density gives a porosity of '+Math.round(phi*100)+' %. Enter the porosity yourself.');
 const [k1,r1]=FLUIDS.brine,[k2,r2]=FLUIDS[fluid];let q;try{q=pre46Fluid({vp:l.vp,vs:l.vs,rho:l.rho,phi,km:grain*1e6,k1:k1*1e6,r1,k2:k2*1e6,r2,sat0:0,sat1:saturation})}catch{}need(q&&Number.isFinite(q.vp)&&q.vp>0,'At a porosity of '+Math.round(phi*100)+' % this velocity and density cannot be a brine-filled rock. Click another layer or enter the porosity.');return {vp:q.vp,vs:q.vs,rho:q.rho,phi};
}
// Fills the followed layer above a contact. Returns new columns.
function fill(cols,ids,contact,options){
 const seen=new Map();return cols.map((col,i)=>{const k=ids[i];if(k<0)return col;const l=col[k];if(l.top>=contact)return col;const key=[l.vp,l.vs,l.rho].join();if(!seen.has(key))seen.set(key,replace(l,options));const {vp,vs,rho}=seen.get(key),out=col.map(q=>({...q})),end=Math.min(l.base,contact);out.splice(k,1,{...l,vp,vs,rho,base:end},...(end<l.base-1e-6?[{...l,top:end}]:[]));return clock(out)});
}
// NRMS in percent over a window of samples for every trace.
function nrms(a,b){return a.map((x,i)=>{let d=0,p=0,q=0;for(let j=0;j<x.length;j++){d+=(x[j]-b[i][j])**2;p+=x[j]**2;q+=b[i][j]**2}return p+q?200*Math.sqrt(d)/(Math.sqrt(p)+Math.sqrt(q)):0})}

/* Velocity analysis */
// P reflections of flat layers for offsets 0..max, by exact rays.
function gather(col,{freq,dt,ns,max,count}){
 const wave=pulse(freq),out=Array.from({length:count},()=>new Float32Array(ns)),down=[];
 for(let k=1;k<col.length;k++){
  down.push({vp:col[k-1].vp,h:col[k-1].base-col[k-1].top});const r0=normal(col[k-1],col[k]);if(!r0||col[k].t0>(ns-1)*dt)continue;const top=(1-1e-9)/Math.max(...down.map(l=>l.vp));
  for(let i=0;i<count;i++){const x=max*i/(count-1),far=p=>down.reduce((s,l)=>s+2*l.h*p*l.vp/Math.sqrt(1-(p*l.vp)**2),0);let lo=0,hi=top;if(x){if(far(hi)<x)continue;for(let q=0;q<48;q++){const m=(lo+hi)/2;far(m)<x?lo=m:hi=m}}const p=(lo+hi)/2*(x?1:0),t=down.reduce((s,l)=>s+2*l.h/(l.vp*Math.sqrt(1-(p*l.vp)**2)),0),r=reflect(col[k-1],col[k],Math.asin(p*col[k-1].vp)*180/Math.PI);if(r===null)continue;
   for(let j=Math.max(0,Math.ceil((t-wave.half)/dt)),e=Math.min(ns-1,Math.floor((t+wave.half)/dt));j<=e;j++)out[i][j]+=r*wave.at(j*dt-t)}
 }
 return out;
}
const rmsVelocity=col=>{let s=0;return col.map(l=>{const h=2*(l.base-l.top)/l.vp;s+=h*l.vp*l.vp;return [l.t0+h,Math.sqrt(s/(l.t0+h))]})};
function semblance(g,{dt,max,lo,hi,count=81,step=4,gate=.02,stretch=.5}){
 const ns=g[0].length,nt=Math.floor((ns-1)/step)+1,out=new Float32Array(count*nt),half=Math.max(1,Math.round(gate/dt)),num=new Float64Array(ns),den=new Float64Array(ns),live=new Uint16Array(ns);
 for(let v=0;v<count;v++){
  const vel=lo+(hi-lo)*v/(count-1);num.fill(0);den.fill(0);live.fill(0);
  g.forEach((a,i)=>{const x=max*i/(g.length-1)/vel;for(let j=0;j<ns;j++){const t=j*dt,m=Math.hypot(t,x);if(m>t*(1+stretch))continue;const q=m/dt,k=Math.floor(q);if(k>=ns-1)break;const w=a[k]+(a[k+1]-a[k])*(q-k);num[j]+=w;den[j]+=w*w;live[j]++}});
  for(let n=0;n<nt;n++){let a=0,b=0;for(let j=Math.max(0,n*step-half);j<=Math.min(ns-1,n*step+half);j++)if(live[j]>=g.length/4){a+=num[j]**2;b+=den[j]*live[j]}out[v*nt+n]=b>1e-12?a/b:0}
 }
 return {data:out,count,nt,step,lo,hi};
}
// One pick per clear reflection: the best semblance near its zero-offset time.
function picks(s,g,dt,most=12){
 const near=g[0],peak=near.reduce((m,v)=>Math.max(m,Math.abs(v)),0),found=[];for(let j=2;j<near.length-2;j++){const v=Math.abs(near[j]);if(v>.12*peak&&v>=Math.abs(near[j-1])&&v>Math.abs(near[j+1]))found.push([v,j])}
 const kept=[];for(const [v,j] of found.sort((a,b)=>b[0]-a[0]))if(kept.length<most&&kept.every(k=>Math.abs(k-j)*dt>.06))kept.push(j);
 const out=[];for(const j of kept.sort((a,b)=>a-b)){const n=Math.min(s.nt-1,Math.round(j/s.step));let best=-1,k=0;for(let v=0;v<s.count;v++)if(s.data[v*s.nt+n]>best){best=s.data[v*s.nt+n];k=v}if(best>.3&&k>0&&k<s.count-1){const f=q=>s.data[q*s.nt+n],b=f(k-1)-2*best+f(k+1),d=b?.5*(f(k-1)-f(k+1))/b:0;out.push([j*dt,s.lo+(s.hi-s.lo)*(k+d)/(s.count-1)])}}
 return out;
}
const between=(list,t)=>{if(!list.length)return NaN;if(t<=list[0][0])return list[0][1];for(let i=1;i<list.length;i++)if(t<=list[i][0]){const [a,b]=list[i-1],[c,d]=list[i];return b+(d-b)*(t-a)/(c-a)}return list.at(-1)[1]};
function correct(g,list,{dt,max,stretch=.5}){return g.map((a,i)=>{const x=max*i/(g.length-1),out=new Float32Array(a.length);for(let j=0;j<a.length;j++){const t=j*dt,m=Math.hypot(t,x/between(list,t));if(m>t*(1+stretch))continue;const q=m/dt,k=Math.floor(q);if(k<a.length-1)out[j]=a[k]+(a[k+1]-a[k])*(q-k)}return out})}
// Interval velocities after Dix (1955). NaN where the picks allow none.
function dix(list){return list.map(([t,v],i)=>{const [a,b]=i?list[i-1]:[0,0],q=(t*v*v-a*b*b)/(t-a);return [a,t,q>0?Math.sqrt(q):NaN]})}

/* Impedance from the seismic */
// Logarithm of impedance per sample, averaged over each sample.
function logImpedance(col,dt,ns){const a=new Float64Array(ns);let k=0;for(let j=0;j<ns;j++){let s=0;for(let q=0;q<4;q++){const t=(j+(q-1.5)/4)*dt;while(k<col.length-1&&t>=time(col[k]))k++;while(k&&t<col[k].t0)k--;s+=Math.log(impedance(col[k]))}a[j]=s/4}return a}
// Low frequencies only: a cosine cut around the given frequency, with mirrored ends.
function lowpass(a,dt,cut){const m=Math.ceil(1.5/cut/dt),n=a.length,w=[];let s=0;for(let k=-m;k<=m;k++){const x=2*cut*k*dt,v=(k?Math.sin(Math.PI*x)/(Math.PI*x):1)*(.5+.5*Math.cos(Math.PI*k/m));w.push(v);s+=v}const fold=i=>{const p=2*(n-1);i=(i%p+p)%p;return i<n?i:p-i};return a.map((_,i)=>w.reduce((q,v,k)=>q+v*a[fold(i+k-m)],0)/s)}
// Least squares for L = ln(impedance): the synthetic of L must fit the data, and L must stay near the start model. Conjugate gradients.
function invert(data,start,{dt,wave,damp,steps=40}){
 const n=data.length,m=Math.ceil(wave.half/dt),w=Float64Array.from({length:2*m+1},(_,i)=>wave.at((i-m)*dt)),r=new Float64Array(n);
 const forward=L=>{for(let j=1;j<n;j++)r[j]=(L[j]-L[j-1])/2;r[0]=0;const out=new Float64Array(n);for(let j=1;j<n;j++)if(r[j])for(let k=Math.max(-m,-j);k<=Math.min(m,n-1-j);k++)out[j+k]+=r[j]*w[k+m];return out};
 const back=d=>{const out=new Float64Array(n);for(let j=1;j<n;j++){let s=0;for(let k=Math.max(-m,-j);k<=Math.min(m,n-1-j);k++)s+=d[j+k]*w[k+m];out[j]+=s/2;out[j-1]-=s/2}return out};
 const L=Float64Array.from(start),d=forward(L).map((v,i)=>data[i]-v);let g=back(d),p=g.slice(),gg=g.reduce((s,v)=>s+v*v,0);const g0=gg,x=new Float64Array(n);
 for(let it=0;it<steps&&gg>1e-14*g0&&gg>0;it++){const q=back(forward(p)).map((v,i)=>v+damp*p[i]),a=gg/p.reduce((s,v,i)=>s+v*q[i],0);for(let i=0;i<n;i++){x[i]+=a*p[i];g[i]-=a*q[i]}const next=g.reduce((s,v)=>s+v*v,0);p=p.map((v,i)=>g[i]+next/gg*v);gg=next}
 return L.map((v,i)=>v+x[i]);
}
function correlation(a,b){let n=0,x=0,y=0,xx=0,yy=0,xy=0;a.forEach((u,i)=>u.forEach((v,j)=>{const w=b[i][j];n++;x+=v;y+=w;xx+=v*v;yy+=w*w;xy+=v*w}));const d=(xx-x*x/n)*(yy-y*y/n);return d>0?(xy-x*y/n)/Math.sqrt(d):0}

/* Anisotropy */
// Phase velocity squared of P and SV after Thomsen (1986, exact form), and slowness surface to ray: group velocity by its angle derivative.
function phase({vp,vs,eps,delta},q,shear=false){const f=1-(vs/vp)**2,s=Math.sin(q)**2,a=1+2*eps*s/f,r=Math.sqrt(Math.max(0,a*a-2*(eps-delta)*Math.sin(2*q)**2/f));return vp*Math.sqrt(Math.max(1e-6,1+eps*s-f/2+(shear?-1:1)*f/2*r))}
function ray(m,q,shear=false){const h=1e-4,v=phase(m,q,shear),d=(phase(m,q+h,shear)-phase(m,q-h,shear))/(2*h);return [v*Math.sin(q)+d*Math.cos(q),v*Math.cos(q)-d*Math.sin(q)]}
// Reflection time against offset/depth for one flat layer of unit depth, and what is left after a hyperbola with the short-offset velocity.
function moveout(m,far=2.5,count=61){
 const v0=m.vp,vn=v0*Math.sqrt(1+2*m.delta),out=[];let q=0;for(let i=0;i<count;i++){const x=far*i/(count-1);let lo=0,hi=1.5;for(let k=0;k<50;k++){q=(lo+hi)/2;const [a,b]=ray(m,q);2*a/b<x?lo=q:hi=q}const [,b]=ray(m,q),t=2/b,h=Math.hypot(2/v0,x/vn);out.push([x,t,h,t-h])}return {rows:out,vn,eta:(m.eps-m.delta)/(1+2*m.delta),mistie:vn/v0-1};
}
return {column,slices,at,time,follow,reflect,normal,impedance,pulse,trace,simplify,noise,rms,peakAfter,resolution,angles,group,FLUIDS,replace,fill,nrms,gather,rmsVelocity,semblance,picks,between,correct,dix,logImpedance,lowpass,invert,correlation,phase,ray,moveout,TUNE};
})();

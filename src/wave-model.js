// 2D variable-density acoustic modelling on the current earth model.
// First-order pressure/velocity system, eighth order in space on a staggered
// grid, second order in time, split-field perfectly matched layers.
// Everything here is self-contained so it can run in a worker.
const waveLimits={points:4.5,band:2.5,cells:6e6,work:6e10,around:3e12,whole:6e7,pml:20,anisoPoints:6,anisoPml:40,elasticPoints:5,elasticDamping:.03};

// Choose spacing from the slowest velocity and time step from the fastest.
function wavePlan({width,depth,dx,vmin,vmax,freq,record,sample,side=0,free=true,shots=1,aniso=false,elastic=false,seabed=0,tilt=false,lossy=false,around=0}){
 if(![width,depth,dx,vmin,vmax,freq,record,sample].every(v=>Number.isFinite(v)&&v>0)||!(side>=0))throw Error('Check wave equation settings.');
 if(freq*waveLimits.band>=500/sample)throw Error('Output interval is too coarse for '+freq+' Hz. Use '+Math.floor(500/(freq*waveLimits.band)*.95*4)/4+' ms or less.');
 const target=vmin/(freq*waveLimits.band*(aniso?waveLimits.anisoPoints:elastic?waveLimits.elasticPoints:waveLimits.points));
 // Keep survey bins on grid nodes.
 const h=target>=dx?dx*Math.floor(target/dx+1e-9):dx/Math.ceil(dx/target-1e-9);
 // The centred stencil allows a longer step. vmax is then the fastest velocity in any direction.
 // A flat seabed belongs half-way between nodes, so elastic runs reduce the vertical spacing to fit.
 const hz=elastic&&seabed?seabed/(Math.ceil(seabed/h-.5-1e-6)+.5):h;
 const stable=.9/(vmax*Math.hypot(1/h,1/hz)*(aniso?.8653:1.2863)),every=Math.ceil(sample/1000/stable),dt=sample/1000/every;
 const pad=Math.ceil(side/h),n=aniso||elastic&&tilt?waveLimits.anisoPml:waveLimits.pml,nx=Math.floor(width/h+1e-9)+1+2*pad,nz=Math.ceil(depth/hz)+1;
 const delay=1.5/freq,lead=Math.ceil(delay/dt),ns=Math.floor(record*1000/sample+1e-9)+1,nt=lead+(ns-1)*every;
 // With "around", every shot has its own piece of the earth, that many metres wide.
 const span=around?Math.min(nx,Math.ceil(around/h)+1):nx,cells=(span+2*n)*(nz+(free?1:2)*n);if(nx*nz>waveLimits.whole)throw Error('Grid of '+(nx*nz/1e6).toFixed(1)+' million cells exceeds '+waveLimits.whole/1e6+' million. Reduce frequency, depth or side padding.');
 if(cells>waveLimits.cells)throw Error('Grid of '+(cells/1e6).toFixed(1)+' million cells exceeds '+waveLimits.cells/1e6+' million. Reduce frequency, depth or side padding.');
 const most=around?waveLimits.around:waveLimits.work;if(cells*nt*shots>most)throw Error('This run is too large ('+(cells*nt*shots/1e9).toFixed(0)+' billion cell updates, limit '+most/1e9+'). Reduce frequency, record length or shots.');
 return {h,hz,dt,every,nx,nz,span,pad,ns,nt,lead,freq,sample,free,cells,aniso,elastic,tilt:elastic&&tilt,lossy:elastic&&lossy,points:vmin/(freq*waveLimits.band*h)};
}

// Leapfrog stepping propagates true frequency W at w = 2/dt·asin(W dt/2).
// Reading each spectrum at w removes that known time dispersion. Only the
// difference is added, so record edges do not ring.
function waveTimeCorrection(traces,ns,sample,dt,high){
 const T=ns*sample/1000,nf=Math.ceil(Math.min(high,.45/(sample/1000))*2*T),forward=[new Float32Array(nf*ns),new Float32Array(nf*ns),new Float32Array(nf*ns),new Float32Array(nf*ns)];
 for(let k=1;k<nf;k++){
  const W=Math.PI*k/T,w=2/dt*Math.asin(Math.min(1,W*dt/2));
  for(let j=0;j<ns;j++){const t=j*sample/1000,o=k*ns+j;forward[0][o]=Math.cos(W*t);forward[1][o]=Math.sin(W*t);forward[2][o]=Math.cos(w*t);forward[3][o]=Math.sin(w*t);}
 }
 const [C,S,c,s]=forward;
 for(let i=0;i<traces.length;i+=ns){
  const a=traces.subarray(i,i+ns),add=new Float64Array(ns);
  for(let k=1;k<nf;k++){
   let x=0,y=0;const o=k*ns;
   for(let j=0;j<ns;j++){const v=a[j];x+=v*(c[o+j]-C[o+j]);y+=v*(s[o+j]-S[o+j]);}
   for(let j=0;j<ns;j++)add[j]+=x*C[o+j]+y*S[o+j];
  }
  for(let j=0;j<ns;j++)a[j]+=add[j]/ns;
 }
}

// Vectorized WebAssembly loops where available. Returns null to use JavaScript.
function waveCompiled(floats){
 try{
  const start=65536,memory=new WebAssembly.Memory({initial:Math.ceil((start+floats*4)/65536)+2});
  const bytes=Uint8Array.from(atob(waveKernel),c=>c.charCodeAt(0));
  const kernels=new WebAssembly.Instance(new WebAssembly.Module(bytes),{env:{memory}}).exports;
  let next=start;
  return {velocity:kernels.velocity,fading:kernels.fading,pressure:kernels.pressure,anisoVelocity:kernels.anisoVelocity,anisoPressure:kernels.anisoPressure,anisoFade:kernels.anisoFade,absorb:kernels.absorb,elasticDiff:kernels.elasticDiff,sideWave:kernels.sideWave,sideShear:kernels.sideShear,sideStress:kernels.sideStress,elasticRecall:kernels.elasticRecall,ripple:kernels.ripple,lessen:kernels.lessen,elasticVelocity:kernels.elasticVelocity,elasticStress:kernels.elasticStress,elasticAbsorb:kernels.elasticAbsorb,...Object.fromEntries(['Strain','Hooke','Times','Between','Memory'].map(k=>['elastic'+k,kernels['elastic'+k]])),array(n){const a=new Float32Array(memory.buffer,next,n);next+=Math.ceil(n/4)*16;return a;}};
 }catch{return null;}
}

// Weights that place a point between nodes along x: a Kaiser-windowed sinc over eight nodes (Hicks, 2002).
function waveTaps(x){
 const i=Math.round(x),d=x-i;if(Math.abs(d)<1e-6)return [[i,1]];
 const bessel=v=>{let s=1,t=1;for(let k=1;k<30;k++){t*=(v/2/k)**2;s+=t;}return s;},low=Math.floor(x)-3,out=[];let sum=0;
 for(let k=low;k<low+8;k++){const u=k-x,w=Math.sin(Math.PI*u)/(Math.PI*u)*bessel(6.31*Math.sqrt(Math.max(0,1-u*u/16)));out.push([k,w]);sum+=w;}
 return out.map(([k,w])=>[k,w/sum]);
}
// Receivers in nodes: {x, z} with fractional x, and optional depth zv for particle velocity. The default is every node at one depth.
function waveReceivers(receivers,receiverZ,nx,nz,low){
 const list=receivers||Array.from({length:nx},(_,x)=>({x,z:receiverZ}));
 if(!list.length)throw Error('Add at least one receiver.');
 for(const r of list)if(![r.z,r.zv??r.z].every(z=>Number.isInteger(z)&&z>=low&&z<nz))throw Error('Receiver depth is outside the model.');else if(!(r.x>=0&&r.x<=nx-1))throw Error('Receiver is outside the model.');
 return list.map(r=>({z:r.z,zv:r.zv??r.z,taps:waveTaps(r.x)}));
}

// p: plan. vp, rho: x-major model samples. shot {x,z} in nodes, or reflect: reflectivity per node.
function waveSolve(p,vp,rho,{shot=null,reflect=null,receiverZ,receivers=null,frames=0,compiled=true,signature=null,order=8,inject=null,prepare=false,made=null},progress=()=>{}){
 // signature: source samples at half steps, in place of a Ricker wavelet. inject: traces per node
 // and sample, radiated backwards in time from row receiverZ. The final pressure is then returned.
 // prepare: return what the GPU engine needs before the first step. made: the same from an earlier shot in this medium.
 const {nx,nz,h,dt,every,ns,nt,lead,freq,free,fade=0}=p,n=p.pmlCells||20,H=4;if(![2,4,8].includes(order))throw Error('Spatial order must be 2, 4 or 8.');if(order!==8||prepare)compiled=false;
 if(vp.length!==nx*nz||rho.length!==nx*nz||reflect&&reflect.length!==nx*nz)throw Error('Model does not match the grid.');
 const low=free?1:0;
 const spread=waveReceivers(receivers,receiverZ,nx,nz,low);
 if(!inject&&!!shot===!!reflect||shot&&!(Number.isInteger(shot.z)&&shot.x>=0&&shot.x<=nx-1&&shot.z>=low&&shot.z<nz))throw Error('Source is outside the model.');
 const top=free?0:n,X=nx+2*n,Z=nz+top+n,S=Z+2*H,N=(X+2*H)*S,at=(i,j)=>(i+H)*S+j+H;
 if(made)return made.aim(shot,spread,fade);
 const kernel=compiled?waveCompiled(9*N+4*(X+Z)+64):null,array=n=>kernel?kernel.array(n):new Float32Array(n);
 const K=array(N),bx=array(N),bz=array(N),r=new Float32Array(N).fill(1);
 // fade: the pressure decays at the rate fade·v², in s/m². wave-point.js adds such runs up to a point source.
 const soft=fade?new Float32Array(N):null,E=fade&&!prepare?array(N):null;
 let vmax=0;
 for(let i=0;i<X;i++)for(let j=0;j<Z;j++){
  const q=Math.max(0,Math.min(nx-1,i-n))*nz+Math.max(0,Math.min(nz-1,j-top)),v=vp[q],d=rho[q],k=at(i,j);
  if(!(v>0&&d>0&&Number.isFinite(v*d)))throw Error('Invalid velocity or density.');
  if(v>vmax)vmax=v;K[k]=d*v*v*dt/h;r[k]=d;if(soft)soft[k]=v*v*dt/2;
 }
 if(E)for(let k=0;k<N;k++){const s=fade*soft[k];E[k]=(1-s)/(1+s);K[k]/=1+s;}
 if(vmax*dt/h*Math.SQRT2*{2:1,4:7/6,8:1.2863}[order]>=1)throw Error('Unstable time step.');
 for(let i=0;i<X;i++)for(let j=0;j<Z;j++){
  const k=at(i,j);
  bx[k]=2*dt/h/(r[k]+(i<X-1?r[k+S]:r[k]));bz[k]=2*dt/h/(r[k]+(j<Z-1?r[k+1]:r[k]));
 }
 // Damping at integer and half nodes. a multiplies the old value, b the update.
 const d0=3*vmax*Math.log(1e6)/(2*n*h);
 const taper=(count,first,last)=>{
  const a=[array(count),array(count)],b=[array(count),array(count)];
  for(let e=0;e<2;e++)for(let i=0;i<count;i++){
   const x=i+e/2,u=Math.max(first?(n-x)/n:0,last?(x-(count-1-n))/n:0,0),d=d0*u*u*dt;
   a[e][i]=Math.exp(-d);b[e][i]=Math.exp(-d/2);
  }
  return {a,b};
 };
 const tx=taper(X,true,true),tz=taper(Z,!free,true),[za0,za1]=tz.a,[zb0,zb1]=tz.b;
 const [P,px,pz,vx,vz]=prepare?[]:Array.from({length:5},()=>array(N));
 const [c1,c2,c3,c4]={2:[1,0,0,0],4:[9/8,-1/24,0,0],8:[1225/1024,-245/3072,49/5120,-5/7168]}[order],S2=2*S,S3=3*S,S4=4*S;
 const pointsOf=spread=>spread.map(r=>r.taps.map(([i,w])=>[at(i+n,r.z+top),w])),points=pointsOf(spread),traces=new Float32Array(spread.length*ns),movie=[];
 const step=Math.max(1,Math.ceil(Math.max(nx,nz)/360)),mx=Math.ceil(nx/step),mz=Math.ceil(nz/step),gap=frames?Math.max(1,Math.floor((ns-1)/frames)):0;
 const sourceOf=(shot,fade=0)=>{const source=[];
 // q integrates to a Ricker pressure. The scale gives p = 1/(2π)∫w(t − r cosh(u)/v)du in a uniform medium.
 if(shot)for(const [i,w] of waveTaps(shot.x)){const k=at(i+n,shot.z+top);source.push([k,w*K[k]*h/(r[k]*h*h)/(1+(fade?fade*soft[k]:0))]);}
 // Exploding reflectors: each row radiates R·w(t) both ways in a constant-impedance medium.
 else if(inject)for(let i=0;i<nx;i++){const k=at(i+n,receiverZ+top);source.push([k,K[k]*2/(r[k]*vp[i*nz+receiverZ]),i*ns]);}
 else for(let i=0;i<nx;i++)for(let j=low;j<nz;j++){const R=reflect[i*nz+j];if(R){const k=at(i+n,j+top);source.push([k,K[k]*2*R/(r[k]*vp[i*nz+j])]);}}
 return source;},source=sourceOf(shot);
 if(prepare){
  const pulse=t=>{if(signature)return signature[t]||0;const time=(t+.5-lead)*dt,y=(Math.PI*freq*time)**2;return y>=60||t>=nt?0:shot?time*Math.exp(-y):(1-2*y)*Math.exp(-y);};
  const base={X,Z,S,N,L:n,wide:2*n,n,top,free,nt,lead,step,mx,mz,gap,c:[c1,c2,c3,c4],pulse,series:inject,own:[...['P','px','pz','vx','vz'].map(k=>[k,N]),...(fade?[['fade',4]]:[])],shared:{K,...(fade?{soft}:{}),bx,bz,xa0:tx.a[0],xa1:tx.a[1],xb0:tx.b[0],xb1:tx.b[1],za0,za1,zb0,zb1}};
  base.aim=(shot,spread,fade)=>({...base,...(fade?{start:{fade:Float32Array.of(fade,0,0,0)}}:{}),points:[pointsOf(spread).map(q=>q.map(([k,w])=>['P',k,w]))],source:sourceOf(shot,fade)});
  return base.aim(shot,spread,fade);
 }
 for(let t=0;t<=nt;t++){
  // Pressure at time index t is current here; zero time is after the source delay.
  const s=t-lead;
  if(s>=0&&s%every===0){
   const j=s/every;
   points.forEach((q,i)=>{let v=0;for(const [k,w] of q)v+=w*P[k];traces[i*ns+j]=v;});
   if(gap&&j%gap===0&&movie.length<=frames){const f=new Float32Array(mx*mz);for(let i=0;i<mx;i++)for(let q=0;q<mz;q++)f[i*mz+q]=P[at(i*step+n,q*step+top)];movie.push({time:j*p.sample,data:f});}
  }
  if(t===nt)break;
  // Skip nodes the fastest wave cannot have reached yet.
  const reach=shot?Math.ceil(vmax*t*dt/h)+12:X+Z,i0=shot?Math.max(0,Math.floor(shot.x)+n-reach):0,i1=shot?Math.min(X,Math.ceil(shot.x)+n+reach+1):X,j0=shot?Math.max(0,shot.z+top-reach):0,j1=shot?Math.min(Z,shot.z+top+reach+1):Z;
  if(free)for(let i=0;i<X;i++){const k=at(i,0);P[k]=px[k]=pz[k]=0;for(let e=1;e<=H;e++)P[k-e]=-P[k+e];}
  if(kernel)kernel.velocity(S,i0,i1,j0,j1,...[P,vx,vz,bx,bz,tx.a[1],tx.b[1],za1,zb1].map(a=>a.byteOffset));
  else for(let i=i0;i<i1;i++){
   const a=tx.a[1][i],b=tx.b[1][i],base=at(i,0);
   for(let j=j0;j<j1;j++){
    const k=base+j,q=P[k],u=P[k+1];
    vx[k]=a*vx[k]-b*bx[k]*(c1*(P[k+S]-q)+c2*(P[k+S2]-P[k-S])+c3*(P[k+S3]-P[k-S2])+c4*(P[k+S4]-P[k-S3]));
    vz[k]=za1[j]*vz[k]-zb1[j]*bz[k]*(c1*(u-q)+c2*(P[k+2]-P[k-1])+c3*(P[k+3]-P[k-2])+c4*(P[k+4]-P[k-3]));
   }
  }
  if(free)for(let i=0;i<X;i++){const k=at(i,0);for(let e=1;e<=H;e++)vz[k-e]=vz[k+e-1];}
  if(kernel)kernel[E?'fading':'pressure'](S,i0,i1,j0,j1,...[P,px,pz,vx,vz,K,tx.a[0],tx.b[0],za0,zb0,...(E?[E]:[])].map(a=>a.byteOffset));
  else for(let i=i0;i<i1;i++){
   const a=tx.a[0][i],b=tx.b[0][i],base=at(i,0);
   for(let j=j0;j<j1;j++){
    const k=base+j,g=K[k],e=E?E[k]:1;
    const m=a*e*px[k]-b*g*(c1*(vx[k]-vx[k-S])+c2*(vx[k+S]-vx[k-S2])+c3*(vx[k+S2]-vx[k-S3])+c4*(vx[k+S3]-vx[k-S4]));
    const o=za0[j]*e*pz[k]-zb0[j]*g*(c1*(vz[k]-vz[k-1])+c2*(vz[k+1]-vz[k-2])+c3*(vz[k+2]-vz[k-3])+c4*(vz[k+3]-vz[k-4]));
    px[k]=m;pz[k]=o;P[k]=m+o;
   }
  }
  const time=(t+.5-lead)*dt,y=(Math.PI*freq*time)**2;
  if(signature){const w=signature[t];if(w)for(const [k,g] of source){const u=g*w/2;px[k]+=u;pz[k]+=u;P[k]+=2*u;}}
  else if(inject){
   // Cubic interpolation of the reversed traces.
   const s=ns-1-(t+.5)/every,j=Math.floor(s),u=s-j;if(j>=1&&j+2<ns)for(const [k,g,o] of source){const a=inject[o+j-1],b=inject[o+j],c=inject[o+j+1],d=inject[o+j+2],v=g/2*(b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a))));px[k]+=v;pz[k]+=v;P[k]+=2*v;}
  }
  else if(y<60){const w=shot?time*Math.exp(-y):(1-2*y)*Math.exp(-y);for(const [k,g] of source){const u=g*w/2;px[k]+=u;pz[k]+=u;P[k]+=2*u;}}
  if(t%50===0)progress(t/nt);
 }
 if(inject){
  const image=new Float32Array(nx*nz);for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const v=P[at(i+n,j+top)];if(!Number.isFinite(v))throw Error('Wavefield became non-finite.');image[i*nz+j]=v;}
  return {traces,movie,mx,mz,step,compiled:!!kernel,image};
 }
 waveTimeCorrection(traces,ns,p.sample,dt,freq*4);
 for(let i=0;i<traces.length;i++)if(!Number.isFinite(traces[i]))throw Error('Wavefield became non-finite.');
 return {traces,movie,mx,mz,step,compiled:!!kernel};
}

// Weights of a flat half-band filter. It leaves the signal band and removes the grid-scale
// pattern that centred differences cannot propagate.
const waveSpread=[[0,.5],...[1225,-245,49,-5].flatMap((c,m)=>[[2*m+1,c/4096],[-2*m-1,c/4096]])];

// Pseudo-acoustic VTI and TTI propagation. eps, delta: Thomsen parameters with eps >= delta.
// dip: bedding dip in radians, positive when beds deepen with x. The symmetry axis is normal to
// the beds and vp is the velocity along it. The spatial operators are discretely adjoint and the
// stiffness is positive, so the energy cannot grow for any dip field.
// p.fade and signature: one of the runs that add up to a point source, see wave-point.js. The line lies in the plane across the axis.
function waveSolveAniso(p,vp,rho,{eps,delta,dip=null,signature=null,shot=null,reflect=null,receiverZ,receivers=null,frames=0,compiled=true,prepare=false},progress=()=>{}){
 const {nx,nz,h,dt,every,ns,nt,lead,freq,free,fade=0}=p,n=waveLimits.anisoPml,H=4,low=free?1:0;
 if(!p.aniso)throw Error('Plan the run for anisotropy.');
 for(const a of [vp,rho,eps,delta,dip||vp,reflect||vp])if(a.length!==nx*nz)throw Error('Model does not match the grid.');
 const spread=waveReceivers(receivers,receiverZ,nx,nz,low);
 if(!!shot===!!reflect||shot&&!(Number.isInteger(shot.z)&&shot.x>=0&&shot.x<=nx-1&&shot.z>=low&&shot.z<nz))throw Error('Source is outside the model.');
 const top=free?0:n,X=nx+2*n,Z=nz+top+n,S=Z+2*H,N=(X+2*H)*S,at=(i,j)=>(i+H)*S+j+H;
 const kernel=compiled&&!prepare?waveCompiled((fade?14:11)*N+4*(X+Z)+4*20*(X+Z)+256):null,array=c=>kernel?kernel.array(c):new Float32Array(c);
 const K=array(N),B=array(N),E=array(N),G=array(N),C=array(N),Q=array(N),O=array(N).fill(1),[Un,Fa,Fb]=fade&&!prepare?[0,0,0].map(()=>array(N)):[O],soft=fade&&prepare?new Float32Array(N):null,tilt=!!dip?.some(v=>v);
 let vmax=0;
 for(let i=0;i<X;i++)for(let j=0;j<Z;j++){
  const mi=Math.max(0,Math.min(nx-1,i-n)),mj=Math.max(0,Math.min(nz-1,j-top)),q=mi*nz+mj,v=vp[q],d=rho[q],k=at(i,j);
  // Turn the axis upright outside the model. Absorbing layers can be unstable in tilted media.
  const out=Math.max(0,1-Math.max(n-i,i-(X-1-n),free?0:n-j,j-(Z-1-n),0)/(n-20)),rise=out*out*(3-2*out),b=delta[q];let e=eps[q];
  if(!(v>0&&d>0&&Number.isFinite(v*d)))throw Error('Invalid velocity or density.');
  if(!(b>-.5&&e>=b-1e-6&&e<2))throw Error('Anisotropic waves need −0.5 < delta ≤ epsilon < 2.');
  // Elliptical anisotropy next to the source avoids a spurious slow shear event.
  if(shot){const u=Math.min(1,Math.hypot(mi-shot.x,mj-shot.z)/15);e=b+(e-b)*u*u*(3-2*u);}
  K[k]=d*v*v*dt/h;B[k]=dt/(h*d);E[k]=1+2*Math.max(e,b);G[k]=Math.sqrt(1+2*b);
  const angle=dip&&!(free&&!mj)?dip[q]*rise:0;C[k]=Math.cos(angle);Q[k]=Math.sin(angle);
  vmax=Math.max(vmax,v*Math.sqrt(Math.max(1,E[k])));
  // Half of the new and the old horizontal stress drive the strain across the line.
  if(soft)soft[k]=v*v*dt/2;else if(fade){const s=fade*v*v*dt/2,q=1/(1+s*E[k]);K[k]*=q;Un[k]=1+s*(E[k]-G[k]*G[k]);Fa[k]=(1-s*E[k])*q;Fb[k]=2*s*G[k]*q;}
 }
 if(vmax*dt/h*Math.SQRT2*.8653>=1)throw Error('Unstable time step.');
 // Convolutional layers on the outer 20 nodes, where the symmetry axis is vertical.
 const L=20,d0=3*vmax*Math.log(1e6)/(2*L*h);
 const taper=(count,first,last)=>{const a=array(count),b=array(count);for(let i=0;i<count;i++){const u=Math.max(first?(L-i)/L:0,last?(i-(count-1-L))/L:0,0),d=d0*u*u,f=Math.PI*freq*(1-u);b[i]=u?Math.exp(-(d+f)*dt):0;a[i]=u?d/(d+f)*(b[i]-1):0;}return [a,b];};
 const tx=taper(X,true,true),tz=taper(Z,!free,true),P=array(N),R=array(N),U=array(N),W=array(N);
 const strips=[[0,L,0,Z,S],[X-L,X,0,Z,S],[0,X,Z-L,Z,1],...(free?[]:[[0,X,0,L,1]])].map(r=>[r,array((r[1]-r[0])*(r[3]-r[2])),array((r[1]-r[0])*(r[3]-r[2]))]);
 const absorb=(pressure,l0,l1,m0,m1)=>{for(const [[i0,i1,j0,j1,D],y0,y1] of strips){
  if(l1<=i0||l0>=i1||m1<=j0||m0>=j1)continue;
  const [f,t,v,m,g,l]=pressure?D===1?[W,P,R,K,G,Un]:[U,P,R,K,E,G]:D===1?[R,W,W,B,O,O]:[P,U,U,B,O,O],y=pressure?y0:y1,[a,b]=D===1?tz:tx;
  if(kernel)kernel.absorb(S,i0,i1,j0,j1,D,...[f,t,v,m,g,l,y,a,b].map(q=>q.byteOffset));
  else for(let i=i0,q=0;i<i1;i++)for(let j=j0;j<j1;j++,q++){const k=at(i,j),e=D===1?j:i;y[q]=b[e]*y[q]+a[e]*(D===1?dz(f,k):dx(f,k));t[k]-=m[k]*g[k]*y[q];if(v!==t)v[k]-=m[k]*l[k]*y[q];}
 }};
 const c1=.8,c2=-.2,c3=4/105,c4=-1/280;
 const dx=(f,k)=>c1*(f[k+S]-f[k-S])+c2*(f[k+2*S]-f[k-2*S])+c3*(f[k+3*S]-f[k-3*S])+c4*(f[k+4*S]-f[k-4*S]);
 const dz=(f,k)=>c1*(f[k+1]-f[k-1])+c2*(f[k+2]-f[k-2])+c3*(f[k+3]-f[k-3])+c4*(f[k+4]-f[k-4]);
 const gx=(g,f,k)=>c1*(g[k+S]*f[k+S]-g[k-S]*f[k-S])+c2*(g[k+2*S]*f[k+2*S]-g[k-2*S]*f[k-2*S])+c3*(g[k+3*S]*f[k+3*S]-g[k-3*S]*f[k-3*S])+c4*(g[k+4*S]*f[k+4*S]-g[k-4*S]*f[k-4*S]);
 const gz=(g,f,k)=>c1*(g[k+1]*f[k+1]-g[k-1]*f[k-1])+c2*(g[k+2]*f[k+2]-g[k-2]*f[k-2])+c3*(g[k+3]*f[k+3]-g[k-3]*f[k-3])+c4*(g[k+4]*f[k+4]-g[k-4]*f[k-4]);
 // Mirror the medium above a free surface.
 if(free)for(let i=0;i<X;i++){const k=at(i,0);for(let e=1;e<=H;e++){C[k-e]=C[k+e];Q[k-e]=-Q[k+e];}}
 const points=spread.map(r=>r.taps.map(([i,w])=>[at(i+n,r.z+top),w])),traces=new Float32Array(spread.length*ns),movie=[];
 const step=Math.max(1,Math.ceil(Math.max(nx,nz)/360)),mx=Math.ceil(nx/step),mz=Math.ceil(nz/step),gap=frames?Math.max(1,Math.floor((ns-1)/frames)):0;
 // Same amplitude convention as waveSolve. Equal strain in both directions excites both stresses.
 const map=new Map(),put=(i,j,g)=>{for(const [a,x] of waveSpread)for(const [b,z] of waveSpread){let l=j+b,s=1;if(free&&l<0){l=-l;s=-1;}if(free&&!l||l<0||l>=Z||i+a<0||i+a>=X)continue;const k=at(i+a,l);map.set(k,(map.get(k)||0)+s*x*z*g);}};
 if(shot)for(const [i,w] of waveTaps(shot.x)){const k=at(i+n,shot.z+top);put(i+n,shot.z+top,w*K[k]*B[k]/dt);}
 else for(let i=0;i<nx;i++)for(let j=low;j<nz;j++){const r=reflect[i*nz+j];if(r)put(i+n,j+top,2*r*vp[i*nz+j]*dt/h);}
 // On the GPU the shader works out the fade, so its share of the source comes here.
 if(soft)for(const [k,g] of map)map.set(k,g/(1+fade*soft[k]*E[k]));
 const source=[...map].map(([k,g])=>[k,g,g*(E[k]+G[k])/(1+G[k])]);
 if(prepare){
  const pulse=t=>{if(signature)return t<nt?signature[t]:0;const time=(t+.5-lead)*dt,y=(Math.PI*freq*time)**2;return y>=60||t>=nt?0:shot?time*Math.exp(-y):(1-2*y)*Math.exp(-y);},side=2*L*Z,deep=2*L*X;
  return {X,Z,S,N,L,wide:2*L,n,top,free,nt,lead,step,mx,mz,gap,pulse,own:[...['P','R','U','W','E'].map(k=>[k,N]),['e0',side],['e1',deep],['e2',side],['e3',deep],...(fade?[['fade',4]]:[])],start:{E,...(fade?{fade:Float32Array.of(fade,0,0,0)}:{})},shared:{K,B,G,C,Q,xa0:tx[0],xb0:tx[1],za0:tz[0],zb0:tz[1],...(fade?{soft}:{})},points:[points.map(q=>q.map(([k,w])=>['R',k,w]))],source:source.flatMap(([k,g,e])=>[['R',k,g],['P',k,e]])};
 }
 for(let t=0;t<=nt;t++){
  const s=t-lead;
  if(s>=0&&s%every===0){
   const j=s/every;
   points.forEach((q,i)=>{let v=0;for(const [k,w] of q)v+=w*R[k];traces[i*ns+j]=v;});
   if(gap&&j%gap===0&&movie.length<=frames){const f=new Float32Array(mx*mz);for(let i=0;i<mx;i++)for(let q=0;q<mz;q++)f[i*mz+q]=R[at(i*step+n,q*step+top)];movie.push({time:j*p.sample,data:f});}
  }
  if(t===nt)break;
  const reach=shot?Math.ceil(vmax*t*dt/h)+20:X+Z,i0=shot?Math.max(0,Math.floor(shot.x)+n-reach):0,i1=shot?Math.min(X,Math.ceil(shot.x)+n+reach+1):X,j0=shot?Math.max(0,shot.z+top-reach):0,j1=shot?Math.min(Z,shot.z+top+reach+1):Z;
  if(free)for(let i=0;i<X;i++){const k=at(i,0);P[k]=R[k]=0;for(let e=1;e<=H;e++){P[k-e]=-P[k+e];R[k-e]=-R[k+e];}}
  if(kernel)kernel.anisoVelocity(S,i0,i1,j0,j1,tilt?1:0,...[P,R,U,W,B,C,Q].map(a=>a.byteOffset));
  else for(let i=i0;i<i1;i++)for(let j=j0;j<j1;j++){
   const k=at(i,j),c=C[k],q=Q[k];U[k]-=B[k]*(c*dx(P,k)+q*dz(P,k));W[k]-=B[k]*(c*dz(R,k)-q*dx(R,k));
  }
  absorb(false,i0,i1,j0,j1);
  if(free)for(let i=0;i<X;i++){const k=at(i,0);for(let e=1;e<=H;e++){U[k-e]=-U[k+e];W[k-e]=W[k+e];}}
  if(fade){if(kernel)kernel.anisoFade(S,i0,i1,j0,j1,...[P,R,Fa,Fb].map(a=>a.byteOffset));else for(let i=i0;i<i1;i++)for(let j=j0;j<j1;j++){const k=at(i,j);R[k]-=Fb[k]*P[k];P[k]*=Fa[k];}}
  if(kernel)kernel.anisoPressure(S,i0,i1,j0,j1,tilt?1:0,...[P,R,U,W,K,E,G,C,Q,Un].map(a=>a.byteOffset));
  else for(let i=i0;i<i1;i++)for(let j=j0;j<j1;j++){
   const k=at(i,j),x=gx(C,U,k)+gz(Q,U,k),y=gz(C,W,k)-gx(Q,W,k);
   P[k]-=K[k]*(E[k]*x+G[k]*y);R[k]-=K[k]*(G[k]*x+Un[k]*y);
  }
  absorb(true,i0,i1,j0,j1);
  const time=(t+.5-lead)*dt,y=(Math.PI*freq*time)**2;
  if(signature?signature[t]:y<60){const w=signature?signature[t]:shot?time*Math.exp(-y):(1-2*y)*Math.exp(-y);for(const [k,g,e] of source){R[k]+=g*w;P[k]+=e*w;}}
  if(t%50===0)progress(t/nt);
 }
 waveTimeCorrection(traces,ns,p.sample,dt,freq*4);
 for(let i=0;i<traces.length;i++)if(!Number.isFinite(traces[i]))throw Error('Wavefield became non-finite.');
 return {traces,movie,mx,mz,step,compiled:!!kernel};
}

// Exploding-reflector medium: half velocity, constant impedance, vertical reflectivity.
function waveReflectors(vp,rho,nx,nz,vertical=null){
 const v=new Float32Array(vp.length),d=new Float32Array(vp.length),reflect=new Float32Array(vp.length);
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
  const k=i*nz+j;v[k]=vp[k]/2;d[k]=2000/v[k];
  if(j){const a=vp[k-1]*rho[k-1]*(vertical?vertical[k-1]:1),b=vp[k]*rho[k]*(vertical?vertical[k]:1);reflect[k]=(b-a)/(b+a);}
 }
 return {vp:v,rho:d,reflect};
}

// SEG-Y Rev 1, big-endian IEEE. Each trace: {data, ffid, channel, offset, sx, sy, gx, gy, sourceDepth, receiverDepth, cdp, il}.
function waveSegy(traces,ns,sample,lines,first=0){
 const stride=240+4*ns,b=new ArrayBuffer(3600+traces.length*stride),v=new DataView(b),bytes=new Uint8Array(b),u=Math.round(sample*1000);
 for(let i=0;i<40;i++){const line=('C'+String(i+1).padStart(2,'0')+' '+(i===39?'END TEXTUAL HEADER':lines[i]||'')).padEnd(80).slice(0,80);for(let j=0;j<80;j++)bytes[i*80+j]=line.charCodeAt(j)&127;}
 v.setInt16(3212,Math.min(32767,traces.length));v.setUint16(3216,u);v.setUint16(3220,ns);v.setInt16(3224,5);v.setInt16(3254,1);v.setUint16(3500,256);v.setInt16(3502,1);
 const i32=(p,x)=>v.setInt32(p,Math.round(x));
 traces.forEach((t,i)=>{
  const o=3600+i*stride;
  i32(o,first+i+1);i32(o+4,first+i+1);i32(o+8,t.ffid);i32(o+12,t.channel);i32(o+20,t.cdp);v.setInt16(o+28,t.id||1);
  i32(o+36,t.offset);i32(o+40,-t.receiverDepth*100);i32(o+48,t.sourceDepth*100);v.setInt16(o+68,-100);v.setInt16(o+70,-100);
  i32(o+60,(t.sourceWater||0)*100);i32(o+64,(t.receiverWater||0)*100);
  [t.sx,t.sy,t.gx,t.gy].forEach((x,j)=>i32(o+72+4*j,x*100));v.setInt16(o+88,1);
  v.setUint16(o+114,ns);v.setUint16(o+116,u);i32(o+180,(t.sx+t.gx)*50);i32(o+184,(t.sy+t.gy)*50);i32(o+188,t.il);i32(o+192,t.xl??t.cdp);
  for(let j=0;j<ns;j++)v.setFloat32(o+240+4*j,t.data[j]);
 });
 return b;
}
function waveWorkerSource(){return 'const waveLimits='+JSON.stringify(waveLimits)+';const waveKernel='+JSON.stringify(waveKernel)+';'+waveCompiled+waveTimeCorrection+waveTaps+waveReceivers+waveSolve+'const waveSpread='+JSON.stringify(waveSpread)+';'+waveSolveAniso+elasticTilt+elasticAcross+elasticRelaxation+waveSolveElastic+'\nself.onmessage=({data:m})=>{try{const f=v=>self.postMessage({progress:v}),r=m.plan.elastic?waveSolveElastic(m.plan,m.model,m.options,f):(m.plan.aniso?waveSolveAniso:waveSolve)(m.plan,m.vp,m.rho,m.options,f);self.postMessage(r,[r.traces.buffer,...r.movie.map(f=>f.data.buffer)])}catch(e){self.postMessage({error:e.message})}};';}

// 2D variable-density acoustic modelling on the current earth model.
// First-order pressure/velocity system, eighth order in space on a staggered
// grid, second order in time, split-field perfectly matched layers.
// Everything here is self-contained so it can run in a worker.
const waveLimits={points:4.5,band:2.5,cells:6e6,work:6e10,pml:20};

// Choose spacing from the slowest velocity and time step from the fastest.
function wavePlan({width,depth,dx,vmin,vmax,freq,record,sample,side=0,free=true,shots=1}){
 if(![width,depth,dx,vmin,vmax,freq,record,sample].every(v=>Number.isFinite(v)&&v>0)||!(side>=0))throw Error('Check wave equation settings.');
 if(freq*waveLimits.band>=500/sample)throw Error('Output interval is too coarse for '+freq+' Hz. Use '+Math.floor(500/(freq*waveLimits.band)*.95*4)/4+' ms or less.');
 const target=vmin/(freq*waveLimits.band*waveLimits.points);
 // Keep survey bins on grid nodes.
 const h=target>=dx?dx*Math.floor(target/dx+1e-9):dx/Math.ceil(dx/target-1e-9);
 const stable=.9*h/(vmax*Math.SQRT2*1.2863),every=Math.ceil(sample/1000/stable),dt=sample/1000/every;
 const pad=Math.ceil(side/h),n=waveLimits.pml,nx=Math.floor(width/h+1e-9)+1+2*pad,nz=Math.ceil(depth/h)+1;
 const delay=1.5/freq,lead=Math.ceil(delay/dt),ns=Math.floor(record*1000/sample+1e-9)+1,nt=lead+(ns-1)*every;
 const cells=(nx+2*n)*(nz+(free?1:2)*n);
 if(cells>waveLimits.cells)throw Error('Grid of '+(cells/1e6).toFixed(1)+' million cells exceeds '+waveLimits.cells/1e6+' million. Reduce frequency, depth or side padding.');
 if(cells*nt*shots>waveLimits.work)throw Error('This run is too large ('+(cells*nt*shots/1e9).toFixed(0)+' billion cell updates, limit '+waveLimits.work/1e9+'). Reduce frequency, record length or shots.');
 return {h,dt,every,nx,nz,pad,ns,nt,lead,freq,sample,free,cells,points:vmin/(freq*waveLimits.band*h)};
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
  const {velocity,pressure}=new WebAssembly.Instance(new WebAssembly.Module(bytes),{env:{memory}}).exports;
  let next=start;
  return {velocity,pressure,array(n){const a=new Float32Array(memory.buffer,next,n);next+=Math.ceil(n/4)*16;return a;}};
 }catch{return null;}
}

// p: plan. vp, rho: x-major model samples. shot {x,z} in nodes, or reflect: reflectivity per node.
function waveSolve(p,vp,rho,{shot=null,reflect=null,receiverZ,frames=0,compiled=true},progress=()=>{}){
 const {nx,nz,h,dt,every,ns,nt,lead,freq,free}=p,n=20,H=4;
 if(vp.length!==nx*nz||rho.length!==nx*nz||reflect&&reflect.length!==nx*nz)throw Error('Model does not match the grid.');
 const low=free?1:0;
 if(!Number.isInteger(receiverZ)||receiverZ<low||receiverZ>=nz)throw Error('Receiver depth is outside the model.');
 if(!!shot===!!reflect||shot&&!(Number.isInteger(shot.x)&&Number.isInteger(shot.z)&&shot.x>=0&&shot.x<nx&&shot.z>=low&&shot.z<nz))throw Error('Source is outside the model.');
 const top=free?0:n,X=nx+2*n,Z=nz+top+n,S=Z+2*H,N=(X+2*H)*S,at=(i,j)=>(i+H)*S+j+H;
 const kernel=compiled?waveCompiled(8*N+4*(X+Z)+64):null,array=n=>kernel?kernel.array(n):new Float32Array(n);
 const K=array(N),bx=array(N),bz=array(N),r=new Float32Array(N).fill(1);
 let vmax=0;
 for(let i=0;i<X;i++)for(let j=0;j<Z;j++){
  const q=Math.max(0,Math.min(nx-1,i-n))*nz+Math.max(0,Math.min(nz-1,j-top)),v=vp[q],d=rho[q],k=at(i,j);
  if(!(v>0&&d>0&&Number.isFinite(v*d)))throw Error('Invalid velocity or density.');
  if(v>vmax)vmax=v;K[k]=d*v*v*dt/h;r[k]=d;
 }
 if(vmax*dt/h*Math.SQRT2*1.2863>=1)throw Error('Unstable time step.');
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
 const P=array(N),px=array(N),pz=array(N),vx=array(N),vz=array(N);
 const c1=1225/1024,c2=-245/3072,c3=49/5120,c4=-5/7168,S2=2*S,S3=3*S,S4=4*S;
 const traces=new Float32Array(nx*ns),movie=[];
 const step=Math.max(1,Math.ceil(Math.max(nx,nz)/360)),mx=Math.ceil(nx/step),mz=Math.ceil(nz/step),gap=frames?Math.max(1,Math.floor((ns-1)/frames)):0;
 const source=[];
 // q integrates to a Ricker pressure. The scale gives p = 1/(2π)∫w(t − r cosh(u)/v)du in a uniform medium.
 if(shot){const k=at(shot.x+n,shot.z+top);source.push([k,K[k]*h/(r[k]*h*h)]);}
 // Exploding reflectors: each row radiates R·w(t) both ways in a constant-impedance medium.
 else for(let i=0;i<nx;i++)for(let j=low;j<nz;j++){const R=reflect[i*nz+j];if(R){const k=at(i+n,j+top);source.push([k,K[k]*2*R/(r[k]*vp[i*nz+j])]);}}
 for(let t=0;t<=nt;t++){
  // Pressure at time index t is current here; zero time is after the source delay.
  const s=t-lead;
  if(s>=0&&s%every===0){
   const j=s/every;
   for(let i=0;i<nx;i++)traces[i*ns+j]=P[at(i+n,receiverZ+top)];
   if(gap&&j%gap===0&&movie.length<=frames){const f=new Float32Array(mx*mz);for(let i=0;i<mx;i++)for(let q=0;q<mz;q++)f[i*mz+q]=P[at(i*step+n,q*step+top)];movie.push({time:j*p.sample,data:f});}
  }
  if(t===nt)break;
  // Skip nodes the fastest wave cannot have reached yet.
  const reach=shot?Math.ceil(vmax*t*dt/h)+12:X+Z,i0=shot?Math.max(0,shot.x+n-reach):0,i1=shot?Math.min(X,shot.x+n+reach+1):X,j0=shot?Math.max(0,shot.z+top-reach):0,j1=shot?Math.min(Z,shot.z+top+reach+1):Z;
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
  if(kernel)kernel.pressure(S,i0,i1,j0,j1,...[P,px,pz,vx,vz,K,tx.a[0],tx.b[0],za0,zb0].map(a=>a.byteOffset));
  else for(let i=i0;i<i1;i++){
   const a=tx.a[0][i],b=tx.b[0][i],base=at(i,0);
   for(let j=j0;j<j1;j++){
    const k=base+j,g=K[k];
    const m=a*px[k]-b*g*(c1*(vx[k]-vx[k-S])+c2*(vx[k+S]-vx[k-S2])+c3*(vx[k+S2]-vx[k-S3])+c4*(vx[k+S3]-vx[k-S4]));
    const o=za0[j]*pz[k]-zb0[j]*g*(c1*(vz[k]-vz[k-1])+c2*(vz[k+1]-vz[k-2])+c3*(vz[k+2]-vz[k-3])+c4*(vz[k+3]-vz[k-4]));
    px[k]=m;pz[k]=o;P[k]=m+o;
   }
  }
  const time=(t+.5-lead)*dt,y=(Math.PI*freq*time)**2;
  if(y<60){const w=shot?time*Math.exp(-y):(1-2*y)*Math.exp(-y);for(const [k,g] of source){const u=g*w/2;px[k]+=u;pz[k]+=u;P[k]+=2*u;}}
  if(t%50===0)progress(t/nt);
 }
 waveTimeCorrection(traces,ns,p.sample,dt,freq*4);
 for(let i=0;i<traces.length;i++)if(!Number.isFinite(traces[i]))throw Error('Wavefield became non-finite.');
 return {traces,movie,mx,mz,step,compiled:!!kernel};
}

// Exploding-reflector medium: half velocity, constant impedance, vertical reflectivity.
function waveReflectors(vp,rho,nx,nz){
 const v=new Float32Array(vp.length),d=new Float32Array(vp.length),reflect=new Float32Array(vp.length);
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
  const k=i*nz+j;v[k]=vp[k]/2;d[k]=2000/v[k];
  if(j){const a=vp[k-1]*rho[k-1],b=vp[k]*rho[k];reflect[k]=(b-a)/(b+a);}
 }
 return {vp:v,rho:d,reflect};
}

// SEG-Y Rev 1, big-endian IEEE. Each trace: {data, ffid, channel, offset, sx, sy, gx, gy, sourceDepth, receiverDepth, cdp, il}.
function waveSegy(traces,ns,sample,lines){
 const stride=240+4*ns,b=new ArrayBuffer(3600+traces.length*stride),v=new DataView(b),bytes=new Uint8Array(b),u=Math.round(sample*1000);
 for(let i=0;i<40;i++){const line=('C'+String(i+1).padStart(2,'0')+' '+(i===39?'END TEXTUAL HEADER':lines[i]||'')).padEnd(80).slice(0,80);for(let j=0;j<80;j++)bytes[i*80+j]=line.charCodeAt(j)&127;}
 v.setInt16(3212,Math.min(32767,traces.length));v.setUint16(3216,u);v.setUint16(3220,ns);v.setInt16(3224,5);v.setInt16(3254,1);v.setUint16(3500,256);v.setInt16(3502,1);
 const i32=(p,x)=>v.setInt32(p,Math.round(x));
 traces.forEach((t,i)=>{
  const o=3600+i*stride;
  i32(o,i+1);i32(o+4,i+1);i32(o+8,t.ffid);i32(o+12,t.channel);i32(o+20,t.cdp);v.setInt16(o+28,1);
  i32(o+36,t.offset);i32(o+40,-t.receiverDepth*100);i32(o+48,t.sourceDepth*100);v.setInt16(o+68,-100);v.setInt16(o+70,-100);
  [t.sx,t.sy,t.gx,t.gy].forEach((x,j)=>i32(o+72+4*j,x*100));v.setInt16(o+88,1);
  v.setUint16(o+114,ns);v.setUint16(o+116,u);i32(o+180,(t.sx+t.gx)*50);i32(o+184,(t.sy+t.gy)*50);i32(o+188,t.il);i32(o+192,t.cdp);
  for(let j=0;j<ns;j++)v.setFloat32(o+240+4*j,t.data[j]);
 });
 return b;
}
function waveWorkerSource(){return 'const waveLimits='+JSON.stringify(waveLimits)+';const waveKernel='+JSON.stringify(waveKernel)+';'+waveCompiled+waveTimeCorrection+waveSolve+'\nself.onmessage=({data:m})=>{try{const r=waveSolve(m.plan,m.vp,m.rho,m.options,f=>self.postMessage({progress:f}));self.postMessage(r,[r.traces.buffer,...r.movie.map(f=>f.data.buffer)])}catch(e){self.postMessage({error:e.message})}};';}

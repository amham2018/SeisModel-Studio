// 3D variable-density acoustic modelling. First-order pressure and velocity on a staggered grid, eighth order in
// space and second order in time, convolutional absorbing edges. The model is cut into slabs along x. Every slab
// runs in its own worker and trades four planes with its neighbours twice per step.
const volumeLimits={halo:4,edge:10,cells:4e7,work:6e11,band:2.5,points:{Fast:3.3,Balanced:4.2,Accurate:5.2}};

// Lengths in metres, velocities in m/s, sample in ms, record in s. Survey bins stay on grid nodes in x and y.
function volumePlan({width,length,depth,dx,dy,vmin,vmax,freq,record,sample,accuracy='Balanced',free=true,threads=1}){
 if(![width,length,depth,dx,dy,vmin,vmax,freq,record,sample].every(v=>Number.isFinite(v)&&v>0))throw Error('Check the 3D wave equation settings.');
 const L=volumeLimits;if(freq*L.band>=500/sample)throw Error('The output interval is too long for '+freq+' Hz.');
 const h=vmin/(freq*L.band*L.points[accuracy]),fit=d=>h>=d?d*Math.floor(h/d+1e-9):d/Math.ceil(d/h-1e-9),hx=fit(dx),hy=fit(dy);
 const nx=Math.floor(width/hx+1e-9)+1,ny=Math.floor(length/hy+1e-9)+1,nz=Math.ceil(depth/h-1e-9)+1,hz=depth/(nz-1);
 if(nx<8||ny<8||nz<8)throw Error('The 3D grid is too small. Raise the frequency or enlarge the area.');
 const stable=.9/(vmax*1.2863*Math.hypot(1/hx,1/hy,1/hz)),every=Math.ceil(sample/1000/stable),dt=sample/1000/every,lead=Math.ceil(1.5/freq/dt),ns=Math.floor(record*1000/sample+1e-9)+1,nt=lead+(ns-1)*every;
 const e=L.edge,X=nx+2*e,Y=ny+2*e,Z=nz+(free?1:2)*e,cells=X*Y*Z,work=cells*nt;
 if(cells>L.cells)throw Error('The grid has '+Math.round(cells/1e6)+' million cells, and the limit is '+L.cells/1e6+' million. Lower the frequency, the area or the depth.');
 if(work>L.work)throw Error('This run is too large ('+Math.round(work/1e9)+' billion cell updates, limit '+L.work/1e9+'). Lower the frequency, the area or the record length.');
 const slabs=Math.max(1,Math.min(threads,Math.floor(X/16))),plane=(Y+8)*(Z+8);
 return {hx,hy,hz,nx,ny,nz,X,Y,Z,dt,every,lead,ns,nt,freq,sample,free,cells,work,slabs,cuts:Array.from({length:slabs+1},(_,i)=>Math.round(i*X/slabs)),bytes:4*((X+8*slabs)*plane*6+8*e*(Y*Z+X*Z+X*Y)+nx*ny*nz*4),points:vmin/(freq*L.band*Math.max(hx,hy,hz))};
}

function volumeCompiled(floats){
 const start=65536,pages=Math.ceil((start+floats*4)/65536)+2;if(pages>65535)throw Error('A 3D grid of this size needs more CPU threads or a lower frequency.');
 let memory;try{memory=new WebAssembly.Memory({initial:pages})}catch{throw Error('The browser could not reserve '+Math.round(pages/16)+' MB for the 3D grid.')}
 let kernels;try{kernels=new WebAssembly.Instance(new WebAssembly.Module(Uint8Array.from(atob(volumeKernel),c=>c.charCodeAt(0))),{env:{memory}}).exports}catch{throw Error('3D waves need a browser with WebAssembly vector support.')}
 let next=start;return {...kernels,array(n){const a=new Float32Array(memory.buffer,next,n);next+=Math.ceil(n/4)*16;return a}};
}

/* One slab. vp (m/s) and rho (g/cc) hold planes first..first+count-1 of the model, z fastest, and reach one plane past the slab.
   shot {x,y,z} in nodes, or zero: exploding reflectors with half velocity and constant impedance.
   receivers: [ix, iy] nodes with one depth node. slices: planes to film. left, right: ports to the neighbours.
   Pressure from a shot is w(t − r/v)/(4πr) in a uniform medium, with a Ricker wavelet w that peaks at time zero. */
async function volumeSlab(p,part,{vp,rho,first},{shot=null,receivers,receiverZ,frames=0,slices=null},{left=null,right=null}={},send=()=>{}){
 const {nx,ny,nz,X,Y,Z,dt,every,lead,ns,nt,freq,free,hx,hy,hz}=p,H=volumeLimits.halo,E=volumeLimits.edge,g0=p.cuts[part],g1=p.cuts[part+1],m=g1-g0,top=free?0:E,low=free?1:0,row=Z+2*H,S=(Y+2*H)*row,N=(m+2*H)*S,clamp=(v,n)=>v<0?0:v>=n?n-1:v;
 const at=(i,j,k)=>(i-g0+H)*S+(j+H)*row+k+H,zero=!shot;
 // Absorbing boxes: axis, global ranges and stride.
 const boxes=[[0,E,0,Y,0,Z,S],[X-E-1,X,0,Y,0,Z,S],[0,X,0,E,0,Z,row],[0,X,Y-E-1,Y,0,Z,row],[0,X,0,Y,Z-E-1,Z,1],...(free?[]:[[0,X,0,Y,0,E,1]])].map(([a,b,...q])=>[Math.max(a,g0),Math.min(b,g1),...q]).filter(b=>b[1]>b[0]),size=b=>(b[1]-b[0])*(b[3]-b[2])*(b[5]-b[4]);
 const w=volumeCompiled(6*N+2*boxes.reduce((a,b)=>a+size(b)+4,0)+4*(m+Y+Z+6*H)+256),P=w.array(N),vx=w.array(N),vy=w.array(N),vz=w.array(N),r=w.array(N),K=w.array(N),source=[];
 let vmax=0;
 for(let i=g0-H;i<g1+H;i++){const mi=clamp(clamp(i-E,nx)-first,vp.length/(ny*nz));for(let j=-H;j<Y+H;j++){const q=(mi*ny+clamp(j-E,ny))*nz;let o=at(i,j,-H);for(let k=-H;k<Z+H;k++,o++){const c=q+clamp(k-top,nz),v=zero?vp[c]/2:vp[c],d=zero?2000/v:rho[c]*1000;if(!(v>0&&d>0&&v*d<1e9))throw Error('Invalid velocity or density.');if(v>vmax)vmax=v;r[o]=d;K[o]=d*v*v*dt;}}}
 vmax=p.vmax||vmax;
 // Reflectors continue through the absorbing sides, so that they do not end at the edge of the area.
 if(zero)for(let i=g0;i<g1;i++)for(let j=-E;j<ny+E;j++){const q=((clamp(i-E,nx)-first)*ny+clamp(j,ny))*nz;for(let k=Math.max(1,low);k<nz;k++){const a=vp[q+k-1]*rho[q+k-1],b=vp[q+k]*rho[q+k];// The reflector lies between two nodes. Midpoint weights keep its amplitude and time.
   if(Math.abs(b-a)>1e-6*(a+b)){const g=(b-a)/(b+a)*dt/hz;for(let e=-2;e<2;e++){const n=k+e;if(n>=low&&n<nz)source.push(at(i,j+E,n+top),g*vp[q+n]*(e===-2||e===1?-1/16:9/16));}}}}
 else{const i=shot.x+E;if(i>=g0&&i<g1){const q=((shot.x-first)*ny+shot.y)*nz+shot.z;source.push(at(i,shot.y+E,shot.z+top),vp[q]**2*dt/(hx*hy*hz));}}
 // Absorbing coefficients at nodes (0) and half nodes (1), for the arrays with halo.
 const taper=(count,h,start,shift,n)=>[0,.5].map(half=>{const a=w.array(n),b=w.array(n),d0=3*vmax*Math.log(1e5)/(2*E*h);for(let q=0;q<n;q++){const x=q-H+shift+half,u=Math.min(1,Math.max(start?(E-x)/E:0,(x-(count-1-E))/E,0)),d=d0*u*u,f=Math.PI*freq*(1-u);b[q]=u?Math.exp(-(d+f)*dt):0;a[q]=u?d/(d+f)*(b[q]-1):0;}return [a,b]});
 const tx=taper(X,hx,true,g0,m+2*H),ty=taper(Y,hy,true,0,Y+2*H),tz=taper(Z,hz,!free,0,Z+2*H),strips=boxes.map(b=>({b,D:b[6],t:b[6]===S?tx:b[6]===row?ty:tz,h:b[6]===S?hx:b[6]===row?hy:hz,v:b[6]===S?vx:b[6]===row?vy:vz,p:w.array(size(b)),q:w.array(size(b))}));
 // Four planes to and from each neighbour. A received buffer carries the next message back.
 const link=port=>{if(!port)return null;const queue=[],waiting=[];port.onmessage=({data})=>{const f=waiting.shift();f?f(data):queue.push(data)};let spare=null;return {send(a,g){const q=spare||new Float32Array(4*S);spare=null;q.set(a.subarray((g-g0+H)*S,(g-g0+H+4)*S));port.postMessage(q,[q.buffer])},async take(a,g){const q=queue.length?queue.shift():await new Promise(f=>waiting.push(f));a.set(q,(g-g0+H)*S);spare=q}}},L=link(left),Q=link(right);
 const trade=async a=>{if(L)L.send(a,g0);if(Q)Q.send(a,g1-4);if(L)await L.take(a,g0-4);if(Q)await Q.take(a,g1)};
 const mine=[];receivers.forEach(([x,y],n)=>{const i=x+E;if(i>=g0&&i<g1)mine.push([n,at(i,y+E,receiverZ+top)])});const traces=new Float32Array(mine.length*ns),gap=frames&&slices?Math.max(1,Math.ceil((ns-1)/frames)):0;
 // Films three planes through the model. Each slab sends its part, thinned to at most 256 nodes a side.
 const thin=n=>Math.max(1,Math.ceil(n/256)),film=j=>{const [ax,ay,az]=[thin(nx),thin(ny),thin(nz)],wy=Math.ceil(ny/ay),wz=Math.ceil(nz/az),from=Math.max(0,Math.ceil((g0-E)/ax)),to=Math.max(from,Math.ceil(Math.min(nx,g1-E)/ax)),xz=new Float32Array((to-from)*wz),xy=new Float32Array((to-from)*wy);
  for(let i=from;i<to;i++){for(let k=0;k<wz;k++)xz[(i-from)*wz+k]=P[at(i*ax+E,slices.y+E,k*az+top)];for(let q=0;q<wy;q++)xy[(i-from)*wy+q]=P[at(i*ax+E,q*ay+E,slices.z+top)];}
  let yz=null;const i=slices.x+E;if(i>=g0&&i<g1){yz=new Float32Array(wy*wz);for(let q=0;q<wy;q++)for(let k=0;k<wz;k++)yz[q*wz+k]=P[at(i,q*ay+E,k*az+top)];}
  send({frame:j/gap,time:j*p.sample,from,xz,xy,yz},[xz.buffer,xy.buffer,...(yz?[yz.buffer]:[])]);};
 const c2=[2*dt/hx,2*dt/hy,2*dt/hz],c1=[1/hx,1/hy,1/hz],ptr=a=>a.byteOffset;
 for(let t=0;t<=nt;t++){
  const s=t-lead;if(s>=0&&s%every===0){const j=s/every;mine.forEach(([,k],i)=>{traces[i*ns+j]=P[k]});if(gap&&j%gap===0)film(j);}
  if(t===nt)break;
  // Nodes that the fastest wave has not reached yet stay at rest.
  const reach=h=>shot?Math.ceil(vmax*t*dt/h)+12:1e9,box=(c,h,n)=>shot?[Math.max(0,c-reach(h)),Math.min(n,c+reach(h)+1)]:[0,n],[a0,a1]=box(shot?.x+E,hx,X),[j0,j1]=box(shot?.y+E,hy,Y),[k0,k1]=box(shot?.z+top,hz,Z),i0=Math.max(a0,g0)-g0+H,i1=Math.min(a1,g1)-g0+H,rest=[j0+H,j1+H,k0+H,k1+H];
  // Absorbing layers of one plane. Each box keeps its memory plane by plane.
  const edges=(pressure,i)=>{for(const {b,D,t:[n,half],h,v,p:mp,q:mv} of strips){const l=i+g0-H;if(l<b[0]||l>=b[1]||b[2]>=j1||b[3]<=j0||b[4]>=k1||b[5]<=k0)continue;const q=[S,row,i,i+1,b[2]+H,b[3]+H,b[4]+H,b[5]+H,D],[a,e]=pressure?n:half,o=4*(l-b[0])*(b[3]-b[2])*(b[5]-b[4]);if(pressure)w.edgePressure3(...q,ptr(v),ptr(P),ptr(K),ptr(mp)+o,ptr(a),ptr(e),1/h);else w.edgeVelocity3(...q,ptr(P),ptr(v),ptr(r),ptr(mv)+o,ptr(a),ptr(e),2*dt/h);}};
  const press=i=>{w.pressure3(S,row,i,i+1,...rest,ptr(P),ptr(vx),ptr(vy),ptr(vz),ptr(K),...c1);edges(true,i);};
  // One sweep: the pressure follows three planes behind the velocity, which no longer needs its old values. Planes next to a neighbour wait for its velocity.
  if(free)w.freePressure3(S,row,0,m+2*H,H,Y+H,H,ptr(P));
  const lo=L?Math.max(i0,2*H):i0,hi=Q?Math.min(i1,m+H-3):i1;let next=lo;
  for(let i=i0;i<i1;i++){
   w.velocity3(S,row,i,i+1,...rest,ptr(P),ptr(vx),ptr(vy),ptr(vz),ptr(r),...c2);edges(false,i);if(free)w.freeVelocity3(S,row,i,i+1,H,Y+H,H,ptr(vz));
   for(;next<hi&&next<=i-3;next++)press(next);
  }
  if(L||Q)await trade(vx);
  for(;next<hi;next++)press(next);
  if(L)for(let i=i0;i<Math.min(i1,lo);i++)press(i);
  if(Q)for(let i=Math.max(i0,hi,L?lo:0);i<i1;i++)press(i);
  const time=(t+.5-lead)*dt,y=(Math.PI*freq*time)**2;if(y<60){const g=shot?time*Math.exp(-y):(1-2*y)*Math.exp(-y);for(let q=0;q<source.length;q+=2)P[source[q]]+=source[q+1]*g;}
  if(L||Q)await trade(P);
  if(t%10===0)send({progress:t/nt});
 }
 waveTimeCorrection(traces,ns,p.sample,dt,freq*4);for(const v of traces)if(!Number.isFinite(v))throw Error('The wavefield became unstable.');
 return {traces,ids:Int32Array.from(mine,q=>q[0])};
}
function volumeWorkerSource(){return 'const volumeLimits='+JSON.stringify(volumeLimits)+',volumeKernel='+JSON.stringify(volumeKernel)+';'+waveTimeCorrection+volumeCompiled+volumeSlab+';self.onmessage=async({data:m})=>{if(!m.plan)return;try{const r=await volumeSlab(m.plan,m.part,m.model,m.options,m.links,(q,t)=>self.postMessage(q,t||[]));self.postMessage({done:r},[r.traces.buffer,r.ids.buffer])}catch(e){self.postMessage({error:e.message})}};';}

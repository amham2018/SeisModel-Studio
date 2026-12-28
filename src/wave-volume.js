// 3D variable-density acoustic modelling. First-order pressure and velocity on a staggered grid, eighth order in
// space and second order in time, convolutional absorbing edges. The model is cut into slabs along x. Every slab
// runs in its own worker and trades four planes with its neighbours twice per step.
const volumeLimits={halo:4,edge:10,turn:8,calm:[4,.02],cells:4e7,work:6e11,band:2.5,points:{Fast:3.3,Balanced:4.2,Accurate:5.2}};

// Lengths in metres, velocities in m/s, sample in ms, record in s. Survey bins stay on grid nodes in x and y.
// Number of levels, at most 30 % above the least, that puts a flat seabed near the middle between two of them. Elastic waves need that.
function halfway(part,least){let best=least,cost=Infinity;for(let n=least;n<=Math.ceil(1.3*least);n++){const x=part*(n-1),e=Math.abs(x-Math.floor(x)-.5)+.2*(n/least-1);if(e<cost-1e-9){cost=e;best=n}}return best}
function volumePlan({width,length,depth,dx,dy,vmin,vmax,freq,record,sample,accuracy='Balanced',free=true,threads=1,grid=null,limits=null,seabed=0,aniso=false,tilt=false,loss=null}){
 if(![width,length,depth,dx,dy,vmin,vmax,freq,record,sample].every(v=>Number.isFinite(v)&&v>0))throw Error('Check the 3D wave equation settings.');
 const L={...volumeLimits,...limits};if(freq*L.band>=500/sample)throw Error('The output interval is too long for '+freq+' Hz.');
 // grid: nodes of an earlier plan, kept for imaging.
 const h=vmin/(freq*L.band*L.points[accuracy]),fit=d=>h>=d?d*Math.floor(h/d+1e-9):d/Math.ceil(d/h-1e-9),hx=grid?.hx||fit(dx),hy=grid?.hy||fit(dy);
 const nx=Math.floor(width/hx+1e-9)+1,ny=Math.floor(length/hy+1e-9)+1,least=Math.ceil(depth/h-1e-9)+1,nz=grid?.nz||(seabed>0?halfway(seabed/depth,least):least),hz=depth/(nz-1);
 if(nx<8||ny<8||nz<8)throw Error('The 3D grid is too small. Raise the frequency or enlarge the area.');
 const stable=.9/(vmax*1.2863*Math.hypot(1/hx,1/hy,1/hz)),every=Math.ceil(sample/1000/stable),dt=sample/1000/every,lead=Math.ceil(1.5/freq/dt),ns=Math.floor(record*1000/sample+1e-9)+1,nt=lead+(ns-1)*every;
 // A tilted axis turns upright outside the model, ahead of the absorbing nodes.
 const e=L.edge+(tilt?L.turn:0),X=nx+2*e,Y=ny+2*e,Z=nz+(free?1:2)*e,cells=X*Y*Z,work=cells*nt;
 if(cells>L.cells)throw Error('The grid has '+Math.round(cells/1e6)+' million cells, and the limit is '+L.cells/1e6+' million. Lower the frequency, the area or the depth.');
 if(work>L.work)throw Error('This run is too large ('+Math.round(work/1e9)+' billion cell updates, limit '+L.work/1e9+'). Lower the frequency, the area or the record length.');
 const slabs=Math.max(1,Math.min(threads,Math.floor(X/16))),plane=(Y+8)*(Z+8);
 return {edge:e,tilt,hx,hy,hz,nx,ny,nz,X,Y,Z,dt,every,lead,ns,nt,freq,sample,free,cells,work,slabs,cuts:Array.from({length:slabs+1},(_,i)=>Math.round(i*X/slabs)),fade:loss&&volumeFade(loss,dt),bytes:4*((X+8*slabs)*plane*((tilt?17:aniso?12:6)+(loss?aniso?7:4:0))+8*e*(Y*Z+X*Z+X*Y)+nx*ny*nz*(tilt?8:aniso?6:4)),points:vmin/(freq*L.band*Math.max(hx,hy,hz))};
}

/* Attenuation, with the three mechanisms of elasticRelaxation. A model holds velocities at the peak frequency and loss, the share of the
   stiffness that relaxes, 1/(Q + real), or 0. */
function volumeFade({w,y,real,imag},dt){return {decay:w.map(v=>(1-v*dt/2)/(1+v*dt/2)),gain:w.map((v,l)=>y[l]*v*dt/(1+v*dt/2)),real,imag}}
// Stiffness before any relaxation, over the one at the peak frequency.
function volumeFirm({real,imag},t){if(!t)return 1;const a=1-t*real,m=Math.hypot(a,t*imag);return (m+a)/(2*m*m)}
/* Anisotropic rock: eps, delta, and ax, ay, the X and Y parts of the unit symmetry axis for a tilted one. Its depth part follows and is not negative.
   Returns a function that gives [(1+2ε), √(1+2δ), ax, ay, az] at node i, j, k of the grid with edges, where q is its place in the model. */
function volumeRock(p,{eps,delta,ax=null,ay=null},near){
 const {nx,ny,nz,X,Y,Z,hx,hy,hz,free}=p,E=p.edge,top=free?0:E,out=new Float64Array(5),turn=volumeLimits.turn;
 return (i,j,k,q)=>{
  if(free&&k<0)q-=k;// The rock mirrors at a free surface.
  let e=eps[q],d=delta[q];if(!(d>-.5&&e>=d-1e-6&&e<2))throw Error('Anisotropic waves need −0.5 < delta ≤ epsilon < 2.');
  // Elliptical rock next to a source avoids a false slow shear wave.
  if(near){const u=Math.hypot(i-E-near.x,j-E-near.y,k-top-near.z)/15;if(u<1)e=d+(e-d)*u*u*(3-2*u);}
  out[0]=1+2*Math.max(e,d);out[1]=Math.sqrt(1+2*d);out[2]=out[3]=0;out[4]=1;
  if(ax){const past=Math.max(E-i,i-(X-1-E),E-j,j-(Y-1-E),free?0:E-k,k-(Z-1-E),0),u=Math.max(0,1-past/turn),s=k<=0&&free?(k<0?-1:0):u*u*(3-2*u);let a=ax[q]*s,b=ay[q]*s;const m=Math.hypot(a,b);if(m>1){a/=m;b/=m}out[2]=a;out[3]=b;out[4]=Math.sqrt(Math.max(0,1-a*a-b*b));}
  return out;
 };
}
// Vertical velocity over the velocity along the axis, for the pseudo-acoustic relation.
function volumeUpright({eps,delta,ax,ay},q){if(!ax)return 1;const s=Math.min(1,ax[q]**2+ay[q]**2),g=1+2*eps[q]*s;return Math.sqrt(.5*g+.5*Math.sqrt(Math.max(0,g*g-8*(eps[q]-delta[q])*s*(1-s))));}

function volumeCompiled(floats){
 const start=65536,pages=Math.ceil((start+floats*4)/65536)+2;if(pages>65535)throw Error('A 3D grid of this size needs more CPU threads or a lower frequency.');
 let memory;try{memory=new WebAssembly.Memory({initial:pages})}catch{throw Error('The browser could not reserve '+Math.round(pages/16)+' MB for the 3D grid.')}
 let kernels;try{kernels=new WebAssembly.Instance(new WebAssembly.Module(Uint8Array.from(atob(volumeKernel),c=>c.charCodeAt(0))),{env:{memory}}).exports}catch{throw Error('3D waves need a browser with WebAssembly vector support.')}
 let next=start;return {...kernels,array(n){const a=new Float32Array(memory.buffer,next,n);next+=Math.ceil(n/4)*16;return a}};
}

/* Fields and time stepping of one slab. vp and rho as below. near: node of a shot, so that nodes at rest can be skipped.
   spare: extra arrays. advance(t) takes one step without its source and returns the active box. */
function volumeMachine(p,part,model,{zero=false,near=null,spare=0},{left=null,right=null}={}){
 const {vp,rho,first}=model,lossy=!!model.loss,aniso=!!model.eps,tilt=aniso&&!!model.ax,calm=aniso&&p.calm!==false,{nx,ny,nz,X,Y,Z,dt,freq,free,hx,hy,hz}=p,H=volumeLimits.halo,E=p.edge,L0=volumeLimits.edge,g0=p.cuts[part],g1=p.cuts[part+1],m=g1-g0,top=free?0:E,low=free?1:0,row=Z+2*H,S=(Y+2*H)*row,N=(m+2*H)*S,clamp=(v,n)=>v<0?0:v>=n?n-1:v;
 const at=(i,j,k)=>(i-g0+H)*S+(j+H)*row+k+H;
 // Absorbing boxes: axis, global ranges and stride.
 const boxes=[[0,L0,0,Y,0,Z,S],[X-L0-1,X,0,Y,0,Z,S],[0,X,0,L0,0,Z,row],[0,X,Y-L0-1,Y,0,Z,row],[0,X,0,Y,Z-L0-1,Z,1],...(free?[]:[[0,X,0,Y,0,L0,1]])].map(([a,b,...q])=>[Math.max(a,g0),Math.min(b,g1),...q]).filter(b=>b[1]>b[0]),size=b=>(b[1]-b[0])*(b[3]-b[2])*(b[5]-b[4]);
 const w=volumeCompiled((6+spare+(lossy?aniso?7:4:0)+(aniso?3:0)+(tilt?5:0)+(calm?3:0))*N+(tilt?4:2)*boxes.reduce((a,b)=>a+size(b)+4,0)+4*(m+Y+Z+6*H)+(lossy?2*S+8:0)+256),P=w.array(N),vx=w.array(N),vy=w.array(N),vz=w.array(N),r=w.array(N),K=w.array(N),[Q0,KE,KG]=aniso?[0,0,0].map(()=>w.array(N)):[],[nA,nB,nC,A,W]=tilt?[0,0,0,0,0].map(()=>w.array(N)):[],rock=aniso?volumeRock(p,model,near):null,spin=calm?[0,0,0].map(()=>w.array(N)):null,LT=lossy?w.array(N):null,past=lossy?(aniso?[P,Q0]:[P]).map(a=>({a,old:w.array(S),m:[0,0,0].map(()=>w.array(N))})):[];
 let vmax=0;
 for(let i=g0-H;i<g1+H;i++){const mi=clamp(clamp(i-E,nx)-first,vp.length/(ny*nz));for(let j=-H;j<Y+H;j++){const q=(mi*ny+clamp(j-E,ny))*nz;let o=at(i,j,-H);for(let k=-H;k<Z+H;k++,o++){const c=q+clamp(k-top,nz),v=zero?vp[c]/2:vp[c],d=zero?2000/v/(tilt?volumeUpright(model,c):1):rho[c]*1000;if(!(v>0&&d>0&&v*d<1e9))throw Error('Invalid velocity or density.');const firm=lossy?volumeFirm(p.fade,LT[o]=model.loss[c]):1,u=lossy?v*Math.sqrt(firm):v;if(u>vmax)vmax=u;r[o]=d;K[o]=d*v*v*dt*firm;if(aniso){const g=rock(i,j,k,c);KE[o]=K[o]*g[0];KG[o]=K[o]*g[1];if(u*Math.sqrt(g[0])>vmax)vmax=u*Math.sqrt(g[0]);if(tilt){nA[o]=g[2];nB[o]=g[3];nC[o]=g[4]}}}}}
 vmax=p.vmax||vmax;
 // Absorbing coefficients at nodes (0) and half nodes (1), for the arrays with halo.
 const taper=(count,h,start,shift,n)=>[0,.5].map(half=>{const a=w.array(n),b=w.array(n),d0=3*vmax*Math.log(1e5)/(2*L0*h);for(let q=0;q<n;q++){const x=q-H+shift+half,u=Math.min(1,Math.max(start?(L0-x)/L0:0,(x-(count-1-L0))/L0,0)),d=d0*u*u,f=Math.PI*freq*(1-u);b[q]=u?Math.exp(-(d+f)*dt):0;a[q]=u?d/(d+f)*(b[q]-1):0;}return [a,b]});
 const tx=taper(X,hx,true,g0,m+2*H),ty=taper(Y,hy,true,0,Y+2*H),tz=taper(Z,hz,!free,0,Z+2*H),strips=boxes.map(b=>({b,D:b[6],t:b[6]===S?tx:b[6]===row?ty:tz,h:b[6]===S?hx:b[6]===row?hy:hz,v:b[6]===S?vx:b[6]===row?vy:vz,p:w.array(size(b)),q:w.array(size(b)),...(tilt&&b[6]===1?{s:w.array(size(b)),w:w.array(size(b))}:{})}));
 // Four planes to and from each neighbour. A received buffer carries the next message back.
 const link=port=>{if(!port)return null;const queue=[],waiting=[];port.onmessage=({data})=>{const f=waiting.shift();f?f(data):queue.push(data)};let spare=null;return {send(a,g){const q=spare||new Float32Array(4*S);spare=null;q.set(a.subarray((g-g0+H)*S,(g-g0+H+4)*S));port.postMessage(q,[q.buffer])},async take(a,g){const q=queue.length?queue.shift():await new Promise(f=>waiting.push(f));a.set(q,(g-g0+H)*S);spare=q}}},L=link(left),Q=link(right);
 const swap=async a=>{if(L)L.send(a,g0);if(Q)Q.send(a,g1-4);if(L)await L.take(a,g0-4);if(Q)await Q.take(a,g1)},trade=aniso?async()=>{await swap(P);await swap(Q0)}:swap;
 const c2=[2*dt/hx,2*dt/hy,2*dt/hz],c1=[1/hx,1/hy,1/hz],ptr=a=>a.byteOffset;
 const both=aniso?[P,Q0,K,KE,KG].map(ptr):null;
 // Every few steps the rotation of the false shear wave is damped.
 const [often,share]=volumeLimits.calm,least=Math.min(hx,hy,hz),soft=[hx,hy,hz].map(h=>Math.sqrt(share)*least/h),settle=async(i0,i1,j0,j1,k0,k1)=>{
  if(L||Q)for(const a of [vx,vy,vz])await swap(a);const k=free?Math.max(k0,H+2):k0,f=[vx,vy,vz,r,...spin].map(ptr);
  w.curl3(S,row,Math.max(1,i0-1),i1,j0-1,j1,k-1,k1,...f,...soft);w.calm3(S,row,i0,i1,j0,j1,k,k1,...f,...soft);
 };
 const extra=Array.from({length:spare},()=>w.array(N));
 // The relaxation of a plane follows from the whole change of its stresses, absorbing edges included.
 const keep=i=>{for(const {a,old} of past)old.set(a.subarray(i*S,(i+1)*S))},fade=(i,j0,j1,k0,k1)=>{const o=4*i*S;for(const {a,old,m} of past)w.fade3(row,j0,j1,k0,k1,ptr(a)+o,ptr(old),ptr(LT)+o,...m.map(q=>ptr(q)+o),...p.fade.decay,...p.fade.gain)};
 // A source is a strain, so that it relaxes as well.
 const half=lossy?p.fade.gain.reduce((a,b)=>a+b)/2:0,push=lossy?(n,k,v)=>{const {a,m}=past[n],t=LT[k]*v;a[k]+=v-half*t;m.forEach((q,l)=>{q[k]+=p.fade.gain[l]*t})}:(n,k,v)=>{(n?Q0:P)[k]+=v};
 async function advance(t,whole=false){
  const cone=near&&!whole;
  // Nodes that the fastest wave has not reached yet stay at rest.
  const reach=h=>cone?Math.ceil(vmax*t*dt/h)+12:1e9,box=(c,h,n)=>cone?[Math.max(0,c-reach(h)),Math.min(n,c+reach(h)+1)]:[0,n],[a0,a1]=box(near?.x+E,hx,X),[j0,j1]=box(near?.y+E,hy,Y),[k0,k1]=box(near?.z+top,hz,Z),i0=Math.max(a0,g0)-g0+H,i1=Math.min(a1,g1)-g0+H,rest=[j0+H,j1+H,k0+H,k1+H];
  if(calm&&t%often===0)await settle(i0,i1,...rest);
  // Absorbing layers of one plane. Each box keeps its memory plane by plane.
  const edges=(pressure,i)=>{for(const {b,D,t:[n,half],h,v,p:mp,q:mv} of strips){const l=i+g0-H;if(l<b[0]||l>=b[1]||b[2]>=j1||b[3]<=j0||b[4]>=k1||b[5]<=k0)continue;const q=[S,row,i,i+1,b[2]+H,b[3]+H,b[4]+H,b[5]+H,D],[a,e]=pressure?n:half,o=4*(l-b[0])*(b[3]-b[2])*(b[5]-b[4]);if(pressure&&aniso)w.edgeUp3(...q,D!==1?0:tilt?2:1,ptr(v),...both,ptr(mp)+o,ptr(a),ptr(e),1/h);else if(pressure)w.edgePressure3(...q,ptr(v),ptr(P),ptr(K),ptr(mp)+o,ptr(a),ptr(e),1/h);else w.edgeVelocity3(...q,ptr(D===1&&aniso&&!tilt?Q0:P),ptr(v),ptr(r),ptr(mv)+o,ptr(a),ptr(e),2*dt/h);}};
  if(tilt){
   const all=[i0,i1,...rest],lean=[nA,nB,nC].map(ptr),deep=(use,i)=>{for(const q of strips){const {b,t:[n]}=q;if(!q.s)continue;const l=i+g0-H;if(l<b[0]||l>=b[1]||b[4]>=k1||b[5]<=k0)continue;const o=4*(l-b[0])*(b[3]-b[2])*(b[5]-b[4]);use(q,[S,row,i,i+1,b[2]+H,b[3]+H,b[4]+H,b[5]+H],o,ptr(n[0]),ptr(n[1]))}};
   if(free)for(const a of [P,Q0])w.freePressure3(S,row,0,m+2*H,H,Y+H,H,ptr(a));
   w.axis3(S,row,...all,ptr(P),ptr(Q0),ptr(A),...lean,...c1);for(let i=i0;i<i1;i++)deep((q,box,o,a,e)=>w.edgeAxis3(...box,ptr(P),ptr(Q0),ptr(A),ptr(q.s)+o,a,e,1/hz),i);
   if(free)w.freeEven3(S,row,i0,i1,H,Y+H,H,ptr(A));if(L||Q)await swap(A);
   w.velocityLean3(S,row,...all,ptr(P),ptr(A),ptr(vx),ptr(vy),ptr(vz),ptr(r),...lean,...c2,2*dt);for(let i=i0;i<i1;i++)edges(false,i);if(free)w.freeVelocity3(S,row,i0,i1,H,Y+H,H,ptr(vz));if(L||Q)await swap(vx);
   w.along3(S,row,...all,ptr(vx),ptr(vy),ptr(vz),ptr(W),...lean);if(free)w.freeEven3(S,row,i0,i1,H,Y+H,H,ptr(W));if(L||Q)await swap(W);
   for(let i=i0;i<i1;i++){keep(i);w.pressureLean3(S,row,i,i+1,...rest,ptr(P),ptr(Q0),ptr(vx),ptr(vy),ptr(vz),ptr(W),ptr(K),ptr(KE),ptr(KG),...lean,...c1);edges(true,i);deep((q,box,o,a,e)=>w.edgeUp3(...box,1,3,ptr(W),...both,ptr(q.w)+o,a,e,1/hz),i);fade(i,...rest)}
   return [i0,i1,...rest];
  }
  const press=aniso?i=>{keep(i);w.pressureUp3(S,row,i,i+1,...rest,ptr(P),ptr(Q0),ptr(vx),ptr(vy),ptr(vz),ptr(K),ptr(KE),ptr(KG),...c1);edges(true,i);fade(i,...rest);}:i=>{keep(i);w.pressure3(S,row,i,i+1,...rest,ptr(P),ptr(vx),ptr(vy),ptr(vz),ptr(K),...c1);edges(true,i);fade(i,...rest);};
  // One sweep: the pressure follows three planes behind the velocity, which no longer needs its old values. Planes next to a neighbour wait for its velocity.
  if(free)for(const a of aniso?[P,Q0]:[P])w.freePressure3(S,row,0,m+2*H,H,Y+H,H,ptr(a));
  const lo=L?Math.max(i0,2*H):i0,hi=Q?Math.min(i1,m+H-3):i1;let next=lo;
  for(let i=i0;i<i1;i++){
   if(aniso)w.velocityUp3(S,row,i,i+1,...rest,ptr(P),ptr(Q0),ptr(vx),ptr(vy),ptr(vz),ptr(r),...c2);else w.velocity3(S,row,i,i+1,...rest,ptr(P),ptr(vx),ptr(vy),ptr(vz),ptr(r),...c2);edges(false,i);if(free)w.freeVelocity3(S,row,i,i+1,H,Y+H,H,ptr(vz));
   for(;next<hi&&next<=i-3;next++)press(next);
  }
  if(L||Q)await swap(vx);
  for(;next<hi;next++)press(next);
  if(L)for(let i=i0;i<Math.min(i1,lo);i++)press(i);
  if(Q)for(let i=Math.max(i0,hi,L?lo:0);i<i1;i++)press(i);
  return [i0,i1,...rest];
 }
 return {w,S,row,H,E,g0,g1,m,top,low,at,clamp,// Records and images use the stress along the axis. A source drives both.
  P:aniso?Q0:P,add:aniso?(k,v)=>{push(1,k,v);push(0,k,v*(KE[k]+KG[k])/(K[k]+KG[k]))}:(k,v)=>push(0,k,v),extra,linked:!!(L||Q),trade,advance,rest(){for(const a of [P,vx,vy,vz,...(aniso?[Q0]:[])])a.fill(0);for(const q of strips)for(const a of [q.p,q.q,q.s,q.w])a?.fill(0);for(const {m} of past)for(const a of m)a.fill(0)}};
}
/* One slab. vp (m/s) and rho (g/cc) hold planes first..first+count-1 of the model, z fastest, and reach one plane past the slab.
   shot {x,y,z} in nodes, or zero: exploding reflectors with half velocity and constant impedance.
   receivers: [ix, iy] nodes with one depth node. slices: planes to film. left, right: ports to the neighbours.
   Pressure from a shot is w(t − r/v)/(4πr) in a uniform medium, with a Ricker wavelet w that peaks at time zero. */
async function volumeSlab(p,part,model,{shot=null,receivers,receiverZ,frames=0,slices=null},links={},send=()=>{}){
 const zero=!shot,{vp,rho,first}=model,{at,clamp,P,add,linked,trade,advance,E,g0,g1,top,low}=volumeMachine(p,part,model,{zero,near:shot},links),{nx,ny,nz,dt,every,lead,ns,nt,freq,hx,hy,hz}=p,firm=c=>model.loss?volumeFirm(p.fade,model.loss[c]):1,source=[];
 // Reflectors continue through the absorbing sides, so that they do not end at the edge of the area.
 if(zero)for(let i=g0;i<g1;i++)for(let j=-E;j<ny+E;j++){const q=((clamp(i-E,nx)-first)*ny+clamp(j,ny))*nz;for(let k=Math.max(1,low);k<nz;k++){const a=vp[q+k-1]*rho[q+k-1]*volumeUpright(model,q+k-1),b=vp[q+k]*rho[q+k]*volumeUpright(model,q+k);// The reflector lies between two nodes. Midpoint weights keep its amplitude and time.
   if(Math.abs(b-a)>1e-6*(a+b)){const g=(b-a)/(b+a)*dt/hz;for(let e=-2;e<2;e++){const n=k+e;if(n>=low&&n<nz)source.push(at(i,j+E,n+top),g*firm(q+n)*vp[q+n]*(e===-2||e===1?-1/16:9/16));}}}}
 else{const i=shot.x+E;if(i>=g0&&i<g1){const q=((shot.x-first)*ny+shot.y)*nz+shot.z;source.push(at(i,shot.y+E,shot.z+top),firm(q)*vp[q]**2*dt/(hx*hy*hz));}}
 const mine=[];receivers.forEach(([x,y],n)=>{const i=x+E;if(i>=g0&&i<g1)mine.push([n,at(i,y+E,receiverZ+top)])});const traces=new Float32Array(mine.length*ns),gap=frames&&slices?Math.max(1,Math.ceil((ns-1)/frames)):0;
 // Films three planes through the model. Each slab sends its part, thinned to at most 256 nodes a side.
 const thin=n=>Math.max(1,Math.ceil(n/256)),film=j=>{const [ax,ay,az]=[thin(nx),thin(ny),thin(nz)],wy=Math.ceil(ny/ay),wz=Math.ceil(nz/az),from=Math.max(0,Math.ceil((g0-E)/ax)),to=Math.max(from,Math.ceil(Math.min(nx,g1-E)/ax)),xz=new Float32Array((to-from)*wz),xy=new Float32Array((to-from)*wy);
  for(let i=from;i<to;i++){for(let k=0;k<wz;k++)xz[(i-from)*wz+k]=P[at(i*ax+E,slices.y+E,k*az+top)];for(let q=0;q<wy;q++)xy[(i-from)*wy+q]=P[at(i*ax+E,q*ay+E,slices.z+top)];}
  let yz=null;const i=slices.x+E;if(i>=g0&&i<g1){yz=new Float32Array(wy*wz);for(let q=0;q<wy;q++)for(let k=0;k<wz;k++)yz[q*wz+k]=P[at(i,q*ay+E,k*az+top)];}
  send({frame:j/gap,time:j*p.sample,from,xz,xy,yz},[xz.buffer,xy.buffer,...(yz?[yz.buffer]:[])]);};
 for(let t=0;t<=nt;t++){
  const s=t-lead;if(s>=0&&s%every===0){const j=s/every;mine.forEach(([,k],i)=>{traces[i*ns+j]=P[k]});if(gap&&j%gap===0)film(j);}
  if(t===nt)break;
  await advance(t);
  const time=(t+.5-lead)*dt,y=(Math.PI*freq*time)**2;if(y<60){const g=shot?time*Math.exp(-y):(1-2*y)*Math.exp(-y);for(let q=0;q<source.length;q+=2)add(source[q],source[q+1]*g);}
  if(linked)await trade(P);
  if(t%10===0)send({progress:t/nt});
 }
 waveTimeCorrection(traces,ns,p.sample,dt,freq*4);for(const v of traces)if(!Number.isFinite(v))throw Error('The wavefield became unstable.');
 return {traces,ids:Int32Array.from(mine,q=>q[0])};
}
/* Reverse time migration of one shot. The source wave runs through the migration velocity, and every node keeps its strongest
   pressure and the time of it. The records then run backwards, and each node reads them at that time.
   traces: per receiver and sample. weights: per receiver, its share of the surface in nodes. mute: end of the direct wave in s,
   per receiver. ghosts: extra two-way times of source and receiver to the free surface in s, or null.
   Returns the sums for a deconvolution image: reading times source, and source squared. */
async function volumeImageSlab(p,part,model,{shot,receivers,receiverZ,traces,weights,mute,ghosts=null},links={},send=()=>{}){
 const o=volumeMachine(p,part,model,{near:shot,spare:2},links),{at,P,add,linked,trade,advance,w,S,row,H,E,g0,g1,top}=o,{nx,ny,nz,dt,every,lead,ns,freq,hx,hy,hz,sample}=p,[peak,when]=o.extra,vp=model.vp,ptr=a=>a.byteOffset,source=[],v=(x,y,z)=>vp[((x-model.first)*ny+y)*nz+z],last=(ns-1)*every,forward=lead+Math.ceil(.65*last),share=.4;
 if(shot.x+E>=g0&&shot.x+E<g1)source.push(at(shot.x+E,shot.y+E,shot.z+top),v(shot.x,shot.y,shot.z)**2*dt/(hx*hy*hz));
 for(let t=0;t<forward;t++){
  const box=await advance(t),time=(t+.5-lead)*dt,y=(Math.PI*freq*time)**2;if(y<60)for(let q=0;q<source.length;q+=2)add(source[q],source[q+1]*time*Math.exp(-y));
  if(box[1]>box[0])w.strongest3(S,row,...box,ptr(P),ptr(peak),ptr(when),t+1);if(linked)await trade(P);if(t%10===0)send({progress:share*t/forward});
 }
 // Nodes in order of their time. A peak in the last steps may still have grown, so it does not count.
 const from=Math.max(0,g0-E),to=Math.max(from,Math.min(nx,g1-E)),size=(to-from)*ny*nz,limit=Math.min(last,forward-lead-Math.ceil(.5/freq/dt)),starts=new Int32Array(limit+3),each=f=>{for(let i=from,q=0;i<to;i++)for(let j=0;j<ny;j++){let k=at(i+E,j+E,top);for(let n=0;n<nz;n++,q++,k++){const t=when[k]-lead;if(t>=1&&t<=limit)f(t,k,q)}}};
 each(t=>starts[t+1]++);for(let t=0;t<limit+2;t++)starts[t+1]+=starts[t];const fill=starts.slice(),nodes=new Int32Array(starts[limit+1]),places=new Int32Array(nodes.length);each((t,k,q)=>{const e=fill[t]++;nodes[e]=k;places[e]=q});
 const mine=[];receivers.forEach(([x,y],n)=>{const i=x+E;if(i>=g0&&i<g1)mine.push({k:at(i,y+E,receiverZ+top),g:weights[n]*2*v(x,y,receiverZ)*dt/hz,n})});const data=volumeMuted(p,mine.map(q=>q.n),traces,mute,ghosts);
 o.rest();const num=new Float32Array(size),den=new Float32Array(size);
 for(let t=0;t<last;t++){
  await advance(t,true);const s=ns-1-(t+.5)/every,j=Math.floor(s),u=s-j;
  if(j>=1&&j+2<ns)for(let r=0;r<mine.length;r++){const q=r*ns+j,a=data[q-1],b=data[q],c=data[q+1],d=data[q+2];add(mine[r].k,mine[r].g*(b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)))))}
  const now=last-t-1;if(now>=1&&now<=limit)for(let e=starts[now];e<starts[now+1];e++){const k=nodes[e],a=peak[k];num[places[e]]=P[k]*a;den[places[e]]=a*a}
  if(linked)await trade(P);if(t%10===0)send({progress:share+(1-share)*t/last});
 }
 for(const v of num)if(!Number.isFinite(v))throw Error('The wavefield became unstable.');
 return {num,den,from:Int32Array.of(from)};
}
// Share of the surface of each receiver on the grid xs × ys, in nodes. A cosine over the outer part keeps the edge of the spread from
// focusing into the image. far: largest offset in m, or Infinity.
function volumeWeights(xs,ys,live,shot,far,hx,hy){
 const gx=xs.length>1?xs[1]-xs[0]:1,gy=ys.length>1?ys[1]-ys[0]:1,ramp=(i,n)=>{const w=Math.max(1,.3*n),d=Math.min(i,n-1-i)+1;return d>=w?1:.5-.5*Math.cos(Math.PI*d/w)};
 return Float32Array.from(live,r=>{const i=Math.floor(r/ys.length),j=r%ys.length,u=Number.isFinite(far)?Math.hypot((xs[i]-shot.x)*hx,(ys[j]-shot.y)*hy)/far:0;return gx*gy*ramp(i,xs.length)*ramp(j,ys.length)*(u>.7?.5+.5*Math.cos(Math.PI*Math.min(1,(u-.7)/.3)):1)});
}
// Traces of the listed receivers, muted ahead of the end of the direct wave and with their ghosts removed.
function volumeMuted({ns,sample,freq},list,traces,mute,ghosts){
 const data=new Float32Array(list.length*ns);
 list.forEach((n,r)=>{const a=data.subarray(r*ns,(r+1)*ns),end=mute[n]*1000/sample,ramp=500/freq/sample;for(let j=0;j<ns;j++){const u=Math.max(0,Math.min(1,(j-end)/ramp));a[j]=traces[n*ns+j]*(.5-.5*Math.cos(Math.PI*u))}});
 if(ghosts)volumeDeghost(data,ns,sample/1000,ghosts,3*freq);return data;
}
// Removes the free-surface ghosts of source and receiver for vertical paths, which also turns the wavelet back to zero phase.
function volumeDeghost(traces,ns,dt,delays,high){
 const T=2*ns*dt,nf=Math.ceil(Math.min(high,.45/dt)*T),C=new Float32Array(nf*ns),D=new Float32Array(nf*ns),filter=[];let top=0;
 for(let k=0;k<nf;k++){const w=2*Math.PI*k/T;let re=1,im=0;for(const d of delays){const a=1-Math.cos(w*d),b=Math.sin(w*d);[re,im]=[re*a-im*b,re*b+im*a]}filter.push([re,im]);top=Math.max(top,re*re+im*im);for(let j=0;j<ns;j++){C[k*ns+j]=Math.cos(w*j*dt);D[k*ns+j]=Math.sin(w*j*dt)}}
 for(let i=0;i<traces.length;i+=ns){
  const a=traces.subarray(i,i+ns),out=new Float64Array(ns);
  for(let k=1;k<nf;k++){let x=0,y=0;const o=k*ns;for(let j=0;j<ns;j++){x+=a[j]*C[o+j];y-=a[j]*D[o+j]}const [re,im]=filter[k],m=re*re+im*im+.01*top,u=(x*re+y*im)/m,z=(y*re-x*im)/m;for(let j=0;j<ns;j++)out[j]+=u*C[o+j]-z*D[o+j]}
  for(let j=0;j<ns;j++)a[j]=out[j]/ns;
 }
}
function volumeWorkerSource(){return 'const volumeLimits='+JSON.stringify(volumeLimits)+',volumeKernel='+JSON.stringify(volumeKernel)+';'+waveTimeCorrection+volumeFirm+volumeRock+volumeUpright+volumeCompiled+volumeMachine+volumeSlab+volumeImageSlab+volumeMuted+volumeDeghost+';self.onmessage=async({data:m})=>{if(!m.plan)return;try{const r=await (m.image?volumeImageSlab:volumeSlab)(m.plan,m.part,m.model,m.options,m.links,(q,t)=>self.postMessage(q,t||[]));self.postMessage({done:r},Object.values(r).filter(ArrayBuffer.isView).map(a=>a.buffer))}catch(e){self.postMessage({error:e.message})}};';}

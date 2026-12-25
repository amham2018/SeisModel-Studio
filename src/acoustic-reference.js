// Eighth-order centered second derivative. Odd reflection at the zero-pressure
// edges keeps the operator symmetric, so the usual leapfrog bound applies:
// v dt sqrt(sum(1/h^2)) < 2/sqrt(sum|c|) = 0.784. A margin is kept below it.
const WAVE50_C=[-205/72,8/5,-1/5,8/315,-1/560],WAVE50_CFL=.75;
function waveAxis50(n){
 const period=2*(n-1),index=new Int32Array(n*8),sign=new Float64Array(n*8);
 for(let i=0;i<n;i++)for(let k=1;k<=4;k++)for(let side=0;side<2;side++){
  let j=((side?i+k:i-k)%period+period)%period,g=1;
  if(j>n-1){j=period-j;g=-1;}
  index[i*8+(k-1)*2+side]=j;sign[i*8+(k-1)*2+side]=g;
 }
 return {n,index,sign};
}
function second50(u,at,i,axis,stride){
 const c=WAVE50_C,mid=c[0]*u[at];
 if(i>3&&i<axis.n-4)return mid+c[1]*(u[at-stride]+u[at+stride])+c[2]*(u[at-2*stride]+u[at+2*stride])+c[3]*(u[at-3*stride]+u[at+3*stride])+c[4]*(u[at-4*stride]+u[at+4*stride]);
 let sum=mid;const base=at-i*stride,{index,sign}=axis;
 for(let k=0;k<4;k++){const q=i*8+k*2;sum+=c[k+1]*(sign[q]*u[base+index[q]*stride]+sign[q+1]*u[base+index[q+1]*stride]);}
 return sum;
}
// Constant-density 2-D acoustic reference solver, x-major, SI units.
// Eighth order in space, second order in time, zero boundary plus optional sponge.
function acoustic50(p,velocity,sources,receivers){
 const {nx,nz,dx,dz,dt,nt}=p,N=nx*nz;
 if(![nx,nz,nt].every(Number.isInteger)||nx<3||nz<3||nt<1||N>2000000||N*nt>100000000||![dx,dz,dt].every(v=>Number.isFinite(v)&&v>0)||velocity.length!==N)throw Error('Invalid acoustic grid or work budget');
 let vmax=0;for(const v of velocity){if(!Number.isFinite(v)||v<=0)throw Error('Invalid velocity');vmax=Math.max(vmax,v);}
 if(vmax*dt*Math.hypot(1/dx,1/dz)>WAVE50_CFL)throw Error('Acoustic CFL limit exceeded');
 const index=q=>{if(!Number.isInteger(q.x)||!Number.isInteger(q.z)||q.x<1||q.x>=nx-1||q.z<1||q.z>=nz-1)throw Error('Source/receiver outside interior');return q.x*nz+q.z;};
 if(!Array.isArray(sources)||!Array.isArray(receivers)||sources.length*nt>10000000||receivers.length*nt>10000000)throw Error('Acquisition budget exceeded');
 const si=sources.map(q=>{if(q.samples.length!==nt||!Array.from(q.samples).every(Number.isFinite))throw Error('Invalid source samples');return index(q);}),ri=receivers.map(index);
 const traces=ri.map(()=>new Float64Array(nt));let prev=new Float64Array(N),cur=new Float64Array(N),next=new Float64Array(N);
 const axisX=waveAxis50(nx),axisZ=waveAxis50(nz),ax=(dt/dx)**2,az=(dt/dz)**2,w=p.sponge??0;if(!Number.isInteger(w)||w<0||w>Math.floor(Math.min(nx,nz)/2))throw Error('Invalid sponge');
 const damp=new Float64Array(N);for(let x=1;x<nx-1;x++)for(let z=1;z<nz-1;z++){const d=Math.min(x,z,nx-1-x,nz-1-z);damp[x*nz+z]=w&&d<w?Math.exp(-0.12*((w-d)/w)**2):1;}
 for(let t=0;t<nt;t++){
  for(let x=1;x<nx-1;x++)for(let z=1;z<nz-1;z++){const i=x*nz+z,c=cur[i],v=velocity[i];next[i]=(2*c-prev[i]+v*v*(ax*second50(cur,i,x,axisX,nz)+az*second50(cur,i,z,axisZ,1)))*damp[i];}
  // Taper both stored time levels. Tapering one alone acts as a stiff barrier and reflects.
  if(w)for(let i=0;i<N;i++)cur[i]*=damp[i];
  for(let j=0;j<si.length;j++)next[si[j]]+=dt*dt*sources[j].samples[t];
  for(let j=0;j<ri.length;j++)traces[j][t]=next[ri[j]];
  [prev,cur,next]=[cur,next,prev];
 }
 if(!cur.every(Number.isFinite)||traces.some(a=>!a.every(Number.isFinite)))throw Error('Nonfinite acoustic result');
 return {traces,field:cur,dt,nt};
}
function ricker50(nt,dt,f,t0=1.5/f){if(!Number.isInteger(nt)||nt<1||nt>1000000||![dt,f,t0].every(Number.isFinite)||dt<=0||f<=0||t0<0||f*dt>=0.5)throw Error('Invalid wavelet');return Float64Array.from({length:nt},(_,i)=>{const a=(Math.PI*f*(i*dt-t0))**2;return (1-2*a)*Math.exp(-a);});}

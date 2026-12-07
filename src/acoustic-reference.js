// Constant-density 2-D acoustic reference solver, x-major, SI units.
// Second-order centered differences, zero boundary plus optional sponge.
function acoustic50(p,velocity,sources,receivers){
 const {nx,nz,dx,dz,dt,nt}=p,N=nx*nz;
 if(![nx,nz,nt].every(Number.isInteger)||nx<3||nz<3||nt<1||N>2000000||N*nt>100000000||![dx,dz,dt].every(v=>Number.isFinite(v)&&v>0)||velocity.length!==N)throw Error('Invalid acoustic grid or work budget');
 let vmax=0;for(const v of velocity){if(!Number.isFinite(v)||v<=0)throw Error('Invalid velocity');vmax=Math.max(vmax,v);}
 if(vmax*dt*Math.hypot(1/dx,1/dz)>0.95)throw Error('Acoustic CFL limit exceeded');
 const index=q=>{if(!Number.isInteger(q.x)||!Number.isInteger(q.z)||q.x<1||q.x>=nx-1||q.z<1||q.z>=nz-1)throw Error('Source/receiver outside interior');return q.x*nz+q.z;};
 if(!Array.isArray(sources)||!Array.isArray(receivers)||sources.length*nt>10000000||receivers.length*nt>10000000)throw Error('Acquisition budget exceeded');
 const si=sources.map(q=>{if(q.samples.length!==nt||!Array.from(q.samples).every(Number.isFinite))throw Error('Invalid source samples');return index(q);}),ri=receivers.map(index);
 const traces=ri.map(()=>new Float64Array(nt));let prev=new Float64Array(N),cur=new Float64Array(N),next=new Float64Array(N);
 const ax=(dt/dx)**2,az=(dt/dz)**2,w=p.sponge??0;if(!Number.isInteger(w)||w<0||w>Math.floor(Math.min(nx,nz)/2))throw Error('Invalid sponge');
 const damp=new Float64Array(N);for(let x=1;x<nx-1;x++)for(let z=1;z<nz-1;z++){const d=Math.min(x,z,nx-1-x,nz-1-z);damp[x*nz+z]=w&&d<w?Math.exp(-0.12*((w-d)/w)**2):1;}
 for(let t=0;t<nt;t++){
  for(let x=1;x<nx-1;x++)for(let z=1;z<nz-1;z++){const i=x*nz+z,c=cur[i],v=velocity[i];next[i]=(2*c-prev[i]+v*v*(ax*(cur[i-nz]-2*c+cur[i+nz])+az*(cur[i-1]-2*c+cur[i+1])))*damp[i];}
  for(let j=0;j<si.length;j++)next[si[j]]+=dt*dt*sources[j].samples[t];
  for(let j=0;j<ri.length;j++)traces[j][t]=next[ri[j]];
  [prev,cur,next]=[cur,next,prev];
 }
 if(!cur.every(Number.isFinite)||traces.some(a=>!a.every(Number.isFinite)))throw Error('Nonfinite acoustic result');
 return {traces,field:cur,dt,nt};
}
function ricker50(nt,dt,f,t0=1.5/f){if(!Number.isInteger(nt)||nt<1||nt>1000000||![dt,f,t0].every(Number.isFinite)||dt<=0||f<=0||t0<0||f*dt>=0.5)throw Error('Invalid wavelet');return Float64Array.from({length:nt},(_,i)=>{const a=(Math.PI*f*(i*dt-t0))**2;return (1-2*a)*Math.exp(-a);});}

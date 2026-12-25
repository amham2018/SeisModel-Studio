// Small-grid 2D RTM reference: undamped forward and receiver backpropagation,
// zero Dirichlet boundaries, cross-correlation imaging; not a calibrated adjoint.
function rtm50(p,velocity,source,receivers,traces){
 const {nx,nz,nt,dt,dx,dz}=p,N=nx*nz;
 if(![nx,nz,nt].every(Number.isInteger)||nx<3||nz<3||nt<1||N*nt>5000000||!Number.isSafeInteger(N)||p.sponge)throw Error('RTM snapshot budget or unsupported sponge');
 if(![dt,dx,dz].every(v=>Number.isFinite(v)&&v>0)||velocity.length!==N)throw Error('Invalid RTM grid');
 let vmax=0;for(const v of velocity){if(!Number.isFinite(v)||v<=0)throw Error('Invalid velocity');vmax=Math.max(vmax,v);}
 if(vmax*dt*Math.hypot(1/dx,1/dz)>WAVE50_CFL)throw Error('RTM CFL exceeded');
 const idx=q=>{if(!Number.isInteger(q.x)||!Number.isInteger(q.z)||q.x<1||q.x>=nx-1||q.z<1||q.z>=nz-1)throw Error('RTM geometry outside interior');return q.x*nz+q.z;};
 if(!Array.isArray(receivers)||!Array.isArray(traces)||!receivers.length||receivers.length!==traces.length||receivers.length*nt>5000000)throw Error('Invalid RTM traces');
 const si=idx(source),ri=receivers.map(idx);
 for(const a of [source.samples,...traces]){if(!a||a.length!==nt||!Array.from(a).every(Number.isFinite))throw Error('Invalid RTM samples');}
 let prev=new Float64Array(N),cur=new Float64Array(N),next=new Float64Array(N);
 const axisX=waveAxis50(nx),axisZ=waveAxis50(nz),ax=(dt/dx)**2,az=(dt/dz)**2,history=new Float64Array(N*nt),image=new Float64Array(N),illumination=new Float64Array(N);
 function step(){for(let x=1;x<nx-1;x++)for(let z=1;z<nz-1;z++){const i=x*nz+z,c=cur[i];next[i]=2*c-prev[i]+velocity[i]**2*(ax*second50(cur,i,x,axisX,nz)+az*second50(cur,i,z,axisZ,1));}}
 function swap(){[prev,cur,next]=[cur,next,prev];}
 for(let t=0;t<nt;t++){step();next[si]+=dt*dt*source.samples[t];history.set(next,t*N);swap();}
 prev.fill(0);cur.fill(0);next.fill(0);
 for(let t=nt-1;t>=0;t--){step();for(let j=0;j<ri.length;j++)next[ri[j]]+=dt*dt*traces[j][t];for(let i=0;i<N;i++){const f=history[t*N+i];image[i]+=f*next[i];illumination[i]+=f*f;}swap();}
 if(!image.every(Number.isFinite)||!illumination.every(Number.isFinite))throw Error('Nonfinite RTM output');
 return {image,illumination,nx,nz};
}

// Bounded 3D geological volume and constant-density acoustic reference.
// Storage order: (x*ny+y)*nz+z; spacing and velocity in SI units.
function volume50(p,layers){
 const {nx,ny,nz,dx,dy,dz}=p,N=nx*ny*nz;
 if(![nx,ny,nz].every(v=>Number.isInteger(v)&&v>=3)||N>1000000||![dx,dy,dz].every(v=>Number.isFinite(v)&&v>0))throw Error('Invalid 3D volume grid');
 if(!Array.isArray(layers)||!layers.length||layers.length>65535||layers.some((a,i)=>!a||![a.top,a.vp,a.vs,a.rho].every(Number.isFinite)||a.top<0||a.vp<=0||a.vs<=0||a.rho<=0||a.vp**2<=4*a.vs**2/3||(i&&a.top<=layers[i-1].top))||layers[0].top!==0)throw Error('Invalid 3D layer properties');
 const amplitude=p.foldAmplitude??0;if(!Number.isFinite(amplitude)||Math.abs(amplitude)>nz*dz)throw Error('Invalid fold amplitude');
 const vp=new Float32Array(N),vs=new Float32Array(N),rho=new Float32Array(N),lith=new Uint16Array(N);
 for(let x=0;x<nx;x++)for(let y=0;y<ny;y++){
 const shift=amplitude*Math.sin(2*Math.PI*x/(nx-1))*Math.sin(2*Math.PI*y/(ny-1));let k=0;
 for(let z=0;z<nz;z++){while(k+1<layers.length&&z*dz-shift>=layers[k+1].top)k++;const a=layers[k],i=(x*ny+y)*nz+z;vp[i]=a.vp;vs[i]=a.vs;rho[i]=a.rho;lith[i]=k;}}
 if(!vp.every(Number.isFinite)||!vs.every(Number.isFinite)||!rho.every(Number.isFinite)||vp.some(v=>v<=0)||vs.some(v=>v<=0)||rho.some(v=>v<=0))throw Error('Invalid Float32 properties');
 return {p:{...p},vp,vs,rho,lith};
}
function acoustic3D50(p,velocity,sources,receivers){
 const {nx,ny,nz,dx,dy,dz,nt,dt}=p,N=nx*ny*nz;
 if(![nx,ny,nz].every(v=>Number.isInteger(v)&&v>=3)||!Number.isInteger(nt)||nt<1||N>1000000||N*nt>30000000||![dx,dy,dz,dt].every(v=>Number.isFinite(v)&&v>0)||velocity.length!==N)throw Error('Invalid 3D acoustic grid or work budget');
 let vmax=0;for(const v of velocity){if(!Number.isFinite(v)||v<=0)throw Error('Invalid velocity');vmax=Math.max(vmax,v);}
 if(vmax*dt*Math.hypot(1/dx,1/dy,1/dz)>.95)throw Error('3D acoustic CFL exceeded');
 if(!Array.isArray(sources)||!Array.isArray(receivers)||(sources.length+receivers.length)*nt>5000000)throw Error('3D acquisition budget exceeded');
 const index=q=>{if(![q.x,q.y,q.z].every(Number.isInteger)||q.x<1||q.x>=nx-1||q.y<1||q.y>=ny-1||q.z<1||q.z>=nz-1)throw Error('3D geometry outside interior');return(q.x*ny+q.y)*nz+q.z;};
 const si=sources.map(q=>{if(!q.samples||q.samples.length!==nt||!Array.from(q.samples).every(Number.isFinite))throw Error('Invalid source samples');return index(q);}),ri=receivers.map(index),traces=ri.map(()=>new Float64Array(nt));
 let prev=new Float64Array(N),cur=new Float64Array(N),next=new Float64Array(N);
 const sx=ny*nz,sy=nz,ax=(dt/dx)**2,ay=(dt/dy)**2,az=(dt/dz)**2;
 for(let t=0;t<nt;t++){
 for(let x=1;x<nx-1;x++)for(let y=1;y<ny-1;y++)for(let z=1;z<nz-1;z++){const i=(x*ny+y)*nz+z,c=cur[i];next[i]=2*c-prev[i]+velocity[i]**2*(ax*(cur[i-sx]-2*c+cur[i+sx])+ay*(cur[i-sy]-2*c+cur[i+sy])+az*(cur[i-1]-2*c+cur[i+1]));}
 for(let j=0;j<si.length;j++)next[si[j]]+=dt*dt*sources[j].samples[t];for(let j=0;j<ri.length;j++)traces[j][t]=next[ri[j]];[prev,cur,next]=[cur,next,prev];
 }
 if(!cur.every(Number.isFinite)||traces.some(a=>!a.every(Number.isFinite)))throw Error('Nonfinite 3D acoustic output');
 return {field:cur,traces,dt,nt};
}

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
// Explicit SI regular-grid interchange, with trilinear interpolation.
function volume50Import(raw,p){
 if(typeof raw!=='string'||new Blob([raw]).size>8*1024*1024)throw Error('Volume file exceeds 8 MiB limit');
 const q=JSON.parse(raw);if(!q||q.schema!=='seismodel-volume/1')throw Error('Unsupported volume schema');
 const {nx,ny,nz,dx,dy,dz}=q,N=nx*ny*nz,M=p.nx*p.ny*p.nz;
 if(![nx,ny,nz,p.nx,p.ny,p.nz].every(v=>Number.isInteger(v)&&v>=3)||N>1000000||M>1000000||![dx,dy,dz,p.dx,p.dy,p.dz].every(v=>Number.isFinite(v)&&v>0))throw Error('Invalid imported volume grid');
 if(!Array.isArray(q.vp)||q.vp.length!==N||!q.vp.every(v=>Number.isFinite(v)&&v>=100&&v<=15000))throw Error('Invalid imported P-wave velocity');
 if((p.nx-1)*p.dx>(nx-1)*dx||(p.ny-1)*p.dy>(ny-1)*dy||(p.nz-1)*p.dz>(nz-1)*dz)throw Error('Imported volume does not cover target grid');
 const vp=new Float32Array(M),at=(x,y,z)=>q.vp[(x*ny+y)*nz+z];
 for(let x=0;x<p.nx;x++)for(let y=0;y<p.ny;y++)for(let z=0;z<p.nz;z++){
 const xx=x*p.dx/dx,yy=y*p.dy/dy,zz=z*p.dz/dz,i=Math.min(nx-2,Math.floor(xx)),j=Math.min(ny-2,Math.floor(yy)),k=Math.min(nz-2,Math.floor(zz));let v=0;
 for(let a=0;a<2;a++)for(let b=0;b<2;b++)for(let c=0;c<2;c++)v+=at(i+a,j+b,k+c)*(a?xx-i:1-xx+i)*(b?yy-j:1-yy+j)*(c?zz-k:1-zz+k);
 vp[(x*p.ny+y)*p.nz+z]=v;
 }
 return {p:{...p},vp};
}
function acoustic3D50(p,velocity,sources,receivers){
 const {nx,ny,nz,dx,dy,dz,nt,dt}=p,N=nx*ny*nz;
 if(![nx,ny,nz].every(v=>Number.isInteger(v)&&v>=3)||!Number.isInteger(nt)||nt<1||N>1000000||N*nt>30000000||![dx,dy,dz,dt].every(v=>Number.isFinite(v)&&v>0)||velocity.length!==N)throw Error('Invalid 3D acoustic grid or work budget');
 let vmax=0;for(const v of velocity){if(!Number.isFinite(v)||v<=0)throw Error('Invalid velocity');vmax=Math.max(vmax,v);}
 if(vmax*dt*Math.hypot(1/dx,1/dy,1/dz)>WAVE50_CFL)throw Error('3D acoustic CFL exceeded');
 if(!Array.isArray(sources)||!Array.isArray(receivers)||(sources.length+receivers.length)*nt>5000000)throw Error('3D acquisition budget exceeded');
 const index=q=>{if(![q.x,q.y,q.z].every(Number.isInteger)||q.x<1||q.x>=nx-1||q.y<1||q.y>=ny-1||q.z<1||q.z>=nz-1)throw Error('3D geometry outside interior');return(q.x*ny+q.y)*nz+q.z;};
 const si=sources.map(q=>{if(!q.samples||q.samples.length!==nt||!Array.from(q.samples).every(Number.isFinite))throw Error('Invalid source samples');return index(q);}),ri=receivers.map(index),traces=ri.map(()=>new Float64Array(nt));
 let prev=new Float64Array(N),cur=new Float64Array(N),next=new Float64Array(N);
 const axisX=waveAxis50(nx),axisY=waveAxis50(ny),axisZ=waveAxis50(nz),sx=ny*nz,sy=nz,ax=(dt/dx)**2,ay=(dt/dy)**2,az=(dt/dz)**2;
 for(let t=0;t<nt;t++){
 for(let x=1;x<nx-1;x++)for(let y=1;y<ny-1;y++)for(let z=1;z<nz-1;z++){const i=(x*ny+y)*nz+z,c=cur[i];next[i]=2*c-prev[i]+velocity[i]**2*(ax*second50(cur,i,x,axisX,sx)+ay*second50(cur,i,y,axisY,sy)+az*second50(cur,i,z,axisZ,1));}
 for(let j=0;j<si.length;j++)next[si[j]]+=dt*dt*sources[j].samples[t];for(let j=0;j<ri.length;j++)traces[j][t]=next[ri[j]];[prev,cur,next]=[cur,next,prev];
 }
 if(!cur.every(Number.isFinite)||traces.some(a=>!a.every(Number.isFinite)))throw Error('Nonfinite 3D acoustic output');
 return {field:cur,traces,dt,nt};
}

// 2D elastic P-SV modelling for isotropic and VTI media, with water layers. Velocity and stress on
// the standard staggered grid, eighth order in space and second in time, convolutional absorbing
// layers. A free surface uses fourth-order one-sided differences (Kristek et al., 2002).
// Self-contained so it can run in a worker.

// Stiffness from velocities along the vertical axis, density and Thomsen parameters.
function elasticStiffness(vp,vs,rho,eps=0,delta=0){
 const c33=rho*vp*vp,c55=rho*vs*vs,m=c33-c55,s=2*delta*c33*m+m*m,c11=c33*(1+2*eps),c13=Math.sqrt(s)-c55;
 if(!(vp>0&&rho>0&&vs>=0&&Number.isFinite(c33)))throw Error('Invalid velocity or density.');
 if(!(m>0&&s>=0&&c11*c33>=c13*c13*(1-1e-6)&&c11-c55>0))throw Error('Vs, epsilon or delta is not physical for elastic waves (Vp '+Math.round(vp)+', Vs '+Math.round(vs)+' m/s).');
 return [c11,c13,c33,c55];
}
// Long-wave equivalent of thin horizontal layers (Backus, 1962). rows: stiffness of equal parts.
function elasticAverage(rows){
 const n=rows.length;let i33=0,i55=0,r=0,a=0;
 for(const [c11,c13,c33,c55] of rows){i33+=1/c33/n;i55+=c55?1/c55/n:Infinity;r+=c13/c33/n;a+=(c11-c13*c13/c33)/n;}
 return [a+r*r/i33,r/i33,1/i33,1/i55];
}

// p: plan with p.elastic. model: x-major. c11, c13, c33 and rho belong to nodes. c55 and rhoz belong to
// half a cell below, where shear stress and vertical velocity live. This keeps a seabed at its true depth.
// shot: {x,z,type} in nodes, type 'explosion' or 'force' (vertical, positive down).
// Builds the staggered model from material(i, z) -> [stiffness, density] with parts samples per cell.
function elasticModel(p,material,parts=4,column=null){
 const m=Object.fromEntries(['c11','c13','c33','c55','rho','rhoz'].map(k=>[k,new Float32Array(p.nx*p.nz)])),half=parts/2;
 const fill=i=>{
  const all=[];for(let q=0;q<parts*p.nz+parts;q++)all.push(material(i,Math.max(0,(q+.5-half)/parts*p.hz)));
  for(let j=0;j<p.nz;j++){
   const k=i*p.nz+j,node=all.slice(j*parts,(j+1)*parts),below=all.slice(j*parts+half,(j+1)*parts+half),e=elasticAverage(node.map(r=>r[0]));
   m.c11[k]=e[0];m.c13[k]=e[1];m.c33[k]=e[2];m.rho[k]=node.reduce((a,r)=>a+r[1],0)/parts;
   m.c55[k]=elasticAverage(below.map(r=>r[0]))[3];m.rhoz[k]=below.reduce((a,r)=>a+r[1],0)/parts;
  }
 };
 if(column!==null)return {model:m,fill};
 for(let i=0;i<p.nx;i++)fill(i);return m;
}
// Returns pressure, vertical (positive down) and horizontal particle velocity, one block after another.
function waveSolveElastic(p,model,{shot,receiverZ,frames=0,compiled=true},progress=()=>{}){
 const {nx,nz,h,hz,dt,every,ns,nt,lead,freq,free}=p,n=20,H=4,{c11,c13,c33,c55,rho,rhoz}=model,force=shot?.type==='force';
 for(const a of [c11,c13,c33,c55,rho,rhoz])if(a?.length!==nx*nz)throw Error('Model does not match the grid.');
 if(!Number.isInteger(receiverZ)||receiverZ<0||receiverZ>=nz)throw Error('Receiver depth is outside the model.');
 if(!shot||!(Number.isInteger(shot.x)&&Number.isInteger(shot.z)&&shot.x>=0&&shot.x<nx&&shot.z>=(free&&!force?1:0)&&shot.z<nz))throw Error('Source is outside the model.');
 const top=free?0:n,X=nx+2*n,Z=nz+top+n,S=Z+2*H,N=(X+2*H)*S,at=(i,j)=>(i+H)*S+j+H;
 const kernel=compiled?waveCompiled(11*N+12*(X+Z)+4*2*n*2*(X+Z)+256):null,array=c=>kernel?kernel.array(c):new Float32Array(c);
 const [K11,K13,K33,K55,bx,bz,A,B,T,U,W]=Array.from({length:11},()=>array(N)),q=(i,j)=>Math.max(0,Math.min(nx-1,i-n))*nz+Math.max(0,Math.min(nz-1,j-top)),g=dt/h,r=hz/h,r2=r*r;
 // Unequal spacing is an exact change of variables: T = shear stress/r, B = vertical stress/r², W = r·vz.
 let vmax=0;
 for(let i=0;i<X;i++)for(let j=0;j<Z;j++){
  const k=at(i,j),m=q(i,j),e=q(i+1,j),d=rho[m];
  if(!(d>0&&rhoz[m]>0&&c33[m]>0&&c11[m]>0&&c55[m]>=0))throw Error('Invalid elastic properties.');
  K11[k]=g*c11[m];K13[k]=g*c13[m]/r2;K33[k]=g*c33[m]/(r2*r2);
  // Shear stress vanishes wherever the cell touches water.
  K55[k]=c55[m]&&c55[e]?g*2/(1/c55[m]+1/c55[e])/r2:0;
  bx[k]=2*g/(d+rho[e]);bz[k]=g*r2/rhoz[m];
  vmax=Math.max(vmax,Math.sqrt(Math.max(c11[m],c33[m])/d));
 }
 if(vmax*g*Math.hypot(1,1/r)*1.2863>=1)throw Error('Unstable time step.');
 // Zero vertical stress on the surface fixes the vertical strain there.
 const surface=new Float64Array(X),stiff=new Float64Array(X);
 if(free)for(let i=0;i<X;i++){const k=at(i,0);surface[i]=K13[k]/K33[k];stiff[i]=K33[k];K11[k]-=K13[k]*surface[i];K13[k]=K33[k]=0;}
 const d0=3*vmax*Math.log(1e6)/(2*n*h);
 const taper=(count,first,last,extra)=>[0,.5].map(e=>{const a=array(count),b=array(count),c=array(count);for(let i=0;i<count;i++){const x=i+e,u=Math.min(1,Math.max(first?(n-x)/n:0,last?(x-(count-1-n))/n:0,0)),d=d0*u*u,f=Math.PI*freq*(1-u);b[i]=u?Math.exp(-(d+f)*dt):0;a[i]=u?d/(d+f)*(b[i]-1):0;c[i]=Math.exp(-extra*d*dt);}return [a,b,c];});
 // Waves guided by soft surface layers can grow in the side layers without a little plain damping.
 const tx=taper(X,true,true,waveLimits.elasticDamping),tz=taper(Z,!free,true,0);
 // The last sample of a strip that starts at the model edge keeps zero damping.
 const strips=[[0,n,0,Z,S],[X-1-n,X,0,Z,S],[0,X,Z-1-n,Z,1],...(free?[]:[[0,X,0,n,1]])].map(r=>[r,Array.from({length:4},()=>array((r[1]-r[0])*(r[3]-r[2])))]);
 const w1=1225/1024,w2=-245/3072,w3=49/5120,w4=-5/7168;
 const fw=(f,k,D)=>w1*(f[k+D]-f[k])+w2*(f[k+2*D]-f[k-D])+w3*(f[k+3*D]-f[k-2*D])+w4*(f[k+4*D]-f[k-3*D]);
 const bw=(f,k,D)=>w1*(f[k]-f[k-D])+w2*(f[k+D]-f[k-2*D])+w3*(f[k+2*D]-f[k-3*D])+w4*(f[k+3*D]-f[k-4*D]);
 // Each entry: half-node derivative, field, target and multiplier, second target and multiplier.
 const terms={velocity:D=>D===1?[[0,T,U,bx,U,bx],[1,B,W,bz,W,bz]]:[[1,A,U,bx,U,bx],[0,T,W,bz,W,bz]],stress:D=>D===1?[[0,W,A,K13,B,K33],[1,U,T,K55,T,K55]]:[[0,U,A,K11,B,K13],[1,W,T,K55,T,K55]]};
 const absorb=(kind,l0,l1,m0,m1)=>{for(const [[i0,i1,j0,j1,D],memory] of strips){
  if(l1<=i0||l0>=i1||m1<=j0||m0>=j1)continue;
  terms[kind](D).forEach(([half,f,t,m,v,l],e)=>{
   const y=memory[(kind==='stress'?2:0)+e],[a,b,c]=(D===1?tz:tx)[half];
   if(kernel)kernel.elasticAbsorb(S,i0,i1,j0,j1,D,half,...[f,t,v,m,l,y,a,b,c].map(x=>x.byteOffset));
   else for(let i=i0,z=0;i<i1;i++)for(let j=j0;j<j1;j++,z++){const k=at(i,j),e=D===1?j:i;y[z]=b[e]*y[z]+a[e]*(half?fw(f,k,D):bw(f,k,D));t[k]=c[e]*(t[k]+m[k]*y[z]);if(v!==t)v[k]=c[e]*(v[k]+l[k]*y[z]);}
  });
 }};
 // Vertical differences for the four rows below a free surface. Weights start at the first sample.
 const c4=[1/24,-9/8,9/8,-1/24],c6=[-3/640,25/384,-75/64,75/64,-25/384,3/640],c8=[-w4,-w3,-w2,-w1,w1,w2,w3,w4];
 const one=[-11/12,17/24,3/8,-5/24,1/24];
 const rowsT=[[35/8,-35/24,21/40,-5/56],[-31/24,29/24,-3/40,1/168],c4,c6],rowsW=[[0],[-577/528,201/176,-9/176,1/528],c4,c6],rowsN=[one,c4,c6,c8];
 const down=(f,k,w)=>{let s=0;for(let i=0;i<w.length;i++)s+=w[i]*f[k+i];return s;};
 const near=4,traces=new Float32Array(3*nx*ns),movie=[];
 const step=Math.max(1,Math.ceil(Math.max(nx,nz)/360)),mx=Math.ceil(nx/step),mz=Math.ceil(nz/step),gap=frames?Math.max(1,Math.floor((ns-1)/frames)):0;
 // Fourth-order interpolation between nodes and half nodes, or quadratic extrapolation to the surface.
 const depths=j=>free&&j<2?(j?[3/8,3/4,-1/8]:[15/8,-5/4,3/8]).map((w,d)=>[d,w]):[[-2,-1/16],[-1,9/16],[0,9/16],[1,-1/16]].map(([d,w])=>[j+d,w]);
 const zr=depths(receiverZ+top),row=receiverZ+top,previous=new Float64Array(2*nx),now=new Float64Array(2*nx);
 const sample=out=>{for(let i=0;i<nx;i++){let v=0;for(const [j,w] of zr)v+=w*W[at(i+n,j)];const k=at(i+n,row);out[i]=v/r;out[nx+i]=(9*(U[k]+U[k-S])-U[k+S]-U[k-2*S])/16;}};
 const source=[],ks=at(shot.x+n,shot.z+top),ms=shot.x*nz+shot.z;
 // An explosion in water gives the same pressure as waveSolve. A force is a line load with a 1 N/m Ricker pulse.
 // At a free surface the force is a vertical traction on the surface node.
 const push=force&&free&&!shot.z;let load=0;
 if(push);else if(force)for(const [j,w] of depths(shot.z+top)){const k=at(shot.x+n,j);source.push([k,w*bz[k]/(h*r2)]);}
 else source.push([ks,-dt*c33[ms]/rho[ms]/(h*hz)]);
 for(let t=0;t<=nt;t++){
  const s=t-lead;
  if(s>=0&&s%every===0&&gap&&(s/every)%gap===0&&movie.length<=frames){
   const f=new Float32Array(mx*mz);for(let i=0;i<mx;i++)for(let j=0;j<mz;j++){const k=at(i*step+n,j*step+top);f[i*mz+j]=(W[k]+W[k-1])/2/r;}
   movie.push({time:s/every*p.sample,data:f});
  }
  // Velocities are half a step apart from stresses, so the two nearest are averaged.
  const record=s>=0&&s%every===0;if(record){sample(previous);const j=s/every;for(let i=0;i<nx;i++){const k=at(i+n,row);traces[i*ns+j]=-(A[k]+r2*B[k])/2;}}
  const reach=Math.ceil(vmax*t*g/Math.min(1,r))+12,i0=Math.max(0,shot.x+n-reach),i1=Math.min(X,shot.x+n+reach+1),j0=Math.max(0,shot.z+top-reach),j1=Math.min(Z,shot.z+top+reach+1),deep=free?Math.max(near,j0):j0;
  if(free&&j0<near)for(let i=i0;i<i1;i++)for(let j=0;j<near;j++){
   const k=at(i,j),z=k-j;
   U[k]+=bx[k]*(fw(A,k,S)+down(T,z,rowsT[j]));W[k]+=bz[k]*(bw(T,k,S)+down(B,z,rowsN[j]));
  }
  if(kernel)kernel.elasticVelocity(S,i0,i1,deep,j1,...[A,B,T,U,W,bx,bz].map(a=>a.byteOffset));
  else for(let i=i0;i<i1;i++)for(let j=deep;j<j1;j++){const k=at(i,j);U[k]+=bx[k]*(fw(A,k,S)+bw(T,k,1));W[k]+=bz[k]*(bw(T,k,S)+fw(B,k,1));}
  absorb('velocity',i0,i1,j0,j1);
  const pulse=time=>{const y=(Math.PI*freq*time)**2;return y>60?0:force?(1-2*y)*Math.exp(-y):time*Math.exp(-y);};
  if(force){const w=pulse((t-lead)*dt);if(w)for(const [k,a] of source)W[k]+=a*w;}
  if(record){sample(now);const j=s/every;for(let i=0;i<nx;i++){traces[(nx+i)*ns+j]=(previous[i]+now[i])/2;traces[(2*nx+i)*ns+j]=(previous[nx+i]+now[nx+i])/2;}}
  if(t===nt)break;
  let change=0;if(push){const v=-pulse((t+1-lead)*dt)/(h*r2);change=v-load;load=v;}
  if(free&&j0<near)for(let i=i0;i<i1;i++){
   const k0=at(i,0),ex0=bw(U,k0,S),added=i===shot.x+n?change:0,ez0=added/stiff[i]-surface[i]*ex0;
   if(added){B[k0]+=added;A[k0]+=surface[i]*added;}
   for(let j=0;j<near;j++){
    const k=at(i,j),z=k-j,x=j?bw(U,k,S):ex0,y=j?down(W,z,rowsW[j])+(j===1?-ez0/22:0):0;
    A[k]+=K11[k]*x+K13[k]*y;B[k]+=K13[k]*x+K33[k]*y;T[k]+=K55[k]*(down(U,z,rowsN[j])+fw(W,k,S));
   }
  }
  if(kernel)kernel.elasticStress(S,i0,i1,deep,j1,...[A,B,T,U,W,K11,K13,K33,K55].map(a=>a.byteOffset));
  else for(let i=i0;i<i1;i++)for(let j=deep;j<j1;j++){const k=at(i,j),x=bw(U,k,S),y=bw(W,k,1);A[k]+=K11[k]*x+K13[k]*y;B[k]+=K13[k]*x+K33[k]*y;T[k]+=K55[k]*(fw(U,k,1)+fw(W,k,S));}
  absorb('stress',i0,i1,j0,j1);
  if(!force){const w=pulse((t+.5-lead)*dt);if(w)for(const [k,a] of source){A[k]+=a*w;B[k]+=a*w/r2;}}
  if(t%50===0)progress(t/nt);
 }
 waveTimeCorrection(traces,ns,p.sample,dt,freq*4);
 for(let i=0;i<traces.length;i++)if(!Number.isFinite(traces[i]))throw Error('Wavefield became non-finite.');
 return {traces,movie,mx,mz,step,compiled:!!kernel};
}

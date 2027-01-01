/* Which physics matters. One solver holds all of it: P and S waves, density, layered (VTI) anisotropy, absorption and a free surface.
   Each further run leaves one of them out, on the same grid with the same step, so that every difference comes from the physics alone.
   Stress and velocity on staggered grids, fourth order in space and second in time. Absorption follows one standard linear solid,
   exact at the peak frequency, and keeps the velocity there. */
function physicsRankLibrary(){
'use strict';
const {max,min,ceil,floor,round,sqrt,exp,PI}=Math,a0=9/8,a1=-1/24,PAD=45;
const parts=[['shear','Shear waves'],['density','Changes in density'],['layers','Anisotropy'],['loss','Absorption'],['surface','Free surface']];
// o: {L, depth, f, T, sx, sz, rz, every, dt}; lo: slowest speed that must be drawn, hi: fastest P velocity along the beds
function plan(o,lo,hi){
 const h=min(lo/(10*o.f),max(2,o.depth/50)),nx=ceil(o.L/h)+1,nz=ceil(o.depth/h)+1,Nx=nx+2*PAD,Nz=nz+2*PAD,sub=max(1,ceil(o.dt/(.5*h/hi))),ns=round(o.T/o.dt)+1;
 return {h,nx,nz,Nx,Nz,sub,ns,dt:o.dt/sub,cells:Nx*Nz,work:Nx*Nz*((ns-1)*sub+ceil(1.25/o.f/o.dt)*sub)};
}
/* rock: vp, vs, rho (g/cm3), eps, del, qp, qs on nx by nz, column by column. out: the name of the physics left out, or ''. */
function* run(out,rock,o,p){
 const {h,nx,nz,Nx,Nz,sub,ns,dt}=p,N=Nx*Nz,up=PAD,free=out!=='surface',make=()=>new Float32Array(N),g=dt/h,src=min(nz-1,max(1,round(o.sz/h))),rec=min(nz-1,max(o.land?0:1,round(o.rz/h))),is=PAD+round(o.sx/h),own=rock.rho[(is-PAD)*nz+src]||1;
 const c11=make(),c33=make(),c13=make(),c55=make(),R=make(),tp=make(),ts=make(),w0=2*PI*o.f,ratio=q=>{if(!(q>0)||out==='loss')return 1;const a=(sqrt(1+1/(q*q))-1/q)/w0;return 1/(w0*w0*a*a)};
 for(let i=0;i<Nx;i++)for(let j=0;j<Nz;j++){
  const k=i*Nz+j,s=min(nx-1,max(0,i-PAD))*nz+min(nz-1,max(0,j-up)),v=rock.vp[s],u=out==='shear'?0:rock.vs[s],r=out==='density'?own:rock.rho[s];let e=out==='layers'?0:rock.eps[s],d=out==='layers'?0:rock.del[s];if(!u)d=min(d,e);
  const P=v*v,S=u*u;R[k]=r;c33[k]=r*P;c11[k]=r*P*(1+2*e);c55[k]=r*S;c13[k]=r*(sqrt(max(0,(P-S)*(P*(1+2*d)-S)))-S);tp[k]=ratio(rock.qp[s]);ts[k]=u?ratio(rock.qs[s]):1;
 }
 // Stiffness at once (U) and the part that gives way (D): the speed at the peak frequency stays as in the model
 const some=tp.some(v=>v!==1)||ts.some(v=>v!==1),tau=1/w0,keep=(1-dt/(2*tau))/(1+dt/(2*tau)),feed=-dt/tau/(1+dt/(2*tau)),Sx=make(),Dx=some&&make(),Bx=make(),Bz=make(),Dp=some&&make();
 for(let i=0;i<Nx;i++)for(let j=0;j<Nz;j++){const k=i*Nz+j,x=i<Nx-1?k+Nz:k,z=j<Nz-1?k+1:k,d=i<Nx-1&&j<Nz-1?k+Nz+1:k;Bx[k]=2*g/(R[k]+R[x]);Bz[k]=2*g/(R[k]+R[z]);
  const q=c55[k]&&c55[x]&&c55[z]&&c55[d]?4/(1/c55[k]+1/c55[x]+1/c55[z]+1/c55[d]):0,t=.25*(ts[k]+ts[x]+ts[z]+ts[d]),m=sqrt(t);Sx[k]=q*m;if(some)Dx[k]=q*(m-1/m)}
 for(let k=0;k<N;k++){const m=sqrt(tp[k]),d=m-1/m;if(some)Dp[k]=d/m;c11[k]*=m;c33[k]*=m;c13[k]*=m}
 const vx=make(),vz=make(),xx=make(),zz=make(),xz=make(),rx=some&&make(),rz=some&&make(),rs=some&&make(),damp=make();
 for(let i=0;i<Nx;i++)for(let j=0;j<Nz;j++){const e=max(0,PAD-i,i-(Nx-1-PAD),j-(Nz-1-PAD),free?0:PAD-j)/PAD;damp[i*Nz+j]=exp(-.055*e*e)}
 const top=free?up:2,end=Nz-2,M=floor(o.L/o.every+1e-6)+1,data=new Float32Array(M*ns),early=ceil(1.25/o.f/o.dt)*sub,total=early+(ns-1)*sub,at=Array.from({length:M},(_,i)=>(PAD+min(nx-1,round(i*o.every/h)))*Nz+up+rec);
 for(let n=0;n<=total;n++){
  if(n>=early&&(n-early)%sub===0){const q=(n-early)/sub;for(let i=0;i<M;i++)data[i*ns+q]=o.land?-vz[at[i]]*own*1500:-.5*(xx[at[i]]+zz[at[i]])}if(n===total)break;
  if(free)for(let i=0;i<Nx;i++){const k=i*Nz+up;zz[k]=0;zz[k-1]=-zz[k+1];zz[k-2]=-zz[k+2];xz[k-1]=-xz[k];xz[k-2]=-xz[k+1]}
  for(let i=2;i<Nx-2;i++)for(let k=i*Nz+top,e=i*Nz+end;k<e;k++){
   vx[k]=(vx[k]+Bx[k]*(a0*(xx[k+Nz]-xx[k])+a1*(xx[k+2*Nz]-xx[k-Nz])+a0*(xz[k]-xz[k-1])+a1*(xz[k+1]-xz[k-2])))*damp[k];
   vz[k]=(vz[k]+Bz[k]*(a0*(xz[k]-xz[k-Nz])+a1*(xz[k+Nz]-xz[k-2*Nz])+a0*(zz[k+1]-zz[k])+a1*(zz[k+2]-zz[k-1])))*damp[k];
  }
  for(let i=2;i<Nx-2;i++)for(let j=top,k=i*Nz+top;j<end;j++,k++){
   const near=free&&j<up+2,ex=g*(a0*(vx[k]-vx[k-Nz])+a1*(vx[k+Nz]-vx[k-2*Nz])),es=g*((near?vx[k+1]-vx[k]:a0*(vx[k+1]-vx[k])+a1*(vx[k+2]-vx[k-1]))+a0*(vz[k+Nz]-vz[k])+a1*(vz[k+2*Nz]-vz[k-Nz])),f=damp[k];
   // At the free surface nothing pushes back, which fixes the vertical strain
   const ez=free&&j===up?-c13[k]/c33[k]*ex:g*(near?vz[k]-vz[k-1]:a0*(vz[k]-vz[k-1])+a1*(vz[k+1]-vz[k-2])),sx=c11[k]*ex+c13[k]*ez,sz=c13[k]*ex+c33[k]*ez,st=Sx[k]*es;
   if(some){const a=rx[k],b=rz[k],c=rs[k],A=rx[k]=(keep*a+feed*Dp[k]*sx)*f,B=rz[k]=(keep*b+feed*Dp[k]*sz)*f,C=rs[k]=(keep*c+feed*Dx[k]*es)*f;xx[k]=(xx[k]+sx+.5*(a+A))*f;zz[k]=(zz[k]+sz+.5*(b+B))*f;xz[k]=(xz[k]+st+.5*(c+C))*f}
   else{xx[k]=(xx[k]+sx)*f;zz[k]=(zz[k]+sz)*f;xz[k]=(xz[k]+st)*f}
  }
  const t=(n-early)*dt,b=(PI*o.f*t)**2,s=dt*(1-2*b)*exp(-b)*1e4/(h*h),k=is*Nz+up+src;xx[k]+=s;zz[k]+=s;
  if(n%10===9)yield n/total;
 }
 return {out,data,M,ns,x:Array.from({length:M},(_,i)=>min(nx-1,round(i*o.every/h))*h),sx:(is-PAD)*h};
}
/* How much a run differs from the full one: in a window around the echo of the target, and in the whole record.
   part: size of the difference against the full record. shift: time in ms that fits best. db: change of strength. */
function compare(full,less,o,echo){
 const {M,ns}=full,half=1.1/o.f,most=round(.04/o.dt),by=new Float32Array(M);let e=0,d=0,E=0,G=0,l=0;const c=new Float64Array(2*most+1);
 for(let i=0;i<M;i++){const t=echo(full.x[i]-full.sx),j0=max(0,round((t-half)/o.dt)),j1=min(ns-1,round((t+half)/o.dt));let a=0,b=0;
  for(let j=0;j<ns;j++){const u=full.data[i*ns+j],v=less.data[i*ns+j];E+=u*u;G+=(u-v)**2;if(j>=j0&&j<=j1){a+=u*u;b+=(u-v)**2;l+=v*v;for(let s=-most;s<=most;s++){const w=j+s;if(w>=0&&w<ns)c[s+most]+=u*less.data[i*ns+w]}}}
  by[i]=a?sqrt(b/a):0;e+=a;d+=b}
 let k=0;for(let s=0;s<c.length;s++)if(c[s]>c[k])k=s;let u=0;if(k&&k<c.length-1){const q=c[k-1]-2*c[k]+c[k+1];if(q<0)u=.5*(c[k-1]-c[k+1])/q}
 return {part:sqrt(d/(e||1)),all:sqrt(G/(E||1)),shift:1000*(k-most+u)*o.dt,db:10*Math.log10((l||1e-30)/(e||1e-30)),by};
}
const whole=(...a)=>{const it=run(...a);for(;;){const r=it.next();if(r.done)return r.value}};
return {plan,run,whole,compare,parts};
}
const physicsRank=physicsRankLibrary();

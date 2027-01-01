/* A shot in its parts. The pressure p of the shot is split exactly:
   direct + primaries + internal multiples + ghosts + surface multiples = the whole shot with a free surface.
   With the impedance Z = rho v the wave equation reads  p_tt = v d(v dp) - v^2 d(ln Z) dp.  The first term bends waves and keeps their times,
   the second one reflects them. So a wave without the second term is the direct and diving wave, one pass through it gives the primaries,
   and all further passes give internal multiples and what transmission takes away.
   Ghosts come from a mirrored source and mirrored receivers above the sea. What the free surface adds beyond them are surface multiples. */
function shotPartsLibrary(){
'use strict';
const {max,min,ceil,floor,round,sqrt,exp,PI,abs}=Math,C=[1225/1024,-245/3072,49/5120,-5/7168],PAD=50;
// o: {L, depth, f, T, sx, sz, rz, every, dt}, lo and hi: slowest and fastest velocity. Times are in s, lengths in m.
function plan(o,lo,hi){
 const h=min(lo/(9.5*o.f),max(2,o.depth/40)),nx=ceil(o.L/h)+1,nz=ceil(o.depth/h)+1,up=PAD+ceil(max(o.sz,o.rz)/h)+6,sub=max(1,ceil(o.dt/(.44*h/hi))),ns=round(o.T/o.dt)+1,Nx=nx+2*PAD,Nz=up+nz+PAD,steps=(ns-1+ceil(1.25/o.f/o.dt))*sub;
 return {h,nx,nz,up,Nx,Nz,sub,ns,steps,dt:o.dt/sub,cells:Nx*Nz,work:Nx*Nz*steps};
}
/* One run. rock: {vp, rho} on nx by nz, column by column. kind: 'parts' (direct wave and primaries), 'full' (all waves without a surface), 'mirror' (source above the sea) or 'surface'. */
function* run(kind,rock,o,p){
 const {h,nx,nz,up,Nx,Nz,sub,ns,dt}=p,N=Nx*Nz,v=new Float32Array(N),r=new Float32Array(N),at=(i,j)=>i*Nz+j;
 for(let i=0;i<Nx;i++)for(let j=0;j<Nz;j++){const a=min(nx-1,max(0,i-PAD)),d=kind==='surface'?abs(j-up):j-up,b=min(nz-1,max(0,d)),k=a*nz+b;v[at(i,j)]=rock.vp[k];r[at(i,j)]=rock.rho[k]}
 // Between two points the mean counts. bx, bz: 1/rho for the real rock, v for rock of even impedance.
 const half=f=>{const x=new Float32Array(N),z=new Float32Array(N);for(let i=0;i<Nx;i++)for(let j=0;j<Nz;j++){const k=at(i,j);x[k]=i<Nx-1?.5*(f(k)+f(k+Nz)):f(k);z[k]=j<Nz-1?.5*(f(k)+f(k+1)):f(k)}return [x,z]};
 const real=half(k=>1/r[k]),even=kind==='parts'?half(k=>v[k]):null,g=(dt/h)**2,mr=Float32Array.from(v,(a,k)=>g*r[k]*a*a),me=kind==='parts'?Float32Array.from(v,a=>g*a):null,qx=new Float32Array(N),qz=new Float32Array(N),[c0,c1,c2,c3]=C;
 const A=new Float32Array(N),B=new Float32Array(N);for(let i=0;i<Nx;i++)for(let j=0;j<Nz;j++){const e=max(0,PAD-i,i-(Nx-1-PAD),j-(Nz-1-PAD),kind==='surface'?0:PAD-j)/PAD,d=.5*dt*60*v[at(i,j)]/(2*PAD*h)*min(1,e)**3;A[at(i,j)]=1/(1+d);B[at(i,j)]=1-d}
 // out += m d(b d p)
 const act=(p,[bx,bz],m,out)=>{
  for(let i=3;i<Nx-4;i++){const o=i*Nz;for(let j=3;j<Nz-4;j++){const k=o+j;qx[k]=bx[k]*(c0*(p[k+Nz]-p[k])+c1*(p[k+2*Nz]-p[k-Nz])+c2*(p[k+3*Nz]-p[k-2*Nz])+c3*(p[k+4*Nz]-p[k-3*Nz]));qz[k]=bz[k]*(c0*(p[k+1]-p[k])+c1*(p[k+2]-p[k-1])+c2*(p[k+3]-p[k-2])+c3*(p[k+4]-p[k-3]))}}
  for(let i=7;i<Nx-7;i++){const o=i*Nz;for(let j=7;j<Nz-7;j++){const k=o+j;out[k]=m[k]*(c0*(qx[k]-qx[k-Nz]+qz[k]-qz[k-1])+c1*(qx[k+Nz]-qx[k-2*Nz]+qz[k+1]-qz[k-2])+c2*(qx[k+2*Nz]-qx[k-3*Nz]+qz[k+2]-qz[k-3])+c3*(qx[k+3*Nz]-qx[k-4*Nz]+qz[k+3]-qz[k-4]))}}
 };
 // What the steps of ln Z send back of the wave whose flow qx, qz act() left behind
 const step2=(a,b)=>.5*Math.log(r[b]*v[b]/(r[a]*v[a])),ex=even&&Float32Array.from(v,(_,k)=>k+Nz<N?step2(k,k+Nz):0),ez=even&&Float32Array.from(v,(_,k)=>(k+1)%Nz?step2(k,k+1):0),echo=out=>{for(let i=7;i<Nx-7;i++)for(let j=7,k=at(i,7);j<Nz-7;j++,k++)out[k]=-me[k]*(ex[k]*qx[k]+ex[k-Nz]*qx[k-Nz]+ez[k]*qz[k]+ez[k-1]*qz[k-1])};
 const field=()=>({now:new Float32Array(N),old:new Float32Array(N)}),step=(w,a,b,sign)=>{const {now,old}=w;if(b)for(let k=0;k<N;k++)old[k]=A[k]*(2*now[k]-B[k]*old[k]+a[k]+b[k]*sign);else for(let k=0;k<N;k++)old[k]=A[k]*(2*now[k]-B[k]*old[k]+a[k]);w.now=old;w.old=now};
 const waves=kind==='parts'?[field(),field()]:[field()],D=(kind==='parts'?[0,1,2]:[0]).map(()=>new Float32Array(N)),sz=(kind==='mirror'?-1:1)*o.sz/h+up,js=floor(sz),us=sz-js,is=PAD+round(o.sx/h),early=ceil(1.25/o.f/o.dt)*sub,wave=t=>{const a=(PI*o.f*t)**2;return (1-2*a)*exp(-a)};
 const rx=[];for(let x=0;x<=o.L+1e-6;x+=o.every)rx.push(round(x/h));const M=rx.length,low=o.rz/h+up,high=-o.rz/h+up,take=(f,z,i)=>{const j=floor(z),u=z-j,k=at(PAD+rx[i],j);return f[k]*(1-u)+f[k+1]*u},rec=waves.map(()=>[new Float32Array(M*ns),new Float32Array(M*ns)]);
 // Pictures of the waves: every other point, up to 60 in time
 const s=max(1,round(sqrt(nx*nz/22000))),fx=floor((nx-1)/s)+1,fz=floor((nz-1)/s)+1,each=max(1,ceil((ns-1)/59)),frames=waves.map(()=>[]);
 const keep=n=>{for(let w=0;w<waves.length;w++){const f=waves[w].now;for(let i=0;i<M;i++){rec[w][0][i*ns+n]=take(f,low,i);rec[w][1][i*ns+n]=kind==='surface'?0:take(f,high,i)}if(n%each===0){const a=new Float32Array(fx*fz);for(let i=0;i<fx;i++)for(let j=0;j<fz;j++)a[i*fz+j]=f[at(PAD+i*s,up+j*s)];frames[w].push(a)}}};
 const total=early+(ns-1)*sub;
 for(let n=0;n<=total;n++){
  if(n>=early&&(n-early)%sub===0)keep((n-early)/sub);if(n===total)break;
  const amp=wave((n-early)*dt)*dt*dt*1e4/(h*h),put=f=>{for(const [j,u] of [[js,1-us],[js+1,us]]){const k=at(is,j);f[k]+=amp*u*(v[k]/1500)**2*1e3}};
  if(kind==='parts'){
   const [a,b]=waves;act(a.now,even,me,D[0]);echo(D[1]);act(b.now,even,me,D[2]);
   for(let k=0;k<N;k++)D[2][k]+=D[1][k];step(a,D[0]);step(b,D[2]);put(a.now);
  }else{const [a]=waves;act(a.now,real,mr,D[0]);step(a,D[0]);put(a.now);if(kind==='surface'){const f=a.now;for(let i=0;i<Nx;i++){const k=at(i,up);f[k]=0;for(let q=1;q<=9;q++)f[k-q]=-f[k+q]}}}
  if(n%8===7)yield n/total;
 }
 return {kind,rec,frames,M,ns,x:rx.map(i=>i*h),fx,fz,fs:s*h,every:each*o.dt,sx:round(o.sx/h)*h};
}
const names=['Direct and diving waves','Primaries','Internal multiples and losses','Ghosts','Surface multiples'];
const kinds=['parts','full','mirror','surface'];
// The four runs become five parts, as records and as pictures of the waves
function parts(a,all,b,c){
 const n=a.M*a.ns,[[d0],[d1]]=a.rec,[[f0,f1]]=all.rec,[[m0,m1]]=b.rec,[[s0]]=c.rec,rec=names.map(()=>new Float32Array(n));
 for(let k=0;k<n;k++){const g=f0[k]-f1[k]-m0[k]+m1[k];rec[0][k]=d0[k];rec[1][k]=d1[k];rec[2][k]=f0[k]-d0[k]-d1[k];rec[3][k]=g-f0[k];rec[4][k]=s0[k]-g}
 const frames=names.map((_,q)=>a.frames[0].map((_,t)=>{const [x,y]=a.frames.map(l=>l[t]),z=all.frames[0][t],m=b.frames[0][t],s=c.frames[0][t];return q===0?x:q===1?y:q===2?z.map((v,k)=>v-x[k]-y[k]):q===3?m.map(v=>-v):s.map((v,k)=>v-z[k]+m[k])}));
 return {rec,all:s0,frames,n:a.M,ns:a.ns,x:a.x,fx:a.fx,fz:a.fz,fs:a.fs,every:a.every,sx:a.sx};
}
const whole=(run,...a)=>{const it=run(...a);for(;;){const r=it.next();if(r.done)return r.value}};
return {plan,run,parts,names,kinds,all(rock,o,p){return parts(...kinds.map(k=>whole(run,k,rock,o,p)))}};
}
const shotParts=shotPartsLibrary();

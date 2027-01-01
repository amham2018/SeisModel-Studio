// SeisModel Studio | 2-D Born modeling. All data stay in the browser.
(function(){
'use strict';
function solver(){
 const F=n=>new Float32Array(n), clamp=(v,h)=>Math.max(0,Math.min(h,v));
 function grid(l){
  const width=(l.nx-1)*l.dx, depth=(l.nz-1)*l.dz;
  if(!(width>=1&&depth>=1&&Number.isFinite(width+depth)))throw Error('Choose a line with lateral and vertical extent.');
  const h=Math.max(width/260,depth/136,Math.min(l.dx,l.dz)), nx=Math.round(width/h)+1,nz=Math.round(depth/h)+1;
  if(Math.min(nx,nz)<8)throw Error('Choose a less elongated line.');
  const m=F(nx*nz),v=F(m.length),bed=F(nx);
  for(let x=0;x<nx;x++){
   const a=Math.round(x*(l.nx-1)/(nx-1))*l.nz;
   let j=0;while(j<l.nz-1&&l.vsValues[a+j]<1)j++;
   bed[x]=j===l.nz-1?0:Math.round(j*l.dz/h);
   let prev=0;
   for(let z=0;z<nz;z++){
    const i=a+Math.round(z*(l.nz-1)/(nz-1)),k=x*nz+z;
    const imp=l.values[i]*l.rhoValues[i];
    if(!(imp>0&&Number.isFinite(imp)&&l.values[i]>=300&&l.values[i]<=12000))throw Error('Invalid Vp or density on this line.');
    if(z)m[k]=(imp-prev)/(imp+prev);
    prev=imp;v[k]=l.values[i];
   }
  }
  for(let j=0;j<10;j++){
   const b=v.slice();
   for(let x=0;x<nx;x++)for(let z=0;z<nz;z++){
    const k=x*nz+z;
    v[k]=z<bed[x]?1500:(4*b[k]+b[x?k-nz:k]+b[x<nx-1?k+nz:k]+b[z?k-1:k]+b[z<nz-1?k+1:k])/8;
   }
  }
  return {nx,nz,h,m,v,bed};
 }
 function wave(o,dt,G){
  if(o.wave==='Image'){
   const {m,v,nz,h}=G,ac=F(Math.min(nz,48));let speed=0;
   for(let i=0;i<m.length;i++){
    speed+=v[i];
    for(let j=0;j<ac.length&&i%nz+j<nz;j++)ac[j]+=m[i]*m[i+j];
   }
   const step=2*h*m.length/speed,n=Math.ceil(Math.min(.4,(ac.length-1)*step)/dt),w=F(2*n+1);
   for(let i=0;i<=n;i++){
    const t=i*dt/step,j=Math.floor(t),f=t-j;
    w[n+i]=w[n-i]=((1-f)*(ac[j]||0)+f*(ac[j+1]||0))/(ac[0]||1)*(.5+.5*Math.cos(Math.PI*i/n));
   }
   return {n,w};
  }
  const f=o.f,T=o.wave==='Klauder'?o.sweep:1.5/f,n=Math.ceil(T/dt),w=F(2*n+1);
  const sinc=x=>x?Math.sin(Math.PI*x)/(Math.PI*x):1;
  for(let i=-n;i<=n;i++){
   const t=i*dt,u=Math.PI*f*t,r=(a,b)=>(b*b*sinc(b*t)**2-a*a*sinc(a*t)**2)/(b-a);
   w[n+i]=o.wave==='Ricker'?(1-2*u*u)*Math.exp(-u*u):o.wave==='Ormsby'?r(f,1.25*f)-r(.15*f,.3*f):
    Math.cos(2*Math.PI*.6*f*t)*sinc(.8*f*t*(1-Math.abs(t)/T))*Math.max(0,1-Math.abs(t)/T);
  }
  const peak=w[n];for(let i=0;i<w.length;i++)w[i]/=peak;
  return {w,n};
 }
 function geometry(g,o){
  const {nx,h,bed}=g,rows=[];
  if(o.step<h*.99)throw Error('Shot spacing must be at least '+Math.ceil(h)+' m for this grid.');
  for(let j=0;j<o.nodes;j++){
   const x=Math.round((nx-1)/2+(j-(o.nodes-1)/2)*o.spacing/h);
   if(x<0||x>=nx||rows.some(r=>r.x===x))throw Error('Adjust node count or spacing to fit the line.');
   const sx=[];
   for(let k=-Math.floor(o.offset/o.step);k<=Math.floor(o.offset/o.step);k++){
    const s=Math.round(x+k*o.step/h);
    if(s>=0&&s<nx&&s!==sx.at(-1))sx.push(s);
   }
   if(sx.length<2)throw Error('Increase the maximum offset or reduce shot spacing.');
   rows.push({x,sx,z:o.field==='Surface'?0:bed[x]});
  }
  return rows;
 }
 function run(g,o,records,notify=()=>{},predict=false,illum=null){
  const {nx,nz,h,v,m,bed}=g,back=!!records,rows=geometry(g,o);
  if(o.wave!=='Image'&&o.f*o.dt>=400)throw Error('Reduce the output interval or F3.');
  if(o.wave!=='Image'&&o.f*h>Math.min(...v)/3)throw Error('F3 is too high for this grid. Reduce F3.');
  const iso=o.mode==='ISO',e=iso?0:o.eps,d=iso?0:o.del;
  if(d>e||d<0)throw Error('This solver requires 0 ≤ δ ≤ ε.');
  const a=1+2*e,b=Math.sqrt(1+2*d),angle=o.mode==='TTI'?o.dip*Math.PI/180:0,
   sx=Math.sin(angle)*Math.cos(o.azi*Math.PI/180),sz=Math.cos(angle),xx=sx*sx,zz=sz*sz,xz=.5*sx*sz;
  const pad=16,mirror=o.field==='Downgoing',top=pad+(mirror?Math.max(...bed):0),
   H=nz+top+pad,W=nx+2*pad,N=H*W,idx=(x,z)=>(x+pad)*H+top+z,
   scale=(back||predict)?o.velocity/100:1,vmax=Math.max(...v,1500)*scale,
   stride=Math.max(1,Math.ceil(o.dt*.001*vmax*Math.sqrt(a)/(h*.38))),dt=.001*o.dt/stride,
   ns=Math.floor(o.time*1000/o.dt)+1,{w,n}=wave(o,dt,g.signature?{...g,m:g.signature}:g),steps=n+(ns-1)*stride+1;
  if(steps>24000||N*steps*rows.length>3e9||N>250000)throw Error('Reduce duration or node count for this browser run.');
  const damp=F(N),c=F(N),A=F(N),B=F(N),X=F(N),Z=F(N),M=F(N);
  for(let x=0;x<W;x++)for(let z=0;z<H;z++){
   const k=x*H+z,i=clamp(x-pad,nx-1),j=clamp(z-top,nz-1),water=z<top+bed[i];
   c[k]=(((water?1500:v[i*nz+j])*scale*dt/h)**2);
   damp[k]=Math.exp(-.045*Math.max(0,pad-Math.min(x,W-1-x,z,H-1-z))**2);
   A[k]=water?1:a;B[k]=water?1:b;X[k]=water?0:xx;Z[k]=water?1:zz;M[k]=water?0:xz;
  }
  const state=()=>({p:F(N),q:F(N),u:F(N),r:F(N)}),L=F(N),R=F(N);
  // Spatial increment C diag(D_perp,D_axis). Transpose scatters each
  // stencil with its own coefficients, including at the water interface.
  function step(s,adj){
   const {p,q,u,r}=s;
   if(adj){L.fill(0);R.fill(0)}
   for(let x=1;x<W-1;x++)for(let k=x*H+1,end=k+H-2;k<end;k++){
    const h1=k-H,h2=k+H;
    if(adj){
     const t=c[k]*damp[k],l=t*(A[k]*p[k]+B[k]*q[k]),y=t*(B[k]*p[k]+q[k]);
     const f=(1-X[k])*l,g1=(1-Z[k])*l,j=-M[k]*l;
     L[k]-=2*(f+g1);L[h1]+=f;L[h2]+=f;L[k-1]+=g1;L[k+1]+=g1;
     L[h2+1]+=j;L[h1-1]+=j;L[h2-1]-=j;L[h1+1]-=j;
     const f2=X[k]*y,g2=Z[k]*y,j2=M[k]*y;
     R[k]-=2*(f2+g2);R[h1]+=f2;R[h2]+=f2;R[k-1]+=g2;R[k+1]+=g2;
     R[h2+1]+=j2;R[h1-1]+=j2;R[h2-1]-=j2;R[h1+1]-=j2;
    }else{
     const l=(1-X[k])*(p[h1]+p[h2]-2*p[k])+(1-Z[k])*(p[k-1]+p[k+1]-2*p[k])-M[k]*(p[h2+1]+p[h1-1]-p[h2-1]-p[h1+1]),
      y=X[k]*(q[h1]+q[h2]-2*q[k])+Z[k]*(q[k-1]+q[k+1]-2*q[k])+M[k]*(q[h2+1]+q[h1-1]-q[h2-1]-q[h1+1]);
     L[k]=c[k]*(A[k]*l+B[k]*y);R[k]=c[k]*(B[k]*l+y);
    }
   }
   for(let x=1;x<W-1;x++)for(let k=x*H+1,end=k+H-2;k<end;k++){
    const t=damp[k];
    u[k]=t*(2*p[k]-t*u[k])+(adj?1:t)*L[k];
    r[k]=t*(2*q[k]-t*r[k])+(adj?1:t)*R[k];
   }
   s.p=u;s.q=r;s.u=p;s.r=q;
  }
  const image=F(m.length),out=[],sign=mirror?-1:1,loc=Int32Array.from(m,(_,k)=>idx(Math.floor(k/nz),k%nz));
  for(let node=0;node<rows.length;node++){
   const row=rows[node],src=idx(row.x,sign*row.z),rec=row.sx.map(x=>idx(x,Math.round(o.source/h))),
    data=back?records[node].data:F(ns*rec.length),s=state(),incident=state();
   if(Math.round(o.source/h)>=nz)throw Error('Source lies below model.');
   function light(t,field,offset){
    step(incident,false);
    if(t<w.length){incident.p[src]+=sign*w[t];incident.q[src]+=sign*w[t]}
    for(let i=0;i<m.length;i++){const k=loc[i];field[offset+i]=.5*(L[k]+R[k])}
   }
   const frame=F(m.length),block=Math.ceil(Math.sqrt(4*N*steps/m.length)),check=[],chunk=back?F(block*m.length):null;
   if(back&&4*(4*N*Math.ceil(steps/block)+chunk.length)>290e6)throw Error('Reduce time or sweep duration for checkpoint memory.');
   for(let t=0;t<steps;t++){
    if(back&&t%block===0)check.push([incident.p.slice(),incident.q.slice(),incident.u.slice(),incident.r.slice()]);
    light(t,frame,0);
    if(illum)for(let i=0;i<m.length;i++)illum[i]+=frame[i]*frame[i];
    if(!back){
     step(s,false);
     for(let i=0;i<m.length;i++){const k=loc[i],f=m[i]*frame[i];s.p[k]+=f;s.q[k]+=f}
     if(t>=n&&(t-n)%stride===0)for(let j=0;j<rec.length;j++)data[j*ns+(t-n)/stride]=.5*(s.p[rec[j]]+s.q[rec[j]]);
    }
    if(t%40===0)notify((node+t/steps*(back?.33:1))/rows.length);
   }
   if(back)while(check.length){
    [incident.p,incident.q,incident.u,incident.r]=check.pop();
    const first=check.length*block,last=Math.min(steps,first+block);
    for(let t=first;t<last;t++)light(t,chunk,(t-first)*m.length);
    for(let t=last-1;t>=first;t--){
     if(t>=n&&(t-n)%stride===0)for(let j=0;j<rec.length;j++){
      const r=.5*data[j*ns+(t-n)/stride];s.p[rec[j]]+=r;s.q[rec[j]]+=r;
     }
     const off=(t-first)*m.length;
     for(let i=0;i<m.length;i++){const k=loc[i];image[i]+=chunk[off+i]*(s.p[k]+s.q[k])}
     step(s,true);
    }
    notify((node+1-.67*first/steps)/rows.length);
   }
   out.push({...row,data,ns});
   if(!back&&data.some(x=>!Number.isFinite(x)))throw Error('Unstable wavefield. Lower anisotropy.');
  }
  if(back&&image.some(x=>!Number.isFinite(x)))throw Error('Unstable image.');
  return back?image:out;
 }
  // CGLS on the discrete Born pair. Only the scattering weights vary.
 // Keep the source (including an image-derived wavelet) fixed for all passes.
 const dot=(x,y)=>{let r=0;for(let i=0;i<x.length;i++)r+=x[i]*y[i];return r};
 const power=r=>r.reduce((s,t)=>s+dot(t.data,t.data),0);
 function migrate(g,o,data,notify=()=>{}){
  const it=o.method==='LSRTM'?o.iterations:0;
  if(!Number.isInteger(it)||it<0||it>12)throw Error('Use 1 to 12 iterations.');
  const energy=power(data);
  if(!energy)throw Error('No energy in these gathers. Increase trace length or change the selection.');
  const pass=(k,label)=>p=>notify((k+p)/Math.max(1,2*it),label);
  const illum=it&&o.balance==='On'?new Float64Array(g.m.length):null;
  const first=run(g,o,data,pass(0,'Adjoint imaging'),false,illum);
  // Restrict the unknowns to the picked rectangle, never to the true
  // nonzero samples. Use the same diagonal transform at every iteration.
  const bounds=o.region==='Selection'?g.bounds:null;
  const high=illum?Math.max(...illum):0;
  const weights=first.map((_,i)=>{
   const x=Math.floor(i/g.nz),z=i%g.nz;
   if(bounds&&(x<bounds[0]||z<bounds[1]||x>bounds[2]||z>bounds[3]))return 0;
   return high?Math.sqrt(high/(illum[i]+.0025*high)):1;
  });
  const apply=a=>a.map((v,i)=>v*weights[i]);
  if(!it)return {image:apply(first)};
  const x=F(first.length),p=apply(first),residual=data.map(r=>({...r,data:r.data.slice()}));
  let gamma=dot(first,p);
  const history=[1];
  for(let j=0;j<it&&gamma>0;j++){
   const name='LSRTM '+(j+1)+' / '+it;
   const q=run({...g,m:p,signature:g.signature||g.m},o,null,pass(2*j+1,name+' · predicting gathers'),true);
   const denominator=power(q);
   if(!(denominator>0))break;
   const alpha=gamma/denominator;
   for(let i=0;i<x.length;i++)x[i]+=alpha*p[i];
   residual.forEach((r,k)=>{
    const a=r.data,b=q[k].data;
    for(let i=0;i<a.length;i++)a[i]-=alpha*b[i];
   });
   const misfit=Math.sqrt(power(residual)/energy);
   if(!Number.isFinite(misfit)||misfit>history.at(-1)+1e-5)throw Error('Solver lost precision. Reduce the iteration count.');
   history.push(misfit);
   if(j+1===it||misfit<1e-5)break;
   const gradient=run(g,o,residual,pass(2*j+2,name+' · migrating residual'));
   const z=apply(gradient),next=dot(gradient,z),beta=next/gamma;
   for(let i=0;i<x.length;i++)p[i]=z[i]+beta*p[i];
   gamma=next;
  }
  if(history.length===1)throw Error('No recoverable energy in this model.');
  return {image:x,first,residual,history};
 }
 function model(g,o,tick=()=>{}){
  if(!g.bounds||o.event!=='Subtract')return {rows:run(g,o,null,tick)};
  // Both forward runs share the original image-derived source and Vp.
  const rows=run(g,o,null,p=>tick(.5*p,'Selected event'));
  const full=run({...g,m:g.signature},o,null,p=>tick(.5+.5*p,'Full image'));
  const clean=full.map((r,j)=>({...r,data:r.data.map((v,k)=>v-rows[j].data[k])}));
  return {rows,full,clean};
 }
 return {grid,run,geometry,wave,migrate,model};

}
function segy(rows,o,g,residual=false,kind=""){
 const ns=rows[0].ns,len=240+4*ns,total=rows.reduce((n,r)=>n+r.sx.length,0);
 const buf=new ArrayBuffer(3600+len*total),view=new DataView(buf),u=new Uint8Array(buf);
 u.fill(32,0,3200);
 [(residual?'LSRTM RESIDUAL / ':'SEISMODEL STUDIO / ')+'2D ACOUSTIC BORN '+o.mode+' / '+o.field,
  'FIELD RECORD = NODE. OFFSET = SX - RX. LOCAL METRES. RELATIVE AMPLITUDE.',
  'X GRID '+g.h.toFixed(3)+' M. SOURCE WAVELET '+o.wave+(o.wave==='Image'?'':' F3 '+o.f+' HZ'),
  'Y IS ZERO IN LINE COORDINATES. ELEVATIONS POSITIVE UP.',kind].forEach((s,i)=>u.set(new TextEncoder().encode('C0'+(i+1)+' '+s),80*i));
 const h=(i,x)=>view.setUint16(i,x),w=(i,x)=>view.setInt32(i,Math.round(x));
 h(3216,o.dt*1000);h(3220,ns);h(3224,5);h(3254,1);h(3500,256);h(3502,1);
 let i=0;
 rows.forEach((r,n)=>r.sx.forEach((x,j)=>{
  const k=3600+i*len;++i;
  w(k,i);w(k+4,i);w(k+8,n+1);w(k+12,j+1);w(k+16,x+1);h(k+28,1);
  w(k+36,(x-r.x)*g.h);w(k+40,-r.z*g.h);w(k+48,Math.round(o.source/g.h)*g.h);
  w(k+64,r.z*g.h);h(k+68,1);h(k+70,1);w(k+72,x*g.h);w(k+80,r.x*g.h);h(k+88,1);
  h(k+114,ns);h(k+116,o.dt*1000);w(k+196,x+1);
  for(let t=0;t<ns;t++)view.setFloat32(k+240+t*4,r.data[j*ns+t]);
 }));
 return buf;
}
if(typeof window==='undefined')module.exports={solver,segy};
else window.studioBornEngine={solver,segy};
})();

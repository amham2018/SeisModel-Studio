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
if(typeof window==='undefined'){module.exports={solver,segy};return}
const S=solver();
let dialog,root,g,raw,rows,pair,image,fit,worker,opt,stage=0,mask=null,version=0;
const el=id=>root.getElementById(id),say=t=>el('status').textContent=t;
const fields=[
 ['mode','Propagation',['ISO','VTI','TTI']],['eps','Epsilon',.12,0,.45,.01],['del','Delta',.06,0,.45,.01],
 ['dip','Tilt (°)',25,-90,90,1],['azi','Azimuth from line (°)',0,0,360,1],
 ['field','Geometry',['Downgoing','Upgoing','Surface']],['nodes','Nodes',1,1,32,1],
 ['spacing','Node spacing (m)',1000,1,100000,1],['step','Shot spacing (m)',200,1,20000,1],
 ['offset','Max offset (m)',3000,1,100000,1],['source','Source depth (m)',10,0,1000,1],
 ['wave','Wavelet',['Ricker','Ormsby','Klauder','Image']],['sweep','Sweep (s)',.5,.1,5,.1],
 ['f','F3 (Hz)',10,.1,100,.1],['dt','Output (ms)',4,1,16,1],['time','Length (s)',2,.1,20,.1],
 ['event','Event output',['Isolate','Subtract']],['region','Image area',['Selection','Full']],['balance','Illumination',['On','Off']],
 ['method','Imaging',['Adjoint','LSRTM']],['iterations','Iterations',3,1,12,1],
 ['velocity','Migration Vp (%)',100,60,140,1]];
function init(){
 const host=document.createElement('div');document.body.append(host);root=host.attachShadow({mode:'open'});
 root.innerHTML=`<style>
 *{box-sizing:border-box}dialog{width:min(1310px,97vw);max-width:98vw;max-height:96dvh;background:#f3f6f4;color:#17332b;border:1px solid #c5d6d0;border-radius:14px;padding:0;font:15px/1.4 system-ui,sans-serif;color-scheme:light}dialog::backdrop{background:#071916a8}
 header,nav,footer,.bar{display:flex;align-items:center;gap:9px;flex-wrap:wrap}header,footer{padding:13px 20px;background:white}header{border-bottom:1px solid #d0dcd7}strong{font-size:21px}small,#status{color:#45655b;font-size:13px}.grow{flex:1}nav{padding:12px 16px 0}nav button{flex:1}button,input,select{font:inherit;border-radius:6px;border:1px solid #bfd0c9;color:inherit;background:white;padding:6px 9px;min-width:0}button{cursor:pointer;font-weight:600}button:hover,button.on{background:#def4e9;color:#075b35;border-color:#5aaa83}button.primary{background:#075b35;color:#fff;padding:9px 15px}button:disabled{cursor:default;opacity:.44}
 main{padding:12px 16px;display:grid;grid-template-columns:290px 1fr;gap:14px}aside,article{background:#fff;border:1px solid #d2dfd8;border-radius:9px;padding:14px;min-width:0}aside{display:flex;flex-direction:column;gap:6px}label{display:grid;align-items:center;grid-template-columns:1fr 120px;font-size:14px}label input,label select{padding:5px;width:100%}canvas{width:100%;display:block;touch-action:none;background:#fbfcfc;max-height:40vh}h4{margin:8px 0;font-size:15px}p{margin:7px 0;font-size:13px;color:#48655c}#plots{display:grid;gap:6px}progress{accent-color:#075b35;width:110px}[hidden]{display:none!important}#metrics{background:#ecf6f0;padding:10px 14px;border-left:3px solid #087845;border-radius:5px;font-size:14px}#metrics b{display:block;margin-bottom:5px}#metrics div{display:flex;align-items:center;gap:10px;font-size:13px;font-variant-numeric:tabular-nums}#metrics span{width:74px}#metrics i{height:6px;background:#147951;border-radius:3px}footer{position:sticky;bottom:0;border-top:1px solid #dde9e3}
 details{font-size:13px;margin-top:8px}summary{cursor:pointer}
 @media(max-width:760px){main{grid-template-columns:1fr}article{grid-row:1}nav button{font-size:12px}strong{font-size:18px}label{grid-template-columns:1fr 45%}}
 </style><dialog aria-label="Born modeling"><header><strong>Born modeling</strong><small class="grow">2D acoustic · LSRTM · event subtraction</small><button id="reload">Reload line</button><button id="close">Close</button></header>
 <nav>${['Select image','Demigrate','Remigrate','Compare images'].map((s,i)=>'<button id="tab'+i+'">'+(i+1)+' &nbsp; '+s+'</button>').join('')}</nav>
 <main><aside id="settings">${fields.map(([k,l,v,min,max,step])=>'<label>'+l+(Array.isArray(v)?'<select id="'+k+'">'+v.map(x=>'<option>'+x+'</option>').join('')+'</select>':'<input type="number" id="'+k+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'">')+'</label>').join('')}
 <p id="estimate"></p><button class="primary" id="run">Demigrate</button><button id="stop" hidden>Stop</button></aside>
 <article><div class="bar"><b id="caption" class="grow"></b><button id="reset">Full image</button><select aria-label="Node" id="node"></select><select aria-label="Comparison" id="compare"><option>Images</option><option>Gathers</option></select><button id="res">Residual SEG-Y</button><button id="save">SEG-Y</button><button id="clean" hidden>Event removed SEG-Y</button><button id="csv">Image CSV</button></div>
 <p id="help"></p><div id="metrics" hidden></div><div id="plots"></div><details><summary>Physics, grid and limitations</summary>
 <p>Pick a rectangle on the depth image. Subtract models the entire line and the selection using the same source, then subtracts their synthetic gathers. Every contrast inside the rectangle contributes. The image-derived wavelet always uses the full image. No field data are changed.</p>
 <p>Image area limits reconstruction to the picked rectangle or allows the entire section. Illumination balances LSRTM updates using inverse square root incident energy, capped at 20×. Compare against the unrestricted adjoint. The prior selection can raise correlation by excluding other locations.</p>
 <p>LSRTM iteratively fits the synthetic data by conjugate gradients. Each iteration costs one migration and one demigration. Relative residual is the norm of the remaining samples divided by the original gather norm across all nodes. Image correlation is the normalized dot product with the selected reflectivity. Data fit alone cannot demonstrate image recovery. Image CSV contains raw amplitudes.</p>
 <p>Single scattering with relative amplitudes. The image uses vertical impedance contrasts, with smoothed Vp for propagation. The 2D pseudo-acoustic TI solver uses uniform subsurface ε and δ. TTI projects the symmetry axis into the line. Water is isotropic. Downgoing uses a negative mirror node in water, upgoing uses the physical node. Surface places receivers at zero depth.</p>
 <p>Positions snap to the working grid. Shot ranges clip at the edges. Use low frequencies to limit grid dispersion. Ricker uses F3 as its characteristic frequency, Ormsby corners are 0.15, 0.3, 1 and 1.25 × F3. Klauder sweeps from 0.2 × F3 to F3. Image uses the depth reflectivity autocorrelation converted to two-way time. The adjoint is matched at 100% Vp. It does not invert illumination or recover multiples.</p></details></article></main>
 <footer><span class="grow" id="status" role="status"></span><progress max="1" value="0" hidden></progress></footer></dialog>`;
 dialog=root.querySelector('dialog');
 el('close').onclick=()=>dialog.close();dialog.onclose=()=>{version++;el('settings').inert=false;stop()};
 el('reload').onclick=loadLine;
 for(let i=0;i<4;i++)el('tab'+i).onclick=()=>show(i);
 el('settings').oninput=e=>{if(worker)return;if(!['velocity','method','iterations','region','balance'].includes(e.target.id))rows=null;image=fit=null;show(Math.min(stage,rows?2:1))};
 el('run').onclick=()=>start(stage===2);el('stop').onclick=stop;
 el('node').onchange=el('compare').onchange=()=>show(stage);
 el('res').onclick=()=>download('residual-'+opt.mode+'.sgy',segy(fit.residual,opt,g,true));
 el('reset').onclick=()=>select(null);
 el('save').onclick=()=>download((mask?'event-':'born-')+opt.mode+'.sgy',segy(rows,opt,g,false,mask?'SELECTED EVENT':'FULL SYNTHETIC'));
 el('clean').onclick=()=>download('event-removed-'+opt.mode+'.sgy',segy(pair.clean,opt,g,false,'SYNTHETIC FULL MINUS SELECTED EVENT'));
 el('csv').onclick=()=>{const a=stage===0?g.m:image;
  let s='x_m,z_m,amplitude\n';for(let i=0;i<a.length;i++)s+=Math.floor(i/g.nz)*g.h+','+(i%g.nz)*g.h+','+a[i]+'\n';
  download(stage===0?'reflectivity.csv':'remigrated.csv',s)};
}
function download(name,data){
 const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(new Blob([data]));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function values(){
 const o={};
 for(const [k,label,v] of fields){
  if(!el(k).parentElement.hidden&&(!el(k).checkValidity()||el(k).value===''))throw Error('Check '+label);
  o[k]=Array.isArray(v)?el(k).value:+el(k).value;
 }
 return o;
}
function select(bounds){
 if(worker)return;g.bounds=mask=bounds;g.signature=raw;rows=image=fit=null;
 g.m=raw.map((v,i)=>{const x=Math.floor(i/g.nz),z=i%g.nz;return !mask||x>=mask[0]&&x<=mask[2]&&z>=mask[1]&&z<=mask[3]?v:0});
 show(0);
}
function plot(title,a,nx,nz,x0,x1,z1,time=false,level=0){
 const head=document.createElement('h4'),cv=document.createElement('canvas');head.textContent=title;
 el('plots').append(head,cv);cv.width=1200;cv.height=stage===3?260:rows?370:540;
 const c=cv.getContext('2d'),w=cv.width-105,h=cv.height-54;
 const raster=c.createImageData(w,h),p=raster.data;
 if(!level){const abs=Array.from(a,Math.abs).sort((a,b)=>a-b);level=abs[Math.floor(.992*abs.length)]||abs.at(-1)||1}
 for(let x=0;x<w;x++)for(let z=0;z<h;z++){
  const t=a[Math.floor(x*nx/w)*nz+Math.floor(z*nz/h)]/level,k=4*(z*w+x),f=Math.min(1,Math.abs(t));
  p[k]=255-f*(t<0?239:46);p[k+1]=255-197*f;p[k+2]=255-f*(t<0?96:220);p[k+3]=255;
 }
 c.putImageData(raster,77,6);c.fillStyle='#304f48';c.font='18px system-ui';c.textAlign='right';
 for(let i=0;i<=4;i++)c.fillText((z1*i/4).toFixed(time?2:0),69,18+i*(h-6)/4);
 c.textAlign='center';for(let i=0;i<=6;i++)c.fillText(Math.round(x0+(x1-x0)*i/6),77+i*w/6,h+32);
 if(stage===0){
  cv.style.cursor='crosshair';let from;
  const point=e=>{const b=cv.getBoundingClientRect();return [Math.max(0,Math.min(nx-1,Math.floor(((e.clientX-b.left)*cv.width/b.width-77)*nx/w))),Math.max(0,Math.min(nz-1,Math.floor(((e.clientY-b.top)*cv.height/b.height-6)*nz/h)))]};
  cv.onpointerdown=e=>{from=point(e);cv.setPointerCapture(e.pointerId)};
  cv.onpointermove=e=>{if(!from)return;const [x,z]=point(e);c.putImageData(raster,77,6);c.strokeStyle='#087845';c.lineWidth=3;c.strokeRect(77+from[0]*w/nx,6+from[1]*h/nz,(x-from[0])*w/nx,(z-from[1])*h/nz)};
  cv.onpointerup=e=>{if(!from)return;const [x,z]=point(e),[u,v]=from;from=null;if(x!==u||z!==v)select([Math.min(x,u),Math.min(z,v),Math.max(x,u),Math.max(z,v)]);else show(0)};
 }
}
function show(i){
 if(!g)return;
 stage=i;
 for(let j=0;j<4;j++){const b=el('tab'+j);b.classList.toggle('on',j===i);b.disabled=!!worker||j===2&&!rows||j===3&&!image}
 const mode=el('mode').value;
 for(const [k] of fields){
  el(k).disabled=!!worker;
  el(k).parentElement.hidden=k==='event'?!mask||i>1:k==='region'?!mask||i!==2:k==='balance'||k==='iterations'?i!==2||el('method').value!=='LSRTM':['velocity','method'].includes(k)?i!==2:['eps','del'].includes(k)?mode==='ISO':['dip','azi'].includes(k)?mode!=='TTI':k==='spacing'?+el('nodes').value===1:k==='sweep'?el('wave').value!=='Klauder':k==='f'?el('wave').value==='Image':false;
 }
 const {nx,nz,h,m}=g,x=(nx-1)*h,z=(nz-1)*h;
 el('run').hidden=!!worker||i===3;el('stop').hidden=!worker;el('reload').disabled=!!worker;
 const iterative=el('method').value==='LSRTM',qc=i===3&&!!fit?.history,records=qc&&el('compare').value==='Gathers';
 el('compare').hidden=el('res').hidden=el('metrics').hidden=!qc;
 el('run').textContent=i===2?(iterative?'Run LSRTM':'Remigrate gathers'):'Demigrate image';
 el('reset').hidden=i!==0;el('reset').disabled=!mask||!!worker;
 el('clean').hidden=!(rows&&pair?.clean&&i===1);
 el('save').textContent=mask?'Event SEG-Y':'SEG-Y';
 el('save').hidden=!rows;el('node').hidden=!rows||i===0||(i===3&&!records);el('csv').hidden=i!==0&&i!==3;
 el('plots').replaceChildren();
 el('caption').textContent=nx+' × '+nz+' cells · '+h.toFixed(1)+' m grid';
 el('help').textContent=['Drag a rectangle to isolate an event. Full image clears the mask.','Set the acquisition and wavelet, then demigrate.',iterative?'Each iteration predicts data and migrates the residual. Start with 2 or 3 iterations.':'Choose LSRTM for iterative imaging or keep Adjoint for a single pass.','The recovered image is scaled by a least-squares amplitude fit.'][i];
 const section=(title,a,level)=>plot(title+'  ·  x / depth (m)',a,nx,nz,0,x,z,false,level);
 if(i===1&&rows&&pair?.clean){
  const j=+el('node').value||0,r=pair.full[j],a=r.sx;
  let peak=0;for(const v of r.data)peak=Math.max(peak,Math.abs(v));
  const draw=(name,data)=>plot(name+' · offset (m) / time (s)',data,a.length,r.ns,(a[0]-r.x)*h,(a.at(-1)-r.x)*h,(r.ns-1)*opt.dt/1000,true,.45*peak||1);
  el('help').textContent='Synthetic subtraction · common display gain. Remigrate uses the isolated event.';
  draw('Full synthetic',r.data);draw('Selected event',rows[j].data);draw('Event removed',pair.clean[j].data);
 }else if(i===3){
  if(qc){
   const panel=el('metrics'),title=document.createElement('b');
   const corr=a=>{let ab=0,aa=0,bb=0;for(let k=0;k<m.length;k++){ab+=m[k]*a[k];aa+=m[k]**2;bb+=a[k]**2}return aa*bb?(ab/Math.sqrt(aa*bb)).toFixed(3):'undefined'};
   title.textContent='Image correlation   ·   Adjoint '+corr(fit.first)+'   →   LSRTM '+corr(image);
   panel.replaceChildren(title,document.createTextNode((mask&&el('region').value==='Selection'?'Selection':'Full area')+' · Illumination '+el('balance').value.toLowerCase()+' · Relative gather residual'));
   fit.history.forEach((value,j)=>{
    const row=document.createElement('div'),label=document.createElement('span'),bar=document.createElement('i');
    label.textContent=j?'Iteration '+j:'Start';bar.style.width=60*value+'%';
    row.append(label,bar,document.createTextNode((100*value).toFixed(1)+'%'));panel.append(row);
   });
  }
  if(records){
   const j=+el('node').value||0,r=rows[j],a=r.sx,res=fit.residual[j].data;
   let max=0;for(const value of r.data)max=Math.max(max,Math.abs(value));
   const gather=(name,b)=>plot(name+' · offset (m) / time (s)',b,a.length,r.ns,(a[0]-r.x)*h,(a.at(-1)-r.x)*h,(r.ns-1)*opt.dt/1000,true,max*.45||1);
   el('caption').textContent='Node '+(j+1);
   el('help').textContent='Input, prediction and residual share one amplitude scale.';
   gather('Input synthetic',r.data);gather('LSRTM prediction',r.data.map((x,k)=>x-res[k]));gather('Residual',res);
  }else{
  let ab=0,aa=0,bb=0;
  for(let j=0;j<m.length;j++){ab+=m[j]*image[j];aa+=m[j]**2;bb+=image[j]**2}
  const scaled=image.map(v=>v*ab/(bb||1)),diff=m.map((v,j)=>v-scaled[j]),level=Math.max(...m.map(Math.abs))*.55||1;
  section('Selected reflectivity',m,level);section(qc?'LSRTM':'Adjoint',scaled,level);section('Difference',diff,level);
  el('caption').textContent=qc?'LSRTM · '+(fit.history.length-1)+' iterations':'Normalized correlation  '+(aa*bb?(ab/Math.sqrt(aa*bb)).toFixed(3):'undefined');
  }
 }else{
  section(mask?'Selected event':'Depth reflectivity',m);
  if(mask&&i===0)el('help').textContent='Selected x '+Math.round(mask[0]*h)+'–'+Math.round(mask[2]*h)+' m, depth '+Math.round(mask[1]*h)+'–'+Math.round(mask[3]*h)+' m. Choose Subtract to compare gathers before and after removal.';
  if(rows&&i!==0){
   const r=rows[+el('node').value||0],a=r.sx;
   plot('Node at '+Math.round(r.x*h)+' m  ·  '+a.length+' traces  ·  offset (m) / time (s)',r.data,a.length,r.ns,(a[0]-r.x)*h,(a.at(-1)-r.x)*h,(r.ns-1)*opt.dt/1000,true);
  }
 }
 try{
  const o=values(),r=S.geometry(g,o),limit=Math.min(...g.v)/h/10;
  el('estimate').textContent=r.reduce((a,b)=>a+b.sx.length,0)+' traces · '+r.length+(r.length===1?' node. ':' nodes. ')+(o.wave!=='Image'&&o.f>limit?'Dispersion risk. Try F3 ≤ '+limit.toFixed(1)+' Hz. ':'')+(o.field!=='Surface'&&r.some(b=>!b.z)?'No water at some nodes. These use surface depth.':'');
  el('run').disabled=false;
 }catch(e){el('estimate').textContent=e.message;el('run').disabled=true}
}
function stop(){
 if(worker){worker.terminate();worker=null;say('Calculation stopped.');show(stage)}
 root.querySelector('progress').hidden=true;
}
function start(back){
 if(!g||worker)return;
 try{
  const o=values();
  if(!g.m.some(Boolean))throw Error('The selection contains no reflectivity.');
  const src=solver.toString()+'\nonmessage=e=>{try{const {g,o,r}=e.data;const S=solver(),tick=(p,label)=>postMessage({p,label});postMessage({data:r?S.migrate(g,o,r,tick):S.model(g,o,tick)})}catch(e){postMessage({error:e.message})}}';
  const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));
  worker=new Worker(url);URL.revokeObjectURL(url);
  const prog=root.querySelector('progress');prog.hidden=false;prog.value=0;
  worker.onmessage=({data:d})=>{
   if(d.p!==undefined){prog.value=d.p;if(d.label)say(d.label+' · '+Math.floor(100*d.p)+'%');return}
   stop();
   if(d.error){say(d.error);return}
   if(back){fit=d.data;image=fit.image;el('compare').value='Images';show(3);say('Remigration complete at '+o.velocity+'% Vp.')}
   else{
    pair=d.data;rows=pair.rows;image=fit=null;opt=o;
    el('node').replaceChildren(...rows.map((_,i)=>new Option('Node '+(i+1),i)));
    show(1);say('Gathers ready. Select Remigrate to reconstruct the section.');
   }
  };
  worker.onerror=e=>{stop();say(e.message||'Worker unavailable.')};
  worker.postMessage({g,o,r:back?rows:null});show(back?2:1);say(back?'Remigrating…':'Demigrating…');
 }catch(e){stop();say(e.message)}
}
async function loadLine(){
 const id=++version;stop();el('settings').inert=true;el('run').disabled=true;el('reload').disabled=true;
 say('Reading the current earth model…');
 try{
  const l=await window.studioWhatIf.line();
  if(id!==version)return;
  g=S.grid(l);raw=g.m;pair=rows=image=fit=mask=null;
  el('step').value=Math.ceil(Math.max(g.h,Math.min(200,g.h*g.nx/16)));
  el('offset').value=Math.min(3000,Math.floor(g.h*g.nx/2));
  el('f').value=Math.max(.1,Math.min(12,Math.floor(Math.min(...g.v)/g.h)/10));
  el('time').value=Math.min(12,Math.max(1,Math.ceil(2*g.nz*g.h/1800)));
  show(0);say('Active line loaded. Reload after changing the Studio model.');
 }catch(e){say(e.message);if(g)show(stage)}
 finally{if(id===version){el('reload').disabled=false;el('settings').inert=false}}
}
function open(){
 if(!dialog)init();
 if(!dialog.open)dialog.showModal();
 if(!g)loadLine();else{show(stage);say('Showing the loaded snapshot. Reload line to use any model changes.');}
}
window.studioBorn={open};
if(new URLSearchParams(location.search).get('view')==='born'){
 window.addEventListener('load',async()=>{await window.studioKit.ready();open()},{once:true});
}
})();

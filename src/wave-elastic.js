// 2D elastic P-SV modelling for isotropic, VTI and TTI media with optional attenuation and water layers. Velocity and stress on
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
// Turns the symmetry axis to the normal of beds that dip by this angle, positive when they deepen with x.
// Returns c11, c13, c33, c55, c15 and c35 with z positive down.
function elasticTilt([c11,c13,c33,c55,c15=0,c35=0],dip){
 const c=Math.cos(dip),s=Math.sin(dip),R=[[c*c,s*s,c*s],[s*s,c*c,-c*s],[-2*c*s,2*c*s,c*c-s*s]],C=[[c11,c13,c15],[c13,c33,c35],[c15,c35,c55]];
 const at=(a,b)=>{let t=0;for(let i=0;i<3;i++)for(let j=0;j<3;j++)t+=R[i][a]*C[i][j]*R[j][b];return t;};
 return [at(0,0),at(0,1),at(1,1),at(2,2),at(0,2),at(1,2)];
}
// Three relaxation mechanisms that keep Q nearly constant from 0.15 to 2.6 times the peak frequency.
// Velocities are phase velocities at the peak frequency.
function elasticRelaxation(freq){
 const w0=2*Math.PI*freq,lo=.15*w0,hi=2.6*w0,w=[0,1,2].map(k=>lo*(hi/lo)**(k/2)),M=Array.from({length:3},()=>new Float64Array(4));
 for(let k=0;k<=60;k++){const f=lo*(hi/lo)**(k/60),row=w.map(v=>v*f/(v*v+f*f));for(let i=0;i<3;i++){for(let j=0;j<3;j++)M[i][j]+=row[i]*row[j];M[i][3]+=row[i];}}
 for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(i!==j){const q=M[j][i]/M[i][i];for(let k=i;k<4;k++)M[j][k]-=q*M[i][k];}
 const y=M.map((r,i)=>r[3]/r[i]),real=y.reduce((a,v,i)=>a+v*w[i]**2/(w[i]**2+w0**2),0),imag=y.reduce((a,v,i)=>a+v*w[i]*w0/(w[i]**2+w0**2),0);
 // Loss factor for one Q, and the ratio of the instantaneous modulus to the one at the peak frequency.
 const factor=Q=>{
  if(!Q)return [1,0];if(!(Q>=5))throw Error('Q must be 5 or more.');
  const t=1/(Q+real),a=1-t*real,b=t*imag,m=Math.hypot(a,b),phase=Math.atan2(b,a);
  const f=(Math.cos(phase/2)/Math.sqrt(m))**2;return [f,f*t];
 };
 return {w,y,real,imag,factor};
}
// Qp and Qs of rock at one point: its body's own value, one value everywhere, or Qp = 14 Vp^2.2 with Vp in km/s and half of it for Qs.
// Mode 'rock' scales that by the rock of a detailed earth, in tenths from '0': low for gas, coal, peat and slumps, high for salt and granite.
function waveQuality(c,col,z,v,rule){
 const body=c.importGrid?0:col.bodies?.findLast(b=>b.top<=z&&b.base>z)?.owner?.qp,same=rule.mode==='uniform',at=g=>(Math.max(0,Math.min(g.ny-1,Math.round(col.y)))*g.nx+Math.max(0,Math.min(g.nx-1,Math.round(col.x))))*g.nz+Math.max(0,Math.min(g.nz-1,Math.floor(z/g.dz+1e-9))),share=rule.mode==='rock'&&c.importGrid?.rocks?(':7837=:9?DI56<?5625;:58:4637@=<D'.charCodeAt(c.importGrid.rocks[at(c.importGrid)])-48)/10:1,qp=body||(same?rule.qp:share*14*(v/1000)**2.2);return [Math.max(10,qp),Math.max(10,!body&&same?rule.qs:qp/2)];
}
// Material for elasticModel: [stiffness, density, stiffness loss]. qp and qs of 0 mean no attenuation.
function elasticMaterial(vp,vs,rho,{eps=0,delta=0,dip=0,qp=0,qs=0,relaxation=null}={}){
 let c=elasticStiffness(vp,vs,rho,eps,delta),l=null;

 if(relaxation&&(qp||qs)){
  // Pure shear carries 1/Qs and the rest 1/Qp. Qs is raised where loss in compression would turn negative.
  const [c11,c13,c33,c55]=c,[fp,tp]=relaxation.factor(qp);let [fs,ts]=relaxation.factor(vs?qs:0);
  if(c55)ts=Math.min(ts,tp*(c13+2*c55+Math.sqrt(c11*c33))/(2*c55));
  const mix=(p,s)=>[p*c11,p*(c13+2*c55)-2*s*c55,p*c33,s*c55];c=mix(fp,c55?fs:fp);l=mix(tp,ts);
 }
 // Stiffness of the stress across the line, for point sources. Thomsen's gamma is not part of the models and taken as 0.
 const side=c=>elasticAcross([c[0]-2*c[3],c[1],0],dip).concat(c[0],c[3]);
 return [dip?elasticTilt(c,dip):c,rho,l&&(dip?elasticTilt(l,dip):l),dip,side(c),l&&side(l)];
}
// Long-wave equivalent of thin horizontal layers (Backus, 1962). rows: stiffness of equal parts.
// Rotates the stiffnesses c12, c23 and c25 that link stress across the plane to strain in it.
function elasticAcross([a,b,d],dip){const c=Math.cos(dip),s=Math.sin(dip);return [a*c*c+b*s*s-2*c*s*d,a*s*s+b*c*c+2*c*s*d,c*s*(a-b)+d*(c*c-s*s)];}
// Their average over thin layers, with continuous traction, like elasticAverage. rows: [stiffness, [c12, c23, c25, c22]].
function elasticAcrossAverage(rows){
 const n=rows.length,solid=rows.every(([c])=>c[3]),I=[0,0,0],X=[0,0],Y=[0,0];let t12=0,t22=0;
 for(const [[,c13,c33,c55,c15=0,c35=0],[c12,c23,c25,c22]] of rows){
  const d=c33*c55-c35*c35,a=solid?c55/d:1/c33,b=solid?-c35/d:0,e=solid?c33/d:0,x=c13*a+c15*b,x5=c13*b+c15*e,y=c23*a+c25*b,y5=c23*b+c25*e;
  I[0]+=a/n;I[1]+=b/n;I[2]+=e/n;X[0]+=x/n;X[1]+=x5/n;Y[0]+=y/n;Y[1]+=y5/n;t12+=(c12-x*c23-x5*c25)/n;t22+=(c22-y*c23-y5*c25)/n;
 }
 const d=I[0]*I[2]-I[1]*I[1],a=solid?I[2]/d:1/I[0],b=solid?-I[1]/d:0,e=solid?I[0]/d:0,c23=Y[0]*a+Y[1]*b,c25=Y[0]*b+Y[1]*e;
 return [t12+X[0]*c23+X[1]*c25,c23,c25,t22+Y[0]*c23+Y[1]*c25];
}
function elasticAverage(rows){
 const n=rows.length;let i33=0,i55=0,r=0,a=0;
 if(rows.some(c=>c[4]||c[5])&&rows.every(c=>c[3])){
  // General form for tilted media, with continuous normal and shear traction.
  let p=0,q=0,s=0,u=0,v=0,t=0;
  for(const [c11,c13,c33,c55,c15=0,c35=0] of rows){const d=(c33*c55-c35*c35)*n,a33=c55/d,a35=-c35/d,a55=c33/d,x=c13*a33+c15*a35,y=c13*a35+c15*a55;p+=a33;q+=a35;s+=a55;u+=x;v+=y;t+=c11/n-c13*x-c15*y;}
  const d=p*s-q*q,c33=s/d,c35=-q/d,c55=p/d,c13=u*c33+v*c35,c15=u*c35+v*c55;return [t+u*c13+v*c15,c13,c33,c55,c15,c35];
 }
 for(const [c11,c13,c33,c55] of rows){i33+=1/c33/n;i55+=c55?1/c55/n:Infinity;r+=c13/c33/n;a+=(c11-c13*c13/c33)/n;}
 return [a+r*r/i33,r/i33,1/i33,1/i55];
}

// p: plan with p.elastic. model: x-major. c11, c13, c33 and rho belong to nodes. c55 and rhoz belong to
// half a cell below, where shear stress and vertical velocity live. This keeps a seabed at its true depth.
// shot: {x,z,type} in nodes, type 'explosion' or 'force' (vertical, positive down). An explosion with
// moment {xx, zz, xz} radiates that moment tensor instead, for example slip on a fault.
// Builds the staggered model from material(i, z) -> [stiffness, density, loss, dip] with parts samples per cell.
// Tilted models add c15, c35, the shear stiffness at the nodes (n55) and dip. Lossy models add l11, l13 and so on.
function elasticModel(p,material,parts=4,column=null){
 const tensor=k=>[k+'11',k+'13',k+'33',k+'55'].concat(p.tilt?[k+'15',k+'35',k==='c'?'n55':'m55']:[]);
 const m=Object.fromEntries([...tensor('c'),'rho','rhoz',...(p.lossy?tensor('l'):[]),...(p.tilt?['dip']:[]),...(p.point?(p.lossy?['c','l']:['c']).flatMap(k=>[k+'66',...(p.tilt?['44','12','23','25','22'].map(v=>k+v):[])]):[])].map(k=>[k,new Float32Array(p.nx*p.nz)])),half=parts/2;
 const fill=i=>{
  const all=[];for(let q=0;q<parts*p.nz+parts;q++)all.push(material(i,Math.max(0,(q+.5-half)/parts*p.hz)));
  for(let j=0;j<p.nz;j++){
   const k=i*p.nz+j,node=all.slice(j*parts,(j+1)*parts),below=all.slice(j*parts+half,(j+1)*parts+half),e=elasticAverage(node.map(r=>r[0]));
   m.c11[k]=e[0];m.c13[k]=e[1];m.c33[k]=e[2];m.rho[k]=node.reduce((a,r)=>a+r[1],0)/parts;
   m.c55[k]=elasticAverage(below.map(r=>r[0]))[3];m.rhoz[k]=below.reduce((a,r)=>a+r[1],0)/parts;
   if(p.point)m.c66[k]=node.reduce((a,r)=>a+r[4][4],0)/parts;
   if(p.point&&p.tilt){const v=elasticAcrossAverage(node.map(r=>[r[0],r[4]]));m.c12[k]=v[0];m.c23[k]=v[1];m.c25[k]=v[2];m.c22[k]=v[3];m.c44[k]=below.every(r=>r[4][4])?parts/below.reduce((a,r)=>a+1/r[4][4],0):0;}
   if(p.tilt){m.c15[k]=e[4]||0;m.c35[k]=e[5]||0;m.n55[k]=e[3];m.dip[k]=node.reduce((a,r)=>a+(r[3]||0),0)/parts;}
   if(p.lossy){
    // Loss of the averaged medium: its change when every part gives up a small share of its loss.
    const part=.001,soften=([c,,l])=>l?c.map((v,q)=>v-part*l[q]):c,change=(rows,mean)=>{if(!rows.some(r=>r[2]))return [0,0,0,0,0,0];const u=elasticAverage(rows.map(soften));return mean.map((v,q)=>v===Infinity?0:(v-u[q])/part);};
    const a=change(node,e),b=change(below,elasticAverage(below.map(r=>r[0])));
    if(p.point){m.l66[k]=node.reduce((a,r)=>a+(r[5]?.[4]||0),0)/parts;if(p.tilt&&node.some(r=>r[2])){const soft=node.map(r=>[soften(r),r[5]?r[4].map((v,q)=>v-part*r[5][q]):r[4]]),u=elasticAcrossAverage(soft);['12','23','25','22'].forEach((q,n)=>{m['l'+q][k]=(m['c'+q][k]-u[n])/part;});}
     if(p.tilt&&m.c44[k])m.l44[k]=(m.c44[k]-parts/below.reduce((a,r)=>a+1/(r[4][4]-part*(r[5]?.[4]||0)),0))/part;}
    m.l11[k]=a[0];m.l13[k]=a[1];m.l33[k]=a[2];m.l55[k]=b[3];if(p.tilt){m.l15[k]=a[4]||0;m.l35[k]=a[5]||0;m.m55[k]=a[3];}
   }
  }
 };
 if(column!==null)return {model:m,fill};
 for(let i=0;i<p.nx;i++)fill(i);return m;
}
// Returns pressure, vertical (positive down) and horizontal particle velocity, one block after another.
function waveSolveElastic(p,model,{shot,receiverZ,receivers=null,frames=0,compiled=true,firm=0,signature=null,prepare=false,made=null},progress=()=>{}){
 // p.point and p.fade: one of the runs that add up to a point source, see wave-point.js. signature: its source per step.
 const edges=[{side:waveLimits.elasticDamping,base:0},{side:.03,base:0,shift:1.5},{side:1,base:1,plain:true}][Math.min(firm,2)];
 const {nx,nz,h,hz,dt,every,ns,nt,lead,freq,free,tilt=false,lossy=false,point=false,fade=0}=p,L=20,n=tilt?waveLimits.anisoPml:L,H=4,general=tilt||lossy||point,{c11,c13,c33,c55,rho,rhoz}=model,force=shot?.type==='force';
 for(const a of [c11,c13,c33,c55,rho,rhoz])if(a?.length!==nx*nz)throw Error('Model does not match the grid.');
 const spread=waveReceivers(receivers,receiverZ,nx,nz,0),count=spread.length;
 if(!shot||!(Number.isInteger(shot.z)&&shot.x>=0&&shot.x<=nx-1&&shot.z>=(free&&!force?1:0)&&shot.z<nz))throw Error('Source is outside the model.');
 const top=free?0:n,X=nx+2*n,Z=nz+top+n,S=Z+2*H,N=(X+2*H)*S,at=(i,j)=>(i+H)*S+j+H;
 if(made)return made.aim(shot,spread,fade);
 const kernel=compiled&&!prepare?waveCompiled((11+(point?23+(tilt?2:0)+(lossy?18:0):0)+(general?4:0)+(tilt?6:0)+(lossy?16:0)+(tilt&&lossy?3:0))*N+14*(X+Z)+(point?8:4)*2*n*2*(X+Z)+512):null,array=c=>kernel?kernel.array(c):new Float32Array(c);
 const [K11,K13,K33,K55,bx,bz,A,B,T,U,W]=Array.from({length:11},()=>array(N)),q=(i,j)=>Math.max(0,Math.min(nx-1,i-n))*nz+Math.max(0,Math.min(nz-1,j-top)),g=dt/h,r=hz/h,r2=r*r;
 // Unequal spacing is an exact change of variables: T = shear stress/r, B = vertical stress/r², W = r·vz.
 const [EX,EZ,EG,unit]=general?[0,0,0,0].map(()=>array(N)):[],[s55,k15,k35,Y1,Y2,Y3]=tilt?Array.from({length:6},()=>array(N)):[],[L11,L13,L33,L55,RA,RB,RT,...memory]=lossy?Array.from({length:16},()=>array(N)):[],[t55,j15,j35]=tilt&&lossy?[0,0,0].map(()=>array(N)):[];
 if(general)unit.fill(1);
 // Point source. V: v/k over h, C and D: shear stresses over kh with the line, Y: normal stress across it, Q: their force on V.
 const [Kx,Kz,mx2,mz2,k12,k13,s12,s22,push2,half2,bend]=point?Array.from({length:11},()=>array(N)):[],[k25,s13]=point&&tilt?[array(N),array(N)]:[,K13];let [V,Y,C,D2,Q,QN,X1,XO,Z1,ZO,EY]=point&&!prepare?Array.from({length:11},()=>array(N)):[];
 // With attenuation: losses of these stresses and their past. The new part of the past goes into the stiffness that acts at once.
 const [l12,l23,l22,Lx,Lz,RS,bendL,j25,none,...past]=point&&lossy?Array.from({length:18},()=>array(N)):[],pastY=past.slice(0,3),pastC=past.slice(3,6),pastD=past.slice(6);
 const relax=lossy?elasticRelaxation(freq):null,decay=relax?.w.map(w=>(1-w*dt/2)/(1+w*dt/2)),gain=relax?.w.map((w,l)=>relax.y[l]*w*dt/(1+w*dt/2)),half=gain?gain.reduce((a,b)=>a+b)/2:0;
 let vmax=0;
 for(let i=0;i<X;i++)for(let j=0;j<Z;j++){
  const k=at(i,j),m=q(i,j),e=q(i+1,j),d=rho[m];
  if(!(d>0&&rhoz[m]>0&&c33[m]>0&&c11[m]>0&&c55[m]>=0))throw Error('Invalid elastic properties.');
  K11[k]=g*c11[m];K13[k]=g*c13[m]/r2;K33[k]=g*c33[m]/(r2*r2);
  // Shear stress vanishes wherever the cell touches water.
  K55[k]=c55[m]&&c55[e]?g*2/(1/c55[m]+1/c55[e])/r2:0;
  bx[k]=2*g/(d+rho[e]);bz[k]=g*r2/rhoz[m];
  vmax=Math.max(vmax,Math.sqrt(Math.max(c11[m],c33[m])/d));
  if(lossy){L11[k]=g*model.l11[m];L13[k]=g*model.l13[m]/r2;L33[k]=g*model.l33[m]/(r2*r2);L55[k]=K55[k]&&model.l55[m]+model.l55[e]?K55[k]*(model.l55[m]/c55[m]+model.l55[e]/c55[e])/2:0;}
  if(point){
   const a=model.c66[m],b=model.c66[e],u=a&&b?2/(1/a+1/b):0;
   const f=tilt?model.c44[m]:c55[m];Kx[k]=g*u;Kz[k]=g*f/r2;mx2[k]=h*u*bx[k]/2;mz2[k]=h*f*bz[k]/(2*r2);k12[k]=s12[k]=g*(c11[m]-2*a);k13[k]=K13[k];s22[k]=K11[k];push2[k]=g/d;half2[k]=h/(2*d);
   if(lossy){
    const l=model.l66;Lx[k]=Kx[k]?Kx[k]*(l[m]/a+l[e]/b)/2:0;Lz[k]=g*(tilt?model.l44[m]:model.l55[m])/r2;mx2[k]*=Kx[k]?1-half*Lx[k]/Kx[k]:1;mz2[k]*=Kz[k]?1-half*Lz[k]/Kz[k]:1;
    l12[k]=g*(model.l11[m]-2*l[m]);l23[k]=L13[k];l22[k]=L11[k];
   }
  }
  if(tilt){
   // The axis turns upright outside the model, because absorbing layers can be unstable in tilted media.
   const out=Math.max(0,1-Math.max(n-i,i-(X-1-n),free?0:n-j,j-(Z-1-n),0)/(n-L-1)),fade=out*out*(3-2*out),turn=(fade-1)*model.dip[m];
   const place=(K,a55,t)=>{
    if(fade<1){const u=elasticTilt(t,turn);K[0][k]=g*u[0];K[1][k]=g*u[1]/r2;K[2][k]=g*u[2]/(r2*r2);if(t[3])K[3][k]*=u[3]/t[3];t=u;}
    // Dividing by the root of the shear stiffness keeps the energy positive next to water.
    const w=t[3]>0&&fade>0?Math.sqrt(g/t[3]):0;if(point&&K[0]===K11){const v=elasticAcross([model.c12[m],model.c23[m],model.c25[m]],turn);k12[k]=s12[k]=g*v[0];k13[k]=s13[k]=g*v[1]/r2;k25[k]=w*v[2];s22[k]=g*model.c22[m];}a55[k]=Math.sqrt(K[3][k]);K[4][k]=w*t[4];K[5][k]=w*t[5]/r2;
   };
   place([K11,K13,K33,K55,k15,k35],s55,[c11[m],c13[m],c33[m],model.n55[m],model.c15[m],model.c35[m]]);
   if(lossy&&point){const v=elasticAcross([model.l12[m],model.l23[m],model.l25[m]],turn),t=model.m55[m];l12[k]=g*v[0];l23[k]=g*v[1]/r2;l22[k]=g*model.l22[m];j25[k]=t>0&&fade>0?Math.sqrt(g/t)*v[2]:0;}
   if(lossy)place([L11,L13,L33,L55,j15,j35],t55,[model.l11[m],model.l13[m],model.l33[m],model.m55[m],model.l15[m],model.l35[m]]);
   if(model.c15[m]||model.c35[m])for(let a=0;a<12;a++){const x=Math.cos(a*Math.PI/12),z=Math.sin(a*Math.PI/12),f=c11[m]*x*x+model.n55[m]*z*z+2*model.c15[m]*x*z,v=model.n55[m]*x*x+c33[m]*z*z+2*model.c35[m]*x*z,o=model.c15[m]*x*x+model.c35[m]*z*z+(c13[m]+model.n55[m])*x*z;vmax=Math.max(vmax,Math.sqrt(((f+v)/2+Math.hypot((f-v)/2,o))/d));}
  }
 }
 if(vmax*g*Math.hypot(1,1/r)*1.2863>=1)throw Error('Unstable time step.');
 // Zero vertical stress on the surface fixes the vertical strain there.
 const surface=new Float64Array(X),stiff=new Float64Array(X);
 const pull=new Float64Array(X),across=new Float64Array(X);
 if(free)for(let i=0;i<X;i++){
  const k=at(i,0),e=K13[k]/K33[k],lean=tilt?k35[k]:0;surface[i]=e;stiff[i]=K33[k];
  if(point&&lossy){const f=k13[k]/K33[k];l22[k]+=f*(f*L33[k]-2*l23[k]);l12[k]+=e*(f*L33[k]-l23[k])-f*L13[k];l23[k]=0;if(tilt)j25[k]-=f*j35[k];}
  if(lossy){L11[k]+=e*(e*L33[k]-2*L13[k]);L13[k]=L33[k]=0;}
  if(tilt){pull[i]=k35[k]/K33[k];k15[k]-=e*k35[k];k35[k]=0;if(lossy){j15[k]-=e*j35[k];j35[k]=0;}}
  if(point){const f=k13[k]/K33[k];across[i]=f;s12[k]-=K13[k]*f;s22[k]-=k13[k]*f;if(tilt){k25[k]-=f*lean;s13[k]=0;}}
  K11[k]-=K13[k]*e;K13[k]=K33[k]=0;
 }
 if(point&&lossy)for(let k=0;k<N;k++){k12[k]-=half*l12[k];k13[k]-=half*l23[k];s22[k]-=half*l22[k];}
 const d0=3*vmax*Math.log(1e6)/(2*L*h);
 const taper=(count,first,last,extra)=>[0,.5].map(e=>{const a=array(count),b=array(count),c=array(count);for(let i=0;i<count;i++){const x=i+e,u=Math.min(1,Math.max(first?(L-x)/L:0,last?(x-(count-1-L))/L:0,0)),d=d0*u*u,f=Math.PI*freq*(edges.shift||1-u);b[i]=u?Math.exp(-(d+f)*dt):0;a[i]=u&&!edges.plain?d/(d+f)*(b[i]-1):0;c[i]=Math.exp(-extra*d*dt);}return [a,b,c];});
 // Waves guided by soft surface layers can grow in the side layers without a little plain damping.
 const tx=taper(X,true,true,edges.side),tz=taper(Z,!free,true,edges.base);
 // The last sample of a strip that starts at the model edge keeps zero damping.
 const strips=[[0,L,0,Z,S],[X-1-L,X,0,Z,S],[0,X,Z-1-L,Z,1],...(free?[]:[[0,X,0,L,1]])].map(r=>[r,Array.from({length:point?6:4},()=>array((r[1]-r[0])*(r[3]-r[2])))]);
 const w1=1225/1024,w2=-245/3072,w3=49/5120,w4=-5/7168;
 const fw=(f,k,D)=>w1*(f[k+D]-f[k])+w2*(f[k+2*D]-f[k-D])+w3*(f[k+3*D]-f[k-2*D])+w4*(f[k+4*D]-f[k-3*D]);
 const bw=(f,k,D)=>w1*(f[k]-f[k-D])+w2*(f[k+D]-f[k-2*D])+w3*(f[k+2*D]-f[k-3*D])+w4*(f[k+3*D]-f[k-4*D]);
 // Each entry: half-node derivative, field, target and multiplier, second target and multiplier.
 const terms={velocity:D=>D===1?[[0,T,U,bx,U,bx],[1,B,W,bz,W,bz]]:[[1,A,U,bx,U,bx],[0,T,W,bz,W,bz]],stress:D=>D===1?[[0,W,A,K13,B,K33],[1,U,T,K55,T,K55]]:[[0,U,A,K11,B,K13],[1,W,T,K55,T,K55]],strain:D=>D===1?[[0,W,EZ,unit,EZ,unit],[1,U,EG,unit,EG,unit]]:[[0,U,EX,unit,EX,unit],[1,W,EG,unit,EG,unit]],wave:D=>[D===1?[1,V,Z1,unit,Z1,unit]:[1,V,X1,unit,X1,unit]],side:D=>[D===1?[0,D2,QN,unit,QN,unit]:[0,C,QN,unit,QN,unit]]},plain=general?array(Math.max(X,Z)).fill(1):null;
 const absorb=(kind,l0,l1,m0,m1)=>{for(const [[i0,i1,j0,j1,D],memory] of strips){
  if(l1<=i0||l0>=i1||m1<=j0||m0>=j1)continue;
  terms[kind](D).forEach(([half,f,t,m,v,l],e)=>{
   const y=memory[({velocity:0,strain:2,stress:2,wave:4,side:5})[kind]+e],[a,b,d]=(D===1?tz:tx)[half],c=kind==='strain'||kind==='wave'||kind==='side'?plain:d;
   if(kernel)kernel.elasticAbsorb(S,i0,i1,j0,j1,D,half,...[f,t,v,m,l,y,a,b,c].map(x=>x.byteOffset));
   else for(let i=i0,z=0;i<i1;i++)for(let j=j0;j<j1;j++,z++){const k=at(i,j),e=D===1?j:i;y[z]=b[e]*y[z]+a[e]*(half?fw(f,k,D):bw(f,k,D));t[k]=c[e]*(t[k]+m[k]*y[z]);if(v!==t)v[k]=c[e]*(v[k]+l[k]*y[z]);}
  });
 }};
 // Vertical differences for the four rows below a free surface. Weights start at the first sample.
 const c4=[1/24,-9/8,9/8,-1/24],c6=[-3/640,25/384,-75/64,75/64,-25/384,3/640],c8=[-w4,-w3,-w2,-w1,w1,w2,w3,w4];
 const one=[-11/12,17/24,3/8,-5/24,1/24];
 const rowsT=[[35/8,-35/24,21/40,-5/56],[-31/24,29/24,-3/40,1/168],c4,c6],rowsW=[[0],[-577/528,201/176,-9/176,1/528],c4,c6],rowsN=[one,c4,c6,c8];
 const down=(f,k,w)=>{let s=0;for(let i=0;i<w.length;i++)s+=w[i]*f[k+i];return s;};
 // Stress update through stored strains, for tilted or lossy media.
 const run=(name,i0,i1,j0,j1,fields,extra,plainly)=>{if(j1<=j0)return;if(kernel)kernel[name](S,i0,i1,j0,j1,...fields.map(a=>a.byteOffset),...extra);else for(let i=i0;i<i1;i++)for(let j=j0;j<j1;j++)plainly(at(i,j));};
 const v1=1225/2048,v2=-245/2048,v3=49/2048,v4=-5/2048,t8=[v4,v3,v2,v1,v1,v2,v3,v4];
 // Values above a free surface are mirrored. With half weight for the surface node this keeps the pair of interpolations transposed.
 const mirror=[false,true].map(forward=>[0,1,2,3].map(j=>{const w=Array(8).fill(0);t8.forEach((v,q)=>{const a=j+q-(forward?3:4);w[a<0?(forward?-a:-a-1):a]+=v;});return w;}));
 // Half-cell interpolation of F into O along D: from half nodes back to nodes, or forward to half nodes.
 const between=(i0,i1,j0,j1,D,forward,F,O)=>{
  const o=forward?D:0,rows=mirror[forward?1:0],edge=free&&D===1&&j0<4;
  run('elasticBetween',i0,i1,edge?4:j0,j1,[F,O],[D,o],k=>{const a=k+o;O[k]=v1*(F[a]+F[a-D])+v2*(F[a+D]+F[a-2*D])+v3*(F[a+2*D]+F[a-3*D])+v4*(F[a+3*D]+F[a-4*D]);});
  if(edge)for(let i=i0;i<i1;i++)for(let j=j0;j<4;j++){const z=at(i,0);O[z+j]=down(F,z,rows[j]);}
 };
 const times=(w,O,a,b,add)=>run('elasticTimes',...w,[O,a,b],[add?1:0],k=>{O[k]=(add?O[k]:0)+a[k]*b[k];});
 const hooke=(w,a,b,t,[c1,c2,c3,c4],add)=>run('elasticHooke',...w,[a,b,t,EX,EZ,EG,c1,c2,c3,c4],[add?1:0],k=>{const x=EX[k],z=EZ[k];a[k]=(add?a[k]:0)+c1[k]*x+c2[k]*z;b[k]=(add?b[k]:0)+c2[k]*x+c3[k]*z;t[k]=(add?t[k]:0)+c4[k]*EG[k];});
 // Coupling of normal and shear strain. Both interpolations are transposes of each other.
 const spread4=([i0,i1,j0,j1])=>[Math.max(0,i0-4),Math.min(X,i1+4),j0,j1];
 const couple=(w,a,b,s,p15,p35,p25,into)=>{
  const wide=spread4(w);times(wide,Y1,s,EG);between(...wide,1,false,Y1,Y2);between(...w,S,false,Y2,Y3);times(w,a,p15,Y3,true);times(w,b,p35,Y3,true);if(into)times(w,into,p25,Y3);
 };
 const lean=(w,t,s,p15,p35,p25,change)=>{
  const wide=spread4(w);times(wide,Y1,p15,EX);times(wide,Y1,p35,EZ,true);if(p25)times(wide,Y1,p25,EY,true);if(change)for(const [i,a] of put)Y1[at(i+n,0)]+=a*change*pull[i+n];between(...wide,1,true,Y1,Y2);between(...w,S,true,Y2,Y3);times(w,t,s,Y3,true);
 };
 const remember=(w,a,R,m)=>run('elasticMemory',...w,[a,R,...m],[...decay,...gain],k=>{let s=0;for(let l=0;l<3;l++){const o=m[l][k],v=decay[l]*o+gain[l]*R[k];m[l][k]=v;s+=o+v;}a[k]-=s/2;});
 // O gains c·B times the part of a stress change that its past m brings.
 const recall=(w,O,B,m,c)=>run('elasticRecall',...w,[O,B,...m],[...decay,c],k=>{let s=0;for(let l=0;l<3;l++)s+=(1+decay[l])*m[l][k];O[k]+=c*B[k]*s/2;});
 const damp=(i0,i1,j0,j1)=>{for(let i=i0;i<i1;i++){const a=tx[0][2][i],b=tx[1][2][i];if(a===1&&b===1&&!edges.base)continue;for(let j=j0;j<j1;j++){const k=at(i,j),c=a*tz[0][2][j],d=b*tz[1][2][j];A[k]*=c;B[k]*=c;T[k]*=d;if(point){Y[k]*=c;}}}};
 // Differences for the point source, with the rows below a free surface from their own weights.
 const diff=(w,F,O,D,half,add,rows)=>{const [i0,i1,j0,j1]=w,edge=rows&&free&&j0<4;run('elasticDiff',i0,i1,edge?4:j0,j1,[F,O],[D,half,add?1:0],k=>{O[k]=(add?O[k]:0)+(half?fw(F,k,D):bw(F,k,D));});if(edge)for(let i=i0;i<i1;i++)for(let j=j0;j<4;j++){const z=at(i,0);O[z+j]=(add?O[z+j]:0)+down(F,z,rows[j]);}};
 // Rock that changes from cell to cell can couple waves in the plane to waves across it and let ripples between nodes grow in
 // a faded run. Such a run is repeated with a filter on them. It leaves waves of five nodes or more almost as they are.
 // Some rocks need it on the motion across the plane as well, others only without it, so the last stage leaves that out.
 const calm=point?[0,.02,.08,.02][firm]:0,swell=calm&&!prepare?array(N):null,smooth=(w,F)=>{for(const D of [S,1]){const v=[w[0],w[1],free&&D===1?Math.max(4,w[2]):w[2],w[3]];run('ripple',...v,[F,swell],[D],k=>{swell[k]=(70*F[k]-56*(F[k+D]+F[k-D])+28*(F[k+2*D]+F[k-2*D])-8*(F[k+3*D]+F[k-3*D])+F[k+4*D]+F[k-4*D])/256;});run('lessen',...v,[F,swell],[calm],k=>{F[k]-=calm*swell[k];});}};
 const shear=(w,U,C,X,P,K,m,b,l,past)=>{
  if(lossy)recall(w,U,b,past,fade*h*h/dt);
  run('sideShear',...w,[U,C,X,P,K,m],[fade],k=>{const s=fade*m[k];U[k]=(U[k]-s*(X[k]+P[k]))/(1+s);C[k]+=K[k]*(X[k]+U[k]);});
  if(lossy){times(w,RS,l,X);times(w,RS,l,U,true);remember(w,C,RS,past);}
 };
 // Energy cannot rise once the source has stopped. Absorbing layers can break this where strong contrasts or
 // anisotropy run into them. The run is then repeated with firmer layers, which absorb grazing waves less well, and
 // finally with plain damping, which always removes energy.
 const watch=Math.max(1,Math.round(.05/freq/dt)),span=Math.ceil(2/(freq*watch*dt));let peak=0,least=Infinity,most=0,seen=0;
 const energy=()=>{let e=0;for(let i=0;i<X;i+=3)for(let j=i%3;j<Z;j+=3){const k=at(i,j);if(bx[k])e+=U[k]*U[k]/bx[k]+W[k]*W[k]/bz[k];}return e;};
 const near=4,traces=new Float32Array(3*count*ns),movie=[];
 const step=Math.max(1,Math.ceil(Math.max(nx,nz)/360)),mx=Math.ceil(nx/step),mz=Math.ceil(nz/step),gap=frames?Math.max(1,Math.floor((ns-1)/frames)):0;
 // Fourth-order interpolation between nodes and half nodes, or quadratic extrapolation to the surface.
 const depths=j=>free&&j<2?(j?[3/8,3/4,-1/8]:[15/8,-5/4,3/8]).map((w,d)=>[d,w]):[[-2,-1/16],[-1,9/16],[0,9/16],[1,-1/16]].map(([d,w])=>[j+d,w]);
 const previous=new Float64Array(2*count),now=new Float64Array(2*count),read=(f,list)=>{let v=0;for(const [k,w] of list)v+=w*f[k];return v;};
 const pointsOf=spread=>spread.map(({z,zv,taps})=>({p:taps.map(([i,w])=>[at(i+n,z+top),w]),z:taps.flatMap(([i,w])=>depths(zv+top).map(([j,v])=>[at(i+n,j),v*w])),x:taps.flatMap(([i,w])=>[[0,9],[-1,9],[1,-1],[-2,-1]].map(([a,v])=>[at(i+n+a,zv+top),v*w/16]))})),points=pointsOf(spread);
 const sample=out=>{for(let i=0;i<count;i++){out[i]=read(W,points[i].z)/r;out[count+i]=read(U,points[i].x);}};
 const source=[],put=waveTaps(shot.x),cell=i=>Math.max(0,Math.min(nx-1,i))*nz+shot.z;
 // An explosion in water gives the same pressure as waveSolve. A force is a line load with a 1 N/m Ricker pulse.
 // At a free surface the force is a vertical traction on the surface node.
 const push=force&&free&&!shot.z;let load=0;
 if(push);else if(force)for(const [i,a] of put)for(const [j,w] of depths(shot.z+top)){const k=at(i+n,j);source.push([k,a*w*bz[k]/(h*r2)]);}
 else for(const [i,a] of put)source.push([at(i+n,shot.z+top),-a*dt*c33[cell(i)]/rho[cell(i)]/(h*hz)]);
 const pushed=new Float64Array(X);if(push)for(const [i,a] of put)pushed[i+n]=a;
 if(prepare){
  const pulse=(time,t)=>{if(signature)return signature[t]||0;const y=(Math.PI*freq*time)**2;return y>60?0:force?(1-2*y)*Math.exp(-y):time*Math.exp(-y);},side=(2*L+1)*Z,deep=(2*L+1)*X,names=['A','B','T','U','W',...(general?['EX','EZ','EG']:[]),...(tilt?['Y1','Y2','Q1','Q2']:[]),...(tilt&&lossy?['Y3','Y4','Q3','Q4']:[]),...(lossy?memory.map((_,k)=>'m'+k):[]),...(point?['V','Y','C','D','Q','XO','ZO','EY']:[]),...(point&&lossy?['Y','C','D'].flatMap(k=>[0,1,2].map(l=>'m'+k+l)):[])];
  const base={X,Z,S,N,L,wide:2*L+1,n,top,free,nt,lead,step,mx,mz,gap,r,tilt,lossy,point,force,rowsT,rowsW,rowsN,mirror,decay,gain,half,past:h*h/dt,watch,own:[...names.map(k=>[k,N]),...Array.from({length:point?12:8},(_,k)=>['e'+k,(k<8?k%4<2:k%2===0)?side:deep]),...(point?[['fade',4]]:[]),['pushed',X]],
   shared:{K11,K13,K33,K55,bx,bz,surface:Float32Array.from(surface),stiff:Float32Array.from(stiff,v=>v||1),pull:Float32Array.from(pull),...(point?{across:Float32Array.from(across),...(tilt?{k25,s13}:{}),...(lossy?{l12,l23,l22,Lx,Lz,...(tilt?{j25}:{})}:{}),Kx,Kz,mx2,mz2,k12,k13,s12,s22,push2,half2}:{}),...(tilt?{s55,k15,k35}:{}),...(lossy?{L11,L13,L33,L55}:{}),...(tilt&&lossy?{t55,j15,j35}:{}),...Object.fromEntries([['x',tx],['z',tz]].flatMap(([k,q])=>q.flatMap((m,half)=>m.map((v,c)=>[k+'abc'[c]+half,v]))))},
   pulse:t=>pulse((t+(force?0:.5)-lead)*dt,t),
   // The test on energy that the loop below makes, from the values of a finished run. value(t) gives the energy at step t.
   watchEnergy(value){let peak=0,least=Infinity,most=0,seen=0;for(let t=0;t<=nt;t++)if(t>2*lead&&t%watch===0){peak=Math.max(peak,value(t));if(++seen===span){most=Math.max(most,peak);if(peak>4*least&&peak>1e-10*most||!Number.isFinite(peak))return true;least=Math.min(least,peak);peak=seen=0;}}return false;}};
  base.aim=(shot,spread,fade)=>{
   const put=waveTaps(shot.x),push=force&&free&&!shot.z,source=[],pushed=new Float32Array(X),q=pointsOf(spread),name=(f,scale=1)=>list=>list.map(([k,w])=>[f,k,w*scale]);
   if(push)for(const [i,a] of put)pushed[i+n]=a;else if(force)for(const [i,a] of put)for(const [j,w] of depths(shot.z+top)){const k=at(i+n,j);source.push(['W',k,a*w*bz[k]/(h*r2)]);}
   else for(const [i,a] of put){const k=at(i+n,shot.z+top),m=Math.max(0,Math.min(nx-1,i))*nz+shot.z,g=-a*dt*c33[m]/rho[m]/(h*hz);if(shot.moment){const {xx,zz,xz}=shot.moment;source.push(['A',k,g*xx],['B',k,g*zz/r2],...[0,1,S,S+1].map(d=>['T',k-d,g*xz/(4*r)]));}else source.push(['A',k,g],['B',k,g/r2],...(point?[['Y',k,g]]:[]));}
   return {...base,start:{pushed,...(point?{fade:Float32Array.of(fade,0,0,0)}:{})},source,push:push?t=>-pulse((t+1-lead)*dt,t+1)/(h*r2):null,points:[q.map(({p})=>point?[...name('A',-1/3)(p),...name('B',-r2/3)(p),...name('Y',-1/3)(p)]:[...name('A',-.5)(p),...name('B',-r2/2)(p)]),q.map(({z})=>name('W',1/r)(z)),q.map(({x})=>name('U')(x))]};
  };
  return base.aim(shot,spread,fade);
 }
 for(let t=0;t<=nt;t++){
  const s=t-lead;
  if(s>=0&&s%every===0&&gap&&(s/every)%gap===0&&movie.length<=frames){
   const f=new Float32Array(mx*mz);for(let i=0;i<mx;i++)for(let j=0;j<mz;j++){const k=at(i*step+n,j*step+top);f[i*mz+j]=(W[k]+W[k-1])/2/r;}
   movie.push({time:s/every*p.sample,data:f});
  }
  // Velocities are half a step apart from stresses, so the two nearest are averaged.
  const record=s>=0&&s%every===0;if(record){sample(previous);const j=s/every;for(let i=0;i<count;i++)traces[i*ns+j]=point?-(read(A,points[i].p)+r2*read(B,points[i].p)+read(Y,points[i].p))/3:-(read(A,points[i].p)+r2*read(B,points[i].p))/2;}
  const reach=Math.ceil(vmax*t*g/Math.min(1,r))+12,i0=Math.max(0,Math.floor(shot.x)+n-reach),i1=Math.min(X,Math.ceil(shot.x)+n+reach+1),j0=Math.max(0,shot.z+top-reach),j1=Math.min(Z,shot.z+top+reach+1),deep=free?Math.max(near,j0):j0,area=[i0,i1,j0,j1];
  if(point)run('sideWave',...area,[V,Q,Y,push2,U,W,mx2,mz2],[fade],k=>{V[k]+=push2[k]*(Q[k]+Y[k]);U[k]*=1-fade*mx2[k];W[k]*=1-fade*mz2[k];});
  if(free&&j0<near)for(let i=i0;i<i1;i++)for(let j=0;j<near;j++){
   const k=at(i,j),z=k-j;
   U[k]+=bx[k]*(fw(A,k,S)+down(T,z,rowsT[j]));W[k]+=bz[k]*(bw(T,k,S)+down(B,z,rowsN[j]));
  }
  if(kernel)kernel.elasticVelocity(S,i0,i1,deep,j1,...[A,B,T,U,W,bx,bz].map(a=>a.byteOffset));
  else for(let i=i0;i<i1;i++)for(let j=deep;j<j1;j++){const k=at(i,j);U[k]+=bx[k]*(fw(A,k,S)+bw(T,k,1));W[k]+=bz[k]*(bw(T,k,S)+fw(B,k,1));}
  absorb('velocity',i0,i1,j0,j1);
  const pulse=(time,t)=>{if(signature)return signature[t]||0;const y=(Math.PI*freq*time)**2;return y>60?0:force?(1-2*y)*Math.exp(-y):time*Math.exp(-y);};
  if(force){const w=pulse((t-lead)*dt,t);if(w)for(const [k,a] of source)W[k]+=a*w;}
  if(point){diff(area,V,X1,S,1);diff(area,V,Z1,1,1,false,rowsN);absorb('wave',i0,i1,j0,j1);shear(area,U,C,X1,XO,Kx,mx2,bx,Lx,pastC);shear(area,W,D2,Z1,ZO,Kz,mz2,bz,Lz,pastD);[X1,XO,Z1,ZO]=[XO,X1,ZO,Z1];if(calm)for(const f of firm<3?[U,W,V]:[U,W])smooth(area,f);}
  if(record){sample(now);const j=s/every;for(let i=0;i<count;i++){traces[(count+i)*ns+j]=(previous[i]+now[i])/2;traces[(2*count+i)*ns+j]=(previous[count+i]+now[count+i])/2;}}
  if(t>2*lead&&t%watch===0){
   peak=Math.max(peak,energy());
   if(++seen===span){
    most=Math.max(most,peak);if(peak>4*least&&peak>1e-10*most||!Number.isFinite(peak)){if(firm===(point?3:2))throw Error('The wavefield became unstable. Raise the slowest velocity or reduce contrasts.');return waveSolveElastic(p,model,{shot,receiverZ,receivers,frames,compiled,firm:firm+1,signature},progress);}
    least=Math.min(least,peak);peak=seen=0;
   }
  }
  if(t===nt)break;
  let change=0;if(push){const v=-pulse((t+1-lead)*dt,t+1)/(h*r2);change=v-load;load=v;}
  if(free&&j0<near)for(let i=i0;i<i1;i++){
   const k0=at(i,0),ex0=bw(U,k0,S),added=change*pushed[i],ez0=added/stiff[i]-surface[i]*ex0;
   if(added){B[k0]+=added;A[k0]+=surface[i]*added;}
   for(let j=0;j<near;j++){
    const k=at(i,j),z=k-j,x=j?bw(U,k,S):ex0,y=j?down(W,z,rowsW[j])+(j===1?-(point?ez0-across[i]*EY[k0]:ez0)/22:0):0;
    if(general){EX[k]=x;EZ[k]=j?y:ez0;EG[k]=down(U,z,rowsN[j])+fw(W,k,S);continue;}
    A[k]+=K11[k]*x+K13[k]*y;B[k]+=K13[k]*x+K33[k]*y;T[k]+=K55[k]*(down(U,z,rowsN[j])+fw(W,k,S));
   }
  }
  if(general){
   const w=[i0,i1,j0,j1];
   run('elasticStrain',i0,i1,deep,j1,[U,W,EX,EZ,EG],[],k=>{EX[k]=bw(U,k,S);EZ[k]=bw(W,k,1);EG[k]=fw(U,k,1)+fw(W,k,S);});
   absorb('strain',i0,i1,j0,j1);
   hooke(w,A,B,T,[K11,K13,K33,K55],true);if(tilt)couple(w,A,B,s55,k15,k35,k25,point&&bend);
   if(lossy){hooke(w,RA,RB,RT,[L11,L13,L33,L55],false);if(tilt)couple(w,RA,RB,t55,j15,j35,j25,point&&bendL);}
   if(point){
    // Strain and stress across the line.
    if(lossy){if(tilt)run('lessen',...w,[bend,bendL],[half],k=>{bend[k]-=half*bendL[k];});else times(w,bend,l12,none);recall(w,bend,unit,pastY,-1);}
    diff(w,C,QN,S,0);diff(w,D2,QN,1,0,true,rowsT);absorb('side',i0,i1,j0,j1);
    run('sideStress',...w,[A,B,Y,Q,EY,QN,EX,EZ,k12,k13,s12,s13,s22,half2,bend],[fade],k=>{const f=fade*half2[k],s=Q[k]+Y[k]+QN[k],v=(Y[k]+k12[k]*EX[k]+k13[k]*EZ[k]+bend[k]-s22[k]*f*s)/(1+s22[k]*f),e=-f*(s+v);EY[k]=e;Y[k]=v;A[k]+=s12[k]*e;B[k]+=s13[k]*e;Q[k]=QN[k];});
    if(lossy){times(w,RA,l12,EY,true);times(w,RB,l23,EY,true);times(w,RS,l12,EX);times(w,RS,l23,EZ,true);times(w,RS,l22,EY,true);if(tilt)times(w,RS,unit,bendL,true);remember(w,bend,RS,pastY);}
   }
   if(tilt)lean(w,T,s55,k15,k35,k25,change);
   if(lossy){if(tilt)lean(w,RT,t55,j15,j35,j25);remember(w,A,RA,memory.slice(0,3));remember(w,B,RB,memory.slice(3,6));remember(w,T,RT,memory.slice(6));}
   damp(...w);
  }else if(kernel)kernel.elasticStress(S,i0,i1,deep,j1,...[A,B,T,U,W,K11,K13,K33,K55].map(a=>a.byteOffset));
  else for(let i=i0;i<i1;i++)for(let j=deep;j<j1;j++){const k=at(i,j),x=bw(U,k,S),y=bw(W,k,1);A[k]+=K11[k]*x+K13[k]*y;B[k]+=K13[k]*x+K33[k]*y;T[k]+=K55[k]*(fw(U,k,1)+fw(W,k,S));}
  if(!general)absorb('stress',i0,i1,j0,j1);
  if(!force){const w=pulse((t+.5-lead)*dt,t);if(w)for(const [k,a] of source){if(shot.moment){const {xx,zz,xz}=shot.moment;A[k]+=a*w*xx;B[k]+=a*w*zz/r2;for(const d of [0,1,S,S+1])T[k-d]+=a*w*xz/(4*r);continue;}A[k]+=a*w;B[k]+=a*w/r2;if(point)Y[k]+=a*w;}}
  if(t%50===0)progress(t/nt);
 }
 waveTimeCorrection(traces,ns,p.sample,dt,freq*4);
 for(let i=0;i<traces.length;i++)if(!Number.isFinite(traces[i]))throw Error('Wavefield became non-finite.');
 return {traces,movie,mx,mz,step,compiled:!!kernel,firm};
}

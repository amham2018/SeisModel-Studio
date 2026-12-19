// Local experiments use SI coordinates, milliseconds for displayed time, and MRayl.
const quantitative=(()=>{
 const check=(ok,message)=>{if(!ok)throw Error(message)};
 const series=(n,f)=>Array.from({length:n},(_,i)=>f(i));
 const result=(labels,rows,note)=>({labels,rows,note});
 function invert(a,dt,[freq,lambda,iterations,initial]){
  check(dt>0&&freq*dt<.4,'Reduce the wavelet frequency for this interval.');
  const n=a.length,m=Math.min(n-1,Math.ceil(2/(dt*freq)));
  check(n*(2*m+1)*iterations<=30000000,'Reduce iterations or choose a shorter trace.');
  const w=series(2*m+1,i=>waveValue({wave:'Ricker',freq},(i-m)*dt));
  // Even kernel and matching zero padding make the operator self-adjoint.
  const apply=b=>Float64Array.from({length:n},(_,i)=>{
   let sum=0;
   for(let k=Math.max(-m,-i);k<=Math.min(m,n-1-i);k++)sum+=w[k+m]*b[i+k];
   return sum;
  });
  const step=1/w.reduce((s,x)=>s+Math.abs(x),0)**2;
  const x=new Float64Array(n),y=new Float64Array(n),history=[];
  let t=1;
  for(let it=0;it<iterations;it++){
   const grad=apply(apply(y).map((v,i)=>v-a[i]));
   const next=(1+Math.sqrt(1+4*t*t))/2;
   for(let i=0;i<n;i++){
    const u=y[i]-step*grad[i],v=Math.sign(u)*Math.max(0,Math.abs(u)-step*lambda);
    y[i]=v+(t-1)/next*(v-x[i]);x[i]=v;
   }
   t=next;
   const synth=apply(x),err=synth.reduce((s,v,i)=>s+(v-a[i])**2,0);
   history.push([it+1,Math.sqrt(err/n),err/2+lambda*x.reduce((s,v)=>s+Math.abs(v),0)]);
  }
  const predicted=apply(x);
  let z=initial;
  const rows=series(n,i=>{
   z*=Math.exp(2*x[i]);
   check(z>0&&Number.isFinite(z),'Unstable impedance. Check amplitude scaling.');
   return [i*dt*1000,x[i],a[i],predicted[i],a[i]-predicted[i],z];
  });
  const out=result(['TWT (ms)','Reflectivity','Observed','Modeled','Residual','Approx. AI (MRayl)'],rows,'Sparse FISTA with a zero-phase Ricker wavelet. AI uses the small-contrast log approximation and an assumed starting value. Absolute low frequencies are unconstrained.');
  out.extra=result(['Iteration','Residual RMS','Objective'],history,'Least squares plus L1 penalty. FISTA may be nonmonotonic.');
  return out;
 }
 function tensor(d,y,x,w){
  const {nx,ns,dx,domain,dz,dt}=d.c,h=domain==='Depth'?dz:dt/1000;
  check(nx>=3&&ns>2*w+2,'Select a larger section.');
  const at=(i,j)=>d.arr[(y*nx+i)*ns+j];
  const rows=[];
  for(let j=w+1;j<ns-w-1;j++){
   let a=0,b=0,c=0;
   for(let i=Math.max(1,x-2);i<=Math.min(nx-2,x+2);i++)for(let k=j-w;k<=j+w;k++){
    const u=at(i+1,k)-at(i-1,k),v=at(i,k+1)-at(i,k-1);
    a+=u*u;b+=u*v;c+=v*v;
   }
   const gap=Math.hypot(a-c,2*b),quality=a+c?gap/(a+c):0;
   const slope=quality>.1&&c-a+gap>1e-10*(a+c)?-2*b*h/((c-a+gap)*dx):null;
   rows.push([j*h,slope,quality,at(x,j)]);
  }
  return result([domain==='Depth'?'Depth (m)':'TWT (s)',domain==='Depth'?'Slope (m/m)':'Slope (s/m)','Anisotropy','Amplitude'],rows,'Inline structure tensor over up to five traces. Pixel gradients are converted to physical slope. Blank values mark weak orientation or vertical events.');
 }
 function vti([vp,vs,epsilon,delta,gamma]){
  const a=vp**2,l=vs**2,b=a*(1+2*epsilon),n=l*(1+2*gamma),r=(a-l)*(a-l+2*a*delta);
  const f=Math.sqrt(r)-l;
  check(vp>vs&&n>0&&r>=0&&(b-n)*a>f*f,'Unstable VTI stiffness. Adjust velocities or Thomsen parameters.');
  return result(['Angle (°)','qP (m/s)','qSV (m/s)','SH (m/s)'],series(91,i=>{
   const x=Math.sin(i*Math.PI/180)**2,z=1-x,u=b*x+l*z,v=l*x+a*z,g=Math.hypot(u-v,2*Math.sqrt(r*x*z));
   return [i,Math.sqrt((u+v+g)/2),Math.sqrt((u+v-g)/2),Math.sqrt(n*x+l*z)];
  }),'Christoffel phase speeds for transverse isotropy with a vertical symmetry axis. Angle is measured from vertical. These are phase velocities, not ray velocities.');
 }
 function pick(d,y,seed,start,lag,gate){
  const {nx,ns,domain,dz,dt}=d.c;
  check(start>=gate&&start<ns-gate,'Seed must be inside the trace with room for the gate.');
  const at=(x,j)=>d.arr[(y*nx+x)*ns+j],rows=[];
  const add=(i,j,r)=>rows.push([d.c.xl+i*d.c.step,j*(domain==='Depth'?dz:dt),r,at(i,j)]);
  add(seed,start,1);
  for(const sign of [-1,1]){
   let j=start;
   for(let i=seed+sign;i>=0&&i<nx;i+=sign){
    let best=-1,win=j;
    for(let m=Math.max(gate,j-lag);m<=Math.min(ns-gate-1,j+lag);m++){
     let aa=0,ab=0,bb=0;
     for(let k=-gate;k<=gate;k++){
      const u=at(i-sign,j+k),v=at(i,m+k);aa+=u*u;ab+=u*v;bb+=v*v;
     }
     const r=aa*bb?ab/Math.sqrt(aa*bb):0;
     if(r>best){best=r;win=m}
    }
    if(best<.7)break;
    j=win;add(i,j,best);
   }
  }
  check(rows.length>1,'No correlated neighbours. Move the seed to a reflection.');
  return result(['Crossline',domain==='Depth'?'Depth (m)':'TWT (ms)','Similarity','Amplitude'],rows.sort((a,b)=>a[0]-b[0]),'Adjacent-trace tracking stops below 0.70 similarity. Check for cycle skips and faults before using picks.');
 }
 function fold([shots,spacing,channels,interval,near,bin]){
  const pairs=shots*channels;
  check(pairs<=2000000,'Limit the spread to two million pairs.');
  const distance=(channels-1)*interval+near;
  const n=Math.round(((shots-1)*spacing+distance/2)/bin)+1;
  check(n<=32000,'Increase CMP bin size.');
  const rows=series(n,i=>[i*bin,0,null,0,0]);
  for(let i=0;i<shots;i++)for(let k=0;k<channels;k++){
   const offset=near+k*interval,r=rows[Math.round((i*spacing+offset/2)/bin)];
   r[1]++;r[2]=Math.min(r[2]??Infinity,offset);r[3]=Math.max(r[3],offset);r[4]+=offset;
  }
  for(const r of rows)if(r[1])r[4]/=r[1];else r[3]=r[4]=null;
  return result(['CMP position (m)','Fold','Near (m)','Far (m)','Mean offset (m)'],rows,pairs+' source-receiver pairs, '+rows.filter(r=>!r[1]).length+' empty bins. Ideal 2D end-on spread rolling in the positive direction, nearest midpoint bin. No subsurface illumination weighting.');
 }
 function fluid([vp,vs,rho,phi,km,k1,r1,k2,r2]){
  const rows=series(101,i=>{
   const a=pre46Fluid({vp,vs,rho,phi:phi/100,km:km*1e6,k1:k1*1e6,r1,k2:k2*1e6,r2,sat0:0,sat1:i/100});
   const ip=a.rho*a.vp/1000,is=a.rho*a.vs/1000;
   return [i,ip,is,a.vp,a.vs,a.rho,a.vp/a.vs,ip*ip-2*is*is,is*is];
  });
  return result(['Fluid B (%)','Ip (MRayl)','Is (MRayl)','Vp (m/s)','Vs (m/s)','Density (g/cc)','Vp/Vs','Lambda rho','Mu rho'],rows,'Gassmann substitution with harmonic fluid mixing. Assumes connected pores, equilibrium pressure and an unchanged dry frame. Lambda rho and mu rho in MRayl squared.');
 }
 function validation(){
  const api=scienceLabTools,rows=[];
  function test(name,target,tol,run){
   try{
    const v=run();rows.push([rows.length+1,Number(Number.isFinite(v)&&Math.abs(v-target)<=tol),name,v,target,tol]);
   }catch{rows.push([rows.length+1,0,name,null,target,tol])}
  }
  test('PP normal incidence',.2,1e-10,()=>elasticCoefficients(2000,1000,2,3000,1400,2,0).pp);
  test('Velocity m/s',2000,10,()=>api.velocity(api.demo(),[500,1500,3500,6,50,0,2000]).rows.sort((a,b)=>b[1]-a[1])[0][0]);
  test('Flat scan rejected',1,0,()=>{const g=api.demo();g.arr.fill(1);try{api.velocity(g,[500,1500,3500,6,50,0,2000])}catch(e){return +/unresolved/.test(e.message)}return 0});
  test('Welch power',.5,1e-8,()=>api.welch(Float64Array.from({length:256},(_,i)=>Math.sin(i*Math.PI/8)),1,256).reduce((a,b)=>a+b)/256);
  test('Gain-only Q withheld',1,0,()=>+api.spectrum(Float64Array.from({length:512},(_,i)=>Math.sin((i%256)**2*.015)*(i>=256?.8:1)),.002,false,[0,256,256,128,5,80]).note.includes('Q unavailable'));
  test('Periodic lag rejected',1,0,()=>{const a=Float64Array.from({length:256},(_,i)=>[1,0,-1,0][i%4]);return +api.shifts(a,a,2,'ms',[24,6,8]).rows.every(r=>r[1]===null)});
  test('Isotropic limit',0,1e-8,()=>Math.max(...vti([3000,1500,0,0,0]).rows.map(r=>Math.abs(r[1]-3000))));
  test('Zero input inversion',0,1e-10,()=>invert(new Float64Array(128),.002,[25,.01,10,5]).rows.reduce((s,r)=>s+Math.abs(r[1]),0));
  return result(['Test','Pass','Reference','Measured','Expected','Tolerance'],rows,rows.filter(r=>r[1]).length+' of '+rows.length+' CPU reference checks passed. Export the table for the numerical record.');
 }
 return {fluid,fold,invert,tensor,vti,pick,validation};
})();

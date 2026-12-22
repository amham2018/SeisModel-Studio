// Local experiments use SI coordinates, milliseconds for displayed time, and MRayl.
const quantitative=(()=>{
 const check=(ok,message)=>{if(!ok)throw Error(message)};
 const series=(n,f)=>Array.from({length:n},(_,i)=>f(i));
 const result=(labels,rows,note)=>({labels,rows,note});
 function invert(input,dt,[freq,lambda,iterations,initial,scale=1,maxRC=.25,minAI=.5,maxAI=30]){
  check(scale>0&&minAI>0&&initial>=minAI&&initial<=maxAI&&maxAI>minAI,'Check amplitude scale and impedance bounds.');
  const a=Float64Array.from(input,v=>v*scale);
  const peak=a.reduce((m,v)=>Math.max(m,Math.abs(v)),0);
  check(peak<=1,'Scaled amplitude exceeds 1. Verify wavelet calibration and set the input multiplier.');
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
   check(Math.abs(x[i])<=maxRC,'Reflectivity exceeds the configured contrast limit. Review amplitude calibration.');
   check(z>=minAI&&z<=maxAI,'Impedance outside configured bounds. Check the starting model and amplitude calibration.');
   return [i*dt*1000,x[i],a[i],predicted[i],a[i]-predicted[i],z];
  });
  const out=result(['TWT (ms)','Reflectivity','Scaled input','Modeled','Residual','Approx. AI (MRayl)'],rows,'Experimental / Scaled peak '+peak.toPrecision(4)+' / Residual RMS '+history.at(-1)[1].toPrecision(4)+'. Zero-phase Ricker, small-contrast log approximation. Absolute impedance requires independent low-frequency control.');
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
 function pick(d,y,seed,start,lag,gate,minimum=.7,margin=.02){
  const {nx,ns,domain,dz,dt}=d.c;
  check(start>=gate&&start<ns-gate,'Seed must be inside the trace with room for the gate.');
  const at=(x,j)=>d.arr[(y*nx+x)*ns+j],rows=[];
  // Screen on the same zero-mean signal used for correlation.
  const n=2*gate+1,origin=at(seed,start);
  let sum=0,peak=0;
  for(let k=start-gate;k<=start+gate;k++)sum+=at(seed,k)-origin;
  for(let k=start-gate;k<=start+gate;k++)peak=Math.max(peak,Math.abs(at(seed,k)-origin-sum/n));
  const floor=n*(peak*.001)**2;
  function match(a,j,b){
   const scores=[];
   const lo=Math.max(gate,j-lag),hi=Math.min(ns-gate-1,j+lag);
   function score(m){
    // Shift before accumulating moments to avoid subtracting large DC terms.
    const refA=at(a,j),refB=at(b,m);
    let aa=0,bb=0,ab=0,sa=0,sb=0;
    for(let k=-gate;k<=gate;k++){
     const u=at(a,j+k)-refA,v=at(b,m+k)-refB;
     sa+=u;sb+=v;aa+=u*u;bb+=v*v;ab+=u*v;
    }
    aa-=sa*sa/n;bb-=sb*sb/n;ab-=sa*sb/n;
    return aa>floor&&bb>floor?Math.min(1,ab/Math.sqrt(aa*bb)):-2;
   }
   for(let m=lo;m<=hi;m++)scores.push(score(m));
   const best=Math.max(...scores),i=scores.indexOf(best);
   if(best===-2)return {reason:'insufficient energy'};
   if(best<minimum)return {reason:'low correlation'};
   if(scores.filter(s=>s>=best-1e-9).length!==1)return {reason:'tied peaks'};
   // Probe one sample outside the search only to veto a clipped peak.
   // Never pick beyond the lag limit or read outside a complete gate.
   if(i===0&&lo>gate&&score(lo-1)>=best-1e-9)return {reason:'search limit'};
   if(i===scores.length-1&&hi<ns-gate-1&&score(hi+1)>=best-1e-9)return {reason:'search limit'};
   const other=Math.max(-1,...scores.filter((s,k)=>Math.abs(k-i)>1&&s>=(scores[k-1]??-2)&&s>=(scores[k+1]??-2)));
   if(best-other<margin)return {reason:'competing peaks'};
   const left=scores[i-1],right=scores[i+1],curve=left-2*best+right;
   const delta=best<1-1e-9&&left>=-1&&right>=-1&&curve< -1e-8?.5*(left-right)/curve:0;
   return {j:lo+i,best,delta,gap:other<0?null:best-other};
  }
  const add=(i,j,r,gap)=>rows.push([d.c.xl+i*d.c.step,j*(domain==='Depth'?dz:dt),r,at(i,Math.round(j)),gap]);
  const stops=[];
  add(seed,start,1,null);
  for(const sign of [-1,1]){
   let j=start;
   for(let i=seed+sign;i>=0&&i<nx;i+=sign){
    const forward=match(i-sign,j,i);
    const xl=d.c.xl+i*d.c.step;
    if(forward.reason){
     stops.push('XL '+xl+' ('+forward.reason+')');
     break;
    }
    const back=match(i,forward.j,i-sign);
    if(back.reason||back.j!==j){
     stops.push('XL '+xl+' (reverse check, '+(back.reason||'different sample')+')');
     break;
    }
    j=forward.j;
    add(i,j+forward.delta,forward.best,forward.gap);
   }
  }
  const report=stops.length?'Stopped before '+stops.join(', ')+'. ':'';
  check(rows.length>1,'No reliable neighbours. '+report+'Review gate and lag settings.');
  return result(['Crossline',domain==='Depth'?'Depth (m)':'TWT (ms)','Correlation','Nearest amplitude','Peak margin'],rows.sort((a,b)=>a[0]-b[0]),rows.length+' picks / '+report+'Zero-mean correlation, reciprocal check and fractional peak refinement. Tracking stops if correlation stays level or rises one sample past a winning lag boundary. Review fault crossings. Seed correlation is 1 by definition. Correlation measures similarity. It does not estimate pick probability. Nearest amplitudes include the original baseline.');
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
 function condition(input,dt,[low,high,order,hampel,limit,phase]){
  check(low>0&&high>low&&high<.5/dt,'Set increasing corners below the trace Nyquist frequency.');
  const n=input.length,N=2**Math.ceil(Math.log2(2*n));
  const real=new Float64Array(N),imag=new Float64Array(N);
  const median=a=>a.sort((a,b)=>a-b)[a.length>>1];
  let replaced=0;
  for(let i=0;i<n;i++){
   real[i]=input[i];
   if(!hampel||i<hampel||i>=n-hampel)continue;
   const w=Array.from(input.slice(i-hampel,i+hampel+1)),m=median(w);
   const mad=median(w.map(x=>Math.abs(x-m)));
   if(Math.abs(real[i]-m)>limit*1.4826*mad){real[i]=m;replaced++}
  }
  const mean=real.subarray(0,n).reduce((s,v)=>s+v,0)/n;
  for(let i=0;i<n;i++)real[i]-=mean;
  labFFT(real,imag);
  for(let i=0;i<N;i++){
   const f=Math.min(i,N-i)/(N*dt),a=f?1/Math.sqrt((1+(low/f)**(2*order))*(1+(f/high)**(2*order))):0;
   const t=(i===0||i===N/2?0:i<N/2?1:-1)*phase*Math.PI/180;
   const u=real[i],v=imag[i];
   real[i]=a*(u*Math.cos(t)-v*Math.sin(t));imag[i]=a*(v*Math.cos(t)+u*Math.sin(t));
  }
  labFFT(real,imag,true);
  return result(['TWT (ms)','Filtered','Input','Removed'],series(n,i=>[i*dt*1000,real[i],input[i],input[i]-real[i]]),
   'Hampel replacements '+replaced+' / Mean removed / Butterworth magnitude and phase rotation. Inspect edge ringing and the removed signal before using the result.');
 }
 function panel(g,[first,last,lo,hi,half,mute]){
  check(g&&g.options.axis==='offset'&&g.options.mode==='PP','Choose a PP offset gather.');
  const {dt,ns,count}=g.options;
  check(first>half*dt*1000&&last>first&&last<(ns-1-half)*dt*1000&&hi>lo,'Check time gate and velocity limits.');
  const width=61,height=61;
  check(count>=3&&width*height*count*(2*half+1)<=8e6,'Reduce gate width or offset count.');
  let peak=0,tPeak,vPeak;
  const rows=series(width*height,index=>{
   const t=first+(last-first)*Math.floor(index/width)/(height-1),v=lo+(hi-lo)*(index%width)/(width-1);
   let num=0,den=0,min=count,center=0;
   for(let k=-half;k<=half;k++){
    let sum=0,power=0,fold=0;
    const zero=t/1000+k*dt;
    for(let off=0;off<count;off++){
     const tau=Math.hypot(zero,g.coordinates[off]/v);
     if(tau>zero*(1+mute/100))continue;
     const f=tau/dt,j=Math.floor(f);
     if(j>=ns-1)continue;
     const i=off*ns+j,a=g.arr[i]*(1-(f-j))+g.arr[i+1]*(f-j);
     sum+=a;power+=a*a;fold++;
    }
    if(k===0)center=fold?Math.abs(sum/fold):0;
    num+=sum*sum;den+=power*fold;min=Math.min(min,fold);
   }
   const score=min>=Math.max(3,count/2)&&den>0?num/den:null;
   return [t,v,score,min,den,center];
  });
  const energy=rows.reduce((m,r)=>Math.max(m,r[4]),0);
  const maxCenter=rows.reduce((m,r)=>r[2]===null?m:Math.max(m,r[5]),0);
  peak=0;
  for(const r of rows){
   if(r[4]<energy*1e-5)r[2]=null;
   const weighted=r[2]===null?null:r[2]*r[5]/(maxCenter||1);
   r.push(weighted);
   if(weighted>peak){peak=weighted;tPeak=r[0];vPeak=r[1]}
  }
  check(peak>0,'No supported energy in this panel.');
  const out=result(['Time (ms)','Velocity (m/s)','Semblance','Min fold','Fold-weighted power','Absolute central stack','Amplitude-weighted score'],rows,
   'Amplitude-weighted candidate '+peak.toFixed(3)+' near '+tPeak.toFixed(1)+' ms / '+vPeak.toFixed(0)+' m/s. Color shows raw semblance. Gray cells lack support. Click a time to refine.');
  out.panel={width,height,lo,hi,first,last};
  return out;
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
  for(const pattern of ['Constant','Periodic'])test(pattern+' horizon rejected',1,0,()=>{
   const d={c:{nx:9,ns:128,domain:'Depth',xl:500,step:2,dz:5},arr:Float32Array.from({length:1152},(_,i)=>pattern==='Constant'?1:[1,0,-1,0][i%4])};
   try{pick(d,0,4,64,4,8);return 0}catch(e){return +e.message.includes('reliable neighbours')}
  });
  test('Inversion scale guard',1,0,()=>{try{invert([0,12,0],.002,[25,.01,10,5]);return 0}catch(e){return +e.message.includes('calibration')}});
  return result(['Test','Pass','Reference','Measured','Expected','Tolerance'],rows,rows.filter(r=>r[1]).length+' of '+rows.length+' CPU reference checks passed. Export the table for the numerical record.');
 }
 return {condition,panel,fluid,fold,invert,tensor,vti,pick,validation};
})();

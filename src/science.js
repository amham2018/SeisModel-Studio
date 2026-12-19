// Bounded, read-only experiments. Time in seconds unless labeled ms.
const scienceLabTools=(()=>{
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};
 const points=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
 const fmt=x=>Number(x.toPrecision(5));
 const result=(labels,rows,note)=>({labels,rows,note});
 function demo(){
  const a={vp:2000,vs:1000,rho:2},b={vp:2600,vs:1350,rho:2.3};
  return pre46Gather([{a,b,layers:[{...a,h:500}]}],{mode:'PP',axis:'offset',max:800,count:41,ns:750,dt:.002},{wave:'Ricker',freq:25});
 }
 function velocity(g,[ms,lo,hi,half,mute,prev,prior]){
  check(g&&g.options.axis==='offset'&&g.options.mode==='PP','Generate a PP offset gather in Prestack first.');
  const {dt,ns,count}=g.options,t0=ms/1000;
  check(hi>lo&&prev<ms&&t0>half*dt&&t0+half*dt<(ns-1)*dt,'Check velocity bounds, previous pick and time gate.');
  check(count>=3,'Use at least three offsets.');
  function stack(t,v){
   let sum=0,power=0,n=0;
   for(let i=0;i<count;i++){
    const moved=Math.hypot(t,g.coordinates[i]/v),u=moved/dt,j=Math.floor(u),f=u-j;
    if(moved>t*(1+mute/100)||j>=ns-1)continue;
    const k=i*ns+j,z=g.arr[k]*(1-f)+g.arr[k+1]*f;
    sum+=z;power+=z*z;n++;
   }
   return {sum,power,n};
  }
  const rows=points(101,i=>{
   const v=lo+(hi-lo)*i/100;
   let a=0,b=0,fold=count;
   for(let j=-half;j<=half;j++){
    const s=stack(t0+j*dt,v);
    fold=Math.min(fold,s.n);a+=s.sum*s.sum;b+=s.power*s.n;
   }
   return [v,b>0&&fold>=Math.max(3,Math.ceil(count/2))?a/b:null,fold];
  });
  const best=rows.filter(r=>r[1]!=null).sort((a,b)=>b[1]-a[1])[0];
  check(best,'No usable energy or insufficient fold. Adjust the time or stretch mute.');
  const span=best[1]-Math.min(...rows.filter(r=>r[1]!=null).map(r=>r[1]));
  check(span>.001&&best[1]>.05,'Velocity unresolved. Insufficient semblance contrast or coherent signal.');
  const peaks=rows.filter((r,i)=>r[1]!=null&&r!==best&&r[1]>=(rows[i-1]?.[1]??-1)&&r[1]>=(rows[i+1]?.[1]??-1));
  const uncertain=best[0]===lo||best[0]===hi||peaks.some(r=>best[1]-r[1]<.02);
  const v=best[0],dix=(ms*v*v-prev*prior*prior)/(ms-prev);
  const out=result(['Velocity (m/s)','Semblance','Minimum fold'],rows,
   'Peak '+fmt(v)+' m/s, semblance '+fmt(best[1])+'. '+(uncertain?'Dix withheld for ambiguous or boundary peak.':dix>0?'Dix interval '+fmt(Math.sqrt(dix))+' m/s.':'Invalid Dix interval.')+
   (v===lo||v===hi?' Peak at scan boundary.':'')+' Assumes horizontal isotropic layers. Unsupported rays '+g.unsupported+', clipped arrivals '+g.clipped+'.');
  out.extra=result(['Time (ms)','NMO stack','Fold'],points(ns,i=>{
   const j=i,s=stack(j*dt,v);
   return [j*dt*1000,s.n?s.sum/s.n:null,s.n];
  }),'Constant velocity stack at '+fmt(v)+' m/s. Full sampling preserved.');
  return out;
 }
 function avo([vp,vs,rho,v2,s2,r2,max]){
  const a=pre46Medium(vp,vs,rho),b=pre46Medium(v2,s2,r2);
  const p=2*(v2-vp)/(vp+v2),s=2*(s2-vs)/(s2+vs),r=2*(r2-rho)/(r2+rho);
  const A=(p+r)/2,B=p/2-2*((vs+s2)/(vp+v2))**2*(r+2*s);
  const rows=points(max+1,i=>{
   const exact=pre46Reflect(a,b,i),t=i*Math.PI/180,x=Math.sin(t)**2;
   return [i,exact?.pp??null,A+B*x,A+B*x+p/2*(Math.tan(t)**2-x)];
  });
  const valid=rows.filter(row=>row[1]!=null),fit=pre46Fit(valid.map(([angle,pp])=>({angle,pp})));
  const x=valid.map(([i])=>Math.sin(i*Math.PI/180)**2),mean=x.reduce((a,b)=>a+b)/x.length;
  const se=fit.rmse*Math.sqrt(x.length/((x.length-2)*x.reduce((a,b)=>a+(b-mean)**2,0)));
  return result(['Angle (°)','Exact PP','Shuey 2','Shuey 3'],rows,'Exact PP fit over '+fit.n+' valid angles. Intercept '+fmt(fit.intercept)+', gradient '+fmt(fit.gradient)+', residual RMS '+fmt(fit.rmse)+'. '+(x.length>2?'Gradient SE '+fmt(se)+' assuming independent residuals. ':'')+'Critical and unsupported exact rays are blank. Approximations assume weak contrasts.');
 }
 function rock([k1,g1,r1,k2,g2,r2,f]){
  check((k1-k2)*(g1-g2)>=0,'Use consistently ordered bulk and shear stiffnesses for these bounds.');
  const rows=points(101,i=>{
   const x=i/100,y=1-x;
   const hill=(a,b)=>(x*a+y*b+1/(x/a+y/b))/2;
   const bound=g=>1/(x/(k1+4*g/3)+y/(k2+4*g/3))-4*g/3;
   const k=hill(k1,k2),g=hill(g1,g2),rho=x*r1+y*r2;
   return [i,k,bound(Math.min(g1,g2)),bound(Math.max(g1,g2)),g,1000*Math.sqrt((k+4*g/3)/rho),1000*Math.sqrt(g/rho),rho];
  });
  const row=rows[f];
  return result(['Mineral A (%)','Hill K','HS lower','HS upper','Hill G','Vp (m/s)','Vs (m/s)','Density'],rows,
   'At '+f+'% A, Vp '+fmt(row[5])+' m/s, Vs '+fmt(row[6])+' m/s, density '+fmt(row[7])+' g/cm³. Solid isotropic mixture. Hashin–Shtrikman bounds apply to bulk modulus in GPa.');
 }
 function welch(a,d,n){
  check(a.length>=n,'Reduce segment length or increase gate length.');
  const power=new Float64Array(n/2+1),re=new Float64Array(n),im=new Float64Array(n);
  let count=0;
  for(let start=0;start+n<=a.length;start+=n/2){
   let mean=0,w2=0;
   for(let i=0;i<n;i++)mean+=a[start+i]/n;
   for(let i=0;i<n;i++){const w=.5-.5*Math.cos(2*Math.PI*i/n);re[i]=w*(a[start+i]-mean);w2+=w*w}
   im.fill(0);labFFT(re,im);count++;
   for(let i=0;i<power.length;i++)power[i]+=(i&&i<n/2?2:1)*(re[i]**2+im[i]**2)*d/w2;
  }
  return power.map(v=>v/count);
 }
 function spectrum(a,d,depth,[start,late,len,n,low,high]){
  check(start+len<=a.length&&late+len<=a.length&&late>start,'Check gate starts and length against the trace.');
  const p=welch(a.subarray(start,start+len),d,n),q=welch(a.subarray(late,late+len),d,n);
  check(depth||high>low,'Upper Q frequency must exceed the lower frequency.');
  const peak=Math.max(...p),last=Math.max(...q);
  check(peak>0,'No spectral energy in the first gate.');
  const rows=points(p.length,i=>[i/(n*d),p[i],q[i],p[i]>peak*1e-5&&q[i]>last*1e-5 ? .5*Math.log(q[i]/p[i]):null]);
  const band=rows.filter(([f,u,v])=>f>=low&&f<=high&&u>peak*1e-5&&v>last*1e-5);
  let note='First peak '+fmt(p.indexOf(peak)/(n*d))+(depth?' cycles/m. Q requires time samples.':' Hz. ');
  if(!depth){
   const mean=band.reduce((s,r)=>s+r[0],0)/band.length;
   const slope=band.reduce((s,[f,u,v])=>s+(f-mean)*.5*Math.log(v/u),0)/band.reduce((s,[f])=>s+(f-mean)**2,0);
   const intercept=band.reduce((s,r)=>s+r[3],0)/band.length-slope*mean;
   const se=Math.sqrt(band.reduce((s,r)=>s+(r[3]-intercept-slope*r[0])**2,0)/(band.length-2)/band.reduce((s,r)=>s+(r[0]-mean)**2,0));
   const resolved=band.length>=4&&slope< -Math.max(1e-8,3*se)&&late>=start+len;
   if(resolved){
    for(const r of rows)r.push(r[0]>=low&&r[0]<=high?intercept+slope*r[0]:null);
    note+='Slope '+fmt(slope)+' s, fit SE '+fmt(se)+' s. ';
   }
   note+=resolved?'Apparent Q '+fmt(-Math.PI*(late-start)*d/slope)+' from '+band.length+' bins. Assumes comparable reflectivity and source spectra.':'Q unavailable. Use separate gates, four supported bins and a negative slope exceeding three fit standard errors.';
  }
  return result([depth?'Cycles/m':'Frequency (Hz)','Early PSD','Late PSD','Log amplitude ratio',...(rows[0].length===5?['Ratio fit']:[])],rows,note+' Hann segments, 50% overlap.');
 }
 function shifts(a,b,d,unit,[half,lag,stride]){
  check(a.length===b.length&&a.length>2*(half+lag),'Reduce window or lag.');
  const rows=[],step=Math.max(stride,Math.ceil(a.length/512));
  let peakA=0,peakB=0;
  for(let i=0;i<a.length;i++){
   peakA=Math.max(peakA,Math.abs(a[i]));peakB=Math.max(peakB,Math.abs(b[i]));
  }
  const thresholdA=(2*half+1)*(peakA*.001)**2,thresholdB=(2*half+1)*(peakB*.001)**2;
  check((2*half+1)*(2*lag+1)*Math.ceil(a.length/step)<=8e6,'Increase stride or reduce lag and window.');
  for(let j=half+lag;j<a.length-half-lag;j+=step){
   let nrms=null;
   const scores=points(2*lag+1,k=>{
    let aa=0,bb=0,ab=0,diff=0,sx=0,sy=0;
    for(let t=j-half;t<=j+half;t++){
     const x=a[t],y=b[t+k-lag];sx+=x;sy+=y;aa+=x*x;bb+=y*y;ab+=x*y;diff+=(x-y)**2;
    }
    if(k===lag&&aa+bb>0)nrms=200*Math.sqrt(diff)/(Math.sqrt(aa)+Math.sqrt(bb));
    const n=2*half+1;
    aa-=sx*sx/n;bb-=sy*sy/n;ab-=sx*sy/n;
    return aa>thresholdA&&bb>thresholdB?Math.max(-1,Math.min(1,ab/Math.sqrt(aa*bb))):-2;
   });
   const best=Math.max(...scores),i=scores.indexOf(best),curve=scores[i-1]-2*best+scores[i+1];
   const ambiguous=scores.some((s,k)=>Math.abs(i-k)>1&&s>=best-.001&&s>=(scores[k-1]??-2)&&s>=(scores[k+1]??-2));
   const shift=!ambiguous&&best>.5&&curve< -1e-9&&scores[i-1]>=-1&&scores[i+1]>=-1?(i-lag+.5*(scores[i-1]-scores[i+1])/curve)*d:null;
   rows.push([j*d,shift,nrms,best===-2?null:best]);
  }
  return result(['Position ('+unit+')','Shift ('+unit+')','NRMS (%)','Peak correlation'],rows,'Positive shift means a later or deeper monitor. Blank shifts indicate low energy, weak, competing, flat or boundary peaks. NRMS uses unaligned samples. Stride '+step+' samples.');
 }
 return {demo,velocity,avo,rock,welch,spectrum,shifts};
})();

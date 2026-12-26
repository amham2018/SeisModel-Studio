// Well tie: LAS reading, log conditioning, time-depth relation, wavelets, synthetic and correlation.
// Depths in m, times in ms two way, velocity in m/s, density in g/cm3.
const wellTie=(()=>{
 const need=(ok,text)=>{if(!ok)throw Error(text)};
 const kinds={
  depth:{names:['DEPT','DEPTH','MD','TDEP'],units:{M:1,METER:1,METERS:1,METRES:1,FT:.3048,F:.3048,FEET:.3048}},
  velocity:{names:['DT','DTC','DTCO','DT4P','AC','SON','DTP','VP','PVEL','VELP','DTLN','BHC'],units:{'US/F':-304800,'US/FT':-304800,'USEC/FT':-304800,'US/M':-1e6,'USEC/M':-1e6,'M/S':1,'KM/S':1000,'FT/S':.3048,'F/S':.3048}},
  density:{names:['RHOB','RHOZ','DEN','ZDEN','RHO','RHOC','DENS'],units:{'G/C3':1,'G/CC':1,'G/CM3':1,GCC:1,'GM/CC':1,'K/M3':.001,'KG/M3':.001}},
  shear:{names:['DTS','DTSM','DT4S','VS','SVEL'],units:{'US/F':-304800,'US/FT':-304800,'USEC/FT':-304800,'US/M':-1e6,'USEC/M':-1e6,'M/S':1,'KM/S':1000,'FT/S':.3048,'F/S':.3048}},
  gamma:{names:['GR','GRC','SGR','CGR','GAMMA'],units:null}
 };
 function las(text){
  let section='',missing=-999.25,wrap=false,values=[],pending=[];const curves=[],well={};
  for(const raw of text.split(/\r\n|\r|\n/)){
   const line=raw.trim();if(!line||line[0]==='#')continue;
   if(line[0]==='~'){section=(line[1]||'').toUpperCase();if(section==='A')need(curves.length,'The curve section must come before the data.');continue}
   if(section==='A'){
    const row=line.split(/[\s,]+/).filter(Boolean).map(Number);
    if(wrap){pending.push(...row);need(pending.length<=curves.length,'A wrapped record has too many values.');if(pending.length===curves.length){values.push(pending);pending=[]}}
    else{need(row.length===curves.length,'A data line has '+row.length+' values for '+curves.length+' curves.');values.push(row)}
    need(values.length<=200000,'Use a log of 200,000 samples or fewer.');continue;
   }
   const m=line.match(/^([^.]*)\.(\S*)\s*(.*)$/);if(!m)continue;
   const name=m[1].trim().toUpperCase(),cut=m[3].lastIndexOf(':'),value=(cut<0?m[3]:m[3].slice(0,cut)).trim(),text=cut<0?'':m[3].slice(cut+1).trim();
   if(section==='V'&&name==='WRAP')wrap=/^YES/i.test(value);
   else if(section==='C')curves.push({name,unit:m[2].toUpperCase(),text});
   else if(section==='W'||section==='P'){if(name==='NULL')missing=Number(value||m[2]);well[name]={value,unit:m[2].toUpperCase()}}
  }
  need(!pending.length,'The last wrapped record is incomplete.');need(curves.length>=2&&values.length>=8,'No curves or data were found in this LAS file.');
  curves.forEach((c,i)=>{c.values=Float64Array.from(values,r=>{const v=r[i];return !Number.isFinite(v)||Math.abs(v-missing)<1e-6?NaN:v})});
  return {curves,well,rows:values.length};
 }
 const base=name=>name.replace(/[:_].*$/,'');
 function guess(curves,kind){const {names,units}=kinds[kind];for(const n of names){const i=curves.findIndex(c=>base(c.name)===n&&(!units||units[c.unit]));if(i>=0)return i}return kind==='depth'?0:-1}
 // A negative factor marks slowness: velocity = -factor / value.
 function convert(curve,kind){const f=kinds[kind].units?.[curve.unit];need(!kinds[kind].units||f,'Curve '+curve.name+' has unit “'+(curve.unit||'none')+'”. Expected '+Object.keys(kinds[kind].units||{}).join(', ')+'.');return !f?curve.values:curve.values.map(v=>f<0?(v>0?-f/v:NaN):v*f)}
 const median=a=>{const s=Array.from(a).sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
 // Keep the longest usable range, fill short gaps, estimate missing density and remove isolated spikes.
 function condition({depth,velocity,density,shear,gamma},{elevation=0,spike=0,gap=10}={}){
  const at=[];depth.forEach((z,i)=>{if(Number.isFinite(z)&&velocity[i]>=300&&velocity[i]<=12000)at.push(i)});need(at.length>=8,'The log has fewer than 8 usable velocity samples.');
  at.sort((a,b)=>depth[a]-depth[b]);const index=at.filter((v,i)=>!i||depth[v]>depth[at[i-1]]);
  let best=[0,0],start=0;for(let i=1;i<=index.length;i++)if(i===index.length||depth[index[i]]-depth[index[i-1]]>gap){if(depth[index[i-1]]-depth[index[start]]>depth[index[best[1]]]-depth[index[best[0]]])best=[start,i-1];start=i}
  const use=index.slice(best[0],best[1]+1);need(use.length>=8,'The log is broken by gaps longer than '+gap+' m.');
  const z=Float64Array.from(use,i=>depth[i]-elevation);let vp=Float64Array.from(use,i=>velocity[i]),spikes=0;
  if(spike>0){const k=5,src=vp;vp=src.map((v,i)=>{const m=median(src.subarray(Math.max(0,i-k),i+k+1));if(Math.abs(v-m)>spike/100*m){spikes++;return m}return v})}
  let estimated=0;const rho=Float64Array.from(use,(i,j)=>{const r=density?.[i];if(r>=1&&r<=4)return r;estimated++;return .31*vp[j]**.25});
  const vs=Float64Array.from(use,(i,j)=>{const s=shear?.[i];return s>100&&s<vp[j]?s:NaN}),gr=Float64Array.from(use,i=>gamma?.[i]??NaN);
  return {z,vp,rho,vs,gr,estimated,spikes,dropped:depth.length-use.length};
 }
 function checkshots(text){
  const rows=text.trim()?text.trim().split(/\n/).map(l=>l.trim().split(/[,;\s]+/).map(Number)):[];
  need(rows.every(([z,t],i)=>rows[i].length===2&&Number.isFinite(z)&&Number.isFinite(t)&&t>=0&&(!i||z>rows[i-1][0]&&t>rows[i-1][1])),'Enter one depth and two-way time per line, both increasing.');return rows;
 }
 const lerp=(xs,ys,x)=>{let a=0,b=xs.length-1;if(x<=xs[0])return ys[0];if(x>=xs[b])return ys[b];while(b-a>1){const m=a+b>>1;if(xs[m]<=x)a=m;else b=m}return ys[a]+(ys[b]-ys[a])*(x-xs[a])/(xs[b]-xs[a])};
 // The sample at z[i] holds down to z[i+1]. Checkshots replace the drift of the sonic, not its detail.
 function timeDepth(log,start,shots=[]){
  const {z,vp}=log,t=new Float64Array(z.length);t[0]=start;for(let i=1;i<z.length;i++)t[i]=t[i-1]+2000*(z[i]-z[i-1])/vp[i-1];
  const inside=shots.filter(([d])=>d>=z[0]&&d<=z.at(-1));if(!shots.length)return {t,drift:[]};
  need(inside.length,'No checkshot lies inside the log.');
  const depths=inside.map(s=>s[0]),drift=inside.map(([d,q])=>q-lerp(z,t,d)),out=t.map((v,i)=>v+lerp(depths,drift,z[i]));
  need(out.every((v,i)=>!i||v>out[i-1]),'These checkshots would make time run backwards. Check their units and datum.');return {t:out,drift:inside.map(([d],i)=>[d,drift[i]])};
 }
 // Stretch and squeeze between tie points. Beyond the ends the shift stays constant.
 function warp(t,pairs){
  if(!pairs.length)return t;const p=[...pairs].sort((a,b)=>a[0]-b[0]),x=p.map(v=>v[0]),y=p.map(v=>v[1]);
  need(p.every((v,i)=>!i||v[0]>p[i-1][0]&&v[1]>p[i-1][1]),'Tie points must keep the events in order.');
  return t.map(v=>v<=x[0]?v+y[0]-x[0]:v>=x.at(-1)?v+y.at(-1)-x.at(-1):lerp(x,y,v));
 }
 // Impedance averaged over the time of each sample, then reflection coefficients on the seismic samples.
 function reflectivity(log,t,dt,n){
  const sum=new Float64Array(n),time=new Float64Array(n),ai=new Float64Array(n).fill(NaN),rc=new Float64Array(n);
  for(let i=0;i<t.length-1;i++){
   const v=log.vp[i]*log.rho[i]/1000;let a=t[i];const b=t[i+1];
   for(let j=Math.max(0,Math.floor(a/dt));j<n&&j*dt<b;j++){const u=Math.max(a,j*dt),w=Math.min(b,(j+1)*dt);if(w>u){sum[j]+=v*(w-u);time[j]+=w-u}}
  }
  for(let j=0;j<n;j++)if(time[j]>dt*.5)ai[j]=sum[j]/time[j];
  for(let j=1;j<n;j++)if(ai[j]>0&&ai[j-1]>0)rc[j]=(ai[j]-ai[j-1])/(ai[j]+ai[j-1]);
  return {ai,rc,from:Math.max(0,Math.ceil(t[0]/dt)),to:Math.min(n-1,Math.floor(t.at(-1)/dt))};
 }
 // Wavelets have an odd number of samples, with time zero in the middle.
 const ricker=(freq,dt,half)=>Float64Array.from({length:2*half+1},(_,i)=>{const q=(Math.PI*freq*(i-half)*dt/1000)**2;return (1-2*q)*Math.exp(-q)});
 function quadrature(w){let size=64;while(size<4*w.length)size*=2;const re=new Float64Array(size),im=new Float64Array(size);re.set(w,size>>2);spectra.fft(re,im);for(let k=1;k<size/2;k++){re[k]*=2;im[k]*=2}re.fill(0,size/2+1);im.fill(0,size/2+1);spectra.fft(re,im,true);return im.slice(size>>2,(size>>2)+w.length)}
 function rotate(w,degrees){if(!degrees)return Float64Array.from(w);const q=quadrature(w),c=Math.cos(degrees*Math.PI/180),s=Math.sin(degrees*Math.PI/180);return w.map((v,i)=>v*c-q[i]*s)}
 const taperEnds=w=>{const h=(w.length-1)/2,out=w.map((v,i)=>{const q=Math.abs(i-h)/(h+1);return v*(q<.6?1:.5+.5*Math.cos(Math.PI*(q-.6)/.4))}),top=out.reduce((m,v)=>Math.max(m,Math.abs(v)),0);return top?out.map(v=>v/top):out};
 // Zero phase, with the average amplitude spectrum of the traces: the usual white reflectivity assumption.
 function statistical(traces,from,to,half){
  let size=256;while(size<2*(to-from+1))size*=2;const n=to-from+1,power=new Float64Array(size),w=spectra.taper('cosine',n);
  for(const a of traces){const re=new Float64Array(size),im=new Float64Array(size);for(let i=0;i<n;i++)re[i]=a[from+i]*w[i];spectra.fft(re,im);for(let k=0;k<size;k++)power[k]+=re[k]**2+im[k]**2}
  need(power.some(v=>v>0),'The seismic window contains only zeros.');
  const reach=Math.max(1,Math.round(size/(4*half+2))),re=new Float64Array(size),im=new Float64Array(size);
  for(let k=0;k<size;k++){let s=0;for(let j=-reach;j<=reach;j++)s+=power[(k+j+size)%size];re[k]=Math.sqrt(s)}
  spectra.fft(re,im,true);return taperEnds(Float64Array.from({length:2*half+1},(_,i)=>re[(i-half+size)%size]));
 }
 // Least-squares wavelet between reflectivity and seismic (covariance normal equations, Cholesky).
 function deterministic(rc,seismic,from,to,half,white=1){
  const m=2*half+1,A=new Float64Array(m*m),b=new Float64Array(m);need(to-from+1>=2*m,'The window must be at least twice as long as the wavelet.');
  const r=j=>j>=0&&j<rc.length?rc[j]:0;
  for(let p=0;p<m;p++){for(let q=p;q<m;q++){let s=0;for(let j=from;j<=to;j++)s+=r(j-p+half)*r(j-q+half);A[p*m+q]=A[q*m+p]=s}for(let j=from;j<=to;j++)b[p]+=r(j-p+half)*seismic[j]}
  let mean=0;for(let i=0;i<m;i++)mean+=A[i*m+i]/m;need(mean>0,'No reflectivity in the window.');for(let i=0;i<m;i++)A[i*m+i]+=mean*white/100;
  for(let i=0;i<m;i++)for(let j=0;j<=i;j++){let s=A[i*m+j];for(let k=0;k<j;k++)s-=A[i*m+k]*A[j*m+k];if(i===j){need(s>0,'The wavelet could not be solved. Shorten it.');A[i*m+i]=Math.sqrt(s)}else A[i*m+j]=s/A[j*m+j]}
  for(let i=0;i<m;i++){for(let k=0;k<i;k++)b[i]-=A[i*m+k]*b[k];b[i]/=A[i*m+i]}
  for(let i=m-1;i>=0;i--){for(let k=i+1;k<m;k++)b[i]-=A[k*m+i]*b[k];b[i]/=A[i*m+i]}
  return b;
 }
 function convolve(rc,w){const h=(w.length-1)/2,out=new Float64Array(rc.length);for(let j=0;j<rc.length;j++)if(rc[j])for(let i=0;i<w.length;i++){const k=j+i-h;if(k>=0&&k<out.length)out[k]+=rc[j]*w[i]}return out}
 // Positive lag: the synthetic must move down. The seismic stays in the window.
 function correlate(synthetic,seismic,from,to,lag=0){
  let ab=0,aa=0,bb=0,sa=0,sb=0,n=0;for(let j=from;j<=to;j++){const a=synthetic[j-lag]??0,b=seismic[j]??0;ab+=a*b;aa+=a*a;bb+=b*b;sa+=a;sb+=b;n++}
  const q=(aa-sa*sa/n)*(bb-sb*sb/n);return q>1e-300?(ab-sa*sb/n)/Math.sqrt(q):0;
 }
 // Best constant phase and shift together. b is the synthetic made with the 90 degree wavelet part.
 function search(rc,w,seismic,from,to,reach,phases=true){
  const a=convolve(rc,w),b=convolve(rc,quadrature(w));let best={r:-2,lag:0,phase:0};
  for(let lag=-reach;lag<=reach;lag++)for(let p=phases?-175:0;p<=(phases?180:0);p+=5){const c=Math.cos(p*Math.PI/180),s=Math.sin(p*Math.PI/180);let x=0,xx=0,yy=0,sx=0,sy=0,n=0;for(let j=from;j<=to;j++){const k=j-lag,v=(a[k]??0)*c-(b[k]??0)*s,y=seismic[j];x+=v*y;xx+=v*v;yy+=y*y;sx+=v;sy+=y;n++}const q=(xx-sx*sx/n)*(yy-sy*sy/n),r=q>1e-300?(x-sx*sy/n)/Math.sqrt(q):0;if(r>best.r)best={r,lag,phase:p}}
  return best;
 }
 // Share of seismic energy explained after one least-squares scale factor.
 function predictability(synthetic,seismic,from,to){let ab=0,aa=0,bb=0;for(let j=from;j<=to;j++){ab+=synthetic[j]*seismic[j];aa+=synthetic[j]**2;bb+=seismic[j]**2}return aa&&bb?{scale:ab/aa,share:ab*ab/(aa*bb)}:{scale:0,share:0}}
 // Split where the impedance contrast explains the most, keeping interval times.
 function blocks(log,t,count,thickness){
  const {z,vp,rho}=log,n=z.length-1,S=new Float64Array(n+1),Q=new Float64Array(n+1),W=new Float64Array(n+1);
  for(let i=0;i<n;i++){const w=z[i+1]-z[i],v=Math.log(vp[i]*rho[i]);W[i+1]=W[i]+w;S[i+1]=S[i]+w*v;Q[i+1]=Q[i]+w*v*v}
  const cost=(a,b)=>{const w=W[b]-W[a],s=S[b]-S[a];return Q[b]-Q[a]-s*s/w};
  const split=(a,b)=>{const whole=cost(a,b);let best=null;for(let k=a+1;k<b;k++)if(z[k]-z[a]>=thickness&&z[b]-z[k]>=thickness){const g=whole-cost(a,k)-cost(k,b);if(!best||g>best.g)best={g,k}}return {a,b,best}};
  const parts=[split(0,n)];while(parts.length<count){let i=-1;parts.forEach((p,j)=>{if(p.best&&p.best.g>1e-9&&(i<0||p.best.g>parts[i].best.g))i=j});if(i<0)break;const {a,b,best}=parts[i];parts.splice(i,1,split(a,best.k),split(best.k,b))}
  return parts.sort((p,q)=>p.a-q.a).map(({a,b})=>{let d=0,s=0,m=0;for(let i=a;i<b;i++){const h=z[i+1]-z[i];d+=h*rho[i];if(log.vs[i]>0){s+=h/log.vs[i];m+=h}}const h=z[b]-z[a];return {top:z[a],base:z[b],vp:2000*h/(t[b]-t[a]),rho:d/h,vs:m>h*.5?m/s:NaN}});
 }
 return {kinds,las,guess,convert,condition,checkshots,timeDepth,warp,reflectivity,ricker,rotate,quadrature,statistical,deterministic,convolve,correlate,search,predictability,blocks,lerp};
})();

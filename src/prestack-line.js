// Prestack gathers along a line: one gather for each midpoint, its moveout correction, angle stacks and AVO attributes.
// One gather with what its correction needs: for each reflector the zero-offset time, the moveout and the incidence angle of every trace.
// given: traces sorted from shots, in place of modelled ones. A trace that starts with NaN was not recorded.
function lineModel(interfaces,o,wave,seed=0,given=null){
 const {mode,axis,max,count,ns,dt}=o,angle=axis==='angle',g=pre46Gather(interfaces,{mode,axis,max,count,ns:given?2:ns,dt,flat:angle},wave),K=interfaces.length,gain=given&&new Float32Array(K*count).fill(NaN);if(given)g.arr=given;
 const t0=new Float64Array(K),z=new Float32Array(K),near=new Float64Array(K),out=new Float64Array(K*count).fill(NaN),sine=new Float32Array(K*count).fill(NaN),live=new Uint8Array(K*count),A=new Float32Array(K).fill(NaN),B=new Float32Array(K).fill(NaN),points=Array.from({length:K},()=>[]);
 interfaces.forEach((e,k)=>{
  z[k]=e.z;t0[k]=(mode==='PS'&&e.layers.some(pre46Tilted)&&pre46OffsetRay(e.layers,0,mode)||pre46Ray(e.layers,0,mode)).t;
  // Moveout velocity of small offsets, as 1/V².
  if(!angle){const x=.1*Math.max(1,e.z),r=pre46OffsetRay(e.layers,x,mode);near[k]=r?(r.t**2-t0[k]**2)/(x*x):NaN;}
 });
 for(const q of g.events){
  let wide=false;const k=q.interface-1,i=k*count+q.trace,x=q.coordinate;if(q.time===null||q.angle===null||given&&!Number.isFinite(given[q.trace*ns]))continue;
  if(given){
   // Spreading in the plane: the rays of the reflector widen by dX/dp, seen at both ends. In rock, pressure is the mean stress in the plane.
   const {layers}=interfaces[k],v=layers[0].vp,scale=o.fluid||layers[0].fluid?1:1/(1-(layers[0].vs/v)**2),step=Math.max(1,.002*interfaces[k].z),a=pre46OffsetRay(layers,x,mode),b=pre46OffsetRay(layers,x+step,mode);
   if(a&&b&&b.p>a.p)gain[i]=scale*Math.sqrt(Math.max(0,1-(a.p*v)**2)*step/(b.p-a.p))/v;
   // Near the horizontal in a fast layer the spreading grows without limit and no clear reflection is left.
   if(i>k*count&&gain[i]>2.5*gain[k*count])gain[i]=2.5*gain[k*count];if(a&&a.p*Math.max(...layers.map(l=>l.vp))>.866)wide=true;
  }
  sine[i]=Math.abs(Math.sin(q.angle*Math.PI/180));live[i]=q.pp===null||wide?0:1;out[i]=angle||!x?0:(q.time**2-t0[k]**2)/(x*x);
  if(q.pp!==null&&Math.abs(q.angle)<=o.fit)points[k].push({angle:q.angle,pp:q.pp});
 }
 for(let k=0;k<K;k++)if(points[k].length>2&&!o.fluid)try{const f=pre46Fit(points[k]);A[k]=f.intercept;B[k]=f.gradient;}catch{}
 if(o.noise>0){
  // Random noise with the spectrum of the wavelet. Its strength is an amplitude on the scale of reflection coefficients.
  let s=(seed*2654435761+77)>>>0;const R=()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
  const half=Math.ceil(waveHalf(wave)/dt),w=Array.from({length:2*half+1},(_,i)=>waveValue(wave,(i-half)*dt)),level=o.noise/Math.sqrt(w.reduce((a,v)=>a+v*v,0)||1),white=new Float64Array(ns+2*half);
  for(let i=0;i<count;i++){for(let j=0;j<white.length;j++)white[j]=Math.sqrt(-2*Math.log(1-R()))*Math.cos(2*Math.PI*R());for(let j=0;j<ns;j++){let v=0;for(let q=0;q<w.length;q++)v+=w[q]*white[j+q];g.arr[i*ns+j]+=level*v;}}
 }
 return {raw:g.arr,moves:{t0,z,near,out,sine,live,A,B,...(gain?{gain}:{})}};
}
// Eight-point windowed sinc for 128 positions between two samples.
function lineTaps(){const t=new Float32Array(129*8);for(let f=0;f<=128;f++){let sum=0;for(let k=0;k<8;k++){const x=k-3-f/128,v=Math.abs(x)<1e-9?1:Math.abs(x)>=4?0:Math.sin(Math.PI*x)/(Math.PI*x)*Math.cos(Math.PI*x/8)**2;t[f*8+k]=v;sum+=v;}for(let k=0;k<8;k++)t[f*8+k]/=sum;}return t;}
// Corrected gather (NaN where muted), its stacks, and intercept A and gradient B of amplitude = A + B sin²θ at every time.
function lineProcess(raw,m,o,taps){
 const {count,ns,dt,max,mode}=o,angle=o.axis==='angle',K=m.t0.length,[a1,a2,a3]=o.angles.map(a=>Math.sin(a*Math.PI/180)+1e-9),gather=new Float32Array(count*ns).fill(NaN);
 const stacks={full:new Float32Array(ns),near:new Float32Array(ns),mid:new Float32Array(ns),far:new Float32Array(ns)},fold=[new Uint16Array(ns),new Uint16Array(ns),new Uint16Array(ns),new Uint16Array(ns)],sums=[0,1,2,3,4].map(()=>new Float64Array(ns));
 const slow=new Float64Array(K),knots=new Float64Array(K),sines=new Float64Array(K),good=new Uint8Array(K),scale=new Float64Array(K).fill(1);
 for(let i=0;i<count;i++){
  const x=angle?0:max*i/(count-1);let n=0;
  for(let k=0;k<K;k++){const q=k*count+i,u=angle||m.flat?0:o.correct==='velocity'?m.near[k]:m.out[q];if(!Number.isFinite(u)||!Number.isFinite(m.sine[q])||m.gain&&!Number.isFinite(m.gain[q])||n&&m.t0[k]<=knots[n-1])continue;knots[n]=m.t0[k];slow[n]=u;sines[n]=m.sine[q];if(m.gain)scale[n]=m.gain[q];good[n++]=m.live[q];}
  if(!n)continue;
  const reach=[0,n-1].map(k=>Math.sqrt(Math.max(0,knots[k]**2+x*x*slow[k])));let k=0;
  for(let j=0;j<ns;j++){
   const t=j*dt;while(k<n&&knots[k]<t)k++;
   // k is the first reflector at or below this time.
   let u,s,near,power;
   if(!k||k===n){near=k?n-1:0;u=slow[near];power=scale[near];}else{const f=(t-knots[k-1])/(knots[k]-knots[k-1]);u=slow[k-1]+f*(slow[k]-slow[k-1]);s=sines[k-1]+f*(sines[k]-sines[k-1]);near=f<.5?k-1:k;power=scale[k-1]+f*(scale[k]-scale[k-1]);}
   if(!good[near])continue;
   const square=t*t+x*x*u;if(!(square>=0))continue;const at=Math.sqrt(square);
   if(x&&at>t*(1+o.mute))continue;
   if(s===undefined)s=angle?sines[near]:at?Math.min(1,sines[near]*reach[near?1:0]/at):0;
   // Migration stretches the wavelet by 1/cos of the incidence angle, as moveout correction does.
   if(m.flat&&1/Math.sqrt(Math.max(1e-6,1-s*s))>1+o.mute)continue;
   const p=at/dt,b=Math.floor(p);if(p>ns-1)continue;
   let v=0;if(p-b<1e-6)v=raw[i*ns+b];else{const f=Math.round((p-b)*128)*8;for(let q=0;q<8;q++){const l=b-3+q;if(l>=0&&l<ns)v+=taps[f+q]*raw[i*ns+l];}}
   v*=power;gather[i*ns+j]=v;stacks.full[j]+=v;fold[0][j]++;
   if(s<=a3){const part=s<a1?1:s<a2?2:3;stacks[['','near','mid','far'][part]][j]+=v;fold[part][j]++;const h=s*s;sums[0][j]++;sums[1][j]+=h;sums[2][j]+=h*h;sums[3][j]+=v;sums[4][j]+=v*h;}
  }
 }
 ['full','near','mid','far'].forEach((name,q)=>{for(let j=0;j<ns;j++)if(fold[q][j])stacks[name][j]/=fold[q][j];});
 const A=new Float32Array(ns),B=new Float32Array(ns);
 if(mode==='PP')for(let j=0;j<ns;j++){const [n,x,xx,y,xy]=sums.map(a=>a[j]),den=n*xx-x*x;if(n<3||den<1e-7*n*n)continue;B[j]=(n*xy-x*y)/den;A[j]=(y-B[j]*x)/n;}
 return {gather,...stacks,A,B};
}
// Slope of the line through the origin with the least sum of absolute gradient errors, so a few strong anomalies do not turn it.
function lineTrend(points){const a=points.filter(p=>Math.abs(p[0])>1e-6).map(([x,y])=>[y/x,Math.abs(x)]).sort((p,q)=>p[0]-q[0]),half=a.reduce((s,p)=>s+p[1],0)/2;let sum=0;for(const [slope,weight] of a){sum+=weight;if(sum>=half)return slope;}return 0;}
function lineWorkerSource(){return pre46WorkerFunctions()+'\n'+[pre46Fit,lineModel,lineTaps,lineProcess].map(f=>f.toString()).join('\n')+
 '\nconst taps=lineTaps();self.onmessage=({data:{interfaces,o,wave,i,given}})=>{try{const from=performance.now(),{raw,moves}=lineModel(interfaces,o,wave,i,given),p=lineProcess(raw,moves,o,taps);self.postMessage({raw,moves,p,ms:performance.now()-from},[raw.buffer,p.gather.buffer])}catch(e){self.postMessage({error:e.message})}};';}

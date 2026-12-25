// Non-destructive post-stack experiments. Parameters are serialized with each stage.
const advancedFx=(()=>{
 const params={
  velocity:['Reference Vp (m/s)',2500,300,10000],
  sourceMs:['Source delay (ms)',24,0.01,500],sourcePct:['Source strength (%)',50,0,100],
  receiverMs:['Receiver delay (ms)',12,0.01,500],receiverPct:['Receiver strength (%)',50,0,100],
  damping:['Regularization (%)',2,0.01,100],cap:['Gain limit (dB)',12,0,40],
  period:['Round trip (ms)',80,0.01,2000],reflection:['Signed reflection',0.55,-0.95,0.95],
  quality:['Quality factor Q',100,5,2000],high:['Upper frequency (Hz)',60,0.001,5000],
  frame:['Window (samples)',128,16,2048,1],
  tone:['Fundamental (Hz)',50,0.001,5000],harmonics:['Harmonics incl. fundamental',2,1,12,1],
  level:['Fundamental (% RMS)',40,0,500],angle:['Phase (°)',0,-360,360],
  drift:['Peak shift (samples)',2.5,0,100],wavelength:['Period (traces)',24,2,10000],
  snr:['Signal / noise (dB)',12,-30,90],color:['AR coefficient',0.8,-0.99,0.99],seed:['Noise seed',42,1,2147483647,1],
  gate:['Noise gate from start (samples)',64,8,8192,1],subtract:['Noise power multiplier',1,0,10],floor:['Minimum gain (%)',15,0,100],
  natural:['Natural frequency (Hz)',10,0.1,200],zeta:['Damping ratio',0.7,0.05,2],
  bubbleMs:['Bubble period (ms)',120,0.1,1000],bubblePct:['Bubble strength (%)',30,0,60],bubbleHz:['Bubble bandwidth (Hz)',40,1,1000],
  cable:['Depth below sea surface (m)',12,0.1,500],sea:['RMS sea-surface height (m)',0.75,0,10],incidence:['Incidence from vertical (°)',0,0,80],water:['Water velocity (m/s)',1500,1300,1700],
  refHz:['Reference frequency (Hz)',30,0.1,1000],
  xPeriod:['Crossline period (traces)',8,2,10000],yPeriod:['Inline period (lines, 0 = off)',0,0,10000],stripe:['Footprint strength (%)',25,0,90],fade:['Decay time (ms, 0 = none)',800,0,100000],
  mix:['Wet mix (%)',100,0,100]
 };
 const ops={};
 function define(id,title,keys,note,time=false){
  ops[id]={title,keys:[...keys.split(' '),...(time?['velocity']:[]),'mix'],note,time};
 }
 const ghost='sourceMs sourcePct receiverMs receiverPct';
 define('fxGhost','Marine ghost pair',ghost,'Cascade two delayed, polarity-reversed echoes. Use zero strength to bypass either path.',true);
 define('fxDeghost','Stabilized deghosting',ghost+' damping cap','Regularized spectral inverse of the two ghost paths. Deep notches cannot be fully recovered.',true);
 define('fxReverb','Water-layer reverberation','period reflection','Apply a geometric train of delayed echoes with a signed round-trip coefficient.',true);
 define('fxDereverb','Predictive dereverberation','period reflection','Subtract a delayed replica for a known stationary reverberation period. Not adaptive multiple removal.',true);
 define('fxQ','Time-varying Q loss','quality frame','Short-time spectral amplitude loss with elapsed two-way time. No phase dispersion.',true);
 define('fxInverseQ','Gain-limited inverse Q','quality frame high cap','Amplitude-only recovery. Gain tapers to unity at the upper frequency. Noise can also be amplified.',true);
 define('fxHum','Harmonic interference','tone harmonics level angle','Add phase-coherent tones with amplitude proportional to trace RMS and inverse harmonic order.',true);
 define('fxHumReject','Harmonic regression','tone harmonics','Fit and subtract sinusoidal components. Geological signal at the same frequencies may also be removed.',true);
 define('fxDrift','Periodic residual statics','drift wavelength angle','Apply a sinusoidal fractional shift along each inline. Positive shift delays a trace.');
 define('fxAlign','Residual statics correction','drift wavelength angle','Apply the opposite known shift. Edge samples lost to recording limits cannot be recovered.');
 define('fxNoise','Calibrated colored noise','snr color seed','Seeded AR(1) noise scaled to the requested full-trace RMS ratio. Silent traces remain silent.');
 define('fxSubtract','Spectral noise subtraction','gate frame subtract floor','Estimate stationary noise from the leading samples. Choose a noise-only interval to avoid subtracting signal.');
 define('fxGeophone','Geophone response','natural zeta','Second-order sensor response, flat above the natural frequency. Attenuates low frequencies and advances their phase.',true);
 define('fxDegeophone','Geophone response correction','natural zeta damping cap','Regularized inverse of a known sensor response. The gain limit controls amplified low-frequency noise.',true);
 define('fxBubble','Air-gun bubble train','bubbleMs bubblePct bubbleHz','Add three delayed bubble pulses of decreasing strength and bandwidth.',true);
 define('fxDebubble','Bubble train correction','bubbleMs bubblePct bubbleHz damping cap','Regularized inverse of a known bubble train. Does not estimate the source signature.',true);
 define('fxRoughGhost','Rough-sea receiver ghost','cable sea incidence water','Ghost reflection from an irregular sea surface. Coherent reflection weakens as frequency and wave height increase.',true);
 define('fxRoughDeghost','Rough-sea deghosting','cable sea incidence water damping cap','Regularized inverse using the frequency-dependent sea-surface reflection. Requires known depth and sea state.',true);
 define('fxDisperse','Q velocity dispersion','quality refHz frame','Phase-only constant-Q dispersion. Low frequencies arrive later. Combine with time-varying Q loss for amplitude.',true);
 define('fxUndisperse','Inverse Q phase correction','quality refHz frame','Remove constant-Q dispersion without changing gain, so noise is not amplified.',true);
 define('fxFootprint','Acquisition footprint','xPeriod yPeriod stripe fade','Periodic amplitude striping across bins that fades with two-way time.',true);
 define('fxDestripe','Footprint correction','xPeriod yPeriod stripe fade','Divide by the known striping pattern. Does not estimate the pattern from data.',true);
 const has=op=>Object.hasOwn(ops,op);
 const pair={fxGhost:'fxDeghost',fxReverb:'fxDereverb',fxQ:'fxInverseQ',fxHum:'fxHumReject',fxDrift:'fxAlign',fxNoise:'fxSubtract',fxGeophone:'fxDegeophone',fxBubble:'fxDebubble',fxRoughGhost:'fxRoughDeghost',fxDisperse:'fxUndisperse',fxFootprint:'fxDestripe'};
 const dt=c=>c.domain==='Depth'?c.dz:c.dt/1000;
 const seconds=(c,p)=>c.domain==='Depth'?2*c.dz/p.velocity:c.dt/1000;
 const fields=(op,c)=>ops[op].keys.filter(k=>k!=='velocity'||c.domain==='Depth');
 function defaults(op,c){
  const p=Object.fromEntries(ops[op].keys.map(k=>[k,params[k][1]]));
  const ny=.5/seconds(c,p);
  if(p.high)p.high=Math.min(60,ny*.85);
  if(p.tone){p.tone=Math.min(50,ny*.4);p.harmonics=2}
  if(p.gate)p.gate=Math.min(c.ns,64);
  if(op==='fxGhost'||op==='fxDeghost'){
   const duration=(c.ns-1)*seconds(c,p)*1000;
   p.sourceMs=Math.min(24,duration/3);p.receiverMs=Math.min(12,duration/4);
  }
  if(p.period)p.period=Math.min(2000,Math.max(seconds(c,p)*1000,Math.min(80,(c.ns-1)*seconds(c,p)*500)));
  if(p.natural)p.natural=Math.min(10,ny*.2);
  if(p.refHz)p.refHz=Math.min(30,ny*.5);
  if(p.bubbleMs){p.bubbleMs=Math.min(120,(c.ns-1)*seconds(c,p)*250);p.bubbleHz=Math.min(40,ny*.5)}
  if(p.cable)p.cable=Math.min(12,(c.ns-1)*seconds(c,p)*250);
  if(p.drift){p.drift=Math.min(p.drift,c.ns-1);p.angle=90}
  return p;
 }
 function check(op,p,c){
  if(!has(op)||!p||c.nout!==1)throw Error('Use a post-stack survey with one trace per bin.');
  for(const k of fields(op,c)){
   const [name,,lo,hi,integer]=params[k],v=p[k];
   if(!Number.isFinite(v)||v<lo||v>hi||(integer&&!Number.isInteger(v)))throw Error(name+' must be '+(integer?'an integer ':'')+'in '+lo+'–'+hi+'.');
  }
  const t=seconds(c,p),ny=.5/t;
  if(ops[op].time&&!(t>0&&Number.isFinite(t)))throw Error('Check the vertical sampling.');
  if(op==='fxInverseQ'&&p.high>ny)throw Error('Upper frequency exceeds Nyquist ('+ny.toFixed(2)+' Hz).');
  if(op==='fxHum'||op==='fxHumReject'){
   if(p.tone*p.harmonics>=ny)throw Error('Highest harmonic must be below '+ny.toFixed(2)+' Hz. Reduce harmonic count or frequency.');
   if(c.ns*t*p.tone<1)throw Error('The trace must contain at least one fundamental cycle.');
  }
  if((op==='fxReverb'||op==='fxDereverb')&&p.period/1000<t)throw Error('Round trip must be at least one sample.');
  if(op==='fxSubtract'&&p.gate>c.ns)throw Error('Noise gate exceeds trace length.');
  if((op==='fxDrift'||op==='fxAlign')&&p.drift>=c.ns)throw Error('Static shift exceeds trace length.');
  if(p.natural>=ny||p.refHz>=ny)throw Error((p.refHz?'Reference':'Natural')+' frequency must be below Nyquist ('+ny.toFixed(2)+' Hz).');
  const span=(c.ns-1)*t;
  if(p.bubbleMs*3/1000>=span)throw Error('Three bubble periods must fit within the trace.');
  if(p.cable&&roughDelay(p)>=span)throw Error('Ghost delay exceeds trace length.');
  if(p.refHz&&span/(Math.PI*p.quality)*Math.log(8)>labFFTSize(p.frame)*t/4)throw Error('Dispersion is too large for this window. Increase Q or the window.');
  if(p.stripe&&p.yPeriod>0&&p.yPeriod<2)throw Error('Inline period must be 0 or at least 2 lines.');
  if(op==='fxGhost'||op==='fxDeghost'||op==='fxReverb'||op==='fxDereverb'){
   const delay=op==='fxGhost'||op==='fxDeghost'?((p.sourcePct?p.sourceMs:0)+(p.receiverPct?p.receiverMs:0)):p.period;
   if(delay/1000>=(c.ns-1)*t)throw Error('Echo delay exceeds trace length.');
  }
 }
 const roughDelay=p=>2*p.cable*Math.cos(p.incidence*Math.PI/180)/p.water;
 // Frequency responses in physical Hz, e^(-iωt) delay convention.
 const responses={
  // s²/(s²+2ζω₀s+ω₀²) with s=iω and r=f/f₀.
  fxGeophone(p,f){const r=f/p.natural,a=1-r*r,b=2*p.zeta*r,d=a*a+b*b;return [-r*r*a/d,r*r*b/d]},
  fxBubble(p,f){
   let x=1,y=0;
   for(let n=1;n<=3;n++){const g=(p.bubblePct/100)**n*Math.exp(-n*(f/p.bubbleHz)**2),w=2*Math.PI*f*n*p.bubbleMs/1000;x+=g*Math.cos(w);y-=g*Math.sin(w)}
   return [x,y];
  },
  // Rayleigh roughness: coherent reflection −exp(−2(kσcosθ)²).
  fxRoughGhost(p,f){const w=2*Math.PI*f,g=Math.exp(-2*(w/p.water*p.sea*Math.cos(p.incidence*Math.PI/180))**2),d=w*roughDelay(p);return [1-g*Math.cos(d),g*Math.sin(d)]}
 };
 const inverseOf={fxDegeophone:'fxGeophone',fxDebubble:'fxBubble',fxRoughDeghost:'fxRoughGhost'};
 // Hermitian frequency response on a padded record. Cap the inverse magnitude,
 // never divide by a response zero. Delays retain sub-sample precision.
 function echoPlan(op,p,t,n){
  // Causal feedback avoids FFT wraparound for long reverberation trains.
  if(op==='fxReverb'||op==='fxDereverb'){
   const delay=p.period/(1000*t),lag=Math.floor(delay),frac=delay-lag;
   return a=>{
    const b=Float64Array.from(a),past=op==='fxReverb'?b:a;
    const r=op==='fxReverb'?p.reflection:-p.reflection;
    for(let j=lag;j<n;j++)b[j]+=r*((1-frac)*past[j-lag]+frac*(past[j-lag-1]??0));
    return b;
   };
  }
  const N=labFFTSize(2*n),hr=new Float64Array(N/2+1),hi=new Float64Array(hr.length);
  for(let k=0;k<hr.length;k++){
   const w=2*Math.PI*k/(N*t*1000);
   let r=1,i=0;
   const path=(delay,g)=>{
    const a=1-g*Math.cos(w*delay),b=k===N/2?0:g*Math.sin(w*delay);
    [r,i]=[r*a-i*b,r*b+i*a];
   };
   const inverse=inverseOf[op],response=responses[inverse||op];
   if(response){[r,i]=response(p,k/(N*t));if(k===N/2)i=0}
   else{path(p.sourceMs,p.sourcePct/100);path(p.receiverMs,p.receiverPct/100)}
   if(inverse||op==='fxDeghost'&&(p.sourcePct||p.receiverPct)){
     const q=r*r+i*i,f=Math.min(1/(q+p.damping/100),10**(p.cap/20)/Math.max(1e-30,Math.sqrt(q)));
     r*=f;i*=-f;
   }
   hr[k]=r;hi[k]=i;
  }
  return a=>{
   const re=new Float64Array(N),im=new Float64Array(N);re.set(a);labFFT(re,im);
   for(let k=0;k<N;k++){
    const j=Math.min(k,N-k),r=hr[j],v=k>N/2?-hi[j]:hi[j],u=re[k];
    re[k]=u*r-im[k]*v;im[k]=u*v+im[k]*r;
   }
   labFFT(re,im,true);return re.subarray(0,n);
  };
 }
 function windows(a,p,t,op){
  const n=a.length,N=labFFTSize(p.frame),hop=N/2,out=new Float64Array(n),re=new Float64Array(N),im=new Float64Array(N);
  // Sine analysis/synthesis windows sum to unity in squared overlap.
  const win=Float64Array.from({length:N},(_,j)=>Math.sin(Math.PI*(j+.5)/N));
  const noise=op==='fxSubtract'?new Float64Array(N):null;
  if(noise){
   let power=0;
   for(let s=0;s<p.gate;s+=hop){
    re.fill(0);im.fill(0);
    for(let j=0;j<N&&s+j<p.gate;j++){re[j]=a[s+j]*win[j];power+=win[j]**2}
    labFFT(re,im);
    for(let k=0;k<N;k++)noise[k]+=re[k]**2+im[k]**2;
   }
   for(let k=0;k<N;k++)noise[k]*=hop/power;
  }
  const turn=op==='fxDisperse'?1:op==='fxUndisperse'?-1:0;
  for(let s=-hop;s<n;s+=hop){
   im.fill(0);
   for(let j=0;j<N;j++)re[j]=(a[s+j]??0)*win[j];
   labFFT(re,im);
   for(let k=0;k<N;k++){
    let gain;
    if(turn){
     const j=Math.min(k,N-k),f=j/(N*t);
     if(!j||j===N/2)continue;
     // Kolsky-Futterman delay −T ln(f/f₀)/(πQ) at the window center.
     const angle=(k>N/2?-1:1)*turn*2*f*Math.max(0,Math.min(n-1,s+hop))*t/p.quality*Math.log(f/p.refHz),u=Math.cos(angle),v=Math.sin(angle),x=re[k];
     re[k]=x*u-im[k]*v;im[k]=x*v+im[k]*u;continue;
    }
    if(noise){
     const power=re[k]**2+im[k]**2;
     gain=Math.sqrt(Math.max((p.floor/100)**2,1-p.subtract*noise[k]/Math.max(power,1e-40)));
    }else{
     const f=Math.min(k,N-k)/(N*t),loss=Math.PI*f*Math.min(n-1,s+hop)*t/p.quality;
     if(op==='fxQ')gain=Math.exp(-loss);
     else{
      const taper=.5+.5*Math.cos(Math.PI*Math.max(0,Math.min(1,(f/p.high-.8)*5)));
      gain=1+taper*(Math.exp(Math.min(loss,p.cap*Math.LN10/20))-1);
     }
    }
    re[k]*=gain;im[k]*=gain;
   }
   labFFT(re,im,true);
   for(let j=0;j<N;j++)if(s+j>=0&&s+j<n)out[s+j]+=re[j]*win[j];
  }
  return out;
 }
 const rms=a=>Math.sqrt(a.reduce((s,v)=>s+v*v,0)/a.length);
 function harmonic(a,p,t,remove){
  const b=Float64Array.from(a),level=remove?0:rms(a)*p.level/100;
  for(let h=1;h<=p.harmonics;h++){
   const w=2*Math.PI*h*p.tone*t;
   if(!remove){for(let j=0;j<a.length;j++)b[j]+=level/h*Math.sin(j*w+p.angle*Math.PI/180);continue}
   let ss=0,cc=0,sc=0,us=0,uc=0;
   for(let j=0;j<a.length;j++){
    const s=Math.sin(w*j),c=Math.cos(w*j);ss+=s*s;cc+=c*c;sc+=s*c;us+=s*b[j];uc+=c*b[j];
   }
   const det=ss*cc-sc*sc;
   if(det<1e-12*ss*cc)throw Error('Unstable harmonic fit near Nyquist.');
   const x=(us*cc-uc*sc)/det,y=(uc*ss-us*sc)/det;
   for(let j=0;j<a.length;j++)b[j]-=x*Math.sin(w*j)+y*Math.cos(w*j);
  }
  return b;
 }
 function shift(a,delta){
  const offset=Math.floor(-delta),frac=-delta-offset;
  if(!frac)return Float64Array.from(a,(_,j)=>a[j+offset]??0);
  const weights=[];
  for(let k=-7;k<=8;k++){
   const x=Math.PI*(k-frac);
   weights.push(Math.sin(x)/x*Math.sin(x/8)/(x/8));
  }
  const norm=weights.reduce((s,v)=>s+v,0);
  return Float64Array.from(a,(_,j)=>{
   let sum=0;
   for(let k=0;k<16;k++)sum+=weights[k]*(a[j+offset+k-7]??0);
   return sum/norm;
  });
 }
 function noise(a,p,bin){
  let state=(p.seed^Math.imul(bin+1,0x9e3779b1))>>>0,prev=0;
  const uniform=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)+.5)/4294967296;
  const v=Float64Array.from(a,()=>prev=p.color*prev+Math.sqrt(-2*Math.log(uniform()))*Math.cos(2*Math.PI*uniform()));
  const scale=rms(a)*10**(-p.snr/20)/Math.max(1e-30,rms(v));
  return v.map((x,i)=>a[i]+scale*x);
 }
 function footprint(a,p,t,x,y,remove){
  const pattern=Math.cos(2*Math.PI*x/p.xPeriod)*(p.yPeriod?Math.cos(2*Math.PI*y/p.yPeriod):1)*p.stripe/100;
  return Float64Array.from(a,(v,j)=>{const g=1+pattern*(p.fade?Math.exp(-j*t*1000/p.fade):1);return remove?v/g:v*g});
 }
 function plan(op,p,c){
  check(op,p,c);
  const t=seconds(c,p),echo=['fxGhost','fxDeghost','fxReverb','fxDereverb'].includes(op)||responses[op]||inverseOf[op]?echoPlan(op,p,t,c.ns):null;
  return (a,x,y)=>{
   let b;
   if(!p.mix)return Float32Array.from(a);
   if(echo)b=echo(a);
   else if(op==='fxQ'||op==='fxInverseQ'||op==='fxSubtract'||op==='fxDisperse'||op==='fxUndisperse')b=windows(a,p,t,op);
   else if(op==='fxFootprint'||op==='fxDestripe')b=footprint(a,p,t,x,y,op==='fxDestripe');
   else if(op==='fxNoise')b=noise(a,p,y*c.nx+x);
   else if(op==='fxDrift'||op==='fxAlign')b=shift(a,(op==='fxAlign'?-1:1)*p.drift*Math.sin(2*Math.PI*x/p.wavelength+p.angle*Math.PI/180));
   else b=harmonic(a,p,t,op==='fxHumReject');
   const result=Float32Array.from(b,(v,j)=>a[j]+(v-a[j])*p.mix/100);
   if(!result.every(Number.isFinite))throw Error('Nonfinite output. Reduce the effect or correction gain.');
   return result;
  };
 }
 return {ops,pair,params,fields,defaults,has,check,plan,seconds,dt,rms};
})();

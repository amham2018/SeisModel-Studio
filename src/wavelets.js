function sinc(x){return Math.abs(x)<1e-9?1:Math.sin(x)/x}
// Additional source pulses are tabulated once per setting and read with cubic interpolation.
// Every pulse can be rotated by a constant phase or converted to minimum phase.
function waveStandard(c){return !waveSourceActive(c)&&!c.wavePhase&&c.wavePhaseType!=='Minimum phase'&&(c.wave==='Ricker'||c.wave==='Ormsby'||c.wave==='Klauder'||c.wave==='Gaussian derivative');}
function waveSamples(text){
 const [step,...rest]=String(text||'').split('|'),dt=Number(step),values=(rest[0]||'').split(',').map(Number);
 if(rest.length!==1||!(dt>0&&dt<=.02)||values.length<3||values.length>4096||!values.every(Number.isFinite)||!values.some(v=>v))throw Error('Load a wavelet file with 3–4096 samples and an interval up to 20 ms.');
 return {dt,values};
}
// Far-field signature: what the source, its surroundings and the recording system do to the pulse.
function waveSourceActive(c){return c.srcGhost==='On'||c.srcRecGhost==='On'||c.srcBubble==='On'||c.srcArray==='On'||c.srcSensor==='On'||c.srcFilter==='On'||!!c.srcFinal&&c.srcFinal!=='As recorded';}
// Rayleigh–Willis bubble period in seconds. Volume in cubic inches, pressure in psi, depth in metres.
function waveBubblePeriod(c){
 if(c.srcPeriodFrom==='Entered')return c.srcPeriod/1000;
 const energy=c.srcPressure*6894.757*c.srcVolume*1.6387064e-5/.4,outside=101325+1025*9.81*c.srcDepth;return 1.14*Math.sqrt(1025)*Math.cbrt(energy)/outside**(5/6);
}
// Complex response at frequency f, and the time in seconds that it adds to the pulse.
function waveSource(c){
 const pi=Math.PI,on=k=>c[k]==='On',rad=pi/180,v=c.srcVelocity,cos=Math.cos((c.srcAngle||0)*rad),sin=Math.sin((c.srcAngle||0)*rad),az=(c.srcAzimuth||0)*rad,delay=d=>2*d*cos/v;
 const T=on('srcBubble')?waveBubblePeriod(c):0,deep=Math.max(c.srcRecDepth,c.srcRecDeep||0),sincOf=x=>Math.abs(x)<1e-9?1:Math.sin(x)/x;
 // Sum of n equal elements a distance d apart along the ray parameter, about their centre.
 const comb=(n,d,f,s)=>{const x=pi*f*d*s/v,q=Math.sin(x);return Math.abs(q)<1e-9?(n%2?1:Math.cos(x)>0?1:Math.cos(n*x)/Math.cos(x)):Math.sin(n*x)/(n*q);};
 const sea=f=>Math.exp(-2*(2*pi*f/v*(c.srcSea||0)*cos)**2);
 // Causal Butterworth sections. Slopes are 6 dB per octave per order.
 const butter=(f,cut,slope,low)=>{const n=Math.max(1,Math.round(slope/6)),w=low?-cut/f:f/cut;let x=1,y=0;for(let k=0;k<n;k++){const a=pi*(2*k+n+1)/(2*n),p=-Math.cos(a),q=w-Math.sin(a),u=x*p-y*q,z=x*q+y*p;x=u;y=z;}const m=x*x+y*y;return [x/m,-y/m];};
 let reach=0;if(on('srcGhost'))reach+=delay(c.srcDepth);if(on('srcRecGhost')&&c.srcReceiver!=='Dual sensor')reach+=delay(deep);if(T)reach+=T*c.srcBubbleCount+2/c.srcBubbleHigh;if(on('srcSensor'))reach+=1.5/(c.srcNatural*Math.min(1,c.srcDamping/100));
 if(on('srcFilter'))reach+=(c.srcLowCut>0?c.srcLowSlope/12/c.srcLowCut:0)+1/c.srcHighCut;if(on('srcArray'))reach+=((c.srcGuns-1)*c.srcGunStep+(c.srcLines-1)*c.srcLineStep+c.srcGroup)*sin/v/2;
 return {reach,at(f){
  let re=1,im=0;const times=(a,b)=>{const x=re*a-im*b;im=re*b+im*a;re=x;},w=2*pi*f;if(!(f>0)){return on('srcGhost')||on('srcRecGhost')||on('srcSensor')||on('srcFilter')?[0,0]:[1,0];}
  if(on('srcGhost')){const r=c.srcGhostR/100*sea(f),p=w*delay(c.srcDepth);times(1-r*Math.cos(p),r*Math.sin(p));}
  if(on('srcRecGhost')&&c.srcReceiver!=='Dual sensor'){
   // A slanted cable averages the ghost over its depth range.
   const a=delay(c.srcRecDepth),b=delay(deep),r=(c.srcReceiver==='Vertical velocity'?-1:1)*c.srcRecR/100*sea(f)*sincOf(w*(b-a)/2),p=w*(a+b)/2;times(1-r*Math.cos(p),r*Math.sin(p));
  }
  if(T){let x=1,y=0,a=c.srcBubbleAmp/100;for(let k=1;k<=c.srcBubbleCount;k++){const g=a*Math.exp(-((f*k/c.srcBubbleHigh)**2)/2),p=w*k*T;x+=g*Math.cos(p);y-=g*Math.sin(p);a*=c.srcBubbleDecay/100;}times(x,y);}
  if(on('srcArray')){const g=comb(c.srcGuns,c.srcGunStep,f,sin*Math.cos(az))*comb(c.srcLines,c.srcLineStep,f,sin*Math.sin(az))*Math.exp(-((w*c.srcSync/1000)**2)/2)*sincOf(pi*f*c.srcGroup*sin*Math.cos(az)/v);times(g,0);}
  // Moving-coil sensor: ground velocity to voltage.
  if(on('srcSensor')){const r=f/c.srcNatural,a=1-r*r,b=2*c.srcDamping/100*r,m=a*a+b*b;times(-r*r*a/m,r*r*b/m);}
  if(on('srcFilter'))for(const [cut,slope,low] of [[c.srcLowCut,c.srcLowSlope,true],[c.srcHighCut,c.srcHighSlope,false]])if(cut>0){const h=butter(f,cut,slope,low);c.srcFilterPhase==='Zero phase'?times(Math.hypot(...h),0):times(...h);}
  return [re,im];
 }};
}
// Limits of the source settings that are in use: [control, group, lowest, highest].
const waveSourceLimits=[['srcVelocity','',200,6000],['srcAngle','',0,80],['srcAzimuth','',-360,360],['srcSea','',0,10],['srcDepth','srcGhost',.5,200],['srcGhostR','srcGhost',0,100],['srcRecDepth','srcRecGhost',.5,6000],['srcRecDeep','srcRecGhost',0,6000],['srcRecR','srcRecGhost',0,100],
 ['srcDepth','srcBubble',.5,200],['srcVolume','srcBubble',5,10000],['srcPressure','srcBubble',500,6000],['srcPeriod','srcBubble',10,1000],['srcBubbleAmp','srcBubble',0,90],['srcBubbleCount','srcBubble',1,8],['srcBubbleDecay','srcBubble',0,90],['srcBubbleHigh','srcBubble',5,500],
 ['srcGuns','srcArray',1,100],['srcGunStep','srcArray',0,100],['srcLines','srcArray',1,20],['srcLineStep','srcArray',0,200],['srcSync','srcArray',0,20],['srcGroup','srcArray',0,500],['srcNatural','srcSensor',.5,40],['srcDamping','srcSensor',10,200],
 ['srcLowCut','srcFilter',0,100],['srcLowSlope','srcFilter',6,96],['srcHighCut','srcFilter',5,2000],['srcHighSlope','srcFilter',6,96]];
function waveSourceValidate(c){
 if(!waveSourceActive(c))return;
 for(const [k,group,lo,hi] of waveSourceLimits)if((!group||c[group]==='On')&&!(c[k]>=lo&&c[k]<=hi))throw Error('Wavelet setup: '+k.slice(3)+' must be '+lo+'–'+hi+'.');
 for(const k of ['srcGuns','srcLines','srcBubbleCount'])if(!Number.isInteger(c[k]))throw Error('Wavelet setup: '+k.slice(3)+' must be a whole number.');
 if(c.srcFilter==='On'&&!(c.srcHighCut>c.srcLowCut))throw Error('Wavelet setup: the high cut must be above the low cut.');
 if(waveSource(c).reach>4)throw Error('Wavelet setup: the signature would last more than 4 s. Reduce the depth or the number of bubbles.');
}
// Returns the highest useful frequency, the half-length in seconds and either a pulse or an amplitude spectrum.
function waveSpec(c){
 const f=c.freq,pi=Math.PI;
 switch(c.wave){
 case 'Ricker':case 'Gaussian derivative':return {top:4*f,half:3/f,pulse:t=>waveClosed(c,t)};
 case 'Ormsby':return {top:c.f4,half:3/c.f1,pulse:t=>waveClosed(c,t)};
 case 'Klauder':return {top:c.sweepHigh,half:c.sweepDuration,pulse:t=>waveClosed(c,t)};
 case 'Morlet':{const n=c.waveCycles,s=n/(2*pi*f),m=Math.exp(-n*n/2);return {top:f*(1+4/n),half:4.5*s,pulse:t=>Math.exp(-t*t/(2*s*s))*(Math.cos(2*pi*f*t)-m)};}
 case 'Generalized Ricker':{const b=c.waveOrder;return {top:f*(1+5/Math.sqrt(b)),half:(2+2*Math.sqrt(b))/f,spectrum:g=>g>0?Math.exp(b*Math.log(g/f)+b/2*(1-(g/f)**2)):0};}
 case 'Butterworth':{const a=c.bandLowSlope/3,b=c.bandHighSlope/3;return {top:c.bandHigh*1000**(2/b),half:(1+a/3)/c.bandLow+1/c.bandHigh,spectrum:g=>g>0?1/Math.sqrt((1+(c.bandLow/g)**a)*(1+(g/c.bandHigh)**b)):0};}
 case 'Berlage':{const n=c.waveRise,a=c.waveDecay*f;return {top:6*f,half:(12+3*n)/a,pulse:t=>t<=0?0:(f*t)**n*Math.exp(-a*t)*Math.sin(2*pi*f*t)};}
 case 'Küpper':{const n=c.waveLobes,T=(n+1)/(2*f),m=(n+2)/n,d=n*pi/T;return {top:6*f,half:1.02*T,pulse:t=>t<=0||t>=T?0:Math.sin(d*t)-Math.sin(m*d*t)/m};}
 case 'Air gun':{const T=c.gunPeriod/1000,s=c.gunBubble/100,r=(t,g)=>{const q=(pi*g*t)**2;return (1-2*q)*Math.exp(-q);};return {top:4*f,half:3*T+3/f,pulse:t=>{let v=r(t,f);for(let k=1;k<4;k++)v+=s**k*r(t-k*T,f/(1+.6*k));return v;}};}
 case 'Custom':{const {dt,values}=waveSamples(c.waveSamples),peak=values.reduce((k,v,i)=>Math.abs(v)>Math.abs(values[k])?i:k,0);
  return {top:.5/dt,half:Math.max(peak+1,values.length-peak)*dt,pulse:t=>{const x=t/dt+peak,i=Math.floor(x),u=x-i,at=k=>values[k]||0;const p=at(i-1),q=at(i),s=at(i+1),w=at(i+2);return i<-1||i>values.length?0:q+.5*u*(s-p+u*(2*p-5*q+4*s-w+u*(3*(q-s)+w-p)));}};}
 }
 throw Error('Unknown wavelet '+c.wave);
}
function waveTable(c){
 const byConfig=waveTable.configs??=new WeakMap(),known=byConfig.get(c);if(known)return known;
 const key=JSON.stringify([c.wave,c.freq,c.f1,c.f2,c.f3,c.f4,c.sweepLow,c.sweepHigh,c.sweepDuration,c.wavePhaseType,c.wavePhase,c.waveCycles,c.waveOrder,c.bandLow,c.bandHigh,c.bandLowSlope,c.bandHighSlope,c.waveRise,c.waveDecay,c.waveLobes,c.gunPeriod,c.gunBubble,c.waveSamples,...(waveSourceActive(c)?Object.keys(c).filter(k=>k.startsWith('src')).sort().map(k=>k+'='+c[k]):[])]);
 const saved=waveTable.saved??=new Map();let table=saved.get(key);
 if(!table){
  const {top,half:own,pulse,spectrum}=waveSpec(c),source=waveSourceActive(c)?waveSource(c):null,half=own+(source?source.reach:0),dt=1/(20*top);
  let n=256;while(n*dt<6*half)n*=2;
  if(!(top>0&&half>0)||n>1048576)throw Error('Wavelet is too long for its bandwidth. Raise the lowest frequency or shorten it.');
  const re=new Float64Array(n),im=new Float64Array(n),largest=a=>a.reduce((m,v)=>Math.max(m,Math.abs(v)),0);
  if(spectrum)for(let k=0;k<=n/2;k++)re[k]=re[(n-k)%n]=spectrum(k/(n*dt));
  else{for(let j=-n/2;j<n/2;j++)if(Math.abs(j*dt)<=own)re[(j+n)%n]=pulse(j*dt);const m=largest(re);for(let j=0;j<n;j++)re[j]/=m;qFFT(re,im);}
  if(c.wavePhaseType==='Minimum phase'){
   // Folded cepstrum. The spectrum is held above −80 dB, where its logarithm is defined.
   const amplitude=re.map((v,k)=>Math.hypot(v,im[k])),floor=1e-4*largest(amplitude);
   for(let k=0;k<n;k++){re[k]=Math.log(Math.max(floor,amplitude[k]));im[k]=0;}
   qFFT(re,im,true);im.fill(0);for(let j=1;j<n/2;j++){re[j]*=2;re[n-j]=0;}
   qFFT(re,im);for(let k=0;k<n;k++){const a=Math.exp(re[k]),b=im[k];re[k]=a*Math.cos(b);im[k]=a*Math.sin(b);}
  }
  const largestPulse=()=>{const a=re.slice(),b=im.slice();qFFT(a,b,true);let at=0;for(let j=0;j<n;j++)if(Math.abs(a[j])>Math.abs(a[at]))at=j;return [Math.abs(a[at]),(at+n/2)%n-n/2];};
  if(source){
   const m=largestPulse()[0];im[0]=im[n/2]=0;
   for(let k=0;k<=n/2;k++){const [a,b]=source.at(k/(n*dt)),x=(re[k]*a-im[k]*b)/m,y=(re[k]*b+im[k]*a)/m;re[k]=x;im[k]=y;if(k&&k<n/2){re[n-k]=x;im[n-k]=-y;}}
   im[0]=im[n/2]=0;
   if(c.srcFinal==='Zero phase')for(let k=0;k<n;k++){re[k]=Math.hypot(re[k],im[k]);im[k]=0;}
   const [size,shift]=largestPulse();
   if(c.srcFinal==='Peak at zero time')for(let k=0;k<n;k++){const p=2*Math.PI*(k<=n/2?k:k-n)*shift/n,x=re[k]*Math.cos(p)-im[k]*Math.sin(p);im[k]=re[k]*Math.sin(p)+im[k]*Math.cos(p);re[k]=x;}
   if(!(size>1e-6))throw Error('Wavelet setup: these settings remove the whole pulse.');
   if(c.srcScale!=='Relative to pulse')for(let k=0;k<n;k++){re[k]/=size;im[k]/=size;}
  }
  let strongest=0,peak=0,high=0;for(let k=0;k<=n/2;k++){const a=Math.hypot(re[k],im[k]);if(a>strongest){strongest=a;peak=k;}}
  for(let k=0;k<=n/2;k++)if(Math.hypot(re[k],im[k])>=.1*strongest)high=k;
  // Normalize the pulse itself, then rotate, so rotation keeps the energy.
  if(!source&&(spectrum||c.wavePhaseType==='Minimum phase')){const a=re.slice(),b=im.slice();qFFT(a,b,true);const m=largest(a);for(let k=0;k<n;k++){re[k]/=m;im[k]/=m;}}
  if(c.wavePhase){
   const co=Math.cos(c.wavePhase*Math.PI/180),si=Math.sin(c.wavePhase*Math.PI/180);
   re[0]*=co;re[n/2]*=co;im[0]=im[n/2]=0;
   for(let k=1;k<n/2;k++){const x=re[k]*co-im[k]*si,y=re[k]*si+im[k]*co;re[k]=re[n-k]=x;im[k]=y;im[n-k]=-y;}
  }
  qFFT(re,im,true);
  const values=Float64Array.from({length:n},(_,j)=>re[(j+n/2)%n]),limit=1e-3*largest(values),reach=Math.min(n/2-3,Math.ceil(3*half/dt));
  let extent=reach;while(extent>8&&Math.abs(values[n/2+extent])<limit&&Math.abs(values[n/2-extent])<limit)extent--;
  extent=Math.min(reach,Math.ceil(extent*1.05)+2);
  const edge=Math.max(1,Math.round(extent*.08));
  for(let j=0;j<n;j++){const d=extent-Math.abs(j-n/2);if(d<=0)values[j]=0;else if(d<edge)values[j]*=.5-.5*Math.cos(Math.PI*d/edge);}
  table={values:values.slice(n/2-extent-2,n/2+extent+3),center:extent+2,dt,half:extent*dt,top,high:high/(n*dt),peak:peak/(n*dt)};
  if(saved.size>=16)saved.delete(saved.keys().next().value);saved.set(key,table);
 }
 byConfig.set(c,table);return table;
}
function waveClosed(c,t){let p=Math.PI*c.freq*t,q=p*p;if(c.wave==='Ormsby'){let [a,b,d,e]=[c.f1,c.f2,c.f3,c.f4];let term=f=>f*f*sinc(Math.PI*f*t)**2;return ((term(e)-term(d))/(e-d)-(term(b)-term(a))/(b-a))/(e+d-b-a)}if(c.wave==='Klauder'){let T=c.sweepDuration,u=Math.abs(t),B=c.sweepHigh-c.sweepLow;if(u>=T)return 0;return (1-u/T)*sinc(Math.PI*B*t*(1-u/T))*Math.cos(Math.PI*(c.sweepLow+c.sweepHigh)*t)}return c.wave==='Ricker'?(1-2*q)*Math.exp(-q):-2.3316*p*Math.exp(-q)}
function waveValue(c,t){
 if(waveStandard(c))return waveClosed(c,t);
 const w=waveTable(c),x=t/w.dt+w.center,j=Math.floor(x),v=x-j,a=w.values;if(j<1||j+2>=a.length)return 0;
 const p=a[j-1],q=a[j],r=a[j+1],s=a[j+2];return q+.5*v*(r-p+v*(2*p-5*q+4*r-s+v*(3*(q-r)+s-p)));
}
// Frequency used for sampling checks, and the reference frequency of event effects.
function waveHigh(c){return c.wave==='Ormsby'?c.f4:c.wave==='Klauder'?c.sweepHigh:c.wave==='Ricker'||c.wave==='Gaussian derivative'?c.freq:waveTable(c).high;}
function effectFreq(c){return c.wave==='Ormsby'?(c.f2+c.f3)/2:c.wave==='Klauder'?(c.sweepLow+c.sweepHigh)/2:c.wave==='Butterworth'?(c.bandLow+c.bandHigh)/2:c.wave==='Custom'?waveTable(c).peak:c.freq;}
function waveHalf(c){return !waveStandard(c)?waveTable(c).half:c.wave==='Ormsby'?3/c.f1:c.wave==='Klauder'?c.sweepDuration:3/c.freq}
// Constant-Q propagation (Kolsky-Futterman). tstar = travel time / Q in seconds.
// Amplitude exp(-pi f tstar) with logarithmic velocity dispersion about f0:
// frequencies above f0 arrive early and those below arrive late.
// Filtered wavelets are tabulated on a tstar grid and interpolated.
function qFFT(re,im,inverse){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]];}}for(let m=2;m<=n;m*=2){const h=m/2,w=(inverse?2:-2)*Math.PI/m;for(let k=0;k<h;k++){const a=Math.cos(w*k),b=Math.sin(w*k);for(let i=k;i<n;i+=m){const j=i+h,x=re[j]*a-im[j]*b,y=re[j]*b+im[j]*a;re[j]=re[i]-x;im[j]=im[i]-y;re[i]+=x;im[i]+=y;}}}if(inverse)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n;}}
function qBank(c){
 const table=waveStandard(c)?null:waveTable(c),key=table||[c.wave,c.freq,c.f1,c.f2,c.f3,c.f4,c.sweepLow,c.sweepHigh,c.sweepDuration].join();
 if(qBank.last?.key===key)return qBank.last;
 const high=table?table.top:c.wave==='Ormsby'?c.f4:c.wave==='Klauder'?c.sweepHigh:3*c.freq;
 return qBank.last={key,c:{...c},high,reference:high/3,dt:1/(20*high),step:.01/high,half:waveHalf(c),rows:new Map(),size:0};
}
function qRow(bank,i){
 let row=bank.rows.get(i);if(row)return row;
 const s=i*bank.step,{dt,c}=bank,reach=bank.half+4*s;
 let n=64;while(n*dt<2.2*reach)n*=2;
 const re=new Float64Array(n),im=new Float64Array(n);
 for(let j=-n/2;j<n/2;j++)if(Math.abs(j*dt)<=bank.half)re[(j+n)%n]=waveValue(c,j*dt);
 qFFT(re,im);im[0]=im[n/2]=re[n/2]=0;
 for(let k=1;k<n/2;k++){
  const f=k/(n*dt),g=Math.exp(-Math.PI*f*s),phase=2*f*s*Math.log(f/bank.reference),a=g*Math.cos(phase),b=g*Math.sin(phase),x=re[k]*a-im[k]*b,y=re[k]*b+im[k]*a;
  re[k]=re[n-k]=x;im[k]=y;im[n-k]=-y;
 }
 qFFT(re,im,true);
 row=Float32Array.from({length:n},(_,j)=>re[(j+n/2)%n]);
 if(bank.size+n>16777216){bank.rows.clear();bank.size=0;}
 bank.rows.set(i,row);bank.size+=n;return row;
}
function qSampler(bank,s,band,f0){
 const tstar=s*band,g=tstar/bank.step,i=Math.floor(g),u=g-i,shift=tstar/Math.PI*Math.log(band*bank.reference/f0),A=qRow(bank,i),B=qRow(bank,i+1);
 const read=(a,t)=>{const x=t/bank.dt+a.length/2,j=Math.floor(x),v=x-j;if(j<1||j+2>=a.length)return 0;const p=a[j-1],q=a[j],r=a[j+1],w=a[j+2];return q+.5*v*(r-p+v*(2*p-5*q+4*r-w+v*(3*(q-r)+w-p)));};
 return {half:bank.half+4*tstar+Math.abs(shift),value:t=>(1-u)*read(A,t+shift)+u*read(B,t+shift)};
}
function waveValidate(c){waveSourceValidate(c);if(c.wave==='Ormsby'&&!(c.f1>0&&c.f1<c.f2&&c.f2<c.f3&&c.f3<c.f4))throw Error('Ormsby requires 0 < f1 < f2 < f3 < f4');if(c.wave==='Klauder'&&!(c.sweepLow>0&&c.sweepHigh>c.sweepLow&&c.sweepDuration>=.05&&c.sweepDuration<=10))throw Error('Invalid Klauder sweep parameters');
 for(const [key,low,top] of [['wavePhase',-360,360],...({Morlet:[['waveCycles',2,20]],'Generalized Ricker':[['waveOrder',.5,12]],Butterworth:[['bandLowSlope',6,96],['bandHighSlope',12,96]],Berlage:[['waveRise',.5,8],['waveDecay',1,20]],'Küpper':[['waveLobes',1,8]],'Air gun':[['gunPeriod',10,500],['gunBubble',0,90]]}[c.wave]||[])])if(c[key]!==undefined||key!=='wavePhase')if(!(c[key]>=low&&c[key]<=top))throw Error(c.wave+' setting '+key+' must be '+low+'–'+top+'.');
 if(c.wave==='Butterworth'&&!(c.bandLow>=.5&&c.bandHigh>=1.5*c.bandLow))throw Error('Set a Butterworth low cut of at least 0.5 Hz and a high cut at least 1.5 times higher.');
 if(c.wave==='Küpper'&&!Number.isInteger(c.waveLobes))throw Error('Küpper lobes must be a whole number.');
 if(c.wave!=='Butterworth'&&c.wave!=='Custom'&&c.wave!=='Ormsby'&&c.wave!=='Klauder'&&!(c.freq>0))throw Error('Wavelet frequency must be positive.');
 let high=waveHigh(c);if(!Number.isFinite(high)||high<=0)throw Error('Wavelet frequency must be positive.');let minVp=Math.min(2000,...c.layers.map(a=>a[1]));if(c.water>0||c.regional)minVp=Math.min(minVp,1500);
 if(c.geoHistory&&c.domain==='Depth'&&typeof geologyHistory!=='undefined'&&geologyHistory.on(c))minVp=Math.min(minVp,geologyHistory.slowest(c));
 for(const b of c.customBodies||[])if(b.vp>0)minVp=Math.min(minVp,b.vp);
 if(c.domain==='Depth'&&c.importGrid?.values)for(const vp of c.importGrid.values)if(vp>0&&vp<minVp)minVp=vp;
 let nyq=c.domain==='Depth'?minVp/(4*c.dz):500/c.dt;if(c.wave==='Ricker'&&high<nyq&&nyq/high<1.5)throw Error('Ricker bandwidth approaches Nyquist. Reduce frequency or use a '+(c.domain==='Depth'?'depth':'time')+' interval strictly below '+(c.domain==='Depth'?minVp/(6*high):333/high).toFixed(2)+(c.domain==='Depth'?' m.':' ms.'));
 if(!(high<nyq)){let limit=c.domain==='Depth'?minVp/(4*high):500/high;throw Error(`${c.wave}: frequency ${+high.toFixed(2)} Hz must be below Nyquist ${nyq.toFixed(2)} Hz. Set ${c.domain==='Depth'?'depth interval':'time interval'} strictly below ${limit.toFixed(3)} ${c.domain==='Depth'?'m':'ms'}, or reduce frequency.`);} }

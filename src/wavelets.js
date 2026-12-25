function sinc(x){return Math.abs(x)<1e-9?1:Math.sin(x)/x}
// Additional source pulses are tabulated once per setting and read with cubic interpolation.
// Every pulse can be rotated by a constant phase or converted to minimum phase.
function waveStandard(c){return !c.wavePhase&&c.wavePhaseType!=='Minimum phase'&&(c.wave==='Ricker'||c.wave==='Ormsby'||c.wave==='Klauder'||c.wave==='Gaussian derivative');}
function waveSamples(text){
 const [step,...rest]=String(text||'').split('|'),dt=Number(step),values=(rest[0]||'').split(',').map(Number);
 if(rest.length!==1||!(dt>0&&dt<=.02)||values.length<3||values.length>4096||!values.every(Number.isFinite)||!values.some(v=>v))throw Error('Load a wavelet file with 3–4096 samples and an interval up to 20 ms.');
 return {dt,values};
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
 const key=JSON.stringify([c.wave,c.freq,c.f1,c.f2,c.f3,c.f4,c.sweepLow,c.sweepHigh,c.sweepDuration,c.wavePhaseType,c.wavePhase,c.waveCycles,c.waveOrder,c.bandLow,c.bandHigh,c.bandLowSlope,c.bandHighSlope,c.waveRise,c.waveDecay,c.waveLobes,c.gunPeriod,c.gunBubble,c.waveSamples]);
 const saved=waveTable.saved??=new Map();let table=saved.get(key);
 if(!table){
  const {top,half,pulse,spectrum}=waveSpec(c),dt=1/(20*top);
  let n=256;while(n*dt<6*half)n*=2;
  if(!(top>0&&half>0)||n>1048576)throw Error('Wavelet is too long for its bandwidth. Raise the lowest frequency or shorten it.');
  const re=new Float64Array(n),im=new Float64Array(n),largest=a=>a.reduce((m,v)=>Math.max(m,Math.abs(v)),0);
  if(spectrum)for(let k=0;k<=n/2;k++)re[k]=re[(n-k)%n]=spectrum(k/(n*dt));
  else{for(let j=-n/2;j<n/2;j++)if(Math.abs(j*dt)<=half)re[(j+n)%n]=pulse(j*dt);const m=largest(re);for(let j=0;j<n;j++)re[j]/=m;qFFT(re,im);}
  if(c.wavePhaseType==='Minimum phase'){
   // Folded cepstrum. The spectrum is held above −80 dB, where its logarithm is defined.
   const amplitude=re.map((v,k)=>Math.hypot(v,im[k])),floor=1e-4*largest(amplitude);
   for(let k=0;k<n;k++){re[k]=Math.log(Math.max(floor,amplitude[k]));im[k]=0;}
   qFFT(re,im,true);im.fill(0);for(let j=1;j<n/2;j++){re[j]*=2;re[n-j]=0;}
   qFFT(re,im);for(let k=0;k<n;k++){const a=Math.exp(re[k]),b=im[k];re[k]=a*Math.cos(b);im[k]=a*Math.sin(b);}
  }
  let strongest=0,peak=0,high=0;for(let k=0;k<=n/2;k++){const a=Math.hypot(re[k],im[k]);if(a>strongest){strongest=a;peak=k;}}
  for(let k=0;k<=n/2;k++)if(Math.hypot(re[k],im[k])>=.1*strongest)high=k;
  // Normalize the pulse itself, then rotate, so rotation keeps the energy.
  if(spectrum||c.wavePhaseType==='Minimum phase'){const a=re.slice(),b=im.slice();qFFT(a,b,true);const m=largest(a);for(let k=0;k<n;k++){re[k]/=m;im[k]/=m;}}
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
function waveValidate(c){if(c.wave==='Ormsby'&&!(c.f1>0&&c.f1<c.f2&&c.f2<c.f3&&c.f3<c.f4))throw Error('Ormsby requires 0 < f1 < f2 < f3 < f4');if(c.wave==='Klauder'&&!(c.sweepLow>0&&c.sweepHigh>c.sweepLow&&c.sweepDuration>=.05&&c.sweepDuration<=10))throw Error('Invalid Klauder sweep parameters');
 for(const [key,low,top] of [['wavePhase',-360,360],...({Morlet:[['waveCycles',2,20]],'Generalized Ricker':[['waveOrder',.5,12]],Butterworth:[['bandLowSlope',6,96],['bandHighSlope',12,96]],Berlage:[['waveRise',.5,8],['waveDecay',1,20]],'Küpper':[['waveLobes',1,8]],'Air gun':[['gunPeriod',10,500],['gunBubble',0,90]]}[c.wave]||[])])if(c[key]!==undefined||key!=='wavePhase')if(!(c[key]>=low&&c[key]<=top))throw Error(c.wave+' setting '+key+' must be '+low+'–'+top+'.');
 if(c.wave==='Butterworth'&&!(c.bandLow>=.5&&c.bandHigh>=1.5*c.bandLow))throw Error('Set a Butterworth low cut of at least 0.5 Hz and a high cut at least 1.5 times higher.');
 if(c.wave==='Küpper'&&!Number.isInteger(c.waveLobes))throw Error('Küpper lobes must be a whole number.');
 if(c.wave!=='Butterworth'&&c.wave!=='Custom'&&c.wave!=='Ormsby'&&c.wave!=='Klauder'&&!(c.freq>0))throw Error('Wavelet frequency must be positive.');
 let high=waveHigh(c);if(!Number.isFinite(high)||high<=0)throw Error('Wavelet frequency must be positive.');let minVp=Math.min(2000,...c.layers.map(a=>a[1]));if(c.water>0||c.regional)minVp=Math.min(minVp,1500);
 for(const b of c.customBodies||[])if(b.vp>0)minVp=Math.min(minVp,b.vp);
 if(c.domain==='Depth'&&c.importGrid?.values)for(const vp of c.importGrid.values)if(vp>0&&vp<minVp)minVp=vp;
 let nyq=c.domain==='Depth'?minVp/(4*c.dz):500/c.dt;if(c.wave==='Ricker'&&high<nyq&&nyq/high<1.5)throw Error('Ricker bandwidth approaches Nyquist. Reduce frequency or sample interval to reserve at least 1.5 times peak frequency.');
 if(!(high<nyq)){let limit=c.domain==='Depth'?minVp/(4*high):500/high;throw Error(`${c.wave}: frequency ${+high.toFixed(2)} Hz must be below Nyquist ${nyq.toFixed(2)} Hz. Set ${c.domain==='Depth'?'depth interval':'time interval'} strictly below ${limit.toFixed(3)} ${c.domain==='Depth'?'m':'ms'}, or reduce frequency.`);} }

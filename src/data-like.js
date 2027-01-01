/* Like my data: measures the character of a seismic section and finds the settings that give a model the same. Traces come in runs of neighbours, times in seconds. */
const dataLike=((fft)=>{
'use strict';
const PI=Math.PI,{max,min,abs,round,sqrt,log,exp,hypot}=Math,mean=a=>a.reduce((s,v)=>s+v,0)/(a.length||1),median=a=>{const b=[...a].sort((x,y)=>x-y);return b.length?b.length&1?b[b.length>>1]:(b[b.length/2-1]+b[b.length/2])/2:0},spread=a=>{const m=median(a);return 1.4826*median(a.map(v=>abs(v-m)))};
const smooth=(a,k)=>a.map((_,i)=>{let s=0,w=0;for(let j=max(0,i-k);j<=min(a.length-1,i+k);j++){const u=1-abs(i-j)/(k+1);s+=u*a[j];w+=u}return s/w});
/* What two neighbours share, after the best small shift, is signal. The rest is noise. runs: [[trace, trace, …], …], dt: interval, from and to: window of the measurement. */
function measure(runs,dt,from,to){
 let L=32;while(L*dt<.4)L*=2;const H=L/2+1,a=max(0,round(from/dt)),b=min(runs[0][0].length,round(to/dt)+1),step=L>>1,places=[];if(b-a<L)throw Error('The window is too short. Use '+Math.ceil(L*dt*1000)+' ms or more.');for(let s=a;s+L<=b;s+=step)places.push(s);
 const win=Float64Array.from({length:L},(_,i)=>.5-.5*Math.cos(2*PI*(i+.5)/L)),zero=()=>new Float64Array(H),part=[0,1].map(()=>({S:zero(),P:zero(),t:0,w:0})),reach=max(1,round(.02/dt)),lags=[],gains=[];
 for(const run of runs){
  const made=run.map(t=>places.map(s=>{const re=new Float64Array(L),im=new Float64Array(L);let m=0;for(let i=0;i<L;i++)m+=t[s+i];m/=L;let e=0;for(let i=0;i<L;i++){re[i]=(t[s+i]-m)*win[i];e+=re[i]**2}fft(re,im);return {re,im,e}})),delay=[];
  for(let i=0;i+1<run.length;i++){const own=[];places.forEach((s,p)=>{const A=made[i][p],B=made[i+1][p];if(!(A.e>0&&B.e>0))return;
    // Cross-spectrum, and the shift from its correlation
    const cr=new Float64Array(L),ci=new Float64Array(L),x=new Float64Array(L),y=new Float64Array(L);for(let k=0;k<L;k++){cr[k]=x[k]=A.re[k]*B.re[k]+A.im[k]*B.im[k];ci[k]=y[k]=A.im[k]*B.re[k]-A.re[k]*B.im[k]}fft(y,x);
    const at=q=>x[(q+L)%L];let best=0;for(let q=-reach;q<=reach;q++)if(at(q)>at(best))best=q;const l=at(best-1),m=at(best),r=at(best+1),den=l-2*m+r,sure=m/L/sqrt(A.e*B.e),lag=sure>.35?best+(den<0?.5*(l-r)/den:0):0;if(sure>.5&&abs(best)<reach)own.push(lag*dt);
    const q=part[p<places.length/2?0:1],w=1/sqrt(A.e*B.e);q.t+=(s+L/2)*dt;q.w++;for(let k=0;k<H;k++){const g=2*PI*k*lag/L;q.S[k]+=w*(cr[k]*Math.cos(g)-ci[k]*Math.sin(g));q.P[k]+=.5*((A.re[k]**2+A.im[k]**2)/A.e+(B.re[k]**2+B.im[k]**2)/B.e)}});delay.push(own.length>1?median(own):null)}
  // Gain of each trace against its neighbours, and shifts that neighbours do not share
  const level=made.map(t=>sqrt(t.reduce((s,q)=>s+q.e,0)));for(let i=1;i+1<run.length;i++)if(level[i-1]>0&&level[i]>0&&level[i+1]>0)gains.push(log(level[i])-.5*(log(level[i-1])+log(level[i+1])));
  for(let i=1;i<delay.length;i++)if(delay[i]!==null&&delay[i-1]!==null)lags.push(delay[i]-delay[i-1]);
 }
 const df=1/(L*dt),S=zero(),N=zero(),[p,q]=part;if(!(p.w+q.w))throw Error('The traces in this window contain only zeros.');for(let k=0;k<H;k++){S[k]=max(0,p.S[k]+q.S[k]);N[k]=max(0,p.P[k]+q.P[k]-S[k])}
 const s=smooth(S,1),top=s.reduce((b,v,k)=>k&&v>s[b]?k:b,1);let lo=top,hi=top;while(lo>1&&s[lo-1]>.1*s[top])lo--;while(hi<H-2&&s[hi+1]>.1*s[top])hi++;
 // Attenuation: the slope of the ratio of the late and early spectra inside the band
 const t0=p.t/(p.w||1),t1=q.t/(q.w||1),E0=smooth(p.S,1),E1=smooth(q.S,1);let sw=0,sx=0,sy=0,xx=0,xy=0;for(let k=max(1,lo);k<=hi;k++)if(E0[k]>0&&E1[k]>0){const w=s[k],f=k*df,v=log(E1[k]/E0[k]);sw+=w;sx+=w*f;sy+=w*v;xx+=w*f*f;xy+=w*f*v}const slope=sw&&xx*sw>sx*sx?(xy*sw-sx*sy)/(xx*sw-sx*sx):0,loss=p.w&&q.w&&t1>t0?-slope/(2*PI*(t1-t0)):0;
 const sum=a=>a.reduce((u,v)=>u+v,0);return {df,S:Float64Array.from(s),N:Float64Array.from(smooth(N,1)),peak:top*df,low:lo*df,high:hi*df,loss,noise:sum(N)/(sum(S)||1e-30),gain:spread(gains)/sqrt(1.5),shift:spread(lags)/sqrt(6)};
}
// A zero-phase pulse with amplitudes W every df hertz.
function pulse(W,df,dt=.002){const half=round(.16/dt),v=[];for(let i=-half;i<=half;i++){let s=0;for(let k=1;k<W.length;k++)s+=W[k]*Math.cos(2*PI*k*df*i*dt);v.push(s*(.5+.5*Math.cos(PI*i/(half+1))))}const m=max(...v.map(abs));return dt+'|'+v.map(q=>Number((q/m).toFixed(5))).join(',')}
// Edges and slope in dB per octave of a noise spectrum. Power in, amplitude slope out.
function band(N,df,nyquist){let top=1;for(let k=1;k<N.length;k++)if(N[k]>N[top])top=k;let lo=top,hi=top;while(lo>1&&N[lo-1]>.06*N[top])lo--;while(hi<N.length-1&&N[hi+1]>.06*N[top])hi++;let n=0,x=0,y=0,xx=0,xy=0;for(let k=lo;k<=hi;k++){const a=Math.log2(k*df),b=10*Math.log10(N[k]+1e-30);n++;x+=a;y+=b;xx+=a*a;xy+=a*b}const slope=n>2?(xy*n-x*y)/(xx*n-x*x):0;return {low:max(1,lo*df),high:min(.9*nyquist,max((lo+2)*df,hi*df)),slope:max(-24,min(24,slope))}}
/* Finds the settings. shoot(set) makes runs of model traces with these settings, and want is the measured section. A few rounds, each corrected by what the model still lacks. Yields its progress. */
function* fit(want,shoot,see,{wave=true,loss=true,noise=true,traces=true,rounds=7}={}){
 const H=want.S.length,df=want.df,set={},top=max(...want.S),keep=k=>{const f=k*df,edge=(v,a,b)=>v<=a?0:v>=b?1:.5-.5*Math.cos(PI*(v-a)/(b-a));return edge(f,.25*want.low,.9*want.low)*(1-edge(f,1.1*want.high,1.6*want.high))};
 let W=Float64Array.from({length:H},(_,k)=>keep(k)*sqrt(want.S[k]/top)),miss=0;if(wave)Object.assign(set,{wave:'Custom',waveSamples:pulse(W,df),wavePhaseType:'Constant phase',wavePhase:0});
 let now=see(shoot(set)),gain=0,shift=0,added=0,rest=null;const sum=a=>a.reduce((u,v)=>u+v,0),base=now;
 // Noise also blurs the spectra and the trace changes, so all are corrected together.
 for(let r=0;r<rounds;r++){
  if(loss){miss=max(0,min(.05,miss+.8*(want.loss-now.loss)));const q=miss>1/1000?1/miss:0;set.qFactor=q?10*round(max(20,min(1000,q))/10):0}
  if(wave){const a=sum(now.S),b=sum(want.S),near=Float64Array.from(now.S,(v,k)=>sqrt((want.S[k]/b+1e-5)/(v/a+1e-5)));W=Float64Array.from(W,(v,k)=>keep(k)*(v+1e-4)*max(.33,min(3,smooth(near,1)[k])));const m=max(...W);W=W.map(v=>v/m);set.waveSamples=pulse(W,df)}
  if(noise&&r){const need=want.noise-base.noise;if(need>.01){
    if(!added){const a=sum(now.S),b=sum(want.S),n=band(Float64Array.from(want.N,(v,k)=>max(0,v*a/b-now.N[k])),df,.5/want.dt);Object.assign(set,{fxBandLow:Number(n.low.toFixed(1)),fxBandHigh:Number(n.high.toFixed(1)),fxBandSlope:Number(n.slope.toFixed(1))});added=5}
    else added=max(.1,min(100,added*max(.2,min(5,sqrt(need/max(1e-4,now.noise-base.noise))))));set.bandNoise=Number(added.toFixed(added<1?2:1))}else set.bandNoise=0}
  if(traces&&r>2){rest||=now;const more=(a,b)=>a>1.1*b?sqrt(a*a-b*b):0,to=(old,key)=>{const a=more(want[key],rest[key]);return old?old*max(.4,min(2.5,a/max(.2*a+1e-9,more(now[key],rest[key])))):a};gain=to(gain,'gain');shift=to(shift,'shift');set.gainJitter=gain<.01?0:Number(min(60,100*gain).toFixed(1));set.staticJitter=shift<2e-4?0:Number(min(20,1000*shift).toFixed(1))}
  now=see(shoot(set));yield (r+1)/rounds;
 }
 return {set,now};
}
return {measure,pulse,band,fit};
})(typeof module==='object'&&module.exports?require('./spectra.js').fft:spectra.fft);
if(typeof module==='object'&&module.exports)module.exports=dataLike;

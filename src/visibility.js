// Can a survey see a target? Angle, amplitude, noise, resolution and aperture at one point of a surface.
function visibilityLibrary(){
 const {abs,max,min,sqrt,exp,sin,cos,tan,asin,PI,log10}=Math;
 // Reflection at an angle after Aki and Richards (1980), three terms.
 function reflection(t,angle){const v=(t.v1+t.v2)/2,r=(t.r1+t.r2)/2,s=(t.s1+t.s2)/2,dv=t.v2-t.v1,dr=t.r2-t.r1,ds=t.s2-t.s1,k=(s/v)**2,q=sin(angle)**2;return .5*(dv/v+dr/r)+(.5*dv/v-2*k*(dr/r+2*(s>0?ds/s:0)))*q+.5*dv/v*(tan(angle)**2-q);}
 // Angle of incidence at a source-receiver distance x (NMO hyperbola). t0 in ms.
 function incidence(t,x){const s=t.t0/1000,tx=sqrt(s*s+(x/t.vrms)**2),q=x*t.v1/(t.vrms**2*tx);return q>=1?PI/2:asin(q);}
 // Offsets that can be stacked: up to the end of the spread, 95% of the critical angle, 60°, and a stretch of 50%.
 function useful(t,s){const crit=t.v2>t.v1?.95*asin(t.v1/t.v2):PI/2,most=min(crit,PI/3),stretch=t.vrms*t.t0/1000*sqrt(1.25);let a=s.near,b=min(s.far,stretch);if(incidence(t,b)>most){let lo=0,hi=b;for(let i=0;i<40;i++){const m=(lo+hi)/2;if(incidence(t,m)>most)hi=m;else lo=m;}b=lo;}return {from:a,to:b,share:s.far>s.near?max(0,(b-a)/(s.far-s.near)):b>=a?1:0};}
 // Signal and noise after stacking. Noise is a share of a reference reflection: coefficient 0.1 at 1 km, without loss.
 function strength(t,s,freq=s.freq){
  const w=useful(t,s);if(w.share<=0)return {sn:0,angle:0,amplitude:0,share:0,tuning:0};let sum=0;const n=9;for(let i=0;i<n;i++){const x=w.from+(w.to-w.from)*(i+.5)/n;sum+=reflection(t,incidence(t,x));}
  const wave=t.v2/freq,tuning=t.thick>0?(t.thick<wave/4?sin(2*PI*t.thick/wave):1):1,spread=1000/max(50,t.vrms**2*t.t0/1000/(2*t.v0)),loss=t.q>0?exp(-PI*freq*t.t0/1000/t.q):1,amplitude=abs(sum/n)/.1*spread*loss*t.pass*tuning;
  return {sn:amplitude*sqrt(max(1,s.fold*w.share))/max(1e-6,s.noise/100),amplitude,angle:incidence(t,w.to)*180/PI,share:w.share,tuning};
 }
 // One answer with its reason. move: how far up-dip the reflection is recorded, metres.
 function answer(t,s,freq=s.freq){
  const q=strength(t,s,freq),wave=t.v2/freq,edge=t.inside===false||t.move>s.aperture,out={...q,wave,thin:t.thick>0&&t.thick<wave/4,lateral:wave/(4*max(.05,sin(Math.atan(s.aperture/max(1,t.z)))))};
  out.why=edge?'aperture':q.share<=0||q.angle<s.angle?'offset':s.need==='resolve'&&out.thin?'thin':q.sn<s.level?'noise':'yes';out.yes=out.why==='yes';return out;
 }
 // Share of the points that are seen, for a set of frequencies and largest offsets.
 function table(points,s,freqs,fars){return fars.map(far=>freqs.map(f=>{let n=0;const q={...s,far,near:min(s.near,far)};for(const t of points)n+=answer(t,q,f).yes;return n/max(1,points.length);}));}
 // The frequency that shows the most points, and then the strongest signal.
 function best(points,s,freqs){let top=null;for(const f of freqs){let n=0,a=0;for(const t of points){const q=answer(t,s,f);n+=q.yes;a+=Math.log(max(1e-9,q.sn));}const r={f,yes:n/max(1,points.length),sn:exp(a/max(1,points.length))};if(!top||r.yes>top.yes+1e-9||abs(r.yes-top.yes)<=1e-9&&r.sn>top.sn)top=r;}return top;}
 const decibel=v=>20*log10(max(1e-6,v));
 return {reflection,incidence,useful,strength,answer,table,best,decibel};
}
const visibility=visibilityLibrary();

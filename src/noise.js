// Seeded noise added to each trace. Every type is reproducible from the project seed, the noise
// realization and the trace position, so workers and exports give identical samples.
function noiseRandom(c,kind,a=0,b=0){
 let h=c.seed^Math.imul((c.fxNoiseSeed||0)+1,0x9e3779b1)^Math.imul(kind+1,0x85ebca6b)^Math.imul(a+1,0xc2b2ae35)^Math.imul(b+1,0x27d4eb2f);
 h=Math.imul(h^h>>>15,0x2c1b3c6d);h=Math.imul(h^h>>>12,0x297a2d39);return rng((h^h>>>15)>>>0);
}
// Gaussian noise with unit RMS between two frequencies and a spectral slope in dB per octave.
function noiseBand(count,step,low,high,slope,random){
 let n=64;while(n<1.1*count)n*=2;
 const re=new Float64Array(n),im=new Float64Array(n),df=1/(n*step),mid=Math.sqrt(low*high);let power=0;
 for(let k=1;k<n/2;k++){
  const f=k*df,edge=(v,a,b)=>v<=a?0:v>=b?1:.5-.5*Math.cos(Math.PI*(v-a)/(b-a)),taper=edge(f,.8*low,low)*(1-edge(f,high,1.15*high));
  if(!taper)continue;
  const a=taper*(f/mid)**(slope/6.0206);re[k]=a*normal(random);im[k]=a*normal(random);re[n-k]=re[k];im[n-k]=-im[k];power+=4*a*a;
 }
 if(!power)return new Float64Array(count);
 qFFT(re,im,true);const scale=n/Math.sqrt(power);
 return Float64Array.from({length:count},(_,j)=>re[j]*scale);
}
// Share of the noise field active on this trace, smooth over neighbouring bins.
function noisePatch(c,kind,x,y,width,share){
 const u=x/Math.max(1,width),i=Math.floor(u),w=.5-.5*Math.cos(Math.PI*(u-i)),row=Math.floor(y/Math.max(1,width/2));
 const node=k=>{const r=noiseRandom(c,kind,k,row);return r()<share/100?.4+.6*r():0;};
 return node(i)*(1-w)+node(i+1)*w;
}
// Pulses that travel across the survey. Reference amplitude ref, average velocity vr for depth output.
function noiseEvents(c,x,y,ref,vr,endT,add){
 const px=x*c.dx,py=y*c.dy,Lx=(c.nx-1)*c.dx,Ly=(c.ny-1)*c.dy,put=(t,a,band)=>add(t,a*ref,t*vr/2,vr,band);
 if(c.interferenceNoise)for(let k=0;k<(c.fxShipCount||2);k++){
  // Another vessel far from the spread. Its firing time differs on every line.
  const place=noiseRandom(c,11,k),shot=noiseRandom(c,12,k,y),bearing=2*Math.PI*place(),far=1000*(c.fxShipDistance||10);
  const sx=Lx/2+far*Math.cos(bearing),sy=Ly/2+far*Math.sin(bearing),v=c.fxShipVelocity||1500;
  const t0=endT*(.1+.75*shot())+(Math.hypot(px-sx,py-sy)-far)/v;
  for(let m=0;m<(c.fxShipTrain||4);m++)put(t0+m*(c.fxShipPeriod||70)/1000,c.interferenceNoise/100*(-.65)**m,(c.fxShipBand||80)/100);
 }
 if(c.scatterNoise){
  const place=noiseRandom(c,13),v=c.fxScatterVelocity||1800,reach=c.fxScatterReach||800;
  for(let k=0;k<(c.fxScatterCount||40);k++){
   const sx=place()*Lx,sy=place()*Ly,t0=endT*place(),a=2*place()-1,d=Math.hypot(px-sx,py-sy);
   if(d<3*reach)put(Math.hypot(t0,2*d/v),a*c.scatterNoise/100*Math.exp(-((d/reach)**2)),(c.fxScatterBand||100)/100);
  }
 }
 if(c.machineNoise){
  const d=Math.hypot(px-Lx*(c.fxMachineX??50)/100,py-Ly*(c.fxMachineY??50)/100),T=Math.max(.02,(c.fxMachinePeriod||400)/1000),start=noiseRandom(c,14,0,y)()*T+d/(c.fxMachineVelocity||1500);
  const a=c.machineNoise/100/Math.sqrt(1+d/(c.fxMachineReach||400));
  for(let t=start%T;t<=1.05*endT;t+=T)put(t,a,(c.fxMachineBand||100)/100);
 }
}
// Continuous noise in units of the reference amplitude, one value per sample.
function noiseSeries(c,x,y,step,f){
 const out=new Float64Array(c.ns),nyquist=.5/step,px=x*c.dx,py=y*c.dy,Lx=(c.nx-1)*c.dx,Ly=(c.ny-1)*c.dy;
 const spread=(series,a)=>{for(let j=0;j<out.length;j++)out[j]+=a*series[j];};
 if(c.noise&&c.fxNoiseMix){
  // Average independent neighbours. The weights keep unit variance.
  const L=c.fxNoiseMix;let power=0;const sum=new Float64Array(c.ns);
  for(let k=-L;k<=L;k++){const w=1-Math.abs(k)/(L+1),r=noiseRandom(c,1,x+k+64,y);power+=w*w;for(let j=0;j<c.ns;j++)sum[j]+=w*normal(r);}
  spread(sum,c.noise/100/Math.sqrt(power));
 }
 if(c.bandNoise){
  const high=Math.min(c.fxBandHigh||60,.95*nyquist),low=Math.min(c.fxBandLow||5,.6*high);
  spread(noiseBand(c.ns,step,low,high,c.fxBandSlope??-3,noiseRandom(c,2,x,y)),c.bandNoise/100);
 }
 if(c.swellNoise){
  const a=noisePatch(c,3,x,y,c.fxSwellWidth||8,c.fxSwellShare??35),mid=Math.min(c.fxSwellHz||5,.6*nyquist);
  if(a)spread(noiseBand(c.ns,step,.5*mid,1.5*mid,-6,noiseRandom(c,4,x,y)),2*a*c.swellNoise/100);
 }
 if(c.humNoise){
  const base=c.fxHumHz||50,phase=2*Math.PI*noiseRandom(c,5,0,y)()+x*(c.fxHumDrift??3)*Math.PI/180;
  for(let h=1;h<=(c.fxHumHarmonics||3)&&h*base<nyquist;h++)for(let j=0;j<c.ns;j++)out[j]+=c.humNoise/100/h*Math.cos(h*(2*Math.PI*base*j*step+phase));
 }
 if(c.groundRoll){
  // Dispersive Rayleigh-type train. Group velocity falls linearly from the lowest to the highest frequency.
  const r=Math.max(c.dx/2,Math.hypot(px-Lx*(c.fxRollX??50)/100,py-Ly*(c.fxRollY??50)/100));
  const slow=c.fxRollSlow||300,fast=Math.max(slow*1.05,c.fxRollFast||900),low=c.fxRollLow||4,high=Math.max(low+.5,Math.min(c.fxRollHigh||18,.95*nyquist)),t1=r/fast,t2=r/slow,k=(high-low)/(fast-slow);
  const a=c.groundRoll/100*(1+r/300)**-(c.fxRollDecay??.5);
  for(let j=Math.max(1,Math.ceil(t1/step));j<Math.min(c.ns,t2/step);j++){
   const t=j*step,p=(t-t1)/(t2-t1),phase=high*t-k*(r*Math.log(t)-slow*t);
   out[j]+=a*Math.sin(Math.PI*p)**2*Math.cos(2*Math.PI*phase);
  }
 }
 return out;
}

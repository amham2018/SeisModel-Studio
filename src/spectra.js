// Amplitude, power and phase spectra of a trace window. Input: h samples for each of w traces.
const spectra=(()=>{
 // Radix-2 transform with stored twiddle factors, so that a whole line stays interactive.
 const tables=new Map();
 function fft(re,im,inverse=false){
  const n=re.length;if(n<1||n&n-1)throw Error('FFT length must be a power of two.');
  let table=tables.get(n);
  if(!table){table=[new Float64Array(n>>1),new Float64Array(n>>1)];for(let i=0;i<n>>1;i++){table[0][i]=Math.cos(2*Math.PI*i/n);table[1][i]=Math.sin(2*Math.PI*i/n)}if(tables.size>8)tables.clear();tables.set(n,table)}
  const [cos,sin]=table,sign=inverse?1:-1;
  for(let i=1,j=0;i<n;i++){let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
  for(let len=2;len<=n;len*=2){const half=len>>1,step=n/len;for(let i=0;i<n;i+=len)for(let j=0,k=0;j<half;j++,k+=step){const p=i+j,q=p+half,c=cos[k],s=sign*sin[k],r=re[q]*c-im[q]*s,t=re[q]*s+im[q]*c;re[q]=re[p]-r;im[q]=im[p]-t;re[p]+=r;im[p]+=t}}
  if(inverse)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n}
 }
 const tapers={cosine:'Cosine, 10%',hann:'Hann',none:'None'};
 function taper(kind,n){
  const edge=Math.max(1,Math.floor(n*.1));
  return Float64Array.from({length:n},(_,i)=>kind==='hann'?.5-.5*Math.cos(2*Math.PI*(i+.5)/n):kind==='cosine'?(q=>q>=edge?1:.5-.5*Math.cos(Math.PI*(q+.5)/edge))(Math.min(i,n-1-i)):1);
 }
 // Frequency is in Hz for time samples in ms, and in cycles per km for depth samples in m.
 function analyse(input,{from=0,to=input.h,first=0,last=input.w,kind='cosine',smooth=0,reference='peak'}={}){
  const {data,h,step}=input,n=to-from,count=last-first;
  if(!(step>0)||!Number.isInteger(n)||from<0||to>h||n<8)throw Error('Choose a window of 8 samples or more inside the trace.');
  if(!(count>0)||first<0||last>input.w)throw Error('Choose traces inside the section.');
  let size=4096;while(size<4*n)size*=2;if(size>1048576)throw Error('Choose a shorter window.');
  const w=taper(kind,n),half=size/2,stride=Math.max(1,Math.ceil(count/2000)),power=new Float64Array(half+1),re=new Float64Array(size),im=new Float64Array(size),sum=new Float64Array(n);
  let w1=0,w2=0,used=0,energy=0;for(const v of w){w1+=v;w2+=v*v}
  for(let x=first;x<last;x+=stride){
   const at=x*h+from;let any=false;re.fill(0);im.fill(0);
   for(let i=0;i<n;i++){const v=data[at+i];if(!Number.isFinite(v))throw Error('The window contains invalid samples.');if(v)any=true;energy+=v*v;re[i]=v*w[i];sum[i]+=re[i]}
   if(!any)continue;fft(re,im);used++;for(let k=0;k<=half;k++)power[k]+=re[k]**2+im[k]**2;
  }
  if(!used)throw Error('The window contains only zeros.');
  const total=Math.ceil(count/stride),d=step/1000,df=1/(size*d),reach=Math.round(smooth/df/2);
  let mean=power.map(v=>v/used);
  if(reach>0){const run=new Float64Array(half+2);mean.forEach((v,k)=>{run[k+1]=run[k]+v});mean=mean.map((_,k)=>{const a=Math.max(0,k-reach),b=Math.min(half,k+reach);return (run[b+1]-run[a])/(b-a+1)})}
  // One sided: a sine wave of amplitude A reads A, and the density adds up to the mean square.
  const side=k=>k&&k<half?2:1,amplitude=mean.map((v,k)=>side(k)*Math.sqrt(v)/w1),density=mean.map((v,k)=>side(k)*v*d/w2);
  // Phase belongs to the average trace. The reference time removes the linear trend of a delay.
  re.fill(0);im.fill(0);for(let i=0;i<n;i++)re[i]=sum[i]/used;fft(re,im);
  let centre=(n-1)/2;
  if(reference==='start')centre=0;else if(typeof reference==='number')centre=reference/step-from;
  else if(reference==='peak'){
   const a=re.slice(),b=im.slice();for(let k=1;k<half;k++){a[k]*=2;b[k]*=2}a.fill(0,half+1);b.fill(0,half+1);fft(a,b,true);
   const e=i=>Math.hypot(a[i],b[i]);let best=0;for(let i=1;i<n;i++)if(e(i)>e(best))best=i;
   centre=best;if(best&&best<n-1){const p=e(best-1),q=e(best),r=e(best+1),c=p-2*q+r;if(c<0)centre+=.5*(p-r)/c}
  }
  const phase=new Float64Array(half+1),level=new Float64Array(half+1);let top=0;
  for(let k=0;k<=half;k++){level[k]=Math.hypot(re[k],im[k]);if(level[k]>top)top=level[k];const t=2*Math.PI*k*centre/size,c=Math.cos(t),s=Math.sin(t);phase[k]=Math.atan2(re[k]*s+im[k]*c,re[k]*c-im[k]*s)*180/Math.PI}
  let peak=0;for(let k=1;k<=half;k++)if(amplitude[k]>amplitude[peak])peak=k;
  // Phase has no meaning where the average trace has almost no energy.
  const valid=k=>level[k]>top*.01,unwrapped=phase.slice();for(let k=0;k<=half;k++)if(!valid(k)){phase[k]=NaN;unwrapped[k]=NaN}
  let start=peak;if(!valid(start)){start=0;for(let k=0;k<=half;k++)if(level[k]===top)start=k}
  for(const dir of [1,-1]){let prev=unwrapped[start];for(let k=start+dir;k>=0&&k<=half;k+=dir){if(Number.isNaN(unwrapped[k]))continue;unwrapped[k]+=360*Math.round((prev-unwrapped[k])/360);prev=unwrapped[k]}}
  // Outermost frequencies that reach the level, so that the notches of a reflectivity do not cut the band short.
  const band=db=>{const limit=amplitude[peak]*10**(db/20);let a=0,b=half;while(amplitude[a]<limit)a++;while(amplitude[b]<limit)b--;const cross=(k,j)=>k+(j-k)*(amplitude[k]-limit)/(amplitude[k]-amplitude[j]);return [(a?cross(a,a-1):0)*df,(b<half?cross(b,b+1):half)*df]};
  let m0=0,m1=0;for(let k=0;k<=half;k++){m0+=density[k];m1+=density[k]*k*df}
  return {df,size,amplitude,density,phase,unwrapped,peak:peak*df,peakPhase:phase[peak],centroid:m1/m0,band:band(-6),wide:band(-20),rms:Math.sqrt(energy/(total*n)),traces:used,skipped:total-used,stride,resolution:1/(n*d),reference:(from+centre)*step};
 }
 const views={amplitude:{name:'Amplitude',get:s=>s.amplitude,unit:()=>''},amplitudeDb:{name:'Amplitude, dB',db:20,get:s=>s.amplitude,unit:()=>'dB'},power:{name:'Power',get:s=>s.density,unit:depth=>depth?'per cycle/km':'per Hz'},powerDb:{name:'Power, dB',db:10,get:s=>s.density,unit:()=>'dB'}};
 return {analyse,fft,taper,tapers,views};
})();
if(typeof module==='object'&&module.exports)module.exports=spectra;

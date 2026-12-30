// Field noise for shot records, as a stack of layers. Levels are in dB relative to the reflections, measured as the median
// root-mean-square of the traces in the middle third of the record. The same seed always gives the same noise.
const shotNoise=(()=>{
'use strict';
const PI=Math.PI,{exp,cos,sin,hypot,floor,max,min,abs,round,sqrt}=Math,random=(seed,...at)=>{let h=seed|0;for(const v of at)h=Math.imul(h^(v+0x9e3779b9),0x85ebca6b)^h>>>13;h=Math.imul(h^h>>>15,0x2c1b3c6d);h=Math.imul(h^h>>>12,0x297a2d39);return rng((h^h>>>15)>>>0)};
const P=(key,label,min,max,step,value,unit='')=>({key,label,min,max,step,value,unit});
/* Every type: name, where it occurs, standard level, settings, and the part it adds to one shot. g holds the geometry:
   index, sx, x[] (receiver positions), n, ns, dt, near (channel closest to the source), total shots, width of the line. */
const types={
 background:{name:'Background',where:'all',text:'Always present, with more energy at low frequency and some likeness between neighbours.',level:-14,set:[P('low','From',1,30,1,3,'Hz'),P('high','To',20,200,5,90,'Hz'),P('slope','Slope',-12,6,1,-4,'dB/oct'),P('join','Alike over',0,300,10,60,'m')],
  add(g,q,put){const L=min(12,round(q.join/g.gap)),lines=[],make=k=>lines[k+L]??=noiseBand(g.ns,g.dt,q.low,min(q.high,.9*g.nyquist),q.slope,random(q.seed,1,g.index,k+99));const w=Array.from({length:2*L+1},(_,k)=>1-abs(k-L)/(L+1)),scale=1/sqrt(w.reduce((a,b)=>a+b*b,0));for(let i=0;i<g.n;i++){for(let k=-L;k<=L;k++)put(i,make(i+k),w[k+L]*scale);lines[i]=null}}},
 swell:{name:'Swell',where:'marine',text:'Waves shake groups of neighbouring channels for a few shots at a time.',level:12,set:[P('share','Channels',1,80,1,14,'%'),P('group','Group',2,40,1,9,'channels'),P('hz','Up to',3,20,1,11,'Hz'),P('last','Lasts',1,30,1,5,'shots')],
  add(g,q,put){const w=max(2,round(q.group));for(let c=-1;c*w<g.n;c++){const r=random(q.seed,2,c,floor(g.index/q.last)),on=r()<q.share/100;if(!on)continue;const mid=(c+r())*w,half=w*(.5+.6*r()),a=.5+1.1*r(),same=noiseBand(g.ns,g.dt,1,q.hz,-7,random(q.seed,3,c,g.index)),slow=PI*2*(r()+.0),beat=g.ns*(.3+.5*r());const env=Float64Array.from(same,(v,j)=>v*(.65+.35*sin(2*PI*j/beat+slow)));for(let i=max(0,floor(mid-half));i<=min(g.n-1,mid+half);i++){const u=cos(PI/2*(i-mid)/half)**2;put(i,env,a*u*.85);put(i,noiseBand(g.ns,g.dt,1,q.hz,-7,random(q.seed,4,g.index,i)),a*u*.5)}}}},
 vessel:{name:'Another survey vessel',where:'marine',text:'Shots of a distant vessel cross the record as nearly straight events that move from shot to shot.',level:4,set:[P('bearing','From ahead',0,180,5,60,'°'),P('distance','Distance',2,80,1,18,'km'),P('every','Its shots every',2,20,.5,9,'s'),P('drift','Moves per shot',-900,900,10,170,'ms'),P('high','Up to',15,90,5,50,'Hz')],
  add(g,q,put){const far=q.distance*1000,b=q.bearing*PI/180,X=g.sx-far*cos(b),Y=far*sin(b),T=g.ns*g.dt,r0=random(q.seed,5)(),wave=train(g,q.high,q.seed),lag=i=>(hypot(g.x[i]-X,Y)-hypot(g.x[g.near]-X,Y))/1500;const every=min(q.every,1.15*T);let t0=((r0*every+g.index*q.drift/1000)%every+every)%every-every;for(;t0<T+2;t0+=every)for(let i=0;i<g.n;i++)put(i,wave,2.6,t0+lag(i))}},
 pull:{name:'Cable jerk',where:'marine',text:'A pull on the cable runs along it as a slow, low-frequency pulse.',level:6,set:[P('share','Shots',2,100,1,30,'%'),P('speed','Speed',300,2500,50,1400,'m/s'),P('hz','Around',2,15,.5,5,'Hz')],
  add(g,q,put){const r=random(q.seed,6,g.index);if(r()>q.share/100)return;const T=g.ns*g.dt,n=1+floor(r()*2);for(let k=0;k<n;k++){const t0=T*r(),up=r()<.35?-1:1,w=pulse(g,q.hz*(.8+.5*r()),2.2),a=1.5*(r()<.5?-1:1);for(let i=0;i<g.n;i++){const d=abs(g.x[i]-g.x[g.near]),span=abs(g.x[g.n-1]-g.x[0])||1;put(i,w,a*(up>0?exp(-d/span*.9):exp(-(span-d)/span*.9)),t0+(up>0?d:span-d)/q.speed)}}}},
 birds:{name:'Depth controllers',where:'marine',text:'Fixed channels beside the controllers of the cable rumble on every shot.',level:4,set:[P('every','Every',4,80,1,24,'channels'),P('hz','Up to',4,30,1,16,'Hz')],
  add(g,q,put){const w=max(3,round(q.every)),at=floor(random(q.seed,7)()*w);for(let i=0;i<g.n;i++){const d=min((i+at)%w,w-(i+at)%w);if(d<2)put(i,noiseBand(g.ns,g.dt,2,q.hz,-3,random(q.seed,8,g.index,i)),d?.35:1)}}},
 ship:{name:'Own vessel',where:'marine',text:'Propeller noise travels straight down the cable and is strongest near the ship.',level:-2,set:[P('low','From',2,40,1,8,'Hz'),P('high','To',20,150,5,70,'Hz'),P('fall','Halves every',200,6000,100,1100,'m')],
  add(g,q,put){const pad=round(12000/1500/g.dt),s=noiseBand(g.ns+pad,g.dt,q.low,min(q.high,.9*g.nyquist),-3,random(q.seed,9,g.index));for(let i=0;i<g.n;i++){const d=min(12000,abs(g.x[i]-g.sx)+150);put(i,s,exp(-d*.693/q.fall)*1.4,-d>0?0:d/1500-pad*g.dt)}}},
 blend:{name:'Overlapping shots',where:'all',text:'The next shot starts before this record ends, and the end of the shot before is still arriving. Uses the records themselves.',level:0,set:[P('delay','Next shot after',.3,12,.1,2.4,'s'),P('jitter','Random',0,1000,20,250,'ms'),P('count','Overlaps',1,3,1,1,'')],signal:true,
  add(g,q,put,others){const T=g.ns*g.dt,late=k=>q.delay+(random(q.seed,10,k)()-.5)*q.jitter/500;let t=0;for(let m=1;m<=q.count;m++){t+=late(g.index+m-1);if(t<T)each(others(g.index+m),t)}t=0;for(let m=1;m<=q.count;m++){t-=late(g.index-m);if(-t<T)each(others(g.index-m),t)}function each(o,t){if(o)for(let i=0;i<g.n;i++)put(i,o.trace(min(o.n-1,i)),1,t,true)}}},
 roll:{name:'Ground roll',where:'land',text:'Dispersive surface waves in a slow fan from the source, in two modes.',level:16,set:[P('slow','Slowest',120,900,10,320,'m/s'),P('fast','Fastest',300,2500,20,980,'m/s'),P('low','From',2,15,1,4,'Hz'),P('high','To',8,50,1,20,'Hz'),P('fall','Halves every',100,4000,50,700,'m')],
  add(g,q,put){const n=2**Math.ceil(Math.log2(1.6*g.ns)),df=1/(n*g.dt),r=random(q.seed,11,floor(g.index/6)),ph=[r()*6,r()*6];for(let i=0;i<g.n;i++){const d=hypot(g.x[i]-g.sx,12),re=new Float64Array(n),im=new Float64Array(n);for(let k=1;k*df<q.high;k++){const f=k*df;if(f<q.low)continue;const u=(f-q.low)/(q.high-q.low),a=sin(PI*min(1,max(0,u)))**1.3;for(const [m,s] of [[0,1],[1,.5]]){const v=(q.fast-(q.fast-q.slow)*u**.6)*(m?1.55:1)*(1+.05*sin(d/170+ph[m])),p=-2*PI*f*(d/v)+ph[m]*u;if(d/v>1.5*g.ns*g.dt)continue;re[k]+=a*s*cos(p);im[k]+=a*s*sin(p)}re[n-k]=re[k];im[n-k]=-im[k]}qFFT(re,im,true);const e=n*exp(-d*.693/q.fall)*.35/sqrt(q.high-q.low)*sqrt(df)*4,o=new Float64Array(g.ns);for(let j=0;j<g.ns;j++)o[j]=re[j]*e;put(i,o,1)}}},
 air:{name:'Air wave',where:'land',text:'The bang of the source through the air.',level:8,set:[P('speed','Speed',320,350,1,336,'m/s'),P('high','Up to',30,200,5,90,'Hz'),P('fall','Halves every',50,3000,50,600,'m')],
  add(g,q,put){const w=pulse(g,min(q.high*.5,.4*g.nyquist),1.6);for(let i=0;i<g.n;i++){const d=abs(g.x[i]-g.sx);put(i,w,3.4*exp(-d*.693/q.fall),d/q.speed)}}},
 power:{name:'Power line',where:'land',text:'A steady tone with harmonics on the channels near a line.',level:0,set:[P('hz','Tone',16,60,1,50,'Hz'),P('share','Channels',1,100,1,18,'%'),P('harmonics','Harmonics',1,5,1,3,'')],
  add(g,q,put){const r=random(q.seed,12),mid=r()*g.width,half=max(g.gap,g.width*q.share/200),phase=random(q.seed,13,g.index)()*2*PI;for(let i=0;i<g.n;i++){const u=abs(g.x[i]-mid)/half;if(u>1.6)continue;const a=exp(-2*u*u)*1.4,o=new Float64Array(g.ns);for(let h=1;h<=q.harmonics&&h*q.hz<g.nyquist;h++)for(let j=0;j<g.ns;j++)o[j]+=cos(h*(2*PI*q.hz*j*g.dt+phase)+i*.012)/h**1.4;put(i,o,a)}}},
 pump:{name:'Machine on the line',where:'land',text:'A pump or a drilling rig beats at one place on every shot.',level:4,set:[P('at','Position',0,100,1,63,'% of line'),P('every','Beats every',.1,5,.05,.75,'s'),P('speed','Speed',300,4000,50,1100,'m/s'),P('fall','Halves every',50,3000,50,380,'m')],
  add(g,q,put){const x=q.at/100*g.width,T=g.ns*g.dt,r=random(q.seed,14,g.index),w=pulse(g,14,2.4);for(let t=-r()*q.every-6;t<T;t+=q.every){const a=1.2+.9*r();for(let i=0;i<g.n;i++){const d=hypot(g.x[i]-x,40);put(i,w,a*exp(-d*.693/q.fall),t+d/q.speed)}}}},
 wind:{name:'Wind',where:'land',text:'Gusts shake some receivers at high frequency.',level:-2,set:[P('share','Channels',1,100,1,40,'%'),P('low','From',5,60,1,18,'Hz')],
  add(g,q,put){for(let i=0;i<g.n;i++){const r=random(q.seed,15,round(g.x[i]/g.gap)),here=r()<q.share/100?.3+1.2*r():0;if(here)put(i,noiseBand(g.ns,g.dt,q.low,min(110,.9*g.nyquist),-1,random(q.seed,16,g.index,i)),here*(.6+.8*random(q.seed,17,floor(g.index/4))()))}}},
 bursts:{name:'Bursts and spikes',where:'all',text:'Short bursts from the electronics on single traces.',level:22,set:[P('share','Traces',.1,40,.1,2.5,'%')],
  add(g,q,put){for(let i=0;i<g.n;i++){const r=random(q.seed,18,g.index,i);if(r()>=q.share/100)continue;const n=1+floor(r()*3);for(let k=0;k<n;k++){const len=max(2,round(g.ns*.012*r())),o=Float64Array.from({length:len},()=>2*r()-1);put(i,o,.6+r(),r()*g.ns*g.dt)}}}},
 real:{name:'From a real section',where:'all',text:'Takes the frequency and dip content of a quiet window in a real section of the project and makes new noise with it.',level:-8,set:[P('from','Window from',0,95,1,70,'% of time')],real:true,
  add(g,q,put){const s=q.pattern;if(!s)return;const {A,nx,nt,dt}=s,re=new Float64Array(nx*nt),im=new Float64Array(nx*nt),r=random(q.seed,19,g.index);for(let k=0;k<nx*nt;k++){const p=2*PI*r();re[k]=A[k]*cos(p);im[k]=A[k]*sin(p)}flat(re,im,nx,nt);let e=0;for(const v of re)e+=v*v;e=sqrt(e/(nx*nt))||1;const step=g.dt/dt;for(let i=0;i<g.n;i++){const c=(i%nx)*nt,o=new Float64Array(g.ns);for(let j=0;j<g.ns;j++){const t=(j*step)%nt,a=floor(t),u=t-a;o[j]=(re[c+a]*(1-u)+re[c+(a+1)%nt]*u)/e}put(i,o,1)}}},
 channels:{name:'Weak, dead and reversed channels',where:'all',text:'Changes the traces themselves. The same receivers are bad on every shot.',level:null,set:[P('dead','Dead',0,20,.5,1,'%'),P('weak','Weak',0,40,1,4,'%'),P('reversed','Reversed',0,10,.5,.5,'%'),P('gain','Coupling varies',0,60,5,15,'%')],
  factor(g,q,i){const r=random(q.seed,20,round(g.x[i]/g.gap*2)),u=100*r();if(u<q.dead)return 0;const a=exp(q.gain/100*(r()+r()+r()-1.5)*1.6);return u<q.dead+q.reversed?-a:u<q.dead+q.reversed+q.weak?a*(.08+.25*r()):a}}
};
function flat(re,im,nx,nt){const a=new Float64Array(nt),b=new Float64Array(nt);for(let x=0;x<nx;x++){a.set(re.subarray(x*nt,x*nt+nt));b.set(im.subarray(x*nt,x*nt+nt));qFFT(a,b,true);re.set(a,x*nt);im.set(b,x*nt)}const c=new Float64Array(nx),d=new Float64Array(nx);for(let t=0;t<nt;t++){for(let x=0;x<nx;x++){c[x]=re[x*nt+t];d[x]=im[x*nt+t]}qFFT(c,d,true);for(let x=0;x<nx;x++){re[x*nt+t]=c[x];im[x*nt+t]=d[x]}}}
// Amplitude against frequency and dip in a window of a section: {trace(i), n, ns, dt}.
function pattern(d,from){
 const nt=2**floor(Math.log2(max(16,d.ns*(1-from/100)))),nx=2**floor(Math.log2(max(4,min(256,d.n)))),t0=d.ns-nt,x0=(d.n-nx)>>1,re=new Float64Array(nx*nt),im=new Float64Array(nx*nt);for(let x=0;x<nx;x++){const v=d.trace(x0+x);for(let j=0;j<nt;j++){const a=v[t0+j];re[x*nt+j]=Number.isFinite(a)?a*sin(PI*(j+.5)/nt)*sin(PI*(x+.5)/nx):0}}flat(re,im,nx,nt);return {A:Float64Array.from(re,(v,k)=>hypot(v,im[k])),nx,nt,dt:d.dt};
}
// A short pulse around a frequency, and the ringing train of a distant source in shallow water.
function pulse(g,hz,cycles){const T=cycles/hz,n=max(4,round(2*T/g.dt));return Float64Array.from({length:n},(_,j)=>{const t=j*g.dt-T;return cos(2*PI*hz*t)*exp(-((t/T*2)**2))})}
function train(g,high,seed){const T=.55,n=round(T/g.dt),lo=7,o=new Float64Array(n);for(let j=0;j<n;j++){const t=j*g.dt,u=t/T,f=high-(high-lo)*u*.55;o[j]=(u*8*exp(-u*5.2)+.18*exp(-(((u-.55)/.1)**2)))*sin(2*PI*f*t)}return o}
const fresh=(type,own={})=>({type,on:true,level:types[type].level,seed:1,...Object.fromEntries(types[type].set.map(p=>[p.key,p.value])),...own});
const presets={
 'Calm sea':[['background',{level:-20}],['ship',{level:-10}],['birds',{level:-6}]],
 'Rough sea':[['background',{level:-14}],['swell',{level:16,share:28}],['pull',{level:8,share:45}],['birds',{}],['ship',{}],['bursts',{share:.6}],['channels',{dead:.5,weak:3,reversed:.5,gain:10}]],
 'Vessel nearby':[['background',{level:-16}],['swell',{level:9,share:10}],['vessel',{level:8}],['ship',{level:-6}],['channels',{dead:.5,weak:2,reversed:0,gain:8}]],
 'Blended shots':[['blend',{}],['background',{level:-18}],['swell',{level:6,share:8}]],
 'Seabed nodes':[['background',{level:-14,join:0}],['blend',{delay:4,jitter:700}],['vessel',{level:2,distance:40}],['channels',{dead:2,weak:3,reversed:1,gain:25}]],
 'Desert':[['roll',{}],['air',{}],['wind',{}],['background',{level:-12,join:20}],['channels',{dead:2,weak:6,reversed:1,gain:30}]],
 'Oil field':[['roll',{level:12}],['pump',{level:10}],['power',{level:4}],['wind',{level:-6}],['background',{level:-10}],['bursts',{share:1.5}],['channels',{dead:2,weak:5,reversed:1,gain:25}]]
};
const preset=name=>presets[name].map(([t,o])=>fresh(t,o));
/* record: {index, sx, x[], n, ns, dt, trace(i), width}. Gives the noise: what must be added to the clean traces. others(k) is a neighbouring record. */
function make(record,layers,ref,others=()=>null){
 const {n,ns,dt}=record,out=new Float32Array(n*ns),x=record.x;let near=0;for(let i=1;i<n;i++)if(abs(x[i]-record.sx)<abs(x[near]-record.sx))near=i;let gap=Infinity;for(let i=1;i<n;i++){const d=abs(x[i]-x[i-1]);if(d>0&&d<gap)gap=d}
 const g={...record,near,gap:Number.isFinite(gap)?gap:25,nyquist:.5/dt,width:record.width||1};
 for(const q of layers){if(!q.on||!types[q.type].add)continue;const a=ref*10**(q.level/20);
  types[q.type].add(g,q,(i,series,k,t=0,plain)=>{const s=(plain?10**(q.level/20):a)*k,at=t/dt,j0=Math.ceil(at),u=j0-at,o=i*ns,L=series.length;if(!s||at===0){if(s)for(let j=0,m=min(ns,L);j<m;j++)out[o+j]+=s*(series[j]||0);return}for(let j=max(0,j0),m=min(ns-1,Math.floor(at+L-2));j<=m;j++){const p=j-j0,v=series[p]*(1-u)+series[p+1]*u;if(v)out[o+j]+=s*v}},others)}
 for(const q of layers)if(q.on&&types[q.type].factor)for(let i=0;i<n;i++){const f=types[q.type].factor(g,q,i),s=record.trace(i),o=i*ns;for(let j=0;j<ns;j++)out[o+j]=(s[j]+out[o+j])*f-s[j]}
 return out;
}
// Strength of the reflections: median over traces of the RMS in the middle third.
function reference(records){const all=[];for(const r of records)for(let i=0;i<r.n;i+=max(1,floor(r.n/40))){const s=r.trace(i),a=floor(r.ns/3),b=floor(2*r.ns/3);let e=0;for(let j=a;j<b;j++)e+=s[j]*s[j];if(e>0)all.push(sqrt(e/(b-a)))}all.sort((a,b)=>a-b);return all[all.length>>1]||1}
// Signal-to-noise ratio in dB.
function ratio(signal,noise){let a=0,b=0;for(let i=0;i<signal.length;i++)if(Number.isFinite(signal[i])&&Number.isFinite(noise[i])){a+=signal[i]**2;b+=noise[i]**2}return b?10*Math.log10(a/b):Infinity}
return {types,presets,preset,fresh,make,reference,ratio,pattern};
})();

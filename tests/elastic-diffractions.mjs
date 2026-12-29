// Diffractions of the elastic response: against the one-way method, exact travel times of a point at an angle, and focusing after migration.
import {f,config} from './forward-lib.mjs';
import {execFile} from 'node:child_process';
const only=process.argv[2];
if(!only){await Promise.all(['zero','times','migrated'].map(n=>new Promise((ok,no)=>execFile(process.execPath,[process.argv[1],n],(e,out,err)=>{process.stdout.write(out);e?no(Error(n+'\n'+err)):ok();}))));console.log('Elastic diffractions passed');process.exit(0);}
const check=(name,value,limit)=>{if(!(value<=limit))throw Error(name+' '+value+' exceeds '+limit);console.log(name.padEnd(66),value<.01?value.toExponential(1):value.toFixed(3),'(limit '+limit+')');};
const run=async(c,o)=>(await f.engineCompute(c,o)).data,misfit=(a,b)=>{let e=0,q=0;for(let i=0;i<a.length;i++){e+=(a[i]-b[i])**2;q+=b[i]**2;}return Math.sqrt(e/q);},part=(c,a,from,to)=>a.subarray(from*c.ns,to*c.ns),peak=(a,from=0,to=a.length)=>{let p=0,at=0;for(let i=from;i<to;i++)if(Math.abs(a[i])>Math.abs(p)){p=a[i];at=i;}return [p,at];};
const VS=1.8,make=(o,vp,rho)=>{const c=config({modelMethod:'elastic',elDiffraction:'Unmigrated',engineDensity:rho?'Model':'Constant',nx:121,dx:20,ns:451,freq:20,...o},vp,rho);c.importGrid.vsValues=c.importGrid.values.map(v=>v/VS);return c;};
if(only==='zero'){
 // At vertical incidence without multiples it is the one-way method, for a faulted bed with a dipping one below.
 const vp=(x,z)=>z<(x<1200?700:820)?2000:z<1100+.15*x?2500:3000,o={rfMultiples:'None',elConversions:'Off'},c=make(o,vp),a=await run(c),b=await run({...c,modelMethod:'oneway'});check('Vertical incidence against the one-way method',misfit(part(c,a,15,106),part(c,b,15,106)),.06);
 // Flat layers: the section is the layered response, at an angle, for both waves and both time axes.
 const flat=(x,z)=>z<600?2000:z<1000?2600:3100,angle={angleStack:'On',angleFrom:20,angleTo:20};for(const [name,more] of [['PP',{}],['PS, P-wave time',{elWave:'PS'}],['PS, own time',{elWave:'PS',elTime:'PS'}]]){const q=make({...angle,...more,nx:81,ns:501,depth:1500},flat),u=await run(q),v=await run({...q,elDiffraction:'Off'}),w=q.ns,at=40*w;let worst=0,shift=0;for(const [from,to] of [[100,210],[230,420]]){const [p,i]=peak(u,at+from,at+to),[r,j]=peak(v,at+from,at+to);worst=Math.max(worst,Math.abs(p/r-1));shift=Math.max(shift,Math.abs(i-j)*4);}check('Flat layers at 20°, '+name+': amplitude',worst,.06);check('Flat layers at 20°, '+name+': time, ms',shift,4);}
 // Nothing appears before the first bed or at the end of the record, where a cut in the layered response would diffract.
 {const q=make({...angle,freq:12,ns:401},(x,z)=>x<1200?(z<700?2000:2600):z<800?2000:2700),d=await run(q),[top]=peak(d);let early=0,late=0;for(let i=5;i<116;i++){early=Math.max(early,Math.abs(peak(d,i*401,i*401+100)[0]));late=Math.max(late,Math.abs(peak(d,i*401+360,i*401+401)[0]));}check('False events at the top, share of the peak',early/Math.abs(top),.02);check('False events at the end, share of the peak',late/Math.abs(top),.05);}
 const s=make({nx:41,...angle},vp),t=await run(s);check('Split over workers',misfit(await run(s,{workers:3}),t),2e-3);
}
// Section with one bed that ends: its edge diffracts. Exact time of the diffraction in a section of constant ray parameter p:
// stationary over half offset h of t(m, h) − 2ph, plus the constant that flattens the section, at the conversion point.
const V=2400,Z=900,edge=(x,z)=>x<1200&&z>Z&&z<Z+12?2900:V;
const exact=(X,p,u,own)=>{const A=Math.sqrt(1/V/V-p*p),B=Math.sqrt(1/u/u-p*p),shift=Z*p/2*(1/B-1/A);let best=null;const t=(m,h)=>Math.hypot(m-h,Z)/V+Math.hypot(m+h,Z)/u;const m=X+shift,g=h=>(t(m,h+.5)-t(m,h-.5))-2*p;let a=-6000,b=6000;for(let k=0;k<80;k++){const c=(a+b)/2;g(c)>0?b=c:a=c;}best=(a+b)/2;return t(m,best)-2*p*best+(own?Z/V+Z/u:2*Z/V)-Z*(A+B);};
if(only==='times'){
 for(const [name,deg,wave,own] of [['PP, 0°',0,'PP'],['PP, 30°',30,'PP'],['PS, 25°, P-wave time',25,'PS'],['PS, 25°, own time',25,'PS',true]]){
  const c=make({ns:501,freq:25,rfMultiples:'None',elWave:wave,elTime:own?'PS':'PP',...(deg?{angleStack:'On',angleFrom:deg,angleTo:deg}:{}),engineAccuracy:'Accurate',depth:1400},edge),a=await run(c),p=Math.sin(deg*Math.PI/180)/V,u=wave==='PS'?V/VS:V;let worst=0;
  // Envelope-free picking: the lag that best aligns each trace with the diffraction at its top, which removes the wavelet and the thin bed.
  const pick=X=>{const i=60+X/20,at=exact(X,p,u,own)*250,[,j]=peak(a,Math.round(i*c.ns+at-9),Math.round(i*c.ns+at+15));return j-i*c.ns-at;},ref=pick(200);
  for(const X of [300,400,500,600])worst=Math.max(worst,Math.abs(pick(X)-ref)*4);
  console.log(name,'moveout at 600 m',((exact(600,p,u,own)-exact(0,p,u,own))*1000).toFixed(0)+' ms');check('Diffraction time, '+name+', ms',worst,6);
 }
}
if(only==='migrated'){
 // Migration brings the edge back: outside the bed almost nothing is left, and the bed keeps its amplitude, in depth and time.
 for(const [name,more] of [['PP, 0 to 30°, depth',{angleStack:'On',angleFrom:0,angleTo:30,domain:'Depth'}],['PS, 10 to 30°, depth',{elWave:'PS',angleStack:'On',angleFrom:10,angleTo:30,domain:'Depth'}],['PS, 20°, own time',{elWave:'PS',elTime:'PS',angleStack:'On',angleFrom:20,angleTo:20}]]){
  const c=make({freq:20,rfMultiples:'None',depth:1400,...more},(x,z)=>z<Z?2300:x<1200&&z<Z+60?2900:2600),un={...c,elDiffraction:'Migrated'},a=await run(un),b=await run({...c,elDiffraction:'Off'}),row=i=>peak(a,i*c.ns,(i+1)*c.ns),flat=i=>peak(b,i*c.ns,(i+1)*c.ns);
  const [p,i]=row(20),[q,j]=flat(20);check(name+': amplitude',Math.abs(p/q-1),.15);check(name+': position, samples',Math.abs((i-j)),2);
  let far=0,own=0;for(let k=75;k<100;k++)for(let s=0;s<c.ns;s++){far=Math.max(far,Math.abs(a[k*c.ns+s]-b[k*c.ns+s]));own=Math.max(own,Math.abs(b[k*c.ns+s]));}check(name+': left beyond the edge, share',far/Math.abs(q),.2);
 }
}

// Options of the forward engines against exact answers: layered response, migration velocity, recording and angle stacks.
import {f,config,layered} from './forward-lib.mjs';
import {execFile} from 'node:child_process';
const only=process.argv[2];
if(!only){await Promise.all(['layers','velocity','recording','angles'].map(n=>new Promise((ok,no)=>execFile(process.execPath,[process.argv[1],n],(e,out,err)=>{process.stdout.write(out);e?no(Error(n+'\n'+err)):ok();}))));console.log('Method options passed');process.exit(0);}
const check=(name,value,limit)=>{if(!(value<=limit))throw Error(name+' '+value+' exceeds '+limit);console.log(name.padEnd(62),value<.01?value.toExponential(1):value.toFixed(3),'(limit '+limit+')');};
const run=async(c,o)=>(await f.engineCompute(c,o)).data,misfit=(a,b)=>{let e=0,q=0;for(let i=0;i<a.length;i++){e+=(a[i]-b[i])**2;q+=b[i]**2;}return Math.sqrt(e/q);},trace=(c,a,i)=>a.subarray(i*c.ns,(i+1)*c.ns);
const peak=(a,from=0,to=a.length)=>{let p=0,at=0;for(let i=from;i<to;i++)if(Math.abs(a[i])>p){p=Math.abs(a[i]);at=i;}return [p,at];};
// Exact response of a stack whose layer times are whole steps: the same recursion on impulse series.
const series=(r,n,free=0,mode='all')=>{ // r: coefficients one step of travel time apart
 const mul=(a,b)=>{const c=new Float64Array(n);for(let i=0;i<n;i++)if(a[i])for(let j=0;i+j<n;j++)c[i+j]+=a[i]*b[j];return c;},inverse=d=>{const q=new Float64Array(n);q[0]=1/d[0];for(let i=1;i<n;i++){let s=0;for(let j=1;j<=i;j++)s+=d[j]*q[i-j];q[i]=-s/d[0];}return q;};
 let u=new Float64Array(n);for(let k=r.length-1;k>=0;k--){let v;if(mode==='all'){const a=u.map((x,i)=>x+(i?0:r[k])),d=u.map((x,i)=>r[k]*x+(i?0:1));v=mul(a,inverse(d));}else v=u.map((x,i)=>(mode==='loss'?1-r[k]**2:1)*x+(i?0:r[k]));u=new Float64Array(n);u.set(v.subarray(0,n-1),1);}
 return free?mul(u,inverse(u.map((x,i)=>free*x+(i?0:1)))):u;
};
if(only==='layers'){
 // Five interfaces, 200 ms apart, strong enough for clear multiples.
 const r=[.3,-.25,.4,-.35,.2],v=[2000,3000,1800,4000,2500],z=[];v.forEach((u,k)=>z.push((k?z[k-1]:0)+u*.1));const bed=()=>z.map((d,k)=>[d,v[k],r[k]]);
 for(const [name,o,free,mode] of [['all internal multiples',{},0,'all'],['with a free surface',{rfSurface:100},1,'all'],['primaries with transmission loss',{rfMultiples:'None'},0,'loss'],['primaries only',{rfMultiples:'None',rfTransmission:'Off'},0,'none']]){
  const c=layered({modelMethod:'reflectivity',nx:3,ns:601,freq:20,engineDensity:'Model',...o},bed,3000,z.at(-1)+300),a=await run(c),u=series(r,13,free,mode),exact=Float32Array.from({length:c.ns},(_,j)=>u.reduce((s,x,k)=>s+x*f.waveValue(c,j*.004-k*.2),0));check('Reflectivity, '+name,misfit(trace(c,a,1),exact),.004);
 }
 // Depth output puts the primaries at their depths, and a single bed equals the other methods.
 const c=layered({modelMethod:'reflectivity',nx:5,domain:'Depth',dz:5,freq:20,engineDensity:'Model'},()=>[[900,2000,.09]],2000,1800),a=await run(c);check('Reflectivity in depth',misfit(trace(c,a,2),Float32Array.from({length:c.ns},(_,j)=>.09*f.waveValue(c,(j*5-900)/1000))),.01);
 const q=layered({modelMethod:'reflectivity',nx:101,freq:20,engineDensity:'Model',qFactor:60},()=>[[900,2000,.09]],2000,1800),b=await run(q),k=await run({...q,modelMethod:'oneway'});check('Reflectivity with Q against the one-way method',misfit(trace(q,b,50),trace(q,k,50)),.05);
 const all=layered({modelMethod:'reflectivity',nx:40,ns:601,freq:20,engineDensity:'Model'},x=>[[600+x/4,2000,.3],[900,2600,.4]],3000,1500),one=await run(all),parts=await run(all,{workers:3});check('Reflectivity split over workers',misfit(parts,one),1e-6);
}
if(only==='velocity'||only==='recording'){
 if(only==='velocity')
 // A flat bed imaged with a wrong velocity moves to z·scale in depth, and stays in vertical time.
 for(const [base,mig] of [['oneway','oneway'],['oneway','phaseshift'],['oneway','kirchhoff'],['erm','rtm']])for(const scale of [92,108]){
  const c=layered({modelMethod:'ermmig',engineBase:base,engineMigration:mig,domain:'Depth',nx:61,freq:20,engineDensity:'Model',migVelocity:scale},()=>[[900,2000,.09]],2000,1800),a=trace(c,await run(c),30),at=peak(a);check(mig+' migration, velocity '+scale+' %: depth error, m',Math.abs(at[1]*c.dz-9*scale),5);
  if(mig==='oneway'||mig==='kirchhoff'){const t=layered({modelMethod:'ermmig',engineBase:base,engineMigration:mig,nx:61,freq:20,engineDensity:'Model',migVelocity:scale},()=>[[900,2000,.09]],2000,1800),b=peak(trace(t,await run(t),30));check(mig+' migration, velocity '+scale+' %: time error, ms',Math.abs(b[1]*t.dt-900),4);}
 }
 // Flat layers keep their times and amplitudes at any migration velocity, down to the last one.
 if(only==='velocity')for(const mig of ['oneway','kirchhoff'])for(const migVelocity of [80,115,130]){const o={modelMethod:'ermmig',engineBase:'oneway',engineMigration:mig,nx:41,dx:25,freq:15,ns:450,engineDensity:'Model'},beds=()=>[[150,1500,0],[550,2500,.1],[1000,2500,.12],[1450,3100,.1],[2000,3800,.09]],c=layered({...o,migVelocity},beds,4500,2150),a=trace(c,await run(c),20),b=trace(c,await run({...c,migVelocity:100}),20);check(mig+' migration, flat layers at '+migVelocity+' %',misfit(a,b),migVelocity>120?.08:.05);}
 // A point diffractor focuses best with the true velocity.
 const point=async(o={})=>{const c=config({modelMethod:'ermmig',engineBase:'oneway',engineMigration:'oneway',nx:101,freq:20,domain:'Depth',...o},()=>2000,(x,z)=>Math.abs(x-1000)<11&&Math.abs(z-900)<10?3:2),a=await run(c);return {c,a,p:peak(a)[0]};},right=await point();
 if(only==='velocity'){
 const slow=await point({migVelocity:90}),fast=await point({migVelocity:110});
 check('Diffractor peak at 90 % velocity, share of the true one',slow.p/right.p,.8);check('Diffractor peak at 110 % velocity, share of the true one',fast.p/right.p,.8);
 const {a:same}=await point({migVelocity:100,migSmooth:0,migAngle:60});check('Migration options at their defaults change nothing',misfit(same,right.a),1e-6);
 check('Smoothing a constant velocity changes nothing',misfit((await point({migSmooth:300})).a,right.a),1e-3);
 }else{
 // Aperture, trace interval and noise.
 const narrow=await point({migAngle:20}),width=({a,c})=>{let n=0;const p=peak(a)[0];for(let i=0;i<c.nx;i++)if(peak(a,i*c.ns,(i+1)*c.ns)[0]>p/2)n++;return n;};if(!(width(narrow)>1.5*width(right)))throw Error('A narrow migration aperture must widen the image: '+width(narrow)+' and '+width(right));
 const flat=o=>layered({modelMethod:'ermmig',engineBase:'oneway',engineMigration:'kirchhoff',domain:'Depth',nx:101,freq:20,engineDensity:'Model',...o},()=>[[900,2000,.09]],2000,1800),full=await run(flat()),wide=await run(flat({migAngle:12})),sparse=await run(flat({migAngle:12,migSpacing:20})),coarse=await run(flat({migSpacing:200}));
 check('Trace interval below the alias limit keeps a flat bed',misfit(trace(flat(),sparse,50),trace(flat(),wide,50)),.05);const shallow=(a,c=flat())=>{let s=0;for(let i=20;i<80;i++)for(let j=20;j<120;j++)s+=a[i*c.ns+j]**2;return Math.sqrt(s);};if(!(shallow(coarse)>20*shallow(full)))throw Error('A coarse trace interval must alias');
 const noisy=await run(flat({migNoise:10})),again=await run(flat({migNoise:10}));check('Noise before migration repeats with the seed',misfit(again,noisy),0);if(!(misfit(noisy,full)>.05))throw Error('No noise was added');
 const inside=await run(flat({migRecord:'Survey only'})),amp=(a,i)=>peak(trace(flat(),a,i))[0];check('Survey-only recording weakens the edge',amp(inside,0)/amp(full,0),.65);check('Survey-only recording keeps the centre',Math.abs(amp(inside,50)/amp(full,50)-1),.05);
 }
}
if(only==='angles'){
 // Angle stacks: each bed takes the mean elastic coefficient of the angle range.
 const v=(x,z)=>z<900?2400:3000,rho=(x,z)=>z<900?2.2:2.35,o={nx:41,freq:20,angleStack:'On',angleFrom:20,angleTo:30},exact=[20,22.5,25,27.5,30].reduce((s,a)=>s+f.elasticCoefficients(2400,2400/1.8,2.2,3000,3000/1.8,2.35,a).pp/5,0);
 for(const e of [{modelMethod:'psf'},{modelMethod:'ermmig',engineBase:'oneway',engineMigration:'oneway',domain:'Depth'}]){const near=config({...o,...e,angleStack:'Off'},v,rho),far=config({...o,...e},v,rho),r0=(3000*2.35-2400*2.2)/(3000*2.35+2400*2.2),ratio=peak(await run(far))[0]/peak(await run(near))[0];check('Angle stack, '+e.modelMethod,Math.abs(ratio/(exact/r0)-1),.002);}
 // One inline of a 3D survey equals the same inline of the whole run.
 const w=(x,z,y)=>z<600+y*.3+x*.1?2000:2700;for(const e of [{modelMethod:'psf'},{modelMethod:'oneway'},{modelMethod:'reflectivity'},{modelMethod:'ermmig',engineBase:'oneway',engineMigration:'oneway'}]){const c=config({nx:41,ny:9,ns:301,freq:15,depth:1200,...e},w),a=await run(c),b=await run(c,{row:5});check('One inline of a volume, '+e.modelMethod,misfit(b,a.subarray(5*41*c.ns,6*41*c.ns)),e.modelMethod==='psf'?.02:.01);}
}

// The point response from the survey: ray fans against exact rays, recorded dips against geometry, and sections against the plain response.
import {f,config,layered} from './forward-lib.mjs';
const soft=process.env.SOFT,check=(name,value,limit)=>{if(!(value<=limit)&&!soft)throw Error(name+' '+value+' exceeds '+limit);console.log(name.padEnd(66),value<.01?value.toExponential(1):value.toFixed(3),'(limit '+limit+')')},truth=(name,yes)=>check(name,yes?0:1,0);
const run=async(c,o)=>(await f.engineCompute(c,o)).data,misfit=(a,b)=>{let e=0,q=0;for(let i=0;i<a.length;i++){e+=(a[i]-b[i])**2;q+=b[i]**2}return Math.sqrt(e/q)},trace=(c,a,i)=>a.slice(i*c.ns,(i+1)*c.ns),peak=a=>a.reduce((m,v)=>Math.max(m,Math.abs(v)),0),rad=Math.PI/180;
const S={modelMethod:'psf',psfKernel:'Survey',illSpread:'Split spread',illNear:0,illFar:30000,illMute:1,illExtra:30000,illGap:0,illGapAt:0,illAmp:'As recorded',nx:241,dx:25,ns:501,freq:20,engineDensity:'Model'};
{ // Rays in velocity that grows with depth are arcs of circles.
 const k=.6,v0=2000,c=config({...S},(x,z)=>v0+k*z,()=>2),o=f.engineOptions(c),m=f.engineRayGrid(c,o,0,c.maxDepth);let e=0;for(const a of [-50,-20,10,35]){const z=1800,p=Math.sin(a*rad)/(v0+k*z),exact=(Math.sqrt(1-(p*v0)**2)-Math.sqrt(1-(p*(v0+k*z))**2))/(p*k);e=Math.max(e,Math.abs(f.engineRayUp(m,3000,z,a*rad)-3000-exact))}check('Ray exit in a velocity gradient, m',e,25);
}
{ // Constant velocity: a pair is recorded where simple geometry says so.
 const c=layered({...S,illSpread:'Streamer, trailing left',illNear:200,illFar:3000,illExtra:500,illMute:36},()=>[[900,2000,.1],[1800,2000,.1]],2000,2000),m=f.engineIllumination(c,f.engineOptions(c),0),W=6000;let wrong=0,n=0;
 for(let i=0;i<m.nx;i++)for(let l=2;l<m.nt;l++)for(let d=0;d<m.dips;d++)for(let g=0;g<m.ng;g++){
  const x=i*W/(m.nx-1),z=m.z[i*m.nt+l],hit=(dip,q)=>[[dip-q,dip+q],[dip+q,dip-q]].some(([a,b])=>{if(Math.abs(a)>85||Math.abs(b)>85)return false;const s=x+z*Math.tan(a*rad),r=x+z*Math.tan(b*rad);return s>=-500&&s<=W+500&&s-r>=200&&s-r<=3000}),dip=d*m.step-m.top,q=m.gammas[g],around=[-3.5,0,3.5].flatMap(e=>[-2,0,2].map(h=>hit(dip+e,Math.max(0,q+h))));
  if(!around.every(v=>v===around[0]))continue;n++;if(Math.abs(m.share[((i*m.nt+l)*m.dips+d)*m.ng+g]-(around[0]?1:0))>.1)wrong++}
 check('Recorded pairs that differ from geometry, share of '+n,wrong/n,.005);
}
for(const domain of ['Time','Depth']){ // Everything recorded at vertical incidence is the plain response.
 const beds=x=>[[700+x/8,2000,.1],[1500,2600,-.12]],c=layered({...S,domain,dz:5},beds,3000,2000),a=await run(c),b=await run({...c,psfKernel:'Band-limited'});check('Complete survey against the plain response, '+domain,misfit(a,b),.04);
 const far=layered({...S,domain,dz:5,illMute:40},()=>[[1000,2000,.1]],2000,2000),t=trace(far,await run(far),120);check('Flat bed keeps its amplitude with angles to 40°, '+domain,Math.abs(peak(t)/.1-1),.03);
 // The wavelet of the stack is the mean of w(t cos g).
 const gs=f.engineIllumination(far,f.engineOptions(far),0).gammas,want=Float32Array.from({length:far.ns},(_,j)=>{const s=domain==='Time'?j*.004-1:(j*5-1000)/1000;return .1*gs.reduce((q,g)=>q+f.waveValue(far,s*Math.cos(g*rad)),0)/gs.length});check('Far-offset stretch against the exact stack, '+domain,misfit(t,want),.04);
}
{ // Dips beyond the recorded range vanish, and the others stay.
 const bed=slope=>x=>[[600+x*slope,2000,.1]],o={...S,illExtra:0,illMute:10},level=async slope=>{const c=layered({...o,ns:801},bed(slope),2000,3000),a=await run(c),b=await run({...c,psfKernel:'Band-limited'});return i=>peak(trace(c,a,i))/peak(trace(c,b,i))};
 // A bed that deepens with x sends its normal rays towards +x: 25° at x = 5500 m leaves the line, at 2000 m it does not.
 const q=await level(Math.tan(20*rad));check('Dipping bed inside the line',Math.abs(q(60)-1),.08);check('Dipping bed whose rays leave the line',q(232),.35);
}
{ // A gap weakens shallow beds below it more than deep ones, and balancing restores them.
 const c=layered({...S,illMute:30,illFar:3000,illGap:900,illGapAt:3000},()=>[[500,2000,.1],[1900,2000,.1]],2000,2100),a=await run(c),two=(a,i)=>[peak(trace(c,a,i).slice(80,170)),peak(trace(c,a,i).slice(430,501))],[s,d]=two(a,120),[s0,d0]=two(a,30);check('Shallow bed below a gap',s/s0,.75);truth('Deep bed below a gap keeps more',d/d0>s/s0+.1);
 const e=await run({...c,illGap:400,illAmp:'Balanced'});check('Balanced amplitude below a gap',Math.abs(two(e,120)[1]/two(e,30)[1]-1),.06);
}
{ // Salt bends the rays, so beds below its edges get less light than beds away from it.
 const c=config({...S,domain:'Depth',dz:10,depth:4000,nx:301,illNear:150,illFar:5000,illMute:35,illExtra:2000,illSpread:'Streamer, trailing left'},(x,z)=>x>2500&&x<5000&&z>1200&&z<1200+1300*Math.sin(Math.PI*(x-2500)/2500)+1?4500:z>3600?2900:2300,()=>2.2),m=f.engineIllumination(c,f.engineOptions(c),0),flat=(m.dips-1)/2,deep=x=>m.fold[(Math.round(x/7500*(m.nx-1))*m.nt+m.nt-1)*m.dips+flat]/m.best[m.nt-1];
 const below=Math.min(...[2600,3000,3400,3800,4200,4600].map(deep)),away=deep(6500);console.log('below salt',below.toFixed(2),'away',away.toFixed(2));truth('Salt shadow',below<.7*away);
 const b=f.engineSurveyBasis(c,f.engineOptions(c),{high:60,at:q=>[Math.exp(-(((q-20)/10)**2)),0]},0);console.log('tables',b.n);check('Left out by the common tables',b.left,.05);
 const one=await run(c),parts=await run(c,{workers:3});check('Split over workers',misfit(parts,one),.02);
}
{ // One line of a 3D survey is the same as in the whole survey.
 const c=layered({...S,ny:4,dy:50,nx:81,illFar:2000,illMute:25,illExtra:0},(x,y)=>[[700+x/10+y,2000,.1]],2000,1500),a=await run(c),b=await run(c,{row:2});check('One inline of a 3D survey',misfit(b,a.slice(2*81*c.ns,3*81*c.ns)),1e-6);
}
console.log('Survey illumination passed');

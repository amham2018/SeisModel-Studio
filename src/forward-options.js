// Options of the forward engines: full 1D reflectivity, and how a section is recorded and migrated.

// ---------------------------------------------------------------------------------------------
// Full 1D reflectivity. The upgoing response U above interface k follows from the one below:
//   U = E² (r + U′) / (1 + r U′),   E² = exp(−iωτ) with τ the two-way time of the layer,
// which holds every internal multiple and all transmission losses. Without multiples U = E² (r + (1 − r²) U′).
// A free surface of strength s adds its multiples as U / (1 + s U).
function engineReflectivityPlan(c,o,s,wave,workers){
 const depthOut=c.domain==='Depth',fine=.25/wave.high,out=c.dt/1000,refine=depthOut?1:Math.max(1,Math.ceil(out/fine-1e-6)),dt=depthOut?Math.min(.004,fine):out/refine,record=depthOut?s.tmax*1.02+.05:(c.ns-1)*out,nt=Math.ceil(record/dt)+9,n=engineSize(nt+Math.ceil(2*Math.min(wave.half,2)/dt)),nf=Math.ceil((1.15*wave.high-wave.low)*n*dt);
 let layers=0;for(const u of [0,.25,.5,.75,1])layers=Math.max(layers,engineColumn(c,u*(c.nx-1),(c.ny-1)/2,o.constant).z.length);
 return {o,s,model:'reflectivity',reflectivity:true,dt,nt,n,nf,refine,record,layers,lines:c.ny,parts:workers,grid:{hx:c.dx},notes:[],bytes:(n*32+c.ns*4*64)*workers,seconds:c.nx*c.ny*(layers*nf*1.2e-8+n*Math.log2(n)*6e-9+1e-4)/workers};
}
function engineReflectivityColumn(c,o,x,y){
 const col=engineColumn(c,x,y,o.constant);
 // The other methods leave the seabed reflection out. Here it can be part of the layered response.
 if(o.seabed&&!c.importGrid&&col.z.length){const q=earthColumn(c,x,y),w=q.water||0;if(w>0&&Math.abs(col.z[0]-w)<.02&&!col.r[0]){const [,rho]=earthMaterial(c,q,w+1e-6),a=o.constant?1500:1500*1.03,b=col.v[1]*(o.constant?1:rho);col.r[0]=(b-a)/(b+a);}}
 return col;
}
function engineReflectivityJob(c,p,from,to,progress=()=>{}){
 const {o,dt,nt,n,refine}=p,period=n*dt,eps=Math.log(1e4)/period,wave=engineWavelet(c,o.threshold/4,o.high,eps),lo=Math.max(1,Math.floor(wave.low/4*period)),hi=Math.min(n/2-1,Math.ceil(1.15*wave.high*period)),m=hi-lo+1;
 const ur=new Float64Array(m),ui=new Float64Array(m),wr=new Float64Array(m),wi=new Float64Array(m),re=new Float64Array(n),im=new Float64Array(n),run=engineFFT(n),depthOut=c.domain==='Depth',out=new Float32Array((to-from)*c.ns),f0=c.fxQReference||effectFreq(c),turn=new Float64Array(m);
 for(let k=0;k<m;k++){const w=wave.at((lo+k)/period);wr[k]=w[0];wi[k]=w[1];const f=(lo+k)/period;turn[k]=2*f*Math.log(f/f0);}
 for(let i=from;i<to;i++){
  const col=engineReflectivityColumn(c,o,i%c.nx,Math.floor(i/c.nx));ur.fill(0);ui.fill(0);
  for(let j=col.z.length-1;j>=0;j--){
   const r=col.r[j],tau=2*(col.z[j]-(j?col.z[j-1]:0))/col.v[j],tq=c.qFactor>0?tau/c.qFactor:0,t2=o.transmission?1-r*r:1,step=-2*Math.PI*tau/period,cs=Math.cos(step),sn=Math.sin(step),decay=Math.exp(-eps*tau);let a=0,b=0;
   for(let k=0;k<m;k++){
    // The phasor turns by a fixed angle per frequency and is set anew every 64 steps.
    if(k%64===0){a=Math.cos(step*(lo+k))*decay;b=Math.sin(step*(lo+k))*decay;}
    let x=ur[k],y=ui[k];
    if(o.multiples){const nr=r+x,dr=1+r*x,di=r*y,q=1/(dr*dr+di*di),X=(nr*dr+y*di)*q;y=(y*dr-nr*di)*q;x=X;}else{x=r+t2*x;y*=t2;}
    let g=a,h=b;if(tq){const s=Math.exp(-Math.PI*(lo+k)/period*tq),u=s*Math.cos(turn[k]*tq),v=s*Math.sin(turn[k]*tq);g=a*u-b*v;h=a*v+b*u;}
    ur[k]=x*g-y*h;ui[k]=x*h+y*g;const A=a*cs-b*sn;b=a*sn+b*cs;a=A;
   }
  }
  re.fill(0);im.fill(0);
  for(let k=0;k<m;k++){let x=ur[k],y=ui[k];if(o.surface){const dr=1+o.surface*x,di=o.surface*y,q=1/(dr*dr+di*di),X=(x*dr+y*di)*q;y=(y*dr-x*di)*q;x=X;}const X=x*wr[k]-y*wi[k],Y=x*wi[k]+y*wr[k];re[lo+k]=X;im[lo+k]=Y;re[n-lo-k]=X;im[n-lo-k]=-Y;}
  run(im,re);let trace=new Float32Array(nt);for(let j=0;j<nt;j++)trace[j]=re[j]/period*Math.exp(eps*j*dt);
  trace=engineGains({...c,qFactor:0},trace,nt,dt,p.record);const base=(i-from)*c.ns;
  if(depthOut){const clock=engineClock(col);for(let j=0;j<c.ns;j++)out[base+j]=engineRead(trace,0,nt,clock.time(j*c.dz)/dt);}else for(let j=0;j<c.ns;j++)out[base+j]=trace[j*refine];
  progress((i-from+1)/(to-from));
 }
 return {data:out,from};
}

// ---------------------------------------------------------------------------------------------
// The velocity used for migration may differ from the one that made the data.
const engineOtherVelocity=o=>o.migScale!==1||o.migSmooth>0;
function engineMigrationLine(line,g,o){
 if(!engineOtherVelocity(o))return line;
 return line.migration??=(()=>{const n=g.nx*g.nz,out=new Float32Array(line.slow.length);for(let k=0;k<g.ny;k++){const a=line.slow.subarray(k*n,(k+1)*n).map(v=>v/o.migScale);out.set(o.migSmooth>0?engineSmooth(a,g.nx,g.nz,o.migSmooth/g.hx,o.migSmooth/g.dz):a,k*n);}return {...line,slow:out,hash:undefined,migration:undefined};})();
}
// Velocity and density of columns from..to−1 on the grid of the 3D wave equation. Where the two ends of a cell differ, the cell
// takes the harmonic mean modulus and the mean density, so thin beds keep their time and strength.
let engineGridHeld=null;
function engineGridJob(c,p,from,to){
 // One copy of the model serves a whole run, so dips of a velocity grid are found once per worker.
 const aniso=anisotropic(c);if(aniso&&p.run!==undefined){if(engineGridHeld?.run!==p.run)engineGridHeld={run:p.run,c};c=engineGridHeld.c}
 const relaxation=p.q?elasticRelaxation(p.freq):null,wet=(col,q,v)=>c.importGrid&&!c.importGrid.vsValues?Math.abs(v-1500)<30:!earthShear(c,col,q,v);
 if(p.elastic){
  const m=Object.fromEntries(['c11','c13','c33','c66','c55','rho','rhoz',...(relaxation?['tp','ts']:[]),...(p.tilt?['n55','ax','ay']:[])].map(k=>[k,new Float32Array((to-from)*p.rows*p.nz)])),fit=(v,n)=>Math.max(0,Math.min(n-1,v)),grid=c.importGrid,rock=(q,col)=>{const [e,d]=anisoValues(c,col,q);return [e,d,e]};// Gamma is taken equal to epsilon, as in most shales.
 let o=0;
  for(let i=from;i<to;i++)for(let j=0;j<p.rows;j++,o+=p.nz){
   const x=fit((p.x0+i*p.hx)/c.dx,c.nx),y=c.ny>1?fit((p.y0+j*p.hy)/c.dy,c.ny):0,col=grid?{x,y}:earthColumn(c,x,y);
   volumeElasticColumn(m,o,p.nz,p.hz,z=>{const q=Math.min(p.depth,z),[v,r]=earthMaterial(c,col,q);return [v,grid&&!grid.vsValues&&Math.abs(v-1500)<30?0:firmShear(earthShear(c,col,q,v),v,p.soft),1000*r,...(aniso?rock(q,col):relaxation?[0,0,0]:[]),...(relaxation?wet(col,q,v)?[0,0]:waveQuality(c,col,q,v,p.q):[])]},4,relaxation,p.tilt?z=>{const a=anisoAxis(c,col,Math.min(p.depth,z));return a[0]||a[1]?a.slice(2):null}:null);
  }
  return m;
 }
 const extra=aniso?Object.fromEntries(['eps','delta',...(p.tilt?['ax','ay']:[])].map(k=>[k,new Float32Array((to-from)*p.rows*p.nz)])):{},names=Object.keys(extra),raised=new Float64Array(1),mean=new Float64Array(4);
 const vp=new Float32Array((to-from)*p.rows*p.nz),rho=new Float32Array(vp.length),loss=relaxation&&new Float32Array(vp.length),share=(col,z,v)=>{const q=Math.max(0,Math.min(p.depth,z));if(wet(col,q,v))return 0;const [f,t]=relaxation.factor(waveQuality(c,col,q,v,p.q)[0]);return t/f},fit=(v,n)=>Math.max(0,Math.min(n-1,v));let o=0;
 for(let i=from;i<to;i++)for(let j=0;j<p.rows;j++){
  const x=fit((p.x0+i*p.hx)/c.dx,c.nx),y=c.ny>1?fit((p.y0+j*p.hy)/c.dy,c.ny):0,col=c.importGrid?{x,y}:earthColumn(c,x,y),at=z=>{const q=Math.max(0,Math.min(p.depth,z)),m=earthMaterial(c,col,q);return aniso?[m[0],m[1],...anisoAxis(c,col,q)]:m};let a=at(-.5*p.hz);
  for(let k=0;k<p.nz;k++,o++){
   const b=at((k+.5)*p.hz),same=a[0]===b[0]&&a[1]===b[1]&&a[2]===b[2]&&a[3]===b[3],n=same?1:6;let soft=0,mass=0,lost=0;mean.fill(0);for(let q=0;q<n;q++){const z=(k+(q+.5)/n-.5)*p.hz,m=at(z),[v,r]=m;soft+=1/(r*v*v);if(loss)lost+=share(col,z,v)/(r*v*v);mass+=r;for(let e=0;e<names.length;e++)mean[e]+=m[2+e]/n}
   rho[o]=mass/n;vp[o]=n/Math.sqrt(soft*mass);if(loss)loss[o]=lost/soft;a=b;
   // The acoustic equations need epsilon no smaller than delta.
   if(aniso){if(mean[0]<mean[1]-1e-6)raised[0]++;mean[0]=Math.max(mean[0],mean[1]);for(let e=0;e<names.length;e++)extra[names[e]][o]=mean[e]}
  }
 }
 return {vp,rho,...(loss?{loss}:{}),...(aniso?{...extra,raised}:{})};
}
// Depth that the latest reflections reach with the migration velocity. A higher velocity carries them into deeper, faster layers.
function engineReach(c,o,s){
 if(!engineOtherVelocity(o))return s.depth;let depth=s.depth;const nx=Math.min(c.nx,49),ny=Math.min(c.ny,5);
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const clock=engineClock(engineColumn(c,x*(c.nx-1)/Math.max(1,nx-1),y*(c.ny-1)/Math.max(1,ny-1),o.constant));depth=Math.max(depth,clock.depth(clock.time(s.depth)*o.migScale));}
 return o.migSmooth>0?Math.min(depth+o.migSmooth/2,depth*1.15):depth;
}
// Vertical two-way time to depth and back in one column of a slowness grid.
function engineSlowClock(slow,base,nz,dz){
 const t=new Float64Array(nz+1);for(let k=0;k<nz;k++)t[k+1]=t[k]+2*dz*slow[base+k];
 return {time:z=>{const k=Math.max(0,Math.min(nz-1,Math.floor(z/dz)));return t[k]+(z/dz-k)*(t[k+1]-t[k]);},depth:s=>{let a=0,b=nz-1;while(a<b){const m=(a+b+1)>>1;if(t[m]<=s)a=m;else b=m-1;}return dz*(a+(s-t[a])/(t[a+1]-t[a]));}};
}
// What the survey records before migration: noise, a trace interval, and traces inside the survey only.
// Skipped traces are zero and the others weigh more, so amplitudes stay and the image aliases as in practice.
function engineRecord(c,p,data,y){
 const {o,g,dt,nt}=p;if(!(o.noise>0||o.spacing>g.hx||o.inside))return data;
 const at=engineNodes(c,p),W=(c.nx-1)*c.dx,H=(c.ny-1)*c.dy,keep=new Set(),x0=g.x0;
 if(o.noise>0){
  let peak=0,sum=0,s=((c.seed||0)*7919+y*104729+12345)>>>0;for(const v of data)peak=Math.max(peak,Math.abs(v));const rnd=()=>{s=Math.imul(s^(s>>>15),s|1);s^=s+Math.imul(s^(s>>>7),s|61);return ((s^(s>>>14))>>>0)/4294967296;};let state=s;const next=()=>{state=(state+0x6D2B79F5)>>>0;s=state;return rnd();};
  const wave=engineWavelet(c,o.threshold,o.high),noise=new Float32Array(data.length);for(let i=0;i<noise.length;i++)noise[i]=Math.sqrt(-2*Math.log(Math.max(1e-9,next())))*Math.cos(2*Math.PI*next());
  engineShape(noise,nt,dt,f=>{const w=wave.at(f);return [Math.hypot(w[0],w[1]),0];});for(const v of noise)sum+=v*v;const k=o.noise*peak/Math.sqrt(sum/noise.length||1);for(let i=0;i<data.length;i++)data[i]+=k*noise[i];
 }
 const gain=o.spacing>g.hx?o.spacing/g.hx:1;if(gain>1)for(let k=Math.floor(x0/o.spacing);k*o.spacing<=x0+g.nx*g.hx;k++)keep.add(Math.round((k*o.spacing-x0)/g.hx));
 at.forEach((node,i)=>{const x=node%g.nx,X=x0+x*g.hx,Y=o.volume?(Math.floor(node/g.nx)-g.top)*g.hy:0,off=gain>1&&!keep.has(x)||o.inside&&(X<-1e-6||X>W+1e-6||Y<-1e-6||Y>H+1e-6);if(off)data.fill(0,i*nt,(i+1)*nt);else if(gain>1)for(let j=i*nt;j<(i+1)*nt;j++)data[j]*=gain;});
 return data;
}

// Plans and jobs of the forward engines. Every job is a pure function of its message, so the same
// code runs in workers, on the main thread and in Node.
const engineNames={reflectivity:'Full 1D reflectivity',elastic:'Elastic layered response',psf:'Adaptive PSF',kirchhoff:'Zero-offset Kirchhoff',erm:'Acoustic exploding reflector',oneway:'One-way wave equation',ermmig:'Exploding reflector + migration'};
const engineUnmigrated=(m,c)=>m==='kirchhoff'||m==='erm'||m==='oneway'||m==='elastic'&&c?.elDiffraction==='Unmigrated';
const engineLevels={Fast:{threshold:.05,lateral:1.6,vertical:.42,ratio:1.3,period:1.08,table:1.6,velocities:1.18},Balanced:{threshold:.02,lateral:1.2,vertical:.36,ratio:1.2,period:1.2,table:1,velocities:1.1},Accurate:{threshold:.005,lateral:1,vertical:.3,ratio:1.1,period:1.5,table:.6,velocities:1.06}};

// Settings of a model configuration, with automatic values for anything left at zero.
function engineOptions(c){
 const a=engineLevels[c.engineAccuracy]||engineLevels.Balanced;
 const own={};if(c.engineThreshold>0)own.threshold=c.engineThreshold/100;if(c.engineLateral>0)own.lateral=c.engineLateral;if(c.engineVertical>0)own.vertical=c.engineVertical;if(c.enginePeriod>0)own.period=1+c.enginePeriod/100;
 return {method:c.modelMethod,...a,...own,stations:c.engineStations||0,points:c.enginePoints||0,courant:(c.engineCourant||0)/100,refRatio:c.engineRatio>0?1+c.engineRatio/100:c.modelMethod==='psf'?a.velocities:a.ratio,high:c.engineHigh||0,angle:c.engineAngle||60,constant:c.engineDensity!=='Model',smooth:c.engineSmooth||0,pad:c.enginePad??600,order:Number(c.engineOrder)||8,pml:Number(c.enginePML)||20,
  kernel:{'Gaussian':'gaussian','Modelled':'modelled','Loaded':'loaded','Survey':'survey'}[c.psfKernel]||'aperture',tilt:c.psfTilt||0,edge:c.psfEdge==='Survey edges',blur:c.psfBlur||0,size:c.psfSize||6,lit:c.modelMethod==='psf'&&c.psfKernel==='Survey'?{spread:c.illSpread||'Streamer, trailing left',near:c.illNear??150,far:c.illFar??6000,extra:c.illExtra??3000,gap:c.illGap||0,at:c.illGapAt||0,balanced:c.illAmp==='Balanced',angles:c.angleStack&&c.angleStack!=='Off'?[c.angleFrom||0,Math.max(c.angleFrom||0,c.angleTo||0)]:[0,c.illMute??40]}:null,
  multiples:c.rfMultiples!=='None',transmission:c.rfTransmission!=='Off',surface:(c.rfSurface||0)/100,seabed:c.rfSeabed==='On',wave:c.elWave||'PP',axis:c.elTime||'PP',conversions:c.elConversions!=='Off',scatter:c.modelMethod==='elastic'&&c.elDiffraction&&c.elDiffraction!=='Off'?c.elDiffraction:null,stack:c.angleStack||'Off',from:c.angleFrom||0,to:Math.max(c.angleFrom||0,c.angleTo||0),level:c.engineAccuracy||'Balanced',
  migScale:(c.migVelocity||100)/100,migSmooth:c.migSmooth||0,migAngle:c.migAngle||0,spacing:c.migSpacing||0,noise:(c.migNoise||0)/100,inside:c.migRecord==='Survey only',oblique:c.kirOblique!=='Off',spread:c.kirSpread==='Point source',base:c.engineBase||'oneway',migration:c.engineMigration||'oneway',volume:c.engineDims==='Full 3D'&&c.ny>1,damping:1,compiled:c.engineCompiled!==false,backend:c.engineBackend||'Automatic'};
}
// Velocity range, vertical times and depth, sampled across the survey.
function engineSurvey(c,o){
 const cache=engineSurvey.cache??=new WeakMap();if(cache.has(c))return cache.get(c);
 const nx=Math.min(c.nx,c.ny>1?24:97),ny=Math.min(c.ny,9),depth=c.importGrid?(c.importGrid.nz-1)*c.importGrid.dz:c.maxDepth;let vmin=Infinity,vmax=0,tmax=0,vtop=Infinity,smooth=0;
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const col=engineColumn(c,x*(c.nx-1)/Math.max(1,nx-1),y*(c.ny-1)/Math.max(1,ny-1),o.constant);for(const v of col.v){if(!(v>0&&Number.isFinite(v)))throw Error('Velocities must be positive and finite.');vmin=Math.min(vmin,v);vmax=Math.max(vmax,v);}vtop=Math.min(vtop,col.v[0]);tmax=Math.max(tmax,engineClock(col).time(depth));}
 const out={vmin,vmax,tmax,vtop,depth};cache.set(c,out);return out;
}
function enginePlan(c,o=engineOptions(c),workers=1){
 const s=o.survey||engineSurvey(c,o),wave=engineWavelet(c,o.threshold,o.high),W=(c.nx-1)*c.dx,sin=Math.sin((o.method==='ermmig'?Math.max(o.angle,o.migAngle):o.angle)*Math.PI/180),depthOut=c.domain==='Depth',notes=[];
 if(!(o.angle>=10&&o.angle<=80))throw Error('Aperture angle must be 10–80°.');
 if(engineUnmigrated(o.method,{elDiffraction:o.scatter})&&depthOut)throw Error('An unmigrated zero-offset section has no depth axis. Set the output domain to Time, or choose Exploding reflector + migration.');
 if(o.method==='elastic')return engineElasticPlan(c,o,s,wave,workers);
 if(o.method==='reflectivity')return engineReflectivityPlan(c,o,s,wave,workers);
 const slowest=o.method==='ermmig'?s.vmin*Math.min(1,o.migScale):s.vmin,fastest=o.method==='ermmig'?s.vmax*Math.max(1,o.migScale):s.vmax;
 const refine=(step,target,max=64)=>Math.min(max,Math.max(1,Math.ceil(step/target-1e-6)));
 if(o.method==='psf'){
  // Rays stay in the plane of a line, so every inline is a run of its own.
  const wide=c.ny>1&&!o.lit;
  if(o.kernel==='modelled'||o.kernel==='loaded')if(!depthOut)throw Error('Modelled and loaded PSFs work in depth. Set the output domain to Depth.');
  const target=s.vmin/(4*wave.high*sin)*o.lateral,dv=depthOut?c.dz:c.dt/1000,rv=refine(dv,depthOut?o.vertical*s.vmin/(2*wave.high):o.vertical/wave.high,16);let rx=refine(c.dx,target,32),ry=wide?refine(c.dy,target,32):1;
  const lambda=(s.vmin+s.vmax)/2/(2*effectFreq(c)),halo=Math.min(W+c.dx,o.size*lambda/2+c.dx),nv=(c.ns-1)*rv+1,padv=Math.ceil(Math.min(depthOut?engineTail(c,wave,s.vmax*1.0001,halo)/(dv/rv):wave.half/(dv/rv),(c.ns-1)*rv/2+64)),Nv=engineSize(nv+2*padv),band=engineBandCells(depthOut,s.vmin,wave.high,Nv,dv/rv),budget=6e6,wait={Fast:45,Accurate:1500}[o.level]||100,speeds=Math.ceil(Math.log(s.vmax/s.vmin)/Math.log(o.refRatio))+1;let bx,by,cells,hurried=false;
  for(;;){
   // Of the transform sizes that fit the budget, take the one that finishes first on these workers.
   const px=Math.ceil(halo*rx/c.dx),py=wide?Math.ceil(halo*ry/c.dy):0,sizes=(n,r,p)=>{const all=[];for(let m=engineSize(2*p+1);m<=65536;m*=2){const q=Math.min(n,Math.floor((m-2*p-1)/r)+1);if(q<1)continue;all.push([m,q]);if(q===n)break;}return all;};let best=Infinity,least=Infinity;
   for(const [mx,qx] of sizes(c.nx,rx,px))for(const [my,qy] of wide?sizes(c.ny,ry,py):[[1,1]]){const size=mx*my*band;least=Math.min(least,size);if(size>budget)continue;const cost=Math.ceil(Math.ceil(c.nx/qx)*Math.ceil(c.ny/qy)/workers)*mx*my*Math.log2(mx*my*Nv);if(cost<best*.98){best=cost;bx=qx;by=qy;cells=size;}}
   // A volume also has a time budget. Fewer columns between the traces shorten the run.
   const slow=wide&&best<Infinity&&(rx>1||ry>1)&&cells*speeds*2.1e-7*Math.ceil(Math.ceil(c.nx/bx)*Math.ceil(c.ny/by)/workers)>wait;hurried||=slow;
   if(best<Infinity&&!slow)break;if(rx===1&&ry===1)throw Error('The PSF patches do not fit in memory. Lower the maximum frequency or the kernel half-width.');
   if(rx>1&&rx/c.dx>=ry/c.dy||ry===1)rx--;else ry--;
  }
  const clean=Math.asin(Math.min(1,s.vmin/(4*effectFreq(c)*Math.max(c.dx/rx,wide?c.dy/ry:0))))*180/Math.PI;if(clean<o.angle)notes.push('Lateral sampling was reduced to '+(hurried?'finish in minutes. Accurate takes longer and samples more finely':'fit memory')+'. Dips above '+Math.floor(clean)+'° in the slowest layer may alias.');
  const patches=[];if(!wide)by=1;for(let y=0;y<c.ny;y+=by)for(let x=0;x<c.nx;x+=bx)patches.push({ix0:x,ix1:Math.min(c.nx,x+bx),iy0:y,iy1:Math.min(c.ny,y+by),rx,ry,rv,halo,vmin:s.vmin,vmax:s.vmax*1.0001,tmax:s.tmax});
  return {o,s,patches,bytes:(cells*16+Math.min(1.5e8,cells*8*(Math.ceil(Math.log(s.vmax/s.vmin)/Math.log(o.refRatio))+2)))*Math.min(workers,patches.length),seconds:(o.lit?.4*c.ny/workers:0)+cells*(Math.ceil(Math.log(s.vmax/s.vmin)/Math.log(o.refRatio))+1)*(o.lit?5:1)*2.1e-7*Math.ceil(patches.length/workers),notes,grid:{hx:c.dx/rx,hy:wide?c.dy/ry:0,dv:dv/rv}};
 }
 // Zero-offset engines share one fine grid, so that all methods see the same reflectors.
 const migrated=o.method==='ermmig',model=migrated?o.base:o.method,record=migrated?s.tmax*1.12+Math.min(wave.half,.5):Math.min((c.ns-1)*c.dt/1000,Math.ceil((s.tmax/Math.cos(o.angle*Math.PI/180)+.3)*1000/c.dt)*c.dt/1000),m=refine(c.dx,(s.vside||slowest)/(4*wave.high*sin)*o.lateral,64);
 let dz=o.vertical*slowest/(2*wave.high);if(depthOut)dz=c.dz>dz?c.dz/Math.ceil(c.dz/dz):c.dz*Math.floor(dz/c.dz);
 const hx=c.dx/m,depth=Math.min(depthOut||!migrated?s.depth:engineReach(c,o,s),fastest*record/2),needX=Math.round(W/hx)+1+2*Math.ceil(o.pad/hx),power=model==='oneway'||migrated&&o.migration!=='kirchhoff'&&o.migration!=='rtm';
 const nx=power?engineSize(needX):needX,left=Math.floor((nx-Math.round(W/hx)-1)/2),nz=Math.ceil(depth/dz)+7;let my=1,ny=1,top=0;
 if(o.volume){if(model!=='oneway'||migrated&&o.migration!=='oneway')throw Error('Full 3D propagation is available for the one-way wave equation. Choose Each inline for the other engines.');my=refine(c.dy,s.vmin/(4*wave.high*sin)*o.lateral,64);ny=engineSize((c.ny-1)*my+1+2*Math.ceil(Math.min(o.pad,300)*my/c.dy));top=Math.floor((ny-(c.ny-1)*my-1)/2);}
 const g={nx,nz,hx,dz,dx:c.dx,x0:-left*hx,m,ny,hy:c.dy/my,my,left,top},period=record*o.period+(migrated?wave.half:0),nf=Math.ceil((1.15*wave.high-wave.low)*period),lines=o.volume?1:c.ny;
 const dt=migrated?Math.min(.0035,.22/wave.high):c.dt/1000/refine(c.dt/1000,.25/wave.high,16),nt=Math.round(record/dt)+1;
 const parts=o.volume?workers:Math.max(1,Math.ceil(workers/lines)),stations=20;
 const table={tableStep:Math.max(hx,Math.min(40,20*o.table)),stationStep:o.stations||Math.max(c.dx,100*o.table)};
 let erm=null,bytes=nx*ny*nz*4*(model==='oneway'||migrated&&power?o.volume?11:8:4),seconds=0,work=0;
 const speed={oneway:5.2e7,fd:1.6e8,sum:9e6},tables=(W+2*o.pad)/table.stationStep*nx*nz*4e-7;
 if(model==='erm'||migrated&&o.migration==='rtm'){erm=engineERMPlan(g,{...o,vmin:slowest*.999,vmax:fastest*1.001},wave,record,migrated?dt*1000:c.dt);if(erm.cells>2.4e7)throw Error('The finite-difference grid needs '+(erm.cells/1e6).toFixed(0)+' million cells. Limit the maximum frequency, or use the one-way engine.');bytes=Math.max(bytes,erm.cells*36);}
 const planes=Math.log2(nx*ny)*nx*ny*.45*nz*nf*3;
 if(model==='oneway')seconds+=planes/speed.oneway/14/(parts);if(model==='erm')seconds+=erm.work/speed.fd*(o.order===8?1:3);
 const traces=migrated?nx:c.nx;if(model==='kirchhoff')seconds+=tables+traces*nx*24/speed.sum/parts;
 if(migrated)seconds+=o.migration==='rtm'?erm.work/speed.fd:o.migration==='kirchhoff'?tables+c.nx*nx*(depthOut?c.ns:s.tmax*250)/speed.sum/parts:planes/speed.oneway/14/parts;
 return {o,s,g,record,period,nf,dt,nt,lines,parts,erm,table,migrated,model,power,bytes:bytes*Math.min(workers,lines*parts),seconds:seconds*lines/Math.min(workers,lines),notes};
}

// Damping of the one-way engine, in 1/s. Energy that wraps around the period arrives 60 times weaker.
const engineDamping=p=>Math.log(60)/p.period;
// Traveltimes depend on the slowness grid and its geometry only, so the key is a hash of every sample.
// A change of reflectivity, density, wavelet or gain keeps the tables. Any change of velocity rebuilds them.
function engineBackgroundKey(line,p){
 if(!line.hash){const v=new Uint32Array(line.slow.buffer,line.slow.byteOffset,line.slow.length);let a=2166136261,b=5381;for(let i=0;i<v.length;i++){a=Math.imul(a^v[i],16777619);b=Math.imul(b,33)+(v[i]^(v[i]>>>15))|0;}line.hash=(a>>>0)+'.'+(b>>>0);}
 const {nx,nz,hx,dz,x0}=p.g;return JSON.stringify([line.hash,nx,nz,hx,dz,x0,p.table]);
}
const engineCache={lines:new Map(),tables:new Map(),hits:0,misses:0,limit:3e8,
 clear(){this.lines.clear();this.tables.clear();this.hits=this.misses=0;},
 get(map,key,make){if(map.has(key)){const v=map.get(key);map.delete(key);map.set(key,v);this.hits++;return v;}this.misses++;const v=make();map.set(key,v);let size=0;for(const a of map.values())size+=a.bytes;for(const [k,a] of map){if(size<=this.limit||map.size===1)break;size-=a.bytes;map.delete(k);}return v;}};

function engineLineFor(c,p,y,scatter=null){
 // Lines are kept for one configuration object, which is one run.
 const {o,g}=p,key=JSON.stringify([y,g,o.constant,o.smooth,scatter]),lines=engineCache.lines;if(lines.owner!==c){lines.clear();lines.owner=c;}
 return engineCache.get(lines,key,()=>{
  if(g.ny===1){const line=engineLine(c,{...o,scatter},g,y);line.bytes=g.nx*g.nz*12;return line;}
  const n=g.nx*g.nz,out={slow:new Float32Array(n*g.ny),ref:new Float32Array(n*g.ny),tan:new Float32Array(n*g.ny),tanY:new Float32Array(n*g.ny),events:[],bytes:n*g.ny*16};
  for(let k=0;k<g.ny;k++){const l=engineLine(c,o,g,Math.max(0,Math.min(c.ny-1,(k-g.top)/g.my)));out.slow.set(l.slow,k*n);out.ref.set(l.ref,k*n);out.tan.set(l.tan,k*n);}
  for(let x=0;x<g.nx;x++){const a=new Float32Array(g.ny*g.nz);for(let k=0;k<g.ny;k++)a.set(out.ref.subarray(k*n+x*g.nz,k*n+(x+1)*g.nz),k*g.nz);const t=engineDip(a,g.ny,g.nz,g.hy,g.dz);for(let k=0;k<g.ny;k++)out.tanY.set(t.subarray(k*g.nz,(k+1)*g.nz),k*n+x*g.nz);}
  return out;
 });
}
// Surface nodes to record: survey bins, or every node away from the absorbing strips before migration.
function engineNodes(c,p){
 const {g}=p,at=[];
 if(!p.migrated){for(let y=0;y<(p.o.volume?c.ny:1);y++)for(let x=0;x<c.nx;x++)at.push((g.top+y*g.my)*g.nx+g.left+x*g.m);return at;}
 const edge=Math.ceil(g.nx*.04);for(let y=0;y<g.ny;y++)for(let x=edge;x<g.nx-edge;x++)at.push(y*g.nx+x);return at;
}
const engineSpan=(n,part,parts)=>[Math.floor(n*part/parts),Math.floor(n*(part+1)/parts)];

// Stage one: zero-offset traces. kirchhoff returns its own nodes; the others return partial sums.
function engineModelJob(c,p,y,part,progress){
 const {o,g,dt,nt}=p,line=engineLineFor(c,p,y),wave=engineWavelet(c,o.threshold,o.high,p.model==='oneway'?engineDamping(p):0),at=engineNodes(c,p);
 if(p.model==='oneway'){
  const op=engineOneWay(line,g,o);
  // Decimated output: only bins and output samples are evaluated.
  return {traces:engineOneWayModel(op,wave,{period:p.period,eps:engineDamping(p),at,nt,dt,part,parts:p.parts},g,progress)};
 }
 const [from,to]=engineSpan(at.length,part,p.parts),mine=at.slice(from,to),xs=mine.map(i=>g.x0+(i%g.nx)*g.hx);
 if(p.model==='kirchhoff'){
  const tables=engineTablesFor(c,p,y,line,xs[0],xs.at(-1)),pad=Math.ceil(Math.min(1,wave.half)/dt)+8,n=nt+2*pad,data=new Float32Array(mine.length*n),s=engineScatterers(line,g,tables);
  // Extra samples at both ends keep the wavelet tails of events just outside the record.
  const shifted=new Float32Array(mine.length*(nt+pad));engineKirchhoff(tables,s,g,{...o,reach:6,spreadReference:2000*p.s.vmin},xs,nt+pad,dt,shifted,false,progress);
  for(let i=0;i<mine.length;i++)data.set(shifted.subarray(i*(nt+pad),(i+1)*(nt+pad)),i*n+pad);
  engineShape(data,n,dt,f=>{const [a,b]=engineHalf(f),w=wave.at(f);return [a*w[0]-b*w[1],a*w[1]+b*w[0]];});
  const traces=new Float32Array(mine.length*nt);for(let i=0;i<mine.length;i++)traces.set(data.subarray(i*n+pad,i*n+pad+nt),i*nt);
  return {traces,from};
 }
 if(part)return {traces:new Float32Array(0),from:0};
 const e=p.erm,all=at.map(i=>g.x0+(i%g.nx)*g.hx),{vp,rho}=engineHalfVelocity(line,g,e,g.x0),reflect=engineERMSource(c,o,line,g,e),signature=Float32Array.from({length:e.nt},(_,t)=>{const s=(t+.5-e.lead)*e.dt;return Math.abs(s)>wave.half?0:waveValue(c,s);});
 const r=waveSolve(e,vp,rho,{reflect,receiverZ:0,receivers:all.map(x=>({x:Math.max(0,Math.min(e.nx-1,(x-g.x0)/e.h)),z:0})),signature,order:o.order,compiled:o.compiled!==false},progress);
 return {traces:engineResample(r.traces,e.ns,e.sample/1000,nt,dt),from:0,cells:e.cells};
}
// Reflectivity on the finite-difference grid, from the layer boundaries of each column. A sheet of
// monopoles radiates R·cos(dip), so each boundary is divided by the cosine of its dip.
function engineERMSource(c,o,line,g,e){
 const out=new Float32Array(e.nx*e.nz);
 for(let i=0;i<e.nx;i++){const a=i*e.h/g.hx,k=Math.floor(a+1e-6),w=a-k<1e-4||k+1>=g.nx?0:a-k;for(const [q,f] of w?[[k,1-w],[k+1,w]]:[[Math.min(k,g.nx-1),1]]){const col=line.events[q];for(let b=0;b<col.z.length;b++){const z=col.z[b]/e.h;if(col.r[b]&&z<e.nz-5)engineSplat(out,i*e.nz,e.nz,z,f*col.r[b]*Math.hypot(1,line.tan[q*g.nz+Math.min(g.nz-1,Math.round(col.z[b]/g.dz))]));}}}
 return out;
}
function engineResample(a,ns,ds,nt,dt){
 if(ns===nt&&Math.abs(ds-dt)<1e-12)return a;const n=a.length/ns,out=new Float32Array(n*nt);for(let i=0;i<n;i++)for(let j=0;j<nt;j++)out[i*nt+j]=engineRead(a,i*ns,ns,j*dt/ds);return out;
}
function engineTablesFor(c,p,y,line,from,to){return engineCache.get(engineCache.tables,JSON.stringify([engineBackgroundKey(line,p),from,to]),()=>engineTables(line,p.g,p.table,from-1,to+1));}

// Q, divergence and decay act on the finished traces. Q is a time-varying filter: each smooth time
// window is filtered with its own t* = t/Q, so filters blend from one time to the next.
function engineGains(c,data,nt,dt,tend){
 if(c.divergence||c.gainDecay)for(let i=0;i<data.length;i+=nt)for(let j=0;j<nt;j++)data[i+j]*=(1+j*dt/(c.fxSpreadTime||.3))**-(c.divergence||0)*(1-(c.gainDecay||0)/100*Math.min(1,j*dt/tend));
 if(!(c.qFactor>0))return data;
 const levels=9,span=(nt-1)*dt/(levels-1),sum=new Float32Array(data.length),f0=c.fxQReference||effectFreq(c);
 for(let k=0;k<levels;k++){const s=k*span/c.qFactor,part=new Float32Array(data.length);for(let i=0;i<data.length;i+=nt)for(let j=0;j<nt;j++){const w=1-Math.abs(j*dt/span-k);if(w>0)part[i+j]=w*data[i+j];}
  if(k)engineShape(part,nt,dt,f=>{const g=Math.exp(-Math.PI*f*s),a=2*f*s*Math.log(f/f0);return [g*Math.cos(a),g*Math.sin(a)];},false,nt>>1);for(let i=0;i<sum.length;i++)sum[i]+=part[i];}
 return sum;
}

// Stage two: migration of the traces with the velocity that modelled them.
// The wave step of reverse time migration can run elsewhere: prepare returns its input, and image is its result.
function engineMigrateJob(c,p,y,part,data,progress,{prepare=false,image:ready=null}={}){
 const {g,dt,nt}=p,o=p.o.migAngle?{...p.o,angle:p.o.migAngle}:p.o,line=engineMigrationLine(engineLineFor(c,p,y),g,o),other=engineOtherVelocity(o),vtop=p.s.vtop*o.migScale,clockOf=other?(i,b=0)=>engineSlowClock(line.slow,((g.top+b*g.my)*(o.volume?g.nx:0)+g.left+i*g.m)*g.nz,g.nz,g.dz):null,wave=engineWavelet(c,o.threshold,o.high),at=engineNodes(c,p),xs=at.map(i=>g.x0+(i%g.nx)*g.hx),depthOut=c.domain==='Depth';
 if(o.migration==='kirchhoff'){
  const [from,to]=engineSpan(c.nx,part,p.parts),images=Array.from({length:to-from},(_,i)=>(from+i)*c.dx),v0=vtop;let arrival,fit=null,nz=c.ns,dz=depthOut?c.dz:c.dt/1000;
  if(depthOut){const t=engineTablesFor(c,p,y,line,xs[0],xs.at(-1));arrival=(x,X,z,q)=>engineArrival(t,x,X,z,q);const at=engineVertical(t,line,g);fit=new Float32Array(images.length*nz);images.forEach((x,i)=>{for(let j=1;j<nz;j++)fit[i*nz+j]=at(x,Math.min(j*dz,(g.nz-1)*g.dz));});}
  else{ // Time migration: straight rays with the rms velocity above each image point.
   const rms=images.map((x,i)=>{const clock=clockOf?clockOf(from+i):engineClock(engineColumn(c,x/c.dx,y,o.constant)),a=new Float32Array(nz);let s=0,last=0;for(let j=1;j<nz;j++){const z=clock.depth(j*dz),v=2*(z-last)/dz;s+=v*v*dz;last=z;a[j]=s/(j*dz);}return a;});let i=0,known=NaN;
   arrival=(x,X,t0,q)=>{if(X!==known){known=X;i=Math.round((X-images[0])/c.dx);}const v2=rms[i][Math.round(t0/dz)],h=X-x,a=t0/2,T=Math.sqrt(a*a+h*h/v2);q[0]=T;q[1]=v2*T;q[8]=-h/(v2*T);};
   // The emergence angle of a straight ray: sin θ = h/(v·T).
   const inner=arrival;arrival=(x,X,t0,q)=>{inner(x,X,t0,q);const v2=q[1]/q[0];q[8]*=Math.sqrt(v2);};
  }
  return {image:engineKirchhoffMigrate(o,data,xs,g.hx,nt,dt,images,nz,dz,arrival,depthOut?v0:1,fit,progress),from};
 }
 if(o.migration==='rtm'){
  if(part)return {image:null};
  const e=p.erm;if(ready)return {image:engineBins(c,p,y,ready,e.nx,e.nz,e.h,i=>-g.x0/e.h+i*c.dx/e.h,clockOf)};
  const nx=e.nx,series=new Float32Array(nx*e.ns),{vp,rho}=engineHalfVelocity(line,g,e,g.x0),n=at.length;
  // A row of monopoles radiates 1/cos θ. Removing it in wavenumber keeps dipping amplitudes.
  const flat=engineDispersion(engineCosine(data,n,nt,g.hx,dt,vtop,o.angle),nt,dt,e.dt,wave.high*1.2),first=(xs[0]-g.x0)/e.h,ratio=e.h/g.hx,row=new Float32Array(n);
  for(let j=0;j<e.ns;j++){const t=j*e.sample/1000/dt,k=Math.min(nt-1,Math.round(t));for(let i=0;i<n;i++)row[i]=flat[i*nt+k];for(let i=0;i<nx;i++){const x=(i-first)*ratio;if(x>=0&&x<=n-1)series[i*e.ns+j]=engineRead(row,0,n,x);}}
  if(prepare)return {series,vp,rho};
  const r=waveSolve({...e,lead:0,nt:(e.ns-1)*e.every},vp,rho,{inject:series,receiverZ:0,order:o.order,compiled:o.compiled!==false},progress);
  return {image:engineBins(c,p,y,r.image,e.nx,e.nz,e.h,i=>-g.x0/e.h+i*c.dx/e.h,clockOf)};
 }
 // Phase shift with a laterally averaged velocity, or PSPI with the full velocity.
 let used=line;if(o.migration==='phaseshift'){const slow=new Float32Array(line.slow.length),columns=g.nx*g.ny,lo=g.left,hi=g.left+(c.nx-1)*g.m;for(let k=0;k<g.nz;k++){let s=0,n=0;for(let i=lo;i<=hi;i++){s+=line.slow[i*g.nz+k];n++;}s/=n;for(let i=0;i<columns;i++)slow[i*g.nz+k]=s;}used={...line,slow};}
 const op=engineOneWay(used,g,o),image=engineOneWayAdjoint(op,wave,{period:p.period,eps:0,at,nt,dt,part,parts:p.parts,apply:false},g,data,true,progress);
 return {image:engineBins(c,p,y,image,g.nx,g.nz,g.dz,i=>g.left+i*g.m,clockOf),sum:true};
}
// Multiply by cos θ = √(1 − (v·kx/2f)²).
function engineCosine(data,n,nt,hx,dt,v,angle){
 const X=engineSize(n*1.2),T=engineSize(nt*1.2),re=new Float64Array(X*T),im=new Float64Array(X*T),top=Math.sin(Math.min(85,angle+10)*Math.PI/180);for(let i=0;i<n;i++)re.set(data.subarray(i*nt,(i+1)*nt),i*T);engineFFTn(re,im,[X,T]);
 for(let i=0;i<X;i++)for(let k=0;k<T;k++){const f=Math.abs(k<=T/2?k:k-T)/(T*dt),kx=Math.abs(i<=X/2?i:i-X)/(X*hx),s=f?v*kx/(2*f):2,w=s<top?Math.sqrt(1-s*s):0;re[i*T+k]*=w;im[i*T+k]*=w;}
 engineFFTn(im,re,[X,T]);const out=new Float32Array(n*nt);for(let i=0;i<n;i++)for(let j=0;j<nt;j++)out[i*nt+j]=re[i*T+j]/X/T;return out;
}
// Image at survey bins, in depth or stretched to vertical two-way time.
function engineBins(c,p,y,image,nx,nz,dz,node,clockOf=null){
 const depthOut=c.domain==='Depth',rows=p.o.volume?c.ny:1,out=new Float32Array(c.nx*rows*c.ns);
 for(let b=0;b<rows;b++)for(let i=0;i<c.nx;i++){
  const x=node(i),k=Math.round(x),base=((p.g.top+b*p.g.my)*(p.o.volume?nx:0)+k)*nz,row=(b*c.nx+i)*c.ns,clock=depthOut?null:clockOf?clockOf(i,b):engineClock(engineColumn(c,i,p.o.volume?b:y,p.o.constant)),off=Math.abs(x-k)>1e-4;
  const at=z=>off?(1-Math.abs(x-k))*engineRead(image,base,nz,z)+Math.abs(x-k)*engineRead(image,base+Math.sign(x-k)*nz,nz,z):engineRead(image,base,nz,z);
  for(let j=0;j<c.ns;j++){const z=(depthOut?j*c.dz:clock.depth(j*c.dt/1000))/dz;if(z<nz-1)out[row+j]=at(z);}
 }
 return out;
}

// Point responses computed with the one-way operators: model isolated scatterers, migrate them and
// cut a window around each. They hold the velocity, aperture and wavelet effects of those operators.
function engineCalibrate(c,p0,y=0,progress=()=>{}){
 const o={...p0.o,method:'ermmig',base:'oneway',migration:'oneway',point:true,volume:false,refRatio:engineLevels.Balanced.ratio},cd={...c,modelMethod:'ermmig',ny:1,domain:'Depth'};if(!c.importGrid)cd.maxDepth=c.maxDepth;
 // Anchors are sparse enough that neighbouring responses do not overlap.
 const p=enginePlan({...c,modelMethod:'ermmig',engineBase:'oneway',engineMigration:'oneway',engineDims:'Each inline'},{...o},1),{g}=p,span=p.s.depth,W=(c.nx-1)*c.dx,window=Math.min(400,p.o.size*(p.s.vmin+p.s.vmax)/8/effectFreq(c)+60),stepX=Math.max(2*window,W/12),stepZ=Math.max(1.5*window,span/10),nx=Math.max(2,Math.floor(W/stepX)+1),nz=Math.max(2,Math.floor(span*.94/stepZ)+1),dx=W/(nx-1),dz=(span*.94-stepZ/2)/(nz-1),items=[];
 const scatter=[];for(let a=0;a<nx;a++)for(let b=0;b<nz;b++)scatter.push([g.left+Math.round(a*dx/g.hx),Math.round((stepZ/2+b*dz)/g.dz)*g.dz]);
 const wave=engineWavelet(c,p.o.threshold,p.o.high),kw=Math.floor(window/g.hx),kz=Math.floor(Math.min(window,stepZ*.6)/g.dz);
 // Alternate anchors in two runs to keep neighbours apart.
 for(let turn=0;turn<2;turn++){
  const own=scatter.filter((_,i)=>(Math.floor(i/nz)+i%nz)%2===turn),line=engineLine(c,{...o,scatter:own},g,y),op=engineOneWay(line,g,{...o,point:true}),at=engineNodes(c,p),q={period:p.period,eps:0,at,nt:p.nt,dt:p.dt};
  const data=engineOneWayModel(op,wave,{...q},g,f=>progress((turn+f/2)/2)),flat=engineOneWay({...line},g,{...o,point:false}),image=engineOneWayAdjoint(flat,wave,{...q,apply:false},g,data,true,f=>progress((turn+.5+f/2)/2));
  for(const [i,z] of own){const j=Math.round(z/g.dz),nxk=2*kw+1,nzk=2*kz+1,values=new Float32Array(nxk*nzk);for(let a=0;a<nxk;a++)for(let b=0;b<nzk;b++){const x=i-kw+a,d=j-kz+b;if(x>=0&&x<g.nx&&d>=0&&d<g.nz)values[a*nzk+b]=image[x*g.nz+d]*engineTaper(Math.abs(a-kw),kw+1,kw*.3)*engineTaper(Math.abs(b-kz),kz+1,kz*.3);}items[scatter.findIndex(s=>s[0]===i&&s[1]===z)]={nx:nxk,nz:nzk,values};}
 }
 return {x0:0,z0:stepZ/2,stepX:dx,stepZ:dz,nx,nz,hx:g.hx,dz:g.dz,items,source:'one-way modelling and migration'};
}
// Kernels on the sampling of a run. Sums are kept, so a flat bed keeps its amplitude.
function engineFitKernels(k,hx,dz){
 return {...k,hx,dz,items:k.items.map(a=>{
  const nx=2*Math.floor((a.nx-1)/2*k.hx/hx)+1,nz=2*Math.floor((a.nz-1)/2*k.dz/dz)+1,values=new Float32Array(nx*nz),cx=(a.nx-1)/2,cz=(a.nz-1)/2;
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const x=cx+(i-(nx-1)/2)*hx/k.hx,z=cz+(j-(nz-1)/2)*dz/k.dz,p=Math.min(a.nx-2,Math.max(0,Math.floor(x))),u=x-p;values[i*nz+j]=((1-u)*engineRead(a.values,p*a.nz,a.nz,z)+u*engineRead(a.values,(p+1)*a.nz,a.nz,z))*hx/k.hx;}
  return {nx,nz,values};
 })};
}
// Kernel files: {format:'seismodel-psf', x0,z0,stepX,stepZ,nx,nz, hx,dz, items:[{nx,nz,values}]}.
function engineReadKernels(text){
 const k=JSON.parse(text),count=v=>Number.isInteger(v)&&v>0;
 if(k.format!=='seismodel-psf'||!count(k.nx)||!count(k.nz)||!(k.hx>0&&k.dz>0&&k.stepX>0&&k.stepZ>0)||![k.x0,k.z0].every(Number.isFinite)||!Array.isArray(k.items)||k.items.length!==k.nx*k.nz)throw Error('Not a PSF file. Export modelled PSFs for an example.');
 let total=0;const items=k.items.map(a=>{if(!(a.nx%2===1&&a.nz%2===1&&a.nx>=3&&a.nz>=3)||a.values?.length!==a.nx*a.nz||!a.values.every(Number.isFinite))throw Error('Every kernel needs an odd size of at least 3 and one finite value per sample.');total+=a.values.length;return {nx:a.nx,nz:a.nz,values:Float32Array.from(a.values)};});
 if(total>2e7)throw Error('PSF file is too large.');return {x0:k.x0,z0:k.z0,stepX:k.stepX,stepZ:k.stepZ,nx:k.nx,nz:k.nz,hx:k.hx,dz:k.dz,items,source:String(k.source||'file').slice(0,80)};
}

function enginePSFJob(c,p,patch,kernels){const o=kernels?{...p.o,kernels:engineFitKernels(kernels,p.grid.hx,p.grid.dv)}:p.o;return enginePSF(c,o,patch);}

// The whole run without workers. run(kind, args) may be replaced by a worker pool.
// row limits the run to one inline of a 3D survey.
async function engineCompute(c,{workers=1,run=null,kernels=null,progress=()=>{},solve=null,extrapolate=null,row=null}={}){
 const p=enginePlan(c,row===null?engineOptions(c):{...engineOptions(c),volume:false},workers),{o}=p,first=row??0,out=new Float32Array(c.nx*(row===null?c.ny:1)*c.ns),call=run||(async(kind,args,slot,tick)=>engineJob(kind,args,tick)),stats={plan:p,banks:0,backend:'CPU'};
 if(row!==null){p.lines=1;if(p.patches)p.patches=p.patches.filter(a=>a.iy0===0).map(a=>({...a,iy0:row,iy1:row+1}));}
 if(p.scatter){
  for(let y=0;y<p.lines;y++)out.set(await engineElasticLineRun(c,p,y+first,call,workers,v=>progress((y+v)/p.lines)),y*c.nx*c.ns);return {data:out,stats};
 }
 if(p.reflectivity){
  const n=c.nx*p.lines,block=Math.max(1,Math.min(64,Math.ceil(n/workers/2))),jobs=Math.ceil(n/block);let done=0;
  await Promise.all(Array.from({length:jobs},async(_,k)=>{const from=k*block,to=Math.min(n,from+block),r=await call(p.elastic?'elastic':'reflectivity',{c,p,from:from+first*c.nx,to:to+first*c.nx},k,()=>{});out.set(r.data,from*c.ns);progress(++done/jobs);}));
  return {data:out,stats};
 }
 if(o.method==='psf'){
  let k=null;if(o.kernel==='loaded'){if(!kernels)throw Error('Load a PSF file first.');k=kernels;}else if(o.kernel==='modelled')k=kernels||await call('calibrate',{c,p},0,f=>progress(f*.6));
  stats.kernels=k;let done=0;const base=o.kernel==='modelled'&&!kernels?.items?.length?.6:0;
  await Promise.all(p.patches.map(async(patch,i)=>{const r=await call('psf',{c,p,patch,kernels:k},i,()=>{}),nx=patch.ix1-patch.ix0;stats.banks=Math.max(stats.banks,r.banks);for(let y=patch.iy0;y<patch.iy1;y++)out.set(r.data.subarray((y-patch.iy0)*nx*c.ns,(y-patch.iy0+1)*nx*c.ns),((y-first)*c.nx+patch.ix0)*c.ns);progress(base+(1-base)*++done/p.patches.length);}));
  return {data:out,stats};
 }
 const share=new Float64Array(p.lines*p.parts*2),stage=p.migrated?2:1,tick=(i,v)=>{share[i]=v;let s=0;for(const x of share)s+=x;progress(Math.min(1,s/(p.lines*p.parts*stage)));},at=engineNodes(c,p),nout=at.length;
 await Promise.all(Array.from({length:p.lines},async(_,line)=>{
  const y=line+first;let traces=null;
  if(p.model==='erm'&&solve){traces=await solve(c,p,y,v=>{for(let q=0;q<p.parts;q++)tick(line*p.parts+q,v);});if(traces)stats.backend='GPU';}
  if(!traces){
   traces=new Float32Array(nout*p.nt);
   await Promise.all(Array.from({length:p.parts},async(_,part)=>{const i=line*p.parts+part,r=await call('model',{c,p,y,part},i,v=>tick(i,v));if(r.from===undefined)for(let q=0;q<traces.length;q++)traces[q]+=r.traces[q];else traces.set(r.traces,r.from*p.nt);tick(i,1);}));
  }
  traces=engineGains(c,traces,p.nt,p.dt,p.record);
  if(!p.migrated){const r=engineResample(traces,p.nt,p.dt,c.ns,c.dt/1000);out.set(r,line*c.nx*c.ns);return;}
  traces=engineRecord(c,p,traces,y);
  const image=new Float32Array(c.nx*(o.volume?c.ny:1)*c.ns);
  await Promise.all(Array.from({length:p.parts},async(_,part)=>{const i=line*p.parts+part,step=v=>tick(p.lines*p.parts+i,v),job=extra=>call('migrate',{c,p,y,part,data:traces,...extra},i,extra.prepare||extra.image?()=>{}:step);let r=null;
   if(extrapolate&&o.migration==='rtm'&&!part){const image=await extrapolate(p,await job({prepare:true}),step);if(image){r=await job({image});stats.backend='GPU';}}
   r||=await job({});if(r.sum)for(let q=0;q<image.length;q++)image[q]+=r.image[q];else if(r.image)image.set(r.image,(r.from||0)*c.ns);tick(p.lines*p.parts+i,1);}));
  out.set(image,line*c.nx*c.ns);
 }));
 return {data:out,stats};
}
function engineJob(kind,a,progress=()=>{}){
 if(kind==='psf')return enginePSFJob(a.c,a.p,a.patch,a.kernels);
 if(kind==='reflectivity')return engineReflectivityJob(a.c,a.p,a.from,a.to,progress);
 if(kind==='elastic')return engineElasticJob(a.c,a.own||a.p,a.from,a.to,progress);
 if(kind==='elasticWave')return engineElasticWaveJob(a.c,a.own,a,progress);
 if(kind==='calibrate')return engineCalibrate(a.c,a.p,0,progress);
 if(kind==='model')return engineModelJob(a.c,a.p,a.y,a.part,progress);
 if(kind==='migrate')return engineMigrateJob(a.c,a.p,a.y,a.part,a.data,progress,a);
 if(kind==='traces'){if(a.columns)geologyHistory.hold(a.c,a.from,a.columns);return {data:traceBlock(a.own?geologyHistory.share(a.c,{...a.own,layers:a.c.layers}):a.c,a.from,a.to)};}
 if(kind==='illumination'){const {nx,nt,dips,fold,best,z,W,step,top}=engineIllumination(a.c,engineOptions(a.c),a.y);return {nx,nt,dips,fold:fold.slice(),best:best.slice(),z:z.slice(),W,step,top,depth:engineSurvey(a.c,engineOptions(a.c)).depth};}
 if(kind==='grid')return engineGridJob(a.c,a.p,a.from,a.to);
 if(kind==='effects')return {data:engineEffects(a.c,a.data,a.start)};
 throw Error('Unknown engine job.');
}
// Noise, statics, phase and gain settings of the convolutional method, added to finished traces.
function engineEffects(c,data,start){const quiet={...c,signalReady:true};for(let i=0;i<data.length/c.ns;i++){const t=start+i;synth(quiet,t%c.nx,Math.floor(t/c.nx),0,traceRandom(c,t),data.subarray(i*c.ns,(i+1)*c.ns));}return data;}

// ---------------------------------------------------------------------------------------------
// Common operator interface on one line, for inversion experiments and tests. The model is
// reflectivity at fixed background velocity: d = L(v)·r. gradient() is therefore a reflectivity
// gradient. It is not a velocity gradient, which would also need ∂L/∂v.
function engineOperator(c,y=0){
 let p,line,op,tables,scatterers,wave;
 const build=()=>{p=enginePlan(c,engineOptions(c),1);if(p.model!=='oneway'&&p.model!=='kirchhoff')throw Error('Exact adjoints exist for the Kirchhoff and one-way engines.');line=engineLineFor(c,p,y);wave=engineWavelet(c,p.o.threshold,p.o.high,p.model==='oneway'?engineDamping(p):0);op=tables=null;if(p.model==='oneway')op=engineOneWay(line,p.g,p.o);else{tables=engineTablesFor(c,p,y,line,0,(c.nx-1)*c.dx);scatterers=engineScatterers(line,p.g,tables);}};build();
 const q=()=>({period:p.period,eps:engineDamping(p),at:engineNodes(c,p),nt:p.nt,dt:p.dt}),shape=f=>{const [a,b]=engineHalf(f),w=wave.at(f);return [a*w[0]-b*w[1],a*w[1]+b*w[0]];},opts=()=>({...p.o,reach:6,spreadReference:2000*p.s.vmin}),xs=()=>engineNodes(c,p).map(i=>p.g.x0+(i%p.g.nx)*p.g.hx);
 const api={
  get plan(){return p;},get reflectivity(){return op?line.ref:scatterers.r;},variable:'reflectivity at fixed background velocity',
  forward(r=api.reflectivity){if(op)return engineOneWayModel(op,wave,{...q(),ref:r},p.g);const x=xs(),d=new Float32Array(x.length*p.nt);engineKirchhoff(tables,{...scatterers,r},p.g,opts(),x,p.nt,p.dt,d,false);return engineShape(d,p.nt,p.dt,shape,false,p.nt);},
  adjoint(d){if(op)return engineOneWayAdjoint(op,wave,q(),p.g,d);const e=engineShape(Float32Array.from(d),p.nt,p.dt,shape,true,p.nt);return engineKirchhoff(tables,scatterers,p.g,opts(),xs(),p.nt,p.dt,e,true);},
  gradient(r,observed){const d=api.forward(r);let misfit=0;for(let i=0;i<d.length;i++){d[i]-=observed[i];misfit+=d[i]*d[i]/2;}return {misfit,gradient:api.adjoint(d),variable:api.variable};},
  updateBackground(next){c=next;engineCache.lines.clear();build();},
  clearCache(){engineCache.clear();}
 };
 return api;
}

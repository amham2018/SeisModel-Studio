// Prestack Kirchhoff depth migration of midpoint gathers sorted from shots, one offset at a time. Amplitudes are angle-dependent
// reflection coefficients, and the image is written in vertical two-way time of the migration velocity.
// job: {slow, nx, nz, h, rocks, at (node of the surface point), columns, rows}. Times, angles and spreading at image points.
function migrationField({slow,nx,nz,h,eps,at,columns,depths,levels}){
 const {time,spread}=engineEikonal(slow,nx,nz,h,at);let bend=null;
 if(eps){
  // First-order times with and without anisotropy share their numerical error, so their ratio is accurate.
  const {e,d,tilt}=eps,cost=new Float64Array(nx*nz),rocks=Array(nx*nz).fill(null),known=migrationField.known??=new Map();
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const q=i*nz+j,o=j*nx+i;cost[o]=slow[q]*h;if(!e[q]&&!d[q])continue;const key=[Math.round(e[q]*100),Math.round(d[q]*100),Math.round(tilt[q]*180/Math.PI)].join();if(!known.has(key)){const [a,b,t]=key.split(',').map(Number);known.set(key,a||b?eikonalRock(a/100,b/100,t*Math.PI/180):null);}rocks[o]=known.get(key);}
  const a=eikonalField(nx,nz,cost,at,rocks),b=eikonalField(nx,nz,cost,at);bend=(i,j)=>{const o=j*nx+i;return o===at?1:a[o]/b[o];};
 }
 const T=new Float64Array(nx*nz),W=new Float64Array(nx*nz);for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const q=i*nz+j,r=Math.hypot(i-at,j)*h;T[q]=r*time[q]*(bend?bend(i,j):1);W[q]=Math.max(r,.5*h)*spread[q];}
 const n=columns.length*levels,out={t:new Float32Array(n),s:new Float32Array(n),a:new Float32Array(n)};
 columns.forEach((x,c)=>{
  const i=Math.min(nx-2,Math.floor(x)),u=x-i;
  for(let m=0;m<levels;m++){
   const z=depths[c*levels+m]/h,o=c*levels+m;if(!(z<=nz-1)){out.t[o]=NaN;continue;}
   const j=Math.min(nz-2,Math.floor(z)),v=z-j,q=i*nz+j,mix=f=>(1-u)*((1-v)*f[q]+v*f[q+1])+u*((1-v)*f[q+nz]+v*f[q+nz+1]);
   // Close to the surface point the time is not smooth, so straight rays give the angle and the time.
   const dx=(x-at)*h,dz=z*h,r=Math.hypot(dx,dz),near=r<3*h,mean=near&&((1-u)*((1-v)*time[q]+v*time[q+1])+u*((1-v)*time[q+nz]+v*time[q+nz+1]));
   out.t[o]=near?r*mean:mix(T);out.s[o]=near?Math.max(r,.5*h)*((1-u)*spread[q]+u*spread[q+nz]):mix(W);
   const gx=(1-v)*(T[q+nz]-T[q])+v*(T[q+nz+1]-T[q+1]),gz=(1-u)*(T[q+1]-T[q])+u*(T[q+nz+1]-T[q+nz]);out.a[o]=near?Math.atan2(dx,dz):Math.atan2(gx,gz);
  }
 });
 return out;
}
const migrationBands=[1,.7,.49,.343,.24,.168,.118,.082];
// Half a derivative of every trace on a four times finer interval, in copies with falling high cuts that keep steep operators free of aliasing.
function migrationFilter(traces,n,ns,dt,high){
 const N=2**Math.ceil(Math.log2(ns+Math.ceil(.5/dt))),M=4*N,fine=4*ns,B=migrationBands.length,out=new Float32Array(B*n*fine),re=new Float64Array(M),im=new Float64Array(M),xr=new Float64Array(N),xi=new Float64Array(N);
 for(let i=0;i<n;i++){
  if(!Number.isFinite(traces[i*ns]))continue;
  xr.fill(0);xi.fill(0);for(let j=0;j<ns;j++)xr[j]=traces[i*ns+j];qFFT(xr,xi);
  // Two real copies share one transform.
  for(let b=0;b<B;b+=2){
   re.fill(0);im.fill(0);
   for(let k=1;k<N/2;k++){
    const f=k/(N*dt),w=Math.sqrt(Math.PI*f)/N,cut=q=>{const u=f/(high*migrationBands[q]);return q?u<.8?1:u>1.2?0:Math.cos(Math.PI/2*(u-.8)/.4)**2:1;},x=(xr[k]+xi[k])*w,y=(xi[k]-xr[k])*w,g=cut(b),h=cut(b+1);
    // (x + iy)·(g + ih) at k, and the mirrored one at −k.
    re[k]=x*g-y*h;im[k]=y*g+x*h;re[M-k]=x*g+y*h;im[M-k]=x*h-y*g;
   }
   for(let k=0;k<M;k++)im[k]=-im[k];qFFT(re,im);
   for(let j=0;j<fine;j++){out[(b*n+i)*fine+j]=re[j];out[((b+1)*n+i)*fine+j]=-im[j];}
  }
 }
 return out;
}
/* Sum over midpoints for a block of image columns and one offset. job: {data, n, ns, dt, high, spacing, levels, every, columns, source,
   receiver, places, live, ends, limit, v0, shear, knots}. T, S and A hold tables of [surface point][column][level]. */
function migrationSum(job,{T,S,A}){
 const {data,n,ns,dt,high,gap,step,levels,every,count,source,receiver,live,ends,limit,v0,strength,knots,width}=job,fine=4*ns,rate=4/dt,B=migrationBands.length,image=new Float32Array(count*ns),sine=knots.map(k=>new Float32Array(k.length).fill(NaN)),soft=.17,points=job.points,falls=Math.log(migrationBands[1]);
 const t=new Float64Array(levels),w=new Float64Array(levels),band=new Float64Array(levels),half=new Float64Array(levels),sum=new Float64Array(ns),turn=new Float64Array(ns);
 for(let c=0;c<count;c++){
  sum.fill(0);turn.fill(0);
  for(let i=0;i<n;i++){
   if(!live[i])continue;const s=source[i],r=receiver[i],o=c*levels,a=T[s],b=T[r],lo=k=>T[Math.max(0,k-1)],up=k=>T[Math.min(points-1,k+1)],reach=k=>(Math.min(points-1,k+1)-Math.max(0,k-1))*gap,s0=lo(s),s1=up(s),r0=lo(r),r1=up(r),sr=reach(s),rr=reach(r),Ss=S[s],Sr=S[r],As=A[s],Ar=A[r],scale=step*ends[i]/(Math.sqrt(2*Math.PI)*Math.sqrt(v0[s]*v0[r]));let any=false;
   for(let m=0;m<levels;m++){
    const q=o+m;t[m]=a[q]+b[q];if(!(t[m]>=0)){w[m]=0;band[m]=0;half[m]=0;t[m]=m?t[m-1]:0;continue;}
    const dip=Math.abs(As[q]+Ar[q])/2,fade=dip<=limit-soft?1:dip>=limit?0:Math.cos(Math.PI/2*(dip-limit+soft)/soft)**2,ps=(s1[q]-s0[q])/sr,pr=(r1[q]-r0[q])/rr,cs=Math.sqrt(Math.max(0,1-(ps*v0[s])**2)),cr=Math.sqrt(Math.max(0,1-(pr*v0[r])**2)),ratio=Math.max(.25,Math.min(4,Math.sqrt(Sr[q]/Ss[q]))),slope=Math.abs(ps+pr);
    w[m]=fade*scale*(cs*ratio+cr/ratio);if(w[m])any=true;half[m]=Math.sin((As[q]-Ar[q])/2)**2;
    // Beyond this frequency, traces of the opposite dip would add up along the operator. Beds along the operator itself stay whole.
    const most=slope?.7/(slope*step)/high:9;band[m]=most>=1?0:Math.min(B-1.001,Math.log(most)/falls);
   }
   if(!any)continue;
   for(let m=0;m+1<levels;m++){
    if(!w[m]&&!w[m+1])continue;const from=m*every,to=Math.min(ns,from+every);
    for(let j=from;j<to;j++){
     const f=(j-from)/every,p=(t[m]+f*(t[m+1]-t[m]))*rate,k=Math.floor(p);if(k+1>=fine)break;const e=p-k,g=band[m]+f*(band[m+1]-band[m]),u=Math.floor(g),y=g-u;let at=(u*n+i)*fine+k,v=data[at]+e*(data[at+1]-data[at]);if(y){at+=n*fine;v+=y*(data[at]+e*(data[at+1]-data[at])-v);}
     v*=w[m]+f*(w[m+1]-w[m]);sum[j]+=v;turn[j]+=v*(half[m]+f*(half[m+1]-half[m]));
    }
   }
  }
  for(let j=0;j<ns;j++)image[c*ns+j]=sum[j]*strength[c];
  // Incidence angle at each reflector, from the ratio of the two sums around its time.
  const level=sum.reduce((q,v)=>Math.max(q,Math.abs(v)),0);
  knots[c].forEach((z,k)=>{let x=0,y=0,q=0;for(let j=Math.max(0,Math.ceil((z-width)/dt));j<=Math.min(ns-1,Math.floor((z+width)/dt));j++){x+=sum[j]*turn[j];y+=sum[j]**2;q=Math.max(q,Math.abs(sum[j]));}if(q>.03*level&&y)sine[c][k]=Math.sqrt(Math.max(0,Math.min(1,x/y)));});
 }
 return {image,sine};
}
function migrationWorkerSource(){return [qFFT,forwardEngines.engineEikonal,rayRock,rayGroup,eikonalRock,eikonalAngled,eikonalField,migrationField,migrationFilter,migrationSum].map(f=>f.toString()).join('\n')+'\nconst migrationBands='+JSON.stringify(migrationBands)+`;
let shared=null,tables=null;self.onmessage=({data:m})=>{try{let r={},move=[];
 if(m.kind==='shared')shared=m.shared;
 else if(m.kind==='field'){r=migrationField({...shared,at:m.at});move=[r.t.buffer,r.s.buffer,r.a.buffer];}
 else if(m.kind==='filter'){r={data:migrationFilter(m.traces,m.n,m.ns,m.dt,m.high)};move=[r.data.buffer];}
 else if(m.kind==='tables')tables=m.tables;
 else r=migrationSum(m,tables),move=[r.image.buffer];
 self.postMessage(r,move)}catch(e){self.postMessage({error:e.message})}};`;}
const studioShotMigration=(()=>{
 // Grid with every surface point on a node. o: {c, y, geometry, bins (m), scale, smooth, limit, ns, dt, freq}
 function plan(o){
  const {c,geometry:g,bins,ns,dt}=o,{width,depth}=window.studioWaveParts.extents(c),gap=g.spacing,least=Math.max(10,Math.sqrt(width*depth/60000)),h=gap/Math.max(1,Math.ceil(gap/least-1e-9)),x0=bins[0]-Math.floor(bins[0]/h+1e-9)*h,nx=Math.floor((width-x0)/h+1e-6)+1,nz=Math.ceil(depth/h-1e-9)+1;
  const every=Math.max(1,Math.round(.02/dt)),levels=Math.ceil((ns-1)/every)+1,node=x=>Math.round((x-x0)/h),keys=[...new Set(g.shots.flatMap(s=>s.live.flatMap(({k})=>[node(s.x),node(s.x+2*k*g.half)])))].sort((a,b)=>a-b),each=Math.round(gap/h),start=keys[0],points=Math.round((keys.at(-1)-start)/each)+1;
  if(nx<4||nz<4)throw Error('The line is too short to migrate.');
  return {...o,width,depth,h,x0,nx,nz,every,levels,start,each,points,gap,step:bins.length>1?bins[1]-bins[0]:gap,bytes:points*bins.length*levels*12+3*bins.length*ns*4*4*migrationBands.length};
 }
 // Migration velocity: slowness smoothed in both directions, so vertical times are kept.
 function model(p){
  const {c,y,nx,nz,h,x0,scale,smooth,bins,levels,every,dt,field}=p,parts=5,dz=h/parts,fine=nz*parts,line=forwardEngines.engineLine(c,{smooth,scatter:[]},{nx,nz:fine,hx:h,dz,x0},y).slow,slow=new Float64Array(nx*nz),upright=new Float64Array(nx*nz).fill(1),bent=anisotropic(c),eps=bent?{e:new Float32Array(nx*nz),d:new Float32Array(nx*nz),tilt:new Float32Array(nx*nz)}:null;
  for(let i=0;i<nx;i++){
   const X=clamp01(i*h+x0,p.width)/c.dx,col=eps&&(c.importGrid?{x:X,y}:earthColumn(c,X,y));
   for(let j=0;j<nz;j++){const a=Math.max(0,j*parts-(parts>>1)),b=Math.min(fine,j*parts+(parts>>1)+1),q=i*nz+j;let s=0;for(let k=a;k<b;k++)s+=line[i*fine+k];slow[q]=s/(b-a)/scale;
    if(eps){const [e,d,t]=anisoValues(c,col,Math.min(p.depth,j*h)),P=Math.sin(t)**2,Q=1-P,A=(1+2*e)*P+Q;eps.e[q]=e;eps.d[q]=d;eps.tilt[q]=t;upright[q]=1/Math.sqrt((A+Math.sqrt(Math.max(0,A*A-8*(e-d)*P*Q)))/2);}}
  }
  if(field){
   // Interval velocities of the vertical, given in time at the midpoints, in place of those of the model.
   const from=(bins[0]-x0)/h,gap=p.step/h;
   for(let i=0;i<nx;i++){const x=clamp01((i-from)/gap,bins.length-1),a=Math.min(bins.length-2,Math.floor(x)),u=x-a,v=m=>(1-u)*field[a*levels+m]+u*field[(a+1)*levels+m];let m=0,z=0,d=every*dt/2*(v(0)+v(1))/2;for(let j=0;j<nz;j++){while(z+d<j*h&&m<levels-2){z+=d;m++;d=every*dt/2*(v(m)+v(m+1))/2;}const f=clamp01((j*h-z)/d,1),q=i*nz+j;slow[q]=1/(((1-f)*v(m)+f*v(m+1))*upright[q]);}}
  }
  // Depth of every image level below each midpoint.
  const columns=bins.map(x=>(x-x0)/h),depths=new Float32Array(bins.length*levels);
  columns.forEach((x,k)=>{const i=Math.min(nx-2,Math.floor(x)),u=x-i,at=j=>(1-u)*slow[i*nz+j]*upright[i*nz+j]+u*slow[(i+1)*nz+j]*upright[(i+1)*nz+j];let j=0,t=0,s=at(0);
   for(let m=0;m<levels;m++){const want=m*every*dt/2;for(;j<nz-1;j++){const n=at(j+1),d=h*(s+n)/2;if(t+d>=want)break;t+=d;s=n;}if(j>=nz-1){depths[k*levels+m]=Infinity;continue;}const n=at(j+1),left=want-t,b=(n-s)/h;depths[k*levels+m]=j*h+(Math.abs(b*left)<1e-9*s*s?left/s:(Math.sqrt(s*s+2*b*left)-s)/b);}});
  // Smoothed slowness at a depth, to refer angles to the rock above a reflector.
  const slowness=(k,z)=>{const i=Math.min(nx-2,Math.floor(columns[k])),u=columns[k]-i,a=Math.min(nz-1.001,z/h),j=Math.floor(a),v=a-j,q=i*nz+j;return (1-u)*((1-v)*slow[q]+v*slow[q+1])+u*((1-v)*slow[q+nz]+v*slow[q+nz+1]);};
  // Vertical interval velocity at the levels, which stays constant below the model.
  const interval=new Float32Array(bins.length*levels);columns.forEach((x,k)=>{const i=Math.min(nx-2,Math.floor(x)),u=x-i;for(let m=0;m<levels;m++){const o=k*levels+m,a=Math.min(nz-1.001,depths[o]/h),j=Math.floor(a),v=a-j,at=(i,j)=>slow[i*nz+j]*upright[i*nz+j];interval[o]=1/((1-u)*((1-v)*at(i,j)+v*at(i,j+1))+u*((1-v)*at(i+1,j)+v*at(i+1,j+1)));}});
  return {slow,eps,columns,depths,interval,slowness,v0:Array.from({length:p.points},(_,k)=>1/slow[(p.start+k*p.each)*nz]/(field?1:scale))};
 }
 const clamp01=(v,b)=>Math.max(0,Math.min(b,v));
 // raw: gathers [midpoint][offset][sample], NaN where nothing was recorded. reflectors: [{t, z, v}] of every midpoint.
 async function run(p,{raw,reflectors,strength,stopped,say}){
  const {bins,geometry:g,ns,dt,points,levels,every,start,each,x0,h}=p,n=bins.length,count=g.count,m=model(p),knots=reflectors.map(a=>a.map(q=>q.t)),bend=reflectors.map((a,i)=>a.map(q=>q.v*(p.field?1:p.scale)*m.slowness(i,q.z))),crew=Math.max(1,Math.min(8,cpuCount(),Math.max(points,count))),url=URL.createObjectURL(new Blob([migrationWorkerSource()],{type:'text/javascript'})),workers=Array.from({length:crew},()=>new Worker(url)),high=3*p.freq;let watch=0,done=0;
  const ask=(w,message,move=[])=>new Promise((ok,no)=>{w.onmessage=({data})=>data.error?no(Error(data.error)):ok(data);w.onerror=e=>no(Error(e.message||'The worker failed.'));w.postMessage(message,move);}),halt=new Promise((_,no)=>{watch=setInterval(()=>{if(stopped())no(Error('Cancelled'));},60);}),share=async(total,f)=>{let next=0;await Promise.all(workers.map(async w=>{while(next<total)await f(w,next++);}));};halt.catch(()=>{});
  const work=async()=>{
   const shared={slow:m.slow,eps:m.eps,nx:p.nx,nz:p.nz,h,columns:m.columns,depths:m.depths,levels};await Promise.all(workers.map(w=>ask(w,{kind:'shared',shared})));
   // Travel times from every surface point, cut into blocks of midpoints for the sum.
   const size=Math.ceil(n/Math.min(crew,n)),blocks=Array.from({length:Math.ceil(n/size)},(_,b)=>({from:b*size,to:Math.min(n,(b+1)*size),tables:{T:[],S:[],A:[]}}));
   await share(points,async(w,k)=>{const r=await ask(w,{kind:'field',at:start+k*each});for(const b of blocks)for(const [name,key] of [['T','t'],['S','s'],['A','a']])b.tables[name][k]=r[key].slice(b.from*levels,b.to*levels);say('Travel times: '+(++done)+' of '+points,.85*done/points);});
   await Promise.all(blocks.map((b,i)=>ask(workers[i],{kind:'tables',tables:b.tables})));for(const b of blocks)b.tables=null;
   const image=new Float32Array(raw.length).fill(NaN),sine=Array.from({length:n},(_,i)=>new Float32Array(knots[i].length*count).fill(NaN)),node=x=>Math.round((Math.round((x-x0)/h)-start)/each);
   for(let k=0;k<count;k++){
    const traces=new Float32Array(n*ns),live=new Uint8Array(n);for(let i=0;i<n;i++){const o=(i*count+k)*ns;traces.set(raw.subarray(o,o+ns),i*ns);live[i]=Number.isFinite(raw[o])?1:0;}if(!live.includes(1))continue;
    // The sum fades over the last traces of the line, which softens the smiles from its ends.
    const a=live.indexOf(1),b=live.lastIndexOf(1),ends=Array.from({length:n},(_,i)=>Math.min(1,(Math.min(i-a,b-i)+.5)/3)),source=bins.map(x=>clamp01(node(x-k*g.half),points-1)),receiver=bins.map(x=>clamp01(node(x+k*g.half),points-1)),{data}=await ask(workers[k%crew],{kind:'filter',traces,n,ns,dt,high});
    await Promise.all(blocks.map(async(q,i)=>{const r=await ask(workers[i],{kind:'sum',data,n,ns,dt,high,gap:p.gap,step:p.step,levels,every,count:q.to-q.from,source,receiver,live,ends:n<8?ends.fill(1):ends,limit:p.limit*Math.PI/180,v0:m.v0,strength:strength.slice(q.from,q.to),knots:knots.slice(q.from,q.to),points,width:.4/p.freq});
     for(let c=q.from;c<q.to;c++){if(!live[c])continue;image.set(r.image.subarray((c-q.from)*ns,(c-q.from+1)*ns),(c*count+k)*ns);r.sine[c-q.from].forEach((v,z)=>{sine[c][z*count+k]=Math.min(1,v*bend[c][z]);});}}));
    say('Migrating offset '+(k+1)+' of '+count,.85+.15*(k+1)/count);
   }
   return {image,sine,interval:m.interval,levels,every};
  };
  try{return await Promise.race([halt,work()]);}finally{clearInterval(watch);for(const w of workers)w.terminate();URL.revokeObjectURL(url);}
 }
 return {plan,run,model};
})();

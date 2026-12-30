// Reservoir model: rock types and porosity on layered cells between two beds, matched to wells, with volumes and their uncertainty.
// Kept in one function because workers receive its source text.
function propertyLibrary(){
 const {PI,abs,max,min,floor,ceil,round,sqrt,exp,log,cos,sin}=Math,clamp=(v,a,b)=>max(a,min(b,v)),need=(ok,text)=>{if(!ok)throw Error(text);};
 const random=seed=>{let a=Math.imul(seed|0,0x9e3779b1)^0x5bd1e995;return()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};};
 const normals=r=>()=>sqrt(-2*log(1-r()))*cos(2*PI*r());
 // Normal distribution: share below z (error below 1.2e-7) and its inverse.
 const below=z=>{const x=abs(z)/Math.SQRT2,t=1/(1+.5*x),e=t*exp(-x*x-1.26551223+t*(1.00002368+t*(.37409196+t*(.09678418+t*(-.18628806+t*(.27886807+t*(-1.13520398+t*(1.48851587+t*(-.82215223+t*.17087277)))))))));return z>0?1-e/2:e/2;};
 const quantile=p=>{if(p<=0)return -8;if(p>=1)return 8;let a=-8,b=8;for(let i=0;i<60;i++){const m=(a+b)/2;if(below(m)<p)a=m;else b=m;}return (a+b)/2;};

 // Likeness of two points at h ranges apart. Every shape is down to 5% at one range.
 const shapes={Smooth:{like:h=>exp(-3*h*h),pull:g=>sqrt(6)},Medium:{like:h=>(1+4.744*h)*exp(-4.744*h),pull:g=>4.744/sqrt(g()**2+g()**2+g()**2)},Rough:{like:h=>exp(-3*h),pull:g=>3/max(1e-6,abs(g()))}};
 // v: shape, long, short and vertical range (m, m, layers), az (° from the inline towards higher inlines), nugget (0–1).
 const frame=v=>{const a=v.az*PI/180,C=cos(a),S=sin(a);return (x,y,z)=>[(x*C+y*S)/v.long,(-x*S+y*C)/v.short,z/v.vertical];};
 const likeness=v=>{const f=frame(v),s=shapes[v.shape].like,k=1-v.nugget;return (x,y,z)=>{const [a,b,c]=f(x,y,z);return k*s(sqrt(a*a+b*b+c*c));};};
 // Gaussian field with mean 0 and variance 1: a sum of waves drawn from the spectrum of the shape, plus the nugget.
 function field(g,v,seed,waves=240){
  const {nx,ny,nz,dx,dy}=g,r=random(seed),n=normals(r),{pull}=shapes[v.shape],a=v.az*PI/180,C=cos(a),S=sin(a),out=new Float32Array(nx*ny*nz),amp=sqrt(2*(1-v.nugget)/waves),W=[];
  for(let w=0;w<waves;w++){const u=n(),q=n(),t=n(),p=pull(n),kl=p*u/v.long,ks=p*q/v.short;W.push([(kl*C-ks*S)*dx,(kl*S+ks*C)*dy,p*t/v.vertical,2*PI*r()]);}
  // The wave turns by the same angle from cell to cell, so one cosine per row is enough.
  for(const [kx,ky,kz,f] of W){const c=cos(kx),s=sin(kx);let q=0;for(let z=0;z<nz;z++)for(let y=0;y<ny;y++){const at=f+ky*y+kz*z;let re=amp*cos(at),im=amp*sin(at);for(let x=0;x<nx;x++){out[q++]+=re;const t=re*c-im*s;im=re*s+im*c;re=t;}}}
  if(v.nugget>0){const k=sqrt(v.nugget);for(let i=0;i<out.length;i++)out[i]+=k*n();}
  return out;
 }
 // Kriging system of the well cells, solved once and used for every pattern.
 function system(g,v,points){
  const n=points.length,like=likeness(v),A=new Float64Array(n*n),at=p=>[(p.i+.5)*g.dx,(p.j+.5)*g.dy,p.k],P=points.map(at);
  for(let i=0;i<n;i++)for(let j=0;j<=i;j++)A[i*n+j]=i===j?1:like(P[i][0]-P[j][0],P[i][1]-P[j][1],P[i][2]-P[j][2]);
  for(let i=0;i<n;i++)for(let j=0;j<=i;j++){let s=A[i*n+j];for(let k=0;k<j;k++)s-=A[i*n+k]*A[j*n+k];if(i===j){need(s>0,'Wells are too close together for this continuity. Raise the random part.');A[i*n+i]=sqrt(s);}else A[i*n+j]=s/A[j*n+j];}
  const solve=b=>{const x=Float64Array.from(b);for(let i=0;i<n;i++){let s=x[i];for(let k=0;k<i;k++)s-=A[i*n+k]*x[k];x[i]=s/A[i*n+i];}for(let i=n-1;i>=0;i--){let s=x[i];for(let k=i+1;k<n;k++)s-=A[k*n+i]*x[k];x[i]=s/A[i*n+i];}return x;};
  let inverse=null;const precision=()=>{if(!inverse){inverse=new Float64Array(n*n);const e=new Float64Array(n);for(let j=0;j<n;j++){e.fill(0);e[j]=1;const x=solve(e);for(let i=0;i<n;i++)inverse[i*n+j]=x[i];}}return inverse;};
  // Adds the kriged part of the residuals r to a field.
  const spread=(out,r)=>{
   const w=solve(r),{nx,ny,nz,dx,dy}=g,f=frame(v),s=shapes[v.shape].like,k0=1-v.nugget,reach=v.shape==='Smooth'?1.75:2.6;
   // The smooth shape is a product of a map and a depth part, so the points of one well column are summed once.
   if(v.shape==='Smooth'){const cols=new Map();for(let m=0;m<n;m++){const id=points[m].j*nx+points[m].i;let a=cols.get(id);if(!a)cols.set(id,a={X:P[m][0],Y:P[m][1],z:new Float64Array(nz)});for(let z=0;z<nz;z++){const c=(z-P[m][2])/v.vertical;a.z[z]+=w[m]*k0*exp(-3*c*c);}}
    for(const {X,Y,z:part} of cols.values())for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const [a,b]=f((x+.5)*dx-X,(y+.5)*dy-Y,0),h=a*a+b*b;if(h>reach*reach)continue;const e=exp(-3*h);for(let z=0,q=y*nx+x;z<nz;z++,q+=nx*ny)out[q]+=e*part[z];}
    return out;}
   for(let m=0;m<n;m++){if(!w[m])continue;const [X,Y,Z]=P[m];let q=0;for(let z=0;z<nz;z++){const c=(z-Z)/v.vertical;if(abs(c)>reach){q+=nx*ny;continue;}for(let y=0;y<ny;y++)for(let x=0;x<nx;x++,q++){const [a,b]=f((x+.5)*dx-X,(y+.5)*dy-Y,0),h=a*a+b*b+c*c;if(h<reach*reach)out[q]+=w[m]*k0*s(sqrt(h));}}}
   return out;};
  return {n,points,solve,precision,spread};
 }
 const cellOf=(g,p)=>(p.k*g.ny+p.j)*g.nx+p.i;
 // Too many well cells make the system slow: an even choice of them steers the pattern, and all of them keep their value.
 const thin=(list,most=500)=>list.length<=most?list:Array.from({length:most},(_,i)=>list[floor(i*list.length/most)]);

 // Rock types 0 sand, 1 silty sand, 2 shale, from the best sand downwards. Limits on the field give each its share.
 const limits=shares=>{const sum=shares.reduce((a,b)=>a+b,0);need(sum>0,'Give at least one rock type a share.');const s=shares.map(v=>v/sum);return [quantile(1-s[0]),quantile(s[2])];};
 const kindAt=(z,[hi,lo])=>z>=hi?0:z>=lo?1:2;
 // Normal values at the wells that agree with their rock types and with each other: Gibbs sampling of the truncated normal.
 function wellValues(sys,cut,seed,average=0){
  const {n,points}=sys,Q=sys.precision(),r=random(seed^0x51ab),z=new Float64Array(n),range=points.map(p=>p.kind===0?[cut[0],8.5]:p.kind===1?[cut[1],cut[0]]:[-8.5,cut[1]]);
  for(const [a,b] of range)need(b-a>1e-9,'A well holds a rock type that has no share in the model. Raise its share.');
  const draw=(m,s,[a,b])=>{const A=(a-m)/s,B=(b-m)/s;let q;if(A>4||B<-4){const near=A>4?A:-B,far=A>4?B:-A,u=r(),t=min(far,near-log(1-u*(1-exp(-near*(far-near))))/near);q=A>4?t:-t;}else q=quantile(below(A)+r()*(below(B)-below(A)));return clamp(m+s*q,a,b);};
  for(let i=0;i<n;i++)z[i]=draw(0,1,range[i]);
  const sum=new Float64Array(n);for(let turn=0;turn<40+average;turn++)for(let i=0;i<n;i++){let m=0;const d=Q[i*n+i];for(let j=0;j<n;j++)if(j!==i)m-=Q[i*n+j]*z[j];z[i]=draw(m/d,sqrt(1/d),range[i]);if(turn>=40)sum[i]+=z[i]/average;}
  return average?sum:z;
 }
 function latent(g,v,seed,sys,values,estimate){
  const out=estimate?new Float32Array(g.nx*g.ny*g.nz):field(g,v,seed);
  if(sys?.n)sys.spread(out,values.map((z,i)=>z-out[cellOf(g,sys.points[i])]));return out;
 }
 // One model. o: method, shares, rock (variogram), pore (variogram), mean, sd, low, high, wells, guide (standardised map), follow, seed.
 function build(g,o,keep={}){
  const N=g.nx*g.ny*g.nz,cut=limits(o.shares),data=o.wells||[],estimate=o.method==='Best estimate';need(!estimate||data.length,'A best estimate needs wells with logs in the zone. Choose Simulate, or add wells.');
  const sets=[[data,'rock'],[data.filter(p=>p.phi!==null),'pore']].map(([list,k])=>{if(!list.length)return null;return keep[k]??=system(g,o[k],thin(list));});
  const z=latent(g,o.rock,o.seed*2+11,sets[0],sets[0]&&wellValues(sets[0],cut,estimate?1:o.seed,estimate?200:0),estimate),rho=o.guide?clamp(o.follow,-.98,.98):0,own=sqrt(1-rho*rho),L=g.nx*g.ny;
  const want=(p,i)=>clamp(((p.phi-o.mean[p.kind])/max(1e-6,o.sd[p.kind])-(rho?rho*o.guide[p.j*g.nx+p.i]:0))/own,-3.5,3.5),t=latent(g,o.pore,o.seed*2+12,sets[1],sets[1]&&Float64Array.from(sets[1].points,want),estimate);
  const kind=new Uint8Array(N),phi=new Float32Array(N),step=v=>round(500*clamp(v,o.low,o.high))/500;
  for(let q=0;q<N;q++){const k=kind[q]=kindAt(z[q],cut);phi[q]=step(o.mean[k]+o.sd[k]*(own*t[q]+(rho?rho*o.guide[q%L]:0)));}
  for(const p of data){const q=cellOf(g,p);kind[q]=p.kind;if(p.phi!==null)phi[q]=step(p.phi);}
  return {kind,phi,z,cut};
 }

 // Hydrocarbon share of the pores h metres above the contact. T: height of the transition zone, 0 for none.
 const saturation=(h,sw,T)=>h<=0?0:(1-sw)*(T>0?1-exp(-3*h/T):1);
 // Volumes in m³. g.pieces hold the depth ranges of the cells: cell, top, base. u: shift of the contact, porosity, saturation and volume factor.
 function volumes(g,m,o,u={}){
  const {cell,top,base}=g.pieces,contact=o.contact+(u.contact||0),A=g.dx*g.dy,sw=clamp(o.sw+(u.sw||0),0,1),add=u.phi||0;let rock=0,net=0,pore=0,held=0,all=0;
  for(let i=0;i<cell.length;i++){
   const h=base[i]-top[i];all+=h;const wet=min(base[i],contact)-top[i];if(wet<=0)continue;rock+=wet;const q=cell[i],k=m.kind[q],p=m.phi[q]+(m.phi[q]>0?add:0);if(o.clay[k]>o.cutClay||p<o.cutPhi-1e-6)continue;
   net+=wet;pore+=wet*p;held+=wet*p*saturation(contact-top[i]-wet/2,sw,o.transition);}
  const f=max(1e-6,o.factor+(u.factor||0));return {zone:all*A,rock:rock*A,net:net*A,pore:pore*A,held:held*A,place:held*A/f};
 }
 // The inputs of model j. A given ± covers 80% of the chances.
 const spreads=['contact','top','share','phi','sw','factor'];
 function draw(o,u,j){const n=normals(random((o.seed+1)*100003+j*7)),d={};for(const k of spreads)d[k]=(u[k]||0)/1.281552*n();return {...d,seed:u.pattern?o.seed+j:o.seed};}
 // Sand gains what shale loses.
 const shared=(shares,d)=>{const sum=shares.reduce((a,b)=>a+b,0),s=shares.map(v=>v/sum),a=clamp(s[0]+d,0,s[0]+s[2]);return [a,s[1],s[0]+s[2]-a];};
 const moved=(o,d)=>({...o,shares:shared(o.shares,d.share),seed:d.seed}),shift=d=>({contact:d.contact-d.top,phi:d.phi,sw:d.sw,factor:d.factor});
 // Models from to to of an uncertainty run: volumes and inputs per model.
 function chances(g,o,u,from,to,tick=()=>{}){const keep={},out=[];let same=null;for(let j=from;j<to;j++){const d=draw(o,u,j),fixed=!u.pattern&&!u.share,m=fixed&&same||build(g,moved(o,d),keep);if(fixed)same=m;out.push({j,...d,...volumes(g,m,o,shift(d))});tick(j-from+1);}return out;}
 // Each input alone at its low and high side.
 function reach(g,o,u){const keep={},base=build(g,o,keep),zero=Object.fromEntries(spreads.map(k=>[k,0])),at=d=>volumes(g,d.share?build(g,moved(o,d),keep):base,o,shift(d)).place;return spreads.filter(k=>u[k]>0).map(k=>{const v=[-u[k],u[k]].map(a=>at({...zero,seed:o.seed,[k]:a})).sort((a,b)=>a-b);return {key:k,low:v[0],high:v[1]};}).sort((a,b)=>b.high-b.low-a.high+a.low);}
 // P90 is the volume that is reached or passed in 90% of the models.
 const chance=(sorted,p)=>{const k=(1-p)*(sorted.length-1),i=floor(k),f=k-i;return sorted[i]*(1-f)+sorted[min(sorted.length-1,i+1)]*f;};
 // Half the mean squared difference of cells a distance apart, along a direction in the layer.
 function measured(g,z,az,far,count=10){
  const a=az*PI/180,out=[],seen=new Set();for(let n=1;n<=count;n++){const h=far*n/count,i=round(h*cos(a)/g.dx),j=g.ny>1?round(h*sin(a)/g.dy):0,id=i+','+j;if(!i&&!j||seen.has(id)||abs(i)>=.8*g.nx||abs(j)>=max(1,.8*g.ny))continue;seen.add(id);
   let s=0,c=0;for(let k=0;k<g.nz;k++)for(let y=max(0,-j);y<min(g.ny,g.ny-j);y++)for(let x=max(0,-i);x<min(g.nx,g.nx-i);x++){const p=(k*g.ny+y)*g.nx+x;s+=(z[p]-z[p+j*g.nx+i])**2;c++;}
   if(c)out.push([Math.hypot(i*g.dx,j*g.dy),s/c/2]);}
  return out;
 }
 // Clay from gamma between its clean and shaly ends, porosity from density or from the Raymer velocity relation.
 function logRock(l){
  const ok=Float64Array.from(l.gamma||[]).filter(Number.isFinite).sort();if(ok.length<8)return null;const lo=ok[floor(.03*(ok.length-1))],hi=ok[ceil(.97*(ok.length-1))];if(!(hi-lo>5))return null;
  return Array.from(l.depth,(md,i)=>{if(!Number.isFinite(l.gamma[i]))return null;const clay=clamp((l.gamma[i]-lo)/(hi-lo),0,1),r=l.density?.[i],v=l.velocity?.[i];let phi=null;if(r>1.2&&r<3)phi=(2.65-r)/(2.65-1.03);else if(v>1500&&v<6500){const m=1/((1-clay)/5500+clay/3800),b=2*m-1500;phi=(b-sqrt(max(0,b*b-4*m*(m-v))))/(2*m);}
   return {md,clay,kind:clay<.35?0:clay<.6?1:2,phi:phi===null?null:clamp(phi,0,.45)};});
 }
 const bytes=a=>{let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);};
 // Rock types as runs, porosity in steps of 0.2%.
 const runs=a=>{const out=[];for(let i=0;i<a.length;){let n=1;while(n<255&&a[i+n]===a[i])n++;out.push(n,a[i]);i+=n;}return bytes(Uint8Array.from(out));},data=(g,m)=>({nx:g.nx,ny:g.ny,nz:g.nz,dx:g.dx,dy:g.dy,x0:0,y0:0,parts:[...g.parts],f:runs(m.kind),p:bytes(Uint8Array.from(m.phi,v=>round(v*500)))});
 return {random,below,quantile,shapes,likeness,field,system,limits,build,saturation,volumes,draw,moved,shift,chances,reach,chance,measured,logRock,data,cellOf,spreads};
}
const studioProperty=propertyLibrary();
// Cells between two layers of the model. They follow the beds through folds and faults, and miss where the zone was eroded or replaced.
// o: layer and last (1 = uppermost), size (m), layers, width (m, for a 2D line). Returns a generator so that a large zone does not stop the page.
studioProperty.grid=function*(c,o){
 const events=JSON.parse(c.geoHistory||'[]').filter(a=>!['state','property'].includes(a.type)),flat={...c,geoHistory:JSON.stringify(events),importGrid:undefined},m=geologyHistory.model(flat),e=m.e,L=c.layers,k0=o.layer-2,k1=o.last-2;
 if(!(o.layer>=1&&k1>=k0&&k1<=L.length-2))throw Error('Choose a zone between two beds.');
 const line=c.ny<2,nx=Math.max(4,Math.round(e.L/o.size)),ny=line?1:Math.max(2,Math.round(e.W/o.size)),nz=o.layers;if(nx>200||ny>200||nx*ny*nz>2e5)throw Error(nx+' × '+ny+' × '+nz+' cells are too many. Use 200,000 cells at most: larger cells or fewer layers.');
 const dx=e.L/nx,dy=line?o.width:e.W/ny,cell=[],top=[],base=[],q={},zone=()=>q.k>=k0&&q.k<=k1&&q.thick>0;
 // Every bed of the zone gets layers by its mean thickness.
 const names=[];for(let k=k0;k<=k1;k++)names.push((k<0?L[0][0]:L[k+1][0]-L[k][0]));const sum=names.reduce((a,b)=>a+b,0),parts=[0];for(const t of names)parts.push(parts.at(-1)+t/sum);
 // Depth range of the zone from a coarse look.
 let lo=1e9,hi=0;const end=e.H*1.15+m.down,jump=Math.max(2,Math.min(end/300,sum/4));for(let j=0;j<(line?1:9);j++)for(let i=0;i<=24;i++)for(let z=jump/2;z<end;z+=jump){geologyHistory.trace(m,e.L*i/24,line?0:e.W*j/8,z,q);if(zone()){lo=Math.min(lo,z);hi=Math.max(hi,z);}}
 if(!(hi>=lo))throw Error('This zone is not in the model. It may be eroded or replaced by a younger event.');
 const pad=2*jump+.04*(hi-lo);lo=Math.max(0,lo-pad);hi=Math.min(end,hi+pad);const step=Math.max(.2,Math.min(5,sum/nz/(line?10:4)),(hi-lo)/(line?4000:900)),n=Math.ceil((hi-lo)/step),first=new Float32Array(nx*ny).fill(NaN),last=new Float32Array(nx*ny).fill(NaN),thick=new Float32Array(nx*ny);
 for(let j=0;j<ny;j++){for(let i=0;i<nx;i++){let now=-1,from=0;const p=j*nx+i;
  for(let s=0;s<=n;s++){const z=lo+(s+.5)*step;let k=-1;if(s<n){geologyHistory.trace(m,(i+.5)*dx,line?0:(j+.5)*dy,z,q);if(zone()){const a=q.k-k0;k=Math.min(nz-1,Math.floor(nz*(parts[a]+(parts[a+1]-parts[a])*Math.max(0,Math.min(.999999,q.t/q.thick)))));}}
   if(k!==now){if(now>=0){cell.push((now*ny+j)*nx+i);top.push(from);base.push(z-step/2);thick[p]+=z-step/2-from;last[p]=z-step/2;if(!(first[p]>=0))first[p]=from;}now=k;from=z-step/2;}}}
  yield (j+1)/ny;}
 return {nx,ny,nz,dx,dy,parts,layer:o.layer,last:o.last,first,base:last,thick,pieces:{cell:Uint32Array.from(cell),top:Float32Array.from(top),base:Float32Array.from(base)},water:c.water,line,mean:thick.reduce((a,b)=>a+b,0)/Math.max(1,thick.reduce((a,b)=>a+(b>0),0)),model:m};
};
// The cell at a point of the present earth, metres below the seabed.
studioProperty.find=(g,x,y,z)=>{const q={};geologyHistory.trace(g.model,x,g.line?0:y,z,q);const a=q.k-(g.layer-2);if(a<0||a>g.last-g.layer||!(q.thick>0))return null;const i=Math.floor(x/g.dx),j=g.line?0:Math.floor(y/g.dy);if(i<0||i>=g.nx||j<0||j>=g.ny)return null;return {i,j,k:Math.min(g.nz-1,Math.floor(g.nz*(g.parts[a]+(g.parts[a+1]-g.parts[a])*Math.max(0,Math.min(.999999,q.t/q.thick)))))};};

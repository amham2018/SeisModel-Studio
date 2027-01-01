/* The near surface from first arrivals: times of shots along a line, and the velocity that explains them.
   Grid g: {nx, nz, h} with x from 0 and depth below the ground, columns first. Slowness in s/m. */
const nearLibrary=function(){
'use strict';
const {PI,max,min,abs,sqrt,round,floor,hypot,ceil,exp,cos}=Math;
const stream=seed=>{let a=(seed*2654435761+97)>>>0;return ()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}},normal=r=>sqrt(-2*Math.log(1-r()))*cos(2*PI*r());
/* First arrival times from a point on the ground at x (m) to every node */
function times(g,s,x){
 const {nx,nz,h}=g,t=new Float32Array(nx*nz).fill(1e9),px=x/h,ci=max(0,min(nx-1,round(px))),fixed=new Uint8Array(nx*nz),R=3;
 for(let i=max(0,ci-R);i<=min(nx-1,ci+R);i++)for(let j=0;j<=min(R,nz-1);j++){const d=hypot(i-px,j);if(d>R+.2)continue;let a=0;const n=max(1,round(2*d));for(let q=0;q<=n;q++)a+=s[max(0,min(nx-1,round(px+(i-px)*q/n)))*nz+round(j*q/n)];t[i*nz+j]=d*h*a/(n+1);fixed[i*nz+j]=1}
 for(let pass=0;pass<20;pass++){let moved=0;for(const di of [1,-1])for(const dj of [1,-1])for(let i=di>0?0:nx-1;i>=0&&i<nx;i+=di)for(let j=dj>0?0:nz-1,o=i*nz;j>=0&&j<nz;j+=dj){const k=o+j;if(fixed[k])continue;const a=min(i?t[k-nz]:1e9,i<nx-1?t[k+nz]:1e9),b=min(j?t[k-1]:1e9,j<nz-1?t[k+1]:1e9),c=h*s[k],d=abs(a-b),q=d<c?(a+b+sqrt(2*c*c-d*d))/2:min(a,b)+c;if(q<t[k]-1e-7){moved=max(moved,t[k]-q);t[k]=q}}if(moved<2e-5)break}
 return t;
}
const ground=(g,t,x)=>{const u=max(0,min(g.nx-1.001,x/g.h)),i=floor(u),p=u-i;return (1-p)*t[i*g.nz]+p*t[(i+1)*g.nz]};
/* The ray from a receiver on the ground back to the source. Calls put(node, length) along the way. Returns the length. */
function ray(g,t,from,to,put){
 const {nx,nz,h}=g;let x=from/h,z=.01,all=0;const sx=to/h,ds=.7,at=(i,j)=>t[max(0,min(nx-1,i))*nz+max(0,min(nz-1,j))];
 for(let n=0;n<8*nx;n++){if(hypot(x-sx,z)<1.6){const d=hypot(x-sx,z);put(round((x+sx)/2)*nz+round(z/2),d*h);return all+d*h}const i=floor(x),j=floor(z),p=x-i,q=z-j,a=at(i,j),b=at(i+1,j),c=at(i,j+1),d=at(i+1,j+1);let gx=(1-q)*(b-a)+q*(d-c),gz=(1-p)*(c-a)+p*(d-b);const m=hypot(gx,gz)||1;gx/=m;gz/=m;x=max(0,min(nx-1,x-ds*gx));z=max(0,min(nz-1,z-ds*gz));put(round(x)*nz+round(z),ds*h);all+=ds*h}return 0;
}
// Gaussian smoothing of a field, rx and rz in nodes
function smooth(a,nx,nz,rx,rz){
 const pass=(src,n,m,step,line,r)=>{if(r<.3)return src;const w=[];for(let k=0;k<=ceil(2.5*r);k++)w.push(exp(-.5*(k/r)**2));const out=new Float64Array(src.length);for(let l=0;l<m;l++)for(let i=0;i<n;i++){let v=0,c=0;for(let k=-w.length+1;k<w.length;k++){const q=i+k;if(q<0||q>=n)continue;const g=w[abs(k)];v+=g*src[l*line+q*step];c+=g}out[l*line+i*step]=v/c}return out};
 return pass(pass(a,nx,nz,nz,1,rx),nz,nx,1,nz,rz);
}
/* The line. o: L, shots, every (m, receivers), far (m). Returns picks [{s, r, t}] with the places of shots and receivers, from slowness s on g. */
function* shoot(g,s,o){
 const n=max(2,round(o.shots)),sx=Array.from({length:n},(_,i)=>o.L*(i+.5)/n),m=floor(o.L/o.every)+1,rx=Array.from({length:m},(_,i)=>i*o.every),r=stream(o.seed||1),picks=[];
 for(let k=0;k<n;k++){const t=times(g,s,sx[k]);for(let i=0;i<m;i++){const d=abs(rx[i]-sx[k]);if(d>o.far||d<.6*o.every)continue;const wild=r()<(o.wild||0);picks.push({s:k,r:i,d,t:max(0,ground(g,t,rx[i])+normal(r)*(o.noise||0)+(wild?(.02+.03*r()):0))})}yield (k+1)/n}
 return {sx,rx,picks};
}
/* A first model: the velocity at the ground and its growth with depth that fit the picks best. */
function start(picks){
 let best=[Infinity,1000,1];const use=picks.length>4000?picks.filter((_,i)=>i%ceil(picks.length/4000)===0):picks;for(let v=300;v<4200;v*=1.06)for(let k=.05;k<12;k*=1.25){let e=0;for(const p of use)e+=abs(p.t-2/k*Math.asinh(k*p.d/(2*v)));if(e<best[0])best=[e,v,k]}return {v:best[1],k:best[2]};
}
const vertical=(g,v,k,top=6500)=>{const s=new Float64Array(g.nx*g.nz);for(let i=0;i<g.nx;i++)for(let j=0;j<g.nz;j++)s[i*g.nz+j]=1/min(top,v+k*j*g.h);return s};
/* The inversion, as a generator: rays through the present model, misfits spread along them, smooth first and sharper later. */
function* invert(g,line,s0,{rounds=12,wide=120,tall=30,narrow=30,low=6,vmin=250,vmax=6500}={}){
 const {nx,nz,h}=g,{sx,rx,picks}=line;let s=Float64Array.from(s0),fit=[],hits=null,best=null;const by=sx.map(()=>[]);for(const p of picks)by[p.s].push(p);
 for(let n=0;n<=rounds;n++){
  const up=new Float64Array(nx*nz),down=new Float64Array(nx*nz),all=[];hits=new Float32Array(nx*nz);const miss=[];for(let k=0;k<sx.length;k++){if(!by[k].length)continue;const t=times(g,s,sx[k]);for(const p of by[k]){p.made=ground(g,t,rx[p.r]);miss.push([p,t])}yield {n,done:(n+.6*(k+1)/sx.length)/(rounds+1),s,fit}}
  // Picks far off the others count less.
  const errs=miss.map(([p])=>abs(p.t-p.made)).sort((a,b)=>a-b),mid=max(1e-4,errs[errs.length>>1]),cut=max(.002,4*mid);let e=0,w=0;for(const [p] of miss){const d=p.t-p.made,q=min(1,cut/max(1e-9,abs(d)));p.weight=q;e+=q*d*d;w+=q}fit.push(sqrt(e/w));if(!best||fit.at(-1)<best.e)best={e:fit.at(-1),s:s.slice()};
  let c=0;const rays=[];for(const [p,t] of miss){const cells=[];const len=ray(g,t,rx[p.r],sx[p.s],(k,d)=>cells.push(k,d));if(!len)continue;rays.push([p,cells]);let time=0;for(let q=0;q<cells.length;q+=2)time+=cells[q+1]*s[cells[q]];const r=p.weight*(p.t-p.made)/max(1e-4,time);for(let q=0;q<cells.length;q+=2){const k=cells[q],d=cells[q+1];hits[k]+=d/h;up[k]+=d*r;down[k]+=d}if(++c%400===0)yield {n,done:(n+.6+.4*c/miss.length)/(rounds+1),s,fit}}
  if(n===rounds)break;const f=n/max(1,rounds-1),rX=wide*(narrow/wide)**f/h,rZ=tall*(low/tall)**f/h,a=smooth(up,nx,nz,rX,rZ),b=smooth(down,nx,nz,rX,rZ);let mean=0;for(const v of b)mean+=v;mean/=b.length;const go=new Float64Array(s.length);for(let k=0;k<s.length;k++)go[k]=a[k]/(b[k]+.02*mean);
  // The length of the step that explains most of the misfit along these rays
  let top=0,under=0;for(const [p,cells] of rays){let t=0;for(let q=0;q<cells.length;q+=2)t+=cells[q+1]*s[cells[q]]*go[cells[q]];top+=p.weight*t*(p.t-p.made);under+=p.weight*t*t}const step=under?max(.5,min(6,top/under)):1,next=new Float64Array(s.length);for(let k=0;k<s.length;k++)next[k]=min(1/vmin,max(1/vmax,s[k]*(1+max(-.45,min(.8,step*go[k])))));s=next;
 }
 return {s:best.s,fit,hits,best:best.e};
}
// Time straight down to a depth, one value per column (s)
function down(g,s,depth){const out=new Float64Array(g.nx);for(let i=0;i<g.nx;i++){let t=0;for(let z=.5;z<depth/g.h;z++)t+=g.h*s[i*g.nz+min(g.nz-1,floor(z+.5))];out[i]=t}return out}
/* A weathered zone on top of velocities v (m/s). o: thick (m), slow (m/s), rough (0–1), valley (m deep), lens. Returns the new velocities. */
function weather(g,v,o){
 const r=stream((o.seed||1)*13+1),waves=Array.from({length:9},(_,i)=>[2*PI*(i+1.5)*(.8+.4*r())/(g.nx*g.h),2*PI*r(),1/sqrt(i+1)]),out=Float32Array.from(v),L=(g.nx-1)*g.h;
 for(let i=0;i<g.nx;i++){const x=i*g.h;let w=0;for(const [k,p,a] of waves)w+=a*Math.sin(k*x+p);const u=(x-.62*L)/(.09*L),base=max(2,o.thick*(1+.45*(o.rough||0)*w)+(o.valley||0)*max(0,1-u*u));for(let j=0;j<g.nz;j++){const z=j*g.h,k=i*g.nz+j,a=z/base;if(a<1)out[k]=min(out[k],o.slow*(1+.6*a));else if(a<2)out[k]=min(out[k],o.slow*1.6+(a-1)*max(0,v[k]-o.slow*1.6));if(o.lens&&abs(x-.27*L)<.07*L&&z>o.thick*.5&&z<o.thick*1.6+20)out[k]=o.lens}}return out;
}
return {stream,times,ground,ray,smooth,shoot,start,vertical,invert,down,weather};
};
const nearSurface=nearLibrary();
if(typeof module!=='undefined')module.exports=nearSurface;

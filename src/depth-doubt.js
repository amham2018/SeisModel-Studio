/* How sure is the depth of a surface? The time of the surface is known, the velocity above it is not. Many possible depths are drawn that
   agree with the wells, and every one is searched for the trap: crest, spill point, area and volume.
   g: {nx, ny, dx, dy, z} with z (m) across then along, NaN where the surface is missing. Depths grow downwards. */
const depthDoubt=(()=>{
'use strict';
const {PI,sin,cos,max,min,sqrt,round,floor,ceil,hypot,exp,log}=Math;
const stream=seed=>{let a=(seed*2654435761+17)>>>0;return ()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}},normal=r=>sqrt(-2*log(1-r()))*cos(2*PI*r());
// Likeness of the error at two places a distance d apart
const like=(d,R)=>exp(-((d/R)**2));
function solve(A,n){const L=new Float64Array(n*n);for(let i=0;i<n;i++)for(let j=0;j<=i;j++){let s=A[i*n+j];for(let k=0;k<j;k++)s-=L[i*n+k]*L[j*n+k];L[i*n+j]=i===j?sqrt(max(s,1e-12)):s/L[j*n+j]}return b=>{const x=Float64Array.from(b);for(let i=0;i<n;i++){for(let k=0;k<i;k++)x[i]-=L[i*n+k]*x[k];x[i]/=L[i*n+i]}for(let i=n-1;i>=0;i--){for(let k=i+1;k<n;k++)x[i]-=L[k*n+i]*x[k];x[i]/=L[i*n+i]}return x}}
/* What the wells say: weights that bring any draw to them. o: {error (share of depth), range (m), tie (m), pick (m), bed (m, datum of z)} */
function setup(g,wells,o){
 const n=wells.length,{nx,ny,dx,dy}=g,N=nx*ny,A=new Float64Array(n*n),s=w=>max(1,o.error*max(1,w.z-o.bed));for(let i=0;i<n;i++)for(let j=0;j<n;j++)A[i*n+j]=like(hypot(wells[i].x-wells[j].x,wells[i].y-wells[j].y),o.range)+(i===j?(o.tie/s(wells[i]))**2+1e-6:0);
 const back=n?solve(A,n):null,near=new Float32Array(N*n);for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)for(let i=0;i<n;i++)near[(y*nx+x)*n+i]=like(hypot(x*dx-wells[i].x,y*dy-wells[i].y),o.range);
 // What is left of the error at each place, as a share of what it is without wells
 const left=new Float32Array(N).fill(1);if(n)for(let k=0;k<N;k++){const b=near.subarray(k*n,k*n+n),x=back(b);let v=1;for(let i=0;i<n;i++)v-=b[i]*x[i];left[k]=sqrt(max(0,v))}
 return {n,back,near,left,s,wells};
}
// A smooth random field of size 1: waves of random direction, drawn on a coarse net and read between its nodes
function field(g,R,r){
 const {nx,ny,dx,dy}=g,step=R/6,a=ceil((nx-1)*dx/step)+2,b=ny>1?ceil((ny-1)*dy/step)+2:1,W=64,kx=new Float64Array(W),ky=new Float64Array(W),p=new Float64Array(W);for(let i=0;i<W;i++){kx[i]=sqrt(2)/R*normal(r);ky[i]=sqrt(2)/R*normal(r);p[i]=2*PI*r()}
 const at=(x,y)=>{let s=0;for(let i=0;i<W;i++)s+=cos(kx[i]*x+ky[i]*y+p[i]);return s*sqrt(2/W)};if(a*b>=nx*ny)return {at,all(out){for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)out[y*nx+x]=at(x*dx,y*dy);return out}};
 return {at,all(out){const q=new Float64Array(a*b);for(let j=0;j<b;j++)for(let i=0;i<a;i++)q[j*a+i]=at(i*step,j*step);for(let y=0;y<ny;y++){const v=y*dy/step,j=min(floor(v),max(0,b-2)),t=v-j;for(let x=0;x<nx;x++){const u=x*dx/step,i=min(floor(u),a-2),s=u-i,k=j*a+i;let w=(1-s)*q[k]+s*q[k+1];if(b>1)w=(1-t)*w+t*((1-s)*q[k+a]+s*q[k+a+1]);out[y*nx+x]=w}}return out}};
}
// One possible depth of the surface
function draw(g,S,o,r,out=new Float32Array(g.nx*g.ny)){
 const f=field(g,o.range,r),N=out.length,{n}=S;f.all(out);let x=null;if(n)x=S.back(S.wells.map(w=>f.at(w.x,w.y)+normal(r)*o.tie/S.s(w)));const fine=o.pick?field(g,o.range/5,r).all(new Float32Array(N)):null;
 for(let k=0;k<N;k++){let e=out[k];for(let i=0;i<n;i++)e-=S.near[k*n+i]*x[i];out[k]=g.z[k]+e*o.error*max(0,g.z[k]-o.bed)+(fine?o.pick*fine[k]:0)}return out;
}
/* The traps of a surface: the spill depth of a place is the deepest point of its easiest way out. Returns spill depths and a list of traps. */
function traps(g,z,least=5){
 const {nx,ny}=g,N=nx*ny,out=new Float32Array(N).fill(NaN),done=new Uint8Array(N),key=[],val=[];
 const push=(k,v)=>{let i=key.length;key.push(k);val.push(v);while(i){const p=i-1>>1;if(key[p]<=k)break;key[i]=key[p];val[i]=val[p];i=p}key[i]=k;val[i]=v},pop=()=>{const v=val[0],K=key.pop(),V=val.pop(),n=key.length;if(n){let i=0;for(;;){let c=2*i+1;if(c>=n)break;if(c+1<n&&key[c+1]<key[c])c++;if(key[c]>=K)break;key[i]=key[c];val[i]=val[c];i=c}key[i]=K;val[i]=V}return v};
 const sides=(k,f)=>{const x=k%nx,y=(k-x)/nx;if(x)f(k-1);if(x<nx-1)f(k+1);if(y)f(k-nx);if(y<ny-1)f(k+nx)},edge=k=>{const x=k%nx,y=(k-x)/nx;return x===0||x===nx-1||ny>1&&(y===0||y===ny-1)};
 // From the edges inwards, always the shallowest place first.
 for(let k=0;k<N;k++)if(z[k]===z[k]){let open=edge(k);if(!open)sides(k,m=>{if(z[m]!==z[m])open=true});if(open){done[k]=1;out[k]=z[k];push(z[k],k)}}
 while(key.length){const k=pop();sides(k,m=>{if(done[m]||z[m]!==z[m])return;done[m]=1;out[m]=max(z[m],out[k]);push(out[m],m)})}
 const mark=new Int32Array(N),list=[];for(let s=0;s<N;s++){if(mark[s]||!(out[s]-z[s]>1e-3))continue;const id=list.length+1,cells=[s];mark[s]=id;let crest=s;for(let i=0;i<cells.length;i++){const k=cells[i];if(z[k]<z[crest])crest=k;sides(k,m=>{if(!mark[m]&&out[m]-z[m]>1e-3&&Math.abs(out[m]-out[s])<1e-3){mark[m]=id;cells.push(m)}})}list.push({id,cells,crest,top:z[crest],spill:out[s],high:out[s]-z[crest]})}
 return {out,mark,list:list.filter(t=>t.high>=least)};
}
// Rock between the surface and the spill depth, no thicker than the bed (m3, or m2 on a line)
const rock=(g,z,t,thick)=>{let v=0;for(const k of t.cells)v+=min(thick,t.spill-z[k]);return v*g.dx*(g.ny>1?g.dy:1)};
/* Many draws. place: cell where the trap is expected. Yields its progress; returns what the draws say. */
function* run(g,wells,o){
 const S=setup(g,wells,o),r=stream(o.seed||1),N=g.nx*g.ny,inside=new Float32Array(N),mean=new Float64Array(N),sq=new Float64Array(N),z=new Float32Array(N),list=[],seen=[],base=traps(g,g.z,o.least),want=base.list.filter(t=>o.place===undefined||t.cells.includes(o.place)).sort((a,b)=>rock(g,g.z,b,o.thick)-rock(g,g.z,a,o.thick))[0]||null,at=want?want.crest:o.place,zone=want?new Set(want.cells):null;
 for(let i=0;i<o.draws;i++){draw(g,S,o,r,z);const T=traps(g,z,o.least);let best=null,bv=0;for(const t of T.list){if(zone&&!t.cells.some(k=>zone.has(k)))continue;const v=rock(g,z,t,o.thick);if(v>bv){bv=v;best=t}}if(best)for(const k of best.cells)inside[k]++;for(let k=0;k<N;k++){mean[k]+=z[k];sq[k]+=z[k]*z[k]}list.push({volume:bv,crest:best?best.top:NaN,spill:best?best.spill:NaN,high:best?best.high:0,area:best?best.cells.length*g.dx*(g.ny>1?g.dy:1):0,at:z[at],hit:!!best&&best.cells.includes(at),place:best?best.crest:-1});if(i<12)seen.push(z.slice());if(i%10===9)yield (i+1)/o.draws}
 const n=o.draws,sd=new Float32Array(N);for(let k=0;k<N;k++){inside[k]/=n;mean[k]/=n;sd[k]=sqrt(max(0,sq[k]/n-mean[k]**2))}return {base,want,at,inside,mean,sd,list,seen,left:S.left,chance:list.filter(q=>q.volume>0).length/n,hit:list.filter(q=>q.hit).length/n};
}
const part=(a,p)=>{const s=[...a].filter(v=>v===v).sort((x,y)=>x-y);if(!s.length)return NaN;const u=p*(s.length-1),i=floor(u);return s[i]+(s[min(s.length-1,i+1)]-s[i])*(u-i)};
/* Where one more well takes most of the doubt away from the trap: the mean error that is left over the trap and its rim. */
function nextWell(g,wells,o,inside){
 const {nx,ny}=g,cells=[];for(let k=0;k<nx*ny;k++)if(inside[k]>.02&&g.z[k]===g.z[k])cells.push(k);if(!cells.length)return null;const some=cells.filter((_,i)=>i%ceil(cells.length/150)===0),step=max(1,ceil(sqrt(nx*ny/500))),doubt=list=>{const n=list.length,A=new Float64Array(n*n);for(let i=0;i<n;i++)for(let j=0;j<n;j++)A[i*n+j]=like(hypot(list[i].x-list[j].x,list[i].y-list[j].y),o.range)+(i===j?1e-4:0);const f=n?solve(A,n):null;let s=0;for(const k of some){const x=k%nx*g.dx,y=floor(k/nx)*g.dy;let v=1;if(n){const b=list.map(w=>like(hypot(x-w.x,y-w.y),o.range)),q=f(b);for(let i=0;i<n;i++)v-=b[i]*q[i]}s+=sqrt(max(0,v))*o.error*max(0,g.z[k]-o.bed)}return s/some.length};
 const now=doubt(wells);let best=null;for(let y=0;y<ny;y+=ny>1?step:1)for(let x=0;x<nx;x+=ny>1?step:max(1,ceil(nx/120))){const k=y*nx+x;if(g.z[k]!==g.z[k])continue;const d=doubt([...wells,{x:x*g.dx,y:y*g.dy,z:g.z[k]}]);if(!best||d<best.then)best={k,x:x*g.dx,y:y*g.dy,then:d}}return best&&{...best,now};
}
return {like,setup,field,draw,traps,rock,run,part,nextWell,stream};
})();
if(typeof module!=='undefined')module.exports=depthDoubt;

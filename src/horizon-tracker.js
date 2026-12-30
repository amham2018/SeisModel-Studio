// Follows a reflection through a 3D volume from a few seeds. Traces join in order of their likeness, best first.
// Kept in one function so that it can run anywhere.
function horizonTrackerLibrary(){
 const {abs,max,min,floor,round,sqrt}=Math;
 // Nearest event of a trace to sample k, as a fraction of a sample, or NaN.
 function snap(a,o,ns,k,event,reach){
  const c=round(k),lo=max(1,c-reach),hi=min(ns-2,c+reach);let best=-1,top=-Infinity;
  if(event==='none')return k>=0&&k<=ns-1?k:NaN;
  if(event==='zero'){for(let j=max(0,c-reach);j<=min(ns-2,c+reach);j++)if(a[o+j]<0&&a[o+j+1]>=0){const q=j+a[o+j]/(a[o+j]-a[o+j+1]),d=-abs(q-k);if(d>top){top=d;best=q;}}return best<0?NaN:best;}
  const s=event==='trough'?-1:1;
  for(let j=lo;j<=hi;j++){const v=s*a[o+j];if(v>0&&v>=s*a[o+j-1]&&v>=s*a[o+j+1]){const w=v*(1-.5*abs(j-k)/(reach+1));if(w>top){top=w;best=j;}}}
  if(best<0)return NaN;const p=a[o+best-1],q=a[o+best],r=a[o+best+1],d=p-2*q+r;return d?best+max(-.5,min(.5,.5*(p-r)/d)):best;
 }
 // Correlation of two windows of ± half samples around p and q. 1 means the same shape.
 function alike(a,o1,p,o2,q,ns,half){
  let xy=0,xx=0,yy=0;for(let j=-half;j<=half;j++){const i=p+j,k=q+j;if(i<0||k<0||i>=ns||k>=ns)continue;const u=a[o1+i],v=a[o2+k];xy+=u*v;xx+=u*u;yy+=v*v;}
  return xx>0&&yy>0?xy/sqrt(xx*yy):0;
 }
 // seeds: [x, y, sample]. o: event, reach (largest step between traces, samples), half (window), limit (lowest likeness). Yields the number of traces so far.
 function* track(a,{nx,ny,ns},seeds,{event='peak',reach=4,half=10,limit=.6}={}){
  const N=nx*ny,at=new Float32Array(N).fill(NaN),score=new Float32Array(N),from=new Int32Array(N).fill(-1),key=[],node=[],place=[],root=[];let count=0;
  const swap=(i,j)=>{for(const h of [key,node,place,root]){const t=h[i];h[i]=h[j];h[j]=t;}};
  const push=(k,n,p,r)=>{let i=key.length;key.push(k);node.push(n);place.push(p);root.push(r);while(i){const u=(i-1)>>1;if(key[u]>=key[i])break;swap(i,u);i=u;}};
  const pop=()=>{const out=[key[0],node[0],place[0],root[0]],e=key.length-1;swap(0,e);for(const h of [key,node,place,root])h.pop();let i=0;for(;;){let m=i;const l=2*i+1;if(l<e&&key[l]>key[m])m=l;if(l+1<e&&key[l+1]>key[m])m=l+1;if(m===i)break;swap(i,m);i=m;}return out;};
  const first=seeds.map(([x,y,k])=>({n:y*nx+x,k:snap(a,(y*nx+x)*ns,ns,k,event,reach)})).filter(s=>s.k===s.k);
  first.forEach((s,i)=>push(2,s.n,s.k,i));
  while(key.length){
   const [r,n,k,s]=pop();if(at[n]===at[n])continue;at[n]=k;score[n]=min(1,r);from[n]=s;count++;const x=n%nx,y=(n-x)/nx,p=round(k),o=n*ns,sp=round(first[s].k),so=first[s].n*ns;
   for(const [i,j] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){
    if(i<0||j<0||i>=nx||j>=ny)continue;const m=j*nx+i;if(at[m]===at[m])continue;let best=-2,lag=0;for(let l=-reach;l<=reach;l++){const c=alike(a,o,p,m*ns,p+l,ns,half);if(c>best){best=c;lag=l;}}
    const q=snap(a,m*ns,ns,p+lag,event,max(1,reach>>1));if(!(abs(q-k)<=reach+.5))continue;const c=.7*best+.3*alike(a,so,sp,m*ns,round(q),ns,half);if(c>=limit)push(c,m,q,s);
   }
   if(count%1500===0)yield count;
  }
  return {at,score,from,count};
 }
 // Median of 3 × 3 traces, over the traces that have a pick.
 function smooth(at,nx,ny){const out=at.slice(),v=[];for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){if(!(at[y*nx+x]===at[y*nx+x]))continue;v.length=0;for(let j=max(0,y-1);j<=min(ny-1,y+1);j++)for(let i=max(0,x-1);i<=min(nx-1,x+1);i++){const q=at[j*nx+i];if(q===q)v.push(q);}v.sort((p,q)=>p-q);const m=v.length>>1;out[y*nx+x]=v.length%2?v[m]:(v[m-1]+v[m])/2;}return out;}
 return {snap,alike,track,smooth};
}
const horizonTracker=horizonTrackerLibrary();

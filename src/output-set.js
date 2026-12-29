// Sections derived from a set of angle stacks, and the rock properties on the samples of the seismic.
const outputMath=(()=>{
 const rad=Math.PI/180;
 // Mean of sin² over the five angles of a stack.
 const lean=([a,b])=>{let s=0;for(let k=0;k<5;k++)s+=Math.sin((a+(b-a)*k/4)*rad)**2/5;return s;};
 // R = A + B·sin²θ, least squares over the stacks.
 function fit(stacks,ranges){
  const x=ranges.map(lean),n=x.length,mean=x.reduce((s,v)=>s+v,0)/n,d=x.reduce((s,v)=>s+(v-mean)**2,0),len=stacks[0].length,A=new Float32Array(len),B=new Float32Array(len);
  if(n<2||d<1e-8)throw Error('The angle ranges are too close to fit a gradient.');
  for(let i=0;i<len;i++){let y=0,q=0;for(let k=0;k<n;k++){y+=stacks[k][i]/n;q+=(x[k]-mean)*stacks[k][i];}B[i]=q/d;A[i]=y-B[i]*mean;}
  return {A,B};
 }
 const mean=stacks=>{const out=new Float32Array(stacks[0].length);for(const a of stacks)for(let i=0;i<out.length;i++)out[i]+=a[i]/stacks.length;return out;};
 // Slope m of the background B = m·A: the main axis of the cloud, with the strongest departures left out of the later passes.
 // Noise reaches B far more than A, so the axis is found in p = √n·mean and q = √d·B, where noise of equal strength in the stacks is equal in both.
 function trend(A,B,ranges){
  const x=ranges.map(lean),n=x.length,mean=x.reduce((s,v)=>s+v,0)/n,d=x.reduce((s,v)=>s+(v-mean)**2,0),P=Math.sqrt(n),Q=Math.sqrt(d);
  let s=0,limit=Infinity;for(let pass=0;pass<4;pass++){let pp=0,qq=0,pq=0,e=0,k=0;for(let i=0;i<A.length;i++){const p=P*(A[i]+mean*B[i]),q=Q*B[i];if(!p&&!q||Math.abs(q-s*p)>limit)continue;pp+=p*p;qq+=q*q;pq+=p*q;}if(!pq)break;s=Math.tan(.5*Math.atan2(2*pq,pp-qq));for(let i=0;i<A.length;i++)if(A[i]||B[i]){e+=(Q*B[i]-s*P*(A[i]+mean*B[i]))**2;k++;}limit=1.5*Math.sqrt(e/k);}
  return s*P/(Q-s*P*mean)||0;
 }
 // The projection A·cos χ + B·sin χ that leaves nothing of the background B = m·A.
 const fluidAngle=m=>{let x=Math.atan2(-1,m)/rad;if(x>90)x-=180;if(x<=-90)x+=180;return x;};
 const project=(A,B,chi)=>{const c=Math.cos(chi*rad),s=Math.sin(chi*rad);return A.map((a,i)=>a*c+B[i]*s);};
 // Relative impedance: the running sum of a zero-phase section, without its slow drift. window in samples.
 function relative(a,ns,window){
  const out=new Float32Array(a.length),h=Math.max(2,Math.round(window/2)),sum=new Float64Array(ns+1);
  for(let o=0;o<a.length;o+=ns){let s=0;const run=new Float64Array(ns);for(let j=0;j<ns;j++){s+=2*a[o+j]-(j?0:a[o]);run[j]=s-a[o+j];}
   for(let pass=0;pass<2;pass++){for(let j=0;j<ns;j++)sum[j+1]=sum[j]+run[j];const smooth=run.map((_,j)=>{const p=Math.max(0,j-h),q=Math.min(ns,j+h+1);return (sum[q]-sum[p])/(q-p);});for(let j=0;j<ns;j++)run[j]-=smooth[j];}
   out.set(run,o);}
  return out;
 }
 // Rock at every sample of one trace: Vp, Vs, density, layer and the reflection coefficient at vertical incidence.
 function rock(c,x,y,out){
  const col=earthColumn(c,x,y),p=overlayVelocityColumn(c,x,y),depth=c.domain==='Depth',axis=depth?p.cuts:p.times.map(t=>1000*t),step=depth?c.dz:c.dt,n=p.vp.length,vs=new Float64Array(n),rho=new Float64Array(n),layer=new Int16Array(n);
  for(let k=0;k<n;k++){const z=(p.cuts[k]+p.cuts[k+1])/2;vs[k]=earthProperty('shear',c,col,z);rho[k]=z<(col.water||0)?1.03:earthProperty('density',c,col,z);let q=0;const b=col.bounds||[];while(q<b.length&&b[q]<=z)q++;layer[k]=z<(col.water||0)?0:q+1;}
  const base=(y*c.nx+x)*c.ns;out.r.fill(0,base,base+c.ns);
  for(let j=0,k=0;j<c.ns;j++){const v=j*step;while(k<n-1&&axis[k+1]<=v)k++;const i=base+j;out.vp[i]=p.vp[k];out.vs[i]=vs[k];out.rho[i]=rho[k];out.layer[i]=layer[k];}
  for(let k=1;k<n;k++){const a=p.vp[k-1]*rho[k-1],b=p.vp[k]*rho[k],j=Math.round(axis[k]/step);if(j<c.ns)out.r[base+j]+=(b-a)/(b+a);}
 }
 // Depth and two-way time of every layer boundary.
 function horizons(c,tick){
  const rows=['layer_base,inline,crossline,x_m,y_m,depth_m,twt_ms'];if(c.importGrid)return null;
  for(let i=0;i<c.nx*c.ny;i++){const x=i%c.nx,y=Math.floor(i/c.nx),col=earthColumn(c,x,y),p=overlayVelocityColumn(c,x,y),q=geom(c,x,y,0);let k=0,last=NaN;(col.bounds||[]).forEach((z,n)=>{if(!(z<=p.cuts.at(-1))||z===last)return;last=z;while(k<p.cuts.length-2&&p.cuts[k+1]<z)k++;const t=1000*(p.times[k]+(p.times[k+1]-p.times[k])*(z-p.cuts[k])/(p.cuts[k+1]-p.cuts[k]));rows.push([n+1,q.il,q.xl,q.mx.toFixed(1),q.my.toFixed(1),z.toFixed(2),t.toFixed(2)].join(','));});}
  return rows.join('\n')+'\n';
 }
 return {lean,fit,mean,trend,fluidAngle,project,relative,rock,horizons};
})();

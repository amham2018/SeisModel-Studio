// Velocity analysis of midpoint gathers: semblance, automatic picks of the velocity that flattens migrated gathers, and the
// interval velocity that follows from them.
// Semblance of a gather for level times every `every` samples. bend(j, q) is the curvature 1/V² of velocity q at sample j, less that
// of a migration already applied. mute limits the stretch of unmigrated gathers; 0 for gathers that are muted already.
function velocityScan(a,{count,ns,dt,max,mute=0,half=8},bend,speeds,every=1){
 const rows=Math.floor((ns-1)/every)+1,out=new Float32Array(rows*speeds),top=new Float64Array(ns+1),low=new Float64Array(ns+1),energy=new Float32Array(rows);let most=0;
 for(let q=0;q<speeds;q++){
  for(let j=0;j<ns;j++){
   const t=j*dt,c=bend(j,q)/(dt*dt);let s=0,e=0,n=0;
   for(let i=0;i<count;i++){const x=max*i/(count-1),u=j*j+x*x*c;if(!(u>=0))continue;const p=Math.sqrt(u),k=Math.floor(p),f=p-k,o=i*ns+k;if(k+1>=ns||mute&&x&&p*dt>t*(1+mute))continue;const v=f?a[o]*(1-f)+a[o+1]*f:a[o];if(!Number.isFinite(v))continue;s+=v;e+=v*v;n++;}
   // One or two traces always agree, so they say nothing.
   top[j+1]=top[j]+(n>2?s*s/n:0);low[j+1]=low[j]+(n>2?e:0);
  }
  for(let r=0;r<rows;r++){const j=r*every,lo=Math.max(0,j-half),hi=Math.min(ns,j+half+1),e=low[hi]-low[lo];out[r*speeds+q]=e>0?(top[hi]-top[lo])/e:0;energy[r]=Math.max(energy[r],e);most=Math.max(most,e);}
 }
 // Quiet parts fade, because weak artefacts can look coherent.
 for(let r=0;r<rows;r++)for(let q=0;q<speeds;q++)out[r*speeds+q]*=energy[r]/(energy[r]+.004*most||1);
 return {out,rows,speeds,every,energy};
}
const velocityRatios=Array.from({length:45},(_,i)=>.78*(1.28/.78)**(i/44));
// Ratio of the flattening velocity to the one used, from one migrated gather: [{j, ratio, weight}] at the times of its reflections.
function velocityPicks(gather,o,rms){
 const R=velocityRatios,{out,rows,speeds,every,energy}=velocityScan(gather,o,(j,q)=>(1/R[q]**2-1)/rms(j)**2,R.length,2),best=new Float32Array(rows),list=[],high=energy.reduce((a,b)=>Math.max(a,b),0);
 for(let r=0;r<rows;r++)for(let q=0;q<speeds;q++)best[r]=Math.max(best[r],out[r*speeds+q]);
 for(let r=1;r<rows-1;r++){
  // Peaks of energy times semblance stand for reflections. Side lobes next to a stronger peak do not count.
  const e=k=>energy[k]*best[k],wide=Math.ceil(2.5*(o.half||8)/every);let peak=true;for(let k=Math.max(0,r-wide);peak&&k<=Math.min(rows-1,r+wide);k++)peak=k<r?e(k)<e(r):e(k)<=e(r);if(!peak||best[r]<.45||energy[r]<.02*high)continue;
  let q=0;for(let k=1;k<speeds;k++)if(out[r*speeds+k]>out[r*speeds+q])q=k;if(!q||q===speeds-1)continue;
  const [a,b,c]=[-1,0,1].map(k=>out[r*speeds+q+k]),bow=a-2*b+c,d=bow<0?.5*(a-c)/bow:0;
  // A sharp peak is a sure pick. A flat one says little about the velocity.
  list.push({j:r*every,ratio:R[0]*(R[1]/R[0])**(q+d),weight:b*b*Math.sqrt(energy[r]/high)*Math.min(1,-bow*40)});
 }
 return list;
}
// Smooth field of the ratio on [midpoint][level], from picks weighted over time and distance. Without picks nearby it stays near 1.
function velocityField(picks,o){
 // Picks far from their neighbours are left out of a second pass.
 const {levels,every}=o,rough=velocitySpread(picks,o),near=picks.map((list,i)=>list.filter(p=>Math.abs(Math.log(p.ratio/rough[i*levels+Math.min(levels-1,Math.round(p.j/every))]))<.06));
 return velocitySpread(near,o);
}
function velocitySpread(picks,{levels,every,dt,step,along=300,down=.2}){
 const n=picks.length,x=new Float64Array(n*levels),w=new Float64Array(n*levels);
 picks.forEach((list,i)=>{for(const {j,ratio,weight} of list)for(let m=0;m<levels;m++){const g=weight*Math.exp(-.5*((m*every-j)*dt/down)**2);x[i*levels+m]+=g*Math.log(ratio);w[i*levels+m]+=g;}});
 const reach=Math.ceil(3*along/step),taps=Array.from({length:reach+1},(_,k)=>Math.exp(-.5*(k*step/along)**2)),out=new Float32Array(n*levels);
 for(let i=0;i<n;i++)for(let m=0;m<levels;m++){let s=0,q=0;for(let k=Math.max(0,i-reach);k<=Math.min(n-1,i+reach);k++){const g=taps[Math.abs(k-i)];s+=g*x[k*levels+m];q+=g*w[k*levels+m];}out[i*levels+m]=Math.exp(s/(q+.002));}
 // Below the last reflection and above the first one the nearest value holds.
 for(let i=0;i<n;i++){const sure=m=>{let q=0;for(let k=Math.max(0,i-reach);k<=Math.min(n-1,i+reach);k++)q+=taps[Math.abs(k-i)]*w[k*levels+m];return q>.02;};let a=0,b=levels-1;while(a<levels&&!sure(a))a++;while(b>=0&&!sure(b))b--;if(a>b)continue;for(let m=0;m<a;m++)out[i*levels+m]=out[i*levels+a];for(let m=b+1;m<levels;m++)out[i*levels+m]=out[i*levels+b];}
 return out;
}
// Weighted median distance of the picks from 1.
function velocityOff(picks){const all=picks.flat().map(p=>[Math.abs(p.ratio-1),p.weight]).sort((a,b)=>a[0]-b[0]),half=all.reduce((s,p)=>s+p[1],0)/2;let s=0;for(const [v,w] of all){s+=w;if(s>=half)return v;}return 0;}
// Root-mean-square velocity down each column, from interval velocities at levels.
function velocityMean(interval,levels){const out=new Float32Array(interval.length);for(let o=0;o<out.length;o+=levels){let s=0;out[o]=interval[o];for(let m=1;m<levels;m++){s+=(interval[o+m-1]**2+interval[o+m]**2)/2;out[o+m]=Math.sqrt(s/m);}}return out;}
// Interval velocity of the updated mean velocity, after Dix. Changes stay within a quarter at a time.
function velocityUpdate(interval,ratio,levels){
 const mean=velocityMean(interval,levels),out=new Float32Array(interval.length);
 for(let o=0;o<out.length;o+=levels){
  const u=Array.from({length:levels},(_,m)=>m*(mean[o+m]*ratio[o+m])**2),v=Array.from({length:levels},(_,m)=>m*mean[o+m]**2),r=u.map((_,m)=>{const a=Math.max(0,m-1),b=Math.min(levels-1,m+1),q=(u[b]-u[a])/(v[b]-v[a]);return Math.max(.75,Math.min(1.33,Math.sqrt(Math.max(0,q))||1));});
  for(let m=0;m<levels;m++){let s=0,n=0;for(let k=Math.max(0,m-2);k<=Math.min(levels-1,m+2);k++){s+=r[k];n++;}out[o+m]=interval[o+m]*s/n;}
 }
 return out;
}

// Point source in a 2D model. A 2D run has a line source, whose waves spread in the plane only. The wave of a point source is the
// integral of 2D runs over the wavenumber k across the line, where k adds the term k²p to the wave equation. Turning the path of
// integration to k² = -iω·f makes that term f·∂p/∂t, a uniform fade of the pressure at the rate f·v². The integrand then
// decays without oscillating, so a few runs with different fades give the 3D pressure on the line of the source.
// As few runs as reach the accuracy, which grows with the record length and the range of velocities.
function wavePointPlan(q){let r;for(let runs=5;runs<=14;runs++){r=wavePointFit(q,runs);if(r.error<.003)break}return r}
/* Range of the squared speed at which waves of a rock spread across the line, which sets their fade: the derivative of ω² by the squared
   wavenumber across the axis, over all directions. The method needs it above zero. It is not where a shear wave front folds. */
function wavePointReach(vp,vs,eps=0,delta=0){
 if(!eps&&!delta)return [vs?vs*vs:vp*vp,vp*vp];
 const c33=vp*vp,c55=vs*vs,c11=c33*(1+2*eps),m=c33-c55,q=2*delta*c33*m+m*m,t=c11+c55;let lo=Infinity,hi=0;
 for(let i=0;i<=30;i++){const a=Math.sin(i*Math.PI/60)**2,b=1-a,tr=t*a+(c33+c55)*b,mix=c11*c33+c55*c55-q,det=c11*c55*a*a+c33*c55*b*b+mix*a*b,D=Math.sqrt(Math.max(1e-12*tr*tr,tr*tr-4*det)),e=(tr*t-2*(2*c11*c55*a+mix*b))/D;hi=Math.max(hi,(t+e)/2);lo=Math.min(lo,(t+(vs?-e:e))/2);}
 return [lo,hi];
}
function wavePointFit({vmin,vmax,freq,record,elastic=false},runs){
 // A run fades by exp(-f·c) with c = v²t/2. The weights make the sum equal the integral for every c from the first arrivals to the last.
 // Elastic runs record velocities, whose near field close to the shot depends on shorter times.
 const least=vmin*vmin/(3*freq)/2/(elastic?8:1),R=Math.max(4,vmax*vmax*record/2/least),M=48,cs=Array.from({length:M},(_,m)=>R**(m/(M-1)));let best=null;
 for(let lo=.05;lo<1.6;lo*=1.15)for(let hi=.7;hi<4;hi*=1.15){
  const a=lo/Math.sqrt(R),u=Array.from({length:runs},(_,i)=>a*(hi/a)**(i/(runs-1))),rows=cs.map(c=>u.map(v=>Math.exp(-c*v*v)*Math.sqrt(c/Math.PI)*2)),w=wavePointSolve(rows,runs);
  if(!w.every(v=>v>0))continue;const error=Math.max(...rows.map(r=>Math.abs(r.reduce((s,v,i)=>s+v*w[i],0)-1)));if(!best||error<best.error)best={error,u,w};
 }
 return {error:best.error,fades:best.u.map(v=>v*v/least),weights:best.w.map(v=>v/Math.sqrt(least))};
}
// Least squares for rows·w = 1.
function wavePointSolve(rows,n){
 const A=Array.from({length:n},(_,i)=>[...Array.from({length:n},(_,j)=>rows.reduce((s,r)=>s+r[i]*r[j],i===j?1e-12:0)),rows.reduce((s,r)=>s+r[i],0)]);
 for(let i=0;i<n;i++){let p=i;for(let j=i+1;j<n;j++)if(Math.abs(A[j][i])>Math.abs(A[p][i]))p=j;[A[i],A[p]]=[A[p],A[i]];for(let j=i+1;j<n;j++){const f=A[j][i]/A[i][i];for(let k=i;k<=n;k++)A[j][k]-=f*A[i][k]}}
 const w=Array(n);for(let i=n-1;i>=0;i--){let s=A[i][n];for(let k=i+1;k<n;k++)s-=A[i][k]*w[k];w[i]=s/A[i][i]}return w;
}
// The source of every run: the half derivative of the usual one, over π. It is causal and starts with the wavelet.
function wavePointSource(p,force=false){
 const {nt,lead,dt,freq}=p;let n=2;while(n<4*nt)n*=2;const re=new Float64Array(n),im=new Float64Array(n);
 for(let t=0;t<nt;t++){const time=(t+(force?0:.5)-lead)*dt,y=(Math.PI*freq*time)**2;re[t]=y<60?(force?1-2*y:time)*Math.exp(-y):0}
 wavePointTransform(re,im,false);
 // √(iω), with iω as the time stepping sees it.
 for(let k=0;k<=n/2;k++){const w=2*Math.PI*k/n,m=Math.sqrt(Math.max(0,Math.sin(w))/dt/2)/Math.PI,a=re[k]*m-im[k]*m,b=re[k]*m+im[k]*m;re[k]=a;im[k]=b;if(k&&k<n/2){re[n-k]=a;im[n-k]=-b}}
 wavePointTransform(re,im,true);return Float32Array.from({length:nt},(_,t)=>re[t]/n);
}
function wavePointTransform(re,im,inverse){
 const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
 for(let l=2;l<=n;l*=2){const h=l/2,a=2*Math.PI/l*(inverse?1:-1);for(let k=0;k<h;k++){const c=Math.cos(a*k),s=Math.sin(a*k);for(let u=k;u<n;u+=l){const v=u+h,x=re[v]*c-im[v]*s,y=re[v]*s+im[v]*c;re[v]=re[u]-x;im[v]=im[u]-y;re[u]+=x;im[u]+=y}}}
}

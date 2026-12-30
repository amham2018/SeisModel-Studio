// Forward modelling engines for whole lines and volumes. docs/forward-modelling.md gives the equations.
// Pure functions without DOM access, so they run in workers and in Node.
// Common convention: a flat reflector of coefficient R gives R·w(t − T), as convolution does.

// Complex FFT, in place, power-of-two length. Swap re and im for the unscaled inverse.
function engineFFT(n){
 const plans=engineFFT.plans??=new Map();if(plans.has(n))return plans.get(n);
 if(!(n>=1&&Number.isInteger(Math.log2(n))))throw Error('FFT length must be a power of two.');
 const flip=new Uint32Array(n),bits=Math.log2(n);for(let i=0;i<n;i++)flip[i]=n>1?(flip[i>>1]>>1)|((i&1)<<(bits-1)):0;
 const c=new Float64Array(n),s=new Float64Array(n);for(let h=1;h<n;h*=2)for(let k=0;k<h;k++){c[h+k]=Math.cos(Math.PI*k/h);s[h+k]=-Math.sin(Math.PI*k/h);}
 const run=(re,im)=>{
  for(let i=0;i<n;i++){const j=flip[i];if(i<j){const a=re[i],b=im[i];re[i]=re[j];im[i]=im[j];re[j]=a;im[j]=b;}}
  for(let i=0;i<n-1;i+=2){const a=re[i+1],b=im[i+1];re[i+1]=re[i]-a;im[i+1]=im[i]-b;re[i]+=a;im[i]+=b;}
  for(let h=2;h<n;h*=2)for(let i=0;i<n;i+=2*h)for(let k=0;k<h;k++){
   const p=i+k,q=p+h,u=c[h+k],v=s[h+k],x=re[q]*u-im[q]*v,y=re[q]*v+im[q]*u;
   re[q]=re[p]-x;im[q]=im[p]-y;re[p]+=x;im[p]+=y;
  }
 };
 Object.assign(run,{flip,c,s});plans.set(n,run);return run;
}
const engineSize=n=>{let m=1;while(m<n)m*=2;return m;};
// Transform the last axis (stride 1) and optionally outer axes of a row-major block.
function engineFFTn(re,im,dims){
 let stride=1;const total=re.length;
 for(let d=dims.length-1;d>=0;d--){
  const n=dims[d];if(n>1){
   const run=engineFFT(n);
   if(stride===1)for(let o=0;o<total;o+=n)run(re.subarray(o,o+n),im.subarray(o,o+n));
   else{
    const a=new Float64Array(n),b=new Float64Array(n);
    for(let o=0;o<total;o+=n*stride)for(let q=0;q<stride;q++){
     for(let k=0,p=o+q;k<n;k++,p+=stride){a[k]=re[p];b[k]=im[p];}
     run(a,b);
     for(let k=0,p=o+q;k<n;k++,p+=stride){re[p]=a[k];im[p]=b[k];}
    }
   }
  }
  stride*=n;
 }
}

// Spectrum of the selected wavelet, W(f) = ∫w(t)exp(−2πift)dt, and the band that carries it.
// low and high are where |W| falls below the threshold. A user limit may narrow the band.
// eps: the spectrum of w(t)·exp(−eps·t), for engines that run at a complex frequency and undo the damping in time.
function engineWavelet(c,threshold=.01,limit=0,eps=0){
 const cache=engineWavelet.cache??=new WeakMap();let known=cache.get(c);
 if(!known){
  const half=waveHalf(c),top=waveStandard(c)?(c.wave==='Ormsby'?c.f4:c.wave==='Klauder'?c.sweepHigh:4*c.freq):waveTable(c).top,dt=1/(8*top);
  const n=engineSize(16*Math.ceil(half/dt)),re=new Float64Array(n),im=new Float64Array(n);
  for(let j=-Math.ceil(half/dt);j<=half/dt;j++)re[(j+n)%n]=waveValue(c,j*dt)*dt;
  engineFFT(n)(re,im);let peak=0;for(let k=0;k<n/2;k++)peak=Math.max(peak,Math.hypot(re[k],im[k]));
  known={re,im,df:1/(n*dt),dt,n,peak,half};cache.set(c,known);
 }
 const {re,im,df,n,peak,half}=known;let lo=n/2-1,hi=1;
 for(let k=1;k<n/2;k++)if(Math.hypot(re[k],im[k])>threshold*peak){lo=Math.min(lo,k);hi=Math.max(hi,k);}
 let wr=re,wi=im;
 if(eps>0){
  const {dt}=known,m=Math.ceil(half/dt);wr=new Float64Array(n);wi=new Float64Array(n);for(let j=-m;j<=half/dt;j++)wr[(j+n)%n]=waveValue(c,j*dt)*dt*Math.exp(-eps*j*dt);engineFFT(n)(wr,wi);
 }
 const high=limit>0?Math.min(limit,hi*df):hi*df,low=Math.min(lo*df,high/4),f0=c.fxQReference||effectFreq(c),out=new Float64Array(2);
 // tstar = two-way time / Q, band < 1 lowers the frequency content, as in convolution.
 const at=(f,tstar=0,band=1)=>{
  const x=f/band/df,k=Math.floor(x),u=x-k;if(k<0||k+1>=n/2||f/band>1.15*high){out[0]=out[1]=0;return out;}
  let a=(wr[k]*(1-u)+wr[k+1]*u)/band,b=(wi[k]*(1-u)+wi[k+1]*u)/band;
  if(f/band>high){const g=.5+.5*Math.cos(Math.PI*(f/band/high-1)/.15);a*=g;b*=g;}
  if(tstar>0&&f>0){const g=Math.exp(-Math.PI*f*tstar),p=2*f*tstar*Math.log(f/f0),x=g*Math.cos(p),y=g*Math.sin(p),q=a*x-b*y;b=a*y+b*x;a=q;}
  out[0]=a;out[1]=b;return out;
 };
 return {at,low,high,half};
}

// Layer boundaries, interval velocities and reflection coefficients at any position, x and y in bins.
// They are those of the convolutional method. Grids are interpolated linearly between bins.
function engineColumn(c,x,y,constant=false){
 const angles=!!c.angleStack&&c.angleStack!=='Off'&&(c.modelMethod==='psf'||c.modelMethod==='ermmig'),pp=(v1,s1,r1,v2,s2,r2)=>angleStackMean(c,a=>elasticCoefficients(v1,s1,r1,v2,s2,r2,a)).pp;
 const z=[],v=[],r=[],push=(depth,above,coefficient)=>{z.push(depth);v.push(above);r.push(coefficient);};
 x=Math.max(0,Math.min(c.nx-1,x));y=Math.max(0,Math.min(c.ny-1,y));
 if(c.importGrid){
  const g=c.importGrid,[vp,density]=engineGridColumn(c,x,y,constant||!g.rhoValues);let last=vp[0],rho=density?density[0]:1;
  for(let k=1;k<g.nz;k++){
   const next=vp[k],nr=density?density[k]:1,ratio=nr/rho;
   if(Math.abs(next-last)>1e-3||Math.abs(ratio-1)>1e-6)push(k*g.dz,last,(next*ratio-last)/(next*ratio+last));last=next;rho=nr;
  }
  v.push(last);
  if(angles){const at={x,y},vs=(d,u)=>earthShear(c,at,d,u);for(let k=0;k<z.length;k++){const j=Math.round(z[k]/g.dz);r[k]=pp(vp[j-1],vs(z[k]-g.dz/2,vp[j-1]),density?density[j-1]:1,vp[j],vs(z[k]+g.dz/2,vp[j]),density?density[j]:1);}}
  return {z,v,r};
 }
 const col=earthColumn(c,x,y),events=eventList(c,x,y),water=col.water||0;
 if(water>0&&!(events[0][2]<=water+.01))push(water,1500,0);
 for(const e of events)if(!z.length||e[2]>z.at(-1))push(e[2],e[3],e[1]);
 v.push(earthMaterial(c,col,z.at(-1)+1e-6)[0]);
 if(constant)for(let k=0;k<z.length;k++)if(r[k])r[k]=(v[k+1]-v[k])/(v[k+1]+v[k]);
 if(angles)for(let k=0;k<z.length;k++)if(r[k]){const a=earthMaterial(c,col,z[k]-1e-6),b=earthMaterial(c,col,z[k]+1e-6);r[k]=pp(a[0],earthShear(c,col,z[k]-1e-6,a[0]),constant?1:a[1],b[0],earthShear(c,col,z[k]+1e-6,b[0]),constant?1:b[1]);}
 return {z,v,r};
}
// Grid column between bins, interpolated along the beds. Plain averaging would split a dipping
// interface into two half-steps. The lag between neighbours comes from dynamic alignment.
function engineGridColumn(c,x,y,plain){
 const g=c.importGrid,snap=(v,n)=>{const i=Math.min(n-1,Math.floor(v+1e-6)),u=v-i;return u<1e-6||i+1>=n?[i,0]:[i,u];},[i,u]=snap(x,g.nx),[j,w]=snap(y,g.ny),nz=g.nz;
 const own=(a,b)=>{const o=(b*g.nx+a)*nz;return [g.values.subarray(o,o+nz),plain?null:g.rhoValues.subarray(o,o+nz)];};
 const cache=engineGridColumn.cache??=new WeakMap();let lags=cache.get(g);if(!lags)cache.set(g,lags=new Map());
 const beds=([v,q])=>q?v.map((a,k)=>a*q[k]):v;
 const lag=(key,A,B,gap)=>{key+=plain?'v':'z';if(!lags.has(key)){if(lags.size>6000)lags.clear();lags.set(key,engineAlign(beds(A),beds(B),nz,Math.max(1,Math.min(60,Math.ceil(1.2*gap/g.dz)))));}return lags.get(key);};
 const mix=(P,Q,f,p)=>P.map((a,n)=>{if(!a)return null;const b=Q[n],out=new Float32Array(nz);for(let k=0;k<nz;k++){const s=Math.max(0,Math.min(nz-1,k-f*p[k])),t=Math.max(0,Math.min(nz-1,k+(1-f)*p[k])),m=Math.floor(s),e=s-m,l=Math.floor(t),h=t-l;out[k]=(1-f)*(a[m]*(1-e)+a[Math.min(nz-1,m+1)]*e)+f*(b[l]*(1-h)+b[Math.min(nz-1,l+1)]*h);}return out;});
 const row=b=>{const A=own(i,b);if(!u)return A;const B=own(i+1,b);return mix(A,B,u,lag('x'+(b*g.nx+i),A,B,c.dx));};
 const A=row(j);if(!w)return A;const B=row(j+1);return mix(A,B,w,lag('y'+j+':'+x.toFixed(4),A,B,c.dy));
}
// Lag p(k) that best matches a[k−p/2] with b[k+p/2], changing by at most one sample every two samples.
function engineAlign(a,b,nz,most){
 const L=2*most+1,total=new Float32Array(nz*L),from=new Int8Array(nz*L),p=new Float32Array(nz);let same=true;for(let k=0;k<nz&&same;k++)same=a[k]===b[k];if(same)return p;
 const cost=(k,l)=>{const d=l-most,s=Math.max(0,Math.min(nz-1,k-(d>>1))),t=Math.max(0,Math.min(nz-1,k+d-(d>>1)));return Math.abs(a[s]-b[t])/(a[s]+b[t])+2e-5*Math.abs(d);};
 for(let l=0;l<L;l++)total[l]=cost(0,l);
 for(let k=1;k<nz;k++)for(let l=0;l<L;l++){let best=total[(k-1)*L+l],move=0;if(k>1){const o=(k-2)*L,q=cost(k-1,l);if(l&&total[o+l-1]+q+1e-4<best){best=total[o+l-1]+q+1e-4;move=-1;}if(l<L-1&&total[o+l+1]+q+1e-4<best){best=total[o+l+1]+q+1e-4;move=1;}}total[k*L+l]=best+cost(k,l);from[k*L+l]=move;}
 let l=0,k=nz-1;for(let q=1;q<L;q++)if(total[k*L+q]<total[k*L+l])l=q;
 while(k>=0){p[k]=l-most;const m=from[k*L+l];if(m&&k>1){p[k-1]=l-most;l+=m;k-=2;}else k--;}
 const smooth=new Float32Array(nz);for(let k=0;k<nz;k++){let s=0,n=0;for(let q=Math.max(0,k-3);q<=Math.min(nz-1,k+3);q++){s+=p[q];n++;}smooth[k]=s/n;}return smooth;
}
// Vertical two-way time to depth and back through one column.
function engineClock(col){
 const t=[0];for(let k=0;k<col.z.length;k++)t.push(t[k]+2*(col.z[k]-(k?col.z[k-1]:0))/col.v[k]);
 return {time:z=>{let k=0;while(k<col.z.length&&z>col.z[k])k++;return t[k]+2*(z-(k?col.z[k-1]:0))/col.v[k];},depth:s=>{let k=0;while(k<col.z.length&&s>t[k+1])k++;return (k?col.z[k-1]:0)+(s-t[k])*col.v[k]/2;}};
}
// Eight Kaiser-windowed sinc weights that place a point between samples. Tabulated in 1/256 sample.
function engineTaps(){
 if(engineTaps.table)return engineTaps.table;const table=new Float64Array(257*8),bessel=v=>{let s=1,t=1;for(let k=1;k<30;k++){t*=(v/2/k)**2;s+=t;}return s;};
 for(let q=0;q<=256;q++){let sum=0;for(let k=0;k<8;k++){const u=k-3-q/256,w=(Math.abs(u)<1e-9?1:Math.sin(Math.PI*u)/(Math.PI*u))*bessel(6.31*Math.sqrt(Math.max(0,1-u*u/16)));table[q*8+k]=w;sum+=w;}for(let k=0;k<8;k++)table[q*8+k]/=sum;}
 return engineTaps.table=table;
}
function engineSplat(a,offset,n,x,value,stride=1){
 const table=engineTaps(),i=Math.floor(x),q=Math.round((x-i)*256)*8;for(let k=0;k<8;k++){const j=i-3+k;if(j>=0&&j<n)a[offset+j*stride]+=value*table[q+k];}
}
function engineRead(a,offset,n,x,stride=1){
 const table=engineTaps(),i=Math.floor(x),q=Math.round((x-i)*256)*8;let s=0;for(let k=0;k<8;k++){const j=i-3+k;if(j>=0&&j<n)s+=a[offset+j*stride]*table[q+k];}return s;
}
// Aperture weight for dip a: one inside, cosine-squared to zero at the limit.
const engineTaper=(a,limit,width)=>{const u=(limit-a)/width;return u>=1?1:u<=0?0:Math.sin(Math.PI*u/2)**2;};

// ---------------------------------------------------------------------------------------------
// Method B. Image = Σ PSFₐ * (wₐ·reflectivity). Smooth weights wₐ split each reflection between
// reference velocities, times and edge limits, so neighbouring kernels blend without seams.
// plan: {ix0,ix1,iy0,iy1 output bins, rx,ry,rv refinement, halo in metres}
// Vertical padding in depth. A signature with ghosts or bubbles is longer than the point response.
const engineTail=(c,wave,vmax,halo)=>waveSourceActive(c)?Math.max(halo,Math.min(wave.half,1.5)*vmax/2):halo;
// Vertical frequencies up to the top of the band, for a column of Nv samples of dv.
const engineBandCells=(depth,vmin,high,Nv,dv)=>Math.min(Nv>>1,Math.ceil((depth?2/vmin:1)*high*1.2*Nv*dv)+2);
function enginePSF(c,o,p){
 const wave=engineWavelet(c,o.threshold,o.high),depth=c.domain==='Depth',dv=(depth?c.dz:c.dt/1000)/p.rv,hx=c.dx/p.rx,hy=c.dy/p.ry,d3=c.ny>1&&!o.lit;
 const padx=Math.ceil(p.halo/hx),pady=d3?Math.ceil(p.halo/hy):0,cx=(p.ix1-p.ix0-1)*p.rx+1,cy=(p.iy1-p.iy0-1)*p.ry+1;
 const Nx=engineSize(cx+2*padx),Ny=d3?engineSize(cy+2*pady):1,padv=Math.ceil(Math.min(depth?engineTail(c,wave,p.vmax,p.halo)/dv:wave.half/dv,(c.ns-1)*p.rv/2+64)),nv=(c.ns-1)*p.rv+1,Nv=engineSize(nv+2*padv);
 const total=Nx*Ny*Nv,rad=Math.PI/180,limit=o.angle*rad,soft=Math.min(15*rad,limit/2),tilt=(o.tilt||0)*rad;
 const kernels=o.kernels||null,refs=[],banks=new Map(),W=(c.nx-1)*c.dx,H=(c.ny-1)*c.dy;
 // Reference velocities a fixed ratio apart, reference times and lateral anchors.
 const vlo=p.vmin,ratio=o.refRatio,nref=Math.max(1,Math.ceil(Math.log(p.vmax/vlo)/Math.log(ratio))+1);for(let k=0;k<nref;k++)refs.push(vlo*ratio**k);
 const decays=c.qFactor>0||c.freqDecay>0,edge=!!o.edge,basis=o.lit?engineSurveyBasis(c,o,wave,p.iy0):null,levels=basis?1:decays||edge?9:1,tend=p.tmax,anchors=basis?basis.n:edge?9:1,mix=new Float64Array(anchors);
 // Each bank lists its events as column, sample, tap row and amplitude, in column order.
 const add=(key,...e)=>{let b=banks.get(key);if(!b)banks.set(key,b=[]);b.push(...e);},table=engineTaps();
 const hat=(x,n)=>{if(n===1)return [[0,1]];const u=Math.max(0,Math.min(n-1,x)),i=Math.min(n-2,Math.floor(u));return u===i?[[i,1]]:[[i,1-u+i],[i+1,u-i]];};
 // Bin-to-bin dips above this limit are aliased, and refinement is what removes them.
 for(let iy=0;iy<Ny;iy++)for(let ix=0;ix<Nx;ix++){
  if(ix>=cx+2*padx||iy>=cy+2*pady)continue;
  const X=(p.ix0+(ix-padx)/p.rx)*c.dx,Y=(p.iy0+(iy-pady)/p.ry)*c.dy,col=engineColumn(c,X/c.dx,Y/c.dy,o.constant),column=iy*Nx+ix;
  let t=0,last=0;
  for(let k=0;k<col.z.length;k++){
   t+=2*(col.z[k]-last)/col.v[k];last=col.z[k];const R=col.r[k];if(!R)continue;
   const gain=(1+t/(c.fxSpreadTime||.3))**-(c.divergence||0)*(1-(c.gainDecay||0)/100*Math.min(1,t/tend)),pos=(depth?last:t)/dv+padv;if(pos<4||pos>=Nv-5||pos>nv+2*padv)continue;
   const parts=[];
   if(kernels)for(const [a,u] of hat((X-kernels.x0)/kernels.stepX,kernels.nx))for(const [b,w] of hat((last-kernels.z0)/kernels.stepZ,kernels.nz))parts.push([a*kernels.nz+b,u*w]);
   else if(basis){basis.weigh(X,t,mix);for(const [a,u] of hat(Math.log(col.v[k]/vlo)/Math.log(ratio),nref))for(let b=0;b<anchors;b++)if(mix[b])parts.push([a*anchors+b,u*mix[b]]);}
   else for(const [a,u] of hat(Math.log(col.v[k]/vlo)/Math.log(ratio),nref))for(const [b,w] of hat(t/tend*(levels-1),levels))for(const [e,s] of hat(X/W*(anchors-1),anchors))parts.push([(a*levels+b)*anchors+e,u*w*s]);
   const i=Math.floor(pos),q=Math.round((pos-i)*256)*8;
   for(const [key,w] of parts)if(w)add(key,column,i,q,R*gain*w);
  }
 }
 const keys=[...banks.keys()];if(basis)keys.sort((a,b)=>a-b);
 const wrap=(k,n)=>k<=n/2?k:k-n;
 // Filter of one bank at wavenumbers (cycles per metre) and vertical frequency.
 const filter=key=>{
  if(kernels){
   const k=kernels.items[key],a=new Float64Array(total),b=new Float64Array(total);
   for(let i=-Math.floor(k.nx/2);i<=k.nx/2;i++)for(let j=-Math.floor(k.nz/2);j<=k.nz/2;j++){const q=(k.nz>>1)+j,l=(k.nx>>1)+i;if(l<k.nx&&q<k.nz)for(let y=0;y<1;y++)a[((i+Nx)%Nx)*Nv+(j+Nv)%Nv]+=k.values[l*k.nz+q];}
   engineFFTn(a,b,[Nx,Nv]);return (kx,ky,kv,q,out)=>{out[0]=a[q%(Nx*Nv)];out[1]=b[q%(Nx*Nv)];};
  }
  const e=key%anchors,level=Math.floor(key/anchors)%levels,v=refs[Math.floor(key/anchors/levels)],t=level*tend/Math.max(1,levels-1),z=Math.max(1,t*v/2);
  const tstar=c.qFactor?t/c.qFactor:0,band=Math.max(.15,1-(c.freqDecay||0)/100*Math.min(1,t/tend)**(c.fxDecayPower||1)),x=e*W/Math.max(1,anchors-1);
  // A normal ray of dip a leaves the surface z·tan a updip. Dips that leave the survey are not recorded.
  const right=edge?Math.min(limit,Math.max(soft/2,Math.atan((W-x)/z))):limit,left=edge?Math.min(limit,Math.max(soft/2,Math.atan(x/z))):limit,scale=depth?v/(2*dv):1/dv,sigma=v/(4*effectFreq(c)*Math.max(.05,Math.sin(limit)))/2.355,blur=(o.blur||0)/2.355,gauss=o.kernel==='gaussian';
  const smear=(c.psfSigma||0),widest=Math.max(left,right)+Math.abs(tilt),steepest=widest<1.44?Math.tan(widest)*(1+1e-9):8;
  return (kx,ky,kv,q,out)=>{
   const kz=depth?kv:kv*2/v,h2=kx*kx+ky*ky,kh=Math.sqrt(h2);if(kz<=0||!gauss&&kh>kz*steepest){out[0]=out[1]=0;return;}
   let g=scale;if(blur)g*=Math.exp(-2*(Math.PI*blur)**2*h2);if(smear)g*=Math.exp(-2*(Math.PI*smear)**2*((kx*c.dx)**2+(ky*c.dy)**2));
   if(gauss){const w=wave.at(v*kz/2,tstar,band);g*=Math.exp(-2*(Math.PI*sigma)**2*h2);out[0]=w[0]*g;out[1]=w[1]*g;return;}
   const k=Math.sqrt(h2+kz*kz),cos=kz/k;
   // Support at −kx belongs to beds that deepen with x. Their normal rays leave towards +x.
   const along=Math.atan(-kx/kz)-tilt,across=ky?Math.atan(Math.abs(ky)/kz):0,total=ky?Math.sqrt(along*along+across*across):Math.abs(along),lim=edge?(along>0?right:left):limit;
   const a=engineTaper(total,lim,Math.min(soft,lim/2));if(!a){out[0]=out[1]=0;return;}
   const w=wave.at(v*k/2,tstar,band);g*=a/cos;out[0]=w[0]*g;out[1]=w[1]*g;
  };
 };
 // Only vertical frequencies 1 … vtop − 1 hold signal. They are kept as planes of L lateral nodes.
 const L=Nx*Ny,B=engineBandCells(depth,p.vmin,wave.high,Nv,dv)-1,cells=B*L,M=Math.max(L,Nv),fast=o.compiled===false||typeof forwardKernel==='undefined'?null:engineCompiled(M,0,Nx+Nv,Ny);
 const re=fast?fast.pr:new Float64Array(M),im=fast?fast.pi:new Float64Array(M),fft=(x,y,rows,cols)=>fast?fast.fft(x,y,rows,cols):engineFFTn(x.subarray(0,rows*cols),y.subarray(0,rows*cols),[rows,cols]);
 const inRe=new Float32Array(cells),inIm=new Float32Array(cells),outRe=new Float32Array(cells),outIm=new Float32Array(cells),value=new Float64Array(2);
 // Filters depend on the grid, not on the patch, so one run shares them.
 const store=enginePSF.filters??={owner:null,map:new Map(),bytes:0};if(store.owner!==c){store.owner=c;store.map.clear();store.bytes=0;}
 // Tables of the survey share all geometry, so one pass over the cells fills those of a reference velocity.
 let group=-1,planes=null;
 const surveyed=key=>{
  const a=Math.floor(key/anchors);if(a!==group){
   group=a;planes=[0,1].map(()=>Array.from({length:anchors},()=>new Float32Array(cells)));const v=refs[a],scale=depth?v/(2*dv):1/dv,blur=(o.blur||0)/2.355,smear=c.psfSigma||0;
   for(let y=0;y<Ny;y++)for(let x=0;x<Nx;x++){if(x===Nx/2)continue;const kx=wrap(x,Nx)/(Nx*hx),h2=kx*kx,flat=scale*(blur?Math.exp(-2*(Math.PI*blur)**2*h2):1)*(smear?Math.exp(-2*(Math.PI*smear*kx*c.dx)**2):1);
    for(let k=1;k<=B;k++){const kv=k/(Nv*dv),kz=depth?kv:kv*2/v;if(Math.abs(kx)>kz*8)continue;const kk=Math.sqrt(h2+kz*kz),dip=Math.atan(-kx/kz)-tilt,t=engineTaper(Math.abs(dip),limit,Math.min(soft,limit/2));if(t)basis.read(dip,v*kk/2,flat*t*kk/kz,planes[0],planes[1],(k-1)*L+y*Nx+x);}}
  }
  return [planes[0][key%anchors],planes[1][key%anchors]];
 };
 const response=key=>{
  if(basis)return surveyed(key);
  const id=[key,Nx,Ny,Nv,!!kernels,basis?p.iy0:''].join();if(store.map.has(id))return store.map.get(id);const f=filter(key),a=new Float32Array(cells),b=new Float32Array(cells);
  // Without edge limits or a tilt the filter is the same for both signs of a wavenumber.
  const even=!kernels&&!edge&&!tilt;
  for(let y=0;y<Ny;y++)for(let x=0;x<Nx;x++){if(x===Nx/2||Ny>1&&y===Ny/2)continue;if(even&&(x>Nx/2||y>Ny/2)){const m=(y>Ny/2?Ny-y:y)*Nx+(x>Nx/2?Nx-x:x);for(let k=0;k<B;k++){const o=k*L;a[o+y*Nx+x]=a[o+m];b[o+y*Nx+x]=b[o+m];}continue;}const ky=wrap(y,Ny)/(Ny*hy),kx=wrap(x,Nx)/(Nx*hx);for(let k=1;k<=B;k++){f(kx,ky,k/(Nv*dv),(y*Nx+x)*Nv+k,value);const q=(k-1)*L+y*Nx+x;a[q]=value[0];b[q]=value[1];}}
  const out=[a,b];if(store.bytes+cells*8<=1.5e8){store.map.set(id,out);store.bytes+=cells*8;}return out;
 };
 for(const key of keys){
  const list=banks.get(key);inRe.fill(0);inIm.fill(0);
  // Two real columns share one complex transform.
  for(let n=0;n<list.length;){
   re.fill(0);im.fill(0);const pair=[-1,-1];
   for(let s=0;s<2&&n<list.length;s++){const to=s?im:re,column=pair[s]=list[n];for(;n<list.length&&list[n]===column;n+=4)for(let j=0;j<8;j++)to[list[n+1]-3+j]+=list[n+3]*table[list[n+2]+j];}
   fft(re,im,1,Nv);const [u,w]=pair;
   for(let k=1;k<=B;k++){const m=Nv-k,q=(k-1)*L;inRe[q+u]=(re[k]+re[m])/2;inIm[q+u]=(im[k]-im[m])/2;if(w>=0){inRe[q+w]=(im[k]+im[m])/2;inIm[q+w]=(re[m]-re[k])/2;}}
  }
  const [a,b]=response(key);
  for(let k=0;k<B;k++){
   const o=k*L;re.set(inRe.subarray(o,o+L));im.set(inIm.subarray(o,o+L));fft(re,im,Ny,Nx);
   for(let q=0;q<L;q++){const x=a[o+q],y=b[o+q];if(x||y){outRe[o+q]+=re[q]*x-im[q]*y;outIm[o+q]+=re[q]*y+im[q]*x;}}
  }
 }
 for(let k=0;k<B;k++){const o=k*L;re.set(outRe.subarray(o,o+L));im.set(outIm.subarray(o,o+L));fft(im,re,Ny,Nx);outRe.set(re.subarray(0,L),o);outIm.set(im.subarray(0,L),o);}
 const nx=p.ix1-p.ix0,ny=p.iy1-p.iy0,result=new Float32Array(nx*ny*c.ns),at=i=>(Math.floor(i/nx)*p.ry+pady)*Nx+(i%nx)*p.rx+padx;
 for(let i=0;i<nx*ny;i+=2){
  re.fill(0);im.fill(0);const u=at(i),two=i+1<nx*ny,w=two?at(i+1):0;
  for(let k=1;k<=B;k++){const q=(k-1)*L,m=Nv-k,x=outRe[q+u],y=outIm[q+u],e=two?outRe[q+w]:0,f=two?outIm[q+w]:0;re[k]=x-f;im[k]=y+e;re[m]=x+f;im[m]=e-y;}
  fft(im,re,1,Nv);for(let j=0;j<c.ns;j++){result[i*c.ns+j]=re[padv+j*p.rv]/total;if(two)result[(i+1)*c.ns+j]=im[padv+j*p.rv]/total;}
 }
 return {data:result,banks:keys.length,cells:total};
}

// ---------------------------------------------------------------------------------------------
// Line model for the zero-offset engines: fine, padded grid with edge columns repeated outwards.
// slow: interval slowness of each cell. ref: reflectivity per depth node. tilt: ref × tan(dip).
function engineLine(c,o,g,y){
 const {nx,nz,hx,dz,x0}=g,slow=new Float32Array(nx*nz),ref=new Float32Array(nx*nz),events=[],scatter=o.scatter||null;let known=-1,col=null;
 for(let i=0;i<nx;i++){
  const X=Math.max(0,Math.min((c.nx-1)*c.dx,x0+i*hx));if(X!==known){col=engineColumn(c,X/c.dx,y,o.constant);known=X;}
  const base=i*nz;let k=0,top=0;
  for(let j=0;j<nz;j++){const end=(j+1)*dz;let z=j*dz,s=0;while(k<col.z.length&&col.z[k]<end){if(col.z[k]>z){s+=(col.z[k]-z)/col.v[k];z=col.z[k];}k++;}s+=(end-z)/col.v[k];slow[base+j]=s/dz;if(k&&col.z[k-1]===end)top=k;}
  if(!scatter){let n=0;for(let q=0;q<col.z.length;q++)if(col.r[q]&&col.z[q]/dz<nz-5){engineSplat(ref,base,nz,col.z[q]/dz,col.r[q]);n++;}events.push(col);}
 }
 if(scatter)for(const [i,z] of scatter)engineSplat(ref,i*nz,nz,z/dz,1);
 const smooth=o.smooth>0?engineSmooth(slow,nx,nz,o.smooth/hx,o.smooth/dz):slow,tan=scatter?new Float32Array(nx*nz):engineDip(ref,nx,nz,hx,dz);
 return {slow:smooth,ref,tan,events};
}
// Three box passes approximate a Gaussian. Radius in cells. Smoothing slowness keeps traveltimes.
function engineSmooth(a,nx,nz,rx,rz){
 let from=Float32Array.from(a);const box=(n,stride,count,step,r)=>{r=Math.round(r);if(r<1)return;const out=new Float32Array(from.length);for(let q=0;q<count;q++){const o=q*step;let s=0;const at=k=>from[o+Math.max(0,Math.min(n-1,k))*stride];for(let k=-r;k<=r;k++)s+=at(k);for(let k=0;k<n;k++){out[o+k*stride]=s/(2*r+1);s+=at(k+r+1)-at(k-r);}}from=out;};
 for(let k=0;k<3;k++){box(nx,nz,nz,1,rx/2);box(nz,1,nx,nz,rz/2);}return from;
}
// tan(dip) from the structure tensor of the reflectivity, positive when beds deepen with x.
function engineDip(ref,nx,nz,hx,dz){
 // Smoothing over a few nodes first keeps the differences accurate where a bed moves by more than a sample per column.
 const w=2.2*Math.max(hx,dz),u=engineSmooth(ref,nx,nz,w/hx,w/dz),xx=new Float32Array(nx*nz),xz=new Float32Array(nx*nz),zz=new Float32Array(nx*nz),out=new Float32Array(nx*nz);
 for(let i=0;i<nx;i++)for(let j=2;j<nz-2;j++){
  const q=i*nz+j,gz=(8*(u[q+1]-u[q-1])-(u[q+2]-u[q-2]))/(12*dz),gx=i>1&&i<nx-2?(8*(u[q+nz]-u[q-nz])-(u[q+2*nz]-u[q-2*nz]))/(12*hx):(u[Math.min(nx-1,i+1)*nz+j]-u[Math.max(0,i-1)*nz+j])/((Math.min(nx-1,i+1)-Math.max(0,i-1)||1)*hx);
  xx[q]=gx*gx;xz[q]=gx*gz;zz[q]=gz*gz;
 }
 const r=Math.max(4*dz,3*hx),[A,B,C]=[xx,xz,zz].map(a=>engineSmooth(a,nx,nz,r/hx,r/dz)),top=Math.tan(75*Math.PI/180);
 for(let q=0;q<out.length;q++)if(A[q]+C[q]>1e-14)out[q]=Math.max(-top,Math.min(top,-Math.tan(.5*Math.atan2(2*B[q],C[q]-A[q]))));
 return out;
}

// ---------------------------------------------------------------------------------------------
// Vectorized loops and their working planes of M samples. Returns null to use JavaScript.
function engineCompiled(M,refs,nx,ny){
 try{
  const module=engineCompiled.module??=new WebAssembly.Module(Uint8Array.from(atob(forwardKernel),c=>c.charCodeAt(0))),start=65536,twiddle=6*(nx+ny+8),memory=new WebAssembly.Memory({initial:Math.ceil((start+4*((14+2*refs)*(M+8)+twiddle))/65536)+1}),run=new WebAssembly.Instance(module,{env:{memory}}).exports;
  let next=start;const take=(n,Type=Float32Array)=>{const a=new Type(memory.buffer,next,n);next+=Math.ceil(n/4)*16;return a;},planes=k=>Array.from({length:k},()=>take(M)),tables=new Map();
  const [pr,pi,ar,ai,br,bi,cr,ci,lo,w,slow,damp,tr,ti]=planes(14),hr=planes(refs),hi=planes(refs),flip=n=>{if(!tables.has(n)){const {flip:f,c,s}=engineFFT(n),a=take(n,Uint32Array),b=take(n),d=take(n);a.set(f);b.set(c);d.set(s);tables.set(n,[a.byteOffset,b.byteOffset,d.byteOffset]);}return tables.get(n);};
  return {run,pr,pi,ar,ai,br,bi,cr,ci,lo,w,slow,damp,hr,hi,fft(re,im,rows,cols){run.fftn(rows,cols,re.byteOffset,im.byteOffset,tr.byteOffset,ti.byteOffset,...flip(cols),...flip(rows));}};
 }catch{return null;}
}
// Method E. Frequency-domain one-way extrapolation (PSPI with split-step correction). Phase-shift
// tables exist for a fixed set of reference slownesses. Every lateral column blends the two that
// bracket it. Where slowness does not vary laterally the step stays in wavenumbers and needs no FFT.
// The lateral grid shrinks with frequency because only |kx| ≤ 2f/v propagates.
function engineOneWay(line,g,o){
 const {nx,ny=1,nz,hx,hy=1,dz}=g,rad=Math.PI/180,limit=o.angle*rad,soft=Math.min(15*rad,limit/2),M=nx*ny;if(engineSize(nx)!==nx||engineSize(ny)!==ny)throw Error('Lateral size must be a power of two.');
 let smin=Infinity,smax=0;for(const s of line.slow){if(s<smin)smin=s;if(s>smax)smax=s;}
 const ratio=o.refRatio||1.2,nref=Math.max(1,Math.ceil(Math.log(smax/smin)/Math.log(ratio)-1e-6)+1),refs=Array.from({length:nref},(_,k)=>nref>1?smin*(smax/smin)**(k/(nref-1)):smin),lnStep=nref>1?Math.log(smax/smin)/(nref-1):1;
 // Two legs of different slowness and a ray parameter between them, for converted waves and for reflections at an angle.
 const legs=o.legs?o.legs(refs):null,widest=legs?Math.max(...legs.map(q=>(q[0]+q[1])/2)):smax,ray=o.ray||0;
 const spectra=(a,b)=>{ // lateral spectra per depth, as [re, im] planes of size M
  const re=new Float32Array(nz*M),im=new Float32Array(nz*M),filled=new Uint8Array(nz),x=new Float64Array(M),y=new Float64Array(M);
  for(let k=0;k<nz;k++){let any=false;for(let i=0;i<M;i++){const v=b?a[i*nz+k]*b[i*nz+k]:a[i*nz+k];x[i]=v;if(v)any=true;}if(!any)continue;filled[k]=1;y.fill(0);engineFFTn(x,y,[ny,nx]);re.set(x,k*M);im.set(y,k*M);}
  return [re,im,filled];
 };
 const fast=o.compiled===false||typeof forwardKernel==='undefined'?null:engineCompiled(M,nref,nx,ny);
 let source=null;const sizes=new Map();
 // Slowness on a coarser lateral grid, with the reference index and weight per column.
 const level=(mx,my)=>{
  const id=mx+'x'+my;if(sizes.has(id))return sizes.get(id);const n=mx*my,fx=nx/mx,fy=ny/my,s=new Float32Array(n*nz),flat=new Uint8Array(nz),mean=new Float32Array(nz);
  for(let y=0;y<my;y++)for(let x=0;x<mx;x++)for(let k=0;k<nz;k++){let v=0;for(let b=0;b<fy;b++)for(let a=0;a<fx;a++)v+=line.slow[((y*fy+b)*nx+x*fx+a)*nz+k];s[k*n+y*mx+x]=v/fx/fy;}
  for(let k=0;k<nz;k++){let lo=Infinity,hi=0,sum=0;for(let i=0;i<n;i++){const v=s[k*n+i];if(v<lo)lo=v;if(v>hi)hi=v;sum+=v;}mean[k]=sum/n;flat[k]=hi-lo<1e-4*hi?1:0;}
  // Absorbing strips stop energy from wrapping around the periodic lateral grid.
  const damp=new Float32Array(n).fill(1),strip=Math.max(4,Math.round(mx*.04)),stripY=Math.max(2,Math.round(my*.04));for(let y=0;y<my;y++)for(let x=0;x<mx;x++){let d=1;const e=Math.min(x,mx-1-x);if(e<strip)d*=Math.exp(-((.03*o.damping*(strip-e)/strip)**2)*20);if(my>1){const f=Math.min(y,my-1-y);if(f<stripY)d*=Math.exp(-((.03*o.damping*(stripY-f)/stripY)**2)*20);}damp[y*mx+x]=d;}
  const out={n,mx,my,s,flat,mean,damp};sizes.set(id,out);return out;
 };
 const pick=s=>{if(nref<2)return [0,0,1];const u=Math.max(0,Math.min(nref-1,Math.log(s/smin)/lnStep)),k=Math.min(nref-2,Math.floor(u));return [k,k+1,1-(s-refs[k])/(refs[k+1]-refs[k])];};
 // Tables for one frequency: H = exp(−2πi·kz·dz) and the source weights 1 and kx/kz inside the aperture.
 const setup=(f,eps,migrate)=>{
  const reach=2*f*widest*Math.sin(Math.min(90*rad,limit+10*rad))*1.05,mx=Math.min(nx,Math.max(16,engineSize(2*reach*nx*hx))),my=ny>1?Math.min(ny,Math.max(8,engineSize(2*reach*ny*hy))):1,L=level(mx,my),n=L.n;
  const hr=[],hi=[],q0=[],qx=[],qy=[];
  for(const [turn,s] of refs.entries()){
   const pair=legs?.[turn],a=new Float64Array(n),b=new Float64Array(n),w=new Float64Array(n),tx=new Float64Array(n),ty=ny>1?new Float64Array(n):null,k=pair?f*(pair[0]+pair[1]):2*f*s,kl=-2*eps/(2*Math.PI)*s;
   for(let y=0;y<my;y++)for(let x=0;x<mx;x++){
    const i=y*mx+x,kx=(x<=mx/2?x:x-mx)/(nx*hx),ky=ny>1?(y<=my/2?y:y-my)/(ny*hy):0,kh=Math.hypot(kx,ky);
    if(pair){
     const [u,v]=pair,m=kx/f,x1=ray+m/2,x2=m/2-ray,A=u*u-x1*x1,B=v*v-x2*x2,A0=Math.sqrt(Math.max(.04*u*u,u*u-ray*ray)),B0=Math.sqrt(Math.max(.04*v*v,v*v-ray*ray)),free=Math.min(A/u/u,B/v/v);if(migrate&&free<=0)continue;
     const qa=Math.sqrt(Math.max(0,A)),qb=Math.sqrt(Math.max(0,B)),kz=2*s+qa+qb-A0-B0-m*ray/2*(1/B0-1/A0);let g=1;
     if(!migrate){const ga=Math.max(.1*u,qa),gb=Math.max(.1*v,qb);g=Math.exp(-eps*dz*Math.max(0,2*s+qa+x1*m/2/ga+qb+x2*m/2/gb-A0-B0)-2*Math.PI*f*dz*(Math.sqrt(Math.max(0,-A))+Math.sqrt(Math.max(0,-B))));}
     const p=-2*Math.PI*f*kz*dz;a[i]=g*Math.cos(p);b[i]=g*Math.sin(p);
     if(kh<k&&free>.02){const sin=kh/k,cos=Math.sqrt(1-sin*sin),t=engineTaper(Math.asin(sin),limit,soft)*(free>=.12?1:Math.sin(Math.PI/2*(free-.02)/.1)**2);if(t){w[i]=t;tx[i]=t*kx/(k*cos);}}
     continue;
    }
    // kz² = (2(f − iε/2π)s)² − kx². Evanescent parts decay. Migration drops them instead of letting them grow.
    const re=k*k-kl*kl-kh*kh,im=2*k*kl,m=Math.hypot(re,im);let kr=Math.sqrt(Math.max(0,(m+re)/2)),ki=-Math.sqrt(Math.max(0,(m-re)/2));
    if(migrate){if(re<=0)continue;ki=0;}
    const g=Math.exp(2*Math.PI*ki*dz),p=-2*Math.PI*kr*dz;a[i]=g*Math.cos(p);b[i]=g*Math.sin(p);
    if(kh<k){const sin=kh/k,cos=Math.sqrt(1-sin*sin),t=engineTaper(Math.asin(sin),limit,soft);if(t){w[i]=o.point?t/(cos*cos):t;tx[i]=t*kx/(k*cos);if(ty)ty[i]=t*ky/(k*cos);}}
   }
   if(fast){const i=hr.length;fast.hr[i].set(a);fast.hi[i].set(b);}
   hr.push(a);hi.push(b);q0.push(w);qx.push(tx);qy.push(ty);
  }
  if(fast)fast.damp.set(L.damp);
  return {f,L,n,mx,my,hr,hi,q0,qx,qy,eps};
 };
 const scratch=new Map(),work=n=>{if(!scratch.has(n))scratch.set(n,Array.from({length:6},()=>new Float64Array(n)));return scratch.get(n);};
 // One upward step through cell k, in wavenumbers. adjoint: exact transpose conjugate, one step down.
 const step=(T,k,pr,pi,adjoint)=>{
  const {L,n,mx,my,hr,hi}=T,[ar,ai,br,bi,cr,ci]=work(n),sign=adjoint?-1:1,phase=4*Math.PI*T.f*dz;
  if(L.flat[k]){
   const s=L.mean[k],[p,q,w]=pick(s);
   const c1=Math.cos(phase*(s-refs[p])),s1=-Math.sin(phase*(s-refs[p])),c2=Math.cos(phase*(s-refs[q])),s2=-Math.sin(phase*(s-refs[q])),A=hr[p],B=hi[p],C=hr[q],D=hi[q];
   if(fast){fast.run.uniform(n,sign,w*c1,w*s1,(1-w)*c2,(1-w)*s2,...[fast.hr[p],fast.hi[p],fast.hr[q],fast.hi[q],fast.pr,fast.pi].map(a=>a.byteOffset));return;}
   for(let i=0;i<n;i++){const x=w*(A[i]*c1-B[i]*s1)+(1-w)*(C[i]*c2-D[i]*s2),y=sign*(w*(A[i]*s1+B[i]*c1)+(1-w)*(C[i]*s2+D[i]*c2)),a=pr[i],b=pi[i];pr[i]=a*x-b*y;pi[i]=a*y+b*x;}
   return;
  }
  const base=k*n,id=L.picks??=new Map();let map=id.get(k);
  if(!map){const lo=new Uint8Array(n),w=new Float32Array(n);for(let i=0;i<n;i++){const [a,,u]=pick(L.s[base+i]);lo[i]=a;w[i]=u;}const used=new Set();for(let i=0;i<n;i++){if(w[i]>0)used.add(lo[i]);if(w[i]<1)used.add(lo[i]+1);}map={lo,w,used};if(n*nz<4e6)id.set(k,map);}
  const used=map.used;
  if(fast){
   const {run,fft}=fast,at=a=>a.byteOffset;fast.lo.set(map.lo);fast.w.set(map.w);fast.slow.set(L.s.subarray(base,base+n));let add=0;
   if(adjoint)fft(fast.pi,fast.pr,my,mx);
   for(const r of used){
    if(adjoint){run.blend(n,sign,phase,refs[r],r,0,at(fast.slow),at(fast.lo),at(fast.w),at(fast.damp),at(fast.pr),at(fast.pi),at(fast.br),at(fast.bi));fft(fast.br,fast.bi,my,mx);run.multiply(n,-1,1/n,add,at(fast.br),at(fast.bi),at(fast.hr[r]),at(fast.hi[r]),at(fast.cr),at(fast.ci));}
    else{run.multiply(n,1,1/n,0,at(fast.pr),at(fast.pi),at(fast.hr[r]),at(fast.hi[r]),at(fast.br),at(fast.bi));fft(fast.bi,fast.br,my,mx);run.blend(n,sign,phase,refs[r],r,add,at(fast.slow),at(fast.lo),at(fast.w),at(fast.damp),at(fast.br),at(fast.bi),at(fast.cr),at(fast.ci));}
    add=1;
   }
   if(!adjoint)fft(fast.cr,fast.ci,my,mx);
   pr.set(fast.cr.subarray(0,n));pi.set(fast.ci.subarray(0,n));return;
  }
  const dims=[my,mx];cr.fill(0);ci.fill(0);
  if(adjoint){ar.set(pr);ai.set(pi);engineFFTn(ai,ar,dims);} // field in space, scaled by n
  for(const r of used){
   const A=hr[r],B=hi[r],s=refs[r];
   if(!adjoint){for(let i=0;i<n;i++){br[i]=pr[i]*A[i]-pi[i]*B[i];bi[i]=pr[i]*B[i]+pi[i]*A[i];}engineFFTn(bi,br,dims);}
   for(let i=0;i<n;i++){
    const w=map.lo[i]===r?map.w[i]:map.lo[i]+1===r?1-map.w[i]:0;if(!w){if(adjoint)br[i]=bi[i]=0;continue;}
    const p=-phase*(L.s[base+i]-s),x=w*L.damp[i]*Math.cos(p),y=sign*w*L.damp[i]*Math.sin(p);
    if(adjoint){br[i]=ar[i]*x-ai[i]*y;bi[i]=ar[i]*y+ai[i]*x;}else{cr[i]+=br[i]*x-bi[i]*y;ci[i]+=br[i]*y+bi[i]*x;}
   }
   if(adjoint){engineFFTn(br,bi,dims);for(let i=0;i<n;i++){cr[i]+=(br[i]*A[i]+bi[i]*B[i])/n;ci[i]+=(bi[i]*A[i]-br[i]*B[i])/n;}}
  }
  if(!adjoint){engineFFTn(cr,ci,dims);for(let i=0;i<n;i++){pr[i]=cr[i]/n;pi[i]=ci[i]/n;}}else{pr.set(cr);pi.set(ci);}
 };
 const wide=(T,i)=>{const x=i%T.mx,y=(i-x)/T.mx;return (y<=T.my/2?y:y+ny-T.my)*nx+(x<=T.mx/2?x:x+nx-T.mx);};
 const index=T=>{const maps=index.maps??=new Map(),key=T.mx+'x'+T.my;if(!maps.has(key)){const a=new Int32Array(T.n);for(let i=0;i<T.n;i++)a[i]=T.mx<nx&&i%T.mx===T.mx/2||T.my<ny&&Math.floor(i/T.mx)===T.my/2?-1:wide(T,i);maps.set(key,a);}return maps.get(key);};
 const tables=T=>k=>{const [p,q,w]=pick(T.L.mean[k]);return w>.5?p:q;};
 return {
  refs:nref,
  // Upgoing field at the surface for reflectivity ref. Returns wavenumber spectra on the full grid.
  forward(f,eps,ref=line.ref){
   if(source?.ref!==ref)source={ref,plain:spectra(ref),dip:o.point?null:spectra(ref,line.tan),cross:ny>1&&line.tanY?spectra(ref,line.tanY):null};
   const T=setup(f,eps,false),{n}=T,at=index(T),near=tables(T),pr=fast?fast.pr.fill(0):new Float64Array(n),pi=fast?fast.pi.fill(0):new Float64Array(n),[R,I]=source.plain,dip=source.dip,cross=source.cross;
   for(let k=nz-1;k>=0;k--){
    if(k<nz-1)step(T,k,pr,pi,false);if(!source.plain[2][k]&&!dip?.[2][k]&&!cross?.[2][k])continue;const r=near(k),w=T.q0[r],q=T.qx[r],u=T.qy[r],b=k*M;
    for(let i=0;i<n;i++)if(at[i]>=0&&w[i]){const j=b+at[i];let x=w[i]*R[j],y=w[i]*I[j];if(dip){x-=q[i]*dip[0][j];y-=q[i]*dip[1][j];}if(cross){x-=u[i]*cross[0][j];y-=u[i]*cross[1][j];}pr[i]+=x;pi[i]+=y;}
   }
   const re=new Float64Array(M),im=new Float64Array(M);for(let i=0;i<n;i++)if(at[i]>=0){re[at[i]]=pr[i];im[at[i]]=pi[i];}
   return [re,im];
  },
  // Accumulates the image spectrum of a surface field. migrate: unit-modulus phase, aperture weight only.
  backward(f,eps,re,im,image,migrate){
   const T=setup(f,eps,migrate),{n}=T,at=index(T),near=tables(T),pr=fast?fast.pr.fill(0):new Float64Array(n),pi=fast?fast.pi.fill(0):new Float64Array(n);
   for(let i=0;i<n;i++)if(at[i]>=0){pr[i]=re[at[i]];pi[i]=im[at[i]];}
   for(let k=0;k<nz;k++){
    if(k)step(T,k-1,pr,pi,true);const r=near(k),w=T.q0[r],q=T.qx[r],u=T.qy[r],b=k*M;
    for(let i=0;i<n;i++)if(at[i]>=0&&w[i]){const j=b+at[i];image.re[j]+=w[i]*pr[i];image.im[j]+=w[i]*pi[i];if(image.dipRe){image.dipRe[j]-=q[i]*pr[i];image.dipIm[j]-=q[i]*pi[i];}if(image.crossRe){image.crossRe[j]-=u[i]*pr[i];image.crossIm[j]-=u[i]*pi[i];}}
   }
  },
  image(parts=false){const a=()=>new Float32Array(nz*M);return {re:a(),im:a(),...(parts?{dipRe:a(),dipIm:a(),...(line.tanY?{crossRe:a(),crossIm:a()}:{})}:{})};},
  // Real space image, column-major, from accumulated spectra.
  finish(image){
   const out=new Float32Array(M*nz),x=new Float64Array(M),y=new Float64Array(M),put=(re,im,tan)=>{for(let k=0;k<nz;k++){x.set(re.subarray(k*M,k*M+M));y.set(im.subarray(k*M,k*M+M));engineFFTn(y,x,[ny,nx]);for(let i=0;i<M;i++)out[i*nz+k]+=x[i]/M*(tan?tan[i*nz+k]:1);}};
   put(image.re,image.im);if(image.dipRe)put(image.dipRe,image.dipIm,line.tan);if(image.crossRe)put(image.crossRe,image.crossIm,line.tanY);return out;
  }
 };
}
// Frequencies of a run. A coarser interval is faster. Damping then keeps late energy from wrapping.
function engineBand(wave,period,part=0,parts=1){const df=1/period,first=Math.max(1,Math.floor(wave.low/df)),last=Math.ceil(1.15*wave.high/df),list=[];for(let k=first;k<=last;k++)if((k-first)%parts===part)list.push(k*df);return {df,list};}
// Zero-offset traces at lateral nodes `at`, trace-major. d(t) = 2·df·Re Σ W·P·exp(iωt)·exp(εt).
function engineOneWayModel(op,wave,{period,eps,at,nt,dt,part=0,parts=1,apply=true,ref},g,progress=()=>{}){
 const {df,list}=engineBand(wave,period,part,parts),out=new Float32Array(at.length*nt),growth=Float64Array.from({length:nt},(_,j)=>Math.exp(eps*j*dt)),dims=[g.ny||1,g.nx],M=dims[0]*dims[1];
 list.forEach((f,n)=>{
  const [re,im]=op.forward(f,eps,ref),w=apply?wave.at(f):[1,0],a=w[0],b=w[1];engineFFTn(im,re,dims);
  const c=Math.cos(2*Math.PI*f*dt),s=Math.sin(2*Math.PI*f*dt);
  at.forEach((q,i)=>{let x=2*df/M*(re[q]*a-im[q]*b),y=2*df/M*(re[q]*b+im[q]*a);const o=i*nt;for(let j=0;j<nt;j++){out[o+j]+=x*growth[j];const u=x*c-y*s;y=x*s+y*c;x=u;}});
  progress((n+1)/list.length);
 });
 return out;
}
// Adjoint of the model above, or migration of the same traces with migrate = true.
function engineOneWayAdjoint(op,wave,{period,eps,at,nt,dt,part=0,parts=1,apply=true},g,data,migrate=false,progress=()=>{}){
 const {df,list}=engineBand(wave,period,part,parts),dims=[g.ny||1,g.nx],M=dims[0]*dims[1],image=op.image(!migrate),scale=migrate?2*df*dt:2*df,growth=Float64Array.from({length:nt},(_,j)=>Math.exp(eps*j*dt));
 list.forEach((f,n)=>{
  const re=new Float64Array(M),im=new Float64Array(M),w=apply?wave.at(f):[1,0],a=w[0],b=-w[1],c=Math.cos(2*Math.PI*f*dt),s=-Math.sin(2*Math.PI*f*dt);
  at.forEach((q,i)=>{let u=1,v=0,x=0,y=0;const o=i*nt;for(let j=0;j<nt;j++){const d=data[o+j]*growth[j];x+=d*u;y+=d*v;const e=u*c-v*s;v=u*s+v*c;u=e;}re[q]+=scale*(x*a-y*b);im[q]+=scale*(x*b+y*a);});
  engineFFTn(re,im,dims);op.backward(f,eps,re,im,image,migrate);progress((n+1)/list.length);
 });
 return op.finish(image);
}

// ---------------------------------------------------------------------------------------------
// Method C. Factored eikonal equation, T = s₀·r·u, solved by fast sweeping. The factor removes the
// first-order error at the source. sigma = ∫v dl along rays gives the two-dimensional spreading.
function engineEikonal(slow,nx,nz,h,sx){
 const u=new Float64Array(nx*nz).fill(1e9),T=new Float64Array(nx*nz).fill(1e9),src=sx*nz,s0=slow[src],R=(i,j)=>Math.hypot(i-sx,j)*h;
 u[src]=1;T[src]=0;const near=(i,j)=>Math.abs(i-sx)<=1&&j<=1;
 for(let i=Math.max(0,sx-1);i<=Math.min(nx-1,sx+1);i++)for(let j=0;j<=1;j++){const q=i*nz+j;if(q!==src){u[q]=(slow[q]+s0)/2/s0;T[q]=u[q]*s0*R(i,j);}}
 // First-order sweeps to convergence, then second-order upwind differences on the settled front.
 let second=0;for(let pass=0;pass<20&&second<4;pass++){
  let change=0;
  for(const [dx,dz] of [[1,1],[-1,1],[1,-1],[-1,-1]])for(let i=dx>0?0:nx-1;i>=0&&i<nx;i+=dx)for(let j=dz>0?0:nz-1;j>=0&&j<nz;j+=dz){
   if(near(i,j))continue;const q=i*nz+j,s=slow[q],r=R(i,j),t0=s0*r,gx=s0*(i-sx)*h/r,gz=s0*j*h/r;
   const l=i?T[q-nz]:1e9,e=i<nx-1?T[q+nz]:1e9,t=j?T[q-1]:1e9,b=j<nz-1?T[q+1]:1e9,dirX=l<=e?1:-1,dirZ=t<=b?1:-1,Tx=Math.min(l,e),Tz=Math.min(t,b),qx=q-dirX*nz,qz=q-dirZ;
   let best=Math.min(Tx+(Tx<1e8?(s+slow[qx])/2*h:0),Tz+(Tz<1e8?(s+slow[qz])/2*h:0));
   if(Tx<1e8&&Tz<1e8){
    let cx=1,vx=u[qx],cz=1,vz=u[qz];
    if(second){const i2=i-2*dirX,j2=j-2*dirZ;if(i2>=0&&i2<nx&&T[q-2*dirX*nz]<=Tx&&!near(i-dirX,j)){cx=1.5;vx=2*u[qx]-.5*u[q-2*dirX*nz];}if(j2>=0&&j2<nz&&T[q-2*dirZ]<=Tz&&!near(i,j-dirZ)){cz=1.5;vz=2*u[qz]-.5*u[q-2*dirZ];}}
    const ax=cx*t0*dirX/h+gx,bx=t0*dirX*vx/h,az=cz*t0*dirZ/h+gz,bz=t0*dirZ*vz/h,A=ax*ax+az*az,B=ax*bx+az*bz,C=bx*bx+bz*bz-s*s,D=B*B-A*C;
    if(D>=0){const v=(B+Math.sqrt(D))/A*t0;if(v>=Math.max(Tx,Tz)-1e-12)best=second?v:Math.min(best,v);}
   }
   if(second||best<T[q]-1e-12){change=Math.max(change,Math.abs(T[q]-best));T[q]=best;u[q]=best/t0;}
  }
  if(second||change<1e-6)second++;
 }
 // ∇σ·∇T = 1 on the same upwind stencil, factored as σ = r·m so that a uniform medium is exact.
 const m=new Float64Array(nx*nz).fill(-1);
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)if(R(i,j)<=2.1*h)m[i*nz+j]=1/slow[i*nz+j];
 for(let pass=0;pass<2;pass++)for(const [dx,dz] of [[1,1],[-1,1],[1,-1],[-1,-1]])for(let i=dx>0?0:nx-1;i>=0&&i<nx;i+=dx)for(let j=dz>0?0:nz-1;j>=0&&j<nz;j+=dz){
  const r=R(i,j);if(r<=2.1*h)continue;const q=i*nz+j,left=i&&(i===nx-1||T[q-nz]<=T[q+nz]),up=j&&(j===nz-1||T[q-1]<=T[q+1]),xq=left?q-nz:q+nz,zq=up?q-1:q+1;
  const ex=(left?1:-1)*(i-sx)*h/r,ez=(up?1:-1)*j*h/r,px=T[xq]<T[q]?Math.max(0,s0*(h*ex*u[q]+r*(u[q]-u[xq]))):0,pz=T[zq]<T[q]?Math.max(0,s0*(h*ez*u[q]+r*(u[q]-u[zq]))):0;
  if(px&&m[xq]<0||pz&&m[zq]<0)continue;const den=px*(h*ex+r)+pz*(h*ez+r);if(den>0)m[q]=(h*h+r*(px?px*m[xq]:0)+r*(pz?pz*m[zq]:0))/den;
 }
 const time=new Float32Array(nx*nz),spread=new Float32Array(nx*nz);
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const q=i*nz+j,r=R(i,j)||h;time[q]=q===src?s0:T[q]/r;spread[q]=m[q]>0?m[q]:1/slow[q];}
 return {time,spread}; // mean slowness and σ/r: smooth, so they interpolate well
}
// Traveltime tables for surface stations. Kept until the background, grid or stations change.
function engineTables(line,g,o,from,to){
 const step=o.tableStep,skipX=Math.max(1,Math.round(step/g.hx)),h=skipX*g.hx,nx=Math.floor((g.nx-1)/skipX)+1,depth=(g.nz-1)*g.dz,nz=Math.ceil(depth/h)+2,slow=new Float64Array(nx*nz);
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const a=Math.max(0,(j-.5)*h/g.dz),b=Math.min(g.nz,(j+.5)*h/g.dz);let s=0,n=0;for(let k=Math.min(g.nz-1,Math.floor(a));k<Math.max(Math.ceil(b),Math.floor(a)+1)&&k<g.nz;k++){s+=line.slow[i*skipX*g.nz+k];n++;}slow[i*nz+j]=n?s/n:line.slow[i*skipX*g.nz+g.nz-1];}
 const every=Math.max(1,Math.round(o.stationStep/h)),first=Math.max(0,Math.floor((from-g.x0)/h/every)),last=Math.min(Math.floor((nx-1)/every),Math.ceil((to-g.x0)/h/every)),stations=[];
 for(let k=first;k<=last;k++)stations.push({x:g.x0+k*every*h,...engineEikonal(slow,nx,nz,h,k*every)});
 const mean=new Float32Array(nx*nz);for(let i=0;i<nx;i++){let s=0;mean[i*nz]=slow[i*nz];for(let j=1;j<nz;j++){s+=(slow[i*nz+j]+slow[i*nz+j-1])/2;mean[i*nz+j]=s/j;}}
 return {h,nx,nz,mean,x0:g.x0,first,gap:every*h,stations,v0:i=>1/slow[Math.max(0,Math.min(nx-1,i))*nz],bytes:stations.length*nx*nz*8};
}
// Table cells may straddle an interface. The exact vertical time of the fine column over the table's own
// vertical time corrects each point.
function engineVertical(t,line,g){
 const sums=new Map();return (x,z)=>{
  const i=Math.max(0,Math.min(g.nx-1,Math.round((x-g.x0)/g.hx)));let a=sums.get(i);if(!a){a=new Float64Array(g.nz+1);for(let k=0;k<g.nz;k++)a[k+1]=a[k]+line.slow[i*g.nz+k]*g.dz;sums.set(i,a);}
  const k=Math.min(g.nz-1,Math.floor(z/g.dz)),fine=(a[k]+(z-k*g.dz)*line.slow[i*g.nz+k])/Math.max(z,1e-6);
  const u=Math.max(0,Math.min(t.nx-1.001,(x-t.x0)/t.h)),v=Math.max(0,Math.min(t.nz-1.001,z/t.h)),p=Math.floor(u),q=Math.floor(v),e=u-p,f=v-q,o=p*t.nz+q,m=t.mean;
  return z>0?fine/((1-e)*((1-f)*m[o]+f*m[o+1])+e*((1-f)*m[o+t.nz]+f*m[o+t.nz+1])):1;
 };
}
// One-way time, σ and gradient from surface point xs to (x,z), blended between two stations.
function engineArrival(t,xs,x,z,out){
 const u=(xs-t.x0)/t.gap-t.first,k=Math.max(0,Math.min(t.stations.length-2,Math.floor(u))),w=Math.max(0,Math.min(1,u-k)),A=t.stations[k],B=t.stations[Math.min(k+1,t.stations.length-1)];
 // Each station is read at the same offset from itself, which keeps the point geometry.
 const read=(S,X)=>{const a=Math.max(0,Math.min(t.nx-1.001,(X-t.x0)/t.h)),b=Math.max(0,Math.min(t.nz-1.001,z/t.h)),i=Math.floor(a),j=Math.floor(b),p=a-i,q=b-j,o=i*t.nz+j,m=S.time,n=S.spread;out[4]=(1-p)*(1-q)*m[o]+(1-p)*q*m[o+1]+p*(1-q)*m[o+t.nz]+p*q*m[o+t.nz+1];out[5]=(1-p)*(1-q)*n[o]+(1-p)*q*n[o+1]+p*(1-q)*n[o+t.nz]+p*q*n[o+t.nz+1];out[6]=((1-q)*(m[o+t.nz]-m[o])+q*(m[o+t.nz+1]-m[o+1]))/t.h;out[7]=((1-p)*(m[o+1]-m[o])+p*(m[o+t.nz+1]-m[o+t.nz]))/t.h;};
 const X=x-xs,r=Math.hypot(X,z)||1e-6;read(A,x);const a4=out[4],a5=out[5],a6=out[6],a7=out[7];read(B,x);
 const s=a4+(out[4]-a4)*w,m=a5+(out[5]-a5)*w;
 out[0]=r*s;out[1]=r*m;out[2]=X/r*s+r*(a6+(out[6]-a6)*w);out[3]=z/r*s+r*(a7+(out[7]-a7)*w);
 // Slope along the surface, for the emergence angle.
 out[8]=-X/r*s+r*(out[4]-a4)/t.gap;
}
// Scatterers from every column: x, depth, coefficient, tan(dip).
function engineScatterers(line,g,tables){
 const fit=engineVertical(tables,line,g),c=[],x=[],z=[],r=[],t=[];line.events.forEach((col,i)=>{for(let k=0;k<col.z.length;k++)if(col.r[k]&&col.z[k]<(g.nz-6)*g.dz&&col.z[k]>0){x.push(g.x0+i*g.hx);z.push(col.z[k]);r.push(col.r[k]);t.push(line.tan[i*g.nz+Math.round(col.z[k]/g.dz)]);c.push(fit(x.at(-1),col.z[k]));}});
 return {x:Float32Array.from(x),z:Float32Array.from(z),r:Float32Array.from(r),t:Float32Array.from(t),c:Float32Array.from(c)};
}
// Kirchhoff summation over scatterers for surface positions xs. Spikes are spread over a fine time
// grid with a band-limited interpolator, then shaped once per trace by √(iω)·W(f).
// adjoint: exact transpose. r receives the sum.
function engineKirchhoff(t,s,g,o,xs,nt,dt,data,adjoint,progress=()=>{}){
 const n=s.x.length,rad=Math.PI/180,limit=o.angle*rad,soft=Math.min(15*rad,limit/2),q=new Float64Array(9),table=engineTaps(),r=adjoint?new Float64Array(n):s.r,v0=t.v0(0);
 for(let i=0;i<xs.length;i++){
  const base=i*nt;
  for(let k=0;k<n;k++){
   const X=s.x[k]-xs[i],z=s.z[k];if(!adjoint&&!r[k])continue;if(Math.abs(X)>z*o.reach)continue;
   engineArrival(t,xs[i],s.x[k],z,q);const pos=2*q[0]*s.c[k]/dt;if(!(pos>=0&&pos<nt+4))continue;
   const grad=Math.hypot(q[2],q[3])||1e-9,cos=q[3]/grad,sin=q[2]/grad;if(cos<=0)continue;const a=engineTaper(Math.acos(Math.min(1,cos)),limit,soft);if(!a)continue;
   // Surface element times obliquity: dx·(cos φ − tan α·sin φ). Without obliquity: dx/cos α.
   let w=a*g.hx/dt/Math.sqrt(Math.PI*q[1])*(o.oblique?Math.max(0,cos-s.t[k]*sin):Math.hypot(1,s.t[k]));
   if(o.spread)w*=o.spreadReference/(2*q[1]);
   const j=Math.floor(pos),f=Math.round((pos-j)*256)*8;
   if(adjoint){let v=0;for(let e=0;e<8;e++){const p=j-3+e;if(p>=0&&p<nt)v+=table[f+e]*data[base+p];}r[k]+=w*v;}
   else{const v=w*r[k];for(let e=0;e<8;e++){const p=j-3+e;if(p>=0&&p<nt)data[base+p]+=v*table[f+e];}}
  }
  if(i%8===0)progress(i/xs.length);
 }
 return r;
}
// Filter traces in frequency by a complex response. conjugate gives the adjoint.
function engineShape(data,nt,dt,response,conjugate=false,pad=0){
 const N=engineSize(nt+pad),re=new Float64Array(N),im=new Float64Array(N),run=engineFFT(N),a=new Float64Array(N/2),b=new Float64Array(N/2);
 for(let k=1;k<N/2;k++){const w=response(k/(N*dt));a[k]=w[0];b[k]=conjugate?-w[1]:w[1];}
 for(let o=0;o<data.length;o+=nt){re.fill(0);im.fill(0);for(let j=0;j<nt;j++)re[j]=data[o+j];run(re,im);re[0]=im[0]=re[N/2]=im[N/2]=0;for(let k=1;k<N/2;k++){const x=re[k]*a[k]-im[k]*b[k],y=re[k]*b[k]+im[k]*a[k];re[k]=x;im[k]=y;re[N-k]=x;im[N-k]=-y;}run(im,re);for(let j=0;j<nt;j++)data[o+j]=re[j]/N;}
 return data;
}
const engineHalf=(f,sign=1)=>{const a=Math.sqrt(Math.PI*f);return [a,sign*a];}; // √(±iω) = √(πf)(1 ± i)
// Kirchhoff migration of zero-offset traces: I = Σ dx·cosθ/√(πσ)·√(−iω)D(2T). With rms velocities
// it is a time migration; with tables, a depth migration.
function engineKirchhoffMigrate(o,data,xs,hx,nt,dt,images,nz,dz,arrival,surface,fit=null,progress=()=>{}){
 const d=engineShape(Float32Array.from(data),nt,dt,f=>{const [a,b]=engineHalf(f,-1);return [a,b];},false,nt),rad=Math.PI/180,limit=o.angle*rad,soft=Math.min(15*rad,limit/2),q=new Float64Array(9),out=new Float32Array(images.length*nz);
 images.forEach((x,i)=>{
  for(let m=0;m<xs.length;m++)for(let j=1;j<nz;j++){
   const z=j*dz;arrival(xs[m],x,z,q);const pos=2*q[0]*(fit?fit[i*nz+j]:1)/dt,p=Math.floor(pos);if(!(p>=1&&p<nt-2))continue;
   const sin=Math.min(1,Math.abs(q[8])*surface),angle=Math.asin(sin),a=engineTaper(angle,limit,soft);if(!a)continue;
   const u=pos-p,b=m*nt+p,A=d[b-1],B=d[b],C=d[b+1],D=d[b+2];
   out[i*nz+j]+=a*Math.cos(angle)*hx/Math.sqrt(Math.PI*q[1])*(B+.5*u*(C-A+u*(2*A-5*B+4*C-D+u*(3*(B-C)+D-A))));
  }
  progress((i+1)/images.length);
 });
 return out;
}

// ---------------------------------------------------------------------------------------------
// Method D. Full acoustic exploding reflectors. Uses waveSolve with half velocity and constant
// impedance, so nothing reflects again on the way up and a flat bed gives R·w(t − T).
function engineHalfVelocity(line,g,p,x0){
 const v=new Float32Array(p.nx*p.nz),rho=new Float32Array(p.nx*p.nz);
 for(let i=0;i<p.nx;i++)for(let j=0;j<p.nz;j++){
  const a=Math.max(0,Math.min(g.nx-1.0001,(x0+i*p.h-g.x0)/g.hx)),k=Math.round(a),z=j*p.h/g.dz,lo=Math.max(0,z-.5*p.h/g.dz),hi=Math.min(g.nz,z+.5*p.h/g.dz);let s=0,q=Math.min(lo,g.nz-1),n=0;
  while(q<hi-1e-9&&q<g.nz){const e=Math.min(hi,Math.floor(q+1e-9)+1);s+=(e-q)*line.slow[k*g.nz+Math.min(g.nz-1,Math.floor(q+1e-9))];n+=e-q;q=e;}
  v[i*p.nz+j]=.5*(n?n/s:1/line.slow[k*g.nz+g.nz-1]);rho[i*p.nz+j]=2000/v[i*p.nz+j];
 }
 return {vp:v,rho};
}
function engineERMPlan(g,o,wave,record,sample){
 // Points per shortest wavelength for each spatial order, at the highest modelled frequency.
 const points=o.points||{2:12,4:6.5,8:4.5}[o.order],h0=o.vmin/2/(wave.high*points),h=g.dx>=h0?g.dx/Math.ceil(g.dx/h0-1e-9):g.dx*Math.floor(h0/g.dx+1e-9),sum={2:1,4:7/6,8:1.2863}[o.order];
 const dt0=(o.courant||.9)*h/(o.vmax/2*Math.SQRT2*sum),every=Math.max(1,Math.ceil(sample/1000/dt0)),dt=sample/1000/every,n=o.pml||20,nx=Math.round((g.nx-1)*g.hx/h)+1,nz=Math.ceil((g.nz-1)*g.dz/h)+1,ns=Math.round(record*1000/sample)+1;
 let lead=Math.ceil(Math.min(wave.half,1.5)/dt);const nt=lead+(ns-1)*every,cells=(nx+2*n)*(nz+2*n);
 return {h,hz:h,dt,every,nx,nz,pad:0,ns,nt,lead,freq:wave.high/2.5,sample,free:false,cells,pmlCells:n,points:o.vmin/2/(wave.high*h),work:cells*nt};
}
// Leapfrog steps carry a true frequency W as 2/dt·asin(W·dt/2). Traces to be propagated backwards are
// rewritten at those frequencies first, so that beds return to their true depth.
function engineDispersion(data,ns,sample,dt,high){
 const T=2*ns*sample,nf=Math.ceil(Math.min(high,.45/sample)*T),out=new Float32Array(data.length),N=data.length/ns,parts=[];
 for(let k=1;k<nf;k++){const W=2*Math.PI*k/T,w=2/dt*Math.asin(Math.min(1,W*dt/2));parts.push([Math.cos(W*sample),-Math.sin(W*sample),Math.cos(w*sample),Math.sin(w*sample)]);}
 const x=new Float64Array(nf),y=new Float64Array(nf),scale=2/(2*ns);
 for(let i=0;i<N;i++){const o=i*ns;let any=false;for(let j=0;j<ns&&!any;j++)any=data[o+j]!==0;if(!any)continue;
  for(let k=0;k<parts.length;k++){const [c,s,p,q]=parts[k];let u=1,v=0,a=0,b=0;for(let j=0;j<ns;j++){const d=data[o+j];a+=d*u;b+=d*v;const e=u*c-v*s;v=u*s+v*c;u=e;}a*=scale;b*=scale;for(let j=0;j<ns;j++){out[o+j]+=a;const e=a*p-b*q;b=a*q+b*p;a=e;}}
 }
 return out;
}

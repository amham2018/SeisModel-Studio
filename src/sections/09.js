
function labFFT(re,im,inverse=false){
 const n=re.length;if(n<1||(n&(n-1)))throw Error('FFT length must be a power of two');
 for(let i=1,j=0;i<n;i++){let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]];}}
 for(let len=2;len<=n;len*=2){const a=(inverse?2:-2)*Math.PI/len;for(let i=0;i<n;i+=len)for(let j=0;j<len/2;j++){const p=i+j,q=p+len/2,c=Math.cos(a*j),s=Math.sin(a*j),r=re[q]*c-im[q]*s,t=re[q]*s+im[q]*c;re[q]=re[p]-r;im[q]=im[p]-t;re[p]+=r;im[p]+=t;}}
 if(inverse)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n;}
}

/* Experimental bounded WebGPU FFT and linear convolution. CPU reference required. */
const gpuFFTShader = `
struct P { n:u32, stage:u32, inverse:u32, mode:u32 };
@group(0) @binding(0) var<storage,read> a:array<vec2<f32>>;
@group(0) @binding(1) var<storage,read_write> b:array<vec2<f32>>;
@group(0) @binding(2) var<uniform> p:P;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id:vec3<u32>){
 let i=id.x;if(i>=p.n){return;}
 if(p.mode==0u){let bits=u32(log2(f32(p.n)));var j=0u;if(bits>0u){j=reverseBits(i)>>(32u-bits);}b[i]=a[j];return;}
 let half=p.stage/2u;let k=i%half;let base=(i/p.stage)*p.stage+k;
 let sign=select(-1.0,1.0,p.inverse==1u);let angle=sign*6.283185307179586*f32(k)/f32(p.stage);
 let w=vec2<f32>(cos(angle),sin(angle));let v=a[base+half];let t=vec2<f32>(w.x*v.x-w.y*v.y,w.x*v.y+w.y*v.x);
 var z=select(a[base]+t,a[base]-t,(i%p.stage)>=half);
 if(p.inverse==1u && p.stage==p.n){z=z/f32(p.n);}b[i]=z;
}`;
function gpuFFTReference(input,inverse=false){const n=input.length/2,r=new Float64Array(n),im=new Float64Array(n);for(let i=0;i<n;i++){r[i]=input[2*i];im[i]=input[2*i+1];}labFFT(r,im,inverse);return Float32Array.from({length:2*n},(_,i)=>i%2?im[i>>1]:r[i>>1]);}
function gpuFFTCheck(actual,expected){if(actual.length!==expected.length)throw Error('FFT length mismatch');let scale=0,error=0;for(let i=0;i<expected.length;i++){if(!Number.isFinite(actual[i])||!Number.isFinite(expected[i]))throw Error('Nonfinite FFT output');scale=Math.max(scale,Math.abs(expected[i]));error=Math.max(error,Math.abs(actual[i]-expected[i]));}if(error>Math.max(1e-7,scale*3e-5))throw Error('GPU FFT reference mismatch: '+error);return error;}
async function studioGPUFFT(input,inverse=false){const n=input.length/2;if(!Number.isInteger(n)||n<1||n>65536||(n&(n-1)))throw Error('FFT length must be a power of two up to 65536');const expected=gpuFFTReference(input,inverse);if(!navigator.gpu||n===1)return {data:expected,backend:'CPU'};let device,buffers=[];try{const adapter=await navigator.gpu.requestAdapter();if(!adapter)throw Error('No GPU adapter');device=await adapter.requestDevice();const size=input.byteLength;if(size>device.limits.maxStorageBufferBindingSize||size>device.limits.maxBufferSize||Math.ceil(n/64)>device.limits.maxComputeWorkgroupsPerDimension)throw Error('GPU limit');const shader=device.createShaderModule({code:gpuFFTShader});const info=await shader.getCompilationInfo();if(info.messages.some(m=>m.type==='error'))throw Error('Shader compilation failed');const pipe=await device.createComputePipelineAsync({layout:'auto',compute:{module:shader,entryPoint:'main'}});const make=(size,usage)=>{const b=device.createBuffer({size,usage});buffers.push(b);return b;};let a=make(size,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC),b=make(size,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC),u=make(16,GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST),read=make(size,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST);device.queue.writeBuffer(a,0,input);for(let stage=1;stage<=n;stage*=2){device.queue.writeBuffer(u,0,new Uint32Array([n,stage,inverse?1:0,stage===1?0:1]));const enc=device.createCommandEncoder(),pass=enc.beginComputePass();pass.setPipeline(pipe);pass.setBindGroup(0,device.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:a}},{binding:1,resource:{buffer:b}},{binding:2,resource:{buffer:u}}]}));pass.dispatchWorkgroups(Math.ceil(n/64));pass.end();device.queue.submit([enc.finish()]);[a,b]=[b,a];}const enc=device.createCommandEncoder();enc.copyBufferToBuffer(a,0,read,0,size);device.queue.submit([enc.finish()]);await read.mapAsync(GPUMapMode.READ);let actual;try{actual=new Float32Array(read.getMappedRange().slice(0));}finally{read.unmap();}gpuFFTCheck(actual,expected);return {data:actual,backend:'GPU verified'};}catch(err){return {data:expected,backend:'CPU fallback',reason:err.message};}finally{for(const b of buffers)b.destroy();if(device)device.destroy();}}
async function studioGPUConvolve(a,b){if(!a.length||!b.length)throw Error('Empty convolution input');const len=a.length+b.length-1,n=labFFTSize(len);if(n>65536)throw Error('Convolution exceeds experimental FFT limit');const x=new Float32Array(n*2),y=new Float32Array(n*2);for(let i=0;i<a.length;i++)x[2*i]=a[i];for(let i=0;i<b.length;i++)y[2*i]=b[i];const A=await studioGPUFFT(x),B=await studioGPUFFT(y),z=new Float32Array(n*2);for(let i=0;i<n;i++){const r=A.data[2*i],s=A.data[2*i+1],u=B.data[2*i],v=B.data[2*i+1];z[2*i]=r*u-s*v;z[2*i+1]=r*v+s*u;}const C=await studioGPUFFT(z,true);return {data:Float32Array.from({length:len},(_,i)=>C.data[2*i]),backend:[A.backend,B.backend,C.backend].every(v=>v==='GPU verified')?'GPU verified':'CPU or hybrid fallback'};}
function labFFTSize(n){let m=1;while(m<n)m*=2;return m;}
function labSpectral(a,dt,op,lo,hi,phase){const N=labFFTSize(a.length*2),re=new Float64Array(N),im=new Float64Array(N);re.set(a);labFFT(re,im);let peak=0;for(let k=0;k<N;k++)peak=Math.max(peak,Math.hypot(re[k],im[k]));for(let k=0;k<N;k++){const f=Math.min(k,N-k)/(N*dt),mag=Math.hypot(re[k],im[k]);let w=1;if(op==='bandpass'||op==='notch'){const pass=f>=lo&&f<=hi?1:0;w=op==='bandpass'?pass:1-pass;}if(op==='whiten')w=peak/Math.max(peak*.05,mag,1e-20);const p=op==='phase'&&k!==0&&k!==N/2?(k<N/2?1:-1)*phase*Math.PI/180:0,r=re[k],i=im[k];re[k]=w*(r*Math.cos(p)-i*Math.sin(p));im[k]=w*(r*Math.sin(p)+i*Math.cos(p));}labFFT(re,im,true);return Float32Array.from(re.subarray(0,a.length));}

function saAnalytic(a){
 const N=labFFTSize(a.length*2),r=new Float64Array(N),i=new Float64Array(N);r.set(a);labFFT(r,i);
 for(let k=1;k<N;k++){const g=k<N/2?2:k===N/2?1:0;r[k]*=g;i[k]*=g;}labFFT(r,i,true);
 const e=new Float64Array(a.length),p=new Float64Array(a.length);for(let j=0;j<a.length;j++){e[j]=Math.hypot(a[j],i[j]);p[j]=Math.atan2(i[j],a[j]);}
 // This numerical floor follows amplitude units. It does not estimate noise.
 let peak=0;
 for(const value of e)peak=Math.max(peak,value);
 return {q:i.subarray(0,a.length),e,p,floor:peak*1e-12};
}
function saSpectral(a,j,w,dt,f){let re=0,im=0,ws=0;for(let k=Math.max(0,j-w);k<=Math.min(a.length-1,j+w);k++){const t=k-j,h=.5+.5*Math.cos(Math.PI*t/(w+1)),p=2*Math.PI*f*t*dt;re+=h*a[k]*Math.cos(p);im-=h*a[k]*Math.sin(p);ws+=h;}return [2*Math.hypot(re,im)/Math.max(ws,1e-20),Math.atan2(im,re)*180/Math.PI];}
function saSpectrum(a,j,w,dt){const len=2*w+1,N=labFFTSize(len*2),r=new Float64Array(N),i=new Float64Array(N);for(let k=-w;k<=w;k++){const z=j+k;if(z>=0&&z<a.length)r[k+w]=a[z]*(.5+.5*Math.cos(Math.PI*k/(w+1)));}labFFT(r,i);let total=0,mean=0,second=0,peak=-1,dominant=0,log=0,low=0;const p=[];for(let k=0;k<=N/2;k++){const power=r[k]**2+i[k]**2,f=k/(N*dt);p.push(power);total+=power;mean+=power*f;second+=power*f*f;if(power>peak){peak=power;dominant=f;}if(k<=N/4)low+=power;log+=Math.log(Math.max(power,1e-30));}if(total<=1e-24)return {dominant:0,centroid:0,specwidth:0,specentropy:0,lowenergy:0,highenergy:0,energyratio:0,rolloff:0,flatness:0,attenuation:0};mean/=total;let ent=0,cum=0,roll=-1;for(let k=0;k<p.length;k++){const q=p[k]/total;if(q>0)ent-=q*Math.log2(q);cum+=q;if(cum>=.85&&roll<0)roll=k/(N*dt);}return {dominant,centroid:mean,specwidth:Math.sqrt(Math.max(0,second/total-mean*mean)),specentropy:ent,lowenergy:low/total,highenergy:1-low/total,energyratio:Math.min(1e6,low/Math.max(total-low,total*1e-6)),rolloff:Math.max(0,roll),flatness:Math.min(1,Math.exp(log/p.length)/(total/p.length)),attenuation:low/total};}
function saSlope(a,b,j,w,lag){
 if(a===b)return 0;
 let best=-Infinity,shift=0;
 for(let l=-lag;l<=lag;l++){
  const corr=saCorr(a,b,j,w,l);
  if(corr===null)continue;
  const score=corr-.003*Math.abs(l);
  if(score>best){best=score;shift=l;}
 }
 return shift;
}
function saCorr(a,b,j,w,l=0){
 let aa=0,bb=0,ab=0;
 for(let k=Math.max(0,j-w,-l);k<=Math.min(a.length-1,j+w,b.length-1-l);k++){
  const x=a[k],y=b[k+l];aa+=x*x;bb+=y*y;ab+=x*y;
 }
 // Float32 samples accumulate in double precision. Zero energy has no correlation.
 if(!aa||!bb)return null;
 return Math.max(-1,Math.min(1,ab/Math.sqrt(aa*bb)));
}
function saStats(a,j,w,dt,threshold){const lo=Math.max(0,j-w),hi=Math.min(a.length-1,j+w),N=hi-lo+1;let sum=0,abs=0,ss=0,mx=-Infinity,mn=Infinity,pos=0,neg=0,zeros=0,rough=0;for(let k=lo;k<=hi;k++){const x=a[k];sum+=x;abs+=Math.abs(x);ss+=x*x;mx=Math.max(mx,x);mn=Math.min(mn,x);if(x>0)pos+=x;else neg+=x;if(k>lo){if(x*a[k-1]<0)zeros++;rough+=Math.abs(x-a[k-1]);}}const mean=sum/N,rms=Math.sqrt(ss/N),variance=Math.max(0,ss/N-mean*mean),sd=Math.sqrt(variance),peak=Math.max(Math.abs(mx),Math.abs(mn));let m3=0,m4=0,th=0;for(let k=lo;k<=hi;k++){const d=a[k]-mean;m3+=d**3;m4+=d**4;if(peak>0&&Math.abs(a[k])>=peak*threshold/100)th++;}return {mean,absmean:abs/N,rms,max:mx,min:mn,peakabs:peak,p2p:mx-mn,variance,contrast:sd,energy:ss*dt,intensity:ss/N,skew:sd>1e-12?m3/N/sd**3:0,kurt:sd>1e-12?m4/N/sd**4-3:0,positive:pos,negative:neg,crest:rms?peak/rms:0,zerocross:zeros/Math.max(dt,(N-1)*dt),roughness:rough/Math.max(1,N-1),integrated:sum*dt,thickness:th*dt,normalize:rms?a[j]/rms:0,agc:sd?(a[j]-mean)/sd:0,lo,hi,peak};}
function saTexture(a,j,w){const lo=Math.max(0,j-w),hi=Math.min(a.length-1,j+w),N=hi-lo+1,bins=new Uint32Array(8),M=new Float64Array(64);let peak=0;for(let k=lo;k<=hi;k++)peak=Math.max(peak,Math.abs(a[k]));const quant=x=>Math.min(7,Math.max(0,Math.floor((x/Math.max(peak,1e-20)+1)*4)));let pairs=0;for(let k=lo;k<=hi;k++){const u=quant(a[k]);bins[u]++;if(k<hi){const v=quant(a[k+1]);M[u*8+v]++;M[v*8+u]++;pairs+=2;}}let entropy=0,uniformity=0;for(const b of bins)if(b){const p=b/N;entropy-=p*Math.log2(p);uniformity+=p*p;}let homogeneity=0,glcmcontrast=0,dissimilarity=0,glcmentropy=0,glcmenergy=0,mu=0,nu=0,uu=0,vv=0,uv=0;for(let u=0;u<8;u++)for(let v=0;v<8;v++){const p=M[u*8+v]/Math.max(1,pairs);if(!p)continue;homogeneity+=p/(1+(u-v)**2);glcmcontrast+=p*(u-v)**2;dissimilarity+=p*Math.abs(u-v);glcmentropy-=p*Math.log2(p);glcmenergy+=p*p;mu+=p*u;nu+=p*v;uu+=p*u*u;vv+=p*v*v;uv+=p*u*v;}const den=Math.sqrt(Math.max(0,uu-mu*mu)*Math.max(0,vv-nu*nu));return {entropy,uniformity,homogeneity,glcmcontrast,dissimilarity,glcmcorr:den?(uv-mu*nu)/den:0,glcmentropy,glcmenergy};}
// The two Gram matrices share nonzero eigenvalues. Use the smaller one.
function saEigenCoherence(neighbors,lo,hi){
 const traces=neighbors.length,samples=hi-lo+1,n=Math.min(traces,samples);
 const a=new Float64Array(n*n);
 let total=0;
 for(let i=0;i<n;i++)for(let j=i;j<n;j++){
  let dot=0;
  if(traces<=samples){
   const x=neighbors[i],y=neighbors[j];
   for(let k=lo;k<=hi;k++)dot+=x[k]*y[k];
  }else{
   for(const trace of neighbors)dot+=trace[lo+i]*trace[lo+j];
  }
  a[i*n+j]=a[j*n+i]=dot;
  if(i===j)total+=dot;
 }
 if(!total)return 0;
 // Symmetric Householder reduction preserves all reflection groups, even
 // when the strongest trace is orthogonal to the dominant group.
 const v=new Float64Array(n),p=new Float64Array(n);
 for(let k=0;k<n-2;k++){
  const start=k+1;
  let norm=0;
  for(let i=start;i<n;i++){v[i]=a[k*n+i];norm+=v[i]*v[i];}
  if(!norm)continue;
  const alpha=v[start]>=0?-Math.sqrt(norm):Math.sqrt(norm);
  v[start]-=alpha;
  const scale=1/Math.sqrt(-alpha*v[start]);
  for(let i=start;i<n;i++)v[i]*=scale;
  // H = I - vvᵀ, with vᵀv = 2. Apply H A H to the trailing block.
  let dot=0;
  for(let i=start;i<n;i++){
   let sum=0;
   for(let j=start;j<n;j++)sum+=a[i*n+j]*v[j];
   p[i]=sum;dot+=sum*v[i];
  }
  for(let i=start;i<n;i++)p[i]-=.5*dot*v[i];
  for(let i=start;i<n;i++)for(let j=i;j<n;j++){
   a[i*n+j]-=v[i]*p[j]+p[i]*v[j];
   a[j*n+i]=a[i*n+j];
  }
  a[k*n+start]=alpha;
 }
 // Normalize by total energy. A Sturm count locates the largest eigenvalue
 // in [0,1] without needing eigenvectors or a starting direction.
 let lower=0,upper=1;
 for(let i=0;i<n;i++){
  v[i]=a[i*n+i]/total;
  if(i)p[i]=(a[(i-1)*n+i]/total)**2;
 }
 for(let step=0;step<40;step++){
  const mid=(lower+upper)/2;
  let pivot=v[0]-mid,above=pivot>0;
  for(let i=1;i<n&&!above;i++){
   pivot=v[i]-mid-p[i]/(pivot===0?-1e-100:pivot);
   above=pivot>0;
  }
  if(above)lower=mid;else upper=mid;
 }
 return (lower+upper)/2;
}
function saSpatial(neighbors,j,w,kind,lag){const a=neighbors[0],lo=Math.max(0,j-w),hi=Math.min(a.length-1,j+w),m=neighbors.length;
if(kind==='eigcoh')return saEigenCoherence(neighbors,lo,hi);
let energy=0,sumSq=0,varSum=0;const shifts=kind==='continuity'?neighbors.map(b=>saSlope(a,b,j,w,lag)):neighbors.map(()=>0);for(let k=lo;k<=hi;k++){let sum=0,ss=0,count=0;for(let h=0;h<m;h++){const z=k+shifts[h];if(z<0||z>=a.length)continue;const v=neighbors[h][z];sum+=v;ss+=v*v;count++;}energy+=ss;sumSq+=sum*sum/Math.max(1,count);varSum+=Math.max(0,ss/Math.max(1,count)-(sum/Math.max(1,count))**2);}const sem=energy>0?Math.min(1,sumSq/energy):0;if(kind==='coherence'||kind==='continuity')return sem;if(kind==='chaos'||kind==='fault')return energy>0?1-sem:0;if(kind==='spatialvar')return varSum/(hi-lo+1);if(kind==='corr'||kind==='discontinuity'){
 let corr=0,valid=0;
 for(let h=1;h<m;h++){
  const value=saCorr(a,neighbors[h],j,w);
  if(value===null)continue;
  corr+=value;valid++;
 }
 if(!valid)return 0;
 corr/=valid;
 return kind==='corr'?corr:(1-corr)/2;
}
return 0;}
function saGeometry(c,a,l,b,u,q,j,w,lag,kind,diag){const dt=c.domain==='Depth'?c.dz:c.dt/1000,dx=c.dx,dy=c.dy||dx,sl=saSlope(a,l,j,w,lag),sr=saSlope(a,b,j,w,lag),su=saSlope(a,u,j,w,lag),sd=saSlope(a,q,j,w,lag),sx=(l===a?sr:b===a?-sl:(sr-sl)/2),sy=(u===a?sd:q===a?-su:(sd-su)/2),px=sx*dt/dx,py=sy*dt/dy,hxx=l===a||b===a?0:(sr+sl)*dt/(dx*dx),hyy=u===a||q===a?0:(sd+su)*dt/(dy*dy),hxy=diag?diag*dt/(4*dx*dy):0,mean=(hxx+hyy)/2,rad=Math.hypot((hxx-hyy)/2,hxy),k1=mean+rad,k2=mean-rad;return {dip:sx,crossdip:sy,dipmag:Math.hypot(px,py),azimuth:px===0&&py===0?0:(Math.atan2(py,px)*180/Math.PI+360)%360,curvature:hxx,crosscurv:hyy,meancurv:mean,gausscurv:k1*k2,maxcurv:k1,mincurv:k2,poscurv:Math.max(0,k1),negcurv:Math.min(0,k2),shapeindex:rad>1e-20?2/Math.PI*Math.atan(mean/rad):mean?Math.sign(mean):0,curvedness:Math.hypot(k1,k2)/Math.sqrt(2)}[kind];}
function saComputeTrace(d,x,y,kind,o,out){const c=d.c,ns=c.ns,dt=c.domain==='Depth'?c.dz:c.dt/1000,w=o.w,lag=o.lag,off=(y*c.nx+x)*ns,at=(xx,yy)=>d.arr.subarray((yy*c.nx+xx)*ns,(yy*c.nx+xx+1)*ns),a=at(x,y),l=x>0?at(x-1,y):a,b=x<c.nx-1?at(x+1,y):a,u=y>0?at(x,y-1):a,q=y<c.ny-1?at(x,y+1):a;
const complex=['envelope','phase','cosphase','sinphase','quadrature','instfreq','instband','instq','envslope','envcurv','sweetness','polarity','weightedfreq','tuning'].includes(kind),an=complex?saAnalytic(a):null,spatial=['coherence','chaos','fault','continuity','corr','discontinuity','spatialvar','eigcoh'].includes(kind),neighbors=[a],geom=['dip','crossdip','dipmag','azimuth','curvature','crosscurv','meancurv','gausscurv','maxcurv','mincurv','poscurv','negcurv','shapeindex','curvedness'].includes(kind);if(spatial)for(let yy=Math.max(0,y-o.lat);yy<=Math.min(c.ny-1,y+o.lat);yy++)for(let xx=Math.max(0,x-o.lat);xx<=Math.min(c.nx-1,x+o.lat);xx++)if(xx!==x||yy!==y)neighbors.push(at(xx,yy));
let cum=0;
const freqs=complex?new Float64Array(ns):null;
// Sample zero copies the first forward difference when both endpoints exist.
const validPair=k=>ns>1&&an.e[k]>an.floor&&an.e[k===0?1:k-1]>an.floor;
if(complex&&ns>1){
 for(let j=1;j<ns;j++){
  if(!validPair(j))continue;
  const p=an.p[j]-an.p[j-1];
  freqs[j]=Math.atan2(Math.sin(p),Math.cos(p))/(2*Math.PI*dt);
 }
 freqs[0]=freqs[1];
}
for(let j=0;j<ns;j++){let z=0,prev=Math.max(0,j-1),next=Math.min(ns-1,j+1),span=Math.max(1,next-prev)*dt;
if(kind==='raw')z=a[j];
else if(complex){const amp=an.e[j],p=amp>an.floor?an.p[j]:0,f=freqs[j],slope=(an.e[next]-an.e[prev])/span,band=amp>an.floor?Math.abs(slope)/(2*Math.PI*amp):0;switch(kind){case'envelope':z=amp;break;case'phase':z=p*180/Math.PI;break;case'cosphase':z=amp>an.floor?Math.cos(p):0;break;case'sinphase':z=amp>an.floor?Math.sin(p):0;break;case'quadrature':z=an.q[j];break;case'instfreq':z=amp>an.floor?f:0;break;case'instband':z=amp>an.floor?Math.min(.5/dt,band):0;break;case'instq':z=amp>an.floor?Math.min(1000,Math.abs(f)/Math.max(2*band,1e-9)):0;break;case'envslope':z=slope;break;case'envcurv':z=j>0&&j<ns-1?(an.e[next]-2*amp+an.e[prev])/(dt*dt):0;break;case'sweetness':z=amp/Math.sqrt(Math.max(.001,Math.abs(f)));break;case'polarity':z=amp>an.floor?Math.sign(a[j]):0;break;case'tuning':z=amp>an.floor&&Math.abs(f)>1e-9?Math.min(ns*dt,.5/Math.abs(f)):0;break;case'weightedfreq':{let s=0,t=0;for(let k=Math.max(0,j-w);k<=Math.min(ns-1,j+w);k++){if(!validPair(k))continue;s+=an.e[k]*freqs[k];t+=an.e[k];}z=t>0?s/t:0;break;}}}
else if(kind==='spectral'||kind==='specphase')z=saSpectral(a,j,w,dt,o.freq)[kind==='spectral'?0:1];
else if(['dominant','centroid','specwidth','specentropy','lowenergy','highenergy','energyratio','rolloff','flatness','attenuation'].includes(kind))z=saSpectrum(a,j,w,dt)[kind];
else if(geom){let cross=0;if(x>0&&x<c.nx-1&&y>0&&y<c.ny-1&&['meancurv','gausscurv','maxcurv','mincurv','poscurv','negcurv','shapeindex','curvedness'].includes(kind))cross=saSlope(a,at(x+1,y+1),j,w,lag)-saSlope(a,at(x+1,y-1),j,w,lag)-saSlope(a,at(x-1,y+1),j,w,lag)+saSlope(a,at(x-1,y-1),j,w,lag);z=saGeometry(c,a,l,b,u,q,j,w,lag,kind,cross);}
else if(spatial)z=saSpatial(neighbors,j,w,kind,lag);
else if(['entropy','uniformity','homogeneity','glcmcontrast','dissimilarity','glcmcorr','glcmentropy','glcmenergy'].includes(kind))z=saTexture(a,j,w)[kind];
else if(kind==='impedance'){cum+=a[j];z=2*cum;}
else if(kind==='vertical')z=(a[next]-a[prev])/span;
else if(kind==='laplacian')z=j>0&&j<ns-1?(a[next]-2*a[j]+a[prev])/(dt*dt):0;
else if(['horizontal','crossderiv','gradient','edge'].includes(kind)){const gx=(b[j]-l[j])/(c.dx*(l===a||b===a?1:2)),gy=(q[j]-u[j])/((c.dy||c.dx)*(u===a||q===a?1:2));z=kind==='horizontal'?gx:kind==='crossderiv'?gy:Math.hypot(gx,gy);}
else if(kind==='gaussian'){let sum=0,weight=0;for(let k=Math.max(0,j-w);k<=Math.min(ns-1,j+w);k++){const h=Math.exp(-.5*((k-j)/Math.max(1,w/2))**2);sum+=h*a[k];weight+=h;}z=sum/weight;}
else if(kind==='median'||kind==='mad'){const vals=Array.from(a.subarray(Math.max(0,j-w),Math.min(ns,j+w+1))).sort((a,b)=>a-b),median=labPercentile(vals,.5);z=kind==='median'?median:labPercentile(vals.map(v=>Math.abs(v-median)).sort((a,b)=>a-b),.5);}
else{const stats=saStats(a,j,w,dt,o.threshold);if(!(kind in stats))throw Error('Unknown attribute '+kind);z=stats[kind];}
out[off+j]=Number.isFinite(z)?Math.max(-3.4e38,Math.min(3.4e38,z)):0;
}}

function labGassmann(p){const {vp,vs,rho,phi,km,k1,r1,k2,r2,sat}=p;if(!Object.values(p).every(Number.isFinite)||!(vp>0&&vs>0&&rho>0&&phi>0&&phi<1&&km>0&&k1>0&&k2>0&&r1>0&&r2>0&&sat>=0&&sat<=1))throw Error('Nonphysical rock physics input');const mu=rho*vs*vs,ks=rho*(vp*vp-4*vs*vs/3),a=phi*km/k1+1-phi,den=a+ks/km-2;if(ks<=0||ks>=km||Math.abs(den)<1e-10)throw Error('Invalid saturated bulk modulus');const kd=(ks*a-km)/den;if(kd<=0||kd>=km)throw Error('Invalid dry frame modulus');const kf=1/((1-sat)/k1+sat/k2),rf=(1-sat)*r1+sat*r2,bulk=kd+(1-kd/km)**2/(phi/kf+(1-phi)/km-kd/(km*km)),density=rho+phi*(rf-r1);if(!(bulk>0&&density>0))throw Error('Nonphysical substituted rock');return {vp:Math.sqrt((bulk+4*mu/3)/density),vs:Math.sqrt(mu/density),rho:density,kdry:kd,bulk,mu};}
function lab4Options(c,kind){if(!c||c.importGrid||c.regional)return [];return kind==='body'?(c.customBodies||[]).map((b,i)=>({value:i+1,label:(i+1)+' / '+(b.label||'Body')+' / '+Math.round(b.z)+' m / Vp '+Math.round(b.vp)+' m/s'})):(c.layers||[]).map((a,i)=>({value:i+1,label:(i+1)+' / interface '+Math.round(a[0])+' m / Vp '+Math.round(a[1])+' m/s'}));}
function labMetrics(a,b){let aa=0,bb=0,ab=0,dd=0;for(let i=0;i<a.length;i++){aa+=a[i]*a[i];bb+=b[i]*b[i];ab+=a[i]*b[i];dd+=(a[i]-b[i])**2;}const d=Math.sqrt(aa)+Math.sqrt(bb);return {nrms:d?200*Math.sqrt(dd)/d:0,correlation:aa&&bb?ab/Math.sqrt(aa*bb):0,predictability:aa&&bb?ab*ab/(aa*bb):0};}
function labDifference(a,b){if(a.length!==b.length)throw Error('Different array sizes');return Float32Array.from(a,(x,i)=>x-b[i]);}
function labPercentile(a,p){const k=p*(a.length-1),i=Math.floor(k);return a[i]+(a[Math.min(a.length-1,i+1)]-a[i])*(k-i);}
function labSlope(a,b,ns,j,w,maxLag){let best=-Infinity,shift=0;for(let l=-maxLag;l<=maxLag;l++){let ab=0,aa=0,bb=0;for(let k=Math.max(0,j-w);k<=Math.min(ns-1,j+w);k++){if(k+l<0||k+l>=ns)continue;const u=a[k],v=b[k+l];ab+=u*v;aa+=u*u;bb+=v*v;}if(aa*bb<=1e-24)continue;const score=ab/Math.sqrt(aa*bb)-.002*Math.abs(l);if(score>best){best=score;shift=l;}}return shift;}

(()=>{'use strict';
const e=$,n=id=>Number(e(id).value),v=id=>e(id).value,canvas=e('labCanvas'),ctx=canvas.getContext('2d');
const libraryRuns=new Map();
let processed=null,history=[],pair=null,ensemble=null,advanced=null,rock=null,picks=[],pickMode=null,mapRows=[],wellRows=[],snapshots=[],undone=[],running=false,cancel=false,lastReport='';studioPerf.labRoots=()=>[processed,pair,ensemble,advanced,snapshots,undone,libraryRuns,...rgbCache.values()];
window.sciencePair=()=>pair;
function report(t){lastReport=t;e('labResults').hidden=false;e('labResultText').textContent=t;if(t.startsWith('Error:')){canvas.hidden=true;e('studioLabAxes').style.display='none';labView=null;pickMode=null;}}
function safe(fn,label){return async()=>{if(running||labJobActive){report('A laboratory calculation is running.');return;}if(label){labJobBegin(label);await labJobTick(0,'Preparing');}try{await fn();if(label)labJobEnd();}catch(err){if(label)labJobEnd(err);report('Error: '+err.message);}};}
function ready(){if(!D||busy||liveDirty)throw Error('Generate current model first');return D;}
function compatible(a,b){return ['nx','ny','ns','dx','dy','dt','dz','domain','x0','y0','az','il','xl','step'].every(k=>a.c[k]===b.c[k]);}
function data(c,arr,attribute){return {c,n:c.nx*c.ny,arr,attribute};}
function current(){let d=ready();if(!processed||processed.source!==d){processed={...d,source:d};history=[];}return processed;}
function trace(d,x,y){const i=(y*d.c.nx+x)*d.c.ns;return d.arr.subarray(i,i+d.c.ns);}

let labView=null,labGeometry=null;
function labPaint(panels){
 const cv=canvas,svg=e('studioLabAxes'),ns='http://www.w3.org/2000/svg';e('labResults').hidden=false;cv.hidden=false;document.querySelector('[data-result="labResults"]')?.click();
 const {w,h}=studioPlotCanvas(cv),tr=ctx.getTransform(),bg=studioPlotDark()?'#171c24':'#fff',ink=studioPlotDark()?'#dce3ec':'#263746';
 ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);svg.style.display='';svg.setAttribute('viewBox','0 0 '+w+' '+h);svg.replaceChildren();
 const node=(tag,attrs,txt)=>{const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);if(txt!==undefined)el.textContent=txt;svg.append(el);return el;};
 const text=(x,y,t,anchor='start',extra={})=>node('text',{x,y,fill:ink,'font-size':10,'text-anchor':anchor,...extra},t);
 const pw=w/panels.length;
 panels.forEach((p,index)=>{
 const L=index*pw+43,T=22,R=(index+1)*pw-12,B=h-58,W=Math.max(1,R-L),H=Math.max(1,B-T),rw=Math.max(1,Math.round(W*tr.a)),rh=Math.max(1,Math.round(H*tr.d)),im=ctx.createImageData(rw,rh);
 if(index===0)labGeometry={L,T,R,B};
 const lut=Array.from({length:1024},(_,i)=>p.color(i/1023));
 const xs=Array.from({length:rw},(_,i)=>i/Math.max(1,rw-1)*(p.slice.w-1)),ys=Array.from({length:rh},(_,j)=>j/Math.max(1,rh-1)*(p.slice.h-1));
 for(let j=0;j<rh;j++)for(let i=0;i<rw;i++){const x=xs[i],y=ys[j],v=p.nearest?p.slice.get(Math.round(x),Math.round(y)):studioRGBBilinear(p.slice,x,y),t=Math.max(0,Math.min(1023,Math.round(1023*(v-p.lo)/Math.max(1e-20,p.hi-p.lo)))),rgb=lut[Number.isFinite(t)?t:0],k=(j*rw+i)*4;im.data[k]=rgb[0];im.data[k+1]=rgb[1];im.data[k+2]=rgb[2];im.data[k+3]=255;}
 ctx.putImageData(im,Math.round(L*tr.a),Math.round(T*tr.d));
 node('rect',{x:L,y:T,width:W,height:H,fill:'none',stroke:'#8293a1','stroke-width':.7});
 const title=text(L,T-6,p.title,'start',{'font-size':11});if(title.getComputedTextLength()>W){let t=p.title;while(t.length>1&&title.getComputedTextLength()>W){t=t.slice(0,-1);title.textContent=t+'…';}node('title',{},p.title);}
 for(let k=0;k<=4;k++){const f=k/4,x=L+W*f,y=T+H*f;node('path',{d:'M '+(L-3)+' '+y+' H '+L+' M '+x+' '+B+' v 3',stroke:'#8293a1','stroke-width':.7});text(L-5,y,String(p.y(f)),'end',{'dominant-baseline':'middle','font-size':9});text(x,B+12,String(p.x(f)),'middle',{'font-size':9});}
 text((L+R)/2,B+24,p.xlabel,'middle',{'font-size':10});text(index*pw+8,(T+B)/2,p.ylabel,'middle',{transform:'rotate(-90 '+(index*pw+8)+' '+((T+B)/2)+')'});
 const bw=Math.min(180,W),defs=node('defs',{}),grad=document.createElementNS(ns,'linearGradient'),id='studioLabGradient'+index;grad.id=id;defs.append(grad);for(let k=0;k<=32;k++){const stop=document.createElementNS(ns,'stop');stop.setAttribute('offset',String(k/32));stop.setAttribute('stop-color','rgb('+p.color(k/32).map(Math.round).join(',')+')');grad.append(stop);}node('rect',{x:L,y:B+29,width:bw,height:7,fill:'url(#'+id+')'});text(L,B+48,p.lo.toPrecision(4)+' → '+p.hi.toPrecision(4)+' '+p.unit,'start',{'font-size':9});
 });
}
function labAxes(c,kind,slice){const map=kind==='horizontal',cross=kind==='crossline',round=x=>Number(x.toFixed(2));return {xlabel:cross?'Inline':'Crossline',ylabel:map?'Inline':c.domain==='Depth'?'Depth (m)':'Time (ms)',x:f=>(cross?c.il:c.xl)+Math.round(f*(slice.w-1))*c.step,y:f=>map?c.il+Math.round(f*(slice.h-1))*c.step:round(f*(slice.h-1)*verticalStep(c))};}
function labSeismicColor(t){if(studioPlotDark()){const a=2*t-1,bg=[23,28,36],target=a<0?[65,105,255]:[255,75,75];return bg.map((v,i)=>v+(target[i]-v)*Math.abs(a));}return saColor(t,'seismic');}
function imagePanels(items,labels){if(!labels[0].startsWith('Interpretation'))pickMode=null;const c=items[0].c,ny=Math.max(0,Math.min(c.ny-1,n('iy')));let max=1e-20;for(const d of items.slice(0,2))for(const a of d.arr)max=Math.max(max,Math.abs(a));const panels=items.map((d,i)=>{const slice=studioRGBSliceData(d,'inline',ny);return {slice,title:labels[i],lo:-max,hi:max,unit:'relative amplitude',color:labSeismicColor,...labAxes(c,'inline',slice)};});labView=()=>labPaint(panels);labView();}
function labLegacy(){labView=null;labGeometry=null;e('studioLabAxes').style.display='none';canvas.hidden=false;}
function compare(a,b,label='Output'){if(!compatible(a,b))throw Error('Datasets must have identical geometry and sampling');const diff=data(a.c,labDifference(b.arr,a.arr),'difference');imagePanels([a,b,diff],['Original',label,'Difference']);const m=labMetrics(a.arr,b.arr);report('NRMS '+m.nrms.toFixed(3)+'% / correlation '+m.correlation.toFixed(4)+' / squared zero-lag correlation '+m.predictability.toFixed(4));}
function saveArray(d,name){download(name+'.npy',numpyParts(d));}
async function zipArrays(name,items,meta){const files=[];let size=0;for(const [key,d] of items){const b=await new Blob(numpyParts(d)).arrayBuffer();size+=b.byteLength;if(size>=0xf0000000)throw Error('ZIP32 size limit');files.push([key+'.npy',b]);}files.push(['metadata.json',new TextEncoder().encode(JSON.stringify(meta,null,2)).buffer]);download(name+'.zip',zipStore(files),'application/zip');}

const extraProcessingSpecs={"lowpass":{"fields":["labHi"],"note":"Fourth-order zero-phase magnitude response."},"highpass":{"fields":["labLo"],"note":"Fourth-order zero-phase magnitude response."},"butterband":{"fields":["labLo","labHi"],"note":"Cascade of fourth-order low-pass and high-pass responses."},"cosband":{"fields":["labLo","labHi"],"note":"Cosine transitions outside the specified corners."},"gaussfreq":{"fields":["labHi"],"note":"Cutoff is the half-amplitude frequency."},"spectdiff":{"fields":[],"note":"Derivative with respect to time or depth; changes amplitude units."},"hilbert":{"fields":[],"note":"Quadrature component."},"envelopeproc":{"fields":[],"note":"Analytic trace magnitude; discards polarity."},"demean":{"fields":[],"note":"Subtract trace mean."},"detrend":{"fields":[],"note":"Remove least-squares linear trend."},"peaknorm":{"fields":[],"note":"Scale each trace to unit peak."},"l1norm":{"fields":[],"note":"Scale each trace by its mean absolute amplitude."},"polarityflip":{"fields":[],"note":"Multiply by minus one."},"hardclip":{"fields":["labStrength"],"note":"Limit amplitude to a multiple of trace RMS."},"softclip":{"fields":["labStrength"],"note":"Hyperbolic tangent saturation."},"powergain":{"fields":["labStrength"],"note":"Normalized sample-coordinate power gain."},"expgain":{"fields":["labStrength"],"note":"Gain rises from one to the specified end ratio."},"taper":{"fields":["labStrength"],"note":"Taper the specified percentage at each edge."},"topmute":{"fields":["labLag"],"note":"Zero leading samples."},"bottommute":{"fields":["labLag"],"note":"Zero trailing samples."},"shift":{"fields":["labShift"],"note":"Integer shift with zero fill; positive values delay."},"boxsmooth":{"fields":["labWindow"],"note":"Centered boxcar smoothing."},"gausssmooth":{"fields":["labWindow"],"note":"Centered Gaussian weighted average."},"triangular":{"fields":["labWindow"],"note":"Centered triangular weighted average."},"hampel":{"fields":["labWindow","labStrength"],"note":"Replace outliers using median and scaled MAD."},"wienerlocal":{"fields":["labWindow","labStrength"],"note":"Local shrinkage using trace variance noise fraction."},"trimmean":{"fields":["labWindow","labStrength"],"note":"Discard a fraction of samples at each sorted tail."},"unsharp":{"fields":["labWindow","labStrength"],"note":"Add scaled residual from moving average."},"localdc":{"fields":["labWindow"],"note":"Subtract centered moving average."},"inlineavg":{"fields":["labRadius"],"note":"Average neighboring inline traces."},"crossavg":{"fields":["labRadius"],"note":"Average neighboring crosslines; identity for 2D."},"spatialmedian":{"fields":["labRadius"],"note":"Median over inline/crossline neighborhood."},"spatialgauss":{"fields":["labRadius"],"note":"Gaussian weighted average across neighboring traces."},"diffusion":{"fields":["labStrength"],"note":"One vertical nonlinear diffusion step."},"spiking":{"fields":["labWindow"],"note":"Regularized prediction-error filter with unit prediction lag."},"firstdiff":{"fields":[],"note":"Backward difference; first sample zero."},"seconddiff":{"fields":[],"note":"Centered difference; edges zero."},"integrate":{"fields":[],"note":"Trapezoidal integration using sample spacing; changes amplitude units."}};
function extraProcessingDefaults(op){return {labStrength:({"hardclip":3,"softclip":3,"powergain":1,"expgain":4,"taper":5,"hampel":3,"wienerlocal":0.1,"trimmean":0.15,"unsharp":0.5,"diffusion":0.5})[op]??3,labRadius:1,labShift:1};}
function extraProcessingValidate(op,p,dt,ns){const spec=extraProcessingSpecs[op];if(!spec)return;for(const id of spec.fields)if(!Number.isFinite(p[id]))throw Error('Invalid operator parameter');if(spec.fields.includes('labLo')&&!(p.labLo>0&&p.labLo<.5/dt))throw Error('Invalid low cutoff');if(spec.fields.includes('labHi')&&!(p.labHi>0&&p.labHi<=.5/dt))throw Error('Invalid high cutoff');if(spec.fields.includes('labLo')&&spec.fields.includes('labHi')&&p.labHi<=p.labLo)throw Error('High cutoff must exceed low cutoff');if(spec.fields.includes('labWindow')&&!(Number.isInteger(p.labWindow)&&p.labWindow>=3&&p.labWindow<=201))throw Error('Window must be 3–201 samples');if(spec.fields.includes('labRadius')&&!(Number.isInteger(p.labRadius)&&p.labRadius>=1&&p.labRadius<=5))throw Error('Radius must be 1–5 traces');if(spec.fields.includes('labShift')&&!(Number.isInteger(p.labShift)&&Math.abs(p.labShift)<ns))throw Error('Shift exceeds trace length');if(spec.fields.includes('labLag')&&!(Number.isInteger(p.labLag)&&p.labLag>=0&&p.labLag<=ns))throw Error('Invalid mute length');if(spec.fields.includes('labStrength')){const v=p.labStrength,max=op==='trimmean'?.49:op==='wienerlocal'?1:op==='taper'?50:op==='powergain'?4:op==='unsharp'?5:100;if(!(v>=0&&v<=max)||(['hardclip','softclip','hampel','diffusion','expgain'].includes(op)&&v<=0))throw Error('Strength outside valid range');}}
function extraProcessingTrace(a,op,p,dt,d,x,y,trace){const ns=a.length,w=Math.max(1,Math.floor(p.labWindow/2)),s=p.labStrength,r=p.labRadius,out=new Float32Array(ns);
if(['lowpass','highpass','butterband','cosband','gaussfreq','spectdiff'].includes(op)){const N=labFFTSize(ns*2),re=new Float64Array(N),im=new Float64Array(N);re.set(a);labFFT(re,im);for(let k=0;k<N;k++){const f=Math.min(k,N-k)/(N*dt),low=1/Math.sqrt(1+(f/Math.max(p.labHi,1e-30))**8),high=f===0?0:1/Math.sqrt(1+(p.labLo/f)**8);let g=1;if(op==='lowpass')g=low;if(op==='highpass')g=high;if(op==='butterband')g=low*high;if(op==='gaussfreq')g=Math.exp(-Math.LN2*(f/p.labHi)**2);if(op==='cosband'){const l=p.labLo*.5,h=p.labHi*1.25;g=f<l||f>h?0:f<p.labLo?.5-.5*Math.cos(Math.PI*(f-l)/(p.labLo-l)):f>p.labHi?.5+.5*Math.cos(Math.PI*(f-p.labHi)/(h-p.labHi)):1;}if(op==='spectdiff'){const omega=k===N/2?0:2*Math.PI*(k<N/2?f:-f),v=re[k];re[k]=-omega*im[k];im[k]=omega*v;}else{re[k]*=g;im[k]*=g;}}labFFT(re,im,true);return Float32Array.from(re.subarray(0,ns));}
if(op==='hilbert'||op==='envelopeproc'){const z=saAnalytic(a);return Float32Array.from(op==='hilbert'?z.q:z.e);}
let sum=0,ss=0,abs=0,peak=0,cov=0;const center=(ns-1)/2;for(let j=0;j<ns;j++){const v=a[j];sum+=v;ss+=v*v;abs+=Math.abs(v);peak=Math.max(peak,Math.abs(v));cov+=(j-center)*v;}const mean=sum/ns,rms=Math.sqrt(ss/ns),variance=Math.max(0,ss/ns-mean*mean),trend=ns>1?cov/(ns*(ns*ns-1)/12):0;
const spatial=['inlineavg','crossavg','spatialmedian','spatialgauss'].includes(op),neighbors=[];if(spatial){for(let dy=op==='inlineavg'?0:-r;dy<=(op==='inlineavg'?0:r);dy++)for(let dx=op==='crossavg'?0:-r;dx<=(op==='crossavg'?0:r);dx++){if(x+dx>=0&&x+dx<d.c.nx&&y+dy>=0&&y+dy<d.c.ny)neighbors.push([trace(d,x+dx,y+dy),op==='spatialgauss'?Math.exp(-(dx*dx+dy*dy)/(2*Math.max(1,r/2)**2)):1]);}}
const local=['boxsmooth','gausssmooth','triangular','hampel','wienerlocal','trimmean','unsharp','localdc'].includes(op);
for(let j=0;j<ns;j++){const v=a[j],t=ns>1?j/(ns-1):1;let z=v;if(local){let l=Math.max(0,j-w),h=Math.min(ns-1,j+w),m=0,q=0,ws=0;for(let k=l;k<=h;k++){const wt=op==='gausssmooth'?Math.exp(-.5*((k-j)/Math.max(1,w/2))**2):op==='triangular'?w+1-Math.abs(k-j):1;m+=wt*a[k];q+=wt*a[k]*a[k];ws+=wt;}m/=ws;q=Math.max(0,q/ws-m*m);z=m;if(op==='localdc')z=v-m;if(op==='unsharp')z=v+s*(v-m);if(op==='wienerlocal')z=m+Math.max(0,1-s*variance/Math.max(q,1e-30))*(v-m);if(op==='hampel'||op==='trimmean'){const vals=Array.from(a.subarray(l,h+1)).sort((a,b)=>a-b);if(op==='trimmean'){const n=Math.floor(vals.length*s),kept=vals.slice(n,vals.length-n);z=kept.reduce((a,b)=>a+b,0)/kept.length;}else{const med=labPercentile(vals,.5),mad=labPercentile(vals.map(q=>Math.abs(q-med)).sort((a,b)=>a-b),.5);z=Math.abs(v-med)>s*1.4826*Math.max(mad,1e-12*rms)?med:v;}}}
else if(spatial){if(op==='spatialmedian')z=labPercentile(neighbors.map(([b])=>b[j]).sort((a,b)=>a-b),.5);else{let s0=0,w0=0;for(const [b,w] of neighbors){s0+=w*b[j];w0+=w;}z=s0/w0;}}
else switch(op){case'demean':z=v-mean;break;case'detrend':z=v-mean-trend*(j-center);break;case'peaknorm':z=peak?v/peak:0;break;case'l1norm':z=abs?v*ns/abs:0;break;case'polarityflip':z=-v;break;case'hardclip':z=Math.max(-s*rms,Math.min(s*rms,v));break;case'softclip':z=rms?s*rms*Math.tanh(v/(s*rms)):0;break;case'powergain':z=v*t**s;break;case'expgain':z=v*s**t;break;case'taper':{const edge=s/100*(ns-1);z=v*(edge? .5-.5*Math.cos(Math.PI*Math.min(1,Math.min(j,ns-1-j)/edge)):1);break;}case'topmute':z=j<p.labLag?0:v;break;case'bottommute':z=j>=ns-p.labLag?0:v;break;case'shift':z=a[j-p.labShift]??0;break;case'diffusion':{const l=j?a[j-1]-v:0,h=j<ns-1?a[j+1]-v:0,k=Math.max(s*rms,1e-30);z=v+.2*(l*Math.exp(-((l/k)**2))+h*Math.exp(-((h/k)**2)));break;}case'firstdiff':z=j?v-a[j-1]:0;break;case'seconddiff':z=j&&j<ns-1?a[j+1]-2*v+a[j-1]:0;break;case'integrate':z=j?out[j-1]+.5*dt*(v+a[j-1]):0;break;default:throw Error('Unsupported operator '+op);}
if(!Number.isFinite(z)||Math.abs(z)>3.4e38)throw Error('Numerical overflow in '+op);out[j]=z;}return out;}

async function process(d,op,params=null,base=0,span=1){if(advancedFx.has(op)){
 const c=d.c,n=c.nx*c.ny;
 studioCheckAllocation(d.arr.byteLength+c.ns*192+262144,'Advanced trace processing',[d]);
 const run=advancedFx.plan(op,params||fxEditor.read(),c);
 const result=new Float32Array(d.arr.length);
 const stop=e('fxCancel');
 let stopped=false;
 stop.hidden=false;
 stop.onclick=()=>{stopped=true};
 try{
 for(let i=0;i<n;i++){
  if(i%4===0){
   await labJobTick(base+span*i/n,procName(op)+' / '+(i+1)+' / '+n);
   if(stopped)throw Error('Processing cancelled. Previous result retained.');
   if(D!==d.source||liveDirty)throw Error('Model changed during processing.');
  }
  const x=i%c.nx,y=Math.floor(i/c.nx);
  result.set(run(trace(d,x,y),x,y),i*c.ns);
 }
 return result;
 }finally{stop.hidden=true;stop.onclick=null}
}
studioCheckAllocation(d.arr.byteLength+d.c.ns*128,'Processing',[d]);const val=id=>params?params[id]:n(id),tick=(f,msg)=>labJobTick(base+span*f,msg);const c=d.c,ns=c.ns,dt=c.domain==='Depth'?c.dz:c.dt/1000,lo=val('labLo'),hi=val('labHi'),win=Math.max(1,Math.floor(val('labWindow')/2)),lag=Math.floor(val('labLag')),phase=val('labPhase'),slope=val('labSlope'),out=new Float32Array(d.arr.length);if(['bandpass','notch'].includes(op)&&!(lo>=0&&hi>lo&&hi<=.5/dt))throw Error('Frequency band must lie within Nyquist '+(.5/dt).toFixed(3));
 const p=Object.fromEntries(['labLo','labHi','labWindow','labLag','labPhase','labSlope','labStrength','labRadius','labShift'].map(id=>[id,val(id)]));extraProcessingValidate(op,p,dt,ns);if(op==='spiking')return process(d,'deconv',{...p,labLag:1},base,span);if(extraProcessingSpecs[op]){for(let y=0;y<c.ny;y++)for(let x=0;x<c.nx;x++){const ti=y*c.nx+x;if(ti%4===0)await tick(ti/(c.nx*c.ny),'Processing trace '+(ti+1)+' / '+(c.nx*c.ny));const result=extraProcessingTrace(trace(d,x,y),op,p,dt,d,x,y,trace);if(!result.every(Number.isFinite))throw Error('Nonfinite output in '+op);out.set(result,ti*ns);}return out;}
 if(op==='fk'){const X=labFFTSize(c.nx*2),Z=labFFTSize(ns*2);studioCheckAllocation(16*X*(Z+1),'F-K padded transforms',[d,out]);if(X*Z>4000000)throw Error('F-K workspace too large; use smaller survey');for(let y=0;y<c.ny;y++){await tick(y/c.ny,'F-K inline '+(y+1)+' / '+c.ny);let re=new Float64Array(X*Z),im=new Float64Array(X*Z);for(let x=0;x<c.nx;x++)re.set(trace(d,x,y),x*Z);for(let x=0;x<X;x++)labFFT(re.subarray(x*Z,(x+1)*Z),im.subarray(x*Z,(x+1)*Z));for(let j=0;j<Z;j++){if(j%32===0)await tick((y+j/Z*.8)/c.ny,'F-K spectral transform');let r=new Float64Array(X),q=new Float64Array(X);for(let x=0;x<X;x++){r[x]=re[x*Z+j];q[x]=im[x*Z+j];}labFFT(r,q);const f=Math.min(j,Z-j)/Z;for(let x=0;x<X;x++){const k=Math.min(x,X-x)/X;if(k>slope*f+1/X)r[x]=q[x]=0;}labFFT(r,q,true);for(let x=0;x<X;x++){re[x*Z+j]=r[x];im[x*Z+j]=q[x];}}for(let x=0;x<c.nx;x++){labFFT(re.subarray(x*Z,(x+1)*Z),im.subarray(x*Z,(x+1)*Z),true);out.set(re.subarray(x*Z,x*Z+ns),(y*c.nx+x)*ns);}}return out;}
 for(let y=0;y<c.ny;y++)for(let x=0;x<c.nx;x++){const ti=y*c.nx+x;if(ti%4===0)await tick(ti/(c.nx*c.ny),'Processing trace '+(ti+1)+' / '+(c.nx*c.ny));const a=trace(d,x,y),off=ti*ns;if(['bandpass','notch','phase','whiten'].includes(op)){out.set(labSpectral(a,dt,op,lo,hi,phase),off);continue;}if(op==='rms'){let ss=0;for(const z of a)ss+=z*z;const rms=Math.sqrt(ss/ns);for(let j=0;j<ns;j++)out[off+j]=rms?a[j]/rms:0;continue;}if(op==='interp'){if(a.some(z=>z!==0)){out.set(a,off);continue;}let l=x-1,r=x+1;while(l>=0&&!trace(d,l,y).some(z=>z!==0))l--;while(r<c.nx&&!trace(d,r,y).some(z=>z!==0))r++;if(l>=0&&r<c.nx){const f=(x-l)/(r-l),b=trace(d,l,y),q=trace(d,r,y);for(let j=0;j<ns;j++)out[off+j]=b[j]*(1-f)+q[j]*f;}else if(l>=0||r<c.nx)out.set(trace(d,l>=0?l:r,y),off);continue;}
 if(op==='deconv'){if(lag<1||lag>=ns)throw Error('Invalid prediction lag');const m=Math.min(20,win,ns-lag),ac=new Float64Array(lag+m);for(let k=0;k<ac.length;k++)for(let j=k;j<ns;j++)ac[k]+=a[j]*a[j-k];const M=Array.from({length:m},(_,i)=>Array.from({length:m+1},(_,j)=>j===m?ac[lag+i]:ac[Math.abs(i-j)]+(i===j?.01*ac[0]+1e-12:0)));for(let k=0;k<m;k++){const p=M[k][k];if(Math.abs(p)<1e-20)continue;for(let j=k;j<=m;j++)M[k][j]/=p;for(let i=0;i<m;i++)if(i!==k){const f=M[i][k];for(let j=k;j<=m;j++)M[i][j]-=f*M[k][j];}}for(let j=0;j<ns;j++){let z=a[j];for(let k=0;k<m&&j-lag-k>=0;k++)z-=M[k][m]*a[j-lag-k];out[off+j]=z;}continue;}
 for(let j=0;j<ns;j++){let z=a[j];if(op==='agc'||op==='median'){let a0=Math.max(0,j-win),a1=Math.min(ns-1,j+win);if(op==='median'){const b=Array.from(a.subarray(a0,a1+1)).sort((a,b)=>a-b);z=labPercentile(b,.5);}else{let ss=0;for(let k=a0;k<=a1;k++)ss+=a[k]**2;z/=Math.max(1e-12,Math.sqrt(ss/(a1-a0+1)));}}else if(op==='dip'){let sum=z,count=1;for(const xx of [x-1,x+1])if(xx>=0&&xx<c.nx){const b=trace(d,xx,y),l=labSlope(a,b,ns,j,win,4);if(j+l>=0&&j+l<ns){sum+=b[j+l];count++;}}z=sum/count;}out[off+j]=z;}}
 return out;
}
e('labProcess').onclick=safe(async()=>{const d=current(),op=v('labOp'),arr=await process(d,op);if(ready()!==d.source)throw Error('Model changed during processing');processed={...d,arr,attribute:'processed_'+op};history.push(op);e('labHistory').textContent=history.map(procName).join(' → ');await labJobTick(.99,'Rendering comparison');compare(d.source,processed,'Processed');},'Seismic processing');

const procPresets=[["Broadband cleanup",["interp","median","bandpass"]],["Powerline noise suppression",["notch","bandpass"]],["Random noise attenuation",["median","dip","bandpass"]],["Coherent noise attenuation",["fk","bandpass"]],["Missing trace restoration",["interp","dip"]],["Structural continuity enhancement",["interp","fk","dip"]],["Fault-sensitive cleanup",["median","bandpass"]],["Predictive multiple attenuation (proxy)",["deconv","bandpass"]],["Resolution enhancement",["deconv","whiten","bandpass"]],["Spectral balancing",["whiten","bandpass","rms"]],["Display amplitude conditioning",["bandpass","agc"]],["Trace amplitude balancing",["bandpass","rms"]],["Phase rotation and cleanup",["bandpass","phase"]],["Phase and spectral conditioning",["phase","whiten","bandpass"]],["Robust interpretation preparation",["interp","median","bandpass","rms"]],["Continuity-focused interpretation",["interp","fk","dip","agc"]],["High-resolution interpretation",["deconv","whiten","bandpass","agc"]],["Comprehensive post-stack conditioning",["interp","median","notch","deconv","fk","bandpass","dip","rms"]],["Amplitude-conscious conditioning",["interp","bandpass"]],["Noise suppression and phase adjustment",["median","fk","bandpass","phase"]],["Spectral cleanup and display gain",["notch","whiten","bandpass","agc"]],["Trace restoration and balancing",["interp","median","rms"]],["Dip-guided display enhancement",["dip","bandpass","agc"]],["Deconvolution and phase adjustment",["deconv","bandpass","phase"]]],procFields=['labLo','labHi','labWindow','labLag','labPhase','labSlope','labStrength','labRadius','labShift'];let procStages=[],procDomain=null,procSampling=null;
const procName=op=>Array.from(e('labOp').options).find(o=>o.value===op)?.textContent||op;
const procParams=()=>advancedFx.has(v('labOp'))?fxEditor.read():Object.fromEntries(procFields.map(id=>[id,n(id)]));
function procContext(){const c=D?.c,domain=c?.domain||v('domain'),dt=c?(domain==='Depth'?c.dz:c.dt/1000):n(domain==='Depth'?'dz':'dt')/(domain==='Depth'?1:1000);if(!Number.isFinite(dt)||dt<=0)throw Error('Invalid sampling');return {domain,dt};}
function procDefault(op,ctx){const ny=.5/ctx.dt,depth=ctx.domain==='Depth';let lo=Math.min(depth?.008:5,ny*.1),hi=Math.min(depth?.04:60,ny*.8);if(op==='notch'){lo=depth?ny*.4:Math.min(48,ny*.4);hi=depth?ny*.5:Math.min(52,ny*.8);}return {labLo:lo,labHi:hi,labWindow:op==='agc'?41:op==='median'?5:21,labLag:4,labPhase:90,labSlope:3,...extraProcessingDefaults(op)};}
function procRefresh(index=0){
 const sel=e('procStages'),count=procStages.length,enabled=procStages.filter(s=>!s.bypass).length;
 sel.replaceChildren(...procStages.map((s,i)=>new Option((i+1)+'. '+procName(s.op)+(s.bypass?' / bypassed':''),String(i))));
 sel.selectedIndex=count?Math.max(0,Math.min(index,count-1)):-1;
 e('procSourceNote').hidden=e('procOriginal').checked;
 e('procSummary').textContent=count?enabled+' of '+count+' stages enabled':'Load a preset or add the current operator.';
 e('procExecute').disabled=!enabled;
 sel.dispatchEvent(new Event('sequenceupdated'));
}
// The comparison dialog reads existing Project lab buffers and never clones an entire survey.
window.studioLabSources={
 addEffect(op,params,second){
  const d=ready();
  if(labJobActive||running)throw Error('Wait for processing to finish.');
  advancedFx.check(op,params,d.c);
  if(second)advancedFx.check(second.op,second.params,d.c);
  procCheckContext();
  if(procStages.length+(second?2:1)>50)throw Error('Maximum 50 stages');
  procStages.push({op,params:{...params}});
  if(second)procStages.push(second);
  procRefresh(procStages.length-1);window.studioProjects.changed();
 },
 recipe(){return {startFromOriginal:e('procOriginal').checked,domain:procDomain,dt:procSampling,steps:structuredClone(procStages)}},
 restoreRecipe(recipe){
  e('procOriginal').checked=recipe?.startFromOriginal!==false;
  const ops=new Set(Array.from(e('labOp').options,o=>o.value));
  procStages=[];
  if(Array.isArray(recipe?.steps)&&recipe.steps.length<=50&&recipe.steps.every(s=>s&&ops.has(s.op)&&s.params&&typeof s.params==='object')){
   procStages=structuredClone(recipe.steps);procDomain=recipe.domain;procSampling=recipe.dt;
  }
  procRefresh(0);
 },
 cached(key){return libraryRuns.get(key)?.data;},
 release(key){libraryRuns.delete(key);},
 retain(name,data,key){
  libraryRuns.delete(key);
  libraryRuns.set(key,{id:'saved-library-'+key,label:name,data});
 },
 runs(){
  const current=D&&!busy&&!liveDirty;
  const runs=snapshots.map((s,i)=>({id:'saved-'+i,label:(i+1)+' / '+s.name,data:s.data}));
  runs.push(...libraryRuns.values());
  if(current)runs.push({id:'original',label:'Generated seismic',data:D});
  if(current&&processed?.source===D&&history.length)runs.push({id:'processed',label:'Processed seismic',data:processed});
  return runs;
 },
 get stages(){return procStages.map(s=>({name:procName(s.op),bypass:!!s.bypass}));},
 toggle(i){
  if(!labJobActive&&!running&&procStages[i])procStages[i].bypass=!procStages[i].bypass;window.studioProjects?.changed();
  procRefresh(procSelected());
 },
 capture(name){
  if(labJobActive||running)throw Error('Finish the current laboratory job first.');
  const data=ready();
  snapshots.push({name,date:new Date().toISOString(),data});
  undone=[];
  refresh();
  return 'saved-'+(snapshots.length-1);
 }
};
function procSelected(){return e('procStages').selectedIndex;}
function procCheckContext(){const ctx=procContext();if(procStages.length&&(procDomain!==ctx.domain||procSampling!==ctx.dt))throw Error('Sampling changed. Clear or reload the workflow for the current model.');procDomain=ctx.domain;procSampling=ctx.dt;return ctx;}
function procEdit(fn){return safe(()=>{fn();window.studioProjects?.changed();});}
e('procLoad').onclick=procEdit(()=>{const ctx=procContext();procDomain=ctx.domain;procSampling=ctx.dt;procStages=procPresets[n('procPreset')][1].map(op=>({op,params:procDefault(op,ctx)}));procRefresh();});
e('procAdd').onclick=procEdit(()=>{procCheckContext();if(procStages.length>=50)throw Error('Maximum 50 stages');procStages.push({op:v('labOp'),params:procParams()});procRefresh(procStages.length-1);});
e('procStages').onchange=()=>{const s=procStages[procSelected()];if(!s||labJobActive)return;e('labOp').value=s.op;e('labOp').dispatchEvent(new Event('change'));if(advancedFx.has(s.op))fxEditor.write(s.params);else for(const id of procFields)e(id).value=s.params[id];};
e('procReplace').onclick=procEdit(()=>{const i=procSelected();if(i<0)return;procCheckContext();procStages[i]={...procStages[i],op:v('labOp'),params:procParams()};procRefresh(i);});
e('procRemove').onclick=procEdit(()=>{const i=procSelected();if(i<0)return;procStages.splice(i,1);procRefresh(i);});
function procMove(delta){const i=procSelected(),j=i+delta;if(i<0||j<0||j>=procStages.length)return;[procStages[i],procStages[j]]=[procStages[j],procStages[i]];procRefresh(j);}
e('procUp').onclick=procEdit(()=>procMove(-1));e('procDown').onclick=procEdit(()=>procMove(1));
e('procClear').onclick=procEdit(()=>{procStages=[];procRefresh();});
e('procOriginal').onchange=procEdit(()=>{e('procSourceNote').hidden=e('procOriginal').checked;});
e('procExport').onclick=procEdit(()=>{if(!procStages.length)throw Error('Workflow is empty');download('processing-workflow.json',[JSON.stringify({version:procStages.some(s=>s.bypass)?2:1,applicationVersion:'@@SEIS_VERSION@@',
 domain:procDomain,sampling:procSampling,samplingUnit:procDomain==='Depth'?'m':'s',
 startFromOriginal:e('procOriginal').checked,stages:procStages},null,2)],'application/json');});
e('procExecute').onclick=safe(async()=>{const original=ready(),ctx=procCheckContext(),stages=procStages.filter(s=>!s.bypass).map(s=>({op:s.op,params:{...s.params}}));if(!stages.length)throw Error('Enable a stage before running.');for(const s of stages){const p=s.params;if(advancedFx.has(s.op))advancedFx.check(s.op,p,original.c);if(!Object.values(p).every(Number.isFinite))throw Error('Invalid stage parameters');if(['bandpass','notch'].includes(s.op)&&!(p.labLo>=0&&p.labHi>p.labLo&&p.labHi<=.5/ctx.dt))throw Error('Invalid frequency band in '+procName(s.op));if(['agc','median','dip','deconv'].includes(s.op)&&!(p.labWindow>=3&&p.labWindow<=201))throw Error('Invalid window in '+procName(s.op));if(s.op==='deconv'&&!(Number.isInteger(p.labLag)&&p.labLag>=1&&p.labLag<original.c.ns))throw Error('Invalid prediction lag');if(s.op==='fk'&&!(p.labSlope>0&&p.labSlope<=100))throw Error('Invalid F-K slope');}
const fresh=e('procOriginal').checked;let d=fresh?{...original,source:original}:current(),nextHistory=fresh?[]:history.slice();for(let i=0;i<stages.length;i++){const s=stages[i];await labJobTick(i/stages.length*.95,'Stage '+(i+1)+' / '+stages.length+' / '+procName(s.op));const arr=await process(d,s.op,s.params,i/stages.length*.95,.95/stages.length);d={...d,arr,attribute:'processed_'+s.op};nextHistory.push(s.op);}if(ready()!==original)throw Error('Model changed during processing');processed=d;history=nextHistory;e('labHistory').textContent=history.map(procName).join(' → ');await labJobTick(.99,'Rendering workflow comparison');compare(original,processed,'Workflow output');},'Processing workflow');
procRefresh();
e('labReset').onclick=safe(()=>{processed=null;history=[];e('labHistory').textContent='Original restored';compare(ready(),ready());});
e('labCompare').onclick=safe(()=>{let d=current();compare(d.source,d,'Processed');});e('labProcExport').onclick=safe(()=>saveArray(current(),'processed'));e('labProcSegy').onclick=safe(()=>exportTraceChunks(current(),false,'seismic','processed.sgy'));
e('rpGardner').onclick=safe(()=>{e('rpRho').value=(.31*(n('rpVp')*1000)**.25).toFixed(4);report('Gardner empirical density estimate; sedimentary calibration required.');});
e('rpCastagna').onclick=safe(()=>{const vs=(n('rpVp')-1.36)/1.16;if(vs<=0)throw Error('Vp outside useful mudrock relationship');e('rpVs').value=vs.toFixed(4);report('Castagna mudrock-line Vs estimate; not universal.');});
function rockCalc(){const a=labGassmann({vp:n('rpVp'),vs:n('rpVs'),rho:n('rpRho'),phi:n('rpPhi'),km:n('rpKm'),k1:n('rpK1'),r1:n('rpR1'),k2:n('rpK2'),r2:n('rpR2'),sat:n('rpSat')});a.vp*=1+n('rpPressure')*n('rpSensitivity')/100;if(a.vp<=0)throw Error('Pressure proxy produces nonpositive Vp');return a;}
e('rpCalc').onclick=safe(()=>{rock=rockCalc();e('rpResult').textContent='Vp '+rock.vp.toFixed(4)+' km/s / Vs '+rock.vs.toFixed(4)+' km/s / density '+rock.rho.toFixed(4)+' g/cm³ / dry K '+rock.kdry.toFixed(3)+' GPa';report(e('rpResult').textContent+' / pressure modifier is empirical and applied after substitution.');});
e('rpApply').onclick=safe(()=>{const i=Number(e('rdBody').value);if(!researchBodies[i])throw Error('Create and select a geological body first');rock=rockCalc();researchBodies[i]={...researchBodies[i],vp:rock.vp*1000,rho:rock.rho};e('rdVp').value=rock.vp*1000;e('rdRho').value=rock.rho;requestLive();report('Updated selected body; regenerate model.');});
async function synthLab(c,base=0,span=.94,stage='Modeling'){validate(c);effectsConfig(c);waveValidate(c);studioCheckAllocation(c.nx*c.ny*c.ns*4+c.nx*c.ny*112,'Laboratory synthesis');const a=new Float32Array(c.nx*c.ny*c.ns);for(let i=0;i<c.nx*c.ny;i+=32){if(cancel)throw Error('Calculation cancelled');const end=Math.min(c.nx*c.ny,i+32);a.set(traceBlock(c,i,end),i*c.ns);await labJobTick(base+span*end/(c.nx*c.ny),stage+' / '+end+' / '+(c.nx*c.ny)+' traces');}await labJobTick(base+span,'Applying lateral corrections');if(!await lateralProcess(c,a,()=>cancel))throw Error('Calculation cancelled');return data(c,a);}
let lab4LastData=null,lab4LastKind='',lab4LastDirty=null;
function sync4Targets(force=false){
 const c=D?.c,dirty=!D||busy||liveDirty,kind=e('lab4Target'),target=e('lab4Index'),body=kind.querySelector('option[value="body"]'),hasBody=lab4Options(c,'body').length>0;
 body.disabled=!hasBody;if(kind.value==='body'&&!hasBody)kind.value='layer';
 if(!force&&D===lab4LastData&&kind.value===lab4LastKind&&dirty===lab4LastDirty)return;
 const old=lab4LastKind===kind.value?target.value:'',opts=lab4Options(c,kind.value);
 target.replaceChildren(...opts.map(a=>new Option(a.label,String(a.value))));
 if(opts.some(a=>String(a.value)===old))target.value=old;
 if(!opts.length)target.append(new Option(c?.importGrid?'Imported grid: no editable target':'Generate baseline first',''));
 target.disabled=dirty||!opts.length;
 e('lab4Size').disabled=kind.value!=='body'||dirty;
 e('lab4Run').disabled=dirty||!opts.length||running;
 e('lab4Export').disabled=!pair;
 e('lab4Hint').textContent=dirty?'Generate the current model before creating the monitor.':c?.importGrid?'4D layer/body changes require a procedural earth model.':!hasBody?'No independent bodies in baseline. Select a background layer, or add a geological body in Earth model and regenerate.':'Choose a layer or independent body from the generated baseline.';
 lab4LastData=D;lab4LastKind=kind.value;lab4LastDirty=dirty;
}
e('lab4Target').addEventListener('change',()=>sync4Targets(true));
document.querySelector('[data-step="8"]').addEventListener('click',()=>sync4Targets(true));
const lab4PreviousDraw=draw;draw=function(){const result=lab4PreviousDraw.apply(this,arguments);sync4Targets();return result;};
document.addEventListener('input',()=>queueMicrotask(()=>sync4Targets()));
document.addEventListener('change',()=>queueMicrotask(()=>sync4Targets()));
document.addEventListener('seismodel-generated',()=>sync4Targets(true));
sync4Targets(true);
e('lab4Run').onclick=safe(async()=>{const d=ready(),c=structuredClone(d.c);if(c.importGrid||c.regional)throw Error('4D target editing requires a procedural model');const i=n('lab4Index')-1,p=1+n('lab4Vp')/100,r=1+n('lab4Rho')/100;if(!Number.isInteger(i)||i<0||!lab4Options(c,v('lab4Target')).some(a=>a.value===i+1))throw Error('Select an available monitor target after generating the baseline.');if(!(p>0&&r>0&&Number.isFinite(p)&&Number.isFinite(r)))throw Error('Vp and density changes must leave positive material properties.');if(v('lab4Target')==='body'){if(!c.customBodies?.[i])throw Error('Add an independent body in Earth model and regenerate, or select a background layer.');c.customBodies[i].vp*=p;c.customBodies[i].rho*=r;const scale=1+n('lab4Size')/100;if(!(scale>0&&Number.isFinite(scale)))throw Error('Body thickness must remain positive.');c.customBodies[i].rz*=scale;}else{if(!c.layers[i])throw Error('Layer index unavailable');c.layers[i][1]*=p;c.layers[i][2]*=r;}c.noise=Math.min(100,c.noise+n('lab4Noise'));running=true;cancel=false;try{const m=await synthLab(c,0,.94,'Monitor generation');await labJobTick(.99,'Rendering 4D comparison');pair={baseline:d,monitor:m,diff:data(c,labDifference(m.arr,d.arr),'4d_difference')};compare(d,m,'Monitor');}finally{running=false;sync4Targets(true);}},'4D seismic modeling');
e('lab4Export').onclick=safe(async()=>{if(!pair)throw Error('Generate 4D pair first');await zipArrays('time_lapse',[['baseline',pair.baseline],['monitor',pair.monitor],['difference',pair.diff]],{baseline:pair.baseline.c,monitor:pair.monitor.c,metrics:labMetrics(pair.baseline.arr,pair.monitor.arr)});});
e('labEnsStop').onclick=()=>{cancel=true;};e('labEnsRun').onclick=safe(async()=>{const d=ready(),N=Math.floor(n('labEnsN'));if(d.c.importGrid||d.c.regional)throw Error('Ensemble requires procedural model');if(N<3||N>50||N*d.arr.length>30000000)throw Error('Ensemble workspace exceeds 30 million samples; reduce dimensions or realizations');studioCheckAllocation((N+5)*d.arr.byteLength,'Uncertainty ensemble',[d]);const R=rng(d.c.seed^0x72f1),u=k=>1+(2*R()-1)*n(k)/100,arrays=[];running=true;cancel=false;try{for(let i=0;i<N;i++){const c=structuredClone(d.c);c.seed=(c.seed+i+1)>>>0;for(let j=0;j<c.layers.length;j++){const a=c.layers[j];a[0]*=u('labEnsZ');if(j)a[0]=Math.max(a[0],c.layers[j-1][0]+1);a[1]*=u('labEnsVp');a[2]*=u('labEnsRho');}c.overridePreset=true;c.fault*=u('labEnsFault');for(const f of c.customFaults||[])f.throw*=u('labEnsFault');const ff=u('labEnsFreq');for(const k of ['freq','f1','f2','f3','f4','sweepLow','sweepHigh','bandLow','bandHigh'])c[k]*=ff;c.noise=Math.max(0,Math.min(100,c.noise*u('labEnsNoise')));arrays.push((await synthLab(c,.8*i/N,.8/N,'Realization '+(i+1)+' / '+N)).arr);report('Ensemble '+(i+1)+' / '+N);}const result=['p10','p50','p90','std'].map(k=>data(d.c,new Float32Array(d.arr.length),k)),a=new Float64Array(N);for(let j=0;j<d.arr.length;j++){if(j%8192===0){if(cancel)throw Error('Calculation cancelled');await labJobTick(.8+.19*j/d.arr.length,'Computing samplewise quantiles');}let mean=0,ss=0;for(let i=0;i<N;i++){a[i]=arrays[i][j];mean+=a[i]/N;}for(const x of a)ss+=(x-mean)**2;a.sort();for(let i=0;i<3;i++)result[i].arr[j]=labPercentile(a,[.1,.5,.9][i]);result[3].arr[j]=Math.sqrt(ss/N);}ensemble=result;imagePanels(result,['P10','P50','P90','Std dev']);report('Samplewise ensemble quantiles / '+N+' realizations. Fixed output window; deeper changes may be truncated.');}finally{running=false;}},'Uncertainty ensemble');
e('labEnsExport').onclick=safe(async()=>{if(!ensemble)throw Error('Generate ensemble first');await zipArrays('ensemble',ensemble.map(d=>[d.attribute,d]),{config:ensemble[0].c,definition:'samplewise amplitude quantiles and population standard deviation'});});
// Each interpretation set owns its original geometry, including its vertical unit.
// It remains exportable if the current model is resampled or moved.
const pickFields=['nx','ny','ns','dx','dy','il','xl','step','x0','y0','az'];
const pickFrame=c=>({...Object.fromEntries(pickFields.map(k=>[k,c[k]])),
    domain:c.domain,[c.domain==='Depth'?'dz':'dt']:verticalStep(c)});
const emptySet=name=>({name,frame:null,points:[]});
let pickSets=[emptySet('Interpretation 1')], activeSet=0;
const pickSet=()=>pickSets[activeSet];
const frameMatches=c=>!pickSet().frame||JSON.stringify(pickSet().frame)===JSON.stringify(pickFrame(c));
const pickPanel=document.createElement('div');
pickPanel.className='wide project-picks';
pickPanel.innerHTML=`
    <label for="studioPickSet">Interpretation set</label>
    <select id="studioPickSet"></select>
    <label for="studioPickName">Set name</label>
    <input id="studioPickName" maxlength="64" placeholder="Horizon or fault name">
    <div class="project-row">
        <button type="button" id="studioPickNew">New set</button>
        <button type="button" id="studioPickRename">Rename</button>
        <button type="button" id="studioPickStop">Stop picking</button>
    </div>
    <div id="studioPickInfo" role="status"></div>`;
e('labPickStart').before(pickPanel);
e('labPickClear').textContent='Clear this set';
function syncPickPanel(rebuild=false){
    const set=pickSet();
    picks=set.points;
    if(rebuild){
        e('studioPickSet').replaceChildren(...pickSets.map((s,i)=>new Option(s.name,i)));
        e('studioPickSet').value=activeSet;
        e('studioPickName').value=set.name;
    }
    const mismatch=set.frame && D && !frameMatches(D.c);
    e('studioPickStop').disabled=!pickMode;
    e('labPickCSV').disabled=e('labPickClear').disabled=!picks.length;
    e('studioPickInfo').textContent=picks.length+' picks'+(set.frame?' / '+set.frame.domain+
        ' / '+verticalStep(set.frame)+(set.frame.domain==='Depth'?' m':' ms'):'')+
        (mismatch?' / Geometry changed. Export keeps the original coordinates. Start a new set to pick here.':
        pickMode?' / Picking '+pickMode:'');
}
function storePicks(){
    syncPickPanel();
    window.studioProjects?.changed(true);
}
function requireFrame(c){
    if(!frameMatches(c))throw Error('Different survey geometry or sampling. Start a new interpretation set.');
}
window.studioInterpretation={
    record:()=>({sets:pickSets,active:activeSet}),
    validate(data){
        if(data===undefined)return {sets:[emptySet('Interpretation 1')],active:0};
        if(!Array.isArray(data?.sets)||!Number.isInteger(data.active)||!data.sets[data.active])throw Error('Invalid interpretation sets');
        const sets=data.sets.map(s=>{
            if(typeof s?.name!=='string'||!s.name.trim()||s.name.length>64||!Array.isArray(s.points))throw Error('Invalid interpretation set');
            if(!s.points.length)return emptySet(s.name);
            const f=s.frame;
            if(!f||!['Depth','Time'].includes(f.domain)||!pickFields.every(k=>Number.isFinite(f[k]))||
               !['nx','ny','ns','step'].every(k=>Number.isSafeInteger(f[k])&&f[k]>0)||
               !(f.dx>0&&f.dy>0&&verticalStep(f)>0&&Number.isFinite(verticalStep(f))))throw Error('Invalid interpretation geometry');
            for(const p of s.points){
                if(!['horizon','fault'].includes(p?.type)||
                   ![p.x,p.y,p.j].every((a,i)=>Number.isInteger(a)&&a>=0&&a<[f.nx,f.ny,f.ns][i]))throw Error('Invalid interpretation point');
            }
            return {name:s.name,frame:pickFrame(f),points:s.points};
        });
        return {sets,active:data.active};
    },
    restore(data,fromHistory=false){
        pickSets=data.sets;
        activeSet=data.active;
        pickMode=null;
        if(!fromHistory){
            processed=pair=ensemble=advanced=rock=null;
            mapRows=[];wellRows=[];snapshots=[];undone=[];history=[];libraryRuns.clear();
            refresh();
        }
        labView=labGeometry=null;
        e('labResults').hidden=true;
        syncPickPanel(true);
    }
};
function stopPicking(){
    pickMode=null;
    syncPickPanel();
}
e('studioPickSet').onchange=()=>{
    activeSet=n('studioPickSet');
    stopPicking();
    syncPickPanel(true);
    window.studioProjects?.changed(true);
    if(D&&!busy&&!liveDirty&&frameMatches(D.c))showPicks();
    else if(labGeometry)e('labResults').hidden=true;
};
function nameSet(create){
    let name=v('studioPickName').trim();
    if(create&&(!name||name===pickSet().name))name='Interpretation '+(pickSets.length+1);
    if(!name||pickSets.some((s,i)=>s.name===name&&(create||i!==activeSet))){
        e('studioPickInfo').textContent='Enter a unique set name.';
        return;
    }
    if(create){
        activeSet=pickSets.push(emptySet(name))-1;
        stopPicking();
    }else pickSet().name=name;
    syncPickPanel(true);
    storePicks();
    if(D&&!busy&&!liveDirty&&frameMatches(D.c))showPicks();
}
e('studioPickNew').onclick=()=>nameSet(true);
e('studioPickRename').onclick=()=>nameSet(false);
e('studioPickStop').onclick=()=>{stopPicking();if(D&&!busy&&!liveDirty)showPicks();};
document.addEventListener('seismodel-generated',()=>{
    if(pickMode&&(!D||!frameMatches(D.c)||liveDirty)){
        stopPicking();
        labView=labGeometry=null;
        e('labResults').hidden=true;
    }
    syncPickPanel();
});
syncPickPanel(true);
function showPicks(){
    const d=ready();
    requireFrame(d.c);
    imagePanels([d],['Interpretation / '+pickSet().name+' / inline '+(d.c.il+n('iy')*d.c.step)]);
    for(const p of picks.filter(p=>p.y===n('iy'))){
        ctx.fillStyle=p.type==='fault'?'#ffb000':'#00b76b';
        ctx.beginPath();
        ctx.arc(labGeometry.L+p.x/Math.max(1,d.c.nx-1)*(labGeometry.R-labGeometry.L),labGeometry.T+p.j/Math.max(1,d.c.ns-1)*(labGeometry.B-labGeometry.T),3.5,0,2*Math.PI);
        ctx.fill();
    }
    report(picks.length+' picks / '+(pickMode||'view')+' mode');
    syncPickPanel();
}
function beginPicking(mode){
    requireFrame(ready().c);
    pickMode=mode;
    showPicks();
}
e('labPickStart').onclick=safe(()=>beginPicking('horizon'));
e('labFaultPick').onclick=safe(()=>beginPicking('fault'));
e('labPickClear').onclick=safe(()=>{
    picks.length=0;
    pickSet().frame=null;
    storePicks();
    if(D&&!busy&&!liveDirty)showPicks();
});
canvas.addEventListener('click',ev=>{
    if(!pickMode||!D||busy||liveDirty||!labGeometry||!frameMatches(D.c))return;
    const pt=studioPlotPointer(canvas,ev),g=labGeometry;
    const x=Math.round((pt.x-g.L)/(g.R-g.L)*(D.c.nx-1)),j=Math.round((pt.y-g.T)/(g.B-g.T)*(D.c.ns-1));
    if(x>=0&&x<D.c.nx&&j>=0&&j<D.c.ns){
        pickSet().frame??=pickFrame(D.c);
        picks.push({x,y:n('iy'),j,type:pickMode});
        storePicks();
        showPicks();
    }
});
e('labTrack').onclick=safe(()=>{
    const d=ready(),c=d.c;
    requireFrame(c);
    const p=picks.filter(p=>p.type==='horizon'&&p.y===n('iy')).at(-1);
    if(!p)throw Error('Pick a horizon seed on this inline first');
    const w=Math.floor(n('labTrackWin')),sign=Math.sign(trace(d,p.x,p.y)[p.j]);
    if(!sign)throw Error('Choose a nonzero horizon seed to establish polarity.');
    const stops=[];
    for(const dir of [-1,1]){
        let j=p.j;
        for(let x=p.x+dir;x>=0&&x<c.nx;x+=dir){
            const a=trace(d,x,p.y);
            let best=j,score=0,tied=false;
            for(let k=Math.max(0,j-w);k<=Math.min(c.ns-1,j+w);k++){
                const value=sign*a[k];
                if(value>score){score=value;best=k;tied=false;}
                else if(value===score)tied=true;
            }
            if(!score||tied){
                stops.push('XL '+(c.xl+x*c.step)+(score?' (tied peaks)':' (no matching polarity)'));
                break;
            }
            j=best;
            picks.push({x,y:p.y,j,type:'horizon'});
        }
    }
    storePicks();
    showPicks();
    if(stops.length)report(picks.length+' picks / Stopped before '+stops.join(', '));
});
function csv(name,header,rows){download(name+'.csv',[header+'\n',rows.map(a=>a.join(',')).join('\n')],'text/csv');}
e('labPickCSV').onclick=safe(()=>{
    const c=pickSet().frame;
    if(!c)throw Error('Pick a horizon or fault first');
    csv('picks-'+pickSet().name.replace(/[^a-z0-9_-]+/gi,'-'),'type,IL,XL,X_m,Y_m,vertical_'+(c.domain==='Depth'?'m':'ms'),picks.map(p=>{
        const g=geom(c,p.x,p.y,0);
        return [p.type,g.il,g.xl,g.mx,g.my,p.j*verticalStep(c)];
    }));
});
async function drawMap(thickness){labLegacy();pickMode=null;const d=ready(),c=d.c,k=Math.floor(n('labHorizon'))-1;if(c.importGrid)throw Error('No procedural horizon in imported model');if(k<0||k>=c.layers.length-(thickness?1:0))throw Error('Horizon index unavailable');mapRows=[];let min=Infinity,max=-Infinity;for(let y=0;y<c.ny;y++)for(let x=0;x<c.nx;x++){const i=y*c.nx+x;if(i%64===0)await labJobTick(.95*i/(c.nx*c.ny),'Mapping survey bins');const col=earthColumn(c,x,y),z=thickness?col.bounds[k+1]-col.bounds[k]:col.bounds[k],g=geom(c,x,y,0);mapRows.push([g.il,g.xl,g.mx,g.my,z]);min=Math.min(min,z);max=Math.max(max,z);}const rows=mapRows;
 labView=()=>{
  const {w,h}=studioPlotCanvas(canvas),{image,left,top}=studioRaster(ctx,0,25,w,h-30);
  const lut=Array.from({length:1024},(_,i)=>velocityColor(1500+4100*i/1023)),scale=1023/Math.max(1e-9,max-min);
  for(let j=0;j<image.height;j++)for(let i=0;i<image.width;i++){
   const x=(i+.5)/image.width*(c.nx-1),y=(j+.5)/image.height*(c.ny-1);
   const ix=Math.floor(x),iy=Math.floor(y),xx=Math.min(c.nx-1,ix+1),yy=Math.min(c.ny-1,iy+1),u=x-ix,v=y-iy;
   const z=(1-v)*((1-u)*rows[iy*c.nx+ix][4]+u*rows[iy*c.nx+xx][4])+v*((1-u)*rows[yy*c.nx+ix][4]+u*rows[yy*c.nx+xx][4]);
   const rgb=lut[Math.max(0,Math.min(1023,Math.round((z-min)*scale)))],k=(j*image.width+i)*4;
   image.data[k]=rgb[0];image.data[k+1]=rgb[1];image.data[k+2]=rgb[2];image.data[k+3]=255;
  }
  ctx.clearRect(0,0,w,h);ctx.putImageData(image,left,top);
 };
 labView();report((thickness?'Vertical thickness':'Structural depth')+' map / '+min.toFixed(2)+'–'+max.toFixed(2)+' m / interpolated display');}
e('labMap').onclick=safe(()=>drawMap(false),'Structural map');e('labThickness').onclick=safe(()=>drawMap(true),'Thickness map');e('labMapCSV').onclick=safe(()=>{if(!mapRows.length)throw Error('Compute map first');csv('horizon_map','IL,XL,X_m,Y_m,value_m',mapRows);});
e('labWell').onclick=safe(()=>{labLegacy();pickMode=null;const c=ready().c,x=n('ix'),y=n('iy'),col=earthColumn(c,x,y),dz=c.dz||5;wellRows=[];for(let z=0;z<=c.maxDepth;z+=dz){const [vp,rho]=earthMaterial(c,col,z);wellRows.push([z,vp,rho,vp*rho/1000]);}const rows=wellRows;
 labView=()=>{const {w,h}=studioPlotCanvas(canvas);ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);for(let k=1;k<=3;k++){const max=Math.max(...rows.map(r=>r[k]));ctx.strokeStyle=['','#08743b','#2463a0','#9a6230'][k];ctx.beginPath();rows.forEach((r,j)=>{let x=(k-1)*w/3+r[k]/max*(w/3-15),y=20+j/Math.max(1,rows.length-1)*(h-40);j?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.stroke();ctx.fillText(['','Vp','Density','Impedance'][k],(k-1)*w/3+10,15);}};
 labView();report('Pseudo-well at IL '+geom(c,x,y,0).il+' / XL '+geom(c,x,y,0).xl+' / depth logs');});
e('labWellCSV').onclick=safe(()=>{if(!wellRows.length)throw Error('Compute well first');csv('pseudo_well','depth_m,vp_m_s,density_g_cm3,impedance_mrayl',wellRows);});

const saGroups=[{"label":"Amplitude & statistics","items":[{"id":"raw","name":"Original amplitude","unit":"relative amplitude"},{"id":"mean","name":"Mean amplitude","unit":"relative amplitude"},{"id":"absmean","name":"Mean absolute amplitude","unit":"relative amplitude"},{"id":"rms","name":"RMS amplitude","unit":"relative amplitude"},{"id":"max","name":"Maximum amplitude","unit":"relative amplitude"},{"id":"min","name":"Minimum amplitude","unit":"relative amplitude"},{"id":"peakabs","name":"Maximum absolute amplitude","unit":"relative amplitude"},{"id":"p2p","name":"Peak-to-peak amplitude","unit":"relative amplitude"},{"id":"variance","name":"Amplitude variance","unit":"amplitude²"},{"id":"contrast","name":"Standard deviation / contrast","unit":"relative amplitude"},{"id":"energy","name":"Integrated energy","unit":"amplitude² × interval"},{"id":"intensity","name":"Mean squared amplitude","unit":"amplitude²"},{"id":"skew","name":"Skewness","unit":"dimensionless"},{"id":"kurt","name":"Excess kurtosis","unit":"dimensionless"},{"id":"positive","name":"Positive amplitude sum","unit":"relative amplitude"},{"id":"negative","name":"Negative amplitude sum","unit":"relative amplitude"},{"id":"median","name":"Median amplitude","unit":"relative amplitude"},{"id":"mad","name":"Median absolute deviation","unit":"relative amplitude"},{"id":"crest","name":"Crest factor","unit":"dimensionless"},{"id":"zerocross","name":"Zero crossing rate","unit":"inverse vertical unit"}]},{"label":"Complex trace","items":[{"id":"envelope","name":"Envelope / reflection strength","unit":"relative amplitude"},{"id":"phase","name":"Instantaneous phase","unit":"degrees"},{"id":"cosphase","name":"Cosine of phase","unit":"dimensionless"},{"id":"sinphase","name":"Sine of phase","unit":"dimensionless"},{"id":"quadrature","name":"Quadrature / Hilbert trace","unit":"relative amplitude"},{"id":"instfreq","name":"Instantaneous frequency","unit":"frequency"},{"id":"instband","name":"Instantaneous bandwidth","unit":"frequency"},{"id":"instq","name":"Instantaneous Q proxy","unit":"dimensionless"},{"id":"envslope","name":"Envelope derivative","unit":"amplitude / vertical unit"},{"id":"envcurv","name":"Envelope second derivative","unit":"amplitude / vertical unit²"},{"id":"sweetness","name":"Sweetness","unit":"amplitude / sqrt(frequency)"},{"id":"polarity","name":"Apparent polarity proxy","unit":"dimensionless"},{"id":"weightedfreq","name":"Envelope-weighted local frequency","unit":"frequency"}]},{"label":"Spectral","items":[{"id":"spectral","name":"Spectral magnitude at target frequency","unit":"relative amplitude"},{"id":"specphase","name":"Spectral phase at target frequency","unit":"degrees"},{"id":"dominant","name":"Peak / dominant frequency","unit":"frequency"},{"id":"centroid","name":"Spectral centroid","unit":"frequency"},{"id":"specwidth","name":"Spectral bandwidth","unit":"frequency"},{"id":"specentropy","name":"Spectral entropy","unit":"bits"},{"id":"lowenergy","name":"Low-frequency energy fraction","unit":"dimensionless"},{"id":"highenergy","name":"High-frequency energy fraction","unit":"dimensionless"},{"id":"energyratio","name":"Low/high energy ratio","unit":"dimensionless"},{"id":"rolloff","name":"85% spectral roll-off","unit":"frequency"},{"id":"flatness","name":"Spectral flatness","unit":"dimensionless"}]},{"label":"Structure & curvature","items":[{"id":"dip","name":"Inline slope","unit":"samples/trace"},{"id":"crossdip","name":"Crossline slope","unit":"samples/trace"},{"id":"dipmag","name":"Dip magnitude","unit":"slope unit"},{"id":"azimuth","name":"Dip azimuth from local X","unit":"degrees"},{"id":"curvature","name":"Inline curvature proxy","unit":"curvature unit"},{"id":"crosscurv","name":"Crossline curvature proxy","unit":"curvature unit"},{"id":"meancurv","name":"Mean curvature (small-slope proxy)","unit":"curvature unit"},{"id":"gausscurv","name":"Gaussian curvature (small-slope proxy)","unit":"curvature unit²"},{"id":"maxcurv","name":"Maximum principal curvature proxy","unit":"curvature unit"},{"id":"mincurv","name":"Minimum principal curvature proxy","unit":"curvature unit"},{"id":"poscurv","name":"Most positive curvature","unit":"curvature unit"},{"id":"negcurv","name":"Most negative curvature","unit":"curvature unit"},{"id":"shapeindex","name":"Shape index","unit":"dimensionless"},{"id":"curvedness","name":"Curvedness","unit":"curvature unit"}]},{"label":"Continuity & discontinuity","items":[{"id":"coherence","name":"Multi-trace semblance","unit":"dimensionless"},{"id":"chaos","name":"Chaos (1 − semblance)","unit":"dimensionless"},{"id":"fault","name":"Fault likelihood proxy","unit":"dimensionless"},{"id":"continuity","name":"Dip-aligned reflector continuity","unit":"dimensionless"},{"id":"corr","name":"Adjacent-trace correlation","unit":"dimensionless"},{"id":"discontinuity","name":"Correlation discontinuity","unit":"dimensionless"},{"id":"spatialvar","name":"Spatial variance","unit":"amplitude²"},{"id":"eigcoh","name":"Eigenstructure coherence","unit":"dimensionless"},{"id":"edge","name":"Lateral edge strength","unit":"amplitude/m"}]},{"label":"Texture","items":[{"id":"entropy","name":"Local amplitude histogram entropy","unit":"bits"},{"id":"uniformity","name":"Histogram uniformity","unit":"dimensionless"},{"id":"homogeneity","name":"GLCM homogeneity","unit":"dimensionless"},{"id":"glcmcontrast","name":"GLCM contrast","unit":"dimensionless"},{"id":"dissimilarity","name":"GLCM dissimilarity","unit":"dimensionless"},{"id":"glcmcorr","name":"GLCM correlation","unit":"dimensionless"},{"id":"glcmentropy","name":"GLCM entropy","unit":"bits"},{"id":"glcmenergy","name":"GLCM angular second moment","unit":"dimensionless"},{"id":"roughness","name":"Mean absolute sample difference","unit":"relative amplitude"}]},{"label":"Reservoir & integrated","items":[{"id":"impedance","name":"Relative log-impedance proxy","unit":"relative amplitude"},{"id":"integrated","name":"Local signed amplitude integral","unit":"amplitude × interval"},{"id":"thickness","name":"Above-threshold interval thickness","unit":"vertical unit"},{"id":"tuning","name":"Half-cycle thickness proxy","unit":"vertical unit"},{"id":"attenuation","name":"Relative high-frequency depletion proxy","unit":"dimensionless"}]},{"label":"Signal processing","items":[{"id":"vertical","name":"Vertical derivative","unit":"amplitude / vertical unit"},{"id":"horizontal","name":"Inline derivative","unit":"amplitude/m"},{"id":"crossderiv","name":"Crossline derivative","unit":"amplitude/m"},{"id":"laplacian","name":"Vertical second derivative","unit":"amplitude / vertical unit²"},{"id":"gradient","name":"Lateral gradient magnitude","unit":"amplitude/m"},{"id":"gaussian","name":"Gaussian vertical smoothing","unit":"relative amplitude"},{"id":"normalize","name":"Local RMS normalization","unit":"dimensionless"},{"id":"agc","name":"Local demeaned normalization","unit":"dimensionless"}]}],saCatalog=Object.fromEntries(saGroups.flatMap(g=>g.items.map(a=>[a.id,a])));
let saCancel=false,saBusy=false,saRGB=null,saLastView='attribute';
// Frequency controls follow the generated dataset, not pending geometry edits.
let saFrequencyKey='',saRGBSource=null;
const saFrequencyIds=['labRGBR','labRGBG','labRGBB','labAttrFreq'];
function saSyncFrequency(){
 if(!D)return;
 const c=D.c,depth=c.domain==='Depth',nyq=.5/(depth?c.dz:c.dt/1000);
 if(!Number.isFinite(nyq)||nyq<=0)return;
 const key=c.domain+':'+nyq,unit=depth?'cycles/m':'Hz',changed=key!==saFrequencyKey;
 const defaults=[.15,.30,.60,.30],fmt=x=>String(Number(x.toPrecision(7)));
 for(const [i,id] of saFrequencyIds.entries()){
  const el=e(id),label=document.querySelector('label[for="'+id+'"]');
  el.min=fmt(nyq*1e-7);el.max=fmt(nyq*.999999);el.step='any';
  if(changed)el.value=fmt(nyq*defaults[i]);
  if(label)label.textContent=['Red frequency','Green frequency','Blue frequency','Frequency'][i]+' ('+unit+')';
  const f=Number(el.value),valid=el.value!==''&&Number.isFinite(f)&&f>0&&f<nyq;
  el.setCustomValidity(valid?'':'Frequency must be positive and below Nyquist '+fmt(nyq)+' '+unit);
 }
 saFrequencyKey=key;
 const values=saFrequencyIds.slice(0,3).map(id=>Number(e(id).value));
 e('labRGBNyquist').textContent='Nyquist: '+fmt(nyq)+' '+unit+' / '+(depth?'Wavelength R/G/B: '+values.map(f=>f>0?fmt(1/f)+' m':'—').join(' / '):'Period R/G/B: '+values.map(f=>f>0?fmt(1000/f)+' ms':'—').join(' / '));
 const valid=saFrequencyIds.slice(0,3).every(id=>e(id).validity.valid);
 e('labRGBRun').disabled=!valid;
}
for(const id of saFrequencyIds)e(id).addEventListener('input',saSyncFrequency);
e('labAttrInput').addEventListener('change',saSyncFrequency);
new MutationObserver(saSyncFrequency).observe(e('status'),{childList:true,characterData:true,subtree:true});
saSyncFrequency();

const saProgress=t=>e('labAttrProgress').textContent=t;
function saUnit(kind,c){let u=saCatalog[kind]?.unit||'relative amplitude',depth=c?.domain==='Depth';return u.replaceAll('frequency',depth?'cycles/m':'Hz').replaceAll('vertical unit',depth?'m':'s').replaceAll('slope unit',depth?'m/m':'s/m').replaceAll('curvature unit',depth?'1/m':'s/m²').replaceAll('interval',depth?'m':'s');}
function saOptions(){const c=ready().c,o={w:Math.floor(n('labAttrWin')),lat:Math.floor(n('labAttrLat')),lag:Math.floor(n('labAttrLag')),freq:n('labAttrFreq'),threshold:n('labAttrThreshold')};if(!(o.w>=1&&o.w<=64&&o.lat>=1&&o.lat<=3&&o.lag>=1&&o.lag<=12&&o.threshold>=0&&o.threshold<=100&&o.freq>0&&Number.isFinite(o.freq)))throw Error('Invalid analysis settings');return o;}
function saInput(){const d=ready();if(v('labAttrInput')==='processed'){if(!processed||processed.source!==d||!history.length)throw Error('Apply a processing operator to the current model first');return processed;}return d;}
function saFrequencyCheck(d,kind,o){const nyq=.5/(d.c.domain==='Depth'?d.c.dz:d.c.dt/1000);if(['spectral','specphase'].includes(kind)&&!(o.freq>0&&o.freq<nyq))throw Error('Target frequency must be below Nyquist '+nyq.toPrecision(5)+' '+saUnit('dominant',d.c));}
async function saCompute(d,kind,o,base=0,span=.98){studioCheckAllocation(d.arr.byteLength+d.c.ns*128,'Advanced attribute',[d]);saFrequencyCheck(d,kind,o);const c=d.c,out=new Float32Array(d.arr.length);if(!saCatalog[kind])throw Error('Unknown attribute');for(let y=0;y<c.ny;y++)for(let x=0;x<c.nx;x++){if(saCancel)throw Error('Attribute computation canceled');saComputeTrace(d,x,y,kind,o,out);const i=y*c.nx+x;if(i%4===0){saProgress(saCatalog[kind].name+' / '+Math.round(100*(i+1)/(c.nx*c.ny))+'%');await labJobTick(base+span*(i+1)/(c.nx*c.ny),saCatalog[kind].name+' / '+(i+1)+' / '+(c.nx*c.ny)+' traces');}}return {...data(c,out,kind),attributeUnit:saUnit(kind,c),attributeOptions:{...o},sourceKind:v('labAttrInput')};}
function saSlice(d){const c=d.c,kind=v('labAttrSlice'),x=Math.max(0,Math.min(c.nx-1,n('ix'))),y=Math.max(0,Math.min(c.ny-1,n('iy'))),z=Math.max(0,Math.min(c.ns-1,Math.round(n('slice')/verticalStep(c))));if(kind==='crossline')return {w:c.ny,h:c.ns,get:(i,j)=>d.arr[(i*c.nx+x)*c.ns+j],title:'Crossline '+(c.xl+x*c.step)};if(kind==='horizontal')return {w:c.nx,h:c.ny,get:(i,j)=>d.arr[(j*c.nx+i)*c.ns+z],title:(c.domain==='Depth'?'Depth ':'Time ')+(z*verticalStep(c))+(c.domain==='Depth'?' m':' ms')};return {w:c.nx,h:c.ns,get:(i,j)=>d.arr[(y*c.nx+i)*c.ns+j],title:'Inline '+(c.il+y*c.step)};}
function saRange(d,slice,manual=true){let lo=Infinity,hi=-Infinity;for(let j=0;j<slice.h;j++)for(let i=0;i<slice.w;i++){const a=slice.get(i,j);if(Number.isFinite(a)){lo=Math.min(lo,a);hi=Math.max(hi,a);}}if(!Number.isFinite(lo))lo=hi=0;if(manual&&['phase','specphase'].includes(d.attribute)){lo=-180;hi=180;}if(manual&&d.attribute==='azimuth'){lo=0;hi=360;}if(manual){if(v('labAttrMin')!=='')lo=n('labAttrMin');if(v('labAttrMax')!=='')hi=n('labAttrMax');}if(lo===hi){if(manual&&(v('labAttrMin')!==''||v('labAttrMax')!==''))throw Error('Color maximum must exceed minimum');hi=lo+Math.max(1e-12,Math.abs(lo)*.01);}if(!(hi>lo))throw Error('Color maximum must exceed minimum');return [lo,hi];}
function saColor(t,p){t=Math.max(0,Math.min(1,t));if(p==='gray')return [255*t,255*t,255*t];if(p==='seismic')return t<.5?[510*t,510*t,255]:[255,510*(1-t),510*(1-t)];if(p==='phase'){const a=2*Math.PI*t;return [127.5*(1+Math.cos(a)),127.5*(1+Math.cos(a-2.0944)),127.5*(1+Math.cos(a+2.0944))];}const stops=p==='fire'?[[0,0,0],[135,20,20],[240,105,10],[255,255,170]]:[[68,1,84],[59,82,139],[33,145,140],[94,201,98],[253,231,37]],k=t*(stops.length-1),i=Math.min(stops.length-2,Math.floor(k)),f=k-i;return stops[i].map((x,j)=>x+f*(stops[i+1][j]-x));}
function saRender(compare=false){if(!advanced)throw Error('Compute attribute first');saLastView=compare?'compare':'attribute';pickMode=null;const a=saSlice(advanced),items=compare?[saSource,advanced]:[advanced],kind=v('labAttrSlice');const panels=items.map(d=>{const slice=saSlice(d),range=saRange(d,slice,d===advanced),palette=d!==advanced?'seismic':v('labAttrPalette')==='auto'?(['phase','specphase','azimuth'].includes(advanced.attribute)?'phase':range[0]<0&&range[1]>0?'seismic':'viridis'):v('labAttrPalette');return {slice,title:(d===advanced?saCatalog[d.attribute].name:'Input seismic')+' / '+slice.title,lo:range[0],hi:range[1],unit:d.attributeUnit||'relative amplitude',color:palette==='seismic'?labSeismicColor:t=>saColor(t,palette),nearest:['phase','specphase','azimuth','polarity'].includes(d.attribute),...labAxes(d.c,kind,slice)};});labView=()=>labPaint(panels);labView();report(saCatalog[advanced.attribute].name+' / '+advanced.attributeUnit+' / '+a.title+' / '+advanced.c.nx+' × '+advanced.c.ny+' × '+advanced.c.ns+' samples');}
let saSource=null;
function saSearch(){const q=v('labAttrSearch').trim().toLowerCase(),sel=e('labAttribute'),old=sel.value;sel.replaceChildren();for(const g of saGroups){const og=document.createElement('optgroup');og.label=g.label;for(const a of g.items)if((g.label+' '+a.id+' '+a.name).toLowerCase().includes(q))og.append(new Option(a.name,a.id));if(og.children.length)sel.append(og);}if([...sel.options].some(a=>a.value===old))sel.value=old;e('labAttrUnits').textContent=sel.value?'Units: '+saUnit(sel.value,D?.c):'No matching attributes';}
e('labAttrSearch').oninput=saSearch;e('labAttribute').onchange=saSearch;saSearch();
function saTask(fn,label='Attribute calculation'){return safe(async()=>{saBusy=true;running=true;saCancel=false;try{await fn();}finally{saBusy=false;running=false;}},label);}
e('labAttrCancel').onclick=()=>{saCancel=true;saProgress('Cancellation requested');};
e('labAttrRun').onclick=saTask(async()=>{const d=saInput(),o=saOptions(),kind=v('labAttribute');const result=await saCompute(d,kind,o);advanced=result;saSource=d;saProgress('Complete');saRender();});
e('labAttrView').onclick=safe(()=>{if(saLastView==='rgb')saRenderRGB();else saRender(saLastView==='compare');});e('labAttrCompare').onclick=safe(()=>saRender(true));
for(const id of ['labAttrSlice','labAttrPalette','labAttrMin','labAttrMax'])e(id).addEventListener('change',()=>{if(!running&&advanced&&saLastView!=='rgb')try{saRender(saLastView==='compare');}catch(err){report('Error: '+err.message);}});
function saGet(){if(!advanced)throw Error('Compute attribute first');return advanced;}
function saMeta(d){return {attribute:d.attribute,name:saCatalog[d.attribute].name,units:d.attributeUnit,options:d.attributeOptions,source:d.sourceKind,geometry:{nx:d.c.nx,ny:d.c.ny,ns:d.c.ns,dx:d.c.dx,dy:d.c.dy,dt:d.c.dt,dz:d.c.dz,domain:d.c.domain,il:d.c.il,xl:d.c.xl,step:d.c.step,x0:d.c.x0,y0:d.c.y0,az:d.c.az},limitations:'Independent post-stack implementation; consult the documented method and limitations.'};}
e('labAttrExport').onclick=safe(()=>{const d=saGet();saveArray(d,d.attribute);});e('labAttrSgy').onclick=safe(()=>{const d=saGet();return exportTraceChunks(d,false,'seismic',d.attribute+'.sgy');});e('labAttrParquet').onclick=safe(()=>{const d=saGet();download(d.attribute+'.parquet',parquetParts(d,'seismic'));});e('labAttrMeta').onclick=safe(()=>download('attribute_metadata.json',[JSON.stringify(saMeta(saGet()),null,2)],'application/json'));

// Shared high-DPI plot geometry and native annotations, with independent RGB navigation.

let rgbJob=null,rgbCache=new Map(),rgbRunning=false,rgbAgain=false;
function rgbWeights(w,dt,freqs){const len=2*w+1,h=new Float64Array(len),re=[],im=[];for(let k=0;k<len;k++)h[k]=.5+.5*Math.cos(Math.PI*(k-w)/(w+1));for(const f of freqs){re.push(Float64Array.from(h,(v,k)=>v*Math.cos(2*Math.PI*f*(k-w)*dt)));im.push(Float64Array.from(h,(v,k)=>-v*Math.sin(2*Math.PI*f*(k-w)*dt)));}return {w,h,re,im};}
function rgbCPU(input,ns,start,count,K){const out=new Float32Array(count*3),w=K.w;for(let p=0;p<count;p++){const j=start+p,lo=Math.max(-w,-j),hi=Math.min(w,ns-1-j);let r0=0,r1=0,r2=0,i0=0,i1=0,i2=0,ws=0;for(let t=lo;t<=hi;t++){const k=t+w,a=input[j+t];ws+=K.h[k];r0+=a*K.re[0][k];r1+=a*K.re[1][k];r2+=a*K.re[2][k];i0+=a*K.im[0][k];i1+=a*K.im[1][k];i2+=a*K.im[2][k];}const s=2/Math.max(ws,1e-20);out[p*3]=s*Math.hypot(r0,i0);out[p*3+1]=s*Math.hypot(r1,i1);out[p*3+2]=s*Math.hypot(r2,i2);}return out;}
const rgbShader=`
struct P { ns:u32, start:u32, count:u32, w:u32, traces:u32, total:u32, pad0:u32, pad1:u32 };
@group(0) @binding(0) var<storage,read> a:array<f32>;
@group(0) @binding(1) var<storage,read> k:array<f32>;
@group(0) @binding(2) var<storage,read_write> out:array<f32>;
@group(0) @binding(3) var<uniform> p:P;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid:vec3<u32>){
 let i=gid.x;if(i>=p.total){return;}let tr=i/p.count;let j=i32(p.start+i%p.count);let w=i32(p.w);var re=vec3<f32>(0);var im=vec3<f32>(0);var ws=0.0;
 for(var t=max(-w,-j);t<=min(w,i32(p.ns)-1-j);t=t+1){let m=u32(t+w)*7u;let v=a[tr*p.ns+u32(j+t)];ws+=k[m];re+=v*vec3<f32>(k[m+1u],k[m+2u],k[m+3u]);im+=v*vec3<f32>(k[m+4u],k[m+5u],k[m+6u]);}
 let v=2.0*sqrt(re*re+im*im)/max(ws,1e-20);out[3u*i]=v.x;out[3u*i+1u]=v.y;out[3u*i+2u]=v.z;
}`;
async function rgbGPUContext(K){if(!navigator.gpu)throw Error('WebGPU unavailable');const adapter=await navigator.gpu.requestAdapter();if(!adapter)throw Error('No GPU adapter');const device=await adapter.requestDevice();try{const mod=device.createShaderModule({code:rgbShader}),info=await mod.getCompilationInfo();if(info.messages.some(m=>m.type==='error'))throw Error('RGB shader compilation failed');const pipe=await device.createComputePipelineAsync({layout:'auto',compute:{module:mod,entryPoint:'main'}}),weights=new Float32Array(K.h.length*7);for(let k=0;k<K.h.length;k++)weights.set([K.h[k],...K.re.map(a=>a[k]),...K.im.map(a=>a[k])],k*7);const wb=device.createBuffer({size:weights.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});device.queue.writeBuffer(wb,0,weights);return {device,pipe,wb};}catch(err){device.destroy();throw err;}}
async function rgbGPUBatch(g,input,ns,start,count,traces,K){const {device,pipe,wb}=g,total=traces*count,size=total*12,buffers=[];const make=(size,usage)=>{const b=device.createBuffer({size,usage});buffers.push(b);return b;};if(Math.max(input.byteLength,size)>Math.min(device.limits.maxStorageBufferBindingSize,device.limits.maxBufferSize)||Math.ceil(total/64)>device.limits.maxComputeWorkgroupsPerDimension)throw Error('GPU batch exceeds device limits');try{const a=make(input.byteLength,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),o=make(size,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC),u=make(32,GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST),r=make(size,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST);device.queue.writeBuffer(a,0,input);device.queue.writeBuffer(u,0,new Uint32Array([ns,start,count,K.w,traces,total,0,0]));const bind=device.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:[a,wb,o,u].map((buffer,binding)=>({binding,resource:{buffer}}))});const cmd=device.createCommandEncoder(),pass=cmd.beginComputePass();pass.setPipeline(pipe);pass.setBindGroup(0,bind);pass.dispatchWorkgroups(Math.ceil(total/64));pass.end();cmd.copyBufferToBuffer(o,0,r,0,size);device.queue.submit([cmd.finish()]);await r.mapAsync(GPUMapMode.READ);const out=new Float32Array(r.getMappedRange().slice(0));r.unmap();for(const q of out)if(!Number.isFinite(q))throw Error('Nonfinite GPU RGB');for(const tr of new Set([0,traces-1])){const ref=rgbCPU(input.subarray(tr*ns,(tr+1)*ns),ns,start,count,K);let scale=0,error=0;for(let i=0;i<ref.length;i++){scale=Math.max(scale,Math.abs(ref[i]));error=Math.max(error,Math.abs(ref[i]-out[tr*count*3+i]));}if(error>2e-5*Math.max(scale,1e-8))throw Error('GPU RGB CPU parity failed');}return out;}finally{for(const b of buffers)b.destroy();}}
function rgbPlan(c,kind,pos,volume){const ns=c.ns;if(volume)return {traces:c.nx*c.ny,start:0,count:ns,id:i=>i};if(kind==='horizontal')return {traces:c.nx*c.ny,start:pos,count:1,id:i=>i};if(kind==='crossline')return {traces:c.ny,start:0,count:ns,id:i=>i*c.nx+pos};return {traces:c.nx,start:0,count:ns,id:i=>pos*c.nx+i};}
async function rgbCalculate(job,kind,pos,progress){const {d,o,freqs,backend,volume}=job,c=d.c,ns=c.ns,K=rgbWeights(o.w,c.domain==='Depth'?c.dz:c.dt/1000,freqs),p=rgbPlan(c,kind,pos,volume),total=p.traces*p.count;studioCheckAllocation(total*12+Math.min(p.traces,32)*ns*16,'RGB spectral components',[d]);const out=[new Float32Array(total),new Float32Array(total),new Float32Array(total)];let gpu=null,used='Optimized CPU',fallback='';if(backend!=='cpu'){try{gpu=await rgbGPUContext(K);used='WebGPU / CPU-checked';}catch(err){fallback=err.message;}}try{for(let i=0;i<p.traces;){if(saCancel||job!==rgbJob||(d.source||d)!==D)throw Error('RGB calculation canceled or source changed');const batch=Math.min(p.traces-i,Math.max(1,Math.min(32,Math.floor(262144/ns)))),input=new Float32Array(batch*ns);for(let t=0;t<batch;t++){const id=p.id(i+t);input.set(d.arr.subarray(id*ns,(id+1)*ns),t*ns);}let result;if(gpu){try{result=await rgbGPUBatch(gpu,input,ns,p.start,p.count,batch,K);}catch(err){fallback=err.message;gpu.device.destroy();gpu=null;used='Optimized CPU (GPU fallback)';}}if(!result){result=new Float32Array(batch*p.count*3);for(let t=0;t<batch;t++)result.set(rgbCPU(input.subarray(t*ns,(t+1)*ns),ns,p.start,p.count,K),t*p.count*3);}for(let j=0;j<batch*p.count;j++)for(let k=0;k<3;k++)out[k][i*p.count+j]=result[j*3+k];i+=batch;await progress(i/p.traces,used+' / '+i+' / '+p.traces+' traces');}return {arrays:out,kind,pos,volume,backend:used+(fallback?' / '+fallback:'')};}finally{if(gpu)gpu.device.destroy();}}
function rgbKey(job,kind,pos){return job.volume?'volume':kind+':'+pos;}
function rgbRemember(key,result){rgbCache.set(key,result);while(rgbCache.size>4)rgbCache.delete(rgbCache.keys().next().value);}
function rgbResultSlice(d,kind,pos){const r=rgbCache.get(rgbKey(rgbJob,kind,pos));if(!r)return null;const c=d.c,arr=r.arrays[d.rgbChannel];if(r.volume)return studioRGBSliceData({...d,arr},kind,pos);const shape=studioRGBSliceData(rgbJob.d,kind,pos);return {...shape,get:(i,j)=>kind==='horizontal'?arr[j*c.nx+i]:arr[i*c.ns+j]};}
async function rgbEnsure(kind,pos,progress){const job=rgbJob,key=rgbKey(job,kind,pos);if(rgbCache.has(key))return;const result=await rgbCalculate(job,kind,pos,progress);if(job!==rgbJob)return;rgbRemember(key,result);}
let rgbRenderedKey='',rgbCancelled=false;
function rgbDisplayPending(message){const cv=e('studioRGBCanvas');cv.style.visibility='hidden';cv.parentElement.querySelector('svg').style.visibility='hidden';e('studioRGBReport').textContent=message;e('studioRGBExport').disabled=true;e('labRGBExport').disabled=true;}
async function rgbRefreshSlice(){
 if(!saRGB||!rgbJob||rgbCancelled)return;
 const job=rgbJob,{kind,pos}=studioRGBControls(job.d.c),key=rgbKey(job,kind,pos),viewKey=kind+':'+pos;
 if(rgbRunning||running){rgbAgain=true;if(rgbRenderedKey!==viewKey)rgbDisplayPending('Queued '+kind+' slice…');return;}
 if(rgbCache.has(key)){saRenderRGB(false);return;}
 rgbRunning=true;saCancel=false;rgbDisplayPending('Computing '+kind+' slice…');
 try{await rgbEnsure(kind,pos,async(f,t)=>{e('studioRGBReport').textContent=t+' / '+Math.round(f*100)+'%';await new Promise(r=>setTimeout(r,0));});if(job===rgbJob&&!rgbCancelled){const now=studioRGBControls(job.d.c);if(rgbCache.has(rgbKey(job,now.kind,now.pos)))saRenderRGB(false);else rgbAgain=true;}}
 catch(err){rgbDisplayPending(err.message);}
 finally{rgbRunning=false;if(rgbAgain&&!rgbCancelled){rgbAgain=false;studioRGBQueue();}}
}
let studioRGBSelection=null,studioRGBPending=false;
function studioRGBQueue(){if(studioRGBPending)return;studioRGBPending=true;requestAnimationFrame(()=>{studioRGBPending=false;if(saRGB&&!e('studioRGBResults').hidden&&e('studioRGBCanvas').clientWidth)rgbRefreshSlice();});}
function studioRGBControls(c,reset=false){
 const kind=e('studioRGBSlice'),map=kind.value==='horizontal',cross=kind.value==='crossline',pos=e('studioRGBIndex');
 kind.options[1].disabled=c.ny<2;kind.options[2].disabled=c.ny<2;
 kind.options[2].textContent=c.domain==='Depth'?'Depth slice':'Time slice';
 if(kind.selectedOptions[0].disabled)kind.value='inline';
 const k=kind.value,limit=k==='horizontal'?c.ns-1:k==='crossline'?c.nx-1:c.ny-1;
 pos.max=limit;if(reset||studioRGBSelection?.c!==c||studioRGBSelection?.kind!==k){pos.value=k==='horizontal'?Math.round(n('slice')/verticalStep(c)):k==='crossline'?n('ix'):n('iy');studioRGBSelection={c,kind:k};}
 const value=Math.max(0,Math.min(limit,Math.round(Number(pos.value)||0)));pos.max=limit;pos.value=value;pos.disabled=limit===0;
 e('studioRGBIndexLabel').textContent=k==='horizontal'?(c.domain==='Depth'?'Depth (m)':'Time (ms)'):k==='crossline'?'Crossline':'Inline';
 e('studioRGBIndexValue').textContent=k==='horizontal'?String(Number((value*verticalStep(c)).toFixed(3))):String((k==='crossline'?c.xl:c.il)+value*c.step);
 return {kind:k,pos:value};
}
function studioRGBSliceData(d,kind,pos){
 const c=d.c;
 if(kind==='crossline')return {w:c.ny,h:c.ns,get:(i,j)=>d.arr[(i*c.nx+pos)*c.ns+j],title:'Crossline '+(c.xl+pos*c.step)};
 if(kind==='horizontal')return {w:c.nx,h:c.ny,get:(i,j)=>d.arr[(j*c.nx+i)*c.ns+pos],title:(c.domain==='Depth'?'Depth ':'Time ')+Number((pos*verticalStep(c)).toFixed(3))+(c.domain==='Depth'?' m':' ms')};
 return {w:c.nx,h:c.ns,get:(i,j)=>d.arr[(pos*c.nx+i)*c.ns+j],title:'Inline '+(c.il+pos*c.step)};
}
function studioRGBBilinear(a,x,y){
 const i=Math.floor(x),j=Math.floor(y),ii=Math.min(a.w-1,i+1),jj=Math.min(a.h-1,j+1),u=x-i,v=y-j;
 return (1-v)*((1-u)*a.get(i,j)+u*a.get(ii,j))+v*((1-u)*a.get(i,jj)+u*a.get(ii,jj));
}
function saRenderRGB(activate=true){
 if(!saRGB)throw Error('Compute RGB first');
 const c=saRGB[0].c,source=saRGBSource,base=source?.source||source;
 if(base!==D){e('studioRGBResults').hidden=true;throw Error('RGB result belongs to an earlier model. Recompute RGB.');}
 const panel=e('studioRGBResults');panel.hidden=false;
 if(activate)document.querySelector('[data-result="studioRGBResults"]')?.click();
 const cv=e('studioRGBCanvas');if(!cv.clientWidth)return;
 saLastView='rgb';pickMode=null;
 const {kind,pos}=studioRGBControls(c),map=kind==='horizontal',cross=kind==='crossline',a=saRGB.map(d=>rgbResultSlice(d,kind,pos)),seis=studioRGBSliceData(source,kind,pos);if(a.some(x=>!x)){rgbDisplayPending('Computing selected slice…');studioRGBQueue();return;}
 const {ctx,w,h}=studioPlotCanvas(cv),L=STUDIO_PLOT_LEFT,T=STUDIO_PLOT_TOP,R=w-20,B=h-STUDIO_PLOT_BOTTOM,W=R-L,H=B-T,transform=ctx.getTransform();
 const rw=Math.max(1,Math.round(W*transform.a)),rh=Math.max(1,Math.round(H*transform.d)),im=ctx.createImageData(rw,rh),bg=studioPlotDark()?'#171c24':'#fff';
 ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
 const max=a.map(slice=>{let p=0;for(let j=0;j<slice.h;j++)for(let i=0;i<slice.w;i++)p=Math.max(p,slice.get(i,j));return Math.max(p,1e-20);});
 const gains=['studioRGBGainR','studioRGBGainG','studioRGBGainB'].map(id=>Number(e(id).value));
 const so=e('studioRGBSeis').checked?Number(e('studioRGBSeisOpacity').value)/100:0,vo=e('studioRGBVp').checked?Number(e('studioRGBVpOpacity').value)/100:0;
 let peak=1e-20;if(so)for(let j=0;j<seis.h;j++)for(let i=0;i<seis.w;i++)peak=Math.max(peak,Math.abs(seis.get(i,j)));
 const depth=c.domain==='Depth',scale=depth?c.dz:c.dt/1000,profiles=new Map(),vpMap=new Map(),vpColors=Array.from({length:256},(_,i)=>velocityColor(1500+4100*i/255));
 const vp=(i,j)=>{const x=cross?pos:i,y=map?j:cross?i:pos,key=y*c.nx+x;if(map&&vpMap.has(key))return vpMap.get(key);let p=profiles.get(key);if(!p){p=overlayVelocityColumn(c,x,y);if(!map)profiles.set(key,p);}const value=overlayVelocityAt(p,(map?pos:j)*scale,depth);if(map)vpMap.set(key,value);return value;};
 const xs=Array.from({length:rw},(_,i)=>Math.max(0,Math.min(a[0].w-1,(i+.5)*a[0].w/rw-.5))),ys=Array.from({length:rh},(_,j)=>Math.max(0,Math.min(a[0].h-1,(j+.5)*a[0].h/rh-.5)));
 for(let j=0;j<rh;j++){const y=ys[j],iy=Math.round(y);for(let i=0;i<rw;i++){const x=xs[i],ix=Math.round(x),k=(j*rw+i)*4;let red=Math.min(255,255*gains[0]*Math.sqrt(Math.max(0,studioRGBBilinear(a[0],x,y)/max[0]))),green=Math.min(255,255*gains[1]*Math.sqrt(Math.max(0,studioRGBBilinear(a[1],x,y)/max[1]))),blue=Math.min(255,255*gains[2]*Math.sqrt(Math.max(0,studioRGBBilinear(a[2],x,y)/max[2])));
 if(vo){const value=vp(ix,iy);if(Number.isFinite(value)){const color=vpColors[Math.max(0,Math.min(255,Math.round((value-1500)/4100*255)))];red=red*(1-vo)+color[0]*vo;green=green*(1-vo)+color[1]*vo;blue=blue*(1-vo)+color[2]*vo;}}
 if(so){const value=Math.max(-1,Math.min(1,studioRGBBilinear(seis,x,y)/peak)),gray=value>=0?255:0,alpha=so*Math.abs(value);red=red*(1-alpha)+gray*alpha;green=green*(1-alpha)+gray*alpha;blue=blue*(1-alpha)+gray*alpha;}
 im.data[k]=red;im.data[k+1]=green;im.data[k+2]=blue;im.data[k+3]=255;
 }}
 ctx.putImageData(im,Math.round(L*transform.a),Math.round(T*transform.d));
 const title='RGB / '+saRGB.map(d=>d.attributeOptions.freq).join(' / ')+' '+saUnit('dominant',c)+' / '+a[0].title;
 const xt=studioTickList(5,f=>Math.round((cross?c.il:c.xl)+Math.round(f*(a[0].w-1))*c.step)),yt=studioTickList(5,f=>map?Math.round(c.il+Math.round(f*(a[0].h-1))*c.step):Number((Math.round(f*(a[0].h-1))*verticalStep(c)).toFixed(2)));
 studioNativeAxes(cv,w,h,{L,T,R,B,title,xlabel:cross?'Inline':'Crossline',ylabel:map?'Inline':depth?'Depth (m)':'Time (ms)',xTicks:xt,yTicks:yt});
 rgbRenderedKey=kind+':'+pos;cv.style.visibility='visible';cv.parentElement.querySelector('svg').style.visibility='visible';e('studioRGBExport').disabled=false;e('labRGBExport').disabled=false;e('studioRGBReport').textContent=rgbCache.get(rgbKey(rgbJob,kind,pos)).backend+' / '+(rgbJob.volume?'Full volume':'Slice cache')+' / Interpolated display / independent channel normalization. '+(so?'Seismic overlay uses the RGB input dataset. ':'')+(vo?'Vp overlay: 1500–5600 m/s, earth-model palette. '+(depth?'Depth aligned.':'Vertical two-way-time approximation.'):'')+' Display only.';
}
function studioRGBExportPNG(){
 const cv=e('studioRGBCanvas'),svg=cv.parentElement.querySelector('svg'),out=document.createElement('canvas');out.width=cv.width;out.height=cv.height;const ctx=out.getContext('2d');ctx.drawImage(cv,0,0);const copy=svg.cloneNode(true);copy.setAttribute('xmlns','http://www.w3.org/2000/svg');copy.setAttribute('width',String(out.width));copy.setAttribute('height',String(out.height));copy.setAttribute('font-family','Arial, sans-serif');const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)],{type:'image/svg+xml;charset=utf-8'})),img=new Image();img.onload=()=>{ctx.drawImage(img,0,0);URL.revokeObjectURL(url);out.toBlob(b=>{if(b)download('spectral_rgb.png',[b],'image/png');});};img.onerror=()=>{URL.revokeObjectURL(url);report('Error: RGB annotation export failed');};img.src=url;
}
e('labRGBRun').onclick=saTask(async()=>{if(rgbRunning){rgbAgain=true;return;}rgbCancelled=false;saSyncFrequency();const d=saInput(),o=saOptions(),freqs=['labRGBR','labRGBG','labRGBB'].map(n);for(const freq of freqs)saFrequencyCheck(d,'spectral',{...o,freq});saRGB=null;saRGBSource=null;rgbCache.clear();rgbJob={d,o,freqs,backend:v('studioRGBBackend'),volume:v('studioRGBScope')==='volume'};studioRGBSelection=null;e('studioRGBSlice').value=v('labAttrSlice');const {kind,pos}=studioRGBControls(d.c,true);await rgbEnsure(kind,pos,async(f,t)=>{saProgress(t);await labJobTick(.96*f,t);});saRGB=freqs.map((freq,rgbChannel)=>({c:d.c,rgbChannel,attributeOptions:{...o,freq}}));saRGBSource=d;rgbCancelled=false;saProgress('RGB complete');await labJobTick(.99,'Rendering RGB blend');saRenderRGB();},'RGB spectral decomposition');e('labRGBExport').onclick=safe(()=>{if(!saRGB||!rgbJob)throw Error('Compute RGB first');const {kind,pos}=studioRGBControls(rgbJob.d.c);if(!rgbCache.has(rgbKey(rgbJob,kind,pos)))throw Error('Compute selected slice before exporting');saRenderRGB();studioRGBExportPNG();});
for(const id of ['studioRGBGainR','studioRGBGainG','studioRGBGainB','studioRGBSlice','studioRGBIndex','studioRGBSeis','studioRGBSeisOpacity','studioRGBVp','studioRGBVpOpacity'])e(id).addEventListener('input',()=>{rgbCancelled=false;studioRGBQueue();});
e('studioRGBRefresh').onclick=()=>{rgbCancelled=false;rgbRefreshSlice();};e('studioRGBCancel').onclick=()=>{rgbCancelled=true;rgbAgain=false;saCancel=true;};
e('studioRGBExport').onclick=e('labRGBExport').onclick;
studioWatchPlots(['studioRGBCanvas'],studioRGBQueue);
new MutationObserver(studioRGBQueue).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
new MutationObserver(()=>{if(saRGB&&(saRGBSource?.source||saRGBSource)!==D){saRGB=null;saRGBSource=null;rgbJob=null;rgbCache.clear();e('studioRGBResults').hidden=true;}}).observe(e('status'),{childList:true,characterData:true,subtree:true});
e('labAttrBatchRun').onclick=saTask(async()=>{const d=saInput(),o=saOptions(),kinds=[...e('labAttrBatch').selectedOptions].map(a=>a.value);if(!kinds.length)throw Error('Select batch attributes');if(kinds.length*d.arr.byteLength>512*1024*1024)throw Error('Batch exceeds 512 MiB of attribute arrays; select fewer attributes or smaller survey');const files=[],meta=[];for(const [i,kind] of kinds.entries()){const a=await saCompute(d,kind,o,.95*i/kinds.length,.95/kinds.length);files.push([kind,a]);meta.push(saMeta(a));}await labJobTick(null,'Packaging attribute ZIP');await zipArrays('attribute_batch',files,{attributes:meta});saProgress('Batch complete: '+kinds.length+' attributes');},'Batch attributes');

function refresh(){e('labSnapshots').replaceChildren(...snapshots.map((s,i)=>new Option(s.name,i)));if(snapshots.length)e('labSnapshots').value=snapshots.length-1;}
function selected(){const a=snapshots[Number(v('labSnapshots'))];if(!a)throw Error('Capture a snapshot first');return a;}
e('labSave').onclick=safe(()=>{const d=ready();snapshots.push({name:v('labName')||'Scenario '+(snapshots.length+1),date:new Date().toISOString(),data:d});undone=[];refresh();report('Captured '+snapshots.at(-1).name+' / snapshot retains generated array in memory');});
e('labUndo').onclick=safe(()=>{if(snapshots.length)undone.push(snapshots.pop());refresh();});e('labRedo').onclick=safe(()=>{if(undone.length)snapshots.push(undone.pop());refresh();});e('labSnapDelete').onclick=safe(()=>{selected();snapshots.splice(Number(v('labSnapshots')),1);refresh();});e('labSnapCompare').onclick=safe(()=>compare(selected().data,ready(),'Current'));e('labSnapExport').onclick=safe(()=>saveArray(selected().data,'snapshot'));e('labRestore').onclick=safe(()=>{const c=structuredClone(selected().data.c);researchBodies=c.customBodies||[];labFaults=c.customFaults||[];researchGrid=c.importGrid||null;for(const k of ids)if(k in c)e(k).value=c[k];e('overridePreset').checked=!!earthPresets[c.structure]&&!!c.overridePreset;if(!earthPresets[c.structure]||overriding()){e('layers').innerHTML='';c.layers.forEach(row);}presetInfo();updateDomain();dimensionUI();updateWave();requestLive();report('Configuration restored; regenerate. Reopen body/fault editors to refresh selections.');});e('labManifest').onclick=safe(()=>download('project_manifest.json',[JSON.stringify({snapshots:snapshots.map(s=>({name:s.name,date:s.date,config:{...s.data.c,importGrid:undefined}})),processing:history},null,2)],'application/json'));studioWatchPlots(['labCanvas'],()=>{if(labView&&!canvas.hidden&&canvas.clientWidth){if(pickMode){if(D&&!busy&&!liveDirty&&frameMatches(D.c))showPicks();}else labView();}});new MutationObserver(()=>{if(labView&&!canvas.hidden&&canvas.clientWidth){if(pickMode){if(D&&!busy&&!liveDirty&&frameMatches(D.c))showPicks();}else labView();}}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
e('labReportExport').onclick=safe(()=>download('qc_report.txt',[lastReport+'\nProcessing: '+history.join(' → ')],'text/plain'));
})();

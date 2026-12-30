/* Full-waveform inversion of a 2D earth: records of the true velocity, the exact gradient of their misfit, and a search that brings a wrong velocity back. */
const waveRecover=(()=>{
'use strict';
// One band of the experiment: grid, time steps, sources and receivers. Runs in a worker as well, so it stands alone.
function engine(g,code){
 const {nx,nz,h,dt,nt,pad,every,hz,shots,receivers,zs,zr,reach,vmax}=g,NX=nx+2*pad,NZ=nz+2*pad,N=NX*NZ,M=nx*nz,A=4/3/h/h,B=-1/12/h/h,C=2*(-5/2)/h/h,limit=3*vmax*Math.log(30)/(2*pad*h),kept=Math.ceil((nt-1)/every);
 let end=65536;const block=n=>{const p=end;end+=Math.ceil(n/4)*16;return p},P={};for(const n of ['a','two','was','move','p','q','t'])P[n]=block(N);for(const n of ['light','grad'])P[n]=block(M);P.store=block(M*kept);
 const memory=new WebAssembly.Memory({initial:Math.ceil(end/65536)}),run=new WebAssembly.Instance(new WebAssembly.Module(Uint8Array.from(atob(code),c=>c.charCodeAt(0))),{env:{memory}}).exports,V=Object.fromEntries(Object.entries(P).map(([n,p])=>[n,new Float32Array(memory.buffer,p,n==='store'?M*kept:n==='light'||n==='grad'?M:N)])),{a,two,was,move}=V;
 // The edge takes waves in: a and b come from a damping that grows outwards.
 for(let i=0;i<NX;i++)for(let j=0;j<NZ;j++){const q=Math.max(pad-i,i-NX+1+pad,pad-j,j-NZ+1+pad,0)/pad,s=limit*q*q*dt,k=i*NZ+j;a[k]=1/(1+s);two[k]=2*a[k];was[k]=a[k]*(1-s)}
 const inside=(x,z)=>(x+pad)*NZ+z+pad,near=(v,n)=>v<0?0:v>=n?n-1:v,late=1.5/hz,wave=Float32Array.from({length:nt},(_,n)=>{const u=(Math.PI*hz*(n*dt-late))**2;return (1-2*u)*Math.exp(-u)/h/h*1e4});
 // Velocity outside the earth continues that of its edge.
 function speed(v){for(let i=0;i<NX;i++)for(let j=0;j<NZ;j++){const c=v[near(i-pad,nx)*nz+near(j-pad,nz)];move[i*NZ+j]=c*c*dt*dt*a[i*NZ+j]}}
 const heard=s=>receivers.map((x,i)=>[i,x]).filter(([,x])=>Math.abs(x-shots[s])*h<=reach+1e-6);
 // u after a step: a·(2u − b·o + k·(Δu + source)), with k = v²·dt².
 function ahead(s,keep){
  let o='p',u='q';V.p.fill(0);V.q.fill(0);if(keep)V.light.fill(0);const at=inside(shots[s],zs),list=heard(s).map(([i,x])=>[i,inside(x,zr)]),d=new Float32Array(receivers.length*nt),m0=(zs)+(shots[s])*nz;
  for(let n=0;n<nt-1;n++){if(keep&&n%every===0){const m=n/every*M;run.save(NX,NZ,pad,P[u],P.store+4*m,P.light,A,B,C);V.store[m+m0]+=wave[n]}run.ahead(NX,NZ,P[o],P[u],P.two,P.was,P.move,A,B,C);V[o][at]+=move[at]*wave[n];[o,u]=[u,o];for(const [i,q] of list)d[i*nt+n+1]=V[u][q]}
  return {d,list};
 }
 const record=s=>ahead(s,false).d;
 // Misfit of one shot and its gradient with respect to k, by running the wave equation backwards from the residual.
 function shot(s,seen){
  const {d,list}=ahead(s,true),light=V.light.slice();let w='p',y='q',J=0;V.p.fill(0);V.q.fill(0);V.t.fill(0);V.grad.fill(0);
  for(let n=nt-1;n>=1;n--){run.back(NX,NZ,P[y],P[w],P.t,P.two,P.was,P.move,A,B,C);[w,y]=[y,w];for(const [i,q] of list){const r=d[i*nt+n]-seen[i*nt+n];V[w][q]+=r;J+=r*r/2}if((n-1)%every===0)run.gather(NX,NZ,pad,P.a,P[w],P.store+4*(n-1)/every*M,P.grad,every)}
  return {J,grad:V.grad.slice(),light,d};
 }
 return {speed,record,shot,heard};
}
const VMIN=1450;
// The grid of a band. The wavelet of peak hz has little above 2.5 hz, which keeps 4.5 cells to a wavelength.
function plan({width,depth,vmax,vmin=VMIN,hz,shots,offset,time,room=110e6}){
 const h=Math.min(vmin/(2.5*hz*4.5),depth/24),nx=Math.round(width/h)+1,nz=Math.round(depth/h)+1,dt=.48*h/vmax,pad=40,long=time||Math.min(9,1.15*2*Math.hypot(Math.min(offset,width)/2,depth)/((vmin+vmax)/2)+3/hz),nt=Math.ceil(long/dt),every=Math.max(1,Math.floor(1/(2.5*hz)/dt/5),Math.ceil(nt*nx*nz*4/room)),z=Math.max(1,Math.min(3,Math.round(40/h)));
 return {nx,nz,h,dt,nt,pad,every,hz,vmax,zs:z,zr:z,reach:offset,shots:Array.from({length:shots},(_,i)=>Math.round((shots>1?i/(shots-1)*.96+.02:.5)*(nx-1))),receivers:Array.from({length:Math.floor((nx-1)/2)+1},(_,i)=>2*i)};
}
const work=g=>(g.nx+2*g.pad)*(g.nz+2*g.pad)*g.nt*g.shots.length;
// Velocity of one grid at the cells of another.
function regrid(v,p,q){const out=new Float32Array(q.nx*q.nz);for(let i=0;i<q.nx;i++){const x=Math.min(p.nx-1,i/(q.nx-1)*(p.nx-1)),a=Math.min(p.nx-2,Math.floor(x)),f=x-a;for(let j=0;j<q.nz;j++){const z=Math.min(p.nz-1,j/(q.nz-1)*(p.nz-1)),b=Math.min(p.nz-2,Math.floor(z)),e=z-b,o=a*p.nz+b;out[i*q.nz+j]=(1-f)*((1-e)*v[o]+e*v[o+1])+f*((1-e)*v[o+p.nz]+e*v[o+p.nz+1])}}return out}
// Gaussian average along both axes; cells is the standard deviation.
function smooth(v,nx,nz,sx,sz=sx){
 const pass=(a,n,m,step,jump,s)=>{if(s<.3)return a;const r=Math.ceil(3*s),w=Array.from({length:2*r+1},(_,i)=>Math.exp(-((i-r)**2)/2/s/s)),out=new Float32Array(a.length);for(let l=0;l<m;l++)for(let i=0;i<n;i++){let t=0,k=0;for(let d=-r;d<=r;d++){const q=i+d;if(q<0||q>=n)continue;t+=w[d+r]*a[l*jump+q*step];k+=w[d+r]}out[l*jump+i*step]=t/k}return out};
 return pass(pass(Float32Array.from(v),nz,nx,1,nz,sz),nx,nz,nz,1,sx);
}
const dot=(a,b)=>{let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s};
// One band of the search. measure(v) gives {J, grad, light}; fixed marks cells that stay, such as water. Limited-memory quasi-Newton steps.
async function* search({v,g,measure,fixed,low,high,rounds,soft=1,water=.006}){
 const n=v.length,clean=(grad,v)=>{const out=new Float64Array(n);for(let i=0;i<n;i++)out[i]=fixed[i]?0:grad[i]*2*v[i]*g.dt*g.dt;return out};
 let at=await measure(v),q=clean(at.grad,v);const J0=at.J;let most=0,mean=0;const light=smooth(at.light,g.nx,g.nz,2*soft);for(const l of light){mean+=l/n;most=Math.max(most,l)}
 const scale=Float64Array.from(light,(l,i)=>Math.pow((i%g.nz+2)/g.nz,.4)/Math.sqrt(l+water*mean)),shape=r=>{const t=smooth(Float32Array.from(r,(x,i)=>fixed[i]?0:x*scale[i]),g.nx,g.nz,soft,soft*.6),u=new Float64Array(n);for(let i=0;i<n;i++)u[i]=fixed[i]?0:t[i]*scale[i];return u},old=[];let failed=0;
 yield {v,J:at.J,J0,round:0};
 for(let round=1;round<=rounds;round++){
  const r=Float64Array.from(q),al=[];for(const m of [...old].reverse()){const c=dot(m.s,r)/m.sy;al.push(c);for(let i=0;i<n;i++)r[i]-=c*m.y[i]}
  let d=shape(r);if(old.length){const m=old.at(-1),e=shape(m.y),c=m.sy/dot(m.y,e);for(let i=0;i<n;i++)d[i]*=c}
  old.forEach((m,i)=>{const c=al[old.length-1-i]-dot(m.y,d)/m.sy;for(let j=0;j<n;j++)d[j]+=c*m.s[j]});
  if(!(dot(d,q)>0)){old.length=0;d=shape(q)}let peak=0;for(const x of d)peak=Math.max(peak,Math.abs(x));if(!(peak>0))return;
  let len=old.length?Math.min(1,.12*high/peak):.03*high/peak,found=null;
  for(let t=0;t<5;t++,len*=t===1?.3:.4){const trial=new Float32Array(n);for(let i=0;i<n;i++)trial[i]=fixed[i]?v[i]:Math.max(low,Math.min(high,v[i]-len*d[i]));const m=await measure(trial);if(m.J<at.J){found=[trial,m];break}}
  if(!found){if(failed++||!old.length)return;old.length=0;continue}failed=0;const next=clean(found[1].grad,found[0]),s=new Float64Array(n),y=new Float64Array(n);for(let i=0;i<n;i++){s[i]=found[0][i]-v[i];y[i]=next[i]-q[i]}const sy=dot(s,y);if(sy>0){old.push({s,y,sy});if(old.length>6)old.shift()}
  v=found[0];const drop=1-found[1].J/at.J;at=found[1];q=next;yield {v,J:at.J,J0,round};if(at.J<1e-5*J0||drop<.003&&round>3)return;
 }
}
// Migrated section from the gradient of records that hold the reflections: evened by the light of the shots, without its slow part. Positive where the velocity rises with depth.
function image(grad,light,g,fixed){
 const n=grad.length,even=smooth(light,g.nx,g.nz,4),out=new Float32Array(n);let mean=0;for(const l of even)mean+=l/n;const a=new Float32Array(n);for(let i=0;i<n;i++)a[i]=fixed[i]?0:grad[i]/(even[i]+.002*mean);
 // The gradient follows the change of velocity itself. Its slope with depth is the reflectivity.
 const slow=smooth(a,g.nx,g.nz,0,.32*2500/g.hz/g.h);for(let i=0;i<g.nx;i++)for(let j=1;j<g.nz-1;j++){const k=i*g.nz+j;if(!fixed[k-1])out[k]=(a[k-1]-slow[k-1]-a[k+1]+slow[k+1])/2}return out;
}
// Root mean square difference in percent over the cells that may change, and at every depth.
function gap(a,b,g,fixed){let s=0,n=0;const deep=[];for(let j=0;j<g.nz;j++){let r=0,m=0;for(let i=0;i<g.nx;i++){const k=i*g.nz+j;if(fixed[k])continue;const e=100*(a[k]-b[k])/b[k];r+=e*e;m++}deep.push(m?Math.sqrt(r/m):NaN);s+=r;n+=m}return {all:Math.sqrt(s/Math.max(1,n)),deep}}
return {engine,plan,work,regrid,smooth,search,image,gap,VMIN};
})();
if(typeof module!=='undefined')module.exports=waveRecover;

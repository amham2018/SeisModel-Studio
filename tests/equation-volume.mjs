// Volumes of the equation engine against exact waves of a point source, exact speeds, a free surface and separate runs.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
const require=createRequire(import.meta.url),X=require('../src/equation-engine.js'),V=new Function('waveEquation',readFileSync(new URL('../src/equation-volume.js',import.meta.url),'utf8').replace(/^if\(typeof module.*$/m,'')+';return waveVolumeEquation')(X),L=require('../src/equation-volume-library.js'),text=id=>L.find(e=>e.id==='3d-'+id).text;
const a=2000,b=1100,rho=2,hz=9,h=15,nx=47,c=23*h,wave=t=>{const y=(Math.PI*hz*t)**2;return (1-2*y)*Math.exp(-y)},d=1e-4,wave1=t=>(wave(t+d)-wave(t-d))/2/d,wave2=t=>(wave(t+d)-2*wave(t)+wave(t-d))/d/d;
const fill=(v,n=nx**3)=>new Float32Array(n).fill(v),rock=()=>({vp:fill(a),vs:fill(b),rho:fill(rho),epsilon:fill(.2),delta:fill(.08)}),base={nx,ny:nx,nz:nx,h,pad:12,hz,record:.4,sample:.002,top:'absorb',vmax:a,shot:{x:c,y:c,z:c},receivers:[{x:c+8*h,y:c+6*h,z:c+10*h},{x:c-9*h,y:c+9*h,z:c-4*h},{x:c+3*h,y:c-11*h,z:c+12*h}]};
const shoot=(t,g=base,r=rock())=>{const it=V.solve(V.compile(t),g,r);for(;;){const q=it.next();if(q.done)return q.value}};
function against(r,g,exact){let most=0;g.receivers.forEach((q,i)=>{const x=q.x-g.shot.x,y=q.y-g.shot.y,z=q.z-g.shot.z,R=Math.hypot(x,y,z);let e=0,s=0;for(let j=0;j<r.ns;j++){const u=exact(j*g.sample,x,y,z,R);e+=(u-r.traces[i*r.ns+j])**2;s+=u*u}most=Math.max(most,Math.sqrt(e/s))});return most}
const force=k=>(t,x,y,z,R)=>{const w=[x,y,z][k]/R,lo=R/a,hi=R/b;let n=0;for(let i=0;i<120;i++){const T=lo+(i+.5)*(hi-lo)/120;n+=T*wave(t-T)*(hi-lo)/120}return ((3*w*w-1)/R**3*n+w*w/(a*a*R)*wave(t-lo)+(1-w*w)/(b*b*R)*wave(t-hi))/4/Math.PI},I1=x=>{let t=x/2,s=t;for(let k=1;k<30;k++){t*=x*x/4/k/(k+1);s+=t}return s};
const jobs={
 acoustic:()=>against(shoot(text('acoustic')),base,(t,x,y,z,R)=>wave(t-R/a)/4/Math.PI/R),density:()=>against(shoot(text('density')),base,(t,x,y,z,R)=>wave(t-R/a)/4/Math.PI/R),
 drag:()=>against(shoot(text('drag')),base,(t,x,y,z,R)=>{const k=3,T=R/a;let u=Math.exp(-k*T)*wave(t-T)/4/Math.PI/R;const n=300,top=t+.2;if(top>T)for(let i=0;i<n;i++){const s=T+(i+.5)*(top-T)/n,q=Math.sqrt(s*s-T*T);u+=Math.exp(-k*s)*k/(4*Math.PI*a)*I1(k*q)/q*wave(t-s)*(top-T)/n}return u}),
 elastic:()=>against(shoot(text('elastic')),base,(t,x,y,z,R)=>z/R*(wave(t-R/a)/R/R+wave1(t-R/a)/a/R)/(4*Math.PI*a*a*rho)),
 pressure:()=>against(shoot(text('pressure'),{...base,top:'absorb'}),base,(t,x,y,z,R)=>rho*(a*a-4/3*b*b)*wave2(t-R/a)/(4*Math.PI*a**4*rho*R)),
 push:()=>against(shoot(text('push')),base,force(2)),cross:()=>against(shoot(text('cross')),base,force(1)),
 surface:()=>{const g={...base,top:'zero',shot:{x:c,y:c,z:60},receivers:[{x:c+10*h,y:c,z:105},{x:c+6*h,y:c-8*h,z:40}]},r=shoot(text('acoustic'),g);return against(r,g,(t,x,y,z,R)=>{const S=Math.hypot(x,y,z+120);return (wave(t-R/a)/R-wave(t-S/a)/S)/4/Math.PI})},
 // Single scattering is what two full shots differ by when the detail is weak.
 born:()=>{const r=rock();for(let i=0;i<nx;i++)for(let l=0;l<nx;l++)for(let j=32;j<36;j++)if(Math.hypot(i-26,l-20)<6)r.vp[(i*nx+l)*nx+j]=a*1.004;const g={...base,shot:{...base.shot,z:10*h},receivers:[{x:c+5*h,y:c,z:8*h},{x:c-6*h,y:c+4*h,z:6*h}]},s=shoot(text('born'),g,r),full=shoot('p.tt = vp^2*(dx(dx(p)) + dy(dy(p)) + dz(dz(p)) + source)',g,r),soft=shoot('v0 = smooth(vp, 300)\np.tt = v0^2*(dx(dx(p)) + dy(dy(p)) + dz(dz(p)) + source)',g,r);let e=0,n=0;for(let i=0;i<s.traces.length;i++){const u=full.traces[i]-soft.traces[i];e+=(u-s.traces[i])**2;n+=u*u}return Math.sqrt(e/n)}
};
if(!isMainThread){for(const k of workerData)parentPort.postMessage([k,jobs[k]()])}
else{
 // Speeds in any direction against the Christoffel equation with the stiffness written out by hand.
 const rocks={vp:3000,vs:1600,rho:2.3,epsilon:.2,delta:.08,pi:Math.PI},M=rocks.rho*rocks.vp**2,G=rocks.rho*rocks.vs**2,lam=M-2*G,P=(c11,c22,c33,c12,c13,c23,c44,c55,c66)=>n=>{const [x,y,z]=n,A=[[c11*x*x+c66*y*y+c55*z*z,(c12+c66)*x*y,(c13+c55)*x*z],[0,c66*x*x+c22*y*y+c44*z*z,(c23+c44)*y*z],[0,0,c55*x*x+c44*y*y+c33*z*z]];A[1][0]=A[0][1];A[2][0]=A[0][2];A[2][1]=A[1][2];return A.map(r=>r.map(v=>v/rocks.rho))},det=(A,v)=>{const B=A.map((r,i)=>r.map((q,j)=>(q-(i===j?v:0))/(M/rocks.rho)));return B[0][0]*(B[1][1]*B[2][2]-B[1][2]*B[2][1])-B[0][1]*(B[1][0]*B[2][2]-B[1][2]*B[2][0])+B[0][2]*(B[1][0]*B[2][1]-B[1][1]*B[2][0])};
 const e=.2,c11=M*(1+2*e),c66=G*(1+2*e),c13=Math.sqrt((M-G)*(M*1.16-G))-G,w=.15,s=.1,r=lam/M,stiff={evti:P(c11,c11,M,c11-2*c66,c13,c13,G,G,c66),fractures:P(M*(1-w),M*(1-w*r*r),M*(1-w*r*r),lam*(1-w),lam*(1-w),lam*(1-w*r),G,G*(1-s),G*(1-s))};
 for(const [id,A] of Object.entries(stiff))for(const t of [0,.3,.8,1.3,1.57])for(const f of [0,.5,1.1,1.57]){const q=X.speeds(V.compile(text(id)).meaning,rocks,t,f);assert.equal(q.list.length,3,id);assert(!q.grows);for(const v of q.list)assert(Math.abs(det(A([Math.sin(t)*Math.cos(f),Math.sin(t)*Math.sin(f),Math.cos(t)]),v*v))<2e-5,id+' '+t+' '+f+' '+v)}
 for(const t of [0,.4,.9,1.57])for(const f of [0,1]){const v=X.speeds(V.compile(text('vti')).meaning,rocks,t,f).list[0],S=Math.sin(t)**2,want=3000*Math.sqrt(.5+.2*S+.5*Math.sqrt((1+.4*S)**2-2*(.2-.08)*Math.sin(2*t)**2));assert(Math.abs(v-want)<1,'vti '+t)}
 assert.throws(()=>X.compile('p.tt = vp^2*(dx(dx(p)) + dy(dy(p)) + source)'),/Choose 3D/);assert.throws(()=>V.compile('p.tt = vp^2*(dx(dx(p*p)) + source)'),/linear/);assert.throws(()=>shoot('p.tt = -vp^2*(dx(dx(p)) + dy(dy(p)) + dz(dz(p)) + source)',{...base,nx:13,ny:13,nz:13,shot:{x:90,y:90,z:90},receivers:[{x:90,y:90,z:120}]},{vp:fill(a,13**3)}),/grow without limit/);
 const teams=[['elastic','acoustic'],['push','drag'],['cross','density'],['pressure','surface','born']],limit={acoustic:.006,density:.006,drag:.006,surface:.01,elastic:.02,pressure:.03,push:.03,cross:.03,born:.05},got={};
 await Promise.all(teams.map(l=>new Promise((ok,no)=>{const w=new Worker(new URL(import.meta.url),{workerData:l});w.on('message',([k,v])=>{got[k]=v});w.on('error',no);w.on('exit',ok)})));
 console.log(Object.entries(got).map(([k,v])=>k+' '+(100*v).toFixed(2)+' %').join(', '));for(const k in limit)assert(got[k]<limit[k],k+' '+got[k]);console.log('Equation volumes passed');
}

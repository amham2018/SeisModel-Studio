// Every ready equation against what it claims: exact waves, exact speeds from stiffness tensors, or separate runs.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {execFile} from 'node:child_process';
const q=createRequire(import.meta.url)('../src/equation-engine.js'),L=createRequire(import.meta.url)('../src/equation-library.js'),{sin,cos,sqrt,PI,exp,hypot,abs,max}=Math,only=process.argv[2],parts=['waves','loss','speeds','runs'];
if(!only){await Promise.all(parts.map(n=>new Promise((ok,no)=>execFile(process.execPath,[process.argv[1],n],(e,out,err)=>{process.stdout.write(out);e?no(Error(n+'\n'+err)):ok()}))));console.log('Equation library passed');process.exit(0)}
const get=id=>L.find(e=>e.id===id),compile=(id,f=t=>t)=>q.compile(f(get(id).text)),shoot=(c,g,r)=>{const it=q.solve(c,g,{...r});let v;while(!(v=it.next()).done);return v.value},off=(a,b)=>{let e=0,s=0;a.forEach((v,i)=>{e+=(v-b[i])**2;s+=b[i]**2});return sqrt(e/s)};
const nx=161,nz=101,h=10,F=12,V=2500,grid=f=>new Float32Array(nx*nz).map((_,k)=>f(k%nz,Math.floor(k/nz))),base={nx,nz,h,pad:20,hz:F,record:.7,sample:.004,top:'absorb',vmax:3200,shot:{x:503,z:404},receivers:[{x:1100,z:404},{x:800,z:804},{x:203,z:304}]};
const ricker=t=>{const y=(PI*F*t)**2;return (1-2*y)*exp(-y)},seen=[],report=(id,e,limit)=>{console.log(id.padEnd(14)+(100*e).toFixed(2)+' %');assert(e<limit,id+' '+e);seen.push(id)},each=(id,r,f,limit)=>report(id,max(...base.receivers.map((a,i)=>off(r.traces.subarray(i*r.ns,(i+1)*r.ns),Float64Array.from({length:r.ns},(_,j)=>f(a.x-503,a.z-404,j*.004,a))))),limit);
// Sum over the past of the source: w(delay) times 1/sqrt(delay^2 - R^2/v^2) over 2 pi, for a wave with speed v.
const past=(R,t,w=()=>1,v=V)=>{const t0=R/v,T=t+2/F-t0;if(T<=0)return 0;const n=1200,Y=sqrt(T);let u=0;for(let i=0;i<n;i++){const y=(i+.5)*Y/n,d=t0+y*y;u+=2*ricker(t-d)*w(d)/sqrt(d+t0)}return u*Y/n/(2*PI)};
const flat={vp:grid(()=>V),vs:grid(()=>V),rho:grid(()=>2.2)};
if(only==='waves'){
 each('acoustic',shoot(compile('acoustic'),{...base,top:'zero'},flat),(x,z,t,a)=>past(hypot(x,z),t)-past(hypot(x,a.z+404),t),.005);
 each('quietrock',shoot(compile('quietrock'),base,flat),(x,z,t)=>past(hypot(x,z),t),.005);
 {// A step in velocity of 40 % at normal incidence sends back far less than with constant density.
  const step={vp:grid(k=>k>60?3500:2500),rho:grid(()=>2)},g={...base,receivers:[{x:503,z:300}]},echo=id=>{const c=compile(id),a=shoot(c,g,step).traces,b=shoot(c,g,{vp:grid(()=>2500),rho:grid(()=>2)}).traces;return max(...a.map((v,i)=>abs(v-b[i])))};const r=echo('quietrock')/echo('acoustic');console.log('echo of quiet rock',r.toFixed(3));assert(r<.2)}
 each('dipole',shoot(compile('dipole'),{...base,receivers:base.receivers.map((a,i)=>i?a:{x:1100,z:704})},flat),(x,z,t,a)=>{if(a===base.receivers[0])z=300;return 20*(past(hypot(x,z+1),t)-past(hypot(x,z-1),t))/2},.01);
 // Water flows 100 m/s: what arrives after a delay started that much further upstream.
 each('current',shoot(compile('current'),base,flat),(x,z,t)=>{const U=100,b=V*V-U*U,t0=(-x*U+sqrt(x*x*U*U+b*(x*x+z*z)))/b,T=t+2/F-t0;if(T<=0)return 0;let u=0;const n=1500,Y=sqrt(T);for(let i=0;i<n;i++){const y=(i+.5)*Y/n,d=t0+y*y,s=(V*V*d*d-(x-U*d)**2-z*z)/(y*y);u+=2*ricker(t-d)*V/sqrt(max(1e-9,s))}return u*Y/n/(2*PI)},.02);
 each('oblique',shoot(compile('oblique'),base,flat),(x,z,t)=>{const R=hypot(x,z);return past(R,t,d=>cos(2*PI/1500*sqrt(max(0,(V*d)**2-R*R))))},.01);
 each('ellipse',shoot(compile('ellipse'),base,flat),(x,z,t)=>past(hypot(x/sqrt(1.3),z),t)/sqrt(1.3),.01);
 each('drag',shoot(compile('drag'),base,flat),(x,z,t)=>{const R=hypot(x,z);return past(R,t,d=>exp(-d)*Math.cosh(sqrt(max(0,d*d-(R/V)**2))))},.01);
 each('sh',shoot(compile('sh'),base,flat),(x,z,t)=>past(hypot(x,z),t),.005);each('love',shoot(compile('love'),{...base,top:'even'},flat),(x,z,t,a)=>past(hypot(x,z),t)+past(hypot(x,a.z+404),t),.005);
 {// Love waves: slow ground of 100 m over fast rock. The speed at one frequency solves tan(k b h) = m2 g / (m1 b).
  const n=401,m=61,H=5,b1=800,b2=1600,r={vs:new Float32Array(n*m).map((_,k)=>k%m<20?b1:k%m===20?(b1+b2)/2:b2),rho:new Float32Array(n*m).fill(2)},g={nx:n,nz:m,h:H,pad:30,hz:4,record:2,sample:.004,top:'even',vmax:b2,shot:{x:200,z:50},receivers:Array.from({length:21},(_,i)=>({x:1000+40*i,z:0}))},w=shoot(compile('love'),g,r),f=4,o=2*PI*f;
  const sum=(c)=>{let a=0,b=0;for(let i=0;i<21;i++){let u=0,v=0;for(let j=0;j<w.ns;j++){u+=w.traces[i*w.ns+j]*cos(o*j*.004);v-=w.traces[i*w.ns+j]*sin(o*j*.004)}const s=hypot(u,v),p=o*40*i/c;a+=(u*cos(p)-v*sin(p))/s;b+=(u*sin(p)+v*cos(p))/s}return hypot(a,b)};let best=0,c=0;for(let v=b1;v<b2;v+=2){const s=sum(v);if(s>best){best=s;c=v}}
  let lo=b1+.01,hi=b2-.01;for(let i=0;i<60;i++){const v=(lo+hi)/2,k=o/v,p=sqrt(v*v/b1/b1-1),y=sqrt(1-v*v/b2/b2),a=k*p*100;(a>PI/2||Math.tan(a)>4*y/p)?hi=v:lo=v}console.log('Love wave at 4 Hz',c,'m/s, exact',lo.toFixed(0));assert(abs(c/lo-1)<.02)}
}
if(only==='loss'){
 // Line source with a complex stiffness M(w), from K0(z) with z = i w R / sqrt(M).
 const mul=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]],div=(a,b)=>{const s=b[0]**2+b[1]**2;return [(a[0]*b[0]+a[1]*b[1])/s,(a[1]*b[0]-a[0]*b[1])/s]},root=a=>{const r=sqrt(hypot(...a)),p=Math.atan2(a[1],a[0])/2;return [r*cos(p),r*sin(p)]};
 const K0=z=>{const r=hypot(...z),p=Math.atan2(z[1],z[0]),e=[cos(p),-sin(p)],Y=6/sqrt(r),n=400;let u=[0,0];for(let i=0;i<n;i++){const y=(i+.5)*Y/n,g=exp(-r*y*y),d=div([g,0],root([e[0]*y*y+2,e[1]*y*y]));u=[u[0]+d[0],u[1]+d[1]]}const s=2*Y/n,f=exp(-z[0]);return mul(mul([f*cos(z[1]),-f*sin(z[1])],[cos(p/2),-sin(p/2)]),[u[0]*s,u[1]*s])};
 const lossy=(R,M,feed=()=>[1,0])=>{const n=1024,T=n*.004,a=new Float64Array(n);for(let k=1;k<200;k++){const w=2*PI*k/T,z=div([0,w*R],root(M(w))),s=2/(sqrt(PI)*F)*(k/T/F)**2*exp(-((k/T/F)**2)),g=mul(K0(z),feed(w));for(let j=0;j<n;j++)a[j]+=2/T*s*(g[0]*cos(w*j*.004)-g[1]*sin(w*j*.004))/(2*PI)}return a};
 const test=(id,M,limit,feed)=>{const all=base.receivers.map(a=>lossy(hypot(a.x-503,a.z-404),M,feed));each(id,shoot(compile(id),{...base,hz:F},flat),(x,z,t,a)=>all[base.receivers.indexOf(a)][Math.round(t/.004)],limit)};
 const memory=(M,parts)=>w=>{let a=[...M];for(const [s,T] of parts){const d=div([s,0],[1,w*T]);a=[a[0]-d[0],a[1]-d[1]]}return a},Q=(M,f)=>{const m=M(2*PI*f);return m[0]/m[1]};
 {const none=lossy(600,()=>[V*V,0]);let e=0;for(let j=0;j<176;j++)e=max(e,abs(none[j]-past(600,j*.004)));assert(e<2e-4,'the exact line source '+e)}
 test('loss',w=>[V*V,V*V*w*.0004],.02,w=>div([1,0],[1,w*.0004]));
 {const t=2/1600*(1+sqrt(1601)),v=V*V/(1+t/2),M=memory([v*(1+t),0],[[v*t,1/(2*PI*F)]]);console.log('Q at the peak',Q(M,F).toFixed(1));assert(abs(Q(M,F)/40-1)<.01);test('q',M,.02)}
 {const t=1.55/40,v=V*V/(1+t),M=memory([v*(1+2*t),0],[[v*t,1/(2*PI*F*.4)],[v*t,1/(2*PI*F*2.5)]]),all=[.4,.6,.8,1,1.4,2,2.5].map(k=>Q(M,F*k));console.log('Q over the band',all.map(v=>v.toFixed(0)).join(' '));assert(all.every(v=>abs(v/40-1)<.15));test('qwide',M,.02)}
}
if(only==='speeds'){
 // Christoffel’s equation for a full tensor, as 6 by 6 stiffness. The line is x, depth is z, the wave stays in that plane.
 const pair=[[0,5,4],[5,1,3],[4,3,2]],rock={vp:3000,vs:1650,rho:2.3,epsilon:.2,delta:.08,dip:.35,x:9e5,z:750,xs:0,zs:0,hz:10},m=rock.rho*rock.vp**2,mu=rock.rho*rock.vs**2,lam=m-2*mu;
 const eigen=M=>{const n=M.length,a=M.map(r=>[...r]);for(let s=0;s<40;s++)for(let p=0;p<n;p++)for(let r=p+1;r<n;r++){if(abs(a[p][r])<1e-9)continue;const t=.5*Math.atan2(2*a[p][r],a[r][r]-a[p][p]),c=cos(t),d=sin(t);for(let k=0;k<n;k++)[a[k][p],a[k][r]]=[c*a[k][p]-d*a[k][r],d*a[k][p]+c*a[k][r]];for(let k=0;k<n;k++)[a[p][k],a[r][k]]=[c*a[p][k]-d*a[r][k],d*a[p][k]+c*a[r][k]]}return a.map((r,i)=>r[i]).sort((x,y)=>y-x)};
 const exact=(C,a,keep=[0,2])=>{const n=[sin(a),0,cos(a)],G=[0,1,2].map(i=>[0,1,2].map(k=>{let s=0;for(let j=0;j<3;j++)for(let l=0;l<3;l++)s+=C[pair[i][j]][pair[k][l]]*n[j]*n[l];return s/rock.rho}));return eigen(keep.map(i=>keep.map(j=>G[i][j]))).map(v=>sqrt(max(0,v)))};
 const turn=(C,R)=>{const D=Array.from({length:6},()=>Array(6).fill(0)),of=[[0,0],[1,1],[2,2],[1,2],[0,2],[0,1]];for(let I=0;I<6;I++)for(let J=0;J<6;J++){let s=0;for(let a=0;a<3;a++)for(let b=0;b<3;b++)for(let c=0;c<3;c++)for(let d=0;d<3;d++)s+=R[of[I][0]][a]*R[of[I][1]][b]*R[of[J][0]][c]*R[of[J][1]][d]*C[pair[a][b]][pair[c][d]];D[I][J]=s}return D};
 const make=(a,b,c,d,e,f,g,h,k)=>[[a,b,c,0,0,0],[b,d,e,0,0,0],[c,e,f,0,0,0],[0,0,0,g,0,0],[0,0,0,0,h,0],[0,0,0,0,0,k]],iso=make(m,lam,lam,m,lam,m,mu,mu,mu),vti=(e,d,vs=rock.vs,g=0)=>{const c33=m,c55=rock.rho*vs*vs,c66=c55*(1+2*g),c11=c33*(1+2*e),c13=sqrt((c33-c55)**2+2*d*c33*(c33-c55))-c55;return make(c11,c11-2*c66,c13,c11,c13,c33,c55,c55,c66)};
 const inverse=C=>{const n=6,A=C.map((r,i)=>[...r,...r.map((_,j)=>+(i===j))]);for(let i=0;i<n;i++){let p=i;for(let k=i;k<n;k++)if(abs(A[k][i])>abs(A[p][i]))p=k;[A[i],A[p]]=[A[p],A[i]];const d=A[i][i];A[i]=A[i].map(v=>v/d);for(let k=0;k<n;k++)if(k!==i){const f=A[k][i];A[k]=A[k].map((v,j)=>v-f*A[i][j])}}return A.map(r=>r.slice(n))};
 // Fractures with their normal along x add compliance: linear slip.
 const slip=(dn,dt)=>{const S=inverse(iso);S[0][0]+=dn/(1-dn)/m;S[4][4]+=dt/(1-dt)/mu;S[5][5]+=dt/(1-dt)/mu;return inverse(S)};
 const angles=[0,.3,.7,1.1,1.5,-.4,-1.2],check=(id,f,limit=2e-3,r=rock)=>{const c=compile(id).meaning;let e=0;for(const a of angles){const x=q.speeds(c,r,a);assert(!x.grows,id);const w=f(a);assert(x.list.length>=w.length,id+' has '+x.list);w.forEach((v,i)=>{e=max(e,abs(x.list[i]/v-1))})}report(id,e,limit)};
 const p=(C,k=1)=>a=>exact(C,a).slice(0,k);
 check('fluidmotion',()=>[3000]);for(const id of ['vti','vtiquiet','vtizhou'])check(id,p(vti(.2,.1,0)));for(const id of ['vtiearth','vtidense'])check(id,p(vti(.2,.08,0)));check('vtifletcher',p(vti(.2,.1,1500),2));
 // Beds that deepen along x: their normal leans towards smaller x.
 {const lean=t=>[[cos(t),0,-sin(t)],[0,1,0],[sin(t),0,cos(t)]];check('ttidip',p(turn(vti(.2,.1,0),lean(.35))));check('ttidense',p(turn(vti(.2,.08,0),lean(.35))));check('ettiearth',p(turn(vti(.2,.08),lean(.35)),2));check('tti',p(turn(vti(.2,.1,0),lean(-.5))));check('etti',p(turn(vti(.2,.1),lean(-.4)),2))}
 for(const id of ['elastic','pressure','ponly','sonly','vibrator','shaker','quake','leaningquake','crack','ekelvin'])check(id,p(iso,2));check('evti',p(vti(.2,.1),2));check('evtiearth',p(vti(.2,.08),2));check('fractured',p(slip(.2,.15),2));check('stiffness',p(make(1.3*m,0,.45*m,m,0,m,.25*m,.25*m,m),2));check('shvti',a=>exact(vti(0,0,rock.vs,.2),a,[1]));
 {const t=.6,R=[[cos(t),-sin(t),0],[sin(t),cos(t),0],[0,0,1]];check('splitting',a=>exact(turn(slip(.15,.25),R),a,[0,1,2]))}
 {// Backus’ mean of two layers, from their own stiffnesses
  const A=[m,lam,mu],B=A.map(v=>v/2),w=[.6,.4],mean=f=>w[0]*f(...A)+w[1]*f(...B),c33=1/mean(M=>1/M),r=mean((M,l)=>l/M),c11=mean((M,l,u)=>4*u*(l+u)/M)+r*r*c33,c55=1/mean((M,l,u)=>1/u);check('layers',p(make(c11,0,r*c33,c11,0,c33,c55,c55,c55),2))}
 {const a=2/60,b=2/30;check('eq',()=>[3000*sqrt((1+a)/(1+a/2)),1650*sqrt((1+b)/(1+b/2))]);check('qlayers',()=>{const t=2*.062;return [3000*sqrt((1+t)/(1+t/2))]})}
 // Biot: two P waves from a 2 by 2 problem, S from the mass that the frame carries. The mean of many rocks stays real.
 const biot=r=>{const G=37e6,W=2.25e6,f=max(.05,Math.min(.35,(2.65-r.rho)/1.65)),u=r.rho*r.vs**2,wet=r.rho*r.vp**2-4/3*u,k=max(.2*wet,Math.min(.95*(1-f)*G,(wet*(f*G/W+1-f)-G)/(f*G/W+wet/G-1-f))),A=1-k/G,M=1/((A-f)/G+f/W),H=k+4/3*u+A*A*M,n=2/f,D=r.rho*n-1,a=(n*H-A*M)/D,b=(n*A*M-M)/D,c=(r.rho*A*M-H)/D,d=(r.rho*M-A*M)/D,t=(a+d)/2,s=sqrt(t*t-(a*d-b*c));return [sqrt(t+s),...[sqrt(u*n/D),sqrt(t-s)].sort((x,y)=>y-x)]};
 for(const r of [{vp:3000,vs:1650,rho:2.3},{vp:2200,vs:900,rho:2.05},{vp:4200,vs:2400,rho:2.55},{vp:5200,vs:3000,rho:2.6}]){check('biot',()=>biot(r),2e-3,{...rock,...r});check('biotdrag',()=>biot(r),2e-3,{...rock,...r})}
 {// Without the drag and with a tight frame the fast wave keeps the speed of the earth.
  assert(abs(biot({vp:3000,vs:1650,rho:2.3})[0]/3000-1)<.01)}
}
if(only==='runs'){
 const layers={vp:grid(k=>k>60?2800:2500),rho:grid(k=>k>60?2.5:2.2)},weak=(s=1)=>({vp:grid(k=>2500*(1+s*(k>60?.004:0)))}),g={...base,receivers:[{x:503,z:300},{x:900,z:300}]},all=(id,r,f)=>shoot(compile(id,f),g,r).traces,less=(a,b)=>a.map((v,i)=>v-b[i]),calm=r=>({...r,vp:Float32Array.from(smooth(r.vp))}),flat=t=>t.replace(/smooth\(vp, 300\)/g,'vp');
 // The bell of smooth(vp, 300): its half height is 300 m wide.
 function smooth(v){const s=300/h/2.355,b=new Float64Array(nx*nz);for(let j=0;j<nz;j++){let u=0,t=0;for(let k=-39;k<=39;k++){const w=exp(-.5*(k/s)**2);u+=w*v[Math.max(0,Math.min(nz-1,j+k))];t+=w}for(let i=0;i<nx;i++)b[i*nz+j]=u/t}return b}
 report('scattered',off(all('scattered',layers),less(all('acoustic',layers),all('acoustic',calm(layers)))),.01);
 report('bydensity',off(all('bydensity',layers),all('density',calm(layers))),.002);
 report('shaleerror',off(all('shaleerror',layers),less(all('vtiquiet',layers),all('acoustic',layers))),.001);
 {const one={...layers,rho:grid(()=>2)},t=x=>x.replace('t = 2/Q^2*(1 + sqrt(1 + Q^2))','t = 2/Q');report('losserror',off(all('losserror',one),less(all('q',one,t),all('acoustic',one))),.03)}
 {const deep=x=>x.replace('deep   = 1800','deep   = 700'),lens=grid((k,i)=>2500*(1-.06*exp(-(((i*h-503)/600)**2)-((k*h-700)/60)**2)));report('timelapse',off(all('timelapse',{vp:grid(()=>2500)},deep),less(all('acoustic',{vp:lens}),all('acoustic',{vp:grid(()=>2500)}))),.015)}
 // Weak contrasts: the first order alone, and the second order as the mean of two earths of opposite sign.
 report('born',off(all('born',weak()),less(all('acoustic',weak()),all('acoustic',calm(weak())))),.03);
 {const fix='sqrt(6250000)',c=.03,to=s=>({vp:grid(k=>2500*sqrt(1+s*(k>60?c:0)))}),v=t=>t.replace('smooth(vp, 300)',fix),none=all('acoustic',to(0)),a=all('acoustic',to(1)),b=all('acoustic',to(-1));report('born2',off(all('born2',to(1),v),a.map((x,i)=>(x+b[i])/2-none[i])),.06)}
}
const want={waves:e=>e.test==='wave'&&!['loss','q','qwide'].includes(e.id),loss:e=>['loss','q','qwide'].includes(e.id),speeds:e=>e.test==='speed',runs:e=>e.test==='parts'}[only];for(const e of L.filter(want))assert(seen.includes(e.id),e.id+' was not checked');for(const e of L)assert(['code','wave','speed','parts'].includes(e.test),e.id);

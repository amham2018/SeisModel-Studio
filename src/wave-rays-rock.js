// VTI and TTI rock for the ray-based gathers. A rock is an array [vp, vs, density, epsilon, delta, dip] with exact
// phase velocities (Thomsen, 1986; Tsvankin, 1996). With vs = 0 they are those of the acoustic solver for anisotropic models.
// Angles are measured from straight down, so a direction is (sin, cos). The symmetry axis points along minus dip.

// Phase velocity over its axis value, and its slopes with angle, epsilon, delta and vs/vp. The angle is taken from the axis.
const rayShapeOut=new Float64Array(5);
function rayShape(e,d,k,angle,shear,out=rayShapeOut){
 const s=Math.sin(angle)**2,y=s*(1-s),f=1-k*k,a=f+2*e*s,M=Math.sqrt(Math.max(1e-24,a*a-8*f*(e-d)*y)),w=shear?-.5:.5,two=Math.sin(2*angle);
 const X=Math.max(1e-6,1+e*s-f/2+w*M),c=Math.sqrt(X),q=.5/c/(shear?k:1);
 out[0]=c/(shear?k:1);out[1]=q*two*(e+w*(2*a*e-4*f*(e-d)*(1-2*s))/M);out[2]=q*(s+w*(2*a*s-4*f*y)/M);out[3]=q*w*4*f*y/M;
 out[4]=q*(-.5+w*(a-4*(e-d)*y)/M)*-2*k-(shear?out[0]/k:0);return out;
}
// Vertical slowness against horizontal slowness for axis velocity 1. With p = top·sin(ψ) the closed curve becomes a smooth
// periodic function of ψ, and its symmetry leaves odd harmonics only. up selects the half that travels upwards.
const rayCurves=new Map();
function rayCurve(e,d,dip,k,shear){
 const key=[e,d,dip,k,shear].join();let curve=rayCurves.get(key);if(curve)return curve;
 const at=a=>{const [c,g]=rayShape(e,d,k,a+dip,shear);return [Math.sin(a)/c,Math.cos(a)/c,(c*Math.cos(a)-g*Math.sin(a))/(c*c)];};
 let far=0,best=0;for(let i=0;i<180;i++){const a=i*Math.PI/180,[p]=at(a);if(p>best){best=p;far=a;}}
 let lo=far-.02,hi=far+.02;for(let i=0;i<50;i++){const m=(lo+hi)/2;if(at(m)[2]>0)lo=m;else hi=m;}far=(lo+hi)/2;const top=at(far)[0];
 // Phase angles from the turning point down and round to the opposite one.
 const N=shear?80:48,n=360,line=Array.from({length:n+1},(_,i)=>at(far-Math.PI*i/n)),deep=new Float64Array(N);
 for(let j=0;j<N;j++){
  const want=top*Math.cos(Math.PI*j/N);let found=-Infinity;if(!j)found=at(far)[1];
  else for(let i=0;i<n;i++)if((line[i][0]-want)*(line[i+1][0]-want)<=0){let a=far-Math.PI*i/n,b=a-Math.PI/n;const s=Math.sign(line[i][0]-want)||1;for(let l=0;l<44;l++){const m=(a+b)/2;if((at(m)[0]-want)*s>0)a=m;else b=m;}found=Math.max(found,at((a+b)/2)[1]);}
  deep[j]=found;
 }
 // ψ = π/2 − πj/N on the lower half. The upper half has the opposite sign.
 const H=shear?20:12,A=new Float64Array(H),B=new Float64Array(H);
 for(let h=0;h<H;h++){const m=2*h+1;for(let j=0;j<N;j++){const u=Math.PI/2-Math.PI*j/N;A[h]+=2/N*deep[j]*Math.cos(m*u);B[h]+=2/N*deep[j]*Math.sin(m*u);}}
 rayCurves.set(key,curve={top,A,B});if(rayCurves.size>20000)rayCurves.clear();return curve;
}
// out: slowness along travel, distance and its slope against p per unit of depth, all for velocity v. False beyond critical.
function rayCross(curve,v,p,up,out){
 const S=p*v/curve.top;if(!(Math.abs(S)<1-1e-13))return false;
 const C=Math.sqrt(1-S*S),{A,B}=curve,c2=2*(C*C-S*S),s2=C*C-S*S;let c=C,s=S,cp=C,sp=-S,f=0,g=0,h=0;const flip=up?-1:1;
 for(let i=0,m=1;i<A.length;i++,m+=2){
  // The other half of the curve is ψ → π − ψ, where odd cosines change sign.
  const a=flip*A[i],b=B[i];f+=a*c+b*s;g+=m*(b*c-a*s);h-=m*m*(a*c+b*s);
  const cn=c2*c-cp,sn=c2*s-sp;cp=c;sp=s;c=cn;s=sn;
 }
 // Slope against p from the one against ψ.
 const w=v/curve.top;out[0]=flip*f/v;out[1]=-flip*g*w/C/v;out[2]=-flip*(h/C+g*S/(C*C))*w*w/C/v;return true;
}
function rayRockCurve(r,shear){return rayCurve(r[3]||0,r[4]||0,r[5]||0,r[1]/r[0],shear);}
function rayBent(r){return !!(r[3]||r[4]);}

// In-plane stiffness [c11, c13, c15, c33, c35, c55], turned by the dip.
function rayStiffness([v,s,rho,e=0,d=0,dip=0]){
 const c33=rho*v*v,c55=rho*s*s,c11=c33*(1+2*e),c13=Math.sqrt(Math.max(0,(c33-c55)*(c33*(1+2*d)-c55)))-c55;if(!dip)return [c11,c13,0,c33,0,c55];
 const R=[[Math.cos(dip),-Math.sin(dip)],[Math.sin(dip),Math.cos(dip)]],base=(i,j,k,l)=>i===j&&k===l?i===k?i?c33:c11:c13:i!==j&&k!==l?c55:0;
 const turn=(i,j,k,l)=>{let t=0;for(let a=0;a<2;a++)for(let b=0;b<2;b++)for(let c=0;c<2;c++)for(let d=0;d<2;d++)t+=R[i][a]*R[j][b]*R[k][c]*R[l][d]*base(a,b,c,d);return t;};
 return [turn(0,0,0,0),turn(0,0,1,1),turn(0,0,0,1),turn(1,1,1,1),turn(1,1,0,1),turn(0,1,0,1)];
}
const rayMul=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]],rayAdd=(...l)=>[l.reduce((t,a)=>t+a[0],0),l.reduce((t,a)=>t+a[1],0)],rayTimes=(a,f)=>[a[0]*f,a[1]*f],rayOver=(a,b)=>{const m=b[0]*b[0]+b[1]*b[1];return [(a[0]*b[0]+a[1]*b[1])/m,(a[1]*b[0]-a[0]*b[1])/m];};
// One plane wave with slowness p, s: unit displacement x, z, stresses zz, xz, xx and the flux through a level plane.
function rayWave(c,rho,p,s,shear){
 const [c11,c13,c15,c33,c35,c55]=c,ss=rayMul(s,s),a=rayAdd([c11*p*p-rho,0],rayTimes(s,2*c15*p),rayTimes(ss,c55)),b=rayAdd([c15*p*p,0],rayTimes(s,(c13+c55)*p),rayTimes(ss,c35)),d=rayAdd([c55*p*p-rho,0],rayTimes(s,2*c35*p),rayTimes(ss,c33));
 const size=(x,y)=>Math.hypot(...x,...y);let x,z;if(size(a,b)>size(b,d)){x=rayTimes(b,-1);z=a;}else{x=d;z=rayTimes(b,-1);}
 let n=size(x,z);if(!n){x=shear?rayTimes(s,-1):[p,0];z=shear?[p,0]:s;n=size(x,z);}x=rayTimes(x,1/n);z=rayTimes(z,1/n);
 // P moves with its travel direction. S moves to the side that rayCoefficients uses.
 const way=shear?x[0]*-s[0]+x[1]*-s[1]+z[0]*p:x[0]*p+z[0]*s[0]+z[1]*s[1];if(way<0){x=rayTimes(x,-1);z=rayTimes(z,-1);}
 const xx=rayTimes(x,p),zz=rayMul(z,s),xz=rayAdd(rayMul(x,s),rayTimes(z,p)),stress=(f,g,h)=>rayAdd(rayTimes(xx,f),rayTimes(zz,g),rayTimes(xz,h)),t=stress(c13,c33,c35),q=stress(c15,c35,c55);
 return {s,x,z,zz:t,xz:q,xx:stress(c11,c13,c15),flux:(t[0]*z[0]+t[1]*z[1]+q[0]*x[0]+q[1]*x[1])/rho};
}
// P and S waves leaving a level interface downwards and upwards, also beyond critical where they decay.
function rayWaves(rock,p,seed=null){
 const [v,s,rho]=rock,c=rayStiffness(rock);
 if(!rayBent(rock)){const root=u=>{const h=1/(u*u)-p*p;return h>=0?[Math.sqrt(h),0]:[0,Math.sqrt(-h)];},P=root(v),S=s?root(s):null;return [1,-1].map(d=>[rayWave(c,rho,p,rayTimes(P,d),false),S&&rayWave(c,rho,p,rayTimes(S,d),true)]);}
 const [c11,c13,c15,c33,c35,c55]=c,q=p*p,A=[c11*q-rho,2*c15*p,c55],B=[c15*q,(c13+c55)*p,c35],D=[c55*q-rho,2*c35*p,c33],poly=[0,0,0,0,0];
 for(let i=0;i<3;i++)for(let j=0;j<3;j++)poly[i+j]+=A[i]*D[j]-B[i]*B[j];
 // Work in slowness units of 1/v.
 for(let i=0;i<5;i++)poly[i]/=v**i*rho*rho;while(Math.abs(poly.at(-1))<1e-9)poly.pop();
 const n=poly.length-1,lead=poly[n],a=poly.map(x=>x/lead),reach=1+Math.max(...a.slice(0,n).map(Math.abs)),radius=Math.min(reach,Math.max(1,Math.abs(a[0])**(1/n)));
 // All roots at once (Durand and Kerner). Those of a nearby slowness are a good start. The small shift lets real roots part.
 let x,y;if(seed?.n===n){x=seed.x;y=seed.y;for(let i=0;i<n;i++){x[i]+=1e-5*(i+1);y[i]+=i%2?1e-4:-1e-4;}}else{x=Float64Array.from({length:n},(_,i)=>radius*Math.cos(2*Math.PI*i/n+.4));y=Float64Array.from({length:n},(_,i)=>radius*Math.sin(2*Math.PI*i/n+.4));}
 for(let t=0;t<200;t++){
  let move=0;
  for(let i=0;i<n;i++){
   const u=x[i],w=y[i];let fr=1,fi=0,gr=1,gi=0;for(let k=n-1;k>=0;k--){const r=fr*u-fi*w+a[k];fi=fr*w+fi*u;fr=r;}
   for(let k=0;k<n;k++)if(k!==i){const c=u-x[k],d=w-y[k],r=gr*c-gi*d;gi=gr*d+gi*c;gr=r;}
   const m=gr*gr+gi*gi||1e-24,dr=(fr*gr+fi*gi)/m,di=(fi*gr-fr*gi)/m;x[i]=u-dr;y[i]=w-di;move=Math.max(move,(Math.abs(dr)+Math.abs(di))/(1+Math.abs(u)+Math.abs(w)));
  }
  if(move<1e-14)break;
 }
 if(seed)Object.assign(seed,{n,x,y});const z=Array.from({length:n},(_,i)=>[x[i],y[i]]);
 const middle=z.reduce((t,x)=>t+x[0],0)/n,all=z.map(x=>{const real=Math.abs(x[1])<1e-7*(1+Math.abs(x[0])),s=real?[x[0]/v,0]:[x[0]/v,x[1]/v],w=rayWave(c,rho,p,s,false);return {s,real,down:real?w.flux>0:x[1]>0,far:Math.abs(x[0]-middle),fall:Math.abs(x[1])};});
 return [true,false].map(down=>{
  // P has the smaller slowness, or decays faster.
  const l=all.filter(w=>w.down===down).sort((a,b)=>a.real!==b.real?a.real-b.real:a.real?a.far-b.far:b.fall-a.fall);
  return [0,1].map(i=>l[i]&&(s||!i)?rayWave(c,rho,p,l[i].s,i===1):null);
 });
}
function raySolve(m){
 const n=m.length;for(let j=0;j<n;j++){let q=j;for(let i=j+1;i<n;i++)if(Math.hypot(...m[i][j])>Math.hypot(...m[q][j]))q=i;[m[j],m[q]]=[m[q],m[j]];const v=m[j][j];if(Math.hypot(...v)<1e-12)return null;for(let l=j;l<=n;l++)m[j][l]=rayOver(m[j][l],v);for(let i=0;i<n;i++)if(i!==j){const f=m[i][j];if(f[0]||f[1])for(let l=j;l<=n;l++)m[i][l]=rayAdd(m[i][l],rayTimes(rayMul(f,m[j][l]),-1));}}
 return m.map(r=>r[n]);
}
// Single scattering by a small change of density and stiffness.
function rayBorn(A,B,p,seed){
 const [[down],[P,S]]=rayWaves(A,p,seed);if(!down||!P||down.s[1])return [0,0,0,0];
 const a=rayStiffness(A),b=rayStiffness(B),d=b.map((x,i)=>x-a[i]),dr=B[2]-A[2],strain=w=>[p*w.x[0],w.s[0]*w.z[0],w.s[0]*w.x[0]+p*w.z[0]],E=strain(down),rho=A[2];
 return [P,S].flatMap(w=>{if(!w||w.s[1])return [0,0];const F=strain(w),work=d[0]*E[0]*F[0]+d[1]*(E[0]*F[1]+E[1]*F[0])+d[2]*(E[0]*F[2]+E[2]*F[0])+d[3]*E[1]*F[1]+d[4]*(E[1]*F[2]+E[2]*F[1])+d[5]*E[2]*F[2];return [-(dr*(down.x[0]*w.x[0]+down.z[0]*w.z[0])-work)/(2*rho*Math.sqrt(Math.max(1e-30,-down.flux*w.flux))*(down.s[0]-w.s[0])),0];});
}
// PP and PS coefficients in units of energy flux, with the interface level and p along x.
// weak takes the average of single scattering from both sides, for media with thousands of small contrasts.
function rayRockCoefficients(A,B,p,weak=false,seeds=[null,null]){
 if(weak){const a=rayBorn(A,B,p,seeds[0]),b=rayBorn(B,A,p,seeds[1]);return a.map((v,i)=>(v-b[i])/2);}
 const none=[0,0,0,0],[[down],[P,S]]=rayWaves(A,p,seeds[0]),unit=1/(A[2]*A[0]);if(!down||!P||Math.abs(down.s[1])>0)return none;
 const share=w=>Math.sqrt(Math.max(0,-w.flux/down.flux));

 if(!A[1]&&!B[1]){
  const [[T]]=rayWaves(B,p,seeds[1]);if(!T)return none;const z=w=>rayOver(w.zz,w.z),a=z(down),b=z(T),r=rayOver(rayAdd(b,rayTimes(a,-1)),rayAdd(b,a));return [r[0],r[1],0,0];
 }
 // Water carries a vanishing S wave, which lets rock slide along it.
 const solid=r=>r[1]?r:[r[0],1e-4*r[0],...r.slice(2)],[[I],[p1,s1]]=A[1]?[[down],[P,S]]:rayWaves(solid(A),p),[[p2,s2]]=rayWaves(solid(B),p,seeds[1]);if(!p1||!s1||!p2||!s2)return none;
 const row=(k,f)=>[p1,s1,p2,s2].map((w,i)=>rayTimes(w[k],i<2?f:-f)).concat([rayTimes(I[k],-f)]),x=raySolve([row('x',1),row('z',1),row('zz',unit),row('xz',unit)]);if(!x)return none;
 return [...rayTimes(x[0],share(p1)),...(A[1]?rayTimes(x[1],share(s1)):[0,0])];
}
// Counterpart of raySurface for anisotropic rock: pressure in the water, vertical and horizontal motion.
function rayRockSurface(water,rock,p,from){
 const [[P,S],[U,V]]=rayWaves(rock,p),zero=[0,0],unit=1/(rock[2]*rock[0]),rockWave=from==='P'?U:from==='S'?V:null,none={x:zero,z:zero,zz:zero,xz:zero},[[W],[X]]=water?rayWaves([water[0],0,water[2]],p):[[none],[none]],wet=from==='water'?W:null;
 if(rockWave&&Math.abs(rockWave.s[1])>0||!P||!S)return [zero,zero,zero];
 const row=(k,f)=>[rayTimes(P[k],f),rayTimes(S[k],f),rayTimes(X[k],-f),rayAdd(wet?rayTimes(wet[k],f):zero,rockWave?rayTimes(rockWave[k],-f):zero)],m=[water?row('z',1):[zero,zero,[1,0],zero],row('zz',unit),row('xz',unit).map((v,i)=>i===2||wet&&i===3?zero:v)],x=raySolve(m);if(!x)return [zero,zero,zero];
 const from1=rockWave||none,motion=k=>rayAdd(from1[k],rayMul(x[0],P[k]),rayMul(x[1],S[k]));
 return [water?rayAdd(wet?wet.zz:zero,rayMul(x[2],X.zz)):zero,motion('z'),motion('x')];
}
// The wave of one kind that travels up or down with slowness p in a rock, as real numbers.
function rayPlain(rock,shear,p,up){
 const out=[0,0,0];if(!rayCross(rayRockCurve(rock,shear),shear?rock[1]:rock[0],p,up,out))return null;
 const w=rayWave(rayStiffness(rock),rock[2],p,[up?-out[0]:out[0],0],shear),{sin,cos}={sin:Math.sin(rock[5]||0),cos:Math.cos(rock[5]||0)};
 // axis is the stress along the symmetry axis, which the acoustic solver records.
 return {x:w.x[0],z:w.z[0],p,s:w.s[0],flux:Math.abs(w.flux),mean:(w.xx[0]+w.zz[0])/2,axis:w.xx[0]*sin*sin-2*w.xz[0]*sin*cos+w.zz[0]*cos*cos};
}
// What a point in a rock sends and records in every direction: source strength of an explosion, recorded pressure, vertical
// and horizontal motion for unit displacement, and vertical group velocity over v. Isotropic rock gives 1 for the first.
const rayEndTables=new WeakMap();
function rayEnds(rock,shear,elastic){
 let l=rayEndTables.get(rock);if(!l)rayEndTables.set(rock,l=[]);const key=2*shear+elastic;if(l[key])return l[key];
 const N=180,v=rock[shear?1:0],top=rayRockCurve(rock,shear).top/v,t=new Float64Array(5*2*(N+1));
 for(let h=0;h<2;h++)for(let i=0;i<=N;i++){
  const p=top*Math.sin(Math.PI*Math.max(1e-6,Math.min(1-1e-6,i/N))-Math.PI/2),w=rayPlain(rock,shear,p,h===1),unit=rock[2]*v;
  t.set([elastic?(p*w.x+w.s*w.z)*v:2*w.mean/(unit*(1+Math.sqrt(1+2*(rock[4]||0)))),elastic?w.mean/unit:w.axis/unit,w.z,w.x,w.flux/v],5*(h*(N+1)+i));
 }
 return l[key]=(p,up,out)=>{const S=Math.max(-1,Math.min(1,p/top)),u=Math.min(N-1e-6,(Math.asin(S)/Math.PI+.5)*N),i=u|0,f=u-i,o=5*(up*(N+1)+i);for(let g=0;g<5;g++)out[g]=t[o+g]*(1-f)+t[o+5+g]*f;return Math.abs(p)<top;};
}
// Direct wave in one rock over a distance x, up through z1 and then down through z2. width is the spreading, equal to distance in isotropic rock.
function rayStraight(rock,x,z1,z2){
 const v=rock[0],curve=rayRockCurve(rock,false),top=curve.top/v,a=[0,0,0],b=[0,0,0];let lo=-Math.PI/2+1e-6,hi=-lo,p=0;
 for(let i=0;i<60;i++){const u=(lo+hi)/2;p=top*Math.sin(u);rayCross(curve,v,p,true,a);rayCross(curve,v,p,false,b);if(z1*a[1]+z2*b[1]<x)lo=u;else hi=u;}
 const flat=z1+z2>1e-9?0:1,t1=z1*(a[0]+p*a[1]),t2=z2*(b[0]+p*b[1]),time=p*x+z1*a[0]+z2*b[0],spread=s=>{const q=Math.atan2(p,s)+(rock[5]||0),c=rayShape(rock[3],rock[4],rock[1]/v,q,false)[0],h=1e-4,n=(rayShape(rock[3],rock[4],rock[1]/v,q+h,false)[1]-rayShape(rock[3],rock[4],rock[1]/v,q-h,false)[1])/2/h;return (c+n)*c**3;};
 const share=flat?.5:t1/(t1+t2);return {time,p,width:v*time*(share*spread(-a[0])+(1-share)*spread(b[0]))};
}

// Smoothed fields of the rock, stored together per node: velocity, epsilon, delta, dip and vs/vp with their slopes, and loss.
// The function looks up phase velocity, its slopes with angle, x and z, loss and the axis velocity.
function rayLook({x0,g,nx,nz},data,shear){
 const out=new Float64Array(6),q=new Float64Array(16),shape=new Float64Array(5);
 return (x,z,angle)=>{
  // Above the surface lies the mirror image, where directions swap up and down.
  const flip=z<0;if(flip){z=-z;angle=Math.PI-angle;}
  let u=(x-x0)/g,w=z/g;u=u<0?0:u>nx-1.001?nx-1.001:u;w=w>nz-1.001?nz-1.001:w;const i=u|0,j=w|0,p=u-i,r=w-j,k=16*(i*nz+j),n=k+16*nz,a=(1-p)*(1-r),b=(1-p)*r,c=p*(1-r),d=p*r;
  for(let t=0;t<16;t++)q[t]=a*data[k+t]+b*data[k+16+t]+c*data[n+t]+d*data[n+16+t];
  const V=q[0];if(!q[1]&&!q[2]){out[0]=V;out[1]=0;out[2]=q[5];out[3]=q[10];}
  else{rayShape(q[1],q[2],q[4],angle+q[3],shear,shape);out[0]=V*shape[0];out[1]=V*shape[1];for(let e=0;e<2;e++){const o=5+5*e;out[2+e]=q[o]*shape[0]+V*(q[o+1]*shape[2]+q[o+2]*shape[3]+q[o+3]*shape[1]+q[o+4]*shape[4]);}}
  if(flip){out[1]=-out[1];out[3]=-out[3];}out[4]=q[15];out[5]=V;return out;
 };
}

// Counterpart of rayField. Rays end above each face and continue through the true layers with the slowness curves of their rocks.
function rayFieldRock(m,source,model,faces,reach,shear,options){
 const own=m.correct(source.x,source.z),fans=[rayFan(m,source,reach.targets,{...options,image:!!options.only})],{columns}=model,part=shear?1:0,ends=rayEnds(source.rock,shear,options.elastic),end=new Float64Array(5);
 if(options.free&&!options.only&&source.z>0)fans.push(rayFan(m,source,reach.targets,{...options,image:true,record:false}));
 fans.forEach((f,i)=>{
  const image=options.only||i===1,n=f.count;for(const k of ['p','aim','ax','az','gx','gz'])f[k]=new Float32Array(n);f.up=new Uint8Array(n);
  for(let a=0;a<n;a++){
   const o=f.out[a],S=Math.sin(o),C=Math.cos(o),l=m.look(source.x,image?-source.z:source.z,o),c=l[0],gz=c*C-l[1]*S,p=S/c;f.p[a]=p;f.up[a]=gz<0?1:0;
   // The surface ghost leaves the true source on its other side.
   const inside=ends(p,(gz<0)!==!!image?1:0,end);f.aim[a]=end[0];f.amp[a]*=inside&&end[4]>.01?Math.sqrt(Math.abs(gz)/(c*c)*l[5]/end[4]):0;
  }
  const s=[0,0,0],one=[0,0,0],base=[0,0,0],here=[0,0,0];
  for(let q=0;q<f.head.length;q++)for(let a=f.head[q],last=-1;a>=0;a=f.next[a]){
   const D0=f.dir[a],S=Math.sin(D0),C=Math.cos(D0),l=m.look(faces.x[q],reach.z[q],D0),speed=l[0],gz0=speed*C-l[1]*S,up=gz0<0?-1:1,v0=l[5],curve=reach.curve[q],edge=.99995*curve.top/v0,p0=Math.max(-edge,Math.min(edge,S/speed));
   const c=columns[faces.col[q]+(faces.nx[q]&&p0<0?1:0)],z=faces.z[q],top=reach.z[q];let low=c.cuts.length;while(low>0&&c.cuts[low-1]>=z-1e-6)low--;
   // Time, distance and its slope for slowness p between the two depths, and the vertical slowness beside the face.
   let first=0,rate=0;const cross=p=>{s[0]=s[1]=s[2]=0;let b=z;for(let k=low;;k--){const e=k?Math.max(top,c.cuts[k-1]):top,r=c.layers[k];if(!r[part]||!rayCross(rayRockCurve(r,shear),r[part],p,up<0,one))return false;if(k===low){first=one[0];rate=one[1];}s[0]+=(b-e)*(one[0]+p*one[1]);s[1]+=(b-e)*one[1];s[2]+=(b-e)*one[2];b=e;if(e<=top)return true;}};
   rayCross(curve,v0,p0,up<0,base);const turnRate=Math.abs(gz0)/(speed*speed),dp=f.bend[a]*turnRate,J=f.width[a]*(f.kmah[a]&1?-1:1)*speed/gz0,D=Math.abs(dp)>1e-12?J/dp/base[2]:Infinity;
   // Near this ray the path above acts like a uniform layer of thickness D, as in rayField.
   let gap=0,slope=0;const miss=p=>{if(!rayCross(curve,v0,p,up<0,here))return false;gap=D*(here[1]-base[1])+s[1];slope=D*here[2]+s[2];return true;};
   let p=p0,ok=cross(p);const turn=Number.isFinite(D)&&(D>0||ok&&miss(p)&&slope<0);
   if(turn&&D>0){
    let lo=-edge,hi=edge;if(!ok)p=.98*p0;
    for(let i=0;i<40;i++){const fine=cross(p)&&miss(p);if(fine?gap>0:p>0)hi=p;else lo=p;let next=fine?p-gap/slope:(lo+hi)/2;if(!((next-lo)*(hi-next)>=0))next=(lo+hi)/2;if(Math.abs(next-p)<1e-11)break;p=next;}
    ok=cross(p)&&miss(p);
   }else if(turn)for(let i=0;i<6&&ok;i++){ok=miss(p);const t=gap/slope;if(!ok||!(Math.abs(p-t)<edge)){ok=false;break;}p-=t;ok=cross(p);if(Math.abs(t)<1e-11)break;}
   if(ok&&turn)ok=miss(p);
   if(!ok||!(Math.abs(p-p0)<.4/v0)){if(last<0)f.head[q]=f.next[a];else f.next[last]=f.next[a];continue;}last=a;
   const near=c.layers[low][part],gz=1/(first+p*rate);
   // Turning rate of the direction with slowness in the medium above, at the new and the old slowness.
   const way=(r,p)=>(r[0]*r[0]+p*p)/(r[0]+p*r[1]),wide=turn?slope*dp*way(here,p)/way(base,p0):J+dp*s[2];
   if(J*wide<0)f.kmah[a]++;f.width[a]=Math.abs(wide)*gz/near;f.ax[a]=p;f.az[a]=up*first;f.gx[a]=rate*gz;f.gz[a]=up*gz;
   f.T[a]+=up*(turn?s[0]+D*(here[0]+p*here[1]-base[0]-p0*base[1]):s[0]-p*s[1])+reach.time[q]/raySteep(D0)+(image?1:-1)*own[0]/raySteep(f.out[a]);
   f.amp[a]*=1/Math.sqrt(Math.max(options.cap,f.width[a]))*Math.exp(-reach.loss[q]+(image?-1:1)*own[1]);
  }
 });
 return fans;
}

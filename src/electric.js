/* Electrical surveys over an earth: the resistivity of its rocks, magnetotellurics in 2D and controlled source soundings on the sea bed.
   Time goes as exp(+iωt). Lengths in m, resistivity in Ωm, electric fields of the source in V/(A·m²). */
const electricMake=()=>{
'use strict';
const MU=4e-7*Math.PI,{max,min,sqrt,exp,log,abs,PI,cos,sin,hypot,atan2}=Math;
/* ---- Resistivity ---- */
// Sea water and pore water after Arps: salt in g/l, temperature in °C.
const brine=(salt,t)=>{const r=.0123+3647.5/(salt*1000)**.955;return r*(24+21.5)/(t+21.5)};
// Rocks with few pores have a value of their own. The others follow their pores: [grain density, factor m, water left in the pores, lowest, highest].
const TIGHT={Salt:3000,Anhydrite:2000,Coal:80,Basalt:150,Intrusion:800,Basement:1000,'Oceanic crust':300,Granite:3000,Slate:500,'Massive sulphide':.2,'Brine cavern':.05,'Dune sand':800,'Frozen ground':700,'Impact melt':1200,'Volcanic ash':8,Peat:40,'Glacial till':60,'Weathered layer':50},
 POROUS={Shale:[2.68,2.1,1,.6,15],Siltstone:[2.66,2,1,.6,30],Marl:[2.7,1.9,1,.8,40],Sand:[2.65,1.9,1,.3,60],'Gas sand':[2.65,1.9,.2,5,400],'Oil sand':[2.65,1.9,.2,8,300],'CO2 sand':[2.65,1.9,.35,2,150],Limestone:[2.71,2,1,2,800],Chalk:[2.71,2,1,.6,200],Dolomite:[2.86,2,1,3,1500],Reef:[2.71,2.1,1,1,400],'Karst limestone':[2.71,2,1,1,400],'Slump deposit':[2.66,1.8,1,.5,20],'Hydrate-bearing sediment':[2.65,1.9,.4,3,60],'Gas cloud':[2.66,1.8,.8,1,20],'Mud breccia':[2.68,1.9,1,.4,8],'Impact breccia':[2.7,2,1,1,200]};
function resistivity(rock,rho,depth,o={}){
 if(rock==='Water')return o.sea||.3;if(o.fixed?.[rock]>0)return o.fixed[rock];if(TIGHT[rock])return TIGHT[rock];
 const [grain,m,left,low,high]=POROUS[rock]||POROUS.Shale,light=/Gas/.test(rock)?.25:/CO2/.test(rock)?.6:/Oil/.test(rock)?.85:1.05,fluid=left*1.05+(1-left)*light,pores=min(.7,max(.02,(grain-rho)/(grain-fluid))),water=brine(o.salt||35,(o.surface??4)+(o.warm??.03)*max(0,depth));
 return min(high,max(low,water*pores**-m*left**-2));
}
/* ---- Magnetotellurics in 2D ---- */
// One column of beds: [thickness, resistivity], the last one goes on for ever. Returns the impedance at its top.
function layered(beds,f){
 const w=2*PI*f*MU,root=r=>{const a=sqrt(w/(2*r));return [a,a]};let [kr,ki]=root(beds.at(-1)[1]),zr=beds.at(-1)[1]*kr,zi=beds.at(-1)[1]*ki;
 for(let j=beds.length-2;j>=0;j--){const [h,r]=beds[j],[a]=root(r),cr=r*a,d=exp(-2*a*h),ec=d*cos(2*a*h),es=-d*sin(2*a*h),pr=zr-cr,pi=zi-cr,qr=zr+cr,qi=zi+cr,n=qr*qr+qi*qi,gr=(pr*qr+pi*qi)/n,gi=(pi*qr-pr*qi)/n,ur=gr*ec-gi*es,ui=gr*es+gi*ec,Ar=1+ur,Ai=ui,Br=1-ur,Bi=-ui,m=Br*Br+Bi*Bi,tr=(Ar*Br+Ai*Bi)/m,ti=(Ai*Br-Ar*Bi)/m;zr=cr*(tr-ti);zi=cr*(tr+ti)}
 return [zr,zi];
}
const apparent=(zr,zi,f)=>({rho:(zr*zr+zi*zi)/(2*PI*f*MU),phase:atan2(zi,zr)*180/PI});
// Edges of the cells. o: x0,x1 the part to read, z the sea bed at its deepest, deep the end of the model, f the frequencies, low and high resistivities.
function mesh(o){
 const near=503*sqrt(o.low/max(...o.f)),far=503*sqrt(o.high/min(...o.f)),nx=o.nx||90,dx=(o.x1-o.x0)/nx,x=[];for(let i=0;i<=nx;i++)x.push(o.x0+i*dx);for(let d=dx*1.45,s=0;s<3*far&&x.length<nx+40;d*=1.45){x.push(x.at(-1)+d);x.unshift(x[0]-d);s+=d}
 const first=max(3,min(near/9,o.floor?o.floor/6:1e9,o.deep/40)),z=[0];if(o.floor){const n=Math.ceil(o.floor/first);for(let i=1;i<=n;i++)z.push(i*o.floor/n)}let d=first;while(z.at(-1)<o.deep){z.push(z.at(-1)+d);d=min(d*1.08,o.deep/34)}for(d*=1.35;z.at(-1)<o.deep+4*far&&z.length<160;d*=1.35)z.push(z.at(-1)+d);
 const air=[];for(let d=first*2,s=0;s<max(2e5,2*far)&&air.length<30;d*=1.9){s+=d;air.unshift(-s)}return {x,z,air};
}
// Symmetric band, complex, no pivots: L D Lᵀ in place. a holds n rows of the b+1 entries left of and on the diagonal.
function solve(ar,ai,pr,pi,n,b){
 const B=b+1,tr=new Float64Array(B),ti=new Float64Array(B);
 for(let i=0;i<n;i++){
  const from=max(0,i-b),ri=i*B+b-i;
  for(let j=from;j<i;j++){const rj=j*B+b-j,lo=max(from,j-b);let sr=ar[ri+j],si=ai[ri+j];for(let k=lo;k<j;k++){const c=tr[k-from],d=ti[k-from],e=ar[rj+k],f=ai[rj+k];sr-=c*e-d*f;si-=c*f+d*e}tr[j-from]=sr;ti[j-from]=si}
  let dr=ar[ri+i],di=ai[ri+i];for(let j=from;j<i;j++){const p=j*B+b,a=ar[p],c=ai[p],u=tr[j-from],v=ti[j-from],lr=u*a-v*c,li=u*c+v*a;ar[ri+j]=lr;ai[ri+j]=li;dr-=lr*u-li*v;di-=lr*v+li*u}
  const m=dr*dr+di*di;ar[ri+i]=dr/m;ai[ri+i]=-di/m;
 }
 for(let i=0;i<n;i++){const ri=i*B+b-i;let a=pr[i],c=pi[i];for(let k=max(0,i-b);k<i;k++){const e=ar[ri+k],f=ai[ri+k];a-=e*pr[k]-f*pi[k];c-=e*pi[k]+f*pr[k]}pr[i]=a;pi[i]=c}
 for(let i=0;i<n;i++){const p=i*B+b,a=pr[i],c=pi[i];pr[i]=a*ar[p]-c*ai[p];pi[i]=a*ai[p]+c*ar[p]}
 for(let i=n-1;i>=0;i--){const ri=i*B+b-i,a=pr[i],c=pi[i];for(let k=max(0,i-b);k<i;k++){const e=ar[ri+k],f=ai[ri+k];pr[k]-=e*a-f*c;pi[k]-=e*c+f*a}}
}
/* One frequency and one mode. way 'te': current along the beds' strike. way 'tm': current along the line.
   cell(i,j) is the resistivity of a cell of the earth, floor[i] the edge number of the sea bed at edge i of x. */
function sound(m,cell,floor,f,way){
 const te=way==='te',z=te?[...m.air,...m.z]:m.z,x=m.x,up=te?m.air.length:0,I=x.length,J=z.length,w=2*PI*f*MU,AIR=1e9,r=new Float64Array((I-1)*(J-1));for(let i=0;i<I-1;i++)for(let j=0;j<J-1;j++)r[i*(J-1)+j]=j<up?AIR:cell(i,j-up);
 const inner=J-2,hz=j=>z[j+1]-z[j],hx=i=>x[i+1]-x[i];
 // The sides see flat beds: the same equations down one column.
 const side=c=>{const n=inner,ar=new Float64Array(2*n),ai=new Float64Array(2*n),pr=new Float64Array(n),pi=new Float64Array(n);for(let j=1;j<=n;j++){const a=r[c*(J-1)+j-1],b=r[c*(J-1)+j],u=(te?1:a)/hz(j-1),d=(te?1:b)/hz(j),k=(j-1)*2;ar[k+1]=u+d;ai[k+1]=te?w*(hz(j-1)/a+hz(j)/b)/2:w*(hz(j-1)+hz(j))/2;if(j>1)ar[k]=-u;else pr[0]=u}solve(ar,ai,pr,pi,n,1);return [pr,pi]};
 const L=side(0),R=side(I-2),n=(I-2)*inner,b=inner,B=b+1,ar=new Float64Array(n*B),ai=new Float64Array(n*B),pr=new Float64Array(n),pi=new Float64Array(n);
 for(let i=1;i<I-1;i++)for(let j=1;j<=inner;j++){
  const k=(i-1)*inner+j-1,p=k*B+b,A=r[(i-1)*(J-1)+j-1],C=r[(i-1)*(J-1)+j],E=r[i*(J-1)+j-1],G=r[i*(J-1)+j],l=hx(i-1),q=hx(i),t=hz(j-1),d=hz(j);
  const west=(te?(t+d)/2:(A*t+C*d)/2)/l,east=(te?(t+d)/2:(E*t+G*d)/2)/q,north=(te?(l+q)/2:(A*l+E*q)/2)/t,south=(te?(l+q)/2:(C*l+G*q)/2)/d;
  ar[p]=west+east+north+south;ai[p]=te?w*(l*t/A+l*d/C+q*t/E+q*d/G)/4:w*(l+q)*(t+d)/4;
  if(j>1)ar[p-1]=-north;else pr[k]+=north;if(i>1)ar[p-b]+=-west;else{pr[k]+=west*L[0][j-1];pi[k]+=west*L[1][j-1]}if(i===I-2){pr[k]+=east*R[0][j-1];pi[k]+=east*R[1][j-1]}
 }
 solve(ar,ai,pr,pi,n,b);
 const at=(i,j,a)=>j===0?a===0?1:0:j===J-1?0:i===0?L[a][j-1]:i===I-1?R[a][j-1]:(a?pi:pr)[(i-1)*inner+j-1],out={zr:new Float64Array(I),zi:new Float64Array(I)};
 // The slope at the sea bed itself, from the half cell below it.
 for(let i=1;i<I-1;i++){const j=floor[i]+up,d=hz(j),l=hx(i-1),q=hx(i),C=r[(i-1)*(J-1)+j],G=r[i*(J-1)+j],s=[0,0],u=[at(i,j,0),at(i,j,1)];
  for(const a of [0,1]){const west=(u[a]-at(i-1,j,a))/l,east=(at(i+1,j,a)-u[a])/q,low=(at(i,j+1,a)-u[a])/d;s[a]=te?low+d/(l+q)*(east-west):low*(C*l+G*q)/(l+q)+d/(l+q)*(G*east-C*west)}
  const g=te?w*d*(l/C+q/G)/(l+q)/2:w*d/2;s[0]+=g*u[1];s[1]-=g*u[0];
  // E/H: for te H = i·slope/w, for tm E = −slope and H is the field itself.
  const [nr,ni,hr,hi]=te?[u[0],u[1],-s[1]/w,s[0]/w]:[-s[0],-s[1],u[0],u[1]],h=hr*hr+hi*hi,k=te?-1:1;out.zr[i]=k*(nr*hr+ni*hi)/h;out.zi[i]=k*(ni*hr-nr*hi)/h;
 }
 if(te)for(let i=0;i<I;i++){out.zr[i]=-out.zr[i];out.zi[i]=-out.zi[i]}for(const a of [out.zr,out.zi]){a[0]=a[1];a[I-1]=a[I-2]}return out;
}
/* ---- Controlled source on the sea bed, flat beds ---- */
function bessel(x){ // J0 and J1, Numerical approximations of Hart.
 const a=abs(x);if(a<8){const y=x*x;return [(57568490574+y*(-13362590354+y*(651619640.7+y*(-11214424.18+y*(77392.33017-y*184.9052456)))))/(57568490411+y*(1029532985+y*(9494680.718+y*(59272.64853+y*(267.8532712+y))))),x*(72362614232+y*(-7895059235+y*(242396853.1+y*(-2972611.439+y*(15704.4826-y*30.16036606)))))/(144725228442+y*(2300535178+y*(18583304.74+y*(99447.43394+y*(376.9991397+y)))))]}
 const z=8/a,y=z*z,s=sqrt(.636619772/a),p=a-.785398164,q=a-2.356194491;return [s*(cos(p)*(1+y*(-.1098628627e-2+y*(.2734510407e-4+y*(-.2073370639e-5+y*.2093887211e-6))))-z*sin(p)*(-.1562499995e-1+y*(.1430488765e-3+y*(-.6911147651e-5+y*(.7621095161e-6-y*.934935152e-7))))),s*(cos(q)*(1+y*(.183105e-2+y*(-.3516396496e-4+y*(.2457520174e-5-y*.240337019e-6))))-z*sin(q)*(.04687499995+y*(-.2002690873e-3+y*(.8449199096e-5+y*(-.88228987e-6+y*.105787412e-6)))))*(x<0?-1:1)];
}
const mul=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]],div=(a,b)=>{const n=b[0]*b[0]+b[1]*b[1];return [(a[0]*b[0]+a[1]*b[1])/n,(a[1]*b[0]-a[0]*b[1])/n]},add=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],times=(a,s)=>[a[0]*s,a[1]*s],cexp=a=>{const e=exp(a[0]);return [e*cos(a[1]),e*sin(a[1])]},root=a=>{const m=hypot(a[0],a[1]),r=sqrt((m+a[0])/2);return [r,a[1]/2/r]};
// Voltages of the two modes at the receiver for one wavenumber, without the part that comes straight through the sea. beds: [thickness, resistivity] below the sea.
function volts(l,o,beds){
 const w=2*PI*o.f*MU,gamma=r=>root([l*l,w/r]),Z=(r,g)=>[times(g,r),div([0,w],g)],g0=gamma(o.sea),z0=Z(o.sea,g0),out=[];
 let g=gamma(beds.at(-1)[1]),low=Z(beds.at(-1)[1],g);for(let j=beds.length-2;j>=0;j--){const [h,r]=beds[j];g=gamma(r);const z=Z(r,g),e=cexp(times(g,-2*h));low=low.map((v,k)=>{const q=mul(div(sub(v,z[k]),add(v,z[k])),e);return mul(z[k],div(add([1,0],q),sub([1,0],q)))})}
 for(const k of [0,1]){
  const z=z0[k],down=div(sub(low[k],z),add(low[k],z)),top=o.air===false?[0,0]:k?div(sub([0,w/l],z),add([0,w/l],z)):[1,0],H=o.depth,a=o.source,b=o.receiver,E=d=>cexp(times(g0,-d)),both=mul(top,down),D=sub([1,0],mul(both,E(2*H)));
  const sum=add(add(mul(down,E(2*H-a-b)),mul(top,E(a+b))),mul(both,add(E(2*H-(a-b)),E(2*H+(a-b)))));out.push(mul(times(z,.5),div(sum,D)));
 }
 return out;
}
const GAUSS=(()=>{const n=8,x=[],w=[];for(let i=0;i<n;i++){let t=cos(PI*(i+.75)/(n+.5)),d=1;for(let k=0;k<50;k++){let a=1,b=t;for(let j=2;j<=n;j++)[a,b]=[b,((2*j-1)*t*b-(j-1)*a)/j];d=n*(t*b-a)/(t*t-1);const s=b/d;t-=s;if(abs(s)<1e-15)break}x.push(t);w.push(2/((1-t*t)*d*d))}return {x,w}})();
/* The electric field at every offset, in line with the source and beside it. The modes are tabulated over the wavenumber once,
   and summed between the turns of the Bessel functions. The image in the sea bed at rest is taken out first and added as it is known. The rest of the slow sum is found by the epsilon rule. */
function source(offsets,o,beds){
 const near=min(...offsets),far=max(...offsets),l0=1e-3/far,l1=max(400/near,60/max(2*o.depth-o.source-o.receiver,1)),N=Math.ceil(log(l1/l0)/log(10)*26),t=log(l1/l0)/N,table=new Float64Array((N+1)*4),K=(beds[0][1]-o.sea)/(beds[0][1]+o.sea),D=2*o.depth-o.source-o.receiver;for(let i=0;i<=N;i++){const v=volts(l0*exp(i*t),o,beds);v[0][0]-=o.sea*K*l0*exp(i*t)/2*exp(-l0*exp(i*t)*D);table.set([...v[0],...v[1]],i*4)}
 const V=[0,0,0,0],read=l=>{let u=log(l/l0)/t;if(u<0)u=0;if(u>N)return V.fill(0);const i=min(N-2,max(1,Math.floor(u))),s=u-i;for(let k=0;k<4;k++){const a=table[(i-1)*4+k],b=table[i*4+k],c=table[(i+1)*4+k],d=table[(i+2)*4+k];V[k]=b+.5*s*(c-a+s*(2*a-5*b+4*c-d+s*(3*(b-c)+d-a)))}return V};
 return offsets.map(r=>{
  const sums=[0,0,0,0],lists=sums.map(()=>[]);let last=0;
  for(let n=0;n<160;n++){
   const a=n?(n-.25)*PI/r+0:0,b=(n+.75)*PI/r,cuts=n?1:14,part=[0,0,0,0];if(a>l1)break;
   for(let c=0;c<cuts;c++){const p=n?a:c?b*exp(-(cuts-c)*.75):0,q=n?b:b*exp(-(cuts-c-1)*.75);for(let i=0;i<8;i++){const l=p+(q-p)*(GAUSS.x[i]+1)/2,g=GAUSS.w[i]*(q-p)/2,v=read(l),[j0,j1]=bessel(l*r);for(const k of [0,1]){const d=j1*(v[k]-v[k+2])/r;part[k]+=g*(-v[k]*j0*l+d);part[k+2]+=g*(-v[k+2]*j0*l-d)}}}
   let small=true;for(let k=0;k<4;k++){sums[k]+=part[k];lists[k].push(sums[k])}for(const k of [0,2])if(hypot(part[k],part[k+1])>1e-9*hypot(sums[k],sums[k+1]))small=false;last=n;if(small&&n>3)break;
  }
  const end=lists.map(s=>last>6?epsilon(s.slice(-24)):s.at(-1));const h=o.source-o.receiver,straight=whole(r,o.sea,o.f,h),q=hypot(r,D),c=K*o.sea/(4*PI*q**3);straight[0]+=c*(3*r*r/q/q-1);straight[2]-=c;return end.map((v,k)=>v/(2*PI)+straight[k]);
 });
}
function epsilon(s){let a=new Array(s.length+1).fill(0),b=s.slice(),best=s.at(-1),err=Infinity;for(let k=1;b.length>1;k++){const c=[];for(let i=0;i<b.length-1;i++){const d=b[i+1]-b[i];if(!d||!Number.isFinite(1/d))return b[i+1]&&k%2?b[i+1]:best;c.push(a[i+1]+1/d)}a=b;b=c;if(k%2===0&&b.length>1){const e=abs(b.at(-1)-b.at(-2));if(e<err){err=e;best=b.at(-1)}}}return best}
// The field of the same source in endless uniform rock.
function whole(x,rho,f,h=0){const r=hypot(x,h),g=root([0,2*PI*f*MU/rho]),gr=times(g,r),s=mul(gr,gr),e=times(cexp(times(gr,-1)),rho/(4*PI*r**3)),q=times(add(add(s,gr),[1,0]),-1),p=times(add(add(s,times(gr,3)),[3,0]),(x/r)**2);return [...mul(e,add(p,q)),...mul(e,q)]}
return {MU,TIGHT,POROUS,brine,resistivity,layered,apparent,mesh,sound,source,whole};
};
const electricFields=electricMake();
if(typeof module!=='undefined')module.exports=electricFields;

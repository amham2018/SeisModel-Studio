/* A shallow site survey: stones in the ground below the sea, what single lines hear of them, which are found, and the risk for a pile.
   Lengths in m, times in s, velocities in m/s. z is the depth below the seabed. */
const siteSurvey=(()=>{
'use strict';
const {PI,sin,cos,max,min,abs,sqrt,round,floor,ceil,hypot,exp,log}=Math;
const stream=seed=>{let a=(seed*2654435761+11)>>>0;return ()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}},normal=r=>sqrt(-2*log(1-r()))*cos(2*PI*r());
/* Stones. o: L, B (m), from, to (m, depths), many (per hectare, larger than least), least, most (m, diameters), power, seed */
function stones(o){const r=stream(o.seed||1),n=round(o.many*o.L*o.B/1e4),p=o.power||2.5,list=[];for(let i=0;i<n;i++){const u=r(),a=o.least**-p,b=o.most**-p,d=(a-u*(a-b))**(-1/p);list.push({id:i,x:r()*o.L,y:r()*o.B,z:o.from+r()*(o.to-o.from),d})}return list}
// Share of stones larger than d
const larger=(o,d)=>{const p=o.power||2.5,a=o.least**-p,b=o.most**-p;return max(0,min(1,(d**-p-b)/(a-b)))};
/* Ground of one line: g {nx, nz, dx, dz, vp, rho}, columns first, z from the seabed. Time down to each node, and mean velocity. */
function clock(g,water,vw=1500){const t=new Float32Array(g.nx*g.nz);for(let i=0;i<g.nx;i++){let s=2*water/vw;for(let j=0;j<g.nz;j++){t[i*g.nz+j]=s;s+=2*g.dz/g.vp[i*g.nz+j]}}return t}
const at=(g,a,x,z)=>{const u=max(0,min(g.nx-1.001,x/g.dx)),w=max(0,min(g.nz-1.001,z/g.dz)),i=floor(u),j=floor(w),p=u-i,q=w-j,n=g.nz,k=i*n+j;return (1-p)*((1-q)*a[k]+q*a[k+1])+p*((1-q)*a[k+n]+q*a[k+n+1])};
/* Strength of the echo of a stone at distance R with a source of 1 at 1 m. Small stones echo weaker: below a wavelength the echo falls with the square. */
function echo(d,R,o){const a=d/2,k=2*PI*o.f/1700,F=min(1,(k*a)**2*.8),path=max(0,R-o.water);return .55*F*a/(2*R*R)*exp(-PI*o.f*(2*path/1700)/o.q)}
const flat=(R,o)=>exp(-PI*o.f*(2*max(0,R-o.water)/1700)/o.q)/(2*R);
/* One line at y. Returns {data, n, ns, dt, t0}: traces in columns. */
function line(g,T,list,y,o){
 const n=round(o.L/o.step)+1,end=max(...[0,g.nx>>1,g.nx-1].map(i=>T[i*g.nz+g.nz-1]))+.004,t0=max(0,2*o.water/1500-.006),dt=1/(10*o.f),ns=min(4000,ceil((end-t0)/dt)),data=new Float32Array(n*ns),r=stream((o.seed||1)*31+round(10*y)),half=ceil(1.5/o.f/dt);
 const put=(i,t,a)=>{const u=(t-t0)/dt;if(u<-half||u>ns+half)return;for(let j=max(0,ceil(u-half));j<=min(ns-1,u+half);j++){const q=(PI*o.f*(j-u)*dt)**2;data[i*ns+j]+=a*(1-2*q)*exp(-q)}};
 for(let i=0;i<n;i++){const x=i*o.step,c=min(g.nx-1,round(x/g.dx))*g.nz;let before=1500*1.02;for(let j=0;j<g.nz;j++){const z=g.vp[c+j]*g.rho[c+j],R=(z-before)/(z+before);before=z;if(abs(R)>1e-4)put(i,T[c+j],R*flat(o.water+j*g.dz,o))}}
 for(const s of list){const R0=hypot(y-s.y,0),reach=min(1.2*(o.water+s.z),60);if(R0>reach)continue;const down=at(g,T,s.x,s.z),deep=o.water+s.z;for(let i=max(0,ceil((s.x-reach)/o.step));i<=min(n-1,(s.x+reach)/o.step);i++){const R=sqrt(deep*deep+(s.x-i*o.step)**2+R0*R0);put(i,down*R/deep,echo(s.d,R,o)*(deep/R))}}
 const clean=data.slice();if(o.noise)for(let i=0;i<n;i++)for(let j=0;j<ns;j++)data[i*ns+j]+=o.noise*o.level*normal(r);return {data,clean,n,ns,dt,t0,step:o.step};
}
// Strength of a line at which 1 % of noise counts: a reflection of 0.1 in the middle of the ground
const level=(o,deep)=>.1*flat(o.water+deep/2,o);
/* Collapses the curves of a line (Kirchhoff sum along curves of the mean velocity) */
function collapse(l,o,v){const {data,n,ns,dt,t0,step}=l,out=new Float32Array(n*ns),c=2*step/v;for(let j=1;j<ns;j++){const t=t0+j*dt,wide=min(floor(.45*t*v/2/step),ceil(25/step)),from=max(1,wide);for(let k=-wide;k<=wide;k++){const u=(sqrt(t*t+(k*c)**2)-t0)/dt,q=floor(u);if(q>=ns-1)continue;const a=(1-u+q)/(2*wide+1),b=(u-q)/(2*wide+1),w=1-.5*(k/(from+1))**2;for(let i=max(0,-k);i<min(n,n-k);i++)out[i*ns+j]+=w*(a*data[(i+k)*ns+q]+b*data[(i+k)*ns+q+1])}}return {...l,data:out}}
/* The section without its beds: along the gentle slope that fits best at each place, what neighbours within reach (m) share is taken away.
   The flanks of a stone's curve are much steeper, so they stay. steep: largest slope of a bed, s per m. */
function bare(l,reach=7,steep=2.4e-4){const {data,n,ns,step,dt}=l,w=max(2,round(reach/step)),jump=max(1,ceil(w/8)),out=data.slice(),most=steep*step/dt,half=max(1,min(8,ceil(most*w))),B=new Float32Array(n*ns),E=new Float32Array(n*ns).fill(-1),line=new Float32Array(ns),power=new Float32Array(ns),sum=new Float64Array(ns+1),all=new Float64Array(ns+1),span=max(2,round(.0006/dt));
 for(let q=-half;q<=half;q++){const p=most*q/half;for(let i=0;i<n;i++){line.fill(0);power.fill(0);let c=0;for(let k=-w;k<=w;k+=jump){const m=i+k;if(m<0||m>=n)continue;c++;const s=p*k,f=floor(s),u=s-f,a=m*ns+f;for(let j=max(0,-f);j<min(ns,ns-1-f);j++){const v=(1-u)*data[a+j]+u*data[a+j+1];line[j]+=v;power[j]+=v*v}}for(let j=0;j<ns;j++){line[j]/=c;sum[j+1]=sum[j]+line[j]*line[j];all[j+1]=all[j]+power[j]/c}for(let j=0;j<ns;j++){const hi=min(ns,j+span+1),lo=max(0,j-span),e=(sum[hi]-sum[lo])/(all[hi]-all[lo]+1e-30),o=i*ns+j;if(e>E[o]){E[o]=e;B[o]=line[j]}}}}
 for(let i=0;i<out.length;i++)out[i]-=B[i]*max(0,min(1,1.6*E[i]-.2));return {...l,data:out};
}
/* Beds of a grid between its columns. Where two columns hold the same beds, their boundaries run straight from one to the other.
   names, v: one list per column. p: place between them, 0 to 1. Returns for every node [column 0 or 1, node in it]. */
function between(a,b,p){
 const runs=c=>{const r=[];for(let j=0;j<=c.length;j++)if(j===c.length||!j||c[j]!==c[j-1])r.push(j);return r},A=runs(a),B=runs(b),n=a.length,near=p<.5?0:1,out=new Int32Array(2*n);let same=A.length===B.length;for(let i=0;same&&i<A.length-1;i++)same=a[A[i]]===b[B[i]];
 if(!same){for(let j=0;j<n;j++){out[2*j]=near;out[2*j+1]=j}return out}const C=A.map((v,i)=>(1-p)*v+p*B[i]),R=near?B:A;let k=0;for(let j=0;j<n;j++){while(k<C.length-2&&j>=C[k+1])k++;const u=(j-C[k])/max(1e-6,C[k+1]-C[k]);out[2*j]=near;out[2*j+1]=max(R[k],min(R[k+1]-1,floor(R[k]+u*(R[k+1]-R[k]))))}return out;
}
/* How clearly a stone stands out on the line at y: echo against noise and the texture of the ground, with the gain of all traces that hear it */
function clear(s,y,o){const deep=o.water+s.z,off=abs(y-s.y),R=hypot(deep,off),many=max(1,.9*deep/o.step),a=echo(s.d,R,o)*(deep/R),n=hypot(o.noise*o.level,o.texture*flat(deep,o)*.1);return n?a*sqrt(many)/n:99}
// Every stone with its best line. Found when it stands out three times and lies within one beam of the line.
function found(list,lines,o){return list.map(s=>{let b=[0,0];for(const y of lines){const c=clear(s,y,o);if(c>b[0])b=[c,y]}return {...s,clear:b[0],line:b[1],found:b[0]>=3}})}
const rows=(B,gap)=>{const n=max(1,floor(B/gap)+1),a=(B-(n-1)*gap)/2;return Array.from({length:n},(_,i)=>a+i*gap)};
/* Chance that a pile (radius r, down to depth) meets a stone that matters, from the stones per m3 */
function risk(o,r,depth,size){const zone=max(0,min(depth,o.to)-o.from);if(!zone)return 0;const per=o.many/1e4/(o.to-o.from);let e=0;const n=24;for(let i=0;i<n;i++){const a=size*(o.most/size)**(i/n),b=size*(o.most/size)**((i+1)/n),m=sqrt(a*b);e+=per*(larger(o,a)-larger(o,b))*PI*(r+m/2)**2*zone}return 1-exp(-e)}
/* The clearest place for a pile near (x, y): far from every found stone that matters */
function best(list,x,y,far,o,depth,size){const near=list.filter(s=>s.found&&s.d>=size&&s.z<depth+2&&hypot(s.x-x,s.y-y)<far+40);let b=null;for(let u=-far;u<=far;u+=2)for(let v=-far;v<=far;v+=2){const X=x+u,Y=y+v;if(hypot(u,v)>far||X<0||Y<0||X>o.L||Y>o.B)continue;let free=40;for(const s of near)free=min(free,hypot(s.x-X,s.y-Y)-s.d/2);const score=min(free,20)-.05*hypot(u,v);if(!b||score>b.score)b={x:X,y:Y,free,score}}return b}
/* Resistance of a cone pushed into the ground (MPa), by kind of ground, density and depth. kinds: names for every node of a column. */
function cone(kinds,vs,dz,seed=1){const r=stream(seed),out=[];let w=0;for(let j=0;j<kinds.length;j++){const z=(j+.5)*dz,s=10*z,k=kinds[j]||'';w=.8*w+.2*normal(r);let q;if(/sand/i.test(k))q=.06*s**.55*max(.3,(vs[j]/200)**1.6)*6;else if(/till/i.test(k))q=3+.06*z*(vs[j]/250)**2+.8;else if(/peat/i.test(k))q=.2+.004*s;else if(/chalk|lime|marl/i.test(k))q=8+.15*z;else if(/granite|basement|basalt|slate/i.test(k))q=60;else q=.25+.0035*s*max(.5,(vs[j]/120)**1.2)*2.4;q=min(80,q*(1+.12*w));const ratio=/sand/i.test(k)?.8:/till/i.test(k)?2.5:/peat/i.test(k)?6:/chalk|lime/i.test(k)?1.5:3.2;out.push({z,q,f:q*ratio/100})}return out}
return {stream,stones,larger,clock,at,echo,flat,line,level,collapse,bare,between,clear,found,rows,risk,best,cone};
})();
if(typeof module!=='undefined')module.exports=siteSurvey;

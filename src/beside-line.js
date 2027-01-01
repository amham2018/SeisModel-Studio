/* What a 2D line records from the ground beside it. Every surface is summed in three dimensions for source and
   receiver at one place (Kirchhoff). The same sum over surfaces that do not change beside the line gives the line alone.
   Lengths in metres, times in seconds, depth down. Amplitudes are free of spreading: a flat bed returns its reflection coefficient. */
const besideLibrary=function(){
'use strict';
const {PI,max,min,abs,sqrt,round,floor,ceil,exp,cos,sin,hypot}=Math,clamp=(v,a,b)=>v<a?a:v>b?b:v;
const kinds={dome:'Dome or hill',reef:'Reef with steep sides',ridge:'Long ridge',canyon:'Canyon or channel',step:'Step, one side lower',none:'Nothing'};
// Height of a shape above its surface at (x, y). side: distance from the line, along: place on it, turn: degrees from the line.
function shape(o,x,y){
 if(!o||o.kind==='none')return 0;const a=(o.turn||0)*PI/180,u=x-o.along,v=y-o.side,l=u*cos(a)+v*sin(a),q=-u*sin(a)+v*cos(a),w=o.wide;
 if(o.kind==='dome')return o.high*exp(-(u*u+v*v)/(w*w/2));
 if(o.kind==='reef'){const e=sqrt(u*u+v*v)/w;return o.high/(1+exp((e-.5)*16))*(1+exp(-8))}
 const end=exp(-((l/max(w,o.long*.6))**4));
 if(o.kind==='ridge')return o.high*exp(-q*q/(w*w/6))*end;if(o.kind==='canyon')return -o.high*exp(-((q/(w*.42))**4))*end;
 const s=o.side<0?-1:1;return -o.high/(1+exp(-clamp(s*q/max(5,w*.08),-40,40)));
}
// Depth of a surface s: {nx, ny, dx, dy, z, shaped, y0}. Outside the grid the edge goes on.
function depth(s,x,y,o,flat){
 if(flat)y=s.y0;const u=clamp(x/s.dx,0,s.nx-1),i=min(s.nx-2,floor(u)),f=u-i;let z;
 if(s.ny>1){const v=clamp(y/s.dy,0,s.ny-1),j=min(s.ny-2,floor(v)),g=v-j,a=j*s.nx+i,b=a+s.nx;z=(s.z[a]*(1-f)+s.z[a+1]*f)*(1-g)+(s.z[b]*(1-f)+s.z[b+1]*f)*g}else z=s.z[i]*(1-f)+s.z[i+1]*f;
 return max(s.top||2,z-(s.shaped?shape(o.body,x,y-s.y0):0));
}
// Times and mean speeds below the surface from speeds v at steps of dz.
function law(v,dz){const n=v.length,t=new Float64Array(n+1),q=new Float64Array(n+1),rms=new Float64Array(n+1);for(let k=0;k<n;k++){t[k+1]=t[k]+2*dz/v[k];q[k+1]=q[k]+2*dz*v[k];rms[k+1]=sqrt(q[k+1]/t[k+1])}rms[0]=v[0];return {t,rms,dz,n}}
const at=(a,l,z)=>{const u=clamp(z/l.dz,0,l.n),i=min(l.n-1,floor(u));return a[i]+(a[i+1]-a[i])*(u-i)};
const deep=(l,t)=>{let a=0,b=l.n;while(b-a>1){const m=a+b>>1;l.t[m]>t?b=m:a=m}return (a+(t-l.t[a])/(l.t[b]-l.t[a]||1))*l.dz};
const ricker=(t,f)=>{const a=(PI*f*t)**2;return (1-2*a)*exp(-a)},slope=(t,f)=>{const b=(PI*f)**2;return t*b*(4*b*t*t-6)*exp(-b*t*t)};
// Pieces of a surface around the line: time, strength and place of each.
function pieces(s,l,o,flat){
 let lo=1e9,hi=0,mean=0;for(const z of s.z){lo=min(lo,z);hi=max(hi,z);mean+=z/s.z.length}const v=at(l.rms,l,mean),h=clamp(v/(8*o.f)*(o.coarse||1),2,60),x0=o.x[0]-o.reach,x1=o.x.at(-1)+o.reach,nx=ceil((x1-x0)/h)+1,ny=2*ceil(o.reach/h)+1,y0=s.y0-(ny-1)/2*h,n=nx*ny,z=new Float32Array(n),tt=new Float32Array(n),sl=new Float32Array(n),gx=new Float32Array(n),gy=new Float32Array(n);
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const d=depth(s,x0+i*h,y0+j*h,o,flat),k=j*nx+i;z[k]=d;tt[k]=at(l.t,l,d)**2;sl[k]=at(l.rms,l,d)}
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const k=j*nx+i,a=max(0,i-1),b=min(nx-1,i+1),c=max(0,j-1),d=min(ny-1,j+1);gx[k]=(z[j*nx+b]-z[j*nx+a])/((b-a)*h);gy[k]=(z[d*nx+i]-z[c*nx+i])/((d-c)*h)}
 return {h,x0,y0,nx,ny,z,tt,sl,gx,gy};
}
// Calls put(k, time, strength) for the pieces that a place x on the line hears.
function hear(p,s,o,x,put){
 const {h,nx,ny,tt,sl,gx,gy,z}=p,A=o.reach,i0=max(0,ceil((x-A-p.x0)/h)),i1=min(nx-1,floor((x+A-p.x0)/h)),c=h*h/PI;
 for(let j=0;j<ny;j++){const Y=p.y0+j*h-s.y0;for(let i=i0;i<=i1;i++){const X=p.x0+i*h-x,d2=X*X+Y*Y;if(d2>A*A)continue;const k=j*nx+i,v=sl[k],t=sqrt(tt[k]+4*d2/(v*v)),r=.5*v*t,Z=sqrt(max(0,r*r-d2));
  // The slope counts with the ray: a side that faces the line returns more.
  const e=(Z-(gx[k]*X+gy[k]*Y))/r;if(e<=0)continue;const far=sqrt(d2)/A,cosine=Z/r,w=(far>.7?.5+.5*cos(PI*(far-.7)/.3):1)*clamp((cosine-.2)/.25,0,1);if(w>0)put(k,t,c*e/(v*r)*w,2*h/(v*r)*(abs(X+gx[k]*Z)+abs(Y+gy[k]*Z)))}}
}
// One surface seen from the whole line. Gives the traces, one after the other.
function* run(s,l,o,flat){
 const p=pieces(s,l,o,flat),n=o.x.length,ns=o.ns,out=new Float32Array(n*ns),m=ceil(1.3/o.f/o.dt),w=new Float32Array(2*m+1);for(let k=-m;k<=m;k++)w[k+m]=slope(k*o.dt,o.f);const end=ns+m,acc=new Float64Array(end+2);
 for(let i=0;i<n;i++){acc.fill(0);
  // A piece is heard from its nearest to its farthest corner, so it is spread over that time. Kept as steps, summed below.
  const step=(u,a)=>{const b=floor(u);if(b<0)acc[0]+=a;else if(b<=end){const f=u-b;acc[b]+=a*(1-f);acc[b+1]+=a*f}};hear(p,s,o,o.x[i],(k,t,a,wide)=>{const u=t/o.dt+.5,w=max(1,wide/o.dt),q=a/w;step(u-w/2,q);step(u+w/2,-q)});let sum=0;for(let b=0;b<end;b++){sum+=acc[b];const a=sum*s.R;if(a)for(let j=max(0,b-m);j<=min(ns-1,b+m);j++)out[i*ns+j]+=a*w[j-b+m]}yield (i+1)/n}
 return out;
}
/* Where a moment of a trace comes from. Pieces cancel each other unless their times agree, so the sum over a patch
   of ground stays large only where the sound really came back from. */
// side: only what the ground beside the line changes.
function origin(s,l,o,x,time,side=false,flat=false){
 const p=pieces(s,l,o,flat),cell=max(p.h,o.reach/60),N=ceil(2*o.reach/cell),a=new Float64Array(N*N),b=new Float64Array(N*N);hear(p,s,o,x,(k,t,v)=>{const d=time-t;if(abs(d)>1.3/o.f)return;const X=p.x0+k%p.nx*p.h-x+o.reach,Y=p.y0+floor(k/p.nx)*p.h-s.y0+o.reach,i=floor(X/cell),j=floor(Y/cell);if(i>=0&&j>=0&&i<N&&j<N)a[j*N+i]+=v*s.R*slope(d,o.f)});
 const r=max(1,round(.5*sqrt(at(l.rms,l,deep(l,time))**2*time/(4*o.f))/cell)),g=Array.from({length:2*r+1},(_,k)=>exp(-(((k-r)/(.6*r))**2)));
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){let q=0;for(let k=-r;k<=r;k++)if(i+k>=0&&i+k<N)q+=g[k+r]*a[j*N+i+k];b[j*N+i]=q}for(let j=0;j<N;j++)for(let i=0;i<N;i++){let q=0;for(let k=-r;k<=r;k++)if(j+k>=0&&j+k<N)q+=g[k+r]*b[(j+k)*N+i];a[j*N+i]=q}
 if(side){const q=origin(s,l,o,x,time,false,true).sum;for(let k=0;k<a.length;k++)a[k]-=q[k]}return {N,cell,x0:x-o.reach,y0:-o.reach,sum:a,power:Float32Array.from(a,v=>v*v)};
}
// Migration of the line as if everything lay below it. Gives the same times, with each event where the line thinks it belongs.
function migrate(d,l,o){
 const n=o.x.length,ns=o.ns,dx=n>1?o.x[1]-o.x[0]:1,half=new Float32Array(n*ns),out=new Float32Array(n*ns),m=min(ns,160),c=new Float64Array(m);c[0]=1;for(let k=1;k<m;k++)c[k]=c[k-1]*(k-1.5)/k;
 for(let i=0;i<n;i++)for(let j=0;j<ns;j++){let s=0;for(let k=0;k<m&&j+k<ns;k++)s+=c[k]*d[i*ns+j+k];half[i*ns+j]=s/sqrt(o.dt)}
 for(let j=3;j<ns;j++){const t0=j*o.dt,v=at(l.rms,l,deep(l,t0)),most=min(.8,v/(5.2*dx*o.f)),A=sqrt(2/(PI*t0))/v*dx;for(let q=0;q<n;q++){const X=q*dx,t=sqrt(t0*t0+4*X*X/(v*v)),si=2*X/(v*t);if(si>most||t>=(ns-2)*o.dt)break;const w=A*(t0/t)**1.5*(si>.7*most?.5+.5*cos(PI*(si/most-.7)/.3):1),u=t/o.dt,b=floor(u),f=u-b;for(let i=0;i<n;i++){const g=i*ns+j;if(i>=q)out[g]+=w*(half[(i-q)*ns+b]*(1-f)+half[(i-q)*ns+b+1]*f);if(q&&i+q<n)out[g]+=w*(half[(i+q)*ns+b]*(1-f)+half[(i+q)*ns+b+1]*f)}}}
 return out;
}
return {kinds,shape,depth,law,at,deep,ricker,run,origin,migrate};
};
const besideLine=besideLibrary();

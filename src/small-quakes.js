/* Small quakes around a well: events that grow with the injection, what every receiver hears of them, which are found, and where they seem to be.
   Grid g: {nx, nz, h, x0, vp, vs, rho}, columns first. Lengths in m, times in s, particle velocity in m/s, moment in N m. */
const smallQuakes=(()=>{
'use strict';
const {PI,sin,cos,max,min,abs,sqrt,round,floor,hypot,log10,exp}=Math;
const stream=seed=>{let a=(seed*2654435761+31)>>>0;return ()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}},normal=r=>sqrt(-2*Math.log(1-r()))*cos(2*PI*r());
/* First arrival times from one point to every node. Near the point the way is straight, which takes the largest error out. */
function times(g,v,x,z){
 const {nx,nz,h,x0}=g,t=new Float32Array(nx*nz).fill(1e9),px=(x-x0)/h,pz=z/h,ci=max(0,min(nx-1,round(px))),cj=max(0,min(nz-1,round(pz))),s=new Float32Array(nx*nz),fixed=new Uint8Array(nx*nz);for(let k=0;k<s.length;k++)s[k]=h/max(1,v[k]);
 const here=s[ci*nz+cj],R=5;for(let i=max(0,ci-R);i<=min(nx-1,ci+R);i++)for(let j=max(0,cj-R);j<=min(nz-1,cj+R);j++){const d=hypot(i-px,j-pz),k=i*nz+j;if(d>R+.3)continue;let sum=0;const n=max(1,round(2*d));for(let q=0;q<=n;q++)sum+=s[max(0,min(nx-1,round(px+(i-px)*q/n)))*nz+max(0,min(nz-1,round(pz+(j-pz)*q/n)))];t[k]=d*sum/(n+1);if(s[k]<20*here)fixed[k]=1}
 for(let pass=0;pass<12;pass++){let moved=0;for(const di of [1,-1])for(const dj of [1,-1])for(let i=di>0?0:nx-1;i>=0&&i<nx;i+=di)for(let j=dj>0?0:nz-1,o=i*nz;j>=0&&j<nz;j+=dj){const k=o+j;if(fixed[k])continue;const a=min(i?t[k-nz]:1e9,i<nx-1?t[k+nz]:1e9),b=min(j?t[k-1]:1e9,j<nz-1?t[k+1]:1e9),c=s[k],d=abs(a-b),q=d<c?(a+b+sqrt(2*c*c-d*d))/2:min(a,b)+c;if(q<t[k]-1e-7){moved=max(moved,t[k]-q);t[k]=q}}if(moved<1e-5)break}
 return t;
}
const spot=(g,x,z)=>{const u=max(0,min(g.nx-1.001,(x-g.x0)/g.h)),w=max(0,min(g.nz-1.001,z/g.h)),i=floor(u),j=floor(w);return [i*g.nz+j,u-i,w-j]},at=(g,a,x,z)=>{const [k,p,q]=spot(g,x,z),n=g.nz;return (1-p)*((1-q)*a[k]+q*a[k+1])+p*((1-q)*a[k+n]+q*a[k+n+1])};
// The direction in which a ray leaves the point (x, z) for the receiver of the table
function leaves(g,t,x,z){const e=1.5*g.h,gx=at(g,t,x+e,z)-at(g,t,x-e,z),gz=at(g,t,x,z+e)-at(g,t,x,z-e),n=hypot(gx,gz)||1;return [-gx/n,-gz/n]}
/* Moment tensor of unit size. x along the line, y across it, z down. Angles in degrees, strike from the line. open: share of opening, 0 to 1. */
function tensor(strike,dip,rake,open=0){
 const a=PI/180,S=strike*a,d=dip*a,l=rake*a,n=[-sin(d)*sin(S),sin(d)*cos(S),-cos(d)],u=[cos(l)*cos(S)+cos(d)*sin(l)*sin(S),cos(l)*sin(S)-cos(d)*sin(l)*cos(S),-sin(d)*sin(l)],m=[];
 for(let i=0;i<3;i++)for(let j=0;j<3;j++)m.push((1-open)*(n[i]*u[j]+n[j]*u[i])/1+open*((i===j?1:0)*.6+1.2*n[i]*n[j]));return m;
}
// Strength of P and S in the plane of the section for a ray with direction (gx, gz)
function radiate(m,gx,gz){const v=[m[0]*gx+m[2]*gz,m[3]*gx+m[5]*gz,m[6]*gx+m[8]*gz],p=v[0]*gx+v[2]*gz,s=[v[0]-p*gx,v[1],v[2]-p*gz];return {p,sv:s[0]*-gz+s[2]*gx,s:hypot(...s)}}
const moment=mw=>10**(1.5*mw+9.1);
/* Events. o: seed, stages, x, z (m, middle of the stages), space (m), long (m, half length), high (m), count (per stage), b, least, most (magnitudes),
   hours (per stage), strike, dip, rake, open, fault (the last stage wakes a fault). */
function events(o){
 const r=stream(o.seed||1),list=[];for(let s=0;s<o.stages;s++){const cx=o.x+(s-(o.stages-1)/2)*o.space,wake=o.fault&&s===o.stages-1,n=o.count*(wake?2:1);for(let i=0;i<n;i++){const u=(i+r())/n,front=sqrt(u),bad=wake&&i>=o.count*.6;let x,z;
   if(bad){const d=(.15+.85*r())*2.6*o.high*(r()<.35?-.4:1),way=s>=o.stages/2?1:-1;x=cx+way*(.55*o.long+d*cos(65*PI/180))+normal(r)*6;z=o.z+d*sin(65*PI/180)+normal(r)*6}else{const side=r()<.5?-1:1;x=cx+side*o.long*front*(.25+.75*sqrt(r()))+normal(r)*8;z=o.z+(r()-.55)*o.high*(.35+.65*front)+normal(r)*5}
   const b=bad?.9:o.b,m=min(bad?o.most+1:o.most,o.least-log10(1-r()*(1-10**(-b*((bad?o.most+1:o.most)-o.least))))/b),a=12;list.push({id:list.length,stage:s,fault:!!bad,t:(s*1.25+u)*o.hours*3600,x,z:max(10,z),m,mt:bad?tensor(0,65,-90,0):tensor(o.strike+normal(r)*a,o.dip+normal(r)*a/2,o.rake+normal(r)*a,o.open)})}}
 return list;
}
/* What station s hears of a source: peak particle velocity of P and S, and the frequency that is left. */
function heard(g,st,e,o){
 const k=spot(g,e.x,e.z)[0],vp=g.vp[k],vs=max(300,g.vs[k]),rho=1000*g.rho[k],M=moment(e.m),a=(7*M/16/(1e6*(o.drop||1)))**(1/3),out={};
 for(const w of ['p','s']){const t=at(g,w==='p'?st.tp:st.ts,e.x,e.z);if(!(t<1e3)){out[w]={t:Infinity,a:0,f:1,sign:1};continue}const [gx,gz]=leaves(g,w==='p'?st.tp:st.ts,e.x,e.z),q=e.mt?radiate(e.mt,gx,gz):{p:.52,s:.63,sv:.63},v=w==='p'?vp:vs,d=max(g.h,t*v),fc=(w==='p'?.32:.21)*vs/a,fq=(w==='p'?o.q:.6*o.q)/(PI*max(1e-3,t)),f=1/sqrt(1/fc**2+1/fq**2+1/o.top**2),far=M/(4*PI*rho*v**3*d);
  out[w]={t,f,a:far*2*PI*f*f*abs(w==='p'?q.p:q.s)*(st.up?2:1),sign:(w==='p'?q.p:q.sv)<0?-1:1}}
 return out;
}
// Strength of the whole array against its noise
const loud=hs=>{let p=0,s=0;for(const h of hs){p+=(h.p.a/h.noise)**2;s+=(h.s.a/h.noise)**2}return {p:sqrt(p),s:sqrt(s),all:sqrt(p+s)}};
const listen=(g,stations,e,o)=>stations.map(st=>({...heard(g,st,e,o),noise:st.noise}));
/* Arrival times as they are read: each with an error that follows from frequency and noise. */
function picks(hs,r){const out=[];hs.forEach((h,i)=>{for(const w of ['p','s']){const q=h[w],n=q.a/h.noise;if(!(q.t<1e3)||n<.35)continue;const sd=min(.35/q.f,1/(2*PI*q.f*n))+1.5e-4;out.push({i,w,t:q.t+normal(r)*sd,sd})}});return out}
/* The place that explains the picks best, with tables of the velocity that is believed. side: keeps left or right of x. Returns place, and the spread in x and z. */
function locate(g,tables,list,{side=null,from=0}={}){
 if(list.length<4)return null;const {nx,nz,h,x0}=g,T=list.map(p=>tables[p.i][p.w]),W=list.map(p=>1/p.sd**2),all=W.reduce((a,b)=>a+b,0);
 const miss=k=>{let m=0;for(let q=0;q<list.length;q++){const t=T[q][k];if(t>1e3)return 1e30;m+=W[q]*(list[q].t-t)}m/=all;let s=0;for(let q=0;q<list.length;q++)s+=W[q]*(list[q].t-T[q][k]-m)**2;return s},okay=i=>side===null||(side.right?x0+i*h>=side.x:x0+i*h<=side.x);
 let best=[1e30,0,0];const look=(i0,i1,j0,j1,step)=>{for(let i=max(0,i0);i<=min(nx-1,i1);i+=step){if(!okay(i))continue;for(let j=max(from,j0);j<=min(nz-1,j1);j+=step){const v=miss(i*nz+j);if(v<best[0])best=[v,i,j]}}};look(0,nx-1,0,nz-1,4);for(let n=0;n<3;n++)look(best[1]-5,best[1]+5,best[2]-5,best[2]+5,1);if(best[0]>=1e29)return null;
 const [v,i,j]=best,c=(a,b)=>miss(max(0,min(nx-1,a))*nz+max(0,min(nz-1,b))),d=2,xx=max(1e-9,(c(i+d,j)+c(i-d,j)-2*v)/(d*h)**2/2),zz=max(1e-9,(c(i,j+d)+c(i,j-d)-2*v)/(d*h)**2/2),xz=(c(i+d,j+d)+c(i-d,j-d)-c(i+d,j-d)-c(i-d,j+d))/(4*(d*h)**2)/2,det=max(1e-3*xx*zz,xx*zz-xz*xz);
 const fine=(a,b)=>{const q=a+b-2*v;return q>1e-12?max(-.5,min(.5,.5*(a-b)/q)):0};return {x:x0+(i+fine(c(i-1,j),c(i+1,j)))*h,z:(j+fine(c(i,j-1),c(i,j+1)))*h,cov:[zz/det,-xz/det,xx/det],miss:v};
}
/* Smallest magnitude that the array finds at a place. */
function smallest(g,stations,x,z,o,need){let a=-5,b=5;for(let n=0;n<13;n++){const m=(a+b)/2;if(loud(listen(g,stations,{x,z,m},o)).all>=need)b=m;else a=m}return b}
/* Records of one event, one trace per station. Returns {data, ns, dt, t0}. */
function record(hs,{seed=1,show='both'}={}){
 const t=hs.flatMap(h=>[h.p,h.s]).filter(q=>q.t<1e3&&q.a>0),t0=max(0,min(...t.map(q=>q.t))-.06),end=max(...t.map(q=>q.t))+.1,top=max(...t.map(q=>q.f)),dt=max((end-t0)/2200,min(.002,1/(10*top))),ns=Math.ceil((end-t0)/dt),data=new Float32Array(hs.length*ns),r=stream(seed*77+5);
 hs.forEach((h,i)=>{const o=i*ns;let last=0;const f=max(h.p.f,h.s.f),k=exp(-2*PI*1.5*f*dt);let e=0;for(let j=0;j<ns;j++){last=k*last+normal(r)*(1-k);data[o+j]=last;e+=last*last}e=h.noise/(sqrt(e/ns)||1);for(let j=0;j<ns;j++)data[o+j]*=e;for(const q of [h.p,h.s]){if(!(q.t<1e3))continue;const w=1.4/q.f;for(let j=max(0,floor((q.t-t0-w)/dt));j<min(ns,(q.t-t0+w)/dt);j++){const u=(PI*q.f*(j*dt+t0-q.t))**2;data[o+j]+=q.sign*q.a*(1-2*u)*exp(-u)}}});
 return {data,ns,dt,t0,n:hs.length};
}
/* Slope of the numbers above a magnitude (b-value), by the mean above the smallest complete one. */
function slope(ms,from){const a=ms.filter(m=>m>=from);return a.length>8?{b:Math.LOG10E/(a.reduce((s,m)=>s+m,0)/a.length-from||1e-9),n:a.length}:null}
return {stream,times,at,leaves,tensor,radiate,moment,events,heard,listen,loud,picks,locate,smallest,record,slope};
})();
if(typeof module!=='undefined')module.exports=smallQuakes;

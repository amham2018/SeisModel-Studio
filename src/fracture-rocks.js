/* Rock with vertical fractures: stiffness, exact plane-wave reflection in every direction, times of reflections, and what a survey reads back.
   Fractures are planes of weakness (Schoenberg and Sayers, 1995) with the weaknesses of penny-shaped cracks (Hudson, 1981).
   Velocity in m/s, density in g/cm³, angles in degrees, azimuth from the direction of the line. */
const fractureRocks=(()=>{
'use strict';
const rad=Math.PI/180,{sin,cos,sqrt,abs,max,min,PI}=Math,V=[[0,5,4],[5,1,3],[4,3,2]];
const zeros=n=>Array.from({length:n},()=>new Float64Array(n));
function invert(a){const n=a.length,m=a.map((r,i)=>[...r,...Array.from({length:n},(_,j)=>+(i===j))]);for(let k=0;k<n;k++){let p=k;for(let i=k+1;i<n;i++)if(abs(m[i][k])>abs(m[p][k]))p=i;if(!(abs(m[p][k])>1e-300))return null;[m[k],m[p]]=[m[p],m[k]];const d=m[k][k];for(let j=k;j<2*n;j++)m[k][j]/=d;for(let i=0;i<n;i++)if(i!==k){const f=m[i][k];if(f)for(let j=k;j<2*n;j++)m[i][j]-=f*m[k][j]}}return m.map(r=>r.slice(n))}
const times=(a,b)=>a.map(r=>b[0].map((_,j)=>r.reduce((s,v,k)=>s+v*b[k][j],0)));
/* Stiffness in density × (m/s)². eps, delta, gamma: Thomsen parameters of a rock with flat beds. */
function plain({vp,vs,rho,eps=0,delta=0,gamma=0}){const c33=rho*vp*vp,c55=rho*vs*vs,c11=c33*(1+2*eps),c66=c55*(1+2*gamma),c13=sqrt(max(0,2*delta*c33*(c33-c55)+(c33-c55)**2))-c55,c12=c11-2*c66,C=zeros(6);C[0][0]=C[1][1]=c11;C[2][2]=c33;C[0][1]=C[1][0]=c12;C[0][2]=C[2][0]=C[1][2]=C[2][1]=c13;C[3][3]=C[4][4]=c55;C[5][5]=c66;return C}
// Bulk modulus of what fills the cracks, in g/cm³ × (m/s)² (1 GPa is 1e6).
const fluids={'Gas':.06e6,'Oil':1.1e6,'Water':2.6e6,'Nothing':0};
// Weaknesses of cracks of the given density. aspect is thickness over width.
function weakness(rock,density,fluid=0,aspect=.001){const g=(rock.vs/rock.vp)**2,mu=rock.rho*rock.vs**2,soft=1+fluid/mu/(PI*(1-g)*aspect);return {normal:min(.9,4*density/(3*g*(1-g))/soft),shear:min(.9,16*density/(3*(3-2*g)))}}
// Adds sets of vertical fractures: [{density, strike}]. The compliances of the sets add up.
function broken(rock,sets,fluid=0,aspect=.001){
 const C=plain(rock),live=sets.filter(s=>s.density>0);if(!live.length)return C;const S=invert(C.map(r=>[...r])),M=C[2][2],mu=C[3][3];
 for(const s of live){const w=weakness(rock,s.density,fluid,aspect),ZN=w.normal/(M*(1-w.normal)),ZT=w.shear/(mu*(1-w.shear)),a=(s.strike+90)*rad,n=[cos(a),sin(a),0],d=(i,j)=>+(i===j);
  for(let i=0;i<3;i++)for(let j=i;j<3;j++)for(let k=0;k<3;k++)for(let l=k;l<3;l++){const v=ZT/4*(d(i,k)*n[l]*n[j]+d(j,k)*n[l]*n[i]+d(i,l)*n[k]*n[j]+d(j,l)*n[k]*n[i])+(ZN-ZT)*n[i]*n[j]*n[k]*n[l];S[V[i][j]][V[k][l]]+=v*(i===j?1:2)*(k===l?1:2)}}
 return invert(S);
}
// Christoffel matrix for the slowness s.
function gamma(C,s,out=[[0,0,0],[0,0,0],[0,0,0]]){for(let i=0;i<3;i++)for(let k=i;k<3;k++){let v=0;for(let j=0;j<3;j++)if(s[j])for(let l=0;l<3;l++)if(s[l])v+=C[V[i][j]][V[k][l]]*s[j]*s[l];out[i][k]=out[k][i]=v}return out}
const det=(m,r)=>{const a=m[0][0]-r,b=m[1][1]-r,c=m[2][2]-r,d=m[0][1],e=m[0][2],f=m[1][2];return a*(b*c-f*f)-d*(d*c-f*e)+e*(d*f-b*e)};
// Eigenvalues and vectors of a symmetric matrix, after Jacobi. The smallest value is first.
function eigen(m){const a=m.map(r=>[...r]),v=[[1,0,0],[0,1,0],[0,0,1]];for(let t=0;t<30;t++){const off=abs(a[0][1])+abs(a[0][2])+abs(a[1][2]);if(off<1e-15*(abs(a[0][0])+abs(a[1][1])+abs(a[2][2])))break;for(const [p,q] of [[0,1],[0,2],[1,2]]){if(!a[p][q])continue;const h=(a[q][q]-a[p][p])/(2*a[p][q]),k=(h<0?-1:1)/(abs(h)+sqrt(h*h+1)),c=1/sqrt(k*k+1),s=k*c;for(let i=0;i<3;i++){const x=a[i][p],y=a[i][q];a[i][p]=c*x-s*y;a[i][q]=s*x+c*y}for(let i=0;i<3;i++){const x=a[p][i],y=a[q][i];a[p][i]=c*x-s*y;a[q][i]=s*x+c*y}for(let i=0;i<3;i++){const x=v[i][p],y=v[i][q];v[i][p]=c*x-s*y;v[i][q]=s*x+c*y}}}return [0,1,2].map(i=>({value:a[i][i],vector:[v[0][i],v[1][i],v[2][i]]})).sort((x,y)=>x.value-y.value)}
// Speeds of the three waves along the direction n: P first.
const speeds=(C,rho,n)=>eigen(gamma(C,n)).reverse().map(e=>({v:sqrt(max(0,e.value)/rho),u:e.vector}));
const direction=(angle,az)=>[sin(angle*rad)*cos(az*rad),sin(angle*rad)*sin(az*rad),cos(angle*rad)];
/* Squares of the vertical slowness of the three waves for the horizontal slowness p. With vertical fractures and flat beds the determinant is a
   cubic in that square, so four values give it exactly. P has the smallest. null beyond the critical angle of any wave. */
function vertical(C,rho,p){
 const top=1.05*rho/min(C[3][3],C[4][4],C[5][5])*2,scale=rho**3,f=w=>det(gamma(C,[p[0],p[1],sqrt(w)]),rho)/scale,x=[0,top/3,2*top/3,top],y=x.map(f),n1=(y[1]-y[0])/(x[1]-x[0]),n2=(y[2]-y[1])/(x[2]-x[1]),n3=(y[3]-y[2])/(x[3]-x[2]),m1=(n2-n1)/(x[2]-x[0]),m2=(n3-n2)/(x[3]-x[1]),a=(m2-m1)/(x[3]-x[0]);
 // y = y0 + n1 w + m1 w (w − x1) + a w (w − x1)(w − x2)
 const b=(m1-a*(x[1]+x[2]))/a,c=(n1-m1*x[1]+a*x[1]*x[2])/a,d=y[0]/a,q=(b*b-3*c)/9,r=(2*b**3-9*b*c+27*d)/54,s=sqrt(max(0,q));if(!(q>=0))return null;const t=Math.acos(max(-1,min(1,s?r/s**3:0)));
 const roots=[0,1,2].map(k=>-2*s*cos((t+2*PI*k)/3)-b/3).sort((u,v)=>u-v);return roots[0]>1e-14?roots:null;
}
// The three waves going down: slowness and polarization.
function waves(C,rho,p){
 const w=vertical(C,rho,p);if(!w)return null;const near=q=>eigen(gamma(C,[p[0],p[1],q])).sort((a,b)=>abs(a.value-rho)-abs(b.value-rho)),out=[],same=w[2]-w[1]<1e-5*w[2];
 const qp=sqrt(w[0]),e=near(qp)[0].vector,s=[p[0],p[1],qp],turn=e[0]*s[0]+e[1]*s[1]+e[2]*s[2]<0?-1:1;out.push({q:qp,e:e.map(v=>v*turn)});
 if(same){const q=sqrt((w[1]+w[2])/2),l=near(q);out.push({q,e:l[0].vector},{q,e:l[1].vector})}else for(const k of [1,2]){const q=sqrt(w[k]);out.push({q,e:near(q)[0].vector})}
 return out;
}
// What stays the same across a boundary: horizontal motion and vertical stress in X, vertical motion and shear stress in Y.
function sides(C,p,list){const X=[[],[],[]],Y=[[],[],[]];for(const {q,e} of list){const s=[p[0],p[1],q],st=(i,j)=>{let v=0;for(let k=0;k<3;k++)for(let l=0;l<3;l++)v+=C[V[i][j]][V[k][l]]*e[k]*s[l];return v};X[0].push(e[0]);X[1].push(e[1]);X[2].push(st(2,2)*1e-6);Y[0].push(st(0,2)*1e-6);Y[1].push(st(1,2)*1e-6);Y[2].push(e[2])}return [X,Y]}
/* Reflection of a P wave from the boundary between two rocks {C, rho}. angle: phase angle in the upper rock. After Schoenberg and Protázio (1992).
   Gives the coefficients of displacement for P and the two S waves, or null beyond a critical angle. */
const slowness=(up,angle,az)=>{const n=direction(angle,az),v=speeds(up.C,up.rho,n)[0].v;return [n[0]/v,n[1]/v]};
function reflect(up,low,angle,az){return across(up,low,slowness(up,angle,az))}
// The same for a horizontal slowness p, which every layer above and below shares.
function across(up,low,p){
 const a=waves(up.C,up.rho,p),b=waves(low.C,low.rho,p);if(!a||!b)return null;const [X,Y]=sides(up.C,p,a),[X2,Y2]=sides(low.C,p,b),iX=invert(X),iY=invert(Y);if(!iX||!iY)return null;
 const A=times(iX,X2),B=times(iY,Y2),sum=invert(A.map((r,i)=>r.map((v,j)=>v+B[i][j])));if(!sum)return null;const t=[0,1,2].map(i=>2*sum[i][0]),r=[0,1,2].map(i=>.5*[0,1,2].reduce((s,k)=>s+(A[i][k]-B[i][k])*t[k],0));return {pp:r[0],ps:r.slice(1),t,p,q:a.map(w=>w.q)};
}
/* Time of the P reflection from the base of flat layers [{C, rho, h}], for an offset and an azimuth. Newton finds the slowness whose ray lands there. */
function arrival(layers,offset,az){
 const goal=[offset*cos(az*rad),offset*sin(az*rad)],q=(L,a,b)=>{const w=vertical(L.C,L.rho,[a,b]);return w?sqrt(w[0]):NaN},tau=(a,b)=>layers.reduce((s,L)=>s+2*L.h*q(L,a,b),0),e=2e-6;let t0=tau(0,0),p=[0,0];const slow=layers.map(L=>q(L,0,0));
 // A first guess from straight layers.
 {const H=layers.reduce((s,L)=>s+L.h,0),mean=layers.reduce((s,L,i)=>s+slow[i]*L.h,0)/H,k=offset/2/H;p=goal.map(g=>offset?g/offset*mean*k/sqrt(1+k*k)*.9:0)}
 for(let n=0;n<40;n++){const f=tau(p[0],p[1]);if(!Number.isFinite(f)){p=p.map(v=>v*.8);continue}const a1=tau(p[0]+e,p[1]),a0=tau(p[0]-e,p[1]),b1=tau(p[0],p[1]+e),b0=tau(p[0],p[1]-e),gx=(a1-a0)/2/e,gy=(b1-b0)/2/e,xx=(a1-2*f+a0)/e/e,yy=(b1-2*f+b0)/e/e,xy=(tau(p[0]+e,p[1]+e)-tau(p[0]+e,p[1]-e)-tau(p[0]-e,p[1]+e)+tau(p[0]-e,p[1]-e))/4/e/e,rx=gx+goal[0],ry=gy+goal[1],d=xx*yy-xy*xy;
  if(!Number.isFinite(d)||abs(d)<1e-30){p=p.map(v=>v*.9);continue}const miss=Math.hypot(rx,ry);if(miss<1e-3*max(1,offset*.001)||n===39)return f+p[0]*goal[0]+p[1]*goal[1];p=[p[0]-(yy*rx-xy*ry)/d,p[1]-(xx*ry-xy*rx)/d]}
 return t0;
}
/* The usual reading of amplitudes: R = A + [B + G cos 2(φ − φ₀)] sin²θ. Least squares over all angles and azimuths. points: [{angle, az, r}].
   φ₀ is where the gradient is largest. Without other knowledge it is either along the fractures or across them. */
function fit(points){
 const m=zeros(4),b=new Float64Array(4);for(const {angle,az,r} of points){if(!Number.isFinite(r))continue;const s=sin(angle*rad)**2,x=[1,s,s*cos(2*az*rad),s*sin(2*az*rad)];for(let i=0;i<4;i++){b[i]+=x[i]*r;for(let j=0;j<4;j++)m[i][j]+=x[i]*x[j]}}
 const inv=invert(m.map(r=>[...r]));if(!inv)return null;const [A,B,c,s]=inv.map(r=>r.reduce((q,v,i)=>q+v*b[i],0));return {A,B,G:Math.hypot(c,s),axis:((Math.atan2(s,c)/2/rad)%180+180)%180};
}
const apart=(a,b)=>{const d=abs(((a-b)%180+180)%180);return min(d,180-d)};
// A repeatable normal random number.
function normal(seed){let s=(seed*2654435761)>>>0||1;const u=()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296};return ()=>sqrt(-2*Math.log(u()||1e-12))*cos(2*PI*u())}
return {plain,broken,slowness,across,weakness,fluids,speeds,direction,vertical,waves,reflect,arrival,fit,apart,normal,invert,eigen};
})();
if(typeof module!=='undefined')module.exports=fractureRocks;

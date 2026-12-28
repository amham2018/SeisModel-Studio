// P waves in VTI and TTI rock for the ray and eikonal methods, with the pseudo-acoustic dispersion relation
// of Alkhalifah (2000). Energy travels along the group velocity, which is not normal to the wavefront.
// A medium is {v, e, d, x, z}: axis velocity, epsilon, delta and the unit symmetry axis, with z positive down.
function rayRock(v,[e,d,dip]=[0,0,0]){return {v,e,d,x:-Math.sin(dip),z:Math.cos(dip)};}
// Squared phase velocity times squared slowness, which is 1 on the slowness surface, and the group velocity there.
function rayGroup({v,e,d,x,z},[a,b,c]){
 const q=a*x+c*z,Q=q*q,P=Math.max(0,a*a+b*b+c*c-Q),n=1+2*e,A=n*P+Q,R=Math.sqrt(Math.max(1e-300,A*A-8*(e-d)*P*Q)),s=v*v/2;
 const f=s*(n+(A*n-4*(e-d)*Q)/R),g=s*(1+(A-4*(e-d)*P)/R),h=(g-f)*q;
 return [s*(A+R),a*f+h*x,b*f,c*f+h*z];
}
// Slowness with a given part t along an interface whose energy leaves along the unit normal n. Null beyond critical.
// The norm is convex, so Newton steps from far out approach the root from one side.
function raySlowness(m,t,n){
 let s=4/m.v;
 for(let i=0;i<60;i++){
  const p=[t[0]+s*n[0],t[1]+s*n[1],t[2]+s*n[2]],[w,a,b,c]=rayGroup(m,p),N=Math.sqrt(w),slope=(a*n[0]+b*n[1]+c*n[2])/N;
  if(!(slope>1e-9*m.v))return null;
  const step=(N-1)/slope;s-=step;if(Math.abs(step)*m.v<1e-12)return {p:[t[0]+s*n[0],t[1]+s*n[1],t[2]+s*n[2]],s};
 }
 return null;
}
// Two legs of a reflection leave the interface with opposite slowness q along the unit tangent t.
// The opening angle is half the angle between their wavefront normals.
function rayLegs(m,t,n,q){
 const a=raySlowness(m,t.map(v=>-q*v),n),b=q?raySlowness(m,t.map(v=>q*v),n):a;
 return a&&b&&{source:a.p,receiver:b.p,s:(a.s+b.s)/2,angle:(Math.atan2(q,a.s)+Math.atan2(q,b.s))/2};
}
function rayOpen(m,t,n,angle){
 let q=Math.sin(angle)/m.v,last=null;
 for(let i=0;i<20;i++){
  const l=rayLegs(m,t,n,q);if(!l)return null;if(Math.abs(l.angle-angle)<1e-10)return {...l,q};
  const next=last&&Math.abs(l.angle-last[1])>1e-14?q+(angle-l.angle)*(q-last[0])/(l.angle-last[1]):q*Math.sin(angle)/Math.sin(l.angle);
  last=[q,l.angle];q=next;
 }
 return null;
}
// PP coefficient for pressure from the slowness normal to the interface on both sides. up and down are vertical velocities.
function rayPressure(rc,up,s,down,below){const p=(1+rc)*up*s,q=(1-rc)*down*below;return (p-q)/(p+q);}

// Travel time per grid step relative to vertical, for one kind of rock on the eikonal grid.
function eikonalRock(e,d,dip){
 const m=rayRock(1,[e,d,dip]),steps=[[1,0],[0,1],[1,1],[1,-1],[1,2],[1,-2],[2,1],[2,-1]];
 // The energy time along a direction is the longest time of all plane waves.
 const time=([x,z])=>{const r=Math.hypot(x,z),a=Math.atan2(z,x),at=b=>{const p=[Math.cos(b),0,Math.sin(b)];return Math.cos(b-a)/Math.sqrt(rayGroup(m,p)[0]);};let best=0;for(let i=-40;i<=40;i++)if(at(a+i*.035)>at(a+best))best=i*.035;let lo=a+best-.035,hi=a+best+.035;for(let i=0;i<40;i++){const b=lo+(hi-lo)/3,c=hi-(hi-lo)/3;if(at(b)<at(c))lo=b;else hi=c;}return at((lo+hi)/2);};
 // Order follows the 16 graph directions, where opposite directions take equal times.
 const [x,z,a,b,c,f,g,h]=steps.map(time);
 return {m,e,d,x,z,graph:[x,x,z,z,a,b,b,a,c,f,f,c,g,h,h,g]};
}
// Upwind update of one node. Each quadrant finds the wavefront through two neighbours and keeps it when its energy
// arrives between them. Otherwise energy travels along the grid line.
function eikonalAngled(rock,cost,left,right,up,down){
 let best=Math.min(Math.min(left,right)+cost*rock.x,Math.min(up,down)+cost*rock.z);
 const {e,d,m:{x,z}}=rock,n=1+2*e,k=e-d;
 for(const sx of [1,-1])for(const sz of [1,-1]){
  const a=sx>0?left:right,b=sz>0?up:down,far=Math.max(a,b);if(far===Infinity||Math.min(a,b)>=best)continue;
  // A vertical axis is symmetric, so only the earlier neighbours matter.
  if(!x&&(a>(sx>0?right:left)||b>(sz>0?down:up)))continue;
  let t=best,jumped=false;
  for(let i=0;i<40;i++){
   const px=sx*(t-a)/cost,pz=sz*(t-b)/cost,q=px*x+pz*z,Q=q*q,P=Math.max(0,px*px+pz*pz-Q),A=n*P+Q,R=Math.sqrt(Math.max(1e-300,A*A-8*k*P*Q)),f=(n+(A*n-4*k*Q)/R)/2,g=(1+(A-4*k*P)/R)/2,h=(g-f)*q,N=Math.sqrt((A+R)/2),gx=sx*(px*f+h*x),gz=sz*(pz*f+h*z),slope=(gx+gz)/N;
   if(!(slope>1e-9)){if(jumped)break;jumped=true;t=far+4*cost;continue;}
   const step=(N-1)/slope*cost;t-=step;
   if(Math.abs(step)<1e-12*cost){if(gx>=0&&gz>=0&&t<best)best=t;break;}
  }
 }
 return best;
}

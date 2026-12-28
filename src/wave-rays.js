// Ray-based shot gathers on one line. wave-rays-rock.js adds what VTI and TTI models need.
// Ray fans from every shot and receiver give all arrivals (times, spreading, caustics) in a lightly smoothed
// velocity field. Reflections are a Kirchhoff sum over the unsmoothed interfaces with exact plane-wave
// coefficients, so diffractions, bow ties and post-critical phase are included. Self-contained for a worker.
// model: {x0, hx, bottom, columns: [{cuts, layers}]}. layers[k] = [vp, vs, rho] lies above cuts[k].
// With model.aniso, layers also carry epsilon, delta and dip.

// PP and PS displacement coefficients for a P wave from medium 1 at slowness p, as [re, im, re, im].
// Water has vs = 0, where the tangential displacement is free to slip.
function rayCoefficients([v1,s1,r1],[v2,s2,r2],p){
 const mul=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],div=(a,b)=>{const m=b[0]*b[0]+b[1]*b[1];return [(a[0]*b[0]+a[1]*b[1])/m,(a[1]*b[0]-a[0]*b[1])/m];},k=(a,f)=>[a[0]*f,a[1]*f],re=x=>[x,0];
 const cos=v=>{const q=1-p*p*v*v;return q>=0?[Math.sqrt(q),0]:[0,Math.sqrt(-q)];},a=p*v1,b=p*s1,d=p*v2,e=p*s2,[A,B,C,E]=[v1,s1,v2,s2].map(cos);
 if(!s1&&!s2){const x=k(A,r2*v2),y=k(C,r1*v1);return [...div(sub(x,y),[x[0]+y[0],x[1]+y[1]]),0,0];}
 const m=[[re(-a),k(B,-1),re(d),E,re(a)],[A,re(-b),C,re(-e),A],
  [k(A,2*r1*s1*b),re(r1*s1*(1-2*b*b)),k(C,2*r2*s2*e),re(r2*s2*(1-2*e*e)),k(A,2*r1*s1*b)],
  [re(-r1*v1*(1-2*b*b)),k(B,2*r1*s1*b),re(r2*v2*(1-2*e*e)),k(E,-2*r2*s2*e),re(r1*v1*(1-2*b*b))]];
 const scale=r1*v1;for(let i=2;i<4;i++)for(let j=0;j<5;j++)m[i][j]=k(m[i][j],1/scale);
 for(let j=0;j<4;j++){
  let q=j;for(let i=j+1;i<4;i++)if(Math.hypot(...m[i][j])>Math.hypot(...m[q][j]))q=i;[m[j],m[q]]=[m[q],m[j]];
  const v=m[j][j];if(Math.hypot(...v)<1e-9)return [0,0,0,0];
  for(let l=j;l<5;l++)m[j][l]=div(m[j][l],v);
  for(let i=0;i<4;i++)if(i!==j){const f=m[i][j];if(f[0]||f[1])for(let l=j;l<5;l++)m[i][l]=sub(m[i][l],mul(f,m[j][l]));}
 }
 return [...m[0][4],...(s1?m[1][4]:[0,0])];
}

// What a receiver on rock measures: water pressure, then vertical and horizontal velocity of the rock, each [re, im],
// for a unit wave of horizontal slowness p arriving from the water, or as P or S from below. No water means a free surface.
function raySurface(water,[v,s,r],p,from){
 const mul=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]],k=(a,f)=>[a[0]*f,a[1]*f],add=(...l)=>l.reduce((a,b)=>[a[0]+b[0],a[1]+b[1]]),q=u=>{const h=1/(u*u)-p*p;return h>=0?[Math.sqrt(h),0]:[0,Math.sqrt(-h)];},m=r*s*s;
 // Displacement x, z and stress zz, xz of plane waves, with sign 1 for down.
 const P=d=>{const c=k(q(v),d);return [[p*v,0],k(c,v),[r*v-2*m*p*p*v,0],k(c,2*m*p*v)];},S=d=>{const c=k(q(s),d);return [k(c,s),[-p*s,0],k(c,-2*m*p*s),k(add(mul(c,c),[-p*p,0]),m*s)];},W=d=>[[p*water[0],0],k(q(water[0]),d*water[0]),[water[2]*water[0],0],[0,0]];
 const none=[[0,0],[0,0],[0,0],[0,0]],a=P(1),b=s?S(1):none,c=water?W(-1):none,rock=from==='P'?P(-1):from==='S'?S(-1):none,wet=from==='water'?W(1):none,one=[1,0],zero=[0,0];
 const M=[water?[a[1],b[1],k(c[1],-1),add(wet[1],k(rock[1],-1))]:[zero,zero,one,zero],[a[2],b[2],k(c[2],-1),add(wet[2],k(rock[2],-1))],s?[a[3],b[3],zero,k(rock[3],-1)]:[zero,one,zero,zero]];
 // Bring stress to the size of displacement before eliminating.
 for(let l=0;l<4;l++){M[1][l]=k(M[1][l],1/(r*v));if(s)M[2][l]=k(M[2][l],1/(r*v));}
 for(let j=0;j<3;j++){let i=j;for(let l=j+1;l<3;l++)if(Math.hypot(...M[l][j])>Math.hypot(...M[i][j]))i=l;[M[j],M[i]]=[M[i],M[j]];const d=M[j][j],n=d[0]*d[0]+d[1]*d[1];if(n<1e-24)return [zero,zero,zero];const inverse=[d[0]/n,-d[1]/n];M[j]=M[j].map(x=>mul(x,inverse));for(let l=0;l<3;l++)if(l!==j){const f=M[l][j];M[l]=M[l].map((x,t)=>add(x,k(mul(f,M[j][t]),-1)));}}
 const [A,B,C]=M.map(x=>x[3]);return [water?add(wet[2],mul(C,c[2])):zero,add(rock[1],mul(A,a[1]),mul(B,b[1])),add(rock[0],mul(A,a[0]),mul(B,b[0]))];
}

// Smoothed velocity with gradients, plus exact vertical integrals that remove the smoothing error in time.
function rayMedium(model,shear,sigma){
 const {columns,hx,x0,bottom}=model,every=Math.max(1,Math.round(sigma/2/hx)),g=every*hx,nx=Math.max(4,Math.ceil((columns.length-1)/every)+1),nz=Math.ceil(bottom/g)+3,s=new Float64Array(nx*nz),loss=new Float64Array(nx*nz),bent=!!model.aniso,extra=bent?Array.from({length:5},()=>new Float64Array(nx*nz)):[];
 // Water carries no S waves. Rock velocity continues upward so that rays near the seabed are not bent.
 const speed=(column,level=false)=>{const v=column.layers.map(l=>(shear?l[1]:l[0])*(level&&rayBent(l)?rayShape(l[3],l[4],l[1]/l[0],l[5],shear)[0]:1));if(shear)for(let k=v.length-1;k>=0;k--)if(!v[k])v[k]=v[k+1]||v.find(q=>q)||1;return v;};
 const drop=(column,k)=>{const [a,b]=[column.layers[k],column.layers[k+1]];if(shear&&!(a[1]&&b[1]))return 0;const u=a[2]*(shear?a[1]:a[0]),w=b[2]*(shear?b[1]:b[0]),r=(w-u)/(w+u);return -.5*Math.log(1-Math.min(.9,r*r));};
 const smooth=(a,D,n,count,stride,mirror)=>{const m=Math.ceil(3*D),w=Array.from({length:2*m+1},(_,k)=>Math.exp(-.5*((k-m)/D)**2)),t=w.reduce((p,q)=>p+q),line=new Float64Array(n);for(let c=0;c<count;c++){const o=c*(stride===1?n:1);for(let i=0;i<n;i++)line[i]=a[o+i*stride];for(let i=0;i<n;i++){let v=0;for(let k=-m;k<=m;k++){let q=i+k;if(q<0)q=mirror?Math.min(n-1,-q):0;if(q>=n)q=n-1;v+=w[k+m]*line[q];}a[o+i*stride]=v/t;}}};
 for(let i=0;i<nx;i++){
  const from=Math.max(0,i*every-(every>>1)),to=Math.min(columns.length-1,Math.max(from,i*every+((every-1)>>1))),part=[];for(let c=Math.min(from,columns.length-1);c<=to;c++)part.push(c);
  for(const c of part){
   const {cuts}=columns[c],v=speed(columns[c]);
   for(let j=0,k=0;j<nz;j++){
    let a=j?(j-.5)*g:0;const b=(j+.5)*g,whole=b-a;while(k>0&&cuts[k-1]>a)k--;while(k<cuts.length&&cuts[k]<=a)k++;
    let sum=0,q=k;for(;;){const e=Math.min(b,cuts[q]??Infinity);sum+=(e-a)/v[q];if(bent){const l=columns[c].layers[q],w=(e-a)/whole/part.length,[E,D,dip]=[l[3]||0,l[4]||0,l[5]||0],size=Math.abs(E)+Math.abs(D);extra[0][i*nz+j]+=w*E;extra[1][i*nz+j]+=w*D;extra[2][i*nz+j]+=w*size*Math.cos(2*dip);extra[3][i*nz+j]+=w*size*Math.sin(2*dip);extra[4][i*nz+j]+=w*(l[1]?l[1]/l[0]:shear?.5:0);}a=e;if(e>=b)break;loss[i*nz+j]+=drop(columns[c],q)/whole/part.length;q++;}
    s[i*nz+j]+=sum/whole/part.length;
   }
  }
 }
 for(const a of [s,loss,...extra]){smooth(a,sigma/g,nz,nx,1,true);smooth(a,sigma/g,nx,nz,nz,false);}
 const v=new Float32Array(nx*nz),vx=new Float32Array(nx*nz),vz=new Float32Array(nx*nz);let fast=0;
 for(let k=0;k<v.length;k++){v[k]=1/s[k];fast=Math.max(fast,v[k]);}
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const k=i*nz+j,a=Math.max(0,i-1),b=Math.min(nx-1,i+1);vx[k]=(v[b*nz+j]-v[a*nz+j])/((b-a)*g);vz[k]=!j?0:(v[k+(j<nz-1?1:0)]-v[k-1])/((j<nz-1?2:1)*g);}
 let data=null;
 if(bent){
  // Dip is an axis, so its double angle was smoothed. Then the integrals below need vertical slowness.
  const [E,D,X,Y,K]=extra,dip=X.map((x,k)=>x||Y[k]?.5*Math.atan2(Y[k],x):0),fields=[v,E,D,dip,K],wrap=a=>a-Math.PI*Math.round(a/Math.PI);data=new Float32Array(16*nx*nz);
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
   const k=i*nz+j,a=Math.max(0,i-1),b=Math.min(nx-1,i+1),lo=k-(j?1:0),hi=k+(j<nz-1?1:0),still=Math.abs(E[k])+Math.abs(D[k])<1e-6;
   fields.forEach((f,t)=>{const turn=t===3?wrap:q=>q;data[16*k+t]=still&&t&&t<4?0:f[k];data[16*k+5+t]=turn(f[b*nz+j]-f[a*nz+j])/((b-a)*g);data[16*k+10+t]=!j?0:turn(f[hi]-f[lo])/((hi-lo)*g);});data[16*k+15]=loss[k];
   s[k]/=still?1:rayShape(E[k],D[k],K[k],dip[k],shear)[0];fast=Math.max(fast,v[k]*Math.sqrt(1+(shear?Math.max(0,E[k]-D[k])/(2*K[k]*K[k]):2*Math.max(0,E[k],D[k]))));
  }
 }
 // Running integrals of smoothed slowness and loss.
 const S=new Float64Array(nx*nz),Q=new Float64Array(nx*nz);
 for(let i=0;i<nx;i++)for(let j=1;j<nz;j++){const k=i*nz+j;S[k]=S[k-1]+(s[k]+s[k-1])*g/2;Q[k]=Q[k-1]+(loss[k]+loss[k-1])*g/2;}
 const at=(a,x,z)=>{const u=Math.max(0,Math.min(nx-1.001,(x-x0)/g)),w=Math.max(0,Math.min(nz-1.001,z/g)),i=Math.floor(u),j=Math.floor(w),p=u-i,q=w-j,k=i*nz+j;return (a[k]*(1-q)+a[k+1]*q)*(1-p)+(a[k+nz]*(1-q)+a[k+nz+1]*q)*p;};
 // Integral over a node interval, with the slowness varying linearly inside it.
 const run=(a,A,x,z)=>{const u=Math.max(0,Math.min(nx-1.001,(x-x0)/g)),w=Math.max(0,Math.min(nz-1.001,z/g)),i=Math.floor(u),j=Math.floor(w),p=u-i,q=w-j,f=k=>A[k]+g*(a[k]*q+(a[k+1]-a[k])*q*q/2);return f(i*nz+j)*(1-p)+f(i*nz+j+nz)*p;};
 const speeds=columns.map(c=>speed(c,bent)),exact=(c,z)=>{const {cuts}=columns[c],v=speeds[c];let t=0,l=0,a=0;for(let k=0;;k++){const e=Math.min(z,cuts[k]??Infinity);t+=(e-a)/v[k];a=e;if(e>=z)break;l+=drop(columns[c],k);}return [t,l];};
 // Time and loss to add at a point for a vertical ray.
 const correct=(x,z,below=z)=>{const u=Math.max(0,Math.min(columns.length-1,(x-x0)/hx)),i=Math.min(columns.length-1,Math.floor(u+1e-6)),j=Math.min(columns.length-1,i+1),p=Math.max(0,u-i),a=exact(i,z),b=p>1e-6?exact(j,z):a;return [a[0]*(1-p)+b[0]*p-run(s,S,x,z),a[1]*(1-p)+b[1]*p-run(loss,Q,x,below)];};
 return {...(bent?{shear,look:rayLook({x0,g,nx,nz},data,shear),rock:(x,z)=>{const k=16*(Math.max(0,Math.min(nx-1,Math.round((x-x0)/g)))*nz+Math.max(0,Math.min(nz-1,Math.round(z/g)))),r=(q,s)=>Math.round(q/s)*s;return rayCurve(r(data[k+1],.005),r(data[k+2],.005),r(data[k+3],Math.PI/180),r(data[k+4],.02),shear);}}:{}),x0,g,nx,nz,v,vx,vz,loss,fast,bottom:(nz-1)*g,width:(nx-1)*g,speed:(x,z)=>1/at(s,x,z),correct};
}

// Reflecting elements: horizontal ones under each column and vertical ones between columns. Together their
// normals add up to the true interface, so dips and steep walls need no separate geometry.
function rayFaces(model,elastic){
 const {columns,hx,x0,edge=0}=model,x=[],z=[],nx=[],nz=[],type=[],col=[],pairs=new Map(),list=[],weak=(a,b)=>a===b||Math.abs(Math.log(a[0]*a[2]/(b[0]*b[2])))<2e-4&&Math.abs(Math.log(a[0]/b[0]))<2e-4&&(!elastic||Math.abs(a[1]-b[1])<=2e-4*b[0])&&(!model.aniso||Math.abs((a[3]||0)-(b[3]||0))<.005&&Math.abs((a[4]||0)-(b[4]||0))<.005&&Math.abs(Math.sin((a[5]||0)-(b[5]||0)))*(Math.abs(a[3]||0)+Math.abs(a[4]||0))<.02);
 const last=(columns.length-1)*hx,taper=q=>{const d=Math.min(q,last-q)/Math.max(hx,edge);return d>=1?1:.5-.5*Math.cos(Math.PI*Math.max(0,d));};
 const add=(px,pz,u,w,a,b,i)=>{const key=a.join()+'/'+b.join();let id=pairs.get(key);if(id===undefined){id=list.length;pairs.set(key,id);list.push([a,b]);}const f=taper(px-x0);if(!f)return;x.push(px);z.push(pz);nx.push(u*f);nz.push(w*f);type.push(id);col.push(i);};
 columns.forEach(({cuts,layers},i)=>{
  const px=x0+i*hx;cuts.forEach((c,k)=>{if(!weak(layers[k],layers[k+1]))add(px,c,0,hx,layers[k],layers[k+1],i);});
  const next=columns[i+1];if(!next||next===columns[i])return;
  let a=0,p=0,q=0;while(a<model.bottom){
   const b=Math.min(cuts[p]??Infinity,next.cuts[q]??Infinity,model.bottom),l=layers[p],r=next.layers[q];
   if(b-a>1e-6&&!weak(l,r)){const n=Math.ceil((b-a)/hx);for(let k=0;k<n;k++)add(px+hx/2,a+(k+.5)*(b-a)/n,(b-a)/n,0,l,r,i);}
   if(cuts[p]===b)p++;if(next.cuts[q]===b)q++;a=b;
  }
 });
 return {x:Float64Array.from(x),z:Float64Array.from(z),nx:Float32Array.from(nx),nz:Float32Array.from(nz),type:Int32Array.from(type),col:Int32Array.from(col),pairs:list};
}

// Points grouped by x and sorted in depth, for fast lookup by ray cells.
function rayTargets(x,z){
 const order=Array.from(x,(_,i)=>i).sort((a,b)=>x[a]-x[b]||z[a]-z[b]),xs=[],start=[],id=Int32Array.from(order),depth=Float64Array.from(order,i=>z[i]);
 order.forEach((o,i)=>{if(!xs.length||x[o]!==xs.at(-1)){xs.push(x[o]);start.push(i);}});start.push(order.length);
 return {xs:Float64Array.from(xs),start:Int32Array.from(start),id,depth,size:order.length};
}

// Shoot an adaptive fan from one point and record every arrival at the targets.
// image traces the surface ghost as rays from a mirrored source with opposite sign.
function rayFan(m,source,targets,{time,span=105,image=false,cap,spacing=60,record=false}){
 const {x0,g,nx,nz,v,vx,vz,loss,fast}=m,dt=Math.min(.01,2*g/fast),steps=Math.ceil(time/dt)+1,F=4,zs=image?-source.z:source.z,xs=source.x;
 let V=0,VX=0,VZ=0,E=0;
 const look=(x,z)=>{const flip=z<0;if(flip)z=-z;let u=(x-x0)/g,w=z/g;u=u<0?0:u>nx-1.001?nx-1.001:u;w=w>nz-1.001?nz-1.001:w;const i=u|0,j=w|0,p=u-i,q=w-j,k=i*nz+j,a=(1-p)*(1-q),b=(1-p)*q,c=p*(1-q),d=p*q;V=a*v[k]+b*v[k+1]+c*v[k+nz]+d*v[k+nz+1];VX=a*vx[k]+b*vx[k+1]+c*vx[k+nz]+d*vx[k+nz+1];VZ=a*vz[k]+b*vz[k+1]+c*vz[k+nz]+d*vz[k+nz+1];E=a*loss[k]+b*loss[k+1]+c*loss[k+nz]+d*loss[k+nz+1];if(flip)VZ=-VZ;};
 const left=x0-g,right=x0+m.width+g,floor=m.bottom,buffer=new Float32Array(steps*F);
 const shoot=m.look?angle=>{
  // In anisotropic rock energy leaves at an angle to the wavefront normal a.
  let x=xs,z=zs,a=angle,l=0,n=0,below=z>=0&&!image,way=0;const r=new Float64Array(4),k=[0,0,0,0].map(()=>new Float64Array(4)),rate=(x,z,a,to)=>{const [c,ca,cx,cz,e]=m.look(x,z,a),S=Math.sin(a),C=Math.cos(a);to[0]=c*S+ca*C;to[1]=c*C-ca*S;to[2]=cz*S-cx*C;to[3]=e*Math.abs(to[1]);};
  for(;n<steps;){
   const o=n*F;buffer[o]=x;buffer[o+1]=z;buffer[o+2]=a;buffer[o+3]=l;n++;
   if(x<left||x>right||z>floor||z<(below?0:zs)-1e-3)break;if(z>0)below=true;
   rate(x,z,a,k[0]);const side=k[0][1]>=0?1:-1;if(way&&side!==way)break;way=side;
   rate(x+dt/2*k[0][0],z+dt/2*k[0][1],a+dt/2*k[0][2],k[1]);rate(x+dt/2*k[1][0],z+dt/2*k[1][1],a+dt/2*k[1][2],k[2]);rate(x+dt*k[2][0],z+dt*k[2][1],a+dt*k[2][2],k[3]);
   for(let t=0;t<4;t++)r[t]=dt/6*(k[0][t]+2*k[1][t]+2*k[2][t]+k[3][t]);x+=r[0];z+=r[1];a+=r[2];l+=r[3];
  }
  return {angle,n,p:buffer.slice(0,n*F)};
 }:angle=>{
  let x=xs,z=zs,a=angle,l=0,n=0,below=z>=0&&!image;const way=Math.cos(a)>=0;
  for(;n<steps;){
   const o=n*F;buffer[o]=x;buffer[o+1]=z;buffer[o+2]=a;buffer[o+3]=l;n++;
   if(x<left||x>right||z>floor||z<(below?0:zs)-1e-3)break;if(z>0)below=true;
   // Smoothing turns wide-angle rays back above an interface. That would repeat its own reflection.
   if(Math.cos(a)>=0!==way)break;
   let S=Math.sin(a),C=Math.cos(a);look(x,z);const x1=V*S,z1=V*C,a1=VZ*S-VX*C,l1=E*Math.abs(z1);
   let b=a+dt/2*a1;S=Math.sin(b);C=Math.cos(b);look(x+dt/2*x1,z+dt/2*z1);const x2=V*S,z2=V*C,a2=VZ*S-VX*C,l2=E*Math.abs(z2);
   b=a+dt/2*a2;S=Math.sin(b);C=Math.cos(b);look(x+dt/2*x2,z+dt/2*z2);const x3=V*S,z3=V*C,a3=VZ*S-VX*C,l3=E*Math.abs(z3);
   b=a+dt*a3;S=Math.sin(b);C=Math.cos(b);look(x+dt*x3,z+dt*z3);const x4=V*S,z4=V*C,a4=VZ*S-VX*C,l4=E*Math.abs(z4);
   x+=dt/6*(x1+2*x2+2*x3+x4);z+=dt/6*(z1+2*z2+2*z3+z4);a+=dt/6*(a1+2*a2+2*a3+a4);l+=dt/6*(l1+2*l2+2*l3+l4);
  }
  return {angle,n,p:buffer.slice(0,n*F)};
 };
 // Add rays where neighbours drift apart.
 const first=Math.PI/180,rays=[],apart=(a,b)=>{const n=Math.min(a.n,b.n);for(let i=1;i<n;i+=3)if(Math.hypot(a.p[i*F]-b.p[i*F],a.p[i*F+1]-b.p[i*F+1])>spacing)return true;return false;};
 const split=(a,b,depth)=>{if(!depth||rays.length>6000||!apart(a,b))return;const c=shoot((a.angle+b.angle)/2);split(a,c,depth-1);rays.push(c);split(c,b,depth-1);};
 let before=null;const half=Math.round(span);for(let i=-half;i<=half;i++){const r=shoot(i*first);if(before)split(before,r,7);rays.push(r);before=r;}
 look(xs,Math.abs(zs));const v0=V;
 // Spreading J = dn/dγ from both neighbours. A sign change marks a caustic.
 for(let i=0;i<rays.length;i++){
  const a=rays[Math.max(0,i-1)],r=rays[i],b=rays[Math.min(rays.length-1,i+1)],J=r.J=new Float32Array(r.n),G=r.G=new Float32Array(r.n).fill(1),K=r.K=new (m.look?Int8Array:Uint8Array)(r.n);let k=0,sign=1;
  for(let j=1;j<r.n;j++){
   const A=j<a.n?a:r,B=j<b.n?b:r,o=j*F,width=(B.p[o]-A.p[o])*Math.cos(r.p[o+2])-(B.p[o+1]-A.p[o+1])*Math.sin(r.p[o+2]);
   if(A===B){J[j]=J[j-1];G[j]=G[j-1];}else{J[j]=width/(B.angle-A.angle);G[j]=(B.p[o+2]-A.p[o+2])/(B.angle-A.angle);}if(m.shear&&j===1&&J[1]<0){
    // S wavefronts can start folded where epsilon and delta differ much.
    sign=-1;k=-1;}if(J[j]*sign<0){sign=-sign;k++;}K[j]=k;
  }
 }
 const {xs:tx,start,id,depth,size}=targets,head=new Int32Array(size).fill(-1);let room=Math.max(1024,size*2),count=0;
 let next=new Int32Array(room),T=new Float32Array(room),amp=new Float32Array(room),dir=new Float32Array(room),out=new Float32Array(room),width=new Float32Array(room),bend=new Float32Array(room),kmah=new Uint8Array(room);
 const grow=()=>{room*=2;const c=a=>{const b=new a.constructor(room);b.set(a);return b;};next=c(next);T=c(T);amp=c(amp);dir=c(dir);out=c(out);width=c(width);bend=c(bend);kmah=c(kmah);};
 const find=q=>{let a=0,b=tx.length;while(a<b){const c=(a+b)>>1;if(tx[c]<q)a=c+1;else b=c;}return a;};
 // Interpolate time, direction, loss, take-off angle, J, caustic count and turn of the direction onto targets inside a triangle.
 // Shared edges are always evaluated from the same end, so neighbouring triangles leave no gaps.
 const edge=(ax,az,bx,bz,x)=>ax<bx||ax===bx&&az<bz?az+(bz-az)*((x-ax)/(bx-ax)):bz+(az-bz)*((x-bx)/(ax-bx));
 const triangle=(ra,ia,rb,ib,rc,ic)=>{
  const A=ra.p,B=rb.p,C=rc.p,a=ia*F,b=ib*F,c=ic*F,ax=A[a],az=A[a+1],bx=B[b],bz=B[b+1],cx=C[c],cz=C[c+1],lo=Math.min(ax,bx,cx),hi=Math.max(ax,bx,cx);
  if(!(hi>lo)||az<0&&bz<0&&cz<0)return;const area=(bx-ax)*(cz-az)-(cx-ax)*(bz-az);if(!area)return;
  for(let q=find(lo);q<tx.length&&tx[q]<hi;q++){
   const x=tx[q],A1=ax<=x,B1=bx<=x,C1=cx<=x;let e,f;
   if(A1!==B1){e=edge(ax,az,bx,bz,x);f=B1!==C1?edge(bx,bz,cx,cz,x):edge(cx,cz,ax,az,x);}else if(B1!==C1){e=edge(bx,bz,cx,cz,x);f=edge(cx,cz,ax,az,x);}else continue;
   if(e>f){const t=e;e=f;f=t;}
   let i=start[q],j=start[q+1];const stop=j;while(i<j){const m=(i+j)>>1;if(depth[m]<e)i=m+1;else j=m;}
   for(;i<stop&&depth[i]<f;i++){
    const z=depth[i],u=((x-ax)*(cz-az)-(cx-ax)*(z-az))/area,v=((bx-ax)*(z-az)-(x-ax)*(bz-az))/area,w=1-u-v,t=(ia*w+ib*u+ic*v)*dt;if(t>time)continue;
    if(count===room)grow();const o=id[i],J=Math.abs(ra.J[ia])*w+Math.abs(rb.J[ib])*u+Math.abs(rc.J[ic])*v;next[count]=head[o];head[o]=count;
    T[count]=t;dir[count]=A[a+2]*w+B[b+2]*u+C[c+2]*v;out[count]=ra.angle*w+rb.angle*u+rc.angle*v;amp[count]=sign*Math.exp(-(A[a+3]*w+B[b+3]*u+C[c+3]*v));width[count]=Math.max(0,J);bend[count]=ra.G[ia]*w+rb.G[ib]*u+rc.G[ic]*v;kmah[count]=Math.round(ra.K[ia]*w+rb.K[ib]*u+rc.K[ic]*v);count++;
   }
  }
 };
 // Cells take several time steps, small near the source where wavefronts are strongly curved.
 const sign=(image?-1:1)/Math.sqrt(v0);
 if(size)for(let i=0;i+1<rays.length;i++){
  const a=rays[i],b=rays[i+1],n=Math.min(a.n,b.n)-1;
  for(let j=0;j<n;){const k=Math.min(n,j+(j<12?1:Math.min(3,j>>3)));if(j)triangle(a,j,b,j,b,k);triangle(a,j,b,k,a,k);j=k;}
 }
 const paths=record?{dt,rays:rays.filter(r=>Math.abs(r.angle/first/3-Math.round(r.angle/first/3))<1e-6).map(r=>{const p=new Float32Array(2*r.n);for(let j=0;j<r.n;j++){p[2*j]=r.p[j*F];p[2*j+1]=r.p[j*F+1];}return p;})}:null;
 return {head,next:next.slice(0,count),T:T.slice(0,count),amp:amp.slice(0,count),dir:dir.slice(0,count),out:out.slice(0,count),width:width.slice(0,count),bend:bend.slice(0,count),kmah:kmah.slice(0,count),count,paths};
}
// Arrivals of the direct fan and its surface ghost at the reflecting faces. Rays end a little above each face, where
// smoothing has not bent them, and continue through the true layers as if those were locally flat. This keeps
// wide-angle and post-critical arrivals. ax and az are the slowness beside the face.
function rayField(m,source,model,faces,reach,shear,options){
 if(m.look)return rayFieldRock(m,source,model,faces,reach,shear,options);
 const own=m.correct(source.x,source.z),fans=[rayFan(m,source,reach.targets,{...options,image:!!options.only})],{columns}=model,v=shear?1:0;if(options.free&&!options.only&&source.z>0)fans.push(rayFan(m,source,reach.targets,{...options,image:true,record:false}));
 // Take-off angles belong to the true velocity beside the point, which can sit on an interface.
 const smoothed=m.speed(source.x,source.z);
 fans.forEach((f,i)=>{
  const image=options.only||i===1;
  f.p=Float32Array.from(f.out,a=>Math.sin(a)/smoothed);for(let a=0;a<f.count;a++){const c=1-(f.p[a]*source.v)**2;f.amp[a]*=c>1e-4?Math.sqrt(Math.abs(Math.cos(f.out[a]))/Math.sqrt(c)):0;}
  f.ax=new Float32Array(f.count);f.az=new Float32Array(f.count);
  for(let q=0;q<f.head.length;q++)for(let a=f.head[q],last=-1;a>=0;a=f.next[a]){
   const p0=Math.sin(f.dir[a])*reach.slow[q],C=Math.cos(f.dir[a]),up=C<0?-1:1,c=columns[faces.col[q]+(faces.nx[q]&&p0<0?1:0)],z=faces.z[q],top=reach.z[q];let low=c.cuts.length;while(low>0&&c.cuts[low-1]>=z-1e-6)low--;
   // Time, distance and its derivative for slowness p between the two depths. Null where a layer is beyond critical.
   let first=0;const cross=p=>{let t=0,x=0,g=0,b=z;for(let k=low;;k--){const e=k?Math.max(top,c.cuts[k-1]):top,u=c.layers[k][v],w=u?1/(u*u):0,h=w-p*p;if(h<=0)return null;const r=Math.sqrt(h);if(k===low)first=r;t+=(b-e)*w/r;x+=(b-e)*p/r;g+=(b-e)*w/(h*r);b=e;if(e<=top)return [t,x,g];}};
   // Near this ray the path above acts like a uniform layer of thickness D, which is negative beyond a focus.
   // Find the slowness p of the ray that lands on the face.
   const w=reach.slow[q]**2,q0=reach.slow[q]*Math.max(1e-4,Math.abs(C)),dp=f.bend[a]*Math.abs(C)*reach.slow[q],J=f.width[a]*(f.kmah[a]&1?-1:1)/C,D=Math.abs(dp)>1e-12?J/dp*q0**3/w:Infinity;
   const miss=(p,s)=>{const r=Math.sqrt(w-p*p);return [D*(p/r-p0/q0)+s[1],D*w/(r*r*r)+s[2],r];};
   let p=p0,s=cross(p),e=null;const turn=Number.isFinite(D)&&(D>0||s&&miss(p,s)[1]<0);
   if(turn&&D>0){
    // It lies between zero and p0. Keep a bracket so that no step passes critical.
    let near=0,far=p0;if(!s)p=.98*p0;for(let i=0;i<30;i++){s=cross(p);e=s&&miss(p,s);if(!e||e[0]*p0>0)far=p;else near=p;let next=e?p-e[0]/e[1]:(near+far)/2;if(!((next-near)*(far-next)>=0))next=(near+far)/2;if(Math.abs(next-p)<1e-11)break;p=next;}s=cross(p);
   }else if(turn)for(let i=0;i<6&&s;i++){const [d,g]=miss(p,s),t=d/g;if(!(Math.abs(p-t)<reach.slow[q])){s=null;break;}p-=t;s=cross(p);if(Math.abs(t)<1e-11)break;}
   if(!s||!(Math.abs(p-p0)<.4*reach.slow[q])){if(last<0)f.head[q]=f.next[a];else f.next[last]=f.next[a];continue;}last=a;
   const near=c.layers[low][v],r=Math.sqrt(Math.max(1e-12,w-p*p)),wide=(turn?(D*w/r**3+s[2])*dp*r/q0:J+dp*s[2])*first*near;if(J*wide<0)f.kmah[a]++;f.width[a]=Math.abs(wide);f.ax[a]=p;f.az[a]=up*first;
   f.T[a]+=up*(turn?s[0]+D*w*(1/r-1/q0):s[0]-p*s[1])+reach.time[q]/raySteep(f.dir[a])+(image?1:-1)*own[0]/raySteep(f.out[a]);f.amp[a]*=1/Math.sqrt(Math.max(options.cap,f.width[a]))*Math.exp(-reach.loss[q]+(image?-1:1)*own[1]);
  }
 });
 return fans;
}
// Grazing rays would exaggerate the time correction.
function raySteep(a){return Math.max(.4,Math.abs(Math.cos(a)));}
function rayReach(m,faces,above){
 const n=faces.x.length,z=new Float64Array(n),time=new Float32Array(n),loss=new Float32Array(n),slow=new Float32Array(n);
 for(let i=0;i<n;i++){const x=faces.x[i];z[i]=Math.max(.3*faces.z[i],faces.z[i]-above);const c=m.correct(x,z[i]);time[i]=c[0];loss[i]=m.correct(x,faces.z[i],z[i])[1];slow[i]=1/m.speed(x,z[i]);}
 return {...(m.look?{curve:Array.from(z,(d,i)=>m.rock(faces.x[i],d))}:{}),z,time,loss,slow,targets:rayTargets(faces.x,z)};
}

// Ricker wavelet, its Hilbert transform, and both after half integration, on lags of dt.
function rayWavelets(freq,dt,reach){
 const n=Math.ceil(reach/dt),w0=2*Math.PI*freq,c=4/(Math.sqrt(Math.PI)*w0**3),N=480,top=4.2*w0,dw=top/N,out=Array.from({length:4},()=>new Float64Array(2*n+1));
 for(let k=-n;k<=n;k++){const t=k*dt;let a=0,b=0,p=0,q=0;for(let i=1;i<=N;i++){const w=i*dw,s=w*w*Math.exp(-((w/w0)**2)),u=w*t,h=Math.sqrt(Math.PI/w);a+=s*Math.cos(u);b+=s*Math.sin(u);p+=s*h*Math.cos(u-Math.PI/4);q+=s*h*Math.sin(u-Math.PI/4);}[a,b,p,q].forEach((v,j)=>{out[j][k+n]=v*c*dw;});}
 return {n,wave:out[0],hilbert:out[1],half:out[2],halfHilbert:out[3]};
}

function rayPlan({model,freq,elastic}){
 const speeds=model.columns.flatMap(c=>c.layers.map(l=>l[0])).sort((a,b)=>a-b),middle=speeds[speeds.length>>1];
 return {sigma:Math.max(1.5*model.hx,.05*middle/freq),cap:.5*middle/freq,shear:elastic};
}
// Traces for each shot over its live stations: pressure, and for elastic runs vertical and horizontal velocity with PS waves.
// pressure: only the pressure of P waves, without converted waves.
// block selects part of the larger of the two sets, so that several workers can share a run.
function rayGathers({model,shots,stations,live,freq,record,sample,free=true,elastic=false,direct=true,pressure=false,block=[0,1],memory=1.2e8},progress=()=>{}){
 const bent=!!model.aniso;
 // The acoustic relation has no S velocity along the axis.
 if(bent&&!elastic){const dry=new Map(),still=l=>{if(!dry.has(l))dry.set(l,l.map((v,i)=>i===1?0:v));return dry.get(l);},lists=new Map();model={...model,columns:model.columns.map(c=>{if(!lists.has(c))lists.set(c,{cuts:c.cuts,layers:c.layers.map(still)});return lists.get(c);})};}
 const {sigma,cap}=rayPlan({model,freq,elastic}),P=rayMedium(model,false,sigma),S=elastic&&!pressure?rayMedium(model,true,.6*sigma):null,faces=rayFaces(model,elastic),count=faces.x.length,reachP=rayReach(P,faces,3.5*sigma),reachS=S&&rayReach(S,faces,.6*3.5*sigma);
 const layer=(x,z,deep)=>{const c=model.columns[Math.max(0,Math.min(model.columns.length-1,Math.round((x-model.x0)/model.hx)))];let k=0;while(k<c.cuts.length&&(deep?c.cuts[k]<=z+1e-6:c.cuts[k]<z-1e-6))k++;return c.layers[k];};
 // Coefficient tables against the sine of incidence, from either side. Grids have too many contrasts for tables, so weak ones use the linear form.
 const M=200,table=(id,back)=>{
  let t;
  const [a,b]=back?[faces.pairs[id][1],faces.pairs[id][0]]:faces.pairs[id];t=new Float32Array(4*(M+1));
  const strong=Math.abs(Math.log(a[0]*a[2]/(b[0]*b[2])))>.15||faces.pairs.length<3000,A=[a[0],elastic?a[1]:0,a[2]],B=[b[0],elastic?b[1]:0,b[2]];
  for(let i=0;i<=M;i++){
   const s=Math.min(.9995,i/M),p=s/a[0];let r;
   if(strong||s>.8)r=rayCoefficients(A,B,p);
   else{const v=(A[0]+B[0])/2,w=(A[1]+B[1])/2,d=(A[2]+B[2])/2,dv=(B[0]-A[0])/v,ds=w?(B[1]-A[1])/w:0,dr=(B[2]-A[2])/d,q=w*w*p*p,c2=1-s*s,e=Math.sqrt(1-q),h=Math.sqrt(c2);r=[.5*(1-4*q)*dr+dv/(2*c2)-4*q*ds,0,w?-p*v/(2*e)*((1-2*q+2*w*e*h/v)*dr-(4*q-4*w*e*h/v)*ds):0,0];}
   // Scale PS to energy flux.
   const c=Math.sqrt(1-s*s),e=elastic&&a[1]?Math.sqrt(Math.max(0,1-(p*a[1])**2)):0,f=e?Math.sqrt(a[1]*e/(a[0]*c)):0;t.set([r[0],r[1],r[2]*f,r[3]*f],4*i);
  }
  return t;
 };
 // Tables for one side of a pair of rocks, whose axes make an angle with the reflecting direction. The sine is taken of the
 // largest slowness along the interface.
 // Dip matters only against the reflecting direction, in steps of 4°, so layers that follow a fold share their tables.
 const plain=[],lean=[],flat=bent?new Map():null;if(bent)faces.pairs.forEach((q,i)=>{const r=q.map(l=>[l[0],elastic?l[1]:0,l[2],l[3]||0,l[4]||0]),key=r.join('/');if(!flat.has(key))flat.set(key,{id:flat.size,rocks:r});plain[i]=flat.get(key).id;lean[i]=q.map(l=>rayBent(l)?(l[5]||0)*180/Math.PI:NaN);});
 const sorts=bent?[...flat.values()]:[],tilt=(dip,turn,flip)=>{if(dip!==dip)return 0;const a=Math.round((dip+turn)*flip/4)%45;return a<0?a+45:a;};
 const rockTable=(id,back,ta,tb)=>{
  const lay=(r,k)=>[...r,(k>22?k-45:k)*4*Math.PI/180],[A,B]=sorts[id].rocks,[a,b]=back?[lay(B,tb),lay(A,ta)]:[lay(A,ta),lay(B,tb)],seeds=[{},{}],strong=sorts.length<3000||Math.abs(Math.log(a[0]*a[2]/(b[0]*b[2])))>.15,top=rayRockCurve(a,false).top/a[0],t=new Float32Array(4*(M+1));
  for(let i=0;i<=M;i++){const s=Math.min(.9995,i/M);t.set(rayRockCoefficients(a,b,s*top,!strong&&s<=.8,seeds),4*i);}
  t.top=top;return t;
 };
 const time=record+.02,fan={time,free,cap,span:105,elastic},swap=stations.length<shots.length,kept=swap?stations:shots,moving=swap?shots:stations,from=Math.floor(block[0]*moving.length),to=Math.floor(block[1]*moving.length);
 const tf=Math.min(1,20/freq,sample)/1000,ratio=Math.max(1,Math.round(sample/1000/tf)),dt=sample/1000/ratio,ns=Math.floor(record*1000/sample+1e-9)+1,nt=(ns-1)*ratio+1,waves=rayWavelets(freq,dt,6/freq);
 const pairs=[];live.forEach((l,s)=>l.forEach((r,c)=>{const m=swap?s:r;if(m>=from&&m<to)pairs.push([s,r,c]);}));
 const byMoving=new Map();for(const p of pairs){const m=swap?p[0]:p[1];if(!byMoving.has(m))byMoving.set(m,[]);byMoving.get(m).push(p);}
 const result=pairs.map(([s,,c])=>({shot:s,channel:c,data:new Float32Array((elastic&&!pressure?3:1)*ns)})),slot=new Map(pairs.map(([s,r],i)=>[s*stations.length+r,i]));
 const spread=(out,offset,wave,at,scale)=>{const k0=at/dt;for(let j=Math.max(0,Math.ceil((k0-waves.n+1)/ratio));j<ns&&j*ratio<k0+waves.n-1;j++){const q=j*ratio-k0+waves.n,i=Math.floor(q),f=q-i;out[offset+j]+=scale*(wave[i]*(1-f)+wave[i+1]*f);}};
 // Memory for stored fields sets how many are kept at once.
 const room=Math.max(1,Math.floor(memory/(Math.max(1,count)*(free?3:1.6)*(S&&swap?2:1)*21+1))),chunks=pressure?1:Math.ceil(kept.length/room);let done=0,paths=null;
 // A receiver on the seabed sees reflections from the rock side and its surface ghost from the water side.
 const role=(point,isShot,record=false)=>{
  if(isShot||!point.bed)return local(point,isShot,record);
  const deep={...point,z:point.z+.01},rock=local(deep,false,record,{free:false,span:90});if(free){const [v]=layer(point.x,point.z-.01,false),up={...point,z:point.z-.01,v,rock:layer(point.x,point.z-.01,false)};rock.P.push(rayField(P,up,model,faces,reachP,false,{...fan,only:true})[0]);}return rock;
 },local=(point,isShot,record,extra={})=>{const stone=layer(point.x,point.z,!!point.bed),[v,s]=stone;return {P:rayField(P,{...point,v,rock:stone},model,faces,reachP,false,{...fan,...extra,record}),S:!isShot&&S&&s?rayField(S,{...point,v:s,rock:stone},model,faces,reachS,true,{...fan,...extra,free:false}):[]};};
 // A reflection samples the coefficient over its Fresnel zone, not at one angle. That matters near the critical angle.
 // K is the phase curvature against the sine of incidence. Tables come in steps of a factor of two.
 const few=(bent?sorts:faces.pairs).length<300,soft=bent?new Map():[],smoothed=(id,back,K,ta=0,tb=0)=>{
  const level=few&&K<2896?Math.max(1,Math.round(Math.log2(K))):0,key=((2*id+back)*2025+45*ta+tb)*16+level;let t=bent?soft.get(key):soft[key];if(t)return t;if(!level){if(!bent)return soft[key]=table(id,back);soft.set(key,t=rockTable(id,back,ta,tb));return t;}
  const base=smoothed(id,back,Infinity,ta,tb),k=2**level,beta=.4,reach=Math.min(2*M,Math.ceil(M*Math.sqrt(9/(beta*k)))),wr=new Float64Array(reach+1),wi=new Float64Array(reach+1);t=new Float32Array(base.length);
  for(let l=0;l<=reach;l++){const x=k*(l/M)**2;wr[l]=Math.exp(-beta*x)*Math.cos(x);wi[l]=-Math.exp(-beta*x)*Math.sin(x);}
  for(let i=0;i<=M;i++){let n=0,m=0,a=0,b=0,c=0,d=0;for(let q=Math.max(1-M,i-reach);q<=Math.min(M-1,i+reach);q++){const l=Math.abs(q-i),y=wr[l],z=wi[l],o=4*Math.abs(q),w=q<0?-1:1;n+=y;m+=z;a+=base[o]*y-base[o+1]*z;b+=base[o]*z+base[o+1]*y;c+=w*(base[o+2]*y-base[o+3]*z);d+=w*(base[o+2]*z+base[o+3]*y);}
   const e=n*n+m*m;t[4*i]=(a*n+b*m)/e;t[4*i+1]=(b*n-a*m)/e;t[4*i+2]=(c*n+d*m)/e;t[4*i+3]=(d*n-c*m)/e;}
  t.top=base.top;if(bent)soft.set(key,t);else soft[key]=t;return t;
 };
 const parts=elastic&&!pressure?3:1,sums=Array.from({length:parts},()=>[new Float64Array(nt+1),new Float64Array(nt+1)]),turn=[[1,0],[0,-1],[-1,0],[0,1]];
 // A: incident P from the shot. B: P or S from the receiver, with one factor per component for its arrival direction.
 const skew=faces.pairs.map(q=>q.some(rayBent)),above=faces.pairs.map(q=>q[0]),below=faces.pairs.map(q=>q[1]),sum=(A,B,scale,shear,v0,v1)=>{
  for(const a of A)for(const b of B)for(let q=0;q<count;q++){
   // The sum of both slownesses is the slope of total time in any rock, so it still points along the reflecting direction.
   if(a.head[q]<0||b.head[q]<0)continue;
   const u=faces.nx[q],w=faces.nz[q],type=faces.type[q],over=above[type],under=below[type];
   for(let i=a.head[q];i>=0;i=a.next[i])for(let j=b.head[q];j>=0;j=b.next[j]){
    const at=(a.T[i]+b.T[j])/dt;if(!(at>=0&&at<nt))continue;
    const ax=a.ax[i],az=a.az[i];let qx=ax+b.ax[j],qz=az+b.az[j];const size=Math.sqrt(qx*qx+qz*qz);if(size<1e-9)continue;qx/=size;qz/=size;
    const face=u*qx+w*qz;if(!face)continue;
    // The bisector of the two rays serves as the normal.
    const p=ax*qz-az*qx,back=face<0?1:0,near=back?under:over,vp=near[0],vs=near[1];let kind=type,ta=0,tb=0;if(bent){kind=plain[type];if(skew[type]){const turn=Math.atan2(qx,qz)*180/Math.PI,flip=p<0?-1:1;ta=tilt(lean[type][0],turn,flip);tb=tilt(lean[type][1],turn,flip);}}
    const top=bent?smoothed(kind,back,Infinity,ta,tb).top:0,si=Math.abs(p)*(bent?1/top:vp);if(si>=.9995||shear&&!vs)continue;
    const so=shear?Math.abs(p)*vs:si,c2=1-si*si,K=Math.PI*freq*(a.width[i]*v0+b.width[j]*v1)/c2*(bent?top*top:1/(vp*vp));
    const t=smoothed(kind,back,Math.max(1,K),ta,tb),e=si*M,k=e|0,f=e-k,o=4*k+(shear?2:0),r=t[o]*(1-f)+t[o+4]*f,m=t[o+1]*(1-f)+t[o+5]*f;
    const W=scale*a.amp[i]*b.amp[j]*Math.abs(face)*(bent?a.aim[i]*Math.sqrt(Math.abs((a.gx[i]*qx+a.gz[i]*qz)*(b.gx[j]*qx+b.gz[j]*qz))/(vp*(shear?vs:vp))):Math.sqrt(Math.sqrt(c2*(1-so*so))))*(shear&&p<0?-1:1),g4=(a.kmah[i]+b.kmah[j])&3,x=W*(g4===0?r:g4===1?m:g4===2?-r:-m),y=W*(g4===0?m:g4===1?-r:g4===2?-m:r),n=at|0,z=at-n;
    for(let g=0;g<parts;g++){let X=x,Y=y;if(b.sides){const l=2*(g*b.count+j),c=b.sides[l],s=b.sides[l+1];if(!c&&!s)continue;X=x*c-y*s;Y=x*s+y*c;}const re=sums[g][0],im=sums[g][1];re[n]+=X*(1-z);re[n+1]+=X*z;im[n]+=Y*(1-z);im[n+1]+=Y*z;}
   }
  }
 };
 // Pressure, vertical and horizontal velocity of an arrival leaving the receiver at angle f.out. The wave travels the other way.
 // A surface ghost arrives from above. Pressure in rock is the mean normal stress in the plane, as in the elastic solver.
 const responses=new Map(),N=600,response=(water,rock,from)=>{
  const key=[from,...(water||[]),...rock].join();let t=responses.get(key);if(t)return t;
  const tilted=rayBent(rock),v=from==='water'?water[0]:tilted?rock[from==='S'?1:0]/rayRockCurve(rock,from==='S').top:rock[from==='S'?1:0];t={v,a:new Float32Array(6*(2*N+2))};
  for(let i=0;i<=2*N;i++)(tilted?rayRockSurface:raySurface)(water,rock,Math.max(-.9999,Math.min(.9999,i/N-1))/v,from).forEach((c,g)=>t.a.set(c,6*i+2*g));
  responses.set(key,t);return t;
 };
 const sides=(f,shear,image,station,water,rock,scale)=>{
  if(f.sides)return;const tilted=rayBent(rock),ends=tilted&&rayEnds(rock,shear,elastic),end=[0,0,0,0,0];
  const s=f.sides=new Float32Array(2*parts*f.count),surface=station.bed||elastic&&free&&rock[1]&&station.z<.1*rock[1]/freq;
  const table=surface&&!(image&&!station.bed)?response(station.bed?water:null,rock,shear?'S':image?'water':'P'):null,turned=shear&&!tilted?-scale:scale;
  for(let j=0;j<f.count;j++){
   const S=Math.sin(f.out[j]),C=Math.cos(f.out[j]),put=(g,a)=>{if(g<parts){s[2*(g*f.count+j)]=a[0]*scale;s[2*(g*f.count+j)+1]=a[1]*scale;}};
   if(table){const e=Math.max(0,Math.min(2*N-1e-3,N*(1-f.p[j]*table.v))),k=e|0,w=e-k,{a}=table;for(let g=0;g<parts;g++)for(let c=0;c<2;c++)s[2*(g*f.count+j)+c]=turned*(a[6*k+2*g+c]*(1-w)+a[6*k+6+2*g+c]*w);if(!station.bed&&tilted){ends(-f.p[j],!!f.up[j]===image?1:0,end);put(0,[end[1]*(shear?rock[2]*rock[1]:1/scale),0]);}else if(!station.bed&&!shear)put(0,[(1-(rock[1]/rock[0])**2)/scale,0]);}
   else if(tilted){
    // The recorded wave travels the other way than the traced one.
    ends(-f.p[j],!!f.up[j]===image?1:0,end);put(0,[end[1]*(shear?rock[2]*rock[1]:elastic?1/scale:1),0]);if(!surface){put(1,[end[2],0]);put(2,[end[3],0]);}}
   else if(shear){put(1,[-S,0]);put(2,[C,0]);}
   else{put(0,[(1-(rock[1]/rock[0])**2)/scale,0]);if(!surface){put(1,[image?C:-C,0]);put(2,[-S,0]);}}
  }
 };
 // Seabed response to the direct wave, averaged over its Fresnel zone like the reflections. S is the sine of incidence.
 const seabed=(water,rock,S,distance)=>{
  const K=Math.max(1,Math.PI*freq*distance/(Math.max(.02,1-S*S)*water[0])),steps=Math.min(150,Math.max(40,Math.ceil(6*Math.sqrt(K)))),out=Array.from({length:parts},()=>[0,0]);let n=0,m=0;
  for(let q=-steps+.5;q<steps;q++){const u=q/steps-S,x=K*u*u;if(.4*x>9)continue;const g=Math.exp(-.4*x),a=g*Math.cos(x),b=-g*Math.sin(x),w=(rayBent(rock)?rayRockSurface:raySurface)(water,rock,q/steps/water[0],'water');n+=a;m+=b;for(let k=0;k<parts;k++){out[k][0]+=w[k][0]*a-w[k][1]*b;out[k][1]+=w[k][0]*b+w[k][1]*a;}}
  const e=n*n+m*m;return out.map(([x,y])=>[(x*n+y*m)/e,(y*n-x*m)/e]);
 };
 const flush=out=>sums.forEach(([re,im],g)=>{
  const offset=g*ns;
  const {n,wave,hilbert}=waves;
  for(let k=0;k<=nt;k++){const x=re[k],y=im[k];if(!x&&!y)continue;re[k]=im[k]=0;for(let j=Math.max(0,Math.ceil((k-n)/ratio));j<ns&&j*ratio<=k+n;j++){const q=j*ratio-k+n;out[offset+j]+=x*wave[q]+y*hilbert[q];}}
 });
 const first=layer=>layer.cuts[0]??Infinity,open=(a,b)=>{const lo=Math.floor((Math.min(a.x,b.x)-model.x0)/model.hx),hi=Math.ceil((Math.max(a.x,b.x)-model.x0)/model.hx),z=Math.max(a.z,b.z);for(let i=Math.max(0,lo);i<=Math.min(model.columns.length-1,hi);i++)if(first(model.columns[i])<z-1e-6||model.columns[i].layers[0].some((v,k)=>v!==model.columns[Math.max(0,lo)].layers[0][k]))return false;return true;};
 // Pressure alone needs the same rays from a point whether it is a shot or a receiver. The latest points stay in memory.
 const shared=new Map(),field=(point,isShot,record)=>{if(!pressure||point.bed)return role(point,isShot,record);const key=point.x.toFixed(3)+' '+point.z;let f=shared.get(key);if(f)shared.delete(key);else{f=role(point,isShot,record);if(shared.size>=Math.max(2,room))shared.delete(shared.keys().next().value);}shared.set(key,f);return f;};
 const used=new Set(pairs.map(([s,r])=>swap?r:s));
 for(let chunk=0;chunk<chunks;chunk++){
  const low=chunk*room,saved=pressure?kept:kept.slice(low,low+room).map((p,i)=>used.has(low+i)&&field(p,!swap,!paths&&!swap&&low+i===0&&from===0));
  if(!pressure&&!paths&&!swap&&saved[0])paths=saved[0].P[0].paths;
  for(const [m,list] of byMoving){
   const mine=list.filter(([s,r])=>{const k=swap?r:s;return k>=low&&k<low+saved.length;});
   if(mine.length){
    const near=field(moving[m],swap,swap&&m===0&&!paths);if(!pressure&&swap&&m===0&&!paths)paths=near.P[0].paths;
    for(const [s,r] of mine){
     const k=swap?r:s,other=pressure?field(kept[k],!swap):saved[k-low],A=(swap?near:other),B=(swap?other:near),shot=shots[s],station=stations[r],[vs0,,rs]=layer(shot.x,shot.z),rock=layer(station.x,station.z,!!station.bed),water=station.bed?layer(station.x,station.z-.01,false):rock,[vr,sr,rr]=rock,[vw,,rw]=water,out=result[slot.get(s*stations.length+r)].data;
     const stress=elastic?1-(sr/vr)**2:1,lift=vs0/(4*Math.PI);
     // Each fan is scaled by the impedance on its own side of the seabed.
     B.P.forEach((f,i)=>{const from=i===1&&station.bed?water:rock,[v,,d]=from;if(elastic||station.bed)sides(f,false,i===1,station,water,rock,1/(d*v));else if(rayBent(rock))sides(f,false,i===1,station,water,rock,1);sum(A.P,[f],lift*Math.sqrt(v*d/(vs0*rs)),false,vs0,v);});
     if(S){B.S.forEach(f=>sides(f,true,false,station,water,rock,1));sum(A.P,B.S,lift/Math.sqrt(vs0*rs*rr*sr),true,vs0,sr);}
     flush(out);
     if(direct){
      const lead=vs0/(2*Math.PI*Math.SQRT2),end0=station.bed?{...station,z:station.z-.01}:station;
      // x and z give the direction of travel. The second wavelet carries phase shifts.
      const first=layer(shot.x,shot.z),end=[0,0,0,0,0],put=(at,w,x,z,c=1,s=0,real=null)=>{
       const wave=(g,a)=>{const X=w*(c*a[0]-s*a[1]),Y=w*(c*a[1]+s*a[0]);if(X)spread(out,g*ns,waves.half,at,X);if(Y)spread(out,g*ns,waves.halfHilbert,at,Y);};
       if(station.bed)seabed(water,rock,x,Math.hypot(station.x-shot.x,end0.z-shot.z)).forEach((a,g)=>wave(g,[a[0]/(rw*vw),a[1]/(rw*vw)]));
       else if(real&&rayBent(rock)){rayEnds(rock,false,elastic)(real[0],real[1],end);wave(0,[end[1],0]);if(elastic){wave(1,[end[2]/(rr*vr),0]);wave(2,[end[3]/(rr*vr),0]);}}
       else{wave(0,[stress,0]);if(elastic){wave(1,[z/(rr*vr),0]);wave(2,[x/(rr*vr),0]);}}
      };
      if(open(shot,end0)){
       // Straight path in the first layer, with its surface ghost.
       if(rayBent(first))for(const image of free&&shot.z>0?[false,true]:[false]){
        const rise=image?shot.z:Math.max(0,shot.z-end0.z),fall=image?end0.z:Math.max(0,end0.z-shot.z),floor=.25*vs0/freq/Math.PI;if(!rise&&!fall&&station.x===shot.x){put(floor/vs0,lead/Math.sqrt(floor*vs0),0,0);continue;}const q=rayStraight(first,station.x-shot.x,rise,fall);rayEnds(first,false,elastic)(q.p,rise>0?1:0,end);
        put(Math.max(q.time,floor/vs0),(image?-1:1)*end[0]*lead/Math.sqrt(Math.max(floor,q.width)*vs0),0,0,1,0,[q.p,fall>0?0:1]);
       }else for(const [z,sign] of free?[[shot.z,1],[-shot.z,-1]]:[[shot.z,1]]){const d=Math.max(.25*vs0/freq/Math.PI,Math.hypot(station.x-shot.x,station.z-z));put(d/vs0,sign*lead/Math.sqrt(d*vs0),(station.x-shot.x)/d,(station.z-z)/d);}
      }else{
       const spot=rayTargets([end0.x],[end0.z]),own=P.correct(shot.x,shot.z),last=P.correct(end0.x,end0.z);
       for(const image of free&&shot.z>0?[false,true]:[false]){
        const a=rayFan(P,shot,spot,{...fan,span:180,image});
        for(let i=a.head[0];i>=0;i=a.next[i]){const [c,s]=turn[a.kmah[i]&3],way=image?1:-1;let aim=1,real=null;
         if(bent){
          // Spreading and source strength for the slowness of this ray at both ends.
          const O=a.out[i],l=P.look(shot.x,image?-shot.z:shot.z,O),up=l[0]*Math.cos(O)-l[1]*Math.sin(O)<0,p=Math.sin(O)/l[0];a.width[i]*=(l[0]/l[5])**2;rayEnds(first,false,elastic)(p,up!==image?1:0,end);aim=end[0];
          const R=a.dir[i],n=P.look(end0.x,end0.z,R);a.width[i]*=n[0]/n[5];real=[Math.sin(R)/n[0],n[0]*Math.cos(R)-n[1]*Math.sin(R)<0?1:0];
         }
         const w=aim*lead*Math.sqrt(vw*rw/(vs0*rs)/Math.max(cap,a.width[i]))*a.amp[i]*Math.exp(-last[1]-way*own[1]),at=a.T[i]+last[0]/raySteep(a.dir[i])+way*own[0]/raySteep(a.out[i]);put(at,w,Math.sin(a.dir[i]),Math.cos(a.dir[i]),c,s,real);}
       }
      }
     }
    }
   }
   progress(++done/(chunks*byMoving.size));
  }
 }
 return {traces:result,paths,faces:count};
}
function rayWorkerSource(){return 'const rayShapeOut=new Float64Array(5),rayCurves=new Map(),rayEndTables=new WeakMap();\n'+[rayShape,rayCurve,rayCross,rayRockCurve,rayBent,rayStiffness,rayMul,rayAdd,rayTimes,rayOver,rayWave,rayWaves,raySolve,rayBorn,rayRockCoefficients,rayRockSurface,rayPlain,rayEnds,rayStraight,rayLook,rayFieldRock].map(f=>f.name.match(/^ray(Mul|Add|Times|Over)$/)?'const '+f.name+'='+f+';':String(f)).join('\n')+'\n'+[rayCoefficients,raySurface,rayMedium,rayFaces,rayTargets,rayFan,rayField,raySteep,rayReach,rayWavelets,rayPlan,rayGathers].join('\n')+'\nself.onmessage=({data:m})=>{try{const r=rayGathers(m,v=>self.postMessage({progress:v}));self.postMessage(r,r.traces.map(t=>t.data.buffer))}catch(e){self.postMessage({error:e.message})}};';}

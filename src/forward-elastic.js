// Full elastic layered response at any incidence angle: P and vertically polarised S waves, all conversions and internal multiples.
//
// R holds the reflection of everything below a level, for P and S. From the deepest interface up:
//   R = r + t′ X t,   X = R′ (I − r′ R′)⁻¹,   R′ = E R₋ E,   E = diag(exp(−iωηₚh), exp(−iωηₛh)),   η = √(1/v² − p²)
// with r, t for waves that arrive from above and r′, t′ from below. One plane wave has one ray parameter p. A section at a fixed
// incidence angle takes p = sin θ / v at every time, so each trace is modelled for a range of p and flattened before it is combined.

// Scattering at a welded interface for displacement amplitudes. Media are [P velocity, S velocity, density].
// Order: down PP PS SP SS reflected and transmitted, then the same for waves from below. Pairs of real and imaginary part.
function engineInterface(up,low,p,out){
 const [a1,b1,r1]=up,[a2,b2,r2]=low,pp=p*p,eta=v=>{const q=1/(v*v)-pp;return q>=0?[Math.sqrt(q),0]:[0,-Math.sqrt(-q)]},A1=eta(a1),A2=eta(a2),B1=eta(b1),B2=eta(b2);
 const m1=2*r1*b1*b1,m2=2*r2*b2*b2,a=r2-m2*pp-r1+m1*pp,b=r2-m2*pp+m1*pp,c=r1-m1*pp+m2*pp,d=m2-m1;
 const mul=(x,y)=>[x[0]*y[0]-x[1]*y[1],x[0]*y[1]+x[1]*y[0]],sum=(x,k,y,l)=>[k*x[0]+l*y[0],k*x[1]+l*y[1]],plus=(k,x,l)=>[k+l*x[0],l*x[1]];
 const E=sum(A1,b,A2,c),F=sum(B1,b,B2,c),G=plus(a,mul(A1,B2),-d),H=plus(a,mul(A2,B1),-d),EF=mul(E,F),GH=mul(G,H),D=[EF[0]+pp*GH[0],EF[1]+pp*GH[1]],n=D[0]*D[0]+D[1]*D[1],put=(i,x,k)=>{out[2*i]=k*(x[0]*D[0]+x[1]*D[1])/n;out[2*i+1]=k*(x[1]*D[0]-x[0]*D[1])/n};
 const minus=(x,y)=>[x[0]-y[0],x[1]-y[1]],P=sum(A1,b,A2,-c),S=sum(B1,b,B2,-c),low1=plus(a*b,mul(A2,B2),c*d),up1=plus(a*c,mul(A1,B1),b*d),times=(x,k)=>[x[0]*k,x[1]*k];
 // From above. Index: P→P, P→S, S→P, S→S.
 put(0,minus(mul(P,F),times(mul(plus(a,mul(A1,B2),d),H),pp)),1);
 put(1,mul(A1,low1),-2*p*a1/b1);
 put(2,mul(B1,low1),-2*p*b1/a1);
 put(3,minus(mul(S,E),times(mul(plus(a,mul(A2,B1),d),G),pp)),-1);
 put(4,mul(A1,F),2*r1*a1/a2);put(5,mul(A1,H),2*r1*p*a1/b2);put(6,mul(B1,G),-2*r1*p*b1/a2);put(7,mul(B1,E),2*r1*b1/b2);
 // From below.
 put(8,minus(mul(P,F),times(mul(plus(a,mul(A2,B1),d),G),-pp)),-1);
 put(9,mul(A2,up1),2*p*a2/b2);
 put(10,mul(B2,up1),2*p*b2/a2);
 put(11,minus(mul(S,E),times(mul(plus(a,mul(A1,B2),d),H),-pp)),1);
 put(12,mul(A2,F),2*r2*a2/a1);put(13,mul(A2,G),-2*r2*p*a2/b1);put(14,mul(B2,H),2*r2*p*b2/a1);put(15,mul(B2,E),2*r2*b2/b1);
 return out;
}
// Interfaces and rock of one column. A fluid has no shear speed.
function engineElasticColumn(c,o,x,y){
 const {z,v,r}=engineColumn(c,x,y,o.constant),grid=!!c.importGrid,q=grid?{x,y}:earthColumn(c,x,y),n=z.length,rock=[];
 for(let j=0;j<=n;j++){const at=j===n?(z[n-1]||0)+(grid?c.importGrid.dz/2:1e-3):((j?z[j-1]:0)+z[j])/2,vs=grid&&!c.importGrid.vsValues&&Math.abs(v[j]-1500)<30?0:earthShear(c,q,at,v[j]);rock.push([v[j],vs,o.constant?1:earthMaterial(c,q,at)[1]]);}
 // Between the bins of a velocity grid, beds are interpolated along the dip. Vs and density follow Vp and the reflection coefficients there.
 if(grid&&(x%1||y%1))for(let j=0;j<=n;j++){const at=j===n?(z[n-1]||0)+c.importGrid.dz/2:((j?z[j-1]:0)+z[j])/2,near=earthMaterial(c,{x:Math.round(x),y:Math.round(y)},at),b=rock[j];if(b[1])b[1]=v[j]*Math.min(.85,(earthShear(c,q,at,near[0])||b[1])/near[0]);if(j&&!o.constant&&r[j-1])b[2]=rock[j-1][2]*(1+r[j-1])/(1-r[j-1])*v[j-1]/v[j];}
 const wet=n>0&&!rock[0][1];return {z,rock,wet};
}
function engineElasticPlan(c,o,s,wave,workers){
 const p=engineReflectivityPlan(o.scatter&&c.domain!=='Depth'?{...c,ns:Math.min(c.ns+Math.ceil(300/c.dt),Math.ceil((1.55*s.tmax+.3)*1000/c.dt)+1)}:c,o,s,wave,workers);let ratio=1,slow=0,below=1;
 for(const u of [0,.25,.5,.75,1]){const {z,rock}=engineElasticColumn(c,o,Math.round(u*(c.nx-1)),Math.round((c.ny-1)/2));let t=0;for(let j=0;j<=z.length;j++){const [a,b]=rock[j],h=(j<z.length?z[j]:Math.max(s.depth,z.at(-1)||0))-(j?z[j-1]:0);if(b)ratio=Math.max(ratio,a/b);t+=h*(1/a+1/(b||a));}slow=Math.max(slow,t);const [a,b]=rock.at(-1);if(b)below=Math.max(below,a/b);}
 // A converted wave is slower, so its record is longer than the section it makes, also below the model, where only multiples arrive.
 if(o.wave==='PS'){const own=c.domain!=='Depth'&&o.axis==='PS'&&!o.scatter?p.record:Math.min(slow*1.05+.05+Math.max(0,p.record-s.tmax)*(1+below)/2,p.record*(1+ratio)/2+.05);p.nt=Math.ceil(own/p.dt)+9;p.n=engineSize(p.nt+Math.ceil(2*Math.min(wave.half,2)/p.dt));p.nf=Math.ceil((1.15*wave.high-wave.low)*p.n*p.dt);}
 const waves=o.stack==='Off'||o.to===0?1:o.level==='Fast'?6:o.level==='Accurate'?o.scatter?10:16:o.scatter?6:10;
 const plan={...p,model:'elastic',elastic:true,waves,bytes:(p.n*32+p.nf*96+p.nt*4*waves+c.ns*256)*workers,seconds:c.nx*c.ny*waves*(p.layers*p.nf*1.6e-7+p.n*Math.log2(p.n)*6e-9+1e-4)/workers};
 return o.scatter?engineElasticWavePlan(c,plan,s,wave,workers):plan;
}
// Weights that turn sections at several angles into their mean, or into intercept, gradient or their sum by least squares in sin²θ.
function engineStackWeights(kind,angles){
 const n=angles.length;if(kind==='On'||n<2)return angles.map(()=>kind==='Gradient'?0:1/n);
 const x=angles.map(a=>Math.sin(a*Math.PI/180)**2),m=x.reduce((s,v)=>s+v,0)/n,q=x.reduce((s,v)=>s+(v-m)**2,0);if(q<1e-12)return angles.map(()=>kind==='Gradient'?0:1/n);
 return x.map(v=>{const b=(v-m)/q,a=1/n-m*b;return kind==='Gradient'?b:kind==='Poisson'?a+b:a;});
}
function engineElasticJob(c,p,from,to,progress=()=>{}){
 const {o,dt,nt,n,refine}=p,period=n*dt,eps=Math.log(1e4)/period,wave=engineWavelet(c,o.threshold/4,o.high,eps),lo=Math.max(1,Math.floor(wave.low/4*period)),hi=Math.min(n/2-1,Math.ceil((p.scatter?Math.min(1.9,1.35/p.scatter.cos):1.15)*wave.high*period)),m=hi-lo+1,f0=c.fxQReference||effectFreq(c),run=engineFFT(n),depthOut=c.domain==='Depth',ps=o.wave==='PS',Q=p.scatter,out=new Float32Array((to-from)*(Q?Q.rays.length*Q.fine:c.ns));
 const R=Array.from({length:8},()=>new Float64Array(m)),[ar,ai,br,bi,cr,ci,dr,di]=R,wr=new Float64Array(m),wi=new Float64Array(m),turn=new Float64Array(m),freq=new Float64Array(m),re=new Float64Array(n),im=new Float64Array(n),k8=new Float64Array(32),fine=Q?Q.fine:depthOut?Math.ceil(p.record/dt)+9:(c.ns-1)*refine+1,ownAxis=ps&&o.axis==='PS'&&!depthOut&&!Q;
 for(let k=0;k<m;k++){const f=freq[k]=(lo+k)/period,w=Q?[Math.sin(Math.PI/2*Math.min(1,Math.log(f/freq[0])/Math.log(Math.max(1.01,wave.low/freq[0]))))**2*Math.min(1,(hi-lo-k)/(.12*(hi-lo))),0]:wave.at(f);wr[k]=w[0];wi[k]=w[1];turn[k]=2*f*Math.log(f/f0);}
 const span=o.stack==='Off'?[0]:o.to>o.from?Array.from({length:5},(_,i)=>o.from+(o.to-o.from)*i/4):[o.from],sin=span.map(a=>Math.sin(a*Math.PI/180));
 // Response of the stack for one ray parameter, as a trace.
 function plane(col,q){
  const {z,rock,wet}=col,N=z.length,slow=v=>{const s=1/(v*v)-q*q;return s>=0?[Math.sqrt(s),0]:[0,-Math.sqrt(-s)]},real=v=>v>0?v:1;for(const a of R)a.fill(0);
  for(let j=N-1;j>=0;j--){
   const top=j===0&&wet,open=top&&!o.seabed;engineInterface([rock[j][0],real(rock[j][1]),rock[j][2]],[rock[j+1][0],real(rock[j+1][1]),rock[j+1][2]],q,k8);
   if(!o.conversions)for(const i of [1,2,5,6,9,10,13,14])k8[2*i]=k8[2*i+1]=0;
   const h=z[j]-(j?z[j-1]:0),P=slow(rock[j][0]),S=slow(real(rock[j][1])),solid=rock[j][1]>0,qp=c.qFactor>0?h*P[0]/c.qFactor:0,qs=c.qFactor>0&&solid?h*S[0]/(c.qFactor*Math.min(1,4/3*(rock[j][1]/rock[j][0])**2)):0;
   // exp(−(iω + ε) η h), advanced from one frequency to the next.
   const step=e=>[-(2*Math.PI/period)*-e[1]*h,-(2*Math.PI/period)*e[0]*h],first=(e,k)=>{const w=2*Math.PI*(lo+k)/period,x=w*e[1]*h-eps*e[0]*h,y=-w*e[0]*h-eps*e[1]*h,g=Math.exp(x);return [g*Math.cos(y),g*Math.sin(y)]},rot=e=>{const [x,y]=step(e),g=Math.exp(x);return [g*Math.cos(y),g*Math.sin(y)]},rp=rot(P),rs=rot(S);let pr=0,pi=0,sr=0,si=0;
   const [r0,s0,r1,s1,r2,s2,r3,s3,t0,u0,t1,u1,t2,u2,t3,u3,r4,s4,r5,s5,r6,s6,r7,s7,t4,u4,t5,u5,t6,u6,t7,u7]=k8;
   for(let k=0;k<m;k++){
    if(k%64===0){[pr,pi]=first(P,k);if(solid)[sr,si]=first(S,k);}
    // R′, rows: outgoing wave P, S. Columns: arriving P, S.
    const Ar=ar[k],Ai=ai[k],Br=br[k],Bi=bi[k],Cr=cr[k],Ci=ci[k],Dr=dr[k],Di=di[k];let Xar=Ar,Xai=Ai,Xbr=Br,Xbi=Bi,Xcr=Cr,Xci=Ci,Xdr=Dr,Xdi=Di;
    if(o.multiples&&!open){
     // M = I − r′R′. r′ as a matrix: [SP… row P: r4 (P→P), r6 (S→P); row S: r5 (P→S), r7 (S→S)].
     const m1=1-(r4*Ar-s4*Ai+r6*Cr-s6*Ci),n1=-(r4*Ai+s4*Ar+r6*Ci+s6*Cr),m2=-(r4*Br-s4*Bi+r6*Dr-s6*Di),n2=-(r4*Bi+s4*Br+r6*Di+s6*Dr),m3=-(r5*Ar-s5*Ai+r7*Cr-s7*Ci),n3=-(r5*Ai+s5*Ar+r7*Ci+s7*Cr),m4=1-(r5*Br-s5*Bi+r7*Dr-s7*Di),n4=-(r5*Bi+s5*Br+r7*Di+s7*Dr);
     const x=m1*m4-n1*n4-m2*m3+n2*n3,y=m1*n4+n1*m4-m2*n3-n2*m3,g=1/(x*x+y*y),ir=x*g,ii=-y*g;
     const a=Ar*m4-Ai*n4-Br*m3+Bi*n3,a_=Ar*n4+Ai*m4-Br*n3-Bi*m3,b=Br*m1-Bi*n1-Ar*m2+Ai*n2,b_=Br*n1+Bi*m1-Ar*n2-Ai*m2,e=Cr*m4-Ci*n4-Dr*m3+Di*n3,e_=Cr*n4+Ci*m4-Dr*n3-Di*m3,d=Dr*m1-Di*n1-Cr*m2+Ci*n2,d_=Dr*n1+Di*m1-Cr*n2-Ci*m2;
     Xar=a*ir-a_*ii;Xai=a*ii+a_*ir;Xbr=b*ir-b_*ii;Xbi=b*ii+b_*ir;Xcr=e*ir-e_*ii;Xci=e*ii+e_*ir;Xdr=d*ir-d_*ii;Xdi=d*ii+d_*ir;
    }
    let Yar,Yai,Ybr=0,Ybi=0,Ycr,Yci,Ydr=0,Ydi=0;
    if(top){
     // Water on top. P waves go up to the surface. Converted waves are recorded on the seabed.
     const tr=open?1:t0,ti=open?0:u0,vr=open?0:t1,vi=open?0:u1,xr=Xar*tr-Xai*ti+Xbr*vr-Xbi*vi,xi=Xar*ti+Xai*tr+Xbr*vi+Xbi*vr,yr=Xcr*tr-Xci*ti+Xdr*vr-Xdi*vi,yi=Xcr*ti+Xci*tr+Xdr*vi+Xdi*vr;
     Yar=open?xr:r0+t4*xr-u4*xi+t6*yr-u6*yi;Yai=open?xi:s0+t4*xi+u4*xr+t6*yi+u6*yr;Ycr=yr;Yci=yi;
    }else{
     const ea=Xar*t0-Xai*u0+Xbr*t1-Xbi*u1,ea_=Xar*u0+Xai*t0+Xbr*u1+Xbi*t1,eb=Xar*t2-Xai*u2+Xbr*t3-Xbi*u3,eb_=Xar*u2+Xai*t2+Xbr*u3+Xbi*t3,ec=Xcr*t0-Xci*u0+Xdr*t1-Xdi*u1,ec_=Xcr*u0+Xci*t0+Xdr*u1+Xdi*t1,ed=Xcr*t2-Xci*u2+Xdr*t3-Xdi*u3,ed_=Xcr*u2+Xci*t2+Xdr*u3+Xdi*t3;
     Yar=r0+t4*ea-u4*ea_+t6*ec-u6*ec_;Yai=s0+t4*ea_+u4*ea+t6*ec_+u6*ec;Ybr=r2+t4*eb-u4*eb_+t6*ed-u6*ed_;Ybi=s2+t4*eb_+u4*eb+t6*ed_+u6*ed;
     Ycr=r1+t5*ea-u5*ea_+t7*ec-u7*ec_;Yci=s1+t5*ea_+u5*ea+t7*ec_+u7*ec;Ydr=r3+t5*eb-u5*eb_+t7*ed-u7*ed_;Ydi=s3+t5*eb_+u5*eb+t7*ed_+u7*ed;
    }
    let er=pr,ei=pi,gr=sr,gi=si;
    if(qp){const l=Math.exp(-Math.PI*freq[k]*qp),w=turn[k]*qp,x=l*Math.cos(w),y=l*Math.sin(w);er=pr*x-pi*y;ei=pr*y+pi*x;}
    if(qs){const l=Math.exp(-Math.PI*freq[k]*qs),w=turn[k]*qs,x=l*Math.cos(w),y=l*Math.sin(w);gr=sr*x-si*y;gi=sr*y+si*x;}
    if(top){gr=1;gi=0;}
    const ppr=er*er-ei*ei,ppi=2*er*ei,psr=er*gr-ei*gi,psi=er*gi+ei*gr,ssr=gr*gr-gi*gi,ssi=2*gr*gi;
    ar[k]=Yar*ppr-Yai*ppi;ai[k]=Yar*ppi+Yai*ppr;br[k]=Ybr*psr-Ybi*psi;bi[k]=Ybr*psi+Ybi*psr;cr[k]=Ycr*psr-Yci*psi;ci[k]=Ycr*psi+Yci*psr;dr[k]=Ydr*ssr-Ydi*ssi;di[k]=Ydr*ssi+Ydi*ssr;
    let x=pr*rp[0]-pi*rp[1];pi=pr*rp[1]+pi*rp[0];pr=x;if(solid){x=sr*rs[0]-si*rs[1];si=sr*rs[1]+si*rs[0];sr=x;}
   }
  }
  re.fill(0);im.fill(0);const u=ps?cr:ar,w=ps?ci:ai;
  for(let k=0;k<m;k++){let x=u[k],y=w[k];if(o.surface&&!ps){const f=1+o.surface*x,g=o.surface*y,l=1/(f*f+g*g),X=(x*f+y*g)*l;y=(y*f-x*g)*l;x=X;}const X=x*wr[k]-y*wi[k],Y=x*wi[k]+y*wr[k];re[lo+k]=X;im[lo+k]=Y;re[n-lo-k]=X;im[n-lo-k]=-Y;}
  run(im,re);const trace=new Float32Array(nt);for(let j=0;j<nt;j++)trace[j]=re[j]/period*Math.exp(eps*j*dt);return trace;
 }
 const last=new Float32Array(nt);
 for(let i=from;i<to;i++){
  const col=Q?engineElasticColumn(c,o,i/Q.m,Q.row):engineElasticColumn(c,o,i%c.nx,Math.floor(i/c.nx)),{z,rock,wet}=col,N=z.length,base=(i-from)*c.ns;
  // Vertical times at the interfaces, for the axis of the section and for P waves.
  const vertical=new Float64Array(N+1),axis=new Float64Array(N+1);for(let j=0;j<N;j++){const h=z[j]-(j?z[j-1]:0),[a,b]=rock[j];vertical[j+1]=vertical[j]+2*h/a;axis[j+1]=axis[j]+(ownAxis?j===0&&wet?h/a:h*(1/a+1/(b||a)):2*h/a);}
  const rate=j=>ownAxis?j===0&&wet?1/rock[j][0]:1/rock[j][0]+1/(rock[j][1]||rock[j][0]):2/rock[j][0],place=new Int32Array(fine),into=new Float64Array(fine);const depthAt=t=>{let j=0;while(j<N&&vertical[j+1]<=t)j++;return (j?z[j-1]:0)+Math.max(0,t-vertical[j])*rock[j][0]/2;};
  for(let s=0,j=0;s<fine;s++){const t=s*dt;while(j<N&&axis[j+1]<=t)j++;place[s]=j;into[s]=(t-axis[j])/rate(j);}
  // Velocity that turns an angle into a ray parameter: the mean over the 300 ms above, so that a reflection has the angle at which its wave arrives.
  const local=new Float64Array(fine);if(o.stack==='Off'||o.to===0)local.fill(1);else for(let s=0;s<fine;s++){if(s%4&&s<fine-1){local[s]=local[s-1];continue}const t=vertical[place[s]]+2*into[s]/rock[place[s]][0],a=Math.max(0,t-.3),b=Math.max(t,a+.02);local[s]=2*(depthAt(b)-depthAt(a))/(b-a);}
  let small=Infinity,large=0;for(const v of local){small=Math.min(small,sin[0]/v);large=Math.max(large,sin.at(-1)/v);}
  const count=large-small<1e-9?1:p.waves,power=ps?1:2,g0=small**power,g1=large**power,rays=Array.from({length:count},(_,k)=>(count>1?g0+(g1-g0)*k/(count-1):g1)**(1/power));
  // Each plane wave, flattened: the sample of the section at every place comes from the time of its primary reflection.
  const flat=rays.map(q=>{
   const trace=plane(col,q),t=new Float64Array(N+1),leg=j=>{const [a,b]=rock[j],w=j===0&&wet,x=Math.max(.04,1-(q*a)**2),e=Math.sqrt(x)/a;return ps?w?e:e+(b?Math.sqrt(1/(b*b)-q*q):e):2*e;},legs=rock.map((_,j)=>leg(j));for(let j=0;j<N;j++)t[j+1]=t[j]+(z[j]-(j?z[j-1]:0))*legs[j];
   const row=new Float32Array(fine);for(let s=0;s<fine;s++){const at=(t[place[s]]+into[s]*legs[place[s]])/dt;row[s]=at<nt-1?engineRead(trace,0,nt,at)*(Q?legs[place[s]]/rate(place[s]):1):0;}return row;
  });
  // Every angle takes its own p at every time. It fades out before the critical angle of the fastest layer above.
  const fastest=new Float64Array(N+1);for(let j=0;j<=N;j++)fastest[j]=Math.max(j?fastest[j-1]:0,rock[j][0]);
  let row=new Float32Array(fine),known='',weights=null;const put=Q?engineScatterPut(Q,out.subarray((i-from)*Q.rays.length*fine,(i-from+1)*Q.rays.length*fine),fine):null;
  for(let s=0;s<fine;s++){
   if(count===1){row[s]=o.stack==='Gradient'?0:flat[0][s]||0;put?.(s,rays[0],row[s]);continue;}
   let sum=0,total=0;const got=[],use=[],from=[];
   for(let a=0;a<sin.length;a++){
    const q=sin[a]/local[s],free=1-(q*fastest[place[s]])**2,w=free>=.35?1:free<=.1?0:Math.sin(Math.PI*(free-.1)/.5)**2;if(!w)continue;
    const at=(q**power-g0)/(g1-g0)*(count-1),k=Math.max(0,Math.min(count-2,Math.floor(at))),u=at-k,v=flat[k][s]*(1-u)+flat[k+1][s]*u;sum+=w*v;total+=w;if(put)from.push([q,w*v]);if(w>.5){got.push(v);use.push(a);}
   }
   if(o.stack==='On'){row[s]=sum/Math.max(.5,total);if(put)for(const [q,v] of from)put(s,q,v/Math.max(.5,total));continue;}
   if(got.length<3)continue;const key=use.join();if(key!==known){known=key;weights=engineStackWeights(o.stack,use.map(a=>span[a]));}
   let v=0;for(let a=0;a<got.length;a++){v+=got[a]*weights[a];put?.(s,sin[use[a]]/local[s],got[a]*weights[a]);}row[s]=v;
  }
  if(Q){progress((i-from+1)/(to-from));continue;}
  row=engineGains({...c,qFactor:0},row,fine,dt,p.record);if(depthOut){let j=0;for(let s=0;s<c.ns;s++){const d=s*c.dz;while(j<N&&z[j]<=d)j++;out[base+s]=engineRead(row,0,fine,(vertical[j]+2*(d-(j?z[j-1]:0))/rock[j][0])/dt);}}else for(let j=0;j<c.ns;j++)out[base+j]=row[j*refine];
  progress((i-from+1)/(to-from));
 }
 return {data:out,from};
}

// ---------------------------------------------------------------------------------------------
// Diffractions. The layered response above holds reflection strength at true positions. Taken as sources in the model, it is
// carried to the surface by one-way waves, so that faults, pinch-outs and channels diffract and dipping beds move.
// For ray parameter p of the offset, a wave that leaves with midpoint slowness m has the vertical slowness
//   q(m) = √(1/v² − (p + m/2)²) + √(1/u² − (m/2 − p)²),   u = v for PP, the S velocity for PS.
// The section stays flat: q(0) is replaced by the vertical times, and q′(0), the shift of the conversion point, is taken out.
// Each reflection keeps its own p. The range of p is covered by a few passes, and every sample is shared between the nearest two.
function engineElasticWavePlan(c,plan,s,wave,workers){
 const {o}=plan,ps=o.wave==='PS',own=ps&&o.axis==='PS'&&c.domain!=='Depth',migrated=o.scatter==='Migrated',deg=Math.PI/180,speeds=[],pairs=[];let vmin=Infinity,vmax=0,tmax=0,least=Infinity,vlast=0;
 for(let i=0;i<9;i++){
  const {z,rock}=engineElasticColumn(c,o,Math.round(i/8*(c.nx-1)),Math.round((c.ny-1)/2));let t=0,tp=0;
  for(let j=0;j<=z.length;j++){const [a,b]=rock[j],h=Math.max(0,(j<z.length?z[j]:Math.max(s.depth,z.at(-1)||0))-(j?z[j-1]:0)),two=ps?2/(1/a+1/(b||a)):a;vmin=Math.min(vmin,two);vmax=Math.max(vmax,two);tp+=2*h/a;t+=own?h*(1/a+(b?1/b:0)):2*h/a;if(h){speeds.push([a,2*h/a]);if(b)pairs.push([two,h/two]);}}
  tmax=Math.max(tmax,t);least=Math.min(least,tp);vlast=Math.max(vlast,rock.at(-1)[0]);
 }
 vmin=Math.min(vmin,ps?vmin:s.vmin);vmax=Math.max(vmax,s.vmax);
 // The trace spacing suits the slowest tenth of the rock. Thinner slow layers lose only their steepest dips.
 pairs.sort((a,b)=>a[0]-b[0]);let vside=vmin,left=.1*pairs.reduce((q,v)=>q+v[1],0);for(const [v,t] of pairs){left-=t;vside=v;if(left<0)break;}vside=Math.max(vmin,vside);
 // Late multiples lie below the model in depth, so the grid reaches further down, to half as much time again.
 const end=(c.ns-1)*c.dt/1000,cap=1.5*tmax,late=c.domain==='Depth'?0:Math.min(end,cap),deep=o.multiples&&late>least?Math.min(s.depth,(late-least)*vlast/2):0,survey={...s,vmin,vmax,vside,tmax:deep&&migrated?Math.max(tmax,late):tmax,depth:s.depth+deep};
 const w=enginePlan(c,{...o,method:migrated?'ermmig':'oneway',base:'oneway',migration:'oneway',volume:false,smooth:0,migScale:1,migSmooth:0,migAngle:0,spacing:0,noise:0,inside:false,survey},workers);
 // Ray parameters of the passes: the angles of the stack in slow and in fast rock.
 speeds.sort((a,b)=>a[0]-b[0]);const all=speeds.reduce((q,v)=>q+v[1],0),at=f=>{let q=0;for(const [v,t] of speeds){q+=t;if(q>=f*all)return v;}return speeds.at(-1)[0];},zero=o.stack==='Off'||o.to===0,p0=zero?0:Math.sin(o.from*deg)/at(.9),p1=zero?0:Math.sin(o.to*deg)/at(.1),passes=p1-p0<1e-9?1:o.level==='Fast'?2:o.level==='Accurate'?5:3,rays=Array.from({length:passes},(_,k)=>passes>1?p0+(p1-p0)*k/(passes-1):p1);
 const nodes=(c.nx-1)*w.g.m+1,scatter={rays,m:w.g.m,nodes,fine:plan.nt?Math.ceil(plan.record/plan.dt)+9:0,row:0,cos:Math.max(.5,Math.cos((zero?0:Math.min(60,o.to))*deg)),wave:w,own};
 return {...plan,scatter,lines:c.ny,g:w.g,bytes:plan.bytes+(w.bytes+w.g.nx*w.g.nz*4*(passes+2))*2,seconds:plan.seconds*nodes/c.nx+w.seconds*passes*3,notes:[...plan.notes,...w.notes,...(o.multiples&&c.domain!=='Depth'&&end>cap?['Multiples later than about '+cap.toFixed(1)+' s are left out.']:[])]};
}
// Shares a sample between the passes on both sides of its ray parameter.
function engineScatterPut(Q,row,fine){
 const {rays}=Q,n=rays.length,step=n>1?rays[1]-rays[0]:1;return (s,p,v)=>{if(n===1){row[s]+=v;return;}const u=Math.max(0,Math.min(n-1,(p-rays[0])/step)),k=Math.min(n-2,Math.floor(u)),w=u-k;row[k*fine+s]+=(1-w)*v;row[(k+1)*fine+s]+=w*v;};
}
// Slowness of P and S waves in the cells of the wave grid. S is zero in water, where converted waves have only the P leg.
function engineElasticLine(c,p){
 const {o,scatter:Q}=p,g=Q.wave.g,{nx,nz,hx,dz,x0}=g,a=new Float32Array(nx*nz),b=new Float32Array(nx*nz);let known=-1,from=0;
 for(let i=0;i<nx;i++){
  const X=Math.max(0,Math.min((c.nx-1)*c.dx,x0+i*hx)),base=i*nz;if(X===known){a.copyWithin(base,from,from+nz);b.copyWithin(base,from,from+nz);continue;}known=X;from=base;
  const {z,rock}=engineElasticColumn(c,o,Math.min(c.nx-1,X/c.dx),Q.row);let k=0;for(let j=0;j<nz;j++){const end=(j+1)*dz;let d=j*dz,s=0,t=0;while(k<z.length&&z[k]<end){if(z[k]>d){s+=(z[k]-d)/rock[k][0];t+=rock[k][1]?(z[k]-d)/rock[k][1]:0;d=z[k];}k++;}s+=(end-d)/rock[k][0];t+=rock[k][1]?(end-d)/rock[k][1]:0;a[base+j]=s/dz;b[base+j]=t/dz;}
 }
 return {a,b};
}
// The flattened response, in P-wave time at the nodes across the survey, as sources on the wave grid: one field per pass.
function engineElasticSources(c,p,data,line){
 const Q=p.scatter,{g}=Q.wave,{nx,nz,dz}=g,{fine,rays,nodes}=Q,B=rays.length,dt=p.dt,high=engineWavelet(c,p.o.threshold,p.o.high).high;
 // It ends softly, because a sudden end would diffract as well.
 const soft=Float32Array.from(data),ramp=Math.max(8,Math.min(fine>>2,Math.round(.2/dt)));for(let i=0;i<soft.length;i++){const k=fine-1-i%fine;if(k<ramp)soft[i]*=Math.sin(Math.PI/2*k/ramp)**2;}
 // Nothing above the band of the wavelet, which the depth steps could not hold.
 const rows=engineShape(soft,fine,dt,f=>[f<1.15*high?1:f>1.35*high?0:Math.cos(Math.PI/2*(f/high-1.15)/.2)**2,0]),out=new Float32Array(B*nx*nz);
 for(let i=0;i<nx;i++){const node=Math.max(0,Math.min(nodes-1,i-g.left));let t=0;const base=i*nz;for(let j=0;j<nz;j++){const s=line.a[base+j],before=j?line.a[base+j-1]:s,step=dz*(s+before);if(t/dt<fine-1&&j<nz-2)for(let k=0;k<B;k++)out[(k*nx+i)*nz+j]=engineRead(rows,(node*B+k)*fine,fine,t/dt)*step;t+=2*dz*s;}}
 return out;
}
// Slowness of the operator, and the legs that belong to each of its reference values.
function engineElasticOperator(c,p,line,ref,tan,ray){
 const {o,scatter:Q}=p,ps=o.wave==='PS',{a,b}=line,slow=Q.own?a.map((v,i)=>(v+b[i])/2):a;
 return engineOneWay({slow,ref,tan},Q.wave.g,{...Q.wave.o,ray,legs:refs=>{
  if(!ps)return refs.map(s=>[s,s]);const sum=new Float64Array(refs.length),n=new Float64Array(refs.length),step=refs.length>1?Math.log(refs.at(-1)/refs[0])/(refs.length-1):1;let all=0,count=0;
  for(let i=0;i<a.length;i+=7)if(b[i]>0){const g=b[i]/a[i],k=refs.length>1?Math.max(0,Math.min(refs.length-1,Math.round(Math.log(slow[i]/refs[0])/step))):0;sum[k]+=g;n[k]++;all+=g;count++;}
  return refs.map((s,k)=>{const g=n[k]?sum[k]/n[k]:count?all/count:1.8,u=Q.own?2*s/(1+g):s;return [u,u*g];});
 }});
}
function engineElasticWaveJob(c,p,{line,sources,tan,data,part,ray},progress){
 const Q=p.scatter,w=Q.wave,{g,o}=w,at=engineNodes(c,w),n=g.nx*g.nz,wave=engineWavelet(c,o.threshold,o.high,data?0:engineDamping(w)),band={period:w.period,at,nt:w.nt,dt:w.dt,part,parts:w.parts*w.lines};
 if(!data)return {traces:engineOneWayModel(engineElasticOperator(c,p,line,sources,tan,Q.rays[ray]),wave,{...band,eps:engineDamping(w)},g,progress)};
 return {image:engineOneWayAdjoint(engineElasticOperator(c,p,line,new Float32Array(n),new Float32Array(n),Q.rays[ray]),wave,{...band,eps:0,apply:false},g,data,true,progress)};
}
// One inline: layered response, waves to the surface, and back down when the section is migrated.
async function engineElasticLineRun(c,plan,row,call,workers,tick){
 const p={...plan,scatter:{...plan.scatter,row}},Q=p.scatter,w=Q.wave,{g}=w,B=Q.rays.length,parts=Math.max(1,workers),size=Q.fine*B,all=new Float32Array(Q.nodes*size),block=Math.max(1,Math.min(48,Math.ceil(Q.nodes/workers/2))),jobs=Math.ceil(Q.nodes/block),stages=w.migrated?3:2;let done=0;
 const add=(a,b)=>{for(let i=0;i<a.length;i++)a[i]+=b[i];},q={...p,scatter:{...Q,wave:{...w,parts,lines:1}}};
 await Promise.all(Array.from({length:jobs},async(_,k)=>{const from=k*block,to=Math.min(Q.nodes,from+block),r=await call('elastic',{c,p,own:p,from,to},k,()=>{});all.set(r.data,from*size);tick(++done/jobs/stages);}));
 const line=engineElasticLine(c,p),sources=engineElasticSources(c,p,all,line),n=g.nx*g.nz,sum=new Float32Array(n);for(let k=0;k<B;k++)add(sum,sources.subarray(k*n,(k+1)*n));const tan=engineDip(sum,g.nx,g.nz,g.hx,g.dz),count=engineNodes(c,w).length;done=0;
 const traces=Array.from({length:w.migrated?B:1},()=>new Float32Array(count*w.nt));
 await Promise.all(Array.from({length:parts*B},async(_,i)=>{const ray=i%B,part=Math.floor(i/B),r=await call('elasticWave',{c,p,own:q,line,sources:sources.slice(ray*n,(ray+1)*n),tan,part,ray},i,()=>{});add(traces[w.migrated?ray:0],r.traces);tick((1+ ++done/(parts*B))/stages);}));
 for(let k=0;k<traces.length;k++)traces[k]=engineGains({...c,qFactor:0},traces[k],w.nt,w.dt,w.record);
 if(!w.migrated)return engineResample(traces[0],w.nt,w.dt,c.ns,c.dt/1000);
 const image=new Float32Array(n);done=0;
 await Promise.all(Array.from({length:parts*B},async(_,i)=>{const ray=i%B,part=Math.floor(i/B),r=await call('elasticWave',{c,p,own:q,line,data:traces[ray],part,ray},i,()=>{});add(image,r.image);tick((2+ ++done/(parts*B))/stages);}));
 const slow=Q.own?line.a.map((v,i)=>(v+line.b[i])/2):null;return engineBins(c,w,row,image,g.nx,g.nz,g.dz,i=>g.left+i*g.m,slow?i=>engineSlowClock(slow,(g.left+i*g.m)*g.nz,g.nz,g.dz):null);
}

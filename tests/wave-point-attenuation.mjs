// Point sources with attenuation from 2D runs, against the exact 3D waves of a lossy solid.
import {readFileSync} from 'node:fs';import assert from 'node:assert/strict';
const read=f=>readFileSync(new URL('../src/'+f+'.js',import.meta.url),'utf8'),F=new Function(['wave-kernel','wave-model','wave-point','wave-elastic'].map(read).join('\n')+';return {wavePlan,wavePointPlan,wavePointSource,waveSolveElastic,elasticModel,elasticMaterial,elasticRelaxation}')();
const misfit=(a,b)=>{let e=0,q=0;a.forEach((v,i)=>{e+=(v-b[i])**2;q+=b[i]**2});return 100*Math.sqrt(e/q)},check=(name,v,most)=>{console.log(name.padEnd(66),v.toFixed(2)+' %');if(!process.env.LOOK)assert(v<most,name+' '+v)};
const sum=(p,w,model,o)=>{const signature=F.wavePointSource(p,o.shot.type==='force'),out=new Float64Array(3*o.receivers.length*p.ns);w.fades.forEach((fade,i)=>{const r=F.waveSolveElastic({...p,fade},model,{...o,signature});assert.equal(r.firm,0);r.traces.forEach((v,k)=>{out[k]+=w.weights[i]*v})});return out};
// Complex numbers as pairs.
const mul=([a,b],[c,d])=>[a*c-b*d,a*d+b*c],add=(...v)=>v.reduce(([a,b],[c,d])=>[a+c,b+d],[0,0]),div=([a,b],[c,d])=>{const q=c*c+d*d;return [(a*c+b*d)/q,(b*c-a*d)/q]},root=([a,b])=>{const r=Math.sqrt(Math.hypot(a,b)),t=Math.atan2(b,a)/2;return [r*Math.cos(t),r*Math.sin(t)]},exp=([a,b])=>[Math.exp(a)*Math.cos(b),Math.exp(a)*Math.sin(b)],by=(c,[a,b])=>[c*a,c*b];
const freq=10,sample=4,[vp,vs,rho,qp,qs]=[2400,1200,2200,30,20],relaxation=F.elasticRelaxation(freq);
// Modulus over its value at the peak frequency.
const modulus=(q,f)=>{const [a,b]=relaxation.factor(q);let re=a,im=0;relaxation.w.forEach((v,l)=>{const o=2*Math.PI*f/v,g=b*relaxation.y[l]/(1+o*o);re-=g;im+=g*o});return [re,im]};
const only=process.env.ONLY;
for(const tilt of [false,true]){if(only&&only!==String(tilt))continue;
 // The second model takes the paths of tilted rock, with no anisotropy to tilt.
 const q={width:1300,depth:600,dx:20,vmin:vs*.95,vmax:vp*1.08,freq,record:.9,sample,free:false,elastic:true,lossy:true,tilt},p={...F.wavePlan(q),point:true},w=F.wavePointPlan(q),model=F.elasticModel(p,()=>F.elasticMaterial(vp,vs,rho,{qp,qs,relaxation,dip:tilt?.6:0})),x0=p.pad+Math.round(150/p.h),z0=Math.round(200/p.hz),z1=Math.round(380/p.hz),xs=[250,600,1000].map(x=>x0+Math.round(x/p.h)),ns=p.ns,n=xs.length;
 for(const type of tilt?['force']:['explosion','force']){
  const got=sum(p,w,model,{shot:{x:x0,z:z0,type},receivers:xs.map(x=>({x,z:z1}))}),want=new Float64Array(got.length),still=new Float64Array(got.length),T=4;
  for(const [out,lossy] of [[want,true],[still,false]])xs.forEach((x,i)=>{const X=(x-x0)*p.h,Z=(z1-z0)*p.hz,r=Math.hypot(X,Z),a=Math.PI*freq;
   for(let m=1;m<45*T;m++){const f=m/T,o=2*Math.PI*f,P=by(rho*vp*vp,lossy?modulus(qp,f):[1,0]),M=by(rho*vs*vs,lossy?modulus(qs,f):[1,0]),kp=root(div([rho*o*o,0],P)),ks=root(div([rho*o*o,0],M)),e=Math.sqrt(Math.PI)/(2*a**3)*Math.exp(-((o/(2*a))**2));
    const g=k=>by(1/r,exp(mul([0,-r],k))),slope=k=>by(-1,mul(add(mul([0,1],k),[1/r,0]),g(k))),bend=k=>mul(add(by(-1,mul(k,k)),mul([0,2/r],k),[2/r/r,0]),g(k));let V,H;
    // Spectra: Ricker force o²e, and the explosion's series, whose derivative that is.
    if(type==='force'){const D=add(bend(ks),by(-1/r,slope(ks)),by(-1,bend(kp)),by(1/r,slope(kp))),E=by(1/r,add(slope(ks),by(-1,slope(kp)))),c=mul([0,o],[o*o*e/(4*Math.PI*rho*o*o),0]);V=mul(c,add(mul(mul(ks,ks),g(ks)),E,by((Z/r)**2,D)));H=mul(c,by(X*Z/r**2,D));}
    else{const c=by(-model.c33[0]/rho/(4*Math.PI),div(mul([0,-o*e],slope(kp)),P));V=by(Z/r,c);H=by(X/r,c);}
    for(let j=0;j<ns;j++){const t=o*j*sample/1000,C=2/T*Math.cos(t),D=-2/T*Math.sin(t);out[(n+i)*ns+j]+=C*V[0]+D*V[1];out[(2*n+i)*ns+j]+=C*H[0]+D*H[1];}}});
  if(!tilt)check('Attenuation changes the '+type+' records by',misfit(still,want),1e9);
  for(const [g,name] of [[1,'vertical'],[2,'horizontal']])xs.forEach((x,i)=>check((tilt?'Paths of tilted rock':'Uniform rock')+', '+type+', '+name+', '+Math.round((x-x0)*p.h)+' m away',misfit(got.subarray((g*n+i)*ns,(g*n+i+1)*ns),want.subarray((g*n+i)*ns,(g*n+i+1)*ns)),3));
 }
}
// VTI and TTI rock with the same Q for all waves. Every plane wave then loses energy alike, which gives an exact 3D sum over them.
if(!only||only==='anisotropic')for(const dip of [0,.6]){
 const freq=8,relaxation=F.elasticRelaxation(freq),Q=20,eps=.2,delta=.1,record=.5,first=30,q={width:900,depth:640,dx:20,vmin:vs*.95,vmax:vp*Math.sqrt(1.4)*1.08,freq,record,sample,free:false,elastic:true,lossy:true,tilt:!!dip},p={...F.wavePlan(q),point:true},w=F.wavePointPlan(q),model=F.elasticModel(p,()=>F.elasticMaterial(vp,vs,rho,{eps,delta,dip,qp:Q,qs:Q,relaxation})),ns=p.ns;
 const x0=Math.round(p.nx/2),z0=Math.round(p.nz/2),at=[[250,200],[-300,150],[60,250]].map(([x,z])=>[x0+Math.round(x/p.h),z0+Math.round(z/p.hz)]),spots=at.map(([i,j])=>[(i-x0)*p.h,(j-z0)*p.hz]),[c11,c13,c33,c55]=F.elasticMaterial(vp,vs,rho,{eps,delta})[0],c=Math.cos(dip),s=Math.sin(dip),a=Math.PI*freq,[fa,fb]=relaxation.factor(Q);
 // Answer of one plane wave of angular frequency w to each source, by a sum over frequencies moved off the axis by v.
 const top=2*a*Math.sqrt(13),M=900,T=3,v=2.5,table=type=>Array.from({length:M+1},(_,i)=>{const w0=i*top/M,r=new Float64Array(ns);for(let m=-60*T;m<=60*T;m++){const o=2*Math.PI*m/T,S=[v,o],m1=add([fa,0],...relaxation.w.map((x,l)=>div([-fb*relaxation.y[l]*x,0],[x+v,o]))),s2=mul(S,S),E=by(Math.sqrt(Math.PI)/(2*a**3),exp(by(1/(4*a*a),s2))),down=add(by(w0*w0,m1),s2),R=div(type==='force'?by(-1,mul(mul(S,s2),E)):by(-1,mul(S,E)),down);for(let j=first;j<ns;j++){const t=j*sample/1000;r[j]+=Math.exp(v*t)/T*(R[0]*Math.cos(o*t)-R[1]*Math.sin(o*t));}}return r;});
 for(const type of ['explosion','force']){
  const answer=table(type),box=2000,d=2*Math.PI/box,n=Math.ceil(2*Math.PI*freq*3.4/(vs*.9)/d),want=Array.from({length:2*spots.length},()=>new Float64Array(ns)),sums=Array.from({length:2*spots.length},()=>new Float64Array(M+2));
  for(let x=0;x<=n;x++)for(let z=x?-n:0;z<=n;z++){const wave=spots.map(([X,Z])=>type==='force'?Math.cos(d*(x*X+z*Z)):Math.sin(d*(x*X+z*Z)));for(let y=0;y<=n;y++){
   if(!x&&!y&&!z||x*x+y*y+z*z>n*n)continue;const many=(y?2:1)*(x||z?2:1)/box**3,kx=x*d,ky=y*d,kz=z*d,X=c*kx+s*kz,Z=c*kz-s*kx,h=Math.hypot(X,ky),A=c11*h*h+c55*Z*Z,B=c55*h*h+c33*Z*Z,C=(c13+c55)*h*Z,m=(A+B)/2,g=Math.hypot((A-B)/2,C),nx=h?X/h:1,ny=h?ky/h:0,t=Math.atan2(C,(A-B)/2)/2;
   for(const [l,e0,e1,e2] of [[m+g,Math.cos(t)*nx,Math.cos(t)*ny,Math.sin(t)],[m-g,-Math.sin(t)*nx,-Math.sin(t)*ny,Math.cos(t)],[c55*(h*h+Z*Z),-ny,nx,0]]){
    const u=Math.sqrt(l/rho)/top*M;if(u>=M)continue;const f=type==='force'?(e0*s+e2*c)/rho:(e0*X+e1*ky+e2*Z)*model.c33[0]/rho/rho,ex=c*e0-s*e2,ez=s*e0+c*e2,i=Math.floor(u),b=u-i;
    spots.forEach((_,q)=>{for(const [o,k] of [[0,ez],[1,ex]]){const v=many*wave[q]*f*k,r=sums[o*spots.length+q];r[i]+=v*(1-b);r[i+1]+=v*b;}});
   }}}
  sums.forEach((r,q)=>{for(let i=0;i<=M;i++)if(r[i])for(let j=first;j<ns;j++)want[q][j]+=r[i]*answer[i][j];});
  const got=sum(p,w,model,{shot:{x:x0,z:z0,type},receivers:at.map(([x,z])=>({x,z}))});
  [['vertical',0],['horizontal',1]].forEach(([part,o])=>spots.forEach((v,i)=>check((dip?'TTI':'VTI')+', '+type+', '+part+', at '+v.map(Math.round),misfit(got.subarray(((o+1)*3+i)*ns+first,((o+1)*3+i+1)*ns),want[o*3+i].subarray(first)),4.5)));
 }
}
// Flat lossy layers below a free surface. Records of a line source are those of point sources added along the line. An inverse Abel
// transform of them over distance therefore gives the point source from the line source engine alone.
if(!only||only==='layers')for(const aniso of [false,true]){
 const freq=8,relaxation=F.elasticRelaxation(freq),q={width:1500,depth:350,dx:20,vmin:480,vmax:2900,freq,record:.6,sample,free:true,elastic:true,lossy:true,side:200},p={...F.wavePlan(q),point:true},w=F.wavePointPlan(q),ns=p.ns,x0=p.pad+Math.round(100/p.h),o=aniso?{eps:.15,delta:.08}:{};
 const model=F.elasticModel(p,(i,z)=>z<40?F.elasticMaterial(1100,520,1700,{qp:20,qs:10,relaxation}):z<150?F.elasticMaterial(1900,950,2050,{...o,qp:40,qs:20,relaxation}):F.elasticMaterial(2600,1450,2250,{qp:80,qs:40,relaxation})),shot={x:x0,z:0,type:'force'},n=p.nx-x0,line=F.waveSolveElastic({...p,point:false},model,{shot,receivers:Array.from({length:n},(_,i)=>({x:x0+i,z:0}))});assert.equal(line.firm,0);
 const steps=[200,400,600,800,1000].map(x=>Math.round(x/p.h)),got=sum(p,w,model,{shot,receivers:steps.map(i=>({x:x0+i,z:0}))});const still=process.env.LOOK&&F.elasticModel({...p,lossy:false},(i,z)=>z<40?F.elasticMaterial(1100,520,1700):z<150?F.elasticMaterial(1900,950,2050,o):F.elasticMaterial(2600,1450,2250)),dry=still&&sum({...p,lossy:false},w,still,{shot,receivers:steps.map(i=>({x:x0+i,z:0}))});
 steps.forEach((r,a)=>{const want=new Float64Array(ns),d=.2;
  for(let y=d/2;y<n;y+=d){const x=Math.hypot(r,y),i=Math.floor(x),u=x-i;if(i+3>=n)break;
   // Slope of a cubic through four receivers.
   const c=[(-3*u*u+6*u-2)/6,(3*u*u-4*u-1)/2,(-3*u*u+2*u+2)/2,(3*u*u-1)/6];
   for(let j=0;j<ns;j++){let g=0;for(let m=0;m<4;m++)g+=c[m]*line.traces[(n+i-1+m)*ns+j];want[j]-=g*d/x/Math.PI/p.h;}}
  const mine=got.subarray((steps.length+a)*ns,(steps.length+a+1)*ns);check((aniso?'VTI layers':'Layers')+' with a free surface, vertical, '+Math.round(r*p.h)+' m away',misfit(mine,want),3);
  if(process.env.LOOK){const peak=v=>v.reduce((m,x)=>Math.max(m,Math.abs(x)),0);console.log('   attenuation leaves '+(peak(mine)/peak(dry.subarray((steps.length+a)*ns,(steps.length+a+1)*ns))).toFixed(2)+' of the peak');}
 });
}
console.log('Point sources with attenuation passed');

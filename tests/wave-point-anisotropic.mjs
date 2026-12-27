// Point sources in VTI and TTI models from 2D runs, against the sum of all 3D plane waves of a uniform medium.
import {readFileSync} from 'node:fs';import assert from 'node:assert/strict';
const read=f=>readFileSync(new URL('../src/'+f+'.js',import.meta.url),'utf8'),source=['wave-kernel','wave-model','wave-point','wave-elastic'].map(read).join('\n'),give=';return {wavePlan,wavePointPlan,wavePointSource,waveSolve,waveSolveAniso,waveSolveElastic,elasticModel,elasticMaterial,elasticStiffness}',F=new Function(source+give)();
// The acoustic solver turns elliptical next to the source. The exact comparison leaves that out.
const patch='if(shot){const u=Math.min(1,';assert(source.includes(patch));const even=new Function(source.replace(patch,'if(false){const u=Math.min(1,')+give)();
const misfit=(a,b)=>{let e=0,q=0;a.forEach((v,i)=>{e+=(v-b[i])**2;q+=b[i]**2});return 100*Math.sqrt(e/q)},check=(name,v,most)=>{console.log(name.padEnd(66),v.toFixed(2)+' %');if(!process.env.LOOK)assert(v<most,name+' '+v)};
const freq=8,record=.5,sample=4,first=30,rad=Math.PI/180,only=process.env.ONLY;
/* Every plane wave of a periodic box: amp(k) gives [frequency, amplitude per component] of each mode, all times after the source. */
function planeWaves(box,most,spots,count,ns,odd,wave,modes){
 const n=Math.ceil(most*box/(2*Math.PI)),d=2*Math.PI/box,a=Math.PI*freq,out=Array.from({length:count*spots.length},()=>new Float64Array(ns)),far=(2*a)**2*13;
 for(let x=0;x<=n;x++)for(let z=x?-n:0;z<=n;z++){const phase=spots.map(([X,Z])=>x*d*X+z*d*Z);
  for(let y=0;y<=n;y++){if(!x&&!y&&!z)continue;if((x*x+y*y+z*z)>n*n)continue;
   const many=(y?2:1)*(x||z?2:1);for(const [w2,amp] of modes(x*d,y*d,z*d)){if(w2>far)continue;const w=Math.sqrt(w2),e=many*Math.sqrt(Math.PI)/(2*a**3)*Math.exp(-w2/(4*a*a))/box**3,c=2*Math.cos(w*sample/1000);
    for(let s=0;s<spots.length;s++){const f=e*(odd?-Math.sin(phase[s]):Math.cos(phase[s]));let u=wave(w*first*sample/1000),v=wave(w*(first-1)*sample/1000);const g=Array.from({length:count},(_,q)=>f*amp[q]);
     for(let j=first;j<ns;j++){for(let q=0;q<count;q++)out[q*spots.length+s][j]+=g[q]*u;const o=c*u-v;v=u;u=o;}}}}}
 return out;
}
const sum=(plan,q,solve)=>{let out=null;q.fades.forEach((fade,i)=>{const t=solve(fade).traces;out||=new Float64Array(t.length);t.forEach((v,k)=>{out[k]+=q.weights[i]*v})});return out};
const tail=(a,i,ns)=>a.subarray(i*ns+first,(i+1)*ns);
// Elastic. The axis leans by dip in the plane of the line.
for(const [name,eps,delta,dip] of [['VTI',.2,.1,0],['TTI 35°',.2,.1,35*rad]]){if(only&&only!=='elastic')continue;
 const [vp,vs,rho]=[2400,1300,2200],q={width:1000,depth:700,dx:20,vmin:vs*.95,vmax:vp*Math.sqrt(1.4),freq,record,sample,free:false,elastic:true,tilt:!!dip},p={...F.wavePlan(q),point:true},w=F.wavePointPlan(q),model=F.elasticModel(p,()=>F.elasticMaterial(vp,vs,rho,{eps,delta,dip}));
 const x0=Math.round(p.nx/2),z0=Math.round(p.nz/2),at=[[250,200],[-300,150],[60,280]].map(([x,z])=>[x0+Math.round(x/p.h),z0+Math.round(z/p.hz)]),spots=at.map(([i,j])=>[(i-x0)*p.h,(j-z0)*p.hz]),[c11,c13,c33,c55]=F.elasticStiffness(vp,vs,rho,eps,delta),c=Math.cos(dip),s=Math.sin(dip);
 for(const type of ['explosion','force']){
  const modes=(x,y,z)=>{
   // In the frame of the axis: across it h, along it v. A third mode moves across both, with the stiffness c55 as gamma is 0.
   const X=c*x+s*z,Z=c*z-s*x,h=Math.hypot(X,y),A=c11*h*h+c55*Z*Z,B=c55*h*h+c33*Z*Z,C=(c13+c55)*h*Z,m=(A+B)/2,g=Math.hypot((A-B)/2,C),nx=h?X/h:1,ny=h?y/h:0,rows=[];
   const push=(l,e)=>{const f=type==='force'?e[0]*s+e[2]*c:e[0]*X+e[1]*y+e[2]*Z,k=type==='force'?f*l/rho/rho:f*model.c33[0]/rho/rho,ex=c*e[0]-s*e[2],ez=s*e[0]+c*e[2];rows.push([l/rho,[k*ez,k*ex]]);};
   for(const l of [m+g,m-g]){let a=C,b=l-A;if(Math.abs(b)+Math.abs(a)<1e-9*m){a=l-B;b=C;}if(Math.abs(b)+Math.abs(a)<1e-9*m){a=l>m?+(A>=B):+(A<B);b=1-a;}const o=Math.hypot(a,b);push(l,[a/o*nx,a/o*ny,b/o]);}
   push(c55*(h*h+Z*Z),[-ny,nx,0]);return rows;
  };
  const signature=F.wavePointSource(p,type==='force'),got=sum(p,w,fade=>{const r=F.waveSolveElastic({...p,fade},model,{shot:{x:x0,z:z0,type},receivers:at.map(([x,z])=>({x,z})),signature});assert.equal(r.firm,0);return r});
  // Both even in k across the line, so y > 0 counts twice. x and z flip together.
  const exact=planeWaves(2200,2*Math.PI*freq*3.6/(vs*.9),spots,2,p.ns,type==='explosion',Math.cos,modes);
  [['vertical',0],['horizontal',1]].forEach(([part,o])=>spots.forEach((v,i)=>check('Elastic '+name+', '+type+', '+part+', at '+v.map(Math.round),misfit(tail(got,(o+1)*3+i,p.ns),exact[o*3+i].subarray(first)),3)));
 }
}
// Acoustic: horizontal stress P and vertical stress R.
for(const [name,eps,delta,dip,near] of [['elliptical',.15,.15,0,0],['VTI',.2,.08,0,1],['TTI 30°',.2,.08,30*rad,1]]){if(only&&only!=='acoustic')continue;
 const record=dip?.3:.4,v=2000,E=1+2*eps,G=Math.sqrt(1+2*delta),q={width:1000,depth:700,dx:20,vmin:v,vmax:v*Math.sqrt(E),freq,record,sample,free:false,aniso:true},p=F.wavePlan(q),w=F.wavePointPlan(q),N=p.nx*p.nz,fill=x=>new Float32Array(N).fill(x),x0=Math.round(p.nx/2),z0=Math.round(p.nz/2),z1=z0+Math.round(200/p.hz),at=[350,-400,200].map(x=>x0+Math.round(x/p.h)),spots=at.map(i=>[(i-x0)*p.h,(z1-z0)*p.hz]),c=Math.cos(dip),s=Math.sin(dip);
 const signature=F.wavePointSource(p),got=sum(p,w,fade=>(near?even:F).waveSolveAniso({...p,fade},fill(v),fill(1),{eps:fill(eps),delta:fill(delta),dip:dip?fill(dip):null,signature,shot:{x:x0,z:z0},receivers:at.map(x=>({x,z:z1}))}));
 // P waves only. The slow artefact of these equations does not reach the receivers in this time. Second time derivative of (P, R) is -v²·[[E, G], [G, 1]]·(h²P, z²R).
 const share=(E+G)/(1+G),modes=(x,y,z)=>{const X=c*x+s*z,Z=c*z-s*x,h=(X*X+y*y)*v*v,b=Z*Z*v*v,m=(E*h+b)/2,g=Math.sqrt(Math.max(0,m*m-(E-G*G)*h*b)),rows=[];
  {const l=m+g,o=m-g;const r=g?((G*h*share+b)-o)/(l-o):.5;rows.push([l,[r*v*v*Math.sqrt(l)]]);}return rows;};
 const exact=planeWaves(2600,2*Math.PI*freq*3.6/(v*.95),spots,1,p.ns,false,Math.sin,modes);
 spots.forEach((o,i)=>check('Acoustic '+name+', at '+o.map(Math.round),misfit(tail(got,i,p.ns),exact[i].subarray(first)),3));
}
console.log('Anisotropic point sources passed');

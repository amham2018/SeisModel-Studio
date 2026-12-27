// Point sources in elastic 2D runs against exact 3D solutions, and the compiled engine against plain JavaScript.
import {readFileSync} from 'node:fs';import assert from 'node:assert/strict';
const read=f=>readFileSync(new URL('../src/'+f+'.js',import.meta.url),'utf8'),F=new Function(['wave-kernel','wave-model','wave-point','wave-elastic'].map(read).join('\n')+';return {wavePlan,wavePointReach,wavePointPlan,wavePointSource,waveSolve,waveSolveElastic,elasticModel,elasticMaterial}')();
const misfit=(a,b)=>{let e=0,q=0;a.forEach((v,i)=>{e+=(v-b[i])**2;q+=b[i]**2});return 100*Math.sqrt(e/q)},check=(name,v,most)=>{console.log(name.padEnd(62),v.toFixed(2)+' %');if(!process.env.LOOK)assert(v<most,name+' '+v)};
const run=(p,q,model,options)=>{const signature=F.wavePointSource(p,options.shot.type==='force'),sum=new Float32Array(3*options.receivers.length*p.ns);let firm=0;q.fades.forEach((fade,i)=>{const r=F.waveSolveElastic({...p,fade},model,{...options,signature});firm=Math.max(firm,r.firm);r.traces.forEach((v,k)=>{sum[k]+=q.weights[i]*v})});assert.equal(firm,0);return sum};
const ricker=(f,t)=>{const y=(Math.PI*f*t)**2;return (1-2*y)*Math.exp(-y)},freq=10,sample=4;
{
 const [vp,vs,rho]=[2400,1200,2200],q={width:1500,depth:700,dx:20,vmin:vs,vmax:vp,freq,record:1,sample,free:false,elastic:true},p={...F.wavePlan(q),point:true},w=F.wavePointPlan(q),model=F.elasticModel(p,()=>F.elasticMaterial(vp,vs,rho)),x0=Math.round(200/p.h),z0=Math.round(150/p.hz),z1=Math.round(350/p.hz),xs=[300,600,1300].map(x=>Math.round(x/p.h));
 console.log(w.fades.length+' runs, fit '+(100*w.error).toFixed(2)+' %, h '+p.h.toFixed(1));
 for(const type of ['explosion','force']){
  const got=run(p,w,model,{shot:{x:x0,z:z0,type},receivers:xs.map(x=>({x,z:z1}))}),want=new Float32Array(got.length),n=xs.length,d=1e-4,ns=p.ns;
  xs.forEach((x,i)=>{const X=(x-x0)*p.h,Z=(z1-z0)*p.hz,r=Math.hypot(X,Z);for(let j=0;j<ns;j++){const t=j*sample/1000;
   if(type==='explosion'){const s=t-r/vp,e=s*Math.exp(-((Math.PI*freq*s)**2)),v=(ricker(freq,s)/(vp*r)+e/r**2)/(4*Math.PI*rho);want[i*ns+j]=(1-4/3*(vs/vp)**2)*ricker(freq,s)/(4*Math.PI*r);want[(n+i)*ns+j]=v*Z/r;want[(2*n+i)*ns+j]=v*X/r;}
   else{const disp=(t,c,delta)=>{let near=0;const a=r/vp,b=r/vs,m=80;for(let k=0;k<m;k++){const u=a+(k+.5)*(b-a)/m;near+=u*ricker(freq,t-u)*(b-a)/m}return ((3*c-delta)/r**3*near+c/(vp**2*r)*ricker(freq,t-a)-(c-delta)/(vs**2*r)*ricker(freq,t-b))/(4*Math.PI*rho)};for(const [g,c,e] of [[1,(Z/r)**2,1],[2,X*Z/r**2,0]])want[(g*n+i)*ns+j]=(disp(t+d,c,e)-disp(t-d,c,e))/(2*d);}
  }});
  for(const [g,name] of [[0,'pressure'],[1,'vertical velocity'],[2,'horizontal velocity']])if(type==='explosion'||g)xs.forEach((_,i)=>check('Uniform rock, '+type+', '+name+', '+Math.round((xs[i]-x0)*p.h)+' m away',misfit(got.subarray((g*n+i)*ns,(g*n+i+1)*ns),want.subarray((g*n+i)*ns,(g*n+i+1)*ns)),4));
 }
}
{
 // Compiled engine and plain JavaScript on land and in water, and the models that are not covered.
 const q={width:300,depth:200,dx:20,vmin:800,vmax:2700,freq:8,record:.3,sample:2,free:true,elastic:true,side:0},p={...F.wavePlan(q),point:true};
 for(const type of ['force','explosion']){
  const model=F.elasticModel(p,(i,z)=>z>80+i*p.h*.1?F.elasticMaterial(2600,1400,2300):type==='force'?F.elasticMaterial(1600,800,1900):F.elasticMaterial(1500,0,1000)),o={shot:{x:p.pad+4,z:type==='force'?0:2,type},receivers:[{x:p.pad+3,z:1},{x:p.nx-p.pad-2.5,z:2}],signature:F.wavePointSource(p,type==='force'),frames:3};
  for(const fade of [2e-7,1e-5]){const a=F.waveSolveElastic({...p,fade},model,o),b=F.waveSolveElastic({...p,fade},model,{...o,compiled:false});check('Compiled engine, '+type+', fade '+fade,misfit(a.traces,b.traces),.02);check('  its film',misfit(a.movie.at(-1).data,b.movie.at(-1).data),.02);}
 }
 const plain=F.elasticModel(p,()=>F.elasticMaterial(2600,1400,2300));assert.throws(()=>F.waveSolveElastic({...p,lossy:true},{...plain,l11:plain.c11,l13:plain.c11,l33:plain.c11,l55:plain.c11},{shot:{x:9,z:2,type:'force'},receivers:[{x:9,z:1}]}),/without attenuation/);
}
{
 // Rock that changes from cell to cell lets ripples grow in some of the runs. The filter brings them to an end, with every record finite.
 const at=(x,z)=>{const a=Math.sin(Math.floor(x/15)*12.9898+Math.floor(z/15)*78.233)*43758.5453,u=a-Math.floor(a);return z<10?[1000,500,1600]:[1800+2200*u,800+1300*u,2000+400*u,{eps:.3*u,delta:.15*u,dip:.5*(u-.5)}]};
 const q={width:450,depth:240,dx:10,vmin:500,vmax:5000,freq:7,record:1.2,sample:4,free:true,elastic:true,side:100,tilt:true},p={...F.wavePlan(q),point:true},model=F.elasticModel(p,(i,z)=>F.elasticMaterial(...at((i-p.pad)*p.h,z))),fade=F.wavePointPlan(q).fades[6];
 const r=F.waveSolveElastic({...p,fade},model,{shot:{x:p.pad+18,z:0,type:'force'},receivers:[{x:p.pad+30,z:1}],signature:F.wavePointSource(p,true)});assert(r.firm>0);console.log('Rough rock finishes with filter stage '+r.firm);
 // Range of the fade: isotropic speeds stay, and folded shear wave fronts are found.
 const near=(a,b)=>a.forEach((v,i)=>assert(Math.abs(Math.sqrt(v)/b[i]-1)<1e-3));near(F.wavePointReach(2400,1300,1e-9,0),[1300,2400]);near(F.wavePointReach(2400,1300,.2,.1),[1300,2400*Math.sqrt(1.4)]);assert(!(F.wavePointReach(3000,1500,.05,.2)[0]>0));
}
console.log('Elastic point sources passed');

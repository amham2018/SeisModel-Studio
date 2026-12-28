// Attenuation in 3D waves on WebGPU: acoustic runs against the CPU engine, elastic runs against the exact waves of a lossy solid
// and against the 2D elastic engine, whose line source equals the sum of 3D records across the line.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=n=>readFile(new URL('../src/'+n+'.js',import.meta.url),'utf8'),code=(await Promise.all(['wave-kernel','volume-kernel','wave-model','wave-point','wave-elastic','wave-volume','wave-volume-gpu','wave-volume-gpu-rock','wave-volume-elastic'].map(read))).join('\n');
const cases={
 async acoustic(gpu,rock){
  const freq=10,R=elasticRelaxation(freq),aniso=!!rock,tilt=rock==='TTI',rows=[];
  for(const zero of rock?[false]:[false,true]){
   const k=zero?.5:1,q=volumePlan({width:360,length:330,depth:330,dx:30,dy:30,vmin:1800*k,vmax:3600*k,freq,record:.2,sample:4,accuracy:'Fast',free:!zero,aniso,tilt,loss:R}),N=q.nx*q.ny*q.nz,m=Object.fromEntries(['vp','rho','loss',...(aniso?['eps','delta']:[]),...(tilt?['ax','ay']:[])].map(k=>[k,new Float32Array(N)]));
   for(let i=0;i<N;i++){const z=i%q.nz*q.hz,deep=z>150,[f,t]=R.factor(deep?25:12);m.vp[i]=deep?2700:2000;m.rho[i]=deep?2.3:2;m.loss[i]=t/f;if(aniso){m.eps[i]=.15;m.delta[i]=.06}if(tilt){m.ax[i]=.4;m.ay[i]=.2}}
   const o={shot:zero?null:{x:q.nx>>1,y:q.ny>>1,z:3},receivers:[[2,2],[10,9],[1,8]],receiverZ:3},S=await volumeGPUSession(gpu,q,m,{zero}),g=await S.shot(o),h=zero?g:await S.shot(o),c=await volumeSlab(q,0,{...m,first:0},o),dry=await volumeSlab(q,0,{...m,loss:null,first:0},o);S.close();
   rows.push([(rock||'Uniform axis')+(zero?', zero offset':', shot')+', GPU against CPU',far(g.traces,c.traces),1e-5],['Same shot again',far(h.traces,g.traces),1e-6],['Attenuation matters here',.05/far(dry.traces,c.traces),1]);
  }return rows;
 },
 async solid(gpu,type){
  // P and S waves with their own Q, from the complex moduli. A plane of receivers three wavelengths of S away.
  const [vp,vs,rho,qp,qs,freq]=[2600,1500,2200,30,15,8],R=elasticRelaxation(freq),q=volumePlan({width:432,length:432,depth:360,dx:17.8,dy:17.8,vmin:vs,vmax:vp*Math.sqrt(R.factor(qp)[0]),freq,record:.36,sample:4,free:false,limits:volumeElasticLimits,loss:R}),N=q.nx*q.ny*q.nz,m=volumeElasticModel(N,true);
  for(let i=0;i<q.nx*q.ny;i++)volumeElasticColumn(m,i*q.nz,q.nz,q.hz,()=>[vp,vs,rho,0,0,0,qp,qs],4,R);
  const s={x:q.nx>>2,y:q.ny>>2,z:q.nz>>2},spots=[[q.nx>>1,q.ny>>1],[(q.nx>>2)*3,q.ny>>1],[q.nx>>1,q.ny>>2]],rz=q.nz>>1,S=await volumeElasticSession(gpu,q,m),r=await S.shot({shot:{...s,type},receivers:spots,receiverZ:rz});S.close();
  const mul=([a,b],[c,d])=>[a*c-b*d,a*d+b*c],add=(...v)=>v.reduce(([a,b],[c,d])=>[a+c,b+d],[0,0]),div=([a,b],[c,d])=>{const q=c*c+d*d;return [(a*c+b*d)/q,(b*c-a*d)/q]},root=([a,b])=>{const r=Math.sqrt(Math.hypot(a,b)),t=Math.atan2(b,a)/2;return [r*Math.cos(t),r*Math.sin(t)]},exp=([a,b])=>[Math.exp(a)*Math.cos(b),Math.exp(a)*Math.sin(b)],by=(c,[a,b])=>[c*a,c*b];
  const modulus=(Q,f)=>{const [a,b]=R.factor(Q);let re=a,im=0;R.w.forEach((v,l)=>{const o=2*Math.PI*f/v,g=b*R.y[l]/(1+o*o);re-=g;im+=g*o});return [re,im]},T=3,n=spots.length,a=Math.PI*freq,rows=[];
  const exact=lossy=>{const out=new Float32Array(3*n*q.ns);
   spots.forEach(([i,j],c)=>{const d=[(rz-s.z)*q.hz,(i-s.x)*q.hx,(j-s.y)*q.hy],r=Math.hypot(...d);
    for(let k=1;k<4.5*freq*T;k++){const f=k/T,o=2*Math.PI*f,P=by(rho*vp*vp,lossy?modulus(qp,f):[1,0]),M=by(rho*vs*vs,lossy?modulus(qs,f):[1,0]),kp=root(div([rho*o*o,0],P)),ks=root(div([rho*o*o,0],M)),e=Math.sqrt(Math.PI)/(2*a**3)*Math.exp(-((o/(2*a))**2));
     const g=k=>by(1/r,exp(mul([0,-r],k))),slope=k=>by(-1,mul(add(mul([0,1],k),[1/r,0]),g(k))),bend=k=>mul(add(by(-1,mul(k,k)),mul([0,2/r],k),[2/r/r,0]),g(k)),v=[];
     if(type==='force'){const D=add(bend(ks),by(-1/r,slope(ks)),by(-1,bend(kp)),by(1/r,slope(kp))),E=by(1/r,add(slope(ks),by(-1,slope(kp)))),c0=mul([0,o],[e/(4*Math.PI*rho),0]);d.forEach((x,b)=>v.push(mul(c0,add(b?[0,0]:add(mul(mul(ks,ks),g(ks)),E),by(d[0]*x/r**2,D)))))}
     else{const c0=by(-m.c33[0]/rho/(4*Math.PI),div(mul([0,-o*e],slope(kp)),P));d.forEach(x=>v.push(by(x/r,c0)))}
     for(let t=0;t<q.ns;t++){const u=o*t*q.sample/1000,C=2/T*Math.cos(u),D=-2/T*Math.sin(u);v.forEach((x,b)=>{out[(b*n+c)*q.ns+t]+=C*x[0]+D*x[1]})}}});return out};
  const want=exact(true),dry=exact(false);['Vertical','X','Y'].forEach((w,o)=>{const cut=x=>x.subarray(o*n*q.ns,(o+1)*n*q.ns);rows.push([w+' velocity, '+type,far(cut(r.traces.subarray(n*q.ns)),cut(want)),.03],['Attenuation matters here',.05/far(cut(dry),cut(want)),1])});rows.push(['Edges stay at level',r.level,.5]);return rows;
 },
 async layers(gpu,vti){
  const freq=7,R=elasticRelaxation(freq),at=z=>z<110?[1800,900,1900,...(vti?[.2,.08,0]:[0,0,0]),24,12]:[2800,1500,2300,...(vti?[.1,.12,0]:[0,0,0]),60,30],q=volumePlan({width:384,length:240,depth:264,dx:12,dy:12,vmin:900,vmax:2850*Math.sqrt((vti?1.24:1)*R.factor(24)[0]),freq,record:.3,sample:4,free:true,limits:volumeElasticLimits,loss:R}),N=q.nx*q.ny*q.nz,m=volumeElasticModel(N,true);for(let i=0;i<q.nx*q.ny;i++)volumeElasticColumn(m,i*q.nz,q.nz,q.hz,at,4,R);
  const xs=[.35,.55,.75].map(v=>Math.round(v*q.nx)),n=xs.length,ns=q.ns,shot={x:Math.round(.15*q.nx),y:q.ny>>1,z:0,type:'force'},S=await volumeElasticSession(gpu,q,m),r=await S.shot({shot,receivers:xs.map(i=>[i,shot.y]),receiverZ:0});S.close();
  // Point sources from 2D runs give the 3D record on the line itself.
  const w=wavePlan({width:384,depth:264,dx:20,vmin:900*.97,vmax:2850*1.2,freq,record:.3,sample:4,side:300,free:true,elastic:true,lossy:true}),pp={...w,elastic:true,lossy:true,point:true,h:q.hx,hz:q.hz,nx:2*w.pad+q.nx,nz:q.nz},stable=.85/(2850*1.2*1.2863*Math.hypot(1/pp.h,1/pp.hz));pp.every=Math.ceil(.004/stable);pp.dt=.004/pp.every;pp.lead=Math.ceil(1.5/freq/pp.dt);pp.nt=pp.lead+(pp.ns-1)*pp.every;pp.cells=pp.nx*pp.nz;
  const go=lossy=>{const P={...pp,lossy},c0=wavePointPlan({elastic:true,vmin:900,vmax:2850,freq,record:.3}),model=elasticModel(P,(i,z)=>{const [a,b,d,eps,delta,,qp,qs]=at(z);return elasticMaterial(a,b,d,lossy?{eps,delta,qp,qs,relaxation:R}:{eps,delta})}),signature=wavePointSource(P,true),on=new Float32Array(3*n*ns);c0.fades.forEach((fade,i)=>waveSolveElastic({...P,fade},model,{shot:{x:w.pad+shot.x,z:0,type:'force'},receivers:xs.map(i=>({x:w.pad+i,z:0})),signature}).traces.forEach((v,j)=>{on[j]+=c0.weights[i]*v}));return on},on=go(true),dry=go(false);
  return ['Vertical','Along X'].flatMap((name,c)=>{const cut=a=>a.subarray((c+1)*n*ns,(c+2)*n*ns);return [[name+', '+(vti?'VTI ':'')+'layers, free surface',far(cut(r.traces),cut(on)),.02],['Attenuation matters here',.1/far(cut(dry),cut(on)),1]]}).concat([['Edges stay at level',r.level,.5]]);
 }};
const jobs=[['acoustic',''],['acoustic','VTI'],['acoustic','TTI'],['solid','force'],['solid','explosion'],['layers',false],['layers',true]].filter((_,i)=>(process.env.ONLY||'0,1,2').split(',').includes(String(i))),browser=await chromium.launch({args:['--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader','--enable-features=Vulkan']});let bad=0;
for(const [name,option] of jobs){
 const p=await browser.newPage();p.on('pageerror',e=>console.log(e.message));await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}));await p.goto('http://localhost/');
 if(!await p.evaluate(async()=>!!await navigator.gpu?.requestAdapter())){assert(!process.env.REQUIRE_WEBGPU,'WebGPU is required');console.log('No WebGPU adapter, test skipped');break}
 await p.addScriptTag({content:code+"\nconst far=(a,b)=>{let e=0,q=0;a.forEach((x,i)=>{e+=(x-b[i])**2;q+=b[i]*b[i]});return Math.sqrt(e/q)};const cases={"+Object.values(cases).map(f=>f.toString()).join(',')+"};"});const from=Date.now(),rows=await p.evaluate(async([n,o])=>cases[n](await volumeGPUOpen(),o),[name,option]);console.log(name,option,((Date.now()-from)/1000).toFixed(0)+' s');
 for(const [what,v,limit] of rows){console.log(' '+what.padEnd(48),limit===1?(v?((v<1?'yes':'NO')):''):(100*v).toPrecision(3)+' %',v<limit?'':'TOO FAR');if(!(v<limit))bad++}await p.close();
}
await browser.close();assert(!bad);console.log('Attenuation in 3D waves on the GPU passed');

// Attenuation in 3D acoustic waves on the CPU, against exact lossy waves, and slabs against one grid.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFile} from 'node:child_process';
const only=process.argv[2],parts=['plain','VTI','TTI','zero','slabs','still'];
if(!only){await Promise.all(parts.map(n=>new Promise((ok,no)=>execFile(process.execPath,[process.argv[1],n],(e,out,err)=>{process.stdout.write(out);e?no(Error(n+'\n'+err)):ok()}))));console.log('Attenuation in 3D waves passed');process.exit(0)}
const read=n=>readFileSync(new URL('../src/'+n+'.js',import.meta.url),'utf8'),w=new Function(['wave-kernel','volume-kernel','wave-model','wave-elastic','wave-volume'].map(read).join('\n')+';return {volumePlan,volumeSlab,elasticRelaxation}')();
const freq=12,relaxation=w.elasticRelaxation(freq),share=Q=>{const [f,t]=relaxation.factor(Q);return t/f},check=(name,v,limit)=>{console.log(name.padEnd(64),(100*v).toFixed(4)+' % (limit '+100*limit+' %)');assert(v<=limit,name+' '+v)},misfit=(a,b)=>{let e=0,q=0;a.forEach((v,i)=>{e+=(v-b[i])**2;q+=b[i]**2});return Math.sqrt(e/q)};
// Ricker wave after a travel time T, with Q or without loss. Velocities are those at the peak frequency.
function wave(T,Q,ns,sample){
 const out=new Float64Array(ns),a=Math.PI*freq,L=4,[f,b]=relaxation.factor(Q);
 for(let m=1;m<4*freq*L;m++){const o=2*Math.PI*m/L,e=Math.sqrt(Math.PI)*o*o/(2*a**3)*Math.exp(-((o/(2*a))**2));let re=f,im=0;relaxation.w.forEach((v,l)=>{const x=o/v,g=b*relaxation.y[l]/(1+x*x);re-=g;im+=g*x});
  // One over the root of the modulus.
  const r=Math.hypot(re,im)**-.5,s=-Math.atan2(im,re)/2,decay=Math.exp(o*T*r*Math.sin(s)),slow=o*T*r*Math.cos(s);for(let j=0;j<ns;j++)out[j]+=2/L*e*decay*Math.cos(o*j*sample/1000-slow)}
 return out;
}
const fill=(p,row)=>{const m={},n=p.nx*p.ny*p.nz;for(let i=0;i<n;i++){const r=row(i%p.nz*p.hz);for(const k in r)(m[k]||=new Float32Array(n))[i]=r[k]}return m};
async function solve(p,m,o){
 const plane=p.ny*p.nz,ports=Array.from({length:p.slabs-1},()=>new MessageChannel()),all=new Float32Array(o.receivers.length*p.ns);
 const got=await Promise.all(Array.from({length:p.slabs},(_,s)=>{const clip=v=>Math.max(0,Math.min(p.nx-1,v)),a=clip(p.cuts[s]-p.edge-5),b=clip(p.cuts[s+1]-p.edge+4)+1,part=Object.fromEntries(Object.entries(m).map(([k,v])=>[k,v.subarray(a*plane,b*plane)]));return w.volumeSlab(p,s,{...part,first:a},o,{left:ports[s-1]?.port2,right:ports[s]?.port1})}));
 for(const c of ports)c.port1.close();for(const {traces,ids} of got)ids.forEach((n,i)=>all.set(traces.subarray(i*p.ns,(i+1)*p.ns),n*p.ns));return all;
}
const v=2000,Q=20,vmax=v*Math.sqrt(relaxation.factor(Q)[0]),base={width:900,length:700,depth:600,dx:20,dy:25,vmin:v,vmax,freq,record:.7,sample:4,free:false,loss:relaxation};
if(['plain','VTI','TTI'].includes(only)){
 // Elliptical rock is uniform rock in stretched coordinates, so its waves are exact as well.
 const d=only==='plain'?0:.15,axis=only==='TTI'?[.5,.3]:[0,0],p=w.volumePlan({...base,vmax:vmax*Math.sqrt(1+2*d),aniso:d>0,tilt:only==='TTI'}),rock={vp:v,rho:2,loss:share(Q),...(d?{eps:d,delta:d}:{}),...(only==='TTI'?{ax:axis[0],ay:axis[1]}:{})};
 const s={x:Math.round(200/p.hx),y:Math.round(200/p.hy),z:Math.round(200/p.hz)},r=[[700,200],[200,550],[650,500]].map(([x,y])=>[Math.round(x/p.hx),Math.round(y/p.hy)]),rz=Math.round(380/p.hz),got=await solve(p,fill(p,()=>rock),{shot:s,receivers:r,receiverZ:rz}),n=[...axis,Math.sqrt(1-axis[0]**2-axis[1]**2)];
 r.forEach(([x,y],i)=>{const g=[(x-s.x)*p.hx,(y-s.y)*p.hy,(rz-s.z)*p.hz],along=g.reduce((a,b,k)=>a+b*n[k],0),R=Math.sqrt((g.reduce((a,b)=>a+b*b,0)-along**2)/(1+2*d)+along**2),mine=got.subarray(i*p.ns,(i+1)*p.ns),want=wave(R/v,Q,p.ns,4),dry=wave(R/v,0,p.ns,4),top=a=>Math.max(...a.map(Math.abs)),k=top(mine)/top(want);
  if(only==='plain'){const change=misfit(dry,want);assert(change>.3);console.log('Attenuation changes the wave by '+(100*change).toFixed(0)+' %')}check('Amplitude',Math.abs(k*4*Math.PI*R*(1+2*d)-1),.02);
  check((only==='plain'?'Uniform':'Elliptical '+only)+' rock with Q '+Q+', '+Math.round(R)+' m',misfit(mine.map(v=>v*4*Math.PI*R*(1+2*d)),want),.03)});
}
if(only==='zero'){
 // The time of a zero-offset section is two-way, and so is its loss.
 const p=w.volumePlan({...base,vmin:v/2,vmax:vmax/2}),z=300,run=q=>solve(p,fill(p,d=>({vp:v,rho:d>z?2.4:2,loss:share(q)})),{receivers:[[p.nx>>1,p.ny>>1]],receiverZ:4}),[a,b]=await Promise.all([run(Q),run(0)]),K=[...Array(p.nz).keys()].find(k=>k*p.hz>z),T=2*((K-.5-4)*p.hz)/v,spectrum=(a,f)=>{let x=0,y=0;a.forEach((v,j)=>{x+=v*Math.cos(2*Math.PI*f*j*.004);y+=v*Math.sin(2*Math.PI*f*j*.004)});return Math.hypot(x,y)};
 const exact=[wave(T,Q,p.ns,4),wave(T,0,p.ns,4)];for(const f of [6,12,20])check('Zero-offset reflection, loss at '+f+' Hz',Math.abs(spectrum(a,f)/spectrum(b,f)/(spectrum(exact[0],f)/spectrum(exact[1],f))-1),.02);
}
if(only==='slabs')for(const kind of ['plain','VTI','TTI']){
 const go=threads=>{const p=w.volumePlan({...base,width:700,length:350,depth:350,vmin:1500,vmax:3300,record:.35,free:true,threads,aniso:kind!=='plain',tilt:kind==='TTI'}),q={width:0};return solve(p,fill(p,z=>({vp:z<60?1500:2600,rho:z<60?1:2.2,loss:z<60?0:share(25),...(kind!=='plain'?{eps:z<60?0:.12,delta:z<60?0:.05}:{}),...(kind==='TTI'?{ax:z<60?0:.3,ay:0}:{})})),{shot:{x:p.nx>>1,y:p.ny>>1,z:2},receivers:Array.from({length:p.nx},(_,i)=>[i,i%p.ny]),receiverZ:2}).then(a=>[p,a])},[[,a],[p,b]]=await Promise.all([go(1),go(3)]);
 assert.equal(p.slabs,3);assert(a.some(v=>v));check('Three slabs against one, '+kind,misfit(b,a),1e-6);
}
if(only==='still'){
 // Without loss anywhere the records do not change, and energy fades over a long run.
 const go=async(loss,q,more={})=>{const p=w.volumePlan({...base,width:500,length:450,depth:400,loss,...more});return solve(p,fill(p,z=>({vp:v,rho:2,...(loss?{loss:share(q)}:{})})),{shot:{x:8,y:8,z:6},receivers:[[14,12]],receiverZ:9})},[a,b]=await Promise.all([go(relaxation,0),go(null,0)]);check('Loss of zero against no attenuation',misfit(a,b),1e-6);
 const late=await go(relaxation,10,{record:4,free:true,vmax:v*Math.sqrt(relaxation.factor(10)[0])}),top=(x,y)=>Math.max(...late.subarray(x,y).map(Math.abs));check('Energy left after 3 s, Q 10',top(750)/top(0),.002);
}

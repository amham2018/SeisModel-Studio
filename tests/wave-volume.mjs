// 3D acoustic modelling against exact solutions: direct wave, ghost, reflection, edges, slabs and exploding reflectors.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFile} from 'node:child_process';
const only=process.argv[2],parts=['direct','ghost','layer','edges','slabs','zero'];
if(!only){await Promise.all(parts.map(n=>new Promise((ok,no)=>execFile(process.execPath,[process.argv[1],n],(e,out,err)=>{process.stdout.write(out);e?no(Error(n+'\n'+err)):ok()}))));console.log('3D wave equation passed');process.exit(0)}
const read=n=>readFileSync(new URL('../src/'+n,import.meta.url),'utf8'),w=new Function(read('wave-kernel.js')+read('volume-kernel.js')+read('wave-model.js')+read('wave-volume.js')+';return {volumePlan,volumeSlab}')();
const freq=12,ricker=t=>{const y=(Math.PI*freq*t)**2;return (1-2*y)*Math.exp(-y)},green=(R,v,t)=>ricker(t-R/v)/(4*Math.PI*R);
const base={width:1000,length:800,depth:800,dx:20,dy:25,vmin:2000,vmax:2000,freq,record:.8,sample:4};
const model=(p,fn)=>{const vp=new Float32Array(p.nx*p.ny*p.nz),rho=new Float32Array(vp.length);for(let i=0,q=0;i<p.nx;i++)for(let j=0;j<p.ny;j++)for(let k=0;k<p.nz;k++,q++)[vp[q],rho[q]]=fn(i*p.hx,j*p.hy,k*p.hz);return {vp,rho}};
async function solve(p,m,o){
 const plane=p.ny*p.nz,ports=Array.from({length:p.slabs-1},()=>new MessageChannel()),all=new Float32Array(o.receivers.length*p.ns),movie=[];
 const got=await Promise.all(Array.from({length:p.slabs},(_,s)=>{const clip=v=>Math.max(0,Math.min(p.nx-1,v)),a=clip(p.cuts[s]-15),b=clip(p.cuts[s+1]-10+4)+1;return w.volumeSlab(p,s,{vp:m.vp.subarray(a*plane,b*plane),rho:m.rho.subarray(a*plane,b*plane),first:a},o,{left:ports[s-1]?.port2,right:ports[s]?.port1},q=>{if(q.frame!==undefined)movie.push(q)})}));
 for(const c of ports)c.port1.close();for(const {traces,ids} of got)ids.forEach((n,i)=>all.set(traces.subarray(i*p.ns,(i+1)*p.ns),n*p.ns));return {traces:all,movie};
}
const check=(name,value,limit)=>{assert(value<=limit,name+' '+value+' exceeds '+limit);console.log(name.padEnd(60),(100*value).toFixed(3)+' % (limit '+100*limit+' %)')};
const misfit=(a,fn,p)=>{let e=0,q=0;for(let j=0;j<p.ns;j++){const g=fn(j*p.sample/1000);e+=(a[j]-g)**2;q+=g*g}return Math.sqrt(e/q)};
const node=(p,x,y,z)=>[Math.round(x/p.hx),Math.round(y/p.hy),Math.round(z/p.hz)],far=(p,a,b)=>Math.hypot((a[0]-b[0])*p.hx,(a[1]-b[1])*p.hy,(a[2]-b[2])*p.hz);
if(only==='direct')for(const [accuracy,limit] of [['Fast',.06],['Balanced',.03]]){
 const p=w.volumePlan({...base,free:false,accuracy}),s=node(p,300,300,300),r=[node(p,800,300,300),node(p,300,700,300),node(p,700,600,300)],{traces}=await solve(p,model(p,()=>[2000,2]),{shot:{x:s[0],y:s[1],z:s[2]},receivers:r,receiverZ:s[2]});
 r.forEach((q,i)=>check(accuracy+', direct wave '+['along x','along y','oblique'][i],misfit(traces.subarray(i*p.ns,(i+1)*p.ns),t=>green(far(p,s,q),2000,t),p),limit));
}
if(only==='ghost'){
 const p=w.volumePlan({...base,free:true}),s=node(p,300,400,150),q=node(p,700,400,250),{traces}=await solve(p,model(p,()=>[2000,2]),{shot:{x:s[0],y:s[1],z:s[2]},receivers:[q],receiverZ:q[2]}),up=[s[0],s[1],-s[2]];
 check('Free surface, direct wave and ghost',misfit(traces,t=>green(far(p,s,q),2000,t)-green(far(p,up,q),2000,t),p),.03);
}
if(only==='layer'){
 // A density contrast reflects by the same amount at every angle, so the image source is exact.
 const p=w.volumePlan({...base,free:false,accuracy:'Accurate'}),K=Math.round(500/p.hz),s=node(p,400,400,150),r=[node(p,400,400,150),node(p,700,600,150)],go=async d=>(await solve(p,model(p,(x,y,z)=>[2000,z>=K*p.hz-1e-6?d:2]),{shot:{x:s[0],y:s[1],z:s[2]},receivers:r,receiverZ:s[2]})).traces,[a,b]=[await go(3),await go(2)],image=[s[0],s[1],2*(K-.5)-s[2]];
 r.forEach((q,i)=>check('Reflection of a density contrast, '+['zero offset','oblique'][i],misfit(a.subarray(i*p.ns,(i+1)*p.ns).map((v,j)=>v-b[i*p.ns+j]),t=>.2*green(far(p,image,q),2000,t),p),.04));
}
if(only==='edges'){
 // Late times hold only energy that returned from the edges.
 const p=w.volumePlan({...base,free:false,record:1.2}),s=node(p,500,400,400),{traces}=await solve(p,model(p,()=>[2000,2]),{shot:{x:s[0],y:s[1],z:s[2]},receivers:[node(p,560,400,400),node(p,900,700,400)],receiverZ:s[2]});
 for(const i of [0,1]){const a=traces.subarray(i*p.ns,(i+1)*p.ns),peak=Math.max(...a.map(Math.abs));check('Energy returned from the edges, '+['centre','near a corner'][i],Math.max(...a.subarray(110).map(Math.abs))/peak,.01)}
}
if(only==='slabs'){
 // Several slabs give the same samples as one, with a free surface, layers and all movie parts.
 const go=async threads=>{const p=w.volumePlan({...base,width:800,length:500,depth:500,vmin:1500,vmax:3000,record:.5,threads}),s=node(p,400,250,20),r=[];for(let i=0;i<p.nx;i+=4)for(let j=0;j<p.ny;j+=5)r.push([i,j]);return {p,...await solve(p,model(p,(x,y,z)=>z<150?[1500,1]:z<300+x/8?[2200,2.1]:[3000,2.4]),{shot:{x:s[0],y:s[1],z:s[2]},receivers:r,receiverZ:1,frames:8,slices:{x:s[0],y:s[1],z:10}})}},[a,b]=await Promise.all([go(1),go(3)]);
 assert.equal(b.p.slabs,3);let e=0,q=0;a.traces.forEach((v,i)=>{e+=(v-b.traces[i])**2;q+=v*v});check('Three slabs against one',Math.sqrt(e/q),1e-6);assert(q>0);
 const whole=a.movie.find(m=>m.frame===5),parts=b.movie.filter(m=>m.frame===5).sort((x,y)=>x.from-y.from),line=Float32Array.from(parts.flatMap(m=>[...m.xz]));assert.equal(line.length,whole.xz.length);assert(line.every((v,i)=>Math.abs(v-whole.xz[i])<=1e-6*Math.abs(whole.xz[i])+1e-12));assert.equal(parts.filter(m=>m.yz).length,1);
}
if(only==='zero'){
 // Flat reflectors give the plane-wave section: reflection coefficient times the wavelet at the two-way time.
 const p=w.volumePlan({...base,vmin:1000,vmax:1250,width:900,length:900,depth:700,free:false,accuracy:'Fast'}),K=Math.round(300/p.hz),q=[p.nx>>1,p.ny>>1],{traces}=await solve(p,model(p,(x,y,z)=>z>=K*p.hz-1e-6?[2500,2]:[2000,2]),{receivers:[q],receiverZ:0}),T=2*(K-.5)*p.hz/2000,a=traces.subarray(0,Math.round((T+.09)*250));
 check('Exploding reflectors, flat bed',misfit(a,t=>ricker(t-T)/9,{ns:a.length,sample:4}),.06);
}

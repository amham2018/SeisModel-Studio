// Point-source shots in a 2D model from a few 2D runs: exact solution, and the full 3D engine.
import {readFileSync} from 'node:fs';import assert from 'node:assert/strict';
const read=f=>readFileSync(new URL('../src/'+f+'.js',import.meta.url),'utf8'),code=['wave-kernel','wave-model','wave-point','volume-kernel','wave-volume'].map(read).join('\n');
const F=new Function(code+';return {wavePlan,wavePointPlan,wavePointSource,waveSolve,volumePlan,volumeSlab}')();
const misfit=(a,b)=>{let e=0,q=0;a.forEach((v,i)=>{e+=(v-b[i])**2;q+=b[i]**2});return 100*Math.sqrt(e/q)},check=(name,v,most)=>{console.log(name.padEnd(58),v.toFixed(2)+' %');assert(v<most,name+' '+v)};
const run=(p,q,vp,rho,options)=>{const signature=F.wavePointSource(p),sum=new Float32Array(options.receivers.length*p.ns);q.fades.forEach((fade,i)=>F.waveSolve({...p,fade},vp,rho,{...options,signature}).traces.forEach((v,k)=>{sum[k]+=q.weights[i]*v}));return sum};
const wavelet=(f,t)=>{const y=(Math.PI*f*t)**2;return (1-2*y)*Math.exp(-y)};
{
 const freq=10,record=1.6,v=2000,p=F.wavePlan({width:2800,depth:400,dx:20,vmin:v,vmax:v,freq,record,sample:4,free:false}),q=F.wavePointPlan({vmin:1500,vmax:4000,freq,record}),n=p.nx*p.nz,z=Math.round(300/p.h),shot={x:Math.round(200/p.h),z:Math.round(100/p.h)},xs=[250,500,1000,2600].map(x=>Math.round(x/p.h)),got=run(p,q,new Float32Array(n).fill(v),new Float32Array(n).fill(2),{shot,receiverZ:z,receivers:xs.map(x=>({x,z}))});
 const want=Float32Array.from(got,(_,k)=>{const r=Math.hypot(xs[Math.floor(k/p.ns)]-shot.x,z-shot.z)*p.h;return wavelet(freq,(k%p.ns)*.004-r/v)/(4*Math.PI*r)});
 console.log(q.fades.length+' runs, fit '+(100*q.error).toFixed(2)+' %');xs.forEach((x,i)=>check('Uniform, '+Math.round((x-shot.x)*p.h)+' m along the line',misfit(got.subarray(i*p.ns,(i+1)*p.ns),want.subarray(i*p.ns,(i+1)*p.ns)),1.5));
}
// Water, layers with a dome, density and a free surface against the 3D engine.
{
 const at=(x,z)=>{const d=60*Math.exp(-(((x-350)/150)**2));return z<80?[1500,1]:z<240-d?[2000,2.1]:[2800,2.4]},freq=10,record=.5,q={width:700,depth:400,dx:20,vmin:1500,vmax:2800,freq,record,sample:4,free:true};
 const g=F.volumePlan({...q,length:600,dy:20,accuracy:'Accurate',threads:1,grid:{hx:10,hy:10,nz:41}}),V=new Float32Array(g.nx*g.ny*g.nz),D=V.slice();for(let i=0;i<g.nx;i++)for(let j=0;j<g.ny;j++)for(let k=0;k<g.nz;k++)[V[(i*g.ny+j)*g.nz+k],D[(i*g.ny+j)*g.nz+k]]=at(i*g.hx,k*g.hz);
 const p=F.wavePlan({...q,points:5.5}),w=F.wavePointPlan(q),vp=new Float32Array(p.nx*p.nz),rho=vp.slice();for(let i=0;i<p.nx;i++)for(let k=0;k<p.nz;k++)[vp[i*p.nz+k],rho[i*p.nz+k]]=at(i*p.h,k*p.hz);
 const X=[300,440,600],mid=g.ny>>1,z=40,a=await F.volumeSlab(g,0,{vp:V,rho:D,first:0},{shot:{x:Math.round(200/g.hx),y:mid,z:Math.round(z/g.hz)},receivers:X.map(x=>[Math.round(x/g.hx),mid]),receiverZ:Math.round(z/g.hz)}),b=run(p,w,vp,rho,{shot:{x:Math.round(200/p.h),z:Math.round(z/p.h)},receiverZ:Math.round(z/p.h),receivers:X.map(x=>({x:Math.round(x/p.h),z:Math.round(z/p.h)}))});
 console.log(w.fades.length+' runs of '+p.cells+' cells against '+g.cells+' cells in 3D');check('Layered dome against the full 3D engine',misfit(b,a.traces),2);
 const flat=F.waveSolve(p,vp,rho,{shot:{x:Math.round(200/p.h),z:Math.round(z/p.h)},receiverZ:Math.round(z/p.h),receivers:X.map(x=>({x:Math.round(x/p.h),z:Math.round(z/p.h)}))}).traces;let xy=0,yy=0;flat.forEach((v,i)=>{xy+=v*a.traces[i];yy+=v*v});console.log('For comparison, a line source with the best single gain: '+misfit(flat.map(v=>v*xy/yy),a.traces).toFixed(0)+' %');
}
console.log('Point-source shots from 2D runs passed');

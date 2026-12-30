// Shot of the 3D engine through a dipping bed and a salt ball, for the comparison with Devito. node validation/volume.mjs OUT.json [accuracy]
import {readFileSync,writeFileSync} from 'node:fs';
const read=n=>readFileSync(new URL('../src/'+n,import.meta.url),'utf8'),w=new Function(read('wave-kernel.js')+read('volume-kernel.js')+read('wave-model.js')+read('wave-volume.js')+';return {volumePlan,volumeSlab}')();
const freq=12,step=(d,s=30)=>.5+.5*Math.tanh(d/s);
// Velocity in m/s and density in g/cm3. Changes are 30 m wide, so that they do not depend on the grid.
const rock=(x,y,z)=>{const bed=step(z-(380+.18*x+.1*y)),salt=step(130-Math.hypot(x-620,y-420,z-330));let v=2000+500*z/800,r=2.1+.1*z/800;v+=(3000-v)*bed;r+=(2.45-r)*bed;v+=(4300-v)*salt;r+=(2.15-r)*salt;return [v,r]};
const p=w.volumePlan({width:1000,length:800,depth:800,dx:20,dy:20,vmin:2000,vmax:4400,freq,record:.8,sample:4,free:false,accuracy:process.argv[3]||'Balanced',threads:1});
const vp=new Float32Array(p.nx*p.ny*p.nz),rho=new Float32Array(vp.length);for(let i=0,q=0;i<p.nx;i++)for(let j=0;j<p.ny;j++)for(let k=0;k<p.nz;k++,q++)[vp[q],rho[q]]=rock(i*p.hx,j*p.hy,k*p.hz);
const node=(x,y)=>[Math.round(x/p.hx),Math.round(y/p.hy)],s=node(300,300),z=Math.round(80/p.hz),r=[[300,400],[500,300],[600,400],[800,300],[700,600],[900,600]].map(a=>node(...a)).map(a=>[...a,z]);
const t=Date.now(),{traces}=await w.volumeSlab(p,0,{vp,rho,first:0},{shot:{x:s[0],y:s[1],z},receivers:r,receiverZ:z},{},()=>{});
writeFileSync(process.argv[2],JSON.stringify({ns:p.ns,sample:p.sample/1000,h:[p.hx,p.hy,p.hz],shot:[s[0]*p.hx,s[1]*p.hy,z*p.hz],receivers:r.map(a=>[a[0]*p.hx,a[1]*p.hy,a[2]*p.hz]),traces:Array.from(traces)}));console.log('App',p.nx,p.ny,p.nz,'cells of',p.hx,p.hy,p.hz,'m',Date.now()-t,'ms');

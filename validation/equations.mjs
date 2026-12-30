// Shots of the equation engine for the comparison with Devito. node validation/equations.mjs OUT.json [cell in m]
import {createRequire} from 'node:module';import {writeFileSync} from 'node:fs';
const q=createRequire(import.meta.url)('../src/equation-engine.js'),library=createRequire(import.meta.url)('../src/equation-library.js'),h=+process.argv[3]||8,width=2400,depth=1600,nx=Math.round(width/h)+1,nz=Math.round(depth/h)+1,step=(d,s=40)=>.5+.5*Math.tanh(d/s);
export const rock=(x,z)=>{const bed=step(z-(700+.2*x)),salt=step(220-Math.hypot(x-1500,z-650));let vp=2000+.3*z,vs=900+.2*z,rho=2.1;vp+=(3100-vp)*bed;vs+=(1700-vs)*bed;rho+=(2.4-rho)*bed;vp+=(4300-vp)*salt;vs+=(2400-vs)*salt;rho+=(2.15-rho)*salt;return {vp,vs,rho}};
const r={vp:new Float32Array(nx*nz),vs:new Float32Array(nx*nz),rho:new Float32Array(nx*nz)};for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const v=rock(i*h,j*h);for(const k in r)r[k][i*nz+j]=v[k]}
const g={nx,nz,h,pad:24,hz:8,record:1.4,sample:.004,top:'absorb',vmax:4300,shot:{x:640,z:320},receivers:[640,960,1280,1600,1920,2240].map(x=>({x,z:480}))},out={g,cases:{}};
for(const id of ['density','elastic','tti']){// No S wave from the source in the tilted rock: the anisotropy fades out around it.
 const text=library.find(e=>e.id===id).text.replace('epsilon = 0.2','k = 1 - exp(-((x-640)^2 + (z-320)^2)/200^2)\nepsilon = 0.2*k')
 // Devito holds the normal stresses on the nodes, so receivers of the mean stress need no interpolation there.
 .replace('record = uz','record = (sxx + szz)/2').replace('delta   = 0.1','delta = 0.1*k'),c=q.compile(text),it=q.solve(c,g,r);let v;const t=Date.now();while(!(v=it.next()).done);out.cases[id]={traces:Array.from(v.value.traces),ns:v.value.ns};console.log(id,'dt',v.value.dt,Date.now()-t,'ms')}
writeFileSync(process.argv[2],JSON.stringify(out));

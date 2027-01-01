import assert from 'node:assert/strict';import {createRequire} from 'node:module';const O=createRequire(import.meta.url)('../src/outcrop.js');
const nx=200,nz=300,dx=10,dz=4,v=2400,make=f=>{const vp=new Float32Array(nx*nz).fill(v),rho=new Float32Array(nx*nz);for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)rho[i*nz+j]=f(i,j);return {nx,nz,dx,dz,vp,rho}},w=(t,p)=>{const a=(Math.PI*p*t)**2;return (1-2*a)*Math.exp(-a)};
// A flat boundary gives its coefficient times the wavelet.
{const g=make((i,j)=>j<150?2:2.2),s=O.open(g),q=O.image(s,30),R=.5*Math.log(1.1);let e=0;for(let j=80;j<220;j++)e=Math.max(e,Math.abs(q[100*nz+j]-R*w(2*(j-149.5)*dz/v,30)));console.log('Flat boundary: peak',q[100*nz+150].toFixed(4),'for',R.toFixed(4),'largest error',(e/R).toFixed(4));assert(e<.02*R)}
// A dipping boundary: full strength at 30 degrees when dips to 45 are imaged, and gone when only 15 are.
{const t=Math.tan(Math.PI/6),line=i=>150+(i-100)*dx*t/dz,g=make((i,j)=>2+.2*Math.min(1,Math.max(0,j-line(i)+.5))),s=O.open(g),top=d=>{const q=O.image(s,30,d);let m=0;for(let i=90;i<110;i++)for(let j=130;j<170;j++)m=Math.max(m,Math.abs(q[i*nz+j]));return m},a=top(45),b=top(15);console.log('Dip 30°:',a.toFixed(4),'seen and',b.toFixed(4),'with dips to 15°');assert(Math.abs(a-.0477)<.004);assert(b<.12*a)}
// An edge spreads over a width that shrinks with the frequency.
{const g=make((i,j)=>j>=150&&j<153&&i>=100?2.3:2),s=O.open(g),wide=p=>{const q=O.image(s,p,45),row=i=>{let m=0;for(let j=140;j<163;j++)m=Math.max(m,Math.abs(q[i*nz+j]));return m},full=row(160);let a=0,b=0;for(let i=60;i<160;i++){if(!a&&row(i)>.2*full)a=i;if(!b&&row(i)>.8*full)b=i}return (b-a)*dx},a=wide(12),b=wide(45);console.log('Edge 20–80 %:',a,'m at 12 Hz,',b,'m at 45 Hz');assert(a>2*b)}
// Beds and limits
{const g=make((i,j)=>j<100?2:j<110?2.2:2),list=O.beds(g);assert(list.length&&list.every(b=>Math.abs(b-40)<1e-6));const l=O.limits(list,2400,15,30);assert(Math.abs(l.thin-40)<1e-9&&Math.abs(l.wide-80)<1e-9&&l.share===1);assert(Math.abs(O.needed(list,2400)-15)<1e-9);assert.equal(O.limits(list,2400,14,30).share,0)}
console.log('Outcrop passed');

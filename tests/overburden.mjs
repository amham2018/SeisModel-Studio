import assert from 'node:assert/strict';import {createRequire} from 'node:module';const O=createRequire(import.meta.url)('../src/overburden.js');
const col=(n,f)=>{const v=new Float64Array(n),r=new Float64Array(n);for(let j=0;j<n;j++)[v[j],r[j]]=f(j);return [v,r]},end=(v,r,q,n,dz,f)=>{let e;const b=O.down(v,r,q,n,dz,f,(j,p)=>{e=p});return [e,b]};
// One boundary lets 1 − R² of the energy through, at any frequency.
{const [v,r]=col(100,j=>j<50?[2000,2]:[4000,2.5]),R=(10000-4000)/14000;for(const f of [5,30,90])assert(Math.abs(end(v,r,null,100,5,f)[0]-(1-R*R))<1e-12)}
// A bed: the exact formula of a plate, and full transmission at half a wavelength.
{const dz=1,d=20,[v,r]=col(200,j=>j>=90&&j<90+d?[4000,2.5]:[2000,2]),A=4000,B=10000,m=(A/B+B/A)/2;let worst=0;for(let f=2;f<220;f+=3){const T=1/(Math.cos(2*Math.PI*f*d*dz/4000)**2+m*m*Math.sin(2*Math.PI*f*d*dz/4000)**2);worst=Math.max(worst,Math.abs(T-end(v,r,null,200,dz,f)[0]))}console.log('Plate, largest error',worst.toExponential(1));assert(worst<1e-10);assert(Math.abs(end(v,r,null,200,dz,100)[0]-1)<1e-10)}
// Nothing is lost without absorption: what does not go through goes back.
{let s=7;const u=()=>(s=s*16807%2147483647)/2147483647,[v,r]=col(600,()=>[2000+2500*u(),2+.6*u()]);let e=0;for(const f of [8,25,60,120]){const [t,b]=end(v,r,null,600,4,f);e=Math.max(e,Math.abs(t+b*b-1))}console.log('Energy, largest error',e.toExponential(1));assert(e<1e-9);
 // Thin beds take more from high frequencies.
 const q=O.spectrum(v,r,null,600,4,599,[8,40]);assert(q[1].beds>q[0].beds+1);
 const p=O.profile(v,r,null,600,4,30);assert.equal(p.length,600);assert(p[599]>p[100]);const w=O.worst(p,599);assert(w.to<=599&&w.loss>0)}
// Absorption alone: 27.3 dB per wavelength path divided by Q.
{const [v,r]=col(401,()=>[2500,2.2]),q=new Float64Array(401).fill(50),l=O.spectrum(v,r,q,401,5,400,[30])[0],one=-20*Math.log10(end(v,r,q,401,5,30)[0]),want=27.2875*2*2000*30/2500/50;console.log('Absorption',one.toFixed(2),'dB for',want.toFixed(2));assert(Math.abs(one-want)<1e-3*want&&l.all<1.1*one&&l.all>.7*one&&Math.abs(l.beds)<1e-9)}
console.log('Overburden passed');

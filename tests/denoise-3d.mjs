// 3D poststack denoising against clean curved beds, with and without a fault.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const P=new Function(readFileSync(new URL('../src/transform-processing.js',import.meta.url),'utf8')+';return panelFx')();
let seed=7;const uniform=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)+.5)/4294967296,gauss=()=>Math.sqrt(-2*Math.log(uniform()))*Math.cos(2*Math.PI*uniform());
const nx=48,ny=40,ns=200,c={domain:'Time',nx,ny,ns,dt:4,dx:25,dy:25},ricker=t=>{const a=(Math.PI*28*t)**2;return (1-2*a)*Math.exp(-a)};
const make=fault=>{const a=new Float32Array(nx*ny*ns);for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)for(let j=0;j<ns;j++){let v=0;for(const [t0,g] of [[30,1],[62,-.8],[95,.7],[118,-.9],[150,1]]){const t=t0+7*Math.sin(x/11)+5*Math.cos(y/9)+(fault&&x+.4*y>34?6:0);v+=g*ricker((j-t)*.004)}a[(y*nx+x)*ns+j]=v}return a};
const db=(a,b)=>{let e=0,r=0;for(let i=0;i<a.length;i++){e+=(a[i]-b[i])**2;r+=b[i]**2}return 10*Math.log10(e/r)};
const volume=(k,a,p={},cc=c)=>{const q={...P.defaults(k,cc),...p};P.check(k,q,cc);let from=a,out=new Float32Array(a.length);for(const pass of P.passes(k,q,cc)){if(pass.kind==='block')out.fill(0);for(let i=0;i<pass.count;i++)P.put(out,cc,pass,i,P.run(k,P.take(from,cc,pass,i),q,P.meta(cc,pass)));from=out}return out};
// [operator, settings, largest error on curved beds, with a fault, on clean input]
const cases=[['tpSmooth3',{scan:8},-7.8,-7.3,-17],['tpSmooth3',{scan:8,kind:1},-6.4,-6,-20],['tpSmooth3',{scan:8,kind:2},-5,-4.9,-15],['tpRna',{},-8.2,-7.8,-17],['tpRank3',{},-11.5,-10.5,-19],['tpDiffuse',{scan:8},-12.5,-10.5,-45],['tpNlm',{scan:8},-11,-9.5,-16]];
const bad=[],clean=[make(0),make(1)],dirty=clean.map(a=>a.map(v=>v+.35*gauss()));console.log('Noisy input',dirty.map((a,i)=>db(a,clean[i]).toFixed(1)).join(' / '),'dB');
for(const [k,p,...limits] of cases){const got=[db(volume(k,dirty[0],p),clean[0]),db(volume(k,dirty[1],p),clean[1]),db(volume(k,clean[1],p),clean[1])];console.log(k,JSON.stringify(p),got.map(v=>v.toFixed(1)).join(' / '),'dB');got.forEach((v,i)=>{if(!(v<limits[i]))bad.push(k+' '+JSON.stringify(p)+' '+v.toFixed(1)+' limit '+limits[i])})}
// Several blocks leave no seam, and the parts of structural smoothing add up to the input.
{const cc={...c,ny:60},big=new Float32Array(nx*60*ns);for(let i=0;i<big.length;i++)big[i]=dirty[0][i%dirty[0].length];const q=P.defaults('tpRank3',cc);assert(P.passes('tpRank3',q,cc)[0].count>1);for(const [k,p] of [['tpSmooth3',{scan:8}],['tpNlm',{scan:8}]]){const f={...P.defaults(k,cc),...p},one=P.run(k,big,f,P.meta(cc,{kind:'block',n:nx,dx:25})),two=volume(k,big,p,cc),e=db(two,one);console.log(k,'in blocks against one piece',e.toFixed(0),'dB');if(!(e<-30))bad.push('Seam '+k+' '+e)}
 const a=volume('tpSmooth3',dirty[0],{scan:8}),b=volume('tpSmooth3',dirty[0],{scan:8,keep:1});assert(db(a.map((v,i)=>v+b[i]),dirty[0])<-100,'Parts add up');}
// A single line and an empty volume.
{const line={...c,ny:1},a=dirty[0].slice(0,nx*ns);for(const [k,p] of cases){const b=volume(k,a,p,line);assert(b.every(Number.isFinite)&&db(b,clean[0].slice(0,nx*ns))<3.4,k+' on a line');assert(volume(k,new Float32Array(nx*8*ns),p,{...c,ny:8}).every(v=>v===0),k+' on zeros')}}
assert.deepEqual(bad,[]);console.log('3D denoising passed');

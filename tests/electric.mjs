/* Electrical surveys against exact answers: uniform rock, flat beds, endless rock, the rule of images, and a vertical contact. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const E=createRequire(import.meta.url)('../src/electric.js'),rel=(a,b)=>Math.abs(a-b)/Math.abs(b),worst={};
const note=(k,v)=>{worst[k]=Math.max(worst[k]||0,v)};
{const q=E.apparent(...E.layered([[1,7]],.3),.3);assert(rel(q.rho,7)<1e-12&&Math.abs(q.phase-45)<1e-9)}
// Flat beds in both modes.
const fs=[10,1,.1,.01,.001],beds=[[300,2],[700,20],[1500,1.5],[1,200]],column=(d)=>{let s=0;for(const [h,r] of beds){s+=h;if(d<s)return r}return 200};
const m=E.mesh({x0:0,x1:20000,nx:24,floor:0,deep:3500,low:1.5,high:200,f:fs}),flat=new Int32Array(m.x.length),mid=j=>(m.z[j]+m.z[j+1])/2;
// Current runs along the beds, so cells carry the mean conductivity over their depth, so beds that end inside a cell stay as thick as they are.
const mean=j=>{let s=0;for(let k=0;k<50;k++)s+=1/column(m.z[j]+(k+.5)/50*(m.z[j+1]-m.z[j]));return 50/s};
for(const f of fs)for(const way of ['te','tm']){const t=performance.now(),s=E.sound(m,(i,j)=>mean(j),flat,f,way),i=m.x.length>>1,q=E.apparent(s.zr[i],s.zi[i],f),x=E.apparent(...E.layered(beds,f),f);note('beds rho '+way,rel(q.rho,x.rho));note('beds phase '+way,Math.abs(q.phase-x.phase));note('ms',performance.now()-t)}
// The sea bed under 1000 m of water, where the field is weak: the same beds without the water above.
{const o=E.mesh({x0:0,x1:20000,nx:24,floor:1000,deep:3500,low:.3,high:200,f:[.3,.01]}),k=o.z.findIndex(z=>Math.abs(z-1000)<1),fl=new Int32Array(o.x.length).fill(k);for(const f of [.3,.01])for(const way of ['te','tm']){const s=E.sound(o,(i,j)=>{const d=(o.z[j]+o.z[j+1])/2;return d<1000?.3:10},fl,f,way),q=E.apparent(s.zr[40],s.zi[40],f);note('sea bed rho',rel(q.rho,10));note('sea bed phase',Math.abs(q.phase-45))}}
// Vertical contact 10 and 100 Ωm, current along the line: E jumps by the ratio of the rocks, and both ends are uniform.
{const o=E.mesh({x0:-5000,x1:5000,nx:100,floor:0,deep:6000,low:10,high:100,f:[1]}),s=E.sound(o,i=>(o.x[i]+o.x[i+1])/2<0?10:100,new Int32Array(o.x.length),1,'tm'),q=o.x.map((_,i)=>E.apparent(s.zr[i],s.zi[i],1).rho),z=o.x.findIndex(v=>Math.abs(v)<1);note('contact far',Math.max(rel(q[3],10),rel(q.at(-4),100)));note('contact step',Math.abs(Math.log10(q[z+2]/q[z-2])/2-1));}
// The source. Two rocks at very low frequency: an image in the sea bed. Then uniform rock under air, where the answer is known at every frequency.
const off=[500,1000,2000,4000,8000,12000];
E.source(off,{f:1e-7,sea:1,depth:3000,source:2960,receiver:2999,air:false},[[1,9]]).forEach((v,i)=>{const r=off[i],one=h=>{const q=Math.hypot(r,h);return 3*r*r/q**5-1/q**3},x=(one(39)+.8*one(41))/(4*Math.PI);note('image in the bed',rel(v[0],x))});
for(const f of [.01,.1,1])E.source(off.slice(1),{f,sea:10,depth:200,source:4,receiver:6},[[1,10]]).forEach((v,i)=>{const r=off[i+1],a=Math.sqrt(Math.PI*f*E.MU/10)*r,e=Math.exp(-a),c=Math.cos(a),s=Math.sin(a),p=[(1+a)*e*c+a*e*s,a*e*c-(1+a)*e*s],k=10/(2*Math.PI*r**3);for(const [n,add] of [[0,1],[2,-2]])note('under air',Math.hypot(v[n]-k*(add+p[0]),v[n+1]-k*p[1])/Math.hypot(k*(add+p[0]),k*p[1]))});
// Beds split in two change nothing, and a thin resistor is seen in line far better than beside the source.
{const o={f:.25,sea:.3,depth:1000,source:970,receiver:999},b=[[1000,1.5],[100,1.5],[1,1.5]],g=[[1000,1.5],[100,60],[1,1.5]],h=[[400,1.5],[600,1.5],[40,60],[60,60],[1,1.5]],[A,B,C]=[b,g,h].map(q=>E.source([6000],o,q)[0]);note('split',Math.max(...B.map((v,i)=>rel(C[i],v))));const inline=Math.hypot(B[0],B[1])/Math.hypot(A[0],A[1]),side=Math.hypot(B[2],B[3])/Math.hypot(A[2],A[3]);assert(inline>1.5&&inline>side*1.2,inline+' '+side)}
// Rocks: salt far above shale, gas above brine, and deeper water conducts better.
const R=(r,d,z)=>E.resistivity(r,d,z);assert(R('Salt',2.16,2000)>500&&R('Gas sand',2.05,2000)>8*R('Sand',2.25,2000)&&E.brine(35,100)<E.brine(35,10)&&R('Shale',2.3,1500)>.6&&R('Shale',2.3,1500)<6);assert(rel(E.brine(35,10),.26)<.15);
for(const [k,v] of Object.entries(worst))console.log(k.padEnd(18),v.toPrecision(3));
for(const [k,v] of Object.entries({'beds rho te':.02,'beds rho tm':.02,'beds phase te':.6,'beds phase tm':.6,'sea bed rho':.02,'sea bed phase':.6,'contact far':.05,'contact step':.25,'image in the bed':.012,'under air':.02,split:1e-6}))assert(worst[k]<v,k+' '+worst[k]);
console.log('Electrical surveys passed');

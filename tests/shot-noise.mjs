// Noise in the shots: every kind is finite, repeatable and near its level, and the coherent ones arrive when they should.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../src/'+f,import.meta.url),'utf8'),grab=(f,name)=>{const s=read(f),i=s.indexOf('function '+name+'(');let d=0,k=s.indexOf('{',s.indexOf(')',i));for(;;k++){if(s[k]==='{')d++;if(s[k]==='}'&&!--d)break}return s.slice(i,k+1)};
const help='function rng(a){return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}function normal(r){return Math.sqrt(-2*Math.log(r()||1e-12))*Math.cos(2*Math.PI*r())}';
const N=new Function(help+grab('noise.js','noiseBand')+grab('wavelets.js','qFFT')+read('shot-noise.js')+';return shotNoise')();
const n=120,ns=750,dt=.004,T=ns*dt,x=Array.from({length:n},(_,k)=>k*25),rec=(i=3)=>({index:i,sx:600,x,n,ns,dt,width:3000,trace:k=>{const o=new Float32Array(ns);for(const z of [.5,.9,1.3,1.9,2.4]){const t=Math.hypot(z,Math.abs(k*25-600)/2200);for(let j=-20;j<20;j++){const q=Math.round(t/dt)+j;if(q>=0&&q<ns)o[q]+=(1-2*(Math.PI*25*j*dt)**2)*Math.exp(-((Math.PI*25*j*dt)**2))}}return o}});
const ref=N.reference([rec()]),make=(t,o={},i=3)=>N.make(rec(i),[N.fresh(t,{seed:5,...o})],ref,rec),power=(a,i,t0=0,t1=T)=>{let e=0;for(let j=Math.round(t0/dt);j<Math.round(t1/dt);j++)e+=a[i*ns+j]**2;return e},peak=(a,i)=>{let b=0;for(let j=0;j<ns;j++)if(Math.abs(a[i*ns+j])>Math.abs(a[i*ns+b]))b=j;return b*dt};
// Every kind and every ready condition.
for(const [k,t] of Object.entries(N.types)){if(t.real||t.level===null)continue;const q=t.set.find(s=>s.key==='share'),own=q?{share:q.label==='Shots'?100:Math.min(60,q.max)}:{},a=make(k,own),b=make(k,own);let e=0;for(const v of a){assert(Number.isFinite(v),k);e+=v*v}assert(e>0,k+' is silent');assert.deepEqual(a,b,k+' repeats');const level=20*Math.log10(Math.sqrt(e/a.length)/ref);assert(level>t.level-34&&level<t.level+12,k+' level '+level);
 // The smallest and the largest settings work as well.
 for(const end of ['min','max'])for(const v of make(k,Object.fromEntries(t.set.map(s=>[s.key,s[end]]))))if(!Number.isFinite(v))assert.fail(k+' at '+end)}
for(const k of Object.keys(N.presets))for(const v of N.make(rec(),N.preset(k),ref,rec))if(!Number.isFinite(v))assert.fail(k);
// Guided waves travel in the water: nothing before d/v of the seabed, most of the energy after d/1500. Low modes are cut off.
{const a=make('guided',{fall:8000}),i=100,d=x[i]-600;assert(power(a,i,0,d/2300-.06)<.01*power(a,i));assert(power(a,i,d/1500-.05)>.6*power(a,i),'Guided waves');const deep=make('guided',{deep:8,high:40});assert(deep.every(v=>Math.abs(v)<1e-6),'40 Hz does not fit in 8 m of water')}
// Mud roll is slow and does not wrap around the record.
{const a=make('scholte',{fall:3000}),i=60;assert(power(a,i,0,.45)<.02*power(a,i),'Mud roll comes too early '+power(a,i,0,.45)/power(a,i));assert(power(a,104,0,1)<.01*power(a,i),'Mud roll wraps around')}
// The thrusters and the whale move out with the speed of water: the delay between two channels.
{const a=make('rig',{at:0,side:0,blades:0}),lag=(60*25)/1500,m=Math.round(lag/dt);let s=0,p=0,q=0;for(let j=m;j<ns;j++){const u=a[20*ns+j-m],v=a[80*ns+j];s+=u*v;p+=u*u;q+=v*v}assert(s/Math.sqrt(p*q)>.97,'Thrusters '+s/Math.sqrt(p*q))}
// The shaken box is the same on all channels, and a dip of zero is what makes it.
{const a=make('common');for(let j=0;j<ns;j+=7)assert.equal(a[j],a[77*ns+j])}
// Ringing follows the trace and leaves the quiet start alone. Only some receivers ring, the same on every shot.
{const on=i=>{const a=make('ringing',{share:30},i);return x.map((_,k)=>power(a,k)>0)},a=make('ringing',{share:100});assert.deepEqual(on(2),on(5));assert(power(a,24,0,.35)<1e-6*power(a,24));}
// Ice: the high notes arrive first. Clipping keeps the trace within its limit, and a clock moves it as a whole.
{const c={...rec(),trace:()=>new Float32Array(ns)};let seen=0;for(let seed=1;seed<9;seed++){const a=N.make(c,[N.fresh('ice',{seed,count:1,reach:5000})],ref),zero=(i,t0,t1)=>{let k=0;for(let j=Math.round(t0/dt)+1;j<t1/dt;j++)if(a[i*ns+j]*a[i*ns+j-1]<0)k++;return k/(t1-t0)/2};for(let i=0;i<n;i++){let first=-1,end=-1;for(let j=0;j<ns;j++)if(a[i*ns+j]){if(first<0)first=j;end=j}if(first>5&&end<ns-5&&end-first>120){const m=(end-first)*dt/3,s=first*dt;assert(zero(i,s,s+m)>1.3*zero(i,s+2*m,s+3*m),'The note falls');seen++}}}console.log('Ice, traces',seen);assert(seen>10)}
{const a=make('clip',{limit:6}),m=ref*10**(6/20);for(let i=0;i<n;i+=7){const s=rec().trace(i);for(let j=0;j<ns;j++)assert(Math.abs(s[j]+a[i*ns+j])<=m*1.0001)}const b=make('clock',{ms:20,share:100}),i=24,s=rec().trace(i);let best=[0,0];for(let k=-6;k<=6;k++){let c=0;for(let j=10;j<ns-10;j++)c+=s[j-k]*(s[j]+b[i*ns+j]);if(c>best[0])best=[c,k]}assert(Math.abs(best[1])<=5);let e=0;for(let j=0;j<ns;j++)e+=b[i*ns+j]**2;assert(e>0)}
console.log(Object.keys(N.types).length+' kinds of noise passed');

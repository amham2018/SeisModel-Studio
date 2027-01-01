// A shot in its parts: amplitudes and times of every part over flat beds, and the sum.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const S=new Function(readFileSync(new URL('../src/shot-parts.js',import.meta.url),'utf8')+';return shotParts')();
const o={L:1200,depth:900,f:20,T:1.3,sx:600,sz:12,rz:12,every:100,dt:.002},p=S.plan(o,1500,3000),beds=[[300,1500,1],[600,2000,2],[1e9,3000,2.3]],rock={vp:new Float32Array(p.nx*p.nz),rho:new Float32Array(p.nx*p.nz)};
for(let i=0;i<p.nx;i++)for(let j=0;j<p.nz;j++){const b=beds.find(q=>j*p.h<q[0]);rock.vp[i*p.nz+j]=b[1];rock.rho[i*p.nz+j]=b[2]}
const from=performance.now(),r=S.all(rock,o,p),mid=r.x.findIndex(x=>Math.abs(x-r.sx)<p.h*1.5),tr=q=>r.rec[q].subarray(mid*r.ns,(mid+1)*r.ns),top=(a,t,w=.03)=>{let b=0;for(let j=Math.round((t-w)/o.dt);j<=(t+w)/o.dt;j++)if(Math.abs(a[j])>Math.abs(b))b=a[j];return b};console.log(Math.round(performance.now()-from)+' ms, '+p.nx+' by '+p.nz);
// The parts add up to the whole shot.
let e=0,f=0;for(let k=0;k<r.all.length;k++){let s=0;for(const q of r.rec)s+=q[k];e=Math.max(e,Math.abs(s-r.all[k]));f=Math.max(f,Math.abs(r.all[k]))}assert(e<2e-5*f,'Sum '+e/f);
const t1=.4-2*12/1500+.0,t2=t1+.3,sea=tr(1),z1=1500,z2=4000,z3=6900;
// Primaries: half the step of ln Z, at the right times, and weaker with the distance of the wave.
const a1=top(sea,t1),a2=top(sea,t2);assert(a1>0&&a2>0);const spread=Math.sqrt((576+600*2000/1500)/576),want=Math.log(z3/z2)/Math.log(z2/z1)/spread;console.log('Second over first reflection',(a2/a1).toFixed(3),'wanted',want.toFixed(3));assert(Math.abs(a2/a1/want-1)<.08);
const wait=(a,t0,t1)=>{let m=0;for(let j=Math.round(t0/o.dt);j<t1/o.dt;j++)m=Math.max(m,Math.abs(a[j]));return m};
assert(wait(sea,.08,t1-.06)<.01*a1,'Nothing before the seabed');assert(wait(sea,t2+.08,1.25)<.05*a1,'One pass makes no multiples');
// Direct wave: gone once it has passed.
assert(wait(tr(0),.15,1.25)<.01*wait(tr(0),0,.1),'The direct wave has no echoes '+wait(tr(0),.15,1.25)/wait(tr(0),0,.1));
// The internal multiple comes one pass of the second bed later, with opposite sign to r1 r2 r2. Transmission weakens the second primary.
const ins=tr(2);assert(top(ins,t2+.3)<0,'Internal multiple');assert(top(ins,t2)<0&&Math.abs(top(ins,t2))<a2,'Transmission loss');assert(wait(ins,.08,t1-.06)<.01*a1);
// Ghosts turn the primary around: 16 ms later for source and receiver. The sea floor multiple comes at twice the time, turned.
const gh=tr(3);assert(top(gh,t1+.016,.012)<0,'Ghost');const su=tr(4);assert(wait(su,.1,t1+.1)<.05*a1,'No surface multiple before its time '+wait(su,.1,t1+.1)/a1);assert(wait(su,.72,.88)>.1*a1,'Seabed multiple');
// The movie holds the same parts.
assert.equal(r.frames.length,5);assert(r.frames[0].length>30&&r.frames[4].every(a=>a.every(Number.isFinite)));
console.log('Shot in its parts passed');

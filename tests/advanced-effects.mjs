import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const lab=read('sections/09.js');
const fx=new Function(lab.slice(0,lab.indexOf('/* Experimental bounded WebGPU'))+
 lab.split('\n').find(line=>line.startsWith('function labFFTSize('))+'\n'+read('advanced-effects.js')+'\nreturn advancedFx')();
const c={ns:1024,nx:21,ny:3,domain:'Time',dt:2,nout:1};
const impulse=new Float32Array(c.ns);impulse[100]=1;
const sine=Float32Array.from(impulse,(_,j)=>Math.cos(2*Math.PI*32*j/c.ns));
function run(op,a,extra={},x=0,model=c){
 const params={...fx.defaults(op,model),...extra};
 return fx.plan(op,params,model)(a,x,1);
}
const near=(a,b,t=1e-6)=>assert(Math.abs(a-b)<=t,a+' != '+b);
const error=(a,b)=>fx.rms(a.map((v,i)=>v-b[i]));
for(const model of [c,{...c,domain:'Depth',dz:2.5}]){
 for(const op in fx.ops){
  assert.deepEqual(run(op,sine,{mix:0},2,model),sine);
  assert.deepEqual(run(op,new Float32Array(c.ns),{},1,model),new Float32Array(c.ns));
  assert(run(op,sine,{},3,model).every(Number.isFinite));
 }
}
const ghost=run('fxGhost',impulse);
for(const [j,value] of [[100,1],[106,-.5],[112,-.5],[118,.25]])near(ghost[j],value);
assert(error(run('fxDeghost',ghost),impulse)<.1*error(ghost,impulse));
const notch=run('fxDeghost',sine,{sourcePct:100,receiverPct:100,cap:6});
assert(fx.rms(notch)<=fx.rms(sine)*10**.3);
for(const period of [80,80.25,1200]){
 const reverb=run('fxReverb',impulse,{period});
 assert(reverb.slice(0,100).every(v=>v===0));
 assert(error(run('fxDereverb',reverb,{period}),impulse)<1e-6);
}
const tone={tone:62.5,harmonics:2,angle:32};
const hum=run('fxHum',sine,tone);
assert(error(run('fxHumReject',hum,tone),sine)<1e-6);
assert.throws(()=>run('fxHum',sine,{tone:125,harmonics:2}),/Nyquist|below/);
assert.throws(()=>run('fxSubtract',sine,{gate:1025}),/gate/);
const shifted=run('fxDrift',impulse,{drift:3});
near(shifted[103],1);assert.deepEqual(run('fxAlign',shifted,{drift:3}),impulse);
const noisy=run('fxNoise',sine,{snr:9});
near(20*Math.log10(fx.rms(sine)/error(sine,noisy)),9,1e-5);
assert.deepEqual(run('fxNoise',sine,{snr:9}),noisy);
assert.notDeepEqual(run('fxNoise',sine,{snr:9},1),noisy);
assert(fx.rms(run('fxSubtract',sine,{gate:256}))<fx.rms(sine));
assert(error(run('fxSubtract',sine,{subtract:0}),sine)<1e-6);
const attenuated=run('fxQ',sine);
assert(fx.rms(attenuated.slice(-256))<fx.rms(attenuated.slice(0,256)));
assert(error(run('fxInverseQ',attenuated),sine)<error(attenuated,sine));
assert(error(run('fxInverseQ',sine,{cap:0}),sine)<1e-6);
// Compare each new response with an independent complex-arithmetic formula.
const cx=(a,f,dt=.002)=>{let r=0,i=0;for(let j=0;j<a.length;j++){const w=2*Math.PI*f*(j-100)*dt;r+=a[j]*Math.cos(w);i-=a[j]*Math.sin(w)}return [r,i]};
const div=([a,b],[x,y])=>[(a*x+b*y)/(x*x+y*y),(b*x-a*y)/(x*x+y*y)];
for(const f of [5,10,20,45]){
 const w=2*Math.PI*f,w0=20*Math.PI;
 const geo=cx(run('fxGeophone',impulse),f),g=div([-w*w,0],[w0*w0-w*w,1.4*w0*w]);
 near(geo[0],g[0],.01);near(geo[1],g[1],.01);
 let e=[1,0];for(let n=1;n<=3;n++){const b=.3**n*Math.exp(-n*(f/40)**2);e[0]+=b*Math.cos(w*n*.12);e[1]-=b*Math.sin(w*n*.12)}
 const bub=cx(run('fxBubble',impulse),f);near(bub[0],e[0],.001);near(bub[1],e[1],.001);
 const R=Math.exp(-2*(w/1500*.75)**2),rough=cx(run('fxRoughGhost',impulse),f);
 near(rough[0],1-R*Math.cos(w*.016),.001);near(rough[1],R*Math.sin(w*.016),.001);
}
// A calm sea is a full-strength simple ghost. Roughness partly fills the first notch.
const calm=run('fxRoughGhost',impulse,{sea:0});near(calm[100],1);near(calm[108],-1);
const notchLevel=sea=>Math.hypot(...cx(run('fxRoughGhost',impulse,{sea}),62.5));
assert(notchLevel(0)<.001&&notchLevel(1.5)>notchLevel(.75)&&notchLevel(.75)>.05);
// Band-limited reflections recover through every matched correction.
const events=Float32Array.from(impulse,(_,j)=>[150,330,560,800].reduce((s,k,n)=>{const q=(Math.PI*30*(j-k)*.002)**2;return s+(n%2?-1:1)*(1-2*q)*Math.exp(-q)},0));
for(const [effect,limit] of [['fxGeophone',.15],['fxBubble',.15],['fxRoughGhost',.15],['fxDisperse',.02],['fxFootprint',1e-6]]){
 const changed=run(effect,events,{},4),fixed=run(fx.pair[effect],changed,{},4),before=error(changed,events),after=error(fixed,events);
 assert(before>.02*fx.rms(events),effect+' has no visible effect');
 assert(after<limit*before,effect+' recovery '+after/before);
 if(fx.ops[fx.pair[effect]].keys.includes('damping')){
  const exact=error(run(fx.pair[effect],changed,{damping:.01,cap:40},4),events)/before;
  assert(exact<.03,effect+' weakly regularized recovery '+exact);
 }
 if(process.env.SHOW)console.log(effect,'default residual',after/before);
}
// Phase-only dispersion keeps energy and delays low frequencies by −T ln(f/f₀)/(πQ).
{
 const slow=f=>Float32Array.from(impulse,(_,j)=>Math.exp(-(((j-700)*.002/.12)**2))*Math.cos(2*Math.PI*f*(j-700)*.002));
 const phase=(a,f)=>{let r=0,i=0;for(let j=0;j<a.length;j++){const w=2*Math.PI*f*(j-700)*.002;r+=a[j]*Math.cos(w);i-=a[j]*Math.sin(w)}return Math.atan2(i,r)};
 for(const f of [15,30,60]){
  const a=slow(f),b=run('fxDisperse',a,{quality:60});
  near(fx.rms(b)/fx.rms(a),1,.02);
  near(-phase(b,f)/(2*Math.PI*f),-1.4/(Math.PI*60)*Math.log(f/30),.0006);
 }
}
assert.throws(()=>run('fxDisperse',events,{quality:5}),/window/);
assert.throws(()=>run('fxGeophone',events,{natural:130},0,{...c,dt:4}),/Natural/);
assert.throws(()=>run('fxBubble',events,{bubbleMs:900}),/bubble/);
assert.throws(()=>run('fxFootprint',events,{yPeriod:1}),/Inline period/);
near(run('fxFootprint',impulse,{fade:0},0)[100],1.25);near(run('fxFootprint',impulse,{fade:0},4)[100],.75);
console.log('Advanced effects passed · geophone, bubble, rough sea, dispersion, footprint · ghost timing, notch stabilization, reverberation, Q, harmonics, statics, SNR, spectral subtraction, depth and time safety');

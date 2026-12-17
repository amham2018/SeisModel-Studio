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
console.log('Advanced effects passed · ghost timing, notch stabilization, reverberation, Q, harmonics, statics, SNR, spectral subtraction, depth and time safety');

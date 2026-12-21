const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const env={};
vm.runInNewContext(['wavelets','qc-science'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n'),env);
const c={domain:'Depth',wave:'Ricker',freq:25,dz:2},b={z:100,rc:.1,vp:2000};
const trace=Float32Array.from({length:101},(_,j)=>env.waveValue(c,(j-50.2)*.002));
for(const val of [0,.001,1]){
 const a={...b};env.pickQC(trace.map(()=>val),[a],c,25);assert.equal(a.flag,'missing');assert.equal(a.confidence,null);
}
const a={...b};env.pickQC(trace,[a],c,25);assert.equal(a.flag,'matched');assert(Math.abs(a.shift-.4)<.04);
const beds=[{...b},{...b,z:102}];env.pickQC(trace,beds,c,25);assert(beds.every(e=>e.flag==='unresolved'&&e.shift===null));
console.log('Flat traces, subsample recovery and shared picks passed');
const stats=env.qcShiftStatistics();
for(const pick of [...beds,{flag:'ambiguous',shift:23},{flag:'matched',shift:NaN}])stats.add(pick);
assert.equal(stats.report().matchedShiftCount,0);
assert.equal(stats.report().meanSignedPeakShiftM,null);
stats.add({flag:'matched',shift:-2});
assert.equal(stats.report().peakShiftSampleStdDevM,null);
for(const shift of [0,2])stats.add({flag:'matched',shift});
assert.equal(stats.report().meanAbsolutePeakShiftM,4/3);
assert.equal(stats.report().meanSignedPeakShiftM,0);
assert.equal(stats.report().peakShiftSampleStdDevM,2);

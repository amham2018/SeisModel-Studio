import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const read=f=>readFileSync(new URL('../src/'+f+'.js',import.meta.url),'utf8');
const lab=read('sections/09');
const {api,q,field,waveValidate}=new Function(lab.slice(0,lab.indexOf('/* Experimental bounded'))+
 lab.slice(lab.indexOf('function labGassmann('),lab.indexOf('function lab4Options('))+
 ['wavelets','elastic-engine','prestack-engine','science','quantitative','field-data'].map(read).join('\n')+
 ';return {api:scienceLabTools,q:quantitative,field:fieldData,waveValidate}')();
const tests=q.validation();
for(const row of tests.rows)assert.equal(row[1],1,row[2]);
const g=api.demo(),ns=4097,newarr=new Float32Array(ns*g.options.count);
for(let i=0;i<g.options.count;i++)newarr.set(g.arr.subarray(i*750,(i+1)*750),i*ns);
g.options.ns=ns;g.arr=newarr;
const stack=api.velocity(g,[500,1500,3500,6,50,0,2000]).extra.rows;
assert.equal(stack.length,4097);
assert(stack.every(([t],i)=>Math.abs(t-2*i)<1e-8));
const c={domain:'Depth',freq:90,wave:'Ricker',dz:5,water:300,layers:[[300,2100]]};
assert.throws(()=>waveValidate(c),/Nyquist/);
assert.throws(()=>waveValidate({...c,domain:'Time',dt:4,freq:120}),/Nyquist/);
const log=field.las('~Well\nNULL. -999.25\n~Curve\nDEPT.M\nVP.M/S\nRHOB.G/CC\n~ASCII\n0 2000 2\n100 2000 2\n200 2000 3');
assert.equal(field.tie(log,[0,1,25]).rows[200][1],.2);
assert.throws(()=>field.las('~Curve\nDEPT.M\nVP.M/S\nRHOB.G/CC\n~ASCII\n0 -999.25 2'));
for(const format of [1,5]){
 const b=new ArrayBuffer(3848),v=new DataView(b);
 for(const [p,x] of [[3216,2000],[3220,2],[3224,format],[3500,256],[3502,1],[3714,2],[3716,2000]])v.setUint16(p,x);
 if(format===1){v.setUint32(3840,0x41100000);v.setUint32(3844,0xc1200000)}
 else{v.setFloat32(3840,1);v.setFloat32(3844,-2)}
 const f=new Blob([b]);
 assert.deepEqual([...(await field.segy(f,0,false)).arr],[1,-2]);
 await assert.rejects(field.segy(f,1,false));
 const two=new Blob([b,b.slice(3600)]);
 const window=await field.section(two,1,256,true);
 assert.equal(window.rows.length,1);
 assert.equal(window.rows[0][0],1);
 assert.equal(window.image.rms,Math.sqrt(2.5));
 assert.equal(window.image.depth,true);
 await assert.rejects(field.section(two,0,257,false));
 await assert.rejects(field.survey(two),/No varying/);
 const record=(il,xl)=>{
  const trace=b.slice(3600),header=new DataView(trace);
  header.setInt32(188,il);header.setInt32(192,xl);
  return trace;
 };
 const survey=await field.survey(new Blob([b.slice(0,3600),record(-3,8),record(-3,2),record(-3,2),record(5,10)]));
 assert.deepEqual([...survey.lines[0]],[-3,5]);
 const sorted=await field.lineSection(survey,0,-3,0,3,false);
 assert.deepEqual(sorted.rows.map(r=>r.slice(0,2)),[[2,1],[2,2],[8,0]]);
 assert.match(sorted.note,/Repeated bins/);
 const ranges=[];
 const observed={...survey,file:{size:survey.file.size,slice(a,b){
  if(a>=3600)ranges.push([a,b]);
  return survey.file.slice(a,b);
 }}};
 const reordered=await field.lineSection(observed,0,-3,0,3,false);
 assert.deepEqual(reordered,sorted);
 assert.deepEqual(ranges,[[3600,3600+3*survey.h.stride]]);
 ranges.length=0;
 const partial=await field.lineSection(observed,0,-3,1,2,false);
 assert.deepEqual(partial.rows,sorted.rows.slice(1));
 assert.deepEqual(ranges,[[3600,3848],[4096,4344]]);
 await assert.rejects(field.lineSection(survey,1,4,0,3,false),/Line not found/);
 await assert.rejects(field.lineSection(survey,0,5,1,3,false),/First position/);
 await assert.rejects(field.survey(two,()=>{throw Error('Cancelled')}),/Cancelled/);
 const box={il:-3,xl:2,ny:2,nx:2,depth:false};
 const grid=async records=>field.survey(new Blob([b.slice(0,3600),...records]));
 const regular=[record(5,8),record(5,2),record(-3,8),record(-3,2)];
 const full=await grid(regular);
 const cube=await field.cube(full,box);
 assert.deepEqual([...cube.field.ids],[3,2,1,0]);
 // Measure cube reads separately from the initial survey index scan.
 const filler=Array(20000).fill(record(13,14));
 const sparse=await grid([...regular.slice(0,2),...filler,...regular.slice(2),...filler]);
 assert.deepEqual(sparse.lines.map(a=>[...a]),[[-3,5,13],[2,8,14]]);
 assert.deepEqual(sparse.lines.map(a=>a.buffer.byteLength),[12,12]);
 const uniqueAxis=await grid([record(1,8),record(1,2),record(1,-4)]);
 assert.deepEqual(uniqueAxis.lines.map(a=>[...a]),[[1],[-4,2,8]]);
 assert.deepEqual([...uniqueAxis.axes[1]],[8,2,-4]);
 const reads=[];
 const measured={...sparse,file:{slice(start,end){
  reads.push(end-start);
  return sparse.file.slice(start,end);
 }}};
 const subset=await field.cube(measured,box);
 assert.deepEqual(subset.arr,cube.arr);
 assert.deepEqual([...subset.field.ids],[20003,20002,1,0]);
 assert.deepEqual(reads,[2*sparse.h.stride,2*sparse.h.stride]);
 const interleaved=await grid([regular[0],record(13,14),...regular.slice(1)]);
 const packed=await field.cube(interleaved,box);
 assert.deepEqual([...packed.field.ids],[4,3,2,0]);
 assert.deepEqual(packed.arr,cube.arr);
 assert.deepEqual(cube.field.increments,[8,6]);
 assert.deepEqual([...cube.arr],[1,-2,1,-2,1,-2,1,-2]);
 assert.equal(cube.peak,2);
 await assert.rejects(field.cube(full,box,()=>{throw Error('Cancelled')}),/Cancelled/);
 await assert.rejects(field.cube(await grid([...regular,regular[0]]),box),/Duplicate/);
 await assert.rejects(field.cube(await grid([...regular.slice(1),record(15,2)]),box),/missing bins/);
 const delayed=record(5,8);
 new DataView(delayed).setInt16(108,4);
 await assert.rejects(field.cube(await grid([delayed,...regular.slice(1)]),box),/delays/);
 await assert.rejects(field.cube(await grid([...regular,record(15,2),record(15,8)]),{...box,ny:3}),/Irregular/);
 const flagged=record(-3,2),flagView=new DataView(flagged);
 flagView.setInt16(28,2);
 const flaggedResult=await field.section(new Blob([b.slice(0,3600),flagged]),0,1,false);
 assert.deepEqual(flaggedResult.rows[0].slice(6,9),[1,2,0]);
 await assert.rejects(field.cube(await grid([...regular.slice(0,3),flagged]),box),/Dead/);
 flagView.setInt16(28,1);flagView.setInt32(36,150);
 await assert.rejects(field.cube(await grid([...regular.slice(0,3),flagged]),box),/Mixed offsets/);
 const geo=b.slice(0,3600);
 new DataView(geo).setUint16(3254,1);
 const cells=regular.map((trace,j)=>{
  const r=trace.slice(),val=new DataView(r);
  val.setInt16(70,-10);val.setUint16(88,1);
  val.setInt32(180,5000000-(j<2?120:0));val.setInt32(184,30000000+(j%2?0:500));
  return r;
 });
 const geoCube=await field.cube(await field.survey(new Blob([geo,...cells])),box);
 assert.deepEqual([geoCube.c.dx,geoCube.c.dy,geoCube.field.grid.azimuth],[50,12,0]);
 // SEG-Y Rev 1 trace bytes 71–72. A consistent invalid scalar still fits an affine grid.
 for(const scalar of [3,-25,0,10,-100]){
  const scaled=cells.map(cell=>{
   const copy=cell.slice();
   new DataView(copy).setInt16(70,scalar);
   return copy;
  });
  const cube=await field.cube(await field.survey(new Blob([geo,...scaled])),box);
  if(scalar===3||scalar===-25){
   assert.match(cube.field.grid.summary,/Nonstandard coordinate scalar/);
   assert.deepEqual([cube.c.dx,cube.c.dy,cube.field.grid.origin],[1,1,undefined]);
   assert.deepEqual(cube.arr,geoCube.arr);
  }else{
   const factor=scalar<0?-1/scalar:scalar||1;
   assert(Math.abs(cube.c.dx-500*factor)<1e-7);
   assert(Math.abs(cube.c.dy-120*factor)<1e-7);
  }
 }
 v.setUint16(3714,3);
 await assert.rejects(field.section(new Blob([f,b.slice(3600)]),0,2,false),/sampling/);
}
const fold=q.fold([120,25,96,12.5,100,6.25]);
assert.equal(fold.rows.reduce((s,r)=>s+r[1],0),11520);
assert(Math.abs(q.fluid([3000,1700,2.3,22,37,2.5,1.03,.1,.2]).rows[0][3]-3000)<1e-6);
const d={c:{nx:21,ns:128,domain:'Depth',dz:5,dx:25,xl:500,step:2},arr:Float32Array.from({length:21*128},(_,i)=>Math.exp(-((i%128-40-Math.floor(i/128))**2)/4))};
const picks=q.pick(d,0,10,50,3,6);
assert.equal(picks.rows.length,21);
assert(picks.rows.every((r,i)=>r[1]===(40+i)*5));
// Per-trace DC offsets must cancel in both correlation and signal screening.
const pulseLine=(offset,signal)=>({...d,arr:Float32Array.from(d.arr,(_,i)=>{
 const x=Math.floor(i/128);
 return offset*(x+1)+signal(x,i%128-40-x);
})});
const pickPulse=(x,k)=>k===0?1:0;
const track=line=>q.pick(line,0,10,50,3,6).rows;
const plain=track(pulseLine(0,pickPulse)),biased=track(pulseLine(8192,pickPulse));
assert.equal(biased.length,21);
assert.deepEqual(biased.map(([x,z,r,,gap])=>[x,z,r,gap]),plain.map(([x,z,r,,gap])=>[x,z,r,gap]));
assert.equal(biased[0][3],8193);
assert.throws(()=>track(pulseLine(8192,()=>0)),/insufficient energy/);
assert.throws(()=>track(pulseLine(8192,(x,k)=>k%2===0?1:0)),/tied peaks/);
assert.throws(()=>track(pulseLine(0,(x,k)=>pickPulse(x,k)*(x===10?1:.00001))),/No reliable/);
const rivals=pulseLine(0,(x,k)=>x===10?pickPulse(x,k):Number(Math.abs(k)===4)+.1*Number(k===5));
assert.throws(()=>q.pick(rivals,0,10,50,6,2),/XL 518 .competing peaks.*XL 522 .competing peaks/);
// A smooth event one sample beyond the lag limit can still pass reciprocal QC.
const faultLine=(shift,noise=0)=>({...d,c:{...d.c,nx:3},arr:Float32Array.from({length:384},(_,i)=>{
 const x=Math.floor(i/128),k=i%128-50-(x===2?shift:0);
 return Math.exp(-k*k/12)+noise*Math.sin(i*13);
})});
for(const sign of [-1,1]){
 for(const noise of [0,.003]){
  const stopped=q.pick(faultLine(4*sign,noise),0,1,50,3,8);
  assert.match(stopped.note,/XL 504.*search limit/);
  assert.deepEqual(stopped.rows.map(r=>r[0]),[500,502]);
  const edge=q.pick(faultLine(3*sign,noise),0,1,50,3,8);
  assert.equal(edge.rows[2][1],(50+3*sign)*5);
 }
 const wider=q.pick(faultLine(4*sign),0,1,50,4,8);
 assert.equal(wider.rows[2][1],(50+4*sign)*5);
}
assert(Math.abs(q.tensor(d,0,10,4).rows.find(r=>r[0]===250)[1]-.2)<1e-6);
console.log(tests.note,'Full stack, wavelet, LAS, SEG-Y, CMP, fluids, horizon and tensor checks passed');
const mapSlice=new Function(read('attribute-map')+';return fieldMap')();
const ramp={c:{nx:9,ny:9,ns:32},arr:Float32Array.from({length:81*32},(_,j)=>j%32-Math.floor(j/32)%9-2*Math.floor(j/288))};
const attributes=mapSlice(ramp,16,4).values;
assert(Math.abs(attributes[3][40]-1)<1e-8);
assert(Math.abs(attributes[4][40]-2)<1e-8);
assert(Number.isNaN(attributes[4][0]));
ramp.arr.fill(2);
const flat=mapSlice(ramp,16,4).values;
assert.equal(flat[1][40],2);
assert.equal(flat[2][40],1);
assert(Number.isNaN(flat[3][40]));
const pulse=Float64Array.from({length:512},(_,i)=>{const s=(Math.PI*.05*(i-120))**2;return .12*(1-2*s)*Math.exp(-s)});
assert.throws(()=>q.invert(pulse.map(x=>x*100),.002,[25,.001,60,5]),/calibration/);
const restored=q.invert(pulse.map(x=>x*100),.002,[25,.001,60,5,.01]);
assert(Math.abs(restored.rows.at(-1)[5]-6.37)<.01);
const normalize=new Function(read('project-schema')+';return normalizeProject')();
const legacy={dim:'2D',layers:[[100,2000,2]],nx:3,ny:1,dx:25,dy:25};
assert.equal(normalize({...legacy}).c.projectSchema,1);
assert.equal(normalize({...legacy}).c.anisoMode,'None');
assert.throws(()=>normalize({...legacy,anisoMode:'HTI'}),/anisotropy/);
assert.throws(()=>normalize({...legacy,projectSchema:3}),/Unsupported/);
assert.throws(()=>normalize({...legacy,customBodies:[{}],customFaults:[{}]}),/Body 1, Fault 1/);
assert.throws(()=>normalize({...legacy,objectCounts:{bodies:1,faults:0}}),/mismatch/);
const counted={...legacy,objectCounts:{bodies:0,faults:0,layers:2}};
assert.throws(()=>normalize({...counted}),/layer count mismatch/);
assert.equal(normalize({...counted,layers:[...legacy.layers,[200,2500,2.3]]}).c.layers.length,2);
assert.equal(normalize({...legacy,objectCounts:{bodies:0,faults:0}}).c.layers.length,1);
console.log('Geometry, header QC, tensor maps, calibration and project integrity passed');
const tied=field.tie(log,[0,1,25],'0,100\n100,200\n200,350');
assert.equal(tied.rows.at(-1)[0],350);
assert.equal(tied.rows.at(-1)[1],.2);
assert.throws(()=>field.tie(log,[0,1,25],'0,100\n100,210'),/span/);
const moving=api.demo();
const pane=q.panel(moving,[350,650,1400,2600,5,50]);
const best=pane.rows.filter(r=>r[0]===500).sort((a,b)=>b[2]-a[2])[0];
assert(Math.abs(best[1]-2000)<=20);
assert.deepEqual(pane.rows.slice().sort((a,b)=>b[6]-a[6])[0].slice(0,2),[500,2000]);
const single=new Float64Array(512).fill(1);single[240]=20;
assert(q.condition(single,.002,[10,50,4,4,5,0]).rows.every(r=>r[1]===0));
console.log('Checkshots, velocity panel and conditioning passed');
// Run the native entry point, including its embedded validator, against the browser fixture.
const {spawnSync}=await import('node:child_process');
const {mkdtempSync,writeFileSync,existsSync,rmSync}=await import('node:fs');
const {tmpdir}=await import('node:os');
const {fileURLToPath}=await import('node:url');
const dir=mkdtempSync(tmpdir()+'/seis-parity-');
try{
 const model=JSON.parse(readFileSync(new URL('../native-example.json',import.meta.url),'utf8'));
 for(const freq of [60,20]){
  model.freq=freq;
  writeFileSync(dir+'/model.json',JSON.stringify(model));
  const target=dir+'/'+freq+'.sgy';
  const job=spawnSync(process.execPath,[fileURLToPath(new URL('../native-engine.mjs',import.meta.url)),dir+'/model.json',target,'1'],{encoding:'utf8',timeout:30000});
  if(freq===60){
   assert.throws(()=>waveValidate(model),/Nyquist/);
   assert.match(job.stderr,/Nyquist/);
   assert(!existsSync(target));
  }else{
   waveValidate(model);
   assert.equal(job.status,0,job.stderr);
   assert(existsSync(target));
  }
 }
}finally{rmSync(dir,{recursive:true,force:true})}

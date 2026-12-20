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
 await assert.rejects(field.lineSection(survey,1,4,0,3,false),/Line not found/);
 await assert.rejects(field.lineSection(survey,0,5,1,3,false),/First position/);
 await assert.rejects(field.survey(two,()=>{throw Error('Cancelled')}),/Cancelled/);
 const box={il:-3,xl:2,ny:2,nx:2,depth:false};
 const grid=async records=>field.survey(new Blob([b.slice(0,3600),...records]));
 const regular=[record(5,8),record(5,2),record(-3,8),record(-3,2)];
 const full=await grid(regular);
 const cube=await field.cube(full,box);
 assert.deepEqual([...cube.field.ids],[3,2,1,0]);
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
assert(Math.abs(q.tensor(d,0,10,4).rows.find(r=>r[0]===250)[1]-.2)<1e-6);
console.log(tests.note,'Full stack, wavelet, LAS, SEG-Y, CMP, fluids, horizon and tensor checks passed');

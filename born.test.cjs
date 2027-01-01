const fs=require('node:fs'),assert=require('node:assert/strict');
const {solver,segy}=require('./born.js'),S=solver();
const nx=45,nz=32,N=nx*nz,h=10,m=new Float32Array(N),v=m.map((_,k)=>1700+5*(k%nz)),bed=new Float32Array(nx).fill(3);
const grid={nx,nz,h,m,v,bed},dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const o={mode:'ISO',field:'Downgoing',nodes:1,spacing:100,offset:180,step:20,source:10,dt:2,time:.44,wave:'Ricker',f:16,sweep:.2,velocity:100,eps:.13,del:.06,dip:31,azi:19};
const p=22*nz+15;m[p]=1;
for(const mode of ['ISO','VTI','TTI']){
 o.mode=mode;
 const r=S.run(grid,o),a=r[0].data;
 assert(a.some(x=>x!==0));
 const im=S.run(grid,o,r),z=im.indexOf(Math.max(...im))%nz;
 console.log(mode,'focus',z);assert(Math.abs(z-15)<=1);
 const y=a.map((_,i)=>Math.sin(i*.119)+Math.cos(i*.17));
 const l=dot(a,y),q=dot(m,S.run(grid,o,[{data:y}]));
 console.log('adjoint',l,q);assert(Math.abs(l-q)<.0002*Math.max(Math.abs(l),Math.abs(q)));
 const b=new DataView(segy(r,o,grid));assert.equal(b.getUint16(3216),2000);assert.equal(b.getInt32(3636),-180);assert.equal(b.getFloat32(3840+4*93),a[93]);
}
for(const wave of ['Ormsby','Klauder','Ricker']){const {w,n}=S.wave({...o,wave},.001);assert.equal(w[n],1)}
const l={nx,nz,dx:h,dz:h,vsValues:v.map((_,i)=>i%nz<3?0:800),values:v,rhoValues:v.map((_,i)=>i%nz<15?1:2)};
const small=S.grid(l);assert.equal(small.bed[0],3);
const job={...o,wave:'Image',nodes:3,step:40};
const rows=S.run(small,job);
assert.equal(rows.length,3);assert(rows.every(r=>r.data.some(x=>x!==0)&&r.data.every(Number.isFinite)));
assert.throws(()=>S.run(small,{...o,del:.3}));
assert.deepEqual(S.run(grid,{...o,eps:0,del:0,dip:0}),S.run(grid,{...o,mode:'ISO'}));
// Test convergence and independently reproduce the displayed residual.
for(const [mode,wave,velocity] of [['ISO','Ricker',100],['VTI','Ormsby',95],['TTI','Image',105]]){
 const config={...o,mode,wave,velocity,method:'LSRTM',iterations:2,time:.32,dt:4};
 const obs=S.run(grid,config),saved=obs[0].data.slice();
 const fit=S.migrate(grid,config,obs);
 assert.deepEqual(saved,obs[0].data);
 assert.deepEqual(fit.first,S.run(grid,config,obs));
 const predicted=S.run({...grid,m:fit.image,signature:grid.m},config,null,()=>{},true);
 const difference=saved.map((v,i)=>v-predicted[0].data[i]);
 const rel=Math.sqrt(dot(difference,difference)/dot(saved,saved));
 console.log(mode,wave,velocity,fit.history,rel);
 assert(fit.history[2]<fit.history[1]&&fit.history[1]<1);
 assert(Math.abs(rel-fit.history[2])<.0001);
}

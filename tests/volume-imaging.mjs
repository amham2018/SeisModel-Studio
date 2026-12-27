// 3D reverse time migration: a flat reflector and a point come back at their true positions, with the right strength and sign.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFile} from 'node:child_process';
const only=process.argv[2];
if(!only){await Promise.all(['open','free','point'].map(n=>new Promise((ok,no)=>execFile(process.execPath,[process.argv[1],n],(e,out,err)=>{process.stdout.write(out);e?no(Error(n+'\n'+err)):ok()}))));console.log('3D imaging passed');process.exit(0)}
const read=n=>readFileSync(new URL('../src/'+n,import.meta.url),'utf8'),w=new Function(read('wave-kernel.js')+read('volume-kernel.js')+read('wave-model.js')+read('wave-volume.js')+';return {volumePlan,volumeSlab,volumeImageSlab,volumeWeights}')();
const check=(name,ok,text)=>{console.log(name.padEnd(48),text);assert(ok,name+' '+text)},free=only==='free';
const base={width:1200,length:1200,depth:800,dx:20,dy:20,vmin:2000,vmax:2000,freq:12,record:1,sample:4,accuracy:'Fast'},p=w.volumePlan({...base,free}),N=p.nx*p.ny*p.nz;
const cube=fn=>{const a=new Float32Array(N);for(let i=0,q=0;i<p.nx;i++)for(let j=0;j<p.ny;j++)for(let k=0;k<p.nz;k++,q++)a[q]=fn(i,j,k);return a},c=[p.nx>>1,p.ny>>1],K=Math.round(500/p.hz),vp=cube(()=>2000);
// Density steps keep the velocity uniform. The point is one small dense cube.
const rho=cube((i,j,k)=>only==='point'?(Math.abs(i-c[0]-6)<2&&Math.abs(j-c[1])<2&&Math.abs(k-K)<2?3.5:2):k>=K?3:2),shot={x:c[0],y:c[1],z:2},every2=n=>Array.from({length:Math.ceil(n/2)},(_,i)=>2*i),xs=every2(p.nx),ys=every2(p.ny),receivers=xs.flatMap(i=>ys.map(j=>[i,j]));
const wave=await w.volumeSlab(p,0,{vp,rho,first:0},{shot,receivers,receiverZ:2}),ns=p.ns,far=receivers.map(([x,y])=>Math.hypot((x-c[0])*p.hx,(y-c[1])*p.hy)),q=w.volumePlan({...base,free:false,grid:p}),flat=cube(()=>2);
const one=await w.volumeImageSlab(q,0,{vp,rho:flat,first:0},{shot,receivers,receiverZ:2,traces:wave.traces,weights:w.volumeWeights(xs,ys,receivers.keys(),shot,Infinity,p.hx,p.hy),mute:far.map(d=>d/2000+.1),ghosts:free?[4*p.hz/2000,4*p.hz/2000]:null});
const at=(i,j,k)=>{const o=(i*p.ny+j)*p.nz+k;return one.num[o]/one.den[o]},column=(i,j)=>Array.from({length:p.nz},(_,k)=>k*p.hz>200?at(i,j,k):0),best=a=>a.reduce((m,v,k)=>Math.abs(v)>Math.abs(a[m])?k:m,0);
if(only==='point'){
 let top=0,where=[];for(let i=8;i<p.nx-8;i++)for(let j=8;j<p.ny-8;j++)for(let k=Math.round(250/p.hz);k<p.nz-4;k++){const v=Math.abs(at(i,j,k));if(v>top){top=v;where=[i,j,k]}}
 const off=[(where[0]-c[0]-6)*p.hx,(where[1]-c[1])*p.hy,(where[2]-K)*p.hz];check('Point, position of the strongest image',Math.hypot(...off)<=30,off.map(v=>v.toFixed(0)).join(', ')+' m off');
}else for(const [i,j,name] of [[c[0],c[1],'below the shot'],[c[0]+6,c[1]+3,'to the side']]){
 const a=column(i,j),k=best(a),miss=(k-K+.5)*p.hz;check((free?'Free surface':'Flat reflector')+' '+name+', depth',Math.abs(miss)<=p.hz,miss.toFixed(1)+' m off');check((free?'Free surface':'Flat reflector')+' '+name+', strength',a[k]>.2*(free?.65:.85)&&a[k]<.2*(free?1.35:1.15),a[k].toFixed(3)+' (true 0.200)');
 // Nothing of comparable strength elsewhere in the column.
 const rest=Math.max(...a.map((v,n)=>Math.abs(n-k)*p.hz>90?Math.abs(v):0));check('Largest value away from the reflector',rest<.25*a[k],(rest/a[k]).toFixed(2)+' of the reflector');
}

/* 3D images of elastic shots, made by the engine of the Windows program: depth and sign of one reflector, for P waves and for converted S waves. */
import assert from 'node:assert/strict';
import {execFileSync,spawn,spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
if(spawnSync('go',['version']).status!==0||spawnSync('gcc',['--version']).status!==0){console.log('Native engine: no Go or C compiler here, skipped');process.exit(0)}
const dir=mkdtempSync(join(tmpdir(),'native-')),exe=join(dir,'serve');execFileSync('go',['build','-o',exe,'./engine/serve'],{cwd:new URL('../desktop/',import.meta.url).pathname,stdio:'inherit'});
const server=spawn(exe),port=await new Promise(ok=>server.stdout.once('data',d=>ok(String(d).trim())));
const code=['wave-kernel.js','volume-kernel.js','wave-model.js','wave-elastic.js','wave-volume.js','wave-volume-elastic.js','wave-volume-native.js'].map(n=>readFileSync(new URL('../src/'+n,import.meta.url),'utf8')).join('\n');
const E=new Function('window','location',code+';return {volumePlan,volumeElasticModel,volumeElasticColumn,volumeElasticLimits,volumeWeights,studioNative}')({},{}),N=E.studioNative;N.base='http://127.0.0.1:'+port+'/host/native/';
const deep=320,cases=[
 {name:'harder rock, motion',low:[2800,1500,2300]},
 {name:'softer rock, motion, force',low:[1800,850,1900],force:true},
 {name:'harder rock, tilted axis',low:[2800,1500,2300],tilt:true},
 {name:'harder rock, pressure in water',low:[2800,1500,2300],bed:100}];
async function run({name,low,force,tilt,bed=-1}){
 const up=[2200,1150,2100],freq=8,p=E.volumePlan({width:1000,length:900,depth:600,dx:25,dy:25,vmin:850,vmax:3400,freq,record:.9,sample:4,accuracy:'Fast',free:false,tilt,limits:E.volumeElasticLimits}),n=p.nx*p.ny*p.nz,rz=2,shot={x:p.nx>>1,y:p.ny>>1,z:2,type:force?'force':'explosion'};
 const make=f=>{const m=E.volumeElasticModel(n,false,tilt);for(let i=0;i<p.nx*p.ny;i++)E.volumeElasticColumn(m,i*p.nz,p.nz,p.hz,z=>z<bed?[1500,0,1000]:f(z),4,null,tilt?()=>[.2,0]:null);return m},rx=[...Array(Math.ceil(p.nx/2))].map((_,i)=>2*i),ry=[...Array(Math.ceil(p.ny/2))].map((_,i)=>2*i),receivers=rx.flatMap(x=>ry.map(y=>[x,y])),want={shot,receivers,receiverZ:rz};
 let S=await N.session(p,make(z=>z<deep?up:low));const all=(await S.shot(want)).traces;S.close();S=await N.session(p,make(()=>up));const direct=(await S.shot(want)).traces;for(let i=0;i<all.length;i++)all[i]-=direct[i];
 const r=await S.image({...want,traces:all,weights:E.volumeWeights(rx,ry,receivers.map((_,i)=>i),shot,Infinity,p.hx,p.hy),mute:new Float32Array(receivers.length),motion:bed<0});S.close();
 const best=(num,den,dx,side)=>{const o=((shot.x+Math.round(dx/p.hx))*p.ny+shot.y)*p.nz;let m=0,at=0;for(let k=Math.round(200/p.hz);k<Math.round(450/p.hz);k++){const v=num[o+k]/(den[o+k]||1);if(v*side>m*side){m=v;at=k*p.hz}}return [m,at]};
 const sign=Math.sign(low[0]*low[2]-up[0]*up[2]),P=[-120,0,120].map(x=>best(r.num,r.den,x,sign)),C=[-150,150].map(x=>best(r.numS,r.denS,x,sign));
 console.log(name.padEnd(32),'P',P.map(v=>v[0].toFixed(3)+' at '+v[1].toFixed(0)).join(', '),' S',C.map(v=>v[0].toFixed(3)+' at '+v[1].toFixed(0)).join(', '),' '+p.hz.toFixed(0)+' m nodes');
 const strength=Math.abs(low[0]*low[2]-up[0]*up[2])/(low[0]*low[2]+up[0]*up[2]);
 for(const [v,z] of P){assert(Math.abs(z-deep)<1.6*p.hz,name+' depth');assert(Math.abs(v)>(bed<0?.25:.12)*strength&&Math.abs(v)<2*strength,name+' strength')}
 if(bed<0)for(const [v,z] of C){assert(Math.abs(v)>.01&&Math.abs(z-deep)<1.6*p.hz,name+' S depth')}
}
// In water the elastic image is the acoustic one.
async function water(){
 const freq=8,q={width:700,length:600,depth:500,dx:25,dy:25,vmin:1900,vmax:2900,freq,record:.7,sample:4,accuracy:'Balanced',free:false},out=[];
 for(const solid of [false,true]){const p=E.volumePlan({...q,limits:E.volumeElasticLimits}),n=p.nx*p.ny*p.nz,bed=(Math.round(250/p.hz)+.5)*p.hz,make=f=>{if(solid){const m=E.volumeElasticModel(n);for(let i=0;i<p.nx*p.ny;i++)E.volumeElasticColumn(m,i*p.nz,p.nz,p.hz,z=>[f(z),0,2000]);return m}return {vp:Float32Array.from({length:n},(_,i)=>f(i%p.nz*p.hz)),rho:new Float32Array(n).fill(2)}},shot={x:p.nx>>1,y:p.ny>>1,z:2,type:'explosion'};
  const rx=[...Array(Math.ceil(p.nx/2))].map((_,i)=>2*i),ry=[...Array(Math.ceil(p.ny/2))].map((_,i)=>2*i),receivers=rx.flatMap(x=>ry.map(y=>[x,y])),want={shot,receivers,receiverZ:2};let S=await N.session(p,make(z=>z<bed?2100:2700));const all=(await S.shot(want)).traces;S.close();S=await N.session(p,make(()=>2100));const direct=(await S.shot(want)).traces;for(let i=0;i<all.length;i++)all[i]-=direct[i];
  const r=await S.image({...want,traces:all,weights:E.volumeWeights(rx,ry,receivers.map((_,i)=>i),shot,Infinity,p.hx,p.hy),mute:new Float32Array(receivers.length)});S.close();const o=(shot.x*p.ny+shot.y)*p.nz;out.push(Array.from({length:40},(_,i)=>{const z=(100+i*9)/p.hz,k=Math.floor(z),u=z-k,g=k=>r.num[o+k]/r.den[o+k];return g(k)*(1-u)+g(k+1)*u}))}
 let a=0,b=0,c=0;out[0].forEach((v,i)=>{const w=out[1][i];a+=v*w;b+=v*v;c+=w*w});const same=a/Math.sqrt(b*c);console.log('Water against the acoustic engine: correlation',same.toFixed(4),'strength',Math.sqrt(c/b).toFixed(3));assert(same>.97&&Math.abs(Math.sqrt(c/b)-1)<.15);
}
try{const pick=process.argv[2];for(const c of cases)if(!pick||pick!=='water'&&c.name.includes(pick))await run(c);if(!pick||pick==='water')await water();console.log('Elastic images passed')}finally{server.kill();rmSync(dir,{recursive:true,force:true})}

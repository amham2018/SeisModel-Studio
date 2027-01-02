/* The native 3D engine of the Windows program against the engine of the page: every rock, a free surface, attenuation, zero offset, pictures and imaging, in each version for the processor. */
import assert from 'node:assert/strict';
import {execFileSync,spawn,spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
if(spawnSync('go',['version']).status!==0||spawnSync('gcc',['--version']).status!==0){console.log('Native engine: no Go or C compiler here, skipped');process.exit(0)}
execFileSync(process.execPath,[new URL('../scripts/build-native-kernel.mjs',import.meta.url).pathname,'--check']);
const dir=mkdtempSync(join(tmpdir(),'native-')),exe=join(dir,'serve'),servers=[];execFileSync('go',['build','-o',exe,'./engine/serve'],{cwd:new URL('../desktop/',import.meta.url).pathname,stdio:'inherit'});
const read=n=>readFileSync(new URL('../src/'+n,import.meta.url),'utf8');globalThis.window=globalThis;
const w=new Function(read('wave-kernel.js')+read('volume-kernel.js')+read('wave-model.js')+read('wave-elastic.js')+read('wave-volume.js')+read('wave-volume-native.js')+';return {volumePlan,volumeSlab,volumeImageSlab,volumeWeights,elasticRelaxation,studioNative}')(),N=w.studioNative;
const serve=kind=>new Promise(ok=>{const s=spawn(exe,{env:{...process.env,ENGINE_KIND:String(kind)}});servers.push(s);s.stdout.once('data',d=>ok('http://127.0.0.1:'+String(d).trim()+'/host/native/'))});
const far=(a,b)=>{let e=0,q=0;for(let i=0;i<a.length;i++){e+=(a[i]-b[i])**2;q+=b[i]**2}assert(q>0);return Math.sqrt(e/q)};
const cases={plain:{},free:{free:true},vti:{aniso:true},'vti free lossy':{aniso:true,free:true,lossy:true},tti:{aniso:true,tilt:true},'tti free lossy':{aniso:true,tilt:true,free:true,lossy:true},lossy:{lossy:true},zero:{zero:true},'zero tti':{zero:true,aniso:true,tilt:true}};
const pick=process.argv[2]?Object.fromEntries(Object.entries(cases).filter(([k])=>k===process.argv[2])):cases;
try{
 const kinds=[2,1,0],about=[];const bases=await Promise.all(kinds.map(serve));for(const b of bases){N.base=b;about.push((await N.look()).kind)}console.log('Versions',about.join(', '));
 let turn=0;for(const [name,o] of Object.entries(pick)){
  const loss=o.lossy?w.elasticRelaxation(12):null,p=w.volumePlan({width:640,length:420,depth:420,dx:20,dy:20,vmin:o.zero?750:1500,vmax:o.zero?2100:4200,freq:12,record:o.tilt?.24:.36,sample:4,free:!!o.free,aniso:!!o.aniso,tilt:!!o.tilt,loss}),n=p.nx*p.ny*p.nz,m={vp:new Float32Array(n),rho:new Float32Array(n),first:0};
  if(o.lossy)m.loss=new Float32Array(n);if(o.aniso)for(const k of ['eps','delta',...(o.tilt?['ax','ay']:[])])m[k]=new Float32Array(n);
  for(let i=0,q=0;i<p.nx;i++)for(let j=0;j<p.ny;j++)for(let k=0;k<p.nz;k++,q++){const z=k*p.hz,l=z<120?0:z<300+i*p.hx/8?1:2;m.vp[q]=[1500,2200,3000][l];m.rho[q]=[1,2.1,2.4][l];if(m.loss)m.loss[q]=[0,1/(40+loss.real),1/(80+loss.real)][l];if(m.eps){m.eps[q]=[0,.15,.2][l];m.delta[q]=[0,.06,.1][l]}if(m.ax){m.ax[q]=l?.4:0;m.ay[q]=l?-.25:0}}
  const s={x:p.nx>>1,y:p.ny>>1,z:3},receivers=[];for(let i=0;i<p.nx;i+=3)for(let j=0;j<p.ny;j+=4)receivers.push([i,j]);
  const want={shot:o.zero?null:s,receivers,receiverZ:1,frames:6,slices:{x:s.x,y:s.y,z:9}},films=[[],[]],t0=performance.now(),a=await w.volumeSlab(p,0,m,want,{},q=>{if(q.frame!==undefined)films[0].push(q)}),t1=performance.now();
  // Each rock runs in one version for the processor, and the first one in all of them.
  for(const b of turn?[bases[turn%3]]:bases){N.base=b;const on=await N.session(p,m,{zero:!!o.zero}),c=performance.now(),r=await on.shot(want,q=>{if(q.frame!==undefined)films[1].push(q)}),e=far(r.traces,a.traces),f=Math.max(...films[0].slice(1).map((q,i)=>Math.max(far(films[1][i+1].xz,q.xz),far(films[1][i+1].xy,q.xy),far(films[1][i+1].yz,q.yz))));
   console.log(name.padEnd(16),about[bases.indexOf(b)].padEnd(8),'records',e.toExponential(1),'pictures',f.toExponential(1),Math.round(t1-t0)+' ms in the page, '+Math.round(performance.now()-c)+' ms native, '+on.way);assert(e<2e-4&&f<2e-4,name);films[1]=[];
   // The same shot again gives the same record, whatever the number of steps at a time.
   if(name==='plain'||name==='vti'){const again=await on.shot(want);assert(far(again.traces,r.traces)<1e-5,'again')}
   if(!o.zero&&!o.free&&!o.lossy){const weights=w.volumeWeights([...Array(Math.ceil(p.nx/3))].map((_,i)=>3*i),[...Array(Math.ceil(p.ny/4))].map((_,i)=>4*i),receivers.map((_,i)=>i),s,Infinity,p.hx,p.hy),q={shot:s,receivers,receiverZ:1,traces:r.traces,weights,mute:new Float32Array(receivers.length).fill(.12),ghosts:null},x=await w.volumeImageSlab(p,0,m,q),y=await on.image(q),e1=far(y.num,x.num),e2=far(y.den,x.den);console.log(name.padEnd(25),'image',e1.toExponential(1),e2.toExponential(1));assert(e1<1e-2&&e2<1e-2,name+' image')}
   on.close()}
  turn++;
 }
 // Wrong requests, a broken model and a stop
 if(!process.argv[2]){N.base=bases[0];const p=w.volumePlan({width:900,length:600,depth:600,dx:20,dy:20,vmin:1500,vmax:3000,freq:12,record:3,sample:4,free:false}),n=p.nx*p.ny*p.nz,m={vp:new Float32Array(n).fill(2000),rho:new Float32Array(n).fill(2)};m.vp[7]=0;await assert.rejects(N.session(p,m),/Invalid velocity/);m.vp[7]=2000;await assert.rejects(N.session({...p,nx:5},m),/wrong size/);
  const on=await N.session(p,m),shot={shot:{x:9,y:9,z:9},receivers:[[3,3]],receiverZ:0};await assert.rejects(on.shot({...shot,receivers:[[p.nx,0]]}),/outside/);let calls=0;await assert.rejects(on.shot(shot,()=>{},()=>{if(++calls>3)throw Error('halt')}),/halt/);await new Promise(r=>setTimeout(r,300));const r=await on.shot(shot);assert(r.traces.some(v=>v));on.close()}
 console.log('Native engine passed');
}finally{servers.forEach(s=>s.kill());rmSync(dir,{recursive:true,force:true})}

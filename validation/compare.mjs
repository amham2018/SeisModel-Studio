// Compares the browser solvers with stored reference seismograms, without fitting time or amplitude.
// Usage: node validation/compare.mjs [case ...]
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
const read=f=>readFileSync(new URL(f,import.meta.url),'utf8');
export const wave=new Function(read('../src/wave-kernel.js')+read('../src/wave-model.js')+read('../src/wave-elastic.js')+';return {waveTaps,wavePlan,waveLimits,waveSolve,waveSolveAniso,waveSolveElastic,elasticStiffness,elasticAverage,elasticModel,elasticMaterial,elasticTilt,elasticRelaxation}')();
export const cases=JSON.parse(read('cases.json'));
// Relative RMS difference over the whole record, and the correlation at zero lag.
export function misfit(a,b){let e=0,q=0,s=0,c=0;for(let j=0;j<a.length;j++){e+=(a[j]-b[j])**2;q+=b[j]**2;s+=a[j]**2;c+=a[j]*b[j];}return {rms:Math.sqrt(e/q),correlation:c/Math.sqrt(q*s)};}
// Run one case in a window that needs its absorbing layers.
export function elasticCase(name,{scale=1,half=1400,depth=1500}={}){
 const c=cases[name],{layers,source,fold}=c,cut=(i,x)=>layers[i][0]-(fold?.interface===i?fold.height*Math.cos(2*Math.PI*x/fold.length):0);
 const relaxation=wave.elasticRelaxation(c.freq),slow=Math.min(...layers.map(l=>l[2]||l[1])),p=wave.wavePlan({width:2*half,depth,dx:20,vmin:slow/scale,vmax:Math.max(...layers.map(l=>l[1]*Math.sqrt((1+2*Math.max(0,l[4],l[5]))*relaxation.factor(l[7])[0]))),freq:c.freq,record:c.record,sample:4,free:true,elastic:true,tilt:layers.some(l=>l[6]),lossy:layers.some(l=>l[7]),seabed:layers[0][2]?0:layers[0][0]});
 const rows=layers.map(([,vp,vs,rho,eps,delta,dip=0,qp=0,qs=0])=>wave.elasticMaterial(vp,vs,rho,{eps,delta,dip:dip*Math.PI/180,qp,qs,relaxation})),cuts=Array.from({length:p.nx},(_,i)=>layers.slice(0,-1).map((_,k)=>cut(k,source.x-half+i*p.h)));
 const model=wave.elasticModel(p,(i,z)=>{let l=0;while(l<cuts[i].length&&z>=cuts[i][l])l++;return rows[l];},8);
 const node=x=>Math.round(x/p.h),out={},started=performance.now();
 for(const r of c.receivers){
  // Receivers between nodes are interpolated from the nodes above and below.
  const at=r.z/p.hz,low=Math.floor(at+1e-6),w=Math.max(0,at-low),runs=[low,...(w>1e-3?[low+1]:[])].map(z=>wave.waveSolveElastic(p,model,{shot:{x:node(half),z:Math.round(source.z/p.hz),type:source.type},receiverZ:z}).traces);
  for(const f of r.fields)out[r.name+' '+f]=offset=>{const i=node(half+offset)+['p','vz','vx'].indexOf(f)*p.nx,t=runs.map(a=>a.subarray(i*p.ns,(i+1)*p.ns));return t[1]?t[0].map((v,j)=>v*(1-w)+t[1][j]*w):t[0];};
 }
 return {plan:p,out,seconds:(performance.now()-started)/1000/c.receivers.length};
}
export function compareElastic(name,options){
 const reference=JSON.parse(read('reference/'+name+'.json')),{plan,out,seconds}=elasticCase(name,options);
 return {plan,seconds,code:reference.code,rows:Object.entries(reference.traces).map(([key,traces])=>({key,values:traces.map((t,i)=>({offset:reference.offsets[i],...misfit(out[key](reference.offsets[i]),t)}))}))};
}
// Marmousi2 window, built the way the app builds an imported grid. A scale above 1 refines the grid.
export function marmousi2(kind,scale=1){
 const c=JSON.parse(read('marmousi2.json')),run=c[kind],elastic=kind==='elastic',NX=1701,NZ=351;
 const unpack=t=>{const b=gunzipSync(Buffer.from(t.replace(/\s/g,''),'base64')),v=new Float32Array(NX*NZ);for(let i=0;i<v.length;i++)v[i]=((i<NZ?0:v[i-NZ])+b.readUInt16LE(2*i))&65535;return v;};
 const text=read('../src/data/marmousi2-elastic.js'),vp=unpack(read('../src/data/marmousi2-vp.js').match(/`([^`]+)`/)[1]),[vs,rho]=['vs','rho'].map(k=>unpack(text.match(new RegExp('\\b'+k+': "([^"]+)"'))[1]));
 let slow=Infinity,fast=0;for(let k=c.x0/10*NZ;k<=(c.x0+c.width)/10*NZ+NZ-1;k++){slow=Math.min(slow,elastic&&vs[k]||vp[k]);fast=Math.max(fast,vp[k]);}
 const p=wave.wavePlan({width:c.width,depth:c.depth,dx:10,vmin:slow*.98/scale,vmax:fast*1.05,freq:run.freq,record:c.record,sample:c.sample*1000,side:800,free:true,elastic,seabed:elastic?c.seabed:0});
 const cell=(i,z)=>Math.round((i-p.pad)*p.h/10+c.x0/10+1e-9)*NZ+Math.min(NZ-1,Math.floor(z/10+1e-9)),o={shot:{x:p.pad+Math.round(c.shot/p.h),z:Math.round(run.sourceDepth/p.hz)}};
 let solve,started;
 if(elastic){
  const m=wave.elasticModel(p,(i,z)=>{const k=cell(i,Math.min(z,c.depth));return [wave.elasticStiffness(vp[k],vs[k],rho[k]),rho[k]];});started=performance.now();solve=z=>wave.waveSolveElastic(p,m,{...o,receiverZ:z}).traces;
 }else{
  const V=new Float32Array(p.nx*p.nz),R=new Float32Array(V.length);
  for(let i=0;i<p.nx;i++)for(let j=0;j<p.nz;j++){let a=0,b=0;for(let q=0;q<4;q++){const k=cell(i,Math.max(0,Math.min(c.depth,(j+(q-1.5)/4)*p.h)));a+=1/(rho[k]*vp[k]**2);b+=rho[k];}R[i*p.nz+j]=b/4;V[i*p.nz+j]=Math.sqrt(16/(a*b));}
  started=performance.now();solve=z=>wave.waveSolve(p,V,R,{...o,receiverZ:z}).traces;
 }
 const t=solve(Math.round(run.receiverDepth/p.hz)),reference=JSON.parse(read('reference/marmousi2-'+kind+'.json'));
 const values=c.offsets.map((offset,i)=>{const k=p.pad+Math.round((c.shot+offset)/p.h),a=t.subarray(k*p.ns,(k+1)*p.ns);return {offset,...misfit(a,reference.traces['streamer p'][i])};});
 return {plan:p,code:reference.code,seconds:(performance.now()-started)/1000,rows:[{key:'streamer p',values}],traces:t,reference};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const show=(title,r,scale)=>{
  console.log(title+' / '+r.code+' / grid '+r.plan.h.toFixed(2)+' m / '+(r.plan.points*scale).toFixed(1)+' points per shortest wavelength / '+r.seconds.toFixed(1)+' s');
  for(const {key,values} of r.rows)console.log('  '+key.padEnd(22),values.map(v=>(100*v.rms).toFixed(1)+'%').join('  '),' lowest correlation',Math.min(...values.map(v=>v.correlation)).toFixed(4));
 };
 for(const name of process.argv.slice(2).length?process.argv.slice(2):[...Object.keys(cases),'marmousi2-acoustic','marmousi2-elastic']){
  if(name.startsWith('marmousi2-')){for(const scale of name.endsWith('elastic')?[.8,1]:[1,2])show(JSON.parse(read('marmousi2.json'))[name.slice(10)].title,marmousi2(name.slice(10),scale),scale);continue;}
  for(const scale of [1,1.5]){
   show(cases[name].title,compareElastic(name,{scale}),scale);
  }
 }
}

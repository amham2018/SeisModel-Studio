// Measured accuracy and cost of the forward engines on nine synthetic models.
// node validation/forward-benchmark.mjs            runs every case, two at a time, and writes forward-results.json
// node validation/forward-benchmark.mjs CASE       runs one case and prints JSON lines
import {execFile} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {cpus} from 'node:os';
import {fileURLToPath} from 'node:url';
import {f,config} from '../tests/forward-lib.mjs';
const layers=(z,t,v)=>{let i=0;while(i<t.length&&z>=t[i])i++;return v[i];},T=[400,700,1000,1300],V=[1800,2100,2400,2300,2800];
// Velocity (m/s) at x, z in metres. 2,000 m wide, 1,600 m deep.
export const models={
 layers:(x,z)=>layers(z,T,V),
 dipping:(x,z)=>layers(z-(x-1000)*Math.tan(20*Math.PI/180),[600,850,1100],V),
 fault:(x,z)=>layers(x>1000+(z-800)*.45?z-120:z,T,V),
 wedge:(x,z)=>z<800?2200:z<800+Math.max(0,(x-300)*.06)?2700:2200,
 diffractors:(x,z)=>[[500,500],[1000,800],[1500,1100]].some(([a,b])=>Math.abs(x-a)<11&&Math.abs(z-b)<10)?3000:2200,
 channel:(x,z)=>z>=700&&z<700+60*Math.max(0,1-((x-1000)/250)**2)?1900:layers(z,[700,1200],[2200,2500,2900]),
 lateral:(x,z)=>layers(z,[1000,1300],[1700+.6*x+.2*z,3300,3600]),
 salt:(x,z)=>Math.hypot((x-1000)/420,(z-850)/300)<1?4480:layers(z-60*Math.sin(x/320),T,V),
 complex:(x,z)=>{const d=x>900+z*.3?90:0,q=z-d-70*Math.sin(x/350);return 1700+.55*q+(Math.sin(q/37)+.6*Math.sin(q/61+1))*140;}
};
const methods=[['1D convolution','conv'],['Adaptive PSF','psf'],['Exploding reflector + RTM','ermmig','erm','rtm'],['One-way + PSPI','ermmig','oneway','oneway'],['One-way + Kirchhoff','ermmig','oneway','kirchhoff'],['Acoustic exploding reflector','erm'],['One-way','oneway'],['Kirchhoff','kirchhoff']];
const convolution=c=>{const out=new Float32Array(c.nx*c.ns);for(let i=0;i<c.nx;i++){const {z,v,r}=f.engineColumn(c,i,0,true);z.forEach((d,k)=>{for(let j=0;j<c.ns;j++)out[i*c.ns+j]+=r[k]*f.waveValue(c,2*(j*c.dz-d)/v[k]);});}return out;};
async function one(name,index){
 const [label,modelMethod,engineBase,engineMigration]=methods[index],migrated=index<5,c=config({nx:101,freq:15,ns:501,depth:1600,modelMethod,engineBase,engineMigration,domain:migrated?'Depth':'Time'},models[name]);
 const from=performance.now(),a=modelMethod==='conv'?convolution(c):(await f.engineCompute(c)).data;return {c,a,label,migrated,seconds:(performance.now()-from)/1000};
}
// Zero-lag misfit and correlation, best shift in samples, and amplitude ratio, away from the edges and the surface.
function compare(a,b,c){
 const at=(q,i,j)=>q[i*c.ns+j],sum=k=>{let ab=0,aa=0,bb=0,d=0;for(let i=15;i<c.nx-15;i++)for(let j=40;j<c.ns-10;j++){const x=at(a,i,j+k)||0,y=at(b,i,j);ab+=x*y;aa+=x*x;bb+=y*y;d+=(x-y)**2;}return {r:ab/Math.sqrt(aa*bb),misfit:Math.sqrt(d/bb),gain:Math.sqrt(aa/bb)};};
 let best=0,top=-1;for(let k=-8;k<=8;k++){const {r}=sum(k);if(r>top){top=r;best=k;}}const s=sum(0);return {misfit:+(100*s.misfit).toFixed(1),correlation:+s.r.toFixed(3),gain:+s.gain.toFixed(2),shift:best*(c.domain==='Depth'?c.dz:c.dt)};
}
const own=process.argv[1]===fileURLToPath(import.meta.url),[name,index]=process.argv.slice(2);
if(!own){}
else if(name&&index!==undefined){const before=process.memoryUsage().rss,r=await one(name,+index);console.log(JSON.stringify({seconds:+r.seconds.toFixed(2),mib:Math.round((process.resourceUsage().maxRSS*1024-before)/1048576)}));}
else if(name){
 const all=[];for(let i=0;i<methods.length;i++)all.push(await one(name,i));
 for(const r of all){const ref=r.migrated?all[2]:all[5];console.log(JSON.stringify({model:name,method:r.label,section:r.migrated?'migrated':'unmigrated',seconds:+r.seconds.toFixed(2),...(r===ref?{reference:true}:compare(r.a,ref.a,r.c))}));}
}else{
 const self=fileURLToPath(import.meta.url),run=(...a)=>new Promise((ok,no)=>execFile(process.execPath,[self,...a],{maxBuffer:1e7},(e,out,err)=>e?no(Error(err||e.message)):ok(out.trim().split('\n').map(l=>JSON.parse(l))))),jobs=Object.keys(models),rows=[];
 await Promise.all([0,1].map(async()=>{while(jobs.length)rows.push(...await run(jobs.shift()));}));
 // Time and memory again, alone on the machine and in a fresh process.
 const cost=[];for(let i=0;i<methods.length;i++)cost.push({method:methods[i][0],...(await run('complex',String(i)))[0]});
 const order=Object.keys(models);rows.sort((a,b)=>order.indexOf(a.model)-order.indexOf(b.model));
 writeFileSync(new URL('forward-results.json',import.meta.url),JSON.stringify({machine:cpus()[0].model+', one thread, Node '+process.version,setup:'101 bins of 20 m, 1600 m deep, 15 Hz Ricker, Balanced accuracy, constant density',rows,cost},null,1)+'\n');
 console.table(rows);console.table(cost);
}

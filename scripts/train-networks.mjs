// Train the networks that come with the program: node scripts/train-networks.mjs clean 3000 [continue]
import {Worker,isMainThread,parentPort} from 'node:worker_threads';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {availableParallelism} from 'node:os';
const require=createRequire(import.meta.url),src=new URL('../src/',import.meta.url),E=require('../src/earth-models.js');
const load=f=>{const m={exports:{}};new Function('module',readFileSync(new URL(f,src),'utf8'))(m);return m.exports},code=readFileSync(new URL('net-kernel.js',src),'utf8').match(/'(.+)'/)[1],N=load('net.js')({code}),X=load('net-examples.js')(E,N);
if(!isMainThread){const t=X.trainer((d,l)=>parentPort.postMessage(d,l));parentPort.on('message',d=>{try{t(d)}catch(e){parentPort.postMessage({error:e.stack})}})}
else{
 const [task,steps='3000',mode]=process.argv.slice(2),file=new URL('net-weights.js',src),g=N.shape(),had=existsSync(file)?JSON.parse(readFileSync(file,'utf8').match(/=(\{.*\});/s)[1]):{};
 if(!X.tasks[task])throw Error('Tasks: '+Object.keys(X.tasks));const t0=Date.now();
 const r=await X.train({task,steps:+steps,rate:mode==='continue'?.0012:.0025,weights:mode==='continue'&&had[task]?N.unpack(g,had[task].w):null,team:Math.min(8,availableParallelism()),seed:mode==='continue'?Date.now()%99991:7,every:250,open:on=>{const w=new Worker(new URL(import.meta.url));w.on('message',on);return {post:d=>w.postMessage(d),close:()=>w.terminate()}},tell:s=>{if(s.score!==undefined)console.log(task,s.step,'score',s.score.toFixed(3),'before',s.before.toFixed(3),((Date.now()-t0)/1000|0)+' s');else if(s.step%250===5)console.log('  loss',s.loss.toFixed(4))}});
 const now=existsSync(file)?JSON.parse(readFileSync(file,'utf8').match(/=(\{.*\});/s)[1]):{};now[task]={score:+r.score.toFixed(3),steps:(mode==='continue'?had[task].steps:0)+ +steps,...(task==='salt'?{coarse:true}:{}),w:N.pack(g,r.weights)};writeFileSync(file,'// Weights of the networks in src/net.js, from scripts/train-networks.mjs.\nconst netWeights='+JSON.stringify(now)+';\n');console.log('kept',r.score);process.exit();
}

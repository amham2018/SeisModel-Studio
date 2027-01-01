// Which noise hurts most: random noise falls by the square root of the fold, hum falls by the filter and not by more folds of it.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../src/'+f,import.meta.url),'utf8'),grab=(f,name)=>{const s=read(f),i=s.indexOf('function '+name+'(');let d=0,k=s.indexOf('{',s.indexOf(')',i));for(;;k++){if(s[k]==='{')d++;if(s[k]==='}'&&!--d)break}return s.slice(i,k+1)};
const help='function rng(a){return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}function normal(r){return Math.sqrt(-2*Math.log(r()||1e-12))*Math.cos(2*Math.PI*r())}';
const [N,K]=new Function(help+grab('noise.js','noiseBand')+grab('wavelets.js','qFFT')+read('shot-noise.js')+read('noise-rank.js')+';return [shotNoise,noiseRank]')();
const beds=[.4,.7,1,1.3,1.6].map((t,i)=>({t,R:i===3?.08:.1,v:2200})),o={beds,t0:1.3,v:2200,f:25,near:50,far:2400,dx:25,ds:50,dt:.004},end=it=>{let r;do r=it.next();while(!r.done);return r.value},T=Date.now();
const r=end(K.run(o,[N.fresh('background',{level:0,join:0,seed:3}),N.fresh('power',{level:10,share:100,seed:4}),N.fresh('roll',{level:20,seed:5})],N)),by=Object.fromEntries(r.list.map(q=>[q.type||'all',q]));console.log(Date.now()-T+' ms, fold '+r.fold);for(const q of r.list)console.log(q.name.padEnd(26),q.trace.toFixed(1),q.filtered.toFixed(1),q.stack.toFixed(1),'gain',q.gain.toFixed(1),'folds',Math.round(K.folds(q,r.fold,20)));
assert(r.fold>=18&&r.fold<=26);const b=by.background,want=10*Math.log10(r.fold);assert(Math.abs(b.stack-b.filtered-want)<2,'Random noise gains '+(b.stack-b.filtered)+', wanted '+want);
// With noise twice as strong the ratio is 6 dB lower.
const loud=end(K.run(o,[N.fresh('background',{level:6.02,join:0,seed:3})],N)).list[0];assert(Math.abs(loud.trace-b.trace+6.02)<.05&&Math.abs(loud.stack-b.stack+6.02)<.05);
// All together is never better than the worst of them alone, and the filter never hurts the random noise.
assert(by.all.stack<Math.min(...r.list.slice(0,3).map(q=>q.stack))+1.5);assert(b.filtered>b.trace);
console.log('Noise rank passed');

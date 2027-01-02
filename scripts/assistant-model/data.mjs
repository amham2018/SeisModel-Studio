// node data.mjs NAME COUNT SEED → word numbers, targets and the table of word parts
import {one,names,reseed} from './sentences.mjs';import {createRequire} from 'node:module';import {writeFileSync,copyFileSync} from 'node:fs';
const [,,name,count,sd]=process.argv;copyFileSync(new URL('../../src/assistant-own.js',import.meta.url),new URL('own.cjs',import.meta.url));const O=createRequire(import.meta.url)('./own.cjs');reseed(+sd);
const V=O.words(names.earths,names.windows),id=new Map(V.map((w,i)=>[w,i])),table=new Map(),rows=[],X=new Uint32Array(count*48),Y=new Uint16Array(count*32).fill(65535);
const unit=w=>/^(km|k|kilom|kilóm)/.test(w||'')?'km':/^(m|met|mèt|mét)/.test(w||'')?'m':/^(hz|hert|herc)/.test(w||'')?'Hz':/^(%|per|pour|por|proz)/.test(w||'')?'%':'';
export function target(tokens,steps){const nums=tokens.filter(t=>t.v!==undefined),used=new Set(),N=(v,u)=>{let best=-1,s=0;nums.forEach((t,i)=>{if(used.has(i)||Math.abs(t.v-v)>1e-6&&Math.abs(t.v*1000-v)>1e-6)return;const q=unit(tokens[tokens.indexOf(t)+1]?.w),k=Math.abs(t.v-v)>1e-6&&q!=='km'?0:q===u||u==='m'&&q==='km'?3:!q?2:0;if(k>s){s=k;best=i}});if(best<0||best>=O.COUNT)throw 0;used.add(best);return '#'+best},out=[];
 for(const s of steps){const [k,a,b,c,d,e,f]=s;const o=(w,v,u)=>{if(v!==null&&v!==undefined)out.push(w,N(v,u))};
  if(k==='model')out.push('earth '+a);else if(k==='set')out.push('set '+a,N(b,{water:'m',frequency:'Hz',noise:'%',length:'km'}[a]));else if(k==='change'){out.push(b+' '+a);if(c!==null)out.push(N(c,{water:'m',frequency:'Hz',noise:'%',length:'km'}[a]))}
  else if(k==='add'){out.push('add','rock '+a);o('thick',b,'m');o('depth',c,'m');o('at',d,'km')}else if(k==='replace')out.push('replace','rock '+a,'rock '+b);
  else if(k==='shoot'){out.push('shoot');if(a)out.push(a);o('shots',b,'');o('every',c,'m');o('at',d,'km');o('Hz',e,'Hz');if(f)out.push('over','rock '+f)}else if(k==='compare'){out.push('compare');o('Hz',a,'Hz');o('shots',b,'')}
  else if(k==='invert'){out.push('invert');if(a!==null){o('from',a,'');o('to',b,'Hz')}o('shots',c,'')}else if(k==='export')out.push('export '+a);else if(k==='open')out.push('open '+a);else out.push(k)}
 out.push('end');return out}
let n=0,bad=0;while(n<count){const o=one(),t=O.read(o.text.replace(/«[^»]*»/g,''));if(t.length>48||!t.length)continue;let y;try{y=target(t,o.steps)}catch(e){if(e!==0)throw e;bad++;continue}if(y.length>31)continue;
 t.forEach((k,i)=>{const key=k.v!==undefined?'#'+O.parts(k).join():k.w;let j=table.get(key);if(j===undefined){table.set(key,j=table.size+1);rows.push(O.parts(k))}X[n*48+i]=j});y.forEach((w,i)=>{if(!id.has(w))throw Error(w);Y[n*32+i]=id.get(w)});n++}
const P=new Uint16Array((rows.length+1)*16).fill(65535);rows.forEach((r,i)=>P.set(r.slice(0,16),(i+1)*16));writeFileSync(name+'.x',X);writeFileSync(name+'.y',Y);writeFileSync(name+'.p',P);writeFileSync('vocab.json',JSON.stringify(V));console.log(name,'words',rows.length,'left out',bad,'vocab',V.length);

/* The assistant with a language model: the way to the model, the tools it may use, and the rounds of a task.
   The page calls the model itself in a browser. In the Windows program the program does, because the page has no way out there. */
const assistantAgent=(()=>{
'use strict';
const rest=ms=>new Promise(r=>setTimeout(r,ms)),base=a=>String(a||'').trim().replace(/\/+$/,''),root=a=>base(a).replace(/\/v1$/,'');
const near=a=>{try{return /^(localhost|127\.[\d.]+|\[::1\])$/.test(new URL(a).hostname)}catch{return false}};
const fault=(status,text)=>{let why='';try{const d=JSON.parse(text);why=String(d.error?.message||d.error||d.message||'')}catch{}const e=Error('The language model answered with error '+status+'.'+(why?' '+why.slice(0,300):''));e.status=status;e.why=why;return e};
const gone=signal=>{if(signal?.aborted)throw new DOMException('Stopped','AbortError')};

/* One request, as pieces of text */
async function* pieces({address,key},path,body,signal){
 if(!window.studioHost?.here){
  const r=await fetch((path.startsWith('/api/')?root(address):base(address))+path,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json'}:{}),...(key?{Authorization:'Bearer '+key}:{})},...(body?{body:JSON.stringify(body)}:{}),signal,redirect:'error'});
  if(!r.ok)throw fault(r.status,await r.text().catch(()=>''));const read=r.body.getReader(),dec=new TextDecoder();
  for(;;){const {done,value}=await read.read();if(done)break;yield dec.decode(value,{stream:true})}
  return;
 }
 const call=async(way,body)=>{const r=await fetch('/host/model/'+way,body===undefined?{}:{method:'POST',body}),t=await r.text();if(!r.ok)throw Error(t||'The program gave no answer.');return t};
 const id=await call('start',JSON.stringify({address:base(address),path,key:key||'',body:body||null}));let open=true,bad='';
 try{
  for(let n=0;;n++){gone(signal);const d=JSON.parse(await call('more/'+id));if(d.done)open=false;if(d.status&&(d.status<200||d.status>299))bad+=d.text;else if(d.text){n=0;yield d.text}
   if(d.error){const e=Error(d.error);e.silent=!d.status;throw e}if(d.done){if(d.status<200||d.status>299)throw fault(d.status,bad);return}await rest(n<20?40:150)}
 }finally{if(open)call('stop/'+id,'').catch(()=>{})}
}
async function* lines(to,path,body,signal){let left='';for await(const t of pieces(to,path,body,signal)){const l=(left+t).split('\n');left=l.pop();yield* l}if(left)yield left}
async function json(to,path,ms=8000,signal){const own=new AbortController(),end=()=>own.abort(),timer=setTimeout(end,ms);signal?.addEventListener('abort',end,{once:true});try{let t='';for await(const p of pieces(to,path,null,own.signal))t+=p;return JSON.parse(t)}finally{clearTimeout(timer)}}

// Ollama has its own way to talk, in which the length of the conversation can be set. Without that it forgets the beginning.
const kinds=new Map();
async function own(to){const k=root(to.address);if(!kinds.has(k))kinds.set(k,!!(await json(to,'/api/version',2500).catch(()=>null))?.version);return kinds.get(k)}
const names=async to=>((await json(to,'/models')).data||[]).map(m=>String(m.id)).filter(n=>!/embed/i.test(n));
// Programs for language models that run on this computer
async function find(){const all=await Promise.all(['http://localhost:11434/v1','http://localhost:1234/v1'].map(async address=>{try{return {address,names:await names({address}),ollama:/11434/.test(address)}}catch{return null}}));return all.filter(Boolean)}
async function pull(to,model,tell,signal){for await(const l of lines(to,'/api/pull',{model,stream:true},signal)){if(!l.trim())continue;const d=JSON.parse(l);if(d.error)throw Error(d.error);tell(d.total?Math.floor(100*(d.completed||0)/d.total)+' % of '+(d.total/1e9).toFixed(1)+' GB':String(d.status||''))}}

/* One answer: text as it comes, and the tools it asks for */
const ROOM=16384;
async function talk(to,model,messages,tools,heard,signal){
 let text='';const calls=[],add=t=>{if(t){text+=t;heard(text)}},args=a=>{if(a&&typeof a==='object')return a;try{return JSON.parse(a||'{}')}catch{return null}};
 if(await own(to)){
  const list=messages.map(m=>({role:m.role,content:m.content||'',...(m.images?{images:m.images}:{}),...(m.calls?{tool_calls:m.calls.map(c=>({function:{name:c.name,arguments:c.args||{}}}))}:{}),...(m.role==='tool'?{tool_name:m.name}:{})}));
  for await(const l of lines(to,'/api/chat',{model,stream:true,options:{num_ctx:ROOM,temperature:.2},messages:list,...(tools?{tools}:{})},signal)){if(!l.trim())continue;const d=JSON.parse(l);if(d.error)throw Error('The language model stopped: '+d.error);add(d.message?.content);for(const c of d.message?.tool_calls||[])calls.push({id:'call_'+calls.length,name:String(c.function?.name||''),args:args(c.function?.arguments)})}
 }else{
  const list=messages.map(m=>m.role==='tool'?{role:'tool',tool_call_id:m.id,content:m.content}:m.calls?{role:'assistant',content:m.content||'',tool_calls:m.calls.map(c=>({id:c.id,type:'function',function:{name:c.name,arguments:JSON.stringify(c.args||{})}}))}:m.images?{role:m.role,content:[{type:'text',text:m.content},...m.images.map(i=>({type:'image_url',image_url:{url:'data:image/jpeg;base64,'+i}}))]}:{role:m.role,content:m.content}),parts=[];
  for await(const l of lines(to,'/chat/completions',{model,stream:true,temperature:.2,messages:list,...(tools?{tools}:{})},signal)){
   if(!l.startsWith('data:')||/^data: *\[DONE\]/.test(l))continue;let d;try{d=JSON.parse(l.slice(5))}catch{continue}if(d.error)throw Error('The language model stopped: '+(d.error.message||d.error));const q=d.choices?.[0]?.delta||{};add(q.content);
   for(const c of q.tool_calls||[]){const p=parts[c.index??0]||(parts[c.index??0]={id:'',name:'',args:''});if(c.id)p.id=c.id;p.name+=c.function?.name||'';const a=c.function?.arguments;p.args+=typeof a==='object'&&a?JSON.stringify(a):a||''}}
  parts.filter(Boolean).forEach((p,i)=>calls.push({id:p.id||'call_'+i,name:p.name,args:args(p.args)}));
 }
 return {text:text.replace(/<think>[\s\S]*?(<\/think>|$)/g,'').trim(),calls};
}

/* A calculator: numbers, + − × ÷ ^, brackets and the usual functions. Nothing is run as code. */
function calculate(text){
 const f={sqrt:Math.sqrt,sin:Math.sin,cos:Math.cos,tan:Math.tan,asin:Math.asin,acos:Math.acos,atan:Math.atan,exp:Math.exp,ln:Math.log,log:Math.log,log10:Math.log10,abs:Math.abs,round:Math.round,min:Math.min,max:Math.max,rad:v=>v*Math.PI/180,deg:v=>v*180/Math.PI},s=String(text).replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-').replace(/\*\*/g,'^').match(/\d+\.?\d*(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?|[a-z]\w*|[-+*/^(),]|\S/gi)||[];let i=0;
 const want=c=>{if(s[i++]!==c)throw Error('I expected “'+c+'”.')},part=()=>{const t=s[i++];if(t==='-')return -power();if(t==='+')return power();if(t==='('){const v=sum();want(')');return v}if(/^[\d.]/.test(t||''))return Number(t);const n=String(t).toLowerCase();if(n==='pi')return Math.PI;if(Object.hasOwn(f,n)){want('(');const a=[sum()];while(s[i]===','){i++;a.push(sum())}want(')');return f[n](...a)}throw Error(t?'I do not know “'+t+'”.':'Something is missing at the end.')},power=()=>{const a=part();if(s[i]==='^'){i++;return a**power()}return a},times=()=>{let a=power();while(s[i]==='*'||s[i]==='/')a=s[i++]==='*'?a*power():a/power();return a},sum=()=>{let a=times();while(s[i]==='+'||s[i]==='-')a=s[i++]==='+'?a+times():a-times();return a};
 const v=sum();if(i<s.length)throw Error('I do not know “'+s[i]+'”.');if(!Number.isFinite(v))throw Error('This has no finite result.');return v;
}

/* The rounds of a task. tools: {name:{text, needs, say(args), run(args, signal)}}; run gives text, or {text, images}. */
const MOST=14,LONG=4000;
async function work({to,model,messages,tools,pictures,heard,step,signal}){
 const kit=Object.entries(tools).map(([name,t])=>({type:'function',function:{name,description:t.text,parameters:{type:'object',properties:t.needs||{},required:t.must||Object.keys(t.needs||{})}}})),did=[];let seen='',same=0;
 for(let round=0;;round++){
  gone(signal);
  // Old results are cut when the conversation gets long.
  let size=messages.reduce((a,m)=>a+(m.content||'').length,0);for(const m of messages){if(size<34000)break;if(m.role==='tool'&&m.content.length>400&&m!==messages.at(-1)){size-=m.content.length-320;m.content=m.content.slice(0,300)+'… (shortened)'}}
  const last=round>=MOST||same>2;let r;
  try{r=await talk(to,model,messages,last?null:kit,t=>heard(t,round),signal)}catch(e){const q=messages.at(-1);if(e.status&&q?.images){delete q.images;q.content='This language model cannot see pictures. Go on with the other tools.';continue}if(round===0&&e.status)e.tools=true;throw e}
  if(!r.calls.length||last)return {text:r.text,did};
  messages.push({role:'assistant',content:r.text,calls:r.calls});const key=JSON.stringify(r.calls.map(c=>[c.name,c.args]));same=key===seen?same+1:0;seen=key;const shown=[];
  for(const c of r.calls){
   gone(signal);const t=Object.hasOwn(tools,c.name)?tools[c.name]:null;let out;
   if(!t)out='There is no tool with this name. The tools are: '+Object.keys(tools).join(', ')+'.';else if(!c.args)out='The arguments were not valid JSON. Call the tool again.';
   else{const missing=(t.must||Object.keys(t.needs||{})).filter(k=>c.args[k]===undefined);if(missing.length)out='Missing: '+missing.join(', ')+'.';else{const end=step(t.say(c.args));try{out=await t.run(c.args,signal);did.push(c.name);end?.(true)}catch(e){if(signal.aborted)throw e;end?.(false);out='This did not work: '+(e?.message||'it was stopped')+''}}}
   if(out?.images){if(pictures)shown.push(out);out=out.text}
   out=String(out??'Done.');messages.push({role:'tool',id:c.id,name:c.name,content:out.length>LONG?out.slice(0,LONG)+'… (cut)':out});
  }
  for(const s of shown)messages.push({role:'user',content:'The picture you asked for: '+s.text,images:s.images});
 }
}
return {find,names,pull,talk,work,calculate,near,json};
})();
if(typeof module!=='undefined')module.exports=assistantAgent;

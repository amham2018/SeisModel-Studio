/* The built-in language model: Qwen3 1.7B, which runs inside this page on the graphics card or the processor. Nothing leaves the computer.
   It does two things. It turns free words into steps that the program knows, in a form it cannot leave, and it answers questions from the manual.
   A number that the user did not say never gets into a step. */
const assistantLocal=(()=>{
'use strict';
const FILE='Qwen3-1.7B-Q4_K_M.gguf',SIZE=1107409472,PAGE='https://github.com/amham2018/SeisModel-Studio/releases/download/assistant-model/'+FILE,PIECE=16<<20;
/* The steps */
const ROCKS=['gas sand','oil sand','brine sand','sand','shale','limestone','chalk','dolomite','salt','anhydrite','coal','basalt','basement','reef'],number={type:'number'},any=(...v)=>({enum:v}),rock=any(...ROCKS),given=v=>v!==undefined&&v!==null;
const form=(name,fields={},must=[])=>({type:'object',properties:{do:{const:name},...fields},required:['do',...must],additionalProperties:false});
const schema=(earths,windows)=>({type:'object',properties:{kind:any('work','question'),steps:{type:'array',maxItems:6,items:{anyOf:[
 form('model',{earth:any(...earths)},['earth']),
 form('set',{what:any('water depth m','frequency Hz','noise %','length km'),value:number},['what','value']),
 form('change',{what:any('water','frequency','noise','length'),way:any('more','less'),by:number},['what','way']),
 form('add',{rock,thick_m:number,depth_m:number,at_km:number},['rock']),form('replace',{rock,with:rock},['rock','with']),
 form('shoot',{physics:any('acoustic','elastic'),shots:number,every_m:number,at_km:number,Hz:number,over:rock}),form('compare',{Hz:number,shots:number}),form('invert',{from_Hz:number,to_Hz:number,shots:number}),
 form('export',{what:any('seismic SEG-Y','velocity SEG-Y','picture')},['what']),form('open',{window:any(...windows)},['window']),form('undo'),form('save')]}}},required:['kind','steps'],additionalProperties:false});
const shown=(said,...steps)=>'User: '+said+'\n'+JSON.stringify({kind:steps.length?'work':'question',steps})+'\n';
// The names of the windows stand in the form that the answer must have, not here: that keeps the first reading short.
const instruction=earths=>'You turn what a geophysicist says to a seismic modelling program into JSON steps, in the order they are wanted. Use only what the user said: never add a step or a number. Other languages mean the same as English.\nFirst decide the kind. "work": the user wants something built, changed, opened, shot, saved or exported, also when it is only hinted at. "question": the user asks something, asks what would happen, thanks or talks; then the steps are empty.\n"set" gives a new value, "change" makes something more or less. Depths and thicknesses are metres, places along the line are km.\n"model" builds one of these earths: '+earths.join(', ')+'.\n"open" shows a window of the program.\n\n'
 +shown('could you set me up something with salt domes in about 200 metres of water, pretty noisy, like 15 percent',{do:'model',earth:earths.find(e=>/salt wall/i.test(e))||earths[0]},{do:'set',what:'water depth m',value:200},{do:'set',what:'noise %',value:15})
 +shown("I'd love to see what elastic shots look like in the middle, say at 6 km, 8 hertz",{do:'shoot',physics:'elastic',at_km:6,Hz:8})
 +shown('why are my deep reflections so weak?')
 +shown('je voudrais tester un sable à gaz de 30 m vers 2 km de profondeur au kilomètre 5',{do:'add',rock:'gas sand',thick_m:30,depth_m:2000,at_km:5})
 +shown('this is too quiet, more noise please',{do:'change',what:'noise',way:'more'})
 +shown('get rid of that last thing',{do:'undo'})
 +shown('use a 35 Hz pulse and shrink the line to 8 km',{do:'set',what:'frequency Hz',value:35},{do:'set',what:'length km',value:8})
 +shown('can I see a thin coal at 2 km?')
 +shown('where do I plan a borehole?',{do:'open',window:'Plan a well'})
 +shown('a dozen shots, every 50 m, and then invert them between 3 and 9 Hz',{do:'shoot',shots:12,every_m:50},{do:'invert',from_Hz:3,to_Hz:9})
 +shown('does elastic matter here? check at 7 Hz with 2 shots',{do:'compare',Hz:7,shots:2})
 +shown('exchange the coal for chalk',{do:'replace',rock:'coal',with:'chalk'})
 +shown('hello, nice program')
 +shown('what would happen with brine instead of oil?')
 +shown('I want to see the gravity of this',{do:'open',window:'Gravity and magnetics'})
 +shown('15 m of coal at kilometre 3, 1.4 km down, and fire there at 12 Hz',{do:'add',rock:'coal',thick_m:15,depth_m:1400,at_km:3},{do:'shoot',at_km:3,Hz:12})
 +shown('a screenshot of this please',{do:'export',what:'picture'})
 +shown('a little lower, 5 Hz less',{do:'change',what:'frequency',way:'less',by:5})
 +shown('I need the velocities in my other software',{do:'export',what:'velocity SEG-Y'})
 +shown('turn the oil into brine and show me the spectrum',{do:'replace',rock:'oil sand',with:'brine sand'},{do:'open',window:'Spectrum'});

/* Numbers that stand in the words of the user, in figures or in words */
const WORDS={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,dozen:12,fifteen:15,twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90,hundred:100,thousand:1000,half:.5,un:1,une:1,deux:2,trois:3,quatre:4,cinq:5,dix:10,vingt:20,cent:100,mille:1000,dos:2,tres:3,cuatro:4,cinco:5,diez:10,veinte:20,cien:100,mil:1000,zwei:2,drei:3,vier:4,fünf:5,zehn:10,zwanzig:20,hundert:100,tausend:1000};
const unitOf=t=>{const m=t.match(/^\s*-?\s*(km|kilom\w*|hz|hertz|%|percent|per cent|prozent|por ciento|pour ?cent|m|met\w+|mètres?|(?:(?!and|with|at|for|km|m|hz)[a-z]{3,} )?shots?|records?|tirs?)(?![a-zà-ÿ])/i);if(!m)return '';const u=m[1].toLowerCase();return /^k/.test(u)?'km':/^h/.test(u)?'Hz':/^(%|p)/.test(u)?'%':/^m/.test(u)?'m':'shots'};
function counted(text){
 const t=text.replace(/(\d)[ ,](?=\d{3}\b)/g,'$1'),out=[...t.matchAll(/\d+(?:[.,]\d+)?/g)].map(m=>({v:Number(m[0].replace(',','.')),unit:unitOf(t.slice(m.index+m[0].length))}));let sum=0,big=0,open=false,at=0;const end=()=>{if(open)out.push({v:big+sum,unit:unitOf(t.slice(at))});sum=big=0;open=false};
 for(const m of t.toLowerCase().matchAll(/[a-zà-ÿ]+|[^a-zà-ÿ\s-]/g)){const w=m[0];if(!Object.hasOwn(WORDS,w)){if(w!=='and'||!open)end();continue}const v=WORDS[w];if(v===1000){big+=(sum||1)*v;sum=0}else if(v===100)sum=(sum||1)*v;else if(open&&sum%100>=20&&v<10)sum+=v;else if(open&&sum%100===0&&(sum||big))sum+=v;else{end();sum=v}open=true;at=m.index+w.length}end();
 // "3 to 6 Hz": both have the unit of the last one.
 return out.map((o,i)=>!o.unit&&out[i+1]?.unit==='Hz'&&new RegExp('\\b'+o.v+'\\s*(?:to|and|-|–|bis|à|a|y|et|und)\\s*'+out[i+1].v).test(t)?{...o,unit:'Hz'}:o);
}
const numbers=text=>counted(text).map(o=>o.v);
const same=(a,b)=>Math.abs(a-b)<=1e-6*Math.max(1,Math.abs(a)),MORE=/\b(more|higher|deeper|longer|increase|raise|up|louder|noisier|messier|bigger|plus|tiefer|höher|mehr|länger|más|profunda?|plus|hausse)\b/i,LESS=/\b(less|lower|shallower|shorter|decrease|reduce|drop|down|quieter|cleaner|smaller|weniger|flacher|niedriger|kürzer|menos|moins|baisse)\b/i;
/* Steps of the model against the words of the user. What the user did not say is taken out. */
// A window whose name stands in the words of the user
const SMALL=/^(a|an|the|in|for|or|of|and|to|with|my|your|at|is|it|be|from|by)$/,roots=t=>t.toLowerCase().replace(/[^a-z0-9à-ÿ₂]+/g,' ').trim().split(' ').filter(w=>w&&!SMALL.test(w)).map(w=>w.length>3?w.replace(/s$/,''):w);
const COMMON=/^(open|tool|window|show|all|see|model|new|save|settings|all command)$/i;
function windowIn(text,windows){const have=new Set(roots(text));windows=windows.filter(w=>!COMMON.test(w));let best='',most=0;for(const w of windows){const r=roots(w);if(r.length>most&&r.every(k=>have.has(k))){best=w;most=r.length}}return best}
// The choice of the model stays when it has a word of the user. Otherwise a window that has one takes its place.
function closest(text,chosen,windows){const have=new Set(roots(text)),share=w=>{const r=roots(w),n=r.filter(k=>have.has(k)&&!COMMON.test(k)).length;return n?n+n/r.length:0};if(share(chosen))return chosen;let best=chosen,most=0;for(const w of windows){const n=share(w);if(n>most){best=w;most=n}}return best}
function tidy(text,said,windows=[]){
 const all=counted(text),have=all.map(o=>o.v),fits=(v,i)=>same(have[i],v)||same(have[i]*1000,v)||same(have[i]/1000,v),from=v=>have.findIndex((_,i)=>fits(v,i));
 // A number with a unit serves only what is measured in it.
 const UNITS={thick_m:['m','km'],depth_m:['m','km'],every_m:['m','km'],at_km:['km','m'],Hz:['Hz'],from_Hz:['Hz'],to_Hz:['Hz'],shots:['shots'],water:['m','km'],frequency:['Hz'],noise:['%'],length:['km','m']},known=(v,k)=>given(v)&&Number.isFinite(v)&&all.some((o,i)=>fits(v,i)&&(!o.unit||UNITS[k].includes(o.unit)));
 const steps=[],size={depth:0};
 for(const q of Array.isArray(said?.steps)?said.steps:[]){
  const s={...q};if(!s||typeof s.do!=='string')continue;
  // "Up to 30 %" is a value, also when the model makes a change of it.
  if(s.do==='change'){const unit={water:['m','km'],frequency:['Hz'],noise:['%'],length:['km','m']}[s.what],o=all.find(o=>unit.includes(o.unit));if(o&&(new RegExp('\\b(?:to|auf|à|a)\\s+'+o.v+'(?![\\d.])','i').test(text)||!/\b(by|um|de|another|extra)\b/i.test(text)&&!MORE.test(text)&&!LESS.test(text))){steps.push({do:'set',what:{water:'water depth m',frequency:'frequency Hz',noise:'noise %',length:'length km'}[s.what],value:s.what==='water'&&o.unit==='km'?o.v*1000:s.what==='length'&&o.unit==='m'?o.v/1000:o.v});continue}}
  for(const k of ['by','thick_m','depth_m','at_km','shots','every_m','Hz','from_Hz','to_Hz'])if(given(s[k])&&!known(s[k],k==='by'?s.what:k))delete s[k];
  if(s.do==='set'&&!known(s.value,s.what.split(' ')[0])){const what=s.what.split(' ')[0],way=MORE.test(text)?'more':LESS.test(text)?'less':'';if(way)steps.push({do:'change',what,way});continue}
  if(s.do==='set'&&s.what==='water depth m'&&s.value<12&&/km|kilom/i.test(text))s.value*=1000;
  if(s.do==='set'&&s.what==='frequency Hz'){const last=steps.at(-1);if(last&&['shoot','compare'].includes(last.do)&&!given(last.Hz)){last.Hz=s.value;continue}}
  if(s.do==='add'){
   if(given(s.depth_m)&&s.depth_m<20)s.depth_m*=1000;if(given(s.at_km)&&s.at_km>=200)s.at_km/=1000;
   // One number for two things: the other number of the sentence belongs to one of them.
   if(given(s.at_km)&&given(s.depth_m)&&from(s.at_km)===from(s.depth_m)){const used=[s.thick_m,s.depth_m].filter(given).map(from),free=have.filter((_,i)=>!used.includes(i));if(free.length===1&&free[0]<200)s.at_km=free[0];else if(have.filter(h=>same(h,s.at_km)).length<2)delete s.at_km}
  }
  if(s.do==='open')s.window=windowIn(text,windows)||closest(text,s.window,windows);
  if(s.do==='export'&&s.what==='picture'||s.do==='save'){const w=windowIn(text,windows);if(roots(w).length>1){steps.push({do:'open',window:w});continue}}
  if(s.do==='shoot'&&!given(s.shots)){const n=all.find(o=>o.unit==='shots');if(n)s.shots=n.v}
  if(s.do==='shoot'&&!s.physics&&/[eé]l[aá]sti/i.test(text))s.physics='elastic';
  if(s.do==='replace'&&s.rock===s.with)continue;if(steps.some(o=>JSON.stringify(o)===JSON.stringify(s)))continue;steps.push(s);
 }
 if(!steps.length&&/^\W*(please )?(forget|revert|cancel|take back|undo)\b.{0,20}\b(last|that|this|change|step)/i.test(text))steps.push({do:'undo'});
 if(!steps.length&&/^\W*(please )?(show|open|bring up|let me (see|look)|take me to|go to|where is|launch|start)\b/i.test(text)){const w=windowIn(text,windows);if(w)steps.push({do:'open',window:w})}
 // An inversion is named by few words, and the model takes its numbers for a shot.
 if(/\bfwi\b|\binver(t|si[oó]n|tier)/i.test(text)&&!steps.some(q=>q.do==='invert'||q.do==='open')){const hz=all.filter(o=>o.unit==='Hz').map(o=>o.v),shots=all.find(o=>o.unit==='shots')?.v,rest=steps.filter(q=>!['shoot','compare','change'].includes(q.do)&&!(q.do==='set'&&/^freq/.test(q.what)));return [...rest,{do:'invert',...(hz.length===2?{from_Hz:Math.min(...hz),to_Hz:Math.max(...hz)}:{}),...(shots?{shots}:{})}]}
 if(steps.at(-1)?.do==='open'){const used=new Set(roots(steps.at(-1).window)),left=roots(text).filter(k=>!used.has(k)).join(' '),more=windowIn(left,windows);if(more&&/\b(and|then|und|et|y)\b/i.test(text))steps.push({do:'open',window:more})}
 // Many changes without one number are a guess and not a wish.
 const loose=steps.filter(q=>q.do==='change'&&!given(q.by));return loose.length>2?steps.filter(q=>!loose.includes(q)):steps;
}
// The same for SeisModel's own model, which takes its numbers from the text: only the window is looked up again.
function fit(text,steps){const windows=[...new Set(Object.values(window.studioFunctions||{}).flat().map(m=>m[0]))];const inv=steps.find(s=>s.do==='invert'),hz=counted(text).filter(o=>o.unit==='Hz').map(o=>o.v);
 // "4 shots, 3 to 6 Hz": the band belongs to the inversion.
 if(inv&&!given(inv.from_Hz)&&hz.length===2){inv.from_Hz=Math.min(...hz);inv.to_Hz=Math.max(...hz);steps=steps.filter(s=>!(s.do==='set'&&/^freq/.test(s.what)))}
 return steps.map(s=>s.do==='open'?{...s,window:windowIn(text,windows)||s.window}:s).filter(s=>s.do!=='replace'||s.rock!==s.with)}
/* A step as a sentence that the program reads */
const AN=r=>(/^[aeiou]/.test(r)?'an ':'a ')+r,UNIT={water:' m',frequency:' Hz',noise:' %',length:' km'},NAME={water:'Water depth',frequency:'Peak frequency',noise:'Noise',length:'Length'};
function sentence(s){
 const if1=(v,a,b='')=>given(v)?a+v+b:'';
 switch(s.do){
  case 'model':return s.earth+' model';
  case 'set':{const w=s.what.split(' ')[0];return NAME[w]+' '+s.value+UNIT[w]}
  case 'change':return (s.way==='more'?'Increase':'Reduce')+' the '+s.what+if1(s.by,' by ',UNIT[s.what]);
  case 'add':return 'Add '+AN(s.rock)+if1(s.thick_m,' ',' m thick')+if1(s.at_km,' at ',' km')+if1(s.depth_m,given(s.at_km)?', ':' ',' m deep');
  case 'replace':return 'Replace the '+s.rock+' with '+s.with;
  case 'shoot':return 'Shoot'+if1(s.shots,' ',' shots')+if1(s.every_m,' every ',' m')+if1(s.at_km,' at ',' km')+if1(s.over,' over the ')+if1(s.physics,' with ',' waves')+if1(s.Hz,' at ',' Hz');
  case 'compare':return 'Compare acoustic with elastic'+if1(s.Hz,' at ',' Hz')+if1(s.shots,' with ',' shots');
  case 'invert':return 'Invert'+(given(s.from_Hz)&&given(s.to_Hz)?' from '+s.from_Hz+' to '+s.to_Hz+' Hz':'')+if1(s.shots,' with ',' shots');
  case 'export':return s.what==='picture'?'Export a picture':s.what[0]==='v'?'Export the velocity as SEG-Y':'Export the seismic as SEG-Y';
  case 'open':return 'Open '+s.window;case 'undo':return 'Undo';case 'save':return 'Save the project';default:return ''}
}
// One sentence that is plainly a question needs no steps.
const asks=t=>/^\s*(how|what|why|who|when|which|is|are|does|do i|did|should|comment|pourquoi|quel\w*|qué|cómo|por qué|was|wie|warum|welche\w*)\b[^.?!]*\?*\s*$/i.test(t);
/* The model in memory. The program keeps the file beside itself; a browser keeps its own copy. */
let held=null,state='none',words='',engine=null,coming=null,graphics=false,info=null,pace=0,turn=Promise.resolve();const ears=new Set(),tell=(s,t='')=>{state=s;words=t;for(const f of ears)f(s,t)};
const host=()=>!!window.studioHost?.here,root=()=>host()?location.origin+'/host/assistant/':new URL('assistant/',location.href).href,can=()=>host()||/^https?:$/.test(location.protocol);
const shelf=async()=>(await navigator.storage.getDirectory()).getDirectoryHandle('assistant',{create:true});
async function stored(){try{const f=await (await (await shelf()).getFileHandle(FILE)).getFile();return f.size===SIZE?f:null}catch{return null}}
async function beside(){if(!host())return 0;try{const r=await fetch(root()+'size');return r.ok&&+await r.text()===SIZE?SIZE:0}catch{return 0}}
const there=async()=>!!(held||await beside()||await stored());
// The file that the user chose is checked and copied, so that it is asked for only once.
async function take(file,heard){
 if(file.size!==SIZE||new TextDecoder().decode(await file.slice(0,4).arrayBuffer())!=='GGUF')throw Error('This is not the file '+FILE+', or it is not complete.');
 held=file;navigator.storage.persist?.().catch(()=>{});let out=null;
 try{out=await (await (await shelf()).getFileHandle(FILE,{create:true})).createWritable();for(let at=0;at<SIZE;at+=PIECE){await out.write(await file.slice(at,at+PIECE).arrayBuffer());heard?.(Math.min(1,(at+PIECE)/SIZE))}await out.close()}
 // Without room for a copy the chosen file serves until the page closes.
 catch{await out?.abort().catch(()=>{});return false}
 return true;
}
async function forget(){await rest();held=null;try{await (await shelf()).removeEntry(FILE)}catch{}}
async function file(){
 if(!await beside())return await stored()||held;const parts=[];
 for(let at=0;at<SIZE;at+=PIECE){const n=Math.min(PIECE,SIZE-at),b=await (await fetch(root()+'model/'+at+'/'+n)).blob();if(b.size!==n)throw Error('The language model could not be read completely.');parts.push(b);tell('loading','Reading the language model, '+Math.round(100*(at+n)/SIZE)+' %')}
 return new Blob(parts);
}
function load(){return coming||=(async()=>{
 if(!can())throw Error('The large language model needs the Windows program or the web page. It does not start from a saved page.');
 tell('loading','Reading the language model');const blob=await file();if(!blob)throw Error('The file of the language model is not here yet.');
 const {Wllama}=await import(root()+'wllama.js'),start=async gpu=>{const w=new Wllama({default:root()+'wllama.wasm'},{suppressNativeLog:true,logger:{debug(){},log(){},warn(){},error(){}}});try{await w.loadModel([blob],{n_ctx:6144,n_parallel:2,...(gpu?{}:{n_gpu_layers:0})});return w}catch(e){await w.exit().catch(()=>{});throw e}};
 tell('loading','Starting the language model');const gpu=!!navigator.gpu&&!!await navigator.gpu.requestAdapter().catch(()=>null);
 try{engine=await start(gpu);graphics=gpu&&engine.isSupportWebGPU()}catch(e){if(!gpu)throw e;engine=await start(false);graphics=false}
 // The instruction is read once and stays in memory.
 tell('loading','Getting ready');const t=performance.now(),r=await chat([{role:'system',content:about()},{role:'user',content:'hello'}],{schema:info.schema,most:12});pace=(r.read||0)/((performance.now()-t)/1000);tell('ready',graphics?'Runs on the graphics card':'Runs on the processor');
})().catch(e=>{coming=null;engine=null;tell('failed',e.message||String(e));throw e})}
async function rest(){const w=engine;engine=coming=null;tell('none');await w?.exit().catch(()=>{})}
const about=()=>{if(!info){const earths=earthModels.ids.map(k=>earthModels.recipes[k].name),windows=[...new Set(Object.values(window.studioFunctions||{}).flat().map(m=>m[0]))];info={windows,text:instruction(earths),schema:schema(earths,windows)}}return info.text};
// One question at a time.
function chat(messages,{schema:form,most=220,heard,signal}={}){const run=async()=>{
 signal?.throwIfAborted();const ask={messages,temperature:0,max_tokens:most,chat_template_kwargs:{enable_thinking:false},abortSignal:signal,...(form?{response_format:{type:'json_schema',json_schema:{name:'steps',schema:form}}}:{})};
 if(!heard){const r=await engine.createChatCompletion(ask);return {text:r.choices[0].message.content||'',read:r.usage?.prompt_tokens}}
 let text='';for await(const c of await engine.createChatCompletion({...ask,stream:true})){const d=c.choices?.[0]?.delta?.content;if(d){text+=d;heard(text)}}signal?.throwIfAborted();return {text}};
 const mine=turn.then(run);turn=mine.catch(()=>{});return mine}
// What the user wants, as sentences for the program. Empty for a question.
async function orders(text,signal){if(asks(text))return [];await load();const r=await chat([{role:'system',content:about()},{role:'user',content:text}],{schema:info.schema,signal});let said={};try{said=JSON.parse(r.text)}catch{}return tidy(text,said.kind==='question'?{}:said,info.windows).map(sentence).filter(Boolean)}
// An answer in its own words, from the pages and the numbers that it is given.
async function write(question,pages,now,heard,signal){await load();const r=await chat([{role:'system',content:'You answer a geophysicist who uses the program SeisModel Studio. Use only the PAGES and the MODEL below. If they do not hold the answer, say so in one sentence. Never invent a button, a setting or a number. Answer in the language of the question, in at most 90 words, without a heading.'},{role:'user',content:'PAGES\n'+pages+'\n\nMODEL\n'+now+'\n\nQUESTION\n'+question}],{most:260,heard,signal});return r.text.replace(/<think>[\s\S]*?<\/think>/g,'').trim()}
// Do these labels hold every number of the text?
const whole=(text,labels)=>{const in1=numbers(labels.join(' ; '));return numbers(text).every(v=>in1.some(k=>same(k,v)||same(k,v*1000)||same(k,v/1000)))};
return {FILE,whole,fit,SIZE,PAGE,schema,instruction,numbers,tidy,sentence,asks,there,take,forget,load,rest,orders,write,can,root,on(f){ears.add(f);f(state,words);return()=>ears.delete(f)},get state(){return state},get words(){return words},get quick(){return graphics||pace>60},get pace(){return pace}};
})();
if(typeof module!=='undefined')module.exports=assistantLocal;

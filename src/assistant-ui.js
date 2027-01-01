/* The assistant: a conversation beside the model. It answers from the manual, reads the open model, and does what it is asked.
   A language model on the user's own computer can be connected. Its orders go through the same rules, and run only on the user's word. */
const studioAssistant=window.studioAssistant=(()=>{
'use strict';
const M=assistantMind,K=studioKit,fmt=K.fmt,make=(t,o={},...k)=>{const n=Object.assign(document.createElement(t),o);n.append(...k);return n};
const len=(v,d=0)=>studioMapping.len(v,d)+' '+studioMapping.name,hz=()=>Number(D.c.freq)||0,KEY='seismodel.assistant.v1';
let store={};try{store=JSON.parse(localStorage.getItem(KEY))||{}}catch{}
const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(store))}catch{}};

/* The panel */
const log=make('div',{id:'asLog'}),box=make('textarea',{id:'asText',rows:1,maxLength:1200,placeholder:'Ask, or say what to do'}),go=make('button',{type:'submit',id:'asGo',textContent:'Send'}),form=make('form',{id:'asForm'},box,go),chips=make('div',{id:'asChips'}),setup=make('div',{id:'asSetup',hidden:true});
const gear=make('button',{type:'button',id:'asGear',textContent:'Language model',title:'Connect a language model that runs on your computer'}),clear=make('button',{type:'button',textContent:'Clear'}),shut=make('button',{type:'button',textContent:'Close',title:'Close (Ctrl J)'});
const pane=make('section',{id:'asPane',hidden:true},make('header',{},make('strong',{textContent:'Assistant'}),gear,clear,shut),setup,log,chips,form);
pane.setAttribute('aria-label','Assistant');log.setAttribute('role','log');log.setAttribute('aria-live','polite');log.tabIndex=0;box.setAttribute('aria-label','Message to the assistant');document.body.append(pane);
const button=make('button',{type:'button',id:'asOpen',textContent:'Assistant',title:'Ask, or say what to do (Ctrl J)'});button.setAttribute('aria-expanded','false');
let offer=null,place=null,talk=[],mind=null,asking=null;

/* Text of the manual as elements. Nothing is ever read as HTML. */
function inline(text){const out=[];for(const p of text.replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').split(/(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`)/))if(p)out.push(/^\*\*/.test(p)?make('b',{textContent:p.slice(2,-2)}):/^\*[^*]/.test(p)&&p.length>2?make('i',{textContent:p.slice(1,-1)}):/^`/.test(p)?make('code',{textContent:p.slice(1,-1)}):p);return out}
function rich(text){
 const out=[];for(const block of text.replace(/```\w*\n([\s\S]*?)```/g,(_,t)=>'\n\n\u0001'+t.replace(/\n{2,}/g,'\n')+'\n\n').split(/\n{2,}/)){
  const lines=block.split('\n').filter(l=>l.trim());if(!lines.length)continue;
  if(block.trim().startsWith('\u0001')){out.push(make('pre',{textContent:block.trim().slice(1)}));continue}
  if(lines.length>1&&/^\|/.test(lines[0].trim())){const cells=l=>l.trim().replace(/^\||\|$/g,'').split('|').map(c=>c.trim());out.push(make('div',{className:'asTable'},make('table',{},make('tr',{},...cells(lines[0]).map(t=>make('th',{},...inline(t)))),...lines.slice(2).map(l=>make('tr',{},...cells(l).map(t=>make('td',{},...inline(t))))))));continue}
  let list=null,kind='';for(const l of lines){const m=l.match(/^\s*(?:([-*])|\d+\.) +(.+)/);if(m){const k=m[1]?'ul':'ol';if(!list||kind!==k){list=make(k);kind=k;out.push(list)}list.append(make('li',{},...inline(m[2])))}else if(list&&/^\s/.test(l))list.lastChild.append(' ',...inline(l.trim()));else{list=null;const last=out.at(-1);if(last?.localName==='p'&&l!==lines[0])last.append(' ',...inline(l));else out.push(make('p',{},...inline(l.replace(/^#+ /,''))))}}
 }
 return out;
}
const down=()=>{log.scrollTop=log.scrollHeight};
function say(...parts){const n=make('div',{className:'asSay'},...parts.flat().filter(Boolean).map(p=>typeof p==='string'?make('p',{},...inline(p)):p));log.append(n);down();return n}
function heard(text){log.append(make('div',{className:'asYou',textContent:text}));talk.push({role:'user',content:text});down()}
// Offers are buttons. The first one is also what "yes" means.
function offers(list){list=list.filter(Boolean);if(!list.length)return null;offer=list[0];return make('div',{className:'asOffers'},...list.map(o=>make('button',{type:'button',textContent:o.label,onclick:()=>take(o)})))}
async function take(o){if(o.ask)return ask(o.ask);if(o.steps)return work(o.steps);if(o.run){o.run()}}
async function work(steps){if(studioAsk.busy)return say('Something is still running. Stop it or wait for it.');const n=say();await studioAsk.run(steps,n);down()}
const tool=name=>Object.values(window.studioFunctions||{}).flat().some(m=>m[0]===name)?{label:'Open '+name,steps:[{do:'open',tool:name,label:'Open '+name}]}:null;
const label=id=>{const n=$(id)?.labels?.[0]?.cloneNode(true);if(!n)return id;for(const k of n.querySelectorAll('select,input,button,output,textarea,small'))k.remove();return n.textContent.replace(/\s+/g,' ').replace(/[?:]\s*$/,'').trim()||id};
function setting(id,value,text){const n=$(id);if(!n||n.disabled||n.localName==='select'&&![...n.options].some(o=>o.value===String(value)))return null;const shown=n.localName==='select'?[...n.options].find(o=>o.value===String(value)).textContent.trim():value;return {label:text||label(id)+': '+shown,steps:[{do:'set',id,value,label:label(id)+': '+shown}]}}

/* The manual */
const docs=()=>[...document.querySelectorAll('script[type="text/markdown"]')].map(n=>({name:n.dataset.name,text:n.textContent}));
function manual(){if(!mind){const list=M.passages(docs()).map(p=>({...p,weight:p.doc==='Manual'?1.25:1}));for(const [group,title,formula,text] of studioHelpEntries)list.push({doc:'Formulas',title,path:[group],weight:.7,text:(formula?'`'+formula+'`\n\n':'')+text,part:0});mind=M.index(list)}return mind}
// Tools that a passage names become buttons.
function tools(text){const all=Object.values(window.studioFunctions||{}).flat().map(m=>m[0]),out=[];for(const m of text.matchAll(/\*\*([^*]+)\*\*/g)){const name=m[1].split('→').at(-1).trim();if(all.includes(name)&&!out.includes(name))out.push(name)}return out.slice(0,3).map(tool)}
function fromManual(question,enough=.34){
 const l=manual().find(question,4),a=l[0];if(!a||a.cover<enough)return null;
 const more=l.slice(1).filter(b=>b.cover>=enough&&b.title!==a.title&&b.score>a.score*.5).slice(0,2);
 return [make('b',{className:'asTitle',textContent:a.title}),...rich(a.text),make('p',{className:'asFrom',textContent:'From the manual: '+[a.doc,...a.path.slice(1),a.title].filter((t,i,q)=>q.indexOf(t)===i).join(' → ')}),offers([...tools(a.text),...more.map(b=>({label:b.title,run(){heard(b.title);say(make('b',{className:'asTitle',textContent:b.title}),...rich(b.text),offers(tools(b.text)))}}))])];
}

/* The open model */
const known=()=>{if(!D||busy||liveDirty)throw Error('Wait until the model is up to date, then ask again.');return D.c};
const bottomOf=c=>c.importGrid?(c.importGrid.nz-1)*c.importGrid.dz:c.maxDepth,wide=c=>(c.nx-1)*c.dx;
function columnAt(x,y){const c=known(),depth=bottomOf(c),n=Math.min(1400,Math.max(300,Math.round(depth/3))),r=studioEquations.rocks({c,y:y??(c.ny>1?K.clip(Math.round(num('iy')||0),0,c.ny-1):0),from:K.clip(x,0,wide(c)-.01),width:1e-6,depth},2,n,['vp','vs','rho']);return M.column({depth,vp:r.vp.subarray(0,n),vs:r.vs.subarray(0,n),rho:r.rho.subarray(0,n)},{freq:hz()})}
const noises=c=>[['noise','random'],['bandNoise','band-limited'],['swellNoise','swell'],['interferenceNoise','other vessels'],['groundRoll','ground roll'],['linearNoise','linear'],['blendNoise','blended shots'],['machineNoise','machinery']].filter(([k])=>Number(c[k])>0).map(([k,t])=>t+' '+c[k]+' %');
const earthName=c=>c.importGrid?c.importGrid.name||'Imported grid':c.regional?'Regional model':c.structure;
const method=()=>$('modelMethod').selectedOptions[0]?.textContent.split(/[(:]/)[0].trim()||'';
function facts(){const c=known(),q=columnAt(wide(c)/2),f=hz(),solid=q.beds.filter(b=>!b.water),thin=solid.filter(b=>f&&b.thick<b.quarter),strong=q.beds.slice(1).filter(b=>b.rc!==undefined).sort((a,b)=>Math.abs(b.rc)-Math.abs(a.rc))[0];return {c,q,f,solid,thin,strong,slow:Math.min(...solid.map(b=>b.vp)),fast:Math.max(...solid.map(b=>b.vp))}}
function explain(){
 const {c,q,f,solid,thin,strong,slow,fast}=facts(),n=noises(c),out=[];
 out.push('This is **'+earthName(c)+'**: '+(c.ny>1?'a volume of '+c.nx+' by '+c.ny+' traces':'a line of '+c.nx+' traces')+', '+fmt(wide(c)/1000)+' km long and '+len(bottomOf(c))+' deep'+(q.sea?', under '+len(q.sea)+' of water':'')+'. P velocity goes from '+fmt(slow,4)+' to '+fmt(fast,4)+' m/s.');
 out.push('The seismic is made with **'+method()+'**'+(f?' and a '+f+' Hz wavelet':'')+'. '+(n.length?'Noise: '+n.join(', ')+'.':'It has no noise.'));
 if(strong)out.push('In the middle of the line the strongest reflection comes from '+len(strong.top)+' ('+Math.round(strong.time)+' ms). The rock gets '+(strong.rc>0?'harder':'softer')+' there, with a reflection coefficient of '+fmt(strong.rc,2)+'.');
 if(f)out.push(thin.length?thin.length+' of the '+solid.length+' beds there are thinner than a quarter of the wavelength. Their top and base merge into one reflection.':'Every bed there is thicker than a quarter of the wavelength, so top and base are separate.');
 return say(...out,offers([{label:'Review my model',ask:'Review my model'},{label:'What next?',ask:'What next?'},tool('Report')]));
}
// The name of the rock, when the model keeps one for every cell.
function rockAt(c,x,z,y){const g=c.importGrid;if(!g?.rocks)return '';const i=K.clip(Math.round(x/g.dx),0,g.nx-1),j=K.clip(y??(Math.round(num('iy'))||0),0,g.ny-1),k=K.clip(Math.round(z/g.dz),0,g.nz-1),t=earthModels.rocks[g.rocks[(j*g.nx+i)*g.nz+k]];return t&&!/unnamed/i.test(t)?t:''}
function point(x,z,y){
 const c=known();x=K.clip(x,0,wide(c));z=K.clip(z,0,bottomOf(c));place={x,z};const q=columnAt(x,y),b=q.bed(z),i=q.beds.indexOf(b),near=[b,q.beds[i+1]].filter(r=>r&&r.rc!==undefined).sort((p,r)=>Math.abs(p.top-z)-Math.abs(r.top-z))[0],f=hz(),t=q.time(z),out=[];
 out.push('**'+fmt(x/1000)+' km along the line, '+len(z)+' deep** ('+Math.round(t)+' ms). Vp '+Math.round(b.vp)+' m/s, Vs '+Math.round(b.vs)+' m/s, density '+b.rho.toFixed(2)+' g/cm³.'+(b.water?' This is water.':(rockAt(c,x,z,y)?' The rock is **'+rockAt(c,x,z,y).toLowerCase()+'**.':' By these numbers it is most like '+M.likely(b)+'.')));
 if(!b.water)out.push('The bed goes from '+len(b.top)+' to '+len(b.base)+', '+len(b.thick)+' thick. '+(f?b.thick<b.quarter?'A quarter of the wavelength is '+len(b.quarter)+' here, so the bed is **too thin** to show its top and base apart.':'A quarter of the wavelength is '+len(b.quarter)+' here, so its top and base are separate.':''));
 if(near)out.push('The nearest reflector is at '+len(near.top)+'. Its reflection coefficient is '+fmt(near.rc,2)+': '+(Math.abs(near.rc)>.15?'strong':Math.abs(near.rc)>.05?'moderate':'weak')+', and the rock below is '+(near.rc>0?'harder':'softer')+'.');
 if(f&&!b.water){out.push('The wave averages over a zone about '+len(2*Math.sqrt(b.vp/f*Math.max(z,1)/2))+' across at this depth, before migration.')}
 if(q.sea&&t>0){const w=q.time(q.sea),k=Math.round(t/w);if(k>1&&f&&Math.abs(t-k*w)<500/f)out.push('Careful: the sea bed echo number '+k+' arrives at '+Math.round(k*w)+' ms, the same time as this point.')}
 const thin=f&&!b.water&&b.thick<b.quarter,want=thin?Math.ceil(b.vp/4/b.thick):0,most=Number($('freq').max)||200;
 return say(...out,offers([want&&want<=Math.min(most,400/c.dt*.9)?setting('freq',want,'Use '+want+' Hz to separate it'):null,tool('Can it be seen?'),tool('Wave equation')]));
}
/* A review: what keeps this model from looking like a real survey, with the remedy beside it */
function review(){
 const {c,q,f,solid,thin}=facts(),list=[],add=(text,o)=>list.push([text,o]),top=Number($('freq').max)||200;
 const old=(window.studioResults?.list||[]).filter(r=>r.state==='old');if(old.length)add('**'+old[0].name+'** was made from an older version of this model.',{label:'Open Wave equation',...tool('Wave equation')});
 if(f&&thin.length>solid.length*.3){const sorted=solid.map(b=>b.vp/4/Math.max(1,b.thick)).sort((a,b)=>a-b),want=Math.min(top,60,Math.ceil(sorted[Math.floor(sorted.length*.75)]/5)*5);add(thin.length+' of '+solid.length+' beds are too thin for '+f+' Hz. They melt together.',want>f?setting('freq',want):null)}
 const clean=f&&K.clip(c.dx,0,1e9)&&q.beds.filter(b=>!b.water)[0]?.vp/(4*c.dx*Math.sin(Math.PI/6));if(clean&&clean<1.5*f&&!c.importGrid){const dx=Math.max(5,Math.floor(c.dx*clean/(2*f)/5)*5);add('Traces are '+c.dx+' m apart. Beds that dip 30° in the shallow part are sampled well only up to '+Math.round(clean)+' Hz.',setting('dx',dx))}
 if(c.modelMethod==='convolution')add('The section is a 1D convolution: every trace is made alone. Faults and edges have no diffractions.',setting('modelMethod','ermmig'));
 if(!noises(c).length)add('There is no noise. Real data always have some.',setting('noise',8));
 if(q.sea>20&&!Number(c.waterMultiple)&&!Number(c.multiples)&&c.modelMethod==='convolution')add('There are no multiples. The first echo of the sea bed would be at '+Math.round(2*q.time(q.sea))+' ms.',setting('multiples',25));
 if(q.sea>20&&!Number(c.ghost)&&c.srcGhost==='Off')add('There are no ghosts. A source '+c.gunDepth+' m deep takes energy away around '+Math.round(1500/(2*Math.max(1,c.gunDepth)))+' Hz.',setting('ghost',70));
 if(!Number(c.qFactor))add('The earth absorbs nothing, so deep reflections are as sharp as shallow ones.',setting('qFactor',120));
 if(!list.length)return say('I find nothing to change. The bandwidth, sampling, noise, multiples and absorption all fit this model.',offers([{label:'What next?',ask:'What next?'}]));
 const all=list.filter(l=>l[1]?.steps.every(s=>s.do==='set')).flatMap(l=>l[1].steps);
 return say('I read the model and its settings. '+(list.length>1?'These '+list.length+' things':'This')+' would make it more like a real survey:',make('ol',{className:'asReview'},...list.map(([t,o])=>make('li',{},...inline(t),o?make('button',{type:'button',textContent:o.label,onclick:()=>take(o)}):''))),offers([all.length>1&&{label:'Do all '+all.length,steps:all}]));
}
function next(){
 const c=known(),r=window.studioResults?.list||[],shots=r.filter(q=>['wave','waves3','prestack','field'].includes(q.id)),list=[],fit=Math.max(4,Math.min(10,Math.round(hz()/3)||6)),mid=Math.round(wide(c)/200)/10;
 if(!shots.length)list.push({label:'Shoot in the middle, elastic',ask:'Shoot at '+mid+' km with elastic waves at '+fit+' Hz'});else if(shots.some(q=>q.state==='old'))list.push({label:'Shoot again',ask:'Shoot at '+mid+' km at '+fit+' Hz'});
 if(shots.length)list.push(tool('Prestack line, 3D'),tool('Full-waveform inversion'));
 list.push({label:'Try 10, 20 and 40 Hz',ask:'Try 10, 20 and 40 Hz'},{label:'Review my model',ask:'Review my model'},{label:'Add a gas sand',run(){studioAssistant.write('Add a gas sand 60 m thick at '+(D?+((D.c.nx-1)*D.c.dx/2000).toFixed(1):3)+' km, 1500 m deep')}},{label:'Build an earth from my section',ask:'Build an earth from my section'},tool('Find the oil'),tool('Neural networks'),tool('Training data'),tool('Report'));
 return say(shots.length?'The earth and its shots are ready. You can turn the shots into an image, search for the velocity from them, or hand over the results.':'The earth and its seismic are ready. The usual next step is a shot, so that you see the waves and a real record.',offers(list.slice(0,6)));
}
function thisWindow(w=window.studioWindows?.front){if(!w)return explain();const name=studioWindows.nameOf(w),p=manual().named(name);if(p.length)return say(make('b',{className:'asTitle',textContent:name}),...p.slice(0,2).flatMap(q=>rich(q.text)),p.length>2?make('p',{className:'asFrom',textContent:'The manual has more on this. Ask for a part of it by name.'}):null,offers(tools(p[0].text)));const a=fromManual(name,.5);return a?say(a):say('This window is **'+name+'**. The manual has no part with that name.')}
const able=()=>say('I do five things, without the internet:',make('ul',{},make('li',{},...inline('**Do the work.** Build an earth, put salt, sands or reefs into it, set frequency and noise, shoot, compare, invert, export, open any tool.')),make('li',{},...inline('**Explain your data.** Right-click a section and choose *Explain this point*, or ask for a review.')),make('li',{},...inline('**Try things out.** *Can I see a 20 m gas sand?* *How thin can an oil sand be?* *Where should I drill?* *What if I used 40 Hz?*')),make('li',{},...inline('**Record it another way.** *Record with two boats at once*, *Can a surface array hear magnitude -1?*, *Find the near surface from first arrivals.*')),make('li',{},...inline('**Answer questions** from the manual.'))),offers(starters()));
const starters=()=>[window.studioWindows?.front&&{label:'Explain this window',ask:'Explain this window'},{label:'Explain this model',ask:'Explain this model'},{label:'Review my model',ask:'Review my model'},{label:'Salt model, 20 Hz, 10 % noise',ask:'Salt model in 200 m of water, 20 Hz and 10 % noise'},D&&{label:'Can I see a 20 m gas sand?',ask:'Can I see a 20 m gas sand?'},{label:'Record small quakes',ask:'Record small quakes with a listening well'},{label:'What next?',ask:'What next?'}];
// A number of the open model that belongs to a question of the theory.
function live(text){
 const t=M.plain(text),f=D&&!busy&&!liveDirty?facts():null;if(!f||!f.f)return null;const b=f.solid[Math.floor(f.solid.length/2)];if(!b)return null;
 if(/resol|tuning|thin|quarter|wavelength|blurr|sharp/.test(t))return 'In your model: at '+len(b.top)+' the wavelength is '+len(b.vp/f.f)+' and a quarter of it '+len(b.quarter)+', with '+f.f+' Hz and '+Math.round(b.vp)+' m/s.';
 if(/ghost/.test(t)&&f.q.sea)return 'In your model: a source '+f.c.gunDepth+' m deep has its notch at '+Math.round(1500/(2*Math.max(1,f.c.gunDepth)))+' Hz, and ghosts are '+(Number(f.c.ghost)?'on':'off')+'.';
 if(/multiple|peg/.test(t)&&f.q.sea)return 'In your model: the sea bed is at '+Math.round(f.q.time(f.q.sea))+' ms, so its echoes come at '+[2,3,4].map(k=>Math.round(k*f.q.time(f.q.sea))).join(', ')+' ms.';
 if(/alias|nyquist|sampling/.test(t))return 'In your model: samples every '+f.c.dt+' ms carry up to '+Math.round(500/f.c.dt)+' Hz. Traces are '+f.c.dx+' m apart.';
 if(/fresnel/.test(t))return 'In your model: at '+len(b.top)+' the zone is about '+len(2*Math.sqrt(b.vp/f.f*b.top/2))+' across before migration.';
 return null;
}

/* A language model of the user */
const local=()=>store.use==='own'&&store.address&&store.model;
let secret='';
async function call(path,body,signal){
 const r=await fetch(store.address.replace(/\/+$/,'')+path,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json'}:{}),...(secret?{Authorization:'Bearer '+secret}:{})},...(body?{body:JSON.stringify(body)}:{}),signal});
 if(!r.ok)throw Error('The language model answered with error '+r.status+'.');return r;
}
const blocked=()=>'The language model did not answer. Check that it is running at '+store.address+'. It must also accept this page: with Ollama, set OLLAMA_ORIGINS to '+(location.origin==='null'||location.protocol==='file:'?'*':location.origin)+' and start it again.';
function brief(text){
 let now='No model is open.';try{const {c,q,f,solid,thin,slow,fast,strong}=facts();now='Earth: '+earthName(c)+'. Length '+wide(c)+' m, depth '+Math.round(bottomOf(c))+' m, water '+Math.round(q.sea)+' m, '+c.nx+' x '+c.ny+' traces every '+c.dx+' m, '+c.dt+' ms. Method: '+method()+'. Peak frequency '+f+' Hz. Noise: '+(noises(c).join(', ')||'none')+'. Vp '+Math.round(slow)+' to '+Math.round(fast)+' m/s. '+thin.length+' of '+solid.length+' beds in the middle are below tuning.'+(strong?' Strongest reflector there at '+Math.round(strong.top)+' m, coefficient '+strong.rc.toFixed(3)+'.':'')+(place?' Last point asked about: x '+Math.round(place.x)+' m, depth '+Math.round(place.z)+' m.':'')}catch{}
 const pages=manual().find(text,4).map(p=>'## '+p.title+'\n'+p.text.slice(0,1100)).join('\n\n');
 return 'You are the assistant inside SeisModel Studio, a program for seismic forward modelling. Answer a geophysicist briefly and exactly, in plain text. Use only the facts and manual pages below for anything about the program or the open model, and say when they do not hold the answer. Never invent a function.\n\nWhen the user wants something done, add one line for each order, starting with DO: and written like these examples:\nDO: Salt model in 200 m of water, 20 Hz and 10 % noise\nDO: Shoot at 5 km with elastic waves at 6 Hz\nDO: Compare acoustic with elastic at 3 Hz with 4 shots\nDO: Peak frequency 30 Hz\nDO: Add a gas sand 60 m thick at 4 km, 1800 m deep\nDO: Replace the salt with shale\nDO: Open Well tie\nDO: Export the seismic as SEG-Y\nThe program shows the orders to the user, who decides.\n\nReady earths: '+earthModels.ids.map(k=>earthModels.recipes[k].name).join(', ')+'.\nTools: '+Object.values(window.studioFunctions||{}).flat().map(m=>m[0]).join(', ')+'.\n\nTHE OPEN MODEL\n'+now+'\n\nMANUAL\n'+pages;
}
async function think(text){
 const n=say('…'),stop=new AbortController();asking=stop;go.textContent='Stop';let all='',shown=0;
 const paint=()=>{n.replaceChildren(...rich(all.replace(/<think>[\s\S]*?(<\/think>|$)/g,'').replace(/^\s*DO:.*$/gm,'')||'…'));down()};
 try{
  const r=await call('/chat/completions',{model:store.model,stream:true,temperature:.2,messages:[{role:'system',content:brief(text)},...talk.slice(-8)]},stop.signal),read=r.body.getReader(),dec=new TextDecoder();let rest='';
  for(;;){const {done,value}=await read.read();if(done)break;rest+=dec.decode(value,{stream:true});const lines=rest.split('\n');rest=lines.pop();for(const l of lines){if(!l.startsWith('data:')||/\[DONE\]/.test(l))continue;try{all+=JSON.parse(l.slice(5)).choices?.[0]?.delta?.content||''}catch{}}if(performance.now()-shown>80){shown=performance.now();paint()}}
  paint();all=all.replace(/<think>[\s\S]*?<\/think>/g,'');talk.push({role:'assistant',content:all});
  const orders=[...all.matchAll(/^\s*DO:\s*(.+)$/gm)].map(m=>m[1].trim());
  if(orders.length){const p=studioAsk.plan(orders.join('. '));if(p.steps.length&&!p.problems.length)n.append(make('ol',{},...p.steps.map(s=>make('li',{textContent:s.label}))),offers([{label:p.steps.length>1?'Run these steps':'Run',steps:p.steps}]));if(p.unknown.length||p.problems.length)n.append(make('p',{className:'asFrom',textContent:'The program does not know: '+[...p.unknown,...p.problems].join(', ')}))}
 }catch(e){if(stop.signal.aborted)n.append(make('p',{className:'asFrom',textContent:'Stopped.'}));else{n.replaceChildren(make('p',{textContent:e instanceof TypeError?blocked():e.message}),make('p',{className:'asFrom',textContent:'Here is the answer without it:'}));answer(text)}}
 finally{asking=null;go.textContent='Send';down()}
}
function paintSetup(){
 const use=make('select',{id:'asUse'},make('option',{value:'',textContent:'None: the built-in rules'}),make('option',{value:'own',textContent:'My own, by address'}));use.value=store.use||'';
 const address=make('input',{id:'asAddress',type:'url',value:store.address||'http://localhost:11434/v1'}),model=make('input',{id:'asModel',value:store.model||''}),list=make('datalist',{id:'asModels'}),key=make('input',{id:'asKey',type:'password',value:secret,autocomplete:'off'}),note=make('p',{role:'status'}),find=make('button',{type:'button',textContent:'Connect'}),more=make('div');model.setAttribute('list','asModels');
 const row=(t,n)=>make('label',{},t,n),tell=()=>{more.hidden=use.value!=='own';const h=(()=>{try{return new URL(address.value).hostname}catch{return ''}})();note.textContent=use.value!=='own'?'The rules work without a network and send nothing.':/^(localhost|127\.|\[::1\])/.test(h)?'Your questions, a summary of the open model and pages of the manual go to this program on your computer. Nothing leaves it.':'Your questions and a summary of the open model will be sent to '+(h||'this address')+'. Seismic data are never sent.'};
 more.append(row('Address',address),row('Model',model),list,row('Key, if it needs one',key),find,make('p',{className:'asFrom',textContent:'Works with Ollama, LM Studio and every server with the same chat interface. The key is forgotten when the page closes.'}));
 const save=()=>{const other=address.value.trim()!==store.address;store={...store,use:use.value,address:address.value.trim(),model:model.value.trim()};if(other&&key.value===secret&&secret&&store.address){secret='';key.value=''}else secret=key.value;keep();tell()};
 for(const n of [use,address,model,key])n.addEventListener('change',e=>{e.stopPropagation();save()});
 find.onclick=async()=>{save();note.textContent='Connecting…';try{const d=await(await call('/models')).json(),names=(d.data||[]).map(m=>m.id);list.replaceChildren(...names.map(v=>make('option',{value:v})));if(!names.length)throw Error('It runs, but has no model yet.');if(!names.includes(model.value))model.value=names[0];save();note.textContent='Connected to '+model.value+(names.length>1?'. '+names.length+' models are there.':'.')}catch(e){note.textContent=e instanceof TypeError?blocked():e.message}};
 setup.replaceChildren(row('Language model',use),more,note);tell();
}

const page=p=>({label:'Manual: '+p.title,run(){heard(p.title);say(make('b',{className:'asTitle',textContent:p.title}),...rich(p.text),offers(tools(p.text)))}});
/* One message */
function answer(text){
 const kind=M.intent(text);
 if(kind==='hello')return able();if(kind==='able')return able();if(kind==='explain')return explain();if(kind==='review')return review();if(kind==='next')return next();if(kind==='window')return thisWindow();
 const words=M.plain(text),task=/^(how (do|can|to|would|should)|can i|where|is (it|this)|are|why)\b/.test(words)&&assistantTasks.find(q=>q.when.test(words));
 if(task&&!/\b(fwi|inversion|invert)\b/.test(words)){const more=manual().find(text,3).filter(p=>p.cover>.5&&p.doc!=='Formulas').slice(0,1);return say(...rich(task.text),offers([...task.tools.map(tool),...more.map(page)]))}
 const word=M.term(text,assistantTerms)||live(text)&&M.term(text,assistantTerms,true);if(word){const more=manual().find(text,3).filter(p=>p.cover>.5&&p.doc!=='Formulas').slice(0,1);return say(word.text,live(text),offers([...word.tools.map(tool),...more.map(page)]))}
 const now=live(text),a=fromManual(text,now?.34:kind==='question'?.34:.5);if(a)return say(now,...a);if(now)return say(now);
 const l=manual().find(text,3).filter(p=>p.cover>.15);
 return say('I did not find an answer to that.'+(l.length?' These parts of the manual come closest:':' Try the name of a tool, an earth or a setting.'),offers(l.length?l.map(p=>({label:p.title,run(){heard(p.title);say(make('b',{className:'asTitle',textContent:p.title}),...rich(p.text),offers(tools(p.text)))}})):starters()));
}
// "Can I see it?" is tried in a copy of the model.
async function see(q){const wait=say('I am trying it in a copy of your model…');let r;try{r=await studioWhatIf.answer(q)}finally{wait.remove()}const label=earthWords(earthModels).label(r.step);return say(...r.out,r.picture,...rich(r.table),offers([{label:'Put it in my model',steps:[{...r.step,unknown:undefined,label}]},r.use&&setting('freq',r.use,'Use '+r.use+' Hz'),q.kind!=='thin'&&{label:'How thin can it be?',run(){see({...q,kind:'thin'}).catch(e=>say(e.message))}},r.electric!==null&&tool('Electrical surveys'),tool('Can it be seen?')]))}
// "Plan a well", "Where should I drill?", "Plan a horizontal well at 4 km to 2500 m"
async function drill(t){const km=t.match(/(?:at|to|near) (\d+(?:\.\d+)?) ?km/),d=t.match(/(\d[\d,]*(?:\.\d+)?) ?m\b/),r=await studioWellPlan.make({...(km?{x:1000*km[1]}:{}),...(d?{z:+d[1].replace(/,/g,'')}:{}),arrive:/\bhorizontal\b/.test(t)?'90':''}),p=r.plan,bad=p.danger.filter(q=>q.level>1),c=studioWellPlan.picture(760,420);c.className='asTrace';
 return say(...(!km&&!d?[r.best?'The thickest '+r.best.rock.toLowerCase()+' on this line is at **'+K.fmt(r.best.x/1000,3)+' km**, '+Math.round(r.best.z)+' m deep. I planned a well to it.':'There is no oil or gas sand on this line, so I planned a well to the middle of it.']:[]),r.words,c,bad.length&&make('ul',{},...bad.slice(0,6).map(q=>make('li',{textContent:Math.round(q.md)+' m: '+q.text}))),offers([{label:'Open the plan',run(){studioWellPlan.open()}},{label:'Add it to my wells',run(){const w=studioWellPlan.add();say('**'+w.name+'** is in your wells, with its path, tops, times and logs.',offers([tool('Wells'),tool('Borehole seismic'),tool('Well tie')]))}},!/horizontal/.test(t)&&{label:'Make it horizontal',ask:'Plan a horizontal well'+(km?' at '+km[1]+' km':'')+(d?' to '+d[1]+' m':'')}]))}
// "Study the oil sand", "Is this target any good?"
async function decideIt(){const b=await studioDecide.run(),v=b?.verdict;if(!v)throw Error(studioDecide.said||'This model has nothing to decide on.');return say('**'+v.title+'.** '+v.text,make('ul',{},...v.good.map(x=>make('li',{},'For: '+x)),...v.bad.map(x=>make('li',{},'Against: '+x))),offers([{label:'Open the board',run(){studioDecide.open()}},{label:'Save the report',run(){studioDecide.paper(false)}},{label:'Shoot its line',run(){studioTarget.shoot()}}]))}
async function studyIt(t){const km=t.match(/(?:at|to|near) (\d+(?:\.\d+)?) ?km/),d=t.match(/(\d[\d,]*(?:\.\d+)?) ?m\b/),{run,best}=await studioStudy.make({...(km?{x:1000*km[1]}:{}),...(d?{z:+d[1].replace(/,/g,'')}:{})}),c=studioStudy.page();c.className='asTrace';
 return say(!km&&!d&&!best?'This line has no oil or gas, so I took a bed in its middle.':'','**'+run.title+'.** '+run.sum,make('ul',{},...run.rows.map(r=>make('li',{},...inline('**'+r[0]+'** '+r[2])))),c,offers([{label:'Open the study',run(){studioStudy.open()}},{label:'Design its survey',ask:'Design a survey at '+K.fmt(run.b.x/1000,4)+' km, '+Math.round(run.b.top+run.b.thick/2)+' m'},{label:'Plan a well to it',ask:'Plan a well at '+K.fmt(run.b.x/1000,4)+' km to '+Math.round(run.b.top+run.b.thick/2)+' m'}]))}
// "Design a survey for the oil sand", "What survey do I need at 2500 m?"
async function planSurvey(t){const km=t.match(/(?:at|to|near) (\d+(?:\.\d+)?) ?km/),thin=t.match(/(\d+(?:\.\d+)?) ?m (?:thick|thin|sand|bed|layer|gas|oil)/),d=t.replace(thin?.[0]||'','').match(/(\d[\d,]*(?:\.\d+)?) ?m\b/),a=t.match(/(\d+) ?(?:°|degrees)/),r=await studioTarget.make({...(km?{x:1000*km[1]}:{}),...(d?{z:+d[1].replace(/,/g,'')}:{}),...(thin?{thin:+thin[1]}:{}),...(a?{angle:+a[1]}:{})}),c=studioTarget.picture(760,400);c.className='asTrace';
 return say('For the target at **'+K.fmt(r.plan.o.x/1000,3)+' km, '+Math.round(r.plan.o.z)+' m** deep you need:',make('ul',{},...studioTarget.rows().slice(0,8).map(q=>make('li',{textContent:q[0]+': '+q[1]}))),r.words,c,offers([{label:'Put it into the shots',run(){studioTarget.shoot()}},{label:'Put it into the prestack line',run(){studioTarget.line()}},{label:'Open the survey',run(){studioTarget.open()}}]))}
// "What if the oil was water?" The steps run, the difference is shown, and the model goes back.
async function whatIfSo(order){const p=studioAsk.plan(order);if(!p.steps.length||p.unknown.length||p.problems.length)return say(...p.unknown.map(u=>'I do not know “'+u+'”.'),...p.problems,'Say one change of the earth, the survey or the noise, for example *What if the oil sand was brine sand?* or *What if I used 40 Hz?*');const bad=p.steps.find(s=>!['earth','set','water','body','traps','swap','faster'].includes(s.do));if(bad)return say('I can only try changes of the earth and its settings this way, not “'+bad.label+'”.');
 const n=say(),q=await studioSuppose.play(p.steps.map(s=>({...s})),s=>studioAsk.run(s,n));n.remove();const c=q.r&&studioSuppose.picture(q.before,q.r);if(c)c.className='asTrace';return say('I tried it: **'+p.steps.map(s=>s.label).join('**, **')+'**. Your model is as before.',studioSuppose.words(q),c,offers([{label:'Make this change',steps:p.steps},q.r&&{label:'Show it in the main window',run(){studioSuppose.panels(q,'What if: '+p.steps.map(s=>s.label).join(', '))}},{label:'Try another',run(){box.value='What if ';box.focus()}}]))}
async function ask(text){
 text=text.trim();if(!text)return;heard(text);
 try{
  const kind=M.intent(text);if(kind==='yes'){const o=offer;offer=null;return o?await take(o):say('What shall I do?',offers(starters()))}
  const t=M.plain(text),at=text.match(/^(?:and|what about|how about)\b.*?(\d+(?:\.\d+)?) ?(km|m)\b/i);if(at&&place){const v=at[1]*(at[2]==='km'?1000:1);return at[2]==='km'||/along|line/.test(t)?point(v,place.z):point(place.x,v)}
  // Several values are a script. "Try 10, 20 and 40 Hz" means the same as braces.
  const several=/\{[^{}]+\}/.test(text)?text:/^(try|repeat|sweep|vary|run)\b/i.test(text)||/^compare\s+\d/i.test(text)?text.replace(/^compare\s+/i,'').replace(/(\d)\s*(hz|m|%)(?=\s*(?:,|and|with|to|or)\s*\d)/gi,'$1').replace(/(\d)\s+(?:with|to)\s+(?=\d)/gi,'$1 and ').replace(/^(try|repeat( with)?|sweep|vary|run)\s+/i,'').replace(/(\d+(?:\.\d+)?)((?:\s*,\s*\d+(?:\.\d+)?)*)\s*,?\s*(?:and|or)\s+(\d+(?:\.\d+)?)/,(_,a,b,c)=>'{'+a+b+', '+c+'}'):'';
  if(/\{/.test(several)){studioAutomate.use(several,true);return say('I put this into **Automate** and started it. Every value gets its own run, and the pictures come side by side.')}
  // A network looks at the section, or the section becomes an earth.
  if(/\b(earth|model)\b.*\bfrom\b.*\b(section|line|seismic)\b/.test(t)&&/^(please )?(build|make|create|turn|get)\b/.test(t)){const real=/\breal\b/.test(t)&&studioSections.list[0];await studioSectionEarth.open(real?studioNets.section('real:'+real.id):null);const m=studioSectionEarth.made;return say(m?'The section became an earth. Its own synthetic agrees with the section by **'+Math.round(100*m.match)+' %**. Set the trend of velocity if you know it, then press **Use as my model**.':'That did not work. The window says why.')}
  const look=/^(please )?(find|mark|detect|look for)\b.*\bsalt\b|^(please )?show\b.*\bwhere\b.*\bsalt\b/.test(t)?'salt':/^(please )?(remove|clean|take|suppress)\b.*\bnoise\b/.test(t)&&/\b(network|section|data)\b/.test(t)||/^(please )?clean (the|my|this) (section|data|seismic)\b/.test(t)?'clean':/\bsoft\b.*\bhard\b|^(please )?(show|make|get).*relative impedance\b/.test(t)?'impedance':'';
  if(look){studioNets.use(look,false);await studioNets.run();return say(studioNets.words(),offers([{label:'Show it in the main window',run(){$('nnLarge').click()}},{label:'Build an earth from it',ask:'Build an earth from my section'}]))}
  if(await studioSkills.answer(text,t,{say,offers,make,ask,point,busy:()=>studioAsk.busy}))return;
  const order=studioSuppose.read(text);if(order!==null)return await whatIfSo(order);
  const seen=studioWhatIf.read(text);if(seen)return await see(seen);
  if(/^(?:please )?(?:evaluate|assess|judge|appraise) (?:the |my |this )?(?:model|earth|basin|line|block|area)\b|\b(?:earth to decision|run everything|do everything)\b|^what (?:should|would|do) (?:i|we|you) drill\b|^where (?:is|are) the best (?:target|prospect|place)/.test(t))return await decideIt();
  if(/^(?:please )?(?:study|assess|evaluate|check|judge) (?:the |my |this |a )?(?:\w+ )?(?:target|prospect|bed|sand|oil|gas|reservoir)\b|^is (?:the|this|my) (?:target|prospect|sand|oil|gas|reservoir)\b.* (?:good|worth|any good|feasible)|^what about (?:the|this|my) (?:target|prospect)\b/.test(t))return await studyIt(t);
  if(/^(?:please )?(?:plan|design|make|suggest|find) (?:me )?(?:an? |the |my )?(?:\w+ )?(?:survey|acquisition)\b|^(?:what|which) (?:survey|acquisition|offsets?) (?:do|should|would|must|can) (?:i|we)/.test(t))return await planSurvey(t);
  if(/^(?:please )?(?:plan|design|drill|make) (?:me )?(?:an? |the |my )?(?:horizontal |vertical |deviated |new )?(?:well|hole)\b|^where (?:should|can|do|would) (?:i|we|you) drill/.test(t))return await drill(t);
  const own=/^(?:please )?(?:run|apply|use) (?:my |the )?(?:own )?(?:function )?/.test(t)&&studioOwn.find(t.replace(/^(?:please )?(?:run|apply|use) /,''));if(own)return say('**'+own[0]+'** is done. '+await studioOwn.use(own[1]));
  const p=studioAsk.plan(text),sure=p.steps.length&&!p.unknown.length&&!p.problems.length;
  if(sure&&p.steps.length===1&&p.steps[0].do==='ask')return point(p.steps[0].x,p.steps[0].z);
  if(['explain','review','next','window','hello','able'].includes(kind)&&!local())return answer(text);
  // One or two words that are a term of the trade are a question, unless they name a tool.
  if(!local()&&t.split(' ').length<4&&M.term(text,assistantTerms)&&p.steps[0]?.do!=='open')return answer(text);
  if(sure&&kind==='request')return await work(p.steps);
  if(local())return await think(text);
  if(kind==='request'&&p.steps.length){const bad=[...p.unknown.map(u=>'I do not know “'+u+'”.'),...p.problems];return say(...bad,make('ol',{},...p.steps.map(s=>make('li',{textContent:s.label}))),offers([!p.problems.length&&{label:'Run only these steps',steps:p.steps}]))}
  if(kind==='request'&&p.problems.length&&/not|but|if/.test(t))return say(...p.problems);
  answer(text);
 }catch(e){if(e)say(e.message||String(e))}
}
form.onsubmit=e=>{e.preventDefault();if(asking){asking.abort();return}const t=box.value;box.value='';grow();ask(t)};
const grow=()=>{box.style.height='auto';box.style.height=Math.min(120,box.scrollHeight+2)+'px'};let back=-1;box.oninput=()=>{back=-1;grow()};
pane.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){show(false);return}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='j'){e.preventDefault();show(false);return}if(e.target!==box)return;if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!asking)form.requestSubmit()}
 // The arrow up brings back what was written before.
 const mine=talk.filter(m=>m.role==='user');if(e.key==='ArrowUp'&&(!box.value||back>=0)&&mine.length){e.preventDefault();back=Math.min(mine.length-1,back+1);box.value=mine.at(-1-back).content;grow()}else if(e.key==='ArrowDown'&&back>=0){e.preventDefault();back--;box.value=back<0?'':mine.at(-1-back).content;grow()}});
for(const t of ['input','change'])pane.addEventListener(t,e=>e.stopPropagation());
function show(on=pane.hidden){pane.hidden=!on;button.setAttribute('aria-expanded',String(on));document.documentElement.toggleAttribute('data-assistant',on);if(on){if(!log.children.length)able();box.focus({preventScroll:true})}else button.focus({preventScroll:true});dispatchEvent(new Event('resize'))}
button.onclick=()=>show();shut.onclick=()=>show(false);clear.onclick=()=>{if(studioAsk.busy||asking)return;log.replaceChildren();talk=[];offer=place=null;able()};gear.onclick=()=>{setup.hidden=!setup.hidden;gear.setAttribute('aria-expanded',String(!setup.hidden));if(!setup.hidden)paintSetup()};
addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&e.key.toLowerCase()==='j'){e.preventDefault();show()}});
(document.querySelector('.dk-steps')||document.querySelector('.topbar'))?.append(button);
return {button,ask,show,pane,write(t){show(true);box.value=t;grow();box.focus();box.setSelectionRange(t.length,t.length)},window(w){show(true);heard('What is this window for?');thisWindow(w)},point(x,z,y){show(true);heard('Explain this point');try{point(x,z,y)}catch(e){say(e.message)}},get log(){return log.textContent},get offer(){return offer}};
})();

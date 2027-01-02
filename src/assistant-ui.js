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
const starters=()=>[window.studioWindows?.front&&{label:'Explain this window',ask:'Explain this window'},{label:'Explain this model',ask:'Explain this model'},{label:'Review my model',ask:'Review my model'},{label:'Salt model, 20 Hz, 10 % noise',ask:'Salt model in 200 m of water, 20 Hz and 10 % noise'},D&&{label:'Can I see a 20 m gas sand?',ask:'Can I see a 20 m gas sand?'},{label:'Record small quakes',ask:'Record small quakes with a listening well'},{label:'What next?',ask:'What next?'},!local()&&{label:'Connect a language model',run(){if(setup.hidden)gear.click()}}];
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

/* A language model of the user. It works in rounds: it looks things up, tries them, does what is allowed, and answers at the end. */
const A=assistantAgent,local=()=>store.use==='own'&&store.address&&store.model,link=()=>({address:store.address,key:secret}),inside=()=>!!window.studioHost?.here,sees=()=>!!(store.pictures??A.near(store.address));
let secret='',waiting=null,plain=new Set();
const blocked=()=>'The language model did not answer. Check that it is running at '+store.address+'.'+(inside()?'':' It must also accept this page: with Ollama, set OLLAMA_ORIGINS to '+(location.origin==='null'||location.protocol==='file:'?'*':location.origin)+' and start it again.');
const silent=e=>e instanceof TypeError||e.silent;
const nowText=()=>{try{const {c,q,f,solid,thin,slow,fast,strong}=facts();return 'Earth: '+earthName(c)+'. Length '+wide(c)+' m, depth '+Math.round(bottomOf(c))+' m, water '+Math.round(q.sea)+' m, '+c.nx+' x '+c.ny+' traces every '+c.dx+' m, '+c.dt+' ms. Method: '+method()+'. Peak frequency '+f+' Hz. Noise: '+(noises(c).join(', ')||'none')+'. Vp '+Math.round(slow)+' to '+Math.round(fast)+' m/s. '+thin.length+' of '+solid.length+' beds in the middle are below tuning.'+(strong?' Strongest reflector there at '+Math.round(strong.top)+' m, coefficient '+strong.rc.toFixed(3)+'.':'')+(place?' Last point asked about: x '+Math.round(place.x)+' m, depth '+Math.round(place.z)+' m.':'')}catch{return 'No model is ready.'}};
const toolNames=()=>Object.values(window.studioFunctions||{}).flat().map(m=>m[0]),pages=(t,n=4,long=1100)=>manual().find(t,n).map(p=>'## '+[p.doc,p.title].join(': ')+'\n'+p.text.slice(0,long)).join('\n\n');
const ORDERS='Salt model in 200 m of water, 20 Hz and 10 % noise\nShoot at 5 km with elastic waves at 6 Hz\nCompare acoustic with elastic at 3 Hz with 4 shots\nPeak frequency 30 Hz\nMake the water deeper\nAdd a gas sand 60 m thick at 4 km, 1800 m deep\nReplace the salt with shale\nOpen Well tie\nExport the seismic as SEG-Y\nUndo';
function brief(text,tools){
 return 'You are the assistant inside SeisModel Studio, a program for seismic forward modelling. You help a geophysicist. Be brief and exact, use short paragraphs or lists, and answer in the language of the user. Facts about the program and the open model come only from what stands below'+(tools?' and from your tools':'')+'. Say so when they do not hold the answer. Never invent a function, a setting or a number.\n\n'+
 (tools?'HOW TO WORK\nThink about what the user really wants. For a task, plan the steps, take them one at a time with the tools, read each result and correct yourself. Look things up before you claim them: search_manual for the program, rock_at and model_facts for the earth, calculate for every sum. Prefer try_change before a real change when the user is unsure. Changes need the permission of the user, and the program asks for it: call the tool directly and do not ask in words first. If the user refuses, do not try again. When a tool says that something is unknown, find the right name with find_setting or search_manual. Finish with what you found or did, with the numbers and units, and say what is uncertain.\n\nOrders for run_orders are plain sentences like these:\n'+ORDERS
 :'When the user wants something done, add one line for each order, starting with DO: and written like these examples:\n'+ORDERS.replace(/^/gm,'DO: ')+'\nThe program shows the orders to the user, who decides.')+
 '\n\nReady earths: '+earthModels.ids.map(k=>earthModels.recipes[k].name).join(', ')+'.\nWindows: '+toolNames().join(', ')+'.\n\nTHE OPEN MODEL\n'+nowText()+'\n\nMANUAL\n'+pages(text,tools?2:4);
}
// Permission: a list with two buttons. "Yes" in the message field means the same.
const risky=s=>['export','save','undo','search','compare','stiff','invert'].includes(s.do);
function allow(labels,sure,signal){
 if(store.alone&&sure)return Promise.resolve(true);
 return new Promise((ok,no)=>{const row=make('div',{className:'asOffers'}),n=say(make('ol',{},...labels.map(t=>make('li',{textContent:t}))),row),end=v=>{waiting=null;signal.removeEventListener('abort',stop);row.remove();ok(v)},stop=()=>{waiting=null;row.remove();no(new DOMException('Stopped','AbortError'))};
  row.append(...[[labels.length>1?'Run these steps':'Run',true],['No',false]].map(([t,v])=>make('button',{type:'button',textContent:t,onclick:()=>end(v)})));signal.addEventListener('abort',stop,{once:true});waiting=end;down();n.querySelector('button').focus({preventScroll:true});box.disabled=false});
}
async function carry(steps,signal){
 const ok=await allow(steps.map(s=>s.label),!steps.some(risky),signal);if(ok!==true)return 'The user did not allow this'+(typeof ok==='string'?' and says: '+ok:'')+'.';
 if(studioAsk.busy)return 'Something is still running in the program.';const n=say(),stop=()=>studioAsk.stop();signal.addEventListener('abort',stop,{once:true});let bad;try{bad=await studioAsk.run(steps,n)}finally{signal.removeEventListener('abort',stop)}if(signal.aborted)throw new DOMException('Stopped','AbortError');
 return (bad?'It stopped: '+bad:'Done. '+(studioAsk.said||''))+'\nThe model now: '+nowText();
}
const settings=()=>{const l=studioFinder.settings(),own=[['freq','Peak frequency (Hz)'],['noise','Random noise (%)'],['lx','Length (km)'],['water','Water depth (m)'],['modelMethod','Modelling method']];return [...own.map(([id,name])=>({id,name})),...l.filter(s=>!own.some(o=>o[0]===s.id))].filter(s=>$(s.id))};
const reveal=s=>{const n=$(s.id),v=n.localName==='select'?[...n.options].filter(o=>!o.disabled).map(o=>o.value).slice(0,40).join(' | '):[n.min!==''&&n.min!==undefined?'from '+n.min:'',n.max?'to '+n.max:''].filter(Boolean).join(' ');return s.id+': '+s.name+' = '+n.value+(v?' ('+v+')':'')+(n.disabled?', cannot be changed now':'')};
const shrink=cv=>{const k=Math.min(1,1000/cv.width),c=make('canvas',{width:Math.round(cv.width*k),height:Math.round(cv.height*k)}),g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(cv,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.82).split(',')[1]};
const bare=t=>String(t).replace(/\*\*/g,''),T=(type,description)=>({type,description});
const kit={
 model_facts:{text:'Size, water, sampling, method, frequency, noise and the beds in the middle of the open model, and the results that exist.',say:()=>'Reading the model',run(){const {q}=facts(),r=window.studioResults?.list||[];return nowText()+'\nBeds in the middle of the line (top m, thickness m, Vp, Vs m/s, density, reflection coefficient at the top):\n'+q.beds.slice(0,45).map(b=>[Math.round(b.top),Math.round(b.thick??b.base-b.top),Math.round(b.vp),Math.round(b.vs),b.rho.toFixed(2),b.rc===undefined?'':b.rc.toFixed(3)].join(', ')+(b.water?' water':'')).join('\n')+'\nResults: '+(r.map(x=>x.name+(x.state==='old'?' (from an older version of the model)':'')).join(', ')||'only the seismic of the model')+'.'}},
 rock_at:{text:'The rock at one place of the line in view: velocities, density, bed, thickness, tuning and the nearest reflector.',needs:{x_km:T('number','Distance along the line in km'),depth_m:T('number','Depth in metres')},say:a=>'Looking at '+a.x_km+' km, '+a.depth_m+' m',run(a){const c=known(),x=1000*Number(a.x_km),z=Number(a.depth_m);if(!(x>=0&&x<=wide(c)&&z>=0&&z<=bottomOf(c)))return 'The model is '+wide(c)/1000+' km long and '+Math.round(bottomOf(c))+' m deep.';place={x,z};const q=columnAt(x),b=q.bed(z),n=rockAt(c,x,z),i=q.beds.indexOf(b),next=q.beds[i+1];return JSON.stringify({rock:n||(b.water?'water':'no name in the model, looks like '+M.likely(b)),vp:Math.round(b.vp),vs:Math.round(b.vs),density:+b.rho.toFixed(3),two_way_time_ms:Math.round(q.time(z)),bed_top_m:Math.round(b.top),bed_base_m:Math.round(b.base),quarter_wavelength_m:b.quarter&&Math.round(b.quarter),coefficient_at_top:b.rc&&+b.rc.toFixed(3),coefficient_at_base:next?.rc&&+next.rc.toFixed(3)})}},
 search_manual:{text:'Searches the manual of the program and its formulas.',needs:{question:T('string','What to look for, in English words')},say:a=>'Searching the manual for “'+a.question+'”',run:a=>pages(String(a.question),4,950)||'The manual has nothing on this.'},
 find_setting:{text:'Finds settings of the model by name, with their id, value and limits.',needs:{words:T('string','Words of the name, in English')},say:a=>'Looking for the setting “'+a.words+'”',run(a){const w=M.words(String(a.words)),l=settings().map(s=>{const t=M.words(s.name+' '+s.id);return [s,w.filter(k=>t.includes(k)).length]}).filter(q=>q[1]).sort((p,q)=>q[1]-p[1]).slice(0,12);return l.map(q=>reveal(q[0])).join('\n')||'No setting has such a name. Try another word, or search_manual.'}},
 change_settings:{text:'Changes settings by their id from find_setting. The model is made again. Asks the user.',needs:{changes:{type:'array',description:'The changes',items:{type:'object',properties:{id:T('string','Id of the setting'),value:T('string','New value')},required:['id','value']}}},say:()=>'Changing settings',async run(a,signal){const steps=[];for(const q of [].concat(a.changes)){const s=settings().find(s=>s.id===q.id),n=s&&$(s.id);if(!s)return 'There is no setting '+q.id+'. Use find_setting.';const num=n.localName!=='select'&&n.type!=='checkbox',v=num?Number(q.value):n.type==='checkbox'?/^(true|1|on|yes)$/i.test(q.value):String(q.value);if(num&&(!Number.isFinite(v)||n.min&&v<+n.min||n.max&&v>+n.max))return 'This value does not fit. '+reveal(s);const o=n.type==='checkbox'?{steps:[{do:'set',id:s.id,value:v,label:s.name+': '+(v?'on':'off')}]}:setting(s.id,v);if(!o)return 'This choice is not there. '+reveal(s);steps.push(...o.steps)}return steps.length?await carry(steps,signal):'No changes were given.'}},
 run_orders:{text:'Does work in the program: builds an earth, adds or replaces rock, shoots, compares, opens a window, exports, undoes. Asks the user.',needs:{orders:{type:'array',description:'Orders as plain English sentences, one thing each',items:{type:'string'}}},say:()=>'Preparing the steps',async run(a,signal){const p=studioAsk.plan([].concat(a.orders).join('. '));if(p.unknown.length||p.problems.length||!p.steps.length)return 'Nothing was done. Not understood: '+([...p.unknown,...p.problems].join('; ')||'all of it')+'.'+(p.steps.length?' Understood: '+p.steps.map(s=>s.label).join('; ')+'.':'')+' Say it more simply, or use change_settings.';return carry(p.steps,signal)}},
 try_change:{text:'Tries a change of the earth, the survey or the noise, compares the seismic before and after, and puts the model back. Needs no permission.',needs:{change:T('string','One order, such as: Peak frequency 40 Hz. Or: Replace the oil sand with brine sand')},say:a=>'Trying “'+a.change+'”',async run(a){const p=studioAsk.plan(String(a.change)),bad=p.steps.find(s=>!['earth','set','water','body','traps','swap','faster'].includes(s.do));if(!p.steps.length||p.unknown.length||p.problems.length||bad)return 'This cannot be tried: '+([...p.unknown,...p.problems].join('; ')||bad?.label||'not understood')+'.';const n=say(),q=await studioSuppose.play(p.steps.map(s=>({...s})),s=>studioAsk.run(s,n)),c=q.r&&studioSuppose.picture(q.before,q.r);n.remove();if(c){c.className='asTrace';say(c)}return bare(studioSuppose.words(q))+' The model is as before.'+(c?' The user sees a picture of before, after and the difference.':'')}},
 can_it_be_seen:{text:'Puts a thin body of rock into a copy of the earth and says whether the seismic shows it at the present frequency and noise.',needs:{question:T('string','For example: Can I see a 20 m gas sand 1800 m deep? Or: How thin can an oil sand be?')},say:a=>'Testing: '+a.question,async run(a){const q=studioWhatIf.read(String(a.question));if(!q)return 'Say it like: Can I see a 20 m gas sand 1800 m deep?';const r=await studioWhatIf.answer(q);if(r.picture){r.picture.className='asTrace';say(r.picture)}return bare([...r.out,r.table].filter(t=>typeof t==='string').join('\n'))}},
 look:{text:'Shows you a picture of the main window.',needs:{what:{type:'string',enum:['seismic','velocity'],description:'The seismic section or the earth model'}},say:a=>'Looking at the '+a.what,run(a){known();const cv=$(a.what==='velocity'?'model':'view');if(!cv?.width)return 'There is no such picture now.';return {text:a.what==='velocity'?'The earth model, distance across and depth down.':'The seismic section as the user sees it.',images:[shrink(cv)]}}},
 read_window:{text:'Reads the text and the settings of the window in front.',say:()=>'Reading the window in front',run(){const w=window.studioWindows?.front;if(!w)return 'No window is open over the model.';const fields=[...w.querySelectorAll('input:not([type=hidden]):not([type=file]):not([type=password]),select')].filter(n=>n.offsetParent).slice(0,60).map(n=>label(n.id||'')+' = '+(n.type==='checkbox'?n.checked:n.localName==='select'?n.selectedOptions[0]?.textContent:n.value));return studioWindows.nameOf(w)+'\n'+fields.join('\n')+'\n'+w.innerText.replace(/\n{2,}/g,'\n').slice(0,1800)}},
 calculate:{text:'A calculator with + - * / ^, brackets, sqrt, sin, cos, tan, asin, atan (radians), rad, deg, exp, ln, log10, min, max and pi.',needs:{expression:T('string','For example 2000/(4*25)')},say:a=>'Calculating '+a.expression,run:a=>String(+A.calculate(a.expression).toPrecision(8))}
};
async function think(text){
 const stop=new AbortController();asking=stop;go.textContent='Stop';let n=say('…'),at=0,all='',shown=0;
 const words=t=>t.replace(/<think>[\s\S]*?(<\/think>|$)/g,'').replace(/^\s*DO:.*$/gm,''),paint=()=>{n.replaceChildren(...rich(words(all)||'…'));down()};
 const heardSome=(t,round=0)=>{if(round!==at){at=round;if(!n.isConnected||n.textContent!=='…')n=say('…');else log.append(n)}all=t;if(performance.now()-shown>80){shown=performance.now();paint()}};
 const step=t=>{const q=make('p',{className:'asStep',textContent:t+'…'});if(words(all).trim()){paint();n=make('div')}else n.remove();all='';log.append(make('div',{className:'asSay'},q));down();return ok=>{q.textContent=t+(ok?'':' did not work');q.dataset.done=ok?'1':'0'}};
 const history=talk.slice(-9,-1).map(m=>({...m})),name=store.address+' '+store.model;
 try{
  let r,tools=!plain.has(name);
  const {look,...blind}=kit;
  for(;;){const messages=[{role:'system',content:brief(text,tools)},...history,{role:'user',content:text}];try{r=tools?await A.work({to:link(),model:store.model,messages,tools:sees()?kit:blind,pictures:sees(),heard:heardSome,step,signal:stop.signal}):await A.talk(link(),store.model,messages,null,heardSome,stop.signal);break}catch(e){if(!tools||!e.tools)throw e;tools=false;plain.add(name)}}
  all=r.text;if(!n.isConnected)n=say('');paint();if(!words(all).trim()&&!/DO:/.test(all))n.replaceChildren(make('p',{textContent:r.did?.length?'Done.':'The language model gave no answer. Ask again in other words.'}));talk.push({role:'assistant',content:all+(r.did?.length?'\n(Tools used: '+[...new Set(r.did)].join(', ')+')':'')});
  const orders=[...all.matchAll(/^\s*DO:\s*(.+)$/gm)].map(m=>m[1].trim());
  if(orders.length){const p=studioAsk.plan(orders.join('. '));if(p.steps.length&&!p.problems.length)n.append(make('ol',{},...p.steps.map(s=>make('li',{textContent:s.label}))),offers([{label:p.steps.length>1?'Run these steps':'Run',steps:p.steps}]));if(p.unknown.length||p.problems.length)n.append(make('p',{className:'asFrom',textContent:'The program does not know: '+[...p.unknown,...p.problems].join(', ')}))}
 }catch(e){if(stop.signal.aborted){if(n.isConnected&&n.textContent==='…')n.remove();say(make('p',{className:'asFrom',textContent:'Stopped.'}))}else{if(n.textContent==='…')n.remove();say(make('p',{textContent:silent(e)?blocked():e.message}),make('p',{className:'asFrom',textContent:'Here is the answer without it:'}));await rules(text)}}
 finally{waiting=null;asking=null;go.textContent='Send';down()}
}
// Models with tools, and what they need: download, then about the same in memory.
const READY=[['qwen3:4b','Small and quick, 2.5 GB'],['qwen3:8b','Better, 5 GB. For 16 GB of memory or a graphics card with 8 GB'],['qwen3-vl:8b','Also looks at the pictures, 6 GB'],['gpt-oss:20b','Strongest of these, 14 GB. For 32 GB of memory or a graphics card with 16 GB']];
function paintSetup(){
 const use=make('select',{id:'asUse'},make('option',{value:'',textContent:'None: the built-in rules'}),make('option',{value:'own',textContent:'My own, by address'}));use.value=store.use||'';
 const address=make('input',{id:'asAddress',type:'url',value:store.address||'http://localhost:11434/v1'}),model=make('input',{id:'asModel',value:store.model||''}),list=make('datalist',{id:'asModels'}),key=make('input',{id:'asKey',type:'password',value:secret,autocomplete:'off'}),note=make('p',{role:'status',id:'asNote'}),find=make('button',{type:'button',textContent:'Connect'}),seek=make('button',{type:'button',id:'asFind',textContent:'Find one on this computer'}),more=make('div');model.setAttribute('list','asModels');
 const tick=(id,text,on,set)=>{const c=make('input',{type:'checkbox',id,checked:on});c.addEventListener('change',()=>{set(c.checked);keep();tell()});return make('label',{className:'asTick'},c,text)},eyes=tick('asPictures','May look at the pictures of the main window',sees(),v=>{store.pictures=v}),free=tick('asAlone','Work on its own: no question before each change. Files and long studies still ask',!!store.alone,v=>{store.alone=v});
 const pick=make('select',{id:'asReady'},...READY.map(([v,t])=>make('option',{value:v,textContent:v+': '+t}))),get=make('button',{type:'button',id:'asGet',textContent:'Download it'}),shelf=make('div',{hidden:true},make('label',{},'Get a model with Ollama',pick),get);
 const row=(t,n)=>make('label',{},t,n),tell=()=>{more.hidden=use.value!=='own';seek.hidden=false;const h=(()=>{try{return new URL(address.value).hostname}catch{return ''}})();note.textContent=use.value!=='own'?'The rules work without a network and send nothing. A language model understands free questions and works through a task by itself.':A.near(address.value)?'Your questions, a summary of the open model, pages of the manual'+(sees()?' and pictures of the main window':'')+' go to this program on your computer. Nothing leaves it.':'Your questions, a summary of the open model and the results of its tools will be sent to '+(h||'this address')+(sees()?', and pictures of the main window':'')+'. Files of seismic data are never sent.'};
 more.append(row('Address',address),row('Model',model),list,row('Key, if it needs one',key),find,eyes,free,make('p',{className:'asFrom',textContent:'Works with Ollama, LM Studio and every server with the same chat interface. The answers are as good as the model. The key is forgotten when the page closes.'}));
 const save=()=>{const other=address.value.trim()!==store.address;if(other)delete store.pictures;store={...store,use:use.value,address:address.value.trim(),model:model.value.trim()};if(other&&key.value===secret&&secret&&store.address){secret='';key.value=''}else secret=key.value;keep();if(other)eyes.firstChild.checked=sees();tell()};
 const offer=l=>{list.replaceChildren(...l.map(v=>make('option',{value:v})));if(!l.includes(model.value))model.value=l[0]||''};
 for(const n of [use,address,model,key])n.addEventListener('change',e=>{e.stopPropagation();save()});
 find.onclick=async()=>{save();note.textContent='Connecting…';try{const l=await A.names(link());offer(l);if(!l.length)throw Error('It runs, but has no model yet.');save();note.textContent='Connected to '+model.value+(l.length>1?'. '+l.length+' models are there.':'.')}catch(e){note.textContent=silent(e)||e.name==='AbortError'?blocked():e.message}};
 const look=async()=>{note.textContent='Looking…';const all=await A.find(),best=all.find(a=>a.names.length)||all[0];shelf.hidden=!all.some(a=>a.ollama);if(!best){note.textContent='No program for language models answers here. Install Ollama (ollama.com) or LM Studio (lmstudio.ai), start it, and look again.'+(inside()?'':' In a browser it must also accept this page: for Ollama, set OLLAMA_ORIGINS to '+(location.protocol==='file:'?'*':location.origin)+'.');return}
  use.value='own';address.value=best.address;offer(best.names);save();note.textContent=best.names.length?'Connected to '+model.value+(best.names.length>1?'. '+best.names.length+' models are there.':'.'):'Ollama runs, but has no model yet. Download one below.'};
 seek.onclick=()=>look().catch(e=>{note.textContent=e.message});let job=null;
 get.onclick=async()=>{if(job){job.abort();return}const stop=job=new AbortController(),name=pick.value;get.textContent='Stop the download';note.textContent='Starting…';try{await A.pull({address:'http://localhost:11434/v1'},name,t=>{note.textContent=name+': '+t},stop.signal);address.value='http://localhost:11434/v1';use.value='own';model.value=name;save();note.textContent='Connected to '+name+'. Ask away.'}catch(e){note.textContent=stop.signal.aborted?'Stopped. The next download goes on from here.':silent(e)?blocked():e.message}finally{job=null;get.textContent='Download it'}};
 setup.replaceChildren(row('Language model',use),seek,more,shelf,note);tell();
 // The program can look without asking anyone. A browser would ask for permission first.
 if(inside()&&!store.address)look().catch(()=>{});
}
// Words the rules know, for writing mistakes
let vocabulary=null;
function spelled(text){if(!vocabulary){vocabulary=new Map();const add=(t,n)=>{for(const w of String(t).toLowerCase().match(/[a-z]{3,}/g)||[])vocabulary.set(w,(vocabulary.get(w)||0)+n)};for(const d of docs())add(d.text,1);for(const w of toolNames())add(w,20);for(const s of settings())add(s.name,20);for(const k of earthModels.ids)add(earthModels.recipes[k].name,20);for(const o of $('structure').options)add(o.value,10);for(const q of [...assistantTerms,...assistantTasks])add([...(q.names||[]),q.text].join(' '),2);add('please could would should shall kind much many shoot fire deeper shallower sharper noisier louder quieter thinner thicker sandstone limestone anhydrite reflector wavelet purple pink elephant',1)}return M.spell(text,vocabulary)}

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
  const kind=M.intent(text);if(kind==='yes'&&(offer||!local())){const o=offer;offer=null;return o?await take(o):say('What shall I do?',offers(starters()))}offer=null;
  if(!local()||/\{[^{}]+\}/.test(text))return await rules(text,kind);
  // A single clear order needs no language model.
  const p=studioAsk.plan(text);if(kind==='request'&&p.steps.length===1&&!p.unknown.length&&!p.problems.length&&p.steps[0].do!=='ask')return await work(p.steps);
  await think(text);
 }catch(e){if(e)say(e.message||String(e))}
}
// Without a language model: fixed rules, which know the words of the manual.
async function rules(text,kind=M.intent(text)){
 {
  const fixed=spelled(text);if(fixed.changed.length&&!/\{/.test(text)){const p=studioAsk.plan(text);if(!p.steps.length||p.unknown.length){say(make('p',{className:'asFrom',textContent:'I read '+fixed.changed.map(([a,b])=>'“'+a+'” as “'+b+'”').join(', ')+'.'}));text=fixed.text;kind=M.intent(text)}}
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
  if(['explain','review','next','window','hello','able'].includes(kind))return answer(text);
  // One or two words that are a term of the trade are a question, unless they name a tool.
  if(t.split(' ').length<4&&M.term(text,assistantTerms)&&p.steps[0]?.do!=='open')return answer(text);
  if(sure&&kind==='request')return await work(p.steps);
  if(kind==='request'&&p.steps.length){const bad=[...p.unknown.map(u=>'I do not know “'+u+'”.'),...p.problems];return say(...bad,make('ol',{},...p.steps.map(s=>make('li',{textContent:s.label}))),offers([!p.problems.length&&{label:'Run only these steps',steps:p.steps}]))}
  if(kind==='request'&&p.problems.length&&/not|but|if/.test(t))return say(...p.problems);
  answer(text);
 }
}
form.onsubmit=e=>{e.preventDefault();const t=box.value;
 // While a permission is open, what is written answers it.
 if(waiting&&t.trim()){box.value='';grow();heard(t.trim());waiting(M.intent(t)==='yes'?true:/^(no|nope|stop|cancel)\b[.! ]*$/i.test(t.trim())?false:t.trim());return}
 if(asking){asking.abort();return}box.value='';grow();ask(t)};
const grow=()=>{box.style.height='auto';box.style.height=Math.min(120,box.scrollHeight+2)+'px'};let back=-1;box.oninput=()=>{back=-1;grow()};
pane.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){show(false);return}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='j'){e.preventDefault();show(false);return}if(e.target!==box)return;if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!asking||waiting&&box.value.trim())form.requestSubmit()}
 // The arrow up brings back what was written before.
 const mine=talk.filter(m=>m.role==='user');if(e.key==='ArrowUp'&&(!box.value||back>=0)&&mine.length){e.preventDefault();back=Math.min(mine.length-1,back+1);box.value=mine.at(-1-back).content;grow()}else if(e.key==='ArrowDown'&&back>=0){e.preventDefault();back--;box.value=back<0?'':mine.at(-1-back).content;grow()}});
for(const t of ['input','change'])pane.addEventListener(t,e=>e.stopPropagation());
function show(on=pane.hidden){pane.hidden=!on;button.setAttribute('aria-expanded',String(on));document.documentElement.toggleAttribute('data-assistant',on);if(on){if(!log.children.length)able();box.focus({preventScroll:true})}else button.focus({preventScroll:true});dispatchEvent(new Event('resize'))}
button.onclick=()=>show();shut.onclick=()=>show(false);clear.onclick=()=>{if(studioAsk.busy||asking)return;log.replaceChildren();talk=[];offer=place=null;able()};gear.onclick=()=>{setup.hidden=!setup.hidden;gear.setAttribute('aria-expanded',String(!setup.hidden));if(!setup.hidden)paintSetup()};
addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&e.key.toLowerCase()==='j'){e.preventDefault();show()}});
(document.querySelector('.dk-steps')||document.querySelector('.topbar'))?.append(button);
return {button,ask,show,pane,write(t){show(true);box.value=t;grow();box.focus();box.setSelectionRange(t.length,t.length)},window(w){show(true);heard('What is this window for?');thisWindow(w)},point(x,z,y){show(true);heard('Explain this point');try{point(x,z,y)}catch(e){say(e.message)}},get log(){return log.textContent},get offer(){return offer}};
})();

/* Say what to do: the plan is shown under the search field, and runs only on the user's word. */
const studioAsk=window.studioAsk=(()=>{
'use strict';
const K=studioKit,rest=K.rest,make=(t,o={},...k)=>{const n=Object.assign(document.createElement(t),o);n.append(...k);return n},box=make('section',{id:'askPlan',hidden:true}),panel=make('section',{id:'askRun',hidden:true});box.setAttribute('aria-live','polite');panel.setAttribute('role','status');$('bSearchResults').before(box);document.body.append(panel);
const TRY=['Salt model in 200 m of water, 20 Hz and 10 % noise, then shoot at 5 km with elastic waves at 6 Hz','Compare acoustic with elastic at 3 Hz with 4 shots','Seabed stiffness 400, 800, 1200 m/s with acoustic at 3 Hz','Add a gas sand 60 m thick at 3 km, 1500 m deep','What is the velocity at 3 km, 1200 m deep?'];
let library=null,plan=null,text='',running=0;
const limits=id=>{const n=$(id),v=k=>n[k]===''||n[k]===undefined?null:Number(n[k]);return {min:v('min'),max:v('max')}};
function known(){
 const own=[['freq','Peak frequency'],['noise','Random noise'],['lx','Length']],extra=studioFinder.settings().filter(s=>!own.some(o=>o[0]===s.id));
 return askLibrary({change:words.read,earths:earthModels.ids.map(k=>[k,earthModels.recipes[k].name]),presets:[...$('structure').options].map(o=>o.value),methods:[...$('modelMethod').options].map(o=>[o.value,o.textContent]),tools:Object.values(window.studioFunctions||{}).flat().map(m=>m[0]),
  settings:[...own.map(([id,name])=>({id,name})),...extra].map(s=>({...s,...limits(s.id),words:s.name.toLowerCase().replace(/₂/g,'2').replace(/\(.*?\)/g,' ').replace(/[^a-z0-9 %+\-/']/g,' ').replace(/\s+/g,' ').trim()}))});
}
function show(value,found){
 text=value.trim();if(!text){library=null;plan=null;box.hidden=false;box.replaceChildren(make('b',{textContent:'Or say what to do'}),...TRY.map(t=>make('button',{type:'button',className:'askTry',textContent:t,onclick(){const i=$('bSearchInput');i.value=t;i.dispatchEvent(new Event('input',{bubbles:true}));i.focus()}})));return}
 library||=known();plan=library.parse(text);const {steps,unknown,problems,notes}=plan,sentence=text.split(/\s+/).length>2;
 plan.clear=steps.length>0&&!unknown.length&&!problems.length;box.hidden=!(plan.clear&&!(found&&steps.every(s=>s.do==='open'))||sentence&&!found&&(steps.length||problems.length||unknown.length));if(box.hidden)return;
 if(!found&&steps.length)$('bSearchStatus').textContent='';const l=make('ol',{},...steps.map(s=>make('li',{textContent:s.label})));box.replaceChildren(make('b',{textContent:steps.length?'Do this':'Not understood'}),...(steps.length?[l]:[]),...(unknown.length?[make('p',{className:'askBad',textContent:'I do not know: '+unknown.map(u=>'“'+u+'”').join(', ')+(steps.length?'':'. Try the name of a tool, an earth or a setting.')})]:[]),...[...problems,...notes].map(t=>make('p',{className:'askBad',textContent:t})));
 if(steps.length&&!problems.length)box.append(make('button',{type:'button',id:'askGo',textContent:unknown.length?'Run only these steps':'Run',onclick(){const p=plan;studioFinder.close();run(p.steps)}}));
}
// Enter runs a plan that was understood completely. A search result goes first when the words are only a name.
function enter(found){if(!plan?.clear||box.hidden||found&&plan.steps.every(s=>s.do==='open'))return false;const s=plan.steps;setTimeout(()=>run(s));return true}
/* The steps */
const change=(id,v)=>{const n=$(id);if(!n)throw Error('This setting is not here.');if(n.disabled)throw Error((n.closest('label')?.textContent.trim()||id)+' cannot be changed now.');if(n.type==='checkbox')n.checked=!!v;else n.value=v;if(n.localName==='select'&&n.value!==String(v))throw Error('This choice is not there.');for(const t of ['input','change'])n.dispatchEvent(new Event(t,{bubbles:true}))};
async function until(ok,id,minutes=60){const end=performance.now()+minutes*6e4;while(!ok()){if(id!==running)throw null;if(performance.now()>end)throw Error('This took too long.');await rest(60)}if(id!==running)throw null}
async function settle(id){await rest(120);if(liveDirty&&!busy&&!$('liveUpdate').checked)$('run').click();let quiet=0;await until(()=>{if(/^Error/.test($('status').textContent)&&!busy)throw Error($('status').textContent.replace(/^Error:? ?/,''));quiet=D&&!busy&&!liveDirty?quiet+1:0;return quiet>2},id)}
const inspired=()=>{if(!$('chooseInspired').disabled&&$('chooseInspired').getAttribute('aria-pressed')==='false')$('chooseInspired').click()};
const words=earthWords(earthModels);
// A change of the rock itself: the model becomes a grid, and the grid is changed.
async function redraw(s,id){const g=await studioEarthEdit.take(D.c),n=s.do==='traps'?trapFill(earthModels).fill(g,s):words.put(g,s,g.ny>1?K.clip(Math.round(num('iy')||0),0,g.ny-1):0);if(id!==running)throw null;if(!n)throw Error(s.do==='traps'?'The sands of this earth have no traps.':s.do==='body'?'This place holds no rock.':'This earth has no '+(s.from||s.rock).toLowerCase()+'.');const out={...g,name:g.name.replace(/, changed$/,'')+', changed',units:'m/s',size:g.values.byteLength};if(crypto.subtle)out.sha256=[...new Uint8Array(await crypto.subtle.digest('SHA-256',out.values))].map(b=>b.toString(16).padStart(2,'0')).join('');inspired();await settle(id);studioUseGrid(out);await settle(id);studioProjects.flush();studioHistory.call(s.label)}
// The place along the line where a rock is thickest
function above(name){const g=D.c.importGrid;if(!g?.rocks)throw Error('This model does not know its rocks by name. Build a detailed earth first.');const ids=new Set(earthModels.rocks.flatMap((r,i)=>r.toLowerCase().startsWith(name)?[i]:[])),y=g.ny>1?K.clip(Math.round(num('iy')||0),0,g.ny-1):0;let best=[0,0];for(let i=0;i<g.nx;i++){let n=0;const o=(y*g.nx+i)*g.nz;for(let k=0;k<g.nz;k++)if(ids.has(g.rocks[o+k]))n++;if(n>best[0])best=[n,i]}if(!best[0])throw Error('This earth has no '+name+' on this line.');return Math.round(best[1]*g.dx)}
const act={
 async send(s){await studioSend.shown(s.to);await rest(300)},
 async equation(s,id){
  studioEquations.open();await rest(200);if(studioEquations.going)throw Error('An equation is running already.');studioEquations.use(s.id);if(s.hz)change('eqHz',s.hz);await rest(200);const said=()=>$('equationWindowStatus'),old=studioEquations.run;$('eqRun').click();await rest(300);await until(()=>!studioEquations.going,id);if(studioEquations.run===old||said()?.classList.contains('skBad'))throw Error(said()?.textContent||'The equation did not run.');return said()?.textContent||'';
 },
 body:redraw,traps:redraw,swap:redraw,faster:redraw,
 async earth(s,id){
  if(s.kind==='library'){const own={...(s.fine?{detail:'Very fine'}:{}),...(s.water===undefined?{}:{water:s.water}),...(s.volume?{shape:'volume',section:'convolution'}:{})};await studioEarthLibrary.build(s.id,own);return settle(id)}
  inspired();await settle(id);if(researchGrid)$('rdClearImport').click();change('structure',s.name);if(s.water!==undefined)change('water',s.water);if(s.volume)change('dim','3D');await settle(id);
 },
 async water(s,id){const e=researchGrid&&earthModels.parse(researchGrid.benchmarkId);if(e){await studioEarthLibrary.build(e.name,{...e,water:s.value})}else if(researchGrid)throw Error('This earth is a finished grid. Its water cannot be changed here.');else change('water',s.value);await settle(id)},
 async set(s,id){if(['lx','dim'].includes(s.id)&&researchGrid)throw Error('This earth is a finished grid. Its size cannot be changed here.');const old=$(s.id).value;change(s.id,s.value);try{await settle(id)}catch(e){
  // A sharper wavelet needs finer samples. Take them instead of giving up.
  const fine=s.id==='freq'&&e&&/(depth|time) interval strictly below ([\d.]+)/.exec(e.message);if(fine){const z=$(fine[1]==='depth'?'dz':'dt'),had=z.value,step=fine[1]==='depth'?.5:.1,v=+(Math.max(1,Math.floor(.6*fine[2]/step))*step).toFixed(2);if(v>0&&v>had/25){try{$('status').textContent='';change(z.id,v);await settle(id);return 'The samples are now '+v+(fine[1]==='depth'?' m':' ms')+' apart, as this frequency needs.'}catch(q){if(!q)throw q;change(z.id,had)}}}
  if(e&&$(s.id).value!==old){change(s.id,old);await settle(id).catch(()=>{})}throw e}},
 // A change from where a setting stands
 async nudge(s,id){const e=researchGrid&&earthModels.parse(researchGrid.benchmarkId),wet=s.id==='water',n=$(s.id);if(wet&&researchGrid&&!e)throw Error('This earth is a finished grid. Its water cannot be changed here.');const old=wet&&e?e.water:Number(n.value);if(!Number.isFinite(old))throw Error(s.name+' is not a number.');const lim=limits(s.id),start=old||(wet?100:s.id==='noise'?5:1);let v=s.add!==undefined?old+s.add:start*s.times;if(wet)v=Math.round(v/5)*5;v=Math.max(lim.min??-Infinity,Math.min(lim.max??Infinity,+v.toPrecision(3)));await (wet?act.water:act.set)({id:s.id,value:v},id);return s.name+': '+K.fmt(old)+s.unit+' before, '+K.fmt(v)+s.unit+' now.'},
 async run(s,id){$('run').click();await settle(id)},
 async undo(s,id){if($('wsUndo').disabled)throw Error('There is nothing to undo.');$('wsUndo').click();await settle(id)},
 async save(){$('wsSave').click();await rest(300)},
 async export(s){change('studioExportType',s.id);if($('studioExportGo').disabled)throw Error('This export is not ready for the present model.');$('studioExportGo').click();await rest(300)},
 async open(s){const m=Object.values(studioFunctions).flat().find(q=>q[0]===s.tool);m[2]();await rest(200)},
 async ask(s){const c=D.c,x=s.x/c.dx,G=c.importGrid,bottom=G?(G.nz-1)*G.dz:c.maxDepth;if(x>c.nx-1||s.z>=bottom)throw Error('The model is '+((c.nx-1)*c.dx/1000).toFixed(1)+' km long and '+Math.round(bottom)+' m deep.');const q={c,y:c.ny>1?K.clip(Math.round(num('iy')||0),0,c.ny-1):0,from:s.x,width:1e-6,depth:s.z},r=studioEquations.rocks(q,2,2,['vp','vs','rho']);return 'Vp '+Math.round(r.vp[1])+' m/s, Vs '+Math.round(r.vs[1])+' m/s, density '+r.rho[1].toFixed(2)+' g/cm³'+(r.vs[1]?'':' (water)')+'.'},
 async shoot(s,id){
  const e=s.over?{...s.set,x:s.set.x??above(s.over)}:s.set,v=s.volume,lab=()=>v?studioWaveVolume:studioWaveLab;studioWaves.change(v?'volume':'line');studioWaves.open();await rest(200);if(lab().busy)throw Error('Shots are running already.');
  const go=(a,b,x)=>{if(x!==undefined&&x!==null)change(v?b:a,x)};if(!v)change('waveMode','shot');else if($('w3Mode').value!=='shot')change('w3Mode','shot');go('wavePhysics','w3Physics',s.physics);go('waveFreq','w3Freq',e.freq);go('waveRecord','w3Record',e.record);
  if(v&&(e.shots>1||e.step))throw Error('Several 3D shots are set in the window itself.');if(!v){if(e.shots){change('waveShots',e.shots);if(e.shots>1&&e.step===undefined){const all=(D.c.nx-1)*D.c.dx,step=Math.max(D.c.dx,Math.round(all/(e.shots+1)/10)*10);change('waveStep',step);if(e.x===undefined)change('waveX',step)}}if(e.step!==undefined)change('waveStep',e.step)}
  go('waveX','w3X',e.x);await rest(150);const b=$(v?'w3Run':'waveRun'),form=b.form;if(form&&!form.reportValidity())throw Error('One of the numbers does not fit. See the marked field.');b.click();await rest(300);const said=()=>$(v?'w3Status':'waveStatus').textContent,time=$(v?'w3Plan':'wavePlanText')?.textContent.match(/About [^/.]+/i)?.[0];if(time)panel.querySelector('p').textContent=time+' on this computer.';await until(()=>!lab().busy,id);if(!(v?studioWaveVolume.result:studioWaveLab.state))throw Error(said()||'The shot did not run.');return said();
 },
 async search(s,id,button){
  studioTurn.open();await rest(200);if(studioTurn.going)throw Error('A search is running already.');const e=s.set;for(const [k,f,d] of [['shots','tnShots',1],['rounds','tnRounds',1],['low','tnLow',1],['high','tnHigh',1],['to','tnTo',1000],['down','tnDown',1000]])if(e[k]!==undefined)change(f,e[k]/d);
  $(button).click();await rest(300);const bad=()=>$('turnWindowStatus').classList.contains('skBad');await until(()=>!studioTurn.going&&(button==='tnRun'?studioTurn.run?.done||bad():studioTurn.tour?.done||bad()),id);if(bad())throw Error($('turnWindowStatus').textContent);return $('turnWindowStatus').textContent;
 },
 async tick(s){studioTurn.open();await rest(150);if(s.physics.length)for(const k of ['acoustic','density','vtiearth','q','pressure','own'])$('tnR'+k).checked=s.physics.includes(k)},
 async compare(s,id){await act.tick(s);const all=[...document.querySelectorAll('.tnRivals [id^=tnE]')];if(s.earths==='all')for(const n of all)n.checked=true;else{for(const p of s.earths)if(!$('tnE'+p.id))throw Error(p.name+' is not among the earths of this study.');for(const n of all)n.checked=s.earths.length?s.earths.some(p=>'tnE'+p.id===n.id)||s.mine&&n.id==='tnEmine':n.id==='tnEmine'}return act.search(s,id,'tnCompare')},
 async stiff(s,id){await act.tick(s);if(s.beds)change('tnBeds',s.beds.join(', '));return act.search(s,id,'tnStiff')},
 async invert(s,id){studioTurn.open();await rest(200);change('tnFind',s.physics);change('tnMake',s.make||'same');change('tnWhat','vp');return act.search(s,id,'tnRun')}
};
// Steps without a panel, for the script window. Settings that follow each other are calculated once.
async function perform(steps){
 if(panel.dataset.busy)throw Error('Something is still running.');const id=++running;panel.dataset.busy='1';
 try{sharper(steps);for(let i=0;i<steps.length;i++){const s=steps[i];if(s.do!=='set'){await act[s.do](s,id);continue}let any=false;for(;steps[i]?.do==='set';i++){const q=steps[i],n=$(q.id);if(['lx','dim'].includes(q.id)&&researchGrid)throw Error('This earth is a finished grid. Its size cannot be changed here.');if((n?.type==='checkbox'?n.checked:n?.value)===(n?.type==='checkbox'?!!q.value:String(q.value)))continue;change(q.id,q.value);any=true}i--;if(any||!D||liveDirty)await settle(id)}}
 finally{delete panel.dataset.busy}
}
// A sharper wavelet needs a finer grid.
function sharper(steps){const e=steps.find(s=>s.do==='earth'&&s.kind==='library'),hz=steps.find(s=>s.id==='freq')?.value;if(e&&hz&&!e.volume&&1.5*hz>1450/(4*earthModels.sizeOf({name:e.id,shape:'line',detail:'Fine'})[4]))e.fine=true}
const halt=()=>{running++;if(studioWaveLab.busy)$('waveRun').click();if(studioWaveVolume.busy)$('w3Stop').click();if(studioTurn.going)$('tnStop').click();if(busy)$('studioCancelModel').click()};
async function run(steps,host){
 if(!panel.hidden&&panel.dataset.busy)return;
 // In a conversation the steps stay where they were asked for. The finished ones are left behind as text.
 if(panel.parentElement!==document.body&&panel.parentElement){const c=panel.cloneNode(true);c.removeAttribute('id');c.className='askDone';for(const b of c.querySelectorAll('button'))b.remove();panel.replaceWith(c)}(host||document.body).append(panel);const id=++running,items=steps.map(s=>make('li',{textContent:s.label})),said=make('p'),end=make('button',{type:'button',textContent:'Stop',onclick:()=>{if(panel.dataset.busy)halt();else panel.hidden=true}});
 panel.replaceChildren(make('ol',{},...items),said,make('div',{className:'askFoot'},end));panel.dataset.busy='1';panel.hidden=false;let ok=true;studioProjects.flush();const before=studioProjects.steps();sharper(steps);
 for(const [i,s] of steps.entries()){items[i].dataset.now='';try{const a=await act[s.do](s,id);if(id!==running)throw null;if(typeof a==='string')said.textContent=a}catch(e){ok=false;said.textContent=e?'Step '+(i+1)+' did not work. '+e.message:'Stopped at step '+(i+1)+'.'}delete items[i].dataset.now;if(!ok)break;items[i].dataset.done=''}
 delete panel.dataset.busy;end.textContent='Close';end.hidden=!!host;if(ok&&!said.textContent)said.textContent='Done.';studioProjects.flush();const n=studioProjects.steps()-before;
 if(n>0&&!steps.some(s=>s.do==='undo'))end.before(make('button',{type:'button',textContent:n>1?'Undo all':'Undo',async onclick(){this.disabled=true;const me=++running;panel.dataset.busy='1';try{while(studioProjects.steps()>before){const k=studioProjects.steps();await studioProjects.undo();await settle(me);if(studioProjects.steps()>=k)throw Error('It could not be undone completely.')}said.textContent='Everything is as before.'}catch(e){said.textContent=e?.message||'Stopped.'}delete panel.dataset.busy;this.remove()}}));
 return ok?'':said.textContent;
}
return {show,enter,run,perform,sharper,stop:halt,plan:t=>known().parse(t),get busy(){return !!panel.dataset.busy},get said(){return panel.querySelector('p')?.textContent||''}};
})();

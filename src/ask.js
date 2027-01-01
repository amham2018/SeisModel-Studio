/* Reads a request in plain English and turns it into steps the program knows. No network, no language model:
   the same words always give the same steps, and words it does not know are named instead of guessed. */
const askLibrary=(({earths=[],presets=[],methods=[],settings=[],tools=[],change=null}={})=>{

const plain=s=>s.toLowerCase().replace(/₂/g,'2').replace(/[’‘]/g,"'").replace(/[–—]/g,'-').replace(/[^a-z0-9.,;%+\-/'? \n]/g,' ').replace(/\s+/g,' ').trim(),safe=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const words={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,twelve:12,twenty:20},N='(\\d+(?:\\.\\d+)?)';
// Everyday names of the detailed earths. The longest name in the text wins.
const nick={'salt-walls':['salt','salt wall','salt walls','salt dome','diapir'],'salt-sheets':['salt sheet','salt sheets','minibasins'],'growth-delta':['delta','growth faults'],'channel-levee':['channels','deep water channels','deep-water channels','turbidites','fans'],'carbonate-platform':['carbonate','carbonates','carbonate platform','reef','reefs'],'rift-blocks':['rift','tilted blocks','fault blocks'],'thrust-belt':['thrust belt','fold belt','thrusts'],'volcanic-margin':['volcanic','volcanic margin','sills','basalt'],'shelf-clinoforms':['shelf','clinoforms','shelf clinoforms'],'subduction-margin':['subduction'],'co2-store':['co2','co2 storage','co2 store','carbon storage'],'wind-site':['wind site','wind farm','offshore wind'],'geothermal-graben':['geothermal'],'ore-body':['ore','ore body','hard rock'],'salt-caverns':['salt caverns','caverns'],own:['own basin','my own basin'],'layered-salt':['layered salt','pre-salt','presalt'],drift:['contourite','contourites','sediment waves'],'shale-play':['shale play','shale gas'],'flood-basalts':['flood basalt','flood basalts','basalt','basalts','lava','lavas','lava flows','sub-basalt','traps'],'coal-basin':['coal','coal basin','coal seams','coal mine','mine'],'arctic-shelf':['permafrost','arctic','arctic shelf'],'desert-carbonates':['desert with dunes','desert','dunes','dune sea','middle east'],'mud-volcanoes':['mud volcano','mud volcanoes'],'impact-crater':['impact crater','meteorite crater','buried crater'],'pull-apart':['pull-apart','pull apart','pull-apart basin','strike-slip basin']};
const places=[...earths.flatMap(([id,name])=>[name,...(nick[id]||[])].map(w=>({words:plain(w),kind:'library',id,name}))),...presets.flatMap(name=>[name,name.replace(/-inspired$/,'')].map(w=>({words:plain(w),kind:'preset',id:name,name})))].filter(p=>p.words).sort((a,b)=>b.words.length-a.words.length||(a.kind==='library'?-1:1));
const ways=[['one-way wave equation|one-way|one way','oneway'],['exploding reflectors? (?:and|with|\\+) migration','ermmig'],['exploding reflectors?','erm'],['ray tracing|rays?','ray'],['kirchhoff','kirchhoff'],['fast sweeping|eikonal','eikonal'],['fast marching','fmm'],['dijkstra|shortest paths?','dijkstra'],['full 1d reflectivity|reflectivity','reflectivity'],['elastic layered(?: response)?|elastic layers','elastic'],['psf|point spread(?: function)?','psf'],['convolution(?:al)?','convolution']].filter(([,id])=>methods.some(m=>m[0]===id));
const rivals=[['acoustic(?: waves)? (?:with )?(?:changing |variable )?density|density','density'],['acoustic','acoustic'],['anisotropic|anisotropy|vti|shale','vtiearth'],['attenuation|loss|q','q'],['elastic','pressure']];
const kinds=new Map(settings.map(s=>[s.id,s]));
// Equations of the engine by everyday names: [words, on a line, in a box].
const EQUATIONS=[['elastic (?:vti|shale)','evti','3d-evti','elastic shale'],['elastic (?:tti|tilted shale)','etti',null,'elastic tilted shale'],['elastic','elastic','3d-elastic','elastic waves'],['(?:changing |variable )?density','density','3d-density','changing density'],['vti|(?:flat )?shale','vtiearth','3d-vti','flat shale'],['tti|tilted shale','ttidip',null,'tilted shale'],['(?:upright )?(?:fractures?|fractured(?: rock)?)','fractured','3d-fractures','upright fractures'],['born|(?:single )?scattering','born','3d-born','single scattering'],['love(?: waves?)?','love',null,'Love waves'],['(?:s wave |s-wave |shear wave |shear )?splitting','splitting',null,'S wave splitting'],['biot|porous(?: rock)?','biot',null,'porous rock, Biot'],['drag','drag','3d-drag','loss by drag'],['q|loss|attenuation|absorption','q','3d-drag','loss'],['earthquakes?|quake','quake',null,'an earthquake'],['sh(?: waves?)?','sh',null,'SH waves'],['vibrator|(?:vertical )?push','vibrator','3d-push','a vertical push'],['time-?lapse|4d','timelapse',null,'before and after'],['acoustic|wave','acoustic','3d-acoustic','acoustic waves']];
const SENDS=[['neural networks?|networks?','Neural networks'],['section to earth|an earth|earth','Section to earth'],['real sections?|interpretation','Real sections'],['spectrum|spectra','Spectrum'],['figure(?: for a paper)?|paper','Figure for a paper']];
const verb='increase|decrease|raise|lower|reduce|double|halve|deepen|solve|send|shoot|fire|compare|make|build|create|generate|open|show|go to|save|export|set|change|use|add|run|invert|find|undo|remove|write|start|load|take|test|repeat';
const filler=new Set(("a an the me my i we our want would like to please can could you with of at for in on it its that this these those is are be do let us lets let's now something like kind sort similar basin from using by into as and also some then new model models earth earths section line seismic image picture app program window tool wide long deep depth length offshore need get give just here there which one all both against versus vs or then after that next first finally same how result results data waves wave survey see display method methods physics search searches searched repeat steps equation equations by via m simulate modelling modeling model's "+verb.replace(/\|/g,' ')).split(' '));
/* One part of the sentence. Every pattern takes its words away, so that the rest is what was not understood. */
function reader(text){
 let left=' '+text.replace(new RegExp('\\b('+Object.keys(words).join('|')+')\\b(?= (?:shots?|steps?|layers?))','g'),w=>words[w])+' ';
 return {take(re){const m=left.match(new RegExp('(?<![a-z0-9.])(?:'+re+')(?![a-z0-9])'));if(!m)return null;left=left.slice(0,m.index)+' '.repeat(m[0].length)+left.slice(m.index+m[0].length);return m},has:re=>new RegExp('(?<![a-z0-9.])(?:'+re+')(?![a-z0-9])').test(left),get rest(){return left},drop(s){left=left.replace(s,' ')}};
}
const metres=(v,u)=>Number(v)*(u==='km'?1000:u==='ft'||u==='feet'?.3048:1),L='(km|m|metres|meters|ft|feet)';
/* "Make the water deeper", "double the frequency", "reduce the noise by 5": a change from where the setting stands. */
function nudge(part){
 const s=part.replace(/^please /,''),things=[['water','Water depth',' m','water(?: depth)?'],['freq','Peak frequency',' Hz','(?:peak |dominant )?frequency|wavelet'],['noise','Random noise',' %','(?:random )?noise'],['lx','Length',' km','(?:model |line |section )?length|line|model']];let m,way=0,size=null,pick=null;
 const thing=t=>things.find(q=>new RegExp('^(?:the |my )?(?:'+q[3]+')$').test(t))||(k=>k&&[k.id,k.name,'',''])(settings.find(k=>k.words&&t.replace(/^(?:the |my )/,'')===k.words));
 if(m=s.match(/^(increase|raise|decrease|reduce|lower|double|halve|deepen) (.+?)(?: (by|to) (\d+(?:\.\d+)?) ?(%|percent|km|m|hz)?)?$/)){pick=thing(m[2]);if(!pick)return null;const up=/increase|raise|double|deepen/.test(m[1]),v=m[4]&&+m[4]*(m[5]==='km'&&pick[0]==='water'?1000:1);if(m[3]==='to')return {id:pick[0],name:pick[1],unit:pick[2],value:v};if(m[3]==='by'&&(m[5]!=='%'&&m[5]!=='percent'||pick[0]==='noise'))size={add:up?v:-v};else size={times:/double/.test(m[1])?2:/halve/.test(m[1])?.5:m[3]==='by'?1+(up?v:-v)/100:up?1.5:1/1.5}}
 else if(m=s.match(/^(?:make )?(?:it |the )?(water|noise|frequency|wavelet|line|model|section|image|seismic|picture)? ?(?:a bit |a little |much )?(deeper|shallower|higher|lower|longer|shorter|noisier|cleaner|louder|sharper)(?: (water|noise|frequency|wavelet|line|model|section))?$/)){const t=m[1]||m[3],w=m[2],id=/deeper|shallower/.test(w)?'water':/noisier|cleaner|louder/.test(w)?'noise':/sharper/.test(w)?'frequency':/longer|shorter/.test(w)?'lx':t;if(/line|model|section|image|seismic|picture/.test(t||'')&&/deeper|shallower|higher|lower/.test(w)||!id)return null;pick=thing(id);size={times:(/shallower|lower|shorter|cleaner/.test(w)?1/1.5:1.5)**(/much/.test(s)?2:/a bit|a little/.test(s)?.5:1)}}
 else if(m=s.match(/^(?:use |add |with |make )?(more|less) (water|noise)$/)){pick=thing(m[2]);size={times:m[1]==='more'?1.5:1/1.5}}
 if(!pick||!size)return null;const pc=Math.round(Math.abs(size.times-1)*100);return {do:'nudge',id:pick[0],name:pick[1],unit:pick[2],...size,label:pick[1]+(size.add!==undefined?' '+(size.add<0?'less':'more')+' by '+Math.abs(size.add)+pick[2]:size.times===2?' doubled':size.times===.5?' halved':', '+pc+' % '+(size.times<1?'less':'more'))};
}
function parse(input){
 const text=plain(input),steps=[],unknown=[],problems=[],notes=[];if(!text)return {steps,unknown,problems,notes};
 if(/(?<![a-z])(don't|do not|never|not|except|unless|if|but)(?![a-z])/.test(text))return {steps,unknown,notes,problems:['Say what to do, without "not", "if" or "but".']};
 const parts=text.replace(/[;\n?]/g,'|').replace(/\.(?!\d)/g,'|').replace(/,(?! ?\d)/g,'~').replace(/(?<![a-z])(?:and )?(?:then|after that|afterwards)(?![a-z])/g,'|').replace(new RegExp(' and (?=(?:'+verb+'|(?:the )?seabed|inversion|comparison)(?![a-z]))','g'),'|').split('|').map(s=>s.trim()).filter(s=>s&&s!=='and').flatMap(s=>{const l=[];for(const q of s.split('~').map(v=>v.trim()).filter(Boolean)){const open=l.length&&/compare|stiffness|invert|inversion/.test(l.at(-1))&&!new RegExp('^(?:and )?(?:'+verb+')(?![a-z])').test(q);if(open)l[l.length-1]+=' , '+q;else l.push(q)}return l});
 let last=null;const earth=()=>steps.find(s=>s.do==='earth'),push=s=>{steps.push(s);return s};
 const number=(id,v,label)=>{const k=kinds.get(id);if(!k)return;if(k.min!==null&&v<k.min||k.max!==null&&v>k.max){problems.push(k.name+' takes '+(k.min??'any number')+' to '+(k.max??'any number')+', not '+v+'.');return}const old=steps.find(s=>s.do==='set'&&s.id===id);if(old){old.value=v;old.label=label}else push({do:'set',id,value:v,label})};
 for(const part of parts){
  // A change of the earth itself. What follows after a comma may belong to it.
  const own=change?.(part,steps.at(-1));if(own&&!own.unknown){if(own.more){delete own.more;steps[steps.length-1]=own}else push(own);continue}if(own){unknown.push(own.unknown);push(own);continue}
  const more=nudge(part);if(more){if(more.problem)problems.push(more.problem);else if(more.value!==undefined&&more.id!=='water')number(more.id,more.value,more.name+' '+more.value+more.unit);else if(more.value!==undefined)push({do:'water',value:more.value,label:'Water depth '+more.value+' m'});else push(more);continue}
  const r=reader(part);let m,act=null;
  // Things that are named as a whole.
  if(r.has('send')){const w=SENDS.find(q=>r.has('to (?:the |a )?(?:'+q[0]+')'));if(w){r.take('send');r.take('to (?:the |a )?(?:'+w[0]+')');r.take('result|record|shot');act=push({do:'send',to:w[1],label:'Send the section on view to '+w[1]})}}
  if(!act&&(r.has('equations?')&&r.has('solve|shoot|run')||r.has('solve'))){const w=EQUATIONS.find(q=>r.has(q[0]));if(w){r.take('solve|shoot|run');r.take(w[0]);r.take('equations?');r.take('waves?');const deep=!!r.take('3d|three dimensions');if(deep&&!w[2])problems.push('The library has no 3D equation for '+w[3]+'.');else{const hz=r.take('(?:at |with )?'+N+' ?hz');act=push({do:'equation',id:deep?w[2]:w[1],hz:hz?+hz[1]:null,volume:deep,label:'Solve the equations of '+w[3]+(deep?' in 3D':'')+(hz?' at '+hz[1]+' Hz':'')})}}}
  if(m=r.take('undo(?: (?:the )?last(?: change| step)?)?')){act=push({do:'undo',label:'Undo the last change'})}
  if(m=r.take('(?:what|how)(?: is|\'s| are)? ?(?:the )?(?:fast |heavy |rock |p |vp |s |vs )?(?:velocity|velocities|speed|density|rock|properties)?')){
   const a=r.take('(?:at|x) ?(?:x ?=? ?)?'+N+' ?'+L+'(?! ?(?:deep|depth|down|below))'),b=r.take('(?:at )?(?:a )?(?:depth of )?'+N+' ?'+L+'(?: (?:deep|depth|down|below(?: sea level)?))?');
   if(a&&b)act=push({do:'ask',x:metres(a[1],a[2]),z:metres(b[1],b[2]),label:'Read the rock '+metres(a[1],a[2])/1000+' km along the line, '+metres(b[1],b[2])+' m deep'});else problems.push('Ask with a place and a depth, for example: what is the velocity at 3 km, 1200 m deep.');
  }
  if(!act&&r.has('save')&&r.has('seg-?y|su|png|picture|numpy|npy'))r.take('save');
  if(!act&&(m=r.take('save(?: (?:the |my |this )?project)?')))act=push({do:'save',label:'Save the project'});
  if(!act&&r.has('export|segy|seg-y')&&!r.has('open|seg-y tools')){r.take('export');const v=r.take('velocity|velocities|vp'),f=r.take('seg-?y|su|png|picture|numpy|npy');const id=v?'vpsegy':f?.[0]==='su'?'su':['png','picture'].includes(f?.[0])?'png':['numpy','npy'].includes(f?.[0])?'exportNpy':'segy';act=push({do:'export',id,label:'Export '+{vpsegy:'the P velocity as SEG-Y',su:'the seismic as SU',png:'the seismic as a picture',exportNpy:'the seismic for NumPy',segy:'the seismic as SEG-Y'}[id]})}
  const study=!act&&r.take('seabed stiffness|(?:stiffness|hardness) of the seabed|(?:soft|hard|stiff)(?:er)? (?:and|to|against|or) (?:a )?(?:soft|hard|stiff)(?:er)? seabeds?'),compare=!act&&!study&&r.take('compare|comparison'),turn=!act&&!study&&!compare&&r.take('invert|inversion|recover (?:the )?(?:velocity|rock)|find (?:the )?(?:p |s )?velocity');
  if(study||compare||turn){
   const s={do:study?'stiff':compare?'compare':'invert',physics:[],earths:[],set:{}};
   if(compare&&r.take('(?:different )?(?:modelling |modeling )?methods')){act=push({do:'open',tool:'Compare methods',label:'Open Compare methods'})}
   else{
    if(turn){if(r.take('(?:of |from |in |on )?(?:an? |the )?elastic (?:records?|earth|data|shots?)'))s.make='pressure'}
    if(study){const l=[];let q;const range=r.take('from '+N+' (?:m/s )?(?:to|-) '+N+' ?m/s');if(range){const a=+range[1],b=+range[2];for(let i=0;i<5;i++)l.push(Math.round((a+(b-a)*i/4)/10)*10)}else if(q=r.take('((?:\\d+(?:,? and |, ?| ))+\\d+) ?(?:m/s)?')){l.push(...q[1].match(/\d+/g).map(Number))}if(l.length)s.beds=l}
    for(const [re,id] of rivals)if(r.take(re)&&!s.physics.includes(id))s.physics.push(id);
    for(const p of places)if(p.kind==='library'&&!study&&!turn&&r.take(safe(p.words)))s.earths.push(p);
    if(r.take('all (?:the )?earths|every earth|several earths'))s.earths='all';if(r.take('my earth'))s.mine=true;
    act=push(s);
   }
  }
  if(!act&&(r.has('shoot|shots?|fire|gathers?'))&&!r.has('noise in the shots')){
   r.take('shoot|fire');const s={do:'shoot',set:{},physics:null};if(r.take('3d')){s.volume=true}
   if(m=r.take(N+' ?(?:(?:elastic|acoustic) )?shots?'))s.set.shots=+m[1],/elastic/.test(m[0])&&(s.physics='elastic'),/acoustic/.test(m[0])&&(s.physics='acoustic');else r.take('shots?(?: gathers?)?|gathers?|records?');
   if(m=r.take('every '+N+' ?'+L))s.set.step=metres(m[1],m[2]);if(m=r.take('(?:over|above|across|on top of) (?:the |a )?(salt|gas(?: sand)?|oil(?: sand)?|brine sand|sand|chalk|limestone|dolomite|anhydrite|basalt|coal|basement|reef|marl)'))s.over=m[1];act=push(s);
  }
  if(act&&['shoot','stiff','compare','invert'].includes(act.do))last=act;
  // Numbers that belong to the shots or the search, also when they come in the next part.
  const near=act||(!r.has(verb)&&last);
  if(near&&['shoot','stiff','compare','invert'].includes(near.do)){
   const s=near,search=s.do!=='shoot';
   if(!search){if(m=r.take('elastic|acoustic'))s.physics=m[0];if(m=r.take('(?:at |from )(?:x ?=? ?)?'+N+' ?'+L+'(?! (?:deep|of water|water))'))s.set.x=metres(m[1],m[2]);if(m=r.take('(?:for |record(?:s|ing)? (?:of )?)?'+N+' ?(?:s|sec|seconds)(?: (?:long|records?|recording))?'))s.set.record=+m[1]}
   else{if(m=r.take(N+' shots?'))s.set.shots=+m[1];if(m=r.take(N+' (?:steps?|iterations?)'))s.set.rounds=+m[1];if(m=r.take('(?:down to |to )'+N+' ?'+L+'(?: deep| depth)?'))s.set.down=metres(m[1],m[2]);if(m=r.take('(?:over |the first |first )'+N+' ?'+L))s.set.to=metres(m[1],m[2]);
    if(m=r.take('(?:from |at |with )?'+N+' ?(?:hz )?(?:to|-) ?'+N+' ?hz'))s.set.low=+m[1],s.set.high=+m[2]}
   if(m=r.take('(?:at |with )?'+N+' ?hz'))search?(s.set.low=s.set.high=+m[1]):s.set.freq=+m[1];
  }
  // The earth.
  let named=null;const opening=r.has('open|go to')&&!r.has('earth|model');
  if((!act||act.do==='shoot')&&!opening){
   const p=places.find(q=>r.has(safe(q.words)+(q.words.length<5&&!/^(?:please )?(?:make|build|create|use|load|generate) /.test(part)?'(?= (?:earth|model|basin|structure|walls?|dome))|'+safe(q.words)+'$':'')));
   named=p&&!(tools.some(t=>plain(t)===part)&&p.words!==part);
   if(named&&!earth()){r.take(safe(p.words));const s={do:'earth',kind:p.kind,id:p.id,name:p.name,label:'Build the earth: '+p.name};steps.splice(act?steps.indexOf(act):steps.length,0,s);act||=s}
  }
  if(m=r.take('(?:(?:in|with|under) )?'+N+' ?'+L+' (?:of |deep )?water(?: depth)?|water(?: depth)?(?: (?:of|to|at|=))? ?'+N+' ?'+L)){const v=metres(m[1]??m[3],m[2]??m[4]);if(earth()?.kind==='library')Object.assign(earth(),{water:v,label:'Build the earth: '+earth().name+', '+v+' m of water'});else push({do:'water',value:v,label:'Water depth '+v+' m'});act||={}}
  if(m=r.take(N+' ?'+L+'(?: long| wide)|(?:length|width)(?: (?:of|to|=))? ?'+N+' ?'+L)||(!act||earth()&&named)&&r.take(N+' ?'+L)){const v=metres(m[1]??m[3],m[2]??m[4]);if(earth()?.kind==='library'||!earth()&&parts.some(q=>places.some(p=>p.kind==='library'&&reader(q).has(safe(p.words)))))notes.push('The detailed earths have a length of their own, so '+v/1000+' km is not used.');else number('lx',v,'Length '+v/1000+' km');act||={}}
  if(m=r.take('3d(?: (?:model|earth|volume))?')){if(earth())earth().volume=true,earth().label+=', in 3D';else push({do:'set',id:'dim',value:'3D',label:'Make the model 3D'});act||={}}
  for(const [re,id] of ways)if((!act||act.do==='earth')&&(m=r.take(re))){push({do:'set',id:'modelMethod',value:id,label:'Method: '+methods.find(q=>q[0]===id)[1]});act={};break}
  if(m=r.take('(?:peak )?(?:frequency|wavelet)?(?: (?:of|to|at|=))? ?'+N+' ?hz(?: (?:wavelet|peak))?')){number('freq',+m[1],'Peak frequency '+m[1]+' Hz');act||={}}
  if(m=r.take('(?:no|without|remove(?: the)?) (?:random )?noise')){number('noise',0,'No random noise');act||={}}
  else if(m=r.take(N+' ?(?:%|percent) (?:of )?(?:random )?noise|(?:random )?noise(?: (?:of|to|at|=))? ?'+N+' ?(?:%|percent)?')){const v=+(m[1]??m[2]);number('noise',v,'Random noise '+v+' %');act||={}}
  // Any setting by its name.
  if(!act||!act.do){const k=settings.filter(s=>s.words&&r.has(safe(s.words)+'(?: (?:of|to|at|=))? ?-?\\d+')).sort((a,b)=>b.words.length-a.words.length)[0];if(k){m=r.take(safe(k.words)+'(?: (?:of|to|at|=))? ?(-?\\d+(?:\\.\\d+)?) ?(?:%|percent|km|ms|m/s|m|s|hz|degrees)?');if(m){number(k.id,+m[1],k.name+': '+m[1]);act={}}}}
  // A window by its name.
  if(!act){const bare=part.replace(new RegExp('^(?:please )?(?:open|show|go to|start|run|make|take)(?: me)?(?: (?:the|a|an))? '),''),t=[...tools].sort((a,b)=>b.length-a.length).find(t=>plain(t)===bare||r.has(safe(plain(t))));if(t){r.take(safe(plain(t)));act=push({do:'open',tool:t,label:'Open '+t})}}
  if(!act&&/^(?:please )?(?:generate|run|build|make)(?: (?:the |a )?(?:model|seismic|section|image))?$/.test(part))act=push({do:'run',label:'Generate the seismic'});
  const rest=r.rest.replace(/[,.'+](?!\d)/g,' ').split(/\s+/).filter(w=>w&&!filler.has(w)&&w!=='-'&&w!=='/');if(rest.length)unknown.push(rest.join(' '));else if(!act)unknown.push(part);
 }
 // The earth comes before its settings, and names for the longer steps.
 const at=steps.findIndex(s=>s.do==='earth');if(at>0){const first=steps.findIndex(s=>['set','water'].includes(s.do));if(first>=0&&first<at)steps.splice(first,0,...steps.splice(at,1))}
 const water=steps.find(s=>s.do==='water');if(water&&earth()?.kind==='library'){earth().water=water.value;earth().label+=', '+water.value+' m of water';steps.splice(steps.indexOf(water),1)}
 const km=v=>+(v/1000).toFixed(3)+' km',title={acoustic:'acoustic',density:'acoustic with density',vtiearth:'shale',q:'loss with Q',pressure:'elastic'};
 for(const s of steps){const e=s.set||{},tail=[e.shots&&e.shots+(e.shots>1?' shots':' shot'),e.freq&&e.freq+' Hz',e.low&&(e.low===e.high?e.low+' Hz':e.low+' to '+e.high+' Hz'),e.x!==undefined&&'at '+km(e.x),e.step&&'every '+e.step+' m',e.record&&e.record+' s long',e.rounds&&e.rounds+' steps',e.to&&'the first '+km(e.to),e.down&&'down to '+km(e.down)].filter(Boolean).join(', ');
  if(s.do==='shoot')s.label='Shoot'+(s.volume?' in 3D':'')+(s.over?' over the '+s.over:'')+(s.physics?', '+s.physics:'')+(tail?', '+tail:'');
  if(s.do==='compare'){if(s.physics.length<2)s.physics=[...new Set([...s.physics,...(s.physics.includes('pressure')?['acoustic']:['pressure']),...(s.physics.length?[]:['acoustic'])])];s.label='Compare the inversion with '+s.physics.map(p=>title[p]).join(', ')+' physics'+(s.earths==='all'?', in all ready earths':s.earths.length?', in '+s.earths.map(p=>p.name).join(', '):'')+(tail?', '+tail:'')}
  if(s.do==='stiff')s.label='Seabed stiffness'+(s.beds?' '+s.beds.join(', ')+' m/s':'')+(s.physics.length?', searched with '+s.physics.map(p=>title[p]).join(', ')+' physics':'')+(tail?', '+tail:'');
  if(s.do==='invert'){s.physics=s.physics[0]||'acoustic';s.label='Find the P velocity with '+title[s.physics]+' physics'+(s.make?' from elastic records':'')+(tail?', '+tail:'')}}
 return {steps,unknown,problems,notes};
}
return {parse,plain};
});

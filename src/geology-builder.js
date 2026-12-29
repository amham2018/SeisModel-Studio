// Geology builder: edits the event list as text in #geoHistory, so projects, undo and workers need nothing else.
const geologyEvents=()=>{try{return JSON.parse(val('geoHistory')||'[]');}catch{return [];}};
function geologySummary(){
 const list=geologyEvents(),on=list.filter(a=>a.on!==false),note=$('geoHistoryNote'),blocked=researchGrid?'An imported grid is loaded. Unload it to use this history.':regionalWorkspaceActive?'The regional workspace uses its own horizons. This history applies to the Inspired workspace.':'';
 note.textContent=list.length?(blocked?blocked+' ':'')+on.map(a=>a.name||geologyHistory.types[a.type]?.name).join(' → ')+(on.length<list.length?' ('+(list.length-on.length)+' hidden)':''):blocked||'No events. The layers, preset and faults are used as they are.';
}
{
 const {types,scenarios}=geologyHistory;let list=[],picked=-1,trial=null;
 const survey=()=>({...config(true),importGrid:undefined,regional:undefined}),write=()=>{$('geoHistory').value=list.length?JSON.stringify(list):'';builder.refresh();};
 const el=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n;};
 const depthKeys=['top','base','depth','contact','cap','tip'];
 function paintList(){
  $('geoEvents').replaceChildren(...(list.length?list.map((a,i)=>{
   const act=(text,label,run,off)=>{const b=el('button',{type:'button',textContent:text,title:label,disabled:!!off});b.setAttribute('aria-label',label+' '+(i+1));b.onclick=run;return b;},swap=j=>{[list[i],list[j]]=[list[j],list[i]];picked=j;paintAll();},name=a.name||types[a.type]?.name||a.type;
   const shown=el('input',{type:'checkbox',checked:a.on!==false,title:'Use this event'});shown.setAttribute('aria-label','Use '+name);shown.onchange=()=>{a.on=shown.checked;write();};
   const pick=el('button',{type:'button',className:'geoPick',textContent:(i+1)+'. '+name});pick.onclick=()=>{picked=i;paintAll();};
   const li=el('li',{},shown,pick,act('↑','Make older',()=>swap(i-1),!i),act('↓','Make younger',()=>swap(i+1),i===list.length-1),act('⧉','Duplicate',()=>{list.splice(i+1,0,structuredClone(a));picked=i+1;paintAll();},list.length>=60),act('×','Delete',()=>{list.splice(i,1);picked=Math.min(picked,list.length-1);paintAll();}));li.setAttribute('aria-current',i===picked);return li;
  }):[el('li',{textContent:'No events yet. Add one or choose a scenario.'})]));
 }
 function paintFields(){
  const a=list[picked],t=types[a?.type];$('geoFieldsBox').hidden=!t;if(!t)return;$('geoFieldsTitle').textContent=t.name;$('geoFieldsText').textContent=t.text;const flat=val('dim')==='2D',items=[];
  const name=el('input',{type:'text',maxLength:40,value:a.name||'',placeholder:t.name});name.oninput=()=>{if(name.value.trim())a.name=name.value.trim();else delete a.name;write();};name.onchange=paintList;items.push(el('label',{},'Name',name));
  for(const d of t.fields){
   if(flat&&d.key==='y')continue;
   if(d.key==='vp'&&t.fields.some(q=>q.key==='rho')){const s=el('select',{},new Option('Choose rock…',''),...Object.keys(geologyHistory.rocks).map(r=>new Option(r,r)));s.onchange=()=>{const r=geologyHistory.rocks[s.value];if(!r)return;[a.p.vp,a.p.rho,a.p.vs]=r;write();paintFields();};items.push(el('label',{},'Rock type',s));}
   let input;if(d.options){input=el('select',{},...d.options.map(o=>new Option(o,o)));input.value=a.p[d.key];input.onchange=()=>{a.p[d.key]=input.value;write();};}
   else{input=el('input',{type:'number',min:d.low,max:d.high,step:'any',value:a.p[d.key]});input.oninput=()=>{a.p[d.key]=input.value===''?null:Number(input.value);write();};}
   input.dataset.field=d.key;items.push(el('label',{},d.label,input));
  }
  $('geoFields').replaceChildren(...items);
 }
 const paintAll=()=>{write();paintList();paintFields();};
 // Preview by direct evaluation of points.
 const look=studioLook(()=>view(),{velocity:true,name:'Palette'});studioDisplays.add('#geoView',{name:'Geological model',fields:look.fields});
 function view(error){
  const {ctx,w,h}=studioPlotCanvas($('geoView')),mode=val('geoViewMode'),flat=val('dim')==='2D',css=getComputedStyle($('geoView')),kinds=val('geoViewProperty')==='facies',own=['facies','phi','clay'].includes(val('geoViewProperty')),L=46,T=8,R=kinds?136:62,B=30,W=w-L-R,H=h-T-B;
  for(const o of $('geoViewMode').options)o.disabled=flat&&o.value!=='x';if(flat&&mode!=='x'){$('geoViewMode').value='x';return view(error);}
  $('geoViewAt').parentElement.style.visibility=flat?'hidden':'';ctx.fillStyle=css.getPropertyValue('--panel').trim()||'#fff';ctx.fillRect(0,0,w,h);if(error||W<20){$('geoViewNote').textContent='';return;}
  const from=performance.now(),c=trial,m=geologyHistory.model(c),e=m.e,deep=(e.H*1.12+c.water),key=val('geoViewProperty'),at=num('geoViewAt')/100,fine=own||m.events.some(a=>a.strata)?1:2,nx=Math.min(fine>1?300:700,Math.round(W/fine)),ny=Math.min(fine>1?200:500,Math.round(H/fine)),o={},data=new Float32Array(nx*ny),level=at*(deep-c.water);
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){const u=(i+.5)/nx,v=(j+.5)/ny,x=(mode==='y'?at:u)*e.L,y=(mode==='x'?at:mode==='y'?u:v)*e.W,z=mode==='z'?level:v*deep-c.water;if(z<0){data[j*nx+i]=own?-2:key==='v'?1500:key==='r'?1.03:0;continue;}geologyHistory.trace(m,x,y,z,o);data[j*nx+i]=key==='s'?o.s||o.v/e.vpvs:o[key];}
  let lo=Infinity,hi=-Infinity;for(const v of data){if(own&&v<0)continue;lo=Math.min(lo,v);hi=Math.max(hi,v);}if(lo>hi)[lo,hi]=[0,1];if(hi-lo<1e-6)hi=lo+1;[lo,hi]=look.span(lo,hi);
  const image=new ImageData(nx,ny),pick=look.lut,lut=Array.from({length:256},(_,i)=>pick?pick.slice(3*i,3*i+3):velocityColor(1500+4100*i/255));const facies=geologyHistory.strata.facies,tone=facies.map(a=>[1,3,5].map(i=>parseInt(a.color.slice(i,i+2),16)));for(let i=0;i<data.length;i++){const a=own&&data[i]<0?data[i]===-2?[170,205,226]:[212,214,210]:kinds?tone[data[i]]:lut[Math.round(255*Math.max(0,Math.min(1,(data[i]-lo)/(hi-lo))))];image.data.set([a[0],a[1],a[2],255],4*i);}
  const cv=document.createElement('canvas');cv.width=nx;cv.height=ny;cv.getContext('2d').putImageData(image,0,0);ctx.imageSmoothingEnabled=false;ctx.drawImage(cv,L,T,W,H);
  ctx.fillStyle=css.color;ctx.font='11px system-ui, sans-serif';ctx.textAlign='center';const span=mode==='y'?e.W:e.L,rise=mode==='z'?e.W:deep;for(let i=0;i<=4;i++){ctx.fillText(Math.round(span*i/4),L+W*i/4,h-B+13);ctx.textAlign='right';ctx.fillText(Math.round(rise*i/4),L-5,T+H*i/4+(i?0:8));ctx.textAlign='center';}ctx.fillText(mode==='z'?'Along inline (m) / across inlines (m)':'Distance (m) / depth (m)',L+W/2,h-3);
  if(kinds){const seen=[...new Set(data)].filter(v=>v>=0).sort((a,b)=>a-b);ctx.textAlign='left';[...seen.map(v=>[facies[v].color,facies[v].name]),['#d4d6d2','Other rock']].forEach(([color,name],i)=>{ctx.fillStyle=color;ctx.fillRect(w-R+10,T+4+i*18,11,11);ctx.fillStyle=css.color;ctx.fillText(name,w-R+26,T+13+i*18);});}
  else{for(let j=0;j<H;j++){ctx.fillStyle='rgb('+lut[Math.round(255*(1-j/H))].slice(0,3).join(',')+')';ctx.fillRect(w-R+10,T+j,9,1.5);}ctx.fillStyle=css.color;ctx.textAlign='left';for(let i=0;i<=3;i++){const v=hi-(hi-lo)*i/3;ctx.fillText(key==='r'||key==='phi'||key==='clay'?v.toFixed(2):Math.round(v),w-R+22,T+9+(H-9)*i/3);}}
  $('geoViewLabel').textContent=mode==='z'?'Depth ('+Math.round(level+c.water)+' m)':mode==='x'?'Position across inlines (%)':'Position along inline (%)';
  $('geoViewNote').textContent=list.filter(a=>a.on!==false).length+' active events.'+(own&&!m.events.some(a=>a.strata)?' Add an event from Simulated deposition to see its facies.':'')+' Preview drawn in '+Math.round(performance.now()-from)+' ms.';
 }
 const builder=setupWindow('geologyBuilder',{paint:view,check:()=>{trial=survey();geologyHistory.read({...trial,geoHistory:val('geoHistory')||'[]'});trial.geoHistory=val('geoHistory')||'[]';},reset:()=>{list=[];picked=-1;paintAll();}});
 const start=()=>{list=geologyEvents();picked=list.length-1;$('geoScenario').value='';builder.open();paintList();paintFields();};
 $('geologyOpen').onclick=start;
 // The list of events, and the window opened at one of them.
 window.studioGeology={list:geologyEvents,open:i=>{start();if(list[i]){picked=i;paintList();paintFields();$('geoEvents').children[i].scrollIntoView({block:'nearest'});}}};
 for(const group of new Set(Object.values(types).map(t=>t.group))){const g=el('optgroup',{label:group});for(const t of Object.values(types))if(t.group===group&&!t.data)g.append(new Option(t.name,t.id));$('geoType').append(g);}
 const about=()=>{$('geoTypeText').textContent=types[val('geoType')].text;};$('geoType').onchange=about;about();
 $('geoAddEvent').onclick=()=>{if(list.length>=60)return;let c;try{c=survey();}catch(e){$('geologyBuilder').querySelector('.setupError').textContent=e.message;return;}list.splice(picked+1,0,geologyHistory.create(val('geoType'),c));picked++;paintAll();$('geoEvents').children[picked].scrollIntoView({block:'nearest'});};
 for(const id of ['geoScenario','geoQuick'])for(const name of Object.keys(scenarios))$(id).add(new Option(name,name));
 $('geoScenario').onchange=()=>{const name=val('geoScenario');if(!name)return;list=geologyHistory.scenario(name,survey());picked=list.length-1;paintAll();};
 // Quick start in the panel, without the window.
 $('geoQuick').addEventListener('change',e=>{e.stopPropagation();const name=val('geoQuick');if(!name)return;try{$('geoHistory').value=JSON.stringify(geologyHistory.scenario(name,survey()));setupChanged($('geoHistory'));}catch(error){$('geoHistoryNote').textContent=error.message;}$('geoQuick').value='';});
 $('geoQuick').addEventListener('input',e=>e.stopPropagation());
 $('geoClear').onclick=()=>{if(!val('geoHistory'))return;$('geoHistory').value='';setupChanged($('geoHistory'));};
 let drag=null;const view2=$('geoView');
 view2.addEventListener('pointerdown',e=>{const a=list[picked];if(!a)return;view2.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,p:{...a.p},a};});
 view2.addEventListener('pointermove',e=>{if(!drag)return;const {a,p}=drag,mode=val('geoViewMode'),scale=view2.getBoundingClientRect(),u=100*(e.clientX-drag.x)/(scale.width-108),v=(e.clientY-drag.y)/(scale.height-38),t=types[a.type],fit=(k,value)=>{const d=t.fields.find(f=>f.key===k);if(d&&!d.options)a.p[k]=Math.max(d.low,Math.min(d.high,Math.round(value*10)/10));};
  fit(mode==='y'?'y':'x',p[mode==='y'?'y':'x']+u);if(mode==='z')fit('y',p.y+100*v);else{const d=v*(geologyHistory.scene(trial).H*1.12+trial.water),keys=depthKeys.filter(k=>k in p&&!(k==='cap'&&(a.type==='diapir'||!p.cap))&&!(k==='base'&&a.type==='pressure'&&!p.base));if(keys.every(k=>{const f=t.fields.find(f=>f.key===k);return p[k]+d>=f.low&&p[k]+d<=f.high;}))for(const k of keys)fit(k,Math.round(p[k]+d));}
  write();for(const n of $('geoFields').querySelectorAll('[data-field]'))n.value=a.p[n.dataset.field];});
 for(const k of ['pointerup','pointercancel'])view2.addEventListener(k,()=>{drag=null;});
 document.addEventListener('change',()=>queueMicrotask(geologySummary));document.addEventListener('studio-draw',geologySummary);geologySummary();
}

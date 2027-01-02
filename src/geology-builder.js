// Geology builder: edits the event list as text in #geoHistory, so projects, undo and workers need nothing else.
const geologyEvents=()=>{try{return JSON.parse(val('geoHistory')||'[]');}catch{return [];}};
function geologySummary(){
 const list=geologyEvents(),on=list.filter(a=>a.on!==false),note=$('geoHistoryNote'),blocked=researchGrid?'An imported grid is loaded. Unload it to use this history.':regionalWorkspaceActive?'The regional workspace uses its own horizons. This history applies to the Inspired workspace.':'';
 note.textContent=list.length?(blocked?blocked+' ':'')+on.map(a=>a.name||geologyHistory.types[a.type]?.name).join(' → ')+(on.length<list.length?' ('+(list.length-on.length)+' hidden)':''):blocked||'No events. The layers, preset and faults are used as they are.';
}
{
 const {types,scenarios}=geologyHistory;let list=[],picked=-1,trial=null,traps=null,trapKey='',when=null,shown=null,playing=0,later=0;
 const survey=()=>({...config(true),importGrid:undefined,regional:undefined}),write=()=>{$('geoHistory').value=list.length?JSON.stringify(list):'';when=null;builder.refresh();};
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
 // The history up to a moment: null is the present.
 const active=()=>list.map((a,i)=>a.on===false?-1:i).filter(i=>i>=0),upTo=c=>when===null?c:{...c,geoHistory:JSON.stringify(list.slice(0,when?active()[when-1]+1:0))};
 const paintAll=()=>{write();paintList();paintFields();};
 // Preview by direct evaluation of points.
 const look=studioLook(()=>view(),{velocity:true,name:'Palette'});studioDisplays.add('#geoView',{name:'Geological model',fields:look.fields});
 // The model of the settings on view, in space. A click selects the event that made the rock.
 let space=null;
 function inSpace(error){
  $('geoViewAt').parentElement.style.visibility='hidden';if(error)return;if(!space){space=studioEarthScene.create({name:'geology',title:'Geological model in 3D',small:true,pick:f=>{const c=space.state.source.c,m=geologyHistory.model(c),z=f.depth-c.water,o=z>0?geologyHistory.trace(m,f.x*c.dx,f.y*c.dy,z,{}):{event:-1},i=o.event>=0?active()[o.event]:-1;if(i>=0&&i!==picked){picked=i;paintList();paintFields();$('geoEvents').children[i].scrollIntoView({block:'nearest'});}$('geoUnder').textContent=i>=0?(i+1)+'. '+o.name:'';}});$('geoSpace').append(space.host);}
  const c={...upTo(trial),domain:'Depth'},key=[c.geoHistory,JSON.stringify(c.layers),c.nx,c.ny,c.dx,c.dy,c.water].join('|');if(key!==spaceKey){spaceKey=key;c.maxDepth=geologyHistory.model(c).e.H*1.12+c.water;const fill={v:'velocity',r:'density',s:'shear'}[val('geoViewProperty')]||'velocity';space.show({c,arr:null,peak:1});if(space.state.fill!==fill)space.set('fill',fill);}
  $('geoViewNote').textContent=active().length+' active events. Drag to turn the model, wheel to zoom, click a rock to select its event.';
 }
 let spaceKey='';
 function view(error){
  const solid=val('geoViewMode')==='b';$('geoSpace').hidden=!solid;$('geoView').hidden=solid;if(!solid)spaceKey='';
  const {ctx,w,h}=studioPlotCanvas($('geoView')),mode=val('geoViewMode'),flat=val('dim')==='2D',css=getComputedStyle($('geoView')),kinds=val('geoViewProperty')==='facies',own=['facies','phi','clay'].includes(val('geoViewProperty')),L=46,T=8,R=kinds?136:62,B=30,W=w-L-R,H=h-T-B;
  for(const o of $('geoViewMode').options)o.disabled=flat&&!['x','b'].includes(o.value);if(flat&&!['x','b'].includes(mode)){$('geoViewMode').value='x';return view(error);}
  const n=active().length,old=when!==null&&when<n;$('geoWhen').max=n;$('geoWhen').value=old?when:n;$('geoWhenText').textContent=!n?'No events':old?when?'After '+when+'. '+(list[active()[when-1]].name||types[list[active()[when-1]].type].name):'Before the first event':'Today';$('geoPlay').disabled=!n;
  if(traps&&!sameBeds()){traps=null;$('geoTrapList').replaceChildren();$('geoTrapNote').textContent='The beds changed. Find traps again.';}
  shown=null;clearTimeout(later);if(!error&&!drag&&!playing)later=setTimeout(paintChecks,350);
  if(solid)return inSpace(error);$('geoViewAt').parentElement.style.visibility=flat?'hidden':'';ctx.fillStyle=css.getPropertyValue('--panel').trim()||'#fff';ctx.fillRect(0,0,w,h);if(error||W<20){$('geoViewNote').textContent='';return;}
  const from=performance.now(),c=upTo(trial),m=geologyHistory.model(c),e=m.e,deep=(e.H*1.12+c.water),key=val('geoViewProperty'),at=num('geoViewAt')/100,fine=own||m.events.some(a=>a.strata)?1:2,nx=Math.min(fine>1?300:700,Math.round(W/fine)),ny=Math.min(fine>1?200:500,Math.round(H/fine)),o={},data=new Float32Array(nx*ny),level=at*(deep-c.water);
  if(mode==='m')return trapMap(ctx,w,h,e,css);
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){const u=(i+.5)/nx,v=(j+.5)/ny,x=(mode==='y'?at:u)*e.L,y=(mode==='x'?at:mode==='y'?u:v)*e.W,z=mode==='z'?level:v*deep-c.water;if(z<0){data[j*nx+i]=own?-2:key==='v'?1500:key==='r'?1.03:0;continue;}geologyHistory.trace(m,x,y,z,o);data[j*nx+i]=key==='s'?o.s||e.shear(o.v):o[key];}
  let lo=Infinity,hi=-Infinity;for(const v of data){if(own&&v<0)continue;lo=Math.min(lo,v);hi=Math.max(hi,v);}if(lo>hi)[lo,hi]=[0,1];if(hi-lo<1e-6)hi=lo+1;[lo,hi]=look.span(lo,hi);
  const image=new ImageData(nx,ny),pick=look.lut,lut=Array.from({length:256},(_,i)=>pick?pick.slice(3*i,3*i+3):velocityColor(1500+4100*i/255));const facies=geologyHistory.strata.facies,tone=facies.map(a=>[1,3,5].map(i=>parseInt(a.color.slice(i,i+2),16)));for(let i=0;i<data.length;i++){const a=own&&data[i]<0?data[i]===-2?[170,205,226]:[212,214,210]:kinds?tone[data[i]]:lut[Math.round(255*Math.max(0,Math.min(1,(data[i]-lo)/(hi-lo))))];image.data.set([a[0],a[1],a[2],255],4*i);}
  const cv=document.createElement('canvas');cv.width=nx;cv.height=ny;cv.getContext('2d').putImageData(image,0,0);ctx.imageSmoothingEnabled=false;ctx.drawImage(cv,L,T,W,H);shown={L,T,W,H,mode,at,deep,e,m,level};if(traps&&!old&&mode!=='z')drawTraps(ctx,shown);
  ctx.fillStyle=css.color;ctx.font='10.5px system-ui, sans-serif';ctx.textAlign='center';const span=mode==='y'?e.W:e.L,rise=mode==='z'?e.W:deep;for(let i=0;i<=4;i++){ctx.fillText(Math.round(span*i/4),L+W*i/4,h-B+13);ctx.textAlign='right';ctx.fillText(Math.round(rise*i/4),L-5,T+H*i/4+(i?0:8));ctx.textAlign='center';}ctx.fillText(mode==='z'?'Along inline (m) / across inlines (m)':'Distance (m) / depth (m)',L+W/2,h-3);
  if(kinds){const seen=[...new Set(data)].filter(v=>v>=0).sort((a,b)=>a-b);ctx.textAlign='left';[...seen.map(v=>[facies[v].color,facies[v].name]),['#d4d6d2','Other rock']].forEach(([color,name],i)=>{ctx.fillStyle=color;ctx.fillRect(w-R+10,T+4+i*18,11,11);ctx.fillStyle=css.color;ctx.fillText(name,w-R+26,T+13+i*18);});}
  else{for(let j=0;j<H;j++){ctx.fillStyle='rgb('+lut[Math.round(255*(1-j/H))].slice(0,3).join(',')+')';ctx.fillRect(w-R+10,T+j,9,1.5);}ctx.fillStyle=css.color;ctx.textAlign='left';for(let i=0;i<=3;i++){const v=hi-(hi-lo)*i/3;ctx.fillText(key==='r'||key==='phi'||key==='clay'?v.toFixed(2):Math.round(v),w-R+22,T+9+(H-9)*i/3);}}
  $('geoViewLabel').textContent=mode==='z'?'Depth ('+Math.round(level+c.water)+' m)':mode==='x'?'Position across inlines (%)':'Position along inline (%)';
  $('geoViewNote').textContent=list.filter(a=>a.on!==false).length+' active events.'+(own&&!m.events.some(a=>a.strata)?' Add an event from Simulated deposition to see its facies.':'')+' Preview drawn in '+Math.round(performance.now()-from)+' ms.';
 }
 // ── Traps ──
 // Fluids and rock changes leave the beds in place, so the traps stay valid when they are added.
 const bedsOf=()=>JSON.stringify(list.filter(a=>a.on!==false&&types[a.type]?.group!=='Fluids & rock properties').map(a=>[a.type,a.p]))+['geoTrapRocks','geoTrapLayer','geoTrapLast','geoTrapFaults'].map(val).join(),sameBeds=()=>trapKey===bedsOf(),km=v=>v>=1e6?(v/1e6).toFixed(2)+' km²':Math.round(v)+' m²';
 const depthOf=v=>Math.round(v+trial.water);
 const layerNames=()=>{let c;try{c=survey();}catch{return;}const at=c.layers.map(a=>a[0]),n=at.length+1,mid=at.reduce((b,z,i)=>Math.abs(z-.45*at.at(-1))<Math.abs(at[b]-.45*at.at(-1))?i:b,0)+2;for(const id of ['geoTrapLayer','geoTrapLast']){const was=Number(val(id));$(id).replaceChildren(...Array.from({length:n},(_,i)=>new Option((i+1)+(i?' (from '+Math.round(at[i-1]+c.water)+' m)':' (from the seabed)'),i+1)));$(id).value=was>=1&&was<=n?was:mid;}};
 $('geoTrapLayer').addEventListener('change',()=>{$('geoTrapLast').value=val('geoTrapLayer');});
 function findTraps(){
  $('geoTrapNote').textContent='Finding traps…';$('geoTrapList').replaceChildren();
  setTimeout(()=>{
   const n=k=>Math.max(1,Math.round(num(k)||1)),flat=val('dim')==='2D';try{trial=survey();trial.geoHistory=val('geoHistory')||'[]';traps=geologyTools.traps(trial,{rocks:val('geoTrapRocks'),layer:n('geoTrapLayer'),last:Math.max(n('geoTrapLayer'),n('geoTrapLast')),faults:val('geoTrapFaults')},2000);}catch(e){traps=null;$('geoTrapNote').textContent=e.message;return;}
   trapKey=bedsOf();const found=traps.list.slice(0,8);$('geoTrapNote').textContent=!traps.top.some(v=>!isNaN(v))?(val('geoTrapRocks')==='Layers'?'This layer is not in the model.':'There are no simulated deposits. Add one from Simulated deposition.'):found.length?traps.list.length+(traps.list.length===1?' trap':' traps')+', green in the '+(flat?'section.':'section and on the reservoir depth map.'):'The reservoir does not close anywhere inside the survey.';
   $('geoTrapList').replaceChildren(...found.map((t,i)=>{const b=el('button',{type:'button',textContent:'Fill'});b.setAttribute('aria-label','Fill trap '+(i+1));b.onclick=()=>fillTrap(t);return el('li',{},el('span',{textContent:'Crest '+depthOf(t.crest)+' m, spill '+depthOf(t.spill)+' m, column '+Math.round(t.height)+' m, '+(flat?Math.round(t.area)+' m wide':km(t.area))}),b);}));
   builder.refresh();
  },30);
 }
 function fillTrap(t){
  if(list.length>=60)return;const fluid=val('geoTrapFluid'),share=Math.max(1,Math.min(100,num('geoTrapShare')||100)),q=geologyTools.fill(trial,traps,t,{fluid:fluid==='Both'?'Gas':fluid,share,cap:fluid==='Both'?40:0});
  // An earlier fluid in the same rock and place is replaced.
  const e=geologyHistory.scene(trial),far=p=>Math.hypot((p.x-q.p.x)/100*e.L,(p.y-q.p.y)/100*e.W);list=list.filter(a=>!(a.type==='fluid'&&a.p.rocks===q.p.rocks&&(q.p.rocks!=='Layers'||a.p.layer<=q.p.last&&a.p.last>=q.p.layer)&&(!a.p.radius||far(a.p)<Math.max(a.p.radius,q.p.radius))));list.push(q);picked=list.length-1;paintAll();
 }
 const inTrap=()=>{const a=new Float64Array(traps.w*traps.h).fill(NaN);for(const t of [...traps.list].reverse())for(const i of t.cells)a[i]=t.spill;return a;};
 function drawTraps(ctx,{L,T,W,H,mode,at,deep,e}){
  const a=inTrap(),{X,Y,w,h,top,base}=traps,c=trial,Z=z=>T+H*(z+c.water)/deep,near=(l,v)=>l.reduce((b,q,i)=>Math.abs(q-v)<Math.abs(l[b]-v)?i:b,0),side=mode==='y',row=side?near(X,at*(c.nx-1)):near(Y,at*(c.ny-1)),n=side?h:w,pos=i=>L+W*(side?Y[i]/Math.max(1,c.ny-1):X[i]/(c.nx-1));
  ctx.save();ctx.beginPath();ctx.rect(L,T,W,H);ctx.clip();for(let i=0;i<n;i++){const k=side?i*w+row:row*w+i;if(isNaN(top[k]))continue;const x0=i?(pos(i-1)+pos(i))/2:pos(i),x1=i<n-1?(pos(i+1)+pos(i))/2:pos(i);if(a[k]>top[k]){ctx.fillStyle='rgba(20,170,80,.62)';ctx.fillRect(x0,Z(top[k]),x1-x0+.5,Math.max(1.5,Z(Math.min(base[k],a[k]))-Z(top[k])));}ctx.fillStyle='#111';ctx.fillRect(x0,Z(top[k])-.6,x1-x0+.5,1.2);}ctx.restore();
 }
 function trapMap(ctx,w,h,e,css){
  const L=46,T=8,R=62,B=30,W=w-L-R,H=h-T-B;$('geoViewAt').parentElement.style.visibility='hidden';if(!traps){ctx.fillStyle=css.color;ctx.font='11.5px system-ui, sans-serif';ctx.textAlign='center';ctx.fillText('Press Find traps to map the reservoir.',w/2,h/2);$('geoViewNote').textContent='';return;}
  const {top,X,Y}=traps,a=inTrap(),near=(l,v)=>{let b=0;while(b<l.length-1&&Math.abs(l[b+1]-v)<=Math.abs(l[b]-v))b++;return b;},pick=look.lut,lut=Array.from({length:256},(_,i)=>pick?[...pick.slice(3*i,3*i+3)]:[245-.72*i,246-.71*i,248-.68*i]);let lo=Infinity,hi=-Infinity;for(const v of top)if(!isNaN(v)){lo=Math.min(lo,v);hi=Math.max(hi,v);}if(!(hi>lo))hi=lo+1;
  const nx=Math.round(W),ny=Math.round(H),cols=Array.from({length:nx},(_,i)=>near(X,(i+.5)/nx*(trial.nx-1))),rows=Array.from({length:ny},(_,j)=>near(Y,(j+.5)/ny*(trial.ny-1))),image=new ImageData(nx,ny),id=(i,j)=>rows[j]*traps.w+cols[i],shut=k=>a[k]>top[k],band=k=>Math.floor((top[k]-lo)/(hi-lo)*12);
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const k=id(i,j),p=4*(j*nx+i);let q=isNaN(top[k])?[212,214,210]:lut[Math.round(255*(top[k]-lo)/(hi-lo))];const l=i?id(i-1,j):k,u=j?id(i,j-1):k;if(!isNaN(top[k])){if(shut(k)!==shut(l)||shut(k)!==shut(u))q=[10,120,50];else{if(shut(k))q=[.45*q[0]+.55*30,.45*q[1]+.55*190,.45*q[2]+.55*90];if(band(k)!==band(l)||band(k)!==band(u))q=[.55*q[0],.55*q[1],.55*q[2]];}}image.data.set([q[0],q[1],q[2],255],p);}
  const cv=document.createElement('canvas');cv.width=nx;cv.height=ny;cv.getContext('2d').putImageData(image,0,0);ctx.drawImage(cv,L,T,W,H);ctx.fillStyle=css.color;ctx.font='10.5px system-ui, sans-serif';for(let i=0;i<=4;i++){ctx.textAlign='center';ctx.fillText(Math.round(e.L*i/4),L+W*i/4,h-B+13);ctx.textAlign='right';ctx.fillText(Math.round(e.W*i/4),L-5,T+H*i/4+(i?0:8));}ctx.textAlign='center';ctx.fillText('Along inline (m) / across inlines (m)',L+W/2,h-3);
  for(let j=0;j<H;j++){ctx.fillStyle='rgb('+lut[Math.round(255*j/H)].slice(0,3).join(',')+')';ctx.fillRect(w-R+10,T+j,9,1.5);}ctx.fillStyle=css.color;ctx.textAlign='left';for(let i=0;i<=3;i++)ctx.fillText(depthOf(lo+(hi-lo)*i/3),w-R+22,T+9+(H-9)*i/3);$('geoViewNote').textContent='Depth of the reservoir top (m). Traps are green.';
 }
 // ── Checks ──
 function paintChecks(){
  if(!$('geologyBuilder').open||playing)return;let found=[];try{if(list.length)found=geologyTools.checks({...trial,geoHistory:val('geoHistory')||'[]'});}catch{}found.sort((a,b)=>(a.ok===false?0:a.ok===null?1:2)-(b.ok===false?0:b.ok===null?1:2));$('geoChecks').hidden=!found.length;
  $('geoChecksList').replaceChildren(...found.map(q=>{const li=el('li',{className:q.ok===false?'warn':q.ok?'good':'note'},el('span',{textContent:q.text}));if(q.label){const b=el('button',{type:'button',textContent:q.label});b.onclick=()=>{if(q.fix==='traps'){const p=list[q.at].p;$('geoTrapRocks').value=p.rocks;$('geoTrapLayer').value=p.layer;$('geoTrapLast').value=p.last;findTraps();$('geoTraps').scrollIntoView({block:'nearest'});}else{list=q.fix(list);picked=Math.min(q.at,list.length-1);paintAll();}};li.append(b);}return li;}));
 }
 // ── History, step by step ──
 const stop=()=>{clearTimeout(playing);playing=0;$('geoPlay').textContent='Play history';};
 const play=()=>{const n=active().length;when=when===null||when>=n?0:when+1;if(when>=n){when=null;stop();}else playing=setTimeout(play,900);view(false);if(playing)$('geoPlay').textContent='Stop';};
 // What lies under the pointer.
 const under=ev=>{
  if(!shown||!shown.m)return null;const {L,T,W,H,mode,at,deep,e,m,level}=shown,r=view2.getBoundingClientRect(),u=((ev.clientX-r.left)*view2.clientWidth/r.width-L)/W,v=((ev.clientY-r.top)*view2.clientHeight/r.height-T)/H;if(u<0||u>1||v<0||v>1)return null;
  const x=(mode==='y'?at:u)*e.L,y=(mode==='x'?at:mode==='y'?u:v)*e.W,z=mode==='z'?level:v*deep-trial.water;if(z<0)return {text:'Water'};const o=geologyHistory.trace(m,x,y,z,{}),i=o.event>=0?active()[o.event]:-1,what=o.facies>=0?geologyHistory.strata.facies[o.facies].name+' of ':'';
  return {i,text:Math.round(mode==='y'?y:x)+' m, depth '+Math.round(z+trial.water)+' m: '+(i>=0?what+(i+1)+'. '+o.name:'layer '+(o.k+2))+'. Vp '+Math.round(o.v)+', Vs '+Math.round(o.s||e.shear(o.v))+' m/s, density '+o.r.toFixed(2)+(o.phi>0?', porosity '+Math.round(100*o.phi)+'%':'')};};
 const builder=setupWindow('geologyBuilder',{paint:view,check:()=>{trial=survey();geologyHistory.read({...trial,geoHistory:val('geoHistory')||'[]'});trial.geoHistory=val('geoHistory')||'[]';},reset:()=>{list=[];picked=-1;paintAll();}});
 $('geologyBuilder').addEventListener('close',()=>{stop();clearTimeout(later);});
 const start=()=>{list=geologyEvents();picked=list.length-1;when=null;traps=null;stop();layerNames();$('geoTrapList').replaceChildren();$('geoTrapNote').textContent='';$('geoUnder').textContent='';$('geoChecks').hidden=true;$('geoScenario').value='';builder.open();paintList();paintFields();};
 $('geologyOpen').onclick=start;
 // The list of events, and the window opened at one of them.
 window.studioGeology={list:geologyEvents,open:i=>{start();if(list[i]){picked=i;paintList();paintFields();$('geoEvents').children[i].scrollIntoView({block:'nearest'});}}};
 for(const group of new Set(Object.values(types).map(t=>t.group))){const g=el('optgroup',{label:group});for(const t of Object.values(types))if(t.group===group&&!t.data)g.append(new Option(t.name,t.id));$('geoType').append(g);}
 const about=()=>{$('geoTypeText').textContent=types[val('geoType')].text;};$('geoType').onchange=about;about();
 $('geoAddEvent').onclick=()=>{if(list.length>=60)return;let c;try{c=survey();}catch(e){$('geologyBuilder').querySelector('.setupError').textContent=e.message;return;}list.splice(picked+1,0,geologyHistory.create(val('geoType'),c));picked++;paintAll();$('geoEvents').children[picked].scrollIntoView({block:'nearest'});};
 for(const id of ['geoScenario','geoQuick'])for(const name of Object.keys(scenarios))$(id).add(new Option(name,name));
 $('geoScenario').onchange=()=>{const name=val('geoScenario');if(!name)return;list=geologyHistory.scenario(name,survey());picked=list.length-1;paintAll();};
 $('geoVary').onclick=()=>{if(!list.length){$('geoTrapNote').textContent='';$('geologyBuilder').querySelector('.setupError').textContent='Add an event or choose a scenario first.';return;}list=geologyTools.vary(survey(),list,25);paintAll();};
 $('geoTrapFind').onclick=findTraps;$('geoPlay').onclick=()=>{if(playing){stop();return;}when=null;play();};
 $('geoWhen').addEventListener('input',()=>{stop();const n=active().length,v=num('geoWhen');when=v>=n?null:v;});
 // Quick start in the panel, without the window.
 $('geoQuick').addEventListener('change',e=>{e.stopPropagation();const name=val('geoQuick');if(!name)return;try{$('geoHistory').value=JSON.stringify(geologyHistory.scenario(name,survey()));setupChanged($('geoHistory'));}catch(error){$('geoHistoryNote').textContent=error.message;}$('geoQuick').value='';});
 $('geoQuick').addEventListener('input',e=>e.stopPropagation());
 $('geoClear').onclick=()=>{if(!val('geoHistory'))return;$('geoHistory').value='';setupChanged($('geoHistory'));};
 let drag=null;const view2=$('geoView');
 view2.addEventListener('pointermove',e=>{const q=under(e);$('geoUnder').textContent=q?q.text:'';view2.style.cursor=q?.i>=0?'pointer':'';});view2.addEventListener('pointerleave',()=>{$('geoUnder').textContent='';});
 view2.addEventListener('pointerup',e=>{if(e.button||drag&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>3)return;const q=under(e);if(q?.i>=0&&q.i!==picked){picked=q.i;paintList();paintFields();$('geoEvents').children[picked].scrollIntoView({block:'nearest'});}});
 view2.addEventListener('pointerdown',e=>{const a=list[picked];if(!a||e.button||when!==null||val('geoViewMode')==='m')return;view2.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,p:{...a.p},a};});
 view2.addEventListener('pointermove',e=>{if(!drag||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<=3&&!drag.moved)return;drag.moved=true;const {a,p}=drag,mode=val('geoViewMode'),scale=view2.getBoundingClientRect(),u=100*(e.clientX-drag.x)/(scale.width-108),v=(e.clientY-drag.y)/(scale.height-38),t=types[a.type],fit=(k,value)=>{const d=t.fields.find(f=>f.key===k);if(d&&!d.options)a.p[k]=Math.max(d.low,Math.min(d.high,Math.round(value*10)/10));};
  fit(mode==='y'?'y':'x',p[mode==='y'?'y':'x']+u);if(mode==='z')fit('y',p.y+100*v);else{const d=v*(geologyHistory.scene(trial).H*1.12+trial.water),keys=depthKeys.filter(k=>k in p&&!(k==='cap'&&(a.type==='diapir'||!p.cap))&&!(k==='base'&&a.type==='pressure'&&!p.base));if(keys.every(k=>{const f=t.fields.find(f=>f.key===k);return p[k]+d>=f.low&&p[k]+d<=f.high;}))for(const k of keys)fit(k,Math.round(p[k]+d));}
  write();for(const n of $('geoFields').querySelectorAll('[data-field]'))n.value=a.p[n.dataset.field];});
 for(const k of ['pointerup','pointercancel'])view2.addEventListener(k,()=>{if(drag?.moved){drag=null;builder.refresh();}drag=null;});
 document.addEventListener('change',()=>queueMicrotask(geologySummary));document.addEventListener('studio-draw',geologySummary);geologySummary();
}

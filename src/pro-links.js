/* Links between the views and the tools: one point shown everywhere, features added where the pointer is,
   and results that say when the model has changed after them. */
const linkState={at:null,moved:false},linkLayers=[[earth,overlay(earth)],[seismic,overlay(seismic)]],pointCard=make('div',{id:'pointCard',hidden:true});
for(const [,s] of linkLayers)s.setAttribute('class','pro-pick pro-point');
pointCard.setAttribute('role','region');pointCard.setAttribute('aria-label','What is here');document.body.append(pointCard);
let linkTimes=null;
const timesAt=(x,y)=>{const key=x+','+y;if(linkTimes?.D!==D)linkTimes={D,map:new Map()};let m=linkTimes.map.get(key);if(!m){if(linkTimes.map.size>400)linkTimes.map.clear();linkTimes.map.set(key,m=studioWellTie.modelTime(D.c,x,y))}return m};
// Depth of a point on a time section, through the velocities of its own column.
const depthAt=at=>{if(at.z!==null&&at.z!==undefined)return at.z;const m=timesAt(at.x,at.y);return wellTie.lerp(m.t,m.z,Math.min(m.t.at(-1),at.j*verticalStep(D.c)))};
const historyOn=c=>!c.importGrid&&!c.regional&&!!c.geoHistory&&geologyHistory.on(c);
/* Rock, bed and reflection at one point. */
function factsAt({x,y,z}){
 const c=D.c,column=c.importGrid?{x,y}:earthColumn(c,x,y),q=k=>earthProperty(k,c,column,z),m=timesAt(x,y),f={x,y,z,vp:q('velocity'),vs:q('shear'),rho:q('density'),ms:wellTie.lerp(m.z,m.t,z),layer:-1,event:-1,top:null,base:null,name:'',from:''};
 if(c.importGrid){f.name='Imported grid';return f}
 if(z<(column.water??c.water)){f.name='Sea water';f.water=true;return f}
 let k=-1;while(k+1<column.bounds.length&&z>=column.bounds[k+1])k++;f.layer=k;f.top=k<0?column.water??c.water:column.bounds[k];f.base=column.bounds[k+1]??null;f.name=k<0?'Sediment below the seabed':'Layer '+(k+1);
 if(column.history){
  const a=geologyHistory.material(column.history,z),w=column.history.water;f.top=w+a.top;f.base=a.base>1e8?null:w+a.base;
  if(a.facies>=0){f.name=geologyHistory.strata.facies[a.facies].name;f.facies=a.facies;f.phi=a.phi;f.clay=a.clay}else if(a.k===-2)f.name=a.name||'Rock of an event';
  if(a.k===-2){f.from=a.name;f.layer=-1;f.event=studioGeology.list().findLastIndex(e=>e.on!==false&&(e.name||geologyHistory.types[e.type]?.name)===a.name)}
 }
 for(const b of column.bodies||[])if(!b.history&&z>=b.top&&z<b.base){f.name=b.owner?.name||b.owner?.label||'Body';f.top=b.top;f.base=b.base;f.body=true}
 // Reflection at the top of the bed, and the thickness at which its two reflections merge.
 if(f.top>(column.water??c.water)+.5){const [v,r]=earthMaterial(c,column,f.top-.05),[v2,r2]=earthMaterial(c,column,f.top+.05);f.rc=(v2*r2-v*r)/(v2*r2+v*r)}
 if(c.freq>0)f.tuning=f.vp/4/c.freq;
 return f;
}
const show3=(v,d=3)=>Number(v.toPrecision(d)).toLocaleString('en');
// near: true or an event places the card; without it the card stays where it is.
function showPoint(at,near){
 if(!D||!at)return;const c=D.c;linkState.at={x:clamp(at.x,c.nx-1),y:clamp(at.y,c.ny-1),z:Math.max(0,Math.min(c.maxDepth,depthAt(at)))};
 pointCard.hidden=false;fillPoint();drawPoint();if(near&&!linkState.moved)placeCard();
 wellAt=linkState.at.x/Math.max(1,c.nx-1);hover=null;queueLog();
}
function hidePoint(){linkState.at=null;linkState.moved=false;pointCard.hidden=true;drawPoint()}
function placeCard(){
 // The right side of the sections, or the first place where the card hides neither mark.
 const area=(designOn==='block'&&blockView==='block'?dsBlock:one('#workspace>article')).getBoundingClientRect(),r=pointCard.getBoundingClientRect(),top=Math.max(6,Math.min(innerHeight-r.height-40,area.top+42)),marks=linkLayers.map(([,s])=>s.querySelector('circle')?.getBoundingClientRect()).filter(q=>q?.width);
 if(designOn==='block'&&blockAt.mark)marks.push(new DOMRect(blockAt.mark[0]+area.left,blockAt.mark[1]+area.top,1,1));
 const spots=[area.right-r.width-8,area.left+8,area.left+area.width/2-r.width/2,area.left+area.width*.72-r.width,area.left+area.width*.3],free=x=>marks.every(q=>q.right<x-14||q.left>x+r.width+14||q.bottom<top-14||q.top>top+r.height+14);
 studioWindows.place(pointCard,{left:Math.max(6,Math.min(innerWidth-r.width-6,spots.find(free)??spots[0]))+'px',top:top+'px'});
}
function fillPoint(){
 if(!linkState.at)return;const c=D.c,f=factsAt(linkState.at),p=linkState.at;linkState.facts=f;
 const rows=[['Depth',Math.round(p.z)+' m'],['Two-way time',Math.round(f.ms)+' ms'],['Vp',Math.round(f.vp).toLocaleString('en')+' m/s'],['Vs',Math.round(f.vs).toLocaleString('en')+' m/s'],['Density',f.rho.toFixed(2)+' g/cm³']];
 if(f.phi>=0)rows.push(['Porosity',Math.round(100*f.phi)+'%'],['Clay',Math.round(100*f.clay)+'%']);
 const thick=f.base!==null&&f.top!==null?f.base-f.top:null;if(thick!==null&&!f.water)rows.push(['Bed thickness',show3(thick)+' m']);
 if(f.rc!==undefined)rows.push(['Reflection at its top',(f.rc<0?'−':'+')+Math.abs(f.rc).toFixed(3)]);
 const table=make('dl');for(const [a,b] of rows)table.append(make('dt',{textContent:a}),make('dd',{textContent:b}));
 const close=make('button',{type:'button',innerHTML:icon('close'),onclick:hidePoint,className:'pt-close',title:'Close'});close.setAttribute('aria-label','Close');
 const from=f.from&&f.from!==f.name?'Made by '+f.from:(c.ny>1?'Inline '+(c.il+p.y*c.step)+', crossline ':'Crossline ')+(c.xl+p.x*c.step);
 const head=make('div',{className:'pt-head'},make('strong',{textContent:f.name}),close);
 const act=(label,ic,run)=>{const b=make('button',{type:'button',innerHTML:icon(ic),onclick:run},make('span',{textContent:label}));return b},acts=make('div',{className:'pt-acts'});
 for(const [label,ic,run] of pointActions(p,f))acts.append(act(label,ic,run));
 const words=[];if(thick!==null&&f.tuning&&!f.water&&!f.body)words.push(thick<f.tuning?'Thinner than a quarter wavelength ('+show3(f.tuning)+' m), so its top and base merge on the seismic.':'Thicker than a quarter wavelength ('+show3(f.tuning)+' m), so its top and base can be told apart.');
 pointCard.replaceChildren(head,make('p',{textContent:from}),table,...words.map(t=>make('p',{textContent:t})),acts);
 let grab=null;head.onpointerdown=e=>{if(e.target.closest('button'))return;const r=pointCard.getBoundingClientRect();grab=[e.clientX-r.left,e.clientY-r.top];head.setPointerCapture(e.pointerId)};head.onpointermove=e=>{if(!grab)return;linkState.moved=true;studioWindows.place(pointCard,{left:Math.max(0,Math.min(innerWidth-80,e.clientX-grab[0]))+'px',top:Math.max(0,Math.min(innerHeight-40,e.clientY-grab[1]))+'px'})};head.onpointerup=head.onpointercancel=()=>{grab=null};
}
// What can be done with the rock at a point. The section menu and the card share this list.
const canBuild=c=>!c.importGrid&&!c.regional;
function pointActions(p,f){
 const c=D.c,out=[];
 if(f.event>=0)out.push(['Edit '+f.from,'geology',()=>studioGeology.open(f.event)]);
 else if(!why(c)&&f.layer>=0)out.push(['Edit layer '+(f.layer+1),'inspired',()=>pick(f.layer)]);
 if(canBuild(c))out.push(['Add geology here…','geology',()=>chooseHere(p,f)]);
 out.push(['Add well here…','well',()=>{const q=geom(c,p.x,p.y,0);studioWells.add({x:Math.round(q.mx*100)/100,y:Math.round(q.my*100)/100});studioWells.open()}]);
 if(canBuild(c)&&!f.water&&(f.facies===undefined?f.layer>=0:f.phi>=.08&&f.clay<=.4))out.push(['Inject here…','time',()=>studioReservoirWindow.here('inject',p,f)],['Produce here…','time',()=>studioReservoirWindow.here('produce',p,f)]);
 return out;
}
/* Marks of the point on both sections. Another line than the one on view gives an open mark. */
function drawPoint(){
 const p=linkState.at,c=D?.c;
 for(const [cv,svg] of linkLayers){
  svg.replaceChildren();const {w,h}=studioPlotSizes.get(cv)||{};if(!p||!c||!w||p.x>=c.nx||p.y>=c.ny)continue;
  const model=cv===earth,mode=val('display'),cross=!model&&mode==='Crossline section';if(!model&&(mode==='Time slice'||/slice/i.test(mode)||!by('reliefOrbit').hidden))continue;
  const L=STUDIO_PLOT_LEFT,T=STUDIO_PLOT_TOP,W=w-L-(model?STUDIO_MODEL_RIGHT:20),H=h-T-STUDIO_PLOT_BOTTOM,z=model?vpZoom:zoom,m=timesAt(p.x,p.y);
  const a=cross?p.y/Math.max(1,c.ny-1):p.x/Math.max(1,c.nx-1),b=model?p.z/c.maxDepth:c.domain==='Depth'?p.z/((c.ns-1)*c.dz):wellTie.lerp(m.z,m.t,p.z)/((c.ns-1)*verticalStep(c)),X=L+(a-z.x)*z.zx*W,Y=T+(b-z.y)*z.zy*H;
  if(X<L||X>L+W||Y<T||Y>T+H)continue;const on=cross?p.x===clamp(num('ix'),c.nx-1):p.y===clamp(num('iy'),c.ny-1);
  svg.setAttribute('viewBox','0 0 '+w+' '+h);const x=X.toFixed(1),y=Y.toFixed(1),d='M'+(X-15).toFixed(1)+' '+y+'h9m12 0h9M'+x+' '+(Y-15).toFixed(1)+'v9m0 12v9';
  svg.innerHTML='<path class="under" d="'+d+'"/><path d="'+d+'"/><circle class="under" cx="'+x+'" cy="'+y+'" r="6"/><circle cx="'+x+'" cy="'+y+'" r="6"'+(on?'':' stroke-dasharray="3 3"')+'/>';
 }
 drawBlock();
}
for(const [cv] of linkLayers)new MutationObserver(()=>{if(linkState.at)drawPoint()}).observe(cv.parentElement.querySelector('.studio-native-axes'),{childList:true});
// Mark in the block, called while it is painted. P gives the pixel of a place in the model, all from 0 to 1.
function markBlock(g,P,ink){
 const p=linkState.at,c=D?.c;if(!p||!c)return;const a=p.x/Math.max(1,c.nx-1),b=c.ny>1?p.y/(c.ny-1):front01,z=p.z/c.maxDepth,q=P(a,b,z),t=P(a,b,0);blockAt.mark=q;
 for(const [color,width] of [['#fff',3.5],['#111',1.5]]){g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(...t);g.lineTo(...q);g.stroke();g.beginPath();g.arc(q[0],q[1],6,0,7);g.stroke()}
}
let front01=0;
// A click answers where layers cannot be picked, and moves the point while the card is open.
for(const cv of [earth,seismic])cv.addEventListener('click',e=>{if(tool!=='select'||!D||busy)return;const at=pointAt(cv,e);if(at&&(!pointCard.hidden||cv===earth&&(historyOn(D.c)||D.c.importGrid)))showPoint(at,e)});
document.addEventListener('seismodel-generated',()=>{if(linkState.at){const c=D.c;if(linkState.at.x>=c.nx||linkState.at.y>=c.ny||linkState.at.z>c.maxDepth)hidePoint();else{fillPoint();drawPoint()}}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!pointCard.hidden&&!document.querySelector('dialog[open]')&&!menu.matches(':popover-open')&&tool==='select')hidePoint()});

/* Geology added at a point. Values follow the usual defaults of the event; only its place is set. */
const hereTypes=[['Salt dome','diapir'],['Fault','fault'],['Dome or trap','dome'],['River sands','rivers'],['Coastal sands','shore'],['Tidal sands','tidal'],['Desert dunes','erg'],['Delta','deltaic'],['Deep-water fan','fan'],['Carbonate platform','growth'],['Channel belt','channels'],['Incised valley','valley'],['Volcanic sill','sills'],['Slump','slump'],['Ice age deposits','glacial'],['Salt lake','lake'],['Sand injections','injectites'],['Gas, flat contact','fluid'],['Erosion surface','unconformity']];
function chooseHere(p,f){
 const box=make('div',{className:'pt-pick'},...hereTypes.map(([label,type])=>make('button',{type:'button',textContent:label,onclick:()=>addHere(type,p,f)})));
 if(pointCard.hidden)showPoint(p,earth);const acts=pointCard.querySelector('.pt-acts');acts.replaceChildren(make('h3',{textContent:'Add here'}),box,make('button',{type:'button',className:'pt-back',textContent:'Back',onclick:()=>fillPoint()}));box.firstChild.focus();
 const r=pointCard.getBoundingClientRect();if(r.bottom>innerHeight-40)studioWindows.place(pointCard,{top:Math.max(6,innerHeight-40-r.height)+'px'});
}
function addHere(type,p,f){
 const c=D.c,G=geologyHistory,t=G.types[type],list=studioGeology.list();if(list.length>=60){by('status').textContent='The history holds 60 events at most.';return}
 const base={...config(true),importGrid:undefined,regional:undefined},simulated=t.group==='Simulated deposition',late=a=>!['Simulated deposition','Layering'].includes(G.types[a.type]?.group)&&a.type!=='layering';
 // Deposits go in before the first movement, so that later folds and faults act on them. A saved reservoir date stays the youngest.
 let n=list.length;if(simulated){const i=list.findIndex(late);if(i>=0)n=i}else while(n&&['state','property'].includes(list[n-1].type))n--;
 const q={x:p.x*c.dx,y:p.y*c.dy,z:Math.max(1,p.z-c.water)};
 if(simulated&&historyOn(c)){const on=list.map((a,i)=>[a,i]).filter(([a])=>a.on!==false),m=G.model(c);for(let i=on.length-1;i>=0&&on[i][1]>=n;i--)m.events[i]?.map?.(q)}
 const own={};if(t.fields.some(a=>a.key==='x'))own.x=Math.round(1e4*q.x/Math.max(1,(c.nx-1)*c.dx))/100;if(t.fields.some(a=>a.key==='y')&&c.ny>1)own.y=Math.round(1e4*q.y/((c.ny-1)*c.dy))/100;
 const a=G.create(type,base,own),fit=(k,v)=>{const d=t.fields.find(f=>f.key===k);a.p[k]=Math.max(d.low,Math.min(d.high,k==='x'?Math.round(100*v)/100:Math.round(v)))},z=Math.max(1,q.z),H=G.scene(base).H;
 if(type==='fault')fit('x',100*(q.x-z/Math.tan(a.p.dip*Math.PI/180))/Math.max(1,(c.nx-1)*c.dx));
 else if(type==='diapir'){fit('top',z);fit('base',Math.max(a.p.base,z+.25*H))}
 else if(type==='sills'){const h=a.p.base-a.p.top;fit('top',Math.max(0,z-.25*h));fit('base',z+.25*h);a.p.count=1}
 else if(type==='fluid'){fit('contact',z+.04*H);if(f?.facies!==undefined)a.p.rocks='Simulated deposits';else if(f?.layer>=0)a.p.layer=a.p.last=f.layer+1}
 else if('depth' in a.p)fit('depth',z);
 else if('top' in a.p)fit('top',z);
 list.splice(n,0,a);
 const now=JSON.stringify(list);try{G.read({...base,geoHistory:now})}catch(e){by('status').textContent=e.message;return}
 hidePoint();by('geoHistory').value=now;setupChanged(by('geoHistory'));
 const done=()=>{document.removeEventListener('seismodel-generated',done);choose('move');moving.pick('event'+n);by('status').textContent=t.name+' added. Drag its handle to move it. Undo removes it.'};
 document.addEventListener('seismodel-generated',done);if(!by('liveUpdate').checked)by('status').textContent=t.name+' added. Press Generate to see it.';
}

/* Results that belong to a model: they say when the model has changed after them. */
const linkChip=make('button',{type:'button',id:'linkState',hidden:true});by('wsActivity').before(linkChip);
const linked=()=>[['Reservoir','Run again',()=>window.studioReservoirWindow],['Field survey','Open',()=>window.studioFieldSurvey]].map(([name,verb,get])=>({name,verb,tool:get()})).filter(a=>a.tool?.state==='old');
function checkLinks(){
 const w=window.studioReservoirWindow,old=linked(),a=old[0],running=w?.working;linkChip.hidden=!a&&!running;linkChip.disabled=!!running;
 linkChip.textContent=running?'Reservoir is running…':a?a.name+' is older than the model. '+a.verb:'';linkChip.onclick=()=>{if(!a)return;if(a.name==='Reservoir')again();else a.tool.open()};
}
async function again(){const w=studioReservoirWindow;try{await w.again();by('status').textContent='The reservoir run follows the new model.'}catch(e){by('status').textContent=e.message}checkLinks();paintDesign()}
let linkWait=0;
document.addEventListener('seismodel-generated',()=>{clearTimeout(linkWait);const settle=()=>{if(busy||liveDirty){linkWait=setTimeout(settle,80);return}if(window.studioReservoirWindow?.state==='old'&&by('rvFollow').checked&&!studioReservoirWindow.working)again();checkLinks()};linkWait=setTimeout(settle)});
document.addEventListener('studio-reservoir',()=>{checkLinks();paintDesign()});document.addEventListener('close',checkLinks,true);
window.studioLinks={show:showPoint,hide:hidePoint,add:addHere,facts:factsAt,get at(){return linkState.at},get card(){return linkState.facts},check:checkLinks};

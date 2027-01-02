/* Move features: drag geological features and positioned noise on the sections. Values go to their usual controls. */
const moving=(()=>{
 const layers=[[earth,overlay(earth)],[seismic,overlay(seismic)]],bar=make('div',{id:'moveBar',hidden:true}),list=make('select'),note=make('span');
 for(const [,s] of layers)s.setAttribute('class','pro-pick pro-move');
 list.setAttribute('aria-label','Feature');const boxes={};
 for(const [k,text] of [['x','Along (m)'],['y','Across (m)'],['v','Depth (m)']]){const n=make('input',{type:'number',step:'any'});boxes[k]=n;n.lab=make('label',{},make('span',{textContent:text}),n)}
 bar.append(make('strong',{textContent:'Move features'}),list,...Object.values(boxes).map(n=>n.lab),note);(toolbar.parentElement===deck?toolbar.after(bar):deck.prepend(bar));bar.setAttribute('role','group');bar.setAttribute('aria-label','Move features');
 let picked='',grab=null,cache=null;
 const rad=Math.PI/180,fit=(v,lo,hi)=>Math.max(lo,Math.min(hi,v)),control=id=>num(id);
 // Depth, two-way time and record time of one column, kept while the model is unchanged.
 const memo=()=>cache?.D===D?cache:cache={D,time:new Map(),column:new Map(),record:new Map()};
 const bin=(x,y)=>{const c=D.c;return [fit(Math.round(x/c.dx),0,c.nx-1),fit(Math.round(y/c.dy),0,c.ny-1)]};
 const at=(kind,x,y,f)=>{const [i,j]=bin(x,y),m=memo()[kind],key=j*D.c.nx+i;if(!m.has(key)){if(m.size>4000)m.clear();m.set(key,f(i,j))}return m.get(key)};
 const timeOf=(x,y)=>at('time',x,y,(i,j)=>studioWellTie.modelTime(D.c,i,j)),columnOf=(x,y)=>at('column',x,y,(i,j)=>earthColumn(D.c,i,j));
 // The noise functions count time up to the deepest reflection and convert it to depth with one velocity.
 const record=(x,y)=>at('record',x,y,(i,j)=>{const e=eventList(D.c,i,j).at(-1);return {end:e?.[0]||1,v:e?.[4]||2000}});

 /* Every movable feature: x along and y across the lines in m, v in m (unit z) or s (unit t), or null at the surface. */
 function features(){
  const c=D.c,out=[],L=(c.nx-1)*c.dx,W=(c.ny-1)*c.dy,grid=!!c.importGrid,mode=val('geoMode'),plain=!grid&&(!c.regional||mode==='custom');
  const write=values=>{for(const [id,v] of Object.entries(values)){const n=by(id),lo=n.min===''?-Infinity:Number(n.min),hi=n.max===''?Infinity:Number(n.max);n.value=Number(fit(v,lo,hi).toFixed(4));for(const t of ['input','change'])n.dispatchEvent(new Event(t,{bubbles:true}))}};
  const add=f=>out.push({kind:'geology',both:true,unit:'z',free:'xyv',points:null,...f});
  if(plain)researchBodies.forEach((b,i)=>{
   if(b.hidden)return;const [up,down]={reef:[1,.2],fan:[1,0],channel:[.3,1],wedge:[0,2]}[b.shape]||[1,1],a=b.angle||0;
   const half=cross=>{const p=cross?Math.sin(a):Math.cos(a),q=cross?Math.cos(a):Math.sin(a);return 1/Math.hypot(p/b.rx,q/b.ry)};
   add({id:'body'+i,name:b.name||'Body '+(i+1)+', '+b.label,x:b.x,y:b.y,v:b.z,up:up*b.rz,down:down*b.rz,half,tilt:cross=>(cross?Math.sin(a):Math.cos(a))*Math.tan((b.dip||0)*rad),square:['box','sill','wedge'].includes(b.shape),
    open(){by('rdBody').value=i;by('rdBody').onchange?.()},
    size:(w,h,cross)=>{const p=Math.abs(cross?Math.sin(a):Math.cos(a));if(p>.05)b.rx=Math.max(1,Math.round(b.rx*w));if(p<.95)b.ry=Math.max(1,Math.round(b.ry*w));b.rz=Math.max(1,Math.round(b.rz*h*10)/10);bodies()},
    move:q=>{Object.assign(b,{x:Math.round(q.x),y:Math.round(q.y),z:Math.max(0,Math.round(q.v))});bodies()}});
  });
  const bodies=()=>{document.dispatchEvent(new Event('seismodel-objects'));requestLive()};
  // A fault plane passes through (x, y) at the seabed and dips towards the horizontal direction n.
  const plane=(f,n,dip)=>add({unit:'z',free:'xy',fault:{n,cot:1/Math.tan(dip*rad),dip},...f});
  if(!grid&&!c.regional)labFaults.forEach((f,i)=>{const a=f.strike*rad;plane({id:'fault'+i,name:'Fault '+(i+1)+', '+f.throw+' m',x:f.x,y:f.y,v:null,open(){by('labFaultList').value=i;by('labFaultList').onchange?.()},
   move:q=>{f.x=Math.round(q.x);f.y=Math.round(q.y);bodies()},dip:d=>{f.dip=Math.round(fit(d,10,90)*10)/10;bodies()}},[-Math.sin(a),Math.cos(a)],f.dip)});
  if(geologyHistory.on(c)&&val('geoHistory')){
   const events=geologyEvents(),save=()=>{by('geoHistory').value=JSON.stringify(events);setupChanged(by('geoHistory'))};
   events.forEach((a,i)=>{
    const t=geologyHistory.types[a.type],p=a.p;if(!t||!p||a.on===false)return;const field=k=>t.fields.find(f=>f.key===k&&!f.options);
    const keys=['top','base','depth','contact','cap','tip'].filter(k=>field(k)&&Number.isFinite(p[k])&&!(k==='cap'&&(a.type==='diapir'||!p.cap))&&!(k==='base'&&a.type==='pressure'&&!p.base)),flat=!field('x');
    if(flat&&!keys.length)return;
    const v=keys.length?c.water+keys.reduce((s,k)=>s+p[k],0)/keys.length:null,rest={id:'event'+i,name:(a.name||t.name),x:flat?L/2:L*(p.x??50)/100,y:flat?W/2:W*(p.y??50)/100,v,wide:flat,free:(flat?'':'xy')+(keys.length?'v':''),
     move:q=>{const put=(k,n)=>{const f=field(k);if(f)p[k]=fit(Math.round(n*100)/100,f.low,f.high)};if(!flat){if(L)put('x',100*q.x/L);if(W)put('y',100*q.y/W)}if(keys.length){let d=Math.round(q.v-v);for(const k of keys)d=fit(d,field(k).low-p[k],field(k).high-p[k]);for(const k of keys)put(k,p[k]+d)}save()}};
    if(a.type==='fault'){const az=(p.az||0)*rad;plane({...rest,dip:d=>{p.dip=fit(Math.round(d*10)/10,field('dip').low,field('dip').high);save()}},[Math.cos(az),Math.sin(az)],p.dip)}else add(rest);
   });
  }
  // Gas, impedance, karst and diffractors share one position. Each keeps its own shift from it.
  if(!grid){
   const ax=L*control('geoX')/100,ay=W*control('geoY')/100,both=plain&&mode!=='seismic',base=(x,y)=>{const q=columnOf(x,y),b=q.bottom??q.bounds.at(-1)??c.maxDepth,w=q.water??c.water;return {w,range:Math.max(1,b-w)}};
   const effect=(key,name,rest={})=>{
    // A regional model takes these bodies in custom mode only; the added reflections follow the feature mode.
    if(!plain&&mode!=='seismic'&&!(mode==='both'&&rest.points))return;
    const get=a=>control('geo'+key+'Move'+a),x=ax+L*get('X')/100,y=ay+W*get('Y')/100,g=base(x,y),level=g.range*control('geoDepth')/100,s=fit(g.range*get('Z')/100,-level,g.range-level);
    add({id:'geo'+key,name,both,x,y,v:g.w+level+s,...rest,points:rest.points?.({x:L*get('X')/100,y:W*get('Y')/100,id:'geo'+key+'MoveZ'}),
     // The shared level follows the base of the model, so a feature is placed with the level at its new position.
     move:q=>{const b=rest.points?g:base(q.x,q.y),n={['geo'+key+'MoveZ']:100*(q.v-b.w)/b.range-control('geoDepth')};if(L)n['geo'+key+'MoveX']=100*(q.x-ax)/L;if(W)n['geo'+key+'MoveY']=100*(q.y-ay)/W;write(n)}});
   };
   // The same seeded positions as in the model.
   const seeded=(salt,count,share)=>s=>{const r=rng((c.seed^salt)>>>0);return Array.from({length:count},()=>{const x=r()*L+s.x,y=r()*W+s.y,u=r(),g=base(x,y),level=g.range*control('geoDepth')/100;return {x,y,v:g.w+level*share(u)+fit(g.range*control(s.id)/100,-level,g.range-level)}})};
   if(control('diffStrength'))effect('Diff','Diffractors',{points:seeded(0x7834ab,control('diffCount'),u=>.65+.7*u)});
   if(control('gasStrength')){const w=control('gasWidth'),h=control('gasThickness');effect('Gas','Gas',{half:()=>w,up:control('gasChimney'),down:h,size:(a,b)=>write({gasWidth:w*a,gasThickness:h*b})})}
   if(control('karstStrength'))effect('Karst','Karst',{points:seeded(0x9f31c7,control('karstCount'),()=>1)});
   if(control('impStrength')){const w=control('impWidth'),h=control('impThickness');effect('Imp','Impedance body',{half:()=>w,up:0,down:h,size:(a,b)=>write({impWidth:w*a,impThickness:h*b})})}
  }
  // Noise exists on the seismic only.
  const noise=f=>out.push({kind:'noise',both:false,unit:'t',free:'xy',points:null,...f}),source=(key,name,start)=>{const x=L*control(key+'X')/100,y=W*control(key+'Y')/100;noise({id:key,name,x,y,v:start?control(start)/1000:null,free:start?'xyv':'xy',move:q=>{const n={};if(L)n[key+'X']=100*q.x/L;if(W)n[key+'Y']=100*q.y/W;if(start)n[start]=1000*q.v;write(n)}})};
  const mid={x:L/2,y:W/2},end=record(L/2,W/2).end,level=(id,name,share=true)=>noise({id,name,...mid,wide:true,free:'v',v:end*control(id)/100,move:q=>write({[id]:100*q.v/end})});
  if(control('groundRoll'))source('fxRoll','Ground roll source');
  if(control('machineNoise'))source('fxMachine','Machine');
  if(control('surfaceNoise'))source('fxSurface','Surface noise source','fxSurfaceStart');
  if(control('linearNoise'))noise({id:'fxLinearStart',name:'Linear noise, first arrival',...mid,free:'v',v:end*control('fxLinearStart')/100,move:q=>write({fxLinearStart:100*q.v/end})});
  if(['noise','coloredNoise','burstNoise','spikeNoise','bandNoise','swellNoise','humNoise','groundRoll','surfaceNoise'].some(control))level('fxNoiseStart','Noise start');
  if(control('geoEdgeDiff')&&labFaults.length&&!grid&&!c.regional){const f=labFaults[0];noise({id:'fxEdgeDepth',name:'Fault-edge diffractions',x:f.x,y:f.y,free:'v',v:2*c.maxDepth*control('fxEdgeDepth')/100/record(f.x,f.y).v,move:q=>write({fxEdgeDepth:100*q.v*record(f.x,f.y).v/2/c.maxDepth})})}
  if(control('smiles')&&!grid){const q=columnOf(L/2,W/2),w=q.water??c.water,b=(q.bottom??q.bounds.at(-1)??c.maxDepth)-w;for(const [id,name] of [['smileDepthMin','Migration smiles, top'],['smileDepthMax','Migration smiles, base']])noise({id,name,...mid,wide:true,free:'v',unit:'z',v:w+b*control(id)/100,move:p=>write({[id]:100*(p.v-w)/b})})}
  return out;
 }

 /* One section: which way it runs, and the change between model and screen. */
 function view(cv){
  const {w,h}=studioPlotSizes.get(cv)||{};if(!D||!w)return null;const c=D.c,on=cv===earth,mode=on?'Inline section':val('display');
  if(!on&&!by('reliefOrbit').hidden)return null;
  const map=mode==='Time slice',cross=mode==='Crossline section',z=on?vpZoom:zoom,L=STUDIO_PLOT_LEFT,T=STUDIO_PLOT_TOP,W=w-L-(on?STUDIO_MODEL_RIGHT:20),H=h-T-STUDIO_PLOT_BOTTOM,n=cross?c.ny:c.nx,step=cross?c.dy:c.dx,time=!on&&c.domain!=='Depth',tall=on?c.maxDepth:c.ns*verticalStep(c)/(time?1000:1);
  const plane=cross?clamp(num('ix'),c.nx-1)*c.dx:clamp(num('iy'),c.ny-1)*c.dy;
  // Vertical position in section units of a depth (z) or record time (t).
  const down=(v,unit,x,y)=>{if(v===null)return 0;if(unit==='z'){if(!time)return v;const m=timeOf(x,y);return wellTie.lerp(m.z,m.t,Math.min(v,m.z.at(-1)))/1000}return time?v:v*record(x,y).v/2};
  const back=(s,unit,x,y)=>{if(unit==='z'){if(!time)return s;const m=timeOf(x,y);return wellTie.lerp(m.t,m.z,fit(1000*s,0,m.t.at(-1)))}return time?s:2*s/record(x,y).v};
  const px=m=>L+((on?m/step/Math.max(1,n-1):(m/step+.5)/n)-z.x)*z.zx*W,py=s=>T+((map?(s/c.dy+.5)/c.ny:s/tall)-z.y)*z.zy*H;
  const mx=X=>{const f=z.x+(X-L)/W/z.zx;return on?f*Math.max(1,n-1)*step:(f*n-.5)*step},my=Y=>{const f=z.y+(Y-T)/H/z.zy;return map?(f*c.ny-.5)*c.dy:f*tall};
  return {cv,w,h,L,T,W,H,on,map,cross,plane,down,back,px,py,mx,my,tall,point:(x,y,v,unit)=>[px(cross?y:x),py(map?y:down(v,unit,x,y))]};
 }
 // Lines, outlines and handles of one feature on a section.
 function shape(f,s,c=D.c){
  const o={f,paths:[],handles:[],near:true},off=s.map?0:Math.abs((s.cross?f.x:f.y)-s.plane),flatten=(x,y)=>s.cross?[s.plane,y]:[x,s.plane];
  if(f.points){o.handles=f.points.map(q=>({part:'move',at:s.point(q.x,q.y,q.v,f.unit),faint:!s.map&&Math.abs((s.cross?q.x:q.y)-s.plane)>Math.max(control(f.id==='geoKarst'?'karstWidth':'diffBodySize'),s.cross?c.dx:c.dy)}));return o}
  if(f.fault){
   const {n,cot}=f.fault,run=s.cross?n[1]:n[0],side=s.cross?n[0]:n[1],start=s.cross?f.y:f.x,away=s.cross?s.plane-f.x:s.plane-f.y,deep=c.maxDepth-c.water,pos=z=>start+(z*cot-side*away)/run;
   if(s.map){const u=[-n[1],n[0]],R=Math.hypot(c.nx*c.dx,c.ny*c.dy),t=q=>s.point(f.x+u[0]*q,f.y+u[1]*q,null,'z');o.paths.push([t(-R),t(R)]);o.handles.push({part:'move',at:s.point(f.x,f.y,null,'z')});return o}
   if(Math.abs(run)<.1){o.along=true;return o}
   const spot=z=>{const m=pos(z),[x,y]=s.cross?[s.plane,m]:[m,s.plane];return s.point(x,y,c.water+z,'z')};
   o.paths.push(Array.from({length:17},(_,i)=>spot(deep*i/16)));o.handles.push({part:'move',at:spot(.35*deep)},{part:'dip',at:spot(.8*deep),pos,z:.8*deep});return o;
  }
  if(f.wide&&!s.map){const X=[0,.25,.5,.75,1].map(u=>u*(s.cross?(c.ny-1)*c.dy:(c.nx-1)*c.dx)),line=X.map(m=>s.point(...flatten(m,m),f.v,f.unit));o.paths.push(line);o.handles.push({part:'move',at:line[2]});return o}
  if(f.wide){o.along=true;return o}
  const main=s.point(f.x,f.y,f.v,f.unit);o.handles.push({part:'move',at:main});
  if(f.half){
   const cross=s.cross,w=f.half(cross),d=f.half(!cross),tilt=f.tilt?.(cross)||0;o.near=off<d;
   if(s.map){o.paths.push(Array.from({length:41},(_,i)=>{const a=i*Math.PI/20;return s.point(f.x+w*Math.cos(a),f.y+d*Math.sin(a),null,'z')}));return o}
   const spot=(u,z)=>[main[0]+s.px(u)-s.px(0),s.py(s.down(Math.max(0,f.v+z+u*tilt),f.unit,f.x,f.y))];
   o.paths.push(f.square?[spot(-w,-f.up),spot(w,-f.up),spot(w,f.down),spot(-w,f.down),spot(-w,-f.up)]:Array.from({length:41},(_,i)=>{const a=i*Math.PI/20,v=Math.sin(a);return spot(w*Math.cos(a),v*(v<0?f.up:f.down))}));
   if(f.size){o.handles.push({part:'wide',at:spot(w,0),w});const e=f.down>0?f.down:-f.up;o.handles.push({part:'high',at:spot(0,e),e})}
  }else if(!s.map&&f.kind==='geology'&&f.free.includes('x'))o.near=off<=(s.cross?c.dx:c.dy);
  return o;
 }
 const shown=(f,s)=>s&&(f.both||!s.on),active=()=>tool==='move'&&!!D;

 function paint(){
  bar.hidden=!active();for(const [,svg] of layers)svg.replaceChildren();if(!active())return;
  const all=features(),change=grab?.next;if(!all.some(f=>f.id===picked))picked='';
  const names=all.map(f=>f.id+f.name).join();if(list.dataset.names!==names){list.dataset.names=names;list.replaceChildren(new Option(all.length?'Choose a feature…':'Nothing to move yet',''),...['geology','noise'].map(k=>{const g=make('optgroup',{label:k==='geology'?'Geology':'Noise and artifacts'});g.append(...all.filter(f=>f.kind===k).map(f=>new Option(f.name,f.id)));return g}).filter(g=>g.children.length))}
  list.value=picked;const now=all.find(f=>f.id===picked),live=now&&change?{...now,...change}:now;
  if(document.activeElement?.parentElement?.parentElement!==bar||document.activeElement===list)for(const [k,n] of Object.entries(boxes)){const on=live?.free.includes(k)&&!(k==='y'&&D.c.ny===1);n.lab.hidden=!on;if(on)n.value=k==='v'&&live.unit==='t'?Math.round(1000*live.v):Math.round(live[k])}
  boxes.v.lab.firstChild.textContent=live?.unit==='t'?'Time (ms)':'Depth (m)';
  let along=false;
  for(const [cv,svg] of layers){
   const s=view(cv);if(!s)continue;svg.setAttribute('viewBox','0 0 '+s.w+' '+s.h);const f1=v=>v.toFixed(1);let text='<clipPath id="'+cv.id+'Move"><rect x="'+s.L+'" y="'+(s.T-7)+'" width="'+s.W+'" height="'+(s.H+14)+'"/></clipPath><g clip-path="url(#'+cv.id+'Move)">';
   for(const f of [...all].sort((a,b)=>(a.id===picked)-(b.id===picked))){
    if(!shown(f,s))continue;const on=f.id===picked,o=shape(on&&live?live:f,s);if(on&&o.along)along=true;
    const cls=f.kind+(on?' on':'')+(o.near?'':' far');
    for(const p of o.paths){const d=p.map((q,i)=>(i?'L':'M')+f1(q[0])+' '+f1(q[1])).join('');text+='<path class="under" d="'+d+'"/><path class="'+cls+'" d="'+d+'"/>'}
    for(const h of o.handles){if(h.part!=='move'&&!on)continue;const [x,y]=h.at,r=h.part==='move'?6:4.5;text+=h.part==='move'?'<circle class="'+cls+(h.faint?' far':'')+'" data-feature="'+f.id+'" cx="'+f1(x)+'" cy="'+f1(y)+'" r="'+r+'"/>':'<rect class="'+cls+'" data-feature="'+f.id+'" data-part="'+h.part+'" x="'+f1(x-r)+'" y="'+f1(y-r)+'" width="9" height="9"/>'}
    if(on&&o.handles.length){const [x,y]=o.handles[0].at,left=x>s.L+s.W-150;text+='<text class="under" x="'+f1(x+(left?-11:11))+'" y="'+f1(Math.max(s.T+12,y-9))+'"'+(left?' text-anchor="end"':'')+'></text><text x="'+f1(x+(left?-11:11))+'" y="'+f1(Math.max(s.T+12,y-9))+'"'+(left?' text-anchor="end"':'')+'></text>'}
   }
   svg.innerHTML=text+'</g>';for(const t of svg.querySelectorAll('text'))t.textContent=live.name;
  }
  note.textContent=!all.length?'Add a body, fault, geological event or noise first.':!now?'Drag a marker.':along?(now.fault?'This fault runs along the section. Use the crossline or the slice, or type the position.':'Choose a vertical section to move this one.'):now.kind==='noise'?'Seismic only.'+(now.free==='v'?' Moves up and down.':''):now.both?(now.free==='xy'?'Moves sideways.':''):'Present in the seismic only. Other feature modes also change the velocity.';
 }

 const where=(s,e)=>{const p=studioPlotPointer(s.cv,e);return {X:p.x,Y:p.y,inside:p.x>=s.L-7&&p.x<=s.L+s.W+7&&p.y>=s.T-7&&p.y<=s.T+s.H+7}};
 // Handles first, those of the chosen feature before the others; then lines and the inside of outlines.
 function hit(cv,e){
  const s=view(cv);if(!s)return null;const p=where(s,e);if(!p.inside)return null;let best=null,score=11;const area=[];
  for(const f of features()){if(!shown(f,s))continue;const o=shape(f,s),on=f.id===picked;
   for(const h of o.handles){if(h.part!=='move'&&!on)continue;const d=Math.hypot(h.at[0]-p.X,h.at[1]-p.Y)-(on?3:0);if(d<score){score=d;best={f,h,s,p}}}
   for(const line of o.paths){let inside=false,gap=1e9;for(let i=1;i<line.length;i++){const [a,b]=line[i-1],[u,v]=line[i],t=fit(((p.X-a)*(u-a)+(p.Y-b)*(v-b))/((u-a)**2+(v-b)**2||1),0,1);gap=Math.min(gap,Math.hypot(a+t*(u-a)-p.X,b+t*(v-b)-p.Y));if(b>p.Y!==v>p.Y&&p.X<(u-a)*(p.Y-b)/(v-b)+a)inside=!inside}
    if(gap<6||f.half&&inside)area.push([gap<6?0:Math.abs(line.reduce((a,q,i)=>{const r=line[(i+1)%line.length];return a+q[0]*r[1]-r[0]*q[1]},0)),{f,h:{part:'move'},s,p}])}
  }
  return best||area.sort((a,b)=>a[0]-b[0])[0]?.[1]||null;
 }
 function follow(g,X,Y){
  const {f,h,s}=g,free=k=>f.free.includes(k),q={x:f.x,y:f.y,v:f.v},from=g.p,limit=k=>D.c[k==='x'?'nx':'ny']*D.c[k==='x'?'dx':'dy'];
  if(h.part==='wide')return {...q,half:cross=>f.half(cross)*g.scale(X)[0],w:g.scale(X)[0],h:1};
  if(h.part==='high'){const r=g.scale(X,Y)[1];return {...q,up:f.up*r,down:f.down*r,w:1,h:r}}
  if(h.part==='dip'){const {n}=f.fault,m=s.mx(X),away=s.cross?s.plane-f.x:s.plane-f.y,z=Math.max(1,s.back(s.my(Y),'z',s.cross?s.plane:m,s.cross?m:s.plane)-D.c.water),side=s.cross?n[1]*(m-f.y)+n[0]*away:n[0]*(m-f.x)+n[1]*away,dip=fit(Math.atan2(z,Math.max(0,side))/rad,10,89.5);return {...q,dipTo:dip,fault:{...f.fault,cot:1/Math.tan(dip*rad)}}}
  const across=s.mx(X)-s.mx(from.X),key=s.cross?'y':'x';if(free(key))q[key]=fit(f[key]+across,-limit(key),2*limit(key));
  if(s.map){if(free('y'))q.y=fit(f.y+s.my(Y)-s.my(from.Y),-limit('y'),2*limit('y'))}
  else if(free('v')){const top=s.down(f.v,f.unit,f.x,f.y);q.v=Math.max(0,s.back(Math.max(0,Math.min(s.tall,top+s.my(Y)-s.my(from.Y))),f.unit,q.x,q.y))}
  if(f.points)q.points=f.points.map(a=>({x:a.x+q.x-f.x,y:a.y+q.y-f.y,v:a.v+q.v-f.v}));
  return q;
 }
 function apply(f,q){if(q.dipTo!==undefined)f.dip(q.dipTo);else if(q.w!==undefined)f.size(q.w,q.h,q.cross);else f.move(q);cache=null}
 const idle=()=>active()&&!busy;
 function pickFeature(id){picked=id;const f=D&&features().find(f=>f.id===id);f?.open?.();paint()}
 for(const [cv] of layers){
  const area=cv.parentElement;
  area.addEventListener('pointerdown',e=>{
   if(!active()||e.button||e.target!==cv)return;const g=hit(cv,e);if(!g){if(picked)pickFeature('');return}
   e.stopImmediatePropagation();e.preventDefault();if(busy){note.textContent='The model is being updated. Try again in a moment.';return}
   cv.setPointerCapture(e.pointerId);const {s,f,p}=g;
   if(f.half){const X=s.px(s.cross?f.y:f.x),w=s.px(f.half(s.cross))-s.px(0),top=s.down(f.v,f.unit,f.x,f.y);g.scale=(X2,Y2)=>[Math.max(.02,(X2-X)/w),Y2===undefined?1:Math.max(.05,(s.back(Math.max(0,s.my(Y2)),f.unit,f.x,f.y)-f.v)/(g.h.e||1))]}
   grab={...g,cv,id:e.pointerId,next:null};pickFeature(f.id);
  },true);
  area.addEventListener('pointermove',e=>{
   if(!active()||e.target!==cv)return;
   if(!grab){const g=hit(cv,e);cv.style.setProperty('cursor',!g?'':g.h.part==='move'?'move':g.h.part==='high'?'ns-resize':'ew-resize');return}
   e.stopImmediatePropagation();if(grab.cv!==cv)return;const p=where(grab.s,e);if(!grab.next&&Math.hypot(p.X-grab.p.X,p.Y-grab.p.Y)<3)return;grab.next=follow(grab,p.X,p.Y);grab.next.cross=grab.s.cross;paint();
  },true);
  area.addEventListener('pointerup',e=>{if(!grab)return;e.stopImmediatePropagation();const g=grab;grab=null;if(g.next&&D)apply(g.f,g.next);paint()},true);
  area.addEventListener('pointercancel',()=>{if(grab){grab=null;paint()}},true);
  area.addEventListener('click',e=>{if(active()&&e.target===cv)e.stopImmediatePropagation()},true);
  new MutationObserver(()=>{if(active()&&!grab)paint()}).observe(area.querySelector('.studio-native-axes'),{childList:true});
 }
 list.onchange=e=>{e.stopPropagation();pickFeature(list.value)};list.oninput=e=>e.stopPropagation();
 for(const [k,n] of Object.entries(boxes)){n.oninput=e=>e.stopPropagation();n.onchange=e=>{e.stopPropagation();const f=features().find(f=>f.id===picked),v=n.valueAsNumber;if(f&&idle()&&Number.isFinite(v))apply(f,{x:f.x,y:f.y,v:f.v,[k]:k==='v'?Math.max(0,f.unit==='t'?v/1000:v):v});n.blur();paint()}}
 document.addEventListener('keydown',e=>{
  if(!active()||document.querySelector('dialog[open]')||e.ctrlKey||e.metaKey||e.altKey||e.target.matches('input,textarea,select,[contenteditable=true]'))return;
  if(e.key==='Escape'){if(grab){grab=null;paint()}else if(picked)pickFeature('');else choose('select');e.stopImmediatePropagation();return}
  const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key],f=d&&!grab&&features().find(f=>f.id===picked);if(!f||!idle())return;
  const s=shown(f,view(seismic))&&!view(seismic).map?view(seismic):view(earth);if(!s||!shown(f,s))return;e.preventDefault();e.stopImmediatePropagation();
  // One bin or sample sideways and down, ten with Shift.
  const n=e.shiftKey?10:1,c=D.c,q={x:f.x,y:f.y,v:f.v},key=s.cross?'y':'x';if(d[0]&&f.free.includes(key))q[key]+=d[0]*n*(s.cross?c.dy:c.dx);
  if(d[1]&&f.free.includes('v'))q.v=Math.max(0,q.v+d[1]*n*(f.unit==='t'?.004:5));apply(f,q);paint();
 },true);
 for(const t of ['change','studio-draw','seismodel-generated','seismodel-objects','seismodel-project-load'])document.addEventListener(t,()=>{if(active()&&!grab)queueMicrotask(paint)});
 return {paint,get active(){return active()},get list(){return D?features():[]},pick:pickFeature,view};
})();
window.studioMove={start:()=>choose('move'),stop:()=>choose('select'),get features(){return moving.list.map(({id,name,kind,both,x,y,v,unit,free})=>({id,name,kind,both,x,y,v,unit,free}))},pick:id=>moving.pick(id),
 // Where the first handle of a feature is on a section, in plot pixels.
 handle(id,cv=seismic,part='move'){const n=cv.parentElement.querySelector('.pro-move '+(part==='move'?'circle':'rect[data-part='+part+']')+'[data-feature="'+id+'"]');return n?part==='move'?[+n.getAttribute('cx'),+n.getAttribute('cy')]:[+n.getAttribute('x')+4.5,+n.getAttribute('y')+4.5]:null}};
// A depth section changed to time: the record ends a little below the model. A length that was typed stays.
document.addEventListener('change',e=>{
 if(e.target.id!=='domain'||e.target.value!=='Time'||D?.c.domain!=='Depth'||![2201,D.c.ns].includes(Number($('ns').value)))return;// 2201 is what the earth presets set
 const c=D.c,dt=Number($('dt').value);if(!(dt>0))return;let end=0;for(let i=0;i<5;i++)end=Math.max(end,studioWellTie.modelTime(c,Math.round(i*(c.nx-1)/4),c.ny>>1).t.at(-1));
 if(end>0)$('ns').value=Math.min(65535,Math.ceil((end*1.1+100)/dt/50)*50+1);
},true);

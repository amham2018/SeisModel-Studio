/* Horizons: picks on the real section, links to model layers and the fit of the layers. */
const H=realHorizons,COLOURS=['#ffd23f','#00c2a8','#ff5fa2','#5aa9ff','#ff8c42','#9be564','#c792ff','#f4f4f4'],tracked=new WeakMap(),shade=h=>COLOURS[h.colour%COLOURS.length];
let tab='match',active=null,mode='',moving=null,ghost=null,modelled=null;
const horizons=()=>current()?.horizons||[],horizon=()=>horizons().find(h=>h.id===active)||null;
// Picks in samples. They follow from the seeds, so files and undo hold only the seeds.
function picksOf(s,h){let m=tracked.get(h);if(!m||m.data!==s.data)tracked.set(h,m={data:s.data,at:H.track(data(s),h)});return m.at}
function keep(list,quiet){const s=current();set={...set,list:set.list.map(q=>q.id===s.id?{...q,horizons:list}:q)};modelled=null;if(!quiet)window.studioProjects?.changed();panel();draw()}
const edit=(h,patch)=>keep(horizons().map(q=>q.id===h.id?{...q,...patch}:q));
const blocked=()=>{const c=D?.c;return !c?'Generate a model first.':busy||liveDirty?'Wait until the model is up to date.':c.importGrid?'Remove the imported grid first.':c.regional||document.body.dataset.modelingWorkflow==='regional'?'Switch to Inspired models first.':geologyHistory.on(c)?'Remove the events in the geology builder first.':''};
// Times of the model layers under the section, at up to 160 traces, on the axis of the section.
function layersUnder(s){
 const c=D?.c;if(!c||c.importGrid)return null;if(modelled&&modelled.D===D&&modelled.data===s.data&&modelled.place===JSON.stringify([s.place,s.match.shift]))return modelled;
 const d=data(s),b=R.bins(R.positions(d,s.place,c),c).at,all=[];b.forEach((k,i)=>{if(k>=0)all.push(i)});const step=Math.max(1,(all.length-1)/159),ids=[...new Set(Array.from({length:Math.min(160,all.length)},(_,i)=>all[Math.min(all.length-1,Math.round(i*step))]))];
 const at=ids.map(i=>{const x=b[i]%c.nx,y=Math.floor(b[i]/c.nx),q=earthColumn(c,x,y).bounds;if(s.domain==='Depth')return q.map(z=>z+s.match.shift);const m=studioWellTie.modelTime(c,x,y);return q.map(z=>H.lerp(m.z,m.t,z)+s.match.shift)});
 return modelled={D,data:s.data,place:JSON.stringify([s.place,s.match.shift]),ids,at};
}
// RMS distance between a horizon and its layer.
function misfit(s,h){if(!h.layer)return NaN;const m=layersUnder(s);if(!m)return NaN;const d=s.data,p=picksOf(s,h);let sum=0,n=0;m.ids.forEach((i,k)=>{const q=d.t0+p[i]*d.step-m.at[k][h.layer-1];if(Number.isFinite(q)){sum+=q*q;n++}});return n?Math.sqrt(sum/n):NaN}

function panel(){
 const s=current();if(!s)return;for(const b of box.querySelectorAll('[data-rs-tab]')){const on=b.dataset.rsTab===tab;b.setAttribute('aria-selected',String(on));$(b.getAttribute('aria-controls')).hidden=!on}
 const list=horizons();if(!list.some(h=>h.id===active))active=list[0]?.id??null;const h=horizon(),c=D?.c;if(!h)mode='';
 $('rhList').replaceChildren(...list.map(q=>{const p=picksOf(s,q),n=p.reduce((a,v)=>a+(v===v),0),r=tab==='horizons'&&!busy?misfit(s,q):NaN,row=document.createElement('div'),chip=document.createElement('i'),name=document.createElement('span'),note=document.createElement('em');chip.style.background=shade(q);name.textContent=q.name;note.textContent=n?(Number.isFinite(r)?fmt(r)+' '+unit(s):Math.round(100*n/s.data.n)+' %'):'empty';note.title=Number.isFinite(r)?'RMS distance to the top of layer '+q.layer:'Share of the traces with a pick';row.append(chip,name,note);row.setAttribute('role','option');row.setAttribute('aria-selected',String(q===h));row.tabIndex=0;row.onclick=()=>{active=q.id;panel();draw()};row.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();row.click()}};return row}));
 $('rhForm').hidden=$('rhMore').hidden=!h;$('rhHint').textContent=!h?'Add a horizon, then click on the reflection in the section.':mode==='pick'?'Click to pick, drag a pick to move it, Alt+click to remove it.':mode==='erase'?'Drag across the traces to erase. The erased part is a gap, for example at a fault.':'';
 for(const [id,m] of [['rhPick','pick'],['rhErase','erase']])$(id).setAttribute('aria-pressed',String(mode===m));$('rsPlot').style.cursor=mode?mode==='pick'?'cell':'col-resize':'';
 if(h){
  const fill=(id,v)=>{if($(id)!==document.activeElement)$(id).value=v};fill('rhName',h.name);$('rhEvent').value=h.event;$('rhExtend').checked=h.extend;$('rhExtend').disabled=h.event==='none';fill('rhLimit',h.limit);fill('rhReach',h.reach);$('rhReachName').textContent='Search window (±'+unit(s)+')';
  const rows=c&&!c.importGrid&&!c.regional?c.layers:[];$('rhLayer').replaceChildren(new Option('Not linked',0),...rows.map((r,k)=>new Option('Top of layer '+(k+1)+', '+Math.round(r[0])+' m',k+1)));$('rhLayer').value=h.layer;if($('rhLayer').selectedIndex<0)$('rhLayer').value=0;
 }
 const any=list.some(q=>q.seeds.length);$('rhLink').disabled=$('rhBuild').disabled=$('rhCsv').disabled=!any;$('rhFit').disabled=!list.some(q=>q.layer&&q.seeds.length);$('rhClear').disabled=!val('layerShape');
 $('rhNote').textContent=val('layerShape')?val('structure')==='Flat layers'?'The layers follow fitted horizons.':'A fitted shape is stored. It is used with the Flat layers preset.':'';
}
function paths(g,left,W,H0,x0,nx,y0,ny){
 const s=current(),list=horizons(),d=s.data,px=i=>left+(i+.5-x0)/nx*W,py=j=>T+(j+.5-y0)/ny*H0;g.save();g.beginPath();g.rect(left,T,W,H0);g.clip();g.lineJoin='round';
 const line=(n,x,y,jump)=>{let open=false,last=0;g.beginPath();for(let k=0;k<n;k++){const v=y(k);if(!Number.isFinite(v)){open=false;continue}if(open&&!(jump&&Math.abs(v-last)>jump))g.lineTo(px(x(k)),py(v));else g.moveTo(px(x(k)),py(v));open=true;last=v}},both=(colour,w)=>{g.strokeStyle='#000';g.lineWidth=w+2;g.stroke();g.strokeStyle=colour;g.lineWidth=w;g.stroke()};
 if($('rhModel').checked&&tab==='horizons'&&!busy){const m=layersUnder(s);if(m){const linked=new Map(list.filter(h=>h.layer).map(h=>[h.layer-1,h])),n=m.at[0]?.length||0;for(let k=0;k<n;k++){const h=linked.get(k);if(!h&&n>24&&linked.size)continue;line(m.ids.length,i=>m.ids[i],i=>(m.at[i][k]-d.t0)/d.step);g.setLineDash([6,4]);if(h)both(shade(h),1.5);else{g.strokeStyle='#0009';g.lineWidth=1;g.stroke()}g.setLineDash([])}}}
 for(const h of list){const p=ghost?.id===h.id?ghost.at:picksOf(s,h),on=h.id===active&&tab==='horizons';line(p.length,i=>i,i=>p[i],8);both(shade(h),on?2.4:1.6);
  if(on)for(const [i,t] of moving?.id===h.id?moving.seeds:h.seeds){g.beginPath();g.arc(px(i),py((t-d.t0)/d.step),4.5,0,7);g.fillStyle=shade(h);g.fill();g.strokeStyle='#000';g.lineWidth=1.5;g.stroke()}
  const first=p.findIndex((v,i)=>v===v&&px(i)>left+4);if(first>=0){g.font='600 10.5px '+getComputedStyle(document.documentElement).getPropertyValue('--font');g.textAlign='left';g.lineWidth=3;g.strokeStyle='#000';g.strokeText(h.name,px(first)+4,py(p[first])-6);g.fillStyle='#fff';g.fillText(h.name,px(first)+4,py(p[first])-6)}}
 if(moving?.kind==='erase'){g.fillStyle='rgba(200,40,40,.25)';const a=px(Math.min(moving.a,moving.b)-.5),b=px(Math.max(moving.a,moving.b)+.5);g.fillRect(a,T,b-a,H0)}
 g.restore();
}
// Pointer work in pick and erase mode. Returns true when the event is used up.
const place2=(q,s)=>({i:Math.max(0,Math.min(s.data.n-1,Math.floor((view.x+q.u/view.zx)*s.data.n))),j:(view.y+q.v/view.zy)*s.data.ns-.5}),timeAt=(s,j)=>Number((s.data.t0+j*s.data.step).toFixed(3));
function seedNear(s,h,q){let best=-1,score=9;const x=(view.x+q.u/view.zx)*s.data.n-.5,y=(view.y+q.v/view.zy)*s.data.ns-.5;h.seeds.forEach(([i,t],k)=>{const r=Math.hypot((i-x)/s.data.n*view.zx*q.W,((t-s.data.t0)/s.data.step-y)/s.data.ns*view.zy*q.H);if(r<score){score=r;best=k}});return best}
const snapped=(s,h,p,part=.5)=>timeAt(s,H.snap(data(s),p.i,p.j,h.event,Math.max(2,h.reach*part/s.data.step)));
function pointerDown(q,e){
 const s=current(),h=horizon();if(!mode||!h||!q||tab!=='horizons')return false;const p=place2(q,s);
 if(mode==='erase'){moving={kind:'erase',id:null,a:p.i,b:p.i};draw();return true}
 const k=seedNear(s,h,q);if(k<0)return false;if(e.altKey){edit(h,{seeds:h.seeds.filter((_,i)=>i!==k)});return true}
 moving={kind:'seed',id:h.id,k,seeds:h.seeds.map(v=>[...v])};return true;
}
function pointerMove(q){
 if(!moving)return false;const s=current(),h=horizon();if(!q||!h)return true;const p=place2(q,s);
 if(moving.kind==='erase'){moving.b=p.i;draw();return true}
 const rest=h.seeds.filter((_,i)=>i!==moving.k),next=H.plant({...h,seeds:rest},p.i,snapped(s,h,p));moving.seeds=next.seeds;moving.next=next;if(s.data.n*s.data.ns<4e5)ghost={id:h.id,at:H.track(data(s),next)};draw();return true;
}
function pointerUp(){if(!moving)return false;const m=moving,h=horizon();moving=ghost=null;if(h&&m.kind==='erase')keep(horizons().map(q=>q===h?H.erase(h,m.a,m.b):q));else if(h&&m.next)keep(horizons().map(q=>q===h?m.next:q));else draw();return true}
function click(q,e){const s=current(),h=horizon();if(mode!=='pick'||!h||!q||tab!=='horizons'||e.altKey)return;const p=place2(q,s);keep(horizons().map(v=>v===h?H.plant(h,p.i,snapped(s,h,p)):v))}

/* Links and fit */
function link(){
 const why=blocked();if(why)throw Error(why);const s=current(),m=layersUnder(s);if(!m?.ids.length)throw Error('The section does not cross the model.');const d=s.data,L=D.c.layers.length,top=[];
 for(const h of horizons()){const p=picksOf(s,h),cost=new Float64Array(L).fill(Infinity);let n=0;for(let k=0;k<L;k++){let sum=0;n=0;m.ids.forEach((i,q)=>{const v=d.t0+p[i]*d.step;if(v===v){sum+=Math.abs(v-m.at[q][k]);n++}});cost[k]=n?sum/n:Infinity}if(n)top.push({h,cost,mean:p.reduce((a,v)=>v===v?[a[0]+v,a[1]+1]:a,[0,0])})}
 if(top.length>L)throw Error('There are more horizons than layers. Use New model from horizons.');top.sort((a,b)=>a.mean[0]/a.mean[1]-b.mean[0]/b.mean[1]);
 // Closest layers in the same order as the horizons.
 let best=top.length?top[0].cost.slice():[];const back=[];for(let r=1;r<top.length;r++){const next=new Float64Array(L).fill(Infinity),from=new Int32Array(L);let low=Infinity,at=0;for(let k=0;k<L;k++){next[k]=low+top[r].cost[k];from[k]=at;if(best[k]<low){low=best[k];at=k}}back.push(from);best=next}
 let k=best.indexOf(Math.min(...best));const got=new Map();for(let r=top.length-1;r>=0;r--){got.set(top[r].h.id,k+1);if(r)k=back[r-1][k]}keep(horizons().map(h=>({...h,layer:got.get(h.id)||0})));say(got.size+' horizons linked to the nearest layers. Fit the layers to move them.');
}
// Lines used by the fit: this section on a 2D model, every section with linked horizons on a 3D survey.
function lines(c,only){return (only||c.ny===1?[current()]:set.list).map(s=>{const p=R.positions(data(s),s.place,c),b=R.bins(p,c).at,ids=[];b.forEach((k,i)=>{if(k>=0)ids.push(i)});return {s,p,ids,list:(s.horizons||[]).filter(h=>picksOf(s,h).some((v,i)=>v===v&&b[i]>=0))}}).filter(l=>l.ids.length)}
function values(l,h){const {s,ids}=l,d=s.data,all=H.bridge(picksOf(s,h));return Float64Array.from(ids,i=>d.t0+all[i]*d.step-s.match.shift)}
function write(rows,shape,water){
 const put=(id,v)=>{const n=$(id);n.value=v;for(const type of ['input','change'])n.dispatchEvent(new Event(type,{bubbles:true}))};
 put('structure','Flat layers');put('relief',0);put('fault',0);put('water',water);labFaults.length=0;document.dispatchEvent(new Event('seismodel-objects'));put('layerShape',shape);
 $('layers').replaceChildren();rows.forEach(row);refreshGeology();$('layers').rows[0].querySelector('input').dispatchEvent(new Event('change',{bubbles:true}));
}
function fitLayers(rows,water,all){
 const use=new Map();let crossing=0;
 for(const l of all){const links=l.list.filter(h=>h.layer);if(!links.length)continue;const q=H.depths(rows,water,links.map(h=>({layer:h.layer-1,values:values(l,h)})),l.s.domain==='Time');crossing+=q.crossing;
  q.links.forEach((k,r)=>{if(!use.has(k.layer))use.set(k.layer,[]);use.get(k.layer).push({l,z:q.depths[r]})})}
 if(!use.size)throw Error('Link a horizon with picks to a layer first.');
 // The table holds the mean depth of a fitted layer. The shape holds what differs from it.
 const layers=[...use.keys()].sort((a,b)=>a-b),mean=layers.map(k=>{let a=0,n=0;for(const {z} of use.get(k))for(const v of z){a+=v;n++}return Math.round(a/n*100)/100});for(let i=1;i<mean.length;i++)if(mean[i]<=mean[i-1])throw Error('The horizons of layers '+(layers[i-1]+1)+' and '+(layers[i]+1)+' cross each other. Change the links.');
 const old=[0,...layers.map(k=>rows[k][0])],now=[0,...mean],next=rows.map(r=>{const z=r[0],e=old.length-1;return [Math.round(100*(z>=old[e]?z+now[e]-old[e]:H.lerp(old,now,z)))/100,...r.slice(1)]});
 const list=layers.map((k,i)=>{const at=[];for(const {l,z} of use.get(k)){const flat=D.c.ny===1,far=Math.hypot(l.p.u[l.ids.at(-1)]-l.p.u[l.ids[0]],l.p.v[l.ids.at(-1)]-l.p.v[l.ids[0]])/40||1;let pts=l.ids.map((q,r)=>[r,z[r]-mean[i],l.p.u[q],l.p.v[q]]);if(flat){const m=new Map();for(const q of pts){const key=Math.round(q[2]/D.c.dx);if(!m.has(key))m.set(key,[key,0,0]);const v=m.get(key);v[1]+=q[1];v[2]++}pts=[...m.values()].map(([key,a,n])=>[key,a/n,key*D.c.dx,0]).sort((a,b)=>a[0]-b[0])}
   let tolerance=.25,kept=H.simplify(pts,tolerance);while(kept.length>1500){tolerance*=2;kept=H.simplify(pts,tolerance)}if(!flat){const have=new Set(kept),n=pts.length,run=Math.max(1,Math.round(n/40));kept=pts.filter((q,r)=>have.has(q)||r%run===0);while(kept.length>400)kept=kept.filter((_,r)=>r%2===0)}for(const q of kept)at.push([Math.round(q[2]*10)/10,Math.round(q[3]*10)/10,Math.round(q[1]*100)/100])}
  return {z:next[k][0],at}});
 return {rows:next,shape:JSON.stringify({list}),crossing,count:layers.length};
}
const told2=(q,text)=>say(text+(q.crossing?' On '+q.crossing+' traces horizons cross or lie above the seabed, and the layers are 1 m thick there.':'')+($('liveUpdate').checked?'':' Press Generate to update the synthetic.'));
function fit(){
 const why=blocked();if(why)throw Error(why);const c=D.c,rows=c.layers.map(r=>[r[0],r[1],r[2],r[3]??r[1]/1.8]),bad=horizons().find(h=>h.layer>rows.length);if(bad)throw Error(bad.name+' is linked to a layer that no longer exists.');
 const faults=labFaults.length,q=fitLayers(rows,c.water,lines(c));write(q.rows,q.shape,c.water);told2(q,q.count+' layer'+(q.count>1?'s follow':' follows')+' the picks.'+(faults?' Custom faults were removed, because the picks already hold their offsets.':''));
}
// A new model with one layer below each horizon. Interval velocities come from the present model.
function build(){
 const why=blocked();if(why)throw Error(why);const c=D.c,l=lines(c,true)[0];if(!l)throw Error('The section does not cross the model.');if(!l.list.length)throw Error('Pick a horizon first.');const s=l.s,time=s.domain==='Time',mean=a=>a.reduce((p,v)=>p+v,0)/a.length,list=l.list.map(h=>({h,v:mean(values(l,h))})).sort((a,b)=>a.v-b.v),mid=l.ids[l.ids.length>>1],b=R.bins(l.p,c).at[mid],m=studioWellTie.modelTime(c,b%c.nx,Math.floor(b/c.nx)),end=m.t.length-1;
 const sea=time?2000*c.water/1500:c.water,cuts=[sea,...list.map(q=>q.v)],z=v=>time?H.lerp(m.t,m.z,v):v,t=v=>time?v:H.lerp(m.z,m.t,v);if(!(cuts[1]>sea+1))throw Error(list[0].h.name+' lies above the seabed.');
 const speed=(a,b)=>{const q=(z(b)-z(a))*2000/(t(b)-t(a));return Math.round(Math.max(1450,Math.min(7000,q>0&&Number.isFinite(q)?q:m.z[end]*2000/m.t[end])))},rows=[];let depth=1;
 cuts.forEach((a,i)=>{const v=i<cuts.length-1?speed(a,cuts[i+1]):speed(a,a+(time?200:300)),n=cuts[i+1];rows.push([Math.round(depth*100)/100,v,Number(Math.max(1.6,Math.min(2.9,.31*v**.25)).toFixed(3)),Math.round(v/1.8)]);if(n!==undefined)depth=Math.max(depth+1,(i?depth:0)+(time?(n-a)*v/2000:n-a))});
 const order=new Map(list.map((q,i)=>[q.h.id,i+2]));l.list=l.list.map(h=>({...h,layer:order.get(h.id)}));for(const h of l.list)tracked.set(h,{data:s.data,at:picksOf(s,horizons().find(q=>q.id===h.id))});
 const q=fitLayers(rows,c.water,[l]);keep(horizons().map(h=>({...h,layer:order.get(h.id)||0})),true);write(q.rows,q.shape,c.water);told2(q,'New model with '+rows.length+' layers. Change their velocities on the Earth model page, then fit again.');
}
for(const b of box.querySelectorAll('[data-rs-tab]'))b.onclick=()=>{tab=b.dataset.rsTab;if(tab!=='horizons')mode='';panel();draw()};
$('rhAdd').onclick=guard(()=>{const list=horizons();if(list.length>=H.LIMIT)throw Error('Use '+H.LIMIT+' horizons or fewer.');const h=H.fresh('Horizon '+(list.length+1),list.reduce((m,q)=>Math.max(m,q.colour+1),0));active=h.id;mode='pick';keep([...list,h]);say('')});
$('rhDelete').onclick=()=>{const h=horizon();if(!h)return;keep(horizons().filter(q=>q!==h));say(h.name+' removed. Undo restores it.')};
for(const [id,m] of [['rhPick','pick'],['rhErase','erase']])$(id).onclick=()=>{mode=mode===m?'':m;panel()};
on('rhName',()=>{if(blank('rhName'))throw Error('Enter a name.');edit(horizon(),{name:val('rhName').trim().slice(0,40)})});on('rhEvent',()=>{const h=horizon(),s=current(),n={...h,event:val('rhEvent')};edit(h,{event:n.event,seeds:n.event==='none'?h.seeds:H.validate([{...n,seeds:h.seeds.map(([i,t])=>[i,snapped(s,n,{i,j:(t-s.data.t0)/s.data.step},1)])}],s.data.n)[0].seeds})});
on('rhExtend',()=>edit(horizon(),{extend:$('rhExtend').checked}));on('rhLimit',()=>edit(horizon(),{limit:number('rhLimit','a correlation',0,1)}));on('rhReach',()=>edit(horizon(),{reach:number('rhReach','a search window',1,1000)}));on('rhLayer',()=>edit(horizon(),{layer:Number(val('rhLayer'))}));$('rhModel').onchange=draw;
$('rhLink').onclick=guard(link);$('rhFit').onclick=guard(fit);$('rhBuild').onclick=guard(build);$('rhClear').onclick=guard(()=>{$('layerShape').value='';for(const t of ['input','change'])$('layerShape').dispatchEvent(new Event(t,{bubbles:true}));panel();say('The layers are flat again. Undo restores the shape.')});
$('rhCsv').onclick=guard(()=>{const s=current(),d=data(s),c=D?.c,p=c&&R.positions(d,s.place,c),cell=t=>'"'+(/^[=+@-]/.test(t)?"'":'')+t.replace(/"/g,'""')+'"',out=['section,horizon,trace,x_m,y_m,along_model_m,'+(s.domain==='Depth'?'depth_m':'twt_ms')+',amplitude,seed'];for(const h of horizons()){const at=picksOf(s,h),seeds=new Set(h.seeds.map(q=>q[0]));at.forEach((j,i)=>{if(j===j)out.push([cell(s.name),cell(h.name),i+1,d.xy?d.xy.x[i].toFixed(2):'',d.xy?d.xy.y[i].toFixed(2):'',p?p.u[i].toFixed(2):'',(d.t0+j*d.step).toFixed(2),Number(d.values[i*d.ns+Math.round(j)].toPrecision(5)),seeds.has(i)?1:0].join(','))})}download('real-section-horizons.csv',[out.join('\n')+'\n'],'text/csv')});
box.addEventListener('keydown',e=>{if(e.key==='Escape'&&mode){e.preventDefault();mode='';moving=ghost=null;panel();draw()}});

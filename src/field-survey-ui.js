// Field survey window: layout, one shot at a time on the screen, and the whole survey to SEG-Y.
const studioFieldSurvey=(()=>{
'use strict';
const box=$('fieldSurvey'),F=fieldSurveyLibrary(),clip=(v,a,b)=>Math.max(a,Math.min(b,v)),fmt=(v,d=3)=>Number(v.toPrecision(d)).toLocaleString('en-US'),css=k=>getComputedStyle(document.documentElement).getPropertyValue(k).trim(),all=q=>[...box.querySelectorAll(q)],wait=()=>new Promise(r=>setTimeout(r));
const NUMBERS='Cables CableGap ReceiverLineGap LiveLines Channels Group SourceLineGap ShotGap Near Guns SourceDepth CableDepth Slant Feather Scatter Multiples Refraction Roll RollHz RollSlow RollFast Scatterers Air Relief ReliefSize Weather WeatherSize V0 V1 Ambient Swell SwellShare Tug Ship Wind Power Mains Pump Strength Dead Reversed Spikes NodeLineGap NodeGap ShotLineGap Reach Halo HaloY Clock MissShot MissNode Tide'.split(' ');
const live=()=>box.open||!!window.studioResults?.live('field');
let run=null,job=0,running=false,shown=null,asked=0,owner=null,sized=null,piled=null;
const say=(t,bad)=>{$('fsStatus').textContent=t;$('fsStatus').style.color=bad?'var(--ws-danger)':''};
const why=()=>!D?'Generate a model first.':busy||liveDirty?'Wait until the model is up to date.':'';

/* Workers */
function survey(){
 const F=fieldSurveyLibrary();const models=[],held=[],grab=v=>v?.buffer?[v.buffer]:v&&typeof v==='object'?Object.values(v).flatMap(grab):[],use=(s,e)=>{e.plan=F.layout(e.o);held[s]={e,rec:F.recorder(e)};return {}};
 const tasks={
  model(m){models[m.s]=m.c;return {}},
  columns({s:turn,from,to,grid}){const c=models[turn],{nx,sx,sy,nt,knots}=grid,n=to-from,out={A:new Float32Array(n*nt),B:new Float32Array(n*nt),V2:new Float32Array(n*knots),VI:new Float32Array(n*knots),water:new Float32Array(n),bed:new Float32Array(n)};
   for(let i=0;i<n;i++){const k=from+i,m=F.column(pre46Column(c,Math.min(c.nx-1,k%nx*sx/c.dx),Math.min(c.ny-1,Math.floor(k/nx)*sy/c.dy),true),grid);out.A.set(m.A,i*nt);out.B.set(m.B,i*nt);out.V2.set(m.V2,i*knots);out.VI.set(m.VI,i*knots);out.water[i]=m.water;out.bed[i]=m.bed;}return out;},
  heads({s,x,y}){const c=models[s];const f=pre46Column(c,x,y,true);return {heads:F.heads(f.at(-1).layers,f.at(-1).b)}},
  plane({re,im,mx,my,inverse}){const n=mx*my,a=new Float64Array(n),b=new Float64Array(n);for(let s=0;s<re.length;s+=n){a.set(re.subarray(s,s+n));b.set(im.subarray(s,s+n));F.plane(a,b,mx,my,inverse);re.set(a,s);im.set(b,s);}return {re,im};},
  shift({re,im,ks,q}){const nt=q.nt,a=new Float64Array(nt),b=new Float64Array(nt);for(let i=0;i<ks.length;i++){a.set(re.subarray(i*nt,(i+1)*nt));b.set(im.subarray(i*nt,(i+1)*nt));F.shift(a,b,ks[i],q);re.set(a,i*nt);im.set(b,i*nt);}return {re,im};},
  field(m){return use(m.s,m.e)},
  // The second survey over the same rock uses the field of the first.
  settings(m){return use(m.s,{...held[m.from??m.s].e,...m.e})},
  shot({i,list}){return {i,list:list.map(({s,on})=>{const {e,rec}=held[s],{ns}=e.o,q=e.plan.shots[i],r=e.plan.spread(i),a=new Float32Array(r.n*ns),m={offset:new Float32Array(r.n),dead:new Uint8Array(r.n),from:new Float32Array(r.n),to:new Float32Array(r.n),high:new Float32Array(r.n)};for(let k=0;k<r.n;k++){const t=rec.trace(i,q,r,k,a,k*ns,on);m.offset[k]=t.offset;m.dead[k]=t.dead?1:0;if(t.S){m.from[k]=t.S.delay;m.to[k]=t.G.delay;m.high[k]=t.G.height;}}return {a,...m};})};},
  stack({from,to,on,want,both}){return {list:(both?[0,1]:[0]).map(s=>{const {e,rec}=held[s],n=e.cube.nx*e.o.ns,sum=new Float32Array(n),fold=new Float32Array(n),other=both&&held[1-s].e.plan;for(let i=from;i<to;i++)rec.stack(i,on,want,sum,fold,other?{q:other.shots[i],rec:other.spread(i)}:null);return {sum,fold};})};}
 };
 self.onmessage=({data:{id,task,data}})=>{try{const r=tasks[task](data);self.postMessage({id,r},grab(r));}catch(x){self.postMessage({id,error:x.message});}};
}
function pool(count){
 const url=URL.createObjectURL(new Blob([workerSource()+'\n'+[pre46Medium,pre46Sampled,pre46Column,fieldSurveyLibrary,survey].map(f=>f.toString()).join('\n')+'\nsurvey();'],{type:'text/javascript'})),list=[],open=new Map();let next=0,closed=false;
 for(let i=0;i<count;i++){const w=new Worker(url);w.onmessage=({data})=>{const p=open.get(data.id);open.delete(data.id);data.error?p?.[1](Error(data.error)):p?.[0](data.r)};w.onerror=e=>{for(const p of open.values())p[1](Error(e.message||'A worker failed'));open.clear()};list.push(w)}URL.revokeObjectURL(url);
 const ask=(k,task,data,move=[])=>new Promise((a,b)=>{if(closed)return b(Error('Stopped'));const id=++next;open.set(id,[a,b]);list[k].postMessage({id,task,data},move)});
 return {count,ask,every:(task,data)=>Promise.all(list.map((_,k)=>ask(k,task,data))),
  // Runs make(0…n−1) over the workers. use gets the results as they come, or in order.
  async map(n,task,make,use,stopped,ordered=false){let at=0,due=0;const held=new Map();let gate=Promise.resolve();await Promise.all(list.map(async(_,k)=>{while(at<n){if(stopped())throw null;if(ordered&&at-due>4*count){await new Promise(r=>setTimeout(r,5));continue}const i=at++,[data,move]=make(i),r=await ask(k,task,data,move);if(stopped())throw null;if(!ordered){await use(i,r);continue}held.set(i,r);await (gate=gate.then(async()=>{while(held.has(due)){const r=held.get(due);held.delete(due);await use(due,r);due++}}))}}));await gate},
  close(){closed=true;list.forEach(w=>w.terminate());for(const p of open.values())p[1](Error('Stopped'));open.clear()}};
}

/* Settings */
function options(){
 const c=D.c,o={kind:val('fsKind'),seed:c.seed||1,Lx:(c.nx-1)*c.dx,Ly:(c.ny-1)*c.dy,dt:num('fsDt')/1000,decay:$('fsDecay').checked,Q:$('fsQ').value===''?0:num('fsQ')};for(const k of NUMBERS)o[k[0].toLowerCase()+k.slice(1)]=num('fs'+k);
 o.ns=Math.round(num('fsLength')/1000/o.dt)+1;o.runIn=Math.min(.6*(o.near+(o.channels-1)*o.group),.5*o.Lx);const level=num('fsNoise');for(const k of ['ambient','swell','tug','ship','wind','power','pump','strength','dead','reversed','spikes'])o[k]*=level;o.rollFast=Math.max(o.rollFast,o.rollSlow);o.part=val('fsPart');if(o.kind==='Ocean-bottom nodes')o.clock*=level;return o;
}
// The settings of the repeat survey.
const repeat=o=>({...o,turn:(Math.imul(o.seed,7919)|1)^0x5a5a5a,feather:o.feather+num('fsFeatherChange'),slowdown:-num('fsWaterChange')/1500,weather:o.weather*(1+num('fsWeatherChange')/100)});
const once=o=>({...o,tide:0});
// Depth of the seabed. A grid has its water in its own cells.
const seabed=(c,x,y)=>{const g=c.importGrid;if(!g)return earthColumn(c,x,y).water;if(!g.vsValues)return 0;const i=(Math.min(g.ny-1,Math.round(y*c.dy/g.dy||0))*g.nx+Math.min(g.nx-1,Math.round(x*c.dx/g.dx)))*g.nz;let j=0;while(j<g.nz&&!(g.vsValues[i+j]>0))j++;return j<g.nz?j*g.dz:0},sea=()=>{const c=D?.c;return !!c&&(c.water>0||!!c.regional||!!c.importGrid&&[.1,.5,.9].some(f=>seabed(c,Math.floor(f*(c.nx-1)),c.ny>>1)>0))};
const flow=()=>{const r=studioReservoirWindow.run;return r&&D&&(r.c.earth||r.c)===D.c?r:null},again=()=>val('fsAgain'),nodal=o=>o.kind==='Ocean-bottom nodes';
function dates(){const r=flow(),s=$('fsAgain'),want=[['','One survey'],['same','Two surveys, same rock'],...(r?r.r.frames.slice(1).map((f,i)=>[String(i+1),'Reservoir before and after '+fmt(f.t)+' years']):[])];if([...s.options].map(o=>o.value+o.text).join()===want.map(a=>a.join('')).join())return;const old=s.value;s.replaceChildren(...want.map(([v,t])=>new Option(t,v)));s.value=want.some(a=>a[0]===old)?old:''}
const parts=()=>Object.fromEntries(all('[data-part]').map(b=>[b.dataset.part,b.checked]));
function rows(){
 dates();const kind=val('fsKind'),land=kind==='Land',node=kind==='Ocean-bottom nodes',k=land?'L':node?'N':'T',wide=!!D&&D.c.ny>1,two=!!again();
 for(const n of all('[data-in],[data-wide],[data-many],[data-again]'))n.hidden=!!(n.dataset.in&&!n.dataset.in.includes(k)||!wide&&(n.matches('[data-wide]')||n.matches('[data-many]'))||n.matches('[data-again]')&&!two);
 $('fsDelays').parentElement.hidden=k==='T'&&!two;$('fsDelays').textContent=land?'Near-surface delays':node?'Water changes and clocks':'Water changes';const who=land?'Receivers':'Shots';$('fsHaloName').textContent=who+' past the ends (m)';$('fsHaloYName').textContent=who+' past the sides (m)';$('fsShotName').textContent=node?'Node':'Shot';$('fsChannelsName').textContent=land?'Channels per line':'Channels per cable';if(!two)$('fsWhich').value='0';if(!land&&val('fsLower')==='ground')$('fsLower').value='spectrum';$('fsLower').querySelector('[value=ground]').disabled=!land;
}
// Sizes that suit the model.
function suit(){
 const c=D.c,Lx=(c.nx-1)*c.dx,Ly=(c.ny-1)*c.dy,step=v=>{const p=10**Math.floor(Math.log10(v)),m=v/p;return p*(m<1.5?1:m<3.5?2.5:m<7.5?5:10)},g=step(clip(c.dx,5,50));const base=c.maxDepth||c.max||3000,land=val('fsKind')==='Land',far=100*Math.round(clip(2*base,1000,6000)/100),spread=land?Math.min(2*far,8000):far;
 $('fsHalo').value=land?spread/2:Math.max(0,Math.round(far-Lx/2));$('fsHaloY').value=land?0:Math.min(500,num('fsHalo'));$('fsReach').value=far;
 $('fsGroup').value=g;$('fsChannels').value=clip(Math.round(spread/num('fsGroup')),24,480);$('fsShotGap').value=val('fsKind')==='Ocean-bottom nodes'?g:2*g;
 if(Ly>0){const gap=step(clip(Ly/12,25,300));$('fsReceiverLineGap').value=gap;$('fsLiveLines').value=clip(Math.round(.6*Ly/gap),2,12);$('fsSourceLineGap').value=1.5*gap;$('fsCableGap').value=step(clip(Ly/20,25,100));$('fsCables').value=6;$('fsNodeLineGap').value=step(clip(Ly/6,50,500));$('fsShotLineGap').value=step(clip(Ly/30,12.5,100))}$('fsNodeGap').value=step(clip(Lx/10,50,500));
 let t=0;try{const f=pre46Column(c,c.nx>>1,c.ny>>1,true).at(-1);t=pre46Ray(f.layers,0,'PP').t}catch{t=base/1200}$('fsLength').value=Math.min(8000,Math.ceil(Math.max(1.25*t+.4,1.1*Math.hypot(t,far/2500))*5)*200);
}
function plan(){
 const bad=why();rows();$('fsRun').disabled=!!bad||running;if(bad){$('fsPlan').textContent=bad;return null}
 if(sized!==D.c.nx+'/'+D.c.ny+'/'+D.c.dx+'/'+D.c.dy+val('fsKind')){sized=D.c.nx+'/'+D.c.ny+'/'+D.c.dx+'/'+D.c.dy+val('fsKind');suit()}
 try{if(!$('fsForm').checkValidity())throw Error('Check the marked settings.');const o=options(),p=F.layout(o),n=p.total;if(nodal(o)&&!sea())throw Error('Nodes need water. Set a water depth in the model, or choose Land.');if(!p.shots.length)throw Error('No shot fits the model.');if(p.shots.length>2e5)throw Error('More than 200,000 shots. Use a larger shot spacing.');if(o.ns>32767)throw Error('More than 32,767 samples. Use a longer interval.');
  const size=n*(240+4*o.ns)*(again()?2:1);$('fsPlan').textContent=(again()?'Each survey: ':'')+p.shots.length.toLocaleString('en')+(nodal(o)?' nodes × up to ':' shots × ')+p.most.toLocaleString('en')+(nodal(o)?' shots = ':' channels = ')+n.toLocaleString('en')+' traces. SEG-Y of '+(again()?'both ':'')+(size>1e9?fmt(size/1e9)+' GB':fmt(size/1e6)+' MB')+'.'+(o.kind==='Towed streamer'&&!sea()?' This model has no water. Reflections start at the surface.':'');return {o,p}}
 catch(e){$('fsPlan').textContent=e.message;$('fsRun').disabled=true;return null}
}
const busyUi=on=>{running=on;$('fsRun').hidden=on;$('fsStop').hidden=$('fsProgress').hidden=!on;$('fsProgress').value=0;for(const id of ['fsSave','fsOne','fsCsv','fsPng'])$(id).disabled=on||!run;$('fsShot').disabled=$('fsLine').disabled=!run;if(!on)plan()};
const earth=o=>[o.ns,o.dt,o.Q,o.kind].join();
const binY=o=>o.kind==='Land'?o.shotGap/2:nodal(o)?o.shotLineGap/2:o.cableGap/4;

/* Shoot */
async function start(){
 if(running||!$('fsForm').reportValidity())return;const q=plan();if(!q)return;const id=++job,stopped=()=>id!==job,o=once(q.o),p=F.layout(o),two=again(),res=two&&two!=='same'?flow():null,from=performance.now(),progress=v=>{$('fsProgress').value=v};shown=piled=null;
 const first=res?studioReservoirWindow.dated(0):D.c,second=res?studioReservoirWindow.dated(Number(two)):null,key=earth(o)+(first.geoHistory||'')+(first.dateKey||''),rock=second?second.geoHistory+(second.dateKey||''):two;
 const old=run,same=old&&owner===D&&old.key===key&&(!second||old.room>1);busyUi(true);say(same?'Laying out the survey…':'Reading the model…');let made=null;
 try{
  if(same)made={...old,o,plan:p};
  else{
   old?.pool.close();run=null;const c=first,T=(o.ns-1)*o.dt,high=Math.min(1.1*waveHigh(c),.4/Math.min(.004,Math.max(.001,o.dt))),dt=Math.min(.004,.4/high),nt=Math.ceil(T/dt)+8,sx=Math.max(c.dx,o.Lx/100),nx=Math.max(2,Math.floor(o.Lx/sx+1e-6)+1),sy=c.ny>1?Math.max(c.dy,o.Ly/100):1,ny=c.ny>1?Math.floor(o.Ly/sy+1e-6)+1:1,grid={nx,ny,sx,sy,nt,dt,knots:Math.ceil(nt*dt/.04)+2,gap:.04,nodes:nodal(o)},room=second?2:1;
   if(F.wide(nx)*F.wide(ny)*nt*8>6e8)throw Error('The record is too long for this model. Use a shorter record or a lower wavelet frequency.');
   made={pool:pool(clip(Math.floor(9e8/(nx*ny*nt*8*room)),1,Math.min(8,cpuCount()))),grid,high,c,key,o,plan:p,room};
   made.heads=await prepare(made,0,first,o,v=>progress(second?v/2:v),stopped);
  }
  // The strength of the reflections in the middle shot is the scale of all noise, in both surveys.
  const well=res&&(res.r.inj||res.r.pro),middle=well?nearest(p,(well[0]+.5)*res.m.dx,o.Ly>0?(well[1]+.5)*res.m.dy:0):nearest(p,o.Lx*.5,o.Ly/2),set=(s,o,ref,from)=>made.pool.every('settings',{s,from,e:{o,ref}});
  await set(0,o,1);const one=(await made.pool.ask(0,'shot',{i:middle,list:[{s:0,on:{reflections:true}}]})).list[0];let top=0,s=0,m=0;for(const v of one.a)top=Math.max(top,Math.abs(v));if(!(top>0))throw Error('No reflections in this record. Use a longer record.');for(const v of one.a)if(Math.abs(v)>.01*top){s+=v*v;m++}made.ref=Math.sqrt(s/m);
  await set(0,o,made.ref);made.o2=made.plan2=null;
  if(two){const o2=repeat(q.o);if(second&&!(same&&old.rock===rock)){say('Reading the reservoir…');await prepare(made,1,second,o2,v=>progress(same?v:.5+v/2),stopped)}await set(1,o2,made.ref,second?1:0);made.o2=o2;made.plan2=F.layout(o2)}
  made.rock=rock;made.res=res;if(stopped())throw null;
  const bin=nodal(o)?o.shotGap/2:o.group/2,cell=Math.max(bin,o.Lx/150),by=binY(o),cy=Math.max(by,o.Ly/100);made.fold=F.fold(p,{Lx:o.Lx,Ly:o.Ly,bin:cell,binY:cy});made.unit=bin/cell*(o.Ly>0?by/cy:1);
  made.surfaces=[o,made.o2].map(o=>o?.kind==='Land'?F.ground(o):null);made.surface=made.surfaces[0];if(!old||old.o.kind!==o.kind)$('fsLine').value='';if(two&&!old?.plan2&&res)$('fsWhich').value='d';run=made;owner=D;$('fsShot').max=p.shots.length;$('fsShot').value=middle+1;busyUi(false);say('Ready in '+((performance.now()-from)/1000).toFixed(1)+' s. Click the map to choose a '+(nodal(o)?'node.':'shot.'));await shot();window.studioResults?.deliver('field');
 }catch(e){if(made&&run!==made&&!same)made.pool.close();else if(same){run=old;for(const [s,o] of [[0,old.o],[1,old.o2]])if(o)await old.pool.every('settings',{s,from:s&&old.rock!=='same'?1:0,e:{o,ref:old.ref}}).catch(()=>{});if(old.rock!==rock&&second)old.rock=null}busyUi(false);if(stopped()||e===null)say('Stopped.');else say(e.message,true)}
}
// The zero-offset field of one model, in all workers.
async function prepare(made,s,c,o,progress,stopped){
 const {pool:workers,grid,high}=made,{nx,ny,sx,sy,nt,dt,knots}=grid,n=nx*ny,mx=F.wide(nx),my=F.wide(ny);await workers.every('model',{s,c});
 const cube={...grid,A:new Float32Array(n*nt),B:new Float32Array(n*nt),V2:new Float32Array(n*knots),VI:new Float32Array(n*knots),water:new Float32Array(n),bed:new Float32Array(n)},part=Math.max(4,Math.ceil(n/200));let done=0;
 const {heads}=await workers.ask(0,'heads',{s,x:c.nx>>1,y:c.ny>>1});
 await workers.map(Math.ceil(n/part),'columns',i=>[{s,from:i*part,to:Math.min(n,(i+1)*part),grid}],(i,r)=>{const at=i*part;for(const [k,w] of [['A',nt],['B',nt],['V2',knots],['VI',knots],['water',1],['bed',1]])cube[k].set(r[k],at*w);progress(.45*(++done)*part/n)},stopped);
 say('Dips and diffractions…');
 // Time slices to wavenumbers, upward continuation, and back.
 const nk=mx*my,re=new Float32Array(nk*nt),im=new Float32Array(nk*nt),span=Math.max(1,Math.ceil(nt/60));done=0;
 const turn=async(inverse,low,wide)=>{done=0;await workers.map(Math.ceil(nt/span),'plane',i=>{const a=i*span,b=Math.min(nt,a+span),r=new Float32Array((b-a)*nk),s=new Float32Array((b-a)*nk);for(let j=a;j<b;j++){const u=r.subarray((j-a)*nk,(j-a+1)*nk),v=s.subarray((j-a)*nk,(j-a+1)*nk);if(inverse)for(let k=0;k<nk;k++){u[k]=re[k*nt+j];v[k]=im[k*nt+j]}else{for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){u[y*mx+x]=cube.A[(y*nx+x)*nt+j];v[y*mx+x]=cube.B[(y*nx+x)*nt+j]}F.margin(u,nx,ny,mx,my);F.margin(v,nx,ny,mx,my)}}return [{re:r,im:s,mx,my,inverse},[r.buffer,s.buffer]]},(i,r)=>{const a=i*span,m=r.re.length/nk;for(let j=0;j<m;j++)if(inverse)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){cube.A[(y*nx+x)*nt+a+j]=r.re[j*nk+y*mx+x];cube.B[(y*nx+x)*nt+a+j]=r.im[j*nk+y*mx+x]}else for(let k=0;k<nk;k++){re[k*nt+a+j]=r.re[j*nk+k];im[k*nt+a+j]=r.im[j*nk+k]}progress(low+wide*(++done)*span/nt)},stopped)};
 await turn(false,.45,.07);
 const blocks=[],size=Math.max(1,Math.ceil(knots/24));for(let k=0;k<knots;k+=size){let s=0,m=0;for(let i=0;i<n;i++)for(let j=k;j<Math.min(knots,k+size);j++){s+=cube.VI[i*knots+j];m++}const a=Math.round(k*.04/dt),b=Math.min(nt,Math.round((k+size)*.04/dt));if(b>a)blocks.push({from:a,to:b,v:s/m})}
 const setup={nt,dt,blocks,low:1,high,Q:o.Q,ref:effectFreq(c)},kk=(i,n,d)=>n<2?0:2*Math.PI*(i<=n/2?i:i-n)/(n*d),lot=Math.max(1,Math.ceil(nk/160));done=0;
 await workers.map(Math.ceil(nk/lot),'shift',i=>{const a=i*lot,b=Math.min(nk,a+lot);return [{re:re.slice(a*nt,b*nt),im:im.slice(a*nt,b*nt),ks:Array.from({length:b-a},(_,j)=>Math.hypot(kk((a+j)%mx,mx,sx),kk(Math.floor((a+j)/mx),my,sy))),q:setup}]},(i,r)=>{re.set(r.re,i*lot*nt);im.set(r.im,i*lot*nt);progress(.52+.38*(++done)*lot/nk)},stopped);
 await turn(true,.9,.07);await workers.every('field',{s,e:{o,wave:wavelet(c),cube,heads,ref:1}});
 return heads;
}
const wavelet=c=>({...c,importGrid:undefined,geoHistory:undefined,regional:undefined,layers:undefined,customBodies:undefined});
const nearest=(p,x,y)=>{let k=0,d=1e30;p.shots.forEach((s,i)=>{const e=(s.x-x)**2+(s.y-y)**2;if(e<d-1e-9){d=e;k=i}});return k};
// One shot on the screen, from one survey or both.
async function shot(){
 if(!run)return;const now=run,id=++asked,i=clip(num('fsShot')-1,0,now.plan.shots.length-1),t=performance.now(),on=parts(),many=now.pool.count,get=(w,s,on)=>now.pool.ask(w%many,'shot',{i,list:[{s,on}]}).then(r=>r.list[0]);
 try{const [r,clean,r2]=await Promise.all([get(0,0,on),get(1,0,{reflections:true}),now.plan2?get(2,1,on):null]);if(id!==asked||run!==now)return;now.speed=(performance.now()-t)/(many>2?1.2:2)/r.offset.length;
  shown={...r,i,first:r,second:r2,clean:clean.a,spread:now.plan.spread(i),q:now.plan.shots[i],...(r2?{spread2:now.plan2.spread(i),q2:now.plan2.shots[i]}:{})};choose();$('fsShot').value=i+1;const lines=[...new Set(shown.spread.line)];$('fsLine').min=lines[0];$('fsLine').max=lines.at(-1);if(!lines.includes(num('fsLine')))$('fsLine').value=lines[lines.length>>1];draw();if(val('fsView')==='stack')await pile()}
 catch(e){if(id===asked&&run===now)say(e.message,true)}
}
const minus=(a,b)=>{const d=new Float32Array(a.length);for(let i=0;i<d.length;i++)d[i]=a[i]-b[i];return d};
function choose(){const w=shown.second?val('fsWhich'):'0',{first:a,second:b}=shown;Object.assign(shown,w==='1'?b:a,{a:w==='d'?minus(b.a,a.a):w==='1'?b.a:a.a,by:a.a})}
// Two-way time to a depth below the seabed, along the stacked line.
function timeTo(c,x,y,depth){const f=pre46Column(c,x,y,true).at(-1),end=(c.importGrid?0:earthColumn(c,x,y).water)+depth;let t=0,z=0;for(const l of f.layers){const h=Math.min(l.h,end-z);if(h<=0)break;t+=2*h/l.vp;z+=h}return t+(z<end?2*(end-z)/f.b.vp:0)}
// The line through the chosen shot, stacked from every trace that reflects on it.
let piling=0;
async function pile(){
 if(!run||!shown||running)return;const now=run,id=++piling,on=parts(),y=shown.q.y,mark=[y,JSON.stringify(on)].join();if(piled?.run===now&&piled.mark===mark)return draw();
 const {o,plan:p,grid,res}=now,half=Math.max(grid.sy/2,binY(o)/2),share=o.Ly>0?Math.min(1,2*half/(o.Ly+2*half)):1,keep=Math.min(1,4e4/(p.total*share)),n=p.shots.length,lot=Math.max(1,Math.ceil(n/160)),size=grid.nx*o.ns,sums=[0,1].map(()=>({sum:new Float32Array(size),fold:new Float32Array(size)})),stopped=()=>id!==piling||run!==now||!live();let done=0,last=0,edge=null;piled=null;
 try{
  if(res){const {top,base}=res.o,j=o.Ly>0?clip(Math.round(y/now.c.dy),0,now.c.ny-1):0;edge=Array.from({length:grid.nx},(_,i)=>{const x=Math.min(now.c.nx-1,i*grid.sx/now.c.dx);return [timeTo(now.c,x,j,top),timeTo(now.c,x,j,base)]})}
  const time=edge?(edge[grid.nx>>1][0]+edge[grid.nx>>1][1])/2:.5*(o.ns-1)*o.dt;
  await now.pool.map(Math.ceil(n/lot),'stack',i=>[{from:i*lot,to:Math.min(n,(i+1)*lot),on,want:{y,half,keep,time},both:!!now.plan2}],(i,r)=>{r.list.forEach((q,s)=>{for(let k=0;k<size;k++){sums[s].sum[k]+=q.sum[k];sums[s].fold[k]+=q.fold[k]}});done++;const t=performance.now();if(t-last>150){last=t;say('Stacking the line: '+Math.round(100*done*lot/n)+'%')}},stopped);
  const [a,b]=sums.map(q=>q.sum.map((v,k)=>q.fold[k]?v/q.fold[k]:0));piled={run:now,mark,y,edge,first:a,second:now.plan2?b:null,fold:sums[0].fold};if(piled.second)piled.nrms=change(a,b,o,edge);say('Line stacked.');draw();
 }catch(e){if(e&&id===piling&&run===now)say(e.message,true)}
}
// NRMS of the stacks above the reservoir and from its top to just below it.
function change(a,b,o,edge){const {ns,dt}=o,of=(from,to)=>{let d=0,p=0,q=0;for(let i=0;i<a.length/ns;i++)for(let j=Math.max(0,Math.round(from(i)/dt));j<Math.min(ns,to(i)/dt);j++){const u=a[i*ns+j],v=b[i*ns+j];if(!u||!v)continue;d+=(u-v)**2;p+=u*u;q+=v*v}return p+q?200*Math.sqrt(d)/(Math.sqrt(p)+Math.sqrt(q)):0};return edge?{above:of(i=>.3*edge[i][0],i=>edge[i][0]-.03),in:of(i=>edge[i][0]-.01,i=>edge[i][1]+.06)}:{all:of(()=>0,()=>ns*dt)}}

/* Plots */
const look=studioLook(()=>draw());studioDisplays.add('#fsRecord',{name:'Shot record',fields:look.fields});const geo={};
function frame(id,title,{x,y,xlabel,ylabel,L=54,R=18,T=22,B=34,xt}){
 const {ctx:g,w,h}=studioPlotCanvas($(id)),W=Math.max(20,w-L-R),H=Math.max(20,h-T-B);g.clearRect(0,0,w,h);g.fillStyle=css('--text');g.textAlign='left';g.font='600 11px '+css('--font');g.fillText(title,L,14);
 const f=geo[id]={g,L,T,W,H,x,y,X:v=>L+(v-x[0])/(x[1]-x[0])*W,Y:v=>T+(v-y[0])/(y[1]-y[0])*H};return Object.assign(f,{axes(){g.strokeStyle=css('--line2')||css('--line');g.lineWidth=1;g.strokeRect(L+.5,T+.5,W-1,H-1);g.font='10.5px '+css('--font');g.fillStyle=css('--muted');g.textAlign='center';for(const t of studioTicks(Math.min(...x),Math.max(...x),Math.max(2,W/70))){const p=f.X(t);if(p<L-1||p>L+W+1)continue;g.fillRect(p,T+H,1,4);g.fillText(t,p,T+H+15)}g.fillText(xlabel,L+W/2,T+H+28);g.textAlign='right';for(const t of studioTicks(Math.min(...y),Math.max(...y),Math.max(2,H/34))){const p=f.Y(t);if(p<T-1||p>T+H+1)continue;g.fillRect(L-4,p,4,1);g.fillText(t,L-7,p+4)}g.save();g.translate(11,T+H/2);g.rotate(-Math.PI/2);g.textAlign='center';g.fillText(ylabel,0,0);g.restore()}});
}
const ramp=v=>{const a=[[241,245,243],[122,180,165],[20,96,96],[10,44,66]],p=clip(v,0,1)*3,i=Math.min(2,Math.floor(p));return a[i].map((x,j)=>Math.round(x+(a[i+1][j]-x)*(p-i)))};
function map(){
 const {o,plan:p,fold}=run,km=v=>v/1000,flat=!(o.Ly>0),{nx,ny,a}=fold;let top=0;for(const v of a)top=Math.max(top,v);const unit=run.unit;
 if(flat){const f=frame('fsMap','Fold along the line',{x:[0,km(o.Lx)],y:[top*unit*1.1||1,0],xlabel:'Distance (km)',ylabel:'Traces per midpoint'}),{g}=f;f.axes();g.fillStyle='rgb('+ramp(.5)+')';for(let i=0;i<nx;i++){const x=f.L+i/nx*f.W,y=f.Y(a[i]*unit);g.fillRect(x,y,Math.max(1,f.W/nx),f.T+f.H-y)}if(shown){g.strokeStyle='#c2410c';g.lineWidth=2;const x=f.X(km(shown.q.x));g.beginPath();g.moveTo(x,f.T);g.lineTo(x,f.T+f.H);g.stroke()}return}
 const out=o.kind!=='Towed streamer',pad=.04*o.Lx+(out?o.halo:0),padY=.04*o.Lx+(out?o.haloY:0),W0=o.Lx+2*pad,H0=o.Ly+2*padY,c=$('fsMap'),b=c.getBoundingClientRect(),iw=Math.max(40,b.width-66),ih=Math.max(40,b.height-56),s=Math.min(iw/W0,ih/H0),ex=(iw/s-W0)/2,ey=(ih/s-H0)/2,f=frame('fsMap',(nodal(o)?'Fold, shots and nodes':'Fold and shots')+(fold.exact?'':', estimated'),{x:[km(-pad-ex),km(o.Lx+pad+ex)],y:[km(-padY-ey),km(o.Ly+padY+ey)],xlabel:'Along inline (km)',ylabel:'Across inlines (km)'}),{g}=f,cv=document.createElement('canvas');
 cv.width=nx;cv.height=ny;const m=new ImageData(nx,ny);for(let i=0;i<nx*ny;i++)m.data.set([...ramp(a[i]/(top||1)),255],4*i);cv.getContext('2d').putImageData(m,0,0);g.imageSmoothingEnabled=false;g.drawImage(cv,f.X(0),f.Y(0),f.X(km(o.Lx))-f.X(0),f.Y(km(o.Ly))-f.Y(0));g.save();g.beginPath();g.rect(f.L,f.T,f.W,f.H);g.clip();
 g.fillStyle='rgba(194,65,12,.55)';const dots=nodal(o)?p.guns.x.length:p.shots.length,jump=Math.max(1,Math.ceil(dots/6000));for(let i=0;i<dots;i+=jump){const x=nodal(o)?p.guns.x[i]:p.shots[i].x,y=nodal(o)?p.guns.y[i]:p.shots[i].y;g.fillRect(f.X(km(x))-.7,f.Y(km(y))-.7,1.4,1.4)}if(nodal(o)){g.fillStyle='#fff';g.strokeStyle='#0a2c42';g.lineWidth=1.2;for(const q of p.shots){const x=f.X(km(q.x)),y=f.Y(km(q.y));g.fillRect(x-2.5,y-2.5,5,5);g.strokeRect(x-2.5,y-2.5,5,5)}}
 if(shown){const {spread:r,q,spread2:r2}=shown;if(r2){g.fillStyle='#e09f1f';for(let k=0;k<r2.n;k++)if(!nodal(o)||r2.line[k]===num('fsLine'))g.fillRect(f.X(km(r2.x[k]))-.8,f.Y(km(r2.y[k]))-.8,1.6,1.6)}for(let k=0;k<r.n;k++){if(nodal(o)&&r.line[k]!==num('fsLine'))continue;g.fillStyle=r.line[k]===num('fsLine')?'#1d4ed8':'rgba(29,78,216,.45)';g.fillRect(f.X(km(r.x[k]))-.8,f.Y(km(r.y[k]))-.8,1.6,1.6)}g.fillStyle='#c2410c';g.strokeStyle='#fff';g.lineWidth=1.5;g.beginPath();g.arc(f.X(km(q.x)),f.Y(km(q.y)),5,0,7);g.fill();g.stroke()}
 if(out&&(o.halo||o.haloY)){g.strokeStyle=css('--text');g.lineWidth=1;g.setLineDash([5,3]);g.strokeRect(f.X(0),f.Y(0),f.X(km(o.Lx))-f.X(0),f.Y(km(o.Ly))-f.Y(0));g.setLineDash([])}
 g.restore();f.axes();const w=84,x=f.L+f.W-w-8,y=f.T+f.H-14;g.globalAlpha=.9;g.fillStyle=css('--bg')||'#fff';g.fillRect(x-6,y-15,w+12,26);g.globalAlpha=1;for(let i=0;i<w;i++){g.fillStyle='rgb('+ramp(i/w)+')';g.fillRect(x+i,y+1,1.5,7)}g.fillStyle=css('--text');g.font='10px '+css('--font');g.textAlign='left';g.fillText('Fold 0',x,y-3);g.textAlign='right';g.fillText(fmt(top*unit,2),x+w,y-3);
}
// Traces of the chosen line, or of all lines side by side when Line is empty.
const chosen=()=>{const l=num('fsLine'),out=[];shown.spread.line.forEach((v,k)=>{if(v===l)out.push(k)});return out.length?out:Array.from(shown.spread.line,(_,k)=>k)};
const named=()=>shown.second?[', first survey',', repeat',', repeat − first'][['0','1','d'].indexOf(val('fsWhich'))]:'';
function image(f,s,n,ns){const {g}=f;return {paint(level){const {image,left,top}=studioRaster(g,f.L,f.T,f.W,f.H),field=studioInterpolate((i,j)=>s[i*ns+j],Array.from({length:image.width},(_,i)=>clip((i+.5)*n/image.width-.5,0,n-1)),Array.from({length:image.height},(_,j)=>clip((j+.5)*ns/image.height-.5,0,ns-1)),n,ns);studioRecolor(image,field,look.scale/level,look.lut||grey());g.putImageData(image,left,top);f.axes()}}}
const loud=s=>{const pick=[];for(let i=0;i<s.length;i+=11)if(s[i])pick.push(Math.abs(s[i]));pick.sort((a,b)=>a-b);return pick[Math.floor(.96*pick.length)]||1};
// Colour range of a record: the usual strength of a trace, so a few noisy traces do not hide the others.
const usual=(s,ns)=>{const list=[],step=Math.max(1,Math.ceil(s.length/ns/300))*ns;for(let t=0;t<s.length;t+=step){const v=loud(s.subarray(t,t+ns));if(v!==1)list.push(v)}list.sort((a,b)=>a-b);return list[list.length>>1]||1};
function record(){
 const {o}=run,ns=o.ns,end=(ns-1)*o.dt*1000,gain=val('fsGain');
 if(val('fsView')==='stack'){
  const f=frame('fsRecord','Stacked line through '+(nodal(o)?'node ':'shot ')+(shown.i+1)+named(),{x:[0,o.Lx/1000],y:[0,end],xlabel:'Along inline (km)',ylabel:'Two-way time (ms)'}),{g}=f;if(!piled||piled.run!==run){g.fillStyle=css('--muted');g.font='11px '+css('--font');g.textAlign='center';g.fillText('Stacking the line…',f.L+f.W/2,f.T+f.H/2);f.axes();return}
  const w=piled.second?val('fsWhich'):'0',a=w==='d'?minus(piled.second,piled.first):w==='1'?piled.second:piled.first,scale=loud(F.levelled(piled.first,ns,o.dt,gain));image(f,F.levelled(a,ns,o.dt,gain,piled.first),run.grid.nx,ns).paint(scale);
  if(piled.edge){g.save();g.beginPath();g.rect(f.L,f.T,f.W,f.H);g.clip();g.strokeStyle='#c2410c';g.lineWidth=1.4;g.setLineDash([6,4]);for(const k of [0,1]){g.beginPath();piled.edge.forEach((e,i)=>g[i?'lineTo':'moveTo'](f.X(i*run.grid.sx/1000),f.Y(1000*e[k])));g.stroke()}g.restore()}return;
 }
 const k=chosen(),land=o.kind!=='Towed streamer',take=b=>{const a=new Float32Array(k.length*ns);k.forEach((t,i)=>a.set(b.subarray(t*ns,(t+1)*ns),i*ns));return a},by=take(shown.by),diff=shown.second&&val('fsWhich')==='d',a=take(shown.a),s=F.levelled(a,ns,o.dt,gain,diff?by:a),signed=k.map(t=>land?Math.sign(shown.spread.x[t]-shown.q.x||1)*shown.offset[t]:shown.offset[t]);
 const along=land?k.map(t=>shown.spread.x[t]-shown.q.x):signed,one=k.length>1&&along.at(-1)>along[0]&&new Set(k.map(t=>shown.spread.line[t])).size===1;
 const f=frame('fsRecord',(nodal(o)?'Node ':'Shot ')+(shown.i+1)+(o.Ly>0?', '+(nodal(o)?'shot line ':land?'receiver line ':'cable ')+num('fsLine'):'')+named(),{x:one?[along[0],along.at(-1)]:[1,k.length],y:[0,end],xlabel:one?(land?'Distance along the line from the '+(nodal(o)?'node':'shot')+' (m)':'Offset (m)'):(nodal(o)?'Shot':'Channel')+'. Offsets '+fmt(signed[0])+' to '+fmt(signed.at(-1))+' m',ylabel:'Time (ms)'});image(f,s,k.length,ns).paint(usual(diff?F.levelled(by,ns,o.dt,gain):s,ns));
}
// The record or the stacked line on view, for the main window.
function output(){
 if(!run||!shown)return null;const {o}=run,ns=o.ns,gain=val('fsGain'),base={h:ns,ylabel:'Time (ms)',y:j=>j*o.dt*1000,sy:o.dt*1000,uy:'ms',ux:'m',unit:'relative amplitude'};
 if(val('fsView')==='stack'){if(!piled||piled.run!==run)return null;const w=piled.second?val('fsWhich'):'0',a=F.levelled(w==='d'?minus(piled.second,piled.first):w==='1'?piled.second:piled.first,ns,o.dt,gain,piled.first),top=loud(F.levelled(piled.first,ns,o.dt,gain));return [{...base,w:run.grid.nx,get:(i,j)=>a[i*ns+j],lo:-top,hi:top,title:'Stacked line through '+(nodal(o)?'node ':'shot ')+(shown.i+1)+named(),xlabel:'Distance (m)',ylabel:'Two-way time (ms)',x:i=>Math.round(i*run.grid.sx),sx:run.grid.sx}]}
 const k=chosen(),n=k.length,land=o.kind!=='Towed streamer',take=b=>{const a=new Float32Array(n*ns);k.forEach((t,i)=>a.set(b.subarray(t*ns,(t+1)*ns),i*ns));return a},by=take(shown.by),diff=shown.second&&val('fsWhich')==='d',a=F.levelled(take(shown.a),ns,o.dt,gain,diff?by:undefined),top=usual(diff?F.levelled(by,ns,o.dt,gain):a,ns),along=k.map(t=>land?shown.spread.x[t]-shown.q.x:shown.offset[t]);
 return [{...base,w:n,get:(i,j)=>a[i*ns+j],lo:-top,hi:top,title:(nodal(o)?'Node ':'Shot ')+(shown.i+1)+(o.Ly>0?', '+(nodal(o)?'shot line ':land?'receiver line ':'cable ')+num('fsLine'):'')+named(),xlabel:land?'Distance from the '+(nodal(o)?'node':'shot')+' (m)':'Offset (m)',x:i=>Math.round(along[i]),sx:n>1?Math.abs(along.at(-1)-along[0])/(n-1):0}];
}
// Places of the record on view, in metres of the model.
function marks(){if(!run||!shown||val('fsView')==='stack')return null;const node=nodal(run.o),bed=node?seabed(run.c,clip(shown.q.x/run.c.dx,0,run.c.nx-1),run.c.ny>1?clip(shown.q.y/run.c.dy,0,run.c.ny-1):0):0;return {sources:[{x:shown.q.x,y:shown.q.y,z:bed}],receivers:chosen().map(t=>({x:shown.spread.x[t],y:shown.spread.y?.[t],z:0}))}}
let tone=null;const grey=()=>tone||(tone=(()=>{const p=paletteLUT(),n=p.length/ (p.length%3?4:3),w=p.length/n,a=p.slice();for(let i=0;i<n;i++)for(let j=0;j<3;j++)a[i*w+j]=Math.round(255-255*i/(n-1));return a})());
function spectrum(a,ns){let n=2;while(n<ns)n*=2;const sum=new Float64Array(n/2),step=Math.max(ns,ns*Math.ceil(a.length/ns/80));for(let s=0;s<a.length;s+=step){const r=new Float64Array(n),i=new Float64Array(n);r.set(a.subarray(s,s+ns));qFFT(r,i);for(let k=0;k<n/2;k++)sum[k]+=r[k]**2+i[k]**2}return {sum,n}}
function below(){
 const {o}=run,dt=o.dt;
 if(val('fsLower')==='ground'&&run.surface){
  const y=shown.q.y,n=240,p=Array.from({length:n+1},(_,i)=>({x:o.Lx*i/n,...run.surface(o.Lx*i/n,y)})),hi=Math.max(...p.map(q=>q.height)),lo=Math.min(...p.map(q=>q.height-q.thick)),m=.12*(hi-lo)+1,f=frame('fsBelow','Ground and weathered layer through the shot',{x:[0,o.Lx/1000],y:[hi+m,lo-m],xlabel:'Along inline (km)',ylabel:'Height (m)'}),{g}=f,area=(top,low,colour)=>{g.fillStyle=colour;g.beginPath();p.forEach((q,i)=>g[i?'lineTo':'moveTo'](f.X(q.x/1000),f.Y(top(q))));[...p].reverse().forEach(q=>g.lineTo(f.X(q.x/1000),low(q)));g.fill()};
  area(q=>q.height,()=>f.T+f.H,'#c9a86a');area(q=>q.height-q.thick,()=>f.T+f.H,'#8d9a94');g.fillStyle='#c2410c';g.beginPath();g.arc(f.X(shown.q.x/1000),f.Y(run.surface(shown.q.x,y).height),4,0,7);g.fill();f.axes();return;
 }
 const A=spectrum(shown.a,o.ns),B=spectrum(shown.clean,o.ns),half=A.n/2,df=1/(A.n*dt),top=Math.max(...A.sum),db=v=>10*Math.log10(Math.max(1e-30,v/top)),end=Math.min(.5/dt,2*waveHigh(run.c)),f=frame('fsBelow','Amplitude spectrum (dB)',{x:[0,end],y:[3,-60],xlabel:'Frequency (Hz)',ylabel:'dB'}),{g}=f;f.axes();g.save();g.beginPath();g.rect(f.L,f.T,f.W,f.H);g.clip();for(const [s,c] of [[A.sum,'#1f2937'],[B.sum,'#0f8a6b']]){g.strokeStyle=c==='#1f2937'?css('--text'):c;g.lineWidth=1.6;g.beginPath();for(let k=0;k<half;k++){let v=0,m=0;for(let j=Math.max(0,k-2);j<=Math.min(half-1,k+2);j++){v+=s[j];m++}g[k?'lineTo':'moveTo'](f.X(k*df),f.Y(db(v/m)))}g.stroke()}g.restore();
 g.font='10.5px '+css('--font');g.textAlign='right';let x=f.L+f.W;for(const [name,c] of [['Clean reflections','#0f8a6b'],['Record',css('--text')]]){g.fillStyle=css('--text');g.fillText(name,x,f.T-8);x-=g.measureText(name).width+17;g.fillStyle=c;g.fillRect(x,f.T-13,12,2.5);x-=10}
}
// Before the first shot: the layout on the map, and the earth with the middle shot and its receivers.
function first(){
 const now=running?null:plan(),P=studioFirst,c=D.c,mid=now?.p.shots[now.p.shots.length>>1],s=mid&&now.p.spread(now.p.shots.length>>1),o=now?.o;
 if(!P.earth($('fsRecord'),{note:running?'The first record is on its way.':'Press Shoot. Each record appears here.',line:c.ny>1?mid?mid.y/c.dy:c.ny>>1:null,title:'The earth below the middle shot',over:(f,g)=>{if(!s)return;const jump=Math.max(1,Math.ceil(s.n/60));for(let k=0;k<s.n;k+=jump)if(!(o.Ly>0)||Math.abs(s.y[k]-mid.y)<.1*o.Ly)P.spike(f,g,s.x[k],s.z[k]||0);P.star(f,g,mid.x,mid.z||0)}}))P.wait($('fsRecord'),'The earth','Wait until the model is up to date.');
 P.wait($('fsBelow'),'Spectrum of the shot','');
 if(!s)return P.wait($('fsMap'),'Survey map','');if(!(o.Ly>0)){P.seismic($('fsMap'),{title:'The seismic of the model now'});return}
 const w=o.Lx,h=o.Ly,all=[-.02*w,1.02*w,-.04*h,1.04*h];for(let k=0;k<s.n;k++){all[0]=Math.min(all[0],s.x[k]);all[1]=Math.max(all[1],s.x[k]);all[2]=Math.min(all[2],s.y[k]);all[3]=Math.max(all[3],s.y[k])}
 const f=studioKit.plot($('fsMap'),'The plan: '+now.p.shots.length.toLocaleString('en')+(nodal(o)?' nodes':' shots'),{x:[all[0]/1000,all[1]/1000],y:[all[2]/1000,all[3]/1000],xlabel:'Along inline (km)',ylabel:'Across inlines (km)'});f.inside(g=>{g.fillStyle='rgba(46,140,110,.28)';g.fillRect(f.X(0),f.Y(0),f.X(w/1000)-f.X(0),f.Y(h/1000)-f.Y(0));const q=now.p.shots,j=Math.max(1,Math.ceil(q.length/5000));g.fillStyle='#e0703a';for(let i=0;i<q.length;i+=j)g.fillRect(f.X(q[i].x/1000)-1,f.Y(q[i].y/1000)-1,2,2);g.fillStyle='#6fd3ff';const e=Math.max(1,Math.ceil(s.n/5000));for(let i=0;i<s.n;i+=e)g.fillRect(f.X(s.x[i]/1000)-1,f.Y(s.y[i]/1000)-1,2.4,2.4);g.fillStyle='#ffd23f';g.beginPath();g.arc(f.X(mid.x/1000),f.Y(mid.y/1000),5,0,7);g.fill()});f.axes();studioKit.names(f,[['Shots','#e0703a'],['Receivers of one shot','#6fd3ff']])}
function draw(){
 window.studioResults?.changed('field');if(!live())return;if(!box.open){if(run&&shown)readOut();return}if(!run||!shown||owner!==D){for(const id of ['fsMap','fsRecord','fsBelow']){const {ctx,w,h}=studioPlotCanvas($(id));ctx.clearRect(0,0,w,h)}if(D)first();$('fsRead').textContent='';return}
 map();record();below();readOut();
}
function readOut(){
 const {o,plan:p,plan2:p2}=run,dead=shown.first.dead.reduce((a,v)=>a+v,0);let e=0,d=0;for(let i=0;i<shown.a.length;i++){e+=shown.clean[i]**2;d+=shown.first.a[i]**2}const late=[...shown.to].map((v,k)=>1000*(v+shown.from[k])),n=p.total*(p2?2:1);let miss=0;if(p2){const {q,q2,spread:r,spread2:s}=shown;for(let k=0;k<r.n;k++)miss+=(Math.hypot(q.x-q2.x,q.y-q2.y)+Math.hypot(r.x[k]-s.x[k],r.y[k]-s.y[k]))/r.n}const v=val('fsView')==='stack'&&piled?.run===run&&piled.nrms;
 $('fsRead').textContent=(v?(v.all!==undefined?'NRMS of the stacks '+fmt(v.all)+'%. ':'NRMS of the stacks: '+fmt(v.above)+'% above the reservoir, '+fmt(v.in)+'% in it. '):'')+(p2?'Shots and receivers of a trace moved '+fmt(miss,2)+' m in total. ':'')+'Clean reflections hold '+fmt(100*Math.min(1,e/(d||1)),2)+'% of the energy.'+(dead?' '+dead+' dead '+(nodal(o)?'traces.':'channels.'):'')+(o.kind==='Land'?' Near-surface delays '+fmt(Math.min(...late),2)+' to '+fmt(Math.max(...late),2)+' ms.':'')+(run.speed?(p2?' Both surveys take about ':' The whole survey takes about ')+time(run.speed*n/run.pool.count/1000)+' to save.':'');
}
const time=s=>s<60?Math.max(1,Math.round(s))+' s':s<5400?Math.round(s/60)+' min':fmt(s/3600,2)+' h';

/* Files */
async function target(name){
 if(typeof showSaveFilePicker==='function')try{const w=await (await showSaveFilePicker({suggestedName:name})).createWritable();return {write:b=>w.write(b),close:()=>w.close(),drop:()=>w.abort()}}catch(e){if(e.name==='AbortError')return null}
 const list=[];return {write:b=>{list.push(new Blob([b]))},close:()=>download(name,list,'application/octet-stream'),drop(){}};
}
function segy(now,turn,i,r,clean,first){
 const {o,c}=now,p=turn?now.plan2:now.plan,q=p.shots[i],s=p.spread(i),node=nodal(o),spot=(x,y)=>{const g=geom(c,x/c.dx,c.ny>1?y/c.dy:0,0);return [g.mx,g.my]},here=spot(q.x,q.y),S=now.surfaces[turn]?.(q.x,q.y),land=!!S,on=clean?'REFLECTIONS ONLY, NO DELAYS, NO NOISE':Object.entries(now.on).filter(a=>a[1]&&!(land?['multiples','ghosts']:['surface',...(node||now.plan2?[]:['statics'])]).includes(a[0])).map(a=>a[0]==='statics'&&!land?'water changes':a[0]).join(', ').toUpperCase(),deep=node?Math.max(0,earthColumn(c,clip(q.x/c.dx,0,c.nx-1),c.ny>1?clip(q.y/c.dy,0,c.ny-1):0).water):0;
 const text=['SEISMODEL STUDIO '+document.querySelector('meta[name=version]').content+' / SYNTHETIC FIELD SURVEY',(land?'LAND, ORTHOGONAL LINES':node?'OCEAN-BOTTOM NODES, '+o.part.toUpperCase():'TOWED STREAMER')+' / '+p.shots.length+(node?' NODES':' SHOTS')+' X '+p.most+(node?' SHOTS':' CHANNELS'),on.slice(0,76),...(now.plan2?[(turn?'REPEAT':'FIRST')+' OF TWO SURVEYS, TRACES IN THE SAME ORDER'+(now.res?' / RESERVOIR '+(turn?'AFTER '+fmt(now.res.r.frames[Number(now.date)].t)+' YEARS':'BEFORE'):'')]:[]),land?'VERTICAL MOTION / ZERO TIME IS THE PEAK OF THE WAVELET':(node&&o.part==='Vertical'?'VERTICAL MOTION, UP IS POSITIVE':'PRESSURE')+' / ZERO TIME IS THE PEAK OF THE WAVELET','DIPS AND DIFFRACTIONS FROM THE ZERO-OFFSET FIELD OF THE MODEL','OFFSET: MOVEOUT WITH RMS VELOCITY, AVO WITH INTERCEPT AND GRADIENT',node?'NODE GATHERS: SHOT IN BYTES 9-12, NODE IN 13-16, SHOT POINT IN 17-20':'SHOT IN BYTES 9-12, CHANNEL IN 13-16, SHOT POINT IN 17-20','CDP COORDINATES ARE THE MIDPOINTS / DEAD TRACES HAVE CODE 2 IN 29-30',...(land?['ELEVATIONS IN 41-48, CENTIMETRES ABOVE THE DATUM','BYTES 99-104: SOURCE, RECEIVER AND TOTAL STATIC IN MS','ADD THE TOTAL STATIC TO TRACE TIME TO REACH THE DATUM']:['DEPTHS OF RECEIVERS AND SOURCE IN 41-44 AND 49-52, CENTIMETRES'])];
 const b=waveSegy(Array.from({length:s.n},(_,k)=>{const there=spot(s.x[k],s.y[k]),[sx,sy]=node?there:here,[gx,gy]=node?here:there,il=c.ny>1?Math.round((q.y+s.y[k])/2/c.dy):0,xl=Math.round((q.x+s.x[k])/2/c.dx),h=geom(c,clip(xl,0,c.nx-1),clip(il,0,c.ny-1),0);return {data:r.a.subarray(k*o.ns,(k+1)*o.ns),ffid:node?s.gun[k]+1:i+1,channel:node?i+1:k+1,id:!clean&&r.dead[k]?2:node?o.part==='Vertical'?12:11:1,offset:r.offset[k],sx,sy,gx,gy,sourceDepth:land?0:o.sourceDepth,receiverDepth:land?-r.high[k]:node?deep:s.z[k],cdp:clip(il,0,c.ny-1)*c.nx+clip(xl,0,c.nx-1)+1,il:h.il,xl:h.xl}}),o.ns,o.dt*1000,text,first),v=new DataView(b);
 v.setInt16(3212,Math.min(32767,p.most));v.setInt16(3228,node?7:1);for(let k=0;k<s.n;k++){const at=3600+k*(240+4*o.ns);v.setInt32(at+16,node?s.station[k]:q.point);if(land){v.setInt32(at+44,Math.round(100*S.height));const a=clean||!now.on.statics?0:-Math.round(1000*S.delay),e=clean||!now.on.statics?0:-Math.round(1000*r.to[k]);v.setInt16(at+98,a);v.setInt16(at+100,e);v.setInt16(at+102,clean||!now.on.statics?0:-Math.round(1000*(S.delay+r.to[k])))}}
 return b;
}
// Several files go to one folder. Files that are there already stay: the new ones get a number.
async function targets(names){
 if(names.length===1)return [await target(names[0])];if(typeof showDirectoryPicker!=='function'){const out=[];for(const n of names)out.push(await target(n));return out}
 let dir;try{dir=await showDirectoryPicker({mode:'readwrite'})}catch(e){if(e.name==='AbortError')return [null];throw e}
 const there=async n=>{try{await dir.getFileHandle(n);return true}catch{return false}},name=(n,k)=>k?n.replace('.sgy','_'+(k+1)+'.sgy'):n;let k=0;while((await Promise.all(names.map(n=>there(name(n,k))))).some(Boolean))k++;
 return Promise.all(names.map(async n=>{const w=await (await dir.getFileHandle(name(n,k),{create:true})).createWritable();return {write:b=>w.write(b),close:()=>w.close(),drop:()=>w.abort()}}));
}
async function save(one){
 if(!run||running)return;const now={...run,on:parts(),date:again()},only=shown?.i??0,both=$('fsClean').checked,name='field_'+(now.o.kind==='Land'?'land':nodal(now.o)?'nodes':'marine')+(one?(nodal(now.o)?'_node_':'_shot_')+(only+1):''),want=[];for(const s of now.plan2?[0,1]:[0])for(const clean of both?[false,true]:[false])want.push({s,clean,on:clean?{reflections:true}:now.on,name:name+(now.plan2?s?'_repeat':'_first':'')+(clean?'_clean':'')+'.sgy'});
 let out;try{out=await targets(want.map(w=>w.name))}catch(e){return say(e.message,true)}if(out.some(w=>!w)||running)return;
 const id=++job,stopped=()=>id!==job,n=one?1:now.plan.shots.length,from=performance.now();piling++;busyUi(true);let last=0;
 try{const first=want.map(()=>0);await now.pool.map(n,'shot',i=>[{i:one?only:i,list:want}],async(k,r)=>{const i=one?only:k;for(let f=0;f<want.length;f++){const b=segy(now,want[f].s,i,r.list[f],want[f].clean,first[f]);await out[f].write(k?new Uint8Array(b,3600):new Uint8Array(b));first[f]+=r.list[f].offset.length}const t=performance.now();if(t-last>100){last=t;$('fsProgress').value=(k+1)/n;say('Saving '+(nodal(now.o)?'node ':'shot ')+(k+1).toLocaleString('en')+' of '+n.toLocaleString('en')+(k>8?', '+time((t-from)/1000*(n-k-1)/(k+1))+' left':''));await wait()}},stopped,true);for(const w of out)await w.close();busyUi(false);const what=nodal(now.o)?'node':'shot';say(n.toLocaleString('en')+' '+what+(n===1?'':'s')+' saved in '+want.length+(want.length===1?' file, ':' files, ')+time((performance.now()-from)/1000)+'.')}
 catch(e){for(const w of out)try{await w.drop()}catch{}busyUi(false);e===null||stopped()?say('Saving stopped.'):say(e.message,true)}
}
function table(){
 const {c}=run,spot=(x,y)=>{const g=geom(c,x/c.dx,c.ny>1?y/c.dy:0,0);return [g.mx.toFixed(2),g.my.toFixed(2)]},rows=['type,number,line,point,x,y,ground_height_m,weathered_layer_m,delay_ms,survey'];
 [run.plan,run.plan2].forEach((p,t)=>{if(!p)return;const s=run.surfaces[t],line=(kind,n,q,x,y)=>{const g=s?.(x,y);return [kind,n,q.line,q.point,...spot(x,y),...(g?[g.height.toFixed(2),g.thick.toFixed(2),(1000*g.delay).toFixed(3)]:['','','']),t+1].join(',')};
  p.shots.forEach((q,i)=>rows.push(line(p.nodes?'node':'shot',i+1,q,q.x,q.y)));if(p.guns)p.guns.x.forEach((x,k)=>rows.push(line('shot',k+1,{line:Math.floor(k/p.cols)+1,point:k%p.cols+1},x,p.guns.y[k])));if(p.receivers)for(let k=0;k<p.rows*p.cols;k++)rows.push(line('receiver',k+1,{line:Math.floor(k/p.cols)+1,point:k%p.cols+1},p.receivers[2*k],p.receivers[2*k+1]))});
 download('field_geometry.csv',[rows.join('\n')+'\n'],'text/csv')}
function picture(){const [m,r,b]=['fsMap','fsRecord','fsBelow'].map($),cv=document.createElement('canvas'),gap=Math.round(14*m.width/m.clientWidth);cv.width=m.width+gap+r.width;cv.height=r.height;const g=cv.getContext('2d');g.fillStyle=css('--bg')||'#fff';g.fillRect(0,0,cv.width,cv.height);g.drawImage(m,0,0);g.drawImage(b,0,cv.height-b.height);g.drawImage(r,m.width+gap,0);cv.toBlob(b=>download('field_survey.png',[b],'image/png'))}

function open(date){if(!box.open)box.showModal();dates();if(date){$('fsAgain').value=String(date);if(owner!==D&&sea())$('fsKind').value='Ocean-bottom nodes'}if(D&&owner!==D){run?.pool.close();run=shown=null;if(!running){const water=sea();if(!sized&&!date)$('fsKind').value=water?'Towed streamer':'Land';say('')}}busyUi(running);draw()}
$('fsForm').onsubmit=e=>{e.preventDefault();start()};$('fsStop').onclick=()=>{job++;if(run)return;say('Stopping…')};$('fsClose').onclick=()=>box.close();box.addEventListener('close',()=>{job++;piling++});
$('fsForm').addEventListener('change',()=>{plan();if(run&&!running)say('Press Shoot to use the new settings.')});
$('fsShot').onchange=shot;$('fsParts').onchange=shot;for(const id of ['fsLine','fsGain','fsLower'])$(id).onchange=()=>draw();$('fsWhich').onchange=()=>{if(shown){choose();draw()}};$('fsView').onchange=()=>{draw();if(val('fsView')==='stack')pile()};
$('fsMap').onclick=e=>{const f=geo.fsMap;if(!run||!f||running)return;const b=$('fsMap').getBoundingClientRect(),x=1000*(f.x[0]+(e.clientX-b.left-f.L)/f.W*(f.x[1]-f.x[0])),y=run.o.Ly>0?1000*(f.y[0]+(e.clientY-b.top-f.T)/f.H*(f.y[1]-f.y[0])):0;$('fsShot').value=nearest(run.plan,x,y)+1;shot()};
$('fsSave').onclick=()=>save(false);$('fsOne').onclick=()=>save(true);$('fsCsv').onclick=table;$('fsPng').onclick=picture;
new ResizeObserver(()=>draw()).observe($('fsGrid'));document.addEventListener('studio-draw',()=>{if(box.open){plan();draw()}});
return {open,get state(){return run?owner===D?'current':'old':'none'},get run(){return run},get shown(){return shown},get stack(){return piled},panels:output,marks};
})();
window.studioFieldSurvey=studioFieldSurvey;

// Window of the prestack line: run, angle stacks, AVO sections, the chosen gather, and SEG-Y.
const studioPrestackLine=(()=>{
'use strict';
const box=$('prestackLine'),clip=(v,a,b)=>Math.max(a,Math.min(b,v)),fmt=(v,d=3)=>String(Number(v.toPrecision(d))),css=k=>getComputedStyle(document.documentElement).getPropertyValue(k).trim(),say=(t,bad)=>{$('plStatus').textContent=t;$('plStatus').style.color=bad?'#c0392b':''},pause=()=>new Promise(r=>setTimeout(r));
const VIEWS={full:['Full stack','Mean of all live traces'],near:['Near','Mean of the near angles'],mid:['Mid','Mean of the middle angles'],far:['Far','Mean of the far angles'],change:['Far − near','Far stack minus near stack'],A:['Intercept','Amplitude at normal incidence, from a line fitted to amplitude against sin²θ at every time'],B:['Gradient','Change of amplitude with sin²θ'],fluid:['Fluid factor','Distance of intercept and gradient from the background trend of the whole line']},KEPT=['full','near','mid','far','A','B'],STRIP=20;
let owner=null,line=null,job=0,running=false,view='full',zoom={x:0,y:0,zx:1,zy:1},pick={i:0,k:-1},geo={},field=null,timer=0,shown=null,seconds=null,derived={};
const taps=lineTaps();
{const roots=studioPerf.prestackRoots;studioPerf.prestackRoots=()=>[...roots(),line,shown];}

/* Settings */
const number=id=>{const v=$(id).value.trim();return v===''?NaN:Number(v)};
function wrong(id,text){const e=Error(text);e.field=id;return e}
function processing(){
 const angles=['plNear','plMid','plFar'].map(number);if(!angles.every(Number.isFinite)||!(angles[0]>0&&angles[0]<angles[1]&&angles[1]<angles[2]&&angles[2]<90))throw wrong('plNear','The angle ranges must increase and stay below 90°.');
 const mute=number('plMute')/100;if(!(mute>0&&mute<=5))throw wrong('plMute','The stretch mute must be from 1 to 500%.');
 return {angles,mute,correct:$('plCorrect').value};
}
function settings(){
 if(!D)throw Error('Generate a model first.');
 const c=D.c,cross=c.ny>1&&$('plWay').value==='crossline',n=cross?c.ny:c.nx,across=cross?c.nx:c.ny,first=cross?c.il:c.xl,lead=cross?c.xl:c.il,at=c.ny>1?Math.round((number('plAt')-lead)/c.step):0,a=Math.round((number('plFrom')-first)/c.step),b=Math.round((number('plTo')-first)/c.step),step=number('plStep');
 if(!(at>=0&&at<across))throw wrong('plAt','Enter '+(cross?'a crossline':'an inline')+' from '+lead+' to '+(lead+(across-1)*c.step)+'.');
 if(!(a>=0&&b<n&&a<=b))throw wrong('plFrom','The line runs from '+first+' to '+(first+(n-1)*c.step)+'.');
 if(!(Number.isInteger(step)&&step>0))throw wrong('plStep','Enter a whole number of midpoints.');
 const source=$('plSource').value,shots=source!=='local',axis=shots?'offset':$('plAxis').value,mode=shots?'PP':$('plMode').value,count=number('plCount'),max=number('plMax'),dt=number('plDt')/1000,noise=shots?0:number('plNoise'),p=processing();
 if(!(Number.isInteger(count)&&count>=3&&count<=221))throw wrong('plCount','Use 3 to 221 traces per gather.');
 if(!(max>0&&(axis==='offset'||max<=80)))throw wrong('plMax',axis==='angle'?'The largest angle must be above 0 and at most 80°.':'The farthest offset must be above 0.');
 if(!(dt>=.00025&&dt<=.016))throw wrong('plDt','The interval must be from 0.25 to 16 ms.');
 if(!(noise>=0&&noise<=1))throw wrong('plNoise','The noise must be from 0 to 1.');
 const places=[];for(let i=a;i<=b;i+=step)places.push(cross?{x:at,y:i,n:first+i*c.step}:{x:i,y:at,n:first+i*c.step});
 if(shots&&cross)throw wrong('plWay','Shots run along inlines. Choose Inline, or gathers from Local layers.');
 const freq=number('plFreq');if(shots&&!(freq>0&&freq<=200))throw wrong('plFreq','The frequency must be above 0 and at most 200 Hz.');
 if(!shots)waveValidate({...c,domain:'Time',dt:dt*1000});
 const wave=shots?{wave:'Ricker',freq,phase:0}:Object.fromEntries(['wave',...wavePreviewParameters].map(k=>[k,c[k]])),o={axis,mode,count,max,dt,noise,...p};
 let length=number('plLength')/1000;if($('plLength').value.trim()==='')length=reach(c,places,o,wave);else if(!(length>=.05))throw wrong('plLength','The record must be at least 50 ms long.');
 o.ns=Math.round(length/dt)+1;if(o.ns>32767)throw wrong('plLength','The record has more than 32,767 samples. Use a longer interval or a shorter record.');
 o.fit=o.angles[2];const s={c,cross,at,places,o,wave,source};if(!shots)return s;
 const free=$('plSurface').value==='free',shotDepth=number('plShotDepth'),receiverDepth=number('plReceiverDepth'),margin=number('plMargin');
 if(free&&!(shotDepth>0&&receiverDepth>0))throw wrong('plShotDepth','Below a free surface, both depths must be above 0.');if(source==='waves'&&!(margin>=0))throw wrong('plMargin','Enter a distance of 0 m or more.');
 o.fluid=$('plRock').value==='acoustic';s.free=free;
 s.run=studioShotLine.plan({c,y:at,bins:places.map(p=>p.x*c.dx),spacing:step*c.dx,max,count,freq,ns:o.ns,dt,rays:source==='rays',elastic:!o.fluid,free,shotDepth,receiverDepth,margin:source==='waves'?margin:0});
 o.count=s.run.geometry.count;o.max=s.run.geometry.max;s.depths=s.run.depths.map(z=>Number(z.toFixed(2)));return s;
}
// Time of the deepest reflection at the farthest trace, over a few midpoints.
function reach(c,places,o,wave){
 let end=0;for(const f of [0,.25,.5,.75,1]){const p=places[Math.round(f*(places.length-1))],e=column(c,p).at(-1);let r=null;for(let m=o.axis==='offset'?o.max:0;!r&&m>=0;m-=o.max/4)r=pre46OffsetRay(e.layers,m,o.mode);end=Math.max(end,r?.t||0)}
 return Math.ceil((end+waveHalf(wave)+.05)*20)/20;
}
const column=(c,p)=>pre46Column(c,p.x,p.y,true,1);
const bytes=s=>s.places.length*s.o.count*s.o.ns*4,size=n=>n<1e6?Math.ceil(n/1000)+' kB':n<1e9?fmt(n/1e6,3)+' MB':fmt(n/1e9,3)+' GB';
function plan(){
 clearTimeout(timer);for(const n of box.querySelectorAll('[aria-invalid]'))n.removeAttribute('aria-invalid');
 const kind=$('plSource').value,shots=kind!=='local';for(const [name,on] of [['shots',shots],['local',!shots],['waves',kind==='waves'],['free',shots&&$('plSurface').value==='free']])for(const e of box.querySelectorAll('[data-'+name+']'))e.hidden=!on;
 $('plNote').textContent=shots?'Shots of one midpoint are sorted into its gather, so dips and diffractions are included and stay unmigrated. '+(kind==='waves'?'The wave equation adds refractions, internal multiples and, with a free surface, ghosts and surface multiples. The direct wave is modelled alone and taken out. ':'Rays leave out the direct wave, multiples and refractions. ')+'Times, angles and spreading are corrected for level layers below the midpoint, so AVO values hold where dips are small.':'Each gather uses level layers below its midpoint, like migrated gathers. Dips, diffractions and multiples are left out.';
 const angle=!shots&&$('plAxis').value==='angle';$('plMaxName').textContent=angle?'Largest angle (°)':'Farthest offset (m)';$('plCorrectRow').hidden=$('plMuteRow').hidden=angle;$('plWayRow').hidden=$('plAtRow').hidden=!D||D.c.ny<2;
 const cross=$('plWay').value==='crossline'&&D?.c.ny>1;$('plFromName').textContent='From '+(cross?'inline':'crossline');$('plToName').textContent='To '+(cross?'inline':'crossline');
 if(running)return;
 try{const s=settings(),n=s.places.length,g=s.run?.geometry;$('plPlan').textContent=(g?g.shots.length.toLocaleString('en')+(g.shots.length===1?' shot':' shots every '+fmt(g.spacing,5)+' m')+', offsets every '+fmt(2*g.half,5)+' m to '+fmt(g.max,5)+' m. '+(s.free&&s.source==='waves'?'On the grid, the source is '+fmt(s.depths[0],3)+' m and the receivers are '+fmt(s.depths[1],3)+' m deep. ':''):'')+n.toLocaleString('en')+(n===1?' gather, ':' gathers, ')+(n*s.o.count).toLocaleString('en')+' traces of '+Math.round((s.o.ns-1)*s.o.dt*1000)+' ms. SEG-Y file: '+size(3600+n*s.o.count*(240+4*s.o.ns))+'.';$('plRun').disabled=false;timer=setTimeout(()=>guess(s),350)}
 catch(e){$('plPlan').textContent=e.message;if(e.field)$(e.field).setAttribute('aria-invalid','true');$('plRun').disabled=true}
}
// The run time follows from one gather in the middle of the line, timed in a worker.
async function guess(s){
 if(running||!box.open||typeof Worker!=='function')return;const text=$('plPlan').textContent,about=t=>{$('plPlan').textContent=text+' About '+(t<1?'1 s':t<90?Math.ceil(t)+' s':t<5400?Math.ceil(t/60)+' min':fmt(t/3600,2)+' h')+'.'};if(s.run){const t=studioShotLine.seconds(s.run);if(t)about(t);return}const id=++job,from=performance.now(),p=s.places[s.places.length>>1];
 try{const rock=column(s.c,p),build=performance.now()-from;let ms=0;await compute({...s,places:[p]},()=>id!==job,(i,r)=>{ms=r.ms},[rock]);if(id!==job||running)return;const t=s.places.length*(build+ms/threads(s))/1000;about(t)}catch{}
}
const threads=s=>Math.max(1,Math.min(8,cpuCount(),s.places.length));

/* Run. Gathers reach the caller in the order of the line. */
async function compute(s,stopped,take,ready){
 const {c,places,o,wave}=s,n=places.length,wait=new Map();let next=0,due=0,fail=null,url=null;const crew=[],count=threads(s);
 const one=i=>ready?.[i]||column(c,places[i]),give=async(i,r)=>{wait.set(i,r);while(!fail&&wait.has(due)){const q=wait.get(due);wait.delete(due);await take(due++,q)}};
 try{
  if(typeof Worker==='function')try{url=URL.createObjectURL(new Blob([lineWorkerSource()],{type:'text/javascript'}));for(let i=0;i<count;i++)crew.push(new Worker(url))}catch{for(const w of crew)w.terminate();crew.length=0}
  if(!crew.length){for(let i=0;i<n;i++){if(stopped())return false;const given=await s.given?.(i),{raw,moves}=lineModel(one(i),o,wave,c.seed*7919+places[i].y*c.nx+places[i].x,given);await give(i,{raw,moves,p:lineProcess(raw,moves,o,taps)});await pause()}return true}
  const memory=crew.length*o.count*o.ns*8;studioPerf.workerBytes+=memory;let turn=Promise.resolve();
  try{await Promise.all(crew.map(async w=>{
   while(next<n&&!fail&&!stopped()){
    // Finished gathers that wait for an earlier one stay few.
    if(next-due>4*crew.length){await new Promise(r=>setTimeout(r,4));continue}
    const i=next++;try{const given=await s.given?.(i);if(stopped())return;const interfaces=one(i),r=await new Promise((ok,no)=>{const watch=setInterval(()=>{if(stopped()||fail){clearInterval(watch);ok(null)}},60);w.onmessage=({data})=>{clearInterval(watch);data.error?no(Error(data.error)):ok(data)};w.onerror=e=>{clearInterval(watch);no(Error(e.message||'The worker failed.'))};w.postMessage({interfaces,o,wave,given,i:c.seed*7919+places[i].y*c.nx+places[i].x})});if(!r)return;turn=turn.then(()=>give(i,r));await turn}catch(e){if(!stopped())fail??=e;return}
   }}))}finally{studioPerf.workerBytes-=memory}
  if(fail)throw fail;return !stopped()&&due===n;
 }finally{for(const w of crew)w.terminate();if(url)URL.revokeObjectURL(url)}
}
// Gathers that fill up as the shots arrive. A gather is given away when its last trace is in.
function sorter(run,stopped){
 const {count,ns}=run.o,m=count*ns,need=new Uint16Array(run.places.length),open=[],gates=run.places.map((_,i)=>{let r;const p=new Promise((ok,no)=>{r=[ok,no]});p.catch(()=>{});open[i]=r;return p});
 for(const q of run.run.geometry.shots)for(const {bin} of q.live)need[bin]++;run.raw.fill(NaN);
 studioShotLine.run(run.run,{stopped,say(text,f){if(stopped())return;say(text);$('plProgress').value=f},take(k,a){run.run.geometry.shots[k].live.forEach(({bin,k:trace},i)=>{run.raw.set(a.subarray(i*ns,(i+1)*ns),bin*m+trace*ns);if(!--need[bin])open[bin][0]()})}}).catch(e=>{for(const [,no] of open)no(e)});
 return async i=>{await gates[i];return run.raw.slice(i*m,(i+1)*m)};
}
const blank=(n,ns)=>Object.fromEntries(KEPT.map(k=>[k,new Float32Array(n*ns)]));
async function go(){
 if(running)return;if(busy||liveDirty||largeProcessing||labJobActive||traceExportBusy)return say('Wait until the model and other tasks are finished.',true);
 let s;try{s=settings()}catch(e){plan();return say(e.message,true)}
 const n=s.places.length,ns=s.o.ns,id=++job,d=D,stopped=()=>id!==job;let keep=true;
 const old=line;line=shown=null;derived={};
 try{const base=n*(ns*4*KEPT.length+s.o.count*4)+threads(s)*s.o.count*ns*16;studioCheckAllocation(base,'Prestack line');try{studioCheckAllocation(base+bytes(s),'Prestack line')}catch(e){if(s.run)throw e;keep=false}}catch(e){line=old;return say(e.message,true)}
 const run={...s,stacks:blank(n,ns),raw:keep?new Float32Array(n*s.o.count*ns):null,moves:Array(n),done:0,stale:false};
 running=true;largeProcessing=true;$('plStop').hidden=$('plProgress').hidden=false;$('plProgress').value=0;buttons();say('Modelling gathers…');const from=performance.now();let last=0;line=run;owner=d;field=null;zoom={x:0,y:0,zx:1,zy:1};pick={i:n>>1,k:-1};draw();
 try{
  if(s.run)s.given=sorter(run,stopped);
  const all=await compute(s,stopped,(i,r)=>{
   if(stopped())return;run.raw?.set(r.raw,i*s.o.count*ns);for(const k of KEPT)run.stacks[k].set(r.p[k],i*ns);run.moves[i]=r.moves;run.done=i+1;if(!s.run)$('plProgress').value=run.done/n;
   if(performance.now()-last>400){last=performance.now();if(!s.run)say('Modelling gathers: '+run.done+' of '+n);derived={};field=null;draw()}
  });
  seconds=(performance.now()-from)/1000;trim(run);if(!run.done){line=null;say('Stopped.');return}
  pick.i=run.done>>1;choose();say((all?'':'Stopped. ')+run.done.toLocaleString('en')+(run.done===1?' gather':' gathers')+' in '+fmt(seconds,2)+' s.'+(keep?'':' The gathers do not fit in the memory budget. They are modelled again when you open or save them.'));
 }catch(e){line=null;say(e.message,true)}
 finally{running=false;largeProcessing=false;$('plStop').hidden=$('plProgress').hidden=true;derived={};field=null;plan();buttons();draw()}
}
// After a stop, the finished part of the line stays.
function trim(run){if(run.done===run.places.length)return;const n=run.done,ns=run.o.ns;run.places=run.places.slice(0,n);run.moves.length=n;for(const k of KEPT)run.stacks[k]=run.stacks[k].slice(0,n*ns);if(run.raw)run.raw=run.raw.slice(0,n*run.o.count*ns);pick.i=Math.min(pick.i,n-1)}
const rawOf=i=>{const {o}=line,m=o.count*o.ns;return line.raw?line.raw.subarray(i*m,(i+1)*m):null};
// The chosen gather, from memory or modelled again.
function gather(i){
 if(shown?.i===i&&shown.line===line&&shown.o===line.o)return shown;
 let raw=rawOf(i);if(!raw){const {c,places,o,wave}=line,p=places[i];raw=lineModel(column(c,p),o,wave,c.seed*7919+p.y*c.nx+p.x).raw}
 return shown={i,line,o:line.o,raw,gather:lineProcess(raw,line.moves[i],line.o,taps).gather};
}
// New correction or angle ranges use the gathers in memory.
let redo=0;
async function reprocess(){
 if(!line||running)return;const id=++redo;let p;try{p=processing()}catch{return}
 if(!line.raw){line.stale=true;say('Press Run to use the new settings.');return}
 const o={...line.o,...p},n=line.places.length,ns=o.ns,out=blank(n,ns),run=line;let last=performance.now();
 for(let i=0;i<n;i++){const r=lineProcess(rawOf(i),run.moves[i],o,taps);for(const k of KEPT)out[k].set(r[k],i*ns);if(performance.now()-last>24){say('Stacking: '+(i+1)+' of '+n);await pause();last=performance.now();if(id!==redo||line!==run||running)return}}
 run.o=o;run.stacks=out;derived={};field=null;say('Stacks updated.');draw();
}

/* Derived sections, reflectors and the trend */
function table(){
 if(derived.table)return derived.table;const {o,stacks,moves}=line,list=[];
 for(let i=0;i<line.done&&i<moves.length;i++){const m=moves[i];for(let k=0;k<m.t0.length;k++){const p=m.t0[k]/o.dt,j=Math.floor(p),f=p-j;if(j<0||j+1>=o.ns)continue;const at=a=>a[i*o.ns+j]*(1-f)+a[i*o.ns+j+1]*f;list.push({i,k,A:at(stacks.A),B:at(stacks.B)})}}
 return derived.table=list;
}
const trend=()=>derived.trend??=lineTrend(table().map(q=>[q.A,q.B]));
function section(name=view){
 const s=line.stacks;if(KEPT.includes(name))return s[name];if(derived[name])return derived[name];
 if(name==='change')return derived[name]=s.far.map((v,i)=>v-s.near[i]);const t=trend(),r=Math.hypot(1,t);return derived[name]=s.B.map((v,i)=>(v-t*s.A[i])/r);
}
const strong=a=>{const n=Math.min(40000,a.length),s=Float32Array.from({length:n},(_,i)=>Math.abs(a[Math.floor(i*a.length/n)])).filter(Number.isFinite).sort();return s[Math.floor(.995*(s.length-1))]||s.at(-1)||1};
const level=name=>derived['level '+name]??=strong(section(name));
const rough=()=>before()?derived['level raw']??=strong(line.raw||gather(pick.i).raw):level('full');
const before=()=>$('plBefore').checked&&line.o.axis==='offset';
const last=()=>derived.end??=Math.min((line.o.ns-1)*line.o.dt,Math.max(...line.moves.slice(0,line.done||1).map(m=>m?m.t0.at(-1):0))+waveHalf(line.wave)+.03);
// The strongest reflection of the chosen gather below the seabed whose stack agrees in sign with its coefficient, so it stands clear of its neighbours.
function choose(){const m=line.moves[pick.i];if(!m)return;const seen=line.o.mode==='PP'?new Map(table().filter(q=>q.i===pick.i).map(q=>[q.k,q.A])):null,force=k=>seen&&!Number.isFinite(m.A[k])?Math.abs(seen.get(k)||0):seen?Math.max(0,Math.min(m.A[k]*Math.sign(seen.get(k)||0),Math.abs(seen.get(k)||0))):Math.abs(m.A[k]);let best=-1;for(let k=0;k<m.A.length;k++){const p=force(k);if(line.c.water>0&&!k&&m.A.length>1||!Number.isFinite(p)||m.t0[k]>(line.o.ns-1)*line.o.dt)continue;if(best<0||p>force(best))best=k}pick.k=best}
// One reflector followed along the line from the chosen point: the nearest time with a similar coefficient. It ends where none fits, as at a fault.
function follow(){
 const key=pick.i+' '+pick.k+' '+line.done;if(derived.follow?.key===key)return derived.follow.list;const list=Array(line.moves.length).fill(-1);
 if(pick.k>=0&&line.moves[pick.i])for(const way of [1,-1]){let t=line.moves[pick.i].t0[pick.k],a=line.moves[pick.i].A[pick.k],slope=0;list[pick.i]=pick.k;
  for(let i=pick.i+way;i>=0&&i<line.done;i+=way){const m=line.moves[i];let best=-1,d=.02;for(let k=0;k<m.t0.length;k++){const q=Math.abs(m.t0[k]-t-slope);if(q<d&&!(Math.abs(m.A[k]-a)>.02+.4*Math.abs(a))){d=q;best=k}}if(best<0)break;slope=clip(m.t0[best]-t,-.02,.02);t=m.t0[best];if(Number.isFinite(m.A[best]))a=m.A[best];list[i]=best}}
 derived.follow={key,list};return list;
}

/* Plots */
const look=studioLook(()=>draw());for(const [id,name] of [['plSection','Prestack line'],['plGather','Gather'],['plStrip','Gathers along the line']])studioDisplays.add('#'+id,{name,fields:look.fields,fit:'plFit'});
const colours=()=>look.lut||paletteLUT();
function frame(id,title){const {ctx:g,w,h}=studioPlotCanvas($(id)),L=54,T=22,B=34;g.clearRect(0,0,w,h);g.textAlign='left';g.fillStyle=css('--text');g.font='600 12px '+css('--font');let t=title;while(t.length>4&&g.measureText(t).width>w-L-10)t=t.slice(0,-2);g.fillText(t===title?t:t+'…',L,14);return geo[id]={g,L,T,W:Math.max(20,w-L-10),H:Math.max(20,h-T-B)}}
function rule(f,x,y,xlabel,ylabel,ticks=null){
 const {g,L,T,W,H}=f;g.strokeStyle=css('--line2')||css('--line');g.lineWidth=1;g.strokeRect(L+.5,T+.5,W-1,H-1);g.font='11px '+css('--font');g.fillStyle=css('--muted');g.textAlign='center';
 for(const [t,p] of ticks||studioTicks(Math.min(...x),Math.max(...x),Math.max(2,W/75)).map(t=>[t,L+(t-x[0])/((x[1]-x[0])||1)*W])){if(p<L-1||p>L+W+1)continue;g.fillRect(p,T+H,1,4);g.fillText(t,p,T+H+15)}g.fillText(xlabel,L+W/2,T+H+30);g.textAlign='right';
 for(const t of studioTicks(Math.min(...y),Math.max(...y),Math.max(2,H/38))){const p=T+(t-y[0])/(y[1]-y[0])*H;if(p<T-1||p>T+H+1)continue;g.fillRect(L-4,p,4,1);g.fillText(t,L-7,p+4)}g.save();g.translate(11,T+H/2);g.rotate(-Math.PI/2);g.textAlign='center';g.fillText(ylabel,0,0);g.restore();
}
const times=()=>{const e=last();return [zoom.y*e,(zoom.y+1/zoom.zy)*e]};
// Traces side by side. trace(x) gives [samples, start] for a pixel column, or null for the background.
function traces(f,trace,high){
 const {g,L,T,W,H}=f,{image,left,top}=studioRaster(g,L,T,W,H),rw=image.width,rh=image.height,lut=colours(),gain=127.5*look.scale/high,[a,b]=times(),{dt,ns}=line.o,step=(b-a)/dt/rh,back=studioPlotDark()?[38,44,52]:[232,237,235],px=image.data;let same=-1;
 for(let i=0;i<rw;i++){
  const q=trace((i+.5)/rw),key=q?q[1]:-2;
  if(i&&key===same){for(let j=0;j<rh;j++){const o=4*(j*rw+i);px[o]=px[o-4];px[o+1]=px[o-3];px[o+2]=px[o-2];px[o+3]=255}continue}same=key;
  for(let j=0;j<rh;j++){
   const o=4*(j*rw+i),p=a/dt+(j+.5)*step;let v=NaN;
   if(q){if(step>1.5){for(let k=Math.floor(p-step/2),e=Math.max(k+1,Math.floor(p+step/2));k<e;k++)if(k>=0&&k<ns){const w=q[0][q[1]+k];if(!(Math.abs(w)<=Math.abs(v)))v=w}}else{const k=clip(Math.floor(p),0,ns-2),w=clip(p-k,0,1);v=q[0][q[1]+k]*(1-w)+q[0][q[1]+k+1]*w}}
   if(Number.isFinite(v)){const c=3*Math.round(clip(127.5+v*gain,0,255));px[o]=lut[c];px[o+1]=lut[c+1];px[o+2]=lut[c+2]}else{px[o]=back[0];px[o+1]=back[1];px[o+2]=back[2]}px[o+3]=255;
  }
 }
 g.putImageData(image,left,top);
}
const label=p=>(line.cross?'Inline ':'Crossline ')+p.n,ends=()=>{const n=line.places.length;return [zoom.x*n,(zoom.x+1/zoom.zx)*n]};
// Line numbers under the midpoints.
function numbers(f,a,b){const n=line.places,first=n[0].n,by=n.length>1?n[1].n-first:1;return studioTicks(first+(a-.5)*by,first+(b-.5)*by,Math.max(2,f.W/75)).filter(Number.isInteger).map(t=>[t,f.L+((t-first)/by+.5-a)/(b-a)*f.W])}
function drawSection(){
 const f=frame('plSection',VIEWS[view][0]+(view==='near'||view==='mid'||view==='far'?', '+[[0,0],[0,1],[1,2]][['near','mid','far'].indexOf(view)].map((q,i)=>i?line.o.angles[q]:view==='near'?0:line.o.angles[q]).join('–')+'°':'')+(line.cross?', crossline ':', inline ')+((line.cross?line.c.xl:line.c.il)+line.at*line.c.step)),{g,L,T,W,H}=f,{ns,dt}=line.o,n=line.places.length,a=section(),[x0,x1]=ends(),[t0,t1]=times(),{image,left,top}=studioRaster(g,L,T,W,H),rw=image.width,rh=image.height;
 field=studioField(field,[a,line.done,x0,x1,t0,t1,rw,rh],()=>studioInterpolate((i,j)=>a[i*ns+j],Array.from({length:rw},(_,i)=>clip(x0+(i+.5)*(x1-x0)/rw-.5,0,n-1)),Array.from({length:rh},(_,j)=>clip((t0+(j+.5)*(t1-t0)/rh)/dt,0,ns-1)),n,ns));
 studioRecolor(image,field.data,look.scale/level(view),colours());g.putImageData(image,left,top);
 const X=i=>L+(i+.5-x0)/(x1-x0)*W,Y=t=>T+(t-t0)/(t1-t0)*H;g.save();g.beginPath();g.rect(L,T,W,H);g.clip();
 const list=follow();for(const [colour,width] of [['#fff',3.5],['#111',1.4]]){g.strokeStyle=colour;g.lineWidth=width;g.beginPath();let on=false;list.forEach((k,i)=>{if(k<0){on=false;return}g[on?'lineTo':'moveTo'](X(i),Y(line.moves[i].t0[k]));on=true});g.stroke()}
 g.strokeStyle='#111';g.lineWidth=1.2;g.setLineDash([5,4]);g.beginPath();g.moveTo(X(pick.i),T);g.lineTo(X(pick.i),T+H);g.stroke();g.restore();
 rule(f,null,[1000*t0,1000*t1],line.cross?'Inline':'Crossline','Two-way time (ms)',numbers(f,x0,x1));
}
function drawGather(){
 const early=before(),q=gather(pick.i),{count,ns,max,axis}=line.o,f=frame('plGather',(early?'Before correction, ':'Gather, ')+label(line.places[pick.i]).toLowerCase()),a=early?q.raw:q.gather;
 traces(f,u=>[a,Math.min(count-1,Math.floor(u*count))*ns],rough());const [t0,t1]=times(),m=line.moves[pick.i],half=.5*max/(count-1);
 if(pick.k>=0){const {g,L,T,W,H}=f;g.save();g.beginPath();g.rect(L,T,W,H);g.clip();g.strokeStyle='#111';g.setLineDash([5,4]);g.beginPath();let on=false;for(let i=0;i<count;i++){const u=m.out[pick.k*count+i],x=max*i/(count-1),t=early?Math.sqrt(m.t0[pick.k]**2+x*x*u):m.t0[pick.k];if(!Number.isFinite(t)){on=false;continue}g[on?'lineTo':'moveTo'](L+(i+.5)/count*W,T+(t-t0)/(t1-t0)*H);on=true}g.stroke();g.restore()}
 rule(f,[-half,max+half],[1000*t0,1000*t1],axis==='angle'?'Incidence angle (°)':'Offset (m)','Time (ms)');
}
function strip(){const [a,b]=ends(),i0=Math.max(0,Math.ceil(a-.5)),i1=Math.min(line.done-1,Math.floor(b-.5)),n=Math.min(STRIP,i1-i0+1);return n<1?[]:Array.from({length:n},(_,k)=>Math.round(n>1?i0+k*(i1-i0)/(n-1):(i0+i1)/2))}
function drawStrip(){
 const list=strip(),early=before(),f=frame('plStrip','Gathers along the line, '+(line.o.axis==='angle'?'angle':'offset')+' grows to the right in each');if(!list.length)return;
 if(!line.raw){f.g.fillStyle=css('--muted');f.g.textAlign='center';f.g.fillText('The gathers are not kept in memory. The chosen one is shown on the right.',f.L+f.W/2,f.T+f.H/2);return}
 const {count,ns}=line.o,key=list.join()+line.done,had=derived.strip;let data=had?.key===key&&had.o===line.o?had.data:null;
 if(!early&&!data){data=list.map(i=>lineProcess(rawOf(i),line.moves[i],line.o,taps).gather);derived.strip={key,o:line.o,data}}
 const all=early?line.raw:null,flat=all?null:(derived.strip.flat??=(()=>{const a=new Float32Array(list.length*count*ns);data.forEach((d,i)=>a.set(d,i*count*ns));return a})());
 traces(f,u=>{const k=Math.min(list.length-1,Math.floor(u*list.length)),v=(u*list.length-k)/.93;if(v>=1)return null;const i=Math.min(count-1,Math.floor(v*count));return all?[all,(list[k]*count+i)*ns]:[flat,(k*count+i)*ns]},rough());
 const {g,L,T,W,H}=f,at=list.indexOf(pick.i);if(at>=0){g.strokeStyle=css('--accent');g.lineWidth=2;g.strokeRect(L+at/list.length*W+1,T+1,W/list.length*.95,H-2)}
 const [t0,t1]=times(),every=Math.ceil(list.length/Math.max(1,W/48));rule(f,null,[1000*t0,1000*t1],line.cross?'Inline':'Crossline','Time (ms)',list.flatMap((i,k)=>k%every?[]:[[line.places[i].n,L+(k+.465)/list.length*W]]));
}
function drawCross(){
 const f=frame('plCross','Intercept and gradient of the reflectors'),{g,L,T,W,H}=f;if(line.o.mode!=='PP'){g.fillStyle=css('--muted');g.textAlign='center';g.fillText('For PP waves only',L+W/2,T+H/2);return}
 const all=table().filter(q=>q.A||q.B),size=k=>1.08*all.reduce((a,q)=>Math.max(a,Math.abs(q[k])),1e-6),a=size('A'),b=size('B'),X=v=>L+(v/a+1)/2*W,Y=v=>T+(1-v/b)/2*H,list=follow(),dot=(q,r)=>{g.beginPath();g.arc(X(q.A),Y(q.B),r,0,7);g.fill()},every=Math.ceil(all.length/6000);
 g.save();g.beginPath();g.rect(L,T,W,H);g.clip();g.strokeStyle=css('--line2')||css('--line');g.lineWidth=1;g.beginPath();g.moveTo(X(0),T);g.lineTo(X(0),T+H);g.moveTo(L,Y(0));g.lineTo(L+W,Y(0));g.stroke();
 g.strokeStyle=css('--muted');g.setLineDash([5,4]);g.beginPath();g.moveTo(X(-a),Y(-a*trend()));g.lineTo(X(a),Y(a*trend()));g.stroke();g.setLineDash([]);
 g.fillStyle=css('--muted');g.globalAlpha=.55;all.forEach((q,i)=>{if(i%every===0&&list[q.i]!==q.k)dot(q,2)});g.globalAlpha=1;g.fillStyle='#d9731a';for(const q of all)if(list[q.i]===q.k)dot(q,2.8);
 g.restore();geo.plCross={...f,all,X,Y};rule(f,[-a,a],[b,-b],'Intercept','Gradient',studioTicks(-a,a,Math.max(3,W/45)).map(t=>[t,X(t)]));
 g.textAlign='left';g.font='11.5px '+css('--font');g.fillStyle='#d9731a';g.fillRect(L+8,T+9,8,8);g.fillStyle=css('--text');g.fillText('Chosen reflector',L+21,T+17);g.fillStyle=css('--muted');g.fillRect(L+8,T+28,10,1.5);g.fillStyle=css('--text');g.fillText('Background trend',L+21,T+33);
}
// AVO class of the top of a sand, after Rutherford and Williams, and Castagna.
const avoClass=(A,B)=>A>.02&&B<0?'class I':Math.abs(A)<=.02&&B<0?'class II':A<-.02&&B<0?'class III':A<-.02&&B>0?'class IV':'';
function read(){
 if(!line||pick.k<0||!line.moves[pick.i]){$('plRead').textContent='';return}const m=line.moves[pick.i],k=pick.k,q=table().find(q=>q.i===pick.i&&q.k===k),pp=line.o.mode==='PP';
 $('plRead').textContent=label(line.places[pick.i])+', reflector '+(k+1)+' of '+m.t0.length+' at '+Math.round(m.z[k])+' m, '+Math.round(1000*m.t0[k])+' ms'+(pp&&q?': intercept '+fmt(q.A)+' and gradient '+fmt(q.B)+' from the gathers'+(Number.isFinite(m.A[k])?', '+fmt(m.A[k])+' and '+fmt(m.B[k])+' from the rock'+(avoClass(m.A[k],m.B[k])?' (like a '+avoClass(m.A[k],m.B[k])+' sand top)':''):''):'')+'.';
}
let asked=0;function draw(){cancelAnimationFrame(asked);asked=requestAnimationFrame(paint)}
function paint(){
 if(!box.open)return;for(const b of $('plViews').children){b.setAttribute('aria-pressed',String(b.dataset.view===view));b.disabled=!!line&&line.o.mode==='PS'&&['A','B','fluid'].includes(b.dataset.view)}
 $('plBefore').disabled=!!line&&line.o.axis==='angle';
 if(!line||!line.done){for(const id of ['plSection','plGather','plStrip','plCross']){const {ctx:g,w,h}=studioPlotCanvas($(id));g.clearRect(0,0,w,h);if(id==='plSection'){g.fillStyle=css('--muted');g.textAlign='center';g.font='13px '+css('--font');g.fillText(running?'The section grows while the gathers are modelled.':D?'Press Run line.':'Generate a model first.',w/2,h/2)}}read();return}
 if(line.o.mode==='PS'&&['A','B','fluid'].includes(view))view='full';if(pick.i>=line.done)pick={i:line.done-1,k:-1};
 drawSection();drawGather();drawStrip();drawCross();read();
}
function buttons(){const on=!!line&&!running;$('plRun').hidden=running;for(const id of ['plSegy','plStack','plCsv','plPng'])$(id).disabled=!on;$('plCsv').disabled=!on||line.o.mode!=='PP'}

/* Files */
const VERSION=()=>document.querySelector('meta[name=version]').content;
function heading(what,extra){const {c,o,wave,source}=line,shots=source!=='local';return [what,'SEISMODEL STUDIO '+VERSION(),...(shots?[(source==='rays'?'RAY-TRACED ':'FINITE-DIFFERENCE ')+(o.fluid?'ACOUSTIC':'ELASTIC')+' SHOTS SORTED TO MIDPOINTS, UNMIGRATED','LINE SOURCE, 45 DEGREE PHASE REMOVED / PRESSURE / DIRECT WAVE LEFT OUT',line.free?'FREE SURFACE / SOURCE '+line.depths[0]+' M, RECEIVERS '+line.depths[1]+' M DEEP':'ABSORBING SURFACE / SOURCE AND RECEIVERS AT 0 M']:['LEVEL LAYERS BELOW EACH MIDPOINT, PRIMARIES, EXACT PLANE-WAVE COEFFICIENTS']),...(anisotropic(c)?[c.anisoMode+' ROCK'+(shots?'':' WITH LEVEL INTERFACES')]:[]),...extra,'WAVELET '+String(wave.wave).toUpperCase()+' '+wave.freq+' HZ'+(shots?', ZERO TIME AT ITS PEAK':' / NOISE '+o.noise+' RMS')]}
const spot=(p,d)=>{const q=geom(line.c,p.x+d/line.c.dx,p.y,0);return [q.mx,q.my]},numbered=p=>{const q=geom(line.c,p.x,p.y,0);return {il:q.il,xl:q.xl,cdp:line.cross?q.il:q.xl}};
async function target(name){
 if(typeof showSaveFilePicker==='function')try{const w=await (await showSaveFilePicker({suggestedName:name})).createWritable();return {write:b=>w.write(b),close:()=>w.close(),drop:()=>w.abort()}}catch(e){if(e.name==='AbortError')return null}
 const parts=[];return {write:b=>{parts.push(new Blob([b]))},close:()=>download(name,parts,'application/octet-stream'),drop(){}};
}
async function saveGathers(){
 if(!line||running)return;const corrected=$('plFile').value==='corrected',run=line,{o,places}=run,{count,ns,dt,max}=o,angle=o.axis==='angle',out=await target('prestack_line.sgy');if(!out||line!==run||running)return;
 const text=heading('PRESTACK '+o.mode+' GATHERS / '+(angle?'ANGLE IN DEGREES':'OFFSET IN METRES')+' IN BYTES 37-40',[places.length+' GATHERS OF '+count+' TRACES / CDP IN BYTES 21-24','INLINE IN BYTES 189-192, CROSSLINE IN 193-196',angle?'FLATTENED TO ZERO-OFFSET TIME WITHOUT STRETCH':corrected?'MOVEOUT CORRECTED, STRETCH MUTE '+Math.round(100*o.mute)+' PERCENT':'NOT CORRECTED FOR MOVEOUT','SOURCE AND RECEIVER ON BOTH SIDES OF THE MIDPOINT ALONG THE INLINE']);
 const field=run.run&&[];run.run?.geometry.shots.forEach((q,n)=>q.live.forEach(({bin,k},j)=>{field[bin*count+k]=[n+1,j+1]}));
 const id=++job,stopped=()=>id!==job;running=true;$('plStop').hidden=$('plProgress').hidden=false;buttons();
 const put=async(i,raw,moves)=>{
  const dead=Array.from({length:count},(_,k)=>!Number.isFinite(raw[k*ns])),a=(corrected?lineProcess(raw,moves,o,taps).gather:raw).map(v=>Number.isFinite(v)?v:0),p=places[i],h=numbered(p),list=Array.from({length:count},(_,k)=>{const v=max*k/(count-1),[sx,sy]=spot(p,angle?0:-v/2),[gx,gy]=spot(p,angle?0:v/2);return {data:a.subarray(k*ns,(k+1)*ns),ffid:field?.[i*count+k]?.[0]??(field?0:i+1),channel:field?.[i*count+k]?.[1]??(field?0:k+1),id:dead[k]?2:1,offset:v,sx,sy,gx,gy,sourceDepth:run.depths?.[0]||0,receiverDepth:run.depths?.[1]||0,...h}}),b=waveSegy(list,ns,dt*1000,text,i*count);
  if(!i){const v=new DataView(b);v.setInt16(3226,count);v.setInt16(3228,2)}await out.write(i?new Uint8Array(b,3600):new Uint8Array(b));
  if(i%8===0){$('plProgress').value=(i+1)/places.length;say('Saving gathers: '+(i+1)+' of '+places.length);await pause()}
 };
 try{
  let all=true;if(run.raw)for(let i=0;i<places.length&&all;i++){await put(i,rawOf(i),run.moves[i]);all=!stopped()}else all=await compute(run,stopped,(i,r)=>put(i,r.raw,r.moves));
  if(all){await out.close();say(places.length.toLocaleString('en')+' gathers saved.')}else{await out.drop();say('Saving stopped. No file was written.')}
 }catch(e){try{await out.drop()}catch{}say(e.message,true)}finally{running=false;$('plStop').hidden=$('plProgress').hidden=true;buttons();plan()}
}
function saveSection(){
 const a=section(),{o,places}=line,n=o.ns,list=places.map((p,i)=>{const [x,y]=spot(p,0);return {data:a.subarray(i*n,(i+1)*n),ffid:i+1,channel:1,offset:0,sx:x,sy:y,gx:x,gy:y,sourceDepth:0,receiverDepth:0,...numbered(p)}}),what=VIEWS[view][0].replace('−','MINUS').toUpperCase();
 download('prestack_'+view+'.sgy',[waveSegy(list,n,o.dt*1000,heading(what+' / '+o.mode,['ANGLE RANGES 0-'+o.angles.join('-')+' DEGREES',...(o.axis==='offset'?['MOVEOUT CORRECTED, STRETCH MUTE '+Math.round(100*o.mute)+' PERCENT']:[]),...(view==='fluid'?['GRADIENT MINUS '+fmt(trend(),4)+' TIMES INTERCEPT, DIVIDED BY '+fmt(Math.hypot(1,trend()),4)]:[]),'INLINE IN BYTES 189-192, CROSSLINE IN 193-196']))]);
}
function saveTable(){
 const {places,moves}=line,list=follow(),rows=['inline,crossline,x_m,y_m,reflector,depth_m,time_ms,intercept,gradient,rock_intercept,rock_gradient,chosen'];
 for(const q of table()){const p=places[q.i],h=numbered(p),[x,y]=spot(p,0),m=moves[q.i],v=a=>Number.isFinite(a)?a.toPrecision(5):'';rows.push([h.il,h.xl,x.toFixed(2),y.toFixed(2),q.k+1,m.z[q.k].toFixed(2),(1000*m.t0[q.k]).toFixed(3),v(q.A),v(q.B),v(m.A[q.k]),v(m.B[q.k]),list[q.i]===q.k?1:0].join(','))}
 download('avo_table.csv',[rows.join('\n')+'\n'],'text/csv');
}
function savePicture(){const all=['plSection','plGather','plStrip','plCross'].map($),area=$('plGrid').getBoundingClientRect(),s=all[0].width/all[0].clientWidth,cv=document.createElement('canvas'),g=cv.getContext('2d');cv.width=Math.round(area.width*s);cv.height=Math.round(area.height*s);g.fillStyle=css('--panel')||'#fff';g.fillRect(0,0,cv.width,cv.height);for(const c of all){const r=c.getBoundingClientRect();g.drawImage(c,(r.left-area.left)*s,(r.top-area.top)*s,r.width*s,r.height*s)}cv.toBlob(b=>download('prestack_line.png',[b],'image/png'))}

/* Mouse and keys */
const at=(id,e)=>{const f=geo[id];if(!f||!line?.done)return null;const p=studioPlotPointer($(id),e),u=(p.x-f.L)/f.W,v=(p.y-f.T)/f.H;return u>=0&&u<1&&v>=0&&v<1?{u,v,p,f}:null};
const move=i=>{const list=follow();pick={i:clip(i,0,line.done-1),k:-1};pick.k=list[pick.i];if(pick.k<0)choose();draw()};
function take(i,t){const m=line.moves[i=clip(i,0,line.done-1)];let k=-1,d=Infinity;m.t0.forEach((v,q)=>{const e=Math.abs(v-t);if(e<d){d=e;k=q}});pick={i,k};draw()}
const timeAt=v=>{const [a,b]=times();return a+v*(b-a)};
{const cv=$('plSection');let grab=null;const bound=()=>{zoom.x=clip(zoom.x,0,1-1/zoom.zx);zoom.y=clip(zoom.y,0,1-1/zoom.zy)};
 cv.addEventListener('wheel',e=>{const q=at('plSection',e);if(!q)return;e.preventDefault();const f=e.deltaY<0?1.25:.8,x=zoom.x+q.u/zoom.zx,y=zoom.y+q.v/zoom.zy;zoom.zx=clip(zoom.zx*f,1,Math.max(1,line.places.length/4));zoom.zy=clip(zoom.zy*f,1,30);zoom.x=x-q.u/zoom.zx;zoom.y=y-q.v/zoom.zy;bound();draw()},{passive:false});
 cv.addEventListener('pointerdown',e=>{const q=at('plSection',e);if(e.button||!q)return;grab={x:e.clientX,y:e.clientY,at:{...zoom},q,moved:false};cv.setPointerCapture(e.pointerId)});
 cv.addEventListener('pointermove',e=>{if(!grab)return;const dx=e.clientX-grab.x,dy=e.clientY-grab.y;if(!grab.moved&&Math.hypot(dx,dy)<4)return;grab.moved=true;zoom.x=grab.at.x-dx/geo.plSection.W/zoom.zx;zoom.y=grab.at.y-dy/geo.plSection.H/zoom.zy;bound();draw()});
 cv.addEventListener('pointerup',()=>{if(grab&&!grab.moved){const [a,b]=ends();take(Math.floor(a+grab.q.u*(b-a)),timeAt(grab.q.v))}grab=null});cv.addEventListener('pointercancel',()=>{grab=null});
 cv.addEventListener('keydown',e=>{const d=(e.key==='ArrowRight')-(e.key==='ArrowLeft');if(!d||!line?.done)return;e.preventDefault();move(pick.i+d*(e.shiftKey?10:1))})}
$('plGather').onclick=e=>{const q=at('plGather',e);if(q)take(pick.i,timeAt(q.v))};
$('plStrip').onclick=e=>{const q=at('plStrip',e),list=q&&strip();if(q&&list.length)take(list[Math.min(list.length-1,Math.floor(q.u*list.length))],timeAt(q.v))};
$('plCross').onclick=e=>{const q=at('plCross',e);if(!q?.f.all)return;let best=null,d=14;for(const r of q.f.all){const h=Math.hypot(q.f.X(r.A)-q.p.x,q.f.Y(r.B)-q.p.y);if(h<d){d=h;best=r}}if(best){pick={i:best.i,k:best.k};draw()}};
for(const [k,[name,title]] of Object.entries(VIEWS)){const b=document.createElement('button');b.type='button';b.textContent=name;b.title=title;b.dataset.view=k;b.onclick=()=>{view=k;draw()};$('plViews').append(b)}
// Start values that keep a run short. Every one can be changed.
function suggest(){const kind=$('plSource').value,n=D?D.c.nx:1;if(D)$('plFreq').value=fmt(effectFreq(D.c)||25,3);$('plStep').value=kind==='local'?1:Math.max(1,Math.ceil(n/(kind==='waves'?50:120)));$('plCount').value=kind==='local'?30:kind==='rays'?20:12;$('plDt').value=kind==='local'?2:4}
let wait=0;const PROCESS=['plNear','plMid','plFar','plMute','plCorrect'];
$('plForm').onsubmit=e=>{e.preventDefault();go()};$('plForm').addEventListener('input',e=>{if(e.target.id==='plAxis')$('plMax').value=e.target.value==='angle'?40:3000;if(e.target.id==='plWay')range(true);if(e.target.id==='plSource')suggest();plan();if(PROCESS.includes(e.target.id)){clearTimeout(wait);wait=setTimeout(reprocess,250)}});
$('plStop').onclick=()=>{job++;say('Stopping…')};$('plClose').onclick=()=>box.close();$('plFit').onclick=()=>{zoom={x:0,y:0,zx:1,zy:1};draw()};$('plBefore').onchange=draw;$('plSegy').onclick=saveGathers;$('plStack').onclick=saveSection;$('plCsv').onclick=saveTable;$('plPng').onclick=savePicture;
for(const type of ['input','change'])box.addEventListener(type,e=>e.stopPropagation());
box.addEventListener('close',()=>{job++;clearTimeout(timer)});new ResizeObserver(()=>{if(box.open)draw()}).observe($('plGrid'));
$('palette').addEventListener('input',()=>{if(box.open)draw()});
// The line of the section on view, over its whole length.
function range(keep){const c=D.c,cross=$('plWay').value==='crossline'&&c.ny>1,n=cross?c.ny:c.nx,first=cross?c.il:c.xl,row=clip(Math.round(num(cross?'ix':'iy')||0),0,(cross?c.nx:c.ny)-1);$('plAt').value=(cross?c.xl:c.il)+row*c.step;$('plFrom').value=first;$('plTo').value=first+(n-1)*c.step;for(const id of ['plAt','plFrom','plTo'])$(id).step=c.step}
document.addEventListener('seismodel-generated',()=>{if(D!==owner&&!running&&line){line=shown=null;derived={}}if(box.open&&D){range();plan();buttons();draw()}});
$('prestackLineOpen').onclick=()=>window.studioPrestackLine.open();
return {open(){if(owner!==D&&!running){line=shown=null;derived={};owner=D;if(D){$('plWay').value=val('display')==='Crossline section'&&D.c.ny>1?'crossline':'inline';range()}}if(!box.open)box.showModal();if(!line)say(D?'':'Generate a model first.');plan();buttons();draw()},get line(){return line},get pick(){return pick},get zoom(){return zoom},section,table,follow,trend,gather};
})();
window.studioPrestackLine=studioPrestackLine;

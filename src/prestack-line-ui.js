// Window of the prestack line: run, angle stacks, AVO sections, the chosen gather, and SEG-Y.
const studioPrestackLine=(()=>{
'use strict';
const box=$('prestackLine'),clip=(v,a,b)=>Math.max(a,Math.min(b,v)),fmt=(v,d=3)=>String(Number(v.toPrecision(d))),css=k=>getComputedStyle(document.documentElement).getPropertyValue(k).trim(),say=(t,bad)=>{$('plStatus').textContent=t;$('plStatus').style.color=bad?'#c0392b':''},pause=()=>new Promise(r=>setTimeout(r));
const VIEWS={full:['Full stack','Mean of all live traces'],near:['Near','Mean of the near angles'],mid:['Mid','Mean of the middle angles'],far:['Far','Mean of the far angles'],change:['Far − near','Far stack minus near stack'],A:['Intercept','Amplitude at normal incidence, from a line fitted to amplitude against sin²θ at every time'],B:['Gradient','Change of amplitude with sin²θ'],fluid:['Fluid factor','Distance of intercept and gradient from the background trend of the whole line'],speed:['Velocity change','Change of the migration velocity that would flatten the gathers. Blue and red mark a velocity that is too fast or too slow.']},KEPT=['full','near','mid','far','A','B'],STRIP=20;
let owner=null,line=null,job=0,running=false,view='full',zoom={x:0,y:0,zx:1,zy:1},pick={i:0,k:-1},geo={},field=null,timer=0,shown=null,trial=null,seconds=null,derived={};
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
// Migration settings, or null for unmigrated gathers.
function imaging(source=$('plSource').value){
 if(source==='local'||$('plImage').value==='none')return null;const scale=number('plVelocity'),smooth=number('plSmooth'),limit=number('plDip');
 if(!(scale>=70&&scale<=130))throw wrong('plVelocity','The velocity must be from 70 to 130%.');if(!(smooth>=0&&smooth<=2000))throw wrong('plSmooth','Smooth over 0 to 2,000 m.');if(!(limit>=10&&limit<=80))throw wrong('plDip','The steepest dip must be from 10 to 80°.');
 return {scale:scale/100,smooth,limit,direct:source==='waves'&&$('plDirect').checked};
}
function settings(){
 if(!D)throw Error('Generate a model first.');
 const c=D.c,survey=c.ny>1&&$('plWay').value==='survey',cross=c.ny>1&&$('plWay').value==='crossline',n=cross?c.ny:c.nx,across=cross?c.nx:c.ny,first=cross?c.il:c.xl,lead=cross?c.xl:c.il,at=c.ny>1&&!survey?Math.round((number('plAt')-lead)/c.step):0,a=Math.round((number('plFrom')-first)/c.step),b=Math.round((number('plTo')-first)/c.step),step=number('plStep');
 if(!(at>=0&&at<across))throw wrong('plAt','Enter '+(cross?'a crossline':'an inline')+' from '+lead+' to '+(lead+(across-1)*c.step)+'.');
 if(!(a>=0&&b<n&&a<=b))throw wrong('plFrom','The line runs from '+first+' to '+(first+(n-1)*c.step)+'.');
 if(!(Number.isInteger(step)&&step>0))throw wrong('plStep','Enter a whole number of midpoints.');
 const y0=survey?Math.round((number('plFromY')-c.il)/c.step):at,y1=survey?Math.round((number('plToY')-c.il)/c.step):at;if(survey&&!(y0>=0&&y1<c.ny&&y0<=y1))throw wrong('plFromY','The inlines run from '+c.il+' to '+(c.il+(c.ny-1)*c.step)+'.');
 const source=$('plSource').value,shots=source!=='local',axis=shots?'offset':$('plAxis').value,mode=shots?'PP':$('plMode').value,count=number('plCount'),max=number('plMax'),dt=number('plDt')/1000,noise=shots?0:number('plNoise'),p=processing();
 if(!(Number.isInteger(count)&&count>=3&&count<=221))throw wrong('plCount','Use 3 to 221 traces per gather.');
 if(!(max>0&&(axis==='offset'||max<=80)))throw wrong('plMax',axis==='angle'?'The largest angle must be above 0 and at most 80°.':'The farthest offset must be above 0.');
 if(!(dt>=.00025&&dt<=.016))throw wrong('plDt','The interval must be from 0.25 to 16 ms.');
 if(!(noise>=0&&noise<=1))throw wrong('plNoise','The noise must be from 0 to 1.');
 if(shots&&(cross||survey))throw wrong('plWay','Shots run along inlines. Choose Inline, or gathers from Local layers.');
 const wide=Math.floor((b-a)/step)+1,high=survey?Math.floor((y1-y0)/step)+1:1,places=[];if(wide*high>4e6)throw wrong('plStep','More than 4 million gathers. Choose a larger step.');
 if(cross)for(let i=a;i<=b;i+=step)places.push({x:at,y:i});else for(let y=y0;y<=y1;y+=step)for(let x=a;x<=b;x+=step)places.push({x,y});
 const freq=number('plFreq');if(shots&&!(freq>0&&freq<=200))throw wrong('plFreq','The frequency must be above 0 and at most 200 Hz.');
 if(!shots)waveValidate({...c,domain:'Time',dt:dt*1000});
 const wave=shots?{wave:'Ricker',freq,phase:0}:Object.fromEntries(['wave',...wavePreviewParameters].map(k=>[k,c[k]])),o={axis,mode,count,max,dt,noise,...p};
 let length=number('plLength')/1000;if($('plLength').value.trim()==='')length=reach(c,places,o,wave);else if(!(length>=.05))throw wrong('plLength','The record must be at least 50 ms long.');
 o.ns=Math.round(length/dt)+1;if(o.ns>32767)throw wrong('plLength','The record has more than 32,767 samples. Use a longer interval or a shorter record.');
 o.fit=o.angles[2];const s={c,cross,places,o,wave,source,grid:survey?{nx:wide,ny:high}:null};if(!shots)return s;
 const free=$('plSurface').value==='free',shotDepth=number('plShotDepth'),receiverDepth=number('plReceiverDepth'),margin=number('plMargin');
 if(free&&!(shotDepth>0&&receiverDepth>0))throw wrong('plShotDepth','Below a free surface, both depths must be above 0.');if(source==='waves'&&!(margin>=0))throw wrong('plMargin','Enter a distance of 0 m or more.');
 o.fluid=$('plRock').value==='acoustic';s.free=free;
 s.run=studioShotLine.plan({c,y:at,bins:places.map(p=>p.x*c.dx),spacing:step*c.dx,max,count,freq,ns:o.ns,dt,rays:source==='rays',elastic:!o.fluid,free,shotDepth,receiverDepth,margin:source==='waves'?margin:0});
 o.freq0=freq;o.count=s.run.geometry.count;o.max=s.run.geometry.max;s.depths=s.run.depths.map(z=>Number(z.toFixed(2)));s.imaging=imaging();if(s.imaging&&places.length<8)throw wrong('plStep','Migration needs at least 8 gathers. Choose a smaller step or a longer line.');return s;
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
 const kind=$('plSource').value,shots=kind!=='local',survey=D?.c.ny>1&&$('plWay').value==='survey';for(const [name,on] of [['shots',shots],['local',!shots],['waves',kind==='waves'],['free',shots&&$('plSurface').value==='free'],['survey',survey],['image',shots&&$('plImage').value!=='none'],['volume',!!line?.grid]])for(const e of box.querySelectorAll('[data-'+name+']'))e.hidden=!on;
 $('plNote').textContent=shots?'Shots of one midpoint are sorted into its gather, so dips and diffractions are included'+($('plImage').value==='none'?' and stay unmigrated. ':'. Migration puts them back in place, with travel times through the smoothed model. A wrong velocity bends the gathers. ')+(kind==='waves'?'The wave equation adds refractions, internal multiples and, with a free surface, ghosts and surface multiples. The direct wave is modelled alone and taken out. ':'Rays leave out the direct wave, multiples and refractions. ')+($('plImage').value==='none'?'Times, angles and spreading are corrected for level layers below the midpoint, so AVO values hold where dips are small.':'Multiples and refractions are not removed first. The ends of the line are imaged with fewer traces.'):'Each gather uses level layers below its midpoint, like migrated gathers. Dips, diffractions and multiples are left out.';
 const angle=!shots&&$('plAxis').value==='angle';$('plMaxName').textContent=angle?'Largest angle (°)':'Farthest offset (m)';$('plMuteRow').hidden=angle;$('plCorrectRow').hidden=angle||shots&&$('plImage').value!=='none';$('plWayRow').hidden=!D||D.c.ny<2;$('plAtRow').hidden=$('plWayRow').hidden||survey;$('plRun').textContent=survey?'Run survey':'Run line';
 const cross=$('plWay').value==='crossline'&&D?.c.ny>1;$('plFromName').textContent='From '+(cross?'inline':'crossline');$('plToName').textContent='To '+(cross?'inline':'crossline');
 if(running)return;
 try{const s=settings(),n=s.places.length,g=s.run?.geometry;$('plPlan').textContent=(g?g.shots.length.toLocaleString('en')+(g.shots.length===1?' shot':' shots every '+fmt(g.spacing,5)+' m')+', offsets every '+fmt(2*g.half,5)+' m to '+fmt(g.max,5)+' m. '+(s.free&&s.source==='waves'?'On the grid, the source is '+fmt(s.depths[0],3)+' m and the receivers are '+fmt(s.depths[1],3)+' m deep. ':''):'')+n.toLocaleString('en')+(n===1?' gather, ':' gathers, ')+(n*s.o.count).toLocaleString('en')+' traces of '+Math.round((s.o.ns-1)*s.o.dt*1000)+' ms. SEG-Y file: '+size(3600+n*s.o.count*(240+4*s.o.ns))+'.'+(s.imaging?steep(s):'');$('plRun').disabled=false;timer=setTimeout(()=>guess(s),350)}
 catch(e){$('plPlan').textContent=e.message;if(e.field)$(e.field).setAttribute('aria-invalid','true');$('plRun').disabled=true}
}
// Dip whose main frequencies up to twice the peak pass the protection against aliasing.
function steep(s){const v=studioWaveParts.range(s.c,s.places[0].y).vmin,f=.7*v/(4*s.o.freq0*(s.places[1].x-s.places[0].x)*s.c.dx);return f>=Math.sin(s.imaging.limit*Math.PI/180)?'':' With this midpoint interval, dips above '+Math.round(Math.asin(f)*180/Math.PI)+'° lose high frequencies.'}
// The run time follows from one gather in the middle of the line, timed in a worker.
async function guess(s){
 if(running||!box.open||typeof Worker!=='function')return;const text=$('plPlan').textContent,about=t=>{$('plPlan').textContent=text+' About '+(t<1?'1 s':t<90?Math.ceil(t)+' s':t<5400?Math.ceil(t/60)+' min':fmt(t/3600,2)+' h')+'.'};if(s.run){const t=studioShotLine.seconds(s.run);if(t)about(t);return}const id=++job,from=performance.now(),p=s.places[s.places.length>>1];
 try{const rock=column(s.c,p),build=performance.now()-from;let ms=0;await compute({...s,places:[p]},()=>id!==job,(i,r)=>{ms=r.ms},[rock]);if(id!==job||running)return;const t=s.places.length*(build+ms/threads(s))/1000;about(t)}catch{}
}
const threads=s=>Math.max(1,Math.min(8,cpuCount(),s.places.length));

/* Run. Gathers reach the caller in the order of the line, or inline by inline. */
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
// Migrated gathers of a line. The recorded ones stay, so the velocity can change without new shots.
// Waves guided by the first layer are stronger than any reflection and would be spread over the image. They are taken out in a narrow band.
function withoutDirect({raw,places,o,c,wave}){
 const {count,ns,dt,max}=o,out=raw.slice(),w=1/wave.freq,ease=.5*w;
 places.forEach((p,i)=>{const v=forwardEngines.engineColumn(c,p.x,p.y).v[0];for(let k=1;k<count;k++){const at=max*k/(count-1)/v;if(at<3*w)continue;const from=at-.4*w,to=at+2*w;for(let j=Math.max(0,Math.floor((from-ease)/dt));j<=Math.min(ns-1,Math.ceil((to+ease)/dt));j++){const t=j*dt,u=t<from?(from-t)/ease:t>to?(t-to)/ease:0;out[(i*count+k)*ns+j]*=Math.sin(Math.PI/2*Math.min(1,u))**2}}});
 return out;
}
async function migrate(run,want,stopped){
 const {c,places,o,moves}=run,raw=want.direct?withoutDirect(run):run.raw,bins=places.map(p=>p.x*c.dx),p=studioShotMigration.plan({...want,c,y:places[0].y,geometry:run.run.geometry,bins,ns:o.ns,dt:o.dt,freq:run.wave.freq});studioCheckAllocation(p.bytes+raw.byteLength,'Prestack migration');
 const rock=places.map(p=>column(c,p)),K=rock.map((e,i)=>e.map((q,k)=>({t:moves[i].t0[k],z:q.z,v:q.a.vp}))),strength=rock.map(e=>{const l=e[0].layers[0];return o.fluid||l.fluid?1:1/(1-(l.vs/l.vp)**2)});
 const {image,sine,interval,levels,every}=await studioShotMigration.run(p,{raw,reflectors:K,strength,stopped,say(text,f){if(stopped())return;say(text);$('plProgress').value=f}});
 return {want,interval,levels,every,mean:velocityMean(interval,levels),raw:image,moves:moves.map((m,i)=>{const s=m.sine.map((v,q)=>Number.isFinite(v)&&Number.isFinite(sine[i][q])?sine[i][q]:v),{gain,...rest}=m;return {...rest,sine:s,flat:true}})};
}
const same=(a,b)=>!!a&&!!b&&['scale','smooth','limit','direct'].every(k=>a[k]===b[k]);
// A field of levels read at a sample.
const between=(a,image,i,j)=>{const p=Math.min(image.levels-1.001,j/image.every),m=Math.floor(p),f=p-m,o=i*image.levels+m;return a[o]*(1-f)+a[o+1]*f};
// Picks of the velocity along the line, once for every image.
async function analyse(run,stopped=()=>false){
 const {image,o,places}=run;if(image.study?.mute===o.mute)return image.study;const picks=[];let last=performance.now();
 for(let i=0;i<places.length;i++){picks.push(velocityPicks(lineProcess(...madeOf(i,run),o,taps).gather,{...o,mute:0,half:Math.max(3,Math.round(.5/run.wave.freq/o.dt))},j=>between(image.mean,image,i,j)));if(performance.now()-last>24){say('Velocity analysis: '+(i+1)+' of '+places.length);await pause();last=performance.now();if(stopped()||line!==run||run.image!==image)return null}}
 const step=(places[1].x-places[0].x)*run.c.dx,off=velocityOff(picks);
 return image.study={mute:o.mute,picks,off,count:picks.flat().length,ratio:velocityField(picks,{...image,dt:o.dt,step,along:Math.max(300,3*step)})};
}
const percent=v=>fmt(100*v,2)+'%';
// The velocity that flattens the gathers becomes the migration velocity.
async function update(back=false){
 if(!line?.image||running||studying)return;studying=true;try{await renew(back)}catch(e){say(e.message,true)}finally{studying=false;draw()}
}
async function renew(back){
 const run=line,image=run.image,{turn,field,...base}=image.want;let want=base,before=null;
 if(!back){before=await analyse(run);if(!before)return;if(before.count<run.places.length/2)return say('Too few clear reflections with at least three traces. Use more traces per gather or a wider stretch mute.',true);want={...base,turn:(turn||0)+1,field:velocityUpdate(image.interval,before.ratio,image.levels)}}
 if(!await remigrate(run,want))return;run.image=run.made;if(!await restack(run,run.o))return;if(back)return say('Image updated with the start velocity.');
 const after=await analyse(run);if(after)say('Velocity updated. The gathers were off by '+percent(before.off)+' of velocity, now by '+percent(after.off)+'.');draw();
}
const blank=(n,ns)=>Object.fromEntries(KEPT.map(k=>[k,new Float32Array(n*ns)]));
async function go(){
 if(running)return;if(busy||liveDirty||largeProcessing||labJobActive||traceExportBusy)return say('Wait until the model and other tasks are finished.',true);
 let s,out=null;try{s=settings()}catch(e){plan();return say(e.message,true)}
 const n=s.places.length,ns=s.o.ns,d=D,old=line;let keep=true,run;
 // Largest number of reflectors in a few gathers, for the memory of times and angles.
 try{
  const deep=Math.max(...[.1,.5,.9].map(f=>column(s.c,s.places[Math.floor(f*(n-1))]).length)),base=n*(ns*4*KEPT.length+deep*24+400)+threads(s)*s.o.count*ns*16;line=shown=null;derived={};
  try{studioCheckAllocation(base,'Prestack '+(s.grid?'survey':'line'))}catch(e){throw Error('The stacks need '+size(base)+' of memory, more than the budget allows. Choose a larger step, a smaller area or a longer interval.')}
  try{studioCheckAllocation(base+bytes(s)+n*deep*s.o.count*25,'Prestack line')}catch(e){if(s.run)throw e;keep=false}
  run={...s,stacks:blank(n,ns),raw:keep?new Float32Array(n*s.o.count*ns):null,moves:Array(n).fill(null),done:0};
 }catch(e){line=old;return say(e.message,true)}
 line=old;const corrected=$('plFile').value==='corrected';if(s.grid&&$('plWrite').checked){out=await target('prestack_survey.sgy');if(!out)return;if(running||D!==d)return out.drop()}
 const id=++job,stopped=()=>id!==job;let wrote=0,lead=-1,trouble='';line=run;shown=null;derived={};
 running=true;largeProcessing=true;$('plStop').hidden=$('plProgress').hidden=false;$('plProgress').value=0;buttons();say('Modelling gathers…');const from=performance.now();let last=0;owner=d;field=null;zoom={x:0,y:0,zx:1,zy:1};pick={i:s.grid?0:n>>1,k:-1};plan();draw();
 try{
  if(s.run)s.given=sorter(run,stopped);const put=out&&writer(run,corrected,out);
  const all=await compute(s,stopped,async(i,r)=>{
   if(stopped())return;run.raw?.set(r.raw,i*s.o.count*ns);for(const k of KEPT)run.stacks[k].set(r.p[k],i*ns);const {t0,z,A,B}=r.moves;run.moves[i]=keep?r.moves:{t0,z,A,B};if(put){await put(i,r.raw,r.moves,r.p.gather);wrote=i+1}run.done=i+1;if(!s.run)$('plProgress').value=run.done/n;
   const now=performance.now();if(now-last>(s.grid?1500:400)){last=now;const left=(now-from)/1000*(n-run.done)/run.done;if(!s.run)say('Modelling gathers: '+run.done.toLocaleString('en')+' of '+n.toLocaleString('en')+(s.grid&&now-from>4000?', '+span(left)+' left':''));derived={};field=null;if(s.grid){pick={i:0,k:lead};if(lead<0){choose();lead=pick.k}const k=follow()[run.done-1];pick={i:run.done-1,k}}draw()}
  });
  if(out){if(wrote)await out.close();else await out.drop();out=null}
  trim(run);if(!run.done){line=null;say('Stopped.');return}
  if(all&&s.imaging){derived={};draw();try{run.made=await migrate(run,s.imaging,stopped)}catch(e){trouble=stopped()?' The migration was stopped.':' Not migrated: '+e.message;$('plImage').value='none'}if(run.made){run.image=run.made;await restack(run,run.o)}}
  seconds=(performance.now()-from)/1000;
  derived={};pick.i=s.grid?Math.floor(run.grid.ny/2)*run.grid.nx+(run.grid.nx>>1):run.done>>1;choose();
  say((all?'':'Stopped. ')+run.done.toLocaleString('en')+(run.done===1?' gather':' gathers')+(run.image?', migrated,':'')+' in '+(seconds<90?fmt(seconds,2)+' s':span(seconds))+'.'+trouble+(wrote?' The file holds '+wrote.toLocaleString('en')+' gathers.':'')+(keep?'':s.grid?' Stacks are in memory. Gathers are modelled again when you open or save them.':' The gathers do not fit in the memory budget. They are modelled again when you open or save them.'));
 }catch(e){line=null;say(e.message,true);try{await out?.drop()}catch{}}
 finally{running=false;largeProcessing=false;$('plStop').hidden=$('plProgress').hidden=true;derived={};field=null;plan();buttons();draw();if(line?.done&&!stopped())window.studioResults?.deliver('prestack')}
}
const span=t=>t<90?Math.ceil(t)+' s':t<5400?Math.ceil(t/60)+' min':fmt(t/3600,2)+' h';
// After a stop, the finished part of the line stays, or the finished inlines of a survey.
function trim(run){if(run.done===run.places.length)return;if(run.grid){const {nx}=run.grid;run.grid=run.done<nx?{nx:run.done,ny:1}:{nx,ny:Math.floor(run.done/nx)};run.done=run.grid.nx*run.grid.ny}const n=run.done,ns=run.o.ns;run.places=run.places.slice(0,n);run.moves.length=n;for(const k of KEPT)run.stacks[k]=run.stacks[k].slice(0,n*ns);if(run.raw)run.raw=run.raw.slice(0,n*run.o.count*ns);pick.i=Math.min(pick.i,n-1)}
const rawOf=(i,run=line)=>{const {o}=run,m=o.count*o.ns;return run.raw?run.raw.subarray(i*m,(i+1)*m):null};
// What the stacks are made of: migrated gathers if there are any.
const madeOf=(i,run=line)=>{const {o,image}=run,m=o.count*o.ns;return image?[image.raw.subarray(i*m,(i+1)*m),image.moves[i]]:[rawOf(i,run),run.moves[i]]};
// The chosen gather, from memory or modelled again.
function gather(i){
 if(shown?.i===i&&shown.line===line&&shown.o===line.o)return shown;
 let raw=rawOf(i),moves=line.moves[i];if(!raw){const {c,places,o,wave}=line,p=places[i];({raw,moves}=lineModel(column(c,p),o,wave,c.seed*7919+p.y*c.nx+p.x))}
 return shown={i,line,o:line.o,raw,moves,gather:lineProcess(...(line.image?madeOf(i):[raw,moves]),line.o,taps).gather};
}
// New correction or angle ranges use the gathers in memory.
let redo=0;
async function reprocess(){
 if(!line||running)return;const id=++redo,run=line;let p,want=null;try{p=processing();if(run.run)want=imaging(run.source)}catch{return}
 if(!line.raw){line.stale=true;say('Press Run to use the new settings.');return}
 if(want&&!same(run.made?.want,want)&&!await remigrate(run,want))return;
 run.image=want?run.made:null;
 if(await restack(run,{...run.o,...p},()=>id!==redo||line!==run||running))say(want?'Image updated.':'Stacks updated.');
}
// Migrates the shots of the line again. The image on show changes only when it succeeds.
async function remigrate(run,want){
  // Only one task at a time uses the workers and the memory.
  if(busy||largeProcessing||labJobActive||traceExportBusy){say('Wait until the other tasks are finished, then choose the image again.',true);return false}
  if(run.places.length<8){say('Migration needs at least 8 gathers.',true);return false}
  const task=++job,stopped=()=>task!==job;running=true;$('plStop').hidden=$('plProgress').hidden=false;$('plProgress').value=0;buttons();
  try{run.made=await migrate(run,want,stopped)}catch(e){want=run.image?.want||null;say(stopped()?'Stopped. The image is unchanged.':e.message,!stopped());$('plImage').value=want?'kirchhoff':'none';if(want){$('plVelocity').value=fmt(100*want.scale,5);$('plSmooth').value=want.smooth;$('plDip').value=want.limit}return false}
  finally{running=false;$('plStop').hidden=$('plProgress').hidden=true;buttons();plan()}
  return true;
}
// Stacks and attributes of all gathers with new settings. Returns false when dropped.
async function restack(run,o,dropped=()=>false){
 const n=run.places.length,ns=o.ns,out=blank(n,ns);let last=performance.now();
 for(let i=0;i<n;i++){const r=lineProcess(...madeOf(i,run),o,taps);for(const k of KEPT)out[k].set(r[k],i*ns);if(performance.now()-last>24){say('Stacking: '+(i+1)+' of '+n);await pause();last=performance.now();if(dropped())return false}}
 run.o=o;run.stacks=out;shown=null;derived={};field=null;draw();return true;
}

/* Derived sections, reflectors and the trend */
// Gathers of the line on show: all of a line, or one inline or crossline of a survey.
function row(){
 const g=line.grid,n=line.places.length,key=g?line.cross?'c'+pick.i%g.nx:'i'+Math.floor(pick.i/g.nx):'';if(derived.row?.key===key&&derived.row.n===n)return derived.row.list;
 const list=!g?Array.from({length:n},(_,i)=>i):line.cross?Array.from({length:g.ny},(_,j)=>j*g.nx+pick.i%g.nx):Array.from({length:g.nx},(_,i)=>Math.floor(pick.i/g.nx)*g.nx+i);derived.row={key,n,list};return list;
}
function table(){const list=row();if(derived.table?.of===list)return derived.table.list;const all=tableOf(list);derived.table={of:list,list:all};return all}
function tableOf(those){
 const {o,stacks,moves}=line,list=[];
 for(const i of those){const m=moves[i];if(!m||i>=line.done)continue;for(let k=0;k<m.t0.length;k++){const p=m.t0[k]/o.dt,j=Math.floor(p),f=p-j;if(j<0||j+1>=o.ns)continue;const at=a=>a[i*o.ns+j]*(1-f)+a[i*o.ns+j+1]*f;list.push({i,k,A:at(stacks.A),B:at(stacks.B)})}}
 return list;
}
// The background trend comes from the whole line, or from gathers spread over the survey.
const trend=()=>derived.trend??=lineTrend((line.grid?tableOf(Array.from({length:Math.min(400,line.done)},(_,i,n=Math.min(400,line.done))=>Math.floor((i+.5)*line.done/n))):table()).map(q=>[q.A,q.B]));
// One sample of a section without a copy of the whole volume.
function value(name=view){const s=line.stacks,{ns}=line.o;if(KEPT.includes(name)){const a=s[name];return (i,j)=>a[i*ns+j]}if(name==='speed'){const image=line.image,a=image?.study?.ratio;return a?(i,j)=>between(a,image,i,j)-1:()=>0}if(name==='change')return (i,j)=>s.far[i*ns+j]-s.near[i*ns+j];const t=trend(),r=Math.hypot(1,t);return (i,j)=>(s.B[i*ns+j]-t*s.A[i*ns+j])/r}
function section(name=view){
 const s=line.stacks;if(KEPT.includes(name))return s[name];if(derived[name])return derived[name];
 if(name==='change')return derived[name]=s.far.map((v,i)=>v-s.near[i]);const t=trend(),r=Math.hypot(1,t);return derived[name]=s.B.map((v,i)=>(v-t*s.A[i])/r);
}
const strong=a=>{const n=Math.min(40000,a.length),s=Float32Array.from({length:n},(_,i)=>Math.abs(a[Math.floor(i*a.length/n)])).filter(Number.isFinite).sort();return s[Math.floor(.995*(s.length-1))]||s.at(-1)||1};
const level=name=>derived['level '+name]??=(()=>{const at=value(name),{ns}=line.o,all=line.places.length*ns,n=Math.min(40000,all);return strong(Float32Array.from({length:n},(_,i)=>{const q=Math.floor(i*all/n);return at(Math.floor(q/ns),q%ns)}))})();
const rough=()=>before()?derived['level raw']??=strong(line.raw||gather(pick.i).raw):level('full');
const before=()=>$('plBefore').checked&&line.o.axis==='offset';
const last=()=>derived.end??=Math.min((line.o.ns-1)*line.o.dt,line.moves.reduce((a,m)=>m?Math.max(a,m.t0.at(-1)):a,0)+waveHalf(line.wave)+.03);
// The strongest reflection of the chosen gather below the seabed whose stack agrees in sign with its coefficient, so it stands clear of its neighbours.
function choose(){const m=line.moves[pick.i];if(!m)return;const seen=line.o.mode==='PP'?new Map(tableOf([pick.i]).map(q=>[q.k,q.A])):null,force=k=>seen&&!Number.isFinite(m.A[k])?Math.abs(seen.get(k)||0):seen?Math.max(0,Math.min(m.A[k]*Math.sign(seen.get(k)||0),Math.abs(seen.get(k)||0))):Math.abs(m.A[k]);let best=-1;for(let k=0;k<m.A.length;k++){const p=force(k);if(line.c.water>0&&!k&&m.A.length>1||!Number.isFinite(p)||m.t0[k]>(line.o.ns-1)*line.o.dt)continue;if(best<0||p>force(best))best=k}pick.k=best}
// One reflector followed from the chosen point to its neighbours: the nearest time with a similar coefficient. It ends where none fits, as at a fault.
function follow(){
 const key=pick.i+' '+pick.k+' '+line.done;if(derived.follow?.key===key)return derived.follow.list;const {moves}=line,list=Array(moves.length).fill(-1),nx=line.grid?.nx||moves.length,ny=line.grid?.ny||1;
 if(pick.k>=0&&moves[pick.i]){
  // Steeper steps are allowed between midpoints that are farther apart.
  const P=line.places,gap=j=>j<P.length?Math.max(.02,Math.min(.1,.0006*Math.hypot((P[j].x-P[0].x)*line.c.dx,(P[j].y-P[0].y)*line.c.dy))):.02,wide=[gap(1),gap(nx)];
  list[pick.i]=pick.k;const queue=[{i:pick.i,a:moves[pick.i].A[pick.k],way:-1,slope:0}];
  for(let at=0;at<queue.length;at++){
   const {i,a,way,slope}=queue[at],t=moves[i].t0[list[i]],x=i%nx,y=Math.floor(i/nx);
   for(const [w,ok,j] of [[0,x+1<nx,i+1],[1,x>0,i-1],[2,y+1<ny,i+nx],[3,y>0,i-nx]]){
    if(!ok||list[j]>=0||j>=line.done||!moves[j])continue;const m=moves[j],rise=w===way?slope:0,most=wide[w>>1];let best=-1,d=Infinity;
    for(let k=0;k<m.t0.length;k++){const q=Math.abs(m.t0[k]-t-rise);const e=Math.abs(m.A[k]-a)/(.02+.4*Math.abs(a)),cost=q/most+(e||0);if(q<most&&!(e>1)&&cost<d){d=cost;best=k}}
    if(best<0)continue;list[j]=best;queue.push({i:j,a:Number.isFinite(m.A[best])?m.A[best]:a,way:w,slope:clip(m.t0[best]-t,-most,most)});
   }
  }
 }
 derived.follow={key,list};return list;
}

/* Plots */
const look=studioLook(()=>draw());for(const [id,name] of [['plSection','Prestack line'],['plGather','Gather'],['plStrip','Gathers along the line']])studioDisplays.add('#'+id,{name,fields:look.fields,fit:'plFit'});
const colours=()=>look.lut||paletteLUT();
function frame(id,title){const {ctx:g,w,h}=studioPlotCanvas($(id)),L=54,T=22,B=34;g.clearRect(0,0,w,h);g.textAlign='left';g.fillStyle=css('--text');g.font='600 11px '+css('--font');let t=title;while(t.length>4&&g.measureText(t).width>w-L-10)t=t.slice(0,-2);g.fillText(t===title?t:t+'…',L,14);return geo[id]={g,L,T,W:Math.max(20,w-L-10),H:Math.max(20,h-T-B)}}
function rule(f,x,y,xlabel,ylabel,ticks=null){
 const {g,L,T,W,H}=f;g.strokeStyle=css('--line2')||css('--line');g.lineWidth=1;g.strokeRect(L+.5,T+.5,W-1,H-1);g.font='10.5px '+css('--font');g.fillStyle=css('--muted');g.textAlign='center';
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
const across=p=>line.c.xl+p.x*line.c.step,inline=p=>line.c.il+p.y*line.c.step,number_=p=>line.cross?inline(p):across(p),label=p=>line.grid?'Inline '+inline(p)+', crossline '+across(p):(line.cross?'Inline ':'Crossline ')+number_(p),ends=()=>{const n=row().length;return [zoom.x*n,(zoom.x+1/zoom.zx)*n]};
// Line numbers under the midpoints.
function numbers(f,a,b){const n=row().map(i=>line.places[i]),first=number_(n[0]),by=n.length>1?number_(n[1])-first:1;return studioTicks(first+(a-.5)*by,first+(b-.5)*by,Math.max(2,f.W/75)).filter(Number.isInteger).map(t=>[t,f.L+((t-first)/by+.5-a)/(b-a)*f.W])}
function drawSection(){
 const f=frame('plSection',VIEWS[view][0]+(view==='speed'?' that flattens the gathers, colours to ±'+fmt(100*speedTop(),2)+'%':'')+(view==='near'||view==='mid'||view==='far'?', '+[[0,0],[0,1],[1,2]][['near','mid','far'].indexOf(view)].map((q,i)=>i?line.o.angles[q]:view==='near'?0:line.o.angles[q]).join('–')+'°':'')+(line.cross?', crossline '+across(line.places[pick.i]):', inline '+inline(line.places[pick.i]))),{g,L,T,W,H}=f,{ns,dt}=line.o,those=row(),n=those.length,a=value(),[x0,x1]=ends(),[t0,t1]=times(),{image,left,top}=studioRaster(g,L,T,W,H),rw=image.width,rh=image.height;
 field=studioField(field,[view,line.stacks,those,line.done,x0,x1,t0,t1,rw,rh],()=>studioInterpolate((i,j)=>a(those[i],j),Array.from({length:rw},(_,i)=>clip(x0+(i+.5)*(x1-x0)/rw-.5,0,n-1)),Array.from({length:rh},(_,j)=>clip((t0+(j+.5)*(t1-t0)/rh)/dt,0,ns-1)),n,ns));
 studioRecolor(image,field.data,view==='speed'?1/speedTop():look.scale/level(view),colours());g.putImageData(image,left,top);
 const X=i=>L+(i+.5-x0)/(x1-x0)*W,Y=t=>T+(t-t0)/(t1-t0)*H;g.save();g.beginPath();g.rect(L,T,W,H);g.clip();
 const list=follow();for(const [colour,width] of [['#fff',3.5],['#111',1.4]]){g.strokeStyle=colour;g.lineWidth=width;g.beginPath();let on=false;those.forEach((q,i)=>{const k=list[q];if(k<0){on=false;return}g[on?'lineTo':'moveTo'](X(i),Y(line.moves[q].t0[k]));on=true});g.stroke()}
 g.strokeStyle='#111';g.lineWidth=1.2;g.setLineDash([5,4]);g.beginPath();{const x=X(those.indexOf(pick.i));g.moveTo(x,T);g.lineTo(x,T+H)}g.stroke();g.restore();
 rule(f,null,[1000*t0,1000*t1],line.cross?'Inline':'Crossline','Two-way time (ms)',numbers(f,x0,x1));
}
// The colours of the velocity change reach at least 2%.
const speedTop=()=>Math.max(.02,1.15*level('speed'));
function drawGather(){
 const early=before(),q=gather(pick.i),{count,ns,max,axis}=line.o,f=frame('plGather',(early?line.image?'Before migration, ':'Before correction, ':line.image?'Migrated gather, ':'Gather, ')+label(line.places[pick.i]).toLowerCase()),a=early?q.raw:q.gather;
 traces(f,u=>[a,Math.min(count-1,Math.floor(u*count))*ns],rough());const [t0,t1]=times(),m=q.moves,half=.5*max/(count-1);
 if(pick.k>=0){const {g,L,T,W,H}=f;g.save();g.beginPath();g.rect(L,T,W,H);g.clip();g.strokeStyle='#111';g.setLineDash([5,4]);g.beginPath();let on=false;for(let i=0;i<count;i++){const u=m.out[pick.k*count+i],x=max*i/(count-1),t=early?Math.sqrt(m.t0[pick.k]**2+x*x*u):m.t0[pick.k];if(!Number.isFinite(t)){on=false;continue}g[on?'lineTo':'moveTo'](L+(i+.5)/count*W,T+(t-t0)/(t1-t0)*H);on=true}g.stroke();g.restore()}
 if(axis==='offset'&&trial?.i===pick.i&&$('plCorner').value==='speed'){const {g,L,T,W,H}=f,c=1/trial.v**2-(early?0:used(trial.t));g.save();g.beginPath();g.rect(L,T,W,H);g.clip();g.strokeStyle='#d9731a';g.lineWidth=2.2;g.beginPath();for(let i=0;i<count;i++){const x=max*i/(count-1),u=trial.t**2+x*x*c;if(u<0)break;g[i?'lineTo':'moveTo'](L+(i+.5)/count*W,T+(Math.sqrt(u)-t0)/(t1-t0)*H)}g.stroke();g.restore()}
 rule(f,[-half,max+half],[1000*t0,1000*t1],axis==='angle'?'Incidence angle (°)':'Offset (m)','Time (ms)');
}
function strip(){const [a,b]=ends(),i0=Math.max(0,Math.ceil(a-.5)),those=row().filter(i=>i<line.done),i1=Math.min(those.length-1,Math.floor(b-.5)),n=Math.min(STRIP,i1-i0+1);return n<1?[]:Array.from({length:n},(_,k)=>those[Math.round(n>1?i0+k*(i1-i0)/(n-1):(i0+i1)/2)])}
function drawStrip(){
 const list=strip(),early=before(),f=frame('plStrip','Gathers along the line, '+(line.o.axis==='angle'?'angle':'offset')+' grows to the right in each');if(!list.length)return;
 if(!line.raw){f.g.fillStyle=css('--muted');f.g.textAlign='center';f.g.fillText('The gathers are not kept in memory. The chosen one is shown on the right.',f.L+f.W/2,f.T+f.H/2);return}
 const {count,ns}=line.o,key=list.join()+line.done,had=derived.strip;let data=had?.key===key&&had.o===line.o?had.data:null;
 if(!early&&!data){data=list.map(i=>lineProcess(...madeOf(i),line.o,taps).gather);derived.strip={key,o:line.o,data}}
 const all=early?line.raw:null,flat=all?null:(derived.strip.flat??=(()=>{const a=new Float32Array(list.length*count*ns);data.forEach((d,i)=>a.set(d,i*count*ns));return a})());
 traces(f,u=>{const k=Math.min(list.length-1,Math.floor(u*list.length)),v=(u*list.length-k)/.93;if(v>=1)return null;const i=Math.min(count-1,Math.floor(v*count));return all?[all,(list[k]*count+i)*ns]:[flat,(k*count+i)*ns]},rough());
 const {g,L,T,W,H}=f,at=list.indexOf(pick.i);if(at>=0){g.strokeStyle=css('--accent');g.lineWidth=2;g.strokeRect(L+at/list.length*W+1,T+1,W/list.length*.95,H-2)}
 const [t0,t1]=times(),every=Math.ceil(list.length/Math.max(1,W/48));rule(f,null,[1000*t0,1000*t1],line.cross?'Inline':'Crossline','Time (ms)',list.flatMap((i,k)=>k%every?[]:[[number_(line.places[i]),L+(k+.465)/list.length*W]]));
}
// Map of a survey: time or strength of the chosen reflector, or a slice at its time.
function drawMap(){
 const kind=$('plLow').value,{nx,ny}=line.grid,{dt,ns}=line.o,list=follow(),at=value(),t=pick.k>=0?line.moves[pick.i].t0[pick.k]:timeAt(.5),read=(i,t)=>{const p=t/dt,j=Math.floor(p),f=p-j;return j>=0&&j+1<ns?at(i,j)*(1-f)+at(i,j+1)*f:NaN};
 const data=Float32Array.from({length:nx*ny},(_,i)=>i>=line.done?NaN:kind==='slice'?read(i,t):list[i]<0?NaN:kind==='time'?1000*line.moves[i].t0[list[i]]:read(i,line.moves[i].t0[list[i]]));derived.map=data;
 let lo=Infinity,hi=-Infinity;for(const v of data)if(Number.isFinite(v)){lo=Math.min(lo,v);hi=Math.max(hi,v)}const time=kind==='time',high=level(view)/look.scale,name=VIEWS[view][0];
 const f=frame('plStrip',time?'Time of the chosen reflector'+(hi>=lo?', '+Math.round(lo)+' to '+Math.round(hi)+' ms':''):kind==='slice'?name+' at '+Math.round(1000*t)+' ms':name+' on the chosen reflector'+(hi>=lo?', '+fmt(lo,2)+' to '+fmt(hi,2):'')),{g,L,T,W,H}=f,{image,left,top}=studioRaster(g,L,T,W,H),w=image.width,h=image.height,px=image.data,lut=time?look.lut||paletteLUT('viridis'):colours(),back=studioPlotDark()?[38,44,52]:[232,237,235];
 // Inlines grow upwards.
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=data[(ny-1-Math.floor((y+.5)*ny/h))*nx+Math.floor((x+.5)*nx/w)],o=4*(y*w+x);if(Number.isFinite(v)){const c=3*Math.round(255*clip(time?(v-lo)/((hi-lo)||1):.5+.5*v/high,0,1));px[o]=lut[c];px[o+1]=lut[c+1];px[o+2]=lut[c+2]}else{px[o]=back[0];px[o+1]=back[1];px[o+2]=back[2]}px[o+3]=255}
 g.putImageData(image,left,top);const X=L+(pick.i%nx+.5)/nx*W,Y=T+(ny-Math.floor(pick.i/nx)-.5)/ny*H;for(const [colour,width] of [['#fff',3],['#111',1.2]]){g.strokeStyle=colour;g.lineWidth=width;g.beginPath();if(line.cross){g.moveTo(X,T);g.lineTo(X,T+H)}else{g.moveTo(L,Y);g.lineTo(L+W,Y)}g.stroke();g.beginPath();g.arc(X,Y,4,0,7);g.stroke()}
 const a=line.places[0],b=line.places[nx*ny-1],ex=nx>1?(across(b)-across(a))/(nx-1)/2:.5,ey=ny>1?(inline(b)-inline(a))/(ny-1)/2:.5;rule(f,[across(a)-ex,across(b)+ex],[inline(b)+ey,inline(a)-ey],'Crossline','Inline');geo.plStrip.map=true;
}
// Curvature that the migration has taken out at a time below the chosen midpoint, as 1/V².
const used=t=>line.image?1/between(line.image.mean,line.image,pick.i,t/line.o.dt)**2:0;
// Semblance of the chosen gather over velocity. Unmigrated gathers show the stacking velocity.
function drawSpeed(){
 const f=frame('plCross',(line.image?'Semblance, RMS velocity':'Semblance, stacking velocity')),{g,L,T,W,H}=f;if(line.o.axis!=='offset'){g.fillStyle=css('--muted');g.textAlign='center';g.fillText('For gathers in offset only',L+W/2,T+H/2);return}
 const {image,o}=line,q=gather(pick.i),m=line.moves[pick.i],{dt,ns}=o,[t0,t1]=times();let s=derived.speed;
 if(s?.of!==q){
  const known=[...m.near].filter(v=>v>0).map(v=>1/Math.sqrt(v));if(image)for(let j=0;j<last()/dt;j+=20)known.push(between(image.mean,image,pick.i,j));const lo=.8*Math.min(...known),hi=1.2*Math.max(...known),n=96;
  if(!(hi>lo))return;s=derived.speed={of:q,lo,hi,n,...velocityScan(image?q.gather:q.raw,{...o,mute:image?0:o.mute,half:Math.max(3,Math.round(.5/line.wave.freq/dt))},(j,k)=>1/(lo+(k+.5)*(hi-lo)/n)**2-used(j*dt),n,2)};
 }
 const {image:px,left,top}=studioRaster(g,L,T,W,H),w=px.width,h=px.height,lut=paletteLUT('viridis');
 for(let y=0;y<h;y++){const r=clip((t0+(y+.5)*(t1-t0)/h)/dt/s.every,0,s.rows-1.001),a=Math.floor(r),e=r-a;for(let x=0;x<w;x++){const v=clip((x+.5)*s.n/w-.5,0,s.n-1.001),b=Math.floor(v),u=v-b,at=k=>s.out[k*s.n+b]*(1-u)+s.out[k*s.n+b+1]*u,c=3*Math.round(255*clip(at(a)*(1-e)+at(a+1)*e,0,1)),p=4*(y*w+x);px.data[p]=lut[c];px.data[p+1]=lut[c+1];px.data[p+2]=lut[c+2];px.data[p+3]=255}}
 g.putImageData(px,left,top);const X=v=>L+(v-s.lo)/(s.hi-s.lo)*W,Y=t=>T+(t-t0)/(t1-t0)*H,path=(at,colour,dash=[])=>{for(const [c,b] of [['#0009',4],[colour,2]]){g.strokeStyle=c;g.lineWidth=b;g.setLineDash(dash);g.beginPath();for(let k=0;k<=80;k++){const t=t0+(t1-t0)*k/80;g[k?'lineTo':'moveTo'](X(at(t)),Y(t))}g.stroke()}g.setLineDash([])};
 g.save();g.beginPath();g.rect(L,T,W,H);g.clip();if(image){path(t=>between(image.mean,image,pick.i,t/dt),'#fff',[6,4]);const r=image.study?.ratio;if(r)path(t=>between(image.mean,image,pick.i,t/dt)*between(r,image,pick.i,t/dt),'#ff9d3c')}
 // Moveout velocity of the rock at each reflector.
 m.t0.forEach((t,k)=>{if(!(m.near[k]>0))return;g.beginPath();g.arc(X(1/Math.sqrt(m.near[k])),Y(t),4,0,7);g.fillStyle='#fff';g.fill();g.strokeStyle='#111';g.lineWidth=1.3;g.stroke()});
 if(trial?.i===pick.i){g.strokeStyle='#ff9d3c';g.lineWidth=2.5;const x=X(trial.v),y=Y(trial.t);g.beginPath();g.moveTo(x-7,y);g.lineTo(x+7,y);g.moveTo(x,y-7);g.lineTo(x,y+7);g.stroke()}
 g.restore();geo.plCross={...f,speed:s};rule(f,[s.lo,s.hi],[1000*t0,1000*t1],'○ model'+(image?'   – – used':'')+(image?.study?'   — picked':'')+'   Velocity (m/s)','Time (ms)');
}
function drawCross(){
 const f=frame('plCross','Intercept and gradient of the reflectors'),{g,L,T,W,H}=f;if(line.o.mode!=='PP'){g.fillStyle=css('--muted');g.textAlign='center';g.fillText('For PP waves only',L+W/2,T+H/2);return}
 const all=table().filter(q=>q.A||q.B),size=k=>1.08*all.reduce((a,q)=>Math.max(a,Math.abs(q[k])),1e-6),a=size('A'),b=size('B'),X=v=>L+(v/a+1)/2*W,Y=v=>T+(1-v/b)/2*H,list=follow(),dot=(q,r)=>{g.beginPath();g.arc(X(q.A),Y(q.B),r,0,7);g.fill()},every=Math.ceil(all.length/6000);
 g.save();g.beginPath();g.rect(L,T,W,H);g.clip();g.strokeStyle=css('--line2')||css('--line');g.lineWidth=1;g.beginPath();g.moveTo(X(0),T);g.lineTo(X(0),T+H);g.moveTo(L,Y(0));g.lineTo(L+W,Y(0));g.stroke();
 g.strokeStyle=css('--muted');g.setLineDash([5,4]);g.beginPath();g.moveTo(X(-a),Y(-a*trend()));g.lineTo(X(a),Y(a*trend()));g.stroke();g.setLineDash([]);
 g.fillStyle=css('--muted');g.globalAlpha=.55;all.forEach((q,i)=>{if(i%every===0&&list[q.i]!==q.k)dot(q,2)});g.globalAlpha=1;g.fillStyle='#d9731a';for(const q of all)if(list[q.i]===q.k)dot(q,2.8);
 g.restore();geo.plCross={...f,all,X,Y};rule(f,[-a,a],[b,-b],'Intercept','Gradient',studioTicks(-a,a,Math.max(3,W/45)).map(t=>[t,X(t)]));
 g.textAlign='left';g.font='10.5px '+css('--font');g.fillStyle='#d9731a';g.fillRect(L+8,T+9,8,8);g.fillStyle=css('--text');g.fillText('Chosen reflector',L+21,T+17);g.fillStyle=css('--muted');g.fillRect(L+8,T+28,10,1.5);g.fillStyle=css('--text');g.fillText('Background trend',L+21,T+33);
}
// AVO class of the top of a sand, after Rutherford and Williams, and Castagna.
const avoClass=(A,B)=>A>.02&&B<0?'class I':Math.abs(A)<=.02&&B<0?'class II':A<-.02&&B<0?'class III':A<-.02&&B>0?'class IV':'';
function read(){
 if(!line||pick.k<0||!line.moves[pick.i]){$('plRead').textContent='';return}const m=line.moves[pick.i],k=pick.k,q=tableOf([pick.i]).find(q=>q.k===k),pp=line.o.mode==='PP';
 if(trial?.i===pick.i&&$('plCorner').value==='speed'&&derived.speed){const s=derived.speed,r=clip(Math.round(trial.t/line.o.dt/s.every),0,s.rows-1),v=clip(Math.floor((trial.v-s.lo)/(s.hi-s.lo)*s.n),0,s.n-1),u=used(trial.t);$('plRead').textContent=label(line.places[pick.i])+', '+Math.round(1000*trial.t)+' ms: '+Math.round(trial.v)+' m/s has a semblance of '+fmt(s.out[r*s.n+v],2)+(u?'. The migration used '+Math.round(1/Math.sqrt(u))+' m/s, which is '+Math.abs(100*(1/Math.sqrt(u)/trial.v-1)).toFixed(1)+'% '+(trial.v**2*u>1?'less':'more'):'')+'. The orange curve shows its moveout.';return}
 $('plRead').textContent=label(line.places[pick.i])+', reflector '+(k+1)+' of '+m.t0.length+' at '+Math.round(m.z[k])+' m, '+Math.round(1000*m.t0[k])+' ms'+(pp&&q?': intercept '+fmt(q.A)+' and gradient '+fmt(q.B)+' from the gathers'+(Number.isFinite(m.A[k])?', '+fmt(m.A[k])+' and '+fmt(m.B[k])+' from the rock'+(avoClass(m.A[k],m.B[k])?' (like a '+avoClass(m.A[k],m.B[k])+' sand top)':''):''):'')+'.';
}
// The section and the gather on view, for the main window.
let mainView='both';
function output(){
 if(!line?.done)return null;if(pick.i>=line.done)pick={i:line.done-1,k:-1};const {ns,dt,count,max,axis}=line.o,those=row().filter(q=>q<line.done),out=[],base={h:ns,y:j=>j*dt*1000,sy:dt*1000,uy:'ms'};
 if(mainView!=='gather'){const v=view==='speed'&&!line.image?'full':view,a=value(v),top=v==='speed'?speedTop():level(v);out.push({...base,w:those.length,get:(i,j)=>a(those[i],j),lo:-top,hi:top,title:VIEWS[v][0],short:'Section',xlabel:line.cross?'Inline':'Crossline',ylabel:'Two-way time (ms)',x:i=>number_(line.places[those[i]]),sx:0})}
 if(mainView!=='section'){const early=before(),q=gather(pick.i),a=early?q.raw:q.gather,top=rough();out.push({...base,w:count,get:(i,j)=>a[i*ns+j],lo:-top,hi:top,title:'Gather, '+label(line.places[pick.i]).toLowerCase(),short:'Gather',xlabel:axis==='angle'?'Incidence angle (°)':'Offset (m)',ylabel:'Time (ms)',x:i=>Number((max*i/(count-1)).toPrecision(5)),sx:axis==='angle'?0:max/(count-1),ux:'m'})}
 return out;
}
// Before the first gathers: the seismic of the model with the part of the line that will be run.
function first(){
 if(!D||busy||liveDirty)return false;const P=studioFirst,c=D.c,cross=c.ny>1&&$('plWay').value==='crossline',row=c.ny>1&&$('plWay').value!=='survey'&&!cross?Math.round((number('plAt')-c.il)/c.step):null,a=(number('plFrom')-c.xl)/c.step*c.dx,b=(number('plTo')-c.xl)/c.step*c.dx;
 if(!P.seismic($('plSection'),{line:row,title:cross?'The seismic of the model now':'The seismic of the model now, with the line to run',note:running?'The section grows while the gathers are modelled.':'Press Run line for gathers, angle stacks and AVO.',over:(f,g)=>{if(cross||!(b>a))return;const x=f.X(a*f.kx),y=f.X(b*f.kx);g.fillStyle='rgba(18,24,21,.45)';g.fillRect(f.L,f.T,x-f.L,f.H);g.fillRect(y,f.T,f.L+f.W-y,f.H);g.strokeStyle='#f0a32c';g.lineWidth=2;g.strokeRect(x,f.T+1,y-x,f.H-2)}}))return false;
 P.wait($('plGather'),'Gather','The gather below the cursor');P.wait($('plStrip'),'Gathers along the line','');P.wait($('plCross'),'Amplitude with angle','');return true}
let asked=0,studying=false;function draw(){window.studioResults?.changed('prestack');cancelAnimationFrame(asked);asked=requestAnimationFrame(paint)}
function paint(){
 if(!box.open)return;for(const b of $('plViews').children){b.setAttribute('aria-pressed',String(b.dataset.view===view));b.disabled=!!line&&line.o.mode==='PS'&&['A','B','fluid'].includes(b.dataset.view);if(b.dataset.view==='speed')b.hidden=!line?.image}
 if(view==='speed'&&!line?.image)view='full';for(const e of box.querySelectorAll('[data-imaged]'))e.hidden=!line?.image;$('plRevert').hidden=!line?.image?.want.turn;$('plSpeeds').hidden=!line?.image||$('plCorner').value!=='speed';
 if(line?.image&&!running&&line.image.study?.mute!==line.o.mute&&(view==='speed'||$('plCorner').value==='speed')&&!studying){studying=true;const run=line;analyse(run).then(r=>{studying=false;if(r&&line===run){derived={};field=null;say('Velocity analysis finished. The gathers are off by '+percent(r.off)+' of velocity in the median.')}draw()},e=>{studying=false;say(e.message,true)})}
 $('plBeforeName').textContent='Gathers before '+(line?.image?'migration':'correction');$('plBefore').disabled=!!line&&line.o.axis==='angle';
 if((!line||!line.done)&&first()){read();return}
 if(!line||!line.done){for(const id of ['plSection','plGather','plStrip','plCross']){const {ctx:g,w,h}=studioPlotCanvas($(id));g.clearRect(0,0,w,h);if(id==='plSection'){g.fillStyle=css('--muted');g.textAlign='center';g.font='11.5px '+css('--font');g.fillText(running?'The section grows while the gathers are modelled.':D?'Press Run line.':'Generate a model first.',w/2,h/2)}}read();return}
 if(line.o.mode==='PS'&&['A','B','fluid'].includes(view))view='full';if(pick.i>=line.done)pick={i:line.done-1,k:-1};
 if(line.grid){$('plSliceWay').value=line.cross?'crossline':'inline';const n=$('plSliceAt'),p=line.places[pick.i];if(document.activeElement!==n)n.value=line.cross?across(p):inline(p);n.step=(line.grid.nx>1&&line.cross?line.places[1].x-line.places[0].x:line.grid.ny>1?line.places[line.grid.nx].y-line.places[0].y:1)*line.c.step}
 drawSection();drawGather();if(line.grid&&$('plLow').value!=='gathers')drawMap();else drawStrip();if($('plCorner').value==='speed')drawSpeed();else drawCross();read();
}
function buttons(){const on=!!line&&!running;$('plRun').hidden=running;for(const id of ['plSegy','plStack','plCsv','plPng','plUpdate','plRevert','plSpeeds'])$(id).disabled=!on;$('plCsv').disabled=!on||line.o.mode!=='PP';$('plStack').textContent=line?.grid?'Save volume (SEG-Y)':'Save section (SEG-Y)'}

/* Files */
const VERSION=()=>document.querySelector('meta[name=version]').content;
function heading(what,extra){const {c,o,wave,source,image}=line,shots=source!=='local';return [what,'SEISMODEL STUDIO '+VERSION(),...(shots?[(source==='rays'?'RAY-TRACED ':'FINITE-DIFFERENCE ')+(o.fluid?'ACOUSTIC':'ELASTIC')+' SHOTS SORTED TO MIDPOINTS'+(image?'':', UNMIGRATED'),...(image?['PRESTACK KIRCHHOFF DEPTH MIGRATION OF EACH OFFSET, IN VERTICAL TWO-WAY TIME','MIGRATION VELOCITY '+fmt(100*image.want.scale,5)+' PERCENT OF MODEL, SMOOTHED '+image.want.smooth+' M, DIP '+image.want.limit+' DEG',...(image.want.turn?['VELOCITY UPDATED FROM THE GATHERS '+image.want.turn+(image.want.turn>1?' TIMES':' TIME')]:[])]:[]),'LINE SOURCE, 45 DEGREE PHASE REMOVED / PRESSURE / DIRECT WAVE LEFT OUT',line.free?'FREE SURFACE / SOURCE '+line.depths[0]+' M, RECEIVERS '+line.depths[1]+' M DEEP':'ABSORBING SURFACE / SOURCE AND RECEIVERS AT 0 M']:['LEVEL LAYERS BELOW EACH MIDPOINT, PRIMARIES, EXACT PLANE-WAVE COEFFICIENTS']),...(anisotropic(c)?[c.anisoMode+' ROCK'+(shots?'':' WITH LEVEL INTERFACES')]:[]),...extra,'WAVELET '+String(wave.wave).toUpperCase()+' '+wave.freq+' HZ'+(shots?', ZERO TIME AT ITS PEAK':' / NOISE '+o.noise+' RMS')]}
const spot=(p,d)=>{const q=geom(line.c,p.x+d/line.c.dx,p.y,0);return [q.mx,q.my]},numbered=(p,i=0)=>{const q=geom(line.c,p.x,p.y,0);return {il:q.il,xl:q.xl,cdp:line.grid?i+1:line.cross?q.il:q.xl}};
async function target(name){
 if(typeof showSaveFilePicker==='function')try{const w=await (await showSaveFilePicker({suggestedName:name})).createWritable();return {write:b=>w.write(b),close:()=>w.close(),drop:()=>w.abort()}}catch(e){if(e.name==='AbortError')return null}
 const parts=[];return {write:b=>{parts.push(new Blob([b]))},close:()=>download(name,parts,'application/octet-stream'),drop(){}};
}
// Writes gathers one after another. The first call adds the file header.
function writer(run,corrected,out){
 const {o,places,grid}=run,{count,ns,dt,max}=o,angle=o.axis==='angle',was=line;line=run;
 const text=heading('PRESTACK '+o.mode+' GATHERS / '+(angle?'ANGLE IN DEGREES':'OFFSET IN METRES')+' IN BYTES 37-40',[(grid?grid.ny+' X '+grid.nx+' = ':'')+places.length+' GATHERS OF '+count+' TRACES / CDP IN BYTES 21-24','INLINE IN BYTES 189-192, CROSSLINE IN 193-196',run.image?corrected?'MIGRATED, STRETCH MUTE '+Math.round(100*o.mute)+' PERCENT':'MIGRATED, NOT MUTED':angle?'FLATTENED TO ZERO-OFFSET TIME WITHOUT STRETCH':corrected?'MOVEOUT CORRECTED, STRETCH MUTE '+Math.round(100*o.mute)+' PERCENT':'NOT CORRECTED FOR MOVEOUT','SOURCE AND RECEIVER ON BOTH SIDES OF THE MIDPOINT ALONG THE INLINE']);line=was;
 const field=run.run&&!run.image&&[];if(field)run.run.geometry.shots.forEach((q,n)=>q.live.forEach(({bin,k},j)=>{field[bin*count+k]=[n+1,j+1]}));
 return async(i,raw,moves,done=null)=>{
  const dead=Array.from({length:count},(_,k)=>!Number.isFinite(raw[k*ns])),a=(corrected?done||lineProcess(raw,moves,o,taps).gather:raw).map(v=>Number.isFinite(v)?v:0),p=places[i],h=numbered(p,i),list=Array.from({length:count},(_,k)=>{const v=max*k/(count-1),[sx,sy]=spot(p,angle?0:-v/2),[gx,gy]=spot(p,angle?0:v/2);return {data:a.subarray(k*ns,(k+1)*ns),ffid:field?.[i*count+k]?.[0]??(field?0:i+1),channel:field?.[i*count+k]?.[1]??(field?0:k+1),id:dead[k]?2:1,offset:v,sx,sy,gx,gy,sourceDepth:run.depths?.[0]||0,receiverDepth:run.depths?.[1]||0,...h}}),b=waveSegy(list,ns,dt*1000,text,i*count);
  if(!i){const v=new DataView(b);v.setInt16(3226,count);v.setInt16(3228,2)}await out.write(i?new Uint8Array(b,3600):new Uint8Array(b));
 };
}
// Runs a saving task with progress and Stop. work(stopped, tell) returns false when it was stopped.
async function saving(out,what,work){
 const id=++job,stopped=()=>id!==job;let last=0;running=true;$('plStop').hidden=$('plProgress').hidden=false;$('plProgress').value=0;buttons();
 const tell=async(i,n,text)=>{const now=performance.now();if(now-last<40)return;last=now;$('plProgress').value=i/n;say(text+': '+i.toLocaleString('en')+' of '+n.toLocaleString('en'));await pause()};
 try{if(await work(stopped,tell)){await out.close();say(what)}else{await out.drop();say('Saving stopped. No file was written.')}}
 catch(e){try{await out.drop()}catch{}say(e.message,true)}finally{running=false;$('plStop').hidden=$('plProgress').hidden=true;buttons();plan()}
}
async function saveGathers(){
 if(!line||running)return;const run=line,{places}=run,n=places.length,corrected=$('plFile').value==='corrected',out=await target(run.grid?'prestack_survey.sgy':'prestack_line.sgy');if(!out||line!==run||running)return;
 const put=writer(run,corrected,out);
 await saving(out,n.toLocaleString('en')+' gathers saved.',async(stopped,tell)=>{
  if(!run.raw)return compute(run,stopped,async(i,r)=>{await put(i,r.raw,r.moves,r.p.gather);await tell(i+1,n,'Saving gathers')});
  for(let i=0;i<n;i++){if(stopped())return false;await put(i,...madeOf(i,run));await tell(i+1,n,'Saving gathers')}return true;
 });
}
async function saveSection(){
 if(!line||running)return;const run=line,name=view,at=value(),{o,places,grid}=run,n=o.ns,out=grid?await target('prestack_volume_'+name+'.sgy'):null;if(line!==run||running||grid&&!out)return;
 const what=VIEWS[name][0].replace('−','MINUS').toUpperCase(),text=heading(what+' / '+o.mode,[...(grid?[grid.ny+' INLINES X '+grid.nx+' CROSSLINES']:[]),'ANGLE RANGES 0-'+o.angles.join('-')+' DEGREES',...(o.axis==='offset'?[(run.image?'MIGRATED':'MOVEOUT CORRECTED')+', STRETCH MUTE '+Math.round(100*o.mute)+' PERCENT']:[]),...(name==='fluid'?['GRADIENT MINUS '+fmt(trend(),4)+' TIMES INTERCEPT, DIVIDED BY '+fmt(Math.hypot(1,trend()),4)]:[]),'INLINE IN BYTES 189-192, CROSSLINE IN 193-196']);
 const block=(from,to)=>waveSegy(places.slice(from,to).map((p,k)=>{const i=from+k,[x,y]=spot(p,0);return {data:Float32Array.from({length:n},(_,j)=>at(i,j)),ffid:i+1,channel:1,offset:0,sx:x,sy:y,gx:x,gy:y,sourceDepth:0,receiverDepth:0,...numbered(p,i)}}),n,o.dt*1000,text,from);
 if(!grid)return download('prestack_'+name+'.sgy',[block(0,places.length)]);
 await saving(out,places.length.toLocaleString('en')+' traces saved.',async(stopped,tell)=>{for(let i=0;i<places.length;i+=64){if(stopped())return false;const b=block(i,Math.min(places.length,i+64));if(!i)new DataView(b).setInt16(3212,Math.min(32767,grid.nx));await out.write(new Uint8Array(b,i?3600:0));await tell(i,places.length,'Saving traces')}return true});
}
// Migration velocities of every midpoint, and the ones that flatten its gather.
async function saveSpeeds(){
 if(!line?.image||running)return;const run=line,study=await analyse(run);if(!study)return;const {image,places,o}=run,rows=['inline,crossline,x_m,y_m,time_ms,rms_velocity_m_s,interval_velocity_m_s,flattening_rms_velocity_m_s'];
 places.forEach((p,i)=>{const h=numbered(p,i),[x,y]=spot(p,0);for(let m=0;m<image.levels&&m*image.every*o.dt<=last();m++){const q=i*image.levels+m;rows.push([h.il,h.xl,x.toFixed(2),y.toFixed(2),(1000*m*image.every*o.dt).toFixed(1),image.mean[q].toFixed(1),image.interval[q].toFixed(1),(image.mean[q]*study.ratio[q]).toFixed(1)].join(','))}});
 download('migration_velocity.csv',[rows.join('\n')+'\n'],'text/csv');
}
async function saveTable(){
 if(!line||running)return;const run=line,{places,moves,grid}=run,list=follow(),v=a=>Number.isFinite(a)?a.toPrecision(5):'',head='inline,crossline,x_m,y_m,reflector,depth_m,time_ms,intercept,gradient,rock_intercept,rock_gradient,chosen\n';
 const block=(from,to)=>tableOf(Array.from({length:to-from},(_,i)=>from+i)).map(q=>{const p=places[q.i],h=numbered(p,q.i),[x,y]=spot(p,0),m=moves[q.i];return [h.il,h.xl,x.toFixed(2),y.toFixed(2),q.k+1,m.z[q.k].toFixed(2),(1000*m.t0[q.k]).toFixed(3),v(q.A),v(q.B),v(m.A[q.k]),v(m.B[q.k]),list[q.i]===q.k?1:0].join(',')+'\n'}).join('');
 if(!grid)return download('avo_table.csv',[head+block(0,places.length)],'text/csv');
 const out=await target('avo_table.csv');if(!out||line!==run||running)return;await saving(out,'AVO table saved.',async(stopped,tell)=>{await out.write(head);for(let i=0;i<places.length;i+=100){if(stopped())return false;await out.write(block(i,Math.min(places.length,i+100)));await tell(i,places.length,'Saving the table')}return true});
}
function savePicture(){const all=['plSection','plGather','plStrip','plCross'].map($),area=$('plGrid').getBoundingClientRect(),s=all[0].width/all[0].clientWidth,cv=document.createElement('canvas'),g=cv.getContext('2d');cv.width=Math.round(area.width*s);cv.height=Math.round(area.height*s);g.fillStyle=css('--panel')||'#fff';g.fillRect(0,0,cv.width,cv.height);for(const c of all){const r=c.getBoundingClientRect();g.drawImage(c,(r.left-area.left)*s,(r.top-area.top)*s,r.width*s,r.height*s)}cv.toBlob(b=>download('prestack_line.png',[b],'image/png'))}

/* Mouse and keys */
const at=(id,e)=>{const f=geo[id];if(!f||!line?.done)return null;const p=studioPlotPointer($(id),e),u=(p.x-f.L)/f.W,v=(p.y-f.T)/f.H;return u>=0&&u<1&&v>=0&&v<1?{u,v,p,f}:null};
const move=i=>{const list=follow();pick={i:clip(i,0,line.done-1),k:-1};pick.k=list[pick.i];if(pick.k<0)choose();draw()};
function take(i,t){const m=line.moves[i=clip(i,0,line.done-1)];let k=-1,d=Infinity;m.t0.forEach((v,q)=>{const e=Math.abs(v-t);if(e<d){d=e;k=q}});pick={i,k};draw()}
const timeAt=v=>{const [a,b]=times();return a+v*(b-a)};
{const cv=$('plSection');let grab=null;const bound=()=>{zoom.x=clip(zoom.x,0,1-1/zoom.zx);zoom.y=clip(zoom.y,0,1-1/zoom.zy)};
 cv.addEventListener('wheel',e=>{const q=at('plSection',e);if(!q)return;e.preventDefault();const f=e.deltaY<0?1.25:.8,x=zoom.x+q.u/zoom.zx,y=zoom.y+q.v/zoom.zy;zoom.zx=clip(zoom.zx*f,1,Math.max(1,row().length/4));zoom.zy=clip(zoom.zy*f,1,30);zoom.x=x-q.u/zoom.zx;zoom.y=y-q.v/zoom.zy;bound();draw()},{passive:false});
 cv.addEventListener('pointerdown',e=>{const q=at('plSection',e);if(e.button||!q)return;grab={x:e.clientX,y:e.clientY,at:{...zoom},q,moved:false};cv.setPointerCapture(e.pointerId)});
 cv.addEventListener('pointermove',e=>{if(!grab)return;const dx=e.clientX-grab.x,dy=e.clientY-grab.y;if(!grab.moved&&Math.hypot(dx,dy)<4)return;grab.moved=true;zoom.x=grab.at.x-dx/geo.plSection.W/zoom.zx;zoom.y=grab.at.y-dy/geo.plSection.H/zoom.zy;bound();draw()});
 cv.addEventListener('pointerup',()=>{if(grab&&!grab.moved){const [a,b]=ends();const those=row();take(those[clip(Math.floor(a+grab.q.u*(b-a)),0,those.length-1)],timeAt(grab.q.v))}grab=null});cv.addEventListener('pointercancel',()=>{grab=null});
 cv.addEventListener('keydown',e=>{const d=(e.key==='ArrowRight')-(e.key==='ArrowLeft');if(!d||!line?.done)return;e.preventDefault();{const those=row();move(those[clip(those.indexOf(pick.i)+d*(e.shiftKey?10:1),0,those.length-1)])}})}
$('plGather').onclick=e=>{const q=at('plGather',e);if(q)take(pick.i,timeAt(q.v))};
$('plStrip').onclick=e=>{const q=at('plStrip',e);if(q?.f.map){const {nx,ny}=line.grid;return move((ny-1-Math.floor(q.v*ny))*nx+Math.floor(q.u*nx))}const list=q&&strip();if(q&&list.length)take(list[Math.min(list.length-1,Math.floor(q.u*list.length))],timeAt(q.v))};
$('plCross').onclick=e=>{const q=at('plCross',e);if(q?.f.speed){const {lo,hi}=q.f.speed;trial={i:pick.i,t:timeAt(q.v),v:lo+q.u*(hi-lo)};return draw()}if(!q?.f.all)return;let best=null,d=14;for(const r of q.f.all){const h=Math.hypot(q.f.X(r.A)-q.p.x,q.f.Y(r.B)-q.p.y);if(h<d){d=h;best=r}}if(best){pick={i:best.i,k:best.k};draw()}};
for(const [k,[name,title]] of Object.entries(VIEWS)){const b=document.createElement('button');b.type='button';b.textContent=name;b.title=title;b.dataset.view=k;b.onclick=()=>{view=k;draw()};$('plViews').append(b)}
// Start values that keep a run short. Every one can be changed.
function suggest(){const kind=$('plSource').value,n=D?D.c.nx:1;if(D)$('plFreq').value=fmt(effectFreq(D.c)||25,3);$('plStep').value=kind==='local'?1:Math.max(1,Math.ceil(n/(kind==='waves'?50:120)));$('plCount').value=kind==='local'?30:kind==='rays'?20:12;$('plDt').value=kind==='local'?2:4}
$('plLow').onchange=draw;$('plSliceWay').onchange=()=>{if(!line?.grid)return;line.cross=$('plSliceWay').value==='crossline';zoom={x:0,y:0,zx:1,zy:1};draw()};
$('plSliceAt').onchange=()=>{if(!line?.grid)return;const {nx,ny}=line.grid,v=number('plSliceAt'),of=line.cross?i=>across(line.places[i]):i=>inline(line.places[i*nx]),n=line.cross?nx:ny;if(!Number.isFinite(v))return draw();let best=0;for(let i=1;i<n;i++)if(Math.abs(of(i)-v)<Math.abs(of(best)-v))best=i;$('plSliceAt').value=of(best);move(line.cross?Math.floor(pick.i/nx)*nx+best:best*nx+pick.i%nx)};
let wait=0;const PROCESS=['plNear','plMid','plFar','plMute','plCorrect','plImage'],IMAGE=['plVelocity','plSmooth','plDip','plDirect'];
$('plForm').onsubmit=e=>{e.preventDefault();go()};$('plForm').addEventListener('input',e=>{if(e.target.id==='plAxis')$('plMax').value=e.target.value==='angle'?40:3000;if(e.target.id==='plWay')range(true);if(e.target.id==='plSource')suggest();plan();if(PROCESS.includes(e.target.id)){clearTimeout(wait);wait=setTimeout(reprocess,250)}});
// Migration takes a while, so its numbers count once they are entered.
$('plForm').addEventListener('change',e=>{if(IMAGE.includes(e.target.id)&&line?.run&&$('plImage').value!=='none'){clearTimeout(wait);wait=setTimeout(reprocess,50)}});
$('plStop').onclick=()=>{job++;say('Stopping…')};$('plClose').onclick=()=>box.close();$('plFit').onclick=()=>{zoom={x:0,y:0,zx:1,zy:1};draw()};$('plBefore').onchange=draw;$('plSegy').onclick=saveGathers;$('plStack').onclick=saveSection;$('plCsv').onclick=saveTable;$('plSpeeds').onclick=saveSpeeds;$('plUpdate').onclick=()=>update();$('plRevert').onclick=()=>update(true);$('plCorner').onchange=draw;$('plPng').onclick=savePicture;
for(const type of ['input','change'])box.addEventListener(type,e=>e.stopPropagation());
box.addEventListener('close',()=>{job++;clearTimeout(timer)});new ResizeObserver(()=>{if(box.open)draw()}).observe($('plGrid'));
$('palette').addEventListener('input',()=>{if(box.open)draw()});
// The line of the section on view, over its whole length.
function range(keep){const c=D.c,cross=$('plWay').value==='crossline'&&c.ny>1,n=cross?c.ny:c.nx,first=cross?c.il:c.xl,row=clip(Math.round(num(cross?'ix':'iy')||0),0,(cross?c.nx:c.ny)-1);$('plAt').value=(cross?c.xl:c.il)+row*c.step;$('plFrom').value=first;$('plTo').value=first+(n-1)*c.step;$('plFromY').value=c.il;$('plToY').value=c.il+(c.ny-1)*c.step;for(const id of ['plAt','plFrom','plTo','plFromY','plToY'])$(id).step=c.step}
document.addEventListener('seismodel-generated',()=>{if(D!==owner&&!running&&line){line=shown=null;derived={}}if(box.open&&D){range();plan();buttons();draw()}});
$('prestackLineOpen').onclick=()=>window.studioPrestackLine.open();
// Shots of the line for the noise window. NaN marks traces that were not recorded.
function records(){
 const run=line;if(!run?.run||!run.raw||!run.done||running)return null;const {geometry}=run.run,{count,ns,dt}=run.o,clean=run.quiet||run.raw,width=(run.c.nx-1)*run.c.dx,at=(q,i)=>(q.live[i].bin*count+q.live[i].k)*ns;
 return {key:clean,width,line:run,list:geometry.shots.map((q,k)=>({index:k,sx:q.x,x:q.live.map(l=>q.x+2*l.k*geometry.half),n:q.live.length,ns,dt,width,trace:i=>clean.subarray(at(q,i),at(q,i)+ns)})),
  // Blocks of one shot go back to the gathers.
  put(all,k,block){const q=geometry.shots[k];q.live.forEach((_,i)=>all.set(block.subarray(i*ns,(i+1)*ns),at(q,i)))},blank:()=>new Float32Array(clean.length).fill(NaN)};
}
// Full stack of any traces with the geometry of the line: migrated as the line is, or corrected for moveout.
async function imageOf(raw,stopped=()=>false){
 const run=line,{o}=run,n=run.places.length,m=o.count*o.ns,made=run.image?await migrate({...run,raw},run.image.want,stopped):null,out=new Float32Array(n*o.ns);
 for(let i=0;i<n;i++){out.set(lineProcess(made?made.raw.subarray(i*m,(i+1)*m):raw.subarray(i*m,(i+1)*m),made?made.moves[i]:run.moves[i],o,taps).full,i*o.ns);if(i%16===15){await pause();if(stopped())return null}}
 return {data:out,made};
}
// Noisy gathers take the place of the clean ones in every view of the line. The clean ones stay for the way back.
async function swap(noise,made){
 const run=line;run.quiet??=run.raw;run.still??=run.image;if(noise){run.raw=run.quiet.map((v,i)=>v+noise[i]);if(run.still&&made)run.image={...run.still,study:null,raw:run.still.raw.map((v,i)=>v+made.raw[i])}}else{run.raw=run.quiet;run.image=run.still}
 run.made=run.image;await restack(run,run.o);return true;
}
return {records,imageOf,swap,get seconds(){try{return studioShotLine.seconds(settings().run)||0}catch{return 0}},get noisy(){return !!line?.quiet&&line.raw!==line.quiet},open(){if(owner!==D&&!running){line=shown=null;derived={};owner=D;if(D){$('plWay').value=val('display')==='Crossline section'&&D.c.ny>1?'crossline':'inline';range()}}if(!box.open)box.showModal();if(!line)say(D?'':'Generate a model first.');plan();buttons();draw()},get line(){return line},get pick(){return pick},get zoom(){return zoom},section,table,follow,trend,gather,value,row,get map(){return derived.map},panels:output,choose:(i,j)=>{if(!line?.done||mainView==='gather')return;const those=row().filter(q=>q<line.done);if(i<those.length)take(those[i],j*line.o.dt)},
 marks(){if(!line?.done||line.cross)return null;const p=line.places[pick.i],{max,axis,count}=line.o,x=p.x*line.c.dx;return axis==='offset'?{sources:[{x,z:0}],receivers:Array.from({length:count},(_,i)=>[-1,1].map(s=>({x:x+s*max*i/(count-1)/2,z:0}))).flat()}:{sources:[{x,z:0}]}},
 controls(){const n=line?row().filter(q=>q<line.done):[],at=n.indexOf(pick.i);return [{name:'Show',options:[['both','Section and gather'],['section','Section'],['gather','Gather']],get:()=>mainView,set:v=>{mainView=v;draw()}},
  {name:'Section',options:Object.entries(VIEWS).filter(([k])=>!(k==='speed'&&!line?.image)&&!(line?.o.mode==='PS'&&['A','B','fluid'].includes(k))).map(([k,v])=>[k,v[0]]),get:()=>view,set:v=>{view=v;field=null;draw()}},
  {name:'Gather at',options:n.map((q,i)=>[String(i),label(line.places[q])]),get:()=>String(at),set:v=>{const those=row().filter(q=>q<line.done);if(those[v]!==undefined){pick={i:those[v],k:-1};choose();draw()}}},...(line?.grid?['plSliceWay','plSliceAt']:[])]}};
})();
window.studioPrestackLine=studioPrestackLine;

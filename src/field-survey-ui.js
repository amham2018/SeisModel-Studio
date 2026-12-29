// Field survey window: layout, one shot at a time on the screen, and the whole survey to SEG-Y.
const studioFieldSurvey=(()=>{
'use strict';
const box=$('fieldSurvey'),F=fieldSurveyLibrary(),clip=(v,a,b)=>Math.max(a,Math.min(b,v)),fmt=(v,d=3)=>Number(v.toPrecision(d)).toLocaleString('en-US'),css=k=>getComputedStyle(document.documentElement).getPropertyValue(k).trim(),all=q=>[...box.querySelectorAll(q)],wait=()=>new Promise(r=>setTimeout(r));
const NUMBERS='Cables CableGap ReceiverLineGap LiveLines Channels Group SourceLineGap ShotGap Near Guns SourceDepth CableDepth Slant Feather Scatter Multiples Refraction Roll RollHz RollSlow RollFast Scatterers Air Relief ReliefSize Weather WeatherSize V0 V1 Ambient Swell SwellShare Tug Ship Wind Power Mains Pump Strength Dead Reversed Spikes'.split(' ');
let run=null,job=0,running=false,shown=null,asked=0,owner=null,sized=null;
const say=(t,bad)=>{$('fsStatus').textContent=t;$('fsStatus').style.color=bad?'var(--ws-danger)':''};
const why=()=>!D?'Generate a model first.':busy||liveDirty?'Wait until the model is up to date.':'';

/* Workers */
function survey(){
 const F=fieldSurveyLibrary();let c,rec,e;
 const tasks={
  model(m){c=m.c;return {}},
  columns({from,to,grid}){const {nx,sx,sy,nt,knots}=grid,n=to-from,out={A:new Float32Array(n*nt),B:new Float32Array(n*nt),V2:new Float32Array(n*knots),VI:new Float32Array(n*knots),water:new Float32Array(n),bed:new Float32Array(n)};
   for(let i=0;i<n;i++){const k=from+i,m=F.column(pre46Column(c,Math.min(c.nx-1,k%nx*sx/c.dx),Math.min(c.ny-1,Math.floor(k/nx)*sy/c.dy),true),grid);out.A.set(m.A,i*nt);out.B.set(m.B,i*nt);out.V2.set(m.V2,i*knots);out.VI.set(m.VI,i*knots);out.water[i]=m.water;out.bed[i]=m.bed;}return out;},
  heads({x,y}){const f=pre46Column(c,x,y,true);return {heads:F.heads(f.at(-1).layers,f.at(-1).b)}},
  plane({re,im,mx,my,inverse}){const n=mx*my,a=new Float64Array(n),b=new Float64Array(n);for(let s=0;s<re.length;s+=n){a.set(re.subarray(s,s+n));b.set(im.subarray(s,s+n));F.plane(a,b,mx,my,inverse);re.set(a,s);im.set(b,s);}return {re,im};},
  shift({re,im,ks,q}){const nt=q.nt,a=new Float64Array(nt),b=new Float64Array(nt);for(let i=0;i<ks.length;i++){a.set(re.subarray(i*nt,(i+1)*nt));b.set(im.subarray(i*nt,(i+1)*nt));F.shift(a,b,ks[i],q);re.set(a,i*nt);im.set(b,i*nt);}return {re,im};},
  field(m){e=m.e;e.plan=F.layout(e.o);rec=F.recorder(e);return {}},
  settings(m){Object.assign(e,m.e);e.plan=F.layout(e.o);rec=F.recorder(e);return {}},
  shot({i,on,clean}){const {ns}=e.o,q=e.plan.shots[i],s=e.plan.spread(i),make=on=>{const a=new Float32Array(s.n*ns),m={offset:new Float32Array(s.n),dead:new Uint8Array(s.n),from:new Float32Array(s.n),to:new Float32Array(s.n),high:new Float32Array(s.n)};for(let k=0;k<s.n;k++){const t=rec.trace(i,q,s,k,a,k*ns,on);m.offset[k]=t.offset;m.dead[k]=t.dead?1:0;if(t.S){m.from[k]=t.S.delay;m.to[k]=t.G.delay;m.high[k]=t.G.height;}}return {a,m};},full=make(on);return {i,a:full.a,...full.m,...(clean?{b:make(clean).a}:{})};}
 };
 self.onmessage=({data:{id,task,data}})=>{try{const r=tasks[task](data);self.postMessage({id,r},Object.values(r).filter(v=>v?.buffer).map(v=>v.buffer));}catch(x){self.postMessage({id,error:x.message});}};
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
 o.ns=Math.round(num('fsLength')/1000/o.dt)+1;o.runIn=Math.min(.6*(o.near+(o.channels-1)*o.group),.5*o.Lx);const level=num('fsNoise');for(const k of ['ambient','swell','tug','ship','wind','power','pump','strength','dead','reversed','spikes'])o[k]*=level;o.rollFast=Math.max(o.rollFast,o.rollSlow);return o;
}
const parts=()=>Object.fromEntries(all('[data-part]').map(b=>[b.dataset.part,b.checked]));
function rows(){const land=val('fsKind')==='Land',wide=!!D&&D.c.ny>1;all('[data-land]').forEach(n=>{n.hidden=!land});all('[data-sea]').forEach(n=>{n.hidden=land});if(!wide)all('[data-wide],[data-many]').forEach(n=>{n.hidden=true});else all('[data-many]').forEach(n=>{n.hidden=false});$('fsChannelsName').textContent=land?'Channels per line':'Channels per cable';if(!land&&val('fsLower')==='ground')$('fsLower').value='spectrum';$('fsLower').querySelector('[value=ground]').disabled=!land}
// Sizes that suit the model.
function suit(){
 const c=D.c,Lx=(c.nx-1)*c.dx,Ly=(c.ny-1)*c.dy,step=v=>{const p=10**Math.floor(Math.log10(v)),m=v/p;return p*(m<1.5?1:m<3.5?2.5:m<7.5?5:10)},g=step(clip(c.dx,5,50));const land=val('fsKind')==='Land',spread=Math.min(land?.7*Lx:Math.max(.6*Lx,Math.min(3000,Lx)),6000);
 $('fsGroup').value=g;$('fsChannels').value=clip(Math.round(spread/num('fsGroup')),24,480);$('fsShotGap').value=land?num('fsGroup')*2:2*g;
 if(Ly>0){const gap=step(clip(Ly/12,25,300));$('fsReceiverLineGap').value=gap;$('fsLiveLines').value=clip(Math.round(.6*Ly/gap),2,12);$('fsSourceLineGap').value=1.5*gap;$('fsCableGap').value=step(clip(Ly/20,25,100));$('fsCables').value=6}
 const base=c.maxDepth||c.max||3000;let t=0;try{const f=pre46Column(c,c.nx>>1,c.ny>>1,true).at(-1);t=pre46Ray(f.layers,0,'PP').t}catch{t=base/1200}$('fsLength').value=Math.min(8000,Math.ceil((1.25*t+.4)*5)*200);
}
function plan(){
 const bad=why();rows();$('fsRun').disabled=!!bad||running;if(bad){$('fsPlan').textContent=bad;return null}
 if(sized!==D.c.nx+'/'+D.c.ny+'/'+D.c.dx+'/'+D.c.dy+val('fsKind')){sized=D.c.nx+'/'+D.c.ny+'/'+D.c.dx+'/'+D.c.dy+val('fsKind');suit()}
 try{if(!$('fsForm').checkValidity())throw Error('Check the marked settings.');const o=options(),p=F.layout(o),n=p.shots.length*p.most;if(!p.shots.length)throw Error('No shot fits the model.');if(p.shots.length>2e5)throw Error('More than 200,000 shots. Use a larger shot spacing.');if(o.ns>32767)throw Error('More than 32,767 samples. Use a longer interval.');
  const size=n*(240+4*o.ns);$('fsPlan').textContent=p.shots.length.toLocaleString('en')+' shots × '+p.most.toLocaleString('en')+' channels = '+n.toLocaleString('en')+' traces. SEG-Y of '+(size>1e9?fmt(size/1e9)+' GB':fmt(size/1e6)+' MB')+'.'+(val('fsKind')!=='Land'&&!(D.c.water>0)&&!D.c.regional?' This model has no water. Reflections start at the surface.':'');return {o,p}}
 catch(e){$('fsPlan').textContent=e.message;$('fsRun').disabled=true;return null}
}
const busyUi=on=>{running=on;$('fsRun').hidden=on;$('fsStop').hidden=$('fsProgress').hidden=!on;$('fsProgress').value=0;for(const id of ['fsSave','fsOne','fsCsv','fsPng'])$(id).disabled=on||!run;$('fsShot').disabled=$('fsLine').disabled=!run;if(!on)plan()};
const earth=o=>[o.ns,o.dt,o.Q,val('fsKind')==='Land'].join();

/* Shoot */
async function start(){
 if(running||!$('fsForm').reportValidity())return;const q=plan();if(!q)return;const id=++job,stopped=()=>id!==job,{o,p}=q,c=D.c,from=performance.now(),progress=v=>{$('fsProgress').value=v};shown=null;
 const old=run,same=old&&owner===D&&old.key===earth(o);busyUi(true);say(same?'Laying out the survey…':'Reading the model…');
 let made=null;
 try{
  if(same)made={...old,o,plan:p};
  else{
   old?.pool.close();run=null;
   const T=(o.ns-1)*o.dt,high=Math.min(1.1*waveHigh(c),.4/Math.min(.004,Math.max(.001,o.dt))),dt=Math.min(.004,.4/high),nt=Math.ceil(T/dt)+8,sx=Math.max(c.dx,o.Lx/100),nx=Math.max(2,Math.floor(o.Lx/sx+1e-6)+1),sy=c.ny>1?Math.max(c.dy,o.Ly/100):1,ny=c.ny>1?Math.floor(o.Ly/sy+1e-6)+1:1,knots=Math.ceil(nt*dt/.04)+2,grid={nx,ny,sx,sy,nt,dt,knots,gap:.04},n=nx*ny,mx=F.wide(nx),my=F.wide(ny),slices=mx*my*nt*8;
   if(slices>6e8)throw Error('The record is too long for this model. Use a shorter record or a lower wavelet frequency.');
   const workers=pool(clip(Math.floor(9e8/(n*nt*8)),1,Math.min(8,cpuCount())));made={pool:workers,grid,c,key:earth(o),o,plan:p};run=null;
   await workers.every('model',{c});
   const cube={...grid,A:new Float32Array(n*nt),B:new Float32Array(n*nt),V2:new Float32Array(n*knots),VI:new Float32Array(n*knots),water:new Float32Array(n),bed:new Float32Array(n)},part=Math.max(4,Math.ceil(n/200));let done=0;
   const {heads}=await workers.ask(0,'heads',{x:c.nx>>1,y:c.ny>>1});
   await workers.map(Math.ceil(n/part),'columns',i=>[{from:i*part,to:Math.min(n,(i+1)*part),grid}],(i,r)=>{const s=i*part;for(const [k,w] of [['A',nt],['B',nt],['V2',knots],['VI',knots],['water',1],['bed',1]])cube[k].set(r[k],s*w);progress(.45*(++done)*part/n)},stopped);
   say('Dips and diffractions…');
   // Time slices to wavenumbers, upward continuation, and back.
   const nk=mx*my,re=new Float32Array(nk*nt),im=new Float32Array(nk*nt),span=Math.max(1,Math.ceil(nt/60));done=0;
   const turn=async(inverse,low,wide)=>{done=0;await workers.map(Math.ceil(nt/span),'plane',i=>{const a=i*span,b=Math.min(nt,a+span),r=new Float32Array((b-a)*nk),s=new Float32Array((b-a)*nk);for(let j=a;j<b;j++){const u=r.subarray((j-a)*nk,(j-a+1)*nk),v=s.subarray((j-a)*nk,(j-a+1)*nk);if(inverse)for(let k=0;k<nk;k++){u[k]=re[k*nt+j];v[k]=im[k*nt+j]}else{for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){u[y*mx+x]=cube.A[(y*nx+x)*nt+j];v[y*mx+x]=cube.B[(y*nx+x)*nt+j]}F.margin(u,nx,ny,mx,my);F.margin(v,nx,ny,mx,my)}}return [{re:r,im:s,mx,my,inverse},[r.buffer,s.buffer]]},(i,r)=>{const a=i*span,m=r.re.length/nk;for(let j=0;j<m;j++)if(inverse)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){cube.A[(y*nx+x)*nt+a+j]=r.re[j*nk+y*mx+x];cube.B[(y*nx+x)*nt+a+j]=r.im[j*nk+y*mx+x]}else for(let k=0;k<nk;k++){re[k*nt+a+j]=r.re[j*nk+k];im[k*nt+a+j]=r.im[j*nk+k]}progress(low+wide*(++done)*span/nt)},stopped)};
   await turn(false,.45,.07);
   const blocks=[],size=Math.max(1,Math.ceil(knots/24));for(let k=0;k<knots;k+=size){let s=0,m=0;for(let i=0;i<n;i++)for(let j=k;j<Math.min(knots,k+size);j++){s+=cube.VI[i*knots+j];m++}const a=Math.round(k*.04/dt),b=Math.min(nt,Math.round((k+size)*.04/dt));if(b>a)blocks.push({from:a,to:b,v:s/m})}
   const setup={nt,dt,blocks,low:1,high,Q:o.Q,ref:effectFreq(c)},kk=(i,n,d)=>n<2?0:2*Math.PI*(i<=n/2?i:i-n)/(n*d),lot=Math.max(1,Math.ceil(nk/160));done=0;
   await workers.map(Math.ceil(nk/lot),'shift',i=>{const a=i*lot,b=Math.min(nk,a+lot);return [{re:re.slice(a*nt,b*nt),im:im.slice(a*nt,b*nt),ks:Array.from({length:b-a},(_,j)=>Math.hypot(kk((a+j)%mx,mx,sx),kk(Math.floor((a+j)/mx),my,sy))),q:setup}]},(i,r)=>{re.set(r.re,i*lot*nt);im.set(r.im,i*lot*nt);progress(.52+.38*(++done)*lot/nk)},stopped);
   await turn(true,.9,.07);made.heads=heads;await workers.every('field',{e:{o,wave:wavelet(c),cube,heads,ref:1}});
  }
  // The strength of the reflections in the middle shot is the scale of all noise.
  const middle=nearest(p,o.Lx*.5,o.Ly/2);await made.pool.every('settings',{e:{o,ref:1}});const one=await made.pool.ask(0,'shot',{i:middle,on:{reflections:true}});let top=0,s=0,m=0;for(const v of one.a)top=Math.max(top,Math.abs(v));if(!(top>0))throw Error('No reflections in this record. Use a longer record.');for(const v of one.a)if(Math.abs(v)>.01*top){s+=v*v;m++}made.ref=Math.sqrt(s/m);
  await made.pool.every('settings',{e:{o,ref:made.ref}});if(stopped())throw null;
  const bin=o.group/2,cell=Math.max(bin,o.Lx/150);made.fold=F.fold(p,{Lx:o.Lx,Ly:o.Ly,bin:cell,binY:Math.max(o.kind==='Land'?o.shotGap/2:o.cableGap/4,o.Ly/100)});made.unit=bin/cell*(o.Ly>0?Math.min(1,(o.kind==='Land'?o.shotGap/2:o.cableGap/4)/Math.max(o.kind==='Land'?o.shotGap/2:o.cableGap/4,o.Ly/100)):1);
  made.surface=o.kind==='Land'?F.ground(o):null;if(!old||old.o.kind!==o.kind)$('fsLine').value='';run=made;owner=D;$('fsShot').max=p.shots.length;$('fsShot').value=middle+1;busyUi(false);say('Ready in '+((performance.now()-from)/1000).toFixed(1)+' s. Click the map to choose a shot.');await shot();
 }catch(e){if(made&&run!==made&&!same)made.pool.close();else if(same)run=old;busyUi(false);if(stopped()||e===null)say('Stopped.');else say(e.message,true)}
}
const wavelet=c=>({...c,importGrid:undefined,geoHistory:undefined,regional:undefined,layers:undefined,customBodies:undefined});
const nearest=(p,x,y)=>{let k=0,d=1e30;p.shots.forEach((s,i)=>{const e=(s.x-x)**2+(s.y-y)**2;if(e<d-1e-9){d=e;k=i}});return k};
// One shot on the screen.
async function shot(){
 if(!run)return;const now=run,id=++asked,i=clip(num('fsShot')-1,0,now.plan.shots.length-1),t=performance.now();
 try{const [r,clean]=await Promise.all([now.pool.ask(0,'shot',{i,on:parts()}),now.pool.ask(now.pool.count>1?1:0,'shot',{i,on:{reflections:true}})]);if(id!==asked||run!==now)return;now.speed=(performance.now()-t)/2;shown={...r,clean:clean.a,spread:now.plan.spread(i),q:now.plan.shots[i]};$('fsShot').value=i+1;const lines=[...new Set(shown.spread.line)];$('fsLine').min=lines[0];$('fsLine').max=lines.at(-1);if(!lines.includes(num('fsLine')))$('fsLine').value=lines[lines.length>>1];draw()}
 catch(e){if(id===asked&&run===now)say(e.message,true)}
}

/* Plots */
const look=studioLook(()=>draw());studioDisplays.add('#fsRecord',{name:'Shot record',fields:look.fields});const geo={};
function frame(id,title,{x,y,xlabel,ylabel,L=54,R=12,T=22,B=34,xt}){
 const {ctx:g,w,h}=studioPlotCanvas($(id)),W=Math.max(20,w-L-R),H=Math.max(20,h-T-B);g.clearRect(0,0,w,h);g.fillStyle=css('--text');g.textAlign='left';g.font='600 12px '+css('--font');g.fillText(title,L,14);
 const f=geo[id]={g,L,T,W,H,x,y,X:v=>L+(v-x[0])/(x[1]-x[0])*W,Y:v=>T+(v-y[0])/(y[1]-y[0])*H};return Object.assign(f,{axes(){g.strokeStyle=css('--line2')||css('--line');g.lineWidth=1;g.strokeRect(L+.5,T+.5,W-1,H-1);g.font='11px '+css('--font');g.fillStyle=css('--muted');g.textAlign='center';for(const t of studioTicks(Math.min(...x),Math.max(...x),Math.max(2,W/70))){const p=f.X(t);if(p<L-1||p>L+W+1)continue;g.fillRect(p,T+H,1,4);g.fillText(t,p,T+H+15)}g.fillText(xlabel,L+W/2,T+H+28);g.textAlign='right';for(const t of studioTicks(Math.min(...y),Math.max(...y),Math.max(2,H/34))){const p=f.Y(t);if(p<T-1||p>T+H+1)continue;g.fillRect(L-4,p,4,1);g.fillText(t,L-7,p+4)}g.save();g.translate(11,T+H/2);g.rotate(-Math.PI/2);g.textAlign='center';g.fillText(ylabel,0,0);g.restore()}});
}
const ramp=v=>{const a=[[241,245,243],[122,180,165],[20,96,96],[10,44,66]],p=clip(v,0,1)*3,i=Math.min(2,Math.floor(p));return a[i].map((x,j)=>Math.round(x+(a[i+1][j]-x)*(p-i)))};
function map(){
 const {o,plan:p,fold}=run,km=v=>v/1000,flat=!(o.Ly>0),{nx,ny,a}=fold;let top=0;for(const v of a)top=Math.max(top,v);const unit=run.unit;
 if(flat){const f=frame('fsMap','Fold along the line',{x:[0,km(o.Lx)],y:[top*unit*1.1||1,0],xlabel:'Distance (km)',ylabel:'Traces per midpoint'}),{g}=f;f.axes();g.fillStyle='rgb('+ramp(.5)+')';for(let i=0;i<nx;i++){const x=f.L+i/nx*f.W,y=f.Y(a[i]*unit);g.fillRect(x,y,Math.max(1,f.W/nx),f.T+f.H-y)}if(shown){g.strokeStyle='#c2410c';g.lineWidth=2;const x=f.X(km(shown.q.x));g.beginPath();g.moveTo(x,f.T);g.lineTo(x,f.T+f.H);g.stroke()}return}
 const pad=.04*o.Lx,W0=o.Lx+2*pad,H0=o.Ly+2*pad,c=$('fsMap'),b=c.getBoundingClientRect(),iw=Math.max(40,b.width-66),ih=Math.max(40,b.height-56),s=Math.min(iw/W0,ih/H0),ex=(iw/s-W0)/2,ey=(ih/s-H0)/2,f=frame('fsMap','Fold and shots'+(fold.exact?'':', estimated'),{x:[km(-pad-ex),km(o.Lx+pad+ex)],y:[km(-pad-ey),km(o.Ly+pad+ey)],xlabel:'Along inline (km)',ylabel:'Across inlines (km)'}),{g}=f,cv=document.createElement('canvas');
 cv.width=nx;cv.height=ny;const m=new ImageData(nx,ny);for(let i=0;i<nx*ny;i++)m.data.set([...ramp(a[i]/(top||1)),255],4*i);cv.getContext('2d').putImageData(m,0,0);g.imageSmoothingEnabled=false;g.drawImage(cv,f.X(0),f.Y(0),f.X(km(o.Lx))-f.X(0),f.Y(km(o.Ly))-f.Y(0));g.save();g.beginPath();g.rect(f.L,f.T,f.W,f.H);g.clip();
 g.fillStyle='rgba(194,65,12,.55)';const jump=Math.max(1,Math.ceil(p.shots.length/6000));for(let i=0;i<p.shots.length;i+=jump){const q=p.shots[i];g.fillRect(f.X(km(q.x))-.7,f.Y(km(q.y))-.7,1.4,1.4)}
 if(shown){const {spread:r,q}=shown;for(let k=0;k<r.n;k++){g.fillStyle=r.line[k]===num('fsLine')?'#1d4ed8':'rgba(29,78,216,.45)';g.fillRect(f.X(km(r.x[k]))-.8,f.Y(km(r.y[k]))-.8,1.6,1.6)}g.fillStyle='#c2410c';g.strokeStyle='#fff';g.lineWidth=1.5;g.beginPath();g.arc(f.X(km(q.x)),f.Y(km(q.y)),5,0,7);g.fill();g.stroke()}
 g.restore();f.axes();const w=84,x=f.L+f.W-w-8,y=f.T+f.H-14;g.globalAlpha=.9;g.fillStyle=css('--bg')||'#fff';g.fillRect(x-6,y-15,w+12,26);g.globalAlpha=1;for(let i=0;i<w;i++){g.fillStyle='rgb('+ramp(i/w)+')';g.fillRect(x+i,y+1,1.5,7)}g.fillStyle=css('--text');g.font='10px '+css('--font');g.textAlign='left';g.fillText('Fold 0',x,y-3);g.textAlign='right';g.fillText(fmt(top*unit,2),x+w,y-3);
}
// Traces of the chosen line, or of all lines side by side when Line is empty.
const chosen=()=>{const l=num('fsLine'),out=[];shown.spread.line.forEach((v,k)=>{if(v===l)out.push(k)});return out.length?out:Array.from(shown.spread.line,(_,k)=>k)};
function record(){
 const {o}=run,k=chosen(),ns=o.ns,a=new Float32Array(k.length*ns);k.forEach((t,i)=>a.set(shown.a.subarray(t*ns,(t+1)*ns),i*ns));const s=F.levelled(a,ns,o.dt,val('fsGain')),land=o.kind==='Land',signed=k.map(t=>land?Math.sign(shown.spread.x[t]-shown.q.x||1)*shown.offset[t]:shown.offset[t]),ends=[signed[0],signed.at(-1)],pick=[];for(let i=0;i<s.length;i+=11)if(s[i])pick.push(Math.abs(s[i]));pick.sort((a,b)=>a-b);const level=pick[Math.floor(.96*pick.length)]||1;
 const f=frame('fsRecord','Shot '+(shown.i+1)+(run.plan.shots.length>1&&o.Ly>0?', '+(land?'receiver line ':'cable ')+num('fsLine'):''),{x:[1,k.length],y:[0,(ns-1)*o.dt*1000],xlabel:'Channel. Offsets '+fmt(ends[0])+' to '+fmt(ends[1])+' m',ylabel:'Time (ms)'}),{g}=f,{image,left,top}=studioRaster(g,f.L,f.T,f.W,f.H),field=studioInterpolate((i,j)=>s[i*ns+j],Array.from({length:image.width},(_,i)=>clip((i+.5)*k.length/image.width-.5,0,k.length-1)),Array.from({length:image.height},(_,j)=>clip((j+.5)*ns/image.height-.5,0,ns-1)),k.length,ns);
 studioRecolor(image,field,look.scale/level,look.lut||grey());g.putImageData(image,left,top);f.axes();
}
let tone=null;const grey=()=>tone||(tone=(()=>{const p=paletteLUT(),n=p.length/ (p.length%3?4:3),w=p.length/n,a=p.slice();for(let i=0;i<n;i++)for(let j=0;j<3;j++)a[i*w+j]=Math.round(255-255*i/(n-1));return a})());
function spectrum(a,ns){let n=2;while(n<ns)n*=2;const sum=new Float64Array(n/2),step=Math.max(ns,ns*Math.ceil(a.length/ns/80));for(let s=0;s<a.length;s+=step){const r=new Float64Array(n),i=new Float64Array(n);r.set(a.subarray(s,s+ns));qFFT(r,i);for(let k=0;k<n/2;k++)sum[k]+=r[k]**2+i[k]**2}return {sum,n}}
function below(){
 const {o}=run,dt=o.dt;
 if(val('fsLower')==='ground'&&run.surface){
  const y=shown.q.y,n=240,p=Array.from({length:n+1},(_,i)=>({x:o.Lx*i/n,...run.surface(o.Lx*i/n,y)})),hi=Math.max(...p.map(q=>q.height)),lo=Math.min(...p.map(q=>q.height-q.thick)),m=.12*(hi-lo)+1,f=frame('fsBelow','Ground and weathered layer through the shot',{x:[0,o.Lx/1000],y:[hi+m,lo-m],xlabel:'Along inline (km)',ylabel:'Height (m)'}),{g}=f,area=(top,low,colour)=>{g.fillStyle=colour;g.beginPath();p.forEach((q,i)=>g[i?'lineTo':'moveTo'](f.X(q.x/1000),f.Y(top(q))));[...p].reverse().forEach(q=>g.lineTo(f.X(q.x/1000),low(q)));g.fill()};
  area(q=>q.height,()=>f.T+f.H,'#c9a86a');area(q=>q.height-q.thick,()=>f.T+f.H,'#8d9a94');g.fillStyle='#c2410c';g.beginPath();g.arc(f.X(shown.q.x/1000),f.Y(run.surface(shown.q.x,y).height),4,0,7);g.fill();f.axes();return;
 }
 const A=spectrum(shown.a,o.ns),B=spectrum(shown.clean,o.ns),half=A.n/2,df=1/(A.n*dt),top=Math.max(...A.sum),db=v=>10*Math.log10(Math.max(1e-30,v/top)),end=Math.min(.5/dt,2*waveHigh(run.c)),f=frame('fsBelow','Amplitude spectrum (dB)',{x:[0,end],y:[3,-60],xlabel:'Frequency (Hz)',ylabel:'dB'}),{g}=f;f.axes();g.save();g.beginPath();g.rect(f.L,f.T,f.W,f.H);g.clip();for(const [s,c] of [[A.sum,'#1f2937'],[B.sum,'#0f8a6b']]){g.strokeStyle=c==='#1f2937'?css('--text'):c;g.lineWidth=1.6;g.beginPath();for(let k=0;k<half;k++){let v=0,m=0;for(let j=Math.max(0,k-2);j<=Math.min(half-1,k+2);j++){v+=s[j];m++}g[k?'lineTo':'moveTo'](f.X(k*df),f.Y(db(v/m)))}g.stroke()}g.restore();
 g.font='11px '+css('--font');g.textAlign='right';let x=f.L+f.W;for(const [name,c] of [['Clean reflections','#0f8a6b'],['Record',css('--text')]]){g.fillStyle=css('--text');g.fillText(name,x,f.T-8);x-=g.measureText(name).width+17;g.fillStyle=c;g.fillRect(x,f.T-13,12,2.5);x-=10}
}
function draw(){
 if(!box.open)return;if(!run||!shown||owner!==D){for(const id of ['fsMap','fsRecord','fsBelow']){const {ctx,w,h}=studioPlotCanvas($(id));ctx.clearRect(0,0,w,h)}$('fsRead').textContent='';return}
 map();record();below();const {o,plan:p}=run,dead=shown.dead.reduce((a,v)=>a+v,0);let e=0,d=0;for(let i=0;i<shown.a.length;i++){e+=shown.clean[i]**2;d+=shown.a[i]**2}const late=[...shown.to].map((v,k)=>1000*(v+shown.from[k])),n=p.shots.length;
 $('fsRead').textContent='Clean reflections hold '+fmt(100*Math.min(1,e/(d||1)),2)+'% of the energy.'+(dead?' '+dead+' dead channels.':'')+(o.kind==='Land'?' Near-surface delays '+fmt(Math.min(...late),2)+' to '+fmt(Math.max(...late),2)+' ms.':'')+(run.speed?' The whole survey takes about '+time(run.speed*n/run.pool.count/1000)+' to save.':'');
}
const time=s=>s<60?Math.max(1,Math.round(s))+' s':s<5400?Math.round(s/60)+' min':fmt(s/3600,2)+' h';

/* Files */
async function target(name){
 if(typeof showSaveFilePicker==='function')try{const w=await (await showSaveFilePicker({suggestedName:name})).createWritable();return {write:b=>w.write(b),close:()=>w.close(),drop:()=>w.abort()}}catch(e){if(e.name==='AbortError')return null}
 const list=[];return {write:b=>{list.push(new Blob([b]))},close:()=>download(name,list,'application/octet-stream'),drop(){}};
}
function segy(now,i,r,data,clean,first){
 const {o,plan:p,c}=now,q=p.shots[i],s=p.spread(i),spot=(x,y)=>{const g=geom(c,x/c.dx,c.ny>1?y/c.dy:0,0);return [g.mx,g.my]},[sx,sy]=spot(q.x,q.y),S=now.surface?.(q.x,q.y),land=!!S,on=clean?'REFLECTIONS ONLY, NO DELAYS, NO NOISE':Object.entries(now.on).filter(a=>a[1]&&!(land?['multiples','ghosts']:['surface','statics']).includes(a[0])).map(a=>a[0]).join(', ').toUpperCase();
 const text=['SEISMODEL STUDIO '+document.querySelector('meta[name=version]').content+' / SYNTHETIC FIELD SURVEY',(land?'LAND, ORTHOGONAL LINES':'TOWED STREAMER')+' / '+p.shots.length+' SHOTS X '+p.most+' CHANNELS',on.slice(0,76),'PRESSURE OR VERTICAL MOTION / ZERO TIME IS THE PEAK OF THE WAVELET','DIPS AND DIFFRACTIONS FROM THE ZERO-OFFSET FIELD OF THE MODEL','OFFSET: MOVEOUT WITH RMS VELOCITY, AVO WITH INTERCEPT AND GRADIENT','SHOT IN BYTES 9-12, CHANNEL IN 13-16, SHOT POINT IN 17-20','CDP COORDINATES ARE THE MIDPOINTS / DEAD TRACES HAVE CODE 2 IN 29-30',...(land?['ELEVATIONS IN 41-48, CENTIMETRES ABOVE THE DATUM','BYTES 99-104: SOURCE, RECEIVER AND TOTAL STATIC IN MS','ADD THE TOTAL STATIC TO TRACE TIME TO REACH THE DATUM']:['DEPTHS OF CHANNELS AND SOURCE IN 41-44 AND 49-52, CENTIMETRES'])];
 const b=waveSegy(Array.from({length:s.n},(_,k)=>{const [gx,gy]=spot(s.x[k],s.y[k]),il=c.ny>1?Math.round((q.y+s.y[k])/2/c.dy):0,xl=Math.round((q.x+s.x[k])/2/c.dx),h=geom(c,clip(xl,0,c.nx-1),clip(il,0,c.ny-1),0);return {data:data.subarray(k*o.ns,(k+1)*o.ns),ffid:i+1,channel:k+1,id:!clean&&r.dead[k]?2:1,offset:r.offset[k],sx,sy,gx,gy,sourceDepth:land?0:o.sourceDepth,receiverDepth:land?-r.high[k]:s.z[k],cdp:clip(il,0,c.ny-1)*c.nx+clip(xl,0,c.nx-1)+1,il:h.il,xl:h.xl}}),o.ns,o.dt*1000,text,first),v=new DataView(b);
 v.setInt16(3212,s.n);v.setInt16(3228,1);for(let k=0;k<s.n;k++){const at=3600+k*(240+4*o.ns);v.setInt32(at+16,q.point);if(land){v.setInt32(at+44,Math.round(100*S.height));const a=clean||!now.on.statics?0:-Math.round(1000*S.delay),e=clean||!now.on.statics?0:-Math.round(1000*r.to[k]);v.setInt16(at+98,a);v.setInt16(at+100,e);v.setInt16(at+102,clean||!now.on.statics?0:-Math.round(1000*(S.delay+r.to[k])))}}
 return b;
}
async function save(one){
 if(!run||running)return;const now={...run,on:parts()},only=shown?.i??0,both=$('fsClean').checked,name='field_'+(now.o.kind==='Land'?'land':'marine')+(one?'_shot_'+(only+1):''),out=await target(name+'.sgy'),pure=out&&both?await target(name+'_clean.sgy'):null;if(!out||both&&!pure||running)return;
 const id=++job,stopped=()=>id!==job,n=one?1:now.plan.shots.length,from=performance.now();busyUi(true);let last=0;
 try{let first=0;await now.pool.map(n,'shot',i=>[{i:one?only:i,on:now.on,clean:both?{reflections:true}:null}],async(k,r)=>{const i=one?only:k;for(const [w,a,clean] of [[out,r.a,false],[pure,r.b,true]])if(w){const b=segy(now,i,r,a,clean,first);await w.write(k?new Uint8Array(b,3600):new Uint8Array(b))}first+=r.offset.length;const t=performance.now();if(t-last>100){last=t;$('fsProgress').value=(k+1)/n;say('Saving shot '+(k+1).toLocaleString('en')+' of '+n.toLocaleString('en')+(k>8?', '+time((t-from)/1000*(n-k-1)/(k+1))+' left':''));await wait()}},stopped,true);await out.close();await pure?.close();busyUi(false);say(n.toLocaleString('en')+(n===1?' shot saved.':' shots saved in '+time((performance.now()-from)/1000)+'.'))}
 catch(e){try{await out.drop();await pure?.drop()}catch{}busyUi(false);e===null||stopped()?say('Saving stopped.'):say(e.message,true)}
}
function table(){const {plan:p,surface:s,c}=run,spot=(x,y)=>{const g=geom(c,x/c.dx,c.ny>1?y/c.dy:0,0);return [g.mx.toFixed(2),g.my.toFixed(2)]},line=(kind,n,q,x,y)=>{const g=s?.(x,y);return [kind,n,q.line,q.point,...spot(x,y),...(g?[g.height.toFixed(2),g.thick.toFixed(2),(1000*g.delay).toFixed(3)]:['','',''])].join(',')},rows=['type,number,line,point,x,y,ground_height_m,weathered_layer_m,delay_ms',...p.shots.map((q,i)=>line('shot',i+1,q,q.x,q.y))];
 if(p.receivers)for(let k=0;k<p.rows*p.cols;k++)rows.push(line('receiver',k+1,{line:Math.floor(k/p.cols)+1,point:k%p.cols+1},p.receivers[2*k],p.receivers[2*k+1]));download('field_geometry.csv',[rows.join('\n')+'\n'],'text/csv')}
function picture(){const [m,r,b]=['fsMap','fsRecord','fsBelow'].map($),cv=document.createElement('canvas'),gap=Math.round(14*m.width/m.clientWidth);cv.width=m.width+gap+r.width;cv.height=r.height;const g=cv.getContext('2d');g.fillStyle=css('--bg')||'#fff';g.fillRect(0,0,cv.width,cv.height);g.drawImage(m,0,0);g.drawImage(b,0,cv.height-b.height);g.drawImage(r,m.width+gap,0);cv.toBlob(b=>download('field_survey.png',[b],'image/png'))}

function open(){if(!box.open)box.showModal();if(D&&owner!==D){run?.pool.close();run=shown=null;if(!running){const water=D.c.water>0||!!D.c.regional;if(!sized)$('fsKind').value=water?'Towed streamer':'Land';say('')}}busyUi(running);draw()}
$('fsForm').onsubmit=e=>{e.preventDefault();start()};$('fsStop').onclick=()=>{job++;if(run)return;say('Stopping…')};$('fsClose').onclick=()=>box.close();box.addEventListener('close',()=>{job++});
$('fsForm').addEventListener('change',()=>{plan();if(run&&!running)say('Press Shoot to use the new settings.')});
$('fsShot').onchange=shot;$('fsParts').onchange=shot;for(const id of ['fsLine','fsGain','fsLower'])$(id).onchange=()=>draw();
$('fsMap').onclick=e=>{const f=geo.fsMap;if(!run||!f||running)return;const b=$('fsMap').getBoundingClientRect(),x=1000*(f.x[0]+(e.clientX-b.left-f.L)/f.W*(f.x[1]-f.x[0])),y=run.o.Ly>0?1000*(f.y[0]+(e.clientY-b.top-f.T)/f.H*(f.y[1]-f.y[0])):0;$('fsShot').value=nearest(run.plan,x,y)+1;shot()};
$('fsSave').onclick=()=>save(false);$('fsOne').onclick=()=>save(true);$('fsCsv').onclick=table;$('fsPng').onclick=picture;
new ResizeObserver(()=>draw()).observe($('fsGrid'));document.addEventListener('studio-draw',()=>{if(box.open){plan();draw()}});
return {open,get run(){return run},get shown(){return shown}};
})();

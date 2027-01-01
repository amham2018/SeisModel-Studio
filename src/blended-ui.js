/* Sweeps and shots at once: the clean shots of the prestack line as a crew records them, taken apart again, and imaged. */
const studioBlend=window.studioBlend=(()=>{
'use strict';
const K=studioKit,F=K.field,B=blendedShots,look=studioLook(()=>W.redraw(),{name:'Palette'}),db=v=>Number.isFinite(v)?K.fmt(v,Math.abs(v)<10?2:3)+' dB':'no noise',mins=s=>s<90?Math.round(s)+' s':s<5400?K.fmt(s/60,3)+' min':K.fmt(s/3600,3)+' h';
let src=null,line=null,one=null,full=null,images=null,worker=null,job=0,timer=0,sweepOf=null;
const SETS={guns:['Air guns, two boats',{kind:'guns',gap:1.5,jitter:300,turns:2}],slip:['Vibrators, slip-sweep',{kind:'vib',gap:4,jitter:300,turns:2,T:12,h2:20,h3:8}],one:['Vibrators, one after the other',{kind:'vib',gap:'',jitter:0,turns:1,T:12,h2:20,h3:8}],same:['Vibrators, all free to start',{kind:'vib',gap:1,jitter:900,turns:4,T:12,h2:20,h3:8}],triple:['Air guns, three sources in turn',{kind:'guns',gap:1,jitter:250,turns:3}],regular:['Air guns, no random time',{kind:'guns',gap:1.5,jitter:0,turns:2}]};
const W=K.dialog({id:'blendWindow',title:'Sweeps and shots at once',tabs:[['shot','One shot'],['offset','One offset'],['image','Images'],['sweep','Sweep']],
 view:F.slide('vbShot','Shot',{min:1,max:1,value:1}),
 side:F.choice('vbFrom','Shots',[['quick','A quick line of my model'],['line','The prestack line']])+F.choice('vbSet','Crew',[...Object.entries(SETS).map(([k,v])=>[k,v[0]]),['','My own']])+F.head('Source')+F.grid(F.choice('vbKind','Source',[['guns','Air guns or dynamite'],['vib','Vibrators']]),F.number('vbNoise','Background noise (%)',2,{min:0,max:300,hint:'Of the strong reflections. A sweep of 10 s gives this value, a longer one less.'}))+
  '<div id="vbSweep">'+F.grid(F.number('vbF0','Sweep from (Hz)',5,{min:1,max:200}),F.number('vbF1','To (Hz)',60,{min:2,max:400}),F.number('vbT','Length (s)',12,{min:2,max:30}),F.number('vbLow','Slower at the low end (%)',0,{min:0,max:100}),F.number('vbH2','Second harmonic (%)',20,{min:0,max:100}),F.number('vbH3','Third harmonic (%)',8,{min:0,max:100}))+'</div>'+
  F.head('Overlap')+F.grid(F.text('vbGap','Next start after (s)','1.5',{max:6,hint:'Empty: each shot waits for the one before'}),F.number('vbJitter','Random time (± ms)',300,{min:0,max:3000}),F.number('vbTurns','Sources in turn',2,{min:1,max:8,step:1}),F.number('vbApart','Distance between them (m)',2000,{min:0,max:50000}))+
  F.head('Take them apart')+F.grid(F.number('vbRounds','Rounds',12,{min:2,max:30,step:1}))+F.button('vbGo','Record the line and take it apart',{main:true})+F.button('vbStop','Stop')+F.note('vbNote'),
 main:'<div id="vbNone" hidden><p>Generate a model first.</p>'+'</div><div class="skPair skRow" id="vbPics" style="grid-template-columns:repeat(3,minmax(0,1fr))">'+F.plot('vbClean','Clean')+F.plot('vbRec','As recorded')+F.plot('vbOut','Taken apart')+'</div>',
 foot:F.button('vbImage','Image all three')+F.button('vbUse','Use the separated shots',{main:true})+F.button('vbUseRec','Use the recorded shots')+F.button('vbSegy','Save SEG-Y')});
/* The line of clean shots as one block: the prestack line, or quick shots with hyperbolic moveout through the layers below every midpoint. */
function take(){
 const q=studioPrestackLine.records(),real=$('vbFrom').options[1];real.disabled=!q;if(!q)$('vbFrom').value='quick';const want=$('vbFrom').value==='line'?q:D&&!D.c.regional?{key:D,line:null}:null;if(!want){src=line=one=full=images=null;return}if(src?.key===want.key&&src.line===want.line)return;
 src=want;full=images=one=null;sweepOf=null;line=want.line?copy(want):quick(D.c);line.strong=K.strong(line.d);const f=line.freq,n=line.K;
 $('vbF0').value=Math.max(2,Math.round(.25*f));$('vbF1').value=Math.min(Math.floor(.42/line.dt),Math.round(3*f));$('vbApart').value=Math.round(.25*(line.sx[n-1]-line.sx[0])/50)*50;$('vbShot').max=n;$('vbShot').value=Math.max(1,Math.round(.3*n));
}
function copy(q){
 const g=q.line.run.geometry,{count,ns,dt}=q.line.o,n=g.shots.length;studioCheckAllocation(4*n*count*ns,'The shots of the line');const l={K:n,N:count,ns,dt,step:2*g.half,sx:Float64Array.from(g.shots,s=>s.x),d:new Float32Array(n*count*ns),has:new Uint8Array(n*count),freq:q.line.wave?.freq||20};g.shots.forEach((s,k)=>s.live.forEach((r,i)=>{l.has[k*count+r.k]=1;l.d.set(q.list[k].trace(i),(k*count+r.k)*ns)}));return l;
}
function quick(c){
 const L=(c.nx-1)*c.dx,n=Math.min(144,Math.max(24,c.nx)),space=L/(n-1),far=Math.min(4000,.45*L),N=48,step=far/(N-1),freq=Math.min(c.freq,40),dt=freq>25?.002:.004,row=c.ny>1?Number($('iy').value)||0:0,half=Math.ceil(1.4/freq/dt),pulse=Float64Array.from({length:2*half+1},(_,i)=>{const u=(Math.PI*freq*(i-half)*dt)**2;return (1-2*u)*Math.exp(-u)}),m=2*n-1;let end=0;
 // Two-way time, moveout velocity and reflections below every second midpoint
 const under=Array.from({length:m},(_,i)=>{const x=Math.min(c.nx-1,i*space/2/c.dx),{z,v,r}=forwardEngines.engineColumn(c,x,row),e=[];let t=0,s=0,last=0;for(let k=0;k<z.length;k++){const a=2*(z[k]-last)/v[k];t+=a;s+=a*v[k]**2;last=z[k];if(r[k]&&t>0)e.push([t,s/t,r[k]])}end=Math.max(end,t);return e}),ns=Math.ceil((Math.min(end,8)+.15)/dt),d=new Float32Array(n*N*ns),has=new Uint8Array(n*N),raw=new Float64Array(ns);
 for(let k=0;k<n;k++)for(let i=0;i<N;i++){const x=i*step,g=k*space+x;if(g>L+1)continue;has[k*N+i]=1;raw.fill(0);const e=under[Math.min(m-1,Math.round((k*space+x/2)/(space/2)))];for(const [t0,w,r] of e){const t=Math.sqrt(t0*t0+x*x/w),u=t/dt,j=Math.floor(u);if(j>=ns-1)continue;const a=r*t0/t;raw[j]+=a*(1-u+j);raw[j+1]+=a*(u-j)}const o=(k*N+i)*ns;for(let j=0;j<ns;j++){const a=raw[j];if(a)for(let q=Math.max(0,j-half);q<=Math.min(ns-1,j+half);q++)d[o+q]+=a*pulse[q-j+half]}}
 return {K:n,N,ns,dt,step,sx:Float64Array.from({length:n},(_,i)=>i*space),d,has,freq,under,space,quick:true};
}
// Stack of a quick line after moveout correction
function stack(a){
 const {K:n,N,ns,dt,step,has,under,space}=line,m=under.length,out=new Float32Array(m*ns),fold=new Uint16Array(ns),w=new Float64Array(ns);
 const bins=Array.from({length:m},()=>[]);for(let k=0;k<n;k++)for(let i=0;i<N;i++)if(has[k*N+i])bins[Math.min(m-1,Math.round((k*space+i*step/2)/(space/2)))].push([k*N+i,i*step]);
 bins.forEach((list,b)=>{const e=under[b];let k=0;for(let j=0;j<ns;j++){while(k<e.length-1&&e[k][0]<j*dt)k++;w[j]=e.length?e[k][1]:4e6}fold.fill(0);for(const [q,x] of list)for(let j=1;j<ns;j++){const t0=j*dt,t=Math.sqrt(t0*t0+x*x/w[j]);if(t>1.35*t0)continue;const u=t/dt,i=Math.floor(u);if(i>=ns-1)break;out[b*ns+j]+=a[q*ns+i]*(1-u+i)+a[q*ns+i+1]*(u-i);fold[j]++}for(let j=0;j<ns;j++)if(fold[j])out[b*ns+j]/=fold[j]});return out;
}
function read(){
 const gap=$('vbGap').value.trim(),kind=$('vbKind').value,vib=kind==='vib'?{f0:K.read('vbF0'),f1:K.read('vbF1'),T:K.read('vbT'),taper:.4,low:K.read('vbLow')/100,harm:[K.read('vbH2')/100,K.read('vbH3')/100]}:null;if(gap!==''&&!(Number(gap)>=.1&&Number(gap)<=60))throw Error('Next start after: enter 0.1 to 60 s, or leave it empty.');
 if(vib){if(Math.abs(vib.f1-vib.f0)<3)throw Error('The sweep needs at least 3 Hz between its ends.');if(Math.max(vib.f0,vib.f1)>.46/line.dt)throw Error('These shots hold frequencies up to '+Math.floor(.46/line.dt)+' Hz. Choose a lower end of the sweep.')}
 const up=!vib||vib.f1>vib.f0;return {vib,gap:gap===''?Infinity:Number(gap),jitter:K.read('vbJitter')/1000,turns:K.read('vbTurns'),apart:K.read('vbApart'),ahead:vib&&up?vib.T:0,behind:vib&&!up?vib.T:0,seed:1,noise:K.read('vbNoise')/100*(vib?Math.sqrt(10/vib.T):1)*line.strong,rounds:K.read('vbRounds')};
}
function pulseOf(o){if(!o.vib)return null;const key=JSON.stringify([o.vib,line.dt]);if(sweepOf?.key!==key){const s=B.sweep(o.vib,line.dt);sweepOf={key,s,use:B.pulse(s,o.vib)}}return sweepOf.use}
const shotAt=()=>Number($('vbShot').value)-1;
// One shot at once, so that every change is seen
function live(){
 if(!line)return;const o=read(),k=shotAt(),use=pulseOf(o),{N,ns}=line,clean=use?B.band(line,use,k):line.d.slice(k*N*ns,(k+1)*N*ns),list=B.partners(line,k,o),b=B.added(line,k,list,B.prepare(line,use)),z=o.noise?B.noise(line,k,use,o.seed):null,rec=clean.map((v,i)=>v+b[i]+(z?o.noise*z[i]:0));one={k,clean,rec,o,list,ratio:B.ratio(clean,rec)};
}
const same=()=>full&&JSON.stringify(full.o)===JSON.stringify(read());
const later=()=>{clearTimeout(timer);timer=setTimeout(W.guard(async()=>{if(!line)return;if(full&&!same()){full=images=null}live();W.say('');W.redraw()}),90)};
/* The whole line, in a worker */
function go(){
 if(!line)throw Error('Shoot the line first.');const o=read(),me=++job;worker?.terminate();full=images=null;
 const code='const B=('+blendedLibrary+')();onmessage=({data:{line,o}})=>{try{const {K,N,ns}=line,use=o.vib?B.pulse(B.sweep(o.vib,line.dt),o.vib):null,tool=B.prepare(line,use),c=new Float32Array(line.d.length),d=new Float32Array(line.d.length),plan=[];let last=0;const tell=(t,f)=>{const n=Date.now();if(n-last>150){last=n;postMessage({t,f})}};for(let k=0;k<K;k++){const clean=use?B.band(line,use,k):line.d.subarray(k*N*ns,(k+1)*N*ns);plan.push(B.partners(line,k,o));const b=B.added(line,k,plan[k],tool),z=o.noise?B.noise(line,k,use,o.seed):null,at=k*N*ns;for(let q=0;q<N*ns;q++){c[at+q]=clean[q];d[at+q]=clean[q]+b[q]+(z?o.noise*z[q]:0)}tell("Recording shot "+(k+1)+" of "+K,.2*(k+1)/K)}const g=B.separate(line,d,plan,tool,{rounds:o.rounds});let q;while(!(q=g.next()).done)tell("Taking the shots apart",.2+.8*q.value);postMessage({c,d,s:q.value,before:B.ratio(c,d),after:B.ratio(c,q.value)},[c.buffer,d.buffer,q.value.buffer])}catch(e){postMessage({error:e.message})}}',url=URL.createObjectURL(new Blob([code],{type:'text/javascript'})),from=performance.now();
 worker=new Worker(url);URL.revokeObjectURL(url);buttons();return new Promise((ok,no)=>{const end=f=>{worker?.terminate();worker=null;halt=null;f();W.redraw()};halt=()=>end(()=>{W.say('Stopped.');ok(null)});worker.onerror=e=>end(()=>no(Error(e.message||'The separation failed.')));worker.onmessage=({data})=>{if(me!==job)return;if(data.t){W.say(data.t+', '+Math.round(100*data.f)+' %');return}end(()=>{if(data.error)return no(Error(data.error));full={...data,o};W.say('Done in '+K.fmt((performance.now()-from)/1000,2)+' s.');ok(full)})};worker.postMessage({line:{K:line.K,N:line.N,ns:line.ns,dt:line.dt,step:line.step,sx:line.sx,has:line.has,d:line.d},o})});
}
let halt=null;
// A block of the whole line in the order of the gathers
function sorted(a){const all=src.blank(),{N,ns}=line;src.line.run.geometry.shots.forEach((s,k)=>{const b=new Float32Array(s.live.length*ns);s.live.forEach((l,i)=>b.set(a.subarray((k*N+l.k)*ns,(k*N+l.k+1)*ns),i*ns));src.put(all,k,b)});return all}
async function image(){
 if(!full)await go();if(!full)return null;if(line.quick){images={c:stack(full.c),d:stack(full.d),s:stack(full.s),n:line.under.length,x:line.under.map((_,i)=>i*line.space/2000)};W.pick('image');return images}if(busy||largeProcessing||labJobActive)throw Error('Wait until the other tasks are finished.');const me=++job,out={};largeProcessing=true;buttons();
 try{for(const [k,t] of [['c','clean'],['d','recorded'],['s','separated']]){W.say('Imaging the '+t+' shots…');await K.rest();const r=await studioPrestackLine.imageOf(sorted(full[k]),()=>me!==job);if(!r||me!==job)return null;out[k]=r.data}}finally{largeProcessing=false;buttons()}
 images={...out,n:src.line.places.length,x:src.line.places.map(p=>p.x*src.line.c.dx/1000)};W.say('');W.pick('image');return images;
}
async function use(which){
 if(!full)throw Error('Record the line and take it apart first.');const diff=sorted(full[which]),clean=src.key;for(let i=0;i<diff.length;i++)diff[i]-=clean[i];W.say('Imaging…');largeProcessing=true;let r;try{r=await studioPrestackLine.imageOf(diff)}finally{largeProcessing=false}
 await studioPrestackLine.swap(diff,r.made);window.studioResults?.changed('prestack');W.close();studioResults.show('prestack');$('status').textContent='The prestack line now holds the '+(which==='s'?'separated':'recorded')+' shots. Noise in the shots brings the clean ones back.';
}
/* Pictures */
const time=()=>({y:[0,(line.ns-1)*line.dt],ylabel:'Time (s)',L:48,R:8});
function record(id,t,a){const {N,ns,dt,step}=line,f=K.plot(id,t,{x:[0,(N-1)*step/1000],xlabel:'Distance from the source (km)',...time()});if(!a){K.message(f,worker?'Working…':'Press Record the line and take it apart.');return f}K.seismic(f,(i,j)=>a[i*ns+j]*(j*dt+.1)**1.1,N,ns,{level:level.shot,look});f.axes();return f}
const level={shot:1};
function across(id,t,a){const {N,K:n,ns,sx,dt}=line,i=Math.min(N-1,Math.round(.25*N)),f=K.plot(id,t,{x:[sx[0]/1000,sx[n-1]/1000],xlabel:'Source along the line (km)',...time()});if(!a){K.message(f,worker?'Working…':'Press Record the line and take it apart.');return f}K.seismic(f,(k,j)=>a[(k*N+i)*ns+j]*(j*dt+.1)**1.1,n,ns,{level:level.shot,look});f.axes();return f}
function section(id,t,a){const ns=line.ns,f=K.plot(id,t,{x:images?[images.x[0],images.x.at(-1)]:[0,1],xlabel:'Distance (km)',...time()});if(!a){K.message(f,'Press Image all three.');return f}K.seismic(f,(i,j)=>a[i*ns+j],images.n,ns,{level:K.strong(images.c),look});f.axes();return f}
function sweeps(){
 const o=read();if(!o.vib){for(const i of ['vbClean','vbRec','vbOut'])K.message(K.plot(i,'',{x:[0,1],y:[1,0]}),i==='vbRec'?'Air guns and dynamite have no sweep.':'');return}const use=pulseOf(o),{s}=sweepOf,T=s.n*line.dt,top=Math.max(...s.freq),f=K.plot('vbClean','The sweep and its harmonics',{x:[0,T],y:[3.1*top,0],xlabel:'Time in the sweep (s)',ylabel:'Frequency (Hz)',L:50,R:10});
 const tones=['#4a8fd0','#d98a3a','#9a6fc4'];[1,...o.vib.harm].forEach((h,i)=>{if(h)K.curve(f,120,q=>q/119*T,q=>s.freq[Math.round(q/119*(s.n-1))]*(i+1),tones[i],2.2)});f.axes();K.names(f,[['Sweep',tones[0]],['2nd',tones[1]],['3rd',tones[2]]]);
 const n=Math.round(.15/line.dt),g=K.plot('vbRec','One reflection after correlation',{x:[-150,150],y:[1.1,-.5],xlabel:'Time (ms)',ylabel:'',L:46,R:10}),peak=B.lagAt(use.own,use.M,use.n,0)||1;K.curve(g,2*n+1,i=>(i-n)*line.dt*1000,i=>B.lagAt(use.own,use.M,use.n,i-n)/peak,tones[0],2.2);g.axes();
 const m=400,h=K.plot('vbOut','What the harmonics send ahead (dB)',{x:[-T,1],y:[0,-80],xlabel:'Time before the reflection (s)',ylabel:'dB',L:46,R:10}),w=(T+1)/m,env=Float64Array.from({length:m},(_,i)=>{let e=0;const a=Math.round((-T+i*w)/line.dt),b=Math.round((-T+(i+1)*w)/line.dt);for(let l=a;l<=b;l++)e=Math.max(e,Math.abs(B.lagAt(use.all,use.M,use.n,l)));return 20*Math.log10(e/peak+1e-9)});K.curve(h,m,i=>-T+i*w,i=>Math.max(-80,env[i]),tones[1],1.6);h.axes();
}
function buttons(){const on=!!worker||largeProcessing;$('vbGo').disabled=on||!line;$('vbStop').hidden=!on;$('vbImage').disabled=on||!line;$('vbUse').disabled=$('vbUseRec').disabled=$('vbSegy').disabled=on||!full}
W.hooks.draw=()=>{
 buttons();$('vbNone').hidden=!!line;$('vbUse').hidden=$('vbUseRec').hidden=!line||!!line.quick;$('vbPics').hidden=!line;if(!line){$('vbNote').textContent='';return}const vib=$('vbKind').value==='vib';$('vbSweep').hidden=!vib;$('vbShot').closest('label').style.visibility=$('vbShotAt').style.visibility=W.tab==='shot'?'':'hidden';$('vbShotAt').textContent='at '+K.fmt(line.sx[shotAt()]/1000,3)+' km';
 if(!one||one.k!==shotAt())live();const {N,ns,dt}=line,k=one.k,at=k*N*ns,part=a=>a&&a.subarray(at,at+N*ns);level.shot=K.strong(one.clean.map((v,i)=>v*((i%ns)*dt+.1)**1.1));
 if(W.tab==='shot'){record('vbClean',vib?'Clean, in the band of the sweep':'Clean',one.clean);record('vbRec','As recorded, '+db(one.ratio),one.rec);record('vbOut','Taken apart'+(full?', '+db(B.ratio(one.clean,part(full.s))):''),full&&part(full.s))}
 if(W.tab==='offset'){const m=Math.round(Math.min(N-1,Math.round(.25*N))*line.step);across('vbClean','Clean, every shot at '+m+' m',full?.c);across('vbRec','As recorded',full?.d);across('vbOut','Taken apart',full?.s)}
 if(W.tab==='image'){section('vbClean','Image of the clean shots',images?.c);section('vbRec','Of the recorded shots',images?.d);section('vbOut','Of the separated shots',images?.s)}
 if(W.tab==='sweep')sweeps();
 const o=one.o,rec=(ns-1)*dt,T=o.vib?.T||0,long=line.K*(T+rec),short=o.gap===Infinity?long:line.K*o.gap+T+rec;$('vbNote').textContent=(o.gap===Infinity?'Each of the '+line.K+' shots waits for the one before. The line takes '+mins(long)+'.':'The '+line.K+' shots of this line take '+mins(short)+' in place of '+mins(long)+'. '+(one.list.length?one.list.length+' other shots reach into this record.':'No other shot reaches into this record.'))+(o.jitter||o.gap===Infinity?'':' Without random time the other shots look like beds.')+(line.quick?' A quick line has straight moveout and no multiples. Shoot a prestack line for more.':'')+(full?' Whole line: '+db(full.before)+' as recorded, '+db(full.after)+' taken apart.':'');
};
function preset(){const s=SETS[$('vbSet').value]?.[1];if(!s)return;$('vbKind').value=s.kind;for(const [k,v] of [['vbGap',s.gap],['vbJitter',s.jitter],['vbTurns',s.turns],['vbT',s.T],['vbH2',s.h2],['vbH3',s.h3]])if(v!==undefined)$(k).value=v}
W.hooks.input=e=>{if(e.target.id==='vbShot')W.redraw()};W.hooks.change=e=>{const id=e.target.id;if(id==='vbShot')return;if(id==='vbFrom'){W.guard(async()=>{take();W.redraw()})();return}if(id==='vbSet')preset();else if(id!=='vbRounds'&&id!=='vbNoise'&&id!=='vbF0'&&id!=='vbF1'&&id!=='vbApart')$('vbSet').value='';later()};W.hooks.tab=W.redraw;W.hooks.open=()=>{try{take()}catch(e){W.say(e.message,true)}W.redraw()};W.hooks.close=()=>{job++;halt?.()};
W.click('vbGo',go);W.click('vbStop',()=>{job++;halt?.()});W.click('vbImage',image);W.click('vbUse',()=>use('s'));W.click('vbUseRec',()=>use('d'));
W.click('vbSegy',()=>{const {N,ns,dt,step,sx,has}=line;for(const [k,t] of [['d','recorded'],['s','separated']]){const rows=[];for(let s=0;s<line.K;s++)for(let i=0;i<N;i++)if(has[s*N+i])rows.push({id:s+1,ffid:s+1,channel:i+1,offset:i*step,sx:sx[s],sy:0,gx:sx[s]+i*step,gy:0,sourceDepth:0,receiverDepth:0,data:full[k].subarray((s*N+i)*ns,(s*N+i+1)*ns)});download('shots-'+t+'.sgy',[waveSegy(rows,ns,dt*1000,['SHOTS '+t.toUpperCase()+', SYNTHETIC'])].flat(),'application/octet-stream')}});
K.report.push({id:'blend',name:'Sweeps and shots at once',when:()=>!!full&&!!line,make(p,add,picture){const o=full.o;p.heading('Sweeps and shots at once').text((o.vib?'Sweep of '+o.vib.f0+' to '+o.vib.f1+' Hz in '+o.vib.T+' s, harmonics '+Math.round(100*o.vib.harm[0])+' and '+Math.round(100*o.vib.harm[1])+' %. ':'Impulses. ')+(o.gap===Infinity?'No overlap. ':'A start every '+o.gap+' s with a random time of ± '+Math.round(1000*o.jitter)+' ms, '+o.turns+' sources in turn, '+o.apart+' m apart. ')+'Signal to noise of the whole line: '+db(full.before)+' as recorded, '+db(full.after)+' after separation.');const {N,ns}=line,at=shotAt()*N*ns,cut=a=>a.subarray(at,at+N*ns);picture(K.onPaper(900,620,c=>record(c,'As recorded',cut(full.d))),'One shot as recorded');picture(K.onPaper(900,620,c=>record(c,'Taken apart',cut(full.s))),'The same shot after separation')}});
return {open:W.open,go,image,use,box:W.box,get line(){return line},get one(){return one},get full(){return full},get images(){return images},engine:B};
})();

/* Full-waveform inversion of the present earth: shots over it, a wrong starting velocity, and the search that brings the velocity back. */
const studioRecover=(()=>{
'use strict';
const K=studioKit,F=K.field,X=waveRecover,LIMIT=12000,NOTE='The same wave equation makes and reads the records, and the water and the ground above the sources are known. Real data are harder.';
let run=null,job=0,crew=[],going=false,mark=.5;
const W=K.dialog({id:'recoverWindow',title:'Full-waveform inversion',tabs:[['model','Velocity'],['wrong','What is still wrong'],['fit','Fit and error'],['data','Records'],['image','Images'],['about','Details']],
 side:F.head('Earth')+F.grid(F.number('rcFrom','From (km)',0,{min:0}),F.number('rcTo','To (km)','',{min:0,empty:'End'}),F.number('rcDeep','Down to (km)','',{min:.2,empty:'Bottom'}))+
  F.head('Where it starts')+F.grid(F.choice('rcStart','Starting velocity',[['smooth','The true one, smoothed'],['line','Faster with depth, no structure'],['flat','Mean of every depth']],{wide:true}),F.number('rcSoft','Smoothed over (m)',500,{min:20,max:5000}),F.number('rcWrong','Too fast by (%)',0,{min:-25,max:25,hint:'Below zero: too slow'}))+
  F.head('Records')+F.grid(F.number('rcShots','Shots',12,{min:2,max:64,step:1}),F.number('rcReach','Largest offset (km)','',{min:.2,empty:'Whole line'}),F.number('rcLow','Lowest band (Hz)',2,{min:.5,max:20,hint:'Peak frequency of the first wavelet. Real records seldom hold much below 3 Hz'}),F.number('rcHigh','Highest band (Hz)',6,{min:1,max:25,hint:'Twice the frequency takes about eight times as long'}),F.number('rcNoise','Noise (% of the records)',0,{min:0,max:200}),F.number('rcRounds','Steps in each band',10,{min:1,max:60,step:1}))+F.head('Images')+F.grid(F.number('rcImage','Peak frequency (Hz)',9,{min:2,max:30,hint:'Of the shots that are migrated with every velocity'}),F.number('rcNear','Largest offset (km)',3,{min:.2,max:20}))+F.note('rcPlan')+F.note('rcNote'),
 main:'<div data-in="model" class="skPair">'+F.plot('rcTrue','True velocity')+F.plot('rcBegin','Starting velocity')+F.plot('rcNow','Recovered velocity')+F.plot('rcLog','Velocity at one place')+'</div><div data-in="wrong" class="skPair skStack">'+F.plot('rcOff0','Error of the starting velocity')+F.plot('rcOff1','Error of the recovered velocity')+'</div><div data-in="fit" class="skPair skRow">'+F.plot('rcFall','Misfit of the records')+F.plot('rcErr','Error of the velocity with depth')+'</div>'+studioRecordCheck.main('rc')+'<div data-in="about"><div id="rcAbout"></div></div><div data-in="image" class="skPair skStack" style="grid-template-rows:repeat(3,minmax(0,1fr))">'+F.plot('rcPic0','Image with the starting velocity')+F.plot('rcPic1','Image with the recovered velocity')+F.plot('rcPic2','Image with the true velocity')+'</div>',
 view:studioRecordCheck.view('rc'),
 foot:F.button('rcOther','Anisotropic or elastic',{hint:'Opens the inversion where you choose the physics and what to find'})+F.button('rcGather','Save the records',{hint:'Observed, modelled and difference as one picture'})+F.button('rcCsv','Save the numbers')+F.button('rcPicture','Save the picture')+F.button('rcMovie','Movie')+F.button('rcImages','Images',{hint:'Migrates new shots with the starting, the recovered and the true velocity'})+F.button('rcUse','Take the result as my earth')+F.button('rcStop','Stop')+F.button('rcRun','Run',{main:true})});
const say=(v,d=3)=>K.fmt(v,d);
/* The experiment */
function setup(){
 if(!D)throw Error('Generate a model first.');const c=D.c,all=(c.nx-1)*c.dx,g=c.importGrid,bottom=g?(g.nz-1)*g.dz:c.maxDepth,opt=(id,v)=>$(id).value===''?v:1000*K.read(id),from=Math.min(1000*K.read('rcFrom'),all-200),to=Math.min(all,opt('rcTo',Math.min(all,from+LIMIT))),depth=Math.min(bottom,opt('rcDeep',Math.min(bottom,6000)));
 if(!(to-from>=200))throw Error('The part of the earth is too short.');if(to-from>30000)throw Error('Take at most 30 km of the earth.');const y=c.ny>1?K.clip(Math.round(num('iy')||0),0,c.ny-1):0,low=K.read('rcLow'),high=K.read('rcHigh');if(high<low)throw Error('The highest band lies below the lowest one.');
 const n=Math.max(1,Math.ceil(Math.log(high/low)/Math.log(1.55)))+(high>low?1:0),bands=high>low?Array.from({length:n},(_,i)=>low*(high/low)**(i/(n-1))):[low];return {c,from,width:to-from,depth,y,bands,shots:K.read('rcShots'),offset:Math.min(to-from,opt('rcReach',to-from)),rounds:K.read('rcRounds'),noise:K.read('rcNoise')/100,start:$('rcStart').value,soft:K.read('rcSoft'),wrong:K.read('rcWrong')/100};
}
// True velocity on the cells of a grid: the mean slowness of nine points in each cell.
function truth(s,g){
 const c=s.c,G=c.importGrid,out=new Float32Array(g.nx*g.nz),air=new Uint8Array(g.nx*g.nz),dx=s.width/(g.nx-1),dz=s.depth/(g.nz-1),bottom=G?(G.nz-1)*G.dz:c.maxDepth;
 for(let i=0;i<g.nx;i++)for(const a of [-1/3,0,1/3]){const x=K.clip((s.from+(i+a)*dx)/c.dx,0,c.nx-1),col=G?{x,y:s.y}:earthColumn(c,x,s.y);for(let j=0;j<g.nz;j++)for(const b of [-1/3,0,1/3]){const v=earthProperty('velocity',c,col,K.clip((j+b)*dz,0,bottom-.01)),k=i*g.nz+j;if(v<1100)air[k]=1;out[k]+=1/Math.max(700,v)}}
 const t=out.map(v=>9/v);// Air and loose ground over hills take the velocity of the rock below, so the shots stand on rock.
 const depth=Int32Array.from({length:g.nx},(_,i)=>{let j=0;while(j<g.nz-1&&air[i*g.nz+j])j++;return j}),r=Math.max(1,Math.round(600/dx));
 if(depth.some(Boolean))for(let i=0;i<g.nx;i++){let q=0,m=0;for(let n=Math.max(0,i-r);n<=Math.min(g.nx-1,i+r);n++){q+=1/t[n*g.nz+depth[n]];m++}t.fill(m/q,i*g.nz,i*g.nz+depth[i]);air.fill(0,i*g.nz+depth[i],(i+1)*g.nz)}
 t.air=air;return t;
}
// Water, and the ground down to just below the sources, stay as they are.
function kept(t,g){const out=new Uint8Array(t.length);for(let i=0;i<g.nx;i++)for(let j=0;j<g.nz;j++){const k=i*g.nz+j;if(t.air[k]||j<=g.zs+1||(j===0||out[k-1])&&t[k]>1400&&t[k]<1540)out[k]=1;else break}return out}
function first(s,t,g,fixed){
 let v;const n=g.nx*g.nz;if(s.start==='smooth'){// Only rock is averaged, so the water does not slow the rock below it.
  const w=X.smooth(Float32Array.from(t,(_,k)=>fixed[k]?0:1),g.nx,g.nz,s.soft/g.h),a=X.smooth(Float32Array.from(t,(q,k)=>fixed[k]?0:q),g.nx,g.nz,s.soft/g.h);v=a.map((q,k)=>w[k]>1e-4?q/w[k]:t[k])}
 else{const mean=[];for(let j=0;j<g.nz;j++){let a=0,m=0;for(let i=0;i<g.nx;i++)if(!fixed[i*g.nz+j]){a+=t[i*g.nz+j];m++}mean.push(m>g.nx*.02?a/m:NaN)}let A=0,B=0,C=0,E=0,m=0;mean.forEach((q,j)=>{if(q===q){A+=q;B+=j;C+=j*j;E+=j*q;m++}});const slope=(m*E-A*B)/(m*C-B*B||1),base=(A-slope*B)/m;let last=mean.find(q=>q===q)||2000;const deep=mean.map((q,j)=>s.start==='line'?base+slope*j:(last=q===q?q:last));v=new Float32Array(n).map((_,k)=>deep[k%g.nz])}
 return v.map((q,k)=>fixed[k]?t[k]:Math.max(X.VMIN*.6,q*(1+s.wrong)));
}
/* Workers: each keeps the records of its own shots. */
const source=()=>'const code='+JSON.stringify(recoverKernel)+';'+`let e,g,list,seen;
self.onmessage=({data:m})=>{try{
 if(m.g){g=m.g;list=m.list;e=(${X.engine})(g,code);e.speed(m.truth);seen=list.map(s=>{const d=e.record(s);if(m.noise){let p=0;for(const v of d)p+=v*v;const size=m.noise*Math.sqrt(p/d.length);let r=(s+1)*7919%4294967296;const u=()=>{r=(r*1664525+1013904223)>>>0;return (r+.5)/4294967296},w=Math.max(1,Math.round(.18/g.hz/g.dt)),nt=g.nt;for(let i=0;i<g.receivers.length;i++){let a=0,b=0;const c=1/(1+w);for(let n=0;n<nt;n++){const q=Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());a+=c*(q-a);b+=.2*c*(a-b);d[i*nt+n]+=size*(a-b)*Math.sqrt(2.2*w)}}}self.postMessage({tick:1});return d});self.postMessage({ready:1});return}
 e.speed(m.v);const M=g.nx*g.nz,grad=new Float64Array(M),light=new Float32Array(M),out={J:0,energy:0,over:0,count:0};let show;
 list.forEach((s,k)=>{const r=e.shot(s,seen[k]);out.J+=r.J;for(let i=0;i<M;i++){grad[i]+=r.grad[i];light[i]+=r.light[i]}if(s===m.show)show={seen:seen[k].slice(),d:r.d};
  // Every arrival of its own: the shift that fits best within a window of two cycles and a half.
  if(m.slip)for(let i=0;i<g.receivers.length;i+=4){const nt=g.nt,a=seen[k].subarray(i*nt,(i+1)*nt),b=r.d.subarray(i*nt,(i+1)*nt),step=Math.max(1,Math.round(.05/g.hz/g.dt)),long=Math.round(2.5/g.hz/g.dt),most=Math.round(1.2/g.hz/g.dt/step),parts=[];for(let o=0;o+long<=nt;o+=long>>1){let p=0;for(let n=o;n<o+long;n+=step)p+=a[n]*a[n];parts.push([o,p])}const top=Math.max(...parts.map(q=>q[1]));if(!(top>0))continue;
   for(const [o,p] of parts){if(p<1e-3*top)continue;let best=-1,at=0;for(let l=-most;l<=most;l++){let q=0,e=1e-30;for(let n=o;n<o+long;n+=step){const v=b[n+l*step]||0;q+=a[n]*v;e+=v*v}q/=Math.sqrt(e);if(q>best){best=q;at=l}}out.count++;(out.late??=[]).push(Math.abs(at)*step*g.dt);if(Math.abs(at)*step*g.dt>.45/g.hz)out.over++}}
  self.postMessage({tick:1})});
 self.postMessage({...out,grad,light,show},[grad.buffer,light.buffer]);
}catch(x){self.postMessage({error:x.message})}}`;
function dismiss(){for(const w of crew){w.onmessage=w.onerror=null;w.terminate();w.no?.(null)}crew=[]}
function hire(n){dismiss();const url=URL.createObjectURL(new Blob([source()],{type:'text/javascript'}));for(let i=0;i<n;i++)crew.push(new Worker(url));setTimeout(()=>URL.revokeObjectURL(url),5000)}
const ask=(w,m,tick)=>new Promise((ok,no)=>{w.no=no;w.onmessage=({data})=>{if(data.tick)return tick?.();w.no=null;if(data.error)no(Error(data.error));else ok(data)};w.onerror=e=>{w.no=null;no(Error(e.message||'The calculation failed.'))};w.postMessage(m)});
async function start(){
 const s=setup(),me=++job,alive=()=>me===job;going=true;W.redraw();
 try{
  const probe=truth(s,{nx:120,nz:80});let fast=0,slow=1e9;for(const v of probe){fast=Math.max(fast,v);slow=Math.min(slow,v)}const high=Math.min(9000,1.12*fast),low=Math.max(600,Math.min(X.VMIN,.95*slow)),plans=s.bands.map(hz=>X.plan({width:s.width,depth:s.depth,vmax:high,vmin:Math.max(700,Math.min(1500,slow)),hz,shots:s.shots,offset:s.offset})),total=plans.reduce((a,g)=>a+X.work(g),0)*(s.rounds*1.15+1);let gone=0;
  const last=plans.at(-1),many=Math.min(s.shots,Math.max(1,cpuCount()));studioCheckAllocation(many*4*(last.nx*last.nz*Math.ceil(last.nt/last.every)+9*(last.nx+2*last.pad)*(last.nz+2*last.pad))+s.shots*last.receivers.length*last.nt*4,'The inversion');hire(many);
  const lists=crew.map((_,k)=>Array.from({length:s.shots},(_,i)=>i).filter(i=>i%many===k)),show=s.shots>>1,T=await Promise.resolve(truth(s,last)),fine=kept(T,last);let v=null,was=null;const r=run={s,plans,truth:T,g:last,fixed:fine,history:[],frames:[],high,model:D,done:false};
  for(const [b,g] of plans.entries()){
   const t=b===plans.length-1?T:truth(s,g),fixed=kept(t,g);if(!v){v=first(s,t,g,fixed);r.begin=v.slice();r.bg=g;r.err0=X.gap(X.regrid(v,g,last),T,last,fine)}else{v=X.regrid(v,was,g);for(let k=0;k<v.length;k++)if(fixed[k])v[k]=t[k]}was=g;
   const each=X.work(g)/s.shots,tick=()=>{gone+=each;if(alive())W.say(g.hz.toFixed(1)+' Hz, band '+(b+1)+' of '+plans.length+', '+Math.min(99,Math.round(100*gone/total))+' %')};
   await Promise.all(crew.map((w,k)=>ask(w,{g,truth:t,list:lists[k],noise:s.noise})));if(!alive())return;let round=0;
   const measure=async q=>{const want=!round++&&!b,out={J:0,grad:new Float64Array(q.length),light:new Float32Array(q.length),over:0,count:0,late:[]};for(const p of await Promise.all(crew.map(w=>ask(w,{v:q,show,slip:want},tick)))){out.J+=p.J;out.over+=p.over;out.late.push(...p.late||[]);out.count+=p.count;for(let i=0;i<q.length;i++){out.grad[i]+=p.grad[i];out.light[i]+=p.light[i]}if(p.show)out.show=p.show}if(want&&out.count){r.slip=out.over/out.count;out.late.sort((a,b)=>a-b);const t=out.late[Math.floor(.87*(out.count-1))];r.safe=Math.floor(4.5/t)/10;r.low=g.hz}r.trial=out;return out};
   if(b===plans.length-1){// Records of the start in the last band, to compare with those of the end.
    const q=X.regrid(r.begin,r.bg,g);for(let k=0;k<q.length;k++)if(fixed[k])q[k]=t[k];const got=await Promise.all(crew.map((w,k)=>lists[k].includes(show)?ask(w,{v:q,show}):null));if(!alive())return;const p=got.find(Boolean).show;r.data={g,seen:p.seen,begin:p.d,end:null,shot:show}}
   for await(const q of X.search({v,g,measure,fixed,low,high,rounds:s.rounds})){
    if(!alive())return;v=q.v;r.now=v;r.ng=g;const e=X.gap(X.regrid(v,g,last),T,last,fine);r.err=e;r.history.push({hz:g.hz,band:b,round:q.round,fit:Math.sqrt(q.J/q.J0),err:e.all});if((q.round||!b)&&r.frames.length<160)r.frames.push({v,g,hz:g.hz,band:b,round:q.round,step:r.frames.length,err:e.all});if(r.data&&r.trial.show)r.data.end=r.trial.show.d;note();W.redraw();await K.rest();
   }
  }
  r.done=true;note();W.say('Ready.');
  {const x=[s.from,s.from+s.width],hz=r.ng.hz.toFixed(1)+' Hz',q=checked();studioStore.keep('inversion','Recovered velocity, '+hz+', wrong by '+say(r.err.all)+' %',{n:r.ng.nx,rows:r.ng.nz,x,z:[0,s.depth],rock:true},r.now);if(q)studioRecordCheck.keep(q,x,hz)}
 }catch(e){if(e&&alive())throw e}finally{if(alive()){going=false;dismiss();W.redraw()}}
}
/* What a velocity is worth: the same shots migrated with each of the three. */
async function images(){
 const r=run,s=r.s,me=++job,alive=()=>me===job;going=true;W.pick('image');
 try{
  const slow=Math.max(700,Math.min(1500,r.truth.reduce((a,b)=>Math.min(a,b)))),g=X.plan({width:s.width,depth:s.depth,vmax:r.high,vmin:slow,hz:K.read('rcImage'),shots:Math.max(24,s.shots),offset:Math.min(s.width,1000*K.read('rcNear')),time:Math.min(9,2.4*s.depth/(r.truth.reduce((a,b)=>a+b)/r.truth.length)+1)}),n=g.shots.length,many=Math.min(n,Math.max(1,cpuCount())),t=truth(s,g),fixed=kept(t,g),lists=Array.from({length:many},(_,k)=>g.shots.map((_,i)=>i).filter(i=>i%many===k));let ticks=0;
  studioCheckAllocation(many*4*(g.nx*g.nz*Math.ceil(g.nt/g.every)+9*(g.nx+2*g.pad)*(g.nz+2*g.pad))+n*g.receivers.length*g.nt*4,'The images');hire(many);const tick=()=>{ticks++;if(alive())W.say('Shooting and migrating, '+Math.min(99,Math.round(100*ticks/(4*n)))+' %')};
  await Promise.all(crew.map((w,k)=>ask(w,{g,truth:t,list:lists[k],noise:s.noise},tick)));const list=[];r.images=null;
  // Migration wants a smooth velocity. The water keeps its own.
  const calm=(v,q)=>{const a=X.regrid(v,q,g),w=X.smooth(Float32Array.from(fixed,f=>f?0:1),g.nx,g.nz,70/g.h),b=X.smooth(Float32Array.from(a,(x,k)=>fixed[k]?0:1/x),g.nx,g.nz,70/g.h);return a.map((x,k)=>fixed[k]?t[k]:w[k]>1e-4?w[k]/b[k]:x)};
  for(const [v,q] of [[r.begin,r.bg],[r.now,r.ng],[r.truth,r.g]]){const vel=calm(v,q),parts=await Promise.all(crew.map(w=>ask(w,{v:vel},tick)));if(!alive())return;const grad=new Float64Array(vel.length),light=new Float32Array(vel.length);for(const p of parts)for(let i=0;i<grad.length;i++){grad[i]+=p.grad[i];light[i]+=p.light[i]}list.push(X.image(grad,light,g,fixed));await K.rest()}
  // One gain with depth for all three, from the last, so that deep reflections can be seen.
  const deep=Array.from({length:g.nz},(_,j)=>{let e=0,m=0;for(let q=Math.max(0,j-20);q<=Math.min(g.nz-1,j+20);q++)for(let i=0;i<g.nx;i+=2){e+=list[2][i*g.nz+q]**2;m++}return Math.sqrt(e/m)}),top=Math.max(...deep);for(const a of list)for(let k=0;k<a.length;k++)a[k]/=deep[k%g.nz]+.04*top;
  const like=(a,b)=>{let p=0,q=0,s=0;for(let i=0;i<a.length;i++){p+=a[i]*b[i];q+=a[i]*a[i];s+=b[i]*b[i]}return Math.max(0,p/Math.sqrt(q*s||1))};r.images={g,list,like:list.map(a=>like(a,list[2])),shots:n};list.forEach((a,i)=>studioStore.keep('inversion','Image with the '+['starting','recovered','true'][i]+' velocity',{n:g.nx,rows:g.nz,x:[s.from,s.from+s.width],z:[0,s.depth]},a));W.say('Ready. The image with the starting velocity agrees with that of the true one by '+Math.round(100*r.images.like[0])+' %, the image with the recovered velocity by '+Math.round(100*r.images.like[1])+' %.');
 }catch(e){if(e&&alive())throw e}finally{if(alive()){going=false;dismiss();W.redraw()}}
}
function one(cv,i){const q=run.images,name='Image with the '+['starting','recovered','true'][i]+' velocity',f=K.plot(cv,name+(i<2?', '+Math.round(100*q.like[i])+' % like the one with the true velocity':''),span(run));K.seismic(f,(x,z)=>q.list[i][x*q.g.nz+z],q.g.nx,q.g.nz,{level:.8*K.strong(q.list[2])});f.axes()}
function pictures(){
 const q=run?.images;['rcPic0','rcPic1','rcPic2'].forEach((id,i)=>{const name='Image with the '+['starting','recovered','true'][i]+' velocity';if(!q){K.message(K.plot(id,i?'':name,{x:[0,1],y:[0,1]}),i?'':going?'Shooting and migrating…':run?.now?'Press Images.':'Press Run first, then Images.');return}one(id,i)});
}
function note(){
 const r=run;if(!r?.err)return;const a=r.err0.all,b=r.err.all,late=r.slip>.15;$('rcNote').textContent='The velocity was wrong by '+say(a)+' % and is now wrong by '+say(b)+' %.'+(r.slip===undefined?'':' In the first band '+Math.round(100*r.slip)+' % of the arrivals start about half a cycle or more away from the records.'+(late?' The search can then follow the wrong wiggle.'+(r.safe>=.7&&r.safe<r.low?' A lowest band of about '+r.safe+' Hz would be safer. Real records seldom hold that much below 3 Hz, so a better starting velocity is the other way.':' No useful band is low enough for this start. Take a better starting velocity.'):''));if(late&&r.safe>=.7&&r.safe<r.low&&r.done){const b=document.createElement('button');b.type='button';b.id='rcSafe';b.textContent='Start at '+r.safe+' Hz';b.onclick=()=>{$('rcLow').value=r.safe;plan();W.guard(start)()};$('rcNote').append(document.createElement('br'),b)}
}
function plan(){try{const s=setup(),g=X.plan({width:s.width,depth:s.depth,vmax:4500,vmin:1500,hz:s.bands.at(-1),shots:s.shots,offset:s.offset});$('rcPlan').textContent=say(s.width/1000)+' km by '+say(s.depth/1000)+' km, bands '+s.bands.map(v=>v.toFixed(1)).join(', ')+' Hz, up to '+g.nx+' by '+g.nz+' cells. '+NOTE}catch(e){$('rcPlan').textContent=e.message}}
/* Pictures */
const span=r=>({x:[r.s.from/1000,(r.s.from+r.s.width)/1000],y:[0,r.s.depth/1000],xlabel:'Distance (km)',ylabel:'Depth (km)',L:52,R:10}),shade=v=>velocityColor(v);
function map(cv,title,v,g,tone,scale){const r=run,f=K.plot(cv,title,span(r));K.cells(f,g.nx,g.nz,(i,j)=>tone(v[(i+1)*g.nz-1-j]),true);f.axes();if(scale)K.scale(f,...scale);return f}
function velocity(cv,title,v,g,line=true){const f=map(cv,title,v,g,shade,[1.5,5.5,t=>velocityColor(1500+4000*t).join(),' km/s']);if(line)f.inside(c=>{const x=f.L+mark*f.W;c.strokeStyle='#fff';c.lineWidth=3;c.globalAlpha=.6;c.beginPath();c.moveTo(x,f.T);c.lineTo(x,f.T+f.H);c.stroke();c.globalAlpha=1;c.strokeStyle='#111';c.lineWidth=1.2;c.beginPath();c.moveTo(x,f.T);c.lineTo(x,f.T+f.H);c.stroke()});return f}
function log(cv){
 const r=run,at=(v,g)=>{const i=Math.round(mark*(g.nx-1));return Array.from({length:g.nz},(_,j)=>v[i*g.nz+j]/1000)},t=at(r.truth,r.g),a=at(r.begin,r.bg),b=r.now&&at(r.now,r.ng),all=[...t,...a,...b||[]],lo=Math.min(...all),hi=Math.max(...all),m=.05*(hi-lo)||.1,f=K.plot(cv,'At '+say((r.s.from+mark*r.s.width)/1000)+' km',{x:[lo-m,hi+m],y:[0,r.s.depth/1000],xlabel:'Velocity (km/s)',ylabel:'Depth (km)',L:52,R:10}),draw=(v,colour,w,dash)=>f.inside(c=>{c.strokeStyle=colour;c.lineWidth=w;c.setLineDash(dash||[]);c.lineJoin='round';c.beginPath();v.forEach((q,j)=>c[j?'lineTo':'moveTo'](f.X(q),f.Y(j/(v.length-1)*r.s.depth/1000)));c.stroke();c.setLineDash([])});
 draw(t,K.css('--text'),1.4);draw(a,K.css('--muted'),1.8,[6,4]);if(b)draw(b,'#e0672c',2.2);f.axes();K.names(f,[['True',K.css('--text')],['Start',K.css('--muted')],['Recovered','#e0672c']]);
}
function wrong(cv,title,v,g){const r=run,q=X.regrid(v,g,r.g),e=q.map((x,k)=>100*(x-r.truth[k])/r.truth[k]),f=map(cv,title,e,r.g,x=>K.two((K.clip(x,-20,20)+20)/40),[-20,20,t=>K.two(t).join(),' %']);return f}
function fit(){
 const r=run,h=r.history,n=h.length,f=K.plot('rcFall','Records not explained (% of the start of each band)',{x:[0,Math.max(1,n-1)],y:[105,0],xlabel:'Step',ylabel:'%',L:48});f.axes();const bands=[...new Set(h.map(q=>q.band))];for(const b of bands){const i0=h.findIndex(q=>q.band===b),l=h.filter(q=>q.band===b);K.curve(f,l.length,i=>i0+i,i=>100*l[i].fit,K.COLOURS[b%8],2.4);const x=f.X(i0);f.inside(c=>{if(b){c.strokeStyle=K.css('--line2');c.setLineDash([4,4]);c.beginPath();c.moveTo(x,f.T);c.lineTo(x,f.T+f.H);c.stroke();c.setLineDash([])}});K.tag(f.c,l[0].hz.toFixed(1)+' Hz',x+5,f.T+14)}
 const g=r.g,ok=[...r.err0.deep,...r.err.deep].filter(Number.isFinite),e=K.plot('rcErr','Error of the velocity with depth',{x:[0,Math.max(1,...ok)*1.05],y:[0,r.s.depth/1000],xlabel:'Root mean square error (%)',ylabel:'Depth (km)',L:52});e.axes();for(const [d,colour,w] of [[r.err0.deep,K.css('--muted'),1.8],[r.err.deep,'#e0672c',2.4]])e.inside(c=>{c.strokeStyle=colour;c.lineWidth=w;c.beginPath();let on=false;d.forEach((q,j)=>{if(!Number.isFinite(q)){on=false;return}c[on?'lineTo':'moveTo'](e.X(q),e.Y(j*g.h/1000));on=true});c.stroke()});K.names(e,[['Start',K.css('--muted')],['Recovered','#e0672c']]);
}
// The shot in the middle of the line, in the last band.
function checked(){
 const q=run?.data;if(!q)return null;const g=q.g,model=$('rcWith').value==='start'?q.begin:q.end;if(!model)return null;
 return {seen:q.seen,model,n:g.receivers.length,ns:g.nt,x:[run.s.from/1000,(run.s.from+run.s.width)/1000],t:[0,(g.nt-1)*g.dt],hz:g.hz,with:$('rcWith').value==='start'?'from the start':'from the rock now'};
}
// What makes the observed and the modelled shots.
function about(){
 let g=run?.plans?.at(-1),s=run?.s,bad='';if(!g)try{s=setup();g=X.plan({width:s.width,depth:s.depth,vmax:5000,hz:s.bands.at(-1),shots:s.shots,offset:s.offset})}catch(e){bad=e.message}if(!g)return [['Earth',bad]];
 return [['Observed shots','Simulated in your true earth. They stand for the field records. No field data is read.'],['Modelled shots','Simulated in the rock of the moment, again at every step.'],
  ['Engine for both','Finite differences in time and space: fourth order in space, second order in time, compiled code on the processor.'],['Physics','Acoustic, isotropic, constant density, 2D: P velocity only. No S waves, no anisotropy, no loss.'],['Edges','Absorbing on all sides. There is no sea surface, so no ghosts and no surface multiples.'],
  ['Shots and receivers',s.shots+' shots, a receiver every '+say(2*g.h)+' m in the last band, both '+say(g.zs*g.h)+' m deep, offsets up to '+say(g.reach/1000)+' km'],['Wavelet','Ricker with the peak frequency of the band. The search knows it.'],['Noise',s.noise?say(100*s.noise)+' % of the records':'None'],['Bands',s.bands.map(b=>b.toFixed(1)).join(', ')+' Hz, '+s.rounds+' steps in each'],...(!run?[]:[['Grid of the last band',g.nx+' by '+g.nz+' cells of '+say(g.h)+' m, '+g.nt+' steps of '+say(1000*g.dt)+' ms']]),
  ['What is made smaller','Half the sum of the squared differences between modelled and observed samples'],['Direction of a step','The wave equation run backwards from the difference (adjoint state), then limited-memory quasi-Newton steps (L-BFGS) with the gradient evened by the light of the shots'],['What stays as it is','Water and the ground down to just below the shots'],['Anisotropy, elastic waves, several properties','Press Anisotropic or elastic below']];
}
const title=()=>run.now?'Recovered, '+run.ng.hz.toFixed(1)+' Hz, wrong by '+say(run.err.all)+' %':'Recovered';
W.hooks.draw=()=>{
 const r=run,ok=!!r?.now;$('rcRun').disabled=going;$('rcStop').disabled=!going;for(const id of ['rcCsv','rcPicture','rcMovie','rcImages','rcUse'])$(id).disabled=!ok||going;$('rcGather').disabled=!checked();studioRecordCheck.shown('rc',W.tab==='data');if(W.tab==='about')return K.table($('rcAbout'),['','In this inversion'],about());$('rcSoft').closest('label').hidden=$('rcStart').value!=='smooth';
 const ids={model:['rcTrue','rcBegin','rcNow','rcLog'],wrong:['rcOff0','rcOff1'],fit:['rcFall','rcErr'],data:[]}[W.tab];if(W.tab==='data')return studioRecordCheck.draw('rc',checked(),going?'Comes with the last band.':'Press Run.');if(W.tab==='image')return pictures();if(!ok){for(const id of ids)K.message(K.plot(id,'',{x:[0,1],y:[0,1]}),going?'Shooting the earth…':'Press Run.');return}
 if(W.tab==='model'){velocity('rcTrue','True velocity',r.truth,r.g);velocity('rcBegin','Start, wrong by '+say(r.err0.all)+' %',r.begin,r.bg);velocity('rcNow',title(),r.now,r.ng);log('rcLog')}
 else if(W.tab==='wrong'){wrong('rcOff0','Error of the start: blue too slow, red too fast',r.begin,r.bg);wrong('rcOff1','Error of the result: blue too slow, red too fast',r.now,r.ng)}else fit();
};
studioRecordCheck.wire('rc',()=>W.redraw());W.click('rcOther',()=>{W.close();studioTurn.open()});W.click('rcGather',()=>{studioRecordCheck.save(checked(),'observed_modelled_difference.png');W.redraw()});
for(const id of ['rcTrue','rcBegin','rcNow'])$(id).onclick=e=>{if(!run?.now)return;const b=$(id).getBoundingClientRect();mark=K.clip((e.clientX-b.left-52)/(b.width-62),0,1);W.redraw()};
/* Out of the window */
async function page(){const w=1500,h=900,cv=document.createElement('canvas');cv.width=2*w;cv.height=2*h;/* Paper has two pixels to a unit. */const g=cv.getContext('2d'),r=run;g.fillStyle='#fff';g.fillRect(0,0,2*w,2*h);[[0,0,c=>velocity(c,'True velocity',r.truth,r.g)],[1,0,c=>velocity(c,'Start, wrong by '+say(r.err0.all)+' %',r.begin,r.bg)],[0,1,c=>velocity(c,title(),r.now,r.ng)],[1,1,log]].forEach(([x,y,f])=>g.drawImage(K.onPaper(w/2-10,h/2-10,c=>f(c)),x*w+10,y*h+10));return cv}
W.click('rcRun',start);W.click('rcStop',()=>{job++;going=false;dismiss();W.say('Stopped.'+(run?.now?' The result so far stays.':''));W.redraw()});
W.click('rcPicture',async()=>{const cv=await page();cv.toBlob(b=>download('full_waveform_inversion.png',[b],'image/png'));W.redraw()});
W.click('rcImages',images);K.report.push({id:'recover-images',name:'Images with every velocity',when:()=>!!run?.images&&!going,make(p,add,picture){const q=run.images,w=1400,h=360,cv=document.createElement('canvas');cv.width=2*w;cv.height=6*h;['rcPic0','rcPic1','rcPic2'].forEach((_,i)=>cv.getContext('2d').drawImage(K.onPaper(w,h,c=>one(c,i)),0,2*h*i));p.heading('Images with every velocity').text(q.shots+' shots with '+q.g.hz+' Hz and offsets up to '+K.fmt(q.g.reach/1000)+' km, migrated with each velocity.');picture(cv,'Images with the starting, the recovered and the true velocity')}});
W.click('rcMovie',()=>studioMovies.open('recover'));
W.click('rcCsv',()=>{const r=run;K.csv('full_waveform_inversion.csv',[['step','band_hz','records_not_explained_percent','velocity_error_percent'],...r.history.map((h,i)=>[i,h.hz.toFixed(3),(100*h.fit).toFixed(3),h.err.toFixed(4)]),[],['depth_m','error_at_the_start_percent','error_at_the_end_percent'],...r.err.deep.map((e,j)=>[(j*r.g.h).toFixed(1),Number.isFinite(r.err0.deep[j])?r.err0.deep[j].toFixed(4):'',Number.isFinite(e)?e.toFixed(4):''])])});
W.click('rcUse',async()=>{
 const r=run,g=r.ng,values=Float32Array.from(r.now),out={nx:g.nx,ny:1,nz:g.nz,dx:r.s.width/(g.nx-1),dz:r.s.depth/(g.nz-1),values,name:'Inversion result, '+g.hz.toFixed(1)+' Hz',units:'m/s',size:values.byteLength};if(crypto.subtle)out.sha256=[...new Uint8Array(await crypto.subtle.digest('SHA-256',values))].map(b=>b.toString(16).padStart(2,'0')).join('');
 if(!$('chooseInspired').disabled&&$('chooseInspired').getAttribute('aria-pressed')==='false')$('chooseInspired').click();studioUseGrid(out);await K.rest();W.close();await K.ready();
});
W.hooks.change=()=>{plan();W.redraw()};W.hooks.tab=()=>W.redraw();W.hooks.open=()=>{plan();if(!run&&!going&&D&&!busy&&!liveDirty)W.say('Press Run. The result is drawn after every step.')};
K.report.push({id:'recover',name:'Full-waveform inversion',when:()=>!!run?.now&&!going,async make(p,add,picture){p.heading('Full-waveform inversion').text($('rcNote').textContent+' '+run.s.shots+' shots, bands '+run.plans.map(g=>g.hz.toFixed(1)).join(', ')+' Hz. '+NOTE);picture(await page(),'True velocity, starting velocity, recovered velocity and one profile')}});
// Runs by itself on the present earth, with bands that are quick.
function demo(){W.pick('model');W.open();$('rcHigh').value=5;$('rcRounds').value=8;plan();W.guard(start)()}
async function arrive(){if(new URLSearchParams(location.search).get('view')!=='inversion')return;await K.ready();if(D)demo()}
return {open:W.open,box:W.box,demo,arrive,start,images,velocity,get run(){return run},get going(){return going}};
})();
window.studioRecover=studioRecover;

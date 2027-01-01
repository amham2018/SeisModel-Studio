/* Neural networks: use one on the model, on a real section or on any result, and train one on earths that are built for it. */
const studioNets=window.studioNets=(()=>{
'use strict';
const N=netLibrary({code:netKernel}),X=netExamplesLibrary(earthModels,N),K=studioKit,F=K.field,fmt=K.fmt,KEY='seismodel.nets.v1',g=N.shape(),names=Object.fromEntries(Object.entries(X.tasks).map(([k,t])=>[k,t.name]));
let own={};try{own=JSON.parse(localStorage.getItem(KEY))||{}}catch{}
const groups={all:['All kinds of geology',()=>true],salt:['Salt',k=>/salt|minibasin/.test(k)],sand:['Deltas, channels and shelves',k=>/delta|channel|shelf|drift/.test(k)],reef:['Carbonates',k=>/carbonate|platform/.test(k)],fold:['Rifts and mountain belts',k=>/rift|thrust|subduction|pull|mud|impact/.test(k)],near:['Shallow and onshore',k=>/wind|geothermal|ore|shale|co2|arctic|desert/.test(k)],mine:['The earth of my model',()=>false]};
const earthsOf=k=>k==='mine'?[earthModels.parse(D?.c.importGrid?.benchmarkId||'')?.name].filter(n=>n&&n!=='own'):earthModels.ids.filter(n=>n!=='own'&&groups[k][1](n));
const cores=Math.max(1,Math.min(8,(navigator.hardwareConcurrency||4)-1));
const W=K.dialog({id:'netWindow',title:'Neural networks',tabs:[['use','Use'],['train','Train']],
 side:F.grid(F.choice('nnNet','Network',[],{wide:true}))+F.note('nnAbout')+
 '<div data-in="use">'+F.head('Input')+F.grid(F.choice('nnFrom','Section',[['model','This line of my model']],{wide:true}),F.number('nnPer','Samples in one wave cycle','',{min:3,max:200,empty:'Measured',hint:'The network knows waves of 9 to 20 samples. Other sections are resampled for it.'}))+'<label id="nnCutRow">Salt where the network is this sure (%) <input type="range" id="nnCut" min="5" max="95" step="5" value="50"></label></div>'+
 '<div data-in="train">'+F.head('What it learns')+F.grid(F.choice('nnTask','Task',Object.entries(names),{wide:true}),F.choice('nnStart','Start from',[['ready','The ready network'],['own','The chosen network'],['none','Nothing']],{wide:true}),F.choice('nnEarths','Geology',Object.entries(groups).map(([k,v])=>[k,v[0]]),{wide:true}),F.number('nnF0','Lowest frequency (Hz)',10,{min:3,max:150}),F.number('nnF1','Highest frequency (Hz)',50,{min:3,max:150}),F.number('nnN0','Least noise (%)',15,{min:0,max:300}),F.number('nnN1','Most noise (%)',120,{min:0,max:300}),F.number('nnSteps','Steps',600,{min:20,max:20000,step:20}))+F.button('nnFit','Fit to my model',{hint:'Geology, frequency and noise of the open model'})+F.note('nnPlan')+'</div>',
 view:'<span data-in="use">'+F.choice('nnShow','Third picture',[['rest','Difference, or the overlay'],['truth','The true answer of the model']])+'</span>',
 main:F.plot('nnLearn','How good the network is, against the steps','data-in="train"')+'<div id="nnPics">'+F.plot('nnIn','Input')+F.plot('nnOut','Output of the network')+F.plot('nnRest','Comparison')+'</div><p id="nnText" class="skPlan" role="status"></p>',
 foot:F.button('nnRun','Use the network',{main:true})+F.button('nnTrain','Train',{main:true})+F.button('nnStop','Stop')+F.button('nnAll','All lines',{hint:'Runs the network on every line of a 3D model. The volume goes to Saved data and the 3D view.'})+F.button('nnLarge','Show in the main window')+F.button('nnEarth','Build an earth from it')+F.button('nnSave','Save network')+F.button('nnOnnx','Save as ONNX')+F.button('nnLoad','Load network')+F.file('nnFile','.json')+F.button('nnDrop','Delete')});
const ready={clean:'Noise gone',salt:'Salt marked',impedance:'Hard and soft beds'},about={clean:'Takes random, linear and patchy noise away and keeps the reflections.',salt:'Marks the salt on a section. The edge is where the network is as sure as you ask.',impedance:'Turns reflections into beds: soft beds are negative and hard beds are positive, without the slow trend in depth.'};
let job=0,worker=null,result=null,learn=null,training=false,halt=false;

/* Networks */
const chosen=()=>{const v=$('nnNet').value,k=v.slice(v.indexOf(':')+1);return v.startsWith('own:')?{name:k,...own[k]}:{name:names[k],task:k,...netWeights[k]}};
function list(now=$('nnNet').value){$('nnNet').replaceChildren(make('optgroup',{label:'Ready'},...Object.keys(names).filter(k=>netWeights[k]).map(k=>new Option(names[k],'ready:'+k))),...(Object.keys(own).length?[make('optgroup',{label:'My networks'},...Object.keys(own).map(k=>new Option(k+' ('+names[own[k].task].toLowerCase()+')','own:'+k)))]:[]));$('nnNet').value=now;if(!$('nnNet').value)$('nnNet').selectedIndex=0}
function make(t,o={},...k){const n=Object.assign(document.createElement(t),o);n.append(...k);return n}
function keep(name,net){own[name]=net;try{localStorage.setItem(KEY,JSON.stringify(own))}catch{delete own[name];throw Error('There is no room for another network. Delete one, or save it as a file.')}list('own:'+name)}

/* Input */
function inputs(){const old=$('nnFrom').value,r=window.studioResults?.shown,p=r&&studioResults.panels?.find(q=>!q.pixel&&!q.color&&q.w>=16&&q.h>=32);$('nnFrom').replaceChildren(new Option('This line of my model','model'),...studioSections.list.map(s=>new Option('Real section: '+s.name,'real:'+s.id)),...(p?[new Option('On view: '+(studioResults.of(r)?.name||p.title),'view')]:[]));$('nnFrom').value=old;if(!$('nnFrom').value)$('nnFrom').value='model'}
function section(){
 const from=$('nnFrom').value;
 if(from==='view'){const p=studioResults.panels?.find(q=>!q.pixel&&!q.color&&q.w>=16&&q.h>=32);if(!p)throw Error('No result is open in the main window.');const a=new Float32Array(p.w*p.h);for(let i=0;i<p.w;i++)for(let j=0;j<p.h;j++)a[i*p.h+j]=p.get(i,j)||0;return {name:studioResults.of(studioResults.shown)?.name||'Result',a,nx:p.w,ns:p.h,x:p.x,y:p.y,xlabel:p.xlabel,ylabel:p.ylabel}}
 if(from.startsWith('real:')){const s=studioSections.find(from.slice(5));if(!s)throw Error('This section is no longer in the project.');const d=studioSections.data(s);return {name:s.name,a:Float32Array.from(d.values,v=>Number.isFinite(v)?v:0),nx:d.n,ns:d.ns,x:i=>i+1,y:j=>d.t0+j*d.step,xlabel:'Trace',ylabel:s.domain==='Depth'?'Depth (m)':'Two-way time (ms)',deep:s.domain==='Depth',step:d.step,t0:d.t0,wide:(d.n-1)*(s.place.spacing||25),real:s.id}}
 if(!D)throw Error('Generate a model first.');return line(D.c);
}
function line(c,at=null){const ns=c.ns,row=at??(c.ny>1?K.clip(Math.round(num('iy')||0),0,c.ny-1):0),out=c.nout||1,a=new Float32Array(c.nx*ns),deep=c.domain==='Depth',step=verticalStep(c);for(let i=0;i<c.nx;i++){const k=(row*c.nx+i)*out*ns;a.set(D.arr.subarray(k,k+ns),i*ns)}
 return {name:'My model',a,nx:c.nx,ns,x:i=>i*c.dx/1000,y:j=>j*step,xlabel:'Distance (km)',ylabel:deep?'Depth (m)':'Two-way time (ms)',model:c,row,deep,step,t0:0,wide:(c.nx-1)*c.dx};
}
// Samples in one cycle: the centre of the squared power spectrum, so that weak noise hardly counts.
function cycle(a,nx,ns){const n=Math.min(ns,1024),jump=Math.max(1,Math.floor(nx/48)),K0=160,power=new Float64Array(K0+1);let at=0,most=0;for(let s=0;s+n<=ns;s+=Math.max(1,n>>1)){let e=0;for(let i=0;i<nx;i+=jump)for(let j=0;j<n;j+=3)e+=a[i*ns+s+j]**2;if(e>most){most=e;at=s}}
 for(let k=1;k<=K0;k++){const w=Math.PI*k/K0*.5,c=2*Math.cos(w);for(let i=0;i<nx;i+=jump){let p=0,q=0;for(let j=0;j<n;j++){const t=a[i*ns+at+j]+c*p-q;q=p;p=t}power[k]+=p*p+q*q-c*p*q}}let s=0,t=0;for(let k=1;k<=K0;k++){const q=power[k]**2;s+=q;t+=q*k}return s?4*K0/(t/s):14}
function resample(a,nx,ns,to,soften=0){const b=soften?X.soft(a,nx,ns,soften):a,o=new Float32Array(nx*to),k=(ns-1)/Math.max(1,to-1);for(let i=0;i<nx;i++)for(let j=0;j<to;j++){const p=j*k,q=Math.min(ns-2,Math.floor(p)),f=p-q;o[i*to+j]=b[i*ns+q]*(1-f)+b[i*ns+q+1]*f}return o}

/* The true answer, where the program knows it */
function truth(s,task){
 const c=s.model;if(!c)return null;
 if(task==='clean'){try{const q=studioCleanConfig(c),t=traceBlock(q,s.row*c.nx,(s.row+1)*c.nx),n=c.nout||1,a=new Float32Array(c.nx*c.ns);for(let i=0;i<c.nx;i++)a.set(t.subarray(i*n*c.ns,(i*n+1)*c.ns),i*c.ns);return a}catch{return null}}
 const G=c.importGrid;if(task==='salt'&&!G?.rocks)return null;const depth=G?(G.nz-1)*G.dz:c.maxDepth,nz=Math.min(900,Math.ceil(depth/5)+1),dz=depth/(nz-1),q=studioEquations.rocks({c,y:s.row,from:0,width:(c.nx-1)*c.dx,depth},c.nx,nz,task==='salt'?['vp']:['vp','rho']),o=new Float32Array(c.nx*c.ns);
 for(let i=0;i<c.nx;i++){let k=0,t=0;for(let j=0;j<c.ns;j++){if(s.deep)k=Math.min(nz-1,Math.round(j*s.step/dz));else while(k<nz-1&&t<j*s.step){t+=2000*dz/q.vp[i*nz+k];k++}const m=i*nz+k;o[i*c.ns+j]=task==='salt'?G.rocks[(s.row*G.nx+Math.min(G.nx-1,i))*G.nz+Math.min(G.nz-1,Math.round(k*dz/G.dz))]===10?1:0:Math.log(q.vp[m]*q.rho[m])}}
 if(task==='impedance'){const per=s.per||14,f=X.soft(X.soft(o,c.nx,c.ns,.12*per),c.nx,c.ns,.8,true),b=X.soft(f,c.nx,c.ns,1.1*per);for(let i=0;i<f.length;i++)f[i]-=b[i];const k=1/X.rms(f);return f.map(v=>K.clip(v*k,-5,5))}return o;
}

/* Workers */
const source=()=>'const code='+JSON.stringify(netKernel)+',N=('+netLibrary+')({code}),X=('+netExamplesLibrary+')(('+earthModelLibrary+')(),N);let t=null,net=null;onmessage=e=>{const d=e.data;try{if(d.apply){net||=N.machine(N.shape());net.weights=d.weights;const y=X.use(d.task,net,d.apply,d.nx,d.ns,{tick:v=>postMessage({at:v})});return postMessage({done:y},[y.buffer])}t||=X.trainer((m,l)=>postMessage(m,l||[]));t(d)}catch(x){postMessage({error:x.message})}};';
let blob=null;const spawn=()=>new Worker(blob||=URL.createObjectURL(new Blob([source()],{type:'text/javascript'})));
const send=(w,m,tell=()=>{})=>new Promise((good,bad)=>{w.onerror=e=>bad(Error(e.message||'The network could not run.'));w.onmessage=e=>{const d=e.data;if(d.at!==undefined)return tell(d.at);d.error?bad(Error(d.error)):good(d.done)};w.postMessage(m,[m.apply.buffer])});
const apply=(task,w,a,nx,ns,tell)=>new Promise((good,bad)=>{worker?.terminate();const me=worker=spawn();me.onerror=e=>bad(Error(e.message||'The network could not run.'));me.onmessage=e=>{const d=e.data;if(d.at!==undefined)return tell(d.at);me.terminate();if(worker===me)worker=null;d.error?bad(Error(d.error)):good(d.done)};me.postMessage({task,apply:a,nx,ns,weights:w},[a.buffer])});
// The answer of a network on the samples of a section, for seismic divided by its RMS.
async function answer(net,s,tell=()=>{},given=null,own=null){
 if(s.nx<8||s.ns<16)throw Error('This section is too small.');if(s.nx*s.ns>2e7)throw Error('This section has more than 20 million samples.');if(!s.a.some(v=>v))throw Error('This section is empty.');const k=1/X.rms(s.a),per=s.per=given||cycle(s.a,s.nx,s.ns),change=per<9||per>20?14/per:1,ns=Math.max(16,Math.round(s.ns*change));let a=change===1?s.a.slice():resample(s.a,s.nx,s.ns,ns,change<1?.35/change:0);for(let i=0;i<a.length;i++)a[i]*=k;
 const w=N.unpack(g,net.w),task=net.task==='salt'&&!net.coarse?'':net.task;let y=own?await send(own,{task,apply:a,nx:s.nx,ns,weights:w},tell):await apply(task,w,a,s.nx,ns,tell);if(change!==1)y=resample(y,s.nx,ns,s.ns);if(net.task==='salt')for(let i=0;i<y.length;i++)y[i]=1/(1+Math.exp(-y[i]));if(net.task==='clean')for(let i=0;i<y.length;i++)y[i]/=k;return {y,per,change};
}
async function run(){
 const me=++job,net=chosen(),s=section(),began=performance.now();W.say('Running the network…');const {y,per,change}=await answer(net,s,v=>{if(me===job)W.say('Running the network, '+Math.round(100*v)+' %')},$('nnPer').value===''?null:K.read('nnPer'));if(me!==job)return;
 result={s,y,task:net.task,name:net.name,per,change,ms:performance.now()-began};await K.rest();result.truth=truth(s,net.task);if(net.task!=='salt'&&result.truth)result.score=(([p,q])=>p/(q||1))(X.score(net.task,y,result.truth));judge();if(s.model&&s.nx>1)studioStore.keep('network',net.name,{n:s.nx,rows:s.ns,x:[0,(s.nx-1)*s.model.dx],z:[0,(s.ns-1)*s.step],unit:s.deep?'m':'ms'},y);W.say('Done in '+fmt(result.ms/1000,2)+' s.');W.redraw();buttons();
}
// Every line of a 3D model, shared out over the processors. The answer is kept with the data of the project.
let all=false,end=false;
async function volume(){
 if(all){end=true;return}const c=D?.c,net=chosen();if(!c||c.ny<2)throw Error('The model has only one line.');const n=c.nx*c.ns,out=new Float32Array(n*c.ny);studioCheckAllocation(2*out.byteLength,'The network');all=true;end=false;buttons();const began=performance.now(),team=Array.from({length:Math.min(cores,c.ny)},spawn),mid=line(c,c.ny>>1),per=$('nnPer').value===''?cycle(mid.a,mid.nx,mid.ns):K.read('nnPer');let next=0,done=0;
 try{await Promise.all(team.map(async w=>{while(next<c.ny&&!end){const row=next++,{y}=await answer(net,line(c,row),()=>{},per,w);if(D?.c!==c)throw Error('The model changed.');out.set(y,row*n);done++;W.say('Line '+done+' of '+c.ny+(done>2?', about '+Math.ceil((performance.now()-began)/done*(c.ny-done)/1000)+' s to go.':'.'))}}));if(end){W.say('Stopped.');return}
  const it=await studioStore.add({folder:'network',name:net.name+', '+(c.importGrid?.name||c.structure),earth:c.importGrid?.name||c.structure,n:c.nx,rows:c.ns,lines:c.ny,x:[0,(c.nx-1)*c.dx],y:[0,(c.ny-1)*c.dy],z:[0,(c.ns-1)*verticalStep(c)],unit:c.domain==='Time'?'ms':'m',line:false},out);if(!it)throw Error('There is no room on the disk for this volume.');W.say('All '+c.ny+' lines in '+fmt((performance.now()-began)/1000,2)+' s. The volume is in the project tree under Saved data → Networks, and a tick shows it in 3D.');return it;
 }finally{for(const w of team)w.terminate();all=false;buttons()}
}
// Salt counts from the chosen certainty on, so its score changes with the slider.
function judge(){if(result?.task==='salt'&&result.truth){const t=$('nnCut').value/100,[p,q]=X.score('salt',result.y.map(v=>v-t),result.truth);result.score=q?p/q:null}}
function words(){
 if(!result)return why()||'Press Use the network. '+(K.model()||D?.c.importGrid?'Your model is the input, so the true answer is known and the network can be marked.':'');const r=result,all=[r.task==='salt'?fmt(100*r.y.reduce((a,v)=>a+(v>=$('nnCut').value/100),0)/r.y.length,2)+' % of the section is marked as salt.':'','One wave cycle has '+fmt(r.per,2)+' samples'+(r.change===1?'.':', so the section was resampled for the network.')];
 if(Number.isFinite(r.score))all.unshift(r.task==='salt'?'Overlap with the true salt: '+Math.round(100*r.score)+' %.':'Agreement with the true answer: '+Math.round(100*r.score)+' %'+(r.task==='clean'?' ('+Math.round(100*(([p,q])=>p/(q||1))(X.score('clean',r.s.a,r.truth)))+' % before).':'.'));else if(r.task==='salt'&&r.truth)all.unshift('This section has no salt.');else if(!r.s.model)all.unshift('Nobody knows the true answer here. Compare with what you see.');return all.filter(Boolean).join(' ');
}
const why=()=>!D?'Generate a model first.':'';

/* Training */
const settings=()=>{const task=$('nnTask').value,list=earthsOf($('nnEarths').value),f=[K.read('nnF0'),K.read('nnF1')],n=[K.read('nnN0')/100,K.read('nnN1')/100];if(!list.length)throw Error('My model is not one of the detailed earths. Choose another geology.');if(f[1]<f[0])throw Error('The highest frequency is below the lowest.');if(n[1]<n[0])throw Error('The most noise is below the least.');const from=$('nnStart').value,net=chosen();if(from==='own'&&net.task!==task)throw Error('The chosen network has another task.');if(from==='own'&&task==='salt'&&!net.coarse)throw Error('This salt network is of an older kind. Start from the ready network.');return {task,earths:list,freq:f,noise:n,steps:K.read('nnSteps'),weights:from==='none'?null:N.unpack(g,from==='own'?net.w:netWeights[task].w),from}};
async function start(){
 const o=settings(),name=(prompt('Name of the new network',names[o.task]+', '+groups[$('nnEarths').value][0].toLowerCase())||'').trim().slice(0,60);if(!name)return;if(own[name]&&!confirm('Replace “'+name+'”?'))return;
 training=true;halt=false;learn={o,scores:[],loss:[],show:null,name,task:o.task};buttons();W.pick('train');W.redraw();W.say('Building the first earths on '+cores+' processors…');const began=performance.now();let first=0;
 try{
  const r=await X.train({...o,rate:o.from==='none'?.0025:.001,team:cores,seed:Date.now()%9973+1,first:3,keep:160,every:Math.max(20,Math.min(100,Math.round(o.steps/12/10)*10)),stopped:()=>halt,open:on=>{const w=spawn();w.onmessage=e=>on(e.data);w.onerror=e=>on({error:e.message||'A processor stopped.'});return {post:d=>w.postMessage(d),close:()=>w.terminate()}},
   async tell(s){if(s.loss!==undefined){learn.loss.push([s.step,s.loss]);if(!first)first=performance.now()-began;const left=(performance.now()-began)/s.step*(o.steps-s.step)/1000;W.say('Step '+s.step+' of '+o.steps+', about '+(left<90?Math.ceil(left)+' s':Math.round(left/60)+' min')+' to go.')}
    else{learn.scores.push([s.step,s.score]);learn.before=s.before;learn.show=await s.show(987654321)}W.redraw()}});
  const score=+r.score.toFixed(3);keep(name,{task:o.task,coarse:o.task==='salt',w:N.pack(g,r.weights),score,steps:(learn.loss.at(-1)?.[0]||0),earths:$('nnEarths').value});W.say((halt?'Stopped. ':'')+'“'+name+'” is ready: '+Math.round(100*score)+' % on earths it has never seen ('+Math.round(100*learn.scores[0][1])+' % at the start). The best step was kept.');
 }finally{training=false;buttons();W.redraw()}
}
function fit(){
 if(!D)throw Error('Generate a model first.');const c=D.c,e=earthsOf('mine').length;$('nnEarths').value=e?'mine':'all';if(c.freq>0){$('nnF0').value=Math.max(3,Math.round(.8*c.freq));$('nnF1').value=Math.round(1.25*c.freq)}const n=Math.max(0,c.noise||0);$('nnN0').value=Math.round(.5*n);$('nnN1').value=Math.round(Math.max(20,2*n));plan();W.say('Trains on '+(e?'versions of the earth in your model':'all kinds of geology')+', around your frequency and noise.');
}
function plan(){const n=$('nnPlan');try{const o=settings();n.textContent=o.earths.length+(o.earths.length>1?' earths':' earth')+', built new with every step, on '+cores+(cores>1?' processors.':' processor.');n.classList.remove('skBad')}catch(e){n.textContent=e.message;n.classList.add('skBad')}}

/* Pictures */
const look={scale:1,fields:{}},amp=(f,a,nx,ns,top)=>K.seismic(f,(i,j)=>a[i*ns+j],nx,ns,{level:top});
function picture(id,title,a,v,top,over){const nx=v.nx,ns=v.ns,f=K.plot(id,title,{x:[v.x(0),v.x(nx-1)],y:[v.y(0),v.y(ns-1)],xlabel:v.xlabel,ylabel:v.ylabel,R:8});if(!a){K.message(f,over||'');f.axes();return}amp(f,a,nx,ns,top);
 if(over){const w=Math.max(1,Math.round(f.W)),h=Math.max(1,Math.round(f.H)),im=new ImageData(w,h),cut=over.cut;for(let x=0;x<w;x++)for(let y=0;y<h;y++){const p=over.a[Math.min(nx-1,Math.floor(x*nx/w))*ns+Math.min(ns-1,Math.floor(y*ns/h))],o=4*(y*w+x),q=over.soft?p:p>=cut?1:0;im.data[o]=222;im.data[o+1]=92;im.data[o+2]=30;im.data[o+3]=150*q}const cv=document.createElement('canvas');cv.width=w;cv.height=h;cv.getContext('2d').putImageData(im,0,0);f.c.drawImage(cv,f.L,f.T,f.W,f.H)}f.axes()}
const marked=(y,cut)=>({a:y,cut});
function three(v,a,y,t,task,mode){
 const top=K.strong(a),cut=$('nnCut').value/100;picture('nnIn','Input: '+v.name,a,v,top);
 if(task==='salt'){picture('nnOut','How sure the network is',a,v,top,{a:y,soft:true});picture('nnRest',mode==='truth'?'The true salt':'Salt',mode==='truth'&&!t?null:a,v,top,mode==='truth'?t?marked(t,.5):'The program does not know the rock here.':marked(y,cut));return}
 const u=task==='impedance'?2.6:top;picture('nnOut',ready[task]+(task==='impedance'?': relative impedance':''),y,v,u);
 if(mode==='truth')picture('nnRest','The true answer',t,v,u,t?undefined:task==='clean'?'Only convolution models have a clean twin.':'Not known.');else if(task==='clean')picture('nnRest','What was taken away',a.map((q,i)=>q-y[i]),v,top);else picture('nnRest','Input once more',a,v,top);
}
W.hooks.draw=()=>{
 $('nnText').textContent=W.tab==='use'?words():learn?'The picture is an earth the network never learns from. Left: what it gets. Middle: its answer. Right: the truth.':'Every step builds new earths, shoots them, adds noise and compares the answer of the network with the truth. Nothing leaves this computer.';
 if(W.tab==='use'){if(result)three(result.s,result.s.a,result.y,result.truth,result.task,$('nnShow').value);else{let s=null;try{s=section()}catch{}for(const id of ['nnIn','nnOut','nnRest'])if(id==='nnIn'&&s)picture(id,'Input: '+s.name,s.a,s,K.strong(s.a));else K.message(K.plot(id,id==='nnIn'?'Input':id==='nnOut'?'Output':'Comparison',{x:[0,1],y:[0,1]}),id==='nnOut'?'Press Use the network.':'')}return}
 const l=learn,n=l?.o.steps||$('nnSteps').value||1,f=K.plot('nnLearn',X.tasks[l?.task||$('nnTask').value].unit+' (%)',{x:[0,n],y:[100,0],xlabel:'Steps'});if(l){K.curve(f,l.scores.length,i=>l.scores[i][0],i=>100*l.scores[i][1],K.COLOURS[1],2.5);f.inside(c=>{c.fillStyle=K.COLOURS[1];for(const [x,y] of l.scores){c.beginPath();c.arc(f.X(x),f.Y(100*y),3.5,0,7);c.fill()}});if(l.task==='clean'&&l.before)K.curve(f,2,i=>i*n,()=>100*l.before,K.css('--muted'),1.5,[5,4]);K.names(f,[['On earths it has never seen',K.COLOURS[1]],...(l.task==='clean'?[['Without a network',K.css('--muted')]]:[])])}else K.message(f,'The curve grows here while the network learns.');f.axes();
 const s=l?.show;if(s){const v={name:earthModels.recipes[s.name].name,nx:s.nx,ns:s.ns,x:i=>i+1,y:j=>j,xlabel:'Trace',ylabel:'Sample'};three(v,s.input,l.task==='salt'?s.output.map(q=>1/(1+Math.exp(-q))):s.output,s.answer,l.task,'truth')}else for(const id of ['nnIn','nnOut','nnRest'])K.message(K.plot(id,id==='nnIn'?'Input':id==='nnOut'?'Network':'Truth',{x:[0,1],y:[0,1]}),'');
};
const panelOf=(title,a,s,lo,hi)=>({title,w:s.nx,h:s.ns,get:(i,j)=>a[i*s.ns+j],x:s.x,y:s.y,xlabel:s.xlabel,ylabel:s.ylabel,lo,hi});
function large(){const r=result,top=K.strong(r.s.a),cut=$('nnCut').value/100;studioResults.send('Network: '+r.name,[panelOf(r.s.name,r.s.a,r.s,-top,top),r.task==='salt'?{...panelOf('Salt',r.y,r.s,0,1),color:K.earthy}:panelOf(ready[r.task],r.y,r.s,...(r.task==='clean'?[-top,top]:[-2.6,2.6]))])}

/* Buttons */
function buttons(){const net=chosen(),use=W.tab==='use';$('nnRun').hidden=!use;$('nnLarge').hidden=$('nnEarth').hidden=!use;$('nnAll').hidden=!use||!(D?.c.ny>1)||$('nnFrom').value!=='model';$('nnAll').textContent=all?'Stop':'All lines';$('nnTrain').hidden=use;$('nnStop').hidden=use;$('nnTrain').disabled=training;$('nnStop').disabled=!training;$('nnLarge').disabled=!result;$('nnDrop').disabled=training||!$('nnNet').value.startsWith('own:');$('nnCutRow').hidden=net.task!=='salt';$('nnAbout').textContent=about[net.task]+' '+Math.round(100*net.score)+' % on earths it has never seen.'}
const clear=()=>{job++;worker?.terminate();worker=null;result=null;W.redraw()};
W.click('nnRun',run);W.click('nnTrain',start);W.click('nnStop',()=>{halt=true;W.say('Stopping after this step…')});W.click('nnLarge',large);W.click('nnFit',fit);W.click('nnAll',volume);W.click('nnEarth',()=>{const s=section();W.close();studioSectionEarth.open(s)});
W.click('nnSave',()=>{const n=chosen();download('network-'+n.name.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.json',[JSON.stringify({format:'seismodel-network',version:N.VERSION,name:n.name,task:n.task,coarse:n.coarse,sizes:g.sizes,score:n.score,steps:n.steps,w:n.w})],'application/json')});
const COARSE='Input: loudness [1, 1, blocks across, blocks down]. A block is 2 traces by 8 samples, with 2 more samples above and below. r is its RMS divided by the RMS of the section, and the input is 0.9 ln(r + 0.04) + 1, kept within -2.5 to 2.5. 9 to 20 samples in a wave cycle. Both sizes are multiples of 8. The output is a log-odds of salt in each block.';
W.click('nnOnnx',()=>{const n=chosen();download('network-'+n.name.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.onnx',[netOnnx(g,N.unpack(g,n.w),{name:n.name,mask:n.task==='salt',note:n.coarse?COARSE:'Input: seismic [1, 1, traces, samples], divided by its RMS, 9 to 20 samples in a wave cycle. Traces and samples are multiples of 8.'})],'application/octet-stream');W.say(n.coarse?'The input of this network is the loudness in blocks of 2 traces by 8 samples. The file describes it.':'Divide the seismic by its RMS before the network. Traces and samples must be multiples of 8.')});
W.files('nnLoad','nnFile',async([f])=>{let q;try{q=JSON.parse(await f.text())}catch{}if(q?.format!=='seismodel-network'||!names[q.task]||typeof q.w!=='string')throw Error('This is not a network of this program.');N.unpack(g,q.w);keep(String(q.name||'Loaded').slice(0,60),{task:q.task,coarse:q.coarse===true,w:q.w,score:K.clip(+q.score||0,0,1),steps:+q.steps||0});clear();buttons();W.say('Loaded.')});
W.click('nnDrop',()=>{const k=$('nnNet').value.slice(4);if(!confirm('Delete the network “'+k+'”?'))return;delete own[k];localStorage.setItem(KEY,JSON.stringify(own));list();clear();buttons()});
W.hooks.change=e=>{const id=e.target.id;if(['nnNet','nnFrom','nnPer'].includes(id))clear();if(id==='nnTask'){const k=$('nnTask').value;$('nnN0').value=k==='clean'?15:0;$('nnN1').value=k==='clean'?120:40}if(W.tab==='train')plan();buttons();W.redraw()};W.hooks.input=e=>{if(e.target.id==='nnCut'){judge();W.redraw()}};W.hooks.tab=()=>{buttons();plan();W.redraw()};
W.hooks.open=()=>{list();inputs();if(result?.s.model&&result.s.model!==D?.c)clear();buttons();plan()};
list('ready:clean');
K.report.push({id:'network',name:'Neural network',when:()=>!!result,make(p,add,picture){const r=result;p.heading('Neural network: '+r.name).text('Input: '+r.s.name+'. '+words());const top=K.strong(r.s.a),draw=(title,a,t,over)=>{picture(K.onPaper(900,420,cv=>picture2(cv,title,a,r.s,t,over)),title+'.')};draw('Input',r.s.a,top);if(r.task==='salt')draw('Salt',r.s.a,top,marked(r.y,$('nnCut').value/100));else draw(ready[r.task],r.y,r.task==='clean'?top:2.6)}});
const picture2=(cv,...a)=>picture(cv,...a);
function use(task,go=true){list('ready:'+task);W.open();W.pick('use');clear();buttons();if(go)W.guard(run)()}
return {line,open(){W.open()},choose(v){inputs();$('nnFrom').value=v;$('nnFrom').dispatchEvent(new Event('change',{bubbles:true}))},use,run,volume,words,answer:(task,s,tell)=>answer({task,...netWeights[task]},s,tell),inputs:()=>{inputs();return [...$('nnFrom').options].map(o=>[o.value,o.text])},section:v=>{inputs();$('nnFrom').value=v;return section()},start,get result(){return result},get learn(){return learn},get training(){return training},tasks:names,box:W.box,cycle,library:N,graph:g,onnx:()=>netOnnx(g,N.unpack(g,chosen().w),{mask:chosen().task==='salt'})};
})();

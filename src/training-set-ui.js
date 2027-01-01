/* Training data: many models with their seismic and the true answer for every sample. */
const studioTrainingSet=(()=>{
'use strict';
const box=$('trainingSet'),T=studioTraining,say=(t,bad)=>{$('tdStatus').textContent=t;$('tdStatus').classList.toggle('error',!!bad)},make=(tag,o={},...kids)=>{const n=Object.assign(document.createElement(tag),o);n.append(...kids);return n};
// Files of one model. kind: what the values are. label files need a layered model.
const files={
 clean:['Clean seismic','The same seismic without noise and recording effects'],fault_mask:['Fault mask','1 on a fault, as wide as chosen'],fault_id:['Fault numbers','0 away from faults, otherwise the number of the fault in the metadata'],layer:['Layers','0 water, 1 uppermost layer and so on, 101 and up for rock made by a geological event, in detailed earths 100 plus the number of the rock'],horizons:['Horizons','Number of the layer that starts at this sample, otherwise 0'],relative_age:['Relative age','Layer number plus the fraction of its thickness. Larger is older. In detailed earths 0 marks salt, channels and other bodies without an age'],
 rock_class:['Rock class',T.rockClasses.map((n,i)=>i+' '+n.toLowerCase()).join(', ')],deposit:['Deposits','0, or the number of the deposit in classes.json'],fluid:['Gas, oil or CO₂','1 where a fluid changes the rock'],velocity:['Vp','m/s'],shear:['Vs','m/s'],density:['Density','g/cm³'],impedance:['Acoustic impedance','km/s · g/cm³'],reflectivity:['Reflectivity','Normal-incidence coefficient on the nearest sample'],stacks:['Near, mid, far stacks','Angle stacks 5–15°, 15–25° and 25–35° with the noise of the model']
};
const tasks={
 all:['Many goals: all files',Object.keys(files).filter(k=>k!=='stacks'),'rock_class','classes'],
 rock:['Recognise rock and salt',['rock_class','deposit','clean'],'rock_class','classes'],
 fluid:['Find gas, oil and CO₂',['fluid','stacks','impedance'],'fluid','mask'],
 impedance:['Invert for impedance',['impedance','velocity','shear','density','reflectivity','stacks'],'impedance','values'],
 velocity:['Predict velocity',['velocity','impedance'],'velocity','values'],
 age:['Follow layers: relative age',['relative_age','layer','horizons'],'relative_age','values'],
 denoise:['Remove noise',['clean'],'clean','values'],
 faults:['Find faults',['fault_mask','fault_id'],'fault_mask','mask']
};
const views={none:'None',rock_class:'Rock class',deposit:'Deposits',fluid:'Gas, oil or CO₂',layer:'Layers',relative_age:'Relative age',fault_mask:'Faults',velocity:'Vp',impedance:'Impedance'};
const rockColors=['#9cc3e6','#c9c2b2','#f2c230','#7d8a6a','#4aa5c9','#2b2b2b','#e46fb0','#b3402e','#8a63c9'],rgb=h=>[1,3,5].map(k=>parseInt(h.slice(k,k+2),16));
const E=earthModels,facies=()=>[...geologyHistory.strata.facies,...E.rocks.map((name,i)=>({name:'Earth: '+name.toLowerCase(),color:'#'+studioEarthLibrary.color(i).map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('')}))],on=id=>$(id).checked,has=k=>box.querySelector('[data-file="'+k+'"]').checked,label=k=>k.startsWith('fault:')?T.classes[k.slice(6)]:k.startsWith('earth:')?E.recipes[k.slice(6)].name:k;
// The rocks of a detailed earth in the classes of the labels.
const classOf=E.rocks.map(n=>({Water:0,Sand:2,'Gas sand':2,'Oil sand':2,Shale:3,Siltstone:3,'Hydrate-bearing sediment':3,'Gas cloud':3,Limestone:4,Chalk:4,Marl:4,Dolomite:4,Reef:4,Coal:5,Salt:6,Anhydrite:6,Basalt:7,Intrusion:7,Basement:7,'Volcanic ash':7,'Oceanic crust':7,'Slump deposit':8,'CO2 sand':2,'Glacial till':8,'Dune sand':2,'Frozen ground':8,'Mud breccia':8,'Impact breccia':8,'Impact melt':7,Peat:5,'Karst limestone':4,Granite:7,Slate:7,'Massive sulphide':7,'Brine cavern':6})[n]??1),filled=new Set(['Gas sand','Oil sand','Gas cloud','CO2 sand'].map(n=>E.rocks.indexOf(n)));
// A window of a detailed earth on the survey of the present model, with labels from the generator itself.
async function earth(base,name,o,seed,{line,tick}={}){
 const R=T.random(seed),U=(a,b)=>a+(b-a)*R(),V=o.share,rec=E.recipes[name],deep=base.domain==='Depth',dz=deep?base.dz:10,nz=deep?base.ns:Math.floor(rec.H/dz)+1,wide=(base.nx-1)*base.dx,across=(base.ny-1)*base.dy;
 const size=[base.nx,base.ny,base.dx,base.dy,dz,nz],k=v=>1+2*V*(R()-.5)*2,id=E.idOf(name,{seed:1+Math.floor(R()*99999),structure:+Math.max(.2,Math.min(1.6,k())).toFixed(3),faults:+Math.max(0,Math.min(2,k())).toFixed(3),sand:+Math.max(.1,Math.min(3,k())).toFixed(3),texture:+k().toFixed(3),water:Math.round(Math.min(rec.water||0,.25*(nz-1)*dz)*Math.max(.1,1+V*(2*R()-1))),gas:R()<.8}),at={size,x:Math.round(U(0,Math.max(0,E.L-wide))),y:Math.round(U(.15,.85)*E.W),y0:Math.round(U(0,Math.max(0,E.W-across)))};
 const step=async v=>{if(stop)return false;await tick?.(.6*v);return !stop},grid=await E.make(id,{...at,step});halt();if(!grid)throw Error('Stopped.');delete grid.benchmarkId;grid.name=rec.name;
 const c={...base,seed:seed%2147483647,importGrid:grid,regional:undefined,geoHistory:'',customBodies:[],customFaults:[],structure:'Flat layers',relief:0,fault:0,water:0,overridePreset:false,anisoMode:'None',convertedInterfaces:'',maxDepth:(nz-1)*dz,noise:+U(...o.noise).toFixed(1),earthRecipe:id,earthWindow:{x_m:at.x,y_m:base.ny>1?at.y0:at.y}};
 const z=new Float64Array(c.ns),depths=deep?(()=>{for(let j=0;j<c.ns;j++)z[j]=j*c.dz;return()=>z})():(x,y)=>{const from=(y*grid.nx+x)*grid.nz;let k=0,t=0,s=2000*dz/grid.values[from];for(let j=0;j<c.ns;j++){const a=j*c.dt;while(k<grid.nz-1&&t+s<=a){t+=s;k++;s=2000*dz/grid.values[from+k]}z[j]=Math.min((grid.nz-1)*dz,k*dz+(a-t)/s*dz)}return z};
 const a=await E.truth(id,{...at,ns:c.ns,depths,line:line??null,step:async v=>{await tick?.(.6+.4*v);halt()}});
 return {c,found:{fault:a.fault,layer:a.layer,age:a.age,faults:a.faults,rocks:a.rock,notes:[]}};
}
const rockLabels=f=>{const first=geologyHistory.strata.facies.length+1;return {rock:f.rocks.map(k=>classOf[k]),facies:f.rocks.map(k=>k?first+k:0),fluid:f.rocks.map(k=>filled.has(k)?1:0)}};
let running=false,stop=false,first=0,cards=[],pace=0,stats=null;

/* Settings */
const seedOf=()=>$('tdSeed').value===''?D.c.seed>>>0:num('tdSeed')>>>0;
function read(){
 const g=val('rdGeology'),faults=[...$('rdClasses').querySelectorAll('input:checked')].map(b=>b.value),scenes=[...$('tdScenes').querySelectorAll('input:checked')].map(b=>b.value),earths=[...$('tdEarths').querySelectorAll('input:checked')].map(b=>'earth:'+b.value),o={mode:g,noise:[num('rdNoiseMin'),num('rdNoiseMax')],throw:[num('rdThrowMin'),num('rdThrowMax')],dip:[num('rdDipMin'),num('rdDipMax')],folds:on('rdFolds'),uneven:false,share:num('tdShare')/100,classes:faults.length?faults:['normal']};
 const between=(v,a,b,name)=>{if(!(Number.isFinite(v)&&v>=a&&v<=b))throw Error(name+': enter '+a+' to '+b+'.');};
 if((g==='varied'||g==='both'&&!scenes.length)&&!faults.length)throw Error('Choose at least one structure.');if(g==='scenarios'&&!scenes.length)throw Error('Choose at least one scenario.');if(g==='earths'&&!earths.length)throw Error('Choose at least one earth.');
 between(o.share,0,.8,'Variation (as a share)');if(g!=='current')T.check(o);
 o.list=g==='earths'?earths:g==='every'?[...earths,...scenes,...faults.map(f=>'fault:'+f)]:g==='varied'?faults.map(f=>'fault:'+f):g==='scenarios'?scenes:g==='both'?[...scenes,...faults.map(f=>'fault:'+f)]:[g==='near'?'Variation of my model':'My model'];
 o.count=Math.max(1,Math.min(1000,Math.floor(num('rdCount'))||1));o.vary=on('tdVary')?{freq:[num('tdFreqMin'),num('tdFreqMax')],phase:num('tdPhase'),mix:num('tdMix'),q:num('tdQ'),dead:num('tdDead'),waves:on('tdWaves')}:null;o.kinds=on('tdKinds');o.like=on('tdLike');if(o.like)studioLike.random(1);
 if(o.vary){const v=o.vary;between(v.freq[0],2,200,'Lowest frequency (Hz)');between(v.freq[1],v.freq[0],200,'Highest frequency (Hz)');between(v.phase,0,180,'Phase (°)');between(v.mix,0,100,'Other noise (%)');between(v.q,0,500,'Lowest Q');between(v.dead,0,50,'Dead traces (%)');}
 o.method=val('tdMethod')==='model'?D?.c.modelMethod:val('tdMethod');o.files=Object.keys(files).filter(has);o.width=num('tdWidth');between(o.width,1,15,'Fault mask width');o.scale=val('tdScale');o.patch=Number(val('tdPatch'));o.patches=Math.floor(num('tdPatches'));if(o.patch)between(o.patches,1,500,'Patches per model');o.flip=on('tdFlip');o.format=o.patch&&val('tdFormat')==='segy'?'npy':val('tdFormat');o.depth=!o.patch&&val('tdGrid')==='depth';
 o.shares=['tdTrain','tdValid','tdTest'].map(num);if(!o.shares.every(v=>v>=0)||!(o.shares.reduce((a,b)=>a+b,0)>0))throw Error('Train, validate and test need shares of 0 or more.');o.blind=on('rdBlind')&&g!=='current';o.task=val('tdTask');
 if(o.files.includes('stacks')&&!engineStacks(o.method))throw Error('Angle stacks need another seismic method, such as 1D convolution.');
 if(D&&o.mode==='current'&&anisotropic(D.c)&&!anisoMethods.includes(o.method))throw Error('Your model is anisotropic. This seismic method is isotropic.');
 return o;
}
function sync(){
 const g=val('rdGeology');$('tdEarthBox').hidden=!['earths','every'].includes(g);$('tdEarthCount').textContent=$('tdEarths').querySelectorAll('input:checked').length+' of '+E.ids.length;$('tdSceneBox').hidden=!['scenarios','both','every'].includes(g);$('rdVaried').hidden=!['varied','both','every'].includes(g);box.querySelector('[data-share]').hidden=!['earths','scenarios','both','every','near'].includes(g);$('tdNoise').hidden=g==='current';$('tdVaryBox').hidden=!on('tdVary');for(const n of box.querySelectorAll('[data-patch]'))n.hidden=val('tdPatch')==='0';box.querySelector('[data-whole]').hidden=val('tdPatch')!=='0';$('tdSplit').hidden=g==='current'||on('rdBlind');$('rdBlind').closest('label').hidden=g==='current';
 const n=$('tdScenes').querySelectorAll('input:checked').length;$('tdSceneCount').textContent=n+' of '+$('tdScenes').children.length;$('tdNoScene').textContent=n?'Clear all':'Choose all';const segy=$('tdFormat').querySelector('[value=segy]');segy.disabled=val('tdPatch')!=='0';if(segy.disabled&&val('tdFormat')==='segy')$('tdFormat').value='npy';
 $('rdML').disabled=$('rdPreview').disabled=$('tdFolder').disabled=running;$('rdCancel').hidden=$('tdProgress').hidden=!running;
 try{
  if(!D)throw Error('Generate a model first.');const o=read(),c=D.c,samples=o.patch?o.patches*o.patch**(c.ny>=o.patch?3:2):c.nx*c.ny*c.ns,ints=['fault_mask','fault_id','layer','horizons','rock_class','deposit','fluid'],size=samples*(4+o.files.reduce((s,k)=>s+(k==='stacks'?12:ints.includes(k)&&o.format!=='segy'?2:4),0));
  if(o.patch)T.places(c,o.patch,0,null,1);const t=pace*o.count/1000;$('tdPlan').textContent=o.count+(o.count===1?' model, ':' models, ')+(o.patch?(o.count*o.patches).toLocaleString('en')+' patches, ':'')+studioBytes(size*o.count)+(pace?', '+(t<90?'about '+Math.max(1,Math.round(t))+' s':'about '+Math.round(t/60)+' min'):'')+'. Survey and sampling are those of your model.'+(o.list.length>o.count?' '+o.list.length+' classes are chosen, so not all of them appear.':'');
 }catch(e){$('tdPlan').textContent=e.message}
}
const studioBytes=n=>n<1e6?Math.round(n/1e3)+' kB':n<1e9?(n/1e6).toFixed(n<1e7?1:0)+' MB':(n/1e9).toFixed(1)+' GB';

/* One model */
// The traces of one model, shared out over the processors. The first run gives each worker the geology of its traces, which it keeps.
function crew(c){
 const n=c.nx*c.ny,threads=cpuCount();if(c.modelMethod!=='convolution'||n<64||threads<2||typeof Worker==='undefined')return null;
 const size=Math.max(16,Math.ceil(n/threads/2)),jobs=Math.ceil(n/size),run=++enginePool.run;enginePool.start(threads);
 let sent=!geologyHistory.on(c);
 return {c,async each(kind,args,use){const first=!sent;sent=true;const timer=setInterval(()=>{if(stop)enginePool.cancel(run,Error('Stopped.'))},60);try{await Promise.all(Array.from({length:jobs},async(_,k)=>{const from=k*size,to=Math.min(n,from+size);const own=first?{columns:Array.from({length:to-from},(_,i)=>geologyHistory.column(c,(from+i)%c.nx,Math.floor((from+i)/c.nx)))}:{};use(await enginePool.call(kind,{c,p:null,from,to,...args,...own},Math.floor(k*threads/jobs),()=>{},run),from)}))}finally{clearInterval(timer)}}};
}
const halt=()=>{if(stop)throw Error('Stopped.')};
async function geology(d,o,order,i,opts){
 const seed=seedOf(),own=(Math.imul(seed,0x9e3779b1)+Math.imul(i,7919))>>>0,key=order[i];let c,found;
 if(o.mode==='current')c={...d.c,seed:(seed+i)>>>0};else if(o.mode==='near')c=T.near(d.c,o,own);else if(key.startsWith('earth:'))({c,found}=await earth(d.c,key.slice(6),o,own,opts));else if(key.startsWith('fault:'))({c,found}=await T.varied(d.c,key.slice(6),o,own,opts));else c=T.scene(d.c,key,o,own);
 const plain=c;let survey='';if(o.vary)c=T.recording(c,o.vary,own);if(o.kinds||o.like){const like=o.like?studioLike.random(own):studioDataKinds.random(c,own);survey=like.name;c={...c,...like.set}}c={...c,modelMethod:o.method,nout:1};if(engineNames[o.method]){Object.assign(c,{engineBackend:'CPU',engineDims:'Each inline'});if(['Modelled','Loaded'].includes(c.psfKernel))c.psfKernel='Band-limited';if(val('tdMethod')!=='model'||c.importGrid)c.engineDensity='Model';}if(o.mode!=='current')geologyHistory.share(plain,c);
 const pool=opts.line===undefined?crew(c):null;
 return {c,key,pool,survey,found:found||await T.labels(c,opts)};
}
async function seismic(c,line,tick,pool){
 const n=c.nx*(line===null?c.ny:1),from=(line??0)*c.nx;let a;
 if(engineNames[c.modelMethod]){a=await studioMethodCompare.line(c,line,()=>stop,v=>tick(v));halt();if(!a)throw Error('Stopped.');}
 else if(pool?.c&&line===null){a=new Float32Array(n*c.ns);await pool.each('traces',c===pool.c?{}:{own:c},(r,f)=>a.set(r.data,f*c.ns));await tick(1);}
 else{a=new Float32Array(n*c.ns);for(let t=0;t<n;t+=32){const end=Math.min(n,t+32);a.set(traceBlock(c,from+t,from+end),t*c.ns);await tick(end/n);halt();}}
 if(line===null&&!await lateralProcess(c,a,()=>stop))halt();return a;
}
// The true rock on the samples of the seismic.
async function properties(c,line,tick){
 const n=c.nx*(line===null?c.ny:1),q=Object.fromEntries(['vp','vs','rho','layer','r'].map(k=>[k,new Float32Array(n*c.ns)])),part=line===null?c:{...c,ny:1},one=line===null?null:Object.fromEntries(Object.keys(q).map(k=>[k,new Float32Array(c.nx*c.ny*c.ns)])),y0=line??0;
 for(let i=0;i<n;i++){outputMath.rock(c,i%c.nx,y0+Math.floor(i/c.nx),one||q);if(i%16===0){await tick(i/n);halt();}}
 if(one)for(const k in q)q[k].set(one[k].subarray(y0*part.nx*c.ns,(y0+1)*part.nx*c.ns));
 return {velocity:q.vp,shear:q.vs,density:q.rho,impedance:q.vp.map((v,i)=>v*q.rho[i]/1000),reflectivity:q.r};
}

/* Dataset */
async function work(name,fn){
 if(running||labJobActive)return say('Another calculation is running.',true);if(!D||busy||liveDirty)return say('Wait until the model is up to date.',true);
 running=true;stop=false;labJobBegin(name);sync();let fault;try{await fn(D);}catch(e){fault=e;say(e.message,e.message!=='Stopped.');}finally{running=false;labJobEnd(fault&&(fault.message==='Stopped.'?Error('Calculation cancelled'):fault));sync();}
}
let shown=0;const step=async(v,text)=>{halt();const now=performance.now();if(now-shown<90)return;shown=now;$('tdProgress').value=v;if(text)say(text);await labJobTick(v,text||'Working');};
async function generate(folder){
 await work('Training data',async d=>{
  const o=read(),{c:C}=d,limit=134217728,N=d.arr.length;studioCheckAllocation(N*4*(9+o.files.length)+2*limit,'Training data',[d]);if(o.patch)T.places(C,o.patch,0,null,1);
  const order=T.schedule(o.list,o.count,seedOf()),ids=o.blind?T.names(o.count):null,split=T.splits(o.count,o.shares),rows=[],began=performance.now(),count={rock:new Float64Array(9),fault:0,fluid:0,samples:0,classes:new Map(),deposit:new Float64Array(facies().length+1)};
  const packs={data:{name:o.blind?'answer_key':'training_data',files:[],bytes:0,part:0},test:{name:'blind_test',files:[],bytes:0,part:0}},json=v=>[JSON.stringify(v,null,2)];
  const write=async(pack,name,parts)=>{if(folder){let dir=await folder.getDirectoryHandle(pack.name,{create:true});const path=name.split('/'),last=path.pop();for(const q of path)dir=await dir.getDirectoryHandle(q,{create:true});const f=await (await dir.getFileHandle(last,{create:true})).createWritable();await f.write(new Blob(parts));await f.close();return}const b=await new Blob(parts).arrayBuffer();pack.files.push([name,b]);pack.bytes+=b.byteLength};
  const flush=async pack=>{if(!pack.files.length)return;download(pack.name+'_part_'+String(++pack.part).padStart(2,'0')+'.zip',zipStore(pack.files),'application/zip');pack.files=[];pack.bytes=0;await new Promise(r=>setTimeout(r,400))};
  let made=0,note='';
  try{
   for(let i=0;i<o.count;i++){
    const at=(v,text)=>step((i+v)/o.count,'Model '+(i+1)+' of '+o.count+': '+text),want=k=>o.files.includes(k);await at(0,'geology');
    const {c,key,found,pool,survey:like}=await geology(d,o,order,i,{tick:v=>at(.12*v,'geology')}),arrays=new Map(),dep=found&&(found.rocks?rockLabels(found):await T.deposits(c,{tick:v=>at(.12+.08*v,'rock labels')})),stacks=want('stacks'),share=.6/(1+want('clean')+3*stacks);let t0=.2;const shoot=async(q,text)=>{const a=await seismic(q,null,v=>at(t0+share*v,text),pool);t0+=share;return a};
    const noisy=await shoot(c,'seismic');arrays.set(o.blind?'seismic':'noisy',noisy);if(want('clean'))arrays.set('clean',await shoot(studioCleanConfig(c),'clean seismic'));
    if(stacks)for(const [k,a,b] of [['near',5,15],['mid',15,25],['far',25,35]])arrays.set(k,await shoot({...c,angleStack:'On',angleFrom:a,angleTo:b},k+' stack'));
    if(found){const mask=T.mask(found.fault,c.ns,c.nx,o.width);if(want('fault_mask'))arrays.set('fault_mask',mask);if(want('fault_id'))arrays.set('fault_id',found.fault);if(want('layer'))arrays.set('layer',found.layer);if(want('horizons'))arrays.set('horizons',T.horizons(found.layer,c.ns));if(want('relative_age'))arrays.set('relative_age',found.age);if(want('rock_class'))arrays.set('rock_class',dep.rock);if(want('deposit'))arrays.set('deposit',dep.facies);if(want('fluid'))arrays.set('fluid',dep.fluid);}
    const props=['velocity','shear','density','impedance','reflectivity'].filter(want),deep=[];
    if(props.length&&!o.depth){const p=await properties(c,null,v=>at(.8+.12*v,'rock properties'));for(const k of props)arrays.set(k,p[k]);}
    if(o.depth){for(const k of props)if(k!=='reflectivity')deep.push([k,velocityData(c,k)]);const vd=velocityData(c),m=new Float32Array(vd.arr.length);for(let y=0;y<c.ny;y++)for(let x=0;x<c.nx;x++){const bodies=earthColumn(c,x,y).bodies.filter(b=>!b.history||b.owner?.name);if(bodies.length)for(let j=0;j<vd.c.ns;j++)if(bodies.some(b=>j*vd.c.dz>=b.top&&j*vd.c.dz<b.base))m[(y*c.nx+x)*vd.c.ns+j]=1;}deep.push(['body_mask',{...vd,arr:m}]);}
    await at(.93,'files');
    // One scale for all seismic of a model, so that stacks and clean seismic keep their relation.
    let scale=1;if(o.scale!=='none'){if(o.scale==='std'){let s=0;for(const v of noisy)s+=v*v;scale=Math.sqrt(s/N)||1}else{const s=Float32Array.from({length:Math.min(2e5,N)},(_,k)=>Math.abs(noisy[Math.floor(k*N/Math.min(2e5,N))])).sort();scale=s[Math.floor(.99*(s.length-1))]||1}for(const k of ['seismic','noisy','clean','near','mid','far'])if(arrays.has(k))arrays.set(k,arrays.get(k).map(v=>v/scale))}
    const target=arrays.get(tasks[o.task][2]),focus=o.task==='faults'||o.task==='fluid'?target:o.task==='rock'||o.task==='all'?dep?.rock.map(v=>v>1&&v!==3?1:0):null,places=o.patch?T.places(c,o.patch,o.patches,focus,c.seed+i):null,shape=c.dim==='2D'?[c.nx,c.ns]:[c.ny,c.nx,c.ns];
    const id=o.blind?ids[i]:(o.mode==='current'?'realization_':'model_')+String(i+1).padStart(4,'0'),part=o.blind?'test':o.mode==='current'?'train':split[i],main=[],test=[],secret=new Set(['seismic','near','mid','far']);let sections=c.ny;
    const put=(k,a,sh)=>{const list=o.blind&&secret.has(k)?test:main;if(o.format==='segy')list.push([k+'.sgy',[traceFile({c,arr:a instanceof Float32Array?a:Float32Array.from(a),n:c.nx*c.ny,peak:0},false,'seismic',true)]]);else list.push([k+'.npy',T.npy(sh,a)])};
    for(const [k,a] of arrays)if(places){const q=T.cut(a,c,o.patch,places,o.flip);sections=q.shape.slice(0,-2).reduce((x,y)=>x*y,1);put(k,q.a,q.shape)}else put(k,a,shape);for(const [k,v] of deep)main.push([k+'.npy',numpyParts(v)]);
    const faults=found?.faults.filter(f=>f.samples)||[],survey={id,domain:c.domain,sample_interval:c.domain==='Depth'?c.dz:c.dt,sample_unit:c.domain==='Depth'?'m':'ms',...(like?{looks_like:like}:{}),axes:[...(places?['patch']:[]),...((places?places[0].cube:c.dim!=='2D')?['inline']:[]),'trace','sample'],trace_spacing_m:c.dx,...(c.dim==='2D'?{}:{line_spacing_m:c.dy})};
    const meta={id,class:label(key),split:part,faults,notes:found?found.notes:['An imported grid has no labels.'],survey,amplitude_scale:scale,...(places?{patch_size:o.patch,patches:places.map(q=>({trace:q.x,sample:q.z,inline:q.y,mirrored:o.flip&&q.flip}))}:{}),split_policy:o.mode==='current'?'All models share one geology. Use other models for validation and test.':o.mode==='near'?'Models are variations of one geology. Scores on them say little about other geology.':'Every model has geology of its own. All patches of a model stay in one part.',configuration:{...c,importGrid:undefined,regional:c.regional?regionalManifest(c):undefined}};
    for(const [pack,list,info,file] of [[packs.data,main,meta,'metadata.json'],[packs.test,test,survey,'survey.json']]){if(!list.length)continue;if(o.format==='npz'){const data=[];for(const [n,p] of list)data.push([n,await new Blob(p).arrayBuffer()]);await write(pack,id+'.npz',[...zipStore(data)]);await write(pack,id+'.json',json(info))}else{for(const [n,p] of list)await write(pack,id+'/'+n,p);await write(pack,id+'/'+file,json(info))}}
    rows.push([id,label(key),part,sections,c.seed,c.wave,c.freq,like,c.wavePhase||0,c.noise,faults.length,faults.map(f=>f.type).join(' '),faults.map(f=>f.dip_deg).join(' '),faults.map(f=>f.throw_m).join(' ')]);
    count.samples+=N;count.classes.set(label(key),(count.classes.get(label(key))||0)+1);if(dep)for(let k=0;k<N;k++){count.rock[dep.rock[k]]++;if(dep.facies[k])count.deposit[dep.facies[k]]++;if(dep.fluid[k])count.fluid++;if(found.fault[k])count.fault++}
    note=found?.notes[0]||'';made++;pace=(performance.now()-began)/made;for(const pack of Object.values(packs))if(pack.bytes>limit&&i<o.count-1)await flush(pack);
   }
  }finally{
   if(rows.length){
    const python=pythonFor(o),q=v=>/[,"]/.test(v)?'"'+String(v).replaceAll('"','""')+'"':v;stats={...count,models:made,options:o,rows};
    await write(packs.data,'index.csv',[['id,class,split,sections,seed,wavelet,frequency_hz,looks_like,phase_deg,noise_percent,faults,types,dips_deg,throws_m',...rows.map(r=>r.map(q).join(','))].join('\n')+'\n']);
    await write(packs.data,'README.md',[card(o,C,made)]);await write(packs.data,'recipe.json',[recipe()]);await write(packs.data,'classes.json',json({rock_class:T.rockClasses,deposit:['None',...facies().map(f=>f.name)]}));for(const [n,t] of Object.entries(python))await write(packs.data,n,[t]);
    if(!folder){await flush(packs.data);await flush(packs.test)}table();say((stop?'Stopped. ':'')+made+(made===1?' model':' models')+' saved'+(folder?' in the folder '+folder.name:'')+'. Start with README.md.'+(note?' '+note:''))
   }
  }
 });
}
function pythonFor(o){
 let [, ,target,kind]=tasks[o.task];if(!o.files.includes(target)){const other=Object.values(tasks).slice(1).find(t=>o.files.includes(t[2]));if(!other)return {};[target,kind]=[other[2],other[3]]}if(o.depth&&['velocity','impedance'].includes(target))return {};
 const inputs=o.files.includes('stacks')&&['fluid','impedance'].includes(target)?['near','mid','far']:[o.blind?'seismic':'noisy'],fill={INPUTS:JSON.stringify(inputs),TARGET:target,KIND:kind,CLASSES:JSON.stringify(kind==='classes'?T.rockClasses:[])},put=t=>t.replace(/@([A-Z]+)@/g,(_,k)=>fill[k]);
 return {'load_dataset.py':put(trainingPython.load),...(o.blind?{}:{'train_unet.py':trainingPython.train}),'score.py':trainingPython.score};
}
const percent=(a,b)=>{const v=100*a/Math.max(1,b);return (v>=10?v.toFixed(0):v>=.1?v.toFixed(1):v>0?'<0.1':'0')+'%'};
function card(o,c,made){
 const depth=c.domain==='Depth',N=stats.samples,python=Object.keys(pythonFor(o)),done=n=>stats.rows.filter(r=>r[2]===n).length;
 return ['# Synthetic seismic training data','','Made with SeisModel Studio @@SEIS_VERSION@@. Goal: '+tasks[o.task][0].toLowerCase()+'.','','| | |','|---|---|','| Models | '+made+(o.blind?', blind test':': '+done('train')+' train, '+done('validation')+' validation, '+done('test')+' test')+' |','| Survey | '+c.nx+' traces × '+c.ny+' lines, '+c.dx+' × '+c.dy+' m |','| Samples | '+c.ns+' of '+(depth?c.dz+' m':c.dt+' ms')+' |','| Arrays | '+(o.patch?o.patches+' patches per model, '+o.patch+' in every direction':'Whole surveys, '+(c.dim==='2D'?'[trace, sample]':'[inline, trace, sample]'))+' |','| Seismic | '+(engineNames[o.method]||'1D convolution')+(o.vary?', '+o.vary.freq.join('–')+' Hz, phase ±'+o.vary.phase+'°':', '+c.wave+' '+c.freq+' Hz')+' |','| Amplitudes | '+({none:'As modelled',std:'Divided by the standard deviation of each model',clip:'Divided by the 99th percentile of each model'})[o.scale]+' |','',
 '## Files','','| File | Content |','|---|---|',o.blind?'| `seismic` | In the blind_test files, without labels |':'| `noisy` | Seismic with noise and recording effects |',...o.files.filter(k=>k!=='stacks').map(k=>'| `'+k+'` | '+files[k][0]+'. '+files[k][1]+' |'),...(o.files.includes('stacks')?['| `near`, `mid`, `far` | '+files.stacks[1]+' |']:[]),...(o.depth?['','Rock properties are on the depth grid, not on the samples of the seismic. `body_mask` marks bodies.']:[]),'','Faults, throws, wavelet and all settings of a model are in its JSON file. `recipe.json` holds the settings and the base model: load it in the Training data window to make this dataset again or a larger one.','',
 '## Content','','| Geology | Models |','|---|---|',...[...stats.classes].map(([k,v])=>'| '+k+' | '+v+' |'),'','| Label | Share of samples |','|---|---|',...T.rockClasses.map((n,i)=>[n,stats.rock[i]]).filter(a=>a[1]).map(([n,v])=>'| '+n+' | '+percent(v,N)+' |'),'| On a fault | '+percent(stats.fault,N)+' |','| Gas, oil or CO₂ | '+percent(stats.fluid,N)+' |','',
 ...(python.length?['## Use','','Unpack all parts into one folder.','','```','pip install numpy'+(o.blind?'':' torch')+(o.format==='segy'?' segyio':''),'python load_dataset.py      # what is in the set',...(o.blind?['python score.py             # after your answers are in predictions/<id>.npy']:['python train_unet.py        # a small U-Net as a first result','python score.py             # its score on the test models']),'```','']:[]),
 '## Limits','','The models are geometric, not mechanical or depositional simulations at field scale. '+(engineNames[o.method]?'':'1D convolution has no lateral blur, diffractions or migration effects. ')+'A good score here is not proof of a good result on field data. Test on field data before you draw conclusions.',''].join('\n');
}

/* Recipe */
const controls=()=>[...$('tdForm').querySelectorAll('input[id],select[id]')],recipe=()=>JSON.stringify({application:'SeisModel Studio',version:'@@SEIS_VERSION@@',training_set:1,seed:seedOf(),settings:Object.fromEntries(controls().map(n=>[n.id,n.type==='checkbox'?n.checked:n.value])),files:Object.keys(files).filter(has),scenarios:[...$('tdScenes').querySelectorAll('input:checked')].map(b=>b.value),earths:[...$('tdEarths').querySelectorAll('input:checked')].map(b=>b.value),structures:[...$('rdClasses').querySelectorAll('input:checked')].map(b=>b.value),base_model:JSON.parse(studioProjects.capture())},null,1);
async function load(text){
 let r;try{r=JSON.parse(text)}catch{}if(r?.training_set!==1||typeof r.settings!=='object')throw Error('This is not a recipe of the Training data window.');
 if(r.base_model&&!await studioApplyProject(JSON.stringify(r.base_model),{keep:true}))throw Error($('status').textContent||'The base model of the recipe was not opened.');for(let i=0;i<1200&&(busy||liveDirty||!D);i++)await new Promise(q=>setTimeout(q,50));
 for(const n of controls()){const v=r.settings[n.id];if(v===undefined)continue;if(n.type==='checkbox')n.checked=v===true;else if(n.tagName==='SELECT'){if([...n.options].some(q=>q.value===String(v)))n.value=v}else n.value=String(v)}
 $('tdSeed').value=Number(r.seed)>>>0;for(const [id,list] of [['tdEarths',r.earths],['tdScenes',r.scenarios],['rdClasses',r.structures]])if(Array.isArray(list))for(const b of $(id).querySelectorAll('input'))b.checked=list.includes(b.value);if(Array.isArray(r.files))for(const k in files)box.querySelector('[data-file="'+k+'"]').checked=r.files.includes(k);clear();sync();say('Recipe loaded'+(r.version==='@@SEIS_VERSION@@'?'.':', made with version '+r.version+'. Another version can give small differences.'));
}

/* Examples: the first models of the dataset, one line of each */
function clear(){cards=[];first=0;$('tdCards').replaceChildren(empty);$('rdPreview').textContent='Show examples';$('rdPreviewNote').textContent='';$('tdKey').replaceChildren()}
const empty=$('tdEmpty');
async function examples(){
 await work('Training data examples',async d=>{
  const o=read(),order=T.schedule(o.list,o.count,seedOf()),line=d.c.ny>>1;if(first>=o.count)first=0;const last=Math.min(o.count,first+6),began=performance.now();cards=[];$('tdCards').replaceChildren();
  for(let i=first;i<last;i++){
   const at=v=>step((i-first+v)/(last-first),'Example '+(i+1)+' of '+last);await at(0);const {c,key,found,survey:like}=await geology(d,{...o,mode:o.mode},order,i,{line,tick:v=>at(.3*v)}),dep=found&&(found.rocks?rockLabels(found):await T.deposits(c,{line,tick:v=>at(.3+.1*v)})),a=await seismic(c,line,v=>at(.4+.4*v)),p=await properties(c,line,v=>at(.8+.2*v));
   const top=(s=>s[Math.floor(.985*(s.length-1))]||1)(a.filter((_,k)=>k%7===0).map(Math.abs).sort()),data={i,c,key,a,top,...p,...(found?{fault_mask:T.mask(found.fault,c.ns,c.nx,o.width),layer:found.layer,relative_age:found.age,rock_class:dep.rock,deposit:dep.facies,fluid:dep.fluid}:{})};
   const cv=make('canvas'),use=make('button',{type:'button',textContent:'Open this model'}),marks=found?.faults.filter(f=>f.samples).length||0,noise=Object.entries(T.noises).filter(([k])=>c[k]>0).map(([,n])=>n.toLowerCase());cv.setAttribute('role','img');cv.setAttribute('aria-label',label(key)+', seismic with labels');use.onclick=()=>adopt(data);
   data.el=make('div',{className:'tdCard'},make('h4',{textContent:(i+1)+'. '+label(key)}),make('p',{textContent:c.wave+' '+c.freq+' Hz'+(c.wavePhase?', '+c.wavePhase+'°':'')+(like?', '+like.charAt(0).toLowerCase()+like.slice(1):', noise '+c.noise+'%'+(noise.length?' with '+noise.join(' and '):'')+(c.qFactor?', Q '+c.qFactor:''))+', '+(marks?marks+(marks===1?' fault':' faults'):'no faults')}),make('div',{className:'tdView'},cv),use);data.cv=cv;$('tdCards').append(data.el);cards.push(data);paint(data);
  }
  if(!pace)pace=(performance.now()-began)/(last-first)*Math.max(1,d.c.ny);$('rdPreviewNote').textContent='Models '+(first+1)+' to '+last+' of the dataset'+(d.c.ny>1?', inline '+(d.c.il+line*d.c.step):'')+'.';first=last;$('rdPreview').textContent=last<o.count?'Next examples':'Show examples';key();say('Labels lie exactly on the samples of the seismic. They are never drawn into the files.');
 });
}
const look=studioLook(()=>{if(!running)redraw()});studioDisplays.add('.tdView canvas',{name:cv=>cv.getAttribute('aria-label'),fields:look.fields});
const css=v=>getComputedStyle(box).getPropertyValue(v).trim();
function colorOf(k){
 if(k==='rock_class'){const t=rockColors.map(rgb);return v=>t[v]}if(k==='deposit'){const t=facies().map(f=>rgb(f.color));return v=>v?t[v-1]:null}if(k==='fluid')return v=>v?[240,90,20]:null;if(k==='fault_mask')return v=>v?[225,40,40]:null;if(k==='velocity')return v=>velocityColor(v);
 const l=paletteLUT('viridis'),at=t=>{const q=3*Math.round(255*Math.max(0,Math.min(1,t)));return [l[q],l[q+1],l[q+2]]};if(k==='impedance')return v=>at((v-1.5)/14);if(k==='relative_age')return (v,d)=>v?at((v-1)/((d.oldest??=d.relative_age.reduce((a,b)=>Math.max(a,b),2))-1)):null;if(k==='layer')return v=>v?rgb(['#4c78a8','#f2b134','#6aa84f','#d1605e','#8e6bbf','#59a5a0','#c98b5a'][(v-1)%7]):null;return null;
}
function paint(d){
 const k=val('tdLayer'),{nx,ns}=d.c,v=d[k],col=v&&colorOf(k),al=num('tdAlpha')/100,im=new ImageData(nx,ns),lut=look.lut||paletteLUT('gray'),gray=k!=='none'&&!!col,gain=look.scale;
 for(let x=0;x<nx;x++)for(let j=0;j<ns;j++){const i=x*ns+j,s=Math.max(0,Math.min(255,Math.round(127.5+127.5*gain*d.a[i]/d.top))),b=gray?[s,s,s]:[lut[3*s],lut[3*s+1],lut[3*s+2]],q=col?.(v[i],d),w=k==='fault_mask'||k==='fluid'?Math.min(1,1.5*al):al;im.data.set(q?[0,1,2].map(n=>b[n]*(1-w)+q[n]*w).concat(255):[...b,255],4*(j*nx+x))}
 const off=make('canvas',{width:nx,height:ns}),{ctx:g,w,h}=studioPlotCanvas(d.cv),L=38,B=18,depth=d.c.domain==='Depth',st=depth?d.c.dz:d.c.dt;off.getContext('2d').putImageData(im,0,0);g.clearRect(0,0,w,h);g.imageSmoothingEnabled=nx>w-L;g.drawImage(off,L,2,w-L-2,h-B-2);g.fillStyle=css('--muted');g.font='10.5px '+css('--font');g.textAlign='right';for(const t of studioTicks(0,(ns-1)*st,4))g.fillText(studioShort(t),L-5,Math.max(10,2+t/((ns-1)*st)*(h-B-2)+3));g.textAlign='center';for(const t of studioTicks(0,(nx-1)*d.c.dx/1000,4))if(t)g.fillText(studioShort(t)+' km',Math.min(w-18,L+t*1000/((nx-1)*d.c.dx)*(w-L-2)),h-4);g.textAlign='left';g.fillText(depth?'m':'ms',2,h-4);
}
function key(){
 const k=val('tdLayer'),seen=new Set(),chip=(c,t)=>make('span',{},Object.assign(make('i'),{style:'background:'+c}),t),out=[];for(const d of cards)if(d[k]&&['rock_class','deposit'].includes(k))for(const v of d[k])seen.add(v);
 if(k==='rock_class')for(const v of [...seen].sort((a,b)=>a-b))out.push(chip(rockColors[v],T.rockClasses[v]));else if(k==='deposit')for(const v of [...seen].filter(Boolean).sort((a,b)=>a-b))out.push(chip(facies()[v-1].color,facies()[v-1].name));else if(k==='fluid')out.push(chip('#f05a14','Gas, oil or CO₂'));else if(k==='fault_mask')out.push(chip('#e12828','Fault, '+num('tdWidth')+' traces wide'));else if(k==='relative_age')out.push(chip('#440154','Young'),chip('#fde725','Old'));else if(k==='impedance')out.push(chip('#440154','1.5 km/s · g/cm³'),chip('#fde725','15.5'));else if(k==='velocity')out.push(chip('rgb('+velocityColor(1500).slice(0,3).map(Math.round)+')','1500 m/s'),chip('rgb('+velocityColor(5600).slice(0,3).map(Math.round)+')','5600 m/s'));$('tdKey').replaceChildren(...out);
}
const redraw=()=>{for(const d of cards)paint(d);key()};
// An example becomes the model of the main window.
async function adopt(d){
 if(running)return;if(d.c.importGrid){const g=d.c.importGrid;g.name=label(d.key)+' '+(d.i+1);box.close();$('freq').value=d.c.freq;$('noise').value=d.c.noise;$('modelMethod').value=d.c.modelMethod;$('engineDensity').value='Model';studioUseGrid(g);$('status').textContent=g.name+' of the training set is open.';return}
 const now=JSON.parse(studioProjects.capture()),{c}=d;for(const k in now)if(k in c&&typeof c[k]===typeof now[k]&&!['projectName','modelMethod','nx','ny','ns','dim','processing'].includes(k))now[k]=c[k];Object.assign(now,{objectCounts:undefined,layers:c.layers,overridePreset:true,projectName:label(d.key)+' '+(d.i+1)});
 box.close();if(await studioApplyProject(JSON.stringify(now),{keep:true}))$('status').textContent=label(d.key)+', model '+(d.i+1)+' of the training set, is open.';
}
// What the finished dataset holds.
function table(){
 const t=(name,list,sum,text)=>{const el=make('table',{},make('caption',{textContent:name})),top=Math.max(...list.map(a=>a[1]),1e-9);for(const [n,v] of list)el.append(make('tr',{},make('td',{textContent:n}),make('td',{},Object.assign(make('div'),{style:'width:'+100*v/top+'%'})),make('td',{textContent:text(v,sum)})));return el};
 $('tdStats').hidden=false;$('tdStats').replaceChildren(t('Models of each class',[...stats.classes].sort((a,b)=>b[1]-a[1]),stats.models,v=>v),t('Share of samples',[...T.rockClasses.map((n,i)=>[n,stats.rock[i]]).filter(a=>a[1]).sort((a,b)=>b[1]-a[1]),['On a fault',stats.fault],['Gas, oil or CO₂',stats.fluid]],stats.samples,percent));
}

/* Window */
for(const [k,[name]] of Object.entries(tasks))$('tdTask').add(new Option(name,k));
for(const [k,[name,text]] of Object.entries(files)){const b=make('input',{type:'checkbox',checked:tasks.all[1].includes(k)});b.dataset.file=k;$('tdLabels').append(make('label',{className:'check',title:text},b,name))}
for(const [k,name] of Object.entries(T.classes))$('rdClasses').append(make('label',{className:'check'},make('input',{type:'checkbox',checked:true,value:k}),name));
for(const k of E.ids)$('tdEarths').append(make('label',{className:'check',title:E.recipes[k].text},make('input',{type:'checkbox',checked:true,value:k}),E.recipes[k].name));
for(const k of Object.keys(geologyHistory.scenarios))$('tdScenes').append(make('label',{className:'check'},make('input',{type:'checkbox',checked:true,value:k}),k));
for(const [k,name] of Object.entries(views))$('tdLayer').add(new Option(name,k));$('tdLayer').value='rock_class';
$('tdTask').onchange=()=>{const t=tasks[val('tdTask')];for(const k in files)box.querySelector('[data-file="'+k+'"]').checked=t[1].includes(k);if(views[t[2]])$('tdLayer').value=t[2];redraw()};
$('tdNoScene').onclick=()=>{const all=$('tdScenes').querySelectorAll('input'),any=[...all].some(b=>b.checked);for(const b of all)b.checked=!any;clear();sync()};
$('rdML').onclick=e=>{e?.preventDefault();return generate()};$('tdForm').onsubmit=e=>e.preventDefault();$('rdPreview').onclick=()=>examples();$('rdCancel').onclick=()=>{stop=true};$('tdClose').onclick=()=>box.close();
$('tdFolder').hidden=!window.showDirectoryPicker;$('tdFolder').onclick=async()=>{let f;try{f=await showDirectoryPicker({mode:'readwrite'})}catch(e){if(e.name!=='AbortError')say(e.message,true);return}return generate(f)};
$('tdRecipe').onclick=()=>D?download('recipe.json',[recipe()],'application/json'):say('Generate a model first.',true);$('tdLoad').onclick=()=>$('tdFile').click();$('tdFile').onchange=async()=>{const f=$('tdFile').files[0];$('tdFile').value='';if(!f||running)return;try{if(f.size>2e8)throw Error('This file is too large for a recipe.');await load(await f.text())}catch(e){say(e.message,true)}};
for(const t of ['input','change'])box.addEventListener(t,e=>{e.stopPropagation();if(e.target.id==='tdLayer'||e.target.id==='tdAlpha')return redraw();if($('tdForm').contains(e.target)&&t==='change'){pace=0;if(cards.length&&!running&&!['tdTask','rdCount','tdScale','tdPatch','tdPatches','tdFlip','tdFormat','tdGrid','tdTrain','tdValid','tdTest','rdBlind'].includes(e.target.id)&&!e.target.dataset.file)clear();sync()}});
box.addEventListener('close',()=>{stop=true});document.addEventListener('seismodel-generated',()=>{if(!running){clear();if(box.open)sync()}});new ResizeObserver(()=>{if(box.open&&cards.length&&!running)redraw()}).observe($('tdCards'));
function now(){if(!box.open||cards.length)return;const P=studioFirst;if(!P.seismic($('tdNowIn'),{title:'What a network sees'}))P.wait($('tdNowIn'),'Seismic','Wait until the model is up to date.');if(!P.earth($('tdNowOut'),{title:'What it must find'}))P.wait($('tdNowOut'),'Earth','')}
new ResizeObserver(now).observe($('tdNowIn'));document.addEventListener('studio-draw',now);
return {open(){if(!box.open)box.showModal();if(cards.length&&!running)redraw();now();sync();say(D?'':'Generate a model first.')},generate,examples,load,recipe,adopt,get cards(){return cards},get stats(){return stats},get running(){return running}};
})();
window.studioTrainingSet=studioTrainingSet;

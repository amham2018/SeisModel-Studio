// Labelled training data: fault, layer and age labels on the seismic grid, and random faulted models.
const studioTraining=(()=>{
 const rad=Math.PI/180;
 const classes={normal:'Normal',reverse:'Reverse',thrust:'Thrust',listric:'Listric','positive flower':'Positive flower','negative flower':'Negative flower','horst and graben':'Horst and graben','tectonic inversion':'Tectonic inversion',polygonal:'Polygonal',unfaulted:'No faults'};
 const random=seed=>{let s=seed>>>0;return()=>{s=s+0x6d2b79f5>>>0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};};
 // Signed 16-bit NumPy file with the same axes as the seismic files.
 function labelParts(c,a){
  const shape=c.dim==='2D'?[c.nx,c.ns]:[c.ny,c.nx,c.ns],dict="{'descr': '<i2', 'fortran_order': False, 'shape': ("+shape.join(', ')+"), }",head=new TextEncoder().encode(dict+' '.repeat((64-(10+dict.length+1)%64)%64)+'\n'),start=new Uint8Array(10);
  start.set([147,78,85,77,80,89,1,0]);new DataView(start.buffer).setUint16(8,head.length,true);return [start,head,a];
 }
 // Depth below the sea surface of every seismic sample of a trace.
 function sampleDepths(c,col,out){
  if(c.domain==='Depth'){for(let j=0;j<c.ns;j++)out[j]=j*c.dz;return;}
  const step=Math.min(5,c.dz>0?c.dz:5);let z=0,t=0,dt=0;
  for(let j=0;j<c.ns;j++){const at=j*c.dt;while(t<at){const v=z+step<=c.water?1500:earthProperty('velocity',c,col,z+step/2);dt=2000*step/v;t+=dt;z+=step;}out[j]=dt?z-(t-at)/dt*step:0;}
 }
 // Faults drawn by the user act on the layers after the preset. The youngest is undone first.
 const drawn=c=>c.importGrid?[]:(c.customFaults||[]).filter(f=>f.throw).reverse();
 const presetFaults=c=>!c.regional&&!c.importGrid&&!!(c.fault||detailed[c.structure]?.fault)&&!['Flat layers','Dipping layers','Channel','Dome'].includes(c.structure);
 // Labels of all inlines, or of one inline. A sample is on a fault when the next sample lies in another block.
 async function labels(c,{line=null,tick=null}={}){
  if(c.importGrid)return null;
  const history=geologyHistory.on(c),own=drawn(c),faults=[...(history?geologyHistory.faults(c):[]),...own.map((f,i)=>({event:f.name||'Fault '+(own.length-i),type:f.throw>0?'normal':f.dip<=30?'thrust':'reverse',dip:f.dip,throw:f.throw,az:((f.strike+90)%360+360)%360}))];
  const m=faults.length,events=m-own.length,{nx,ns}=c,rows=line===null?c.ny:1,size=nx*ns,fault=new Int16Array(rows*size),layer=new Int16Array(rows*size),age=new Float32Array(rows*size),count=new Float64Array(m);
  const z=new Float64Array(ns),part=new Int16Array(events),o={},above=c.regional?0:c.water;
  const fill=async(y,sides,out)=>{
   for(let x=0;x<nx;x++){
    const col=earthColumn(c,x,y);sampleDepths(c,col,z);const sea=col.water??c.water;
    for(let j=0;j<ns;j++){
     const s=(x*ns+j)*m,i=out+x*ns+j;if(m)sides.fill(0,s,s+m);if(z[j]<sea)continue;
     let px=x*c.dx,py=y*c.dy,q=z[j]-above,alive=true;
     if(history){geologyHistory.label(c,x,y,z[j]-c.water,part,o);sides.set(part,s);layer[i]=o.layer;age[i]=o.age;alive=o.k!==-2;px=o.x;py=o.y;q=o.z;}
     else{let k=0;const b=col.bounds;while(k<b.length&&b[k]<=z[j])k++;const top=k?b[k-1]:sea,base=k<b.length?b[k]:top+(b.at(-1)-sea)/b.length;layer[i]=k+1;age[i]=k+1+Math.max(0,Math.min(.999,(z[j]-top)/Math.max(1,base-top)));}
     if(alive)for(let n=0;n<own.length;n++){const f=own[n],hanging=faultDistance(f,px,py,q-Math.max(0,f.throw)*(f.width>0?.5:1))>0;sides[s+events+n]=hanging?1:-1;if(hanging)q-=f.throw;}
    }
    if(tick&&x%16===0)await tick((y-(line??0)+x/nx)/rows);
   }
  };
  let now=new Int16Array(size*m),next=line===null&&rows>1?new Int16Array(size*m):null;
  await fill(line??0,now,0);
  for(let r=0;r<rows;r++){
   const down=next&&r<rows-1;if(down)await fill(r+1,next,(r+1)*size);
   if(m)for(let x=0;x<nx;x++)for(let j=0;j<ns;j++){const i=x*ns+j,s=i*m;for(let f=0;f<m;f++){const a=now[s+f];if(!a)continue;let b;if(j<ns-1&&(b=now[s+m+f])&&b!==a||x<nx-1&&(b=now[s+ns*m+f])&&b!==a||down&&(b=next[s+f])&&b!==a){fault[r*size+i]=f+1;count[f]++;break;}}}
   if(down)[now,next]=[next,now];
  }
  return {fault,layer,age,faults:faults.map((f,i)=>({id:i+1,name:f.event,type:f.type,dip_deg:+(+f.dip).toFixed(1),dip_direction_deg_from_inline:Math.round(f.az),throw_m:+(+f.throw).toFixed(1),...(f.upper===undefined?{}:{upper_throw_m:+f.upper.toFixed(1)}),samples:count[i]})),notes:presetFaults(c)?['The preset "'+c.structure+'" can contain built-in faults. They are not in the fault labels.']:[]};
 }
 // Random geology for one class. The survey, wavelet, sampling and effects stay as in the base configuration.
 function check(o){
  const bad=(a,b,low,high,name)=>{if(!(Number.isFinite(a)&&Number.isFinite(b)&&a>=low&&b<=high&&a<=b))throw Error(name+': enter a range from '+low+' to '+high+'.');};
  if(!o.classes.length)throw Error('Choose at least one fault type.');
  bad(...o.throw,.5,20,'Throw (% of depth)');bad(...o.dip,35,85,'Dip (°)');bad(...o.noise,0,100,'Random noise (%)');return o;
 }
 // Folds, the faults of one class and a cover, for a line of length L and a section of height H.
 function events(c,type,o,R,L,H){
  const U=(a,b)=>a+(b-a)*R(),I=(a,b)=>Math.floor(U(a,b+1)),yes=p=>R()<p;
  const list=[],add=(t,p)=>list.push(geologyHistory.create(t,c,{...p,...('seed' in p||!geologyHistory.types[t].fields.some(f=>f.key==='seed')?{}:{seed:I(0,9999)})})),wide=c.ny>1,turn=()=>{const a=U(-35,35);return wide?a:0;};
  add('layering',{contrast:+U(-14,-4).toFixed(1),sand:Math.round(U(25,65))});
  if(o.folds){
   if(yes(.6)||o.uneven)add('relief',{amp:Math.round(U(.004,.018)*H),length:Math.round(U(.12,.4)*L)});
   if(yes(.4))add('tilt',{dip:+U(-5,5).toFixed(1),az:Math.round(turn())});
   if(yes(.4))add('fold',{length:Math.round(U(.45,1.3)*L),amp:Math.round(U(.008,.03)*H),x:Math.round(U(10,90)),az:Math.round(turn())});
   if(yes(.25))add('dome',{x:Math.round(U(20,80)),height:Math.round(U(-.05,.07)*H),rx:Math.round(U(.12,.3)*L)});
  }
  const size=()=>U(...o.throw)/100*H,side=()=>yes(.5)?0:180,at=(mid,az,run)=>+Math.max(-50,Math.min(150,mid-(az?-1:1)*100*run/L)).toFixed(1);
  // A planar fault crosses the middle of the section at a chosen place.
  const planar=(sign,mid)=>{const az=side(),dip=Math.round(U(...o.dip)),t=size();add('fault',{x:at(mid,az,H/2/Math.tan(dip*rad)),az:Math.round(az+turn()),dip,slip:Math.round(sign*t/Math.sin(dip*rad)),drag:yes(.35)?Math.round(U(.02,.08)*L):0});};
  if(type==='normal'||type==='reverse'){const s=type==='normal'?1:-1;if(yes(.35)){planar(s,U(25,42));planar(s,U(58,75));}else planar(s,U(35,65));}
  else if(type==='thrust'){const dip=Math.round(U(15,30)),t=Math.tan(dip*rad),rise=Math.min(U(.35,.55)*H,.7*L*t),base_=U(.65,.85)*H,run=rise/t,az=side();add('thrust',{x:+(50+(az?1:-1)*50*run/L+U(-8,8)).toFixed(1),az:Math.round(az+turn()),base:Math.round(base_),top:Math.round(base_-rise),dip,slip:Math.round(Math.min(.8*run,size()/Math.sin(dip*rad)))});}
  else if(type==='listric'){const az=side(),mid=U(30,50),dip=Math.round(U(...o.dip)),deep=Math.round(U(.5,.85)*H);add('listric',{x:Math.round(az?100-mid:mid),az:Math.round(az+turn()),dip,base:deep,slip:Math.round(-deep/Math.tan(dip*rad)*Math.log(1-Math.min(.6,size()/deep)))});}
  else if(type==='positive flower'||type==='negative flower')add('flower',{x:Math.round(U(38,62)),az:Math.round(turn()),throw:Math.round((type[0]==='p'?1:-1)*size()),width:Math.round(Math.min(.6*L,U(.6,1.5)*H)),base:Math.round(U(.65,.95)*H),count:I(2,4),lateral:wide?Math.round((yes(.5)?1:-1)*U(.01,.05)*L):0});
  else if(type==='horst and graben'){const count=I(3,5),space=U(.6,.8)*L/count,dip=Math.round(U(...o.dip)),t=size(),[low,high]=o.throw.map(v=>v/100*H);add('blocks',{style:'Horst and graben',x:+(50-50*(count-1)*space/L).toFixed(1),az:Math.round(turn()),count,space:Math.round(space),dip,slip:Math.round(t/Math.sin(dip*rad)),vary:Math.floor(100*Math.min(.5,high/t-1,1-low/t))});}
  else if(type==='tectonic inversion'){const az=side(),dip=Math.round(U(...o.dip)),S=Math.sin(dip*rad),deep=size(),back=size(),mid=U(38,60);add('inversion',{x:at(mid,az,H/2/Math.tan(dip*rad)),az:Math.round(az+turn()),dip,slip:Math.round((deep+back)/S),back:Math.round(back/S),top:Math.round(U(.3,.42)*H),thick:Math.round(U(.2,.32)*H),tip:Math.round(U(.12,.24)*H),fold:Math.round(U(.05,.12)*L),reach:Math.round(U(.25,.5)*L)});}
  else if(type==='polygonal'){const top=U(.12,.4)*H;add('polygonal',{top:Math.round(top),base:Math.round(top+U(.15,.3)*H),cell:Math.round(Math.max(6*c.dx,U(.03,.07)*L)),throw:Math.max(2,Math.round(U(.006,.016)*H))});}
  if(o.folds&&yes(.25))add('unconformity',{depth:Math.round(U(.06,type==='polygonal'?.1:.18)*H),relief:Math.round(U(0,.02)*H),dip:+U(-1.5,1.5).toFixed(1)});
  return list;
 }
 // Events have a random stream of their own, so the same seed gives the same structure on another survey.
 const stream=seed=>random(seed^0x3c6ef372);
 function draw(base,type,o,seed){
  const R=random(seed),U=(a,b)=>a+(b-a)*R(),I=(a,b)=>Math.floor(U(a,b+1)),water=Math.max(0,Number(base.water)||0);
  const L=(base.nx-1)*base.dx,depthDomain=base.domain==='Depth',usable=depthDomain?(base.ns-1)*base.dz-water:Math.min(8000,1.6*L,.85*((base.ns-1)*base.dt-2000*water/1500)*1.4);
  if(base.nx<16)throw Error('Random models need at least 16 traces along the inline.');
  if(!(usable>=200))throw Error('Random models need at least 200 m of sediment. Record longer or reduce the water depth.');
  const H=usable*(depthDomain?.97:1),n=I(8,22),w=Array.from({length:n},()=>U(.35,1.65)),sum=w.reduce((a,b)=>a+b,0),slow=U(1650,2300),gain=U(1500,3000);let z=0;
  const layers=w.map(a=>{z+=a/sum*H;const vp=Math.round(Math.max(1500,Math.min(6200,slow+gain*z/Math.max(H,2500)*Math.min(1,H/2500)+U(-330,330)))),rho=+(.31*vp**.25*U(.96,1.04)).toFixed(3);return [Math.round(z),vp,rho,Math.round(vp/U(1.7,2.4))];});
  const c={...base,seed:seed%2147483647,structure:'Flat layers',water,relief:0,fault:0,layers,customFaults:[],customBodies:[],regional:undefined,importGrid:undefined,anisoMode:'None',convertedInterfaces:'',noise:+U(...o.noise).toFixed(1)};
  c.maxDepth=depthDomain?(base.ns-1)*base.dz:Math.ceil((water+1.15*usable)/(base.dz||5))*(base.dz||5);
  c.geoHistory=JSON.stringify(events(c,type,o,stream(seed),L,H));return c;
 }
 // Classes in equal numbers: every block holds each class once, in random order. A longer list starts like a shorter one.
 function schedule(list,count,seed){const out=[];for(let b=0;out.length<count;b++){const R=random((seed^0x5bd1e995)+Math.imul(b,0x9e3779b1)),a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[a[i],a[j]]=[a[j],a[i]];}out.push(...a);}return out.slice(0,count);}
 // Random names that tell nothing about the model.
 function names(count){const set=new Set(),letters='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';while(set.size<count)set.add('S_'+Array.from(crypto.getRandomValues(new Uint8Array(7)),v=>letters[v%32]).join(''));return [...set];}
 // A drawn model whose faults cross the section. Rare misses are drawn again.
 async function varied(base,type,o,seed,opts){
  for(let n=0;n<8;n++){const c=draw(base,type,o,(seed+Math.imul(n,0x9e3779b1))>>>0),found=await labels(c,opts),seen=found.faults.reduce((a,f)=>a+f.samples,0);if(type==='unfaulted'||seen>=.15*c.ns)return {c,found};}
  throw Error('No '+type+' model fits this survey. Widen the survey or change the ranges.');
 }
 // NumPy file of any shape, float32 or int16.
 function npy(shape,a){
  const dict="{'descr': '"+(a instanceof Int16Array?'<i2':'<f4')+"', 'fortran_order': False, 'shape': ("+shape.join(', ')+(shape.length<2?',':'')+"), }",head=new TextEncoder().encode(dict+' '.repeat((64-(10+dict.length+1)%64)%64)+'\n'),start=new Uint8Array(10);
  start.set([147,78,85,77,80,89,1,0]);new DataView(start.buffer).setUint16(8,head.length,true);return [start,head,a];
 }
 // ── Rock labels ──
 const rockClasses=['Water','Layered beds','Sand','Mud','Carbonate','Coal','Salt','Igneous rock or basement','Channel, delta or other body'],fluidTypes=['fluid','state','plume','leak'];
 const bodyClass={diapir:6,pillow:6,minibasins:6,sheet:6,sills:7,dykes:7,sdr:7,volcano:7,laccolith:7,layeredbody:7,kimberlite:7,basement:7,platform:4,reefs:4,injectites:2,unconformity:1,markers:1};
 const depositClass=(a)=>{const f=geologyHistory.strata.facies[a.facies];return f.name==='Coal'?5:['Rock salt','Gypsum'].includes(f.name)?6:f.lime?4:a.clay<=.4?2:3;};
 // The reservoir model brings rock and fluid: without its fluid the rock stays.
 const wetted=e=>e.type==='property'?{...e,p:{...e.p,fluid:'None'}}:e;
 // Rock class, deposit (1 = first of the list of deposits) and fluid of every sample. Fluids are found against the same rock without its fluid events.
 async function deposits(c,{line=null,tick=null}={}){
  if(c.importGrid)return null;
  const rows=line===null?c.ny:1,{nx,ns}=c,N=rows*nx*ns,rock=new Int16Array(N),facies=new Int16Array(N),fluid=new Int16Array(N),z=new Float64Array(ns),on=geologyHistory.on(c),types=new Map();let dry=null;
  if(on){const list=JSON.parse(c.geoHistory);for(const e of geologyHistory.read(c))types.set(e.name,e.type);if(list.some(e=>e.on!==false&&(fluidTypes.includes(e.type)||e.type==='property'&&e.p.fluid!=='None')))dry={...c,geoHistory:JSON.stringify(list.filter(e=>!fluidTypes.includes(e.type)).map(wetted))};}
  for(let r=0;r<rows;r++)for(let x=0;x<nx;x++){
   const y=r+(line??0),col=earthColumn(c,x,y),sea=col.water??c.water,own=on?geologyHistory.column(c,x,y):null,base=dry&&geologyHistory.on(dry)?geologyHistory.column(dry,x,y):null;sampleDepths(c,col,z);
   for(let j=0;j<ns;j++){
    if(z[j]<sea)continue;const i=(r*nx+x)*ns+j;rock[i]=1;
    if(own){const a=geologyHistory.material(own,z[j]);if(a.facies>=0){facies[i]=a.facies+1;rock[i]=depositClass(a);}else if(a.k===-2)rock[i]=bodyClass[types.get(a.name)]||8;if(base){const b=geologyHistory.material(base,z[j]);if(Math.abs(a.v-b.v)>.5||Math.abs(a.r-b.r)>1e-4)fluid[i]=1;}}
    else if(col.bodies.some(b=>z[j]>=b.top&&z[j]<b.base))rock[i]=8;
   }
   if(tick&&x%16===0)await tick((r+x/nx)/rows);
  }
  return {rock,facies,fluid};
 }
 // Layer boundaries: the number of the layer below, on its first sample.
 function horizons(layer,ns){const out=new Int16Array(layer.length);for(let i=0;i<layer.length;i++)if(i%ns&&layer[i]!==layer[i-1]&&layer[i]<100&&layer[i])out[i]=layer[i];return out;}
 // Faults as a mask that is width traces wide.
 function mask(fault,ns,nx,width){const out=new Int16Array(fault.length),h=width-1>>1,size=nx*ns;for(let i=0;i<fault.length;i++)if(fault[i]){const o=Math.floor(i/size)*size,x=Math.floor((i-o)/ns),j=i%ns;for(let q=Math.max(0,x-h);q<=Math.min(nx-1,x+width-1-h);q++)out[o+q*ns+j]=1;}return out;}
 // ── Geology that varies ──
 const layersOf=(base,o,seed)=>draw(base,'unfaulted',o,seed);
 // Numbers of every event change by up to share. Fluids keep their place in the trap, and choices stay.
 function jitter(c,list,share,R){
  const {types}=geologyHistory,U=()=>2*R()-1,fixed=new Set(['layer','last','on']);
  return list.map(e=>{const p={...e.p};if(fluidTypes.includes(e.type)||e.data)return e;for(const f of types[e.type].fields){const v=p[f.key];if(f.options||typeof v!=='number'||fixed.has(f.key))continue;let w;if(f.key==='seed')w=Math.floor(R()*9999);else if(f.key==='x'||f.key==='y')w=v+60*share*U();else if(f.key==='az')w=c.ny>1?v+90*share*U():v;else if(['vp','rho','vs'].includes(f.key))w=v*(1+.2*share*U());else w=v*(1+share*U());
    w=Math.max(f.low,Math.min(f.high,w));p[f.key]=Number.isInteger(v)&&f.key!=='rho'?Math.round(w):+w.toPrecision(5);}return {...e,p};});
 }
 function tried(c,list,share,R){for(let n=0;n<8;n++){const text=JSON.stringify(jitter(c,list,share/(1+n>>1||1),R)),q={...c,geoHistory:text};try{geologyHistory.model(q);geologyHistory.column(q,c.nx>>1,c.ny>>1);return q;}catch{}}return {...c,geoHistory:JSON.stringify(list)};}
 // A geological scenario on random layers.
 function scene(base,name,o,seed){const c=layersOf(base,o,seed);return tried(c,geologyHistory.scenario(name,c),o.share,stream(seed^0x51ed27));}
 // The model on screen with other thicknesses, velocities and events.
 function near(base,o,seed){
  if(base.importGrid||base.regional)throw Error('Variations need a layered model. Imported grids and regional models have fixed geology.');
  const R=random(seed),U=()=>2*R()-1;let z=0,last=0;const layers=base.layers.map(a=>{z+=(a[0]-last)*(1+o.share*U());last=a[0];const k=1+o.share/4*U(),vp=Math.round(Math.max(1500,a[1]*k));return [+z.toFixed(1),vp,+(a[2]*(1+o.share/12*U())).toFixed(3),...(a.length>3?[a[3]?Math.round(Math.min(a[3]*k,.8*vp)):a[3]]:[])];}),end=base.layers.at(-1)[0]/z;for(const a of layers)a[0]=+(a[0]*end).toFixed(1);
  const c={...base,seed:seed%2147483647,layers,relief:base.relief*(1+o.share*U()),fault:base.fault*(1+o.share*U()),noise:+(o.noise[0]+(o.noise[1]-o.noise[0])*R()).toFixed(1),customBodies:(base.customBodies||[]).map(b=>({...b})),customFaults:(base.customFaults||[]).map(f=>({...f,throw:f.throw*(1+o.share*U()),...(Number.isFinite(f.x)?{x:f.x+.2*o.share*(base.nx-1)*base.dx*U()}:{})}))};
  return geologyHistory.on(c)?tried(c,JSON.parse(c.geoHistory),o.share,stream(seed)):c;
 }
 // ── Recording that varies ──
 const waves=['Ricker','Ormsby','Butterworth','Gaussian derivative','Klauder'],noises={bandNoise:'Band-limited',swellNoise:'Swell',humNoise:'Power line',groundRoll:'Ground roll',interferenceNoise:'Seismic interference',scatterNoise:'Scattered',machineNoise:'Machinery'};
 function recording(c,o,seed){
  const R=random(seed^0x2f6b1d),U=(a,b)=>a+(b-a)*R(),q={...c},f=+U(...o.freq).toFixed(1);if(o.waves&&c.wave!=='Custom')q.wave=waves[Math.floor(R()*waves.length)];
  Object.assign(q,{freq:f});const k=(name,v)=>{q[name]=+v.toFixed(2);};
  if(c.wave==='Ormsby'&&!o.waves){const s=f/((c.f2+c.f3)/2);for(const n of ['f1','f2','f3','f4'])k(n,c[n]*s);}else{k('f1',.25*f);k('f2',.5*f);k('f3',1.5*f);k('f4',2.1*f);}
  k('bandLow',.4*f);k('bandHigh',1.6*f);k('sweepLow',.4*f);k('sweepHigh',1.6*f);q.wavePhase=Math.round((c.wavePhase||0)+U(-o.phase,o.phase));
  if(o.mix>0){const list=Object.keys(noises);for(const n of list)q[n]=0;for(let i=0,n=1+Math.floor(R()*2);i<n;i++)q[list[Math.floor(R()*list.length)]]=+U(.2*o.mix,o.mix).toFixed(1);}
  if(o.q>0)q.qFactor=R()<.5?Math.round(U(o.q,4*o.q)):0;if(o.dead>0)q.deadTraces=+U(0,o.dead).toFixed(1);return q;
 }
 // ── Patches ──
 // Places of patches: every second one is centred on the target when there is any.
 function places(c,size,count,target,seed){
  const R=random(seed^0x77e1a3),cube=c.ny>=size,I=n=>Math.floor(R()*(n+1)),hits=[];if(c.nx<size||c.ns<size)throw Error('Patches of '+size+' need at least '+size+' traces and samples. This survey has '+c.nx+' traces and '+c.ns+' samples.');
  if(target){const jump=Math.max(1,Math.floor(target.length/2e6));for(let i=0;i<target.length;i+=jump)if(target[i])hits.push(i);}
  return Array.from({length:count},(_,n)=>{let y=cube?I(c.ny-size):I(c.ny-1),x=I(c.nx-size),z=I(c.ns-size);if(n%2===0&&hits.length){const i=hits[Math.floor(R()*hits.length)],t=Math.floor(i/c.ns),px=t%c.nx,py=Math.floor(t/c.nx),near=(p,n)=>Math.max(0,Math.min(n-size,p-Math.floor(size*(.25+.5*R()))));x=near(px,c.nx);z=near(i%c.ns,c.ns);y=cube?near(py,c.ny):py;}return {x,y,z,flip:R()<.5,cube};});
 }
 function cut(a,c,size,list,flips){
  const cube=list[0].cube,rows=cube?size:1,out=new a.constructor(list.length*rows*size*size);let p=0;
  for(const q of list)for(let r=0;r<rows;r++)for(let x=0;x<size;x++){const s=flips&&q.flip?size-1-x:x,o=((q.y+r)*c.nx+q.x+s)*c.ns+q.z;out.set(a.subarray(o,o+size),p);p+=size;}
  return {a:out,shape:cube?[list.length,size,size,size]:[list.length,size,size]};
 }
 // Train, validation and test: the next model goes to the part that is furthest behind its share.
 function splits(count,shares){const names=['train','validation','test'],sum=shares.reduce((a,b)=>a+b,0),got=[0,0,0];return Array.from({length:count},(_,i)=>{let k=0,best=-1;shares.forEach((s,n)=>{const d=s/sum*(i+1)-got[n];if(s>0&&d>best+1e-9){best=d;k=n;}});got[k]++;return names[k];});}
 return {classes,random,events,stream,labels,labelParts,draw,check,schedule,names,varied,npy,rockClasses,deposits,horizons,mask,scene,near,recording,waves,noises,places,cut,splits};
})();

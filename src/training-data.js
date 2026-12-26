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
 // Classes in equal numbers, in random order.
 function schedule(list,count,seed){const R=random(seed^0x5bd1e995),out=Array.from({length:count},(_,i)=>list[i%list.length]);for(let i=count-1;i>0;i--){const j=Math.floor(R()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;}
 // Random names that tell nothing about the model.
 function names(count){const set=new Set(),letters='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';while(set.size<count)set.add('S_'+Array.from(crypto.getRandomValues(new Uint8Array(7)),v=>letters[v%32]).join(''));return [...set];}
 // A drawn model whose faults cross the section. Rare misses are drawn again.
 async function varied(base,type,o,seed,opts){
  for(let n=0;n<8;n++){const c=draw(base,type,o,(seed+Math.imul(n,0x9e3779b1))>>>0),found=await labels(c,opts),seen=found.faults.reduce((a,f)=>a+f.samples,0);if(type==='unfaulted'||seen>=.15*c.ns)return {c,found};}
  throw Error('No '+type+' model fits this survey. Widen the survey or change the ranges.');
 }
 return {classes,random,events,stream,labels,labelParts,draw,check,schedule,names,varied};
})();

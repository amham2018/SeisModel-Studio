(()=>{
'use strict';
const dialog=$('surveyDesigner'), profiles=$('planProfiles'), status=$('planStatus');
const open=document.createElement('button');
open.id='planOpen';
open.type='button';
open.textContent='Survey designer…';
open.setAttribute('aria-haspopup','dialog');
$('step0').querySelector('.grid').before(open);
const fields={}, grid=['dim','lx','ly','dx','dy','az','dz','dt','ns'];
const defaults={velocity:1500,upper:60,dip:30,safety:1.25,budget:256};
const key='seismodel.design.v1';
const presets={
 '2D · reconnaissance':{dim:'2D',lx:12000,dx:25,dz:5,dt:2,ns:2001,upper:40,dip:15},
 '2D · detailed line':{dim:'2D',lx:6000,dx:5,dz:2,dt:1,ns:4001,upper:100,dip:30},
 '3D · pilot block':{dim:'3D',lx:1600,ly:800,dx:20,dy:20,dz:5,dt:2,ns:2001,upper:45,dip:15},
 '3D · target block':{dim:'3D',lx:800,ly:400,dx:5,dy:5,dz:2,dt:1,ns:3001,upper:90,dip:35}
};
let saved=new Map(),base,depth,proposal;
try{saved=new Map(JSON.parse(localStorage.getItem(key)||'[]'))}catch{}
function refresh(){
 profiles.length=1;
 for(const name of Object.keys(presets))profiles.add(new Option(name,'preset/'+name));
 for(const name of saved.keys())profiles.add(new Option('Saved · '+name,'user/'+name));
 profiles.value='';
 $('planDelete').disabled=true;
}
function field(id,title,min,max,step='any'){
 const label=document.createElement('label');
 const el=document.createElement(id==='dim'?'select':'input');
 label.textContent=title;
 if(id==='dim')for(const dim of ['2D','3D'])el.add(new Option(dim,dim));
 else Object.assign(el,{type:'number',min,max,step,required:true});
 fields[id]=el;
 label.append(el);
 $(grid.includes(id)?'planFields':'planTargets').append(label);
}
field('dim','Dimension');
field('lx','Inline length (m)',1,1e7);
field('ly','Crossline length (m)',1,1e7);
field('dx','Inline bin (m)',1,1e6);
field('dy','Crossline bin (m)',1,1e6);
field('az','Inline azimuth (°)',-360,360);
field('dz','Depth interval (m)',.5,65,.5);
field('dt','Time interval (ms)',.25,20,.25);
field('ns','Samples per trace',2,65535,1);
field('velocity','Minimum velocity (m/s)',300,12000);
field('upper','Upper frequency (Hz)',1,500);
field('dip','Maximum dip (°)',1,90);
field('safety','Safety factor',1.01,5);
field('budget','Volume budget (MiB)',1,65536);
const read=()=>Object.fromEntries(Object.entries(fields).map(([k,e])=>[k,k==='dim'?e.value:Number(e.value)]));
const active=k=>!(depth?['dt','ns']:['dz']).includes(k)&&!(fields.dim.value==='2D'&&['ly','dy'].includes(k));
function limits(c){
 const z=c.velocity/(4*c.upper*c.safety);
 return {bin:z/Math.sin(c.dip*Math.PI/180),vertical:depth?z:500/(c.upper*c.safety)};
}
function metrics(c){
 const x=Math.floor(c.lx/c.dx+1e-9)+1,y=c.dim==='2D'?1:Math.floor(c.ly/c.dy+1e-9)+1;
 const samples=depth?Math.round(base.maxDepth/c.dz)+1:c.ns;
 return {x,y,samples,traces:x*y,size:x*y*samples/262144};
}
const format=n=>n.toLocaleString('en-US',{maximumFractionDigits:2});
function report(c){
 const a=metrics(base),b=metrics(c);
 const tbody=$('planReport');
 tbody.replaceChildren();
 for(const [name,k] of [['Inline bins','x'],['Crossline bins','y'],['Traces','traces'],['Samples / trace','samples'],['Volume (MiB)','size']]){
  const row=tbody.insertRow();
  for(const v of [name,format(a[k]),format(b[k])])row.insertCell().textContent=v;
 }
 return b;
}
function review(){
 proposal=null;
 $('planApply').disabled=$('planSave').disabled=true;
 $('planReport').replaceChildren();
 $('planLimits').textContent='';
 for(const k of grid)fields[k].parentElement.hidden=!active(k);
 const c=read();
 const bad=Object.entries(fields).find(([k,e])=>active(k)&&!e.validity.valid);
 if(bad){status.textContent='Check '+bad[1].parentElement.firstChild.textContent+' ('+bad[1].min+'–'+bad[1].max+').';return}
 const {bin,vertical}=limits(c),m=report(c);
 const coarse=c.dx>bin||(c.dim==='3D'&&c.dy>bin)||(depth?c.dz:c.dt)>vertical;
 $('planLimits').textContent='Target bins ≤ '+format(bin)+' m · '+(depth?'Depth':'Time')+' interval ≤ '+format(vertical)+(depth?' m':' ms')+'. '+(coarse?'Spacing exceeds the target. Aliasing is possible.':'Spacing meets the selected targets.');
 try{
  if(m.size>c.budget)throw Error('Volume exceeds the selected budget. Increase spacing or reduce extent.');
  const changes=Object.fromEntries(grid.filter(active).map(k=>[k,c[k]]));
  const candidate={...base,...changes,nx:m.x,ny:m.y,ns:m.samples};
  validate(candidate);
  waveValidate(candidate);
  proposal=changes;
  $('planApply').disabled=$('planSave').disabled=false;
  status.textContent=coarse?'Review sampling warning before applying.':'Design checks passed.';
 }catch(e){status.textContent=e.message}
}
function load(c){
 for(const k in fields)fields[k].value=c[k];
 review();
}
// Scan in short slices without changing the main model progress indicator.
async function scan(c,active){
 const count=c.nx*c.ny;
 if(!Number.isSafeInteger(count)||count<1)throw Error('Invalid grid dimensions.');
 let max=0,start=performance.now();
 const revision=liveRevision;
 for(let i=0;i<count;i++){
  max=Math.max(max,largeDepthBlock(c,i,i+1));
  if(i%16===0&&performance.now()-start>12){
   await new Promise(r=>setTimeout(r,0));
   if(!active())return null;
   if(revision!==liveRevision)throw Error('Model changed. Reload current settings.');
   start=performance.now();
  }
 }
 return Math.ceil((max+150)/c.dz)*c.dz;
}
async function reset(){
 try{
  if(regionalWorkspaceActive||researchGrid)throw Error('Use a layered Earth model to design a new grid.');
  if(busy||largeProcessing||labJobActive||traceExportBusy)throw Error('Wait for the active job to finish.');
  const current=config(true);
  if(current.domain==='Depth'){
   const bottom=await scan(current,()=>true);
   if(bottom===null)return;
   current.maxDepth=bottom;
  }
  base=current;
  depth=base.domain==='Depth';
  refresh();
  $('planName').value='';
  load({...base,...defaults});
  if(!dialog.open)dialog.showModal();
 }catch(e){$('status').textContent=e.message}
}
open.onclick=$('planReset').onclick=reset;
$('planCancel').onclick=()=>dialog.close();
for(const e of Object.values(fields))e.oninput=review;
profiles.onchange=()=>{
 const id=profiles.value,user=id.startsWith('user/');
 $('planDelete').disabled=!user;
 if(id)load({...base,...defaults,...(user?saved.get(id.slice(5)):presets[id.slice(7)])});
 else load({...base,...defaults});
};
function persist(next){
 try{
  localStorage.setItem(key,JSON.stringify([...next]));
  saved=next;refresh();
  return true;
 }catch{status.textContent='Browser storage unavailable. Profile unchanged.';return false}
}
$('planSave').onclick=()=>{
 const name=$('planName').value.trim();
 if(!name||saved.has(name)){status.textContent='Enter a new, unique profile name.';return}
 if(proposal&&persist(new Map(saved).set(name,{...Object.fromEntries(Object.entries(read()).filter(([k])=>active(k)))}))){
  profiles.value='user/'+name;
  $('planDelete').disabled=false;
  $('planName').value='';
  status.textContent='Profile saved locally.';
 }
};
$('planDelete').onclick=()=>{
 const name=profiles.value.slice(5);
 if(!saved.has(name)||!confirm('Delete saved profile “'+name+'”?'))return;
 const next=new Map(saved);next.delete(name);
 if(persist(next))status.textContent='Profile deleted.';
};
$('planSuggest').onclick=()=>{
 const {bin,vertical}=limits(read()),unit=depth ? .5 : .25;
 if(!Number.isFinite(bin+vertical)||bin<1||vertical<unit){status.textContent='Targets need finer spacing than supported.';return}
 const spacing=Math.floor(bin*100)/100;
 fields.dx.value=spacing;
 if(active('dy'))fields.dy.value=spacing;
 fields[depth?'dz':'dt'].value=Math.min(depth?65:20,Math.floor(vertical/unit)*unit);
 review();
};
$('planApply').onclick=async()=>{
 review();
 if(!proposal)return;
 const pending=proposal;
 if(depth){
  try{
   const m=metrics(read()),candidate={...base,...pending,nx:m.x,ny:m.y};
   $('planApply').disabled=true;
   status.textContent='Checking model depth…';
   const bottom=await scan(candidate,()=>dialog.open&&pending===proposal);
   if(bottom===null||pending!==proposal||!dialog.open)return;
   candidate.ns=Math.round(bottom/candidate.dz)+1;
   validate(candidate);
   if(candidate.ns*m.traces/262144>read().budget)throw Error('Actual model depth exceeds the volume budget. Increase spacing or budget.');
  }catch(e){status.textContent=e.message;return}
 }
 if(busy||largeProcessing||labJobActive||traceExportBusy||researchGrid||regionalWorkspaceActive){status.textContent='Workspace is busy or grid-locked.';return}
 for(const [k,v] of Object.entries(proposal))$(k).value=v;
 dimensionUI();updateDomain();updateWave();
 $('dim').dispatchEvent(new Event('change',{bubbles:true}));
 dialog.close();
};
refresh();
})();

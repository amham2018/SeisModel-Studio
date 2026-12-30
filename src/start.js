/* New model: pick what to study. The pictures are the real geology of each choice. */
const studioStart=(()=>{
'use strict';
const box=$('startWindow'),say=t=>{$('stNote').textContent=t};
const goals={
 'Reservoir rocks':[['Rivers over a faulted dome','River sands','Bends, cut-off loops and mud plugs over a dome'],['Barrier coast with a gas trap','Coast','Shoreface sands, barriers and lagoons with gas'],['Tidal estuary cut by faults','Tidal channels','Bars with mud drapes between tidal flats'],['Desert dunes sealed by salt','Desert dunes','Climbing dune sets under a salt pillow'],['Delta cut by growth faults','Delta','Lobes, clinoforms and coal with sea-level cycles'],['Deep-water fan pierced by salt','Deep-water fan','Channels and lobes around a salt dome'],['Carbonate platform with intrusions','Carbonate platform','Reefs and karst with sills and dykes']],
 'Structures and traps':[['Gas field with flat spot','Gas and flat spot','A dome with a level gas contact'],['Salt canopy and minibasins','Salt canopy','Imaging below complex salt'],['Fold and thrust belt','Fold and thrust belt','Repeated beds and steep dips'],['Inverted half-graben','Inverted basin','A rift pushed back up']],
 'Change with time':[['Desert dunes sealed by salt','Store CO₂','Injects CO₂ in dune sands below salt, then shows the 4D seismic',{case:'CO₂ injection'}],['Barrier coast with a gas trap','Produce gas','Gas production from coastal sands',{case:'Gas production'}],['Tidal estuary cut by faults','Flood oil with water','Mud drapes slow the water down',{case:'Waterflood'}]]
};
const H=2600,L=4800,small={nx:121,ny:1,dx:40,dy:40,water:0,seed:42,vpvs:1.8,dz:5,layers:Array.from({length:14},(_,i)=>[180*(i+1),1950+170*i+(i%3-1)*140,+(2.05+.035*i+(i%3-1)*.05).toFixed(3),0])},made=new Map();
// A section through the geology of a scenario, by facies where deposits are simulated and by velocity elsewhere.
function paint(cv,name){
 let im=made.get(name);const w=196,h=96;if(!im){
  const G=geologyHistory,c={...small,geoHistory:JSON.stringify(G.scenario(name,small))},m=G.model(c),o={};im=new ImageData(w,h);
  for(let i=0;i<w;i++)for(let j=0;j<h;j++){G.trace(m,(i+.5)/w*L,0,(j+.5)/h*H,o);const f=o.facies>=0?G.strata.facies[o.facies].color:'',a=f?[1,3,5].map(k=>parseInt(f.slice(k,k+2),16)):velocityColor(1500+4100*Math.min(1,Math.max(0,(o.v-1500)/3800))).slice(0,3).map(v=>Math.round(.55*v+.45*225));im.data.set([a[0],a[1],a[2],255],4*(j*w+i))}
  made.set(name,im);
 }
 cv.width=w;cv.height=h;cv.getContext('2d').putImageData(im,0,0);
}
let turn=0;
async function pictures(){const id=++turn;for(const cv of box.querySelectorAll('canvas')){if(cv.dataset.done)continue;await new Promise(r=>setTimeout(r,15));if(id!==turn||!box.open)return;try{if(cv.dataset.earth)await studioEarthLibrary.picture(cv,cv.dataset.earth);else paint(cv,cv.dataset.of);cv.dataset.done=1}catch(e){console.warn(e)}}}
const size=()=>box.querySelector('[name=stSize]:checked').value==='3D'?{dim:'3D',lx:4000,ly:3000,dx:40,dy:50,nx:101,ny:61}:{dim:'2D'};
async function start(name,plan){
 if(busy){say('Wait until the present model is ready, or press Stop.');return false}
 say('Building the model…');studioReservoirWindow.forget();const all=[...box.querySelectorAll('button')];for(const b of all)b.disabled=true;
 try{
  if(!await studioShare.start(name,size()))throw Error($('status').textContent||'The model was not built.');box.close();$('status').textContent=(name||'Flat layers')+' is ready. Click the earth model to see what is there.';
  if(plan){for(let i=0;i<600&&(busy||liveDirty||!D);i++)await new Promise(r=>setTimeout(r,50));$('rvCase').value=plan.case;studioReservoirWindow.open();studioReservoirWindow.best();await studioReservoirWindow.again().catch(()=>{})}
  return true;
 }catch(e){say(e.message);return false}finally{for(const b of all)b.disabled=false}
}
{const head=document.createElement('h3'),grid=document.createElement('div');head.textContent='Studies';head.title='A question and the runs that answer it';grid.className='stGrid stStudies';
 for(const [key,r] of Object.entries(studioStudies.studies)){const b=document.createElement('button'),cv=document.createElement('canvas'),t=document.createElement('b'),s=document.createElement('span');b.type='button';b.dataset.study=key;cv.width=240;cv.height=112;cv.dataset.earth=r.earth;cv.setAttribute('aria-hidden','true');t.textContent=r.name;s.textContent=r.text;b.append(cv,t,s);b.onclick=()=>{if(busy||studioStudies.working){say('Wait until the present run is ready.');return}box.close();studioStudies.open(key).catch(e=>{$('status').textContent=e.message})};grid.append(b)}
 $('stGoals').append(head,grid);}
const later=['co2-store','salt-caverns','geothermal-graben','wind-site','ore-body'];
for(const [title,ids] of [['Detailed earths: basins and traps',['own',...earthModels.ids.filter(n=>n!=='own'&&!later.includes(n))]],['Detailed earths: storage, heat, wind and minerals',later]]){const head=document.createElement('h3'),grid=document.createElement('div');head.textContent=title;grid.className='stGrid';
 for(const name of ids){const r=earthModels.recipes[name],b=document.createElement('button'),cv=document.createElement('canvas'),t=document.createElement('b'),s=document.createElement('span');b.type='button';cv.width=240;cv.height=112;cv.dataset.earth=name;cv.setAttribute('aria-hidden','true');t.textContent=r.name;s.textContent=r.text.split('. ')[0].replace(/\.$/,'');b.append(cv,t,s);
  b.onclick=async()=>{const all=[...box.querySelectorAll('button')];for(const n of all)n.disabled=true;try{say('Building the model…');await studioEarthLibrary.build(name,{shape:size().dim==='3D'?'volume':'line',section:'psf'});box.close()}catch(e){say(e.message)}finally{for(const n of all)n.disabled=false}};grid.append(b)}
 $('stGoals').append(head,grid);}
for(const [title,list] of Object.entries(goals)){
 const head=document.createElement('h3'),grid=document.createElement('div');head.textContent=title;grid.className='stGrid';
 for(const [name,label,text,plan] of list){const b=document.createElement('button'),cv=document.createElement('canvas'),t=document.createElement('b'),s=document.createElement('span');b.type='button';cv.dataset.of=name;cv.setAttribute('aria-hidden','true');t.textContent=label;s.textContent=text;b.append(cv,t,s);b.onclick=()=>start(name,plan);grid.append(b)}
 $('stGoals').append(head,grid);
}
const leave=run=>()=>{box.close();run()};
$('stLayers').onclick=()=>start('');$('stRegion').onclick=leave(()=>{if(!regionalWorkspaceActive)$('chooseRegional').click();setTimeout(()=>$('regionalExpand').click(),60)});
$('stData').onclick=leave(()=>studioSurfaces.open());$('stGuide').onclick=leave(()=>studioGuides.open());$('stGrid').onclick=leave(()=>studioMenu.run('Import grid'));$('stOpen').onclick=leave(()=>$('workflowLoad').click());$('stClose').onclick=()=>box.close();
box.addEventListener('keydown',e=>e.stopPropagation());for(const t of ['input','change'])box.addEventListener(t,e=>e.stopPropagation());
function open(){if(box.open)return;box.showModal();say('The new model replaces the one on view. Undo brings it back.');pictures()}
return {open,start,goals};
})();

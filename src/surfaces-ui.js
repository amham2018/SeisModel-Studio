/* Surfaces of the project, and a model made from imported surfaces, faults and well tops. */
const studioSurfaces=(()=>{
'use strict';
const K=studioKit,F=K.field,S=surfaceMath,MOST=40,raw=new Map();
let list=[],picked='',faults=[],rows=[],turn=0,result=null;
const frameOf=(c,s)=>({x0:c.x0,y0:c.y0,az:c.az,lx:(c.nx-1)*c.dx,ly:(c.ny-1)*c.dy,...s}),own=s=>({nx:s.gx,ny:s.gy,dx:s.frame.lx/Math.max(1,s.gx-1)||1,dy:s.frame.ly/Math.max(1,s.gy-1)||1});
// Values of a surface at the nodes of any survey, through map coordinates.
function onto(s,c,size=S.size(c)){const g={...size,z:new Float32Array(size.gx*size.gy)},q=own(s);S.nodes(g,c,(k,u,v)=>{const p=geom(c,u/c.dx,v/c.dy,0),[a,b]=S.local(s.frame,p.mx,p.my);g.z[k]=S.at(s,q,a,b)});return g}
const told=(edited=true)=>{if(edited)window.studioProjects?.changed();document.dispatchEvent(new Event('studio-surfaces'));if(W.box.open)refresh()};
// g: {gx, gy, z}. domain Time in ms or Depth in m below sea level.
function add({name,domain,g,c,points=null,source=''}){
 if(list.length>=MOST)throw Error('Use '+MOST+' surfaces or fewer.');let n=String(name).trim().slice(0,60)||'Surface',k=2;const first=n;while(list.some(s=>s.name===n))n=first.slice(0,54)+' '+k++;
 const s={id:crypto.randomUUID(),name:n,domain,source:source.slice(0,120),colour:K.COLOURS.find(q=>!list.some(s=>s.colour===q))||K.COLOURS[list.length%K.COLOURS.length],use:true,gx:g.gx,gy:g.gy,z:Float32Array.from(g.z),frame:{x0:c.x0,y0:c.y0,az:c.az,lx:(c.nx-1)*c.dx,ly:(c.ny-1)*c.dy}};
 if(points)raw.set(s.id,points);list=[...list,s];picked=s.id;told();return s;
}
const remove=id=>{list=list.filter(s=>s.id!==id);raw.delete(id);if(picked===id)picked=list[0]?.id||'';told()},current=()=>list.find(s=>s.id===picked)||list[0]||null;

const W=K.dialog({id:'surfaceWindow',title:'Surfaces and model from data',tabs:[['map','Map'],['section','Section'],['rock','Rock properties']],
 view:F.slide('sfLine','Line',{max:1}),
 side:F.head('1. Bring in your data')+F.grid(F.choice('sfUnit','Values in the files',Object.keys(S.units),{wide:true}),F.button('sfImport','Add surfaces',{hint:'Text files with X, Y and Z, or ESRI ASCII grids'}),F.button('sfFaults','Add faults',{hint:'Text files with X, Y and Z of fault sticks. One fault per file'}),F.button('sfTops','Surfaces from well tops'),F.button('sfWells','Wells and tops'))+
  F.file('sfFile','.txt,.dat,.xyz,.csv,.asc,.grd,.ts,.pl')+F.file('sfFaultFile','.txt,.dat,.xyz,.csv,.ts,.pl')+'<div id="sfList" class="skList" role="listbox" aria-label="Surfaces"></div><div id="sfFaultList" class="skList" aria-label="Faults"></div>'+
  F.head('2. Survey')+F.grid(F.number('sfStep','Trace spacing (m)','',{min:.1,empty:'Automatic'}),F.button('sfFit','Fit survey to data'))+
  F.head('3. Ties')+F.grid(F.tick('sfTie','Meet the well tops with the same name',true,{wide:true}),F.number('sfReach','Reach of a well (m)','',{min:1,wide:true,empty:'Everywhere'}),F.tick('sfCut','Cut the surfaces with the faults',true,{wide:true}))+F.note('sfNote'),
 main:'<div data-in="map" class="skPair skOne">'+F.plot('sfMap','Map of the chosen surface with wells and faults')+'</div><div data-in="section" class="skPair skOne">'+F.plot('sfSection','Section through the surfaces')+'</div><div data-in="rock" style="overflow:auto;flex:1"><div id="sfRock"></div></div>',
 foot:F.button('sfXyz','Save surface')+F.button('sfBuild','Build the model',{main:true})});

const rockOf=(k,n)=>{const v=Math.round(1900+2600*(k+.5)/(n+1));return [v,+(.31*v**.25).toFixed(3),Math.round(v/1.8)]};
const used=()=>list.filter(s=>s.use).map(s=>({s,mean:S.mean(s.z)})).sort((a,b)=>a.mean-b.mean).map(q=>q.s);
const topsOf=(name,c)=>studioWells.list.flatMap(w=>w.tops.filter(t=>t[0].trim().toLowerCase()===name.trim().toLowerCase()).slice(0,1).map(([,md])=>{const p=studioWells.spot(w,md,c);return {u:p.u,v:p.v,z:p.z,name:w.name}})).filter(p=>c.ny===1?p.u>=0&&p.u<=(c.nx-1)*c.dx&&Math.abs(p.v)<=c.nx*c.dx/4:p.u>=0&&p.v>=0&&p.u<=(c.nx-1)*c.dx&&p.v<=(c.ny-1)*c.dy).map(p=>c.ny===1?{...p,v:0}:p);
function speeds(n){while(rows.length<n+1)rows.push(null);return Array.from({length:n+1},(_,k)=>rows[k]||(rows[k]=rockOf(k,n)))}
// Depth surfaces of the new model: conversion, faults, ties.
function solve(c){
 const all=used();if(!all.length)throw Error('Add a surface first.');if(all.some(s=>s.domain!==all[0].domain))throw Error('Use surfaces that are all in time or all in depth.');
 const rock=speeds(all.length),time=all[0].domain==='Time';let grids=all.map(s=>onto(s,c));if(time)grids=S.deepen(grids,c.water,rock.map(r=>r[0]));
 const cut=$('sfCut').checked&&faults.length?faults.map(f=>{const p=S.plane(...local3(f,c)),reach=Math.max(300,.12*(c.nx-1)*c.dx),d=grids.map(g=>S.offset(p,g,c,c.water,reach)).filter(Number.isFinite),z=d.length?d.reduce((a,b)=>a+b,0)/d.length:0;return {...p,name:f.name,found:z,throw:f.throw??Math.round(z*10)/10}}):[];
 if(cut.length)grids=grids.map(g=>S.restore(g,cut,c,c.water));
 const reach=$('sfReach').value===''?0:K.read('sfReach'),ties=grids.map((g,i)=>{const p=$('sfTie').checked?topsOf(all[i].name,c):[];if(!p.length)return null;const list=cut.length?p.map(q=>{let z=q.z-c.water;for(const f of [...cut].reverse())if(S.side(f,q.u,q.v,z)>0)z-=f.throw;return {...q,z:z+c.water}}):p,r=S.tie(g,list,c,reach);grids[i]=r.grid;return {n:p.length,rms:r.rms}});
 return {all,grids,rock,cut,ties,...S.layers(grids,c.water,rock,c)};
}
const local3=(f,c)=>{const u=[],v=[];for(let i=0;i<f.z.length;i++){const [a,b]=S.local(c,f.x[i],f.y[i]);u.push(a);v.push(b)}return [u,v,f.z.map(z=>z-c.water)]};
function refresh(){
 const id=++turn,c=D?.c&&!D.c.regional?D.c:null,cur=current();picked=cur?.id||'';
 $('sfList').replaceChildren(...list.map(s=>{const n=document.createElement('div'),t=document.createElement('input'),i=document.createElement('i'),name=document.createElement('span'),e=document.createElement('em'),x=document.createElement('button');n.setAttribute('role','option');n.setAttribute('aria-selected',String(s.id===picked));t.type='checkbox';t.checked=s.use;t.title='Use in the new model';t.setAttribute('aria-label','Use '+s.name);t.onclick=v=>v.stopPropagation();t.onchange=()=>{list=list.map(q=>q.id===s.id?{...q,use:t.checked}:q);told()};i.style.background=s.colour;name.textContent=s.name;name.title='Double click to rename. '+s.source;name.ondblclick=()=>rename(s,name);e.textContent=s.domain==='Time'?Math.round(S.mean(s.z))+' ms':studioMapping.len(S.mean(s.z))+' '+studioMapping.name;x.type='button';x.textContent='×';x.style.cssText='width:auto;margin:0;padding:0 7px';x.setAttribute('aria-label','Remove '+s.name);x.onclick=v=>{v.stopPropagation();remove(s.id)};n.append(t,i,name,e,x);n.onclick=()=>{picked=s.id;refresh()};return n}));
 $('sfFaultList').replaceChildren(...faults.map((f,k)=>{const n=document.createElement('div'),name=document.createElement('span'),t=document.createElement('input'),x=document.createElement('button');name.textContent=f.name;t.type='number';t.step='any';t.style.cssText='width:86px;margin:0';t.setAttribute('aria-label','Throw of '+f.name+' (m)');t.placeholder='Measured';t.value=f.throw??'';t.onchange=()=>{f.throw=t.value===''?undefined:Number(t.value);refresh()};x.type='button';x.textContent='×';x.style.cssText='width:auto;margin:0;padding:0 7px';x.setAttribute('aria-label','Remove '+f.name);x.onclick=()=>{faults.splice(k,1);refresh()};n.append(name,t,x);return n}));
 $('sfLine').max=c?Math.max(0,c.ny-1):0;result=null;$('sfBuild').disabled=true;$('sfXyz').disabled=!cur;const note=$('sfNote');
 if(!c){note.textContent=K.why()||'Choose Inspired models first.';W.redraw();return}
 try{result=solve(c);const q=result;note.textContent=q.all.length+' surfaces make '+q.rows.length+' layers.'+q.ties.map((t,i)=>t?' '+q.all[i].name+' was '+K.fmt(t.rms)+' m from '+t.n+(t.n>1?' tops':' top')+'.':'').join('')+q.cut.map(f=>' '+f.name+': dip '+Math.round(f.dip)+'°, throw '+K.fmt(f.throw)+' m, points within '+K.fmt(f.rms)+' m of a plane.').join('')+(q.crossed>.002?' Surfaces meet on '+Math.round(100*q.crossed)+'% of the area, and the beds pinch out there.':'');$('sfBuild').disabled=false}catch(e){note.textContent=e.message}
 table();if(id===turn)W.redraw();
}
function rename(s,node){const n=document.createElement('input');n.value=s.name;n.maxLength=60;n.setAttribute('aria-label','Name');node.replaceChildren(n);n.focus();n.onclick=e=>e.stopPropagation();n.onblur=()=>{if(n.value.trim())list=list.map(q=>q.id===s.id?{...q,name:n.value.trim()}:q);told()};n.onkeydown=e=>{if(e.key==='Enter')n.blur()}}
function table(){
 const all=used(),r=speeds(all.length);K.table($('sfRock'),['Rock','Vp (m/s)','Density (g/cm³)','Vs (m/s)'],r.map((a,k)=>[k?'Below '+all[k-1].name:all.length?'Above '+all[0].name:'All',...a.map((v,j)=>{const n=document.createElement('input');n.type='number';n.step='any';n.value=v;n.setAttribute('aria-label',['Vp','Density','Vs'][j]+' of layer '+(k+1));n.onchange=()=>{const q=Number(n.value);if(!(q>0)){n.value=rows[k][j];return}rows[k]=rows[k].map((o,i)=>i===j?q:o);if(!j)rows[k][2]=Math.round(q/1.8);refresh()};return n})]));
}
W.hooks.tab=W.redraw;W.hooks.input=e=>{if(e.target.id==='sfLine')W.redraw()};W.hooks.change=e=>{if(['sfTie','sfReach','sfCut'].includes(e.target.id))refresh()};
W.hooks.draw=()=>{
 const c=D?.c&&!D.c.regional?D.c:null;if(!c)return;const at=Math.min(c.ny-1,Number($('sfLine').value)),s=current();$('sfLineAt').textContent=c.ny>1?'Inline '+(c.il+at*c.step):'';$('sfLine').disabled=c.ny<2||W.tab==='rock';
 if(W.tab==='map'){
  const f0={x:[0,(c.nx-1)*c.dx/1000],y:[Math.max(c.dy,(c.ny-1)*c.dy)/1000,0],xlabel:'Along inline (km)',ylabel:'Across inlines (km)'};
  if(!s){if(!studioFirst.earth('sfMap',{title:'The earth now',note:'Add surfaces, or make them from well tops or tracked horizons.'}))studioFirst.wait('sfMap','Map of the surface','Add surfaces, or make them from well tops or tracked horizons.');if(!studioFirst.earth('sfSection',{title:'The earth now'}))studioFirst.wait('sfSection','Section','');return}
  const g=onto(s,c);if(c.ny===1){const [lo,hi]=K.range(g.z),p=(hi-lo)*.1+5,f=K.plot('sfMap',s.name,{x:f0.x,y:[lo-p,hi+p],xlabel:f0.xlabel,ylabel:s.domain==='Time'?'Two-way time (ms)':'Depth (m)'});K.curve(f,g.gx,i=>f0.x[1]*i/(g.gx-1),i=>g.z[i],s.colour,2.5);f.axes();return}
  const f=K.plot('sfMap',s.name+(s.domain==='Time'?', ms':', m'),f0),[lo,hi]=look.span(...K.range(g.z)),tone=t=>{if(!look.lut)return K.earthy(t);const k=3*Math.round(255*K.clip(t,0,1));return [...look.lut.slice(k,k+3)]};K.cells(f,g.gx,g.gy,(i,j)=>tone((g.z[j*g.gx+i]-lo)/(hi-lo||1)),true);K.contours(f,g.z,g.gx,g.gy,studioTicks(lo,hi,9).map(Number));
  f.inside(g=>{g.strokeStyle='#17211b';g.setLineDash([5,4]);g.lineWidth=1;g.beginPath();g.moveTo(f.L,f.Y(at*c.dy/1000));g.lineTo(f.L+f.W,f.Y(at*c.dy/1000));g.stroke();g.setLineDash([]);
   for(const q of result?.cut||[]){const a=q.strike*Math.PI/180,z=(S.mean(s.z)-c.water)/Math.tan(q.dip*Math.PI/180),x=q.x-Math.sin(a)*z,y=q.y+Math.cos(a)*z;g.strokeStyle='#b3261e';g.lineWidth=2.5;g.beginPath();g.moveTo(f.X((x-1e5*Math.cos(a))/1000),f.Y((y-1e5*Math.sin(a))/1000));g.lineTo(f.X((x+1e5*Math.cos(a))/1000),f.Y((y+1e5*Math.sin(a))/1000));g.stroke()}
   for(const w of studioWells.list){const p=studioWells.spot(w,0,c);g.fillStyle='#17211b';g.beginPath();g.arc(f.X(p.u/1000),f.Y(p.v/1000),4,0,7);g.fill();K.tag(g,w.name,f.X(p.u/1000)+7,f.Y(p.v/1000)+4)}});f.axes();K.scale(f,lo,hi,tone);return;
 }
 if(W.tab==='section'){
  const q=result,sets=q?q.grids:used().map(s=>onto(s,c)),names=q?q.all:used(),deep=!!q||names[0]?.domain!=='Time';if(!sets.length){K.message(K.plot('sfSection','Section',{x:[0,1],y:[1,0]}),'No surface is in use.');return}
  const lo=Math.min(deep?c.water:Infinity,...sets.map(g=>K.range(g.z)[0])),hi=Math.max(...sets.map(g=>K.range(g.z)[1])),m=.12*(hi-lo)+20,L=(c.nx-1)*c.dx,f=K.plot('sfSection','Section along inline '+(c.il+at*c.step),{x:[0,L/1000],y:[Math.max(0,lo-m),hi+m],xlabel:'Along inline (km)',ylabel:deep?'Depth (m)':'Two-way time (ms)'});
  const N=200,z=(g,i)=>{let d=S.at(g,c,i*L/N,at*c.dy);if(q)for(const t of q.cut)if(S.side(t,i*L/N,at*c.dy,d-c.water)>0)d+=t.throw;return d};f.inside(g=>{const v=q?K.range(q.rock.map(r=>r[0])):[0,1];sets.forEach((s,k)=>{g.fillStyle=q?'rgb('+velocityColor(q.rock[k+1][0]).slice(0,3).map(a=>Math.round(.5*a+127)).join()+')':'transparent';g.beginPath();for(let i=0;i<=N;i++)g[i?'lineTo':'moveTo'](f.X(i*L/N/1000),f.Y(z(s,i)));g.lineTo(f.L+f.W,f.T+f.H);g.lineTo(f.L,f.T+f.H);g.closePath();g.fill()})});
  sets.forEach((g,k)=>K.curve(f,N+1,i=>i*L/N/1000,i=>z(g,i),names[k].colour,2));f.inside(g=>{sets.forEach((s,k)=>K.tag(g,names[k].name,f.L+8,f.Y(z(s,3))-5));for(const w of studioWells.list)for(const [n,md] of w.tops){const p=studioWells.spot(w,md,c);if(Math.abs(p.v-at*c.dy)>Math.max(2*c.dy,studioWells.reach))continue;if(!deep)continue;g.fillStyle='#17211b';g.beginPath();g.arc(f.X(p.u/1000),f.Y(p.z),4,0,7);g.fill();K.tag(g,n,f.X(p.u/1000)+7,f.Y(p.z)+4)}});f.axes();
 }
};
const look=studioLook(()=>W.redraw(),{velocity:true,name:'Map palette'});studioDisplays.add('#sfMap',{name:'Map of the surface',fields:look.fields});
const nameOf=f=>f.name.replace(/\.[^.]*$/,'').replace(/[_]+/g,' ');
async function bring(files){
 const c=D?.c;if(!c||c.regional)throw Error(K.why()||'Choose Inspired models first.');const [domain,scale]=S.units[$('sfUnit').value];let out='';
 for(const file of files){if(file.size>2e8)throw Error(file.name+' is larger than 200 MB.');const p=S.parse(await file.text()),z=p.z.map(v=>v*scale),points={x:p.x,y:p.y,z};
  // Points outside the survey still count, because the survey can be fitted to them afterwards.
  let g,far=false;try{const uv=Array.from(p.x,(x,i)=>S.local(c,x,p.y[i]));g=S.grid(uv.map(q=>q[0]),uv.map(q=>q[1]),z,c)}catch(e){const a=S.around([p],Math.max((K.range(p.x)[1]-K.range(p.x)[0])/100,1)),q={...a,nx:101,ny:101,dy:Math.max(1,a.ly/100)};const uv=Array.from(p.x,(x,i)=>S.local(q,x,p.y[i]));g=S.grid(uv.map(r=>r[0]),uv.map(r=>r[1]),z,q);add({name:nameOf(file),domain,g,c:q,points,source:file.name});far=true;out+=file.name+' lies outside the survey. Press Fit survey to data. ';continue}
  add({name:nameOf(file),domain,g,c,points,source:file.name});out+=file.name+': '+g.used.toLocaleString('en-US')+' points'+(g.out?', '+g.out.toLocaleString('en-US')+' outside the survey':'')+(g.cover<.5?', '+Math.round(100*g.cover)+'% of the cells have data':'')+'. '}
 W.say(out);
}
W.files('sfImport','sfFile',bring);
W.files('sfFaults','sfFaultFile',async files=>{const [domain,scale]=S.units[$('sfUnit').value];if(domain!=='Depth')throw Error('Faults need depths. Choose a depth unit first.');for(const file of files){const p=S.parse(await file.text());faults.push({name:nameOf(file),x:Array.from(p.x),y:Array.from(p.y),z:Array.from(p.z,v=>v*scale)})}refresh();W.say(files.length+(files.length>1?' faults':' fault')+' added. Leave the throw empty to measure it from the surfaces.')});
W.click('sfTops',()=>{const c=D?.c;if(!c||c.regional)throw Error(K.why()||'Choose Inspired models first.');const names=[...new Map(studioWells.list.flatMap(w=>w.tops.map(t=>[t[0].trim().toLowerCase(),t[0].trim()]))).values()].filter(n=>topsOf(n,c).length);if(!names.length)throw Error('No well top lies inside the survey. Add wells and tops first.');for(const n of names.slice(0,MOST-list.length)){const p=topsOf(n,c);add({name:n,domain:'Depth',g:S.tops(p,c),c,source:'Tops of '+p.length+(p.length>1?' wells':' well')})}W.say(names.length+' surfaces made from well tops.')});
W.click('sfWells',()=>{W.close();studioWells.open()});
// Round trace spacing near a value: 10, 12.5, 15, 20, 25, 30, 40, 50 and their multiples.
const neat=v=>{const p=10**Math.floor(Math.log10(v));return [1,1.25,1.5,2,2.5,3,4,5,7.5,10].map(q=>q*p).find(q=>q>=v*.999)};
W.click('sfFit',async()=>{
 const why=K.why();if(why)throw Error(why);const sets=used().map(s=>raw.get(s.id)||(()=>{const f=s.frame,a=f.az*Math.PI/180,p=[[0,0],[f.lx,0],[0,f.ly],[f.lx,f.ly]];return {x:p.map(([u,v])=>f.x0+u*Math.sin(a)+v*Math.cos(a)),y:p.map(([u,v])=>f.y0+u*Math.cos(a)-v*Math.sin(a))}})());if(!sets.length)throw Error('Add a surface first.');
 let a=S.around(sets,1);const step=$('sfStep').value===''?neat(Math.max(a.lx,a.ly)/140):K.read('sfStep'),two=D.c.dim==='2D';a={...a,lx:Math.ceil(a.lx/step)*step,ly:Math.ceil(a.ly/step)*step};const nx=Math.round(a.lx/step)+1,ny=Math.round(a.ly/step)+1;if(nx*ny>4e5)throw Error('This spacing gives '+(nx*ny).toLocaleString('en-US')+' traces. Use a larger spacing.');
 W.say('Fitting the survey…');await K.apply({dim:'3D',lx:a.lx,ly:a.ly,dx:step,dy:step,nx,ny,x0:a.x0,y0:a.y0,az:90});await K.ready();const c=D.c;
 list=list.map(s=>{const p=raw.get(s.id);if(!p)return s;const uv=Array.from(p.x,(x,i)=>S.local(c,x,p.y[i]));return {...s,...S.grid(uv.map(q=>q[0]),uv.map(q=>q[1]),p.z,c),known:undefined,frame:frameOf(c)}});told();W.say('The survey has '+nx+' × '+ny+' traces, '+step+' m apart.'+(two?' It is now a 3D survey.':''));
});
W.click('sfBuild',async()=>{
 const why=K.why();if(why)throw Error(why);refresh();if(!result)throw Error($('sfNote').textContent);const q=result,c=D.c,z=Math.max(...q.rows.map(r=>r[0]))+c.water,t=q.rows.reduce((s,r,k)=>s+2000*((q.rows[k+1]?.[0]??r[0])-r[0])/r[1],2000*c.water/1500),shape=JSON.stringify({list:q.list});
 if(shape.length>1.9e6)throw Error('These surfaces need too much space in the project. Use fewer surfaces.');for(const r of q.rows)if(!(r[3]<r[1]*Math.sqrt(.75)))throw Error('Vs must be below 0.86 Vp. Check the rock properties.');
 const ns=c.domain==='Depth'?Math.ceil(1.25*z/c.dz):Math.ceil((1.25*t+100)/c.dt);W.say('Building the model…');
 await K.apply({structure:'Flat layers',overridePreset:false,relief:0,fault:0,geoHistory:'',customBodies:[],customFaults:q.cut.map(({x,y,strike,dip,throw:d,width})=>({x,y,strike,dip,throw:d,width})),layers:q.rows,layerShape:shape,ns:Math.min(20000,Math.max(c.ns,ns))});
 studioReservoirWindow.forget?.();await K.ready();refresh();W.say('The model has '+q.rows.length+' layers'+(q.cut.length?' and '+q.cut.length+(q.cut.length>1?' faults':' fault'):'')+'. Undo brings the old model back.');
});
function xyz(s=current()){if(!s)throw Error('Choose a surface first.');const q=own(s),out=['# '+s.name+', '+(s.domain==='Time'?'two-way time in ms':'depth in m')+(studioMapping.crs?', '+studioMapping.crs:''),'# X Y Z'];S.nodes(s,q,(k,u,v)=>{const a=s.frame.az*Math.PI/180;out.push((s.frame.x0+u*Math.sin(a)+v*Math.cos(a)).toFixed(2)+' '+(s.frame.y0+u*Math.cos(a)-v*Math.sin(a)).toFixed(2)+' '+s.z[k].toFixed(3))});download(s.name.replace(/[^\w-]+/g,'-')+'.xyz',[out.join('\n')+'\n'],'text/plain')}
W.click('sfXyz',()=>xyz());W.hooks.open=refresh;
for(const e of ['seismodel-generated','studio-wells','studio-units'])document.addEventListener(e,()=>{if(W.box.open)refresh()});
K.report.push({id:'surfaces',name:'Surfaces',when:()=>list.length>0,make(p){p.heading('Surfaces').table(list.map(s=>{const [a,b]=K.range(s.z),t=s.domain==='Time',L=v=>t?Math.round(v)+' ms':studioMapping.len(v)+' '+studioMapping.name;return [s.name,s.source||'Tracked',L(a),L(S.mean(s.z)),L(b)]}),['Surface','Source','Shallowest','Mean','Deepest'],[2,2,1,1,1])}});
return {
 open:W.open,add,remove,onto,xyz,refresh,get list(){return list},get result(){return result},get faults(){return faults},
 record:()=>list.length?{list:list.map(({id,name,domain,source,colour,use,gx,gy,z,frame})=>({id,name,domain,source,colour,use,gx,gy,frame,z:S.pack(z)}))}:undefined,
 validate(o){
  if(o===undefined||o===null)return [];const bad=()=>{throw Error('Invalid surfaces in this project.')};if(!Array.isArray(o.list)||o.list.length>MOST)bad();
  return o.list.map((s,i)=>{const f=s?.frame;if(!s||!['Time','Depth'].includes(s.domain)||![s.gx,s.gy].every(n=>Number.isInteger(n)&&n>0&&n<=2000)||s.gx*s.gy>1e6||!f||![f.x0,f.y0,f.az,f.lx,f.ly].every(Number.isFinite)||f.lx<0||f.ly<0||typeof s.z!=='string'||s.z.length!==4*Math.ceil(4*s.gx*s.gy/3))bad();let z;try{z=S.unpack(s.z)}catch{bad()}if(!z.every(Number.isFinite))bad();
   return {id:/^[\w-]{1,64}$/.test(s.id)?s.id:crypto.randomUUID(),name:String(s.name||'Surface '+(i+1)).slice(0,60),domain:s.domain,source:String(s.source||'').slice(0,120),colour:/^#[0-9a-f]{6}$/i.test(s.colour)?s.colour:K.COLOURS[i%8],use:s.use!==false,gx:s.gx,gy:s.gy,z,frame:{x0:f.x0,y0:f.y0,az:f.az,lx:f.lx,ly:f.ly}}});
 },
 restore(a){list=a;for(const id of [...raw.keys()])if(!a.some(s=>s.id===id))raw.delete(id);told(false)}
};
})();
window.studioSurfaces=studioSurfaces;

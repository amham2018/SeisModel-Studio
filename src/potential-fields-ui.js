/* Gravity and magnetics window: the readings of an airborne, marine or ground survey over the present earth. */
const studioFields=(()=>{
'use strict';
const K=studioKit,F=K.field,P=potentialFields,R=earthModels.rocks,look=studioLook(()=>W.redraw(),{name:'Palette'}),chi=new Map();let run=null,job=0;
const TONES={gravity:K.COLOURS[0],magnetic:K.COLOURS[1],gradient:K.COLOURS[2]},NAMES={gravity:['Gravity','mGal'],magnetic:['Magnetic field','nT'],gradient:['Vertical gravity gradient','E']};
const W=K.dialog({id:'fieldsWindow',title:'Gravity and magnetics',tabs:[['line','Along the line'],['map','Maps'],['rocks','Rocks']],
 side:F.head('Survey')+F.grid(F.number('gfHeight','Height above the sea (m)',100,{min:0,max:10000,hint:'Of the sensor. Sea level or the ground: 0'}),F.number('gfNoise','Noise (mGal)',0,{min:0,max:20}),F.number('gfNoiseM','Noise (nT)',0,{min:0,max:200}),F.number('gfSeed','Noise number',1,{min:1,max:9999,step:1}))+
  F.grid(F.choice('gfWater','Sea water',[['free','As it is: free air'],['fill','Replaced by rock: Bouguer']],{wide:true}),F.number('gfFill','Density of that rock (g/cm³)',2.3,{min:1.5,max:3.2}))+
  F.head('Magnetic field of the Earth')+F.grid(F.number('gfField','Strength (nT)',48000,{min:20000,max:70000}),F.number('gfDip','Inclination (°)',60,{min:-90,max:90,hint:'90 at the north magnetic pole, 0 at the magnetic equator'}),F.number('gfTurn','Direction from the inline (°)',0,{min:-180,max:180,hint:'Of magnetic north, turned towards the crosslines'}))+
  F.head('What makes it')+F.grid(F.choice('gfOut','Compare with the earth without',[['','–']],{wide:true}))+F.button('gfRun','Calculate',{main:true})+F.note('gfNote')+'<p>The level of every curve is that of an earth with the mean rock at each depth. Rocks at the edges run on for about a third of the length of the model.</p>',
 main:'<div data-in="line" class="gfLine">'+F.plot('gfCurve','Gravity along the line')+F.plot('gfMag','Magnetic field along the line')+F.plot('gfEarth','Density of the section')+'</div><div data-in="map" class="skPair">'+F.plot('gfMapG','Map of gravity')+F.plot('gfMapM','Map of the magnetic field')+F.plot('gfMapD','Map of the vertical gravity gradient')+F.plot('gfMapW','Map of the share of one rock')+'</div><div data-in="rocks" id="gfTable" class="skPair" style="display:block;overflow:auto"></div>',
 foot:F.button('gfCsv','Save readings')+F.button('gfMain','To main window')});
const why=()=>!D?'Generate a model first.':'',chiOf=r=>chi.has(r)?chi.get(r):P.susceptibility[R[r]]??1e-4;
// The earth on cells: a detailed earth or grid as it is, a layered model sampled in depth. Large volumes are averaged to fewer cells.
function* cells(c){
 const g=c.importGrid;
 if(g){const jx=Math.ceil(g.nx/(g.ny>1?200:4000)),jy=Math.ceil(g.ny/200),jz=Math.ceil(g.nz/(g.ny>1?110:600)),nx=Math.floor(g.nx/jx),ny=Math.floor(g.ny/jy),nz=Math.floor(g.nz/jz),rho=new Float32Array(nx*ny*nz),rocks=g.rocks?new Uint8Array(nx*ny*nz):null;
  for(let y=0;y<ny;y++){for(let x=0;x<nx;x++)for(let z=0;z<nz;z++){let s=0,k=0;for(let b=0;b<jy;b++)for(let a=0;a<jx;a++)for(let d=0;d<jz;d++){const i=((y*jy+b)*g.nx+x*jx+a)*g.nz+z*jz+d;s+=g.rhoValues?g.rhoValues[i]:.31*g.values[i]**.25;k++}const o=(y*nx+x)*nz+z;rho[o]=s/k;if(rocks)rocks[o]=g.rocks[((y*jy+(jy>>1))*g.nx+x*jx+(jx>>1))*g.nz+z*jz+(jz>>1)]}if(!(y%8))yield y/ny*.1}
  return {nx,ny,nz,dx:g.dx*jx,dy:(g.dy||g.dx)*jy,dz:g.dz*jz,rho,rocks,wet:i=>rocks?rocks[i]===0:rho[i]<1.1};
 }
 const jx=Math.ceil(c.nx/(c.ny>1?160:1200)),jy=Math.ceil(c.ny/160),nx=Math.max(2,Math.floor((c.nx-1)/jx)+1),ny=Math.floor((c.ny-1)/jy)+1,nz=c.ny>1?90:240,dz=c.maxDepth/nz,rho=new Float32Array(nx*ny*nz),deep=new Uint8Array(nx*ny*nz);
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const col=earthColumn(c,Math.min(c.nx-1,x*jx),Math.min(c.ny-1,y*jy)),last=col.bounds.at(-1);for(let z=0;z<nz;z++){const d=(z+.5)*dz,o=(y*nx+x)*nz+z,v=earthMaterial(c,col,d);rho[o]=v[1];deep[o]=d<col.water?0:d>=last?2:1}if(x%64===0&&!(y%8))yield (y*nx+x)/(nx*ny)*.1}
 return {nx,ny,nz,dx:c.dx*jx,dy:c.dy*jy,dz,rho,rocks:null,deep,wet:i=>!deep[i]};
}
function rocks(){
 const g=D?.c.importGrid;if(rocks.c===D?.c)return;rocks.c=D?.c;const was=$('gfOut').value;if(!g?.rocks){$('gfOut').replaceChildren(new Option('Needs a detailed earth',''));$('gfOut').disabled=true;return}
 const n=new Map();for(let i=0;i<g.rocks.length;i+=3)n.set(g.rocks[i],(n.get(g.rocks[i])||0)+1);n.delete(0);const have=[...n.keys()].sort((a,b)=>n.get(b)-n.get(a)),first=['Salt','Basalt','Intrusion','Massive sulphide','Basement'].find(r=>n.has(R.indexOf(r)));
 $('gfOut').disabled=false;$('gfOut').replaceChildren(new Option('Nothing',''),...have.map(r=>new Option(R[r],r)));$('gfOut').value=have.includes(Number(was))&&was?was:first?R.indexOf(first):'';
}
function* work(c,o){
 const m=yield* cells(c),n=m.rho.length;m.chi=new Float32Array(n);for(let i=0;i<n;i++)m.chi[i]=m.wet(i)?0:m.rocks?chiOf(m.rocks[i]):m.deep?m.deep[i]===2?P.susceptibility.Basement:2e-4:2e-4;const show=m.rho.slice();if(o.fill)for(let i=0;i<n;i++)if(m.wet(i))m.rho[i]=o.fill;
 const part=function*(q,a,b){const it=P.respond(q,o);let s;while(!(s=it.next()).done)yield a+(b-a)*s.value;return s.value},all=yield* part(m,.1,o.out?.55:1),less=o.out?yield* part(P.without(m,o.out),.55,1):null;
 const rand=(()=>{let s=o.seed*7919;return ()=>{const u=()=>{s=(s*1664525+1013904223)>>>0;return (s+.5)/4294967296};return Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u())}})(),clean={gravity:all.gravity.slice(),magnetic:all.magnetic.slice()};
 for(let i=0;i<all.gravity.length;i++){all.gravity[i]+=o.noise*rand();all.magnetic[i]+=o.noiseM*rand()}
 return {m:{...m,rho:show},all,less,clean,o,model:D};
}
async function start(){
 if(why())throw Error(why());rocks();const me=++job,alive=()=>me===job&&W.box.open,o={height:K.read('gfHeight'),field:K.read('gfField'),inclination:K.read('gfDip'),direction:K.read('gfTurn'),noise:K.read('gfNoise'),noiseM:K.read('gfNoiseM'),seed:K.read('gfSeed'),fill:$('gfWater').value==='fill'?K.read('gfFill'):0,out:Number($('gfOut').value)||0};$('gfRun').disabled=true;W.redraw();
 try{const r=await K.slices(work(D.c,o),{alive,tell:v=>W.say('Calculating, '+Math.round(100*v)+' %')});if(!alive())return;run=r;note();table();W.say('')}catch(e){if(alive())throw e}finally{if(me===job){$('gfRun').disabled=false;W.redraw()}}
}
const span=a=>{let lo=Infinity,hi=-Infinity;for(const v of a){if(v<lo)lo=v;if(v>hi)hi=v}return [lo,hi]},row=()=>{const r=run,c=D.c;return Math.round(K.clip(num('iy')||0,0,c.ny-1)/Math.max(1,c.ny-1)*(r.m.ny-1))},line=(a,y=row())=>a.subarray(y*run.m.nx,(y+1)*run.m.nx);
function note(){const r=run,[a,b]=span(r.clean.gravity),[c,d]=span(r.clean.magnetic),name=r.o.out&&R[r.o.out],p=q=>K.fmt(q,3);let t='Gravity varies by '+p(b-a)+' mGal and the magnetic field by '+p(d-c)+' nT.';if(name){let g=0,m=0;for(let i=0;i<r.clean.gravity.length;i++){const u=r.clean.gravity[i]-r.less.gravity[i],v=r.clean.magnetic[i]-r.less.magnetic[i];if(Math.abs(u)>Math.abs(g))g=u;if(Math.abs(v)>Math.abs(m))m=v}t+=' '+name+' alone gives up to '+p(g)+' mGal and '+p(m)+' nT.'}$('gfNote').textContent=t.replace(/ -/g,' −')}
function table(){
 const r=run,m=r.m,box=$('gfTable');if(!m.rocks){box.innerHTML='<p>Layered models have no list of rocks. Their deepest layer counts as basement with a susceptibility of 0.01, and the layers above it as sediment with 0.0002. Open a detailed earth to set every rock.</p>';return}
 const s=new Map();for(let i=0;i<m.rocks.length;i++){const q=m.rocks[i];if(!q)continue;let e=s.get(q);if(!e)s.set(q,e=[0,0]);e[0]++;e[1]+=m.rho[i]}
 K.table(box,['Rock','Share','Mean density (g/cm³)','Susceptibility (SI)'],[...s].sort((a,b)=>b[1][0]-a[1][0]).map(([q,[n,d]])=>[R[q],K.fmt(100*n/m.rocks.length,2)+' %',(d/n).toFixed(2),'']));
 [...s].sort((a,b)=>b[1][0]-a[1][0]).forEach(([q],i)=>{const n=document.createElement('input');n.type='number';n.step='any';n.value=chiOf(q);n.style.cssText='width:120px;margin:0';n.setAttribute('aria-label','Susceptibility of '+R[q].toLowerCase());n.onchange=()=>{const v=Number(n.value);if(n.value===''||!Number.isFinite(v)||Math.abs(v)>10){n.value=chiOf(q);return}chi.set(q,v);W.guard(start)()};box.querySelectorAll('tbody tr')[i].lastElementChild.replaceChildren(n)});
}
function curves(id,key,extra){
 const r=run,m=r.m,a=line(r.all[key]),b=r.less&&line(r.less[key]),[lo,hi]=span(b?[...a,...b]:a),pad=(hi-lo||1)*.08,L=(m.nx-1)*m.dx/1000,f=K.plot(id,NAMES[key][0]+(key==='gravity'?r.o.fill?', Bouguer':', free air':'')+' ('+NAMES[key][1]+')',{x:[0,L],y:[hi+pad,lo-pad],xlabel:'',ylabel:NAMES[key][1],L:64,R:20});
 f.inside(c=>{c.strokeStyle=K.css('--line2');c.beginPath();c.moveTo(f.L,f.Y(0));c.lineTo(f.L+f.W,f.Y(0));c.stroke()});if(b)K.curve(f,m.nx,i=>i*m.dx/1000,i=>b[i],K.css('--muted'),2,[6,4]);K.curve(f,m.nx,i=>i*m.dx/1000,i=>a[i],TONES[key],2.4);f.axes();if(b)K.names(f,[['All rocks',TONES[key]],['Without '+R[r.o.out].toLowerCase(),K.css('--muted')]]);
}
function map(id,key,a,title){
 const r=run,m=r.m,f=K.plot(id,title,{x:[0,(m.nx-1)*m.dx/1000],y:[(m.ny-1)*m.dy/1000,0],xlabel:'Along inline (km)',ylabel:'Across (km)',L:52,R:8}),[lo,hi]=span(a),tone=t=>{const l=paletteLUT('viridis'),q=3*Math.round(255*K.clip(t,0,1));return [l[q],l[q+1],l[q+2]]};K.cells(f,m.nx,m.ny,(i,j)=>tone((a[j*m.nx+i]-lo)/(hi-lo||1)),true);
 f.axes();const y=row();f.inside(c=>{c.strokeStyle='#fff';c.setLineDash([5,4]);c.beginPath();c.moveTo(f.L,f.Y(y*m.dy/1000));c.lineTo(f.L+f.W,f.Y(y*m.dy/1000));c.stroke();c.setLineDash([])});K.scale(f,lo,hi,t=>tone(t).join(),' '+NAMES[key][1]);
}
W.hooks.draw=()=>{
 const r=run,flat=!r||r.m.ny<2;$('gfFill').closest('label').hidden=$('gfWater').value!=='fill';$('gfCsv').disabled=!r;$('gfMain').hidden=flat;
 const ids={line:['gfCurve','gfMag','gfEarth'],map:['gfMapG','gfMapM','gfMapD','gfMapW'],rocks:[]}[W.tab];if(!r||W.tab==='map'&&flat){for(const id of ids)K.message(K.plot(id,'',{x:[0,1],y:[1,0]}),!r?$('gfRun').disabled?'Calculating…':why()||'Press Calculate.':'A line has no map. Open a 3D earth.');return}
 if(W.tab==='line'){
  curves('gfCurve','gravity');curves('gfMag','magnetic');const m=r.m,o=row()*m.nx*m.nz,f=K.plot('gfEarth','Density (g/cm³)',{x:[0,(m.nx-1)*m.dx/1000],y:[0,m.nz*m.dz/1000],xlabel:'Along inline (km)',ylabel:'Depth (km)',L:64,R:20}),l=paletteLUT('viridis'),all=Float32Array.from(m.rho.subarray(o,o+m.nx*m.nz)).filter(v=>v>1.1).sort(),lo=all[Math.floor(.01*all.length)]||1.5,hi=all[Math.floor(.99*(all.length-1))]||3,tone=t=>{const q=3*Math.round(255*K.clip(t,0,1));return [l[q],l[q+1],l[q+2]]};
  K.cells(f,m.nx,m.nz,(i,j)=>{const v=m.rho[o+i*m.nz+m.nz-1-j];return v<1.1?[120,170,205]:tone((v-lo)/(hi-lo||1))},true);f.axes();K.scale(f,lo,hi,t=>tone(t).join());
 }
 if(W.tab==='map'){map('gfMapG','gravity',r.all.gravity,'Gravity');map('gfMapM','magnetic',r.all.magnetic,'Magnetic field');map('gfMapD','gradient',r.all.gradient,'Vertical gravity gradient');if(r.less)map('gfMapW','gravity',r.clean.gravity.map((v,i)=>v-r.less.gravity[i]),'Gravity of '+R[r.o.out].toLowerCase()+' alone');else K.message(K.plot('gfMapW','',{x:[0,1],y:[1,0]}),'Choose a rock to take out.')}
};
W.hooks.change=e=>{if(e.target.id==='gfWater')W.redraw();if(run&&e.target.id.startsWith('gf'))W.guard(start)()};
W.hooks.tab=()=>W.redraw();
W.hooks.open=()=>{rocks();if(run?.model!==D&&!$('gfRun').disabled){run=null;if(!why())W.guard(start)()}};W.hooks.close=()=>{if($('gfRun').disabled){job++;$('gfRun').disabled=false}};
W.click('gfRun',start);
W.click('gfCsv',()=>{const r=run,m=r.m;K.csv('gravity-magnetics.csv',[['x_m','y_m','height_m','gravity_mgal','gravity_gradient_eotvos','magnetic_nt',...(r.less?['gravity_without_rock_mgal','magnetic_without_rock_nt']:[])],...Array.from({length:m.nx*m.ny},(_,i)=>[(i%m.nx*m.dx).toFixed(1),(Math.floor(i/m.nx)*m.dy).toFixed(1),r.o.height,...[r.all.gravity[i],r.all.gradient[i],r.all.magnetic[i],...(r.less?[r.less.gravity[i],r.less.magnetic[i]]:[])].map(v=>v.toPrecision(6))])])});
W.click('gfMain',()=>{const r=run,m=r.m,l=paletteLUT('viridis'),pan=(key,a,title)=>{const [lo,hi]=span(a);return {w:m.nx,h:m.ny,get:(i,j)=>a[j*m.nx+i],title,lo,hi,color:t=>{const q=3*Math.round(255*K.clip(t,0,1));return [l[q],l[q+1],l[q+2]]},xlabel:'Along inline (km)',ylabel:'Across (km)',x:i=>i*m.dx/1000,y:j=>j*m.dy/1000,sx:m.dx/1000,ux:'km',sy:m.dy/1000,uy:'km',unit:NAMES[key][1]}};studioResults.send('Gravity and magnetics',[pan('gravity',r.all.gravity,'Gravity (mGal)'),pan('magnetic',r.all.magnetic,'Magnetic field (nT)')])});
return {open:W.open,start,box:W.box,pick:W.pick,get run(){return run}};
})();
window.studioFields=studioFields;

// Reservoir model window: zone, rock types, porosity, fluid and volumes, then the seismic of the result.
const studioReservoirModel=(()=>{
'use strict';
const box=$('propertyWindow'),P=studioProperty,all=q=>[...box.querySelectorAll(q)],clip=(v,a,b)=>Math.max(a,Math.min(b,v)),css=k=>getComputedStyle(document.documentElement).getPropertyValue(k).trim(),fmt=(v,d=3)=>Number(v.toPrecision(d)).toLocaleString('en-US');
const TABS={zones:'Zone',rock:'Rock types',pore:'Porosity',fluid:'Fluid',volumes:'Volumes'},ROCK=['#d9a62a','#8aa06a','#6b7480'],NAMES=['Sand','Silty sand','Shale'],INPUTS=[...$('pmForm').querySelectorAll('input,select')],KINDS={contact:'Contact',top:'Top depth',share:'Sand share',phi:'Porosity',sw:'Saturation',factor:'Volume factor'};
let tab='zones',owner=null,g=null,gkey='',m=null,o=null,wells=[],guides=new Map(),keep={},keepKey='',turn=0,line=null,rows=null,ranks=null,jobs=[],holding=false,yaw=-32,pitch=28,wait=0;
const say=(t,bad)=>{$('pmStatus').textContent=t;$('pmStatus').style.color=bad?'var(--ws-danger)':''},model=()=>D&&!D.c.importGrid&&!D.c.regional?D.c:null,plan=(t,bad)=>{$('pmPlan').textContent=t;$('pmPlan').style.color=bad?'var(--ws-danger)':''};
const why=()=>!D?'Generate a model first.':busy||liveDirty?'Wait until the model is up to date.':D.c.importGrid?'An imported grid has no beds. Unload it to use this window.':D.c.regional?'Choose Inspired models first. The regional model has its own horizons.':D.c.layers.length<2?'The model needs at least two beds.':'';
// Everything else in the geology. A saved reservoir date belongs to older rock, so it is left out.
const others=c=>{try{return JSON.parse(c.geoHistory||'[]').filter(a=>!['state','property'].includes(a.type))}catch{return []}},saved=c=>{try{return JSON.parse(c.geoHistory||'[]').find(a=>a.type==='property')}catch{return null}};
const net=k=>o.clay[k]<=o.cutClay,range=()=>({shape:val('pmShape'),long:num('pmLong'),short:g.line?num('pmLong'):num('pmShort'),az:g.line?0:num('pmAz'),nugget:num('pmNug')/100});
function read(){
 const p=[0,1,2].map(i=>num('pmP'+i)/100),v=range(),vertical=Math.max(.3,num('pmVert')*g.nz/g.mean),crest=Math.min(...g.first.filter(a=>a>=0)),deep=Math.max(...g.base.filter(a=>a>=0)),edge=Math.min(...g.first.filter((a,p)=>a>=0&&(p%g.nx===0||p%g.nx===g.nx-1||!g.line&&(p<g.nx||p>=g.first.length-g.nx)))),auto=Math.round((edge-crest>5?crest+.8*(edge-crest):crest+.4*(deep-crest))+g.water),none=val('pmFluid')==='None';$('pmContact').placeholder='Automatic: '+auto;
 return {method:val('pmMethod'),shares:[0,1,2].map(i=>num('pmS'+i)),rock:{...v,vertical},pore:{...v,long:.7*v.long,short:.7*v.short,vertical:.7*vertical},mean:p,sd:[0,1,2].map(i=>num('pmD'+i)/100),low:.002,high:.4,clay:[0,1,2].map(i=>num('pmC'+i)/100),seed:num('pmSeed'),wells:$('pmWells').checked?wells:[],guide:null,follow:num('pmRho'),
  fluid:val('pmFluid'),contact:none?-1:(($('pmContact').value===''?auto:num('pmContact'))-g.water),sw:num('pmSw')/100,transition:num('pmTrans'),factor:num('pmFactor'),cutPhi:num('pmCutPhi')/100,cutClay:num('pmCutClay')/100,crest,deep};
}
const unsure=()=>({contact:num('pmU0'),top:num('pmU1'),share:num('pmU2')/100,phi:num('pmU3')/100,sw:num('pmU4')/100,factor:num('pmU5'),pattern:$('pmPattern').checked&&o.method==='Simulate'});
const paused=()=>new Promise(r=>setTimeout(r));
async function geometry(c,id){
 const q={layer:num('pmLayer'),last:Math.max(num('pmLayer'),num('pmLast')),size:num('pmSize'),layers:num('pmLayers'),width:num('pmWidth')},key=[JSON.stringify(q),JSON.stringify(others(c)),JSON.stringify(c.layers),c.nx,c.ny,c.dx,c.dy,c.water,c.seed].join('|');if(key===gkey&&g)return;
 g=m=null;guides.clear();const it=P.grid({...c,geoHistory:JSON.stringify(others(c))},q);let from=performance.now();
 for(;;){const r=it.next();if(r.done){g=r.value;break}if(performance.now()-from>40){plan('Following the beds, '+Math.round(100*r.value)+'%…');await paused();if(id!==turn)throw null;from=performance.now()}}
 if(!(g.mean>0))throw Error('This zone is not in the model.');gkey=key;keepKey='';wells=wellCells(c);
}
/* Wells: logs become rock type and porosity of the cells that the path meets. */
const read0=new WeakMap();
function wellCells(c){
 const out=new Map();for(const w of studioWells.list){if(!w.log)continue;let l=read0.get(w.log);if(l===undefined)read0.set(w.log,l=P.logRock(studioWells.curves(w)));if(!l)continue;
  const jump=Math.max(1,Math.floor(l.length/12000));for(let i=0;i<l.length;i+=jump){const a=l[i];if(!a)continue;const p=studioWells.spot(w,a.md,c),z=p.z-c.water,lo=g.span?.[0]??(g.span=[Math.min(...g.first.filter(v=>v>=0))-5,Math.max(...g.base.filter(v=>v>=0))+5])[0];if(z<lo||z>g.span[1])continue;
   const q=P.find(g,p.u,p.v,z);if(!q)continue;const id=P.cellOf(g,q);let s=out.get(id);if(!s)out.set(id,s={...q,well:w.name,n:[0,0,0],phi:0,m:0});s.n[a.kind]++;if(a.phi!==null){s.phi+=a.phi;s.m++}}}
 return [...out.values()].map(s=>({i:s.i,j:s.j,k:s.k,well:s.well,kind:s.n.indexOf(Math.max(...s.n)),phi:s.m?s.phi/s.m:null}));
}
const wellNames=()=>[...new Set(wells.map(w=>w.well))];
function guide(kind){
 if(!kind)return null;if(guides.has(kind))return guides.get(kind);const c=D.c,L=g.nx*g.ny,a=new Float32Array(L).fill(NaN);
 if(kind==='deep')for(let p=0;p<L;p++)a[p]=-g.first[p];
 else{if(!D.arr)throw Error('The amplitude map needs a survey in memory.');const step=verticalStep(c),depth=c.domain==='Depth';for(let j=0;j<g.ny;j++)for(let i=0;i<g.nx;i++){const p=j*g.nx+i;if(!(g.first[p]>=0))continue;const u=(i+.5)*g.dx,v=g.line?0:(j+.5)*g.dy,at=z=>(depth?z:studioWells.modelTwt(c,{u,v},z))/step,k0=Math.floor(at(g.first[p]+c.water)),k1=Math.ceil(at(g.base[p]+c.water)),x=clip(Math.round(u/c.dx),0,c.nx-1),y=clip(Math.round(v/c.dy),0,c.ny-1),off=index(c,x,y,0)*c.ns;let s=0,n=0;for(let k=Math.max(0,k0);k<=Math.min(c.ns-1,k1);k++){s+=D.arr[off+k]**2;n++}if(n)a[p]=Math.sqrt(s/n)}}
 let s=0,n=0;for(const v of a)if(v===v){s+=v;n++}const mean=s/(n||1);s=0;for(const v of a)if(v===v)s+=(v-mean)**2;const sd=Math.sqrt(s/(n||1))||1,out=a.map(v=>v===v?clip((v-mean)/sd,-3,3):0);guides.set(kind,out);return out;
}
function rowsShown(){const flat=!!g?.line||!!model()&&model().ny<2;all('[data-pm]').forEach(n=>{n.hidden=n.dataset.pm!==tab});all('[data-wide]').forEach(n=>{n.hidden=flat});all('[data-flat]').forEach(n=>{n.hidden=!flat});all('[data-guide]').forEach(n=>{n.hidden=!val('pmGuide')});all('.pmGrid').forEach(n=>n.classList.toggle('pmFlat',flat));for(const b of $('pmTabs').children)b.setAttribute('aria-selected',String(b.dataset.tab===tab))}
const ready=on=>{for(const id of ['pmApply','pmSpace','pmCsv','pmPng','pmRun','pmDrill'])$(id).disabled=!on};
async function refresh(){
 const id=++turn,c=model(),bad=why();rowsShown();if(bad){g=m=null;gkey='';ready(false);plan(bad);draw();return}
 const wrong=INPUTS.find(n=>!n.checkValidity()||n.type==='number'&&n.value===''&&n.id!=='pmContact');if(wrong){ready(false);plan((wrong.getAttribute('aria-label')||wrong.closest('label').firstChild.textContent.trim())+': '+(wrong.validationMessage||'enter a number.'),true);return}
 try{
  await geometry(c,id);o=read();o.guide=guide(val('pmGuide'));const key=JSON.stringify([o.rock,o.pore,o.wells]);if(key!==keepKey){keep={};keepKey=key}
  m=P.build(g,o,keep);if(!holding&&rows?.key!==volumeKey())clearRun();ready(true);$('pmLine').max=Math.max(0,g.ny-1);notes();draw();seismic(id);
 }catch(e){if(e&&id===turn){m=null;ready(false);plan(e.message,true);draw()}}
}
const later=()=>{clearTimeout(wait);wait=setTimeout(refresh,160)},volumeKey=()=>[gkey,JSON.stringify({...o,guide:val('pmGuide'),wells:o.wells.length,frame:0}),JSON.stringify(unsure()),num('pmModels')].join('|');
function notes(){
 const n=[0,0,0];for(const p of wells)n[p.kind]++;const names=wellNames(),L=(names.length===1?'1 well':names.length+' wells');$('pmMeasure').disabled=!wells.length;
 $('pmWellNote').textContent=names.length?L+' with logs in this zone: '+names.slice(0,6).join(', ')+(names.length>6?'…':'')+'.':studioWells.list.length?'No well has a gamma log in this zone. Rock types come from gamma, porosity from density or velocity.':'No wells yet. Add them in Interpretation → Wells, or drill practice wells.';
 const v=P.volumes(g,m,o);plan(({zones:()=>g.nx+(g.line?'':' × '+g.ny)+' × '+g.nz+' cells, '+(g.nx*g.ny*g.nz).toLocaleString('en-US')+' in all. Mean thickness '+fmt(g.mean)+' m, cells '+fmt(g.mean/g.nz,2)+' m thick.',rock:()=>{const s=[0,0,0];for(const k of m.kind)s[k]++;return NAMES.map((a,i)=>a+' '+Math.round(100*s[i]/m.kind.length)+'%').join(', ')+'.'+(o.wells.length?' The model has the logged rock at every well.':'')},pore:()=>'Velocity and density follow from rock type, porosity, fluid and depth.',fluid:()=>o.fluid==='None'?'All rock holds brine.':'Contact at '+Math.round(o.contact+g.water)+' m, crest at '+Math.round(o.crest+g.water)+' m.'+(v.held>0?'':' There is no net rock above the contact.'),volumes:()=>o.fluid==='None'?'Choose a fluid first.':'Volumes count net rock above the contact, cell by cell.'})[tab]());
}
/* The model with this reservoir, as an event of the geological history. */
function event(fluid=val('pmFluid')){
 const c=model(),e=geologyHistory.create('property',c,{layer:g.layer,last:g.last,fluid,contact:Math.max(0,o.contact),sw:num('pmSw'),transition:o.transition,cutPhi:num('pmCutPhi'),cutClay:num('pmCutClay'),sand:num('pmC0'),silt:num('pmC1'),mud:num('pmC2'),frame:val('pmFrame'),mixing:val('pmMixing'),mineral:num('pmMineral')});
 e.data={...P.data(g,m),set:Object.fromEntries(INPUTS.map(n=>[n.id,n.type==='checkbox'?n.checked:n.value]))};return e;
}
const withModel=fluid=>{const c=model();return {...c,geoHistory:JSON.stringify([...others(c),event(fluid)])}};
/* Synthetic of the section with the fluid and with brine, in short steps. */
async function seismic(id=turn){
 if(!m||!box.open||!['pore','fluid'].includes(tab))return;const c=model(),y=rowOf(c),key=[gkey,JSON.stringify(event().p),JSON.stringify(o.shares),o.seed,m.phi.reduce((a,b)=>a+b,0),val('pmFrame'),y].join();
 try{
  if(line?.key!==key)line={key,made:{}};const mine=line;for(const fluid of tab==='fluid'&&o.fluid!=='None'?[o.fluid,'None']:[o.fluid]){if(mine.made[fluid])continue;const q=withModel(fluid);geologyHistory.read(q);const a=new Float32Array(q.nx*q.ns);for(let x=0;x<q.nx;x+=6){const e=Math.min(q.nx,x+6);a.set(traceBlock(q,y*q.nx+x,y*q.nx+e),x*q.ns);await paused();if(id!==turn||line!==mine||!box.open)return}mine.made[fluid]=a;mine.time??=[times(q,y,0),times(q,y,1)]}
  draw();
 }catch(e){say(e.message,true)}
}
const rowOf=c=>g.line?0:clip(Math.round((at()+.5)*g.dy/c.dy),0,c.ny-1),at=()=>g.line?0:clip(num('pmLine'),0,g.ny-1);
function times(c,y,side){const z=side?o.deep:o.crest;return c.domain==='Depth'?z+c.water:studioWellTie.modelTime?(()=>{const t=studioWellTie.modelTime(c,c.nx>>1,y);return wellTie.lerp(t.z,t.t,Math.min(z+c.water,t.z.at(-1)))})():0}

/* Uncertainty, shared by a few workers. */
function clearRun(){rows=ranks=null;all('[data-case]').forEach(b=>{b.disabled=true})}
const stop=()=>{for(const w of jobs)w.terminate();jobs=[];$('pmRun').hidden=false;$('pmStop').hidden=$('pmProgress').hidden=true};
function calculate(){
 if(!m||jobs.length)return;if(o.fluid==='None'){say('Choose a fluid first.',true);return}const u=unsure(),n=num('pmModels'),key=volumeKey(),count=Math.min(4,Math.max(1,(navigator.hardwareConcurrency||2)-1),Math.ceil(n/20)),bare={nx:g.nx,ny:g.ny,nz:g.nz,dx:g.dx,dy:g.dy,pieces:g.pieces},url=URL.createObjectURL(new Blob(['const P=('+propertyLibrary+')();onmessage=e=>{const {g,o,u,from,to,rank}=e.data;try{let t=0;const rows=P.chances(g,o,u,from,to,n=>{const now=Date.now();if(now-t>150){t=now;postMessage({n})}});postMessage({rows,rank:rank?P.reach(g,o,u):null})}catch(x){postMessage({error:x.message})}}'],{type:'text/javascript'})),done=Array(count).fill(0),out=[],from=performance.now();let left=count;
 $('pmRun').hidden=true;$('pmStop').hidden=$('pmProgress').hidden=false;$('pmProgress').value=0;say('Building '+n+' models…');clearRun();
 for(let i=0;i<count;i++){const w=new Worker(url),a=Math.floor(i*n/count),b=Math.floor((i+1)*n/count);jobs.push(w);w.onerror=e=>{stop();say(e.message||'The calculation failed.',true)};
  w.onmessage=({data})=>{if(data.error){stop();say(data.error,true);return}if(data.n){done[i]=data.n;$('pmProgress').value=done.reduce((s,v)=>s+v,0)/n;return}done[i]=b-a;out.push(...data.rows);if(data.rank)ranks=data.rank;if(--left)return;stop();if(key!==volumeKey()){ranks=null;say('The inputs changed. Calculate again.',true);return}
   out.sort((p,q)=>p.j-q.j);rows={key,start:o,middle:P.volumes(g,m,o).place,list:out,sorted:out.map(r=>r.place).sort((p,q)=>p-q)};all('[data-case]').forEach(q=>{q.disabled=false});say(n+' models in '+((performance.now()-from)/1000).toFixed(1)+' s.');draw()};
  w.postMessage({g:bare,o,u,from:a,to:b,rank:!i})}
 URL.revokeObjectURL(url);
}
// The model nearest to a percentile becomes the model of the window. A deeper top is the same as a higher contact.
async function useCase(p){
 const o=rows.start,want=P.chance(rows.sorted,p),r=rows.list.reduce((a,b)=>Math.abs(b.place-want)<Math.abs(a.place-want)?b:a),name='P'+Math.round(100*p),set=(id,v,d=2)=>{const n=$(id);n.value=clip(+v.toFixed(d),n.min===''?-1e9:Number(n.min),n.max===''?1e9:Number(n.max))},q=P.moved(o,r);
 q.shares.forEach((v,i)=>set('pmS'+i,100*v,3));set('pmSeed',q.seed,0);set('pmContact',o.contact+g.water+r.contact-r.top);for(let i=0;i<3;i++)set('pmP'+i,100*(o.mean[i]+r.phi),3);set('pmSw',100*(o.sw+r.sw),3);set('pmFactor',o.factor+r.factor,4);clearTimeout(wait);holding=true;await refresh();holding=false;rows.key=volumeKey();if(m)say('This is the '+name+' case: model '+(r.j+1)+' with '+amount(P.volumes(g,m,read()).place)+'. Put it in the model to see its seismic.');
}

/* Drawing */
const mix=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t)),ramp=(...s)=>t=>{t=clip(t,0,1)*(s.length-1);const i=Math.min(s.length-2,Math.floor(t));return mix(s[i],s[i+1],t-i)},teal=ramp([236,244,241],[78,164,150],[8,58,74]),earthy=ramp([246,226,170],[196,140,80],[84,50,60]),hex=a=>[1,3,5].map(i=>parseInt(a.slice(i,i+2),16)),kinds=ROCK.map(hex),LIGHT=[214,219,215];
const look=studioLook(()=>draw()),lookP=studioLook(()=>draw(),{velocity:true,name:'Porosity palette'});studioDisplays.add('#pmPSeis',{name:'Seismic with the reservoir',fields:look.fields});studioDisplays.add('#pmFSeis',{name:'Seismic change by the fluid',fields:look.fields});studioDisplays.add('#pmPSec,#pmPMap',{name:'Porosity',fields:lookP.fields});
const poreSpan=()=>lookP.span(0,.35),poreTone=v=>{const [a,b]=poreSpan(),t=clip((v-a)/(b-a),0,1),l=lookP.lut;return l?[...l.slice(3*Math.round(255*t),3*Math.round(255*t)+3)]:teal(t)};
function plot(id,title,{x,y,xlabel='',ylabel='',L=56,R=14,T=26,B=36}){
 const {ctx:c,w,h}=studioPlotCanvas($(id)),W=Math.max(20,w-L-R),H=Math.max(20,h-T-B),X=v=>L+(v-x[0])/(x[1]-x[0])*W,Y=v=>T+(v-y[0])/(y[1]-y[0])*H;c.clearRect(0,0,w,h);c.textAlign='left';c.fillStyle=css('--text');c.font='600 12px '+css('--font');c.fillText(title,L,15);
 return {c,L,T,W,H,X,Y,w,h,used:L+c.measureText(title).width+14,axes(noY){c.strokeStyle=css('--line2')||css('--line');c.lineWidth=1;c.strokeRect(L+.5,T+.5,W-1,H-1);c.font='11px '+css('--font');c.fillStyle=css('--muted');c.textAlign='center';for(const t of studioTicks(Math.min(...x),Math.max(...x),Math.max(2,W/80))){c.fillRect(X(t),T+H,1,4);c.fillText(t,X(t),T+H+16)}c.fillText(xlabel,L+W/2,T+H+30);c.textAlign='right';if(!noY)for(const t of studioTicks(Math.min(...y),Math.max(...y),Math.max(2,H/38))){c.fillRect(L-4,Y(t),4,1);c.fillText(t,L-7,Y(t)+4)}c.save();c.translate(12,T+H/2);c.rotate(-Math.PI/2);c.textAlign='center';c.fillText(ylabel,0,0);c.restore();c.textAlign='left'}};
}
function scaleBar(f,lo,hi,tone){const {c,L,W,T}=f;c.font='11px '+css('--font');const b=c.measureText(hi).width,bar=Math.min(96,L+W-b-6-f.used-c.measureText(lo).width-10);if(bar<24)return;const x=L+W-b-6-bar;c.fillStyle=css('--muted');c.textAlign='left';c.fillText(hi,L+W-b,T-10);c.textAlign='right';c.fillText(lo,x-5,T-10);for(let i=0;i<bar;i++){c.fillStyle='rgb('+tone(i/bar)+')';c.fillRect(x+i,T-18,1.6,8)}c.textAlign='left'}
function names(f,list){const {c,L,W,T}=f;c.font='11px '+css('--font');let e=L+W;for(const [n,colour] of [...list].reverse()){const w=c.measureText(n).width;if(e-w-14<f.used)break;c.textAlign='right';c.fillStyle=css('--text');c.fillText(n,e,T-10);e-=w+14;c.fillStyle=colour;c.fillRect(e,T-19,10,10);e-=12}c.textAlign='left'}
const tag=(c,t,x,y)=>{c.font='600 11px '+css('--font');c.lineWidth=3;c.strokeStyle='#fff';c.strokeText(t,x,y);c.fillStyle='#17211b';c.fillText(t,x,y)};
const km=v=>v/1000,LX=()=>g.nx*g.dx,LY=()=>g.ny*g.dy;
function cells(f,nx,ny,tone){const cv=document.createElement('canvas');cv.width=nx;cv.height=ny;const a=new ImageData(nx,ny);for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const t=tone(i,j);a.data.set(t?[...t,255]:[...LIGHT,255],4*(j*nx+i))}cv.getContext('2d').putImageData(a,0,0);f.c.imageSmoothingEnabled=false;f.c.drawImage(cv,f.L,f.T,f.W,f.H)}
// Where wells meet the zone on the map.
const wellSpots=()=>{const c=model();return studioWells.list.filter(w=>w.show!==false).map(w=>{const p=studioWells.spot(w,(o.crest+o.deep)/2+c.water+w.kb,c);return {name:w.name,u:p.u,v:p.v}}).filter(p=>p.u>=0&&p.u<=LX()&&(g.line||p.v>=0&&p.v<=LY()))};
// Contour lines of a map at cell centres. Labels keep away from each other.
function contours(f,a,levels,colour,label=true){
 const {c}=f,{nx,ny}=g,put=[];c.lineWidth=1;c.strokeStyle=colour||'#17211b';c.globalAlpha=colour?1:.75;if(colour)c.lineWidth=2;const px=(i,j)=>[f.X(km((i+.5)*g.dx)),f.Y(km((j+.5)*g.dy))];
 for(const l of levels){let best=null;c.beginPath();for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const q=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]],v=q.map(([x,y])=>a[y*nx+x]-l),e=[];if(!v.every(Number.isFinite))continue;for(let k=0;k<4;k++){const s=v[k],t=v[(k+1)%4];if(s<0!==t<0){const r=s/(s-t),b=q[(k+1)%4];e.push(px(q[k][0]+r*(b[0]-q[k][0]),q[k][1]+r*(b[1]-q[k][1])))}}
   for(let k=0;k+1<e.length;k+=2){c.moveTo(...e[k]);c.lineTo(...e[k+1]);const [x,y]=e[k];if(label&&x>f.L+30&&x<f.L+f.W-30&&y>f.T+14&&y<f.T+f.H-10){const far=Math.min(90,...put.map(([p,r])=>Math.hypot(p-x,1.8*(r-y))));if(!best||far>best[2])best=[x,y,far]}}}
  c.stroke();if(best&&best[2]>=34)put.push([best[0],best[1],l])}
 c.globalAlpha=1;c.font='10px '+css('--font');c.textAlign='center';for(const [x,y,l] of put){c.lineWidth=3;c.strokeStyle='#fffd';c.strokeText(Math.round(l),x,y+3);c.fillStyle='#17211b';c.fillText(Math.round(l),x,y+3)}c.textAlign='left';
}
const depths=()=>g.first.map(v=>v+g.water),steps=(a,n=9)=>{const v=a.filter(Number.isFinite);let lo=Infinity,hi=-Infinity;for(const x of v){lo=Math.min(lo,x);hi=Math.max(hi,x)}return hi-lo<1e-3?[]:studioTicks(lo,hi,n)};
// A map of the zone, or a curve along a 2D line. digits: unit of the scale.
function map(id,title,a,lo,hi,tone,unit,{lines=null,label=true,extra}={}){
 if(g.line){const f=plot(id,title,{x:[0,km(LX())],y:[hi+(hi-lo)*.06,lo],xlabel:'Distance (km)',ylabel:unit}),{c}=f;c.strokeStyle=css('--accent');c.lineWidth=2;c.beginPath();let on=false;for(let i=0;i<g.nx;i++){const v=a[i];if(!Number.isFinite(v)){on=false;continue}c[on?'lineTo':'moveTo'](f.X(km((i+.5)*g.dx)),f.Y(clip(v,lo,hi+(hi-lo)*.06)));on=true}c.stroke();f.axes();return f}
 const f=plot(id,title,{x:[0,km(LX())],y:[km(LY()),0],xlabel:'Along inline (km)',ylabel:'Across inlines (km)'});cells(f,g.nx,g.ny,(i,j)=>{const v=a[(g.ny-1-j)*g.nx+i];return Number.isFinite(v)?tone(clip((v-lo)/(hi-lo||1),0,1)):null});
 if(lines)contours(f,lines,steps(lines),'',label);extra?.(f);const {c}=f,y=f.Y(km((at()+.5)*g.dy));c.setLineDash([5,4]);c.strokeStyle='#17211b99';c.lineWidth=1;c.beginPath();c.moveTo(f.L,y);c.lineTo(f.L+f.W,y);c.stroke();c.setLineDash([]);
 for(const p of wellSpots()){const x=f.X(km(p.u)),y=f.Y(km(p.v));c.beginPath();c.arc(x,y,4.5,0,7);c.fillStyle='#17211b';c.fill();c.lineWidth=2;c.strokeStyle='#fff';c.stroke();tag(c,p.name,x+8,y+4)}f.axes();scaleBar(f,fmt(lo,3),fmt(hi,3)+' '+unit,tone);return f;
}
// Section along the inline through the chosen row of cells.
function section(id,title,tone,contact){
 const row=at(),pad=.12*(o.deep-o.crest)+4,f=plot(id,title,{x:[0,km(LX())],y:[Math.max(0,o.crest-pad)+g.water,o.deep+pad+g.water],xlabel:g.line?'Distance (km)':'Along inline (km)',ylabel:'Depth (m)'}),{c}=f,{cell,top,base}=g.pieces,L=g.nx*g.ny;
 for(let n=0;n<cell.length;n++){const q=cell[n];if(Math.floor(q%L/g.nx)!==row)continue;const i=q%g.nx,parts=contact&&tone.above&&top[n]<o.contact&&base[n]>o.contact?[[top[n],o.contact],[o.contact,base[n]]]:[[top[n],base[n]]];for(const [a,b] of parts){c.fillStyle='rgb('+tone(q,(a+b)/2)+')';const y=f.Y(a+g.water);c.fillRect(f.X(km(i*g.dx)),y,f.W/g.nx+.6,f.Y(b+g.water)-y+.6)}}
 for(const a of [g.first,g.base]){c.beginPath();c.strokeStyle=css('--text');c.lineWidth=1.4;let on=false;for(let i=0;i<g.nx;i++){const v=a[row*g.nx+i];if(!(v>=0)){on=false;continue}c[on?'lineTo':'moveTo'](f.X(km((i+.5)*g.dx)),f.Y(v+g.water));on=true}c.stroke()}
 if(contact&&o.fluid!=='None'){const y=f.Y(o.contact+g.water);if(y>f.T&&y<f.T+f.H){c.setLineDash([6,4]);c.strokeStyle='#2a62c4';c.lineWidth=1.3;c.beginPath();c.moveTo(f.L,y);c.lineTo(f.L+f.W,y);c.stroke();c.setLineDash([]);tag(c,'Contact '+Math.round(o.contact+g.water)+' m',f.L+8,y-5)}}
 for(const p of wellSpots())if(g.line||Math.abs(p.v-(row+.5)*g.dy)<=1.5*g.dy){const x=f.X(km(p.u));c.strokeStyle=css('--text');c.lineWidth=1.8;c.beginPath();c.moveTo(x,f.T);c.lineTo(x,f.T+f.H);c.stroke();tag(c,p.name,x+5,f.T+14)}
 f.axes();return f;
}
// Cells as a block that can be turned. Far quads first, then the two near sides.
function block(id,title,tone){
 const {ctx:c,w,h}=studioPlotCanvas($(id)),{nx,ny,nz}=g,L=nx*ny,mid=(o.crest+o.deep)/2,deep=o.deep-o.crest,big=Math.max(LX(),LY()),tall=clip(.24*big/deep,1,40),nice=tall>=10?Math.round(tall):+tall.toFixed(1),a=yaw*Math.PI/180,b=pitch*Math.PI/180,C=Math.cos(a),S=Math.sin(a),sp=Math.sin(b),cp=Math.cos(b),k=.93*Math.min(w/(Math.abs(C)*LX()+Math.abs(S)*LY()),(h-36)/((Math.abs(S)*LX()+Math.abs(C)*LY())*sp+deep*tall*cp));
 c.clearRect(0,0,w,h);const pt=(x,y,z)=>{const X=x-LX()/2,Y=y-LY()/2;return [w/2+(X*C+Y*S)*k,h/2+14-((-X*S+Y*C)*sp-(z-mid)*tall*cp)*k]},far=(x,y)=>-(x-LX()/2)*S+(y-LY()/2)*C;
 // Corner depths from the columns around them.
 const corner=s=>{const v=new Float32Array((nx+1)*(ny+1));for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){let t=0,n=0;for(const [p,q] of [[i-1,j-1],[i,j-1],[i-1,j],[i,j]])if(p>=0&&q>=0&&p<nx&&q<ny){const d=s[q*nx+p];if(d>=0){t+=d;n++}}v[j*(nx+1)+i]=n?t/n:NaN}return v},T=corner(g.first),B=corner(g.base),id2=(i,j)=>j*(nx+1)+i;
 const quad=(q,colour)=>{if(q.some(p=>!(p[1]===p[1])))return;c.beginPath();c.moveTo(...q[0]);for(let i=1;i<4;i++)c.lineTo(...q[i]);c.closePath();c.fillStyle=c.strokeStyle='rgb('+colour+')';c.lineWidth=.7;c.fill();c.stroke()},order=Array.from({length:L},(_,p)=>p).sort((p,q)=>far((q%nx)*g.dx,Math.floor(q/nx)*g.dy)-far((p%nx)*g.dx,Math.floor(p/nx)*g.dy));
 for(const p of order){if(!(g.first[p]>=0))continue;const i=p%nx,j=(p-i)/nx,z=[T[id2(i,j)],T[id2(i+1,j)],T[id2(i+1,j+1)],T[id2(i,j+1)]],lit=clip(1+.5*tall*((z[1]-z[0])/g.dx*-.7+(z[3]-z[0])/g.dy*.7),.72,1.12);quad([pt(i*g.dx,j*g.dy,z[0]),pt((i+1)*g.dx,j*g.dy,z[1]),pt((i+1)*g.dx,(j+1)*g.dy,z[2]),pt(i*g.dx,(j+1)*g.dy,z[3])],tone(p,g.first[p]).map(v=>Math.min(255,Math.round(v*lit))))}
 const side=(p,i0,j0,i1,j1,dim)=>{const t0=T[id2(i0,j0)],t1=T[id2(i1,j1)],b0=B[id2(i0,j0)],b1=B[id2(i1,j1)];if(!(g.first[p]>=0))return;for(let l=0;l<nz;l++){const u=l/nz,v=(l+1)/nz;quad([pt(i0*g.dx,j0*g.dy,t0+(b0-t0)*u),pt(i1*g.dx,j1*g.dy,t1+(b1-t1)*u),pt(i1*g.dx,j1*g.dy,t1+(b1-t1)*v),pt(i0*g.dx,j0*g.dy,t0+(b0-t0)*v)],tone(l*L+p,t0+(b0-t0)*u).map(q=>Math.round(q*dim)))}};
 const nearJ=C>0?0:ny-1,nearI=S>0?nx-1:0,ej=C>0?0:ny,ei=S>0?nx:0;for(let j=0;j<ny;j++)side(j*nx+nearI,ei,j,ei,j+1,.78);for(let i=0;i<nx;i++)side(nearJ*nx+i,i,ej,i+1,ej,.92);
 for(const p of wellSpots()){const i=clip(Math.floor(p.u/g.dx),0,nx-1),j=clip(Math.floor(p.v/g.dy),0,ny-1),z=g.first[j*nx+i];if(!(z>=0))continue;const q=pt(p.u,p.v,z);c.strokeStyle=css('--text');c.lineWidth=2.2;c.beginPath();c.moveTo(...q);c.lineTo(q[0],q[1]-38);c.stroke();tag(c,p.name,q[0]+5,q[1]-30)}
 c.fillStyle=css('--text');c.textAlign='left';c.font='600 12px '+css('--font');const t=title+', vertical scale × '+nice;c.fillText(t,10,15);return {c,L:10,W:w-24,T:26,used:10+c.measureText(t).width+14};
}
const oil=()=>({Oil:'Oil',Gas:'Gas','CO₂':'CO₂',None:'Fluid'})[o.fluid],isNet=q=>net(m.kind[q])&&m.phi[q]>=o.cutPhi-1e-6,held=()=>{const a=new Float32Array(g.nx*g.ny),{cell,top,base}=g.pieces;if(o.fluid==='None')return a;for(let n=0;n<cell.length;n++){const q=cell[n],h=Math.min(base[n],o.contact)-top[n];if(h>0&&isNet(q))a[q%a.length]+=h*m.phi[q]*P.saturation(o.contact-top[n]-h/2,o.sw,o.transition)}return a},most=a=>{let v=0;for(const x of a)if(x>v)v=x;return v||1};
const wet=()=>{const tone=(q,z)=>!isNet(q)?[201,207,203]:o.fluid!=='None'&&z<o.contact?mix([141,180,226],[29,138,78],clip(P.saturation(o.contact-z,o.sw,o.transition)/Math.max(.05,1-o.sw),0,1)):[141,180,226];tone.above=true;return tone},fluidNames=()=>[...(o.fluid==='None'?[]:[[oil(),'#1d8a4e']]),['Water','#8db4e2'],['Not net rock','#c9cfcb']];
const fluidMap=id=>{const a=held(),d=depths(),top=most(a);return map(id,oil()+' in the pores (m)',a,0,top,t=>t>0?teal(t):[246,247,246],'m',{lines:g.line?null:d,extra:o.fluid==='None'?null:f=>contours(f,d,[o.contact+g.water],'#2a62c4',false)})};
function wiggle(id,title,a,scaleTo){
 const c=model(),depth=c.domain==='Depth',step=verticalStep(c),t=line?.time,y=t?[Math.max(0,t[0]-Math.max(60,1.1*(t[1]-t[0]))),Math.min((c.ns-1)*step,t[1]+Math.max(60,1.1*(t[1]-t[0])))]:[0,(c.ns-1)*step],f=plot(id,title,{x:[0,km((c.nx-1)*c.dx)],y,xlabel:g.line?'Distance (km)':'Along inline (km)',ylabel:depth?'Depth (m)':'Two-way time (ms)'});
 if(!a){f.c.fillStyle=css('--muted');f.c.font='12px '+css('--font');f.c.textAlign='center';f.c.fillText(o.fluid==='None'&&id==='pmFSeis'?'There is no fluid to compare.':'Modelling the section…',f.L+f.W/2,f.T+f.H/2);f.axes();return}
 let level=1;const s=[];for(let i=0;i<scaleTo.length;i+=7)if(scaleTo[i])s.push(Math.abs(scaleTo[i]));s.sort((p,q)=>p-q);level=s[Math.floor(.99*s.length)]||1;const {image,left,top}=studioRaster(f.c,f.L,f.T,f.W,f.H),j0=y[0]/step,j1=y[1]/step,field=studioInterpolate((i,j)=>a[i*c.ns+j],Array.from({length:image.width},(_,i)=>clip((i+.5)*c.nx/image.width-.5,0,c.nx-1)),Array.from({length:image.height},(_,j)=>clip(j0+(j+.5)*(j1-j0)/image.height,0,c.ns-1)),c.nx,c.ns);studioRecolor(image,field,look.scale/level,look.lut||paletteLUT());f.c.putImageData(image,left,top);f.axes();
}
const amount=v=>{const [d,u]=v>=1e9?[1e9,' billion m³']:v>=1e6?[1e6,' million m³']:v>=1e3?[1e3,' thousand m³']:[1,' m³'];return fmt(v/d)+u};
const views={
 zones(){const d=depths(),v=d.filter(Number.isFinite),lo=Math.min(...v),hi=Math.max(...v,lo+1),stripe=q=>{const l=Math.floor(q/(g.nx*g.ny));return earthy(.12+.7*l/g.nz+(l%2?.06:0))};if(!g.line){const f=block('pmZBlock','Zone',(q,z)=>earthy(1-clip((z+g.water-lo)/(hi+g.mean-lo),0,1)));scaleBar(f,Math.round(hi)+'',Math.round(lo)+' m deep',earthy)}map('pmZTop','Depth of the top (m)',d,lo,hi,t=>earthy(1-t),'m',{lines:g.line?null:d});section('pmZSec','Layers of cells',stripe);const t=g.thick.map(a=>a>0?a:NaN),tv=t.filter(Number.isFinite),a=Math.min(...tv),b=Math.max(...tv);map('pmZThick','Thickness of the zone (m)',t,b-a<.02*b?0:a,b,teal,'m',{lines:g.line||b-a<.02*b?null:t})},
 rock(){const tone=q=>kinds[m.kind[q]],legend=NAMES.map((n,i)=>[n,ROCK[i]]);if(!g.line)block('pmRBlock','Rock types',tone);const a=new Float32Array(g.nx*g.ny),{cell,top,base}=g.pieces;for(let n=0;n<cell.length;n++)if(!m.kind[cell[n]])a[cell[n]%a.length]+=base[n]-top[n];map('pmRMap','Thickness of sand (m)',a.map((v,p)=>g.thick[p]>0?v:NaN),0,most(a),earthy,'m',{lines:g.line?null:depths()});names(section('pmRSec','Rock types on the section',tone,true),legend);
  const v=o.rock,far=Math.min(1.6*v.long,.75*LX()),f=plot('pmRVar','Continuity: difference with distance',{x:[0,far],y:[1.35,0],xlabel:'Distance (m)',ylabel:'Variogram'}),{c}=f,like=P.likeness(v),dirs=g.line?[[0,'Along the line',css('--accent')]]:[[v.az,'Long direction',css('--accent')],[v.az+90,'Short direction','#d9660b']];c.save();c.beginPath();c.rect(f.L,f.T,f.W,f.H);c.clip();for(const [az,,colour] of dirs){const C=Math.cos(az*Math.PI/180),S=Math.sin(az*Math.PI/180);c.strokeStyle=c.fillStyle=colour;c.lineWidth=2;c.beginPath();for(let i=1;i<=80;i++){const h=far*i/80;c[i>1?'lineTo':'moveTo'](f.X(h),f.Y(1-like(h*C,h*S,0)))}c.stroke();for(const [h,y] of P.measured(g,m.z,az,far)){c.beginPath();c.arc(f.X(h),f.Y(y),4,0,7);c.fill()}}c.restore();f.axes();names(f,dirs.map(d=>[d[1],d[2]]));c.font='11px '+css('--font');c.fillStyle=css('--muted');c.textAlign='right';c.fillText('Lines: chosen. Dots: this pattern.',f.L+f.W-8,f.T+f.H-9);c.textAlign='left'},
 pore(){const [a,b]=poreSpan(),pc=v=>fmt(100*v,2)+'%',tone=t=>poreTone(a+t*(b-a));scaleBar(section('pmPSec','Porosity on the section',q=>poreTone(m.phi[q]),true),pc(a),pc(b),tone);const L=g.nx*g.ny,s=new Float32Array(L),{cell,top,base}=g.pieces;for(let n=0;n<cell.length;n++)s[cell[n]%L]+=(base[n]-top[n])*m.phi[cell[n]];const f=map('pmPMap','Mean porosity (%)',s.map((v,p)=>g.thick[p]>0?100*v/g.thick[p]:NaN),100*a,100*b,tone,'%',{lines:g.line?null:depths()});wiggle('pmPSeis','Synthetic seismic with the reservoir model',line?.made[o.fluid],line?.made[o.fluid]);
  const B=16,H=Array.from({length:2},()=>new Float64Array(B)),put=(h,k,p,w)=>{if(k<2)h[clip(Math.floor(p/.4*B),0,B-1)]+=w},n=[0,0];m.kind.forEach((k,i)=>{if(k<2){put(H[0],k,m.phi[i],1);n[0]++}});for(const p of wells)if(p.phi!==null&&p.kind<2){put(H[1],p.kind,p.phi,1);n[1]++}H.forEach((h,i)=>{for(let j=0;j<B;j++)h[j]/=n[i]||1});const up=1.12*Math.max(...H[0],...H[1],.01),q=plot('pmPHist','Porosity of sand and silty sand',{x:[0,40],y:[100*up,0],xlabel:'Porosity (%)',ylabel:'Cells (%)'}),w=q.W/B,two=n[1]>0;for(let j=0;j<B;j++)H.forEach((h,i)=>{if(i&&!two||!h[j])return;q.c.fillStyle=i?'#d9660b':css('--accent');q.c.fillRect(q.L+j*w+1+(i?w/2:0),q.Y(100*h[j]),(two?w/2:w)-2,q.T+q.H-q.Y(100*h[j]))});q.axes();if(two)names(q,[['Model',css('--accent')],['Wells','#d9660b']])},
 fluid(){names(section('pmFSec','Fluids on the section',wet(),true),fluidNames());fluidMap('pmFMap');const a=line?.made[o.fluid],b=line?.made.None;wiggle('pmFSeis','Change of the seismic by the '+oil().replace(/^[OGF]/,s=>s.toLowerCase())+', same scale',a&&b&&o.fluid!=='None'?a.map((v,i)=>v-b[i]):null,a);
  const top=Math.max(10,1.1*Math.max(0,o.contact-o.crest)),f=plot('pmFSat','Saturation above the contact',{x:[0,100],y:[top,0],xlabel:'Share of the pores (%)',ylabel:'Height above contact (m)'}),{c}=f,area=(from,colour)=>{c.fillStyle=colour;c.beginPath();c.moveTo(f.X(from),f.Y(0));for(let i=0;i<=80;i++)c.lineTo(f.X(from?100:100*(1-(o.fluid==='None'?0:P.saturation(Math.max(1e-6,top*i/80),o.sw,o.transition)))),f.Y(top*i/80));c.lineTo(f.X(from),f.Y(top));c.closePath();c.fill()};c.fillStyle='#1d8a4e';if(o.fluid!=='None')c.fillRect(f.L,f.T,f.W,f.H);area(0,'#8db4e2');f.axes();names(f,[['Water','#8db4e2'],...(o.fluid==='None'?[]:[[oil(),'#1d8a4e']])])},
 volumes(){
  const v=P.volumes(g,m,o),none=o.fluid==='None',p=q=>rows?amount(P.chance(rows.sorted,q)):'–',name=oil()+' in place';$('pmTiles').replaceChildren(...[['Rock above contact',none?'–':amount(v.rock)],['Pores of net rock',none?'–':amount(v.pore)],[name+', this model',none?'–':amount(v.place)],[name+', P90',p(.9)],[name+', P50',p(.5)],[name+', P10',p(.1)]].map(([a,b],i)=>{const n=document.createElement('div'),s=document.createElement('span'),t=document.createElement('strong');s.textContent=a;t.textContent=b;if(i>1&&o.fluid==='Oil'&&b!=='–'){const x=i===2?v.place:P.chance(rows.sorted,[.9,.5,.1][i-3]);n.title=fmt(x*6.28981/1e6)+' million barrels'}n.append(s,t);return n}));
  const unit=x=>x>=1e9?[1e9,'billion m³']:x>=1e6?[1e6,'million m³']:[1e3,'thousand m³'],empty=(id,title,text)=>{const f=plot(id,title,{x:[0,1],y:[1,0]});f.c.fillStyle=css('--muted');f.c.font='12px '+css('--font');f.c.textAlign='center';f.c.fillText(text,f.L+f.W/2,f.T+f.H/2);f.c.textAlign='left'};
  if(!rows)empty('pmVHist',name+', all models',none?'Choose a fluid first.':'Press Calculate.');else{const s=rows.sorted,[d,u]=unit(s.at(-1)),hi=1.02*s.at(-1)/d||1,B=clip(Math.round(1.6*Math.sqrt(s.length)),10,40),f=plot('pmVHist',name+', '+s.length+' models',{x:[0,hi],y:[100,0],xlabel:name+' ('+u+')',ylabel:'Chance of more (%)'}),{c}=f,H=new Float64Array(B);for(const x of s)H[Math.min(B-1,Math.floor(x/d/hi*B))]++;const top=Math.max(...H);c.fillStyle='#8fbfaa';for(let i=0;i<B;i++){const h=.92*f.H*H[i]/top;c.fillRect(f.L+i*f.W/B+1,f.T+f.H-h,f.W/B-2,h)}c.strokeStyle=css('--accent');c.lineWidth=2;c.beginPath();s.forEach((x,i)=>c[i?'lineTo':'moveTo'](f.X(x/d),f.Y(100*(1-i/(s.length-1)))));c.stroke();for(const q of [.9,.5,.1]){const x=P.chance(s,q)/d,X=f.X(x),Y=f.Y(100*q);c.beginPath();c.arc(X,Y,5,0,7);c.fillStyle='#d9660b';c.fill();c.strokeStyle='#fff';c.lineWidth=2;c.stroke();tag(c,'P'+100*q+'  '+fmt(x),X+10,Y+4)}f.axes();names(f,[['Models','#8fbfaa'],['Chance of more',css('--accent')]])}
  if(!ranks?.length)empty('pmVRank','What matters most',rows?'Every ± is zero.':none?'Choose a fluid first.':'Press Calculate.');else{const mid=rows.middle,lo=Math.min(mid,...ranks.map(r=>r.low)),hi=Math.max(mid,...ranks.map(r=>r.high)),[d,u]=unit(hi),e=.04*(hi-lo)||1,f=plot('pmVRank','What matters most',{x:[(lo-e)/d,(hi+e)/d],y:[0,ranks.length],xlabel:name+' ('+u+')',L:96}),{c}=f,h=f.H/ranks.length;ranks.forEach((r,i)=>{const y=f.T+(i+.2)*h,M=f.X(mid/d),A=f.X(Math.min(mid,r.low)/d),B=f.X(Math.max(mid,r.high)/d);c.fillStyle='#d9660b';c.fillRect(A,y,Math.max(0,M-A-1),.6*h);c.fillStyle=css('--accent');c.fillRect(M+1,y,Math.max(0,B-M-1),.6*h);c.fillStyle=css('--text');c.font='12px '+css('--font');c.textAlign='right';c.fillText(KINDS[r.key],f.L-8,y+.3*h+4);c.textAlign='left'});f.axes(true);names(f,[['Low','#d9660b'],['High',css('--accent')]])}
  fluidMap('pmVMap');names(section('pmVSec','Fluids on the section',wet(),true),fluidNames());
 },
};
function draw(){
 if(!box.open)return;if(!m||owner!==D){for(const cv of all('.pmGrid canvas'))if(cv.checkVisibility()){const {ctx,w,h}=studioPlotCanvas(cv);ctx.clearRect(0,0,w,h)}$('pmTiles').replaceChildren();$('pmLineAt').textContent='';return}
 const c=model();if(!c)return;$('pmLineAt').textContent=g.line?'':geom(c,0,rowOf(c),0).il;views[tab]();
}

/* Results */
function put(space){
 if(!m||owner!==D)return;const c=model(),had=JSON.parse(c.geoHistory||'[]').some(a=>a.type==='state'),list=[...others(c),event()];if(list.length>60){say('The geology holds 60 events at most. Remove one first.',true);return}
 const text=JSON.stringify(list);try{geologyHistory.read({...c,geoHistory:text})}catch(e){say(e.message,true);return}$('geoHistory').value=text;setupChanged($('geoHistory'));box.close();$('status').textContent='The reservoir model is in the earth model.'+(had?' The saved production date was removed, because it belonged to the rock before.':'')+' Remove it in the geology builder.';if(space)studioSpace.open('space');
}
function drill(){
 if(!m)return;const c=withModel(),end=Math.ceil(o.deep+c.water+.15*(o.deep-o.crest)+20),names=[];try{geologyHistory.read(c);
  for(const [a,b] of g.line?[[.2,0],[.42,0],[.62,0],[.85,0]]:[[.24,.68],[.47,.5],[.66,.32],[.8,.7]]){const [x,y]=studioWells.mapAt(c,a*LX(),b*LY()),w=studioWells.add({name:'Practice '+(names.length+1),x:+x.toFixed(2),y:+y.toFixed(2),td:end});studioWells.replace(w,{log:studioWells.modelLog(w,c)});names.push(w.name)}
  say('Four wells with logs of this model are in the project. Another pattern now has the same rock at the wells.');}catch(e){say(e.message,true)}
}
function measure(){
 const n=[0,0,0],p=[[],[],[]];for(const w of wells){n[w.kind]++;if(w.phi!==null)p[w.kind].push(w.phi)}const sum=n[0]+n[1]+n[2];n.forEach((v,i)=>{$('pmS'+i).value=+(100*v/sum).toFixed(1);if(p[i].length<2)return;const a=p[i].reduce((x,y)=>x+y,0)/p[i].length,s=Math.sqrt(p[i].reduce((x,y)=>x+(y-a)**2,0)/(p[i].length-1));$('pmP'+i).value=+Math.min(40,100*a).toFixed(1);$('pmD'+i).value=+Math.min(20,100*s).toFixed(1)});say('Shares and porosity come from '+sum+' cells in '+wellNames().length+(wellNames().length===1?' well.':' wells.'));later();
}
function table(){
 if(!m)return;const round=v=>+Number(v).toPrecision(7);
 if(tab==='volumes'&&rows){const head=['model','pattern','contact_m','top_shift_m','sand_share_change','porosity_change','water_saturation_change','volume_factor_change','rock_above_contact_m3','net_rock_m3','pore_volume_m3','fluid_in_reservoir_m3','in_place_at_surface_m3'];download('reservoir-volumes.csv',[[head,...rows.list.map(r=>[r.j+1,r.seed,o.contact+g.water+r.contact,r.top,r.share,r.phi,r.sw,r.factor,r.rock,r.net,r.pore,r.held,r.place].map(round))].map(a=>a.join(',')).join('\n')+'\n'],'text/csv');return}
 const lines=['x_m,y_m,top_m,base_m,layer,rock,porosity,clay,saturation'],{cell,top,base}=g.pieces,L=g.nx*g.ny;for(let n=0;n<cell.length;n++){const q=cell[n],i=q%g.nx,j=Math.floor(q%L/g.nx),h=o.contact-(top[n]+base[n])/2,[x,y]=studioWells.mapAt(model(),(i+.5)*g.dx,g.line?0:(j+.5)*g.dy);lines.push([round(x),round(y),round(top[n]+g.water),round(base[n]+g.water),Math.floor(q/L)+1,NAMES[m.kind[q]],round(m.phi[q]),o.clay[m.kind[q]],o.fluid!=='None'&&isNet(q)?round(P.saturation(h,o.sw,o.transition)):0].join(','))}download('reservoir-cells.csv',[lines.join('\n')+'\n'],'text/csv');
}
function picture(){const list=all('.pmGrid canvas').filter(n=>n.checkVisibility()),r=list.map(n=>n.getBoundingClientRect()),k=list[0].width/r[0].width,x0=Math.min(...r.map(a=>a.left)),y0=Math.min(...r.map(a=>a.top)),cv=document.createElement('canvas');cv.width=Math.round(k*(Math.max(...r.map(a=>a.right))-x0));cv.height=Math.round(k*(Math.max(...r.map(a=>a.bottom))-y0));const c=cv.getContext('2d');c.fillStyle=css('--panel')||'#fff';c.fillRect(0,0,cv.width,cv.height);list.forEach((n,i)=>c.drawImage(n,Math.round(k*(r[i].left-x0)),Math.round(k*(r[i].top-y0))));cv.toBlob(b=>download('reservoir-model-'+tab+'.png',[b],'image/png'))}

/* Opening */
function fill(c){
 const L=c.layers,n=L.length,label=i=>i+(i===1?', '+(c.water?'seabed':'surface')+' to ':', '+Math.round(L[i-2][0]+c.water)+' to ')+Math.round(L[i-1][0]+c.water)+' m',old=saved(c)?.data?.set,mid=L.reduce((b,a,i)=>i&&Math.abs(a[0]-.45*L.at(-1)[0])<Math.abs(L[b][0]-.45*L.at(-1)[0])?i:b,1);
 for(const id of ['pmLayer','pmLast'])$(id).replaceChildren(...Array.from({length:n},(_,i)=>new Option('Bed '+label(i+1),i+1)));
 // Rock and sizes that suit the depth and the survey. A thin bed takes its neighbours along.
 let a=mid+1,b=a;const thick=()=>L[b-1][0]-(a>1?L[a-2][0]:0);while(thick()<40&&b<n)b++;const z=(L[b-1][0]+(a>1?L[a-2][0]:0))/2,span=(c.nx-1)*c.dx,wide=(c.ny-1)*c.dy,put=(id,v)=>{$(id).value=v},size=Math.max(5,Math.round(Math.max(span/72,c.ny>1?wide/60:0)/5)*5),sand=Math.min(34,49*Math.exp(-.27*z/1000));
 put('pmLayer',a);put('pmLast',b);put('pmSize',size);put('pmLayers',clip(Math.round(thick()/4),6,c.ny>1?18:24));put('pmLong',Math.round(.3*span/10)*10||10);put('pmShort',Math.round(.12*span/10)*10||10);put('pmVert',+(thick()/5).toFixed(1));put('pmP0',sand.toFixed(1));put('pmP1',(.7*sand).toFixed(1));put('pmP2',(.35*sand).toFixed(1));put('pmContact','');put('pmSeed',1);
 if(old)for(const n of INPUTS)if(n.id in old){if(n.type==='checkbox')n.checked=!!old[n.id];else{const was=n.value;n.value=old[n.id];if(n.localName==='select'&&n.value!==String(old[n.id]))n.value=was}}
 $('pmLine').max=1e4;$('pmLine').value=Math.round((c.ny>1?Math.round(wide/num('pmSize')):1)/2);
}
function open(){if(!box.open)box.showModal();const c=model();if(c&&owner!==D&&!why()){const same=owner&&JSON.stringify([owner.c.layers,owner.c.nx,owner.c.ny,owner.c.dx,owner.c.dy])===JSON.stringify([c.layers,c.nx,c.ny,c.dx,c.dy]);owner=D;line=null;if(!same||saved(c))fill(c);clearRun();say('')}refresh()}
for(const [k,name] of Object.entries(TABS)){const b=document.createElement('button');b.type='button';b.textContent=name;b.dataset.tab=k;b.setAttribute('role','tab');b.onclick=()=>{tab=k;rowsShown();if(m){notes();draw();seismic()}};$('pmTabs').append(b)}
$('pmForm').onsubmit=e=>e.preventDefault();
$('pmForm').addEventListener('input',e=>{const id=e.target.id;if(id==='pmLayer'&&num('pmLast')<num('pmLayer'))$('pmLast').value=val('pmLayer');if(id==='pmLast'&&num('pmLast')<num('pmLayer'))$('pmLayer').value=val('pmLast');if(id==='pmFluid')$('pmFactor').value={Oil:1.3,Gas:.005,'CO₂':.0035,None:1}[val('pmFluid')];later()});
$('pmAnother').onclick=()=>{$('pmSeed').value=(num('pmSeed')+1)%1e6;refresh()};$('pmLine').oninput=()=>{draw();clearTimeout(wait);wait=setTimeout(()=>seismic(),120)};$('pmMeasure').onclick=measure;$('pmDrill').onclick=drill;$('pmRun').onclick=calculate;$('pmStop').onclick=()=>{stop();say('Stopped.')};for(const b of all('[data-case]'))b.onclick=()=>useCase(Number(b.dataset.case));
$('pmApply').onclick=()=>put(false);$('pmSpace').onclick=()=>put(true);$('pmCsv').onclick=table;$('pmPng').onclick=picture;$('pmClose').onclick=()=>box.close();box.addEventListener('close',()=>{turn++;clearTimeout(wait);stop()});
for(const cv of all('.pmTurn')){let from=null;cv.onpointerdown=e=>{if(e.button)return;from=[e.clientX,e.clientY,yaw,pitch];cv.setPointerCapture(e.pointerId)};cv.onpointermove=e=>{if(!from)return;yaw=from[2]-(e.clientX-from[0])*.4;pitch=clip(from[3]+(e.clientY-from[1])*.3,8,85);requestAnimationFrame(()=>{if(m)views[tab]()})};cv.onpointerup=cv.onpointercancel=()=>{from=null}}
new ResizeObserver(()=>draw()).observe(box.querySelector('.rsPlots'));document.addEventListener('studio-wells',()=>{if(box.open&&g&&owner===D){wells=wellCells(D.c);keepKey='';refresh()}else gkey=''});
return {open,show(k){tab=k;open()},get grid(){return g},get model(){return m},get options(){return o},get wells(){return wells},get rows(){return rows},get line(){return line},event,withModel};
})();
window.studioReservoirModel=studioReservoirModel;

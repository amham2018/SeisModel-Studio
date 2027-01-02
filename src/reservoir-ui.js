// Reservoir window: flow in the model's own rock, and the seismic of one line before and after.
const studioReservoirWindow=(()=>{
'use strict';
const box=$('reservoirWindow'),R=studioReservoir,LIGHT=[214,219,215],clip=(v,a,b)=>Math.max(a,Math.min(b,v)),fmt=(v,d=3)=>Number(v.toPrecision(d)).toLocaleString('en-US'),css=k=>getComputedStyle(document.documentElement).getPropertyValue(k).trim();
let run=null,worker=null,lines=null,turn=0,owner=null,found=null;
const say=(t,bad)=>{$('rvStatus').textContent=t;$('rvStatus').style.color=bad?'var(--ws-danger)':''},all=q=>[...box.querySelectorAll(q)];
const events=c=>{try{return JSON.parse(c.geoHistory||'[]').filter(a=>a.type!=='state').map(a=>a.type==='property'?{...a,p:{...a.p,fluid:'None'}}:a)}catch{return []}},named=c=>!!c.importGrid?.rocks&&!!c.importGrid.vsValues&&!!c.importGrid.rhoValues;
// A detailed earth is measured from the sea surface.
let seen=null,view=null,rated='';const model=()=>{if(!D||D.c.regional||D.c.importGrid&&!named(D.c))return null;if(!D.c.importGrid)return D.c;if(seen!==D.c){seen=D.c;view={...D.c,water:0,geoHistory:'',earth:D.c}}return view},flowCells=(c,o)=>c.importGrid?studioReservoirGrid.cells(c,o):R.grid(c,o);
const why=()=>!D?'Generate a model first.':busy||liveDirty?'Wait until the model is up to date.':D.c.importGrid&&!named(D.c)?'This grid has no rock types. Open it in the Earth editor, put in a sand, and use that earth.':D.c.regional?'The regional model has no reservoir rock. Open it in the Earth editor, put in a sand, and use that earth.':'';
const rock=()=>({rocks:val('rvRocks'),layer:num('rvLayer'),last:Math.max(num('rvLayer'),num('rvLast')),phi:num('rvPhi')/100,perm:num('rvPerm'),width:num('rvWidth')});
// Rows that fit the case and the model.
function rows(){
 const c=model(),plan=R.cases[val('rvCase')],show=(q,on)=>all(q).forEach(n=>{n.hidden=!on}),wide=!!c&&c.ny>1;
 const grid=!!c?.importGrid;show('[data-grid]',grid);show('[data-beds]',!grid);show('[data-layers]',!grid&&val('rvRocks')==='Layers');show('[data-flat]',!!c&&!wide);show('[data-contact]',plan.start);show('[data-inject]',!!plan.inject);show('[data-produce]',!!plan.produce);show('[data-volume]',wide);if(!wide)show('[data-wide]',false);if(!window.studioWells?.list.length)show('[data-wells]',false);
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function plan(){
 const c=model(),bad=why();rows();$('rvRun').disabled=!!bad||!!worker;if(bad){$('rvPlan').textContent=bad;return null}
 if(c.importGrid)return planGrid(c);
 const o={...rock(),events:events(c)},key=JSON.stringify([o.rocks,o.layer,o.last,c.geoHistory,c.layers,c.nx,c.ny,c.dx,c.dy]);
 if(found?.key!==key)found={key,span:R.span(c,o)};
 if(!found.span){$('rvPlan').textContent=o.rocks==='Layers'?'These layers are not in the model.':'No simulated deposits with porous rock. Build a reservoir model, add an event from Simulated deposition in the geology builder, or choose Layers.';$('rvRun').disabled=true;return null}
 const top=$('rvTop').value===''?found.span[0]:num('rvTop'),base=$('rvBase').value===''?found.span[1]:num('rvBase'),contact=$('rvContact').value===''?Math.round(top+.4*(base-top)):num('rvContact');
 if(!(base>top+2)){$('rvPlan').textContent='The depth range must be more than 2 m.';$('rvRun').disabled=true;return null}
 $('rvPlan').textContent='Reservoir from '+Math.round(top)+' to '+Math.round(base)+' m below the seabed.'+(R.cases[val('rvCase')].start?' Contact at '+contact+' m.':'')+' About '+fmt(R.hydro((top+base)/2+c.water)/1e6)+' MPa at the start.';
 return {c,o:{...o,top,base,contact}};
}
function planGrid(c){
 const none=t=>{$('rvPlan').textContent=t;$('rvRun').disabled=true;return null};
 if(found?.grid!==c.importGrid){found={grid:c.importGrid,...studioReservoirGrid.bodies(c)};$('rvBody').replaceChildren(...found.list.map((b,i)=>new Option(b.name,i)))}
 const body=found.list[Number($('rvBody').value)||0];if(!body)return none('This earth has no sand. Put one in with the Earth editor.');found.span=[body.top,body.base];
 const top=$('rvTop').value===''?body.top:num('rvTop'),base=$('rvBase').value===''?body.base:num('rvBase'),contact=$('rvContact').value===''?body.held?body.contact:Math.round(top+.4*(base-top)):num('rvContact');if(!(base>top+2))return none('The depth range must be more than 2 m.');
 $('rvPlan').textContent='Reservoir from '+Math.round(top)+' to '+Math.round(base)+' m deep.'+(R.cases[val('rvCase')].start?' Contact at '+Math.round(contact)+' m.':'')+' About '+fmt(R.hydro((top+base)/2)/1e6)+' MPa at the start. Porosity comes from the density of the sand.';
 return {c,o:{rocks:'Sand',perm:num('rvPerm'),width:num('rvWidth'),phi:0,events:[],top,base,contact,found:{label:found.label,body}}};
}
function start(){
 if(worker)return;if(!$('rvForm').reportValidity())return;const q=plan();if(!q)return;const {c,o}=q;let m;
 try{m=flowCells(c,o);if(!(m.pore>0))throw Error('No porous rock in this depth range.')}catch(e){say(e.message,true);return}
 // A detailed earth holds bodies of any size. Until a rate is typed, the wells move a tenth of the pore volume in the time of the run.
 if(m.ny>1&&(c.importGrid||c.earth)&&[$('rvRate').defaultValue,rated].includes($('rvRate').value))$('rvRate').value=rated=String(Number((.1*m.pore/(365.25*num('rvYears'))).toPrecision(2)));
 const place=(a,b)=>[clip(Math.floor(num(a)/100*m.nx),0,m.nx-1),m.ny>1?clip(Math.floor(num(b)/100*m.ny),0,m.ny-1):0],plan2=R.cases[val('rvCase')],own={case:val('rvCase'),years:num('rvYears'),times:num('rvTimes'),rate:num('rvRate'),contact:o.contact,open:val('rvOpen')==='open',kvkh:num('rvKv'),inject:place('rvIx','rvIy'),produce:place('rvPx','rvPy')};
 const url=URL.createObjectURL(new Blob(['const R=('+reservoirLibrary+')();onmessage=e=>{try{let last=0;postMessage({r:R.run(e.data.m,e.data.o,v=>{const t=Date.now();if(t-last>150){last=t;postMessage({v})}})})}catch(x){postMessage({error:x.message})}}'],{type:'text/javascript'})),from=performance.now();
 worker=new Worker(url);URL.revokeObjectURL(url);busyUi(true);told();say('Running the reservoir…');
 const end=()=>{worker?.terminate();worker=null;busyUi(false);queueMicrotask(told)};stop=()=>{end();say('Stopped.')};
 worker.onerror=e=>{end();say(e.message||'The reservoir run failed.',true)};
 worker.onmessage=({data})=>{if('v' in data){$('rvProgress').value=data.v;return}end();if(data.error){say(data.error,true);return}
  if(model()!==c){say('The model changed during the run. Run again.',true);return}
  run={m,o,own,c,r:data.r,plan:plan2,seconds:(performance.now()-from)/1000};owner=D;lines=null;$('rvDate').max=run.r.frames.length-1;$('rvDate').value=run.r.frames.length-1;$('rvDate').disabled=false;
  const well=run.r.inj||run.r.pro;$('rvLine').max=Math.max(0,c.ny-1);$('rvLine').value=c.ny>1?Math.round((well[1]+.5)*m.dy/c.dy):0;for(const id of ['rvVolumes','rvField','rvApply','rvCsv','rvPng'])$(id).disabled=false;
  say(fmt(m.nx*m.ny*m.nz,6)+' cells in '+run.seconds.toFixed(1)+' s.');arrived=box.open;seismic()};
 worker.postMessage({m,o:own});
}
const live=()=>box.open||!!window.studioResults?.live('reservoir');
let stop=()=>{};
const told=()=>document.dispatchEvent(new Event('studio-reservoir'));
const busyUi=on=>{$('rvRun').hidden=on;$('rvStop').hidden=$('rvProgress').hidden=!on;$('rvProgress').value=0;if(!on)plan()};
const at=()=>clip(num('rvDate'),0,run.r.frames.length-1),frame=()=>run.r.frames[at()],lineAt=()=>run.c.ny>1?clip(num('rvLine'),0,run.c.ny-1):0,rowAt=()=>run.m.ny>1?clip(Math.floor(lineAt()*run.c.dy/run.m.dy),0,run.m.ny-1):0;
// The model at one date. A date without fluid or pressure change is the model itself.
function dated(n){
 const {c,o,r,m,plan}=run,f=r.frames[n];
 if(c.importGrid){if(!n&&!plan.start)return c;const p={mixing:val('rvMixing'),mineral:num('rvMineral'),stress:num('rvStress'),scale:num('rvScale')};return {...c,importGrid:studioReservoirGrid.dated(run,n,p),dateKey:[run.seconds,n,...Object.values(p)].join()}}
 if(!n&&!plan.start)return {...c,geoHistory:o.events.length?JSON.stringify(o.events):c.geoHistory&&''};
 const own={rocks:o.rocks,layer:o.layer,last:o.last,phi:100*o.phi,fluid:r.fluid,mixing:val('rvMixing'),mineral:num('rvMineral'),stress:num('rvStress'),scale:num('rvScale')},event=geologyHistory.create('state',c,own);event.name='Reservoir after '+fmt(f.t)+' years';event.data=R.state(m,f,r.top);
 return {...c,geoHistory:JSON.stringify([...o.events,event])};
}
const rockKey=()=>['rvMixing','rvMineral','rvStress','rvScale'].map(val).join();
// Two sections of the line, in short steps so that the sliders stay smooth.
async function seismic(){
 if(!run)return;const id=++turn,y=lineAt(),n=at(),key=[y,rockKey()].join();draw();
 try{
  const make=async c=>{if(!c.importGrid)geologyHistory.read({...c,geoHistory:c.geoHistory||'[]'});const a=new Float32Array(c.nx*c.ns),t0=new Float32Array(c.nx);for(let x=0;x<c.nx;x+=8){const e=Math.min(c.nx,x+8);a.set(traceBlock(c,y*c.nx+x,y*c.nx+e),x*c.ns);for(let i=x;i<e;i++)t0[i]=down(c,i,y);await new Promise(r=>setTimeout(r));if(id!==turn||!live())throw null}return {a,t0}};
  if(lines?.key!==key)lines={key,made:new Map()};const keep=lines;for(const k of [0,n])if(!keep.made.has(k))keep.made.set(k,await make(dated(k)));if(id===turn)draw();window.studioResults?.changed('reservoir');if(arrived&&id===turn){arrived=false;window.studioResults?.deliver('reservoir')}
 }catch(e){if(e)say(e.message,true)}
}
let arrived=false,mainPart='big';
// Baseline, monitor and their difference, for the main window.
function output(){
 const p=run&&pair();if(!p)return null;read(p);const c=run.c,step=verticalStep(c),depth=c.domain==='Depth',y=lineAt(),n=Math.min(4e4,p.A.length),s=Float32Array.from({length:n},(_,i)=>Math.abs(p.A[Math.floor(i*p.A.length/n)])).sort(),high=s[Math.floor(.985*(n-1))]||1,small=Math.min(high,p.d.reduce((m,v)=>Math.max(m,Math.abs(v)),0)||high),make=(a,title,short,top=high)=>({w:c.nx,h:c.ns,get:(i,j)=>a[i*c.ns+j],lo:-top,hi:top,title,short,xlabel:'Crossline',ylabel:depth?'Depth (m)':'Two-way time (ms)',x:i=>c.xl+i*c.step,y:j=>j*step,sx:c.dx,ux:'m',sy:step,uy:depth?'m':'ms'}),when=fmt(frame().t)+' years',list={a:make(p.A,'Before'+(c.ny>1?', inline '+(c.il+y*c.step):''),'Before'),b:make(p.B,'After '+when,'After'),d:make(p.d,'Change after '+when+', same scale','Change'),big:make(p.d,'Change after '+when+(small<.95*high?', enlarged '+fmt(high/small,2)+' times':', same scale'),'Change',small)};
 return mainPart==='all'?[list.a,list.b,list.d]:mainPart==='two'?[list.a,list.b]:[list[mainPart]];
}
const controls=()=>[{name:'Show',options:[['d','Change'],['big','Change, enlarged'],['a','Before'],['b','After'],['two','Before and after'],['all','All three']],get:()=>mainPart,set:v=>{mainPart=v}},{name:'Date',options:run?run.r.frames.map((f,i)=>[String(i),fmt(f.t)+' years']):[],get:()=>$('rvDate').value,set:v=>{$('rvDate').value=v;$('rvDate').oninput()}},...(run?.c.ny>1?['rvLine']:[])];
const marks=()=>{if(!run)return null;const x=q=>(q[0]+.5)*run.m.dx;return {sources:[run.r.inj,run.r.pro].filter(Boolean).map(q=>({x:x(q),z:run.c.water+(run.o.top+run.o.base)/2}))}};
// Two-way time to the base of the reservoir.
function down(c,x,y){const col=c.importGrid?{x,y}:earthColumn(c,x,y),end=c.water+run.o.base,step=Math.max(1,(run.o.base-run.o.top)/60);let t=0;for(let z=c.water+run.o.top+step/2;z<end;z+=step)t+=2*step/earthMaterial(c,col,z)[0];return t}
function pair(){
 const n=at(),a=lines?.made.get(0),b=lines?.made.get(n);if(!a||!b)return null;const noise=num('rvNoise')/100;let A=a.a,B=b.a;
 if(noise>0){let s=0;for(const v of A)s+=v*v;const r=noise*Math.sqrt(s/A.length)/Math.SQRT2;let seed=7*lineAt()+1;const R1=()=>{seed=Math.imul(seed^seed>>>15,0x2c1b3c6d)+0x9e3779b9|0;return ((seed^seed>>>13)>>>0)/4294967296},rough=v=>{let e=0;for(let i=0;i<6;i++)e+=R1();return v+r*1.414*(e-3)};A=A.map(rough);B=B.map(rough)}
 const d=new Float32Array(A.length);let dd=0,aa=0,bb=0;const c=run.c,from=0;for(let i=from;i<d.length;i++){d[i]=B[i]-A[i];dd+=d[i]**2;aa+=A[i]**2;bb+=B[i]**2}
 let shift=0,x=0;for(let i=0;i<c.nx;i++){const t=b.t0[i]-a.t0[i];if(Math.abs(t)>Math.abs(shift)){shift=t;x=i}}
 return {A,B,d,nrms:aa+bb?200*Math.sqrt(dd)/(Math.sqrt(aa)+Math.sqrt(bb)):0,shift,x};
}

/* Plots */
const look=studioLook(()=>draw());for(const [id,name] of [['rvOne','Baseline seismic'],['rvTwo','Monitor seismic'],['rvDiff','4D difference']])studioDisplays.add('#'+id,{name,fields:look.fields});
const geo={};
function plot(id,title,{x,y,xlabel,ylabel,L=54,R=12,T=22,B=34}){
 const {ctx:g,w,h}=studioPlotCanvas($(id)),W=Math.max(20,w-L-R),H=Math.max(20,h-T-B);g.clearRect(0,0,w,h);g.fillStyle=css('--text');g.textAlign='left';g.font='600 11px '+css('--font');g.fillText(title,L,14);
 const f=geo[id]={g,L,T,W,H,x,y,X:v=>L+(v-x[0])/(x[1]-x[0])*W,Y:v=>T+(v-y[0])/(y[1]-y[0])*H};return Object.assign(f,{axes(){g.strokeStyle=css('--line2')||css('--line');g.lineWidth=1;g.strokeRect(L+.5,T+.5,W-1,H-1);g.font='10.5px '+css('--font');g.fillStyle=css('--muted');g.textAlign='center';for(const t of studioTicks(x[0],x[1],Math.max(2,W/70))){const p=f.X(t);if(p<L-1||p>L+W+1)continue;g.fillRect(p,T+H,1,4);g.fillText(t,p,T+H+15)}g.fillText(xlabel,L+W/2,T+H+28);g.textAlign='right';for(const t of studioTicks(Math.min(...y),Math.max(...y),Math.max(2,H/34))){const p=f.Y(t);if(p<T-1||p>T+H+1)continue;g.fillRect(L-4,p,4,1);g.fillText(t,L-7,p+4)}g.save();g.translate(11,T+H/2);g.rotate(-Math.PI/2);g.textAlign='center';g.fillText(ylabel,0,0);g.restore()}});
}
const mix=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t)),wet=v=>v<.5?mix([240,246,244],[74,160,150],2*v):mix([74,160,150],[8,64,78],2*v-1),press=v=>v>=0?mix([244,244,242],[178,48,38],v):mix([244,244,242],[36,84,170],-v);
// The part of the line on view, in km: all of it, or the body of a detailed earth with some room beside it.
function part(){const {m,o}=run,L=m.nx*m.dx,b=o.found?.body,g=run.c.importGrid;if(!b||!g)return [0,L/1000];const a=b.x0*g.dx,e=b.x1*g.dx,w=Math.max(.7*(e-a),6*(o.base-o.top)/4);return e-a>.6*L?[0,L/1000]:[Math.max(0,a-w)/1000,Math.min(L,e+w)/1000]}
function cells(f,nx,ny,colour){const {g,L,T,W,H}=f,cv=document.createElement('canvas');cv.width=nx;cv.height=ny;const a=new ImageData(nx,ny);for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)a.data.set([...colour(i,j),255],4*(j*nx+i));cv.getContext('2d').putImageData(a,0,0);g.imageSmoothingEnabled=false;const whole=run.m.nx*run.m.dx/1000,from=f.x[0]/whole*nx,to=f.x[1]/whole*nx;g.drawImage(cv,from,0,to-from,ny,L,T,W,H)}
function wells(f,mapped){
 const {g}=f,{m,r}=run;for(const [w,name,colour] of [[r.inj,'Injector','#c2410c'],[r.pro,'Producer','#1d4ed8']]){if(!w)continue;if(!mapped&&m.ny>1&&Math.abs(w[1]-rowAt())>1)continue;const x=f.X((w[0]+.5)*m.dx/1000);g.strokeStyle=g.fillStyle=colour;g.lineWidth=1.6;g.font='600 10.5px '+css('--font');g.textAlign=x>f.L+.7*f.W?'right':'left';const s=x>f.L+.7*f.W?-7:7;
  if(mapped&&m.ny>1){const y=f.Y((w[1]+.5)*m.dy/1000);g.beginPath();g.arc(x,y,4,0,7);g.fill();g.strokeStyle='#fff';g.stroke();g.lineWidth=3;g.strokeText(name,x+s,y+4);g.fillText(name,x+s,y+4)}else{g.beginPath();g.moveTo(x,f.T);g.lineTo(x,f.T+f.H);g.stroke();g.strokeStyle='#fff';g.lineWidth=3;const y=f.T+13+(w===r.pro&&r.inj?15:0);g.strokeText(name,x+s,y);g.fillText(name,x+s,y)}}
}
function key(f,low,high,colour,from){const {g,L,T,W,H}=f,w=90,x=L+W-w-8,y=T+H-14;g.globalAlpha=.88;g.fillStyle=css('--bg')||'#fff';g.fillRect(x-6,y-15,w+12,26);g.globalAlpha=1;for(let i=0;i<w;i++){g.fillStyle='rgb('+colour(from+(1-from)*i/w)+')';g.fillRect(x+i,y+1,1.5,7)}g.fillStyle=css('--text');g.font='10px '+css('--font');g.textAlign='left';g.fillText(low,x,y-3);g.textAlign='right';g.fillText(high,x+w,y-3)}
function draw(){
 if(!box.open)return;if(!run||owner!==D){for(const id of ['rvMap','rvFlow','rvCurve','rvOne','rvTwo','rvDiff']){const {ctx,w,h}=studioPlotCanvas($(id));ctx.clearRect(0,0,w,h)}$('rvWhen').textContent=$('rvLineAt').textContent=$('rvRead').textContent='';return}
 const {m,c,r,o,plan}=run,{nx,ny,nz}=m,f=frame(),kind=val('rvShow'),row=rowAt(),km=v=>v/1000,[XA,XB]=part(),S=kind==='S',top=r.top/1e6||1,oil=r.fluid,tone=S?v=>wet(clip(v/.8,0,1)):v=>press(clip(v/r.top,-1,1)),live=q=>m.phi[q]>0;
 $('rvWhen').textContent=fmt(f.t)+' years';$('rvLineAt').textContent=c.ny>1?geom(c,0,lineAt(),0).il:'';
 // Map: metres of fluid in the pores, or the largest pressure change of each column.
 const best=new Float64Array(nx*ny),any=new Uint8Array(nx*ny);let high=0;for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const p=j*nx+i;for(let z=0;z<nz;z++){const q=z*nx*ny+p;if(!live(q))continue;any[p]=1;if(S)best[p]+=f.S[q]*m.phi[q]*m.dz;else if(Math.abs(f.p[q])>Math.abs(best[p]))best[p]=f.p[q]}}
 for(const g of r.frames){if(!S)break;for(let p=0;p<nx*ny;p++){let s=0;for(let z=0;z<nz;z++)s+=g.S[z*nx*ny+p]*m.phi[z*nx*ny+p]*m.dz;high=Math.max(high,s)}}
 if(ny>1){const g=plot('rvMap',S?oil+' in the pores (m)':'Largest pressure change (MPa)',{x:[XA,XB],y:[0,km(ny*m.dy)],xlabel:'Along inline (km)',ylabel:'Across inlines (km)'});cells(g,nx,ny,(i,j)=>{const p=j*nx+i;return any[p]?S?wet(clip(best[p]/(high||1),0,1)):tone(best[p]):LIGHT});g.axes();g.g.strokeStyle='#111a';g.g.setLineDash([5,4]);const y=g.Y((row+.5)*m.dy/1000);g.g.beginPath();g.g.moveTo(g.L,y);g.g.lineTo(g.L+g.W,y);g.g.stroke();g.g.setLineDash([]);wells(g,true);S?key(g,'0',fmt(high,2),wet,0):key(g,'−'+fmt(top,2),'+'+fmt(top,2),press,-1)}
 else{const g=plot('rvMap',S?oil+' in the pores (m)':'Largest pressure change (MPa)',{x:[XA,XB],y:S?[Math.max(.01,high*1.08),0]:[top*1.08,-top*1.08],xlabel:'Distance (km)',ylabel:S?'Metres':'MPa'});g.axes();g.g.strokeStyle='#0f766e';g.g.lineWidth=2;g.g.beginPath();g.g.save();g.g.rect(g.L,g.T,g.W,g.H);g.g.clip();g.g.beginPath();for(let i=0;i<nx;i++)g.g[i?'lineTo':'moveTo'](g.X((i+.5)*m.dx/1000),g.Y(S?best[i]:best[i]/1e6));g.g.stroke();g.g.restore();wells(g,false)}
 {const g=plot('rvFlow',S?oil+' saturation on the line':'Pressure change on the line (MPa)',{x:[XA,XB],y:[m.z0+c.water,m.z0+nz*m.dz+c.water],xlabel:'Distance (km)',ylabel:'Depth (m)'});cells(g,nx,nz,(i,z)=>{const q=(z*ny+row)*nx+i;return live(q)?tone(S?f.S[q]:f.p[q]):LIGHT});g.axes();wells(g,false);S?key(g,'0','0.8',v=>wet(v),0):key(g,'−'+fmt(top,2),'+'+fmt(top,2),press,-1)}
 curves();
 const p=pair(),depth=c.domain==='Depth',step=depth?c.dz:c.dt,q=lines?.made.get(0),half=.5*(o.base-o.top)+c.water;
 let y=[0,(c.ns-1)*step];if(depth)y=[Math.max(0,c.water+o.top-1.2*(o.base-o.top)),Math.min(y[1],c.water+o.base+1.2*(o.base-o.top))];else{const col=c.importGrid?{x:c.nx>>1,y:lineAt()}:earthColumn(c,c.nx>>1,lineAt());let t=0,t1=0,t2=0;for(let z=1;z<c.water+o.base;z+=2){t+=4000/earthMaterial(c,col,z)[0];if(z<c.water+o.top)t1=t;t2=t}const h=Math.max(120,1.2*(t2-t1));y=[Math.max(0,t1-h),Math.min(y[1],t2+h)]}
 let level=1;if(p){const s=[];for(let i=0;i<p.A.length;i+=7)if(p.A[i])s.push(Math.abs(p.A[i]));s.sort((a,b)=>a-b);level=s[Math.floor(.99*s.length)]||1}
 for(const [id,name,a] of [['rvOne','Baseline',p?.A],['rvTwo','Monitor, '+fmt(f.t)+' years',p?.B],['rvDiff','Monitor − baseline, same scale',p?.d]]){
  const g=plot(id,name,{x:[XA,Math.min(XB,km((c.nx-1)*c.dx))],y,xlabel:'Distance (km)',ylabel:depth?'Depth (m)':'Two-way time (ms)'});
  if(a){const {image,left,top:up}=studioRaster(g.g,g.L,g.T,g.W,g.H),j0=y[0]/step,j1=y[1]/step,field=studioInterpolate((i,j)=>a[i*c.ns+j],Array.from({length:image.width},(_,i)=>clip((g.x[0]+(i+.5)*(g.x[1]-g.x[0])/image.width)*1000/c.dx,0,c.nx-1)),Array.from({length:image.height},(_,j)=>clip(j0+(j+.5)*(j1-j0)/image.height,0,c.ns-1)),c.nx,c.ns);studioRecolor(image,field,look.scale/level,look.lut||paletteLUT());g.g.putImageData(image,left,up)}else{g.g.fillStyle=css('--muted');g.g.font='11px '+css('--font');g.g.textAlign='center';g.g.fillText('Modelling the line…',g.L+g.W/2,g.T+g.H/2)}
  g.axes();
 }
 read(p);
}
function curves(){
 const {r,plan}=run,l=r.log,n=at(),{ctx:g,w,h}=studioPlotCanvas($('rvCurve'));g.clearRect(0,0,w,h);const L=54,W=Math.max(20,w-L-12),t1=l.at(-1).t||1,co2=r.fluid==='CO₂',mass=v=>co2?v*r.rho/1e9:v/1e6;
 const parts=[[co2?'CO₂ (Mt)':r.fluid+' (million m³)',plan.produce?[['Produced','#1d8a4e',l.map(a=>mass(a.oil))],['Left in place','#8a5a14',l.map(a=>mass(a.stored))]]:[['Stored','#0f766e',l.map(a=>mass(a.stored))],['Left the model','#8a5a14',l.map(a=>mass(a.left))]]],['Pressure change (MPa)',[...(plan.inject?[['Highest','#b23026',l.map(a=>a.rise/1e6)]]:[]),...(plan.produce?[['At the producer','#2454aa',l.map(a=>a.fall/1e6)]]:[])]]],H=(h-2*22-34-14)/2;
 parts.forEach(([title,list],k)=>{const T=22+k*(H+36),flat=list.flatMap(a=>a[2]);let lo=Math.min(0,...flat),hi=Math.max(0,...flat);if(hi-lo<1e-6)hi=lo+1;hi+=.08*(hi-lo);const X=t=>L+t/t1*W,Y=v=>T+(hi-v)/(hi-lo)*H;g.font='600 11px '+css('--font');g.textAlign='left';g.fillStyle=css('--text');g.fillText(title,L,T-8);g.strokeStyle=css('--line2')||css('--line');g.lineWidth=1;g.strokeRect(L+.5,T+.5,W-1,H-1);g.font='10.5px '+css('--font');g.fillStyle=css('--muted');g.textAlign='right';for(const v of studioTicks(lo,hi,Math.max(2,H/28))){const y=Y(v);if(y<T-1||y>T+H+1)continue;g.fillRect(L-4,y,4,1);g.fillText(v,L-7,y+4)}
  if(k){g.textAlign='center';for(const t of studioTicks(0,t1,Math.max(2,W/60)))if(t<=t1*1.001){g.fillRect(X(t),T+H,1,4);g.fillText(t,X(t),T+H+15)}g.fillText('Years',L+W/2,T+H+28)}
  g.strokeStyle='#8888';g.setLineDash([4,4]);g.beginPath();g.moveTo(X(l[n].t),T);g.lineTo(X(l[n].t),T+H);g.stroke();g.setLineDash([]);
  list.forEach(([name,colour,a],i)=>{g.strokeStyle=colour;g.lineWidth=2;g.beginPath();a.forEach((v,j)=>g[j?'lineTo':'moveTo'](X(l[j].t),Y(v)));g.stroke()});g.textAlign='right';let end=L+W;for(const [name,colour] of [...list].reverse()){g.fillStyle=css('--text');g.fillText(name,end,T-8);end-=g.measureText(name).width+17;g.fillStyle=colour;g.fillRect(end,T-13,12,2.5);end-=10}});
}
function read(p){
 const {r,own,plan}=run,a=r.log[at()],last=[];const co2=r.fluid==='CO₂';
 if(co2)last.push('CO₂ in place '+fmt(a.stored*r.rho/1e9)+' Mt of '+fmt(a.injected*r.rho/1e9)+' Mt injected.');else last.push('Recovered '+fmt(100*a.oil/(r.first||1))+'% of the '+r.fluid.toLowerCase()+' in place'+(own.case==='Waterflood'?', water cut '+Math.round(100*a.cut)+'%.':'.'));
 last.push('Pressure change: '+(plan.inject?'up to +'+fmt(a.rise/1e6)+' MPa':'')+(plan.inject&&plan.produce?', ':'')+(plan.produce?fmt(a.fall/1e6)+' MPa at the producer':'')+'.');
 if(at()&&((plan.inject&&a.qi<.98*own.rate)||(plan.produce&&a.qp<.98*own.rate)))last.push('A well slowed down to stay within safe pressure: '+fmt(Math.min(plan.inject?a.qi:1e9,plan.produce?a.qp:1e9))+' m³/day now.');
 if(r.joined<.3)last.push('A well is in a sand that connects to only '+fmt(100*r.joined,2)+'% of the reservoir. Move it for more flow.');if(p)last.push('On this line: NRMS '+fmt(p.nrms)+'%, time shift at the base of the reservoir up to '+fmt(1000*p.shift,2)+' ms.');if(run.c.modelMethod!=='convolution')last.push('Line shown by convolution. The volumes use your method.');$('rvRead').textContent=last.join(' ');
}
/* Results */
async function apply(){if(!run||owner!==D)return;const c=dated(at());if(c.importGrid){const g={...c.importGrid,name:run.c.importGrid.name+(at()?', after '+fmt(frame().t)+' years':', at the start'),units:'m/s',size:c.importGrid.values.byteLength};delete g.benchmarkId;if(crypto.subtle)g.sha256=[...new Uint8Array(await crypto.subtle.digest('SHA-256',g.values))].map(b=>b.toString(16).padStart(2,'0')).join('');box.close();studioUseGrid(g);return}$('geoHistory').value=c.geoHistory;setupChanged($('geoHistory'));box.close();$('status').textContent=at()?'The reservoir after '+fmt(frame().t)+' years is in the model. Remove it in the geology builder.':'The reservoir at the start is in the model.'}
function volumes(){if(!run||owner!==D)return;if(!at()){say('Choose a later date first.',true);return}const base=run.plan.start?dated(0):null,mon=dated(at()),noise=num('rvNoise')/100;box.close();studioTool.show(8,()=>$('lab4Export').closest('details'),'Time-lapse seismic','time');window.studioTimeLapse(base,mon,noise)}
function table(){const {r,plan}=run,rows=[['years','injected_m3','produced_'+r.fluid.toLowerCase().replace('₂','2')+'_m3','produced_water_m3','in_place_m3','left_the_model_m3','highest_pressure_change_MPa','producer_pressure_change_MPa','water_cut'],...r.log.map(a=>[a.t,a.injected,a.oil,a.water,a.stored,a.left,a.rise/1e6,a.fall/1e6,a.cut].map(v=>+v.toPrecision(7)))];download('reservoir.csv',[rows.map(a=>a.join(',')).join('\n')+'\n'],'text/csv')}
function picture(){const list=['rvMap','rvFlow','rvCurve','rvOne','rvTwo','rvDiff'].map($),w=Math.max(...list.map(c=>c.width)),h=Math.max(...list.map(c=>c.height)),cv=document.createElement('canvas');cv.width=3*w;cv.height=2*h;const g=cv.getContext('2d');g.fillStyle=css('--bg')||'#fff';g.fillRect(0,0,cv.width,cv.height);list.forEach((c,i)=>g.drawImage(c,(i%3)*w,Math.floor(i/3)*h));cv.toBlob(b=>download('reservoir.png',[b],'image/png'))}
function open(){
 if(!box.open)box.showModal();const c=model();if(c&&owner!==D){run=lines=null;for(const id of ['rvVolumes','rvField','rvApply','rvCsv','rvPng','rvDate'])$(id).disabled=true;const has=!c.importGrid&&geologyHistory.on(c)&&geologyHistory.model({...c,geoHistory:JSON.stringify(events(c))}).events.some(a=>a.strata||a.porous);$('rvRocks').value=has?'Simulated deposits':'Layers';$('rvMineral').value=37;if(!has){$('rvLayer').value=$('rvLast').value=Math.min(c.layers.length,Math.max(2,Math.ceil(c.layers.length/2)))}say('')}
 wells2();plan();if(c?.importGrid&&owner!==D&&!run&&found?.list?.length){const b=found.list[0];if(b.held&&val('rvCase')==='CO₂ injection')$('rvCase').value=b.oil>b.held/2?'Waterflood':'Gas production';plan();best()}draw();if(run&&owner===D&&!lines)seismic();
}
// Injector and producer at wells of the project, read where the well crosses the middle of the reservoir.
function wells2(){for(const id of ['rvIw','rvPw']){const n=$(id),was=n.value;n.replaceChildren(new Option('Position below',''),...studioWells.list.map(w=>new Option(w.name,w.id)));n.value=[...n.options].some(o=>o.value===was)?was:''}}
function atWell(who){const w=studioWells.find($(who+'w').value),c=model();if(!w||!c)return;const q=found?.span||[0,0],mid=c.water+(q[0]+q[1])/2,p=studioWells.spot(w,mid+(w.kb||0)),x=100*(p.u/c.dx+.5)/c.nx,y=100*(p.v/c.dy+.5)/c.ny;if(!(x>=0&&x<=100&&(c.ny<2||y>=0&&y<=100))){say(w.name+' is outside the model.',true);$(who+'w').value='';return}$(who+'x').value=x.toFixed(1);if(c.ny>1)$(who+'y').value=y.toFixed(1);say(w.name+' is the '+(who==='rvP'?'producer':'injector')+'. Press Run reservoir.')}
for(const who of ['rvI','rvP']){$(who+'w').onchange=()=>atWell(who);for(const k of ['x','y'])$(who+k).addEventListener('input',()=>{$(who+'w').value=''})}
// From a point on a section: the rock there, the well there and a case that has such a well.
function here(kind,p,f){
 open();const c=model();if(!c)return;const inject=kind==='inject',who=inject?'rvI':'rvP',now=R.cases[val('rvCase')];if(inject&&!now.inject)$('rvCase').value='CO₂ injection';if(!inject&&!now.produce)$('rvCase').value='Gas production';
 if(c.importGrid){plan();const g=c.importGrid,k=(Math.round(p.y)*g.nx+Math.round(p.x))*g.nz+Math.min(g.nz-1,Math.floor(p.z/g.dz)),i=found?.list?.findIndex(b=>b.id===found.label[k]);if(i>=0)$('rvBody').value=i}
 else if(f.facies!==undefined)$('rvRocks').value='Simulated deposits';else{$('rvRocks').value='Layers';$('rvLayer').value=$('rvLast').value=f.layer+1}
 $('rvTop').value=$('rvBase').value='';$(who+'w').value='';$(who+'x').value=(100*(p.x+.5)/c.nx).toFixed(1);if(c.ny>1)$(who+'y').value=(100*(p.y+.5)/c.ny).toFixed(1);plan();say((inject?'Injector':'Producer')+' placed. Press Run reservoir.');
}
// Wells in the largest body of connected rock: the injector where it is thickest, the producer in the thick rock farthest away. A producer of gas or oil stands above the contact.
function best(){
 const q=plan();if(!q)return false;const {c,o}=q,k=R.cases[val('rvCase')];let m;try{m=flowCells(c,o)}catch(e){say(e.message,true);return false}
 const {nx,ny,nz}=m,L=nx*ny,n=L*nz,body=new Int32Array(n),todo=new Int32Array(n);let big=0,most=0,id=0;
 for(let i=0;i<n;i++){if(!(m.phi[i]>0)||body[i])continue;id++;let a=0,b=1,sum=0;todo[0]=i;body[i]=id;while(a<b){const p=todo[a++],z=Math.floor(p/L),y=Math.floor(p%L/nx),x=p%nx;sum+=m.phi[p];const go=(on,r)=>{if(on&&m.phi[r]>0&&!body[r]){body[r]=id;todo[b++]=r}};go(x,p-1);go(x<nx-1,p+1);go(y,p-nx);go(y<ny-1,p+nx);go(z,p-L);go(z<nz-1,p+L)}if(sum>most){most=sum;big=id}}
 const thick=(low,high)=>{const a=new Float64Array(L);for(let i=0;i<n;i++){const z=m.z0+(Math.floor(i/L)+.5)*m.dz;if(body[i]===big&&z>=low&&z<high)a[i%L]+=m.phi[i]}return a},edge=p=>{const x=p%nx;return x<.08*nx||x>.92*nx},pickAt=(a,far)=>{let top=0,at=-1,score=-1;for(let p=0;p<L;p++)if(!edge(p))top=Math.max(top,a[p]);for(let p=0;p<L;p++){if(edge(p)||a[p]<.55*top||!a[p])continue;const s=far<0?a[p]:Math.hypot((p%nx-far%nx)*m.dx,(Math.floor(p/nx)-Math.floor(far/nx))*m.dy)*Math.min(1,a[p]/top);if(s>score){score=s;at=p}}return at};
 const put=(who,p)=>{$(who+'w').value='';$(who+'x').value=(100*(p%nx+.5)/nx).toFixed(1);if(ny>1)$(who+'y').value=(100*(Math.floor(p/nx)+.5)/ny).toFixed(1)};
 let pro=-1;if(k.produce){pro=pickAt(k.start?thick(-1e9,o.contact):thick(-1e9,1e9),-1);if(pro<0)pro=pickAt(thick(-1e9,1e9),-1);if(pro>=0)put('rvP',pro)}
 if(k.inject){const p=pickAt(thick(-1e9,1e9),pro);if(p>=0)put('rvI',p)}
 say('Wells stand in the largest connected sand. Press Run reservoir.');return true;
}
$('rvBest').onclick=best;$('rvBody').onchange=()=>{$('rvTop').value=$('rvBase').value=$('rvContact').value='';plan();best()};
// The same case again in the present model.
const again=()=>new Promise((done,fail)=>{const bad=why();if(bad)return fail(Error(bad));if(worker)return fail(Error('The reservoir is running.'));for(const who of ['rvI','rvP'])if($(who+'w').value)atWell(who);start();if(!worker)return fail(Error($('rvPlan').textContent||$('rvStatus').textContent));const wait=()=>{if(worker)return;document.removeEventListener('studio-reservoir',wait);run&&owner===D?done(run):fail(Error($('rvStatus').textContent||'The reservoir did not run.'))};document.addEventListener('studio-reservoir',wait)});
$('rvForm').onsubmit=e=>{e.preventDefault();start()};$('rvStop').onclick=()=>stop();$('rvClose').onclick=()=>box.close();box.addEventListener('close',()=>{turn++;if(worker)stop()});
$('rvForm').addEventListener('change',e=>{plan();if(['rvMixing','rvMineral','rvStress','rvScale'].includes(e.target.id))seismic();if(e.target.id==='rvNoise')draw()});
$('rvDate').oninput=$('rvLine').oninput=()=>seismic();$('rvShow').onchange=draw;
$('rvMap').onclick=e=>{const f=geo.rvMap;if(!run||!f||worker)return;const b=$('rvMap').getBoundingClientRect(),x=clip(100*(f.x[0]+(e.clientX-b.left-f.L)/f.W*(f.x[1]-f.x[0]))*1000/(run.m.nx*run.m.dx),0,100),y=clip(100*(e.clientY-b.top-f.T)/f.H,0,100),who=run.plan.produce&&(e.shiftKey||!run.plan.inject)?'rvP':'rvI';$(who+'x').value=x.toFixed(1);if(run.m.ny>1)$(who+'y').value=y.toFixed(1);say((who==='rvP'?'Producer':'Injector')+' moved. Press Run reservoir.')};
$('rvApply').onclick=apply;$('rvVolumes').onclick=volumes;$('rvField').onclick=()=>{if(!run||owner!==D)return;if(!at()){say('Choose a later date first.',true);return}const n=at();box.close();studioFieldSurvey.open(n)};$('rvCsv').onclick=table;$('rvPng').onclick=picture;
new ResizeObserver(()=>draw()).observe($('rvGrid'));document.addEventListener('studio-draw',()=>{if(box.open){plan();draw()}});
return {open,here,again,best,controls,marks,panels:output,forget(){if(worker)stop();run=lines=null;told()},get state(){return run?owner===D?'current':'old':'none'},get working(){return !!worker},get run(){return run},get lines(){return lines},pair,dated};
})();
window.studioReservoirWindow=studioReservoirWindow;

// Several modelling methods on one line of the generated model, side by side.
const studioMethodCompare=(()=>{
'use strict';
const box=$('methodCompare'),names={convolution:'1D convolution',...engineNames},kind=m=>engineUnmigrated(m,D?.c)?'Unmigrated':'Migrated position',order=['convolution','reflectivity','elastic','psf','ermmig','oneway','kirchhoff','erm'],L=54,T=20,B=30,GAP=12;
let runs=[],owner=null,job=0,view={x:0,y:0,zx:1,zy:1},boxes=[],fields={},palette='',level=1,shape={cols:1,rows:1};
// Settings that can take several values, with the methods they belong to. set turns one value into settings.
const stackSet=v=>({angleStack:'On',angleFrom:Math.max(0,v-2.5),angleTo:v+2.5}),lit={psfKernel:'Survey'},sweeps=[
 ['freq','Dominant frequency','Hz',order,10,40,v=>({freq:v}),c=>!['Ormsby','Klauder','Custom'].includes(c.wave)],
 ['angle','Incidence angle','°',['convolution','psf','ermmig','elastic'],5,35,stackSet],
 ['q','Q','',order,40,200,v=>({qFactor:v})],
 ['aperture','Aperture, largest dip','°',['psf','ermmig','oneway','kirchhoff','erm'],20,70,v=>({engineAngle:v})],
 ['kernel','Point response','',['psf'],['Band-limited','Survey','Gaussian'],{'Band-limited':'Dip-dependent',Survey:'From the survey',Gaussian:'Gaussian'},v=>({psfKernel:v})],
 ['offset','Longest offset of the survey','m',['psf'],2000,8000,v=>({...lit,illFar:v})],
 ['mute','Largest incidence angle of the survey','°',['psf'],10,50,v=>({...lit,illMute:v,angleStack:'Off'})],
 ['extra','Shots beyond the line','m',['psf'],0,4500,v=>({...lit,illExtra:v})],
 ['gap','Gap in the survey, at mid line','m',['psf'],0,3000,(v,c)=>({...lit,illGap:v,illGapAt:c.illGap>0?c.illGapAt:Math.round((c.nx-1)*c.dx/2)})],
 ['blur','Extra lateral blur','m',['psf'],0,300,v=>({psfBlur:v})],
 ['velocity','Migration velocity','%',['ermmig'],92,108,v=>({migVelocity:v})],
 ['migration','Migration method','',['ermmig'],['oneway','phaseshift','kirchhoff','rtm'],{oneway:'PSPI',phaseshift:'Phase shift',kirchhoff:'Kirchhoff',rtm:'Reverse time'},v=>({engineMigration:v})],
 ['spacing','Recorded trace interval','m',['ermmig'],0,150,v=>({migSpacing:v})],
 ['noise','Noise before migration','%',['ermmig'],0,30,v=>({migNoise:v})],
 ['surface','Free-surface multiples','%',['reflectivity','elastic'],0,100,v=>({rfSurface:v,rfSeabed:'On'})],
 ['accuracy','Accuracy','',order.filter(m=>m!=='convolution'),['Fast','Balanced','Accurate'],{Fast:'Fast',Balanced:'Balanced',Accurate:'Accurate'},v=>({engineAccuracy:v})]
],sweeping=()=>$('mcMode').value==='sweep',sweep=()=>sweeps.find(s=>s[0]===$('mcSet').value);
// The sections to make: {id, name, method, set}.
function jobs(){
 if(!sweeping())return order.filter(m=>chosen().includes(m)).map(m=>({id:m,name:names[m],method:m,set:{}}));
 const s=sweep(),m=$('mcMethod').value;if(!s)return [];const [,label,unit,,a,b,set]=s;if(Array.isArray(a))return a.map(v=>({id:v,name:b[v],method:m,set:set(v,D.c)}));
 const from=num('mcFrom'),to=num('mcTo'),n=Math.round(num('mcCount'));if(![from,to,n].every(Number.isFinite)||n<2||n>8||from===to)throw Error('Enter two different values and 2 to 8 steps.');
 return Array.from({length:n},(_,k)=>{const v=+(from+(to-from)*k/(n-1)).toPrecision(4);return {id:String(v),name:label+' '+v+(unit==='°'||unit==='%'?unit:unit&&' '+unit),method:m,set:set(v,D.c)}});
}
function sweepUI(from){
 if(!D)return;const on=sweeping(),mode=$('mcMethod'),was=mode.value||D.c.modelMethod,free=order.filter(m=>!blocked(m));mode.replaceChildren(...free.map(m=>new Option(names[m],m)));mode.value=free.includes(was)?was:'psf';if(!mode.value)mode.value=free[0];
 const old=$('mcSet').value,can=sweeps.filter(s=>s[3].includes(mode.value)&&(!s[7]||s[7](D.c)));$('mcSet').replaceChildren(...can.map(s=>new Option(s[1]+(s[2]?' ('+s[2]+')':''),s[0])));if(can.some(s=>s[0]===old))$('mcSet').value=old;else from='mcSet';
 const s=sweep(),numbers=!Array.isArray(s[4]);if(from==='mcSet'&&numbers){$('mcFrom').value=s[4];$('mcTo').value=s[5]}for(const n of box.querySelectorAll('[data-range]'))n.hidden=!numbers;$('mcSweep').hidden=!on;$('mcList').hidden=on;$('mcWhat').textContent=on?'One setting':'Methods';buttons();
}
const chosen=()=>[...box.querySelectorAll('#mcList input:checked')].map(n=>n.value),say=t=>$('mcStatus').textContent=t;
// The settings of the generated section, for another method.
function setup(method,set={}){const c={...D.c,modelMethod:method,...set,engineBackend:'CPU',engineDims:'Each inline'};if(c.psfKernel==='Modelled'||c.psfKernel==='Loaded')c.psfKernel='Band-limited';return c}
function blocked(m){if(anisotropic(D.c)&&!anisoMethods.includes(m))return 'This method is isotropic.';if(engineUnmigrated(m,D.c)&&D.c.domain==='Depth')return 'An unmigrated section needs the time domain.';return ''}
// row null models the whole survey.
async function model(c,row,stopped,tick){
 const n=c.nx*(row===null?c.ny:1),from=(row??0)*c.nx,arr=new Float32Array(n*c.ns);
 if(c.modelMethod==='convolution'){for(let i=0;i<n;i+=16){const end=Math.min(n,i+16);arr.set(traceBlock(c,from+i,from+end),i*c.ns);tick(end/n);await new Promise(r=>setTimeout(r));if(stopped())return null}return arr}
 const threads=cpuCount(),run=++enginePool.run,timer=setInterval(()=>{if(stopped())enginePool.cancel(run,Error(engineCancelled))},60);
 try{
  enginePool.start(threads);const r=await forwardEngines.engineCompute(c,{workers:threads,row,progress:tick,run:(k,args,slot,t)=>enginePool.call(k,args,slot,t||(()=>{}),run)});if(stopped())return null;
  return (await enginePool.call('effects',{c,p:r.stats.plan,data:r.data,start:from},0,()=>{},run)).data;
 }catch(e){if(stopped())return null;throw e}finally{clearInterval(timer)}
}
function numbers(a,b){let x=0,y=0,z=0,e=0;for(let i=0;i<a.length;i++){x+=a[i]*b[i];y+=a[i]*a[i];z+=b[i]*b[i];e+=(a[i]-b[i])**2}return y&&z?{r:x/Math.sqrt(y*z),misfit:Math.sqrt(e/z),ratio:Math.sqrt(y/z)}:null}
const reference=()=>runs.find(q=>q.id===$('mcReference').value)||runs[0];
function list(){
 const was=new Set(chosen()),first=!$('mcList').children.length;$('mcList').replaceChildren(...order.map(m=>{
  const label=document.createElement('label'),tick=document.createElement('input'),name=document.createElement('span'),time=document.createElement('em'),why=D?blocked(m):'';tick.type='checkbox';tick.value=m;tick.checked=!why&&(first?['convolution','psf','ermmig',D?.c.modelMethod].includes(m):was.has(m));tick.disabled=!!why;label.title=why||kind(m);name.textContent=names[m];
  if(D&&!why&&m!=='convolution')try{const p=forwardEngines.enginePlan(setup(m),undefined,cpuCount()),s=p.seconds/(p.lines||D.c.ny);time.textContent=s<1?'under 1 s':s<90?'about '+Math.round(s)+' s':'about '+Math.round(s/60)+' min'}catch(e){tick.checked=false;tick.disabled=true;label.title=e.message;time.textContent='not available'}
  label.append(tick,name,time);tick.onchange=buttons;return label;
 }));buttons();
}
function buttons(){const working=!$('mcStop').hidden;$('mcRun').disabled=!D||working||!sweeping()&&!chosen().length;$('mcCsv').disabled=$('mcPng').disabled=!runs.length;$('mcLineRow').hidden=!D||D.c.ny<2;const v=$('mcReference').value;$('mcReference').replaceChildren(...(runs.length?runs.map(q=>new Option(q.name,q.id)):[new Option('Run first','')]));if(runs.some(q=>q.id===v))$('mcReference').value=v}
async function go(){
 if(!D||busy)return say(busy?'Wait until the model is up to date.':'Generate a model first.');
 const id=++job,d=D,c0=d.c,row=c0.ny>1?Math.round((num('mcLine')-c0.il)/c0.step):0;if(!(row>=0&&row<c0.ny))return say('Enter an inline from '+c0.il+' to '+(c0.il+(c0.ny-1)*c0.step)+'.');
 let todo;try{todo=jobs()}catch(e){return say(e.message)}const stopped=()=>id!==job||busy||D!==d;runs=[];owner=d;fields={};$('mcStop').hidden=$('mcProgress').hidden=false;buttons();table();draw();const failed=[];
 for(const [i,{id:key,name,method:m,set}] of todo.entries()){
  if(stopped())break;say('Modelling '+name+'…');const t=performance.now();
  try{const c=setup(m,set);if(c.wave&&set.freq)waveValidate(c);studioCheckAllocation(forwardEngines&&m!=='convolution'?forwardEngines.enginePlan(c,undefined,1).bytes:c.nx*c.ns*4,'Method comparison');const a=await model(c,row,stopped,v=>{$('mcProgress').value=(i+v)/todo.length});if(!a)break;runs.push({id:key,name,set,method:m,a,c,row,seconds:(performance.now()-t)/1000})}catch(e){failed.push(name+': '+e.message)}
  if(id!==job)return;if(!level||runs.length===1)scale();buttons();table();draw();
 }
 if(id!==job)return;$('mcStop').hidden=$('mcProgress').hidden=true;buttons();say(failed.length?failed.join(' '):stopped()?'Stopped.':runs.length+(sweeping()?' sections on ':' methods on ')+(c0.ny>1?'inline '+(c0.il+row*c0.step):'this line')+'.');
}
function stop(){job++;$('mcStop').hidden=$('mcProgress').hidden=true;buttons();say('Stopped.')}
function scale(){const a=reference()?.a;if(!a)return;const s=Float32Array.from({length:Math.min(20000,a.length)},(_,i)=>Math.abs(a[Math.floor(i*a.length/Math.min(20000,a.length))])).sort();level=s[Math.floor(s.length*.995)]||s.at(-1)||1}
function table(){
 const ref=reference();$('mcTable').tBodies[0].replaceChildren(...runs.map(q=>{
  const row=document.createElement('tr'),same=ref&&kind(ref.method)===kind(q.method),n=same?numbers(q.a,ref.a):null,cells=[q.name,kind(q.method),...(q===ref?['reference','','']:n?[n.r.toFixed(3),Math.round(100*n.misfit)+' %',n.ratio.toFixed(2)]:['–','–','–']),q.seconds.toFixed(1)];
  for(const t of cells){const d=document.createElement('td');d.textContent=t;row.append(d)}if(!same)row.title='A migrated and an unmigrated section cannot be compared sample by sample.';
  const d=document.createElement('td'),b=document.createElement('button');b.type='button';const used=D?.c.modelMethod===q.method&&Object.entries(q.set).every(([k,v])=>D.c[k]===v);b.textContent=used?'In use':'Use';b.disabled=used;b.onclick=()=>{box.close();for(const [k,v] of Object.entries({...q.set,modelMethod:q.method})){const n=$(k);n.value=String(v);setupChanged(n)}};d.append(b);row.append(d);return row;
 }));
}
function draw(){
 const cv=$('mcPlot'),{ctx:g,w:W0,h:H0}=studioPlotCanvas(cv),css=getComputedStyle(document.documentElement),v=k=>css.getPropertyValue(k).trim();g.clearRect(0,0,W0,H0);boxes=[];g.font='11.5px '+v('--font');
 if(!runs.length&&D?.arr&&!busy){const c=D.c,row=c.ny>1?Math.round((num('mcLine')-c.il)/c.step):0;if(studioFirst.seismic(cv,{line:row,title:'The seismic of the model now',note:$('mcStop').hidden?'Choose what to compare on the left, then press Run.':'The first section is being made.'}))return}
 if(!runs.length){g.fillStyle=v('--muted');g.textAlign='center';g.fillText(D?'Choose what to compare and press Run.':'Generate a model first.',W0/2,H0/2);return}
 const c=runs[0].c,ref=reference(),diff=$('mcView').value==='difference',n=runs.length,cols=n<4?n:Math.ceil(n/2),rows=Math.ceil(n/cols),W=(W0-L-10-GAP*(cols-1))/cols,H=(H0-(T+B)*rows)/rows,nx=c.nx/view.zx,ny=c.ns/view.zy,x0=view.x*c.nx,y0=view.y*c.ns,gain=10**(num('mcGain')/20)/level/2,lut=paletteLUT(palette||undefined),step=verticalStep(c);shape={W,H};
 runs.forEach((q,k)=>{
  const col=k%cols,line=Math.floor(k/cols),left=L+col*(W+GAP),top=T+line*(H+T+B),other=diff&&q!==ref?kind(q.method)===kind(ref.method)?ref.a:null:undefined;boxes.push({x:left,y:top,q});
  g.save();g.beginPath();g.rect(left,top-T,W,T);g.clip();g.fillStyle=v('--text');g.textAlign='left';g.font='600 11px '+v('--font');g.fillText(q.name+(diff&&q!==ref&&other?' − '+ref.name:diff&&q===ref?', reference':''),left,top-6);g.restore();
  if(other===null){g.fillStyle=v('--muted');g.textAlign='center';g.font='11px '+v('--font');g.fillText('Different kind of section',left+W/2,top+H/2)}
  else{const {image,left:a,top:b}=studioRaster(g,left,top,W,H),rw=image.width,rh=image.height;fields[q.id]=studioField(fields[q.id],[q.a,other,x0,y0,nx,ny,rw,rh],()=>studioInterpolate((i,j)=>q.a[i*c.ns+j]-(other?other[i*c.ns+j]:0),Array.from({length:rw},(_,i)=>Math.max(0,Math.min(c.nx-1,x0+(i+.5)*nx/rw-.5))),Array.from({length:rh},(_,j)=>Math.max(0,Math.min(c.ns-1,y0+(j+.5)*ny/rh-.5))),c.nx,c.ns));studioRecolor(image,fields[q.id].data,gain*Number(val('polarity')),lut);g.putImageData(image,a,b)}
  g.strokeStyle=v('--line2')||v('--line');g.lineWidth=1;g.strokeRect(left+.5,top+.5,W-1,H-1);g.font='10.5px '+v('--font');g.fillStyle=v('--muted');g.textAlign='center';
  for(const t of studioTicks((x0-.5)*c.dx/1000,(x0+nx-.5)*c.dx/1000,Math.max(2,W/80))){const x=left+(t*1000/c.dx+.5-x0)/nx*W;if(x>left+8&&x<left+W-8){g.fillRect(x,top+H,1,4);g.fillText(t,x,top+H+15)}}if(line===rows-1)g.fillText('Distance (km)',left+W/2,top+H+27);
  if(!col){g.textAlign='right';const a=(y0-.5)*step,span=ny*step;for(const t of studioTicks(Math.max(0,a),a+span,Math.max(2,H/46))){const y=top+(t-a)/span*H;g.fillRect(L-4,y,4,1);g.fillText(t,L-7,y+4)}g.save();g.translate(11,top+H/2);g.rotate(-Math.PI/2);g.textAlign='center';g.fillText(c.domain==='Depth'?'Depth (m)':'TWT (ms)',0,0);g.restore()}
 });
}
{const cv=$('mcPlot');let grab=null;const spot=e=>{const p=studioPlotPointer(cv,e),b=boxes.find(q=>p.x>=q.x&&p.x<=q.x+shape.W&&p.y>=q.y&&p.y<=q.y+shape.H);return b?{u:(p.x-b.x)/shape.W,v:(p.y-b.y)/shape.H,q:b.q}:null},bound=()=>{view.x=Math.max(0,Math.min(1-1/view.zx,view.x));view.y=Math.max(0,Math.min(1-1/view.zy,view.y))};
 cv.addEventListener('wheel',e=>{const q=spot(e);if(!q)return;e.preventDefault();const f=e.deltaY<0?1.25:.8,x=view.x+q.u/view.zx,y=view.y+q.v/view.zy;view.zx=Math.max(1,Math.min(40,view.zx*f));view.zy=Math.max(1,Math.min(40,view.zy*f));view.x=x-q.u/view.zx;view.y=y-q.v/view.zy;bound();draw()},{passive:false});
 cv.addEventListener('pointerdown',e=>{if(e.button||!spot(e))return;grab={x:e.clientX,y:e.clientY,at:{...view}};cv.setPointerCapture(e.pointerId)});
 cv.addEventListener('pointermove',e=>{if(grab){view.x=grab.at.x-(e.clientX-grab.x)/shape.W/view.zx;view.y=grab.at.y-(e.clientY-grab.y)/shape.H/view.zy;bound();draw();return}const q=spot(e);if(!q){$('mcRead').textContent='';return}const c=q.q.c,i=Math.min(c.nx-1,Math.floor((view.x+q.u/view.zx)*c.nx)),j=Math.min(c.ns-1,Math.floor((view.y+q.v/view.zy)*c.ns));$('mcRead').textContent=(i*c.dx/1000).toFixed(2)+' km, '+(j*verticalStep(c)).toFixed(0)+(c.domain==='Depth'?' m: ':' ms: ')+runs.map(r=>r.name+' '+r.a[i*c.ns+j].toPrecision(3)).join(', ')});
 for(const t of ['pointerup','pointercancel'])cv.addEventListener(t,()=>{grab=null});cv.addEventListener('dblclick',()=>$('mcFit').click())}
for(const id of ['mcMode','mcMethod','mcSet'])$(id).onchange=()=>{sweepUI(id);runs=[];fields={};table();draw();buttons()};$('mcRun').onclick=go;$('mcStop').onclick=stop;$('mcClose').onclick=()=>box.close();$('mcFit').onclick=()=>{view={x:0,y:0,zx:1,zy:1};draw()};$('mcView').onchange=draw;$('mcGain').oninput=draw;$('mcReference').onchange=()=>{scale();table();draw()};$('mcPalette').append(studioPaletteSelect(v=>{palette=v;draw()}));
$('mcPng').onclick=()=>$('mcPlot').toBlob(b=>download('method-comparison.png',[b],'image/png'));
$('mcCsv').onclick=()=>{const ref=reference(),rows=['method,section,reference,correlation,misfit_percent,amplitude_ratio,seconds'];for(const q of runs){const n=kind(q.method)===kind(ref.method)?numbers(q.a,ref.a):null;rows.push([q.name,kind(q.method),ref.name,...(n?[n.r.toFixed(4),(100*n.misfit).toFixed(2),n.ratio.toFixed(4)]:['','','']),q.seconds.toFixed(2)].join(','))}download('method-comparison.csv',[rows.join('\n')+'\n'],'text/csv')};
for(const type of ['input','change'])box.addEventListener(type,e=>e.stopPropagation());
box.addEventListener('close',()=>{if(!$('mcStop').hidden)stop()});new ResizeObserver(()=>{if(box.open)draw()}).observe($('mcPlot'));
return {open(){if(owner!==D){runs=[];owner=D;fields={};view={x:0,y:0,zx:1,zy:1}}if(D){$('mcLine').min=D.c.il;$('mcLine').value=D.c.il+Math.min(D.c.ny-1,Math.max(0,num('iy')||0))*D.c.step;$('mcLine').step=D.c.step}if(!box.open)box.showModal();list();sweepUI('mcMode');table();draw();$('mcNote').textContent='Uses the settings of the generated section. Each method keeps its own options from the Method window. Migrated and unmigrated sections are different data and are not compared by numbers.';say(D?'':'Generate a model first.')},get runs(){return runs},line:model};
})();
window.studioMethodCompare=studioMethodCompare;

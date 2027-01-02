/* The outputs of a model as one matched set: seismic, sections made from it, and the true rock, all on the same samples. */
const studioOutputs=(()=>{
'use strict';
const box=$('outputSet'),M=outputMath,say=(t,bad)=>{$('osStatus').textContent=t;$('osStatus').classList.toggle('error',!!bad)};
// What each output is, and what it is used for. from: made from the angle stacks at no cost.
const items={
 near:{name:'Near stack',group:'Seismic',use:'Reflection strength with little effect of angle. Input for inversion and well ties.'},
 mid:{name:'Mid stack',group:'Seismic',use:'Second input for elastic inversion.'},
 far:{name:'Far stack',group:'Seismic',use:'Shows gas and soft sands that change with angle. Compare it with the near stack.'},
 full:{name:'Full stack',group:'Seismic',from:true,use:'The section for picking horizons and faults, and for comparison with a real line.'},
 ps:{name:'Converted waves (PS)',group:'Seismic',use:'Tells rock from fluid: S waves hardly notice gas. Vertical axis is that of the PP section.'},
 raw:{name:'Unmigrated, with diffractions',group:'Seismic',use:'Input for testing migration, diffraction imaging and denoise.'},
 a:{name:'Intercept (A)',group:'From the stacks',from:true,use:'Reflection at zero angle. One axis of the AVO crossplot.'},
 b:{name:'Gradient (B)',group:'From the stacks',from:true,use:'Change with angle. The other axis of the AVO crossplot.'},
 chi:{name:'Fluid section',group:'From the stacks',from:true,use:'A·cos χ + B·sin χ. The background is removed, so what is left is unusual rock or fluid.'},
 rel:{name:'Relative impedance',group:'From the stacks',from:true,use:'Layers instead of boundaries. Compare it with the true impedance to see what the wavelet loses.'},
 vp:{name:'Vp',group:'True rock',rock:true,unit:'m/s',use:'Velocity for depth conversion and migration. Target for velocity networks.'},
 vs:{name:'Vs',group:'True rock',rock:true,unit:'m/s',use:'Answer for elastic inversion.'},
 rho:{name:'Density',group:'True rock',rock:true,unit:'g/cm³',use:'Answer for elastic inversion.'},
 ai:{name:'Acoustic impedance',group:'True rock',rock:true,unit:'km/s·g/cm³',use:'Answer for impedance inversion of the near or full stack.'},
 ratio:{name:'Vp/Vs',group:'True rock',rock:true,unit:'',use:'Answer for fluid and lithology prediction.'},
 r:{name:'Reflectivity',group:'True rock',rock:true,unit:'',use:'Answer for deconvolution and resolution tests.'},
 rock:{name:'Rock type',group:'True rock',rock:true,truth:true,unit:'',use:'The rock of every sample: sand, shale, salt, gas sand and so on. Labels for facies networks.'},
 fault:{name:'Fault number',group:'True rock',rock:true,truth:true,unit:'',use:'0 away from faults. Labels for fault networks and for checking coherence and fault picks.'},
 age:{name:'Relative age',group:'True rock',rock:true,truth:true,unit:'',use:'Package of beds plus the share of it above the sample. Target for horizon and age networks.'},
 layer:{name:'Layer number',group:'True rock',rock:true,unit:'',use:'Labels for machine learning and for checking picked horizons.'}
};
const methods={convolution:'1D convolution',psf:'Adaptive PSF',ermmig:'Exploding reflector + migration',elastic:'Elastic layered response'},sure=['near','mid','far'];
let set=null,job=0,view=null,part='stacks',chi=0;
const ranges=()=>{const v=['osA','osB','osC','osD'].map(num);if(!v.every(Number.isFinite)||v[0]<0||v[3]>50||v.some((a,i)=>i&&a-v[i-1]<4))throw Error('Angles: four growing values from 0 to 50°, at least 4° apart.');return {near:[v[0],v[1]],mid:[v[1],v[2]],far:[v[2],v[3]]}};
const wanted=()=>Object.keys(items).filter(k=>box.querySelector('[data-make="'+k+'"]').checked);
// Settings of one seismic output. Noise of its own for every stack, as in separate data.
function setup(k,span){
 const c={...D.c,nout:1,engineBackend:'CPU',engineDims:'Each inline',engineDensity:'Model',elDiffraction:'Off',elWave:'PP',elTime:'PP'};if(['Modelled','Loaded'].includes(c.psfKernel))c.psfKernel='Band-limited';
 if(k==='raw')Object.assign(c,{modelMethod:'oneway',angleStack:'Off'});else if(k==='ps')Object.assign(c,{modelMethod:'elastic',elWave:'PS',elConversions:'On',angleStack:'On',angleFrom:Math.max(5,num('osA')),angleTo:Math.min(35,num('osD'))});else Object.assign(c,{modelMethod:$('osMethod').value,angleStack:'On',angleFrom:span[0],angleTo:span[1]});
 if($('osNoise').value==='none'){c.noise=0;for(const n of noiseTypes)c[n]=0}else{const n=['near','mid','far','ps','raw'].indexOf(k);c.noiseRun=n*104729;c.fxNoiseSeed=(c.fxNoiseSeed||0)+n*101}
 return c;
}
const blocked=k=>!D?'':k==='raw'&&D.c.domain==='Depth'?'Needs the time domain':anisotropic(D.c)&&(k==='raw'||k==='ps')?'This method is isotropic':items[k].truth&&!grown(D.c)?'Needs a detailed earth model':k==='layer'&&D.c.importGrid&&!grown(D.c)?'An imported grid has no layers':'',grown=c=>!!c.importGrid&&!!studioReservoirEarth.from(c.importGrid);
function seconds(c){if(c.modelMethod==='convolution')return c.nx*c.ny*4e-4;return forwardEngines.enginePlan(c,undefined,cpuCount()).seconds}
function plan(){
 for(const k in items){const n=box.querySelector('[data-make="'+k+'"]'),why=blocked(k);n.disabled=!!why||sure.includes(k);if(why)n.checked=false;n.closest('label').title=why||items[k].use}
 for(const o of $('osMethod').options)o.disabled=!!D&&anisotropic(D.c)&&o.value!=='convolution';if($('osMethod').selectedOptions[0]?.disabled)$('osMethod').value='convolution';
 const go=$('osRun');go.disabled=!D||!$('osStop').hidden;if(!D){$('osPlan').textContent='Generate a model first.';return}
 try{const r=ranges(),list=wanted(),t=['near','mid','far','ps','raw'].filter(k=>list.includes(k)).reduce((s,k)=>s+seconds(setup(k,r[k])),0),mb=list.length*D.c.nx*D.c.ny*D.c.ns*4/1048576;$('osPlan').textContent=list.length+' outputs, '+D.c.nx+(D.c.ny>1?' × '+D.c.ny:'')+' traces, '+Math.max(1,Math.round(mb))+' MiB, '+(t<2?'a few seconds':t<90?'about '+Math.round(t)+' s':'about '+Math.round(t/60)+' min')+'.'}catch(e){$('osPlan').textContent=e.message;go.disabled=true}
}
async function run(){
 if(!D||busy||liveDirty)return say('Wait until the model is up to date.',true);
 const id=++job,d=D,c=d.c,N=c.nx*c.ny*c.ns,stopped=()=>id!==job||D!==d||busy;let r,list;
 try{r=ranges();list=wanted();studioCheckAllocation((list.length+5)*N*4,'The output set',set?[]:[])}catch(e){return say(e.message,true)}
 release();$('osStop').hidden=$('osProgress').hidden=false;plan();let faults=null,beds=null;const out={},made={},todo=['near','mid','far','ps','raw'].filter(k=>list.includes(k));
 try{
  for(const [i,k] of todo.entries()){
   say('Modelling '+items[k].name.toLowerCase()+'…');const s=setup(k,r[k]);made[k]=s;
   const q=await studioMethodCompare.line(s,null,stopped,v=>{$('osProgress').value=(i+v)/(todo.length+1)});if(!q||stopped())throw Error('Stopped.');
   out[k]=q;
  }
  const stacks=sure.map(k=>out[k]),{A,B}=M.fit(stacks,sure.map(k=>r[k])),m=M.trend(A,B,sure.map(k=>r[k])),step=c.domain==='Depth'?c.dz:c.dt;chi=Math.round(M.fluidAngle(m));
  if(list.includes('full'))out.full=M.mean(stacks);if(list.includes('a'))out.a=A;if(list.includes('b'))out.b=B;if(list.includes('chi'))out.chi=M.project(A,B,chi);
  if(list.includes('rel')){const f=effectFreq(c),mean=2000;out.rel=M.relative(M.mean(stacks),c.ns,c.domain==='Depth'?1.2*mean/f/2/step:1200/f/step)}
  if(list.some(k=>items[k].rock)){
   say('Reading the true rock…');const q={vp:new Float32Array(N),vs:new Float32Array(N),rho:new Float32Array(N),layer:new Float32Array(N),r:new Float32Array(N)};let last=performance.now();
   for(let i=0;i<c.nx*c.ny;i++){M.rock(c,i%c.nx,Math.floor(i/c.nx),q);if(performance.now()-last>30){$('osProgress').value=(todo.length+i/c.nx/c.ny)/(todo.length+1);await new Promise(f=>setTimeout(f));if(stopped())throw Error('Stopped.');last=performance.now()}}
   if(list.includes('ai'))q.ai=q.vp.map((v,i)=>v*q.rho[i]/1000);if(list.includes('ratio'))q.ratio=q.vp.map((v,i)=>q.vs[i]?v/q.vs[i]:0);
   if(grown(c)&&list.some(k=>items[k].truth||k==='layer')){say('Reading faults and beds…');const t=await studioReservoirEarth.truth(c,async v=>{$('osProgress').value=(todo.length+v)/(todo.length+1);await new Promise(f=>setTimeout(f));if(stopped())throw Error('Stopped.')});q.rock=t.rock;q.fault=Float32Array.from(t.fault);q.age=t.age;q.layer=Float32Array.from(t.layer);faults=t.faults;beds=await studioReservoirEarth.horizons(c.importGrid).done}
   for(const k of list)if(items[k].rock)out[k]=q[k];
  }
  set={d,c,r,m,A,B,out,made,faults,beds,method:$('osMethod').value};for(const k of list)share(k);
  if(!parts().some(([v])=>v===part))part='stacks';say(list.length+' outputs are ready. They are in the project tree, and in Compare, Well tie, Real sections and Spectrum.');
 }catch(e){if(id===job)say(e.message==='Stopped.'&&D!==d?'The model changed. Run again.':e.message,e.message!=='Stopped.')}
 finally{if(id===job){$('osStop').hidden=$('osProgress').hidden=true;plan();told()}}
}
function stop(){job++;$('osStop').hidden=$('osProgress').hidden=true;say('Stopped.');plan()}
const title=k=>items[k].name+(sure.includes(k)?', '+set.r[k].join('–')+'°':k==='full'?', '+set.r.near[0]+'–'+set.r.far[1]+'°':k==='chi'?', χ '+chi+'°':'');
const key=k=>'output-'+k,runId=k=>'saved-library-'+key(k),data=k=>({c:{...(set.made[k]||set.c),nout:1},arr:set.out[k],n:set.c.nx*set.c.ny,peak:0});
// The seismic of the set becomes a source of the other tools.
function share(k){if(!items[k].rock)studioLabSources.retain('Set: '+title(k),data(k),key(k))}
function release(){if(!set)return;for(const k in set.out)studioLabSources.release(key(k));set=null}
function told(){if(box.open){table();draw()}studioResults.changed('outputs')}
// Fluid section at another angle.
function turn(v){if(!set)return;chi=Math.max(-90,Math.min(90,Math.round(v)));if(set.out.chi){set.out.chi=M.project(set.A,set.B,chi);share('chi')}$('osChi').value=chi;$('osChiOut').textContent=chi+'°';table();draw();studioResults.changed('outputs')}

/* Pictures */
const parts=()=>{if(!set)return [];const h=k=>k in set.out;return [['stacks','Near, mid and far',sure],['full','Full stack',['full']],['pair','Full stack and converted waves',['full','ps']],['raw','Unmigrated and full stack',['raw','full']],['avo','Intercept and gradient',['a','b']],['chi','Fluid section and full stack',['chi','full']],['inv','Relative and true impedance',['rel','ai']],['rock','Vp, Vs and density',['vp','vs','rho']],['ratio','Vp/Vs and fluid section',['ratio','chi']],['truth','Reflectivity and layers',['r','layer']],['labels','Rock type, relative age and faults',['rock','age','fault']]].filter(p=>p[2].every(h))};
const strong=(a,p)=>{const n=Math.min(20000,a.length),s=Float32Array.from({length:n},(_,i)=>Math.abs(a[Math.floor(i*a.length/n)])).sort();return s[Math.floor(p*(n-1))]||s.at(-1)||1};
const warm=()=>{const l=paletteLUT('viridis');return t=>{const q=Math.round(Math.max(0,Math.min(1,t))*255)*3;return [l[q],l[q+1],l[q+2]]}};
const lineAt=()=>Math.max(0,Math.min(set.c.ny-1,num('osLine')||0));
function panels(){
 const p=parts().find(q=>q[0]===part)||parts()[0];if(!p)return null;const {c}=set,y=lineAt(),step=verticalStep(c),depth=c.domain==='Depth',stackTop=Math.max(...sure.map(k=>strong(set.out[k],.99)));
 return p[2].map(k=>{
  const a=set.out[k],it=items[k],o=y*c.nx*c.ns,q={w:c.nx,h:c.ns,get:(i,j)=>a[o+i*c.ns+j],title:title(k)+(it.unit?' ('+it.unit+')':'')+(c.ny>1?', inline '+(c.il+y*c.step):''),short:it.name,xlabel:'Crossline',ylabel:depth?'Depth (m)':'Two-way time (ms)',x:i=>c.xl+i*c.step,y:j=>j*step,sx:c.dx,ux:'m',sy:step,uy:depth?'m':'ms'};
  if(it.rock&&k!=='r'){let lo=Infinity,hi=-Infinity;for(let i=0;i<a.length;i+=7)if(a[i]>0){lo=Math.min(lo,a[i]);hi=Math.max(hi,a[i])}return {...q,lo,hi:hi>lo?hi:lo+1,color:warm()}}
  const top=sure.includes(k)||k==='full'?stackTop:strong(a,k==='r'?.999:.99);return {...q,lo:-top,hi:top};
 });
}
function draw(){
 const list=parts();$('osShow').replaceChildren(...(list.length?list.map(p=>new Option(p[1],p[0])):[new Option('Run first','')]));$('osShow').value=list.some(p=>p[0]===part)?part:list[0]?.[0]||'';$('osLineRow').hidden=!set||set.c.ny<2;$('osChiRow').hidden=!set?.out.chi;$('osSave').disabled=!set;$('osEmpty').hidden=!!(set||D);$('osGrid').hidden=!set&&!D;if(!set){if(D&&box.open){if(!studioFirst.earth($('osPlot'),{kind:'impedance',title:'The earth of the set',note:'Tick what you need, then press Make the set.'}))studioFirst.wait('osPlot','The earth','Wait until the model is up to date.');studioFirst.wait('osCross','Intercept and gradient','A crossplot appears with near and far stacks.');$('osCrossNote').textContent=$('osEmpty').textContent}return}
 $('osLine').max=set.c.ny-1;$('osChi').value=chi;$('osChiOut').textContent=chi+'°';view??=studioResultView({name:'Output set',canvases:['osPlot'],main:false});
 const color=(()=>{const l=paletteLUT();return t=>{const q=Math.round(Math.max(0,Math.min(1,t))*255)*3;return [l[q],l[q+1],l[q+2]]}})(),p=panels();view.show([p.map(q=>q.color?q:{...q,color})]);cross();
}
// A–B crossplot of the peaks on the line, with the background trend and the direction of the fluid section.
function cross(){
 const cv=$('osCross'),{ctx:g,w,h}=studioPlotCanvas(cv),css=getComputedStyle(cv),v=n=>css.getPropertyValue(n).trim(),L=46,R=10,T=24,B=38,{c}=set,y=lineAt(),o=y*c.nx*c.ns,n=c.nx*c.ns,pts=[];g.clearRect(0,0,w,h);if(w<120||h<120)return;
 const a=set.A.subarray(o,o+n),b=set.B.subarray(o,o+n),ta=strong(a,.997),tb=strong(b,.997),floor=.06*ta;for(let i=0;i<c.nx;i++)for(let j=1;j<c.ns-1;j++){const q=i*c.ns+j,m=Math.abs(a[q])+Math.abs(b[q]);if(m>floor&&m>=Math.abs(a[q-1])+Math.abs(b[q-1])&&m>Math.abs(a[q+1])+Math.abs(b[q+1]))pts.push([a[q],b[q]])}
 let e=0;for(const [p,q] of pts)e+=(q-set.m*p)**2;const far=2.5*Math.sqrt(e/Math.max(1,pts.length)),X=p=>L+(p/ta/1.1+1)/2*(w-L-R),Y=q=>T+(1-q/tb/1.1)/2*(h-T-B),skip=Math.max(1,Math.ceil(pts.length/6000));
 g.strokeStyle=v('--line');g.lineWidth=1;g.strokeRect(L+.5,T+.5,w-L-R,h-T-B);g.beginPath();g.moveTo(X(0),T);g.lineTo(X(0),h-B);g.moveTo(L,Y(0));g.lineTo(w-R,Y(0));g.stroke();
 g.save();g.beginPath();g.rect(L,T,w-L-R,h-T-B);g.clip();let odd=0;pts.forEach((p,i)=>{const out=Math.abs(p[1]-set.m*p[0])>far;if(out)odd++;if(!out&&i%skip)return;g.fillStyle=out?'#d9481c':v('--muted');g.globalAlpha=out?.8:.3;g.beginPath();g.arc(X(p[0]),Y(p[1]),out?2:1.5,0,7);g.fill()});g.globalAlpha=1;
 g.strokeStyle=v('--text');g.lineWidth=1.5;g.beginPath();g.moveTo(X(-2*ta),Y(-2*ta*set.m));g.lineTo(X(2*ta),Y(2*ta*set.m));g.stroke();g.restore();
 g.fillStyle=v('--text');g.font='600 11px '+v('--font');g.textAlign='left';g.fillText('AVO crossplot of this line',L,15);g.font='10.5px '+v('--font');g.fillStyle=v('--muted');g.textAlign='center';for(const t of studioTicks(-ta,ta,4))g.fillText(studioShort(t),X(t),h-B+15);g.fillText('Intercept A',(L+w-R)/2,h-6);g.textAlign='right';for(const t of studioTicks(-tb,tb,4))g.fillText(studioShort(t),L-5,Y(t)+4);g.save();g.translate(11,(T+h-B)/2);g.rotate(-Math.PI/2);g.textAlign='center';g.fillText('Gradient B',0,0);g.restore();
 $('osCrossNote').textContent='Line: background, B = '+set.m.toFixed(2)+' A. Orange: '+odd.toLocaleString('en')+' peaks away from it, '+(pts.length?(100*odd/pts.length).toFixed(1):0)+' %.';
}

/* Where an output can go */
const places={main:'Main window',compare:'Compare with another section',tie:'Well tie',real:'Beside a real section',spectrum:'Spectrum',segy:'Save as SEG-Y'};
const goes=k=>items[k].rock?['main','segy']:D&&set&&D.c.domain==='Time'?Object.keys(places):Object.keys(places).filter(p=>p!=='tie');
const pickIn=(id,v)=>{const n=$(id);if(![...n.options].some(o=>o.value===v))n.add(new Option(studioLabSources.runs().find(r=>r.id===v)?.label||v,v));n.value=v;(n.onchange||(()=>n.dispatchEvent(new Event('change',{bubbles:true})))).call(n,new Event('change'));};
// id: a run that the tools know, such as original or that of an output.
function use(id,place,other){
 for(const d of document.querySelectorAll('dialog[open]'))d.close();
 if(place==='compare')studioComparison.show(other||(id==='original'?undefined:'original'),id);else if(place==='tie'){studioWellTie.open();pickIn('wtSource',id)}else if(place==='real'){studioSections.open();pickIn('rsSource',id)}else if(place==='spectrum')studioSpectrum.open();
}
function send(k,place){
 if(!set)return;if(place==='segy')return download(file(k),[bytes(k)],'application/octet-stream');
 if(place==='main'){const p=parts().find(q=>q[2].length===1&&q[2][0]===k)||parts().find(q=>q[2].includes(k));if(p)part=p[0];for(const d of document.querySelectorAll('dialog[open]'))d.close();studioResults.show('outputs');studioResults.changed('outputs');return}
 use(runId(k),place,k==='far'?runId('near'):k!=='full'&&set.out.full?runId('full'):runId('near'));
}
function table(){
 $('osTable').tBodies[0].replaceChildren(...(set?Object.keys(items).filter(k=>k in set.out):[]).map(k=>{const row=document.createElement('tr'),pick=document.createElement('select');pick.setAttribute('aria-label','Use '+items[k].name+' in');pick.add(new Option('Use in…',''));for(const p of goes(k))pick.add(new Option(places[p],p));pick.onchange=()=>{const p=pick.value;pick.value='';if(p)send(k,p)};
  for(const t of [title(k),items[k].use]){const d=document.createElement('td');d.textContent=t;row.append(d)}const d=document.createElement('td');d.append(pick);row.append(d);return row}));
}

/* Files */
const file=k=>({a:'intercept',b:'gradient',chi:'fluid_section',rel:'relative_impedance',ai:'acoustic_impedance',ratio:'vp_vs',r:'reflectivity',rock:'rock_type',fault:'fault_number',age:'relative_age',layer:'layer_number',rho:'density',ps:'converted_waves_ps',raw:'unmigrated'}[k]||k+(items[k].rock?'':'_stack'))+'.sgy';
const plainText=t=>t.replace(/[–−]/g,'-').replace(/χ/g,'chi').replace(/·/g,'*').replace(/³/g,'3').replace(/°/g,' deg');
// The text header says what the file holds.
function bytes(k){
 const b=traceFile(data(k),false,'seismic',true),u=new Uint8Array(b),c=set.c,made=set.made[k],words=items[k].use.split(' '),use=[''];for(const w of words){if((use.at(-1)+' '+w).length>72)use.push('');use[use.length-1]+=(use.at(-1)?' ':'')+w}
 const lines=[title(k).toUpperCase()+(items[k].unit?' ('+items[k].unit+')':'')+' - SEISMODEL STUDIO @@SEIS_VERSION@@','CREATOR OF SEISMODEL STUDIO: AMEUR HAMDANE','SEG-Y REV 1 / IEEE FLOAT / BIG ENDIAN / '+c.domain.toUpperCase()+' DOMAIN',items[k].rock?'TRUE ROCK OF THE MODEL ON THE SAMPLES OF THE SEISMIC':made?'SYNTHETIC SEISMIC, METHOD '+made.modelMethod.toUpperCase():'MADE FROM THE NEAR, MID AND FAR STACKS, METHOD '+set.method.toUpperCase(),c.nx+' CROSSLINES X '+c.ny+' INLINES, '+c.dx+' X '+c.dy+' M','INLINE BYTES 189-192, CROSSLINE 193-196, X 181-184, Y 185-188',...use];
 for(let i=0;i<40;i++){const line=plainText('C'+String(i+1).padStart(2)+' '+(i===39?'END TEXTUAL HEADER':lines[i]||'')).padEnd(80).slice(0,80);for(let j=0;j<80;j++)u[80*i+j]=line.charCodeAt(j)}return b;
}
function readme(names){
 const {c,r}=set,depth=c.domain==='Depth';return ['SeisModel Studio @@SEIS_VERSION@@: output set','','Model: '+(c.importGrid?.name||c.structure),'Grid: '+c.nx+' crosslines x '+c.ny+' inlines, '+c.dx+' x '+c.dy+' m, '+c.ns+' samples of '+(depth?c.dz+' m':c.dt+' ms'),'Method of the angle stacks: '+methods[set.method],'Background trend: B = '+set.m.toFixed(3)+' A. Fluid section at chi = '+chi+' degrees.','','All SEG-Y files have the same traces and samples. Inline is in bytes 189-192, crossline in 193-196, coordinates in 181-188.','The seismic is what a survey would give you. The rock files are the answer.','',...names.map(k=>file(k).padEnd(26)+title(k)+(items[k].unit?' ('+items[k].unit+')':'')+'. '+items[k].use),...(set.beds?['horizons.csv'.padEnd(26)+'Exact depth of the seabed and of the top of every package of beds.','faults.csv'.padEnd(26)+'Number, type, dip and slip of every fault, with the samples it cuts.','rock_types.csv'.padEnd(26)+'Names of the numbers in rock_type.sgy.','','This earth can be made again from its recipe: '+studioReservoirEarth.from(c.importGrid)]:c.importGrid?[]:['horizons.csv'.padEnd(26)+'Depth and two-way time of the base of every layer.']),'model.json'.padEnd(26)+'Every setting of the model and of each output.','look.py'.padEnd(26)+'Reads and plots the set. Needs segyio, numpy and matplotlib.','',
 'Ways to use it','  Interpretation   Pick on full_stack.sgy, then check against horizons.csv.','  AVO              Load near, mid and far stacks. Check your intercept and gradient against the files.','  Inversion        Invert the stacks and compare with acoustic_impedance.sgy and vp_vs.sgy.','  Machine learning The seismic files are the input, the rock files are the labels.','  Processing tests Start from unmigrated.sgy when it is in the set.',''].map(plainText).join('\n');
}
const python=names=>`# Reads every SEG-Y file of this set and plots the first inline.
import glob, os
import numpy as np, segyio, matplotlib.pyplot as plt

data = {}
for path in sorted(glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), "*.sgy"))):
    with segyio.open(path, strict=False) as f:
        inline = f.attributes(segyio.TraceField.INLINE_3D)[:]
        data[os.path.splitext(os.path.basename(path))[0]] = f.trace.raw[:][inline == inline[0]].T
        samples = f.samples
rock = {${names.filter(k=>items[k].rock&&k!=='r').map(k=>JSON.stringify(file(k).slice(0,-4))).join(', ')}}
columns = 3
rows = -(-len(data) // columns)
figure, axes = plt.subplots(rows, columns, figsize=(15, 3.6 * rows), squeeze=False)
for ax in axes.flat[len(data):]:
    ax.axis("off")
for ax, (name, a) in zip(axes.flat, data.items()):
    top = np.percentile(np.abs(a), 99) or 1
    view = dict(cmap="viridis") if name in rock else dict(cmap="seismic", vmin=-top, vmax=top)
    ax.imshow(a, aspect="auto", extent=(0, a.shape[1], samples[-1], samples[0]), **view)
    ax.set_title(name.replace("_", " "))
figure.tight_layout()
figure.savefig("output_set.png", dpi=130)
`;
function earthHorizons(c,beds){const rows=['horizon,inline,crossline,x_m,y_m,depth_m'];for(const b of beds)for(let y=0;y<c.ny;y++)for(let x=0;x<c.nx;x++){const z=b.z[y*c.nx+x];if(z===z){const g=geom(c,x,y,0);rows.push('"'+b.name+'",'+[g.il,g.xl,g.mx.toFixed(2),g.my.toFixed(2),z.toFixed(1)].join(','))}}return rows.join('\n')+'\n'}
async function save(){
 if(!set)return;const names=Object.keys(items).filter(k=>k in set.out),{c}=set;$('osSave').disabled=true;try{
  studioCheckAllocation(names.length*(3600+c.nx*c.ny*(240+4*c.ns)),'The package');const text=t=>new TextEncoder().encode(t).buffer,files=[];
  for(const k of names){say('Writing '+file(k)+'…');await new Promise(f=>setTimeout(f));files.push([file(k),bytes(k)])}
  const h=set.beds?earthHorizons(c,set.beds):M.horizons(c);if(set.faults)files.push(['faults.csv',text('id,type,dip_deg,slip_m,samples\n'+set.faults.map(f=>[f.id,f.type,f.dip_deg,f.throw_m,f.samples].join(',')).join('\n')+'\n')],['rock_types.csv',text('number,rock\n'+earthModels.rocks.map((n,i)=>i+','+n).join('\n')+'\n')]);if(h)files.push(['horizons.csv',text(h)]);const plain=q=>({...q,importGrid:q.importGrid?.name,earthRecipe:q.importGrid?studioReservoirEarth.from(q.importGrid)||undefined:undefined,regional:q.regional?regionalManifest(q):undefined});
  files.push(['README.txt',text(readme(names))],['look.py',text(python(names))],['model.json',text(JSON.stringify({application:'SeisModel Studio @@SEIS_VERSION@@',angles_deg:set.r,background_slope:set.m,chi_deg:chi,model:plain(c),outputs:Object.fromEntries(Object.entries(set.made).map(([k,q])=>[k,Object.fromEntries(Object.entries(q).filter(([n,v])=>v!==c[n]&&n!=='importGrid'&&n!=='regional'))]))},null,1))]);
  download('output_set.zip',zipStore(files),'application/zip');say(files.length+' files saved in output_set.zip. Start with README.txt.');
 }catch(e){say(e.message,true)}finally{$('osSave').disabled=!set}
}

/* Window */
for(const group of new Set(Object.values(items).map(i=>i.group))){const head=document.createElement('h3'),grid=document.createElement('div');head.textContent=group;grid.className='osMake';for(const [k,i] of Object.entries(items))if(i.group===group){const l=document.createElement('label'),t=document.createElement('input');t.type='checkbox';t.dataset.make=k;t.checked=!['ps','raw','rho','vs'].includes(k)||i.rock;l.append(t,i.name);grid.append(l)}$('osMake').append(head,grid)}
for(const [v,t] of Object.entries(methods))$('osMethod').add(new Option(t,v));
$('osRun').onclick=run;$('osStop').onclick=stop;$('osClose').onclick=()=>box.close();$('osSave').onclick=save;$('osShow').onchange=()=>{part=$('osShow').value;draw();studioResults.changed('outputs')};$('osLine').oninput=()=>{draw();studioResults.changed('outputs')};$('osChi').oninput=()=>turn(num('osChi'));$('osAuto').onclick=()=>turn(M.fluidAngle(set?.m||0));
$('osForm').onsubmit=e=>{e.preventDefault();if(!$('osRun').disabled)run()};for(const t of ['input','change'])box.addEventListener(t,e=>{e.stopPropagation();if($('osForm').contains(e.target))plan()});
box.addEventListener('close',()=>{if(!$('osStop').hidden)stop()});new ResizeObserver(()=>{if(box.open&&set)draw()}).observe($('osCross'));document.addEventListener('studio-draw',()=>{if(box.open)draw()});
document.addEventListener('seismodel-generated',()=>{if(box.open)plan();studioResults.changed('outputs')});
return {
 open(){if(!box.open){if(D&&!set&&methods[D.c.modelMethod])$('osMethod').value=D.c.modelMethod;else if(D&&!set){$('osMethod').value='psf';try{if(3*seconds(setup('near',[5,15]))>60)$('osMethod').value='convolution'}catch{$('osMethod').value='convolution'}}box.showModal()}plan();table();draw();say(set?set.d===D?'':'This set belongs to an earlier model. Run again to follow the present one.':'Choose what to make, then press Make the set.')},
 run,use,send,panels,turn,places,get set(){return set},get state(){return set?set.d===D?'current':'old':'none'},get working(){return !$('osStop').hidden},
 controls:()=>[{name:'Show',options:parts().map(p=>[p[0],p[1]]),get:()=>part,set:v=>{part=v}},...(set?.out.chi&&['chi','ratio'].includes(part)?['osChi']:[]),...(set?.c.ny>1?['osLine']:[])],files:()=>({readme,python,bytes,file})
};
})();
window.studioOutputs=studioOutputs;

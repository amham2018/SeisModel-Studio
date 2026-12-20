(()=>{
 const api=scienceLabTools;
 const specs=[
 ['Velocity',['Example PP gather','Selected prestack gather'],[
 ['Zero-offset time (ms)',500,1,1e6],['Minimum V (m/s)',1500,100,20000],['Maximum V (m/s)',3500,100,20000],['Half gate (samples)',6,1,40],['Stretch mute (%)',50,1,500],['Previous time (ms)',0,0,1e6],['Previous RMS (m/s)',2000,100,20000]]],
 ['AVO',[],['Upper','Lower'].flatMap((s,i)=>[[s+' Vp (m/s)',i?2600:2000,100,15000],[s+' Vs (m/s)',i?1350:1000,1,10000],[s+' density (g/cm³)',i?2.3:2,.1,10,.01]]).concat([['Maximum angle (°)',35,3,80]])],
 ['Rock physics',[],['A','B'].flatMap((s,i)=>[[s+' bulk K (GPa)',i?21:37,.1,500,.1],[s+' shear G (GPa)',i?7:44,.1,500,.1],[s+' density (g/cm³)',i?2.58:2.65,.1,10,.01]]).concat([['Mineral A (%)',70,0,100]])],
 ['Spectral Q',['Generated seismic','Example time trace'],[['Early start (index)',0,0,65534],['Late start (index)',256,1,65534],['Gate samples',256,16,65535],['FFT length',128,16,4096],['Q low (Hz)',5,0,2000],['Q high (Hz)',80,1,2000]]],
 ['4D repeatability',['Example monitor','Generated 4D pair'],[['Half window',24,2,256],['Maximum lag',6,1,64],['Stride',8,1,1024]]],
 ['Inversion',['Reference trace','Generated time trace','SEG-Y time trace'],[['Ricker (Hz)',25,1,200],['L1 penalty',.001,0,10,.0001],['Iterations',60,1,500],['Initial AI (MRayl)',5,.1,100,.1],['Input multiplier',1,1e-12,1e12,'any'],['Max |reflectivity|',.25,.01,.5,.01],['AI floor (MRayl)',.5,.01,100,.01],['AI ceiling (MRayl)',30,.1,100,.1]]],
 ['Structure',[],[['Half window',5,1,32]]],
 ['Horizon',[],[['Seed sample',100,1,65534],['Search lag',4,1,24],['Half gate',8,2,32],['Min correlation',.7,.1,1,.01],['Peak margin',.02,.01,.5,.01]]],
 ['VTI',[],[['Vertical Vp (m/s)',3000,500,12000],['Vertical Vs (m/s)',1600,100,8000],['Epsilon',.15,-.49,1,.01],['Delta',.05,-.49,1,.01],['Gamma',.1,-.49,1,.01]]],
 ['SEG-Y',['Time in ms','Depth in m (×1000 header)'],[['First trace',0,0,2147483647],['Trace count',128,1,256]]],
 ['Well synthetic',['Example log','Local LAS'],[['Top TWT (ms)',500,0,20000],['Interval (ms)',1,.25,10,.25],['Ricker (Hz)',25,1,150]]],
 ['Validation',[],[]],
 ['Acquisition',[],[['Shots',120,1,10000],['Shot spacing (m)',25,1,1000],['Receivers',96,1,5000],['Receiver spacing (m)',12.5,.5,500,.5],['Near offset (m)',100,0,5000],['CMP bin (m)',6.25,.25,1000,.25]]],
 ['Fluids',[],[['Vp (m/s)',3000,500,12000],['Vs (m/s)',1700,100,8000],['Density (g/cc)',2.3,.1,10,.01],['Porosity (%)',22,1,90],['Mineral K (GPa)',37,1,200],['Fluid A K (GPa)',2.5,.01,20,.01],['A density (g/cc)',1.03,.01,3,.01],['Fluid B K (GPa)',.1,.01,20,.01],['B density (g/cc)',.2,.01,3,.01]]],
 ['Velocity panel',['Example PP gather','Selected prestack gather'],[['Start (ms)',350,1,1e6],['End (ms)',650,1,1e6],['Min V (m/s)',1400,100,20000],['Max V (m/s)',2600,100,20000],['Half gate',5,1,24],['Stretch mute (%)',50,1,500]]],
 ['Conditioning',['Example trace','Generated time trace','SEG-Y time trace'],[['Low corner (Hz)',8,.1,500,.1],['High corner (Hz)',65,.1,1000,.1],['Filter order',4,1,12],['Hampel half gate',4,0,24],['MAD threshold',5,1,20,.1],['Phase (°)',0,-180,180]]]
 ];
 const dialog=$('scienceLab'),plot=$('sPlot'),ctx=plot.getContext('2d'),metric=$('sMetric');
 let previousSection;
 let ticket=0,record,selectedFile;
 let tab=0,source,output,current,inputs=[],coords=[];
 const add=(parent,tag,text)=>{const el=document.createElement(tag);parent.append(el);if(text!=null)el.textContent=text;return el};
 let survey=null,axis=-1,indexing=false;
 const line=$('sLine'),orientation=[...$('sOrient').children];
 function syncSurvey(){
  $('sSurvey').hidden=tab!==9;
  $('cubeExample').hidden=!!survey||indexing;
  $('sIndex').hidden=!!survey;
  $('sIndex').textContent=indexing?'Cancel indexing':'Index survey';
  $('sOrient').hidden=!survey;
  $('cubeSettings').hidden=!survey||survey.lines.some(a=>a.length<2);
  $('sLineBar').hidden=axis<0;
  line.disabled=axis<0;
  line.required=axis>=0;
  if(tab!==9)return;
  $('sContext').textContent=axis<0?'Zero-based file order. Set count to 1 for a waveform. Positions are relative to the first sample.':'Enter a line and calculate, or use the arrows. First position starts at zero on the sorted line.';
  inputs[0].parentElement.firstChild.textContent=axis<0?'First trace':'First position';
  orientation.forEach((b,i)=>b.setAttribute('aria-pressed',i===axis+1));
  const extent=a=>a.length+' ('+a[0]+' to '+a.at(-1)+')';
  $('sExtent').textContent=survey?'IL '+extent(survey.lines[0])+' / XL '+extent(survey.lines[1]):'Scan local headers to navigate lines.';
  if(axis>=0){
   const a=survey.lines[axis];
   $('sLineBar').firstElementChild.disabled=+line.value<=a[0];
   $('sLineBar').lastElementChild.disabled=+line.value>=a.at(-1);
  }
 }
 function orient(i){
  axis=i;
  if(previousSection)inputs[1].value=previousSection.width;
  previousSection=null;
  if(i>=0)line.value=survey.lines[i][0];
  inputs[0].value=0;
  syncSurvey();run();
 }
 orientation.forEach((button,i)=>button.onclick=()=>orient(i-1));
 function moveLine(dir){
  const lines=survey.lines[axis];
  const next=dir>0?lines.find(v=>v>+line.value):lines.findLast(v=>v<+line.value);
  if(next!==undefined){line.value=next;inputs[0].value=0;syncSurvey();run()}
 }
 $('sLineBar').firstElementChild.onclick=()=>moveLine(-1);
 $('sLineBar').lastElementChild.onclick=()=>moveLine(1);
 line.oninput=()=>{inputs[0].value=0;syncSurvey()};
 $('cubeExample').onclick=()=>{
  const transfer=new DataTransfer();
  transfer.items.add(fieldData.example());
  selectedFile.files=transfer.files;
  source.selectedIndex=0;survey=previousSection=null;axis=-1;
  inputs[1].value=128;
  $('cubeSettings').open=true;
  $('sIndex').click();
 };
 $('sIndex').onclick=async()=>{
  if(indexing){clear();$('sState').textContent='Indexing cancelled';return}
  const file=selectedFile.files[0];
  if(!file){$('sNote').textContent='Choose a SEG-Y file first.';return}
  clear();const id=ticket;
  indexing=true;syncSurvey();
  try{
   studioCheckAllocation(40*1024*1024,'Survey index');
   const result=await fieldData.survey(file,(n,total)=>{
    if(id!==ticket)throw Error('Cancelled');
    $('sState').textContent='Indexing '+Math.floor(100*n/total)+'%';
   });
   if(id!==ticket)return;
   survey=result;initCube();
   orient(result.lines[0].length<=result.lines[1].length?0:1);
  }catch(e){
   if(id!==ticket)return;
   indexing=false;syncSurvey();
   $('sState').textContent='Index unavailable';$('sNote').textContent=e.message;
  }
 };
 const cubeFields=['cubeIL','cubeXL','cubeNY','cubeNX'].map($);
 let cubeJob=0;
 function cubeSize(){
  if(!survey)return;
  const samples=survey.h.ns*Number($('cubeNX').value)*Number($('cubeNY').value);
  $('cubeInfo').textContent=survey.h.ns+' samples per trace / '+(samples/262144).toFixed(1)+' MiB amplitude data';
  $('cubeOpen').disabled=samples<4||samples>16777216;
  if(samples>16777216)$('cubeInfo').textContent+=' / Reduce to 64 MiB';
 }
 function initCube(){
  const [ils,xls]=survey.lines;
  const capacity=Math.floor(16777216/survey.h.ns);
  const ny=Math.min(ils.length,Math.max(2,Math.floor(Math.sqrt(capacity))));
  const nx=Math.min(xls.length,Math.floor(capacity/ny));
  [ils[0],xls[0],Math.min(ils.length,Math.floor(capacity/nx)),nx].forEach((v,i)=>cubeFields[i].value=v);
  cubeSize();
 }
 function stopCube(){
  cubeJob++;
  $('cubeOpen').textContent='Open 3D volume';
  cubeFields.forEach(f=>f.disabled=false);
 }
 $('cubeSettings').oninput=e=>{e.stopPropagation();cubeSize()};
 $('cubeOpen').onclick=async()=>{
  if(cubeFields[0].disabled){stopCube();cubeSize();return}
  const [il,xl,ny,nx]=cubeFields.map(f=>Number(f.value));
  if(cubeFields.some(f=>!f.value||!Number.isInteger(+f.value))){
   $('cubeInfo').textContent='Enter whole line numbers and counts.';return;
  }
  const id=++cubeJob;
  const depth=source.selectedIndex===1;
  cubeFields.forEach(f=>f.disabled=true);
  $('cubeOpen').textContent='Cancel loading';
  try{
   studioCheckAllocation(nx*ny*(survey.h.ns*6+20)+32*1024*1024,'SEG-Y volume',[survey]);
   const cube=await fieldData.cube(survey,{il,xl,nx,ny,depth},(n,total)=>{
    if(id!==cubeJob)throw Error('Cancelled');
    $('cubeInfo').textContent='Loading '+Math.floor(n*100/total)+'%';
   });
   if(id!==cubeJob)return;
   cubeSize();
   window.openFieldCube(cube,trace=>{
    previousSection={survey,axis,line:line.value,start:+inputs[0].value,width:+inputs[1].value,domain:source.selectedIndex};
    axis=-1;inputs[0].value=trace;inputs[1].value=1;syncSurvey();run();
   });
  }catch(e){if(id===cubeJob)$('cubeInfo').textContent=e.message}
  finally{if(id===cubeJob)stopCube()}
 };
 function clear(){
  if(cubeFields[0].disabled){stopCube();cubeSize()}
  if(indexing){indexing=false;syncSurvey()}
  $('sInvert').hidden=$('sBackSection').hidden=true;
  ticket++;$('sReport').disabled=true;output=current=null;metric.replaceChildren();ctx.clearRect(0,0,960,390);
  $('sTable').replaceChildren();$('sExport').disabled=true;$('sStack').hidden=true;
  $('sNote').textContent='';$('sState').textContent='Calculate to update';
 }
 function field(parent,[name,value,min,max,step=1]){
  const el=add(add(parent,'label',name),'input');
  Object.assign(el,{type:'number',min,max,step,value,required:true});
  return el;
 }
 function setup(){
  const src=$('sSource'),idx=source?.selectedIndex;
  src.querySelectorAll('label').forEach(e=>e.remove());coords=[];
  src.querySelector('input[type=file]')?.remove();selectedFile=null;
  if([5,15].includes(tab)&&idx===2)coords.push(field(src,['Trace index',0,0,2147483647]));
  if(tab===9||tab===10&&idx||[5,15].includes(tab)&&idx===2){
   selectedFile=add(src,'input');selectedFile.type='file';
   selectedFile.accept=tab===10?'.las,.txt':'.sgy,.segy';
   selectedFile.setAttribute('aria-label','Choose local file');
   selectedFile.onchange=()=>{previousSection=null;survey=null;axis=-1;syncSurvey();run()};
  }
  const project=[6,7].includes(tab)||[5,15].includes(tab)&&idx===1||tab===3&&idx===0||tab===4&&idx===1;
  if(project&&D){
   const {nx,ny,ns,domain}=D.c;
   coords=[field(src,['X index',Math.floor(nx/2),0,nx-1]),field(src,['Y index',Math.floor(ny/2),0,ny-1])];
   $('sContext').textContent=domain+' trace, '+ns+' samples. Indices start at zero.';
   if(tab===7){
    const offset=Math.floor(ny/2)*nx*ns+Math.floor(nx/2)*ns;
    let best=8;
    for(let j=9;j<ns-8;j++)if(Math.abs(D.arr[offset+j])>Math.abs(D.arr[offset+best]))best=j;
    if(nx>=3){
     const candidates=[];
     for(let j=9;j<ns-9;j++){
      const v=Math.abs(D.arr[offset+j]);
      if(v>Math.abs(D.arr[offset+j-1])&&v>=Math.abs(D.arr[offset+j+1]))candidates.push([v,j]);
     }
     const local={c:{...D.c,nx:3,ny:1},arr:D.arr.subarray(offset-ns,offset+2*ns)};
     for(const [,j] of candidates.sort((a,b)=>b[0]-a[0]).slice(0,60)){
      try{if(quantitative.pick(local,0,1,j,4,8).rows.length===3){best=j;break}}catch{continue}
     }
    }
    inputs[0].value=best;
   }
   if(tab===3){
    for(const el of inputs.slice(4))el.parentElement.hidden=domain==='Depth';
    const n=Math.min(256,Math.floor(ns/2));
    inputs[1].value=n;inputs[2].value=n;inputs[3].value=2**Math.floor(Math.log2(Math.max(16,n/2)));
   }
  }else $('sContext').textContent=[
   idx?'Uses the last selected PP offset gather. Scan at a known reflection time.':'500 m reflector, 2000 m/s, 41 offsets to 800 m.',
   'Single solid interface. Compare exact PP coefficients with Shuey approximations.',
   'Two minerals, no pore fluid. Sweep the volume fraction of mineral A.',
   idx?'Two pulses separated by 512 ms with imposed Q of 80. Use a power-of-two FFT length.':'Generate seismic first.',
   idx?'Generate a baseline and monitor first.':'Monitor delayed by 2.8 ms and scaled to 80% amplitude.',
   idx===2?'Select a time SEG-Y file. Choose a zero-based trace index.':idx?'Generate time-domain data first.':'Synthetic reflectors at 240 and 480 ms. Use History to inspect convergence.',
   'Generate a seismic section first.','Generate a seismic section first.',
   'Thomsen parameters for one homogeneous VTI medium.',
   'Zero-based file order, relative to the first sample. Up to 1,048,576 samples per window. Set count to 1 for a waveform.',
   idx?'Unwrapped LAS with DEPT, VP or DT, and RHOB. Up to 4 MiB.':'Example vertical log with three interfaces.',
   'CPU reference checks. One means pass and zero means fail.'
  ][tab];
  if(tab===10){
   const box=add(src,'label','Checkshots (optional)');
   box.style.display='block';
   const area=add(box,'textarea');
   area.addEventListener('input',()=>{inputs[0].disabled=!!area.value.trim()});
   inputs[0].disabled=false;
   area.id='checkshots';area.rows=4;area.placeholder='Depth m, TWT ms\n500, 500\n1100, 1020';
   area.style.cssText='width:100%;margin-top:4px;background:var(--ws-input);color:inherit;font:12px var(--mono)';
  }
  if(tab===14)$('sContext').textContent='Time and RMS velocity scan. Click a time to refine the peak in Velocity.';
  if(tab===15)$('sContext').textContent='Time traces only. Set Hampel half gate to zero to bypass despiking. Phase in Fourier convention.';
  if(tab===3&&idx===1)inputs.forEach((e,i)=>{e.parentElement.hidden=false;e.value=specs[3][2][i][1]});
  if(tab===0&&idx===1){
   const g=window.scienceGather();
   if(g)$('sContext').textContent='Selected '+g.options.mode+' '+g.options.axis+' gather, '+g.options.count+' traces. Set the gate to a reflection time. A minimum of half the offsets must survive muting.';
  }
  clear();
 }
 function select(i){
  previousSection=null;
  tab=i;survey=null;axis=-1;
  $('sNav').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.lab)===i));
  $('sMobile').value=String(i);
  $('sHeading').textContent=specs[i][0];
  $('sSource').replaceChildren();$('sFields').replaceChildren();
  const [,sources,fields]=specs[i];
  inputs=fields.map(f=>field($('sFields'),f));source=null;
  if(sources.length){
   source=add($('sSource'),'select');source.setAttribute('aria-label','Data source');
   sources.forEach(name=>source.add(new Option(name,name)));
   source.onchange=()=>{previousSection=null;if(tab!==9)setup();run()};
  }
  setup();syncSurvey();run();
 }
 async function calculate(p){
  const idx=source?.selectedIndex;
  if(tab===14){
   const g=idx?window.scienceGather():api.demo();
   if(idx&&g?.origin.revision!==liveRevision)throw Error('Regenerate a PP offset gather in Prestack.');
   return quantitative.panel(g,p);
  }
  if(tab===15&&!idx){
   const a=Float64Array.from({length:512},(_,i)=>waveValue({wave:'Ricker',freq:27},(i-170)*.002)-.7*waveValue({wave:'Ricker',freq:25},(i-320)*.002)+.09*Math.sin(1.5*i)+.2);
   a[95]+=3;
   return quantitative.condition(a,.002,p);
  }
  if(tab===12)return quantitative.fold(p);
  if(tab===13)return quantitative.fluid(p);
  if(tab===11)return quantitative.validation();
  if(tab===8)return quantitative.vti(p);
  if(selectedFile&&!selectedFile.files.length)throw Error('Choose a local file to begin.');
  if(tab===9||[5,15].includes(tab)&&idx===2){
   if(tab===9&&axis>=0)return fieldData.lineSection(survey,axis,+line.value,p[0],p[1],idx===1);
   if(tab===9&&p[1]>1)return fieldData.section(selectedFile.files[0],p[0],p[1],idx===1);
   const inversion=tab===5||tab===15,conditioning=tab===15;
   const g=await fieldData.segy(selectedFile.files[0],inversion?+coords[0].value:p[0],!inversion&&idx===1);
   if(inversion){
    if(conditioning)return quantitative.condition(g.arr,g.step/1000,p);
    if(g.code!==0&&g.code!==1||g.constant)throw Error('Inversion requires a varying live seismic trace. Check trace flags and amplitudes.');
    return quantitative.invert(g.arr,g.step/1000,p);
   }
   return {labels:[g.depth?'Depth (m)':'Time (ms)','Amplitude'],rows:Array.from(g.arr,(v,i)=>[i*g.step,v]),note:g.summary,blocked:g.constant||g.code!==0&&g.code!==1};
  }
  if(tab===10){
   if(idx&&selectedFile.files[0].size>4194304)throw Error('LAS exceeds 4 MiB.');
   const log=idx?fieldData.las(await selectedFile.files[0].text()):Array.from({length:601},(_,i)=>[500+i,i<120?2000:i<300?2600:i<420?2200:3000,2.2]);
   return fieldData.tie(log,p,$('checkshots').value);
  }
  if(tab===5&&!idx){
   const pulse=t=>waveValue({wave:'Ricker',freq:25},t);
   return quantitative.invert(Float64Array.from({length:512},(_,i)=>.12*pulse(i*.002-.24)-.08*pulse(i*.002-.48)),.002,p);
  }
  if(tab===0){
   const g=idx?window.scienceGather():api.demo();
   if(idx&&g&&g.origin.revision!==liveRevision)throw Error('Previous gather. Regenerate in Prestack after changing the model.');
   if(g)studioCheckAllocation(g.options.ns*384,'Full resolution stack');
   return api.velocity(g,p);
  }
  if(tab===1)return api.avo(p);
  if(tab===2)return api.rock(p);
  if(tab===3&&idx===1){
   const a=new Float64Array(512);
   for(let i=0;i<256;i++)for(let k=2;k<=48;k++){
    const f=k/.512,v=Math.cos(2*Math.PI*k*(i-128)/256)*Math.exp(-((f-40)**2)/1400);
    a[i]+=v;a[256+i]+=v*Math.exp(-Math.PI*f*.512/80);
   }
   return api.spectrum(a,.002,false,p);
  }
  if(tab===4&&!idx){
   const trace=lag=>Float64Array.from({length:700},(_,i)=>[90,200,350,510,610].reduce((s,j)=>s+waveValue({wave:'Ricker',freq:25},(i-j-lag)*.002),0));
   return api.shifts(trace(0),trace(1.4).map(x=>.8*x),2,'ms',p);
  }
  if(!D||busy||liveDirty||coords.length!==2)throw Error('Generate the current model and reopen the lab.');
  const [x,y]=coords.map(e=>+e.value),{nx,ns,nout,domain,dt,dz}=D.c;
  const start=(y*nx+x)*nout*ns,trace=d=>d.arr.subarray(start,start+ns),depth=domain==='Depth';
  if(tab===15){
   if(depth)throw Error('Select a time-domain model.');
   return quantitative.condition(trace(D),dt/1000,p);
  }
  if(tab===5){
   if(depth)throw Error('Use time-domain seismic for inversion.');
   return quantitative.invert(trace(D),dt/1000,p);
  }
  if(tab===6||tab===7){
   if(ns>16000||nx>16000||tab===7&&2*nx*(2*p[1]+1)*(2*p[2]+1)>1e7)throw Error('Reduce section size or tracking gate.');
   return tab===6?quantitative.tensor(D,y,x,p[0]):quantitative.pick(D,y,x,...p);
  }
  if(tab===3)return api.spectrum(trace(D),depth?dz:dt/1000,depth,p);
  const pair=window.sciencePair();
  if(!pair||pair.baseline!==D)throw Error('Create a 4D monitor for the current model first.');
  return api.shifts(trace(D),trace(pair.monitor),depth?dz:dt,depth?'m':'ms',p);
 }
 async function run(){
  clear();const id=ticket;
  try{
   if(!$('sForm').reportValidity())return;
   studioCheckAllocation(4*1024*1024,'Scientific lab');
   if(tab>=5)studioCheckAllocation(40*1024*1024,'Analysis workspace');
   const calculated=await calculate(inputs.map(e=>+e.value));
   if(ticket!==id)return;
   output=calculated;
   record={format:2,engine:'CPU',checkshots:tab===10?$('checkshots').value:undefined,section:axis>=0?{axis:['Inline','Crossline'][axis],line:+line.value}:undefined,version:$('studioBuildVersion').textContent,lab:specs[tab][0],source:source?.value,file:selectedFile?.files[0]?.name,revision:liveRevision,at:new Date().toISOString(),parameters:Object.fromEntries([...inputs,...coords].map(e=>[e.parentElement.firstChild.textContent,+e.value])),gather:[0,14].includes(tab)&&source.selectedIndex?window.scienceGather()?.origin:undefined};
   $('sReport').disabled=false;
   $('sStack').hidden=!output.extra;show(output);
  }catch(e){if(ticket!==id)return;$('sNote').textContent=e.message;$('sState').textContent='Check inputs'}
 }
 function show(data){
  current=data;
  $('sInvert').hidden=tab!==9||!!data.image||!!data.blocked||source.selectedIndex!==0;
  $('sBackSection').hidden=!previousSection||!!data.image;
  $('sStack').textContent=tab===5?(data===output?'History':'Inversion'):data===output?'View stack':'View scan';
  metric.replaceChildren();
  if(data.panel)metric.add(new Option('Time–velocity semblance',-3));
  if(data.image){
   metric.add(new Option('Section / Red and blue',-1));
   metric.add(new Option('Section / Grayscale',-2));
  }
  if(!data.panel)data.labels.slice(1).forEach((name,i)=>{if(data.rows.some(r=>Number.isFinite(r[i+1])))metric.add(new Option(name,i+1))});
  $('sNote').textContent=data.note;
  const box=$('sTable');box.replaceChildren();
  const table=add(box,'table'),header=add(table,'tr');
  data.labels.forEach(t=>add(header,'th',t));
  for(const row of data.rows.slice(0,150)){
   const tr=add(table,'tr');
   row.forEach(x=>add(tr,'td',x==null?'—':typeof x==='string'||Number.isInteger(x)?x:Number(x.toPrecision(9))));
  }
  $('sExport').disabled=false;
  $('sState').textContent=data.rows.length+' rows'+(data.rows.length>150?' / First 150 shown, CSV includes all':'');
  paint();
 }
 function paintSection({traces,step,depth,rms},gray){
  const n=traces.length,ns=traces[0].length;
  const raster=ctx.createImageData(815,288);
  // Retain the strongest signed excursion in each vertical display bin.
  const columns=traces.map(trace=>Float64Array.from({length:288},(_,y)=>{
   const lo=Math.floor(y*ns/288),hi=Math.floor((y+1)*ns/288);
   let peak=trace[lo];
   for(let j=lo+1;j<hi;j++)if(Math.abs(trace[j])>Math.abs(peak))peak=trace[j];
   return peak;
  }));
  for(let y=0;y<288;y++){

   for(let x=0;x<815;x++){
    const amp=columns[Math.floor(x*n/815)][y];
    const v=Math.max(-1,Math.min(1,amp/(3*rms||1))),a=Math.abs(v);
    const k=4*(y*815+x),rgb=gray?[128-127*v,128-127*v,128-127*v]:
     [248-a*(v<0?220:46),249-a*190,250-a*(v<0?76:204)];
    raster.data[k]=rgb[0];raster.data[k+1]=rgb[1];raster.data[k+2]=rgb[2];raster.data[k+3]=255;
   }
  }
  ctx.putImageData(raster,110,32);
  ctx.fillStyle=getComputedStyle(dialog).color;ctx.font='18px system-ui';ctx.textAlign='right';
  ctx.fillText(depth?'m':'ms',100,22);
  for(let i=0;i<=4;i++)ctx.fillText(Number((step*(ns-1)*i/4).toPrecision(5)),100,38+i*72);
  ctx.textAlign='center';
  const ticks=Math.min(n-1,4);
  for(let i=0;i<=ticks;i++){
   const j=Math.round(i*(n-1)/(ticks||1));
   ctx.fillText(current.rows[j][0],110+815*(j+.5)/n,346);
  }
  ctx.fillText(current.labels[0],515,378);
  ctx.fillText(gray?'Positive black / Negative white':'Positive red / Negative blue',515,22);
 }
 function paintPanel({width,height,lo,hi,first,last}){
  const color=getComputedStyle(dialog).color;
  for(let i=0;i<current.rows.length;i++){
   const q=current.rows[i][2];
   ctx.fillStyle=q==null?'#485462':'hsl('+(230-220*q)+' 78% '+(20+40*q)+'%)';
   ctx.fillRect(110+i%width*815/width,32+Math.floor(i/width)*288/height,815/width+1,288/height+1);
  }
  ctx.fillStyle=color;ctx.font='18px system-ui';ctx.textAlign='center';
  for(let i=0;i<=4;i++){
   ctx.fillText(Math.round(first+(last-first)*i/4),70,40+i*70);
   ctx.fillText(Math.round(lo+(hi-lo)*i/4),110+i*203.75,347);
  }
  ctx.fillText('RMS velocity (m/s)',510,378);
  ctx.fillText('TWT (ms)',64,20);
  ctx.fillText('Semblance   /   Blue 0   /   Red 1',510,20);
 }
 plot.onclick=e=>{
  if(current?.panel){
   const t=(e.offsetY*390/plot.clientHeight-32)/288;
   if(t<0||t>=1)return;
   const {first,last}=current.panel,idx=source.selectedIndex;
   const scan=inputs.slice(2).map(f=>f.value);
   select(0);source.selectedIndex=idx;setup();
   inputs[0].value=Math.round(first+(last-first)*Math.floor(t*61)/60);
   scan.forEach((v,i)=>inputs[i+1].value=v);run();return;
  }
  if(!current?.image||+metric.value>=0)return;
  const x=(e.offsetX*960/plot.clientWidth-110)/815,y=e.offsetY*390/plot.clientHeight;
  if(x<0||x>=1||y<32||y>=320)return;
  previousSection={survey,axis,line:line.value,start:+inputs[0].value,width:+inputs[1].value,domain:source.selectedIndex};
  inputs[0].value=current.rows[Math.floor(x*current.rows.length)][current.image.traceColumn||0];
  axis=-1;syncSurvey();
  inputs[1].value=1;
  run();
 };
 function transferFile(i,domain,params,restore){
  const files=selectedFile.files,previous=previousSection;
  select(i);
  source.selectedIndex=domain;
  setup();
  selectedFile.files=files;
  previousSection=previous;
  if(restore){survey=restore.survey;axis=restore.axis;line.value=restore.line;syncSurvey()}
  params.forEach((v,j)=>(i===5?coords:inputs)[j].value=v);
  run();
 }
 $('sInvert').onclick=()=>transferFile(5,2,[+inputs[0].value]);
 $('sBackSection').onclick=()=>{
  const restore=previousSection,{start,width,domain}=restore;
  previousSection=null;
  transferFile(9,domain,[start,width],restore);
 };
 function paint(){
  if(!current)return;
  const {labels,rows}=current,k=+metric.value,values=rows.map(r=>r[k]).filter(Number.isFinite);
  ctx.clearRect(0,0,960,390);
  plot.style.cursor=k<0?'crosshair':'default';
  if(k===-3)return paintPanel(current.panel);
  if(k<0)return paintSection(current.image,k===-2);
  const css=getComputedStyle(dialog);
  ctx.lineWidth=1;ctx.textAlign='left';ctx.font='18px system-ui';ctx.fillStyle=css.color;
  if(!values.length){ctx.fillText('No reliable values in this series',105,185);return}
  const min=Math.min(...values),max=Math.max(...values),span=max-min||1;
  ctx.textAlign='right';ctx.strokeStyle=css.getPropertyValue('--line2');
  for(let i=0;i<=4;i++){
   const y=320-i*72;
   ctx.fillText(Number((min+i*span/4).toPrecision(4)),101,y+5);
   ctx.beginPath();ctx.moveTo(110,y);ctx.lineTo(925,y);ctx.stroke();
  }
  ctx.textAlign='center';ctx.fillText(labels[0],515,380);
  const first=rows[0][0],range=rows.at(-1)[0]-first;
  for(let i=0;i<=4;i++)ctx.fillText(Number((first+range*i/4).toPrecision(5)),110+i*203.75,348);
  ctx.strokeStyle=css.getPropertyValue('--accent');ctx.lineWidth=3;ctx.beginPath();
  let pen=false;
  for(const r of rows){
   if(!Number.isFinite(r[k])){pen=false;continue}
   const x=110+815*(r[0]-first)/(range||1),y=320-288*(r[k]-min)/span;
   if(pen)ctx.lineTo(x,y);else{ctx.moveTo(x,y);ctx.lineTo(x+.5,y)}pen=true;
  }
  ctx.stroke();
 }
 for(const [name,indices] of [['Survey and wells',[9,12,10]],['Processing',[15,14,0,3]],['Interpretation',[6,7,4]],['Quantitative',[1,5,2,13,8]],['Diagnostics',[11]]]){
  add($('sNav'),'strong',name);
  const group=add($('sMobile'),'optgroup');group.label=name;
  for(const i of indices){
   const b=add($('sNav'),'button',specs[i][0]);
   b.dataset.lab=i;b.onclick=()=>select(i);
   group.append(new Option(specs[i][0],i));
  }
 }
 $('sMobile').onchange=e=>select(+e.target.value);
 metric.onchange=paint;
 $('sForm').onsubmit=e=>{e.preventDefault();run()};
 $('sForm').oninput=clear;
 $('sStack').onclick=()=>show(current===output?output.extra:output);
 $('sClose').onclick=()=>dialog.close();
 async function runRecord(){
  const file=selectedFile?.files[0],snapshot={...record,metric:metric.selectedOptions[0]?.textContent,view:current.labels,summary:current.note,rows:current.rows};
  try{
   if(file){
    const n=65536,full=file.size<=4*1024*1024;
    const ranges=full?[[0,file.size]]:[0,Math.floor((file.size-n)/2),file.size-n].map(start=>[start,start+n]);
    const bytes=await new Blob(ranges.map(([start,end])=>file.slice(start,end))).arrayBuffer();
    const digest=window.crypto.subtle?await crypto.subtle.digest('SHA-256',bytes):null;
    snapshot.inputFile={size:file.size,lastModified:file.lastModified,ranges,coverage:full?'full':'sampled',
     sha256:digest?Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join(''):null};
   }
   download('science-run.json',[JSON.stringify(snapshot,null,2)],'application/json');
  }catch(e){$('sNote').textContent='Run record failed. '+e.message}
 }
 $('sReport').onclick=runRecord;
 $('sExport').onclick=()=>{
  const csv=[current.labels,...current.rows].map(r=>r.join(',')).join('\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
  a.download=specs[tab][0]+'-'+current.labels[0]+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 };
 dialog.addEventListener('toggle',()=>{if(dialog.open&&!$('sFields').children.length)select(0)});
 $('wsScience').addEventListener('click',()=>select(tab));
 dialog.onclose=()=>{clear();survey=previousSection=null;axis=-1};
 document.addEventListener('seismodel-generated',()=>{if(dialog.open)clear()});
})();

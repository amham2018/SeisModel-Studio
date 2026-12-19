(()=>{
 const api=scienceLabTools;
 const specs=[
 ['Velocity',['Example PP gather','Selected prestack gather'],[
 ['Zero-offset time (ms)',500,1,1e6],['Minimum V (m/s)',1500,100,20000],['Maximum V (m/s)',3500,100,20000],['Half gate (samples)',6,1,40],['Stretch mute (%)',50,1,500],['Previous time (ms)',0,0,1e6],['Previous RMS (m/s)',2000,100,20000]]],
 ['AVO',[],['Upper','Lower'].flatMap((s,i)=>[[s+' Vp (m/s)',i?2600:2000,100,15000],[s+' Vs (m/s)',i?1350:1000,1,10000],[s+' density (g/cm³)',i?2.3:2,.1,10,.01]]).concat([['Maximum angle (°)',35,3,80]])],
 ['Rock physics',[],['A','B'].flatMap((s,i)=>[[s+' bulk K (GPa)',i?21:37,.1,500,.1],[s+' shear G (GPa)',i?7:44,.1,500,.1],[s+' density (g/cm³)',i?2.58:2.65,.1,10,.01]]).concat([['Mineral A (%)',70,0,100]])],
 ['Spectral Q',['Generated seismic','Example time trace'],[['Early start (index)',0,0,65534],['Late start (index)',256,1,65534],['Gate samples',256,16,65535],['FFT length',128,16,4096],['Q low (Hz)',5,0,2000],['Q high (Hz)',80,1,2000]]],
 ['4D repeatability',['Example monitor','Generated 4D pair'],[['Half window',24,2,256],['Maximum lag',6,1,64],['Stride',8,1,1024]]],
 ['Inversion',['Reference trace','Generated time trace','SEG-Y time trace'],[['Ricker (Hz)',25,1,200],['L1 penalty',.001,0,10,.0001],['Iterations',60,1,500],['Initial AI (MRayl)',5,.1,100,.1]]],
 ['Structure',[],[['Half window',5,1,32]]],
 ['Horizon',[],[['Seed sample',100,1,65534],['Search lag',4,1,24],['Half gate',8,2,32]]],
 ['VTI',[],[['Vertical Vp (m/s)',3000,500,12000],['Vertical Vs (m/s)',1600,100,8000],['Epsilon',.15,-.49,1,.01],['Delta',.05,-.49,1,.01],['Gamma',.1,-.49,1,.01]]],
 ['SEG-Y',['Time in ms','Depth in m (×1000 header)'],[['Trace index',0,0,2147483647]]],
 ['Well synthetic',['Example log','Local LAS'],[['Top TWT (ms)',500,0,20000],['Interval (ms)',1,.25,10,.25],['Ricker (Hz)',25,1,150]]],
 ['Validation',[],[]],
 ['Acquisition',[],[['Shots',120,1,10000],['Shot spacing (m)',25,1,1000],['Receivers',96,1,5000],['Receiver spacing (m)',12.5,.5,500,.5],['Near offset (m)',100,0,5000],['CMP bin (m)',6.25,.25,1000,.25]]],
 ['Fluids',[],[['Vp (m/s)',3000,500,12000],['Vs (m/s)',1700,100,8000],['Density (g/cc)',2.3,.1,10,.01],['Porosity (%)',22,1,90],['Mineral K (GPa)',37,1,200],['Fluid A K (GPa)',2.5,.01,20,.01],['A density (g/cc)',1.03,.01,3,.01],['Fluid B K (GPa)',.1,.01,20,.01],['B density (g/cc)',.2,.01,3,.01]]]
 ];
 const dialog=$('scienceLab'),plot=$('sPlot'),ctx=plot.getContext('2d'),metric=$('sMetric');
 let ticket=0,record,selectedFile;
 let tab=0,source,output,current,inputs=[],coords=[];
 const add=(parent,tag,text)=>{const el=document.createElement(tag);parent.append(el);if(text!=null)el.textContent=text;return el};
 function clear(){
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
  if(tab===9||tab===10&&idx||tab===5&&idx===2){
   selectedFile=add(src,'input');selectedFile.type='file';
   selectedFile.accept=tab===10?'.las,.txt':'.sgy,.segy';
   selectedFile.setAttribute('aria-label','Choose local file');
   selectedFile.onchange=run;
  }
  const project=[6,7].includes(tab)||tab===5&&idx===1||tab===3&&idx===0||tab===4&&idx===1;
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
   idx===2?'Select a time SEG-Y file. Inverts the first trace relative to its first sample.':idx?'Generate time-domain data first.':'Synthetic reflectors at 240 and 480 ms. Use History to inspect convergence.',
   'Generate a seismic section first.','Generate a seismic section first.',
   'Thomsen parameters for one homogeneous VTI medium.',
   'Local trace reader. Select the vertical domain explicitly. Positions are relative to the first sample.',
   idx?'Unwrapped LAS with DEPT, VP or DT, and RHOB. Up to 4 MiB.':'Example vertical log with three interfaces.',
   'CPU reference checks. One means pass and zero means fail.'
  ][tab];
  if(tab===3&&idx===1)inputs.forEach((e,i)=>{e.parentElement.hidden=false;e.value=specs[3][2][i][1]});
  if(tab===0&&idx===1){
   const g=window.scienceGather();
   if(g)$('sContext').textContent='Selected '+g.options.mode+' '+g.options.axis+' gather, '+g.options.count+' traces. Set the gate to a reflection time. A minimum of half the offsets must survive muting.';
  }
  clear();
 }
 function select(i){
  tab=i;
  [...$('sNav').children].forEach((b,k)=>b.setAttribute('aria-pressed',k===i));
  $('sSource').replaceChildren();$('sFields').replaceChildren();
  const [,sources,fields]=specs[i];
  inputs=fields.map(f=>field($('sFields'),f));source=null;
  if(sources.length){
   source=add($('sSource'),'select');source.setAttribute('aria-label','Data source');
   sources.forEach(name=>source.add(new Option(name,name)));
   source.onchange=()=>{setup();run()};
  }
  setup();run();
 }
 async function calculate(p){
  const idx=source?.selectedIndex;
  if(tab===12)return quantitative.fold(p);
  if(tab===13)return quantitative.fluid(p);
  if(tab===11)return quantitative.validation();
  if(tab===8)return quantitative.vti(p);
  if(selectedFile&&!selectedFile.files.length)throw Error('Choose a local file to begin.');
  if(tab===9||tab===5&&idx===2){
   const g=await fieldData.segy(selectedFile.files[0],tab===9?p[0]:0,tab===9&&idx===1);
   if(tab===5)return quantitative.invert(g.arr,g.step/1000,p);
   return {labels:[g.depth?'Depth (m)':'Time (ms)','Amplitude'],rows:Array.from(g.arr,(v,i)=>[i*g.step,v]),note:g.summary};
  }
  if(tab===10){
   if(idx&&selectedFile.files[0].size>4194304)throw Error('LAS exceeds 4 MiB.');
   const log=idx?fieldData.las(await selectedFile.files[0].text()):Array.from({length:601},(_,i)=>[500+i,i<120?2000:i<300?2600:i<420?2200:3000,2.2]);
   return fieldData.tie(log,p);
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
  if(tab===5){
   if(depth)throw Error('Use time-domain seismic for inversion.');
   return quantitative.invert(trace(D),dt/1000,p);
  }
  if(tab===6||tab===7){
   if(ns>16000||nx>16000||tab===7&&nx*(2*p[1]+1)*(2*p[2]+1)>1e7)throw Error('Reduce section size or tracking gate.');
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
   record={version:$('studioBuildVersion').textContent,lab:specs[tab][0],source:source?.value,file:selectedFile?.files[0]?.name,revision:liveRevision,at:new Date().toISOString(),parameters:Object.fromEntries([...inputs,...coords].map(e=>[e.parentElement.firstChild.textContent,+e.value])),gather:tab===0&&source.selectedIndex?window.scienceGather()?.origin:undefined};
   $('sReport').disabled=false;
   $('sStack').hidden=!output.extra;show(output);
  }catch(e){if(ticket!==id)return;$('sNote').textContent=e.message;$('sState').textContent='Check inputs'}
 }
 function show(data){
  current=data;
  $('sStack').textContent=tab===5?(data===output?'History':'Inversion'):data===output?'View stack':'View scan';
  metric.replaceChildren();
  data.labels.slice(1).forEach((name,i)=>{if(data.rows.some(r=>Number.isFinite(r[i+1])))metric.add(new Option(name,i+1))});
  $('sNote').textContent=data.note;
  const box=$('sTable');box.replaceChildren();
  const table=add(box,'table'),header=add(table,'tr');
  data.labels.forEach(t=>add(header,'th',t));
  for(const row of data.rows.slice(0,150)){
   const tr=add(table,'tr');
   row.forEach(x=>add(tr,'td',x==null?'—':typeof x==='string'?x:Number(x.toPrecision(6))));
  }
  $('sExport').disabled=false;
  $('sState').textContent=data.rows.length+' rows'+(data.rows.length>150?' / First 150 shown, CSV includes all':'');
  paint();
 }
 function paint(){
  if(!current)return;
  const {labels,rows}=current,k=+metric.value,values=rows.map(r=>r[k]).filter(Number.isFinite);
  ctx.clearRect(0,0,960,390);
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
 specs.forEach(([name],i)=>add($('sNav'),'button',name).onclick=()=>select(i));
 metric.onchange=paint;
 $('sForm').onsubmit=e=>{e.preventDefault();run()};
 $('sForm').oninput=clear;
 $('sStack').onclick=()=>show(current===output?output.extra:output);
 $('sClose').onclick=()=>dialog.close();
 $('sReport').onclick=()=>download('science-run.json',[JSON.stringify({...record,view:current.labels,summary:current.note,rows:current.rows},null,2)],'application/json');
 $('sExport').onclick=()=>{
  const csv=[current.labels,...current.rows].map(r=>r.join(',')).join('\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
  a.download=specs[tab][0]+'-'+current.labels[0]+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 };
 dialog.addEventListener('toggle',()=>{if(dialog.open&&!$('sFields').children.length)select(0)});
 $('wsScience').addEventListener('click',()=>select(tab));
 dialog.onclose=clear;
 document.addEventListener('seismodel-generated',()=>{if(dialog.open)clear()});
})();

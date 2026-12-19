(()=>{
 const api=scienceLabTools;
 const specs=[
 ['Velocity',['Example PP gather','Selected prestack gather'],[
 ['Zero-offset time (ms)',500,1,1e6],['Minimum V (m/s)',1500,100,20000],['Maximum V (m/s)',3500,100,20000],['Half gate (samples)',6,1,40],['Stretch mute (%)',50,1,500],['Previous time (ms)',0,0,1e6],['Previous RMS (m/s)',2000,100,20000]]],
 ['AVO',[],['Upper','Lower'].flatMap((s,i)=>[[s+' Vp (m/s)',i?2600:2000,100,15000],[s+' Vs (m/s)',i?1350:1000,1,10000],[s+' density (g/cm³)',i?2.3:2,.1,10,.01]]).concat([['Maximum angle (°)',35,3,80]])],
 ['Rock physics',[],['A','B'].flatMap((s,i)=>[[s+' bulk K (GPa)',i?21:37,.1,500,.1],[s+' shear G (GPa)',i?7:44,.1,500,.1],[s+' density (g/cm³)',i?2.58:2.65,.1,10,.01]]).concat([['Mineral A (%)',70,0,100]])],
 ['Spectral Q',['Generated seismic','Example time trace'],[['Early start (index)',0,0,65534],['Late start (index)',256,1,65534],['Gate samples',256,16,65535],['FFT length',128,16,4096],['Q low (Hz)',5,0,2000],['Q high (Hz)',80,1,2000]]],
 ['4D repeatability',['Example monitor','Generated 4D pair'],[['Half window',24,2,256],['Maximum lag',6,1,64],['Stride',8,1,1024]]]
 ];
 const dialog=$('scienceLab'),plot=$('sPlot'),ctx=plot.getContext('2d'),metric=$('sMetric');
 let tab=0,source,output,current,inputs=[],coords=[];
 const add=(parent,tag,text)=>{const el=document.createElement(tag);parent.append(el);if(text!=null)el.textContent=text;return el};
 function clear(){
  output=current=null;metric.replaceChildren();ctx.clearRect(0,0,960,390);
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
  const project=tab===3&&idx===0||tab===4&&idx===1;
  if(project&&D){
   const {nx,ny,ns,domain}=D.c;
   coords=[field(src,['X index',Math.floor(nx/2),0,nx-1]),field(src,['Y index',Math.floor(ny/2),0,ny-1])];
   $('sContext').textContent=domain+' trace, '+ns+' samples. Indices start at zero.';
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
   idx?'Generate a baseline and monitor first.':'Monitor delayed by 2.8 ms and scaled to 80% amplitude.'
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
 function calculate(p){
  const idx=source?.selectedIndex;
  if(tab===0)return api.velocity(idx?window.scienceGather():api.demo(),p);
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
  if(tab===3)return api.spectrum(trace(D),depth?dz:dt/1000,depth,p);
  const pair=window.sciencePair();
  if(!pair||pair.baseline!==D)throw Error('Create a 4D monitor for the current model first.');
  return api.shifts(trace(D),trace(pair.monitor),depth?dz:dt,depth?'m':'ms',p);
 }
 function run(){
  clear();
  try{
   if(!$('sForm').reportValidity())return;
   studioCheckAllocation(4*1024*1024,'Scientific lab');
   output=calculate(inputs.map(e=>+e.value));
   $('sStack').hidden=!output.extra;show(output);
  }catch(e){$('sNote').textContent=e.message;$('sState').textContent='Check inputs'}
 }
 function show(data){
  current=data;
  $('sStack').textContent=data===output?'View stack':'View scan';
  metric.replaceChildren();
  data.labels.slice(1).forEach((name,i)=>metric.add(new Option(name,i+1)));
  $('sNote').textContent=data.note;
  const box=$('sTable');box.replaceChildren();
  const table=add(box,'table'),header=add(table,'tr');
  data.labels.forEach(t=>add(header,'th',t));
  for(const row of data.rows.slice(0,150)){
   const tr=add(table,'tr');
   row.forEach(x=>add(tr,'td',x==null?'—':Number(x.toPrecision(6))));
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

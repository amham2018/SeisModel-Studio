(()=>{
 const lab=$('fxLab'),choice=$('fxChoice'),editor=effectEditor($('fxFields'),'preview'),fx=advancedFx;
 const actions=[$('fxPair'),$('fxAppend'),$('fxRun'),$('fxDownload')];
 let preview=null,timer;
 for(const [key,o] of Object.entries(fx.ops))choice.add(new Option(o.title,key));
 const fmt=v=>Number(v.toPrecision(5));
 function invalidate(message=''){
  clearTimeout(timer);preview=null;
  $('fxStatus').textContent=message;
  $('fxPlots').hidden=true;
  actions.forEach(b=>b.disabled=true);
 }
 function current(){
  const runs=studioLabSources.runs();
  const src=runs.find(r=>r.id==='processed')||runs.find(r=>r.id==='original');
  if(!src||busy||liveDirty||labJobActive)throw Error('Generate an up-to-date post-stack model and wait for processing to finish.');
  return src;
 }
 function draw(cv,series,xEnd,unit,low,high){
  const w=cv.clientWidth,h=cv.clientHeight,d=Math.min(devicePixelRatio||1,3);
  cv.width=w*d;cv.height=h*d;
  const g=cv.getContext('2d'),left=55,right=w-14,top=14,bottom=h-27;
  g.scale(d,d);g.font='10px monospace';g.fillStyle='#ceddea';g.strokeStyle='#35495c';
  for(let k=0;k<=4;k++){
   const y=top+k*(bottom-top)/4,x=left+k*(right-left)/4;
   g.beginPath();g.moveTo(left,y);g.lineTo(right,y);g.moveTo(x,top);g.lineTo(x,bottom);g.stroke();
   g.textAlign='right';g.fillText(String(Number((high+(low-high)*k/4).toPrecision(3))),left-5,y+3,46);
   g.textAlign=k===0?'left':k===4?'right':'center';
   if(w>400||k%2===0)g.fillText(fmt(xEnd*k/4)+(k===4?' '+unit:''),x,h-8,(right-left)/3);
  }
  g.beginPath();g.rect(left,top,right-left,bottom-top);g.clip();
  series.forEach((a,j)=>{
   g.strokeStyle=['#81c6ff','#ffc165','#ec89c7'][j];g.lineWidth=1.2;g.globalAlpha=.9;
   g.beginPath();
   for(let k=0;k<a.length;k++)g.lineTo(left+k*(right-left)/Math.max(1,a.length-1),bottom-(a[k]-low)/(high-low)*(bottom-top));
   g.stroke();
  });
 }
 function spectrum(a){
  const n=labFFTSize(a.length),r=new Float64Array(n),i=new Float64Array(n);
  for(let j=0;j<a.length;j++)r[j]=a[j]*(.5-.5*Math.cos(2*Math.PI*j/(a.length-1)));
  labFFT(r,i);
  return Float64Array.from({length:n/2+1},(_,k)=>Math.hypot(r[k],i[k]));
 }
 function paint(){
  if(!preview||!lab.open)return;
  const {series,spectra,peak,c,maxDb}=preview,depth=c.domain==='Depth';
  draw($('fxWave'),series,(c.ns-1)*verticalStep(c),depth?'m':'ms',-peak,peak);
  draw($('fxSpectrum'),spectra,.5/fx.dt(c),depth?'cycles/m':'Hz',-80,maxDb);
 }
 function limits(op,p,c,x){
  const t=fx.seconds(c,p),notes=[];
  if(fx.ops[op].time)notes.push('Nyquist '+fmt(.5/t)+' Hz'+(c.domain==='Depth'?' equivalent':''));
  if(['fxGhost','fxDeghost'].includes(op)){
   for(const [name,delay,pct] of [['Source',p.sourceMs,p.sourcePct],['Receiver',p.receiverMs,p.receiverPct]]){
    if(!pct)continue;
    const f=1000/delay;
    notes.push(name+' first nonzero minimum '+fmt(f)+' Hz'+(f>.5/t?' (above Nyquist)':''));
   }
  }
  if(op==='fxDrift'||op==='fxAlign')notes.push('This bin / '+fmt((op==='fxAlign'?-1:1)*p.drift*Math.sin(2*Math.PI*x/p.wavelength+p.angle*Math.PI/180))+' samples');
  if(p.natural)notes.push(fmt(-20*Math.log10(2*p.zeta))+' dB at '+fmt(p.natural)+' Hz');
  if(p.bubbleMs)notes.push('Bubble frequency '+fmt(1000/p.bubbleMs)+' Hz');
  if(p.cable){const cos=Math.cos(p.incidence*Math.PI/180),delay=2*p.cable*cos/p.water;notes.push('Ghost delay '+fmt(delay*1000)+' ms / First notch '+fmt(1/delay)+' Hz / Reflection there '+fmt(100*Math.exp(-2*(2*Math.PI/delay/p.water*p.sea*cos)**2))+'%')}
  if(p.refHz)notes.push('Delay of half the reference frequency at trace end '+fmt((c.ns-1)*t*1000/(Math.PI*p.quality)*Math.LN2)+' ms');
  if(op==='fxNoise')notes.push('Target SNR '+p.snr+' dB before wet mixing');
  if(op==='fxReverb'||op==='fxDereverb')notes.push('Echo interval '+fmt(p.period/(1000*t))+' samples');
  if(p.cap!==undefined)notes.push('Maximum gain '+fmt(10**(p.cap/20))+'×');
  if(p.frame)notes.push('FFT '+labFFTSize(p.frame)+' samples / 50% overlap');
  if(op==='fxSubtract')notes.push('Noise gate 0–'+fmt((p.gate-1)*verticalStep(c))+(c.domain==='Depth'?' m':' ms'));
  $('fxLimits').textContent=notes.join(' / ');
 }
 function refresh(){
  invalidate();$('fxLimits').textContent='';
  try{
   const src=current(),c=src.data.c,op=choice.value,p=editor.read();
   if(c.ns<3)throw Error('At least three samples are required.');
   for(const id of ['fxIL','fxXL'])if(!$(id).checkValidity())throw Error('Choose an inline and crossline on the survey grid.');
   const x=(num('fxXL')-c.xl)/c.step,y=(num('fxIL')-c.il)/c.step;
   if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>=c.nx||y<0||y>=c.ny)throw Error('Bin outside survey.');
   studioCheckAllocation(c.ns*256+262144,'Effect preview',[src.data]);
   const offset=(y*c.nx+x)*c.ns;
   const a=src.data.arr.slice(offset,offset+c.ns),b=fx.plan(op,p,c)(a,x,y),res=b.map((v,j)=>v-a[j]);
   const series=[a,b,res],spectra=series.map(spectrum),max=a=>a.reduce((s,v)=>Math.max(s,Math.abs(v)),0);
   const ref=max(spectra[0]),peak=Math.max(...series.map(max))||1;
   let maxDb=10;
   for(const bins of spectra)for(let i=0;i<bins.length;i++){
    bins[i]=20*Math.log10(Math.max(1e-4,bins[i]/(ref||1)));
    maxDb=Math.max(maxDb,Math.ceil(bins[i]/10)*10);
   }
   const m=labMetrics(a,b),ra=fx.rms(a),rb=fx.rms(b);
   $('fxNumbers').textContent='RMS '+fmt(ra)+' → '+fmt(rb)+' / Residual RMS '+fmt(fx.rms(res))+' / NRMS '+fmt(m.nrms)+'% / Correlation '+(ra&&rb?fmt(m.correlation):'—');
   $('fxSource').textContent=src.label+' / '+c.ns+' samples / '+verticalStep(c)+(c.domain==='Depth'?' m':' ms')+' interval'+(ref?'':' / No input spectral energy, reference 1');
   limits(op,p,c,x);
   preview={series,spectra,peak,c,maxDb,op,p,x,y};
   $('fxPlots').hidden=false;paint();
   actions.forEach(b=>b.disabled=false);
  }catch(e){invalidate(e.message)}
 }
 function select(){
  const op=choice.value;
  editor.select(op);
  $('fxNote').textContent=fx.ops[op].note;
  const pair=fx.pair[op];
  $('fxPair').hidden=!pair;
  if(pair){
   $('fxPair').title='Append '+fx.ops[op].title+' and '+fx.ops[pair].title;
   $('fxPair').textContent='Pair with '+fx.ops[pair].title.toLowerCase();
  }
  $('fxModel').hidden=!['fxGhost','fxDeghost'].includes(op);
 }
 function open(stage){
  lab.showModal();
  invalidate();
  if(stage)choice.value=val('labOp');
  select();
  if(D){
   const c=D.c,pt=window.studioViews&&viewInfo?studioViews.tracePoint():{x:c.nx>>1,y:c.ny>>1};
   for(const [id,start,count,j] of [['fxIL',c.il,c.ny,pt.y],['fxXL',c.xl,c.nx,pt.x]]){
    const field=$(id);field.min=start;field.max=start+(count-1)*c.step;field.step=c.step;field.value=start+Math.min(count-1,j)*c.step;
   }
  }
  try{if(stage)editor.write(fxEditor.read());refresh()}catch(e){invalidate(e.message)}
 }
 $('openFxLab').onclick=()=>open(false);
 $('fxInspect').onclick=()=>{if(!panelFx.has(val('labOp')))return open(true);let p;try{p=fxEditor.read();}catch{}openTransformLab(val('labOp'),p);};
 $('fxClose').onclick=()=>lab.close();
 lab.onclose=()=>invalidate();
 choice.onchange=()=>{select();refresh()};
 lab.oninput=e=>{
  if(e.target===choice)return;
  invalidate();timer=setTimeout(refresh,180);
 };
 $('fxDefaults').onclick=()=>{if(D)editor.write(fx.defaults(choice.value,D.c));refresh()};
 $('fxModel').onclick=()=>{
  if(!D)return;
  const c=D.c;
  editor.write({sourcePct:c.ghost,receiverPct:c.receiverGhost,sourceMs:c.ghostDelay,receiverMs:c.receiverDelay});refresh();
 };
 $('fxDownload').onclick=()=>{
  if(!preview)return;
  const {series,c,x,y}=preview;
  const lines=['inline,crossline,sample,'+(c.domain==='Depth'?'depth_m':'twt_ms')+',input,output,output_minus_input'];
  for(let i=0;i<c.ns;i++)lines.push([c.il+y*c.step,c.xl+x*c.step,i,i*verticalStep(c),...series.map(a=>a[i])].join(','));
  download(choice.value+'-trace.csv',[lines.join('\n')+'\n'],'text/csv');
 };
 function transfer(run,pair=false){
  if(!preview)return;
  const {op,p,c}=preview;
  try{
   if(current().data.c!==c)throw Error('Model changed. Reopen preview.');
   let second;
   if(pair){
    const correction=fx.pair[op],params=fx.defaults(correction,c);
    for(const k of Object.keys(params))if(k!=='mix'&&Object.hasOwn(p,k))params[k]=p[k];
    if(correction==='fxInverseQ')params.high=Math.min(60,.425/fx.seconds(c,params));
    second={op:correction,params};
   }
   if(!run)studioLabSources.addEffect(op,p,second);
   lab.close();studioShell.step(6);
   $('labOp').value=second?.op||op;$('labOp').dispatchEvent(new Event('change'));fxEditor.write(second?.params||p);
   if(run)$('labProcess').click();
   else $('abStages').lastElementChild?.querySelector('button')?.focus();
  }catch(e){$('fxStatus').textContent=e.message}
 }
 $('fxPair').onclick=()=>transfer(false,true);
 $('fxAppend').onclick=()=>transfer(false);
 $('fxRun').onclick=()=>transfer(true);
 new ResizeObserver(paint).observe($('fxWave'));
 document.addEventListener('seismodel-generated',()=>{if(lab.open)invalidate('Model changed. Close and reopen the preview.')});
})();

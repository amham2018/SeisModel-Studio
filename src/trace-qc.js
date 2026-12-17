// Inspect one generated bin independently of gain, polarity and event isolation.
(()=>{
 const dialog=document.createElement('dialog');
 dialog.id='traceInspector';dialog.className='studioLibrary';dialog.setAttribute('aria-labelledby','traceHeading');
 dialog.innerHTML=`
 <div class="libRow"><h2 id="traceHeading">Trace QC</h2><button type="button" id="qcDone">Close</button></div>
 <p>Generated seismic · Original samples before display gain, polarity and event isolation.</p>
 <form id="qcLocate" class="libRow">
 <label>Inline<input id="qcIL" type="number" required></label>
 <label>Crossline<input id="qcXL" type="number" required></label>
 <button>Inspect</button></form>
 <output id="qcMessage" role="status"></output>
 <div id="qcData">
 <div id="qcMetrics"></div>
 <canvas id="qcWave" aria-label="Trace amplitude by sample. Click to inspect a sample."></canvas>
 <div id="qcBounds"></div>
 <label for="qcIndex">Sample index (zero-based)</label><input type="range" id="qcIndex" min="0" step="1">
 <output id="qcSample"></output>
 <div class="libRow"><button id="qcPeak">Go to peak</button><button id="qcJump">Show in section</button><button id="qcCSV">Export trace CSV</button></div>
 </div>`;
 document.body.append(dialog);
 let data,x,y,z,peakIndex;
 const cv=$('qcWave'),slider=$('qcIndex'),message=$('qcMessage');
 const valid=()=>data&&data===D&&!busy&&!liveDirty;
 function clear(){
  $('qcData').hidden=true;
  message.textContent='Generate an up-to-date section to inspect a trace.';
  data=null;
 }
 function sample(i){
  const {c,arr}=data;
  return arr[((y*c.nx+x)*c.nout)*c.ns+i];
 }
 function location(i){
  const c=data.c;
  return Number((verticalStep(c)*i).toFixed(6))+(c.domain==='Depth'?' m':' ms TWT');
 }
 function paint(){
  if(!valid())return clear();
  const n=data.c.ns;
  z=Number(slider.value);
  const peak=Math.abs(sample(peakIndex));
  $('qcSample').textContent='Sample '+z+' · '+location(z)+' · Amplitude '+sample(z).toPrecision(7);
  slider.setAttribute('aria-valuetext',$('qcSample').textContent);
  const w=cv.clientWidth,h=cv.clientHeight,r=Math.min(devicePixelRatio||1,3);
  cv.width=Math.round(w*r);cv.height=Math.round(h*r);
  const g=cv.getContext('2d'),px=i=>i*(w-1)/Math.max(1,n-1);
  g.scale(r,r);
  g.strokeStyle='#42556d';g.beginPath();
  for(let k=1;k<4;k++){g.moveTo(0,k*h/4);g.lineTo(w,k*h/4)}
  g.stroke();g.strokeStyle='#8adde8';g.beginPath();
  for(let i=0;i<n;i++)g.lineTo(px(i),h*(.5-.45*sample(i)/(peak||1)));
  g.stroke();g.strokeStyle='#ffcc57';g.beginPath();g.moveTo(px(z),0);g.lineTo(px(z),h);g.stroke();
 }
 function inspect(){
  if(!valid())return clear();
  const c=data.c;
  x=(num('qcXL')-c.xl)/c.step;y=(num('qcIL')-c.il)/c.step;
  const {mx,my,il,xl}=geom(c,x,y,0);
  const n=c.ns;
  let min=Infinity,max=-Infinity,ss=0,sum=0;
  peakIndex=0;
  for(let i=0;i<n;i++){
   const a=sample(i);
   if(!Number.isFinite(a)){message.textContent='Invalid amplitude at sample '+i;return}
   if(Math.abs(a)>Math.abs(sample(peakIndex)))peakIndex=i;
   min=Math.min(min,a);max=Math.max(max,a);ss+=a*a;sum+=a;
  }
  message.textContent='IL '+il+' · XL '+xl+' · X '+mx.toFixed(2)+' m · Y '+my.toFixed(2)+' m · '+n+' samples · Δ'+(c.domain==='Depth'?'Z ':'TWT ')+verticalStep(c)+(c.domain==='Depth'?' m':' ms');
  const metrics=$('qcMetrics');metrics.replaceChildren();
  for(const [key,v] of [['Minimum',min],['Maximum',max],['Mean',sum/n],['RMS',Math.sqrt(ss/n)]]){
   const cell=document.createElement('div'),value=document.createElement('strong');
   value.textContent=v.toPrecision(5);cell.append(key,value);metrics.append(cell);
  }
  $('qcData').hidden=false;
  $('qcBounds').textContent='0 – '+location(n-1)+' · Amplitude scale ±'+Math.abs(sample(peakIndex)).toPrecision(5);
  slider.max=n-1;slider.value=z;paint();
 }
 $('qcLocate').onsubmit=e=>{e.preventDefault();inspect()};
 $('qcLocate').oninput=()=>{$('qcData').hidden=true;message.textContent='Select Inspect to load this bin.'};
 slider.oninput=paint;
 cv.onclick=e=>{slider.value=Math.round(e.offsetX/Math.max(1,cv.clientWidth-1)*Number(slider.max));paint()};
 $('qcPeak').onclick=()=>{slider.value=peakIndex;paint()};
 $('qcDone').onclick=()=>dialog.close();
 $('qcJump').onclick=()=>{
  if(!valid())return clear();
  const p={x,y,z};dialog.close();studioViews.locate(p);
 };
 $('qcCSV').onclick=()=>{
  if(!valid())return clear();
  const c=data.c,{mx,my,il,xl}=geom(c,x,y,0);
  const lines=['inline,crossline,x_m,y_m,sample_index,'+(c.domain==='Depth'?'depth_m':'twt_ms')+',amplitude'];
  for(let i=0;i<c.ns;i++)lines.push([il,xl,mx,my,i,i*verticalStep(c),sample(i)].join(','));
  download('trace_IL'+il+'_XL'+xl+'.csv',[lines.join('\n')+'\n'],'text/csv');
 };
 $('traceQC').onclick=()=>{
  dialog.showModal();data=D;
  if(!valid())return clear();
  const c=D.c,p=studioViews.tracePoint();
  z=p.z;
  for(const [id,base,count,bin] of [['qcIL',c.il,c.ny,p.y],['qcXL',c.xl,c.nx,p.x]]){
   const field=$(id);field.min=base;field.max=base+(count-1)*c.step;field.step=c.step;field.value=base+bin*c.step;
  }
  inspect();
 };
 dialog.onclose=()=>{data=null};
 new ResizeObserver(()=>{if(dialog.open&&!$('qcData').hidden)paint()}).observe(cv);
 document.addEventListener('seismodel-generated',()=>{if(dialog.open)clear()});
})();

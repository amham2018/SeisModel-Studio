// Preview of one line, before and after, in the section and in the transform domains.
(()=>{
 const lab=$('transformLab'),choice=$('tlOp'),editor=effectEditor($('tlFields'),'lab'),names=['tlInput','tlOutput','tlRemoved'];let shown=null,timer=0,job=0,pool=null;
 for(const group of new Set(Object.values(panelFx.ops).map(o=>o.group))){const g=document.createElement('optgroup');g.label=group;for(const [k,o] of Object.entries(panelFx.ops))if(o.group===group)g.append(new Option(o.title,k));choice.append(g);}
 const buttons=on=>{for(const id of ['tlAppend','tlRun'])$(id).disabled=!on;};
 function source(){const runs=studioLabSources.runs(),r=(val('tlSource')==='latest'&&runs.find(r=>r.id==='processed'))||runs.find(r=>r.id==='original');if(!r||labJobActive)throw Error('Generate an up-to-date post-stack model and wait for processing to finish.');return r;}
 const fresh=()=>{pool?.close();pool=openPanelPool(1);};
 async function refresh(){
  const id=++job;clearTimeout(timer);buttons(false);$('tlStatus').textContent='Calculating…';
  try{
   const op=choice.value,src=source(),c=src.data.c,p=editor.read();panelFx.check(op,p,c);
   const slices=panelFx.ops[op].slices,cross=p.along===1,pass=slices?{kind:'slices',count:1,n:c.nx*c.ny}:panelFx.passes(op,p,c)[0],field=$('tlLine'),block=pass.kind==='block';
   $('tlLineName').textContent=slices?(c.domain==='Depth'?'Depth (m)':'Time (ms)'):cross?'Crossline':'Inline';const from=slices?0:cross?c.xl:c.il,step=slices?verticalStep(c):c.step,count=slices?c.ns:block?c.ny:pass.count;field.min=from;field.step=step;field.max=from+(count-1)*step;
   let i=Math.round((Number(field.value)-from)/step);if(field.value===''||!(i>=0&&i<count)||field.dataset.kind!==pass.kind+c.ns){i=slices?c.ns>>1:cross?c.nx>>1:Math.min(c.ny-1,num('iy'));field.value=from+i*step;field.dataset.kind=pass.kind+c.ns;}
   for(const o of $('tlView').options)o.disabled=slices&&o.value!=='section';if(slices)$('tlView').value='section';
   // A block of inlines runs whole, and the chosen inline is shown.
   let k=i;if(block){k=0;while(k<pass.count-1&&pass.edge(k+1)<=i)k++;}
   const line=v=>{if(!block)return v;const n=c.nx*c.ns,o=(i-Math.max(0,pass.edge(k)-pass.margin))*n;return v.slice(o,o+n);},whole=slices?Float32Array.from({length:pass.n},(_,t)=>src.data.arr[t*c.ns+i]):panelFx.take(src.data.arr,c,pass,k),m=panelFx.meta(c,pass,panelNeeds(op,p)?panelVelocity(c,pass,i):undefined);
   if(pool?.used)fresh();else if(!pool)fresh();pool.used=true;const t=performance.now(),full=await pool.call(op,whole.slice(),p,m),a=line(whole),b=line(full);if(id!==job||!lab.open)return;pool.used=false;
   shown={a,b,r:a.map((v,k)=>v-b[k]),m,c,op,p,slices,w:slices?c.nx:pass.n,h:slices?c.ny:c.ns,views:{}};
   const plan=panelPlan(op,p,c),q=labMetrics(a,b),lines=panelFx.passes(op,p,c).reduce((s,q)=>s+q.count,0);
   setupList('tlFacts',[['Change, NRMS',q.nrms.toFixed(1)+'%'],['Correlation',q.correlation.toFixed(4)],[block?'This block':'This line',Math.round(performance.now()-t)+' ms'],[block?'Blocks in the survey':'Lines in the survey',String(lines)],['Workspace, estimated',(plan.bytes/1048576).toFixed(0)+' MiB on '+plan.workers+(plan.workers>1?' workers':' worker')]]);
   $('tlStatus').textContent='';buttons(true);paint();
  }catch(e){if(id!==job||!lab.open)return;shown=null;$('tlStatus').textContent=e.message;setupList('tlFacts',[]);for(const n of names){const {ctx,w,h}=studioPlotCanvas($(n));ctx.clearRect(0,0,w,h);}}
 }
 const later=()=>{clearTimeout(timer);buttons(false);timer=setTimeout(refresh,250);};
 const look=studioLook(()=>paint());for(const id of names)studioDisplays.add('#'+id,{name:'Transform lab',fields:look.fields});
 function draw(name,v,peak,unitX,unitY,marks){
  const lut=look.lut,k=look.scale,size=Math.abs(k),pick=t=>{const i=Math.round(255*t)*3;return [lut[i],lut[i+1],lut[i+2]]};
  const {ctx,w,h}=studioPlotCanvas($(name)),css=getComputedStyle($(name)),L=46,T=6,R=6,B=32,W=w-L-R,H=h-T-B,cw=Math.max(1,Math.round(W)),ch=Math.max(1,Math.round(H)),image=ctx.createImageData(cw,ch);
  for(let x=0;x<cw;x++){const i=Math.min(v.w-1,Math.floor((x+.5)/cw*v.w));for(let y=0;y<ch;y++){const j=Math.min(v.h-1,Math.floor((y+.5)/ch*v.h)),q=v.data[i*v.h+j],o=4*(y*cw+x),t=v.signed?Math.max(0,Math.min(1,.5+.5*q*k/peak)):Math.max(0,Math.min(1,1+20*Math.log10(Math.max(1e-9,q*size/peak))/48)),rgb=lut?pick(t):v.signed?studioSeismicColor(t):velocityColor(1500+4100*t);image.data[o]=rgb[0];image.data[o+1]=rgb[1];image.data[o+2]=rgb[2];image.data[o+3]=255;}}
  const cv=document.createElement('canvas');cv.width=cw;cv.height=ch;cv.getContext('2d').putImageData(image,0,0);ctx.fillStyle=css.getPropertyValue('--panel').trim()||'#fff';ctx.fillRect(0,0,w,h);ctx.drawImage(cv,L,T,W,H);
  ctx.fillStyle=css.color;ctx.font='10.5px system-ui, sans-serif';const fmt=q=>String(Number(q.toPrecision(3)));ctx.textAlign='right';if(v.scales)for(let k=0;k<v.h;k++)ctx.fillText(String(k+1),L-4,T+H*(k+.5)/v.h+4);else for(let k=0;k<=4;k++)ctx.fillText(fmt(v.y0+(v.y1-v.y0)*k/4),L-4,T+H*k/4+(k?k===4?0:4:9));ctx.textAlign='center';for(let k=0;k<=2;k++)ctx.fillText(fmt(v.x0+(v.x1-v.x0)*k/2),L+Math.max(8,Math.min(W-10,W*k/2)),h-B+13);ctx.fillText(unitX+' / '+unitY,L+W/2,h-4);
  // The chosen dip range.
  if(marks){ctx.save();ctx.beginPath();ctx.rect(L,T,W,H);ctx.clip();ctx.strokeStyle='#fff';ctx.lineWidth=1.5;ctx.setLineDash([5,4]);for(const [x0,y0,x1,y1] of marks){const X=q=>L+W*(q-v.x0)/(v.x1-v.x0),Y=q=>T+H*(q-v.y0)/(v.y1-v.y0);ctx.beginPath();ctx.moveTo(X(x0),Y(y0));ctx.lineTo(X(x1),Y(y1));ctx.stroke();}ctx.restore();}
 }
 function paint(){
  if(!shown||!lab.open)return;const {m,c,p,w,h,slices}=shown,kind=val('tlView'),depth=c.domain==='Depth',vertical=depth?'Depth (m)':'Time (ms)',freq=depth?'kz (cycles/m)':'Frequency (Hz)';
  const o={reach:Math.max(Math.abs(p.dipLow||0),Math.abs(p.dipHigh||0),p.scan||0)*1.25||undefined,turns:p.turns,tileX:p.tileX,tileT:p.tileT},key=kind+JSON.stringify(o);
  const all=shown.views[key]??=[shown.a,shown.b,shown.r].map(a=>kind==='section'?{data:a,w,h,signed:true,x0:1,x1:w,y0:slices?1:0,y1:slices?h:(h-1)*m.step}:panelFx.view(kind,a,w,h,m,o));
  // A slice is stored by rows, a line by traces.
  if(slices&&!all.turned){for(const v of all){const t=new Float32Array(v.data.length);for(let x=0;x<w;x++)for(let y=0;y<h;y++)t[x*h+y]=v.data[y*w+x];v.data=t;}all.turned=true;}
  let peak=1e-30;if(kind==='section'){const s=Float32Array.from(all[0].data,Math.abs).sort();peak=s[Math.floor(.995*(s.length-1))]||s[s.length-1]||1e-30;}else for(const v of all[0].data)peak=Math.max(peak,Math.abs(v));
  const text={section:[slices?'Crossline bin':'Trace',slices?'Inline bin':vertical],fk:['k (cycles/trace)',freq],fx:['Trace',freq],taup:['Dip ('+(depth?'m':'ms')+'/trace)',vertical],curvelet:['Dip angle (°)','Scale, coarse to fine']}[kind];
  const v=all[0],marks='dipLow' in p&&p.keep!==2?kind==='fk'?[p.dipLow,p.dipHigh].map(d=>{const f=v.y1*m.dt;return [0,0,d/m.step*f,v.y1];}):kind==='taup'?[p.dipLow,p.dipHigh].map(d=>[d,v.y0,d,v.y1]):null:null;
  names.forEach((n,i)=>draw(n,all[i],peak,text[0],text[1],marks));
  document.dispatchEvent(new Event('studio-spectrum'));$('tlViewNote').textContent={section:'One amplitude scale for the three plots.',fk:'Amplitude over 48 dB. Positive dip, deeper with trace number, is on the right. Energy that wraps from one side to the other is spatially aliased.',fx:'Amplitude over 48 dB for each trace.',taup:'Slant stack of traces '+(all[0].traces?.map(t=>t+1).join('–')||'')+' around the centre of the line.',curvelet:'Root-mean-square coefficient over 48 dB. Zero degrees is flat bedding, 45° is one sample per trace.'}[kind]+(marks?' Dashed lines mark the dip range.':'');
 }
 function select(){const op=choice.value;editor.select(op);$('tlNote').textContent=panelFx.ops[op].note;}
 window.openTransformLab=(op,params)=>{lab.showModal();if(op)choice.value=op;select();if(params)editor.write(params);refresh();};
 $('openTransformLab').onclick=()=>openTransformLab(panelFx.has(val('labOp'))?val('labOp'):null);
 $('tlClose').onclick=()=>lab.close();lab.addEventListener('close',()=>{job++;clearTimeout(timer);shown=null;pool?.close();pool=null;});lab.addEventListener('keydown',e=>e.stopPropagation());
 // A change event also fires when a field loses focus. Acting on it would disable the button being clicked.
 for(const type of ['input','change'])lab.addEventListener(type,e=>{e.stopPropagation();if(type==='change'&&e.target===$('tlView'))paint();else if(type==='change'&&e.target===choice){select();refresh();}else if(type==='input'&&![$('tlView'),choice].includes(e.target))later();});
 lab.querySelector('form').addEventListener('submit',e=>e.preventDefault());
 $('tlDefaults').onclick=()=>{if(D)editor.write(panelFx.defaults(choice.value,D.c));refresh();};
 function transfer(run){try{const op=choice.value,p=editor.read();if(source().data.c!==shown?.c)throw Error('Model changed. Reopen the lab.');if(run&&val('tlSource')==='original')$('labReset').click();if(!run)studioLabSources.addEffect(op,p);lab.close();studioShell.step(6);$('labOp').value=op;$('labOp').dispatchEvent(new Event('change'));fxEditor.write(p);if(run)$('labProcess').click();}catch(e){$('tlStatus').textContent=e.message;}}
 $('tlAppend').onclick=()=>transfer(false);$('tlRun').onclick=()=>transfer(true);
 new ResizeObserver(paint).observe($('tlInput'));
 studioSpectrum.register('transformLab',()=>shown&&!shown.slices?[['Lab input',shown.a],['Lab output',shown.b],['Removed',shown.r]].map(([name,data])=>({name,data,w:shown.w,h:shown.h,step:verticalStep(shown.c),depth:shown.c.domain==='Depth',velocity:studioSpectrum.speed(shown.c)})):[]);
})();

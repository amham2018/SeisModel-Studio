// One viewer for every seismic result outside the main section.
// Display only. Samples passed in are never changed.

// Closed lobes and trace lines, shared with the main seismic section.
function studioWiggles(ctx,{cols,rows,x0,y0,nx,ny,L,T,W,H,amp,style,skip,width,pen,paper,positive,negative,line}){
 const pos=['positive','both','wigglePositive','wiggleBoth','overlayPositive'].includes(style),neg=['negative','both','wiggleNegative','wiggleBoth','overlayNegative'].includes(style);
 const lines=style.startsWith('wiggle')||style.startsWith('overlay');
 // Trace selection is explicit. Resizing changes the pen width, never the stride.
 const spacing=W*skip/nx,dx=spacing*width;
 const first=Math.max(0,Math.floor(x0/skip)*skip),jstart=Math.max(0,Math.floor(y0)-1),jend=Math.min(rows-1,Math.ceil(y0+ny));
 const stroke=Math.min(3,Math.max(.25,pen||1))*Math.min(paper?1:.8,spacing*((pos||neg)?.22:.32));
 ctx.lineJoin='round';
 for(let i=first;i<Math.min(cols,x0+nx+skip);i+=skip){
  const base=L+(i+.5-x0)*W/nx,py=j=>T+(j+.5-y0)*H/ny,ax=j=>Math.max(-1,Math.min(1,amp(i,j)))*dx;
  // One closed contour per lobe avoids seams between adjacent sample strips.
  for(const sign of [1,-1]){
   if(sign===1?!pos:!neg)continue;
   ctx.fillStyle=sign===1?positive:negative;
   ctx.beginPath();
   let a=ax(jstart);
   if(a*sign>0){ctx.moveTo(base,py(jstart));ctx.lineTo(base+a,py(jstart))}
   for(let j=jstart+1;j<=jend;j++){
    const b=ax(j);
    if((a*sign>0)!==(b*sign>0)){
     const crossing=py(j-1+a/(a-b));
     if(b*sign>0)ctx.moveTo(base,crossing);
     else{ctx.lineTo(base,crossing);ctx.closePath()}
    }
    if(b*sign>0)ctx.lineTo(base+b,py(j));
    a=b;
   }
   if(a*sign>0){ctx.lineTo(base,py(jend));ctx.closePath()}
   ctx.fill();
  }
  if(lines){
   ctx.strokeStyle=line;ctx.lineWidth=stroke;ctx.beginPath();
   for(let j=jstart;j<=jend;j++){const x=base+ax(j),y=py(j);j===jstart?ctx.moveTo(x,y):ctx.lineTo(x,y)}
   ctx.stroke();
  }
 }
}

// The palette of the main seismic display, so that every window shows amplitudes in the same colours.
let seismicTable=null,seismicTableName='';
function studioSeismicColor(t){
 const name=val('palette');if(!seismicTable||name!==seismicTableName){seismicTable=paletteLUT(name);seismicTableName=name}
 const i=3*Math.max(0,Math.min(255,Math.round(255*t)));return [seismicTable[i],seismicTable[i+1],seismicTable[i+2]];
}
const studioShort=v=>Number.isFinite(v)?String(Number(v.toFixed(Math.abs(v)<10?3:2))):'—';

// Describe one plane of a survey-sized dataset.
function studioSurveyPlane(d,kind,pos){
 const c=d.c,map=kind==='horizontal',cross=kind==='crossline',depth=c.domain==='Depth',step=verticalStep(c),unit=depth?'m':'ms';
 const at=map?(i,j)=>(j*c.nx+i)*c.ns+pos:cross?(i,j)=>(i*c.nx+pos)*c.ns+j:(i,j)=>(pos*c.nx+i)*c.ns+j;
 const name=map?(depth?'Depth ':'Time ')+studioShort(pos*step)+' '+unit:cross?'Crossline '+(c.xl+pos*c.step):'Inline '+(c.il+pos*c.step);
 const profiles=new Map(),scale=depth?c.dz:c.dt/1000;
 const vp=(i,j)=>{
  const x=cross?pos:i,y=map?j:cross?i:pos,key=y*c.nx+x;
  let p=profiles.get(key);if(!p){p=overlayVelocityColumn(c,x,y);profiles.set(key,p)}
  return overlayVelocityAt(p,(map?pos:j)*scale,depth);
 };
 return {w:cross?c.ny:c.nx,h:map?c.ny:c.ns,get:(i,j)=>d.arr[at(i,j)],plane:name,vp,vertical:!map,
  xlabel:cross?'Inline':'Crossline',ylabel:map?'Inline':depth?'Depth (m)':'Time (ms)',
  x:i=>(cross?c.il:c.xl)+i*c.step,y:j=>map?c.il+j*c.step:j*step,
  sx:cross?c.dy:c.dx,ux:'m',sy:map?c.dy:step,uy:map?'m':unit};
}

// The same palette list everywhere. An empty value keeps the colors a plot was designed with.
function studioPaletteSelect(change){
 const n=document.createElement('select');n.className='rv-palette';n.title='Color palette';n.setAttribute('aria-label','Color palette');
 n.add(new Option('Palette: automatic',''));for(const o of $('palette').options)n.add(new Option(o.text,o.value));
 n.addEventListener('input',e=>{e.stopPropagation();change(n.value)});n.addEventListener('change',e=>e.stopPropagation());
 return n;
}
const studioResultViews=[];
function studioResultView({name,canvases,before,survey=false,color=true,seismic=true,dark=false,ratio='',watch=true,main=true,onPick=null,onPlane=null,onChange=null,enlarge=null}){
 const fresh=()=>({gain:1,style:'density',palette:'',polarity:1,x:0,y:0,zx:1,zy:1,only:-1,grid:false,vp:false,opacity:35,skip:0,width:.8,pen:1,alpha:100,paper:true,positive:'#17232d',negative:'#bd4545',line:'#18232d',yaw:-28,pitch:24,scale:1,relief:.5});
 const s=fresh(),el=(tag,cls,parent,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;parent?.append(n);return n};
 const surfaces=canvases.map(id=>{
  const cv=$(id);let frame=cv.parentElement;
  if(!frame.classList.contains('studio-plot-frame')){frame=el('div','rv-frame');cv.replaceWith(frame);frame.append(cv)}
  if(ratio)cv.style.aspectRatio=ratio;
  const overlay=document.createElementNS('http://www.w3.org/2000/svg','svg');overlay.setAttribute('class','rv-overlay');overlay.setAttribute('aria-hidden','true');frame.append(overlay);
  cv.tabIndex=0;cv.classList.add('rv-canvas');
  const native=[...frame.children].find(n=>n.classList.contains('studio-native-axes')&&n.id!=='studioLabAxes');
  return {cv,frame,overlay,native,panels:[],shown:[],boxes:[]};
 });
 const bar=el('div','rv-bar');bar.setAttribute('role','group');bar.setAttribute('aria-label',name+' view controls');bar.hidden=true;
 (before?$(before):surfaces[0].frame).before(bar);
 const row=el('div','rv-row',bar);
 const icon=d=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>';
 const act=(label,title,fn,d)=>{const b=el('button',d?'rv-icon':'',row,d?'':label);b.type='button';b.title=title;b.setAttribute('aria-label',title);if(d)b.innerHTML=icon(d);b.dataset.rv=label;b.onclick=fn;return b};
 const press=(b,on)=>b.setAttribute('aria-pressed',String(on));
 // Position within the survey.
 let plane=null,asked={},grid='',plain=null;
 const place=el('div','rv-place',row),kindBox=el('select','',place),posBox=el('input','',place),posOut=el('output','',place);place.hidden=true;
 kindBox.setAttribute('aria-label','Section');posBox.type='range';posBox.min=0;posBox.setAttribute('aria-label','Section position');
 for(const [v,t] of [['inline','Inline'],['crossline','Crossline'],['horizontal','Slice']])kindBox.add(new Option(t,v));
 const only=el('select','rv-only',row);only.setAttribute('aria-label','Panels');
 const quick=studioPaletteSelect(v=>{s.palette=v;sync()}),swatch=el('span','rv-swatch');swatch.setAttribute('aria-hidden','true');row.append(quick,swatch);
 const wiggle=act('Wiggle','Toggle wiggle traces',()=>{s.style=s.style==='density'||s.style==='relief'||s.style==='surface'?'wigglePositive':'density';sync()});
 const traceButton=act('Trace','Show the trace under the cursor and its spectrum',()=>{traceBox.hidden=!traceBox.hidden;press(traceButton,!traceBox.hidden);if(!probe&&!traceBox.hidden)centre();paintTrace()});
 const minus=act('Less gain','Decrease display gain',()=>gain(1/1.25),'M5 12h14'),gainOut=el('output','rv-gain',row);gainOut.setAttribute('aria-label','Display gain');
 const plus=act('More gain','Increase display gain',()=>gain(1.25),'M5 12h14M12 5v14');
 act('Zoom out','Zoom out',()=>zoomBy(1/1.4),'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6M7 10h6');
 act('Zoom in','Zoom in',()=>zoomBy(1.4),'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6M7 10h6M10 7v6');
 act('Fit','Fit section (0)',fit,'M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6');
 const large=act('Enlarge',enlarge?'Enlarge this plot':'Toggle focus mode',()=>{if(enlarge)press(large,enlarge());else $('bFocus').click();queue()},'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6');
 const cube=act('3D','3D relief of this section. Drag to rotate, scroll to zoom',()=>{s.style=s.style==='surface'?'density':'surface';sync()});
 const linkButton=act('Link','Follow the main seismic section and share its position and zoom',()=>{linked=!linked;press(linkButton,linked);if(linked)pull()},'M10 14l4-4M9 7l2-2a4 4 0 0 1 6 6l-2 2M15 17l-2 2a4 4 0 0 1-6-6l2-2');
 const ruler=act('Measure','Measure distance (M)',()=>measure(),'M2 15L15 2l7 7L9 22zM6 11l3 3M9 8l2 2M12 5l3 3');
 act('Image','Save image (PNG)',saveImage,'M12 2v13m-5-5 5 5 5-5M3 15v6h18v-6');
 if(main)act('To main window','Keep a copy and show it in the main seismic panel',()=>window.studioResults?.send(name,surfaces.flatMap(f=>f.shown)));
 press(linkButton,false);press(ruler,false);press(traceButton,false);if(enlarge)press(large,false);
 // Less common settings.
 const more=el('details','rv-more',bar);el('summary','',more,'Advanced display');
 const fields=el('div','rv-fields',more),inputs={},boxes={};
 function field(key,label,input,read=v=>v){
  const box=el('label','',fields,label);box.append(input);input.setAttribute('aria-label',label);inputs[key]=[input,read];boxes[key]=box;
  input.addEventListener('input',e=>{e.stopPropagation();s[key]=read(input.type==='checkbox'?input.checked:input.value);if(key==='zx'||key==='zy')bound();sync(['number','text'].includes(input.type)?key:'')});
  input.addEventListener('change',e=>e.stopPropagation());
 }
 const pickList=list=>{const n=document.createElement('select');for(const [v,t] of list)n.add(new Option(t,v));return n};
 const slider=(min,max,step)=>Object.assign(document.createElement('input'),{type:'range',min,max,step});
 const tick=()=>Object.assign(document.createElement('input'),{type:'checkbox'});
 const tint=()=>Object.assign(document.createElement('input'),{type:'color'});
 field('style','Style',pickList([['density','Variable density'],['relief','Pseudo-relief'],['surface','3D relief'],['wiggle','Wiggle line'],['positive','Variable area (+ lobe)'],['negative','Variable area (− lobe)'],['both','Variable area (both lobes)'],['wigglePositive','Wiggle / positive fill'],['wiggleNegative','Wiggle / negative fill'],['wiggleBoth','Wiggle / both fills']]));
 field('palette','Palette',pickList([['','Automatic'],...Array.from($('palette').options,o=>[o.value,o.text])]));
 field('gain','Gain',slider(.1,20,.1),Number);
 field('polarity','Polarity',pickList([['1','Normal'],['-1','Reverse']]),Number);
 field('zx','Horizontal zoom',slider(1,20,.1),Number);field('zy','Vertical zoom',slider(1,20,.1),Number);
 field('relief','Relief strength',slider(.1,1,.05),Number);
 field('paper','White background',tick());
 field('skip','Trace interval (0 = automatic)',Object.assign(document.createElement('input'),{type:'number',min:0,max:1000,step:1}),v=>Math.max(0,Math.min(1000,Math.round(Number(v)||0))));
 field('width','Wiggle excursion',slider(.1,2,.1),Number);field('pen','Line weight (×)',slider(.25,3,.25),Number);field('alpha','Trace opacity (%)',slider(5,100,5),Number);
 field('positive','Positive lobe',tint());field('negative','Negative lobe',tint());field('line','Trace line',tint());
 field('grid','Reference grid',tick());
 field('vp','Interval velocity (Vp)',tick());field('opacity','Velocity opacity (%)',slider(0,100,5),Number);
 const traceBox=el('div','rv-trace');traceBox.hidden=true;
 const traceCanvas=el('canvas','',traceBox),traceFoot=el('div','rv-row',traceBox),traceText=el('output','',traceFoot),traceSave=el('button','',traceFoot,'Export trace CSV');traceSave.type='button';traceSave.onclick=saveTrace;
 traceCanvas.setAttribute('aria-label','Trace amplitude and spectrum');
 const readout=el('p','rv-readout note');readout.setAttribute('role','status');
 const last=surfaces.at(-1).frame;(surfaces.length>1?bar:last).after(readout,traceBox);
 const hint='Hover to inspect. Drag to pan, scroll to zoom, double-click to fit, M to measure.';readout.textContent=hint;

 let probe=null,start=null,end=null,measuring=false,linked=false,pushing=false,pending=false,drag=null;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const all=()=>surfaces.flatMap(f=>f.panels),lead=()=>surfaces.flatMap(f=>f.shown)[0];
 const signed=p=>p.signed??(p.hi>0&&p.lo===-p.hi);
 const wiggly=()=>!['density','relief','surface'].includes(s.style);
 const upright=()=>plane?plane.kind!=='horizontal':lead()?.vertical!==false;
 function bound(){s.zx=clamp(s.zx,1,20);s.zy=clamp(s.zy,1,20);s.x=clamp(s.x,0,1-1/s.zx);s.y=clamp(s.y,0,1-1/s.zy)}
 function resolve(p){
  if(!plane||!p.data)return p;
  const q=studioSurveyPlane(p.data,plane.kind,plane.pos),out={...p,...q,title:p.title+' / '+q.plane};
  if(p.range)[out.lo,out.hi]=p.range(q);
  return out;
 }
 function controls(skip=''){
  const list=all(),wide=list.length>1&&surfaces.length===1,data=list.some(p=>p.data),amps=list.some(signed),kind=wiggly(),flat=upright();
  for(const [key,[input]] of Object.entries(inputs)){if(key===skip)continue;if(input.type==='checkbox')input.checked=s[key];else input.value=String(s[key])}
  gainOut.value='Gain '+(s.gain<10?s.gain.toFixed(s.gain<1?2:1):s.gain.toFixed(0))+'×';
  quick.value=s.palette;swatch.hidden=!s.palette;
  if(s.palette){const q=paletteLUT(s.palette);swatch.style.background='linear-gradient(90deg,'+Array.from({length:17},(_,k)=>Math.min(255,k*16)*3).map(k=>'rgb('+q[k]+','+q[k+1]+','+q[k+2]+')').join(',')+')'}
  for(const n of [minus,plus,gainOut])n.hidden=!color;
  wiggle.hidden=traceButton.hidden=!seismic||!amps||!flat;cube.hidden=!seismic&&!color;
  press(wiggle,kind);press(cube,s.style==='surface');
  for(const o of inputs.style[0].options)o.disabled=(!amps||!flat)&&!['density','relief','surface'].includes(o.value);
  boxes.style.hidden=boxes.gain.hidden=!color;boxes.polarity.hidden=!color||!amps;
  boxes.relief.hidden=!['relief','surface'].includes(s.style);
  for(const key of ['paper','skip','width','pen','alpha','positive','negative','line'])boxes[key].hidden=!kind;
  boxes.vp.hidden=!survey||!list.some(p=>p.data);boxes.opacity.hidden=boxes.vp.hidden||!s.vp;
  linkButton.hidden=!survey||!data;
  only.hidden=!wide;
  place.hidden=!survey||!data||!!plain;
  if(plane&&!place.hidden){
   const c=list.find(p=>p.data).data.c;
   kindBox.options[1].disabled=kindBox.options[2].disabled=c.ny<2;kindBox.options[2].text=c.domain==='Depth'?'Depth slice':'Time slice';
   kindBox.value=plane.kind;posBox.max=(plane.kind==='inline'?c.ny:plane.kind==='crossline'?c.nx:c.ns)-1;posBox.value=plane.pos;posBox.disabled=posBox.max==='0';
   posOut.value=studioSurveyPlane({c},plane.kind,plane.pos).plane.replace(/^\S+ /,'');
  }
 }
 function sync(skip=''){
  if(!upright()&&wiggly())s.style='density';
  bound();controls(skip);queue();push();onChange?.(s);
 }
 function queue(){if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;paint()})}
 function gain(f){s.gain=clamp(Number((s.gain*f).toPrecision(3)),.1,20);sync()}
 function zoomBy(f,u=.5,v=.5,fx=f,fy=f){
  if(s.style==='surface'){s.scale=clamp(s.scale*f,.4,6);queue();return}
  const x=s.x+u/s.zx,y=s.y+v/s.zy;s.zx=clamp(s.zx*fx,1,20);s.zy=clamp(s.zy*fy,1,20);s.x=x-u/s.zx;s.y=y-v/s.zy;sync();
 }
 function fit(){Object.assign(s,{x:0,y:0,zx:1,zy:1,yaw:-28,pitch:24,scale:1});sync()}

 function paint(){
  for(const f of surfaces){
   if(!f.panels.length||!f.cv.clientWidth)continue;
   const {ctx,w,h}=studioPlotCanvas(f.cv),night=dark||studioPlotDark(),bg=night?'#171c24':'#fff',ink=night?'#dce3ec':'#263746';
   f.shown=f.panels.map(resolve).filter((p,i)=>s.only<0||s.only>=f.panels.length||i===s.only);f.boxes=[];
   ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
   const pw=w/f.shown.length;
   f.shown.forEach((p,i)=>{
    const bars=!f.native&&!p.pixel,b={p,L:i*pw+STUDIO_PLOT_LEFT-(pw<330?8:0),T:STUDIO_PLOT_TOP,R:(i+1)*pw-(f.native?20:14),B:h-(bars?58:STUDIO_PLOT_BOTTOM)};
    b.W=Math.max(1,b.R-b.L);b.H=Math.max(1,b.B-b.T);
    b.x0=s.x*p.w;b.y0=s.y*p.h;b.nx=p.w/s.zx;b.ny=p.h/s.zy;
    b.px=k=>b.L+(k+.5-b.x0)*b.W/b.nx;b.py=k=>b.T+(k+.5-b.y0)*b.H/b.ny;
    f.boxes.push(b);panel(f,ctx,b,{w,h,bg,ink,bars,index:i,left:i*pw});
   });
   const dims=lead();if(probe&&dims&&(probe.i>=dims.w||probe.j>=dims.h))probe=null;
  }
  mark();paintTrace();
 }
 function tone(p){
  const sym=signed(p),g=p.cyclic||p.pixel?1:s.gain;
  const value=sym?v=>{const a=v*g*s.polarity/p.hi;return .5+.5*(p.map?p.map(a):a)}:v=>(v-p.lo)/(p.hi-p.lo)*g;
  let lut;
  if(s.palette){const q=paletteLUT(s.palette);lut=Float32Array.from({length:3072},(_,k)=>q[Math.min(255,Math.round((k/3|0)/1023*255))*3+k%3])}
  else{lut=new Float32Array(3072);const c=s.style==='surface'&&p.color===studioSeismicColor?t=>t<.5?[70+350*t,110+270*t,235]:[235,245-280*(t-.5),245-330*(t-.5)]:p.color||(t=>[255*t,255*t,255*t]);for(let k=0;k<1024;k++)lut.set(c(k/1023),k*3)}
  return {sym,g,value,lut};
 }
 function sampler(p){
  return (x,y)=>{
   if(p.nearest)return p.get(Math.round(x),Math.round(y));
   const i=Math.floor(x),j=Math.floor(y),a=Math.min(p.w-1,i+1),b=Math.min(p.h-1,j+1),u=x-i,v=y-j;
   return (1-v)*((1-u)*p.get(i,j)+(u?u*p.get(a,j):0))+(v?v*((1-u)*p.get(i,b)+(u?u*p.get(a,b):0)):0);
  };
 }
 function panel(f,ctx,b,{w,h,bg,ink,bars,index,left}){
  const {p,L,T,R,B,W,H}=b,t=tone(p),traces=wiggly()&&t.sym&&p.vertical!==false&&!p.pixel,paper=traces&&s.paper;
  let title=(p.title||'')+(p.pixel&&s.palette&&p.levelName?' / '+p.levelName:'');
  if(s.style==='surface'&&!p.pixel)surface(ctx,b,t,ink);
  else{
   if(paper){ctx.fillStyle='#fff';ctx.fillRect(L,T,W,H)}
   else raster(ctx,b,t,bg);
   if(traces){
    const skip=s.skip||Math.max(1,Math.ceil(b.nx*4/W));if(skip>1)title+=' / 1 in '+skip+' traces';
    ctx.save();ctx.beginPath();ctx.rect(L,T,W,H);ctx.clip();ctx.globalAlpha=(paper?1:.72)*s.alpha/100;
    studioWiggles(ctx,{cols:p.w,rows:p.h,x0:b.x0,y0:b.y0,nx:b.nx,ny:b.ny,L,T,W,H,amp:(i,j)=>2*t.value(p.get(i,j))-1,style:s.style,skip,width:s.width,pen:s.pen,paper,positive:s.positive,negative:s.negative,line:s.line});
    ctx.restore();
   }
   if(p.marks){ctx.save();ctx.beginPath();ctx.rect(L,T,W,H);ctx.clip();p.marks(ctx,b);ctx.restore()}
  }
  const font=(n,weight='')=>{ctx.font=weight+n+'px system-ui, -apple-system, "Segoe UI", sans-serif'},solid=s.style==='surface'&&!p.pixel;
  // Ticks sit at the centre of the trace or sample they name.
  const ticks=(from,span,count,label,most)=>{
   const out=[],a=Math.max(0,Math.ceil(from-.5+1e-9)),z=Math.min(count-1,Math.floor(from+span-.5+1e-9)),seen=new Set();
   for(let k=0;k<=most;k++){const i=Math.round(a+(z-a)*k/most);if(i<a||i>z||seen.has(i))continue;seen.add(i);const v=label(i);out.push({f:(i+.5-from)/span,label:typeof v==='number'?String(Number(v.toFixed(Math.abs(v)<20&&!Number.isInteger(v)?3:1))):v})}
   return out;
  };
  const xTicks=solid?[]:ticks(b.x0,b.nx,p.w,p.x,W<230?2:W<420?3:5),yTicks=solid?[]:ticks(b.y0,b.ny,p.h,p.y,H<170?3:5);
  ctx.strokeStyle='#8293a1';ctx.lineWidth=.8;if(!solid)ctx.strokeRect(L,T,W,H);ctx.fillStyle=ink;
  font(11);ctx.textAlign='left';let short=title;while(short.length>1&&ctx.measureText(short+(short===title?'':'…')).width>W)short=short.slice(0,-1);ctx.fillText(short+(short===title?'':'…'),L,T-7);
  font(10);
  for(const {f:q,label} of xTicks){const x=L+q*W;ctx.beginPath();ctx.moveTo(x,B);ctx.lineTo(x,B+3);ctx.stroke();ctx.textAlign=x+18>left+W+L-left+12?'right':'center';ctx.fillText(label,x,B+13);if(s.grid)rule(ctx,x,T,x,B)}
  ctx.textAlign='right';for(const {f:q,label} of yTicks){const y=T+q*H;ctx.beginPath();ctx.moveTo(L-3,y);ctx.lineTo(L,y);ctx.stroke();ctx.fillText(label,L-5,y+3.5);if(s.grid)rule(ctx,L,y,R,y)}
  ctx.textAlign='center';if(solid)ctx.fillText(p.xlabel.replace(/ \(.*/,'')+' by '+p.ylabel.replace(/ \(.*/,'').toLowerCase()+', height shows amplitude',(L+R)/2,B+25,w/Math.max(1,f.shown.length)-8);else{ctx.fillText(p.xlabel,(L+R)/2,B+25);ctx.save();ctx.translate(left+10,(T+B)/2);ctx.rotate(-Math.PI/2);ctx.fillText(p.ylabel,0,0);ctx.restore()}
  if(bars){
   const bw=Math.min(150,W*.5),y=B+36;for(let k=0;k<bw;k++){const q=Math.round(k/(bw-1)*1023)*3;ctx.fillStyle='rgb('+[t.lut[q],t.lut[q+1],t.lut[q+2]].map(Math.round).join(',')+')';ctx.fillRect(L+k,y,1.2,7)}
   // The scale shows sample values, so gain narrows it.
   const lo=t.sym?-p.hi/t.g*s.polarity:p.lo,hi=t.sym?p.hi/t.g*s.polarity:p.lo+(p.hi-p.lo)/t.g;
   ctx.fillStyle=ink;font(9);ctx.textAlign='left';ctx.fillText(p.map?'Compressed amplitude':lo.toPrecision(3)+' to '+hi.toPrecision(3)+' '+(p.unit||''),L,y+17,W);
  }
  if(f.native&&index===0)studioNativeAxes(f.cv,w,h,{L,T,R,B,title,xlabel:p.xlabel,ylabel:p.ylabel,xTicks,yTicks,...(p.selected?.(b)||{})});
 }
 function rule(ctx,a,b,c,d){ctx.save();ctx.setLineDash([3,4]);ctx.strokeStyle='rgba(90,110,135,.6)';ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.stroke();ctx.restore()}
 function raster(ctx,b,t,bg){
  const {p,L,T,W,H}=b,{image,left,top}=studioRaster(ctx,L,T,W,H),rw=image.width,rh=image.height,data=image.data,at=sampler(p),shade=s.style==='relief'&&!p.pixel,remap=p.pixel&&p.level&&s.palette;
  const xs=Array.from({length:rw},(_,i)=>clamp(b.x0+(i+.5)*b.nx/rw-.5,0,p.w-1)),ys=Array.from({length:rh},(_,j)=>clamp(b.y0+(j+.5)*b.ny/rh-.5,0,p.h-1));
  const blank=bg==='#fff'?[255,255,255]:[23,28,36],field=shade?new Float32Array(rw*rh):null,vo=s.vp&&p.vp?s.opacity/100:0;
  const speeds=vo?Array.from({length:256},(_,i)=>velocityColor(1500+4100*i/255)):null;
  for(let j=0,k=0;j<rh;j++)for(let i=0;i<rw;i++,k+=4){
   let r,g,a;
   if(remap){const m=Math.round(clamp(p.level(xs[i],ys[j]),0,1)*1023)*3;r=t.lut[m];g=t.lut[m+1];a=t.lut[m+2]}
   else if(p.pixel)[r,g,a]=p.pixel(xs[i],ys[j]);
   else{
    const q=t.value(at(xs[i],ys[j]));if(field)field[k/4]=q;
    if(Number.isFinite(q)){const m=Math.round(clamp(q,0,1)*1023)*3;r=t.lut[m];g=t.lut[m+1];a=t.lut[m+2]}else[r,g,a]=blank;
   }
   if(vo){const v=p.vp(Math.round(xs[i]),Math.round(ys[j]));if(Number.isFinite(v)){const c=speeds[Math.round(clamp((v-1500)/4100,0,1)*255)];r+=(c[0]-r)*vo;g+=(c[1]-g)*vo;a+=(c[2]-a)*vo}}
   data[k]=r;data[k+1]=g;data[k+2]=a;data[k+3]=255;
  }
  if(shade){
   // Light from the upper left. Slopes are per sample, so zooming keeps the shading.
   const kx=rw/b.nx*s.relief*2,ky=rh/b.ny*s.relief*2;
   for(let j=0,k=0;j<rh;j++)for(let i=0;i<rw;i++,k++){
    const dx=(field[k+(i<rw-1?1:0)]-field[k-(i?1:0)])*kx,dy=(field[k+(j<rh-1?rw:0)]-field[k-(j?rw:0)])*ky,m=1+.75*Math.tanh(dx+dy);
    if(Number.isFinite(m))for(let c=0;c<3;c++)data[4*k+c]=Math.min(255,data[4*k+c]*m);
   }
  }
  ctx.putImageData(image,left,top);
 }
 // Surface of the visible window, far cells first.
 function surface(ctx,b,t,ink){
  const {p,L,T,W,H}=b,fine=drag?.45:1,gx=Math.min(Math.round(100*fine),Math.max(2,Math.round(b.nx))),gy=Math.min(Math.round(260*fine),Math.max(2,Math.round(b.ny))),at=sampler(p);
  const yaw=s.yaw*Math.PI/180,pitch=s.pitch*Math.PI/180,cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
  const aspect=clamp(W/H,.6,3),size=Math.min(W/(aspect*1.02),H/1.12)*s.scale,N=(gx+1)*(gy+1),X=new Float32Array(N),Y=new Float32Array(N),Z=new Float32Array(N),V=new Float32Array(N);
  for(let i=0;i<=gx;i++)for(let j=0;j<=gy;j++){
   const u=i/gx,v=j/gy,k=i*(gy+1)+j,q=t.value(at(clamp(b.x0+u*b.nx-.5,0,p.w-1),clamp(b.y0+v*b.ny-.5,0,p.h-1))),a=clamp(Number.isFinite(q)?q:0,0,1);
   const x=(u-.5)*aspect,y=v-.5,z=(a-(t.sym?.5:0))*s.relief*.3,x1=x*cy+z*sy,z1=-x*sy+z*cy;
   V[k]=a;X[k]=L+W/2+x1*size;Y[k]=T+H/2+(y*cp-z1*sp)*size;Z[k]=y*sp+z1*cp;
  }
  const cells=[];for(let i=0;i<gx;i++)for(let j=0;j<gy;j++){const k=i*(gy+1)+j;cells.push(k)}
  const far=k=>Z[k]+Z[k+1]+Z[k+gy+1]+Z[k+gy+2];cells.sort((a,c)=>far(a)-far(c));
  ctx.save();ctx.beginPath();ctx.rect(L-30,T,W+30,H+20);ctx.clip();ctx.lineWidth=.6;
  for(const k of cells){
   const r=k+gy+1,mean=(V[k]+V[k+1]+V[r]+V[r+1])/4,m=Math.round(clamp(t.sym?.5+1.8*(mean-.5):mean,0,1)*1023)*3,light=clamp(1+1.6*s.relief*((V[r]-V[k])+(V[k+1]-V[k])),.55,1.25);
   ctx.fillStyle=ctx.strokeStyle='rgb('+[0,1,2].map(c=>Math.min(255,Math.round(t.lut[m+c]*light))).join(',')+')';
   ctx.beginPath();ctx.moveTo(X[k],Y[k]);ctx.lineTo(X[k+1],Y[k+1]);ctx.lineTo(X[r+1],Y[r+1]);ctx.lineTo(X[r],Y[r]);ctx.closePath();ctx.fill();ctx.stroke();
  }
  ctx.restore();
 }

 // Cursor, readout and measurement.
 const words=(q,v)=>q+' '+(typeof v==='number'?studioShort(v):v);
 function where(p,{i,j}){return words(p.xlabel.replace(/ \(.*/,''),p.x(i))+unitOf(p.xlabel)+' / '+words(p.ylabel.replace(/ \(.*/,''),p.y(j))+unitOf(p.ylabel)}
 const unitOf=t=>{const m=/\(([^)]+)\)/.exec(t);return m?(m[1]==='°'?'':' ')+m[1]:''};
 function values(q){return surfaces.flatMap(f=>f.shown).filter(p=>q.i<p.w&&q.j<p.h).map(p=>{const v=p.pixel?p.read?.(q.i,q.j):p.get(q.i,q.j);if(v===undefined)return'';return (all().length>1?(p.short||p.title).split(' / ')[0]+' ':'')+(typeof v==='string'?v:(Math.abs(v)>=.01&&Math.abs(v)<1e5?String(Number(v.toPrecision(5))):v.toExponential(3))+(p.unit&&p.unit!=='relative amplitude'?' '+p.unit:''))}).filter(Boolean).join(' / ')}
 function delta(a,b){
  const p=lead(),dx=Math.abs(b.i-a.i)*p.sx,dy=(b.j-a.j)*p.sy;
  if(p.vertical===false){return 'Plan distance '+studioShort(Math.hypot(dx,dy))+' m'}
  const text='Δ'+p.xlabel.replace(/ \(.*/,'').toLowerCase().replace(/^(crossline|inline)$/,'distance')+' '+studioShort(dx)+' '+p.ux+' / Δ'+p.ylabel.replace(/ \(.*/,'').toLowerCase()+' '+studioShort(dy)+' '+p.uy;
  return p.ux==='m'&&p.uy==='m'?text+' / Distance '+studioShort(Math.hypot(dx,dy))+' m / Apparent dip '+studioShort(Math.atan2(Math.abs(dy),dx)*180/Math.PI)+'°':text;
 }
 function mark(){
  const q=end||probe;
  for(const f of surfaces){
   if(!f.shown.length)continue;const size=studioPlotSizes.get(f.cv);if(size)f.overlay.setAttribute('viewBox','0 0 '+size.w+' '+size.h);
   let body='';
   if(q&&s.style!=='surface')for(const b of f.boxes){
    if(q.i>=b.p.w||q.j>=b.p.h)continue;
    const x=b.px(q.i),y=b.py(q.j);
    if(start){const X=b.px(start.i),Y=b.py(start.j);if(X>=b.L&&X<=b.R&&Y>=b.T&&Y<=b.B)body+='<path d="M'+X+' '+Y+'L'+clamp(x,b.L,b.R)+' '+clamp(y,b.T,b.B)+'" stroke-width="2"/><circle cx="'+X+'" cy="'+Y+'" r="4"/>'}
    if(x<b.L||x>b.R||y<b.T||y>b.B)continue;
    body+='<path d="M'+b.L+' '+y+'H'+b.R+'M'+x+' '+b.T+'V'+b.B+'"/><circle cx="'+x+'" cy="'+y+'" r="3.5"/>';
   }
   f.overlay.innerHTML=body;
  }
  const p=lead();
  readout.textContent=p&&s.style==='surface'?'Drag to rotate, scroll to zoom, double-click to reset.':!p||!q?(measuring?'Click the first point.':hint):measuring&&start?delta(start,q)+(end?'':' / Click the second point'):where(p,q)+' / '+values(q)+(measuring?' / Click the first point':'');
 }
 function pick(f,e){
  const {x,y}=studioPlotPointer(f.cv,e),b=f.boxes.find(b=>x>=b.L&&x<=b.R&&y>=b.T&&y<=b.B);if(!b)return null;
  return {b,u:(x-b.L)/b.W,v:(y-b.T)/b.H,i:clamp(Math.floor(b.x0+(x-b.L)/b.W*b.nx),0,b.p.w-1),j:clamp(Math.floor(b.y0+(y-b.T)/b.H*b.ny),0,b.p.h-1)};
 }
 function centre(){const p=lead();if(p)probe={i:clamp(Math.floor((s.x+.5/s.zx)*p.w),0,p.w-1),j:clamp(Math.floor((s.y+.5/s.zy)*p.h),0,p.h-1)}}
 function measure(on=!measuring){measuring=on;start=end=null;press(ruler,on);for(const f of surfaces)f.cv.classList.toggle('rv-measuring',on);if(on&&s.style==='surface'){s.style='density';sync()}mark()}
 function point(q){if(!start||end){start={i:q.i,j:q.j};end=null}else end={i:q.i,j:q.j};probe=q;mark()}
 for(const f of surfaces){
  const cv=f.cv;
  cv.addEventListener('pointermove',e=>{
   if(!f.boxes.length)return;
   if(drag){
    const at=studioPlotPointer(cv,e),dx=at.x-drag.x,dy=at.y-drag.y;if(Math.hypot(dx,dy)>4)drag.moved=true;if(!drag.moved)return;
    if(s.style==='surface'){s.yaw=clamp(drag.yaw+dx*.4,-80,80);s.pitch=clamp(drag.pitch-dy*.4,-80,80)}
    else{s.x=drag.sx-dx/drag.b.W/s.zx;s.y=drag.sy-dy/drag.b.H/s.zy;bound()}
    probe=null;f.overlay.replaceChildren();queue();return;
   }
   if(end||s.style==='surface')return;const q=pick(f,e);probe=q;mark();if(q)traceSoon();
  });
  cv.addEventListener('pointerleave',()=>{if(!drag&&!end&&traceBox.hidden){probe=null;mark()}});
  cv.addEventListener('pointerdown',e=>{
   if(e.button!==0)return;const q=pick(f,e);if(!q)return;cv.focus({preventScroll:true});
   if(measuring){e.preventDefault();point(q);return}
   const at=studioPlotPointer(cv,e);drag={...at,q,b:q.b,sx:s.x,sy:s.y,yaw:s.yaw,pitch:s.pitch,moved:false};cv.setPointerCapture(e.pointerId);
  });
  const stop=(e,done)=>{if(!drag)return;const d=drag;drag=null;if(d.moved){sync();return}if(done&&s.style!=='surface'){probe=d.q;onPick?.(d.q.i,d.q.j,f.cv.id);mark();paintTrace()}};
  cv.addEventListener('pointerup',e=>stop(e,true));cv.addEventListener('pointercancel',e=>stop(e,false));
  cv.addEventListener('dblclick',()=>{if(!measuring&&f.boxes.length)fit()});
  cv.addEventListener('wheel',e=>{const q=f.boxes.length&&pick(f,e);if(!q)return;e.preventDefault();const z=e.deltaY<0?1.2:1/1.2;zoomBy(z,q.u,q.v,e.altKey?1:z,e.shiftKey?1:z)},{passive:false});
  cv.addEventListener('keydown',e=>{
   const p=lead();if(!p||e.ctrlKey||e.metaKey||e.altKey)return;
   const move={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
   if(move){
    if(s.style==='surface'){s.yaw=clamp(s.yaw+5*move[0],-80,80);s.pitch=clamp(s.pitch-5*move[1],-80,80);queue()}
    else{
     if(end)start=end=null;if(!probe)centre();const n=e.shiftKey?10:1;probe={i:clamp(probe.i+move[0]*n,0,p.w-1),j:clamp(probe.j+move[1]*n,0,p.h-1)};
     // Follow the cursor past the visible edge.
     const u=(probe.i+.5)/p.w,v=(probe.j+.5)/p.h;if(u<s.x||u>s.x+1/s.zx||v<s.y||v>s.y+1/s.zy){s.x=u-.5/s.zx;s.y=v-.5/s.zy;sync()}
     mark();paintTrace();
    }
   }else if(e.key==='Enter'){if(!measuring)measure(true);if(!probe)centre();point(probe)}
   else if(e.key==='Escape'&&(measuring||probe)){if(measuring)measure(false);probe=null;mark()}
   else if(e.key==='+'||e.key==='=')zoomBy(1.4);else if(e.key==='-')zoomBy(1/1.4);else if(e.key==='0')fit();else return;
   e.preventDefault();e.stopPropagation();
  });
 }

 // Trace under the cursor, with its amplitude spectrum.
 let traceQueued=false;function traceSoon(){if(traceBox.hidden||traceQueued)return;traceQueued=true;requestAnimationFrame(()=>{traceQueued=false;paintTrace()})}
 const traced=()=>surfaces.flatMap(f=>f.shown).filter(p=>signed(p)&&!p.pixel&&p.vertical!==false&&probe&&probe.i<p.w);
 function paintTrace(){
  if(traceBox.hidden)return;if(!probe)centre();const list=traced();traceSave.disabled=!list.length;
  if(!list.length||!traceCanvas.clientWidth){traceText.value='Point at a trace in a vertical section.';return}
  const {ctx,w,h}=studioPlotCanvas(traceCanvas),night=dark||studioPlotDark(),ink=night?'#dce3ec':'#263746',tones=night?['#6bb7ff','#ffb454','#6fdc9c']:['#1c62b0','#c25a10','#16804a'];
  ctx.fillStyle=night?'#171c24':'#fff';ctx.fillRect(0,0,w,h);ctx.font='10px system-ui, sans-serif';
  const split=w*.62,p0=list[0],peak=Math.max(1e-30,...list.map(p=>{let m=0;for(let j=0;j<p.h;j++)m=Math.max(m,Math.abs(p.get(probe.i,j)));return m}));
  const boxes=[[40,split-14],[split+30,w-12]],T=16,B=h-26;
  ctx.strokeStyle='#8293a1';ctx.lineWidth=.7;for(const [a,b] of boxes)ctx.strokeRect(a,T,b-a,B-T);
  ctx.beginPath();ctx.moveTo(boxes[0][0],(T+B)/2);ctx.lineTo(boxes[0][1],(T+B)/2);ctx.stroke();
  const [a,b]=boxes[0],[c,d]=boxes[1];let top=0;
  const spectra=list.map(p=>{const N=labFFTSize(p.h),re=new Float64Array(N),im=new Float64Array(N);for(let j=0;j<p.h;j++)re[j]=p.get(probe.i,j);labFFT(re,im);const out=Array.from({length:N/2+1},(_,k)=>Math.hypot(re[k],im[k]));for(const v of out)top=Math.max(top,v);return out});
  list.forEach((p,n)=>{
   ctx.strokeStyle=ctx.fillStyle=tones[n%3];ctx.lineWidth=1.2;ctx.beginPath();for(let j=0;j<p.h;j++)ctx.lineTo(a+(b-a)*j/Math.max(1,p.h-1),(T+B)/2-(B-T)*.46*p.get(probe.i,j)/peak);ctx.stroke();
   ctx.beginPath();spectra[n].forEach((v,k)=>ctx.lineTo(c+(d-c)*k/(spectra[n].length-1),B-(B-T)*.94*v/(top||1)));ctx.stroke();
   if(list.length>1){ctx.textAlign='left';ctx.fillText((p.short||p.title).split(' / ')[0].slice(0,18),a+4+n*105,T-5)}
  });
  const x=a+(b-a)*probe.j/Math.max(1,p0.h-1);ctx.strokeStyle='#d99a1c';ctx.beginPath();ctx.moveTo(x,T);ctx.lineTo(x,B);ctx.stroke();
  const nyquist=p0.uy==='m'?500/p0.sy:p0.uy==='s'?.5/p0.sy:500/p0.sy;
  ctx.fillStyle=ink;ctx.textAlign='center';for(let k=0;k<=4;k++){ctx.fillText(studioShort(p0.y(Math.round((p0.h-1)*k/4))),a+(b-a)*k/4,B+11);ctx.fillText(studioShort(nyquist*k/4),c+(d-c)*k/4-(k===4?8:0),B+11)}
  ctx.fillText(p0.ylabel,(a+b)/2,B+23);ctx.fillText(p0.uy==='m'?'Wavenumber (cycles/km)':'Frequency (Hz)',(c+d)/2,B+23);ctx.save();ctx.translate(11,(T+B)/2);ctx.rotate(-Math.PI/2);ctx.fillText('±'+peak.toPrecision(3),0,0);ctx.restore();
  traceText.value=where(p0,probe)+' / '+values(probe);
 }
 function saveTrace(){
  const list=traced();if(!list.length)return;const p=list[0],quote=t=>'"'+String(t).replaceAll('"','""')+'"',lines=[[p.ylabel,...list.map(q=>q.title)].map(quote).join(',')];
  for(let j=0;j<p.h;j++)lines.push([p.y(j),...list.map(q=>q.get(probe.i,j))].join(','));download('trace.csv',[lines.join('\n')],'text/csv');
 }
 function saveImage(){
  const live=surfaces.filter(f=>f.panels.length&&f.cv.clientWidth);if(!live.length)return;
  const out=document.createElement('canvas');out.width=Math.max(...live.map(f=>f.cv.width));out.height=live.reduce((a,f)=>a+f.cv.height,0);
  const ctx=out.getContext('2d');let y=0;for(const f of live){ctx.drawImage(f.cv,0,y);y+=f.cv.height}
  out.toBlob(b=>{if(b)download(name.toLowerCase().replace(/[^a-z0-9]+/g,'_')+'.png',[b],'image/png')});
 }

 if(color)for(const {cv} of surfaces)studioDisplays.add(cv,{name,fit,save:saveImage,open:()=>{more.open=true;more.scrollIntoView({block:'nearest'});(Object.entries(boxes).find(([,b])=>!b.hidden)?.[1].querySelector('select,input')||more.firstChild).focus()}});
 // Share position and zoom with the main section when both show the same survey grid.
 const modes={inline:'Inline section',crossline:'Crossline section',horizontal:'Time slice'};
 const same=()=>{const c=all().find(p=>p.data)?.data.c,m=D?.c;return !!c&&!!m&&['nx','ny','ns','domain','dx','dy'].every(k=>c[k]===m[k])&&verticalStep(c)===verticalStep(m)};
 function pull(){
  if(!linked||pushing||!plane||plain||!same())return;const c=D.c,kind=Object.keys(modes).find(k=>modes[k]===val('display'));
  const pos=clamp(Math.round(kind==='inline'?num('iy'):kind==='crossline'?num('ix'):num('slice')/verticalStep(c)),0,(kind==='inline'?c.ny:kind==='crossline'?c.nx:c.ns)-1);
  if(plane.kind===kind&&plane.pos===pos&&['x','y','zx','zy'].every(k=>s[k]===zoom[k]))return;
  plane={kind,pos};Object.assign(s,{x:zoom.x,y:zoom.y,zx:zoom.zx,zy:zoom.zy});if(kind==='horizontal'&&wiggly())s.style='density';controls();queue();
 }
 function push(){
  if(!linked||pushing||!plane||plain||!same()||busy)return;pushing=true;
  try{
   for(const [id,v] of [['display',modes[plane.kind]],[plane.kind==='inline'?'iy':plane.kind==='crossline'?'ix':'slice',String(plane.kind==='horizontal'?plane.pos*verticalStep(D.c):plane.pos)]]){
    if($(id).value===v)continue;$(id).value=v;$(id).dispatchEvent(new Event('input',{bubbles:true}));
   }
   Object.assign(zoom,{x:s.x,y:s.y,zx:Math.min(20,s.zx),zy:Math.min(20,s.zy)});boundZoom();zoomSync();draw();
  }finally{queueMicrotask(()=>{pushing=false})}
 }
 document.addEventListener('studio-draw',()=>{if(linked)queueMicrotask(pull)});
 function move(){plane={kind:kindBox.value,pos:clamp(Math.round(Number(posBox.value)||0),0,Number(posBox.max))};start=end=null;sync();onPlane?.(plane)}
 kindBox.onchange=e=>{e.stopPropagation();const c=all().find(p=>p.data).data.c,k=kindBox.value,n=(k==='inline'?c.ny:k==='crossline'?c.nx:c.ns)-1;posBox.max=n;asked[k]=Math.max(0,Math.min(n,Math.round(k==='inline'?num('iy'):k==='crossline'?num('ix'):num('slice')/verticalStep(c))));posBox.value=asked[k];Object.assign(s,{x:0,y:0,zx:1,zy:1});probe=null;move()};
 posBox.oninput=e=>{e.stopPropagation();move()};
 only.onchange=e=>{e.stopPropagation();s.only=Number(only.value);sync()};
 let shape='';
 // groups holds one list of panels per canvas. at is the starting plane for survey data.
 function show(groups,{at=null,locked=false}={}){
  surfaces.forEach((f,i)=>{f.panels=groups[i]||[]});
  const list=all(),c=list.find(p=>p.data)?.data.c;
  plain=locked?true:null;
  if(at){
   const size=c?[c.nx,c.ny,c.ns,c.domain].join():'';if(size!==grid){grid=size;asked={}}
   // Keep the plane chosen here until the request itself changes.
   if(!plane||locked||plane.kind!==at.kind||asked[at.kind]!==at.pos)plane={...at};asked[at.kind]=at.pos;
  }else plane=null;
  const names=list.map(p=>(p.short||p.title).split(' / ')[0]);
  only.replaceChildren(new Option('All panels','-1'),...names.map((n,i)=>new Option(n,i)));if(s.only>=list.length)s.only=-1;only.value=s.only;
  const now=list[0]?resolve(list[0]):null,next=now?[now.w,now.h].join():'';
  if(next!==shape){shape=next;Object.assign(s,{x:0,y:0,zx:1,zy:1});probe=start=end=null}
  if(!list.some(signed)&&wiggly())s.style='density';
  for(const f of surfaces)f.shown=f.panels.map(resolve);
  bar.hidden=readout.hidden=!list.length;if(!list.length)traceBox.hidden=true;press(traceButton,!traceBox.hidden);
  controls();if(linked)pull();paint();
 }
 const view={name,state:s,show,paint,fit,sync,measure:()=>measure(),clear(){show([])},reset(){Object.assign(s,fresh());measure(false);sync()},
  visible:()=>surfaces.some(f=>f.panels.length&&f.cv.checkVisibility()),
  select(i,j){probe=probe&&{...probe,i,j:j??probe.j}},box:()=>surfaces[0].boxes[0]};
 if(watch)studioWatchPlots(canvases,paint);
 new MutationObserver(queue).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
 studioResultViews.push(view);
 return view;
}

// Spectrum window. It floats over the main window or over any open dialog and follows what that window shows.
const studioSeries=()=>document.documentElement.dataset.theme==='dark'?['#1f9d6b','#d9762b','#4b82e0','#c85fae']:['#0a6b43','#d9660b','#2a62c4','#a5348a'];
const studioTicks=(lo,hi,count)=>{const raw=(hi-lo)/count,p=10**Math.floor(Math.log10(raw)),s=[1,2,2.5,5,10].find(m=>m*p>=raw*.999)*p,out=[];for(let k=Math.ceil(lo/s-1e-9);k*s<=hi+s*1e-9;k++)out.push(Number((k*s).toPrecision(12)));return out};
// Line plot with one axis pair, optional shaded band and cursor. A series is {y, x0, dx, color}.
function studioLinePlot(cv,{series,x,y,title,xlabel='',yticks,cursor=null,band=null,zero=false}){
 const {ctx:g,w,h}=studioPlotCanvas(cv),css=getComputedStyle(document.documentElement),ink=css.getPropertyValue('--text').trim(),soft=css.getPropertyValue('--muted').trim(),line=css.getPropertyValue('--line').trim(),font=css.getPropertyValue('--font');
 const L=48,R=w-10,T=22,B=h-(xlabel?32:20),X=v=>L+(v-x[0])/(x[1]-x[0])*(R-L),Y=v=>B-(v-y[0])/(y[1]-y[0])*(B-T),text=v=>Math.abs(v)>=1e5||v&&Math.abs(v)<.001?v.toExponential(1):String(Number(v.toPrecision(4)));
 g.clearRect(0,0,w,h);g.fillStyle=css.getPropertyValue('--panel').trim();g.fillRect(0,0,w,h);
 if(band){g.fillStyle=band.color+'1f';g.fillRect(Math.max(L,X(band.from)),T,Math.min(R,X(band.to))-Math.max(L,X(band.from)),B-T)}
 g.font='10.5px '+font;g.lineWidth=1;g.strokeStyle=line;g.fillStyle=soft;g.textAlign='right';
 for(const v of yticks||studioTicks(y[0],y[1],Math.max(2,Math.round((B-T)/38)))){const p=Math.round(Y(v))+.5;g.beginPath();g.moveTo(L,p);g.lineTo(R,p);g.stroke();g.fillText(text(v),L-6,p+3.5)}
 g.textAlign='center';for(const v of studioTicks(x[0],x[1],Math.max(2,Math.round((R-L)/62)))){const p=Math.round(X(v))+.5;g.beginPath();g.moveTo(p,B);g.lineTo(p,B+4);g.stroke();g.fillText(text(v),Math.min(p,w-12),B+15)}
 if(xlabel)g.fillText(xlabel,(L+R)/2,h-4);
 g.fillStyle=ink;g.textAlign='left';g.font='600 11px '+font;g.fillText(title,L,14);
 if(zero){g.strokeStyle=soft;for(const p of [[X(0),T,X(0),B],[L,Y(0),R,Y(0)]]){g.beginPath();g.moveTo(p[0],p[1]);g.lineTo(p[2],p[3]);g.stroke()}}
 g.save();g.beginPath();g.rect(L,T-1,R-L,B-T+2);g.clip();g.lineJoin='round';
 for(const s of series){
  g.strokeStyle=s.color;g.lineWidth=s.width||1.8;g.beginPath();let on=false,last=0;const a=Math.max(0,Math.floor((x[0]-s.x0)/s.dx)),b=Math.min(s.y.length-1,Math.ceil((x[1]-s.x0)/s.dx));
  for(let i=a;i<=b;i++){const v=s.y[i];if(!Number.isFinite(v)||s.jump&&on&&Math.abs(v-last)>s.jump)on=false;if(!Number.isFinite(v))continue;g[on?'lineTo':'moveTo'](X(s.x0+i*s.dx),Y(Math.max(y[0]-(y[1]-y[0]),v)));on=true;last=v}g.stroke();
 }
 if(cursor!==null){g.strokeStyle=soft;g.lineWidth=1;g.beginPath();g.moveTo(X(cursor),T);g.lineTo(X(cursor),B);g.stroke();
  for(const s of series){const i=Math.round((cursor-s.x0)/s.dx),v=s.y[i];if(!Number.isFinite(v))continue;g.beginPath();g.arc(X(s.x0+i*s.dx),Y(v),4,0,7);g.fillStyle=s.color;g.fill();g.strokeStyle=css.getPropertyValue('--panel').trim();g.lineWidth=2;g.stroke()}}
 g.restore();return {value:p=>x[0]+(p-L)/(R-L)*(x[1]-x[0]),inside:p=>p>=L&&p<=R};
}
const studioSpectrum=(()=>{
'use strict';
const box=$('spectrumWindow'),plots=$('spPlots'),titles={amplitude:'Amplitude',amplitudeDb:'Amplitude (dB)',power:'Power',powerDb:'Power (dB)',phase:'Phase (°)'},four=['amplitude','amplitudeDb','power','phase'];
for(const [k,name] of Object.entries(spectra.tapers))$('spTaper').add(new Option(name,k));
// Each window lists its curves: data holds h samples for each of w traces. "section" curves obey the area choice.
const sources={},chosen=new Map(),memory=new Map();let host=null,offered=[],curves=[],cursor=null,timer=0,placed=false,range=[0,1],scales=[];
const lineOf=(name,data,c,y,section=true)=>({name,data,w:c.nx,h:c.ns,step:verticalStep(c),depth:c.domain==='Depth',section,c,y});
// The line on display: an inline, or a crossline when the section shows one.
const crossing=()=>$('display').value==='Crossline section';
function runLine(r,y){const {c,arr}=r.data,n=c.nx*c.ns,k=c.nout||1;if(y>=c.ny||arr.length<c.nx*c.ny*k*c.ns)return null;
 if(crossing()&&c.ny>1){const x=Math.max(0,Math.min(c.nx-1,num('ix')||0)),a=new Float32Array(c.ny*c.ns);for(let i=0;i<c.ny;i++){const o=(i*c.nx+x)*k*c.ns;a.set(arr.subarray(o,o+c.ns),i*c.ns)}return {...lineOf(r.label,a,c,x),w:c.ny,cross:true}}
 if(k===1)return lineOf(r.label,arr.subarray(y*n,(y+1)*n),c,y);const a=new Float32Array(n);for(let x=0;x<c.nx;x++)a.set(arr.subarray((y*c.nx+x)*k*c.ns,((y*c.nx+x)*k+1)*c.ns),x*c.ns);return lineOf(r.label,a,c,y)}
function waveletCurve(){const q=wavePreviewConfig();if(!q)return null;const step=Math.max(.05,Math.min(2,1000/(10*q.high))),half=Math.min(20000,Math.ceil(q.half*1000/step)),data=Float64Array.from({length:2*half+1},(_,i)=>waveValue(q.c,(i-half)*step/1000));return {name:'Wavelet',data,w:1,h:data.length,step,zero:half*step}}
sources.main=()=>{
 const list=[],runs=studioLabSources.runs(),y=Math.max(0,num('iy')||0);for(const id of ['original','processed']){const r=runs.find(r=>r.id===id);if(r){const s=runLine(r,Math.min(y,r.data.c.ny-1));if(s)list.push(s)}}
 const w=waveletCurve();if(w)list.push(w);const e=window.studioFrame?.reflectivity?.();if(e)list.push(e);
 for(const r of runs.filter(r=>r.id.startsWith('saved-')).slice(-3)){const s=runLine(r,Math.min(y,r.data.c.ny-1));if(s)list.push(s)}return list};
sources.waveSetup=()=>[waveletCurve()].filter(Boolean);
sources.volumeView=sources.traceInspector=sources.linkedViewer=()=>[];
const topDialog=()=>[...document.querySelectorAll('dialog[open]')].at(-1)||null;
function gather(){
 let own=[];if(host&&sources[host.id])try{own=(sources[host.id]()||[]).filter(s=>s&&s.data?.length>=s.w*s.h)}catch{own=[]}
 let base=[];try{base=sources.main()}catch{base=[]}
 const seen=new Set();offered=[...own.map(s=>({...s,own:true})),...base].filter(s=>!seen.has(s.name)&&seen.add(s.name));
 const key=host?.id||'main';if(!chosen.has(key))chosen.set(key,new Set((own.length?own.slice(0,3):base.filter(s=>['Generated seismic','Processed seismic','Wavelet'].includes(s.name))).map(s=>s.name)));
 return chosen.get(key);
}
// The visible part of the main section, or the chosen window.
function area(s){
 const whole={from:0,to:s.h,first:0,last:s.w};if(!s.section)return whole;const kind=$('spArea').value,limit=(v,a,b)=>Math.max(a,Math.min(b,v));
 if(kind==='well'){const x=limit(Math.round((window.studioFrame?.fraction()??.5)*(s.w-1)),0,s.w-1);return {...whole,first:x,last:x+1}}
 if(kind==='view'){const a=limit(Math.floor(zoom.x*s.w),0,s.w-1),b=limit(Math.ceil((zoom.x+1/zoom.zx)*s.w),a+1,s.w),p=limit(Math.floor(zoom.y*s.h),0,s.h-8),q=limit(Math.ceil((zoom.y+1/zoom.zy)*s.h),p+8,s.h);return {from:p,to:q,first:a,last:b}}
 if(kind==='own'&&s.window){const p=limit(Math.round(s.window.from/s.step),0,s.h),q=limit(Math.round(s.window.to/s.step)+1,0,s.h);if(q-p<8)throw Error('Use 8 samples or more inside the section.');if(s.window.first>=s.w)throw Error('Outside the traces of this line.');return {from:p,to:q,first:s.window.first,last:limit(s.window.last+1,s.window.first+1,s.w)}}
 return whole;
}
// Windows on the section: depth or time in the units of the section, and first and last trace, counted from 0.
let wins=[],current=-1,serial=0,typing='',winDomain='',drawing=false;const slots=new Map();
const told=()=>document.dispatchEvent(new Event('studio-spectrum-windows')),windowsOn=()=>box.matches(':popover-open')&&!host&&$('spArea').value==='own';
const extent=()=>{const c=D?.c;return c?{h:c.ns,step:verticalStep(c),w:crossing()?c.ny:c.nx,base:crossing()?c.il:c.xl,inc:c.step,name:crossing()?'inline':'crossline',unit:c.domain==='Depth'?'m':'ms'}:null};
function setWindow(i,q){const e=extent();if(!e)return;const top=(e.h-1)*e.step,span=7*e.step;let from=Math.max(0,Math.min(top-span,Math.min(q.from,q.to))),to=Math.min(top,Math.max(from+span,Math.max(q.from,q.to)));from=Math.round(from/e.step)*e.step;to=Math.round(to/e.step)*e.step;const trace=v=>Math.max(0,Math.min(e.w-1,Math.round(v)));wins[i]={id:wins[i]?.id??++serial,from,to,first:trace(Math.min(q.first,q.last)),last:trace(Math.max(q.first,q.last))};current=i;later(60);told()}
function addWindow(q){if(wins.length>=4)return -1;setWindow(wins.length,q);return current}
function removeWindow(i){wins.splice(i,1);current=Math.min(current,wins.length-1);refresh();told()}
function draw(on){if(on&&$('spArea').value!=='own')$('spArea').value='own';drawing=on&&!host;$('spDraw').setAttribute('aria-pressed',drawing);window.studioFrame?.tool(drawing?'spectrum':'select');refresh();told()}
// A curve keeps its colour while others come and go.
function colour(keys){for(const k of [...slots.keys()])if(!keys.includes(k))slots.delete(k);for(const k of keys)if(!slots.has(k))slots.set(k,[0,1,2,3].find(n=>![...slots.values()].includes(n)));return keys.map(k=>slots.get(k))}
const near4=v=>String(Number(v.toPrecision(4)));
function windowList(){
 const own=$('spArea').value==='own'&&!$('spAreaBox').hidden,colors=studioSeries(),e=extent();$('spWindows').hidden=!own;$('spDraw').hidden=!!host;$('spDraw').disabled=wins.length>=4&&!drawing;$('spClear').hidden=!wins.length;
 $('spList').replaceChildren(...wins.map((q,i)=>{const s=document.createElement('span'),b=document.createElement('button'),x=document.createElement('button'),m=document.createElement('i'),c=curves.find(c=>c.window?.id===q.id);s.dataset.on=i===current;m.style.setProperty('background',c?c.color:'var(--line2)','important');b.type=x.type='button';b.title='Edit this window';b.append(m,(i+1)+': '+near4(q.from)+'–'+near4(q.to)+(e?' '+e.unit+', '+e.name+'s '+(e.base+q.first*e.inc)+'–'+(e.base+q.last*e.inc):''));b.onclick=()=>{current=i;fieldsOf();windowList();told()};x.textContent='×';x.setAttribute('aria-label','Remove window '+(i+1));x.onclick=()=>removeWindow(i);s.append(b,x);return s}));
}
function fieldsOf(){const q=wins[current],e=extent();if(!e)return;$('spFirstName').textContent='First '+e.name;$('spLastName').textContent='Last '+e.name;for(const [id,k] of [['spFrom','from'],['spTo','to'],['spFirst','first'],['spLast','last']])if(typing!==id)$(id).value=!q?'':Number((id==='spFirst'||id==='spLast'?e.base+q[k]*e.inc:q[k]).toFixed(3))}
function typed(){const e=extent();if(!e)return;const v=(id,d)=>$(id).value===''||!Number.isFinite(num(id))?d:num(id),q={from:v('spFrom',0),to:v('spTo',(e.h-1)*e.step),first:(v('spFirst',e.base)-e.base)/e.inc,last:(v('spLast',e.base+(e.w-1)*e.inc)-e.base)/e.inc};if(q.to<=q.from||q.last<q.first){fieldsOf();$('spNote').textContent='The end of a window must lie after its start.';return}if(current<0)addWindow(q);else setWindow(current,q)}
function speed(s,a){
 const own=num('spVelocity');if(own>=300&&own<=12000)return own;if(s.velocity)return s.velocity;const c=s.c;if(!c)return 2500;
 const key=[s.y,s.cross,a.from,a.to,a.first,a.last].join(),was=memory.get('v');if(was?.c===c&&was.key===key)return was.v;
 const mid=(a.first+a.last-1)>>1,x=s.cross?s.y:mid,y=s.cross?mid:s.y,column=c.importGrid?{x,y}:earthColumn(c,x,y);let slow=0,n=0;for(let j=a.from;j<a.to;j+=Math.max(1,Math.floor((a.to-a.from)/200))){const v=earthProperty('velocity',c,column,j*c.dz);if(v>0){slow+=1/v;n++}}const v=n?n/slow:2500;memory.set('v',{c,key,v});return v;
}
function refresh(){
 clearTimeout(timer);if(!box.matches(':popover-open'))return;
 const picked=gather(),colors=studioSeries(),km=$('spDepth').value==='km',notes=[];curves=[];
 if(D&&winDomain!==D.c.domain){if(winDomain)wins=[];winDomain=D.c.domain;current=Math.min(current,wins.length-1)}
 const active=offered.filter(s=>picked.has(s.name)).slice(0,4),byWindow=$('spArea').value==='own';
 // Each window gives its own curve of every section that is ticked.
 const wanted=active.flatMap(s=>s.section&&byWindow?wins.map((q,i)=>({...s,label:s.name+', window '+(i+1),window:q})):[{...s,label:s.name}]),plan=wanted.slice(0,4);if(wanted.length>4)notes.push('Four curves at most. Untick a curve or remove a window to see the others.');
 const tint=colour(plan.map(s=>s.window?s.name+'#'+s.window.id:s.name)).map(k=>colors[k]);$('spSources').replaceChildren(...offered.map(s=>{const l=document.createElement('label'),i=document.createElement('input'),mark=document.createElement('i'),k=active.indexOf(s),shown=plan.findIndex(q=>q.name===s.name&&!q.window);i.type='checkbox';i.checked=k>=0;i.disabled=k<0&&active.length>=4;if(i.disabled)l.title='Four curves at most';if(shown>=0)mark.style.setProperty('background',tint[shown],'important');i.onchange=()=>{i.checked?picked.add(s.name):picked.delete(s.name);refresh()};l.append(i,mark,s.name);return l}));
 const depth=active.some(s=>s.depth);$('spDepthBox').hidden=!depth;$('spVelocityBox').hidden=!depth||km;$('spAreaBox').hidden=!active.some(s=>s.section);$('spOwn').hidden=!byWindow||$('spAreaBox').hidden;$('spFromName').textContent=active.find(s=>s.section)?.depth?'From (m)':'From (ms)';
 plan.forEach((s,k)=>{
  if(depth&&km&&!s.depth){notes.push(s.label+' is a time signal, so it has no cycles per km.');return}
  try{const a=area(s);let step=s.step,at='';if(s.depth&&!km){const v=speed(s,a);step=s.step*2000/v;at=Math.round(v)+' m/s'}
   const mode=$('spReference').value,reference=mode==='auto'?s.zero??'peak':mode,q=spectra.analyse({data:s.data,w:s.w,h:s.h,step},{...a,kind:s.zero===undefined?$('spTaper').value:'none',smooth:num('spSmooth')||0,reference});
   curves.push({...q,name:s.label,window:s.window,color:tint[k],at,unit:s.depth?'m':'ms',depth:s.depth,k:s.step/step,trace:a.last-a.first})}catch(e){notes.push(s.label+': '+e.message)}
 });
 if(curves.some(c=>c.at))notes.push('Depth data use f = v·k/2 with '+[...new Set(curves.filter(c=>c.at).map(c=>c.at))].join(', ')+'.');
 if(curves.some(c=>c.trace>1))notes.push('Amplitude and power are averaged over the traces. Phase is that of the average trace.');
 if(byWindow&&!wins.length&&active.some(s=>s.section))notes.unshift(host?'Enter the limits of a window.':'Press Draw window and drag a box on the seismic section, or enter the limits. Up to four windows.');
 fieldsOf();windowList();if(wins.length)told();
 $('spNote').textContent=curves.length?notes.join(' '):notes.join(' ')||'Generate a model or tick a curve.';paint();
}
const later=(wait=160)=>{if(!box.matches(':popover-open'))return;clearTimeout(timer);timer=setTimeout(refresh,wait)};
function table(){
 const unit=$('spDepth').value==='km'&&curves.some(c=>c.depth)?'c/km':'Hz',f=v=>v===undefined||!Number.isFinite(v)?'–':String(Number((Math.abs(v)<1e-9?0:v).toPrecision(Math.abs(v)>=100?4:3))),read=cursor!==null,heads=read?['At '+f(cursor)+' '+unit,'Amplitude','dB','Power','Phase (°)']:['Curve','Peak ('+unit+')','Mean ('+unit+')','−6 dB band','−20 dB band','Phase at peak (°)','RMS','Traces'];
 const t=document.createElement('table'),row=(cells,tag)=>{const r=t.insertRow();cells.forEach((v,i)=>{const n=document.createElement(tag);n.textContent=v;if(!i&&tag==='td'){const m=document.createElement('i');m.style.cssText='display:inline-block;width:14px;height:3px;border-radius:2px;margin-right:6px;vertical-align:middle;background:'+cells.color;n.prepend(m)}r.append(n)})};row(heads,'th');
 for(const c of curves){const k=Math.round((cursor??0)/c.df),cells=read?[c.name,f(c.amplitude[k]),f(20*Math.log10(c.amplitude[k]/Math.max(...[c.top]))),f(c.density[k]),f(c.phase[k])]:[c.name,f(c.peak),f(c.centroid),c.band.map(f).join(' – '),c.wide.map(f).join(' – '),f(c.peakPhase),c.rms.toPrecision(3),String(c.traces)];cells.color=c.color;row(cells,'td')}
 $('spTable').replaceChildren(t);
}
function paint(){
 const view=$('spView').value,list=view==='all'?four:[view];plots.classList.toggle('spOne',list.length===1);
 if(plots.children.length!==list.length||[...plots.children].some((c,i)=>c.dataset.view!==list[i]))plots.replaceChildren(...list.map(v=>{const c=document.createElement('canvas');c.dataset.view=v;c.setAttribute('role','img');c.setAttribute('aria-label',titles[v]+' spectrum');c.ondblclick=()=>{$('spView').value=$('spView').value==='all'?v:'all';paint()};return c}));
 const unit=$('spDepth').value==='km'&&curves.some(c=>c.depth)?'Cycles per km':'Frequency (Hz)',own=$('spScale').value==='own',nyquist=Math.max(1e-6,...curves.map(c=>c.df*c.size/2));
 for(const c of curves){c.top=c.amplitude.reduce((m,v)=>Math.max(m,v),0);c.dense=c.density.reduce((m,v)=>Math.max(m,v),0);let k=c.amplitude.length-1;while(k>1&&c.amplitude[k]<c.top*.003)k--;c.end=k*c.df}
 const wanted=num('spMax'),end=wanted>0?Math.min(wanted,nyquist):Math.min(nyquist,Math.max(...curves.map(c=>c.end),1e-6)*1.08);range=[0,curves.length?end:125];
 const top=Math.max(1e-300,...curves.map(c=>c.top)),dense=Math.max(1e-300,...curves.map(c=>c.dense)),first=curves[0];
 scales=[...plots.children].map((cv,n)=>{
  const v=cv.dataset.view,s={x0:0},make=(c,y)=>({y,x0:0,dx:c.df,color:c.color}),options={x:range,xlabel:n>=list.length-2||list.length===1?unit:'',cursor,band:first&&v!=='phase'?{from:first.band[0],to:first.band[1],color:first.color}:null};
  if(v==='phase'){const un=$('spUnwrap').checked,ser=curves.map(c=>({...make(c,un?c.unwrapped:c.phase),jump:un?0:180}));let y=[-180,180],ticks=[-180,-90,0,90,180];if(un){const all=ser.flatMap(q=>[...q.y.slice(0,Math.ceil(range[1]/q.dx)+1)].filter(Number.isFinite));y=[Math.min(-90,...all),Math.max(90,...all)];ticks=undefined}return studioLinePlot(cv,{...options,title:titles[v]+(un?', unwrapped':''),series:ser,y,yticks:ticks})}
  const db=spectra.views[v].db,series=curves.map(c=>{const a=spectra.views[v].get(c),ref=v.startsWith('power')?own?c.dense:dense:own?c.top:top;return make(c,db?a.map(q=>db*Math.log10(Math.max(1e-12,q/ref))):own?a.map(q=>q/ref):a)});
  const peak=db?0:own?1:v==='power'?dense:top;return studioLinePlot(cv,{...options,title:titles[v]+(own||db?'':v==='power'?' (amplitude² per '+(unit[0]==='C'?'cycle/km':'Hz')+')':''),series,y:db?[-60,3]:[0,peak*1.05],yticks:db?[0,-10,-20,-30,-40,-50,-60]:undefined})});
 table();
}
plots.addEventListener('pointermove',e=>{const i=[...plots.children].indexOf(e.target),s=scales[i];if(!s)return;const x=studioPlotPointer(e.target,e).x,next=s.inside(x)?Math.max(0,s.value(x)):null;if(next!==cursor){cursor=next;paint()}});
plots.addEventListener('pointerleave',()=>{if(cursor!==null){cursor=null;paint()}});
function open(w=topDialog(),focus=true){
 host=w;(w||document.body).append(box);if(!box.matches(':popover-open'))box.showPopover();
 if(!placed&&!studioWindows.small()){const r=box.getBoundingClientRect();const q=document.getElementById('view').getBoundingClientRect(),room=q.left-16,free=innerWidth-q.right-16,right=q.width&&q.left<=innerWidth*.4&&free>420;if(right&&r.width>free)box.style.width=(r.width=free)+'px';if(q.width&&room>420&&room<innerWidth*.7&&q.left>innerWidth*.4&&r.width>room)box.style.width=(r.width=room)+'px';studioWindows.place(box,{left:Math.max(8,q.width&&q.left>innerWidth*.4&&r.width<=room?q.left-r.width-8:right?q.right+8:innerWidth-r.width-24)+'px',top:Math.max(8,innerHeight-r.height-40)+'px',right:'auto',bottom:'auto'});placed=true}
 if(w&&drawing)draw(false);if(focus)$('spView').focus({preventScroll:true});refresh();told();
}
function close(){if(drawing)draw(false);box.hidePopover();host=null;document.body.append(box);told()}
$('spClose').onclick=close;studioWindows.frame(box);
// A dialog makes everything outside it inert, so the window moves into the dialog on top and back again.
new MutationObserver(()=>{if(!box.matches(':popover-open'))return;const w=topDialog();if(w!==host)open(w,false)}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
// Its own controls must not reach the live updates of the window below.
for(const type of ['input','change','click','keydown','pointerdown','submit','wheel'])box.addEventListener(type,e=>{e.stopPropagation();if(type==='keydown'&&e.key==='Escape'){e.preventDefault();close()}if(type==='change'||type==='input'&&e.target.type==='number'){if(['spView','spScale','spUnwrap','spMax'].includes(e.target.id))paint();else if(['spFrom','spTo','spFirst','spLast'].includes(e.target.id)){typing=type==='input'?e.target.id:'';if(type==='change')typed()}else{if(e.target.id==='spArea'){if(drawing&&e.target.value!=='own')draw(false);else if(e.target.value==='own'&&!wins.length&&!host)draw(true)}later(type==='input'?250:0);told()}}});
box.addEventListener('focusout',()=>{typing=''});$('spDraw').onclick=()=>draw(!drawing);$('spClear').onclick=()=>{wins=[];current=-1;refresh();told()};
for(const type of ['input','change'])document.addEventListener(type,e=>{if(!box.contains(e.target))later(300)},true);
for(const type of ['studio-draw','seismodel-generated','studio-spectrum'])document.addEventListener(type,()=>later());
new ResizeObserver(()=>{if(box.matches(':popover-open'))paint()}).observe(plots);
new MutationObserver(()=>later()).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
function rows(){const unit=$('spDepth').value==='km'&&curves.some(c=>c.depth)?'cycles_per_km':'frequency_hz',lines=['curve,'+unit+',amplitude,amplitude_db,power_density,power_db,phase_deg,phase_unwrapped_deg'];const e=extent();for(const c of curves)for(let k=0;k<=Math.min(c.size/2,Math.ceil(range[1]/c.df));k++)lines.push(['"'+(c.name+(c.window?' ('+near4(c.window.from)+'-'+near4(c.window.to)+' '+e.unit+' '+e.name+'s '+(e.base+c.window.first*e.inc)+'-'+(e.base+c.window.last*e.inc)+')':'')).replaceAll('"','""')+'"',(k*c.df).toFixed(4),c.amplitude[k].toPrecision(6),(20*Math.log10(Math.max(1e-12,c.amplitude[k]/c.top))).toFixed(3),c.density[k].toPrecision(6),(10*Math.log10(Math.max(1e-24,c.density[k]/c.dense))).toFixed(3),...[c.phase[k],c.unwrapped[k]].map(v=>Number.isFinite(v)?v.toFixed(2):'')].join(','));return lines.join('\n')+'\n'}
$('spCSV').onclick=()=>{refresh();if(curves.length)download('spectrum.csv',[rows()],'text/csv')};
$('spPNG').onclick=()=>{refresh();
 if(!curves.length)return;cursor=null;paint();const all=[...plots.children],two=all.length>1&&!studioWindows.small()?2:1,W=Math.max(...all.map(c=>c.width)),H=Math.max(...all.map(c=>c.height)),r=devicePixelRatio||1,top=34*r,out=document.createElement('canvas');out.width=W*two;out.height=top+H*Math.ceil(all.length/two);
 const g=out.getContext('2d'),css=getComputedStyle(document.documentElement);g.fillStyle=css.getPropertyValue('--panel').trim();g.fillRect(0,0,out.width,out.height);g.font=12*r+'px '+css.getPropertyValue('--font');let x=14*r;for(const c of curves){g.fillStyle=c.color;g.fillRect(x,16*r,16*r,3*r);g.fillStyle=css.getPropertyValue('--text').trim();g.fillText(c.name,x+22*r,21*r);x+=g.measureText(c.name).width+44*r}
 all.forEach((c,i)=>g.drawImage(c,i%two*W,top+Math.floor(i/two)*H));out.toBlob(b=>download('spectrum.png',[b],'image/png'));
};
return {open:w=>open(w===undefined?topDialog():w),close,refresh,serves:id=>id in sources,register(id,fn){sources[id]=fn},get curves(){return curves},
  windows:{get list(){return wins},get current(){return current},get visible(){return windowsOn()},get drawing(){return drawing},add:addWindow,set:setWindow,remove:removeWindow,select(i){current=i;fieldsOf();windowList();told()},color:i=>curves.find(c=>c.window&&c.window.id===wins[i]?.id)?.color,extent,
   start(){if(!box.matches(':popover-open')||host)open(null,false);draw(true)},stop(){if(drawing)draw(false)}},
  speed:c=>speed({c,y:c.ny>>1},{from:0,to:c.ns,first:0,last:c.nx})};
})();
window.studioSpectrum=studioSpectrum;

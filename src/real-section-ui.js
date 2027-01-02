// Real sections of the project: import, position on the model, and comparison with the synthetic.
const studioSections=(()=>{
'use strict';
const R=realSection,box=$('realWindow'),pool=new Map(),opened=new WeakMap(),fmt=(v,d=1)=>Number.isFinite(v)?v.toFixed(d):'–',unit=s=>s.domain==='Depth'?'m':'ms';
let set={list:[]},picked=null,incoming=null,job=0,held=null,result=null,view={x:0,y:0,zx:1,zy:1},level=0,palette='',timer=0,fields={};
const find=id=>set.list.find(s=>s.id===id),current=()=>find(picked)||null,blank=id=>$(id).value.trim()==='';
const say=(text,bad=false)=>{$('rsStatus').textContent=text;$('rsStatus').classList.toggle('rsBad',bad)};
const data=s=>{let d=opened.get(s.data);if(!d)opened.set(s.data,d=R.unpack(s.data));return d};
const guard=fn=>async(...a)=>{try{await fn(...a)}catch(e){say(e.message,true)}};

/* Changes. A section is replaced, never changed, and its samples are shared between versions. */
function told(edited=true){window.studioResults?.changed('real');if(edited)window.studioProjects?.changed();document.dispatchEvent(new Event('studio-wells'));if(box.open){paint();later()}}
function replace(s,patch){set={...set,list:set.list.map(q=>q.id===s.id?{...q,...patch}:q)};told()}
const place=patch=>{const s=current();if(s)replace(s,{place:{...s.place,...patch}})},tune=patch=>{const s=current();if(s)replace(s,{match:{...s.match,...patch}})};
function add(raw,{name,source,domain}){
 if(set.list.length>=30)throw Error('Use 30 real sections or fewer.');const total=set.list.reduce((n,s)=>n+s.data.n*s.data.ns,raw.n*raw.ns);if(total>R.LIMIT)throw Error('The project would hold '+(total/1e6).toFixed(1)+' million real samples. Keep 6 million or fewer.');
 const pack=R.pack(raw),s={id:crypto.randomUUID(),name:(name||'').trim().slice(0,60)||'Section '+(set.list.length+1),source:source.slice(0,200),domain,data:pack,...R.fresh()};opened.set(pack,raw);pool.set(pack.id,pack);
 const c=D?.c;if(raw.xy){s.place.spacing=Number(R.spacing(raw.xy).toFixed(3));if(c&&!R.bins(R.positions(raw,s.place,c),c).inside)s.place.mode='line'}else s.place.mode='line';
 if(c){s.place.inline=Math.max(0,Math.min(c.ny-1,num('iy')||0));if(!raw.xy)s.place.spacing=Number(((c.nx-1)*c.dx/(raw.n-1)).toFixed(3))}
 set={...set,list:[...set.list,s]};picked=s.id;view={x:0,y:0,zx:1,zy:1};told();return s;
}

/* Import */
const bytes=()=>({il:num('riIL'),xl:num('riXL'),x:num('riX'),y:num('riY')});
async function choose(file){
 const me=++job;incoming=null;paint();say('Reading '+file.name+'…');const h=await R.open(file),s=await R.scan(h,bytes(),f=>{if(me!==job)return false;say('Reading trace headers, '+Math.round(f*100)+'%')});if(me!==job)return;
 incoming={h,s,file};$('riName').value=file.name.replace(/\.[^.]*$/,'').slice(0,60);$('riStep').value=h.step||4;$('riDomain').value='Time';$('riKind').value=s.volume?'inline':'file';$('riEvery').value='1';line(true);
 $('riFrom').value=Math.min(...[0,h.count-1].map(i=>s.delay[i]));$('riTo').value=Number($('riFrom').value)+(h.ns-1)*(h.step||4);paint();say('Choose what to keep, then add it to the project.');
}
function line(reset){
 const {s}=incoming,kind=$('riKind').value,list=kind==='inline'?s.ils:s.xls;$('riLine').disabled=kind==='file';if(kind!=='file'&&(reset||!list.includes(num('riLine'))))$('riLine').value=list[list.length>>1];if(kind==='file')$('riLine').value='';
 if(reset){$('riFirst').value=1;$('riLast').value=R.pick(s,{kind,line:num('riLine')}).length}size();
}
const chosen=()=>R.pick(incoming.s,{kind:$('riKind').value,line:num('riLine'),first:num('riFirst'),last:num('riLast'),every:Number($('riEvery').value)});
function size(){
 try{const n=chosen().length,step=num('riStep'),ns=Math.max(0,Math.min(incoming.h.ns,Math.floor((num('riTo')-num('riFrom'))/step+1e-6)+1)),m=n*ns/1e6;$('riSize').textContent=n+' traces × '+ns+' samples, '+(m*5.4).toFixed(1)+' MB in the project file.'+(m*1e6>R.LIMIT?' Keep 6 million samples or fewer: shorten the time range or keep fewer traces.':'')+(incoming.s.offsets?' Source–receiver offsets vary. This tool expects stacked or migrated data.':'')+(incoming.s.degrees?' Coordinates are in degrees and are not used.':'')}catch(e){$('riSize').textContent=e.message}
}
async function accept(){
 const {h,s,file}=incoming,me=++job,ids=chosen(),from=num('riFrom'),to=num('riTo'),step=num('riStep'),kind=$('riKind').value,domain=$('riDomain').value;if(!(to>from))throw Error('Enter an increasing range.');
 studioCheckAllocation(ids.length*Math.min(h.ns,(to-from)/step+1)*20,'Real section');const raw=await R.read(h,s,ids,{from,to,step,progress:f=>{if(me!==job)return false;say('Reading traces, '+Math.round(f*100)+'%')}});if(me!==job)return;
 const got=add(raw,{name:$('riName').value,domain,source:file.name+', '+(kind==='file'?'traces '+num('riFirst')+'–'+num('riLast')+' in file order':kind+' '+num('riLine'))});incoming=null;paint();
 say(got.name+' added.'+(got.place.mode==='line'&&raw.xy?' Its coordinates lie outside the model, so it is placed along the inline.':'')+' Save the project to keep it.');
}

/* Synthetic at the traces of the section */
const runs=()=>studioLabSources.runs().filter(r=>r.data?.c&&r.data.arr);
const run=()=>{const all=runs();return all.find(r=>r.id===$('rsSource').value)||all.find(r=>r.id==='original')||(D?{id:'original',label:'Generated seismic',data:D}:null)};
const cubic=(a,o,n,s)=>{const j=Math.floor(s),v=s-j;if(j<0||j>=n-1)return j===n-1&&v<1e-9?a[o+j]:0;const p=a[o+Math.max(0,j-1)],q=a[o+j],r=a[o+j+1],w=a[o+Math.min(n-1,j+2)];return q+.5*v*(r-p+v*(2*p-5*q+4*r-w+v*(3*(q-r)+w-p)))};
// Samples are taken at the position on the real axis. Where one axis is time and the other depth, the model velocity converts it.
function synthetic(s,d,source,shift){
 const {c,arr}=source,bins=R.bins(R.positions(d,s.place,c),c),k=c.nout||1,out=new Float32Array(d.n*d.ns),step=c.domain==='Depth'?c.dz:c.dt,times=new Map(),cross=c.domain!==s.domain;
 for(let i=0;i<d.n;i++){
  const b=bins.at[i];if(b<0)continue;let m=null;if(cross){m=times.get(b);if(!m){m=studioWellTie.modelTime(c,b%c.nx,Math.floor(b/c.nx));times.set(b,m)}}
  const [from,to]=!m?[]:s.domain==='Time'?[m.t,m.z]:[m.z,m.t];let p=0;
  for(let j=0;j<d.ns;j++){let q=d.t0+j*d.step-shift;if(q<0)continue;if(m){if(q>from[from.length-1])break;while(p<from.length-2&&from[p+1]<q)p++;q=to[p]+(to[p+1]-to[p])*(q-from[p])/(from[p+1]-from[p])}out[i*d.ns+j]=cubic(arr,b*k*c.ns,c.ns,q/step)}
 }
 return {bins,values:out};
}
function windowOf(s,d){const at=(v,e)=>v===null?e:Math.max(0,Math.min(d.ns-1,Math.round((v-d.t0)/d.step)));return {from:at(s.match.from,0),to:at(s.match.to,d.ns-1)}}
function compute(){
 result=null;const s=current(),source=run()?.data;if(!s)return;const d=data(s),m=s.match,key=source&&[source,source.arr,s.data,JSON.stringify(s.place),m.shift,m.phase,s.domain];level=level&&held?.level===s.data?level:strong(d);
 if(!source){held=null;return}
 if(!held||held.key.some((v,i)=>v!==key[i])){const q=synthetic(s,d,source,m.shift);if(m.phase)for(let i=0;i<d.n;i++)if(q.bins.at[i]>=0)q.values.set(R.rotate(q.values.subarray(i*d.ns,(i+1)*d.ns),m.phase),i*d.ns);held={key,...q,level:s.data}}
 if(!held.bins.inside)return;const w=windowOf(s,d);result={...R.match(d.values,held.values,d.ns,held.bins.at,{scale:m.scale,half:Math.max(1,Math.round(m.length/2/d.step)),...w}),...w,bins:held.bins};
}
// Display level: exceeded by 2 % of the samples.
function strong(d){const step=Math.max(1,Math.floor(d.values.length/40000)),a=[];for(let i=0;i<d.values.length;i+=step)if(d.values[i])a.push(Math.abs(d.values[i]));a.sort((x,y)=>x-y);return a[Math.floor(a.length*.98)]||1}
const later=()=>{clearTimeout(timer);timer=setTimeout(refresh,30)};
function refresh(){if(!box.open)return;try{compute();if($('rsStatus').classList.contains('rsBad'))say('')}catch(e){say(e.message,true)}numbers();draw();low()}
function numbers(){
 const s=current(),q=result;$('rsR').textContent=q?fmt(q.r,3):'–';$('rsNrms').textContent=q?fmt(q.nrms,0)+' %':'–';$('rsShare').textContent=q?fmt(Math.max(0,q.explained)*100,0)+' %':'–';$('rsGainOut').textContent=q?q.filter?'Filter':'× '+Number(q.gain.toPrecision(3)):'–';$('rsCount').textContent=q?q.bins.inside+' of '+s.data.n:'–';
 if(!s)return;const c=run()?.data.c,b=held?.bins;$('rsPlaceNote').textContent=!c?'Generate a model to compare with it.':!b?.inside?'The section does not cross the model. Set the model survey to this line, or place it along an inline.':(b.inside<s.data.n?(s.data.n-b.inside)+' traces lie outside the model. ':'')+(c.ny<2&&s.place.mode==='map'&&b.off>c.dx?'Up to '+fmt(b.off,0)+' m from the 2D model line. ':'')+(c.domain!==s.domain?'The synthetic is converted to '+s.domain.toLowerCase()+' with the model velocity.':'');
}

/* Drawing */
const L=54,T=22,B=34,GAP=12;let boxes=[];
function panels(){const v=$('rsLayout').value;return v==='three'?['real','synthetic','difference']:v==='two'?['real','synthetic']:v==='swipe'?['swipe']:['real']}
function draw(){
 const cv=$('rsPlot'),{ctx:g,w:W0,h:H0}=studioPlotCanvas(cv),css=getComputedStyle(document.documentElement),v=k=>css.getPropertyValue(k).trim(),s=current();g.clearRect(0,0,W0,H0);boxes=[];if(!s)return;
 const d=data(s),list=panels(),W=(W0-L-10-GAP*(list.length-1))/list.length,H=H0-T-B,names={real:s.name,synthetic:'Synthetic',difference:'Difference',swipe:s.name+' | Synthetic'},nx=d.n/view.zx,ny=d.ns/view.zy,x0=view.x*d.n,y0=view.y*d.ns,scale=10**(num('rsGain')/20)/level,lut=paletteLUT(palette||undefined);
 g.font='10.5px '+v('--font');list.forEach((name,k)=>{
  const left=L+k*(W+GAP),q=result,cut=name==='swipe'?num('rsSwipe')/100:0,get=name==='real'?d.values:name==='synthetic'?q?.synthetic:name==='difference'?q?.difference:d.values;boxes.push({x:left,name});
  g.save();g.beginPath();g.rect(left,0,W,T);g.clip();g.fillStyle=v('--text');g.textAlign='left';g.font='600 11px '+v('--font');g.fillText(names[name],left,14);g.restore();
  if(get){
   const {image,left:a,top:b}=studioRaster(g,left,T,W,H),rw=image.width,rh=image.height,xs=Array.from({length:rw},(_,i)=>Math.max(0,Math.min(d.n-1,x0+(i+.5)*nx/rw-.5))),ys=Array.from({length:rh},(_,j)=>Math.max(0,Math.min(d.ns-1,y0+(j+.5)*ny/rh-.5))),other=q?.synthetic,edge=x0+cut*nx,at=name==='swipe'?(i,j)=>i<=edge?get[i*d.ns+j]:other?other[i*d.ns+j]:0:(i,j)=>get[i*d.ns+j];
   fields[name]=studioField(fields[name],[get,other,edge,x0,y0,nx,ny,rw,rh],()=>studioInterpolate(at,xs,ys,d.n,d.ns));studioRecolor(image,fields[name].data,scale*Number(val('polarity')),lut);g.putImageData(image,a,b);
   if(name==='swipe'){g.fillStyle='#111';g.fillRect(left+cut*W-1,T,2,H)}
  }else{g.fillStyle=v('--muted');g.textAlign='center';g.fillText(D?'No overlap with the model':'Generate a model',left+W/2,T+H/2)}
  if(horizons().length||tab==='horizons')paths(g,left,W,H,x0,nx,y0,ny);
  g.strokeStyle=v('--line2')||v('--line');g.lineWidth=1;g.strokeRect(left+.5,T+.5,W-1,H-1);
  if(q&&(s.match.from!==null||s.match.to!==null)){g.strokeStyle='#111';g.setLineDash([6,4]);for(const j of [q.from,q.to+1]){const y=T+(j-y0)/ny*H;if(y>T&&y<T+H){g.beginPath();g.moveTo(left,y);g.lineTo(left+W,y);g.stroke()}}g.setLineDash([])}
  g.font='10.5px '+v('--font');g.fillStyle=v('--muted');g.textAlign='center';for(const t of studioTicks(x0+1,x0+nx,Math.max(2,W/70))){const x=left+(t-.5-x0)/nx*W;if(x>left+8&&x<left+W-8&&Number.isInteger(t)){g.fillRect(x,T+H,1,4);g.fillText(t,x,T+H+15)}}
  g.fillText('Trace',left+W/2,H0-4);
 });
 g.textAlign='right';const top=d.t0+(y0-.5)*d.step,span=ny*d.step;for(const t of studioTicks(top,top+span,Math.max(2,H/46))){const y=T+(t-top)/span*H;g.fillRect(L-4,y,4,1);g.fillText(t,L-7,y+4)}g.save();g.translate(11,T+H/2);g.rotate(-Math.PI/2);g.textAlign='center';g.fillText(s.domain==='Depth'?'Depth (m)':'TWT (ms)',0,0);g.restore();
}
function low(){
 const s=current(),q=result,[a,b]=studioSeries(),clear=id=>{const {ctx,w,h}=studioPlotCanvas($(id));ctx.clearRect(0,0,w,h)};if(!s||!q){clear('rsTraces');clear('rsSpectra');return}
 const d=data(s),x0=view.x*d.n+1;studioLinePlot($('rsTraces'),{series:[{y:q.traces,x0:1,dx:1,color:a}],x:[x0,Math.max(x0+1,x0+d.n/view.zx-1)],y:[Math.min(0,Math.floor(Math.min(...q.traces.filter(Number.isFinite),0)*5)/5),1],title:'Correlation of every trace',xlabel:'Trace'});
 const live=[];q.bins.at.forEach((k,i)=>{if(k>=0)live.push(i)});const step=Math.max(1,live.length/120),use=Array.from({length:Math.min(120,live.length)},(_,i)=>live[Math.floor(i*step)]),get=v=>{const all=new Float32Array(use.length*d.ns);use.forEach((i,k)=>all.set(v.subarray(i*d.ns,(i+1)*d.ns),k*d.ns));return spectra.analyse({data:all,w:use.length,h:d.ns,step:d.step},{from:q.from,to:q.to+1,smooth:s.domain==='Depth'?1:2})};
 try{const r=get(d.values),m=get(q.synthetic),top=Math.max(r.amplitude[Math.round(r.peak/r.df)],m.amplitude[Math.round(m.peak/m.df)]),end=Math.min(500/d.step,Math.max(r.wide[1],m.wide[1])*1.25);studioLinePlot($('rsSpectra'),{series:[{y:r.amplitude.map(v=>v/top),x0:0,dx:r.df,color:a},{y:m.amplitude.map(v=>v/top),x0:0,dx:m.df,color:b}],x:[0,end],y:[0,1.05],title:'Amplitude spectra',xlabel:s.domain==='Depth'?'Wavenumber (cycles/km)':'Frequency (Hz)'});
  const {w}=studioPlotSizes.get($('rsSpectra')),g=$('rsSpectra').getContext('2d');g.textAlign='right';g.font='600 10.5px '+getComputedStyle(document.documentElement).getPropertyValue('--font');[['Synthetic',b],['Real',a]].reduce((x,[t,k])=>{g.fillStyle=k;g.fillText(t,x,14);return x-g.measureText(t).width-12},w-12)}catch{clear('rsSpectra')}
}
function paint(){
 const s=current(),c=D?.c;$('rsList').replaceChildren(...set.list.map(q=>{const row=document.createElement('div');row.setAttribute('role','option');row.setAttribute('aria-selected',String(q===s));row.tabIndex=0;row.textContent=q.name;row.onclick=()=>{picked=q.id;incoming=null;mode='';view={x:0,y:0,zx:1,zy:1};paint();later()};row.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();row.click()}};return row}));
 $('rsImport').hidden=!incoming;$('rsForm').hidden=!s||!!incoming;$('rsCsv').disabled=$('rsPng').disabled=!s;
 if(incoming){const {h,s:q}=incoming;$('riInfo').textContent=incoming.file.name+': '+h.count.toLocaleString('en')+' traces, '+h.ns+' samples, '+(h.step||'unknown')+' ms. '+(q.volume?'Inlines '+q.ils[0]+'–'+q.ils.at(-1)+', crosslines '+q.xls[0]+'–'+q.xls.at(-1)+'.':'No regular inline and crossline numbers.')}
 if(!s)return;const d=s.data,line=s.place.mode==='line',fill=(id,v)=>{if($(id)!==document.activeElement||$(id).dataset.of!==s.id)$(id).value=v;$(id).dataset.of=s.id};
 const list=runs(),was=$('rsSource').value;$('rsSource').replaceChildren(...(list.length?list:[{id:'original',label:'Generated seismic'}]).map(r=>new Option(r.label,r.id)));$('rsSource').value=was;if($('rsSource').selectedIndex<0)$('rsSource').value='original';
 fill('rsName',s.name);$('rsInfo').textContent=s.source+'. '+d.n+' traces, '+fmt(d.t0,0)+'–'+fmt(d.t0+(d.ns-1)*d.step,0)+' '+unit(s)+' every '+Number(d.step.toFixed(4))+' '+unit(s)+(d.xy?', '+fmt(R.distance(data(s).xy).at(-1)/1000,2)+' km long.':'. No usable coordinates.');
 $('rsMode').value=s.place.mode;$('rsMode').options[0].disabled=!d.xy;for(const n of box.querySelectorAll('.rsLine'))n.style.display=line?'':'none';fill('rsStart',s.place.start);fill('rsSpacing',s.place.spacing);fill('rsInline',c?c.il+s.place.inline*c.step:s.place.inline);$('rsInline').disabled=!c||c.ny<2;$('rsReverse').checked=s.place.reverse;$('rsSurvey').disabled=!d.xy;
 $('rsShiftName').textContent='Shift ('+unit(s)+')';fill('rsShift',s.match.shift);fill('rsPhase',s.match.phase);$('rsScale').value=s.match.scale;$('rsLengthRow').style.display=s.match.scale==='filter'?'':'none';$('rsLengthRow').firstChild.textContent='Filter length ('+unit(s)+')';fill('rsLength',s.match.length);fill('rsFrom',s.match.from??'');fill('rsTo',s.match.to??'');panel();
}
// A 2D model on the same line as the section, sampled the same way.
function survey(){
 const s=current(),d=data(s);if(researchGrid||regionalState?.enabled)throw Error('An imported grid or a regional model keeps its own survey.');const {x,y}=d.xy,n=d.n-1,length=Math.hypot(x[n]-x[0],y[n]-y[0]),dx=Math.max(1,Math.round(length/n*1e4)/1e4);if(!(length>1))throw Error('The section starts and ends at the same place.');
 const v={dim:'2D',x0:Number(x[0].toFixed(2)),y0:Number(y[0].toFixed(2)),az:Number(((Math.atan2(x[n]-x[0],y[n]-y[0])*180/Math.PI+360)%360).toFixed(3)),dx,lx:Number((dx*Math.round(length/dx)).toFixed(4)),domain:s.domain};
 if(s.domain==='Time'&&d.step>=.25&&d.step<=20){v.dt=d.step;v.ns=Math.ceil((d.t0+(d.ns-1)*d.step)/d.step)+1}else if(s.domain==='Depth'&&d.step>=.5&&d.step<=65)v.dz=d.step;
 for(const [k,q] of Object.entries(v)){$(k).value=q;for(const t of ['input','change'])$(k).dispatchEvent(new Event(t,{bubbles:true}))}
 place({mode:'map'});say('The model survey follows this line. '+(val('liveUpdate')&&$('liveUpdate').checked?'Updating the synthetic…':'Press Generate to update the synthetic.'));
}
function best(){
 const s=current(),d=data(s),source=run()?.data;if(!source)throw Error('Generate a model first.');const base=synthetic(s,d,source,0),w=windowOf(s,d);if(!base.bins.inside)throw Error('The section does not cross the model.');
 const reach=Math.max(4,Math.min(400,Math.floor((w.to-w.from)/4),Math.round(200/d.step))),q=R.best(d.values,base.values,d.ns,base.bins.at,w.from,w.to,reach);tune({shift:Number((q.lag*d.step).toFixed(2)),phase:Math.round(q.phase)});say('Shift '+fmt(q.lag*d.step)+' '+unit(s)+', phase '+fmt(q.phase,0)+'°.'+(q.edge?' The best shift is at the limit of the search. Move the section closer first.':''));
}

const number=(id,what,lo=-Infinity,hi=Infinity)=>{const v=num(id);if(blank(id)||!Number.isFinite(v)||v<lo||v>hi)throw Error('Enter '+what+(hi<Infinity?' from '+lo+' to '+hi:'')+'.');return v},on=(id,fn)=>$(id).addEventListener('change',guard(()=>{fn();}));

@@SEIS_INCLUDE:src/real-horizons-ui.js@@

on('rsName',()=>{if(blank('rsName'))throw Error('Enter a name.');replace(current(),{name:val('rsName').trim().slice(0,60)})});on('rsMode',()=>place({mode:val('rsMode')}));on('rsStart',()=>place({start:number('rsStart','the position of the first trace',-1e6,1e6)}));on('rsSpacing',()=>place({spacing:number('rsSpacing','the trace spacing',.01,1e4)}));on('rsReverse',()=>place({reverse:$('rsReverse').checked}));
on('rsInline',()=>{const c=D.c,k=Math.round((number('rsInline','an inline')-c.il)/c.step);if(k<0||k>=c.ny)throw Error('Enter an inline from '+c.il+' to '+(c.il+(c.ny-1)*c.step)+'.');place({inline:k})});
on('rsShift',()=>tune({shift:number('rsShift','a shift',-5000,5000)}));on('rsPhase',()=>tune({phase:number('rsPhase','a phase',-180,180)}));on('rsScale',()=>tune({scale:val('rsScale')}));on('rsLength',()=>tune({length:number('rsLength','a filter length',8,1000)}));for(const [id,k] of [['rsFrom','from'],['rsTo','to']])on(id,()=>tune({[k]:blank(id)?null:number(id,'a window limit',-1e5,1e5)}));
on('rsSource',later);$('rsLike').onclick=guard(()=>{const s=current();if(s.domain!=='Time')throw Error('This works on sections in time.');box.close();studioLike.open(s.id)});$('rsFitLine').onclick=guard(()=>{if(!D)throw Error('Generate a model first.');const c=D.c;place({start:0,spacing:Number(((c.nx-1)*c.dx/(current().data.n-1)).toFixed(4))})});$('rsSurvey').onclick=guard(survey);$('rsBest').onclick=guard(best);
$('rsOpen').onclick=()=>$('rsFile').click();$('rsFile').onchange=guard(async()=>{const f=$('rsFile').files[0];$('rsFile').value='';if(f)await choose(f)});
for(const id of ['riIL','riXL','riX','riY'])on(id,()=>choose(incoming.file));on('riKind',()=>line(true));on('riLine',()=>line());for(const id of ['riFirst','riLast','riEvery','riFrom','riTo'])on(id,size);on('riStep',()=>{const a=num('riFrom');$('riTo').value=a+(incoming.h.ns-1)*num('riStep');size()});
$('riAdd').onclick=guard(accept);$('riCancel').onclick=()=>{job++;incoming=null;paint();say('')};
$('rsRemove').onclick=()=>{const i=set.list.findIndex(s=>s.id===picked),name=set.list[i].name;set={...set,list:set.list.filter(s=>s.id!==picked)};picked=set.list[Math.min(i,set.list.length-1)]?.id??null;told();say(name+' removed. Undo restores it.')};
$('rsLayout').onchange=()=>{$('rsSwipeRow').hidden=$('rsLayout').value!=='swipe';draw()};$('rsSwipe').oninput=draw;$('rsGain').oninput=draw;$('rsPalette').append(studioPaletteSelect(v=>{palette=v;draw()}));$('rsFit').onclick=()=>{view={x:0,y:0,zx:1,zy:1};draw();low()};
$('rsCsv').onclick=guard(()=>{const s=current(),d=data(s),q=result,cell=t=>'"'+(/^[=+@-]/.test(t)?"'":'')+t.replace(/"/g,'""')+'"';if(!q)throw Error('There is no match to save.');download('real-section-match.csv',[['section,trace,x_m,y_m,along_model_m,correlation',...Array.from({length:d.n},(_,i)=>[cell(s.name),i+1,d.xy?d.xy.x[i].toFixed(2):'',d.xy?d.xy.y[i].toFixed(2):'',R.positions(d,s.place,run().data.c).u[i].toFixed(2),Number.isFinite(q.traces[i])?q.traces[i].toFixed(4):''].join(','))].join('\n')+'\n'],'text/csv')});
$('rsPng').onclick=()=>$('rsPlot').toBlob(b=>download('real-section.png',[b],'image/png'));
{const cv=$('rsPlot');let grab=null;const spot=e=>{const s=current(),z=studioPlotSizes.get(cv);if(!s||!z||!boxes.length)return null;const p=studioPlotPointer(cv,e),W=(z.w-L-10-GAP*(boxes.length-1))/boxes.length,H=z.h-T-B,b=boxes.find(q=>p.x>=q.x&&p.x<=q.x+W),y=(p.y-T)/H;return b&&y>=0&&y<=1?{u:(p.x-b.x)/W,v:y,W,H}:null},bound=()=>{view.x=Math.max(0,Math.min(1-1/view.zx,view.x));view.y=Math.max(0,Math.min(1-1/view.zy,view.y))};
 cv.addEventListener('wheel',e=>{const q=spot(e);if(!q)return;e.preventDefault();const f=e.deltaY<0?1.25:.8,x=view.x+q.u/view.zx,y=view.y+q.v/view.zy;view.zx=Math.max(1,Math.min(40,view.zx*f));view.zy=Math.max(1,Math.min(40,view.zy*f));view.x=x-q.u/view.zx;view.y=y-q.v/view.zy;bound();draw();low()},{passive:false});
 cv.addEventListener('pointerdown',e=>{const q=spot(e);if(e.button||!q)return;if(pointerDown(q,e)){cv.setPointerCapture(e.pointerId);return}grab={far:false,x:e.clientX,y:e.clientY,a:view.x,b:view.y,W:q.W,H:q.H};cv.setPointerCapture(e.pointerId)});for(const t of ['pointerup','pointercancel'])cv.addEventListener(t,e=>{if(pointerUp())return;if(grab){const g=grab;grab=null;if(g.far)low();else if(t==='pointerup')click(spot(e),e)}});cv.addEventListener('dblclick',()=>{if(!mode)$('rsFit').click()});cv.addEventListener('pointerleave',()=>{$('rsRead').textContent=''});
 cv.addEventListener('pointermove',e=>{if(pointerMove(spot(e)))return;if(grab){if(!grab.far&&Math.hypot(e.clientX-grab.x,e.clientY-grab.y)<4)return;grab.far=true;view.x=grab.a-(e.clientX-grab.x)/grab.W/view.zx;view.y=grab.b-(e.clientY-grab.y)/grab.H/view.zy;bound();draw();return}const q=spot(e),s=current();if(!q){$('rsRead').textContent='';return}const d=data(s),i=Math.min(d.n-1,Math.floor((view.x+q.u/view.zx)*d.n)),j=Math.min(d.ns-1,Math.floor((view.y+q.v/view.zy)*d.ns)),k=i*d.ns+j,show=v=>v===undefined?'–':String(Number(v.toPrecision(3)));$('rsRead').textContent='Trace '+(i+1)+', '+Number((d.t0+j*d.step).toFixed(3))+' '+unit(s)+', real '+show(d.values[k])+', synthetic '+show(result?.synthetic[k])+', difference '+show(result?.difference[k])+(d.xy?', X '+fmt(d.xy.x[i])+', Y '+fmt(d.xy.y[i]):'')})}
$('rsClose').onclick=()=>box.close();box.addEventListener('close',()=>{job++;incoming=null});box.addEventListener('keydown',e=>e.stopPropagation());for(const type of ['input','change'])box.addEventListener(type,e=>e.stopPropagation());
new ResizeObserver(()=>{if(box.open){draw();low()}}).observe($('rsPlot'));document.addEventListener('seismodel-generated',()=>{if(box.open){paint();later()}});new MutationObserver(()=>{if(box.open){draw();low()}}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
function open(id){if(id&&find(id))picked=id;if(!current())picked=set.list[0]?.id??null;if(!box.open)box.showModal();say(set.list.length?'':'Import a stacked or migrated SEG-Y file. The traces you keep are stored in the project.');paint();refresh()}

// Traces near a point of the model, for the well tie. The whole section is in one time frame, starting at zero.
function trace(id,x,y){
 const s=find(id),c=D?.c;if(!s||s.domain!=='Time')throw Error('Choose a real section in time.');if(!c)throw Error('Generate a model first.');const d=data(s),p=R.positions(d,s.place,c),lead=Math.round(d.t0/d.step);let k=-1,near=Infinity;for(let i=0;i<d.n;i++){const q=Math.hypot(p.u[i]-x*c.dx,c.ny>1?p.v[i]-y*c.dy:0);if(q<near){near=q;k=i}}
 const list=[];for(let i=Math.max(0,k-4);i<=Math.min(d.n-1,k+4);i++){const a=new Float64Array(Math.max(1,d.ns+lead));for(let j=Math.max(0,-lead);j<d.ns;j++)a[j+lead]=d.values[i*d.ns+j];list.push({at:i-k,a})}
 return {near:list,dt:d.step,note:s.name+', trace '+(k+1)+' of '+d.n+', '+fmt(near,0)+' m from the well position.'};
}
/* Project: the running journal holds a reference to the samples, files hold the samples. */
const swap=(text,fn)=>{if(!text||!text.includes('"realSections":'))return text;const o=JSON.parse(text);if(o.realSections)o.realSections.list=o.realSections.list.map(s=>({...s,data:fn(s.data)}));return JSON.stringify(o)};
// Real section, model and difference, for the main window.
let mainPart='two';
function output(){
 const s=current()||set.list[0];if(!s)return null;picked=s.id;let bad=false;try{compute()}catch{bad=true}const d=data(s),q=bad?null:result,top=level||strong(d),make=(a,title,short)=>({w:d.n,h:d.ns,get:(i,j)=>a[i*d.ns+j]||0,lo:-top,hi:top,title,short,xlabel:'Trace',ylabel:s.domain==='Depth'?'Depth (m)':'Two-way time (ms)',x:i=>i+1,y:j=>d.t0+j*d.step,sx:0,sy:d.step,uy:s.domain==='Depth'?'m':'ms'}),real=make(d.values,s.name,'Real');
 if(!q||mainPart==='real')return [real];const model=make(q.synthetic,'Model','Model'),rest=make(q.difference,'Difference','Difference');return mainPart==='two'?[real,model]:mainPart==='three'?[real,model,rest]:[rest];
}
const controls=()=>[{name:'Section',options:set.list.map(s=>[s.id,s.name]),get:()=>current()?.id||'',set:v=>{picked=v;view={x:0,y:0,zx:1,zy:1}}},{name:'Show',options:[['two','Real and model'],['real','Real'],['three','Real, model, difference'],['d','Difference']],get:()=>mainPart,set:v=>{mainPart=v}}];
return {
 panels:output,controls,choose(id){if(find(id))picked=id},open,add,find,trace,data,get list(){return set.list},get result(){return result},
 record:()=>set.list.length?{list:set.list.map(s=>({...s,data:{id:s.data.id}}))}:undefined,
 validate:q=>R.validate(q,id=>pool.get(id)),
 restore(next){set=next;for(const s of set.list)pool.set(s.data.id,s.data);if(!find(picked))picked=null;told(false)},
 get horizons(){return horizons()},picks:(h,s=current())=>picksOf(s,h),
 full:text=>swap(text,d=>pool.get(d.id)||d),light:text=>swap(text,d=>({id:d.id}))
};
})();
window.studioSections=studioSections;

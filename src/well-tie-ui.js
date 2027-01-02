// Well tie window: a measured or modelled log, a seismic trace, a wavelet, and the match between them.
const studioWellTie=(()=>{
'use strict';
const box=$('wellTie'),fields={wtVelocity:'velocity',wtDensity:'density',wtShear:'shear',wtGamma:'gamma'};
let chosen=false,stale=true,file=null,raw=null,log=null,name='',segy=null,trace=null,wave=null,out=null,pairs=[],pending=null,picking=false,active=null,record=null,view=null,cursor=null,timer=0,job=0;
const say=(text,bad=false)=>{$('wtStatus').textContent=text;$('wtStatus').classList.toggle('wtBad',bad)},blank=id=>$(id).value.trim()==='',fmt=(v,d=1)=>Number.isFinite(v)?v.toFixed(d):'–';
const model=()=>D&&!busy&&!liveDirty?D:null;

/* Log */
async function loadLAS(f){
 if(f.size>60e6)throw Error('Use a LAS file under 60 MB.');file=wellTie.las(await f.text());
 for(const [id,kind] of Object.entries(fields)){const s=$(id);s.replaceChildren(...(kind==='velocity'?[]:[new Option('None','-1')]),...file.curves.map((c,i)=>new Option(c.name+(c.unit?' ('+c.unit+')':''),i)).slice(1));s.value=wellTie.guess(file.curves,kind);if(s.selectedIndex<0)s.selectedIndex=0;s.disabled=false}
 name=(file.well.WELL?.value||f.name.replace(/\.[^.]*$/,'')).slice(0,40);pairs=[];$('wtShift').value=0;release();read();
}
function read(){
 const at=id=>{const i=Number($(id).value);return i>=0?wellTie.convert(file.curves[i],fields[id]):null},velocity=at('wtVelocity');
 raw={depth:wellTie.convert(file.curves[wellTie.guess(file.curves,'depth')],'depth'),velocity,density:at('wtDensity'),shear:at('wtShear'),gamma:at('wtGamma')};
}
function useModel(){
 const m=window.studioFrame.log();if(!m)throw Error('Generate a model first.');release();file=null;name=m.name;pairs=[];$('wtShift').value=0;
 const water=m.vp.findIndex(v=>v>1500.5),k=Math.max(0,water);raw={depth:m.z.slice(k),velocity:m.vp.slice(k),density:m.rho.slice(k),shear:m.vs.slice(k)};
 for(const id of Object.keys(fields)){$(id).replaceChildren(new Option(id==='wtGamma'?'None':'Earth model','0'));$(id).disabled=true}
}
// A well of the project brings its log on the vertical depth scale, its checkshots, its position and its last tie.
function release(){if(!active)return;active=null;$('wtWell').value='';for(const id of ['wtKB','wtShots'])$(id).disabled=false;$('wtKB').value=0;$('wtShots').value='';$('wtStart').value='';$('wtPhase').value=0}
function listWells(){$('wtWell').replaceChildren(new Option('None',''),...studioWells.list.filter(w=>w.log?.velocity).map(w=>new Option(w.name,w.id)));$('wtWell').value=active||''}
function useWell(id){
 const w=studioWells.find(id);if(!w?.log?.velocity)throw Error('This well has no velocity log.');file=null;active=id;record=w;name=w.name;raw=studioWells.vertical(w);
 const k=studioWells.relation({...w,tie:null});$('wtKB').value=w.kb;$('wtShots').value=k.z.map((z,i)=>z.toFixed(3)+' '+k.t[i]).join('\n');for(const n of ['wtKB','wtShots'])$(n).disabled=true;
 pairs=(w.tie?.pairs||[]).map(p=>[...p]);$('wtShift').value=w.tie?.shift??0;$('wtPhase').value=w.tie?.phase??0;$('wtStart').value=w.tie?.start??'';
 for(const n of Object.keys(fields)){$(n).replaceChildren(new Option(w.log[fields[n]]?'Well log':'None','0'));$(n).disabled=true}
 if(D&&$('wtSource').value!=='file')centre();$('wtWell').value=id;
}
// Middle of the logged interval, as inline and crossline.
function centre(){const c=D.c,w=studioWells.find(active),z=studioWells.curves(w).depth,b=studioWells.bin(studioWells.spot(w,(z[0]+z.at(-1))/2,c),c);$('wtIL').value=c.il+b.y*c.step;$('wtXL').value=c.xl+b.x*c.step}
// Trace position against time, relative to the middle of the log, so that a deviated well reads the traces it passes.
function track(c){
 const w=active&&studioWells.find(active);if(!w||!w.survey.length)return null;const z=studioWells.curves(w).depth,mid=studioWells.spot(w,(z[0]+z.at(-1))/2,c),o=studioWells.bin(mid,c),plain={...w,tie:null},rows=[];
 for(let i=0;i<=240;i++){const p=studioWells.spot(w,z[0]+(z.at(-1)-z[0])*i/240,c),t=studioWells.twt(plain,p,c);if(!rows.length||t>rows.at(-1).t)rows.push({t,x:p.u/c.dx-o.x,y:p.v/c.dy-o.y})}
 const t=rows.map(r=>r.t),x=rows.map(r=>r.x),y=rows.map(r=>r.y);return rows.length<2||Math.max(...x.map(Math.abs),...(c.ny>1?y.map(Math.abs):[0]))<.5?null:{at:q=>[wellTie.lerp(t,x,q),wellTie.lerp(t,y,q)]};
}
// Beds that dip give every point of a deviated well its own vertical time. Without checkshots the earth model supplies it.
function pathTimes(c){
 const w=active&&studioWells.find(active);if(!w||!w.survey.length||w.shots.length)return [];const a=studioWells.curves(w).depth,plain={...w,tie:null},rows=[];
 for(let i=0;i<=80;i++){const p=studioWells.spot(w,a[0]+(a.at(-1)-a[0])*i/80,c),t=studioWells.twt(plain,p,c),q=rows.at(-1);if(!q||p.z>q[0]+.01&&t>q[1]+.01)rows.push([p.z,t])}return rows;
}
function condition(){
 log=raw?wellTie.condition(raw,{elevation:num('wtKB')||0,spike:num('wtSpike')||0}):null;if(!log){$('wtLogNote').textContent='';return}
 $('wtLogNote').textContent=name+', '+fmt(log.z[0],0)+'–'+fmt(log.z.at(-1),0)+' m, '+log.z.length+' samples.'+(log.estimated?' Density estimated from velocity (Gardner) at '+log.estimated+' samples.':'')+(log.spikes?' '+log.spikes+' spikes replaced.':'')+(log.dropped?' '+log.dropped+' samples without usable velocity left out.':'');
 window.studioFrame.overlay((file||active)&&$('wtOverlay').checked?{...log,name}:null);
}

/* Two-way time of the earth model, used for depth seismic and for the time at the log top. */
function modelTime(c,x,y){const column=c.importGrid?{x,y}:earthColumn(c,x,y),step=Math.min(5,c.dz>0?c.dz:5),n=Math.ceil(c.maxDepth/step)+1,z=new Float64Array(n),t=new Float64Array(n);for(let j=1;j<n;j++){z[j]=j*step;t[j]=t[j-1]+2000*step/earthProperty('velocity',c,column,(j-.5)*step)}return {z,t}}
const cubic=(a,o,n,s)=>{const j=Math.floor(s),v=s-j;if(j<0||j>=n-1)return 0;const p=a[o+Math.max(0,j-1)],q=a[o+j],r=a[o+j+1],w=a[o+Math.min(n-1,j+2)];return q+.5*v*(r-p+v*(2*p-5*q+4*r-w+v*(3*(q-r)+w-p)))};
const DT=2;
function position(){const c=D.c,clampTo=(v,n)=>Math.max(0,Math.min(n-1,v));return {x:clampTo(Math.round((num('wtXL')-c.xl)/c.step),c.nx),y:clampTo(Math.round((num('wtIL')-c.il)/c.step),c.ny)}}
function modelTrace(run){
 const {c,arr}=run.data,{x,y}=position(),k=c.nout||1,near=[];
 const path=track(c),column=(i,y)=>{const o=(y*c.nx+i)*k*c.ns;if(c.domain==='Time')return Float64Array.from(arr.subarray(o,o+c.ns));
  const m=modelTime(c,i,y),n=Math.floor(m.t.at(-1)/DT)+1;let p=0;return Float64Array.from({length:n},(_,j)=>{while(p<m.t.length-2&&m.t[p+1]<j*DT)p++;const z=m.z[p]+(m.z[p+1]-m.z[p])*(j*DT-m.t[p])/(m.t[p+1]-m.t[p]);return cubic(arr,o,c.ns,z/c.dz)})};
 if(!path)for(let i=x-4;i<=x+4;i++){if(i>=0&&i<c.nx)near.push({at:i-x,a:column(i,y)})}
 else{
  // Each sample comes from the trace the well passes at that time.
  const step=c.domain==='Time'?c.dt:DT,held=new Map(),get=(i,j)=>{const k=j*c.nx+i;let a=held.get(k);if(!a)held.set(k,a=column(i,j));return a},limit=(v,n)=>Math.max(0,Math.min(n-1,Math.round(v)));
  const places=Array.from({length:Math.max(...[0,1].map(k=>get(limit(x+path.at(k*1e9)[0],c.nx),limit(y+path.at(k*1e9)[1],c.ny)).length))},(_,j)=>path.at(j*step)),size=new Set(places.map(([a,b])=>limit(y+b,c.ny)*c.nx+limit(x+a,c.nx)));
  if((size.size+9)*c.ns*8>4e8)throw Error('The well passes too many traces for this memory. Use a coarser survey.');
  for(let i=-4;i<=4;i++){const a=Float64Array.from(places,([u,v],j)=>get(limit(x+u+i,c.nx),limit(y+v,c.ny))[j]??0);near.push({at:i,a})}
 }
 return {near,dt:c.domain==='Time'?c.dt:DT,note:run.label+' at '+Math.round(x*c.dx)+' m along the line.'+(path?' The trace follows the deviated path.':'')+(c.domain==='Depth'?' Depth converted to time with the model velocity.':'')};
}
async function fileTrace(){
 const {survey,layout}=segy;let index=Math.max(0,Math.min(layout.count-1,(num('wtXL')||1)-1)),order;
 if(survey){const {axes}=survey,il=num('wtIL'),xl=num('wtXL');index=-1;for(let i=0;i<layout.count&&index<0;i++)if(axes[0][i]===il&&axes[1][i]===xl)index=i;if(index<0)throw Error('No trace at inline '+il+', crossline '+xl+'.');const ids=[];for(let i=0;i<layout.count;i++)if(axes[0][i]===il)ids.push(i);ids.sort((a,b)=>axes[1][a]-axes[1][b]);order=ids;index=ids.indexOf(index)}
 const total=order?order.length:layout.count,near=[];let main=null;
 for(let i=Math.max(0,index-4);i<=Math.min(total-1,index+4);i++){const g=await fieldData.segy(segy.file,order?order[i]:i,false),lead=Math.round(g.delay/g.step);if(lead<0)throw Error('Negative recording delays are not supported.');const a=new Float64Array(g.arr.length+lead);a.set(g.arr,lead);near.push({at:i-index,a});if(i===index)main=g}
 return {near,dt:main.step,note:segy.file.name+', trace '+((order?order[index]:index)+1)+' of '+layout.count+', '+main.step+' ms samples.'};
}
function pickSources(){
 const s=$('wtSource'),was=s.value,runs=model()?studioLabSources.runs():[];s.replaceChildren(...runs.map(r=>new Option(r.label+' (synthetic)',r.id)),...(D?studioSections.list.filter(s=>s.domain==='Time'):[]).map(s=>new Option(s.name+' (real)','real:'+s.id)),...(segy?[new Option(segy.file.name,'file')]:[]),new Option('SEG-Y file…','segy'),new Option('Synthetic only','none'));
 s.value=chosen?was:'';if(s.selectedIndex<0)s.value=runs.some(r=>r.id==='original')?'original':'none';
}
function coordinates(reset){
 const from=$('wtSource').value,isFile=from==='file',lines=!isFile||segy.survey;$('wtILName').textContent='Inline';$('wtXLName').textContent=lines?'Crossline':'Trace number';$('wtIL').disabled=from==='none'||!lines;$('wtXL').disabled=from==='none';
 if(!reset)return;if(isFile){if(segy.survey){const m=segy.survey.h.count>>1;$('wtIL').value=segy.survey.axes[0][m];$('wtXL').value=segy.survey.axes[1][m]}else $('wtXL').value=1}else if(D){const c=D.c;$('wtIL').value=c.il+Math.min(c.ny-1,Math.max(0,num('iy')))*c.step;$('wtXL').value=c.xl+Math.round(window.studioFrame.fraction()*(c.nx-1))*c.step}
}
async function readSeismic(){
 const id=$('wtSource').value,me=++job;trace=null;$('wtSeisNote').textContent='';if(id==='none')return;
 let got;if(id==='file')got=await fileTrace();else if(id.startsWith('real:')){const p=position();got=studioSections.trace(id.slice(5),p.x,p.y)}else{const run=studioLabSources.runs().find(r=>r.id===id);if(!run)throw Error('Generate the model to read its seismic.');got=modelTrace(run)}
 if(me!==job)return false;const reach=Number($('wtAverage').value),sign=Number($('wtPolarity').value),use=got.near.filter(t=>Math.abs(t.at)<=reach),n=Math.min(...got.near.map(t=>t.a.length));
 const a=new Float64Array(n);for(const t of use)for(let j=0;j<n;j++)a[j]+=sign*t.a[j]/use.length;let peak=0;for(const v of a)peak=Math.max(peak,Math.abs(v));if(!peak)throw Error('The seismic trace contains only zeros.');
 trace={a,dt:got.dt,near:got.near.map(t=>({at:t.at,a:t.a.map(v=>v*sign)})),peak};$('wtSeisNote').textContent=got.note;
}

/* Tie */
function wavelet(dt,again){
 const kind=$('wtWave').value,half=Math.max(4,Math.round(num('wtLength')/2/dt)),key=[kind,dt,half,kind==='ricker'?num('wtFreq'):'',kind==='settings'?JSON.stringify(wavePreviewConfig()?.c):''].join();
 if(wave&&wave.key===key&&!again&&(kind!=='least'&&kind!=='statistical'||wave.trace===trace))return wave;
 let w,note='';
 if(kind==='ricker'){if(num('wtFreq')*dt>400)throw Error('Lower the Ricker frequency for this sample interval.');w=wellTie.ricker(num('wtFreq'),dt,half)}
 else if(kind==='settings'){const q=wavePreviewConfig();if(!q)throw Error('Check the wavelet settings.');w=Float64Array.from({length:2*half+1},(_,i)=>waveValue(q.c,(i-half)*dt/1000))}
 else{if(!trace)throw Error('This wavelet needs a seismic trace.');const {from,to}=out.window;
  if(kind==='statistical')w=wellTie.statistical(trace.near.map(t=>t.a),from,to,half);else{w=wellTie.deterministic(out.rc,trace.a,from,to,half);note=(2*half+1)+' unknowns, '+(to-from+1)+' samples'}}
 const peak=w.reduce((m,v)=>Math.max(m,Math.abs(v)),0);if(!peak)throw Error('The wavelet is zero.');return {key,w:w.map(v=>v/peak),half,dt,note,trace};
}
function compute(again=false){
 if(!log){out=null;return}
 const dt=trace?.dt||DT,top=log.z[0];let shots=wellTie.checkshots($('wtShots').value),start=num('wtStart'),guess='';
 if(!shots.length&&D&&blank('wtStart')&&!['file','none'].includes($('wtSource').value)){shots=pathTimes(D.c).filter(r=>r[0]>=log.z[0]-.02&&r[0]<=log.z.at(-1));if(shots.length)guess=' Times follow the earth model along the deviated path. Checkshots replace them.'}
 if(blank('wtStart')){if(shots.length)start=shots.length>1&&top>=shots[0][0]?wellTie.lerp(shots.map(s=>s[0]),shots.map(s=>s[1]),top):shots[0][1]-2000*(shots[0][0]-top)/log.vp[0];else if(D){const w=active&&studioWells.find(active);const p=w?studioWells.bin(studioWells.spot(w,studioWells.curves(w).depth[0]),D.c):$('wtSource').value==='file'||$('wtSource').value==='none'?{x:Math.round(window.studioFrame.fraction()*(D.c.nx-1)),y:0}:position(),m=modelTime(D.c,p.x,p.y);start=top<=m.z.at(-1)?wellTie.lerp(m.z,m.t,top):m.t.at(-1)+2000*(top-m.z.at(-1))/log.vp[0];guess=' Time at the log top comes from the earth model.'}else start=2000*top/2000}
 const {t:sonic,drift}=wellTie.timeDepth(log,Math.max(0,start),shots),tied=wellTie.warp(sonic,pairs),shift=num('wtShift')||0,t=tied.map(v=>v+shift);if(t[0]<0)throw Error('The shift moves the log above time zero.');
 const n=trace?trace.a.length:Math.ceil(t.at(-1)/dt)+Math.ceil(200/dt),r=wellTie.reflectivity(log,t,dt,n),pick=(id,d)=>blank(id)?d:Math.max(0,Math.min(n-1,Math.round(num(id)/dt))),window_={from:pick('wtFrom',r.from),to:pick('wtTo',r.to)};
 if(window_.to-window_.from<16)throw Error(r.to-r.from<16?'The log does not overlap the seismic in time. Check the time at the log top.':'Choose a longer tie window.');
 out={...r,window:window_,t,sonic,tied,dt,n,drift,guess};wave=wavelet(dt,again);const w=wellTie.rotate(wave.w,num('wtPhase')||0),synthetic=wellTie.convolve(r.rc,w);Object.assign(out,{w,synthetic});
 if(trace){
  const {from,to}=window_,reach=Math.min(Math.round((num('wtRange')||60)/dt),(to-from)>>1),lags=Float64Array.from({length:2*reach+1},(_,i)=>wellTie.correlate(synthetic,trace.a,from,to,i-reach));let best=0;lags.forEach((v,i)=>{if(v>lags[best])best=i});
  Object.assign(out,{lags,reach,r:lags[reach],best:{lag:(best-reach)*dt,r:lags[best]},match:wellTie.predictability(synthetic,trace.a,from,to)});
 }
}
function facts(){
 const list=[];if(out){if(trace)list.push(['Correlation',fmt(out.r,3)],['Best at shift',(out.best.lag>0?'+':'')+fmt(out.best.lag,out.dt<1?2:0)+' ms, '+fmt(out.best.r,3)],['Energy explained',fmt(100*out.match.share,0)+'%']);list.push(['Shift',fmt(num('wtShift')||0,1)+' ms'],['Phase',fmt(num('wtPhase')||0,0)+'°'],['Window',Math.round(out.window.from*out.dt)+'–'+Math.round(out.window.to*out.dt)+' ms'])}
 $('wtFacts').replaceChildren(...list.map(([a,b])=>{const d=document.createElement('div'),v=document.createElement('b');v.textContent=b;d.append(a,v);return d}));
 $('wtTieNote').textContent=(picking?pending===null?'Click an event on the synthetic.':'Now click the same event on the seismic.':pairs.length?pairs.length+(pairs.length===1?' tie point.':' tie points.'):'')+(out?.drift.length?' Largest checkshot drift '+fmt(Math.max(...out.drift.map(d=>Math.abs(d[1]))),1)+' ms.':'');
 for(const id of ['wtFind','wtFindPhase','wtTiePoint','wtSaveCSV'])$(id).disabled=!out||!trace;for(const id of ['wtBuild','wtSaveTD','wtSaveWave'])$(id).disabled=!out;$('wtClear').disabled=!pairs.length;$('wtStore').disabled=!out||!active;$('wtKeep').disabled=!file||!raw;$('wtFreq').disabled=$('wtWave').value!=='ricker';$('wtExtract').disabled=!['least','statistical'].includes($('wtWave').value);
}
// Several edits can share one update, so a needed trace reload is remembered. An edit made while a trace is read asks for the next one.
async function update({seismic=false,again=false}={}){
 clearTimeout(timer);if(seismic)stale=true;if(!box.open)return;
 try{condition();if(stale){stale=false;const mine=job+1;let read;try{read=await readSeismic()}catch(e){if(job!==mine)return;stale=true;throw e}if(read===false)return}if(!box.open)return;compute(again);say(!log?'Load a LAS file, or use the earth model at the well.':!trace?'Choose a seismic trace to measure the tie.'+out.guess:(wave.note?'Least-squares wavelet: '+wave.note+'. A long wavelet can fit noise. ':'')+out.guess.trim())}
 catch(e){out=null;say(e.message,true)}
 facts();draw();document.dispatchEvent(new Event('studio-spectrum'));
}

/* Drawing */
const limits=()=>{if(view)return view;const a=out.window.from*out.dt,b=out.window.to*out.dt,m=Math.max(30,(b-a)*.05);return [Math.max(0,a-m),Math.min((out.n-1)*out.dt,b+m)]};
let areas=[];
const look=studioLook(()=>draw(),{palette:false});studioDisplays.add('#wtTracks',{name:'Well tie',fields:look.fields});
function draw(){
 const cv=$('wtTracks'),{ctx:g,w,h}=studioPlotCanvas(cv),css=getComputedStyle(document.documentElement),c=k=>css.getPropertyValue(k).trim(),ink=c('--text'),soft=c('--muted'),line=c('--line'),font=css.getPropertyValue('--font'),colors=studioSeries();
 g.clearRect(0,0,w,h);g.fillStyle=c('--panel');g.fillRect(0,0,w,h);areas=[];
 if(!out){for(const id of ['wtWavePlot','wtLagPlot']){const p=studioPlotCanvas($(id));p.ctx.clearRect(0,0,p.w,p.h)}g.fillStyle=soft;g.font='11.5px '+font;g.textAlign='center';g.fillText(log?'':'No log loaded',w/2,h/2);return}
 const [t0,t1]=limits(),T=40,B=h-8,Y=t=>T+(t-t0)/(t1-t0)*(B-T),L=92,gap=6,tracks=[['Vp',1.1],['Density',.8],['Impedance',.9],['Reflectivity',.8],['Synthetic',1],...(trace?[['Seismic',1.8],['Overlay',1.1]]:[])].filter(q=>w>620||!['Vp','Density','Reflectivity'].includes(q[0])),names=tracks.map(q=>q[0]),share=tracks.map(q=>q[1]),sum=share.reduce((a,b)=>a+b),W=w-L-8-gap*(names.length-1);let x=L;
 g.font='10.5px '+font;g.textAlign='right';g.fillStyle=soft;g.fillText('TWT',42,T-14);g.fillText('(ms)',42,T-3);g.fillText('Depth',84,T-14);g.fillText('(m)',84,T-3);const ticks=studioTicks(t0,t1,Math.max(3,Math.round((B-T)/44)));
 for(const t of ticks){const y=Y(t);g.fillText(String(t),42,y+4);if(t>=out.t[0]&&t<=out.t.at(-1))g.fillText(String(Math.round(wellTie.lerp(out.t,log.z,t))),84,y+4)}
 const range=a=>{let lo=Infinity,hi=-Infinity;for(let i=0;i<a.length;i++)if(out.t[i]>=t0&&out.t[i]<=t1&&Number.isFinite(a[i])){lo=Math.min(lo,a[i]);hi=Math.max(hi,a[i])}if(!(hi>lo)){lo=(lo||0)-1;hi=lo+2}const m=(hi-lo)*.05;return [lo-m,hi+m]};
 names.forEach((key,n)=>{
  const width=share[n]/sum*W,left=x,mid=x+width/2;x+=width+gap;areas.push({key,left,right:left+width});
  g.strokeStyle=line;g.lineWidth=1;for(const t of ticks){const y=Math.round(Y(t))+.5;g.beginPath();g.moveTo(left,y);g.lineTo(left+width,y);g.stroke()}
  g.strokeRect(left+.5,T+.5,width-1,B-T-1);g.textAlign='center';g.fillStyle=ink;g.font='600 11px '+font;g.fillText(key,mid,14);g.font='10.5px '+font;g.fillStyle=soft;
  g.save();const clip=()=>{g.beginPath();g.rect(left+1,T+1,width-2,B-T-2);g.clip()};
  const curve=(a,lo,hi,color)=>{g.beginPath();let on=false;const X=v=>left+(v-lo)/(hi-lo)*width;for(let i=0;i<a.length-1;i++){if(out.t[i+1]<t0||out.t[i]>t1)continue;if(!Number.isFinite(a[i])){on=false;continue}g[on?'lineTo':'moveTo'](X(a[i]),Y(out.t[i]));g.lineTo(X(a[i]),Y(out.t[i+1]));on=true}g.strokeStyle=color;g.lineWidth=1.2;g.stroke()};
  const wiggle=(a,at,scale,color)=>{const j0=Math.max(0,Math.floor(t0/out.dt)-1),j1=Math.min(a.length-1,Math.ceil(t1/out.dt)+1);for(const side of [1,0]){g.beginPath();g.moveTo(at,Y(j0*out.dt));for(let j=j0;j<=j1;j++){const v=a[j]*scale*look.scale;g.lineTo(at+(side?Math.max(0,v):v),Y(j*out.dt))}if(side){g.lineTo(at,Y(j1*out.dt));g.fillStyle=color+'66';g.fill()}else{g.strokeStyle=color;g.lineWidth=1.1;g.stroke()}}};
  const n3=['Vp','Density','Impedance'].indexOf(key);if(n3>=0){const a=n3===0?log.vp:n3===1?log.rho:log.vp.map((v,i)=>v*log.rho[i]/1000),[lo,hi]=range(a);g.textAlign='left';g.fillText(String(Number(lo.toPrecision(3))),left,T-4);g.textAlign='right';g.fillText(String(Number(hi.toPrecision(3))),left+width,T-4);g.textAlign='center';g.fillText(['m/s','g/cm³','MRayl'][n3],mid,T-14);clip();curve(a,lo,hi,colors[n3])}
  else if(key==='Reflectivity'){let m=0;for(let j=out.window.from;j<=out.window.to;j++)m=Math.max(m,Math.abs(out.rc[j]));g.fillText('±'+m.toFixed(2),mid,T-4);clip();g.strokeStyle=ink;g.lineWidth=1;g.beginPath();g.moveTo(mid,T);g.lineTo(mid,B);for(let j=0;j<out.n;j++)if(out.rc[j]&&j*out.dt>=t0&&j*out.dt<=t1){g.moveTo(mid,Y(j*out.dt));g.lineTo(mid+out.rc[j]/(m||1)*width/2,Y(j*out.dt))}g.stroke()}
  else{
   const top=a=>{let m=0;for(let j=out.window.from;j<=out.window.to;j++)m=Math.max(m,Math.abs(a[j]||0));return m||1};clip();
   if(key==='Synthetic'){const k=trace?3:5,step=width/(k+1);for(let i=1;i<=k;i++)wiggle(out.synthetic,left+i*step,step*1.1/top(out.synthetic),colors[1])}
   else if(key==='Seismic'){const near=trace.near,step=width/(near.length+1);near.forEach((q,i)=>wiggle(q.a,left+(i+1)*step,step*1.1/trace.peak,q.at?ink:colors[2]))}
   else{const m=width/2*.92;wiggle(trace.a,mid,m/top(trace.a),colors[2]);const j0=Math.max(0,Math.floor(t0/out.dt)-1);g.beginPath();for(let j=j0;j<Math.min(out.n,Math.ceil(t1/out.dt)+2);j++)g.lineTo(mid+out.synthetic[j]*look.scale*m/top(out.synthetic),Y(j*out.dt));g.strokeStyle=colors[1];g.lineWidth=1.8;g.stroke()}
  }
  g.restore();
 });
 const right=x-gap,bar=(t,color,dash=[])=>{if(t<t0||t>t1)return;g.strokeStyle=color;g.lineWidth=1.3;g.setLineDash(dash);g.beginPath();g.moveTo(L,Y(t));g.lineTo(right,Y(t));g.stroke();g.setLineDash([])};
 bar(out.window.from*out.dt,soft,[4,4]);bar(out.window.to*out.dt,soft,[4,4]);for(const [,b] of pairs)bar(b+(num('wtShift')||0),colors[3]);if(pending!==null)bar(pending,colors[3],[2,3]);if(cursor!==null)bar(cursor,soft);
 const from=-wave.half*out.dt;let wm=1;for(const v of out.w)wm=Math.max(wm,Math.abs(v));studioLinePlot($('wtWavePlot'),{series:[{y:out.w,x0:from,dx:out.dt,color:colors[0]}],x:[from,-from],y:[-wm*1.05,wm*1.05],title:'Wavelet',xlabel:'Time (ms)',zero:true});
 if(trace)studioLinePlot($('wtLagPlot'),{series:[{y:out.lags,x0:-out.reach*out.dt,dx:out.dt,color:colors[2]}],x:[-out.reach*out.dt,out.reach*out.dt],y:[-1,1],yticks:[-1,-.5,0,.5,1],title:'Correlation',xlabel:'Extra shift (ms)',zero:true});else{const p=studioPlotCanvas($('wtLagPlot'));p.ctx.clearRect(0,0,p.w,p.h)}
}
const cv=$('wtTracks'),timeAt=e=>{const p=studioPlotPointer(cv,e),{h}=studioPlotSizes.get(cv),[a,b]=limits();return {x:p.x,t:a+(p.y-40)/(h-48)*(b-a),track:areas.find(q=>p.x>=q.left&&p.x<=q.right)?.key}};
cv.addEventListener('pointermove',e=>{if(!out)return;const {t}=timeAt(e),[a,b]=limits();cursor=t>=a&&t<=b?t:null;const j=Math.round(t/out.dt),inLog=t>=out.t[0]&&t<=out.t.at(-1);$('wtRead').textContent=cursor===null?'':Math.round(t)+' ms'+(inLog?' / '+fmt(wellTie.lerp(out.t,log.z,t),1)+' m / Vp '+fmt(wellTie.lerp(out.t,log.vp,t),0)+' m/s / density '+fmt(wellTie.lerp(out.t,log.rho,t),3)+' g/cm³':'')+(trace?' / synthetic '+(out.synthetic[j]||0).toPrecision(3)+' / seismic '+(trace.a[j]||0).toPrecision(3):'');draw()});
cv.addEventListener('pointerleave',()=>{cursor=null;$('wtRead').textContent='';if(out)draw()});
cv.addEventListener('wheel',e=>{if(!out)return;e.preventDefault();const {t}=timeAt(e),[a,b]=limits(),k=e.deltaY<0?.8:1.25,max=(out.n-1)*out.dt,span=Math.max(12*out.dt,Math.min(max,(b-a)*k)),lo=Math.max(0,Math.min(max-span,t-(t-a)/(b-a)*span));view=[lo,lo+span];draw()},{passive:false});
cv.addEventListener('dblclick',()=>{if(!picking){view=null;draw()}});
cv.addEventListener('click',e=>{
 if(!picking||!out)return;const {t,track}=timeAt(e);if(pending===null){if(track!=='Seismic'&&t>=out.t[0]&&t<=out.t.at(-1))pending=t}else{
  // Tie points are kept against the sonic time, before stretch and shift.
  const shift=num('wtShift')||0,source=wellTie.lerp(out.tied,out.sonic,pending-shift),next=[...pairs.filter(p=>Math.abs(p[0]-source)>out.dt),[source,t-shift]];try{wellTie.warp(out.sonic,next);pairs=next;pending=null;pick(false);update();return}catch(error){pending=null;say(error.message,true)}}
 facts();draw();
});
const pick=on=>{picking=on;pending=null;$('wtTiePoint').setAttribute('aria-pressed',on)};

/* Actions */
function find(phases){
 const {from,to}=out.window,reach=Math.round((num('wtRange')||60)/out.dt),base=wellTie.rotate(wave.w,phases?0:num('wtPhase')||0),best=wellTie.search(out.rc,base,trace.a,from,to,Math.min(reach,(to-from)>>1),phases);
 $('wtShift').value=Number(((num('wtShift')||0)+best.lag*out.dt).toFixed(3));if(phases)$('wtPhase').value=best.phase;update();
}
function build(){
 const c=D?.c,blocked=!c?'Generate a model first.':c.importGrid?'Remove the imported grid first.':c.regional||document.body.dataset.modelingWorkflow==='regional'?'Switch to Inspired models first.':geologyHistory.on(c)?'Remove the events in the geology builder first.':'';if(blocked)throw Error(blocked);
 const count=Math.round(num('wtLayers')),thin=num('wtThin');if(!(count>=2&&count<=200&&thin>=1))throw Error('Choose 2 to 200 layers, 1 m or thicker.');
 const water=num('water')||0,seabed=2000*water/1500,list=wellTie.blocks(log,out.t,count,thin).filter(b=>b.base>water+1);if(!list.length)throw Error('The log lies inside the water layer. Reduce the water depth.');
 const rows=list.map(b=>[Math.max(1,b.top-water),b.vp,b.rho,b.vs]),over=rows[0][0];let note='';
 if(over>1){let v=2000*over/(Math.max(out.t[0],wellTie.lerp(log.z,out.t,water))-seabed);if(!(v>=1400&&v<=6000)){v=list[0].vp;note=' The overburden uses the first log velocity because the time at the log top gives no realistic value.'}rows.unshift([1,v,Math.max(1.6,Math.min(2.8,.31*v**.25)),NaN])}
 const last=rows.at(-1);rows.push([list.at(-1).base-water,...last.slice(1)]);
 for(const r of rows){r[1]=Math.max(340,Math.min(12000,r[1]));if(!(r[3]>0))r[3]=r[1]/1.8;r[3]=Math.min(r[3],r[1]/1.17);r[0]=Math.round(r[0]*100)/100;r[1]=Math.round(r[1]*10)/10;r[2]=Math.round(r[2]*1e4)/1e4;r[3]=Math.round(r[3]*10)/10}
 const set=(id,v)=>{const n=$(id);if(n.type==='checkbox')n.checked=v;else n.value=v;for(const type of ['input','change'])n.dispatchEvent(new Event(type,{bubbles:true}))};
 if(val('layerShape'))set('layerShape','');if($('wtFlat').checked){set('structure','Flat layers');set('relief',0);set('fault',0);set('water',water)}else if(earthPresets[val('structure')]&&!$('overridePreset').checked)set('overridePreset',true);
 $('layers').replaceChildren();rows.forEach(row);refreshGeology();$('layers').rows[0].querySelector('input').dispatchEvent(new Event('change',{bubbles:true}));
 say(rows.length+' layers built from '+name+'.'+note);
}
const guard=fn=>async()=>{try{await fn()}catch(e){say(e.message,true)}};
$('wtLoad').onclick=()=>$('wtFile').click();$('wtFile').onchange=guard(async()=>{const f=$('wtFile').files[0];$('wtFile').value='';if(!f)return;await loadLAS(f);view=null;await update({seismic:!trace})});
$('wtModel').onclick=guard(async()=>{coordinates($('wtSource').value!=='file');useModel();view=null;await update({seismic:true})});
$('wtSegy').onchange=guard(async()=>{const f=$('wtSegy').files[0];$('wtSegy').value='';if(!f)return;say('Reading '+f.name+'…');const h=await fieldData.segy(f,0,false),count=Number(h.summary.split(' ')[0]);let survey=null;try{survey=await fieldData.survey(f)}catch{}segy={file:f,layout:{count},survey};chosen=true;pickSources();$('wtSource').value='file';coordinates(true);view=null;await update({seismic:true})});
$('wtSource').onchange=()=>{chosen=true;const v=$('wtSource').value;if(v==='segy'){$('wtSource').value=segy?'file':trace?'original':'none';$('wtSegy').click();return}coordinates(true);view=null;update({seismic:true})};
$('wtWell').onchange=guard(async()=>{const id=$('wtWell').value;if(id)useWell(id);else{release();raw=null;log=null;pairs=[];$('wtShift').value=0;for(const n of Object.keys(fields)){$(n).replaceChildren();$(n).disabled=false}window.studioFrame.overlay(null)}view=null;await update({seismic:true})});
$('wtKeep').onclick=guard(async()=>{const c=D?.c,source=$('wtSource').value,p=c&&source!=='file'&&source!=='none'?position():null,q=p&&geom(c,p.x,p.y,0),shots=wellTie.checkshots($('wtShots').value),kb=num('wtKB')||0,w=studioWells.add({name,kb,shots:shots.map(([z,t])=>[z+kb,t]).filter(r=>r[0]>=0),log:wellRecords.packLog(raw,name),...(q?{x:q.mx,y:q.my}:{})}),kept=[pairs,num('wtShift')||0,num('wtPhase')||0,$('wtStart').value];listWells();useWell(w.id);[pairs]=kept;$('wtShift').value=kept[1];$('wtPhase').value=kept[2];$('wtStart').value=kept[3];await update({seismic:true});say(w.name+' added to the project. Save the project to keep it.')});
$('wtStore').onclick=guard(()=>{
 const w=studioWells.find(active);if(!w)throw Error('This well is no longer in the project.');const n=log.z.length,k=Math.max(1,Math.ceil(n/500)),td=[];for(let i=0;i<n;i+=k)td.push([Number(log.z[i].toFixed(3)),Number(out.t[i].toFixed(4))]);if((n-1)%k)td.push([Number(log.z[n-1].toFixed(3)),Number(out.t[n-1].toFixed(4))]);
 studioWells.replace(w,{tie:{shift:num('wtShift')||0,phase:num('wtPhase')||0,start:blank('wtStart')?null:num('wtStart'),pairs:pairs.map(p=>[...p]),td,r:trace?Number(out.r.toFixed(4)):null}});say('Tie saved to '+w.name+'. Its path and tops on time sections now use it.');
});
$('wtFind').onclick=guard(()=>find(false));$('wtFindPhase').onclick=guard(()=>find(true));$('wtExtract').onclick=()=>update({again:true});$('wtBuild').onclick=guard(build);
$('wtTiePoint').onclick=()=>{pick(!picking);facts();draw()};$('wtClear').onclick=()=>{pairs=[];update()};$('wtClose').onclick=()=>box.close();
$('wtSaveTD').onclick=()=>download('time-depth.csv',[['depth_m,twt_ms',...Array.from(log.z,(z,i)=>z.toFixed(3)+','+out.t[i].toFixed(3))].join('\n')+'\n'],'text/csv');
$('wtSaveWave').onclick=()=>download('wavelet.csv',[['time_ms,amplitude',...Array.from(out.w,(v,i)=>((i-wave.half)*out.dt).toFixed(3)+','+v.toPrecision(7))].join('\n')+'\n'],'text/csv');
$('wtSaveCSV').onclick=()=>{const lines=['twt_ms,depth_m,impedance_mrayl,reflectivity,synthetic,synthetic_scaled,seismic'];for(let j=out.window.from;j<=out.window.to;j++){const t=j*out.dt;lines.push([t,t>=out.t[0]&&t<=out.t.at(-1)?wellTie.lerp(out.t,log.z,t).toFixed(2):'',Number.isFinite(out.ai[j])?out.ai[j].toFixed(4):'',out.rc[j].toPrecision(6),out.synthetic[j].toPrecision(6),(out.synthetic[j]*out.match.scale).toPrecision(6),trace.a[j].toPrecision(6)].join(','))}download('well-tie.csv',[lines.join('\n')+'\n'],'text/csv')};
box.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'&&picking){e.preventDefault();pick(false);facts();draw()}});
for(const type of ['input','change'])box.addEventListener(type,e=>{
 e.stopPropagation();const id=e.target.id;if(e.target.type==='file'||id==='wtSource'||id==='wtWell'||id==='wtLayers'||id==='wtThin'||id==='wtFlat')return;clearTimeout(timer);
 if(id in fields&&file&&type==='change')try{read()}catch(error){say(error.message,true);return}
 if(['wtIL','wtXL','wtAverage','wtPolarity'].includes(id))stale=true;timer=setTimeout(()=>update(),type==='input'&&e.target.type!=='checkbox'?300:0);
});
box.addEventListener('close',()=>{clearTimeout(timer);job++;pick(false)});
new ResizeObserver(()=>{if(box.open)draw()}).observe(cv);
document.addEventListener('seismodel-generated',()=>{if(!box.open)return;pickSources();if($('wtSource').value!=='file')update({seismic:true})});
new MutationObserver(()=>{if(box.open)draw()}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
studioSpectrum.register('wellTie',()=>{if(!out)return [];const {from,to}=out.window,cut=a=>a.slice(from,to+1),one=(name,data,more={})=>({name,data,w:1,h:data.length,step:out.dt,...more});return [...(trace?[one('Seismic at the well',cut(trace.a))]:[]),one('Tie synthetic',cut(out.synthetic)),one('Tie wavelet',out.w,{zero:wave.half*out.dt}),one('Well reflectivity',cut(out.rc))]});
function open(well){
 if(!box.open)box.showModal();pickSources();coordinates(blank('wtXL'));if(active&&!studioWells.find(active)?.log?.velocity){release();raw=null;pairs=[]}
 const id=typeof well==='string'?well:active;listWells();const now=id&&studioWells.find(id),kept=now&&id===active&&record&&['log','survey','kb','shots'].every(k=>record[k]===now[k]);if(id&&!kept)try{useWell(id);view=null}catch(e){say(e.message,true)}
 if(!raw&&model())try{useModel()}catch{}
 return update({seismic:true});
}
document.addEventListener('studio-wells',()=>{if(box.open)listWells()});
return {open,modelTime,get state(){return {out,log,trace,pairs,wave,active}}};
})();
window.studioWellTie=studioWellTie;

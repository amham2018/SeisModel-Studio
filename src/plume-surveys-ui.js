/* CO2 monitoring: a baseline and four later surveys over the storage site, on one line and as maps. */
const studioPlume=(()=>{
'use strict';
const K=studioKit,F=K.field,P=plumeSurveys,E=earthModels,look=studioLook(()=>W.redraw(),{name:'Palette'}),CO2=E.rocks.indexOf('CO2 sand'),dt=.002;let run=null,job=0,view=[];
const W=K.dialog({id:'plumeWindow',title:'CO₂ monitoring',tabs:[['line','Before and after'],['grow','Growth'],['map','From above'],['seen','What is seen']],
 view:F.slide('pmAt','Survey',{min:1,max:4,value:4}),
 side:F.head('Storage site')+F.grid(F.number('pmSeed','Model number',1,{min:1,max:99999,step:1}),F.number('pmStructure','Relief (%)',100,{min:20,max:160}),F.number('pmPorosity','Porosity (%)',35,{min:5,max:45}),F.number('pmSat','CO₂ in the pores (%)',65,{min:5,max:95}),F.number('pmDensity','CO₂ density (kg/m³)',650,{min:200,max:950}),F.number('pmRate','Injected (Mt/year)',1,{min:.01,max:50}))+
  F.head('Surveys')+F.grid(F.text('pmSizes','Plume sizes (%)','4, 10, 20, 40',{wide:true,max:40}),F.number('pmFreq','Peak frequency (Hz)',35,{min:8,max:120}),F.number('pmNoise','Noise (% of the image)',20,{min:0,max:200,hint:'Different in every survey'}),F.number('pmMove','Position error (m)',5,{min:0,max:100,hint:'Shift along the line between two surveys'}))+
  F.button('pmRun','Shoot the surveys',{main:true})+F.note('pmNote')+'<p>The plume has a prescribed shape that grows with its size. Its flow is not calculated. For flow, use Reservoir, 4D. Thickness and delay in the table are values that 95 % of the plume stays below.</p>',
 main:'<div data-in="line" class="skPair skRow" style="grid-template-columns:repeat(3,minmax(0,1fr))">'+F.plot('pmBase','Baseline survey')+F.plot('pmLater','Later survey')+F.plot('pmDiff','Difference')+'</div><div data-in="grow" class="skPair skRow">'+[1,2,3,4].map(i=>F.plot('pmGrow'+i,'Difference of survey '+i)).join('')+'</div><div data-in="map" class="skPair skRow">'+F.plot('pmThick','CO₂ thickness')+F.plot('pmChange','Change in the seismic')+'</div><div data-in="seen" class="skPair skRow">'+F.plot('pmCurve','Along the line')+F.plot('pmScatter','Thickness against change')+'</div><div data-in="seen" id="pmTable" style="flex:none;max-height:190px;overflow:auto"></div>',
 foot:F.button('pmCsv','Save table')+F.button('pmSegy','Save SEG-Y',{hint:'All surveys of the line'})+F.button('pmUse','Open this plume as the model')});
const read=()=>{const sizes=$('pmSizes').value.split(/[,;\s]+/).filter(Boolean).map(Number);if(!sizes.length||sizes.length>4||sizes.some(v=>!(v>=1&&v<=150)))throw Error('Give one to four plume sizes between 1 and 150 %.');sizes.sort((a,b)=>a-b);return {seed:K.read('pmSeed'),structure:K.read('pmStructure')/100,porosity:K.read('pmPorosity')/100,saturation:K.read('pmSat')/100,density:K.read('pmDensity'),rate:K.read('pmRate'),sizes,freq:K.read('pmFreq'),noise:K.read('pmNoise')/100,move:K.read('pmMove')}};
const idOf=(o,size)=>E.idOf('co2-store',{seed:o.seed,structure:o.structure,gas:size/100}),mid=E.W/2;
async function start(){
 const o=read(),me=++job,box={x:3000,wide:6000,n:61},area={size:[61,61,100,100,4],x:box.x,y0:mid-3000},line={size:[481,1,box.wide/480,25,4],x:box.x,y:mid},total=2*(o.sizes.length+1);let done=0;const step=p=>{if(me!==job||!W.box.open)return false;W.say('Building the plume, '+Math.round(100*(done+p)/total)+' %');return K.rest()};$('pmRun').disabled=true;
 try{
  const stages=[];for(const size of [0,...o.sizes]){const s={size};for(const [k,at] of [['line',line],['area',area]]){const g=await E.make(idOf(o,size),{...at,step:async p=>await step(p)===false?false:undefined});if(!g||me!==job)return;s[k]=g;done++}stages.push(s)}
  W.say('Making the images…');await K.rest();
  const base=stages[0],w=P.ricker(o.freq,dt),end=g=>{let m=0;for(let i=0;i<g.nx*g.ny;i++){let t=0;for(let j=0;j<g.nz-1;j++)t+=2*g.dz/g.values[i*g.nz+j];m=Math.max(m,t)}return m},ns=Math.ceil(end(stages.at(-1).line)/dt)+w.length,make=(g,sx,sy)=>P.blur(P.convolve(P.reflect(g,ns,dt),g.nx*g.ny,ns,w),g.nx,g.ny,ns,sx,sy),detail=2300/(4*o.freq);
  // The window of the comparison: the store and 100 ms below it.
  const time=(g,i,k)=>{let t=0;for(let j=i*g.nz;j<k;j++)t+=2*g.dz/g.values[j];return t},last=stages.at(-1).line;let a=Infinity,b=0;for(let i=0;i<last.nx;i++){const k=i*last.nz;let p=-1,q=0;for(let j=0;j<last.nz;j++)if(last.rocks[k+j]===CO2){if(p<0)p=k+j;q=k+j}if(p>=0){a=Math.min(a,time(last,i,p));b=Math.max(b,time(last,i,q))}}
  if(!(b>a))throw Error('This model holds no CO₂ under the line. Use a larger plume.');const j0=Math.max(0,Math.floor((a-.03)/dt)),j1=Math.min(ns,Math.ceil((b+.1)/dt)),n=481;let level=0;
  for(const [k,s] of stages.entries()){
   const clean=make(s.line,detail/line.size[2],0);level||=P.rms(clean);const put=(a,n,seed)=>{if(!o.noise)return a;const q=P.noise(n,ns,w,seed),out=a.slice();for(let i=0;i<out.length;i++)out[i]+=o.noise*level*q[i];return out};
   // Later surveys are placed a little off the baseline.
   const shift=k?o.move*(k%2?1:-1)/line.size[2]:0,moved=!shift?clean:(()=>{const out=new Float32Array(clean.length);for(let i=0;i<n;i++){const u=K.clip(i+shift,0,n-1),m=Math.min(n-2,Math.floor(u)),f=u-m;for(let j=0;j<ns;j++)out[i*ns+j]=clean[m*ns+j]*(1-f)+clean[(m+1)*ns+j]*f}return out})();
   s.seismic=put(moved,n,o.seed*31+k*977+1);s.map=put(make(s.area,detail/100,detail/100),61*61,o.seed*37+k*991+5);await K.rest();if(me!==job)return;
   if(k){s.diff=Float32Array.from(s.seismic,(v,i)=>v-base.seismic[i]);s.thick=P.thickness(s.line,CO2);s.thickMap=P.thickness(s.area,CO2);s.delay=P.delay(base.line,s.line);s.change=P.change(base.seismic,s.seismic,n,ns,j0,j1);s.changeMap=P.change(base.map,s.map,61*61,ns,j0,j1);
    let m3=0,most=0;for(const v of s.thickMap){m3+=v*1e4;most=Math.max(most,v)}s.mass=P.mass(m3,o);s.years=s.mass/1e6/o.rate;s.nrms=P.nrms(base.seismic,s.seismic,n,ns,j0,j1);
    // Quiet ground sets the limit: the change that 95 of 100 places without CO2 stay below.
    const quiet=[...s.changeMap].filter((_,i)=>!s.thickMap[i]).sort((p,q)=>p-q);s.limit=quiet[Math.floor(.95*quiet.length)]||0;let with_=0,seen=0,area=0;for(let i=0;i<61*61;i++)if(s.thickMap[i]){with_+=s.thickMap[i];area++;if(s.changeMap[i]>s.limit*1.02)seen+=s.thickMap[i]}s.area=area*.01;s.seen=with_?seen/with_:0;s.most=most;const far=(a,k)=>{const q=[...a].filter(v=>v>0).sort((x,y)=>x-y);return q[Math.floor(.95*(q.length-1))]||0};s.thickOf=far(s.thickMap);s.push=far(s.delay);const off=Math.floor(n/8);s.quiet=P.nrms(base.seismic,s.seismic,off,ns,j0,j1);
    const by=[...s.thickMap].map((v,i)=>[v,s.changeMap[i]>s.limit*1.02]).filter(v=>v[0]);s.least=null;for(let t=4;t<=most;t+=4){const q=by.filter(v=>v[0]>=t&&v[0]<t+8);if(q.length>5&&q.filter(v=>v[1]).length>=.8*q.length){s.least=t;break}}}
   delete s.area_;
  }
  for(const s of stages){delete s.map;delete s.area.values;delete s.area.vsValues}
  run={o,stages:stages.slice(1),base,ns,n,j0,j1,dx:line.size[2],x0:box.x,level:K.strong(base.seismic)};$('pmAt').max=run.stages.length;$('pmAt').value=run.stages.length;const z=run.stages.at(-1);$('pmNote').textContent='The largest plume holds '+K.fmt(z.mass/1e6)+' Mt over '+K.fmt(z.area)+' km². The surveys show '+Math.round(100*z.seen)+' % of it'+(z.least?', and reliably where it is thicker than about '+z.least+' m.':'.');
  K.table($('pmTable'),['Survey','CO₂ (Mt)','After (years)','Area (km²)','Thickness (m)','Delay below (ms)','NRMS at the store','NRMS beside it','Seen','Reliable from'],run.stages.map((s,i)=>[(i+1)+', plume '+s.size+' %',K.fmt(s.mass/1e6),K.fmt(s.years),K.fmt(s.area),K.fmt(s.thickOf),s.push.toFixed(1),Math.round(s.nrms)+' %',Math.round(s.quiet)+' %',Math.round(100*s.seen)+' %',s.least?s.least+' m':'too few places']));W.say('Baseline and '+run.stages.length+' later surveys.');
 }finally{if(me===job){$('pmRun').disabled=false}W.redraw()}
}
const now=()=>run?.stages[Number($('pmAt').value)-1],title=(s,i)=>'Survey '+(i+1)+': '+K.fmt(s.mass/1e6)+' Mt';
function section(id,name,a,gain=1){
 const r=run,f=K.plot(id,name,{x:[r.x0/1000,(r.x0+(r.n-1)*r.dx)/1000],y:[Math.max(0,r.j0*dt*1000-180),Math.min(r.ns*dt*1000,r.j1*dt*1000+140)],xlabel:'Along inline (km)',ylabel:'Two-way time (ms)',L:52,R:8});K.seismic(f,(i,j)=>a[i*r.ns+j],r.n,r.ns,{j0:f.y[0]/1000/dt,j1:f.y[1]/1000/dt,level:r.level/gain,look});f.axes();
}
const tone=t=>K.earthy(t);
function maps(){
 const s=now(),axes={x:[run.x0/1000,run.x0/1000+6],y:[mid/1000+3,mid/1000-3],xlabel:'Along inline (km)',ylabel:'Across inlines (km)'},N=61,top=Math.max(...s.thickMap),most=Math.max(...s.changeMap),f=K.plot('pmThick','CO₂ thickness (m)',axes),g=K.plot('pmChange','Change in the seismic. Line: edge of the plume',axes),floor=K.teal(0);
 K.cells(f,N,N,(i,j)=>{const v=s.thickMap[j*N+i];return v?K.teal(.12+.88*v/top):floor});f.axes();K.scale(f,0,top,K.teal);K.cells(g,N,N,(i,j)=>K.teal(K.clip((s.changeMap[j*N+i]-s.limit*.6)/(most-s.limit*.6),0,1)));K.contours(g,Float32Array.from(s.thickMap,v=>v?1:0),N,N,[.5]);g.axes();
}
function seen(){
 const s=now(),x=i=>(run.x0+i*run.dx)/1000,top=Math.max(...s.thick)*1.1||1,f=K.plot('pmCurve','Thickness along the line',{x:[x(0),x(run.n-1)],y:[top,0],xlabel:'Along inline (km)',ylabel:'CO₂ (m)'}),k=top/1.1/(Math.max(...s.change)||1);K.curve(f,run.n,x,i=>s.thick[i],K.COLOURS[0]);K.curve(f,run.n,x,i=>s.change[i]*k,K.COLOURS[1],1.5);f.axes();K.names(f,[['CO₂ thickness',K.COLOURS[0]],['Seismic change, scaled',K.COLOURS[1]]]);
 const most=Math.max(...s.changeMap),g=K.plot('pmScatter','Every place on the map',{x:[0,(s.most||1)*1.05],y:[1.05*most/run.level*100,0],xlabel:'CO₂ thickness (m)',ylabel:'Change (% of strong amplitude)'});g.inside(c=>{c.fillStyle=K.css('--accent');c.globalAlpha=.5;for(let i=0;i<s.thickMap.length;i++){c.beginPath();c.arc(g.X(s.thickMap[i]),g.Y(s.changeMap[i]/run.level*100),2.2,0,7);c.fill()}c.globalAlpha=1;c.strokeStyle='#d9660b';c.setLineDash([6,4]);c.beginPath();const y=g.Y(s.limit/run.level*100);c.moveTo(g.L,y);c.lineTo(g.L+g.W,y);c.stroke();c.setLineDash([])});g.axes();K.names(g,[['Limit of the noise','#d9660b']]);
}
W.hooks.draw=()=>{
 const s=now();for(const i of ['pmCsv','pmSegy','pmUse'])$(i).disabled=!s;$('pmAt').disabled=!s;$('pmAtAt').textContent=s?title(s,run.stages.indexOf(s)):'';const names={line:['pmBase','pmLater','pmDiff'],grow:['pmGrow1','pmGrow2','pmGrow3','pmGrow4'],map:['pmThick','pmChange'],seen:['pmCurve','pmScatter']};
 if(!s){for(const id of names[W.tab])K.message(K.plot(id,'',{x:[0,1],y:[1,0]}),$('pmRun').disabled?'Working…':'Press Shoot the surveys.');return}
 if(W.tab==='line'){section('pmBase','Baseline',run.base.seismic);section('pmLater',title(s,run.stages.indexOf(s)),s.seismic);section('pmDiff','Difference, NRMS '+Math.round(s.nrms)+' %',s.diff)}
 if(W.tab==='grow')for(let i=0;i<4;i++){const q=run.stages[i];$('pmGrow'+(i+1)).hidden=!q;if(q)section('pmGrow'+(i+1),title(q,i)+', after '+K.fmt(q.years)+' years',q.diff)}
 if(W.tab==='map')maps();if(W.tab==='seen')seen();
};
for(const id of ['pmBase','pmLater','pmDiff','pmGrow1','pmGrow2','pmGrow3','pmGrow4'])studioDisplays.add('#'+id,{name:'Repeated surveys',fields:look.fields});
W.hooks.input=e=>{if(e.target.id==='pmAt')W.redraw()};W.hooks.tab=W.redraw;W.hooks.open=()=>{if(!run&&!$('pmRun').disabled)W.guard(start)()};W.hooks.close=()=>{if($('pmRun').disabled){job++;$('pmRun').disabled=false}};
W.click('pmRun',start);
W.click('pmCsv',()=>K.csv('co2-monitoring.csv',[['survey','plume_percent','co2_mt','years','area_km2','thickness_p95_m','delay_p95_ms','nrms_percent','nrms_beside_percent','seen_percent','reliable_from_m'],...run.stages.map((s,i)=>[i+1,s.size,(s.mass/1e6).toFixed(3),s.years.toFixed(2),s.area.toFixed(2),s.thickOf.toFixed(0),s.push.toFixed(2),s.nrms.toFixed(1),s.quiet.toFixed(1),(100*s.seen).toFixed(1),s.least??''])]));
W.click('pmSegy',()=>{for(const [k,s] of [run.base,...run.stages].entries())download('co2-survey-'+k+'.sgy',[waveSegy(Array.from({length:run.n},(_,i)=>({id:1,ffid:1,channel:i+1,offset:0,sx:run.x0+i*run.dx,sy:mid,gx:run.x0+i*run.dx,gy:mid,sourceDepth:0,receiverDepth:0,data:s.seismic.subarray(i*run.ns,(i+1)*run.ns)})),run.ns,dt*1000,['CO2 MONITORING, SYNTHETIC IMAGE IN TWO-WAY TIME',k?'SURVEY '+k+', PLUME '+s.size+' PERCENT':'BASELINE SURVEY','RECIPE '+idOf(run.o,s.size)])],'application/octet-stream')});
W.click('pmUse',async()=>{const s=now();W.say('Building the model…');await studioEarthLibrary.build('co2-store',{seed:run.o.seed,structure:run.o.structure,gas:s.size/100,section:'psf'});W.say('The model holds the plume of survey '+$('pmAt').value+'.');W.close()});
return {open:W.open,start,get run(){return run},box:W.box};
})();
window.studioPlume=studioPlume;

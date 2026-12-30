/* Follow a reflection through the synthetic or a real volume from a few clicks. */
const studioTracker=(()=>{
'use strict';
const K=studioKit,F=K.field,T=horizonTracker,S=surfaceMath;let seeds=[],got=null,job=0,running=false,seen=null,zoom=null;
const look=studioLook(()=>W.redraw(),{name:'Palette'}),mapLook=studioLook(()=>W.redraw(),{velocity:true,name:'Map palette'});
const W=K.dialog({id:'trackWindow',title:'Horizon tracking in 3D',
 view:F.slide('trIL','Inline',{max:1})+F.slide('trXL','Crossline',{max:1})+F.choice('trShow','Map',[['at','Horizon'],['amp','Amplitude'],['score','Likeness']]),
 side:F.head('1. Seismic')+F.grid(F.choice('trFrom','Volume',[['syn','Synthetic'],['real','Real volume']],{wide:true}))+F.head('2. Pick')+'<p>Click on a reflection in either section. Click the map to move both sections. Scroll on a section to zoom in time.</p>'+F.grid(F.choice('trEvent','Follow',[['peak','Peak'],['trough','Trough'],['zero','Zero crossing'],['none','Shape only']],{wide:true}))+F.button('trClear','Remove picks')+
  F.head('3. Track')+F.grid(F.number('trStep','Largest step per trace (ms or m)','',{min:0,empty:'Automatic'}),F.number('trHalf','Half window (ms or m)','',{min:0,empty:'Automatic'}),F.number('trLimit','Lowest likeness (0–1)',.6,{min:0,max:1,step:.05,wide:true}))+F.button('trRun','Track',{main:true})+F.button('trStop','Stop')+F.note('trNote')+
  F.head('4. Keep')+F.grid(F.text('trName','Name','Horizon',{wide:true,max:60}),F.tick('trSmooth','Smooth',true),F.tick('trFill','Fill gaps',true)),
 main:'<div class="skPair">'+F.plot('trInline','Inline with picks and horizon')+F.plot('trCross','Crossline with picks and horizon')+F.plot('trMap','Map of the horizon','class="skBoth"')+'</div>',
 foot:F.button('trXyz','Save points')+F.button('trKeep','Save as surface',{main:true})});
function source(){
 if($('trFrom').value==='real'){const v=studioVolume.volume;if(!v)throw Error('Read a real volume first, in Real volume and synthetic.');return {key:v,a:v.values,nx:v.nx,ny:v.ny,ns:v.ns,step:v.step,t0:v.t0,domain:v.domain,il:j=>v.ils?.[j]??j+1,xl:i=>v.xls?.[i]??i+1}}
 if(!D)throw Error('Generate a model first.');const {c,arr}=D;if(!arr||(c.nout||1)!==1)throw Error('Tracking needs the traces in memory.');return {key:arr,a:arr,nx:c.nx,ny:c.ny,ns:c.ns,step:verticalStep(c),t0:0,domain:c.domain,il:j=>c.il+j*c.step,xl:i=>c.xl+i*c.step};
}
const val0=(id,s,n)=>$(id).value===''?n:Math.max(1,Math.round(K.read(id)/s.step));
function refresh(){
 let s=null;$('trStop').disabled=!running;$('trRun').disabled=running||!seeds.length;for(const id of ['trKeep','trXyz'])$(id).disabled=!got||running;
 try{s=source()}catch(e){$('trNote').textContent=e.message;seen=null;W.redraw();return}
 if(seen?.key!==s.key){seeds=[];got=null;zoom=null;job++;running=false;$('trIL').max=s.ny-1;$('trXL').max=s.nx-1;$('trIL').value=s.ny>>1;$('trXL').value=s.nx>>1;$('trIL').disabled=s.ny<2;$('trRun').disabled=true}
 seen=s;s.level=s.key.trLevel??K.strong(s.a);$('trNote').textContent=got?Math.round(100*got.count/(s.nx*s.ny))+'% of '+(s.nx*s.ny).toLocaleString('en-US')+' traces tracked from '+seeds.length+(seeds.length>1?' picks.':' pick.'):seeds.length?seeds.length+(seeds.length>1?' picks.':' pick.')+' Press Track.':'Click on a reflection to start.';W.redraw();
}
const views={};
function section(id,along){
 const s=seen,at=Number($(along?'trIL':'trXL').value),n=along?s.nx:s.ny,trace=i=>along?at*s.nx+i:i*s.nx+at,[a,b]=zoom||[0,s.ns-1],y=k=>s.t0+k*s.step;
 if(n<2){K.message(K.plot(id,'Crossline',{x:[0,1],y:[1,0]}),'A 2D line has no crossline.');return}
 const f=K.plot(id,along?'Inline '+s.il(at):'Crossline '+s.xl(at),{x:[-.5,n-.5],y:[y(a),y(b)],ylabel:s.domain==='Depth'?'Depth (m)':'Two-way time (ms)',L:58,B:20});K.seismic(f,(i,j)=>s.a[trace(i)*s.ns+j],n,s.ns,{j0:a,j1:b,level:s.level,look});
 if(got)K.curve(f,n,i=>i,i=>y(got.show[trace(i)]),'#19c37d',2);f.inside(g=>{const o=Number($(along?'trXL':'trIL').value);g.strokeStyle='#17211b88';g.setLineDash([4,4]);g.beginPath();g.moveTo(f.X(o),f.T);g.lineTo(f.X(o),f.T+f.H);g.stroke();g.setLineDash([]);for(const [i,j,k] of seeds)if((along?j:i)===at){g.fillStyle='#ffd400';g.strokeStyle='#17211b';g.lineWidth=1.5;g.beginPath();g.arc(f.X(along?i:j),f.Y(y(k)),5,0,7);g.fill();g.stroke()}});f.axes();views[id]={f,along,at};
}
W.hooks.draw=()=>{
 if(!seen){K.message(K.plot('trMap','Horizon',{x:[0,1],y:[1,0]}),'No volume');return}const s=seen;$('trILAt').textContent=s.il(Number($('trIL').value));$('trXLAt').textContent=s.xl(Number($('trXL').value));section('trInline',true);section('trCross',false);
 const kind=$('trShow').value,titles={at:s.domain==='Depth'?'Horizon depth, m':'Horizon time, ms',amp:'Amplitude on the horizon',score:'Likeness'},f=K.plot('trMap',titles[kind],{x:[-.5,s.nx-.5],y:[s.ny-.5,-.5]});views.trMap={f};if(!got){K.message(f,'The horizon appears here.');f.axes();return}
 const v=got[kind]||(got[kind]=got.show.map((k,n)=>k===k?s.a[n*s.ns+Math.min(s.ns-1,Math.round(k))]:NaN)),a=kind==='at'?got.show.map(k=>s.t0+k*s.step):kind==='score'?got.score.map((q,n)=>got.at[n]===got.at[n]?q:NaN):v;let [lo,hi]=mapLook.span(...K.range(a));if(kind==='amp'){const m=Math.max(-lo,hi);if(lo<0)lo=-m,hi=m}
 const base=kind==='at'?K.earthy:kind==='amp'&&lo<0?K.two:K.teal,tone=t=>{if(!mapLook.lut)return base(t);const k=3*Math.round(255*K.clip(t,0,1));return [...mapLook.lut.slice(k,k+3)]};
 // Row 0 is at the bottom of the map, as on the other maps.
 K.cells(f,s.nx,s.ny,(i,j)=>{const q=a[j*s.nx+i];return q===q?tone((q-lo)/(hi-lo||1)):null});if(kind==='at'&&s.ny>2)K.contours(f,a,s.nx,s.ny,studioTicks(lo,hi,8).map(Number));f.inside(g=>{const X=i=>f.L+(i+.5)/s.nx*f.W,Y=j=>f.T+f.H-(j+.5)/s.ny*f.H;g.strokeStyle='#17211b88';g.setLineDash([4,4]);g.beginPath();g.moveTo(X(Number($('trXL').value)),f.T);g.lineTo(X(Number($('trXL').value)),f.T+f.H);g.moveTo(f.L,Y(Number($('trIL').value)));g.lineTo(f.L+f.W,Y(Number($('trIL').value)));g.stroke();g.setLineDash([]);for(const [i,j] of seeds){g.fillStyle='#ffd400';g.strokeStyle='#17211b';g.beginPath();g.arc(X(i),Y(j),4.5,0,7);g.fill();g.stroke()}});K.scale(f,lo,hi,tone);
};
for(const id of ['trInline','trCross']){
 $(id).addEventListener('click',W.guard(e=>{const v=views[id],p=v?.f.at(e);if(!p||!seen||running)return;const i=Math.round(p.x),k=(p.y-seen.t0)/seen.step,seed=v.along?[i,v.at,k]:[v.at,i,k],q=T.snap(seen.a,(seed[1]*seen.nx+seed[0])*seen.ns,seen.ns,k,$('trEvent').value,6);if(!(q===q))throw Error('There is no such event here. Click closer to the reflection.');seeds=[...seeds.filter(s=>s[0]!==seed[0]||s[1]!==seed[1]),[seed[0],seed[1],q]];$(v.along?'trXL':'trIL').value=i;got=null;W.say('');refresh()}));
 $(id).addEventListener('wheel',e=>{const p=views[id]?.f.at(e);if(!p||!seen)return;e.preventDefault();const s=seen,[a,b]=zoom||[0,s.ns-1],k=(p.y-s.t0)/s.step,z=Math.exp(K.clip(e.deltaY,-60,60)*.004);let lo=k-(k-a)*z,hi=k+(b-k)*z;if(hi-lo<24)return;lo=Math.max(0,lo);hi=Math.min(s.ns-1,hi);zoom=hi-lo>=s.ns-1.5?null:[lo,hi];W.redraw()},{passive:false});
}
$('trMap').addEventListener('click',e=>{const p=views.trMap?.f.at(e);if(!p||!seen)return;$('trXL').value=Math.round(p.x);$('trIL').value=seen.ny-1-Math.round(seen.ny-1-p.y);W.redraw()});
studioDisplays.add('#trInline',{name:'Seismic in tracking',fields:look.fields});studioDisplays.add('#trCross',{name:'Seismic in tracking',fields:look.fields});studioDisplays.add('#trMap',{name:'Horizon map',fields:mapLook.fields});
const finish=()=>{if(got){const s=seen;got.show=$('trSmooth').checked?T.smooth(got.at,s.nx,s.ny):got.at;got.amp=null}};
async function run(){
 const s=seen;if(!s||!seeds.length)throw Error('Click on a reflection first.');const id=++job;running=true;got=null;refresh();
 try{const r=await K.slices(T.track(s.a,s,seeds,{event:$('trEvent').value,reach:val0('trStep',s,Math.max(2,Math.round(8/(s.domain==='Depth'?2:1)/Math.max(.5,s.step))+1)),half:val0('trHalf',s,Math.max(6,Math.round((s.domain==='Depth'?60:40)/s.step))),limit:K.read('trLimit')}),{alive:()=>id===job,tell:n=>{$('trNote').textContent='Tracked '+n.toLocaleString('en-US')+' traces…'}});if(id!==job)return;got=r;finish();W.say(r.count<s.nx*s.ny*.98?'Gaps are where the likeness falls below the limit. Add picks there, or lower the limit.':'')}
 finally{if(id===job){running=false;refresh()}}
}
W.click('trRun',run);W.click('trStop',()=>{job++;running=false;W.say('Stopped.');refresh()});W.click('trClear',()=>{job++;running=false;seeds=[];got=null;refresh()});
// Values at the nodes of the model survey. Outside the horizon they stay missing.
function onModel(){const s=seen,c=D.c;if(!got)throw Error('Track a horizon first.');if(!s.a)throw Error('No volume.');const real=$('trFrom').value==='real',g={...S.size(c,320)};g.z=new Float32Array(g.gx*g.gy);S.nodes(g,c,(k,u,v)=>{const x=u/c.dx,y=c.ny>1?v/c.dy:0,[a,b]=real?studioVolume.place(studioVolume.volume,c,x,y):[x,y],i=Math.round(a),j=Math.round(b);g.z[k]=i<0||j<0||i>=s.nx||j>=s.ny?NaN:s.t0+got.show[j*s.nx+i]*s.step});return g}
W.click('trKeep',()=>{if(D?.c.regional)throw Error('Choose Inspired models to keep surfaces.');const g=onModel(),part=g.z.filter(v=>v===v).length/g.z.length;if(!part)throw Error('The horizon lies outside the model survey.');if(part<1&&!$('trFill').checked)throw Error('The horizon covers '+Math.round(100*part)+'% of the survey. Tick Fill gaps to keep it as a surface.');g.z=S.fill(g.z,g.gx,g.gy);const s=studioSurfaces.add({name:$('trName').value,domain:seen.domain,g,c:D.c,source:($('trFrom').value==='real'?'Tracked on '+studioVolume.volume.name:'Tracked on the synthetic')});W.say(s.name+' is saved in Surfaces and model from data.')});
W.click('trXyz',()=>{const s=seen,rows=[];if(!got)throw Error('Track a horizon first.');const v=$('trFrom').value==='real'?studioVolume.volume:null;for(let j=0;j<s.ny;j++)for(let i=0;i<s.nx;i++){const n=j*s.nx+i,k=got.show[n];if(!(k===k))continue;const g=v?{mx:v.x[n],my:v.y[n]}:geom(D.c,i,j,0);rows.push(s.il(j)+' '+s.xl(i)+' '+g.mx.toFixed(2)+' '+g.my.toFixed(2)+' '+(s.t0+k*s.step).toFixed(3))}download($('trName').value.replace(/[^\w-]+/g,'-')+'.xyz',['# inline crossline X Y '+(s.domain==='Depth'?'depth_m':'time_ms')+'\n'+rows.join('\n')+'\n'],'text/plain')});
W.hooks.input=e=>{if(['trIL','trXL','trShow'].includes(e.target.id))W.redraw()};W.hooks.change=e=>{if(e.target.id==='trFrom')refresh();if(e.target.id==='trSmooth'){finish();W.redraw()}if(e.target.id==='trEvent'){got=null;refresh()}};W.hooks.open=refresh;
document.addEventListener('seismodel-generated',()=>{if(W.box.open)refresh()});document.addEventListener('studio-volume',()=>{if(W.box.open)refresh()});
return {open:W.open,run,get seeds(){return seeds},set seeds(a){seeds=a;got=null;refresh()},get result(){return got},refresh};
})();
window.studioTracker=studioTracker;

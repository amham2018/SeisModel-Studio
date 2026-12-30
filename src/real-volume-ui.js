/* A real 3D survey beside the synthetic. The file stays on the computer and is read again in the next session. */
const studioVolume=(()=>{
'use strict';
const K=studioKit,F=K.field,R=realSection;let file=null,vol=null,job=0,cube=null,score=null,turn=0,line=null;
const look=studioLook(()=>W.redraw(),{name:'Palette'});
const W=K.dialog({id:'volumeWindow',title:'Real volume and synthetic',tabs:[['line','Sections'],['map','Match map']],
 view:F.choice('voWay','Along',[['i','Inline'],['x','Crossline']])+F.slide('voAt','Line',{max:1}),
 side:F.head('1. Read a SEG-Y volume')+F.button('voOpen','Open SEG-Y')+F.file('voFile','.sgy,.segy')+F.grid(F.number('voIL','Inline byte',189,{min:1,max:237}),F.number('voXL','Crossline byte',193,{min:1,max:237}),F.number('voX','X byte',181,{min:1,max:237}),F.number('voY','Y byte',185,{min:1,max:237}),F.number('voStep','Sample interval',4,{min:.01,max:1000}),F.choice('voDomain','Vertical axis',['Time','Depth']),F.number('voFrom','From (ms or m)',0),F.number('voTo','To (ms or m)',4000),F.choice('voEvery','Keep every',[['1','Line'],['2','2nd line'],['3','3rd line'],['4','4th line'],['6','6th line'],['8','8th line']],{wide:true}))+F.note('voSize')+F.button('voRead','Read volume')+
  F.head('2. Model')+F.button('voSurvey','Use this survey for the model',{hint:'Sets size, spacing, position, azimuth and sampling'})+
  F.head('3. Match')+F.grid(F.number('voShift','Shift of synthetic (ms or m)',0),F.number('voPhase','Phase (°)',0,{min:-360,max:360}),F.number('voA','Compare from','',{empty:'Top'}),F.number('voB','Compare to','',{empty:'Base'}))+F.button('voBest','Find shift and phase')+F.button('voScore','Score every trace')+F.note('voNote'),
 main:'<div data-in="line" class="skPair skRow" style="grid-template-columns:repeat(3,minmax(0,1fr))">'+F.plot('voReal','Real seismic')+F.plot('voSyn','Synthetic seismic')+F.plot('voDiff','Real minus synthetic')+'</div><div data-in="map" class="skPair skRow">'+F.plot('voMap','Match of every trace')+F.plot('voBars','Traces by match')+'</div>',
 foot:F.button('voSection','Keep line in the project',{hint:'Adds this line to Real sections, which are saved with the project'})+F.button('voCsv','Save match')});
const bytes=()=>({il:K.read('voIL'),xl:K.read('voXL'),x:K.read('voX'),y:K.read('voY')});
const chosen=()=>{const {s}=file,e=Number($('voEvery').value),cut=a=>a.filter((_,i)=>i%e===0);return {ils:cut(s.ils),xls:cut(s.xls)}};
function size(){if(!file)return;const {ils,xls}=chosen(),h=file.h,n=Math.min(h.ns,Math.max(0,Math.floor((Number($('voTo').value)-Number($('voFrom').value))/Number($('voStep').value))+1));$('voSize').textContent=ils.length+' inlines × '+xls.length+' crosslines × '+n+' samples, '+(ils.length*xls.length*n*4/1048576).toFixed(0)+' MB in memory.'}
async function choose([f]){
 const me=++job;W.say('Reading '+f.name+'…');const h=await R.open(f),s=await R.scan(h,bytes(),p=>{if(me!==job)return false;W.say('Reading trace headers, '+Math.round(100*p)+'%')});if(me!==job)return;
 if(!s.volume)throw Error('These headers do not describe a 3D volume. Check the inline and crossline bytes, or open the file in Real sections.');file={h,s,name:f.name};$('voStep').value=h.step||4;const low=Math.min(s.delay[0],s.delay[h.count-1]);$('voFrom').value=low;$('voTo').value=low+(h.ns-1)*(h.step||4);
 let e=1;for(const o of $('voEvery').options){e=Number(o.value);if(Math.ceil(s.ils.length/e)*Math.ceil(s.xls.length/e)*h.ns<=1.5e8)break}$('voEvery').value=String(e);size();W.say('Check the range, then press Read volume.');
}
// Position of traces: X and Y as a plane of crossline and inline numbers in the volume.
function frame(v,degrees){
 let n=0,a=[0,0,0,0,0],p=[0,0,0],q=[0,0,0];const x0=v.x.find(Number.isFinite),y0=v.y.find(Number.isFinite);if(degrees||x0===undefined)return null;
 for(let j=0;j<v.ny;j++)for(let i=0;i<v.nx;i++){const k=j*v.nx+i,x=v.x[k]-x0,y=v.y[k]-y0;if(!Number.isFinite(x)||!Number.isFinite(y))continue;n++;a[0]+=i;a[1]+=j;a[2]+=i*i;a[3]+=i*j;a[4]+=j*j;p[0]+=x;p[1]+=i*x;p[2]+=j*x;q[0]+=y;q[1]+=i*y;q[2]+=j*y}
 const I=a[0]/n,J=a[1]/n,ii=a[2]-n*I*I,jj=a[4]-n*J*J,ij=a[3]-n*I*J,d=ii*jj-ij*ij;if(!(d>1e-9))return null;const solve=r=>{const u=r[1]-I*r[0],w=r[2]-J*r[0],b=(u*jj-w*ij)/d,c=(w*ii-u*ij)/d;return [r[0]/n-b*I-c*J,b,c]},[xa,xb,xc]=solve(p),[ya,yb,yc]=solve(q);
 const det=xb*yc-xc*yb;return Math.abs(det)>1e-6?{x0:xa+x0,y0:ya+y0,xb,xc,yb,yc,det}:null;
}
// Trace of the volume, with fractions, at a trace of the model.
function place(v,c,x,y){if(v.frame){const f=v.frame,g=geom(c,x,y,0),p=g.mx-f.x0,q=g.my-f.y0;return [(p*f.yc-q*f.xc)/f.det,(q*f.xb-p*f.yb)/f.det]}return [x*(v.nx-1)/Math.max(1,c.nx-1),c.ny>1?y*(v.ny-1)/(c.ny-1):(v.ny-1)/2]}
async function read(){
 if(!file)throw Error('Open a SEG-Y file first.');const me=++job,{h,s,name}=file,{ils,xls}=chosen(),from=K.read('voFrom'),to=K.read('voTo'),step=K.read('voStep');vol=cube=score=line=null;studioCheckAllocation(ils.length*xls.length*Math.min(h.ns,(to-from)/step+1)*4,'Real volume');
 const v=await R.volume(h,s,{ils,xls,from,to,step,progress:p=>{if(me!==job)return false;W.say('Reading traces, '+Math.round(100*p)+'%')}});if(me!==job)return;use({...v,name,ils,xls,domain:$('voDomain').value,frame:frame(v,s.degrees)});
}
// Any volume of the same shape can be shown, so tests and other windows can pass one in.
function use(v){vol=v;cube=score=line=null;W.say(v.name+': '+v.ny+' × '+v.nx+' traces.'+(v.frame?'':' It has no usable coordinates, so it is stretched over the model.'));document.dispatchEvent(new Event('studio-volume'));limits();refresh()}
const why=()=>!vol?'Read a volume first.':!D?.arr?'Generate a model with its traces in memory first.':busy||liveDirty?'Wait until the model is up to date.':D.c.domain!==vol.domain?'The volume is in '+vol.domain.toLowerCase()+'. Set the vertical axis of the model to '+vol.domain.toLowerCase()+' in Method.':'';
const stepOf=c=>c.domain==='Depth'?c.dz:c.dt;
// Real samples at the traces and samples of the model.
async function resample(id){
 const {c}=D,v=vol,step=stepOf(c);if(cube?.c===c&&cube.v===v)return cube;studioCheckAllocation(c.nx*c.ny*c.ns*4,'Real volume on the model');const out=new Float32Array(c.nx*c.ny*c.ns),use=new Int32Array(c.nx*c.ny).fill(-1);let t=performance.now(),n=0;
 for(let y=0;y<c.ny;y++){for(let x=0;x<c.nx;x++){
  const [a,b]=place(v,c,x,y);if(a<-.5||b<-.5||a>v.nx-.5||b>v.ny-.5)continue;const i=K.clip(Math.floor(a),0,v.nx-1),j=K.clip(Math.floor(b),0,v.ny-1),p=K.clip(a-i,0,1),q=K.clip(b-j,0,1),i2=Math.min(v.nx-1,i+1),j2=Math.min(v.ny-1,j+1),k=y*c.nx+x,o=k*c.ns,w=[[j*v.nx+i,(1-p)*(1-q)],[j*v.nx+i2,p*(1-q)],[j2*v.nx+i,(1-p)*q],[j2*v.nx+i2,p*q]].filter(r=>r[1]>1e-6);let live=0;
  for(let s=0;s<c.ns;s++){const z=(s*step-v.t0)/v.step,m=Math.floor(z);if(m<0||m>=v.ns-1)continue;const f=z-m;let e=0;for(const [r,g] of w){const h=r*v.ns+m,A=v.values,l=A[Math.max(r*v.ns,h-1)],u=A[h],d=A[h+1],g3=A[Math.min(r*v.ns+v.ns-1,h+2)];e+=g*(u+.5*f*(d-l+f*(2*l-5*u+4*d-g3+f*(3*(u-d)+g3-l))))}out[o+s]=e;if(e)live=1}
  if(live){use[k]=k;n++}}
  if(performance.now()-t>40){W.say('Placing the volume on the model, '+Math.round(100*y/c.ny)+'%');await K.rest();if(id!==turn)throw null;t=performance.now()}}
 if(!n)throw Error('The volume does not cover the model. Press Use this survey for the model.');return cube={c,v,out,use,n};
}
const span=c=>{const s=stepOf(c),a=$('voA').value===''?0:K.clip(Math.round(K.read('voA')/s),0,c.ns-1),b=$('voB').value===''?c.ns-1:K.clip(Math.round(K.read('voB')/s),0,c.ns-1);if(b-a<16)throw Error('Compare over 16 samples or more.');return [a,b]};
// Traces ids of the model as real and shifted synthetic arrays.
function gather(ids,raw=false){
 const {c,arr}=D,ns=c.ns,n=ids.length,real=new Float32Array(n*ns),syn=new Float32Array(n*ns),use=new Int32Array(n),lag=raw?0:K.read('voShift')/stepOf(c),phase=raw?0:K.read('voPhase');
 ids.forEach((k,i)=>{use[i]=cube.use[k];real.set(cube.out.subarray(k*ns,(k+1)*ns),i*ns);const o=k*(c.nout||1)*ns;let a=arr.subarray(o,o+ns);if(lag){const b=new Float32Array(ns);for(let j=0;j<ns;j++){const q=j-lag,m=Math.floor(q);if(m>=0&&m<ns-1){const f=q-m,l=a[Math.max(0,m-1)],u=a[m],d=a[m+1],r=a[Math.min(ns-1,m+2)];b[j]=u+.5*f*(d-l+f*(2*l-5*u+4*d-r+f*(3*(u-d)+r-l)))}}a=b}syn.set(phase?R.rotate(a,phase):a,i*ns)});return {real,syn,use};
}
const lineIds=()=>{const {c}=D,at=Number($('voAt').value);return $('voWay').value==='i'?Array.from({length:c.nx},(_,x)=>at*c.nx+x):Array.from({length:c.ny},(_,y)=>y*c.nx+at)};
// Traces spread over the survey, to find one scale and the best shift.
const some=n=>{const all=[];cube.use.forEach((k,i)=>{if(k>=0)all.push(i)});const s=Math.max(1,all.length/n);return Array.from({length:Math.min(n,all.length)},(_,i)=>all[Math.floor(i*s)])};
function limits(){const c=D?.c;if(!c)return;const inl=$('voWay').value==='i',n=inl?c.ny:c.nx;$('voWay').disabled=c.ny<2;if(c.ny<2)$('voWay').value='i';$('voAt').max=Math.max(0,n-1);$('voAt').disabled=n<2;if(Number($('voAt').value)>n-1||!limits.done){$('voAt').value=n>>1;limits.done=true}}
async function refresh(){
 const id=++turn;for(const n of ['voSurvey'])$(n).disabled=!vol?.frame;const bad=why();for(const n of ['voBest','voScore','voSection'])$(n).disabled=!!bad;$('voCsv').disabled=!score;if(bad){line=null;$('voNote').textContent=bad;W.redraw();return}
 try{limits();await resample(id);if(id!==turn)return;const c=D.c,[from,to]=span(c),s=gather(some(300)),g=R.match(s.real,s.syn,c.ns,s.use,{scale:'rms',from,to}),q=gather(lineIds()),out=new Float32Array(q.syn.length),diff=new Float32Array(q.syn.length);for(let i=0;i<out.length;i++){out[i]=g.gain*q.syn[i];diff[i]=q.real[i]-out[i]}
  line={c,real:q.real,syn:out,diff,use:q.use,n:q.use.length,ns:c.ns,gain:g.gain,r:g.r,nrms:g.nrms};$('voNote').textContent='Whole survey: correlation '+g.r.toFixed(2)+', NRMS '+Math.round(g.nrms)+'%.'+(score?' Middle trace '+score.mid.toFixed(2)+'.':'');W.say('');W.redraw();
 }catch(e){if(e&&id===turn){line=null;$('voNote').textContent=e.message;W.redraw()}}
}
W.hooks.draw=()=>{
 const inl=$('voWay').value==='i',c=D?.c;if(c)$('voAtAt').textContent=(inl?c.il:c.xl)+Number($('voAt').value)*c.step;
 if(W.tab==='line'){for(const [id,name,k] of [['voReal','Real','real'],['voSyn','Synthetic','syn'],['voDiff','Real minus synthetic','diff']]){
   if(!line){const f=K.plot(id,name,{x:[0,1],y:[1,0]});if(id==='voReal')K.message(f,vol?'':'No volume yet');continue}const {n,ns}=line,q=line.c,st=stepOf(q),a=vol.t0,b=Math.min((ns-1)*st,vol.t0+(vol.ns-1)*vol.step),f=K.plot(id,name,{x:[0,(n-1)*(inl?q.dx:q.dy)/1000],y:[Math.max(0,a),Math.max(b,a+st*8)],xlabel:inl?'Along inline (km)':'Across inlines (km)',ylabel:q.domain==='Depth'?'Depth (m)':'Two-way time (ms)',L:id==='voReal'?58:46,R:8});K.seismic(f,(i,j)=>line[k][i*ns+j],n,ns,{j0:Math.max(0,a/st),j1:Math.min(ns-1,b/st),level:line.level??=K.strong(line.real),look});f.axes()}return}
 if(!score){K.message(K.plot('voMap','Match map',{x:[0,1],y:[1,0]}),'Press Score every trace.');K.plot('voBars','',{x:[0,1],y:[1,0]});return}
 const q=score,f=K.plot('voMap','Correlation of each trace',{x:[0,(q.c.nx-1)*q.c.dx/1000],y:[Math.max(1,q.c.ny-1)*q.c.dy/1000,0],xlabel:'Along inline (km)',ylabel:'Across inlines (km)'});K.cells(f,q.c.nx,q.c.ny,(x,y)=>{const v=q.r[y*q.c.nx+x];return v===v?K.teal(v):null});f.axes();K.scale(f,0,1,K.teal);
 const bins=Array(24).fill(0);for(const v of q.r)if(v===v)bins[K.clip(Math.floor((v+.2)/1.2*24),0,23)]++;const top=Math.max(...bins),h=K.plot('voBars','Traces by correlation',{x:[-.2,1],y:[100*top/q.n*1.08,0],xlabel:'Correlation',ylabel:'Traces (%)'});bins.forEach((b,i)=>{h.c.fillStyle='rgb('+K.teal(i/24*1.2-.2)+')';const x=h.X(-.2+i*.05);h.c.fillRect(x+1,h.Y(100*b/q.n),h.X(-.15+i*.05)-x-2,h.T+h.H-h.Y(100*b/q.n))});h.axes();
};
for(const id of ['voReal','voSyn','voDiff'])studioDisplays.add('#'+id,{name:'Real volume and synthetic',fields:look.fields});
W.files('voOpen','voFile',choose);W.click('voRead',read);
W.click('voSurvey',async()=>{
 const why=K.why();if(why)throw Error(why);const f=vol?.frame;if(!f)throw Error('This volume has no usable coordinates.');const dx=Math.hypot(f.xb,f.yb),dy=Math.hypot(f.xc,f.yc),az=Math.atan2(f.xb,f.yb),flip=f.xc*Math.cos(az)-f.yc*Math.sin(az)<0,e=Math.max(1,Math.ceil(Math.sqrt(vol.nx*vol.ny/40000))),nx=Math.floor((vol.nx-1)/e)+1,ny=Math.floor((vol.ny-1)/e)+1,j=flip?(ny-1)*e:0,r=v=>Math.round(v*100)/100,X=r(dx*e),Y=r(dy*e),end=vol.t0+(vol.ns-1)*vol.step;
 const skew=Math.abs((f.xb*f.xc+f.yb*f.yc)/(dx*dy));if(skew>.05)throw Error('Inlines and crosslines of this volume are not at right angles.');W.say('Setting the survey…');
 await K.apply({dim:'3D',nx,ny,dx:X,dy:Y,lx:(nx-1)*X,ly:(ny-1)*Y,x0:r(f.x0+j*f.xc),y0:r(f.y0+j*f.yc),az:((az*180/Math.PI)%360+360)%360,il:flip?1:Math.max(1,vol.ils?.[0]??1),xl:Math.max(1,vol.xls?.[0]??1),domain:vol.domain,ns:Math.min(20000,Math.ceil(end/vol.step)+1),...(vol.domain==='Time'?{dt:vol.step}:{dz:vol.step})});
 limits.done=false;await K.ready();W.say('The model now has '+nx+' × '+ny+' traces at the place of the volume'+(e>1?', every '+e+'th line':'')+'. Undo brings the old survey back.');refresh();
});
W.click('voBest',()=>{const bad=why();if(bad)throw Error(bad);if(!cube)throw Error('Wait until the volume is placed.');const c=D.c,[from,to]=span(c),s=gather(some(200),true),q=R.best(s.real,s.syn,c.ns,s.use,from,to,Math.min(Math.floor((to-from)/3),Math.ceil(200/stepOf(c))));$('voShift').value=(q.lag*stepOf(c)).toFixed(1);$('voPhase').value=Math.round(q.phase);score=null;refresh();W.say(q.edge?'The best shift lies at the end of the search range. Check it.':'Shift and phase set.')});
W.click('voScore',async()=>{
 const bad=why();if(bad)throw Error(bad);if(!cube)throw Error('Wait until the volume is placed.');const id=turn,c=D.c,[from,to]=span(c),r=new Float32Array(c.nx*c.ny).fill(NaN);let t=performance.now();for(let y=0;y<c.ny;y++){const s=gather(Array.from({length:c.nx},(_,x)=>y*c.nx+x));for(let x=0;x<c.nx;x++){if(s.use[x]<0)continue;let a=0,b=0,q=0;for(let j=x*c.ns+from;j<=x*c.ns+to;j++){a+=s.real[j]**2;b+=s.syn[j]**2;q+=s.real[j]*s.syn[j]}if(a&&b)r[y*c.nx+x]=q/Math.sqrt(a*b)}if(performance.now()-t>40){W.say('Scoring, '+Math.round(100*y/c.ny)+'%');await K.rest();if(id!==turn)return;t=performance.now()}}
 const v=Array.from(r).filter(q=>q===q).sort((a,b)=>a-b);if(!v.length)throw Error('No trace has both real and synthetic samples in this range.');score={c,r,n:v.length,mid:v[v.length>>1],good:v.filter(q=>q>=.6).length/v.length};$('voCsv').disabled=false;W.pick('map');W.say('Half of the traces have a correlation above '+score.mid.toFixed(2)+'. '+Math.round(100*score.good)+'% reach 0.6.');W.redraw();
});
W.click('voCsv',()=>{const {c,r}=score;K.csv('volume-match.csv',[['inline','crossline','x_m','y_m','correlation'],...Array.from(r,(v,k)=>{const g=geom(c,k%c.nx,Math.floor(k/c.nx),0);return [g.il,g.xl,g.mx.toFixed(2),g.my.toFixed(2),v===v?v.toFixed(4):'']})])});
W.click('voSection',()=>{const bad=why();if(bad)throw Error(bad);const c=D.c,ids=lineIds().filter(k=>cube.use[k]>=0),st=stepOf(c),values=new Float32Array(ids.length*c.ns),x=new Float64Array(ids.length),y=new Float64Array(ids.length);ids.forEach((k,i)=>{values.set(cube.out.subarray(k*c.ns,(k+1)*c.ns),i*c.ns);const g=geom(c,k%c.nx,Math.floor(k/c.nx),0);x[i]=g.mx;y[i]=g.my});const s=studioSections.add({n:ids.length,ns:c.ns,step:st,t0:0,values,xy:{x,y}},{name:($('voWay').value==='i'?'Inline ':'Crossline ')+$('voAtAt').textContent+' of '+vol.name.replace(/\.[^.]*$/,''),source:vol.name,domain:vol.domain});W.say(s.name+' is kept in Real sections.')});
let wait=0;W.hooks.input=e=>{if(['voWay','voAt','voShift','voPhase','voA','voB'].includes(e.target.id)){if(['voShift','voPhase','voA','voB'].includes(e.target.id))score=null;clearTimeout(wait);W.redraw();wait=setTimeout(refresh,120)}else size()};W.hooks.change=e=>{size();if(['voIL','voXL','voX','voY'].includes(e.target.id)&&file)W.guard(()=>choose([file.h.file]))()};W.hooks.tab=W.redraw;W.hooks.open=refresh;
W.hooks.close=()=>{turn++};document.addEventListener('seismodel-generated',()=>{score=null;line=null;cube=null;if(W.box.open)refresh()});
const drawn=(f,k,name)=>{const {n,ns}=line,q=line.c,p=K.plot(f,name,{x:[0,(n-1)*q.dx/1000],y:[0,(ns-1)*stepOf(q)],xlabel:'Along the line (km)',ylabel:q.domain==='Depth'?'Depth (m)':'Two-way time (ms)'});K.seismic(p,(i,j)=>line[k][i*ns+j],n,ns,{level:line.level??=K.strong(line.real),look});p.axes()};
K.report.push({id:'volume',name:'Real volume',when:()=>!!line,make(p,add){p.heading('Real volume and synthetic').text(vol.name+'. Correlation over the survey '+line.r.toFixed(2)+', NRMS '+Math.round(line.nrms)+'%.');for(const [k,n] of [['real','Real'],['syn','Synthetic'],['diff','Real minus synthetic']])add(1100,420,cv=>drawn(cv,k,n),n)}});
return {open:W.open,use,place,get volume(){return vol},get line(){return line},get score(){return score},refresh};
})();
window.studioVolume=studioVolume;

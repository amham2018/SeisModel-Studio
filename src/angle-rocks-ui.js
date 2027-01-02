/* Rocks and angles: partial stacks of a detailed earth, a crossplot by rock, and how well one rock stands out. */
const studioAngles=(()=>{
'use strict';
const K=studioKit,F=K.field,A=angleRocks,P=plumeSurveys,R=earthModels.rocks,look=studioLook(()=>W.redraw(),{name:'Palette'}),dt=.002;let run=null,job=0,box=null,frame=null,pull=null;
const WANT=['Gas sand','CO2 sand','Oil sand','Hydrate-bearing sediment','Massive sulphide','Reef','Karst limestone','Coal','Salt'],colour=r=>{const v=studioEarthLibrary.color(r).map(v=>Math.round(255*v));return document.documentElement.dataset.theme==='dark'&&!K.paper&&v[0]+v[1]+v[2]<150?v.map(q=>q+95):v},rgb=r=>'rgb('+colour(r)+')';
const W=K.dialog({id:'anglesWindow',title:'Rocks and angles',tabs:[['stacks','Angle stacks'],['cross','Crossplot'],['tell','What stands out'],['curves','Rocks']],
 side:F.head('Section')+F.grid(F.number('raFrom','Smallest angle (°)',5,{min:0,max:40}),F.number('raTo','Largest angle (°)',35,{min:10,max:60}),F.number('raFreq','Peak frequency (Hz)',25,{min:4,max:300}),F.number('raNoise','Noise (% of the stack)',20,{min:0,max:300,hint:'Different in each of the three stacks'}),F.number('raLeast','Thinnest bed counted (m)',10,{min:0,max:500}),F.number('raSeed','Noise number',1,{min:1,max:9999,step:1}))+
  F.head('Rock to find')+F.grid(F.choice('raRock','Rock',[['','–']],{wide:true}))+F.button('raOpen','Open a detailed earth')+F.button('raRun','Make the stacks',{main:true})+F.note('raNote')+'<p>Each point is the top of a bed, read from the three stacks with their noise and tuning. A is the amplitude at zero angle and B its change with angle. The rotation χ mixes them: A cos χ + B sin χ.</p>',
 main:'<div data-in="stacks" class="skPair">'+F.plot('raNear','Near stack')+F.plot('raFar','Far stack')+F.plot('raBest','Best mix of A and B')+F.plot('raEarth','Rocks of the section')+'</div><div data-in="cross" class="skPair skRow">'+F.plot('raCross','Intercept and gradient by rock')+F.plot('raWhere','Where the chosen points lie')+'</div><div data-in="tell" class="skPair skRow">'+F.plot('raScan','Separation by rotation')+F.plot('raHist','Amplitudes of the best mix')+'</div><div data-in="curves" class="skPair skOne" style="flex:1.4">'+F.plot('raCurve','Amplitude with angle by rock')+'</div><div data-in="curves" id="raTable" style="flex:1;min-height:0;overflow:auto"></div>',
 foot:F.button('raCsv','Save points')+F.button('raSegy','Save SEG-Y',{hint:'Near, mid and far stack'})+F.button('raUse','Far stack as model seismic')});
const grid=()=>D?.c.importGrid,why=()=>!D?'Generate a model first.':!grid()?.rocks||!grid().vsValues?'Open a detailed earth first. Its rocks give the points their names.':'';
function section(){const c=D.c,g=grid(),y=Math.round(K.clip(num('iy')||0,0,c.ny-1)/Math.max(1,c.ny-1)*(g.ny-1)),a=y*g.nx*g.nz,b=a+g.nx*g.nz;return {nx:g.nx,ny:1,nz:g.nz,dx:g.dx,dz:g.dz,y,values:g.values.subarray(a,b),vsValues:g.vsValues.subarray(a,b),rhoValues:g.rhoValues.subarray(a,b),rocks:g.rocks.subarray(a,b)}}
function rocks(){const g=grid();if(why())return;if(rocks.g===g)return;rocks.g=g;const have=new Set(g.rocks);have.delete(0);const list=[...have].map(r=>R[r]);const rank=n=>WANT.indexOf(n)<0?99:WANT.indexOf(n);list.sort((a,b)=>rank(a)-rank(b)||a.localeCompare(b));$('raRock').replaceChildren(...list.map(n=>new Option(n,n)));$('raFreq').value=D.c.freq||25}
async function start(){
 if(why())throw Error(why());rocks();const from=K.read('raFrom'),to=K.read('raTo'),freq=K.read('raFreq'),noise=K.read('raNoise')/100,least=K.read('raLeast'),seed=K.read('raSeed');if(to-from<10)throw Error('Use a range of at least 10°.');
 const me=++job,alive=()=>me===job&&W.box.open,g=section(),w=P.ricker(freq,dt);$('raRun').disabled=true;W.redraw();
 try{
  let end=0;for(let i=0;i<g.nx;i++){let t=0;for(let j=0;j<g.nz;j++)t+=2*g.dz/g.values[i*g.nz+j];end=Math.max(end,t)}const ns=Math.min(5000,Math.ceil(end/dt)+w.length),parts=A.ranges(from,to);
  const raw=await K.slices(A.series(g,ns,dt,parts,elasticCoefficients),{alive,tell:v=>W.say('Reflections at nine angles, '+Math.round(100*v)+' %')});W.say('Making the stacks…');await K.rest();
  const sharp=2300/(4*freq)/g.dx,clean=raw.map(a=>P.blur(P.convolve(a,g.nx,ns,w),g.nx,1,ns,sharp,0)),level=P.rms(clean[0]);
  const stacks=clean.map((a,q)=>{if(!noise)return a;const e=P.noise(g.nx,ns,w,seed*13+q*991);return a.map((v,i)=>v+noise*level*e[i])});if(!alive())return;
  const f=A.fit(parts),mixA=A.mixed(stacks,f.intercept),mixB=A.mixed(stacks,f.gradient),points=A.tops(g,ns,dt,least);if(!points.length)throw Error('No bed is thick enough. Lower the thinnest bed.');
  for(const p of points){p.a=A.read(mixA,p.i,p.u,ns);p.b=A.read(mixB,p.i,p.u,ns);p.s=stacks.map(s=>A.read(s,p.i,p.u,ns))}
  run={g,ns,parts,stacks,mixA,mixB,points,level:K.strong(stacks[0]),model:D};box=null;judge();W.say(points.length.toLocaleString('en')+' tops of beds.');
 }finally{if(me===job)$('raRun').disabled=false;W.redraw()}
}
function judge(){
 if(!run)return;const rock=R.indexOf($('raRock').value),is=p=>p.rock===rock,r=run,jump=Math.max(1,Math.floor(r.points.length/9000)),use=r.points.filter((p,i)=>is(p)||!(i%jump)),t=use.filter(is),o=use.filter(p=>!is(p));r.rock=rock;r.count=t.length;
 if(t.length<5||!o.length){r.scan=null;r.best=null;$('raNote').textContent='This section holds too few tops of '+R[rock].toLowerCase()+'. Choose another rock, another inline or thinner beds.';}
 else{
  r.scan=A.scan(use,is);const b=r.scan.best,v=p=>b.sign*A.turn(p,b.chi);r.alarm=A.alarms(t.map(v),o.map(v));r.value=v;const one=q=>{const s=A.auc(t.map(p=>p.s[q]),o.map(p=>p.s[q]));return Math.max(s,1-s)};r.near=one(0);r.far=one(2);
  r.best=A.mixed([r.mixA,r.mixB],[b.sign*Math.cos(b.chi*Math.PI/180),b.sign*Math.sin(b.chi*Math.PI/180)]);r.bestLevel=K.strong(r.best);
  $('raNote').textContent=R[rock]+' stands out best at χ = '+b.chi+'°. A top of it ranks above another top in '+Math.round(100*b.score)+' of 100 cases, against '+Math.round(100*r.near)+' on the near stack and '+Math.round(100*r.far)+' on the far stack. To find 90 % of it, '+K.fmt(100*r.alarm.share,2)+' % of the other tops pass too.';
 }
 table();
}
const groups=()=>{const m=new Map();for(const p of run.points){if(!m.has(p.rock))m.set(p.rock,[]);m.get(p.rock).push(p)}return [...m].sort((a,b)=>b[1].length-a[1].length)},mean=(l,f)=>l.reduce((s,p)=>s+f(p),0)/l.length,spread=(l,f)=>{const m=mean(l,f);return Math.sqrt(mean(l,p=>(f(p)-m)**2))};
function table(){const k=1/run.level,pc=v=>Math.round(100*v*k)+' %';K.table($('raTable'),['Top of','Points','Mean thickness (m)','A','B','Near','Mid','Far','Stands out at χ','Score'],groups().map(([r,l])=>{const use=run.points.length>12000?run.points.filter((p,i)=>p.rock===r||!(i%5)):run.points,s=l.length>4&&l.length<run.points.length?A.scan(use,p=>p.rock===r,10).best:null;return [R[r],l.length.toLocaleString('en'),K.fmt(mean(l,p=>p.thick)),pc(mean(l,p=>p.a)),pc(mean(l,p=>p.b)),...[0,1,2].map(q=>pc(mean(l,p=>p.s[q]))),s?s.chi+'°':'–',s?Math.round(100*s.score)+' of 100':'too few']}))}
const last=()=>Math.min(run.ns,run.points.reduce((m,p)=>Math.max(m,p.u),0)*1.04),axes=()=>({x:[0,(run.g.nx-1)*run.g.dx/1000],y:[0,last()*dt*1000],xlabel:'Along inline (km)',ylabel:'Two-way time (ms)',L:52,R:8});
function image(id,name,a,level){const r=run,f=K.plot(id,name,axes());K.seismic(f,(i,j)=>a[i*r.ns+j],r.g.nx,r.ns,{j1:last(),level,look});return f}
function marks(f,list,tone){f.inside(c=>{c.fillStyle=tone;for(const p of list)c.fillRect(f.X(p.i*run.g.dx/1000)-1,f.Y(p.u*dt*1000)-1.2,2.4,2.4)})}
const chosen=()=>box?run.points.filter(p=>p.a>=box[0]&&p.a<=box[1]&&p.b>=box[2]&&p.b<=box[3]):run.points.filter(p=>p.rock===run.rock);
W.hooks.draw=()=>{
 const ids={stacks:['raNear','raFar','raBest','raEarth'],cross:['raCross','raWhere'],tell:['raScan','raHist'],curves:['raCurve']}[W.tab],r=run;for(const i of ['raCsv','raSegy'])$(i).disabled=!r;$('raUse').disabled=!!why();
 if(!r){const told=why(),wait=$('raRun').disabled;$('raOpen').hidden=!told||!D;ids.forEach((id,i)=>{const name=$(id).getAttribute('aria-label')||'';if(id==='raEarth'&&studioFirst.earth(id,{title:'The earth now',note:told?'This earth has no named rocks. Use Open a detailed earth on the left.':''}))return;studioFirst.wait(id,name,wait?'Working…':i?'':told||'Press Make the stacks.')});return}$('raOpen').hidden=true;
 const name=R[r.rock],k=1/r.level;
 if(W.tab==='stacks'){
  const deg=p=>Math.round(p.from)+'–'+Math.round(p.to)+'°';image('raNear','Near stack, '+deg(r.parts[0]),r.stacks[0],r.level).axes();image('raFar','Far stack, '+deg(r.parts[2])+', same scale',r.stacks[2],r.level).axes();
  if(r.best)image('raBest','Mix that shows '+name.toLowerCase()+' best, χ = '+r.scan.best.chi+'°',r.best,r.bestLevel).axes();else K.message(K.plot('raBest','Best mix',axes()),'Too few tops of this rock.');
  const g=r.g,f=K.plot('raEarth','Rocks in time',axes()),ny=300,top=last(),map=new Int16Array(g.nx*ny).fill(-1);for(let i=0;i<g.nx;i++){let t=0,q=0;for(let j=0;j<g.nz&&q<ny;j++){t+=2*g.dz/g.values[i*g.nz+j]/dt;while(q<ny&&(q+.5)/ny*top<t)map[q++*g.nx+i]=g.rocks[i*g.nz+j]}}K.cells(f,g.nx,ny,(i,j)=>{const v=map[(ny-1-j)*g.nx+i];return v<0?null:colour(v)});f.axes();
 }
 if(W.tab==='cross'){
  const s=v=>[...v].map(Math.abs).sort((a,b)=>a-b),q=f=>{const l=s(r.points.map(f));return l[Math.floor(.985*(l.length-1))]*k*1.15||1},x=q(p=>p.a),y=q(p=>p.b);frame=K.plot('raCross','Tops of beds, coloured by rock',{x:[-x,x],y:[y,-y],xlabel:'Intercept A (of a strong amplitude)',ylabel:'Gradient B'});const f=frame,jump=Math.max(1,Math.ceil(r.points.length/7000));
  f.inside(c=>{c.strokeStyle=K.css('--line2');c.setLineDash([4,4]);c.beginPath();c.moveTo(f.X(0),f.T);c.lineTo(f.X(0),f.T+f.H);c.moveTo(f.L,f.Y(0));c.lineTo(f.L+f.W,f.Y(0));c.stroke();c.setLineDash([]);
   const dot=(p,z)=>{c.beginPath();c.arc(f.X(p.a*k),f.Y(p.b*k),z,0,7);c.fill()};c.globalAlpha=.5;for(const [rock,l] of groups()){if(rock===r.rock)continue;c.fillStyle=rgb(rock);l.forEach((p,i)=>{if(!(i%jump))dot(p,2)})}c.globalAlpha=.85;c.fillStyle=rgb(r.rock);for(const p of r.points)if(p.rock===r.rock)dot(p,2.8);c.globalAlpha=1;
   if(r.scan){const b=r.scan.best,t=b.chi*Math.PI/180,X=Math.cos(t)*b.sign,Y=Math.sin(t)*b.sign,z=r.alarm.cut*k;c.strokeStyle=K.css('--text');c.lineWidth=1.5;c.beginPath();c.moveTo(f.X(z*X-9*Y),f.Y(z*Y+9*X));c.lineTo(f.X(z*X+9*Y),f.Y(z*Y-9*X));c.stroke()}
   if(box){c.strokeStyle='#d9660b';c.lineWidth=2;c.strokeRect(f.X(box[0]*k),f.Y(box[3]*k),f.X(box[1]*k)-f.X(box[0]*k),f.Y(box[2]*k)-f.Y(box[3]*k))}});f.axes();K.names(f,groups().filter(([q])=>q!==r.rock).slice(0,4).map(([q])=>[R[q],rgb(q)]).concat([[name,rgb(r.rock)]]));
  const list=chosen(),g=image('raWhere',box?list.length.toLocaleString('en')+' points in the frame':'Tops of '+name.toLowerCase(),r.stacks[2],r.level);marks(g,list,'#0a9a4a');g.axes();W.say(box?'In the frame: '+[...list.reduce((m,p)=>m.set(p.rock,(m.get(p.rock)||0)+1),new Map())].sort((a,b)=>b[1]-a[1]).slice(0,4).map(([q,n])=>R[q].toLowerCase()+' '+Math.round(100*n/list.length)+' %').join(', ')+'. Click to clear it.':'Drag a frame in the crossplot to see where its points lie. The line leaves 90 % of the chosen rock on its far side.');
 }
 if(W.tab==='tell'){
  const f=K.plot('raScan','How often a top of '+name.toLowerCase()+' ranks above another',{x:[-90,90],y:[100,50],xlabel:'Rotation χ (°)',ylabel:'Cases of 100'});
  if(r.scan){const l=r.scan.list;K.curve(f,l.length,i=>l[i].chi,i=>100*l[i].score,K.COLOURS[0],2.5);f.inside(c=>{for(const [v,t,o] of [[r.near,'Near stack',14],[r.far,'Far stack',-6]]){c.strokeStyle=K.css('--muted');c.setLineDash([5,4]);c.beginPath();c.moveTo(f.L,f.Y(100*v));c.lineTo(f.L+f.W,f.Y(100*v));c.stroke();c.setLineDash([]);c.fillStyle=K.css('--muted');c.font='10.5px '+K.css('--font');c.fillText(t,f.L+6,f.Y(100*v)+o)}const b=r.scan.best;c.fillStyle=K.COLOURS[0];c.beginPath();c.arc(f.X(b.chi),f.Y(100*b.score),5,0,7);c.fill()})}f.axes();
  const h=(l,lo,hi)=>{const n=new Float64Array(48);for(const v of l){const i=Math.floor((v-lo)/(hi-lo)*48);if(i>=0&&i<48)n[i]++}return n.map(v=>v/l.length)};
  if(r.scan){const t=r.points.filter(p=>p.rock===r.rock).map(r.value),o=r.points.filter(p=>p.rock!==r.rock).map(r.value),m=[...o,...t].map(Math.abs).sort((a,b)=>a-b),x=m[Math.floor(.99*(m.length-1))]*1.1,a=h(t,-x,x),b=h(o,-x,x),g=K.plot('raHist','Best mix at the tops',{x:[-x*k,x*k],y:[Math.max(...a,...b)*108,0],xlabel:'Amplitude (of a strong one)',ylabel:'Share of the tops (%)'});
   g.inside(c=>{for(const [n,tone] of [[b,K.css('--muted')],[a,rgb(r.rock)]]){c.fillStyle=tone;c.globalAlpha=.55;n.forEach((v,i)=>{const x0=g.X((-x+i*x/24)*k),x1=g.X((-x+(i+1)*x/24)*k);c.fillRect(x0,g.Y(100*v),Math.max(1,x1-x0-1),g.T+g.H-g.Y(100*v))})}c.globalAlpha=1;c.strokeStyle=K.css('--text');c.beginPath();c.moveTo(g.X(r.alarm.cut*k),g.T);c.lineTo(g.X(r.alarm.cut*k),g.T+g.H);c.stroke()});g.axes();K.names(g,[[name,rgb(r.rock)],['Other tops',K.css('--muted')]])}else K.message(K.plot('raHist','',{x:[0,1],y:[1,0]}),'Too few tops of this rock.');
 }
 if(W.tab==='curves'){
  const at=r.parts.map(p=>(p.from+p.to)/2),l=groups().filter(([q,v],i)=>v.length>9&&(i<7||q===r.rock)),m=l.map(([q,v])=>[q,[0,1,2].map(s=>100*k*mean(v,p=>p.s[s])),[0,1,2].map(s=>100*k*spread(v,p=>p.s[s]))]),top=Math.max(20,...m.flatMap(([,a,s])=>a.map((v,i)=>Math.abs(v)+s[i]*.5)))*1.1,f=K.plot('raCurve','Mean amplitude of the tops with angle. Bars: half of the spread',{x:[at[0]-3,at[2]+3],y:[top,-top],xlabel:'Angle (°)',ylabel:'Amplitude (% of a strong one)'});
  m.forEach(([q,a,s],n)=>{K.curve(f,3,i=>at[i]+(n-m.length/2)*.12,i=>a[i],rgb(q),q===r.rock?4:2);f.inside(c=>{c.strokeStyle=rgb(q);c.lineWidth=1;for(let i=0;i<3;i++){const x=f.X(at[i]+(n-m.length/2)*.12);c.beginPath();c.moveTo(x,f.Y(a[i]-s[i]/2));c.lineTo(x,f.Y(a[i]+s[i]/2));c.stroke()}})});f.inside(c=>{c.strokeStyle=K.css('--line2');c.beginPath();c.moveTo(f.L,f.Y(0));c.lineTo(f.L+f.W,f.Y(0));c.stroke()});f.axes();K.names(f,m.map(([q])=>[R[q],rgb(q)]));
 }
};
{const cv=$('raCross');cv.style.cursor='crosshair';cv.style.touchAction='none';cv.addEventListener('pointerdown',e=>{const p=run&&frame?.at(e);if(!p||e.button)return;pull=p;box=null;cv.setPointerCapture(e.pointerId)});cv.addEventListener('pointermove',e=>{const p=pull&&frame.at(e);if(!p)return;const s=run.level;box=[Math.min(p.x,pull.x)*s,Math.max(p.x,pull.x)*s,Math.min(p.y,pull.y)*s,Math.max(p.y,pull.y)*s];W.redraw()});cv.addEventListener('pointerup',()=>{pull=null;W.redraw()})}
for(const id of ['raNear','raFar','raBest','raWhere'])studioDisplays.add('#'+id,{name:'Angle stacks',fields:look.fields});
W.hooks.change=e=>{if(e.target.id==='raRock'){judge();W.redraw()}else if(run&&e.target.id.startsWith('ra'))W.guard(start)()};W.hooks.tab=()=>{W.say('');W.redraw()};
W.hooks.open=()=>{rocks();if(run?.model!==D&&!$('raRun').disabled){run=null;if(!why())W.guard(start)()}};W.hooks.close=()=>{if($('raRun').disabled){job++;$('raRun').disabled=false}};
W.click('raRun',start);
W.click('raCsv',()=>K.csv('tops-by-angle.csv',[['distance_m','depth_m','time_ms','rock','rock_above','thickness_m','near','mid','far','intercept','gradient'],...run.points.map(p=>[(p.i*run.g.dx).toFixed(1),p.j*run.g.dz,(p.u*dt*1000).toFixed(1),R[p.rock],R[p.over],p.thick,...[...p.s,p.a,p.b].map(v=>v.toPrecision(5))])]));
W.click('raSegy',()=>{for(const [q,s] of run.stacks.entries()){const p=run.parts[q],n=['near','mid','far'][q];download('stack-'+n+'.sgy',[waveSegy(Array.from({length:run.g.nx},(_,i)=>({id:1,ffid:1,channel:i+1,offset:0,sx:i*run.g.dx,sy:0,gx:i*run.g.dx,gy:0,sourceDepth:0,receiverDepth:0,data:s.subarray(i*run.ns,(i+1)*run.ns)})),run.ns,dt*1000,['SYNTHETIC ANGLE STACK IN TWO-WAY TIME, '+n.toUpperCase(),'ANGLES '+p.from.toFixed(1)+' TO '+p.to.toFixed(1)+' DEGREES','EXACT PLANE-WAVE REFLECTION COEFFICIENTS'])],'application/octet-stream')}});
W.click('raOpen',async()=>{W.say('Building a delta with gas, oil and brine…');await studioEarthLibrary.build('growth-delta',{detail:'Quick',section:'convolution'});W.say('');rocks();await start()});
W.click('raUse',async()=>{const p=A.ranges(K.read('raFrom'),K.read('raTo'))[2];W.close();await K.apply({modelMethod:'psf',engineDensity:'Model',angleStack:'On',angleFrom:Math.round(p.from),angleTo:Math.round(p.to)})});
return {open:W.open,start,pick:W.pick,get run(){return run},box:W.box};
})();
window.studioAngles=studioAngles;

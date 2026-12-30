/* The equation engine: a wave equation is written as text, becomes code, and shoots the present earth. */
const studioEquations=(()=>{
'use strict';
const K=studioKit,F=K.field,X=waveEquation,KEY='seismodel.equation.v1',LIMIT=12000,FINE={fast:2.8,normal:3.6,fine:5};
let run=null,kept=null,worker=null,going=false,frame=0,playing=0,pointing=.6;
const saved=(()=>{try{return localStorage.getItem(KEY)}catch{return null}})();
const W=K.dialog({id:'equationWindow',title:'Equation engine',tabs:[['wave','Wave'],['record','Record'],['speed','Speeds'],['code','Code']],
 side:F.head('Equations')+F.grid(F.choice('eqExample','Start from',[['','My own'],...X.EXAMPLES.map(e=>[e.id,e.name])],{wide:true,value:saved?'':'acoustic'}))+'<label for="eqText">What moves the waves</label><textarea id="eqText" rows="11" spellcheck="false" autocomplete="off" wrap="off"></textarea>'+F.note('eqCheck')+
  '<details id="eqWords"><summary>Words you can use</summary><dl><dt>p.tt = …</dt><dd>A wave p, by its second change with time. Up to six waves.</dd><dt>dx( ) dz( )</dt><dd>Change along the line and with depth.</dd><dt>p.t</dt><dd>Change of p with time, for loss.</dd><dt>source</dt><dd>The wavelet at the shot.</dd><dt>vp vs rho</dt><dd>The rock of your earth, in m/s and g/cm³.</dd><dt>epsilon delta dip</dt><dd>Its anisotropy. Dip is in radians.</dd><dt>x z</dt><dd>The place, in m.</dd><dt>name = …</dt><dd>A value or a part of an equation, used below it.</dd><dt>record = …</dt><dd>What the receivers and the movie show. Otherwise the first wave.</dd><dt>sqrt exp log sin cos abs min max</dt><dd>For rock and numbers.</dd></dl></details>'+
  F.head('Shot')+F.grid(F.number('eqHz','Peak frequency (Hz)',10,{min:1,max:60}),F.number('eqTime','Record (s)',2,{min:.1,max:10}),F.number('eqShot','Shot at (km)','',{min:0,empty:'Middle'}),F.number('eqDeep','Shot depth (m)',20,{min:0}),F.number('eqListen','Receiver depth (m)',20,{min:0}),F.number('eqEvery','Receiver every (m)',25,{min:2,max:1000}))+
  F.head('Earth')+F.grid(F.number('eqFrom','From (km)',0,{min:0}),F.number('eqTo','To (km)','',{min:0,empty:'End'}),F.number('eqDown','Down to (km)','',{min:.1,empty:'Bottom'}),F.choice('eqTop','At the top',[['zero','The wave is zero'],['absorb','Absorbing']],{hint:'Zero is the sea surface for a pressure. For a displacement it is a rigid lid'}),F.choice('eqFine','Grid',[['fast','Fast'],['normal','Normal'],['fine','Fine']],{value:'normal'}))+F.note('eqPlan'),
 main:'<div data-in="wave" class="skPair" style="grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto">'+F.plot('eqMovie','Wave in the earth')+'<div class="eqPlay">'+F.button('eqPlayButton','Play')+'<input type="range" id="eqFrame" min="0" max="0" value="0" aria-label="Time of the movie"><output id="eqAt"></output></div></div><div data-in="record" class="skPair skRow" id="eqRecords">'+F.plot('eqRecord','Record')+F.plot('eqKept','Kept record')+F.plot('eqOff','Difference')+'</div><div data-in="speed" class="skPair skRow">'+F.plot('eqFan','Speed in every direction')+F.plot('eqAngle','Speed with angle')+'</div><div data-in="code" id="eqCodeBox"><p id="eqCodeNote"></p><pre id="eqCode" tabindex="0"></pre></div>',
 foot:F.button('eqSaveCode','Save the code')+F.button('eqSaveText','Save the equations')+F.button('eqCsv','Save the record')+F.button('eqKeep','Keep to compare',{hint:'Keeps this record. The next one is shown beside it with the difference'})+F.button('eqStop','Stop')+F.button('eqRun','Shoot',{main:true})});
const say=(v,d=3)=>K.fmt(v,d),box=$('eqText'),compiled=()=>X.compile(box.value);
/* Earth */
function setup(){
 if(!D)throw Error('Generate a model first.');const c=D.c,all=(c.nx-1)*c.dx,G=c.importGrid,bottom=G?(G.nz-1)*G.dz:c.maxDepth,opt=(id,v)=>$(id).value===''?v:1000*K.read(id),from=Math.min(1000*K.read('eqFrom'),all-100),to=Math.min(all,opt('eqTo',Math.min(all,from+LIMIT))),depth=Math.min(bottom,opt('eqDown',Math.min(bottom,6000)));if(!(to-from>=100))throw Error('The part of the earth is too short.');
 const shot=$('eqShot').value===''?(to-from)/2:1000*K.read('eqShot')-from,deep=K.read('eqDeep'),listen=K.read('eqListen');if(shot<0||shot>to-from)throw Error('The shot lies outside this part of the earth.');if(Math.max(deep,listen)>depth)throw Error('The shot or the receivers lie below the model.');
 return {c,y:c.ny>1?K.clip(Math.round(num('iy')||0),0,c.ny-1):0,from,width:to-from,depth,shot,deep,listen,hz:K.read('eqHz'),time:K.read('eqTime'),every:K.read('eqEvery'),top:$('eqTop').value,fine:$('eqFine').value};
}
const KINDS={vp:'velocity',vs:'shear',rho:'density',epsilon:'epsilon',delta:'delta',dip:'dip'},value=(c,G,name,col,z)=>{const v=earthProperty(KINDS[name],c,col,z);return name==='dip'?v*Math.PI/180:name==='vp'?Math.max(300,v):v||0},column=(c,G,x,y)=>G?{x,y}:earthColumn(c,x,y);
function rocks(s,nx,nz,names){const c=s.c,G=c.importGrid,out=Object.fromEntries(names.map(n=>[n,new Float32Array(nx*nz)])),bottom=(G?(G.nz-1)*G.dz:c.maxDepth)-.01;for(let i=0;i<nx;i++){const x=K.clip((s.from+i*s.width/(nx-1))/c.dx,0,c.nx-1),col=column(c,G,x,s.y);for(let j=0;j<nz;j++)for(const n of names)out[n][i*nz+j]=value(c,G,n,col,Math.min(bottom,j*s.depth/(nz-1)))}return out}
// The slowest and the fastest wave of these equations in this earth set the grid and the absorbing edges.
function plan(s,code){
 const nx=24,nz=40,r=rocks(s,nx,nz,Object.keys(KINDS)),shear=code.used.includes('vs');let slow=1e9,fast=0;for(let k=0;k<nx*nz;k++){const rock={x:s.from+Math.floor(k/nz)*s.width/(nx-1),z:k%nz*s.depth/(nz-1)};for(const n in r)rock[n]=r[n][k];for(const a of [0,.4,.8,1.2,1.57]){const q=X.speeds(code.meaning,rock,a);if(q.grows)throw Error('These equations grow without limit in rock with vp '+say(rock.vp)+' m/s at '+say(rock.z)+' m. Check the signs, and that epsilon is not below delta.');for(const v of q.list){fast=Math.max(fast,v);if(shear||v>.45*q.list[0])slow=Math.min(slow,v)}}}
 if(!(fast>0))throw Error('No wave moves in these equations.');const h0=slow/(2.5*s.hz*FINE[s.fine]),g={};g.nx=Math.max(21,Math.ceil(s.width/h0)+1);g.h=s.width/(g.nx-1);g.nz=Math.max(11,Math.round(s.depth/g.h)+1);g.pad=20;const sample=[.001,.002,.004].findLast(v=>v<=1/(10*s.hz))||.001;Object.assign(g,{hz:s.hz,record:s.time,sample,top:s.top,vmax:fast,x0:s.from});g.shot={x:s.shot,z:s.deep};g.receivers=Array.from({length:Math.min(2000,Math.floor(s.width/s.every)+1)},(_,i)=>({x:i*s.every,z:s.listen}));
 const cells=(g.nx+48)*(g.nz+48);g.steps=Math.ceil((s.time+1.35/s.hz)/Math.min(sample,.55*g.h/fast));g.cells=cells;g.slow=slow;g.work=cells*g.steps*2*(code.temps+code.fields.length*2);if(cells>4e6)throw Error('This takes '+say(cells/1e6)+' million cells. Lower the frequency or take a smaller part of the earth. The slowest wave has '+say(slow)+' m/s.');return g;
}
function check(){
 const n=$('eqCheck');n.classList.remove('skBad');box.removeAttribute('aria-invalid');let code;try{code=compiled();n.textContent='Ready: '+code.fields.length+(code.fields.length>1?' waves':' wave')+', '+code.memory+' derivatives, '+(code.rate?'with loss.':'fourth order in time.')}catch(e){n.textContent=e.message;n.classList.add('skBad');box.setAttribute('aria-invalid','true');$('eqPlan').textContent='';return null}
 try{const g=plan(setup(),code);$('eqPlan').textContent=g.nx+' by '+g.nz+' cells of '+say(g.h)+' m for waves of '+say(g.slow)+' to '+say(g.vmax)+' m/s, about '+g.steps+' steps.'}catch(e){$('eqPlan').textContent=e.message}return code;
}
function dismiss(){if(worker){worker.onmessage=worker.onerror=null;worker.terminate();worker=null}going=false}
async function start(){
 const code=compiled(),s=setup(),g=plan(s,code);studioCheckAllocation(4*g.cells*(code.temps+code.coefficients.length+code.memory*2+code.fields.length*6+4)+g.receivers.length*(g.record/g.sample+1)*4,'The shot');dismiss();stop();going=true;run=null;W.redraw();W.say('Reading the rock…');await K.rest();
 const rock=rocks(s,g.nx,g.nz,code.used.filter(n=>KINDS[n])),back=code.used.includes('vp')?rock.vp:rocks(s,g.nx,g.nz,['vp']).vp,url=URL.createObjectURL(new Blob(['const q=('+waveEquationSource+')();self.onmessage=({data:m})=>{try{const it=q.solve(q.compile(m.text),m.g,m.rock,{frames:120});for(;;){const r=it.next();if(r.done){self.postMessage({result:r.value});return}self.postMessage(r.value)}}catch(e){self.postMessage({error:e.message})}}'],{type:'text/javascript'})),name=$('eqExample').selectedOptions[0].textContent,t=performance.now();
 worker=new Worker(url);URL.revokeObjectURL(url);const text=box.value;worker.onerror=e=>{dismiss();W.say(e.message||'The calculation failed.',true);W.redraw()};
 worker.onmessage=({data:m})=>{if(m.error){dismiss();W.say(m.error,true);W.redraw();return}if(!m.result){W.say(m.done===undefined?m.part+'…':m.part+', '+Math.round(100*m.done)+' %');return}
  dismiss();const r=m.result;run={...r,g,s,code,text,name,rock:back,model:D,level:K.strong(r.traces),loud:0};run.levels=r.movie.map(f=>K.strong(f));run.loud=Math.max(...run.levels);frame=Math.round(r.movie.length*.45);$('eqFrame').max=r.movie.length-1;W.say('Ready in '+say((performance.now()-t)/1000)+' s: '+r.steps+' steps of '+say(1000*r.dt)+' ms.');W.redraw()};
 worker.postMessage({text,g,rock});
}
/* Pictures */
const span=r=>({x:[r.s.from/1000,(r.s.from+r.s.width)/1000],y:[0,r.s.depth/1000],xlabel:'Distance (km)',ylabel:'Depth (km)',L:52,R:10});
function movie(cv){const r=run,f=K.plot(cv,r.name+', '+(frame*r.gap).toFixed(3)+' s',span(r)),u=r.movie[frame],top=1.1*Math.max(r.levels[frame],.05*r.loud),g=r.g;K.cells(f,r.mx,r.mz,(i,j)=>{const k=i*r.mz+r.mz-1-j,a=Math.round(i*(g.nx-1)/(r.mx-1)),b=Math.round((r.mz-1-j)*(g.nz-1)/(r.mz-1)),c=velocityColor(r.rock[a*g.nz+b]),v=K.clip(u[k]/top,-1,1),w=Math.min(1,Math.abs(v)**.7),t=v>0?20:255;return c.map(q=>Math.round((.45*q+110)*(1-w)+t*w))},true);f.axes()}
function record(id,title,r,get){const f=K.plot(id,title,{x:[r.s.from/1000,(r.s.from+(r.g.receivers.length-1)*r.s.every)/1000],y:[0,r.g.record],xlabel:'Receiver (km)',ylabel:'Time (s)',L:46,R:8});K.seismic(f,get,r.g.receivers.length,r.ns,{level:.22*(kept||r).level});f.axes()}
const same=()=>kept&&run&&kept.ns===run.ns&&kept.traces.length===run.traces.length&&kept.s.every===run.s.every&&kept.s.from===run.s.from&&kept.model===run.model,at=r=>(i,j)=>r.traces[i*r.ns+j];
// Both records have one size when they show different quantities, so the best factor is taken out first.
function gain(){let a=0,b=0;for(let i=0;i<run.traces.length;i++){a+=run.traces[i]*kept.traces[i];b+=run.traces[i]**2}return b?a/b:1}
function speed(){
 const code=run?.code||compiled(),s=run?.s||setup(),x=.5,z=pointing*s.depth,c=s.c,G=c.importGrid,col=column(c,G,K.clip((s.from+x*s.width)/c.dx,0,c.nx-1),s.y),rock={x:s.from+x*s.width,z};for(const n in KINDS)rock[n]=value(c,G,n,col,Math.min(z,(G?(G.nz-1)*G.dz:c.maxDepth)-.01));
 const n=code.fields.length,all=Array.from({length:181},(_,i)=>X.speeds(code.meaning,rock,(i-90)*Math.PI/180).list),lines=Math.max(...all.map(l=>l.length)),top=1.08*Math.max(...all.flat())/1000,f=K.plot('eqFan','Fronts after one second, rock at '+say(z)+' m',{x:[-top,top],y:[0,top],xlabel:'km',ylabel:'km down',L:46,R:10}),f2=K.plot('eqAngle','Speed with angle',{x:[-90,90],y:[top,0],xlabel:'Angle from the vertical (degrees)',ylabel:'km/s',L:46,R:10});
 // The front that is seen moves with the group velocity: v n + v'(angle) t.
 for(let l=0;l<lines;l++){const v=all.map(q=>(q[l]??NaN)/1000),colour=K.COLOURS[l%8];f.inside(g=>{g.strokeStyle=colour;g.lineWidth=2.2;g.beginPath();let on=false;for(let i=1;i<180;i++){const a=(i-90)*Math.PI/180,d=(v[i+1]-v[i-1])/2*180/Math.PI,x=v[i]*Math.sin(a)+d*Math.cos(a),y=v[i]*Math.cos(a)-d*Math.sin(a);if(!Number.isFinite(x+y)){on=false;continue}g[on?'lineTo':'moveTo'](f.X(x),f.Y(y));on=true}g.stroke()});K.curve(f2,181,i=>i-90,i=>v[i],colour,2.2)}
 f.axes();f2.axes();
}
W.hooks.draw=()=>{
 const r=run,ok=!!r;$('eqRun').disabled=going;$('eqStop').disabled=!going;for(const id of ['eqCsv','eqKeep','eqPlayButton','eqFrame'])$(id).disabled=!ok;
 if(W.tab==='wave'){if(!ok){K.message(K.plot('eqMovie','',{x:[0,1],y:[0,1]}),going?'Shooting…':'Press Shoot.');$('eqAt').textContent='';return}$('eqFrame').value=frame;$('eqAt').textContent=(frame*r.gap).toFixed(3)+' s';movie('eqMovie')}
 else if(W.tab==='record'){const both=same();$('eqKept').hidden=$('eqOff').hidden=!both;$('eqRecords').style.gridTemplateColumns=both?'repeat(3,minmax(0,1fr))':'minmax(0,1fr)';if(!ok){K.message(K.plot('eqRecord','',{x:[0,1],y:[0,1]}),going?'Shooting…':'Press Shoot.');return}
  if(!both){const k=kept;kept=null;record('eqRecord',r.name,r,at(r));kept=k}else{const q=gain();let e=0,s=0;for(let i=0;i<r.traces.length;i++){e+=(q*r.traces[i]-kept.traces[i])**2;s+=kept.traces[i]**2}record('eqRecord',r.name,r,(i,j)=>q*r.traces[i*r.ns+j]);record('eqKept','Kept: '+kept.name,kept,at(kept));W.say('Compare like with like: a pressure with a pressure. For the elastic equations write record = -(sxx + szz)/2.');record('eqOff','Difference, '+Math.round(100*Math.sqrt(e/s))+' %',r,(i,j)=>q*r.traces[i*r.ns+j]-kept.traces[i*r.ns+j])}}
 else if(W.tab==='speed')speed();
 else{const code=compiled();$('eqCodeNote').textContent='Written by the engine for one step. '+code.fields.map(f=>f.name+(f.at?' sits half a cell '+['','to the side','down','to the side and down'][f.at]:' sits on the nodes')).join(', ')+'.';$('eqCode').textContent=code.step}
};
function stop(){clearInterval(playing);playing=0;$('eqPlayButton').textContent='Play'}
W.click('eqPlayButton',()=>{if(playing)return stop();$('eqPlayButton').textContent='Pause';playing=setInterval(()=>{if(!run)return stop();frame=(frame+1)%run.movie.length;W.redraw()},50)});
$('eqFrame').oninput=()=>{stop();frame=+$('eqFrame').value;W.redraw()};W.hooks.close=stop;
W.click('eqRun',start);W.click('eqStop',()=>{dismiss();W.say('Stopped.');W.redraw()});
W.click('eqKeep',()=>{kept=run;W.say('Kept. Change the equations and shoot again.')});
const save=(name,t)=>download(name,[t],'text/plain');
W.click('eqSaveText',()=>save('wave_equation.txt',box.value));
W.click('eqSaveCode',()=>{const c=compiled();save('wave_equation_step.js','// Wave equation:\n'+box.value.split('\n').map(l=>'//   '+l).join('\n')+'\n// Cells k = i*N + j, i along the line, j down. H is one over the cell size. A and B are the numbers of the absorbing edges.\n// Coefficients: '+c.coefficients.map((q,i)=>'C'+i+' = '+X.text(q.tree)).join(', ')+'\nexport function step(U,V,S,C,T,O,N,X,H,E,M,W){\n'+c.step+'}\n')});
W.click('eqCsv',()=>{const r=run;K.csv('equation_record.csv',[['time_s',...r.g.receivers.map(q=>'x_'+(r.s.from+q.x).toFixed(1)+'_m')],...Array.from({length:r.ns},(_,j)=>[(j*r.g.sample).toFixed(4),...r.g.receivers.map((_,i)=>r.traces[i*r.ns+j].toExponential(5))])])});
$('eqFan').onclick=e=>{const b=$('eqFan').getBoundingClientRect();pointing=K.clip((e.clientY-b.top)/b.height,.02,.98);W.redraw()};
let later=0;const example=()=>{const e=X.EXAMPLES.find(q=>q.id===$('eqExample').value);if(e){box.value=e.text;$('eqTop').value=e.id==='elastic'?'absorb':'zero'}};
W.hooks.input=e=>{if(e.target===box){$('eqExample').value='';try{localStorage.setItem(KEY,box.value)}catch{}clearTimeout(later);later=setTimeout(()=>{check();if(W.tab==='code')W.redraw()},250)}};
W.hooks.change=e=>{if(e.target.id==='eqExample')example();check();W.redraw()};W.hooks.tab=()=>W.redraw();
if(saved)box.value=saved.slice(0,8000);else example();
W.hooks.open=()=>check();
K.report.push({id:'equation',name:'Shot of my equations',when:()=>!!run&&!going,make(p,add,picture){p.heading('Shot of my equations').text(run.text);picture(K.onPaper(1200,620,c=>movie(c)),'The wave in the earth')}});
return {open:()=>W.open(),get run(){return run},get going(){return going},check};
})();

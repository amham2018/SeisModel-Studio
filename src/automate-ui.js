/* Automate: one script, many runs, and the answers side by side. */
const studioAutomate=window.studioAutomate=(()=>{
'use strict';
const A=automateScript,K=studioKit,F=K.field,fmt=K.fmt,KEY='seismodel.scripts.v1',make=(t,o={},...k)=>{const n=Object.assign(document.createElement(t),o);n.append(...k);return n};
const ready={
 'Frequency and thin beds':'# The same earth with sharper and sharper waves\nPeak frequency {10, 20, 35, 50} Hz\nNo noise',
 'Frequency against noise':'# When does noise hide the beds?\nPeak frequency {15, 40} Hz\nRandom noise {0, 15, 40} %',
 'One survey, four earths':'# The same wavelet and noise on four kinds of geology\nBuild {salt, delta, rift, carbonate}\nPeak frequency 25 Hz\nRandom noise 8 %',
 'Absorption with depth':'# Low Q takes the high frequencies away\nAbsorption Q (0 = off) = {0, 200, 80, 30}\nNo noise',
 'Depth of the source':'# Every depth has its own ghost\nSource ghost strength (%) = 80\nGun depth (m) = {3, 6, 12, 25}',
 'Thickness of a gas sand':'# How thin can a gas sand be?\nAdd a gas sand {10, 25, 50, 100} m thick, 1500 m deep\nNo noise',
 'Shots at two frequencies':'# Real waves, acoustic and elastic\nShoot at 4 km with {acoustic, elastic} waves at {3, 5} Hz'
};
let own={};try{own=JSON.parse(localStorage.getItem(KEY))||{}}catch{}
const W=K.dialog({id:'automateWindow',title:'Automate',tabs:[['pictures','Pictures'],['chart','Chart'],['table','Table']],
 side:F.grid(F.choice('auPick','Script',[],{wide:true}))+'<label class="wide" style="display:block">Steps, one in each line<textarea id="auText" rows="9" spellcheck="false" maxlength="4000"></textarea></label>'+F.note('auNote')+F.button('auRecord','Record what I change',{hint:'Change settings in the main window. They become steps of the script.'})+F.button('auStore','Save script')+F.button('auDrop','Delete script')+'<p>Write what you would say to the assistant, or a setting with its value: <i>Absorption Q (0 = off) = 80</i>. Braces repeat the script: <i>{10, 20, 40} Hz</i>, <i>{10 to 50 by 10} Hz</i>. Two braces make every combination.</p>',
 view:F.choice('auView','Show',[['seismic','Seismic'],['earth','Earth, P velocity'],['shot','Shot record']],{data:'data-in="pictures"'})+F.tick('auSame','Same strength for all',true,{data:'data-in="pictures"'})+F.choice('auOf','Measure',[['events','Reflections per trace'],['rms','Mean strength'],['main','Main frequency or cycle'],['change','Difference from the first run'],['shotChange','Difference of the record'],['seconds','Time of the run']],{data:'data-in="chart"'}),
 main:'<div id="auTiles" data-in="pictures"></div><div data-in="chart" style="flex:1;min-height:0;display:flex">'+F.plot('auChart','Measure of every run','style="flex:1;min-width:0"')+'</div><div id="auTable" data-in="table" style="overflow:auto;flex:1"></div>',
 foot:F.button('auRun','Run',{main:true})+F.button('auStop','Stop')+F.button('auBack','Bring this model back')+F.button('auLarge','Show large')+F.button('auCsv','Save table')});
const text=$('auText'),tiles=$('auTiles');let set=null,going=false,stopped=false,chosen=-1,record=null;$('auStop').disabled=true;

/* A setting by the name beside it */
const named=n=>{const l=n.labels?.[0]?.cloneNode(true);if(!l)return n.getAttribute('aria-label')||'';for(const k of l.querySelectorAll('select,input,button,output,textarea,small'))k.remove();return l.textContent.replace(/\s+/g,' ').replace(/[?:]\s*$/,'').trim()};
function fields(){const m=new Map();for(const id of ids){const n=$(id);if(!n?.matches?.('input:not([type=hidden]):not([type=file]),select'))continue;let t=named(n);if(!t)continue;if(m.has(t))t+=' ['+id+']';m.set(t,n)}return m}
const lower=s=>s.toLowerCase().replace(/\s+/g,' ').trim(),shown=n=>n.type==='checkbox'?n.checked?'on':'off':n.localName==='select'?n.selectedOptions[0]?.textContent.trim()||n.value:n.value;
function setting(line,all){
 const k=line.lastIndexOf(' = '),name=line.slice(0,k).trim(),value=line.slice(k+3).trim(),n=[...all].find(([t])=>lower(t)===lower(name))?.[1]||$(name.match(/\[(\w+)\]$/)?.[1]);if(!n)throw Error('no setting is called “'+name+'”.');
 if(n.type==='checkbox')return {do:'set',id:n.id,value:/^(on|yes|true)$/i.test(value),label:name+': '+value};
 if(n.localName==='select'){const o=[...n.options],q=lower(value),f=o.find(p=>lower(p.textContent)===q||lower(p.value)===q)||o.find(p=>lower(p.textContent).startsWith(q));if(!f)throw Error('“'+value+'” is not a choice of '+name+'. There are: '+o.map(p=>p.textContent.trim()).slice(0,12).join('; ')+'.');return {do:'set',id:n.id,value:f.value,label:name+': '+f.textContent.trim()}}
 const v=Number(value);if(value===''||!Number.isFinite(v))throw Error(name+' needs a number.');const lo=n.min===''?-Infinity:+n.min,hi=n.max===''?Infinity:+n.max;if(v<lo||v>hi)throw Error(name+' takes '+(n.min||'any number')+' to '+(n.max||'any number')+'.');return {do:'set',id:n.id,value:v,label:name+': '+v};
}
function understand(){
 const script=A.read(text.value),all=fields(),known=new Map();
 for(const r of script.runs){r.steps=[];for(const l of r.lines){let s=known.get(l.text);if(!s){if(/ = /.test(l.text))try{s=[setting(l.text,all)]}catch(e){throw Error('Line '+l.n+': '+e.message)}else{const p=studioAsk.plan(l.text);if(p.unknown.length||p.problems.length||!p.steps.length)throw Error('Line '+l.n+': '+(p.problems[0]||'I do not know “'+(p.unknown[0]||l.text)+'”.'));if(p.steps.some(q=>['open','undo','ask'].includes(q.do)))throw Error('Line '+l.n+': this step cannot be repeated.');s=p.steps}known.set(l.text,s)}r.steps.push(...s)}}
 return script;
}
const describe=s=>s.runs.length?(s.runs.length===1?'One run.':s.runs.length+' runs: '+s.vary.map(v=>v.values.length).join(' × ')+'.')+(s.runs[0].steps.some(q=>['shoot','compare','invert','stiff'].includes(q.do))?' Shots take most of the time.':''):'Write the first step.';
let wait=0;const look=()=>{clearTimeout(wait);wait=setTimeout(()=>{const n=$('auNote');try{n.textContent=describe(understand());n.classList.remove('skBad')}catch(e){n.textContent=e.message;n.classList.add('skBad')}buttons()},250)};
function picks(now){$('auPick').replaceChildren(new Option('New script',''),...[['Ready scripts',ready],['My scripts',own]].filter(([,l])=>Object.keys(l).length).map(([t,l])=>make('optgroup',{label:t},...Object.keys(l).map(k=>new Option(k,(l===own?'own:':'ready:')+k)))));$('auPick').value=now||''}
const load=v=>{const k=v.slice(v.indexOf(':')+1);text.value=v?(v.startsWith('own:')?own:ready)[k]||'':'';look()};
function buttons(){const t=set?.runs[chosen];$('auRun').disabled=going;$('auStop').disabled=!going;$('auBack').disabled=going||!t?.project;$('auLarge').disabled=!t?.[$('auView').value];$('auCsv').disabled=!set?.runs.some(r=>r.done);$('auDrop').disabled=!$('auPick').value.startsWith('own:');$('auRecord').textContent=record?'End the recording':'Record what I change'}

/* What is kept of every run */
function thin(w,h,get,o){const a=Math.ceil(w/640),b=Math.ceil(h/640),W=Math.floor((w-1)/a)+1,H=Math.floor((h-1)/b)+1,d=new Float32Array(W*H);for(let i=0;i<W;i++)for(let j=0;j<H;j++)d[i*H+j]=get(i*a,j*b);return {w:W,h:H,d,x:i=>o.x0+i*a*o.dx,y:j=>o.y0+j*b*o.dy,xlabel:o.xlabel,ylabel:o.ylabel,rock:o.rock}}
function grab(r,first){
 const c=D.c,ns=c.ns,row=c.ny>1?K.clip(Math.round(num('iy')||0),0,c.ny-1):0,out=c.nout||1,a=new Float32Array(c.nx*ns),step=c.domain==='Depth'?c.maxDepth/(ns-1):c.dt;for(let i=0;i<c.nx;i++){const k=(row*c.nx+i)*out*ns;for(let j=0;j<ns;j++)a[i*ns+j]=D.arr[k+j]}
 const m=A.measure(a,c.nx,ns,step);r.events=m.events;r.rms=m.rms;r.depth=c.domain==='Depth';r.main=r.depth?m.cycles?1/m.cycles:null:1000*m.cycles;r.raw=a;r.change=first?.raw?A.nrms(a,first.raw):0;
 r.seismic=thin(c.nx,ns,(i,j)=>a[i*ns+j],{x0:0,dx:c.dx/1000,y0:0,dy:step,xlabel:'Distance (km)',ylabel:r.depth?'Depth (m)':'Two-way time (ms)'});
 try{const nx=200,nz=150,depth=c.importGrid?(c.importGrid.nz-1)*c.importGrid.dz:c.maxDepth,wide=(c.nx-1)*c.dx,q=studioEquations.rocks({c,y:row,from:0,width:wide,depth},nx,nz,['vp']).vp;r.earth=thin(nx,nz,(i,j)=>q[i*nz+j],{x0:0,dx:wide/1000/(nx-1),y0:0,dy:depth/(nz-1),xlabel:'Distance (km)',ylabel:'Depth (m)',rock:true})}catch{}
 if(r.steps.some(s=>s.do==='shoot')){const id=r.steps.find(s=>s.do==='shoot').volume?'waves3':'wave',p=studioResults.of(id)?.panels()?.[0]||null;if(p&&!p.pixel){const x0=p.x(0),x1=p.x(1),y0=p.y(0),y1=p.y(1);r.shot=thin(p.w,p.h,p.get,{x0,dx:x1-x0,y0,dy:y1-y0,xlabel:p.xlabel,ylabel:p.ylabel});r.shotChange=first?.shot?A.nrms(r.shot.d,first.shot.d):0}}
 r.project=studioProjects.capture();
}
const caption=r=>set.vary.length?r.pick.map((v,i)=>v+(set.vary[i].unit?' '+set.vary[i].unit:'')).join(', '):'One run';
const until=async()=>{for(let k=0;k<2400&&(!D||busy||liveDirty);k++)await new Promise(q=>setTimeout(q,50))};
async function start(){
 if(going)return;if(studioAsk.busy||busy)throw Error('Something is still running. Wait for it or stop it.');if(!D)throw Error('Generate a model first.');
 const s=understand();if(!s.runs.length)throw Error('Write the first step.');for(const r of s.runs)studioAsk.sharper(r.steps);record=null;studioProjects.flush();const was=studioProjects.capture();
 set={...s,name:$('auPick').selectedOptions[0]?.textContent||'Script'};going=true;stopped=false;chosen=-1;buttons();draw();const begin=performance.now();let before=null,bad=0;
 try{
  for(const [i,r] of s.runs.entries()){
   if(stopped)break;r.now=true;tile(i);W.say('Run '+(i+1)+' of '+s.runs.length+(i?', about '+left((performance.now()-begin)/i*(s.runs.length-i))+' to go':'')+'.');const t=performance.now();
   // The same earth again is not built twice.
   const drawn=r.steps.some(q=>['body','traps','swap','faster'].includes(q.do)),e=JSON.stringify(r.steps.filter(q=>q.do==='earth'||q.do==='water')),steps=before===e&&e!=='[]'&&!drawn?r.steps.filter(q=>q.do!=='earth'&&q.do!=='water'):r.steps;before=drawn?null:e;
   try{if(drawn&&e==='[]'){if(!was)throw Error('Save this earth in a project first, or start the script with Build.');if(!await studioApplyProject(was,{history:true}))throw Error('The model could not be brought back.');await until()}await studioAsk.perform(steps);if(!D||busy||liveDirty)throw Error('The model is not ready.');grab(r,s.runs.find(q=>q.done));r.seconds=(performance.now()-t)/1000;r.done=true}catch(x){if(!x||stopped){r.now=false;tile(i);break}r.error=x.message;bad++;before=null}
   r.now=false;if(!W.box.open)W.open();if(chosen<0&&r.done)chosen=i;tile(i);W.redraw();buttons();await K.rest();
  }
 }finally{
  if(was){W.say('Bringing your own model back…');try{await studioApplyProject(was,{history:true});await until()}catch{}}going=false;
  const n=s.runs.filter(r=>r.done).length;if(!W.box.open)W.open();W.say((stopped?'Stopped. ':'')+n+' of '+s.runs.length+' runs in '+left(performance.now()-begin)+'.'+(bad?' '+bad+' did not work. Point at the picture to see why.':'')+(was?' Your model is as it was.':''));draw();buttons();
 }
}
const left=ms=>ms<9e4?Math.max(1,Math.round(ms/1000))+' s':ms<54e5?Math.round(ms/6e4)+' min':fmt(ms/36e5,2)+' h';

/* Pictures */
const level=()=>{const k=$('auView').value,all=set.runs.map(r=>r[k]).filter(Boolean);if(!all.length)return null;if(k==='earth'){let lo=1/0,hi=0;for(const p of all)for(const v of p.d){lo=Math.min(lo,v);hi=Math.max(hi,v)}return [lo,hi]}return $('auSame').checked?Math.max(...all.map(p=>K.strong(p.d))):0};
let shade=null;
function paint(cv,p,top){if(!p)return;const w=cv.width=Math.min(420,Math.max(160,p.w)),h=cv.height=Math.round(w*.62),g=cv.getContext('2d'),im=new ImageData(w,h),lut=paletteLUT(),t=p.rock?0:top||K.strong(p.d);
 for(let x=0;x<w;x++){const i=Math.min(p.w-1,Math.floor(x*p.w/w));for(let y=0;y<h;y++){const v=p.d[i*p.h+Math.min(p.h-1,Math.floor(y*p.h/h))],q=p.rock?K.clip((v-top[0])/(top[1]-top[0]||1),0,1):K.clip(.5+v/(2*t||1),0,1),o=(y*w+x)*4;if(p.rock){const s=K.earthy(q);im.data[o]=s[0];im.data[o+1]=s[1];im.data[o+2]=s[2]}else{const k=Math.round(q*255)*3;im.data[o]=lut[k];im.data[o+1]=lut[k+1];im.data[o+2]=lut[k+2]}im.data[o+3]=255}}g.putImageData(im,0,0)}
function tile(i){const r=set.runs[i],b=tiles.children[i];if(!b)return;b.setAttribute('aria-pressed',String(i===chosen));const s=b.lastChild;s.textContent=caption(r);b.dataset.state=r.now?'now':r.done?'done':r.error?'bad':'';b.title=r.error||'';const p=r[$('auView').value];paint(b.firstChild,p,p&&shade);if(r.now)s.textContent+=', running…';if(r.error)s.textContent+=': '+r.error;else if(r.done&&!p)s.textContent+=', no record in this script'}
function draw(){
 if(!set){tiles.replaceChildren(make('p',{className:'auEmpty',textContent:'Choose a ready script or write your own, and press Run. Each run becomes a picture here.'}));return}
 if(tiles.children.length!==set.runs.length||tiles.querySelector('.auEmpty'))tiles.replaceChildren(...set.runs.map((r,i)=>make('button',{type:'button',className:'auTile',onclick(){chosen=i;draw();buttons()},ondblclick:()=>large()},make('canvas',{width:210,height:130}),make('span'))));
 shade=level();set.runs.forEach((_,i)=>tile(i));table();if(W.tab==='chart')chart();
}
const HEAD=()=>{const d=set.runs.find(r=>r.done)?.depth,s=set.runs.some(r=>r.shot);return [['events','Reflections per trace',3],['rms','Mean strength',3],['main',d?'Length of a cycle (m)':'Main frequency (Hz)',3],['change','Difference from the first run (%)',3],...(s?[['shotChange','Difference of the record (%)',3]]:[]),['seconds','Time (s)',2]]};
const rows=()=>set.runs.map(r=>[...r.pick,...HEAD().map(([k,,d])=>r.done?fmt(r[k],d):r.error?'–':''),r.error||'']);
function table(){K.table($('auTable'),[...set.vary.map(v=>v.name+(v.unit?' ('+v.unit+')':'')),...HEAD().map(h=>h[1]),'Note'],rows())}
function chart(){
 const k=$('auOf').value,name=HEAD().find(h=>h[0]===k)?.[1]||$('auOf').selectedOptions[0].textContent,done=set?.runs.filter(r=>r.done&&Number.isFinite(r[k]))||[];if(!done.length)return K.message(K.plot('auChart',name,{x:[0,1],y:[1,0]}),set?'This script has no such measure.':'Run a script first.');
 const number=v=>v.values.every(q=>Number.isFinite(Number(q)))&&v.values.length>1,x=set.vary.findIndex(number),hi=Math.max(...done.map(r=>r[k]))*1.08||1;
 if(x>=0){const v=set.vary[x],at=v.values.map(Number),lo=Math.min(...at),up=Math.max(...at),pad=(up-lo)*.05||1,f=K.plot('auChart',name,{x:[lo-pad,up+pad],y:[hi,0],xlabel:v.name+(v.unit?' ('+v.unit+')':''),ylabel:name,L:66}),sets=new Map();
  for(const r of done){const key=r.pick.map((q,i)=>q+(set.vary[i].unit?' '+set.vary[i].unit:'')).filter((_,i)=>i!==x).join(', ');if(!sets.has(key))sets.set(key,[]);sets.get(key).push([Number(r.pick[x]),r[k]])}let i=0;const list=[];for(const [t,l] of sets){l.sort((a,b)=>a[0]-b[0]);const colour=K.COLOURS[i++%K.COLOURS.length];K.curve(f,l.length,j=>l[j][0],j=>l[j][1],colour);f.inside(c=>{c.fillStyle=colour;for(const [a,b] of l){c.beginPath();c.arc(f.X(a),f.Y(b),4,0,7);c.fill()}});if(t)list.push([t,colour])}f.axes();if(list.length>1&&list.length<9)K.names(f,list);return}
 const f=K.plot('auChart',name,{x:[0,hi],y:[0,done.length],xlabel:name,L:170}),{c}=f;c.font='12px '+K.css('--font');done.forEach((r,i)=>{const y=f.Y(i+.2),h=Math.min(34,f.Y(i+.8)-y);c.fillStyle=K.COLOURS[1];c.fillRect(f.L,y,f.X(r[k])-f.L,h);c.fillStyle=K.css('--text');c.textAlign='right';let t=caption(r);while(t.length>4&&c.measureText(t).width>156)t=t.slice(0,-2);c.fillText(t===caption(r)?t:t+'…',f.L-8,y+h/2+4);c.textAlign='left';const s=fmt(r[k]),w=c.measureText(s).width;if(f.X(r[k])+w+10<f.L+f.W)c.fillText(s,f.X(r[k])+6,y+h/2+4);else{c.fillStyle='#fff';c.fillText(s,f.X(r[k])-w-6,y+h/2+4)}});
}
const panelOf=(r,k)=>{const p=r[k],t=K.strong(p.d);let lo=-t,hi=t;if(p.rock){lo=1/0;hi=0;for(const v of p.d){lo=Math.min(lo,v);hi=Math.max(hi,v)}}return {title:caption(r),w:p.w,h:p.h,get:(i,j)=>p.d[i*p.h+j],x:p.x,y:p.y,xlabel:p.xlabel,ylabel:p.ylabel,lo,hi,...(p.rock?{color:K.earthy}:{})}};
function large(){const r=set?.runs[chosen],k=$('auView').value;if(r?.[k])studioResults.send('Automate: '+caption(r),[panelOf(r,k)])}

/* Recording: the difference between the settings before and after */
const snap=()=>({earth:D?.c.importGrid?.benchmarkId||'',at:new Map([...fields()].map(([t,n])=>[t,shown(n)]))});
function endRecord(){const was=record,now=snap(),out=[];record=null;if(now.earth&&now.earth!==was.earth){const e=earthModels.parse(now.earth);if(e)out.push('Build '+earthModels.recipes[e.name].name+(e.water!==undefined&&e.water!==null?' in '+e.water+' m of water':''))}for(const [t,v] of now.at)if(was.at.has(t)&&was.at.get(t)!==v)out.push(t+' = '+v);if(out.length)text.value=(text.value.trim()?text.value.trimEnd()+'\n':'')+out.join('\n');W.say(out.length?out.length+(out.length>1?' steps':' step')+' recorded. Put braces around a value to repeat with others.':'No setting was changed.');look()}
W.click('auRecord',()=>{if(record)return endRecord();if(!D||busy||liveDirty)throw Error('Wait until the model is up to date.');record=snap();buttons();W.close();$('status').textContent='Recording. Change what you like, then open Automate again.'});
W.click('auRun',start);W.click('auStop',()=>{stopped=true;studioAsk.stop();W.say('Stopping…')});W.click('auLarge',large);
W.click('auBack',async()=>{const r=set.runs[chosen];if(!await studioApplyProject(r.project,{history:true}))throw Error('This model could not be brought back.');W.close()});
W.click('auCsv',()=>K.csv('automate.csv',[[...set.vary.map(v=>v.name+(v.unit?' ('+v.unit+')':'')),...HEAD().map(h=>h[1]),'Note'],...set.runs.map(r=>[...r.pick,...HEAD().map(([k])=>r.done?r[k]??'':''),r.error||''])]));
W.click('auStore',()=>{if(!text.value.trim())throw Error('Write the first step.');const old=$('auPick').value,name=(prompt('Name of the script',old.startsWith('own:')?old.slice(4):'')||'').trim().slice(0,60);if(!name)return;own[name]=text.value;localStorage.setItem(KEY,JSON.stringify(own));picks('own:'+name);buttons();W.say('Saved on this computer.')});
W.click('auDrop',()=>{const k=$('auPick').value.slice(4);if(!confirm('Delete the script “'+k+'”?'))return;delete own[k];localStorage.setItem(KEY,JSON.stringify(own));picks('');load('');W.say('Deleted.')});
W.hooks.input=e=>{if(e.target===text)look()};W.hooks.change=e=>{if(e.target.id==='auPick')load(e.target.value);else if(['auView','auSame','auOf'].includes(e.target.id)){draw();buttons()}};W.hooks.draw=()=>{if(W.tab==='chart')chart()};W.hooks.tab=()=>{draw();W.redraw()};
W.hooks.open=()=>{if(record)endRecord();else if(!going)look();draw();buttons()};
picks('ready:Frequency and thin beds');load('ready:Frequency and thin beds');draw();buttons();
K.report.push({id:'automate',name:'Automated runs',when:()=>!!set&&!going&&set.runs.some(r=>r.done),make(p,add,picture){
 const done=set.runs.filter(r=>r.seismic).slice(0,12),n=Math.min(3,done.length),w=420,h=260,cv=make('canvas',{width:n*(w+16),height:Math.ceil(done.length/n)*(h+44)}),g=cv.getContext('2d'),old=shade;g.fillStyle='#fff';g.fillRect(0,0,cv.width,cv.height);const top=Math.max(...done.map(r=>K.strong(r.seismic.d)));
 done.forEach((r,i)=>{const c=make('canvas');paint(c,r.seismic,top);const x=i%n*(w+16),y=Math.floor(i/n)*(h+44);g.drawImage(c,x,y,w,h);g.fillStyle='#17211b';g.font='20px Helvetica, Arial, sans-serif';g.fillText(caption(r).slice(0,44),x,y+h+24)});shade=old;
 p.heading('Automated runs: '+set.name).text(set.lines.map(l=>l.text).join('. '));picture(cv,'Seismic of every run, at the same strength.'+(done.length<set.runs.filter(r=>r.seismic).length?' The first twelve are shown.':''));p.table([...set.vary.map(v=>v.name),...HEAD().map(h=>h[1])].length>7?rows().map(r=>r.slice(0,6)):rows().map(r=>r.slice(0,-1)),[...set.vary.map(v=>v.name),...HEAD().map(h=>h[1])].slice(0,[...set.vary,...HEAD()].length>7?6:undefined))}});
return {open:W.open,understand,use(t,run){const k=Object.keys(ready).find(k=>ready[k]===t);$('auPick').value=k?'ready:'+k:'';text.value=t;look();W.open();if(run)W.guard(start)()},start,get set(){return set},get going(){return going},get text(){return text.value},ready};
})();

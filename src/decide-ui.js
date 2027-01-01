/* Earth to decision: one button runs every study of the model, in order, and lays the answers on one board. */
const studioDecide=window.studioDecide=(()=>{
'use strict';
const K=studioKit,F=K.field,km=v=>K.fmt(v/1000,3)+' km',m=v=>K.fmt(v,Math.abs(v)<100?2:3)+' m',pc=v=>Math.round(100*v)+' %',el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n};let board=null,turn=0,going=false,filled=null;
const STEPS=[['traps','Traps','Where oil and gas would stay',()=>studioTraps.open()],['targets','Targets','Every one, and the chance to see it',()=>{studioStudy.every()}],['volumes','Volumes and risk','How much the best one holds',()=>studioVolumes.open()],['study','Seismic of the target','Does it show, and its fluid',()=>studioStudy.open()],['target','Survey','What has to be shot',()=>studioTarget.open()],['wellplan','Well','The way down to it',()=>studioWellPlan.open()],['image','Shoot and image','The line, shot and migrated',()=>studioEarthRun.open()]];
const W=K.dialog({id:'decideWindow',title:'Earth to decision',
 side:F.head('The model')+F.note('evModel')+F.choice('evFluid','If it has no oil or gas',[['Oil','Fill the traps with oil'],['Gas','Fill the traps with gas'],['Gas over oil','Fill them with gas over oil'],['','Leave it as it is']])+F.grid(F.number('evShare','Traps that are full (%)',60,{min:0,max:100}),F.number('evSeed','Draw',1,{min:1,max:99999}))+F.tick('evAlways','Fill them even if it has some',false)+F.head('Choose the target by')+F.choice('evBy','Best target',[['worth','Volume × chance'],['seen','What seismic shows best'],['size','Volume']])+F.tick('evShoot','Shoot and image the line too',false,'Takes longest')+F.button('evGo','Run everything',{main:true})+F.button('evStop','Stop')+F.note('evPlan'),
 main:'<div id="evSum"></div><div id="evCards"></div><div id="evTable"></div>',foot:F.button('evPdf','Save the report (PDF)',{main:true})+F.button('evSlides','Save slides (PPTX)')});
$('evPlan').textContent='Seven steps, each in its own window. Click a card to open that window with the same target and change anything.';
// The text and the figures that a window writes into the report, in the colours of the screen
async function page(id){const s=K.report.find(r=>r.id===id);if(!s||s.when&&!s.when())return null;const text=[],figures=[],rec=new Proxy({},{get:(_,k)=>k==='then'?undefined:(...a)=>{if(k==='text')text.push(a[0]);return rec}});await K.dark(()=>s.make(rec,(w,h,d,t)=>figures.push([K.onPaper(w,h,d),t]),(cv,t)=>figures.push([cv,t])));return {text,figures}}
function cards(){
 $('evCards').replaceChildren(...STEPS.filter(s=>s[0]!=='image'||$('evShoot').checked).map(([id,name,about,open],i)=>{const q=board?.cards[id],n=el('button','evCard'+(q?.now?' evNow':'')+(q?.failed?' evBad':'')),top=el('div'),no=el('i','',q?.done?'✓':q?.failed?'!':String(i+1));n.type='button';top.append(no,el('b','',name));n.append(top);if(q?.picture)n.append(q.picture);else n.append(el('div','evBlank',q?.now?'Working…':''));n.append(el('span','',q?.failed||q?.said||about));n.disabled=!q?.done;n.onclick=()=>{W.close();open()};return n}))
}
function sum(){const h=$('evSum');if(!board?.verdict)return h.replaceChildren();const v=board.verdict,list=(t,c,a)=>{const d=el('div',c);d.append(el('b','',t));const u=el('ul');for(const x of a)u.append(el('li','',x));d.append(u);return d};h.replaceChildren(el('h3','',v.title),el('p','',v.text),list('For it','evFor',v.good.length?v.good:['Nothing stands out.']),list('Against it','evNot',v.bad.length?v.bad:['Nothing stands out.']))}
function table(){if(!board?.rank)return $('evTable').replaceChildren();const t=K.table($('evTable'),['','Target','Depth','P50','Chance','If seismic shows it','Seismic shows it','Volume × chance'],board.rank.map((r,i)=>[i+1,r.q.name.replace('CO2','CO₂')+', '+km(r.q.x)+(D.c.ny>1?', line '+(D.c.il+r.q.row*D.c.step):''),m(r.q.z),r.p50,pc(r.p),r.then===null?'–':pc(r.then),r.q.chance?pc(r.q.chance.shown):'–',r.risked]));[...t.tBodies[0].rows].forEach((r,i)=>{r.tabIndex=0;r.title='Use this target';if(board.rank[i]===board.best)r.className='evBest';r.onclick=()=>{if(!going)W.guard(()=>follow(board.rank[i]))()}})}
const paint=()=>{cards();sum();table();$('evPdf').disabled=$('evSlides').disabled=going||!board?.verdict;$('evGo').disabled=going;$('evStop').hidden=!going;$('evModel').textContent=D?(D.c.importGrid?.name||(D.c.regional?'Regional map':D.c.structure))+', '+D.c.nx+' × '+D.c.ny+' traces.':'Generate a model first.'};
const small=cv=>{if(!cv)return null;const n=document.createElement('canvas'),c=n.getContext('2d');n.width=720;n.height=Math.round(720*cv.height/cv.width);c.imageSmoothingQuality='high';c.drawImage(cv,0,0,n.width,n.height);return n};
async function step(id,work){const mine=turn;board.cards[id]={now:true};paint();W.say(STEPS.find(s=>s[0]===id)[1]+'…');await K.rest();let q;try{const said=await work();const p=id==='image'?null:await page(id);q={done:true,said,picture:small(p?.figures[0]?.[0])};if(id==='image')q.picture=small(board.shot)}catch(e){if(mine!==turn||!e)throw null;q={failed:e.message}}if(mine!==turn)throw null;board.cards[id]=q;paint();await K.rest();if(mine!==turn)throw null}
const by={worth:r=>r.score*(r.then??r.p),seen:r=>(r.q.chance?.shown||0)*1e15+r.score,size:r=>r.score};
// Everything about one target
async function follow(r){
 if(!board)return;const mine=going?turn:++turn,alone=!going;going=true;board.best=r;for(const id of ['volumes','study','target','wellplan','image'])delete board.cards[id];board.verdict=null;paint();const q=r.q,here={x:q.x,z:q.z};
 try{
  if(D.c.ny>1&&q.row!==num('iy')){const n=$('iy');n.value=q.row;for(const t of ['input','change'])n.dispatchEvent(new Event(t,{bubbles:true}))}
  await step('volumes',async()=>{await studioVolumes.fill(r.i);return 'P50 '+studioVolumes.words().p50+', chance '+pc(studioVolumes.run.p)+'.'});
  await step('study',async()=>(await studioStudy.make(here)).run.sum);
  await step('target',async()=>{const s=studioStudy.run,p=(await studioTarget.make({...here,thin:s?Math.max(5,Math.round(s.b.thick)):undefined,angle:s?.angle})).plan;return K.fmt(p.peak,3)+' Hz, offsets to '+m(p.offset)+', traces every '+m(p.bin)+'.'});
  await step('wellplan',async()=>{const p=(await studioWellPlan.make(here)).plan;return m(p.td)+' long, '+p.pipe.length+' string'+(p.pipe.length>1?'s':'')+' of pipe, '+(n=>n?n+' danger'+(n>1?'s':''):'no dangers')(p.danger.filter(d=>d.level>1).length)+'.'});
  if($('evShoot').checked)await step('image',async()=>{const e=await studioEarthRun.quiet({front(){if(W.box.open)W.close();W.open()},part:f=>W.say('Shooting and imaging the line, '+Math.round(100*f)+' %'),stopped:()=>mine!==turn});if(!e)throw null;board.shot=studioEarthRun.draw(document.createElement('canvas'),e,1200,'slide')||null;return e.shots+' shots at '+e.freq+' Hz. The image agrees with the earth to '+pc(e.match)+'.'});
  verdict(r);W.say('Done. Click a card to go on with it.');
 }catch(e){if(e)W.say(e.message,true);else W.say('Stopped.')}finally{if(mine===turn&&alone)going=false;paint()}
}
function verdict(r){
 const good=[],bad=[],s=studioStudy.run,v=studioVolumes.run,w=studioWellPlan.plan,say=(mark,t)=>(mark===2?good:mark===null?[]:bad).push(t);
 if(s)for(const [q,mark,a] of s.rows)if(!/drilled|offset$/.test(q))say(mark,mark===2?a.replace(/^Yes\. /,''):a);
 if(v){if(v.p>=.3)good.push('The chance that it is there is '+pc(v.p)+(v.then!==null&&v.then>v.p+.05?', and '+pc(v.then)+' once the seismic shows it.':'.'));else bad.push('The chance that it is there is only '+pc(v.p)+'.');if(v.s.spillAt-v.s.contact<1)good.push('It is full to the spill point, so the contact is known.');const d=v.drive[0];if(d&&Math.abs(d[2]-d[1])>.5*v.middle[1])bad.push('The volume hangs on one guess: '+studioVolumes.names[d[0]].toLowerCase()+'.')}
 const c=studioVolumes.worth();if(c)(c.best==='leave'?bad:good).push(c.says+' (Prices: Volumes and risk.)');
 if(w){const d=w.danger.filter(d=>d.level>1);if(d.length)bad.push('The well meets '+d.length+' danger'+(d.length>1?'s':'')+', first: '+d[0].text);else good.push('A straight well reaches it without known dangers.')}
 board.model=D;const words=studioVolumes.words();board.verdict={title:r.q.name.replace('CO2','CO₂')+' at '+km(r.q.x)+', '+m(r.q.z)+' deep'+(board.rank.length>1?', best of '+board.rank.length+' targets':''),text:(s?s.sum+' ':'')+'It '+(v.kind==='co2'?'stores':'gives')+' '+words.p50+' in the middle case, between '+words.p90+' and '+words.p10+'.',good,bad};
}
async function run(){
 if(!D||busy||liveDirty)throw Error('Wait until the model is up to date.');if(D.c.regional)throw Error('This works on detailed earths and grids, not on the regional map.');const mine=++turn;going=true;board={cards:{},rank:null,verdict:null,best:null,shot:null};paint();
 try{
  await step('targets',async()=>{await studioStudy.hunt();return studioStudy.many.list.length+' found.'});const fluid=$('evFluid').value;
  if(!studioStudy.many.list.length||$('evAlways').checked&&fluid&&filled!==D){
   if(!fluid)throw Error('This model has no oil, gas or CO₂.');delete board.cards.targets;
   await step('traps',async()=>{const p=await studioTraps.make({fluid,share:K.read('evShare'),seed:K.read('evSeed')}),n=p.traps.filter(t=>t.full).length;if(!p.take.size)throw Error('The sands of this earth hold nothing. Try another draw.');const s=n+' of '+p.traps.length+' traps hold '+fluid.toLowerCase()+'.';board.trapped=s;return s});if(board.cards.traps.failed)throw Error(board.cards.traps.failed);
   await studioTraps.put();await K.ready();filled=D;await step('targets',async()=>{await studioStudy.hunt();return studioStudy.many.list.length+' found.'});
  }else await step('traps',async()=>{const n=(await studioTraps.make({})).traps.length;return filled===D?board.trapped||'Filled before.':'The model has its own oil or gas. Its sands have '+n+' more traps of size.'});
  if(mine!==turn)throw null;if(!studioStudy.many.list.length)throw Error('No target is large enough.');await studioVolumes.fill(0);board.rank=studioVolumes.rank().sort((a,b)=>by[$('evBy').value](b)-by[$('evBy').value](a));await follow(board.rank[0]);
 }catch(e){if(e)W.say(e.message,true);else W.say('Stopped.')}finally{if(mine===turn)going=false;paint()}
 return board;
}
async function paper(slides){const v=board.verdict;W.say('Making the '+(slides?'slides':'report')+'…');const take=new Set(['decision','traps','targets','volumes','worth','study','target','wellplan']),r=await studioReport.make({title:v.title,author:'',note:v.text,skip:new Set(studioReport.sections().map(s=>s.id).filter(k=>!take.has(k))),slides});if(slides)download('earth-to-decision.pptx',[zipStore(r.files)].flat(),'application/vnd.openxmlformats-officedocument.presentationml.presentation');else download('earth-to-decision.pdf',[r.bytes],'application/pdf');W.say('Saved.')}
K.report.unshift({id:'decision',name:'Earth to decision',when:()=>!!board?.verdict,make(p,add,picture){const v=board.verdict;p.heading('Earth to decision').text(v.text).table([...v.good.map(t=>['For',t]),...v.bad.map(t=>['Against',t])],['',''],[.5,5]);p.table(board.rank.slice(0,12).map((r,i)=>[i+1,r.q.name+' at '+km(r.q.x),m(r.q.z),r.p50,pc(r.p),r.risked]),['','Target','Depth','P50','Chance','Volume × chance'],[.3,2,1,1,1,1.2]);if(board.shot)picture(board.shot,'The line, shot and imaged')}});
W.click('evGo',run);W.click('evStop',()=>{turn++;going=false;W.say('Stopped.');paint()});W.click('evPdf',()=>paper(false));W.click('evSlides',()=>paper(true));W.hooks.open=()=>paint();W.hooks.change=()=>paint();
return {open:W.open,run,follow,paper,get said(){return $('decideWindowStatus').textContent},box:W.box,get board(){return board},get going(){return going},get made(){return board?.verdict&&board.model}};
})();

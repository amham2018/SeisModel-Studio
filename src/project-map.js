/* The map of the project: what feeds what, what is ready, what is older than the model, and one button that brings it all up to date. */
const studioMap=window.studioMap=(()=>{
'use strict';
const K=studioKit,F=K.field,make=(t,o={},...k)=>{const n=Object.assign(document.createElement(t),o);n.append(...k);return n},SVG=(t,a={})=>{const n=document.createElementNS('http://www.w3.org/2000/svg',t);for(const k in a)n.setAttribute(k,a[k]);return n};
const W=K.dialog({id:'mapWindow',title:'Project map',main:'<div id="pmScroll"><div id="pmBoard"><svg id="pmLines" aria-hidden="true"></svg></div></div>',foot:F.button('pmAll','Update everything',{main:true})+F.button('mapStop','Stop')+F.button('pmGallery','Saved data')+F.button('pmHistory','History')});
const board=$('pmBoard'),lines=$('pmLines'),tool=t=>()=>Object.values(studioFunctions).flat().find(q=>q[0]===t)[2](),km=v=>K.fmt(v/1000)+' km',many=(n,a,b=a+'s')=>n+' '+(n===1?a:b),press=id=>$(id).click(),stopped=(id)=>$(id).hidden||$(id).disabled;
let going=false,halt=false;
const C=()=>D?.c,name=()=>{const c=C();return !c?'No model yet':c.importGrid?c.importGrid.name||'Grid':c.regional?'Regional model':c.structure},R=id=>studioResults.of(id)?.state()||'none',stored=k=>studioStore.list.filter(i=>i.folder===k).length;
const fresh=of=>of?of===D?'ready':'old':'none';
const noise=()=>{const c=C();return c&&c.noise>0?'Random '+K.fmt(c.noise)+' %':'None'};
/* column, name, line of text, state, open, [update, still running], fed by */
const nodes={
 wells:{at:[0,0],name:'Wells',say:()=>studioWells.list.length?many(studioWells.list.length,'well'):'Load LAS logs',state:()=>studioWells.list.length?'ready':'none',open:()=>studioWells.open()},
 surfaces:{at:[0,1],name:'Surfaces',say:()=>studioSurfaces.list.length?many(studioSurfaces.list.length,'surface'):'Load horizons',state:()=>studioSurfaces.list.length?'ready':'none',open:()=>studioSurfaces.open()},
 real:{at:[0,2],name:'Real sections',say:()=>studioSections.list.length?many(studioSections.list.length,'section'):'Load SEG-Y',state:()=>studioSections.list.length?'ready':'none',open:()=>studioSections.open()},
 earth:{at:[1,0],name:'Earth',say:name,state:()=>C()?'ready':'none',open:()=>studioEarthLibrary.open(),from:['wells','surfaces','fit'],big:true},
 fit:{at:[1,2],name:'Section to earth',say:()=>studioSectionEarth.made?'Earth made':'Earth from a section',state:()=>studioSectionEarth.made?'ready':'none',open:()=>studioSectionEarth.open(),from:['real']},
 survey:{at:[2,0],name:'Survey',say:()=>C()?many(C().nx*C().ny,'trace')+', '+km((C().nx-1)*C().dx):'',state:()=>C()?'ready':'none',open:()=>studioDesk.go('survey'),from:['earth']},
 wavelet:{at:[2,1],name:'Wavelet',say:()=>C()?K.fmt(C().freq)+' Hz '+(C().wave||''):'',state:()=>C()?'ready':'none',open:()=>studioDesk.go('waves'),from:['earth']},
 noise:{at:[2,2],name:'Noise',say:noise,state:()=>C()?'ready':'none',open:()=>studioDesk.go('noise')},
 section:{at:[3,0],name:'Seismic of the model',say:()=>$('modelMethod').selectedOptions[0]?.textContent.split(/[(:]/)[0].trim()||'',state:()=>D?liveDirty?'old':'ready':'none',open:()=>{studioResults.show(null);W.close()},from:['survey','wavelet','noise'],run:()=>press('run'),working:()=>busy},
 shots:{at:[3,1],name:'Shots',say:()=>R('wave')!=='none'?(studioWaveLab.elastic?'Elastic':'Acoustic'):'Wave equation on the line',state:()=>R('wave'),open:()=>{studioWaves.change('line');studioWaves.open()},from:['survey','wavelet'],run:again=>{studioWaves.change('line');studioWaves.open();again();press('waveRun')},box:'waveLab',working:()=>studioWaveLab.busy},
 volume:{at:[3,2],name:'3D shots',say:()=>'Wave equation in a volume',state:()=>R('waves3'),open:()=>{studioWaves.change('volume');studioWaves.open()},from:['survey','wavelet'],run:again=>{studioWaves.change('volume');studioWaves.open();again();press('w3Run')},box:'waveVolume',working:()=>studioWaveVolume.busy},
 equation:{at:[3,3],name:'Own equations',say:()=>studioEquations.run?studioEquations.run.name||'My equation':'Library of 60',state:()=>studioEquations.run?studioEquations.run.model===D?'ready':'old':'none',open:()=>studioEquations.open(),from:['survey'],run:()=>{studioEquations.open();press('eqRun')},working:()=>studioEquations.going},
 field:{at:[3,4],name:'Field survey',say:()=>'All shots of a survey',state:()=>R('field'),open:()=>studioFieldSurvey.open(),from:['survey','noise'],run:again=>{studioFieldSurvey.open();again();press('fsRun')},box:'fieldSurvey',working:()=>!stopped('fsStop')},
 line:{at:[4,0],name:'Prestack line',say:()=>'Gathers, migration, AVO',state:()=>R('prestack'),open:()=>studioPrestackLine.open(),from:['survey','wavelet'],run:again=>{studioPrestackLine.open();again();press('plRun')},box:'prestackLine',working:()=>!stopped('plStop')},
 reservoir:{at:[4,1],name:'Reservoir, 4D',say:()=>'Repeated surveys',state:()=>R('reservoir'),open:()=>studioReservoirWindow.open(),from:['survey','wavelet'],run:again=>{studioReservoirWindow.open();again();press('rvRun')},box:'reservoirWindow',working:()=>studioReservoirWindow.working},
 outputs:{at:[4,2],name:'Output set',say:()=>'Angles, attributes, impedance',state:()=>R('outputs'),open:()=>studioOutputs.open(),from:['survey','wavelet'],run:again=>{studioOutputs.open();again();press('osRun')},box:'outputSet',working:()=>studioOutputs.working},
 electric:{at:[2,3],name:'Gravity and electrical',say:()=>studioElectric.run?'Resistivity ready':'Other ways to see it',state:()=>studioElectric.run?studioElectric.run.model===D?'ready':'old':'none',open:()=>studioElectric.open(),from:['earth']},
 turn:{at:[4,3],name:'Inversion',say:()=>'Rock from the shots',state:()=>studioTurn.run?.done?'ready':'none',open:()=>studioTurn.open(),from:['equation']},
 nets:{at:[4,4],name:'Neural networks',say:()=>studioNets.result?'Result on view':'Clean, salt, beds',state:()=>studioNets.result?'ready':'none',open:()=>studioNets.open(),from:['section','real']},
 volumes:{at:[2,4],name:'Volumes and risk',say:()=>studioVolumes.made?'P50 '+studioVolumes.words().p50:'What a target holds',state:()=>fresh(studioVolumes.made),open:()=>studioVolumes.open(),from:['earth']},
 near:{at:[2,5],name:'Near surface',say:()=>studioNear.made?'Velocity found':'From first arrivals',state:()=>fresh(studioNear.made),open:()=>studioNear.open(),from:['earth'],run:()=>{studioNear.open();return studioNear.find()},working:()=>!!studioNear.run?.live},
 doubt:{at:[4,6],name:'How sure is the depth?',say:()=>studioDoubt.made?studioDoubt.run.want?'A trap in '+Math.round(100*studioDoubt.run.chance)+' % of the draws':'No trap as mapped':'Chance that a trap closes',state:()=>fresh(studioDoubt.made),open:()=>studioDoubt.open(),from:['earth'],run:()=>studioDoubt.make(),working:()=>false},
 site:{at:[3,5],name:'Shallow site survey',say:()=>{if(!studioSite.made)return 'Boulders and piles';const s=studioSite.stats();return s.found+' of '+s.big+' stones found'},state:()=>fresh(studioSite.made),open:()=>studioSite.open(),from:['survey'],run:()=>studioSite.open()},
 blend:{at:[4,5],name:'Shots at once',say:()=>studioBlend.made?'Taken apart':'Sweeps and two boats',state:()=>studioBlend.made==='line'?R('prestack'):fresh(studioBlend.made),open:()=>studioBlend.open(),from:['survey'],run:()=>{studioBlend.open();return studioBlend.go()}},
 beside:{at:[1,5],name:'Beside the line',say:()=>studioBeside.made?'Sides of the line heard':'What a 2D line hears',state:()=>fresh(studioBeside.made),open:()=>studioBeside.open(),from:['survey'],run:()=>studioBeside.make(),working:()=>studioBeside.working},
 rank:{at:[5,6],name:'Which noise hurts most',say:()=>studioNoiseRank.made?studioNoiseRank.result.rows[0].name+' is the worst':'Noise over a target',state:()=>fresh(studioNoiseRank.made),open:()=>studioNoiseRank.open(),from:['noise'],run:()=>studioNoiseRank.make(),working:()=>studioNoiseRank.working},
 outcrop:{at:[1,4],name:'Outcrop to seismic',say:()=>studioOutcrop.made?studioOutcrop.result.list.map(q=>q.p).join(', ')+' Hz':'Rock at four frequencies',state:()=>fresh(studioOutcrop.made),open:()=>studioOutcrop.open(),from:['earth'],run:()=>studioOutcrop.make(),working:()=>studioOutcrop.working},
 physics:{at:[1,6],name:'Which physics matters',say:()=>studioPhysics.made?studioPhysics.result.rows[0].name+' matters most':'What the target needs',state:()=>fresh(studioPhysics.made),open:()=>studioPhysics.open(),from:['earth'],run:()=>studioPhysics.make(),working:()=>studioPhysics.working},
 overburden:{at:[1,3],name:'What the rock above takes',say:()=>studioOverburden.made?studioOverburden.result.here.all.toFixed(1)+' dB at '+Math.round(studioOverburden.result.o.z)+' m':'Loss by echoes and absorption',state:()=>fresh(studioOverburden.made),open:()=>studioOverburden.open(),from:['earth'],run:()=>studioOverburden.make(),working:()=>studioOverburden.working},
 parts:{at:[2,6],name:'A shot in its parts',say:()=>studioParts.made?'Five parts ready':'Primaries, multiples, ghosts',state:()=>fresh(studioParts.made),open:()=>studioParts.open(),from:['earth'],run:()=>studioParts.make(),working:()=>studioParts.working},
 quakes:{at:[3,6],name:'Small quakes',say:()=>{if(!studioQuakes.made)return 'Which ones are heard';const s=studioQuakes.stats();return s.found+' of '+s.all+' found'},state:()=>fresh(studioQuakes.made),open:()=>studioQuakes.open(),from:['survey'],run:()=>studioQuakes.open()},
 decide:{at:[5,5],name:'Earth to decision',say:()=>studioDecide.made?'Decision ready':'From the model to a well',state:()=>fresh(studioDecide.made),open:()=>studioDecide.open(),from:['volumes','line','doubt']},
 figure:{at:[5,0],name:'Figure and movie',say:()=>'For a paper or a talk',state:()=>'use',open:tool('Figure for a paper'),from:['section','shots','line']},
 report:{at:[5,1],name:'Report',say:()=>'PDF of model and results',state:()=>'use',open:()=>studioReport.open(),from:['section','line','outputs']},
 files:{at:[5,2],name:'SEG-Y and files',say:()=>'For other programs',state:()=>'use',open:()=>studioDesk.go('output'),from:['section','field']},
 training:{at:[5,3],name:'Training data',say:()=>'Many models with labels',state:()=>'use',open:tool('Training data'),from:['section']},
 kept:{at:[5,4],name:'Saved data',say:()=>many(studioStore.list.length,'result')+' on this computer',state:()=>studioStore.list.length?'ready':'none',open:()=>studioGallery.open(''),from:['shots','volume','equation','field']}
};
const HEADS=['Data','Earth','Survey','Waves','Results','Use'],SAID={ready:'Ready',old:'Out of date',none:'Not made yet',use:'',going:'Running…'},X=i=>12+i*204,Y=j=>44+j*96,WIDE=172,HIGH=70;
const state=k=>{const n=nodes[k];try{if(n.working?.())return 'going';const s=n.state();return s==='current'?'ready':s}catch{return 'none'}},cards={};
for(const [i,t] of HEADS.entries()){const h=make('b',{className:'pmHead',textContent:t});h.style.left=X(i)+'px';board.append(h)}
for(const [k,n] of Object.entries(nodes)){
 const open=make('button',{type:'button',className:'pmOpen',onclick:W.guard(async()=>{const shut=['earth','survey','wavelet','noise','files'].includes(k);if(shut)W.close();await n.open()})},make('b',{textContent:n.name}),make('span'),make('small')),card=make('div',{className:'pmCard'},open);card.style.left=X(n.at[0])+'px';card.style.top=Y(n.at[1])+'px';card.dataset.node=k;
 if(n.run){const b=make('button',{type:'button',className:'pmRun',textContent:'Update',onclick:W.guard(()=>update([k]))});b.setAttribute('aria-label','Update '+n.name);card.append(b)}
 for(const t of ['pointerenter','focusin'])card.addEventListener(t,()=>light(k));for(const t of ['pointerleave','focusout'])card.addEventListener(t,()=>light(null));board.append(card);cards[k]=card;
}
// A card lights up with all that it is made from and all that is made from it.
const wires=[];for(const [k,n] of Object.entries(nodes))for(const f of n.from||[]){
 const a=nodes[f].at,b=n.at,up=a[0]===b[0],x0=up?X(a[0])+WIDE/2:X(a[0])+WIDE,y0=up?Y(a[1])+(a[1]>b[1]?0:HIGH):Y(a[1])+HIGH/2,x1=up?X(b[0])+WIDE/2:X(b[0]),y1=up?Y(b[1])+(a[1]>b[1]?HIGH:0):Y(b[1])+HIGH/2,p=SVG('path',{d:up?'M'+x0+' '+y0+'L'+x1+' '+y1:'M'+x0+' '+y0+'C'+(x0+22)+' '+y0+' '+(x1-22)+' '+y1+' '+x1+' '+y1});lines.append(p);wires.push([f,k,p]);
}
board.style.width=X(5)+WIDE+12+'px';board.style.height=Y(6)+HIGH+12+'px';lines.setAttribute('width',X(5)+WIDE+12);lines.setAttribute('height',Y(6)+HIGH+12);
function family(k){const set=new Set([k]),walk=(q,a,b)=>{for(const w of wires)if(w[a]===q&&!set.has(w[b])){set.add(w[b]);walk(w[b],a,b)}};walk(k,1,0);const back=new Set(set);set.clear();set.add(k);walk(k,0,1);return new Set([...back,...set])}
function light(k){const s=k&&family(k);for(const [q,c] of Object.entries(cards))c.classList.toggle('pmDim',!!s&&!s.has(q));for(const [a,b,p] of wires)p.classList.toggle('pmLit',!!s&&s.has(a)&&s.has(b))}
function draw(){
 if(!W.box.open)return;const old=[];for(const [k,n] of Object.entries(nodes)){const s=state(k),c=cards[k],[,text,said]=c.querySelector('.pmOpen').children;c.dataset.state=s;let t='';try{t=n.say()}catch{}text.textContent=t;text.title=t;said.textContent=SAID[s]||'';if(n.run){c.querySelector('.pmRun').hidden=s!=='old';c.querySelector('.pmRun').disabled=going}if(s==='old')old.push(k)}const can=old.filter(k=>nodes[k].run);
 $('pmAll').disabled=going||!can.length;$('pmAll').textContent=can.length>1?'Update '+can.length+' results':'Update everything';$('mapStop').disabled=!going;if(!going&&!W.box.querySelector('.skBad'))W.say(old.length?many(old.length,'result is','results are')+' older than the model: '+old.map(k=>nodes[k].name).join(', ')+'.':'Everything that was made fits the model.');
}
// A window that opens on a new model starts from its own proposals. An update keeps what stood there.
function settings(id){const list=id?[...$(id).querySelectorAll('input:not([type=file]),select')].map(n=>[n,n.value,n.checked]):[];return ()=>{for(const [n,v,c] of list)if(n.value!==v||n.checked!==c){n.value=v;n.checked=c;for(const t of ['input','change'])n.dispatchEvent(new Event(t,{bubbles:true}))}}}
const rest=ms=>new Promise(r=>setTimeout(r,ms));
/* Runs each one in its own window with the settings that stand there, then comes back to the map. */
async function update(list){
 if(going)return;going=true;halt=false;const bad=[],model=D;let n=0;try{for(const k of list){if(halt)break;const q=nodes[k];W.say('Updating '+q.name+' ('+ ++n+' of '+list.length+')…');draw();await q.run(settings(q.box));await rest(400);while(q.working?.()&&!halt)await rest(200);await rest(200);if(D!==model&&k!=='section')throw Error('The model changed during the update.');if(!halt&&state(k)==='old')bad.push(q.name);W.open();draw()}}finally{going=false;W.open();W.say(halt?'Stopped after '+many(n,'step')+'. What was running goes on in its own window.':bad.length?'Not updated: '+bad.join(', ')+'. Open the card to see why.':many(list.length,'result')+' up to date.',!!bad.length);draw()}
}
const stale=()=>Object.keys(nodes).filter(k=>nodes[k].run&&state(k)==='old');
W.click('pmAll',()=>update(stale()));W.click('mapStop',()=>{halt=true});W.click('pmGallery',()=>studioGallery.open(''));W.click('pmHistory',()=>{W.close();if(!studioHistory.shown)studioHistory.toggle()});
document.addEventListener('seismodel-generated',()=>setTimeout(draw,300));W.hooks.open=()=>{clearInterval(draw.timer);draw.timer=setInterval(()=>W.box.open?draw():clearInterval(draw.timer),1200)};W.hooks.draw=draw;
return {open(){W.say('');W.open();draw()},state,stale,update:()=>update(stale()),box:W.box,get going(){return going}};
})();

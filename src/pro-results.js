/* Results in the main window. Every window that makes seismic gives its output here: it fills the seismic panel,
   with the choices of its window above it, and stands in the project tree. Kept results are copies. */
const resultList=[],keptResults=[],mainResult=make('div',{id:'mainResult',hidden:true}),resultHead=make('div',{className:'mr-head'}),resultPick=make('select',{id:'mrPick',title:'What the seismic panel shows'}),resultTools=make('div',{className:'mr-tools'}),resultNote=make('span',{className:'mr-note'}),resultFrame=make('div',{className:'mr-frame'}),resultCanvas=make('canvas',{id:'mainResultCanvas'});
resultPick.setAttribute('aria-label','Shown in the seismic panel');resultCanvas.setAttribute('role','img');resultCanvas.setAttribute('aria-label','Seismic result');
resultFrame.append(resultCanvas);mainResult.append(resultHead,resultNote,resultFrame);const shotBox=make('section',{className:'shot-section'}),shotEmpty=make('div',{className:'shot-empty'});shotBox.setAttribute('aria-label','Shots and results');
shotEmpty.append(make('strong',{textContent:'Shots and results'}),make('p',{textContent:'Shoot the model and the record stays here, beside the earth and the seismic.'}),make('div',{},...[['Shoot',()=>studioWaves.open()],['Prestack line',()=>studioPrestackLine.open()],['Field survey',()=>studioFieldSurvey.open()]].map(([t,f])=>make('button',{type:'button',textContent:t,onclick:()=>runCommand(f)}))));
shotBox.append(shotEmpty);one('#workspace>article').append(shotBox);
// With four views the results have a view of their own. Otherwise they stand in the seismic panel.
const four=()=>root.dataset.layout==='quad';
function seatResult(){const to=four()?shotBox:by('view').closest('.seismic-section');if(mainResult.parentElement!==to){to.append(mainResult);redraw()}if(four()&&!resultOn&&resultsReady().length)showResult(resultsReady()[0].id)}
by('view').closest('.seismic-section').append(mainResult);new MutationObserver(()=>seatResult()).observe(root,{attributes:true,attributeFilter:['data-layout']});
let resultOn=null,resultViewer=null,resultQueued=false,resultSignature='';
const resultOf=id=>resultList.find(r=>r.id===id)||keptResults.find(r=>r.id===id),resultState=r=>r.kept?'kept':r.state(),resultsReady=()=>[...resultList.filter(r=>r.state()!=='none'),...keptResults];
const mrButton=(text,title,fn)=>{const b=make('button',{type:'button',textContent:text,title,onclick:fn});resultHead.append(b);return b};
resultHead.append(resultPick);
const mrBack=mrButton('Model seismic','Show the seismic of the model again',()=>showResult(null)),mrOpen=mrButton('Settings…','Open the window that made this result',()=>resultOf(resultOn)?.open?.()),mrKeep=mrButton('Keep','Keep a copy in the project tree, to look at it after the next run',()=>keepResult()),mrSave=mrButton('Save','Save this result as SEG-Y',()=>resultOf(resultOn)?.save?.());
mrButton('Figure','Put these panels in a figure for a paper',()=>studioFigure.open(resultOf(resultOn)?.panels()));resultHead.append(resultTools);{const b=make('button',{type:'button',className:'mr-fold',title:'Everything for this result: settings, copies, files, colours, gain and zoom',textContent:'Display',onclick:()=>{studioTidy.flip('resultTools');b.setAttribute('aria-expanded',String(studioTidy.on('resultTools')))}});b.setAttribute('aria-expanded','false');resultHead.append(b)}by('palette').addEventListener('input',()=>{if(resultOn)resultChanged()});
resultPick.onchange=()=>showResult(resultPick.value==='model'?null:resultPick.value);
function showResult(id){
 const r=id&&resultOf(id);resultOn=r&&resultState(r)!=='none'?id:null;mainResult.hidden=!resultOn;root.classList.toggle('pro-result',!!resultOn&&!four());resultSignature='';
 if(resultOn&&!four()){if(['earth','space'].includes(root.dataset.layout)||resultOf(resultOn).film?.()&&earth.getBoundingClientRect().width<40||by('seismicFlatFrame').closest('.seismic-section').getBoundingClientRect().width<40)shell.layout(root.dataset.layout==='space'?'trio':'split');}
 by('status').textContent=resultOn?(four()?'Now beside the earth: ':'Now in the seismic panel: ')+r.name+'.'+(r.open?' Settings… opens its window.':''):'The seismic panel shows the model.';
 paintResult();grow();resultMarks();filmShow();
}
// Choices of the window, repeated above the panel. Each one drives the control of the window itself.
function resultControls(r){
 const list=(r.controls?.()||[]).map(q=>typeof q==='string'?by(q):q).filter(q=>q&&!(q.nodeType&&(q.disabled||q.closest('label')?.hidden||q.parentElement.hidden))),mark=r.id+JSON.stringify(list.map(q=>q.nodeType?[q.id,q.min,q.max,q.options?.length,q.options?.[0]?.text]:[q.name,q.options]));
 if(mark!==resultSignature){
  resultSignature=mark;resultTools.replaceChildren(...list.map(q=>{
   const own=!q.nodeType,label=make('label'),pick=own||q.tagName==='SELECT',n=make(pick?'select':'input',pick?{}:{type:q.type,min:q.min,max:q.max,step:q.step});
   const name=own?q.name:q.dataset.short||[...(q.closest('label')||q.labels?.[0])?.childNodes||[]].filter(a=>a!==q&&a.nodeName!=='SELECT'&&a.nodeName!=='OUTPUT').map(a=>a.textContent).join(' ').trim()||q.getAttribute('aria-label');
   if(pick)n.replaceChildren(...(own?q.options.map(([v,t])=>new Option(t,v)):[...q.options].map(o=>Object.assign(new Option(o.text,o.value),{disabled:o.disabled,hidden:o.hidden}))));
   n.setAttribute('aria-label',name);n.dataset.of=own?q.name:q.id;label.append(name+' ',n);
   const send=()=>{if(own)q.set(n.value);else{if(q.value===n.value)return;q.value=n.value;q.dispatchEvent(new Event('input',{bubbles:true}));q.dispatchEvent(new Event('change',{bubbles:true}))}resultChanged(r.id)};n.onchange=send;if(n.type==='range')n.oninput=send;
   n.sync=()=>{const v=own?q.get():q.value;if(document.activeElement!==n||n.type!=='number')n.value=v};return label;
  }));
 }
 resultTools.querySelectorAll('select,input').forEach(n=>n.sync());resultTools.hidden=!list.length;
}
function paintResult(){
 resultQueued=false;const ready=resultsReady();resultPick.replaceChildren(new Option('Model seismic','model'),...ready.map(r=>new Option(r.name,r.id)));resultPick.value=resultOn||'model';mrBar();
 if(!resultOn)return;const r=resultOf(resultOn),state=r&&resultState(r);if(!r||state==='none')return showResult(null);
 resultControls(r);mrOpen.hidden=!r.open;mrSave.hidden=!r.save;mrKeep.hidden=!!r.kept;const old=state==='old';resultNote.hidden=!old&&!r.note?.();resultNote.classList.toggle('old',old);resultNote.textContent=old?'This result is older than the model.':r.note?.()||'';
 resultViewer??=studioResultView({name:'Result',canvases:['mainResultCanvas'],main:false,onPick:(i,j)=>resultOf(resultOn)?.pick?.(i,j)});
 let panels=null;try{panels=r.panels()}catch(e){resultNote.hidden=false;resultNote.textContent=e.message}const lut=paletteLUT(),color=t=>{const q=Math.round(Math.max(0,Math.min(1,t))*255)*3;return [lut[q],lut[q+1],lut[q+2]]};if(panels)resultViewer.show([panels.map(p=>p.pixel||p.lo!==-p.hi?p:{...p,color})]);
}
function resultChanged(id){if(resultQueued)return;resultQueued=true;requestAnimationFrame(()=>{paintResult();resultMarks();filmShow()})}
// The choice between the model and the results also stands in the header of the seismic panel.
const mrSwitch=make('select',{id:'mrSwitch',title:'What the seismic panel shows'});mrSwitch.setAttribute('aria-label','Seismic panel shows');mrSwitch.onchange=()=>showResult(mrSwitch.value==='model'?null:mrSwitch.value);
function mrBar(){const list=resultsReady();mrSwitch.hidden=!list.length;mrSwitch.replaceChildren(...[...resultPick.options].map(o=>new Option(o.text,o.value)));mrSwitch.value='model'}
one('.seismic-section>.pro-head').insertBefore(mrSwitch,seismicTitle.nextSibling);
// Where the seismic of the model goes next.
const nextUses=[['Output set: stacks, AVO, rock',()=>studioOutputs.open()],['Compare with another section',()=>studioOutputs.use('original','compare')],['Well tie',()=>studioOutputs.use('original','tie'),()=>D?.c.domain==='Time'],['Beside a real section',()=>studioOutputs.use('original','real')],['Spectrum',()=>studioOutputs.use('original','spectrum')],['Transform lab and denoise',()=>lab()()],['Pick horizons',()=>page(9)()],['Attributes',()=>page(10)()],['Save files',()=>page(4)()]];
const mrUse=make('select',{id:'mrUse',title:'Take this seismic to another tool'});mrUse.setAttribute('aria-label','Use the seismic in');
const fillUse=()=>{mrUse.replaceChildren(new Option('Use in…',''),...nextUses.map(([t,,ok],i)=>Object.assign(new Option(t,i),{disabled:!D||ok&&!ok()})));mrUse.value=''};fillUse();document.addEventListener('seismodel-generated',fillUse);mrUse.onfocus=fillUse;mrUse.onchange=()=>{const u=nextUses[mrUse.value];mrUse.value='';u?.[1]()};mrSwitch.after(mrUse);
// A copy that no later run changes.
function frozenPanel(p){
 const {w,h}=p,q={...p,data:undefined};if(p.pixel)return q;const a=new Float32Array(w*h);for(let i=0;i<w;i++)for(let j=0;j<h;j++)a[i*h+j]=p.get(i,j);
 const xs=Array.from({length:w},(_,i)=>p.x(i)),y0=p.y(0),y1=p.y(1),even=typeof y0==='number'&&typeof y1==='number'&&h>1&&Math.abs(p.y(h-1)-y0-(h-1)*(y1-y0))<1e-6*Math.max(1,Math.abs(p.y(h-1))),ys=even?null:Array.from({length:h},(_,j)=>p.y(j));
 return {...q,get:(i,j)=>a[i*h+j],x:i=>xs[i],y:even?j=>y0+j*(y1-y0):j=>ys[j],vp:undefined};
}
function keepPanels(name,panels){
 const list=panels.map(frozenPanel),bytes=list.reduce((s,p)=>s+4*p.w*p.h,0),total=keptResults.reduce((s,r)=>s+r.bytes,0);if(total+bytes>4e8){by('status').textContent='The kept results need too much memory. Remove one first.';return null}
 let n=1,title=name;while(keptResults.some(r=>r.name===title))title=name+' ('+(++n)+')';const r={id:'kept'+performance.now(),kept:true,name:title,bytes,panels:()=>list};keptResults.push(r);return r;
}
function keepResult(){const r=resultOf(resultOn);if(!r||r.kept)return;const p=r.panels(),k=p&&keepPanels(r.name+': '+(p[0].title||'').slice(0,40),p);if(k){by('status').textContent='Kept in the project tree under Results.';paintResult();grow()}}
function removeResult(id){const i=keptResults.findIndex(r=>r.id===id);if(i<0)return;keptResults.splice(i,1);if(resultOn===id)showResult(null);else{paintResult();grow()}}
// Source and receivers of the record on view, drawn on the earth model.
const resultLayer=overlay(earth);resultLayer.setAttribute('class','pro-pick mr-marks');
function resultMarks(){
 resultLayer.replaceChildren();const r=resultOn&&resultOf(resultOn),c=D?.c,m=r&&!r.kept&&r.state()==='current'&&r.marks?.(),{w,h}=studioPlotSizes.get(earth)||{};if(!m||!c||!w)return;
 const L=STUDIO_PLOT_LEFT,T=STUDIO_PLOT_TOP,W=w-L-STUDIO_MODEL_RIGHT,H=h-T-STUDIO_PLOT_BOTTOM,Lx=Math.max(1,(c.nx-1)*c.dx),X=x=>L+(x/Lx-vpZoom.x)*vpZoom.zx*W,Y=z=>T+(Math.max(0,z)/c.maxDepth-vpZoom.y)*vpZoom.zy*H,seen=(x,y)=>x>=L-1&&x<=L+W+1&&y>=T-1&&y<=T+H+1;
 let out='',last=-9;const all=[...m.receivers||[]].sort((a,b)=>a.x-b.x);for(const q of all){const x=X(q.x),y=Y(q.z||0)+4;if(x-last<3||!seen(x,y))continue;last=x;out+='<rect x="'+(x-1.2).toFixed(1)+'" y="'+(y-1.2).toFixed(1)+'" width="2.4" height="2.4"/>'}
 for(const q of m.sources||[]){const x=X(q.x),y=Y(q.z||0)+4;if(seen(x,y))out+='<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="5"/>'}
 resultLayer.setAttribute('viewBox','0 0 '+w+' '+h);resultLayer.innerHTML=out;
}
@@SEIS_INCLUDE:src/wave-film.js@@
new MutationObserver(()=>{if(resultOn){resultMarks();filmPaint()}}).observe(earth.parentElement.querySelector('.studio-native-axes'),{childList:true});
// Runs that end while their window is open close it and show their result. The tick beside each Run button turns this off.
let mainOff=false;try{mainOff=localStorage.getItem('studio-results-main')==='off'}catch{}
const toMain=()=>!mainOff;
function mainButton(foot,id,wait){const b=make('button',{type:'button',textContent:'Show in main window',disabled:true});b.dataset.toMain=id;b.onclick=()=>{foot.closest('dialog').close();showResult(id)};foot.prepend(b);wait.push(b)}
const mainButtons=[];
window.studioResults={
 add(r){resultList.push(r);const box=r.dialog&&by(r.dialog),foot=box?.querySelector('.rsFoot,footer')||(r.foot&&by(r.foot));if(foot)mainButton(foot,r.id,mainButtons);paintResult()},
 changed(id){for(const b of mainButtons)b.disabled=resultOf(b.dataset.toMain)?.state()==='none';resultChanged(id)},
 // Called by a window at the end of a run.
 deliver(id,always){this.changed(id);try{studioStore.result(id,resultOf(id)?.panels())}catch{}const box=by(resultOf(id)?.dialog);if(!box||!box.open&&!always||!toMain())return false;if(box.open)box.close();showResult(id);return true},
 send(name,panels,stored){if(stored)for(let i=keptResults.length-1;i>=0;i--)if(keptResults[i].stored)keptResults.splice(i,1);const r=panels?.length&&keepPanels(name,panels);if(r){if(stored)r.stored=stored;for(const d of document.querySelectorAll('dialog[open]'))d.close();showResult(r.id)}},
 live:id=>resultOn===id,of:resultOf,show:showResult,freeze:frozenPanel,all:()=>resultsReady().map(r=>({name:r.name,panels:()=>r.panels()||[]})),keep:keepResult,remove:removeResult,get shown(){return resultOn},get list(){return resultsReady().map(r=>({id:r.id,name:r.name,state:resultState(r)}))},get panels(){return resultOn?resultOf(resultOn).panels():null}
};
// Everything that was ever made, in folders. A click shows it in the seismic panel, a tick puts it into the 3D view.
const savedTree=()=>{
 const T=window.studioStore;if(!T)return [];const most=40,bad=e=>{by('status').textContent=e.message},on=resultOf(resultOn)?.stored;
 return [{name:'Saved data',icon:'open',info:String(T.list.length||''),hint:'Opens the gallery with a picture of everything. '+(T.disk?'Kept on the disk of this computer. Click a name to see it here, tick it for the 3D view':'Kept until this page closes'),run:()=>studioGallery.open(''),kids:Object.entries(T.FOLDERS).filter(([k])=>T.list.some(i=>i.folder===k)).map(([k,name])=>{
  const all=T.list.filter(i=>i.folder===k).reverse();return {name,icon:'open',info:String(all.length||''),run:null,kids:[...all.slice(0,most).map(it=>({name:it.name.endsWith(', '+it.earth)?it.name.slice(0,-2-it.earth.length):it.name,path:it.id,info:on===it.id?'shown':'',hint:it.name+'. '+new Date(it.at).toLocaleString()+'. Click to see it here, tick it for the 3D view',check:{on:()=>!!it.show,set:()=>{it.show=!it.show;document.dispatchEvent(new Event('studio-store'));if(it.show&&!['trio','space','quad'].includes(root.dataset.layout))studioSpace.open('space')}},run:()=>T.open(it).catch(bad),remove:()=>{if(confirm('Delete “'+it.name+'” from the saved data? This cannot be undone.'))T.remove([it])}})),...(all.length>most?[{name:all.length-most+' older, in the 3D view',icon:'cube',run:()=>studioSpace.open('space')}]:[])]};
 })}];
};
document.addEventListener('studio-store',()=>{clearTimeout(savedTree.timer);savedTree.timer=setTimeout(grow,80)});
const resultTree=()=>{const list=resultsReady().filter(r=>!r.stored);return list.length?[{name:'Results',icon:'compare',run:()=>showResult(resultOn?null:list[0].id),info:String(list.length),kids:[{name:'Model seismic',icon:'seismic',run:()=>showResult(null),info:resultOn?'':'shown'},...list.map(r=>({name:r.name,icon:r.icon||'seismic',run:()=>showResult(r.id),info:resultOn===r.id?'shown':resultState(r)==='old'?'older':'',remove:r.kept?()=>removeResult(r.id):null}))]}]:[]};
// New seismic of the model takes the panel back. The results stay in the tree.
document.addEventListener('seismodel-generated',()=>{if(resultOn==='reservoir'&&by('rvFollow').checked){}else if(resultOn&&!resultOf(resultOn)?.kept&&resultOf(resultOn)?.state()!=='current')showResult(null);else resultChanged();setTimeout(grow,120)});
/* The windows. Each one tells its state, its choices and the panels on view. */
const plainAxis=(x0,x1,n)=>i=>n>1?x0+i*(x1-x0)/(n-1):x0;
// The windows come later in the page than this frame.
const startResults=()=>{
 for(const id of ['fsRun','waveRun','w3Run','plRun','rvRun']){const b=by(id);if(!b)continue;const label=make('label',{className:'mr-tick',title:'When a run ends, its window closes and the result fills the seismic panel. Settings… opens the window again.'}),tick=make('input',{type:'checkbox',checked:toMain()});tick.dataset.mainTick='';tick.onclick=e=>e.stopPropagation();tick.onchange=e=>{e.stopPropagation();mainOff=!tick.checked;try{localStorage.setItem('studio-results-main',tick.checked?'on':'off')}catch{}document.querySelectorAll('[data-main-tick]').forEach(t=>{t.checked=tick.checked})};label.append(tick,' Show the result in the main window');b.after(label)}
 studioResults.add({id:'outputs',name:'Output set',icon:'sheets',dialog:'outputSet',open:()=>studioOutputs.open(),state:()=>studioOutputs.state,controls:()=>studioOutputs.controls(),panels:()=>studioOutputs.panels()});
 studioResults.add({id:'field',name:'Field survey',icon:'vessel',dialog:'fieldSurvey',open:()=>studioFieldSurvey.open(),save:()=>by('fsOne').click(),state:()=>studioFieldSurvey.shown?studioFieldSurvey.state:'none',controls:()=>['fsShot','fsLine','fsView','fsWhich','fsGain'],panels:()=>studioFieldSurvey.panels(),marks:()=>studioFieldSurvey.marks()});
 studioResults.add({id:'wave',name:'Wave-equation shots',icon:'wave',dialog:'waveLab',open:()=>studioWaveLab.open(),save:()=>by('waveExport').click(),state:()=>studioWaveLab.state,controls:()=>[...(studioWaveLab.zero?[]:['waveSort','waveShot']),...(studioWaveLab.elastic?['waveComponent']:[]),'waveTGain',...(studioWaveLab.noisy?[{name:'Noise',options:[['clean','Clean'],['noisy','With noise'],['noise','Noise alone']],get:()=>studioWaveLab.noisy?.view||'clean',set:v=>{const q=studioWaveLab.noisy;if(q)studioWaveLab.noise({...q,view:v})}}]:[])],panels:()=>studioWaveLab.panels(),film:()=>studioWaveLab.film(),marks:()=>studioWaveLab.marks()});
 studioResults.add({id:'waves3',name:'3D waves',icon:'cube',dialog:'waveVolume',open:()=>studioWaveVolume.open(),save:()=>by('w3Segy').click(),state:()=>studioWaveVolume.state,controls:()=>studioWaveVolume.controls(),panels:()=>studioWaveVolume.panels(),film:()=>studioWaveVolume.film(),marks:()=>studioWaveVolume.marks()});
 studioResults.add({id:'prestack',name:'Prestack line',icon:'gather',dialog:'prestackLine',open:()=>studioPrestackLine.open(),save:()=>by('plStack').click(),state:()=>studioPrestackLine.line?.done?'current':'none',controls:()=>studioPrestackLine.controls(),panels:()=>studioPrestackLine.panels(),marks:()=>studioPrestackLine.marks(),pick:i=>studioPrestackLine.choose(i)});
 studioResults.add({id:'reservoir',name:'Reservoir, 4D seismic',icon:'pools',dialog:'reservoirWindow',open:()=>studioReservoirWindow.open(),state:()=>studioReservoirWindow.state,controls:()=>studioReservoirWindow.controls(),panels:()=>studioReservoirWindow.panels(),marks:()=>studioReservoirWindow.marks(),note:()=>by('rvRead').textContent});
 studioResults.add({id:'real',name:'Real section',icon:'recorded',dialog:'realWindow',open:()=>studioSections.open(),state:()=>studioSections.list.length?'current':'none',controls:()=>studioSections.controls(),panels:()=>studioSections.panels()});
 grow();
};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',startResults);else startResults();

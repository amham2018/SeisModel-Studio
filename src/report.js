/* A PDF report of the project: model, settings, figures, volumes and the results of the interpretation windows. */
const studioReport=(()=>{
'use strict';
const K=studioKit,F=K.field,version=document.querySelector('meta[name="version"]').content;let making=false;
const len=(v,d=0)=>studioMapping.len(v,d),unit=()=>studioMapping.name,title=()=>{const p=JSON.parse(studioProjects.capture());return p.projectName&&p.projectName!=='Untitled model'?p.projectName:D?.c.structure||'Earth model'};
// Sections of the main window come first, then those registered by the other windows.
const own=[
 {id:'model',name:'Model and settings',make(p){const c=D.c;p.heading('Model and settings').table([['Model',c.regional?'Regional model':researchGrid?.name||c.structure],['Method',$('modelMethod').selectedOptions[0]?.textContent||c.modelMethod],['Vertical axis',c.domain],['Survey',c.dim+', '+c.nx+' × '+c.ny+' traces'],['Trace spacing',len(c.dx,2)+' × '+len(c.dy,2)+' '+unit()],['Samples',c.ns+' at '+(c.domain==='Depth'?len(c.dz,2)+' '+unit():c.dt+' ms')],['Wavelet',$('wave').value+', '+c.freq+' Hz'],['Water depth',c.regional?'From the map':c.importGrid?'Part of the grid':len(c.water)+' '+unit()],['Noise',c.noise+'%'],['Q',c.qFactor||'Off'],['Random seed',c.seed]],['Setting','Value'],[1,2])}},
 {id:'figures',name:'Seismic and earth model',make(p,add,picture){const cv=document.createElement('canvas');studioShare.picture(cv,false);p.heading('Seismic and earth model');picture(cv,'Seismic section and earth model as shown in the main window.')}},
 {id:'layers',name:'Layers',when:()=>!D.c.regional&&!D.c.importGrid,make(p){const c=D.c;p.heading('Layers').table(c.layers.map((r,i)=>[i+1,len(r[0]+c.water),K.fmt(r[1],4),K.fmt(r[2],3),K.fmt(r[3]??0,4)]),['Layer','Mean top ('+unit()+' below sea level)','Vp (m/s)','Density (g/cm³)','Vs (m/s)'],[.6,1.8,1,1,1])}},
 {id:'events',name:'Geological events',when:()=>geologyHistory.on(D.c),make(p){p.heading('Geological events, oldest first').table(geologyHistory.read(D.c).filter(e=>e.on!==false).map((e,i)=>{const t=geologyHistory.types[e.type];return [i+1,e.name||t.name,t.fields.slice(0,9).map(f=>f.label.replace(/ \(.*/,'')+' '+e.p[f.key]).join(', ')]}),['','Event','Settings'],[.3,1.2,3.6])}},
 {id:'reservoir',name:'Reservoir volumes',when:()=>!!studioReservoirModel.model,make(p){const g=studioReservoirModel.grid,m=studioReservoirModel.model,o=studioReservoirModel.options,v=studioProperty.volumes(g,m,o);p.heading('Reservoir volumes').table(Object.entries(v).filter(([,q])=>Number.isFinite(q)).map(([k,q])=>[{rock:'Rock volume (m³)',bulk:'Rock volume (m³)',net:'Net rock (m³)',pore:'Pore volume (m³)',fluid:'Fluid in the reservoir (m³)',place:'Fluid in place at the surface'}[k]||k.replace(/([A-Z])/g,' $1').toLowerCase(),K.fmt(q,4)]),['Quantity','Value'],[2,1]);const r=studioReservoirModel.rows;if(r?.sorted?.length){const at=q=>r.sorted[Math.round(q*(r.sorted.length-1))];p.table([['P90 (low)',K.fmt(at(.1),4)],['P50',K.fmt(at(.5),4)],['P10 (high)',K.fmt(at(.9),4)]],['In place, '+r.sorted.length+' models','Value'],[2,1])}}},
];
const all=()=>[...own,...K.report].filter(s=>{try{return !!D&&(!s.when||s.when())}catch{return false}});
const W=K.dialog({id:'reportWindow',title:'Report',side:F.head('Report')+F.grid(F.text('rpTitle','Title','',{wide:true,max:120}),F.text('rpAuthor','Author','',{wide:true,max:120}),F.text('rpNote','Summary','',{wide:true,max:1500}))+F.head('Contents')+'<div id="rpParts" class="skList" style="max-height:none"></div>',
 main:'<iframe id="rpView" title="Preview of the report" style="flex:1;min-height:0;border:1px solid var(--line);background:var(--bg)"></iframe>',foot:F.button('rpMake','Preview')+F.button('rpSlides','Save slides (PPTX)')+F.button('rpSave','Save PDF',{main:true})});
$('rpNote').outerHTML='<textarea id="rpNote" rows="5" maxlength="1500" style="width:100%;margin:0;resize:vertical"></textarea>';
let off=new Set(),url='',shown=null;
function parts(){$('rpParts').replaceChildren(...all().map(s=>{const n=document.createElement('div'),t=document.createElement('input'),b=document.createElement('span');t.type='checkbox';t.checked=!off.has(s.id);t.setAttribute('aria-label',s.name);t.onchange=()=>t.checked?off.delete(s.id):off.add(s.id);b.textContent=s.name;n.append(t,b);n.onclick=e=>{if(e.target!==t)t.click()};return n}))}
const jpeg=cv=>new Promise((ok,no)=>cv.toBlob(async b=>b?ok(new Uint8Array(await b.arrayBuffer())):no(Error('A figure could not be made.')),'image/jpeg',.92));
async function make({title:name=$('rpTitle').value.trim()||title(),author=$('rpAuthor').value.trim(),note=$('rpNote').value.trim(),skip=off,slides=false}={}){
 if(!D||busy||liveDirty)throw Error('Wait until the model is up to date.');if(making)throw Error('The report is being made.');making=true;
 try{
  const date=new Date().toISOString().slice(0,10),footer='SeisModel Studio '+version,p=slides?studioSlides.create({title:name,author,note,date:[date,studioMapping.crs].filter(Boolean).join('  ·  '),footer}):studioPdf.create({title:name,author,footer}),missing=[];if(!slides){p.gap(-6).heading(name,0);p.text([author,date,studioMapping.crs].filter(Boolean).join('  ·  '),{grey:.35});if(note)p.text(note,{size:11});p.gap(6)}
  for(const s of all()){
   if(skip.has(s.id))continue;const steps=[],mark=p.image.bind(p);
   // Figures are compressed later than text is written, so each section records its steps first.
   const record=new Proxy({},{get:(_,k)=>(...a)=>{steps.push([k,a]);return record}}),add=(w,h,draw,caption)=>steps.push(['figure',[K.onPaper(w,h,draw),caption]]),picture=(cv,caption)=>steps.push(['figure',[cv,caption]]);
   try{await s.make(record,add,picture)}catch(e){missing.push(s.name+': '+e.message);continue}
   for(const [k,a] of steps){if(k==='figure')mark(await jpeg(a[0]),a[0].width,a[0].height,{caption:a[1]});else p[k](...a)}p.gap(8);await K.rest();
  }
  p.heading('Reference').text('Hamdane, A. (2026). SeisModel Studio (Version '+version+') [Computer software]. https://amham2018.github.io/SeisModel-Studio/').text('Synthetic data come from a model and are not measurements.');if(missing.length)p.text('Left out: '+missing.join(' '),{grey:.35});return slides?{files:p.files(),count:p.count,missing,name}:{bytes:p.bytes(),missing,name};
 }finally{making=false}
}
const told=r=>W.say(r.missing.length?'Left out: '+r.missing.join(' '):'');
W.click('rpMake',async()=>{W.say('Making the report…');const r=await make();if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(new Blob([r.bytes],{type:'application/pdf'}));$('rpView').src=url;shown=D;told(r)});
W.click('rpSave',async()=>{W.say('Making the report…');const r=await make();download(r.name.replace(/[^\w-]+/g,'_')+'_report.pdf',[r.bytes],'application/pdf');told(r);if(!r.missing.length)W.say('Report saved.')});
W.click('rpSlides',async()=>{W.say('Making the slides…');const r=await make({slides:true});download(r.name.replace(/[^\w-]+/g,'_')+'.pptx',[zipStore(r.files)].flat(),'application/vnd.openxmlformats-officedocument.presentationml.presentation');told(r);if(!r.missing.length)W.say(r.count+' slides saved. Text and tables can be changed in PowerPoint, Keynote and Impress.')});
W.hooks.open=()=>{if(!$('rpTitle').value&&D)$('rpTitle').value=title();parts();if(!D)return W.say('Generate a model first.');if(shown!==D&&!busy&&!liveDirty&&!making)$('rpMake').click()};
return {open:W.open,make,sections:all};
})();
window.studioReport=studioReport;

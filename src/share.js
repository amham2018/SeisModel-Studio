/* Links that open a model, a picture and a report of the run, and the citation. */
const studioShare=(()=>{
'use strict';
const site='https://amham2018.github.io/SeisModel-Studio/',page=site+'online.html',version=document.querySelector('meta[name="version"]').content;
// The settings of version 10.7.0. A link stores what differs from them, so this file must never change.
const base=JSON.parse($('shareBase').textContent),box=$('shareWindow'),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const own=['notes','wells','realSections','surfaces','mapping','interpretation','bookmarks','libraryId','applicationVersion','objectCounts'],longest=30000;
const slug=s=>s.toLowerCase().replace(/₂/g,'2').replace(/[^a-z0-9]+/g,'-'),examples=new Map(Object.keys(geologyHistory.scenarios).map(n=>[slug(n),n]));
const cite={
 text:`Hamdane, A. (2026). SeisModel Studio (Version ${version}) [Computer software]. ${site}`,
 bib:`@software{hamdane_seismodel_studio,\n  author  = {Hamdane, Ameur},\n  title   = {{SeisModel Studio}},\n  year    = {2026},\n  version = {${version}},\n  url     = {${site}}\n}\n`
};
function difference(){
 const now=JSON.parse(studioProjects.capture()),out={};
 // S velocities that follow from the rock need no place in the link.
 const rock=a=>a.map(r=>r.slice(0,3)),plain=now.vsRule==='rock'&&!now.overridePreset&&now.structure===base.structure&&same(rock(now.layers),rock(base.layers));if(plain)now.layers=base.layers;
 for(const [k,v] of Object.entries(now))if(!own.includes(k)&&!same(v,k in base?base[k]:k==='layerShape'?'':effectDefaults[k]??engineDefaults[k])&&!(k==='projectName'&&v==='Untitled model'))out[k]=v;
 return out;
}
const pack=async bytes=>{const a=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());let s='';for(const v of a)s+=String.fromCharCode(v);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
async function unpack(text){
 if(text.length>longest||!/^[\w-]+$/.test(text))throw Error('The link is damaged or incomplete.');
 const reader=new Blob([Uint8Array.from(atob(text.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),decode=new TextDecoder();let out='';
 for(;;){const {done,value}=await reader.read();if(done)break;out+=decode.decode(value,{stream:true});if(out.length>2e6){reader.cancel().catch(()=>{});throw Error('The link holds too much data.')}}
 return out+decode.decode();
}
async function link(){
 if(researchGrid&&!researchGrid.benchmarkId)throw Error('This model uses an imported grid, which does not fit in a link. Send the saved project file instead.');
 const text=await pack(JSON.stringify(difference()));if(text.length>longest)throw Error('This model is too large for a link. Send the saved project file instead.');
 return page+'#m1='+text;
}
// Values from a link are plain numbers and short texts. Anything else is refused before the project reader sees it.
function safe(o){
 if(!o||typeof o!=='object'||Array.isArray(o))throw Error('The link is damaged or incomplete.');
 const check=(v,depth)=>{if(depth>8)throw Error('The link is damaged or incomplete.');if(typeof v==='string'){if(/[<>]/.test(v))throw Error('The link holds text that is not allowed.')}else if(v&&typeof v==='object')for(const [k,x] of Object.entries(v)){check(k,depth+1);check(x,depth+1)}};
 check(o,0);
 if(o.layers!==undefined&&!(Array.isArray(o.layers)&&o.layers.every(r=>Array.isArray(r)&&r.every(Number.isFinite))))throw Error('The link is damaged or incomplete.');
 for(const k of own)delete o[k];
 return o;
}
const idle=async()=>{for(let i=0;busy||studioProjectLoading||i<2;i++){if(i>600)throw Error('The app is busy. Open the link again.');await new Promise(r=>setTimeout(r,100))}};
async function arrive(){
 const code=location.hash.match(/^#m1=(.+)$/)?.[1],name=new URLSearchParams(location.search).get('example');
 if(!code&&(name===null||arrive.example))return;
 try{
  let project;
  if(code){const text=await unpack(code).catch(e=>{throw /^The link/.test(e.message)?e:Error('The link is damaged or incomplete.')});let o;try{o=JSON.parse(text)}catch{throw Error('The link is damaged or incomplete.')}project={...base,...safe(o)}}
  else{
   arrive.example=true;const scenario=examples.get(name);if(!scenario)throw Error('This example does not exist.');
   project={...base,structure:'Flat layers',projectName:scenario};await idle();
   const flat={...config(true),...project,importGrid:undefined,regional:undefined};project.geoHistory=JSON.stringify(geologyHistory.scenario(scenario,flat));
  }
  await idle();
  if(await studioApplyProject(JSON.stringify(project)))$('status').textContent='Opened '+(code?'the model from the link.':'the example '+project.projectName+'.');
 }catch(e){
  // The first model reports its own progress. Speak after it.
  for(let i=0;i<150&&(busy||liveDirty||!D);i++)await new Promise(r=>setTimeout(r,100));
  $('status').textContent='Link not opened. '+e.message;
 }
}
// The two main sections as shown, with their axes drawn at the size of the picture.
function picture(canvas,credit){
 const css=getComputedStyle(document.documentElement),color=k=>css.getPropertyValue(k).trim(),c=D.c,g=canvas.getContext('2d'),font=n=>n+'px '+css.getPropertyValue('--font');
 const H=820,top=70,left=112,below=84,foot=credit?46:8,parts=[$('view'),$('model')].filter(v=>v.plotAxes&&v.width>50&&v.checkVisibility()).map(v=>{const a=v.plotAxes;return {v,a,W:Math.max(420,Math.round((a.R-a.L)/(a.B-a.T)*H)),right:a.legend?112:36}});
 const W=parts.reduce((n,p)=>n+left+p.W+p.right,0);canvas.width=Math.max(W,600);canvas.height=top+H+below+foot;
 g.fillStyle=color('--panel');g.fillRect(0,0,canvas.width,canvas.height);g.imageSmoothingQuality='high';
 const fit=(text,width)=>{let t=text;while(t.length>1&&g.measureText(t).width>width)t=t.slice(0,-2)+'…';return t},ink=color('--textStrong')||color('--text'),rule=color('--plot-rule')||ink;let x=0;
 for(const {v,a,W:w,right} of parts){
  const L=x+left,k=v.width/a.w,m=v.height/a.h,title=v.id==='view'?'Seismic, '+c.domain.toLowerCase()+', '+$('wave').value+' '+c.freq+' Hz':name()==='Untitled model'?(researchGrid?.name||c.structure):name();
  g.fillStyle=ink;g.textAlign='left';g.textBaseline='alphabetic';g.font='600 '+font(25);g.fillText(fit(title,w),L,44);
  g.drawImage(v,Math.ceil(a.L*k)+1,Math.ceil(a.T*m)+1,Math.floor((a.R-a.L)*k)-2,Math.floor((a.B-a.T)*m)-2,L,top,w,H);
  g.strokeStyle=rule;g.lineWidth=1.5;g.strokeRect(L,top,w,H);g.font=font(19);
  for(const t of a.yTicks){const y=top+t.f*H;g.beginPath();g.moveTo(L-7,y);g.lineTo(L,y);g.stroke();g.textAlign='right';g.textBaseline='middle';g.fillText(t.label,L-12,y)}
  g.textBaseline='alphabetic';for(const t of a.xTicks){const q=L+t.f*w;g.beginPath();g.moveTo(q,top+H);g.lineTo(q,top+H+7);g.stroke();g.textAlign=t.f<.05?'left':t.f>.95?'right':'center';g.fillText(t.label,q,top+H+30)}
  g.textAlign='center';g.fillText(a.xlabel||'',L+w/2,top+H+62);g.save();g.translate(x+30,top+H/2);g.rotate(-Math.PI/2);g.fillText(a.ylabel||'',0,0);g.restore();
  if(a.legend){const q=L+w+14;for(let j=0;j<H;j++){g.fillStyle='rgb('+velocityColor(5600-j/(H-1)*4100).map(Math.round).join()+')';g.fillRect(q,top+j,16,1.5)}g.fillStyle=ink;g.textAlign='left';g.fillText(a.legend.unit,q,top-14);g.textBaseline='middle';a.legend.labels.forEach((t,i,all)=>g.fillText(t,q+24,top+i/(all.length-1)*H))}
  x+=left+w+right;
 }
 if(credit){g.fillStyle=color('--muted');g.textAlign='left';g.textBaseline='alphabetic';g.font=font(18);g.fillText(fit('Made with SeisModel Studio '+version+'  ·  amham2018.github.io/SeisModel-Studio',canvas.width-left-20),left,top+H+below+18)}
}
const name=()=>studioProjects.identity().projectName,file=(end)=>(name().replace(/[^\w-]+/g,'_').replace(/^_+|_+$/g,'')||'seismodel')+end;
const label=id=>{const e=$(id);if(!e)return id;const l=e.labels?.[0]||e.closest('label')||e.previousElementSibling;const own=l?.localName==='label'?[...l.childNodes].filter(n=>n!==e&&!(n.nodeType===1&&n.querySelector?.('option'))&&n.localName!=='select').map(n=>n.textContent).join(' '):'';return own.replace(/\s+/g,' ').trim().slice(0,80)||e.getAttribute('aria-label')||id};
const escape=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
async function report(){
 const d=D,c=d.c,changed=difference(),canvas=document.createElement('canvas');picture(canvas,false);
 const sample=d.arr.byteLength<=536870912&&crypto.subtle?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',d.arr)),v=>v.toString(16).padStart(2,'0')).join(''):'Not computed';
 let url;try{url=await link()}catch(e){url=null}
 const table=(rows,head)=>'<table>'+(head?'<tr>'+head.map(h=>'<th>'+escape(h)+'</th>').join('')+'</tr>':'')+rows.map(r=>'<tr>'+r.map(v=>'<td>'+escape(v)+'</td>').join('')+'</tr>').join('')+'</table>',round=v=>typeof v==='number'?+v.toPrecision(6):v;
 const events=geologyHistory.read(c).filter(e=>e.on!==false),skip=new Set(['layers','geoHistory','customBodies','customFaults','projectName','processing','regionalProject','projectSchema','externalGrid']);
 const settings=Object.entries(changed).filter(([k,v])=>!skip.has(k)&&typeof v!=='object').map(([k,v])=>[label(k),String(round(v)).slice(0,120),String(round(base[k]??'')).slice(0,120)]);
 const run=[['Program','SeisModel Studio '+version],['Date',new Date().toISOString()],['Model',c.regional?'Regional model':researchGrid?researchGrid.name||'Imported grid':c.structure],['Method',$('modelMethod').selectedOptions?.[0]?.textContent||c.modelMethod],['Domain',c.domain],['Traces',c.nx+' × '+c.ny],['Trace spacing',c.dx+' × '+c.dy+' m'],['Samples',c.ns],['Sample interval',c.domain==='Depth'?round(c.dz)+' m':round(c.dt)+' ms'],['Wavelet',$('wave').value+', '+c.freq+' Hz'],['Random seed',c.seed],['Bodies / faults',c.customBodies.length+' / '+c.customFaults.length],['Browser',navigator.userAgent],['SHA-256 of the seismic samples',sample]];
 if(researchGrid?.sha256)run.push(['SHA-256 of the imported grid file',researchGrid.sha256]);
 const html='<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>'+escape(name())+' run report</title><style>body{font:15px/1.5 system-ui,sans-serif;max-width:1000px;margin:32px auto;padding:0 16px;color:#1b2723}img{width:100%}table{border-collapse:collapse;margin:8px 0 24px}td,th{border-bottom:1px solid #d5ddd9;padding:5px 14px 5px 0;text-align:left;vertical-align:top;overflow-wrap:anywhere}pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px}</style>'+
  '<h1>'+escape(name())+'</h1><img alt="Seismic section and earth model" src="'+canvas.toDataURL('image/png')+'"><h2>Run</h2>'+table(run)+
  '<p>The same version, settings and seed give the same samples in the same browser. Another browser can differ in the last digits, which changes the SHA-256.</p>'+
  (researchGrid||c.regional?'':'<h2>Layers</h2>'+table(c.layers.map(r=>r.map(round)),['Depth to top, m','Vp, m/s','Density, g/cm³','Vs, m/s']))+
  (events.length?'<h2>Geological events, oldest first</h2>'+table(events.map((e,i)=>[i+1,geologyHistory.types[e.type]?.name||geologyHistory.types[e.type]?.label||e.type,Object.entries(e.p).map(([k,v])=>k+' '+round(v)).join(', ')])):'')+
  '<h2>Settings changed from the defaults</h2>'+(settings.length?table(settings,['Setting','Value','Default']):'<p>None.</p>')+
  (url?'<h2>Open this model</h2><p><a href="'+url+'">Open in SeisModel Studio</a></p>':'')+'<h2>Cite</h2><p>'+escape(cite.text)+'</p><details><summary>All settings</summary><pre>'+escape(JSON.stringify({...JSON.parse(studioProjects.capture()),libraryId:undefined},null,1))+'</pre></details></html>';
 download(file('_run_report.html'),[html],'text/html');
}
const say=s=>$('shNote').textContent=s,guard=f=>async()=>{try{await f()}catch(e){say(e.message)}};
const current=()=>{if(!D||busy||liveDirty)throw Error('Wait for the model to finish, then try again.')};
const copy=(text,done)=>guard(async()=>{const t=text();if(!t)return;await navigator.clipboard.writeText(t);say(done)});
const paint=()=>{if(D)picture($('shPicture'),$('shCredit').checked)};
async function open(){
 if(!box.open)box.showModal();say('');$('shCite').textContent=cite.text;$('shLink').value='';paint();
 try{const url=await link();$('shLink').value=url;$('shLinkNote').textContent='Opens this model with all its settings. The settings are inside the link and are not sent to a server.'+(url.length>4000?' At '+url.length+' characters, some apps may cut it.':'')+' Picks, bookmarks, wells and real sections are not included.'}
 catch(e){$('shLinkNote').textContent=e.message}
 $('shCopyLink').disabled=!$('shLink').value;
}
$('shClose').onclick=()=>box.close();$('shCredit').onchange=paint;$('shLink').onfocus=e=>e.target.select();
$('shCopyLink').onclick=copy(()=>$('shLink').value,'Link copied.');$('shCopyCite').onclick=copy(()=>cite.text,'Citation copied.');$('shCopyBib').onclick=copy(()=>cite.bib,'BibTeX copied.');
const image=()=>new Promise((ok,no)=>$('shPicture').toBlob(b=>b?ok(b):no(Error('The picture could not be made.'))));
$('shSavePicture').onclick=guard(async()=>{current();paint();download(file('.png'),[await image()],'image/png');say('Picture saved.')});
$('shCopyPicture').onclick=guard(async()=>{current();paint();await navigator.clipboard.write([new ClipboardItem({'image/png':image()})]);say('Picture copied.')});
$('shReport').onclick=guard(async()=>{current();await report();say('Run report saved.')});
addEventListener('hashchange',arrive);
// A ready-made geology with standard settings, or one that comes as a function of the survey. Without a name: flat layers only.
async function start(name,own={},make=null){
 const project={...base,structure:'Flat layers',projectName:name||'Flat layers',...own};if(name){const flat={...config(true),...project,importGrid:undefined,regional:undefined};project.geoHistory=JSON.stringify(make?make(flat):geologyHistory.scenario(name,flat))}
 await idle();studioProjects.flush();return studioApplyProject(JSON.stringify(project),{keep:true});
}
return {open,link,arrive,start,examples,cite,picture};
})();

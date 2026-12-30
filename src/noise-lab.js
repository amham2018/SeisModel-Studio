/* Noise in the shots: a stack of layers, added to every record, carried through the migration of the line, and handed on. */
const studioNoiseLab=(()=>{
'use strict';
const N=shotNoise,box=$('noiseLab'),rest=ms=>new Promise(r=>setTimeout(r,ms||0)),db=v=>Number.isFinite(v)?(v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(Math.abs(v)<10?1:0)+' dB':'no noise',say=(t,bad)=>{$('nlStatus').textContent=t;$('nlStatus').classList.toggle('skBad',!!bad)};
let layers=N.preset('Rough sea'),openAt=-1,source=null,from='',ref=1,views=null,last=null,image=null,working=0,timer=0,patterns=new Map(),shooting=false;
try{const saved=JSON.parse(localStorage.getItem('seismodel.noise.v1'));if(Array.isArray(saved)&&saved.every(q=>N.types[q.type]))layers=saved.map(q=>N.fresh(q.type,q))}catch{}
const keep=()=>{try{localStorage.setItem('seismodel.noise.v1',JSON.stringify(layers.map(({pattern,...q})=>q)))}catch{}};
/* Layers */
const realOnes=()=>window.studioSections?.list.filter(s=>s.domain==='Time')||[];
function active(){
 const up=Number($('nlAll').value),seed=Number($('nlSeed').value)||1;return layers.filter(q=>q.on).map((q,i)=>{const o={...q,level:q.level===null?null:q.level+up,seed:seed*1009+i*37+q.seed};
  if(N.types[q.type].real){const s=realOnes()[0];if(!s)return {...o,on:false};const key=s.id+'|'+q.from;if(!patterns.has(key)){const d=studioSections.read(s);patterns.set(key,N.pattern({n:d.n,ns:d.ns,dt:d.step/1000,trace:i=>d.values.subarray(i*d.ns,(i+1)*d.ns)},q.from))}o.pattern=patterns.get(key)}return o});
}
function list(){
 $('nlLayers').replaceChildren(...layers.map((q,i)=>{
  const t=N.types[q.type],row=document.createElement('div'),top=document.createElement('div');row.className='nlLayer'+(q.on?'':' off');top.className='nlTop';
  const on=Object.assign(document.createElement('input'),{type:'checkbox',checked:q.on,title:'On or off'}),name=document.createElement('b'),out=document.createElement('output'),fold=Object.assign(document.createElement('button'),{type:'button',textContent:openAt===i?'▴':'▾',title:'Settings'}),del=Object.assign(document.createElement('button'),{type:'button',textContent:'×',title:'Remove '+t.name});
  on.setAttribute('aria-label',t.name);name.textContent=t.name;name.title=t.text;on.onchange=()=>{q.on=on.checked;row.classList.toggle('off',!q.on);change()};del.setAttribute('aria-label','Remove '+t.name);
  const level=q.level===null?document.createElement('span'):Object.assign(document.createElement('input'),{type:'range',min:-40,max:40,step:1,value:q.level,title:'Level against the reflections'});if(q.level!==null){out.textContent=db(q.level);level.setAttribute('aria-label',t.name+' level');level.oninput=()=>{q.level=Number(level.value);out.textContent=db(q.level);change()}}
  name.onclick=fold.onclick=()=>{openAt=openAt===i?-1:i;list()};fold.setAttribute('aria-expanded',String(openAt===i));del.onclick=()=>{layers.splice(i,1);openAt=-1;list();change()};top.append(on,name,level,out,fold,del);row.append(top);
  if(openAt===i){const body=document.createElement('div'),p=document.createElement('p'),grid=document.createElement('div');body.className='nlBody';grid.className='rsGrid';p.textContent=t.text+(t.real?realOnes().length?' Used: '+realOnes()[0].name+'.':' Add a time section in Interpret, Real sections first.':'');
   for(const s of t.set){const l=document.createElement('label'),n=Object.assign(document.createElement('input'),{type:'number',min:s.min,max:s.max,step:s.step,value:q[s.key]});l.append(s.label+(s.unit?' ('+s.unit+')':''),n);n.oninput=()=>{const v=Number(n.value);if(n.value!==''&&v>=s.min&&v<=s.max){q[s.key]=v;change()}};grid.append(l)}body.append(p,grid);row.append(body)}
  return row}));
}
function change(){keep();$('nlPreset').value='';$('nlAllAt').textContent=db(Number($('nlAll').value));image=null;clearTimeout(timer);timer=setTimeout(refresh,120)}
/* Records */
const sources={line:{name:'Prestack line',get:()=>studioPrestackLine.records()},wave:{name:'Wave-equation shots',get:()=>studioWaveLab.records()}};
function find(){
 const ready=Object.entries(sources).map(([k,s])=>[k,s.get()]).filter(a=>a[1]);if(!ready.some(a=>a[0]===from))from=ready[0]?.[0]||'';$('nlFrom').replaceChildren(...ready.map(([k])=>new Option(sources[k].name,k)));$('nlFrom').value=from;
 const now=ready.find(a=>a[0]===from)?.[1]||null;if(now?.key!==source?.key||now?.part!==source?.part){source=now;image=null;if(source){const l=source.list;ref=N.reference(l.filter((_,i)=>i%Math.max(1,Math.floor(l.length/7))===0));$('nlShot').max=l.length-1;$('nlShot').value=l.length>>1}}else source=now;
 $('nlPlots').hidden=!source;$('nlEmpty').hidden=!!source;for(const i of ['nlUse','nlSegy'])$(i).disabled=!source;$('nlBack').hidden=!(from==='line'?studioPrestackLine.noisy:from==='wave'&&studioWaveLab.noisy);$('nlImage').hidden=from!=='line';if(from!=='line')$('nlBelow').value='fk';$('nlBelow').options[0].disabled=from!=='line';
}
const others=k=>source.list[k]||null,noiseOf=(k,use=active())=>N.make(source.list[k],use,ref,others);
/* Pictures */
function panels(rec,noise){
 const {n,ns,dt}=rec,p=Number($('nlGain').value),w=Float64Array.from({length:ns},(_,j)=>((j+1)/ns)**p),pool=[];for(let i=0;i<n;i+=Math.ceil(n/60)){const s=rec.trace(i);for(let j=0;j<ns;j+=4)pool.push(Math.abs(s[j]*w[j]))}pool.sort((a,b)=>a-b);const clip=pool[Math.floor(pool.length*.975)]||1e-9,x0=rec.x[0],sx=n>1?(rec.x[n-1]-x0)/(n-1):1,lut=paletteLUT(),color=t=>{const q=Math.round(Math.max(0,Math.min(1,t))*255)*3;return [lut[q],lut[q+1],lut[q+2]]};
 const one=(title,get)=>({w:n,h:ns,get,title,lo:-clip,hi:clip,color,xlabel:'Receiver X (m)',ylabel:'Time (s)',x:i=>x0+i*sx,y:j=>j*dt,sx,ux:'m',sy:dt,uy:'s',unit:'relative amplitude'}),c=Array.from({length:n},(_,i)=>rec.trace(i));
 return [one('Clean',(i,j)=>c[i][j]*w[j]),one('With noise',(i,j)=>(c[i][j]+noise[i*ns+j])*w[j]),one('Noise alone',(i,j)=>noise[i*ns+j]*w[j])];
}
function spectra(rec,noise){
 const nt=2**Math.floor(Math.log2(rec.ns)),nx=2**Math.max(4,Math.min(9,Math.ceil(Math.log2(rec.n)))),sx=rec.n>1?Math.abs(rec.x[rec.n-1]-rec.x[0])/(rec.n-1):1;
 const fk=get=>{const A=[],re=new Float64Array(nt),im=new Float64Array(nt),H=Math.min(nt>>1,Math.floor(100*nt*rec.dt)),out=new Float32Array(nx*H);for(let i=0;i<nx;i++){re.fill(0);im.fill(0);if(i<rec.n)for(let j=0;j<nt;j++)re[j]=get(i,j)||0;qFFT(re,im);A.push([re.slice(0,H),im.slice(0,H)])}const c=new Float64Array(nx),d=new Float64Array(nx);for(let f=0;f<H;f++){for(let i=0;i<nx;i++){c[i]=A[i][0][f];d[i]=A[i][1][f]}qFFT(c,d);for(let i=0;i<nx;i++)out[((i+nx/2)%nx)*H+f]=Math.hypot(c[i],d[i])}return {out,H}};
 const c=Array.from({length:rec.n},(_,i)=>rec.trace(i)),all=[(i,j)=>c[i][j],(i,j)=>c[i][j]+noise[i*rec.ns+j],(i,j)=>noise[i*rec.ns+j]].map(fk),top=Math.max(...all[0].out)||1,df=1/(nt*rec.dt);
 return all.map(({out,H},m)=>({w:nx,h:H,get:(i,j)=>20*Math.log10(out[i*H+j]/top+1e-9),title:['Clean','With noise','Noise alone'][m],lo:-55,hi:0,color:t=>velocityColor(1500+4000*Math.max(0,Math.min(1,t))),xlabel:'Wavenumber (1/km)',ylabel:'Frequency (Hz)',x:i=>(i-nx/2)/(nx*sx)*1000,y:j=>j*df,sx:1000/(nx*sx),ux:'1/km',sy:df,uy:'Hz',unit:'dB'}));
}
function imagePanels(){
 const {clean,noise,n,ns,dt,x0,sx}=image,pool=[];for(let k=0;k<clean.length;k+=7)if(clean[k])pool.push(Math.abs(clean[k]));pool.sort((a,b)=>a-b);const clip=pool[Math.floor(pool.length*.98)]||1e-9,lut=paletteLUT(),color=t=>{const q=Math.round(Math.max(0,Math.min(1,t))*255)*3;return [lut[q],lut[q+1],lut[q+2]]};
 return ['Clean image','Image with noise','Noise in the image'].map((title,m)=>({w:n,h:ns,get:m===0?(i,j)=>clean[i*ns+j]:m===1?(i,j)=>clean[i*ns+j]+noise[i*ns+j]:(i,j)=>noise[i*ns+j],title,lo:-clip,hi:clip,color,xlabel:'Midpoint X (m)',ylabel:'Two-way time (s)',x:i=>x0+i*sx,y:j=>j*dt,sx,ux:'m',sy:dt,uy:'s',unit:'relative amplitude'}));
}
function start(){views??={shot:studioResultView({name:'Shots with noise',canvases:['nlClean','nlNoisy','nlNoise'],before:'nlRowShot',main:false}),image:studioResultView({name:'Images with noise',canvases:['nlImClean','nlImNoisy','nlImNoise'],before:'nlRowImage',main:false})}}
function refresh(){
 if(!box.open)return;find();if(!source)return;start();const k=Math.min(source.list.length-1,Number($('nlShot').value)),rec=source.list[k],noise=noiseOf(k),c=new Float32Array(noise.length);for(let i=0;i<rec.n;i++)c.set(rec.trace(i),i*rec.ns);last={k,noise,rec};
 $('nlShotAt').textContent=(k+1)+' of '+source.list.length+', X '+Math.round(rec.sx)+' m';$('nlRatio').textContent='Signal to noise '+db(N.ratio(c,noise));views.shot.show(panels(rec,noise).map(p=>[p]));
 const fk=$('nlBelow').value==='fk';$('nlRowImage').hidden=!fk&&!image;if(fk)views.image.show(spectra(rec,noise).map(p=>[p]));else if(image)views.image.show(imagePanels().map(p=>[p]));
 $('nlImageRatio').textContent=!fk&&image?'Signal to noise '+db(N.ratio(image.clean,image.noise)):'';if(!fk&&!image&&!working)say('Press Image with this noise to add it to all '+source.list.length+' shots and migrate the line.');else if(!working)say('');
}
const progress=f=>{$('nlProgress').hidden=$('nlStop').hidden=f===null;if(f!==null)$('nlProgress').value=f};
// Noise of every shot of the line, sorted back into its gathers.
async function whole(stopped){const all=source.blank(),use=active(),n=source.list.length;let t=performance.now();for(let k=0;k<n;k++){source.put(all,k,noiseOf(k,use));if(performance.now()-t>40){say('Adding noise to shot '+(k+1)+' of '+n);progress(.4*(k+1)/n);await rest();t=performance.now();if(stopped())return null}}return all}
async function makeImage(){
 if(from!=='line'||working)return image;if(busy||largeProcessing||labJobActive)throw Error('Wait until the other tasks are finished.');const id=working=performance.now(),stopped=()=>working!==id||!source;$('nlImage').disabled=$('nlUse').disabled=true;largeProcessing=true;progress(0);
 try{const run=source.line,all=await whole(stopped);if(!all)return null;say('Imaging the noise…');progress(.5);const n=run.places.length,{ns,dt}=run.o,clean=run.quiet?run.calm:(run.calm=run.stacks.full),got=await studioPrestackLine.imageOf(all,stopped);if(!got)return null;
  const sx=n>1?(run.places[1].x-run.places[0].x)*run.c.dx:1;image={clean,noise:got.data,made:got.made,all,n,ns,dt,sx,x0:run.places[0].x*run.c.dx};$('nlBelow').value='image';return image}
 finally{if(working===id)working=0;largeProcessing=false;$('nlImage').disabled=$('nlUse').disabled=false;progress(null);refresh()}
}
const guard=f=>async()=>{try{await f()}catch(e){say(e.message,true)}};
$('nlImage').onclick=guard(async()=>{if(await makeImage())say((source.line.image?'Every shot was given this noise and the line was migrated again.':'Every shot was given this noise and the line was stacked again.')+' Use the noisy shots to take them to AVO, velocity analysis and SEG-Y.')});$('nlStop').onclick=()=>{working=0};
$('nlUse').onclick=guard(async()=>{
 if(from==='line'){const q=image||await makeImage();if(!q)return;await studioPrestackLine.swap(q.all,q.made);window.studioResults?.changed('prestack');box.close();studioResults.show('prestack');$('status').textContent='The prestack line now holds the noisy shots. AVO, velocity analysis and SEG-Y use them.'}
 else{const use=active(),blocks=new Map(),src=source,at=ref,of=k=>{if(!blocks.has(k))blocks.set(k,N.make(src.list[k],use,at,i=>src.list[i]||null));return blocks.get(k)};studioWaveLab.noise({view:'noisy',of});box.close();studioResults.show('wave');$('status').textContent='The shots now carry the noise. Choose clean, noisy or noise above the record.'}
});
$('nlBack').onclick=guard(async()=>{if(from==='line')await studioPrestackLine.swap(null);else studioWaveLab.noise(null);refresh();say('The clean shots are back.')});
$('nlSegy').onclick=guard(async()=>{
 const use=active(),c=D?.c,{list}=source;let size=0;for(const r of list)size+=r.n*(240+4*r.ns);if(size>9e8)throw Error('The file would be '+(size/1e9).toFixed(1)+' GB. Shoot fewer shots or a shorter record.');const at=x=>{const q=geom(c,x/c.dx,0,0);return [q.mx,q.my]},traces={noisy:[],noise:[]};
 for(let k=0;k<list.length;k++){const r=list[k],b=noiseOf(k,use),[sx,sy]=at(r.sx);for(let i=0;i<r.n;i++){const [gx,gy]=at(r.x[i]),s=r.trace(i),e=b.subarray(i*r.ns,(i+1)*r.ns),h={id:1,ffid:k+1,channel:i+1,offset:r.x[i]-r.sx,sx,sy,gx,gy,sourceDepth:0,receiverDepth:0,cdp:Math.round((r.x[i]+r.sx)/c.dx)+1,il:c.il};traces.noisy.push({...h,data:s.map((v,j)=>v+e[j])});traces.noise.push({...h,data:e.slice()})}if(k%8===7){say('Writing shot '+(k+1)+' of '+list.length);await rest()}}
 const text=['SHOT GATHERS WITH FIELD NOISE / SEISMODEL STUDIO '+document.querySelector('meta[name=version]').content,...use.map(q=>(N.types[q.type].name+(q.level===null?'':' '+q.level+' DB')+' '+N.types[q.type].set.map(s=>s.key+' '+q[s.key]).join(' ')).toUpperCase().slice(0,76)).slice(0,24)];
 for(const k of ['noisy','noise'])download('shots_'+k+'.sgy',[waveSegy(traces[k],list[0].ns,list[0].dt*1000,text)]);say('Saved the noisy shots and the noise alone. The clean shots are saved from their own window.');
});
// Wave-equation shots along the line, then prestack migration. Without a fast GPU the line is kept small.
$('nlShootLine').onclick=guard(async()=>{
 if(!D)throw Error('Generate a model first.');if(shooting)return;const c=D.c,L=(c.nx-1)*c.dx,set=(i,v)=>{$(i).value=v;for(const t of ['input','change'])$(i).dispatchEvent(new Event(t,{bubbles:true}))};shooting=true;box.close();
 try{studioPrestackLine.open();await rest(50);const fast=await studioWaveParts.probe();set('plSource','waves');set('plRock','acoustic');set('plImage','kirchhoff');set('plFreq',Math.max(5,Math.round(fast?Math.min(18,.7*c.freq):Math.min(9,.45*c.freq))));set('plDt',4);set('plStep',Math.max(1,Math.round((c.nx-1)/(fast?160:90))));set('plCount',fast?20:12);set('plMax',Math.round(Math.min(fast?4000:3000,.4*L)/50)*50);set('plMute',60);await rest(50);$('plRun').click();
  // The result arrives in the main window. This window then comes back with it.
  const done=()=>{const q=studioPrestackLine.records();return q?.line.done===q?.line.places.length&&q};for(let i=0;i<72000;i++){await rest(100);if(done()&&!largeProcessing)break;if(i>50&&!largeProcessing&&!done()){say('');return}}open()}
 finally{shooting=false}
});
$('nlShootOne').onclick=()=>{box.close();studioWaves.open()};
$('nlPreset').replaceChildren(new Option('Your own',''),...Object.keys(N.presets).map(k=>new Option(k,k)));$('nlPreset').onchange=()=>{const k=$('nlPreset').value;if(!k)return;layers=N.preset(k);openAt=-1;list();change();$('nlPreset').value=k};
{const groups={all:'Everywhere',marine:'At sea',land:'On land'};$('nlType').replaceChildren(...Object.entries(groups).map(([k,t])=>{const g=document.createElement('optgroup');g.label=t;g.append(...Object.entries(N.types).filter(a=>a[1].where===k).map(([i,a])=>new Option(a.name,i)));return g}))}
$('nlAdd').onclick=()=>{layers.push(N.fresh($('nlType').value,{seed:1+layers.length}));openAt=layers.length-1;list();change()};
$('nlAll').oninput=change;$('nlSeed').oninput=change;$('nlShot').oninput=refresh;$('nlGain').oninput=refresh;$('nlBelow').onchange=refresh;$('nlFrom').onchange=()=>{from=$('nlFrom').value;refresh()};$('nlClose').onclick=()=>box.close();box.addEventListener('keydown',e=>e.stopPropagation());for(const t of ['input','change'])box.addEventListener(t,e=>e.stopPropagation());
function open(){if(!box.open)box.showModal();list();$('nlAllAt').textContent=db(Number($('nlAll').value));refresh()}
return {open,refresh,get layers(){return layers},get image(){return image},get source(){return source},makeImage};
})();
window.studioNoiseLab=studioNoiseLab;

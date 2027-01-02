// Seismic, and velocity when wanted, inside every working window. Display only: samples are never changed.
const studioPreview=(()=>{
'use strict';
const make=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n},key='seismodel.previews.v1',L=46,R=10,T=8,B=30;
let saved={};try{saved=JSON.parse(localStorage.getItem(key))||{}}catch{}
const views=new Map(),css=n=>getComputedStyle(n);
// Windows that draw the seismic themselves start with the panel closed. The others start with it open.
const windows={waveSetup:1,methodSetup:1,geologyBuilder:1,fxLab:1,traceInspector:1,surveyDesigner:1,tuneDialog:1,transformLab:0,waveLab:0,waveVolume:0,scienceLab:0,modelLab:0,wellTie:0,quality:0,qStudy:0,runComparison:0,geoQC:0,regionalMapDialog:0,volumeView:0};
// Settings that a window has not applied yet. They are modelled on the displayed line only.
const drafts=new Set(['waveSetup','geologyBuilder','methodSetup','fxLab']),quick=c=>c.modelMethod==='convolution';

function attach(w,{on=windows[w.id]!==0,name=()=>w.id,share=0}={}){
 const bar=w.querySelector(':scope>.pro-win'),tools=bar.querySelector('.pro-win-tools'),pane=make('div',{className:'pro-preview',hidden:true}),state={x:0,y:0,zx:1,zy:1};
 const title=make('strong'),from=make('select'),note=make('span'),kind=make('select'),pos=make('input',{type:'range',min:0,step:1}),before=make('button',{type:'button',textContent:'Before',title:'Hold to see the seismic as it was when this window opened'}),gain=make('input',{type:'range',className:'pro-preview-gain',title:'Display gain'}),fit=make('button',{type:'button',textContent:'Fit',title:'Show the whole section'}),read=make('output');
 gain.setAttribute('aria-label','Display gain');for(const k of ['min','max','step'])gain[k]=document.getElementById('gain')[k];from.setAttribute('aria-label','Seismic result');from.add(new Option('Generated','original'));from.add(new Option('Processed','processed'));from.hidden=true;kind.setAttribute('aria-label','Section');pos.setAttribute('aria-label','Section position');for(const k of ['Inline','Crossline'])kind.add(new Option(k,k.toLowerCase()));
 const plots={seismic:make('canvas'),velocity:make('canvas')},labels={seismic:make('div',{className:'pro-preview-name'}),velocity:make('div',{className:'pro-preview-name'})};
 for(const [k,cv] of Object.entries(plots)){cv.className='pro-preview-plot';cv.dataset.plot=k;cv.tabIndex=0;cv.setAttribute('role','img');cv.setAttribute('aria-label',k==='seismic'?'Seismic section':'Velocity section')}
 pane.append(make('div',{className:'pro-preview-head'},title,from,kind,pos,make('span',{textContent:'Gain'}),gain,before,fit),labels.seismic,plots.seismic,labels.velocity,plots.velocity,make('div',{className:'pro-preview-foot'},read,note));w.append(pane);
 // The window must not take the panel's own controls for one of its settings.
 for(const type of ['input','change','submit','click','keydown'])pane.addEventListener(type,e=>{if(type!=='keydown'||e.key!=='Escape')e.stopPropagation()});
 const shown={seismic:on,velocity:false,space:false};Object.assign(shown,saved[name()]);
 const buttons=Object.fromEntries([['seismic','Seismic'],['velocity','Velocity'],['space','3D']].map(([k,text])=>{const b=make('button',{type:'button',className:'pro-win-show',title:k==='space'?'Show or hide the model in 3D':'Show or hide the '+text.toLowerCase()+' section',innerHTML:studioWindows.icon({seismic:'seismic',velocity:'earth',space:'cube'}[k])+'<span>'+text+'</span>'});b.onclick=()=>{shown[k]=!shown[k];saved[name()]={...shown};try{localStorage.setItem(key,JSON.stringify(saved))}catch{}layout(true)};return [k,b]}));
 tools.prepend(buttons.seismic,buttons.velocity,buttons.space);
 let space=null;
 function solid(){
  if(!space){space=studioEarthScene.create({name:'window',title:'3D model',small:true,live:true,move:(a,i)=>{if(a===2||kind.value!==(a?'inline':'crossline'))return;pos.value=i;pos.oninput()}});space.host.classList.add('pro-preview-space');pane.lastChild.before(space.host)}
  space.host.hidden=!shown.space;if(!shown.space||!D||busy)return;const c=D.c,at=Number(pos.value)||0,cross=kind.value==='crossline';space.show({c,arr:D.arr?.length>=c.nx*c.ny*c.ns?D.arr:null,peak:Math.abs(D.peak)||0});space.place([cross?at:null,!cross&&c.ny>1?at:null,null]);space.refresh();
 }
 const fields={};let queued=false,first=null,held=false,draft=null,run=0,base=0,wait=0,pads=0;
 const open=()=>w.localName==='dialog'?w.open:w.matches(':popover-open'),active=()=>open()&&!pane.hidden;
 const processed=()=>studioLabSources.runs().find(r=>r.id==='processed')?.data;
 const line=()=>{
  if(!D)return null;const done=!from.hidden&&from.value==='processed'&&processed(),d=done&&done.c.nx===D.c.nx&&done.c.ny===D.c.ny&&done.arr.length>=done.c.nx*done.c.ny*done.c.ns?done:D,c=d.c,cross=kind.value==='crossline'&&c.ny>1,at=Math.max(0,Math.min((cross?c.nx:c.ny)-1,Number(pos.value)||0));
  const p=studioSurveyPlane(d,cross?'crossline':'inline',at),k=c.nout||1;if(k>1)p.get=(i,j)=>d.arr[((cross?i*c.nx+at:at*c.nx+i)*k)*c.ns+j];return {...p,c,at,cross,arr:d.arr,peak:Math.abs(D.peak)||0};
 };
 function sections(){
  const c=D?.c;if(!c)return;const cross=val('display')==='Crossline section';kind.hidden=pos.hidden=c.ny<2;
  if(kind.value==='crossline'&&c.ny<2)kind.value='inline';pos.max=(kind.value==='crossline'?c.nx:c.ny)-1;return cross;
 }
 function begin(){const cross=sections();if(!D)return;kind.value=cross&&D.c.ny>1?'crossline':'inline';sections();pos.value=num(kind.value==='crossline'?'ix':'iy')||0;Object.assign(state,{x:0,y:0,zx:1,zy:1});draft=null;keep()}
 function keep(){const p=line();if(!p){first=null;return}const a=new Float32Array(p.w*p.h);for(let i=0;i<p.w;i++)for(let j=0;j<p.h;j++)a[i*p.h+j]=p.get(i,j);first={a,w:p.w,h:p.h,at:p.at,cross:p.cross,arr:p.arr,plane:p.plane}}
 const same=(q,p)=>q&&q.w===p.w&&q.h===p.h&&q.at===p.at&&q.cross===p.cross;

 // Geometry: the panel takes the right side of the window, which is widened to make room.
 function layout(grow){
  const any=shown.seismic||shown.velocity||shown.space,was=!pane.hidden;for(const [k,b] of Object.entries(buttons)){b.setAttribute('aria-pressed',shown[k]);if(plots[k])plots[k].hidden=labels[k].hidden=!shown[k]}if(space)space.host.hidden=!shown.space;
  pane.hidden=!any||innerWidth<900;if(!open())return;
  if(pane.hidden){w.classList.remove('has-preview');w.style.removeProperty('--preview');if(was&&base&&!w.classList.contains('pro-max')&&!w.classList.contains('pro-docked'))studioWindows.place(w,{width:base+'px'});base=0;window.dispatchEvent(new Event('resize'));return}
  if(!was||!w.classList.contains('has-preview')){
   const r=w.getBoundingClientRect();if(!was||!base)base=r.width;pads=parseFloat(css(w).paddingRight)||0;w.classList.add('has-preview');
   if(grow&&!w.classList.contains('pro-max')&&!w.classList.contains('pro-docked')){const width=Math.min(innerWidth-24,Math.max(r.width+430,Math.min(r.width*1.75,1240)));studioWindows.place(w,{width:width+'px'})}
  }
  place();queue();
 }
 function place(){
  if(pane.hidden||!open())return;const r=w.getBoundingClientRect(),width=Math.round(Math.max(300,Math.min(r.width*(share||(base>700?.4:.6)),r.width-300)));
  w.style.setProperty('--preview',width+'px');const s=pane.style,top=bar.getBoundingClientRect().bottom;
  for(const [k,v] of [['left',r.right-width-(w.scrollHeight>w.clientHeight+1&&/auto|scroll/.test(css(w).overflowY)?14:1)],['top',Math.max(top,r.top+38)],['width',width],['height',Math.max(120,r.bottom-Math.max(top,r.top+38)-1)]])s.setProperty(k,Math.round(v)+'px','important');queue();
 }
 w.studioMoved=place;
 const watch=new ResizeObserver(place);watch.observe(w);w.addEventListener('scroll',place);addEventListener('resize',()=>requestAnimationFrame(place));
 new MutationObserver(()=>{if(open()){if(!w.classList.contains('has-preview'))pane.hidden=true;begin();layout(true);later()}else{run++;clearTimeout(wait);if(w.localName==='dialog'){pane.hidden=true;w.classList.remove('has-preview');w.style.removeProperty('--preview');if(base){if(!w.classList.contains('pro-docked'))studioWindows.place(w,{width:null});base=0}}first=draft=null}}).observe(w,{attributes:true,attributeFilter:['open']});

 // Unapplied settings: model the displayed line in short steps so that typing stays smooth.
 const later=()=>{if(!drafts.has(w.id)||!active())return;clearTimeout(wait);wait=setTimeout(busy?later:modelDraft,220)};
 // The section itself was being modelled, which ends a preview. It starts again afterwards.
 const again=e=>{if(e&&e.message!==engineCancelled&&!busy)return false;draft=null;queue();later();return true};
 async function modelDraft(){
  const id=++run,p=line();if(!p||!active())return;if(w.studioDraft)return correct(id,p);let c;try{c=config(true);effectsConfig(c);waveValidate(c);if(quick(c)||engineNames[c.modelMethod]){if(c.regional&&D.c.regional){c.maxDepth=D.c.maxDepth;c.regional.qc=D.c.regional.qc;if(c.domain!=='Depth')c.ns=regionalTimeSamples(c)}else c.maxDepth=await modelBottomAsync(c,liveRevision);if(id!==run||c.maxDepth===null)return;if(c.domain==='Depth')c.ns=Math.round(c.maxDepth/c.dz)+1;validate(c)}}catch(e){if(id===run){draft=w.id==='methodSetup'?{error:e.message}:null;queue()}return}
  // The forward engines model the displayed inline, when that takes a few seconds at most.
  if(engineNames[c.modelMethod]&&!p.cross&&c.nx===p.c.nx&&c.ny===p.c.ny)try{
   if(['Modelled','Loaded'].includes(c.psfKernel))c.psfKernel='Band-limited';Object.assign(c,{engineBackend:'CPU',engineDims:'Each inline'});const plan=forwardEngines.enginePlan(c,undefined,cpuCount()),seconds=plan.seconds/(c.ny||1);
   if(seconds>8){draft={blocked:true,text:'About '+Math.round(seconds)+' s for this line. Press Apply to model it.'};queue();return}
   draft={...(draft?.a?draft:{}),busy:true};queue();const a=await studioMethodCompare.line(c,p.at,()=>id!==run||!active()||busy,()=>{});if(id!==run)return;if(!a){again();return}let peak=0;for(const v of a)peak=Math.max(peak,Math.abs(v));const vp=new Map(),scale=c.domain==='Depth'?c.dz:c.dt/1000;
   draft={a,c,w:p.w,h:c.ns,at:p.at,cross:false,peak,vp:(i,j)=>{let q=vp.get(i);if(!q)vp.set(i,q=overlayVelocityColumn(c,i,p.at));return overlayVelocityAt(q,j*scale,c.domain==='Depth')}};queue();return;
  }catch(e){if(id!==run||again(e))return;draft={error:e.message};queue();return}
  if(!quick(c)||c.nx!==p.c.nx||c.ny!==p.c.ny){draft={blocked:true};queue();return}
  try{
   draft={busy:true,...(draft?.a?draft:{})};draft.busy=true;queue();const a=new Float32Array(p.w*c.ns),peak={v:0};
   for(let i=0;i<p.w;i+=p.cross?1:12){const end=p.cross?i+1:Math.min(p.w,i+12),from=p.cross?i*c.nx+p.at:p.at*c.nx+i,out=traceBlock(c,from,from+end-i);a.set(out.subarray(0,(end-i)*c.ns),i*c.ns);if(i%48<12){await new Promise(r=>setTimeout(r));if(id!==run||!active())return}}
   for(const v of a)peak.v=Math.max(peak.v,Math.abs(v));const vp=new Map(),scale=c.domain==='Depth'?c.dz:c.dt/1000;
   draft={a,c,w:p.w,h:c.ns,at:p.at,cross:p.cross,peak:peak.v,vp:(i,j)=>{let q=vp.get(i);if(!q)vp.set(i,q=overlayVelocityColumn(c,p.cross?p.at:i,p.cross?i:p.at));return overlayVelocityAt(q,j*scale,c.domain==='Depth')}};
  }catch(e){if(id!==run||again(e))return;draft={error:e.message}}
  queue();
 }
 // A correction that is not applied yet runs on the traces of the displayed line alone. Apply runs it on the whole volume.
 async function correct(id,p){
  try{const q=w.studioDraft(p.c),key=q.key+[p.at,p.cross,p.w,p.h].join();if(draft?.key===key&&draft.arr===p.arr)return;
   draft={...(draft?.a?draft:{}),busy:true};queue();const a=new Float32Array(p.w*p.h),one=new Float32Array(p.h);let t=performance.now();
   for(let i=0;i<p.w;i++){for(let j=0;j<p.h;j++)one[j]=p.get(i,j);a.set(q.trace(one.slice(),p.cross?p.at:i,p.cross?i:p.at),i*p.h);if(performance.now()-t>24){await new Promise(r=>setTimeout(r));if(id!==run||!active())return;t=performance.now()}}
   draft={a,c:p.c,w:p.w,h:p.h,at:p.at,cross:p.cross,peak:p.peak,vp:p.vp,key,arr:p.arr}
  }catch(e){if(id===run)draft={error:e.message}}
  queue();
 }
 for(const type of ['input','change','click'])w.addEventListener(type,later);

 // A new processed result is shown as soon as it exists. The choice stays available.
 let had=null;const offer=()=>{const r=processed()||null;from.hidden=!r;if(r!==had){had=r;from.value=r?'processed':'original'}};
 from.onchange=()=>queue();const queue=()=>{if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;if(active()){offer();paint()}})}};
 function current(){const p=line();if(!p)return null;if(held&&same(first,p))return {...p,get:(i,j)=>first.a[i*p.h+j],label:'Before'};if(draft?.a&&draft.at===p.at&&draft.cross===p.cross){const d=draft;return {...p,c:d.c,h:d.h,get:(i,j)=>d.a[i*d.h+j],vp:d.vp,peak:d.peak,y:j=>j*verticalStep(d.c),label:w.studioDraft?'Corrected here. Apply runs it on the whole '+(D.c.ny>1?'volume.':'line.'):'Preview of these settings'}}return {...p,label:''}}
 function paint(){
  const p=current();title.textContent=p?p.plane:'No seismic yet';before.disabled=!p||!same(first,line())||first.arr===line().arr&&!draft?.a;
  note.textContent=!p?'Press Generate to model the section.':draft?.busy?'Updating…':busy||liveDirty&&canLiveUpdate()?'Updating…':draft?.error||(draft?.blocked?draft.text||'This method previews after Apply.':p.label||(liveDirty?'Press Generate to update.':['methodSetup','fxLab','surveyDesigner','tuneDialog'].includes(w.id)?'Updates after Apply.':''));
  if(document.activeElement!==gain)gain.value=val('gain');gain.title='Display gain '+val('gain')+'×';
  if(!p)return;if(shown.space||space)solid();labels.seismic.textContent='Seismic';labels.velocity.textContent='Vp, 1.5–5.5 km/s';
  for(const k of ['seismic','velocity'])if(shown[k])plot(plots[k],p,k);
 }
 function plot(cv,p,k){
  if(cv.clientWidth<80||cv.clientHeight<60)return;const {ctx,w:width,h}=studioPlotCanvas(cv),W=width-L-R,H=h-T-B,s=css(cv),ink=s.getPropertyValue('--text').trim()||'#222',line=s.getPropertyValue('--line2').trim()||'#aaa',nx=p.w/state.zx,ny=p.h/state.zy,x0=state.x*p.w,y0=state.y*p.h;
  ctx.clearRect(0,0,width,h);const {image,left,top}=studioRaster(ctx,L,T,W,H),rw=image.width,rh=image.height,out=image.data;out.fill(255);
  if(k==='seismic'){
   const lut=paletteLUT(),scale=num('gain')*Number(val('polarity'))/(p.peak||1);
   const xs=Array.from({length:rw},(_,i)=>Math.max(0,Math.min(p.w-1,x0+(i+.5)*nx/rw-.5))),ys=Array.from({length:rh},(_,j)=>Math.max(0,Math.min(p.h-1,y0+(j+.5)*ny/rh-.5)));
   fields[k]=studioField(fields[k],[p.arr,p.label,draft,held,p.at,p.cross,x0,y0,nx,ny,rw,rh],()=>studioInterpolate(p.get,xs,ys,p.w,p.h));studioRecolor(image,fields[k].data,scale,lut);
  }else{
   // The palette and colour limits of the main velocity section.
   const [lo,hi]=earthRanges.velocity;
   fields[k]=studioField(fields[k],[p.arr,p.c,draft,p.at,p.cross,x0,y0,nx,ny,rw,rh,lo,hi,val('vpPalette')],()=>{const rgb=new Uint8ClampedArray(out.length).fill(255);let last=-1,column=null;for(let i=0;i<rw;i++){const a=Math.min(p.w-1,Math.floor(x0+(i+.5)*nx/rw));if(a!==last){last=a;column=Array.from({length:rh},(_,j)=>{const v=p.vp(a,Math.min(p.h-1,y0+(j+.5)*ny/rh-.5));return Number.isFinite(v)?velocityColor(1500+4100*(v-lo)/(hi-lo)):null})}for(let j=0;j<rh;j++){const q=column[j];if(!q)continue;const o=(j*rw+i)*4;rgb[o]=q[0];rgb[o+1]=q[1];rgb[o+2]=q[2]}}return rgb});out.set(fields[k].data);
  }
  ctx.putImageData(image,left,top);ctx.strokeStyle=line;ctx.lineWidth=1;ctx.strokeRect(L+.5,T+.5,W-1,H-1);ctx.fillStyle=ink;ctx.font='10.5px '+(s.getPropertyValue('--font').trim()||'sans-serif');
  const ticks=(from,to,n)=>{const step0=(to-from)/n,m=10**Math.floor(Math.log10(step0)),step=[1,2,5,10].map(v=>v*m).find(v=>v>=step0),a=[];for(let v=Math.ceil(from/step)*step;v<=to+1e-9*step;v+=step)a.push(Number(v.toPrecision(10)));return a};
  const xa=p.x(x0-.5),xb=p.x(x0+nx-.5),ya=p.y(y0-.5),yb=p.y(y0+ny-.5);ctx.textAlign='center';for(const v of ticks(xa,xb,Math.max(2,W/80))){const q=L+(v-xa)/(xb-xa)*W;ctx.fillRect(q,T+H,1,4);ctx.fillText(v,q,T+H+15)}
  ctx.textAlign='right';ctx.textBaseline='middle';for(const v of ticks(ya,yb,Math.max(2,H/46))){const q=T+(v-ya)/(yb-ya)*H;ctx.fillRect(L-4,q,4,1);ctx.fillText(v,L-7,q)}ctx.textBaseline='alphabetic';ctx.textAlign='center';ctx.fillText(p.xlabel+', '+p.ylabel.toLowerCase(),L+W/2,h-3);
 }
 const spot=(cv,e)=>{const p=current();if(!p)return null;const q=studioPlotPointer(cv,e),z=studioPlotSizes.get(cv);if(!z)return null;const u=(q.x-L)/(z.w-L-R),v=(q.y-T)/(z.h-T-B);if(u<0||u>1||v<0||v>1)return null;return {p,u,v,i:Math.min(p.w-1,Math.floor((state.x+u/state.zx)*p.w)),j:Math.min(p.h-1,Math.floor((state.y+v/state.zy)*p.h))}};
 const bound=()=>{state.x=Math.max(0,Math.min(1-1/state.zx,state.x));state.y=Math.max(0,Math.min(1-1/state.zy,state.y))};
 for(const cv of Object.values(plots)){
  let grab=null;
  cv.addEventListener('wheel',e=>{const q=spot(cv,e);if(!q)return;e.preventDefault();const f=e.deltaY<0?1.25:.8,x=state.x+q.u/state.zx,y=state.y+q.v/state.zy;state.zx=Math.max(1,Math.min(40,state.zx*f));state.zy=Math.max(1,Math.min(40,state.zy*f));state.x=x-q.u/state.zx;state.y=y-q.v/state.zy;bound();queue()},{passive:false});
  cv.addEventListener('pointerdown',e=>{if(e.button)return;grab={x:e.clientX,y:e.clientY,a:state.x,b:state.y};cv.setPointerCapture(e.pointerId)});
  cv.addEventListener('pointermove',e=>{if(grab){state.x=grab.a-(e.clientX-grab.x)/(cv.clientWidth-L-R)/state.zx;state.y=grab.b-(e.clientY-grab.y)/(cv.clientHeight-T-B)/state.zy;bound();queue();return}const q=spot(cv,e);read.textContent=q?q.p.xlabel+' '+q.p.x(q.i)+', '+studioShort(q.p.y(q.j))+' '+q.p.uy+', amplitude '+Number(q.p.get(q.i,q.j).toPrecision(3))+', Vp '+(Number.isFinite(q.p.vp(q.i,q.j))?Math.round(q.p.vp(q.i,q.j))+' m/s':'–'):''});
  cv.addEventListener('pointerup',()=>{grab=null});cv.addEventListener('pointercancel',()=>{grab=null});cv.addEventListener('pointerleave',()=>{read.textContent=''});cv.addEventListener('dblclick',()=>fit.click());
 }
 fit.onclick=()=>{Object.assign(state,{x:0,y:0,zx:1,zy:1});queue()};
 before.onpointerdown=()=>{held=true;queue()};for(const t of ['pointerup','pointerleave','blur','keyup'])before.addEventListener(t,()=>{if(held){held=false;queue()}});before.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){held=true;queue()}});
 gain.oninput=()=>{const n=document.getElementById('gain');n.value=gain.value;for(const t of ['input','change'])n.dispatchEvent(new Event(t,{bubbles:true}))};
 kind.onchange=()=>{sections();pos.value=num(kind.value==='crossline'?'ix':'iy')||0;draft=null;keep();queue();later()};pos.oninput=()=>{draft=null;keep();queue();later()};
 const view={fresh(){for(const k in fields)delete fields[k]},name,layout,begin,place,queue,later,plots,spot,shown,get draft(){return draft},open(){Object.assign(shown,{seismic:on,velocity:false,space:false},saved[name()]);pane.hidden=true;begin();layout(!w.style.width);place()},close(){run++;pane.hidden=true;w.classList.remove('has-preview');w.style.removeProperty('--preview');base=0;first=draft=null}};
 views.set(w,view);return view;
}
for(const id of ['vpPalette','earthMin','earthMax','earthRangeReset'])document.getElementById(id).addEventListener(id==='earthRangeReset'?'click':'change',()=>{for(const v of views.values())v.queue()});
for(const type of ['studio-draw','seismodel-generated'])document.addEventListener(type,()=>{for(const v of views.values()){v.queue();v.later()}});
const start=()=>{document.addEventListener('seismodel-generated',()=>{for(const v of views.values())v.fresh()});new MutationObserver(()=>{for(const v of views.values())v.queue()}).observe(document.getElementById('labHistory'),{childList:true,characterData:true,subtree:true});for(const id of Object.keys(windows)){const w=document.getElementById(id);if(w)attach(w)}};
return {attach,start,views};
})();

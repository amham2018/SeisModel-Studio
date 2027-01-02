/* Other designs of the main window, over the same sections, settings, windows and menus. The workspace is the first one.
   Original has a ribbon. Signal chain, Single sheet and Earth block lead through steps. All of them take their commands from the menus. */
const designNames={desk:'Workspace',original:'Original',chain:'Signal chain',sheet:'Single sheet',block:'Earth block'},designKey='seismodel.design.v2';
let designs={now:'desk',looks:{}};try{const v=JSON.parse(localStorage.getItem(designKey));if(Object.hasOwn(designNames,v?.now))designs={now:v.now,looks:v.looks||{}}}catch{}
// A link can open a design for one visit, such as ?design=block. The kept choice stays.
const askedDesign=new URLSearchParams(location.search).get('design');if(Object.hasOwn(designNames,askedDesign||''))designs.now=askedDesign;
const keepDesign=()=>{try{localStorage.setItem(designKey,JSON.stringify(designs))}catch{}};
const stepped=()=>['chain','sheet','block'].includes(designOn);
// Parts of a menu by their headings: all of them, or the ones that are named.
const partsOf=(name,...want)=>{const out={};let at='';for(const a of menus[name])if(Array.isArray(a))(out[at]??=[]).push(a);else at=a;if(!want.length)return out;return Object.fromEntries(want.map(h=>{if(!out[h])throw Error('No part '+h+' in '+name);return [h,out[h]]}))};
const command=([label,ic,f,on])=>{const b=make('button',{type:'button',innerHTML:icon(ic),title:label,onclick:()=>runCommand(f)},make('span',{textContent:label}));if(on)toggles.push([b,on]);return b};
const designSteps={
 earth:{name:'Earth',text:'What the ground is made of.',fields:[['structure','Structure'],['relief','Relief (m)'],['water','Water depth (m)']],tools:partsOf('Earth','Ready earths','Build your own','Change it')},
 rock:{name:'Rock',text:'Velocity, density and the wells.',fields:[['earthProperty','Property on view'],['anisoMode','Anisotropy'],['qFactor','Attenuation Q']],tools:{...partsOf('Earth','Rocks','Wells'),...partsOf('Waves','Angles and fields')}},
 source:{name:'Source',text:'The pulse sent into the ground.',fields:[['wave','Wavelet'],['freq','Frequency (Hz)'],['wavePhase','Phase (°)']],tools:{Source:['Wavelet','Ghosts','Spectrum'].map(n=>Object.values(functions).flat().find(a=>a[0]===n))}},
 waves:{name:'Waves',text:'How the pulse travels.',fields:[['modelMethod','Method'],['domain','Vertical axis'],['dz','Depth interval (m)'],['dt','Time interval (ms)'],['multiples','Multiples (%)']],tools:partsOf('Waves','Seismic of the model','Shoot','Study')},
 survey:{name:'Survey',text:'Where traces are recorded.',fields:[['dim','Survey'],['lx','Length (m)'],['ly','Width (m)'],['dx','Trace spacing (m)'],['dy','Line spacing (m)']],tools:{...partsOf('Survey'),'Regional steps':[]}},
 record:{name:'Record',text:'The seismic, with its noise.',fields:[['display','Section'],['noise','Noise (%)'],['ghost','Ghost (%)']],tools:partsOf('Noise')},
 reservoir:{name:'Reservoir',text:'Production, injection and repeated surveys.',fields:[],tools:{'Change with time':['Reservoir model','Reservoir, 4D','Field survey','CO₂ monitoring','Time-lapse'].map(n=>Object.values(functions).flat().find(a=>a[0]===n))}},
 processing:{name:'Image',text:'Filters, denoise and imaging.',fields:[],tools:partsOf('Image')},
 interpretation:{name:'Interpret',text:'Horizons, attributes and real data.',fields:[],tools:partsOf('Interpret')},
 results:{name:'Results',text:'Figures, movies, data and checks.',fields:[],tools:partsOf('Results')},
 view:{name:'View',text:'What is on the screen.',fields:[],tools:partsOf('View')},
 project:{name:'Project',text:'Files, sharing, settings and help.',fields:[],tools:{...partsOf('File'),Learn:partsOf('Help').Learn,'This program':partsOf('Help').Program}},
};
const chainSteps=['earth','rock','source','waves','survey','record','reservoir'],moreSteps=['processing','interpretation','results','view','project'];
// Tabs of the earth block, with the steps in each and what fills the middle.
const blockTabs={'Build earth':[['earth','rock'],'block'],Shoot:[['source','waves','survey'],'block'],Look:[['record','processing','interpretation','results'],'sections'],'Change with time':[['reservoir'],'block'],Project:[['project','view'],null]};
const dsNav=make('nav',{id:'dsNav'}),dsPanel=make('div',{id:'dsPanel'}),dsChain=make('div',{id:'dsChain'}),dsSide=make('div',{id:'dsSide'}),dsBlock=make('div',{id:'dsBlock'});
dsNav.setAttribute('aria-label','Steps');dsPanel.setAttribute('aria-label','Step');dsPanel.setAttribute('role','region');dsChain.setAttribute('aria-label','Steps from earth to record');dsChain.setAttribute('role','group');
let designOn='desk',step='earth',blockView='block',dsReady=false,dsBox={},dsMirrors=[];

// Whether a setting is in use on its own page. The page itself may be closed.
function shownIn(id){for(let p=by(id).parentElement;p&&!p.matches('.workflow-page,.toolbar,aside,dialog');p=p.parentElement)if(p.hidden||p.style.display==='none')return false;return true}
/* A field of a step is a second handle on the control of its settings page. */
function mirror([id,label]){
 const from=by(id),n=from.localName==='select'?make('select'):make('input',{type:from.type}),row=make('label',{},make('span',{textContent:label}),n);
 const sync=()=>{
  const off=from.disabled||(regional()||!!D?.c.importGrid)&&['structure','relief','water','dim','lx','ly','dx','dy'].includes(id)||!shownIn(id);
  row.hidden=off;if(off)return;
  if(n.localName==='select'){const now=[...from.options].map(o=>o.text+o.disabled).join('|');if(n.dataset.of!==now){n.dataset.of=now;n.replaceChildren(...[...from.children].map(o=>o.cloneNode(true)))}n.value=from.value}
  else if(n!==document.activeElement){for(const k of ['min','max','step'])n[k]=from[k];n.value=from.value}
 };
 n.onchange=()=>{if(n.localName==='input'&&!n.reportValidity())return;from.value=n.value;for(const t of ['input','change'])from.dispatchEvent(new Event(t,{bubbles:true}));setTimeout(syncStep)};
 dsMirrors.push(sync);return row;
}
const syncStep=()=>{for(const f of dsMirrors)f();states()};
const dsLayers=make('div',{className:'ds-layers'}),dsLayersName=make('h3',{textContent:'Layers'}),dsEvents=make('div',{className:'ds-events'}),dsRegion=make('div',{className:'ds-tools'}),dsNote=make('p',{className:'ds-note'});
function buildSteps(){
 if(dsReady)return;dsReady=true;
 for(const [key,s] of Object.entries(designSteps)){
  const box=make('section',{hidden:true},make('h2',{textContent:s.name}),make('p',{textContent:s.text}));
  if(s.fields.length)box.append(make('div',{className:'ds-fields'},...s.fields.filter(f=>by(f[0])).map(mirror)));
  if(key==='earth')box.append(make('div',{className:'ds-history'},make('h3',{textContent:'Geological history'}),dsEvents),dsLayersName,dsLayers);
  if(key==='reservoir')box.append(dsNote);
  for(const [name,items] of Object.entries(s.tools)){const title=make('h3',{textContent:name}),list=name==='Regional steps'?dsRegion:make('div',{className:'ds-tools'},...items.map(command));box.append(title,list)}
  const n=chainSteps.indexOf(key);if(n>=0)box.append(make('div',{className:'ds-next'},...[n&&chainSteps[n-1],chainSteps[n+1]].filter(Boolean).map(k=>make('button',{type:'button',textContent:(chainSteps.indexOf(k)<n?'Back: ':'Next: ')+designSteps[k].name,onclick:()=>visit(k,true)}))));
  dsPanel.append(box);dsBox[key]=box;
 }
 dsPanel.append(make('footer'));buildBlock();
}
// A step takes its place back from an open window or a page of settings.
function visit(key,focus){if(studioWindows.front)studioWindows.leave();if(shell.docked())shell.parameters(false);goStep(key,focus)}
function goStep(key,focus){
 step=key;for(const [k,b] of Object.entries(dsBox))b.hidden=k!==key;dsPanel.scrollTop=0;
 if(designOn==='block'){const [tab,[,view]]=Object.entries(blockTabs).find(([,a])=>a[0].includes(key));if(view&&view!==blockView)showBlock(view);dsNav.dataset.tab=tab;fillSide()}
 for(const b of document.querySelectorAll('[data-ds-step]'))b.setAttribute('aria-current',String(b.dataset.dsStep===key||b.dataset.dsTab!==undefined&&b.dataset.dsTab===dsNav.dataset.tab&&designOn==='block'));
 syncStep();fillPanel();if(focus)dsPanel.querySelector('section:not([hidden]) :is(select,input,button)')?.focus();
}
const stepButton=(key,label=designSteps[key].name)=>{const b=make('button',{type:'button',textContent:label,onclick:()=>visit(key)});b.dataset.dsStep=key;return b};
const geologyEvents=()=>{try{const v=JSON.parse(by('geoHistory').value||'[]');return Array.isArray(v)?v:v.events||[]}catch{return []}};
const eventName=e=>e.name||geologyHistory.types?.[e.type]?.label||geologyHistory.types?.[e.type]?.name||String(e.type||'Event');
function eventRows(){const a=geologyEvents(),g=D?.c.importGrid;if(g)return [make('button',{type:'button',textContent:g.name||'Imported grid',onclick:()=>runCommand(earthModels.parse(g.benchmarkId)?()=>studioEarthLibrary.open():page(1))}),make('button',{type:'button',className:'add',textContent:'Draw on this earth',onclick:()=>runCommand(()=>studioEarthEdit.open())})];return [make('button',{type:'button',textContent:regional()?'Regional horizons':(D?.c.structure||'Layers'),onclick:()=>runCommand(press('geologyOpen'))}),...a.map((e,i)=>make('button',{type:'button',textContent:eventName(e),onclick:()=>runCommand(()=>studioGeology.open(i))})),make('button',{type:'button',className:'add',textContent:'Add event',onclick:()=>runCommand(press('geologyOpen'))})]}
function fillPanel(){
 if(!dsReady||!stepped())return;const c=D?.c,reason=why(c),rocks=c?.importGrid?.rocks&&contents(c.importGrid).find(n=>n.name==='Rocks').kids;
 dsLayersName.textContent=rocks?'Rocks':'Layers';const steps=document.querySelectorAll('#regionalSteps button');dsRegion.previousElementSibling.hidden=dsRegion.hidden=!regional();
 if(regional())dsRegion.replaceChildren(...[...steps].map(r=>command([r.textContent.trim(),'regional',()=>{show('settings');r.click()}])));
 dsEvents.replaceChildren(...eventRows());
 const at=dsLayers.contains(document.activeElement);dsLayers.replaceChildren(...(rocks?rocks.map(q=>{const b=make('button',{type:'button',title:'Show in 3D',onclick:()=>runCommand(q.run)},make('i'),make('span',{textContent:q.name}),make('em',{textContent:q.info}));b.firstChild.style.background=q.color;return b}):reason?[make('p',{textContent:reason})]:c.layers.map((a,k)=>{const b=make('button',{type:'button',onclick:()=>pick(selected===k?-1:k)},make('i'),make('span',{textContent:'Layer '+(k+1)}),make('em',{textContent:Math.round(a[1]).toLocaleString('en')+' m/s'}));b.firstChild.style.background='rgb('+velocityColor(a[1]).slice(0,3).map(Math.round).join()+')';b.setAttribute('aria-pressed',String(k===selected));return b})));
 if(at)dsLayers.children[Math.max(0,selected)]?.focus({preventScroll:true});
 const r=window.studioReservoirWindow?.run;dsNote.textContent=r&&D&&r.c===D.c?'The last run ends after '+Number(r.r.frames.at(-1).t.toPrecision(3))+' years.':r?'The last run belongs to an older model. Run it again.':'No reservoir run for this model yet.';
}
// A layer picked on a section opens its fields in the Earth step.
new MutationObserver(()=>{if(!stepped()||!dsReady||D?.c.importGrid)return;[...dsLayers.children].forEach((b,k)=>b.setAttribute?.('aria-pressed',String(k===selected)));if(!edit.hidden&&selected>=0){if(step!=='earth')goStep('earth');dsLayers.children[selected]?.scrollIntoView({block:'nearest'})}}).observe(edit,{attributes:true,subtree:true,childList:true,attributeFilter:['hidden','class']});

/* Small pictures, all from the current model */
const rgb=v=>v.slice(0,3);
function propertyColor(kind,v){if(kind==='velocity'){const [a,b]=earthRanges.velocity;return velocityColor(1500+4100*Math.max(0,Math.min(1,(v-a)/(b-a))))}const [lo,hi]=earthRanges[kind];return velocityColor(1500+4100*Math.max(0,Math.min(1,(v-lo)/(hi-lo))))}
const hasSeismic=()=>!!D?.arr&&D.arr.length>=D.c.nx*D.c.ny*D.c.nout*D.c.ns;
/* A plane through the model: at(u,v) gives x and y in bins and depth from 0 to 1. */
function cutPlane(kind,w,h,at,upright=true){
 const c=D.c,cv=make('canvas',{width:w,height:h}),g=cv.getContext('2d'),im=g.createImageData(w,h),out=im.data,o=clamp(num('io')||0,c.nout-1);
 if(kind==='seismic'){
  const lut=paletteLUT(),flip=Number(by('polarity')?.value)<0?-1:1,scale=flip*(num('gain')||1)/(D.peak||1);
  for(let i=0;i<w;i++)for(let j=0;j<h;j++){const p=at((i+.5)/w,(j+.5)/h),t=index(c,Math.round(p.x),Math.round(p.y),o)*c.ns,s=p.z*(c.ns-1),k=Math.min(c.ns-2,Math.floor(s)),f=s-k,a=(D.arr[t+k]*(1-f)+D.arr[t+k+1]*f)*scale,q=Math.max(0,Math.min(255,Math.round((a+1)*127.5))),n=4*(j*w+i);out[n]=lut[q*3];out[n+1]=lut[q*3+1];out[n+2]=lut[q*3+2];out[n+3]=255}
 }else{
  const table=new Map(),put=(n,v)=>{const r=Math.round(v*(kind==='density'?200:kind==='impedance'?20:.2));let q=table.get(r);if(!q)table.set(r,q=rgb(propertyColor(kind,v)));out[n]=q[0];out[n+1]=q[1];out[n+2]=q[2];out[n+3]=255};
  for(let i=0;i<w;i++){let last=null;for(let j=0;j<h;j++){const p=at((i+.5)/w,(j+.5)/h),x=Math.round(p.x),y=Math.round(p.y);if(!last||!upright)last=c.importGrid?{x,y}:earthColumn(c,x,y);put(4*(j*w+i),earthProperty(kind,c,last,p.z*c.maxDepth))}}
 }
 g.putImageData(im,0,0);return cv;
}
const lineAt=()=>clamp(num('iy')||0,D.c.ny-1);
function thumb(key,cv){
 const w=cv.width=Math.max(60,Math.round(cv.clientWidth*(devicePixelRatio||1))),h=cv.height=Math.max(40,Math.round(cv.clientHeight*(devicePixelRatio||1))),g=cv.getContext('2d'),css=getComputedStyle(root),ink=css.getPropertyValue('--text').trim(),soft=css.getPropertyValue('--line3').trim();if(!D)return;const c=D.c,along=(u,v)=>({x:u*(c.nx-1),y:lineAt(),z:v}),unit=w/200;g.lineJoin='round';
 const curve=(n,f,color=ink,width=1.6)=>{g.beginPath();for(let i=0;i<n;i++){const [x,y]=f(i);g[i?'lineTo':'moveTo'](x,y)}g.strokeStyle=color;g.lineWidth=width*unit;g.stroke()};
 if(key==='earth')g.drawImage(cutPlane('velocity',Math.min(w,c.nx,220),Math.min(h,110),along),0,0,w,h);
 else if(key==='record'){if(hasSeismic())g.drawImage(cutPlane('seismic',Math.min(w,c.nx,300),Math.min(h,170),along),0,0,w,h)}
 else if(key==='rock'){const l=modelLog(),n=l.z.length,k=Math.max(1,Math.floor(n/h)),m=Math.floor(n/k);[['vp',1500,5500],['vs',0,3500],['rho',1.5,3]].forEach(([q,lo,hi],t)=>{const x0=w*(.04+t*.33);curve(m,i=>[x0+Math.max(0,Math.min(1,(l[q][i*k]-lo)/(hi-lo)))*w*.27,i/(m-1)*h]);if(t)curve(2,i=>[x0-w*.03,i*h],soft,.8)})}
 else if(key==='source'){const q=wavePreviewConfig();if(q)curve(240,i=>{const t=(i/239*2-1)*q.half;return [(.04+.92*i/239)*w,h*(.55-.42*waveValue(q.c,t))]},ink,2)}
 else if(key==='waves'){const r=window.studioFrame.reflectivity(),n=r.h;let top=1e-9;for(const v of r.data)top=Math.max(top,Math.abs(v));curve(2,i=>[i*w,h/2],soft,.8);g.beginPath();for(let i=0;i<n;i++)if(Math.abs(r.data[i])>top*.004){const x=(.03+.94*i/n)*w;g.moveTo(x,h/2);g.lineTo(x,h/2-r.data[i]/top*h*.44)}g.strokeStyle=ink;g.lineWidth=1.5*unit;g.stroke()}
 else if(key==='survey'){const X=(c.nx-1)*c.dx||1,Y=(c.ny-1)*c.dy,s=Math.min(w*.9/X,h*.84/Math.max(Y,1)),nx=Math.min(c.nx,33),ny=Math.min(c.ny,15);g.fillStyle=ink;for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){g.beginPath();g.arc(w/2+(i/Math.max(1,nx-1)-.5)*X*s,h/2+(ny>1?(j/(ny-1)-.5)*Y*s:0),1.5*unit,0,7);g.fill()}}
 else if(key==='reservoir'){const q=window.studioReservoirWindow?.run;if(!q||q.c!==c)return;const {m,r}=q,{nx,ny,nz}=m,f=r.frames.at(-1),a=r.frames[0],flat=ny>1,H=flat?ny:nz,im=make('canvas',{width:nx,height:H}),t=im.getContext('2d'),d=t.createImageData(nx,H),v=new Float32Array(nx*H);let top=1e-9;for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const i=(z*ny+y)*nx+x,k=(flat?y:z)*nx+x,s=Math.abs(r.fluid?f.S[i]-a.S[i]:f.p[i]-a.p[i]);if(s>v[k])v[k]=s;top=Math.max(top,s)}for(let k=0;k<v.length;k++){d.data.set([15,107,120,Math.round(255*Math.sqrt(v[k]/top))],4*k)}t.putImageData(d,0,0);g.drawImage(im,0,0,w,h)}
}
function captions(){
 const c=D?.c;if(!c)return {};const picked=id=>by(id).selectedOptions?.[0]?.text||'',r=window.studioReservoirWindow?.run,n=num('noise');
 const l=modelLog();let lo=Infinity,hi=0;for(const v of l.vp){if(v>1510)lo=Math.min(lo,v);hi=Math.max(hi,v)}
 return {earth:earthTitle.textContent,rock:'Vp '+Math.round(Math.min(lo,hi)).toLocaleString('en')+' to '+Math.round(hi).toLocaleString('en')+' m/s',source:picked('wave')+(shownIn('freq')?', '+num('freq')+' Hz':''),waves:picked('modelMethod'),survey:(c.nx*c.ny).toLocaleString('en')+' traces, '+Number(c.dx.toPrecision(4))+' m',record:n?'Noise '+n+'%':'No random noise',reservoir:window.studioReservoirWindow?.working?'Running…':r&&r.c===c?'After '+Number(r.r.frames.at(-1).t.toPrecision(3))+' years':r?'Older than the model':'Not run'};
}
function buildChain(){dsChain.replaceChildren(...chainSteps.map(k=>{const b=stepButton(k,'');b.append(make('canvas'),make('b',{textContent:designSteps[k].name}),make('small'));b.setAttribute('aria-label',designSteps[k].name);return b}))}
let paintLater=0;
function paintDesign(){clearTimeout(paintLater);if(!stepped())return;paintLater=setTimeout(()=>{
 fillPanel();syncStep();if(!D||busy)return;
 if(designOn==='chain'){const text=captions();for(const b of dsChain.children){const k=b.dataset.dsStep;b.lastChild.textContent=text[k]||'';b.title=text[k]||'';try{thumb(k,b.firstChild)}catch(e){console.warn(e)}}}
 if(designOn==='block'){fillSide();drawBlock();drawSideLog()}
},40)}

/* Earth block: the model as a solid that turns with the pointer. Cuts move its faces inwards. */
const blockAt={yaw:-32,tilt:26,zoom:1,cut:[0,0,.3],show:'velocity',tall:.55},dsCanvas=make('canvas',{id:'dsCanvas',tabIndex:0}),dsScale=make('div',{className:'ds-scale'},make('span'),make('canvas',{width:120,height:8}),make('span'));
let front01=0,blockFaces=null,faceKeep=new Map();
function buildBlock(){
 const what=make('select',{},...[['velocity','P velocity'],['shear','S velocity'],['density','Density'],['impedance','Impedance'],['seismic','Seismic']].map(([v,t])=>new Option(t,v)));what.id='dsShow';what.onchange=()=>{blockAt.show=what.value;drawBlock()};
 const slide=(label,min,max,value,set)=>{const n=make('input',{type:'range',min,max,step:1,value});n.oninput=()=>{set(Number(n.value));drawBlock()};return make('label',{},make('span',{textContent:label}),n)};
 const cut=i=>v=>{blockAt.cut[i]=v/100};
 dsBlock.append(dsCanvas,make('div',{className:'ds-block-bar'},make('label',{},make('span',{textContent:'Show'}),what),slide('Cut along',0,90,0,cut(0)),slide('Cut across',0,90,0,cut(1)),slide('Cut from top',0,90,30,cut(2)),slide('Height',20,120,55,v=>{blockAt.tall=v/100}),dsScale));
 dsCanvas.setAttribute('role','img');dsCanvas.setAttribute('aria-label','Earth model as a block. Drag or use the arrow keys to turn it.');
 let grab=null;
 dsCanvas.onpointerdown=e=>{if(e.button)return;dsCanvas.setPointerCapture(e.pointerId);grab={x:e.clientX,y:e.clientY,yaw:blockAt.yaw,tilt:blockAt.tilt,far:false}};
 dsCanvas.onpointermove=e=>{if(!grab)return;const dx=e.clientX-grab.x,dy=e.clientY-grab.y;if(Math.hypot(dx,dy)>4)grab.far=true;if(!grab.far)return;blockAt.yaw=grab.yaw-dx*.4;blockAt.tilt=Math.max(4,Math.min(88,grab.tilt+dy*.3));drawBlock()};
 dsCanvas.onpointerup=e=>{const g=grab;grab=null;if(!g||g.far)return;const at=spotIn(e);if(!at)return;const c=D.c,y=Math.round(at[1]*(c.ny-1));if(c.ny>1&&y!==num('iy')){by('iy').value=y;for(const t of ['input','change'])by('iy').dispatchEvent(new Event(t,{bubbles:true}))}showPoint({x:Math.round(at[0]*(c.nx-1)),y,z:at[2]*c.maxDepth},e);drawBlock();drawSideLog()};
 dsCanvas.onpointercancel=()=>{grab=null};
 dsCanvas.addEventListener('wheel',e=>{e.preventDefault();blockAt.zoom=Math.max(.4,Math.min(4,blockAt.zoom*Math.exp(-e.deltaY*.0012)));drawBlock()},{passive:false});
 dsCanvas.ondblclick=()=>{Object.assign(blockAt,{yaw:-32,tilt:26,zoom:1});drawBlock()};
 dsCanvas.onkeydown=e=>{const d={ArrowLeft:[-6,0],ArrowRight:[6,0],ArrowUp:[0,5],ArrowDown:[0,-5]}[e.key];if(!d)return;e.preventDefault();blockAt.yaw+=d[0];blockAt.tilt=Math.max(4,Math.min(88,blockAt.tilt+d[1]));drawBlock()};
 dsCanvas.oncontextmenu=e=>{const q=spotIn(e);openMenu(e,q&&{x:Math.round(q[0]*(D.c.nx-1)),y:Math.round(q[1]*(D.c.ny-1)),z:q[2]*D.c.maxDepth,cross:false})};new ResizeObserver(()=>drawBlock()).observe(dsBlock);
}
// Place in the model under the pointer, all from 0 to 1, or null beside the block.
function spotIn(e){const r=dsCanvas.getBoundingClientRect(),x=e.clientX-r.x,y=e.clientY-r.y;for(const f of [...blockFaces||[]].reverse()){const [o,a,b]=f.at,det=a[0]*b[1]-a[1]*b[0],u=((x-o[0])*b[1]-(y-o[1])*b[0])/det,v=(a[0]*(y-o[1])-a[1]*(x-o[0]))/det;if(u>=0&&u<=1&&v>=0&&v<=1)return f.spot(u,v)}return null}
let blockQueued=false;
function drawBlock(){if(blockQueued||designOn!=='block'||blockView!=='block')return;blockQueued=true;requestAnimationFrame(()=>{blockQueued=false;if(designOn==='block'&&blockView==='block')paintBlock()})}
function blockFace(name,at){
 const c=D.c,cols=Math.min(c.nx,320),rows=Math.min(c.ny,220),kind=blockAt.show,mark=[name,kind,at,by('vpPalette').value,by('palette').value,earthRanges[kind]?.join(),num('gain'),by('polarity')?.value,num('io')].join('|'),keep=faceKeep.get(name);if(keep?.mark===mark&&keep.D===D)return keep.cv;
 const X=c.nx-1,Y=c.ny-1,cv=name==='front'?cutPlane(kind,cols,220,(u,v)=>({x:u*X,y:at*Y,z:v})):name==='side'?cutPlane(kind,Math.max(2,rows),220,(u,v)=>({x:at*X,y:u*Y,z:v})):cutPlane(kind,Math.min(cols,150),Math.max(2,Math.min(rows,110)),(u,v)=>({x:u*X,y:v*Y,z:at}),false);
 faceKeep.set(name,{D,mark,cv});return cv;
}
function paintBlock(){
 const w=dsCanvas.clientWidth,h=dsCanvas.clientHeight,ratio=devicePixelRatio||1;if(!w||!h)return;dsCanvas.width=Math.round(w*ratio);dsCanvas.height=Math.round(h*ratio);const g=dsCanvas.getContext('2d');g.scale(ratio,ratio);if(!D)return;
 const c=D.c;if(blockAt.show==='seismic'&&!hasSeismic()){blockAt.show='velocity';by('dsShow').value='velocity'}by('dsShow').options[4].disabled=!hasSeismic();
 const Lx=Math.max(1,(c.nx-1)*c.dx),Ly=c.ny>1?(c.ny-1)*c.dy:.4*Lx,big=Math.max(Lx,Ly),B=[Lx/big,Math.max(.12,Ly/big),blockAt.tall],a=blockAt.yaw*Math.PI/180,t=blockAt.tilt*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a),st=Math.sin(t),ct=Math.cos(t);
 // x to the right, y away from the viewer, z down.
 const flat=(x,y,z)=>{const X=(x-.5)*B[0],Y=(y-.5)*B[1],Z=(z-.5)*B[2],r=X*ca+Y*sa,d=Y*ca-X*sa;return [r,-d*st+Z*ct]},corners=[0,1].flatMap(x=>[0,1].flatMap(y=>[0,1].map(z=>flat(x,y,z)))),wide=Math.max(...corners.map(p=>p[0]))-Math.min(...corners.map(p=>p[0])),high=Math.max(...corners.map(p=>p[1]))-Math.min(...corners.map(p=>p[1]));
 const s=blockAt.zoom*Math.min((w-150)/wide,(h-150)/high),P=(x,y,z)=>{const p=flat(x,y,z);return [w/2+p[0]*s,(h-40)/2+p[1]*s]};
 const front=ca>0?0:1,side=sa>0?1:0,[cx,cy,cz]=blockAt.cut,y0=front?1-cy:cy,x0=side?1-cx:cx,xr=side?[0,x0]:[x0,1],yr=front?[0,y0]:[y0,1],css=getComputedStyle(root),ink=css.getPropertyValue('--text').trim(),line=css.getPropertyValue('--line3').trim();
 // Outline of the whole model behind the cut block.
 const wire=(points)=>{g.beginPath();points.forEach((p,i)=>g[i?'lineTo':'moveTo'](...P(...p)));g.stroke()};g.strokeStyle=line;g.lineWidth=1;
 if(cx||cy||cz)for(const v of [0,1]){wire([[0,0,v],[1,0,v],[1,1,v],[0,1,v],[0,0,v]]);wire([[v,0,0],[v,0,1]]);wire([[v,1,0],[v,1,1]])}
 blockFaces=[];const put=(name,cv,o,p,q,shade,crop,range)=>{const A=P(...o),U=P(...p),V=P(...q),u=[U[0]-A[0],U[1]-A[1]],v=[V[0]-A[0],V[1]-A[1]],[sx,sy,sw,sh]=crop;if(Math.abs(u[0]*v[1]-u[1]*v[0])<1)return;g.save();g.transform(u[0],u[1],v[0],v[1],A[0],A[1]);g.imageSmoothingEnabled=true;g.drawImage(cv,sx*cv.width,sy*cv.height,Math.max(.001,sw*cv.width),Math.max(.001,sh*cv.height),0,0,1,1);if(shade){g.fillStyle='rgba(0,0,0,'+shade+')';g.fillRect(0,0,1,1)}g.restore();g.beginPath();g.moveTo(...A);g.lineTo(...U);g.lineTo(U[0]+v[0],U[1]+v[1]);g.lineTo(...V);g.closePath();g.strokeStyle='rgba(0,0,0,.55)';g.lineWidth=1.2;g.stroke();blockFaces.push({name,at:[A,u,v],spot:(s,t)=>o.map((q0,i)=>q0+s*(p[i]-q0)+t*(q[i]-q0))})};
 const dx=xr[1]-xr[0],dy=yr[1]-yr[0],dz=1-cz;
 put('top',blockFace('top',cz),[xr[0],yr[0],cz],[xr[1],yr[0],cz],[xr[0],yr[1],cz],0,[xr[0],yr[0],dx,dy],xr);
 put('side',blockFace('side',x0),[x0,yr[0],cz],[x0,yr[1],cz],[x0,yr[0],1],.24,[yr[0],cz,dy,dz]);
 put('front',blockFace('front',y0),[xr[0],y0,cz],[xr[1],y0,cz],[xr[0],y0,1],.06,[xr[0],cz,dx,dz],xr);
 // The well, on the front face and across the top.
 const f=wellAt;if(f>=xr[0]&&f<=xr[1]){g.setLineDash([5,4]);for(const [color,width] of [['#fff',3],['#000',1.5]]){g.strokeStyle=color;g.lineWidth=width;wire([[f,y0,cz],[f,y0,1]])}g.setLineDash([])}
 front01=y0;markBlock(g,P);
 // Sizes along the three edges.
 g.fillStyle=ink;g.font='11px '+css.getPropertyValue('--font');g.textAlign='center';const km=m=>m>=1000?Number((m/1000).toPrecision(3))+' km':Math.round(m)+' m',name=(p,text,dx,dy)=>{const q=P(...p);g.fillText(text,q[0]+dx,q[1]+dy)},near=front;
 name([.5,near,1],'X '+km(Lx),0,20);name([side,.5,1],c.ny>1?'Y '+km(Ly):'2D line, drawn as a block',side?40:-40,c.ny>1?18:34);
 {const x=side?0:1,m=front,right=flat(x,m,0)[0]>0;for(const v of [0,.25,.5,.75,1]){const q=P(x,m,v);g.textAlign=right?'left':'right';g.strokeStyle=line;g.lineWidth=1;g.beginPath();g.moveTo(...q);g.lineTo(q[0]+(right?5:-5),q[1]);g.stroke();const seis=blockAt.show==='seismic',size=seis?(c.ns-1)*(c.domain==='Time'?c.dt*1000:c.dz):c.maxDepth;g.fillText(Math.round(v*size).toLocaleString('en')+(v===1?seis&&c.domain==='Time'?' ms':' m':''),q[0]+(right?9:-9),q[1]+4)}}
 const k=dsScale.children[1],kg=k.getContext('2d'),seis=blockAt.show==='seismic',lut=seis&&paletteLUT(),range=seis?null:earthRanges[blockAt.show];for(let i=0;i<120;i++){const q=Math.round(i/119*255);kg.fillStyle='rgb('+(seis?[lut[q*3],lut[q*3+1],lut[q*3+2]]:rgb(propertyColor(blockAt.show,range[0]+i/119*(range[1]-range[0]))).map(Math.round)).join()+')';kg.fillRect(i,0,1,8)}
 dsScale.children[0].textContent=seis?'−':String(range[0]);dsScale.children[2].textContent=seis?'+':range[1]+({velocity:' m/s',shear:' m/s',density:' g/cm³'}[blockAt.show]||'');
}
function showBlock(view){blockView=root.dataset.blockView=view;for(const b of dsBlockTabs.children)b.setAttribute('aria-pressed',String(b.dataset.view===(view==='sections'&&inSpace()?'space':view)));redraw();drawBlock()}
const dsBlockTabs=make('div',{id:'dsViews'},...[['block','Block'],['sections','Sections'],['space','3D']].map(([v,t])=>{const b=make('button',{type:'button',textContent:t,onclick:()=>{if(v==='space'){layoutSpace('space');return}if(v==='sections'&&inSpace())shell.layout('split');showBlock(v)}});b.dataset.view=v;return b}));dsBlockTabs.setAttribute('role','group');dsBlockTabs.setAttribute('aria-label','Middle of the window');
/* Left column of the earth block: steps of the tab, the history, and the well */
const sideLog=make('canvas'),sideTitle=make('h3');
function fillSide(){
 if(designOn!=='block')return;const [keys]=blockTabs[dsNav.dataset.tab||'Build earth'],list=make('div',{className:'ds-steps'},...keys.map(k=>stepButton(k)));for(const b of list.children)b.setAttribute('aria-current',String(b.dataset.dsStep===step));
 dsSide.replaceChildren(dsBlockTabs,list,make('h3',{textContent:'Geological history'}),make('div',{className:'ds-events'},...eventRows()),sideTitle,sideLog);
}
function drawSideLog(){
 if(!D||designOn!=='block'||!sideLog.clientWidth)return;const l=modelLog(),w=sideLog.clientWidth,h=sideLog.clientHeight,ratio=devicePixelRatio||1,css=getComputedStyle(root),ink=css.getPropertyValue('--text').trim(),line=css.getPropertyValue('--line2').trim(),n=l.z.length;sideTitle.textContent=l.name.replace('Model','Well');sideLog.width=Math.round(w*ratio);sideLog.height=Math.round(h*ratio);const g=sideLog.getContext('2d');g.scale(ratio,ratio);g.font='10.5px '+css.getPropertyValue('--font');g.textAlign='center';const W=(w-14)/3;
 [['Vp','vp',1500,5500],['Vs','vs',0,3500],['Density','rho',1.5,3]].forEach(([name,k,lo,hi],t)=>{const x=t*(W+7),top=16,H=h-top-1,at=v=>x+Math.max(0,Math.min(1,(v-lo)/(hi-lo)))*W;g.fillStyle=ink;g.fillText(name,x+W/2,11);if(k==='vp')for(let j=0;j<H;j++){const v=l.vp[Math.min(n-1,Math.round(j/H*(n-1)))];g.fillStyle='rgb('+rgb(velocityColor(v)).map(Math.round).join()+')';g.fillRect(x,top+j,at(v)-x,1.4)}g.beginPath();for(let j=0;j<H;j++){const v=l[k][Math.min(n-1,Math.round(j/H*(n-1)))];g[j?'lineTo':'moveTo'](at(v),top+j)}g.strokeStyle=ink;g.lineWidth=1.2;g.stroke();g.strokeStyle=line;g.lineWidth=1;g.strokeRect(x+.5,top+.5,W-1,H-1)});
}

/* Change of design. Each one remembers its own sections, colours and docked settings. */
const looks={desk:{layout:'quad',order:'seismic',theme:'graphite-pro',docked:true},original:{layout:'split',order:'seismic',theme:'studio-light',docked:false},chain:{layout:'stack',order:'earth',theme:'studio-light',docked:false},sheet:{layout:'split',order:'seismic',theme:'studio-light',docked:false},block:{layout:'split',order:'seismic',theme:'graphite-pro',docked:false}};
const lookNow=()=>({layout:root.dataset.layout,order:by('wsPlotOrder').value,theme:by('bTheme').value,docked:!stepped()&&shell.docked(),ratio:shell.ratio(),tree:treeShown()});
function lookLike(q){if(!q)return;const set=(id,v)=>{const n=by(id);if(v&&n.value!==v){n.value=v;n.dispatchEvent(new Event('change',{bubbles:true}))}};set('bTheme',q.theme);set('wsPlotOrder',q.order);if(shell.docked()!==!!q.docked)shell.parameters(!!q.docked);if(root.dataset.layout!==q.layout)shell.layout(q.layout);shell.ratio(q.ratio??null);if((q.tree??true)!==treeShown())treePane()}
/* The choice stands in Preferences, with a small drawing of each design, and in the View menu. */
const sketches={
 desk:'<path d="M0 0h72v5H0z" class="b"/><path d="M0 6h72v5H0z" class="a"/><path d="M0 12h11v32H0zM61 12h11v32H61z" class="b"/><path d="M12 12h23.500v15.500H12zM36.500 12H60v15.500H36.500zM12 28.500h23.500V44H12zM36.500 28.500H60V44H36.500z" class="c"/>',
 original:'<path d="M0 0h72v6H0z" class="a"/><path d="M0 7h72v8H0z" class="b"/><path d="M3 9h4v4H3zM10 9h4v4h-4zM17 9h4v4h-4zM24 9h4v4h-4zM31 9h4v4h-4z" class="a"/><path d="M0 16h12v28H0z" class="b"/><path d="M13 16h29v28H13zM43 16h29v28H43z" class="c"/>',
 chain:'<path d="M0 0h72v5H0z" class="b"/><path d="M0 6h54v12H0zM0 19h54v12H0z" class="c"/><path d="M55 6h17v25H55z" class="b"/><path d="M0 34h8v8H0zM10.700 34h8v8h-8zM21.300 34h8v8h-8zM32 34h8v8h-8zM42.700 34h8v8h-8zM53.300 34h8v8h-8zM64 34h8v8h-8z" class="a"/>',
 sheet:'<path d="M0 0h12v44H0z" class="b"/><path d="M0 7h12v5H0z" class="a"/><path d="M14 1h22v42H14zM37 1h6v42h-6zM44 1h12v42H44z" class="c"/><path d="M58 0h14v44H58z" class="b"/><path d="M60 37h10v5H60z" class="a"/>',
 block:'<path d="M0 0h72v5H0z" class="b"/><path d="M1 7h12v36H1zM59 7h12v24H59z" class="b"/><path d="M18 19l19-9 17 8-19 10z" class="a"/><path d="M18 20l16.500 9v12L18 32zM54 19L35.500 29v12L54 31z" class="c"/>'};
const designBox=make('div',{id:'dsPick'},...Object.entries(designNames).map(([k,t])=>{const b=make('button',{type:'button',title:'Change the main window: '+t,innerHTML:'<svg viewBox="0 0 72 44" aria-hidden="true">'+sketches[k]+'</svg>',onclick:()=>changeDesign(k)},make('span',{textContent:t}));b.dataset.design=k;return b}));
designBox.setAttribute('role','group');designBox.setAttribute('aria-label','Design of the main window');by('wsOptions').before(make('div',{id:'dsPickPart'},make('strong',{textContent:'Design'}),designBox));
function changeDesign(name){if(!Object.hasOwn(designNames,name)||name===designs.now)return;if(root.dataset.focus)by('bFocus').click();if(studioWindows.front)studioWindows.leave();designs.looks[designs.now]=lookNow();designs.now=name;keepDesign();wearDesign();if(designOn===name)lookLike(designs.looks[name]||looks[name]);redraw();paintDesign();setTimeout(()=>{placeDock();states();redraw()},60)}
/* Original: a ribbon with one tab for each menu. */
const ribbonTabs=make('div',{className:'pro-tabs'}),ribbonBody=make('div',{className:'pro-commands'}),ribbon={};let ribbonAt='File';
function ribbonTab(name){ribbonAt=name;for(const [k,[b,p]] of Object.entries(ribbon)){b.setAttribute('aria-selected',String(k===name));b.tabIndex=k===name?0:-1;p.hidden=k!==name}states()}
function buildRibbon(){
 if(ribbonTabs.children.length)return;ribbonTabs.setAttribute('role','tablist');ribbonTabs.setAttribute('aria-label','Functions');
 for(const name of Object.keys(menus)){const b=make('button',{type:'button',textContent:name,onclick:()=>ribbonTab(name)}),p=make('div',{className:'pro-panel'},...Object.entries(partsOf(name)).map(([h,items])=>{const g=make('div',{className:'pro-group',title:h},...items.map(command));g.setAttribute('role','group');g.setAttribute('aria-label',h);return g}));b.setAttribute('role','tab');p.setAttribute('role','tabpanel');p.setAttribute('aria-label',name);p.onwheel=e=>{if(p.scrollWidth>p.clientWidth&&!e.shiftKey&&Math.abs(e.deltaY)>Math.abs(e.deltaX)){e.preventDefault();p.scrollLeft+=e.deltaY}};ribbonTabs.append(b);ribbonBody.append(p);ribbon[name]=[b,p]}
 ribbonTabs.onkeydown=e=>{const all=[...ribbonTabs.children],i=all.indexOf(e.target),k={ArrowRight:(i+1)%all.length,ArrowLeft:(i-1+all.length)%all.length,Home:0,End:all.length-1}[e.key];if(k===undefined)return;e.preventDefault();all[k].click();all[k].focus()};
}
// The Generate button of the single sheet stands under its steps, and under a page of settings that is open.
function placeRun(){if(designOn!=='sheet')return;const at=shell.docked()?aside:dsPanel.lastChild,run=by('wsExecution');if(run.parentElement!==at)at.append(run)}
new MutationObserver(placeRun).observe(aside,{attributes:true,attributeFilter:['hidden']});new MutationObserver(placeRun).observe(root,{attributes:true});
// A narrow window always has the workspace.
function wearDesign(){
 const name=shell.narrow()?'desk':designs.now;for(const b of designBox.children)b.setAttribute('aria-pressed',String(b.dataset.design===designs.now));
 if(name===designOn)return;const run=by('wsExecution'),title=one('.pro-title');designOn=name;if(name==='desk')stepRow.after(toolbar);else deck.prepend(toolbar);
 for(const n of [dsNav,dsPanel,dsChain,dsSide,dsBlock,ribbonTabs,ribbonBody])n.remove();delete root.dataset.design;delete root.dataset.blockView;delete root.dataset.ribbon;
 if(!stepped()){
  subNav.after(edit);if(name==='desk')toolbar.after(run);else{root.dataset.ribbon='';buildRibbon();one('.pro-name').after(ribbonTabs);title.after(ribbonBody);title.append(run);ribbonTab(ribbonAt)}
  if(!shell.narrow())shell.parameters(true);pick(selected,false);redraw();return;
 }
 root.dataset.design=name;buildSteps();title.append(run);one('.b-search').before(dsNav);by('wsStage').append(dsPanel);dsBox.earth.querySelector('h2').after(edit);
 dsNav.replaceChildren();dsNav.dataset.tab='';shell.parameters(false);
 if(name==='chain'){dsNav.append(...moreSteps.map(k=>stepButton(k)));buildChain();by('wsStage').after(dsChain)}
 if(name==='sheet'){dsNav.append(...chainSteps.concat(moreSteps).map(k=>stepButton(k)));dsPanel.lastChild.append(run)}
 if(name==='block'){for(const [t,[keys]] of Object.entries(blockTabs)){const b=stepButton(keys[0],t);b.dataset.dsTab=t;dsNav.append(b)}by('wsStage').prepend(dsSide);one('#workspace>article').before(dsBlock);showBlock('block')}
 goStep(step);redraw();paintDesign();
}
matchMedia('(max-width:950px)').addEventListener('change',wearDesign);
document.addEventListener('seismodel-generated',paintDesign);document.addEventListener('close',paintDesign,true);
for(const id of ['vpPalette','palette','polarity','gain','earthMin','earthMax','iy','geoHistory','wave','freq','wavePhase','modelMethod','noise','structure','earthProperty'])by(id)?.addEventListener('change',paintDesign);
new MutationObserver(paintDesign).observe(document.body,{attributes:true,attributeFilter:['data-modeling-workflow']});new MutationObserver(paintDesign).observe(root,{attributes:true,attributeFilter:['data-theme']});new ResizeObserver(paintDesign).observe(dsChain);
// Mark of the chosen point in the block, called while it is painted. P gives the pixel of a place in the model, all from 0 to 1.
function markBlock(g,P){
 const p=linkState.at,c=D?.c;blockAt.mark=null;if(!p||!c)return;const a=p.x/Math.max(1,c.nx-1),b=c.ny>1?p.y/(c.ny-1):front01,q=P(a,b,p.z/c.maxDepth),t=P(a,b,0);blockAt.mark=q;
 for(const [color,width] of [['#fff',3.5],['#111',1.5]]){g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(...t);g.lineTo(...q);g.stroke();g.beginPath();g.arc(q[0],q[1],6,0,7);g.stroke()}
}
window.studioDesign={get now(){return designOn},change:changeDesign,step:goStep,names:designNames,steps:designSteps,view:showBlock,block:blockAt,draw:drawBlock};

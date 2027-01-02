/* Detailed earth models: pick one, change it, look inside, build it and shoot it. */
const studioEarthLibrary=(()=>{
'use strict';
const E=earthModels,box=$('earthLibrary'),q={...E.defaults,name:E.ids[0]},css=k=>getComputedStyle(document.documentElement).getPropertyValue(k).trim(),rest=ms=>new Promise(r=>setTimeout(r,ms));
const tint={Water:'#1d3d5c',Shale:'#6f7f7a',Siltstone:'#8f9c86',Sand:'#e3c669','Gas sand':'#e2574c','Oil sand':'#4f9a5b',Limestone:'#7fb2d6',Chalk:'#c6dcea',Marl:'#8aa7a6',Dolomite:'#8d86c9',Anhydrite:'#d79bd0',Salt:'#e8a0b4',Coal:'#1f1f22',Basalt:'#4a4550',Intrusion:'#b0382f',Basement:'#b98a72','Slump deposit':'#a08a5c','Hydrate-bearing sediment':'#dfe9f2','Gas cloud':'#d98a7e','Volcanic ash':'#9d8f98',Reef:'#4fb3bf','Oceanic crust':'#5b6d57','Weathered layer':'#c9a878','Unnamed rock':'#98a4a6','CO2 sand':'#ff8a3d','Glacial till':'#8c7a5b',Peat:'#3a2a1c','Karst limestone':'#2f9fb5',Granite:'#d99a86',Slate:'#5a6675','Massive sulphide':'#ffd400','Brine cavern':'#2f7fe0','Dune sand':'#f2dca0','Frozen ground':'#a9d6ee','Mud breccia':'#8a6a78','Impact breccia':'#b5784a','Impact melt':'#8c2f45'};
const rgb=E.rocks.map(n=>[1,3,5].map(k=>parseInt(tint[n].slice(k,k+2),16)));
const looks={Rocks:null,Vp:['values','m/s'],Vs:['vsValues','m/s'],Density:['rhoValues','g/cm³'],Reflections:null};let look='Vp',seen=null,turn=0,line=.5,working=false;
function image(g,kind,w=g.nx){
 const {nx,nz}=g,im=new ImageData(nx,nz),d=im.data;let lo=1500,hi=5200,a=null;
 if(kind==='Reflections'){a=new Float32Array(nx*nz);const f=E.recipes[g.name_]?.freq||20,half=Math.round(1900/f/g.dz),w=Array.from({length:2*half+1},(_,i)=>{const t=(Math.PI*f*(i-half)*2*g.dz/2800)**2;return (1-2*t)*Math.exp(-t)});let s=0;for(let i=0;i<nx;i++)for(let j=1;j<nz;j++){const k=i*nz+j,p=g.values[k]*g.rhoValues[k],o=g.values[k-1]*g.rhoValues[k-1],r=(p-o)/(p+o);if(Math.abs(r)>.002)for(let m=Math.max(0,j-half);m<=Math.min(nz-1,j+half);m++)a[i*nz+m]+=r*w[m-j+half]}for(const v of a)s+=v*v;hi=3*Math.sqrt(s/a.length)||1}
 else if(kind!=='Rocks'){a=g[looks[kind][0]];[lo,hi]=kind==='Vp'?[1500,(g.nz-1)*g.dz<500?2700:5200]:kind==='Vs'?[0,3000]:[1,2.95]}
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const v=a?a[i*nz+j]:0,c=kind==='Rocks'?rgb[g.rocks[i*nz+j]]:kind==='Reflections'?shade(v/hi):velocityColor(1500+4000*Math.min(1,Math.max(0,(v-lo)/(hi-lo)))),o=4*(j*nx+i);d[o]=c[0];d[o+1]=c[1];d[o+2]=c[2];d[o+3]=255}
 return {im,lo,hi};
}
const shade=t=>{t=Math.max(-1,Math.min(1,t));return t<0?[Math.round(238+t*200),Math.round(238+t*170),Math.round(238+t*110)]:[Math.round(238-t*70),Math.round(238-t*180),Math.round(238-t*200)]};
function put(cv,im,x,y,w,h){const t=document.createElement('canvas');t.width=im.width;t.height=im.height;t.getContext('2d').putImageData(im,0,0);const k=cv.getContext('2d');k.imageSmoothingEnabled=true;k.imageSmoothingQuality='high';k.drawImage(t,x,y,w,h)}
const settings=()=>({...q}),id=()=>E.idOf(q.name,settings());
function draw(){
 const cv=$('elView'),g=seen;if(!g||!box.open)return;const r=devicePixelRatio||1,W=cv.clientWidth,H=cv.clientHeight;if(W<50||H<50)return;cv.width=W*r;cv.height=H*r;const k=cv.getContext('2d'),L=58,T=10,R=74,B=36,w=W-L-R,h=H-T-B,{im,lo,hi}=image(g,look);k.scale(r,r);put(cv,im,L,T,w,h);
 k.strokeStyle=css('--line2');k.strokeRect(L-.5,T-.5,w+1,h+1);k.fillStyle=css('--text');k.font='11px '+(css('--font')||'sans-serif');const lx=(g.nx-1)*g.dx/1000,lz=(g.nz-1)*g.dz/1000;
 k.textAlign='center';for(let x=0;x<=lx+.01;x+=2)k.fillText(x,L+x/lx*w,T+h+16);k.fillText('Distance (km)',L+w/2,H-4);k.textAlign='right';k.textBaseline='middle';const dz=[.05,.1,.25,.5,1].find(v=>lz/v<8)||1;for(let z=0;z<=lz+dz*.01;z+=dz)k.fillText(+z.toFixed(2),L-7,T+z/lz*h);k.save();k.translate(14,T+h/2);k.rotate(-Math.PI/2);k.textAlign='center';k.fillText('Depth (km)',0,0);k.restore();k.textAlign='left';
 if(looks[look]){for(let j=0;j<h;j++){k.fillStyle='rgb('+velocityColor(1500+4000*(1-j/h)).slice(0,3)+')';k.fillRect(L+w+12,T+j,12,1.5)}k.fillStyle=css('--text');for(let i=0;i<=4;i++){const v=lo+(hi-lo)*i/4;k.fillText(hi>10?Math.round(v):v.toFixed(2),L+w+28,T+h*(1-i/4)+(i===4?6:i?0:-5))}}
 k.textBaseline='alphabetic';$('elKey').replaceChildren(...(look==='Rocks'?[...new Set(g.rocks)].map(i=>{const s=document.createElement('span'),b=document.createElement('i');b.style.background=tint[E.rocks[i]];s.append(b,E.rocks[i]);return s}):[]));
}
async function preview(){
 const t=++turn;await rest(30);if(t!==turn||!box.open)return;const rec=E.recipes[q.name],g=await E.make(id(),{size:[480,1,25,25,Math.max(rec.H<3000?1:8,rec.H/420)],y:line*E.W,step:()=>t===turn||false});if(!g||t!==turn)return;g.name_=q.name;seen=g;draw();
}
function words(){
 const rec=E.recipes[q.name],[nx,ny,dx,dy,dz]=E.sizeOf(q),nz=Math.floor(rec.H/dz)+1,n=nx*ny*nz;$('elName').textContent=rec.name;$('elText').textContent=rec.text;$('elSize').textContent=(ny>1?nx+' × '+ny+' × '+nz+' cells of '+dx+' × '+dy+' × '+dz+' m':nx+' × '+nz+' cells of '+dx+' × '+dz+' m')+'. Vp, Vs, density and rock type, '+(n*13/1048576).toFixed(n>4e6?0:1)+' MiB.';
 $('elLineRow').hidden=q.shape!=='volume';$('elWaterRow').hidden=!!rec.land;for(const i of ['elStructureRow','elFaultsRow'])$(i).hidden=q.name==='own';$('elMix').hidden=q.name!=='own';for(const b of $('elCards').children)b.setAttribute('aria-pressed',String(b.dataset.name===q.name));
}
const fields={elShape:'shape',elDetail:'detail',elSeed:'seed',elStructure:'structure',elFaults:'faults',elSand:'sand',elTexture:'texture',elWater:'water',elGas:'gas'};
function show(){for(const [i,k] of Object.entries(fields)){const n=$(i);if(n.type==='checkbox')n.checked=q[k];else n.value=k==='water'?q.water??E.recipes[q.name].water:q[k];const o=$(i+'At');if(o)o.textContent=k==='water'?n.value+' m':Math.round(n.value*100)+' %'}if(q.name==='own'){const m=E.mixOf(q.mix,q.seed);for(const [k,,,,,unit] of E.parts){$('elm_'+k).value=m[k];$('elm_'+k+'At').textContent=Array.isArray(unit)?unit[m[k]]:unit==='tilt'?(Math.atan((m[k]-200)/1000)*180/Math.PI).toFixed(1).replace('-','−')+'°':m[k]+unit}}words()}
// The parts of an own basin. Without a mix of its own, the seed draws one.
for(const [k,label,low,high,step] of E.parts){const l=document.createElement('label'),o=document.createElement('output'),n=document.createElement('input');o.id='elm_'+k+'At';Object.assign(n,{type:'range',id:'elm_'+k,min:low,max:high,step});l.append(label+' ',o,n);$('elParts').append(l)}
function mix(){q.mix=E.mixText(Object.fromEntries(E.parts.map(([k])=>[k,Number($('elm_'+k).value)])))}
$('elDraw').onclick=()=>{q.seed=1+Math.floor(Math.random()*99999);q.mix=E.mixText(E.drawMix(q.seed));show();preview()};$('elClear').onclick=()=>{q.mix=E.mixText({fill:0,beds:60,fold:0,width:4500,tilt:200,erosion:0,normal:0,listric:0,reverse:0,slip:120,salt:0,head:50,channels:0,clinoforms:0,reefs:0,sills:0,slumps:0,gas:0});show();preview()};
function read(){if($('elShape').value!==q.shape)$('elSection').value=$('elShape').value==='volume'?'convolution':'psf';for(const [i,k] of Object.entries(fields)){const n=$(i);q[k]=n.type==='checkbox'?n.checked:['shape','detail'].includes(k)?n.value:Number(n.value)}show()}
function pick(name){if(name!==q.name){q.name=name;q.water=null;if(name==='own')q.structure=q.faults=1}show();preview()}
for(const name of ['own',...E.ids.filter(n=>n!=='own')]){const b=document.createElement('button'),cv=document.createElement('canvas'),t=document.createElement('b');b.type='button';b.dataset.name=name;cv.width=240;cv.height=112;cv.setAttribute('aria-hidden','true');t.textContent=E.recipes[name].name;b.append(cv,t);b.onclick=()=>pick(name);$('elCards').append(b)}
async function picture(cv,name){if(cv.dataset.done)return;const g=await E.make(E.idOf(name),{size:[160,1,75,75,E.recipes[name].H/90]});put(cv,image(g,'Vp').im,0,0,cv.width,cv.height);cv.dataset.done=1}
let painting=false;async function pictures(){if(painting)return;painting=true;for(const b of $('elCards').children){await rest(4);await picture(b.firstChild,b.dataset.name)}painting=false}
const say=(t,bad)=>{$('elNote').textContent=t;$('elNote').classList.toggle('skBad',!!bad)};
const idle=async()=>{for(let i=0;i<4000&&(busy||liveDirty||!D);i++){await rest(50);if(!busy&&i>40&&/^Error/.test($('status').textContent))return}};
// Salt and the seabed are far stronger than the beds. The gain is set so that the beds can be seen.
function level(){const a=D.arr,few=[],hop=Math.max(1,Math.floor(a.length/60000)),n=$('gain');for(let i=0;i<a.length;i+=hop)if(a[i])few.push(Math.abs(a[i]));few.sort((p,q)=>p-q);const v=few[Math.floor(.97*few.length)],most=Number(n.max);if(!v)return;const g=Math.min(most,Math.max(1,D.peak/(v*2)));n.value=g.toFixed(1);n.dispatchEvent(new Event('input',{bubbles:true}))}
// Builds the grid and makes it the project's earth.
async function build(name,own={},shoot=false){
 if(working||busy)throw Error('Wait until the present calculation is ready, or press Stop.');working=true;const key=E.idOf(name,own),rec=E.recipes[name],status=$('status');
 try{
  if(regionalWorkspaceActive){$('chooseInspired').click();await rest(200);await idle()}
  const grid=await readBenchmarkGrid(key,p=>{const t='Building '+rec.name+', '+Math.round(p*100)+' %';say(t);status.textContent=t});
  $('freq').value=rec.freq;$('engineDensity').value='Model';if($('noise').value===$('noise').defaultValue)$('noise').value=1;if(own.section&&$('modelMethod').value!==own.section){$('modelMethod').value=own.section;$('modelMethod').dispatchEvent(new Event('change',{bubbles:true}))}
  studioUseGrid(grid);await rest(50);say('Making the seismic…');await idle();if(D?.c.importGrid!==grid)throw Error(status.textContent||'The model was not built.');level();say('');status.textContent=rec.name+' is ready. Click the earth model to see the rock at any point.';
  if(shoot){studioWaves.change('line');studioWaves.open();const set=(i,v)=>{$(i).value=v;$(i).dispatchEvent(new Event('change',{bubbles:true}))};set('waveMode','shot');set('waveFreq',Math.round(rec.freq*(await navigator.gpu?.requestAdapter().catch(()=>null)?.5:.4)));set('waveRecord',Math.min(12,Math.ceil(rec.H/1000*.85*2)/2));set('waveX',Math.round(rec.shot*E.L));await rest(60);$('waveRun').click()}
  return true;
 }finally{working=false}
}
const go=shoot=>async()=>{read();const buttons=[$('elUse'),$('elShoot'),$('elEdit')];for(const b of buttons)b.disabled=true;try{await build(q.name,{...q,section:$('elSection').value},shoot);box.close()}catch(e){say(e.message,true)}finally{for(const b of buttons)b.disabled=false}};
$('elEdit').onclick=async()=>{await go(false)();if(!box.open)studioEarthEdit.open()};$('elUse').onclick=go(false);$('elShoot').onclick=go(true);$('elClose').onclick=()=>box.close();$('elAnother').onclick=()=>{$('elSeed').value=1+Math.floor(Math.random()*9999);read();preview()};
$('elForm').addEventListener('input',e=>{if(e.target.id.startsWith('elm_')){mix();show();preview();return}if(!fields[e.target.id]&&e.target.id!=='elLine')return;if(e.target.id==='elLine')line=Number(e.target.value);else read();preview()});$('elForm').addEventListener('submit',e=>e.preventDefault());$('elReset').onclick=()=>{Object.assign(q,E.defaults,{water:null});line=.5;$('elLine').value=.5;show();preview()};
for(const k in looks){const b=document.createElement('button');b.type='button';b.textContent=k;b.setAttribute('aria-pressed',String(k===look));b.onclick=()=>{look=k;for(const o of $('elLooks').children)o.setAttribute('aria-pressed',String(o===b));draw()};$('elLooks').append(b)}
$('elView').addEventListener('pointermove',e=>{const g=seen;if(!g)return;const cv=$('elView'),u=(e.offsetX-58)/(cv.clientWidth-132),v=(e.offsetY-10)/(cv.clientHeight-46);if(u<0||u>=1||v<0||v>=1){$('elRead').textContent='';return}const i=Math.floor(u*g.nx)*g.nz+Math.floor(v*g.nz);$('elRead').textContent=E.rocks[g.rocks[i]]+', '+Math.round(v*(g.nz-1)*g.dz)+' m deep: Vp '+Math.round(g.values[i])+' m/s, Vs '+Math.round(g.vsValues[i])+' m/s, density '+g.rhoValues[i].toFixed(2)+' g/cm³'});
new ResizeObserver(draw).observe($('elView'));box.addEventListener('keydown',e=>{if(e.target.matches('input,select'))e.stopPropagation()});
function open(key){const own=E.parse(key||researchGrid?.benchmarkId);if(own)Object.assign(q,own);show();if(q.shape==='volume'&&$('elSection').value==='psf')$('elSection').value='convolution';if(!box.open)box.showModal();say('');preview();pictures()}
return {open,compose(){open();pick('own')},build,picture,image,shade,color:i=>rgb[i].map(v=>v/255),get settings(){return id()}};
})();


(()=>{'use strict';
const e=$, n=id=>Number(e(id).value), status=t=>e('rdStatus').textContent=t;
let attr=null, canceled=false, batch=false, picking=false;
function refreshBodies(){const el=e('rdBody'),i=Number(el.value)||0;el.replaceChildren(...researchBodies.map((b,j)=>new Option((j+1)+' / '+(b.hidden?'[hidden] ':'')+(b.name||b.label),j)));if(researchBodies.length){el.value=Math.min(i,researchBodies.length-1);loadBody();}}
function loadBody(){const b=researchBodies[Number(e('rdBody').value)];if(!b)return;for(const [id,k] of [['rdX','x'],['rdY','y'],['rdZ','z'],['rdRX','rx'],['rdRY','ry'],['rdRZ','rz'],['rdVp','vp'],['rdRho','rho']])e(id).value=b[k];e('rdName').value=b.name||'';e('rdVs').value=b.vs||0;e('rdDip').value=b.dip||0;e('rdQp').value=b.qp||0;e('rdShape').value=b.shape;e('rdLabel').value=b.label;e('rdAngle').value=(b.angle||0)*180/Math.PI;}
function readBody(){const b={name:e('rdName').value.trim(),vs:n('rdVs'),dip:n('rdDip'),qp:n('rdQp'),x:n('rdX'),y:n('rdY'),z:n('rdZ'),rx:n('rdRX'),ry:n('rdRY'),rz:n('rdRZ'),vp:n('rdVp'),rho:n('rdRho'),angle:n('rdAngle')*Math.PI/180,shape:e('rdShape').value,label:e('rdLabel').value};if(!Object.values(b).filter(x=>typeof x==='number').every(Number.isFinite)||Math.min(b.rx,b.ry,b.rz,b.vp,b.rho)<=0)throw Error('Invalid body dimensions/properties');if(b.vs<0||b.vs>=Math.sqrt(.75)*b.vp||b.qp<0||b.qp>5000||Math.abs(b.dip)>85)throw Error('Check Vs (< 0.866 Vp), Qp (0–5000) and dip (±85°)');return b;}
const guard=(fn,label)=>async()=>{if(labJobActive){status('A laboratory calculation is running.');return;}if(label){labJobBegin(label);await labJobTick(null,'Calculating');}try{await fn();if(label)labJobEnd();}catch(err){if(label)labJobEnd(err);status(err.message);}};
for(const action of ['Copy','Toggle','Raise','Lower'])e('rd'+action).onclick=guard(()=>{
 let i=Number(e('rdBody').value),b=researchBodies[i];
 if(!b)throw Error('Select a body first');
 if(action==='Toggle')b.hidden=!b.hidden;
 else if(action==='Copy')i=researchBodies.push({...b,name:(b.name||b.label)+' copy'})-1;
 else {
   const j=i+(action==='Raise'?1:-1);
   if(!researchBodies[j])return;
   [researchBodies[i],researchBodies[j]]=[researchBodies[j],b];i=j;
 }
 refreshBodies();e('rdBody').value=i;loadBody();requestLive();
});
e('rdBody').onchange=loadBody;e('rdAdd').onclick=guard(()=>{researchBodies.push(readBody());if(regionalState.enabled&&e('geoMode').value!=='custom'){e('geoMode').value='custom';e('geoMode').dispatchEvent(new Event('change',{bubbles:true}));}refreshBodies();e('rdBody').value=researchBodies.length-1;loadBody();requestLive();});e('rdApply').onclick=guard(()=>{if(!researchBodies.length)throw Error('Add a body first');Object.assign(researchBodies[Number(e('rdBody').value)],readBody());refreshBodies();requestLive();});e('rdDelete').onclick=()=>{if(researchBodies.length){researchBodies.splice(Number(e('rdBody').value),1);refreshBodies();requestLive();}};e('rdPick').onclick=()=>{picking=true;status('Click within the earth model to set body center, then Add or Update.');};
e('model').addEventListener('pointerdown',ev=>{if(!picking)return;ev.stopImmediatePropagation();const c=D?.c||config(),cv=e('model'),p=studioPlotPointer(cv,ev),{w,h}=studioPlotSizes.get(cv)||{w:cv.clientWidth,h:cv.clientHeight},u=(p.x-STUDIO_PLOT_LEFT)/(w-STUDIO_PLOT_LEFT-STUDIO_MODEL_RIGHT),v=(p.y-STUDIO_PLOT_TOP)/(h-STUDIO_PLOT_TOP-STUDIO_PLOT_BOTTOM);if(u<0||u>1||v<0||v>1)return;e('rdX').value=Math.round((vpZoom.x+u/vpZoom.zx)*(c.nx-1)*c.dx);e('rdY').value=n('iy')*c.dy;e('rdZ').value=Math.round((vpZoom.y+v/vpZoom.zy)*c.maxDepth);picking=false;status('Center picked. Add or update body.');},true);
const gridStatus = text => e('earthGridStatus').textContent = text;
let gridRequest = 0;
e('earthGridImportHost').append(e('rdImport').closest('details'));
const benchmarkSelect=e('earthBenchmark');
const benchmarkGroups=new Map();
for(const [id,grid] of benchmarkGrids){
 const label=grid.group??'Published benchmarks';
 if(!benchmarkGroups.has(label)){
  const group=document.createElement('optgroup');
  group.label=label;
  benchmarkSelect.append(group);
  benchmarkGroups.set(label,group);
 }
 benchmarkGroups.get(label).append(new Option(grid.name,id));
}
function showBenchmark(){
 const {nx,ny,nz,dx,dy,dz,source,note,terms,elastic={}}=benchmarkGrids.get(benchmarkSelect.value);
 const horizontal=ny===1?dx+' m':dx+' × '+dy+' m';
 e('earthBenchmarkDetails').textContent=(ny===1?'2D':'3D')+' / '+nx+' × '+(ny===1?'':ny+' × ')+nz+
  ' samples / '+horizontal+' horizontal, '+dz+' m depth. Loading sets survey geometry and output sampling of 10 m or finer. '+
  (elastic.rho&&elastic.vs?'Published density and S-wave velocity are included.':elastic.rho?'Published density is included. Vs follows the Vp/Vs ratio.':elastic.vs?'Published S-wave velocity is included. Density is constant.':'Density is constant.')+
  (note?' '+note:'');
 e('earthBenchmarkSource').href=source;
 e('earthBenchmarkLicense').hidden=!!terms;
 e('earthBenchmarkTerms').hidden=!terms;
 if(terms){
  const {title,text,credit}=benchmarkTerms[terms],box=e('earthBenchmarkTerms');
  e('earthBenchmarkCredit').textContent=credit;
  box.querySelector('summary').textContent=title;
  box.querySelector('pre').textContent=text;
  e('earthBenchmarkAccept').checked=benchmarkTermsAccepted(terms);
  e('earthBenchmarkAccept').disabled=benchmarkTermsAccepted(terms);
 }
}
benchmarkSelect.onchange=showBenchmark;
showBenchmark();

function setGridPanel(grid){
 e('earthAnalogueTab').setAttribute('aria-pressed',String(!grid));
 e('earthGridTab').setAttribute('aria-pressed',String(grid));
 e('earthGridPanel').hidden=!grid;
 e('earthAnaloguePanel').hidden=grid;
}
const sourceNotice=document.createElement('div');
sourceNotice.className='wide project-source';
sourceNotice.innerHTML='<span></span><button type="button" id="studioUseAnalogue">Switch to analogue model</button>';
e('earthAnaloguePanel').prepend(sourceNotice);
e('studioUseAnalogue').onclick=clearGrid;
// Offer the published grid where a procedural look-alike has one in the app.
const publishedGrids={'Marmousi2-inspired':'marmousi2-vp-10m','SEG/EAGE Salt-inspired':'seg-eage-salt-vp','Overthrust-inspired':'seg-eage-overthrust-vp','BP 2004-inspired':'bp-2004-vp'};
const gridOffer=document.createElement('div');
gridOffer.className='wide project-source';
gridOffer.innerHTML='<span>This preset is a procedural look-alike. The published grid is included.</span><button type="button" id="earthPublishedGrid">Open published grid</button>';
sourceNotice.after(gridOffer);
function showGridOffer(){gridOffer.hidden=!!researchGrid||!publishedGrids[e('structure').value];}
e('structure').addEventListener('change',showGridOffer);
e('earthPublishedGrid').onclick=()=>{
 benchmarkSelect.value=publishedGrids[e('structure').value];
 showBenchmark();setGridPanel(true);benchmarkSelect.focus();
};
function showGridStatus(){
 showGridOffer();
 sourceNotice.hidden=!researchGrid;
 sourceNotice.firstElementChild.textContent=researchGrid?
   (researchGrid.name||'Imported grid')+' remains active. Switch source to use the analogue model.':'';
 e('rdClearImport').disabled=!researchGrid;
 for(const id of ['gridEps','gridDelta','gridDip'])e(id).disabled=true;
 if(!researchGrid){gridStatus('');return;}
 const {name,nx,ny,nz,dz}=researchGrid,extra=[['epsValues','ε'],['deltaValues','δ'],['dipValues','dip']].filter(([k])=>researchGrid[k]).map(r=>r[1]);
 for(const id of ['gridEps','gridDelta','gridDip'])e(id).disabled=false;
 gridStatus((name||'Imported grid')+' / '+nx+' × '+ny+' × '+nz+' samples / '+dz+' m source interval'+(extra.length?' / '+extra.join(', '):''));
}
function clearGrid(){
 gridRequest++;
 if(researchGrid){researchGrid=null;gridAniso(null);requestLive();}
 e('rdImport').value='';
 showGridStatus();
}
// A grid with its own epsilon switches anisotropy on. Leaving it restores the isotropic default.
function gridAniso(grid){
 if(grid?.epsValues)setAniso({anisoMode:grid.dipValues?'TTI':'VTI',anisoSource:'From grid',anisoTiltMode:'Follow bedding'});
 else if(e('anisoSource').value==='From grid')setAniso(anisoDefaults);
}
function activateGrid(grid){
 researchGrid=grid;gridAniso(grid);
 const {nx,ny,dz}=grid;
 e('dim').value=ny===1?'2D':'3D';
 if(grid.dx)e('dx').value=grid.dx;
 if(grid.dy)e('dy').value=grid.dy;
 e('lx').value=(nx-1)*n('dx');
 e('ly').value=Math.max(1,ny-1)*n('dy');
 e('domain').value='Depth';
 // Only refine the output sampling. Preserve the grid spacing and wavelet.
 const refine=!!(grid.benchmarkId||grid.units);
 let interval=refine?Math.min(dz,10):dz;
 if(refine&&e('wave').value==='Ricker'&&n('freq')>0){
  let minVp=1500;
  for(const vp of grid.values)if(vp>0&&vp<minVp)minVp=vp;
  const safe=Math.floor(2*minVp/(6*n('freq')))/2;
  interval=Math.max(.5,Math.min(interval,safe));
 }
 e('dz').value=interval;
 dimensionUI();
 updateDomain();
 showGridStatus();
 requestLive();
}
e('earthAnalogueTab').onclick=()=>{gridRequest++;showGridStatus();setGridPanel(false);};
e('earthGridTab').onclick=()=>setGridPanel(true);
e('rdClearImport').onclick=clearGrid;
document.addEventListener('seismodel-project-load',event=>{
 if(!event.detail.ok)return;
 gridRequest++;
 e('rdImport').value='';
 if(researchGrid?.benchmarkId){benchmarkSelect.value=researchGrid.benchmarkId;showBenchmark();}
 setGridPanel(!!researchGrid);
 showGridStatus();
});
e('earthBenchmarkLoad').onclick=async()=>{
 if(regionalState.enabled){gridStatus('Choose Survey > Inspired models first to load a benchmark grid.');return;}
 const request=++gridRequest;
 const id=benchmarkSelect.value,terms=benchmarkGrids.get(id).terms;
 if(terms&&!benchmarkTermsAccepted(terms)){
  if(!e('earthBenchmarkAccept').checked){gridStatus('Read and accept the terms to load this model.');e('earthBenchmarkAccept').focus();return;}
  acceptBenchmarkTerms(terms);showBenchmark();
 }
 gridStatus('Loading '+benchmarkGrids.get(id).name+'…');
 try{
  const grid=await readBenchmarkGrid(id);
  if(request!==gridRequest)return;
  if(regionalState.enabled)throw Error('Choose Survey > Inspired models first to load a benchmark grid.');
  e('rdImport').value='';
  activateGrid(grid);
 }catch(error){if(request===gridRequest)gridStatus(error.message);}
};
// Validate a linked grid against its saved layout before changing the open project.
// Depth velocity models in fixed-length SEG-Y, one trace per grid column.
async function readSegyGrid(file,settings){
 const {count,start,stride,format,ns,step,measurement}=await segyGridLayout(file);
 const units=settings.units||'m',scale=units==='ft'?.3048:1;
 studioCheckAllocation(count*ns*4+stride*256,'SEG-Y velocity grid');
 const raw=new Float32Array(count*ns),il=new Int32Array(count),xl=new Int32Array(count),px=new Float64Array(count),py=new Float64Array(count);
 const block=Math.max(1,Math.floor(4194304/stride));
 let max=0;
 for(let i=0;i<count;i+=block){
  const m=Math.min(block,count-i),at=start+i*stride,v=new DataView(await file.slice(at,at+m*stride).arrayBuffer());
  for(let j=0;j<m;j++){
   const o=j*stride,k=i+j,s=v.getInt16(o+70)||1,f=s>0?s:-1/s,cdp=v.getInt32(o+180)||v.getInt32(o+184);
   const samples=v.getUint16(o+114);
   if(samples&&samples!==ns)throw Error('SEG-Y traces must all have '+ns+' samples');
   il[k]=v.getInt32(o+188);xl[k]=v.getInt32(o+192);
   px[k]=v.getInt32(o+(cdp?180:72))*f;py[k]=v.getInt32(o+(cdp?184:76))*f;
   for(let z=0;z<ns;z++){
    const q=o+240+4*z,u=v.getUint32(q),x=format===5?v.getFloat32(q):(u>>>31?-1:1)*(u&0xffffff)/16777216*16**(((u>>>24)&127)-64);
    if(!(settings.raw?Number.isFinite(x):x>0&&Number.isFinite(x)))throw Error(settings.raw?'Values must be finite':'Velocity must be positive and finite');
    raw[k*ns+z]=x;if(x>max)max=x;
   }
  }
 }
 // A regular inline/crossline block is 3D. Anything else is read as one section in file order.
 const lines=new Set(il).size,cross=new Set(xl).size;
 let nx=count,ny=1,values=raw,order=null;
 if(lines>1&&cross>1&&lines*cross===count){
  const I=[...new Set(il)].sort((a,b)=>a-b),X=[...new Set(xl)].sort((a,b)=>a-b),iy=new Map(I.map((a,i)=>[a,i])),ix=new Map(X.map((a,i)=>[a,i]));
  order=new Int32Array(count).fill(-1);
  for(let k=0;k<count;k++)order[iy.get(il[k])*cross+ix.get(xl[k])]=k;
  if(order.includes(-1))throw Error('Duplicate inline and crossline numbers in SEG-Y');
  studioCheckAllocation(raw.byteLength*2,'SEG-Y velocity grid');
  nx=cross;ny=lines;values=new Float32Array(raw.length);
  for(let k=0;k<count;k++)values.set(raw.subarray(order[k]*ns,(order[k]+1)*ns),k*ns);
 }
 const factor=settings.raw?1:(max<(units==='ft'?40:20)?1000:1)*scale;
 for(let i=0;i<values.length;i++)values[i]*=factor;
 if(!settings.raw&&max*factor>12000)throw Error('Velocities reach '+Math.round(max*factor)+' m/s. Check the SEG-Y model units and that the file holds velocity.');
 // Spacing is used only when every step along the axis agrees.
 const spacing=(a,b,step)=>{
  const at=k=>order?order[k]:k,length=k=>Math.hypot(px[at(k)]-px[at(k-step)],py[at(k)]-py[at(k-step)]);
  const mean=Math.hypot(px[at(b)]-px[at(a)],py[at(b)]-py[at(a)])/((b-a)/step);
  if(!(mean>0))return null;
  for(let k=a+step;k<=b;k+=step)if(Math.abs(length(k)-mean)>Math.max(1.01,.02*mean))return null;
  return Number((mean*scale).toFixed(3));
 };
 const header=Number((step*scale).toFixed(5)),fromHeader=!settings.linked&&header>=.5&&header<=65;
 return {nx,ny,nz:ns,dz:fromHeader?header:settings.dz,rho:settings.rho,values,units,spacingX:spacing(0,nx-1,1),spacingY:ny>1?spacing(0,(ny-1)*nx,nx):null,
  note:(fromHeader?'':' / depth interval taken from the field')+(measurement===2&&units==='m'?' / read as metres although the header says feet, check SEG-Y model units':'')};
}
async function segyGridLayout(file){
 const v=new DataView(await file.slice(3200,3600).arrayBuffer());
 if(v.byteLength!==400)throw Error('Incomplete SEG-Y header');
 const format=v.getUint16(24),ns=v.getUint16(20),ext=Math.max(0,v.getInt16(304)),start=3600+3200*ext,stride=240+4*ns,count=(file.size-start)/stride;
 if(![1,5].includes(format))throw Error('SEG-Y samples must be IBM or IEEE 32-bit float');
 if(ns<2||!Number.isInteger(count)||count<2)throw Error('Expected big-endian SEG-Y with fixed-length traces');
 return {count,start,stride,format,ns,step:v.getUint16(16)/1000,measurement:v.getUint16(54)};
}
window.studioReadGrid=async(file,settings)=>{
 if(/\.se?gy$/i.test(file.name)){
  if(!(settings.dz>=.5&&settings.dz<=65&&settings.rho>0))throw Error('Invalid depth interval or density');
  const grid=await readSegyGrid(file,settings);
  // Hashing needs the whole file in memory. Larger files are matched by name, size and geometry.
  const digest=file.size<=268435456&&globalThis.crypto?.subtle?await crypto.subtle.digest('SHA-256',await file.arrayBuffer()):null;
  return {...grid,name:file.name,size:file.size,sha256:digest?Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join(''):null};
 }
 studioCheckAllocation(file.size*3,'Velocity grid import');
 const b=await file.arrayBuffer();
 const v=new DataView(b),u=new Uint8Array(b);
 let nx,ny,nz,off=0,le=true;
 if(file.name.toLowerCase().endsWith('.npy')){if(u[0]!==147||String.fromCharCode(...u.slice(1,6))!=='NUMPY')throw Error('Not a NumPy file');
  const ver=u[6],len=ver===1?v.getUint16(8,true):v.getUint32(8,true),head=ver===1?10:12,h=new TextDecoder().decode(u.slice(head,head+len));
  if(!/['"]descr['"]\s*:\s*['"][<>]f4['"]/.test(h)||!/['"]fortran_order['"]\s*:\s*False/.test(h))throw Error('Only C-order float32 NPY supported');
  le=!/['"]>f4['"]/.test(h);
  const shape=h.match(/['"]shape['"]\s*:\s*\(([^)]*)\)/)?.[1].split(',').map(x=>x.trim()).filter(Boolean).map(Number);
  if(shape?.length===2)[ny,nx,nz]=[1,...shape];else if(shape?.length===3)[ny,nx,nz]=shape;else throw Error('Expected 2D or 3D array');off=head+len;}else{nx=settings.nx;ny=settings.ny;nz=b.byteLength/(4*nx*ny);}
 if(nx<2||nz<2||![nx,ny,nz].every(x=>Number.isInteger(x)&&x>0)||off+4*nx*ny*nz!==b.byteLength)throw Error('Invalid grid size');
 const {dz,rho}=settings;if(!(dz>=.5&&dz<=65&&rho>0))throw Error('Invalid depth interval or density');
 const values=new Float32Array(nx*ny*nz);
 for(let i=0;i<values.length;i++){const x=v.getFloat32(off+4*i,le);if(!(settings.raw?Number.isFinite(x):x>0&&Number.isFinite(x)))throw Error(settings.raw?'Values must be finite':'Velocity must be positive and finite');values[i]=x;}
 const digest=globalThis.crypto?.subtle?await crypto.subtle.digest('SHA-256',b):null;
 const sha256=digest?Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join(''):null;
 return {nx,ny,nz,dz,rho,values,name:file.name,size:file.size,sha256};
};
e('rdImport').onchange=guard(async()=>{
 const file=e('rdImport').files[0];
 if(!file)return;
 const request=++gridRequest;
 try{
  if(regionalState.enabled)throw Error('Choose Survey > Inspired models first to import a grid.');
  geometryUI();
  const grid=await window.studioReadGrid(file,{nx:n('nx'),ny:n('ny'),dz:n('rdDz'),rho:n('rdDensity'),units:e('rdUnits').value});
  if(request!==gridRequest||e('earthGridPanel').hidden)return;
  if(regionalState.enabled)throw Error('Choose Survey > Inspired models first to import a grid.');
  if(grid.spacingX)e('dx').value=grid.spacingX;
  if(grid.spacingY)e('dy').value=grid.spacingY;
  if(grid.note!==undefined)e('rdDz').value=grid.dz;
  activateGrid(grid);
  if(grid.note!==undefined)gridStatus(e('earthGridStatus').textContent+' / '+n('dx')+' m trace spacing'+(grid.spacingX?'':' from Survey geometry')+grid.note);
 }catch(error){if(request===gridRequest)gridStatus(error.message);}
});
// Thomsen and dip grids belong to the active velocity grid and must match its size.
for(const [id,key] of [['gridEps','epsValues'],['gridDelta','deltaValues'],['gridDip','dipValues']])e(id).onchange=guard(async()=>{
 const file=e(id).files[0],grid=researchGrid;if(!file||!grid)return;
 const request=++gridRequest;
 try{
  const read=await window.studioReadGrid(file,{nx:grid.nx,ny:grid.ny,dz:grid.dz,rho:1,units:e('rdUnits').value,raw:true});
  if(request!==gridRequest||researchGrid!==grid)return;
  if(read.nx!==grid.nx||read.ny!==grid.ny||read.nz!==grid.nz)throw Error('Expected '+grid.nx+' × '+grid.ny+' × '+grid.nz+' samples like the velocity grid. This file has '+read.nx+' × '+read.ny+' × '+read.nz+'.');
  const scale=key==='dipValues'?Number(e('gridDipUnits').value):1,limit=key==='dipValues'?Math.PI/2+1e-3:1;
  for(let i=0;i<read.values.length;i++){const v=read.values[i]*=scale;if(!(Math.abs(v)<=limit&&(key==='dipValues'||v>-.3)))throw Error(key==='dipValues'?'Dip must be within ±90°. Check the dip units.':'Epsilon and delta must be fractions above −0.3 and at most 1.');}
  grid[key]=read.values;if(!grid.epsValues)grid.epsValues=new Float32Array(read.values.length);
  // Keep a new object so that running calculations and undo use consistent data.
  researchGrid={...grid};gridAniso(researchGrid);showGridStatus();requestLive();
 }catch(error){if(request===gridRequest)gridStatus(error.message);}
 finally{e(id).value='';}
});
function ready(){if(!D||busy||liveDirty)throw Error('Generate current model first');return D;}
function cleanConfig(c){const a={...c};for(const k of Object.keys(effectDefaults))if(!/^(diff|gas|karst|imp|geo)/.test(k))a[k]=effectDefaults[k];a.vpvs=c.vpvs??effectDefaults.vpvs;a.elasticAngle=c.elasticAngle??effectDefaults.elasticAngle;for(const k of ['geoFaultShadow','geoSaltShadow','geoPhaseVar','geoAlias','geoLineMistie','geoMigNoise','geoEdgeDiff'])a[k]=0;for(const k of ['noise','latSmooth','latPatch','latStripe','latTrend','surfAmpComp','latOracle','diffStrength','gasStrength','karstStrength','impStrength'])a[k]=0;for(const k of ['diffStrength','gasStrength','karstStrength','impStrength'])if(c.geoMode!=='seismic')a[k]=c[k];a.geoMode=c.geoMode==='seismic'?'seismic':'body';if(c.regional&&c.geoMode==='custom')Object.assign(a,{geoMode:'custom',geoPhysicalOnly:true,geoShadow:'off',geoScatter:'off',geoCavity:'off'});for(const k of ['rdQVar','rdWaveVar','rdPhase','rdFoot','rdMissingIL','rdMissingXL','rdLowNoise','rdShift','rdIllum','rdPolarity'])a[k]=0;return a;}
function clean(d){studioCheckAllocation(d.arr.byteLength,'Clean reference',[d]);const c=cleanConfig(d.c);return traceBlock(c,0,d.n);}
function hilbert(a,j){let h=0;for(let k=-31;k<=31;k+=2)if(j-k>=0&&j-k<a.length)h+=a[j-k]*2/(Math.PI*k)*(.54+.46*Math.cos(Math.PI*k/32));return h;}
function basicAttributeUnit(kind,c){
 const frequency=c.domain==='Depth'?'cycles/m':'Hz';
 switch(kind){
  case 'phase':return 'rad';
  case 'frequency':return frequency;
  case 'similarity':return 'dimensionless';
  case 'variance':return 'relative amplitude squared';
  case 'sweetness':return 'relative amplitude / sqrt('+frequency+')';
  default:return 'relative amplitude';
 }
}
function makeAttribute(d,kind){studioCheckAllocation(d.arr.byteLength*(kind==='difference'?2:1),'Attribute',[d]);const c=d.c,ns=c.ns,out=new Float32Array(d.arr.length);if(kind==='difference'){const r=clean(d);for(let i=0;i<out.length;i++)out[i]=d.arr[i]-r[i];return {...d,arr:out,attribute:kind,attributeUnit:basicAttributeUnit(kind,c)};}for(let tr=0;tr<d.n;tr++){const a=d.arr.subarray(tr*ns,(tr+1)*ns),b=d.arr.subarray(Math.min(d.n-1,tr+1)*ns,(Math.min(d.n-1,tr+1)+1)*ns);let prev=0;for(let j=0;j<ns;j++){let v=0;if(['envelope','phase','frequency','sweetness'].includes(kind)){const h=hilbert(a,j),p=Math.atan2(h,a[j]),env=Math.hypot(a[j],h),dp=Math.atan2(Math.sin(p-prev),Math.cos(p-prev)),freq=j?dp/(2*Math.PI*(c.domain==='Depth'?c.dz:c.dt/1000)):0;v=kind==='envelope'?env:kind==='phase'?p:kind==='frequency'?freq:env/Math.sqrt(Math.max(.01,Math.abs(freq)));prev=p;}else{let aa=0,bb=0,ab=0,sum=0,k=0;for(let z=Math.max(0,j-5);z<=Math.min(ns-1,j+5);z++){aa+=a[z]**2;bb+=b[z]**2;ab+=a[z]*b[z];sum+=a[z];k++;}v=kind==='rms'?Math.sqrt(aa/k):kind==='variance'?Math.max(0,aa/k-(sum/k)**2):ab/Math.max(1e-20,Math.sqrt(aa*bb));}out[tr*ns+j]=v;}}return {...d,arr:out,attribute:kind,attributeUnit:basicAttributeUnit(kind,c)};}
let rdRedraw=null;
let researchViewer=null;
function plotSection(d){
 const c=d.c,data=d.arr;
 let max=1e-20;for(const sample of data)max=Math.max(max,Math.abs(sample));
 e('rdOutput').hidden=false;
 researchViewer??=studioResultView({name:'Research result',canvases:['rdPlot'],ratio:'1000 / 480',survey:true});
 rdRedraw=()=>researchViewer.paint();
 const names={rms:'RMS amplitude',envelope:'Envelope',phase:'Phase',frequency:'Instantaneous frequency'},title=names[d.attribute]||(d.attribute||'Result').replace(/^./,x=>x.toUpperCase());
 researchViewer.show([[{data:d,title,lo:-max,hi:max,unit:d.attributeUnit||'relative amplitude',color:studioSeismicColor}]],{at:{kind:'inline',pos:Math.min(c.ny-1,n('iy'))}});
}
studioWatchPlots(['rdPlot'],()=>rdRedraw?.());
e('rdCompute').onclick=guard(()=>{attr=makeAttribute(ready(),e('rdAttr').value);plotSection(attr);e('rdReport').textContent=attr.attribute+' / '+attr.attributeUnit+' / signed relative color scale';status('Attribute computed.');},'Basic attribute calculation');
function attrReady(){if(!attr||attr.c!==ready().c)throw Error('Compute an attribute for the current dataset');return attr;}
e('rdAttrNpy').onclick=guard(()=>{const a=attrReady();download(a.attribute+'.npy',numpyParts(a));});e('rdAttrSegy').onclick=guard(()=>{const a=attrReady();return exportTraceChunks(a,false,'seismic',a.attribute+'.sgy');});e('rdAttrParquet').onclick=guard(()=>{const a=attrReady();download(a.attribute+'.parquet',parquetParts(a,'seismic'));});
e('rdQC').onclick=guard(()=>{const d=ready(),r=clean(d),a=d.arr;let signal=0,err=0,sum=0,peak=0;for(let i=0;i<a.length;i++){signal+=r[i]**2;err+=(a[i]-r[i])**2;sum+=a[i]**2;peak=Math.max(peak,Math.abs(a[i]));}researchViewer?.clear();rdRedraw=()=>{const c=d.c,cv=e('rdPlot'),{ctx,w,h}=studioFixedPlot(cv,1000,450);ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);const bins=new Uint32Array(80);for(const x of a)bins[Math.min(79,Math.floor((x/Math.max(peak,1e-20)+1)*40))]++;let max=Math.max(...bins);ctx.fillStyle='#08743b';for(let i=0;i<80;i++)ctx.fillRect(20+i*(w/2-40)/80,h/2-20-(h/2-50)*bins[i]/max,(w/2-40)/80-1,(h/2-50)*bins[i]/max);ctx.fillStyle='#233b40';ctx.fillText('Amplitude histogram',20,20);const tr=Math.min(d.n-1,Math.floor(d.n/2)),N=Math.min(c.ns,512),spec=[];for(let k=0;k<=N/2;k++){let re=0,im=0;for(let j=0;j<N;j++){const t=2*Math.PI*k*j/N,v=a[tr*c.ns+j];re+=v*Math.cos(t);im-=v*Math.sin(t);}spec.push(Math.hypot(re,im));}max=Math.max(...spec,1e-20);ctx.strokeStyle='#08743b';ctx.beginPath();spec.forEach((v,i)=>{let x=w/2+20+i/(spec.length-1)*(w/2-40),y=h/2-20-v/max*(h/2-50);i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.stroke();ctx.fillText('Central trace amplitude spectrum',w/2+20,20);ctx.strokeStyle='#2463a0';ctx.beginPath();for(let j=0;j<c.ns;j++){const x=20+j/(c.ns-1)*(w-40),y=h*.75-a[tr*c.ns+j]/Math.max(peak,1e-20)*h*.20;j?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();ctx.strokeStyle='#b84b42';ctx.beginPath();for(let j=0;j<c.ns;j++){const x=20+j/(c.ns-1)*(w-40),y=h*.75-r[tr*c.ns+j]/Math.max(peak,1e-20)*h*.20;j?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();ctx.fillText('Trace comparison: current blue / clean red',20,h/2+20);};rdRedraw();e('rdOutput').hidden=false;e('rdReport').textContent='RMS '+Math.sqrt(sum/a.length).toPrecision(5)+' | Peak '+peak.toPrecision(5)+' | Reference/difference energy ratio '+(10*Math.log10(signal/Math.max(err,1e-30))).toFixed(2)+' dB (includes all effects, not pure noise SNR)';},'Quality control');
e('rdCancel').onclick=()=>{canceled=true;status('Cancellation requested.');};
/* Training data */
for(const [k,name] of Object.entries(studioTraining.classes)){const l=document.createElement('label'),b=document.createElement('input');l.className='check';b.type='checkbox';b.checked=true;b.value=k;l.append(b,' '+name);e('rdClasses').append(l);}
e('rdGeology').onchange=()=>{e('rdVaried').hidden=e('rdGeology').value!=='varied';};
const trainingOptions=()=>studioTraining.check({classes:[...e('rdClasses').querySelectorAll('input:checked')].map(b=>b.value),throw:[n('rdThrowMin'),n('rdThrowMax')],dip:[n('rdDipMin'),n('rdDipMax')],noise:[n('rdNoiseMin'),n('rdNoiseMax')],folds:e('rdFolds').checked});
const stopped=()=>{if(canceled)throw Error('Calculation cancelled');};
let previews=0,previewed=null;const previewLook=studioLook(()=>paintPreview());studioDisplays.add('#rdPreviewPlot',{name:'Random model preview',fields:previewLook.fields});
function paintPreview(){
 if(!previewed)return;const {a,c,top,fault}=previewed,cv=e('rdPreviewPlot'),g=cv.getContext('2d'),lut=previewLook.lut,gain=previewLook.scale;cv.width=c.nx;cv.height=c.ns;const img=g.createImageData(c.nx,c.ns);
 for(let x=0;x<c.nx;x++)for(let j=0;j<c.ns;j++){const i=x*c.ns+j,v=Math.max(0,Math.min(255,128+127*a[i]*gain/top)),q=3*Math.round(v);img.data.set(fault[i]?[225,40,40,255]:lut?[lut[q],lut[q+1],lut[q+2],255]:[v,v,v,255],4*(j*c.nx+x));}
 g.putImageData(img,0,0);cv.hidden=false;
}
e('rdPreview').onclick=guard(async()=>{
 canceled=false;const d=ready(),o=trainingOptions(),line=d.c.ny>>1,list=studioTraining.schedule(o.classes,o.classes.length,d.c.seed+Math.floor(previews/o.classes.length)),type=list[previews%list.length],{c,found}=await studioTraining.varied(d.c,type,o,(d.c.seed+7919*++previews)>>>0,{line,tick:async v=>{stopped();await labJobTick(.5*v,'Labels');}});
 const a=new Float32Array(c.nx*c.ns);for(let x=0;x<c.nx;x+=16){stopped();const to=Math.min(c.nx,x+16);a.set(traceBlock(c,line*c.nx+x,line*c.nx+to),x*c.ns);await labJobTick(.5+.5*to/c.nx,'Seismic');}
 const size=[...a.filter((_,i)=>i%7===0)].map(Math.abs).sort((x,y)=>x-y),top=size[Math.floor(.985*size.length)]||1;previewed={a,c,top,fault:found.fault};paintPreview();requestAnimationFrame(()=>e('rdPreviewNote').scrollIntoView({block:'nearest'}));e('rdPreviewNote').textContent=studioTraining.classes[type]+': '+(found.faults.filter(f=>f.samples).map(f=>'fault '+f.id+' '+f.type+', dip '+f.dip_deg+'°, throw '+Math.abs(f.throw_m)+' m').join('; ')||'no faults')+'. Faults in red are labels and are not in the seismic files.';
},'Random model preview');
e('rdML').onclick=guard(async()=>{
 if(batch)throw Error('Batch already running');
 const d=ready(),varied=e('rdGeology').value==='varied',blind=varied&&e('rdBlind').checked,o=varied?trainingOptions():null,count=Math.max(1,Math.min(1000,Math.floor(n('rdCount'))||1)),limit=134217728;
 const propertySamples=d.c.nx*d.c.ny*(d.c.domain==='Depth'?d.c.ns:Math.round(d.c.maxDepth/(d.c.dz||5))+1),one=d.arr.byteLength*5+propertySamples*4*5;
 studioCheckAllocation(d.arr.byteLength*8+propertySamples*4*14+2*Math.min(one*count,limit+one),'ML batch',[d]);batch=true;canceled=false;
 const order=varied?studioTraining.schedule(o.classes,count,d.c.seed):null,ids=blind?studioTraining.names(count):null,rows=[],packs={data:{name:blind?'answer_key':'training_data',files:[],bytes:0,part:0},test:{name:'blind_test',files:[],bytes:0,part:0}};
 const json=v=>[JSON.stringify(v,null,2)],put=async(pack,name,parts)=>{const b=await new Blob(parts).arrayBuffer();pack.files.push([name,b]);pack.bytes+=b.byteLength;};
 const save=async pack=>{if(!pack.files.length)return;download(pack.name+'_part_'+String(++pack.part).padStart(2,'0')+'.zip',zipStore(pack.files),'application/zip');pack.files=[];pack.bytes=0;await new Promise(r=>setTimeout(r,400));};
 try{
  for(let i=0;i<count&&!canceled;i++){
   const at=async(v,text)=>{stopped();await labJobTick((i+v)/count,'Model '+(i+1)+' / '+count+': '+text);};await at(0,'labels');
   const seed=(d.c.seed+i)>>>0,tick=v=>at(.15*v,'labels'),model=varied?await studioTraining.varied(d.c,order[i],o,(Math.imul(d.c.seed,0x9e3779b1)+Math.imul(i,7919))>>>0,{tick}):{c:{...d.c,seed}},c=model.c,found=model.found||await studioTraining.labels(c,{tick});
   const noisy=new Float32Array(d.arr.length),ref=new Float32Array(d.arr.length),cc=cleanConfig(c);
   for(const [conf,out,from,text] of [[c,noisy,.15,'noisy seismic'],[cc,ref,.5,'clean seismic']]){for(let t=0;t<d.n;t+=32){const end=Math.min(d.n,t+32);out.set(traceBlock(conf,t,end),t*c.ns);await at(from+.35*end/d.n,text);}if(!await lateralProcess(conf,out,()=>canceled))stopped();}
   await at(.85,'rock properties and files');
   const id=blind?ids[i]:(varied?'model_':'realization_')+String(i+1).padStart(4,'0'),dir=id+'/',main=packs.data,add=(name,data)=>put(main,dir+name,numpyParts(data));
   if(blind){await put(packs.test,dir+'seismic.npy',numpyParts({c,arr:noisy}));await put(packs.test,dir+'survey.json',json({id,domain:c.domain,sample_interval:c.domain==='Depth'?c.dz:c.dt,sample_unit:c.domain==='Depth'?'m':'ms',axes:c.dim==='2D'?['trace','sample']:['inline','trace','sample'],trace_spacing_m:c.dx,...(c.dim==='2D'?{}:{line_spacing_m:c.dy})}));}
   else await add('noisy.npy',{c,arr:noisy});
   await add('clean.npy',{c,arr:ref});
   if(found){await put(main,dir+'fault_id.npy',studioTraining.labelParts(c,found.fault));await put(main,dir+'layer.npy',studioTraining.labelParts(c,found.layer));await add('relative_age.npy',{c,arr:found.age});}
   for(const kind of ['velocity','shear','density','impedance'])await add(kind+'.npy',velocityData(c,kind));
   const vd=velocityData(c),mask=new Float32Array(vd.arr.length);for(let y=0;y<c.ny;y++)for(let x=0;x<c.nx;x++){const bodies=earthColumn(c,x,y).bodies.filter(b=>!b.history||b.owner?.name);if(bodies.length)for(let j=0;j<vd.c.ns;j++)if(bodies.some(b=>j*vd.c.dz>=b.top&&j*vd.c.dz<b.base))mask[(y*c.nx+x)*vd.c.ns+j]=1;}
   await add('body_mask.npy',{c:vd.c,arr:mask});
   const split=blind?'test':!varied?'train':i%10===9?'test':i%10===8?'validation':'train',faults=found?.faults.filter(f=>f.samples)||[],kind=varied?order[i]:'current model';
   await put(main,dir+'metadata.json',json({id,fault_class:kind,faults,notes:found?found.notes:['An imported grid has no fault or layer labels.'],labels:{grid:'fault_id, layer and relative_age use the axes and samples of the seismic. Property files and body_mask use depth.',fault_id:'0 = none, otherwise the id in faults. Two faults at one sample: the youngest.',layer:'0 = water, 1 = uppermost layer, 101 and up = rock made by geological event 1, 2, …',relative_age:'0 = water, 0–1 = rock made by an event, 1 and up = layer number plus the fraction of its thickness. Larger is older.',throw_m:'Positive for normal, negative for reverse movement.'},split,splitPolicy:varied?'Independent random models. The split is by position in a shuffled order.':'Single geological family; assign independent families to validation/test externally',configuration:{...c,importGrid:undefined}}));
   rows.push([id,kind,split,c.seed,faults.length,faults.map(f=>f.type).join(' '),faults.map(f=>f.dip_deg).join(' '),faults.map(f=>f.throw_m).join(' ')]);
   for(const pack of Object.values(packs))if(pack.bytes>limit&&i<count-1)await save(pack);
   status('Generated '+(i+1)+' / '+count+(found?.notes.length?'. '+found.notes[0]:''));
  }
  stopped();
 }finally{
  try{if(rows.length){await put(packs.data,'index.csv',[['id,fault_class,split,seed,faults,types,dips_deg,throws_m',...rows.map(r=>r.map(v=>/[,"]/.test(v)?'"'+String(v).replaceAll('"','""')+'"':v).join(','))].join('\n')+'\n']);await save(packs.data);await save(packs.test);}}finally{batch=false;}
 }
},'ML training dataset');
e('rdStream').onclick=guard(async()=>{const d=ready();if(!window.showSaveFilePicker)throw Error('Direct disk streaming requires a supported Chromium browser; use normal NPY export otherwise.');const handle=await showSaveFilePicker({suggestedName:'synthetic.npy',types:[{description:'NumPy',accept:{'application/octet-stream':['.npy']}}]}),writer=await handle.createWritable();try{for(const part of numpyParts(d))await writer.write(part);await writer.close();status('NPY written directly to disk.');}catch(err){await writer.abort();throw err;}});
e('rdBench').onclick=guard(()=>{const d=ready(),count=Math.min(d.n,32),t=performance.now();traceBlock(d.c,0,count);status(count+' traces: '+(performance.now()-t).toFixed(1)+' ms on one thread (sample benchmark).');});
e('rdTest').onclick=guard(()=>{const d=ready(),c=d.c,a=traceBlock(c,0,1),b=traceBlock(c,0,1),p=numpyParts({c:{...c,nx:1,ny:1,dim:'2D'},arr:a}),tests=[['Deterministic trace',a.every((v,i)=>v===b[i])],['Finite trace',a.every(Number.isFinite)],['Normal incidence RC',Math.abs((6000-4000)/(6000+4000)-.2)<1e-12],['NPY magic',p[0][0]===147&&p[0][1]===78],['NPY alignment',(p[0].length+p[1].length)%64===0],['Positive material',earthMaterial(c,earthColumn(c,0,0),c.water+1).every(v=>v>0)],['SEG-Y format code',new DataView(traceFile({c:{...c,nx:1,ny:1,nout:1},n:1,arr:a},false,'seismic',true)).getInt16(3224)===5]];status(tests.map(([k,v])=>(v?'PASS ':'FAIL ')+k).join(' / '));e('rdOutput').hidden=false;e('rdReport').textContent=tests.map(([k,v])=>(v?'PASS ':'FAIL ')+k).join('\n');});
e('rdGPU').textContent=navigator.gpu?'WebGPU detected; modeling still uses CPU workers.':'WebGPU unavailable; CPU workers remain enabled.';
refreshBodies();document.addEventListener('seismodel-objects',refreshBodies);document.addEventListener('seismodel-project-load',event=>{if(event.detail.ok)refreshBodies();});
})();

// VTI and TTI properties. Vp and Vs are velocities along the symmetry axis, which is vertical for
// VTI and normal to the beds for TTI. Dip is in radians, positive when beds deepen with X.
const anisoMethods=['convolution','ray','eikonal','fmm','dijkstra'];
function anisotropic(c){return c.anisoMode==='VTI'||c.anisoMode==='TTI';}
function anisoLayerList(c){return (c.anisoLayers||'').split(';').map(r=>r.trim()).filter(Boolean).map(r=>r.split(/[\s,]+/).map(Number));}
// Epsilon, delta and bed dip at one point of a model column.
function anisoValues(c,col,z){
 const g=c.importGrid;let at=0,v;
 if(g){
  const ix=Math.max(0,Math.min(g.nx-1,Math.round(col.x))),iy=Math.max(0,Math.min(g.ny-1,Math.round(col.y)));
  at=(iy*g.nx+ix)*g.nz+Math.max(0,Math.min(g.nz-1,Math.floor(z/g.dz+1e-9)));v=g.values[at];
  if(c.anisoSource!=='From grid'&&(g.vsValues?!g.vsValues[at]:Math.abs(v-1500)<30))return [0,0,0];
 }else{
  if(z<col.water||col.bodies.some(b=>b.absolute&&z>=b.top&&z<b.base))return [0,0,0];
 }
 let e=c.anisoEps,d=c.anisoDelta;
 if(c.anisoSource==='From grid'){if(!g?.epsValues)return [0,0,0];e=g.epsValues[at];d=g.deltaValues?g.deltaValues[at]:0;}
 else if(c.anisoSource==='By rock'){
  // Share of the shale value for each rock of a detailed earth, in tenths from '0', in the order of earthModels.rocks.
  if(!g?.rocks)return [0,0,0];const w=('0:11101600091003693000501250090001410'.charCodeAt(g.rocks[at])-48)/10;if(!(w>0))return [0,0,0];e*=w;d*=w;
 }else if(c.anisoSource==='By layer'&&!g){
  let k=0;while(k<col.bounds.length&&z>=col.bounds[k])k++;
  [e,d=0]=anisoLayerList(c)[k]||[0,0];
 }else if(c.anisoSource!=='Uniform'){
  // Shales occupy a velocity range. Slower and faster rocks fade to isotropic over 10% of the limit.
  if(!g)v=earthMaterial(c,col,z)[0];
  const w=Math.max(0,Math.min(1,1+(v-c.anisoVmin)/(.1*c.anisoVmin),1+(c.anisoVmax-v)/(.1*c.anisoVmax)));e*=w;d*=w;
 }
 if(!e&&!d)return [0,0,0];
 if(c.anisoMode!=='TTI')return [e,d,0];
 return [e,d,c.anisoTiltMode==='Constant'?c.anisoTilt*Math.PI/180:g?(c.anisoSource==='From grid'&&g.dipValues||anisoGridDip(c))[at]:anisoBedDip(c,col,z)];
}
// Dip from the interfaces above and below. The gentler side is used at faults.
function anisoBedDip(c,col,z,cross=false){
 const name=cross?'crossSlopes':'slopes';
 if(!col[name]){
  const side=h=>{
   const x=cross?col.x:Math.max(0,Math.min(c.nx-1,col.x+h)),y=cross?Math.max(0,Math.min(c.ny-1,col.y+h)):col.y;if(x===col.x&&y===col.y)return null;
   let last=0;const b=c.regional?regionalColumn(c,x,y).bounds:col.history?geologyHistory.column(c,x,y).bounds:c.layers.map((_,k)=>(last=Math.max(last+layerGap(c),depth(c,k,x,y)))+c.water);
   return b.map((v,k)=>(v-col.bounds[k])/(cross?(y-col.y)*c.dy:(x-col.x)*c.dx));
  },a=side(-1),b=side(1);
  col[name]=col.bounds.map((_,k)=>!a?b[k]:!b?a[k]:a[k]*b[k]<=0?0:Math.abs(a[k])<Math.abs(b[k])?a[k]:b[k]);
 }
 const n=col.bounds.length;let k=0;while(k<n&&z>=col.bounds[k])k++;
 const hi=k?col.bounds[k-1]:col.water||0,s0=k?col[name][k-1]:0;
 return Math.atan(k===n?s0:s0+(col[name][k]-s0)*(z-hi)/Math.max(1,col.bounds[k]-hi));
}
// Dip of a velocity grid from a smoothed structure tensor on each inline, or on each crossline for the dip along Y.
const anisoDipCache=new WeakMap();
function anisoGridDip(c,cross=false){
 const g=c.importGrid,held=anisoDipCache.get(g)||{},kept=cross?'y':'x';let dip=held[kept];if(dip)return dip;
 const {nz,values}=g,nx=cross?g.ny:g.nx,ny=cross?g.nx:g.ny,step=cross?c.dy:c.dx,near=cross?g.nx*nz:nz,far=cross?nz:g.nx*nz,size=nx*nz;dip=new Float32Array(values.length);
 const L=Math.max(5*g.dz,2*step),rx=Math.max(1,Math.round(L/step)),rz=Math.max(1,Math.round(L/g.dz));
 const blur=a=>{for(let pass=0;pass<2;pass++)for(const [lines,count,across,along,r] of [[nx,nz,nz,1,rz],[nz,nx,1,nz,rx]]){
  const row=new Float64Array(count);
  for(let i=0;i<lines;i++){
   const o=i*across;let sum=0;for(let j=-r;j<=r;j++)sum+=a[o+Math.max(0,Math.min(count-1,j))*along];
   for(let j=0;j<count;j++){row[j]=sum/(2*r+1);sum+=a[o+Math.min(count-1,j+r+1)*along]-a[o+Math.max(0,j-r)*along];}
   for(let j=0;j<count;j++)a[o+j*along]=row[j];
  }
 }return a;};
 for(let y=0;y<ny;y++){
  const o=y*far,xx=new Float32Array(size),zz=new Float32Array(size),xz=new Float32Array(size);
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
   const k=i*nz+j,i0=Math.max(0,i-1),i1=Math.min(nx-1,i+1),j0=Math.max(0,j-1),j1=Math.min(nz-1,j+1);
   const a=(values[o+i1*near+j]-values[o+i0*near+j])/((i1-i0)*step),b=(values[o+i*near+j1]-values[o+i*near+j0])/((j1-j0)*g.dz);
   xx[k]=a*a;zz[k]=b*b;xz[k]=a*b;
  }
  blur(xx);blur(zz);blur(xz);
  for(let k=0;k<size;k++){
   const total=xx[k]+zz[k],diff=zz[k]-xx[k],gap=Math.hypot(diff,2*xz[k]);
   // Weak or conflicting structure fades to flat.
   dip[o+Math.floor(k/nz)*near+k%nz]=total>1e-12?-.5*Math.atan2(2*xz[k],diff)*Math.min(1,2*gap/total):0;
  }
 }
 held[kept]=dip;anisoDipCache.set(g,held);return dip;
}
// Epsilon, delta and the X and Y parts of the unit symmetry axis for 3D waves. Beds may dip along Y too. A constant tilt lies in the inline.
function anisoAxis(c,col,z){
 const [e,d,dip=0]=anisoValues(c,col,z),g=c.importGrid;if(c.anisoMode!=='TTI'||!e&&!d)return [e,d,0,0];
 if(c.anisoTiltMode==='Constant'||c.ny<2||g&&c.anisoSource==='From grid'&&g.dipValues)return [e,d,-Math.sin(dip),0];
 const a=Math.tan(dip),b=Math.tan(g?anisoGridDip(c,true)[(Math.max(0,Math.min(g.ny-1,Math.round(col.y)))*g.nx+Math.max(0,Math.min(g.nx-1,Math.round(col.x))))*g.nz+Math.max(0,Math.min(g.nz-1,Math.floor(z/g.dz+1e-9)))]:anisoBedDip(c,col,z,true)),m=Math.hypot(1,a,b);
 return [e,d,-a/m,-b/m];
}
// Vertical P velocity relative to the axis velocity, with the pseudo-acoustic dispersion relation.
function anisoVertical(c,col,z){
 const [e,d,a]=anisoValues(c,col,z);if(!a)return 1;
 const q=1+2*e*Math.sin(a)**2;return Math.sqrt(.5*q+.5*Math.sqrt(Math.max(0,q*q-2*(e-d)*Math.sin(2*a)**2)));
}
// Vertical times and normal-incidence reflectivity in a tilted medium.
function tiltedEvents(c,x,y,events){
 const g=c.importGrid;
 if(g){
  const out=[],base=(y*g.nx+x)*g.nz,col={x,y},at=j=>[g.values[base+j]*anisoVertical(c,col,j*g.dz),g.rhoValues?g.rhoValues[base+j]:1];
  let t=0,v2=0,[v,r]=at(0);
  for(let j=1;j<g.nz;j++){const [nv,nr]=at(j),dt=2*g.dz/v;t+=dt;v2+=dt*v*v;if(v!==nv||r!==nr)out.push([t,(nv*nr-v*r)/(nv*nr+v*r),j*g.dz,v,Math.sqrt(v2/t),t]);v=nv;r=nr;}
  return out.length?out:events;
 }
 const col=earthColumn(c,x,y);let last=col.water,shift=0;
 return events.map(e=>{
  const [t,rc,z,v,vr,tq]=e;if(z<=last)return e;
  const f=anisoVertical(c,col,(z+last)/2),ratio=(1+rc)/(1-rc)*anisoVertical(c,col,z+1e-6)/anisoVertical(c,col,z-1e-6);
  shift+=2*(z-last)/v*(1/f-1);last=z;
  return [t+shift,(ratio-1)/(ratio+1),z,v*f,vr,tq+shift];
 });
}
// Linear anisotropic change of the PP coefficient for weak contrasts (Rüger, 1997). The angle is
// measured from the bed normal.
function anisoReflection(a,b,angle){const s=Math.sin(angle*Math.PI/180)**2;return s/2*(b[1]-a[1]+(b[0]-a[0])*s/(1-s));}
function anisoValidate(c){
 if(!anisotropic(c))return;
 if(!anisoMethods.includes(c.modelMethod))throw Error('This modelling method is isotropic. Choose Conventional 1D convolution, a ray or an eikonal method, or turn anisotropy off.');
 const fine=(e,d)=>Number.isFinite(e)&&Number.isFinite(d)&&e>-.3&&e<=1&&d>-.3&&d<=1;
 if(c.anisoSource==='From grid'){if(!c.importGrid?.epsValues)throw Error('Import epsilon and delta grids, or choose another anisotropy source.');}
 else if(c.anisoSource==='By rock'&&!c.importGrid?.rocks)throw Error('Anisotropy by rock needs a detailed earth model. Choose a velocity range for other models.');
 else if(c.anisoSource==='By layer'){
  if(c.importGrid)throw Error('Layer anisotropy needs a layered model. Choose a velocity range for grids.');
  if(!anisoLayerList(c).length||anisoLayerList(c).some(r=>r.length>2||!fine(r[0],r[1]??0)))throw Error('Enter epsilon and delta for each layer, such as 0,0; 0.2,0.1.');
 }else{
  if(!fine(c.anisoEps,c.anisoDelta))throw Error('Epsilon and delta must be above −0.3 and at most 1.');
  if(c.anisoSource==='Velocity range'&&!(c.anisoVmin>0&&c.anisoVmax>c.anisoVmin))throw Error('Check the anisotropic velocity range.');
 }
 if(c.anisoMode==='TTI'&&c.anisoTiltMode==='Constant'&&!(Math.abs(c.anisoTilt)<=90))throw Error('Bed dip must be within ±90°.');
}
// Settings applied with the anisotropic presets.
const anisoPresets={
 'BP 2007 TTI-inspired':{anisoMode:'TTI',anisoEps:.2,anisoDelta:.08},
 'Hess VTI-inspired':{anisoMode:'VTI',anisoEps:.2,anisoDelta:.1},
 'VTI shale basin':{anisoMode:'VTI',anisoEps:.2,anisoDelta:.1},
 'TTI fold and thrust belt':{anisoMode:'TTI',anisoEps:.18,anisoDelta:.08},
 'TTI dipping shale flank':{anisoMode:'TTI',anisoEps:.25,anisoDelta:.1},
 'HTI fractured reservoir':{anisoMode:'TTI',anisoSource:'By layer',anisoLayers:Array.from({length:23},(_,k)=>k>13&&k<20?'0.15, 0.05':'0, 0').join('; '),anisoTiltMode:'Constant',anisoTilt:90},
};
let anisoFromPreset=false;
function setAniso(values){for(const [k,v] of Object.entries(values))$(k).value=v;anisoUI();}
// Presets switch anisotropy on. Leaving them restores the isotropic default unless it was edited.
function anisoPreset(){
 const p=anisoPresets[$('structure').value];
 if(p)setAniso({...anisoDefaults,...p});else if(anisoFromPreset)setAniso(anisoDefaults);
 anisoFromPreset=!!p;
}
function anisoUI(){
 const mode=$('anisoMode').value,source=$('anisoSource').value,show=(id,on)=>{$(id).hidden=!on;};
 show('anisoBox',mode!=='None');show('anisoValueBox',source==='Uniform'||source==='Velocity range'||source==='By rock');show('anisoRangeBox',source==='Velocity range');
 show('anisoLayerBox',source==='By layer');show('anisoTiltBox',mode==='TTI');show('anisoAngleBox',$('anisoTiltMode').value==='Constant');
 $('anisoSummary').textContent=mode==='None'?'Off':mode;
 document.querySelectorAll('.anisoProperty').forEach(b=>{b.hidden=mode==='None';});
 if(mode==='None'&&anisoKinds.includes($('earthProperty').value)){$('earthProperty').value='velocity';$('earthProperty').dispatchEvent(new Event('change',{bubbles:true}));}
}
$('anisoMode').addEventListener('change',()=>{if($('anisoMode').value!=='None'&&$('anisoSource').value==='Velocity range'&&D?.c.importGrid?.rocks)$('anisoSource').value='By rock'});
for(const id of ['anisoMode','anisoSource','anisoTiltMode'])$(id).addEventListener('change',anisoUI);
document.addEventListener('seismodel-project-load',anisoUI);

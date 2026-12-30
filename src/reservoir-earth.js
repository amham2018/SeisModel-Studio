// The reservoir model window on a detailed earth: zones between its horizons, and its rock written into the cells of the grid.
const studioReservoirEarth=(()=>{
'use strict';
const E=earthModels,R=n=>E.rocks.indexOf(n),solid=new Set(['Salt','Anhydrite','Slump deposit','Intrusion','Basalt','Reef','Basement'].map(R)),jobs=new WeakMap(),views=new WeakMap();
const from=g=>g&&(E.parse(g.benchmarkId)?g.benchmarkId:E.parse(g.origin)?g.origin:'');
// A horizon across its gaps, straight between the two sides. It closes a zone below where a wedge or salt has cut its base.
function filled(z,nx){const out=z.slice();for(let r=0;r<z.length;r+=nx){let was=-1;for(let i=0;i<=nx;i++){if(i<nx&&!(z[r+i]===z[r+i]))continue;if(i-was>1&&(was>=0||i<nx))for(let k=was+1;k<i;k++)out[r+k]=was<0?z[r+i]:i===nx?z[r+was]:z[r+was]+(z[r+i]-z[r+was])*(k-was)/(i-was);was=i}}return out}
// The horizons of the present earth. The first call makes them.
function horizons(g){let j=jobs.get(g);if(!j){j={list:null};j.done=studioRockBodies.horizons(g,{}).then(l=>{const deep=l.map(b=>{let s=0,n=0;for(const v of b.z)if(v===v){s+=v;n++}return s/Math.max(1,n)});j.list=l.map((b,i)=>({...b,mean:deep[i],full:filled(b.z,g.nx)}));return j.list});jobs.set(g,j)}return j}
// The model as the window sees it: beds are the packages between horizons, and depths count from the sea surface.
function view(d){const g=d.importGrid,j=horizons(g);if(!j.list)return null;let v=views.get(d);if(!v){v={...d,water:0,geoHistory:'',beds:j.list,layers:j.list.map((b,i)=>[b.mean,2500,2.3,0,0,0,b.name]),earth:d};views.set(d,v)}return v}
const label=(b,i)=>!i?'Water':b[i-1].name.replace(/^Top (\d+), /,'Package $1, ').replace(/^Seabed$/,'Package 1')+', '+Math.round(b[i-1].mean)+' to '+Math.round(b[i].mean)+' m';
// The part of a column between two shares of its zone. a: depths of the horizons, NaN where one is missing.
function part(a,from,to){const top=a.find(v=>v===v),end=a.at(-1);if(top===undefined||end!==end||from<=0&&to>=100)return a;const u=top+(end-top)*from/100,v=top+(end-top)*to/100;let first=true;return a.map((z,b)=>b===a.length-1?v:z!==z?z:first?(first=false,u):Math.max(u,Math.min(v,z)))}
// Cells between two horizons. A package is missing where it is eroded or where a body such as salt has taken its place.
function grid(c,o){
 const G=c.importGrid,B=c.beds,a0=o.layer-2,a1=o.last-1;if(a0<0||!B[a1])throw Error('Choose packages below the seabed.');
 const line=c.ny<2,Lx=(c.nx-1)*c.dx,Ly=(c.ny-1)*c.dy,nx=Math.max(4,Math.round(Lx/o.size)),ny=line?1:Math.max(2,Math.round(Ly/o.size)),nz=o.layers;if(nx>200||ny>200||nx*ny*nz>2e5)throw Error(nx+' × '+ny+' × '+nz+' cells are too many. Use 200,000 cells at most: larger cells or fewer layers.');
 const dx=Lx/nx,dy=line?o.width:Ly/ny,L=nx*ny,many=a1-a0,sums=new Float64Array(many),at=Array.from({length:many+1},()=>new Float32Array(L).fill(NaN)),first=new Float32Array(L).fill(NaN),last=new Float32Array(L).fill(NaN),thick=new Float32Array(L),cell=[],top=[],base=[];
 const read=(z,x,y)=>{const u=x/G.dx,v=line?0:y/G.dy,i=Math.max(0,Math.min(G.nx-2,Math.floor(u))),j=line?0:Math.max(0,Math.min(G.ny-2,Math.floor(v))),f=u-i,g=v-j,r=q=>z[(j+q)*G.nx+i]*(1-f)+z[(j+q)*G.nx+i+1]*f;return line?r(0):r(0)*(1-g)+r(1)*g};
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const p=j*nx+i;let next=NaN;for(let b=B.length-1;b>=a0;b--){const z=read(B[b].z,(i+.5)*dx,(j+.5)*dy);if(b<=a1)at[b-a0][p]=b===a1&&z!==z?Math.min(...[next,read(B[b].full,(i+.5)*dx,(j+.5)*dy)].filter(Number.isFinite),1e9):z;if(z===z)next=z}
  const own=part(at.map(a=>a[p]),o.from,o.to);own.forEach((z,b)=>{at[b][p]=z});
  let under=at[many][p];for(let b=many-1;b>=0;b--){const z=at[b][p];if(z===z&&under===under)sums[b]+=Math.max(0,under-z);if(z===z)under=z}}
 const all=sums.reduce((a,b)=>a+b,0);if(!(all>0))throw Error('This zone is not in the model. It may be eroded, or salt has taken its place.');const parts=[0];for(const s of sums)parts.push(parts.at(-1)+s/all);
 for(let p=0;p<L;p++){let under=at[many][p];const spans=[];for(let b=many-1;b>=0;b--){const z=at[b][p];if(z===z){if(under-z>.5)spans.unshift([b,z,under]);under=z}}
  const i=p%nx,j=(p-i)/nx,col=((line?0:Math.min(G.ny-1,Math.round((j+.5)*dy/G.dy)))*G.nx+Math.min(G.nx-1,Math.round((i+.5)*dx/G.dx)))*G.nz;
  for(const [b,z0,z1] of spans){const w=parts[b+1]-parts[b];if(!(w>0))continue;for(let k=Math.floor(nz*parts[b]+1e-9);k<nz&&k/nz<parts[b+1]-1e-9;k++){const f0=Math.max(k/nz,parts[b]),f1=Math.min((k+1)/nz,parts[b+1]),t=z0+(z1-z0)*(f0-parts[b])/w,e=z0+(z1-z0)*(f1-parts[b])/w;if(!(e>t)||solid.has(G.rocks?.[col+Math.min(G.nz-1,Math.floor((t+e)/2/G.dz))]))continue;
   cell.push((k*ny+j)*nx+i);top.push(t);base.push(e);thick[p]+=e-t;if(!(first[p]>=0))first[p]=t;last[p]=e}}}
 if(!cell.length)throw Error('This zone is not in the model. It may be eroded, or salt has taken its place.');
 return {nx,ny,nz,dx,dy,parts,layer:o.layer,last:o.last,first,base:last,thick,pieces:{cell:Uint32Array.from(cell),top:Float32Array.from(top),base:Float32Array.from(base)},water:0,line,share:[o.from,o.to],mean:thick.reduce((a,b)=>a+b,0)/Math.max(1,thick.reduce((a,b)=>a+(b>0),0)),at};
}
// The cell at a depth of a column, or -1.
function layer(g,p,z){const n=g.at.length-1;let under=g.at[n][p];for(let b=n-1;b>=0;b--){const t=g.at[b][p];if(t!==t)continue;if(z>=t&&z<under)return Math.min(g.nz-1,Math.floor(g.nz*(g.parts[b]+(g.parts[b+1]-g.parts[b])*(z-t)/(under-t))));under=t}return -1}
function find(g,x,y,z){const i=Math.floor(x/g.dx),j=g.line?0:Math.floor(y/g.dy);if(i<0||i>=g.nx||j<0||j>=g.ny)return null;const k=layer(g,j*g.nx+i,z);return k<0?null:{i,j,k}}
// A copy of the earth with the rock types, porosity and fluid of the reservoir. s: the settings of the event. only: one line of the survey.
function paint(c,g,m,s,only=null){
 const G=c.importGrid,out={...G,name:G.name.replace(/, with a reservoir model$/,'')+', with a reservoir model',origin:from(G),units:'m/s'};delete out.benchmarkId;for(const k of ['values','vsValues','rhoValues','rocks'])out[k]=G[k].slice();const clay=[s.sand,s.silt,s.mud].map(v=>v/100),made=new Map(),wet=s.fluid!=='None';
 const types=[R('Sand'),R('Siltstone'),R('Shale')],full={Gas:R('Gas sand'),Oil:R('Oil sand')}[s.fluid]??types[0],lines=only===null?[...Array(G.ny).keys()]:[only];
 const own=(k,f,d,h)=>{const id=((k*256+f)*2048+d)*64+h;let a=made.get(id);if(!a){const sat=h?h/60*(1-s.sw/100):0;made.set(id,a=geologyHistory.poreRock(f/500,clay[k],50*d+25,s.frame,sat,s.fluid,s.mixing,s.mineral))}return a};
 for(const y of lines)for(let x=0;x<G.nx;x++){const p=(g.line?0:Math.min(g.ny-1,Math.floor(y*G.dy/g.dy)))*g.nx+Math.min(g.nx-1,Math.floor(x*G.dx/g.dx)),n=y*G.nx+x;if(!(g.first[p]>=0))continue;const i=n*G.nz;let sea=0;while(sea<G.nz&&!(G.vsValues[i+sea]>0))sea++;
  // The horizons at this very trace, so that beds stay smooth between the wider cells of the reservoir.
  const own2={...g,at:g.at.map((_,b)=>[c.beds[g.layer-2+b].z[n]])};if(own2.at.at(-1)[0]!==own2.at.at(-1)[0]){let low=c.beds[g.last-1].full[n];for(let b=g.last;b<c.beds.length;b++){const z=c.beds[b].z[n];if(z===z){if(!(low<z))low=z;break}}own2.at[own2.at.length-1]=[low]}
  own2.at=part(own2.at.map(a=>a[0]),...g.share).map(z=>[z]);
  for(let j=Math.max(sea,Math.floor(g.first[p]/G.dz)-20);j<G.nz;j++){const z=(j+.5)*G.dz;if(z>own2.at.at(-1)[0])break;const k=layer(own2,0,z);if(k<0||solid.has(G.rocks[i+j]))continue;
   const q=k*g.nx*g.ny+p,t=m.kind[q],f=Math.round(m.phi[q]*500),up=s.contact-z,held=wet&&up>0&&f>=5*s.cutPhi&&clay[t]*100<=s.cutClay,h=held?Math.max(1,Math.round(60*(s.transition>0?1-Math.exp(-3*up/s.transition):1))):0,r=own(t,f,Math.min(600,Math.floor((j-sea)*G.dz/50)),h);
   out.values[i+j]=r.v;out.vsValues[i+j]=r.s;out.rhoValues[i+j]=r.r;out.rocks[i+j]=h>=6?full:types[t]}}
 return out;
}
// Depth of every sample of a trace of the seismic. Time follows the velocity of the grid, as in the modelling.
function depths(c){const g=c.importGrid,z=new Float64Array(c.ns);if(c.domain==='Depth'){for(let j=0;j<c.ns;j++)z[j]=j*c.dz;return()=>z}return(x,y)=>{const at=(y*g.nx+x)*g.nz;let k=0,t=0,s=2000*g.dz/g.values[at];for(let j=0;j<c.ns;j++){const a=j*c.dt;while(k<g.nz-1&&t+s<=a){t+=s;k++;s=2000*g.dz/g.values[at+k]}z[j]=Math.min((g.nz-1)*g.dz,k*g.dz+(a-t)/s*g.dz)}return z}}
// Rock, faults and age on the samples of the seismic. Rock comes from the grid itself, so that edits count.
async function truth(c,step){const g=c.importGrid,q=E.parse(from(g)),size=E.presets[q.shape][q.detail];if(size[0]!==c.nx||size[1]!==c.ny)throw Error('The labels need the survey of the earth itself. Open the earth again.');const at=depths(c),t=await E.truth(from(g),{ns:c.ns,depths:at,step}),rock=new Float32Array(c.nx*c.ny*c.ns);for(let i=0;i<c.nx*c.ny;i++){const z=at(i%c.nx,Math.floor(i/c.nx));for(let j=0;j<c.ns;j++)rock[i*c.ns+j]=g.rocks?g.rocks[i*g.nz+Math.min(g.nz-1,Math.floor(z[j]/g.dz))]:t.rock[i*c.ns+j]}return {...t,rock}}
return {from,truth,horizons,view,label,grid,find,paint};
})();

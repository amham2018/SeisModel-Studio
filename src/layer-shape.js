// Shape of layers fitted to horizons. The text lists reference depths with shifts at points [along, across, shift] in metres.
// A reference can hold a grid instead of points: {nx, ny, v} in steps of 0.1 m, along the inline first.
// The shift of any layer follows from its depth in the table: linear between two references, level below the last one.
function layerShapeRead(text){
 if(!text)return [];let o;try{o=JSON.parse(text);}catch{throw Error('The layer shape cannot be read.');}
 if(!Array.isArray(o?.list)||o.list.length>30)throw Error('Invalid layer shape.');let last=0;
 for(const s of o.list){if(!(Number.isFinite(s?.z)&&s.z>last)||(s.grid?![s.grid.nx,s.grid.ny].every(n=>Number.isInteger(n)&&n>0&&n<=161)||!Array.isArray(s.grid.v)||s.grid.v.length!==s.grid.nx*s.grid.ny||!s.grid.v.every(v=>Number.isInteger(v)&&Math.abs(v)<1e8):!Array.isArray(s.at)||!s.at.length||s.at.length>5000||!s.at.every(p=>Array.isArray(p)&&p.length===3&&p.every(v=>Number.isFinite(v)&&Math.abs(v)<1e7))))throw Error('Invalid layer shape.');last=s.z;}
 return o.list;
}
function layerShapeGrids(c){
 const old=layerShapeGrids.last;if(old&&old.text===c.layerShape&&old.nx===c.nx&&old.ny===c.ny&&old.dx===c.dx&&old.dy===c.dy)return old;
 const flat=c.ny===1,mx=flat?c.nx:Math.min(c.nx,161),my=flat?1:Math.min(c.ny,161);
 const list=layerShapeRead(c.layerShape).map(s=>{
  const g=new Float32Array(mx*my);
  // A regular grid over the whole survey, in steps of 0.1 m.
  if(s.grid){const {nx,ny,v}=s.grid;for(let j=0;j<my;j++)for(let i=0;i<mx;i++){const x=i*(nx-1)/Math.max(1,mx-1),y=j*(ny-1)/Math.max(1,my-1),p=Math.floor(x),q=Math.floor(y),p2=Math.min(nx-1,p+1),q2=Math.min(ny-1,q+1),a=x-p,b=y-q;g[j*mx+i]=((v[q*nx+p]*(1-a)+v[q*nx+p2]*a)*(1-b)+(v[q2*nx+p]*(1-a)+v[q2*nx+p2]*a)*b)/10;}}
  else if(flat){const p=[...s.at].sort((a,b)=>a[0]-b[0]);let k=0;for(let i=0;i<mx;i++){const u=i*c.dx;while(k<p.length-2&&p[k+1][0]<=u)k++;const a=p[k],b=p[Math.min(p.length-1,k+1)];g[i]=u<=a[0]||a===b?a[2]:u>=b[0]?b[2]:a[2]+(b[2]-a[2])*(u-a[0])/(b[0]-a[0]);}}
  // Between lines of a 3D survey: inverse distance weights, which honour every point.
  else for(let j=0;j<my;j++)for(let i=0;i<mx;i++){const u=i*(c.nx-1)*c.dx/Math.max(1,mx-1),v=j*(c.ny-1)*c.dy/Math.max(1,my-1);let a=0,b=0;for(const p of s.at){const r=(u-p[0])**2+(v-p[1])**2+1e-6,w=1/(r*Math.sqrt(r));a+=w*p[2];b+=w;}g[j*mx+i]=a/b;}
  return {z:s.z,g};
 });
 return layerShapeGrids.last={text:c.layerShape,nx:c.nx,ny:c.ny,dx:c.dx,dy:c.dy,mx,my,list};
}
function layerShift(c,z,x,y){
 const {mx,my,list}=layerShapeGrids(c);if(!list.length)return 0;
 const u=Math.max(0,Math.min(mx-1,x*(mx-1)/Math.max(1,c.nx-1))),v=Math.max(0,Math.min(my-1,y*(my-1)/Math.max(1,c.ny-1))),i=Math.floor(u),j=Math.floor(v),p=u-i,q=v-j,i2=Math.min(mx-1,i+1),j2=Math.min(my-1,j+1);
 const at=g=>(g[j*mx+i]*(1-p)+g[j*mx+i2]*p)*(1-q)+(g[j2*mx+i]*(1-p)+g[j2*mx+i2]*p)*q;
 let za=0,sa=0;for(const s of list){const sb=at(s.g);if(z<=s.z)return sa+(sb-sa)*(z-za)/(s.z-za);za=s.z;sa=sb;}return sa;
}

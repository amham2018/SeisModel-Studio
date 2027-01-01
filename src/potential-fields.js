/* Gravity and magnetics of an earth, by the wavenumber response of thin horizontal layers of cells (Parker, 1973; Blakely, 1995).
   One formula serves a line, whose rocks run on across the section, and a volume. z points down and the readings are above the rocks. */
const potentialFields=(()=>{
'use strict';
const G=6.6743e-11,fft=typeof qFFT==='function'?qFFT:null;
// Magnetic susceptibility in SI units. Typical values; every rock varies by a factor of ten or more.
const susceptibility={Water:0,Shale:3e-4,Siltstone:2e-4,Sand:1e-4,'Gas sand':1e-4,'Oil sand':1e-4,'CO2 sand':1e-4,Limestone:2e-5,Chalk:1e-5,Marl:5e-5,Dolomite:2e-5,Reef:1e-5,'Karst limestone':2e-5,Anhydrite:-1e-5,Salt:-1e-5,'Brine cavern':-1e-5,Coal:2e-5,Peat:0,Basalt:.03,Intrusion:.035,'Volcanic ash':.004,Basement:.01,'Oceanic crust':.03,Granite:.005,Slate:6e-4,'Massive sulphide':.05,'Glacial till':8e-4,'Weathered layer':8e-4,'Slump deposit':3e-4,'Dune sand':1e-4,'Frozen ground':2e-4,'Mud breccia':3e-4,'Impact breccia':.002,'Impact melt':.015};
const two=n=>{let m=1;while(m<n)m*=2;return m};
// Rows then columns.
function plane(re,im,nx,ny,transform,back){const a=new Float64Array(ny),b=new Float64Array(ny);for(let j=0;j<ny;j++)transform(re.subarray(j*nx,(j+1)*nx),im.subarray(j*nx,(j+1)*nx),back);if(ny>1)for(let i=0;i<nx;i++){for(let j=0;j<ny;j++){a[j]=re[j*nx+i];b[j]=im[j*nx+i]}transform(a,b,back);for(let j=0;j<ny;j++){re[j*nx+i]=a[j];im[j*nx+i]=b[j]}}}
// Weight of a cell beyond the edge: the edge rock runs on for a while and then fades to the mean of its depth.
const fade=(d,room)=>{const t=(d/room-.35)/.6;return t<=0?1:t>=1?0:.5+.5*Math.cos(Math.PI*t)};
// m: {nx, ny, nz, dx, dy, dz (m), rho (g/cm³), chi (SI)}, both y, x, z with depth fastest.
// o: {height (m), field (nT), inclination, direction (° from X towards Y)}. Yields the share done and returns mGal, eötvös and nanotesla.
function* respond(m,{height=0,field=50000,inclination=90,direction=0,transform=fft}={}){
 const {nx,ny,nz,dx,dy,dz}=m,X=two(2*nx),Y=ny>1?two(2*ny):1,N=X*Y,g=[new Float64Array(N),new Float64Array(N)],t=[new Float64Array(N),new Float64Array(N)],re=new Float64Array(N),im=new Float64Array(N);
 const at=(n,size)=>Array.from({length:size},(_,i)=>{if(i<n)return [i,1];const right=i-n+1,left=size-i,room=(size-n)/2;return right<=left?[n-1,fade(right,room)]:[0,fade(left,room)]}),ax=at(nx,X),ay=at(ny,Y);
 const kx=Float64Array.from({length:X},(_,i)=>2*Math.PI*(i<=X/2?i:i-X)/(X*dx)),ky=Float64Array.from({length:Y},(_,j)=>Y>1?2*Math.PI*(j<=Y/2?j:j-Y)/(Y*dy):0),K=new Float64Array(N);for(let j=0;j<Y;j++)for(let i=0;i<X;i++)K[j*X+i]=Math.hypot(kx[i],ky[j]);
 for(let z=0;z<nz;z++){
  let mr=0,mc=0;for(let i=0;i<nx*ny;i++){mr+=m.rho[i*nz+z];mc+=m.chi[i*nz+z]}mr/=nx*ny;mc/=nx*ny;let any=false;
  for(let j=0;j<Y;j++)for(let i=0;i<X;i++){const c=(ay[j][0]*nx+ax[i][0])*nz+z,w=ay[j][1]*ax[i][1],o=j*X+i;re[o]=w*(m.rho[c]-mr);im[o]=w*(m.chi[c]-mc);if(re[o]||im[o])any=true}
  if(any){plane(re,im,X,Y,transform);const top=height+z*dz;
   for(let j=0;j<Y;j++)for(let i=0;i<X;i++){const o=j*X+i,q=(j?Y-j:0)*X+(i?X-i:0),k=K[o],up=Math.exp(-k*top);if(k&&up<1e-12)continue;const thick=k?-Math.expm1(-k*dz)/k:dz,ar=(re[o]+re[q])/2,ai=(im[o]-im[q])/2,br=(im[o]+im[q])/2,bi=(re[q]-re[o])/2;g[0][o]+=ar*up*thick;g[1][o]+=ai*up*thick;t[0][o]+=br*up*thick*k;t[1][o]+=bi*up*thick*k}}
  if(z%4===3)yield (z+1)/nz;
 }
 const deg=Math.PI/180,s=Math.sin(inclination*deg),c=Math.cos(inclination*deg),ux=c*Math.cos(direction*deg),uy=c*Math.sin(direction*deg),d=[new Float64Array(N),new Float64Array(N)],scale=2*Math.PI*G*1e3*1e5;
 for(let j=0;j<Y;j++)for(let i=0;i<X;i++){const o=j*X+i,k=K[o],h=i===X/2||Y>1&&j===Y/2?0:k?(ux*kx[i]+uy*ky[j])/k:0,a=k?s*s-h*h:0,b=k?2*s*h:0,p=t[0][o],q=t[1][o];t[0][o]=field/2*(a*p-b*q);t[1][o]=field/2*(a*q+b*p);d[0][o]=g[0][o]*k*scale*1e4;d[1][o]=g[1][o]*k*scale*1e4;g[0][o]*=scale;g[1][o]*=scale}
 const cut=([a,b])=>{plane(a,b,X,Y,transform,true);const f=Float64Array.from({length:nx*ny},(_,i)=>a[Math.floor(i/nx)*X+i%nx]);return f};
 return {gravity:cut(g),gradient:cut(d),magnetic:cut(t)};
}
// The earth without one rock: at every depth the other rocks take its place with their mean.
function without(m,rock){const rho=m.rho.slice(),chi=m.chi.slice(),n=m.nx*m.ny;let lr=0,lc=0;for(let z=0;z<m.nz;z++){let a=0,b=0,k=0;for(let i=0;i<n;i++){const q=m.rocks[i*m.nz+z];if(q&&q!==rock){a+=m.rho[i*m.nz+z];b+=m.chi[i*m.nz+z];k++}}if(k){lr=a/k;lc=b/k}if(lr)for(let i=0;i<n;i++)if(m.rocks[i*m.nz+z]===rock){rho[i*m.nz+z]=lr;chi[i*m.nz+z]=lc}}return {...m,rho,chi}}
return {G,susceptibility,respond,without,plane};
})();
if(typeof module!=='undefined')module.exports=potentialFields;

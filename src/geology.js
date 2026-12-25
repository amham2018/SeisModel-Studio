// Additional independent bodies. u runs along the rotated X axis and v across it, both from the center.
// add(top, base, strength, Vp, density, absolute) stores one vertical interval in this column.
const geologyShapes=['laccolith','dyke','saucer','clinoform','mtd','volcano','canopy','levee','crater','chimney','hydrate','corridor'];
function geologyBody(c,b,center,u,v,add){
 const x=u/b.rx,y=v/b.ry,r=Math.hypot(x,y),put=(top,base,scale=1)=>{if(base>top)add(top,base,100,b.vp*scale,b.rho*(1+.35*(scale-1)),true);};
 // Repeatable random value in 0–1 for one block of this body.
 const chance=(i,j,k)=>{let h=c.seed^Math.imul(i+101,0x9e3779b1)^Math.imul(j+211,0x85ebca6b)^Math.imul(k+307,0xc2b2ae35);h=Math.imul(h^h>>>15,0x2c1b3c6d);h=Math.imul(h^h>>>12,0x297a2d39);return ((h^h>>>15)>>>0)/4294967296;};
 switch(b.shape){
 case 'laccolith':if(r<1)put(b.z-b.rz*(1-r*r),b.z);break;
 case 'dyke':{
  if(Math.abs(y)>=1)break;
  const slope=Math.tan((b.dip||0)*Math.PI/180);
  if(Math.abs(slope)<.02){if(Math.abs(x)<1)put(center-b.rz,center+b.rz);break;}
  // b.z already follows the dip. Half thickness is horizontal.
  const h=b.rx*Math.abs(slope);put(Math.max(center-b.rz,b.z-h),Math.min(center+b.rz,b.z+h));break;}
 case 'saucer':if(r<1){const rim=Math.max(0,(r-.5)/.5),z=b.z-b.rz*rim*rim*(3-2*rim),h=Math.max(4,.12*b.rz)*Math.sqrt(1-r**6);put(z-h,z+h);}break;
 case 'clinoform':if(Math.abs(x)<1&&Math.abs(y)<1){
  // Seven sigmoid beds prograde toward positive u. Alternate beds carry the contrast.
  const bed=k=>b.z+b.rz*Math.tanh(4*(x-(-.75+.25*k)));
  for(let k=0;k<7;k+=2)put(bed(k+1),bed(k));}break;
 case 'mtd':if(r<1){
  // Lens with a flat top and rotated blocks of random velocity.
  const base=b.z+b.rz*(1-r*r)*(1+.15*Math.sin(9*x+5*y)),thick=.3*b.rz,shift=.6*b.rx*x;
  put(b.z,base);
  for(let i=Math.floor(-1),z=b.z-thick;z<base;i++,z+=thick){const a=z+((shift%thick)+thick)%thick,p=chance(Math.floor(7*x+20),Math.floor(4*y+20),i);put(Math.max(b.z,a),Math.min(base,a+thick),.82+.36*p);}}break;
 case 'volcano':if(r<1){const rim=.14,top=r<rim?b.z-b.rz*(.8+.2*(r/rim)**2):b.z-b.rz*((1-r)/(1-rim))**1.35;put(top,b.z);}break;
 case 'canopy':{
  // Allochthonous sheet above a narrow feeder.
  const w=1+.15*Math.sin(5*Math.atan2(y,x));
  if(r<w){const h=Math.sqrt(1-(r/w)**2);put(b.z-b.rz*h,b.z+.45*b.rz*h);}
  const stem=.16*(1+.3*Math.sin(4*x));if(r<stem)put(b.z,b.z+4*b.rz);break;}
 case 'levee':if(Math.abs(x)<1){
  const s=Math.abs(v-.25*b.ry*Math.sin(5*x))/b.ry,axis=.3;
  if(s<axis)put(b.z-.1*b.rz,b.z+b.rz*(1-(s/axis)**2));
  else if(s<1){const h=.6*b.rz*((1-s)/(1-axis))**1.5;put(b.z-h,b.z);}}break;
 case 'crater':if(r<1){
  // Disturbed fill with a raised centre, as in complex impact structures.
  const top=b.z-.12*b.rz*Math.exp(-(((r-.92)/.06)**2)),base=b.z+b.rz*((1-r*r)-.75*Math.exp(-((r/.22)**2)));put(top,Math.max(top+1,base));}break;
 case 'chimney':{const z0=center-b.rz,z1=center+b.rz,step=b.rz/6;
  // Pipe with a radius that varies with depth.
  for(let k=0;k<12;k++){const w=.75+.25*Math.sin(1.7*k+2.5*Math.sin(k));if(r<w)put(z0+k*step,Math.min(z1,z0+(k+1)*step));}break;}
 case 'hydrate':if(r<1){const z=c.water+center;put(z-b.rz,z+b.rz);}break;
 case 'corridor':if(Math.abs(y)<1)for(let k=0;k<5;k++){const at=-.8+.4*k+.12*(chance(k,1,2)-.5);if(Math.abs(x-at)<.045+.05*chance(k,3,4))put(center-b.rz*(.6+.4*chance(k,5,6)),center+b.rz*(.6+.4*chance(k,7,8)));}break;
 }
}
// Property trends of the layered sediment column, evaluated on the material cell grid.
function materialCells(c){return !!(c.geoHetero||c.geoCyclic||c.geoCompact||c.geoPressure);}
function sedimentTrend(c,col,z){
 let a=0;const below=Math.max(0,z-(col.water||0));
 if(c.geoCyclic){let top=col.water||0;for(const b of col.bounds)if(b<=z&&b>top)top=b;const s=Math.sin(2*Math.PI*(z-top)/(c.geoCyclicPeriod||120));a+=c.geoCyclic/100*(c.geoCyclicSquare?Math.sign(s):s);}
 if(c.geoCompact)a+=Math.min((c.geoCompactLimit??50)/100,c.geoCompact/100*below/1000);
 if(c.geoPressure){const u=Math.max(0,Math.min(1,(below-(c.geoPressureTop??1000))/Math.max(1,c.geoPressureRamp??300)));a-=c.geoPressure/100*u*u*(3-2*u);}
 return a;
}

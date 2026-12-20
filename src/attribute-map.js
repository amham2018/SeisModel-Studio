// Horizontal extraction in bin coordinates. Directions use sample-index gradients.
function fieldMap(data,z,radius){
 const {nx,ny,ns}=data.c,arr=data.arr;
 if(!Number.isInteger(z)||z<0||z>=ns||!Number.isInteger(radius)||radius<1||radius>32)throw Error('Check slice index and gate.');
 const first=Math.max(0,z-radius),last=Math.min(ns-1,z+radius);
 if(nx*ny>250000||nx*ny*(last-first+1)>4000000)throw Error('Reduce the volume footprint or gate for attribute extraction.');
 const values=Array.from({length:6},()=>new Float64Array(nx*ny).fill(NaN));
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
  const bin=y*nx+x,off=bin*ns;
  let power=0,stack=0,energy=0;
  let xx=0,yy=0,zz=0,xy=0,xz=0,yz=0;
  const inside=x>0&&x+1<nx&&y>0&&y+1<ny;
  for(let k=first;k<=last;k++){
   power+=arr[off+k]**2;
   if(!inside)continue;
   let sum=0;
   for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
    const m=off+(j*nx+i)*ns+k,u=arr[m];
    sum+=u;energy+=u*u;
    if(k===0||k===ns-1||x+i===0||x+i===nx-1||y+j===0||y+j===ny-1)continue;
    const a=arr[m+ns]-arr[m-ns],b=arr[m+nx*ns]-arr[m-nx*ns],c=arr[m+1]-arr[m-1];
    xx+=a*a;yy+=b*b;zz+=c*c;xy+=a*b;xz+=a*c;yz+=b*c;
   }
   stack+=sum*sum;
  }
  values[0][bin]=arr[off+z];
  values[1][bin]=Math.sqrt(power/(last-first+1));
  if(energy>0)values[2][bin]=Math.min(1,stack/(9*energy));
  const trace=xx+yy+zz;
  if(trace<=0)continue;
  let a=+(xx>=yy&&xx>=zz),b=+(!a&&yy>=zz),c=+(!a&&!b);
  for(let k=0;k<14;k++){
   const u=a*xx+b*xy+c*xz,v=a*xy+b*yy+c*yz,w=a*xz+b*yz+c*zz;
   const norm=Math.hypot(u,v,w);
   a=u/norm;b=v/norm;c=w/norm;
  }
  const fraction=(a*a*xx+b*b*yy+c*c*zz+2*(a*b*xy+a*c*xz+b*c*yz))/trace;
  values[5][bin]=Math.min(1,fraction);
  if(fraction>=.65&&Math.abs(c)>.05){
   values[3][bin]=-a/c;
   values[4][bin]=-b/c;
  }
 }
 return {values,first,last};
}

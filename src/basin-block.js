/* A basin as a block in space: lit ground below a clear sea, and cut faces that show the layers. Draws pixels only, so it also runs without a page. */
const basinBlock=(()=>{
'use strict';
const clip=(v,a,b)=>v<a?a:v>b?b:v,ramp=(...c)=>{const n=256,out=new Uint8Array(n*3);for(let i=0;i<n;i++){const t=i/(n-1)*(c.length-1),k=Math.min(c.length-2,t|0),f=t-k;for(let q=0;q<3;q++)out[i*3+q]=c[k][q]+(c[k+1][q]-c[k][q])*f}return out};
const land=ramp([224,205,152],[168,182,108],[112,146,84],[92,122,76]),floor=ramp([222,208,164],[176,196,176],[112,158,172],[66,108,140],[40,70,104]),SALT=[236,196,208],SEA=[96,158,206];
/* b: run of the basin. to: step. az, tilt in degrees. cut: 0 to 1, how much of the near side is taken away. tones: colour of every rock.
   span: {top, base} in metres, kept for the whole movie so that the block does not jump. */
function draw(B,b,to,{w,h,az=35,tilt=28,cut=0,tones,span,tall=.3,salt=-1,skin=null}){
 const px=new Uint8ClampedArray(4*w*h),far=new Float32Array(w*h).fill(1e9),{nx,ny}=b,L=b.o.L,D=b.o.W,S=b.level[to],down=b.fall[to],A=az*Math.PI/180,T=tilt*Math.PI/180,ca=Math.cos(A),sa=Math.sin(A),st=Math.sin(T),ct=Math.cos(T);
 const near=ca>=0,Y0=near?cut*D*.94:0,Y1=near?D:D*(1-cut*.94),up=tall*L/(span.top-span.base);
 // Along the screen, away from the eye, and up.
 const across=(x,y)=>(x-L/2)*ca+(y-D/2)*sa,away=(x,y)=>-(x-L/2)*sa+(y-D/2)*ca,high=(x,y,z)=>away(x,y)*st+(z-span.base)*up*ct;
 let l=1e9,r=-1e9,lo=1e9,hi=-1e9;for(const x of [0,L])for(const y of [0,D]){const u=across(x,y);l=Math.min(l,u);r=Math.max(r,u);lo=Math.min(lo,high(x,y,span.base));hi=Math.max(hi,high(x,y,span.top))}
 const k=Math.min(w*.96/(r-l),h*.94/(hi-lo)),ox=w/2-k*(l+r)/2,oy=h/2+k*(lo+hi)/2,at=(x,y,z)=>[ox+k*across(x,y),oy-k*high(x,y,z)];
 const n=nx*ny,Z=new Float32Array(n),bare=new Float32Array(n).fill(-2),m=new Float64Array(b.nt+1);for(let i=0;i<n;i++){Z[i]=b.r[to][i]-down[i];if(b.salts[to]?.[i]>8){B.column(b,i,to,m);bare[i]=clip(1-(m[to+1]-m[0])/12,-2,1)}}
 // Light from the upper left of the screen, on the ground as it is drawn.
 const lit=new Float32Array(n),gain=up*2.2,lx=-.55*ca+.35*sa,ly=-.55*sa-.35*ca;for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const i=y*nx+x,gx=(Z[y*nx+Math.min(nx-1,x+1)]-Z[y*nx+Math.max(0,x-1)])/(2*b.dx)*gain,gy=(Z[Math.min(ny-1,y+1)*nx+x]-Z[Math.max(0,y-1)*nx+x])/(2*b.dy)*gain,q=Math.hypot(gx,gy,1);lit[i]=clip(.42+.72*(-gx*lx-gy*ly+.8)/q,.35,1.25)}
 const put=(p,c,o,s)=>{px[p]=c[o]*s;px[p+1]=c[o+1]*s;px[p+2]=c[o+2]*s;px[p+3]=255};
 const ground=(p,z,s,salty)=>{const d=S-z;if(salty>.5){put(p,SALT,0,d>0?s*Math.max(.45,1-d/900):s);return}if(d<=0)put(p,land,3*Math.min(255,-d*5|0),s);else put(p,floor,3*Math.min(255,255*Math.sqrt(d/Math.max(400,S-span.base))|0),s)};
 /* A triangle of the ground, or of the flat sea when s is null. */
 const tri=(a,b,c,sea)=>{const x0=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0]))),x1=Math.min(w-1,Math.floor(Math.max(a[0],b[0],c[0]))),y0=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1]))),y1=Math.min(h-1,Math.floor(Math.max(a[1],b[1],c[1]))),area=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);if(!area)return;
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const v=((x-a[0])*(c[1]-a[1])-(c[0]-a[0])*(y-a[1]))/area,q=((b[0]-a[0])*(y-a[1])-(x-a[0])*(b[1]-a[1]))/area,u=1-v-q;if(u<-1e-6||v<-1e-6||q<-1e-6)continue;const i=y*w+x,d=u*a[2]+v*b[2]+q*c[2];if(d>=far[i])continue;
   if(sea){const p=4*i;if(!px[p+3]){px[p]=SEA[0]*1.05;px[p+1]=SEA[1]*1.05;px[p+2]=SEA[2]*1.05;px[p+3]=95;far[i]=d;continue}for(let e=0;e<3;e++)px[p+e]+=(SEA[e]*1.05-px[p+e])*.34;far[i]=d}else{far[i]=d;ground(4*i,u*a[3]+v*b[3]+q*c[3],u*a[4]+v*b[4]+q*c[4],u*a[5]+v*b[5]+q*c[5])}}};
 // Depth from the eye: farther points lie deeper, and higher points lie nearer.
 const eye=(x,y,z)=>away(x,y)*ct-(z-span.base)*up*st;
 const rows=[Y0];for(let y=0;y<ny;y++){const v=y*b.dy;if(v>Y0+1&&v<Y1-1)rows.push(v)}rows.push(Y1);
 const point=(x,v)=>{const q=clip(v/b.dy,0,ny-1),j=Math.min(ny-2,q|0),f=q-j,i=j*nx+x,g=a=>a[i]*(1-f)+a[i+nx]*f,z=g(Z),X=x*b.dx,s=at(X,v,z);return [s[0],s[1],eye(X,v,z),z,g(lit),g(bare)]};
 let last=Array.from({length:nx},(_,x)=>point(x,rows[0]));for(let j=1;j<rows.length;j++){const next=Array.from({length:nx},(_,x)=>point(x,rows[j]));for(let x=1;x<nx;x++){tri(last[x-1],last[x],next[x]);tri(last[x-1],next[x],next[x-1])}last=next}
 /* The two faces that look at the eye. In a flat projection each is a sheared picture. */
 const wet=[];const face=(alongX,fixed,s)=>{const len=alongX?L:Y1-Y0,base=alongX?0:Y0,p0=alongX?at(0,fixed,span.base):at(fixed,Y0,span.base),p1=alongX?at(L,fixed,span.base):at(fixed,Y1,span.base),wide=Math.abs(p1[0]-p0[0]);if(wide<2)return;const tw=Math.max(2,Math.min(640,Math.round(wide))),th=Math.max(2,Math.min(420,Math.round(k*up*ct*(span.top-span.base)))),dz=(span.top-span.base)/th,rock=new Uint8Array(th),layer=new Int16Array(th),age=Math.max(1,Math.round(b.nt/12));let kept=-1,col=null;
  const x0=Math.ceil(Math.min(p0[0],p1[0])),x1=Math.floor(Math.max(p0[0],p1[0]));
  for(let x=x0;x<=x1;x++){if(x<0||x>=w)continue;const t=clip((x-p0[0])/(p1[0]-p0[0]),0,1),c=Math.round(t*(tw-1));if(c!==kept){kept=c;const v=base+c/(tw-1)*len;B.fill(b,alongX?v/L*(nx-1):fixed/L*(nx-1),(alongX?fixed:v)/D*(ny-1),to,span.top,dz,th,m,rock,layer);col=skin?.(rock,layer,dz,th,c===0)}
   const X=alongX?t*L:fixed,Y=alongX?fixed:base+t*len,foot=at(X,Y,span.base)[1],tall=k*up*ct*(span.top-span.base);
   for(let y=Math.max(0,Math.ceil(foot-tall));y<=Math.min(h-1,foot);y++){const j=clip(Math.floor((y-foot+tall)/tall*th),0,th-1),q=layer[j],i=y*w+x;if(q===-2)continue;if(q===-1){wet.push(i);continue}if(col){const p=4*i;far[i]=-1e9;for(let e=0;e<3;e++)px[p+e]=col[3*j+e]*s;px[p+3]=255;continue}let g=s;if(q>=0&&j&&layer[j-1]>=0&&Math.floor(layer[j-1]/age)!==Math.floor(q/age))g*=.55;const v=tones[rock[j]],p=4*i;far[i]=-1e9;if(q===-3&&rock[j]!==salt){px[p]=(.55*v[0]+49)*g;px[p+1]=(.55*v[1]+52)*g;px[p+2]=(.55*v[2]+53)*g}else{px[p]=v[0]*g;px[p+1]=v[1]*g;px[p+2]=v[2]*g}px[p+3]=255}}};
 face(true,near?Y0:Y1,1);face(false,sa>=0?L:0,.82);
 // The sea is a clear sheet. Ground above it hides it.
 const sea=(x,y)=>{const s=at(x,y,S);return [s[0],s[1],eye(x,y,S)]};tri(sea(0,Y0),sea(L,Y0),sea(L,Y1),true);tri(sea(0,Y0),sea(L,Y1),sea(0,Y1),true);
 for(const i of wet){const p=4*i;if(px[p+3]<200){px[p]=SEA[0]*.9;px[p+1]=SEA[1]*.9;px[p+2]=SEA[2]*.9;px[p+3]=px[p+3]?160:125}else for(let e=0;e<3;e++)px[p+e]+=(SEA[e]*.9-px[p+e])*.45}
 const surface=(x,y)=>{const i=clip(Math.round(x/b.dx),0,nx-1),j=clip(Math.round(y/b.dy),0,ny-1);return Z[j*nx+i]};
 return {px,w,h,at,Y0,Y1,near,right:sa>=0,surface,times:up,k};
}
return {draw};
})();
if(typeof module!=='undefined')module.exports=basinBlock;

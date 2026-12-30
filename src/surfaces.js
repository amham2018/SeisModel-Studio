// Surfaces from points, wells and tracked horizons: reading, gridding, faults, and the layers of a model made from them.
function surfaceLibrary(){
 const {abs,max,min,floor,round,sqrt,hypot,sin,cos,atan2,PI}=Math,need=(ok,text)=>{if(!ok)throw Error(text);};
 const missing=z=>!Number.isFinite(z)||abs(z)>=1e20||z===-999.25||z===-9999||z===-99999;
 // Text with X Y Z in columns, X Y Z after an inline and crossline number, VRTX lines, or an ESRI ASCII grid. A fourth number after X Y Z is kept as a group.
 function parse(text){
  const lines=text.split(/\r?\n/),x=[],y=[],z=[],group=[],head={};let first=0;
  while(first<lines.length&&/^\s*(ncols|nrows|xll(corner|center)|yll(corner|center)|cellsize|nodata_value)\s/i.test(lines[first])){const [k,v]=lines[first++].trim().split(/\s+/);head[k.toLowerCase()]=Number(v);}
  if(head.ncols){
   const {ncols:n,nrows:m,cellsize:s}=head,half=head.xllcorner!==undefined?.5*s:0,x0=(head.xllcorner??head.xllcenter)+half,y0=(head.yllcorner??head.yllcenter)+half,v=lines.slice(first).join(' ').trim().split(/\s+/).map(Number);need(n*m===v.length,'The grid needs '+n*m+' values and holds '+v.length+'.');
   v.forEach((q,i)=>{if(q!==head.nodata_value&&!missing(q)){x.push(x0+(i%n)*s);y.push(y0+(m-1-floor(i/n))*s);z.push(q);}});
  }else for(let l of lines){
   l=l.trim();if(!l||/^[#!@*]/.test(l))continue;const p=l.split(/[\s,;]+/),own=/^P?VRTX$/i.test(p[0])?p.slice(2):p,v=[];for(const t of own){const q=Number(t);if(t!==''&&Number.isFinite(q))v.push(q);}
   if(v.length<3||!(v.length===own.length||/^P?VRTX$/i.test(p[0])||Number.isFinite(Number(own[0]))))continue;const o=v.length>=5?2:0;if(missing(v[o+2]))continue;x.push(v[o]);y.push(v[o+1]);z.push(v[o+2]);group.push(v.length===4?v[3]:0);
  }
  need(x.length>=3,'No points were found. Use lines with X, Y and Z.');need(x.length<=5e6,'Use 5 million points or fewer.');return {x:Float64Array.from(x),y:Float64Array.from(y),z:Float64Array.from(z),group:Float64Array.from(group)};
 }
 // Depth in metres or time in milliseconds, positive downwards.
 const units={'Depth, m':['Depth',1],'Depth, ft':['Depth',.3048],'Elevation, m':['Depth',-1],'Elevation, ft':['Depth',-.3048],'Two-way time, ms':['Time',1],'Two-way time, s':['Time',1000],'Two-way time, ms, negative':['Time',-1]};
 // Metres along (u) and across (v) the survey.
 const local=(c,x,y)=>{const a=c.az*PI/180,p=x-c.x0,q=y-c.y0;return [p*sin(a)+q*cos(a),p*cos(a)-q*sin(a)];};
 const size=(c,most=161)=>({gx:min(c.nx,most),gy:c.ny>1?min(c.ny,most):1});
 // Means of the points in each cell. Empty cells take the mean of coarser and coarser neighbourhoods, then relax to a smooth surface.
 function grid(u,v,z,c,{gx,gy}=size(c)){
  const L=(c.nx-1)*c.dx||1,W=(c.ny-1)*c.dy||1,sum=new Float64Array(gx*gy),n=new Float64Array(gx*gy),line=gy===1;let used=0,out=0;
  for(let i=0;i<z.length;i++){const p=u[i]/L*(gx-1),q=line?0:v[i]/W*(gy-1);if(p<-.5||p>gx-.5||q<-.5||q>gy-.5||line&&abs(v[i])>L/4){out++;continue;}const a=min(gx-1,max(0,round(p))),b=min(gy-1,max(0,round(q))),k=b*gx+a,w=1/(.05+hypot(p-a,q-b));sum[k]+=w*z[i];n[k]+=w;used++;}
  need(used>=1,'No point lies inside the survey. Check the coordinates, or fit the survey to the data.');
  const known=Uint8Array.from(n,q=>q>0?1:0),a=fill(Float64Array.from(sum,(s,i)=>n[i]?s/n[i]:NaN),gx,gy);return {gx,gy,z:a,known,used,out,cover:known.reduce((s,q)=>s+q,0)/known.length};
 }
 function fill(a,w,h){
  const known=Uint8Array.from(a,v=>v===v?1:0);if(known.every(Boolean))return Float32Array.from(a);need(known.some(Boolean),'This surface has no values.');
  const up=(v,m,w,h)=>{const W=(w+1)>>1,H=(h+1)>>1,V=new Float64Array(W*H),M=new Float64Array(W*H);for(let j=0;j<h;j++)for(let i=0;i<w;i++){const k=(j>>1)*W+(i>>1);V[k]+=v[j*w+i]*m[j*w+i];M[k]+=m[j*w+i];}for(let k=0;k<V.length;k++){if(M[k])V[k]/=M[k];M[k]=min(1,M[k]);}return [V,M,W,H];};
  const levels=[[Float64Array.from(a,v=>v===v?v:0),Float64Array.from(known),w,h]];while(levels.at(-1)[2]>1||levels.at(-1)[3]>1)levels.push(up(...levels.at(-1)));
  for(let l=levels.length-2;l>=0;l--){const [v,m,w1,h1]=levels[l],[V,,W,H]=levels[l+1];for(let j=0;j<h1;j++)for(let i=0;i<w1;i++){const k=j*w1+i;if(m[k])continue;const x=min(W-1,max(0,(i-.5)/2)),y=min(H-1,max(0,(j-.5)/2)),p=floor(x),q=floor(y),p2=min(W-1,p+1),q2=min(H-1,q+1),s=x-p,t=y-q;v[k]=(V[q*W+p]*(1-s)+V[q*W+p2]*s)*(1-t)+(V[q2*W+p]*(1-s)+V[q2*W+p2]*s)*t;}}
  const out=levels[0][0];for(let n=0;n<60;n++)for(let j=0;j<h;j++)for(let i=0;i<w;i++){const k=j*w+i;if(known[k])continue;let s=0,m=0;if(i){s+=out[k-1];m++;}if(i<w-1){s+=out[k+1];m++;}if(j){s+=out[k-w];m++;}if(j<h-1){s+=out[k+w];m++;}out[k]=s/m;}
  return Float32Array.from(out);
 }
 // Value at metres u, v by bilinear interpolation.
 function at(g,c,u,v){const x=max(0,min(g.gx-1,u/((c.nx-1)*c.dx||1)*(g.gx-1))),y=max(0,min(g.gy-1,v/((c.ny-1)*c.dy||1)*(g.gy-1))),i=floor(x),j=floor(y),i2=min(g.gx-1,i+1),j2=min(g.gy-1,j+1),s=x-i,t=y-j;return (g.z[j*g.gx+i]*(1-s)+g.z[j*g.gx+i2]*s)*(1-t)+(g.z[j2*g.gx+i]*(1-s)+g.z[j2*g.gx+i2]*s)*t;}
 const nodes=(g,c,fn)=>{const L=(c.nx-1)*c.dx,W=(c.ny-1)*c.dy;for(let j=0;j<g.gy;j++)for(let i=0;i<g.gx;i++)fn(j*g.gx+i,g.gx>1?i*L/(g.gx-1):0,g.gy>1?j*W/(g.gy-1):0);};
 // Weights fall with the square of the distance. reach > 0 limits how far a well pulls.
 const pull=(points,u,v,reach=0)=>{let a=0,b=0,near=Infinity;for(const p of points){const d=(u-p.u)**2+(v-p.v)**2,w=1/(d+1);near=min(near,d);a+=w*p.z;b+=w;}const m=b?a/b:0;return reach?m*Math.exp(-near/(reach*reach)):m;};
 // Surface through well tops: a plane when three wells or more define one, and the rest by distance.
 function tops(points,c,s=size(c)){
  need(points.length,'No well has this top inside the survey.');let plane=()=>0;
  if(points.length>=3){const mu=points.reduce((a,p)=>a+p.u,0)/points.length,mv=points.reduce((a,p)=>a+p.v,0)/points.length,mz=points.reduce((a,p)=>a+p.z,0)/points.length;let uu=0,vv=0,uv=0,uz=0,vz=0;for(const p of points){const a=p.u-mu,b=p.v-mv,d=p.z-mz;uu+=a*a;vv+=b*b;uv+=a*b;uz+=a*d;vz+=b*d;}const D=uu*vv-uv*uv;if(D>1e-6*uu*vv&&D>0){const p=(uz*vv-vz*uv)/D,q=(vz*uu-uz*uv)/D;plane=(u,v)=>mz+p*(u-mu)+q*(v-mv);}else if(uu>0){const p=uz/uu;plane=u=>mz+p*(u-mu);}}
  const rest=points.map(p=>({...p,z:p.z-plane(p.u,p.v)})),g={...s,z:new Float32Array(s.gx*s.gy)};nodes(g,c,(k,u,v)=>{g.z[k]=plane(u,v)+pull(rest,u,v);});return g;
 }
 // Moves a surface so that it meets the tops. The correction fades out with distance.
 function tie(g,points,c,reach){const rest=points.map(p=>({...p,z:p.z-at(g,c,p.u,p.v)})),out={...g,z:g.z.slice()};if(!rest.length)return {grid:out,rms:0};nodes(g,c,(k,u,v)=>{out.z[k]+=pull(rest,u,v,reach);});return {grid:out,rms:sqrt(rest.reduce((s,p)=>s+p.z**2,0)/rest.length)};}

 // Best plane through fault points, as the strike, dip and position at the seabed that the model uses.
 function plane(u,v,z){
  const n=u.length;need(n>=3,'A fault needs at least 3 points.');const m=[u,v,z].map(a=>a.reduce((s,q)=>s+q,0)/n),A=[[0,0,0],[0,0,0],[0,0,0]];for(let i=0;i<n;i++){const d=[u[i]-m[0],v[i]-m[1],z[i]-m[2]];for(let p=0;p<3;p++)for(let q=0;q<3;q++)A[p][q]+=d[p]*d[q]/n;}
  // A line of a 2D model has no width, so its fault runs straight across.
  if(A[1][1]<1e-6*(A[0][0]+A[2][2]))A[1][1]=1e6*(A[0][0]+A[2][2]);
  const V=[[1,0,0],[0,1,0],[0,0,1]];for(let turn=0;turn<60;turn++){let p=0,q=1;for(const [i,j] of [[0,2],[1,2]])if(abs(A[i][j])>abs(A[p][q])){p=i;q=j;}if(abs(A[p][q])<1e-12*(A[0][0]+A[1][1]+A[2][2]))break;const t=.5*atan2(2*A[p][q],A[q][q]-A[p][p]),C=cos(t),S=sin(t);for(let k=0;k<3;k++){const a=A[k][p],b=A[k][q];A[k][p]=C*a-S*b;A[k][q]=S*a+C*b;}for(let k=0;k<3;k++){const a=A[p][k],b=A[q][k];A[p][k]=C*a-S*b;A[q][k]=S*a+C*b;}for(let k=0;k<3;k++){const a=V[k][p],b=V[k][q];V[k][p]=C*a-S*b;V[k][q]=S*a+C*b;}}
  let k=0;for(let i=1;i<3;i++)if(A[i][i]<A[k][k])k=i;let N=[V[0][k],V[1][k],V[2][k]],h=hypot(N[0],N[1]);need(h>.05,'These points form a flat surface and not a fault.');if(N[2]>0)N=N.map(q=>-q);const nx=N[0]/h,ny=N[1]/h,cot=-N[2]/h,D=m[0]*nx+m[1]*ny-cot*m[2],off=D-(nx*m[0]+ny*m[1]);
  let miss=0;for(let i=0;i<n;i++)miss+=((u[i]-m[0])*N[0]+(v[i]-m[1])*N[1]+(z[i]-m[2])*N[2])**2;
  return {x:m[0]+nx*off,y:m[1]+ny*off,strike:atan2(-nx,ny)*180/PI,dip:max(10,min(90,atan2(1,max(0,cot))*180/PI)),throw:0,width:0,rms:sqrt(miss/n)};
 }
 const side=(f,x,y,z)=>{const a=f.strike*PI/180;return -(x-f.x)*sin(a)+(y-f.y)*cos(a)-z/Math.tan(f.dip*PI/180);};
 // Offset of a surface across a fault: a straight line on each side, both followed to the fault.
 // Maps often step or bend inside the gap that the fault opens, so the next passes leave out that gap and a little more.
 function offset(f,g,c,water,reach){let t=gapped(f,g,c,water,reach,0),gap=0;for(let n=0;n<12;n++){const heave=1.3*abs(t)/Math.tan(f.dip*PI/180);if(!(heave>gap+1)||heave>.7*reach)break;const r=gapped(f,g,c,water,reach,gap=heave);if(r!==r)break;t=r;}return t;}
 function gapped(f,g,c,water,reach,gap){
  const s=[[0,0,0,0,0],[0,0,0,0,0]];nodes(g,c,(k,u,v)=>{const z=g.z[k]-water,d=side(f,u,v,z),h=max(c.dx,c.ny>1?c.dy:0,(c.nx-1)*c.dx/max(1,g.gx-1))+gap;if(abs(d)<h||abs(d)>reach+h)return;const q=s[d>0?1:0];q[0]++;q[1]+=d;q[2]+=z;q[3]+=d*d;q[4]+=d*z;});
  const end=q=>{const [n,a,b,aa,ab]=q,D=n*aa-a*a;return n<2?NaN:abs(D)<1e-9?b/n:(b*aa-a*ab)/D;};return end(s[1])-end(s[0]);
 }
 // The same surface before the fault moved. The model then cuts it with a sharp edge.
 function restore(g,faults,c,water){const out={...g,z:g.z.slice()};for(const f of [...faults].reverse())if(f.throw)nodes(g,c,(k,u,v)=>{const z=out.z[k]-water;if(side(f,u,v,z)>0)out.z[k]-=f.throw;});return out;}
 // Depths of time surfaces, one interval velocity below the sea and each surface.
 function deepen(grids,water,speeds){let t=null,z=null;return grids.map((g,i)=>{const out=new Float32Array(g.z.length);for(let k=0;k<out.length;k++){const a=t?t[k]:2000*water/1500,b=z?z[k]:water;out[k]=b+max(0,g.z[k]-a)*speeds[i]/2000;}t=g.z;z=out;return {...g,z:out};});}
 const mean=a=>{let s=0;for(const v of a)s+=v;return s/a.length;};
 // Layer table and shape from depth surfaces, uppermost first. Surfaces that cross are kept apart, so beds pinch out.
 // rock: [Vp, density, Vs] above the first surface and below each one.
 function layers(grids,water,rock,c,gap=.5){
  const list=grids.map(g=>({...g,z:g.z.slice()}));let crossed=0;list.forEach((g,i)=>{for(let k=0;k<g.z.length;k++){const top=(i?list[i-1].z[k]:water+1)+gap;if(g.z[k]<top){g.z[k]=top;crossed++;}}});
  const r1=v=>round(v*10)/10,rows=[[1,...rock[0]]],shape=[];let last=1;
  list.forEach((g,i)=>{const z=max(last+1,r1(mean(g.z)-water));last=z;rows.push([z,...rock[i+1]]);const v=Array.from(g.z,q=>round((q-water-z)*10));shape.push(g.gy===1?{z,at:v.map((q,k)=>[round(k*(c.nx-1)*c.dx/max(1,g.gx-1)*10)/10,0,q/10])}:{z,grid:{nx:g.gx,ny:g.gy,v}});});
  return {rows,list:shape,crossed:crossed/(list.length*(list[0]?.z.length||1)),grids:list};
 }
 // Survey that covers the points, with inlines to the east.
 function around(sets,dx,dy=dx){let a=Infinity,b=-Infinity,p=Infinity,q=-Infinity;for(const {x,y} of sets)for(let i=0;i<x.length;i++){a=min(a,x[i]);b=max(b,x[i]);p=min(p,y[i]);q=max(q,y[i]);}need(b>a,'The points have no extent.');return {x0:round(a*100)/100,y0:round(q*100)/100,az:90,lx:max(dx,b-a),ly:max(dy,q-p),dx,dy};}
 const pack=a=>{const b=new Uint8Array(Float32Array.from(a).buffer);let s='';for(let i=0;i<b.length;i+=8190)s+=btoa(String.fromCharCode(...b.subarray(i,i+8190)));return s;};
 const unpack=s=>{const t=atob(s),b=new Uint8Array(t.length);for(let i=0;i<t.length;i++)b[i]=t.charCodeAt(i);return new Float32Array(b.buffer);};
 return {parse,units,missing,local,size,grid,fill,at,nodes,pull,tops,tie,plane,side,offset,restore,deepen,layers,around,mean,pack,unpack};
}
const surfaceMath=surfaceLibrary();

/* An earth from a picture: a drawing of a section, or a photo of a cliff. Colours become rocks, lines and words are filled from their
   surroundings, and the rock laws give velocity and density at the depth where the picture is put. */
const pictureEarth=(()=>{
'use strict';
const E=typeof earthModels==='undefined'?require('./earth-models.js'):earthModels,FILL=-1,COVER=-2,R=Object.fromEntries(E.rocks.map((n,i)=>[n,i])),{min,max,round,floor}=Math;
const lin=v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4,cube=t=>t>.008856?Math.cbrt(t):7.787*t+16/116;
// Lightness, green to red, blue to yellow.
function lab(r,g,b){r=lin(r);g=lin(g);b=lin(b);const x=cube((.4124*r+.3576*g+.1805*b)/.9505),y=cube(.2126*r+.7152*g+.0722*b),z=cube((.0193*r+.1192*g+.9505*b)/1.089);return [116*y-16,500*(x-y),200*(y-z)]}
// The colour most of the pixels around each pixel have.
function calm(label,w,h,n,r){
 if(!r)return label.slice();const out=new Uint8Array(w*h),count=new Int32Array(n);
 for(let y=0;y<h;y++){const y0=max(0,y-r),y1=min(h-1,y+r);count.fill(0);for(let x=0;x<=min(w-1,r);x++)for(let j=y0;j<=y1;j++)count[label[j*w+x]]++;
  for(let x=0;x<w;x++){if(x){if(x+r<w)for(let j=y0;j<=y1;j++)count[label[j*w+x+r]]++;if(x-r-1>=0)for(let j=y0;j<=y1;j++)count[label[j*w+x-r-1]]--}let b=label[y*w+x];for(let k=0;k<n;k++)if(count[k]>count[b])b=k;out[y*w+x]=b}}
 return out;
}
// Groups the pixels in n colours, from the top of the picture to its base. rgba has w × h pixels.
function colours(rgba,w,h,n=8){
 const N=w*h,L=new Float32Array(3*N);for(let i=0;i<N;i++){const v=lab(rgba[4*i],rgba[4*i+1],rgba[4*i+2]);L[3*i]=v[0]*.8;L[3*i+1]=v[1];L[3*i+2]=v[2]}
 const hop=max(1,floor(N/12000)),far=(i,c)=>(L[3*i]-c[0])**2+(L[3*i+1]-c[1])**2+(L[3*i+2]-c[2])**2,mean=[0,0,0];let m=0;for(let i=0;i<N;i+=hop,m++)for(let a=0;a<3;a++)mean[a]+=L[3*i+a];
 // Common colours that lie far apart make the start. A coarse table of colours keeps single odd pixels out.
 const table=new Map();for(let i=0;i<N;i+=hop){const k=round(L[3*i]/6)+','+round(L[3*i+1]/7)+','+round(L[3*i+2]/7),q=table.get(k)||[0,0,0,0];for(let a=0;a<3;a++)q[a]+=L[3*i+a];q[3]++;table.set(k,q)}
 const bins=[...table.values()].map(q=>[q[0]/q[3],q[1]/q[3],q[2]/q[3],q[3]]).sort((a,b)=>b[3]-a[3]);let c=[bins[0].slice(0,3)];
 while(c.length<n){let best=null,most=60;for(const q of bins){const d=min(...c.map(v=>(v[0]-q[0])**2+(v[1]-q[1])**2+(v[2]-q[2])**2)),s=d*Math.sqrt(q[3]);if(d>60&&s>most){most=s;best=q}}if(!best)break;c.push(best.slice(0,3))}
 const near=i=>{let b=0,d=1/0;for(let k=0;k<c.length;k++){const v=far(i,c[k]);if(v<d){d=v;b=k}}return b};
 for(let turn=0;turn<14;turn++){const s=c.map(()=>[0,0,0,0]);for(let i=0;i<N;i+=hop){const q=s[near(i)];for(let a=0;a<3;a++)q[a]+=L[3*i+a];q[3]++}c=c.map((v,k)=>s[k][3]?s[k].slice(0,3).map(a=>a/s[k][3]):v)}
 const label=new Uint8Array(N),sum=c.map(()=>[0,0,0,0,0]);for(let i=0;i<N;i++){const k=label[i]=near(i),q=sum[k];q[0]+=rgba[4*i];q[1]+=rgba[4*i+1];q[2]+=rgba[4*i+2];q[3]++;q[4]+=floor(i/w)}
 // Thin things, such as lines and letters, lose most of their pixels when every pixel takes the colour around it.
 // Black ink may be thicker than a pale bed.
 const ink=sum.map(q=>{const v=lab(q[0]/q[3],q[1]/q[3],q[2]/q[3]);return v[0]<30&&Math.hypot(v[1],v[2])<14}),left=new Int32Array(c.length);for(const [dark,r] of [[false,round(w/170)],[true,round(w/75)]]){const wide=calm(label,w,h,c.length,max(2,r));for(let i=0;i<N;i++)if(ink[label[i]]===dark&&wide[i]===label[i])left[label[i]]++}
 const order=c.map((_,k)=>k).filter(k=>sum[k][3]).sort((a,b)=>sum[a][4]/sum[a][3]-sum[b][4]/sum[b][3]),to=[];order.forEach((k,j)=>{to[k]=j});for(let i=0;i<N;i++)label[i]=to[label[i]];
 return {w,h,label,list:order.map(k=>({rgb:sum[k].slice(0,3).map(v=>round(v/sum[k][3])),share:sum[k][3]/N,thin:left[k]<.55*sum[k][3]}))};
}
// Colours that geologists use, for a first guess.
const custom=[['Sand',[240,214,110]],['Sand',[222,180,96]],['Sand',[200,160,104]],['Shale',[128,132,126]],['Shale',[110,140,112]],['Shale',[92,84,78]],['Limestone',[110,170,215]],['Limestone',[70,130,190]],['Chalk',[190,226,190]],['Marl',[150,200,170]],['Salt',[232,150,190]],['Salt',[245,190,215]],['Basement',[215,90,80]],['Basement',[170,110,90]],['Intrusion',[190,40,40]],['Dolomite',[150,130,200]],['Basalt',[70,80,60]],['Siltstone',[176,160,130]]].map(([n,c])=>[R[n],lab(...c)]);
function guess(c){if(c.thin)return FILL;const [L,a,b]=lab(...c.rgb),chroma=Math.hypot(a,b);if(L<16&&chroma<14)return R.Shale;if(L>93&&chroma<7||L>76&&b<-6&&a<3&&chroma<24)return COVER;let best=R.Shale,d=1/0;for(const [r,q] of custom){const v=.4*(L-q[0])**2+(a-q[1])**2+(b-q[2])**2;if(v<d){d=v;best=r}}return best}
// The rock of every pixel. rocks: one for each colour, FILL or COVER. own: pixels with a rock of their own (255: none).
function rocksOf(p,rocks,{clean=1,own=null}={}){
 const {w,h}=p,N=w*h,label=calm(p.label,w,h,p.list.length,clean),out=new Int16Array(N),queue=new Int32Array(N),beside=i=>{const x=i%w;return [x?i-1:-1,x<w-1?i+1:-1,i-w,i+w].filter(j=>j>=0&&j<N)};
 // The rocks grow over everything that is still to be filled.
 const spread=()=>{let a=0,b=0;for(let i=0;i<N;i++)if(out[i]!==FILL)queue[b++]=i;if(!b)throw Error('Give at least one colour a rock.');while(a<b){const i=queue[a++];for(const j of beside(i))if(out[j]===FILL){out[j]=out[i];queue[b++]=j}}};
 for(let i=0;i<N;i++)out[i]=own&&own[i]!==255?own[i]:rocks[label[i]];spread();
 // Specks, such as the inside of a letter, take the rock around them.
 const small=clean*N/5000,seen=new Uint8Array(N);if(small>=1){for(let i=0;i<N;i++){if(seen[i])continue;const r=out[i];let a=0,b=0,mine=false;queue[b++]=i;seen[i]=1;while(a<b){const k=queue[a++];if(own&&own[k]!==255)mine=true;for(const j of beside(k))if(!seen[j]&&out[j]===r){seen[j]=1;queue[b++]=j}}if(b<small&&!mine)for(let k=0;k<b;k++)out[queue[k]]=FILL}spread()}
 return out;
}
/* The grid. size: width and height of the picture in m, top: depth of its upper edge, water: depth of the sea, both in m.
   light: how much bright and dark parts of one colour change the velocity. beds: strength of thin beds that follow the top and base of each rock. */
function build(p,rock,{width,height,top=1500,water=200,light=0,beds=0,seed=1,rgba=null,nz=420}){
 const {w,h}=p,extra=.12*height,H=top+height+extra,F=E.fields(seed*31+5),nx=min(601,max(w,201)),dx=round(1000*width/(nx-1))/1000;nz=min(nz,max(120,round(h*H/height)));const dz=Math.ceil(100*H/nz)/100,n=nx*nz,values=new Float32Array(n),vsValues=new Float32Array(n),rhoValues=new Float32Array(n),rocks=new Uint8Array(n),O=[0,0,0],firm=new Set([R.Salt,R.Anhydrite,R.Intrusion,R.Basement,R.Granite,R.Water,R.Basalt]);
 // Brightness inside each rock, without its mean.
 let tone=null;if(light&&rgba){tone=new Float32Array(w*h);const s=new Float64Array(3*64);for(let i=0;i<w*h;i++){const L=tone[i]=lab(rgba[4*i],rgba[4*i+1],rgba[4*i+2])[0],k=3*(rock[i]&63);s[k]+=L;s[k+1]+=L*L;s[k+2]++}for(let i=0;i<w*h;i++){const k=3*(rock[i]&63),m=s[k]/s[k+2],q=Math.sqrt(max(4,s[k+1]/s[k+2]-m*m));tone[i]=max(-2,min(2,(tone[i]-m)/q))}}
 // Mean thickness of a rock where it is met, so that beds keep their thickness on average.
 const thick=new Float64Array(64),runs=new Float64Array(64);for(let x=0;x<w;x+=3)for(let y=0;y<h;){const r=rock[y*w+x];let e=y;while(e<h&&rock[e*w+x]===r)e++;thick[r&63]+=e-y;runs[r&63]++;y=e}
 const kind=new Int16Array(nz),place=new Float32Array(nz);
 for(let x=0;x<nx;x++){
  const px=min(w-1,round(x/(nx-1)*(w-1)));let sea=-1;for(let j=0;j<nz;j++){const z=(j+.5)*dz,y=floor((z-top)/height*h);kind[j]=z<water?R.Water:y<0?COVER:rock[min(h-1,y)*w+px]}
  while(sea+1<nz&&kind[sea+1]===R.Water)sea++;
  for(let j=0;j<nz;){let e=j;while(e<nz&&kind[e]===kind[j])e++;const r=kind[j],mean=r===COVER?0:thick[r&63]/max(1,runs[r&63])*height/h;for(let q=j;q<e;q++)place[q]=r===COVER||!mean?(q+.5)*dz:(q-j+.5)/(e-j)*mean;j=e}
  for(let j=0;j<nz;j++){
   const i=x*nz+j,r=kind[j]===COVER?R.Shale:kind[j],z=(j+.5)*dz;E.rock(r,max(0,z-(sea+1)*dz),O);let c=0;
   if(beds&&!firm.has(r)){const s=place[j]/max(2.2*dz,height/60);c+=beds*(.075*F.n2(floor(s)*1.37+7.1*(kind[j]+3),.5)+.02*F.n3(x*dx/1400,.3,s*.5))}
   if(tone&&kind[j]!==COVER&&r!==R.Water&&z<=top+height)c+=light*.05*tone[min(h-1,floor((z-top)/height*h))*w+px];
   rocks[i]=r;values[i]=r===R.Water?O[0]:min(7500,max(1460,O[0]*(1+c)));vsValues[i]=r===R.Water?0:max(60,min(O[1]*(1+1.2*c),values[i]/1.5));rhoValues[i]=max(1,O[2]*(1+(r===R.Water?0:.35*c)));
  }}
 return {nx,ny:1,nz,dx,dy:dx,dz,values,vsValues,rhoValues,rocks,rho:2.2};
}
// Ideal section in depth: every contact with a Ricker pulse as long as the wave there, and blurred along the line over half a wave.
function seismic(g,hz=25){
 const {nx,nz,dx,dz}=g,a=new Float32Array(nx*nz),out=new Float32Array(nx*nz),I=(i)=>g.values[i]*g.rhoValues[i];
 for(let x=0;x<nx;x++)for(let j=1;j<nz;j++){const i=x*nz+j,r=(I(i)-I(i-1))/(I(i)+I(i-1));if(Math.abs(r)<1e-6)continue;for(const side of [-1,1]){const v=g.values[side<0?i-1:i],reach=max(1,round(v*.75/hz/dz));for(let k=side<0?1:0;k<=reach;k++){const q=j+side*k;if(q<0||q>=nz)break;const s=(Math.PI*hz*2*k*dz/v)**2;a[x*nz+q]+=r*(1-2*s)*Math.exp(-s)}}}
 for(let j=0;j<nz;j++){const half=max(0,g.values[floor(nx/2)*nz+j]/hz/4/dx),r=Math.ceil(2*half),w=[];let sum=0;for(let k=-r;k<=r;k++){const v=half?Math.exp(-((k/half)**2)):1;w.push(v);sum+=v}for(let x=0;x<nx;x++){let s=0;for(let k=-r;k<=r;k++)s+=w[k+r]*a[min(nx-1,max(0,x+k))*nz+j];out[x*nz+j]=s/sum}}
 return out;
}
/* Two pictures of our own. Each returns the colour of the point u, v (0 to 1). */
const pictures={
drawing:{name:'Drawing of a section',width:12000,height:3000,top:900,water:150,beds:1,light:0,colours:8},
cliff:{name:'Cliff with river channels',width:6000,height:900,top:1500,water:0,beds:0,light:1,colours:7}
};
function cliff(w=900,h=420){
 const F=E.fields(41),out=new Uint8ClampedArray(4*w*h),mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),ch=[];let s=9;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
 for(let k=0;k<34;k++){const y=.17+.7*k/34+.02*rnd();ch.push({x:rnd()*1.1-.05,y,w:.07+.13*rnd(),d:.035+.045*rnd(),lean:rnd()<.5?-1:1})}
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=x/w,v=y/h,ridge=.1+.035*F.n2(u*5,.2)+.012*F.n2(u*23,3),foot=.93+.03*F.n2(u*7,9);let c;
  if(v<ridge)c=mix([150,186,220],[205,222,235],v/ridge);
  else if(v>foot)c=mix([92,112,58],[128,140,76],.5+.5*F.n2(u*60,v*50));
  else{const bend=v+.012*Math.sin(5*u+1),bed=F.n2(floor(bend*95)*1.3,.7)+.35*F.n2(u*9,bend*170);c=mix([112,104,96],[150,142,128],.5+.5*bed);
   if(F.n2(floor(bend*22)*2.1,5)>.42)c=mix([176,152,112],[196,170,126],.5+.5*bed);
   for(const q of ch){const t=(u-q.x)/q.w,b=(bend-q.y)/q.d;if(Math.abs(t)<1&&b>0&&b<1-t*t){const set=Math.sin((b*3.2+q.lean*t*2.4)*9+q.x*50);c=mix([198,152,88],[232,192,122],.5+.5*set*.9)}}
   c=c.map(a=>a*(.93+.1*F.n2(u*46,v*30)+.05*F.n2(u*190,v*120)))}
  const i=4*(y*w+x);out[i]=c[0];out[i+1]=c[1];out[i+2]=c[2];out[i+3]=255}
 return {w,h,data:out};
}
return {FILL,COVER,R,colours,guess,rocksOf,build,seismic,calm,pictures,cliff,lab};
})();
if(typeof module!=='undefined')module.exports=pictureEarth;

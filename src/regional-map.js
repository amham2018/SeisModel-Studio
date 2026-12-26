/* Regional map: layers, contours, relief shading, scale, towns, measuring, a world index, region facts, the geological column and a section along the line. */
const regionalAtlas=(()=>{
'use strict';
const by=id=>document.getElementById(id),make=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n};
const options={layer:'water',contours:true,shade:true,towns:true,grid:true},rad=Math.PI/180;
const layers={water:['Water depth','m',[[0,'#d9f2ea'],[.05,'#a8dfdc'],[.2,'#5fb8cf'],[.45,'#2f7fb5'],[.7,'#234f94'],[1,'#141d4f']]],
 sediment:['Sediment thickness','m',[[0,'#fff7d6'],[.2,'#f9d57e'],[.45,'#ee9a4d'],[.7,'#c8503f'],[1,'#5e1a4c']]],
 basement:['Depth to base of sediment','m',[[0,'#f1f4d2'],[.25,'#a9d8a0'],[.5,'#4fae9a'],[.75,'#2c6e93'],[1,'#3a2a6b']]],
 slope:['Seabed slope','°',[[0,'#f5f5f0'],[.25,'#f0d59a'],[.55,'#d98a53'],[1,'#7c2a3c']]]};
const land=[[0,'#8fb07a'],[.15,'#b9c48b'],[.45,'#d8c79a'],[1,'#a88465']],hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const ramp=stops=>{const q=stops.map(([p,h])=>[p,hex(h)]),out=new Uint8Array(768);for(let i=0;i<256;i++){const t=i/255;let k=0;while(k<q.length-2&&t>q[k+1][0])k++;const f=(t-q[k][0])/(q[k+1][0]-q[k][0]);for(let c=0;c<3;c++)out[i*3+c]=q[k][1][c]*(1-f)+q[k+1][1][c]*f}return out};
const luts=Object.fromEntries(Object.entries(layers).map(([k,v])=>[k,ramp(v[2])])),landLut=ramp(land);
let host=null,view=null,viewId=null,size={w:600,h:500},big=false,tool='draw',mark=null,measure=null,thickness=new Map(),cache=null,ui=null,section=null;
const extent=id=>regionalGet(id).extent;
function bounds(id){if(viewId!==id){view=null;viewId=id;measure=null}return view||extent(id)}
// Bilinear sample. Cells beside missing data use the values that exist.
function sampler(g){
 const {values:v,nx,ny,x0,y0,dx,dy}=g;
 return (x,y)=>{let u=(x-x0)/dx,w=(y-y0)/dy;if(u<-.6||w<-.6||u>nx-.4||w>ny-.4)return NaN;u=Math.max(0,Math.min(nx-1.0001,u));w=Math.max(0,Math.min(ny-1.0001,w));const i=u|0,j=w|0,a=u-i,b=w-j,k=j*nx+i,p=v[k],q=v[k+1],r=v[k+nx],s=v[k+nx+1];
  const z=p*(1-a)*(1-b)+q*a*(1-b)+r*(1-a)*b+s*a*b;if(z===z)return z;return v[(b<.5?j:j+1)*nx+(a<.5?i:i+1)]};
}
async function load(id){
 if(!thickness.has(id)){thickness.set(id,null);if(Object.hasOwn(globSedRegions,id))try{thickness.set(id,(await regionalPublishedHorizon(id)).grid)}catch{/* The map then shows water depth only. */}}
 return thickness.get(id);
}
const field=(id,name=options.layer)=>{
 const g=regionalBathymetryCache.get(id),t=thickness.get(id);if(!g)return null;const z=sampler(g),s=t&&sampler(t);
 if(name==='sediment')return s&&((x,y)=>z(x,y)<0?s(x,y):NaN);if(name==='basement')return s&&((x,y)=>{const w=z(x,y);return w<0?s(x,y)-w:NaN});
 if(name==='slope')return (x,y)=>{if(!(z(x,y)<0))return NaN;const e=Math.max(g.dx,g.dy)*.5,mx=111320*Math.cos(y*rad)*2*e,my=110540*2*e;return Math.atan(Math.hypot((z(x+e,y)-z(x-e,y))/mx,(z(x,y+e)-z(x,y-e))/my))/rad};
 return (x,y)=>-z(x,y);
};
const nice=(span,n)=>{const raw=span/n,p=10**Math.floor(Math.log10(raw));return [1,2,2.5,5,10].map(v=>v*p).find(v=>v>=raw*.999)};
function raster(id,w,h){
 const [x0,y0,x1,y1]=bounds(id),t=thickness.get(id),name=options.layer!=='water'&&options.layer!=='slope'&&!t?'water':options.layer,key=[id,x0,y0,x1,y1,w,h,name,options.shade,!!t].join();if(cache?.key===key)return cache;
 const g=regionalBathymetryCache.get(id),z=sampler(g),f=field(id,name),n=w*h,val=new Float32Array(n),top=new Float32Array(n);let lo=Infinity,hi=-Infinity;
 for(let j=0,k=0;j<h;j++){const y=y1-(j+.5)/h*(y1-y0);for(let i=0;i<w;i++,k++){const x=x0+(i+.5)/w*(x1-x0),e=z(x,y);top[k]=e;const v=e<0?f(x,y):NaN;val[k]=v;if(v===v){if(v<lo)lo=v;if(v>hi)hi=v}}}
 if(!(hi>lo)){lo=0;hi=1}if(name==='water'||name==='slope')lo=0;const canvas=make('canvas',{width:w,height:h}),c=canvas.getContext('2d'),im=c.createImageData(w,h),lut=luts[name],root=name==='water'?.6:1;
 const mx=111320*Math.cos((y0+y1)/2*rad)*(x1-x0)/w,my=110540*(y1-y0)/h,strength=14/Math.max(1,(hi-lo)/400);
 for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k++){
  const e=top[k],q=k*4,v=val[k];let r=150,gg=158,b=162;
  if(e>=0){const m=Math.min(255,Math.sqrt(e/2500)*255|0)*3;r=landLut[m];gg=landLut[m+1];b=landLut[m+2]}
  else if(v===v){const m=Math.round(255*Math.max(0,Math.min(1,(v-lo)/(hi-lo)))**root)*3;r=lut[m];gg=lut[m+1];b=lut[m+2]}
  if(options.shade&&e===e){const l=top[j*w+Math.max(0,i-2)],s=top[j*w+Math.min(w-1,i+2)],u=top[Math.max(0,j-2)*w+i],d=top[Math.min(h-1,j+2)*w+i],a=((s-l)/(4*mx)-(d-u)/(4*my))*strength*(e>=0?.35:1);if(a===a){const m=1+Math.max(-.38,Math.min(.3,a*.7));r*=m;gg*=m;b*=m}}
  im.data[q]=r;im.data[q+1]=gg;im.data[q+2]=b;im.data[q+3]=255;
 }
 c.putImageData(im,0,0);return cache={key,canvas,lo,hi,name,contours:null};
}
// Marching squares on a coarser grid.
function contours(id,q){
 if(q.contours)return q.contours;const [x0,y0,x1,y1]=bounds(id),n=170,m=140,f=field(id,q.name),z=sampler(regionalBathymetryCache.get(id)),v=new Float32Array(n*m),e=new Float32Array(n*m),step=nice(q.hi-q.lo||1,q.name==='water'?9:8),lines=[];
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){const x=x0+i/(n-1)*(x1-x0),y=y1-j/(m-1)*(y1-y0);e[j*n+i]=z(x,y);v[j*n+i]=e[j*n+i]<0?f(x,y):NaN}
 const trace=(a,level)=>{const out=[];for(let j=0;j<m-1;j++)for(let i=0;i<n-1;i++){const p=[a[j*n+i],a[j*n+i+1],a[(j+1)*n+i+1],a[(j+1)*n+i]];if(p.some(t=>t!==t))continue;const cut=[];for(let k=0;k<4;k++){const s=p[k],t=p[(k+1)%4];if((s<level)!==(t<level)){const u=(level-s)/(t-s);cut.push(k===0?[i+u,j]:k===1?[i+1,j+u]:k===2?[i+1-u,j+1]:[i,j+1-u])}}for(let k=0;k+1<cut.length;k+=2)out.push([cut[k][0]/(n-1),cut[k][1]/(m-1),cut[k+1][0]/(n-1),cut[k+1][1]/(m-1)])}return out};
 for(let l=Math.ceil((q.lo+step*.2)/step)*step;l<q.hi;l+=step)lines.push([l,trace(v,l)]);return q.contours={lines,coast:trace(e,0),step};
}
const degrees=(v,pos,neg,n=2)=>Math.abs(v).toFixed(n)+'°'+(v<0?neg:pos),lonLat=(x,y,n=2)=>degrees(y,'N','S',n)+', '+degrees(x,'E','W',n);
const ground=(a,b)=>{const y=(a[1]+b[1])/2*rad;return Math.hypot((b[0]-a[0])*111.32*Math.cos(y),(b[1]-a[1])*110.54)};
function halo(c,text,x,y,color='#10231b',back='#fffffdcc'){c.lineWidth=3;c.lineJoin='round';c.strokeStyle=back;c.strokeText(text,x,y);c.fillStyle=color;c.fillText(text,x,y)}
function base(map,id){
 const plain=!big;let ctx,w,h;
 if(plain)({ctx,w,h}=studioFixedPlot(map,600,500));else{map.style.aspectRatio='auto';({ctx,w,h}=studioPlotCanvas(map))}size={w,h};
 const px=map.width,py=map.height,q=raster(id,px,py),[x0,y0,x1,y1]=bounds(id),X=x=>(x-x0)/(x1-x0)*w,Y=y=>(y1-y)/(y1-y0)*h,f=plain?1.35:1;
 ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(q.canvas,0,0);ctx.restore();ctx.textBaseline='middle';
 if(options.contours){const {lines,coast,step}=contours(id,q);ctx.lineWidth=.8;
  for(const [l,s] of lines){ctx.strokeStyle=Math.round(l/step)%5===0?'#10231bb0':'#10231b60';ctx.beginPath();for(const [a,b,c,d] of s){ctx.moveTo(a*w,b*h);ctx.lineTo(c*w,d*h)}ctx.stroke()}
  ctx.font=10*f+'px sans-serif';ctx.textAlign='center';const taken=[];for(const [l,s] of lines)for(let k=0,n=0;k<s.length&&n<2;k+=7){const x=s[k][0]*w,y=s[k][1]*h;if(x<34||x>w-34||y<22||y>h-60||taken.some(t=>Math.hypot(t[0]-x,t[1]-y)<74*f))continue;halo(ctx,String(Number(l.toFixed(3))),x,y);taken.push([x,y]);n++}
  ctx.strokeStyle='#26332b';ctx.lineWidth=1.3;ctx.beginPath();for(const [a,b,c,d] of coast){ctx.moveTo(a*w,b*h);ctx.lineTo(c*w,d*h)}ctx.stroke()}
 if(options.grid){const step=[.05,.1,.25,.5,1,2].find(v=>(x1-x0)/v<=6)||2,n=step<1?step<.1||step===.25?2:1:0;ctx.strokeStyle='#ffffff55';ctx.lineWidth=1;ctx.font=11*f+'px sans-serif';
  ctx.textAlign='center';for(let x=Math.ceil(x0/step)*step;x<x1;x+=step){ctx.beginPath();ctx.moveTo(X(x),0);ctx.lineTo(X(x),h);ctx.stroke();if(X(x)>24&&X(x)<w-24)halo(ctx,degrees(x,'E','W',n),X(x),9*f)}
  ctx.textAlign='left';for(let y=Math.ceil(y0/step)*step;y<y1;y+=step){ctx.beginPath();ctx.moveTo(0,Y(y));ctx.lineTo(w,Y(y));ctx.stroke();if(Y(y)>22&&Y(y)<h-60)halo(ctx,degrees(y,'N','S',n),4,Y(y))}}
 const named=[];if(options.towns)for(const [name,x,y] of regionalPlaces[id]||[]){if(x<x0||x>x1||y<y0||y>y1)continue;const a=X(x),b=Y(y);if(b<20||b>h-46)continue;ctx.fillStyle='#fff';ctx.strokeStyle='#26332b';ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(a,b,2.6*f,0,7);ctx.fill();ctx.stroke();ctx.font='600 '+11*f+'px sans-serif';const right=a<w-90;ctx.textAlign=right?'left':'right';const long=ctx.measureText(name).width+8,from=right?a:a-long;if(named.some(q=>from<q[1]&&from+long>q[0]&&Math.abs(q[2]-b)<13*f))continue;named.push([from,from+long,b]);halo(ctx,name,a+(right?6:-6),b)}
 // Colour bar and scale bar.
 const [label,unit]=layers[q.name],bw=Math.min(210*f,w*.4),bx=w-bw-14,byy=h-24*f,lut=luts[q.name];ctx.fillStyle='#fffffde0';ctx.fillRect(bx-10,byy-19*f,bw+20,40*f);const root=q.name==='water'?.6:1;
 for(let i=0;i<bw;i++){const m=Math.round(255*(i/bw)**root)*3;ctx.fillStyle='rgb('+lut[m]+','+lut[m+1]+','+lut[m+2]+')';ctx.fillRect(bx+i,byy-3,1.5,8*f)}
 ctx.fillStyle='#10231b';ctx.font='600 '+10*f+'px sans-serif';ctx.textAlign='left';ctx.fillText(label+', '+unit,bx,byy-11*f);ctx.font=10*f+'px sans-serif';const digits=q.hi<20?1:0;ctx.fillText(q.lo.toFixed(digits),bx,byy+14*f);ctx.textAlign='center';ctx.fillText(((q.lo+q.hi)/2).toFixed(digits),bx+bw/2,byy+14*f);ctx.textAlign='right';ctx.fillText(q.hi.toFixed(digits),bx+bw,byy+14*f);
 const km=(x1-x0)*111.32*Math.cos((y0+y1)/2*rad),bar=nice(km,5),long=bar/km*w;ctx.fillStyle='#fffffde0';ctx.fillRect(8,h-34*f,long+20,28*f);ctx.fillStyle='#10231b';ctx.fillRect(18,h-14*f,long,3);ctx.fillRect(18,h-18*f,1.5,8);ctx.fillRect(18+long-1.5,h-18*f,1.5,8);ctx.textAlign='center';ctx.fillText(bar+' km',18+long/2,h-24*f);
 if(big){ctx.save();ctx.translate(w-22,34);ctx.fillStyle='#fffffde0';ctx.beginPath();ctx.arc(0,0,15,0,7);ctx.fill();ctx.fillStyle='#10231b';ctx.beginPath();ctx.moveTo(0,-12);ctx.lineTo(5,3);ctx.lineTo(0,0);ctx.lineTo(-5,3);ctx.fill();ctx.font='600 9px sans-serif';ctx.fillText('N',0,9);ctx.restore()}
 return {ctx,w,h};
}
function after(ctx,id){
 const [x0,y0,x1,y1]=bounds(id),X=x=>(x-x0)/(x1-x0)*size.w,Y=y=>(y1-y)/(y1-y0)*size.h;
 if(measure){ctx.save();ctx.strokeStyle='#fff';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(X(measure[0][0]),Y(measure[0][1]));ctx.lineTo(X(measure[1][0]),Y(measure[1][1]));ctx.stroke();ctx.strokeStyle='#c2264b';ctx.setLineDash([7,4]);ctx.lineWidth=2;ctx.stroke();ctx.setLineDash([]);ctx.font='600 12px sans-serif';ctx.textAlign='center';halo(ctx,ground(...measure).toFixed(1)+' km',(X(measure[0][0])+X(measure[1][0]))/2,(Y(measure[0][1])+Y(measure[1][1]))/2-12);ctx.restore()}
 if(mark){ctx.save();ctx.fillStyle='#fff';ctx.strokeStyle='#c2264b';ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(X(mark[0]),Y(mark[1]),5,0,7);ctx.fill();ctx.stroke();ctx.restore()}
}
// Longest offshore line through the usual centre, down the regional slope when possible.
function line(id,km=regionalPreferences.line,direction=null){
 if(!(km>0))return null;
 const g=regionalBathymetryCache.get(id),t=thickness.get(id),[w,s,e,n]=regionalGet(id).survey,x=(w+e)/2,y=(s+n)/2,z=sampler(g),across=Math.cos(y*rad),d=.3,gx=(z(x+d,y)-z(x-d,y))/across,gy=z(x,y+d)-z(x,y-d),dip=Number.isFinite(gx+gy)&&Math.hypot(gx,gy)>1?Math.atan2(-gx,-gy):Math.PI/2;
 const [bx0,by0,bx1,by1]=extent(id),angles=direction===null?[0,Math.PI/2,Math.PI/4,-Math.PI/4]:[direction];
 for(const length of [km,km*.75,km*.5,km*.3])for(const a of angles){const h=length/2,ox=Math.sin(dip+a)*h/(111.32*across),oy=Math.cos(dip+a)*h/110.54,p=[x-ox,y-oy,x+ox,y+oy];
  if(Math.min(p[0],p[2])<bx0+.05||Math.max(p[0],p[2])>bx1-.05||Math.min(p[1],p[3])<by0+.05||Math.max(p[1],p[3])>by1-.05)continue;let ok=true;
  for(let i=-6;i<=406&&ok;i++){const u=p[0]+(p[2]-p[0])*i/400,v=p[1]+(p[3]-p[1])*i/400;ok=[[0,0],[.015,.015],[-.015,.015],[.015,-.015],[-.015,-.015]].every(([a,b])=>regionalSample(g,u+a,v+b,true)<-1&&(!t||regionalSample(t,u+a,v+b)>30))}
  if(ok)return p.map(v=>Number(v.toFixed(5)))}
 return null;
}
/* World index */
function drawWorld(){
 const {ctx,w,h}=studioPlotCanvas(ui.world),X=x=>(x+180)/360*w,Y=y=>(84-y)/164*h,here=host.id();ctx.fillStyle='#cfe3ea';ctx.fillRect(0,0,w,h);ctx.fillStyle='#a9b79a';
 for(const r of regionalWorldLand){ctx.beginPath();for(let i=0;i<r.length;i+=2)ctx.lineTo(X(r[i]/2),Y(r[i+1]/2));ctx.fill()}
 for(const [id,r] of Object.entries(regionalRegions)){const [a,b,c,d]=r.extent,on=id===here;ctx.fillStyle=on?'#c2264b':'#0b6b46';ctx.beginPath();ctx.arc(X((a+c)/2),Y((b+d)/2),on?5:2.6,0,7);ctx.fill();if(on){ctx.strokeStyle='#fff';ctx.lineWidth=1.5;ctx.stroke()}}
}
/* Rock patterns */
const patterns=new Map();
function pattern(ctx,rock){
 const color=rock==='Basement'?'#a79a9d':rock==='Water'?'#cfe6ef':regionalLithologies[rock][6];let tile=patterns.get(rock);
 if(!tile){tile=make('canvas',{width:24,height:16});const c=tile.getContext('2d');c.fillStyle=color;c.fillRect(0,0,24,16);c.strokeStyle=c.fillStyle='#0000004d';c.lineWidth=1;const l=(...p)=>{c.beginPath();c.moveTo(p[0],p[1]);c.lineTo(p[2],p[3]);c.stroke()},dot=(x,y)=>c.fillRect(x,y,1.6,1.6);
  if(['Sandstone','Rift clastics','Turbidites','Sand and shale'].includes(rock)){for(const [x,y] of [[3,3],[13,2],[19,7],[8,9],[2,13],[15,13]])dot(x,y);if(rock==='Sand and shale'||rock==='Turbidites')l(6,5.5,16,5.5);if(rock==='Rift clastics'){c.beginPath();c.arc(10,5,2.2,0,7);c.stroke()}}
  else if(['Limestone','Chalk','Dolomite','Marl'].includes(rock)){l(0,.5,24,.5);l(0,8.5,24,8.5);l(6.5,0,rock==='Dolomite'?3.5:6.5,8);l(18.5,8,rock==='Dolomite'?15.5:18.5,16)}
  else if(rock==='Salt'){l(4,8,12,8);l(8,4,8,12);l(18,1,22,1);l(20,0,20,3)}else if(rock==='Anhydrite'){l(2,14,8,2);l(12,14,18,2)}else if(rock==='Volcanics'){for(const [x,y] of [[4,5],[15,11]]){l(x-3,y+3,x,y-2);l(x,y-2,x+3,y+3)}}
  else if(rock==='Basement'){l(3,4,9,4);l(6,1,6,7);l(15,12,21,12);l(18,9,18,15)}else if(rock!=='Water'){l(2,4.5,9,4.5);l(13,11.5,21,11.5)}patterns.set(rock,tile)}
 return ctx.createPattern(tile,'repeat');
}
/* Section along the line */
function buildSection(){
 section=null;if(!regionalState.enabled||regionalSurveyPending)return;
 try{
  const c=config(true),r=c.regional,n=Math.min(500,c.nx),y=c.ny>>1,s=r.strata,units=s?s.column.units:null,ends=[];
  r.horizons.forEach((h,k)=>{if(!h.virtual||h.end)ends.push(k)});const rows=[];
  for(let i=0;i<n;i++){const x=Math.round(i*(c.nx-1)/Math.max(1,n-1)),col=regionalColumn(c,x,y),g=geom(c,x,y,0);rows.push({water:col.water,z:ends.map(k=>col.bounds[k]),bounds:col.bounds,at:regionalLonLat(g.mx,g.my,r.zone,r.south)})}
  let previous=units?null:'Below seabed';const names=ends.map((k,i)=>{const h=r.horizons[k];if(units&&i<units.length)return {name:units[i].name,age:units[i].age,rock:units[i].rock};const out={name:i?r.horizons[ends[i-1]].name.replace(/^Base of /i,'Below '):'Sediment',age:'',rock:'Shale'};return out});
  section={c,rows,names,ends,length:(c.nx-1)*c.dx/1000,deep:Math.max(...rows.map(q=>q.z.at(-1)??q.water))*1.06};
 }catch(e){section={error:e.message}}
}
const frame={l:52,r:12,t:16,b:32};
function drawSection(){
 const {ctx,w,h}=studioPlotCanvas(ui.section),ink=getComputedStyle(ui.section).color,{l,r,t,b}=frame,W=w-l-r,H=h-t-b;ctx.clearRect(0,0,w,h);ctx.fillStyle=ink;ctx.font='11px sans-serif';
 if(!section||section.error){ctx.textAlign='center';ctx.fillText(section?.error||'Draw a line on the map.',w/2,h/2);return}
 const {rows,names,length,deep}=section,n=rows.length,X=i=>l+i/Math.max(1,n-1)*W,Y=z=>t+z/deep*H,fill=(top,low,rock)=>{ctx.beginPath();for(let i=0;i<n;i++)ctx.lineTo(X(i),Y(top(rows[i])));for(let i=n-1;i>=0;i--)ctx.lineTo(X(i),Y(low(rows[i])));ctx.closePath();ctx.fillStyle=pattern(ctx,rock);ctx.fill();ctx.strokeStyle='#0006';ctx.lineWidth=.8;ctx.stroke()};
 fill(()=>0,q=>q.water,'Water');names.forEach((u,k)=>fill(q=>k?q.z[k-1]:q.water,q=>q.z[k],u.rock));fill(q=>q.z.at(-1)??q.water,()=>deep,'Basement');
 ctx.textBaseline='middle';ctx.font='600 11px sans-serif';ctx.textAlign='center';const taken=[],spot=(name,top,low)=>{let best=0,at=0;for(let i=Math.round(n*.12);i<n*.88;i++){const d=low(rows[i])-top(rows[i]);if(d>best*1.02){best=d;at=i}}if(!(best/deep*H>13))return;const half=ctx.measureText(name).width/2+4,x=Math.max(l+half,Math.min(w-r-half,X(at))),i=Math.round((x-l)/W*(n-1)),y=(Y(top(rows[i]))+Y(low(rows[i])))/2;if(taken.some(q=>Math.abs(q[0]-x)<q[2]+half&&Math.abs(q[1]-y)<13))return;taken.push([x,y,half]);halo(ctx,name,x,y)};
 names.forEach((u,k)=>spot(u.name,q=>k?q.z[k-1]:q.water,q=>q.z[k]));ctx.fillStyle=ink;ctx.strokeStyle=ink;ctx.font='11px sans-serif';ctx.lineWidth=1;ctx.strokeRect(l,t,W,H);
 const zs=nice(deep/1000,5),xs=nice(length,7);ctx.textAlign='right';for(let z=0;z<=deep/1000;z+=zs){ctx.fillRect(l-4,Y(z*1000),4,1);ctx.fillText(Number(z.toFixed(3)),l-7,Y(z*1000))}ctx.textAlign='center';for(let x=0;x<=length+1e-9;x+=xs){ctx.fillRect(l+x/length*W,t+H,1,4);ctx.fillText(Number(x.toFixed(3)),l+x/length*W,t+H+11)}
 ctx.fillText('Distance, km (vertical scale × '+(H/deep*1000/(W/length)).toFixed(1)+')',l+W/2,h-7);ctx.save();ctx.translate(11,t+H/2);ctx.rotate(-Math.PI/2);ctx.fillText('Depth, km',0,0);ctx.restore();ctx.font='700 12px sans-serif';ctx.fillText('A',l,8);ctx.fillText('A′',w-r-4,8);
 if(mark&&section.at!==undefined){ctx.strokeStyle='#c2264b';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(X(section.at),t);ctx.lineTo(X(section.at),t+H);ctx.stroke()}
}
/* Region and line facts */
const range=(a,u)=>a.length?Math.round(Math.min(...a)).toLocaleString('en')+' to '+Math.round(Math.max(...a)).toLocaleString('en')+' '+u:'No data';
function facts(){
 const id=host.id(),g=regionalBathymetryCache.get(id),t=thickness.get(id),region=regionalGet(id),[w,s,e,n]=region.extent;if(!g)return;const strata=regionalStrataOf(regionalState,id),water=[],sed=[];let deepest=[0,0,0],sea=0,area=0;
 const st=t&&sampler(t);for(let j=0;j<g.ny;j+=2)for(let i=0;i<g.nx;i+=2){const v=g.values[j*g.nx+i],x=g.x0+i*g.dx,y=g.y0+j*g.dy,k=Math.cos(y*rad);area+=k;if(v<0){sea+=k;water.push(-v);if(v<deepest[0])deepest=[v,x,y];const q=st?st(x,y):NaN;if(q>0)sed.push(q)}}
 let low=Infinity,high=0,total=0;for(const v of water){low=Math.min(low,v);high=Math.max(high,v);total+=v}const mid=a=>{const b=a.slice().sort((p,q)=>p-q);return b.length?Math.round(b[b.length>>1]).toLocaleString('en')+' m':'No data'},whole=(e-w)*111.32*(n-s)*110.54*Math.cos((n+s)/2*rad);
 const rows=[['Setting',regionalColumns[strata.column][0]],['Location',lonLat((w+e)/2,(s+n)/2,1)],['Map area',Math.round(whole).toLocaleString('en')+' km², '+Math.round(100*sea/area)+'% sea'],['Water depth, median',mid(water)],['Deepest point',Math.round(-deepest[0]).toLocaleString('en')+' m at '+lonLat(deepest[1],deepest[2])],['Sediment, median',mid(sed)],['Sediment, thickest',sed.length?Math.round(sed.reduce((a,b)=>Math.max(a,b),0)).toLocaleString('en')+' m':'No data']];
 if(section&&!section.error){const r=section.rows,c=section.c;rows.push(['Line'],[c.ny>1?'Survey size':'Length',section.length.toFixed(1)+(c.ny>1?' × '+((c.ny-1)*c.dy/1000).toFixed(1):'')+' km, '+c.nx+(c.ny>1?' × '+c.ny:'')+' traces'],['Direction',c.az.toFixed(0)+'° from grid north'],['From A',lonLat(...r[0].at,3)],['To A′',lonLat(...r.at(-1).at,3)],['Water depth',range(r.map(q=>q.water),'m')],['Base of sediment',range(r.map(q=>q.z.at(-1)).filter(Number.isFinite),'m')],['Projection','WGS 84 / UTM '+c.regional.zone+(c.regional.south?'S':'N')])}
 ui.facts.replaceChildren(...rows.flatMap(([a,b])=>b===undefined?[make('dt',{className:'atlas-group',textContent:a})]:[make('dt',{textContent:a}),make('dd',{textContent:b})]));
}
/* Geological column */
function change(edit){
 const id=host.id(),old=regionalStrataOf(regionalState,id),next=structuredClone(old);edit(next);
 try{const strata=regionalStrataRead({on:regionalStrataOn(regionalState),regions:{...regionalState.strata?.regions,[id]:next}});regionalState={...regionalState,strata};ui.error.textContent='';host.changed()}catch(e){ui.error.textContent=e.message}
 refresh();
}
function drawColumn(){
 const s=regionalStrataOf(regionalState,host.id()),{ctx,w,h}=studioPlotCanvas(ui.column),ink=getComputedStyle(ui.column).color,total=s.units.reduce((a,u)=>a+u.share,0),thick=section?.c?.regional.strata?.thickness||s.thickness,L=42,W=92,T=16,H=h-T-8;
 ctx.clearRect(0,0,w,h);ctx.font='11px sans-serif';ctx.textBaseline='middle';let at=0,below=-Infinity;const curve=[];
 for(const u of s.units){const y=T+at/total*H,d=u.share/total*H,z0=at/total*thick,z1=(at+u.share)/total*thick,k=u.vp?u.vp/regionalRock(u.rock,(z0+z1)/2)[0]:1;ctx.fillStyle=pattern(ctx,u.rock);ctx.fillRect(L,y,W,d);ctx.strokeStyle='#0008';ctx.lineWidth=1;ctx.strokeRect(L+.5,y,W,d);curve.push([regionalRock(u.rock,z0)[0]*k,y],[regionalRock(u.rock,z1)[0]*k,y+d]);
  ctx.fillStyle=ink;ctx.textAlign='right';ctx.fillText(Math.round(z0).toLocaleString('en'),L-5,Math.max(T,y));const ty=Math.max(below+13,y+d/2);if(ty<h-4){ctx.textAlign='left';ctx.fillText(u.age,L+W+80,ty);below=ty}at+=u.share}
 ctx.fillText(' ',0,0);ctx.textAlign='right';ctx.fillText(Math.round(thick).toLocaleString('en'),L-5,T+H-1);ctx.strokeStyle='#c2264b';ctx.lineWidth=1.8;ctx.beginPath();for(const [v,y] of curve)ctx.lineTo(L+W+6+(v-1500)/4800*66,y);ctx.stroke();ctx.fillStyle=ink;ctx.textAlign='left';ctx.fillText('m',L-14,6);ctx.fillText('Vp, 1.5–6.3',L+W+6,6);ctx.fillText('Age',L+W+80,6);
}
function table(){
 const s=regionalStrataOf(regionalState,host.id()),cell=(n,label)=>{n.setAttribute('aria-label',label);return make('td',{},n)},pick=(list,value,set,label)=>{const n=make('select');for(const v of list)n.add(new Option(v,v,false,v===value));n.onchange=()=>set(n.value);return cell(n,label)},num=(value,set,label,p={})=>{const n=make('input',{type:'number',value,...p});n.onchange=()=>set(n.value===''?undefined:n.valueAsNumber);return cell(n,label)};
 ui.rows.replaceChildren(...s.units.map((u,i)=>{const name=make('input',{type:'text',value:u.name,title:u.age});name.onchange=()=>change(q=>{q.units[i].name=name.value});const off=make('button',{type:'button',textContent:'×',title:'Remove unit',disabled:s.units.length<2,onclick:()=>change(q=>q.units.splice(i,1))});
  return make('tr',{},cell(name,'Unit '+(i+1)),pick(Object.keys(regionalLithologies),u.rock,v=>change(q=>{q.units[i].rock=v;delete q.units[i].vp}),'Rock of '+u.name),num(u.share,v=>change(q=>{q.units[i].share=v}),'Share of '+u.name+', percent',{min:.1,max:100,step:'any'}),num(u.vp??'',v=>change(q=>{if(v===undefined)delete q.units[i].vp;else q.units[i].vp=v}),'Vp of '+u.name,{min:1400,max:7000,placeholder:'auto'}),pick(regionalStyles,u.style,v=>change(q=>{q.units[i].style=v}),'Style of '+u.name),num(u.relief,v=>change(q=>{q.units[i].relief=v}),'Relief of '+u.name+', percent',{min:0,max:150}),cell(off,'Remove '+u.name))}));
}
function refresh(){
 if(!ui||!ui.dialog.open)return;const id=host.id(),s=regionalStrataOf(regionalState,id),on=regionalStrataOn(regionalState);
 ui.layer.value=options.layer;for(const o of ui.layer.options)o.disabled=(o.value==='sediment'||o.value==='basement')&&!thickness.get(id);for(const b of ui.regions.querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.id===id);
 ui.on.checked=on;ui.geology.classList.toggle('atlas-off',!on);ui.template.value=s.column;ui.base.value=s.basement;ui.thick.value=s.thickness;ui.thick.closest('label').hidden=regionalState.horizons.some(h=>h.included&&h.regionId===id);ui.structure.value=s.structure;ui.beds.value=s.beds;
 for(const [k,b] of Object.entries(ui.tools))b.setAttribute('aria-pressed',tool===k);for(const [k,b] of Object.entries(ui.toggles))b.setAttribute('aria-pressed',options[k]);
 buildSection();if(section?.c&&document.activeElement!==ui.length)ui.length.value=section.length.toFixed(1);if(section?.c&&document.activeElement!==ui.azimuth)ui.azimuth.value=section.c.az.toFixed(0);ui.lineBox.disabled=val('dim')!=='2D';
 table();facts();drawColumn();drawSection();drawWorld();
}
let waiting=0;const later=()=>{cancelAnimationFrame(waiting);waiting=requestAnimationFrame(refresh)};
function zoom(f,x,y){
 const id=host.id(),e=extent(id),v=bounds(id);x??=(v[0]+v[2])/2;y??=(v[1]+v[3])/2;let w=Math.min(e[2]-e[0],Math.max(.15,(v[2]-v[0])*f)),k=w/(v[2]-v[0]),h=(v[3]-v[1])*k;const a=(x-v[0])/(v[2]-v[0]),b=(y-v[1])/(v[3]-v[1]);move([x-a*w,y-b*h,x+(1-a)*w,y+(1-b)*h]);
}
function move(v){const id=host.id(),e=extent(id),w=v[2]-v[0],h=v[3]-v[1],x=Math.max(e[0],Math.min(e[2]-w,v[0])),y=Math.max(e[1],Math.min(e[3]-h,v[1]));view=w>=(e[2]-e[0])*.999?null:[x,y,x+w,y+h];viewId=id;host.draw()}
function readout(x,y){
 const id=host.id(),g=regionalBathymetryCache.get(id),t=thickness.get(id);if(!g)return '';const z=sampler(g)(x,y),q=t?sampler(t)(x,y):NaN,zone=1+Math.floor((x+180)/6),[ux,uy]=regionalUtm(x,y,zone);
 return lonLat(x,y,4)+'  |  UTM '+zone+(y<0?'S':'N')+' '+Math.round(ux)+' E, '+Math.round(uy)+' N  |  '+(z>=0?'Land '+Math.round(z)+' m':z<0?'Water '+Math.round(-z)+' m'+(q>0?'  |  Sediment '+Math.round(q)+' m  |  Base '+Math.round(q-z)+' m':''):'No data');
}
function setLine(km,azimuth){
 // A line of this length and direction about the centre of the current line.
 const v=host.line();if(!v.every(Number.isFinite)||!(km>0))return;const x=(v[0]+v[2])/2,y=(v[1]+v[3])/2,a=azimuth*rad,ox=Math.sin(a)*km/2/(111.32*Math.cos(y*rad)),oy=Math.cos(a)*km/2/110.54;host.setLine([x-ox,y-oy,x+ox,y+oy].map(q=>Number(q.toFixed(5))));
}
function init(h){
 host=h;const dialog=h.dialog,frameBox=dialog.querySelector('.map-frame'),button=(text,run,title='')=>make('button',{type:'button',textContent:text,title,onclick:run}),label=(text,node)=>make('label',{},text,node);
 ui={dialog,world:make('canvas',{className:'atlas-world'}),find:make('input',{type:'search',placeholder:'Find a region'}),regions:make('div',{className:'atlas-regions'}),layer:make('select'),read:make('p',{className:'atlas-read'}),section:make('canvas',{className:'atlas-section'}),sectionRead:make('p',{className:'atlas-read'}),facts:make('dl'),
  on:make('input',{type:'checkbox'}),template:make('select'),base:make('select'),thick:make('input',{type:'number',min:50,max:25000}),structure:make('input',{type:'range',min:0,max:200,step:10}),beds:make('input',{type:'range',min:0,max:200,step:10}),column:make('canvas',{className:'atlas-column'}),rows:make('tbody'),error:make('p',{className:'setupError'}),length:make('input',{type:'number',min:1,step:'any'}),azimuth:make('input',{type:'number',min:0,max:360,step:'any'}),lineBox:make('fieldset'),tools:{},toggles:{}};
 ui.world.setAttribute('aria-label','World map of the regions');ui.section.setAttribute('aria-label','Geological section along the line');ui.column.setAttribute('aria-label','Geological column');ui.find.setAttribute('aria-label','Find a region');ui.layer.setAttribute('aria-label','Map layer');ui.error.setAttribute('role','alert');for(const c of [ui.world,ui.section,ui.column])c.setAttribute('role','img');
 for(const [k,v] of Object.entries(layers))ui.layer.add(new Option(v[0],k));ui.layer.onchange=()=>{options.layer=ui.layer.value;host.draw()};
 let group='';for(const [id,r] of Object.entries(regionalRegions)){if(r.group!==group){group=r.group;ui.regions.append(make('strong',{textContent:group}))}const b=button(r.name,()=>host.choose(id));b.dataset.id=id;ui.regions.append(b)}
 ui.find.oninput=()=>{const q=ui.find.value.trim().toLowerCase();let head=null,n=0;const end=()=>{if(head)head.hidden=!n};for(const c of ui.regions.children)if(c.localName==='strong'){end();head=c;n=0}else{c.hidden=!c.textContent.toLowerCase().includes(q);if(!c.hidden)n++}end()};
 const near=e=>{const p=studioPlotPointer(ui.world,e),{w,h}=studioPlotSizes.get(ui.world);let best=null,far=14;for(const [id,r] of Object.entries(regionalRegions)){const [a,b,c,d]=r.extent,q=Math.hypot(((a+c)/2+180)/360*w-p.x,(84-(b+d)/2)/164*h-p.y);if(q<far){far=q;best=id}}return best};
 ui.world.onpointermove=e=>{const id=near(e);ui.world.title=id?regionalGet(id).name:'';ui.world.style.cursor=id?'pointer':'default'};ui.world.onclick=e=>{const id=near(e);if(id)host.choose(id)};
 for(const [k,t,title] of [['draw','Draw','Drag to set the survey'],['pan','Pan','Drag to move the map'],['measure','Measure','Drag to measure a distance']])ui.tools[k]=button(t,()=>{tool=k;if(k!=='measure')measure=null;host.map.style.cursor=k==='pan'?'grab':'crosshair';host.draw();for(const [q,b] of Object.entries(ui.tools))b.setAttribute('aria-pressed',q===k)},title);
 for(const [k,t] of [['contours','Contours'],['shade','Relief'],['towns','Towns'],['grid','Grid']])ui.toggles[k]=button(t,()=>{options[k]=!options[k];ui.toggles[k].setAttribute('aria-pressed',options[k]);host.draw()});
 const bar=make('div',{className:'atlas-bar'},ui.layer,...Object.values(ui.toggles),make('i'),...Object.values(ui.tools),make('i'),button('+',()=>zoom(.6),'Zoom in'),button('−',()=>zoom(1/.6),'Zoom out'),button('Fit',()=>{view=null;host.draw()},'Show the whole region'),make('i'),button('Save map',()=>host.map.toBlob(b=>download('regional_map.png',[b],'image/png')),'Save the map as an image'));
 bar.children[bar.children.length-5].setAttribute('aria-label','Zoom in');bar.children[bar.children.length-4].setAttribute('aria-label','Zoom out');
 ui.lineBox.append(make('legend',{textContent:'2D line'}),label('Length, km',ui.length),label('Direction, °',ui.azimuth),button('Down the slope',()=>{const p=line(host.id(),Math.min(300,ui.length.valueAsNumber||80),0);p?host.setLine(p):ui.error.textContent='No offshore line of this kind fits. Draw one on the map.'}),button('Along the slope',()=>{const p=line(host.id(),Math.min(300,ui.length.valueAsNumber||80),Math.PI/2);p?host.setLine(p):ui.error.textContent='No offshore line of this kind fits. Draw one on the map.'}));
 for(const n of [ui.length,ui.azimuth])n.onchange=()=>setLine(ui.length.valueAsNumber,ui.azimuth.valueAsNumber||0);
 for(const [k,v] of Object.entries(regionalColumns))ui.template.add(new Option(v[0],k));for(const k of Object.keys(regionalBasements))ui.base.add(new Option(k,k));
 ui.on.onchange=()=>{regionalState={...regionalState,strata:{regions:regionalState.strata?.regions||{},on:ui.on.checked}};host.changed();refresh()};
 ui.template.onchange=()=>{const next=regionalStrataDefault(host.id(),ui.template.value);change(q=>Object.assign(q,next));basement(next.basement)};
 const basement=k=>{const id=host.id();regionalState={...regionalState,horizons:regionalState.horizons.map(h=>h.regionId===id&&h.name===regionalPublishedName?{...h,below:regionalBasements[k].slice()}:h)};host.changed();refresh()};
 ui.base.onchange=()=>{change(q=>{q.basement=ui.base.value});basement(ui.base.value)};ui.thick.onchange=()=>change(q=>{q.thickness=ui.thick.valueAsNumber});ui.structure.onchange=()=>change(q=>{q.structure=ui.structure.valueAsNumber});ui.beds.onchange=()=>change(q=>{q.beds=ui.beds.valueAsNumber});
 ui.geology=make('div',{className:'atlas-geology'},make('div',{className:'atlas-pair'},label('Column',ui.template),label('Basement',ui.base),label('Thickness, m',ui.thick)),make('div',{className:'atlas-pair'},label('Structure',ui.structure),label('Bedding contrast',ui.beds)),ui.column,
  make('div',{className:'atlas-table'},make('table',{},make('thead',{},make('tr',{},...['Unit','Rock','%','Vp','Style','Relief',''].map(t=>make('th',{textContent:t})))),ui.rows)),
  make('div',{className:'atlas-row'},button('Add unit',()=>change(q=>q.units.push({name:'New unit '+(q.units.length+1),age:'Added',rock:'Shale',share:10,style:'Layered',relief:20}))),button('New pattern',()=>change(q=>{q.seed=q.seed%99999+1}),'Another random structure with the same settings'),button('Reset column',()=>{const next=regionalStrataDefault(host.id());change(q=>Object.assign(q,next));basement(next.basement)})),
  make('p',{className:'note',textContent:'A simplified column for this setting, with synthetic structure. It is not well data or a published interpretation. Seabed and base of sediment are the published grids.'}));
 const body=make('div',{className:'atlas'},make('aside',{className:'atlas-left'},ui.world,ui.find,ui.regions),make('div',{className:'atlas-main'},bar,frameBox,ui.read,make('strong',{textContent:'Section A–A′'}),ui.section,ui.sectionRead),make('div',{className:'atlas-right'},make('h3',{textContent:'Region'}),ui.facts,ui.lineBox,make('label',{className:'atlas-on'},ui.on,'Geological column'),ui.geology,ui.error));
 dialog.querySelector('output').before(body);
 ui.section.onpointermove=e=>{if(!section?.rows)return;const p=studioPlotPointer(ui.section,e),{w,h}=studioPlotSizes.get(ui.section),u=(p.x-frame.l)/(w-frame.l-frame.r),z=(p.y-frame.t)/(h-frame.t-frame.b)*section.deep;if(u<0||u>1||z<0||z>section.deep)return;const i=Math.round(u*(section.rows.length-1)),q=section.rows[i],k=q.z.findIndex(v=>z<v),c=section.c.regional,b=q.bounds.findIndex(v=>z<v),m=b===0?c.top:b<0?c.horizons.at(-1)?.below:c.horizons[b-1].below,u2=z<q.water?null:k<0?{name:'Below the base of sediment',age:''}:section.names[k];
  mark=q.at;section.at=i;ui.sectionRead.textContent=(u*section.length).toFixed(1)+' km  |  '+lonLat(...q.at,3)+'  |  '+Math.round(z)+' m  |  '+(u2?u2.name+(u2.age?' ('+u2.age+')':'')+(m?'  |  Vp '+Math.round(m[0])+' m/s, density '+m[2].toFixed(2)+' g/cm³':''):'Water');drawSection();host.draw()};
 ui.section.onpointerleave=()=>{mark=null;if(section)delete section.at;ui.sectionRead.textContent='';drawSection();host.draw()};
 let grab=null;const map=host.map;
 map.addEventListener('wheel',e=>{if(!regionalBathymetryCache.has(host.id()))return;e.preventDefault();const [x,y]=host.at(e);zoom(e.deltaY<0?.8:1.25,x,y)},{passive:false});
 map.addEventListener('pointerdown',e=>{if(e.button||tool==='draw'||!big)return;grab={p:host.at(e),x:e.clientX,y:e.clientY,v:bounds(host.id()).slice()};map.setPointerCapture(e.pointerId)});
 map.addEventListener('pointermove',e=>{ui.read.textContent=readout(...host.at(e));if(!grab)return;if(tool==='measure'){measure=[grab.p,host.at(e)];host.draw();return}const r=map.getBoundingClientRect(),v=grab.v,dx=(grab.x-e.clientX)/r.width*(v[2]-v[0]),dy=(e.clientY-grab.y)/r.height*(v[3]-v[1]);move([v[0]+dx,v[1]+dy,v[2]+dx,v[3]+dy])});
 map.addEventListener('pointerleave',()=>{ui.read.textContent=''});for(const t of ['pointerup','pointercancel'])map.addEventListener(t,()=>{grab=null});
 new ResizeObserver(()=>{if(dialog.open){host.draw();drawWorld();drawSection();drawColumn()}}).observe(body);
}
return {init,load,line,base,after,refresh:later,options,get size(){return size},get section(){return section},bounds,drawing:()=>!big||tool==='draw',
 open(on){big=on;if(!on){view=null;tool='draw';measure=mark=null;host.map.style.cursor='';host.map.style.aspectRatio=''}}};
})();

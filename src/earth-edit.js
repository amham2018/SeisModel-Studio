/* Earth editor: any model becomes a grid that is drawn on, with its seismic below while you draw. */
const studioEarthEdit=(()=>{
'use strict';
const E=earthModels,box=$('earthEdit'),L=58,T=8,R=74,B=30,css=k=>getComputedStyle(document.documentElement).getPropertyValue(k).trim(),rest=ms=>new Promise(r=>setTimeout(r,ms)),clamp=(v,a,b)=>v<a?a:v>b?b:v;
const say=(t,bad)=>{$('eeNote').textContent=t;$('eeNote').classList.toggle('skBad',!!bad)};
const names=['values','vsValues','rhoValues','epsValues','deltaValues','dipValues','rocks'];
let g=null,first=null,source=null,seabed=null,line=0,tool='brush',look='Vp',kind='Seismic',undo=[],redo=[],stroke=null,drag=null,hover=null,dirty=false,working=false,frame=0,waves=null,original=null;
const arrays=q=>names.filter(k=>q[k]),wet=k=>g.vsValues[k]<=0||g.rocks[k]===0;

/* Any model as a grid of Vp, Vs, density and rock */
async function take(c,tell){
 const own=c.importGrid,out={name:own?.name||(c.regional?'Regional model':c.structure||'Earth'),rho:own?.rho||2.2};let {nx,ny,dx,dy}=c;
 if(own){const {nz,dz}=own,n=nx*ny*nz;studioCheckAllocation(n*39,'Earth editor');Object.assign(out,{nx,ny,nz,dx,dy,dz});for(const k of names)if(own[k])out[k]=own[k].slice();
  if(!out.vsValues)out.vsValues=out.values.map(v=>Math.abs(v-1500)<30?0:plainShear(c,v));if(!out.rhoValues)out.rhoValues=new Float32Array(n).fill(out.rho);if(!out.rocks)out.rocks=Uint8Array.from(out.vsValues,v=>v>0?E.rocks.indexOf('Unnamed rock'):0);return out}
 const depth=c.maxDepth,dz=[2,2.5,4,5,8,10,12.5,20,25,50].find(d=>depth/d<=(ny>1?320:700))||50,nz=Math.ceil(depth/dz)+1,n=nx*ny*nz;studioCheckAllocation(n*39,'Earth editor');
 Object.assign(out,{nx,ny,nz,dx,dy,dz,values:new Float32Array(n),vsValues:new Float32Array(n),rhoValues:new Float32Array(n),rocks:new Uint8Array(n)});let last=performance.now();
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const col=earthColumn(c,x,y),o=(y*nx+x)*nz;for(let j=0;j<nz;j++){const z=Math.min(depth-1e-3,(j+.5)*dz),[v,r]=earthMaterial(c,col,z),s=earthShear(c,col,z,v);out.values[o+j]=v;out.rhoValues[o+j]=r;out.vsValues[o+j]=s;out.rocks[o+j]=s>0?E.rocks.indexOf('Unnamed rock'):0}
  if(performance.now()-last>30){tell?.((y*nx+x)/(nx*ny));await rest(0);last=performance.now()}}
 return out;
}
function floorOf(){seabed=new Float32Array(g.nx*g.ny);for(let i=0;i<seabed.length;i++){let j=0;while(j<g.nz&&wet(i*g.nz+j))j++;seabed[i]=j*g.dz}}
async function load(){
 if(working)return;if(!D){say('Generate a model first.',true);return}working=true;buttons();
 try{const c=D.c;say('Reading the earth…');await rest(20);const q=await take(c,p=>say('Reading the earth, '+Math.round(100*p)+' %'));source=c;adopt(q);say('')}catch(e){say(e.message,true)}finally{working=false;buttons();paint()}
}
function adopt(q){g=q;first={};for(const k of arrays(g))first[k]=g[k].slice();undo=[];redo=[];dirty=false;line=g.ny>>1;$('eeLine').max=g.ny-1;$('eeLine').value=line;$('eeFreq').value=Math.round(Number($('freq').value)||20);floorOf();original=null;reachWords()}

/* Steps. A stroke keeps a copy of each column before its first change. */
const touch=i=>{if(stroke.has(i))return stroke.get(i);const o=i*g.nz,q={};for(const k of arrays(g))q[k]=g[k].slice(o,o+g.nz);stroke.set(i,q);return q};
const put=m=>{for(const [i,q] of m)for(const k in q)g[k].set(q[k],i*g.nz)};
function begin(){stroke=new Map()}
function end(){if(!stroke?.size){stroke=null;return}undo.push(stroke);redo=[];stroke=null;let bytes=0;for(let k=undo.length-1;k>=0;k--){bytes+=undo[k].size*g.nz*13;if(bytes>4e8){undo.splice(0,k);break}}dirty=true;floorOf();buttons();paint(true);sum()}
function back(a,b){const m=a.pop();if(!m)return;const now=new Map();for(const i of m.keys()){const q={};for(const k of arrays(g))q[k]=g[k].slice(i*g.nz,(i+1)*g.nz);now.set(i,q)}b.push(now);put(m);dirty=undo.length>0;floorOf();buttons();paint(true);sum()}
$('eeUndo').onclick=()=>back(undo,redo);$('eeRedo').onclick=()=>back(redo,undo);
$('eeFresh').onclick=()=>{if(!g||!undo.length)return;begin();for(let i=0;i<g.nx*g.ny;i++){let same=true;for(const m of undo)if(m.has(i)){same=false;break}if(same)continue;touch(i);for(const k of arrays(g))g[k].set(first[k].subarray(i*g.nz,(i+1)*g.nz),i*g.nz)}end();say('Everything is as it was. Undo brings your work back.')};

/* What is put in */
const O=[0,0,0];
function set(k,z,i){
 const what=$('eeRock').value,keepWater=wet(k)&&what!=='Water';if(keepWater)return;
 if(drag?.only!==undefined&&!alike(k,drag.only,.06))return;
 if(tool==='restore'){for(const a of arrays(g))g[a][k]=first[a][k];return}
 if(what==='%'){const f=1+Number($('eeSpeed').value)/100,q=stroke.get(i),j=k-i*g.nz;g.values[k]=clamp(q.values[j]*f,340,8000);g.vsValues[k]=q.vsValues[j]*f;g.rhoValues[k]=q.rhoValues[j]*Math.pow(f,.25);return}
 if(what==='own'){const v=clamp(Number($('eeVp').value)||3000,340,8000);g.values[k]=v;g.vsValues[k]=Math.max(150,.862*v-1172);g.rhoValues[k]=.31*v**.25;g.rocks[k]=E.rocks.indexOf('Unnamed rock')}
 else{const r=E.rocks.indexOf(what);E.rock(r,Math.max(0,z-seabed[i]),O);g.values[k]=O[0];g.vsValues[k]=O[1];g.rhoValues[k]=O[2];g.rocks[k]=r}
 for(const a of ['epsValues','deltaValues','dipValues'])if(g[a])g[a][k]=0;
}
const alike=(k,q,t)=>{const v=stroke?.get(Math.floor(k/g.nz)),j=k%g.nz,a=v?v.values[j]:g.values[k],r=v?v.rocks[j]:g.rocks[k];return r===q.rock&&(r!==E.rocks.indexOf('Unnamed rock')||Math.abs(a/q.v-1)<t)};
// Calls f(column, scale across lines) for the lines within reach. Bodies get smaller towards the last line.
function across(f){const r=reach();for(let y=0;y<g.ny;y++){const d=Math.abs(y-line)*g.dy;if(d&&d>=r)continue;f(y,d?Math.sqrt(1-(d/r)**2):1)}}
const reach=()=>g?.ny>1?Number($('eeReach').value)**2*(g.ny-1)*g.dy:0;
// Fills every cell for which inside(x, z) holds, in metres, within a box.
function fill(x0,x1,z0,z1,inside){
 across((y,s)=>{const a=Math.max(0,Math.ceil(x0/g.dx)),b=Math.min(g.nx-1,Math.floor(x1/g.dx)),t0=Math.max(0,Math.floor(z0/g.dz)),t1=Math.min(g.nz-1,Math.ceil(z1/g.dz));
  for(let x=a;x<=b;x++){const i=y*g.nx+x;let kept=false;for(let j=t0;j<=t1;j++){const z=(j+.5)*g.dz;if(!inside(x*g.dx,z,s))continue;if(!kept){touch(i);kept=true}set(i*g.nz+j,z,i)}}});
}
const width=()=>{const W=(g.nx-1)*g.dx;return Math.max(2*g.dx,W*.5*Number($('eeSize').value)**2)},height=()=>Math.max(1.5*g.dz,(g.nz-1)*g.dz*.5*Number($('eeFlat').value)**2);
function dab(p){
 const w=width()/2,h=height()/2,d=drag.last||p,n=Math.max(1,Math.ceil(Math.max(Math.abs(p.x-d.x)/(w*.4),Math.abs(p.z-d.z)/(h*.4))));
 for(let q=drag.last?1:0;q<=n;q++){const cx=d.x+(p.x-d.x)*q/n,cz=d.z+(p.z-d.z)*q/n;
  if(tool==='smooth')blur(cx,cz,w,h);else fill(cx-w,cx+w,cz-h,cz+h,(x,z,s)=>((x-cx)/w)**2+((z-cz)/h)**2<=s*s)}
 drag.last=p;
}
function blur(cx,cz,w,h){
 const a=Math.max(0,Math.ceil((cx-w)/g.dx)),b=Math.min(g.nx-1,Math.floor((cx+w)/g.dx)),t0=Math.max(0,Math.floor((cz-h)/g.dz)),t1=Math.min(g.nz-1,Math.ceil((cz+h)/g.dz)),up=Math.max(1,Math.round(h/8/g.dz)),side=Math.max(1,Math.round(w/12/g.dx));
 across((y,s)=>{for(const k of ['values','vsValues','rhoValues']){const old=new Float32Array((b-a+1)*(t1-t0+1));let m=0;for(let x=a;x<=b;x++){const i=y*g.nx+x;touch(i);for(let j=t0;j<=t1;j++){let t=0,c=0;for(const e of [-side,0,side]){const X=clamp(x+e,0,g.nx-1);for(const d of [-up,0,up]){const J=clamp(j+d,0,g.nz-1),q=(y*g.nx+X)*g.nz+J;if(g.vsValues[q]>0){t+=g[k][q];c++}}}old[m++]=c?t/c:0}}
  m=0;for(let x=a;x<=b;x++)for(let j=t0;j<=t1;j++,m++){const q=(y*g.nx+x)*g.nz+j;if(!old[m]||wet(q)||((x*g.dx-cx)/w)**2+(((j+.5)*g.dz-cz)/h)**2>s*s)continue;g[k][q]=old[m]}}});
}
// Beds follow the pointer. Each cell takes the rock that was at its place before, so beds stay sharp.
function push(p){
 put(stroke);const w=width()/2,h=Math.max(height()/2,2*g.dz),far=2.4,mx=clamp(p.x-drag.at.x,-w,w),mz=clamp(p.z-drag.at.z,-h,h),{x:cx,z:cz}=drag.at,a=Math.max(0,Math.ceil((cx-far*w)/g.dx)),b=Math.min(g.nx-1,Math.floor((cx+far*w)/g.dx)),t0=Math.max(0,Math.floor((cz-far*h)/g.dz)),t1=Math.min(g.nz-1,Math.ceil((cz+far*h)/g.dz)),keys=arrays(g);
 across((y,s)=>{for(let x=a;x<=b;x++)touch(y*g.nx+x);for(let x=a;x<=b;x++){const i=y*g.nx+x,u=Math.exp(-(((x*g.dx-cx)/w)**2))*s;for(let j=t0;j<=t1;j++){const q=u*Math.exp(-((((j+.5)*g.dz-cz)/h)**2));if(q<.004)continue;const X=clamp(Math.round(x-mx*q/g.dx),0,g.nx-1),J=clamp(Math.round(j-mz*q/g.dz),0,g.nz-1),from=stroke.get(y*g.nx+X)||touch(y*g.nx+X);for(const k of keys)g[k][i*g.nz+j]=from[k][J]}}});
}
/* Bodies fill the box that is drawn. u runs from -1 to 1 along the line and v from 0 at the top to 1 at the base. */
const wave=(u,k)=>Math.sin(7.3*u+k)+.5*Math.sin(17.1*u+2.1*k);
const shapes={
 'Salt dome':[(u,v)=>Math.abs(u)<(v<.35?.62*Math.sqrt(1-((.35-v)/.35)**2)+.03*wave(3*v,1):.45+.17*Math.cos(Math.min(1,(v-.35)/.3)*Math.PI)+.72*Math.max(0,(v-.62)/.38)**2),'Salt'],
 'Salt sheet':[(u,v)=>{const m=.5+.12*Math.sin(2*u+.6),t=.5*Math.sqrt(Math.max(0,1-Math.abs(u)**3));return v>m-t*(.85+.1*wave(u,1)/1.5)&&v<m+t*(.65+.12*wave(u,4)/1.5)},'Salt'],
 'Reef':[(u,v)=>v>.96-.93*Math.exp(-((1.45*u)**4))-.03*wave(u,2),'Reef'],
 'Channel':[(u,v)=>v<1-Math.abs(u+.12*Math.sin(3*v))**2.4&&v>.04*wave(u,3),'Sand'],
 'Sand lens':[(u,v)=>Math.abs(v-.5)<.5*Math.sqrt(Math.max(0,1-u*u)),'Sand'],
 'Fan':[(u,v)=>v>1-Math.max(0,1-u*u)*(.8+.13*wave(u,5)),'Sand'],
 'Gas cloud':[(u,v)=>Math.abs(u+.1*Math.sin(5*v))<.3+.5*v-.25*Math.max(0,v-.8)+.06*wave(2*v,2),'Gas cloud'],
 'Sill':[(u,v)=>{const m=.86-.72*Math.max(0,(Math.abs(u)-.45)/.55)**1.4;return Math.abs(v-m)<.12*(1-.5*Math.abs(u))},'Intrusion'],
 'Lava flow':[(u,v)=>v>.15+.14*wave(u,1)&&v<.75+.13*wave(u,7)&&Math.abs(u)<.97,'Basalt'],
 'Block':[()=>true,'Limestone']
};
function body(p){
 put(stroke);const a=drag.at,x0=Math.min(a.x,p.x),x1=Math.max(a.x,p.x),z0=Math.min(a.z,p.z),z1=Math.max(a.z,p.z),w=(x1-x0)/2||1,h=z1-z0||1,cx=(x0+x1)/2,f=shapes[$('eeShape').value][0];
 fill(x0,x1,z0,z1,(x,z,s)=>{const u=(x-cx)/w/s,v=1-(z1-z)/h/(.4+.6*s);return Math.abs(u)<=1&&v>=0&&v<=1&&f(u,v)});
}
function area(){
 const q=drag.path;if(q.length<3)return;let x0=1/0,x1=-1/0,z0=1/0,z1=-1/0,cx=0,cz=0;for(const p of q){x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);z0=Math.min(z0,p.z);z1=Math.max(z1,p.z);cx+=p.x/q.length;cz+=p.z/q.length}
 fill(x0,x1,z0,z1,(x,z,s)=>{const X=cx+(x-cx)/s,Z=cz+(z-cz)/s;let odd=false;for(let i=0,j=q.length-1;i<q.length;j=i++){const a=q[i],b=q[j];if((a.z>Z)!==(b.z>Z)&&X<(b.x-a.x)*(Z-a.z)/(b.z-a.z)+a.x)odd=!odd}return odd});
}
// The connected rock around the click, up to its contact.
function flood(p){
 const {nx,ny,nz}=g,i=Math.round(p.x/g.dx),j=Math.min(nz-1,Math.floor(p.z/g.dz)),k0=(line*nx+i)*nz+j,v0=g.values[k0],rock=g.rocks[k0],t=Number($('eeAlike').value)/100,low=$('eeContact').checked?j:nz-1,far=reach(),seen=new Uint8Array(nx*ny*nz),stack=[k0];if(wet(k0)){say('That is water. Click a rock.',true);return}seen[k0]=1;let count=0;
 const named=rock!==E.rocks.indexOf('Unnamed rock'),fits=k=>!seen[k]&&(k%nz)<=low&&(named?g.rocks[k]===rock&&Math.abs(g.values[k]/v0-1)<.06+4*t:Math.abs(g.values[k]/v0-1)<t),list=[];
 while(stack.length){const k=stack.pop();list.push(k);if(++count>4e7)break;const J=k%nz,c=(k-J)/nz,x=c%nx,y=(c-x)/nx,go=q=>{if(fits(q)){seen[q]=1;stack.push(q)}};if(J)go(k-1);if(J<nz-1)go(k+1);if(x)go(k-nz);if(x<nx-1)go(k+nz);if(y&&Math.abs(y-1-line)*g.dy<=far)go(k-nx*nz);if(y<ny-1&&Math.abs(y+1-line)*g.dy<=far)go(k+nx*nz)}
 for(const k of list){const c=Math.floor(k/nz);touch(c);set(k,(k%nz+.5)*g.dz,c)}
 say(list.length>.4*seen.length?'The filling covers much of the model. Make the likeness stricter if that is too much.':'Filled '+(g.ny>1?(list.length*g.dx*g.dy*g.dz/1e9).toFixed(3)+' km³':(list.length*g.dx*g.dz/1e6).toFixed(3)+' km²')+'.');
}

/* Drawing */
const place=(cv,e)=>{const u=(e.offsetX-L)/(cv.clientWidth-L-R),v=(e.offsetY-T)/(cv.clientHeight-T-B);return {x:clamp(u,0,1)*(g.nx-1)*g.dx,z:clamp(v,0,.99999)*g.nz*g.dz,in:u>=0&&u<=1&&v>=0&&v<=1}};
const one=q=>{const o=line*g.nx*g.nz,n=g.nx*g.nz,s={nx:g.nx,nz:g.nz,dz:g.dz};for(const k of ['values','vsValues','rhoValues','rocks'])s[k]=q[k].subarray(o,o+n);return s};
function section(q){
 // Reflection coefficients in two-way time with a Ricker pulse.
 const s=one(q),{nx,nz}=s,f=clamp(Number($('eeFreq').value)||20,3,120),dt=clamp(.12/f,.001,.006),half=Math.ceil(1.45/(f*dt)),pulse=Float32Array.from({length:2*half*8+1},(_,i)=>{const t=(Math.PI*f*(i/8-half)*dt)**2;return (1-2*t)*Math.exp(-t)});
 let far=0;const times=new Float32Array(nx*nz);for(let i=0;i<nx;i++){let t=0;for(let j=0;j<nz;j++){t+=2*g.dz/s.values[i*nz+j];times[i*nz+j]=t}far=Math.max(far,t)}
 const m=Math.ceil(far/dt)+1,a=new Float32Array(nx*m);for(let i=0;i<nx;i++)for(let j=1;j<nz;j++){const k=i*nz+j,p=s.values[k]*s.rhoValues[k],o=s.values[k-1]*s.rhoValues[k-1],r=(p-o)/(p+o);if(Math.abs(r)<4e-4)continue;const at=times[k-1]/dt,b=Math.round(at),h=Math.round((b-at)*8);for(let q=-half+1;q<half;q++){const w=b+q;if(w>=0&&w<m)a[i*m+w]+=r*pulse[(q+half)*8+h]}}
 return {a,m,dt,times,nx};
}
const seismic=()=>{waves=section(g);if(!original||original.line!==line||original.f!==$('eeFreq').value){original=section(first);original.line=line;original.f=$('eeFreq').value;const n=original.a.length;let s=0;for(const v of original.a)s+=v*v;original.level=2.6*Math.sqrt(s/n)||1}};
function board(cv,w0,h0,yl,lx,lz,im,bar){
 const r=devicePixelRatio||1,W=cv.clientWidth,H=cv.clientHeight;if(W<80||H<60)return null;cv.width=W*r;cv.height=H*r;const k=cv.getContext('2d'),w=W-L-R,h=H-T-B;k.scale(r,r);
 const t=document.createElement('canvas');t.width=w0;t.height=h0;t.getContext('2d').putImageData(im,0,0);k.imageSmoothingEnabled=true;k.imageSmoothingQuality='high';k.drawImage(t,L,T,w,h);
 k.strokeStyle=css('--line2');k.strokeRect(L-.5,T-.5,w+1,h+1);k.fillStyle=css('--text');k.font='11.5px '+(css('--font')||'sans-serif');const nice=(v,n)=>{const p=10**Math.floor(Math.log10(v/n));return [1,2,5,10].find(q=>q*p>=v/n)*p},tx=nice(lx,8),tz=nice(lz,5),show=v=>String(+v.toFixed(3));
 k.textAlign='center';for(let x=0;x<=lx+1e-6;x+=tx)k.fillText(show(x),L+x/lx*w,T+h+14);k.fillText('Distance (km)',L+w/2,H-3);k.textAlign='right';k.textBaseline='middle';for(let z=0;z<=lz+1e-6;z+=tz)k.fillText(show(z),L-7,T+z/lz*h);k.save();k.translate(12,T+h/2);k.rotate(-Math.PI/2);k.textAlign='center';k.fillText(yl,0,0);k.restore();
 if(bar){k.textAlign='left';for(let j=0;j<h;j++){k.fillStyle='rgb('+velocityColor(1500+4000*(1-j/h)).slice(0,3)+')';k.fillRect(L+w+12,T+j,12,1.5)}k.fillStyle=css('--text');for(let i=0;i<=4;i++){const v=bar[0]+(bar[1]-bar[0])*i/4;k.fillText(bar[1]>10?Math.round(v):v.toFixed(2),L+w+28,T+h*(1-i/4)+(i===4?6:i?0:-5))}}
 return {k,w,h};
}
function drawEarth(){
 if(!g)return;const s=one(g),{im,lo,hi}=studioEarthLibrary.image(s,look),q=board($('eeView'),g.nx,g.nz,'Depth (km)',(g.nx-1)*g.dx/1000,g.nz*g.dz/1000,im,look==='Rocks'?null:[lo,hi]);if(!q)return;const {k,w,h}=q,X=x=>L+x/((g.nx-1)*g.dx)*w,Z=z=>T+z/(g.nz*g.dz)*h;
 k.save();k.beginPath();k.rect(L,T,w,h);k.clip();const ring=f=>{k.lineWidth=3;k.strokeStyle='#0009';f();k.stroke();k.lineWidth=1.3;k.strokeStyle='#fff';f();k.stroke()};
 if(drag?.path)ring(()=>{k.beginPath();drag.path.forEach(p=>k.lineTo(X(p.x),Z(p.z)));k.closePath()});
 else if(tool==='body'&&drag)ring(()=>{k.beginPath();k.rect(X(Math.min(drag.at.x,drag.now.x)),Z(Math.min(drag.at.z,drag.now.z)),Math.abs(X(drag.now.x)-X(drag.at.x)),Math.abs(Z(drag.now.z)-Z(drag.at.z)))});
 else if(hover&&['brush','push','smooth','restore'].includes(tool)){const c=tool==='push'&&drag?drag.at:hover;ring(()=>{k.beginPath();k.ellipse(X(c.x),Z(c.z),width()/2/((g.nx-1)*g.dx)*w,height()/2/(g.nz*g.dz)*h,0,0,7)})}
 else if(hover&&tool==='fill'&&$('eeContact').checked){k.setLineDash([6,4]);k.strokeStyle='#fff';k.beginPath();k.moveTo(L,Z(hover.z));k.lineTo(L+w,Z(hover.z));k.stroke()}
 k.restore();
}
function drawWaves(){
 if(!g)return;seismic();const n=Math.max(waves.m,original.m),im=new ImageData(g.nx,n),d=im.data,of=(q,i,j)=>j<q.m?q.a[i*q.m+j]:0;
 for(let i=0;i<g.nx;i++)for(let j=0;j<n;j++){const v=kind==='Before'?of(original,i,j):kind==='Change'?of(waves,i,j)-of(original,i,j):of(waves,i,j),c=studioEarthLibrary.shade(v/original.level),o=4*(j*g.nx+i);d[o]=c[0];d[o+1]=c[1];d[o+2]=c[2];d[o+3]=255}
 board($('eeWave'),g.nx,n,'Two-way time (s)',(g.nx-1)*g.dx/1000,(n-1)*waves.dt,im);
 let most=0;for(let i=0;i<g.nx;i++){const d=waves.times[(i+1)*g.nz-1]-original.times[(i+1)*g.nz-1];if(Math.abs(d)>Math.abs(most))most=d}$('eeShift').textContent=Math.abs(most)<5e-5?'':'Below the change, times are up to '+Math.abs(most*1000).toFixed(1)+' ms '+(most<0?'earlier':'later');
}
let slow=0,later=0;
function paint(all){cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{if(!box.open||!g)return;drawEarth();if(all===false)return;clearTimeout(later);const go=()=>{const t=performance.now();drawWaves();slow=performance.now()-t};if(!drag||slow<45)go();else later=setTimeout(go,90)})}
function sum(){
 if(!g){$('eeSum').textContent='';return}let cells=0;const n=g.values.length,step=n>2e7?7:1;for(let k=0;k<n;k+=step)if(g.values[k]!==first.values[k]||g.rhoValues[k]!==first.rhoValues[k])cells+=step;
 $('eeSum').textContent=g.nx+(g.ny>1?' × '+g.ny:'')+' × '+g.nz+' cells of '+(+g.dx.toFixed(1))+(g.ny>1?' × '+(+g.dy.toFixed(1)):'')+' × '+g.dz+' m. '+(cells?'Changed: '+(g.ny>1?(cells*g.dx*g.dy*g.dz/1e9).toPrecision(3)+' km³':(cells*g.dx*g.dz/1e6).toPrecision(3)+' km²')+'.':'Nothing changed yet.');
}

/* Controls */
const tools={brush:['Brush','Hold the button and draw. The rock gets the velocity and density of its depth.'],area:['Outline','Draw around an area. It is filled when you let go.'],body:['Body','Drag a box. The body fills it.'],fill:['Fill a bed','Click a bed. The connected rock changes, for example a sand to gas above a flat contact.'],push:['Push beds','Drag. The beds around the pointer follow and stay sharp.'],smooth:['Smooth','Draw over an edge to blend the rocks.'],restore:['Bring back','Draw where the first earth should return.']};
function controls(){
 for(const b of $('eeTools').children)b.setAttribute('aria-pressed',String(b.dataset.tool===tool));$('eeHint').textContent=tools[tool][1];const rock=$('eeRock').value,paints=['brush','area','body','fill'].includes(tool),round=['brush','push','smooth','restore'].includes(tool);
 $('eeRockBox').hidden=!paints;$('eeSpeedRow').hidden=rock!=='%';$('eeOwnRow').hidden=rock!=='own';$('eeShapeRow').hidden=tool!=='body';$('eeSizeRow').hidden=$('eeFlatRow').hidden=!round;$('eeAlikeRow').hidden=$('eeContactRow').hidden=tool!=='fill';$('eeOnlyRow').hidden=!['brush','area','body'].includes(tool);
 $('eeSpeedAt').textContent=($('eeSpeed').value>0?'+':'')+$('eeSpeed').value+' %';$('eeAlikeAt').textContent='within '+$('eeAlike').value+' %';if(g){$('eeSizeAt').textContent=Math.round(width())+' m';$('eeFlatAt').textContent=Math.round(height())+' m'}reachWords();
}
function reachWords(){$('eeReachRow').hidden=$('eeLineRow').hidden=!(g?.ny>1);if(g)$('eeReachAt').textContent=reach()<g.dy?'This line':Math.round(reach())+' m'}
function buttons(){for(const i of ['eeUse','eeShoot'])$(i).disabled=!g||working||!dirty&&!!source?.importGrid;$('eeUndo').disabled=!undo.length||working;$('eeRedo').disabled=!redo.length||working;$('eeFresh').disabled=!undo.length||working;$('eePresent').disabled=working}
for(const k in tools){const b=document.createElement('button');b.type='button';b.textContent=tools[k][0];b.dataset.tool=k;b.onclick=()=>{tool=k;if(k==='body')$('eeRock').value=shapes[$('eeShape').value][1];else if(k==='fill')$('eeRock').value='Gas sand';controls();paint(false)};$('eeTools').append(b)}
$('eeRock').append(...E.rocks.slice(0,-1).filter(n=>n!=='Weathered layer').map(n=>new Option(n,n)),new Option('A faster or slower rock','%'),new Option('My own velocity','own'));$('eeRock').value='Gas sand';
$('eeShape').append(...Object.keys(shapes).map(n=>new Option(n,n)));$('eeShape').onchange=()=>{$('eeRock').value=shapes[$('eeShape').value][1];controls()};
const row=(host,list,get,put)=>{for(const n of list){const b=document.createElement('button');b.type='button';b.textContent=n;b.setAttribute('aria-pressed',String(n===get()));b.onclick=()=>{put(n);for(const o of host.children)o.setAttribute('aria-pressed',String(o===b));paint()};host.append(b)}};
row($('eeLooks'),['Vp','Vs','Density','Rocks'],()=>look,v=>{look=v});row($('eeKinds'),['Seismic','Before','Change'],()=>kind,v=>{kind=v});
$('eeSide').addEventListener('input',()=>{controls();paint(false)});$('eeSide').addEventListener('change',()=>{controls();paint(false)});$('eeFreq').onchange=()=>paint();$('eeLine').oninput=()=>{line=Number($('eeLine').value);paint()};
const view=$('eeView');
view.addEventListener('pointerdown',e=>{if(e.button||!g||working)return;const p=place(view,e);if(!p.in)return;e.preventDefault();view.setPointerCapture(e.pointerId);begin();drag={at:p,now:p};
 if(tool!=='restore'&&tool!=='fill'&&$('eeOnly').checked&&['brush','area','body'].includes(tool)){const k=(line*g.nx+Math.round(p.x/g.dx))*g.nz+Math.min(g.nz-1,Math.floor(p.z/g.dz));drag.only={rock:g.rocks[k],v:g.values[k]}}
 if(tool==='fill'){flood(p);drag=null;end();return}if(tool==='area')drag.path=[p];else if(['brush','smooth','restore'].includes(tool))dab(p);paint()});
view.addEventListener('pointermove',e=>{if(!g)return;const p=place(view,e);hover=p.in||drag?p:null;if(drag){drag.now=p;if(drag.path)drag.path.push(p);else if(tool==='body')body(p);else if(tool==='push')push(p);else dab(p);paint(drag.path?false:undefined)}else paint(false);
 if(!p.in){$('eeRead').textContent='';return}const k=(line*g.nx+Math.round(p.x/g.dx))*g.nz+Math.min(g.nz-1,Math.floor(p.z/g.dz)),n=E.rocks[g.rocks[k]];$('eeRead').textContent=(n==='Unnamed rock'?'':n+', ')+Math.round(p.z)+' m deep: Vp '+Math.round(g.values[k])+', Vs '+Math.round(g.vsValues[k])+' m/s, density '+g.rhoValues[k].toFixed(2)});
view.addEventListener('pointerup',()=>{if(!drag)return;if(drag.path)area();else if(tool==='body'&&drag.now===drag.at)say('Drag a box for the body.');drag=null;end();paint()});
view.addEventListener('pointercancel',()=>{if(!drag)return;put(stroke);stroke=drag=null;paint()});view.addEventListener('pointerleave',()=>{hover=null;$('eeRead').textContent='';if(!drag)paint(false)});
box.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&['z','y'].includes(e.key.toLowerCase())&&!e.target.matches('input[type=number]')){e.preventDefault();e.stopPropagation();e.key.toLowerCase()==='y'||e.shiftKey?back(redo,undo):back(undo,redo)}else if(e.key==='Escape'&&drag){e.preventDefault();e.stopPropagation();put(stroke);stroke=drag=null;paint()}else if(e.target.matches('input,select'))e.stopPropagation()},true);

/* Out */
const idle=async()=>{for(let i=0;i<4000&&(busy||liveDirty||!D);i++)await rest(50)};
async function use(shoot){
 if(!g||working)return;if(busy||largeProcessing)return say('Wait until the present calculation is ready.',true);working=true;buttons();
 try{
  say('Making the seismic…');const out={name:g.name.replace(/, edited$/,'')+', edited',nx:g.nx,ny:g.ny,nz:g.nz,dx:g.dx,dy:g.dy,dz:g.dz,rho:g.rho,units:'m/s',size:g.values.byteLength};for(const k of arrays(g))out[k]=g[k].slice();
  if(crypto.subtle)out.sha256=[...new Uint8Array(await crypto.subtle.digest('SHA-256',out.values))].map(b=>b.toString(16).padStart(2,'0')).join('');
  if(regionalWorkspaceActive){$('chooseInspired').click();await rest(200);await idle()}
  studioUseGrid(out);await rest(50);if(!$('liveUpdate').checked)$('run').click();await idle();if(D?.c.importGrid!==out)throw Error($('status').textContent||'The model was not built.');source=D.c;g.name=out.name;dirty=false;say('');box.close();$('status').textContent=out.name+' is in use. Save as keeps it in the project file.';if(shoot)studioWaves.open();
 }catch(e){say(e.message,true)}finally{working=false;buttons()}
}
$('eeUse').onclick=()=>use(false);$('eeShoot').onclick=()=>use(true);$('eeClose').onclick=()=>box.close();$('eePresent').onclick=()=>load();
new ResizeObserver(()=>paint()).observe(view);
async function open(){if(!box.open)box.showModal();controls();buttons();if(!g||!dirty&&source!==D?.c)await load();sum();controls();paint()}
return {open,take,use,get grid(){return g},get steps(){return undo.length}};
})();
window.studioEarthEdit=studioEarthEdit;

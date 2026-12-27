// Window for 3D acoustic shots and zero-offset volumes on the generated model.
const studioWaveVolume=(()=>{
'use strict';
const box=$('waveVolume'),HOME={az:.6,el:.5,zoom:1},FRAMES=60;
let job=0,workers=[],scan=null,result=null,live=null,timer=0,rate=80,seen=null,view={...HOME},line={x:0,y:0},palette='',fields={},boxes={},recording=false;
const say=(t,bad)=>{$('w3Status').textContent=t;$('w3Status').classList.toggle('rsBad',!!bad)},fmt=(v,d=3)=>String(Number(v.toPrecision(d))),clip=(v,a,b)=>Math.max(a,Math.min(b,v)),running=()=>!$('w3Stop').hidden;
const n=id=>{const e=$(id);if(!e.value||!e.checkValidity())throw Error('Check '+e.labels[0].firstChild.textContent.trim().replace(/ \(.*/,'').toLowerCase()+'.');return Number(e.value)};
const extent=c=>({width:(c.nx-1)*c.dx,length:c.ny>1?(c.ny-1)*c.dy:0,depth:c.importGrid?(c.importGrid.nz-1)*c.importGrid.dz:c.maxDepth});
const column=(c,x,y)=>{const i=clip(x/c.dx,0,c.nx-1),j=c.ny>1?clip(y/c.dy,0,c.ny-1):0;return c.importGrid?{x:i,y:j}:earthColumn(c,i,j)};
// Velocity range and mean time to the base, from a coarse scan.
function range(c){
 if(scan?.c===c)return scan;const {width,length,depth}=extent(c),mx=Math.min(c.nx,24),my=Math.min(c.ny,16);let vmin=Infinity,vmax=0,slow=0,count=0;
 for(let i=0;i<mx;i++)for(let j=0;j<my;j++){const col=column(c,i*width/Math.max(1,mx-1),j*length/Math.max(1,my-1));for(let k=0;k<200;k++){const v=earthMaterial(c,col,(k+.5)*depth/200)[0];vmin=Math.min(vmin,v);vmax=Math.max(vmax,v);slow+=1/v;count++}}
 return scan={c,vmin,vmax,slow:slow/count};
}
function settings(){
 if(!D||busy||liveDirty)throw Error('Generate an up-to-date model first.');const c=D.c;if(anisotropic(c))throw Error('3D waves are isotropic. Turn anisotropy off first.');if(c.nx<2)throw Error('The survey needs at least two traces along X.');
 const e=extent(c),{vmin,vmax}=range(c),zero=$('w3Mode').value==='zero',flat=c.ny<2,k=zero?.5:1,x0=n('w3X0'),x1=n('w3X1'),width=x1-x0,y0=flat?0:n('w3Y0'),length=flat?n('w3Width'):n('w3Y1')-y0,depth=n('w3Depth');
 if(!(width>0&&x1<=e.width+1e-6))throw Error('X must run from 0 to '+fmt(e.width,6)+' m.');if(!flat&&!(length>0&&y0+length<=e.length+1e-6))throw Error('Y must run from 0 to '+fmt(e.length,6)+' m.');if(depth>e.depth+1e-6)throw Error('The model ends at '+fmt(e.depth,6)+' m depth.');
 const dy=flat?Math.min(c.dx,length/16):c.dy,s={c,zero,flat,x0,y0,depth,free:!zero&&$('w3Free').checked,freq:n('w3Freq')};
 s.plan=volumePlan({width,length,depth,dx:c.dx,dy,vmin:vmin*k*.99,vmax:vmax*k*1.05,freq:s.freq,record:n('w3Record'),sample:Number(val('w3Sample')),accuracy:val('w3Accuracy'),free:s.free,threads:cpuCount()});
 const p=s.plan,low=s.free?1:0,node=(v,h,m,what)=>{const i=Math.round(v/h);if(i<0||i>=m)throw Error(what+' lies outside the model area.');return i};
 s.shot=zero?null:{x:node(n('w3X')-x0,p.hx,p.nx,'The shot'),y:node(n('w3Y')-y0,p.hy,p.ny,'The shot'),z:Math.max(low,node(n('w3SZ'),p.hz,p.nz,'The shot'))};s.receiverZ=zero?0:Math.max(low,node(n('w3RZ'),p.hz,p.nz,'The receivers'));
 const gx=Math.max(1,Math.round(n('w3GX')/p.hx)),gy=Math.max(1,Math.round(n('w3GY')/p.hy)),ox=s.shot?s.shot.x%gx:0,oy=s.shot?s.shot.y%gy:0;s.rx=[];s.ry=[];for(let i=ox;i<p.nx;i+=gx)s.rx.push(i);for(let j=oy;j<p.ny;j+=gy)s.ry.push(j);
 const traces=s.rx.length*s.ry.length;if(traces>60000)throw Error(traces+' traces are too many. Use a wider trace spacing (limit 60000).');
 s.slices=s.shot?{x:s.shot.x,y:s.shot.y,z:p.nz>>1}:{x:p.nx>>1,y:p.ny>>1,z:p.nz>>1};s.bytes=p.bytes+traces*p.ns*8+FRAMES*4*3*65536;return s;
}
const seconds=p=>p.work/(rate*1e6*p.slabs)+p.nx*p.ny*p.nz*1.2e-6;
function describe(){
 const c=D?.c;$('w3Shot').hidden=$('w3Mode').value==='zero';$('w3WidthRow').hidden=!c||c.ny>1;for(const e of box.querySelectorAll('.w3Line'))e.hidden=!!c&&c.ny<2;if(running())return;
 try{const s=settings(),p=s.plan,t=seconds(p);$('w3Plan').textContent=p.nx+' × '+p.ny+' × '+p.nz+' nodes of '+[p.hx,p.hy,p.hz].map(v=>fmt(v)).join(' × ')+' m, '+fmt(p.cells/1e6)+' million cells with edges, '+p.nt+' steps, '+s.rx.length*s.ry.length+' traces. About '+(t<90?Math.max(1,Math.round(t))+' s':Math.round(t/60)+' min')+' on '+p.slabs+' threads.';$('w3Run').disabled=false;if($('w3Status').classList.contains('rsBad'))say('')}
 catch(e){$('w3Plan').textContent='';$('w3Run').disabled=true;say(e.message,true)}
}
// Values that suit the model and finish in well under a minute on this computer.
function reset(){
 const c=D.c,e=extent(c),{vmin,slow}=range(c),put=(id,v)=>{$(id).value=v},round=(v,d)=>Math.round(v/d)*d,flat=c.ny<2,across=flat?Math.min(800,e.width/2):e.length;
 const deep=Math.min(e.depth,5000);put('w3Depth',fmt(deep,6));put('w3Record',clip(Math.ceil(2.3*slow*deep*10)/10,.5,6));put('w3Sample',4);
 const place=(f,freq)=>{const w=round(Math.max(8*c.dx,e.width*f),c.dx),l=flat?across:round(Math.max(8*c.dy,across*f),c.dy),x0=Math.max(0,round((e.width-w)/2,c.dx)),y0=flat?0:Math.max(0,round((e.length-l)/2,c.dy));put('w3X0',x0);put('w3X1',Math.min(e.width,x0+w));put('w3Y0',y0);put('w3Y1',flat?0:Math.min(e.length,y0+l));put('w3Width',Math.round(l));put('w3X',round(x0+w/2,c.dx));put('w3Y',flat?Math.round(l/2):round(y0+l/2,c.dy));put('w3Freq',freq);const g=Math.max(c.dx,w/100);put('w3GX',fmt(g,4));put('w3GY',fmt(Math.max(flat?c.dx:c.dy,l/100),4))};
 let done=false;// The widest area that allows a useful frequency.
 for(const [f,list] of [[1,[25,20,15,12,10]],[.7,[15,12,10]],[1,[8]],[.5,[10,8]],[.7,[8]],[1,[6]],[.5,[6]],[.35,[8,6]],[.2,[8,6,5]],[.1,[8,6,5]],[.05,[8,5]],[.02,[8,5,3]]]){for(const q of list)try{place(f,q);if(seconds(settings().plan)<40){done=true;break}}catch{}if(done)break}
 if(!done)place(1,8);
}
/* Model on the grid. Every node takes the average over its cell where the two ends of the cell differ. */
async function build(s,stopped){
 const {c,plan:p}=s,threads=cpuCount(),run=++enginePool.run,rows=s.flat?1:p.ny,plane=p.ny*p.nz,vp=new Float32Array(p.nx*plane),rho=new Float32Array(vp.length),block=Math.max(1,Math.ceil(p.nx/threads/6));let done=0;
 const watch=setInterval(()=>{if(stopped())enginePool.fail(Error(engineCancelled))},60);
 try{
  enginePool.start(threads);await Promise.all(Array.from({length:Math.ceil(p.nx/block)},async(_,k)=>{
   const from=k*block,to=Math.min(p.nx,from+block),q=await enginePool.call('grid',{c,p:{nz:p.nz,hx:p.hx,hy:p.hy,hz:p.hz,x0:s.x0,y0:s.y0,rows,depth:s.depth},from,to},k,()=>{},run);
   for(const [all,part] of [[vp,q.vp],[rho,q.rho]])if(rows===p.ny)all.set(part,from*plane);else for(let i=from;i<to;i++){const a=part.subarray((i-from)*p.nz,(i-from+1)*p.nz);for(let j=0;j<p.ny;j++)all.set(a,(i*p.ny+j)*p.nz)}
   done+=to-from;if(!stopped()){$('w3Progress').value=.1*done/p.nx;say('Building the 3D model…')}
  }));
 }finally{clearInterval(watch)}
 return {vp,rho};
}
// Velocity on the three planes, thinned like the film.
function planes(s,vp){
 const p=s.plan,thin=m=>Math.max(1,Math.ceil(m/256)),[ax,ay,az]=[thin(p.nx),thin(p.ny),thin(p.nz)],mx=Math.ceil(p.nx/ax),my=Math.ceil(p.ny/ay),mz=Math.ceil(p.nz/az),at=(i,j,k)=>vp[(i*p.ny+j)*p.nz+k],{x,y,z}=s.slices,make=(a,b,f)=>{const q=new Float32Array(a*b);for(let i=0;i<a;i++)for(let j=0;j<b;j++)q[i*b+j]=f(i,j);return q};
 return {mx,my,mz,xz:make(mx,mz,(i,k)=>at(i*ax,y,k*az)),yz:make(my,mz,(j,k)=>at(x,j*ay,k*az)),xy:make(mx,my,(i,j)=>at(i*ax,j*ay,z))};
}
async function go(){
 let s;try{s=settings();studioCheckAllocation(s.bytes,'3D wave modelling')}catch(e){say(e.message,true);return}
 play(false);const id=++job,d=D,stopped=()=>id!==job||busy||D!==d,p=s.plan,started=performance.now();$('w3Fields').disabled=true;$('w3Run').hidden=true;$('w3Stop').hidden=$('w3Progress').hidden=false;$('w3Progress').value=0;let url='';
 try{
  const model=await build(s,stopped);if(stopped())throw Error(engineCancelled);
  let top=0,low=Infinity;for(const v of model.vp){if(v>top)top=v;if(v<low)low=v}if(!(low>0))throw Error('The model holds an invalid velocity.');p.vmax=top*(s.zero?.5:1);if(p.vmax*p.dt*1.2863*Math.hypot(1/p.hx,1/p.hy,1/p.hz)>=.99)throw Error('The fastest layer was missed by the plan. Choose a higher accuracy.');
  const base=planes(s,model.vp),plane=p.ny*p.nz,edge=volumeLimits.edge,receivers=s.rx.flatMap(i=>s.ry.map(j=>[i,j])),traces=new Float32Array(receivers.length*p.ns);
  live={s,base,frames:[],parts:new Map()};result=null;fields={};line={x:s.shot?s.rx.indexOf(s.shot.x):s.rx.length>>1,y:s.shot?s.ry.indexOf(s.shot.y):s.ry.length>>1};buttons();draw();
  url=URL.createObjectURL(new Blob([volumeWorkerSource()],{type:'text/javascript'}));const links=Array.from({length:p.slabs-1},()=>new MessageChannel()),part=new Float64Array(p.slabs),begun=performance.now();
  await Promise.all(Array.from({length:p.slabs},(_,k)=>new Promise((ok,no)=>{
   const w=new Worker(url);workers.push(w);w.onerror=e=>no(Error(e.message||'The 3D run failed.'));
   w.onmessage=({data:m})=>{
    if(stopped()){no(Error(engineCancelled));return}if(m.error){no(Error(m.error));return}
    if(m.progress!==undefined){part[k]=m.progress;if(k)return;const f=Math.min(...part),left=(performance.now()-begun)/1000*(1/Math.max(f,.01)-1);$('w3Progress').value=.1+.9*f;say('Propagating waves '+Math.round(100*f)+' %'+(f>.1&&left>2?', about '+Math.round(left)+' s left':''));return}
    if(m.frame!==undefined){film(m);return}
    m.done.ids.forEach((r,i)=>traces.set(m.done.traces.subarray(i*p.ns,(i+1)*p.ns),r*p.ns));w.terminate();ok();
   };
   const clamp=v=>clip(v,0,p.nx-1),a=clamp(p.cuts[k]-volumeLimits.halo-edge-1),b=clamp(p.cuts[k+1]-edge+volumeLimits.halo)+1,own=x=>x.slice(a*plane,b*plane),m={vp:own(model.vp),rho:own(model.rho),first:a},q={left:links[k-1]?.port2||null,right:links[k]?.port1||null};
   w.postMessage({plan:p,part:k,model:m,options:{shot:s.shot,receivers,receiverZ:s.receiverZ,frames:FRAMES,slices:s.slices},links:q},[m.vp.buffer,m.rho.buffer,...Object.values(q).filter(Boolean)]);
  })));
  if(stopped())throw Error(engineCancelled);rate=clip(p.work/(performance.now()-begun)/1000/p.slabs,5,2000);result={...live,traces};scale();finish();say((s.zero?'Zero-offset volume':'3D shot')+' with '+receivers.length+' traces in '+fmt((performance.now()-started)/1000)+' s.');
 }catch(e){if(id===job){finish();if(!result)live=live?.frames.length?live:null;say(e.message===engineCancelled?'Stopped, because the model changed.':e.message,e.message!==engineCancelled)}}
 finally{if(url)URL.revokeObjectURL(url)}
}
function finish(){job++;workers.forEach(w=>w.terminate());workers=[];$('w3Fields').disabled=false;$('w3Run').hidden=false;$('w3Stop').hidden=$('w3Progress').hidden=true;buttons();const t=$('w3Status').textContent;describe();if(!$('w3Status').classList.contains('rsBad'))say(t);draw()}
function stop(){if(!running())return;finish();say('Stopped.')}
// Joins the parts of a film frame. The newest one is shown while the run goes on.
function film(m){
 const {base:b,parts,frames}=live;let q=parts.get(m.frame);if(!q)parts.set(m.frame,q={time:m.time,xz:new Float32Array(b.mx*b.mz),xy:new Float32Array(b.mx*b.my),yz:null,got:0});q.xz.set(m.xz,m.from*b.mz);q.xy.set(m.xy,m.from*b.my);if(m.yz)q.yz=m.yz;
 if(++q.got===live.s.plan.slabs){parts.delete(m.frame);q.peak=peak([q.xz,q.xy,q.yz]);frames[m.frame]=q;$('w3Frame').max=frames.length-1;$('w3Frame').value=m.frame;cube();buttons()}
}
function peak(list){const a=[];for(const q of list){const step=Math.max(1,Math.floor(q.length/4000));for(let i=0;i<q.length;i+=step)if(q[i])a.push(Math.abs(q[i]))}if(!a.length)return 1;a.sort((x,y)=>x-y);return a[Math.floor(a.length*.985)]||a.at(-1)||1}
function buttons(){$('w3Play').disabled=$('w3Frame').disabled=!live?.frames.length;$('w3Segy').disabled=!result;$('w3Png').disabled=!live?.frames.length;$('w3Movie').disabled=!live?.frames.length||running()||recording||!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream}
function draw(){if(!box.open)return;cube();records()}

/* Three planes in space, drawn from back to front */
function paint(name,rows,cols,wave,level){
 const b=live.base,key=name+'Canvas',cv=live[key]||(live[key]=Object.assign(document.createElement('canvas'),{width:rows,height:cols})),g=cv.getContext('2d'),im=g.createImageData(rows,cols),v=b[name],earth=$('w3Earth').checked;
 let lo=Infinity,hi=0;for(const q of [b.xz,b.yz,b.xy])for(let i=0;i<q.length;i+=7){if(q[i]<lo)lo=q[i];if(q[i]>hi)hi=q[i]}const span=Math.max(1,hi-lo),shade=name==='xz'?1:name==='yz'?.92:.97;
 for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
  const o=i*cols+j,k=4*(j*rows+i),u=earth?(v[o]-lo)/span:.15,w=wave?wave[o]*level:0,a=Math.min(1,Math.abs(w))**.8;
  // Pale sand to slate for velocity, red and blue for pressure.
  const base=[242-132*u,236-108*u,220-72*u],top=w>0?[196,30,38]:[24,74,176];for(let c=0;c<3;c++)im.data[k+c]=shade*(base[c]*(1-a)+top[c]*a);im.data[k+3]=255;
 }
 g.putImageData(im,0,0);return cv;
}
function cube(target){
 const cv=target||$('w3Cube'),{ctx:g,w:W,h:H}=studioPlotCanvas(cv),css=getComputedStyle(document.documentElement),v=k=>css.getPropertyValue(k).trim(),font=v('--font');g.clearRect(0,0,W,H);
 if(!live){g.fillStyle=v('--muted');g.textAlign='center';g.font='13px '+font;g.fillText(D?'Press Run to send a wave through the 3D model.':'Generate a model first.',W/2,H/2);$('w3Time').textContent='';return}
 const {s,base:b,frames}=live,p=s.plan,f=frames[Number($('w3Frame').value)],lx=(p.nx-1)*p.hx,ly=(p.ny-1)*p.hy,lz=(p.nz-1)*p.hz,ca=Math.cos(view.az),sa=Math.sin(view.az),ce=Math.cos(view.el),se=Math.sin(view.el);
 // x to the right, y into the picture, z down, seen from above.
 const vec=(x,y,z)=>[x*ca-y*sa,z*ce-(x*sa+y*ca)*se],corners=[0,lx].flatMap(x=>[0,ly].flatMap(y=>[0,lz].map(z=>[x,y,z]))),shown=corners.map(q=>vec(...q)),lim=[0,1].map(i=>[Math.min(...shown.map(q=>q[i])),Math.max(...shown.map(q=>q[i]))]),k=Math.min((W-170)/(lim[0][1]-lim[0][0]),(H-64)/(lim[1][1]-lim[1][0]))*view.zoom,cx=W/2-k*(lim[0][0]+lim[0][1])/2,cy=H/2-k*(lim[1][0]+lim[1][1])/2,at=(x,y,z)=>{const q=vec(x,y,z);return [cx+k*q[0],cy+k*q[1]]};
 const level=f?10**(num('w3Gain')/20)/f.peak/1.6:0,images={xz:paint('xz',b.mx,b.mz,f?.xz,level),yz:paint('yz',b.my,b.mz,f?.yz,level),xy:paint('xy',b.mx,b.my,f?.xy,level)},X=s.slices.x*p.hx,Y=s.slices.y*p.hy,Z=s.slices.z*p.hz;
 // Part of a plane. u runs along the image, v down it.
 const quad=(image,origin,du,dv,nu,nv,u0,u1,v0,v1)=>{if(u1-u0<1e-9||v1-v0<1e-9)return;const o=at(...origin),a=vec(...du),c=vec(...dv);g.save();g.transform(k*a[0]/nu,k*a[1]/nu,k*c[0]/nv,k*c[1]/nv,o[0],o[1]);g.imageSmoothingQuality='high';g.drawImage(image,u0*nu,v0*nv,(u1-u0)*nu,(v1-v0)*nv,u0*nu,v0*nv,(u1-u0)*nu,(v1-v0)*nv);g.restore()};
 const xz=()=>quad(images.xz,[0,Y,0],[lx,0,0],[0,0,lz],b.mx,b.mz,0,1,0,1),yz=(a,c)=>quad(images.yz,[X,0,0],[0,ly,0],[0,0,lz],b.my,b.mz,a,c,0,1),xy=(a,c,d,e)=>quad(images.xy,[0,0,Z],[lx,0,0],[0,ly,0],b.mx,b.my,a,c,d,e);
 const fy=ca>0,fx=sa>0,x=X/lx,y=Y/ly,left=[0,x],right=[x,1],near=[0,y],back=[y,1],sidesX=fx?[right,left]:[left,right],half=r=>{xy(...sidesX[0],...r);yz(...r);xy(...sidesX[1],...r)};
 const edge=(a,c)=>{const q=at(...a),r=at(...c);g.beginPath();g.moveTo(...q);g.lineTo(...r);g.stroke()},edges=front=>{g.strokeStyle=v(front?'--text':'--muted');g.globalAlpha=front?.75:.4;g.lineWidth=1;const bx=fx?lx:0,by=fy?ly:0,ox=lx-bx,oy=ly-by;
  if(front){edge([ox,oy,0],[ox,oy,lz]);edge([0,oy,0],[lx,oy,0]);edge([ox,0,0],[ox,ly,0])}else{edge([bx,by,0],[bx,by,lz]);edge([0,by,lz],[lx,by,lz]);edge([bx,0,lz],[bx,ly,lz]);edge([bx,oy,0],[bx,oy,lz]);edge([ox,by,0],[ox,by,lz]);edge([0,oy,lz],[lx,oy,lz]);edge([ox,0,lz],[ox,ly,lz]);edge([0,by,0],[lx,by,0]);edge([bx,0,0],[bx,ly,0])}g.globalAlpha=1};
 edges(false);half(fy?back:near);xz();half(fy?near:back);edges(true);
 if(s.shot){const [a,c]=at(X,Y,s.shot.z*p.hz);g.beginPath();for(let i=0;i<10;i++){const r=i%2?3:7,t=-Math.PI/2+i*Math.PI/5;g.lineTo(a+r*Math.cos(t),c+r*Math.sin(t))}g.closePath();g.fillStyle='#ffd23f';g.strokeStyle='#222';g.lineWidth=1.2;g.fill();g.stroke()}
 // Names and ends of the axes on the near edges.
 g.fillStyle=v('--text');g.font='12px '+font;const ox=fx?0:lx,oy=fy?0:ly,mid=at(lx/2,ly/2,lz/2),label=(q,text)=>{const d=[q[0]-mid[0],q[1]-mid[1]],r=Math.hypot(...d)||1,a=q[0]+14*d[0]/r,c=q[1]+14*d[1]/r+4;g.textAlign=d[0]>20?'left':d[0]<-20?'right':'center';g.fillText(text,a,c)},km=q=>fmt(q/1000,4);
 label(at(lx/2,oy,lz),'X '+km(s.x0)+'–'+km(s.x0+lx)+' km');label(at(ox,ly/2,lz),'Y '+km(s.y0)+'–'+km(s.y0+ly)+' km');{const e=[[ox,oy],[ox,ly-oy],[lx-ox,oy],[lx-ox,ly-oy]].reduce((a,q)=>at(...q,0)[0]>at(...a,0)[0]?q:a),q=at(...e,lz/2);label(q,'Depth');label([q[0],q[1]+15],Math.round(s.depth)+' m')}
 $('w3Time').textContent=f?Math.round(f.time)+' ms':'';
}
/* Record: two sections and a slice at the time of the film */
function scale(){const {traces,s}=result,ns=s.plan.ns,a=[],step=Math.max(1,Math.floor(traces.length/60000))|1,power=num('w3Power');for(let i=0;i<traces.length;i+=step){const q=Math.abs(traces[i])*((i%ns)*s.plan.sample/1000)**power;if(q)a.push(q)}a.sort((x,y)=>x-y);result.level=a[Math.floor(a.length*.98)]||1}
const slot=()=>{const {s,frames}=live,f=frames[Number($('w3Frame').value)];return f?clip(Math.round(f.time/s.plan.sample),0,s.plan.ns-1):0};
function records(){
 const css=getComputedStyle(document.documentElement),v=k=>css.getPropertyValue(k).trim();
 for(const id of ['w3InX','w3InY','w3Slice']){
  const {ctx:g,w:W0,h:H0}=studioPlotCanvas($(id));g.clearRect(0,0,W0,H0);g.font='11px '+v('--font');g.fillStyle=v('--muted');if(!result){if(id==='w3InY'){g.textAlign='center';g.fillText(running()?'The record appears when the run ends.':'The record appears here.',W0/2,H0/2)}continue}
  const {s,traces,level}=result,p=s.plan,ns=p.ns,ry=s.ry.length,rx=s.rx.length,power=num('w3Power'),slice=id==='w3Slice',alongX=id!=='w3InY',j=slot(),L=50,T=17,B=28,W=W0-L-10,H=H0-T-B,cols=alongX?rx:ry,rows=slice?ry:ns,amp=t=>(t*p.sample/1000)**power,get=slice?(i,q)=>traces[(i*ry+q)*ns+j]*amp(j):alongX?(i,t)=>traces[(i*ry+line.y)*ns+t]*amp(t):(i,t)=>traces[(line.x*ry+i)*ns+t]*amp(t);
  const {image,left,top}=studioRaster(g,L,T,W,H),rw=image.width,rh=image.height;fields[id]=studioField(fields[id],[traces,slice?j:alongX?line.y:line.x,power,rw,rh],()=>studioInterpolate(get,Array.from({length:rw},(_,i)=>clip((i+.5)*cols/rw-.5,0,cols-1)),Array.from({length:rh},(_,i)=>clip((i+.5)*rows/rh-.5,0,rows-1)),cols,rows));
  let own=level;if(slice){own=Math.max(peak([fields[id].data]),.02*level)}studioRecolor(image,fields[id].data,10**(num('w3Level')/20)/own/2*Number(val('polarity')),paletteLUT(palette||undefined));g.putImageData(image,left,top);boxes[id]={L,T,W,H,cols,rows};
  const X=i=>s.x0+s.rx[i]*p.hx,Y=i=>s.y0+s.ry[i]*p.hy,first=alongX?X(0):Y(0),last=alongX?X(rx-1):Y(ry-1),line2=(a,b,c,d)=>{g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke()};
  g.strokeStyle=v('--line2')||v('--line');g.strokeRect(L+.5,T+.5,W-1,H-1);g.fillStyle=v('--text');g.textAlign='left';g.font='600 12px '+v('--font');g.fillText(slice?'Time slice at '+Math.round(j*p.sample)+' ms':alongX?'Along X at Y '+fmt(Y(line.y)/1000,4)+' km':'Along Y at X '+fmt(X(line.x)/1000,4)+' km',L,12);
  g.font='11px '+v('--font');g.fillStyle=v('--muted');g.textAlign='center';for(const t of studioTicks(first/1000,last/1000,Math.max(2,W/80))){const x=L+(t*1000-first)/Math.max(1e-9,last-first)*W*(cols-1)/cols+W/cols/2;g.fillRect(x,T+H,1,4);g.fillText(t,x,T+H+14)}g.fillText(alongX?'X (km)':'Y (km)',L+W/2,T+H+25);
  g.textAlign='right';const a=slice?Y(0)/1000:0,b=slice?Y(ry-1)/1000:(ns-1)*p.sample;for(const t of studioTicks(a,b,Math.max(2,H/32))){const y=T+(t-a)/Math.max(1e-9,b-a)*H*(rows-1)/rows+H/rows/2;g.fillRect(L-4,y,4,1);g.fillText(t,L-7,y+4)}g.save();g.translate(11,T+H/2);g.rotate(-Math.PI/2);g.textAlign='center';g.fillText(slice?'Y (km)':s.zero?'TWT (ms)':'Time (ms)',0,0);g.restore();
  g.strokeStyle='#0009';g.setLineDash([5,4]);const cx=L+(line.x+.5)/rx*W;if(slice){line2(cx,T,cx,T+H);const y=T+(line.y+.5)/ry*H;line2(L,y,L+W,y)}else{const y=T+(j+.5)/ns*H,x=alongX?cx:L+(line.y+.5)/ry*W;line2(L,y,L+W,y);line2(x,T,x,T+H)}g.setLineDash([]);
 }
}
const point=(id,e)=>{const b=boxes[id];if(!result||!b)return null;const q=studioPlotPointer($(id),e),u=(q.x-b.L)/b.W,w=(q.y-b.T)/b.H;return u>=0&&u<1&&w>=0&&w<1?{i:Math.floor(u*b.cols),j:Math.floor(w*b.rows)}:null};
for(const id of ['w3InX','w3InY','w3Slice']){
 const cv=$(id),pick=e=>{const q=point(id,e);if(!q)return;if(id==='w3InX')line.x=q.i;else if(id==='w3InY')line.y=q.i;else line={x:q.i,y:q.j};records()};
 cv.addEventListener('pointerdown',e=>{if(e.button||!result)return;cv.setPointerCapture(e.pointerId);pick(e)});cv.addEventListener('pointermove',e=>{if(e.buttons&1)pick(e);const q=point(id,e);if(!q){$('w3Read').textContent='';return}const {s,traces}=result,p=s.plan,i=id==='w3InY'?line.x:q.i,j=id==='w3InX'?line.y:id==='w3InY'?q.i:q.j,t=id==='w3Slice'?slot():q.j,dx=s.shot?Math.hypot((s.rx[i]-s.shot.x)*p.hx,(s.ry[j]-s.shot.y)*p.hy):0;$('w3Read').textContent='X '+Math.round(s.x0+s.rx[i]*p.hx)+' m, Y '+Math.round(s.y0+s.ry[j]*p.hy)+' m'+(s.shot?', offset '+Math.round(dx)+' m':'')+', '+Math.round(t*p.sample)+' ms, amplitude '+traces[(i*s.ry.length+j)*p.ns+t].toPrecision(3)});
}
{const cv=$('w3Cube');let grab=null;cv.addEventListener('pointerdown',e=>{if(e.button||!live)return;grab={x:e.clientX,y:e.clientY,...view};cv.setPointerCapture(e.pointerId)});cv.addEventListener('pointermove',e=>{if(!grab)return;view.az=grab.az-(e.clientX-grab.x)*.008;view.el=clip(grab.el+(e.clientY-grab.y)*.006,.02,1.5);cube()});for(const t of ['pointerup','pointercancel'])cv.addEventListener(t,()=>{grab=null});cv.addEventListener('wheel',e=>{if(!live)return;e.preventDefault();view.zoom=clip(view.zoom*(e.deltaY<0?1.12:.89),.4,6);cube()},{passive:false});cv.addEventListener('dblclick',()=>$('w3Home').click())}
function play(on){clearInterval(timer);timer=0;$('w3Play').textContent=on?'Pause':'Play';if(on)timer=setInterval(()=>{const f=$('w3Frame');f.value=(Number(f.value)+1)%(Number(f.max)+1);draw()},90)}
// Records the picture while it plays once.
function movie(){
 const type=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));if(!type)return say('This browser cannot record WebM.',true);play(false);recording=true;buttons();
 const cv=document.createElement('canvas'),src=$('w3Cube'),g=cv.getContext('2d');cv.width=src.width&~1;cv.height=src.height&~1;const copy=()=>{g.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()||'#fff';g.fillRect(0,0,cv.width,cv.height);g.drawImage(src,0,0);g.fillStyle='#777';g.font='600 '+Math.round(cv.height/45)+'px sans-serif';g.fillText('SeisModel Studio   '+$('w3Time').textContent,14,cv.height-14)};
 const rec=new MediaRecorder(cv.captureStream(12),{mimeType:type,videoBitsPerSecond:8e6}),bits=[];rec.ondataavailable=e=>{if(e.data.size)bits.push(e.data)};rec.onstop=()=>{recording=false;buttons();if(bits.length){download('wavefield-3d.webm',bits,'video/webm');say('Movie saved.')}};
 let k=0;$('w3Frame').value=0;cube();copy();rec.start();say('Recording the movie…');const tick=setInterval(()=>{if(!box.open||running()){clearInterval(tick);bits.length=0;rec.ondataavailable=null;rec.stop();return}if(++k>=live.frames.length){clearInterval(tick);setTimeout(()=>rec.stop(),250);return}$('w3Frame').value=k;cube();copy()},1000/12);
}
function segy(){
 const {s,traces}=result,{c,plan:p}=s,ns=p.ns,at=(x,y)=>{const q=geom(c,x/c.dx,s.flat?(y-(p.ny-1)*p.hy/2)/(c.dy||1):y/c.dy,0);return [q.mx,q.my]},X=i=>s.x0+i*p.hx,Y=i=>s.y0+i*p.hy,out=[],shot=s.shot&&at(X(s.shot.x),Y(s.shot.y));
 s.ry.forEach((j,b)=>s.rx.forEach((i,a)=>{const [gx,gy]=at(X(i),Y(j)),k=a*s.ry.length+b;out.push({data:traces.subarray(k*ns,(k+1)*ns),ffid:1,channel:out.length+1,offset:s.shot?Math.hypot((i-s.shot.x)*p.hx,(j-s.shot.y)*p.hy):0,sx:s.shot?shot[0]:gx,sy:s.shot?shot[1]:gy,gx,gy,sourceDepth:s.shot?s.shot.z*p.hz:0,receiverDepth:s.receiverZ*p.hz,cdp:a+1,il:b+1})}));
 download(s.zero?'wave3d_zero_offset.sgy':'wave3d_shot.sgy',[waveSegy(out,ns,p.sample,[s.zero?'3D ZERO-OFFSET VOLUME, EXPLODING REFLECTORS, UNMIGRATED':'3D SHOT RECORD','SEISMODEL STUDIO '+document.querySelector('meta[name=version]').content,'3D VARIABLE-DENSITY ACOUSTIC FINITE DIFFERENCE, 8TH ORDER IN SPACE','RICKER '+s.freq+' HZ, ZERO TIME AT WAVELET PEAK, RELATIVE PRESSURE','GRID '+[p.hx,p.hy,p.hz].map(v=>fmt(v,6)).join(' X ')+' M, STEP '+fmt(p.dt*1000,5)+' MS',s.free?'FREE SURFACE':'ABSORBING SURFACE',...(s.flat?['2D MODEL, UNCHANGED ACROSS THE LINE']:[]),'INLINE BYTE 189 = RECEIVER LINE ALONG X, CROSSLINE BYTE 193 = STATION'])]);
}
$('w3Form').onsubmit=e=>{e.preventDefault();go()};$('w3Stop').onclick=stop;$('w3Close').onclick=()=>box.close();$('w3Play').onclick=()=>play(!timer);$('w3Frame').oninput=()=>{play(false);draw()};
for(const id of ['w3Gain','w3Earth'])$(id).oninput=()=>cube();$('w3Level').oninput=records;$('w3Power').oninput=()=>{if(result){scale();records()}};$('w3Home').onclick=()=>{view={...HOME};cube()};$('w3Palette').append(studioPaletteSelect(v=>{palette=v;records()}));
$('w3Mode').addEventListener('input',()=>{if(D&&!busy&&!liveDirty&&!running()){const keep=$('w3Freq').value;if($('w3Mode').value==='zero')for(const q of [20,15,12,10,8,6,5,4,3]){if(q>Number(keep))continue;$('w3Freq').value=q;try{if(seconds(settings().plan)<60)break}catch{}}}});
$('w3Form').addEventListener('input',describe);for(const type of ['input','change'])box.addEventListener(type,e=>e.stopPropagation());
$('w3Segy').onclick=segy;$('w3Movie').onclick=movie;$('w3Png').onclick=()=>$('w3Cube').toBlob(b=>download('wavefield-3d.png',[b],'image/png'));
box.addEventListener('close',()=>{play(false);if(running())stop()});new ResizeObserver(()=>draw()).observe(box);
return {open(){if(!box.open)box.showModal();if(D&&!busy&&!liveDirty&&seen!==D.c){seen=D.c;if(live&&live.s.c!==D.c){live=result=null}reset()}say('');buttons();describe();draw()},get result(){return result},get live(){return live}};
})();
window.studioWaveVolume=studioWaveVolume;

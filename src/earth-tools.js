/* Tools of the 3D view: added sections, sections between points or wells, measuring, saved views, pictures and movies,
   and what to do with the bed or body that was clicked. */
const studioEarthTools=t=>{
'use strict';
const {el,S,scene,canvas,say:note}=t,fmt=(v,n=3)=>Number(v.toPrecision(n)).toLocaleString('en'),tones=[[.55,.32,.75],[.9,.55,.1],[.05,.55,.62],[.75,.2,.45]];
let added=[],count=0,mode='',points=[],ruler=null,chosen=null,film=null,frameKey='';
const chip=el('div',{className:'chip',hidden:true});chip.setAttribute('role','status');
const V=()=>t.frame,c=()=>t.source.c;

/* Added sections */
function leg(a,b){
 const q=c(),A=[a[0]/q.dx,a[1]/q.dy],B=[b[0]/q.dx,b[1]/q.dy],cut=(v,n)=>Math.max(0,Math.min(n-1,Math.round(v)));
 return {axis:3,ends:[a,b],n:Math.max(2,Math.round(Math.max(Math.abs(A[0]-B[0]),Math.abs(A[1]-B[1])))+1),rows:V().nz,at:u=>[cut(A[0]+u*(B[0]-A[0]),q.nx),cut(A[1]+u*(B[1]-A[1]),q.ny)]};
}
function put(name,legs){const id=++count,tone=tones[(id-1)%tones.length];legs.forEach((l,i)=>{l.key='x'+id+'.'+i});added.push({id,name,legs,tone,show:true});redraw();t.list()}
function keep(a){
 const f=V(),p=t.pos[a],name=t.label(a),lo=scene.box.lo,hi=scene.box.hi;let q;
 if(a===2){q=t.cutOf(2,p);q.quad=[[lo[0],lo[1],p*f.step],[hi[0],lo[1],p*f.step],[hi[0],hi[1],p*f.step],[lo[0],hi[1],p*f.step]]}else q=leg(...(a?[[lo[0],p*c().dy],[hi[0],p*c().dy]]:[[p*c().dx,lo[1]],[p*c().dx,hi[1]]]));
 put(name,[q]);note(name+' stays here. Move the section on to compare them.');
}
function along(list,name){
 const {lo,hi}=scene.box;list=list.map(p=>[0,1].map(i=>Math.max(lo[i],Math.min(hi[i],p[i]))));const clean=list.filter((p,i)=>!i||Math.hypot(p[0]-list[i-1][0],p[1]-list[i-1][1])>Math.min(c().dx,c().dy)*.8);if(clean.length<2)return note('Choose two points that lie apart.');
 put(name,clean.slice(1).map((b,i)=>leg(clean[i],b)));
}
function throughWells(){
 const list=(window.studioWells?.list||[]).filter(w=>w.show).map(w=>{const p=studioWells.spot(w,0,c());return [Math.max(0,Math.min(V().Lx,p.u)),Math.max(V().y0,Math.min(V().y1,p.v))]});if(list.length<2)return note('Place two wells first. The section then runs from one to the next.');
 // From the well at one end, always on to the nearest that is left.
 const far=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),mid=[0,1].map(i=>list.reduce((s,p)=>s+p[i],0)/list.length);let now=list.sort((a,b)=>far(b,mid)-far(a,mid)).shift();const path=[now];while(list.length){list.sort((a,b)=>far(a,now)-far(b,now));path.push(now=list.shift())}
 // The section starts and ends a little outside the wells.
 const reach=.06*Math.max(V().Lx,V().y1-V().y0),out=(a,b)=>{const l=far(a,b)||1;return [Math.max(0,Math.min(V().Lx,a[0]+(a[0]-b[0])/l*reach)),Math.max(0,Math.min(V().y1,a[1]+(a[1]-b[1])/l*reach))]};path.unshift(out(path[0],path[1]));path.push(out(path.at(-1),path.at(-2)));along(path,'Through the wells');
}
const quad=l=>l.quad||(()=>{const [a,b]=l.ends,h=V().bottom;return [[...a,0],[...b,0],[...b,h],[...a,h]]})();
let drawn=new Set();
function redraw(){
 const live=new Set();if(t.source)for(const s of added)if(s.show)s.legs.forEach(l=>{
  const pic=t.picture(l.key,l),q=quad(l);if(!pic)return;live.add(l.key);live.add(l.key+'f');scene.set(l.key,{kind:'mesh',...t.face(l.key,q),image:pic.image,map:pic.map,...t.dress(pic),flat:true,lift:1});
  scene.set(l.key+'f',{kind:'line',data:studioScene.lines(q.map((v,i)=>[v,q[(i+1)%4],s.tone,1.4])),push:1e-3})});
 for(const id of drawn)if(!live.has(id))scene.set(id,null);drawn=live;
}
// The pointer also finds the added sections.
function meets(a,d){
 let best=null;for(const s of added)if(s.show)for(const l of s.legs){let k,p;if(l.quad){k=(l.quad[0][2]-a[2])/d[2]}else{const [A,B]=l.ends,n=[A[1]-B[1],B[0]-A[0]],m=n[0]*d[0]+n[1]*d[1];if(Math.abs(m)<1e-12)continue;k=(n[0]*(A[0]-a[0])+n[1]*(A[1]-a[1]))/m;p=[a[0]+k*d[0],a[1]+k*d[1]];const w=[B[0]-A[0],B[1]-A[1]],u=((p[0]-A[0])*w[0]+(p[1]-A[1])*w[1])/(w[0]*w[0]+w[1]*w[1]);if(u<0||u>1)continue}
  p=a.map((v,i)=>v+k*d[i]);if(k>0&&k<=1&&p.every((v,i)=>v>=scene.box.lo[i]-1e-6&&v<=scene.box.hi[i]+1e-6)&&(!best||k<best.t))best={t:k,p}}return best;
}

/* Points on the model: a section between them, or the distance of two */
function begin(what){points=[];ruler=null;mode=mode===what?'':what;draft();chosen=null;tell(mode==='line'?'Click the points of the section on the model. Double-click the last one.':mode==='measure'?'Click two points on the model.':'');t.sync()}
function draft(){
 const z=scene.box.lo[2],seg=[],dots=[];if(mode==='line'||mode==='measure'&&points.length===1){points.forEach((p,i)=>{const q=mode==='line'?[p[0],p[1],z]:p;dots.push([q,[.9,.55,.1],11]);if(i)seg.push([[points[i-1][0],points[i-1][1],z],q,[.9,.55,.1],2])})}
 if(ruler){seg.push([ruler.a,ruler.b,[.95,.6,.05],2.2]);const c2=[ruler.b[0],ruler.b[1],ruler.a[2]];seg.push([ruler.a,c2,[.5,.5,.5,.9],1],[c2,ruler.b,[.5,.5,.5,.9],1]);dots.push([ruler.a,[.95,.6,.05],11],[ruler.b,[.95,.6,.05],11])}
 scene.set('draft',seg.length?{kind:'line',data:studioScene.lines(seg),over:true}:null);scene.set('dots',dots.length?{kind:'point',data:studioScene.points(dots),over:true}:null);
}
function measure(a,b){
 const f=V(),x=b[0]-a[0],y=f.line?0:b[1]-a[1],z=b[2]-a[2],flat=Math.hypot(x,y),m=v=>fmt(v,4)+' m',dir=((Math.atan2(y,x)*180/Math.PI+(c().az||0))%360+360)%360;
 return f.time?m(flat)+' across, '+fmt(Math.abs(z),4)+' ms':m(Math.hypot(flat,z))+' long, '+m(flat)+' across, '+m(Math.abs(z))+(z>=0?' down':' up')+', '+Math.round(Math.atan2(Math.abs(z),flat)*180/Math.PI)+'° from level'+(f.line?'':', towards '+Math.round(dir)+'°');
}
function click(h){
 if(!mode)return false;if(!h)return true;const p=[...h.p];if(mode==='line'){points.push(p);draft();return true}
 points.push(p);if(points.length===2){ruler={a:points[0],b:points[1]};points=[];ruler.text=measure(ruler.a,ruler.b);tell(ruler.text)}else ruler=null;draft();return true;
}
function double(){if(mode!=='line')return !!mode;const list=points;mode='';points=[];draft();tell('');t.sync();along(list,'Section '+(count+1));return true}
function text(g,project,say){if(!ruler)return;const p=project(ruler.a.map((v,i)=>(v+ruler.b[i])/2));say(ruler.text.split(', ')[0].replace(' long',''),p.x,p.y-10)}

/* The bed or body that was clicked */
function tell(message,...buttons){chip.replaceChildren(el('span',{textContent:message}),...buttons.map(([label,run,tip])=>el('button',{type:'button',textContent:label,title:tip||label,onclick:run})));if(message)chip.append(el('button',{type:'button',textContent:'×',title:'Close',ariaLabel:'Close',onclick:()=>{if(film)film.stop();if(mode)begin(mode);ruler=null;draft();tell('')}}));chip.hidden=!message}
function body(a,d,limit){
 let best=null;for(const g of [...t.groups,...(t.maps?.grown||[]).map(b=>({...b,type:'grown'}))])if(g.type==='grown'?g.show:g.type==='body'&&!t.hidden.has(g.id)&&S.bodies&&!S.block){const it=scene.items.get(g.id);if(!it)continue;const {data:o,index:k}=it;
  for(let i=0;i<k.length;i+=3){const A=k[i]*8,B=k[i+1]*8,C=k[i+2]*8,e0=o[B]-o[A],e1=o[B+1]-o[A+1],e2=o[B+2]-o[A+2],f0=o[C]-o[A],f1=o[C+1]-o[A+1],f2=o[C+2]-o[A+2],p0=d[1]*f2-d[2]*f1,p1=d[2]*f0-d[0]*f2,p2=d[0]*f1-d[1]*f0,m=e0*p0+e1*p1+e2*p2;if(!m)continue;const s0=a[0]-o[A],s1=a[1]-o[A+1],s2=a[2]-o[A+2],u=(s0*p0+s1*p1+s2*p2)/m;if(u<0||u>1)continue;const q0=s1*e2-s2*e1,q1=s2*e0-s0*e2,q2=s0*e1-s1*e0,v=(d[0]*q0+d[1]*q1+d[2]*q2)/m;if(v<0||u+v>1)continue;const w=(f0*q0+f1*q1+f2*q2)/m;if(w>0&&w<limit&&(!best||w<best.t)&&(g.type==='grown'||!t.open(a.map((x,n)=>x+w*d[n]))))best={t:w,g}}
 }return best?.g||null;
}
function choose(h,x,y){
 if(mode)return;const {a,d}=scene.ray(x,y),found=body(a,d,h?h.t:1),g=found||h?.bed||null,m=t.maps;chosen=g;
 if(g?.id==='map'||!g){if(ruler)return;if(!h||!m)return tell('');const p=[...h.p];return tell(g?g.name:'What to do at this point?',['Grow a body',()=>m.grow(p),'Everything that is connected to this point and like it'],['Rays',()=>m.trace(p),'Rays from the shots to the reflector nearest to this point, and back up'],['Note',()=>m.pin(p),'Write a note at this point'])}
 if(g.type==='grown')return m.tell(g);
 const f=V(),u=' '+f.unit;let lo=g.lo,hi=g.hi;if(g.type==='bed'){lo=Infinity;hi=-Infinity;for(let i=0;i<g.z.length;i++)if(!g.gone[i]&&g.z[i]===g.z[i]){if(g.z[i]<lo)lo=g.z[i];if(g.z[i]>hi)hi=g.z[i]}}
 const parts=[g.name];if(hi>=lo)parts.push(Math.round(lo).toLocaleString('en')+' to '+Math.round(hi).toLocaleString('en')+u);if(g.size&&!f.time)parts.push(f.line?fmt(g.size/1e6)+' km² in section':g.size>=1e7?fmt(g.size/1e9)+' km³':fmt(g.size/1e6)+' million m³');if(g.v)parts.push('Vp '+Math.round(g.v).toLocaleString('en')+' m/s');
 const show=ids=>{for(const q of t.groups)ids(q)?t.hidden.delete(q.id):t.hidden.add(q.id);t.showing();t.list()};
 tell(parts.join(', '),...(m&&g.type==='bed'&&t.source.arr?[['Map',()=>{tell('');m.open(g.id)},'Amplitudes along this bed']]:[]),['Hide',()=>{t.hidden.add(g.id);t.showing();t.list();tell('Hidden: '+g.name,['Undo',()=>{t.hidden.delete(g.id);t.showing();t.list();tell('')}])}],['Only this',()=>{const was=new Set(t.hidden);show(q=>q.id===g.id);tell('Only '+g.name,['Show the others again',()=>{show(q=>!was.has(q.id));tell('')}])}]);
}

/* Views */
const views=()=>{const k=t.kept;if(!Array.isArray(k.views))k.views=[];return k.views};
const VIEW=['fill','out','il','xl','z','cut','block','volume','layers','bodies','flat','tall','surf','alpha','thin','dense','from','to','box','light','map','mapBed','mapTo','mapShow','mapShift','mapAt','mapNear','contour'];
function saveView(){const v=scene.view,b=scene.box,list=views(),n=1+Math.max(0,...list.map(q=>q.n||0));list.push({n,yaw:v.yaw,pitch:v.pitch,zoom:v.zoom,pan:v.pan.map((p,i)=>p/((b.hi[i]-b.lo[i])||1)),at:t.pos.map((p,i)=>p/Math.max(1,t.sizes()[i]-1)),S:Object.fromEntries(VIEW.map(k=>[k,S[k]]))});t.save();note('Saved as View '+n+'.')}
function openView(q){const b=scene.box;Object.assign(S,q.S);t.save();t.bring(q.at.map((p,i)=>Math.round(p*(t.sizes()[i]-1))));t.apply();scene.turn({yaw:q.yaw,pitch:q.pitch,zoom:q.zoom,pan:q.pan.map((p,i)=>p*(b.hi[i]-b.lo[i]))})}

/* Pictures and movies */
const file=ext=>'SeisModel-3D-'+new Date().toISOString().slice(0,16).replace(/[T:]/g,'-')+'.'+ext;
async function picture(scale){const b=await scene.shoot(scale);if(b)download(file('png'),[b],'image/png')}
// From one saved view to the next. Settings change on arrival, the camera and the sections on the way.
let leg2=-1;
function travel(list,at){
 const i=Math.min(list.length-1,Math.floor(at)),q=list[i],n=list[Math.min(i+1,list.length-1)],b=scene.box,f=Math.max(0,Math.min(1,(at-i-.2)/.8)),k=f*f*(3-2*f);if(i!==leg2){leg2=i;Object.assign(S,q.S);t.apply()}
 const mix=(a,b)=>a+(b-a)*k,turn=((n.yaw-q.yaw+540)%360+360)%360-180;Object.assign(scene.view,{yaw:q.yaw+turn*k,pitch:mix(q.pitch,n.pitch),zoom:q.zoom*(n.zoom/q.zoom)**k,pan:q.pan.map((p,a)=>mix(p,n.pan[a])*(b.hi[a]-b.lo[a]))});
 q.at.forEach((p,a)=>{const v=Math.round(mix(p,n.at[a])*(t.sizes()[a]-1));if(!(a===1&&V().line)&&v!==t.pos[a])t.put(a,v)});
}
async function solidFile(){tell('Writing the 3D file…');await new Promise(r=>setTimeout(r,30));t.sharp();try{const f=await studioSceneFile(scene,'SeisModel Studio');download(file('glb'),f.parts,'model/gltf-binary');tell(S.volume?'The 3D file is in your downloads. It holds the surfaces, not the see-through volume.':'The 3D file is in your downloads. Presentation and 3D programs open it.')}catch(e){tell(e.message)}}
function movie(kind){leg2=-1;
 if(film)return film.stop();if(!canvas.captureStream||!window.MediaRecorder)return note('This browser cannot record movies.');
 const type=['video/mp4;codecs=avc1.640028','video/webm;codecs=vp9','video/webm'].find(q=>MediaRecorder.isTypeSupported(q)),chunks=[],rec=new MediaRecorder(canvas.captureStream(30),{mimeType:type,videoBitsPerSecond:14e6}),yaw=scene.view.yaw,tour=kind==='tour'?views().map(q=>({...q})):[],LONG=tour.length?3500*(tour.length-1)+1200:12000,start=performance.now();let raf=0,done=false,early=0;
 // A movie stopped before its first picture is recorded waits for that picture, up to 15 s.
 const stop=()=>{if(done)return;if(!chunks.length&&rec.state==='recording'&&t.shown()&&!(early&&performance.now()-early>15000)){early||=performance.now();return}done=true;cancelAnimationFrame(raf);if(kind==='sweep')t.sweep(false);if(rec.state!=='inactive')rec.stop()};film={stop};
 rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);if(early)stop()};rec.onstop=()=>{film=null;if(!tour.length)scene.view.yaw=yaw;scene.draw();const plain=type.split(';')[0];if(chunks.length){download(file(plain.split('/')[1]),chunks,plain);tell('');note('The movie is in your downloads.')}else tell('')};
 tell('Recording '+LONG/1000+' s',['Stop',stop]);rec.start(500);if(kind==='sweep')t.sweep(true);if(kind==='waves'){const w=studioSpace.view.waves;w.at=0;w.play()}
 const step=now=>{const k=(now-start)/LONG;if(!done&&(k>=1||!t.shown()))stop();if(done)return;if(kind==='turn')scene.view.yaw=yaw+360*k;if(tour.length)travel(tour,Math.max(0,now-start)/3500);scene.draw();raf=requestAnimationFrame(step)};raf=requestAnimationFrame(step);
}

/* Menus */
function menu(name,tip,options){
 const n=el('select',{className:'menu',title:tip});n.setAttribute('aria-label',tip);const fill=()=>{n.replaceChildren(new Option(name,'',true,true),...options().map(([label,,off],i)=>{const o=new Option(label,i);o.disabled=!!off;return o}));n.value=''};
 n.fill=fill;n.onchange=()=>{const run=options()[Number(n.value)]?.[1];n.value='';run?.();fill()};for(const e of ['pointerdown','focus'])n.addEventListener(e,()=>{if(n.value==='')fill()});fill();return n;
}
const flat=()=>!t.source||V().line;
const menus=t.small?[]:[
 menu('Sections','Add sections to the view',()=>[['Section between points…',()=>begin('line'),flat()],['Section through the wells',throughWells,flat()||!t.live],['Keep this inline here',()=>keep(1),flat()],['Keep this crossline here',()=>keep(0),flat()],['Keep this depth slice here',()=>keep(2),flat()],['Remove added sections',()=>{added=[];redraw();t.list()},!added.length]]),
 menu('Views','Save the view, or go back to one',()=>[['Save this view',saveView,!t.source],...views().map(q=>['View '+q.n,()=>openView(q),!t.source]),['Remove saved views',()=>{t.kept.views=[];t.save()},!views().length]]),
 menu('Record','Save a picture or a movie',()=>[['Picture',()=>picture(2)],['Large picture',()=>picture(4)],['Movie of a full turn',()=>movie('turn'),!t.source],['Movie of the moving section',()=>movie('sweep'),!t.source],['Movie of the 3D waves',()=>movie('waves'),!window.studioSpace?.view.waves?.on],['Movie through the saved views',()=>movie('tour'),!t.source||views().length<2],['3D file (.glb)',solidFile,!t.source]])];
return {tell,solidFile,menus,refill(){for(const n of menus)if(!n.matches(':focus'))n.fill()},chip,redraw,meets,click,double,choose,text,measure:()=>begin('measure'),get mode(){return mode},get added(){return added},get chosen(){return chosen},along,keep,throughWells,saveView,openView,movie,get film(){return !!film},get ruler(){return ruler},
 escape(){if(film){film.stop();return true}if(mode||ruler){if(mode)begin(mode);ruler=null;draft();tell('');return true}return false},
 // Added sections belong to one survey.
 reset(){const f=t.source&&[c().nx,c().ny,c().dx,c().dy].join();if(f!==frameKey){frameKey=f;added=[];points=[];mode='';ruler=null}else for(const s of added)for(const l of s.legs){l.rows=V().nz;if(l.quad)l.i=Math.min(l.i,V().nz-1)}chosen=null;draft();if(!film)tell('');redraw()},
 rows:check=>added.length?[el('h4',{},'Added sections'),...added.map(s=>check(s.name,()=>s.show,v=>{s.show=v;redraw()},s.tone))]:[]};
};

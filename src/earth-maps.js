/* What can be read from the model in the 3D view: amplitudes along a bed or between two beds, bodies grown from a point, ray paths and notes. */
const studioEarthMaps=t=>{
'use strict';
const {S,scene,el,say:note}=t,lim=(v,a,b)=>Math.max(a,Math.min(b,v)),V=()=>t.frame,c=()=>t.source.c;
const shows={amplitude:'Amplitude',strongest:'Strongest nearby',energy:'Energy nearby',likeness:'Likeness of traces'},greys=new Uint8Array(1024).map((_,i)=>i%4===3?255:Math.floor(i/4));
let map=null,job='',grown=[],count=0,rays=null,notes=[],survey='',wait=0;
const beds=()=>t.groups.filter(g=>g.type==='bed');
const pick=id=>beds().find(g=>g.id===id),main=()=>pick(S.mapBed)||beds().filter(g=>!t.hidden.has(g.id))[t.source?.c.importGrid?0:1]||beds()[t.source?.c.importGrid&&beds().length>1?1:0],other=()=>S.mapTo&&S.mapTo!==main()?.id?pick(S.mapTo):null;
// Depth of the map at every node: a distance from one bed, or a share of the way to another.
function level(){
 const a=main(),b=other();if(!a)return null;const n=a.z.length,z=new Float32Array(n),gone=new Float32Array(n),move=S.mapShift*.15*V().bottom;
 for(let i=0;i<n;i++){z[i]=b?a.z[i]+(b.z[i]-a.z[i])*S.mapAt:a.z[i]+move;if(!(z[i]>=0&&z[i]<=V().bottom))gone[i]=1;else if(!b&&a.gone[i])gone[i]=1}
 return {z,gone,name:b?Math.round(S.mapAt*100)+' % from '+a.name+' to '+b.name:a.name+(Math.abs(move)<V().step?'':(move>0?' + ':' − ')+Math.round(Math.abs(move)).toLocaleString('en')+' '+V().unit)};
}
function* read(l,w,h,kind,near){
 const {arr,peak}=t.source,q=c(),{gx,gy}=t.cols,out=new Float32Array(w*h),off=t.offset(),line=V().line,half=Math.max(1,Math.round(near/V().step/2)),z=(x,y)=>{const u=lim(x/Math.max(1,q.nx-1)*(gx-1),0,gx-1),v=line?0:lim(y/Math.max(1,q.ny-1)*(gy-1),0,gy-1),i=Math.min(gx-2,Math.floor(u)),j=Math.min(gy-2,Math.floor(v)),f=u-i,g=v-j,k=j*gx+i;return (l.z[k]*(1-f)+l.z[k+1]*f)*(1-g)+(l.z[k+gx]*(1-f)+l.z[k+gx+1]*f)*g};
 const at=(o,k)=>k<0||k>=q.ns-1?0:(()=>{const i=Math.floor(k),f=k-i;return arr[o+i]*(1-f)+arr[o+i+1]*f})();let work=0;
 for(let j=0;j<h;j++){for(let i=0;i<w;i++){
  const x=Math.round(i/(w-1)*(q.nx-1)),y=line?0:Math.round(j/(h-1)*(q.ny-1)),k=z(x,y)/V().step,o=index(q,x,y,off)*q.ns;let v=NaN;
  if(k===k){if(kind==='amplitude')v=at(o,k);else if(kind==='likeness'){
    const list=[[0,0],[1,0],[-1,0],[0,1],[0,-1]].map(([a,b])=>[x+a,y+b]).filter(([a,b])=>a>=0&&b>=0&&a<q.nx&&b<q.ny).map(([a,b])=>[index(q,a,b,off)*q.ns,z(a,b)/V().step]);let top=0,all=0;for(let m=-half;m<=half;m++){let s=0;for(const [p,r] of list){const u=at(p,r+m);s+=u;all+=u*u}top+=s*s}v=all>0?top/(all*list.length):1}
   else{let top=0,sum=0;for(let m=-half;m<=half;m++){const u=at(o,k+m);sum+=u*u;if(Math.abs(u)>Math.abs(top))top=u}v=kind==='energy'?Math.sqrt(sum/(2*half+1)):top}}
  out[j*w+i]=v===v?v/(kind==='likeness'?1:peak||1):0;work+=kind==='amplitude'?1:kind==='likeness'?half*20:half*2}if(work>3e4){work=0;yield}}
 return out;
}
function draw(rough){
 if(!t.source||!t.cols||!S.map||!t.source.arr||V().time!==t.source.c.domain.startsWith('Time')||!beds().length){scene.set('map',null);map=null;job='';return}
 const l=level();if(!l)return;const {gx,gy,X,Y}=t.cols,q=c(),g=studioScene.surface(gx,gy,X,Y,l.z,null,l.gone);if(!g.index.length){scene.set('map',null);map=null;return}
 const top=rough?160:1024,w=Math.max(2,Math.min(q.nx,top)),h=V().line?2:Math.max(2,Math.min(q.ny,top)),near=Math.max(3*V().step,.01*10**S.mapNear*V().bottom),kind=S.mapShow,key=[S.mapBed,S.mapTo,S.mapAt,S.mapShift,kind,near,w,h,t.cols.stage,t.offset()].join();if(map?.key===key&&map.arr===t.source.arr){paint();return}
 job=key;const now=t.source,put=v=>{let lo=-1,hi=1;if(kind==='energy'||kind==='likeness'){const s=[...v].filter((_,i)=>i%Math.ceil(v.length/4000)===0).sort((a,b)=>a-b);lo=s[Math.floor(s.length*.02)];hi=s[Math.ceil(s.length*.98)-1];if(hi-lo<1e-9)hi=lo+1e-9;v=v.map(x=>(x-lo)/(hi-lo)*2-1)}map={key,arr:now.arr,l,g,kind,lo,hi,image:{width:w,height:h,values:v},to:t.mapped({axis:2},w,h)};paint()};
 t.slowly(read(l,w,h,kind,near),()=>job===key&&t.source===now).then(v=>{if(v&&S.map&&job===key)put(v)});
}
const signed=()=>map.kind==='amplitude'||map.kind==='strongest',lut=()=>signed()?t.seismicColours():map.kind==='likeness'?greys:t.rockColours();
function paint(){if(map)scene.set('map',{kind:'mesh',...map.g,name:'Map on '+map.l.name,image:map.image,map:map.to,lut:lut(),gain:signed()?t.shine():1,matte:true,lift:-2,contour:S.contour?t.lines():0})}
let last=0;const soon=()=>{clearTimeout(wait);const now=performance.now();if(now-last>60){last=now;draw(true)}wait=setTimeout(()=>draw(),140)};
function open(id){S.map=true;S.mapBed=id;S.mapTo='';S.mapShift=0;S.block=false;t.save();t.apply();draw();note('The colours are the amplitudes along the bed. Move the map with Distance in the list.')}

/* A body from the point that was clicked: all connected cells that are like it */
async function grow(p,body){
 const seis=!!t.source.arr&&(t.fill()==='seismic'||t.fill()==='blend'),kind=seis?'seismic':t.fill(),reach=body?.reach??.5,id=body?.id||'grown'+(++count),now=t.source,q=c(),box=scene.box;if(!seis&&!t.cols)return;
 const dims=seis?[Math.min(q.nx,110),V().line?2:Math.min(q.ny,110),Math.min(V().nz,150)]:[t.cols.gx,t.cols.gy,120],[x,y,z]=dims,to=(v,a)=>lim(Math.round((v-box.lo[a])/((box.hi[a]-box.lo[a])||1)*(dims[a]-1)),0,dims[a]-1),start=[to(p[0],0),V().line?0:to(p[1],1),lim(Math.floor(p[2]/V().bottom*z),0,z-1)];
 t.tell('Growing the body…');let gain=1;if(seis){let top=0;const o=index(q,lim(Math.round(p[0]/q.dx),0,q.nx-1),V().line?0:lim(Math.round(p[1]/q.dy),0,q.ny-1),t.offset())*q.ns,k=Math.round(p[2]/V().step);for(let m=Math.max(0,k-2);m<=Math.min(q.ns-1,k+2);m++)top=Math.max(top,Math.abs(t.source.arr[o+m]));if(!top)return t.tell('There is no signal at this point.');gain=.8*(t.source.peak||1)/top}
 const cube=await t.slowly(t.fillCube(seis,kind,dims,gain),()=>t.source===now);if(!cube)return;const at=(i,j,k)=>(k*y+j)*x+i;
 // The strongest sample beside the pointer is the start.
 if(seis){let best=-1,s=start[2];for(let k=Math.max(0,start[2]-1);k<=Math.min(z-1,start[2]+1);k++){const v=Math.abs(cube[at(start[0],start[1],k)]-127.5);if(v>best){best=v;s=k}}start[2]=s}
 const first=cube[at(...start)],side=Math.sign(first-127.5)||1,low=seis?Math.abs(first-127.5)*(1-.9*reach):0,near=2+reach*36,like=v=>seis?(v-127.5)*side>=low:Math.abs(v-first)<=near;
 const inside=new Uint8Array(x*y*z),stack=[at(...start)];inside[stack[0]]=1;const lo=[...start],hi=[...start];let cells=0,time=performance.now();
 while(stack.length){const n=stack.pop(),i=n%x,j=Math.floor(n/x)%y,k=Math.floor(n/x/y);cells++;[i,j,k].forEach((v,a)=>{if(v<lo[a])lo[a]=v;if(v>hi[a])hi[a]=v});for(const [ok,m] of [[i>0,n-1],[i<x-1,n+1],[j>0,n-x],[j<y-1,n+x],[k>0,n-x*y],[k<z-1,n+x*y]])if(ok&&!inside[m]&&like(cube[m])){inside[m]=1;stack.push(m)}if(!(cells%4096)&&performance.now()-time>12){await new Promise(r=>setTimeout(r));if(t.source!==now)return;time=performance.now()}}
 const n=hi.map((v,a)=>v-lo[a]+1),f=new Float32Array(n[0]*n[1]*n[2]);for(let j=0;j<n[1];j++)for(let i=0;i<n[0];i++)for(let k=0;k<n[2];k++)f[(j*n[0]+i)*n[2]+k]=inside[at(i+lo[0],j+lo[1],k+lo[2])];
 const step=[0,1].map(a=>(box.hi[a]-box.lo[a])/Math.max(1,dims[a]-1)),dz=V().bottom/z,g=studioScene.solid(t.spread(f,n[0],n[1],n[2]),n[0],n[1],n[2],.3,([i,j,k])=>[lim(box.lo[0]+(lo[0]+i)*step[0],box.lo[0],box.hi[0]),lim(box.lo[1]+(lo[1]+j)*step[1],box.lo[1],box.hi[1]),lim((lo[2]+k+.5)*dz,0,V().bottom)]);
 let b=grown.find(b=>b.id===id);if(!b){b={id,name:'Grown body '+count,show:true,p,color:[[.98,.62,.1],[.1,.68,.62],[.7,.35,.85],[.9,.3,.45]][(count-1)%4]};grown.push(b)}Object.assign(b,{reach,cells,g,lo:lo[2]*dz,hi:(hi[2]+1)*dz,share:cells/(x*y*z),size:cells*step[0]*(V().line?0:step[1])*dz,area:cells*step[0]*dz/(V().line?2:1)});place(b);t.list();tell(b);
}
const place=b=>scene.set(b.id,b.show&&b.g?{kind:'mesh',...b.g,name:b.name,color:b.color,closed:true}:null);
const volume=b=>V().time?'':', '+(V().line?Number((b.area/1e6).toPrecision(3))+' km² in section':b.size>=1e7?Number((b.size/1e9).toPrecision(3))+' km³':Number((b.size/1e6).toPrecision(3))+' million m³');
function tell(b){const again=d=>()=>grow(b.p,{...b,reach:lim(b.reach+d,.05,.98)});t.tell(b.name+', '+Math.round(b.lo).toLocaleString('en')+' to '+Math.round(b.hi).toLocaleString('en')+' '+V().unit+volume(b)+(b.share>.3?'. It runs through much of the model, try Smaller':''),['Smaller',again(-.12),'Only cells more like the one you clicked'],['Larger',again(.12),'Also cells less like the one you clicked'],['Remove',()=>{scene.set(b.id,null);grown=grown.filter(q=>q!==b);t.list();t.tell('')}])}

/* Rays from the shots to a point and back up to the receivers */
function trace(p){
 const q=c(),x=lim(Math.round(p[0]/q.dx),0,q.nx-1),y=V().line?0:lim(Math.round(p[1]/q.dy),0,q.ny-1),own=['ray','eikonal','fmm','dijkstra'].includes(q.modelMethod),m=own?q:{...q,modelMethod:'ray'},deep=t.clock(x,y).from(p[2]);let list=[],z=0;
 try{const events=eventList(m,x,y);if(!events.length)throw Error('There is no reflection below this point.');z=events.reduce((a,e)=>Math.abs(e[2]-deep)<Math.abs(a-deep)?e[2]:a,events[0][2]);list=migratedRays(m,x,y,events,m.importGrid?null:earthColumn(m,x,y),true,z).get(z)?.pairs||[]}catch(e){return t.tell(e.message)}
 if(!list.length)return t.tell('No ray reaches this point within the opening angle that is set for the rays.');
 const clocks=new Map(),spot=([a,b,d])=>{const i=lim(Math.round(a/q.dx),0,q.nx-1),j=V().line?0:lim(Math.round(b/q.dy),0,q.ny-1),k=j*q.nx+i;if(!clocks.has(k))clocks.set(k,t.clock(i,j));return [a,V().line?0:b,clocks.get(k).to(d)]},seg=[],ends=[];
 for(const r of list)for(const [way,tone] of [[r.source,[.85,.28,.1]],[r.receiver,[.04,.5,.36]]]){const w=way.map(spot);for(let i=1;i<w.length;i++)seg.push([w[i-1],w[i],tone,1.5]);const e=w.reduce((a,b)=>b[2]<a[2]?b:a);ends.push([e,tone,9])}
 ends.push([spot([x*q.dx,y*q.dy,z]),[.95,.72,.1],12]);const far=Math.max(...list.map(r=>Math.abs(r.offset||0)));rays={show:true,line:studioScene.lines(seg),ends:studioScene.points(ends)};light();t.list();
 t.tell(list.length+(list.length===1?' ray pair':' ray pairs')+' to the reflector at '+Math.round(z).toLocaleString('en')+' m'+(far?', largest offset '+Math.round(far).toLocaleString('en')+' m':'')+(own?'':'. This model does not use rays: they are drawn for reference'),['Remove',()=>{rays=null;light();t.list();t.tell('')}]);
}
const light=()=>{scene.set('rays',rays?.show?{kind:'line',data:rays.line,push:1.2e-3}:null);scene.set('rayEnds',rays?.show?{kind:'point',data:rays.ends,push:1.6e-3}:null)};

/* Notes */
function pin(p){
 const n=el('input',{type:'text',maxLength:60,placeholder:'Text of the note'});n.setAttribute('aria-label','Text of the note');const keep=()=>{const text=n.value.trim();t.tell('');if(!text)return;notes.push({p:[...p],text,show:true});dots();t.list();t.canvas.focus({preventScroll:true})};n.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')keep();if(e.key==='Escape')t.tell('')};t.tell('',['Add',keep]);t.chip.prepend(n);t.chip.hidden=false;n.focus();
}
const dots=()=>{const list=notes.filter(n=>n.show);scene.set('notes',list.length?{kind:'point',data:studioScene.points(list.map(n=>[n.p,[.95,.72,.1],10])),over:true}:null)};
function text(g,project,say,w,h){
 for(const n of notes)if(n.show){const q=project(n.p),x=q.x+(q.x>w*.6?-34:34),y=Math.max(14,q.y-34);g.lineWidth=1.2;g.strokeStyle='#d09a10';g.beginPath();g.moveTo(q.x,q.y);g.lineTo(x,y+7);g.stroke();g.save();g.font='600 11.5px system-ui';say(n.text,x,y,q.x>w*.6?'right':'left');g.restore()}
 if(map&&w>=330&&h>=290){const l=lut(),x=w-138,y=h-58;for(let i=0;i<124;i++){const k=Math.round(i/123*255)*4;g.fillStyle='rgb('+[l[k],l[k+1],l[k+2]].join()+')';g.fillRect(x+i,y,1.4,8)}say(signed()?'−':'low',x,y-8,'left');say(signed()?'+':'high',x+124,y-8,'right');say(map.kind==='likeness'?'Likeness':map.kind==='energy'?'Energy':'On the map',x+62,y-8)}
}
return {draw,paint,open,grow,trace,pin,text,tell,get map(){return map},get grown(){return grown},get rays(){return rays},get notes(){return notes},
 // The surface of the map for the pointer.
 get surface(){return S.map&&map?{id:'map',type:'bed',name:'Map on '+map.l.name,z:map.l.z,gone:map.l.gone}:null},
 body:id=>grown.find(b=>b.id===id),
 get key(){return [S.map,main()?.id,!!other(),S.mapShow,grown.map(b=>b.id),!!rays,notes.length]},
 fresh(){const f=t.source&&[c().nx,c().ny,c().dx,c().dy].join();rays=null;light();for(const b of grown)scene.set(b.id,null);grown=[];if(f!==survey){survey=f;notes=[]}dots();map=null;job='';if(!S.map)scene.set('map',null)},
 clear(){for(const b of grown)scene.set(b.id,null);grown=[];rays=null;notes=[];light();dots();t.list()},
 rows({check,pickRow,slideRow}){
  const names=Object.fromEntries(beds().map(g=>[g.id,g.name])),out=[],a=main();
  if(t.source?.arr&&beds().length)out.push(el('h4',{},'Map along a bed'),check('Amplitudes on a bed',()=>S.map,v=>{if(v)open(a.id);else{S.map=false;draw();t.list()}}));
  if(S.map&&a&&out.length){S.mapBed=a.id;out.push(pickRow('Bed','mapBed',names,()=>{draw();t.list()}),pickRow('Towards','mapTo',{'':'No other bed',...names},()=>{draw();t.list()}),other()?slideRow('Between','mapAt',soon):slideRow('Distance','mapShift',soon,-1),pickRow('Shows','mapShow',shows,()=>{draw();t.list()}),...(S.mapShow==='amplitude'?[]:[slideRow('Height','mapNear',soon)]))}
  if(grown.length||rays||notes.length)out.push(el('h4',{},'Added here',el('button',{type:'button',textContent:'Remove all',onclick:()=>{t.tell('');this.clear()}})),...grown.map(b=>check(b.name,()=>b.show,v=>{b.show=v;place(b)},b.color)),...(rays?[check('Ray paths',()=>rays.show,v=>{rays.show=v;light()},[.85,.28,.1])]:[]),...notes.map(n=>check(n.text,()=>n.show,v=>{n.show=v;dots()},[.95,.72,.1])));
  return out;
 }};
};

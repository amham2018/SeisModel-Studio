/* The model in space: sections that move by their frames, beds as lit surfaces, bodies, wells, the solid block and the volume.
   One component for the main window, the geology builder and the previews of the windows. */
const studioEarthScene=(()=>{
'use strict';
const KEY='seismodel.3d.v1',el=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n},lim=(v,a,b)=>Math.max(a,Math.min(b,v)),clip=(v,n)=>lim(Math.round(v),0,n-1);
let kept={};try{kept=JSON.parse(localStorage.getItem(KEY))||{}}catch{}
const START={fill:'seismic',out:'velocity',il:true,xl:true,z:false,cut:true,block:true,volume:false,layers:true,bodies:true,wells:true,survey:true,axes:true,surf:'rock',alpha:1,contour:true,flat:false,tall:0,back:'Automatic',thin:.35,dense:.5,from:0,to:1,tree:null,box:null,wellTone:'well',map:false,mapBed:'',mapTo:'',mapShow:'amplitude',mapShift:0,mapAt:.5,mapNear:.3,light:-.45,waves:false,waveGain:0,waveSlice:false};
const fills={seismic:'Seismic',velocity:'P velocity',shear:'S velocity',density:'Density',impedance:'Impedance',blend:'Seismic over velocity'};
const surfaces={rock:'Rock velocity',depth:'Depth',thick:'Thickness',amplitude:'Amplitude',plain:'Grey'};
const tones={il:[.88,.27,.21],xl:[.15,.6,.36],z:[.18,.47,.88]};
const nice=(span,n)=>{const s=span/Math.max(1,n),m=10**Math.floor(Math.log10(s||1));return [1,2,5,10].map(v=>v*m).find(v=>v>=s*.999)};
const byte=v=>Math.round(lim(v,0,1)*255);
const css=`:host{display:grid!important;grid-template:auto minmax(0,1fr) auto/minmax(0,1fr);min-width:0;min-height:0;color:var(--text);font:11px/1.3 var(--font,system-ui)}*{box-sizing:border-box;font:inherit}[hidden]{display:none!important}
.bar,.foot{display:flex;flex-wrap:wrap;align-items:center;gap:2px 5px;padding:2px 6px}.bar button,.foot button{height:20px;padding:0 7px;border:1px solid transparent;border-radius:2px;background:none;color:inherit;cursor:pointer;white-space:nowrap}
button:hover{background:var(--ws-hover,#8882)}button[aria-pressed=true]{background:var(--ws-tint,#cde6d8);color:var(--accent);font-weight:600}:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
select{height:20px;max-width:130px;padding:0 5px;border:1px solid var(--line2);border-radius:2px;background:var(--ws-input,var(--panel));color:inherit}hr{width:1px;height:14px;margin:0 2px;border:0;background:var(--line2)}
.stage{position:relative;min-height:0;min-width:0;overflow:hidden}
.tree{position:absolute;left:8px;top:8px;width:216px;max-height:calc(100% - 16px);overflow:auto;scrollbar-width:thin;padding:7px 9px 9px;border:1px solid var(--line2);border-radius:2px;background:color-mix(in srgb,var(--panel) 90%,transparent)}
.tree h4{margin:8px 0 3px;font-weight:650;display:flex;align-items:center;gap:6px}.tree h4:first-child{margin-top:0}.tree h4 button{margin-left:auto;padding:0 5px;height:20px;border:0;border-radius:3px;background:none;color:var(--accent);cursor:pointer}
.tree label{display:flex;align-items:center;gap:6px;min-height:18px;cursor:pointer}.tree label span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.tree i{flex:none;width:11px;height:11px;border-radius:2px;box-shadow:inset 0 0 0 1px #0004}
.tree .kept{margin:2px 0}.tree .kept summary{display:flex;align-items:center;gap:6px;min-height:19px;cursor:pointer;list-style:none}.tree .kept summary::before{content:'\\25B8';width:9px;color:var(--muted)}.tree .kept[open] summary::before{content:'\\25BE'}.tree .kept summary span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.tree .kept small{margin-left:auto;color:var(--muted)}.tree .kept label{padding-left:12px}.tree .kept button{flex:none;height:19px;padding:0 5px;border:0;border-radius:3px;background:none;color:var(--accent);cursor:pointer}.tree .kept label button:first-of-type{margin-left:auto}.tree .kept label button{display:none}.tree .kept label:hover button,.tree .kept label:focus-within button{display:inline-block}.tree .keptFoot{padding-left:10px}.tree .keptNote{margin:3px 0;font-size:10.5px;color:var(--muted)}
.tree .f{display:grid;grid-template-columns:72px minmax(0,1fr);cursor:default;min-height:21px}.tree .f select{width:100%;height:19px}.tree .one{display:block}.tree .one button{width:100%;height:20px;border:1px solid var(--line2);border-radius:2px;background:none;color:inherit;cursor:pointer}
input[type=checkbox]{width:12px;height:12px;margin:0;accent-color:var(--accent)}input[type=range]{width:100%;min-width:36px;height:14px;margin:0;accent-color:var(--accent)}input[type=range]{appearance:none;background:none}input[type=range]::-webkit-slider-runnable-track{height:3px;background:var(--line2)}input[type=range]::-webkit-slider-thumb{appearance:none;width:7px;height:13px;margin-top:-5px;border-radius:1px;background:var(--accent)}input[type=range]::-moz-range-track{height:3px;border:0;border-radius:3px;background:var(--line2)}input[type=range]::-moz-range-progress{height:3px;border-radius:3px;background:var(--accent)}input[type=range]::-moz-range-thumb{width:7px;height:13px;box-sizing:border-box;border:1px solid var(--panel);border-radius:1px;background:var(--accent)}
.foot label{display:flex;align-items:center;gap:6px;flex:1 1 130px;max-width:230px;white-space:nowrap}.foot output{min-width:52px;font-variant-numeric:tabular-nums}
.chip{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);display:flex;align-items:center;gap:6px;max-width:calc(100% - 20px);padding:5px 6px 5px 11px;border:1px solid var(--line2);border-radius:2px;background:var(--panel);box-shadow:0 2px 10px #0003;z-index:2}.chip span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.chip button{flex:none;height:20px;padding:0 9px;border:1px solid var(--line2);border-radius:2px;background:none;color:inherit;cursor:pointer}.menu{max-width:75px;border-color:transparent;background:none;cursor:pointer}.menu:hover{background:var(--ws-hover,#8882)}
.read{flex:1 0 100%;min-height:14px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-variant-numeric:tabular-nums;color:var(--muted)}
.bar.line{flex-wrap:nowrap}.bar.line select:not(.menu){max-width:104px;min-width:60px}
.over{position:absolute;left:8px;bottom:6px;max-width:calc(100% - 16px);padding:1px 6px;background:color-mix(in srgb,var(--panel) 82%,transparent)}.over[data-idle],.over:empty{display:none}
.drop{position:absolute;top:2px;z-index:5;display:grid;min-width:128px;padding:3px;border:1px solid var(--line2);background:var(--panel);box-shadow:0 4px 14px #0004}.drop button{height:20px;padding:0 9px 0 20px;border:0;border-radius:2px;background:none;color:inherit;text-align:left;cursor:pointer;position:relative}.drop button[aria-pressed=true]::before{content:'✓';position:absolute;left:6px}.drop hr{width:auto;height:1px;margin:3px 2px}`;
let made=0;
function create({name='main',title='3D view',live=false,move=()=>{},pick=()=>{},centre=()=>{},extras=()=>({}),tools=[],small=false}={}){
 const host=el('div',{className:'es-host'}),shade=host.attachShadow({mode:'open'}),canvas=el('canvas',{className:'es-canvas',id:'es'+(++made),tabIndex:0}),S={...START,...kept[name]};
 for(const [k,v] of Object.entries({position:'absolute',inset:'0',width:'100%',height:'100%',margin:'0',padding:'0',border:'0','border-radius':'0',background:'none','min-height':'0','max-height':'none','max-width':'none','aspect-ratio':'auto',cursor:'grab','touch-action':'none',display:'block',color:'var(--text)'}))canvas.style.setProperty(k,v,'important');
 canvas.setAttribute('role','img');canvas.setAttribute('aria-label',title+'. Drag to turn, Shift and drag to move, wheel to zoom, arrow keys to turn.');host.append(canvas);
 const bar=el('div',{className:'bar'}),stage=el('div',{className:'stage'}),tree=el('div',{className:'tree'}),foot=el('div',{className:'foot'}),read=el('span',{className:'read'});read.setAttribute('role','status');stage.append(el('slot'),tree);shade.append(el('style',{textContent:css}),bar,stage,foot);
 // The windows around must not take these controls for their own settings.
 for(const t of ['input','change','click','submit'])host.addEventListener(t,e=>e.stopPropagation());
 const save=()=>{kept[name]={...S,off:undefined};try{localStorage.setItem(KEY,JSON.stringify(kept))}catch{}};
 let maps3=null,waves3=null,store3=null,cost=0,rows=512,kindOf='',sorted=true,src=null,V=null,pos=[0,0,0],cols=null,run=0,hidden=new Set(),hot=null,marker=null,sweep=0,groups=[],oct='',wellNames=[],texts=[],barKey='',nowMoving=false,treeKey='';
 const shown=()=>host.isConnected&&canvas.checkVisibility()&&canvas.clientWidth>20;
 const seismic=()=>!!src?.arr,outside=()=>!seismic()&&(S.out==='seismic'||S.out==='blend')?'velocity':S.out==='same'?fill():S.out,fill=()=>seismic()?S.fill:S.fill==='seismic'||S.fill==='blend'?'velocity':S.fill;
 const scene=studioScene.create(canvas,{before,after});Object.assign(scene.view,{flat:S.flat,light:S.light});

 /* Frame of the model. A 2D line is drawn as a strip, because its model does not change sideways. */
 function frame(){
  const {c}=src,time=c.domain==='Time'&&seismic(),Lx=Math.max(1,(c.nx-1)*c.dx),line=c.ny<2,w=.16*Lx,bottom=time?(c.ns-1)*c.dt:Math.max(c.maxDepth||0,seismic()?(c.ns-1)*c.dz:0)||1000,step=seismic()?verticalStep(c):bottom/400;
  V={time,line,Lx,y0:line?-w:0,y1:line?w:(c.ny-1)*c.dy,bottom,step,unit:time?'ms':'m',nz:Math.max(2,Math.round(bottom/step)+1)};
  scene.box={lo:[0,V.y0,0],hi:[Lx,V.y1,bottom]};tall();
  const t=performance.now();for(let i=0;i<6;i++){const x=Math.round((c.nx-1)*(i+.37)/6),y=Math.round((c.ny-1)*(i+.61)/6);clock(x,y);column(x,y)}cost=(performance.now()-t)/6;
 }
 const own=()=>{const big=Math.max(V.Lx,V.y1-V.y0);return Math.max(.1,Number((.42*big/V.bottom).toPrecision(2)))};
 const tall=()=>{scene.view.tall=S.tall||own()};
 const at=()=>[pos[0]*src.c.dx,V.line?0:pos[1]*src.c.dy,pos[2]*V.step];
 // From depth in metres to the vertical axis of the scene, for one column.
 function clock(x,y){if(!V.time)return {to:z=>z,from:z=>z};const p=overlayVelocityColumn(src.c,x,y),go=(a,b,v)=>{if(v<=a[0])return b[0];const n=a.length-1;if(v>=a[n])return b[n]+(v-a[n])*(n?(b[n]-b[n-1])/((a[n]-a[n-1])||1):0);let l=0,r=n;while(r-l>1){const m=l+r>>1;if(a[m]<=v)l=m;else r=m}return b[l]+(b[r]-b[l])*(v-a[l])/((a[r]-a[l])||1)};return {to:z=>1000*go(p.cuts,p.times,z),from:t=>go(p.times,p.cuts,t/1000)}}
 const column=(x,y)=>src.c.importGrid?{x,y,bounds:[],bodies:[]}:earthColumn(src.c,x,y);

 /* Pictures of the sections */
 const range=k=>earthRanges[k]||[0,1];let table=null,tableKey='';
 const colours=()=>{const k=val('vpPalette');if(k!==tableKey){tableKey=k;table=Uint8Array.from({length:768},(_,i)=>velocityColor(1500+4100*Math.floor(i/3)/255)[i%3])}return table};
 const tone=()=>({lut:paletteLUT(),scale:num('gain')*Number(val('polarity'))/(src.peak||1)}),shine=()=>num('gain')*Number(val('polarity'));
 let ramp=null,rampKey='';const colourStrip=()=>{const t=paletteLUT(),k=val('palette')+t.slice(0,3)+t.slice(-3)+t[384];if(k!==rampKey){rampKey=k;ramp=new Uint8Array(1024).fill(255);for(let i=0;i<256;i++)for(let j=0;j<3;j++)ramp[i*4+j]=t[i*3+j]}return ramp};
 const lookKey=()=>[val('palette'),num('gain'),val('polarity'),val('vpPalette'),JSON.stringify(earthRanges),num('io')].join();
 /* A section is a list of columns: an inline, a crossline, or a line between any two points. */
 function cutOf(axis,i){const {c}=src;return {axis,i,key:axis+'/'+i,n:axis===2?c.nx:axis?c.nx:c.ny,rows:axis===2?c.ny:V.nz,at:axis===2?null:axis?u=>[clip(u*(c.nx-1),c.nx),i]:u=>[i,V.line?0:clip(u*(c.ny-1),c.ny)]}}
 const offsetNow=()=>src.c.nout>1?clip(num('io')||0,src.c.nout):0;
 // Size of the picture of a section. Rough pictures follow the pointer.
 function sized(q,kind,rough){
  const seis=kind==='seismic'||kind==='blend',prop=kind!=='seismic',flat=q.axis===2,nu=q.n,nv=q.rows,grid=prop&&!!cols&&(flat||cost*Math.min(nu,420)>(rough?25:260));
  return {grid,w:Math.max(2,Math.min(nu,prop?rough?90:flat?160:grid&&!polished.has(q.key)?200:grid?420:Math.max(40,Math.min(420,260/cost)):rough?flat?320:512:2048)|0),h:Math.max(2,Math.min(flat?nv:prop&&!seis?Math.max(nv,300):Math.min(nv,seis?rows:nv),prop?rough?130:flat?160:420:rough?flat?320:512:2048)|0)};
 }
 // Seismic pictures hold amplitudes, and the graphics card colours them. A part of a section is u0, u1, v0, v1.
 function* paint(q,kind,{w,h,grid},part=[0,1,0,1]){
  const {c,arr}=src,flat=q.axis===2,ny=c.ny,off=offsetNow(),[u0,u1,v0,v1]=part;
  if(kind==='seismic'){
   const values=new Float32Array(w*h),k0=1/(src.peak||1),ns=c.ns;let work=0;
   if(flat){const k=q.i;if(k<ns)for(let j=0;j<h;j++){const y=clip((v0+j/(h-1)*(v1-v0))*(ny-1),ny);for(let i=0;i<w;i++)values[j*w+i]=arr[index3(clip((u0+i/(w-1)*(u1-u0))*(c.nx-1),c.nx),y,off)+k]*k0;if((work+=w)>3e4){work=0;yield}}}
   else{const first=v0*V.bottom/V.step,span=(v1-v0)*V.bottom/V.step,thick=Math.max(1,Math.ceil(span/(h-1)-1e-9));
    for(let i=0;i<w;i++){const [x,y]=q.at(u0+i/(w-1)*(u1-u0)),a=index3(x,y,off);for(let j=0;j<h;j++){const k=Math.round(first+j/(h-1)*span);if(k>=ns)break;let s=arr[a+k];if(thick>1)for(let m=k+1,e=Math.min(ns,k+thick);m<e;m++){const t=arr[a+m];if((t<0?-t:t)>(s<0?-s:s))s=t}values[j*w+i]=s*k0}if((work+=h*thick)>2e5){work=0;yield}}}
   return {width:w,height:h,values};
  }
  const seis=kind==='blend',prop=seis?'velocity':kind,data=new Uint8Array(w*h*4).fill(255),{scale}=tone(),map=colours(),[lo,hi]=range(prop),thick=flat?1:Math.max(1,Math.ceil((q.rows-1)/(h-1)-1e-9));
  for(let i=0;i<w;i++){
   const u=u0+i/(w-1)*(u1-u0),here=flat?null:q.at(u);let at0=seis&&!flat?index3(here[0],here[1],off):0,col=null,t=null,last=-1;
   for(let j=0;j<h;j++){
    const v=v0+j/(h-1)*(v1-v0),x=flat?clip(u*(c.nx-1),c.nx):here[0],y=flat?clip(v*(ny-1),ny):here[1],z=flat?q.i*V.step:v*V.bottom,o=(j*w+i)*4;if(seis&&flat)at0=index3(x,y,off);
    if(y!==last){last=y;const mine=cache.get(y*c.nx+x);if(mine){col=mine.col;t=mine.t}else if(grid){const n=(V.line?0:clip(y/Math.max(1,ny-1)*(cols.gy-1),cols.gy))*cols.gx+clip(x/Math.max(1,c.nx-1)*(cols.gx-1),cols.gx);col=cols.raw[n];t=cols.clock[n]}else{col=column(x,y);t=clock(x,y)}}
    const m3=byte((earthProperty(prop,c,col,t.from(z))-lo)/(hi-lo||1))*3;let r=map[m3],g=map[m3+1],b=map[m3+2];
    if(seis){const k=Math.round(z/V.step);if(k<c.ns){let s=arr[at0+k];if(thick>1){const e=Math.min(c.ns,k+thick);for(let m=k+1;m<e;m++)if(Math.abs(arr[at0+m])>Math.abs(s))s=arr[at0+m]}const a=lim(s*scale,-1,1),m=Math.abs(a)*.85,e=a>0?20:250;r+=(e-r)*m;g+=(e-g)*m;b+=(e-b)*m}}
    data[o]=r;data[o+1]=g;data[o+2]=b;
   }
   yield;
  }
  return {width:w,height:h,data};
 }
 const finish=g=>{let q;do q=g.next();while(!q.done);return q.value};
 // Long work in short steps, so that the view keeps moving. It stops as soon as its result is no longer wanted.
 async function slowly(g,wanted){let last=performance.now();for(;;){const q=g.next();if(q.done)return wanted()?q.value:null;if(performance.now()-last>9){await rest();if(!wanted())return null;last=performance.now()}}}
 // Columns that take long to find are found while nothing else happens, first for the sections and faces on view.
 const cache=new Map(),polished=new Set();
 async function polish(id){
  if(cost*300<30)return;const {c}=src,list=[];for(const a of [1,0])if(on(a))list.push([a,pos[a]]);if(S.block)for(const a of [1,0])list.push([a,near[a]>0?[c.nx,c.ny][a]-1:0]);let last=performance.now(),done=false;
  for(const [a,i] of list){const mark=a+'/'+i;if(polished.has(mark)||V.line&&a===1&&i)continue;const n=a?c.nx:c.ny,jump=Math.max(1,(n-1)/419);for(let u=0;u<n;u+=jump){const x=a?clip(u,c.nx):i,y=a?i:clip(u,c.ny),k=y*c.nx+x;if(!cache.has(k))cache.set(k,{col:column(x,y),t:clock(x,y)});if(performance.now()-last>12){await rest();if(id!==run)return;if(grab){await new Promise(r=>setTimeout(r,250));if(id!==run)return}last=performance.now()}}polished.add(mark);done=true;planes();block()}
  if(cache.size>4000){cache.clear();polished.clear()}return done;
 }
 const index3=(x,y,o)=>index(src.c,x,y,o)*src.c.ns;
 const pictures=new Map(),jobs=new Map(),span=(a,b,n)=>[(n-1)/n/((b-a)||1),.5/n-a*(n-1)/n/((b-a)||1)];
 const mapped=(q,w,h,[u0,u1,v0,v1]=[0,1,0,1])=>{
  const X=(n)=>span(u0*V.Lx,u1*V.Lx,n),W=V.y1-V.y0,Y=(n,a,b)=>span(V.y0+a*W,V.y0+b*W,n),Z=span(v0*V.bottom,v1*V.bottom,h);
  if(q.axis===2)return [[X(w)[0],0,0,X(w)[1]],[0,Y(h,v0,v1)[0],0,Y(h,v0,v1)[1]]];if(q.axis===0)return [[0,Y(w,u0,u1)[0],0,Y(w,u0,u1)[1]],[0,0,Z[0],Z[1]]];if(q.axis===1)return [[X(w)[0],0,0,X(w)[1]],[0,0,Z[0],Z[1]]];
  // Along any line: the share of the way from its first to its second end.
  const [a,b]=q.ends,d=[b[0]-a[0],b[1]-a[1]],l=d[0]*d[0]+d[1]*d[1]||1,s=span(u0,u1,w);return [[s[0]*d[0]/l,s[0]*d[1]/l,0,s[1]-s[0]*(a[0]*d[0]+a[1]*d[1])/l],[0,0,Z[0],Z[1]]];
 };
 function picture(name,q,rough,kind=fill()){
  if(q.axis===2&&kind!=='seismic'&&!cols)return null;
  const seis=kind==='seismic'||kind==='blend',size=sized(q,kind,rough),key=[q.key,kind,kind==='seismic'?num('io'):lookKey(),kind==='seismic'?'':[!!cols,cols?.stage,polished.has(q.key)],seis?[size.w,size.h]:''].join('|'),k=pictures.get(name),wide={n:q.n,rows:q.rows};
  if(k?.key===key&&k.arr===src.arr&&k.c===src.c){if(!rough)jobs.delete(name);return k}
  const keep=image=>{const r={key,q:q.key,kind,arr:src.arr,c:src.c,image,map:mapped(q,image.width,image.height),wide};pictures.set(name,r);return r},run=()=>paint(q,kind,size);
  // A large picture is drawn coarse at once and replaced when it is ready.
  if(!rough&&kind==='seismic'&&(q.axis===2?size.w*size.h*4:size.w*q.rows)>8e5){
   if(jobs.get(name)!==key){jobs.set(name,key);const now=src;slowly(run(),()=>jobs.get(name)===key&&src===now).then(image=>{if(!image||jobs.get(name)!==key||src!==now)return;keep(image);planes();block();tools3?.redraw()})}
   if(k?.q===q.key&&k.kind===kind&&k.arr===src.arr&&k.c===src.c)return k;return picture(name+'r',q,true,kind);
  }
  if(!rough)jobs.delete(name);return keep(finish(run()));
 }
 // How the picture of a section is coloured.
 const dress=pic=>pic.image.values?{lut:colourStrip(),gain:shine()}:{};
 const outer=(axis,i)=>picture('o'+axis,cutOf(axis,i),false,outside());
 // Faces that stay where they are keep their place in the memory of the graphics card.
 const kept3=new Map(),face=(id,q)=>{const k=q.flat().join(),o=kept3.get(id);if(o?.k===k)return o.f;const f=studioScene.faces([q]);kept3.set(id,{k,f});return f};
 const corners=(axis,p)=>{const {lo,hi}=scene.box;return axis===0?[[p,lo[1],lo[2]],[p,hi[1],lo[2]],[p,hi[1],hi[2]],[p,lo[1],hi[2]]]:axis===1?[[lo[0],p,lo[2]],[hi[0],p,lo[2]],[hi[0],p,hi[2]],[lo[0],p,hi[2]]]:[[lo[0],lo[1],p],[hi[0],lo[1],p],[hi[0],hi[1],p],[lo[0],hi[1],p]]};
 const names=['xl','il','z'],on=a=>S[names[a]];
 function planes(rough=false){
  if(!src)return;const p=at();
  for(const a of [0,1,2]){
   const id=names[a];if(!on(a)){scene.set(id,null);scene.set(id+'f',null);scene.set(id+'D',null);continue}
   const cut=cutOf(a,pos[a]),pic=picture(String(a),cut,rough),q=corners(a,p[a]);if(!pic){scene.set(id,null);edge(a,q);continue}const {image,map}=pic,D3=scene.items.get(id+'D');scene.set(id,{kind:'mesh',...face(id,q),image,map,...dress(pic),flat:true,at:p,lift:1});if(D3)D3.mark?.startsWith(detailKey(cut))?Object.assign(D3,dress(D3)):scene.set(id+'D',null);edge(a,q);
  }
  cutting();
 }
 const edge=(a,q=corners(a,at()[a]))=>{const t=tones[names[a]],w=hot===a?3:1.4;scene.set(names[a]+'f',{kind:'line',data:studioScene.lines(q.map((v,i)=>[v,q[(i+1)%4],t,w])),push:1e-3})};

 /* The corner in front of the sections is taken away, so that the beds and the block open on them. */
 let near=[1,1];
 function cutBox(){
  if(!src||!S.cut||!(S.il||S.xl||S.z))return null;const p=at(),{lo,hi}=scene.box,e=hi.map((v,i)=>(v-lo[i])*1e-3),a=[lo[0]-e[0]*9,lo[1]-e[1]*9,lo[2]-e[2]*9],b=[hi[0]+e[0]*9,hi[1]+e[1]*9,hi[2]+e[2]*9];
  if(S.xl){if(near[0]>0)a[0]=p[0]+e[0]*.2;else b[0]=p[0]-e[0]*.2}if(S.il){if(near[1]>0)a[1]=p[1]+e[1]*.2;else b[1]=p[1]-e[1]*.2}if(S.z)b[2]=p[2]-e[2]*.2;return [a,b];
 }
 function cutting(){const k=cutBox();for(const it of scene.items.values())if(it.open!==undefined)it.cut=k;}
 function before(cam){
  if(!src)return;const n=[cam.back[0]>=0?1:-1,cam.back[2]>=0?1:-1,cam.back[1]>=0?1:-1],key=n.join();
  if(n[0]!==near[0]||n[1]!==near[1]){near=n;cutting()}
  if(key!==oct){oct=key;cage(n);if(S.block)block(n)}
 }
 function cage(n){
  if(!src)return;const {lo,hi}=scene.box,dark=document.documentElement.dataset.theme==='dark'&&S.back!=='White'||S.back==='Black',ink=dark?[.62,.68,.75,.75]:[.3,.36,.43,.75],soft=dark?[.62,.68,.75,.2]:[.3,.36,.43,.2],out=[],put=(a,b,c,w)=>out.push([a,b,c,w]);
  if(!S.axes){scene.set('cage',null);return}
  // Walls behind the model, seen from the viewer: the far side of each axis.
  const far=[n[0]>0?lo[0]:hi[0],n[1]>0?lo[1]:hi[1],n[2]>0?hi[2]:lo[2]],tick=[0,1,2].map(i=>nice(hi[i]-lo[i],i===2?5:6));
  for(let a=0;a<3;a++)for(const b of [0,1,2])if(a!==b){const c=3-a-b;for(let v=Math.ceil(lo[b]/tick[b])*tick[b];v<=hi[b];v+=tick[b]){const p=[0,0,0],q=[0,0,0];p[a]=q[a]=far[a];p[b]=q[b]=v;p[c]=lo[c];q[c]=hi[c];put(p,q,soft,.6)}}
  for(let a=0;a<3;a++)for(const s of [0,1])for(const t of [0,1]){const p=[0,0,0],q=[0,0,0],b=(a+1)%3,c=(a+2)%3;p[a]=lo[a];q[a]=hi[a];p[b]=q[b]=s?hi[b]:lo[b];p[c]=q[c]=t?hi[c]:lo[c];if(p[b]===far[b]||p[c]===far[c])put(p,q,ink,.7)}
  scene.set('cage',{kind:'line',data:studioScene.lines(out),push:-1e-4});
 }
 function block(n=near){
  for(const a of [0,1,2])if(!S.block||!src)scene.set('face'+a,null);if(!S.block||!src)return;const {c}=src,{lo,hi}=scene.box,side=[n[0]>0,n[1]>0,!(n[2]>0)];
  for(const a of [0,1,2]){const last=[c.nx,c.ny,V.nz][a]-1,i=side[a]?last:0,pic=outer(a,i),q=corners(a,side[a]?hi[a]:lo[a]);if(!pic)continue;const {image,map}=pic;scene.set('face'+a,{kind:'mesh',...face('face'+a,q),image,map,...dress(pic),matte:true,open:1,cut:cutBox()})}
 }

 /* Columns of the earth model: a coarse grid at once, then a finer one in short steps. */
 const rest=()=>new Promise(r=>setTimeout(r));
 async function sample(gx,gy,id){
  const {c}=src,line=V.line,n=gx*gy,raw=new Array(n),tick=new Array(n);let last=performance.now();
  for(let j=0;j<gy;j++)for(let i=0;i<gx;i++){const k=j*gx+i;if(line&&j){raw[k]=raw[i];tick[k]=tick[i];continue}const x=i/(gx-1)*(c.nx-1),y=gy>1&&!line?j/(gy-1)*(c.ny-1):0;raw[k]=column(c.importGrid?Math.round(x):x,c.importGrid?Math.round(y):y);tick[k]=clock(c.importGrid?Math.round(x):x,c.importGrid?Math.round(y):y);if(performance.now()-last>14){await rest();if(id!==run)return null;last=performance.now()}}
  const X=i=>i/(gx-1)*V.Lx,Y=j=>V.y0+j/(gy-1)*(V.y1-V.y0);return {gx,gy,X,Y,raw,clock:tick};
 }
 async function beds(){
  const id=++run,{c}=src;try{
   const line=V.line,few=Math.max(2,Math.min(26,c.nx)),start=performance.now(),a=await sample(few,line?2:Math.max(2,Math.min(26,c.ny)),id);if(!a)return;cols=a;shapes();planes();block();
   const each=(performance.now()-start)/(a.gx*(line?1:a.gy)),room=live?2600:1500,slow=studioScene.gpu()?.slow,most=Math.min(line?600:slow?70:150,Math.max(few,Math.floor(line?room/each:Math.sqrt(room/each)))),gx=Math.max(2,Math.min(c.nx,most)),gy=line?2:Math.max(2,Math.min(c.ny,most));
   if(gx>a.gx||gy>a.gy){const b=await sample(gx,gy,id);if(!b)return;cols=b}cols.full=true;cols.stage=2;shapes();planes();block();if(S.volume)volume();await polish(id);if(id!==run)return;
   // A last, finer grid where there is something to gain.
   const room2=live?9000:6000,top=Math.min(line?600:slow?110:170,Math.floor(line?room2/each:Math.sqrt(room2/each))),hx=Math.max(2,Math.min(c.nx,top)),hy=line?2:Math.max(2,Math.min(c.ny,top));if(hx*hy>1.6*cols.gx*cols.gy){const b=await sample(hx,hy,id);if(!b)return;cols=b;cols.full=true;cols.stage=3;shapes();planes();block();if(S.volume)volume()}
  }catch(e){if(id===run){cols=null;note(e.message)}}
 }
 const layerName=(c,k)=>k===0&&c.water>0?'Seabed':c.regional?.horizons?.[k]?.name||'Top of layer '+(k+1);
 // Beds and bodies from the columns.
 function shapes(){
  if(!cols||!src)return;const {c}=src,{gx,gy,X,Y,raw,clock:tick}=cols,n=gx*gy,count=Math.max(0,...raw.map(r=>r.bounds.length));groups=[];const live2=new Set(),mark=[c.structure,count,c.geoHistory||'',c.importGrid?.name||''].join();if(mark!==kindOf){kindOf=mark;hidden=new Set();known.delete(c.importGrid);sorted=false}const strength=[];
  if(c.importGrid)(c.importGrid.rocks?rocky:cubes)(live2);else for(let k=0;k<count;k++){
   const z=new Float32Array(n),gone=new Float32Array(n);let mid=0,m=0;for(let i=0;i<n;i++){const b=raw[i].bounds,t=tick[i];z[i]=b[k]===undefined?NaN:Math.min(V.bottom,t.to(b[k]));gone[i]=k&&b[k]-b[k-1]<.6||b[k]>=(c.maxDepth||1e9)-1e-3?1:0;}
   // The rock below the bed, where the bed is present.
   for(let i=0;i<n&&m<9;i+=Math.max(1,Math.floor(n/40))){const b=raw[i].bounds;if(b[k]===undefined||gone[i])continue;mid+=earthMaterial(c,{...raw[i],bodies:[],history:null},b[k]+Math.max(.1,((b[k+1]??c.maxDepth)-b[k])/2))[0];m++}strength.push(m?mid/m:NaN);
   const v=m?mid/m:2000,id='bed'+k;let value=null;const how=S.surf==='amplitude'&&!seismic()?'rock':S.surf;
   if(how!=='rock'&&how!=='plain'){value=new Float32Array(n);if(how==='amplitude'){const s=tone().scale;for(let i=0;i<n;i++){const x=clip((i%gx)/(gx-1)*(c.nx-1),c.nx),y=V.line?0:clip(Math.floor(i/gx)/(gy-1)*(c.ny-1),c.ny),q=clip(z[i]/V.step,c.ns),o=index3(x,y,c.nout>1?clip(num('io')||0,c.nout):0);let top=0;for(let j=Math.max(0,q-2);j<=Math.min(c.ns-1,q+2);j++)if(Math.abs(src.arr[o+j])>Math.abs(top))top=src.arr[o+j];value[i]=.5+.5*lim(top*s,-1,1)}}
    else{const q=how==='depth'?z:z.map((d,i)=>{const b=raw[i].bounds;return b[k]===undefined?NaN:tick[i].to(b[k+1]??c.maxDepth)-d});let a=Infinity,b=-Infinity;for(let i=0;i<n;i++)if(!gone[i]&&q[i]===q[i]){a=Math.min(a,q[i]);b=Math.max(b,q[i])}for(let i=0;i<n;i++)value[i]=(q[i]-a)/((b-a)||1)}}
   const g=studioScene.surface(gx,gy,X,Y,z,value,gone);if(!g.index.length)continue;const [lo,hi]=range('velocity'),q=byte((v-lo)/(hi-lo))*3,t=colours(),color=how==='plain'?[.72,.72,.7]:[t[q]/255,t[q+1]/255,t[q+2]/255];
   groups.push({id,name:layerName(c,k),color,type:'bed',v,z,gone});live2.add(id);scene.set(id,{kind:'mesh',...g,color,open:1,contour:S.contour?nice(V.bottom,25):0,alpha:S.alpha,show:!S.block&&S.layers&&!hidden.has(id),at:[V.Lx/2,(V.y0+V.y1)/2,z[n>>1]],image:value?{width:256,height:1,data:strip(how)}:null});
  }
  // Of many beds the ones with the largest change of velocity are shown first. All of them stay in the list.
  if(!sorted&&count>10){strength.map((v,k)=>[k,k?Math.abs(v-strength[k-1])||0:1e9]).sort((a,b)=>b[1]-a[1]).slice(8).forEach(([k])=>hidden.add('bed'+k));for(const g of groups)scene.patch(g.id,{show:!S.block&&S.layers&&!hidden.has(g.id)})}sorted=true;
  if(!c.importGrid)bodies(live2);
  for(const id of [...scene.items.keys()])if(/^(bed|body)/.test(id)&&!live2.has(id))scene.set(id,null);cutting();fillTree();maps3?.draw();
 }
 const strip=how=>{const t=how==='amplitude'?paletteLUT():colours(),o=new Uint8Array(1024).fill(255);for(let i=0;i<256;i++)for(let j=0;j<3;j++)o[i*4+j]=t[i*3+j];return o};
 function shape(id,name,f,nz,z0,dz,level,v,live2,more={}){
  const {gx,gy,X,Y}=cols,g=studioScene.solid(f,gx,gy,nz,level,([i,j,k])=>[X(lim(i,0,gx-1)),Y(lim(j,0,gy-1)),z0+(k+.5)*dz]);if(!g||!g.index.length)return;
  const [lo,hi]=range('velocity'),q=byte((v-lo)/(hi-lo))*3,t=colours(),color=[t[q]/255,t[q+1]/255,t[q+2]/255];groups.push({id,name,color,type:'body',v,...more});live2.add(id);scene.set(id,{kind:'mesh',...g,color,closed:true,open:1,alpha:1,show:!S.block&&S.bodies&&!hidden.has(id)});
 }
 const known=new Set(),spread=(f,gx,gy,nz)=>{for(const [n,s,other,o] of [[gx,nz,gy,gx*nz],[gy,gx*nz,gx,nz]]){if(n<4)continue;const t=new Float32Array(n);for(let b=0;b<other;b++)for(let k=0;k<nz;k++){const from=b*o+k;for(let i=0;i<n;i++)t[i]=f[from+i*s];for(let i=0;i<n;i++)f[from+i*s]=.25*t[Math.max(0,i-1)]+.5*t[i]+.25*t[Math.min(n-1,i+1)]}}return f};
 function bodies(live2){
  const {c}=src,{gx,gy,raw,clock:tick}=cols,sets=new Map();
  raw.forEach((r,n)=>{for(const b of r.bodies){const name=b.owner?.label||b.owner?.name||(b.absolute?'Body':'Fluid or feature');let g=sets.get(name);if(!g)sets.set(name,g={name,list:[],lo:Infinity,hi:-Infinity,v:0,w:0});const a=tick[n].to(b.top),e=Math.min(V.bottom,tick[n].to(b.base));if(!(e>a))continue;g.list.push([n,a,e]);g.lo=Math.min(g.lo,a);g.hi=Math.max(g.hi,e);const v=b.absolute?b.v:earthMaterial(c,r,(b.top+b.base)/2)[0];g.v+=v*(e-a);g.w+=e-a}});
  const list=[...sets.values()].filter(g=>g.w>0).sort((a,b)=>b.w-a.w).slice(0,14);
  list.forEach((g,i)=>{const id='body:'+g.name;if(g.w>.22*gx*gy*V.bottom){if(!known.has(id))hidden.add(id)}known.add(id);const pad=(g.hi-g.lo)*.03+1e-3,nz=cols.full?Math.round(lim(5e5/(gx*gy),24,72)):24,z0=g.lo-pad,dz=(g.hi-g.lo+2*pad)/nz,f=new Float32Array(gx*gy*nz);
   for(const [n,a,b] of g.list)for(let k=Math.max(0,Math.floor((a-z0)/dz));k<=Math.min(nz-1,Math.floor((b-z0)/dz));k++)f[n*nz+k]+=lim((Math.min(b,z0+(k+1)*dz)-Math.max(a,z0+k*dz))/dz,0,1);
   if(cols.full)spread(f,gx,gy,nz);shape(id,g.name,f,nz,z0,dz,.38,g.v/g.w,live2,{lo:g.lo,hi:g.hi,size:g.w/(gx*gy)*V.Lx*(V.line?1:V.y1-V.y0)})});
 }
 // A grid has no beds: its fast rock, such as salt, is drawn as a body.
 // A detailed earth knows the rock of every cell. Its bodies are made once, in the background.
 function rocky(live2){
  const {c}=src,g=c.importGrid,job=studioRockBodies.build(g),{gx,gy,X,Y,clock:tick}=cols,col=(x,y)=>lim(Math.round(y/Math.max(1,g.ny-1)*(gy-1)),0,gy-1)*gx+lim(Math.round(x/(g.nx-1)*(gx-1)),0,gx-1);if(!known.has(g))job.told=false;
  if(!job.ready){const id=run;job.done.then(()=>{if(id===run&&src?.c===c&&cols)shapes()}).catch(e=>note(e.message));return}
  if(!job.tops?.length){const seabed=new Float32Array(gx*gy),none=new Float32Array(gx*gy);let wet=0;for(let j=0;j<gy;j++)for(let i=0;i<gx;i++){const x=Math.round(i/(gx-1)*(g.nx-1)),y=g.ny>1?Math.round(j/(gy-1)*(g.ny-1)):0,o=(y*g.nx+x)*g.nz;let k=0;while(k<g.nz&&g.rocks[o+k]===0)k++;if(k)wet++;seabed[j*gx+i]=k}
  if(wet>gx*gy*.02){for(let t=0;t<2;t++)spread(seabed,gx,gy,1);for(let i=0;i<seabed.length;i++)seabed[i]=tick[i].to(Math.max(0,(seabed[i]-.5)*g.dz));const s=studioScene.surface(gx,gy,X,Y,seabed,null,none);if(s.index.length){if(!known.has(g))hidden.add('bed0');groups.push({id:'bed0',name:'Seabed',color:[.45,.55,.6],type:'bed',v:1700,z:seabed,gone:none});live2.add('bed0');scene.set('bed0',{kind:'mesh',...s,color:[.45,.55,.6],open:1,contour:S.contour?nice(V.bottom,25):0,alpha:S.alpha,show:visible(groups.at(-1)),at:[V.Lx/2,(V.y0+V.y1)/2,seabed[seabed.length>>1]]})}}}
  // The horizons follow when they are ready. The strongest one is shown at first where no salt fills the corner.
  if(!job.tops){const id=run;studioRockBodies.horizons(g,job).then(list=>{job.tops=list;if(id===run&&src?.c===c&&cols)shapes()}).catch(()=>{job.tops=[]})}
  else for(const b of job.tops){const bid='bed'+b.k,z=new Float32Array(gx*gy),gone=new Float32Array(gx*gy);for(let j=0;j<gy;j++)for(let i=0;i<gx;i++){const n=j*gx+i,v=b.z[(g.ny>1?Math.round(j/(gy-1)*(g.ny-1)):0)*g.nx+Math.round(i/(gx-1)*(g.nx-1))];z[n]=v===v?tick[n].to(v):NaN;gone[n]=v===v?0:1}
   let value=null;const how=S.surf==='amplitude'&&!seismic()?'rock':S.surf;if(how==='depth'||how==='thick'||how==='amplitude'){value=new Float32Array(gx*gy);const under=job.tops.find(q=>q.k>b.k);let p=Infinity,q=-Infinity;for(let j=0;j<gy;j++)for(let i=0;i<gx;i++){const n=j*gx+i;if(gone[n])continue;if(how==='amplitude'){const x=clip(i/(gx-1)*(c.nx-1),c.nx),y=V.line?0:clip(j/(gy-1)*(c.ny-1),c.ny),s=clip(z[n]/V.step,c.ns),o=index3(x,y,c.nout>1?clip(num('io')||0,c.nout):0);let top=0;for(let m=Math.max(0,s-2);m<=Math.min(c.ns-1,s+2);m++)if(Math.abs(src.arr[o+m])>Math.abs(top))top=src.arr[o+m];value[n]=lim(.5+.5*top*tone().scale,0,1)}else{const w=under?.z[(g.ny>1?Math.round(j/(gy-1)*(g.ny-1)):0)*g.nx+Math.round(i/(gx-1)*(g.nx-1))];value[n]=how==='depth'?z[n]:w===w&&w!==undefined?tick[n].to(w)-z[n]:0;p=Math.min(p,value[n]);q=Math.max(q,value[n])}}if(how!=='amplitude')for(let n=0;n<value.length;n++)value[n]=(value[n]-p)/((q-p)||1)}
   const s=studioScene.surface(gx,gy,X,Y,z,value,gone);if(!s.index.length)continue;const color=how==='plain'?[.72,.72,.7]:b.color;if(!job.told&&(job.list.some(q=>q.name==='Salt'&&q.share>.03)||b.k!==job.tops[Math.floor(job.tops.length/2)].k))hidden.add(bid);
   groups.push({id:bid,name:b.name,color,type:'bed',rock:true,v:2500,z,gone});live2.add(bid);scene.set(bid,{kind:'mesh',...s,color,open:1,within:S.block,contour:S.contour?nice(V.bottom,25):0,alpha:S.alpha,show:visible(groups.at(-1)),at:[V.Lx/2,(V.y0+V.y1)/2,z[z.length>>1]||0],image:value?{width:256,height:1,data:strip(how)}:null})}
  if(job.tops)job.told=true;
  for(const s of job.list){const color=studioEarthLibrary.color(s.rock);const own=!known.has(g)&&earthModels.recipes[earthModels.parse(g.benchmarkId||g.origin)?.name]?.show;if(own?!own.includes(s.name):!known.has(g)&&s.name==='Sand'&&s.share>.12)hidden.add(s.id);groups.push({id:s.id,name:s.name,color,type:'body',rock:true,v:c.importGrid.values[0]});live2.add(s.id);
   scene.set(s.id,{kind:'mesh',data:studioRockBodies.place(s,x=>x/(g.nx-1)*V.Lx,y=>V.line?V.y0+lim(y,0,1)*(V.y1-V.y0):V.y0+y/(g.ny-1)*(V.y1-V.y0),(x,y,z)=>tick[col(x,y)].to(lim(z,0,g.nz-1)*g.dz)),index:s.index,color,closed:true,open:1,within:S.block,alpha:1,show:visible(groups.at(-1))})}
  known.add(g);document.dispatchEvent(new Event('studio-bodies'));
 }
 const visible=g=>!hidden.has(g.id)&&(S.block?!!g.rock&&S[g.type==='bed'?'layers':'bodies']&&!!cutBox():S[g.type==='bed'?'layers':'bodies']);
 function cubes(live2){
  const {c}=src,g=c.importGrid,{gx,gy,raw,clock:tick}=cols,nz=64,dz=V.bottom/nz,f=new Float32Array(gx*gy*nz),all=[];for(let n=0;n<gx*gy;n++)for(let k=0;k<nz;k++){const v=earthProperty('velocity',c,raw[n],tick[n].from((k+.5)*dz));f[n*nz+k]=v;if(!(n%7))all.push(v)}
  all.sort((a,b)=>a-b);const q=t=>all[Math.floor(t*(all.length-1))];let level=4300,share=all.filter(v=>v>level).length/all.length;if(share<.001||share>.4){level=q(.93);share=.07}const top=q(1);if(!(top>level))return;
  for(let i=0;i<f.length;i++)f[i]=lim((f[i]-level)/(top-level)*4,-.5,1)+.5;shape('body0','Vp above '+Math.round(level).toLocaleString('en')+' m/s',f,nz,0,dz,.5,(level+top)/2,live2);
 }

 /* The whole cube */
 let cubeKey=null,cubeJob='';
 function* fillCube(signed,kind,[x,y,z],gain=1){
  const {c,arr}=src,values=new Uint8Array(x*y*z);let work=0;
  if(signed){const off=offsetNow(),k0=127.5*gain/(src.peak||1),edges=Array.from({length:z+1},(_,k)=>Math.min(c.ns,Math.floor(k*V.nz/z)));
   for(let j=0;j<y;j++)for(let i=0;i<x;i++){const o=index3(clip(i*(c.nx-1)/(x-1),c.nx),V.line?0:clip(j*(c.ny-1)/(y-1),c.ny),off);let to=j*x+i;for(let k=0;k<z;k++,to+=x*y){let v=0;for(let q=edges[k],e=Math.max(q+1,edges[k+1]);q<e&&q<c.ns;q++){const s=arr[o+q];if((s<0?-s:s)>(v<0?-v:v))v=s}const b=127.5+v*k0;values[to]=b<0?0:b>255?255:b}if((work+=c.ns)>1e5){work=0;yield}}}
  else{const [lo,hi]=range(kind);for(let n=0;n<x*y;n++){for(let k=0;k<z;k++)values[k*y*x+n]=byte((earthProperty(kind,c,cols.raw[n],cols.clock[n].from((k+.5)/z*V.bottom))-lo)/(hi-lo||1));if(++work>20){work=0;yield}}}
  return values;
 }
 // The box in which the volume is shown, as shares of the model.
 const probe=()=>S.box||[0,1,0,1,0,1],probeBox=()=>{const {lo,hi}=scene.box,b=probe();return [0,1].map(e=>lo.map((v,i)=>v+b[2*i+e]*(hi[i]-v)))};
 function knobs(){if(!S.volume||!S.box||!src)return [];const [a,b]=probeBox(),m=a.map((v,i)=>(v+b[i])/2);return [0,1,2,3,4,5].filter(k=>!(V.line&&(k>>1)===1)).map(k=>{const p=[...m];p[k>>1]=(k&1?b:a)[k>>1];return [k,p]})}
 function probing(){
  if(!S.volume||!S.box||!src){scene.set('probe',null);scene.set('knobs',null);return}const [a,b]=probeBox(),seg=[];for(let i=0;i<3;i++)for(const s of [0,1])for(const t of [0,1]){const p=[...a],q=[...a],j=(i+1)%3,k=(i+2)%3;q[i]=b[i];p[j]=q[j]=s?b[j]:a[j];p[k]=q[k]=t?b[k]:a[k];seg.push([p,q,[.9,.55,.1],1.3])}
  scene.set('probe',{kind:'line',data:studioScene.lines(seg),push:1e-3});scene.set('knobs',{kind:'point',data:studioScene.points(knobs().map(([,p])=>[p,[.95,.6,.05],13])),over:true});
 }
 function volume(){
  probing();if(!S.volume||!src){scene.set('volume',null);cubeKey=null;cubeJob='';return}
  const {c,arr}=src,kind=fill()==='blend'?'seismic':fill(),signed=kind==='seismic',key=[kind,signed?'':cols?.stage,signed?'':JSON.stringify(earthRanges),num('io')].join('|'),it=scene.items.get('volume');
  if(cubeKey&&cubeKey.key===key&&cubeKey.arr===arr&&cubeKey.c===c)return showCube(cubeKey,signed);if(!signed&&!cols)return;
  if(it&&(cubeKey?.arr!==arr||cubeKey?.c!==c||cubeKey.signed!==signed))scene.set('volume',null);
  if(cubeJob===key)return;cubeJob=key;const g=studioScene.gpu(),cap=Math.min(g?.slow?72:288,g?.cube||256),dims=signed?[Math.min(c.nx,cap),V.line?2:Math.min(c.ny,cap),Math.min(V.nz,g?.slow?96:Math.min(320,g?.cube||256))]:[cols.gx,cols.gy,128],now=src;
  if(!it)note('Preparing the volume…');slowly(fillCube(signed,kind,dims),()=>cubeJob===key&&src===now&&S.volume).then(values=>{if(cubeJob===key)cubeJob='';if(!values)return;cubeKey={key,arr,c,signed,values,dims};showCube(cubeKey,signed);note(hints)});
 }
 function showCube({values,dims},signed){
  const {lo,hi}=scene.box,[a,b]=probeBox(),lut=signed?colourStrip():pictures.get('lut')?.mark===val('vpPalette')?pictures.get('lut').data:strip('');if(!signed)pictures.set('lut',{mark:val('vpPalette'),data:lut});const old=scene.items.get('volume')?.image,image=old?.data===lut?old:{width:256,height:1,data:lut};
  scene.set('volume',{kind:'volume',values,dims,lo:a,hi:b,origin:lo,size:hi.map((v,i)=>v-lo[i]),signed,window:signed?[S.thin*.9,1]:[Math.min(S.from,S.to),Math.max(S.from,S.to)],opacity:(signed?1.6:6)*10**(2*S.dense-1),gain:signed?shine():1,image,...(S.box?{cut:null,open:undefined}:{open:1,cut:cutBox()})});
 }

 /* Close up, the part of a section on the screen is drawn from every trace and sample */
 const detailKey=q=>[q.key,num('io'),src.arr.length].join('|')+'|';
 function sharpen(w,h){
  if(!seismic()||fill()!=='seismic')return;const dpr=Math.min(devicePixelRatio||1,2),{lo,hi}=scene.box,p=at();
  for(const a of [0,1,2])if(on(a)){
   const id=names[a]+'D',q=cutOf(a,pos[a]),base=pictures.get(String(a));if(!base||base.q!==q.key||base.kind!=='seismic')continue;const U=a===0?1:0,W=a===2?1:2;let part=[1,0,1,0];
   for(let i=0;i<=10;i++)for(let j=0;j<=10;j++){const r=scene.ray(i/10*w,j/10*h),k=(p[a]-r.a[a])/(r.d[a]||1e-12);if(!(k>0&&k<=1.0001))continue;const u=(r.a[U]+k*r.d[U]-lo[U])/(hi[U]-lo[U]),v=(r.a[W]+k*r.d[W]-lo[W])/(hi[W]-lo[W]);part=[Math.min(part[0],u),Math.max(part[1],u),Math.min(part[2],v),Math.max(part[3],v)]}
   const grow=[(part[1]-part[0])*.06,(part[3]-part[2])*.06];part=[part[0]-grow[0],part[1]+grow[0],part[2]-grow[1],part[3]+grow[1]].map(v=>Math.round(lim(v,0,1)*500)/500);
   const du=part[1]-part[0],dv=part[3]-part[2],size=[[du*(q.n-1)+1,w*dpr*1.1],[dv*(q.rows-1)+1,h*dpr*1.1]].map(v=>Math.max(2,Math.round(Math.min(...v,1800)))),have=[base.image.width*du,base.image.height*dv];
   if(!(du>0&&dv>0)||du*dv>.6||size[0]<1.3*have[0]&&size[1]<1.3*have[1]){if(jobs.has(id))jobs.delete(id);scene.set(id,null);continue}
   const mark=detailKey(q)+[...part,...size].join();if(scene.items.get(id)?.mark===mark||jobs.get(id)===mark)continue;jobs.set(id,mark);const now=src;
   slowly(paint(q,'seismic',{w:size[0],h:size[1]},part),()=>jobs.get(id)===mark&&src===now&&!grab).then(image=>{if(jobs.get(id)===mark)jobs.delete(id);if(!image||pos[a]!==q.i||!on(a)||fill()!=='seismic')return;
    const L=[...lo],H=[...hi];L[U]=lo[U]+part[0]*(hi[U]-lo[U]);H[U]=lo[U]+part[1]*(hi[U]-lo[U]);L[W]=lo[W]+part[2]*(hi[W]-lo[W]);H[W]=lo[W]+part[3]*(hi[W]-lo[W]);const quad=corners(a,p[a]).map(v=>v.map((x,i)=>i===a?x:x===lo[i]?L[i]:H[i]));
    scene.set(id,{kind:'mesh',...studioScene.faces([quad]),image,map:mapped(q,image.width,image.height,part),lut:colourStrip(),gain:shine(),flat:true,mark})});
  }
 }

 /* Wells, and the shots and receivers of the record on view */
 function wells(){
  wellNames=[];const seg=[],tops=[],W=window.studioWells,colour=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)/255);
  if(src&&live&&S.wells&&W)W.list.forEach((w,i)=>{if(!w.show)return;const end=W.endOf(w),n=S.wellTone==='rock'?240:w.survey.length?90:24,tone=colour(studioSeries()[i%4]),spot=md=>{const p=W.spot(w,md,src.c);return [p.u,V.line?0:p.v,V.time?W.twt(w,p,src.c):p.z]},list=[];for(let k=0;k<=n;k++){const p=spot(end*k/n);if(p[2]>=-1e-6&&p[2]<=V.bottom&&p.every(Number.isFinite))list.push(p)}
   if(list.length<2)return;const top=[...list[0]];top[2]=-.05*V.bottom;seg.push([top,list[0],[.5,.5,.5],2.2]);const kind=fill()==='seismic'||fill()==='blend'?'velocity':fill(),[from,to]=range(kind),map=colours(),known2=new Map(),rock=p=>{const x=clip(p[0]/src.c.dx,src.c.nx),y=V.line?0:clip(p[1]/src.c.dy,src.c.ny),k=y*src.c.nx+x;if(!known2.has(k))known2.set(k,{col:column(x,y),t:clock(x,y)});const m=known2.get(k),q=byte((earthProperty(kind,src.c,m.col,m.t.from(p[2]))-from)/(to-from||1))*3;return [map[q]/255,map[q+1]/255,map[q+2]/255]};for(let k=1;k<list.length;k++)seg.push([list[k-1],list[k],S.wellTone==='rock'?rock(list[k].map((v,i)=>(v+list[k-1][i])/2)):tone,S.wellTone==='rock'?5:3.2]);wellNames.push([w.name,top]);for(const [name,md] of w.tops){const p=spot(md);if(p[2]>=0&&p[2]<=V.bottom){tops.push([p,[.1,.1,.1],9]);wellNames.push([name,p,true])}}});
  const q=src&&extras();if(src&&q?.well){const [x,y]=q.well,p=[x,V.line?0:y];seg.push([[...p,-.05*V.bottom],[...p,V.bottom],[.95,.72,.1],1.6]);wellNames.push(['Well log',[...p,-.05*V.bottom]])}
  scene.set('wells',seg.length?{kind:'line',data:studioScene.lines(seg),round:true,push:1.2e-3}:null);scene.set('tops',tops.length?{kind:'point',data:studioScene.points(tops),push:1.6e-3}:null);
  const m=S.survey&&q?.marks,pts=[];if(m){const y=v=>V.line?0:v??at()[1],z=(d,x)=>V.time?0:Math.max(0,d||0);const all=m.area||m.receivers||[],many=all.length;if(many>900){
   // A dense carpet of receivers is drawn as its outline, so that the model below stays in sight.
   const xs=all.map(r=>r.x),ys=all.map(r=>y(r.y)),[a,b,c0,d]=[xs.reduce((p,v)=>Math.min(p,v),1e12),xs.reduce((p,v)=>Math.max(p,v),-1e12),ys.reduce((p,v)=>Math.min(p,v),1e12),ys.reduce((p,v)=>Math.max(p,v),-1e12)],e=1e-6;for(const r of all){const u=y(r.y);if(r.x<=a+e||r.x>=b-e||u<=c0+e||u>=d-e)pts.push([[r.x,u,z(r.z)],[.04,.5,.36],4])}
  }else for(const r of all)pts.push([[r.x,y(r.y),z(r.z)],[.04,.5,.36],5]);for(const r of m.sources||[])pts.push([[r.x,y(r.y),z(r.z)],[.85,.28,.1],12])}
  scene.set('survey',pts.length?{kind:'point',data:studioScene.points(pts),push:2e-3}:null);
 }

 /* Text over the picture: axes, names, compass and colours */
 function after(g,{w,h,cam,project,ink,dark}){
  const text=dark?'#eef2f6':'#1a232e',halo=dark?'#12161bcc':'#ffffffd9';g.font='11px '+(getComputedStyle(canvas).getPropertyValue('--font').trim()||'system-ui');g.lineJoin='round';const say=(t,x,y,al='center')=>{g.textAlign=al;g.strokeStyle=halo;g.lineWidth=3.5;g.strokeText(t,x,y);g.fillStyle=text;g.fillText(t,x,y)};
  if(!src){g.textAlign='center';g.fillStyle=text;g.fillText('Press Generate to build the model.',w/2,h/2);return}
  const {lo,hi}=scene.box;g.textBaseline='middle';
  if(S.axes)for(const a of [0,1,2]){
   const b=(a+1)%3,c=(a+2)%3,mid=project(lo.map((v,i)=>(v+hi[i])/2)),all=[];for(const s of [lo[b],hi[b]])for(const t of [lo[c],hi[c]]){const p=[0,0,0],q=[0,0,0];p[a]=lo[a];q[a]=hi[a];p[b]=q[b]=s;p[c]=q[c]=t;const P=project(p),Q=project(q);all.push({p,P,Q,m:[(P.x+Q.x)/2,(P.y+Q.y)/2],l:Math.hypot(P.x-Q.x,P.y-Q.y)})}
   const e=all.sort((q,r)=>a===2?q.m[0]-r.m[0]:r.m[1]-q.m[1])[0];if(e.l<46||a===1&&V.line||a===2&&Math.abs(scene.view.pitch)>72)continue;let nx=e.P.y-e.Q.y,ny=e.Q.x-e.P.x;const d=Math.hypot(nx,ny)||1;nx/=d;ny/=d;if(nx*(e.m[0]-mid.x)+ny*(e.m[1]-mid.y)<0){nx=-nx;ny=-ny}
   const km=a<2&&hi[a]-lo[a]>=4000,step=nice(hi[a]-lo[a],e.l/(a===2?44:74)),align=nx>.4?'left':nx<-.4?'right':'center';g.strokeStyle=text;
   for(let v=Math.ceil(lo[a]/step-1e-9)*step;v<=hi[a]+1e-6;v+=step){const p=[...e.p];p[a]=v;const q=project(p);g.lineWidth=1;g.beginPath();g.moveTo(q.x,q.y);g.lineTo(q.x+nx*5,q.y+ny*5);g.strokeStyle=text;g.stroke();say(String(Number((km?v/1000:v).toPrecision(5))),q.x+nx*9,q.y+ny*(align==='center'?14:9),align)}
   const off=align==='center'?33:a===2?52:40;let turn=Math.atan2(e.Q.y-e.P.y,e.Q.x-e.P.x);if(turn>Math.PI/2+.01||a===2&&turn>0)turn-=Math.PI;if(turn<-Math.PI/2-.01)turn+=Math.PI;g.save();g.translate(e.m[0]+nx*off,e.m[1]+ny*off);g.rotate(turn);say(a===2?(V.time?'Two-way time, ms':'Depth, m'):(a?'Across inlines, ':'Along inline, ')+(km?'km':'m'),0,0);g.restore();
  }
  const inside=q=>q.x>4&&q.x<w-4&&q.y>4&&q.y<h-4;
  for(const [t,p,low] of wellNames){const q=project(p);if(inside(q))say(t,q.x+(low?9:0),q.y-(low?0:9),low?'left':'center')}
  for(const a of [0,1,2])if(on(a)&&hot===a){const q=corners(a,at()[a]).map(project).sort((p,r)=>p.y-r.y)[0];say(label(a),lim(q.x,60,w-60),Math.max(12,q.y-12))}
  tools3.text(g,project,say);store3?.text(g,project,say);maps3?.text(g,project,say,w,h);if(marker){const q=project(marker.p);g.lineWidth=2;for(const [c,r] of [[halo,7.5],['#e8a200',6]]){g.strokeStyle=c;g.beginPath();g.arc(q.x,q.y,r,0,7);g.stroke()}}
  // As many rows as the picture has on the screen, so that thin events keep their colours.
  if(seismic()&&!grab&&!sweep&&!scene.last?.moving){const a=project([V.Lx/2,(V.y0+V.y1)/2,0]),b=project([V.Lx/2,(V.y0+V.y1)/2,V.bottom]),px=Math.max(Math.hypot(a.x-b.x,a.y-b.y),40)*Math.min(devicePixelRatio||1,2),want=2**Math.ceil(Math.log2(px*.8));if(Math.min(want,V.nz)!==Math.min(rows,V.nz)){rows=want;setTimeout(()=>{if(src&&shown()){planes();block();tools3.redraw()}})}}
  if(!grab&&!sweep&&!scene.last?.moving&&!tools3.film)setTimeout(()=>{if(src&&shown()&&!grab&&!sweep)sharpen(w,h)});
  if(w>240&&h>170)cube(g,w,cam,dark);legend(g,w,h,say);
 }
 const label=a=>{const {c}=src;return a===1?V.line?'Line':'Inline '+(c.il+pos[1]*c.step):a===0?'Crossline '+(c.xl+pos[0]*c.step):(V.time?'Time ':'Depth ')+Math.round(pos[2]*V.step).toLocaleString('en')+' '+V.unit};
 let cubeFaces=[];
 const bearing=a=>['N','NE','E','SE','S','SW','W','NW'][Math.round(((a%360)+360)%360/45)%8];
 function cube(g,w,cam,dark){
  const R=21,cx=w-42,cy=44,P=v=>[cx+R*(v[0]*cam.right[0]+v[1]*cam.right[1]+v[2]*cam.right[2]),cy-R*(v[0]*cam.up[0]+v[1]*cam.up[1]+v[2]*cam.up[2])],az=src.c.az||0;cubeFaces=[];
  for(const [n,name,to] of [[[1,0,0],bearing(az),[90,0]],[[-1,0,0],bearing(az+180),[-90,0]],[[0,0,1],bearing(az+90),[0,0]],[[0,0,-1],bearing(az+270),[180,0]],[[0,1,0],'Top',[0,90]],[[0,-1,0],'Base',[0,-90]]]){
   const f=n.reduce((s,v,i)=>s+v*cam.back[i],0);if(f<.03)continue;const i=n.findIndex(v=>v),q=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>{const v=[...n];v[(i+1)%3]=a;v[(i+2)%3]=b;return P(v)});cubeFaces.push({q,to});
   const s=Math.round((dark?52:226)+f*(dark?34:26));g.fillStyle='rgb('+[s,s+3,s+7].join()+')';g.strokeStyle=dark?'#a8b5c4':'#5c6875';g.lineWidth=1;g.beginPath();q.forEach((p,k)=>g[k?'lineTo':'moveTo'](...p));g.closePath();g.fill();g.stroke();
   if(f>.3){g.save();const o=P(n),x=[q[1][0]-q[0][0],q[1][1]-q[0][1]];g.fillStyle=dark?'#fff':'#1a232e';g.font='600 10.5px system-ui';g.textAlign='center';g.globalAlpha=Math.min(1,f*1.6);g.fillText(name,...o);g.restore()}
  }
 }
 function legend(g,w,h,say){
  if(w<330||h<230)return;const f=fill(),seis=f==='seismic',t=seis?paletteLUT():colours(),x=w-138,y=h-20,[lo,hi]=seis?[-1,1]:range(f==='blend'?'velocity':f);for(let i=0;i<124;i++){const k=Math.round(i/123*255)*3;g.fillStyle='rgb('+t[k]+','+t[k+1]+','+t[k+2]+')';g.fillRect(x+i,y,1.4,8)}
  const u={velocity:'Vp, m/s',shear:'Vs, m/s',density:'Density, g/cm³',impedance:'Impedance, MRayl'};say(seis?'−':String(lo),x,y-8,'left');say(seis?'+':String(hi),x+124,y-8,'right');say(seis?'Amplitude':u[f==='blend'?'velocity':f],x+62,y-8);
 }

 /* What is under the pointer */
 function hit(px,py){
  if(!src)return null;scene.measure();const {a,d}=scene.ray(px,py),{lo,hi}=scene.box,p=at(),cut=cutBox(),inCut=q=>cut&&q.every((v,i)=>v>cut[0][i]&&v<cut[1][i]),point=t=>a.map((v,i)=>v+t*d[i]),held=q=>q.every((v,i)=>v>=lo[i]-1e-3*(hi[i]-lo[i])&&v<=hi[i]+1e-3*(hi[i]-lo[i]));let best=null;const offer=(t,o)=>{if(t>0&&t<=1&&(!best||t<best.t))best={t,p:point(t),...o}};
  for(const k of [0,1,2])if(on(k)&&Math.abs(d[k])>1e-12){const t=(p[k]-a[k])/d[k],q=point(t);q[k]=p[k];if(held(q))offer(t,{axis:k})}
  const other=tools3.meets(a,d);if(other)offer(other.t,{extra:true});
  let t0=0,t1=1;for(let i=0;i<3;i++){const u=(lo[i]-a[i])/(d[i]||1e-12),v=(hi[i]-a[i])/(d[i]||1e-12);t0=Math.max(t0,Math.min(u,v));t1=Math.min(t1,Math.max(u,v))}
  if(t1>t0){
   if(S.block&&!inCut(point(t0+(t1-t0)*1e-4)))offer(t0+1e-9,{face:true});
   const onMap=maps3?.surface;if(cols)for(const b of [...(!S.block&&S.layers&&S.alpha>.3?groups.filter(g=>g.type==='bed'&&!hidden.has(g.id)):[]),...(onMap&&onMap.z.length===cols.gx*cols.gy?[onMap]:[])]){const {gx,gy}=cols,H=q=>{const x=lim((q[0]-lo[0])/(hi[0]-lo[0])*(gx-1),0,gx-1.001),y=lim((q[1]-lo[1])/(hi[1]-lo[1])*(gy-1),0,gy-1.001),i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,z=b.z;if(b.gone[j*gx+i])return NaN;return (z[j*gx+i]*(1-f)+z[j*gx+i+1]*f)*(1-g)+(z[(j+1)*gx+i]*(1-f)+z[(j+1)*gx+i+1]*f)*g};
    const end=best?Math.min(t1,best.t):t1,N=150;let was=NaN,wt=0;for(let k=0;k<=N;k++){const t=t0+(end-t0)*k/N,q=point(t),s=q[2]-H(q);if(was===was&&s===s&&was*s<=0){const at2=wt+(t-wt)*Math.abs(was)/((Math.abs(was)+Math.abs(s))||1);if(b===onMap||!inCut(point(at2))){offer(at2,{bed:b});break}}was=s;wt=t}}
  }
  return best;
 }
 function grip(px,py){
  if(!src)return null;scene.measure();let best=null;const far=(q,r)=>{const x=r.x-q.x,y=r.y-q.y,l=x*x+y*y||1,t=lim(((px-q.x)*x+(py-q.y)*y)/l,0,1);return Math.hypot(px-q.x-t*x,py-q.y-t*y)};
  for(const a of [0,1,2])if(on(a)&&!(a===1&&V.line)){const q=corners(a,at()[a]).map(scene.project);q.forEach((v,i)=>{const d=far(v,q[(i+1)%4]);if(d<8&&(!best||d<best.d))best={a,d}})}return best?best.a:null;
 }
 function facts(h){
  const {c}=src,x=clip(h.p[0]/c.dx,c.nx),y=V.line?0:clip(h.p[1]/c.dy,c.ny),z=lim(h.p[2],0,V.bottom),col=column(x,y),depth=clock(x,y).from(z),rock=earthProperty('velocity',c,col,depth),out=[(V.line?'':'Inline '+(c.il+y*c.step)+', ')+'crossline '+(c.xl+x*c.step),Math.round(z).toLocaleString('en')+' '+V.unit,'Vp '+Math.round(rock).toLocaleString('en')+' m/s, density '+earthProperty('density',c,col,depth).toFixed(2)];
  if(seismic()){const k=Math.round(z/V.step);if(k<c.ns)out.push('amplitude '+Number((src.arr[index3(x,y,c.nout>1?clip(num('io')||0,c.nout):0)+k]/(src.peak||1)).toFixed(3)))}if(h.bed)out.unshift(h.bed.name);return {x,y,z,depth,text:out.join('. ')};
 }
 const note=t=>{read.textContent=t;read.toggleAttribute('data-idle',t===hints)};
 const hints=small?'Drag to turn. Pull the frame of a section to move it.':'Drag to turn, Shift and drag to move, wheel to zoom. Pull the frame of a section to move it. Double-click brings the sections to a point.';

 /* Pointer and keys */
 let grab=null,far=false;const spot=e=>{const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
 const heat=a=>{if(a===hot)return;const old=hot;hot=a;for(const q of [old,a])if(q!==null&&q!==undefined&&on(q))edge(q);scene.draw();canvas.style.setProperty('cursor',a===null?'grab':'move','important')};
 canvas.addEventListener('pointerdown',e=>{
  if(e.button>1||!src)return;const [x,y]=spot(e);if(!e.button&&!e.shiftKey){scene.measure();const k=knobs().map(([k,p])=>{const q=scene.project(p);return [k,p,Math.hypot(q.x-x,q.y-y)]}).filter(q=>q[2]<13).sort((a,b)=>a[2]-b[2])[0];if(k){const a=k[0]>>1,L=scene.box.hi[a]-scene.box.lo[a],q=[...k[1]];q[a]+=.02*L;const P=scene.project(k[1]),Q=scene.project(q);canvas.setPointerCapture(e.pointerId);far=false;grab={x,y,knob:k[0],start:probe()[k[0]],dir:[(Q.x-P.x)/.02,(Q.y-P.y)/.02]};return}}if(e.button===1)e.preventDefault();canvas.setPointerCapture(e.pointerId);far=false;const face=cubeFaces.find(f=>within(f.q,x,y));if(face){grab={cube:face.to};return}
  const a=e.button||e.shiftKey?null:grip(x,y);stopSweep();
  if(a!==null){const p=at(),h=hit(x,y),from=h?.axis===a?h.p:scene.box.lo.map((v,i)=>(v+scene.box.hi[i])/2);from[a]=p[a];const q=[...from],s=(scene.box.hi[a]-scene.box.lo[a])*.02;q[a]+=s;const P=scene.project(from),Q=scene.project(q);grab={x,y,a,start:p[a],dir:[(Q.x-P.x)/s,(Q.y-P.y)/s]}}
  else grab={x,y,pan:e.button===1||e.shiftKey,yaw:scene.view.yaw,pitch:scene.view.pitch,lx:x,ly:y};canvas.style.setProperty('cursor',a!==null?'move':'grabbing','important');
 });
 const within=(q,x,y)=>{let s=0;for(let i=0;i<4;i++){const [a,b]=q[i],[c,d]=q[(i+1)%4],k=Math.sign((c-a)*(y-b)-(d-b)*(x-a));if(!k)continue;if(s&&k!==s)return false;s=k}return true};
 let hover=0;
 canvas.addEventListener('pointermove',e=>{
  const [x,y]=spot(e);if(grab){if(grab.cube)return;const dx=x-grab.x,dy=y-grab.y;if(!far&&Math.hypot(dx,dy)<4)return;far=true;
   if(grab.knob!==undefined){const [u,v]=grab.dir,l=u*u+v*v,k=grab.knob,b=[...probe()];if(l>1e-9){b[k]=lim(grab.start+(dx*u+dy*v)/l,k&1?b[k-1]+.02:0,k&1?1:b[k+1]-.02);S.box=b;volume()}return}
   if(grab.a!==undefined&&grab.dir){const [u,v]=grab.dir,l=u*u+v*v;if(l>1e-12)put(grab.a,(grab.start+(dx*u+dy*v)/l)/[src.c.dx,src.c.dy,V.step][grab.a],true)}
   else if(grab.pan){scene.shift(x-grab.lx,y-grab.ly);grab.lx=x;grab.ly=y}else{scene.view.yaw=grab.yaw-dx*.42;scene.view.pitch=lim(grab.pitch+dy*.32,-90,90);scene.draw(true)}return}
  cancelAnimationFrame(hover);hover=requestAnimationFrame(()=>{if(!src||grab)return;heat(grip(x,y));const h=hit(x,y);note(h?facts(h).text:hints)});
 });
 canvas.addEventListener('pointerup',e=>{const q=grab;grab=null;canvas.style.setProperty('cursor','grab','important');if(!q)return;if(q.cube){scene.turn({yaw:q.cube[0],pitch:q.cube[1]});return}if(far){if(q.knob!==undefined)save();else if(q.a!==undefined&&q.dir)put(q.a,pos[q.a],false);scene.draw();return}
  if(e.button||q.knob!==undefined||q.dir&&q.a!==undefined&&!hit(...spot(e)))return;const h=hit(...spot(e));if(tools3.click(h)){marker=null;scene.draw();return}tools3.choose(h,...spot(e));marker=h&&{p:h.p};if(h){const f=facts(h);note(f.text);pick(f)}scene.draw()});
 canvas.addEventListener('pointercancel',()=>{grab=null});canvas.addEventListener('pointerleave',()=>{if(!grab){heat(null);note(hints)}});
 canvas.addEventListener('dblclick',e=>{if(tools3.double())return;const h=hit(...spot(e));if(!h){scene.turn({zoom:1,pan:[0,0,0]});return}const f=facts(h);bring([f.x,f.y,Math.round(h.p[2]/V.step)]);centre(f)});
 const bring=p=>{for(const a of [0,1,2])if(!(a===1&&V.line))put(a,p[a],false)};
 canvas.addEventListener('wheel',e=>{e.preventDefault();scene.measure();scene.zoomAt(Math.exp(-lim(e.deltaY,-240,240)*.0014),...spot(e))},{passive:false});
 canvas.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;const v=scene.view,k=e.key,go={ArrowLeft:()=>{v.yaw-=6},ArrowRight:()=>{v.yaw+=6},ArrowUp:()=>{v.pitch=Math.min(90,v.pitch+5)},ArrowDown:()=>{v.pitch=Math.max(-90,v.pitch-5)},'+':()=>{v.zoom=Math.min(60,v.zoom*1.2)},'=':()=>{v.zoom=Math.min(60,v.zoom*1.2)},'-':()=>{v.zoom=Math.max(.25,v.zoom/1.2)},Home:()=>api.fit(),...(tools3.mode||tools3.ruler||tools3.film?{Escape:()=>tools3.escape(),Enter:()=>tools3.double()}:{}),PageUp:()=>put(V?.line?0:1,pos[V?.line?0:1]-1),PageDown:()=>put(V?.line?0:1,pos[V?.line?0:1]+1)}[k];if(!go||!src)return;e.preventDefault();e.stopPropagation();go();scene.draw(true)});

 /* Added sections, measuring, views and movies */
 const tools3=studioEarthTools({el,S,scene,canvas,small,live,kept,save,say:note,get source(){return src},get frame(){return V},get pos(){return pos},get groups(){return groups},get hidden(){return hidden},sizes:()=>[src.c.nx,src.c.ny,V.nz],cutOf:(a,i)=>cutOf(a,i),picture:(n,q)=>picture(n,q,false),face,dress,label,list:()=>fillTree(true),showing:()=>showing(),sync:()=>sync(),shown,bring,get maps(){return maps3},sharp(){rows=2048;planes();block();tools3.redraw()},put:(a,v)=>put(a,v,true),sweep:v=>{if(!!sweep!==v)play()},open:p=>{const k=cutBox();return k&&p.every((v,i)=>v>k[0][i]&&v<k[1][i])},apply(){tall();scene.view.flat=S.flat;scene.view.light=S.light;planes();block();volume();showing();maps3?.draw();fillTree(true);sync()}});

 // Maps along beds, grown bodies, rays and notes. The small views of the windows go without them.
 maps3=small?null:studioEarthMaps({el,S,scene,canvas,save,say:note,get source(){return src},get frame(){return V},get cols(){return cols},get groups(){return groups},get hidden(){return hidden},fill:()=>fill(),offset:offsetNow,mapped,slowly,fillCube,spread,clock,shine,seismicColours:colourStrip,rockColours:()=>rockStrip(),lines:()=>nice(V.bottom,25),tell:tools3.tell,chip:tools3.chip,list:()=>fillTree(true),apply(){planes();block();showing();fillTree(true);sync()}});
 waves3=small?null:studioEarthWaves({el,S,scene,save,get source(){return src},get frame(){return V},get cols(){return cols},get film(){return tools3.film},shown,seismicColours:colourStrip,tell:tools3.tell,put:(a,v)=>put(a,v),list:()=>fillTree(true),apply(){tall();planes();block();volume();showing();fillTree(true);sync()}});
 store3=live&&!small?studioEarthStore({el,S,scene,save,source:()=>src,frame:()=>V,strip:colourStrip,shine,rocks:()=>rockStrip(),rows:()=>fillTree(true),tell:t=>note(t)}):null;if(store3)document.addEventListener('studio-store',()=>{fillTree(true);if(shown())store3.draw()});
 let rocks=null,rocksKey='';const rockStrip=()=>{const k=val('vpPalette');if(k!==rocksKey){rocksKey=k;rocks=strip('')}return rocks};

 /* Position of the sections */
 let sent=0;
 function put(a,v,rough){
  if(!src)return;const n=[src.c.nx,src.c.ny,V.nz][a];v=clip(v,n);const changed=v!==pos[a];pos[a]=v;if(changed||!rough){planes(!!rough);sliders()}if(!rough&&cols?.full)polish(run);
  if(changed){nowMoving=true;note(label(a));cancelAnimationFrame(sent);sent=requestAnimationFrame(()=>{nowMoving=false;move(a,pos[a],a===2?pos[2]*V.step:pos[a])})}
 }
 function stopSweep(){if(sweep){cancelAnimationFrame(sweep);sweep=0;sweepBtn.setAttribute('aria-pressed','false')}}
 function play(){
  if(sweep)return stopSweep();const a=S.il&&!V?.line?1:S.xl?0:2;if(!src||!on(a))return;sweepBtn.setAttribute('aria-pressed','true');const n=[src.c.nx,src.c.ny,V.nz][a];let dir=1,p=pos[a],last=performance.now();
  const step=t=>{if(!shown())return stopSweep();const go=(t-last)/6000*n;if(go>=1){last=t;p+=dir*go;if(p>=n-1||p<=0){dir=-dir;p=lim(p,0,n-1)}put(a,p,true)}sweep=requestAnimationFrame(step)};sweep=requestAnimationFrame(step);
 }

 /* Controls */
 const button=(t,tip,run,state)=>{const b=el('button',{type:'button',textContent:t,title:tip,onclick:()=>{run();sync()}});if(state)b.state=state;return b},flag=(k,then)=>()=>{S[k]=!S[k];save();then()};
 const fillPick=el('select',{title:'What the sections, the block and the volume show'},...Object.entries(fills).map(([v,t])=>new Option(t,v)));fillPick.setAttribute('aria-label','Show');fillPick.onchange=()=>{S.fill=fillPick.value;save();refresh(true)};
 // The list is open where there is room for it, until it is opened or closed by hand.
 const listed=()=>S.tree??(!small&&canvas.clientWidth>860),sweepBtn=button('Sweep','Move the section through the model',play);
 const seeing=[button('Open corner','Take away the corner in front of the sections',flag('cut',()=>{cutting();scene.draw()}),()=>S.cut),button('Block','Show the model as a solid block, or its beds',flag('block',()=>{block();showing();fillTree(true)}),()=>S.block),button('Volume','Look through the whole cube',flag('volume',()=>{volume();fillTree(true)}),()=>S.volume)];
 // The large view keeps its bar on one line: what it shows is a list of its own, and so are the sliders.
 const drop=el('div',{className:'drop',hidden:true}),opened=on=>{drop.hidden=!on;shower.setAttribute('aria-expanded',String(on))},shower=small?null:el('button',{type:'button',textContent:'Show ▾',title:'Corner, block, volume, sweep, measure and sliders',onclick:()=>{drop.style.left=Math.max(4,shower.getBoundingClientRect().left-bar.getBoundingClientRect().left)+'px';opened(drop.hidden)}});
 if(!small){bar.classList.add('line');drop.append(...seeing,el('hr'),sweepBtn,button('Measure','Distance between two points',()=>tools3.measure(),()=>tools3.mode==='measure'),el('hr'),button('Fit','Show the whole model again (Home)',()=>api.fit()),button('Sliders','Sliders for the sections and the height',flag('sliders',()=>{foot.hidden=!S.sliders;scene.draw(true)}),()=>!!S.sliders));shower.setAttribute('aria-expanded','false');foot.hidden=!S.sliders;drop.addEventListener('click',()=>opened(false));shade.addEventListener('pointerdown',e=>{if(!drop.contains(e.target)&&e.target!==shower)opened(false)});shade.addEventListener('keydown',e=>{if(e.key==='Escape'&&!drop.hidden){opened(false);shower.focus()}});stage.append(drop)}
 bar.append(button('Objects','List of everything in the view',()=>{S.tree=!listed();save();sync();scene.draw()},()=>listed()),fillPick,el('hr'),
  ...(small?[...seeing,el('hr'),sweepBtn]:[shower,...tools3.menus]),...(small?[button('Fit','Show the whole model again (Home)',()=>api.fit())]:[]),...tools.map(([t,tip,f,state])=>button(t,tip,f,state)));
 stage.append(tools3.chip);
 const slide=(a,text)=>{const n=el('input',{type:'range',min:0,step:1}),o=el('output'),l=el('label',{},text,n,o);n.setAttribute('aria-label',text);n.oninput=()=>{stopSweep();if(!on(a)){S[names[a]]=true;save();fillTree(true)}put(a,Number(n.value),true)};n.onchange=()=>put(a,Number(n.value),false);l.n=n;l.o=o;l.a=a;return l},sliderRows=[slide(1,'Inline'),slide(0,'Crossline'),slide(2,'Depth')];
 const high=el('input',{type:'range',min:-1.5,max:1.5,step:.05}),highOut=el('output'),highBox=el('label',{},'Vertical scale',high,highOut);high.setAttribute('aria-label','Vertical scale');high.oninput=()=>{S.tall=Number((own()*2**Number(high.value)).toPrecision(3));save();tall();sync();scene.draw(true)};
 foot.append(...sliderRows,...(small?[read]:[highBox]));if(!small){read.classList.add('over');stage.append(read)}note(hints);
 function sliders(){if(!src)return;const {c}=src;for(const l of sliderRows){l.n.max=[c.nx,c.ny,V.nz][l.a]-1;l.n.value=pos[l.a];l.hidden=l.a===1&&V.line;l.o.value=l.a===1?c.il+pos[1]*c.step:l.a===0?c.xl+pos[0]*c.step:Math.round(pos[2]*V.step).toLocaleString('en')+' '+V.unit;if(l.a===2)l.firstChild.textContent=V.time?'Time':'Depth'}}
 function sync(){for(const b of [...bar.querySelectorAll('button'),...drop.children])if(b.state)b.setAttribute('aria-pressed',String(!!b.state()));tools3.refill();tree.hidden=!listed();scene.view.inset=listed()&&canvas.clientWidth>420?224:0;fillPick.value=fill();for(const o of fillPick.options)o.disabled=!seismic()&&(o.value==='seismic'||o.value==='blend');if(V){const t=S.tall||own();high.value=Math.log2(t/own());highOut.value='×'+Number(t.toPrecision(3))}}
 function fillTree(force){
  const key=JSON.stringify([groups.map(g=>[g.id,g.name,g.color]),[...hidden],V?.line,S.volume,!!S.box,tools3.added.map(s=>s.id),seismic(),S.block,window.studioWells?.list.length,maps3?.key,!!waves3?.ready,S.waves]);if(key===treeKey&&!force){marks();return}treeKey=key;
  const check=(text,get,set,color)=>{const n=el('input',{type:'checkbox',checked:get()});n.onchange=()=>{set(n.checked);save()};n.read=get;const l=el('label',{},n);if(color)l.append(Object.assign(el('i'),{style:'background:rgb('+color.map(v=>Math.round(v*255)).join()+')'}));l.append(el('span',{textContent:text,title:text}));return l},part=(k,text,then,color)=>check(text,()=>!!S[k],v=>{S[k]=v;then()},color);
  const pickRow=(text,k,options,then)=>{const n=el('select',{},...Object.entries(options).map(([v,t])=>new Option(t,v)));n.value=S[k];n.setAttribute('aria-label',text);n.onchange=()=>{S[k]=n.value;save();then()};return el('label',{className:'f'},text,n)},slideRow=(text,k,then,min=0)=>{const n=el('input',{type:'range',min,max:1,step:.01,value:S[k]});n.setAttribute('aria-label',text);n.oninput=()=>{S[k]=Number(n.value);save();then()};return el('label',{className:'f'},text,n)};
  const some=(type,k,title2)=>{const list=groups.filter(g=>g.type===type);if(!list.length)return [];const all=()=>list.every(g=>!hidden.has(g.id)),b=el('button',{type:'button',textContent:all()&&S[k]?'None':'All'});b.onclick=()=>{const to=!(all()&&S[k]);S[k]=true;for(const g of list)to?hidden.delete(g.id):hidden.add(g.id);showing();fillTree(true)};return [el('h4',{},title2,b),...list.map(g=>check(g.name,()=>S[k]&&!hidden.has(g.id),v=>{S[k]=true;v?hidden.delete(g.id):hidden.add(g.id);showing()},g.color))]};
  tree.replaceChildren(el('h4',{},'Sections'),part('il',V?.line?'Line':'Inline',planes,tones.il),part('xl','Crossline',planes,tones.xl),part('z',V?.time?'Time slice':'Depth slice',planes,tones.z),
   ...(S.volume?[el('h4',{},'Volume'),...(fill()==='seismic'||fill()==='blend'?[slideRow('Strongest','thin',volume)]:[slideRow('From','from',volume),slideRow('To','to',volume)]),slideRow('Density','dense',volume),check('Only inside a box',()=>!!S.box,v=>{S.box=v?[.2,.8,.2,.8,.1,.9]:null;if(v&&V.line)S.box=[.2,.8,0,1,.1,.9];volume();note(v?'Pull the round handles to change the box.':hints)})]:[]),
   ...tools3.rows(check),...(waves3?.rows({check,slideRow})||[]),...(maps3?.rows({check,pickRow,slideRow})||[]),
   ...(S.block?[el('h4',{},'Block'),pickRow('Outside','out',{same:'As the sections',...fills},()=>{block();scene.draw()}),...(groups.length?[el('label',{className:'f one'},(()=>{const b=el('button',{type:'button',textContent:groups.some(g=>g.rock)?'Show the bodies alone':'Show the beds instead'});b.onclick=()=>{S.block=false;save();block();showing();fillTree(true);sync()};return b})())]:[])]:[]),...(S.block&&!groups.some(g=>g.rock&&g.type==='bed')?[]:some('bed','layers',S.block?'Beds in the corner':'Beds')),...(S.block&&!groups.some(g=>g.rock)?[]:some('body','bodies',S.block?'Bodies in the corner':'Bodies')),...(groups.length&&(!S.block||groups.some(g=>g.rock&&g.type==='bed'))?[pickRow('Colour','surf',surfaces,shapes),slideRow('Bed opacity','alpha',()=>{for(const g of groups)if(g.type==='bed')scene.patch(g.id,{alpha:Math.max(.05,S.alpha)})}),part('contour','Contours',()=>{for(const g of groups)if(g.type==='bed')scene.patch(g.id,{contour:S.contour?nice(V.bottom,25):0})})]:[]),
   ...(store3?.rows({check})||[]),
   el('h4',{},'Other'),...(live?[part('wells','Wells',wells),...(window.studioWells?.list.length?[pickRow('Well colour','wellTone',{well:'Each its own',rock:'By rock'},wells)]:[]),part('survey','Shots and receivers',wells)]:[]),part('axes','Axes and grid',()=>{oct='';scene.draw()}),part('flat','Parallel lines',()=>{scene.view.flat=S.flat;scene.draw()}),slideRow('Light','light',()=>{scene.view.light=S.light;scene.draw()},-1));
 }
 const marks=()=>{for(const n of tree.querySelectorAll('input[type=checkbox]'))if(n.read)n.checked=n.read()},showing=()=>{for(const g of groups)scene.patch(g.id,{show:visible(g),...(g.rock?{within:S.block}:{})});scene.draw()};

 /* Data in, and changes of the colours */
 let looked='';
 function refresh(force){if(!src)return;const k=lookKey()+fill()+document.documentElement.dataset.theme+S.back;if(k===looked&&!force)return sync();const beds2=looked&&k!==looked;looked=k;scene.view.back=S.back;oct='';planes();tools3.redraw();maps3?.paint();store3?.draw();if(S.block)block();if(S.volume)volume();if(S.wellTone==='rock')wells();if(beds2)shapes();fillTree(true);sync()}
 function show(next){
  if(!next){src=null;run++;scene.clear();cols=null;groups=[];fillTree(true);return}
  if(src&&src.c===next.c&&src.arr===next.arr)return;const was=src&&{nx:src.c.nx,ny:src.c.ny,nz:V.nz,Lx:V.Lx,bottom:V.bottom},fresh2=!was||was.nx!==next.c.nx||was.ny!==next.c.ny;src=next;stopSweep();marker=null;pictures.clear();cache.clear();polished.clear();cubeKey=null;cubeJob='';jobs.clear();kept3.clear();run++;cols=null;frame();
  const mid=[src.c.nx,src.c.ny,V.nz].map(n=>(n-1)>>1);if(next.pos)pos=next.pos.map((v,a)=>v??(fresh2?mid[a]:pos[a]));else if(fresh2)pos=mid;pos=pos.map((v,a)=>clip(v,[src.c.nx,src.c.ny,V.nz][a]));if(fresh2||V.bottom!==was?.bottom)oct='';
  scene.view.back=S.back;looked=lookKey()+fill()+document.documentElement.dataset.theme+S.back;planes();block();volume();wells();sliders();tools3.reset();maps3?.fresh();waves3?.fresh();store3?.draw();sync();fillTree(true);beds();
 }
 const link=studioDisplays.linked;
 studioDisplays.add(canvas,{name:title,fit:()=>api.fit(),fields:()=>[link('palette','Palette'),link('gain','Gain'),link('polarity','Polarity'),link('vpPalette','Property palette'),
  {label:'Background',type:'select',options:['Automatic','White','Black'].map(v=>[v,v]),get:()=>S.back,set:v=>{S.back=v;save();refresh(true)},reset:()=>{S.back='Automatic';save();refresh(true)}},
  {label:'Vertical scale',type:'number',min:.1,max:50,step:'any',get:()=>Number((S.tall||own()).toPrecision(3)),set:v=>{if(Number(v)>0){S.tall=Number(v);save();tall();sync();scene.draw()}},reset:()=>{S.tall=0;save();tall();sync();scene.draw()}}]});
 for(const id of ['palette','gain','polarity','vpPalette','earthMin','earthMax'])for(const t of ['input','change'])$(id)?.addEventListener(t,()=>{if(shown())requestAnimationFrame(()=>refresh())});
 new MutationObserver(()=>{if(src&&shown())refresh()}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});new ResizeObserver(()=>{sync();if(shown())scene.draw()}).observe(canvas);
 const api={host,canvas,scene,show,refresh,wells,facts:(x,y)=>{const h=hit(x,y);return h&&{...facts(h),axis:h.axis,bed:h.bed?.name}},fit(){scene.turn({zoom:1,pan:[0,0,0],yaw:scene.view.yaw})},look:(yaw,pitch)=>scene.turn({yaw,pitch}),
  // Positions that come from outside do not go back there.
  place(p){if(!src||nowMoving||grab)return;const q=p.map((v,a)=>v===null||v===undefined?pos[a]:clip(v,[src.c.nx,src.c.ny,V.nz][a]));if(q.some((v,a)=>v!==pos[a])){pos=q;planes();sliders()}},
  set(k,v){S[k]=v;save();planes();block();volume();showing();wells();tools3.redraw();maps3?.draw();scene.view.light=S.light;oct='';fillTree(true);sync();scene.draw()},parts(){return groups.map(g=>({id:g.id,name:g.name,type:g.type,color:g.color,on:!hidden.has(g.id)&&S[g.type==='bed'?'layers':'bodies']}))},
  // Shows or hides one bed or body, or shows it alone.
  flip(id,alone){const g=groups.find(q=>q.id===id);if(!g)return;const k=g.type==='bed'?'layers':'bodies';if(alone){for(const q of groups)hidden.add(q.id);hidden.delete(id);S[k]=true}else if(!S[k]){S[k]=true;hidden.delete(id)}else hidden.has(id)?hidden.delete(id):hidden.add(id);save();showing();fillTree(true);sync();scene.draw();document.dispatchEvent(new Event('studio-bodies'))},get maps(){return maps3},get waves(){return waves3},get tools(){return tools3},get detail(){return names.filter(n=>scene.items.get(n+'D'))},get state(){return {...S,pos:[...pos],source:src,frame:V,groups:groups.map(g=>g.name),fine:!!cols?.full,fill:fill()}},get shown(){return shown()}};
 // A sharp still on white or black for a figure. The view on the screen stays as it is.
 api.still=async(back,scale)=>{if(!src||!shown())return null;const was=S.back;S.back=back;refresh(true);const c=canvas.style.color;canvas.style.color=back==='White'?'#111':'#eee';try{const b=await scene.shoot(scale);return b?await createImageBitmap(b):null}finally{canvas.style.color=c;S.back=was;refresh(true);scene.draw()}};
 sync();return api;
}
return {create,fills};
})();

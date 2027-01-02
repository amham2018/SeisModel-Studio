// Wells of the project: positions, paths, tops, checkshots, logs and ties, drawn on the sections.
const studioWells=(()=>{
'use strict';
const R=wellRecords,box=$('wellsWindow'),pool=new Map(),paths=new WeakMap(),logs=new WeakMap(),frames=new WeakMap(),clampTo=(v,n)=>Math.max(0,Math.min(n-1,v)),fmt=(v,d=1)=>Number.isFinite(v)?v.toFixed(d):'–';
let set={list:[],reach:500,curve:'none'},picked=null;
const find=id=>set.list.find(w=>w.id===id),current=()=>find(picked)||null,color=w=>studioSeries()[set.list.indexOf(w)%studioSeries().length];
const say=(text,bad=false)=>{$('wlStatus').textContent=text;$('wlStatus').classList.toggle('wlBad',bad)};

/* A well is replaced, never changed, so everything derived from it can be kept beside it. */
const curvesOf=w=>{if(!w.log)return null;let a=logs.get(w.log);if(!a)logs.set(w.log,a=R.readLog(w.log));return a};
function pathOf(w){let p=paths.get(w);if(!p){const depth=w.log?curvesOf(w).depth:null;paths.set(w,p={stations:R.trajectory(w.survey),end:R.deepest(w,depth)})}return p}
const endOf=w=>pathOf(w).end||(D?.c.maxDepth||3000)+w.kb;
// Position at a measured depth: map coordinates, metres along (u) and across (v) the survey, and depth below datum.
function spot(w,md,c=D?.c){
 const q=R.at(pathOf(w).stations,md),X=w.x+q.east,Y=w.y+q.north,out={md,X,Y,z:q.tvd-w.kb};
 if(c){const a=c.az*Math.PI/180,dx=X-c.x0,dy=Y-c.y0;out.u=dx*Math.sin(a)+dy*Math.cos(a);out.v=dx*Math.cos(a)-dy*Math.sin(a)}
 return out;
}
const mapAt=(c,u,v)=>{const q=geom(c,u/c.dx,v/c.dy,0);return [q.mx,q.my]};
const inside=(p,c)=>p.u>=-c.dx/2&&p.u<=(c.nx-.5)*c.dx&&(c.ny<2||p.v>=-c.dy/2&&p.v<=(c.ny-.5)*c.dy);
const bin=(p,c)=>({x:clampTo(Math.round(p.u/c.dx),c.nx),y:clampTo(Math.round(p.v/c.dy),c.ny)});
// Two-way time of the earth model in the column below a point.
function modelTwt(c,p,z){
 let f=frames.get(c);if(!f)frames.set(c,f=new Map());const {x,y}=bin(p,c),key=y*c.nx+x;let m=f.get(key);if(!m)f.set(key,m=studioWellTie.modelTime(c,x,y));
 const last=m.z.length-1;return z<=0?0:z>m.z[last]?m.t[last]+(z-m.z[last])*(m.t[last]-m.t[last-1])/(m.z[last]-m.z[last-1]):wellTie.lerp(m.z,m.t,z);
}
const known=new WeakMap();
function relation(w){let a=known.get(w);if(!a){a=(w.tie?w.tie.td:w.shots.map(([md,t])=>[spot(w,md,null).z,t])).filter((r,i,all)=>!i||r[0]>all[i-1][0]);known.set(w,a=a.length?{z:a.map(r=>r[0]),t:a.map(r=>r[1])}:{z:[]})}return a}
// The tie comes first, then checkshots, then the model. Above and below the measured range the model is moved to meet it.
function twt(w,p,c=D.c){
 const k=relation(w),n=k.z.length;if(!n)return modelTwt(c,p,p.z);
 if(p.z>=k.z[0]&&p.z<=k.z[n-1])return n===1?k.t[0]:wellTie.lerp(k.z,k.t,p.z);
 const e=p.z<k.z[0]?0:n-1;if(!e&&k.z[0]>0){const top=modelTwt(c,p,k.z[0]);return top?modelTwt(c,p,p.z)*k.t[0]/top:k.t[0]}return modelTwt(c,p,p.z)+k.t[e]-modelTwt(c,p,k.z[e]);
}

/* Drawing on the sections */
const NS='http://www.w3.org/2000/svg',layers=[$('model'),$('view')].map(cv=>{const s=document.createElementNS(NS,'svg');s.setAttribute('class','wlLayer');s.setAttribute('preserveAspectRatio','none');s.setAttribute('aria-hidden','true');cv.parentElement.append(s);return {cv,s}});
const tidy=s=>s.replace(/[&<>"]/g,k=>'&#'+k.charCodeAt(0)+';');
function paintLayer({cv,s}){
 s.replaceChildren();const c=D?.c,{w:W0,h:H0}=studioPlotSizes.get(cv)||{},earth=cv.id==='model';if(!c||!W0||!set.list.some(w=>w.show)||!earth&&!$('reliefOrbit').hidden)return;
 const mode=earth?'Inline section':val('display'),cross=mode==='Crossline section',slice=mode==='Time slice',time=!earth&&c.domain==='Time',z=earth?vpZoom:zoom;
 const L=STUDIO_PLOT_LEFT,T=STUDIO_PLOT_TOP,W=W0-L-(earth?STUDIO_MODEL_RIGHT:20),H=H0-T-STUDIO_PLOT_BOTTOM,line=clamp(num('iy'),c.ny-1)*c.dy,col=clamp(num('ix'),c.nx-1)*c.dx;
 const wide=(cross?(c.ny-1)*c.dy:(c.nx-1)*c.dx)||1,deep=earth?c.maxDepth:time?(c.ns-1)*c.dt:(c.ns-1)*c.dz,px=a=>L+(a/wide-z.x)*z.zx*W,py=b=>T+(b/(slice?(c.ny-1)*c.dy||1:deep)-z.y)*z.zy*H;
 s.setAttribute('viewBox','0 0 '+W0+' '+H0);const id=cv.id+'Wells',f=v=>v.toFixed(1);let out='<clipPath id="'+id+'"><rect x="'+L+'" y="'+T+'" width="'+W+'" height="'+H+'"/></clipPath><g clip-path="url(#'+id+')">';
 const text=(x,y,t,size)=>'<text x="'+f(x)+'" y="'+f(y)+'"'+(size?' font-size="'+size+'"':'')+'>'+tidy(t)+'</text>',stroke=(d,w,colour,more='')=>'<path d="'+d+'" stroke="#fff" stroke-width="'+(w+2)+'" opacity=".85"/><path d="'+d+'" stroke="'+colour+'" stroke-width="'+w+'"'+more+'/>';
 let named=0;for(const w of set.list){
  if(!w.show)continue;const end=endOf(w),n=w.survey.length?180:60,colour=color(w);
  const project=md=>{const p=spot(w,md,c),level=time||slice&&c.domain==='Time'?twt(w,p,c):p.z;return {p,level,x:px(cross?p.v:p.u),y:slice?py(p.v):py(level),near:slice||Math.abs(cross?p.u-col:p.v-line)<=set.reach}};
  const pts=Array.from({length:n+1},(_,i)=>project(end*i/n)).filter(q=>q.level>=0||slice);let d='',on=false,first=null;
  for(const q of pts){if(q.near){d+=(on?'L':'M')+f(q.x)+' '+f(q.y);if(!first&&q.x>=L-1&&q.x<=L+W+1&&q.y>=T-1&&q.y<=T+H)first=q}on=q.near}
  if(!d)continue;
  if(slice){
   const level=num('slice');out+=stroke(d,1.2,colour,' stroke-dasharray="4 3"');let hit=null;for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i];if((a.level-level)*(b.level-level)<=0&&a.level!==b.level){const k=(level-a.level)/(b.level-a.level);hit=[a.x+k*(b.x-a.x),a.y+k*(b.y-a.y)];break}}
   if(hit)out+='<circle cx="'+f(hit[0])+'" cy="'+f(hit[1])+'" r="5" fill="'+colour+'" stroke="#fff" stroke-width="2"/>'+text(hit[0]+8,hit[1]+4,w.name);continue;
  }
  out+=stroke(d,2.2,colour);
  if(set.curve!=='none'&&w.log){
   const a=curvesOf(w),v=set.curve==='gamma'?a.gamma:set.curve==='velocity'?a.velocity:a.velocity&&a.density?a.velocity.map((q,i)=>q*a.density[i]):null;
   if(v){const step=Math.max(1,Math.floor(v.length/500)),at=[],vals=[];for(let i=0;i<v.length;i+=step){let q=0,m=0;for(let j=i;j<Math.min(v.length,i+step);j++)if(Number.isFinite(v[j])){q+=v[j];m++}at.push(a.depth[i]);vals.push(m?q/m:NaN)}
    const good=vals.filter(Number.isFinite).sort((x,y)=>x-y),lo=good[Math.floor(good.length*.03)],hi=good[Math.floor(good.length*.97)];let e='',go=false;
    if(hi>lo)at.forEach((md,i)=>{const q=project(md),fine=q.near&&Number.isFinite(vals[i])&&q.level>=0;if(fine)e+=(go?'L':'M')+f(q.x+5+32*Math.max(0,Math.min(1,(vals[i]-lo)/(hi-lo))))+' '+f(q.y);go=fine});if(e)out+=stroke(e,1.1,colour)}
  }
  let last=-99;for(const [name,md] of w.tops){const q=project(md);if(!q.near||q.level<0)continue;out+='<path d="M'+f(q.x-7)+' '+f(q.y)+'h14" stroke="#fff" stroke-width="4"/><path d="M'+f(q.x-7)+' '+f(q.y)+'h14" stroke="#111" stroke-width="2"/>';if(q.y-last>11){out+=text(q.x-10,q.y+4,name).replace('<text','<text text-anchor="end"');last=q.y}}
  if(first)out+=text(first.x+6,Math.max(T+13,first.y+4)+13*(named++%3),w.name);
 }
 s.innerHTML=out+'</g>';
}
let queued=false;const repaint=()=>{if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;for(const l of layers)try{paintLayer(l)}catch(e){l.s.replaceChildren();console.warn('Wells not drawn. '+e.message)}if(box.open)paintMap()})}};
for(const {cv} of layers)new MutationObserver(repaint).observe(cv.parentElement.querySelector('.studio-native-axes'),{childList:true});
document.addEventListener('studio-draw',repaint);

/* Changes */
function told(edited=true){if(edited)window.studioProjects?.changed();document.dispatchEvent(new Event('studio-wells'));repaint();if(box.open)paint()}
function replace(w,patch){const i=set.list.findIndex(q=>q.id===w.id),next={...w,...patch};if(['survey','kb','log'].some(k=>k in patch&&patch[k]!==w[k]))next.tie=null;if(next.log)pool.set(next.log.id,next.log);set={...set,list:set.list.map((q,k)=>k===i?next:q)};told();return next}
function add(w){
 if(set.list.length>=200)throw Error('Use 200 wells or fewer.');const c=D?.c||config(true),names=new Set(set.list.map(q=>q.name));let name=(w.name||'Well '+(set.list.length+1)).slice(0,60),k=2;while(names.has(name))name=(w.name||'Well').slice(0,55)+' '+k++;
 const [x,y]=Number.isFinite(w.x)&&Number.isFinite(w.y)?[w.x,w.y]:here(c),well={kb:0,td:0,survey:[],tops:[],shots:[],log:null,tie:null,show:true,...w,id:crypto.randomUUID(),name,x,y};
 if(well.log)pool.set(well.log.id,well.log);set={...set,list:[...set.list,well]};picked=well.id;told();return well;
}
const round2=v=>Math.round(v*100)/100,here=c=>mapAt(c,Math.round(window.studioFrame.fraction()*(c.nx-1))*c.dx,clamp(num('iy'),c.ny-1)*c.dy).map(round2);
function lasLog(file){const get=k=>{const i=wellTie.guess(file.curves,k);return i<0?null:wellTie.convert(file.curves[i],k)};const velocity=get('velocity');if(!velocity)throw Error('No sonic or velocity curve was found.');return {depth:get('depth'),velocity,density:get('density'),shear:get('shear'),gamma:get('gamma')}}
async function readLas(f){
 if(f.size>60e6)throw Error('Use a LAS file under 60 MB.');const file=wellTie.las(await f.text()),head=(names,units)=>{for(const n of names){const q=file.well[n],v=Number(q?.value);if(q?.value&&Number.isFinite(v)&&q.unit in units)return v*units[q.unit]}return NaN},m={'':1,M:1},ft={...m,F:.3048,FT:.3048};
 const kb=head(['EKB','KB','EREF','ELEV'],ft);return {name:(file.well.WELL?.value||f.name.replace(/\.[^.]*$/,'')).slice(0,60),x:head(['XCOORD','X','XWELL','EASTING','XUTM'],m),y:head(['YCOORD','Y','YWELL','NORTHING','YUTM'],m),kb:Number.isFinite(kb)?kb:0,log:R.packLog(lasLog(file),f.name)};
}
async function importFiles(files){
 const failed=[];let n=0;for(const f of files){try{say('Reading '+f.name+'…');const w=await readLas(f);if(!Number.isFinite(w.x)||!Number.isFinite(w.y))delete w.x,delete w.y;add(w);n++}catch(e){failed.push(f.name+': '+e.message)}}
 const out=D?set.list.slice(-n||set.list.length).filter(w=>!inside(spot(w,0),D.c)).length:0;
 say((n?n+(n===1?' well':' wells')+' imported.'+(out?' '+out+' outside the survey.':'')+' Check the position and reference elevation.':'')+(failed.length?' Not read: '+failed.slice(0,3).join(' '):''),!!failed.length);
}
// The log a tool would record along the path through the earth model.
function modelLog(w,c=D?.c){
 if(!c)throw Error('Generate a model first.');const end=endOf(w),step=Math.max(.5,Math.min(5,end/5000)),raw={depth:[],velocity:[],density:[],shear:[],gamma:[]},columns=new Map();
 for(let md=0;md<=end+1e-6;md+=step){const p=spot(w,md,c);if(p.z<0||p.z>c.maxDepth||!inside(p,c))continue;const {x,y}=bin(p,c),key=y*c.nx+x;let k=columns.get(key);if(!k)columns.set(key,k=c.importGrid?{x,y}:earthColumn(c,x,y));if(!c.importGrid&&p.z<k.water)continue;
  const q=n=>earthProperty(n,c,k,p.z);raw.depth.push(md);raw.velocity.push(q('velocity'));raw.density.push(q('density'));raw.shear.push(q('shear'));const clay=k.history?geologyHistory.material(k.history,p.z).clay:c.importGrid?.rocks?({Sand:.08,'Gas sand':.08,'Oil sand':.08,Siltstone:.45,Shale:.8,Marl:.55,Limestone:.1,Chalk:.08,Dolomite:.1,Reef:.06,Salt:.02,Anhydrite:.02,Coal:.2,Basalt:.25,'Volcanic ash':.9,'CO2 sand':.08,'Glacial till':.5,Peat:.2,'Karst limestone':.1,Granite:.75,Slate:.7,'Massive sulphide':.05})[earthModels.rocks[c.importGrid.rocks[(Math.min(c.importGrid.ny-1,y)*c.importGrid.nx+x)*c.importGrid.nz+Math.min(c.importGrid.nz-1,Math.floor(p.z/c.importGrid.dz))]]]??-1:-1;raw.gamma.push(clay>=0?20+110*clay:NaN)}
 if(raw.depth.length<8)throw Error('The path does not pass through the earth model. Check the position and depth.');return R.packLog(raw,'Earth model');
}
function saveLas(w){
 const a=curvesOf(w),miss=-999.25,item=(k,unit,value,text)=>(k+'.'+unit).padEnd(12)+' '+String(value).padEnd(24)+': '+text,cell=(v,d)=>(Number.isFinite(v)?v:miss).toFixed(d).padStart(12);
 const text=['~Version',item('VERS','','2.0','CWLS LAS version 2.0'),item('WRAP','','NO','One line per depth'),'~Well',item('STRT','M',a.depth[0].toFixed(3),'Start depth'),item('STOP','M',a.depth.at(-1).toFixed(3),'Stop depth'),item('STEP','M',0,'Step, 0 for irregular'),item('NULL','',miss,'Null value'),item('WELL','',w.name,'Well name'),item('XCOORD','M',w.x,'Surface X'),item('YCOORD','M',w.y,'Surface Y'),item('EKB','M',w.kb,'Reference above datum'),
  '~Curve',item('DEPT','M','','Measured depth'),item('TVDSS','M','','Vertical depth below datum'),item('VP','M/S','','P-wave velocity'),item('VS','M/S','','S-wave velocity'),item('RHOB','G/C3','','Density'),item('GR','GAPI','','Gamma ray'),'~A',...Array.from(a.depth,(z,i)=>cell(z,3)+cell(spot(w,z,null).z,3)+cell(a.velocity?.[i],2)+cell(a.shear?.[i],2)+cell(a.density?.[i],4)+cell(a.gamma?.[i],2))].join('\n')+'\n';
 download(w.name.replace(/[^\w-]+/g,'_')+'.las',[text],'text/plain');
}

/* Window */
function topRows(w){
 return w.tops.map(([name,md])=>{const p=spot(w,md),out={name,md,...p,t:NaN,layer:''};if(!D)return out;const c=D.c;if(!inside(p,c))return {...out,layer:'Outside survey'};out.t=twt(w,p);
  if(!c.importGrid){const {x,y}=bin(p,c),b=earthColumn(c,x,y).bounds;if(b.length){let k=0;b.forEach((q,i)=>{if(Math.abs(q-p.z)<Math.abs(b[k]-p.z))k=i});const d=p.z-b[k];out.layer='Layer '+(k+1)+', '+(d>0?'+':'')+fmt(d,0)+' m'}}return out});
}
function paint(){
 const w=current(),c=D?.c;
 $('wlList').replaceChildren(...set.list.map(q=>{const row=document.createElement('div'),tick=Object.assign(document.createElement('input'),{type:'checkbox',checked:q.show,title:'Show on sections'}),dot=document.createElement('i'),name=document.createElement('span'),info=document.createElement('em');row.setAttribute('role','option');row.setAttribute('aria-selected',String(q===w));row.tabIndex=0;dot.style.background=color(q);name.textContent=q.name;info.textContent=q.tie?'tied':q.log?'log':'';tick.setAttribute('aria-label','Show '+q.name);
  tick.onclick=e=>{e.stopPropagation();replace(find(q.id),{show:!q.show})};row.onclick=()=>{picked=q.id;paint();paintMap()};row.onkeydown=e=>{if(e.target===row&&(e.key==='Enter'||e.key===' ')){e.preventDefault();row.click()}};row.append(tick,dot,name,info);return row}));
 $('wlForm').style.visibility=w?'':'hidden';$('wlRemove').disabled=!w;$('wlReach').value=set.reach;$('wlCurve').value=set.curve;$('wlExport').disabled=!set.list.some(q=>q.tops.length);
 const rows=w?topRows(w):[];$('wlRows').replaceChildren(...rows.map(r=>{const tr=document.createElement('tr');for(const v of [r.name,fmt(r.md),fmt(r.z),fmt(r.X,0),fmt(r.Y,0),fmt(r.t,0),r.layer])tr.insertCell().textContent=v;return tr}));
 if(!w)return;const fill=(id,v)=>{if($(id)!==document.activeElement||!box.contains(document.activeElement)||$(id).dataset.well!==w.id)$(id).value=v;$(id).dataset.well=w.id};
 fill('wlName',w.name);fill('wlX',w.x);fill('wlY',w.y);fill('wlKB',w.kb);fill('wlTD',w.td||'');fill('wlSurvey',w.survey.map(r=>r.join(' ')).join('\n'));fill('wlTopsText',w.tops.map(r=>r.join(' ')).join('\n'));fill('wlShots',w.shots.map(r=>r.join(' ')).join('\n'));
 const a=curvesOf(w),foot=spot(w,endOf(w)),head=spot(w,0),drift=Math.hypot(foot.X-head.X,foot.Y-head.Y);
 $('wlLogNote').textContent=(a?w.log.source+': '+fmt(a.depth[0],0)+'–'+fmt(a.depth.at(-1),0)+' m MD, '+a.depth.length+' samples, '+['velocity','density','shear','gamma'].filter(k=>a[k]).join(', ')+'. ':'No log. ')+'Bottom at '+fmt(foot.z,0)+' m TVDSS'+(drift>1?', '+fmt(drift,0)+' m from the wellhead':'')+'.'+(c&&!inside(head,c)?' The wellhead is outside the survey.':c?' Wellhead at '+(c.ny>1?'inline '+(c.il+bin(head,c).y*c.step)+', ':'')+'crossline '+(c.xl+bin(head,c).x*c.step)+(c.ny<2&&Math.abs(head.v)>1?', '+fmt(Math.abs(head.v),0)+' m off the line':'')+'.':'')+(w.tie?' Tied'+(w.tie.r===null?'':', correlation '+fmt(w.tie.r,2))+'.':'');
 for(const id of ['wlSaveLog','wlCompare','wlTie'])$(id).disabled=!w.log?.velocity;$('wlModelLog').disabled=!D;
}
let marks=[];
function paintMap(){
 const {ctx:g,w:W,h:H}=studioPlotCanvas($('wlMap')),css=getComputedStyle(document.documentElement),v=k=>css.getPropertyValue(k).trim(),c=D?.c;g.clearRect(0,0,W,H);marks=[];if(!c)return;
 // A single line has no map worth looking at, so the wells stand in its earth.
 if(c.ny===1&&studioFirst.earth($('wlMap'),{title:'Wells along the line',note:set.list.length?'':'Import LAS files, or press Drill 5 wells.',over:(f,q)=>{set.list.forEach(w=>{const end=endOf(w),on=w.id===picked,list=Array.from({length:41},(_,i)=>{const p=spot(w,end*i/40);return {x:bin(p,c).x*c.dx,z:Math.max(0,p.z)}});studioFirst.path(f,q,list,'#fff',on?7:5);studioFirst.path(f,q,list,color(w),on?4:2.5);const [x,y]=f.at(list[0].x,list[0].z);studioKit.tag(q,w.name,x+8,y+16);marks.push({id:w.id,x,y:y+8})})}}))return;
 const corners=[[0,0],[c.nx-1,0],[c.nx-1,c.ny-1],[0,c.ny-1]].map(([i,j])=>mapAt(c,i*c.dx,j*c.dy)),tracks=set.list.map(w=>{const end=endOf(w),n=w.survey.length?80:1;return Array.from({length:n+1},(_,i)=>{const p=spot(w,end*i/n);return [p.X,p.Y]})}),all=[...corners,...tracks.flat()];
 let [x0,x1,y0,y1]=[Infinity,-Infinity,Infinity,-Infinity];for(const [x,y] of all){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}const k=Math.min((W-120)/Math.max(1,x1-x0),(H-70)/Math.max(1,y1-y0)),px=x=>W/2+(x-(x0+x1)/2)*k,py=y=>H/2-(y-(y0+y1)/2)*k,draw=a=>{g.beginPath();a.forEach(([x,y],i)=>g[i?'lineTo':'moveTo'](px(x),py(y)));g.stroke()};
 g.font='10.5px '+v('--font');g.strokeStyle=v('--muted');g.lineWidth=1.5;draw([...corners,corners[0]]);
 const y=clamp(num('iy'),c.ny-1)*c.dy;if(c.ny>1){g.setLineDash([5,4]);draw([mapAt(c,0,y),mapAt(c,(c.nx-1)*c.dx,y)]);g.setLineDash([])}
 set.list.forEach((w,i)=>{const [a]=tracks[i],on=w.id===picked;g.strokeStyle=color(w);g.lineWidth=on?3.5:2;draw(tracks[i]);g.fillStyle=color(w);g.beginPath();g.arc(px(a[0]),py(a[1]),on?6:4.5,0,7);g.fill();g.strokeStyle=v('--panel');g.lineWidth=1.5;g.stroke();g.fillStyle=v('--text');g.textAlign='left';g.fillText(w.name,px(a[0])+9,py(a[1])+4);marks.push({id:w.id,x:px(a[0]),y:py(a[1])})});
 const bar=[1,2,5].flatMap(m=>[1,10,100,1e3,1e4,1e5].map(e=>m*e)).sort((a,b)=>a-b).filter(m=>m*k<W*.25).at(-1);if(bar){g.strokeStyle=g.fillStyle=v('--text');g.lineWidth=2;g.beginPath();g.moveTo(12,H-12);g.lineTo(12+bar*k,H-12);g.stroke();g.fillText(bar>=1000?bar/1000+' km':bar+' m',12,H-19)}
 g.fillStyle=v('--text');g.textAlign='center';g.fillText('N',W-20,14);g.beginPath();g.moveTo(W-20,18);g.lineTo(W-25,32);g.lineTo(W-15,32);g.fill();
}
const guard=fn=>async(...a)=>{try{await fn(...a)}catch(e){say(e.message,true)}};
const edit=(id,read)=>{$(id).addEventListener('change',guard(()=>{const w=find($(id).dataset.well);if(!w)return;replace(w,read($(id).value));say('')}))},number=(v,what)=>{const n=Number(v);if(v.trim()===''||!Number.isFinite(n))throw Error('Enter '+what+'.');return n};
edit('wlName',v=>{if(!v.trim())throw Error('Enter a name.');return {name:v.trim().slice(0,60)}});edit('wlX',v=>({x:number(v,'the X coordinate')}));edit('wlY',v=>({y:number(v,'the Y coordinate')}));edit('wlKB',v=>{const kb=number(v,'the reference elevation');if(Math.abs(kb)>9000)throw Error('Enter a reference elevation within 9,000 m.');return {kb}});edit('wlTD',v=>{const td=v.trim()===''?0:number(v,'the total depth');if(td<0||td>20000)throw Error('Enter a total depth up to 20,000 m.');return {td}});
edit('wlSurvey',v=>({survey:R.survey(v)}));edit('wlTopsText',v=>({tops:R.tops(v)}));edit('wlShots',v=>({shots:R.shots(v),tie:null}));
const file=(button,input,fn)=>{$(button).onclick=()=>$(input).click();$(input).onchange=guard(async()=>{const f=[...$(input).files];$(input).value='';if(f.length)await fn(f)})};
file('wlImport','wlFiles',importFiles);
file('wlSurveyFile','wlSurveyInput',async([f])=>{const id=picked;if(f.size>5e6)throw Error('Use a deviation file under 5 MB.');const survey=R.survey(await f.text()),w=find(id);if(w){replace(w,{survey});say(survey.length+' stations read.')}});
file('wlLoadLog','wlLogInput',async([f])=>{const id=picked,{log}=await readLas(f),w=find(id);if(w){replace(w,{log});say(f.name+' loaded.')}});
$('wlDrill').onclick=guard(async()=>{$('wlDrill').disabled=true;try{await studioWellPanel.drill(say);say('Five wells with logs and tops from the model.')}finally{$('wlDrill').disabled=false}});$('wlNew').onclick=guard(()=>{add({});say('Enter its position, or keep it at the current section position.')});
$('wlRemove').onclick=()=>{const i=set.list.findIndex(w=>w.id===picked),name=set.list[i].name;set={...set,list:set.list.filter(w=>w.id!==picked)};picked=set.list[Math.min(i,set.list.length-1)]?.id??null;told();say(name+' removed. Undo restores it.')};
$('wlHere').onclick=guard(()=>{if(!D)throw Error('Generate a model first.');const [x,y]=here(D.c);replace(current(),{x,y})});
$('wlModelLog').onclick=guard(()=>{replace(current(),{log:modelLog(current())});say('Log read from the earth model along the path.')});$('wlSaveLog').onclick=guard(()=>saveLas(current()));
const vertical=w=>{const a=curvesOf(w);return {depth:Float64Array.from(a.depth,md=>spot(w,md,null).z+w.kb),velocity:a.velocity,density:a.density,shear:a.shear,gamma:a.gamma}};
$('wlCompare').onclick=guard(()=>{const w=current(),log=wellTie.condition(vertical(w),{elevation:w.kb});window.studioFrame.overlay({...log,name:w.name});if(D){const p=spot(w,curvesOf(w).depth[0]);window.studioFrame.place(p.u/((D.c.nx-1)*D.c.dx||1))}box.close()});
$('wlTie').onclick=()=>{const id=picked;box.close();studioWellTie.open(id)};
$('wlReach').onchange=guard(()=>{const v=number($('wlReach').value,'a distance');if(v<0||v>1e5)throw Error('Enter a distance up to 100,000 m.');set={...set,reach:v};told();say('')});$('wlCurve').onchange=()=>{set={...set,curve:$('wlCurve').value};told()};
$('wlExport').onclick=()=>{const cell=s=>/^[=+@-]/.test(s)?'"\''+s.replace(/"/g,'""')+'"':'"'+s.replace(/"/g,'""')+'"';download('well-tops.csv',[['well,top,md_m,tvdss_m,x_m,y_m,twt_ms',...set.list.flatMap(w=>topRows(w).map(r=>[cell(w.name),cell(r.name),r.md,r.z.toFixed(3),r.X.toFixed(2),r.Y.toFixed(2),Number.isFinite(r.t)?r.t.toFixed(2):''].join(',')))].join('\n')+'\n'],'text/csv')};
$('wlMap').onclick=e=>{const p=studioPlotPointer($('wlMap'),e),q=marks.map(m=>({...m,d:Math.hypot(m.x-p.x,m.y-p.y)})).sort((a,b)=>a.d-b.d)[0];if(q&&q.d<24){picked=q.id;paint();paintMap()}};
$('wlClose').onclick=()=>box.close();box.addEventListener('keydown',e=>e.stopPropagation());for(const type of ['input','change'])box.addEventListener(type,e=>e.stopPropagation());
new ResizeObserver(()=>{if(box.open)paintMap()}).observe($('wlMap'));document.addEventListener('seismodel-generated',()=>{repaint();if(box.open)paint()});new MutationObserver(repaint).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
function open(id){if(id&&find(id))picked=id;if(!current())picked=set.list[0]?.id??null;if(!box.open)box.showModal();say(set.list.length?'':'Import LAS files, or add a well and read its log from the earth model.');paint();paintMap()}

/* Project: the running journal holds a reference to each log, files hold the log itself. */
const swap=(text,log)=>{if(!text||!text.includes('"wells":'))return text;const o=JSON.parse(text);if(o.wells)o.wells.list=o.wells.list.map(w=>w.log?{...w,log:log(w.log)}:w);return JSON.stringify(o)};
return {
 open,add,replace,modelLog,mapAt,spot,twt,curves:curvesOf,vertical,relation,modelTwt,bin,pathOf,endOf,get list(){return set.list},get reach(){return set.reach},find,
 toggle:id=>replace(find(id),{show:!find(id).show}),
 record:()=>set.list.length?{...set,list:set.list.map(w=>w.log?{...w,log:{id:w.log.id}}:w)}:undefined,
 validate:data=>R.validate(data,id=>pool.get(id)),
 restore(next){set=next;for(const w of set.list)if(w.log)pool.set(w.log.id,w.log);if(!find(picked))picked=null;told(false)},
 full:text=>swap(text,l=>pool.get(l.id)||l),light:text=>swap(text,l=>({id:l.id}))
};
})();
window.studioWells=studioWells;

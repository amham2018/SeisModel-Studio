// Many versions of one geology: random changes of layers, rock, events and fluid, and their match with a target section.
// Kept in one function because workers receive its source text.
function scenarioLibrary(){
 const {abs,max,min,round,sqrt,log,cos,PI,floor,exp}=Math,clip=(v,a,b)=>max(a,min(b,v));
 const random=seed=>{let a=Math.imul(seed|0,0x9e3779b1)^0x5bd1e995;return()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};};
 const FLUIDS=['fluid','property','plume','state'],still=['seed','az','layer','last','vp','rho','vs','qp','detail','flat','phi','sat','mineral','cap','cutPhi','cutClay','sand','silt','mud','stress','scale','levels','hurst','sw','transition','y'];
 // Version j. o: depth, speed, rock (% for 80% of the versions), events (%), contact (m), fluid (keep, both, without), seed. fields: numeric limits of the event settings, per type.
 function draw(c,o,fields,j){
  const r=random((o.seed+1)*7919+j*104729),n=()=>clip(sqrt(-2*log(1-r()))*cos(2*PI*r()),-2.5,2.5)/1.281552,p={},L=c.layers,layers=[],all=n();let old=0,now=0;
  // Thickness and velocity change in part together and in part layer by layer.
  L.forEach((a,k)=>{const thick=(a[0]-old)*clip(1+o.depth/100*(.6*n()+.8*(k?layers.tie:layers.tie=n())),.25,3);old=a[0];now+=max(1,thick);const dv=clip(1+o.speed/100*(.6*all+.8*n()),.5,1.8),v=clip(a[1]*dv,1450,8500),d=clip(a[2]*(v/a[1])**.25*(1+o.rock/100*n()),1.2,3.4),s=a[3]>0?min(.82*v,a[3]*v/a[1]):a[3];layers.push([round(now*10)/10,round(v),+d.toFixed(3),...(a.length>3?[s>0?round(s):s]:[])]);});
  delete layers.tie;const deep=L.length-1;p['Depth of the deepest layer (%)']=100*(layers[deep][0]/L[deep][0]-1);p['Mean velocity (%)']=100*(L.reduce((s,a,k)=>s+layers[k][1]/a[1],0)/L.length-1);L.forEach((a,k)=>{if(L.length<=12||k%Math.ceil(L.length/12)===0)p['Velocity of layer '+(k+1)+' (%)']=100*(layers[k][1]/a[1]-1);});
  let events=null,wet=null;if(c.geoHistory){
   const seen={};events=JSON.parse(c.geoHistory);for(const e of events){if(e.on===false)continue;const f=fields[e.type]||{},fluid=FLUIDS.includes(e.type);seen[e.type]=(seen[e.type]||0)+1;const name=(e.name||f.name||e.type)+(seen[e.type]>1?' '+seen[e.type]:'');
    if(fluid&&e.type!=='state'){if(wet===null)wet=o.fluid==='both'?r()<.5:o.fluid!=='without';if(e.type==='property'){if(!wet)e.p.fluid='None';}else e.on=wet;if(wet&&e.p.contact>0&&o.contact){const d=o.contact*n();e.p.contact=clip(round(10*(e.p.contact+d))/10,1,30000);p[name+': contact (m)']=d;}continue;}
    if(!o.events)continue;for(const [k,v] of Object.entries(e.p)){const lim=f.keys?.[k];if(!lim||typeof v!=='number'||!v||still.includes(k))continue;const d=k==='x'?.25*o.events*n():o.events/100*n()*v,whole=Number.isInteger(v)&&(abs(v)<=60&&['count'].includes(k)),q=clip(v+d,lim.low,lim.high);e.p[k]=whole?max(1,round(q)):+q.toPrecision(5);p[name+': '+lim.label.replace(/ \(.*/,'').toLowerCase()+(k==='x'?' (% of the line)':' (%)')]=k==='x'?e.p[k]-v:100*(e.p[k]/v-1);}
    if(e.p.base!==undefined&&e.p.top!==undefined&&!(e.p.base>e.p.top))e.p.base=e.p.top+max(1,.05*abs(e.p.top));}
  }
  return {j,layers,geoHistory:events?JSON.stringify(events):c.geoHistory,p,fluid:wet};
 }
 // Version j of a detailed earth: its settings, the velocity and density of all rock, and a stretch in depth. The same seed keeps the beds comparable.
 function drawEarth(E,id,o,j){
  const r=random((o.seed+1)*7919+j*104729),n=()=>clip(sqrt(-2*log(1-r()))*cos(2*PI*r()),-2.5,2.5)/1.281552,q=E.parse(id),e=o.events/100,p={},own={...q};
  for(const [k,name,a,b] of [['structure','Structure (%)',.2,1.6],['faults','Fault slip (%)',0,2],['sand','Sand (%)',.1,3]]){own[k]=+clip(q[k]*(1+e*n()),a,b).toFixed(3);p[name]=100*(own[k]/(q[k]||1)-1);}
  if(q.water){own.water=round(clip(q.water*(1+o.depth/100*n()),1,4000));p['Water depth (%)']=100*(own.water/q.water-1);}
  const stretch=clip(1+o.depth/100*n(),.6,1.6),speed=clip(1+o.speed/100*n(),.6,1.6),rock=clip(1+o.rock/100*n(),.8,1.2);p['Depth of all beds (%)']=100*(stretch-1);p['Velocity (%)']=100*(speed-1);p['Density (%)']=100*(rock-1);
  const wet=o.fluid==='both'?r()<.5:o.fluid==='keep'?!!q.gas:false;own.gas=wet&&(q.gas||true);return {j,earth:E.idOf(q.name,own),stretch,speed,rock,p,fluid:o.fluid==='both'?wet:null};
 }
 // The columns ids of such a version, as a model of their own.
 function earthLine(E,c,v,ids){
  const g=c.importGrid,n=ids.length,nz=g.nz,out={nx:n,ny:1,nz,dx:g.dx,dy:g.dy,dz:g.dz*v.stretch,rho:g.rho,name:g.name,values:new Float32Array(n*nz),vsValues:new Float32Array(n*nz),rhoValues:new Float32Array(n*nz)},size=[g.nx,g.ny,g.dx,g.dy,g.dz];
  ids.forEach((id,i)=>{const a=E.part(v.earth,{size},id,id+1);for(let j=0;j<nz;j++){const k=i*nz+j,rock=a[3][j]>0;out.values[k]=a[0][j]*(rock?v.speed:1);out.vsValues[k]=a[1][j]*(rock?v.speed:1);out.rhoValues[k]=a[2][j]*(rock?v.rock:1);}});
  return {...c,nx:n,ny:1,importGrid:out,modelMethod:'convolution',noise:0};
 }
 // Strength of the reflections over about one wavelength (w samples), without its mean. It has no polarity, so a bed that is a little too deep still counts.
 function strength(a,n,ns,w){
  const out=new Float32Array(a.length),h=max(1,round(w/2));for(let i=0;i<n;i++){let s=0,m=0;const o=i*ns;for(let j=0;j<min(ns,h);j++)s+=abs(a[o+j]);for(let j=0;j<ns;j++){if(j+h<ns)s+=abs(a[o+j+h]);if(j-h-1>=0)s-=abs(a[o+j-h-1]);out[o+j]=sqrt(max(0,s)/(2*h+1));m+=out[o+j]/ns;}for(let j=0;j<ns;j++)out[o+j]-=m;}
  return out;
 }
 function match(real,syn,n,ns,k){
  if(!k.soft)return score(real,syn,n,ns,k.reach,k.from,k.to);
  const r=score(strength(real,n,ns,k.soft),strength(syn,n,ns,k.soft),n,ns,k.reach,k.from,k.to);let a=0,b=0;for(let i=0;i<n;i++)for(let j=k.from;j<=k.to;j++){a+=real[i*ns+j]**2;b+=syn[i*ns+j]**2;}return {...r,gain:b>0?sqrt(a/b):0};
 }
 // Best match with whole-sample shifts up to reach. The scale of the version is free, as in a well tie.
 function score(real,syn,n,ns,reach,from=0,to=ns-1){
  let top={r:-2,lag:0};for(let l=-reach;l<=reach;l++){let a=0,b=0,x=0;for(let i=0;i<n;i++)for(let j=max(from,l);j<=min(to,ns-1+l);j++){const p=real[i*ns+j],q=syn[i*ns+j-l];x+=p*q;a+=p*p;b+=q*q;}const r=a>0&&b>0?x/sqrt(a*b):0;if(r>top.r)top={r,lag:l,gain:b>0?x/b:0};}
  return {...top,nrms:100*sqrt(max(0,2-2*top.r))};
 }
 // What the best versions have in common. share: part of the versions that is kept.
 function summary(list,share){
  const order=[...list].sort((a,b)=>b.r-a.r),kept=order.slice(0,max(3,round(share*order.length))),names=[...new Set(list.flatMap(a=>Object.keys(a.p)))],at=(v,p)=>{const k=p*(v.length-1),i=floor(k);return v[i]+(v[min(v.length-1,i+1)]-v[i])*(k-i);};
  const rows=names.map(name=>{const have=list.filter(a=>name in a.p),x=have.map(a=>a.p[name]),y=have.map(a=>a.r),mx=x.reduce((a,b)=>a+b,0)/x.length,my=y.reduce((a,b)=>a+b,0)/y.length;let xy=0,xx=0,yy=0,q2=0,q=0;x.forEach((v,i)=>{xy+=(v-mx)*(y[i]-my);xx+=(v-mx)**2;yy+=(y[i]-my)**2;});
   // A good match can also lie in the middle of the range, so the distance from the best version counts too.
   const b0=kept[0].p[name]??mx,d=x.map(v=>-abs(v-b0)),md=d.reduce((a,b)=>a+b,0)/d.length;d.forEach((v,i)=>{q+=(v-md)*(y[i]-my);q2+=(v-md)**2;});const all=[...x].sort((a,b)=>a-b),best=kept.filter(a=>name in a.p).map(a=>a.p[name]).sort((a,b)=>a-b);
   return {name,matters:max(xx&&yy?abs(xy)/sqrt(xx*yy):0,q2&&yy?abs(q)/sqrt(q2*yy):0),all:[.1,.5,.9].map(p=>at(all,p)),best:best.length?[.1,.5,.9].map(p=>at(best,p)):[NaN,NaN,NaN]};}).sort((a,b)=>b.matters-a.matters);
  const both=list.some(a=>a.fluid===true)&&list.some(a=>a.fluid===false);return {order,kept,rows,fluid:both?{all:list.filter(a=>a.fluid).length/list.length,best:kept.filter(a=>a.fluid).length/kept.length}:null};
 }
 return {draw,drawEarth,earthLine,match,score,summary,random};
}
const scenarioMath=scenarioLibrary();

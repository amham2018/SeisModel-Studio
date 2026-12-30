// Work on a geological history: traps that close, events that do nothing, and variations of the same geology.
const geologyTools=(()=>{
 const {types}=geologyHistory,FLUID='Fluids & rock properties',without=(c,list)=>({...c,geoHistory:JSON.stringify(list)}),events=c=>JSON.parse(c.geoHistory||'[]');
 const same={rocks:'Layers',layer:2,last:2,faults:'Sand against sand'};
 // Traps under a tight cover. Cells join from the crest down. A trap closes at the depth where it first meets the edge of the
 // survey or a higher trap. Across a fault the reservoir leaks only where its two sides face each other (Allan, 1989).
 function traps(c,options={},limit=3600){
  const o={...same,...options},{nx,ny}=c,flat=ny===1,step=flat?1:Math.max(1,Math.ceil(Math.sqrt(nx*ny/limit))),X=[],Y=[];for(let i=0;i<nx-1;i+=step)X.push(i);X.push(nx-1);for(let i=0;i<ny-1;i+=step)Y.push(i);Y.push(ny-1);if(flat)Y.length=1;
  // Fluids and rock changes do not move beds.
  const bare=without(c,events(c).filter(e=>types[e.type]?.group!==FLUID)),w=X.length,h=Y.length,N=w*h,top=new Float64Array(N).fill(NaN),base=new Float64Array(N).fill(NaN),gap=.02*geologyHistory.scene(c).H;
  for(let i=0;i<N;i++){for(const a of geologyHistory.column(bare,X[i%w],Y[Math.floor(i/w)]).parts){if(!geologyHistory.pays(a,o)){if(!isNaN(top[i])&&a.top>base[i]+gap)break;continue;}if(isNaN(top[i]))top[i]=a.top;else if(a.top>base[i]+gap)break;base[i]=Math.min(a.base,geologyHistory.model(bare).end);}}
  const order=[...Array(N).keys()].filter(i=>!isNaN(top[i])).sort((a,b)=>top[a]-top[b]),group=new Int32Array(N).fill(-1),sets=[],out=[];
  const joined=(a,b,long)=>{const jump=Math.abs(top[a]-top[b]);if(jump<=1.2*long)return true;return o.faults!=='Seal'&&Math.max(top[a],top[b])<Math.min(base[a],base[b]);};
  const close=(s,depth)=>{const cells=s.cells.filter(i=>top[i]<depth);if(cells.length)out.push({crest:top[s.cells[0]],spill:depth,cells});};
  for(const i of order){
   const x=i%w,y=Math.floor(i/w),near=new Set();for(const [j,ok,long] of [[i-1,x>0,()=>(X[x]-X[x-1])*c.dx],[i+1,x<w-1,()=>(X[x+1]-X[x])*c.dx],[i-w,y>0,()=>(Y[y]-Y[y-1])*c.dy],[i+w,y<h-1,()=>(Y[y+1]-Y[y])*c.dy]])if(ok&&group[j]>=0&&joined(i,j,long())){let g=group[j];while(sets[g].to!==undefined)g=sets[g].to;near.add(g);}
   const edge=x===0||x===w-1||!flat&&(y===0||y===h-1),list=[...near].sort((a,b)=>top[sets[a].cells[0]]-top[sets[b].cells[0]]);let g=list[0];if(g===undefined){g=sets.length;sets.push({cells:[],open:false,parts:[]});}
   const open=edge||list.some(k=>sets[k].open);
   // Where the path stays inside, two crests become one larger trap. Where it leads out, every trap that is still shut closes here.
   if(open)for(const k of list.length?list:[g])if(!sets[k].open){close(sets[k],top[i]);sets[k].open=true;}
   for(const k of list.slice(1)){if(sets[k].cells.length>sets[g].cells.length&&!open){const high=sets[g].cells;sets[g].cells=high.concat(sets[k].cells);}else for(const q of sets[k].cells)sets[g].cells.push(q);sets[k].to=g;sets[k].cells=[];}
   sets[g].open=open;sets[g].cells.push(i);group[i]=g;
  }
  for(const s of sets)if(s.to===undefined&&!s.open&&s.cells.length)close(s,Math.max(...s.cells.map(i=>base[i])));
  const cell=(i)=>{const x=i%w,y=Math.floor(i/w),wide=(X[Math.min(w-1,x+1)]-X[Math.max(0,x-1)])*c.dx/2,deep=flat?1:(Y[Math.min(h-1,y+1)]-Y[Math.max(0,y-1)])*c.dy/2;return wide*deep;};
  const small=Math.max(5,.004*geologyHistory.scene(c).H),found=out.filter(t=>t.spill-t.crest>=small&&t.cells.length>=3).map(t=>{let area=0,volume=0,mx=0,my=0;for(const i of t.cells){const a=cell(i);area+=a;volume+=a*(Math.min(base[i],t.spill)-top[i]);mx+=a*X[i%w];my+=a*Y[Math.floor(i/w)];}return {...t,height:t.spill-t.crest,area,volume,x:mx/area,y:my/area};}).sort((a,b)=>b.volume-a.volume);
  return {o,X,Y,w,h,top,base,list:found,flat};
 }
 // The fluid event that fills a trap to a share of its closure.
 function fill(c,map,trap,{fluid='Gas',share=100,cap=0}={}){
  const contact=trap.crest+share/100*trap.height,x=trap.x*c.dx,y=trap.y*c.dy;let radius=0;for(const i of trap.cells)if(map.top[i]<contact)radius=Math.max(radius,Math.hypot(map.X[i%map.w]*c.dx-x,map.Y[Math.floor(i/map.w)]*c.dy-y));
  const long=(map.X[1]-map.X[0])*c.dx;return geologyHistory.create('fluid',c,{x:+(100*trap.x/(c.nx-1)).toFixed(2),y:c.ny>1?+(100*trap.y/(c.ny-1)).toFixed(2):50,rocks:map.o.rocks,layer:map.o.layer,last:map.o.last,contact:+contact.toFixed(1),cap:cap?+(trap.crest+cap/100*(contact-trap.crest)).toFixed(1):0,radius:Math.round(radius+long),fluid});
 }
 // Share of points that an event changes, for every event that is on.
 function effects(c){
  const list=events(c),e=geologyHistory.scene(c),nx=44,nz=48,rows=c.ny>1?[.2,.5,.8]:[.5],points=[];for(const r of rows)for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)points.push([(i+.5)/nx*e.L,r*e.W,(j+.5)/nz*e.H*1.1]);
  const look=l=>{const m=geologyHistory.model(without(c,l)),o={},v=new Float32Array(points.length);points.forEach(([x,y,z],i)=>{geologyHistory.trace(m,x,y,z,o);v[i]=o.v+1000*o.r;});return v;},all=look(list);
  return list.map((a,i)=>{if(a.on===false)return null;const v=look(list.filter((_,k)=>k!==i));let n=0;for(let k=0;k<v.length;k++)if(Math.abs(v[k]-all[k])>.5)n++;return n/v.length;});
 }
 // What to look at before the model is used. A fix returns the new list, or opens the trap finder.
 function checks(c){
  const list=events(c),out=[],add=(ok,text,at,label,fix)=>out.push({ok,text,at,label,fix}),share=effects(c),on=list.filter(a=>a.on!==false);if(!on.length)return out;const m=geologyHistory.model(c),name=a=>a.name||types[a.type].name,sample=c.domain==='Depth'?c.dz:null;let k=-1;
  list.forEach((a,i)=>{
   if(a.on===false)return;k++;const p=a.p,built=m.events[k],hide=l=>l.map((b,j)=>j===i?{...b,on:false}:b),swap=o=>l=>l.map((b,j)=>j===i?{...b,p:{...b.p,...o}}:b);
   if(!share[i]&&!['state','property'].includes(a.type)){
    const away=['x','y'].some(q=>p[q]<0||p[q]>100);
    if(a.type==='fluid')add(false,name(a)+' finds no reservoir above its contact.',i,'Find traps','traps');
    else if(away)add(false,name(a)+' lies outside the survey.',i,'Move to the middle',swap({x:50,...(p.y!==undefined?{y:50}:{})}));
    else add(false,name(a)+' changes nothing here. It is too small, or a younger event removed it.',i,'Hide it',hide);
   }
   if(a.type==='fluid'){const moved=list.findIndex((b,j)=>j>i&&b.on!==false&&share[j]&&['Folds & relief','Faults'].includes(types[b.type].group));if(moved>=0&&share[i])add(false,'The contact of '+name(a)+' is no longer level, because '+name(list[moved])+' is younger.',i,'Make it the youngest',l=>[...l.filter((_,j)=>j!==i),l[i]]);}
   if(sample&&p.bed>0&&p.bed<2*sample)add(null,name(a)+' has beds of '+p.bed+' m, less than two depth samples of '+sample+' m.',i);
   if(built?.strata){const d=built.strata.d,wide=a.type==='tidal'?null:p.width;if(wide&&wide<2.2*d)add(null,name(a)+' cannot draw channels of '+Math.round(wide)+' m. The narrowest here is '+Math.round(2.2*d)+' m.',i,'Use '+Math.ceil(2.2*d)+' m',swap({width:Math.ceil(2.2*d)}));}
  });
  if(!out.some(q=>q.ok===false))add(true,on.length===1?'The event changes the model.':'All '+on.length+' events change the model, and the order works.');return out;
 }
 // The same kind of geology with other shapes, sizes and places. Traps that held fluid are found and filled again.
 function vary(c,list,strength=20,random=Math.random){
  const a=strength/100,fixed=new Set(['layer','last','vp','rho','vs','qp','count','steps','cycles','az','contact','cap','burial','porous','phi','sat','hurst','levels','detail','flat','power']),deep=new Set(['top','base','depth','tip']),next=[],size=a=>1+a*(2*random()-1);
  for(const old of list){
   const t=types[old.type],b=structuredClone(old);if(!t||t.data||old.on===false||old.type==='fluid'){next.push(b);continue;}
   const all=size(.35*a);for(const d of t.fields){const v=b.p[d.key];if(d.options||!Number.isFinite(v)||fixed.has(d.key))continue;let to=v;if(d.key==='seed')to=Math.floor(random()*10000);else if(d.key==='x'||d.key==='y')to=v+60*a*(random()-.5);else to=v*(deep.has(d.key)?all:size(a));b.p[d.key]=Math.max(d.low,Math.min(d.high,Math.abs(to)>=20?Math.round(to):+to.toFixed(2)));}
   try{geologyHistory.read(without(c,[b]));next.push(b);}catch{next.push(structuredClone(old));}
  }
  next.forEach((b,i)=>{if(b.type!=='fluid'||b.on===false)return;try{const map=traps(without(c,next.slice(0,i)),{rocks:b.p.rocks,layer:b.p.layer,last:b.p.last},1600),best=map.list[0];if(best){const q=fill(c,map,best).p;b.p={...b.p,x:q.x,y:q.y,contact:q.contact,radius:q.radius,cap:b.p.cap?+(best.crest+.4*best.height).toFixed(1):0};}}catch{}});
  return next;
 }
 return {traps,fill,effects,checks,vary};
})();

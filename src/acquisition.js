// Shot and receiver layouts on one line. Positions are metres along the inline and depths are metres down.
// A layout is {shots: [{x, z}], stations: [{x, z} or {x, bed: true}], live: [station indices per shot]}.
const acquisitionLimits={shots:200,stations:5000};

// Table rows: S, x, depth, live stations / R, x, depth. Depth may be blank or "seabed" for receivers.
function acquisitionTable(text,{shotDepth=0,receiverDepth=0}={}){
 const shots=[],stations=[],ranges=[];
 text.split(/\r?\n/).forEach((line,i)=>{
  const row=line.replace(/#.*/,'').trim();if(!row)return;
  const cells=(/[,;\t]/.test(row)?row.split(/\s*[,;\t]\s*/):row.split(/\s+/)),kind=cells[0].toUpperCase(),bad=why=>{throw Error('Table line '+(i+1)+': '+why);};
  if(!/^(S|R|SHOT|RECEIVER)$/.test(kind)){if(!shots.length&&!stations.length&&/[A-Z]/.test(kind))return;bad('start with S or R.');}
  const x=Number(cells[1]);if(!cells[1]||!Number.isFinite(x))bad('X is not a number.');
  const depth=cells[2]||'',bed=/^(seabed|bed)$/i.test(depth),shot=kind[0]==='S';let z=shot?shotDepth:receiverDepth;
  if(depth&&!bed){z=Number(depth);if(!(Number.isFinite(z)&&z>=0))bad('depth must be zero or more.');}
  if(shot&&bed)bad('a shot needs a depth in metres.');
  if(shot){shots.push({x,z});ranges.push([cells[3]||'',i+1]);}else stations.push(bed?{x,bed:true}:{x,z});
 });
 if(!shots.length||!stations.length)throw Error('The table needs at least one S line and one R line.');
 const live=ranges.map(([list,line])=>{
  if(!list||list==='all')return stations.map((_,k)=>k);
  const on=new Set();for(const part of list.split(/[+ ]+/)){const m=/^(\d+)(?:-(\d+))?$/.exec(part),a=m&&Number(m[1]),b=m&&Number(m[2]||m[1]);if(!m||a<1||b<a||b>stations.length)throw Error('Table line '+line+': live receivers must be a range such as 1-'+stations.length+'.');for(let k=a;k<=b;k++)on.add(k-1);}
  return [...on].sort((a,b)=>a-b);
 });
 return {shots,stations,live};
}
function acquisitionText({shots,stations,live}){
 const f=v=>String(Number(v.toFixed(3))),ranges=list=>{
  if(list.length===stations.length)return '';
  const out=[];for(let i=0;i<list.length;){let j=i;while(j+1<list.length&&list[j+1]===list[j]+1)j++;out.push(j>i?(list[i]+1)+'-'+(list[j]+1):String(list[i]+1));i=j+1;}return out.join('+');};
 return ['# Type, X (m), depth (m), live receivers',...shots.map((s,i)=>['S',f(s.x),f(s.z),ranges(live[i])].join(', ').replace(/, $/,'')),...stations.map(r=>['R',f(r.x),r.bed?'seabed':f(r.z)].join(', '))].join('\n')+'\n';
}

// SPS point (S, R) and relation (X) records, versions 2.1 (2006) and 001 (1990). All three files can be read together.
function acquisitionSps(texts){
 const sources=new Map(),receivers=new Map(),relations=[];
 for(const text of texts){
  const lines=text.split(/\r?\n/),header=lines.find(l=>/^H00/i.test(l))||'',first=lines.find(l=>/^[SR]/.test(l))||'',relation=lines.find(l=>/^X/.test(l))||'';
  // Without a version line, the 2.1 layout has a decimal point in both the line name and the point number.
  const modern=/SPS\s*0?0?1\b/i.test(header)?false:/2\.\d/.test(header)?true:first?/\./.test(first.slice(1,11))&&/\./.test(first.slice(11,21)):/\./.test(relation.slice(27,37));
  const name=t=>{const v=t.trim();return v!==''&&Number.isFinite(Number(v))?String(Number(v)):v;};
  lines.forEach((l,i)=>{
   const cut=(a,b)=>l.slice(a-1,b),num=(a,b)=>cut(a,b).trim()===''?NaN:Number(cut(a,b)),bad=()=>{throw Error('SPS line '+(i+1)+' has missing or invalid fields.');};
   if(/^[SR]/.test(l)){
    const id=modern?[name(cut(2,11)),name(cut(12,21)),name(cut(24,24))||'1']:[name(cut(2,17)),name(cut(18,25)),name(cut(26,26))||'1'],east=num(47,55),north=num(56,65);
    if(!Number.isFinite(east)||!Number.isFinite(north))bad();
    const depth=modern?num(31,34):num(33,36),water=modern?num(41,46):num(43,46);
    (l[0]==='S'?sources:receivers).set(id.join('/'),{line:id[0],point:Number(id[1]),index:id[2],east,north,depth:depth>0?depth:0,water:water>0?water:0});
   }else if(/^X/.test(l)){
    const r=modern?{ffid:num(8,15),s:[name(cut(18,27)),name(cut(28,37)),name(cut(38,38))||'1'],channels:[num(39,43),num(44,48)],line:name(cut(50,59)),points:[num(60,69),num(70,79)],index:name(cut(80,80))||'1'}
     :{ffid:num(8,11),s:[name(cut(14,29)),name(cut(30,37)),name(cut(38,38))||'1'],channels:[num(39,42),num(43,46)],line:name(cut(48,63)),points:[num(64,71),num(72,79)],index:name(cut(80,80))||'1'};
    if(!r.points.every(Number.isFinite))bad();relations.push(r);
   }
  });
 }
 if(!sources.size||!receivers.size)throw Error('Choose the SPS source (S) and receiver (R) files together. The relation (X) file is optional.');
 return {sources,receivers,relations};
}
// Place SPS points on the inline. toLine(east, north) gives distance along and across it.
function acquisitionPlace({sources,receivers,relations},toLine,width){
 let shots=[...sources].map(([id,p])=>({id,...p})),stations=[...receivers.values()];
 const everything=[...shots,...stations],near=everything.map(p=>toLine(p.east,p.north)),inside=near.filter(([x,y])=>x>=0&&x<=width&&Math.abs(y)<=width).length,notes=[];
 let across=0;
 if(inside>=.5*near.length)everything.forEach((p,i)=>{[p.x]=near[i];across=Math.max(across,Math.abs(near[i][1]));});
 else{
  // Coordinates belong to another area: keep distances along the best-fitting line and centre them on the model.
  const n=everything.length,e=everything.reduce((s,p)=>s+p.east,0)/n,o=everything.reduce((s,p)=>s+p.north,0)/n;let a=0,b=0,c=0;
  for(const p of everything){const u=p.east-e,v=p.north-o;a+=u*u;b+=v*v;c+=u*v;}
  const t=Math.atan2(2*c,a-b)/2;let lo=Infinity,hi=-Infinity;for(const p of everything){p.x=(p.east-e)*Math.cos(t)+(p.north-o)*Math.sin(t);across=Math.max(across,Math.abs((p.north-o)*Math.cos(t)-(p.east-e)*Math.sin(t)));lo=Math.min(lo,p.x);hi=Math.max(hi,p.x);}
  for(const p of everything)p.x+=(width-lo-hi)/2;
  notes.push('coordinates are outside this survey, so the line was centred on the model');
 }
 if(across>1)notes.push('points up to '+Math.round(across)+' m off the line were moved onto it');
 const counts=[shots.length,stations.length],keep=p=>p.x>=-1e-6&&p.x<=width+1e-6,fit=p=>{p.x=Math.max(0,Math.min(width,p.x));return p;};
 shots=shots.filter(keep).map(fit);stations=stations.filter(keep).map(fit);
 const lost=[counts[0]-shots.length,counts[1]-stations.length];if(lost[0]||lost[1])notes.push(lost[0]+' shots and '+lost[1]+' receivers beyond the model were left out');
 if(!shots.length||!stations.length)throw Error('No shot and receiver fall on the model.');
 const every=Math.ceil(shots.length/acquisitionLimits.shots);if(every>1){shots=shots.filter((_,i)=>i%every===0);notes.push('kept one shot in '+every+' to stay within '+acquisitionLimits.shots);}
 stations.sort((p,q)=>p.x-q.x);
 const byShot=new Map();for(const r of relations){const id=r.s.join('/');if(!byShot.has(id))byShot.set(id,[]);byShot.get(id).push(r);}
 let missing=0;
 const live=shots.map(s=>{const rows=byShot.get(s.id);if(!rows){if(relations.length)missing++;return stations.map((_,k)=>k);}const out=[];stations.forEach((p,k)=>{if(rows.some(r=>r.line===p.line&&r.index===p.index&&p.point>=Math.min(...r.points)&&p.point<=Math.max(...r.points)))out.push(k);});return out;});
 if(missing)notes.push(missing+' shots have no relation record and use every receiver');
 const some=live.map(l=>l.length>0);if(some.includes(false)){notes.push(some.filter(v=>!v).length+' shots without live receivers were left out');shots=shots.filter((_,i)=>some[i]);}
 if(!shots.length)throw Error('No shot has live receivers on the model.');
 // A receiver with a water depth and no burial depth lies on the seabed.
 return {layout:{shots:shots.map(s=>({x:s.x,z:s.depth})),stations:stations.map(p=>p.water&&!p.depth?{x:p.x,bed:true}:{x:p.x,z:p.depth}),live:live.filter((_,i)=>some[i])},notes};
}

// Layouts from a few numbers. kind: fixed, moving or bottom.
function acquisitionLayout({kind,first,step,count,shotDepth,receiverDepth,dx,width,near,group,channels,side,start,spacing,nodes,farthest=0}){
 const shots=Array.from({length:count},(_,i)=>({x:first+i*step,z:shotDepth}));
 if(shots.at(-1).x>width+1e-6)throw Error('The last shot is beyond the survey ('+Number(width.toPrecision(5))+' m).');
 let stations=[],live,dead=0;
 if(kind==='moving'){
  if(!(group>0)||!(channels>=1))throw Error('Check the channel spacing and count.');
  const known=new Map();
  live=shots.map(s=>{const list=[],offsets=[];
   for(let k=0;k<channels;k++){const o=near+k*group;if(side==='split'){if(o)offsets.push(-o);offsets.push(o);}else offsets.push(side==='ahead'?o:-o);}
   for(const o of offsets){const x=s.x+o;if(x<-1e-6||x>width+1e-6){dead++;continue;}const key=Math.round(x*1000);if(!known.has(key)){known.set(key,stations.length);stations.push({x:Math.max(0,Math.min(width,x)),z:receiverDepth});}list.push(known.get(key));}
   return list;});
  // Stations run along the line, so channels are easy to follow.
  const order=stations.map((_,i)=>i).sort((a,b)=>stations[a].x-stations[b].x),rank=[];order.forEach((o,i)=>{rank[o]=i;});stations=order.map(o=>stations[o]);live=live.map(l=>l.map(k=>rank[k]).sort((a,b)=>a-b));
 }else{
  if(kind==='bottom'){
   if(!(spacing>0)&&nodes>1)throw Error('Check the node spacing.');
   for(let i=0;i<nodes;i++)stations.push({x:start+i*spacing,bed:true});
   if(stations.at(-1).x>width+1e-6)throw Error('The last node is beyond the survey ('+Number(width.toPrecision(5))+' m).');
  }else for(let i=0;i*dx<=width+1e-6;i++)stations.push({x:i*dx,z:receiverDepth});
  live=shots.map(()=>stations.map((_,k)=>k));
 }
 const layout=acquisitionTrim({shots,stations,live},farthest);layout.dead=dead;return layout;
}
// Drop receivers beyond an offset limit. Zero keeps all.
function acquisitionTrim({shots,stations,live},farthest){
 const out=farthest>0?live.map((l,i)=>l.filter(k=>Math.abs(stations[k].x-shots[i].x)<=farthest+1e-6)):live,empty=out.findIndex(l=>!l.length);
 if(empty>=0)throw Error('Shot '+(empty+1)+' has no receivers on the model.');
 if(shots.length>acquisitionLimits.shots)throw Error('Use '+acquisitionLimits.shots+' shots or fewer.');
 if(stations.length>acquisitionLimits.stations)throw Error('Use '+acquisitionLimits.stations+' receiver positions or fewer.');
 return {shots,stations,live:out};
}

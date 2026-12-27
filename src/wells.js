// Well geometry and records. Depths in m, times in ms two way, angles in degrees, azimuth clockwise from north.
const wellRecords=(()=>{
 const need=(ok,text)=>{if(!ok)throw Error(text)},rad=Math.PI/180,curves=['depth','velocity','density','shear','gamma'];
 const direction=(inc,azi)=>[Math.sin(inc*rad)*Math.cos(azi*rad),Math.sin(inc*rad)*Math.sin(azi*rad),Math.cos(inc*rad)];
 // Minimum curvature: each step between stations is an arc of a circle. a and b are unit tangents as north, east, down.
 function arc(a,b,length){const angle=2*Math.asin(Math.min(1,Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])/2)),k=length/2*(angle<1e-6?1:2/angle*Math.tan(angle/2));return a.map((v,i)=>(v+b[i])*k)}
 // Stations with position below the reference elevation. The first station continues straight up to the surface.
 function trajectory(survey=[]){
  const rows=survey.length?survey:[[0,0,0]],list=[];
  need(rows.every((r,i)=>r.length===3&&r.every(Number.isFinite)&&r[0]>=0&&r[1]>=0&&r[1]<=180&&(!i||r[0]>rows[i-1][0])),'Enter measured depth, inclination and azimuth per line, with depth increasing and inclination from 0 to 180.');
  if(rows[0][0]>0)list.push({md:0,t:[0,0,1],p:[0,0,0]});
  for(const [md,inc,azi] of rows){const t=direction(inc,azi),q=list.at(-1);if(!q){list.push({md,t,p:[0,0,0]});continue}const s=arc(q.t,t,md-q.md);list.push({md,t,p:q.p.map((v,i)=>v+s[i])})}
  return list;
 }
 // Position at any measured depth, on the arc between two stations. Below the last station the well keeps its direction.
 function at(path,md){
  let a=0,b=path.length-1;if(md>=path[b].md){const q=path[b],d=md-q.md;return {north:q.p[0]+q.t[0]*d,east:q.p[1]+q.t[1]*d,tvd:q.p[2]+q.t[2]*d}}
  while(b-a>1){const m=a+b>>1;if(path[m].md<=md)a=m;else b=m}
  const q=path[a],r=path[b],f=Math.max(0,(md-q.md)/(r.md-q.md)),angle=2*Math.asin(Math.min(1,Math.hypot(...q.t.map((v,i)=>v-r.t[i]))/2)),
   t=angle<1e-6?q.t:q.t.map((v,i)=>(Math.sin((1-f)*angle)*v+Math.sin(f*angle)*r.t[i])/Math.sin(angle)),s=arc(q.t,t,f*(r.md-q.md));
  return {north:q.p[0]+s[0],east:q.p[1]+s[1],tvd:q.p[2]+s[2]};
 }
 const lines=text=>text.split(/\r\n|\r|\n/).map(l=>l.trim()).filter(l=>l&&!/^[#!~]/.test(l));
 const numbers=l=>l.split(/[,;\s]+/).filter(Boolean).map(Number);
 // Tables may start with lines of titles.
 function table(text,width,what){const all=lines(text);let k=0;while(k<all.length&&!Number.isFinite(numbers(all[k])[0]))k++;const rows=all.slice(k).map(numbers);need(rows.every(r=>r.length>=width&&r.slice(0,width).every(Number.isFinite)),what);need(!all.length||rows.length,what);return rows.map(r=>r.slice(0,width))}
 const survey=text=>{const rows=table(text,3,'Enter measured depth, inclination and azimuth per line.');need(rows.length<=5000,'Use 5,000 survey stations or fewer.');if(rows.length)trajectory(rows);return rows};
 const shots=text=>{const rows=table(text,2,'Enter measured depth and two-way time per line.');need(rows.length<=2000,'Use 2,000 checkshots or fewer.');need(rows.every(([z,t],i)=>z>=0&&t>=0&&(!i||z>rows[i-1][0]&&t>rows[i-1][1])),'Checkshot depth and time must both increase.');return rows};
 // One top per line: its name, then its measured depth.
 function tops(text){
  const rows=lines(text).map(l=>{const m=l.match(/^(.*?)[,;\s]+(-?[\d.]+(?:e[+-]?\d+)?)$/i);need(m&&m[1].trim()&&Number.isFinite(Number(m[2])),'Enter a name and its measured depth on each line, for example: Top reservoir 2310.');return [m[1].trim().slice(0,60),Number(m[2])]});
  need(rows.length<=500,'Use 500 tops or fewer.');need(rows.every(r=>r[1]>=0),'Depths of tops must not be negative.');return rows.sort((a,b)=>a[1]-b[1]);
 }
 function deepest(w,depth){return Math.max(w.td||0,w.survey.at(-1)?.[0]||0,w.tops.at(-1)?.[1]||0,w.shots.at(-1)?.[0]||0,depth?.at(-1)||0)}
 // Curves travel as text of 32-bit floats, which keeps project files small and exact.
 const encode=a=>{const b=new Uint8Array(Float32Array.from(a).buffer);let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)};
 function decode(text,n){need(typeof text==='string'&&text.length===4*Math.ceil(4*n/3),'A well log in this project is damaged.');let s;try{s=atob(text)}catch{throw Error('A well log in this project is damaged.')}return new Float32Array(Uint8Array.from(s,c=>c.charCodeAt(0)).buffer)}
 function packLog(raw,source){
  const n=raw.depth.length,at=Array.from({length:n},(_,i)=>i).filter(i=>Number.isFinite(raw.depth[i])).sort((a,b)=>raw.depth[a]-raw.depth[b]).filter((v,i,a)=>!i||raw.depth[v]>raw.depth[a[i-1]]);
  need(at.length>=8,'The log has fewer than 8 depth samples.');need(at.length<=200000,'Use a log of 200,000 samples or fewer.');
  const log={id:crypto.randomUUID(),source:String(source||'').slice(0,120),n:at.length};
  for(const k of curves){const a=raw[k];if(a&&(k==='depth'||at.some(i=>Number.isFinite(a[i]))))log[k]=encode(at.map(i=>a[i]))}
  return log;
 }
 function readLog(log){const out={};for(const k of curves)out[k]=log[k]?decode(log[k],log.n):null;return out}
 const text=(v,max,fallback='')=>typeof v==='string'?v.slice(0,max):fallback;
 const pairs=(a,max)=>{need(Array.isArray(a)&&a.length<=max&&a.every(r=>Array.isArray(r)&&r.length===2&&r.every(Number.isFinite)),'Invalid well tie in this project.');return a.map(r=>[...r])};
 // Everything read from a file is checked before use. known(id) returns a log that is already open.
 function validate(data,known){
  if(data===undefined||data===null)return {list:[],reach:500,curve:'none'};
  need(typeof data==='object'&&Array.isArray(data.list)&&data.list.length<=200,'Invalid wells in this project.');
  const list=data.list.map((w,i)=>{
   const fail=' Check well '+(i+1)+' in this project.';
   try{
    need(w&&typeof w==='object'&&[w.x,w.y,w.kb].every(Number.isFinite)&&Math.abs(w.kb)<=9000,'Position or elevation is missing.');need(!w.td||w.td>0&&w.td<=20000,'Invalid total depth.');
    const rows=(a,width)=>{need(Array.isArray(a)&&a.every(r=>Array.isArray(r)&&r.length===width),'Invalid table.');return a.map(r=>[...r])};
    const s=rows(w.survey||[],3),c=rows(w.shots||[],2),t=rows(w.tops||[],2);need(s.length<=5000&&c.length<=2000&&t.length<=500,'Table is too long.');if(s.length)trajectory(s);
    need(c.every((r,k)=>r.every(Number.isFinite)&&(!k||r[0]>c[k-1][0]&&r[1]>c[k-1][1])),'Checkshots must increase.');need(t.every(r=>typeof r[0]==='string'&&Number.isFinite(r[1])&&r[1]>=0),'Invalid tops.');
    let log=null;
    if(w.log){
     const {id,n}=w.log;need(typeof id==='string'&&/^[\w-]{8,64}$/.test(id),'Invalid log.');
     if(w.log.depth===undefined){log=known(id);need(log,'Its log is not in the file.')}
     else{need(Number.isSafeInteger(n)&&n>=8&&n<=200000,'Invalid log.');log={id,source:text(w.log.source,120),n};for(const k of curves)if(w.log[k]!==undefined){decode(w.log[k],n);log[k]=w.log[k]}const z=decode(log.depth,n);need(z.every((v,k)=>Number.isFinite(v)&&(!k||v>=z[k-1])),'Invalid log depths.');const open=known(id);if(open&&open.depth===log.depth&&curves.every(k=>open[k]===log[k]))log=open;else if(open)log.id=crypto.randomUUID()}
    }
    let tie=null;if(w.tie){const q=w.tie;need([q.shift,q.phase].every(Number.isFinite)&&(q.start===null||Number.isFinite(q.start)),'Invalid well tie.');const td=pairs(q.td,600);need(td.length>1&&td.every((r,k)=>!k||r[0]>td[k-1][0]&&r[1]>=td[k-1][1]),'Invalid well tie.');tie={shift:q.shift,phase:q.phase,start:q.start,pairs:pairs(q.pairs,200),td,r:Number.isFinite(q.r)?q.r:null}}
    return {id:typeof w.id==='string'&&/^[\w-]{1,64}$/.test(w.id)?w.id:crypto.randomUUID(),name:text(w.name,60).trim()||'Well '+(i+1),x:w.x,y:w.y,kb:w.kb,td:w.td||0,survey:s,tops:t.map(r=>[r[0].slice(0,60),r[1]]),shots:c,log,tie,show:w.show!==false};
   }catch(e){throw Error(e.message+fail)}
  });
  need(new Set(list.map(w=>w.id)).size===list.length,'Two wells in this project share one identity.');
  return {list,reach:Number.isFinite(data.reach)&&data.reach>=0&&data.reach<=1e5?data.reach:500,curve:['none','velocity','gamma','impedance'].includes(data.curve)?data.curve:'none'};
 }
 return {trajectory,at,survey,shots,tops,deepest,packLog,readLog,validate,curves};
})();

// Horizons on measured sections: event tracking between picks, and layer shapes that reproduce the picked times.
const realHorizons=(()=>{
 const need=(ok,text)=>{if(!ok)throw Error(text)},LIMIT=30,SEEDS=2000,fit=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
 const sign=event=>event==='trough'?-1:1,lerp=(xs,ys,x)=>{let a=0,b=xs.length-1;if(x<=xs[0])return ys[0];if(x>=xs[b])return ys[b];while(b-a>1){const m=a+b>>1;if(xs[m]<=x)a=m;else b=m}return ys[a]+(ys[b]-ys[a])*(x-xs[a])/(xs[b]-xs[a])};
 // Position between samples of a local extreme.
 function refine(d,i,j,s){if(j<1||j>d.ns-2)return j;const o=i*d.ns+j,a=s*d.values[o-1],b=s*d.values[o],c=s*d.values[o+1],q=a-2*b+c;return q<0&&b>=a&&b>=c?j+.5*(a-c)/q:j}
 // The strongest peak or trough within reach samples of a position. The position itself where there is none.
 function snap(d,i,j,event,reach){
  if(event==='none')return fit(j,0,d.ns-1);const s=sign(event),o=i*d.ns;let best=-1,top=0;
  for(let k=Math.max(1,Math.ceil(j-reach));k<=Math.min(d.ns-2,Math.floor(j+reach));k++){const v=s*d.values[o+k];if(v>top&&v>=s*d.values[o+k-1]&&v>=s*d.values[o+k+1]){top=v;best=k}}
  return best<0?fit(j,0,d.ns-1):refine(d,i,best,s);
 }
 // Path of the event between two picks: the strongest continuous one inside a band around their line.
 function between(d,a,b,event,half,out){
  const n=b[0]-a[0];if(n<2)return;const line=k=>a[1]+(b[1]-a[1])*k/n;
  if(event==='none'){for(let k=1;k<n;k++)out[a[0]+k]=line(k);return}
  const s=sign(event),m=2*half+1,jump=3,from=[];let cost=new Float64Array(m).fill(Infinity),sum=0,count=0;
  for(let k=0;k<=n;k++){const c=Math.round(line(k)),o=(a[0]+k)*d.ns;for(let j=Math.max(0,c-half);j<=Math.min(d.ns-1,c+half);j++){sum+=Math.abs(d.values[o+j]);count++}}
  const level=sum/Math.max(1,count)||1;cost[fit(Math.round(a[1])-Math.round(line(0))+half,0,m-1)]=0;
  for(let k=1;k<=n;k++){
   const c=Math.round(line(k)),shift=c-Math.round(line(k-1)),o=(a[0]+k)*d.ns,next=new Float64Array(m).fill(Infinity),back=new Int16Array(m).fill(-1);
   for(let q=0;q<m;q++){const j=c+q-half;if(j<0||j>=d.ns)continue;let best=Infinity,at=-1;
    for(let g=-jump-Math.abs(shift);g<=jump+Math.abs(shift);g++){const p=q+shift+g;if(p<0||p>=m)continue;const v=cost[p]+.08*g*g;if(v<best){best=v;at=p}}
    if(at>=0){next[q]=best-s*d.values[o+j]/level;back[q]=at}}
   from.push(back);cost=next;
  }
  let q=fit(Math.round(b[1])-Math.round(line(n))+half,0,m-1);if(from[n-1][q]<0){for(let k=1;k<n;k++)out[a[0]+k]=line(k);return}
  for(let k=n;k>1;k--){q=from[k-1][q];const j=Math.round(line(k-1))+q-half;out[a[0]+k-1]=snap(d,a[0]+k-1,j,event,1.5)}
 }
 // Follow the event away from a pick. It stops where the traces no longer resemble the last ones.
 function extend(d,start,step,end,event,limit,half,out,quality){
  const s=sign(event),m=2*half+1,recent=[],take=(i,j)=>{const w=new Float64Array(m),b=Math.floor(j),f=j-b;for(let k=0;k<m;k++){const q=b+k-half;w[k]=(q>=0&&q<d.ns?d.values[i*d.ns+q]*(1-f):0)+(q+1>=0&&q+1<d.ns?d.values[i*d.ns+q+1]*f:0)}return w};
  let [i,j]=start;recent.push(take(i,j));
  for(i+=step;step>0?i<=end:i>=end;i+=step){
   const ref=new Float64Array(m);for(const w of recent)for(let k=0;k<m;k++)ref[k]+=w[k];let best=-2,at=j;
   for(let g=-3;g<=3;g++){const w=take(i,j+g);let x=0,y=0,z=0;for(let k=0;k<m;k++){x+=w[k]*w[k];y+=ref[k]*ref[k];z+=w[k]*ref[k]}const r=x&&y?z/Math.sqrt(x*y)-.004*g*g:-1;if(r>best){best=r;at=j+g}}
   if(best<limit)return;const before=j,p=snap(d,i,at,event,2);if(p<0||p>d.ns-1||s*d.values[i*d.ns+Math.round(p)]<=0)return;
   out[i]=j=p;if(quality)quality[i]=best-.02*(p-before)**2;recent.push(take(i,j));if(recent.length>7)recent.shift();
  }
 }
 // Between two picks the event is followed from both. Where the two disagree, as at a fault, each side keeps its own up to the best change-over.
 function join(d,a,b,event,limit,half,out){
  if(event==='none')return between(d,a,b,event,half,out);
  const n=b[0]-a[0];if(n<2)return;const make=()=>[new Float64Array(d.n).fill(NaN),new Float64Array(d.n)],[l,ql]=make(),[r,qr]=make();l[a[0]]=a[1];r[b[0]]=b[1];ql[a[0]]=qr[b[0]]=1;
  extend(d,a,1,b[0]-1,event,limit,half,l,ql);extend(d,b,-1,a[0]+1,event,limit,half,r,qr);
  // Loss of a side: traces it did not reach, and traces that fit much worse than usual, as where it crosses a fault.
  const loss=(p,q)=>{const all=[];for(let i=a[0]+1;i<b[0];i++)if(Number.isFinite(p[i]))all.push(1-q[i]);all.sort((x,y)=>x-y);const usual=all[all.length>>1]||0;return Float64Array.from(p,(v,i)=>Number.isFinite(v)?Math.max(0,1-q[i]-2.5*usual-.02):1)},ll=loss(l,ql),lr=loss(r,qr);
  let sum=0,best=Infinity,cut=a[0],last=cut;for(let i=a[0]+1;i<b[0];i++)sum+=lr[i];for(let i=a[0];i<b[0];i++){if(i>a[0])sum+=ll[i]-lr[i];const gap=Number.isFinite(l[i])&&Number.isFinite(r[i+1])&&Math.abs(l[i]-r[i+1])>3?.01:0,v=sum+gap;if(v<best-1e-9){best=v;cut=last=i}else if(v<best+1e-9&&last===i-1)last=i}
  cut=(cut+last)>>1;
  for(let i=a[0]+1;i<b[0];i++)out[i]=i<=cut?l[i]:r[i];
  // Bridge what neither side reached, unless the step is too steep for a reflection.
  for(let i=a[0]+1;i<b[0];i++)if(!Number.isFinite(out[i])){let e=i;while(e<b[0]&&!Number.isFinite(out[e]))e++;const p=[i-1,out[i-1]],q=[e,out[e]];if(Math.abs(q[1]-p[1])<=3*(e-i+1))between(d,p,q,event,half,out);i=e}
 }
 // Picks of every trace in samples, NaN where there is none. Gaps are walls that no pick crosses.
 function track(d,h){
  const out=new Float64Array(d.n).fill(NaN),half=fit(Math.round(h.reach/d.step),4,60),seeds=h.seeds.map(([i,t])=>[i,(t-d.t0)/d.step]).filter(([i,j])=>i<d.n&&j>=0&&j<=d.ns-1);
  const wall=(a,b)=>h.gaps.filter(g=>g[1]>a&&g[0]<b).sort((p,q)=>p[0]-q[0]),run=(p,step,end)=>{if(h.extend&&h.event!=='none')extend(d,p,step,end,h.event,h.limit,half,out)};
  seeds.forEach(([i,j],k)=>{out[i]=j;const next=seeds[k+1],stop=next?wall(i,next[0]):wall(i,d.n);
   if(!k){const w=wall(-1,i);run([i,j],-1,w.length?w.at(-1)[1]+1:0)}
   if(next&&!stop.length){out[next[0]]=next[1];join(d,[i,j],next,h.event,h.limit,half,out)}
   else{run([i,j],1,stop.length?stop[0][0]-1:d.n-1);if(next)run(next,-1,stop.at(-1)[1]+1)}});
  return out;
 }
 const tidy=seeds=>{const m=new Map();for(const s of seeds)m.set(s[0],s);return [...m.values()].sort((a,b)=>a[0]-b[0])};
 // A pick inside a gap opens the gap around it.
 function plant(h,i,t){const gaps=h.gaps.flatMap(([a,b])=>i<a||i>b?[[a,b]]:[[a,i-1],[i+1,b]].filter(g=>g[1]>=g[0])),seeds=tidy([...h.seeds,[i,Number(t.toFixed(3))]]);need(seeds.length<=SEEDS,'Use '+SEEDS+' picks or fewer in a horizon.');return {...h,seeds,gaps}}
 function erase(h,a,b){
  if(a>b)[a,b]=[b,a];const gaps=[];for(const g of [...h.gaps,[a,b]].sort((p,q)=>p[0]-q[0])){const last=gaps.at(-1);if(last&&g[0]<=last[1]+1)last[1]=Math.max(last[1],g[1]);else gaps.push([...g])}
  return {...h,seeds:h.seeds.filter(([i])=>i<a||i>b),gaps};
 }
 const fresh=(name,colour=0)=>({id:crypto.randomUUID(),name,colour,event:'peak',reach:24,extend:true,limit:.7,layer:0,seeds:[],gaps:[]});
 function validate(list,n){
  if(list===undefined||list===null)return [];need(Array.isArray(list)&&list.length<=LIMIT,'Invalid horizons.');const number=(v,e,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi?v:e,used=new Set();
  return list.map((h,k)=>{
   const bin=i=>Number.isInteger(i)&&i>=0&&i<n;need(h&&Array.isArray(h.seeds)&&h.seeds.length<=SEEDS&&h.seeds.every(s=>Array.isArray(s)&&s.length===2&&bin(s[0])&&Number.isFinite(s[1])),'Invalid picks in horizon '+(k+1)+'.');
   const gaps=h.gaps??[];need(Array.isArray(gaps)&&gaps.length<=SEEDS&&gaps.every(g=>Array.isArray(g)&&g.length===2&&g.every(bin)&&g[0]<=g[1]),'Invalid gaps in horizon '+(k+1)+'.');
   let id=typeof h.id==='string'&&/^[\w-]{1,64}$/.test(h.id)&&!used.has(h.id)?h.id:crypto.randomUUID();used.add(id);const f=fresh('');
   return {id,name:(typeof h.name==='string'?h.name:'').trim().slice(0,40)||'Horizon '+(k+1),colour:number(h.colour,k,0,1e3)|0,event:['peak','trough','none'].includes(h.event)?h.event:f.event,reach:number(h.reach,f.reach,1,1000),extend:h.extend!==false,limit:number(h.limit,f.limit,0,1),layer:Number.isInteger(h.layer)&&h.layer>0&&h.layer<200?h.layer:0,seeds:tidy(h.seeds.map(s=>[...s])),gaps:gaps.map(g=>[...g])};
  });
 }
 // Fewest points that keep a line within a tolerance.
 function simplify(points,tolerance){
  const keep=new Uint8Array(points.length);if(!points.length)return [];keep[0]=keep[points.length-1]=1;const stack=[[0,points.length-1]];
  while(stack.length){const [a,b]=stack.pop();let far=tolerance,at=-1;const [x,y]=points[a],[u,v]=points[b];for(let i=a+1;i<b;i++){const q=Math.abs(points[i][1]-(u===x?y:y+(v-y)*(points[i][0]-x)/(u-x)));if(q>far){far=q;at=i}}if(at>=0){keep[at]=1;stack.push([a,at],[at,b])}}
  return points.filter((_,i)=>keep[i]);
 }
 // Missing values between picks are bridged by a line, and the ends stay level.
 function bridge(a){const at=[],v=[];a.forEach((q,i)=>{if(Number.isFinite(q)){at.push(i);v.push(q)}});return at.length?Float64Array.from(a,(q,i)=>Number.isFinite(q)?q:lerp(at,v,i)):null}
 /* Depth of linked layers below the seabed at every trace. Thickness between two linked layers is stretched evenly, so each
    layer keeps its velocity and the two-way time to every linked layer is the picked one.
    rows: layers as [depth, Vp, …], with 2000 m/s above the first one; links: layer index and values as times (ms) or depths (m) that already include the shift. */
 function depths(rows,water,links,time){
  links=[...links].sort((a,b)=>a.layer-b.layer);links.forEach((l,i)=>{need(l.layer>=0&&l.layer<rows.length,'A horizon is linked to a layer that does not exist.');need(!i||l.layer!==links[i-1].layer,'Two horizons are linked to layer '+(l.layer+1)+'.')});
  const n=links[0].values.length,top=k=>k<0?0:rows[k][0],speed=k=>k<0?2000:rows[k][1],out=links.map(()=>new Float64Array(n)),cross=new Uint8Array(n),spans=links.map((l,i)=>{const a=i?links[i-1].layer:-1;let t=0;for(let k=a;k<l.layer;k++)t+=2000*(top(k+1)-top(k))/speed(k);return {t,h:top(l.layer)-top(a)}});
  for(let i=0;i<n;i++){let z=0,t=2000*water/1500;links.forEach((l,k)=>{const v=l.values[i],{t:T,h}=spans[k];let d=time?(v-t)*h/T:v-water-z;if(!(d>=1)){d=1;cross[i]=1}z+=d;t+=d*T/h;out[k][i]=z})}
  return {links,depths:out,crossing:cross.reduce((a,b)=>a+b,0)};
 }
 return {LIMIT,snap,track,plant,erase,fresh,validate,simplify,bridge,depths,lerp};
})();

/* Oil and gas in a grown basin: temperature and maturity while it is buried, what leaves the source rock, and the way up into the traps. */
const basinCharge=(()=>{
'use strict';
const E=typeof earthModels==='undefined'?require('./earth-models.js'):earthModels,B=E.basin,R=Object.fromEntries(E.rocks.map((n,i)=>[n,i])),{min,max,exp,abs,floor,round}=Math,clip=(v,a,b)=>v<a?a:v>b?b:v,ramp=(v,a,b)=>{const t=clip((v-a)/(b-a),0,1);return t*t*(3-2*t)};
const defaults={flow:60,sea:6,at:.08,thick:80,toc:4,seal:1,keep:.6};
// flow: heat flow, mW/m². sea: temperature of the ground surface, °C. at: age of the source rock as a share of the run. thick: metres. toc: %. seal: strength of the shale. keep: share that leaves the source and is not lost on the way.
/* Conductivity (W/m/K) of rock whose pores close with depth, as the geometric mean of grains and water. */
const grains=(sand,lime)=>lime>.5?3.1:1.9+2.2*sand,lead=(k,d)=>{const f=.55*exp(-d/2300)+.03;return k**(1-f)*.6**f};
/* EASY%Ro, Sweeney and Burnham (1990): twenty parallel reactions, 34 to 72 kcal/mol, A = 1e13 per second. */
const share=[.03,.03,.04,.04,.05,.05,.06,.04,.04,.07,.06,.06,.06,.05,.05,.04,.03,.02,.02,.01],second=3.15576e10,rate=(e,T)=>1e13*exp(-(34+2*e)/(.0019872*T))*second;// per kyr
function ripen(left,T,span){for(let e=0;e<20;e++)left[e]*=exp(-rate(e,T+273.15)*span)}
const ro=left=>{let f=0;for(let e=0;e<20;e++)f+=share[e]*(1-left[e]);return exp(-1.6+3.7*f)};
const given=v=>ramp(v,.55,1.35),gassy=v=>ramp(v,1,2);// share of the kerogen that has become oil or gas, and the share of gas in it
/* Temperature of the tops of the layers of one column after step 'to'. m: elevations from B.column. */
function heat(b,o,i,to,m,T,soft){let t=o.sea,ground=m[to+1];T[to+1]=t;for(let k=to;k>=0;k--){const h=m[k+1]-m[k],d=ground-(m[k+1]+m[k])/2;t+=o.flow/1000*h/lead(soft[k],d);T[k]=t}return T}
/* Maturity of some layers of every column through the whole run, and the history of the source. */
const softness=(b,i)=>Float32Array.from({length:b.nt},(_,k)=>{const w=b.depth[k][i];return grains(b.o.sand*(w<32?1:w<95?.3:.45),b.lime[k][i])});
function* cook(b,options={},{cols=121,layers=36}={}){
 const o={...defaults,...options},nt=b.nt,src=clip(round(o.at*nt),1,nt-2),pick=[...new Set([src,...Array.from({length:layers},(_,k)=>round(k*(nt-1)/(layers-1)))])].sort((a,c)=>a-c),n=b.ny>1?33:cols,ny=b.ny>1?max(5,round((n-1)*b.o.W/b.o.L)+1):1,Ro=new Float32Array(n*ny*pick.length),hot=new Float32Array(Ro.length),hist=[],m=new Float64Array(nt+1),T=new Float64Array(nt+1),jump=max(1,floor(nt/110));
 for(let y=0;y<ny;y++)for(let x=0;x<n;x++){
  const c=y*n+x,i=round(ny>1?y/(ny-1)*(b.ny-1):0)*b.nx+round(x/(n-1)*(b.nx-1)),left=pick.map(()=>new Float64Array(20).fill(1)),was=new Float64Array(pick.length).fill(o.sea),line={depth:new Float32Array(nt),temp:new Float32Array(nt),ro:new Float32Array(nt)};
  const soft=softness(b,i);
  for(let to=0;to<nt;to+=1){if(to%jump&&to!==nt-1)continue;B.column(b,i,to,m);heat(b,o,i,to,m,T,soft);const span=b.dt*(to?min(jump,to%jump||jump):1);
   for(let q=0;q<pick.length;q++){const k=pick[q];if(k>to)break;const now=T[k+1]+0;ripen(left[q],(now+was[q])/2,span);was[q]=now;if(k===src)for(let s=max(0,to-jump+1);s<=to;s++){line.depth[s]=m[to+1]-m[k+1];line.temp[s]=now;line.ro[s]=ro(left[q])}}}
  for(let q=0;q<pick.length;q++){Ro[c*pick.length+q]=ro(left[q]);hot[c*pick.length+q]=was[q]}hist.push(line);if(x%6===5)yield (c+1)/(n*ny);
 }
 return {b,o,src,pick,n,ny,Ro,hot,hist,x:c=>(c%n)/(n-1)*b.o.L,y:c=>ny>1?floor(c/n)/(ny-1)*b.o.W:0};
}
// Maturity of the source at a place, 0 to n − 1 along the line.
const last=h=>h.ro[h.ro.length-1];
/* A heap of cells, lowest number first. */
function heap(){const k=[],v=[];return {get size(){return k.length},top:()=>k[0],add(a,c){let i=k.length;k.push(a);v.push(c);while(i){const p=(i-1)>>1;if(k[p]<=a)break;k[i]=k[p];v[i]=v[p];i=p}k[i]=a;v[i]=c},take(){const c=v[0],a=k.pop(),w=v.pop(),n=k.length;if(n){let i=0;for(;;){let q=2*i+1;if(q>=n)break;if(q+1<n&&k[q+1]<k[q])q++;if(k[q]>=a)break;k[i]=k[q];v[i]=v[q];i=q}k[i]=a;v[i]=w}return c}}}
/* Height of oil, in metres, that a rock holds back at depth d. */
const hold=(r,d,seal)=>{switch(r){case R.Sand:return 1;case R.Siltstone:return 12;case R.Limestone:return 5;case R.Reef:return 2;case R.Marl:return 160*seal;case R['Slump deposit']:return 90*seal;case R.Coal:return 60*seal;case R.Shale:return seal*(25+.075*d);case R['Weathered layer']:return 1;default:return Infinity}};
/* The oil finds the easiest way: from cell to cell, always the one that asks for the least height of oil. It climbs along the top of the sands, fills a trap down to where it spills or breaks the seal, and goes on. */
// to: the step at which the basin stands. since: the step up to which the oil was made before. carried: oil that was in traps then.
function* charge(cooked,g,{to=cooked.b.nt-1,since=-1,carried=[]}={}){
 const {b,o,src}=cooked,{nx,ny,nz,dx,dz}=g,dy=ny>1?g.dy:1,plane=nx*nz,N=nx*ny*nz,rocks=g.rocks,ground=new Int32Array(nx*ny),noise=E.fields(b.o.seed*11+3),full=new Uint8Array(N),gas=new Float32Array(N),seen=new Int32Array(N),depth=new Int32Array(N),cell=dx*dy*dz,sats=.75;
 for(let c=0;c<nx*ny;c++){let j=0;while(j<nz-1&&rocks[c*nz+j]===R.Water)j++;ground[c]=j}
 const need=i=>{const c=floor(i/nz),j=i-c*nz,d=(j-ground[c]+.5)*dz,h=hold(rocks[i],d,o.seal);return h===Infinity?h:h*(1+.35*noise.n3((c%nx)*dx/420,floor(c/nx)*dy/420,j*dz/30))+(j+.5)*dz},pores=(r,d)=>r===R.Sand?.36*exp(-d/4200):r===R.Limestone||r===R.Reef?.15*exp(-d/4500):0;
 // Places where oil leaves the source: one for a few kilometres of it.
 const groups=ny>1?[12,max(3,round(12*b.o.W/b.o.L))]:[48,1],out=[],m=new Float64Array(b.nt+1),top=g.top??B.frame(b,to).top,ripeAt=(h,k)=>k<src?0:h.ro[k];let made=0,madeGas=0,area=0,ripe=0,before=0;
 for(let v=0;v<groups[1];v++)for(let u=0;u<groups[0];u++){
  const X=(u+.5)/groups[0]*b.o.L,Y=ny>1?(v+.5)/groups[1]*b.o.W:0,px=X/b.o.L*(cooked.n-1),a=min(cooked.n-2,floor(px)),row=ny>1?round(Y/b.o.W*(cooked.ny-1))*cooked.n:0,p=px-a,r=ripeAt(cooked.hist[row+a],to)*(1-p)+ripeAt(cooked.hist[row+a+1],to)*p,r0=since<src?0:ripeAt(cooked.hist[row+a],since)*(1-p)+ripeAt(cooked.hist[row+a+1],since)*p,bx=X/b.dx,by=ny>1?Y/b.dy:0,water=B.setting(b,src,bx,by)[0];
  if(to<=src)continue;B.blend(b,bx,by,to,m);const deep=top-m[src+1],laid=m[src+1]-m[src],wide=b.o.L/groups[0]*(ny>1?b.o.W/groups[1]:1);area+=wide;if(water<40||laid<.5)continue;// the source is mud of open water that is still there
  // Tonnes of rock × carbon × 0.6 t of oil from a tonne of carbon, over 0.8 t/m³, less what stays behind.
  const f=given(r),f0=given(r0),vol=wide*o.thick*2.4*o.toc/100*.6*max(0,f-f0)/.8*o.keep,w=f>f0?clip((f*gassy(r)-f0*gassy(r0))/(f-f0),0,1):0;if(f>.02)ripe+=wide;if(vol>0){made+=vol;madeGas+=vol*w;out.push({x:clip(round(X/dx),0,nx-1),y:ny>1?clip(round(Y/dy),0,ny-1):0,j:clip(round(deep/dz)-1,0,nz-2),vol,w,ro:r})}
 }
 out.sort((a,c)=>a.ro-c.ro);
 // Oil that was in a trap starts again from the bed that holds it: the trap may have tilted, broken or gone.
 for(const s of carried){B.blend(b,s.x/dx/(nx-1)*(b.nx-1),ny>1?s.y/dy/(ny-1)*(b.ny-1):0,to,m);const deep=top-(m[s.layer]+(m[s.layer+1]-m[s.layer])*s.part);before+=s.vol;out.unshift({x:clip(round(s.x/dx),0,nx-1),y:ny>1?clip(round(s.y/dy),0,ny-1):0,j:clip(floor(deep/dz),0,nz-2),vol:s.vol,w:s.w,old:true})}
 let lost=0,trail=0,turn=0,rest=0;const way=new Uint8Array(N);
 for(const s of out){
  turn++;let vol=s.vol+rest,at=(s.y*nx+s.x)*nz+s.j;while(at%nz>0&&need(at)===Infinity)at--;const front=heap(),path=heap();front.add(need(at),at);seen[at]=turn;let steps=0,escaped=false,stop=false,level=-Infinity;
  while(front.size&&vol>0){
   const h=front.top(),i=front.take(),c=floor(i/nz),j=i-c*nz,r=rocks[i],d=(j-ground[c])*dz;if(j<=ground[c]+1){escaped=true;break}
   way[i]=1;const room=cell*pores(r,d)*sats;if(!full[i]&&room>0){path.add(h,i);if(!s.old){const v=min(vol,.03*room);vol-=v;trail+=v}}
   // Going down again means that the oil backs up: everything below the way that is now under pressure fills.
   level=h;while(path.size&&path.top()<h&&vol>0){const q=path.take(),e=q%nz,f=floor(q/nz),v=cell*pores(rocks[q],(e-ground[f])*dz)*sats;if(vol<v/2){stop=true;break}full[q]=1;gas[q]=s.w;vol-=v}if(stop)break;
   const x=c%nx,y=floor(c/nx),go=n=>{if(seen[n]!==turn){seen[n]=turn;const q=need(n);if(q<Infinity)front.add(q,n)}};if(j>0)go(i-1);if(j<nz-1)go(i+1);if(x>0)go(i-nz);if(x<nx-1)go(i+nz);if(y>0)go(i-plane);if(y<ny-1)go(i+plane);
   if(++steps%4096===0)yield turn/(out.length+1);if(steps>6e5)break;
  }
  // Less than half a cell goes to the next source, so that nothing is made or lost by the size of the cells.
  rest=0;if(escaped||vol>0&&!stop)lost+=vol;else rest=vol;yield turn/(out.length+1);
 }
 /* Pools: cells that touch. The gas of a pool lies on top. Beds one cell apart belong together. */
 const pool=new Int32Array(N).fill(-1),pools=[];let trapped=0,trappedGas=0;
 for(let i=0;i<N;i++){if(!full[i]||pool[i]>=0)continue;const id=pools.length,list=[i];pool[i]=id;let vol=0,g0=0;for(let q=0;q<list.length;q++){const k=list[q],c=floor(k/nz),j=k-c*nz,x=c%nx,y=floor(c/nx),v=cell*pores(rocks[k],(j-ground[c])*dz)*sats;vol+=v;g0+=v*gas[k];for(const n of [j?k-1:-1,j<nz-1?k+1:-1,x?k-nz:-1,x<nx-1?k+nz:-1,y?k-plane:-1,y<ny-1?k+plane:-1])if(n>=0&&full[n]&&pool[n]<0){pool[n]=id;list.push(n)}}
  list.sort((a,c)=>a%nz-c%nz);let up=g0;for(const k of list){const c=floor(k/nz),v=cell*pores(rocks[k],(k-c*nz-ground[c])*dz)*sats;full[k]=up>v/2?2:1;up-=v}
  const first=list[0],end=list.at(-1),c=floor(first/nz);trapped+=vol;trappedGas+=g0;pools.push({vol,gas:g0/vol,cells:list.length,x:(c%nx)*dx,y:floor(c/nx)*dy,top:(first%nz-ground[c])*dz,height:(end%nz-first%nz+1)*dz,first,end,list})}
 pools.sort((a,c)=>c.vol-a.vol);return {full,way,pools,sources:out,made,madeGas,before,rest,top,trapped,trappedGas,lost,trail,ripe:area?ripe/area:0};
}
/* The rocks after step 'to', on cells that stay in place while the ground sinks. */
function cells(b,to,{nx,ny,dz,nz,top}){const rocks=new Uint8Array(nx*ny*nz),layers=new Int16Array(rocks.length),m=new Float64Array(b.nt+1);for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const at=(y*nx+x)*nz,r=rocks.subarray(at,at+nz),l=layers.subarray(at,at+nz),ground=B.fill(b,x/(nx-1)*(b.nx-1),ny>1?y/(ny-1)*(b.ny-1):0,to,top,dz,nz,m,r,l);for(let j=0;j<nz&&l[j]<0&&l[j]!==-3;j++)r[j]=R.Water}return {nx,ny,nz,dz,dx:b.o.L/(nx-1),dy:ny>1?b.o.W/(ny-1):b.o.L/(nx-1),rocks,layers,top}}
/* Oil and gas through time. At every moment the new oil of the source and the oil that was already trapped find their way again in the basin as it stands. */
// final: the cells of the finished earth, for the last moment.
function* history(cooked,{count=0,final=null}={}){
 const {b,src}=cooked,flat=b.ny<2;count=count||(flat?36:16);const first=clip(src+1,0,b.nt-1),steps=[...new Set(Array.from({length:count},(_,k)=>round(first+(b.nt-1-first)*k/(count-1))))],nx=flat?321:65,ny=flat?1:max(9,round((nx-1)*b.o.W/b.o.L)+1);
 let top=-Infinity,base=Infinity;for(const k of steps){const f=B.frame(b,k);top=max(top,f.top);base=min(base,f.base)}const H=top-base+60,nz=flat?300:110,dz=H/nz,frames=[],m=new Float64Array(b.nt+1);let since=-1,carried=[],made=0,lost=0,trail=0;
 for(let n=0;n<steps.length;n++){const to=steps[n],end=n===steps.length-1,g=end&&final||cells(b,to,{nx,ny,dz,nz,top}),c=charge(cooked,g,{to,since,carried});let r;while(!(r=c.next()).done)yield (n+min(1,r.value))/steps.length;const q=r.value;made+=q.made;lost+=q.lost;trail+=q.trail;
  if(!end)carried=q.pools.map(p=>{// from the lowest cell of the pool that lies in a layer
   let i=p.list.findLast(v=>g.layers[v]>=0)??p.end;const col=floor(i/nz),x=(col%nx)*g.dx,y=floor(col/nx)*g.dy,layer=max(0,g.layers[i]);B.blend(b,x/b.dx,ny>1?y/b.dy:0,to,m);const e=top-(i%nz+.5)*dz,h=m[layer+1]-m[layer];return {x,y,layer,part:h>.01?clip((e-m[layer])/h,0,1):.5,vol:p.vol,w:p.gas}}).reverse();
  trail+=q.rest;for(const p of q.pools)delete p.list;
  frames.push({to,g,full:q.full,way:q.way,pools:q.pools,made,lost,trail,trapped:q.trapped,trappedGas:q.trappedGas,ripe:q.ripe,top:q.top});since=to;yield (n+1)/steps.length}
 return {b,frames,top,H};
}
/* Many cases of one basin. The layers and the salt stay: seismic shows them. Heat, source, seals and the places of the sands are uncertain.
   spread: how far a value may lie from the best guess, as a share of it. Every value takes all parts of its range once (Latin hypercube). */
const unsure=[['flow','Heat flow'],['toc','Organic carbon'],['thick','Thickness of the source'],['seal','Strength of the seals'],['at','Age of the source rock']];
function* chances(b,base,{cases=60,seed=1,spread={},sands=true,source=1,each=()=>{}}={}){
 let s=(seed*2654435761+7)>>>0;const rnd=()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296},o0={...defaults,...base};
 const draws=unsure.map(([k])=>{const a=Array.from({length:cases},(_,i)=>i);for(let i=cases-1;i>0;i--){const j=floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a.map(v=>o0[k]*max(.05,1+(spread[k]||0)*(2*(v+rnd())/cases-1)))}),dry=new Set(Array.from({length:cases},(_,i)=>[rnd(),i]).sort((a,c)=>a[0]-c[0]).slice(0,round((1-clip(source,0,1))*cases)).map(v=>v[1])),out={cases:0,rows:[],oil:null,gas:null,net:null};
 const blank=[],none=()=>{for(const own of blank.splice(0))out.rows.push({...own,none:true,made:0,trapped:0,gasShare:0,lost:0,net:new Float32Array(out.nx),best:new Float32Array(out.nx)})};if(dry.size===cases)dry.delete(0);// dry: there is no source rock
 for(let n=0;n<cases;n++){
  const own={...o0};if(dry.has(n)){blank.push(own);if(out.nx){none();out.cases=n+1;each(out)}yield (n+1)/cases;continue}unsure.forEach(([k],i)=>{own[k]=draws[i][n]});own.at=clip(own.at,.01,.95);const c=sands?{...b,noise:E.fields(seed*977+n*31+5),fine:E.fields(seed*613+n*17+3)}:b;let r;
  const q=cook(c,own,{cols:61,layers:2});while(!(r=q.next()).done)yield (n+.3*r.value)/cases;const h=history(r.value,{count:b.ny>1?9:12});while(!(r=h.next()).done)yield (n+.3+.7*r.value)/cases;
  const f=r.value.frames.at(-1),g=f.g,y=(g.ny>>1)*g.nx;if(!out.oil){Object.assign(out,{nx:g.nx,nz:g.nz,dx:g.dx,dz:g.dz,top:g.top,oil:new Uint16Array(g.nx*g.nz),gas:new Uint16Array(g.nx*g.nz)})}
  const net=new Float32Array(g.nx),best=new Float32Array(g.nx);for(let x=0;x<g.nx;x++){let last=-9,column=0;for(let j=0;j<g.nz;j++){const v=f.full[(y+x)*g.nz+j];if(!v)continue;net[x]+=g.dz;column=j-last>2?g.dz:column+(j-last)*g.dz;last=j;best[x]=max(best[x],column);out[v===2?'gas':'oil'][x*g.nz+j]++}}
  out.rows.push({...own,made:f.made,trapped:f.trapped,gasShare:f.trapped?f.trappedGas/f.trapped:0,lost:f.lost,net,best});none();out.cases=n+1;each(out);yield (n+1)/cases;
 }
 none();out.cases=cases;each(out);return out;
}
/* What decides: the rank correlation of every value with the volume in traps. What is left over comes from the sands and from chance. */
function matters({rows},spread){const q={rows:rows.filter(r=>!r.none)};
 const rank=a=>{const o=a.map((v,i)=>[v,i]).sort((x,y)=>x[0]-y[0]),r=[];for(let i=0;i<o.length;){let j=i;while(j+1<o.length&&o[j+1][0]===o[i][0])j++;for(let k=i;k<=j;k++)r[o[k][1]]=(i+j)/2;i=j+1}return r},y=rank(q.rows.map(r=>r.trapped)),n=y.length,mean=(n-1)/2,dot=(a,c)=>a.reduce((t,v,i)=>t+(v-mean)*(c[i]-mean),0),yy=dot(y,y);let left=1;
 const list=unsure.filter(([k])=>spread[k]>0).map(([k,name])=>{const x=rank(q.rows.map(r=>r[k])),r=yy?dot(x,y)/Math.sqrt(dot(x,x)*yy):0;left-=r*r;return {name,r}});return [...list.sort((a,c)=>abs(c.r)-abs(a.r)),{name:'Sands and the rest',r:Math.sqrt(max(0,left)),rest:true}]}
/* The earth with its oil and gas. Only sand changes: it has measured fluids. */
function fill(g,full){const out={...g,values:g.values.slice(),vsValues:g.vsValues.slice(),rhoValues:g.rhoValues.slice(),rocks:g.rocks.slice()},a=[0,0,0],c=[0,0,0];for(let k=0;k<g.nx*g.ny;k++){let sea=0;while(sea<g.nz-1&&g.rocks[k*g.nz+sea]===R.Water)sea++;for(let j=sea;j<g.nz;j++){const i=k*g.nz+j;if(!full[i]||g.rocks[i]!==R.Sand)continue;const to=full[i]===2?R['Gas sand']:R['Oil sand'],d=(j+.5-sea)*g.dz;E.rock(R.Sand,d,a);E.rock(to,d,c);out.values[i]*=c[0]/a[0];out.vsValues[i]*=c[1]/a[1];out.rhoValues[i]+=c[2]-a[2];out.rocks[i]=to}}return out}
return {defaults,cook,charge,cells,history,chances,matters,unsure,fill,ripen,ro,given,gassy,last,heat,hold,softness};
})();
if(typeof module!=='undefined')module.exports=basinCharge;

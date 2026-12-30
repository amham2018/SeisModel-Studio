/* A hidden basin to find oil in: it grows from a number, gets its oil and gas, and is seen only through its seismic. Wells cost money and show the rock. */
const basinProspect=(()=>{
'use strict';
const E=typeof earthModels==='undefined'?require('./earth-models.js'):earthModels,C=typeof basinCharge==='undefined'?require('./basin-charge.js'):basinCharge,B=E.basin,R=Object.fromEntries(E.rocks.map((n,i)=>[n,i])),{PI,exp,max,min,abs,round,floor,ceil,sqrt}=Math;
const stream=s=>{let a=(s*2654435761+11)>>>0;return ()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
// Money in millions of dollars. A pool is taken to be 3 km wide across the line. A third of it can be produced, and a barrel leaves 10 dollars, or 5 as gas.
const rules={wells:5,rig:15,metre:.014,sharp:25,fluid:40,heat:20,wide:3000,yield:.35,barrel:10};
const worth=(oil,gas)=>(oil+.5*gas)*rules.wide*rules.yield*6.29*rules.barrel/1e6,cost=depth=>rules.rig+rules.metre*depth;
function draw(r){const n=(a,b)=>a+(b-a)*r();return {o:{...B.recipes.oil.o,steps:200,seed:1+floor(1e6*r()),salt:n(700,1500),flow:n(.08,.25),supply:n(5,7),sand:n(.24,.38),sag1:n(65,95),deep:n(1000,1500),a1:n(20,50),p1:n(9000,16000),p2:n(1200,2200),rise:n(50,220)},c:{toc:n(3,8),thick:n(70,200),seal:n(.8,1.7),flow:n(52,72),at:n(.06,.16)}}}
/* The basin of a number. A basin without anything worth a well is drawn again. */
function* make(number){
 const r=stream(number);
 for(let turn=0;;turn++){
  const {o,c}=draw(r),part=(it,a,b)=>(function*(){let q;while(!(q=it.next()).done)yield a+(b-a)*min(1,q.value||0);return q.value})();
  const b=yield* part(B.grow(o),0,.35),g=yield* part(B.earth(b,{nx:601}),.35,.5),cooked=yield* part(C.cook(b,c,{cols:81,layers:2}),.5,.65),past=yield* part(C.history(cooked,{count:14,final:g}),.65,.95),last=past.frames.at(-1),own={number,b,g,cooked,full:last.full,way:last.way};
  own.top=B.frame(b,b.nt-1).top;own.earth=C.fill(g,last.full);pools(own);own.best=best(own);if(own.best.money>150||turn>5)return own;
 }
}
// Cells that touch are one pool. Its oil and gas count once, whichever well finds them.
function pools(q){
 const {nx,nz,dx,dz,rocks}=q.g,id=q.id=new Int32Array(nx*nz).fill(-1),sea=q.sea=new Int32Array(nx);for(let i=0;i<nx;i++)while(sea[i]<nz-1&&rocks[i*nz+sea[i]]===R.Water)sea[i]++;
 const top=q.water=min(...sea);q.pools=[];const pore=(k,d)=>rocks[k]===R.Sand?.36*exp(-d/4200):[R.Limestone,R.Reef].includes(rocks[k])?.15*exp(-d/4500):0;
 for(let s=0;s<nx*nz;s++){if(!q.full[s]||id[s]>=0)continue;const n=q.pools.length,list=[s];id[s]=n;let oil=0,gas=0,high=nz,low=0,left=nx,right=0;for(let a=0;a<list.length;a++){const k=list[a],i=floor(k/nz),j=k%nz,v=dx*dz*pore(k,(j-sea[i])*dz)*.75;if(q.full[k]===2)gas+=v;else oil+=v;high=min(high,j);low=max(low,j);left=min(left,i);right=max(right,i);for(let di=-1;di<=1;di++)for(let dj=-2;dj<=2;dj++){const u=i+di,w=j+dj;if(u<0||w<0||u>=nx||w>=nz)continue;const m=u*nz+w;if(q.full[m]&&id[m]<0){id[m]=n;list.push(m)}}}q.pools.push({oil,gas,money:worth(oil,gas),high,low,left,right})}
}
/* What a well finds, from the sea floor down to row 'end'. taken: pools that earlier wells found. */
function drill(q,i,end,taken=new Set()){
 const {nz,dz,rocks}=q.g,at=i*nz,found=new Map(),seen={sand:0,way:false,salt:false};for(let j=q.sea[i];j<=end;j++){const k=at+j,p=q.id[k];if(p>=0){const f=found.get(p)||{net:0,gas:0,top:j};f.net+=dz;if(q.full[k]===2)f.gas+=dz;found.set(p,f)}if(rocks[k]===R.Sand)seen.sand+=dz;if(q.way[k])seen.way=true}
 seen.salt=rocks[at+end]===R.Salt;const depth=(end-q.water)*dz,list=[...found].map(([p,f])=>({p,...f,known:taken.has(p),money:taken.has(p)?0:q.pools[p].money}));return {i,end,depth,cost:cost(depth),list,income:list.reduce((a,f)=>a+f.money,0),...seen};
}
/* The best wells one could drill, chosen one after another with all known. */
function best(q){const wells=[],taken=new Set(),{nx,nz,dz}=q.g;let money=0;for(let n=0;n<rules.wells;n++){let top=null;for(let i=0;i<nx;i++){let sum=0;const here=new Set();for(let j=q.sea[i];j<nz;j++){const p=q.id[i*nz+j];if(p<0||taken.has(p)||here.has(p))continue;here.add(p);sum+=q.pools[p].money;const gain=sum-cost((j+2-q.water)*dz);if(!top||gain>top.gain)top={gain,i,end:min(nz-1,j+2),here:[...here]}}}if(!top||top.gain<=0)break;top.here.forEach(p=>taken.add(p));money+=top.gain;wells.push(top)}return {wells,money}}
/* Seismic of the earth. kind 'fluid' is Rp − 1.16 (Vs/Vp) Rs, which is near zero for wet rocks and strong for gas and oil. noise: share of the strength of the reflections. */
function seismic(q,{hz=22,noise=.4,kind='stack',seed=1}={}){
 const {nx,nz,dz,dx}=q.g,{values:vp,vsValues:vs,rhoValues:rho}=q.earth,n3=E.fields(q.number*7+seed),r=new Float32Array(nx*nz),out=new Float32Array(nx*nz),mid=new Float32Array(nx*nz),rnd=stream(q.number*13+seed);let sum=0,count=0;
 for(let i=0;i<nx;i++)for(let j=1;j<nz;j++){const k=i*nz+j;if(vp[k]===vp[k-1]&&rho[k]===rho[k-1])continue;const a=vp[k-1]*rho[k-1],b=vp[k]*rho[k],p=(b-a)/(a+b);let v=p;if(kind==='fluid'){if(!vs[k-1]||!vs[k])continue;const c=vs[k-1]*rho[k-1],d=vs[k]*rho[k];v=p-1.16*(vs[k]+vs[k-1])/(vp[k]+vp[k-1])*(d-c)/(c+d)}r[k]=v;if(j>q.sea[i]+2&&abs(v)<.12){sum+=v*v;count++}}
 const rms=sqrt(sum/(nx*nz));for(let k=0;k<r.length;k++){const e=rnd()+rnd()+rnd()-1.5;r[k]+=e*2*rms*noise}
 for(let i=0;i<nx;i++)for(let j=1;j<nz;j++){const v=r[i*nz+j];if(!v)continue;const c=vp[i*nz+j],s=PI*hz*2/c*dz,half=ceil(1.6/(s/PI));for(let k=max(0,j-half);k<=min(nz-1,j+half);k++){const a=(s*(k-j+.5))**2;mid[i*nz+k]+=v*(1-2*a)*exp(-a)}}
 const w=max(1,round(2200/hz/3/dx));for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){let s=0,k=0;for(let m=-w;m<=w;m++)if(i+m>=0&&i+m<nx){s+=mid[(i+m)*nz+j];k++}out[i*nz+j]=s/k}return out;
}
// Depth and maturity of the source rock along the line.
function source(q,n=240){const m=new Float64Array(q.b.nt+1),h=q.cooked.hist,o=[];for(let i=0;i<n;i++){const u=i/(n-1);B.blend(q.b,u*(q.b.nx-1),0,q.b.nt-1,m);const a=u*(h.length-1),k=min(h.length-2,floor(a)),p=a-k;o.push({u,z:q.top-m[q.cooked.src+1],ro:C.last(h[k])*(1-p)+C.last(h[k+1])*p})}return o}
return {make,drill,best,seismic,source,cost,worth,rules,R};
})();
if(typeof module!=='undefined')module.exports=basinProspect;

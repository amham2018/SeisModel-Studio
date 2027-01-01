/* Volumes: how much oil, gas or CO2 a target of a grid holds, as a range, and the chance that it is there. */
const volumeEngine=(E=>{
'use strict';
const R=E.rocks,SAND=R.indexOf('Sand'),{max,min,abs,round,exp,sqrt,log,floor}=Math,Z=1.281552;
const random=s=>()=>{s=s+0x6d2b79f5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296};
/* Sand volume above every depth, when the trap fills from its crest. Filling goes on below the present contact through connected sand
   until it finds a way up or out, the spill depth. Returns cells added at each depth index, crest, contact and spill. */
function shape(g,q){
 const {nx,ny,nz}=g,line=nx*nz,seen=new Uint8Array(nx*ny*nz),rock=q.rock,ok=r=>r===rock||r===SAND;let crest=nz,base=0,at=-1;
 // The crest of the body that holds the point of the target
 const row=q.row,x0=round(q.x/g.dx),z0=min(nz-1,floor(q.z/g.dz));let from=-1;for(let d=0;d<nz&&from<0;d++)for(const j of [z0-d,z0+d])if(j>=0&&j<nz&&g.rocks[row*line+x0*nz+j]===rock){from=row*line+x0*nz+j;break}if(from<0)throw Error('This target has no cells of its own.');
 const around=k=>{const y=floor(k/line),x=floor((k-y*line)/nz),z=k%nz,o=[];if(z)o.push(k-1);if(z<nz-1)o.push(k+1);if(x)o.push(k-nz);if(x<nx-1)o.push(k+nz);if(y)o.push(k-line);if(y<ny-1)o.push(k+line);return [o,x===0||x===nx-1||ny>1&&(y===0||y===ny-1)]};
 const body=[from];seen[from]=1;for(let i=0;i<body.length;i++){const k=body[i],z=k%nz;if(z<crest){crest=z;at=k}base=max(base,z);for(const m of around(k)[0])if(!seen[m]&&g.rocks[m]===rock){seen[m]=1;body.push(m)}}
 // Rising contact: cells join in the order of the deepest point on their way from the crest
 seen.fill(0);const wait=Array.from({length:nz+1},()=>[]),add=new Float64Array(nz);wait[crest].push(at);seen[at]=1;let spill=nz-1,out=false;
 for(let level=crest;level<nz&&!out;level++){const w=wait[level];let n=0;for(let i=0;i<w.length;i++){const k=w[i],[near,edge]=around(k);if(edge&&level>base||k%nz<crest){out=true;break}n++;for(const m of near)if(!seen[m]&&ok(g.rocks[m])){seen[m]=1;wait[max(level,m%nz)].push(m)}}if(out){spill=level-1;break}add[level]=n;if(n)spill=level}
 spill=max(spill,base);return {add,crest,base,spill,cells:body.length,top:crest*g.dz,contact:(base+1)*g.dz,spillAt:(spill+1)*g.dz,cell:g.dx*(ny>1?g.dy:1)*g.dz};
}
// Cells above a contact at depth z
function above(s,z,dz){const e=z/dz;let n=0;for(let j=s.crest;j<s.add.length&&j<e;j++)n+=s.add[j]*min(1,e-j);return n}
// Volume of gas at the surface for one in the ground, from hydrostatic pressure and 30 degrees per km
const gasFactor=z=>.9*(288+.03*z)/288*.101325/(.0103*z+.101325);
/* One number from a low and a high guess, which nine in ten and one in ten cases exceed. */
const draw=(r,[lo,hi],a=-1/0,b=1/0)=>{const u=sqrt(-2*log(1-r()))*Math.cos(2*Math.PI*r());return max(a,min(b,(lo+hi)/2+u*(hi-lo)/(2*Z)))};
/* o: contact, net, phi, hold, factor, take as [low, high], width in m for a line. kind: oil, gas or co2. In place in m3 at the surface, or tonnes. */
function one(s,dz,o,kind,r,fix={}){
 const pick=(k,a,b)=>fix[k]!==undefined?fix[k]:draw(r,o[k],a,b),z=pick('contact',s.top+dz*.5,s.spillAt),net=pick('net',.02,1),phi=pick('phi',.01,.45),hold=pick('hold',.02,1),factor=pick('factor',1e-4,2000),take=pick('take',.001,1),wide=o.width?pick('width',1,1e6):1,pore=above(s,z,dz)*s.cell*wide*net*phi*hold;
 const place=kind==='co2'?pore*factor/1000:pore/factor;return [place,place*take];
}
const at=(sorted,p)=>{const q=p*(sorted.length-1),i=floor(q);return sorted[i]+(q-i)*((sorted[i+1]??sorted[i])-sorted[i])};
const sum=a=>{const s=Float64Array.from(a).sort(),n=s.length;return {sorted:s,p90:at(s,.1),p50:at(s,.5),p10:at(s,.9),mean:s.reduce((t,v)=>t+v,0)/n}};
function run(s,dz,o,kind,{count=4000,seed=1}={}){
 const r=random(seed),a=[],b=[];for(let i=0;i<count;i++){const [p,t]=one(s,dz,o,kind,r);a.push(p);b.push(t)}
 // What drives the answer: one number at its low and high guess, the others in the middle
 const mid=Object.fromEntries(Object.entries(o).filter(([,v])=>v).map(([k,[l,h]])=>[k,(l+h)/2])),drive=Object.entries(o).filter(([,v])=>v).map(([k,v])=>[k,...v.map(x=>one(s,dz,o,kind,r,{...mid,[k]:x})[1])]).sort((p,q)=>abs(q[2]-q[1])-abs(p[2]-p[1]));
 return {place:sum(a),take:sum(b),drive,middle:one(s,dz,o,kind,r,mid)};
}
// The chance that the target holds, after a seismic answer that is right in the share f of cases
const after=(p,f)=>p*f/(p*f+(1-p)*(1-f)||1);
/* Several targets together. list: [{shape, options, kind, chance}]. Good and bad years of price or rock do not matter here: targets are independent. */
function together(list,dz,{count=4000,seed=1}={}){const r=random(seed),all=[];let dry=0;for(let i=0;i<count;i++){let t=0,hit=false;for(const q of list)if(r()<q.chance){hit=true;t+=one(q.shape,dz,q.options,q.kind,r)[1]}if(!hit)dry++;all.push(t)}return {...sum(all),dry:dry/count}}
/* What to do with a target. p: chance, f: share of cases in which the seismic is right, gain: value if it is there, well and survey: costs.
   A survey pays when its answer can change the choice. */
function worth({p,f,gain,well,survey}){const show=p*f+(1-p)*(1-f),then=after(p,f),not=after(p,1-f),now=p*gain-well,yes=max(0,then*gain-well),no=max(0,not*gain-well),first=show*yes+(1-show)*no-survey,alone=max(0,now);return {now,first,show,then,not,answer:show*yes+(1-show)*no-alone,best:first>alone+1e-12?'first':now>0?'now':'leave',dryNow:1-p,dryFirst:(yes?(show*(1-then)):0)+(no?(1-show)*(1-not):0),drill:(yes?show:0)+(no?1-show:0)}}
return {shape,above,gasFactor,run,after,worth,together,random};
});
if(typeof module==='object'&&module.exports)module.exports=volumeEngine;

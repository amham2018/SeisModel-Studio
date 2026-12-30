// The reservoir of a detailed earth: its connected bodies of porous rock, their flow cells, and the rock at one date of a run.
const studioReservoirGrid=(()=>{
'use strict';
const E=earthModels,id=n=>E.rocks.indexOf(n),SAND=id('Sand'),GAS=id('Gas sand'),OIL=id('Oil sand'),REEF=id('Reef'),clamp=(v,a,b)=>v<a?a:v>b?b:v,pays=k=>k===SAND||k===GAS||k===OIL||k===REEF;
// Porosity from the density of the rock when it is filled with brine.
const porosity=(k,r)=>k===REEF?clamp((2.71-r)/1.68,.03,.35):clamp((2.65-(r+(k===GAS?.2:k===OIL?.05:0)))/1.62,.04,.38);
function bodies(c){
 const g=c.importGrid,{nx,ny,nz,dz}=g,n=nx*ny*nz,rk=g.rocks,label=new Int32Array(n),stack=[],list=[];if(!rk)return {label,list};
 // Connected cells that pass a test, from one cell. Each cell is given to take(k, depth cell, x, y).
 const flood=(s,mark,id,test,take)=>{stack.push(s);mark[s]=id;while(stack.length){const k=stack.pop(),j=k%nz,i=(k-j)/nz,x=i%nx,y=(i-x)/nx,go=m=>{if(!mark[m]&&test(m)){mark[m]=id;stack.push(m)}};take(k,j,x,y);if(j)go(k-1);if(j<nz-1)go(k+1);if(x)go(k-nz);if(x<nx-1)go(k+nz);if(y)go(k-nx*nz);if(y<ny-1)go(k+nx*nz)}};
 const holds=k=>rk[k]===GAS||rk[k]===OIL,span=()=>({cells:0,held:0,oil:0,top:nz,base:0,x0:nx,x1:0,y0:ny,y1:0,contact:0}),grow=(q,k,j,x,y)=>{q.cells++;if(j<q.top)q.top=j;if(j>=q.base)q.base=j+1;if(x<q.x0)q.x0=x;if(x>q.x1)q.x1=x;if(y<q.y0)q.y0=y;if(y>q.y1)q.y1=y;if(holds(k)){q.held++;if(rk[k]===OIL)q.oil++;if(j>=q.contact)q.contact=j+1}};
 // Gas and oil first: a trap is its hydrocarbons and the water-filled sand that joins them close by.
 const seen=new Int32Array(n),traps=[];for(let s=0;s<n;s++)if(!seen[s]&&holds(s)){const q=span();q.seed=s;flood(s,seen,1,holds,(...a)=>grow(q,...a));if(q.cells>7)traps.push(q)}
 traps.sort((a,b)=>b.cells-a.cells);for(const t of traps.slice(0,60)){if(label[t.seed])continue;const side=Math.ceil(.25*(t.x1-t.x0))+3,across=Math.ceil(.25*(t.y1-t.y0))+1,low=t.base+Math.ceil(Math.max(30/dz,.3*(t.base-t.top))),q={...span(),id:list.length+1};
  flood(t.seed,label,q.id,m=>{const j=m%nz,i=(m-j)/nz,x=i%nx,y=(i-x)/nx;return pays(rk[m])&&j>=t.top&&j<low&&x>=t.x0-side&&x<=t.x1+side&&y>=t.y0-across&&y<=t.y1+across},(...a)=>grow(q,...a));list.push(q)}
 for(let s=0;s<n;s++)if(!label[s]&&pays(rk[s])){const q={...span(),id:list.length+1};flood(s,label,q.id,m=>pays(rk[m]),(...a)=>grow(q,...a));list.push(q)}
 const best=list.filter(q=>q.cells>7).sort((a,b)=>b.held-a.held||b.cells-a.cells).slice(0,20);
 for(const q of best){q.top*=dz;q.base*=dz;q.contact*=dz;q.name=(q.held?q.oil>q.held/2?'Oil sand':'Gas sand':'Sand')+', '+Math.round(q.top)+' to '+Math.round(q.base)+' m, '+((q.x1-q.x0+1)*g.dx/1000).toFixed(1)+' km wide at '+(q.x0*g.dx/1000).toFixed(1)+' km'}
 return {label,list:best};
}
function cells(c,o){
 const g=c.importGrid,{label,body}=o.found,two=g.ny<2,L=(g.nx-1)*g.dx,W=(g.ny-1)*g.dy,nx=Math.min(two?160:80,g.nx-1),ny=two?1:Math.min(48,g.ny-1),nz=clamp(Math.round((o.base-o.top)/g.dz),3,two?60:24),dx=L/nx,dy=two?o.width:W/ny,dz=(o.base-o.top)/nz,N=nx*ny*nz,phi=new Float64Array(N),k=new Float64Array(N),sub=[-.33,0,.33];let pore=0;
 for(let z=0,i=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++,i++){let a=0,b=0;for(const u of sub)for(const w of sub){const X=Math.round((x+.5+u)*dx/g.dx),Y=two?0:Math.round((y+.5-u)*dy/g.dy),Z=Math.min(g.nz-1,Math.floor((o.top+(z+.5+w)*dz)/g.dz)),q=(Y*g.nx+X)*g.nz+Z;if(label[q]!==body.id)continue;const f=porosity(g.rocks[q],g.rhoValues[q]);a+=f/9;b+=10**(12*f-.5)*o.perm/9}if(a>.02){phi[i]=a;k[i]=Math.min(5000,b);pore+=a*dx*dy*dz}}
 return {nx,ny,nz,dx,dy,dz,x0:0,y0:0,z0:o.top,phi,k,water:0,pore};
}
// The earth after some years: the fluid is exchanged and the frame follows the pressure in the cells of the body.
function dated(run,n,p){
 const {c,o,r,m,plan}=run,g=c.importGrid,f=r.frames[n],{label,body}=o.found,out={...g,values:g.values.slice(),vsValues:g.vsValues.slice(),rhoValues:g.rhoValues.slice(),rocks:g.rocks.slice()},q={},a=[0,0,0],b=[0,0,0],own={rocks:'Layers',fluid:r.fluid,...p},e={water:0,vpvs:1.8};delete out.benchmarkId;
 const fresh=(k,d)=>{const t=g.rocks[k];q.v=g.values[k];q.s=g.vsValues[k];q.r=g.rhoValues[k];if(t!==GAS&&t!==OIL)return;E.rock(t,d,a);E.rock(SAND,d,b);q.v*=b[0]/a[0];q.s*=b[1]/a[1];q.r+=b[2]-a[2]};
 for(let y=0;y<g.ny;y++)for(let x=0;x<g.nx;x++){const i=(y*g.nx+x)*g.nz,X=clamp(Math.floor(x*g.dx/m.dx),0,m.nx-1),Y=m.ny>1?clamp(Math.floor(y*g.dy/m.dy),0,m.ny-1):0;let sea=-1;
  for(let j=Math.max(0,Math.floor(o.top/g.dz));j<Math.min(g.nz,Math.ceil(o.base/g.dz));j++){const k=i+j;if(label[k]!==body.id)continue;if(sea<0){sea=0;while(sea<g.nz&&g.vsValues[i+sea]<=0)sea++}
   const z=(j+.5)*g.dz,s=(clamp(Math.floor((z-m.z0)/m.dz),0,m.nz-1)*m.ny+Y)*m.nx+X,S=f.S[s],dp=f.p[s]/1e6,d=Math.max(0,z-sea*g.dz);if(!plan.start&&S<.003&&Math.abs(dp)<.02)continue;
   if(plan.start||S>=.003)fresh(k,d);else{q.v=g.values[k];q.s=g.vsValues[k];q.r=g.rhoValues[k]}
   own.phi=100*porosity(g.rocks[k],g.rhoValues[k]);own.lime=g.rocks[k]===REEF;geologyHistory.charge(q,e,own.lime?{...own,mineral:Math.max(65,own.mineral)}:own,S,dp,z);out.values[k]=q.v;out.vsValues[k]=q.s;out.rhoValues[k]=q.r;if(g.rocks[k]!==REEF&&(plan.start||S>.1))out.rocks[k]=S>.1?r.fluid==='Oil'?OIL:GAS:SAND}}
 return out;
}
return {bodies,cells,dated};
})();

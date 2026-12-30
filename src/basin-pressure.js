/* Water pressure in a grown basin. Every new layer loads the ones below. Water has to leave before the grains can carry the load, and mud lets it go slowly.
   Sands lead it sideways. What stays is pressure above normal, and rock that is softer and slower than its depth says. */
const basinPressure=(()=>{
'use strict';
const E=typeof earthModels==='undefined'?require('./earth-models.js'):earthModels,B=E.basin,R=Object.fromEntries(E.rocks.map((n,i)=>[n,i])),{min,max,exp,abs,round,floor}=Math,clip=(v,a,b)=>v<a?a:v>b?b:v;
const G=9.81e-3,RHO=1.03,YEAR=3.15576e10,MU=5e-10;// MPa per metre for 1 g/cm³, g/cm³, seconds in a kyr, viscosity of warm water in MPa s
const defaults={tight:1,sands:1};
// tight: how much less water the mud lets through than a common mudstone. sands: how well sands lead water sideways.
/* Pores at no load, the load (MPa) that closes them by a factor e, and the permeability (m²) at a porosity f. */
const mud=(k,a)=>({f0:.6,s0:22,k:f=>k*10**(-22+8*f),a}),kinds={[R.Shale]:mud(1,8),[R.Siltstone]:{f0:.5,s0:30,k:f=>30*10**(-22+8*f),a:5},[R.Marl]:mud(3,5),[R['Slump deposit']]:mud(4,2),[R.Coal]:{f0:.4,s0:15,k:()=>1e-16,a:3},[R.Sand]:{f0:.4,s0:42,k:f=>1e-12*(f/.3)**4,a:4,sand:true},[R.Limestone]:{f0:.35,s0:45,k:()=>2e-15,a:2},[R.Reef]:{f0:.35,s0:50,k:()=>5e-14,a:2}},common=kinds[R.Shale];
const pores=(q,load)=>.03+(q.f0-.03)*exp(-load/q.s0);
// Solves a line of n unknowns: (cap + g left + g right) u = cap·u0 + g·neighbours. 'open' leads out at the far end, to zero pressure.
function line(n,cap,g,u,c,d,open){let b=cap[0]+(n>1?g[0]:0)+(n===1?open:0);c[0]=n>1?-g[0]/b:0;d[0]=cap[0]*u[0]/b;for(let i=1;i<n;i++){const l=g[i-1],r=i<n-1?g[i]:open;b=cap[i]+l+r+l*c[i-1];c[i]=-(i<n-1?g[i]:0)/b;d[i]=(cap[i]*u[i]+l*d[i-1])/b}u[n-1]=d[n-1];for(let i=n-2;i>=0;i--)u[i]=d[i]-c[i]*u[i+1]}
/* Runs through the history. Layers are taken in groups. Returns for every kept time the pressure above normal and the load, both in MPa, at the middle of the groups. */
function* solve(b,options={}){
 const o={...defaults,...options},nt=b.nt,per=max(1,Math.ceil(nt/110)),n=Math.ceil(nt/per),every=2,thin=b.ny>1?3:1,nx=floor((b.nx-1)/every)+1,ny=b.ny,N=nx*ny,dx=b.dx*every,u=new Float64Array(N*n),load=new Float64Array(N*n),most=new Float64Array(N*n),H=new Float64Array(N*n),m=new Float64Array(nt+1),frames=[],row=ny>1?round((ny-1)/2):0,node=(x,y)=>y*b.nx+x*every;
 // What each group is made of, seen in every one of its layers.
 const mix=new Array(N*n);for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){for(let k=0;k<n;k++){const parts=new Map(),a=min(k*per,nt-1-(thin>>1)),e=min(nt,k*per+per);for(let l=a+(thin>>1);l<e;l+=thin){const r=B.rockOf(b,l,x*every,y),h=max(.02,l?b.r[l][node(x,y)]-b.r[l-1][node(x,y)]:1);parts.set(r,(parts.get(r)||0)+h)}let s=0;for(const v of parts.values())s+=v;mix[(y*nx+x)*n+k]=[...parts].map(([r,h])=>[kinds[r]||common,h/s])}if(x%64===63&&y%8===0)yield .1*(y*nx+x)/N}
 const Kv=new Float64Array(N*n),Kh=new Float64Array(N*n),store=new Float64Array(N*n),cap=new Float64Array(max(n,nx,ny)),g=new Float64Array(cap.length),c=new Float64Array(cap.length),d=new Float64Array(cap.length),w=new Float64Array(cap.length);
 const props=i=>{const held=most[i];let S=0,I=0,A=0;for(const [q,p] of mix[i]){const f=pores(q,held),k=q.k(f)/(q.sand?1:o.tight)*(q.sand?o.sands:1);S+=p*(f-.03)/q.s0/(1-f)+p*f*5e-4;I+=p/k;A+=p*k*q.a}Kv[i]=1/I/MU;Kh[i]=A/MU;store[i]=S};
 for(let s=0;s<n;s++){
  const to=min(nt-1,(s+1)*per-1),span=(to-(s?s*per-1:-1))*b.dt*YEAR;
  for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
   const at=(y*nx+x)*n;B.column(b,node(x,y),to,m);let above=0;for(let k=s;k>=0;k--){const i=at+k,h=m[min(to+1,(k+1)*per)]-m[k*per];H[i]=h;let f=0;for(const [q,p] of mix[i])f+=p*pores(q,most[i]);const own=(1-f)*(2.67-RHO)*G*h,now=above+own/2;above+=own;u[i]=max(0,u[i]+now-load[i]);load[i]=now;props(i)}
   // Up and out through the ground, which has the pressure of the sea.
   for(let k=0;k<=s;k++){const i=at+k;cap[k]=store[i]*max(H[i],.01)/span;w[k]=u[i];if(k<s)g[k]=1/(max(H[i],.01)/2/Kv[i]+max(H[i+1],.01)/2/Kv[i+1])}line(s+1,cap,g,w,c,d,1/(max(H[at+s],.01)/2/Kv[at+s]));for(let k=0;k<=s;k++)u[at+k]=w[k];
  }
  // Sideways, along the layers that go on.
  const side=(count,step,dist,first)=>{for(let k=0;k<=s;k++){for(let i=0;i<count;i++){const p=(first+i*step)*n+k;cap[i]=store[p]*max(H[p],.01)/span;w[i]=u[p];if(i<count-1){const q=p+step*n,a=H[p],e=H[q];g[i]=a>.05&&e>.05?1/(dist*dist/2/(Kh[p]*a)+dist*dist/2/(Kh[q]*e)):0}}line(count,cap,g,w,c,d,0);for(let i=0;i<count;i++)u[(first+i*step)*n+k]=w[i]}};
  for(let y=0;y<ny;y++)side(nx,1,dx,y*nx);if(ny>1)for(let x=0;x<nx;x++)side(ny,nx,b.dy,x);
  for(let i=0;i<N*n;i++){const top=.95*load[i];if(u[i]>top)u[i]=top;const held=load[i]-u[i];if(held>most[i])most[i]=held}
  const f={to,u:new Float32Array(nx*(s+1)),load:new Float32Array(nx*(s+1))};for(let x=0;x<nx;x++)for(let k=0;k<=s;k++){f.u[x*(s+1)+k]=u[(row*nx+x)*n+k];f.load[x*(s+1)+k]=load[(row*nx+x)*n+k]}frames.push(f);if(s%4===3)yield .1+.9*(s+1)/n;
 }
 return {b,o,per,n,nx,ny,every,row,u:Float32Array.from(u),load:Float32Array.from(load),frames};
}
const frameAt=(p,to)=>p.frames.findLast(f=>f.to<=to)||null;
/* Pressure above normal and load (MPa) at one place of the line after step 'to'. Gives a reader of elevations, highest first. x in nodes of the basin. */
function reader(p,x,to,y=p.row){
 const {b,per,n}=p,f=y===p.row?frameAt(p,to):null,end=f?f.to:b.nt-1,s=f?f.load.length/p.nx:n,v=clip(x/p.every,0,p.nx-1),a=min(p.nx-2,floor(v)),t=v-a,m=new Float64Array(b.nt+1);B.blend(b,x,y,to,m);
 const get=(A,k)=>{if(f)return A[a*s+k]*(1-t)+A[(a+1)*s+k]*t;const o=y*p.nx;return A[(o+a)*n+k]*(1-t)+A[(o+a+1)*n+k]*t},U=f?f.u:p.u,L=f?f.load:p.load,z=[],us=[],ls=[],ground=m[to+1];
 for(let k=s-1;k>=0;k--){const h=m[min(end+1,(k+1)*per)],l=m[k*per];if(h-l<.3)continue;z.push((h+l)/2);us.push(get(U,k));ls.push(get(L,k))}
 let q=0;const lost=e=>{if(!z.length||e>ground)return [0,0];while(q>0&&z[q-1]<e)q--;while(q<z.length-1&&z[q]>e)q++;const i=q;if(e>=z[i]&&i===0){const r=clip((ground-e)/max(.1,ground-z[0]),0,1);return [us[0]*r,ls[0]*r]}if(e<z[i])return [us[i],ls[i]+(z[i]-e)*.0125];const r=(z[i-1]-e)/max(1e-6,z[i-1]-z[i]);return [us[i-1]+(us[i]-us[i-1])*r,ls[i-1]+(ls[i]-ls[i-1])*r]};
 return {ground,base:m[0],sea:b.level[to],at:lost};
}
const loose=new Set(['Shale','Siltstone','Sand','Gas sand','Oil sand','Marl','Slump deposit','Coal'].map(r=>R[r]));
/* The cells of the finished basin with the speed and density of rock that still carries less load: it is as soft as rock at the depth where the grains carry the same. */
function* soften(g,p){
 const {b}=p,to=b.nt-1,values=Float32Array.from(g.values),vsValues=Float32Array.from(g.vsValues),rhoValues=Float32Array.from(g.rhoValues),a=[0,0,0],c=[0,0,0],top=g.top??B.frame(b,to).top,share=new Float32Array(g.nx*g.nz),row=g.ny>>1;
 for(let y=0;y<g.ny;y++){const v=g.ny>1?y/(g.ny-1)*(b.ny-1):0;for(let x=0;x<g.nx;x++){
  const q=reader(p,x/(g.nx-1)*(b.nx-1),to,round(v)),o=(y*g.nx+x)*g.nz;for(let j=0;j<g.nz;j++){const e=top-(j+.5)*g.dz,i=o+j,r=g.rocks[i];if(e>=q.ground||e<q.base||!loose.has(r))continue;const [u,l]=q.at(e);if(!(u>.02*l))continue;const z=q.ground-e,lam=min(.95,u/l);E.rock(r,z,a);E.rock(r,z*(1-lam),c);
   values[i]=max(1460,values[i]*c[0]/a[0]);vsValues[i]=min(vsValues[i]*c[1]/a[1],values[i]/1.4);rhoValues[i]=max(1.3,rhoValues[i]*c[2]/a[2]);if(y===row)share[x*g.nz+j]=1-values[i]/g.values[i]}
  if(x%64===63)yield (y*g.nx+x)/(g.nx*g.ny)}}
 return {...g,values,vsValues,rhoValues,slower:share};
}
/* A well: pressures as the weight of a mud column from sea level that balances them, in g/cm³, and the strings of pipe that the window asks for. */
function well(p,x,to=p.b.nt-1,{margin=.06,step=20}={}){
 const q=reader(p,x,to),sea=max(q.sea,q.ground),rows=[];for(let e=q.ground-step;e>q.base;e-=step){const [u,l]=q.at(e),d=sea-e,water=(d)*RHO*G,normal=max(water,0),pore=normal+u,over=normal+l,depth=q.ground-e,K=.5+.38*(1-exp(-depth/1800)),frac=pore+K*(over-pore);rows.push({depth:d,below:depth,e,u,load:l,normal,pore,frac,over,w:v=>v/(d*G)})}
 // From the bottom up: the mud that holds back the water below must not break the rock above. Where it would, a pipe has to stand.
 const n=rows.length,shoes=[],first=rows.findIndex(r=>r.below>90+.15*(sea-q.ground));let i=n-1;while(first>=0&&i>=first&&shoes.length<9){let mud=0,j=i;for(;j>=first;j--){const need=max(mud,rows[j].w(rows[j].pore)+margin);if(rows[j].w(rows[j].frac)-margin/2<need)break;mud=need}if(j===i){shoes.push({from:rows[first].depth,to:rows[i].depth,mud:rows[i].w(rows[i].pore)+margin/2,tight:true});break}shoes.push({from:j<first?rows[first].depth:rows[j].depth,to:rows[i].depth,mud});i=j}
 return {rows,shoes:shoes.reverse(),sea,ground:q.ground};
}
// The most of the line at the end: pressure, and the share of the load that water carries.
function peak(p){const f=p.frames.at(-1),s=f.u.length/p.nx;let u=0,x=0,lam=0;for(let i=0;i<f.u.length;i++){if(f.load[i]>4&&f.u[i]>u){u=f.u[i];x=floor(i/s)*p.every;lam=f.u[i]/f.load[i]}}return {u,x,lam}}
return {defaults,solve,reader,soften,well,peak,frameAt,pores,line};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=basinPressure;

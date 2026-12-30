// Two-phase flow in the model's own reservoir: brine and one other fluid, with gravity, wells and compressibility.
// Pressure is implicit, saturation is explicit with upstream mobilities. Kept in one function because a worker receives its source text.
function reservoirLibrary(){
 const {max,min,abs,floor,ceil,round,sqrt,exp}=Math,clamp=(v,a,b)=>max(a,min(b,v)),g=9.81,DAY=86400,YEAR=365.25*DAY,mD=9.869e-16;
 // Density kg/m³, viscosity Pa·s, compressibility 1/Pa at reservoir conditions.
 const brine={rho:1030,mu:6e-4,c:4e-10},fluids={'CO₂':{rho:650,mu:5e-5,c:1e-8},Oil:{rho:780,mu:2e-3,c:1.5e-9},Gas:{rho:200,mu:2e-5,c:6e-8}},pore=5e-10;
 const cases={'CO₂ injection':{fluid:'CO₂',inject:'n'},Waterflood:{fluid:'Oil',inject:'w',start:true,produce:true},'Gas production':{fluid:'Gas',start:true,produce:true}};
 const hydro=z=>1.01e5+brine.rho*g*z;
 // m: nx, ny, nz, dx, dy, dz, z0 (depth of the grid top), phi and k (mD) per cell with net share included, water (m of sea above).
 // o: case, years, times, rate (m³/day at reservoir conditions), inject and produce as [ix,iy], contact, kvkh, open, swc, snr.
 function run(m,o,tick=()=>{}){
  const {nx,ny,nz,dx,dy,dz,z0,phi,k}=m,N=nx*ny*nz,plan=cases[o.case],F=fluids[plan.fluid],V=dx*dy*dz,swc=o.swc??.2,snr=plan.inject==='w'?o.snr??.2:0,live=new Uint8Array(N),depth=new Float64Array(N),p=new Float64Array(N),p0=new Float64Array(N),S=new Float64Array(N);
  for(let q=0;q<N;q++){const z=floor(q/(nx*ny));depth[q]=z0+(z+.5)*dz;live[q]=phi[q]>0&&k[q]>0?1:0;p[q]=p0[q]=hydro(depth[q]+m.water);if(plan.start&&live[q]&&depth[q]<o.contact){S[q]=1-swc;p[q]=p0[q]=hydro(o.contact+m.water)-F.rho*g*(o.contact-depth[q]);}}
  // Faces: first cell, second cell, transmissibility and depth difference.
  const A=[],B=[],T=[],Z=[],join=(a,b,area,length,scale,dzz)=>{if(!live[a]||!live[b])return;A.push(a);B.push(b);T.push(scale*mD*area/length*2*k[a]*k[b]/(k[a]+k[b]));Z.push(dzz);};
  for(let z=0,q=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++,q++){if(x<nx-1)join(q,q+1,dy*dz,dx,1,0);if(y<ny-1)join(q,q+nx,dx*dz,dy,1,0);if(z<nz-1)join(q,q+nx*ny,dx*dy,dz,o.kvkh??.1,dz);}
  const M=A.length,edge=[];if(o.open!==false)for(let q=0;q<N;q++){if(!live[q])continue;const x=q%nx,y=floor(q/nx)%ny;let t=0;if(!x||x===nx-1)t+=2*dy*dz/dx;if(ny>1&&(!y||y===ny-1))t+=2*dx*dz/dy;if(t)edge.push([q,t*mD*k[q]]);}
  const krw=s=>clamp((1-s-swc)/(1-swc-snr),0,1)**2,krn=s=>.8*clamp((s-snr)/(1-swc-snr),0,1)**2;
  // Connected rock: each cell knows the pore volume that its sand body reaches.
  const link=Int32Array.from({length:N},(_,q)=>q),root=q=>{while(link[q]!==q)q=link[q]=link[link[q]];return q;};for(let f=0;f<M;f++)link[root(A[f])]=root(B[f]);const reach=new Float64Array(N);let pores=0;for(let q=0;q<N;q++)if(live[q]){reach[root(q)]+=phi[q]*V;pores+=phi[q]*V;}const joined=q=>reach[root(q)]/pores;
  // Wells open the best column within reach. Injected light fluid enters the lower half.
  const well=(at,low)=>{let best=null,score=0;for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const far=((x-at[0])*dx)**2+((y-at[1])*dy)**2;let kh=0;for(let z=0;z<nz;z++){const q=(z*ny+y)*nx+x;if(live[q])kh+=k[q]*joined(q);}const s=kh*exp(-far/(2*max(dx,dy)**2));if(s>score){score=s;best=[x,y];}}if(!best)throw Error('No reservoir rock near a well. Move the well, or check the reservoir choice.');
   let cells=[];for(let z=0;z<nz;z++){const q=(z*ny+best[1])*nx+best[0];if(live[q]&&(!cells.length||joined(q)>.02))cells.push(q);}if(low&&cells.length>1)cells=cells.slice(floor(cells.length/2));const sum=cells.reduce((a,q)=>a+k[q],0);const s0=low===undefined?-1:1,rho=s0>0&&!low?brine.rho:F.rho,most=(s0>0?1.6:.3)*p0[cells[0]];
   return {at:best,cells,stop:cells.map(q=>most+rho*g*(depth[q]-depth[cells[0]])),part:cells.map(q=>k[q]/sum),joined:max(...cells.map(joined)),index:new Float64Array(cells.length),q:new Float64Array(cells.length),skin:Math.log(max(2,.2*sqrt(dx*dx+dy*dy)/.1)),sign:s0,held:false};};
  const inj=plan.inject?well(o.inject,plan.inject==='n'):null,pro=plan.produce?well(o.produce):null,wells=[inj,pro].filter(Boolean);
  const a=new Float64Array(N),d=new Float64Array(N),r=new Float64Array(N),y1=new Float64Array(N),w=new Float64Array(N),Ap=new Float64Array(N),b=new Float64Array(N),off=new Float64Array(M),lw=new Float64Array(M),ln=new Float64Array(M),flow=new Float64Array(M),fn=new Float64Array(M),out=new Float64Array(N),net=new Float64Array(N);
  const mobility=()=>{for(let f=0;f<M;f++){const i=A[f],j=B[f],h=p[i]-p[j],uw=h+brine.rho*g*Z[f]>=0?i:j,un=h+F.rho*g*Z[f]>=0?i:j;lw[f]=krw(S[uw])/brine.mu;ln[f]=krn(S[un])/F.mu;}};
  // Conjugate gradients with a diagonal incomplete factor.
  function solve(){
   d.set(a);for(let f=0;f<M;f++)d[B[f]]-=off[f]**2/max(1e-300,d[A[f]]);
   const pre=(x,out)=>{for(let q=0;q<N;q++)out[q]=x[q];for(let f=0;f<M;f++)out[B[f]]-=off[f]*out[A[f]]/d[A[f]];for(let q=0;q<N;q++)out[q]/=live[q]?d[q]:1;for(let f=M-1;f>=0;f--)out[A[f]]-=off[f]*out[B[f]]/d[A[f]];};
   const times=(x,out)=>{for(let q=0;q<N;q++)out[q]=a[q]*x[q];for(let f=0;f<M;f++){out[A[f]]+=off[f]*x[B[f]];out[B[f]]+=off[f]*x[A[f]];}};
   times(p,Ap);let size=0,rz=0;for(let q=0;q<N;q++){r[q]=live[q]?b[q]-Ap[q]:0;size=max(size,abs(b[q]));}pre(r,y1);for(let q=0;q<N;q++){w[q]=y1[q];rz+=r[q]*y1[q];}
   for(let n=0;n<400&&rz>0;n++){times(w,Ap);let c=0;for(let q=0;q<N;q++)c+=w[q]*Ap[q];const h=rz/c;let worst=0;for(let q=0;q<N;q++){p[q]+=h*w[q];r[q]-=h*Ap[q];worst=max(worst,abs(r[q]/(a[q]||1)));}if(worst<20)break;pre(r,y1);let z=0;for(let q=0;q<N;q++)z+=r[q]*y1[q];const e=z/rz;rz=z;for(let q=0;q<N;q++)w[q]=y1[q]+e*w[q];}
  }
  // Faces have to be in the order of their second cell for the factor.
  const order=[...Array(M).keys()].sort((i,j)=>B[i]-B[j]||A[i]-A[j]);for(const list of [A,B,T,Z]){const c=order.map(i=>list[i]);for(let i=0;i<M;i++)list[i]=c[i];}
  const total=o.years*YEAR,shots=max(1,round(o.times)),steps=shots*max(8,ceil(48/shots)),dt=total/steps,frames=[],log=[];let done={in:0,outn:0,outw:0,edge:0},qi=0,qp=0;
  const inside=()=>{let s=0;for(let q=0;q<N;q++)if(live[q])s+=S[q]*phi[q]*V*(1+F.c*(p[q]-p0[q]));return s;},first=inside();
  const keep=t=>{let top=0;for(let q=0;q<N;q++)if(live[q])top=max(top,p[q]-p0[q]);const low=pro?pro.cells.reduce((s,q,n)=>s+(p[q]-p0[q])*pro.part[n],0):0,fw=pro?pro.cells.reduce((s,q,n)=>{const u=krw(S[q])/brine.mu,v=krn(S[q])/F.mu;return s+pro.part[n]*u/(u+v||1);},0):0;
   frames.push({t:t/YEAR,S:Float32Array.from(S),p:Float32Array.from(p,(v,q)=>live[q]?v-p0[q]:0)});log.push({t:t/YEAR,injected:done.in,oil:done.outn,water:done.outw,left:done.edge,stored:inside(),rise:top,fall:low,cut:fw,qi:qi*DAY,qp:qp*DAY});};
  keep(0);
  for(let n=1;n<=steps;n++){
   mobility();a.fill(0);b.fill(0);for(let q=0;q<N;q++)if(live[q]){const c=phi[q]*V*(pore+(1-S[q])*brine.c+S[q]*F.c)/dt;a[q]=c;b[q]=c*p[q];}else a[q]=1;
   for(let f=0;f<M;f++){const t=T[f]*(lw[f]+ln[f]),h=T[f]*(lw[f]*brine.rho+ln[f]*F.rho)*g*Z[f];a[A[f]]+=t;a[B[f]]+=t;off[f]=-t;b[A[f]]-=h;b[B[f]]+=h;}
   for(const [q,t] of edge){const u=t*(krw(S[q])/brine.mu+krn(S[q])/F.mu);a[q]+=u;b[q]+=u*p0[q];}
   // A well keeps its rate until it reaches its pressure limit, then the limit holds and the rate follows from the solution. Openings that would flow backwards close.
   const before=p.slice(),a0=a.slice(),b0=b.slice();for(const w of wells){w.held=false;w.cells.forEach((q,i)=>{w.index[i]=2*Math.PI*mD*k[q]*dz/w.skin*max(krw(S[q])/brine.mu+krn(S[q])/F.mu,1/brine.mu);w.q[i]=w.sign*o.rate/DAY*w.part[i];});}
   for(let turn=0;turn<8;turn++){
    a.set(a0);b.set(b0);p.set(before);for(const w of wells)w.cells.forEach((q,i)=>{if(w.held){a[q]+=w.index[i];b[q]+=w.index[i]*w.stop[i];}else b[q]+=w.q[i];});solve();let again=false;
    for(const w of wells)if(w.held)w.cells.forEach((q,i)=>{w.q[i]=w.index[i]*(w.stop[i]-p[q]);if(w.sign*w.q[i]<0){w.q[i]=0;if(w.index[i]){w.index[i]=0;again=true;}}});else if(w.cells.reduce((s,q,i)=>s+w.part[i]*w.sign*(p[q]+w.q[i]/w.index[i]-w.stop[i]),0)>0)w.held=again=true;if(!again)break;}
   qi=inj?inj.q.reduce((s,v)=>s+v,0):0;qp=pro?-pro.q.reduce((s,v)=>s+v,0):0;
   // Saturation in small steps, with the total flow of this pressure step.
   for(let f=0;f<M;f++)flow[f]=T[f]*((lw[f]+ln[f])*(p[A[f]]-p[B[f]])+(lw[f]*brine.rho+ln[f]*F.rho)*g*Z[f]);
   // Volumes of the fluid count at the pressure of the start, as in the balance of the cells.
   const same=q=>1+F.c*(p[q]-p0[q]);let left=dt,guard=0;
   while(left>0&&guard++<4000){
    out.fill(0);net.fill(0);let part=0;
    for(let f=0;f<M;f++){const i=A[f],j=B[f],drop=(brine.rho-F.rho)*g*Z[f]*T[f];
     // Phase flow from the total flow and buoyancy, each with its upstream mobility.
     const t=flow[f];let u=krn(S[t>=0?i:j])/F.mu,v=krw(S[t>=0?i:j])/brine.mu;
     if(Z[f]){u=krn(S[t-drop*v>=0?i:j])/F.mu;v=krw(S[t+drop*u>=0?i:j])/brine.mu;u=krn(S[t-drop*v>=0?i:j])/F.mu;}
     const s=u+v,q=s>0?u/s*(t-drop*v):0;fn[f]=q;net[i]-=q;net[j]+=q;const vol=abs(q)+abs(t-q);if(vol){out[i]+=vol;out[j]+=vol;}}
    for(const [q,t] of edge){const v=krw(S[q])/brine.mu,u=krn(S[q])/F.mu,e=t*(u+v)*(p[q]-p0[q]);if(e>0){net[q]-=e*u/(u+v);}out[q]+=abs(e);}
    if(inj)inj.cells.forEach((q,i)=>{if(plan.inject==='n')net[q]+=inj.q[i];out[q]+=inj.q[i];});let wn=0,ww=0;if(pro)pro.cells.forEach((q,i)=>{const v=krw(S[q])/brine.mu,u=krn(S[q])/F.mu,f=u/(u+v||1),x=-pro.q[i];net[q]-=x*f;out[q]+=x;wn+=x*f*same(q);ww+=x*(1-f);});
    let h=left;for(let q=0;q<N;q++)if(out[q]>0)h=min(h,.3*phi[q]*V*(1-swc-snr)/out[q]);const wish=h;h=max(h,dt/3000);h=min(h,left);
    // Where the smallest step is still too long for a cell, no cell gives away or takes in more than it can, so nothing is made or lost.
    if(h>wish*1.0001){const give=new Float64Array(N),take=new Float64Array(N);let wells=net.slice();for(let f=0;f<M;f++){const i=fn[f]>=0?A[f]:B[f],j=fn[f]>=0?B[f]:A[f],v=abs(fn[f]);give[i]+=v;take[j]+=v;wells[i]+=v;wells[j]-=v;}
     for(let q=0;q<N;q++){const c=phi[q]*V;if(give[q]>0)give[q]=min(1,max(0,S[q]*c/h+min(0,wells[q]))/give[q]);if(take[q]>0)take[q]=min(1,max(0,(1-swc-S[q])*c/h-max(0,wells[q]))/take[q]);net[q]=wells[q];}
     for(let f=0;f<M;f++){const i=fn[f]>=0?A[f]:B[f],j=fn[f]>=0?B[f]:A[f],v=abs(fn[f])*min(give[i],take[j]);net[i]-=v;net[j]+=v;}}
    for(const [q,t] of edge){const v=krw(S[q])/brine.mu,u=krn(S[q])/F.mu,e=t*(u+v)*(p[q]-p0[q]);if(e>0)done.edge+=h*e*u/(u+v)*same(q);}
    for(let q=0;q<N;q++)if(live[q]){const c=phi[q]*V;S[q]=clamp(S[q]+h*net[q]/c-S[q]*(F.c+pore)*(p[q]-before[q])*h/dt,0,1-swc);}
    if(inj)done.in+=h*(plan.inject==='n'?inj.cells.reduce((s,q,i)=>s+inj.q[i]*same(q),0):qi);done.outn+=wn*h;done.outw+=ww*h;left-=h;}
   if(n%(steps/shots)===0){keep(n*dt);}tick(n/steps);
  }
  let top=0;for(const f of frames)for(const v of f.p)top=max(top,abs(v));
  return {frames,log,first,fluid:plan.fluid,rho:F.rho,top,inj:inj?.at,pro:pro?.at,joined:wells.length?min(...wells.map(w=>w.joined)):0};
 }
 // Byte runs as text: [count, value] pairs.
 const pack=a=>{let s='',i=0;while(i<a.length){let n=1;while(n<255&&i+n<a.length&&a[i+n]===a[i])n++;s+=String.fromCharCode(n,a[i]);i+=n;}return btoa(s);};
 // One time of a run as the data of a geological event.
 const state=(m,f,top)=>{const s=max(1,top)/127;return {nx:m.nx,ny:m.ny,nz:m.nz,dx:m.dx,dy:m.dy,dz:m.dz,x0:m.x0,y0:m.y0,z0:m.z0,step:s,s:pack(Uint8Array.from(f.S,v=>round(100*v))),p:pack(Uint8Array.from(f.p,v=>clamp(round(v/s),-127,127)+128))};};
 return {cases,fluids,brine,run,state,pack,hydro};
}
const studioReservoir=reservoirLibrary();
// Porosity and permeability on a regular grid, averaged from the model. Cells keep the part of them that is reservoir rock.
studioReservoir.grid=(c,o)=>{
 const flat={...c,geoHistory:JSON.stringify(o.events),importGrid:undefined},m=geologyHistory.model(flat),e=m.e,two=c.ny<2,nx=Math.min(two?120:64,Math.max(8,Math.round(e.L/20))),ny=two?1:Math.min(48,Math.max(4,Math.round(e.W/20))),nz=Math.min(two?30:18,Math.max(4,Math.round((o.base-o.top)/3))),dx=e.L/nx,dy=two?o.width:e.W/ny,dz=(o.base-o.top)/nz,N=nx*ny*nz,phi=new Float64Array(N),k=new Float64Array(N),q={},own=o.rocks!=='Layers',sub=two?[-.33,0,.33]:[-.25,.25];let net=0;
 for(let z=0,i=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++,i++){let a=0,b=0,n=0;for(const u of sub)for(const w of [-.33,0,.33]){geologyHistory.trace(m,(x+.5+u)*dx,two?e.W/2:(y+.5-u)*dy,o.top+(z+.5+w)*dz,q);n++;const f=own?q.phi:o.phi;if(!geologyHistory.pays(q,o))continue;a+=f;b+=10**(12*f-.5)*(own?(1-q.clay)**3:1)*o.perm;}
  if(a/n>.02){phi[i]=a/n;k[i]=Math.min(5000,b/n);net+=a/n*dx*dy*dz;}}
 return {nx,ny,nz,dx,dy,dz,x0:0,y0:0,z0:o.top,phi,k,water:c.water,pore:net};
};
// Depths between which the chosen rock is found.
studioReservoir.span=(c,o)=>{const flat={...c,geoHistory:JSON.stringify(o.events),importGrid:undefined},m=geologyHistory.model(flat),e=m.e,q={};let top=1e9,base=0,crest=1e9;for(let i=0;i<=40;i++)for(let j=0;j<(c.ny>1?9:1);j++)for(let z=2;z<e.H*1.1;z+=e.H/400){geologyHistory.trace(m,e.L*i/40,c.ny>1?e.W*j/8:0,z,q);if(geologyHistory.pays(q,o)){top=Math.min(top,z);base=Math.max(base,z);}}return base>top?[Math.max(0,Math.floor(top-e.H/400)),Math.ceil(base+e.H/400)]:null;};

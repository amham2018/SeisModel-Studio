/* A basin built through time: rivers bring sand and mud, slopes spread them, the basin sinks and the sea moves.
   Transport is diffusion with a high rate on land and a rate that falls with water depth, solved implicitly line by line.
   What is laid down in every step becomes a layer, and its rock follows from water depth, slope and the state of the sea. */
const basinTime=(()=>{
'use strict';
const E=typeof earthModels!=='undefined'?earthModels:require('./earth-models.js'),R=Object.fromEntries(E.rocks.map((n,i)=>[n,i])),{exp,max,min,abs,floor,PI,sin,hypot}=Math,clamp=(v,a,b)=>v<a?a:v>b?b:v;
const defaults={L:40000,W:0,time:5000,steps:220,supply:5,edge:.12,sand:.45,land:-20,deep:700,sag0:20,sag1:90,rise:0,a1:55,p1:1000,a2:20,p2:260,carbonate:0,wander:.6,seed:1};
// Numbers of a run and why they matter: L, W (m), time and periods (kyr), supply (km² per Myr, for every km of coast), sinking (m per Myr), sea level swings (m).
const recipes={
 shelf:{name:'Sand and mud shelf',text:'A river fills a shelf while the sea rises and falls. Clinoforms step out, are cut off and step back.',o:{}},
 ice:{name:'Ice ages',text:'Fast, large swings of the sea. Rivers cut the shelf at every low, and sand reaches the deep basin.',o:{a1:110,p1:700,a2:35,p2:170,time:3500,supply:7,sag1:70}},
 green:{name:'Quiet greenhouse sea',text:'The sea hardly moves. The shelf edge walks steadily into the basin.',o:{a1:12,p1:1800,a2:5,p2:400,time:6000,supply:4.6}},
 drown:{name:'Drowned delta',text:'The sea rises faster than the river can fill. The coast retreats and mud covers the sand.',o:{rise:260,a1:25,p1:900,supply:4.6,sag0:30}},
 reef:{name:'Carbonate platform',text:'Little mud, clear warm water. Limestone keeps up with the sea and builds a steep edge.',o:{supply:.12,edge:.42,sand:.3,carbonate:180,a1:22,p1:900,a2:8,p2:220,deep:500,land:8,sag0:40,sag1:55,time:6000}},
 mixed:{name:'Reefs, then a delta',text:'A platform grows while the river is weak, and is buried when the delta arrives.',o:{supply:2.6,edge:.42,late:.5,carbonate:160,a1:30,p1:1000,deep:500,land:0,sag0:35,sag1:60,time:6000}}
};
const sea=(o,t)=>o.rise*t/o.time+o.a1/2*sin(2*PI*t/o.p1)+o.a2/2*sin(2*PI*t/o.p2+1.3);
// Solves (1 + Σ) z = d along one line of n nodes with conductances g between them.
function line(z,at,step,n,g,c,d){let b=1+g[0];c[0]=-g[0]/b;d[0]=z[at]/b;for(let i=1;i<n;i++){const l=g[i-1],r=i<n-1?g[i]:0;b=1+l+r+l*c[i-1];c[i]=-r/b;d[i]=(z[at+i*step]+l*d[i-1])/b}z[at+(n-1)*step]=d[n-1];for(let i=n-2;i>=0;i--){d[i]-=c[i]*d[i+1];z[at+i*step]=d[i]}}
/* The run. r[k] is the surface after step k above a datum that sinks with the basin, so what survives of a layer is found from later surfaces alone. */
function* grow(options){
 const o={...defaults,...options},nx=o.W?97:321,ny=o.W?max(9,Math.round(96*o.W/o.L)+1):1,dx=o.L/(nx-1),dy=ny>1?o.W/(ny-1):dx,n=nx*ny,nt=o.steps,dt=o.time/nt,subs=o.W?3:6,ds=dt/subs,F=E.fields(o.seed*31+7),G=E.fields(o.seed*17+3);
 const z=new Float64Array(n),sag=new Float64Array(n),r=[],lime=[],depth=[],lows=[],level=[],shore=[],KL=1.6e7,KS=4e4,wave=9,g=new Float64Array(max(nx,ny)),c=new Float64Array(max(nx,ny)),d=new Float64Array(max(nx,ny)),K=new Float64Array(n),q=new Float64Array(ny),hard=new Uint8Array(n),soft=new Float64Array(n);
 const between=(i,j)=>hard[z[i]>z[j]?i:j]?900:Math.sqrt(K[i]*K[j]);
 // The basin at the start: a coastal plain, a slope and a floor, a little uneven.
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const u=x/(nx-1),i=y*nx+x,s=clamp((u-o.edge)/(o.carbonate?.22:.55),0,1);z[i]=-o.land*.1-u*20-(o.deep+o.land)*s*s*(3-2*s)-(o.land>0?0:0)+8*F.n2(u*7,y*dy/9000);if(u<.12)z[i]+=(.12-u)*40;sag[i]=(o.sag0+(o.sag1-o.sag0)*u)/1000}
 const start=Float32Array.from(z);let mean=0,low=0;for(let k=0;k<nt;k++)mean+=sea(o,(k+.5)*dt)/nt;const swing=max(5,(o.a1+o.a2)/2);let brought=0,mouth=.5;
 for(let k=0;k<nt;k++){
  const t=(k+.5)*dt,S=sea(o,t),was=Float64Array.from(z),trend=o.rise*t/o.time;low=clamp((trend-S)/swing,-1,1);
  const flow=o.supply*1e6/1000*(o.late?.05+1.9*clamp((k/nt-o.late)/.08,0,1):1);// m² per kyr
  if(ny>1){mouth=clamp(.5+o.wander*.75*F.n2(k/17,3.3)+o.wander*.35*F.n2(k/3.1,9.1),.06,.94);let s=0;for(let y=0;y<ny;y++)s+=q[y]=.25+3*exp(-(((y/(ny-1)-mouth)/.12)**2));for(let y=0;y<ny;y++)q[y]*=ny/s}else q[0]=1;
  for(let a=0;a<subs;a++){if(o.carbonate)for(let i=0;i<n;i++)if(hard[i]&&z[i]-was[i]>.05)hard[i]=0;
   const Sa=sea(o,k*dt+(a+.5)*ds);for(let i=0;i<n;i++){const w=Sa-z[i];K[i]=w<0?KL:KS+(KL*.25-KS)*exp(-w/wave)}
   for(let y=0;y<ny;y++){const at=y*nx;for(let x=0;x<nx-1;x++)g[x]=between(at+x,at+x+1)*ds/dx/dx;z[at]+=flow*q[y]*ds/dx;line(z,at,1,nx,g,c,d)}brought+=flow*ds*(ny>1?ny:1);
   // Water runs to the sea, so along the coast sediment spreads far less than across it. That lets a river build a lobe.
   if(ny>1)for(let x=0;x<nx;x++){for(let y=0;y<ny-1;y++)g[y]=.04*between(y*nx+x,(y+1)*nx+x)*ds/dy/dy;line(z,x,nx,ny,g,c,d)}
  }
  const f=new Float32Array(n),w=new Float32Array(n),top=new Float32Array(n);let coast=0,made=0;
  // Only loose sediment can be washed away; what the transport took too much is taken off the new deposits, so no volume is made.
  let lack=0,laid=0;for(let i=0;i<n;i++){const v=z[i]-was[i];if(v<0)lack+=max(0,-v-soft[i]-.004*dt);else laid+=v}const share=laid>lack?1-lack/laid:0;
  for(let i=0;i<n;i++){
   let mud=z[i]-was[i];
   if(mud<0){mud=-min(-mud,soft[i]+.004*dt);z[i]=was[i]+mud;soft[i]=max(0,soft[i]+mud)}else{mud*=share;z[i]=was[i]+mud;soft[i]+=mud}
   const deep=S-z[i],rate=mud/dt*1000;let up=0;w[i]=deep;
   // Limestone grows in shallow clear water, and a thin rain of mud falls everywhere else.
   if(o.carbonate&&deep>.5&&deep<75){up=min(deep*.8,o.carbonate*exp(-max(0,rate)/60)*Math.tanh(2.2*exp(-deep/22))*dt/1000);z[i]+=up;made+=up}
   if(deep>20){const rain=6*dt/1000;z[i]+=rain;made+=rain;if(o.carbonate)up+=rain*.6}
   f[i]=up/(up+max(0,mud)+1e-3);if(up>max(0,mud)&&deep<75){soft[i]=0;hard[i]=1}else if(soft[i]>.3)hard[i]=0;top[i]=z[i]+sag[i]*k*dt;if(deep<=0)coast=max(coast,i%nx*dx);z[i]-=sag[i]*dt;
  }
  r.push(top);lime.push(f);lows.push(low);depth.push(w);level.push(S);shore.push(coast);brought+=made*dx/(ny>1?1:1);if(k%4===3)yield (k+1)/nt;
 }
 // Datum: the elevation of the surface k steps after the start is r[k] − sinking × time.
 return {o,nx,ny,dx,dy,nt,dt,start,sag,r,lime,lows,depth,noise:E.fields(o.seed*31+7),fine:E.fields(o.seed*17+3),level,shore,brought};
}
// The rock of layer k at a place X, Y (m), from water depth, seaward slope and the share of limestone.
function facies(b,k,X,Y,deep,slope,lime,up=0){
 const {o}=b,low=b.lows[k],here=b.noise.n3(X/1500,Y/1500,k*1.7+up/16),fine=b.fine.n3(X/700,Y/700,k*2.3+up/9);
 if(lime>.5)return deep>30?R.Marl:slope>.008&&deep<22||deep<7&&fine>.25?R.Reef:R.Limestone;
 if(deep<=0)return here<-.62+1.1*o.sand?R.Sand:deep>-2.5&&fine>.55?R.Coal:fine>.1?R.Siltstone:R.Shale;
 if(deep<11)return fine<-.55+2.2*o.sand?R.Sand:R.Siltstone;
 if(deep<32)return fine<-.95+1.1*o.sand?R.Sand:R.Siltstone;
 if(deep<95)return fine>.35?R.Siltstone:R.Shale;
 if(slope>.012)return low>.35&&here>.5?R['Slump deposit']:fine>.6?R.Siltstone:R.Shale;
 return low>-.1&&here<-.75+1.3*o.sand*(1+low)?R.Sand:fine>.45?R.Siltstone:lime>.25?R.Marl:R.Shale;
}
// Water depth, slope and limestone of layer k at x, y in nodes.
function setting(b,k,x,y){const i=clamp(floor(x),0,b.nx-2),j=b.ny>1?clamp(floor(y),0,b.ny-2):0,p=x-i,q=b.ny>1?y-j:0,v=(a,s=0)=>{const g=(r)=>{const o=r*b.nx+clamp(i+s,0,b.nx-2);return a[o]*(1-p)+a[o+1]*p};return q?g(j)*(1-q)+g(j+1)*q:g(j)},D=b.depth[k];return [v(D),(v(D,3)-v(D,-3))/(6*b.dx),v(b.lime[k])]}
const rockOf=(b,k,x,y)=>facies(b,k,x*b.dx,y*b.dy,...setting(b,k,x,y));
/* Tops of the layers at one place as they stand after step 'to', in metres above the first sea level. m needs nt + 1 places; m[0] is the base. */
function column(b,i,to,m){const down=b.sag[i]*(to)*b.dt;let least=b.r[to][i];for(let k=to;k>=0;k--){least=min(least,b.r[k][i]);m[k+1]=least-down}m[0]=min(b.start[i],least)-down;return m}
// The same between nodes: x and y in nodes.
function blend(b,x,y,to,m,u){const i=clamp(floor(x),0,b.nx-2),j=b.ny>1?clamp(floor(y),0,b.ny-2):0,p=clamp(x-i,0,1),q=b.ny>1?clamp(y-j,0,1):0,at=(a,i0)=>a[i0]*(1-p)+a[i0+1]*p,v=a=>q?at(a,j*b.nx+i)*(1-q)+at(a,(j+1)*b.nx+i)*q:at(a,j*b.nx+i),down=v(b.sag)*to*b.dt;let least=v(b.r[to]);for(let k=to;k>=0;k--){least=min(least,v(b.r[k]));m[k+1]=least-down}m[0]=min(v(b.start),least)-down;return m}
/* One column of the section after step 'to': the rock of every cell and its layer (-1 water, -2 dry land above the ground, -3 older rock). */
function fill(b,u,v,to,top,dz,nz,m,rock,layer){
 const S=b.level[to],X=u*b.dx,Y=v*b.dy,ground=blend(b,u,v,to,m)[to+1];let k=to+1,held=-1,s=null,sink=0,own=0,thick=0;
 for(let j=0;j<nz;j++){const e=top-(j+.5)*dz;
  if(e>ground){rock[j]=e<S?R.Water:R['Weathered layer'];layer[j]=e<S?-1:-2;continue}
  if(e<=m[0]){const w=m[0]-e;rock[j]=w<55?R.Shale:w<120?R.Sand:w<210?R.Marl:w<300?R.Limestone:R.Basement;layer[j]=-3;continue}
  while(k>1&&e<m[k-1])k--;const l=k-1;
  if(l!==held){held=l;s=setting(b,l,u,v);thick=m[k]-m[k-1];s[1]=max(s[1],thick/900);if(thick<7)own=facies(b,l,X,Y,...s);else{const i=min(b.nx-2,floor(u)),q=b.ny>1?min(b.ny-1,Math.round(v))*b.nx:0;sink=(b.sag[q+i]+(b.sag[q+i+1]-b.sag[q+i])*(u-i))*(to-l)*b.dt}}
  // A thick layer passes through several depths of water while it is laid down.
  rock[j]=thick<7?own:facies(b,l,X,Y,s[2]>.5?s[0]:b.level[l]-e-sink,s[1],s[2],e-m[k-1]);layer[j]=l;
 }
 return ground;
}
// Highest and lowest point after step 'to', in metres above the first sea level.
function frame(b,to){const m=new Float64Array(b.nt+1);let top=b.level[to],base=0;for(let i=0;i<b.nx*b.ny;i++){column(b,i,to,m);top=max(top,m[to+1]);base=min(base,m[0])}return {top,base}}
/* The earth as cells, ready for waves. Below the sediment lie older beds and basement. */
function* earth(b,{nx=0,dz=0}={}){
 const {o}=b,flat=b.ny<2;nx=nx||(flat?801:129);const ny=flat?1:max(17,Math.round((nx-1)*o.W/o.L)+1),dx=o.L/(nx-1),dy=flat?dx:o.W/(ny-1),to=b.nt-1,m=new Float64Array(b.nt+1),F=E.fields(o.seed*7+1),O=[0,0,0],{top,base}=frame(b,to),H=top-base+520;
 dz=dz||(flat?max(4,Math.ceil(H/420)):max(8,Math.ceil(H/190)));const nz=Math.ceil(H/dz)+1,n=nx*ny*nz,values=new Float32Array(n),vsValues=new Float32Array(n),rhoValues=new Float32Array(n),rocks=new Uint8Array(n),layer=new Int16Array(nz),beds=Float32Array.from({length:b.nt},(_,k)=>.055*F.n2(k*1.37,.5)+.03*F.n2(k*.21,8.5));
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
  const at=(y*nx+x)*nz,X=x*dx,Y=y*dy,ground=fill(b,x/(nx-1)*(b.nx-1),flat?0:y/(ny-1)*(b.ny-1),to,top,dz,nz,m,rocks.subarray(at,at+nz),layer);
  for(let j=0;j<nz;j++){const i=at+j,rock=rocks[i],l=layer[j];if(l===-1){values[i]=1500;rhoValues[i]=1.03;continue}
   const extra=l>=0?beds[l]+.02*F.n3(X/2600,Y/2600,l*1.9):l===-3?.012*F.n2(X/1800,j/3):0;E.rock(rock,max(0,ground-top+(j+.5)*dz),O);values[i]=max(1460,O[0]*(1+extra));vsValues[i]=min(O[1]*(1+1.2*extra),values[i]/1.5);rhoValues[i]=max(1.3,O[2]*(1+.35*extra))}
  if(x%32===31)yield (y*nx+x+1)/(nx*ny);
 }
 return {nx,ny,nz,dx,dy,dz,values,vsValues,rhoValues,rocks,rho:2.2};
}
return {defaults,recipes,sea,grow,column,blend,rockOf,fill,frame,earth};
})();
if(typeof module!=='undefined')module.exports=basinTime;

// Detailed earth models, built as grids: rock properties follow lithology and burial, so salt can
// overhang, thrusts can repeat beds and channels can cut older rock. Lengths are in metres.
// make(id) returns one column-major grid of Vp, Vs, density and rock type. Pure code without page access.
function earthModelLibrary(){
'use strict';
const {exp,max,min,abs,floor,sqrt,sin,cos,PI}=Math,clamp=(x,a,b)=>x<a?a:x>b?b:x,bump=(x,c,w)=>exp(-(((x-c)/w)**2)),smooth=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const rocks=['Water','Shale','Sand','Gas sand','Oil sand','Limestone','Chalk','Marl','Dolomite','Anhydrite','Salt','Coal','Basalt','Intrusion','Basement','Slump deposit','Hydrate-bearing sediment','Gas cloud','Volcanic ash','Reef','Oceanic crust','Weathered layer','Siltstone','Unnamed rock','CO2 sand','Glacial till','Peat','Karst limestone','Granite','Slate','Massive sulphide','Brine cavern','Dune sand','Frozen ground','Mud breccia','Impact breccia','Impact melt'];
const R=Object.fromEntries(rocks.map((n,i)=>[n,i]));
// Vp (m/s), Vs (m/s) and density (g/cm3) from rock type and burial below the surface or seabed.
const down=(d,a,b,s)=>a+(b-a)*(1-exp(-d/s)),mud=v=>max(300,.862*v-1172),snd=v=>max(330,.804*v-856);
function rock(k,d,o){
 let v,s,r;switch(k){
 case R.Water:v=1500;s=0;r=1.03;break;
 case R.Shale:v=down(d,1540,4450,3900);s=mud(v);r=down(d,1.78,2.6,1900);break;
 case R.Siltstone:v=down(d,1580,4700,3700);s=mud(v)*1.04;r=down(d,1.84,2.61,1900);break;
 case R.Sand:v=down(d,1650,5000,3500);s=snd(v);r=down(d,1.9,2.52,2500);break;
 case R['Gas sand']:v=down(d,1650,5000,3500);s=snd(v)*1.04;v*=.72+.18*min(1,d/4500);r=down(d,1.9,2.52,2500)-.2;break;
 case R['Oil sand']:v=down(d,1650,5000,3500);s=snd(v)*1.01;v*=.93;r=down(d,1.9,2.52,2500)-.05;break;
 case R.Limestone:v=down(d,3000,6050,2300);s=v/1.87;r=down(d,2.3,2.7,2200);break;
 case R.Chalk:v=down(d,2250,5100,2300);s=v/1.92;r=down(d,2.05,2.62,2200);break;
 case R.Marl:v=down(d,2050,4800,3000);s=v/2.02;r=down(d,2.05,2.6,2100);break;
 case R.Dolomite:v=down(d,3700,6500,2300);s=v/1.82;r=down(d,2.5,2.82,2200);break;
 case R.Reef:v=down(d,2850,5700,2400);s=v/1.85;r=down(d,2.2,2.62,2200);break;
 case R.Anhydrite:v=5950;s=3300;r=2.94;break;
 case R.Salt:v=4490;s=2590;r=2.16;break;
 case R.Coal:v=2350;s=1080;r=1.42;break;
 case R.Basalt:v=down(d,4300,5900,1800);s=v/1.84;r=2.74;break;
 case R['Volcanic ash']:v=down(d,2500,4100,1800);s=v/1.95;r=2.24;break;
 case R.Intrusion:v=6050;s=3400;r=2.9;break;
 case R.Basement:v=5800;s=3380;r=2.71;break;
 case R['Oceanic crust']:v=down(d,5000,6700,3000);s=v/1.8;r=2.86;break;
 case R['Slump deposit']:v=down(d,1680,4550,3500);s=mud(v)*1.05;r=down(d,1.9,2.58,1700);break;
 case R['Hydrate-bearing sediment']:v=down(d,1540,4450,3900)+290;s=max(330,mud(v)*1.25);r=down(d,1.78,2.6,1900);break;
 case R['Gas cloud']:v=down(d,1540,4450,3900)*.84;s=mud(v/.84);r=down(d,1.78,2.6,1900)-.08;break;
 case R['CO2 sand']:v=down(d,1650,5000,3500);s=snd(v)*1.03;v*=.7+.16*min(1,d/3500);r=down(d,1.9,2.52,2500)-.11;break;
 case R['Glacial till']:v=down(d,1830,4300,2600);s=max(420,.72*v-900);r=down(d,2.12,2.5,2600);break;
 case R.Peat:v=1470;s=280;r=1.32;break;
 case R['Karst limestone']:v=down(d,3000,6050,2300)*.84;s=v/1.95;r=down(d,2.3,2.7,2200)-.13;break;
 case R.Granite:v=down(d,5300,6050,1500);s=v/1.72;r=2.65;break;
 case R.Slate:v=down(d,4700,5700,2000);s=v/1.78;r=2.74;break;
 case R['Massive sulphide']:v=5750;s=3300;r=4.15;break;
 case R['Brine cavern']:v=1800;s=280;r=1.3;break;
 case R['Dune sand']:v=down(d,520,1250,130);s=.55*v;r=1.58+.0008*min(200,d);break;
 case R['Frozen ground']:v=down(d,3350,3900,500);s=v/1.86;r=2.02;break;
 case R['Mud breccia']:v=down(d,1530,3300,4200);s=mud(v)*.95;r=down(d,1.78,2.42,2400);break;
 case R['Impact breccia']:v=down(d,2500,5100,2300);s=v/1.88;r=down(d,2.12,2.56,2200);break;
 case R['Impact melt']:v=5600;s=3050;r=2.67;break;
 default:v=900+.9*d;s=v*.42;r=1.75;}
 o[0]=v;o[1]=s;o[2]=r;return o;
}
// What the generator knows about a point besides its rock: the bed it lies in and the side of every fault. Recorded for labels only.
const mark={on:false,q:NaN,B:null,list:[],sides:null,side(f,hanging,slip){if(!this.on||slip<3)return;let i=this.list.indexOf(f);if(i<0)i=this.list.push(f)-1;this.sides[i]=hanging?1:-1}};
const stream=seed=>{let a=(seed*2654435761)>>>0;return ()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
// Smooth random fields: gradient-free value noise on a lattice, one table per model.
function fields(seed){
 const r=stream(seed+77),T=new Float32Array(4096),P=new Uint16Array(8192);for(let i=0;i<4096;i++){T[i]=2*r()-1;P[i]=i}for(let i=4095;i>0;i--){const j=floor(r()*(i+1)),q=P[i];P[i]=P[j];P[j]=q}P.copyWithin(4096,0,4096);
 const s=t=>t*t*t*(t*(6*t-15)+10),at=(i,j,k)=>T[P[P[P[i&4095]+(j&4095)&4095]+(k&4095)&4095]];
 const n3=(x,y,z)=>{const i=floor(x),j=floor(y),k=floor(z),u=s(x-i),v=s(y-j),w=s(z-k),a=at(i,j,k),b=at(i+1,j,k),c=at(i,j+1,k),d=at(i+1,j+1,k),e=at(i,j,k+1),f=at(i+1,j,k+1),g=at(i,j+1,k+1),h=at(i+1,j+1,k+1),p=a+u*(b-a),q=c+u*(d-c),m=e+u*(f-e),o=g+u*(h-g),A=p+v*(q-p);return A+w*(m+v*(o-m)-A)};
 const n2=(x,z)=>{const i=floor(x),k=floor(z),u=s(x-i),w=s(z-k),a=at(i,0,k),b=at(i+1,0,k),e=at(i,0,k+1),f=at(i+1,0,k+1),p=a+u*(b-a);return p+w*(e+u*(f-e)-p)};
 return {n2,n3,f2:(x,z)=>n2(x,z)+.5*n2(2*x+31.7,2*z+9.2)+.25*n2(4*x+5.1,4*z+71.3)};
}
// Beds: packages from young to old, [thickness, bed thickness, rocks with weights]. Every bed keeps its rock and its own small contrast.
function strata(packages,r,net){
 const top=[0],kind=[],jv=[],jr=[],pack=[];let z=0,last=-1;
 packages.forEach(([H,h,mix],p)=>{const end=z+H,e=mix.map(([k,w])=>[k,['Sand','Gas sand','Oil sand'].includes(k)?w*net:w]),sum=e.reduce((a,q)=>a+q[1],0);while(z<end-1){let t=h*(.35+1.5*r()*r()+.45*r());if(z+t>end-h*.3)t=end-z;let u,k,go=0;do{u=r()*sum;k=0;while((u-=e[k][1])>0&&k<e.length-1)k++;}while(R[e[k][0]]===last&&++go<2);last=R[e[k][0]];z+=t;top.push(z);kind.push(last);jv.push((r()-.5)*(last===R.Shale||last===R.Siltstone?.075:.06));jr.push((r()-.5)*.035);pack.push(p)}});
 const lut=new Uint16Array(Math.ceil(z)+2);for(let i=0,b=0;i<lut.length;i++){while(b<kind.length-1&&top[b+1]<=i)b++;lut[i]=b}
 return {H:z,top,kind,jv,jr,pack,names:packages.map(p=>[...p[2]].sort((a,b)=>b[1]-a[1])[0][0]),at(q){if(mark.on){mark.q=q;mark.B=this}if(q<=0)return 0;if(q>=z)return kind.length-1;let b=lut[floor(q)];while(b<kind.length-1&&top[b+1]<=q)b++;return b},base:p=>{let t=0;for(let i=0;i<=p&&i<packages.length;i++)t+=packages[i][0];return t}};
}
// Normal, listric and reverse faults, youngest first. A point in the hanging wall is carried back to where it was before the slip.
// x: position at depth z0. run: horizontal metres per metre down. flat: depth where a listric fault becomes flat. slip grows below tip over grow.
function unfault(list,p,y){
 for(const f of list){const z=p.z,z0=f.z0||0;if(z<z0&&!f.up)continue;const w=f.y===undefined?1:1-smooth(abs(y-f.y),f.ly*.45,f.ly);if(w<=0)continue;const q=z-z0,plane=f.x+(f.bend||0)*sin(y/2300+f.x)+(f.flat?f.run*f.flat*Math.asin(min(.999,max(0,q)/f.flat))*.9:f.run*q),side=(p.x-plane)*(f.run>0?1:-1);if(mark.on)mark.side(f,side>0,f.slip*w*(f.grow?clamp((q-(f.tip||0))/max(f.grow,1.7*f.slip),0,1):1));if(side<=0)continue;
  const s=f.slip*w*(f.grow?clamp((q-(f.tip||0))/max(f.grow,1.7*f.slip),0,1):1)*(f.reach?exp(-side/f.reach):1);p.z-=s;p.x-=s*f.run*(f.heave??.6);}
}
// A meandering channel belt: distance of a point from its centre line, in half widths.
const belt=(x,y,c)=>(x-c.x-c.amp*sin(y/c.wave+c.ph)-.35*c.amp*sin(y/(.43*c.wave)+2*c.ph))/c.half;
const L=12000,W=9000,mid=W/2;
const spread=(r,n,a,b)=>Array.from({length:n},(_,i)=>a+(b-a)*(i+.25+.5*r())/n);

/* A basin built through time: rivers bring sand and mud, slopes spread them, the basin sinks and the sea moves.
   Transport is diffusion with a high rate on land and a rate that falls with water depth, solved implicitly line by line.
   What is laid down in every step becomes a layer, and its rock follows from water depth, slope and the state of the sea. */
const basin=(()=>{
const E={fields,rocks,rock},{hypot}=Math;
const defaults={L:40000,W:0,time:5000,steps:220,supply:5,edge:.12,sand:.45,land:-20,deep:700,sag0:20,sag1:90,rise:0,a1:55,p1:1000,a2:20,p2:260,carbonate:0,wander:.6,salt:0,flow:1,seed:1};
// Numbers of a run and why they matter: L, W (m), time and periods (kyr), supply (km² per Myr, for every km of coast), sinking (m per Myr), sea level swings (m).
const recipes={
 shelf:{name:'Sand and mud shelf',text:'A river fills a shelf while the sea rises and falls. Clinoforms step out, are cut off and step back.',o:{}},
 ice:{name:'Ice ages',text:'Fast, large swings of the sea. Rivers cut the shelf at every low, and sand reaches the deep basin.',o:{a1:110,p1:700,a2:35,p2:170,time:3500,supply:7,sag1:70}},
 green:{name:'Quiet greenhouse sea',text:'The sea hardly moves. The shelf edge walks steadily into the basin.',o:{a1:12,p1:1800,a2:5,p2:400,time:6000,supply:4.6}},
 drown:{name:'Drowned delta',text:'The sea rises faster than the river can fill. The coast retreats and mud covers the sand.',o:{rise:260,a1:25,p1:900,supply:4.6,sag0:30}},
 reef:{name:'Carbonate platform',text:'Little mud, clear warm water. Limestone keeps up with the sea and builds a steep edge.',o:{supply:.12,edge:.42,sand:.3,carbonate:180,a1:22,p1:900,a2:8,p2:220,deep:500,land:8,sag0:40,sag1:55,time:6000}},
 mixed:{name:'Reefs, then a delta',text:'A platform grows while the river is weak, and is buried when the delta arrives.',o:{supply:2.6,edge:.42,late:.5,carbonate:160,a1:30,p1:1000,deep:500,land:0,sag0:35,sag1:60,time:6000}},
 salt:{name:'Minibasins on moving salt',text:'Sediment presses on a thick layer of salt. The salt flows from under it and rises beside it, so minibasins sink and walls and stocks of salt grow between them.',o:{salt:1100,flow:1,supply:6,time:7000,deep:900,edge:.05,sag0:30,sag1:60,a1:45,p1:1100,a2:15,p2:300,sand:.4}},
 oil:{name:'Oil and gas beside salt',text:'Forty-five million years of burial. A source rock near the base gets hot enough for oil and gas, which rise along the sands and collect above and beside the salt.',o:{L:60000,time:45000,supply:6,edge:.06,sand:.3,land:-10,deep:1300,sag0:20,sag1:80,a1:30,p1:14000,a2:30,p2:1600,rise:150,salt:1300,flow:.15,seed:41},charge:{toc:6,thick:150,seal:1.4}},
 rapid:{name:'Fast delta on soft mud',text:'A great river buries mud faster than its water can leave. Pressure builds up below, and the rock stays soft and slow.',o:{time:5000,deep:1500,supply:22,sag0:200,sag1:650,sand:.28,rise:100,a1:70,p1:900,a2:25,p2:260}}
};
const sea=(o,t)=>o.rise*t/o.time+o.a1/2*sin(2*PI*t/o.p1)+o.a2/2*sin(2*PI*t/o.p2+1.3);
// Solves (1 + Σ) z = d along one line of n nodes with conductances g between them.
function line(z,at,step,n,g,c,d){let b=1+g[0];c[0]=-g[0]/b;d[0]=z[at]/b;for(let i=1;i<n;i++){const l=g[i-1],r=i<n-1?g[i]:0;b=1+l+r+l*c[i-1];c[i]=-r/b;d[i]=(z[at+i*step]+l*d[i-1])/b}z[at+(n-1)*step]=d[n-1];for(let i=n-2;i>=0;i--){d[i]-=c[i]*d[i+1];z[at+i*step]=d[i]}}
/* The run. r[k] is the surface after step k above a datum that sinks with the basin, so what survives of a layer is found from later surfaces alone. */
function* grow(options){
 const o={...defaults,...options},nx=o.nodes||(o.W?97:321),ny=o.W?max(9,Math.round((nx-1)*o.W/o.L)+1):1,dx=o.L/(nx-1),dy=ny>1?o.W/(ny-1):dx,n=nx*ny,nt=o.steps,dt=o.time/nt,subs=o.W?3:6,ds=dt/subs,F=E.fields(o.seed*31+7),G=E.fields(o.seed*17+3);
 const z=new Float64Array(n),sag=new Float64Array(n),r=[],lime=[],depth=[],lows=[],level=[],shore=[],rivers=[],KL=1.6e7,KS=4e4,wave=9,g=new Float64Array(max(nx,ny)),c=new Float64Array(max(nx,ny)),d=new Float64Array(max(nx,ny)),K=new Float64Array(n),q=new Float64Array(ny),hard=new Uint8Array(n),soft=new Float64Array(n);
 const between=(i,j)=>hard[z[i]>z[j]?i:j]?900:Math.sqrt(K[i]*K[j]);
 // The basin at the start: a coastal plain, a slope and a floor, a little uneven.
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const u=x/(nx-1),i=y*nx+x,s=clamp((u-o.edge)/(o.carbonate?.22:.55),0,1);z[i]=-o.land*.1-u*20-(o.deep+o.land)*s*s*(3-2*s)-(o.land>0?0:0)+8*F.n2(u*7,y*dy/9000);if(u<.12)z[i]+=(.12-u)*40;sag[i]=(o.sag0+(o.sag1-o.sag0)*u)/1000}
 const start=Float32Array.from(z),down=new Float64Array(n),fall=[],salts=[],H=new Float64Array(n),roof=Float64Array.from(z),head=new Float64Array(n),old=new Float64Array(n);
 if(o.salt)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const u=x/(nx-1),i=y*nx+x;H[i]=o.salt*smooth(u,.03,.2)*(1-.75*smooth(u,.9,1))*(1+.13*F.n2(u*12,y*dy/3300)+.06*G.n2(u*29,y*dy/1500))}
 const under=Float32Array.from(start,(v,i)=>v-H[i]);
 /* Salt is a thick liquid between two walls: it moves from where the load is high to where it is low, with the cube of its thickness.
    Units: densities in t/m³, viscosity 5·10¹⁸ Pa s for flow 1, time in kyr. */
 const creep=(S,span)=>{const parts=4,step=span/parts,E0=1.6,M=9.81*1000*E0/(12*5e18)*3.156e10*o.flow;
  for(let a=0;a<parts;a++){for(let i=0;i<n;i++){const T=z[i]-roof[i];head[i]=old[i]=(2.16*roof[i]+(1.95+.55*(1-exp(-T/1400)))*T+1.03*max(0,S-z[i]))/E0}
   const rate=(i,j)=>{const h=H[head[i]>head[j]?i:j];return M*h*h*h*step};
   for(let y=0;y<ny;y++){const at=y*nx;for(let x=0;x<nx-1;x++)g[x]=rate(at+x,at+x+1)/dx/dx;line(head,at,1,nx,g,c,d)}
   if(ny>1)for(let x=0;x<nx;x++){for(let y=0;y<ny-1;y++)g[y]=rate(y*nx+x,(y+1)*nx+x)/dy/dy;line(head,x,nx,ny,g,c,d)}
   // The cover is stiff: it bends over a length that grows with its thickness, so it moves in wide pieces and breaks only where it is thin.
   for(let i=0;i<n;i++)head[i]-=old[i];const bend=(i,j,s)=>((200+.8*min(z[i]-roof[i],z[j]-roof[j]))/s)**2;
   for(let y=0;y<ny;y++){const at=y*nx;for(let x=0;x<nx-1;x++)g[x]=bend(at+x,at+x+1,dx);line(head,at,1,nx,g,c,d)}
   if(ny>1)for(let x=0;x<nx;x++){for(let y=0;y<ny-1;y++)g[y]=bend(y*nx+x,(y+1)*nx+x,dy);line(head,x,nx,ny,g,c,d)}
   let lack=0,won=0;for(let i=0;i<n;i++){const v=head[i];if(v<0)lack+=max(0,-v-max(0,H[i]-4));else won+=v}const share=won>lack?1-lack/won:0;
   for(let i=0;i<n;i++){let v=head[i];v=v<0?-min(-v,max(0,H[i]-4)):v*share;H[i]+=v;roof[i]+=v;z[i]+=v;down[i]-=v}}};
 let mean=0,low=0;for(let k=0;k<nt;k++)mean+=sea(o,(k+.5)*dt)/nt;const swing=max(5,(o.a1+o.a2)/2);let brought=0,mouth=.5;
 for(let k=0;k<nt;k++){
  const t=(k+.5)*dt,S=sea(o,t),was=Float64Array.from(z),trend=o.rise*t/o.time;low=clamp((trend-S)/swing,-1,1);
  const flow=o.supply*1e6/1000*(o.late?.05+1.9*clamp((k/nt-o.late)/.08,0,1):1);// m² per kyr
  if(ny>1){mouth=clamp(.5+o.wander*.75*F.n2(k/17,3.3)+o.wander*.35*F.n2(k/3.1,9.1),.06,.94);let s=0;for(let y=0;y<ny;y++)s+=q[y]=.25+3*exp(-(((y/(ny-1)-mouth)/.12)**2));for(let y=0;y<ny;y++)q[y]*=ny/s}else q[0]=1;
  for(let a=0;a<subs;a++){if(o.carbonate)for(let i=0;i<n;i++)if(hard[i]&&z[i]-was[i]>.05)hard[i]=0;
   const Sa=sea(o,k*dt+(a+.5)*ds);for(let i=0;i<n;i++){const w=Sa-z[i];K[i]=w<0?KL:KS+(KL*.25-KS)*exp(-w/wave)}
   for(let y=0;y<ny;y++){const at=y*nx;for(let x=0;x<nx-1;x++)g[x]=between(at+x,at+x+1)*ds/dx/dx;z[at]+=flow*q[y]*ds/dx;line(z,at,1,nx,g,c,d)}brought+=flow*ds*(ny>1?ny:1);
   // When the basin is full, the river carries the rest out to sea.
   for(let y=0;y<ny;y++){const i=y*nx+nx-1,v=z[i]-Sa;if(v>0){z[i]=Sa;brought-=v*dx}}
   // Water runs to the sea, so along the coast sediment spreads far less than across it. That lets a river build a lobe.
   if(ny>1)for(let x=0;x<nx;x++){for(let y=0;y<ny-1;y++)g[y]=.04*between(y*nx+x,(y+1)*nx+x)*ds/dy/dy;line(z,x,nx,ny,g,c,d)}
  }
  const f=new Float32Array(n),w=new Float32Array(n),top=new Float32Array(n);let coast=0,made=0;
  // Only loose sediment can be washed away; what the transport took too much is taken off the new deposits, so no volume is made.
  const worn=i=>!o.salt||H[i]<=20?.004:was[i]>S+40?6:.6;let lack=0,laid=0;for(let i=0;i<n;i++){const v=z[i]-was[i];if(v<0)lack+=max(0,-v-soft[i]-worn(i)*dt);else laid+=v}const share=laid>lack?1-lack/laid:0;
  for(let i=0;i<n;i++){
   let mud=z[i]-was[i];
   if(mud<0){mud=-min(-mud,soft[i]+worn(i)*dt);z[i]=was[i]+mud;soft[i]=max(0,soft[i]+mud)}else{mud*=share;z[i]=was[i]+mud;soft[i]+=mud}
   const deep=S-z[i],rate=mud/dt*1000;let up=0;w[i]=deep;
   // Limestone grows in shallow clear water, and a thin rain of mud falls everywhere else.
   if(o.carbonate&&deep>.5&&deep<75){up=min(deep*.8,o.carbonate*exp(-max(0,rate)/60)*Math.tanh(2.2*exp(-deep/22))*dt/1000);z[i]+=up;made+=up}
   if(deep>20){const rain=6*dt/1000;z[i]+=rain;made+=rain;if(o.carbonate)up+=rain*.6}
   f[i]=up/(up+max(0,mud)+1e-3);if(up>max(0,mud)&&deep<75){soft[i]=0;hard[i]=1}else if(soft[i]>.3)hard[i]=0;top[i]=z[i]+down[i];if(deep<=0)coast=max(coast,i%nx*dx);if(z[i]<roof[i]){H[i]=max(0,H[i]-roof[i]+z[i]);roof[i]=z[i]}
  }
  fall.push(Float32Array.from(down));if(o.salt){salts.push(Float32Array.from(H));creep(S,dt)}for(let i=0;i<n;i++){const v=sag[i]*dt;z[i]-=v;roof[i]-=v;down[i]+=v}
  r.push(top);lime.push(f);lows.push(low);depth.push(w);level.push(S);shore.push(coast);rivers.push(mouth);brought+=made*dx/(ny>1?1:1);if(k%4===3)yield (k+1)/nt;
 }
 // Datum: the elevation of a surface after step k is r[k] − fall[k]. The fall is the sinking and what the salt below lost.
 return {o,nx,ny,dx,dy,nt,dt,start,sag,under,fall,salts,r,lime,lows,depth,noise:E.fields(o.seed*31+7),fine:E.fields(o.seed*17+3),level,shore,rivers,brought};
}
// The rock of layer k at a place X, Y (m), from water depth, seaward slope and the share of limestone.
function facies(b,k,X,Y,deep,slope,lime,up=0){
 const {o}=b,low=b.lows[k],here=b.noise.n3(X/5200,Y/2600,k*.63+up/40),fine=b.fine.n3(X/2300,Y/1500,k*.9+up/22);
 if(lime>.5)return deep>30?R.Marl:slope>.008&&deep<22||deep<7&&fine>.25?R.Reef:R.Limestone;
 // On land the rivers leave sand while the sea is low, and mud and coal while it is high.
 if(deep<=0)return here+.25*fine<-.62+1.1*o.sand+.5*low?R.Sand:deep>-2.5&&fine>.55?R.Coal:fine>.1?R.Siltstone:R.Shale;
 if(deep<11)return fine<-.55+2.2*o.sand+.3*low?R.Sand:R.Siltstone;
 if(deep<32)return fine<-.95+1.1*o.sand+.3*low?R.Sand:R.Siltstone;
 if(deep<95)return fine>.35?R.Siltstone:R.Shale;
 if(slope>.012)return low>.35&&here>.5?R['Slump deposit']:fine>.6?R.Siltstone:R.Shale;
 return low>-.1&&here<-.75+1.3*o.sand*(1+low)?R.Sand:fine>.45?R.Siltstone:lime>.25?R.Marl:R.Shale;
}
// Water depth, slope and limestone of layer k at x, y in nodes.
function setting(b,k,x,y){const i=clamp(floor(x),0,b.nx-2),j=b.ny>1?clamp(floor(y),0,b.ny-2):0,p=x-i,q=b.ny>1?y-j:0,v=(a,s=0)=>{const g=(r)=>{const o=r*b.nx+clamp(i+s,0,b.nx-2);return a[o]*(1-p)+a[o+1]*p};return q?g(j)*(1-q)+g(j+1)*q:g(j)},D=b.depth[k];return [v(D),(v(D,3)-v(D,-3))/(6*b.dx),v(b.lime[k])]}
const rockOf=(b,k,x,y)=>facies(b,k,x*b.dx,y*b.dy,...setting(b,k,x,y));
/* Tops of the layers at one place as they stand after step 'to', in metres above the first sea level. m needs nt + 1 places; m[0] is the base. */
function column(b,i,to,m){const down=b.fall[to][i];let least=b.r[to][i];for(let k=to;k>=0;k--){least=min(least,b.r[k][i]);m[k+1]=least-down}m[0]=min(b.start[i],least)-down;return m}
// The same between nodes: x and y in nodes.
function blend(b,x,y,to,m,u){const i=clamp(floor(x),0,b.nx-2),j=b.ny>1?clamp(floor(y),0,b.ny-2):0,p=clamp(x-i,0,1),q=b.ny>1?clamp(y-j,0,1):0,at=(a,i0)=>a[i0]*(1-p)+a[i0+1]*p,v=a=>q?at(a,j*b.nx+i)*(1-q)+at(a,(j+1)*b.nx+i)*q:at(a,j*b.nx+i),down=v(b.fall[to]);let least=v(b.r[to]);for(let k=to;k>=0;k--){least=min(least,v(b.r[k]));m[k+1]=least-down}m[0]=min(v(b.start),least)-down;return m}
// How far a place went down between two steps, and the elevation of the base of its salt.
const fell=(b,i,p,l,to)=>{const A=b.fall[to],B=b.fall[l];return (A[i]-B[i])*(1-p)+(A[i+1]-B[i+1])*p},footOf=(b,u,v,to)=>{if(!b.o.salt)return NaN;const i=clamp(floor(u),0,b.nx-2),p=u-i,j=b.ny>1?clamp(floor(v),0,b.ny-2):0,q=b.ny>1?v-j:0,s=b.under,t=to*b.dt,at=r=>(s[r*b.nx+i]-t*b.sag[r*b.nx+i])*(1-p)+(s[r*b.nx+i+1]-t*b.sag[r*b.nx+i+1])*p;return q?at(j)*(1-q)+at(j+1)*q:at(j)};
/* One column of the section after step 'to': the rock of every cell and its layer (-1 water, -2 dry land above the ground, -3 older rock). */
function fill(b,u,v,to,top,dz,nz,m,rock,layer){
 const S=b.level[to],X=u*b.dx,Y=v*b.dy,foot=footOf(b,u,v,to),ground=blend(b,u,v,to,m)[to+1];let k=to+1,held=-1,s=null,sink=0,own=0,thick=0;
 for(let j=0;j<nz;j++){const e=top-(j+.5)*dz;
  if(e>ground){rock[j]=e<S?R.Water:R['Weathered layer'];layer[j]=e<S?-1:-2;continue}
  if(e<=m[0]){const w=(foot<m[0]?foot:m[0])-e;rock[j]=w<0?R.Salt:w<55?R.Shale:w<120?R.Sand:w<210?R.Marl:w<300?R.Limestone:R.Basement;layer[j]=-3;continue}
  while(k>1&&e<m[k-1])k--;const l=k-1;
  if(l!==held){held=l;s=setting(b,l,u,v);thick=m[k]-m[k-1];s[1]=max(s[1],thick/900);if(thick<7)own=facies(b,l,X,Y,...s);else{const i=min(b.nx-2,floor(u)),q=b.ny>1?min(b.ny-1,Math.round(v))*b.nx:0;sink=fell(b,q+i,u-i,l,to)}}
  // A thick layer passes through several depths of water while it is laid down.
  rock[j]=thick<7?own:facies(b,l,X,Y,s[2]>.5?s[0]:b.level[l]-e-sink,s[1],s[2],e-m[k-1]);layer[j]=l;
 }
 return ground;
}
/* Seismic of one column from 'fill', in depth: reflections of its cells with a Ricker wavelet of hz. Buried rock is faster, as in the finished earth. */
const own=[0,0,0];function echo(b,rock,layer,dz,nz,hz,out){
 const beds=b.beds||=Float32Array.from({length:b.nt},(_,k)=>.055*b.noise.n2(k*1.37,.5)+.03*b.noise.n2(k*.21,8.5));out.fill(0);let last=0,fast=0,ground=-1;
 for(let j=0;j<nz;j++){const l=layer[j];if(l===-2)continue;let v=1500,d=1.03;if(l!==-1){if(ground<0)ground=j;E.rock(rock[j],(j-ground+.5)*dz,own);const x=l>=0?beds[l]:0;v=max(1460,own[0]*(1+x));d=own[2]*(1+.35*x)}
  const I=v*d;if(last&&I!==last){const r=(I-last)/(I+last),s=2*PI*hz/(v+fast)*2*dz,h=Math.ceil(5/s);for(let q=max(0,j-h),e=min(nz-1,j+h);q<=e;q++){const a=(s*(q-j+.5))**2;out[q]+=r*(1-2*a)*exp(-a)}}last=I;fast=v}
 return out;
}
// Highest and lowest point after step 'to', in metres above the first sea level.
function frame(b,to){const m=new Float64Array(b.nt+1);let top=b.level[to],base=0;for(let i=0;i<b.nx*b.ny;i++){column(b,i,to,m);top=max(top,m[to+1]);base=min(base,m[0]-(b.salts[to]?.[i]||0))}return {top,base}}
/* The earth as cells, ready for waves. Below the sediment lie older beds and basement. */
function* earth(b,{nx=0,dz=0}={}){
 const {o}=b,flat=b.ny<2;nx=nx||(flat?801:129);const ny=flat?1:max(17,Math.round((nx-1)*o.W/o.L)+1),dx=o.L/(nx-1),dy=flat?dx:o.W/(ny-1),to=b.nt-1,m=new Float64Array(b.nt+1),F=E.fields(o.seed*7+1),O=[0,0,0],{top,base}=frame(b,to),H=top-base+520;
 dz=dz||(flat?max(4,Math.ceil(H/420)):max(8,Math.ceil(H/190)));const nz=Math.ceil(H/dz)+1,n=nx*ny*nz,values=new Float32Array(n),vsValues=new Float32Array(n),rhoValues=new Float32Array(n),rocks=new Uint8Array(n),layer=new Int16Array(nz),beds=Float32Array.from({length:b.nt},(_,k)=>.055*F.n2(k*1.37,.5)+.03*F.n2(k*.21,8.5));
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
  const at=(y*nx+x)*nz,X=x*dx,Y=y*dy,ground=fill(b,x/(nx-1)*(b.nx-1),flat?0:y/(ny-1)*(b.ny-1),to,top,dz,nz,m,rocks.subarray(at,at+nz),layer);
  for(let j=0;j<nz;j++){const i=at+j,l=layer[j];if(l===-2&&ground<b.level[to])rocks[i]=R.Water;// the sea fills the grid up to its top
   const rock=rocks[i];if(l===-1||rock===R.Water){values[i]=1500;rhoValues[i]=1.03;continue}
   const extra=l>=0?beds[l]+.02*F.n3(X/2600,Y/2600,l*1.9):l===-3?.012*F.n2(X/1800,j/3):0;E.rock(rock,max(0,ground-top+(j+.5)*dz),O);values[i]=max(1460,O[0]*(1+extra));vsValues[i]=min(O[1]*(1+1.2*extra),values[i]/1.5);rhoValues[i]=max(1.3,O[2]*(1+.35*extra))}
  if(x%32===31)yield (y*nx+x+1)/(nx*ny);
 }
 return {nx,ny,nz,dx,dy,dz,values,vsValues,rhoValues,rocks,rho:2.2};
}
return {defaults,recipes,sea,grow,column,blend,setting,facies,fell,footOf,rockOf,fill,echo,frame,earth};
})();
/* The same basins as an earth of the library, squeezed to its width. The youngest fifth of the time is the first package of beds. */
let kept=null;
function grown(o,kind,change){
 const key=JSON.stringify([kind,change,o.w,o.wet]),b=kept?.key===key?kept.b:(()=>{const g=basin.grow({...basin.recipes[kind].o,L:40000,W:30000,...change});let r;while(!(r=g.next()).done);kept={key,b:r.value};return r.value})();
 const {r,F,s,sand,flt}=o,nt=b.nt,to=nt-1,m=new Float64Array(nt+1),old=strata([[190,18,[['Shale',4],['Siltstone',2],['Sand',1]]],[260,20,[['Sand',3],['Shale',2],['Coal',.4]]],[340,26,[['Marl',3],['Limestone',2]]],[420,34,[['Limestone',3],['Dolomite',1],['Anhydrite',.5]]]],r,sand),top=max(basin.frame(b,to).top,b.level[to]),per=nt/5;
 const beds=Float32Array.from({length:nt},(_,k)=>.055*F.n2(k*1.37,.5)+.03*F.n2(k*.21,8.5)),tilt=spread(r,6,.04*L,.98*L).map((x,i)=>({x,run:(i%2?-1:1)*(.45+.25*r()),slip:flt*(50+130*r())})),late=spread(r,5,.1*L,.72*L).map(x=>({x,run:.42+.2*r(),slip:flt*(10+22*r())})),trap=Array.from({length:7},()=>({k:floor((.15+.7*r())*nt),x:(.3+.68*r())*L,half:700+900*r()}));
 const pack=[...Array.from({length:nt},(_,i)=>min(4,floor(i/per))),...old.pack.map(p=>p+5)],q={pack,names:['Youngest fill','Fill 4','Fill 3','Fill 2','Oldest fill',...old.names],base:p=>p<5?(p+1)*per:nt+old.base(p-5),at(v){const i=v<nt?max(0,floor(v)):nt+old.at(v-nt);if(mark.on){mark.q=v;mark.B=this}return i}};
 let X=NaN,Y=NaN,ground=0,foot=NaN,held=-1,where=null,sink=0,own=0,thick=0;const line=(x,y)=>{if(x===X&&y===Y)return;X=x;Y=y;held=-1;const u=clamp(x/L,0,1)*(b.nx-1),v=clamp(y/W,0,1)*(b.ny-1);ground=basin.blend(b,u,v,to,m)[nt];foot=basin.footOf(b,u,v,to)};
 return {sea:(x,y)=>{line(x,y);return o.w+top-ground},cell(x,y,z,sea,c){
  line(x,y);let e=top+o.w-z;const u=clamp(x/L,0,1)*(b.nx-1),v=clamp(y/W,0,1)*(b.ny-1),bx=u*b.dx,by=v*b.dy;
  // Small faults that die out upward, moved along the vertical only: the layers of a column stay a column.
  for(const f of late){const side=(x-f.x-f.run*(z-sea)-60*sin(y/2300+f.x))*(f.run>0?1:-1),k=f.slip*smooth(z-sea,60,420)*exp(-max(0,side)/900);if(mark.on)mark.side(f,side>0,k);if(side>0)e+=k}
  e=min(e,ground-.01);
  if(e<=m[0]){
   if(e>foot){c.k=R.Salt;return}const under=foot<m[0]?foot:m[0];
   let d=under-e+.05*(L-x)+30*F.f2(x/2300,y/2600);for(const f of tilt){const side=(x-f.x-f.run*(under-e))*(f.run>0?1:-1),k=f.slip*exp(-max(0,side)/1500);if(mark.on)mark.side(f,side>0,k);if(side>0)d-=k}
   d=max(0,d);if(d>old.H-60){c.k=R.Basement;c.v=.02*F.n3(x/300,y/300,z/200);return}const i=q.at(nt+d)-nt;c.k=old.kind[i];c.v=old.jv[i];c.r=old.jr[i];return}
  let lo=1,hi=nt;while(lo<hi){const h=(lo+hi)>>1;if(e<m[h])hi=h;else lo=h+1}const k=lo,l=k-1;thick=m[k]-m[k-1];q.at(to-l+clamp((m[k]-e)/max(.01,thick),0,.999));
  if(l!==held){held=l;where=basin.setting(b,l,u,v);where[1]=max(where[1],thick/900);const i=min(b.nx-2,floor(u)),j=min(b.ny-1,Math.round(v))*b.nx;sink=basin.fell(b,j+i,u-i,l,to);own=thick<7?basin.facies(b,l,bx,by,...where):-1}
  c.k=own>=0?own:basin.facies(b,l,bx,by,where[2]>.5?where[0]:b.level[l]-e-sink,where[1],where[2],e-m[k-1]);c.v=beds[l]+.02*F.n3(x/900,y/900,l*1.9);c.r=.3*beds[l];
  if(o.gas&&c.k===R.Sand)for(const t of trap)if(abs(l-t.k)<5&&abs(x-t.x)<t.half){c.k=R['Gas sand'];break}
 }};
}
const recipes={
'salt-sheets':{name:'Salt sheets and minibasins',text:'Leaning feeders spread into sheets that overhang the minibasins. Slumps, channels and gas sands lie beside and below the salt.',H:6000,water:1100,freq:18,shot:.47,
 build(o){const {r,F,s,sand,flt,wet}=o,B=strata([[700,16,[['Shale',5],['Siltstone',2],['Sand',1]]],[900,20,[['Shale',4],['Sand',2.5],['Siltstone',1]]],[1100,26,[['Shale',4],['Sand',2.5],['Marl',.4]]],[1200,34,[['Shale',4],['Sand',2],['Siltstone',1]]],[1400,45,[['Limestone',2],['Marl',2],['Shale',2]]],[900,60,[['Limestone',3],['Dolomite',1]]]],r,sand);
  const fd=[[.17,.055,2050,150,520,1500,1950,560],[.455,-.02,1650,130,480,1250,2050,650],[.8,.045,1900,160,560,1650,1450,600]].map(([a,lean,z,w0,w1,l,rt,t])=>({x:(a+.03*(r()-.5))*L,lean:lean*L*(.8+.4*r()),z:z+260*(r()-.5),w0,w1,l:l*s,r:rt*s,t:t*sqrt(s),y:mid+(r()-.5)*2600,ph:6*r()}));
  const mb=[[.02,.06,.6],[.315,.085,1],[.63,.1,1.15],[.985,.055,.65]].map(([a,b,h])=>[a*L,b*L,h*1150*s]);
  const faults=[];for(const [a,b,h] of mb)for(let i=0;i<3;i++){const e=r()<.5?-1:1;faults.push({x:a-e*b*(.35+.4*r()),z0:0,run:e*(.38+.2*r()),slip:flt*(60+130*r()),tip:80,grow:1100,reach:1100,y:mid+(r()-.5)*W*.8,ly:2600+2500*r(),up:1})}
  const ch=Array.from({length:9},()=>({x:r()*L,amp:250+500*r(),wave:900+900*r(),ph:6*r(),half:170+260*r(),at:260+2600*r(),deep:40+80*r(),mud:r()<.35}));
  const gas=[[mb[1][0],.62],[mb[2][0]+500,.5],[mb[2][0]-700,1.35]].map(([x,k])=>[x+400*(r()-.5),B.base(1)+600*k]);
  const p={x:0,z:0};
  return {sea:(x,y)=>o.w+(420*(x/L)+90*F.f2(x/2600,y/2600)-150*bump(x,fd[1].x+fd[1].lean,900)+110*bump(x,mb[2][0],1100))*wet,cell(x,y,z,sea,c){
   const n=F.n3(x/420,y/420,z/260)+.5*F.n3(x/170,y/170,z/110);
   // Salt first. Feeders, sheets, then the autochthonous layer with its swells.
   const floorS=sea+4150-.03*(x-L/2)+90*F.f2(x/1700,y/2300);let top=floorS-120;for(const f of fd)top-=700*bump(x,f.x,650)*bump(y,f.y,3800);const inBase=z>top+45*n&&z<floorS+18*n;if(inBase)return c.k=R.Salt;
   for(const f of fd){const wy=bump(y,f.y,3400);if(wy<.12)continue;const t=clamp((z-f.z)/(sea+4100-f.z),0,1),cx=f.x+f.lean*(1-t)**1.5,w=(f.w0+(f.w1-f.w0)*(2*t-1)**2)*sqrt(wy);if(z>f.z&&z<sea+4130&&abs(x-cx+60*n)<w)return c.k=R.Salt;
    const u=x-f.x-f.lean,side=u<0?-u/(f.l*wy):u/(f.r*wy);if(side<1){const e=sqrt(1-side*side),tilt=310*side*side;if(z>f.z-.34*f.t*e+tilt+32*n&&z<f.z+f.t*e*(.62+.34*cos(u/330+f.ph))+tilt+32*n){return c.k=n>1.02&&e>.5?R.Anhydrite:R.Salt}}}
   p.x=x;p.z=z-sea;unfault(faults,p,y);const d=max(0,p.z);let sag=0;for(const [a,b,h] of mb)sag+=.72*h*bump(p.x,a,b);for(const f of fd)sag-=300*bump(p.x,f.x+f.lean*.6,760)*bump(y,f.y,3800);
   let q=d-sag*smooth(d,0,1900)*exp(-(((max(d,2500)-2500)/1500)**2))+40*F.f2(p.x/1500,y/1500+9);
   if(z>floorS)q=B.base(3)+(z-floorS)-160*F.f2(p.x/2100,y/2400);else q=min(q,B.base(2)+900+(q-B.base(2)-900)*.3);
   // A slumped unit with a scoured base.
   const s0=1020+60*F.f2(x/1300,y/1300),th=190*smooth(x,.36*L,.5*L)*(1-smooth(x,.7*L,.78*L));if(q>s0&&q<s0+th*(1+.35*F.n2(x/260,y/400))){c.k=R['Slump deposit'];c.v=.09*F.n3(x/130,y/130,z/34);return}
   for(const h of ch){const e=belt(p.x,y,h);if(abs(e)<1&&q>h.at&&q<h.at+h.deep*(1-e*e)*1.6){c.k=h.mud?R.Shale:R.Sand;c.v=.02*F.n3(x/120,y/120,z/9);return}}
   const b=B.at(q);c.k=B.kind[b];c.v=B.jv[b];c.r=B.jr[b];if(o.gas&&c.k===R.Sand)for(const [gx,gq] of gas)if(abs(q-gq)<150*(1-((p.x-gx)/900)**2)){c.k=R['Gas sand'];break}}}}},
'salt-walls':{name:'Salt walls under chalk',text:'A salt pillow, a wall with a wide head and a buried stock, with rim synclines, chalk and tilted blocks below the salt.',H:5000,water:60,freq:22,shot:.42,
 build(o){const {r,F,s,sand,flt,wet}=o,B=strata([[900,18,[['Shale',4],['Sand',3],['Siltstone',2]]],[700,22,[['Shale',5],['Volcanic ash',.5],['Siltstone',2]]],[520,24,[['Chalk',6],['Marl',1.5]]],[650,20,[['Shale',4],['Marl',2],['Sand',1.2]]],[750,26,[['Shale',4],['Sand',2],['Limestone',1]]],[700,30,[['Sand',4],['Shale',2]]],[350,18,[['Shale',4],['Coal',1.4],['Sand',3]]],[1200,60,[['Shale',2],['Siltstone',2],['Limestone',1]]]],r,sand);
  const j=()=>.04*(r()-.5),dia=[{x:(.24+j())*L,top:2350,w:1250,head:0,y:mid,wy:6000},{x:(.55+j())*L,top:420+150*r(),w:330,head:1.5,y:mid,wy:9000},{x:(.82+j())*L,top:1500+200*r(),w:430,head:.9,y:mid+(r()-.5)*1500,wy:1700}],zs=3380;
  const sub=spread(r,7,.03*L,.99*L).map((x,i)=>({x,run:(i%2?-1:1)*(.3+.2*r()),slip:flt*(90+240*r()),bend:260}));const up=[];for(const d of dia.slice(1))for(const e of [-1,1])for(let i=0;i<2;i++)up.push({x:d.x+e*(500+650*i+200*r()),z0:0,run:-e*(.35+.2*r()),slip:flt*(35+60*r()),tip:60,grow:500,reach:700,up:1});
  const tv=[{x:.36*L,w:420,d:330},{x:.7*L,w:300,d:260}].map(t=>({...t,x:t.x+800*(r()-.5),ph:6*r()}));const p={x:0,z:0};
  return {sea:(x,y)=>o.w+10*F.f2(x/1800,y/1800)*wet,cell(x,y,z,sea,c){
   const n=F.n3(x/360,y/360,z/240)+.5*F.n3(x/150,y/150,z/100),d0=z-sea;
   // Sub-salt blocks have their own faults and do not feel the salt movement.
   p.x=x;p.z=d0;unfault(sub,p,y);const base=zs+120*F.f2(x/3000,y/3000),below=p.z-base;
   if(below>0){if(below<45){c.k=R.Anhydrite;return}const b=B.at(B.base(4)+below-45);c.k=B.kind[b];c.v=B.jv[b];c.r=B.jr[b];if(o.gas&&c.k===R.Sand&&d0<base-140+30*n)c.k=R['Gas sand'];return}
   let salt=false,rim=0,arch=0;for(const q of dia){const wy=bump(y,q.y,q.wy),h=base-q.top;if(wy<.1)continue;if(q.head){const t=clamp((d0-q.top)/h,0,1),w=q.w*wy*(1+q.head*exp(-(((t-.1)/.11)**2))+1.1*smooth(t,.72,1)-.35*bump(t,.5,.22)),u=x-q.x+70*n+110*sin(3*t+q.x);const lid=sqrt(clamp(t/.05,0,1));if(t>0&&abs(u)<w*lid){if(t<.014+.05*(u/w)**2){c.k=R.Anhydrite;return}salt=true}arch+=260*wy*bump(x,q.x,q.w+620);rim+=330*wy*(bump(x,q.x-1700*s,800)+bump(x,q.x+1700*s,800))}else{const e=h*s*.95*bump(x,q.x,q.w)*wy;if(d0>base-e+25*n)salt=true;arch+=e*.92}}
   if(d0>base-70-60*F.f2(x/900,y/900))salt=true;if(salt){const lay=F.n2((d0+90*sin(x/310)+60*n)/60,x/900);c.k=lay>.62?R.Anhydrite:R.Salt;return}
   for(const t of tv){const e=(x-t.x-400*sin(y/2100+t.ph))/t.w;if(abs(e)<1&&d0<t.d*(1-e*e)**.8+15*n){const b=F.n2(x/500,d0/22);c.k=b>.15?R.Sand:R.Siltstone;c.v=.05*b;return}}
   p.x=x;p.z=d0;unfault(up,p,y);const q=p.z,w=smooth(q,250,2600),b=B.at(min(B.base(4)-1,q+arch*w*(q>1200?1:.75)-rim*w+30*F.f2(p.x/1900,y/1900)*w));c.k=B.kind[b];c.v=B.jv[b];c.r=B.jr[b]}}}},
'growth-delta':{name:'Delta with growth faults',text:'Listric faults that were active while the delta grew, rollovers with stacked gas sands, and mobile shale below.',H:5200,water:90,freq:22,shot:.4,
 build(o){const {r,F,s,sand,flt,wet}=o,B=strata([[800,14,[['Shale',2],['Sand',4],['Siltstone',1],['Coal',.15]]],[1100,17,[['Shale',3],['Sand',3.4],['Siltstone',1]]],[1300,22,[['Shale',4],['Sand',2.4]]],[1200,34,[['Shale',6],['Sand',1],['Siltstone',2]]],[1500,70,[['Shale',5],['Siltstone',1]]]],r,sand);
  const main=spread(r,4,.02*L,.86*L).map(x=>({x,z0:0,run:.62+.18*r(),flat:3500+500*r(),slip:flt*(620+420*r()),tip:20,grow:3000,reach:2100,heave:.5,bend:420,up:1}));
  const anti=main.flatMap(f=>[0,1].map(i=>({x:f.x+1500+700*i+400*r(),z0:0,run:-(.42+.2*r()),slip:flt*(50+110*r()),tip:120,grow:900,reach:650,up:1}))),faults=[...anti,...main.reverse()];
  const gas=Array.from({length:7},()=>[main[floor(r()*4)].x+1500+900*r(),700+2300*r(),450+350*r()]),ch=Array.from({length:7},()=>({x:r()*L,amp:300+300*r(),wave:800+800*r(),ph:6*r(),half:120+200*r(),at:60+1300*r(),deep:18+30*r(),mud:r()<.4}));
  const sh=[[.95,1500,900],[.5,3000,700]].map(([a,z,w])=>({x:(a+.03*r())*L,z:z+300*r(),w,y:mid+(r()-.5)*2000})),p={x:0,z:0};
  return {sea:(x,y)=>o.w+(260*smooth(x,.55*L,L)+8*F.f2(x/900,y/900))*wet,cell(x,y,z,sea,c){
   const d0=z-sea,n=F.n3(x/420,y/420,z/300);let dome=4500+200*F.f2(x/2300,y/2300);for(const q of sh)dome-=(dome-q.z)*s*bump(x,q.x,q.w)*bump(y,q.y,3300);if(d0>dome+60*n){c.k=R.Shale;c.v=-.13+.05*F.n3(x/260,y/260,z/90);c.r=-.05;return}
   p.x=x;p.z=d0;unfault(faults,p,y);let q=p.z;q+=(q-max(0,q-.0))*0+smooth(q,200,3000)*(260*bump(x,sh[0].x-300,1500)-40*F.f2(p.x/2600,y/2600));
   // Prograding toplap sets inside the middle package.
   const cl=q>800&&q<1900?70*sin((p.x*.0035+q*.004)):0;for(const h of ch){const e=belt(p.x,y,h);if(abs(e)<1&&q>h.at&&q<h.at+h.deep*(1-e*e)){c.k=h.mud?R.Shale:R.Sand;return}}
   const b=B.at(max(0,q+cl*.35));c.k=B.kind[b];c.v=B.jv[b]-(q>2900?.05*smooth(q,2900,3300):0);c.r=B.jr[b];if(o.gas&&c.k===R.Sand)for(const g of gas){const e=abs(p.x-g[0])/(2.2*g[2]);if(e<1&&q>g[1]&&q<g[1]+170*(1-e*e)){c.k=q<g[1]+110*(1-e*e)?R['Gas sand']:R['Oil sand'];break}}}}}},
'channel-levee':{name:'Deep-water channels and fans',text:'Stacked channel-levee systems above fan lobes, with slumps, a hydrate layer, gas chimneys and polygonal faults.',H:4200,water:1400,freq:28,shot:.55,
 build(o){const {r,F,s,sand,flt,wet}=o,B=strata([[600,13,[['Shale',6],['Siltstone',2]]],[700,14,[['Shale',4],['Siltstone',2],['Sand',1]]],[600,12,[['Sand',3.4],['Shale',3],['Siltstone',1]]],[700,18,[['Shale',5],['Marl',1]]],[900,30,[['Marl',2],['Limestone',2],['Shale',2]]],[900,60,[['Limestone',2],['Marl',1]]]],r,sand);
  // Every system has several channel storeys that step sideways, wedge-shaped levees and a scoured base.
  const sys=[[.33,240,1.05],[.58,430,1.2],[.72,160,.8],[.2,820,1]].map(([a,at,k])=>{let x=(a+.05*(r()-.5))*L;const e={at,k:k*s,levee:2300*k*s,h:170*k*s,ph:6*r(),amp:480,wave:1500};e.storey=Array.from({length:6},(_,i)=>({x:x+=(r()-.5)*520,at:at+190*k-i*46*k,amp:e.amp,wave:e.wave,ph:e.ph,half:(210+120*r())*k,deep:(74+24*r())*k,mud:i>3&&r()<.6}));e.x=x;return e});
  const lobes=Array.from({length:10},()=>({x:r()*L,y:r()*W,w:1300+1500*r(),at:1300+600*r(),t:18+34*r()})),chim=[.44,.81].map(a=>({x:(a+.05*(r()-.5))*L,y:mid+(r()-.5)*2500,w:170+90*r()}));
  const poly=Array.from({length:46},(_,i)=>({x:(i+.2+.6*r())/46*L,z0:640,run:(r()<.5?-1:1)*(.3+.3*r()),slip:flt*(12+16*r()),reach:260,tip:0,grow:60})),big=spread(r,5,.05*L,.95*L).map(x=>({x,z0:700,run:(r()<.5?-1:1)*.45,slip:flt*(50+80*r()),tip:0,grow:900,reach:1500,bend:300})),p={x:0,z:0};
  return {sea:(x,y)=>o.w+(650*(x/L-.5)+45*F.f2(x/1500,y/1500))*wet,cell(x,y,z,sea,c){
   const d=z-sea,roll=70*F.f2(x/2600,y/2600)*smooth(d,100,1400)+200*bump(x,.44*L,1500)*bump(y,mid,3200)*smooth(d,300,1900);let lift=0;
   for(const e of sys){const u=x-e.x-e.amp*sin(y/e.wave+e.ph),a=abs(u),lv=e.h*exp(-a/(.55*e.levee));let hit=0;for(const h of e.storey){const q=belt(x,y,h),t=(d-h.at);if(abs(q)<1&&t>0&&t<h.deep*(1-q*q)){c.k=h.mud?R.Shale:R.Sand;c.v=.03*F.n3(x/90,y/90,z/8)+(t>.7*h.deep*(1-q*q)?.03:0);if(o.gas&&e.at>400&&t<16)c.k=R['Gas sand'];hit=1;break}}if(hit)return;
    if(a<e.levee&&d>e.at+e.h-lv&&d<e.at+e.h){const l=F.n2((e.at+e.h-d)/max(.12,lv/e.h)/10,3+e.at);c.k=l>.18?R.Sand:l<-.3?R.Shale:R.Siltstone;c.v=.07*l;c.r=.03*l;return}lift+=lv*.55*smooth(d,e.at-260,e.at+20)*(1-smooth(d,e.at+e.h,e.at+e.h+500))}
   const m0=560+40*F.f2(x/900,y/900),mt=130*smooth(x,.42*L,.52*L)*(1-smooth(x,.88*L,.94*L))*(1+.4*F.n2(x/210,y/300));if(d>m0&&d<m0+mt){c.k=R['Slump deposit'];c.v=.1*F.n3(x/110,y/110,z/26);return}
   p.x=x;p.z=d;unfault(poly,p,y);unfault(big,p,y);let q=max(0,p.z+roll+lift);if(q>1250&&q<2000)for(const l of lobes){const e=((x-l.x)/l.w)**2+((y-l.y)/(1.5*l.w))**2;if(e<1){const t=l.t*(1-e),u=q-l.at;if(u>0&&u<t){c.k=o.gas&&d<1580&&abs(x-.44*L)<900?R['Gas sand']:R.Sand;c.v=.015;return}}}
   const b=B.at(q);c.k=B.kind[b];c.v=B.jv[b];c.r=B.jr[b];const bsr=330+.05*(sea-o.w);if(o.gas){for(const h of chim){const e=((x-h.x+50*F.n2(z/130,h.x))/h.w)**2+((y-h.y)/(1.4*h.w))**2;if(e<1&&d>bsr&&d<1750){c.k=R['Gas cloud'];c.v=.05*F.n3(x/60,y/60,z/40);return}}
    if(abs(x-chim[0].x)<2100){if(d>bsr-75&&d<=bsr&&c.k!==R.Water)c.k=R['Hydrate-bearing sediment'];else if(d>bsr&&d<bsr+38)c.k=R['Gas cloud']}}}}}},
'carbonate-platform':{name:'Carbonate platform and reefs',text:'A rimmed platform with steep prograding margins, pinnacle reefs, karst and caves, drowned below marine shale.',H:4200,water:120,freq:25,shot:.46,
 build(o){const {r,F,s,sand,flt,wet}=o,B=strata([[700,15,[['Shale',5],['Sand',1.5],['Siltstone',2]]],[900,20,[['Shale',6],['Marl',1.4]]],[900,17,[['Limestone',5],['Dolomite',1.6],['Marl',1]]],[700,24,[['Sand',3],['Shale',3],['Coal',.2]]],[1100,40,[['Shale',2],['Limestone',2],['Sand',1]]],[900,90,[['Basement',1]]]],r,sand);
  const a=(.27+.05*(r()-.5))*L,b0=(.69+.05*(r()-.5))*L,reef=[...spread(r,4,.03*L,.23*L),...spread(r,4,.75*L,.98*L)].map(x=>({x,y:mid+(r()-.5)*3200,w:150+170*r(),h:(220+260*r())*s})),patch=Array.from({length:14},()=>({x:a+(b0-a)*r(),y:mid+(r()-.5)*W*.8,w:180+320*r(),at:30+560*r(),h:30+60*r()})),cave=Array.from({length:26},()=>({x:a+(b0-a)*r(),y:mid+(r()-.5)*W,z:25+110*r(),w:35+90*r(),h:12+22*r()})),dol=Array.from({length:11},()=>({x:a+(b0-a)*r(),y:mid+(r()-.5)*W,w:60+130*r(),d:20+60*r()})),big=spread(r,6,.04*L,.97*L).map((x,i)=>({x,z0:2000,run:(i%2?-1:1)*(.3+.2*r()),slip:flt*(60+110*r()),grow:500,tip:0,bend:280})),drape=spread(r,8,.05*L,.95*L).map(x=>({x,z0:150,run:(r()<.5?-1:1)*.45,slip:flt*(20+30*r()),grow:200,reach:500})),p={x:0,z:0};
  return {sea:(x,y)=>o.w+(30*F.f2(x/1500,y/1500)-60*(bump(x,.48*L,3300)-.4))*wet,cell(x,y,z,sea,c){
   const d=z-sea,edge=350*sin(y/2300),A=a+edge,Bx=b0-edge*.7,flat=1980+50*F.f2(x/2600,y/2600);p.x=x;p.z=d;unfault(big,p,y);
   // The platform grows upwards and outwards. t runs from its foundation (0) to its top (1).
   const h=780*s,t=(flat-p.z)/h,side=max(A-x,x-Bx),toe=(1-t)*(760+260*sin(6*t)),in_=side<toe+18*F.n2(z/40,x/200);
   if(p.z<=flat&&t<1&&in_){let topk=0;for(const q of dol)topk=max(topk,q.d*bump(x,q.x,q.w)*bump(y,q.y,q.w));if((1-t)*h<topk){c.k=R.Shale;return}
    for(const q of cave){const e=((x-q.x)/q.w)**2+((y-q.y)/q.w)**2+(((1-t)*h-q.z)/q.h)**2;if(e<1){c.k=R.Marl;c.v=-.22;return}}
    const rim=side>toe-240;if(rim&&t>.12){c.k=side>toe-150&&side>0&&t<.94?R.Limestone:R.Reef;c.v=.05*F.n3(x/90,y/90,z/50)+(side>toe-120?-.03:0);return}
    for(const q of patch){const e=((x-q.x)/q.w)**2+((y-q.y)/q.w)**2;if(e<1&&(1-t)*h>q.at&&(1-t)*h<q.at+q.h*(1-e)){c.k=R.Reef;c.v=-.02;return}}
    const b=B.at(B.base(1)+(1-t)*h);c.k=B.kind[b];c.v=B.jv[b]+(t>.9?-.06:0);c.r=B.jr[b];if(o.gas&&(1-t)*h<85&&(c.k===R.Limestone||c.k===R.Reef))c.v-=.1;return}
   if(p.z>flat){const b=B.at(B.base(2)+p.z-flat);c.k=B.kind[b];c.v=B.jv[b];c.r=B.jr[b];return}
   for(const q of reef){const e=((x-q.x)/q.w)**2+((y-q.y)/q.w)**2,g=q.h*exp(-e*1.1),u=flat-p.z;if(u<g){c.k=u<g*.93?R.Reef:R.Marl;c.v=.05*F.n3(x/70,y/70,z/40)-(o.gas&&u>g*.62?.09:0);return}}
   // Slope debris laps onto the margin. The cover drapes and compacts over the platform.
   const cover=flat-h+40,inside=smooth(-side,-1100,500),u=d-cover;if(u>0){const b=B.at(B.base(1)-u*900/h-1),deb=F.f2(x/520,(u+side*.22)/17);c.k=side<toe+900*(1-u/h)&&deb>.62?R.Limestone:B.kind[b];c.v=c.k===R.Limestone?-.12:B.jv[b];return}
   p.x=x;p.z=d;unfault(drape,p,y);const b=B.at(max(0,p.z*(1600)/(cover)+130*(1-inside)*-1*smooth(d,200,cover)+130*smooth(d,200,cover)*.5));c.k=min(B.kind[b],22);c.v=B.jv[b];c.r=B.jr[b]}}}},
'rift-blocks':{name:'Rift with tilted blocks',text:'Rotated fault blocks with sand reservoirs, wedges of rift fill that thicken into the faults, an unconformity and a sagging cover.',H:5600,water:160,freq:20,shot:.38,
 build(o){const {r,F,s,sand,flt,wet}=o,B=strata([[900,17,[['Shale',4],['Sand',2.4],['Siltstone',2]]],[800,20,[['Shale',5],['Marl',1],['Siltstone',1]]],[380,16,[['Chalk',4],['Marl',2]]],[1500,22,[['Shale',5],['Sand',1.6],['Siltstone',1]]],[260,14,[['Shale',5]]],[420,18,[['Sand',5],['Shale',2],['Coal',.4]]],[700,26,[['Shale',4],['Sand',2]]],[500,24,[['Sand',4],['Shale',1]]],[400,18,[['Anhydrite',1],['Dolomite',2],['Shale',1]]],[3500,400,[['Basement',1]]]],r,sand);
  const n=5,bx=spread(r,n,-.02*L,.98*L),faults=bx.map(x=>({x,run:.72+.25*r(),slip:flt*(850+500*r()),bend:420})),minor=Array.from({length:12},()=>({x:r()*L,z0:1700,run:(r()<.3?-1:1)*(.45+.3*r()),slip:flt*(35+90*r()),grow:250,reach:900})),late=spread(r,6,.05*L,.95*L).map(x=>({x,z0:350,run:(r()<.5?-1:1)*.42,slip:flt*(15+40*r()),grow:500,reach:700})),p={x:0,z:0},U=B.base(2);
  const fan=Array.from({length:5},()=>({x:r()*L,w:700+800*r(),at:U+90+500*r(),t:30+50*r()}));
  return {sea:(x,y)=>o.w+(120*bump(x,.5*L,.3*L)+12*F.f2(x/1200,y/1200))*wet,cell(x,y,z,sea,c){
   const d=z-sea,sagc=(420*bump(x,.52*L,.33*L)+60*F.f2(x/2500,y/2500))*smooth(d,0,2100);
   // Rift rocks: depth below the tilted, faulted surface of the blocks. The surface falls towards each fault.
   let near=-1e9,i=-1;const y0=420*sin(y/2300);for(let k=0;k<n;k++){const f=faults[k],q=f.x+y0*.6+f.run*(d-1500);if(q<x&&q>near){near=q;i=k}}
   const f=i<0?faults[0]:faults[i],next=i+1<n?faults[i+1].x+y0*.6+faults[i+1].run*(d-1500):L*1.2,wid=max(900,next-(i<0?-.2*L:near)),u=clamp((x-(i<0?-.2*L:near))/wid,0,1),crest=2150+260*F.n2(i*7.3+2,y/5200)+300*bump(x,.5*L,.33*L),surf=crest+f.slip*s*(1-u)**1.15;
   const un=1950+sagc*.55+90*F.f2(x/1900,y/1900);
   if(mark.on&&d>un)for(const q of faults)mark.side(q,x>q.x+y0*.6+q.run*(d-1500),q.slip);
   if(d>surf&&d>un){p.x=x;p.z=d;unfault(minor,p,y);const b=B.at(B.base(3)+max(0,p.z-surf));c.k=B.kind[b];c.v=B.jv[b];c.r=B.jr[b];if(o.gas&&c.k===R.Sand&&d<crest+330&&d-surf<700)c.k=d<crest+230?R['Gas sand']:R['Oil sand'];return}
   if(d>un){// Growth wedge: beds fan open towards the fault.
    const k=(surf-d)/max(60,surf-un),e=F.n2(x/800,y/900);if(x-near<520*(1-k*.4)&&e>-.35){c.k=F.n2(x/160,d/24)>-.2?R.Sand:R.Shale;c.v=.05*F.n2(x/90,d/15);return}const b=B.at(U+20+(1-k)*1450);c.k=B.kind[b];c.v=B.jv[b];c.r=B.jr[b];return}
   p.x=x;p.z=d;unfault(late,p,y);const b=B.at(clamp((p.z)*(U)/(un),0,U-1));c.k=B.kind[b];c.v=B.jv[b];c.r=B.jr[b];const lens=U-(U*p.z/un);for(const g of fan){const e=(x-g.x)/g.w;if(abs(e)<1&&lens>40&&lens<40+g.t*(1-e*e)){c.k=R.Sand;return}}}}}},
'thrust-belt':{name:'Fold and thrust belt',text:'Thrusts repeat fast carbonates over slow shale below mountains, with a weathered layer and strong statics.',H:6000,water:0,freq:18,shot:.52,land:true,
 build(o){const {r,F,s,sand,flt}=o,B=strata([[900,24,[['Sand',4],['Shale',4],['Siltstone',2]]],[600,24,[['Shale',5],['Marl',2]]],[700,30,[['Limestone',5],['Dolomite',1],['Marl',1]]],[450,18,[['Shale',5],['Sand',1]]],[750,34,[['Dolomite',3],['Limestone',4],['Anhydrite',.4]]],[350,14,[['Shale',4],['Anhydrite',1]]],[3500,350,[['Basement',1]]]],r,sand);
  // Thrusts carry rock to the left. Ramps flatten into the weak shale above the basement.
  const T=spread(r,5,.16*L,.86*L).map(x=>({x,flat:3900,slip:flt*(1500+900*r()),w:900+500*r(),amp:(520+320*r())*s})),und=(x,y)=>120*F.f2(x/2300,y/2300);
  return {sea:(x,y)=>{let h=720+(1-x/L)*260;for(const t of T)h-=(270+90*F.n2(t.x,y/3000))*bump(x,t.x+500,820);return max(60,h+85*F.f2(x/700,y/700)+190*F.n2(x/2100,y/2100))},air:true,cell(x,y,z,sea,c){
   const wz=70+45*F.f2(x/600,y/600);if(z-sea<wz){c.k=R['Weathered layer'];c.v=.18*F.n2(x/120,z/30+y/200);return}
   let px=x,pz=z,add=0;const y0=420*sin(y/2600);
   for(const t of T){const k=clamp((pz-500)/t.flat,0,.999),ramp=t.x+y0+2900*(1-sqrt(1-(1-k)**2))*-1+ (1-k)*0,over=px-ramp;// The fault plane climbs to the left.
    const plane=t.x+y0-0+(k*k*2600+k*700);if(mark.on&&pz<4400)mark.side(t,px>plane,t.slip);if(px>plane&&pz<4400){const o2=px-plane;pz+=t.slip*.42*exp(-o2/5200)*(1-.35*k);px+=t.slip*.5;add+=t.amp*bump(o2,t.w,t.w)*(1-k)}}
   const base=4500+und(x,y)*1.2+170*(x/L-.5)*-4;if(z>base){const b=B.at(B.base(4)+(z-base)*.6);c.k=B.kind[b];c.v=B.jv[b];c.r=B.jr[b];return}
   const q=pz+add-1250+und(px,y);const b=B.at(clamp(q,0,B.base(5)-1));c.k=B.kind[b];c.v=B.jv[b]+(c.k<=2?.12:0);c.r=B.jr[b]+(c.k<=2?.03:0);if(o.gas&&c.k===R.Dolomite&&add>.6*T[0].amp)c.v-=.04}}}},
'volcanic-margin':{name:'Volcanic margin with sills',text:'Basalt flows with dipping reflectors hide a sedimentary basin. Saucer-shaped sills and vents cut the shale.',H:5600,water:900,freq:16,shot:.45,
 build(o){const {r,F,s,sand,flt,wet}=o,B=strata([[700,16,[['Shale',5],['Siltstone',2]]],[700,20,[['Shale',4],['Siltstone',1],['Sand',1]]],[2200,30,[['Shale',5],['Sand',1.6],['Siltstone',1]]],[900,34,[['Sand',3],['Shale',2],['Coal',.3]]],[700,40,[['Limestone',2],['Shale',1]]],[2500,350,[['Basement',1]]]],r,sand),edge=(.47+.06*(r()-.5))*L;
  const sill=Array.from({length:11},()=>({x:edge+(L-edge)*(.02+.98*r())-600*r(),y:mid+(r()-.5)*W*.7,z:2150+1900*r(),w:(620+1000*r())*s,t:35+80*r(),lift:260+330*r(),tilt:.1*(r()-.5)})),vent=sill.slice(0,5).map(q=>({x:q.x+q.w*(r()<.5?-1:1)*.95,y:q.y,bot:q.z-q.lift,w:70+70*r()})),dyke=[.12,.22,.34].map(a=>({x:(a+.04*r())*L,run:.12*(r()-.5),w:14+18*r()})),faults=spread(r,6,.05*L,.97*L).map(x=>({x,z0:1500,run:(r()<.5?-1:1)*(.4+.2*r()),slip:flt*(60+150*r()),grow:600,bend:250})),p={x:0,z:0};
  return {sea:(x,y)=>o.w+(700*(1-smooth(x,0,.75*L))+60*F.f2(x/2000,y/2000))*wet,cell(x,y,z,sea,c){
   const d=z-sea,e=edge+500*sin(y/2600),tb=1250+140*F.f2(x/1500,y/1500)+260*bump(x,.72*L,2000),th=(900+800*(1-smooth(x,.05*L,.4*L)))*(1-smooth(x,e-2200,e+500))*s+(x<e+500?90*F.f2(x/420,y/420)*(1-smooth(x,e-300,e+500)):0);
   if(d>tb&&d<tb+th){// Flows of 15 to 60 m dip seaward and steepen with depth.
    const u=d-tb,dip=u*(1+.35*(1-x/L))+(e-x)*.0+(x)*(.05+.16*u/1500),f=F.n2(dip/34,1.7),g=F.n2(dip/15,8.1);c.k=f+.35*g>.5?R['Volcanic ash']:R.Basalt;c.v=.13*g-.02+.05*F.n3(x/140,y/140,z/30);return}
   for(const q of dyke)if(d>tb+th&&abs(x-q.x-q.run*(z-3000))<q.w){c.k=R.Intrusion;return}
   for(const q of sill){const u=(x-q.x)/q.w,v=(y-q.y)/(1.3*q.w),e2=sqrt(u*u+v*v);if(e2<1.12){const zc=q.z+q.tilt*(x-q.x)-q.lift*smooth(e2,.55,1.1)+22*F.n2(x/260,q.x);if(abs(d-zc)<q.t*.5*sqrt(max(.1,1-(e2/1.13)**6))){c.k=R.Intrusion;c.v=.02*F.n2(x/200,y/200);return}}}
   for(const q of vent){const w=q.w*(1+3.2*smooth(-(d-tb-260)/260,0,1)),e2=((x-q.x+30*F.n2(z/120,q.x))/w)**2+((y-q.y)/w)**2;if(d>tb+20&&d<q.bot&&e2<1){c.k=R['Slump deposit'];c.v=-.1+.1*F.n3(x/60,y/60,z/40);return}}
   p.x=x;p.z=d;unfault(faults,p,y);const fold=(230*F.f2(x/2600,y/2600)+330*bump(x,.72*L,2100))*smooth(d,500,2300),sub=smooth(x,.1*L,.7*L),b=B.at(max(0,p.z+fold+(1-sub)*500*smooth(d,1300,3500)));c.k=B.kind[b];c.v=B.jv[b];c.r=B.jr[b]}}}},
'shelf-clinoforms':{name:'Prograding shelf and valleys',text:'Sea-level cycles build clinoforms from shelf to basin, with incised valleys, basin-floor fans and glacial valleys on top.',H:3600,water:80,freq:30,shot:.5,
 build(o){const {r,F,s,sand,flt,wet}=o,B=strata([[260,10,[['Sand',3],['Shale',3],['Siltstone',2]]],[1500,15,[['Shale',4],['Siltstone',3],['Sand',2]]],[600,18,[['Shale',5],['Marl',2]]],[500,20,[['Chalk',3],['Marl',2]]],[700,24,[['Sand',3],['Shale',3]]],[1500,60,[['Limestone',2],['Shale',2],['Dolomite',1]]]],r,sand);
  // Break positions and shelf levels of successive clinoform sets, young first.
  const N=26,sets=[];let x=.93*L,lv=250;for(let i=0;i<N;i++){const up=sin(i*.85+1)*.5+.5;sets.push({x:x+(r()-.5)*160,top:lv+80*(1-up),h:(330+60*sin(i*.6))*s,w:1150+420*up,k:r(),sand:up<.45});x-=L*.86/N*(.55+.9*r());lv+=14+22*r()}
  const val=Array.from({length:7},()=>({x:(.08+.7*r())*L,amp:260+300*r(),wave:1000+700*r(),ph:6*r(),half:170+260*r(),deep:45+70*r(),lv:floor(r()*N*.8)})),tv=[.24,.57,.79].map(a=>({x:(a+.06*r())*L,w:260+260*r(),d:190+150*r(),ph:6*r()})),fans=sets.filter(q=>q.sand).slice(0,9).map(q=>({x:q.x+1700+900*r(),w:900+700*r(),t:26+34*r()})),faults=spread(r,8,.03*L,.98*L).map((a,i)=>({x:a,z0:500,run:(i%2?-1:1)*(.4+.2*r()),slip:flt*(20+90*r()),grow:900,bend:240})),p={x:0,z:0};
  return {sea:(x,y)=>o.w+(170*smooth(x,.78*L,L)+8*F.f2(x/900,y/900))*wet,cell(x,y,z,sea,c){
   const d0=z-sea,n=F.n2(x/340,z/160);for(const t of tv){const e=(x-t.x-500*sin(y/2300+t.ph))/t.w;if(abs(e)<1&&d0<t.d*(1-e*e)**.75+10*n){const b=F.n2(x/420+t.x,(d0-.3*t.d*(1-e*e))/13);c.k=b>.1?R.Sand:R.Shale;c.v=.05*b;return}}
   p.x=x;p.z=d0;unfault(faults,p,y);const d=p.z,yy=260*sin(y/2700)+140*sin(y/900),floorB=1080+70*F.f2(x/2600,y/2600);
   if(d<190){const b=B.at(max(0,d));c.k=B.kind[b];c.v=B.jv[b];return}
   if(d<floorB){// Find the pair of surfaces around the point.
    let a=190,i=0,b=floorB;const surf=q=>min(floorB,q.top+q.h*(1/(1+exp(-(x-q.x-yy)/q.w*2.6)))*1.55-60*bump(x,q.x+yy+1500,900));let prev=190;for(i=0;i<N;i++){const h=max(prev,surf(sets[i]));if(d<h){b=h;a=prev;break}prev=h}if(i===N){a=prev;b=floorB}
    const q=sets[min(i,N-1)],t=(d-a)/max(4,b-a),below=x-q.x-yy,shelf=below<-300;if(mark.on){mark.B=B;mark.q=B.base(0)+(min(i,N-1)+clamp(t,0,.999))/N*(B.base(1)-B.base(0))}for(const v of val)if(v.lv===i){const e=belt(x,y,v);if(abs(e)<1&&below<0&&d<a+v.deep*(1-e*e)){c.k=F.n2(x/110,d/9)>-.35?R.Sand:R.Shale;c.v=.02;return}}
    const lay=F.n2(i*3.7+t*max(1,(b-a)/17),x/2600),clean=q.sand?.05:.42;c.k=lay>(shelf?clean-.1:below<900?clean+.12:clean+.38)?R.Sand:lay<-.35?R.Shale:R.Siltstone;c.v=.05*lay+(q.k-.5)*.05;c.r=.02*lay;if(o.gas&&c.k===R.Sand&&i%5===2&&abs(below)<700&&t<.6)c.k=R['Gas sand'];return}
   for(const g of fans){const e=(x-g.x)/g.w;if(abs(e)<1&&d-floorB<g.t*(1-e*e)){c.k=R.Sand;c.v=.01;return}}
   const b=B.at(B.base(1)+(d-floorB)*1.05+90*F.f2(p.x/2100,y/2100)*smooth(d-floorB,0,500));c.k=B.kind[b];c.v=B.jv[b];c.r=B.jr[b]}}}},
'subduction-margin':{name:'Subduction margin',text:'Stacked thrust slices above a sinking oceanic plate, with slope basins, seamounts and a hydrate layer under the seabed.',H:8000,water:1700,freq:12,shot:.55,
 build(o){const {r,F,s,sand,flt,wet}=o,B=strata([[500,20,[['Shale',5],['Sand',1.4],['Siltstone',2]]],[900,28,[['Sand',3],['Shale',4],['Siltstone',1]]],[900,34,[['Shale',5],['Volcanic ash',.5],['Marl',1]]],[500,30,[['Marl',2],['Chalk',2],['Shale',1]]],[6000,500,[['Oceanic crust',1]]]],r,sand);
  const n=9,T=spread(r,n,.13*L,.97*L),slice=T.map(x=>({x,slip:900,thrust:true,run:.9})),mount=[[.2,520,900],[.62,700,1100]].map(([a,h,w])=>({x:(a+.05*r())*L,h:h*s,w,y:mid+(r()-.5)*3000})),gb=Array.from({length:18},()=>({x:r()*L,run:(r()<.5?-1:1)*.4,slip:flt*(40+110*r())}));
  const plate=(x,y)=>{let z=3650+.27*x+90*F.f2(x/2300,y/2300);for(const m of mount)z-=m.h*bump(x,m.x,m.w)*bump(y,m.y,m.w*1.2);return z};
  return {sea:(x,y)=>{const w=smooth(x,.1*L,L);let z=o.w+(1650-1900*w)*wet;for(let i=0;i<n;i++)z-=110*bump(x,T[i]+260,330)*wet;return max(180,z+40*F.f2(x/900,y/900)*wet)},cell(x,y,z,sea,c){
   const d=z-sea,pl=plate(x,y),n0=F.n3(x/300,y/300,z/200);if(z>pl){const u=z-pl;let cut=0;for(const g of gb)if((x-g.x-g.run*u)*(g.run>0?1:-1)>0)cut+=g.slip*(g.run>0?1:-1)*.5;c.k=u<140&&F.n2(x/200,u/40)>.1?R['Volcanic ash']:R['Oceanic crust'];c.v=(u<1400?-.1*(1-u/1400):0)+.02*n0;return}
   const dec=pl-420-.02*x,toe=.12*L;if(z>dec||x<toe*.6){const b=B.at(max(0,B.base(3)-(pl-z)));c.k=B.kind[b];c.v=B.jv[b]-(x>toe?.05:0);c.r=B.jr[b];return}
   // Slope basins are ponded between the ridges.
   let i=0;const y0=480*sin(y/2900);while(i<n&&x>T[i]+y0)i++;const lo=i?T[i-1]+y0:0,hi=i<n?T[i]+y0:L*1.1,m=(x-lo)/(hi-lo),pond=330*s*sin(PI*clamp(m,0,1))**1.4*smooth(x,.2*L,.45*L);
   if(d<pond){const b=B.at(d*1.2+40*sin(m*3));c.k=B.kind[b];c.v=B.jv[b]+.0;c.r=B.jr[b]}
   else{// Imbricate slices: each thrust flattens downwards into the detachment.
    const H=max(400,dec-sea),q=clamp((dec-z)/H,0,1);let k=0,near=-1e9,next=1e9;for(let j=0;j<n;j++){const f=T[j]+y0+2100*(1-q)**1.7*(.75+.05*j);if(mark.on)mark.side(slice[j],x>f,900);if(f<=x&&f>near){near=f;k=j+1}else if(f>x&&f<next)next=f}
    const u=x-near,w=max(500,next-near),dip=.42+.035*k,fold=230*s*bump(u,.3*w,.4*w),b=B.at(clamp(2150-(dec-z)*.72*flt**.2-dip*0+u*dip*(near<0?0:1)*.75*(q*.6+.4)-fold+45*F.f2(x/1500,y/1500+z/1500)-120*k*.4,20,B.base(2)-1));c.k=B.kind[b];c.v=B.jv[b]+.07+.012*k;c.r=B.jr[b]+.02;if(abs(u)<26&&near>0){c.k=R.Shale;c.v=-.08}}
   const bsr=360+.03*(z-d-o.w)*-1;if(o.gas&&x>.3*L&&F.n2(x/1500,y/1500)>-.45){if(d>bsr-90&&d<=bsr)c.k=R['Hydrate-bearing sediment'];else if(d>bsr&&d<bsr+55)c.k=R['Gas cloud']}}}}},
'co2-store':{name:'CO₂ storage site',text:'A thick salt-water sand under a mudstone seal. Injected CO₂ climbs through gaps in thin mudstones and spreads below each one. Untick the fluids for the baseline survey.',H:2400,water:90,show:['CO2 sand','Limestone'],grows:'Plume size',freq:38,shot:.5,scale:.5,
 build(o){const {r,F,s,sand,flt,wet}=o,B=strata([[420,12,[['Shale',4],['Sand',2],['Siltstone',2]]],[380,15,[['Shale',5],['Siltstone',2]]],[170,20,[['Shale',5]]],[270,22,[['Sand',1]]],[420,18,[['Shale',5],['Siltstone',1],['Sand',1]]],[330,20,[['Chalk',3],['Marl',2]]],[900,45,[['Limestone',3],['Shale',2],['Dolomite',1]]]],r,sand),top=B.base(2),px=(.5+.04*(r()-.5))*L,py=mid;
  // Thin mudstones in the store. The CO2 below each one is a flat-based pool that thins away from the feeder.
  const mud=Array.from({length:8},(_,i)=>({u:i*31+4*(r()-.5),t:i?4+4*r():0,h:(11+13*r())*(i?1:1.5),R:(1500-95*i)*(.8+.4*r())*s,x:260*(r()-.5)-60*i,y:420*(r()-.5),gap:7*r()})),grown=mud.map((m,i)=>{const G=+o.gas,k=clamp(G*(1+.16*(7-i)/7)-.1*(7-i)/7,0,2);return {R:m.R*sqrt(k)+(k?1e-3:0)+1e-6,h:m.h*k**.35}}),crest=[[.5,.5,85,2100],[.16,.42,55,1500],[.86,.63,60,1400]],poly=spread(r,26,.01*L,.99*L).map((x,i)=>({x,z0:330,run:(i%2?-1:1)*(.45+.2*r()),slip:flt*(6+13*r()),grow:160,reach:380,bend:160})),deep=spread(r,5,.06*L,.95*L).map(x=>({x,z0:1080,run:(r()<.5?-1:1)*.5,slip:flt*(25+55*r()),grow:500,bend:260})),val=Array.from({length:5},()=>({x:r()*L,amp:220+260*r(),wave:900+600*r(),ph:6*r(),half:110+170*r(),deep:35+45*r()})),p={x:0,z:0};
  const rise=(x,y)=>{let a=26*F.f2(x/1700,y/1700);for(const [u,v,h,w] of crest)a+=h*s*bump(x,u*L,w)*bump(y,v*W,1.2*w);return a};
  return {sea:(x,y)=>o.w+(8*F.f2(x/900,y/900)+22*x/L)*wet,cell(x,y,z,sea,c){
   const d=z-sea;for(const v of val){const e=belt(x,y,v);if(abs(e)<1&&d<v.deep*(1-e*e)){c.k=F.n2(x/90+v.ph,d/7)>-.1?R.Sand:R.Shale;c.v=.02;return}}
   p.x=x;p.z=d;unfault(poly,p,y);if(d>950)unfault(deep,p,y);const up=rise(p.x,y)*smooth(d,120,800),q=p.z+up,b=B.at(max(0,q));c.k=B.kind[b];c.v=B.jv[b];c.r=B.jr[b];const u=q-top;
   if(u<0||u>270)return;c.k=R.Sand;c.v=.025*F.n3(x/300,y/300,u/14);c.r=0;
   const ex=x-px,ey=y-py;for(let i=0;i<mud.length;i++){const m=mud[i],w=m.u+3*F.f2(x/330+i*9,y/330),open=i&&F.n2(x/170+m.gap,y/170+i*5)>.62;if(i&&u>=w&&u<w+m.t&&!open&&(ex*ex+ey*ey>70*70)){c.k=R.Shale;c.v=.01;return}
    if(o.gas&&u>=w+m.t){const w2=grown[i],e2=((ex-m.x*(w2.R/m.R))/w2.R)**2+((ey-m.y*(w2.R/m.R))/(1.25*w2.R))**2,h=w2.h*(1-e2)+.12*(up-rise(px,py));if(e2<1.3&&h>1.5&&u<w+m.t+min(h,28)){c.k=R['CO2 sand'];c.r=0;return}}}
   if(o.gas&&u<235&&ex*ex+ey*ey<(45+20*F.n2(u/20,3))**2){c.k=R['CO2 sand'];c.v+=.07}}}}},
'wind-site':{name:'Offshore wind site',text:'The first 240 m below a shallow sea: sand banks, soft clay and peat in old river valleys, glacial till, deep tunnel valleys and chalk.',H:240,water:32,show:['Peat','Gas sand','Chalk'],freq:150,shot:.5,scale:.1,
 build(o){const {r,F,s,sand,flt,wet}=o,B=strata([[34,3,[['Sand',4],['Shale',2],['Siltstone',2]]],[45,5,[['Glacial till',5],['Sand',1]]],[70,3.2,[['Shale',4],['Sand',2],['Siltstone',2]]],[160,6,[['Chalk',4],['Marl',1]]]],r,sand),tv=[.2,.53,.83].map(a=>({x:(a+.07*(r()-.5))*L,w:(330+330*r())*s,d:(85+55*r())*s,ph:6*r(),amp:380+300*r(),wave:1700+900*r()})),riv=Array.from({length:6},(_,i)=>({x:(i+.2+.6*r())*L/6,amp:200+220*r(),wave:500+450*r(),ph:6*r(),half:70+140*r(),deep:9+12*r()})),bank=Array.from({length:7},(_,i)=>({x:(i+.5*r())*L/6.5,w:260+260*r(),h:5+7*r(),lean:.25*(r()-.3)})),push=Array.from({length:9},(_,i)=>({x:(.28+.027*i)*L+90*r(),run:-1.5,slip:flt*(5+8*r()),z0:12,up:1,reach:260,bend:120})),p={x:0,z:0};
  const relief=(x,y)=>{let a=0;for(const b of bank)a+=b.h*bump(x-b.lean*(y-mid),b.x,b.w)*(.8+.3*F.n2(y/2500,b.x));return a+.9*sin((x+.3*y+90*F.n2(x/900,y/900))/36)*smooth(a,2,6)};
  return {sea:(x,y)=>o.w+(9*x/L+3*F.f2(x/2600,y/2600)-relief(x,y)*.8)*wet,cell(x,y,z,sea,c){
   const flat=o.w+(9*x/L+3*F.f2(x/2600,y/2600))*wet,d=z-flat;if(d<1.2+1.2*F.f2(x/500,y/500)){c.k=R.Sand;c.v=.02+.03*F.n2((x+3*z)/40,z/2);return}
   for(const v of riv){const e=belt(x,y,v),b=v.deep*(1-e*e)**.8;if(abs(e)<1&&d<b){if(d>b-1.7){c.k=R.Peat;return}const n=F.n2(x/160+v.ph,d/2.2);c.k=n>.42?R.Sand:R.Shale;c.v=-.015;if(o.gas&&c.k===R.Sand&&d>4&&abs(e)<.6)c.k=R['Gas sand'];return}}
   for(const v of tv){const e=(x-v.x-v.amp*sin(y/v.wave+v.ph))/v.w;if(abs(e)<1){const b=v.d*(1-abs(e)**2.6)**.8*(.85+.3*F.n2(y/1500,v.ph));if(d>5&&d<b){const u=d/b,lay=F.n2(x/500+v.ph,(d-.35*b)/3.4);c.k=u>.8?(lay>.1?R['Glacial till']:R.Sand):u>.42?(lay>-.25?R.Sand:R.Siltstone):lay>.35?R.Sand:R.Shale;c.v=.03*lay+(u>.42?.03:0);return}}}
   p.x=x;p.z=d;const ice=smooth(x,.24*L,.3*L)*(1-smooth(x,.5*L,.56*L));if(ice>0&&d<130)unfault(push,p,y);
   const til=7*F.f2(x/700,y/700),fold=ice*13*s*sin((x+240*sin(y/1300))/115)*(1-smooth(d,60,125)),q=p.z+til*smooth(d,3,20)+(d>8?fold:0)+smooth(d,70,130)*(16*F.f2(x/2100,y/2100)+34*(x/L-.5)),b=B.at(max(0,q));c.k=B.kind[b];c.v=B.jv[b]*.8;c.r=B.jr[b];if(c.k===R['Glacial till']){c.v+=.09*F.n3(x/22,y/22,z/3);if(F.n3(x/9,y/9,z/2.2+40)>.8)c.v+=.25}}}}},
'geothermal-graben':{name:'Geothermal graben',text:'Hot water in karst limestone and in broken rock along the border faults of a graben, above fractured granite. Land surface with a weathered layer.',H:4600,water:0,show:['Karst limestone','Basement','Intrusion'],freq:24,shot:.45,land:true,
 build(o){const {r,F,s,sand,flt}=o,B=strata([[700,20,[['Sand',4],['Shale',3],['Siltstone',2]]],[700,22,[['Shale',4],['Marl',2],['Siltstone',1]]],[260,18,[['Marl',3],['Anhydrite',.6],['Shale',2]]],[480,34,[['Limestone',5],['Dolomite',2]]],[260,14,[['Shale',4],['Marl',1]]],[420,20,[['Sand',4],['Siltstone',1]]],[4000,400,[['Basement',1]]]],r,sand);
  const big=[[.2,.55,900],[.29,.5,420],[.84,-.55,800],[.75,-.5,380]].map(([a,run,k])=>({x:(a+.03*(r()-.5))*L,z0:60,run,slip:flt*k*(.85+.3*r()),tip:120,grow:1500,bend:380,zone:95+70*r(),reach:9000})),small=spread(r,9,.24*L,.8*L).map((x,i)=>({x,z0:500,run:(i%2?-1:1)*(.4+.2*r()),slip:flt*(40+110*r()),grow:700,reach:1400,bend:260,zone:35+25*r()})),all=[...big,...small],p={x:0,z:0},dyke=[.41,.6].map(a=>({x:(a+.05*r())*L,run:.1*(r()-.5),w:20+18*r(),top:2100+700*r()}));
  return {sea:(x,y)=>max(40,230-150*(1-smooth(x,.13*L,.27*L))*1-130*smooth(x,.76*L,.9*L)+26*F.f2(x/900,y/900)),air:true,cell(x,y,z,sea,c){
   const d=z-sea,wz=22+18*F.f2(x/500,y/500);if(d<wz){c.k=R['Weathered layer'];c.v=.2*F.n2(x/110,z/22+y/200);return}
   for(const q of dyke)if(d>q.top&&abs(x-q.x-q.run*(d-2500)-160*sin(y/1900))<q.w){c.k=R.Intrusion;return}
   p.x=x;p.z=d;unfault(all,p,y);let broken=0;for(const f of all){if(d<f.z0+150)continue;const plane=f.x+f.bend*sin(y/2300+f.x)+f.run*(d-f.z0);broken=max(broken,bump(x,plane,f.zone))}
   const q=p.z+(130*F.f2(x/2700,y/2700)-60)*s*smooth(d,100,1500),b=B.at(max(0,q));c.k=B.kind[b];c.v=B.jv[b];c.r=B.jr[b];
   // Hot water widened the joints of the limestone next to the faults and below its old land surface.
   const u=q-B.base(2);if(o.gas&&u>0&&u<480&&(c.k===R.Limestone||c.k===R.Dolomite)&&F.n3(x/150,y/150,z/45)+1.05*broken+.5*bump(u,60,90)>.72)c.k=R['Karst limestone'];
   if(c.k===R.Basement)c.v-=.13*broken+.05*max(0,F.n3(x/260,y/260,z/200));else c.v-=.07*broken}}}},
'ore-body':{name:'Hard rock with ore lenses',text:'Steeply folded volcanic rocks with dense sulphide lenses, a gabbro body, granite and dykes. For mineral exploration below land.',H:2600,water:0,show:['Massive sulphide','Intrusion','Granite'],freq:55,shot:.5,land:true,scale:.5,
 build(o){const {r,F,s,sand,flt}=o,B=strata([[700,60,[['Basalt',4],['Volcanic ash',2]]],[520,38,[['Volcanic ash',3],['Slate',2],['Basalt',1]]],[900,85,[['Basalt',4],['Slate',1]]],[700,42,[['Slate',4],['Volcanic ash',2]]],[900,90,[['Basalt',3],['Volcanic ash',1]]],[900,55,[['Slate',3],['Volcanic ash',2]]],[7000,400,[['Basement',1]]]],r,sand),ph=6*r(),shear=[[.33,.55,170],[.66,-.45,130],[.86,.6,110]].map(([a,run,k])=>({x:(a+.05*(r()-.5))*L,z0:-900,run,slip:flt*k,bend:260})),lens=Array.from({length:7},(_,i)=>({x:(.12+.125*i+.05*r())*L,y:i%2?mid:mid+(r()-.5)*2600,a:(150+190*r())*s,b:260+260*r(),t:(16+26*r())*s,at:B.base(1)+(i%3===1?1600:-20)+30*r()})),gab={x:(.56+.06*r())*L,y:mid,z:1250+250*r(),a:950*s,b:1300,t:330*s},gra={x:.05*L,w:1150*s,z:500},dyke=spread(r,5,.1*L,.95*L).map(x=>({x,run:.25*(r()-.5),w:9+10*r()})),p={x:0,z:0};
  const fold=(x,y,d)=>900+(620*sin((x+300*sin(y/2600)-.35*d)/760+ph)+260*sin((x-.2*d)/290+2*ph)+80*F.f2(x/700,y/700))*s+.75*d+1400*(F.n2(x/5200,1.3)+.35);
  return {sea:(x,y)=>max(15,60+18*F.f2(x/800,y/800)),air:true,cell(x,y,z,sea,c){
   const d=z-sea,wz=18+14*F.f2(x/300,y/300);if(d<wz){c.k=R['Weathered layer'];c.v=.45+.2*F.n2(x/90,y/90);return}
   for(const q of dyke)if(abs(x-q.x-q.run*d-60*sin(y/900))<q.w){c.k=R.Intrusion;return}
   const ga=((x-gab.x)/gab.a)**2+((y-gab.y)/gab.b)**2+((d-gab.z+.25*(x-gab.x)+40*F.f2(x/300,y/300))/gab.t)**2;if(ga<1){c.k=R.Intrusion;c.v=.03*F.n2(d/40,x/900);return}
   if(x-gra.x<gra.w*(.4+.6*smooth(d,0,1800))+90*F.n3(x/300,y/300,z/300)){c.k=R.Granite;return}
   p.x=x;p.z=d;unfault(shear,p,y);const q=max(0,fold(p.x,y,p.z)),b=B.at(q);
   if(o.gas)for(const l of lens){const e=((p.x-l.x)/l.a)**2+((y-l.y)/l.b)**2;if(e<1&&abs(q-l.at)<l.t*(1-e)*2.2){c.k=R['Massive sulphide'];c.v=.02*F.n3(x/40,y/40,z/20);return}}
   c.k=B.kind[b];c.v=B.jv[b]*.7;c.r=B.jr[b]}}}},
'salt-caverns':{name:'Salt dome with storage caverns',text:'Brine-filled caverns for hydrogen or gas storage inside a salt dome, with anhydrite rafts, a cap rock and dragged-up beds. The caverns are 50 to 100 m wide, so use a 2D line to see them.',H:2600,water:0,show:['Salt','Anhydrite','Brine cavern','Dolomite'],freq:32,shot:.32,land:true,scale:.5,
 build(o){const {r,F,s,sand,flt}=o,B=strata([[430,14,[['Sand',4],['Shale',3],['Siltstone',1]]],[330,16,[['Shale',5],['Marl',1]]],[300,18,[['Chalk',4],['Marl',1]]],[420,18,[['Shale',4],['Sand',2],['Siltstone',1]]],[380,24,[['Limestone',2],['Marl',2],['Anhydrite',.4]]],[420,30,[['Sand',4],['Shale',2]]],[1200,80,[['Dolomite',2],['Anhydrite',1],['Sand',1]]]],r,sand),dome={x:(.5+.04*(r()-.5))*L,top:330+120*r(),w:(1250+350*r())*s,base:2080},cav=Array.from({length:10},(_,i)=>({x:dome.x+((i%5)-2)*.2*dome.w+50*(r()-.5),y:mid+(i<5?0:420)+50*(r()-.5),z:dome.top+430+330*r(),h:110+110*r(),w:30+22*r()})),raft=Array.from({length:9},()=>({x:dome.x+(r()-.5)*1.5*dome.w,y:mid+(r()-.5)*2200,z:900+1000*r(),a:200+330*r(),dip:.9*(r()-.5),t:14+18*r()})),faults=[-1.35,-.6,-.2,.25,.65,1.3].map((a,i)=>({x:dome.x+a*dome.w,z0:40,run:(a<0?-1:1)*(i%2?-.5:.5),slip:flt*(25+55*r()),grow:260,reach:900,bend:140})),p={x:0,z:0};
  // Half width of the salt against depth: a head that leans over a narrower stem and a wide foot.
  const wall=(z,y)=>{const t=(z-dome.top)/(dome.base-dome.top);if(t<0)return 0;return dome.w*(sqrt(min(1,t/.13))*(1-.38*smooth(t,.12,.6))+1.5*smooth(t,.74,1)**2)*sqrt(max(0,1-((y-mid)/4300)**2))};
  return {sea:(x,y)=>max(15,45+12*F.f2(x/1100,y/1100)),air:true,cell(x,y,z,sea,c){
   const d=z-sea,wz=14+9*F.f2(x/500,y/500);if(d<wz){c.k=R['Weathered layer'];c.v=.1*F.n2(x/120,y/120);return}
   const w=wall(d+30*F.f2(x/500,y/500),y),a=abs(x-dome.x-90*sin(y/1500));
   if(d<dome.base&&a<w){if(o.gas)for(const q of cav){const e=(d-q.z)/q.h,rr=q.w*sqrt(max(0,1-e*e))*(1+.25*F.n2(d/28,q.x));if(abs(e)<1&&(x-q.x)**2+(y-q.y)**2<rr*rr){c.k=R['Brine cavern'];return}}
    if(d-dome.top<70+25*F.n2(x/200,y/200)&&a<.8*dome.w){c.k=R.Anhydrite;return}
    for(const q of raft){const u=(x-q.x)/q.a,v=(y-q.y)/(1.6*q.a);if(u*u+v*v<1&&abs(d-q.z-q.dip*(x-q.x)-50*F.n2(x/170,q.z))<q.t){c.k=R.Anhydrite;return}}
    c.k=R.Salt;return}
   p.x=x;p.z=d;unfault(faults,p,y);const near=max(0,a-min(w,.85*dome.w)),lift=(d<dome.base?1:0)*(d/dome.base)**.8*520*s*exp(-near/620)-230*s*bump(near,1900,1100)*smooth(d,300,1500),b=B.at(max(0,(d>dome.base?B.base(5)+d-dome.base+20*F.f2(x/1500,y/1500):min(B.base(5)-1,(p.z+lift+40*F.f2(x/2000,y/2000)*smooth(d,50,600))*B.base(5)/dome.base*1.0))));c.k=B.kind[b];c.v=B.jv[b];c.r=B.jr[b]}}}},
'own':{name:'Your own basin',text:'Mix the geology yourself: rocks, folds, tilt, faults, salt, channels, clinoforms, reefs, sills, slumps and gas traps. Without a mix, every seed draws another basin.',H:5000,water:200,show:['Salt','Gas sand','Reef','Intrusion'],freq:22,shot:.45,
 build(o){
  const {r,F,s,sand,flt,wet}=o,M=o.mix,thick=M.beds/50,fill=[
    [[['Shale',4],['Sand',3.2],['Siltstone',2]],[['Shale',5],['Sand',2.5],['Siltstone',2]],[['Shale',4],['Sand',3],['Marl',.6]],[['Shale',3],['Sand',3],['Coal',.5]]],
    [[['Shale',3],['Marl',3],['Limestone',1]],[['Limestone',4],['Marl',2],['Shale',1.5]],[['Chalk',3],['Marl',2]],[['Dolomite',3],['Limestone',2],['Anhydrite',.5]]],
    [[['Shale',4],['Sand',2.5],['Siltstone',2]],[['Marl',2],['Limestone',2],['Shale',3]],[['Shale',4],['Sand',3]],[['Limestone',3],['Dolomite',1.5],['Shale',1]]],
    [[['Shale',4],['Sand',2],['Volcanic ash',1]],[['Volcanic ash',2],['Shale',3],['Sand',1.5]],[['Basalt',4],['Volcanic ash',2]],[['Shale',4],['Sand',2.5],['Basalt',.7]]],
    [[['Shale',4],['Sand',2],['Marl',1]],[['Anhydrite',1.2],['Dolomite',2],['Marl',2]],[['Shale',3],['Sand',3]],[['Dolomite',2],['Anhydrite',1],['Limestone',2]]]][M.fill],
   Hs=[900,900,1000,1300],hs=[16,22,28,40],B=strata([...fill.map((mix,i)=>[Hs[i],hs[i]*thick,mix]),[1500,60*thick,[...fill[3],['Siltstone',2]]],[9000,900,[['Basement',1]]]],r,sand);
  // Up to two surfaces of erosion. Beds below each one are deformed more than the beds above it.
  const cuts=Array.from({length:M.erosion},(_,i)=>({z:(M.erosion===1?1000+700*r():650+1150*i+350*r()),ph:6*r(),a:60+90*r(),up:120+180*r()})),share=k=>k===cuts.length?1:k?.55:.1;
  const A=M.fold*s,wave=M.width,ph=6*r(),az=.25*(r()-.5),fold=(x,y)=>{const u=x+az*(y-mid)+350*sin(y/2600+ph);return A*(sin(2*PI*u/wave+ph)+.35*sin(2*PI*u/(.43*wave)+2.3*ph))*(1-.35*((y-mid)/mid)**2)},tilt=(M.tilt-200)/1000*s,lift=(x,y)=>fold(x,y)-tilt*(x-L/2);
  const swing=1.35*A+abs(tilt)*L/2,reachOf=max(1500,2.2*swing),faults=[];
  // Enough of the pile is missing below a surface of erosion for every crest, so no bed is stretched up to it.
  cuts.forEach((q,i)=>{q.up+=swing*(share(i+1)-share(i))+(i===cuts.length-1&&(M.normal||M.reverse)?flt*M.slip*(M.reverse?.3:1.1):0)});
  if(M.normal)spread(r,M.normal,.02*L,.98*L).forEach((x,i)=>{const e=M.listric?1:i%3===2?-1:r()<.75?1:-1;faults.push({x,z0:0,run:e*(M.listric?.9:.36+.26*r()),...(M.listric?{flat:3600+500*r()}:{}),slip:flt*(60+M.slip*(.5+r())),...(M.erosion?{}:{tip:100+200*r(),grow:1300+4*M.slip*flt}),bend:220*r(),y:mid+(r()-.5)*W*.5,ly:4200+3500*r(),up:1,...(M.listric?{reach:3500}:{})})});
  if(M.reverse)spread(r,M.reverse,.1*L,.92*L).forEach(x=>faults.push({x,z0:0,run:(r()<.75?1:-1)*(1+.7*r()),slip:-flt*(80+M.slip*(.5+r())),...(M.erosion?{}:{tip:200,grow:1300+4*M.slip*flt}),bend:200*r(),y:mid,ly:8000,up:1,reach:3800,heave:.45,thrust:true}));
  const late=faults.filter((_,i)=>i%2),zs=4050,salt=spread(r,M.salt,.08*L,.92*L).map(x=>({x:x+500*(r()-.5),y:mid+(r()-.5)*1800,top:M.head<25?1700+900*r():350+1100*r(),w:(260+260*r())*s,head:M.head/100*(1.1+1.4*r()),ly:3000+3500*r(),ph:6*r(),lean:(r()-.5)*M.head*9}));
  const ch=Array.from({length:M.channels},()=>({x:r()*L,amp:250+550*r(),wave:800+900*r(),ph:6*r(),half:130+280*r(),at:120+2500*r(),deep:18+65*r(),mud:r()<.35}));
  const clino={from:950+300*r(),to:1900+300*r(),h:6.5*M.clinoforms*s,x0:(.12+.12*r())*L,go:3.6+2.2*r(),w:420+260*r()};
  const reef=Array.from({length:M.reefs},()=>({x:(.06+.88*r())*L,y:mid+(r()-.5)*3600,a:380+620*r(),h:130+240*r(),at:B.base(0)+60+500*r()}));
  const sill=Array.from({length:M.sills},()=>({x:(.08+.84*r())*L,y:mid+(r()-.5)*3000,a:700+1500*r(),z:1700+2300*r(),t:22+50*r(),rise:160+420*r()})),slump=Array.from({length:M.slumps},()=>({x:(.15+.6*r())*L,w:(.16+.2*r())*L,at:200+900*r(),h:90+150*r()}));
  const p={x:0,z:0};
  // Carries a point back to where its bed was laid down and returns its place in the pile of beds.
  const place=(x,y,d)=>{
   let k=0;while(k<cuts.length&&d>cuts[k].z+cuts[k].a*F.f2(x/1700+cuts[k].ph,y/1700))k++;
   const f=share(k);p.x=x;p.z=d;let arch=0;for(const q of salt){const e=(x-q.x-q.lean*.5)/(q.w+650),v=bump(y,q.y,q.ly);arch+=v*(420*s*exp(-e*e)-190*s*(bump(x,q.x-2000,900)+bump(x,q.x+2000,900)))*smooth(d,150,1900)}
   if(f===1)unfault(faults,p,y);else if(f>.3)unfault(late,p,y);
   const grow=cuts.length?1:smooth(d,0,reachOf);let q=p.z+lift(p.x,y)*f*grow+arch*f+26*F.f2(p.x/1500,y/1500)*smooth(d,20,400);for(let i=0;i<k;i++)q+=cuts[i].up;
   if(M.clinoforms){const a=clino.from-1.3*clino.h,b=clino.to+1.3*clino.h;if(q>a-clino.h&&q<b+clino.h){
    // Depth of a bed over a front that moves out with time. The bed at this depth is found by halving.
    let lo=q-.6*clino.h,hi=q+.6*clino.h;for(let i=0;i<9;i++){const m=(lo+hi)/2,t=smooth(m,a,clino.from+.3*clino.h)*(1-smooth(m,clino.to-.3*clino.h,b));if(m+t*clino.h*(1/(1+exp(-(p.x-clino.x0-clino.go*(clino.to-m)*2.2)/clino.w))-.5)<q)lo=m;else hi=m}q=(lo+hi)/2}}
   return max(0,q);
  };
  // Gas fills the crest of a fold down to a level contact.
  const gas=Array.from({length:M.gas},(_,i)=>{const g=420+(2300*(i+.2+.6*r()))/M.gas,h=70+120*r();let x=0,z=1e9;const from=r();for(let n=0;n<40;n++){const u=((n+.5)/40)*L,w=abs(u/L-from)*900;let a=60,b=4200;for(let k=0;k<18;k++){const m=(a+b)/2;if(place(u,mid,m)<g)a=m;else b=m}if(a+w<z){z=a+w;x=u}}const w=abs(x/L-from)*900;return {g,h,x,contact:z-w+45+80*r()}}),held=(x,y,d,q)=>{for(const g of gas)if(abs(q-g.g)<g.h&&d<g.contact-70*(((x-g.x)/1900)**4+((y-mid)/1700)**4))return true;return false};
  return {sea:(x,y)=>o.w+(o.w>400?.05*(x-L/2)*wet:0)+min(40,.18*o.w+4)*F.f2(x/1900,y/1900),cell(x,y,z,sea,c){
   const d=z-sea,n=salt.length?F.n3(x/380,y/380,z/250)+.5*F.n3(x/160,y/160,z/105):0;
   if(salt.length){let inside=d>zs-110-80*F.f2(x/900,y/900)&&d<zs+60;for(const q of salt){const wy=bump(y,q.y,q.ly);if(wy<.15||inside)continue;const t=(d-q.top-30*n)/(zs-q.top);if(t<0||t>1)continue;const w=q.w*sqrt(wy)*(1+q.head*2.2*exp(-(((t-.07)/.1)**2))+1.3*smooth(t,.74,1)),lid=sqrt(min(1,t/.045));if(abs(x-q.x-q.lean*(1-t)+55*n)<w*lid)inside=true}
    if(inside){c.k=F.n2((d+80*sin(x/330))/65,x/900)>.66?R.Anhydrite:R.Salt;return}}
   for(const q of sill){const u=(x-q.x)/q.a,v=(y-q.y)/(1.5*q.a),e=u*u+v*v;if(e<1&&abs(d-q.z+q.rise*smooth(sqrt(e),.45,1)-40*F.f2(x/700,y/700))<q.t*sqrt(1-e*e)){c.k=R.Intrusion;return}}
   const q=place(x,y,d);
   for(const u of slump){const e=(p.x-u.x)/u.w;if(abs(e)<1&&q>u.at&&q<u.at+u.h*sqrt(1-e*e)*(1+.3*F.n2(x/260,y/400))){c.k=R['Slump deposit'];c.v=.09*F.n3(x/130,y/130,z/34);return}}
   for(const u of reef){const e=((p.x-u.x)/u.a)**2+((y-u.y)/(1.3*u.a))**2;if(e<1&&q<u.at&&q>u.at-u.h*(1-e)**.6){c.k=R.Reef;c.v=.07*F.n3(x/110,y/110,z/40);return}}
   for(const h of ch){const e=belt(p.x,y,h);if(abs(e)<1&&q>h.at&&q<h.at+h.deep*(1-e*e)*1.5){c.k=h.mud?R.Shale:R.Sand;c.v=.02*F.n3(x/120,y/120,z/9);if(o.gas&&c.k===R.Sand)if(held(x,y,d,q))c.k=R['Gas sand'];return}}
   const b=B.at(q);c.k=B.kind[b];c.v=B.jv[b];c.r=B.jr[b];if(o.gas&&c.k===R.Sand&&held(x,y,d,q))c.k=R['Gas sand']}}}},
'grown-shelf':{name:'Shelf grown through time',text:'A river, a sinking floor and a sea that rises and falls build this basin step by step: delta lobes, clinoforms, cut surfaces and sands on the deep floor. Structure sets how far the sea swings. Every seed is another history.',H:2300,water:60,scale:.5,show:['Sand','Gas sand','Slump deposit','Coal'],freq:38,shot:.45,
 build(o){const {r,s,sand}=o;return grown(o,'shelf',{a1:55*s,a2:20*s,p1:700+700*r(),p2:180+160*r(),supply:3.2+2.6*r(),deep:600+300*r(),sag0:15+20*r(),sag1:65+60*r(),sand:clamp(.45*sand,.05,.9),wander:.9,seed:1+floor(1e6*r())})}},
'buried-platform':{name:'Reef platform buried by a delta',text:'Limestone keeps up with the sea and grows a steep edge while the river is weak. Then the delta arrives, fills the basin beside the platform and covers it.',H:2100,water:60,scale:.5,show:['Reef','Limestone','Gas sand','Sand'],freq:38,shot:.45,
 build(o){const {r,s,sand}=o;return grown(o,'mixed',{a1:30*s,a2:14*s,p1:800+500*r(),p2:200+120*r(),supply:2.8+1.6*r(),edge:.3+.14*r(),late:.42+.16*r(),carbonate:150+60*r(),deep:450+200*r(),sand:clamp(.45*sand,.05,.9),wander:.9,seed:1+floor(1e6*r())})}},
'grown-minibasins':{name:'Minibasins grown on salt',text:'Sediment loads a thick layer of salt. The salt flows away below it and rises beside it, and walls, stocks, minibasins and turtle folds form by themselves. Structure sets the thickness of the salt.',H:4600,water:120,show:['Salt','Gas sand','Sand'],freq:24,shot:.45,
 build(o){const {r,s,sand}=o;return grown(o,'salt',{L:20000,W:15000,nodes:129,salt:(900+500*r())*s,flow:.9+1.3*r(),supply:3+1.2*r(),deep:700+400*r(),a1:30+30*r(),a2:15,p1:900+500*r(),p2:200+120*r(),sand:clamp(.42*sand,.05,.9),wander:.9,seed:1+floor(1e6*r())})}},
'layered-salt':{name:'Carbonates below layered salt',text:'Lake carbonates on rift highs below two kilometres of folded halite, anhydrite and potash salts, with carbonate rafts and channels above. Structure sets how strongly the salt is folded.',H:7000,water:2100,show:['Salt','Reef','Gas sand'],freq:18,shot:.52,
 build(o){const {r,F,s,sand,flt,wet}=o,above=strata([[520,15,[['Shale',5],['Siltstone',2],['Sand',.6]]],[620,18,[['Shale',4],['Marl',2],['Sand',1.2]]],[1300,24,[['Marl',4],['Shale',2],['Limestone',1]]]],r,sand),reef=strata([[230,14,[['Reef',4],['Limestone',2],['Marl',.5]]],[60,8,[['Shale',3],['Marl',2]]],[260,20,[['Limestone',4],['Karst limestone',1],['Marl',.6]]],[900,26,[['Shale',4],['Siltstone',2],['Sand',1.5]]],[500,45,[['Basalt',5],['Volcanic ash',1]]],[3000,350,[['Basement',1]]]],r,sand);
  // The evaporites: thick halite below, many thin beds above. [name, share, change of Vp and density]: potash salts are slow and light.
  const ev=[];{let z=0;while(z<2600){const low=z>1650,u=r();let t,k=R.Salt,v=0,d=0;if(!low&&u<.3){t=16+44*r();k=R.Anhydrite}else if(!low&&u<.52){t=14+42*r();v=-.13;d=-.23}else if(!low&&u<.6){t=10+24*r();v=-.24;d=-.21}else t=low?120+200*r():26+90*r();z+=t;ev.push([z,k,v,d])}}
  const seat=q=>{let a=0,b=ev.length-1;while(a<b){const m=a+b>>1;ev[m][0]>q?b=m:a=m+1}return ev[a]};
  const high=[{x:(.3+.05*(r()-.5))*L,w:1900,h:430},{x:(.68+.05*(r()-.5))*L,w:1500,h:330}],faults=spread(r,8,.03*L,.98*L).map((x,i)=>({x,z0:0,run:(i%2?-1:1)*(.35+.2*r()),slip:flt*(60+130*r()),bend:260,grow:700,up:1}));
  const wall=[.13,.5,.86].map(a=>({x:(a+.05*(r()-.5))*L,w:650+350*r(),h:650+450*r(),y:mid+(r()-.5)*2500,wy:2600+2600*r()})),raft=Array.from({length:6},(_,i)=>({x:(i+.2+.6*r())/6*L,w:480+520*r(),t:150+130*r(),tilt:.18*(r()-.5)})),ch=Array.from({length:8},()=>({x:r()*L,amp:380+300*r(),wave:900+700*r(),ph:6*r(),half:170+190*r(),at:160+950*r(),deep:40+45*r(),mud:r()<.3})),p={x:0,z:0},len=2100+700*r(),ph=6*r();
  return {sea:(x,y)=>o.w+(55*F.f2(x/2200,y/2200)-60*wall.reduce((a,q)=>a+bump(x,q.x,1.5*q.w)*bump(y,q.y,q.wy),0))*wet,cell(x,y,z,sea,c){
   const d=z-sea;let lift=0;for(const q of wall)lift+=q.h*s*bump(x,q.x,q.w)*bump(y,q.y,q.wy);const top=1750-lift+90*F.f2(x/1700,y/1700),base=3560-high.reduce((a,q)=>a+q.h*.55*bump(x,q.x,1.2*q.w),0)+45*F.f2(x/2600,y/2600);
   if(d>base){// Rift blocks: the lake carbonates are thickest on the highs, the rift fill in the lows.
    p.x=x;p.z=d-base;unfault(faults,p,y);let up=0;for(const q of high)up+=q.h*bump(x,q.x,q.w);const crest=clamp(up/330,0,1.2),q=max(0,p.z);if(d-base<16){c.k=R.Anhydrite;return}
    // Build-ups of carbonate stand on the highs, with clinoforms on their sides.
    const thick=70+190*crest,u=q/thick*230+(crest>.3&&q<thick?26*sin(x/140+q/16):0),b=reef.at(q<thick?clamp(u,0,229):230+(q-thick)*(1.3-.35*crest));c.k=reef.kind[b];c.v=reef.jv[b];c.r=reef.jr[b];if(q<thick&&F.n3(x/150,y/150,d/26)>.42){c.v-=.09;c.r-=.03}if(o.gas&&(c.k===R.Reef||c.k===R.Limestone||c.k===R['Karst limestone'])&&d<base+190&&crest>.35&&d<3480){c.v-=.035;c.r-=.03}return}
   if(d>top){const t=(d-top)/(base-top),q=t*2400,bend=s*exp(-(((t-.34)/.3)**2))*(230*sin(6.283*x/len+ph+1.2*F.n2(x/2900,y/2300))+110*sin(6.283*x/(.43*len)+2*ph+F.n2(y/1700,3)))+120*lift/900*(1-t),e=seat(clamp(q+bend*(1+.3*F.n2(x/800,y/800)),0,2590));c.k=e[1];c.v=e[2];c.r=e[3];return}
   for(const q of raft){const u=(x-q.x-300*sin(y/2300))/q.w,h=top-d+q.tilt*(x-q.x);if(abs(u)<1&&h>0&&h<q.t*(1-u**6)){const n=F.n2(x/900,(d+q.tilt*x)/20);c.k=n>.35?R.Marl:n<-.45?R.Dolomite:R.Limestone;c.v=.05*n;return}}
   const q=max(0,d*1750/top*(1-.0*lift)+30*F.f2(x/1500,y/1500)*smooth(d,120,900));for(const h of ch){const e=belt(x,y,h);if(abs(e)<1&&q>h.at&&q<h.at+h.deep*(1-e*e)){c.k=h.mud?R.Shale:o.gas&&lift>250?R['Gas sand']:R.Sand;return}}
   const b=above.at(q);c.k=above.kind[b];c.v=above.jv[b];c.r=above.jr[b]}}}},
'drift':{name:'Contourite drift and sediment waves',text:'Deep currents along a slope build a mound beside a moat and fields of climbing sediment waves. Slumps, coral mounds, gas pipes, pockmarks and hydrate lie in and above it.',H:3300,water:900,show:['Slump deposit','Reef','Gas cloud','Hydrate-bearing sediment'],freq:32,shot:.55,
 build(o){const {r,F,s,sand,flt,wet}=o,B=strata([[260,7,[['Shale',5],['Siltstone',4]]],[420,8,[['Siltstone',4],['Shale',4],['Sand',.7]]],[380,9,[['Shale',5],['Siltstone',2]]],[450,12,[['Sand',2.4],['Shale',3],['Siltstone',1]]],[700,18,[['Marl',3],['Shale',3],['Limestone',.7]]],[1500,45,[['Limestone',2],['Marl',1.5]]]],r,sand);
  const moat=(.3+.05*(r()-.5))*L,far=(.66+.04*(r()-.5))*L,peak=moat+1900+500*r(),wl=1050+350*r(),ph=6*r(),slump=[{at:470,x0:.02*L,x1:.27*L,t:120},{at:760,x0:.52*L,x1:.98*L,t:95}],pipes=[.2,.47,.58,.78].map(a=>({x:(a+.05*(r()-.5))*L,y:mid+(r()-.5)*(r()<.6?120:2600),w:70+70*r(),bot:900+500*r()})),coral=Array.from({length:5},()=>({x:moat-1700+1100*r(),y:mid+(r()-.5)*(r()<.5?200:W*.5),w:130+130*r(),h:55+70*r()})),deep=spread(r,7,.04*L,.97*L).map(x=>({x,z0:900,run:(r()<.5?-1:1)*(.4+.2*r()),slip:flt*(35+80*r()),grow:500,bend:240}));
  const poly=Array.from({length:40},(_,i)=>({x:(i+.2+.6*r())/40*L,z0:680,run:(r()<.5?-1:1)*(.3+.25*r()),slip:flt*(8+12*r()),reach:240,grow:50})),p={x:0,z:0},way=y=>420*sin(y/3100+ph);
  // Height of the drift above a plain slope. It grows upward from 900 m below the seabed.
  const mound=(x,y)=>{const u=x-way(y);return s*(330*bump(u,peak,1500)*(u<peak?smooth(u,moat+150,peak):1)-150*bump(u,moat,430)+70*bump(u,far,2200))};
  return {sea:(x,y)=>o.w+(780*smooth(x,0,.52*L)+260*smooth(x,.4*L,L)-mound(x,y)+9*F.f2(x/700,y/700)-pipes.reduce((a,q)=>a-24*exp(-((x-q.x)**2+(y-q.y)**2)/(2.4*q.w)**2),0))*wet,cell(x,y,z,sea,c){
   const d=z-sea,u=x-way(y),M=mound(x,y);
   for(const q of coral){const e=((x-q.x)**2+(y-q.y)**2)/q.w**2;if(e<1){const h=q.h*(1-e);if(d>18&&d<18+h){c.k=R.Reef;c.v=-.22+.08*F.n3(x/40,y/40,z/12);return}}}
   for(const q of slump){const a=q.at+22*F.f2(x/700,y/700),t=q.t*smooth(x,q.x0,q.x0+500)*(1-smooth(x,q.x1-900,q.x1))*(1+.45*F.n2(x/190,y/260));if(d>a&&d<a+t){c.k=R['Slump deposit'];c.v=.1*F.n3(x/95,y/95,z/20);c.r=.03*F.n2(x/80,z/18);return}}
   p.x=x;p.z=d;unfault(poly,p,y);unfault(deep,p,y);
   // Layers below the mound flatten with depth: the drift is old mud that the current kept in one place.
   const g=1-smooth(p.z,0,980),wave=smooth(u,peak-300,peak+900)*(1-smooth(u,.9*L,1.02*L))*(smooth(p.z,0,60)*.35+.65)*(1-smooth(p.z,560,900)),climb=46*s*sin(6.283*(u+1.15*p.z)/wl+1.1*F.n2(x/2600,y/1900))+13*s*sin(6.283*(u+1.15*p.z)/(.47*wl));
   let q=p.z-M*(1-g)*smooth(p.z,0,980)+wave*climb+34*F.f2(x/2300,y/2300)*smooth(p.z,150,1300);q=max(0,q*(1-.16*clamp(M/330,-.6,1)*(1-smooth(p.z,300,1200))));const b=B.at(q);c.k=B.kind[b];c.v=B.jv[b];c.r=B.jr[b];
   if(u>moat-430&&u<moat+500&&d<620&&F.n2(d/16,2)>-.1&&c.k!==R.Shale){c.k=R.Sand}
   if(o.gas){for(const h of pipes){const e=((x-h.x+22*F.n2(z/90,h.x))/h.w)**2+((y-h.y)/h.w)**2;if(e<1&&d<h.bot){c.k=d<190?R['Hydrate-bearing sediment']:R['Gas cloud'];c.v=.05*F.n3(x/50,y/50,z/30);return}}
    const bsr=215+.05*(sea-o.w);if(u>moat+700&&u<far+900){if(d>bsr-50&&d<=bsr&&c.k!==R.Sand)c.k=R['Hydrate-bearing sediment'];else if(d>bsr&&d<bsr+26*(1+.8*F.n2(x/600,y/600)))c.k=R['Gas cloud']}}}}}},
'shale-play':{name:'Shale play with broken zones',text:'Thin flat beds on land with a slow, light source shale between limestones. Caves have collapsed below it, and strike-slip faults and swarms of fractures cut it. Small faults are what a survey must see here.',H:3600,water:0,show:['Karst limestone','Sand','Coal'],freq:34,shot:.52,land:true,
 build(o){const {r,F,s,sand,flt}=o,B=strata([[620,10,[['Shale',4],['Sand',2.4],['Siltstone',2],['Coal',.35]]],[640,11,[['Siltstone',3],['Shale',3],['Sand',1.4]]],[420,13,[['Limestone',2.4],['Shale',2],['Marl',2]]],[300,9,[['Shale',4],['Siltstone',2],['Marl',1]]],[48,9,[['Limestone',5],['Marl',1]]],[115,7,[['Shale',6],['Marl',1.2],['Siltstone',.6]]],[70,10,[['Limestone',4],['Dolomite',1]]],[640,20,[['Dolomite',4],['Limestone',3]]],[160,14,[['Sand',3],['Shale',1]]],[3000,350,[['Granite',1]]]],r,sand),play=B.base(4),end=B.base(5),floor0=B.base(7);
  // A strike-slip zone opens upward like a flower. Slip across it is small and changes sign.
  const zone=[.24,.71].map(a=>({x:(a+.06*(r()-.5))*L,w:120+90*r(),sag:flt*(38+34*r()),dir:.22*(r()-.5)})),small=spread(r,13,.02*L,.98*L).map((x,i)=>({x,z0:900,run:(i%2?-1:1)*(.12+.16*r()),slip:flt*(9+22*r()),grow:350,bend:500})),pits=Array.from({length:9},()=>({x:r()*L,y:mid+(r()-.5)*(r()<.5?260:W*.8),w:140+170*r(),drop:(40+70*r())*s,up:700+900*r()})),swarm=Array.from({length:14},()=>({x:r()*L,w:30+45*r(),dir:.55,up:120+260*r(),k:.04+.05*r()})),rivers=Array.from({length:6},()=>({x:r()*L,amp:350+350*r(),wave:700+700*r(),ph:6*r(),half:130+170*r(),at:150+950*r(),deep:16+20*r(),mud:r()<.35})),p={x:0,z:0};
  return {sea:(x,y)=>max(30,150+55*F.f2(x/1500,y/1500)+80*F.n2(x/3600,y/3600)),air:true,cell(x,y,z,sea,c){
   const wz=22+16*F.f2(x/420,y/420);if(z-sea<wz){c.k=R['Weathered layer'];c.v=.2*F.n2(x/90,z/18+y/150);return}
   p.x=x;p.z=z-140;let broken=0;
   for(const f of zone){const up=clamp((floor0+300-p.z)/2600,0,1),u=(x-f.x-f.dir*(y-mid))/(f.w*(.35+3.1*up)),e=abs(u);if(e<1){p.z-=f.sag*(1-u*u)*(1+.5*sin(y/900+f.x))+(e<.12?6:0);if(e<.09||abs(e-.62)<.05)broken=max(broken,.11)}}
   unfault(small,p,y);const q0=p.z+s*(95*F.f2(x/3300,y/3300)+.018*(x-L/2));let q=q0;
   for(const h of pits){const e=((x-h.x)**2+(y-h.y)**2)/h.w**2;if(e<1){const t=smooth(q0,floor0+260-h.up,floor0-60)*(1-smooth(q0,floor0+90,floor0+360)),k=h.drop*t*(1-e);q-=k;if(t>.25&&e<.95-.6*smooth(floor0-q0,-50,h.up)+.3*F.n2(q0/45,h.x+(x>h.x?9:0))&&q0>end&&q0<floor0+200&&F.n3(x/45,y/45,z/20)>-.15){c.k=R['Karst limestone'];c.v=-.1+.12*F.n3(x/50,y/50,z/22);return}if(e<.8)broken=max(broken,.05*t)}}
   q=max(0,q);for(const f of swarm){const e=(x-f.x-f.dir*(y-mid)-9*F.n2(q/60,f.x))/f.w;if(abs(e)<1&&q>play-f.up&&q<end+f.up)broken=max(broken,f.k*(1-e*e)*smooth(q,play-f.up,play)*(1-smooth(q,end,end+f.up)))}
   for(const h of rivers){const e=belt(x,y,h);if(abs(e)<1&&q>h.at&&q<h.at+h.deep*(1-e*e)){c.k=h.mud?R.Shale:R.Sand;return}}
   const b=B.at(q);c.k=B.kind[b];c.v=B.jv[b];c.r=B.jr[b];if(q>play&&q<end&&c.k===R.Shale){const rich=.6+.4*F.n2(x/2600,y/2600);c.v-=.13*rich*(o.gas?1.15:1);c.r-=.075*rich}c.v-=broken;c.r-=.25*broken}}}},
'arctic-shelf':{name:'Arctic shelf with permafrost',text:'Ground that froze on land and was drowned by the sea: a fast, uneven lid that thins offshore and has thawed below old rivers. Hydrate and gas lie under it, and ice has ploughed the seabed.',H:2400,water:45,scale:.5,show:['Frozen ground','Hydrate-bearing sediment','Gas cloud'],freq:38,shot:.45,
 build(o){const {r,F,s,sand,flt,wet}=o,B=strata([[150,8,[['Shale',4],['Siltstone',3],['Sand',2]]],[420,13,[['Sand',4],['Shale',3],['Siltstone',2],['Coal',.3]]],[480,15,[['Shale',4],['Sand',3],['Siltstone',2]]],[560,18,[['Shale',5],['Sand',2.2]]],[600,24,[['Sand',3],['Shale',3],['Coal',.4]]],[900,40,[['Limestone',3],['Dolomite',2],['Shale',1]]]],r,sand),talik=[.16,.36,.52].map(a=>({x:(a+.06*(r()-.5))*L,w:180+230*r(),ph:6*r(),amp:260+260*r(),deep:.55+.6*r()})),scour=Array.from({length:46},()=>({x:r()*L*1.1-.05*L,y:r()*W,dir:1.6*(r()-.5),w:14+26*r(),h:3+7*r()})),mound=Array.from({length:6},()=>({x:(.08+.55*r())*L,y:mid+(r()-.5)*(r()<.6?160:W*.7),w:70+90*r(),h:12+22*r()})),faults=spread(r,11,.02*L,.98*L).map((x,i)=>({x,z0:330,run:(i%2?-1:1)*(.35+.25*r()),slip:flt*(22+75*r()),grow:600,bend:230})),rivers=Array.from({length:9},()=>({x:r()*L,amp:300+300*r(),wave:700+700*r(),ph:6*r(),half:120+190*r(),at:180+1100*r(),deep:18+26*r(),mud:r()<.3})),p={x:0,z:0},stop=(.6+.08*(r()-.5))*L;
  // Base of the frozen ground: deep below the old coast, gone offshore, lifted where rivers ran.
  const ice=(x,y)=>{let b=s*(470*(1-smooth(x,.05*L,stop))+34*F.f2(x/800,y/800)+22*F.n2(x/170,y/170));for(const t of talik){const e=(x-t.x-t.amp*sin(y/1900+t.ph))/t.w;b*=1-t.deep*exp(-e*e)}return b};
  return {sea:(x,y)=>{let a=o.w+(34*smooth(x,0,L)+4*F.f2(x/900,y/900))*wet;for(const q of scour){const e=(x-q.x-q.dir*(y-mid))/q.w;if(abs(e)<2.4)a+=q.h*(exp(-e*e)-.45*exp(-((abs(e)-1.5)**2)*5))}for(const q of mound)a-=min(.5*o.w,q.h)*exp(-(((x-q.x)**2+(y-q.y)**2)/q.w**2));return max(9,a)},cell(x,y,z,sea,c){
   const d=z-sea,base=ice(x,y),top=14+10*F.f2(x/260,y/260)+70*smooth(x,.2*L,stop);p.x=x;p.z=d;unfault(faults,p,y);
   const q=max(0,p.z+.035*(L-x)*smooth(d,20,500)-60+s*(70*F.f2(x/2600,y/2600)+150*bump(x,.72*L,1500))*smooth(d,60,900));let b=B.at(q);c.k=B.kind[b];c.v=B.jv[b];c.r=B.jr[b];
   // Steps of the old delta between 500 and 800 m.
   if(q>520&&q<860){const w=520+340*((q-520)/340),k=F.n2((x-8.5*(w-520)+160*F.n2(x/1900,y/1500))/430+40,2.5);c.k=k>.16?R.Sand:k>-.2?R.Siltstone:R.Shale;c.v=.05*k}
   for(const h of rivers){const e=belt(x,y,h);if(abs(e)<1&&q>h.at&&q<h.at+h.deep*(1-e*e)){c.k=h.mud?R.Shale:R.Sand;c.v=0;break}}
   if(d>top&&d<base){const soft=c.k===R.Shale?-.2:c.k===R.Siltstone?-.09:c.k===R.Coal?-.25:0;c.k=R['Frozen ground'];c.v=soft+.5*c.v+.05*F.n3(x/130,y/130,z/18)-.16*smooth(d/base,.72,1);c.r=.1*soft;return}
   if(!o.gas)return;const frozen=clamp(base/140,0,1),floorH=base+(360+40*F.f2(x/1500,y/1500))*frozen;
   if(frozen>.25&&c.k===R.Sand&&d>base&&d<floorH&&F.n2(x/900,q/200+y/900)>-.45){c.k=R['Hydrate-bearing sediment'];c.v=.16;return}
   if(frozen>.25&&d>=floorH&&d<floorH+26&&F.n2(x/500,y/500+3)>-.2){c.k=c.k===R.Sand?R['Gas sand']:R['Gas cloud'];return}
   for(const t of talik){const e=(x-t.x-t.amp*sin(y/1900+t.ph))/(t.w*(.35+.4*clamp(d/700,0,1)));if(abs(e)<1&&d<800&&d>12&&F.n3(x/70,y/70,z/50)>-.1){c.k=R['Gas cloud'];c.v=.02;return}}}}}},
'desert-carbonates':{name:'Carbonates under a dune sea',text:'Dunes over a hundred metres high on salt flats, sinkholes and wadis, then four kilometres of limestone, dolomite and anhydrite with low, wide domes that hold oil and gas. Hard to see through the dunes.',H:3900,water:0,show:['Dune sand','Anhydrite','Karst limestone','Gas sand'],freq:28,shot:.4,land:true,
 build(o){const {r,F,s,sand,flt}=o,B=strata([[90,9,[['Anhydrite',1],['Marl',3],['Sand',2]]],[330,15,[['Limestone',4],['Marl',3],['Dolomite',1]]],[170,13,[['Shale',4],['Marl',3]]],[420,17,[['Limestone',5],['Marl',2],['Chalk',1]]],[330,16,[['Shale',3],['Sand',2.4],['Limestone',2]]],[560,20,[['Limestone',4],['Dolomite',2],['Marl',1]]],[190,17,[['Anhydrite',5],['Dolomite',1]]],[330,13,[['Limestone',4],['Dolomite',3],['Anhydrite',.7]]],[520,22,[['Shale',3],['Marl',2],['Limestone',2]]],[620,26,[['Dolomite',4],['Anhydrite',1.6],['Limestone',1]]],[1600,50,[['Sand',4],['Shale',3],['Siltstone',1]]]],r,sand),trap=B.base(6),low=B.base(7);
  const dune=Array.from({length:10},(_,i)=>({x:(i+.15+.7*r())*L/10,h:55+95*r(),w:330+300*r(),ph:6*r()})),hole=Array.from({length:10},()=>({x:r()*L,y:mid+(r()-.5)*(r()<.6?240:W*.8),w:50+110*r(),drop:20+55*r(),deep:130+190*r()})),wadi=Array.from({length:4},()=>({x:r()*L,amp:380+300*r(),wave:800+600*r(),ph:6*r(),half:90+150*r(),deep:22+30*r()})),dome=[{x:(.3+.06*(r()-.5))*L,w:1500,h:120+50*r(),y:mid,wy:2600},{x:(.72+.06*(r()-.5))*L,w:1900,h:150+60*r(),y:mid+600*(r()-.5),wy:3000}],faults=spread(r,12,.02*L,.98*L).map((x,i)=>({x,z0:650,run:(i%2?-1:1)*(.08+.14*r()),slip:flt*(8+30*r()),grow:900,bend:420})),p={x:0,z:0},flat=(x,y)=>215+18*F.f2(x/2600,y/2600);
  // Dunes: a long side up the wind and a steep side behind the crest.
  const pile=(x,y)=>{let a=0;for(const q of dune){const u=(x-q.x-220*sin(y/900+q.ph))/q.w,e=u<0?exp(-u*u*1.1):max(0,1-u*1.9)**1.2;a=max(a,q.h*e*(.72+.35*F.n2(y/1100,q.ph)))}return a+2.4*max(0,F.n2(x/55,y/55))*smooth(a,4,25)};
  return {sea:(x,y)=>max(15,flat(x,y)-pile(x,y)),air:true,cell(x,y,z,sea,c){
   const d=z-flat(x,y);if(d<0){c.k=R['Dune sand'];c.v=.07*F.n2((x+1.7*z)/38,z/11);return}if(d<5+4*F.f2(x/240,y/240)){c.k=R['Weathered layer'];c.v=.35+.25*F.n2(x/160,y/160);return}
   for(const h of wadi){const e=belt(x,y,h);if(abs(e)<1&&d<h.deep*(1-e*e)){c.k=R['Weathered layer'];c.v=.5+.2*F.n2(x/60,z/6);return}}
   let fall=0;for(const h of hole){const e=((x-h.x)**2+(y-h.y)**2)/h.w**2;if(e<1&&d<h.deep){const t=(1-e)*(1-smooth(d,.55*h.deep,h.deep));if(d<h.drop*(1-e)){c.k=R['Weathered layer'];c.v=.7;return}fall=max(fall,h.drop*t);if(e<.7&&F.n3(x/16,y/16,z/12)>.05){c.k=R['Karst limestone'];c.v=-.22;return}}}
   p.x=x;p.z=d;unfault(faults,p,y);let up=0;for(const q of dome)up+=q.h*s*bump(x,q.x,q.w)*bump(y,q.y,q.wy);const g=smooth(d,150,2300),q=max(0,p.z-fall+up*g+26*F.f2(x/2900,y/2900)*g+.006*(x-L/2)),b=B.at(q);c.k=B.kind[b];c.v=B.jv[b]*1.2;c.r=B.jr[b];
   // An old land surface with caves, and shoals of grain with open pores below the anhydrite.
   const u=q-B.base(3);if(u<0&&u>-75&&(c.k===R.Limestone||c.k===R.Chalk)&&F.n3(x/120,y/120,z/20)>.28){c.k=R['Karst limestone'];return}
   if(q>trap&&q<low&&(c.k===R.Limestone||c.k===R.Dolomite)){const pore=.5+.7*F.n2(x/1100+y/1900,q/36);c.v-=.11*clamp(pore,0,1);c.r-=.05*clamp(pore,0,1);if(o.gas&&pore>.3&&up>62*s&&p.z<trap+150-.0*x){c.v-=.055;c.r-=.035}}
   if(o.gas&&c.k===R.Sand&&q>B.base(9)&&q<B.base(9)+220&&up>90*s)c.k=R['Gas sand']}}}},
'mud-volcanoes':{name:'Mud volcanoes over folds',text:'Soft mud under high pressure rises through folded beds and builds cones on the seabed, again and again while the basin fills. Flows of mud lie between the beds like branches of a tree, with gas and hydrate around them.',H:5200,water:1300,show:['Mud breccia','Gas cloud','Hydrate-bearing sediment','Gas sand'],freq:24,shot:.36,
 build(o){const {r,F,s,sand,flt,wet}=o,B=strata([[520,11,[['Shale',5],['Siltstone',3],['Sand',1]]],[620,15,[['Shale',4],['Sand',2.4],['Siltstone',2]]],[760,19,[['Shale',4],['Sand',2.6],['Marl',.5]]],[640,22,[['Shale',4],['Siltstone',2],['Sand',1.5]]],[700,46,[['Shale',7],['Siltstone',1]]],[520,28,[['Marl',3],['Limestone',2],['Shale',2]]],[1800,60,[['Limestone',3],['Dolomite',1],['Shale',1]]]],r,sand),source=B.base(3);
  const cone=[[.33,1],[.63,.72],[.87,.45]].map(([a,k])=>({x:(a+.04*(r()-.5))*L,y:mid+(r()-.5)*700*(1-k),k,w:150+110*k*r(),h:(110+70*r())*k,foot:1000+700*k,ph:6*r(),ages:Array.from({length:3+Math.round(3*k)},(_,i)=>({at:230+i*(300+110*r()),t:(45+70*r())*k,l:(700+700*r())*(.5+.5*k)}))})),len=3300+700*r(),ph=6*r(),faults=spread(r,10,.03*L,.97*L).map((x,i)=>({x,z0:0,run:(i%2?-1:1)*(.3+.2*r()),slip:flt*(20+50*r()),tip:60,grow:700,reach:900,up:1})),p={x:0,z:0};
  const fold=(x,y)=>s*(210*sin(6.283*x/len+ph+.5*F.n2(x/3600,y/3000))+70*F.f2(x/2000,y/2600)),hill=(x,y)=>{let a=0;for(const q of cone){const e=sqrt((x-q.x)**2+(y-q.y)**2);a+=q.h*(max(0,1-e/(q.foot*.62))**1.3)-.28*q.h*exp(-((e/(.16*q.foot))**2))-.22*q.h*bump(e,.86*q.foot,.2*q.foot)}return a};
  return {sea:(x,y)=>o.w+(120*(1-x/L)+10*F.f2(x/900,y/900)-.16*fold(x,y)-hill(x,y))*wet,cell(x,y,z,sea,c){
   const level=o.w+(120*(1-x/L)-.16*fold(x,y))*wet,d=z-level,deep=max(0,d);if(d<3){c.k=R['Mud breccia'];c.v=-.01+.05*F.n3(x/70,y/70,z/9);return}
   const g=smooth(deep,0,1900)*(1-smooth(deep,3050,3500));p.x=x;p.z=deep;unfault(faults,p,y);let sag=0,lift=0;for(const h of cone){const e=sqrt((x-h.x)**2+(y-h.y)**2);sag+=150*h.k*bump(e,1150*h.k+300,520)*smooth(deep,100,900);lift+=90*h.k*exp(-((e/(2.4*h.w))**2))*smooth(deep,60,500);
    // The pipe: narrow above, wide in the source, with a broken edge.
    const w=h.w*(.45+.5*smooth(deep,300,2200)+2.3*smooth(deep,source-650,source+150))*(1+.28*F.n2(deep/140,h.ph+(x>h.x?5:0))),ee=sqrt((x-h.x-70*F.n2(deep/620,h.ph))**2+(y-h.y)**2);if(ee<w&&deep<source+420){c.k=R['Mud breccia'];c.v=-.03+.06*F.n3(x/80,y/80,z/60);c.r=-.02;return}
    if(o.gas&&ee<w+70+50*F.n2(deep/90,2)&&deep>40&&deep<source-500&&F.n3(x/60,y/60,z/70)>.05){c.k=R['Gas cloud'];return}
    for(const a of h.ages){const t=a.t*(1-e/(a.l*(1+.3*F.n2(y/700+a.at,x>h.x?1:7))));if(t>0){const m=a.at+.12*fold(x,y)*smooth(a.at,0,1900)-sag*.5;if(deep>m-t*.75&&deep<m+t*.25){c.k=R['Mud breccia'];c.v=.07*F.n3(x/110,y/110,z/16);return}}}}
   const q=max(0,p.z+fold(x,y)*g+lift-sag);if(q>source&&deep<3350+60*F.n2(x/900,y/900)){c.k=R.Shale;c.v=-.16+.05*F.n3(x/260,y/260,z/70);c.r=-.06;return}
   const b=B.at(deep<3350?min(q,source-1):max(B.base(4),q));c.k=B.kind[b];c.v=B.jv[b];c.r=B.jr[b];if(!o.gas)return;
   const bsr=330+.045*(sea-o.w);if(d>bsr-60&&d<=bsr&&F.n2(x/700,y/700)>-.25&&c.k!==R.Sand)c.k=R['Hydrate-bearing sediment'];else if(d>bsr&&d<bsr+28&&fold(x,y)>25*s)c.k=c.k===R.Sand?R['Gas sand']:R['Gas cloud'];else if(c.k===R.Sand&&q>700&&q<1900&&q%390<130&&fold(x,y)*g>(95+.8*(q%390))*s)c.k=R['Gas sand']}}}},
'impact-crater':{name:'Buried impact crater',text:'A rock from space hit a sea floor of limestone over granite. Under the younger cover lie the ring of peaks, a sheet of melt, broken rock, a raised centre and blocks that slid in from the rim.',H:5200,water:90,show:['Impact breccia','Impact melt','Granite','Gas sand'],freq:22,shot:.3,
 build(o){const {r,F,s,sand,flt,wet}=o,cover=strata([[420,15,[['Shale',4],['Sand',2.5],['Siltstone',2]]],[520,17,[['Shale',4],['Marl',2],['Sand',1.5]]],[360,17,[['Chalk',3],['Marl',3]]],[1400,20,[['Shale',4],['Marl',3],['Sand',1.3],['Limestone',.8]]]],r,sand),B=strata([[300,16,[['Limestone',4],['Marl',2]]],[420,22,[['Limestone',4],['Dolomite',3],['Anhydrite',1]]],[330,20,[['Sand',3],['Shale',3]]],[420,28,[['Dolomite',3],['Limestone',2],['Shale',1]]],[5000,420,[['Granite',1]]]],r,sand),cx=(.5+.05*(r()-.5))*L,rim=3700+500*r(),U=1050,late=spread(r,7,.05*L,.95*L).map((x,i)=>({x,z0:200,run:(i%2?-1:1)*.4,slip:flt*(12+30*r()),grow:500,reach:800})),p={x:0,z:0},steps=[.72,.8,.885,1],drop=steps.map(()=>120+110*r());
  const far=(x,y)=>{const u=x-cx,v=y-mid,a=Math.atan2(v,u);return sqrt(u*u+v*v)*(1+.035*sin(3*a+1)+.02*sin(5*a+2))},surf=(e,x,y)=>U+s*(690*(1-smooth(e,.62*rim,rim))-250*bump(e,.45*rim,.085*rim)-140*bump(e,1.05*rim,.11*rim))+30*F.f2(x/700,y/700);
  return {sea:(x,y)=>o.w+(9*F.f2(x/1500,y/1500)+14*(1-smooth(far(x,y),0,rim)))*wet,cell(x,y,z,sea,c){
   const d=z-sea,e=far(x,y),S=surf(e,x,y);
   if(d<S){p.x=x;p.z=d;unfault(late,p,y);const q=max(0,p.z-.17*(S-U)*smooth(d,120,U)+20*F.f2(x/2400,y/2400)*smooth(d,100,800)),b=cover.at(q);c.k=cover.kind[b];c.v=cover.jv[b];c.r=cover.jr[b];if(o.gas&&c.k===R.Sand&&abs(e-.45*rim)<.13*rim&&d>S-330)c.k=R['Gas sand'];return}
   const k=d-S,fallout=(e<rim?50+290*(1-smooth(e,.3*rim,.9*rim))*(1-.75*bump(e,.45*rim,.1*rim)):100*exp(-(e-rim)/1500))*(1+.3*F.n2(x/420,y/420));
   if(k<fallout){c.k=R['Impact breccia'];c.v=.1*F.n3(x/95,y/95,z/55)-.08*(1-k/fallout);return}
   const melt=270*s*max(0,1-(e/(.4*rim))**2)*(1+.2*F.n2(x/500,y/500));if(k<fallout+melt){c.k=R['Impact melt'];c.v=.03*F.n3(x/200,y/200,z/90);return}
   // The rock that was hit: blocks slid down from the rim, and the centre rose by kilometres.
   let down=0;for(let i=0;i<steps.length;i++){const edge=rim*(steps[i]-.00009*(d-U)*(i?1:.4)),sl=flt*drop[i],in_=e<edge;if(mark.on)mark.side(steps[i]===1?late[0]:late[i+1],in_,sl);if(in_)down+=sl*(1-.45*(1-smooth(edge-e,0,.17*rim)))}down*=1-smooth(d,2300,4300);
   const heart=exp(-((e/(.4*rim))**2)),q=max(0,d-U-down*(1-heart)+1750*s*heart*(1-.55*smooth(d,2600,5200))+35*F.f2(x/2100,y/2100)),b=B.at(q);c.k=B.kind[b];c.v=B.jv[b];c.r=B.jr[b];
   const crushed=(1-smooth(e,.35*rim,1.05*rim))*(1-smooth(d,S+300,S+2600));c.v-=crushed*(.15+.06*F.n3(x/170,y/170,z/120));c.r-=.05*crushed;if(e<rim&&k<fallout+360&&F.n3(x/240,y/240,z/90)>.55)c.k=R['Impact breccia']}}}},
'pull-apart':{name:'Pull-apart basin on a great fault',text:'Two halves of the crust slide past each other and a deep, narrow hole opens at the bend. It fills fast with lake mud, salt and fans from its steep walls, while flower-shaped faults cut the beds and magma enters below.',H:6400,water:280,show:['Salt','Sand','Intrusion','Basement'],freq:19,shot:.5,
 build(o){const {r,F,s,sand,flt,wet}=o,B=strata([[700,14,[['Shale',4],['Sand',3],['Siltstone',2]]],[800,18,[['Shale',5],['Siltstone',2],['Sand',2]]],[700,22,[['Sand',4],['Shale',3]]],[620,20,[['Shale',5],['Marl',2],['Anhydrite',.6]]],[330,60,[['Salt',6],['Anhydrite',1]]],[850,26,[['Sand',4],['Shale',3],['Siltstone',2]]]],r,sand),old=strata([[300,18,[['Limestone',3],['Marl',2]]],[420,24,[['Sand',3],['Shale',2]]],[8000,420,[['Basement',1]]]],r,sand),total=B.H;
  const wall=[{x:(.29+.04*(r()-.5))*L,dir:-.34,run:.1,in:1},{x:(.69+.04*(r()-.5))*L,dir:-.34,run:-.13,in:-1}],flower=wall.map((q,i)=>({...q,w:210+90*r(),sag:flt*(70+60*r())})).concat([{x:(.49+.05*(r()-.5))*L,dir:.3,run:0,w:170,sag:flt*(45+45*r())}]),plug={x:(.4+.03*(r()-.5))*L,y:mid+300*(r()-.5),w:330+140*r(),top:900+500*r()},sill=Array.from({length:5},()=>({x:(.37+.24*r())*L,w:500+700*r(),z:4500+900*r(),t:45+60*r(),bowl:120+170*r()})),small=spread(r,12,.3*L,.68*L).map((x,i)=>({x,z0:150,run:(i%2?-1:1)*(.28+.2*r()),slip:flt*(18+50*r()),grow:900,reach:700,bend:200})),p={x:0,z:0};
  const edge=(q,y,d)=>q.x+q.dir*(y-mid)*.35+q.run*d+70*sin(y/1300+q.x),bottom=(x,y,d)=>{const a=x-edge(wall[0],y,d),b=edge(wall[1],y,d)-x,k=min(a,b);return k<0?820+240*F.f2(x/2200,y/2200)-260*exp(k/900):820+s*4050*smooth(k,-40,620)**.5*(.86+.14*smooth(k,500,2400))+150*F.f2(x/1700,y/1700)};
  return {sea:(x,y)=>o.w+(190*smooth(min(x-wall[0].x,wall[1].x-x),-500,900)+12*F.f2(x/1100,y/1100))*wet,cell(x,y,z,sea,c){
   const d=z-sea;p.x=x;p.z=d;let broken=0;for(const f of flower){const up=clamp((4300-d)/4300,0,1),u=(x-edge(f,y,d))/(f.w*(.25+3.6*up*up)),e=abs(u);if(e<1){p.z-=f.sag*(1-u*u)*smooth(d,0,700)+(e<.15?10:0);if(e<.05||abs(e-.55)<.035||abs(e-.95)<.03)broken=.09}}
   if(mark.on)for(const q of wall)mark.side(q,(x-edge(q,y,d))*q.in>0,2000);const D=bottom(x,y,d);
   for(const q of sill){const e=(x-q.x)/q.w;if(abs(e)<1&&abs(d-q.z+q.bowl*e*e+40*F.n2(x/300,q.z)*s)<q.t*.5*(1-.6*e*e)){c.k=R.Intrusion;return}}
   if(d>D){const b=old.at(max(0,(min(x-edge(wall[0],y,d),edge(wall[1],y,d)-x)<0?d-D:900+d-D)));c.k=old.kind[b];c.v=old.jv[b]-.6*broken;c.r=old.jr[b];return}
   const side=min(x-edge(wall[0],y,d),edge(wall[1],y,d)-x);
   // Salt that rose from its bed in the middle of the basin.
   const pe=sqrt((x-plug.x-.12*(d-2000))**2+(y-plug.y)**2),pw=plug.w*(.8+.55*exp(-(((d-plug.top)/380)**2))+.9*smooth(d,2700,3400));if(side>500&&d>plug.top&&d<3500&&pe<pw*sqrt(clamp((d-plug.top)/90,0,1))){c.k=d-plug.top<55?R.Anhydrite:R.Salt;return}
   unfault(small,p,y);const pull=s*(220*exp(-((pe/900)**2))-140*bump(pe,1700,600))*smooth(d,300,2200)*(1-smooth(d,3000,3600)),q=clamp(side<0?p.z:(p.z+pull)*total/D,0,total-1);
   // Coarse fans built out from the walls. They reach far when the lake was low.
   if(side>-50&&d>250){const reach=420+1500*max(0,F.n2(q/210,3)+.15)+300*F.n2(y/700,q/300);if(side<reach&&q<B.base(3)){const n=F.n2(side/170,d/26);c.k=n>-.25?R.Sand:R.Siltstone;c.v=.05+.07*n-broken;return}}
   const b=B.at(q);c.k=B.kind[b];c.v=B.jv[b]-broken;c.r=B.jr[b];if(side<500&&(c.k===R.Salt))c.k=R.Shale;if(o.gas&&c.k===R.Sand&&q>760&&q<2000&&q%420<140&&pull>(55+.7*(q%420))*s)c.k=R['Gas sand']}}}},
'flood-basalts':{name:'Flood basalts over a rift',text:'Some thirty lava flows, each with a hard middle and a broken top, and soil, ash and river sand between them. Below lie tilted blocks with coal, shale and sand, cut by sills and by the dykes that fed the lava. One of the hardest places to see through.',H:4800,water:0,show:['Basalt','Volcanic ash','Intrusion','Gas sand'],freq:16,shot:.5,land:true,
 build(o){const {r,F,s,sand,flt}=o,B=strata([[420,15,[['Sand',4],['Siltstone',2],['Shale',1.5]]],[620,18,[['Shale',5],['Sand',2],['Siltstone',2]]],[520,17,[['Shale',4],['Coal',.9],['Sand',2.6],['Siltstone',2]]],[760,26,[['Sand',4],['Shale',3]]],[700,36,[['Limestone',2],['Marl',2],['Shale',2]]],[3000,400,[['Basement',1]]]],r,sand);
  // Flows from the youngest down: thickness, soil below it, and the far edges of its lobe.
  const flow=[];let all=0;while(all<1500){const t=(20+58*r()**1.6)*(.8+.4*s),soil=r()<.42?3+22*r()*r():r()<.5?1.5:0;flow.push({z:all,t,soil,k:r()<.35?R['Volcanic ash']:r()<.55?R.Shale:R.Sand,from:(r()<.3?.55*r():-.3)*L,to:(r()<.3?1-.5*r():1.3)*L,seed:31*r(),v:.05*(r()-.5)});all+=t+soil}
  const creek=Array.from({length:5},()=>({x:r()*L,amp:400+400*r(),wave:900+900*r(),ph:6*r(),half:150+230*r(),deep:60+110*r()})),faults=spread(r,8,.04*L,.97*L).map((x,i)=>({x,z0:1300,run:(i%3===2?-1:1)*(.5+.25*r()),slip:flt*(130+260*r()),grow:900,bend:380})),sill=Array.from({length:6},()=>({x:r()*L,y:mid+(r()-.5)*W*.6,z:2150+1300*r(),w:(800+1100*r())*s,t:30+70*r(),lift:220+260*r()})),dyke=Array.from({length:7},(_,i)=>({x:(i+.2+.6*r())*L/7,run:.1*(r()-.5),w:5+13*r(),top:150+900*r(),ph:6*r()})),p={x:0,z:0},pile=(x,y)=>(980+230*F.f2(x/3600,y/3600)+190*bump(x,.3*L,2600))*(.75+.25*s);
  const cut=(x,y)=>{let a=0;for(const q of creek){const e=belt(x,y,q);if(abs(e)<1)a=max(a,q.deep*(1-e*e)**.8)}return a};
  return {sea:(x,y)=>70+28*F.f2(x/1700,y/1700)+.75*cut(x,y),air:true,cell(x,y,z,sea,c){
   const level=70+28*F.f2(x/1700,y/1700),d=z-level,hollow=cut(x,y);if(d<hollow){c.k=R['Weathered layer'];c.v=.25;return}if(z-sea<9+7*F.f2(x/200,y/200)){c.k=R['Weathered layer'];c.v=.4+.3*F.n2(x/150,y/150);return}
   const T=pile(x,y);if(d<T){// Lava sags a little and every flow fills the ground below it.
    const u=max(0,d+130+45*F.f2(x/2700,y/2700)+.012*(x-L/2));let i=0;while(i<flow.length-1&&u>=flow[i+1].z)i++;const q=flow[i],edge=x<q.from+300*F.n2(y/700,q.seed)||x>q.to+300*F.n2(y/700,q.seed+9),uneven=.24*F.n2(x/210+q.seed,y/210),h=(u-q.z)/q.t;
    if(edge||h>1){c.k=edge?(F.n2(x/500+q.seed,u/9)>.1?R.Sand:R.Shale):q.soil>1?q.k:R['Volcanic ash'];c.v=.04*F.n2(x/300,u/7);return}
    c.k=R.Basalt;c.v=h<.16+uneven*.4?-.33+.08*F.n3(x/45,y/45,z/14):h<.34+uneven?-.16+.05*F.n3(x/60,y/60,z/18):h>.94?-.15:.03+q.v+.03*F.n2(x/35,q.seed);c.r=h<.16+uneven*.4?-.14:h<.34+uneven?-.06:0;return}
   for(const q of dyke)if(d>q.top&&abs(x-q.x-q.run*(z-2500)-30*F.n2(z/300,q.ph))<q.w){c.k=R.Intrusion;return}
   for(const q of sill){const a=(x-q.x)/q.w,b=(y-q.y)/(1.3*q.w),e=sqrt(a*a+b*b);if(e<1.12){const zc=q.z-q.lift*smooth(e,.5,1.1)+20*F.n2(x/260,q.x);if(abs(d-zc)<q.t*.5*sqrt(max(.1,1-(e/1.13)**6))){c.k=R.Intrusion;c.v=.02*F.n2(x/200,y/200);return}}}
   p.x=x;p.z=d;unfault(faults,p,y);const b=B.at(max(0,p.z-760+60*F.f2(x/2300,y/2300)));c.k=B.kind[b];c.v=B.jv[b];c.r=B.jr[b];
   if(o.gas&&c.k===R.Sand&&p.z-d<-20&&d<T+230)c.k=R['Gas sand']}}}},
'coal-basin':{name:'Coal basin with old workings',text:'Coal seams between sand, silt and shale, again and again. Old rivers cut some seams away, small faults step them, and mined panels have fallen in. The rocks lay deep once and are hard, so thin light coal gives loud echoes. Small, shallow and sharp: made for high frequencies.',H:1500,water:0,show:['Coal','Glacial till','Limestone','Weathered layer'],freq:60,shot:.3,scale:.35,land:true,
 build(o){const {r,F,s,sand,flt}=o,B=strata([[40,8,[['Glacial till',1]]],[900,9,[['Siltstone',3],['Shale',3],['Sand',2.5]]],[260,12,[['Sand',4],['Siltstone',1.5]]],[420,20,[['Limestone',4],['Shale',1.5],['Marl',1]]],[1200,160,[['Slate',1]]]],r,sand),seam=[];let z0=55;while(z0<930){z0+=22+38*r();seam.push({z:z0,t:(.9+3.9*r()**1.5)*(.7+.3*s),split:r()<.35?(.2+.6*r())*L:-1,seed:40*r(),
   rivers:Array.from({length:r()<.6?1+floor(2*r()):0},()=>({x:r()*L,amp:250+350*r(),wave:600+700*r(),ph:6*r(),half:70+190*r(),deep:7+17*r()})),
   mined:r()<.3?Array.from({length:1+floor(3*r())},()=>({x:r()*L,w:110+170*r(),y:mid+(r()-.5)*W*.5,l:500+700*r()})):[]})}
  const faults=spread(r,16,.02*L,.98*L).map((x,i)=>({x,z0:0,run:(i%2?-1:1)*(.25+.2*r()),slip:flt*(4+30*r()**2+(i%7===3?50:0)),grow:1,reach:2500})),ice=Array.from({length:2},()=>({x:(.15+.7*r())*L,amp:500+300*r(),wave:1700+600*r(),ph:6*r(),half:170+180*r(),deep:45+60*r()})),p={x:0,z:0},arch=(x,y)=>s*(95*F.f2(x/3300,y/3300)+130*bump(x,.62*L,1900));
  return {sea:(x,y)=>40+16*F.f2(x/1100,y/1100),air:true,cell(x,y,z,sea,c){
   const d=z-sea;if(d<4+3*F.f2(x/120,y/120)){c.k=R['Weathered layer'];c.v=.3*F.n2(x/90,y/90);return}
   let till=17+9*F.f2(x/700,y/700);for(const q of ice){const e=belt(x,y,q);if(abs(e)<1)till=max(till,q.deep*(1-e*e)**.7)}if(d<till){c.k=F.n2(x/170,d/6)>.45?R.Sand:R['Glacial till'];c.v=.05*F.n2(x/90,d/7);return}
   p.x=x;p.z=d;unfault(faults,p,y);const q=max(41,p.z+arch(x,y)+.02*(x-L/2)),b=B.at(q);c.k=B.kind[b];c.r=B.jr[b]+.13;
   // These rocks lay much deeper once, which made them hard.
   const firm=c.k===R.Limestone?.2:c.k===R.Slate?0:.34+.42*exp(-d/900);c.v=B.jv[b]+firm;if(c.k===R.Slate||c.k===R.Limestone)c.r=B.jr[b]+.05;if(q>940)return;
   for(const a of seam){const u=q-a.z;if(u<-32)break;if(u>14)continue;
    // Rivers that ran soon after the swamp took the coal and left sand.
    let gone=false;for(const h of a.rivers){const e=belt(x,y,h);if(abs(e)<1){const low=a.t+1-h.deep*smooth(abs(e),.55,1);if(u<low&&u>low-h.deep*(1-e*e*.6)){c.k=F.n2(x/60,u/2.5)>-.5?R.Sand:R.Siltstone;c.v=firm+.04+.04*F.n2(x/80,u/3);return}gone=true}}
    for(const h of a.mined)if(abs(x-h.x)<h.w&&abs(y-h.y)<h.l&&u<a.t&&u>-26*(1-((x-h.x)/h.w)**4)){c.k=u>a.t*.3?R['Weathered layer']:R.Shale;c.v=u>a.t*.3?.5:-.2*(1+u/40)+.07*F.n3(x/9,y/9,z/5);c.r=-.05;return}
    const t=a.t*(1+.35*F.n2(x/600,a.seed)),part=a.split>=0?clamp((x-a.split)/2200,0,1)*9:0;if(u>=0&&u<t*(part?.5:1)||part&&u>=t*.5-0+part&&u<t+part){c.k=R.Coal;c.v=.03*F.n2(x/300,a.seed);return}
    if(u>=t&&u<t+2.5&&!gone){c.k=R.Shale;c.v=firm-.08;return}}}}}}
};
// The parts of an own basin: [key, name, least, most, step, unit].
const parts=[['fill','Rocks',0,4,1,['Sand and shale','Carbonates','Mixed','Volcanic','Evaporites']],['beds','Bed thickness',20,150,5,' %'],['fold','Height of the folds',0,900,20,' m'],['width','Width of the folds',1500,9000,100,' m'],['tilt','Tilt',0,400,5,'tilt'],['erosion','Surfaces of erosion',0,2,1,''],['normal','Normal faults',0,14,1,''],['listric','Curved, flat at depth',0,1,1,['No','Yes']],['reverse','Reverse faults',0,7,1,''],['slip','Slip of the faults',0,500,10,' m'],['salt','Salt domes',0,4,1,''],['head','Overhang of the salt',0,100,5,' %'],['channels','Channels',0,16,1,''],['clinoforms','Clinoforms',0,100,5,' %'],['reefs','Reefs',0,6,1,''],['sills','Sills',0,8,1,''],['slumps','Slumps',0,3,1,''],['gas','Gas traps',0,6,1,'']];
// A basin drawn at random. Most hold some of the parts, not all.
function drawMix(seed){
 const r=stream(seed*389+71);for(let i=0;i<4;i++)r();const n=(a,b)=>a+floor((b-a+1)*r()),some=(p,a,b)=>r()<p?n(a,b):0,squeezed=r()<.3,salty=r()<.4,m={fill:r()<.4?0:n(1,4),beds:5*n(8,24),fold:squeezed?20*n(12,38):20*n(2,16),width:100*n(24,75),tilt:200+5*n(-14,14),erosion:n(0,2),normal:squeezed?some(.2,1,4):n(0,12),listric:!squeezed&&r()<.3?1:0,reverse:squeezed?n(1,6):0,slip:10*n(5,34),salt:salty?n(1,4):0,head:5*n(0,20),channels:some(.7,2,12),clinoforms:5*some(.45,6,18),reefs:0,sills:some(.25,1,6),slumps:some(.3,1,2),gas:some(.7,1,5)};
 if(m.fill===1||m.fill===2)m.reefs=some(.6,1,5);return m;
}
// As text for the id of the model, and back. Empty text draws the mix from the seed.
const mixText=m=>parts.map(([k])=>m[k]).join('-');
function mixOf(text,seed=1){if(!text)return drawMix(seed);const a=String(text).split('-').map(Number);if(a.length!==parts.length||a.some(v=>!Number.isFinite(v)))return null;return Object.fromEntries(parts.map(([k,,low,high,step],i)=>[k,clamp(low+Math.round((a[i]-low)/step)*step,low,high)]))}
const ids=Object.keys(recipes),presets={line:{Quick:[481,1,25,25,20],Fine:[961,1,12.5,12.5,10],'Very fine':[1921,1,6.25,6.25,5]},volume:{Quick:[97,73,125,125,40],Fine:[161,121,75,75,25],'Very fine':[241,181,50,50,20]}};
const defaults={shape:'line',detail:'Fine',seed:1,structure:1,faults:1,sand:1,texture:1,water:null,gas:true,mix:''};
// Cells of a model: shallow and hard-rock models use smaller ones in depth.
const sizeOf=({name,shape,detail})=>{const [nx,ny,dx,dy,dz]=presets[shape][detail];return [nx,ny,dx,dy,+(dz*(recipes[name].scale||1)).toFixed(3)]};
// Settings live in the id of the grid, so projects, links and reports rebuild the same model.
function idOf(name,o={}){const q={...defaults,...o},w=recipes[name].water;return ['earth',name,q.shape,q.detail,q.seed,q.structure,q.faults,q.sand,q.texture,q.water??w,+q.gas||0,...(name==='own'&&q.mix?[q.mix]:[])].join(':')}
function parse(id){const a=String(id).split(':');if(a[0]!=='earth'||!recipes[a[1]]||a.length!==11&&!(a.length===12&&a[1]==='own'&&mixOf(a[11])))return null;const mix=a[11]||'',[,name,shape,detail,...v]=a.slice(0,11),n=v.map(Number);if(!presets[shape]?.[detail]||!n.every(Number.isFinite))return null;const [seed,structure,faults,sand,texture,water,gas]=n;return {name,shape,detail,seed:max(0,floor(seed)),structure:clamp(structure,.2,1.6),faults:clamp(faults,0,2),sand:clamp(sand,.1,3),texture:clamp(texture,0,3),water:clamp(water,0,4000),gas:gas===1||gas>0&&clamp(gas,.01,1.5),...(name==='own'?{mix}:{})}}
function open(id,size){
 const q=parse(id);if(!q)throw Error('Unknown earth model');const rec=recipes[q.name],[nx,ny,dx,dy,dz,own]=size||sizeOf(q),nz=own||floor(rec.H/dz)+1,r=stream(q.seed*97+ids.indexOf(q.name)*13+5);for(let i=0;i<5;i++)r();
 const F=fields(q.seed*31+ids.indexOf(q.name)),w=rec.land?0:max(20,q.water),m=rec.build({r,F,s:q.structure,sand:q.sand,flt:q.faults,gas:q.gas,mix:q.name==='own'?mixOf(q.mix,q.seed):null,w,wet:rec.water?clamp(w/rec.water,0,1.3):1});
 return {id,rec,nx,ny,nz,dx,dy,dz,F,m,texture:q.texture,air:!!m.air};
}
// One column. Each cell takes the rock at its centre.
function column(e,ix,iy,vp,vs,rho,rk,at){
 const {F,m,dz,nz}=e,x=(e.x||0)+ix*e.dx,y=e.ny>1?(e.y0||0)+iy*e.dy:e.y,sea=m.sea(x,y),c={k:0,v:0,r:0},o=[0,0,0],tx=.012*e.texture;
 const cell=z=>{c.k=1;c.v=0;c.r=0;m.cell(x,y,z,sea,c);rock(c.k,z-sea,o);const solid=c.k===R.Salt||c.k===R.Anhydrite,g=1+c.v+(solid?.15:1)*tx*(F.n3(x/85,y/85,z/22)+.6*F.n3(x/33,y/33,z/11)),v=clamp(o[0]*g,c.k===R['Weathered layer']||c.k===R['Dune sand']?500:1450,7200);o[0]=v;o[1]=clamp(o[1]*(1+(g-1)*1.25),280,v/1.5);o[2]=max(1.3,o[2]*(1+c.r+.25*c.v))};
 // Coarse cells average the thin beds inside them: layer thicknesses over velocity, and mean density.
 const parts=max(1,Math.ceil(dz/12.5-1e-9));
 for(let j=0;j<nz;j++){const z=j*dz,i=at+j;if(z<sea){const air=e.air;vp[i]=air?700:1500;vs[i]=air?300:0;rho[i]=air?1.6:1.03;rk[i]=air?R['Weathered layer']:0;continue}
  if(parts===1){cell(z);vp[i]=o[0];vs[i]=o[1];rho[i]=o[2];rk[i]=c.k;continue}
  let a=0,b=0,d=0;for(let n=0;n<parts;n++){cell(max(sea+.01,z+((n+.5)/parts-.5)*dz));a+=1/o[0];b+=1/o[1];d+=o[2];if(n===parts>>1)rk[i]=c.k}
  vp[i]=parts/a;vs[i]=parts/b;rho[i]=d/parts}
}
// The same columns first to last − 1, for a worker.
function part(id,{size,y:at=mid,x:from=0,y0=0},first,last){const e=Object.assign(open(id,size),{y:at,x:from,y0}),n=(last-first)*e.nz,vp=new Float32Array(n),vs=new Float32Array(n),rho=new Float32Array(n),rk=new Uint8Array(n);for(let k=first;k<last;k++)column(e,k%e.nx,floor(k/e.nx),vp,vs,rho,rk,(k-first)*e.nz);return [vp,vs,rho,rk]}
// Large models are shared among workers in the page. Every column is independent, so the result is the same.
async function shared(id,e,options,into,step){
 const count=e.nx*e.ny,threads=Math.min(8,globalThis.navigator?.hardwareConcurrency||1);if(typeof Worker==='undefined'||typeof document==='undefined'||threads<2||count*e.nz<4e5)return false;
 const url=URL.createObjectURL(new Blob([earthModelLibrary+';const m=earthModelLibrary();self.onmessage=e=>{const [id,o,a,b,what]=e.data;try{if(what){const r=m.tops(id,o,a,b);return self.postMessage([a,r],[r.tops.buffer])}const p=m.part(id,o,a,b);self.postMessage([a,p],p.map(v=>v.buffer))}catch(x){self.postMessage([x.message])}}'],{type:'text/javascript'})),block=Math.max(8,Math.ceil(count/(threads*12))),team=[];
 try{let next=0,done=0,stopped=false;await new Promise((good,bad)=>{for(let i=0;i<threads;i++){const w=new Worker(url),give=()=>{if(stopped)return;if(next>=count){if(done>=count)good();return}w.postMessage([id,options,next,Math.min(count,next+=block)])};team.push(w);w.onerror=x=>bad(Error(x.message||'The model worker failed.'));w.onmessage=async x=>{const [a,p]=x.data;if(!p)return bad(Error(a));p.forEach((v,k)=>into[k].set(v,a*e.nz));done+=p[0].length/e.nz;give();if(step&&await step(done/count)===false){stopped=true;good()}};give()}});return stopped?null:true}
 catch(x){return false}
 finally{team.forEach(w=>w.terminate());URL.revokeObjectURL(url)}
}
async function make(id,{size,step,y:at=mid,x:from=0,y0=0}={}){
 const e=Object.assign(open(id,size),{y:at,x:from,y0}),n=e.nx*e.ny*e.nz,vp=new Float32Array(n),vs=new Float32Array(n),rho=new Float32Array(n),rk=new Uint8Array(n);let t=Date.now();
 const split=await shared(id,e,{size,y:at,x:from,y0},[vp,vs,rho,rk],step);if(split===null)return null;
 if(!split)for(let y=0,k=0;y<e.ny;y++)for(let x=0;x<e.nx;x++,k++){column(e,x,y,vp,vs,rho,rk,k*e.nz);if(step&&Date.now()-t>40){if(await step((k+1)/(e.nx*e.ny))===false)return null;t=Date.now()}}
 return {benchmarkId:id,name:e.rec.name,nx:e.nx,ny:e.ny,nz:e.nz,dx:e.dx,dy:e.dy,dz:e.dz,rho:2.2,values:vp,vsValues:vs,rhoValues:rho,rocks:rk};
}
// The true answers on any samples: rock, package of beds, relative age (package and the share of it above the point) and faults.
// depths(ix, iy) gives the depth of every sample of a trace. A sample is on a fault when the next sample lies on its other side.
async function truth(id,{size,y:at=mid,x:from=0,y0=0,ns,depths,line=null,step}={}){
 const e=Object.assign(open(id,size),{y:at,x:from,y0}),{nx,m}=e,rows=line===null?e.ny:1,N=nx*ns,most=96,rk=new Int16Array(rows*N),layer=new Int16Array(rows*N),age=new Float32Array(rows*N),fault=new Int16Array(rows*N),count=new Float64Array(most),sides=new Int8Array(most),c={k:0,v:0,r:0};let t=Date.now();
 Object.assign(mark,{list:[],sides});
 const fill=async(row,store,out)=>{for(let ix=0;ix<nx;ix++){const z=depths(ix,row),x=e.x+ix*e.dx,y=e.ny>1?e.y0+row*e.dy:e.y,sea=m.sea(x,y);
   mark.on=true;try{for(let j=0;j<ns;j++){const i=out+ix*ns+j,s=(ix*ns+j)*most;store.fill(0,s,s+most);if(z[j]<sea){rk[i]=e.air?R['Weathered layer']:0;continue}c.k=1;mark.q=NaN;sides.fill(0);m.cell(x,y,z[j],sea,c);store.set(sides,s);rk[i]=c.k;const B=mark.B,q=mark.q;
    if(q===q&&!bodies.has(c.k)){const b=B.pack[B.at(q)],top=b?B.base(b-1):0,end=B.base(b);layer[i]=b+1;age[i]=b+1+clamp((q-top)/max(1,end-top),0,.999)}else layer[i]=100+c.k}}finally{mark.on=false}
   if(step&&Date.now()-t>40){await step((out/N+ix/nx)/rows);t=Date.now();mark.sides=sides}}};
 let now=new Int8Array(N*most),next=rows>1?new Int8Array(N*most):null;await fill(line??0,now,0);
 for(let r=0;r<rows;r++){const down=next&&r<rows-1,f=mark.list.length;if(down)await fill(r+1,next,(r+1)*N);
  for(let x=0;x<nx;x++)for(let j=0;j<ns;j++){const i=x*ns+j,s=i*most;for(let k=0;k<f;k++){const a=now[s+k];if(!a)continue;let b;if(j<ns-1&&(b=now[s+most+k])&&b!==a||x<nx-1&&(b=now[s+ns*most+k])&&b!==a||down&&(b=next[s+k])&&b!==a){fault[r*N+i]=k+1;count[k]++;break}}}
  if(down)[now,next]=[next,now]}
 const faults=mark.list.map((f,i)=>{const thrust=f.thrust||f.amp!==undefined;return {id:i+1,name:'Fault '+(i+1),type:thrust?'thrust':f.flat?'listric':'normal',dip_deg:+(Math.atan(1/Math.abs(f.run||.9))*180/PI).toFixed(1),throw_m:+Math.abs(f.slip).toFixed(1),samples:count[i]}});mark.list=[];
 return {rock:rk,layer,age,fault,faults};
}
// Depth of the top of every package of beds under the columns first to last − 1. NaN where it is eroded, or cut by salt or another body.
function tops(id,{size,y:at=mid,x:from=0,y0=0}={},first=0,last=Infinity){
 const e=Object.assign(open(id,size),{y:at,x:from,y0}),{nx,m,dz}=e,end=(e.nz-1)*dz,stop=min(last,nx*e.ny),most=12,out=new Float32Array((stop-first)*most).fill(NaN),c={k:0,v:0,r:0},step=min(12,dz);let names=[];mark.sides=new Int8Array(96);mark.list=[];mark.on=true;
 try{for(let n=first;n<stop;n++){const x=e.x+n%nx*e.dx,y=e.ny>1?e.y0+floor(n/nx)*e.dy:e.y,sea=m.sea(x,y),b=z=>{c.k=1;mark.q=NaN;m.cell(x,y,z,sea,c);if(mark.q!==mark.q||bodies.has(c.k))return -1;names=mark.B.names;return mark.B.pack[mark.B.at(mark.q)]};let was=-1,deepest=0;if(sea>0&&!e.air)out[(n-first)*most]=sea;
  for(let z=sea+.5;z<end;z+=step){const p=b(z);if(p>deepest&&was>=0){let a=z-step,d=z;for(let i=0;i<5;i++){const h=(a+d)/2,q=b(h);if(q>deepest)d=h;else a=h}for(let k=deepest+1;k<p&&k<most;k++);if(p<most&&p>0)out[(n-first)*most+p]=d}if(p>deepest)deepest=p;was=p}}}finally{mark.on=false;mark.list=[]}
 return {tops:out,names,most};
}
const bodies=new Set([R.Salt,R.Anhydrite,R['Slump deposit'],R.Intrusion,R.Basalt,R.Reef,R.Granite,R['Massive sulphide'],R['Brine cavern'],R.Peat,R['Dune sand'],R['Mud breccia'],R['Impact breccia'],R['Impact melt']]);
return {fields,basin,parts,drawMix,mixText,mixOf,recipes,ids,rocks,presets,sizeOf,defaults,idOf,parse,make,part,truth,tops,rock,L,W};
}
const earthModels=earthModelLibrary();
if(typeof module!=='undefined')module.exports=earthModels;

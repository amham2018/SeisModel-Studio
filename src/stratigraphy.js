// Deposits built by simulating deposition through time: rivers, a delta, a deep-water fan and a carbonate platform.
// Each time step sinks the bed, moves the sea level, erodes and deposits. Bed surfaces, facies and sand share are kept,
// and later turned into porosity, density and velocities. Kept in one function because trace workers receive its source text.
function stratigraphyLibrary(){
 const {sin,cos,tan,atan2,abs,max,min,exp,floor,ceil,sqrt,hypot,round,sign,tanh,PI}=Math,TAU=2*PI,clamp=(v,a,b)=>max(a,min(b,v)),ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
 const hash=(i,j,k,s)=>{let h=s^Math.imul(i,0x9e3779b1)^Math.imul(j,0x85ebca6b)^Math.imul(k,0xc2b2ae35);h=Math.imul(h^h>>>15,0x2c1b3c6d);h=Math.imul(h^h>>>12,0x297a2d39);return ((h^h>>>15)>>>0)/4294967296;};
 const noise=(x,y,s)=>{const i=floor(x),j=floor(y),a=ease(x-i),b=ease(y-j);return 2*((hash(i,j,3,s)*(1-a)+hash(i+1,j,3,s)*a)*(1-b)+(hash(i,j+1,3,s)*(1-a)+hash(i+1,j+1,3,s)*a)*b)-1;};
 const rough=(x,y,s)=>(noise(x,y,s)+.5*noise(2*x+3.7,2*y,s+11)+.25*noise(4*x+1.3,4*y,s+23))/1.75;
 // Name, colour and carbonate flag of each facies.
 const facies=[['Marine shale','#6f7f78'],['Floodplain mud','#9aa583'],['Levee and splay','#c9bd86'],['Channel sand','#f4c542'],['Channel plug','#7d8a5c'],['Delta plain','#a8bf7a'],['Mouth bar','#f08c3a'],['Delta front','#d9ab6d'],['Coal','#22252a'],['Lobe sand','#ffd966'],['Lobe fringe','#cdb98f'],['Reef','#2f8fd0',1],['Grainstone shoal','#69c4e8',1],['Lagoon limestone','#a9d8ee',1],['Slope debris','#6d86c9',1],['Marl','#8d93a5'],['Karst','#c65b8e',1]].map(([name,color,lime])=>({name,color,lime:!!lime}));
 const F=Object.fromEntries(['shale','flood','levee','channel','plug','plain','bar','front','coal','lobe','fringe','reef','grain','lagoon','debris','marl','karst'].map((k,i)=>[k,i]));

 // ── Rock properties ──
 // Porosity of clean sand and shale with depth: Sclater and Christie (1980). Limestone: Schmoker and Halley (1982).
 const porosity={sand:z=>.49*exp(-.27*z/1000),shale:z=>.63*exp(-.51*z/1000),lime:z=>.4173*exp(-z/2498)};
 // Vp: Raymer, Hunt and Gardner (1980). Vs: Greenberg and Castagna (1992), brine-filled.
 const greenberg={sand:v=>.80416*v-.85588,shale:v=>.76969*v-.86735,lime:v=>-.05508*v*v+1.01677*v-1.03049};
 function rock(o,kind,share,depth,change=1){
  const lime=facies[kind].lime,z=max(0,depth),a=clamp(share,0,1),b=1-a;o.facies=kind;o.clay=b;
  if(kind===F.coal){o.v=2300;o.r=1.4;o.s=1000;o.phi=0;o.clay=0;return o;}
  let phi=a*(lime?porosity.lime(z):porosity.sand(z))+b*porosity.shale(z);
  // Clay between grains lowers porosity below both end members.
  phi*=1-.8*a*b;if(kind===F.karst)phi+=.09;if(kind===F.reef)phi*=1.1;if(kind===F.lagoon)phi*=.7;if(kind===F.debris)phi*=.85;
  phi=clamp(phi*change,.02,.6);const main=lime?6400:5500,matrix=1/(a/main+b/3800),v=((1-phi)**2*matrix+phi*1500)/1000,m=lime?greenberg.lime(v):greenberg.sand(v),n=greenberg.shale(v);
  o.phi=phi;o.v=round(1000*v);o.r=+((1-phi)*(a*(lime?2.71:2.65)+b*2.7)+phi*1.03).toFixed(3);
  o.s=round(1000*max(.12,.5*(a*m+b*n+(m>.05&&n>.05?1/(a/m+b/n):0))*(m>.05&&n>.05?1:2)));return o;
 }

 // ── Bed records ──
 // z is the present elevation. Surfaces are stored without the subsidence so far, so erosion compares like with like.
 function basin(p,e){
  const A=(p.az||0)*PI/180,C=abs(cos(A)),S=abs(sin(A)),lu=max(1,e.L*C+e.W*S),lv=max(.4*lu,e.L*S+e.W*C),d=max(lu/220,sqrt(lu*lv/24000)),nu=ceil(lu/d)+1,nv=ceil(lv/d)+1,N=nu*nv,steps=round(p.steps);
  const b={p,lu,lv,d,nu,nv,N,steps,z:new Float64Array(N),sunk:new Float64Array(N),low:new Float64Array(N),add:new Float64Array(N),good:new Float64Array(N),kind:new Uint8Array(N),most:new Float64Array(N),tops:[],share:[],kinds:[],seed:((e.seed*31+p.seed*7919)|0)};let n=0;b.random=()=>hash(++n,29,7,b.seed);
  b.u=i=>i%nu*d;b.v=i=>floor(i/nu)*d;b.start=()=>{b.tops.push(Float32Array.from(b.z));b.floor=Float32Array.from(b.z);};
  b.begin=sink=>{if(sink)for(let i=0;i<N;i++){const s=typeof sink==='function'?sink(i):sink;b.z[i]-=s;b.sunk[i]+=s;}b.low.set(b.z);b.add.fill(0);b.good.fill(0);b.most.fill(0);b.kind.fill(b.quiet);};
  b.lay=(i,h,share,kind)=>{if(!(h>0))return;b.z[i]+=h;b.add[i]+=h;b.good[i]+=h*share;if(h>b.most[i]){b.most[i]=h;b.kind[i]=kind;}};
  b.cut=(i,to)=>{const h=b.z[i]-to;if(!(h>0))return 0;const own=min(b.add[i],h);if(b.add[i]>0){const k=(b.add[i]-own)/b.add[i];b.good[i]*=k;b.most[i]*=k;b.add[i]-=own;}b.z[i]=to;b.low[i]=min(b.low[i],to);return h;};
  b.end=()=>{for(let i=0;i<N;i++){const m=b.low[i]+b.sunk[i];for(let k=b.tops.length-1;k>=0&&b.tops[k][i]>m;k--)b.tops[k][i]=m;}
   b.tops.push(Float32Array.from(b.z,(z,i)=>z+b.sunk[i]));b.share.push(Uint8Array.from(b.good,(g,i)=>b.add[i]>0?round(255*clamp(g/b.add[i],0,1)):b.quiet===F.marl?0:20));b.kinds.push(b.kind.slice());};
  return b;
 }
 // Loose sediment slides from cells steeper than the limit to the lower neighbour.
 function slide(b,limit,share,kind,times){
  const {z,nu,nv}=b;for(let n=0;n<times;n++){let any=false;for(let j=0;j<nv;j++)for(let i=0,a=j*nu;i<nu;i++,a++)for(let m=0;m<2;m++){if(m?j===nv-1:i===nu-1)continue;const c=m?a+nu:a+1,q=z[a]-z[c];if(q<=limit&&q>=-limit)continue;any=true;const from=q>0?a:c,to=q>0?c:a,h=.3*(abs(q)-limit);b.cut(from,z[from]-h);b.lay(to,h,share,kind);}if(!any)return;}
 }
 // Cells within a distance of a polyline: calls use(cell, distance, position along the line in points).
 function along(b,line,reach,near,at){
  near.fill(1e9);const {d,nu,nv}=b;
  for(let n=0;n+1<line.length;n++){const [ax,ay]=line[n],[bx,by]=line[n+1],lx=bx-ax,ly=by-ay,q=lx*lx+ly*ly||1,i0=max(0,ceil((min(ax,bx)-reach)/d)),i1=min(nu-1,floor((max(ax,bx)+reach)/d)),j0=max(0,ceil((min(ay,by)-reach)/d)),j1=min(nv-1,floor((max(ay,by)+reach)/d));
   for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const x=i*d,y=j*d,t=clamp(((x-ax)*lx+(y-ay)*ly)/q,0,1),r=hypot(x-ax-t*lx,y-ay-t*ly),c=j*nu+i;if(r<near[c]){near[c]=r;if(at)at[c]=n+t;}}}
 }

 // ── Meandering rivers ──
 // Bank migration from upstream-weighted curvature: Howard and Knutson (1984). Loops that meet are cut off.
 function meander(b,w){
  // The upstream memory of 1.45 widths gives bends about 12 widths long.
  const gap=.7*w,from=-22*w,to=b.lu+8*w,friction=1/(1.45*w);
  const fresh=v=>{const f=[...Array(5)].map(()=>[b.random()*TAU,(9+8*b.random())*w]),out=[];for(let u=from;u<=to;u+=gap){let y=v;for(const [a,l] of f)y+=.22*w*sin(u*TAU/l+a);out.push([u,y]);}return out;};
  const spread=line=>{const out=[line[0]];let rest=gap,[x,y]=line[0];for(let i=1;i<line.length;){const [a,c]=line[i],l=hypot(a-x,c-y);if(l>=rest){x+=(a-x)*rest/l;y+=(c-y)*rest/l;out.push([x,y]);rest=gap;}else{rest-=l;[x,y]=[a,c];i++;}}if(rest<.6*gap)out.push(line.at(-1));else out[out.length-1]=line.at(-1);return out;};
  // One move of at most a tenth of the width. Returns the new line and the loops left behind.
  const move=(line,size,axis=null)=>{
   const n=line.length,bend=new Float64Array(n),R=new Float64Array(n),left=[];
   for(let i=1;i<n-1;i++){const [x0,y0]=line[i-1],[x,y]=line[i],[x1,y1]=line[i+1];let a=atan2(y1-y,x1-x)-atan2(y-y0,x-x0);a-=TAU*round(a/TAU);bend[i]=clamp(w*a/(.5*(hypot(x1-x,y1-y)+hypot(x-x0,y-y0))),-.6,.6);}
   const k=exp(-friction*gap);let s=0,m=0;for(let i=0;i<n;i++){s=s*k+bend[i];m=m*k+1;R[i]=-bend[i]+2.5*s/m;}
   let out=line.map(([x,y],i)=>{if(!i||i===n-1)return [x,y];const [x0,y0]=line[i-1],[x1,y1]=line[i+1],l=hypot(x1-x0,y1-y0)||1,g=size*R[i]*ease(i*gap/(5*w));const off=axis===null?0:y-axis,pull=.02*sign(off)*max(0,abs(off)-5*w);return [x+g*(y1-y0)/l,y-g*(x1-x0)/l-pull];});
   out=out.map((q,i)=>!i||i===n-1?q:[.94*q[0]+.03*(out[i-1][0]+out[i+1][0]),.94*q[1]+.03*(out[i-1][1]+out[i+1][1])]);
   for(let i=0;i<out.length;i++)for(let j=out.length-1;j>i+5;j--)if(abs(out[i][0]-out[j][0])<1.15*w&&abs(out[i][1]-out[j][1])<1.15*w&&hypot(out[i][0]-out[j][0],out[i][1]-out[j][1])<1.15*w){left.push(out.slice(i,j+1));out.splice(i+1,j-i-1);break;}
   return [spread(out),left];};
  return {move,ripe(v,n){let line=fresh(v);for(let i=0;i<n;i++)line=move(line,.25*w,v)[0];const mid=line.reduce((s,q)=>s+q[1],0)/line.length;return line.map(([x,y])=>[x,y+v-mid]);}};
 }
 function rivers(p,e){
  const b=basin(p,e),{N,z,steps}=b,w=max(p.width,2.2*b.d),h=min(p.deep,.45*p.thick),M=meander(b,w),near=new Float64Array(N),old=new Float64Array(N),total=max(0,.94*p.thick-h),change=max(1,round(steps/(p.avulsions+1))),state=new Uint8Array(N);b.quiet=F.flood;
  for(let i=0;i<N;i++)z[i]=.04*p.thick*rough(b.u(i)/(12*w),b.v(i)/(12*w),b.seed);b.start();
  let axis=0;const place=()=>{let best=0,low=1e9;for(let k=0;k<6;k++){const v=b.lv*(.1+.8*b.random());let s=0,n=0;for(let i=0;i<b.nu;i+=4){s+=z[clamp(round(v/b.d),0,b.nv-1)*b.nu+i];n++;}if(s/n<low){low=s/n;best=v;}}axis=best;return M.ripe(best,round(150+130*b.random()));};
  let line=place();b.lines=[];
  for(let t=0;t<steps;t++){
   const wet=.5+.5*cos(TAU*p.cycles*(t+.5)/steps),grow=total/steps*(1+.55*p.swing/100*(1-2*wet));b.level=(b.level||0)+grow;b.begin();const level=b.level;let moved=0,loops=[];
   if(t&&t%change===0){line=place();for(let i=0;i<N;i++)if(state[i]===1)state[i]=3;}
   else for(const size=p.move/100*w;moved<size;moved+=.1*w){const [next,left]=M.move(line,min(.1*w,size-moved)/.6,axis);line=next;loops.push(...left);}
   for(const loop of loops){along(b,loop,w/2,near);for(let i=0;i<N;i++)if(near[i]<w/2&&state[i]===1)state[i]=2;}
   old.set(near);along(b,line,4.5*w,near);
   for(let i=0;i<N;i++){const r=near[i];
    if(r<w/2){const bed=level-h*(1-(2*r/w)**2);b.cut(i,bed);b.lay(i,min(.12*h,level-z[i]),p.sand/100,F.channel);state[i]=1;continue;}
    // The inner bank left by a moving channel fills with sand. Cut-off loops and old courses end as mud plugs.
    if(state[i]===1)b.lay(i,level-.1*h-z[i],p.sand/100,F.channel);else if(state[i]===2)b.lay(i,.25*(level-z[i]),p.sand/100*.8,F.channel);else if(state[i]===3)b.lay(i,.55*(level-z[i]),p.sand/100*.95,F.channel);
    const from=(r-w/2)/w,bank=exp(-from/1.3),plug=state[i]>1;state[i]=0;b.lay(i,level+.16*h*bank-z[i],plug?.05:.06+.42*bank*p.sand/100,plug?F.plug:bank>.35?F.levee:F.flood);}
   b.lines.push(line);b.end();}
  return b;
 }

 // ── Delta ──
 // Lobes with a graded top and an exponential front fill the lowest direction first. The sediment volume of every step is met.
 function delta(p,e){
  const b=basin(p,e),{N,z,steps,lu,lv}=b,s=b.seed,deep=.55*p.thick,rise=.3*p.thick,amp=p.sea/100*.25*p.thick,front=tan(p.slope*PI/180),top=.03*front,x0=p.start/100*lu,ax=min(-.05*lu,x0-.45*lv),ay=lv*(.5+.15*(b.random()-.5)),R0=x0-ax,near=new Float64Array(N),r=new Float64Array(N),th=new Float64Array(N),eff=new Float64Array(N),want=new Float64Array(N),state=new Uint8Array(N);b.quiet=F.shale;
  const w=max(2.2*b.d,.018*lu),h=.045*p.thick,bay=.05*p.thick,volume=p.reach/100*lu*lv*(.75*deep+rise)/steps;
  for(let i=0;i<N;i++){const u=b.u(i)-x0;z[i]=u<0?-u*top:-deep*(1-exp(-u*front/deep))+.03*p.thick*rough(b.u(i)/(.2*lu),b.v(i)/(.2*lu),s)*ease(u/(.2*lu));r[i]=hypot(b.u(i)-ax,b.v(i)-ay);th[i]=atan2(b.v(i)-ay,b.u(i)-ax);}b.start();
  const wide=atan2(.5*lv,.6*lu-ax),stay=max(1,round(steps/(p.lobes+1)));let dir=0,line=null;b.sea=[];b.volume=[];
  for(let t=0;t<steps;t++){
   const sea=rise*t/steps*0+amp*sin(TAU*p.cycles*(t+.5)/steps);b.begin(rise/steps);b.sea.push(sea);
   if(t%stay===0){let best=1e9;for(let k=0;k<9;k++){const a=wide*(1.6*b.random()-.8);let q=0,n=0;for(let m=1;m<=12;m++){const l=R0+m*.05*lu,i=round((ax+l*cos(a))/b.d),j=round((ay+l*sin(a))/b.d);if(i<0||j<0||i>=b.nu||j>=b.nv)continue;q+=z[j*b.nu+i];n++;}if(n&&q/n<best){best=q/n;dir=a;}}
    for(let i=0;i<N;i++){eff[i]=r[i]*(1+.5*((th[i]-dir)/.5)**2);if(state[i])state[i]=2;}
    line=[];const f=b.random()*TAU;for(let l=0;l<1.6*lu+R0;l+=2*w)line.push([ax+l*cos(dir)-sin(dir)*w*1.8*sin(l/(5.5*w)+f)*ease(l/(8*w)),ay+l*sin(dir)+cos(dir)*w*1.8*sin(l/(5.5*w)+f)*ease(l/(8*w))]);along(b,line,3*w,near);}
   for(let i=0;i<N;i++)if(state[i]===2){b.lay(i,sea-.1*h-z[i],.9,F.channel);state[i]=0;}
   let floor_=1e9;for(let i=0;i<N;i++)floor_=min(floor_,z[i]);const H=max(.2*deep,1.02*(sea-floor_)),shape=(R,i)=>{const a=R-eff[i];return a>0?sea+a*top:sea-H*(1-exp(a*front/H));};
   let lo=0,hi=4*(lu+R0);for(let n=0;n<16;n++){const R=(lo+hi)/2;let v=0;for(let i=0;i<N;i++){const q=shape(R,i)-z[i];if(q>0)v+=q;}if(v*b.d*b.d>volume)hi=R;else lo=R;}
   const R=(lo+hi)/2,long=.55*H/front;let laid=0;
   for(let i=0;i<N;i++){const q=shape(R,i)-z[i];if(q>0){laid+=q;const a=eff[i]-R,fore=p.sand/100*1.15*exp(-max(0,a)/long),sand=a<0?.25*p.sand/70+max(0,fore-.25*p.sand/70)*exp(a/(.25*long)):fore;b.lay(i,q,min(.95,sand),a<-.12*long?F.plain:sand>.5?F.bar:sand>.2?F.front:F.shale);}}b.volume.push(laid*b.d*b.d);
   for(let i=0;i<N;i++){
    // The river cuts to its graded level. After a fall of the sea this makes a valley, filled later.
    if(eff[i]<R+w&&near[i]<w/2){b.cut(i,sea+max(0,R-eff[i])*top-h*(1-(2*near[i]/w)**2));b.lay(i,.15*h,.9,F.channel);state[i]=1;}
    else if(near[i]<1.5*w&&eff[i]<R){const to=sea+(R-eff[i])*top+(near[i]-w/2)*.12;if(z[i]>to+.3*h)b.cut(i,to);}
    if(z[i]<sea){const depth=sea-z[i];if(!b.add[i]&&depth<bay*.4&&noise(b.u(i)/(5*w),b.v(i)/(5*w),s+t)>.05)b.lay(i,min(depth,.35*p.thick/steps),0,F.coal);else b.lay(i,min(depth,.05*p.thick/steps),.02,F.shale);}}
   b.end();}
  b.apex=[ax,ay];b.heading=dir;b.wanted=volume;return b;
 }

 // ── Deep-water fan ──
 // Sand-rich flows follow the slope with some inertia and stop on the basin floor. Later lobes prefer the lows between older ones.
 function fan(p,e){
  const b=basin(p,e),{N,z,steps,lu,lv,nu,nv,d}=b,s=b.seed,near=new Float64Array(N),at=new Float64Array(N),state=new Uint8Array(N),w=max(p.width,2.2*d),h=.05*p.thick,A=p.lobe/100*lu,B=.48*A,peak=.45*p.thick*(.6*lu*lv/(PI/2*A*B))/steps;b.quiet=F.shale;b.ends=[];
  for(let i=0;i<N;i++){const u=b.u(i);z[i]=.42*p.thick*(1-ease(u/(.38*lu)))-.05*p.thick*u/lu+.07*p.thick*rough(u/(.22*lu),b.v(i)/(.22*lu),s);}b.start();
  const high=(x,y)=>{const i=clamp(x/d,0,nu-1.001),j=clamp(y/d,0,nv-1.001),I=floor(i),J=floor(j),a=i-I,c=j-J,q=J*nu+I;return (z[q]*(1-a)+z[q+1]*a)*(1-c)+(z[q+nu]*(1-a)+z[q+nu+1]*a)*c;},ay=lv*(.5+.2*(b.random()-.5)),stay=max(1,round(steps/(p.avulsions+1)));let path=null,run=0,wander=0;
  for(let t=0;t<steps;t++){
   b.begin();const low=.5-.5*cos(TAU*p.cycles*(t+.5)/steps),supply=1+p.sea/100*(2*low-1);
   if(t%stay===0){for(let i=0;i<N;i++)if(state[i])state[i]=2;run=lu*(p.reach/100)*(.72+.5*b.random());wander=b.random()*TAU;
    let x=0,y=ay,a=.9*(b.random()-.5),l=0;path=[[x,y]];const eye=max(4*d,.05*lu),step=max(d,.012*lu);
    while(l<run&&x<1.05*lu&&y>-.05*lv&&y<1.05*lv){let best=0,score=1e9;for(let k=-6;k<=6;k++){const f=a+k*.09,q=high(x+eye*cos(f),y+eye*sin(f))+.012*p.thick*abs(k)/6+.02*p.thick*(1-cos(f));if(q<score){score=q;best=f;}}a=.55*a+.45*best+.16*sin(l/(4*w)+wander);a=clamp(a,-1.25,1.25);x+=step*cos(a);y+=step*sin(a);l+=step;path.push([x,y]);}along(b,path,8*w,near,at);b.ends.push(path.at(-1));}
   for(let i=0;i<N;i++)if(state[i]===2){b.lay(i,.7*h,.85,F.channel);state[i]=0;}
   const [ex,ey]=path.at(-1),[fx,fy]=path[max(0,path.length-6)],q=atan2(ey-fy,ex-fx)+.5*(b.random()-.5),C=cos(q),S=sin(q),cx=ex+.35*A*C+.12*A*(b.random()-.5),cy=ey+.35*A*S+.2*A*(b.random()-.5),ground=high(cx,cy),T=peak*supply*(.75+.5*b.random());
   for(let i=0;i<N;i++){
    const x=b.u(i)-cx,y=b.v(i)-cy,u=(x*C+y*S)/A,v=(-x*S+y*C)/(B*(1+.35*u)),k=u*u+v*v+.12*noise(b.u(i)/(.3*A),b.v(i)/(.3*A),s+t);
    if(k<1){const m=T*(1-k)*clamp(1-(z[i]-ground)/(1.6*T),0,2),sand=p.sand/100*(1.25-1.15*k);b.lay(i,m,clamp(sand,.03,.95),sand>.45?F.lobe:F.fringe);}
    const r=near[i],n=at[i]/path.length;
    if(r<8*w&&n<.97){const fade=1-n**3;if(r<w/2){b.cut(i,z[i]-.35*h*fade*(1-(2*r/w)**2));if(state[i]!==1){b.cut(i,z[i]-.5*h*fade*(1-(2*r/w)**2));state[i]=1;}b.lay(i,.12*h*fade,.85,F.channel);}else b.lay(i,.16*h*fade*supply*exp(-(r-w/2)/(1.8*w)),.22,F.levee);}
    b.lay(i,.16*p.thick/steps*(1.3-.6*low),0,F.shale);}
   slide(b,tan(4*PI/180)*d,.3,F.fringe,8);b.end();}
  return b;
 }

 // ── Carbonate platform ──
 // Growth falls with light in the water: Bosscher and Schlager (1992). Corals and shoals stop at sea level. Loose rock moves down steep slopes.
 const light=w=>w<=0?0:tanh(5*exp(-.1*w));
 function carbonate(p,e){
  const b=basin(p,e),{N,z,steps,lu,lv,nu,nv,d}=b,s=b.seed,sink=.62*p.thick,sub=5,deep=.36*p.thick,open=new Float64Array(N),tmp=new Float64Array(N),limit=tan(p.slope*PI/180)*d;b.quiet=F.marl;b.sea=[];
  const R=p.size/200*min(lu,2*lv),isolated=p.style==='Isolated platform';
  for(let i=0;i<N;i++){const u=b.u(i),v=b.v(i),n=rough(u/(.25*lu),v/(.25*lu),s),x=isolated?hypot((u-.5*lu)/1.15,v-.5*lv)-R*(1+.3*n):u-p.size/100*lu*(1+.12*n);z[i]=-4-deep*ease(x/(.16*lu)+.5)+.035*p.thick*rough(u/(.09*lu),v/(.09*lu),s+5);}b.start();
  const reach=max(1,round(.03*lu/d));
  // Share of deep water nearby, by a box average in both directions.
  const expose=sea=>{for(let j=0;j<nv;j++){let q=0;for(let i=-reach;i<nu;i++){const a=i+reach,c=i-reach-1;if(a<nu)q+=sea-z[j*nu+a]>25?1:0;if(c>=0)q-=sea-z[j*nu+c]>25?1:0;if(i>=0)tmp[j*nu+i]=q/(min(nu-1,i+reach)-max(0,i-reach)+1);}}
   for(let i=0;i<nu;i++){let q=0;for(let j=-reach;j<nv;j++){const a=j+reach,c=j-reach-1;if(a<nv)q+=tmp[a*nu+i];if(c>=0)q-=tmp[c*nu+i];if(j>=0)open[j*nu+i]=q/(min(nv-1,j+reach)-max(0,j-reach)+1);}}};
  for(let t=0;t<steps;t++){
   b.begin(sink/steps);const sea=p.sea*sin(TAU*p.cycles*(t+.5)/steps);b.sea.push(sea);expose(sea);let dry=0;
   for(let i=0;i<N;i++){const w=sea-z[i];
    if(w<=0){dry++;if(b.kinds.length&&facies[b.kinds.at(-1)[i]].lime)b.kinds.at(-1)[i]=F.karst;b.cut(i,z[i]-.004*p.thick/steps);b.kind[i]=F.karst;continue;}
    const rim=open[i],edge=rim>.04&&rim<.75,rate=p.growth/100*sink/steps*(edge?1.15+.25*min(1,rim*4):.8+.25*noise(b.u(i)/(.06*lu),b.v(i)/(.06*lu),s+9));let left=w,laid=0;
    for(let n=0;n<sub;n++){const g=min(left-.4,rate/sub*light(left));if(g<=0)break;left-=g;laid+=g;}
    const kind=w>45?F.marl:edge&&w>1.5?F.reef:w<9&&rim>.004||w<4&&noise(b.u(i)/(.08*lu),b.v(i)/(.08*lu),s+3)>0?F.grain:F.lagoon;b.lay(i,laid,kind===F.reef?1:kind===F.grain?.98:kind===F.marl?.45:.88,kind);
    // Sediment shed from the margin, and fine rain in the basin.
    if(w>12)b.lay(i,min(left-1,.32*sink/steps*rim*(1-rim)*4*exp(-w/(1.2*deep))),.92,F.debris);if(w>20)b.lay(i,.1*sink/steps,.3,F.marl);}
   b.dry=(b.dry||[]).concat(dry/N);
   slide(b,limit,.92,F.debris,10);
   b.end();}
  return b;
 }

 // ── Result ──
 const makers={rivers,deltaic:delta,fan,growth:carbonate},kept=new Map();
 // Surfaces as depths below the flat top of the package, oldest first. Thinner than asked is allowed, thicker is scaled.
 function build(kind,p,e){
  const key=kind+JSON.stringify([p.steps,p.thick,p.az,p.seed,e.seed,e.L,e.W,...Object.entries(p).filter(([k])=>!['top','burial','porous'].includes(k))]);let r=kept.get(key);if(r)return r;
  const b=makers[kind](p,e),n=b.tops.length,N=b.N,tops=new Float32Array(n*N);let high=-1e9,low=1e9;for(let i=0;i<N;i++){for(let k=0;k<n;k++){const q=b.tops[k][i]-b.sunk[i];tops[k*N+i]=q;}high=max(high,tops[(n-1)*N+i]);low=min(low,tops[i]);}
  const fit=min(1,p.thick/max(1e-6,high-low));for(let i=0;i<tops.length;i++)tops[i]=(high-tops[i])*fit;
  const floor=b.floor.map((q,i)=>(high-q+b.sunk[i])*fit),flat=floor.reduce((a,q)=>max(a,q),0);
  const share=new Uint8Array((n-1)*N),kinds=new Uint8Array((n-1)*N);b.share.forEach((a,k)=>share.set(a,k*N));b.kinds.forEach((a,k)=>kinds.set(a,k*N));
  r={b,n:n-1,N,nu:b.nu,nv:b.nv,d:b.d,lu:b.lu,lv:b.lv,tops,floor,flat,share,kinds,quiet:b.quiet,fit,deepest:(high-low)*fit};if(kept.size>5)kept.delete(kept.keys().next().value);kept.set(key,r);return r;
 }
 // Bed below a point: u and v from the corner of the basin, z below the top of the package. Returns false under the base.
 function find(r,u,v,z,out){
  const {nu,nv,N,n,d,tops}=r,x=clamp(u/d,0,nu-1.001),y=clamp(v/d,0,nv-1.001),i=floor(x),j=floor(y),a=x-i,c=y-j,q=j*nu+i,w0=(1-a)*(1-c),w1=a*(1-c),w2=(1-a)*c,w3=a*c,at=k=>{const m=k*N+q;return tops[m]*w0+tops[m+1]*w1+tops[m+nu]*w2+tops[m+nu+1]*w3;};
  const base=at(0),fl=r.floor;out.base=base;out.floor=fl[q]*w0+fl[q+1]*w1+fl[q+nu]*w2+fl[q+nu+1]*w3;if(z>=base)return false;
  if(z<at(n)){out.bed=n;out.kind=r.quiet;out.share=r.quiet===F.marl?.1:.05;out.mid=at(n)/2;out.vary=1;return true;}
  let l=0,h=n;while(h-l>1){const m=(l+h)>>1;if(z<at(m))l=m;else h=m;}
  // Rock is taken at quarter cells, so that it is constant inside a bed.
  const X=round(4*x)/4,Y=round(4*y)/4,I=min(nu-2,floor(X)),J=min(nv-2,floor(Y)),A=X-I,C=Y-J,g=l*N+J*nu+I,s=r.share,near=g+(A>=.5?1:0)+(C>=.5?nu:0);
  out.bed=l;out.kind=r.kinds[near];out.share=((s[g]*(1-A)+s[g+1]*A)*(1-C)+(s[g+nu]*(1-A)+s[g+nu+1]*A)*C)/255;
  if(facies[out.kind].lime||out.kind===F.marl)out.share=s[near]/255;const m=l*N+J*nu+I;out.mid=(tops[m]+tops[m+N])/2;out.vary=1+.1*(hash(l,1,1,r.n)-.5);return true;
 }
 return {facies,F,porosity,greenberg,light,rock,build,find};
}

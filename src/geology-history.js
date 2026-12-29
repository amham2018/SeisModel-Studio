// Geological history: an ordered list of events, oldest first. A point of the present earth is carried back
// through the events, youngest first, until it meets rock that an event created or the original layers.
// Folds, faults, erosion, salt, intrusions and fluids therefore act on everything older than themselves.
// Kept in one function because trace workers receive its source text.
function geologyHistoryLibrary(){
 const strata=stratigraphyLibrary();
 const rad=Math.PI/180,types={},{sin,cos,tan,atan2,abs,max,min,exp,floor,sqrt,hypot,round,sign}=Math,TAU=2*Math.PI;
 const clamp=(v,a,b)=>max(a,min(b,v)),ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);},bell=t=>exp(-t*t);
 const hash=(i,j,k,s)=>{let h=s^Math.imul(i,0x9e3779b1)^Math.imul(j,0x85ebca6b)^Math.imul(k,0xc2b2ae35);h=Math.imul(h^h>>>15,0x2c1b3c6d);h=Math.imul(h^h>>>12,0x297a2d39);return ((h^h>>>15)>>>0)/4294967296;};
 // Smooth random field in −1…1 with unit spacing, and its sum over octaves.
 const noise=(x,y,z,s)=>{const i=floor(x),j=floor(y),k=floor(z),a=ease(x-i),b=ease(y-j),c=ease(z-k),h=(p,q,r)=>hash(i+p,j+q,k+r,s),row=(q,r)=>h(0,q,r)*(1-a)+h(1,q,r)*a,face=r=>b?row(0,r)*(1-b)+row(1,r)*b:row(0,r);return 2*(c?face(0)*(1-c)+face(1)*c:face(0))-1;};
 const rough=(x,y,z,s,n=3)=>{let a=1,t=0,w=0;for(let i=0;i<n;i++){t+=a*noise(x,y,z,s+i*7919);w+=a;a*=.5;x=2*x+3.7;y*=2;z=2*z+1.3;}return t/w;};
 const rocks={Salt:[4500,2.16,2600],Anhydrite:[6000,2.95,3400],Shale:[2700,2.35,1250],'Overpressured mud':[1900,2.05,650],Sandstone:[3200,2.25,1850],'Gas sand':[2100,2,1350],Limestone:[5000,2.6,2700],Dolomite:[6100,2.8,3350],Chalk:[3500,2.3,1850],Basalt:[5300,2.75,2900],Dolerite:[6000,2.9,3300],Granite:[5700,2.65,3300],Tuff:[3100,2.15,1600],Coal:[2300,1.4,1000]};
 const f=(key,label,value,low,high,options)=>({key,label,value,low,high,options});
 // Shared controls. Depths are metres below the seabed or land surface.
 const X=(v=50)=>f('x','Position along inline (%)',v,-50,150),Y=f('y','Position across inlines (%)',50,-50,150),AZ=(v=0,l='Azimuth from inline (°)')=>f('az',l,v,-360,360),SEED=f('seed','Variation',1,0,9999),GROW=f('grow','Growth to full size over depth (m, 0 = none)',0,0,20000);
 const rock=(name,t='')=>[f('vp',t+'Vp (m/s)',rocks[name][0],340,9000),f('rho',t+'Density (g/cm³)',rocks[name][1],.5,4),f('vs',t+'Vs (m/s, 0 = from Vp/Vs)',rocks[name][2],0,6000)],QP=f('qp','Qp (0 = none)',0,0,5000);
 const near=(at,k)=>[f('vp','Vp (m/s)',(e,p)=>round(e.V(p[at])*k/10)*10,340,9000),f('rho','Density (g/cm³)',(e,p)=>+(.31*p.vp**.25).toFixed(2),.5,4),f('vs','Vs (m/s, 0 = from Vp/Vs)',0,0,6000)];
 const add=(id,group,name,text,fields,build)=>{types[id]={id,group,name,text,fields:fields.flat(),build};};
 const frame=(p,e,az=p.az||0)=>{const C=cos(az*rad),S=sin(az*rad),cx=e.L*(p.x??50)/100,cy=e.W*(p.y??50)/100;return {u:q=>(q.x-cx)*C+(q.y-cy)*S,v:q=>-(q.x-cx)*S+(q.y-cy)*C,move(q,u,v){q.x+=u*C-v*S;q.y+=u*S+v*C;}};};
 const put=(o,v,r,s=0,q=0)=>{o.k=-2;o.v=v;o.r=r;o.s=s;o.q=q;o.phi=o.facies=-1;o.clay=-1;return true;},fillRock=(o,p,a=0)=>put(o,p.vp*(1+a),p.rho*(1+.25*a),(p.vs||0)*(1+a),p.qp||0);
 const scale=(o,a,b=.25*a,c=a)=>{o.v*=1+a;o.r*=1+b;o.s*=1+c;};
 const grown=(p,size)=>p.grow>0?max(p.grow,1.6*size):0,growth=(z,g)=>g>0?ease(z/g):1;
 const seedOf=(p,e)=>(e.seed*31+(p.seed||0)*7919)|0,rng=s=>{let n=0;return()=>hash(++n,17,5,s);};
 const layerField=f('layer','Layer (1 = uppermost)',(e)=>min(e.layers.length,3),1,200);

 // ── Folds and regional movement ──
 let g='Folds & relief';
 add('fold',g,'Fold train','Folds with an inclined axial plane. Strong inclination and amplitude overturn the beds.',[X(),Y,AZ(0,'Shortening direction (°)'),f('length','Wavelength (m)',e=>round(e.L/3),20,2e5),f('amp','Amplitude (m)',e=>round(.05*e.H),0,5000),f('style','Shape','Sinusoidal',0,0,['Sinusoidal','Chevron','Box']),f('lean','Axial-plane inclination (°)',0,-75,75),f('range','Width of folded zone (m, 0 = everywhere)',0,0,5e5),GROW],(p,e)=>{
  const F=frame(p,e),t=tan(p.lean*rad),C=cos(p.lean*rad),S=sin(p.lean*rad),G=grown(p,2*p.amp),wave=a=>p.style==='Chevron'?4*abs(a-floor(a+.5))*-1+1:p.style==='Box'?clamp(2.2*cos(TAU*a),-1,1):cos(TAU*a);
  return {down:p.amp,map(q){const s=F.u(q)+q.z*t,d=p.amp*wave(s/p.length)*(p.range?bell(2*s/p.range):1)*growth(q.z,G);F.move(q,-d*S,0);q.z+=d*C;}};});
 add('dome',g,'Dome or basin','Elliptical uplift. A negative height makes a basin.',[X(),Y,AZ(),f('height','Height (m)',e=>round(.1*e.H),-5000,5000),f('rx','Radius along azimuth (m)',e=>round(.2*e.L),10,2e5),f('ry','Radius across azimuth (m)',(e,p)=>p.rx,10,2e5),f('flat','Crest shape (1 = round, 4 = flat)',1,1,8),GROW],(p,e)=>{
  const F=frame(p,e),G=grown(p,abs(p.height));return {down:max(0,-p.height),map(q){q.z+=p.height*exp(-(hypot(F.u(q)/p.rx,F.v(q)/p.ry)**(2*p.flat)))*growth(q.z,G);}};});
 add('tilt',g,'Regional tilt','Rotates everything older about a hinge. Growth makes a fanning wedge.',[X(),Y,AZ(0,'Direction of dip (°)'),f('dip','Dip (°)',4,-45,45),GROW],(p,e)=>{
  const F=frame(p,e),t=tan(p.dip*rad),D=abs(t)*hypot(e.L,e.W),G=grown(p,D);return {down:D,map(q){q.z-=F.u(q)*t*growth(q.z,G);}};});
 add('relief',g,'Irregular relief','Random undulation of all older beds, for natural-looking surfaces.',[f('amp','Relief (m)',e=>round(.02*e.H),0,3000),f('length','Typical length (m)',e=>round(e.L/6),20,2e5),f('detail','Detail (octaves)',3,1,6),SEED],(p,e)=>{
  const s=seedOf(p,e);return {down:p.amp,map(q){q.z+=p.amp*1.6*rough(q.x/p.length,q.y/p.length,0,s,round(p.detail));}};});
 add('monocline',g,'Monocline','Step-like flexure without a break.',[X(),Y,AZ(0,'Direction of dip (°)'),f('height','Step height (m)',e=>round(.08*e.H),-5000,5000),f('width','Flexure width (m)',e=>round(.12*e.L),10,1e5),GROW],(p,e)=>{
  const F=frame(p,e),G=grown(p,abs(p.height));return {down:abs(p.height),map(q){q.z-=p.height*ease(F.u(q)/p.width+.5)*growth(q.z,G);}};});

 // ── Faults ──
 g='Faults';
 const STRIKE=AZ(0,'Direction the fault dips towards (°)');
 // Hanging wall u·sin(dip) above the plane moves by the slip along the plane.
 // Steps move points one after another. A step with a cut is a fault: side() tells the blocks apart before the step, 0 where the fault has no offset.
 const steps=(list,down)=>({down,steps:list,map(q){for(const s of list)s(q);}}),cut=(move,type,dip,throw_,az,side)=>Object.assign(move,{cut:{type,dip,throw:throw_,az:((az||0)%360+360)%360,side}});
 const style=(slip,dip)=>slip>0?'normal':slip<0?dip<=30?'thrust':'reverse':'strike-slip';
 const slide=(F,p,G,offset=0,dip=p.dip,slip=p.slip,top=0,az=p.az)=>{const C=cos(dip*rad),S=sin(dip*rad),cot=C/S;
  const side=q=>{let a=growth(q.z,G);if(p.span>0){const v=F.v(q)/(p.span/2);a*=max(0,1-v*v);}if(p.deep>0){const w=(q.z-top-p.deep/2)/(p.deep/2);a*=max(0,1-w*w);}return a<.05||!slip&&!p.lateral?0:F.u(q)-offset-(q.z-top)*cot>0?1:-1;};
  return cut(q=>{
  const u=F.u(q)-offset,d=u-(q.z-top)*cot;if(d<=0)return;let a=1;
  if(p.span>0){const v=F.v(q)/(p.span/2);a*=max(0,1-v*v);}
  if(p.deep>0){const w=(q.z-top-p.deep/2)/(p.deep/2);a*=max(0,1-w*w);}
  if(p.drag>0)a*=1-.6*exp(-d/p.drag);if(p.reach>0)a*=exp(-d/p.reach);a*=growth(q.z,G);
  F.move(q,-slip*a*C,-(p.lateral||0)*a);q.z-=slip*a*S;},style(slip,dip),dip,slip*S,az,side);};
 add('fault',g,'Fault with slip and drag','Planar fault. Positive slip is normal, negative is reverse and repeats beds. Slip can die out at a tip line.',[X(),Y,STRIKE,f('dip','Dip (°)',60,10,89.5),f('slip','Dip slip (m)',e=>round(.06*e.H),-10000,10000),f('lateral','Strike slip (m)',0,-50000,50000),f('span','Length along strike (m, 0 = endless)',0,0,5e5),f('deep','Height of faulted zone (m, 0 = endless)',0,0,30000),f('drag','Drag zone width (m)',0,0,5000),f('reach','Hanging-wall reach (m, 0 = endless)',0,0,1e5),GROW],(p,e)=>{
  const m=slide(frame(p,e),p,grown(p,abs(p.slip)));return steps([m],max(0,p.slip));});
 add('listric',g,'Listric growth fault','Fault that flattens into a detachment, with a rollover anticline and growth wedge.',[X(35),Y,STRIKE,f('dip','Dip at surface (°)',65,20,85),f('base','Detachment depth (m)',e=>round(.75*e.H),50,30000),f('slip','Extension (m)',e=>round(.12*e.H),0,30000),f('span','Length along strike (m, 0 = endless)',0,0,5e5)],(p,e)=>{
  const F=frame(p,e),t=tan(p.dip*rad),z=u=>u>0?p.base*(1-exp(-u*t/p.base)):0;
  const V=q=>p.span>0?max(0,1-(F.v(q)/(p.span/2))**2):1;
  return steps([cut(q=>{const u=F.u(q);if(u<=0||q.z>=z(u))return;const h=p.slip*V(q);F.move(q,-h,0);q.z-=z(u)-z(u-h);},'listric',p.dip,z(p.slip),p.az,q=>{if(V(q)<.05||!p.slip)return 0;const u=F.u(q);return u>0&&q.z<z(u)?1:-1;})],p.base);});
 add('blocks',g,'Fault blocks','Array of faults as tilted dominoes, horsts and grabens, or steps.',[X(15),Y,STRIKE,f('style','Pattern','Horst and graben',0,0,['Horst and graben','Domino','Steps']),f('count','Faults',5,1,40),f('space','Spacing (m)',e=>round(.15*e.L),20,1e5),f('dip','Dip (°)',60,20,85),f('slip','Dip slip (m)',e=>round(.05*e.H),0,5000),f('vary','Slip variation (%)',30,0,100),SEED,GROW],(p,e)=>{
  const F=frame(p,e),s=seedOf(p,e),list=[],horst=p.style==='Horst and graben',G=grown(p,p.slip),B=frame(p,e,(p.az||0)+180);
  for(let i=0;i<round(p.count);i++){const slip=p.slip*(1+p.vary/100*(2*hash(i,3,4,s)-1)),at=p.space*(i+.25*(hash(i,1,2,s)-.5));list.unshift(horst&&i%2?slide(B,{},G,-at,p.dip,slip,0,(p.az||0)+180):slide(F,{},G,at,p.dip,slip,0,p.az));}
  const turn=p.style==='Domino'?p.slip*sin(p.dip*rad)/p.space:0,end=(round(p.count)-1)*p.space;
  if(turn)list.push(q=>{q.z+=clamp(F.u(q)+p.space/2,0,end+p.space)*turn;});return steps(list,p.slip*(horst?1:p.style==='Domino'?2:round(p.count)));});
 add('relay',g,'Relay ramp','Two overlapping fault segments that hand slip from one to the other. Best seen in 3D.',[X(45),Y,STRIKE,f('dip','Dip (°)',60,20,85),f('slip','Dip slip (m)',e=>round(.06*e.H),0,5000),f('span','Segment length (m)',e=>round(.7*max(e.W,e.L/2)),50,2e5),f('gap','Distance between segments (m)',e=>round(.08*e.L),10,50000),f('over','Overlap (%)',30,0,90)],(p,e)=>{
  const F=frame(p,e),half=p.span*(1-p.over/100)/2,part=(o,side)=>slide({u:F.u,v:q=>F.v(q)-side*half,move:F.move},p,0,o);return steps([part(p.gap,1),part(0,-1)],2*p.slip);});
 // Displacement over a staircase thrust by vertical shear. Heights are kept relative to the thrust surface.
 const ramp=(F,at,low,high,dip,slip,az)=>{const w=(low-high)/tan(dip*rad),z=u=>low-(low-high)*clamp((u-at)/w,0,1);return cut(q=>{const u=F.u(q),top=z(u);if(q.z>=top)return;const old=z(u-slip);F.move(q,-slip,0);q.z+=old-top;},'thrust',dip,-min(low-high,slip*tan(dip*rad)),(az||0)+180,q=>slip?q.z<z(F.u(q))?1:-1:0);};
 const THRUST=AZ(0,'Transport direction (°)');
 add('thrust',g,'Ramp-flat thrust','Thrust that climbs from a lower to an upper detachment. It stacks beds and builds a ramp anticline.',[X(40),Y,THRUST,f('base','Lower detachment depth (m)',e=>round(.7*e.H),20,30000),f('top','Upper detachment depth (m)',e=>round(.3*e.H),0,30000),f('dip','Ramp dip (°)',28,8,60),f('slip','Displacement (m)',e=>round(.12*e.L),0,1e5)],(p,e)=>steps([ramp(frame(p,e),0,p.base,min(p.top,p.base-1),p.dip,p.slip,p.az)],0));
 add('imbricate',g,'Imbricate thrust stack','Series of thrusts from one detachment, as in fold belts and deepwater toe thrusts.',[X(25),Y,THRUST,f('count','Thrusts',4,1,20),f('space','Spacing (m)',e=>round(.15*e.L),20,1e5),f('base','Detachment depth (m)',e=>round(.7*e.H),20,30000),f('top','Upper level (m)',e=>round(.1*e.H),0,30000),f('dip','Ramp dip (°)',35,10,60),f('slip','Displacement of each (m)',(e,p)=>round(.3*p.space),0,50000)],(p,e)=>{
  const F=frame(p,e),n=round(p.count),list=Array.from({length:n},(_,i)=>ramp(F,i*p.space,p.base,min(p.top,p.base-1),p.dip,p.slip,p.az));return steps(list,0);});
 add('trishear',g,'Fault-propagation fold','Fold ahead of a growing thrust tip, from the trishear velocity field.',[X(45),Y,THRUST,f('tip','First tip depth (m)',e=>round(.75*e.H),10,30000),f('dip','Fault dip (°)',35,10,80),f('slip','Slip (m)',e=>round(.15*e.H),0,10000),f('ratio','Propagation / slip',2,0,8),f('apex','Triangle half-angle (°)',35,10,70)],(p,e)=>{
  const F=frame(p,e),C=cos(p.dip*rad),S=sin(p.dip*rad),m=tan(p.apex*rad),n=24,d=p.slip/n;
  // Tip coordinates: x up the fault, y above it. Steps run backwards in time.
  const end=p.ratio*p.slip;
  return steps([cut(q=>{const u=F.u(q);let x=u*C-(q.z-p.tip)*S,y=u*S+(q.z-p.tip)*C;y=-y;const x0=x,y0=y;
   for(let i=n;i-->0;){const at=p.ratio*d*(i+.5),X=x-at,w=X*m;let a=0,b=0;if(X<=0)a=y>0?1:0;else if(y>=w)a=1;else if(y>-w){const r=y/w;a=(r+1)/2;b=m/4*(r*r-1);}x-=a*d;y-=b*d;}
   const dx=x-x0,dy=y0-y;F.move(q,dx*C+dy*S,0);q.z+=-dx*S+dy*C;},p.dip<=30?'thrust':'reverse',p.dip,-p.slip*S,(p.az||0)+180,q=>{const u=F.u(q);return !p.slip||u*C-(q.z-p.tip)*S>=end?0:u*S+(q.z-p.tip)*C<0?1:-1;})],0);});
 add('flower',g,'Strike-slip flower structure','Vertical wrench fault that splays upwards. Positive throw lifts the wedge, negative drops it.',[X(),Y,AZ(0,'Azimuth across the fault (°)'),f('throw','Uplift of the core (m)',e=>round(.07*e.H),-3000,3000),f('width','Width at surface (m)',e=>round(.25*e.L),20,50000),f('base','Depth where splays join (m)',e=>round(.85*e.H),50,30000),f('count','Splays on each side',3,1,8),f('lateral','Strike slip (m)',e=>round(.05*e.L),-1e5,1e5)],(p,e)=>{
  const F=frame(p,e),n=round(p.count),half=q=>p.width/2*sqrt(max(0,1-q.z/p.base)),type=p.throw>0?'positive flower':'negative flower',list=[];
  // Splays from the outside in, right then left, and the trunk where the walls slide past each other.
  if(p.throw)for(let i=n;i>0;i--)for(const s of [1,-1])list.push(cut(()=>{},type,round(atan2(p.base,p.width/2*i/n)/rad),-p.throw/n,(p.az||0)+(s>0?180:0),q=>{const w=half(q);return w>0?s*F.u(q)<w*i/n?1:-1:0;}));
  if(p.lateral)list.push(cut(()=>{},'strike-slip',90,0,p.az,q=>F.u(q)>0?1:-1));
  return steps([...list,q=>{const u=F.u(q),w=half(q),r=w>0?abs(u)/w:9;if(r<1)q.z+=p.throw*(1-floor(n*r)/n);if(u>0)F.move(q,0,-p.lateral);}],abs(p.throw));});
 add('inversion',g,'Tectonic inversion','Normal fault with a syn-rift wedge that was later pushed back up. Deep beds keep a normal offset, young beds show a reverse one, and a fold covers the tip.',[X(40),Y,STRIKE,f('dip','Dip (°)',55,20,85),f('slip','Extension, dip slip (m)',e=>round(.12*e.H),0,10000),f('back','Inversion, dip slip (m)',e=>round(.07*e.H),0,10000),f('top','Top of syn-rift beds (m)',e=>round(.35*e.H),0,30000),f('thick','Thickness of syn-rift beds (m)',e=>round(.3*e.H),1,20000),f('tip','Fault tip depth (m)',e=>round(.18*e.H),0,30000),f('fold','Width of fold above the tip (m)',e=>round(.1*e.L),1,50000),f('reach','Width of inverted zone (m, 0 = endless)',e=>round(.35*e.L),0,2e5)],(p,e)=>{
  const F=frame(p,e),C=cos(p.dip*rad),S=sin(p.dip*rad),G=max(p.thick,1.6*p.slip*S),drop=z=>ease((z-p.top)/G);
  // Both movements follow one plane. The younger one is undone first. Above the tip it is a fold.
  const move=cut(q=>{const d=F.u(q)-q.z*C/S,w=p.fold*max(0,1-q.z/max(1,p.tip)),a=w>0?ease((d+w)/(2*w)):d>0?1:0,b=p.back*a*(p.reach>0&&d>0?bell(d/p.reach):1);F.move(q,b*C,0);q.z+=b*S;if(d<=0)return;const s=p.slip*drop(q.z);F.move(q,-s*C,0);q.z-=s*S;},'inversion',p.dip,(p.slip-p.back)*S,p.az,q=>(q.z<p.tip||!p.back)&&p.slip*drop(q.z)<.05*max(1,p.slip)?0:F.u(q)-q.z*C/S>0?1:-1);
  move.cut.upper=-p.back*S;return steps([move],max(0,p.slip*S));});
 add('polygonal',g,'Polygonal faults','Small faults in many directions inside one shaly interval.',[f('top','Top of tier (m)',e=>round(.25*e.H),0,30000),f('base','Base of tier (m)',e=>round(.45*e.H),1,30000),f('cell','Block size (m)',e=>round(.05*e.L),10,10000),f('throw','Throw (m)',e=>round(.012*e.H),0,500),SEED],(p,e)=>{
  const s=seedOf(p,e),mid=(p.top+p.base)/2,half=max(1,(p.base-p.top)/2);
  // Nearest cell centre: its random number and its index.
  const cell=q=>{const x=(q.x+(q.z-mid)*.45)/p.cell,y=q.y/p.cell,i=floor(x),j=floor(y);let best=9,a=0,id=0;for(let m=-1;m<2;m++)for(let n=-1;n<2;n++){const d=hypot(i+m+.15+.7*hash(i+m,j+n,1,s)-x,j+n+.15+.7*hash(i+m,j+n,2,s)-y);if(d<best){best=d;a=hash(i+m,j+n,3,s);id=((i+m)*211+(j+n)*3)&16383;}}return [a,id+1];};
  return steps([cut(q=>{const t=(q.z-mid)/half;if(abs(t)<1)q.z+=(2*cell(q)[0]-1)*p.throw*(1-t*t);},'polygonal',round(atan2(1,.45)/rad),2*p.throw,0,q=>{const t=(q.z-mid)/half;return t*t>.95||!p.throw?0:cell(q)[1];})],p.throw);});

 // ── Salt and mobile rock ──
 g='Salt & mobile shale';
 add('diapir',g,'Diapir or salt wall','Stem with a bulb. Beds turn up against it, bow over it and sink into a rim syncline.',[X(),Y,AZ(),f('top','Crest depth (m)',e=>round(.15*e.H),0,30000),f('base','Source depth (m)',e=>round(.9*e.H),50,30000),f('stem','Stem radius (m)',e=>round(.05*e.L),5,50000),f('bulb','Bulb radius (m)',e=>round(.09*e.L),5,50000),f('wall','Length / width (1 = plug)',1,1,30),f('lift','Upturn of beds (m)',e=>round(.12*e.H),0,5000),f('rim','Rim syncline depth (m)',e=>round(.04*e.H),0,3000),f('flank','Deformed zone width (m)',e=>round(.09*e.L),5,50000),f('cap','Caprock thickness (m)',0,0,500),f('uneven','Surface roughness (%)',15,0,60),SEED,rock('Salt'),QP],(p,e)=>{
  const F=frame(p,e),H=max(1,p.base-p.top),s=seedOf(p,e),head=min(.45,p.bulb/H),R=t=>t<head?p.bulb*sqrt(max(0,1-((head-t)/head)**2)):p.stem+(p.bulb-p.stem)*bell((t-head)/.16)+p.stem*1.5*bell((1-t)/.1);
  const dist=(q,t)=>{const u=F.u(q),v=F.v(q)/p.wall;return hypot(u,v)-R(t)*(1+p.uneven/100*noise(u/p.bulb*1.7+5,v/p.bulb*1.7,t*7,s));};
  return {down:p.rim*1.1,fill(q,o){if(q.z<p.top||q.z>p.base)return false;if(dist(q,(q.z-p.top)/H)>=0)return false;if(p.cap&&q.z<p.top+p.cap)return put(o,6000,2.9,3350,p.qp);return fillRock(o,p);},
   map(q){const t=(q.z-p.top)/H,above=t<0,u=F.u(q),v=F.v(q)/p.wall,r=hypot(u,v),d=above?max(0,r-p.bulb*.3):max(0,dist(q,min(1,t))),w=p.flank,side=above?exp(q.z<p.top?(q.z-p.top)/max(w,1):0):ease((1-t)*3);q.z+=(p.lift*exp(-d/w)-p.rim*bell((d-2.2*w)/(.9*w)))*side*ease(q.z/max(1,.1*H)+.15);}};});
 add('pillow',g,'Salt pillow','Swelling of a salt layer. Overburden rises by the exact salt thickness.',[X(),Y,AZ(),f('base','Base of salt (m)',e=>round(.8*e.H),10,30000),f('height','Height (m)',e=>round(.18*e.H),1,8000),f('rx','Radius along azimuth (m)',e=>round(.18*e.L),10,1e5),f('ry','Radius across azimuth (m)',(e,p)=>p.rx,10,1e5),f('sheet','Salt left around it (m)',e=>round(.01*e.H),0,2000),GROW,rock('Salt'),QP],(p,e)=>{
  const F=frame(p,e),h=q=>p.sheet+p.height*bell(hypot(F.u(q)/p.rx,F.v(q)/p.ry)),G=grown(p,p.height);return {down:0,fill:(q,o)=>q.z<p.base&&q.z>=p.base-h(q)&&fillRock(o,p),map(q){if(q.z<p.base)q.z+=h(q)*growth(q.z,min(G,p.base/2));}};});
 add('minibasins',g,'Salt minibasins','Sediment sinks into thick salt between ridges. Welds form where basins reach the base.',[X(),Y,AZ(),f('top','Mean top of salt (m)',e=>round(.45*e.H),1,30000),f('base','Base of salt (m)',e=>round(.8*e.H),10,30000),f('length','Basin spacing (m)',e=>round(e.L/3),50,2e5),f('sink','Relief of salt top (m)',e=>round(.3*e.H),0,10000),f('vary','Irregularity (%)',30,0,100),SEED,rock('Salt'),QP],(p,e)=>{
  const F=frame(p,e),s=seedOf(p,e),shape=q=>{const u=F.u(q)/p.length,v=F.v(q)/p.length,n=p.vary/100*noise(u*1.3,v*1.3,0,s);return clamp(cos(TAU*(u+.3*n))*(e.W?.6+.4*cos(TAU*v*.8):1)+.5*n,-1,1)/2;};
  return {down:p.sink/2,fill(q,o){return q.z<p.base&&q.z>=p.top+p.sink*shape(q)&&fillRock(o,p);},map(q){if(q.z<p.base){const d=p.sink*shape(q);q.z-=d*growth(q.z,max(p.top,1.6*abs(d)));}}};});
 add('sheet',g,'Allochthonous salt sheet','Salt that flowed over younger beds from a leaning feeder.',[X(),Y,AZ(0,'Flow direction (°)'),f('top','Top depth (m)',e=>round(.25*e.H),0,30000),f('thick','Thickness (m)',e=>round(.14*e.H),1,5000),f('long','Length (m)',e=>round(.45*e.L),20,2e5),f('wide','Width across flow (m)',(e,p)=>p.long,20,2e5),f('feeder','Feeder width (m)',e=>round(.03*e.L),0,20000),f('base','Feeder root depth (m)',e=>round(.92*e.H),10,30000),f('lean','Feeder lean (°)',25,-60,60),SEED,rock('Salt'),QP],(p,e)=>{
  const F=frame(p,e),s=seedOf(p,e);return {down:0,fill(q,o){const u=F.u(q),v=F.v(q),a=u/(p.long/2),b=v/(p.wide/2),r=hypot(a,b);if(r<1){const n=1+.25*noise(a*3,b*3,0,s),h=p.thick*sqrt(1-r*r),up=p.top+.25*p.thick*r*r;if(q.z>=up&&q.z<up+h*n)return fillRock(o,p);}
   if(p.feeder&&q.z>=p.top+.3*p.thick&&q.z<p.base){const c=-p.long*.3-(q.z-p.top)*tan(p.lean*rad);if(abs(u-c)<p.feeder/2*(1+.7*(q.z-p.top)/(p.base-p.top))&&abs(b)<.4)return fillRock(o,p);}return false;}};});

 // ── Erosion and sediment bodies ──
 g='Erosion & deposition';
 const beds=(p,o,i,s)=>fillRock(o,p,p.contrast/100*(2*hash(i,9,1,s)-1)),CON=f('contrast','Contrast between beds (%)',14,0,60);
 add('unconformity',g,'Unconformity with new cover','Cuts off everything older at an uneven surface and lays new beds above.',[X(),Y,AZ(0,'Direction of dip (°)'),f('depth','Depth (m)',e=>round(.3*e.H),0,30000),f('dip','Dip of surface (°)',0,-30,30),f('relief','Relief (m)',e=>round(.05*e.H),0,3000),f('length','Relief length (m)',e=>round(.3*e.L),20,1e5),f('style','Cover','Onlap',0,0,['Onlap','Drape','Downlap']),f('bed','Bed thickness (m)',e=>max(5,round(.025*e.H)),2,2000),CON,SEED,near('depth',.88)],(p,e)=>{
  const F=frame(p,e),s=seedOf(p,e),t=tan(p.dip*rad);return {down:0,fill(q,o){const u=F.u(q),S=max(0,p.depth+u*t+p.relief*rough(q.x/p.length,q.y/p.length,0,s,3));if(q.z>=S)return false;return beds(p,o,floor((p.style==='Drape'?S-q.z:p.style==='Downlap'?q.z+(q.z>0?.09*u:0)+5e4:q.z)/p.bed),s);}};});
 add('valley',g,'Incised valley','Valley cut into older beds and filled in stages, with a coarse base.',[X(),Y,AZ(90,'Direction of flow (°)'),f('top','Top depth (m)',e=>round(.2*e.H),0,30000),f('deep','Incision (m)',e=>round(.09*e.H),1,3000),f('width','Width (m)',e=>round(.16*e.L),5,50000),f('shape','Cross-section','V-shaped',0,0,['V-shaped','U-shaped','Terraced']),f('bend','Meander amplitude (m)',e=>round(.05*e.L),0,20000),f('length','Meander length (m)',e=>round(.6*e.L),20,2e5),f('bed','Fill bed thickness (m)',e=>max(4,round(.012*e.H)),2,1000),f('fill','Fill','Onlapping beds',0,0,['Onlapping beds','Uniform','Chaotic']),CON,SEED,near('top',.9)],(p,e)=>{
  const F=frame(p,e),s=seedOf(p,e);return {down:0,fill(q,o){if(q.z<p.top)return false;const u=F.u(q),r=abs(F.v(q)-p.bend*sin(TAU*u/p.length+s%7))/(p.width/2);if(r>=1)return false;let d=p.shape==='U-shaped'?1-r**4:1-r**1.4;if(p.shape==='Terraced')d=r<.45?1-.35*(r/.45)**3:.6*(r<.75?1:max(0,1-((r-.75)/.25)**2));const base=p.top+p.deep*d;if(q.z>=base)return false;
   if(q.z>base-.12*p.deep)return fillRock(o,p,.12);if(p.fill==='Uniform')return fillRock(o,p);if(p.fill==='Chaotic')return beds(p,o,floor(4*rough(u/p.width*3,F.v(q)/p.width*6,q.z/p.bed/2,s)+9),s);return beds(p,o,floor((q.z-p.top)/p.bed),s);}};});
 add('channels',g,'Channel belt','Stacked meandering channels that build up and shift sideways, with levees.',[X(),Y,AZ(90,'Direction of flow (°)'),f('top','Depth of youngest channel (m)',e=>round(.35*e.H),0,30000),f('count','Channels',6,1,40),f('width','Channel width (m)',e=>round(.05*e.L),5,20000),f('deep','Channel depth (m)',e=>max(6,round(.02*e.H)),1,1000),f('climb','Vertical step (m)',(e,p)=>round(.8*p.deep),0,1000),f('shift','Sideways step (m)',(e,p)=>round(.7*p.width),0,20000),f('bend','Meander amplitude (m)',(e,p)=>round(1.5*p.width),0,20000),f('length','Meander length (m)',(e,p)=>round(10*p.width),20,2e5),f('levee','Levee height (% of depth)',25,0,100),SEED,near('top',.86)],(p,e)=>{
  const F=frame(p,e),s=seedOf(p,e),n=round(p.count),list=[];let at=0;for(let i=0;i<n;i++){at+=p.shift*(2*hash(i,1,1,s)-1);list.push({at,z:p.top+i*p.climb,a:TAU*hash(i,2,1,s),b:TAU*hash(i,3,1,s),m:p.bend*(.7+.6*hash(i,4,1,s)),c:.1*(2*hash(i,5,1,s)-1)});}
  return {down:0,fill(q,o){if(q.z<p.top-p.deep||q.z>p.top+n*p.climb+p.deep)return false;const u=F.u(q),v=F.v(q);for(const c of list){const w=v-c.at-c.m*(sin(TAU*u/p.length+c.a)+.35*sin(TAU*2.3*u/p.length+c.b)),r=abs(w)/(p.width/2),z=q.z-c.z;if(r<1&&z>=0&&z<p.deep*(1-r*r)*(1+.25*w/p.width))return fillRock(o,p,c.c);if(p.levee&&r>=.75&&r<3&&z<0&&z>-p.deep*p.levee/100*(r<1?(r-.75)*4:1-(r-1)/2))return fillRock(o,p,.08);}return false;}};});
 add('lobes',g,'Turbidite lobes','Stacked sand lobes. Each one settles into the lows left by earlier lobes.',[X(),Y,AZ(),f('base','Base depth (m)',e=>round(.55*e.H),1,30000),f('count','Lobes',8,1,40),f('rx','Lobe radius along azimuth (m)',e=>round(.18*e.L),10,1e5),f('ry','Lobe radius across azimuth (m)',(e,p)=>round(.6*p.rx),10,1e5),f('thick','Lobe thickness (m)',e=>max(5,round(.018*e.H)),1,500),f('mud','Shale between lobes (%)',25,0,80),f('area','Spread of lobes (m)',(e,p)=>round(1.3*p.rx),0,1e5),SEED,near('base',.85)],(p,e)=>{
  const F=frame(p,e),r=rng(seedOf(p,e)),list=[],one=(l,u,v)=>{const d=((u-l.u)/p.rx)**2+((v-l.v)/p.ry)**2;return d<1?p.thick*(1-d)*l.h:0;},topo=(u,v)=>list.reduce((t,l)=>t+one(l,u,v),0);
  for(let i=0;i<round(p.count);i++){let best=1e9,l;for(let k=0;k<12;k++){const u=p.area*(2*r()-1),v=e.W?p.area*(2*r()-1)*p.ry/p.rx:0,h=topo(u,v);if(h<best){best=h;l={u,v};}}l.h=.7+.6*r();l.c=.12*(r()-.5);list.push(l);}
  return {down:0,fill(q,o){let z=p.base-q.z;if(z<=0||z>p.count*p.thick*1.3)return false;const u=F.u(q),v=F.v(q);for(const l of list){const h=one(l,u,v);if(z<h)return z<h*(1-p.mud/100)?fillRock(o,p,l.c):put(o,p.vp*1.13,p.rho*1.04);z-=h;}return false;}};});
 add('delta',g,'Prograding clinoforms','Delta or shelf margin with topsets, foresets and bottomsets that build outwards and upwards.',[X(35),Y,AZ(0,'Direction of progradation (°)'),f('top','Shelf depth (m)',e=>round(.2*e.H),0,30000),f('height','Clinoform height (m)',e=>round(.14*e.H),2,3000),f('count','Clinoforms',12,2,60),f('step','Outward step (m)',e=>round(.035*e.L),5,20000),f('rise','Upward step (m)',e=>max(1,round(.004*e.H)),-200,500),f('dip','Steepest foreset dip (°)',(e,p)=>clamp(round(Math.atan(p.height/(.2*e.L))/rad*1.3),2,30),.5,35),f('sand','Topset Vp change (%)',-12,-50,50),CON,SEED,near('top',1)],(p,e)=>{
  const F=frame(p,e),s=seedOf(p,e),n=round(p.count),w=p.height/2/tan(p.dip*rad);
  return {down:0,fill(q,o){const u=F.u(q),z=i=>p.top+(n-i)*p.rise+p.height*(.5+.5*Math.tanh((u-i*p.step)/w));if(q.z<z(n)||q.z>=z(0))return false;let a=0,b=n;while(b-a>1){const m=(a+b)>>1;if(q.z<z(m))a=m;else b=m;}
   const t=(u-b*p.step)/w,c=p.contrast/100*(2*hash(b,9,1,s)-1);return fillRock(o,p,c+(t<-1?p.sand/100:0));}};});
 add('waves',g,'Sediment waves or drift','Migrating mud waves and contourite drifts between two depths.',[X(),Y,AZ(),f('top','Top depth (m)',e=>round(.25*e.H),0,30000),f('base','Base depth (m)',e=>round(.38*e.H),1,30000),f('length','Wavelength (m)',e=>round(.12*e.L),10,50000),f('amp','Wave height (m)',e=>max(3,round(.012*e.H)),0,500),f('lean','Migration (m per m of height)',2,-20,20),f('bed','Bed thickness (m)',e=>max(4,round(.012*e.H)),2,500),CON,SEED,near('top',.95)],(p,e)=>{
  const F=frame(p,e),s=seedOf(p,e);return {down:0,fill(q,o){if(q.z<p.top||q.z>=p.base)return false;return beds(p,o,floor((q.z+p.amp/2*sin(TAU*(F.u(q)+p.lean*q.z)/p.length))/p.bed),s);}};});
 add('dunes',g,'Cross-bedded dunes','Aeolian sets with inclined foresets between flat bounding surfaces.',[X(),Y,AZ(0,'Wind direction (°)'),f('top','Top depth (m)',e=>round(.5*e.H),0,30000),f('base','Base depth (m)',e=>round(.62*e.H),1,30000),f('set','Set thickness (m)',e=>max(8,round(.03*e.H)),2,500),f('dip','Foreset dip (°)',24,5,34),f('bed','Foreset spacing (m)',e=>max(10,round(.008*e.L)),2,2000),CON,SEED,rock('Sandstone')],(p,e)=>{
  const F=frame(p,e),s=seedOf(p,e),c=1/tan(p.dip*rad);return {down:0,fill(q,o){if(q.z<p.top||q.z>=p.base)return false;const i=floor((q.z-p.top)/p.set),z=q.z-p.top-i*p.set,w=(1-z/p.set)**1.5;return fillRock(o,p,p.contrast/100*(2*hash(floor((F.u(q)-(z+w*p.set*.4)*c+i*977)/p.bed),i,1,s)-1));}};});
 add('slump',g,'Mass-transport complex','Breaks existing beds into blocks and folds them above a shear surface.',[X(),Y,AZ(0,'Slide direction (°)'),f('top','Top depth (m)',e=>round(.18*e.H),0,30000),f('thick','Thickness (m)',e=>round(.1*e.H),2,3000),f('long','Length (m)',e=>round(.6*e.L),20,2e5),f('wide','Width across slide (m)',(e,p)=>p.long,20,2e5),f('block','Block size (m)',e=>round(.05*e.L),5,10000),f('chaos','Disruption (%)',70,0,200),f('stiff','Vp increase from dewatering (%)',5,-40,60),SEED],(p,e)=>{
  const F=frame(p,e),s=seedOf(p,e),inside=q=>{const r=hypot(F.u(q)/(p.long/2),F.v(q)/(p.wide/2));if(r>=1)return 0;const t=(q.z-p.top)/(p.thick*sqrt(1-r**4));return t>0&&t<1?1:0;};
  return {down:p.thick*p.chaos/100,tint(q,o){if(inside(q)&&o.k>-2)scale(o,p.stiff/100);},map(q){if(!inside(q))return;const a=p.chaos/100,x=q.x/p.block,y=q.y/p.block,z=q.z/p.thick*2,i=floor(x+.4*noise(x,y,z,s)),j=floor(y);q.x+=a*p.block*noise(x*.8,y*.8,z,s+1);q.z+=a*p.thick*(.35*(2*hash(i,j,1,s)-1)+.35*rough(x*1.6,y*1.6,z,s+2)+.8*(hash(i,j,2,s)-.5)*((x-i)-.5));}};});
 add('markers',g,'Marker beds','Thin beds that follow the older layering, such as coal seams or evaporite stringers.',[layerField,f('first','First bed below layer top (m)',e=>round(.02*e.H),0,10000),f('count','Beds',4,1,60),f('space','Spacing (m)',e=>round(.03*e.H),2,3000),f('thick','Bed thickness (m)',10,1,500),f('gaps','Missing parts (%)',0,0,90),f('length','Length of gaps (m)',e=>round(.1*e.L),10,50000),SEED,rock('Coal')],(p,e)=>{
  const s=seedOf(p,e);return {down:0,tint(q,o){if(o.k!==round(p.layer)-2)return;const t=o.t-p.first,i=floor(t/p.space);if(i<0||i>=p.count||t-i*p.space>=p.thick)return;if(p.gaps&&(noise(q.x/p.length,q.y/p.length,i*3.3,s)+1)/2<p.gaps/100)return;const k=o.k;fillRock(o,p);o.k=k;}};});
 add('wedge',g,'Pinch-out wedge','Bed that thins to nothing, for tuning and trap studies.',[X(),Y,AZ(0,'Direction of thinning (°)'),f('top','Top depth (m)',e=>round(.45*e.H),0,30000),f('thick','Largest thickness (m)',e=>round(.04*e.H),1,3000),f('long','Length to pinch-out (m)',e=>round(.4*e.L),10,2e5),f('wide','Width (m, 0 = endless)',0,0,2e5),f('dip','Dip of top (°)',0,-45,45),near('top',.88),QP],(p,e)=>{
  const F=frame(p,e),t=tan(p.dip*rad);return {down:0,fill(q,o){const u=F.u(q),a=.5-u/p.long;if(a<=0||a>1||p.wide&&abs(F.v(q))>p.wide/2)return false;const z=q.z-p.top-u*t;return z>=0&&z<p.thick*a&&fillRock(o,p);}};});
 add('injectites',g,'Sand injections','Sand forced up into mud from a buried sand body: wings that climb from its edges, and thin steep dykes above it.',[X(),Y,AZ(),f('top','Top of the sand body (m)',e=>round(.42*e.H),1,30000),f('body','Thickness of the sand body (m)',e=>max(10,round(.035*e.H)),0,2000),f('radius','Radius of the sand body (m)',e=>round(.12*e.L),10,50000),f('ratio','Length / width',1.6,1,30),f('dip','Dip of the wings (°)',28,5,75),f('climb','Height of the wings (m)',e=>round(.09*e.H),0,3000),f('wing','Thickness of the wings (m)',e=>max(8,round(.01*e.H)),1,300),f('count','Dykes',5,0,40),SEED,rock('Sandstone'),QP],(p,e)=>{
  const F=frame(p,e),s=seedOf(p,e),r=rng(s),t=tan(p.dip*rad),wide=p.radius/p.ratio,list=Array.from({length:round(p.count)},()=>({x:(1.5*r()-.75)*p.radius,a:(r()-.5)*1.1,h:p.climb*(.4+.7*r()),w:p.wing*(.4+.5*r()),y:(r()-.5)*wide,l:wide*(.3+.5*r())}));
  return {down:0,fill(q,o){const z=q.z-p.top,u=F.u(q),v=F.v(q);if(z>p.body||z<-1.2*p.climb-p.wing)return false;const n=1+.18*noise(u/p.radius*2.2,v/p.radius*2.2,0,s),m=hypot(u/p.radius,v/wide)/n,out=(m-1)*min(p.radius,wide)*n;
   if(z>=0&&m<1&&z<p.body*sqrt(1-m*m*.9))return fillRock(o,p);const rise=out*t,most=p.climb*(.75+.25*noise(u/p.radius*3,v/p.radius*3,4,s));
   if(out>=0&&rise<most&&abs(-z-rise)<p.wing/2/cos(p.dip*rad)*(1-.5*rise/max(1,p.climb)))return fillRock(o,p);
   for(const l of list)if(z<0&&-z<l.h&&abs(u-l.x+z*l.a+.3*l.w*noise(z/40,l.x,1,s))<l.w/2&&(!e.W||abs(v-l.y)<l.l))return fillRock(o,p);return false;}};});

 // ── Carbonates and karst ──
 g='Carbonates & karst';
 add('platform',g,'Carbonate platform','Isolated platform with raised rims, bedded lagoon and debris slopes.',[X(),Y,AZ(),f('top','Top depth (m)',e=>round(.4*e.H),0,30000),f('height','Height (m)',e=>round(.16*e.H),2,5000),f('rx','Top radius along azimuth (m)',e=>round(.2*e.L),10,1e5),f('ry','Top radius across azimuth (m)',(e,p)=>p.rx,10,1e5),f('slope','Slope angle (°)',22,3,60),f('rim','Rim width (m)',e=>round(.025*e.L),1,10000),f('bed','Lagoon bed thickness (m)',e=>max(5,round(.018*e.H)),2,500),f('drape','Drape of younger beds (% of height)',20,0,100),CON,SEED,rock('Limestone'),QP],(p,e)=>{
  const F=frame(p,e),s=seedOf(p,e),run=1/tan(p.slope*rad),edge=q=>{const u=F.u(q),v=F.v(q),r=hypot(u/p.rx,v/p.ry);return (r-1)*min(p.rx,p.ry)+.12*p.rx*noise(u/p.rx*2.5,v/p.ry*2.5,0,s);};
  return {down:0,fill(q,o){const d=edge(q),z=q.z-p.top;if(z>=p.height)return false;const crest=d<0&&d>-p.rim*2?-.06*p.height*bell((d+p.rim)/p.rim*1.5):0;if(d<=0){if(z<crest)return false;if(d>-p.rim*2)return fillRock(o,p,.06);return beds(p,o,floor(z/p.bed),s);}if(z<d/run)return false;return fillRock(o,p,-.12-.05*(floor(3*(z-d/run)/p.height)%2));},
   map(q){if(q.z<p.top+p.height){const d=edge(q),h=d<0?1:max(0,1-d/(p.height*run));q.z+=p.height*p.drape/100*h*ease(q.z/max(1,p.top));}}};});
 add('reefs',g,'Pinnacle reefs','Field of steep reefs with drape above.',[f('base','Base depth (m)',e=>round(.6*e.H),1,30000),f('height','Height (m)',e=>round(.09*e.H),2,3000),f('radius','Radius (m)',e=>round(.025*e.L),5,20000),f('count','Reefs',6,1,60),f('drape','Drape above (% of height)',25,0,100),SEED,rock('Limestone'),QP],(p,e)=>{
  const r=rng(seedOf(p,e)),list=Array.from({length:round(p.count)},()=>({x:e.L*(.05+.9*r()),y:e.W*r(),a:.6+.8*r(),h:.6+.4*r()})),high=q=>{let h=0;for(const l of list){const d=hypot(q.x-l.x,q.y-l.y)/(p.radius*l.a);if(d<2.2)h=max(h,p.height*l.h*(d<1?(1-d**3)**.6:0));}return h;},soft=q=>{let h=0;for(const l of list)h=max(h,p.height*l.h*bell(hypot(q.x-l.x,q.y-l.y)/(1.4*p.radius*l.a)));return h;};
  return {down:0,fill:(q,o)=>q.z<p.base&&q.z>=p.base-high(q)&&fillRock(o,p),map(q){if(p.drape&&q.z<p.base)q.z+=soft(q)*p.drape/100*exp((q.z-p.base+p.height)/(4*p.height)*(q.z<p.base-p.height?1:0));}};});
 add('collapse',g,'Paleocave collapse','Cave roofs that fell in: sagging beds and breccia pipes above caves.',[f('base','Cave level (m)',e=>round(.6*e.H),1,30000),f('height','Height of collapse (m)',e=>round(.15*e.H),2,3000),f('radius','Pipe radius (m)',e=>round(.03*e.L),5,20000),f('sag','Sag (m)',e=>round(.02*e.H),0,500),f('cave','Cave height (m)',e=>max(4,round(.008*e.H)),0,200),f('count','Pipes',5,1,60),f('soft','Vp change in breccia (%)',-14,-70,30),SEED,f('vp','Cave fill Vp (m/s)',2200,340,9000),f('rho','Cave fill density (g/cm³)',1.9,.5,4),f('vs','Cave fill Vs (m/s, 0 = from Vp/Vs)',700,0,6000)],(p,e)=>{
  const s=seedOf(p,e),r=rng(s),list=Array.from({length:round(p.count)},()=>({x:e.L*(.05+.9*r()),y:e.W*r(),a:.6+.8*r()})),near=q=>{let b=9;for(const l of list)b=min(b,hypot(q.x-l.x,q.y-l.y)/(p.radius*l.a));return b;};
  return {down:p.sag,fill(q,o){return p.cave>0&&q.z<p.base&&q.z>=p.base-p.cave&&near(q)<1.3&&noise(q.x/p.radius*3,q.y/p.radius*3,1,s)>-.35&&fillRock(o,p);},tint(q,o){if(q.z<p.base&&q.z>p.base-p.height&&near(q)<.8+.2*(q.z-p.base)/p.height)scale(o,p.soft/100*(.6+.2*floor(3*(noise(q.x/p.radius*4,q.y/p.radius*4,q.z/p.radius*4,s)+1)/2)));},map(q){if(q.z<p.base){const d=near(q);if(d<2)q.z-=p.sag*bell(d)*ease((q.z-p.base+2*p.height)/p.height);}}};});
 add('dolomite',g,'Fault-zone alteration','Dolomite, cement or damage around a fault plane, widest in one layer or everywhere.',[X(),Y,STRIKE,f('dip','Dip (°)',70,10,90),f('width','Half width (m)',e=>round(.03*e.L),1,10000),f('layer','Only in layer (0 = all)',0,0,200),f('change','Vp change (%)',12,-60,60),f('dense','Density change (%)',4,-30,30),f('steps','Zones',3,1,8),SEED],(p,e)=>{
  const F=frame(p,e),s=seedOf(p,e),c=p.dip>89.9?0:1/tan(p.dip*rad),S=sin(p.dip*rad),n=round(p.steps);return {down:0,tint(q,o){if(p.layer&&o.k!==round(p.layer)-2)return;const d=abs(F.u(q)-q.z*c)*S/(p.width*(1+.5*noise(q.y/p.width/2,q.z/p.width/2,3,s)));if(d>=1)return;const a=(n-floor(d*n))/n;scale(o,p.change/100*a,p.dense/100*a);}};});

 // ── Simulated deposition ──
 // The simulation runs once per set of values. A point is then looked up in its beds, so every later event acts on them.
 g='Simulated deposition';
 const PACK=[f('top','Top depth (m)',e=>round(.28*e.H),0,30000),f('thick','Largest thickness (m)',e=>max(20,round(.16*e.H)),5,5000),f('steps','Time steps',60,10,120)],LATE=[f('burial','Deepest burial below present (m)',0,0,8000),f('porous','Porosity (% of the compaction trend)',100,30,150),SEED,QP],WAVES=(n,label='Sea-level cycles')=>f('cycles',label,n,0,30),FLOW=AZ(0,'Direction of transport (°)');
 const simulated=(kind,name,text,fields)=>add(kind,g,name,text,[...PACK.map(a=>({...a})),FLOW,...fields,...LATE],(p,e)=>{
  const r=strata.build(kind,p,e),C=cos(p.az*rad),S=sin(p.az*rad),b={},to=q=>{const x=q.x-e.L/2,y=q.y-e.W/2;return [x*C+y*S+r.lu/2,-x*S+y*C+r.lv/2];};
  return {down:0,strata:r,fill(q,o){if(q.z<p.top||q.z>=p.top+r.deepest)return false;const [u,v]=to(q);if(!strata.find(r,u,v,q.z-p.top,b))return false;put(o,1,1,0,p.qp);strata.rock(o,b.kind,b.share,p.top+b.mid+p.burial,p.porous/100*b.vary);return true;},
   // Older beds follow the first surface. Channels cut into them.
   map(q){if(q.z<p.top)return;const [u,v]=to(q);strata.find(r,u,v,1e9,b);if(q.z>=p.top+b.base)q.z+=r.flat-b.floor;}};});
 simulated('rivers','Meandering rivers','River bends migrate, cut off and jump to new courses while the plain builds up. Leaves point bars, levees and mud plugs.',[f('width','Channel width (m)',e=>round(.028*e.L),5,20000),f('deep','Channel depth (m)',(e,p)=>max(3,round(.07*p.thick)),1,500),f('move','Bank migration per step (% of width)',30,0,100),f('avulsions','Jumps to a new course',9,0,60),f('sand','Sand in the channels (%)',85,20,100),WAVES(2,'Cycles of floodplain growth'),f('swing','Strength of the cycles (%)',50,0,90)]);
 simulated('deltaic','Delta with sea-level cycles','Lobes build out into the sea, switch to low areas and drown when the sea rises. Leaves clinoforms, mouth bars, coals and incised valleys.',[f('start','First shoreline (% along transport)',8,-20,90),f('reach','Advance of the delta (% of survey)',60,5,150),f('slope','Front slope along the lobe (°)',3,.3,20),f('lobes','Lobe switches',14,0,60),f('sand','Sand in the supply (%)',70,10,100),WAVES(2.5),f('sea','Sea-level swing (% of a quarter of the thickness)',50,0,150)]);
 simulated('fan','Deep-water fan','Sand flows follow the slope through channels with levees. Lobes stack in the lows between older ones.',[f('width','Channel width (m)',e=>round(.02*e.L),5,20000),f('reach','Run-out (% of survey)',55,10,120),f('lobe','Lobe length (% of survey)',25,4,80),f('avulsions','Jumps to a new course',24,0,100),f('sand','Sand in the lobes (%)',70,10,100),WAVES(2,'Supply cycles'),f('sea','Strength of the cycles (%)',60,0,100)]);
 simulated('shore','Shoreface and barrier islands','Waves shape a coast that builds out in cycles and steps back when the sea rises. Leaves stacked shoreface sands, barriers, tidal inlets, lagoon mud and coal.',[f('start','Middle position of the coast (% along transport)',45,-50,150),f('trend','Net advance over the whole time (% of survey)',15,-150,150),f('reach','Advance in each cycle (% of survey)',32,0,120),f('long','Length of the shoreface (m)',e=>round(.16*e.L),10,1e5),f('barrier','Barrier width (m)',e=>round(.035*e.L),5,20000),f('inlets','Tidal inlets',3,0,20),f('sand','Sand in the upper shoreface (%)',90,20,100),WAVES(4,'Cycles of advance and flooding')]);
 simulated('tidal','Tidal channels and bars','Channels that widen towards the sea swing over tidal flats. Leaves bars with mud drapes, sand and mud flats and marsh coals.',[f('count','Channels',2,1,8),f('width','Channel width at the mouth (m)',e=>round(.12*e.L),10,50000),f('shrink','Distance over which the width falls to 37% (% of survey)',45,8,500),f('deep','Channel depth (m)',(e,p)=>max(4,round(.16*p.thick)),1,500),f('move','Sideways movement (% of a third of the width per step)',35,0,100),f('jumps','Jumps to a new course',4,0,40),f('sand','Sand in the channels (%)',85,20,100),f('drapes','Mud drapes (%)',45,0,100),WAVES(4,'Spring and neap cycles')]);
 simulated('erg','Wind-blown dune field','Dunes move downwind and climb over each other. Leaves cross-bedded sets between bounding surfaces, with interdune beds that are wetter in some periods.',[f('length','Dune spacing (m)',e=>round(.11*e.L),10,50000),f('high','Dune height (m)',(e,p)=>max(4,round(.17*p.thick)),1,500),f('move','Migration per step (% of the spacing)',22,2,60),f('bend','Curvature of the crests (%)',45,0,100),f('vary','Variation in height (%)',45,0,100),f('sand','Sand in the dunes (%)',95,40,100),WAVES(3,'Wet periods'),f('swing','Strength of the wet periods (%)',60,0,95)]);
 simulated('growth','Carbonate platform growth','Reefs and shoals grow with light and stop at sea level. Low sea level leaves karst, and the margins shed debris.',[f('style','Setting','Isolated platform',0,0,['Isolated platform','Shelf margin']),f('size','Width (% of survey)',50,10,95),f('growth','Growth rate (% of subsidence)',180,20,600),f('slope','Steepest slope (°)',25,3,50),WAVES(5),f('sea','Sea-level swing (m)',e=>max(3,round(.006*e.H)),0,150)]);
 simulated('glacial','Ice sheets and tunnel valleys','Ice advances and melts back. Leaves till, push ridges, outwash sand and mud, and deep tunnel valleys filled in stages.',[f('reach','Reach of the ice (% of survey)',75,5,150),f('valleys','Tunnel valleys in each cycle',3,0,12),f('width','Valley width (m)',e=>round(.05*e.L),5,20000),f('deep','Valley depth (m)',(e,p)=>max(5,round(.42*p.thick)),0,2000),f('push','Height of push ridges (%)',60,0,200),f('scours','Iceberg marks per step',2,0,12),f('sand','Sand in the outwash (%)',88,20,100),WAVES(3,'Ice advances')]);
 simulated('lake','Rift lake that dries out','A closed lake along a border fault grows and shrinks with climate. Leaves organic shale when full, and gypsum and rock salt when it dries out.',[f('full','Lake area when full (% of basin)',85,20,100),f('dry','Lake area when dry (% of basin)',12,2,100),f('salt','Salt supply (%)',50,0,100),f('fans','Deltas at the border fault',2,0,8),f('fan','Length of these deltas (% of survey)',22,2,70),f('sand','Sand in the deltas and beaches (%)',80,20,100),WAVES(3,'Wet and dry cycles')]);

 // ── Igneous and basement ──
 g='Igneous & basement';
 add('sills',g,'Sill complex','Saucer sills that lift the beds above by their thickness, with baked margins.',[f('top','Shallowest depth (m)',e=>round(.45*e.H),0,30000),f('base','Deepest depth (m)',e=>round(.85*e.H),1,30000),f('count','Sills',4,1,25),f('radius','Radius (m)',e=>round(.16*e.L),10,50000),f('thick','Thickness (m)',e=>max(8,round(.015*e.H)),1,1000),f('rise','Climb of the rim (m)',e=>round(.06*e.H),0,3000),f('bake','Vp increase in baked zone (%)',8,0,40),SEED,rock('Dolerite'),QP],(p,e)=>{
  const r=rng(seedOf(p,e)),n=round(p.count),list=Array.from({length:n},(_,i)=>({x:e.L*(.1+.8*r()),y:e.W*r(),z:p.top+(p.base-p.top)*(i+.5+.6*(r()-.5))/n,a:.6+.7*r(),t:.6+.7*r()})).sort((a,b)=>a.z-b.z);
  const at=(l,q)=>{const d=hypot(q.x-l.x,q.y-l.y)/(p.radius*l.a);return d<1?[l.z-p.rise*ease((d-.45)/.45),p.thick*l.t*min(1,sqrt(1-d*d)*1.6)]:null;};
  // Each sill opens space: the beds above move up by its thickness.
  return {down:0,fill(q,o){const z=q.z;for(const l of list){const a=at(l,q);if(!a||q.z>=a[0])continue;if(q.z>=a[0]-a[1]){q.z=z;return fillRock(o,p);}q.z+=a[1];}q.z=z;return false;},tint(q,o){if(!p.bake||o.k===-2)return;for(const l of list){const a=at(l,q);if(a&&(q.z>=a[0]&&q.z<a[0]+a[1]||q.z<a[0]-a[1]&&q.z>=a[0]-2*a[1])){scale(o,p.bake/100);return;}}},map(q){for(const l of list){const a=at(l,q);if(a&&q.z<a[0])q.z+=a[1];}}};});
 add('dykes',g,'Dyke swarm','Steep parallel intrusions with varied spacing and thickness.',[X(20),Y,AZ(0,'Direction across the dykes (°)'),f('count','Dykes',6,1,60),f('space','Spacing (m)',e=>round(.12*e.L),5,50000),f('thick','Thickness (m)',e=>max(10,round(.006*e.L)),1,2000),f('dip','Dip (°)',82,30,90),f('top','Shallowest top (m)',e=>round(.2*e.H),0,30000),f('vary','Variation (%)',50,0,100),SEED,rock('Dolerite'),QP],(p,e)=>{
  const F=frame(p,e),s=seedOf(p,e),c=p.dip>89.9?0:1/tan(p.dip*rad),a=p.vary/100;return {down:0,fill(q,o){const u=F.u(q)-q.z*c+.15*p.space*noise(q.z/800,F.v(q)/3000,0,s);for(let i=max(0,floor(u/p.space)-1);i<=min(round(p.count)-1,floor(u/p.space)+2);i++)if(abs(u-p.space*(i+a*.7*(hash(i,1,1,s)-.5)))<p.thick/2*(1+a*(hash(i,2,1,s)-.5))&&q.z>p.top+a*.4*(e.H-p.top)*hash(i,3,1,s))return fillRock(o,p);return false;}};});
 add('sdr',g,'Seaward-dipping lavas','Fan of lava flows that steepen with depth, as on volcanic margins.',[X(),Y,AZ(0,'Direction of dip (°)'),f('top','Top depth (m)',e=>round(.45*e.H),0,30000),f('thick','Largest thickness (m)',e=>round(.35*e.H),5,15000),f('long','Length (m)',e=>round(.6*e.L),20,3e5),f('dip','Dip at the base (°)',18,1,45),f('bed','Flow thickness (m)',e=>max(8,round(.02*e.H)),2,500),CON,SEED,rock('Basalt'),QP],(p,e)=>{
  const F=frame(p,e),s=seedOf(p,e),t=tan(p.dip*rad);return {down:0,fill(q,o){const u=F.u(q),a=u/p.long+.5,z=q.z-p.top;if(a<=0||a>=1||z<0||z>=p.thick*min(1,1.5*a)*ease((1-a)/.1))return false;return beds(p,o,floor((z-u*t*(.25+.75*z/p.thick)+1e5)/p.bed),s);}};});
 add('volcano',g,'Buried volcano','Layered cone with a conduit and a sagging base.',[X(),Y,f('base','Base depth (m)',e=>round(.5*e.H),1,30000),f('height','Height (m)',e=>round(.18*e.H),2,5000),f('radius','Radius (m)',e=>round(.16*e.L),10,50000),f('pipe','Conduit radius (m)',e=>round(.012*e.L),0,5000),f('crater','Crater radius (% of radius)',8,0,40),f('bed','Flow thickness (m)',e=>max(8,round(.02*e.H)),2,500),CON,f('drape','Drape above (% of height)',15,0,100),SEED,rock('Tuff'),QP],(p,e)=>{
  const F=frame(p,e,0),s=seedOf(p,e),cone=r=>{const a=p.crater/100;return r<1?p.height*(r<a?(1-a)**1.25-(1-r/a)*.12:(1-r)**1.25):0;};return {down:0,fill(q,o){const d=hypot(F.u(q),F.v(q)),r=d/p.radius;if(p.pipe&&d<p.pipe&&q.z>=p.base-p.height*.8)return put(o,5400,2.75,2950,p.qp);const h=cone(r);if(q.z>=p.base||q.z<p.base-h)return false;return beds(p,o,floor((q.z-p.base+h)/p.bed+(1-r)*p.height*.15/p.bed),s);},map(q){if(p.drape&&q.z<p.base){const r=hypot(F.u(q),F.v(q))/p.radius;q.z+=p.drape/100*p.height*bell(1.3*r)*ease(q.z/max(1,p.base-p.height));}}};});
 add('vents',g,'Hydrothermal vents','Pipes from an intrusion that end in a crater or eye at an old seabed.',[f('top','Old seabed depth (m)',e=>round(.25*e.H),0,30000),f('base','Root depth (m)',e=>round(.7*e.H),1,30000),f('count','Vents',4,1,40),f('radius','Crater radius (m)',e=>round(.025*e.L),5,10000),f('sag','Crater depth (m)',e=>round(.025*e.H),0,1000),f('soft','Vp change in pipe (%)',-12,-60,40),SEED],(p,e)=>{
  const s=seedOf(p,e),r=rng(s),list=Array.from({length:round(p.count)},()=>({x:e.L*(.06+.88*r()),y:e.W*r(),a:.6+.8*r()})),near=q=>{let b=9;for(const l of list)b=min(b,hypot(q.x-l.x,q.y-l.y)/(p.radius*l.a));return b;};
  return {down:p.sag,tint(q,o){if(q.z<p.top||q.z>p.base)return;const t=(q.z-p.top)/(p.base-p.top);if(near(q)<.35+.6*exp(-t*9))scale(o,p.soft/100*(.7+.6*hash(floor(q.z/40),floor(q.x/40),1,s)));},map(q){const d=near(q);if(d<2.5&&q.z>=p.top)q.z-=min(q.z-p.top,p.sag*bell(d))*max(0,1-(q.z-p.top)/(p.base-p.top));}};});
 add('basement',g,'Crystalline basement','Rugged basement below a depth, with fault scarps and a weathered cover.',[X(),Y,AZ(0,'Direction of dip (°)'),f('depth','Mean depth (m)',e=>round(.88*e.H),1,30000),f('relief','Relief (m)',e=>round(.1*e.H),0,8000),f('length','Relief length (m)',e=>round(.25*e.L),20,1e5),f('dip','Dip (°)',0,-30,30),f('steps','Fault scarps (0–1)',.3,0,1),f('soil','Weathered thickness (m)',e=>round(.015*e.H),0,500),SEED,rock('Granite'),QP],(p,e)=>{
  const F=frame(p,e),s=seedOf(p,e),t=tan(p.dip*rad);return {down:p.relief,fill(q,o){const u=F.u(q),n=rough(q.x/p.length,q.y/p.length,0,s,4),b=2*hash(floor(u/p.length+.3*noise(F.v(q)/p.length,1,0,s)),5,1,s)-1,S=max(5,p.depth+u*t+p.relief*(n*(1-p.steps)+.8*b*p.steps));if(q.z<S)return false;return fillRock(o,p,q.z<S+p.soil?-.28:0);}};});

 // ── Fluids and rock quality ──
 g='Fluids & rock properties';
 const fluids={Gas:[.06,.2],Oil:[1.2,.78],'CO₂':[.09,.65]};
 // Gassmann: replace part of the brine. Moduli in GPa, velocities in km/s inside.
 const substitute=(o,e,fluid,sat,phi,K0)=>{const v=o.v/1000,s=(o.s||o.v/e.vpvs)/1000,G=o.r*s*s,K=o.r*v*v-4/3*G,Kb=2.6,[Kh,Rh]=fluids[fluid],Kf=1/((1-sat)/Kb+sat/Kh),term=f=>f/(phi*(K0-f)),x=K/(K0-K)-term(Kb)+term(Kf);if(!(K>0&&K<K0))return;const dry=max(.05*K,x/(1+x)*K0),K2=x>0?dry:.35*K,r=o.r+phi*sat*(Rh-1.04);o.v=1000*sqrt((K2+4/3*G)/r);o.s=1000*sqrt(G/r);o.r=r;};
 add('fluid',g,'Oil and gas with flat contacts','Replaces brine in the reservoir above level contacts by Gassmann. The reservoir is a range of layers, or the sands and porous limestones of simulated deposits with their own porosity. Place it after the folds and faults that form the trap.',[X(),Y,f('rocks','Reservoir','Layers',0,0,['Layers','Simulated deposits']),{...layerField,label:'First layer (1 = uppermost)'},f('last','Last layer',(e,p)=>p.layer,1,200),f('contact','Hydrocarbon–water contact depth (m)',e=>round(.5*e.H),1,30000),f('cap','Gas–oil contact depth (m, 0 = no oil)',0,0,30000),f('radius','Only within radius (m, 0 = everywhere)',0,0,1e5),f('fluid','Main fluid','Gas',0,0,['Gas','Oil','CO₂']),f('sat','Saturation (%)',80,1,100),f('phi','Porosity (%)',25,3,45),f('mineral','Mineral bulk modulus (GPa)',37,20,95),QP],(p,e)=>{
  const F=frame(p,e,0);return {down:0,tint(q,o){const own=p.rocks!=='Layers';if(own?!(o.phi>=.08&&o.clay<=.4):o.k<round(p.layer)-2||o.k>round(p.last)-2||o.k<-1)return;if(q.z>=p.contact||p.radius&&hypot(F.u(q),F.v(q))>p.radius)return;substitute(o,e,p.cap>0?q.z<p.cap?'Gas':'Oil':p.fluid,p.sat/100,own?o.phi:p.phi/100,own&&strata.facies[o.facies]?.lime?max(p.mineral,65):p.mineral);if(p.qp)o.q=p.qp;}};});
 // Rock that can hold the moving fluid: sands and porous limestones of simulated deposits, or whole layers.
 const pays=(o,p)=>p.rocks!=='Layers'?o.phi>=.08&&o.clay<=.4:o.k>=round(p.layer)-2&&o.k<=round(p.last)-2&&o.k>=-1;
 const unpack=(text,n)=>{const s=atob(text),a=new Uint8Array(n);let i=0;for(let j=0;j+1<s.length;j+=2){a.fill(s.charCodeAt(j+1),i,i+s.charCodeAt(j));i+=s.charCodeAt(j);}return a;};
 // Saturation and pressure of a flow simulation at one date. Gassmann (1951) for the fluid, and a dry frame that stiffens with effective pressure as in MacBeth (2004).
 function charge(o,e,p,S,dp,depth){
  const own=p.rocks!=='Layers',phi=own?o.phi:p.phi/100,lime=own&&strata.facies[o.facies]?.lime,K0=lime?max(p.mineral,65):p.mineral,v=o.v/1000,s=(o.s||o.v/e.vpvs)/1000,G0=o.r*s*s,K=o.r*v*v-4/3*G0,Kb=2.6,[Kh0,Rh0]=fluids[p.fluid];if(!(K>0&&K<K0))return;
  const p0=.0101*(depth+e.water),gas=p.fluid==='Gas'?clamp(1+dp/p0,.1,3):1,Kh=Kh0*gas,Rh=Rh0*gas,term=f=>f/(phi*(K0-f)),x=K/(K0-K)-term(Kb),dry0=x>0?max(.05*K,x/(1+x)*K0):.05*K;
  const Pe=max(.5,.0116*depth),stiff=q=>1/(1+p.stress*exp(-max(.1,q)/p.scale)),m=stiff(Pe-dp)/stiff(Pe),dry=dry0*m,G=G0*m,wet=Kf=>{const y=dry/(K0-dry)+term(Kf);return y/(1+y)*K0;};
  const base=x>0?0:K-wetOf(dry0,term(Kb),K0),k=p.mixing==='Patchy'?1/((1-S)/(wet(Kb)+4/3*G)+S/(wet(Kh)+4/3*G))-4/3*G:wet(1/((1-S)/Kb+S/Kh)),r=o.r+phi*S*(Rh-1.03);
  o.v=1000*sqrt(max(.1,k+base+4/3*G)/r);o.s=1000*sqrt(G/r);o.r=r;
 }
 const wetOf=(dry,t,K0)=>{const y=dry/(K0-dry)+t;return y/(1+y)*K0;};
 add('state',g,'Reservoir at a date','Saturation and pressure from the reservoir window. Keep it as the youngest event.',[f('rocks','Reservoir','Simulated deposits',0,0,['Layers','Simulated deposits']),f('layer','First layer (1 = uppermost)',2,1,200),f('last','Last layer',(e,p)=>p.layer,1,200),f('fluid','Fluid','CO₂',0,0,['Gas','Oil','CO₂']),f('mixing','Fluid mixing','Uniform',0,0,['Uniform','Patchy']),f('phi','Porosity of layers (%)',25,3,45),f('mineral','Mineral bulk modulus (GPa)',37,20,95),f('stress','Stress sensitivity of the frame',.4,0,3),f('scale','Pressure scale (MPa)',7,1,60)],(p,e,data)=>{
  if(!data)return {down:0};const {nx,ny,nz,dx,dy,dz,x0,y0,z0}=data,n=nx*ny*nz,s=unpack(data.s,n),q8=unpack(data.p,n);
  return {down:0,tint(q,o){if(q.z<z0||q.z>=z0+nz*dz||!pays(o,p))return;const i=clamp(floor((q.x-x0)/dx),0,nx-1),j=ny>1?clamp(floor((q.y-y0)/dy),0,ny-1):0,c=(floor((q.z-z0)/dz)*ny+j)*nx+i,S=s[c]/100,dp=(q8[c]-128)*data.step/1e6;if(S||abs(dp)>.05)charge(o,e,p,S,dp,z0+(floor((q.z-z0)/dz)+.5)*dz);}};});types.state.data=true;
 add('plume',g,'CO₂ plume','Stack of thin gas layers under shale baffles, as at storage sites.',[X(),Y,f('top','Top layer depth (m)',e=>round(.35*e.H),0,30000),f('space','Spacing (m)',e=>round(.03*e.H),2,1000),f('count','Layers',7,1,30),f('radius','Widest radius (m)',e=>round(.14*e.L),5,50000),f('thick','Layer thickness (m)',e=>max(6,round(.011*e.H)),1,200),f('fluid','Fluid','CO₂',0,0,['CO₂','Gas']),f('sat','Saturation (%)',70,1,100),f('phi','Porosity (%)',34,3,45),SEED],(p,e)=>{
  const F=frame(p,e,0),s=seedOf(p,e);return {down:0,tint(q,o){const u=F.u(q),v=F.v(q),d=hypot(u,v),z=q.z-p.top-.15*p.space*noise(q.x/p.radius*2,q.y/p.radius*2,0,s),i=floor(z/p.space);if(i<0||i>=p.count)return;const R=p.radius*(.45+.55*hash(i,1,1,s))*(1+.25*noise(u/p.radius*3,v/p.radius*3,i*2.7,s)),r=d/R;if(r<1&&z-i*p.space<p.thick*sqrt(1-r*r))substitute(o,e,p.fluid,p.sat/100,p.phi/100,37);}};});
 add('leak',g,'Gas chimney','Leakage zone with patchy gas that lowers velocity above a trap.',[X(),Y,f('top','Top depth (m)',e=>round(.12*e.H),0,30000),f('base','Base depth (m)',e=>round(.55*e.H),1,30000),f('radius','Radius (m)',e=>round(.06*e.L),5,20000),f('soft','Vp reduction (%)',14,0,60),f('patch','Patch size (m)',e=>round(.02*e.L),5,5000),f('cover','Gas-bearing part (%)',65,5,100),SEED,f('qp','Qp (0 = none)',35,0,5000)],(p,e)=>{
  const F=frame(p,e,0),s=seedOf(p,e);return {down:0,tint(q,o){if(q.z<p.top||q.z>p.base)return;const t=(q.z-p.top)/(p.base-p.top),r=hypot(F.u(q),F.v(q))/(p.radius*(.55+.45*t)*(1+.35*noise(q.x/p.patch/3,q.y/p.patch/3,q.z/p.patch/3,s)));if(r>=1||(noise(q.x/p.patch,q.y/p.patch,q.z/p.patch*2,s+1)+1)/2>p.cover/100)return;const a=p.soft/100*(r<.6?1:.6);scale(o,-a,-.3*a,.05*a);if(p.qp)o.q=p.qp;}};});
 add('bsr',g,'Gas hydrate and BSR','Hydrate above and free gas below a level that follows the seabed and cuts across beds.',[X(),Y,f('depth','BSR depth (m)',e=>round(.16*e.H),5,3000),f('hydrate','Hydrate zone thickness (m)',e=>round(.05*e.H),0,1000),f('gas','Free gas thickness (m)',e=>round(.012*e.H),0,500),f('up','Vp increase in hydrate (%)',14,0,80),f('soft','Vp reduction in gas (%)',22,0,70),f('radius','Radius (m, 0 = everywhere)',0,0,1e5),f('patch','Patchiness (%)',30,0,100),SEED],(p,e)=>{
  const F=frame(p,e,0),s=seedOf(p,e),n=e.L/9;return {down:0,tint(q,o){const z=q.z-p.depth;if(z<-p.hydrate||z>=p.gas||p.radius&&hypot(F.u(q),F.v(q))>p.radius)return;if((noise(q.x/n,q.y/n,z<0?0:5,s)+1)/2<p.patch/100*.8)return;if(z<0)scale(o,p.up/100*(z>-.5*p.hydrate?1:.5),0,p.up/100);else scale(o,-p.soft/100,-.04,0);}};});
 add('layering',g,'Fine layering','Random thin beds inside one layer or all layers. They follow the bedding and give realistic background reflections.',[f('layer','Only in layer (0 = all)',0,0,200),f('bed','Mean bed thickness (m)',e=>max(8,round(.012*e.H)),2,1000),f('vary','Thickness variation (%)',70,0,95),f('sand','Sand share (%)',45,0,100),f('contrast','Sand Vp change (%)',-10,-60,60),f('noise','Random part (%)',5,0,40),f('length','Lateral change of beds (m, 0 = none)',0,0,2e5),SEED],(p,e)=>{
  const s=seedOf(p,e),a=p.vary/100;return {down:0,tint(q,o){if(o.k===-2||p.layer&&o.k!==round(p.layer)-2)return;const t=o.t/p.bed,i=floor(t),k=o.k+3,edge=j=>j+a*(hash(j,k,1,s)-.5),n=t<edge(i)?i-1:t>=edge(i+1)?i+1:i,m=p.length?floor(2.5*noise(q.x/p.length,q.y/p.length,n*1.9+k*50,s)+2.5):0,c=(hash(n,k,2+m,s)<p.sand/100?p.contrast/100:0)+p.noise/100*(2*hash(n,k,20+m,s)-1);scale(o,c);}};});
 add('facies',g,'Sand and shale facies','Random sand bodies with chosen size and share, by truncating a correlated field.',[f('layer','Only in layer (0 = all)',(e)=>min(e.layers.length,3),0,200),f('sand','Sand share (%)',35,1,99),f('rx','Body length along inline (m)',e=>round(.12*e.L),5,1e5),f('ry','Body length across inlines (m)',(e,p)=>p.rx,5,1e5),f('rz','Body thickness (m)',e=>max(8,round(.02*e.H)),2,2000),f('contrast','Sand Vp change (%)',-12,-60,60),f('dense','Sand density change (%)',-5,-30,30),SEED],(p,e)=>{
  const s=seedOf(p,e),all=Array.from({length:2000},(_,i)=>rough(i*3.71+.3,e.W?i*1.93+.6:0,i*.77+.1,s,2)).sort((a,b)=>b-a),cut=all[min(1999,floor(p.sand*20))];
  return {down:0,tint(q,o){if(o.k===-2||p.layer&&o.k!==round(p.layer)-2)return;if(rough(q.x/p.rx*1.6,q.y/p.ry*1.6,o.t/p.rz*1.6+o.k*30,s,2)>cut)scale(o,p.contrast/100,p.dense/100,.5*p.contrast/100);}};});
 add('random',g,'Rock heterogeneity','Fractal velocity variation (von Kármán type) drawn in small steps.',[f('layer','Only in layer (0 = all)',0,0,200),f('std','Vp variation (%)',4,0,40),f('rx','Length along inline (m)',e=>round(.06*e.L),5,1e5),f('ry','Length across inlines (m)',(e,p)=>p.rx,5,1e5),f('rz','Length in depth (m)',e=>max(10,round(.02*e.H)),2,5000),f('hurst','Roughness (Hurst 0–1)',.5,0,1),f('levels','Velocity steps',7,2,20),SEED],(p,e)=>{
  const s=seedOf(p,e),w=2**-p.hurst,n=max(1,round((p.levels-1)/2));return {down:0,tint(q,o){if(p.layer&&o.k!==round(p.layer)-2)return;let x=q.x/p.rx,y=q.y/p.ry,z=q.z/p.rz,a=1,t=0,m=0;for(let i=0;i<4;i++){t+=a*noise(x,y,z,s+i*7919);m+=a*a;a*=w;x=2*x+3.7;y*=2;z=2*z+1.3;}const v=clamp(t/sqrt(m)/.45,-2.5,2.5);scale(o,p.std/100*2.5*round(v/2.5*n)/n);}};});
 add('pressure',g,'Overpressure','Velocity drop below an uneven top of overpressure.',[f('top','Top depth (m)',e=>round(.55*e.H),0,30000),f('ramp','Transition thickness (m)',e=>round(.06*e.H),1,3000),f('base','Base depth (m, 0 = none)',0,0,30000),f('soft','Vp reduction (%)',14,0,50),f('relief','Relief of the top (m)',e=>round(.04*e.H),0,3000),f('length','Relief length (m)',e=>round(.3*e.L),20,1e5),SEED],(p,e)=>{
  const s=seedOf(p,e);return {down:0,tint(q,o){if(o.k===-2||p.base&&q.z>p.base)return;const t=(q.z-p.top-p.relief*rough(q.x/p.length,q.y/p.length,0,s,2))/p.ramp;if(t<=0)return;const a=p.soft/100*min(6,floor(t*6)+1)/6;scale(o,-a,-.2*a,-1.3*a);}};});
 // Rock keeps the compaction of its deepest burial. The change is the ratio of the published trends at both depths, in steps of 1%.
 const trend=z=>{const a={},b={};strata.rock(a,strata.F.channel,1,z);strata.rock(b,strata.F.shale,0,z);return [(a.v+b.v)/2,(a.r+b.r)/2,(a.s+b.s)/2];};
 add('uplift',g,'Burial and uplift','Rock that was once deeper stays compacted, so it is faster and denser than its present depth suggests.',[X(),Y,f('amount','Uplift and erosion (m)',e=>round(.25*e.H),0,6000),f('radius','Only within radius (m, 0 = everywhere)',0,0,1e6),f('layer','First layer affected (1 = uppermost, 0 = all)',0,0,200)],(p,e)=>{
  const F=frame(p,e,0),kept=new Map(),step=max(20,e.H/16),at=(i,j)=>{const key=i*100+j;let r=kept.get(key);if(!r){const z=(i+.5)*step,a=trend(z),b=trend(z+p.amount*j/20);kept.set(key,r=a.map((v,n)=>round(100*b[n]/v)/100-1));}return r;};
  return {down:0,tint(q,o){if(o.k===-2&&!(o.phi>0)||o.k>=0&&p.layer&&o.k<round(p.layer)-2||o.k===-1&&p.layer>1)return;const j=round(20*(p.radius?bell(hypot(F.u(q),F.v(q))/p.radius):1));if(!j)return;const [a,b,c]=at(max(0,floor(q.z/step)),j);scale(o,a,b,c);}};});
 add('front',g,'Opal to quartz front','Silica-rich mud hardens at a temperature. The sharp front follows the seabed or the heat, and cuts across the beds.',[f('depth','Depth of the front (m)',e=>round(.22*e.H),5,10000),f('up','Vp increase below it (%)',18,0,80),f('dense','Density increase below it (%)',9,0,40),f('second','Second front below it (m, 0 = none)',e=>round(.12*e.H),0,10000),f('relief','Relief from uneven heat (m)',e=>round(.025*e.H),0,2000),f('length','Relief length (m)',e=>round(.4*e.L),20,1e5),f('layer','Only in layer (0 = all)',0,0,200),SEED],(p,e)=>{
  const s=seedOf(p,e);return {down:0,tint(q,o){if(o.k===-2&&!(o.phi>0)||p.layer&&o.k!==round(p.layer)-2)return;const z=q.z-p.depth-p.relief*rough(q.x/p.length,q.y/p.length,0,s,2);if(z<0)return;const a=p.second&&z>=p.second?1.5:1;scale(o,a*p.up/100,a*p.dense/100,1.3*a*p.up/100);}};});

 // ── Evaluation ──
 const on=c=>!!c.geoHistory&&!c.importGrid&&!c.regional,models=new WeakMap();
 const scene=c=>{const L=(c.nx-1)*c.dx,layers=c.layers,H=max(50,layers.at(-1)[0]);return {L,W:c.ny>1?(c.ny-1)*c.dy:0,H,water:c.water,seed:c.seed|0,layers,vpvs:c.vpvs||1.8,V:z=>{let v=2000;for(const a of layers)if(z>=a[0])v=a[1];return v;}};};
 // A new event with sizes that suit the survey.
 const create=(type,c,own={})=>{const t=types[type],e=scene(c),p={};for(const a of t.fields){const v=own[a.key]??a.value;p[a.key]=typeof v==='function'?v(e,p):v;}return {type,on:true,p};};
 function read(c){
  let list;try{list=JSON.parse(c.geoHistory);}catch{throw Error('Geological history cannot be read.');}
  if(!Array.isArray(list)||list.length>60)throw Error('Geological history needs a list of at most 60 events.');
  return list.map((a,i)=>{const t=types[a?.type],at='Geological event '+(i+1)+(t?' ('+t.name+')':'');if(!t||typeof a.p!=='object'||!a.p)throw Error(at+' is unknown.');
   const p={};for(const d of t.fields){const v=a.p[d.key]??(typeof d.value==='function'?d.value(scene(c),p):d.value);if(d.options?!d.options.includes(v):!(Number.isFinite(v)&&v>=d.low&&v<=d.high))throw Error(at+': '+d.label+(d.options?' is not an available choice.':' must be '+d.low+' to '+d.high+'.'));p[d.key]=v;}
   if(p.vs&&p.vs>=p.vp*sqrt(.75))throw Error(at+': Vs must be below 0.87 × Vp.');
   if(p.base!==undefined&&p.top!==undefined&&!(p.base>p.top)&&!(a.type==='pressure'&&!p.base))throw Error(at+': the base must be deeper than the top.');
   let data;if(t.data&&a.data){const d=a.data,size=d.nx*d.ny*d.nz;if(![d.nx,d.ny,d.nz].every(v=>Number.isInteger(v)&&v>0&&v<=200)||size>2e5||![d.dx,d.dy,d.dz,d.step].every(v=>v>0&&Number.isFinite(v))||![d.x0,d.y0,d.z0].every(Number.isFinite)||![d.s,d.p].every(v=>typeof v==='string'&&v.length<6e5&&/^[A-Za-z0-9+/=]*$/.test(v)))throw Error(at+': the reservoir data are damaged.');data=d;}
   return {type:a.type,name:a.name||t.name,on:a.on!==false,p,data};});
 }
 function model(c){
  let m=models.get(c);if(m)return m;const e=scene(c),list=read(c).filter(a=>a.on),events=list.map(a=>({name:a.name,...types[a.type].build(a.p,e,a.data)}));
  m={e,c,events,down:events.reduce((s,a)=>s+(a.down||0),0),bounds:new Map(),columns:new Map(),saved:events.map(()=>({x:0,y:0,z:0})),q:{x:0,y:0,z:0}};
  // All columns are followed to one depth, below the deepest layer anywhere.
  let deep=0;const n=c.nx*c.ny,jump=max(1,floor(n/800));for(let i=0;i<n;i+=jump)deep=max(deep,layersAt(m,i%c.nx,floor(i/c.nx)).at(-1));m.end=deep+m.down+200;models.set(c,m);return m;
 }
 // Original interfaces below the seabed at a bin position.
 function layersAt(m,x,y){
  const {c}=m,key=x*4096+y*1e9;let b=m.bounds.get(key);if(b)return b;let last=0;b=new Float64Array(c.layers.length);for(let k=0;k<b.length;k++)b[k]=last=max(last+layerGap(c),depth(c,k,x,y));if(m.bounds.size>20000)m.bounds.clear();m.bounds.set(key,b);return b;
 }
 function original(m,q,o,home){
  const {c}=m,{layers}=c;o.s=o.q=0;let b=home?.b,b2=null,u=0;
  if(!home||q.x!==home.x||q.y!==home.y){const x=clamp(q.x/c.dx,0,c.nx-1),y=c.ny>1?round(clamp(q.y/c.dy,0,c.ny-1)):0,i=min(c.nx-2,floor(x));u=x-i;b=layersAt(m,i,y);if(u>0)b2=layersAt(m,i+1,y);}
  // Between bins the beds are straight, except across a fault.
  const at=k=>!b2?b[k]:abs(b2[k]-b[k])>1.2*c.dx?(u<.5?b[k]:b2[k]):b[k]*(1-u)+b2[k]*u;
  let k=-1,l=layers.length;while(l-k>1){const m=(k+l)>>1;if(q.z<at(m))l=m;else k=m;}const top=k<0?0:at(k);
  o.phi=o.facies=o.clay=-1;o.k=k;o.t=q.z-top;o.next=k<layers.length-1?at(k+1):0;if(k<0){o.v=2000;o.r=2;}else{o.v=layers[k][1];o.r=layers[k][2];o.s=layers[k][3]||0;}
 }
 function trace(m,x,y,z,o,home){
  const {events,q,saved}=m;q.x=x;q.y=y;q.z=z;let i=events.length-1;o.t=0;
  for(;i>=0;i--){const a=events[i];if(a.tint){const s=saved[i];s.x=q.x;s.y=q.y;s.z=q.z;}if(a.fill&&a.fill(q,o)){o.name=a.name;break;}a.map?.(q);}
  o.event=i;if(i<0){original(m,q,o,home);o.name='';}
  for(let j=i+1;j<events.length;j++)events[j].tint?.(saved[j],o);
  o.v=clamp(o.v,340,9000);o.r=clamp(o.r,.5,5);if(o.s>=o.v*.86)o.s=o.v*.8;return o;
 }
 // Fault surfaces of a model, youngest first, and labels at one point: layer or event, relative age, and the side of every fault.
 function faults(c){const out=[];for(const a of [...model(c).events].reverse())for(const s of a.steps||[])if(s.cut){const {side,...info}=s.cut;out.push({event:a.name,...info});}return out;}
 // Rock made by event n (oldest first) has layer 100+n and an age between 0 and 1. Original layers have ages from 1, youngest first.
 function label(c,x,y,z,sides,o={}){
  const m=model(c),{events}=m,q=m.q,none={};q.x=x*c.dx;q.y=y*c.dy;q.z=z;sides.fill(0);let n=0,i=events.length-1;o.k=-1;
  for(;i>=0;i--){const a=events[i];if(a.fill&&a.fill(q,none))break;if(a.steps)for(const s of a.steps){if(s.cut)sides[n++]=s.cut.side(q);s(q);}else a.map?.(q);}
  o.n=n;o.x=q.x;o.y=q.y;o.z=q.z;
  if(i>=0){o.k=-2;o.layer=100+i+1;o.age=(events.length-i)/(events.length+1);return o;}
  original(m,q,o,{x:x*c.dx,y:y*c.dy,b:layersAt(m,x,y)});
  const L=c.layers,k=o.k,thick=k<0?L[0][0]:k<L.length-1?L[k+1][0]-L[k][0]:L.at(-1)[0]/L.length;o.layer=k+2;o.age=k+2+clamp(o.t/max(1,o.next?o.next-(q.z-o.t):thick),0,.999);return o;
 }
 const same=(a,b)=>a.k===b.k&&abs(a.v-b.v)<.01&&abs(a.r-b.r)<1e-5,copy=o=>({k:o.k,v:o.v,r:o.r,s:o.s,q:o.q,name:o.name,phi:o.phi,clay:o.clay,facies:o.facies});
 // Vertical profile at a bin: interfaces, and intervals where the rock is not the layer that the interfaces imply.
 function column(c,x,y){
  const m=model(c),key=x*4096+y*1e9;let col=m.columns.get(key);if(col)return col;
  const home={x:x*c.dx,y:y*c.dy,b:layersAt(m,x,y)},end=max(m.end,home.b.at(-1)+m.down+200),step=clamp(end/900,.5,5),o={},p={},parts=[];
  let from=0,now=copy(trace(m,home.x,home.y,1e-4,o,home));
  for(let z=step;;z+=step){
   const stop=z>=end;if(stop)z=end;trace(m,home.x,home.y,z,o,home);let a=max(1e-4,z-step);
   for(let n=0;n<12&&!same(now,o);n++){
    let b=z;while(b-a>.01){const c1=(a+b)/2;if(same(now,trace(m,home.x,home.y,c1,p,home)))a=c1;else b=c1;}
    parts.push({top:from,base:b,...now});from=b;now=copy(trace(m,home.x,home.y,min(z,b+.005),p,home));a=b;
   }
   if(stop)break;
  }
  parts.push({top:from,base:1e9,...now});
  const n=c.layers.length,bounds=[],bodies=[],water=c.water;let k=0;
  for(const a of parts)while(k<=a.k&&k<n){bounds.push(water+a.top);k++;}
  const deep=bounds.length===n?bounds[n-1]:water+home.b[n-1];while(bounds.length<n)bounds.push(water+end);
  let deepest=-1;for(const a of parts){deepest=max(deepest,a.k);const l=deepest<0?null:c.layers[deepest],v=l?l[1]:2000,r=l?l[2]:2;
   if(abs(a.v-v)>.01||abs(a.r-r)>1e-5||a.q)bodies.push({top:water+a.top,base:water+a.base,strength:1,v:a.v,r:a.r,absolute:true,history:true,owner:{vs:a.s,qp:a.q,name:a.name,label:a.name}});}
  col={bounds,bodies,parts,deep,bottom:water+max(5,parts.length>1?parts.at(-1).top:end-20),water};if(m.columns.size>3000)m.columns.clear();m.columns.set(key,col);return col;
 }
 // Two settings of one geology, such as with and without noise, use the same columns.
 const share=(from,to)=>{if(on(from)&&on(to)&&from.geoHistory===to.geoHistory&&from.layers===to.layers)models.set(to,models.get(from)||model(from));return to;};
 // Finished columns, first trace number from. A worker that holds them does not build the geology again.
 const hold=(c,from,list)=>{let m=models.get(c);if(!m)models.set(c,m={c,columns:new Map()});list.forEach((col,i)=>m.columns.set(((from+i)%c.nx)*4096+floor((from+i)/c.nx)*1e9,col));};
 // Vp and density at a depth below the sea surface.
 function material(col,z){const a=col.parts,d=z-col.water;let l=0,h=a.length;while(h-l>1){const m=(l+h)>>1;if(a[m].top<=d+1e-9)l=m;else h=m;}return a[l];}
 // Deepest interface from up to 400 columns.
 function bottom(c){const n=c.nx*c.ny,jump=max(1,floor(n/400));let b=0;for(let i=0;i<n;i+=jump)b=max(b,column(c,i%c.nx,floor(i/c.nx)).deep);return max(b,column(c,c.nx-1,c.ny-1).deep);}
 const slowest=c=>{let v=9000;for(let i=0;i<=12;i++)for(const a of column(c,round(i/12*(c.nx-1)),c.ny>>1).parts)v=min(v,a.v);return v;};

 // Ready-made histories, oldest event first. A function value receives the survey scale.
 // Layer whose top is nearest to a share of the sediment depth.
 const pay=(e,k)=>{let b=0;e.layers.forEach((a,i)=>{if(abs(a[0]-k*e.H)<abs(e.layers[b][0]-k*e.H))b=i;});return b+2;};
 const S=(k,d=0)=>e=>round(k*e.L)+d,H=k=>e=>round(k*e.H);
 const scenarios={
  'Rift basin with growth faults':[['layering',{}],['blocks',{style:'Domino',count:5,slip:H(.09)}],['listric',{x:58,slip:H(.1),base:H(.6)}],['unconformity',{depth:H(.24),relief:H(.03)}]],
  'Salt basin with diapirs':[['layering',{}],['relief',{}],['pillow',{x:80,height:H(.16)}],['diapir',{x:42}],['polygonal',{top:H(.03),base:H(.13),throw:H(.008)}]],
  'Salt canopy and minibasins':[['layering',{}],['minibasins',{}],['sheet',{x:62,top:H(.16)}]],
  'Fold and thrust belt':[['layering',{}],['imbricate',{count:3,space:S(.2),slip:S(.05)}],['fold',{amp:H(.03),lean:15}],['unconformity',{depth:H(.12),relief:H(.05)}]],
  'Deepwater channels and lobes':[['layering',{}],['relief',{}],['lobes',{base:H(.62)}],['channels',{top:H(.32)}],['slump',{top:H(.12),thick:H(.07)}],['bsr',{depth:H(.1),hydrate:H(.03)}]],
  'Delta and incised valley':[['layering',{}],['delta',{top:H(.24)}],['valley',{top:H(.12)}],['fault',{x:70,slip:H(.03),dip:62}]],
  'Carbonate platform and karst':[['layering',{}],['platform',{}],['reefs',{base:H(.78),count:4}],['collapse',{base:H(.5),height:H(.09)}]],
  'Volcanic margin':[['layering',{}],['sdr',{x:62}],['sills',{base:H(.8),count:3}],['volcano',{x:28,base:H(.42)}],['vents',{top:H(.2)}]],
  'Gas field with flat spot':[['layering',{noise:3,contrast:-6}],['dome',{height:H(.13),rx:S(.22)}],['fault',{x:66,slip:H(.03),dip:65}],['fluid',{layer:e=>pay(e,.45),last:e=>max(pay(e,.45),pay(e,.56)),contact:(e,top)=>round(top(pay(e,.45))+.17*e.H),radius:S(.2),phi:30}],['leak',{top:H(.1),base:(e,top)=>round(top(pay(e,.45))-.01*e.H)}]],
  'CO₂ storage site':[['layering',{noise:3}],['facies',{layer:0,sand:55,contrast:-5,dense:-2}],['dome',{height:H(.03),rx:S(.3)}],['plume',{thick:H(.016),radius:S(.17)}]],
  'Inverted basin with flower structure':[['layering',{}],['blocks',{count:4}],['flower',{}],['unconformity',{depth:H(.16),relief:H(.04),style:'Drape'}],['trishear',{x:72,slip:H(.08)}]],
  'Inverted half-graben':[['layering',{}],['tilt',{dip:-2}],['inversion',{}],['unconformity',{depth:H(.08),relief:H(.015)}]],
  'Rivers over a faulted dome':[['layering',{}],['rivers',{}],['dome',{height:H(.05),rx:S(.28)}],['fault',{x:72,slip:H(.03),dip:65}]],
  'Delta cut by growth faults':[['layering',{}],['deltaic',{thick:H(.24),top:H(.24)}],['listric',{x:44,slip:H(.05),base:H(.72)}],['unconformity',{depth:H(.12),relief:H(.015)}]],
  'Deep-water fan pierced by salt':[['layering',{}],['fan',{top:H(.34),thick:H(.2)}],['diapir',{x:46}],['relief',{amp:H(.01)}]],
  'Carbonate platform with intrusions':[['layering',{}],['growth',{thick:H(.24),top:H(.34)}],['sills',{top:H(.72),base:H(.95),count:3}],['dykes',{x:12,count:2,space:S(.7),top:H(.45)}]],
  'Barrier coast with a gas trap':[['layering',{}],['shore',{top:H(.32),thick:H(.18),az:0}],['dome',{height:H(.06),rx:S(.24)}],['fluid',{rocks:'Simulated deposits',contact:H(.31),radius:S(.26),fluid:'Gas'}]],
  'Tidal estuary cut by faults':[['layering',{}],['tidal',{top:H(.3),thick:H(.16)}],['blocks',{style:'Steps',count:3,x:25,space:S(.24),slip:H(.03),dip:65}],['unconformity',{depth:H(.14),relief:H(.01)}]],
  'Desert dunes sealed by salt':[['layering',{}],['erg',{top:H(.46),thick:H(.2)}],['blocks',{style:'Domino',count:4,x:18,space:S(.2),slip:H(.05)}],['pillow',{base:H(.45),height:H(.1),rx:S(.2)}]],
  'Glaciated shelf with tunnel valleys':[['layering',{}],['blocks',{count:4,slip:H(.05)}],['uplift',{amount:H(.2)}],['glacial',{top:H(.06),thick:H(.2)}]],
  'Salt lake in a rift':[['layering',{}],['blocks',{style:'Domino',count:4,slip:H(.07)}],['lake',{top:H(.3),thick:H(.26)}],['fault',{x:74,slip:H(.03),dip:62}],['unconformity',{depth:H(.16),relief:H(.015)}]],
  'Injected sands under an opal front':[['layering',{noise:3,contrast:-6}],['polygonal',{top:H(.2),base:H(.4),throw:H(.006)}],['injectites',{}],['front',{depth:H(.2)}],['relief',{amp:H(.01)}]],
  'Rugged basement and buried hills':[['layering',{}],['basement',{depth:H(.72),relief:H(.18)}],['dykes',{x:10,count:4,space:S(.2)}],['tilt',{dip:3}]]
 };
 // Later events can read the shape that earlier ones made: top(n) is the highest point of layer n near the middle.
 const scenario=(name,c)=>{
  const e=scene(c),list=[];for(const [type,own] of scenarios[name]){const p={},trial={...c,geoHistory:JSON.stringify(list),importGrid:undefined,regional:undefined},top=n=>{let z=1e9;for(let i=0;i<=8;i++)z=min(z,column(trial,round((c.nx-1)*(.4+.025*i)),c.ny>>1).bounds[n-2]-c.water);return z;};
   for(const [k,v] of Object.entries(own))p[k]=typeof v==='function'?v(e,top):v;list.push(create(type,c,p));}
  return list;
 };
 return {strata,pays,types,rocks,scenarios,scenario,create,read,on,model,trace,faults,label,column,share,hold,material,bottom,slowest,scene};
}
const geologyHistory=geologyHistoryLibrary();

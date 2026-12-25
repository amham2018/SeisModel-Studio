// Procedural analogues with truncation, pinch-out and erosion.
// Layer: nominal depth below the surface or seabed (m), Vp (m/s), Vs (m/s), density (g/cm3).
// Properties apply below the interface. The first layer always starts at the surface. shape() moves the interfaces of one column.
function analogueLibrary(){
 const bump=(x,a,b)=>Math.exp(-(((x-a)/b)**2)),step=(x,a,w)=>1/(1+Math.exp(-(x-a)/w)),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 // Moves interfaces from..to by a constant or by a function of depth.
 const shift=(z,from,to,move)=>{for(let k=from;k<=to;k++)z[k]+=typeof move==='function'?move(z[k],k):move;};
 // Rising body: younger beds end against it.
 const pierce=(z,k,top)=>{z[k]=Math.max(0,top);for(let j=0;j<k;j++)z[j]=Math.min(z[j],z[k]);};
 // Dipping fault. The throw starts at depth "tip" and grows over "grow" metres.
 const fault=(z,from,to,u,at,dip,scale,drop,tip=0,grow=1)=>shift(z,from,to,d=>u>at+dip*d/scale?drop*clamp((d-tip)/grow,0,1):0);
 // Straight-sided notch, for channels and glacial valleys.
 const notch=(x,at,half)=>Math.max(0,1-((x-at)/half)**2);
 return {
 'Zagros fold belt-inspired':{group:'regional',water:0,relief:1300,fault:350,desc:'Whaleback carbonate folds under a mobile evaporite seal, with disharmonic cover',
  layers:[[1,2700,1350,2.25],[350,3000,1550,2.3],[700,3300,1750,2.36],[1000,4500,2500,2.35],[1250,4000,2150,2.3],[1500,5200,2850,2.6],[1850,3700,2000,2.5],[2200,5500,2950,2.66],[2700,3600,1900,2.5],[3000,5700,3050,2.68],[3600,5950,3250,2.85],[4100,4300,2450,2.55],[4700,4500,2600,2.17],[5300,5900,3400,2.72]],
  shape(z,u,v,r,f){const F=x=>bump(x,.2,.085)+.85*bump(x,.49,.1)+.7*bump(x,.8,.09),a=u+.03*Math.sin(5*v);
   shift(z,1,3,d=>-.4*r*F(a-.05)*d/1000);const top=z.slice(5,13);shift(z,5,12,-r*F(a));
   // Thrusts lift the back limbs and die out away from each fault.
   for(let k=5;k<12;k++)for(const [at,w] of [[.262,1],[.56,.8],[.862,.7]]){const x=at-.025*(top[k-5]-1500)/2600-a;if(x>0)z[k]-=w*f*Math.exp(-x/.07);}
  
   z[12]+=.35*r*F(a);pierce(z,5,z[5]);z[4]=Math.max(z[3],z[4]-.75*r*F(a));}},
 'Southern North Sea Zechstein-inspired':{group:'regional',water:35,relief:900,fault:350,desc:'Salt pillow and salt wall above faulted Rotliegend blocks, with chalk and Tertiary cover',
  layers:[[1,1750,450,1.95],[350,2000,700,2.05],[750,2250,850,2.1],[1100,3300,1700,2.35],[1500,3900,2050,2.45],[1750,2700,1250,2.35],[2050,3600,1950,2.5],[2350,4200,2350,2.6],[2700,4550,2600,2.17],[3300,5900,3250,2.9],[3380,4000,2400,2.45],[3620,4300,2550,2.6],[4100,4700,2750,2.65]],
  shape(z,u,v,r,f){const pillow=bump(u,.27+.04*Math.sin(3*v),.12),wall=bump(u,.7+.05*Math.sin(4*v),.045),rim=bump(u,.58,.06)+bump(u,.83,.06);
   shift(z,1,4,d=>-.35*r*pillow*d/1500+.12*r*rim*d/1500);shift(z,5,7,-.6*r*pillow+.3*r*rim);
   fault(z,9,12,u,.24,.04,4000,f);fault(z,9,12,u,.46,-.04,4000,-1.3*f);fault(z,9,12,u,.64,.04,4000,.9*f);fault(z,9,12,u,.86,.04,4000,-.6*f);
   pierce(z,8,z[8]-.6*r*pillow-2.05*r*wall+.4*r*rim);}},
 'Niger Delta-inspired':{group:'regional',water:60,relief:700,fault:500,desc:'Listric growth faults with rollovers above overpressured mobile shale',
  layers:[[1,1700,400,1.9],[300,1950,650,2.02],[650,2250,850,2.1],[950,2050,750,2.12],[1250,2500,1050,2.16],[1600,2300,950,2.2],[1950,2850,1300,2.24],[2300,2600,1150,2.28],[2700,3150,1500,2.32],[3100,2250,850,2.18],[4300,3600,1950,2.5],[4800,5800,3300,2.75]],
  shape(z,u,v,r,f){const a=u+.04*Math.sin(4*v);
   for(const [at,w] of [[.12,1],[.38,1.2],[.66,.9]])shift(z,1,9,d=>{const x=a-at-.17*Math.sqrt(d/3000);return x>0?w*f*clamp(d/2600,0,1)*Math.exp(-x/.16):0;});
   pierce(z,9,z[9]-r*(1.6*bump(a,.93,.06)+.6*bump(a,.36,.07)+.5*bump(a,.64,.06)));}},
 'Nile Delta-inspired':{group:'regional',water:120,relief:650,fault:220,desc:'Messinian canyon and anhydrite below Pliocene slope channels',
  layers:[[1,1600,300,1.8],[300,1850,550,1.98],[700,2050,700,2.08],[1000,1750,900,1.98],[1000.5,2250,850,2.14],[1400,2450,1000,2.2],[1800,2300,1000,2.12],[1801,4700,2600,2.85],[1900,2850,1350,2.32],[2300,3100,1550,2.36],[2800,3000,1450,2.38],[3300,3500,1850,2.46]],
  shape(z,u,v,r,f){const c1=notch(u,.36+.07*Math.sin(6*v),.045),c2=notch(u,.66+.06*Math.cos(5*v),.035),canyon=bump(u,.5+.05*Math.sin(3*v),.12);
   shift(z,1,5,d=>.12*r*canyon*d/1800);shift(z,8,11,d=>f*((u>.2+.06*d/3000?1:0)-(u>.8-.06*d/3000?1:0))-.35*r*bump(u,.5,.3));
   z[4]=z[3]+r*.16*(c1+c2);
   // The erosion surface cuts the older beds. Anhydrite is preserved only on the shoulders.
   const cut=z[6]+r*1.15*canyon,base=z[6]+.35*r*canyon;z[6]=Math.min(cut,base);z[7]=cut;z[8]=cut+100*clamp(1-2.2*canyon,0,1);}},
 'NW Shelf Australia-inspired':{group:'regional',water:140,relief:450,fault:520,desc:'Tilted Triassic gas sands truncated by a Cretaceous unconformity',
  layers:[[1,2100,700,2],[400,3000,1500,2.25],[1000,3500,1850,2.36],[1600,2700,1250,2.25],[2150,2450,1050,2.28],[2500,2950,1650,2.12],[2620,3300,1900,2.32],[2800,3050,1500,2.44],[3050,3550,2050,2.36],[3300,3250,1650,2.48],[3600,3850,2250,2.42],[4000,3600,1900,2.54],[4600,4300,2500,2.6]],
  shape(z,u,v,r,f){const a=u+.03*Math.sin(4*v),clino=step(a,.45,.07);shift(z,1,2,d=>-.35*r*(1-clino)*d/1000+.3*r*clino);const top=z[4]+.25*r*Math.sin(5*a);
   const tilt=(d,k)=>{const x=(a+.08*(4600-d)/4600)*3.6,i=Math.floor(x);return f*(1.5*(x-i)-.9)+.15*f*Math.sin(2.4*i)+.35*f;};shift(z,5,12,tilt);
   z[4]=top;for(let k=5;k<13;k++)z[k]=Math.max(z[k],top);
   // Gas sand down to a flat contact.
   if(z[6]>z[5])z[6]=clamp(2560,z[5],Math.max(z[5],z[7]));}},
 'Barents Sea-inspired':{group:'regional',water:320,relief:600,fault:420,desc:'Uplifted, eroded platform with fast rocks at the seabed, fault blocks and a salt diapir',
  layers:[[1,1850,500,2.02],[90,2700,1250,2.25],[450,3000,1500,2.32],[700,2600,1150,2.2],[780,3250,1750,2.36],[1200,3500,1900,2.44],[1700,3750,2050,2.5],[2300,4100,2250,2.55],[2900,5600,3050,2.68],[3400,4550,2600,2.17],[4100,5000,2850,2.65],[4700,5900,3400,2.72]],
  shape(z,u,v,r,f){const base=z[1]+.05*r*Math.sin(9*u)*Math.sin(3*u);shift(z,2,9,d=>-1.1*r*(u-.45)*1.6);fault(z,2,8,u,.24,.08,4000,.8*f);fault(z,2,8,u,.42,-.08,4000,-1.1*f);fault(z,2,11,u,.88,.05,4000,f);
   const d=bump(Math.hypot(u-.68,(v-.5)*.6),0,.055);z[9]-=2.9*r*d*1.55;for(let k=2;k<9;k++)z[k]-=.3*r*bump(u,.68,.13);
   pierce(z,9,Math.max(z[9],base));z[1]=base;for(let k=2;k<12;k++)z[k]=Math.max(z[k],base);}},
 'Accretionary prism-inspired':{group:'regional',water:1800,relief:900,fault:450,desc:'Imbricate thrusts above a décollement, subducting oceanic crust and slope sediment',
  layers:[[1,1650,350,1.75],[300,1950,650,1.95],[600,2200,850,2.05],[900,2400,1000,2.12],[1300,2650,1200,2.2],[1700,2850,1350,2.26],[2100,3050,1500,2.32],[2600,2350,950,2.2],[2800,3300,1700,2.4],[3300,4800,2600,2.65],[3900,6400,3600,2.85]],
  shape(z,u,v,r,f){const slab=1.5*r*(u-.3),wedge=clamp((u-.12)/.75,0,1);shift(z,7,10,slab+.12*r*Math.sin(16*u)*step(u,.1,.02));
   for(let k=1;k<7;k++){let m=slab*(k/7);const q=z[k]/2600,x=(u+.10*q)*7,i=Math.floor(x),t=x-i;m-=wedge*(r*.3*bump(t,.3,.3)+f*1.5*Math.exp(-2.4*t))*(.35+.65*q);z[k]+=m;}}},
 'Pre-Caspian platform-inspired':{group:'regional',water:0,relief:1000,fault:0,desc:'Isolated carbonate platform beneath a thick salt section with domes and minibasins',
  layers:[[1,2100,850,2.05],[500,2600,1200,2.2],[1100,3100,1550,2.32],[1800,3500,1850,2.42],[2500,4500,2600,2.17],[4300,4000,2150,2.52],[4300.5,5600,3000,2.6],[4700,6000,3200,2.68],[5300,6100,3250,2.7],[5600,4300,2350,2.58],[6100,5900,3400,2.72]],
  shape(z,u,v,r,f){const dome=bump(u,.16,.075)+.9*bump(u,.52,.065)+bump(u,.88,.07),basin=bump(u,.34,.1)+bump(u,.7,.1);shift(z,1,3,d=>r*.75*basin*d/1800);
   pierce(z,4,z[4]+1.15*r*basin-2.15*r*dome);
   const plat=(step(u,.36,.008)-step(u,.68,.008))*(step(v,.12,.02)-step(v,.9,.02));z[5]=4950-.55*r*plat;z[6]=z[5]+250*(1-plat);z[7]=Math.max(z[6],5250-.45*r*plat);z[8]=5400;z[5]=Math.max(z[5],z[4]);
   z[5]-=.12*r*(bump(u,.38,.018)+bump(u,.66,.018))*plat;}},
 'Vaca Muerta clinoforms-inspired':{group:'regional',water:0,relief:450,fault:0,desc:'Low-angle clinoforms of the Quintuco and Vaca Muerta type with organic-rich bottomsets',
  layers:[[1,2700,1350,2.2],[600,3200,1700,2.32],[1100,3600,1950,2.4],[1500,4700,2550,2.58],[1600,4500,2450,2.56],[1700,4350,2350,2.54],[1800,4600,2500,2.57],[1900,4250,2300,2.53],[2000,4550,2450,2.56],[2100,4200,2300,2.52],[2200,3300,1950,2.4],[2500,4300,2500,2.48],[2850,3900,2150,2.5],[3400,5400,3100,2.65]],
  shape(z,u,v,r,f){const base=2350+.25*r*(u-.5),top=1500+.1*r*(u-.5),n=9;
   // Clinoform k passes the shelf edge farther to the right for younger beds and ends down on the bottomset.
   for(let k=4;k<=9;k++){const edge=.94-.15*(k-4);z[k]=top+(base-60-top)*step(u+.02*Math.sin(6*v),edge,.05);}
   z[3]=top;z[10]=base-60-90*step(u,.35,.15);for(let k=9;k>=4;k--)z[k]=Math.min(z[k],z[10]);z[11]=base;}},
 'Michigan pinnacle reefs-inspired':{group:'regional',water:0,relief:130,fault:0,desc:'Silurian pinnacle reefs sealed by salt and anhydrite, under thick glacial drift',
  layers:[[1,1900,650,2],[140,3400,1800,2.4],[480,5300,2900,2.65],[760,4100,2200,2.52],[1000,5600,3100,2.72],[1180,4550,2600,2.17],[1300,5900,3300,2.93],[1330,4550,2600,2.17],[1450,5700,3100,2.62],[1580,6000,3250,2.72],[1720,4300,2350,2.6],[1900,5800,3150,2.7]],
  shape(z,u,v,r,f){const y=(v-.5)*.8,reef=Math.max(...[[.18,.004,.028,.9],[.37,-.005,.02,1],[.55,.006,.035,1.05],[.79,-.004,.024,.95],[.28,.2,.026,1],[.66,.17,.022,.9],[.45,-.19,.03,1],[.87,-.22,.024,.95]].map(([x,w,s,h])=>h*Math.exp(-((Math.hypot(u-x,y-w)/s)**4))));
   z[1]+=.35*r*Math.sin(7*u+2)+.2*r*Math.sin(19*u);z[8]-=r*1.75*reef;z[6]=Math.min(z[6],z[8]-8);z[7]=Math.min(Math.max(z[6]+20*(1-reef),z[7]*(1-reef)),z[8]);z[5]-=.12*r*reef;}},
 'Upper Rhine Graben-inspired':{group:'regional',water:0,relief:250,fault:900,desc:'Asymmetric rift with syn-rift fill, sandstone reservoir and fractured crystalline basement',
  layers:[[1,1850,650,2],[250,2300,1000,2.15],[700,2700,1250,2.25],[1100,3000,1450,2.35],[1500,3200,1600,2.4],[1700,4600,2500,2.6],[1950,3800,2050,2.52],[2150,4300,2600,2.5],[2550,5000,2900,2.6],[2750,5700,3350,2.67]],
  shape(z,u,v,r,f){const a=u+.02*Math.sin(5*v),pre=[[.14,1.5],[.27,.6],[.42,-.45],[.58,.35],[.72,-.7],[.86,-1.7]];
   shift(z,5,9,d=>{let m=-1050;for(const [at,w] of pre)if(a>at+(w>0?.05:-.05)*(d-1700)/1000)m+=f*w*.95;return m-(a>.14&&a<.86?r*(a-.5):0);});
   const floor=z[5];for(let k=1;k<5;k++)z[k]=Math.min(floor,floor*(z[k]/1700)**.92);}},
 'Cuu Long basement high-inspired':{group:'regional',water:50,relief:1100,fault:350,desc:'Fractured granite buried hills with onlapping clastics and a regional shale seal',
  layers:[[1,1800,500,1.98],[500,2150,800,2.1],[1000,2450,1000,2.18],[1500,2700,1200,2.24],[1900,2450,1000,2.26],[2150,3150,1600,2.34],[2450,3000,1450,2.4],[2750,3500,1900,2.42],[3050,3300,1650,2.46],[3350,4700,2650,2.55],[3500,5800,3350,2.66]],
  shape(z,u,v,r,f){const w=.6+.4*Math.cos(2.5*(v-.5)),h=w*(bump(u,.33,.1)+.65*bump(u,.68,.07));let top=3700-1.35*r*h;top+=f*((u>.42?1:0)*.6-(u>.6?1:0)*.5+(u>.76?.5:0));top+=.03*r*Math.sin(47*u);
   shift(z,1,5,d=>-.18*r*h*d/2000);shift(z,6,8,-.3*r*h);z[9]=top;for(let k=0;k<9;k++)z[k]=Math.min(z[k],top);z[10]=top+130+60*Math.sin(23*u);}},
 'Oceanic crust and Moho':{group:'setting',water:3500,relief:500,fault:300,desc:'Sediment, pillow basalt, dykes, gabbro and mantle, with abyssal-hill faulting',
  layers:[[1,1600,250,1.6],[300,2000,700,1.9],[600,4300,2250,2.55],[1300,5600,3100,2.75],[2300,6700,3750,2.9],[4300,7000,3900,2.98],[6500,8000,4550,3.3]],
  shape(z,u,v,r,f){const x=u*8+.4*Math.sin(3*v),i=Math.floor(x),hill=f*(.9*(x-i)-.45)+.25*r*Math.sin(5*u+1);z[2]+=hill;z[3]+=.7*hill;z[4]+=.35*hill;z[1]=Math.min(z[2],z[1]+.35*hill);z[6]+=.6*r*Math.sin(3.5*u);
   const mount=1.35*r*bump(Math.hypot(u-.72,(v-.5)*.5),0,.05);pierce(z,2,z[2]-mount);}},
 'Buried impact crater':{group:'setting',water:0,relief:1000,fault:350,desc:'Complex crater with central uplift, melt sheet, breccia, terraced rim and post-impact cover',
  layers:[[1,2300,1000,2.1],[400,2700,1250,2.22],[900,3100,1500,2.3],[1200,5400,2950,2.62],[1201,3900,2100,2.42],[1202,4000,2200,2.45],[1600,4600,2550,2.55],[2100,5100,2850,2.6],[2700,5700,3300,2.67]],
  shape(z,u,v,r,f){const q=Math.hypot(u-.5,(v-.5)*.75)/.36,inside=q<1,uplift=Math.exp(-((q/.24)**2)),bowl=inside?1-q**4:0,terrace=inside?Math.floor(Math.min(4,(1-q)*12))/4:0;
   const surface=1200+.55*r*Math.min(bowl,terrace+.1)-.4*r*uplift*(inside?1:0)-.14*r*bump(q,1.03,.09);
   shift(z,1,2,d=>.22*r*bowl*(d/900));
   z[3]=surface;z[4]=surface+.16*r*(inside?clamp((.62-q)/.2,0,1)*(1-uplift):0);z[5]=z[4]+.38*r*bowl*(1-.6*uplift);
   for(let k=6;k<9;k++)z[k]+=f*bowl*.8-1.35*r*uplift+(inside?0:-.1*r*bump(q,1.03,.1));for(let k=6;k<9;k++)z[k]=Math.max(z[k],z[5]);}},
 'Sleipner CO2 plume-inspired':{group:'energy',water:80,relief:28,fault:0,setup:{ns:1001,dt:2,freq:40,dz:2},desc:'Shallow sand with thin shale baffles and nine stacked CO₂ layers. Static geometry with no flow simulation',
  layers:(()=>{const a=[[1,1800,450,1.95],[250,1950,600,2.02],[550,2150,750,2.08],[800,2050,620,2.05]];for(let i=0;i<9;i++)a.push([801+i*25,1430,660,1.95],[809+i*25,2050,640,2.05],[820+i*25,2270,850,2.1],[821.5+i*25,2050,640,2.05]);a.push([1030,2250,900,2.15],[1400,2500,1100,2.2]);return a;})(),
  shape(z,u,v,r,f){const top=800+.7*r*Math.sin(5*u+1)+.4*r*Math.sin(13*u+4*v);z[3]=top;
   for(let i=0;i<9;i++){const k=4+4*i,roof=top+25*i+.18*r*Math.sin(9*u+i),x=(u-.5-.02*Math.sin(2.3*i))/(.1+.015*((i*5)%4)+(i===0?.05:0)),y=(v-.5)/.3;
    const h=(i===0?11:8)*Math.max(0,1-x*x-y*y);z[k]=roof;z[k+1]=roof+h;z[k+2]=roof+23.5;z[k+3]=roof+25;if(i===8)z[k+2]=z[k+3]=Math.max(z[k+1],roof+20);}
   z[40]+=.5*r*Math.sin(4*u+2);}},
 'Oil sands point bars-inspired':{group:'energy',water:0,relief:45,fault:0,setup:{ns:1001,dt:.5,freq:100,dz:1},desc:'McMurray-type channel sand, inclined mudstone beds and an eroded carbonate floor',
  layers:[[1,1700,450,1.95],[35,2050,650,2.08],[110,2350,850,2.18],[175,2250,850,2.14],[200,2500,1050,2.12],[201,2300,850,2.2],[202,2500,1050,2.12],[203,2300,850,2.2],[204,2500,1050,2.12],[205,2300,850,2.2],[206,2450,1100,2.08],[245,2650,1100,2.28],[262,4300,2300,2.55],[340,4800,2600,2.62]],
  shape(z,u,v,r,f){z[1]+=.5*r*Math.sin(6*u)+.25*r*Math.sin(17*u);const top=200,base=250+.12*r*Math.sin(6*u);
   // Six dipping accretion beds between the channel top and the clean sand.
   for(let k=5;k<=10;k++){const x=(u+.05*Math.sin(5*v)-.16-.105*(k-5))/.2;z[k]=top+38*clamp(1-x,0,1);}
   z[12]=268+.35*r*Math.sin(8*u+1)+.8*r*bump(u,.7,.05);z[11]=Math.min(base,z[12]);}},
 'Offshore wind site-inspired':{group:'energy',water:30,relief:32,fault:0,setup:{ns:1001,dt:.25,freq:150,dz:.5},desc:'Sand, peat, soft channel clay, till and chalk in the upper 130 m of the seabed',
  layers:[[1,1660,180,1.95],[6,1480,90,1.35],[7,1560,130,1.72],[14,1750,280,2.02],[28,1600,170,1.85],[29,1850,450,2.12],[55,1780,350,2.02],[80,1950,500,2.1],[105,2300,900,2.05],[130,2500,1050,2.12]],
  shape(z,u,v,r,f){const a=u+.05*Math.sin(5*v),soft=notch(a,.3,.09),tunnel=notch(a,.68,.1),bank=.09*r*Math.sin(21*u);z[1]=6+bank;z[2]=z[1]+1.4*clamp(3*bump(a,.3,.16)-.6,0,1);z[3]=Math.max(z[2],8+bank+.6*r*soft);
   z[4]=Math.max(z[3],16+.12*r*Math.sin(8*u));z[5]=Math.max(z[4],16+.12*r*Math.sin(8*u)+2.1*r*tunnel);shift(z,6,7,.25*r*Math.sin(4*u));z[8]+=.5*r*(u-.5)+.08*r*Math.sin(33*u);z[9]+=.5*r*(u-.5);}},
 'Permafrost and taliks':{group:'energy',water:0,relief:120,fault:0,setup:{ns:1501,dt:1,freq:50,dz:2},desc:'Fast frozen ground with thawed zones under lakes, a hydrate layer and slower sediment below',
  layers:[[1,1550,300,1.75],[2,3500,1850,2.05],[180,3800,2050,2.1],[420,2150,800,2.08],[560,2950,1450,2.1],[590,2250,850,2.12],[800,2500,1050,2.18],[1100,2800,1300,2.25],[1500,3200,1600,2.35]],
  shape(z,u,v,r,f){const lake=(x,w)=>Math.exp(-((Math.hypot(u-x,(v-.5)*.7)/w)**4)),deep=lake(.72,.055),thaw=2+.7*r*lake(.27,.07)+.4*r*lake(.45,.03);
   const base=420+.5*r*Math.sin(4*u)+.2*r*Math.sin(11*u);z[3]=base;z[1]=Math.min(base,thaw+(deep>.02?base*deep**.5:0));z[2]=Math.max(z[1],180+.3*r*Math.sin(7*u));
   shift(z,4,5,.25*r*Math.sin(4*u));z[4]=Math.max(z[4],base+20);z[5]=z[4]+30*clamp(1.4*bump(u,.4,.25)-.2,0,1);shift(z,6,8,.4*r*Math.sin(3*u));}},
 };
}
const analogueModels=analogueLibrary();
// Interface depths of one column. Edited layer lists keep their depths and take the shape of the nearest levels.
function analogueColumn(c,x,y){
 const m=analogueModels[c.structure],u=Math.max(0,Math.min(1,x/Math.max(1,c.nx-1))),v=c.ny===1?.5:y/(c.ny-1),base=m.layers.map(a=>a[0]),z=base.slice();
 m.shape(z,u,v,c.relief,c.fault);
 let last=0;for(let k=0;k<z.length;k++)z[k]=last=Math.max(last,z[k]);
 const n=c.layers.length;last=0;
 return c.layers.map((a,k)=>{const at=n>1?k*(base.length-1)/(n-1):0,i=Math.min(base.length-1,Math.floor(at)),j=Math.min(base.length-1,i+1),w=at-i;
  const at0=a[0]+(z[i]-base[i])*(1-w)+(z[j]-base[j])*w;
  // Beds thinner than 1 mm are absent.
  return last=!k?0:at0>last+.001?at0:last;});
}
// These models allow beds of zero thickness. Other models keep at least 1 m.
function layerGap(c){return analogueModels[c.structure]?0:1;}

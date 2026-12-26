/* Geological column of a regional model: fills the interval between the seabed and the first horizon with rock units and beds.
   The columns are simplified summaries for a setting. They are not well data or published interpretations. */
const regionalPreferences={layers:true,line:80};
// Vp at the seabed, increase per metre of burial, largest Vp, density rule, Vs rule, bed contrast, colour.
const regionalLithologies={
 'Ooze':[1530,.32,2600,'mud','mud',.02,'#c9d6cf'],'Mud':[1560,.5,3300,'mud','mud',.02,'#9fb0a3'],'Glacial till':[1800,.6,3600,'clastic','mud',.05,'#b9b19a'],
 'Shale':[1650,.55,4300,'clastic','mud',.025,'#8a9a8c'],'Sand and shale':[1750,.6,4600,'clastic','mud',.07,'#d9c98a'],'Sandstone':[2000,.65,5000,'clastic','mud',.05,'#ecd06f'],
 'Turbidites':[1750,.58,4500,'clastic','mud',.08,'#c7b06a'],'Marl':[2000,.6,4700,'clastic','lime',.03,'#a9c4c9'],'Chalk':[2400,.7,5300,'lime','lime',.04,'#cfe5d6'],
 'Limestone':[3000,.6,6100,'lime','lime',.05,'#7fb2d6'],'Dolomite':[3700,.5,6400,'lime','lime',.04,'#8f9fe0'],'Salt':[4500,0,4500,'salt','salt',0,'#e6a3c4'],
 'Anhydrite':[5700,0,5700,'anhydrite','lime',.12,'#d48ad0'],'Rift clastics':[2300,.6,5200,'clastic','mud',.07,'#d99a5b'],'Volcanics':[3600,.45,5700,'clastic','lime',.07,'#8d5a5a'],
 'Diatomite':[1540,.25,2300,'mud','mud',.03,'#dfe3b4']};
const regionalBasements={'Crystalline':[6000,3460,2.72],'Metamorphic':[5600,3230,2.7],'Oceanic crust':[5700,3080,2.86]};
// Unit, age, rock, share of the thickness (%), style, relief (%).
const regionalColumns={
 northSea:['North Sea type rift','Metamorphic',[['Quaternary and Neogene','Quaternary–Neogene','Sand and shale',24,'Layered',15],['Paleogene mudstone and sandstone','Paleogene','Shale',20,'Layered',15],['Chalk','Late Cretaceous','Chalk',14,'Layered',20],['Lower Cretaceous shale','Early Cretaceous','Shale',8,'Layered',30],['Jurassic shale and sandstone','Jurassic','Rift clastics',14,'Tilted blocks',70],['Triassic red beds','Triassic','Sandstone',11,'Tilted blocks',35],['Zechstein salt','Permian','Salt',9,'Salt domes',100]]],
 norway:['Glaciated volcanic margin','Crystalline',[['Glacial wedge','Pliocene–Quaternary','Glacial till',18,'Layered',35],['Neogene ooze and mud','Neogene','Ooze',10,'Layered',25],['Paleogene mudstone','Paleogene','Shale',14,'Layered',20],['Upper Cretaceous shale','Late Cretaceous','Shale',24,'Layered',25],['Lower Cretaceous shale','Early Cretaceous','Shale',14,'Layered',30],['Jurassic sandstone','Jurassic','Sandstone',9,'Tilted blocks',70],['Triassic clastics','Triassic','Rift clastics',11,'Tilted blocks',45]]],
 barents:['Arctic platform','Crystalline',[['Quaternary till','Quaternary','Glacial till',3,'Layered',30],['Lower Cretaceous shale','Early Cretaceous','Shale',25,'Layered',25],['Upper Jurassic shale','Late Jurassic','Shale',4,'Layered',25],['Lower to Middle Jurassic sandstone','Early–Middle Jurassic','Sandstone',8,'Layered',20],['Triassic deltas','Triassic','Sand and shale',36,'Layered',20],['Permian carbonates','Permian','Limestone',12,'Mounds',50],['Carboniferous evaporites','Carboniferous–Permian','Salt',12,'Salt domes',90]]],
 baltic:['Old platform','Crystalline',[['Quaternary till','Quaternary','Glacial till',10,'Layered',40],['Devonian sandstone','Devonian','Sandstone',16,'Layered',15],['Silurian shale and marl','Silurian','Marl',32,'Layered',10],['Ordovician limestone','Ordovician','Limestone',16,'Mounds',30],['Cambrian sandstone','Cambrian','Sandstone',26,'Layered',10]]],
 westEurope:['Northwest European shelf basin','Metamorphic',[['Cenozoic clastics','Cenozoic','Sand and shale',14,'Layered',25],['Chalk','Late Cretaceous','Chalk',18,'Layered',20],['Lower Cretaceous clastics','Early Cretaceous','Sand and shale',10,'Layered',30],['Jurassic shale and limestone','Jurassic','Marl',24,'Tilted blocks',40],['Triassic mudstone and sandstone','Triassic','Sandstone',22,'Tilted blocks',30],['Permian red beds','Permian','Rift clastics',12,'Tilted blocks',50]]],
 clasticMargin:['Rifted margin','Crystalline',[['Neogene and Quaternary slope','Neogene–Quaternary','Mud',20,'Layered',25],['Paleogene mudstone','Paleogene','Shale',18,'Layered',20],['Upper Cretaceous turbidites and shale','Late Cretaceous','Turbidites',22,'Layered',25],['Lower Cretaceous shale','Early Cretaceous','Shale',18,'Layered',25],['Synrift clastics','Mesozoic','Rift clastics',22,'Tilted blocks',75]]],
 atlanticMesozoic:['Rifted margin with Mesozoic carbonates','Crystalline',[['Neogene and Quaternary slope','Neogene–Quaternary','Mud',16,'Layered',25],['Paleogene mudstone and chalk','Paleogene','Marl',12,'Layered',20],['Cretaceous shale and sandstone','Cretaceous','Sand and shale',30,'Layered',20],['Upper Jurassic limestone','Late Jurassic','Limestone',16,'Mounds',45],['Lower to Middle Jurassic clastics','Early–Middle Jurassic','Sandstone',12,'Layered',25],['Synrift clastics','Triassic–Jurassic','Rift clastics',14,'Tilted blocks',75]]],
 southAtlanticSalt:['South Atlantic salt margin','Crystalline',[['Cenozoic slope mud','Cenozoic','Mud',22,'Layered',25],['Upper Cretaceous turbidites and shale','Late Cretaceous','Turbidites',24,'Layered',25],['Albian carbonates','Albian','Limestone',13,'Mounds',45],['Aptian salt','Aptian','Salt',16,'Salt domes',100],['Sag carbonates','Aptian','Limestone',8,'Mounds',40],['Rift clastics','Barremian and older','Rift clastics',17,'Tilted blocks',75]]],
 gulfMexico:['Gulf of Mexico salt basin','Crystalline',[['Pleistocene sand and shale','Pleistocene','Sand and shale',22,'Layered',30],['Pliocene sand and shale','Pliocene','Sand and shale',16,'Layered',25],['Miocene turbidites','Miocene','Turbidites',22,'Layered',25],['Oligocene to Paleocene shale','Paleogene','Shale',14,'Layered',20],['Cretaceous limestone and chalk','Cretaceous','Limestone',10,'Layered',20],['Jurassic salt','Jurassic','Salt',16,'Salt domes',120]]],
 delta:['Large delta and fan','Oceanic crust',[['Quaternary sand and mud','Quaternary','Sand and shale',18,'Layered',20],['Pliocene delta','Pliocene','Sand and shale',22,'Layered',20],['Miocene delta and turbidites','Miocene','Turbidites',28,'Layered',25],['Paleogene mobile shale','Paleogene','Shale',20,'Salt domes',50],['Cretaceous shale','Cretaceous','Shale',12,'Layered',25]]],
 fan:['Deep-sea fan','Oceanic crust',[['Quaternary channel and levee sand','Quaternary','Turbidites',18,'Layered',25],['Upper Miocene and Pliocene fan','Neogene','Turbidites',34,'Layered',20],['Lower Miocene and Oligocene fan','Oligocene–Miocene','Sand and shale',26,'Layered',20],['Pelagic limestone and clay','Cretaceous–Eocene','Chalk',22,'Layered',25]]],
 messinian:['Mediterranean basin with evaporites','Metamorphic',[['Pliocene and Quaternary marl and turbidites','Pliocene–Quaternary','Mud',24,'Layered',25],['Messinian evaporites','Messinian','Salt',18,'Salt domes',80],['Miocene turbidites','Miocene','Turbidites',22,'Layered',25],['Paleogene marl','Paleogene','Marl',14,'Layered',20],['Mesozoic limestone','Mesozoic','Limestone',22,'Tilted blocks',35]]],
 adriatic:['Foreland basin on a carbonate platform','Metamorphic',[['Pliocene and Quaternary clastics','Pliocene–Quaternary','Sand and shale',30,'Layered',35],['Messinian gypsum','Messinian','Anhydrite',2,'Layered',30],['Miocene marl','Miocene','Marl',12,'Layered',25],['Paleogene limestone and marl','Paleogene','Limestone',12,'Layered',20],['Mesozoic platform limestone','Mesozoic','Limestone',30,'Mounds',25],['Triassic evaporite and dolomite','Triassic','Dolomite',14,'Layered',20]]],
 youngRift:['Young extensional basin','Metamorphic',[['Quaternary mud','Quaternary','Mud',22,'Layered',30],['Pliocene marl and turbidites','Pliocene','Turbidites',26,'Layered',30],['Miocene clastics','Miocene','Sand and shale',26,'Tilted blocks',45],['Synrift clastics and volcanics','Oligocene–Miocene','Rift clastics',26,'Tilted blocks',85]]],
 redSea:['Rift with evaporites','Crystalline',[['Pliocene and Quaternary marl','Pliocene–Quaternary','Marl',18,'Layered',35],['Miocene evaporites','Miocene','Salt',46,'Salt domes',70],['Lower Miocene marine clastics','Early Miocene','Sand and shale',20,'Tilted blocks',40],['Pre-rift clastics','Mesozoic–Oligocene','Rift clastics',16,'Tilted blocks',75]]],
 blackSea:['Deep back-arc basin','Oceanic crust',[['Quaternary mud and turbidites','Quaternary','Mud',12,'Layered',20],['Pliocene and Upper Miocene','Miocene–Pliocene','Sand and shale',18,'Layered',15],['Oligocene to Lower Miocene shale','Oligocene–Miocene','Shale',32,'Layered',30],['Paleocene and Eocene marl','Paleocene–Eocene','Marl',18,'Layered',20],['Upper Cretaceous chalk and volcanics','Late Cretaceous','Volcanics',20,'Tilted blocks',50]]],
 gulf:['Arabian platform','Crystalline',[['Neogene clastics','Neogene','Sand and shale',8,'Layered',25],['Miocene evaporites','Miocene','Anhydrite',5,'Layered',20],['Paleogene limestone','Paleogene','Limestone',12,'Layered',15],['Cretaceous limestone and shale','Cretaceous','Limestone',20,'Mounds',20],['Jurassic limestone and anhydrite','Jurassic','Limestone',14,'Layered',15],['Triassic and Permian dolomite','Permian–Triassic','Dolomite',15,'Layered',15],['Paleozoic sandstone and shale','Paleozoic','Sandstone',26,'Layered',20]]],
 australia:['Australian northwest margin','Crystalline',[['Cenozoic carbonates','Cenozoic','Limestone',18,'Mounds',30],['Upper Cretaceous marl','Late Cretaceous','Marl',10,'Layered',20],['Lower Cretaceous shale','Early Cretaceous','Shale',12,'Layered',30],['Jurassic clastics','Jurassic','Rift clastics',18,'Tilted blocks',70],['Triassic deltas','Triassic','Sandstone',42,'Tilted blocks',35]]],
 asiaRift:['Cenozoic rift basin','Metamorphic',[['Pliocene and Quaternary','Pliocene–Quaternary','Sand and shale',26,'Layered',20],['Upper and Middle Miocene','Middle–Late Miocene','Sand and shale',24,'Layered',20],['Lower Miocene carbonate and shale','Early Miocene','Limestone',10,'Mounds',60],['Oligocene clastics','Oligocene','Rift clastics',22,'Tilted blocks',55],['Eocene lake beds','Eocene','Rift clastics',18,'Tilted blocks',85]]],
 india:['Carbonate shelf on basalt','Crystalline',[['Upper Miocene to Quaternary clay','Miocene–Quaternary','Mud',30,'Layered',25],['Miocene limestone','Miocene','Limestone',20,'Mounds',35],['Eocene and Oligocene limestone','Eocene–Oligocene','Limestone',24,'Mounds',30],['Paleocene clastics','Paleocene','Rift clastics',12,'Tilted blocks',55],['Basalt flows','Cretaceous–Paleocene','Volcanics',14,'Layered',30]]],
 platform:['Isolated carbonate platform','Oceanic crust',[['Quaternary carbonate mud','Quaternary','Ooze',12,'Layered',30],['Neogene limestone','Neogene','Limestone',26,'Mounds',50],['Paleogene limestone','Paleogene','Limestone',30,'Mounds',40],['Cretaceous limestone','Cretaceous','Limestone',20,'Layered',25],['Volcanics','Mesozoic–Paleogene','Volcanics',12,'Tilted blocks',50]]],
 convergent:['Convergent margin and forearc','Oceanic crust',[['Quaternary slope mud','Quaternary','Mud',20,'Layered',45],['Pliocene slope sediment','Pliocene','Mud',22,'Layered',40],['Miocene forearc basin','Miocene','Sand and shale',24,'Tilted blocks',50],['Accreted sediment','Paleogene–Neogene','Turbidites',34,'Tilted blocks',95]]],
 ocean:['Deep ocean basin','Oceanic crust',[['Quaternary and Neogene ooze','Neogene–Quaternary','Ooze',36,'Layered',35],['Paleogene clay and chalk','Paleogene','Marl',28,'Layered',30],['Older chalk and limestone','Cretaceous–Paleogene','Chalk',22,'Layered',30],['Volcanic sediment','Cretaceous–Paleogene','Volcanics',14,'Layered',45]]],
 backArc:['Back-arc basin','Oceanic crust',[['Quaternary mud','Quaternary','Mud',18,'Layered',25],['Pliocene and Upper Miocene diatomite','Miocene–Pliocene','Diatomite',26,'Layered',25],['Middle Miocene mudstone','Middle Miocene','Shale',28,'Layered',25],['Lower Miocene clastics and volcanics','Early Miocene','Volcanics',28,'Tilted blocks',70]]],
 taranaki:['Taranaki type basin','Crystalline',[['Pliocene and Quaternary clinoforms','Pliocene–Quaternary','Sand and shale',30,'Layered',30],['Miocene mudstone and turbidites','Miocene','Turbidites',28,'Layered',25],['Oligocene limestone','Oligocene','Limestone',5,'Layered',25],['Paleogene sandstone and mudstone','Paleocene–Eocene','Sandstone',18,'Layered',25],['Cretaceous rift clastics','Late Cretaceous','Rift clastics',19,'Tilted blocks',80]]],
 polar:['Polar margin','Crystalline',[['Glacial sediment','Pliocene–Quaternary','Glacial till',18,'Layered',40],['Miocene glacial and marine beds','Miocene','Mud',26,'Layered',30],['Oligocene clastics','Oligocene','Sand and shale',24,'Layered',30],['Older clastics','Cretaceous–Eocene','Rift clastics',32,'Tilted blocks',60]]]};
const regionalSettings={northSea:'dutch-north-sea uk-north-sea skagerrak',norway:'norwegian-sea faroe-shetland svalbard',barents:'barents-sea',baltic:'baltic-proper gulf-of-bothnia gulf-of-finland',
 westEurope:'english-channel irish-sea celtic-sea',clasticMargin:'biscay west-iberia davis-strait labrador-sea argentine-shelf falkland-plateau namibia equatorial-brazil guyana-suriname tanzania mozambique sri-lanka great-australian-bight perth-offshore tasman-sea',
 atlanticMesozoic:'grand-banks scotian-shelf us-mid-atlantic gulf-of-maine gulf-of-cadiz',southAtlanticSalt:'santos campos angola',gulfMexico:'gulf-of-mexico bay-of-campeche',delta:'gulf-of-guinea trinidad-tobago',
 fan:'bay-of-bengal western-arabian-sea',messinian:'western-mediterranean ionian levantine',adriatic:'adriatic',youngRift:'aegean alboran tyrrhenian gulf-of-aden gulf-of-california andaman-sea',redSea:'red-sea',blackSea:'black-sea',gulf:'persian-gulf',
 australia:'northwest-australia timor-sea arafura-sea',asiaRift:'south-china-sea gulf-of-thailand java-sea makassar-strait east-china-sea yellow-sea',india:'mumbai-offshore',platform:'bahamas maldives seychelles mascarene coral-sea',
 convergent:'oman japan-trench mariana-trench tonga gulf-of-alaska cascadia california tehuantepec ecuador-peru central-chile',ocean:'iceland-south azores canary-islands caribbean banda-sea philippine-sea fiji hawaii drake-passage scotia-sea kerguelen',
 backArc:'sea-of-japan sea-of-okhotsk bering-sea',taranaki:'taranaki chatham-rise',polar:'weddell-sea ross-sea'};
const regionalColumnKey=id=>Object.keys(regionalSettings).find(k=>regionalSettings[k].split(' ').includes(id))||'clasticMargin';
const regionalStyles=['Layered','Tilted blocks','Salt domes','Mounds'];
function regionalStrataDefault(id,key=regionalColumnKey(id)){
 const [,basement,units]=regionalColumns[key];
 return {column:key,basement,thickness:3000,structure:100,beds:100,seed:1,units:units.map(([name,age,rock,share,style,relief])=>({name,age,rock,share,style,relief}))};
}
// Rock properties at a depth below the seabed.
function regionalRock(rock,z){
 const [v0,k,most,density,shear]=regionalLithologies[rock],vp=Math.min(most,v0+k*z),g=1.741*(vp/1000)**.25;
 const rho={mud:Math.max(1.45,g-.25),clastic:g,lime:g+.06,salt:2.16,anhydrite:2.95}[density];
 return [vp,shear==='mud'?Math.max(150,.8621*vp-1172.4):vp/(shear==='salt'?1.75:1.87),rho];
}
function regionalStrataRead(input){
 if(!input)return {on:false,regions:{}};if(typeof input!=='object'||typeof input.regions!=='object'||!input.regions)throw Error('Unsupported geological column.');
 const number=(v,lo,hi,label)=>{if(!Number.isFinite(v)||v<lo||v>hi)throw Error(label+' must be '+lo+' to '+hi+'.');return v},text=(v,label)=>{if(typeof v!=='string'||!v.trim()||v.length>80)throw Error('Give the '+label+' of every unit.');return v.trim()};
 const regions={};
 for(const [id,s] of Object.entries(input.regions)){
  regionalGet(id);if(!Array.isArray(s?.units)||!s.units.length||s.units.length>14)throw Error('Use 1 to 14 geological units.');
  if(!Object.hasOwn(regionalColumns,s.column)||!Object.hasOwn(regionalBasements,s.basement))throw Error('Unknown geological column.');
  regions[id]={column:s.column,basement:s.basement,thickness:number(s.thickness,50,25000,'Thickness'),structure:number(s.structure,0,200,'Structure'),beds:number(s.beds,0,200,'Bedding'),seed:number(Math.round(s.seed),1,99999,'Pattern number'),
   units:s.units.map(u=>{if(!Object.hasOwn(regionalLithologies,u.rock)||!regionalStyles.includes(u.style))throw Error('Unknown rock or style in "'+u.name+'".');
    return {name:text(u.name,'name'),age:text(u.age,'age'),rock:u.rock,share:number(u.share,.1,100,'Share'),style:u.style,relief:number(u.relief,0,150,'Relief'),...(u.vp?{vp:number(u.vp,1400,7000,'Vp')}:{})}})};
 }
 return {on:input.on===undefined?undefined:!!input.on,regions};
}
const regionalStrataOn=state=>state.strata?.on??regionalPreferences.layers;
const regionalStrataOf=(state,id)=>state.strata?.regions?.[id]||regionalStrataDefault(id);
// Beds as horizons that share the interval above the first real horizon.
function regionalStrataBuild(s,thickness){
 let seed=s.seed*7919;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const total=s.units.reduce((a,u)=>a+u.share,0),parts=[],beds=[];let depth=0;
 s.units.forEach((u,k)=>{
  const own=thickness*u.share/total,rock=regionalLithologies[u.rock],n=rock[5]&&s.beds?Math.max(1,Math.min(9,Math.round(own/110))):1,cuts=Array.from({length:n},()=>.5+random()),sum=cuts.reduce((a,v)=>a+v,0);
  let at=0,sign=random()<.5?1:-1;const inner=[];
  for(let b=0;b<n;b++){
   const z=depth+own*(at+cuts[b]/2/sum);at+=cuts[b]/sum;inner.push(b===n-1?1:at);sign=-sign;
   const [vp0,vs0,rho0]=regionalRock(u.rock,z),scale=u.vp?u.vp/regionalRock(u.rock,depth+own/2)[0]:1,d=n>1?sign*rock[5]*(.4+random()*.8)*s.beds/100:0,vp=Math.max(1510,vp0*scale*(1+d));
   beds.push({unit:k,below:[vp,Math.min(vs0*scale*(1+d),vp*.8),rho0*(1+d*.35)],end:b===n-1,name:b===n-1?'Base of '+u.name:u.name+', bed '+(b+1)});
  }
  parts.push({share:u.share/total,style:u.style,relief:u.relief/100*s.structure/100,cuts:inner});depth+=own;
 });
 return {parts,beds,seed:s.seed};
}
function regionalNoise(x,y,seed){
 const at=(i,j)=>{let n=Math.imul(i,374761393)+Math.imul(j,668265263)+Math.imul(seed,1274126177)|0;n=Math.imul(n^n>>>13,1274126177);return ((n^n>>>16)>>>0)/2147483648-1};
 const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);
 return (at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v;
}
// Depth of every bed base as a fraction of the interval. Fractions always increase, so beds never cross.
// Neighbouring tilted units share one smooth top, so that faults end at the unconformity above them.
function regionalStrataAt(s,x,y){
 const q=(x*.8+y*.6)/13000+.35*regionalNoise(x/30000,y/30000,s.seed),block=Math.floor(q),throwAt=regionalNoise(block*7.3+.5,.5,s.seed),tilt=(q-block-.5)*(throwAt<0?-1:1);
 const wide=s.parts.map((p,k)=>{
  const seed=s.seed*31+k,n=regionalNoise(x/22000,y/22000,seed)*.7+regionalNoise(x/7000,y/7000,seed+7)*.3;let w=1+p.relief*n;
  if(p.style==='Salt domes')w=1-.55*Math.min(1,p.relief)+p.relief*4.2*Math.max(0,regionalNoise(x/8000,y/8000,seed)+.1)**1.6;
  else if(p.style==='Mounds')w=1-.25*p.relief+p.relief*2.4*Math.max(0,regionalNoise(x/6000,y/6000,seed))**1.4+p.relief*.2*n;
  else if(p.style==='Tilted blocks')w=1+p.relief*(1.5*tilt*(k%2?1:-.8)+.45*throwAt+.15*n);
  return p.share*Math.max(.06,w);
 });
 for(let i=0;i<wide.length;i++){
  if(s.parts[i].style!=='Tilted blocks')continue;let j=i,own=0,share=0;for(;j<wide.length&&s.parts[j].style==='Tilted blocks';j++){own+=wide[j];share+=s.parts[j].share}
  const scale=share*(1+.25*Math.min(1,s.parts[i].relief)*regionalNoise(x/22000,y/22000,s.seed*31+i))/own;for(let k=i;k<j;k++)wide[k]*=scale;i=j-1;
 }
 const total=wide.reduce((a,v)=>a+v,0),out=[];
 let last=0;for(let k=0;k<wide.length;k++){const p=s.parts[k],own=wide[k]/total,bend=p.style==='Tilted blocks'?Math.max(-.9,Math.min(.9,p.relief*(1.9*tilt+.6*throwAt))):0;for(const c of p.cuts)out.push(last+own*(c+bend*c*(1-c)));last+=own}
 return out;
}
// Adds the beds to a configuration. The first real horizon stays the base of the column.
function regionalStrataApply(region,state,survey){
 if(!regionalStrataOn(state))return region;
 const s=regionalStrataOf(state,survey.regionId),[w,so,e,n]=survey.bounds,lon=(w+e)/2,lat=(so+n)/2,first=region.horizons[0],map=-regionalSample(region.bathymetry,lon,lat,true),water=region.seabed.mode==='constant'?region.seabed.depth:map;
 let real=region.horizons,thickness=NaN;
 if(!first){
  const [x0,y0,x1,y1]=regionalGet(survey.regionId).extent;
  real=[regionalHorizon({name:'Assumed basement',crs:'EPSG:4326',reference:'below-seabed',unit:'m',source:{kind:'synthetic',provider:'SeisModel Studio',reference:'Geological column',license:'CC0-1.0',processing:'Constant thickness of the geological column.'},grid:{x0,y0,dx:x1-x0,dy:y1-y0,nx:2,ny:2,values:Array(4).fill(s.thickness)},below:regionalBasements[s.basement]})];thickness=s.thickness;
 }else if(first.crs==='EPSG:4326'){const v=regionalSample(first.grid,lon,lat);thickness=first.reference==='below-seabed'?v:first.reference.endsWith('-TWT')?(v-water/750)*1200:v-water}
 if(!(thickness>20))thickness=s.thickness;
 const built=regionalStrataBuild(s,thickness),beds=built.beds;
 return {...region,top:beds[0].below,horizons:[...beds.slice(0,-1).map((b,i)=>({name:b.name,virtual:true,unit:b.unit,end:b.end,reference:'below-seabed',below:beds[i+1].below})),...real],strata:{parts:built.parts,seed:built.seed,thickness,column:s}};
}

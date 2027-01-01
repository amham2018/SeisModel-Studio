// Geological events against exact geometry, then every event and scenario in 2D and 3D.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=['stratigraphy','geology-history'].map(f=>readFileSync(new URL('../src/'+f+'.js',import.meta.url),'utf8')).join('\n');
const G=new Function('const layerGap=()=>1,depth=(c,k)=>c.layers[k][0];'+src+';return geologyHistory')();
const layers=[[600,2300,2.1,1100],[1200,2800,2.25,1500],[1900,3400,2.4,1900],[2600,4200,2.55,2400]];
const base={nx:201,ny:1,dx:25,dy:25,water:100,seed:4,layers,vpvs:1.8,dz:5};
const conf=(list,o={})=>{const c={...base,...o};c.geoHistory=JSON.stringify(list.map(([t,p={}])=>G.create(t,c,p)));return c;};
const near=(a,b,e,label)=>assert(Math.abs(a-b)<=e,label+': '+a+' instead of '+b);
const at=(c,x)=>G.column(c,x,0),vp=(c,x,z)=>G.material(at(c,x),z+c.water).v;
// No events: the original layers.
{const col=at(conf([]),77);assert.deepEqual(col.bounds.map(b=>Math.round(b*10)/10),layers.map(a=>a[0]+100));assert.equal(col.bodies.length,0);}
// Vertical movement of beds.
{const c=conf([['fold',{length:2000,amp:80}]]);for(const x of [60,80,100,120,133])near(at(c,x).bounds[1],1300-80*Math.cos(2*Math.PI*(x*25-2500)/2000),.03,'Fold');}
{const c=conf([['dome',{height:150,rx:800}]]);near(at(c,100).bounds[2],1850,.03,'Dome crest');near(at(c,132).bounds[2],2000-150*Math.exp(-1),.03,'Dome flank');}
{const c=conf([['tilt',{dip:5}]]);near(at(c,140).bounds[3],2700+1000*Math.tan(5*Math.PI/180),.03,'Tilt');}
// Normal fault: throw = slip·sin(dip). Reverse fault repeats beds.
{const c=conf([['fault',{dip:60,slip:200,x:50}]]),t=200*Math.sin(Math.PI/3);near(at(c,60).bounds[0],700,.03,'Footwall');near(at(c,190).bounds[1],1300+t,.03,'Hanging wall');}
{const c=conf([['fault',{dip:35,slip:-300,x:20}]]),col=at(c,Math.round((1000+1100/Math.tan(35*Math.PI/180))/25)),k=col.parts.map(p=>p.k);assert(k.some((v,i)=>i&&v<k[i-1]),'Reverse fault must repeat beds '+k);assert(col.bodies.length>0);}
// Lava flows, coal seams with cuts, a dissolved salt edge, coral mounds and gas pockets.
{const grid=(c,z0,z1,put)=>{for(let x=0;x<c.nx;x++){const col=at(c,x);for(let z=z0;z<z1;z+=5)put(x,z,G.material(col,z+c.water))}},none=conf([]);
 {const c=conf([['lavas',{top:900,thick:400,count:8,long:0,rough:0,mud:50}]]);let fast=0,slow=0,n=0;grid(c,905,1295,(x,z,m)=>{n++;if(m.v>5000)fast++;else if(m.v<3000)slow++});console.log('Lava',(fast/n).toFixed(2),'fast',(slow/n).toFixed(2),'mud');assert(fast/n>.35&&slow/n>.02&&slow/n<.45);near(vp(c,100,1320),2800,1,'Below the lava');}
 {const c=conf([['coals',{first:800,count:3,space:100,thick:10,vary:0,cuts:0}]]);for(const z of [804,904,1004])near(vp(c,50,z),2300,1,'Coal');near(vp(c,50,850),2300,1,'Between seams');assert(G.material(at(c,50),904+100).r<1.5,'Coal is light');const d=conf([['coals',{first:800,count:3,space:100,thick:10,vary:0,cuts:3,wide:400,deep:60}]]);let sand=0,coal=0;for(let x=0;x<201;x++)for(const z of [804,904,1004]){const m=G.material(at(d,x),z+100);if(m.r<1.5)coal++;else if(Math.abs(m.v-3100)<150)sand++}console.log('Seams',coal,'cut',sand);assert(coal>200&&sand>40);}
 {const c=conf([['dissolve',{base:1800,thick:200,width:400,islands:0,soft:0,az:0,x:50}]]);near(vp(c,10,1700),4500,1,'Salt is left');near(at(c,190).bounds[1],1300+192,2,'The cover sank by the lost salt');near(at(c,10).bounds[1],1300,2,'The cover over salt');}
 {const c=conf([['mounds',{base:1100,height:150,radius:200,count:6,groups:3}]]);let n=0;grid(c,950,1100,(x,z,m)=>{if(m.v<2100)n++});console.log('Mound cells',n);assert(n>200);}
 {const c=conf([['pockets',{top:200,base:550,count:6,thick:40,radius:200}]]);let n=0;grid(c,150,560,(x,z,m)=>{if(m.v<1700)n++});console.log('Gas cells',n);assert(n>60);}}
// Overturned fold: younger beds under older ones.
{const c=conf([['fold',{length:2400,amp:900,lean:60}]]);let turned=0;for(let x=0;x<201;x+=5){const k=at(c,x).parts.map(p=>p.k);if(k.some((v,i)=>i&&v<k[i-1]))turned++;}assert(turned>5,'Overturned '+turned);}
// Thrust stacks beds by the ramp height.
{const c=conf([['thrust',{x:20,base:2000,top:500,dip:30,slip:8000}]],{nx:601}),k=at(c,380).parts.map(p=>p.k);assert(k.filter(v=>v===1).length>1,'Thrust duplicates '+k);}
// Erosion and order of events: a later fault cuts the cover, an earlier one does not.
{const cover=['unconformity',{depth:900,relief:0,bed:50}],fault=['fault',{dip:89.5,slip:120,x:50}],old=conf([fault,cover]),young=conf([cover,fault]);
 assert.equal(at(old,20).bodies.length>0,true);const first=(c,x)=>at(c,x).parts.find(p=>p.k>=0).top;near(first(old,180),900,.03,'Older fault is sealed');near(first(young,180),1020,.05,'Younger fault cuts the cover');near(first(old,20),900,.03,'Erosion');}
// Flat contact across a dome, with Gassmann values.
{const c=conf([['dome',{height:200,rx:700}],['fluid',{layer:3,contact:1150,sat:100,phi:25,fluid:'Gas'}]]),col=at(c,100),gas=col.bodies[0];near(gas.top,1100,.03,'Top gas');near(gas.base,1250,.03,'Contact');near(gas.r,2.25+.25*(.2-1.04),1e-4,'Gas density');
 const [v,r,s]=[2.8,2.25,1.5],mu=r*s*s,K=r*v*v-4/3*mu,dry=(K*(.25*37/2.6+1-.25)-37)/(.25*37/2.6+K/37-1-.25),sat=dry+(1-dry/37)**2/(.25/.06+.75/37-dry/37**2);near(gas.v,1000*Math.sqrt((sat+4/3*mu)/gas.r),1.5,'Gassmann');near(at(c,112).bodies[0].base,1250,.03,'Flat spot');}
// Sill opens space. Salt pillow lifts the overburden by its thickness.
{const c=conf([['sills',{count:1,thick:60,rise:0,bake:0,top:1500,base:1600,radius:3000}]]);const col=at(c,100),sill=col.bodies[0];near(col.bounds[0]+sill.base-sill.top,700,.05,'Beds above the sill');near(col.bounds[3],2700,.03,'Beds below the sill');}
{const c=conf([['pillow',{base:2300,height:400,rx:900,sheet:0}]]),col=at(c,100),salt=col.bodies.find(b=>b.v===4500);near(salt.top,2000,.05,'Pillow top');near(salt.base,2400,.03,'Pillow base');near(col.bounds[2],1600,.05,'Overburden');}
// Thin beds and share of sand.
{const c=conf([['markers',{layer:3,first:20,count:3,space:60,thick:4,gaps:0}]]),coal=at(c,50).bodies.filter(b=>b.v===2300);assert.equal(coal.length,3);for(const b of coal)near(b.base-b.top,4,.03,'Marker bed');}
{const c=conf([['facies',{layer:3,sand:30}]]);let sand=0,n=0;for(let x=0;x<201;x+=3)for(let z=1210;z<1890;z+=7){n++;sand+=vp(c,x,z)<2799;}near(sand/n,.3,.09,'Sand share');}
// Everything at its own defaults, with finite rock values, sorted intervals and speed.
const slow=[];
for(const o of [{},{ny:41,nx:121}])for(const [name,list] of [...Object.values(G.types).filter(t=>!t.data).map(t=>[t.name,t.id==='layering'?[[t.id]]:t.id==='stringers'?[['minibasins'],[t.id]]:[['layering'],[t.id]]]),...Object.keys(G.scenarios).map(s=>[s,s])]){
 const c=typeof list==='string'?{...base,...o}:conf(list,o),ref=conf(list[1]?.[0]&&typeof list!=='string'?[list[0]]:[],o);if(typeof list==='string')c.geoHistory=JSON.stringify(G.scenario(list,c));
 let changed=0,n=0;const from=performance.now();
 for(let i=0;i<60;i++){const x=Math.round(i*(c.nx-1)/59),y=o.ny?(i*7)%o.ny:0,col=G.column(c,x,y);n++;let last=-1;for(const p of col.parts){assert(p.top>last-1e-6&&p.base>p.top&&[p.v,p.r,p.s,p.q].every(Number.isFinite)&&p.v>=340&&p.v<=9000,name+' '+JSON.stringify(p));last=p.top;}
  for(let k=1;k<col.bounds.length;k++)assert(col.bounds[k]>=col.bounds[k-1]);assert(col.bottom>c.water&&col.bottom<20000);const plain=G.column(ref,x,y);if(col.parts.length!==plain.parts.length||col.parts.some((p,k)=>Math.abs(p.top-plain.parts[k].top)>.5||Math.abs(p.v-plain.parts[k].v)>1))changed++;}
 slow.push([(performance.now()-from)/n,name,changed]);assert(changed>2,name+' does nothing');
}
slow.sort((a,b)=>b[0]-a[0]);console.log(Object.keys(G.types).length,'events,',Object.keys(G.scenarios).length,'scenarios. Slowest columns (ms):',slow.slice(0,6).map(a=>a[1]+' '+a[0].toFixed(1)).join(', '));
// New events against their own geometry.
{const c=conf([['laccolith',{x:50,base:2000,thick:200,rx:1000,bake:0,feeder:0}]]),col=at(c,100),m=col.bodies[0];near(m.base-m.top,200,.1,'Laccolith');near(col.bounds[1],1100,.1,'Forced fold');near(col.bounds[3],2700,.1,'Beds below it stay');near(at(c,180).bounds[1],1300,.1,'Beds beside it stay');}
{const c=conf([['pullapart',{deep:300,long:2500,wide:2000,grow:0}]]);near(at(c,100).bounds[2],2300,.1,'Pull-apart basin');near(at(c,180).bounds[2],2000,.1,'Beside the basin');}
{const c=conf([['rafts',{x:20,top:700,base:1700,count:3,gap:300}]]),n=[...Array(201).keys()].filter(x=>at(c,x).bodies.some(b=>b.top<1300&&b.base>1290)).length*25;assert(n>700&&n<1500,'Width of the gaps '+n);}
{const c=conf([['pillow',{base:2300,height:600,rx:3000}],['stringers',{first:2100,thick:40,fold:0,torn:0,count:1}]]),b=at(c,100).bodies.find(b=>b.v===6000);assert(b&&b.base-b.top>20&&b.base-b.top<60,'Stringer');assert(!at(conf([['stringers',{first:1000,torn:0}]]),100).bodies.length,'Stringers need salt');}
{const c=conf([['crater',{top:600,deep:300,peak:150,radius:1500}]]),f=x=>Math.max(0,...at(c,x).bodies.map(b=>b.base));assert(f(100)<f(125)&&f(125)>950&&f(5)===0,'Crater floor '+[f(100),f(125),f(5)]);}
// Same input gives the same rock. Bad input is refused.
{const c=conf([['channels'],['random']]);assert.deepEqual(at(c,33),at({...c},33));}
for(const bad of ['x','{}','[{"type":"none","p":{}}]',JSON.stringify([{type:'dome',p:{rx:-5}}]),JSON.stringify([{type:'polygonal',p:{top:900,base:200}}]),JSON.stringify([{type:'wedge',p:{vp:2000,vs:1900}}])])assert.throws(()=>G.read({...base,geoHistory:bad}),/Geological/);
console.log('Geological history checks passed');

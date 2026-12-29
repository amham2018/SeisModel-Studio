// Simulated deposits: volumes, slopes, growth in light, meanders and rock laws against known values. Then every method on them.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=['stratigraphy','geology-history'].map(f=>readFileSync(new URL('../src/'+f+'.js',import.meta.url),'utf8')).join('\n');
const G=new Function('const layerGap=()=>1,depth=(c,k)=>c.layers[k][0];'+src+';return geologyHistory')(),S=G.strata,F=S.F;
const c={nx:161,ny:101,dx:50,dy:50,water:100,seed:4,vpvs:1.8,dz:5,layers:[[600,2300,2.1,1100],[1200,2800,2.25,1500],[1900,3400,2.4,1900],[2600,4200,2.55,2400]]},e=G.scene(c);
const near=(a,b,t,l)=>assert(Math.abs(a-b)<=t,l+': '+a+' instead of '+b),make=(k,own={})=>{const p=G.create(k,c,own).p;return [S.build(k,p,e),p];};
// Beds stay in order, fill the asked thickness and repeat exactly.
for(const k of ['rivers','deltaic','fan','growth','shore','tidal','erg']){
 const [r,p]=make(k);assert(r.deepest<=p.thick+1e-3&&r.deepest>.75*p.thick,k+' thickness '+r.deepest);for(let i=0;i<r.N;i+=7)for(let n=1;n<=r.n;n++)assert(r.tops[n*r.N+i]<=r.tops[(n-1)*r.N+i]+1e-3,k+' order');
 const again=new Function(src.split('function geologyHistoryLibrary')[0]+';return stratigraphyLibrary()')().build(k,p,e);assert.deepEqual(again.tops,r.tops);assert.deepEqual(again.kinds,r.kinds);const other=make(k,{seed:2})[0];assert(other.tops.some((v,i)=>Math.abs(v-r.tops[i])>1),k+' variation');
}
// Rivers: bends with a natural sinuosity and wavelength, cut-off loops, and sand share that follows the input.
{const [r,p]=make('rivers'),line=r.b.lines[20].filter(q=>q[0]>0&&q[0]<r.lu);let long=0,turns=0;for(let i=1;i<line.length;i++)long+=Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]);const sinuous=long/Math.hypot(line.at(-1)[0]-line[0][0],line.at(-1)[1]-line[0][1]);
 let last=0;for(let i=2;i<line.length;i++){const a=(line[i-1][0]-line[i-2][0])*(line[i][1]-line[i-1][1])-(line[i-1][1]-line[i-2][1])*(line[i][0]-line[i-1][0]);if(Math.abs(a)<1)continue;if(last&&Math.sign(a)!==last)turns++;last=Math.sign(a);}const wave=2*long/Math.max(1,turns)/p.width;
 console.log('Rivers: sinuosity',sinuous.toFixed(2)+', bend length',wave.toFixed(1),'widths');assert(sinuous>1.2&&sinuous<5&&wave>5&&wave<26);const has=k=>r.kinds.reduce((s,v)=>s+(v===k),0);assert(has(F.channel)>1000&&has(F.plug)>100&&has(F.levee)>1000);}
// Delta: every step lays down its sediment volume, and the front has the asked slope.
{const [r,p]=make('deltaic',{sea:0,lobes:0});for(const v of r.b.volume)near(v/r.b.wanted,1,.02,'Delta volume');const {nu,nv,d}=r,at=(k,i,j)=>r.tops[k*r.N+j*nu+i];const steep=[];const k=30;for(let j=1;j<nv-1;j++)for(let i=2;i<nu-2;i++)if(Math.abs(Math.atan2(j*d-r.b.apex[1],i*d-r.b.apex[0])-r.b.heading)<.03&&r.kinds[(k-1)*r.N+j*nu+i]===F.bar)steep.push(Math.hypot(at(k,i+1,j)-at(k,i-1,j),at(k,i,j+1)-at(k,i,j-1))/2/d);steep.sort((a,b)=>a-b);const angle=Math.atan(steep[steep.length>>1])*180/Math.PI;console.log('Delta: front slope',angle.toFixed(2)+'°');near(angle,p.slope,.35*p.slope,'Front slope');
 const [wet]=make('deltaic'),count=k=>wet.kinds.reduce((s,v)=>s+(v===k),0);assert(count(F.coal)>50&&count(F.bar)>1000&&count(F.plain)>1000&&count(F.channel)>200);}
// Fan: sand ends up on the floor, and lobes spread over it instead of piling up in one place.
{const [r]=make('fan'),{nu,nv}=r;let floor=0,slope=0;const thick=[];for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){let s=0;for(let k=0;k<r.n;k++){const q=k*r.N+j*nu+i;if(r.kinds[q]===F.lobe)s+=r.tops[q]-r.tops[q+r.N];}if(i<nu*.15)slope+=s;else if(i<nu*.7){floor+=s;thick.push(s);}}assert(floor>20*slope);const filled=thick.filter(v=>v>1).length/thick.length;console.log('Fan: lobes cover',Math.round(100*filled)+'% of the inner floor');assert(filled>.6);}
// Carbonate growth: a flat, still platform follows dw/dt = subsidence − growth · tanh(5·exp(−0.1 w)), and keeps up where growth is faster.
{const [r]=make('growth',{sea:0});const mid=(r.nv>>1)*r.nu+(r.nu>>1),deepest=Math.max(...Array.from({length:r.n},(_,k)=>r.tops[k*r.N+mid]-r.tops[(k+1)*r.N+mid]));assert(r.tops[r.n*r.N+mid]<8,'Platform top keeps up: '+r.tops[r.n*r.N+mid]);assert(deepest<3*r.deepest/r.n);
 const [slow]=make('growth',{sea:0,growth:20});assert(slow.tops[slow.n*slow.N+mid]>.2*slow.deepest||slow.kinds.at(-1)===F.marl);near(S.light(1e-6),Math.tanh(5),1e-6,'Light at the surface');near(S.light(30),Math.tanh(5*Math.exp(-3)),1e-12,'Light at 30 m');
 const [cycles]=make('growth',{sea:25,cycles:5}),dry=cycles.b.dry;let falls=0;for(let i=1;i<dry.length;i++)if(dry[i]>.05&&dry[i-1]<=.05)falls++;console.log('Carbonate: exposed',falls,'times in 5 cycles');near(falls,5,1,'Exposures');assert(cycles.kinds.some(v=>v===F.karst)&&cycles.kinds.some(v=>v===F.reef)&&cycles.kinds.some(v=>v===F.debris));}
// Coast: the sea floor in front of the beach is A·x^(2/3), one shoreface sand per cycle, and the sand share follows the input.
{const [r,p]=make('shore',{cycles:4,trend:0,inlets:0}),{nu,nv,d,N,b}=r,j=nv>>1;
 {const line=b.coast.at(-1)[j];let n=0;for(let i=Math.ceil(line/d);i<nu&&i*d-line<.95*b.long;i++){const a=i*d-line;near(b.z[j*nu+i],-b.deep*(a/b.long)**(2/3),1e-6,'Beach profile');n++;}assert(n>10);}
 let units=0;const i=Math.round(b.coast[0][j]/d+.45*b.long/d);for(let k=1,on=false;k<r.n;k++){const s=r.kinds[k*N+j*nu+i]===F.shoreface&&r.tops[k*N+j*nu+i]-r.tops[(k+1)*N+j*nu+i]>.01;if(s&&!on)units++;on=s;}console.log('Shoreface: sand units',units,'in 4 cycles');near(units,4,1,'Shoreface sands');
 const has=k=>r.kinds.reduce((s,v)=>s+(v===k),0);assert(has(F.beach)>500&&has(F.lagoonmud)>1000&&has(F.coal)>100&&has(F.shale)>1000);assert(make('shore')[0].kinds.some(v=>v===F.channel),'Inlets');}
// Tidal channels: the width falls inland by the exponential law.
{const [r,p]=make('tidal',{count:1,jumps:0,move:0}),{nu,nv,d,N,b}=r,wide=u=>{let n=0;const i=Math.round(u/d);for(let j=0;j<nv;j++)n+=r.kinds[10*N+j*nu+i]===F.channel||r.kinds[10*N+j*nu+i]===F.tidalbar;return n*d;},mean=u=>[-3,-2,-1,0,1,2,3].reduce((s,k)=>s+wide(u+k*d),0)/7,L=r.lu,ratio=mean(.95*L)/mean(.5*L);console.log('Tidal: width ratio',ratio.toFixed(2),'law',Math.exp(.45*L/(p.shrink/100*L)).toFixed(2));near(ratio,Math.exp(1),.35,'Channel width');
 const [all]=make('tidal'),has=k=>all.kinds.reduce((s,v)=>s+(v===k),0);assert(has(F.tidalbar)>1000&&has(F.mudflat)>1000&&has(F.sandflat)>200&&has(F.coal)>100);}
// Dunes: preserved sets are as thick as spacing × rise ÷ migration.
{const [r]=make('erg',{vary:0,bend:0,swing:0}),{nu,nv,N,b}=r,j=nv>>1,out=[];
 // Along a vertical line the foresets of one dune are followed by those of the next: beds jump by more than one step at each bounding surface.
 for(let i=20;i<nu-20;i+=3){const cuts=[];let last=-1;for(let k=0;k<r.n;k++){const h=r.tops[k*N+j*nu+i]-r.tops[(k+1)*N+j*nu+i];if(h<.05)continue;if(last>=0&&k-last>1)cuts.push(r.tops[k*N+j*nu+i]);last=k;}for(let q=1;q<cuts.length;q++)out.push(Math.abs(cuts[q]-cuts[q-1])/r.fit);}out.sort((a,b)=>a-b);const set=out.reduce((a,v)=>a+v,0)/out.length;console.log('Dunes: set thickness',set.toFixed(1),'m, law',b.set.toFixed(1),'m');near(set/b.set,1,.12,'Dune sets');}
// Rock laws: published porosity trends, Raymer velocity and Greenberg–Castagna shear velocity at one depth.
{near(S.porosity.sand(3700),.49*Math.exp(-1),.001,'Sand porosity');near(S.porosity.shale(1961),.63*Math.exp(-1),.001,'Shale porosity');near(S.porosity.lime(2498),.4173*Math.exp(-1),1e-6,'Limestone porosity');
 const o=S.rock({},F.channel,1,2000),phi=.49*Math.exp(-.54);near(o.phi,phi,1e-9,'Porosity');near(o.v,1000*((1-phi)**2*5.5+phi*1.5),1,'Vp');near(o.r,2.65*(1-phi)+1.03*phi,.001,'Density');near(o.s,804.16*o.v/1000-855.88,1,'Vs');
 const s=S.rock({},F.shale,0,2000),l=S.rock({},F.grain,1,2000);assert(l.v>o.v&&o.v>s.v&&s.r>o.r&&l.r>s.r);let last=0;for(let z=0;z<=6000;z+=500){const v=S.rock({},F.channel,.8,z).v;assert(v>last);last=v;}}
// As an event: exact lookup in a column, older beds follow the base, gas follows the sand's own porosity.
{const list=[G.create('deltaic',c,{top:500,thick:400})],d={...c,geoHistory:JSON.stringify(list)},r=S.build('deltaic',list[0].p,e),col=G.column(d,40,50),b={};let n=0;for(const a of col.parts){if(a.facies<0)continue;n++;const z=(a.top+a.base)/2;assert(S.find(r,2000,2500,z-500,b));assert.equal(b.kind,a.facies);}assert(n>8,'Beds '+n);
 S.find(r,2000,2500,1e9,b);const below=col.parts.find(a=>a.facies<0&&a.top>499);near(below.top,500+b.base,.1,'Base of the delta');assert(below.k>=0);
 {const w={...c,geoHistory:JSON.stringify([G.create('rivers',c,{top:500,thick:300})])},R=S.build('rivers',JSON.parse(w.geoHistory)[0].p,e);let cuts=0;for(let x=2;x<c.nx;x+=3){S.find(R,x*50,2500,1e9,b);if(b.base>b.floor+4)cuts++;near(G.column(w,x,50).bounds[1]-c.water,1200-R.flat+b.floor,.1,'Bed under the rivers');}assert(cuts>0,'Channels cut the older beds');}
 const gas={...d,geoHistory:JSON.stringify([...list,G.create('fluid',c,{rocks:'Simulated deposits',contact:760,sat:80})])},wet=col.parts,dry=G.column(gas,40,50).parts;let hit=0;for(const a of dry){const z=(a.top+a.base)/2,w=G.material(col,z+c.water);if(w.phi>=.08&&w.clay<=.4&&z<760){hit++;assert(a.v<w.v&&a.r<w.r);near(a.r,w.r+w.phi*.8*(.2-1.04),.002,'Gas density');}else near(a.v,w.v,.6,'No gas');}assert(hit>1,'Gas sands '+hit);assert(wet.length>5);}
console.log('Simulated deposition checks passed');

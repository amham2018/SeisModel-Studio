// Ice, lakes, uplift, fronts and injections against known values. Then traps against geometry, checks and variations.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=['stratigraphy','geology-history','geology-tools'].map(f=>readFileSync(new URL('../src/'+f+'.js',import.meta.url),'utf8')).join('\n');
const [G,T]=new Function('const layerGap=()=>1,depth=(c,k)=>c.layers[k][0];'+src+';return [geologyHistory,geologyTools]')(),S=G.strata,F=S.F;
const layers=[[600,2300,2.1,1100],[1200,2800,2.25,1500],[1900,3400,2.4,1900],[2600,4200,2.55,2400]],base={nx:201,ny:1,dx:25,dy:25,water:100,seed:4,layers,vpvs:1.8,dz:5,domain:'Depth'},cube={...base,nx:121,ny:81,dx:50,dy:50},conf=(list,c=base)=>({...c,geoHistory:JSON.stringify(list.map(([t,p={}])=>G.create(t,c,p)))});
const near=(a,b,t,l)=>assert(Math.abs(a-b)<=t,l+': '+a+' instead of '+b),has=(r,k)=>{let v=0;for(let i=0;i<r.kinds.length;i++)if(r.kinds[i]===k)v+=r.tops[i]-r.tops[i+r.N];return v;};
const make=(k,own={})=>S.build(k,G.create(k,cube,own).p,G.scene(cube));
// Ice: the plastic profile, one advance per cycle, valleys with uneven floors that hold sand below mud.
{near(S.ice(1e5,1e5),Math.sqrt(2*1e5*1e5/(917*9.81)),1e-9,'Ice thickness');near(S.ice(4e4)/S.ice(1e4),2,1e-9,'Square root law');
 const r=make('glacial',{cycles:3}),{b,N,nu}=r;let peaks=0;for(let t=1;t<b.front.length;t++)if(b.front[t]===0&&b.front[t-1]>0)peaks++;near(peaks,3,0,'Advances');assert.equal(b.valleys.length,9);assert.equal(make('glacial',{valleys:0}).b.valleys.length,0);
 assert(has(r,F.till)>0&&has(r,F.outwash)>0&&has(r,F.meltmud)>has(r,F.till));
 const no=make('glacial',{valleys:0,scours:0}),yes=make('glacial',{scours:0});assert(yes.deepest>no.deepest+30,'Valleys cut deep: '+yes.deepest+' '+no.deepest);
 // The deepest point of the first valleys lies inside, not at an end.
 const v=b.valleys[0],floor=v.line.map(([x,y])=>{const i=Math.round(x/r.d),j=Math.round(y/r.d);return i<0||j<0||i>=nu||j>=r.nv?null:r.tops[j*nu+i];}).filter(q=>q!==null),low=floor.indexOf(Math.max(...floor));assert(low>1&&low<floor.length-2,'Overdeepened valley '+low+' of '+floor.length);
 const at=floor.length>>1,[x,y]=v.line[at],q=Math.round(y/r.d)*nu+Math.round(x/r.d),fill=[];for(let k=v.step;k<r.n;k++)if(r.tops[k*N+q]-r.tops[(k+1)*N+q]>.2)fill.push(r.kinds[k*N+q]);assert(fill.indexOf(F.outwash)>=0&&fill.indexOf(F.outwash)<fill.indexOf(F.meltmud),'Sand first '+fill.slice(0,8));}
// Lake: area follows climate, no salt is lost, salt beds only form when the lake shrinks, and none without supply.
{const r=make('lake',{cycles:3}),{b,N}=r,s=b.salt;for(const m of [0,1])near((s.out[m]+s.left[m])/s.in[m],1,1e-9,'Salt balance');near(Math.max(...b.area),.85,.01,'Full lake');near(Math.min(...b.area),.12,.01,'Dry lake');
 let when=[];for(let k=0;k<r.n;k++)for(let i=0;i<N;i++)if(r.kinds[k*N+i]===F.halite&&r.tops[k*N+i]-r.tops[(k+1)*N+i]>.2){when.push(b.area[k]);break;}assert(when.length>3&&Math.max(...when)<.6,'Salt in a shrunken lake '+Math.max(...when));
 assert(has(r,F.halite)>has(r,F.gypsum)&&has(r,F.organic)>0&&has(r,F.fandelta)>0);const fresh=make('lake',{salt:0});assert.equal(has(fresh,F.halite)+has(fresh,F.gypsum),0);
 // It is thickest at the border fault.
 const thick=u=>{let v=0;for(let j=0;j<r.nv;j++){const i=j*r.nu+Math.round(u*(r.nu-1));v+=r.tops[i]-r.tops[r.n*N+i];}return v/r.nv;};assert(thick(.05)>2*thick(.95));const o=S.rock({},F.halite,1,1500);assert.deepEqual([o.v,o.r],[4500,2.16]);}
// Uplift: the rock has the velocity ratio of the two depths, and nothing moves.
{const c=conf([['uplift',{amount:1000}]]),a=G.column(c,50,0).parts.find(p=>p.k===1&&p.top<=1500&&p.base>1500),t=z=>S.rock({},F.channel,1,z).v+S.rock({},F.shale,0,z).v;near(a.v/2800,t(2500)/t(1500),.025,'Uplift');assert.deepEqual(G.column(c,50,0).bounds,G.column(conf([]),50,0).bounds);
 const d=conf([['uplift',{amount:1000,radius:300}]]);assert.deepEqual(G.column(d,2,0).parts.map(p=>p.v),G.column(conf([]),2,0).parts.map(p=>p.v));}
// The opal front is level across dipping beds.
{const c=conf([['tilt',{dip:8}],['front',{depth:800,up:20,relief:0,second:0}]]);for(const x of [40,100,160]){const jump=G.column(c,x,0).parts.find((p,i,l)=>i&&l[i-1].k===p.k&&p.v>l[i-1].v*1.1);near(jump.top,800,.05,'Front');}}
// Injected wings climb from the edge of the body at the chosen angle.
{const c=conf([['injectites',{top:1500,body:60,radius:700,dip:30,climb:250,wing:20,count:0,ratio:1}]]),sand=x=>G.column(c,x,0).parts.filter(p=>p.k===-2);assert(sand(100).some(p=>p.top>=1499&&p.base<=1561));const tops=[];for(let x=132;x<145;x++){const a=sand(x).find(p=>p.top<1470);if(a)tops.push([x*25,(a.top+a.base)/2]);}assert(tops.length>4);const [p,q]=[tops[0],tops.at(-1)];near((p[1]-q[1])/(q[0]-p[0]),Math.tan(Math.PI/6),.13,'Wing dip');}
// Traps. A dome in 2D and 3D on a tilted bed spills where geometry says.
const O={rocks:'Layers',layer:3,last:3};
{const c=conf([['dome',{height:200,rx:500}]]),m=T.traps(c,O),t=m.list[0];assert.equal(m.list.length,1);near(t.crest,1000,.1,'Crest');near(t.spill,1200,.5,'Spill of a dome on flat beds');}
{const slope=Math.tan(3*Math.PI/180),h=250,r=600,c=conf([['dome',{height:h,rx:r}],['tilt',{dip:3}]]),top=x=>1200-h*Math.exp(-(((x-2500)/r)**2))+(x-2500)*slope;let lo=1e9,saddle=-1e9;for(let x=1000;x<=2500;x+=5)lo=Math.min(lo,top(x));for(let x=0,best=0;x<=2500;x+=5)if(top(x)>saddle&&x<2500){saddle=top(x);}const t=T.traps(c,O).list[0];near(t.crest,lo,1,'Crest of the tilted dome');near(t.spill,saddle,3,'Spill of the tilted dome');}
{const c=conf([['dome',{height:200,rx:900,ry:600}]],cube),t=T.traps(c,O).list[0];near(t.spill,1200,2,'3D spill');near(t.x*50,3000,60,'Centre');
 // Height above the contact h: area = π·rx·ry·ln(H/h).
 const f=T.fill(c,T.traps(c,O),t,{share:50}).p;near(f.contact,1100,1.5,'Half full');let area=0;const m=T.traps(c,O);for(const i of t.cells)if(m.top[i]<1100)area+=((m.X[1]-m.X[0])*50)**2;near(area/(Math.PI*900*600*Math.log(2)),1,.06,'Area above the contact');}
// Two crests inside one closure are one trap. A fault with throw above the bed thickness seals, a smaller one leaks.
{const c=conf([['dome',{x:35,height:220,rx:350}],['dome',{x:62,height:180,rx:350}],['dome',{x:50,height:150,rx:1100}]]);assert.equal(T.traps(c,O).list.length,1);
 // Beds climb towards the fault from its lower side. The bed is 700 m thick.
 const block=slip=>conf([['tilt',{dip:4}],['fault',{x:30,dip:70,slip}]]),find=(slip,faults)=>T.traps(block(slip),{...O,faults}).list;
 assert.equal(find(300).length,0,'Sand against sand leaks');const shut=find(300,'Seal')[0],big=find(900)[0];near(shut.x*25,3300,400,'At the fault');assert(shut.height>100&&big.height>100,'Offset beds seal');}
// The fill puts gas in the trap down to the contact, and nowhere else.
{const c=conf([['dome',{height:200,rx:500}]]),m=T.traps(c,O),d={...c,geoHistory:JSON.stringify([...JSON.parse(c.geoHistory),T.fill(c,m,m.list[0])])};const gas=G.column(d,100,0).bodies;assert.equal(gas.length,1);near(gas[0].top,1100,.1,'Top gas');assert.equal(G.column(d,20,0).bodies.length,0);}
// Traps in simulated sands.
{const c=conf([['shore',{top:500,thick:400}],['dome',{height:120,rx:600}]]);assert(T.traps(c,{rocks:'Simulated deposits'}).list[0].height>40);}
// Checks name the event, and their fixes work.
{const c=conf([['dome'],['diapir',{x:140}],['fluid',{layer:3,contact:300}]]),list=T.checks(c);assert(list.some(q=>/outside the survey/.test(q.text)&&q.at===1));assert(list.some(q=>/no reservoir/.test(q.text)&&q.fix==='traps'));const next=list.find(q=>q.at===1).fix(JSON.parse(c.geoHistory));assert(!T.checks({...c,geoHistory:JSON.stringify(next)}).some(q=>q.at===1));
 const late=conf([['dome',{height:200}],['fluid',{layer:3,last:3,contact:1150}],['tilt',{dip:3}]]),q=T.checks(late).find(q=>/no longer level/.test(q.text));assert(q);assert.deepEqual(q.fix(JSON.parse(late.geoHistory)).map(a=>a.type),['dome','tilt','fluid']);assert(T.checks(conf([['dome']])).every(q=>q.ok));}
// Variations differ, stay valid, keep the rocks, and repeat with the same random numbers.
{const own=()=>{let s=7;return()=>(s=s*16807%2147483647)/2147483647;};for(const name of Object.keys(G.scenarios)){const list=G.scenario(name,base),a=T.vary(base,list,25,own()),b=T.vary(base,list,25,own());assert.deepEqual(a,b);assert.equal(a.length,list.length);assert.notDeepEqual(a,list);const c={...base,geoHistory:JSON.stringify(a)};G.read(c);assert(G.column(c,100,0).parts.every(p=>Number.isFinite(p.v)));a.forEach((e,i)=>{assert.equal(e.type,list[i].type);if(list[i].p.vp)assert.equal(e.p.vp,list[i].p.vp);});}
 const c={...base},v=T.vary(c,G.scenario('Gas field with flat spot',c),25,own()),i=v.findIndex(e=>e.type==='fluid');assert(T.effects({...c,geoHistory:JSON.stringify(v)})[i]>0,'Gas is still in a trap');}
{const c={...cube,geoHistory:JSON.stringify(G.scenario('Rivers over a faulted dome',cube))};let t=performance.now();T.traps(c,O);const a=performance.now()-t;t=performance.now();T.checks(c);console.log('3D traps',Math.round(a),'ms, checks',Math.round(performance.now()-t),'ms');}
console.log('Geology tools passed');

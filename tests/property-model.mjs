// Reservoir model: random fields, wells, volumes and rock physics against exact answers, and the model that is modelled against the cells.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=['stratigraphy','geology-history','property-model'].map(f=>readFileSync(new URL('../src/'+f+'.js',import.meta.url),'utf8')).join('\n');
const [G,P]=new Function('const layerGap=()=>1,depth=(c,k,x)=>c.layers[k][0]+(c.slope||0)*x;'+src+';return [geologyHistory,studioProperty]')();
const near=(a,b,t,l)=>assert(Math.abs(a-b)<=t,l+': '+a+' instead of '+b),grid=(nx,ny,nz,o={})=>({nx,ny,nz,dx:50,dy:50,parts:[0,1],...o}),v={shape:'Smooth',long:900,short:350,vertical:4,az:0,nugget:.02};
// Normal distribution.
near(P.below(1.281552),.9,1e-6,'P90');near(P.quantile(.975),1.959964,1e-5,'97.5%');near(P.below(0),.5,1e-7,'Middle');
// The mean over many patterns has the variance and the likeness that were asked for, in every direction, for every shape.
for(const shape of ['Smooth','Medium','Rough']){const w={...v,shape,az:30},g=grid(16,16,3),n=900,C=P.likeness(w);let a=0,b=0,c=0,d=0,m=0;for(let s=0;s<n;s++){const f=P.field(g,w,s,60);m+=f[0];a+=f[0]**2;b+=f[0]*f[6];c+=f[0]*f[6*16];d+=f[0]*f[2*256];}
 const e=[m/n,a/n-1,b/n-C(300,0,0),c/n-C(0,300,0),d/n-C(0,0,2)];console.log(shape,'field: errors of mean, variance and likeness',e.map(x=>x.toFixed(3)).join(' '));for(const x of e)assert(Math.abs(x)<.14,shape);near(P.shapes[shape].like(1),.05,.0008,'One range');}
// Likeness runs along the azimuth.
{const C=P.likeness({...v,az:90});assert(C(0,300,0)>.7&&C(300,0,0)<.2);}
// Shares of the rock types, and the same answer for the same seed.
const rocks={method:'Simulate',shares:[45,20,35],rock:{...v,long:300,short:200,vertical:2},pore:{...v,long:300,short:200,vertical:2},mean:[.25,.15,.07],sd:[.03,.02,.01],low:.01,high:.35,seed:3};
{const g=grid(100,80,20),m=P.build(g,rocks),n=[0,0,0];for(const k of m.kind)n[k]++;const s=n.map(a=>100*a/m.kind.length);console.log('Shares',s.map(a=>a.toFixed(1)).join(' '));s.forEach((a,i)=>near(a,rocks.shares[i],2.5,'Share'));assert.deepEqual(P.build(g,rocks).phi,m.phi);assert.notDeepEqual(P.build(g,{...rocks,seed:4}).phi,m.phi);
 let a=0,b=0;m.kind.forEach((k,i)=>{if(!k){a+=m.phi[i];b++;}});near(a/b,.25,.004,'Porosity of sand');
 // The measured variogram is that of the shape.
 for(const [h,y] of P.measured(g,P.field(g,v,8),0,900))near(y,1-P.likeness(v)(h,0,0),.25,'Variogram at '+h);}
// Wells keep their rock and porosity, and act on the cells beside them as kriging says.
{const g=grid(40,30,12),wells=[];for(const [i,j,s] of [[8,8,0],[30,20,1]])for(let k=0;k<12;k++){const kind=[0,0,1,2,2,1,0,0,2,1,0,2][(k+5*s)%12];wells.push({i,j,k,kind,phi:[.27,.16,.06][kind]});}
 const o={...rocks,wells,rock:v,pore:v},keep={};let hit=0,n=0;for(let s=0;s<30;s++){const m=P.build(g,{...o,seed:s},keep);for(const p of wells){const q=P.cellOf(g,p);assert.equal(m.kind[q],p.kind);near(m.phi[q],p.phi,.0011,'Porosity at a well');hit+=m.kind[q+1]===p.kind;n++;}}
 console.log('Cell beside a well has its rock in',(100*hit/n).toFixed(0)+'% of the patterns');// These wells change rock faster than the continuity expects, so their values stay near the limits. Without wells it would be about 36%.
 assert(hit/n>.6);
 const c=grid(6,1,1),w={...v,nugget:0,long:200},one=P.system(c,w,[{i:0,j:0,k:0}]),f=one.spread(new Float32Array(6),[2]);for(let i=0;i<6;i++)near(f[i],2*P.likeness(w)(50*i,0,0),2e-3,'Simple kriging');
 const best=P.build(g,{...o,method:'Best estimate'});assert.deepEqual(best.kind,P.build(g,{...o,method:'Best estimate',seed:9}).kind);assert.throws(()=>P.build(g,{...rocks,method:'Best estimate'}),/needs wells/);
 // Two values with likeness c: the average over patterns between them follows the exact estimate.
 const two=P.system(c,w,[{i:0},{i:4}].map(p=>({...p,j:0,k:0}))),e=two.spread(new Float32Array(6),[1,-1]),C=P.likeness(w),a=1/(1-C(200,0,0));near(e[1],a*(C(50,0,0)-C(150,0,0)),2e-3,'Two wells');}
// A guide map is followed with the chosen correlation.
{const g=grid(80,60,10),map=P.field(grid(80,60,1),{...v,vertical:1,nugget:0,long:250,short:250},77);let m=0,s=0;for(const a of map)m+=a/map.length;for(const a of map)s+=(a-m)**2/map.length;const guide=map.map(a=>(a-m)/Math.sqrt(s)),b=P.build(g,{...rocks,shares:[1,0,0],low:0,high:.45,guide,follow:.6});let xy=0,yy=0,my=0;b.phi.forEach(a=>my+=a/b.phi.length);b.phi.forEach((a,i)=>{xy+=guide[i%4800]*(a-my);yy+=(a-my)**2;});near(xy/Math.sqrt(yy*b.phi.length),.6,.08,'Correlation with the guide');}

// Rock physics: no pores gives the mineral, brine and gas follow Gassmann, more pressure is faster, uniform mixing is softer than patchy.
{const R=G.poreRock,a=R(1e-6,0,2000,'Soft sand',0,'Gas','Uniform',37);near(a.K,37,.3,'Quartz');near(a.G,44,.3,'Quartz');near(a.r,2.65,.002,'Quartz density');
 const b=R(.25,.05,2000,'Soft sand',0,'Gas','Uniform',37),g=R(.25,.05,2000,'Soft sand',.8,'Gas','Uniform',37),y=R(.25,.05,2000,'Soft sand',.8,'Gas','Patchy',37);assert(g.v<b.v&&Math.abs(g.G-b.G)<1e-9&&y.v>g.v&&g.r<b.r);
 const back=(q,Kf,K0)=>q.K/(K0-q.K)-Kf/(.25*(K0-Kf)),K0=((.95*37+.05*21)+1/(.95/37+.05/21))/2,Kg=1/(.2/2.6+.8/.06);near(back(b,2.6,K0),back(g,Kg,K0),1e-6,'Gassmann');
 // Dry soft sand at the critical porosity is the grain pack of Hertz and Mindlin.
 const pack=R(.4,0,2000,'Soft sand',0,'Gas','Uniform',37),nu=(3*37-2*44)/(2*(3*37+44)),press=.0232,want=((9*.6*44)**2*press/(18*Math.PI**2*(1-nu)**2))**(1/3);near(pack.Kd,want,1e-9,'Hertz and Mindlin');
 assert(R(.25,.05,3500,'Soft sand',0,'Gas','Uniform',37).v>b.v&&R(.25,.05,2000,'Stiff sand',0,'Gas','Uniform',37).v>b.v+500);}

// Volumes of a wedge that dips 5%: exact rock above a level contact, net rock, pores and oil in place.
const base={nx:81,ny:41,dx:25,dy:25,water:100,seed:1,vpvs:2,slope:1.25,layers:[[800,2200,2.1],[1000,2600,2.2],[1080,2900,2.3],[1500,3200,2.4]],domain:'Depth'},walk=(c,o)=>{const it=P.grid(c,o);let r;while(!(r=it.next()).done);return r.value;};
const g=walk(base,{layer:3,last:3,size:50,layers:16,width:1000});near(g.mean,80,.2,'Thickness');assert.equal(g.nx*g.dx,2000);
const full={kind:new Uint8Array(g.nx*g.ny*g.nz),phi:new Float32Array(g.nx*g.ny*g.nz).fill(.2)},want={contact:1050,sw:.25,transition:0,clay:[.05,.3,.7],cutClay:.5,cutPhi:.1,factor:1.25};
{let exact=0;for(let i=0;i<2000;i++)exact+=Math.max(0,Math.min(80,1050-1000-.05*(i+.5)))*1000;const a=P.volumes(g,full,want);console.log('Rock above the contact',a.rock.toExponential(4),'exact',exact.toExponential(4));near(a.rock,exact,.004*exact,'Rock');near(a.zone,80*2000*1000,.003*a.zone,'Zone');near(a.pore,.2*a.rock,1e-4*a.rock,'Pores');near(a.place,a.rock*.2*.75/1.25,1e-4*a.rock,'Oil in place');
 assert.equal(P.volumes(g,{...full,kind:full.kind.map(()=>2)},want).net,0);near(P.volumes(g,full,{...want,contact:1040}).rock,P.volumes(g,full,want,P.shift({contact:0,top:10,phi:0,sw:0,factor:0})).rock,1,'A deeper top is a higher contact');
 let e=0;for(let h=.05;h<30;h+=.1)e+=.1*P.saturation(h,.25,40);near(e,.75*(30-40/3*(1-Math.exp(-2.25))),.01,'Transition zone');}
// Uncertainty: a contact alone moves the volume as it should, percentiles are exact for a known list, and a chosen model can be rebuilt.
{const o={...rocks,...want},u={contact:10,pattern:false},rows=P.chances(g,o,u,0,400),m=P.build(g,o);let inside=0;for(const r of rows){inside+=Math.abs(r.contact)<10;near(r.place,P.volumes(g,m,{...o,contact:o.contact+r.contact}).place,1,'Contact');}near(inside/400,.8,.06,'± covers 80%');
 const list=Array.from({length:101},(_,i)=>i);near(P.chance(list,.9),10,1e-9,"P90");near(P.chance(list,.5),50,1e-9,"P50");near(P.chance(list,.1),90,1e-9,"P10");
 const w={contact:8,top:6,share:.1,phi:.02,sw:.05,factor:.05,pattern:true},r=P.chances(g,o,w,5,8);assert.deepEqual(P.chances(g,o,w,6,7)[0],r[1],'Each model stands alone, so workers can share a run');const again=P.volumes(g,P.build(g,P.moved(o,r[1])),o,P.shift(r[1]));near(again.place,r[1].place,1e-6*again.place,'Rebuilt');
 const t=P.reach(g,o,w);assert.equal(t.length,6);assert(t[0].high-t[0].low>=t[5].high-t[5].low&&t.every(q=>q.low<q.high));near(P.build(g,P.moved(o,{share:.1,seed:3})).kind.filter(k=>!k).length/m.kind.length-m.kind.filter(k=>!k).length/m.kind.length,.1,.05,'Sand share');}

// The model that the seismic sees holds the same rock as the cells, through folds, faults and salt.
{const c={...base,slope:0,geoHistory:JSON.stringify([])},list=[G.create('dome',c,{height:120,rx:500,ry:350}),G.create('fault',c,{x:75,slip:60,dip:60}),G.create('diapir',c,{x:12,y:20,top:700,base:1400})];c.geoHistory=JSON.stringify(list);const h=walk(c,{layer:3,last:3,size:50,layers:10,width:1000}),o={...rocks,...want,contact:960,transition:20},m=P.build(h,o),event=G.create('property',c,{layer:3,last:3,fluid:'Oil',contact:960,transition:20,sw:25,cutPhi:10,cutClay:50,sand:5,silt:30,mud:70});event.data=P.data(h,m);
 const d={...c,geoHistory:JSON.stringify([...list,event])},M=G.model(d),q={};let n=0;for(const [i,k] of h.pieces.cell.entries()){if(i%7)continue;const x=(k%h.nx+.5)*h.dx,y=(Math.floor(k/h.nx)%h.ny+.5)*h.dy,z=(h.pieces.top[i]+h.pieces.base[i])/2;if(h.pieces.base[i]-h.pieces.top[i]<6)continue;G.trace(M,x,y,z,q);near(q.phi,m.phi[k],1e-6,'Cell porosity');near(q.clay,[.05,.3,.7][m.kind[k]],1e-9,'Cell rock');n++;}
 console.log(n,'cells checked in the model');assert(n>500);
 const cut=h.thick.filter(t=>t<20).length;assert(cut>4,'Salt takes cells away');
 // Pore volume of hydrocarbon from the traces against the volumes of the window.
 let held=0;const zs=1;for(let j=0;j<h.ny;j++)for(let i=0;i<h.nx;i++)for(let z=700.5;z<960;z+=zs){G.trace(M,(i+.5)*h.dx,(j+.5)*h.dy,z,q);if(q.phi>=.1&&q.clay<=.5&&q.k===1)held+=zs*h.dx*h.dy*q.phi*P.saturation(960-z,.25,20);}const a=P.volumes(h,m,o).held;near(a,held,.02*held,'Hydrocarbon pore volume');
 // Columns do not lose thin cells.
 const col=G.column(d,40,20);let bad=0,all=0;for(let z=800;z<1100;z+=.5){G.trace(M,40*25,20*25,z,q);if(q.k!==1)continue;all++;bad+=Math.abs(G.material(col,z+100).v-q.v)>.5;}console.log('Samples of a column that differ',bad,'of',all);assert(all>80&&bad/all<.03);
 assert.throws(()=>G.read({...d,geoHistory:JSON.stringify([{...event,data:{...event.data,p:'AAAA'}}])}),/damaged/);}
// A log gives clay, rock type and porosity.
{const n=200,md=Array.from({length:n},(_,i)=>i),sand=i=>i%40<20,l=P.logRock({depth:md,gamma:md.map(i=>sand(i)?25:115),density:md.map(i=>sand(i)?2.65-.25*1.62:2.5),velocity:null});assert.equal(l[5].kind,0);assert.equal(l[25].kind,2);near(l[5].phi,.25,1e-9,'Porosity from density');assert.equal(P.logRock({depth:md,gamma:md.map(()=>50)}),null);
 const s=P.logRock({depth:md,gamma:md.map(i=>sand(i)?25:115),density:null,velocity:md.map(i=>sand(i)?.75**2*5500+.25*1500:3000)});near(s[5].phi,.25,1e-9,'Porosity from velocity');}
console.log('Reservoir model passed');

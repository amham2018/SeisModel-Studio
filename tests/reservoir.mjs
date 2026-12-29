// Flow of two fluids against exact answers, then rock and seismic changes of a simulated reservoir.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=['stratigraphy','geology-history','reservoir'].map(f=>readFileSync(new URL('../src/'+f+'.js',import.meta.url),'utf8')).join('\n');
const [G,R]=new Function('const layerGap=()=>1,depth=(c,k)=>c.layers[k][0];'+src+';return [geologyHistory,studioReservoir]')();
const near=(a,b,t,l)=>assert(Math.abs(a-b)<=t,l+': '+a+' instead of '+b),box=(nx,ny,nz,o={})=>{const N=nx*ny*nz;return {nx,ny,nz,dx:20,dy:20,dz:5,z0:1000,water:0,phi:new Float64Array(N).fill(.25),k:new Float64Array(N).fill(500),...o};};
// Nothing moves without wells: hydrostatic brine, and gas above its contact.
{const r=R.run(box(12,8,10),{case:'Gas production',years:5,times:2,rate:0,produce:[3,3],contact:1025});const a=r.frames[0],b=r.frames.at(-1);let move=0,dp=0;for(let i=0;i<a.S.length;i++){move=Math.max(move,Math.abs(a.S[i]-b.S[i]));dp=Math.max(dp,Math.abs(b.p[i]));}console.log('At rest: saturation changes by',move.toFixed(4)+', pressure by',Math.round(dp),'Pa');assert(move<.03&&dp<3000);}
// Waterflood in one direction: the front of Buckley and Leverett (1942).
{const n=120,L=600,m=box(n,1,1,{dx:L/n,dy:50,dz:10}),rate=20,r=R.run(m,{case:'Waterflood',years:2,times:4,rate,inject:[0,0],produce:[n-1,0],contact:5000,open:false}),f=r.frames[2],muw=R.brine.mu,mun=R.fluids.Oil.mu,frac=s=>{const u=s**2/muw,v=.8*(1-s)**2/mun;return u/(u+v)};
 let best=0,shock=0;for(let s=.01;s<1;s+=.001){const v=frac(s)/s;if(v>best){best=v;shock=s;}}const x=rate*365.25*f.t*best/(.6*.25*50*10);let at=0;for(let i=0;i<n;i++)if((.8-f.S[i])/.6>shock/2)at=(i+1)*m.dx;console.log('Buckley–Leverett: front at',Math.round(at),'m, exact',Math.round(x),'m');near(at,x,.06*x+m.dx,'Front');
 const l=r.log[2];near(l.stored+l.oil,r.first,.02*r.first,'Oil balance');near(l.oil+l.water,l.injected,.03*l.injected,'Voidage');}
// Pressure of a steady line drive between open ends: Darcy.
{const n=61,m=box(n,1,1,{dx:20,dy:100,dz:10}),rate=30,r=R.run(m,{case:'Waterflood',years:6,times:2,rate,inject:[30,0],produce:[30,0],contact:0,open:true});for(const v of r.frames.at(-1).p)assert(Math.abs(v)<100,'Injection and production in one cell cancel');}
// CO₂ rises, spreads under the roof and is all accounted for.
{const m=box(41,41,10),r=R.run(m,{case:'CO₂ injection',years:3,times:3,rate:300,inject:[20,20],open:true}),f=r.frames.at(-1),l=r.log.at(-1),wide=z=>{let n=0;for(let i=0;i<41*41;i++)n+=f.S[z*1681+i]>.05;return n;};
 let mean=0,sum=0;for(let i=0;i<f.S.length;i++){mean+=f.S[i]*Math.floor(i/1681);sum+=f.S[i];}console.log('CO₂: columns with gas at the roof',wide(0)+', at the base',wide(9)+'. Stored',(100*l.stored/l.injected).toFixed(1)+'%, pressure up',(l.rise/1e6).toFixed(2),'MPa');assert(wide(0)>2*wide(9)&&l.rise>1e4);near(l.stored+l.left,l.injected,.03*l.injected,'CO₂ balance');
 let skew=0;for(let y=0;y<41;y++)for(let x=0;x<41;x++)skew=Math.max(skew,Math.abs(f.S[y*41+x]-f.S[x*41+y]));assert(skew<.02,'Symmetry '+skew);}
// Shale stops the flow.
{const m=box(21,21,8);for(let i=0;i<441;i++){m.phi[3*441+i]=0;m.k[3*441+i]=0;}const f=R.run(m,{case:'CO₂ injection',years:3,times:1,rate:200,inject:[10,10]}).frames.at(-1);for(let i=0;i<4*441;i++)assert(f.S[i]===0);}
// A small closed sand: the well stops at its pressure limit instead of forcing the rate.
{const m=box(21,21,8);for(let i=0;i<m.phi.length;i++){const x=i%21,y=Math.floor(i/21)%21;if(Math.abs(x-10)>2||Math.abs(y-10)>2)m.phi[i]=m.k[i]=0;}const start=R.hydro(1040);
 for(const [kase,own] of [['CO₂ injection',{inject:[10,10]}],['Gas production',{produce:[10,10],contact:1040}],['Waterflood',{inject:[8,8],produce:[12,12],contact:1040}]]){const r=R.run(m,{case:kase,years:10,times:5,rate:3000,...own}),l=r.log.at(-1);console.log('Closed sand,',kase+': pressure',(l.rise/1e6).toFixed(1),'MPa, rates',Math.round(l.qi),Math.round(l.qp),'m³/day');assert(r.top<.75*start&&r.top>1e5,'Pressure '+r.top);assert(kase==='Waterflood'||Math.max(l.qi,l.qp)<100);if(kase==='CO₂ injection')near(l.stored,l.injected,.05*l.injected,'Balance in a closed sand');}}
// The state as an event: brine to CO₂ by Gassmann, pressure on the frame, and nothing outside the reservoir.
{const c={nx:81,ny:41,dx:50,dy:50,water:100,seed:4,vpvs:1.8,dz:5,layers:[[600,2300,2.1,1100],[1200,2800,2.25,1500],[1900,3400,2.4,1900]]},events=[G.create('rivers',c,{top:900,thick:200}),G.create('dome',c,{height:80})],o={events,rocks:'Simulated deposits',perm:1,phi:.25,width:1000},span=R.span(c,o);assert(span[0]>780&&span[1]<1110);
 const m=R.grid(c,{...o,top:span[0],base:span[1]}),t=performance.now(),r=R.run(m,{case:'CO₂ injection',years:10,times:5,rate:1500,inject:[32,20]});console.log('Reservoir of',m.nx,'×',m.ny,'×',m.nz,'cells, 10 years in',((performance.now()-t)/1000).toFixed(1),'s. Pressure up',(r.log.at(-1).rise/1e6).toFixed(1),'MPa, stored',(100*r.log.at(-1).stored/r.log.at(-1).injected).toFixed(0)+'%');near(r.log.at(-1).stored+r.log.at(-1).left,r.log.at(-1).injected,.04*r.log.at(-1).injected,'Balance in a real reservoir');
 const make=(own,data)=>({...c,geoHistory:JSON.stringify([...events,{type:'state',on:true,p:G.create('state',c,own).p,data}])}),plain={...c,geoHistory:JSON.stringify(events)},q={},w={};let X=0,most=0;for(let x=0;x<4000;x+=50){let s=0;for(let z=700;z<1300;z+=7){G.trace(G.model(plain),x,1000,z,q);s+=G.pays(q,o);}if(s>most){most=s;X=x;}}
 const fill=(S,dp)=>R.state(m,{S:new Float32Array(m.phi.length).fill(S),p:new Float32Array(m.phi.length).fill(dp)},Math.max(1,Math.abs(dp)));let n=0;
 const gas=G.model(make({stress:0},fill(.5,0))),patchy=G.model(make({stress:0,mixing:'Patchy'},fill(.5,0))),soft=G.model(make({},fill(0,5e6))),base=G.model(plain),a={},b={};
 for(let z=700;z<1300;z+=7){G.trace(base,X,1000,z,q);G.trace(gas,X,1000,z,w);if(!G.pays(q,o)||z<span[0]||z>=span[1]){assert.equal(q.v,w.v);continue;}n++;
  const mu=q.r*q.s**2/1e6,K=q.r*q.v**2/1e6-4/3*mu,K0=37,phi=q.phi,A=K/(K0-K)-2.6/(phi*(K0-2.6)),dry=A/(1+A)*K0,Kf=1/(.5/2.6+.5/.09),sat=dry+(1-dry/K0)**2/(phi/Kf+(1-phi)/K0-dry/K0**2),rho=q.r+phi*.5*(.65-1.03);near(w.r,rho,1e-6,'Density');near(w.v,1000*Math.sqrt((sat+4/3*mu)/rho),1,'Gassmann');near(w.s,1000*Math.sqrt(mu/rho),1,'Vs');
  G.trace(patchy,X,1000,z,a);G.trace(soft,X,1000,z,b);assert(a.v>w.v&&a.v<q.v&&b.v<q.v&&b.s<q.s&&b.r===q.r);}assert(n>4,'Reservoir samples '+n);
 // Real frames survive the packing, and damaged data are refused.
 const f=r.frames.at(-1),last=G.model(make({},R.state(m,f,r.top)));let seen=0;for(let x=0;x<m.nx;x++)for(let z=0;z<m.nz;z++){const i=(z*m.ny+20)*m.nx+x;if(f.S[i]<.1)continue;G.trace(base,(x+.5)*m.dx,20.5*m.dy,m.z0+(z+.5)*m.dz,q);G.trace(last,(x+.5)*m.dx,20.5*m.dy,m.z0+(z+.5)*m.dz,w);if(G.pays(q,o)){seen++;assert(w.v<q.v);}}assert(seen>5,'CO₂ seen '+seen);
 for(const bad of [{nx:1e9},{s:'<x>'},{dz:0}])assert.throws(()=>G.read(make({},{...fill(.5,0),...bad})),/damaged/);}
console.log('Reservoir checks passed');

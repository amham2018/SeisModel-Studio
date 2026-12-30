// Basins grown through time: volumes, layers, moving salt, the block in space, and the GIF writer.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const get=createRequire(import.meta.url),E=get('../src/earth-models.js'),B=E.basin,block=get('../src/basin-block.js'),C=get('../src/basin-charge.js'),gif=get('../src/gif.js'),P=get('../src/basin-pressure.js');
const end=g=>{let r;while(!(r=g.next()).done);return r.value},near=(a,b,e,t)=>assert(Math.abs(a-b)<=e,t+': '+a+' against '+b);
// What the river and the sea brought is what lies in the basin, whatever was moved or washed away between.
const volume=b=>{const m=new Float64Array(b.nt+1);let v=0;for(let i=0;i<b.nx*b.ny;i++){B.column(b,i,b.nt-1,m);v+=(m[b.nt]-m[0])*b.dx}return v};
for(const [name,recipe] of Object.entries(B.recipes)){
 const b=end(B.grow(recipe.o)),m=new Float64Array(b.nt+1);let least=1/0,most=0;
 for(let i=0;i<b.nx;i+=5){B.column(b,i,b.nt-1,m);for(let k=0;k<b.nt;k++)least=Math.min(least,m[k+1]-m[k]);most=Math.max(most,m[b.nt]-m[0])}
 assert(least>=-1e-3,name+': a layer is never thinner than nothing');assert(most>100,name+' has '+most+' m of sediment');
 if(!recipe.o.salt)near(volume(b)/b.brought,1,.06,name+': volume');
 // The same settings give the same basin, and another variation another one.
 if(name==='shelf'){const again=end(B.grow(recipe.o)),other=end(B.grow({...recipe.o,seed:5}));assert.deepEqual(again.r.at(-1),b.r.at(-1));assert(b.r.at(-1).some((v,i)=>Math.abs(v-other.r.at(-1)[i])>.5))}
}
// More sediment moves the coast out. A rising sea moves it back.
{const coast=o=>end(B.grow({...B.recipes.shelf.o,a1:0,a2:0,...o})).shore.at(-1),a=coast({supply:3}),b=coast({supply:7}),c=coast({supply:3,rise:200});assert(b>a+2000,a+' '+b);assert(c<a-1000,a+' '+c)}
// Salt keeps its volume until it comes to the surface. It gathers in walls, thins below the basins, and slower salt moves less.
{const o={...B.recipes.salt.o,time:3000},sum=a=>a.reduce((s,v)=>s+v,0),run=x=>end(B.grow({...o,...x})),fast=run({}),slow=run({flow:.1}),spread=b=>{const s=b.salts.at(-1),f=b.salts[0];let q=0;for(let i=0;i<s.length;i++)q+=(s[i]-f[i])**2;return Math.sqrt(q/s.length)};
 for(const b of [fast,slow])near(sum(b.salts.at(-1))/sum(b.salts[0]),1,.02,'Salt volume');assert(spread(fast)>2*spread(slow),spread(fast)+' '+spread(slow));
 const whole=end(B.grow(B.recipes.salt.o)),last=whole.salts.at(-1),n=whole.nx;let thick=0,thin=0;for(let i=Math.round(n*.25);i<n*.9;i++){if(last[i]>1.3*o.salt)thick++;if(last[i]<.4*o.salt)thin++}assert(thick>10&&thin>10,thick+' walls, '+thin+' basins');
 // Salt lies between its floor and the oldest layer in the cells too.
 const g=end(B.earth(whole)),S=E.rocks.indexOf('Salt');let salt=0;for(const r of g.rocks)if(r===S)salt++;near(salt*g.dx*g.dz/(sum(last)*whole.dx),1,.05,'Salt in the cells')}
// A rock always has a speed and a density, and water is above the ground.
{const b=end(B.grow({W:24000})),g=end(B.earth(b)),W=E.rocks.indexOf('Water');assert(b.ny>20&&g.ny>20);assert.equal(b.rivers.length,b.nt);for(let i=0;i<g.values.length;i+=7)assert(g.values[i]>=1460&&g.values[i]<7500&&g.vsValues[i]<=g.values[i]/1.4&&g.rhoValues[i]>=1&&g.rhoValues[i]<3.2);
 for(let c=0;c<g.nx*g.ny;c+=11){let dry=false;for(let j=0;j<g.nz;j++){const wet=g.rocks[c*g.nz+j]===W;assert(!(wet&&dry),'No water below rock');if(!wet)dry=true}}
 // The block: opaque ground, cut faces, clear corners, and the same picture twice.
 const tones=E.rocks.map((_,i)=>[40+i*5%200,90,200-i*4%180]),span={top:120,base:-1900},o={w:420,h:240,az:30,tilt:28,tones,span},p=block.draw(B,b,150,o),q=block.draw(B,b,150,o);assert.deepEqual(p.px,q.px);let solid=0;for(let i=3;i<p.px.length;i+=4)if(p.px[i]===255)solid++;assert(solid>.3*420*240&&solid<.9*420*240,String(solid));assert.equal(p.px[3],0,'The corner is clear');
 const turned=block.draw(B,b,150,{...o,az:150}),cut=block.draw(B,b,150,{...o,cut:.5});assert(turned.px.some((v,i)=>v!==p.px[i]));near(cut.Y1-cut.Y0,b.o.W*.53,1,'Half is cut away');
 // The seismic of the last moment: flat rock gives nothing, a boundary gives its sign.
 const n=200,k=E.rocks,rock=new Uint8Array(n).fill(k.indexOf('Shale')),layer=new Int16Array(n).fill(-3),out=new Float32Array(n);for(let j=100;j<n;j++)rock[j]=k.indexOf('Basement');B.echo(b,rock,layer,5,n,30,out);assert(out[100]>.1&&out[99]>.1,'A harder rock below is positive');let far=0;for(let j=20;j<60;j++)far=Math.max(far,Math.abs(out[j]));assert(far<.02*out[100]);}
// Maturity: rock that warms by 3 °C in a million years begins to give oil near 100 °C and is past oil near 160 °C. Slower heating needs less heat.
{const at=(speed,want)=>{const left=new Float64Array(20).fill(1);let was=0;for(let T=10;T<240;T++){C.ripen(left,T,1000/speed);const v=C.ro(left);assert(v>=was);was=v;if(v>=want)return T}};const a=at(3,.55),b=at(3,1.2);assert(a>90&&a<110,String(a));assert(b>150&&b<175,String(b));assert(at(1,1)<at(10,1)-10);near(C.ro(new Float64Array(20).fill(1)),Math.exp(-1.6),1e-9,'Fresh rock');}
// Oil and gas: nothing is lost from the books, more heat gives more, and pools lie in sand with the gas on top.
{const {o,charge}=B.recipes.oil,b=end(B.grow(o)),g=end(B.earth(b)),run=x=>{const q=end(C.cook(b,{...charge,...x}));return {q,c:end(C.charge(q,g))}},{q,c}=run({}),cold=run({flow:25}).c,S=E.rocks.indexOf('Sand');
 near((c.trapped+c.lost+c.trail)/c.made,1,.02,'Volume of oil and gas');assert(c.trapped>.2*c.made);assert(cold.made<.05*c.made,'A cool basin gives little');assert.equal(c.pools.length>5,true);
 for(let i=0;i<g.nx;i++){let was=0;for(let j=0;j<g.nz;j++){const k=i*g.nz+j,f=c.full[k];if(f)assert(![E.rocks.indexOf('Shale'),E.rocks.indexOf('Salt')].includes(g.rocks[k]))}}
 const big=c.pools.find(p=>p.gas>.2&&p.gas<.8&&p.cells>20);assert(big);const f=C.fill(g,c.full);let gas=0,oil=0;for(let k=0;k<f.rocks.length;k++){if(f.rocks[k]!==g.rocks[k]){assert.equal(g.rocks[k],S);if(E.rocks[f.rocks[k]]==='Gas sand'){gas++;assert(f.values[k]*f.rhoValues[k]<g.values[k]*g.rhoValues[k],'Gas makes sand softer')}else oil++}}assert(gas>30&&oil>30,gas+' '+oil);
 for(const h of q.hist)for(let k=q.src+1;k<h.ro.length;k++)assert(h.ro[k]>=h.ro[k-1]-1e-6,'Maturity never goes back')}
// Oil and gas through time: the books balance at every moment, and nothing comes back that has escaped.
{const {o,charge}=B.recipes.oil;for(const W of [0,20000]){const b=end(B.grow({...o,W})),q=end(C.cook(b,charge)),g=W?null:end(B.earth(b)),h=end(C.history(q,{count:14,final:g})),end0=h.frames.at(-1),today=g&&end(C.charge(q,g));let was=null;
 for(const f of h.frames){assert(Math.abs(f.trapped+f.lost+f.trail-f.made)<=.01*end0.made,'Books at step '+f.to);if(was){assert(f.made>=was.made&&f.lost>=was.lost-1e-3*end0.made&&f.trail>=was.trail-1e-2*end0.made)}was=f}
 assert.equal(end0.to,b.nt-1);assert(end0.trapped>.2*end0.made&&end0.trapped<end0.made);if(g){assert.equal(end0.g,g);near(end0.made,today.made,.01,'The same source')}}}
// The chance of oil: values stay in their range, the same seed gives the same cases, no source rock means nothing, and more carbon helps.
{const {o,charge}=B.recipes.oil,b=end(B.grow(o)),spread={toc:.5,seal:.3},run=x=>end(C.chances(b,charge,{cases:10,spread,...x})),q=run({}),again=run({}),half=run({source:.5});assert.deepEqual(q.rows.map(r=>r.trapped),again.rows.map(r=>r.trapped));assert.equal(q.rows.length,10);
 for(const r of q.rows){assert(r.toc>=charge.toc*.5-1e-9&&r.toc<=charge.toc*1.5+1e-9&&r.flow===C.defaults.flow);assert(r.trapped>0&&r.trapped<r.made)}assert.equal(half.rows.filter(r=>r.trapped===0).length,5);assert.equal(half.rows.length,10);
 const m=C.matters(q,spread);assert.equal(m[0].name,'Organic carbon');assert(m[0].r>.7);let most=0;for(let i=0;i<q.oil.length;i++)most=Math.max(most,q.oil[i]+q.gas[i]);assert(most<=10&&most>3)}
// A GIF has its header, size, pictures and end, and its table holds the colours that were drawn.
{const w=40,h=30,frame=k=>{const d=new Uint8ClampedArray(4*w*h);for(let i=0;i<w*h;i++)d.set(i%w<k*4?[200,30,20,255]:[20,60,180,255],4*i);return d},parts=await gif.make({w,h,count:5,delay:8,get:frame,tell:async()=>true}),all=Buffer.concat(parts.map(p=>Buffer.from(p)));
 assert.equal(all.toString('latin1',0,6),'GIF89a');assert.equal(all.readUInt16LE(6),w);assert.equal(all.readUInt16LE(8),h);assert.equal(all.at(-1),0x3b);let count=0;for(let i=0;i<all.length-3;i++)if(all[i]===0x21&&all[i+1]===0xf9&&all[i+2]===4)count++;assert.equal(count,5);assert(all.includes(Buffer.from('NETSCAPE2.0')),'It repeats')}
console.log('Grown basins, moving salt, block and GIF passed');
// Pressure. One layer of clay that drains at its top follows the series of Terzaghi.
{const n=80,u=new Float64Array(n).fill(1),cap=new Float64Array(n).fill(1/n),g=new Float64Array(n).fill(n),c=new Float64Array(n),d=new Float64Array(n),dt=.0005;for(let t=0;t<400;t++)P.line(n,cap.map(v=>v/dt),g,u,c,d,2*n);
 for(const j of [2,30,70]){const z=1-(j+.5)/n;let v=0;for(let k=0;k<60;k++){const M=Math.PI*(2*k+1)/2;v+=2/M*Math.sin(M*z)*Math.exp(-M*M*.2)}near(u[j],v,.004,'Consolidation')}}
// Water that can leave is at normal pressure. Tighter mud holds more, never more than the load, and the rock gets slower where the pressure is.
{const b=end(B.grow({...B.recipes.rapid.o,steps:110})),run=tight=>end(P.solve(b,{tight})),easy=run(1e-4),one=run(1),hard=run(30),a=P.peak(easy),q=P.peak(one),z=P.peak(hard);assert(a.lam<.03,'Loose mud: '+a.lam);assert(q.lam>.25&&z.lam>q.lam,q.lam+' '+z.lam);for(let i=0;i<hard.u.length;i++)assert(hard.u[i]>=0&&hard.u[i]<=.951*hard.load[i]+1e-4);
 const w=P.well(one,q.x);let deep=0;for(const r of w.rows){assert(r.pore>=r.normal-1e-6&&r.frac>=r.pore&&r.over>=r.frac-1e-6,'Order of the pressures');assert(r.depth>deep);deep=r.depth}assert(w.shoes.length>=1);near(w.shoes.at(-1).to,deep,1,'The deepest pipe');
 const g=end(B.earth(b)),s=end(P.soften(g,one));let slow=0;for(let i=0;i<g.values.length;i++){assert(s.values[i]<=g.values[i]+1e-3&&s.vsValues[i]<=s.values[i]/1.39&&s.rhoValues[i]<=g.rhoValues[i]+1e-4);if(s.values[i]<.93*g.values[i])slow++}assert(slow>500,slow+' slow cells')}

/* Small quakes: travel times, radiation, magnitudes, locating, and the window. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const Q=createRequire(import.meta.url)('../src/small-quakes.js'),nx=161,nz=141,h=20,n=nx*nz,g={nx,nz,h,x0:0,vp:new Float32Array(n).fill(3000),vs:new Float32Array(n).fill(1700),rho:new Float32Array(n).fill(2.4)};
const t=Q.times(g,g.vp,1600,0);for(const [x,z] of [[1600,2500],[300,2000],[3000,900]])assert(Math.abs(Q.at(g,t,x,z)/(Math.hypot(x-1600,z)/3000)-1)<.015,'Time '+x);
// Slip on a vertical plane along the line gives no P along the plane or across it, and most S. A full opening gives P everywhere.
const m=Q.tensor(0,90,0),r=Q.radiate(m,1,0);assert(Math.abs(r.p)<1e-9&&Math.abs(r.s-1)<1e-9);const dip=Q.radiate(Q.tensor(0,45,-90),0,1);assert(Math.abs(Math.abs(Q.radiate(Q.tensor(90,45,-90),0,1).p)-1)<1e-9,'Vertical P of a normal fault');assert(Math.abs(Math.abs(dip.p)-1)<1e-9);assert(Q.radiate(Q.tensor(0,90,0,1),0,1).p>0);
assert(Math.abs(Q.moment(0)/10**9.1-1)<1e-9);const o={q:80,top:500,drop:1},sensor=(x,z,noise=1e-8)=>({x,z,noise,tp:Q.times(g,g.vp,x,z),ts:Q.times(g,g.vs,x,z)}),st=Array.from({length:12},(_,i)=>sensor(2000,1300+40*i));
const a=Q.heard(g,st[0],{x:1500,z:1500,m:-2},o),b=Q.heard(g,st[0],{x:1500,z:1500,m:-1},o);assert(b.s.a>5*a.s.a&&b.s.f<a.s.f,'A larger event is stronger and lower');
const small=Q.smallest(g,st,1500,1500,o,6);assert(small<-1.5&&Q.smallest(g,st,500,1500,o,6)>small+.3);assert(Math.abs(Q.loud(Q.listen(g,st,{x:1500,z:1500,m:small},o)).all-6)<.05);
const rand=Q.stream(3),tables=st.map(s=>({p:s.tp,s:s.ts}));let miss=0;for(const e of [{x:1500,z:1500},{x:1420,z:1650},{x:1700,z:1400}]){const q=Q.locate(g,tables,Q.picks(Q.listen(g,st,{...e,m:-1},o),rand),{side:{x:2000,right:false}});miss=Math.max(miss,Math.hypot(q.x-e.x,q.z-e.z))}assert(miss<8,'Placed within '+miss);
const ev=Q.events({seed:2,stages:3,x:1500,z:1500,space:100,long:100,high:50,count:800,b:1.4,least:-3,most:2,hours:2,strike:0,dip:90,rake:0,open:0}),sl=Q.slope(ev.map(e=>e.m),-3);assert(Math.abs(sl.b-1.4)<.1,'b '+sl.b);assert(ev.every((e,i)=>!i||e.t>=ev[i-1].t||e.stage!==ev[i-1].stage));
const html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1600,height:950}}),errors=[];p.setDefaultTimeout(90000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);
 await p.evaluate(()=>studioQuakes.open());await p.waitForFunction(()=>studioQuakes.list.length>0);
 const set=async(id,v)=>{const old=await p.evaluate(()=>{window.before=studioQuakes.list;return true});await p.evaluate(([id,v])=>{const n=document.getElementById(id);if(n.type==='checkbox')n.checked=v;else n.value=v;n.dispatchEvent(new Event('change',{bubbles:true}))},[id,v]);await p.waitForFunction(()=>studioQuakes.list!==before||/skBad/.test(quakeWindowStatus.className));return p.evaluate(()=>studioQuakes.stats())};
 await set('qkFlat',false);const exact=await set('qkWrong',0),wrong=await set('qkWrong',10),shots=await set('qkShot',true);console.log({exact,wrong,shots});assert(exact.found>20&&exact.off<15);assert(wrong.off>2*exact.off);assert(shots.off<wrong.off);
 for(const c of ['wake','co2','heat']){const s=await set('qkCase',c);assert(s.found>5,c+' '+s.found)}for(const a of ['ground','shallow','both','fibre','wells'])assert((await set('qkArray',a)).all>0,a+await p.textContent('#quakeWindowStatus'));
 for(const t of ['record','growth','hear'])await p.click('#quakeWindow [data-tab='+t+']');await p.waitForTimeout(500);await p.click('#qkWaves');assert(await p.evaluate(()=>boreholeWindow.open&&bhKind.value==='slip'));await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
 // The assistant runs the window and answers.
 const ask=async q=>{const n=await p.evaluate(()=>studioAssistant.log.length);await p.evaluate(q=>studioAssistant.ask(q),q);return p.evaluate(n=>studioAssistant.log.slice(n),n)};assert.match(await ask('Can a surface array hear magnitude -3?'),/No\. In the middle/);assert.match(await ask('Record small quakes with a listening well'),/of \d+ events/);assert.match(await ask('Find a buried valley from first arrivals'),/Buried valley\..*first arrivals of/);assert.match(await ask('What is a b-value?'),/Small quakes/);assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Small quakes passed');

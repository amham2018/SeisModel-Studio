/* Survey for a target: rays, offsets and dips against exact answers, and shots that only take the earth around them. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const S=createRequire(import.meta.url)('../src/survey-plan.js'),near=(a,b,e)=>assert(Math.abs(a-b)<=e,a+' and '+b),rad=Math.PI/180;
const grid=(f,nx=201,nz=400,dx=25,dz=10)=>{const g={nx,nz,dx,dz,vp:new Float32Array(nx*nz),rho:new Float32Array(nx*nz).fill(2.2),rock:new Uint8Array(nx*nz).fill(1)};for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)g.vp[i*nz+j]=f(i*dx,j*dz+5);return g};
for(const a of [0,10,20,35,50])near(S.steepest(grid((x,z)=>2000+300*(((Math.floor((z-x*Math.tan(a*rad))/150)%2)+2)%2)),2500,2000),a,2.5);
const even=grid(()=>2500),c=S.column(even,2500,2000),r=S.ray(c,30);near(r.half,2000*Math.tan(30*rad),.01);near(r.time,2*2000/2500/Math.cos(30*rad),1e-4);near(S.angleOf(c,2*r.half),30,1e-3);
const o={x:2500,z:2000,thin:20,angle:30,dip:0,width:1000,q:1000,fold:60},d=S.design(even,o);near(d.peak,2500/80,.01);near(d.tuned,20,.01);near(d.offset,2309.4,.5);assert(d.group/2<=d.bin&&d.record>c.t0);
assert(S.design(even,{...o,q:30,thin:5}).lost);assert.throws(()=>S.design(even,{...o,z:9e3}),/deep/);{const q=S.design(grid((x,z)=>z<1000?6000:2000),{...o,angle:40});near(q.o.angle,.97*Math.asin(2000/6000)/rad,.1)}
const html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1500,height:900}}),errors=[];p.setDefaultTimeout(90000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);const calm=()=>p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);await calm();
 if(process.env.TELL)console.log('start'); await p.evaluate(async()=>{await studioAssistant.ask('Salt dome in 400 m of water')});await calm();
 // The same record from the whole model and from pieces of it
 await p.evaluate(()=>studioWaveLab.open());const set=o=>p.evaluate(o=>{for(const [k,v] of Object.entries(o)){const n=$(k);if(n.type==='checkbox')n.checked=v;else n.value=v;for(const t of ['input','change'])n.dispatchEvent(new Event(t,{bubbles:true}))}},o),go=async()=>{await p.evaluate(()=>waveRun.click());await p.waitForFunction(()=>!studioWaveLab.busy);assert.match(await p.textContent('#waveStatus'),/Complete/);return p.evaluate(()=>studioWaveLab.records().list.map(l=>Array.from(l.trace(5))))};
 const t0=Date.now(),tell=t=>process.env.TELL&&console.log(t,Date.now()-t0);
 for(const more of [{wavePhysics:'acoustic',waveFreq:8},{wavePhysics:'elastic',waveFreq:3,waveSoft:700,waveShots:1,waveRecord:1}]){await set({waveMode:'shot',waveRecord:1.5,waveSpread:'moving',waveSpreadSide:'behind',waveX:4000,waveStep:3000,waveShots:2,waveChannels:40,waveGroup:25,waveNear:100,waveDevice:'CPU',waveAround:false,...more});const a=await go();await set({waveAround:true,waveReach:2500});assert.match(await p.textContent('#wavePlanText'),/around each shot/);const b=await go();tell(more.wavePhysics);a.forEach((t,k)=>{let d=0,e=0;t.forEach((v,i)=>{d+=(v-b[k][i])**2;e+=v*v});assert(Math.sqrt(d/e)<.01,more.wavePhysics+': '+Math.sqrt(d/e))})}
 tell('film'); assert((await p.evaluate(()=>studioWaveLab.film().x0))>0);await p.evaluate(()=>waveLab.close());
 await p.evaluate(()=>studioTarget.open());await p.waitForFunction(()=>studioTarget.plan);const q=await p.evaluate(()=>{const p=studioTarget.plan;studioTarget.shoot();return {offset:p.offset,shots:waveShots.value,far:+waveFar.value,plan:wavePlanText.textContent,around:waveAround.checked}});assert(q.shots>3&&Math.abs(q.far-q.offset)<1&&q.around&&/around each shot/.test(q.plan),JSON.stringify(q));
 tell('make'); await p.evaluate(()=>{waveLab.close();return studioTarget.make({x:4000,z:1800,thin:30})});await p.evaluate(()=>studioTarget.line());assert(await p.evaluate(()=>+plMax.value>500&&+plTo.value>+plFrom.value));await p.evaluate(()=>prestackLine?.close?.()).catch(()=>{});
 tell('ask'); await p.evaluate(async()=>{studioAssistant.show(true);await studioAssistant.ask('Design a survey for a 25 m sand at 4 km, 2000 m deep')});assert.deepEqual(await p.evaluate(()=>[studioTarget.plan.o.x,studioTarget.plan.o.z,studioTarget.plan.o.thin]),[4000,2000,25]);assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Survey for a target passed');

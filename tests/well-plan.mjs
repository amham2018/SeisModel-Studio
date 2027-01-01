/* Plan a well: paths against exact arcs, pressures against exact columns, pipe, steering, and the window. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const r=createRequire(import.meta.url),x=r('../src/earth-models.js'),E=x.earthModels||x,M=r('../src/well-plan.js')(E,r('../src/electric.js')),R=E.rocks,G=9.81e-3,near=(a,b,t,s='')=>assert(Math.abs(a-b)<=t,s+' '+a+' against '+b);
// A quarter of a circle: 3° per 30 m is a radius of 572.96 m, and the measured length is the arc.
const radius=572.958,q=M.path({x:0,target:{x:radius,z:1000+radius},kick:1000,build:3,arrive:90}),end=M.place(q.rows,0).at(-1);near(end.x,radius,.5);near(end.z,1000+radius,.5);near(end.md,1000+900,1);near(end.inc,90,1e-6);
for(const arrive of [null,0,45,90])for(const dx of [-2500,-900,1400]){const o={x:4000,target:{x:4000+dx,z:3000},kick:900,build:3,arrive},p=M.path(o),e=M.place(p.rows,o.x).at(-1);near(e.x,4000+dx,1.5,'x');near(e.z,3000,1.5,'z');if(arrive!==null)near(e.inc,arrive,1e-6);for(let k=1;k<p.rows.length;k++)assert(Math.abs(p.rows[k][1]-p.rows[k-1][1])<=3*(p.rows[k][0]-p.rows[k-1][0])/30+1e-6,'Turns too fast')}
assert.throws(()=>M.path({x:0,target:{x:3000,z:1200},kick:1000,build:2,arrive:0}),/cannot turn/);
// Pressures: 500 m of water, uniform rock, a gas column of 100 m.
const nx=161,nz=300,g={nx,nz,dx:50,dz:10,vp:new Float32Array(nx*nz).fill(2500),vs:new Float32Array(nx*nz).fill(1200),rho:new Float32Array(nx*nz).fill(2.2),rock:new Uint8Array(nx*nz).fill(R.indexOf('Sand'))};for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const k=i*nz+j;if(j<50){g.rock[k]=0;g.vp[k]=1500;g.rho[k]=1.03}else if(j>=180&&j<190&&i>40&&i<130)g.rock[k]=R.indexOf('Gas sand')}
const p=M.pressure(g,{kind:'normal'}),at=(i,j)=>i*nz+j;near(p.normal[at(5,199)],1.03*G*1995,1e-3);near(p.over[at(5,199)],1.03*G*500+2.2*G*1500,2e-2);near(p.pore[at(80,180)]-p.normal[at(80,180)],(1.03-.22)*G*95,1e-3,'Gas column');near(p.pore[at(80,200)],p.normal[at(80,200)],1e-6);assert(p.frac[at(80,200)]>p.pore[at(80,200)]&&p.frac[at(80,200)]<p.over[at(80,200)]);
// Each string holds the water and does not break the rock above its shoe.
const plan=M.plan(g,{x:4000,target:{x:4000,z:2800},build:3,arrive:null,kind:'own',from:800,to:1.75,margin:.05,wrong:2});assert(plan.pipe.length>=3);for(const c of plan.pipe)if(!c.surface&&!c.tight)for(const s of plan.samples)if(s.md>c.from+20&&s.md<c.to){assert(s.pore/(s.zc*G)<=c.mud-.049,'Water enters');assert(s.frac/(s.zc*G)>=c.mud,'Rock breaks')}near(plan.hit.off,.02*2300,.3);near(plan.hit.twt,2000*(500/1500+2300/2500),3);assert(plan.danger.some(d=>/Gas above/.test(d.text))&&plan.danger.some(d=>/rises above normal/.test(d.text)));
// A horizontal well stays in its bed and ends where the bed ends.
const o={x:2400,target:{x:3600,z:1850},build:4,arrive:90,kick:700,kind:'normal'},flat=M.plan(g,{...o,follow:1500}),long=M.plan(g,{...o,follow:6000});assert(!flat.stopped&&flat.inPay>1480);assert(long.stopped);assert(flat.samples.filter(s=>s.md>flat.hit.md+30).every(s=>R[s.rock]==='Gas sand'));near(M.best(g).height,100,1);
const html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1600,height:950}}),errors=[];p.setDefaultTimeout(40000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);const calm=()=>p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);await calm();const say=t=>p.evaluate(async t=>{studioAssistant.show(true);await studioAssistant.ask(t);return document.querySelector('#asLog .asSay:last-child').textContent},t);
 await say('Salt dome in 400 m of water');await calm();await say('Add an oil sand 80 m thick and 3 km wide at 3 km, 1700 m deep');await p.waitForFunction(()=>D?.c.importGrid&&!busy&&!liveDirty);assert.match(await say('Where should I drill?'),/thickest oil sand on this line is at .* km.*Target at .* of oil sand/);
 await p.evaluate(()=>{studioAssistant.show(false);studioWellPlan.open()});await p.waitForFunction(()=>studioWellPlan.plan&&wqNote.textContent);const a=await p.evaluate(()=>{const p=studioWellPlan.plan;return [p.td,p.hit.x,p.inPay]});assert(a[2]>40);
 // Move the target by hand.
 const box=await p.locator('#wqSection').boundingBox();await p.mouse.move(box.x+box.width*.3,box.y+box.height*.3);await p.mouse.down();await p.mouse.move(box.x+box.width*.35,box.y+box.height*.45,{steps:4});await p.mouse.up();const b=await p.evaluate(()=>[studioWellPlan.plan?.hit.x,wqX.value,studioWellPlan.error]);assert(!b[2],b[2]);assert(Math.abs(b[0]-a[1])>50);
 for(const t of ['mud','list','way']){await p.evaluate(t=>studioWellPlan.pick(t),t);await p.waitForTimeout(150)}for(const k of ['velocity','seismic','mud','impedance','rocks'])await p.selectOption('#wqShow',k);assert((await p.locator('#wqList tbody tr').count())>3);
 await p.click('#wqAdd');const w=await p.evaluate(()=>{const w=studioWells.list.at(-1),c=studioWells.curves(w),e=studioWells.spot(w,studioWellPlan.plan.hit.md);return {tops:w.tops.length,shots:w.shots.length,gamma:!!c.gamma,x:e.u,z:e.z,hit:studioWellPlan.plan.hit}});assert(w.tops>3&&w.shots>10&&w.gamma);near(w.x,w.hit.x,3);near(w.z,w.hit.z,3);
 await p.click('#wqBore');await p.waitForFunction(()=>boreholeWindow.open&&bhWell.value);assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Well plan passed');

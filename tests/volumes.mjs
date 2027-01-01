/* Volumes and risk: shape of a trap, the numbers of a known box, spreads, chances, and the window. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const E=createRequire(import.meta.url)('../src/earth-models.js'),V=createRequire(import.meta.url)('../src/volumes.js')(E),R=E.rocks,near=(a,b,e,s='')=>assert(Math.abs(a-b)<=e,s+' '+a+' and '+b);
// An arch: crest at cell 20, water sand below the contact, spill where the flank turns up again.
const nx=61,nz=80,g={nx,ny:1,nz,dx:100,dy:1,dz:10,rocks:new Uint8Array(nx*nz).fill(R.indexOf('Shale'))},top=i=>{const u=Math.abs(i-30);return u<=20?20+u:60-u};
for(let i=0;i<nx;i++)for(let j=top(i);j<top(i)+4;j++)g.rocks[i*nz+j]=R.indexOf(j<30?'Oil sand':'Sand');
const s=V.shape(g,{rock:R.indexOf('Oil sand'),row:0,x:3000,z:225});assert.equal(s.top,200);assert.equal(s.contact,300);assert.equal(s.spillAt,400);assert.equal(s.cells,g.rocks.reduce((n,r)=>n+(R[r]==='Oil sand'),0));near(V.above(s,300,10),s.cells,0);assert(V.above(s,400,10)>s.cells);near(V.above(s,205,10),.5*V.above(s,210,10),1e-9);
// With fixed guesses the answer is the product.
const fix={contact:[300,300],net:[.8,.8],phi:[.25,.25],hold:[.7,.7],factor:[1.25,1.25],take:[.4,.4],width:[1000,1000]},r=V.run(s,10,fix,'oil'),all=s.cells*100*10*1000*.8*.25*.7/1.25;for(const k of ['p90','p50','p10','mean'])near(r.place[k]/all,1,1e-9);near(r.take.p50/all,.4,1e-9);near(V.run(s,10,{...fix,factor:[600,600]},'co2').place.p50,all*1.25*600/1000,1e-3);
// One guess varies: P90 and P10 are the guesses themselves.
const q=V.run(s,10,{...fix,phi:[.2,.3]},'oil',{count:20000}).place;near(q.p90/all,.8,.01);near(q.p10/all,1.2,.01);near(q.p50/all,1,.01);assert(q.p90<q.p50&&q.p50<q.p10);assert.equal(V.run(s,10,{...fix,phi:[.2,.3],net:[.79,.81]},'oil').drive[0][0],'phi');
near(V.after(.4,.5),.4,1e-12);near(V.after(.4,.9),.36/.42,1e-12);near(1/V.gasFactor(2500),235,15);
const both=V.together([.3,.5].map(chance=>({shape:s,options:fix,kind:'oil',chance})),10,{count:20000});near(both.dry,.35,.01);near(both.mean/(.4*all),.8,.02);
// A survey pays when its answer can change the choice: a sure one saves the dry wells.
const w=V.worth({p:.3,f:1,gain:100,well:20,survey:5});near(w.now,10,1e-9);near(w.first,.3*80-5,1e-9);near(w.answer,14,1e-9);assert.equal(w.best,'first');assert.equal(w.dryFirst,0);assert.equal(V.worth({p:.3,f:.5,gain:100,well:20,survey:5}).best,'now');near(V.worth({p:.3,f:.5,gain:100,well:20,survey:5}).answer,0,1e-9);assert.equal(V.worth({p:.1,f:.9,gain:20,well:20,survey:5}).best,'leave');
const html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1600,height:950}}),errors=[];p.setDefaultTimeout(90000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);const calm=()=>p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);await calm();
 await p.evaluate(()=>studioEarthLibrary.build('salt-walls',{shape:'volume',detail:'Quick',section:'convolution'}));await calm();await p.evaluate(()=>studioAssistant.ask('Fill the traps with gas over oil'));await calm();await p.evaluate(()=>studioAssistant.show(false));
 await p.evaluate(()=>studioVolumes.open());await p.waitForFunction(()=>studioVolumes.run);const a=await p.evaluate(()=>({p50:studioVolumes.run.take.p50,kind:studioVolumes.run.kind}));assert(a.p50>0);
 await p.fill('#vrTake0','10');await p.fill('#vrTake1','10');await p.dispatchEvent('#vrTake1','change');assert(await p.evaluate(v=>studioVolumes.run.take.p50<v,a.p50));await p.fill('#vrTake0','20');await p.dispatchEvent('#vrTake0','change');assert.match(await p.textContent('#riskWindowStatus'),/low guess is above/);await p.click('#vrReset');
 await p.evaluate(()=>studioVolumes.run.q.chance&&($('vrSeal').value=50));await p.dispatchEvent('#vrSeal','change');near(await p.evaluate(()=>studioVolumes.run.p),.28,1e-9);
 await p.click('#riskWindow [data-tab=all]');await p.waitForFunction(()=>studioVolumes.both);assert(await p.evaluate(()=>studioVolumes.both.mean>0&&studioVolumes.both.n>3));await p.click('#vrTable tbody tr:nth-child(2)');assert.equal(await p.inputValue('#vrWhich'),'1');
 await p.click('#riskWindow [data-tab=worth]');await p.fill('#vrWell','1');await p.dispatchEvent('#vrWell','change');assert.match(await p.textContent('#vrSay'),/^(Shoot first|Drill now|Leave it)/);await p.fill('#vrRight','20');await p.dispatchEvent('#vrRight','change');await p.waitForFunction(()=>/50 to 100/.test(vrSay.textContent));await p.fill('#vrRight','');assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Volumes and risk passed');

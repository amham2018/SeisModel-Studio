// Find the oil: a number gives one basin, the best wells pay what they promise, and a game runs to its end.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const P=createRequire(import.meta.url)('../src/prospect.js'),end=g=>{let r;while(!(r=g.next()).done);return r.value};
for(const n of [20270830,5]){
 const q=end(P.make(n)),again=end(P.make(n));assert.deepEqual(q.full,again.full);assert.deepEqual(q.earth.values,again.earth.values);assert(q.best.money>0&&q.best.wells.length>=1&&q.best.wells.length<=P.rules.wells);
 // Oil lies in rock with pores, below the sea floor, and no pool is counted twice.
 for(let k=0;k<q.full.length;k++)if(q.full[k]){assert(['Sand','Limestone','Reef'].includes(Object.keys(P.R).find(r=>P.R[r]===q.g.rocks[k])));assert(k%q.g.nz>=q.sea[Math.floor(k/q.g.nz)])}
 const had=new Set();let sum=0;for(const w of q.best.wells){const d=P.drill(q,w.i,w.end,had);assert(Math.abs(d.income-d.cost-w.gain)<1e-6*Math.abs(w.gain)+1e-6);d.list.forEach(f=>had.add(f.p));sum+=d.income-d.cost}assert(Math.abs(sum-q.best.money)<1e-6*sum);
 const w=q.best.wells[0],twice=P.drill(q,w.i,w.end,had);assert.equal(twice.income,0,'A pool pays once');
 // Gas and oil stand out in the fluid section.
 const s=P.seismic(q,{kind:'fluid',noise:0,hz:44});let a=0,na=0,b=0,nb=0;for(let i=0;i<q.g.nx;i++)for(let j=q.sea[i]+8;j<q.g.nz-2;j++){const k=i*q.g.nz+j,v=s[k]**2;if(q.full[k]===2){a+=v;na++}else{b+=v;nb++}}if(na>30)assert(a/na>2*b/nb,'fluid '+a/na/(b/nb));
 console.log(n,q.pools.length+' pools, best '+Math.round(q.best.money));
}
const html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch(),errors=[];
try{
 const p=await browser.newPage({viewport:{width:1500,height:900}});p.setDefaultTimeout(90000);p.on('pageerror',e=>errors.push(e.message));await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/?find=5');
 await p.waitForFunction(()=>studioProspect.game?.number===5&&studioProspect.box.open);const have=await p.evaluate(()=>studioProspect.have);
 await p.click('#ps_heat');assert.equal(await p.evaluate(()=>studioProspect.have),have-20);const box=await p.locator('#psMap').boundingBox();await p.mouse.move(box.x+box.width*.7,box.y+box.height*.4);assert(await p.locator('#psGhost').isVisible());await p.mouse.click(box.x+box.width*.7,box.y+box.height*.4);await p.waitForFunction(()=>studioProspect.wells.length===1);
 await p.evaluate(()=>{const w=studioProspect.game.best.wells[0];try{studioProspect.drill(w.i,w.end)}catch{}});await p.click('#psAnswer');assert.match(await p.textContent('#psTale'),/You earned/);assert.match(await p.evaluate(()=>studioProspect.score()),/basin 5: .+ % of the best.+find=5$/);
 assert(await p.evaluate(()=>studioReport.sections().some(s=>s.id==='prospect')));await p.click('#psUse');await p.waitForFunction(()=>D?.c.importGrid?.name==='Basin 5'&&!busy);assert.deepEqual(errors,[]);
}finally{await browser.close()}
console.log('Find the oil passed');

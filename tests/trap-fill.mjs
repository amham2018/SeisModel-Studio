/* Fill the traps: an arch with a known spill point, a sealed lens, the edges, and the way from traps to targets. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const require=createRequire(import.meta.url),E=require('../src/earth-models.js'),T=require('../src/trap-fill.js')(E),R=E.rocks,SAND=R.indexOf('Sand'),near=(a,b,e)=>assert(Math.abs(a-b)<=e,a+' and '+b);
const blank=(nx,ny,nz)=>{const n=nx*ny*nz,g={nx,ny,nz,dx:50,dy:50,dz:10,rocks:new Uint8Array(n).fill(R.indexOf('Shale')),values:new Float32Array(n).fill(2600),vsValues:new Float32Array(n).fill(1100),rhoValues:new Float32Array(n).fill(2.3)};for(let c=0;c<nx*ny;c++)for(let j=0;j<5;j++)g.rocks[c*nz+j]=0;return g};
// A folded sand, 6 cells thick: crest at 100, lowest saddle on the way out at 120.
const g=blank(101,1,200);
const top=i=>{const u=i-50;return Math.abs(u)<=30?Math.round(100+20*(u/30)**2):Math.round(120-15*(Math.abs(u)-30)/20)};for(let i=0;i<101;i++)for(let j=top(i);j<top(i)+6;j++)g.rocks[i*200+j]=SAND;
const f=T.find(g,{below:100});assert.equal(f.list.length,1);const t=f.list[0];assert.equal(t.top,100);near(t.spill,120,1);near(t.x,50,1);assert(!t.closed);
const full=T.plan(g,{share:1,column:5000,fluid:'Oil'},f);assert.equal(full.traps[0].limited,false);const deepest=Math.max(...[...full.take.keys()].map(k=>k%200));near(deepest,119,1);
const weak=T.plan(g,{share:1,column:60,fluid:'Gas over oil'},f);assert(weak.traps[0].limited&&weak.traps[0].column<=61);const gas=[...weak.take].filter(([,v])=>v).map(([k])=>k%200),oil=[...weak.take].filter(([,v])=>!v).map(([k])=>k%200);assert(Math.max(...gas)<Math.min(...oil)+1&&oil.length,'Gas lies on oil');
assert.equal(T.plan(g,{share:0},f).take.size,0);assert.equal(T.fill(g,{share:1,column:5000,below:100}),full.take.size);assert(g.rocks.includes(R.indexOf('Oil sand')));
// A lens with shale all around is a trap. A flat bed that reaches the edge is not.
const h=blank(61,3,200);for(let y=0;y<3;y++)for(let i=0;i<61;i++)for(let j=150;j<155;j++)h.rocks[(y*61+i)*200+j]=SAND;assert.equal(T.find(h,{below:100}).list.length,0);for(let i=20;i<40;i++)for(let j=80;j<84;j++)h.rocks[(61+i)*200+j]=SAND;const l=T.find(h,{below:100}).list;assert.equal(l.length,1);assert(l[0].closed&&l[0].row===1&&l[0].cells.length===80);
const html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1600,height:950}}),errors=[];p.setDefaultTimeout(90000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);const calm=()=>p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty),ready=()=>p.waitForFunction(()=>studioStudy.many?.of===D&&studioStudy.many.list.length&&studioStudy.many.list.every(q=>q.chance!==undefined));await calm();
 await p.evaluate(()=>studioEarthLibrary.build('rift-blocks',{detail:'Quick',section:'convolution'}));await calm();await p.evaluate(()=>studioTraps.open());await p.waitForFunction(()=>studioTraps.plan?.take.size);const before=await p.evaluate(()=>studioTraps.plan.traps.filter(t=>t.full).length);await p.click('#ftTable tbody tr');assert.equal(Math.abs(await p.evaluate(()=>studioTraps.plan.traps.filter(t=>t.full).length)-before),1);
 const cells=await p.evaluate(()=>studioTraps.plan.take.size+D.c.importGrid.rocks.reduce((n,r)=>n+(earthModels.rocks[r]==='Oil sand'),0));await p.click('#ftStudy');await ready();assert.equal(await p.evaluate(()=>D.c.importGrid.rocks.reduce((n,r)=>n+(earthModels.rocks[r]==='Oil sand'),0)),cells);
 await p.click('#sdTable tbody tr');await p.waitForFunction(()=>studioStudy.run);assert.equal(await p.evaluate(()=>studioStudy.run.b.name),'Oil sand');await p.evaluate(()=>{studyWindow.close();return studioEarthLibrary.build('salt-walls',{shape:'volume',detail:'Quick',section:'convolution'})});await calm();
 await p.evaluate(()=>{studioAssistant.show(true);return studioAssistant.ask('Fill the traps with gas over oil')});await calm();await p.evaluate(()=>{studioAssistant.show(false);studioStudy.every()});await ready();const q=await p.evaluate(()=>studioStudy.many.list.map(q=>[q.name,q.chance?.shown,q.hold]));assert(q.length>3&&q.some(v=>v[0]==='Gas sand')&&q.some(v=>v[0]==='Oil sand')&&q.every(v=>v[1]>=0&&v[1]<=1&&v[2]>0));
 await p.click('#sdTable tbody tr:nth-child(2)');await p.waitForFunction(()=>studioStudy.run);assert(await p.evaluate(()=>num('iy')===studioStudy.many.list[1].row&&studioStudy.run.b.name===studioStudy.many.list[1].name));assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Fill the traps passed');

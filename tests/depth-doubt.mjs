/* How sure is the depth: spill points, draws that agree with the wells, the size of the doubt, the next well, and the window. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const X=createRequire(import.meta.url)('../src/depth-doubt.js'),nx=81,ny=61,g={nx,ny,dx:50,dy:50,z:new Float32Array(nx*ny)},drain=it=>{let r;while(!(r=it.next()).done);return r.value};
// A round dome of 100 m on a slope of 1 in 100: it spills towards the shallow side
for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)g.z[y*nx+x]=2100+.5*x-100*Math.exp(-(((x-40)*50/800)**2+((y-30)*50/800)**2));
const T=X.traps(g,g.z,5);assert.equal(T.list.length,1);const t=T.list[0];let saddle=-1;for(let x=0;x<40;x++)saddle=Math.max(saddle,g.z[30*nx+x]);assert(Math.abs(t.spill-saddle)<2,t.spill+' '+saddle);assert.equal(Math.floor(t.crest/nx),30);
// Two lows in a line: each side of the saddle has its own trap until they join
const l={nx:9,ny:1,dx:1,dy:1,z:Float32Array.from([10,5,8,3,10,12,4,12,9])},two=X.traps(l,l.z,1).list.map(q=>[q.top,q.spill]);assert.deepEqual(two,[[3,10],[4,12]]);
const o={error:.02,range:2000,tie:2,pick:0,bed:100,least:10,thick:40,draws:400,seed:3},k=(x,y)=>y*nx+x,well={x:2000,y:1500,z:g.z[k(40,30)]},free=drain(X.run(g,[],o)),tied=drain(X.run(g,[well],o));
assert(Math.abs(free.sd[k(5,5)]/(.02*(g.z[k(5,5)]-100))-1)<.1,'Doubt far from wells');assert(tied.sd[k(40,30)]<4&&tied.sd[k(5,5)]>.8*free.sd[k(5,5)]);
const want=Math.sqrt(1-X.like(500,2000)**2)*.02*(g.z[k(50,30)]-100);assert(Math.abs(tied.sd[k(50,30)]/want-1)<.15,tied.sd[k(50,30)]+' '+want);
const calm=drain(X.run(g,[],{...o,error:.0005}));assert(calm.chance===1&&calm.hit>.95);const wild=drain(X.run(g,[],{...o,error:.06,range:900}));assert(wild.hit<calm.hit);assert(X.part(calm.list.map(q=>q.volume),.5)>0);
const n=X.nextWell(g,[],o,free.inside);assert(Math.hypot(n.x-2000,n.y-1500)<700&&n.then<n.now);
const html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1600,height:950}}),errors=[];p.setDefaultTimeout(90000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);const calm=()=>p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);await calm();
 await p.evaluate(()=>studioDoubt.open());await p.waitForFunction(()=>studioDoubt.run&&doubtWindowStatus.textContent==='');assert.match(await p.textContent('#ddCards'),/It is a trap in/);
 for(const k of ['cut','much','next','map'])await p.click('#doubtWindow [data-tab='+k+']');await p.click('#ddPut');await p.waitForFunction(()=>studioDoubt.wells.length===1&&/1 well ties/.test(ddWells.textContent)&&doubtWindowStatus.textContent==='');
 await p.evaluate(()=>{doubtWindow.close();return studioEarthLibrary.build('co2-store',{shape:'volume',detail:'Quick',section:'convolution'})});await calm();await p.evaluate(()=>studioDoubt.open());await p.waitForFunction(()=>studioDoubt.surface?.ny>1&&studioDoubt.run&&doubtWindowStatus.textContent==='');
 for(const [id,name] of [['ddCsv',/possible-depths/],['ddGrid',/depth-doubt/]]){const [d]=await Promise.all([p.waitForEvent('download'),p.click('#'+id)]);assert.match(d.suggestedFilename(),name)}
 await p.evaluate(()=>doubtWindow.close());await p.evaluate(()=>studioAssistant.ask('How sure is the depth of this trap?'));await p.waitForFunction(()=>/is a trap in \d+ % of the draws/.test(document.body.textContent));
 assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Depth doubt passed');

// Analogue models with truncated beds: geometry, every engine, projects and sampling.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE});
try{
 const p=await browser.newPage({viewport:{width:1366,height:850}}),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(60000);
 const html=await readFile(new URL('../index.html',import.meta.url));
 await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());
 await p.goto('http://localhost/');await p.evaluate(()=>window.studioShell?.parameters(true));
 const idle=()=>p.waitForFunction(()=>D&&!busy&&!liveDirty);await idle();
 const set=v=>p.evaluate(v=>{for(const [k,x] of Object.entries(v)){$(k).value=x;$(k).dispatchEvent(new Event('change',{bubbles:true}));}},v);

 // Geometry and properties in 2D and 3D.
 const list=await p.evaluate(()=>Object.keys(analogueModels).map(name=>{
  const q=earthPresets[name],out={name,listed:[...$('structure').options].some(o=>o.value===name),pinched:0,bad:[]};
  for(const ny of [1,21]){
   const c={...config(),structure:name,layers:q[5].map(a=>a.slice()),water:q[2],relief:q[3],fault:q[4],nx:181,ny,dim:ny>1?'3D':'2D',dx:50,dy:200,customBodies:[],customFaults:[],geoMode:'seismic'};
   for(let y=0;y<ny;y+=4)for(let x=0;x<c.nx;x++){
    const col=earthColumn(c,x,y),b=col.bounds,e=eventList(c,x,y);
    if(b[0]!==c.water)out.bad.push('surface');
    if(b.some((z,i)=>!Number.isFinite(z)||i&&z<b[i-1]))out.bad.push('order');
    out.pinched+=b.some((z,i)=>i>1&&z-b[i-1]<1e-9)?1:0;
    // Each event joins the beds that are really in contact.
    for(const [t,rc,z] of e){const [v1,r1]=earthMaterial(c,col,z-1e-4),[v2,r2]=earthMaterial(c,col,z+1e-4);if(!(t>0)||Math.abs(rc-(v2*r2-v1*r1)/(v2*r2+v1*r1))>1e-9&&!b.some((q,i)=>i&&Math.abs(q-z)<1e-3&&q!==z))out.bad.push('event');}
    if(e.some((q,i)=>i&&!(q[0]>e[i-1][0])))out.bad.push('time');
   }
  }
  for(const [,vp,rho,vs] of q[5])if(!(vp>=1400&&vp<=8500&&rho>1&&rho<3.5&&vs>0&&vs<.866*vp))out.bad.push('property');
  out.bad=[...new Set(out.bad)];return out;
 }));
 assert.equal(list.length,18);assert(list.every(m=>m.listed&&!m.bad.length),JSON.stringify(list.filter(m=>m.bad.length||!m.listed)));
 for(const name of ['Southern North Sea Zechstein-inspired','Nile Delta-inspired','NW Shelf Australia-inspired','Cuu Long basement high-inspired','Sleipner CO2 plume-inspired','Permafrost and taliks'])assert(list.find(m=>m.name===name).pinched>0,name);
 assert.equal(await p.locator('#structure option').count(),88);

 // Generate every model through the workers. The page and the workers must agree.
 await p.evaluate(()=>{$('liveUpdate').checked=true;});
 for(const {name} of list){
  await set({structure:name});await p.waitForFunction(n=>D&&!busy&&!liveDirty&&D.c.structure===n,name);
  const r=await p.evaluate(()=>{const c=D.c,x=Math.floor(c.nx*.4),a=traceBlock(c,x,x+1);let gap=0,peak=0;for(let i=0;i<c.ns;i++){gap=Math.max(gap,Math.abs(a[i]-D.arr[x*c.ns+i]));peak=Math.max(peak,Math.abs(a[i]));}
   return {gap,peak,finite:D.arr.every(Number.isFinite),last:earthColumn(c,x,0).bounds.at(-1),end:eventList(c,x,0).at(-1)[0],record:c.domain==='Depth'?Infinity:(c.ns-1)*c.dt/1000};});
  assert(r.finite&&r.peak>0,name);assert(r.gap<=1e-6*r.peak,name+' worker '+r.gap);assert(r.end<r.record,name+' ends at '+r.end+' s of '+r.record);
 }

 // Shallow models refine the sampling, and the previous depth step returns.
 await set({structure:'Marmousi-inspired',dz:4});await idle();
 await set({structure:'Offshore wind site-inspired'});await idle();assert.deepEqual(await p.evaluate(()=>['dt','dz','freq','ns'].map(num)),[.25,.5,150,1001]);
 await set({structure:'Oil sands point bars-inspired'});await idle();assert.equal(await p.evaluate(()=>num('dz')),1);
 await set({structure:'Zagros fold belt-inspired'});await idle();assert.deepEqual(await p.evaluate(()=>['dt','dz','freq','ns'].map(num)),[4,4,20,2201]);

 // Edited layers keep the structure, also with another layer count.
 const edit=await p.evaluate(()=>{const q=analogueModels['Southern North Sea Zechstein-inspired'],c={...config(),structure:'Southern North Sea Zechstein-inspired',water:35,relief:900,fault:350,layers:q.layers.map(([z,vp,vs,rho])=>[z,vp,rho,vs])},wall=l=>{const d={...c,layers:l};return [8,Math.round(.745*(c.nx-1))].map(x=>earthColumn(d,x,0).bounds);};
  const a=wall(c.layers),b=wall(c.layers.filter((_,i)=>i!==2)),k=8;return {rise:a[0][k]-a[1][k],fewer:b[0][k-1]-b[1][k-1],n:b[0].length};});
 assert(edit.rise>1000&&edit.fewer>700&&edit.n===12,JSON.stringify(edit));

 // Other engines: rays, first arrivals, converted waves, anisotropy, bodies and faults.
 const small={structure:'Cuu Long basement high-inspired',lx:2400};
 for(const v of [{modelMethod:'ray'},{modelMethod:'eikonal'},{modelMethod:'fmm'},{modelMethod:'dijkstra'},{modelMethod:'convolution',converted:50,elasticMode:'zoeppritz',elasticAngle:10}]){
  await set({...small,...v});await idle();
  const r=await p.evaluate(()=>({text:$('status').textContent,method:D.c.modelMethod,finite:D.arr.every(Number.isFinite),energy:D.arr.some(x=>x)}));
  assert(r.finite&&r.energy&&r.method===v.modelMethod,JSON.stringify([v,r]));
 }
 await set({converted:0,elasticMode:'normal'});
 const extra=await p.evaluate(()=>{
  const q=earthPresets['Barents Sea-inspired'],c={...config(),structure:'Barents Sea-inspired',layers:q[5].map(a=>a.slice()),water:q[2],relief:q[3],fault:q[4]},x=Math.round(.68*(c.nx-1)),ok=e=>e.every(r=>r.every(Number.isFinite));
  const tti={...c,...anisoDefaults,anisoMode:'TTI'},body={...c,geoMode:'body',customBodies:[{x:x*c.dx,y:0,z:900,rx:500,ry:500,rz:100,vp:4500,vs:2500,rho:2.16,shape:'ellipse'}]},drop={...c,customFaults:[{x:0,y:0,strike:0,dip:60,throw:150,width:0}]};
  const col=earthColumn(drop,x,0),top=earthMaterial(drop,col,drop.water+1);
  // A salt dome under the seabed: only one interface joins the cover and the salt, with the salt shear velocity below it.
  const dome=earthColumn(c,x,0),z=dome.bounds[9];
  return {ok:[tti,body,drop].map(v=>ok(eventList(v,x,0))),top,vs:earthShear(c,dome,z+5,4550),water:earthShear(c,dome,c.water-1,1500),first:c.layers[0].slice(1,3)};
 });
 assert.deepEqual(extra.ok,[true,true,true]);assert.deepEqual(extra.top,extra.first);assert.equal(Math.round(extra.vs),2600);assert.equal(extra.water,0);

 // Prestack gathers skip beds that are absent.
 const gather=await p.evaluate(()=>{const q=earthPresets['Zagros fold belt-inspired'],c={...config(),structure:'Zagros fold belt-inspired',layers:q[5].map(a=>a.slice()),water:0,relief:q[3],fault:q[4],nx:181,ny:1,geoMode:'seismic',customBodies:[]},out=[];
  for(let x=0;x<181;x+=6){const a=pre46Column(c,x,0),e=eventList(c,x,0).filter(r=>r[2]>1e-6);out.push([a.length-e.length,Math.max(...a.map((r,i)=>Math.abs(r.z-e[i][2])+Math.abs((r.b.vp*r.b.rho-r.a.vp*r.a.rho)/(r.b.vp*r.b.rho+r.a.vp*r.a.rho)-e[i][1])))]);}return out;});
 assert(gather.every(([n,d])=>n===0&&d<1e-9),JSON.stringify(gather));

 // Projects reproduce the same samples. The offline runner explains what it cannot model.
 await set({modelMethod:'convolution',structure:'Nile Delta-inspired'});await idle();
 const again=await p.evaluate(async()=>{const before=D.arr.slice(),{importGrid,regional,...c}=D.c;await studioApplyProject(JSON.stringify(c));return Array.from(before.subarray(0,20000));});await idle();
 assert.deepEqual(await p.evaluate(()=>[D.c.structure,Array.from(D.arr.subarray(0,20000))]),['Nile Delta-inspired',again]);
 for(const structure of ['Nile Delta-inspired','Inverted rift basin'])assert.match(await p.evaluate(s=>{$('structure').value=s;try{nativeConfigSnapshot();return '';}catch(e){return e.message;}},structure),/requires the browser engine/);
 const dir=await mkdtemp(join(tmpdir(),'analogue-')),native=JSON.parse(await readFile(new URL('../native-example.json',import.meta.url),'utf8'));
 for(const structure of ['Nile Delta-inspired','Inverted rift basin']){await writeFile(join(dir,'c.json'),JSON.stringify({...native,structure}));const r=spawnSync(process.execPath,[fileURLToPath(new URL('../native-engine.mjs',import.meta.url)),join(dir,'c.json'),join(dir,'o.sgy'),'1'],{encoding:'utf8'});assert.notEqual(r.status,0);assert.match(r.stderr,/unsupported here/);}
 assert.deepEqual(errors,[]);
 console.log('Analogue models passed');
}finally{await browser.close();}

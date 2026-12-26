import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
// Minimal big-endian SEG-Y with IBM or IEEE samples.
function segy({ns,step,format=5,measurement=1,traces,value}){
 const stride=240+4*ns,b=new DataView(new ArrayBuffer(3600+traces.length*stride));
 b.setUint16(3216,step);b.setUint16(3220,ns);b.setUint16(3224,format);b.setUint16(3254,measurement);
 traces.forEach((t,k)=>{
  const o=3600+k*stride;
  b.setInt16(o+70,t.scalar??1);b.setInt32(o+180,t.x??0);b.setInt32(o+184,t.y??0);b.setInt32(o+188,t.il??0);b.setInt32(o+192,t.xl??0);b.setUint16(o+114,ns);
  for(let z=0;z<ns;z++){
   const v=value(t,z);
   if(format===5)b.setFloat32(o+240+4*z,v);
   else{let e=64,f=v;while(f>=1){f/=16;e++;}b.setUint32(o+240+4*z,((e<<24)|Math.round(f*2**24))>>>0);}
  }
 });
 return Buffer.from(b.buffer);
}
const browser=await chromium.launch();
try{
 const html=await readFile(new URL('../index.html',import.meta.url));
 const open=async()=>{
  const page=await (await browser.newContext()).newPage();page.setDefaultTimeout(40000);
  page.errors=[];page.on('pageerror',e=>page.errors.push(e.message));
  await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());
  await page.goto('http://localhost/');await page.evaluate(()=>window.studioShell?.parameters(true));await page.waitForFunction(()=>D&&!busy&&!liveDirty);return page;
 };
 const page=await open();
 await page.evaluate(()=>{$('earthGridTab').click();$('rdImport').closest('details').open=true;});
 const load=async(name,buffer)=>{
  await page.evaluate(()=>{$('earthGridStatus').textContent='';});
  await page.locator('#rdImport').setInputFiles([]);await page.locator('#rdImport').setInputFiles({name,mimeType:'application/octet-stream',buffer});
  await page.waitForFunction(()=>$('earthGridStatus').textContent&&!busy&&!liveDirty);
  return page.evaluate(()=>({text:$('earthGridStatus').textContent,grid:researchGrid&&{...researchGrid,values:undefined},first:researchGrid?.values[0],second:researchGrid?.values[researchGrid.nz],last:researchGrid?.values.at(-1),dx:D.c.dx,dy:D.c.dy,dim:D.c.dim,nx:D.c.nx,ny:D.c.ny}));
 };
 // 2D, km/s, IBM float, spacing from scaled coordinates.
 const line=Array.from({length:30},(_,i)=>({x:i*125,scalar:-10,i}));
 let r=await load('line.sgy',segy({ns:60,step:12500,format:1,traces:line,value:(t,z)=>1.5+t.i*.01+z*.02}));
 assert.deepEqual([r.grid.nx,r.grid.ny,r.grid.nz,r.grid.dz,r.dx,r.dim],[30,1,60,12.5,12.5,'2D'],r.text);
 assert(Math.abs(r.first-1500)<.01&&Math.abs(r.second-1510)<.01&&Math.abs(r.last-2970)<.01,JSON.stringify(r));
 // Projects record the file and reject anything else on reopening.
 const pending=page.waitForEvent('download');await page.evaluate(()=>$('projectDownload').click());
 const project=await readFile(await (await pending).path());
 assert.equal(JSON.parse(project).externalGrid.name,'line.sgy');
 const other=await open();
 await other.locator('#file').setInputFiles({name:'p.json',mimeType:'application/json',buffer:project});
 const relink=other.locator('#projectRelink input');
 const wrong=segy({ns:60,step:12500,format:1,traces:line,value:()=>2});
 await relink.setInputFiles({name:'line.sgy',mimeType:'application/octet-stream',buffer:wrong});
 await other.waitForFunction(()=>/does not match/.test(document.querySelector('#projectRelink p').textContent));
 await relink.setInputFiles({name:'line.sgy',mimeType:'application/octet-stream',buffer:segy({ns:60,step:12500,format:1,traces:line,value:(t,z)=>1.5+t.i*.01+z*.02})});
 await other.waitForFunction(()=>D?.c.importGrid?.name==='line.sgy'&&!busy);assert.deepEqual(other.errors,[]);
 // 3D block in shuffled trace order.
 const cube=[];for(let y=0;y<4;y++)for(let x=0;x<6;x++)cube.push({il:100+y*2,xl:300+x,x:x*25,y:y*50});
 cube.sort((a,b)=>(a.x*7+a.y*3)%11-(b.x*7+b.y*3)%11);
 r=await load('cube.segy',segy({ns:40,step:10000,traces:cube,value:t=>2000+t.x+t.y*10}));
 assert.deepEqual([r.grid.nx,r.grid.ny,r.grid.nz,r.dx,r.dy,r.dim],[6,4,40,25,50,'3D'],r.text);
 assert.deepEqual([r.first,r.second,r.last],[2000,2025,3625]);
 // Feet and ft/s convert to metres. Missing coordinates keep the survey spacing.
 await page.evaluate(()=>{$('rdUnits').value='ft';});
 r=await load('feet.sgy',segy({ns:50,step:25000,measurement:2,traces:line.map(()=>({})),value:()=>10000}));
 assert(Math.abs(r.first-3048)<.01&&r.grid.dz===7.62);assert.match(r.text,/from Survey geometry/);
 await page.evaluate(()=>{$('rdUnits').value='m';});
 r=await load('feet2.sgy',segy({ns:50,step:25000,measurement:2,traces:line,value:()=>10000}));assert.match(r.text,/although the header says feet/);
 // Failures explain the problem and leave the active grid in place.
 for(const [buffer,reason] of [
  [segy({ns:50,step:10000,format:3,traces:line,value:()=>2000}),/IBM or IEEE/],
  [segy({ns:50,step:10000,traces:line,value:(t,z)=>z===7?0:2000}),/positive and finite/],
  [segy({ns:50,step:10000,traces:line,value:()=>50000}),/Check the SEG-Y model units/],
  [segy({ns:50,step:10000,traces:line,value:()=>2000}).subarray(0,9000),/fixed-length/]]){
  r=await load('bad.sgy',buffer);assert.match(r.text,reason);assert.equal(r.grid.name,'feet2.sgy');
 }
 // Thomsen and dip grids attach to the velocity grid and switch anisotropy on.
 await load('aniso.sgy',segy({ns:50,step:10000,traces:line,value:(t,z)=>2000+20*z}));
 const attach=async(id,name,value,ns=50)=>{
  await page.evaluate(()=>{$('earthGridStatus').textContent='';});
  await page.locator('#'+id).setInputFiles({name,mimeType:'application/octet-stream',buffer:segy({ns,step:10000,traces:line,value})});
  await page.waitForFunction(()=>$('earthGridStatus').textContent&&!busy&&!liveDirty);
  return page.evaluate(()=>({text:$('earthGridStatus').textContent,mode:$('anisoMode').value,used:D.c.importGrid.epsValues?anisoValues(D.c,{x:3,y:0},105):null}));
 };
 let a=await attach('gridEps','eps.sgy',t=>.1+t.i*.001);assert.equal(a.mode,'VTI',a.text);assert(Math.abs(a.used[0]-.103)<1e-6&&a.used[2]===0,JSON.stringify(a));
 a=await attach('gridDelta','delta.sgy',()=>-.05);assert(Math.abs(a.used[1]+.05)<1e-6);
 a=await attach('gridDip','dip.sgy',()=>30);assert.equal(a.mode,'TTI');assert(Math.abs(a.used[2]-Math.PI/6)<1e-6);assert.match(a.text,/ε, δ, dip/);
 a=await attach('gridEps','percent.sgy',()=>12);assert.match(a.text,/fractions/);a=await attach('gridEps','short.sgy',()=>.1,40);assert.match(a.text,/Expected 30 × 1 × 50/);assert(Math.abs(a.used[0]-.103)<1e-6);
 // Anisotropy files are not stored in projects. Reopening says so and accepts them again.
 const later=page.waitForEvent('download');await page.evaluate(()=>$('projectDownload').click());const tilted=await readFile(await (await later).path());
 const third=await open();await third.locator('#file').setInputFiles({name:'t.json',mimeType:'application/json',buffer:tilted});
 await third.locator('#projectRelink input').setInputFiles({name:'aniso.sgy',mimeType:'application/octet-stream',buffer:segy({ns:50,step:10000,traces:line,value:(t,z)=>2000+20*z})});
 await third.waitForFunction(()=>/Import epsilon and delta grids/.test($('status').textContent));
 await third.locator('#gridEps').setInputFiles({name:'eps.sgy',mimeType:'application/octet-stream',buffer:segy({ns:50,step:10000,traces:line,value:()=>.2})});
 await third.waitForFunction(()=>D?.c.importGrid?.epsValues&&!busy&&!liveDirty);assert.deepEqual(third.errors,[]);
 await page.evaluate(()=>$('rdClearImport').click());assert.equal(await page.evaluate(()=>$('anisoMode').value),'None');
 // Look-alike presets lead to the published grid. BP projects need accepted terms.
 await page.evaluate(()=>{$('rdClearImport').click();$('earthAnalogueTab').click();$('structure').value='BP 2004-inspired';$('structure').dispatchEvent(new Event('change',{bubbles:true}));});
 assert(!await page.evaluate(()=>$('earthPublishedGrid').parentElement.hidden));
 await page.evaluate(()=>$('earthPublishedGrid').click());
 assert.equal(await page.evaluate(()=>$('earthBenchmark').value),'bp-2004-vp');
 assert.match(await page.evaluate(()=>readBenchmarkGrid('bp-2004-vp').then(()=>'loaded',e=>e.message)),/Accept the terms/);
 assert.deepEqual(page.errors,[]);
 console.log('SEG-Y velocity import, relinking, units, errors, published-grid shortcut and terms passed');
}finally{await browser.close();}

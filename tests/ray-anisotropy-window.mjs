// Ray, eikonal and shortest-path sections of anisotropic models in the app.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE});
try{
 const p=await browser.newPage({viewport:{width:1366,height:850}}),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(90000);
 const html=await readFile(new URL('../index.html',import.meta.url));await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());
 await p.goto('http://localhost/');await p.evaluate(()=>window.studioShell?.parameters(true));await p.waitForFunction(()=>D&&!busy&&!liveDirty);
 const cover=changes=>p.evaluate(changes=>{const c={...config(),noise:0,...changes};if(c.structure!==config().structure)c.layers=config().layers;let paths=0,want=0,empty=0,n=0,shift=0;const start=performance.now();for(let x=0;x<c.nx;x+=4)for(const e of modeledArrivals(c,x,0,eventList(c,x,0))){if(e.kind!=='PP'||!e.ray)continue;n++;paths+=e.ray.fold;want+=c.rayAngle?c.rayCount:1;if(!e.ray.fold)empty++;for(const q of e.ray.pairs)if(!Number.isFinite(q.time+q.rc+q.gain))throw Error('Not finite');}return {n,fold:paths/want,empty:empty/n,ms:(performance.now()-start)/Math.ceil(c.nx/4)};},changes);
 const base=await p.evaluate(()=>({...anisoDefaults,anisoSource:'Uniform',anisoEps:.2,anisoDelta:.08}));
 for(const modelMethod of ['ray','eikonal','fmm','dijkstra']){
  const flat=await cover({modelMethod});
  for(const anisoMode of ['VTI','TTI']){const q=await cover({...base,modelMethod,anisoMode});console.log(modelMethod.padEnd(9)+anisoMode+' fold '+(100*q.fold).toFixed(1)+' % (isotropic '+(100*flat.fold).toFixed(1)+' %), without paths '+(100*q.empty).toFixed(2)+' %, '+q.ms.toFixed(1)+' ms per trace (isotropic '+flat.ms.toFixed(1)+')');assert(q.fold>.9*flat.fold&&q.empty<=flat.empty+.02);}
 }
 // A smooth grid with a fold, where the axis turns from cell to cell.
 const grid=await p.evaluate(base=>{const nx=121,nz=150,dx=25,dz=10,bed=(i,z)=>z+120*Math.sin(i*dx/500),g={nx,ny:1,nz,dx,dz,rho:2.2,values:Float32Array.from({length:nx*nz},(_,k)=>{const q=bed(Math.floor(k/nz),k%nz*dz);return 1900+q*.6+(q>800?500:0);})},run=o=>{const c={...config(),noise:0,water:0,nx,ny:1,dx,importGrid:g,maxDepth:1500,modelMethod:'ray',...o};let fold=0,n=0;for(let x=10;x<nx-10;x+=5){const events=eventList(c,x,0),z=events.reduce((a,e)=>Math.abs(e[1])>Math.abs(a[1])?e:a)[2],ray=migratedRays(c,x,0,events,null,false,z).get(z);fold+=ray.fold;n+=c.rayCount;}return fold/n;};return {iso:run({}),vti:run({...base,anisoMode:'VTI'}),tti:run({...base,anisoMode:'TTI'})};},base);
 console.log('Smooth grid, share of paths '+JSON.stringify(grid));assert(grid.vti>.75*grid.iso&&grid.tti>.75*grid.iso);
 // Sections, overlays and worker output.
 const set=v=>p.evaluate(v=>{for(const [k,x] of Object.entries(v)){$(k).value=x;$(k).dispatchEvent(new Event('change',{bubbles:true}));}},v);
 await set({anisoMode:'TTI',anisoSource:'Uniform',anisoEps:.2,anisoDelta:.08,domain:'Depth'});
 for(const m of ['ray','eikonal','fmm','dijkstra']){
  await set({modelMethod:m});await p.evaluate(()=>{generate();});await p.waitForFunction(m=>!busy&&!liveDirty&&D?.c.modelMethod===m&&D.c.anisoMode==='TTI',m);
  const q=await p.evaluate(async()=>{const c=config(),start=Math.floor(c.nx/2),end=start+3,want=traceBlock(c,start,end),worker=new Worker(URL.createObjectURL(new Blob([workerSource()]))),block=await new Promise((ok,no)=>{worker.onmessage=e=>ok(e.data);worker.onerror=e=>no(Error(e.message));worker.postMessage({c,start,end});});worker.terminate();const got=new Float32Array(block.buffer);const o=overlayPaths(D.c,Math.round(num('rayBin')*(D.c.nx-1)/100),0);return {same:got.length===want.length&&got.some(Boolean)&&got.every((v,i)=>v===want[i]&&Number.isFinite(v)),pairs:o.pairs.length};});
  assert(q.same,m+' worker');assert(q.pairs>0,m+' overlay');console.log(m+' section, '+q.pairs+' pairs shown');
 }
 // Other methods still refuse with a message.
 assert.match(await p.evaluate(()=>{try{anisoValidate({...config(),modelMethod:'reflectivity'});return '';}catch(e){return e.message;}}),/isotropic/);
 assert.deepEqual(errors,[]);console.log('Anisotropic ray and eikonal sections passed');
}finally{await browser.close();}

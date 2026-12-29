// VTI and TTI in the earth model, reflectivity, gathers, exports, projects and the wave equation.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE});
const near=(a,b,tol,name)=>assert(Math.abs(a-b)<=tol,name+': '+a+' vs '+b);
try{
 const p=await browser.newPage({storageState:{cookies:[],origins:[{origin:'http://localhost',localStorage:[{name:'studio-results-main',value:'off'}]}]},viewport:{width:1366,height:850},acceptDownloads:true}),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(60000);
 const html=await readFile(new URL('../index.html',import.meta.url));
 await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());
 await p.goto('http://localhost/');await p.evaluate(()=>window.studioShell?.parameters(true));
 const idle=()=>p.waitForFunction(()=>D&&!busy&&!liveDirty);await idle();
 assert.deepEqual(await p.evaluate(()=>{const n={};for(const e of document.querySelectorAll('[id]'))n[e.id]=(n[e.id]||0)+1;return Object.keys(n).filter(k=>n[k]>1);}),[],'Duplicate ids');
 const set=v=>p.evaluate(v=>{for(const [k,x] of Object.entries(v)){$(k).value=x;$(k).dispatchEvent(new Event('change',{bubbles:true}));}},v);

 // Exact two-way qP kinematics of one VTI layer.
 const ray=await p.evaluate(()=>{
  const layer=(eps,delta)=>[{vp:3000,vs:1500,rho:2.3,h:1000,eps,delta}],at=(l,x,m)=>pre46OffsetRay(l,x,m||'PP');
  const e=layer(.15,.15),s=layer(.2,.05),iso=layer(0,0),tiny=layer(1e-9,1e-9),slow=(l,x)=>{let best=Infinity;for(let a=0;a<=90;a+=.01){const t=a*Math.PI/180,v=pre46Phase(l[0],t),c=(1000*Math.cos(t)+x*Math.sin(t))/v;if(best===Infinity||c>best)best=c;}return best;};
  return {
   elliptic:[500,2000,6000].map(x=>at(e,x).t-2*Math.hypot(1000/3000,x/2/(3000*Math.sqrt(1.3)))),
   // Fermat: the ray time is the largest plane-wave time over all phase angles.
   fermat:[500,1500,3000].map(x=>at(s,x).t-2*slow(s,x/2)),
   nmo:Math.sqrt(100**2/(at(s,100).t**2-at(s,0).t**2))/(3000*Math.sqrt(1.1)),
   limit:['PP','PS'].map(m=>at(iso,1200,m).t-at(tiny,1200,m).t),
   reflect:[anisoReflection([0,0],[.2,.1],30),pre46Reflect({vp:3000,vs:1500,rho:2.3},{vp:3000,vs:1500,rho:2.3,eps:.2,delta:.1},30).pp],
   phase:[pre46Phase(s[0],0),pre46Phase(s[0],Math.PI/2)/Math.sqrt(1.4)],
  };
 });
 ray.elliptic.forEach(v=>near(v,0,1e-9,'Elliptical moveout'));ray.fermat.forEach(v=>near(v,0,1e-7,'VTI travel time'));
 near(ray.nmo,1,1e-3,'NMO velocity');ray.limit.forEach(v=>near(v,0,1e-7,'Isotropic limit'));
 near(ray.reflect[0],.5*(.1+.2/3)*.25,1e-12,'Reflection term');near(ray.reflect[1],ray.reflect[0],1e-9,'Interface with anisotropy only');
 near(ray.phase[0],3000,1e-6,'Axis velocity');near(ray.phase[1],3000,1e-6,'Horizontal velocity');

 // Column properties, tilted vertical times, dips.
 const model=await p.evaluate(()=>{
  const c={...config(),...anisoDefaults,noise:0,water:200},x=60,col=()=>earthColumn(c,x,0),out={};
  out.off=eventList(c,x,0).map(e=>e[0]);
  Object.assign(c,{anisoMode:'VTI',anisoSource:'Uniform'});out.vti=eventList(c,x,0).map(e=>e[0]);
  out.water=anisoValues(c,col(),100);out.value=anisoValues(c,col(),900);
  Object.assign(c,{anisoMode:'TTI',anisoTiltMode:'Constant',anisoTilt:40});out.tti=eventList(c,x,0).map(e=>e[0]);
  const a=40*Math.PI/180,s=Math.sin(a)**2,q=1+.4*s;out.factor=Math.sqrt(q/2+Math.sqrt(q*q-.2*Math.sin(2*a)**2)/2);
  out.rc=Math.max(...eventList(c,x,0).slice(1).map((e,k)=>Math.abs(e[1]-materialEvents(c,x,0)[k+1][1])));
  out.tw=400/1500;
  const body={...c,customBodies:[{x:x*c.dx,y:0,z:900,rx:500,ry:500,rz:100,vp:4500,rho:2.16}],geoMode:'body'};out.body=anisoValues(body,earthColumn(body,x,0),900);
  const list={...c,anisoSource:'By layer',anisoLayers:'0,0; 0.3,0.2'},lc=earthColumn(list,x,0);out.list=[anisoValues(list,lc,lc.bounds[0]-1),anisoValues(list,lc,lc.bounds[0]+1),anisoValues(list,lc,lc.bounds[1]+1)].map(v=>v.slice(0,2));
  // Plane dipping beds: interfaces and a sampled grid must give the same dip.
  const plane={...c,structure:'Dipping layers',relief:600,water:0,customFaults:[],anisoTiltMode:'Follow bedding',layers:[[1500,2500,2.2,1300],[2500,3100,2.3,1700]]},want=Math.atan(1200/((c.nx-1)*c.dx))*180/Math.PI;
  const pc=earthColumn(plane,x,0);out.bed=[anisoValues(plane,pc,(pc.bounds[0]+pc.bounds[1])/2)[2]*180/Math.PI,want];
  const nx=61,nz=161,dx=25,dz=10,g={nx,ny:1,nz,dx,dz,rho:2.2,values:Float32Array.from({length:nx*nz},(_,k)=>2600+400*Math.sin((k%nz*dz-Math.floor(k/nz)*dx*Math.tan(-.4))/40))},gc={...plane,importGrid:g,nx,dx};
  const dips=anisoGridDip(gc);out.grid=[10,30,50].map(i=>dips[i*nz+80]);
  g.epsValues=new Float32Array(nx*nz).fill(.12);g.deltaValues=new Float32Array(nx*nz).fill(.03);g.dipValues=new Float32Array(nx*nz).fill(.5);
  out.from=anisoValues({...gc,anisoSource:'From grid'},{x:4,y:0},300);
  return out;
 });
 assert.deepEqual(model.vti,model.off,'VTI keeps vertical times');assert.deepEqual(model.water,[0,0,0]);assert.deepEqual(model.value,[.2,.1,0]);
 model.tti.forEach((t,i)=>near((model.off[i]-model.tw)/(t-model.tw),model.factor,1e-9,'Tilted vertical velocity'));near(model.rc,0,1e-9,'Uniform tilt keeps reflectivity');
 assert.deepEqual(model.body,[0,0,0]);assert.deepEqual(model.list,[[0,0],[.3,.2],[0,0]]);
 near(model.bed[0],model.bed[1],.2,'Bed dip');model.grid.forEach(v=>near(v,-.4,.02,'Grid dip'));near(model.from[0],.12,1e-6,'Grid epsilon');near(model.from[2],.5,1e-6,'Grid dip values');

 // Presets switch anisotropy on and restore the default.
 assert.equal(await p.evaluate(()=>$('anisoMode').value),'None');assert(!await p.isVisible('[data-property="epsilon"]'));
 const seen={};
 for(const [name,mode] of [['VTI shale basin','VTI'],['TTI fold and thrust belt','TTI'],['TTI dipping shale flank','TTI'],['HTI fractured reservoir','TTI'],['BP 2007 TTI-inspired','TTI'],['Hess VTI-inspired','VTI'],['Marmousi-inspired','None']]){
  await set({structure:name});await idle();
  seen[name]=await p.evaluate(()=>{const c=D.c;let e=0,dip=0,n=0;for(let x=0;x<c.nx;x+=12){const col=earthColumn(c,x,0);for(let z=c.water+5;z<c.maxDepth;z+=60){if(!anisotropic(c))continue;const a=anisoValues(c,col,z);e=Math.max(e,a[0]);dip=Math.max(dip,Math.abs(a[2])*180/Math.PI);n++;}}return {mode:c.anisoMode,e,dip,finite:D.arr.every(Number.isFinite),energy:D.arr.some(v=>v)};});
  assert.equal(seen[name].mode,mode,name);assert(seen[name].finite&&seen[name].energy,name);if(mode!=='None')assert(seen[name].e>.1,name);
 }
 assert(seen['TTI fold and thrust belt'].dip>20&&seen['TTI dipping shale flank'].dip>8&&Math.abs(seen['HTI fractured reservoir'].dip-90)<.001,JSON.stringify(seen));

 // Invalid choices explain themselves.
 await set({anisoMode:'VTI',modelMethod:'reflectivity'});await p.waitForFunction(()=>/isotropic/.test($('status').textContent));
 await set({modelMethod:'convolution',anisoSource:'By layer',anisoLayers:'abc'});await p.waitForFunction(()=>/each layer/.test($('status').textContent));

 // Property display, SEG-Y export and project round trip.
 await set({structure:'TTI fold and thrust belt'});await idle();
 await p.click('[data-property="dip"]');assert.equal(await p.inputValue('#earthProperty'),'dip');
 const file=await p.evaluate(()=>{const d=velocityData(D.c,'epsilon'),b=traceFile(d,false,'epsilon',true),v=new DataView(b.buffer||b,b.byteOffset||0);return {size:b.byteLength,want:3600+d.n*(240+4*d.c.ns),text:String.fromCharCode(...new Uint8Array(b.buffer||b,b.byteOffset||0,80)),max:d.arr.reduce((m,x)=>Math.max(m,x),0)};});
 assert.equal(file.size,file.want);assert.match(file.text,/EPSILON/);near(file.max,.18,1e-6,'Exported epsilon');
 const again=await p.evaluate(async()=>{const before=Array.from(D.arr.slice(0,3000)),{importGrid,regional,...c}=D.c;await studioApplyProject(JSON.stringify(c));return before;});
 await idle();assert.deepEqual(await p.evaluate(()=>[D.c.anisoMode,D.c.anisoEps,Array.from(D.arr.slice(0,3000))]),['TTI',.18,again]);
 // Projects saved before this feature stay isotropic.
 await p.evaluate(async()=>{const {importGrid,regional,...c}=D.c;for(const k of Object.keys(anisoDefaults))delete c[k];await studioApplyProject(JSON.stringify(c));});
 await idle();assert.equal(await p.evaluate(()=>D.c.anisoMode),'None');

 // Wave equation from the interface.
 await set({structure:'TTI fold and thrust belt',lx:1500,dx:25});await p.waitForFunction(()=>D.c.nx===61&&D.c.anisoMode==='TTI'&&!busy&&!liveDirty);
 await p.dispatchEvent('#wsWave','click');await p.fill('#waveFreq','5');await p.fill('#waveRecord','1');await p.fill('#waveSide','100');await p.fill('#waveX','700');
 assert.match(await p.textContent('#wavePlanText'),/TTI/);
 for(const mode of ['shot','zero']){await p.selectOption('#waveMode',mode);await p.click('#waveRun');await p.waitForFunction(()=>/^Complete|rror|nstable|need/.test($('waveStatus').textContent));assert.match(await p.textContent('#waveStatus'),/^Complete/);}
 assert.deepEqual(errors,[]);
 console.log('Anisotropic kinematics, dips, tilted times, presets, export, projects and wave equation passed');
}finally{await browser.close();}

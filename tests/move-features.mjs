import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch(),shots=process.env.SHOTS;
const start=async()=>{
 const p=await browser.newPage({viewport:{width:1600,height:900}}),errors=[];p.setDefaultTimeout(20000);p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{if(window!==top)return;try{localStorage['seismodel.space.v1']??='{"first":false,"wide":false}'}catch{}});await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/');
 const ready=async()=>{await p.waitForTimeout(80);await p.waitForFunction(()=>D&&!busy&&!liveDirty,null,{timeout:60000});await p.waitForTimeout(80)};await ready();
 const set=v=>p.evaluate(v=>{for(const [k,x] of Object.entries(v)){$(k).value=x;for(const t of ['input','change'])$(k).dispatchEvent(new Event(t,{bubbles:true}))}},v);
 const drag=async(id,cv,dx,dy,{part='move',drop=true}={})=>{
  const at=await p.evaluate(([id,cv,part])=>{const q=studioMove.handle(id,$(cv),part),r=$(cv).getBoundingClientRect(),s=studioPlotSizes.get($(cv));return q&&[r.x+q[0]*r.width/s.w,r.y+q[1]*r.height/s.h]},[id,cv,part]);assert(at,id+' has a handle on '+cv);
  await p.mouse.move(...at);await p.mouse.down();await p.mouse.move(at[0]+dx/2,at[1]+dy/2);await p.mouse.move(at[0]+dx,at[1]+dy,{steps:3});if(drop)await p.mouse.up();
 };
 // Metres (or seconds) per screen pixel.
 const scale=cv=>p.evaluate(cv=>{const c=D.c,s=studioPlotSizes.get($(cv)),W=s.w-STUDIO_PLOT_LEFT-(cv==='model'?STUDIO_MODEL_RIGHT:20),H=s.h-STUDIO_PLOT_TOP-STUDIO_PLOT_BOTTOM;return cv==='model'?[(c.nx-1)*c.dx/W,c.maxDepth/H]:[c.nx*c.dx/W,c.ns*verticalStep(c)/(c.domain==='Depth'?1:1000)/H]},cv);
 return {p,errors,ready,set,drag,scale,shot:async n=>{if(shots)await p.screenshot({path:shots+'/'+n+'.png'})}};
};
const near=(a,b,tol,text)=>assert(Math.abs(a-b)<=tol,text+': '+a+' is not '+b+' ± '+tol);

const line=async()=>{
 const {p,errors,ready,set,drag,scale,shot}=await start();
 assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('.pro-move')].map(s=>s.childElementCount)),[0,0],'Nothing is drawn before the tool is used');
 await set({geoMode:'both',gasStrength:60,impStrength:60,karstStrength:50,diffStrength:40,groundRoll:20,surfaceNoise:10,linearNoise:8,fxNoiseStart:20});
 await p.evaluate(()=>{const c=D.c,L=(c.nx-1)*c.dx;researchBodies.push({name:'Salt',label:'salt',shape:'ellipsoid',x:.3*L,y:0,z:1500,rx:500,ry:500,rz:300,vp:4500,rho:2.2,angle:0});labFaults.push({x:.6*L,y:0,strike:270,dip:60,throw:120,width:0});document.dispatchEvent(new Event('seismodel-objects'));requestLive()});await ready();
 await p.keyboard.press('g');await p.waitForTimeout(100);assert(await p.isVisible('#moveBar'));assert(await p.evaluate(()=>document.elementFromPoint(moveBar.getBoundingClientRect().x+120,moveBar.getBoundingClientRect().y+16)?.closest('#moveBar')!==null&&$('view').closest('section').getBoundingClientRect().top>=moveBar.getBoundingClientRect().bottom-1),'The strip is not covered');await shot('move-all');
 const all=await p.evaluate(()=>studioMove.features);assert.deepEqual(all.map(f=>f.id),['body0','fault0','geoDiff','geoGas','geoKarst','geoImp','fxRoll','fxSurface','fxLinearStart','fxNoiseStart']);
 // Noise has handles on the seismic only, geology on both.
 const seen=await p.evaluate(()=>['view','model'].map(k=>[...new Set([...$(k).parentElement.querySelectorAll('.pro-move [data-feature]')].map(n=>n.dataset.feature))]));assert(seen[0].includes('fxRoll')&&seen[0].includes('body0'));assert(seen[1].includes('body0')&&seen[1].includes('geoGas')&&!seen[1].some(k=>k.startsWith('fx')));
 // A body on the earth model.
 let [mx,mz]=await scale('model');await drag('body0','model',60,40);let b=await p.evaluate(()=>({...researchBodies[0],dirty:liveDirty}));near(b.x,.3*await p.evaluate(()=>(D.c.nx-1)*D.c.dx)+60*mx,mx,'Body X');near(b.z,1500+40*mz,mz+1,'Body depth');assert(b.dirty);
 await ready();assert.equal(await p.evaluate(()=>D.c.customBodies[0].x),b.x,'The seismic uses the new position');assert.equal(Number(await p.inputValue('#rdX')),b.x,'The body panel follows');
 await drag('body0','model',30,0,{part:'wide'});near((await p.evaluate(()=>researchBodies[0].rx)),500+30*mx,mx+1,'Body width');await ready();
 // The same body on the depth section, then undone.
 let [sx,sz]=await scale('view');const before=await p.evaluate(()=>({...researchBodies[0]}));await drag('body0','view',-50,-30);let a=await p.evaluate(()=>({...researchBodies[0]}));near(a.x,before.x-50*sx,sx+1,'X from the seismic');near(a.z,before.z-30*sz,sz+1,'Depth from the seismic');await ready();
 await p.evaluate(()=>$('wsUndo').click());await ready();near(await p.evaluate(()=>researchBodies[0].x),before.x,1,'Undo');
 // Escape cancels a drag. Arrow keys move by one bin. Values can be typed.
 await drag('body0','model',80,0,{drop:false});await p.keyboard.press('Escape');await p.mouse.up();near(await p.evaluate(()=>researchBodies[0].x),before.x,1,'Cancelled');
 await p.keyboard.press('ArrowRight');near(await p.evaluate(()=>researchBodies[0].x),before.x+await p.evaluate(()=>D.c.dx),1,'Arrow key');await ready();
 await p.fill('#moveBar input >> nth=2','1234');await p.keyboard.press('Enter');await ready();assert.equal(await p.evaluate(()=>researchBodies[0].z),1234);
 // A fault moves sideways only. Its lower handle changes the dip.
 const f0=await p.evaluate(()=>({...labFaults[0]}));await drag('fault0','model',-40,30);let f=await p.evaluate(()=>({...labFaults[0]}));near(f.x,f0.x-40*mx,mx+1,'Fault X');assert.equal(f.dip,60);await ready();
 await drag('fault0','model',-60,0,{part:'dip'});f=await p.evaluate(()=>({...labFaults[0]}));assert(f.dip>60.5&&f.dip<=90,'Steeper: '+f.dip);await ready();
 // Gas moves alone; the shared position and the impedance body stay.
 const level=id=>p.evaluate(id=>studioMove.features.find(f=>f.id===id).v,id),bodies=()=>p.evaluate(()=>{const c=D.c,find=v=>{let lo=1e9,hi=-1,top=1e9;for(let x=0;x<c.nx;x++)for(const b of earthColumn(c,x,0).bodies)if(b.v===v&&!b.absolute){lo=Math.min(lo,x);hi=Math.max(hi,x);top=Math.min(top,b.top)}return [(lo+hi)/2*c.dx,top]};return [find(-c.gasVp),find(c.impVp*c.impPolarity)]});
 const g0=await bodies(),v0=await level('geoGas');await drag('geoGas','model',-70,-25);await ready();const g1=await bodies();near(g1[0][0]-g0[0][0],-70*mx,2*mx+await p.evaluate(()=>D.c.dx),'Gas along the line');near(await level('geoGas')-v0,-25*mz,mz,'Gas depth');near(await p.evaluate(()=>{const c=D.c,f=studioMove.features.find(f=>f.id==='geoGas'),b=earthColumn(c,Math.round(f.x/c.dx),0).bodies.find(b=>b.v===-c.gasVp);return b.base-c.gasThickness-f.v}),0,2,'The gas is under its handle');assert.deepEqual(g1[1],g0[1]);assert.equal(await p.inputValue('#geoX'),'50');
 // Noise sources.
 await drag('fxRoll','view',90,0);near(Number(await p.inputValue('#fxRollX')),50+90*sx/await p.evaluate(()=>(D.c.nx-1)*D.c.dx)*100,.3,'Ground roll');await ready();
 const n0=Number(await p.inputValue('#fxNoiseStart'));await drag('fxNoiseStart','view',0,50);assert(Number(await p.inputValue('#fxNoiseStart'))>n0+3);await ready();
 await drag('fxSurface','view',40,30);assert(Number(await p.inputValue('#fxSurfaceStart'))>60&&Number(await p.inputValue('#fxSurfaceX'))>2);await ready();
 // On a time section the depth follows the velocity model.
 await set({domain:'Time'});await ready();const t=await p.evaluate(()=>{const c=D.c,b=researchBodies[0],m=studioWellTie.modelTime(c,Math.round(b.x/c.dx),0);return wellTie.lerp(m.z,m.t,b.z)/1000}),[,st]=await scale('view');await p.waitForTimeout(200);await shot('move-time0');
 await drag('body0','view',0,20);const t1=await p.evaluate(()=>{const c=D.c,b=researchBodies[0],m=studioWellTie.modelTime(c,Math.round(b.x/c.dx),0);return wellTie.lerp(m.z,m.t,b.z)/1000});near(t1-t,20*st,st,'Body time');await ready();await shot('move-time');
 // Geological effects that exist in the seismic only have no handle on the earth model.
 await set({geoMode:'seismic'});await ready();assert.deepEqual(await p.evaluate(()=>[!!studioMove.handle('geoGas',$('view')),!!studioMove.handle('geoGas',$('model'))]),[true,false]);
 // Other tools are unaffected.
 await p.keyboard.press('g');assert(!await p.isVisible('#moveBar'));assert.equal(await p.evaluate(()=>document.querySelectorAll('.pro-move *').length),0);
 assert.deepEqual(errors,[]);await p.close();
};
const history=async()=>{
 const {p,errors,ready,set,drag,scale}=await start();
 assert.equal(await p.evaluate(()=>Object.keys(studioShare.difference?.()||{}).filter(k=>/Move[XYZ]$/.test(k)).length),0,'Links leave out unused shifts');
 await p.evaluate(()=>{$('geoHistory').value=JSON.stringify(geologyHistory.scenario('Salt basin with diapirs',config(true)));setupChanged($('geoHistory'))});await ready();await p.click('#proTools [data-tool=move]');await p.waitForTimeout(100);
 const id=await p.evaluate(()=>studioMove.features.find(f=>/diapir/i.test(f.name)).id),i=Number(id.slice(5)),read=()=>p.evaluate(i=>geologyEvents()[i].p,i),a=await read(),[mx,mz]=await scale('model');
 await drag(id,'model',50,20);const b=await read(),L=await p.evaluate(()=>(D.c.nx-1)*D.c.dx);near((b.x-a.x)*L/100,50*mx,mx+.01*L/100,'Diapir X');near(b.top-a.top,20*mz,mz+1,'Diapir top');assert.equal(Math.round(b.base-b.top),Math.round(a.base-a.top),'Height kept');await ready();
 assert.equal(await p.evaluate(i=>JSON.parse(D.c.geoHistory)[i].p.x,i),b.x);
 // Across the lines: a crossline and a slice of a 3D survey.
 await set({geoHistory:''});await set({dim:'3D',ny:21,dy:50,domain:'Depth',geoMode:'both',gasStrength:60,machineNoise:10});await ready();
 await set({display:'Crossline section'});await p.waitForTimeout(200);const [,z]=await scale('view'),wide=await p.evaluate(()=>{const s=studioPlotSizes.get($('view'));return D.c.ny*D.c.dy/(s.w-STUDIO_PLOT_LEFT-20)/(D.c.ny-1)/D.c.dy});
 await drag('geoGas','view',60,20);near(Number(await p.inputValue('#geoGasMoveY')),60*wide*100,.6,'Across the lines');assert.equal(Number(await p.inputValue('#geoGasMoveX')),0);await ready();
 await set({display:'Time slice'});await p.waitForTimeout(200);const depth=await p.evaluate(()=>studioMove.features.find(f=>f.id==='geoGas').v);await drag('fxMachine','view',40,30);assert(Number(await p.inputValue('#fxMachineX'))>51&&Number(await p.inputValue('#fxMachineY'))>52);await ready();
 await drag('geoGas','view',30,-30);assert(Number(await p.inputValue('#geoGasMoveX'))>1);near(await p.evaluate(()=>studioMove.features.find(f=>f.id==='geoGas').v),depth,1,'A slice keeps the depth');await ready();
 assert.deepEqual(errors,[]);await p.close();
};
const results=await Promise.allSettled([line(),history()]);await browser.close();for(const r of results)if(r.status==='rejected'){console.error(r.reason);process.exitCode=1}
if(!process.exitCode)console.log('Moving features on the sections passed');

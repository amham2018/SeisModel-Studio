import assert from 'node:assert/strict';import {chromium} from 'playwright';import {readFileSync} from 'node:fs';import {resolve} from 'node:path';
const b=await chromium.launch(),p=await b.newPage({viewport:{width:1400,height:860}}),errors=[];p.setDefaultTimeout(120000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
await p.addInitScript(()=>{if(window!==top)return;delete window.showSaveFilePicker;localStorage.setItem('studio-results-main','off')});await p.goto('file://'+resolve('index.html'));
const settled=()=>p.waitForFunction(()=>D&&!busy&&!liveDirty);await settled();
await p.evaluate(()=>{for(const [k,x] of Object.entries({dim:'3D',lx:2000,dx:100,ly:1500,dy:100,structure:'Dome'})){$(k).value=x;for(const t of ['input','change'])$(k).dispatchEvent(new Event(t,{bubbles:true}))}});await p.waitForTimeout(600);await settled();
const set=v=>p.evaluate(v=>{for(const [k,x] of Object.entries(v)){const e=$(k);if(e.type==='checkbox')e.checked=x;else e.value=x;e.dispatchEvent(new Event('input',{bubbles:true}))}},v);
const saved=async click=>{const w=p.waitForEvent('download');await click();return readFileSync(await (await w).path())};
const done=async()=>{await p.waitForFunction(()=>$('plStop').hidden);return p.textContent('#plStatus')};
const run=async()=>{await p.click('#plRun');return done()};
// Trace headers and samples of a SEG-Y file.
const segy=f=>{const ns=f.readInt16BE(3220),size=240+4*ns;assert.equal((f.length-3600)%size,0);const at=i=>3600+i*size,int=(i,b)=>f.readInt32BE(at(i)+b-1);return {ns,n:(f.length-3600)/size,int,trace:i=>Float32Array.from({length:ns},(_,j)=>f.readFloatBE(at(i)+240+4*j)),text:f.subarray(0,3200)}};
try{
 const {nx,ny}=await p.evaluate(()=>{studioPrestackLine.open();return D.c});assert.ok(nx>=20&&ny>=15);
 // One inline and one crossline as lines, then the survey: every gather and stack must be the same.
 await set({plCount:12,plMax:1500,plDt:4,plLength:1500,plNoise:.01});
 await set({plWay:'inline'});await set({plAt:await p.evaluate(()=>D.c.il+5*D.c.step)});await run();
 await p.evaluate(()=>{window.a=studioPrestackLine.line});
 await set({plWay:'crossline'});await set({plAt:await p.evaluate(()=>D.c.xl+7*D.c.step)});await run();await p.evaluate(()=>{window.c=studioPrestackLine.line});
 await set({plWay:'survey',plWrite:true});assert.equal(await p.textContent('#plRun'),'Run survey');assert.equal(await p.isVisible('#plAt'),false);
 let status;const streamed=await saved(async()=>{status=await run()});assert.match(status,new RegExp(`${nx*ny} gathers in .*The file holds ${nx*ny} gathers`));
 const same=await p.evaluate(()=>{
  const v=studioPrestackLine.line,{nx,ny}=v.grid,m=v.o.count*v.o.ns,ns=v.o.ns,eq=(x,i,y,j,n)=>{for(let k=0;k<n;k++)if(!Object.is(x[i+k],y[j+k]))return false;return true};let ok=true;
  for(let x=0;x<nx;x++){const i=5*nx+x;ok&&=eq(v.raw,i*m,a.raw,x*m,m);for(const k in v.stacks)ok&&=eq(v.stacks[k],i*ns,a.stacks[k],x*ns,ns)}
  for(let y=0;y<ny;y++){const i=y*nx+7;ok&&=eq(v.raw,i*m,c.raw,y*m,m);for(const k in v.stacks)ok&&=eq(v.stacks[k],i*ns,c.stacks[k],y*ns,ns)}
  return {ok,nx,ny,energy:v.raw.some(x=>Math.abs(x)>.02)};
 });assert.deepEqual(same,{ok:true,nx,ny,energy:true});
 // The streamed file: order, numbers, positions and samples.
 const f=segy(streamed);assert.equal(f.n,nx*ny*12);assert.ok(streamed.length>0);
 const want=await p.evaluate(()=>{const v=studioPrestackLine.line,i=3*v.grid.nx+4,k=6,c=v.c,q=geom(c,4,3,0);return {t:i*v.o.count+k,data:[...v.raw.subarray((i*v.o.count+k)*v.o.ns,(i*v.o.count+k+1)*v.o.ns)].map(x=>Number.isFinite(x)?x:0),il:c.il+3*c.step,xl:c.xl+4*c.step,offset:Math.round(v.o.max*k/11),i,q:[q.il,q.xl]}});
 assert.deepEqual([want.il,want.xl],want.q);assert.deepEqual([...f.trace(want.t)],want.data);assert.deepEqual([f.int(want.t,189),f.int(want.t,193),f.int(want.t,37),f.int(want.t,21),f.int(want.t,1)],[want.il,want.xl,want.offset,want.i+1,want.t+1]);
 // Saving afterwards gives the same file, also when the gathers did not stay in memory.
 assert.ok(streamed.equals(await saved(()=>p.click('#plSegy'))));await done();
 await p.evaluate(()=>{const f=window.allocation=studioCheckAllocation;window.studioCheckAllocation=function(...a){if(a[1]==='Prestack line')throw Error('full');return f.apply(this,a)}});
 const again=await saved(async()=>{status=await run()});assert.match(status,/Stacks are in memory/);assert.ok(streamed.equals(again));assert.equal(await p.evaluate(()=>studioPrestackLine.line.raw),null);
 assert.ok(streamed.equals(await saved(()=>p.click('#plSegy'))));await done();
 assert.ok(await p.evaluate(()=>{const g=studioPrestackLine.gather(studioPrestackLine.pick.i);return g.gather.some(x=>Math.abs(x)>.02)}));await p.evaluate(()=>{window.studioCheckAllocation=allocation});
 // The volume of a derived section.
 await p.click('[data-view=fluid]');const v=segy(await saved(()=>p.click('#plStack')));await done();assert.equal(v.n,nx*ny);
 const line=await p.evaluate(()=>{const at=studioPrestackLine.value('fluid'),{nx}=studioPrestackLine.line.grid,ns=studioPrestackLine.line.o.ns,i=9*nx+3;return {i,data:[...Float32Array.from({length:ns},(_,j)=>at(i,j))]}});
 assert.deepEqual([...v.trace(line.i)],line.data);assert.ok(line.data.some(x=>x));const start=await p.evaluate(()=>[D.c.il,D.c.xl,D.c.step]);assert.deepEqual([v.int(line.i,189),v.int(line.i,193)],[start[0]+9*start[2],start[1]+3*start[2]]);
 // The table has a row for each reflector of each gather.
 const rows=(await saved(()=>p.click('#plCsv'))).toString().trim().split('\n');await done();const cells=rows.slice(1).map(r=>r.split(','));assert.equal(new Set(cells.map(r=>r[0]+' '+r[1])).size,nx*ny);assert.ok(cells.every(r=>r.length===12));
 // The time map follows one interface over the dome, in both directions.
 await p.selectOption('#plLow','time');await p.waitForFunction(()=>studioPrestackLine.map?.length);
 const map=await p.evaluate(async()=>{const L=studioPrestackLine;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const {nx,ny}=L.line.grid,k=L.pick.k,z=L.line.moves[L.pick.i].z[k];let hit=0,far=0;const list=L.follow();for(let i=0;i<nx*ny;i++){if(list[i]<0)continue;hit++;far=Math.max(far,Math.abs(L.map[i]-1000*L.line.moves[i].t0[list[i]]))}return {hit:hit/(nx*ny),far,z,lo:Math.min(...L.map.filter(Number.isFinite)),hi:Math.max(...L.map.filter(Number.isFinite))}});
 assert.ok(map.hit>.95,JSON.stringify(map));assert.ok(map.far<.01&&map.hi>map.lo+20,JSON.stringify(map));
 // Click the map, change the direction and enter a line number.
 const r=await p.locator('#plStrip').boundingBox();await p.mouse.click(r.x+r.width*.25,r.y+r.height*.25);const picked=await p.evaluate(()=>({i:studioPrestackLine.pick.i,nx:studioPrestackLine.line.grid.nx,ny:studioPrestackLine.line.grid.ny}));
 assert.ok(picked.i%picked.nx<picked.nx/2&&Math.floor(picked.i/picked.nx)>picked.ny/2);
 await p.selectOption('#plSliceWay','crossline');assert.equal(await p.evaluate(()=>studioPrestackLine.row().length),ny);await p.fill('#plSliceAt',String(start[1]+11*start[2]));await p.press('#plSliceAt','Enter');assert.equal(await p.evaluate(()=>studioPrestackLine.pick.i%studioPrestackLine.line.grid.nx),11);
 for(const k of ['slice','value','gathers'])await p.selectOption('#plLow',k);await p.waitForTimeout(100);
 // Part of the survey with a step.
 await set({plWrite:false,plStep:3,plFrom:start[1]+2*start[2],plTo:start[1]+14*start[2],plFromY:start[0]+start[2],plToY:start[0]+8*start[2]});await run();assert.deepEqual(await p.evaluate(()=>[studioPrestackLine.line.grid,studioPrestackLine.line.places.at(-1)]),[{nx:5,ny:3},{x:14,y:7}]);
 // A stopped run keeps whole inlines and a readable file.
 await set({plStep:1,plFrom:start[1],plTo:start[1]+(nx-1)*start[2],plFromY:start[0],plToY:start[0]+(ny-1)*start[2],plCount:121,plDt:1,plWrite:true});
 const part=await saved(async()=>{await p.click('#plRun');await p.waitForFunction(n=>studioPrestackLine.line?.done>n,2*nx,{polling:5});await p.click('#plStop')});status=await done();assert.match(status,/^Stopped\./);
 const kept=await p.evaluate(()=>({...studioPrestackLine.line.grid,n:studioPrestackLine.line.places.length,done:studioPrestackLine.line.done})),h=segy(part);assert.ok(kept.ny>=2&&kept.ny<ny&&kept.nx===nx&&kept.n===kept.nx*kept.ny&&kept.done===kept.n,JSON.stringify(kept));assert.equal(h.n%121,0);assert.ok(h.n/121>=kept.n&&status.includes(`The file holds ${h.n/121} gathers`),status);
 // Bad input, shots, and a line afterwards.
 await set({plToY:99999});assert.match(await p.textContent('#plPlan'),/inlines run from/);await set({plToY:start[0]+(ny-1)*start[2],plSource:'rays'});assert.match(await p.textContent('#plPlan'),/Shots run along inlines/);
 await set({plSource:'local',plWay:'inline',plCount:12,plDt:4});status=await run();assert.match(status,/21 gathers/);assert.equal(await p.evaluate(()=>studioPrestackLine.line.grid),null);assert.equal(await p.isVisible('#plLow'),false);
 assert.deepEqual(errors,[]);console.log('Prestack survey passed');
}finally{await b.close()}

// Horizons on real sections in the browser: picks, faults, links, the fit, a new model, 3D surveys, undo and project files.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const near=(a,b,e,m='')=>assert(Math.abs(a-b)<=e,m+' '+a+' against '+b),html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch();
const start=async()=>{
 const p=await browser.newPage({viewport:{width:1600,height:950}}),errors=[];p.errors=errors;p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(30000);await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/');
 p.idle=async()=>{await p.waitForTimeout(150);await p.waitForFunction(()=>D&&!busy&&!liveDirty,null,{timeout:60000});await p.waitForTimeout(120)};await p.idle();
 p.set=v=>p.evaluate(v=>{for(const [k,x] of Object.entries(v)){$(k).value=x;for(const t of ['input','change'])$(k).dispatchEvent(new Event(t,{bubbles:true}))}},v);
 // The present model as a measured line, and the times of its layers under every trace.
 p.record=(name,cross=-1)=>p.evaluate(([name,cross])=>{const {c,arr}=D,n=cross<0?c.nx:c.ny,bin=i=>cross<0?[i,c.ny>>1]:[cross,i],v=new Float32Array(n*c.ns),g=[];for(let i=0;i<n;i++){const [x,y]=bin(i);v.set(arr.subarray((y*c.nx+x)*c.ns,(y*c.nx+x+1)*c.ns).map(q=>1000*q),i*c.ns);g.push(geom(c,x,y,0))}
  window.TRUTH??={};TRUTH[name]=Array.from({length:n},(_,i)=>{const [x,y]=bin(i),b=earthColumn(c,x,y).bounds;if(c.domain==='Depth')return b;const m=studioWellTie.modelTime(c,x,y);return b.map(z=>wellTie.lerp(m.z,m.t,z))});
  studioSections.add({n,ns:c.ns,step:c.domain==='Depth'?c.dz:c.dt,t0:0,values:v,xy:{x:Float64Array.from(g,q=>q.mx),y:Float64Array.from(g,q=>q.my)}},{name,source:'test',domain:c.domain})},[name,cross]);
 p.at=(i,t)=>p.evaluate(([i,t])=>{const s=studioSections.list.find(s=>s.name===$('rsName').value).data,z=studioPlotSizes.get($('rsPlot')),r=$('rsPlot').getBoundingClientRect();return [r.x+54+(i+.5)/s.n*(z.w-64),r.y+22+((t-s.t0)/s.step+.5)/s.ns*(z.h-56)]},[i,t]);
 p.truth=(name,i,k)=>p.evaluate(([n,i,k])=>TRUTH[n][i][k],[name,i,k]);
 p.pick=async(name,k,traces)=>{await p.click('#rhAdd');for(const i of traces)await p.mouse.click(...await p.at(i,await p.truth(name,i,k)))};
 // Largest and median distance between a horizon and the truth, and the share of picked traces.
 p.off=(name,h,k)=>p.evaluate(([name,h,k])=>{const s=studioSections.list.find(s=>s.name===name),a=studioSections.picks(s.horizons[h],s),m=[];a.forEach((j,i)=>{if(j===j)m.push(Math.abs(s.data.t0+j*s.data.step-TRUTH[name][i][k]))});m.sort((x,y)=>x-y);return {median:m[m.length>>1],most:m[Math.floor(m.length*.97)],share:m.length/a.length}},[name,h,k]);
 return p;
};
const open=async p=>{await p.evaluate(()=>studioSections.open());await p.click('[data-rs-tab=horizons]');await p.selectOption('#rsLayout','one');await p.waitForTimeout(150)},horizons=p=>p.evaluate(()=>studioSections.horizons);
// Largest distance between the present model and the recorded times, for one layer.
const model=(p,name,layer,k,rows)=>p.evaluate(([name,layer,k,skip])=>{const c=D.c,s=studioSections.list.find(s=>s.name===name),d=studioSections.data(s),q=realSection.bins(realSection.positions(d,s.place,c),c).at,m=[];for(let i=2;i<d.n-2;i+=3){if(skip&&i>skip[0]&&i<skip[1])continue;const x=q[i]%c.nx,y=Math.floor(q[i]/c.nx),b=earthColumn(c,x,y).bounds[layer];let v=b;if(s.domain==='Time'){const t=studioWellTie.modelTime(c,x,y);v=wellTie.lerp(t.z,t.t,b)}m.push(Math.abs(v-TRUTH[name][i][k]))}return Math.max(...m)},[name,layer,k,rows]);

const line=async()=>{
 const p=await start();await p.set({dim:'2D',lx:6000,dx:20,ns:600,dt:4,domain:'Time',noise:5,structure:'Anticline + fault',relief:220});await p.idle();await p.record('Line');await p.set({structure:'Flat layers',relief:0});await p.idle();await open(p);
 for(const k of [1,2,3])await p.pick('Line',k,[20,150,215]);
 for(const k of [1,2,3]){const q=await p.off('Line',k-1,k);assert(q.median<2&&q.most<5&&q.share>.98,'Horizon '+k+' '+JSON.stringify(q))}
 // Move a pick by dragging, remove it, erase a fault zone and undo.
 const from=await p.at(150,await p.evaluate(()=>studioSections.horizons[2].seeds[1][1])),to=await p.at(120,await p.truth('Line',120,3));await p.mouse.move(...from);await p.mouse.down();await p.mouse.move((from[0]+to[0])/2,to[1],{steps:3});await p.mouse.move(...to,{steps:3});await p.mouse.up();
 let h=(await horizons(p))[2];assert.equal(h.seeds.length,3);near(h.seeds[1][0],120,1);near(h.seeds[1][1],await p.truth('Line',120,3),4);
 await p.keyboard.down('Alt');await p.mouse.click(...await p.at(h.seeds[1][0],h.seeds[1][1]));await p.keyboard.up('Alt');assert.equal((await horizons(p))[2].seeds.length,2);
 await p.waitForTimeout(800);await p.click('#rhErase');await p.mouse.move(...await p.at(196,900));await p.mouse.down();await p.mouse.move(...await p.at(202,900),{steps:4});await p.mouse.up();h=(await horizons(p))[2];near(h.gaps[0][0],196,1);near(h.gaps[0][1],202,1);let q=await p.off('Line',2,3);assert(q.most<5&&q.share<.99&&q.share>.95);await p.waitForTimeout(800);
 await p.keyboard.press('Escape');assert(await p.evaluate(()=>realWindow.open),'Escape leaves the tool first');assert.equal(await p.getAttribute('#rhErase','aria-pressed'),'false');
 await p.waitForTimeout(500);await p.evaluate(()=>studioProjects.undo());await p.waitForTimeout(300);assert.equal((await horizons(p))[2].gaps.length,0);await p.evaluate(()=>studioProjects.redo());await p.waitForTimeout(300);assert.equal((await horizons(p))[2].gaps.length,1);
 // Settings, and checks of what is typed.
 await p.evaluate(()=>document.querySelector('#rhList [role=option]').click());await p.fill('#rhName','Top chalk');await p.locator('#rhName').blur();await p.selectOption('#rhEvent','trough');assert(Math.abs((await horizons(p))[0].seeds[0][1]-await p.truth('Line',20,1))>8);await p.selectOption('#rhEvent','peak');await p.fill('#rhLimit','3');await p.locator('#rhLimit').blur();assert.match(await p.textContent('#rsStatus'),/from 0 to 1/);assert.equal((await horizons(p))[0].name,'Top chalk');await p.evaluate(()=>{$('rhLimit').value=.7});
 // Links and fit: the layers take the picked times, velocities stay, and the synthetic comes closer.
 const before=await p.evaluate(()=>({r:studioSections.result.r,v:D.c.layers.map(l=>l[1])}));await p.click('#rhLink');assert.deepEqual((await horizons(p)).map(h=>h.layer),[2,3,4]);await p.click('#rhFit');await p.idle();
 for(const k of [1,2,3]){const e=await model(p,'Line',k,k,[188,212]);assert(e<6,'Layer '+k+' '+e)}
 const after=await p.evaluate(()=>({r:studioSections.result.r,v:D.c.layers.map(l=>l[1]),s:D.c.structure}));assert.deepEqual(after.v,before.v);assert.equal(after.s,'Flat layers');assert(after.r>before.r+.2,before.r+' to '+after.r);assert.match(await p.textContent('#rhNote'),/follow fitted/);
 // Workers draw the same model as this page.
 assert(await p.evaluate(()=>{const a=traceBlock(D.c,40,42);let m=0;for(let i=0;i<a.length;i++)m=Math.max(m,Math.abs(a[i]-D.arr[40*D.c.ns+i]));return m<1e-6}));
 // Saved, opened on another page, and shared.
 const wait=p.waitForEvent('download');await p.evaluate(()=>studioProjects.save());const text=String(await readFile(await (await wait).path())),b=await start();await b.setInputFiles('#file',{name:'p.json',mimeType:'application/json',buffer:Buffer.from(text)});await b.waitForFunction(()=>studioSections.list.length===1);await b.idle();
 assert.deepEqual(await b.evaluate(()=>[studioSections.list[0].horizons,val('layerShape')]),await p.evaluate(()=>[studioSections.list[0].horizons,val('layerShape')]));assert.equal(await b.evaluate(()=>earthColumn(D.c,250,0).bounds.join()),await p.evaluate(()=>earthColumn(D.c,250,0).bounds.join()));
 const bad=JSON.parse(text);bad.layerShape='{"list":[{"z":-1,"at":[]}]}';await b.setInputFiles('#file',{name:'b.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bad))});await b.waitForFunction(()=>/Invalid layer shape/.test($('status').textContent));delete bad.layerShape;await b.setInputFiles('#file',{name:'o.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bad))});await b.waitForFunction(()=>val('layerShape')==='');assert.deepEqual(b.errors,[]);await b.close();
 const csv=p.waitForEvent('download');await p.click('#rhCsv');const rows=String(await readFile(await (await csv).path())).trim().split('\n');assert.match(rows[0],/twt_ms/);assert(rows.length>850);assert.match(rows[1],/"Line","Top chalk",1,/);
 // A new model with one layer below each horizon, then flat again.
 await p.click('#rhBuild');await p.idle();assert.equal(await p.evaluate(()=>D.c.layers.length),4);assert.deepEqual((await horizons(p)).map(h=>h.layer),[2,3,4]);for(const k of [1,2,3]){const e=await model(p,'Line',k,k,[188,212]);assert(e<6,'New layer '+k+' '+e)}
 await p.click('#rhClear');await p.idle();assert.equal(await p.evaluate(()=>{const b=x=>earthColumn(D.c,x,0).bounds[2];return b(10)-b(250)}),0);
 assert.deepEqual(p.errors,[]);await p.close();
};
// Two crossing lines of a 3D survey in depth: the surface honours both.
const cube=async()=>{
 const p=await start();await p.set({dim:'3D',lx:2400,dx:40,ny:41,dy:40,ly:1600,domain:'Depth',noise:0,structure:'Dome',relief:200});await p.idle();await p.record('Inline');await p.record('Crossline',30);await p.set({structure:'Flat layers',relief:0});await p.idle();await open(p);
 const shape=await p.evaluate(()=>[D.c.nx,D.c.ny]);
 for(const [name,n] of [['Inline',shape[0]],['Crossline',shape[1]]]){await p.locator('#rsList [role=option]',{hasText:name}).click();for(const k of [1,2]){await p.pick(name,k,[4,n>>1,n-5]);await p.selectOption('#rhLayer',String(k+1))}}
 await p.click('#rhFit');await p.idle();for(const name of ['Inline','Crossline'])for(const k of [1,2]){const e=await model(p,name,k,k);assert(e<14,name+' '+k+' '+e)}
 // Blocked where the layers are not in the table.
 await p.evaluate(()=>{$('geoHistory').value=JSON.stringify(geologyHistory.scenario('Salt basin with diapirs',config(true)));setupChanged($('geoHistory'))});await p.idle();await p.click('#rhFit');assert.match(await p.textContent('#rsStatus'),/geology builder/);
 assert.deepEqual(p.errors,[]);await p.close();
};
const results=await Promise.allSettled([line(),cube()]);await browser.close();for(const r of results)if(r.status==='rejected'){console.error(r.reason);process.exitCode=1}
if(!process.exitCode)console.log('Horizons on real sections passed');

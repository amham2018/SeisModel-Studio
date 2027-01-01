// Wells in the project: drawing, deviated logs, tie, undo, project files and recovery.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const near=(a,b,e,m='')=>assert(Math.abs(a-b)<=e,m+' '+a+' against '+b),html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch();
const open=async()=>{const p=await browser.newPage({viewport:{width:1600,height:950}}),errors=[];p.errors=errors;p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(60000);await p.addInitScript(()=>{if(window!==top)return;try{localStorage['seismodel.space.v1']??='{"first":false,"wide":false}'}catch{}});await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/');await idle(p);return p},idle=p=>p.waitForFunction(()=>D&&!busy&&!liveDirty);
const set=(p,v)=>p.evaluate(v=>{for(const [k,x] of Object.entries(v)){$(k).value=x;for(const t of ['input','change'])$(k).dispatchEvent(new Event(t,{bubbles:true}))}},v),saved=async(p,act)=>{const w=p.waitForEvent('download');await act();return readFile(await (await w).path())};
try{
 const p=await open();await set(p,{dim:'3D',ny:21,dy:50,domain:'Time',az:30,noise:0});await idle(p);
 // Map coordinates agree with the survey geometry, for any direction of the line.
 await p.evaluate(()=>studioWells.open());await p.click('#wlNew');
 const spot=await p.evaluate(()=>{const c=D.c,w=studioWells.list[0],out=[];for(const [i,j] of [[0,0],[17,5],[c.nx-1,c.ny-1]]){const q=geom(c,i,j,0),s=studioWells.spot({...w,x:q.mx,y:q.my},0,c);out.push(s.u/c.dx-i,s.v/c.dy-j)}return out});spot.forEach(v=>near(v,0,1e-6,'position'));
 // A deviated well along the line, by typing in the window. Azimuth 30 is the direction of the line.
 const fill=async(id,v)=>{await p.fill('#'+id,v);await p.locator('#'+id).blur()};
 await p.evaluate(()=>{const c=D.c,q=geom(c,Math.round(c.nx*.3),10,0);window.well0=[q.mx,q.my]});const [x,y]=await p.evaluate(()=>well0);
 await fill('wlName','Alpha <1>');await fill('wlX',String(x));await fill('wlY',String(y));await fill('wlKB','25');await fill('wlSurvey','MD INC AZI\n0 0 30\n400 0 30\n900 40 30\n1600 40 30');await fill('wlTopsText','Top A 700\nTop B 1200');
 const w=await p.evaluate(()=>studioWells.list[0]);assert.equal(w.name,'Alpha <1>');assert.equal(w.survey.length,4);assert.deepEqual(w.tops,[['Top A',700],['Top B',1200]]);
 const end=await p.evaluate(()=>{const s=studioWells.spot(studioWells.list[0],1600);return [s.u-Math.round(D.c.nx*.3)*D.c.dx,s.v-10*D.c.dy,s.z]}),r=500/(40*Math.PI/180),a=40*Math.PI/180;
 near(end[0],r*(1-Math.cos(a))+700*Math.sin(a),1e-3,'reach');near(end[1],0,1e-3,'along the line');near(end[2],400+r*Math.sin(a)+700*Math.cos(a)-25,1e-3,'vertical depth');
 // A wrong table is refused and the well keeps its path.
 await fill('wlSurvey','0 0 0\n0 10 0');assert.match(await p.textContent('#wlStatus'),/depth increasing/);assert.equal(await p.evaluate(()=>studioWells.list[0].survey.length),4);await p.evaluate(()=>{$('wlSurvey').value=studioWells.list[0].survey.map(r=>r.join(' ')).join('\n')});
 // The log is the earth model along the path.
 await p.click('#wlModelLog');const off=await p.evaluate(()=>{const c=D.c,w=studioWells.list[0],a=studioWells.curves(w);let worst=0;for(let i=0;i<a.depth.length;i+=37){const s=studioWells.spot(w,a.depth[i]),b=studioWells.bin(s,c);worst=Math.max(worst,Math.abs(a.velocity[i]-earthProperty('velocity',c,earthColumn(c,b.x,b.y),s.z)))}return [worst,a.depth.length]});assert(off[0]<.01&&off[1]>1000,String(off));
 // Tops table, map and both sections.
 assert.equal(await p.locator('#wlRows tr').count(),2);assert.match(await p.locator('#wlRows tr').first().textContent(),/Top A700\.0.*Layer \d+/);
 await p.click('#wlClose');await set(p,{iy:10});await p.waitForFunction(()=>document.querySelectorAll('svg.wlLayer path').length>4);
 const drawn=()=>p.evaluate(()=>[...document.querySelectorAll('svg.wlLayer')].map(s=>s.textContent));for(const t of await drawn())assert(t.includes('Alpha <1>')&&t.includes('Top A')&&t.includes('Top B'),t);
 await set(p,{iy:0});await p.evaluate(()=>studioWells.open());await p.fill('#wlReach','100');await p.locator('#wlReach').blur();await p.click('#wlClose');await p.waitForFunction(()=>![...document.querySelectorAll('svg.wlLayer')].some(s=>s.textContent));
 // The path in the picture passes the model bin the geometry gives, on a time slice too.
 await set(p,{iy:10,display:'Time slice'});await p.waitForFunction(()=>$('view').parentElement.querySelector('svg.wlLayer').textContent.includes('Alpha'));await set(p,{display:'Inline section'});
 // Tie: the trace follows the path, so the log from the model fits. One trace at the middle fits less.
 await p.evaluate(()=>studioWells.open());await p.click('#wlTie');await p.waitForFunction(()=>studioWellTie.state.out?.r!==undefined);
 const tie=await p.evaluate(()=>({r:studioWellTie.state.out.r,note:$('wtSeisNote').textContent,kb:[$('wtKB').value,$('wtKB').disabled],lag:studioWellTie.state.out.best.lag}));assert.match(tie.note,/follows the deviated path/);assert(tie.r>.85&&tie.lag===0,'tie '+JSON.stringify(tie));
 const single=await p.evaluate(()=>{const c=D.c,{out}=studioWellTie.state,x=(num('wtXL')-c.xl)/c.step,y=(num('wtIL')-c.il)/c.step,o=(y*c.nx+x)*c.ns;return wellTie.correlate(out.synthetic,Float64Array.from(D.arr.subarray(o,o+c.ns)),out.window.from,out.window.to)});assert(single<tie.r-.1,'One trace '+single+' against '+tie.r);assert.deepEqual(tie.kb,['25',true]);
 await p.fill('#wtShift','6');await p.waitForTimeout(500);await p.click('#wtStore');const kept=await p.evaluate(()=>studioWells.list[0].tie);assert.equal(kept.shift,6);
 near(await p.evaluate(()=>{const w=studioWells.list[0],s=studioWells.spot(w,1000);return studioWells.twt(w,s)-studioWells.twt({...w,tie:null},s)}),6,2.5,'tied time');await p.click('#wtClose');
 // Undo and redo of wells leave the model alone.
 await p.waitForTimeout(600);const run=await p.evaluate(()=>{window.before=D;studioWells.open();$('wlRemove').click();$('wlClose').click();return studioWells.list.length});assert.equal(run,0);await p.waitForTimeout(600);await p.evaluate(()=>studioProjects.undo());await p.waitForFunction(()=>studioWells.list.length===1);
 assert.deepEqual(await p.evaluate(()=>[D===before,studioWells.list[0].tie.shift,studioWells.curves(studioWells.list[0]).depth.length]),[true,6,off[1]]);assert(!await p.evaluate(()=>liveDirty));
 // LAS out and in again, with position and reference elevation.
 const las=await saved(p,async()=>{await p.evaluate(()=>{studioWells.open()});await p.click('#wlSaveLog')});
 await p.setInputFiles('#wlFiles',[{name:'beta.las',mimeType:'text/plain',buffer:Buffer.from(String(las).replace('Alpha <1>','Beta     '))},{name:'bad.las',mimeType:'text/plain',buffer:Buffer.from('nothing')}]);await p.waitForFunction(()=>/Not read: bad\.las/.test($('wlStatus').textContent));
 const beta=await p.evaluate(()=>{const [a,b]=studioWells.list,u=studioWells.curves(a),v=studioWells.curves(b);return {name:b.name,at:[a.x-b.x,a.y-b.y,a.kb-b.kb],worst:Math.max(...u.velocity.map((q,i)=>Math.abs(q-v.velocity[i])))}});assert.equal(beta.name,'Beta');beta.at.forEach(v=>near(v,0,1e-6));assert(beta.worst<.006,'LAS '+beta.worst);
 const csv=String(await saved(p,()=>p.click('#wlExport')));assert.equal(csv.trim().split('\n').length,3);assert.match(csv,/^well,top,md_m/);await p.click('#wlClose');
 // Project file and links: the file holds the logs, a new page gives the same wells, and a link leaves them out.
 await p.waitForTimeout(600);const file=await saved(p,()=>p.evaluate(()=>studioProjects.save())),state=q=>q.evaluate(()=>studioWells.list.map(w=>({...w,log:w.log&&{...w.log}})));const q=await open();await q.setInputFiles('#file',{name:'wells.json',mimeType:'application/json',buffer:file});await q.waitForFunction(()=>studioWells.list.length===2);await idle(q);assert.deepEqual(await state(q),await state(p));
 assert(!(await p.evaluate(()=>studioProjects.capture())).includes('"velocity":"'),'The journal must stay small');
 await p.evaluate(()=>studioShare.open());await p.waitForFunction(()=>$('shLink').value);assert((await p.inputValue('#shLink')).length<1500);
 // Opening another project removes the wells. A damaged one changes nothing.
 const bad=JSON.parse(file);bad.wells.list[0].log.n=5;await q.setInputFiles('#file',{name:'bad.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bad))});await q.waitForFunction(()=>/Check well 1/.test($('status').textContent));assert.equal((await state(q)).length,2);
 const none=JSON.parse(file);delete none.wells;await q.setInputFiles('#file',{name:'none.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(none))});await q.waitForFunction(()=>studioWells.list.length===0);
 // Local recovery holds the logs as well.
 await p.waitForTimeout(500);const local=await p.evaluate(async()=>{const e=await new Promise((ok,no)=>{const r=indexedDB.open('seismodel-studio-projects',1);r.onsuccess=()=>{const g=r.result.transaction('models').objectStore('models').getAll();g.onsuccess=()=>ok(g.result);g.onerror=no}});return e.some(t=>t.includes('"velocity":"'))});assert(local,'Recovery copy without logs');
 assert.deepEqual(p.errors,[]);assert.deepEqual(q.errors,[]);console.log('Wells passed, tie correlation '+tie.r.toFixed(3));
}finally{await browser.close()}

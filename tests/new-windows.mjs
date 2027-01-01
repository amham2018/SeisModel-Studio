// Start page, basin through time, movies, and shots that fit their model.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch(),errors=[];
const start=async()=>{const p=await browser.newPage({viewport:{width:1500,height:900},reducedMotion:'reduce'});p.setDefaultTimeout(90000);p.on('pageerror',e=>errors.push(e.message));await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/');await p.waitForFunction(()=>D&&!busy&&!liveDirty);return p};
const set=(p,id,v)=>p.evaluate(([id,v])=>{const e=$(id);e.value=v;for(const t of ['input','change'])e.dispatchEvent(new Event(t,{bubbles:true}))},[id,v]),colours=(p,s)=>p.locator(s).evaluate(cv=>{const d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data,q=new Set();for(let i=0;i<d.length;i+=1604)q.add(d[i]<<16|d[i+1]<<8|d[i+2]);return q.size}),image=(p,s)=>p.locator(s).evaluate(c=>c.toDataURL());
async function home(){
 const p=await start();assert(!await p.evaluate(()=>studioHome.box.open),'A script does not get the start page');await p.evaluate(()=>studioMenu.run('Start page'));assert.equal(await p.locator('#hmShows button').count(),9);assert(await p.evaluate(()=>[...document.querySelectorAll('#hmShows img')].every(i=>i.naturalWidth>300)));
 await p.uncheck('#hmKeep');assert.equal(await p.evaluate(()=>localStorage.getItem('seismodel.home')),'off');
 // An example builds its earth and opens its window. The model that was changed is then a recent project.
 await p.locator('#hmShows button',{hasText:'field data'}).click();await p.waitForFunction(()=>$('kindsWindow').open&&!studioHome.box.open);assert.match(await p.evaluate(()=>D.c.importGrid.name),/Delta/);await p.evaluate(()=>studioProjects.flush());await p.waitForTimeout(400);
 await p.evaluate(()=>studioHome.open());await p.locator('#hmRecent button').first().click();await p.waitForFunction(()=>!studioHome.box.open&&D&&!busy&&/Delta/.test(D.c.importGrid?.name||''));await p.close();
}
async function basin(){
 const p=await start();await p.evaluate(()=>studioMenu.run('Basin through time'));const grown=n=>p.waitForFunction(n=>studioBasin.run&&!$('btRun').disabled&&(studioBasin.run.ny>1)===n,n);await grown(false);
 assert(await colours(p,'#btSection')>12);await p.waitForTimeout(400);const rocks=await image(p,'#btSection');const until=async same=>{for(let i=0;i<40;i++){if((await image(p,'#btSection')===rocks)===same)return;await p.waitForTimeout(100)}assert.fail('The section was not drawn again')};await set(p,'btFace','seismic');await until(false);await set(p,'btFace','rocks');await until(true);
 await set(p,'btAt',60);await until(false);await p.evaluate(()=>studioBasin.pick('chart'));assert(await colours(p,'#btChart')>8);
 // The block needs a volume and makes it by itself. Dragging turns it, and Cut opens it.
 await p.evaluate(()=>studioBasin.pick('block'));await grown(true);assert.equal(await p.inputValue('#btShape'),'volume');await p.waitForTimeout(200);const a=await image(p,'#btBlock'),r=await p.locator('#btBlock').boundingBox();assert(await colours(p,'#btBlock')>40);await p.mouse.move(r.x+400,r.y+200);await p.mouse.down();await p.mouse.move(r.x+500,r.y+210,{steps:3});await p.mouse.up();await p.waitForTimeout(100);const b=await image(p,'#btBlock');assert.notEqual(a,b);await set(p,'btCut',50);await p.waitForTimeout(100);assert.notEqual(await image(p,'#btBlock'),b);
 await p.evaluate(()=>studioBasin.pick('map'));assert(await colours(p,'#btMap')>20);await p.evaluate(()=>studioBasin.pick('seismic'));await p.waitForFunction(()=>/Hz/.test($('btSeis').getAttribute('aria-label')||'')||studioBasin.run);
 // Oil and gas: a basin with a source rock, its burial, and the bright sands in the seismic.
 await p.evaluate(()=>studioBasin.demo('oil','charge'));await p.waitForFunction(()=>studioBasin.made?.found);await p.waitForTimeout(200);assert(await colours(p,'#cgSection')>10&&await colours(p,'#cgBurial')>40);assert.match(await p.textContent('#basinWindow'),/is in traps/);const oil=await image(p,'#cgSection');await set(p,'cgShow','ripe');assert.notEqual(await image(p,'#cgSection'),oil);const b0=await image(p,'#cgBurial'),cs=await p.locator('#cgSection').boundingBox();await p.mouse.click(cs.x+cs.width*.9,cs.y+80);await p.waitForTimeout(100);assert.notEqual(await image(p,'#cgBurial'),b0);await p.evaluate(()=>studioBasin.demo('shelf','block'));await grown(true);
 // Its movie as a GIF, then the basin as the earth of the project.
 await p.evaluate(()=>studioBasin.pick('block'));await p.click('#btMovie');await p.waitForFunction(()=>studioMovies.film?.count>50);assert.equal(await p.inputValue('#mvScene'),'block');await set(p,'mvShape','square');const [file]=await Promise.all([p.waitForEvent('download',{timeout:200000}),p.click('#mvGif')]),gif=await readFile(await file.path());assert.equal(gif.toString('latin1',0,6),'GIF89a');assert(gif.length>2e5);
 await p.evaluate(()=>{studioMovies.box.close();studioBasin.open()});await p.evaluate(()=>studioBasin.use());assert(await p.evaluate(()=>D.c.importGrid.rocks.length===D.c.importGrid.values.length&&D.c.ny>1));await p.close();
}
async function films(){
 // Bands of an earth, and the wave of a shot, in both looks.
 const p=await start();await p.evaluate(()=>studioEarthLibrary.build('grown-minibasins',{detail:'Quick',section:'convolution'}));await p.evaluate(()=>studioMovies.open('bands'));await p.waitForFunction(()=>studioMovies.film?.count===48);assert(await colours(p,'#mvView')>40);const a=await image(p,'#mvView');await set(p,'mvLook','paper');assert.notEqual(await image(p,'#mvView'),a);
 await set(p,'mvScene','waves');await p.waitForFunction(()=>/Shoot the model first/.test($('mvNote').textContent));await p.evaluate(()=>studioMovies.box.close());await p.close();
}
async function shots(){
 // A regional line starts with a frequency that fits. A larger one offers the highest that does.
 const p=await start();await p.evaluate(()=>{studioStart.open();$('stRegion').click()});await p.waitForFunction(()=>D?.c.regional&&!busy&&!liveDirty);await p.evaluate(()=>studioWaveLab.open());assert(await p.isEnabled('#waveRun'));assert(Number(await p.inputValue('#waveFreq'))<15);assert(Number(await p.inputValue('#waveRecord'))>=5);
 await set(p,'waveFreq',30);assert(await p.isDisabled('#waveRun'));await p.click('#waveFit');assert(await p.isEnabled('#waveRun'));const f=Number(await p.inputValue('#waveFreq'));assert(f>=5&&f<30);await set(p,'waveFreq',f+1);assert(await p.isDisabled('#waveRun'),'The offer is the highest whole number');await p.close();
}
const done=await Promise.allSettled([home(),basin(),films(),shots()]);await browser.close();for(const d of done)if(d.status==='rejected')console.log(d.reason.stack.split('\n').slice(0,6).join('\n'));assert.deepEqual(errors,[]);assert(done.every(d=>d.status==='fulfilled'));console.log('Start page, basin, movies and fitting shots passed');

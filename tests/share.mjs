// Links, example links, pictures, run reports, citation and project files with their grid.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gzipSync,gunzipSync,deflateRawSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
const html=await readFile(new URL('../index.html',import.meta.url)),version=(await readFile(new URL('../src/version.txt',import.meta.url),'utf8')).trim(),browser=await chromium.launch();
// The base of every link that was ever shared. A new version must not touch it.
assert.equal(createHash('sha256').update(await readFile(new URL('../src/share-base.json',import.meta.url))).digest('hex'),'b7fe94bb4b068d56cad18f8a3a2dec02e094ba5833d401117a48424fec85779a');
const ready=p=>p.waitForFunction(()=>D&&!busy&&!liveDirty,null,{timeout:60000});
const open=async(path='')=>{
 const context=await browser.newContext({viewport:{width:1500,height:900},permissions:['clipboard-read','clipboard-write']}),p=await context.newPage(),errors=[];p.setDefaultTimeout(30000);p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/'+path);await ready(p);return {p,errors,close:()=>context.close()};
};
const model=p=>p.evaluate(()=>{const o=JSON.parse(studioProjects.capture());for(const k of ['libraryId','interpretation','bookmarks'])delete o[k];return o}),samples=p=>p.evaluate(async()=>{const d=await crypto.subtle.digest('SHA-256',D.arr);return [...new Uint8Array(d)].map(v=>v.toString(16).padStart(2,'0')).join('')});
const save=async(p,action)=>{const wait=p.waitForEvent('download');await action();const d=await wait;return [d.suggestedFilename(),await readFile(await d.path())]};
async function links(){
 const {p,errors,close}=await open();
 await p.evaluate(()=>studioMenu.functions.Project.find(a=>a[0]==='Share and cite')[2]());await p.waitForFunction(()=>$('shLink').value);assert((await p.inputValue('#shLink')).length<300,'The default model has a short link');await p.click('#shClose');
 await p.evaluate(()=>{$('structure').value='Flat layers';$('structure').dispatchEvent(new Event('change',{bubbles:true}));$('geoHistory').value=JSON.stringify(geologyHistory.scenario('Salt basin with diapirs',config(true)));$('freq').value=31;$('noise').value=7;labFaults.push({x:1500,y:0,strike:0,dip:60,throw:60,width:0});document.dispatchEvent(new Event('seismodel-objects'));setupChanged($('freq'))});await p.waitForTimeout(700);await ready(p);
 await p.evaluate(()=>studioShare.open());await p.waitForFunction(()=>$('shLink').value);const url=await p.inputValue('#shLink');assert.match(url,/^https:\/\/amham2018\.github\.io\/SeisModel-Studio\/online\.html#m1=[\w-]+$/);assert(url.length<4000,'Link length '+url.length);
 await p.click('#shCopyLink');await p.waitForFunction(()=>/copied/.test($('shNote').textContent));assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),url);
 // The other side gets the same settings and the same samples.
 const other=await open('online.html'+url.slice(url.indexOf('#')));await other.p.waitForFunction(()=>/from the link|Complete/.test($('status').textContent)&&D?.c.freq===31&&!busy&&!liveDirty);assert.deepEqual(await model(other.p),await model(p));assert.equal(await samples(other.p),await samples(p));assert.deepEqual(other.errors,[]);
 // A second link in the same tab.
 const first=await other.p.evaluate(async()=>{const o={freq:18,projectName:'Second'};const s=new Blob([JSON.stringify(o)]).stream().pipeThrough(new CompressionStream('deflate-raw'));location.hash='m1='+btoa(String.fromCharCode(...new Uint8Array(await new Response(s).arrayBuffer()))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')});await other.p.waitForFunction(()=>D?.c.freq===18&&!busy&&!liveDirty);assert.equal(await other.p.evaluate(()=>studioProjects.identity().projectName),'Second');await other.close();
 // Picture, report and citation.
 const [png,image]=await save(p,()=>p.click('#shSavePicture'));assert.match(png,/\.png$/);assert(image.readUInt32BE(16)>1200&&image.readUInt32BE(20)>900);
 const tall=()=>p.evaluate(()=>$('shPicture').height),a=await tall();await p.click('#shCredit');assert(await tall()<a);await p.click('#shCredit');
 await p.click('#shCopyPicture');await p.waitForFunction(()=>/Picture copied/.test($('shNote').textContent));
 const [name,report]=await save(p,()=>p.click('#shReport')),text=report.toString(),words=text.replace(/data:image[^"]*/g,'');assert.match(name,/_run_report\.html$/);for(const part of [version,await samples(p),url,'Geological events','Salt','Hamdane'])assert(text.includes(part),'Report holds '+part);assert(/>31</.test(text)&&/>20</.test(text),'Changed settings with their defaults');assert(!/undefined<|>NaN|\[object/.test(words));
 const page=await browser.newPage();await page.setContent(text);assert(await page.evaluate(()=>document.images[0].naturalWidth>1200&&document.querySelectorAll('td').length>60));await page.close();
 await p.click('#shCopyBib');await p.waitForFunction(()=>/BibTeX/.test($('shNote').textContent));assert((await p.evaluate(()=>navigator.clipboard.readText())).includes('version = {'+version+'}'));assert.deepEqual(errors,[]);await close();
}
async function examples(){
 const {p,close}=await open(),names=await p.evaluate(()=>[...studioShare.examples]);assert.equal(names.length,23);await close();
 await Promise.all([names[1],names[9]].map(async([key,title])=>{const {p,errors,close}=await open('online.html?example='+key);await p.waitForFunction(t=>D?.c.geoHistory&&studioProjects.identity().projectName===t&&!busy&&!liveDirty,title);assert.equal(await p.evaluate(()=>D.c.structure),'Flat layers');assert.deepEqual(errors,[]);await close()}));
 // Every example opens through the same path.
 const all=await open();for(const [key,title] of names){await all.p.evaluate(k=>{history.replaceState(null,'','?example='+k);studioShare.arrive.example=false;return studioShare.arrive()},key);assert.equal(await all.p.evaluate(()=>studioProjects.identity().projectName),title,await all.p.textContent('#status'))}await all.close();
}
async function hostile(){
 const code=o=>'#m1='+deflateRawSync(Buffer.from(typeof o==='string'?o:JSON.stringify(o))).toString('base64url'),attack='"><img src=x onerror="window.hit=1">';
 const {p,errors,close}=await open(),before=await model(p),try1=async hash=>{await p.evaluate(h=>{$('status').textContent='';location.hash=h},hash);await p.waitForFunction(()=>/not opened|load error/.test($('status').textContent)).catch(async()=>{throw Error('Accepted '+hash.slice(0,80)+' / '+await p.textContent('#status'))})};
 for(const h of [code({projectName:attack}),code({layers:[[0,attack,2,900]]}),code({layers:attack}),code({[attack]:1}),code({customBodies:[{x:attack}]}),code({freq:-5}),code('[1]'),code('nonsense'),'#m1=AAAA','#m1=%%%',code('{"projectName":"'+'a'.repeat(3e6)+'"}'),code({nx:1e9,lx:1e12})])await try1(h);
 assert.deepEqual(await model(p),before);assert.equal(await p.evaluate(()=>window.hit),undefined);assert.deepEqual(errors,[]);await close();
 const bad=await open('?example=none');await bad.p.waitForFunction(()=>/does not exist/.test($('status').textContent));await bad.close();
}
async function packed(){
 const nx=40,nz=60,grid=Buffer.alloc(4*nx*nz);for(let i=0;i<nx*nz;i++)grid.writeFloatLE(1600+(i%nz)*30+Math.floor(i/nz)*4.5,4*i);
 const head="{'descr': '<f4', 'fortran_order': False, 'shape': ("+nx+", "+nz+"), }",pad=head+' '.repeat(63-(10+head.length)%64)+'\n',npy=Buffer.concat([Buffer.from([147,78,85,77,80,89,1,0,pad.length&255,pad.length>>8]),Buffer.from(pad,'latin1'),grid]);
 const {p,errors,close}=await open();await p.evaluate(()=>{window.studioShell?.parameters(true);$('earthGridTab').click();$('rdImport').closest('details').open=true});await p.setInputFiles('#rdImport',{name:'own.npy',mimeType:'application/octet-stream',buffer:npy});await p.waitForFunction(()=>D?.c.importGrid?.name==='own.npy'&&!busy&&!liveDirty);
 await p.evaluate(()=>{researchGrid={...researchGrid,epsValues:new Float32Array(researchGrid.values.length).fill(.08)};requestLive()});await p.waitForTimeout(500);await ready(p);
 await p.evaluate(()=>studioShare.open());await p.waitForFunction(()=>/project file/.test($('shLinkNote').textContent));assert(await p.isDisabled('#shCopyLink'));await p.click('#shClose');
 const [name,file]=await save(p,()=>p.evaluate(()=>$('wsSave').click()));assert.match(name,/\.seismodel$/);assert(file.length<4*nx*nz*2+20000);
 const other=await open(),load=async(n,buffer)=>{await other.p.evaluate(()=>{$('status').textContent=''});await other.p.setInputFiles('#file',{name:n,mimeType:'application/octet-stream',buffer})};
 // Damaged files change nothing.
 const plain=gunzipSync(file),start=await model(other.p),cut=Buffer.from(plain);cut.writeFloatLE(-1,cut.length-4*nx*nz-4);
 for(const b of [file.subarray(0,file.length>>1),gzipSync(Buffer.from('hello')),gzipSync(plain.subarray(0,plain.length-8)),gzipSync(Buffer.concat([plain,Buffer.alloc(4)])),gzipSync(cut)]){await load('bad.seismodel',b);await other.p.waitForFunction(()=>/load error/.test($('status').textContent))}
 assert.deepEqual(await model(other.p),start);
 await load(name,file);await other.p.waitForFunction(()=>D?.c.importGrid?.name==='own.npy'&&!busy&&!liveDirty);assert.equal(await other.p.locator('#projectRelink').count(),0);
 assert.deepEqual(await other.p.evaluate(()=>[researchGrid.epsValues.length,+researchGrid.epsValues[7].toFixed(3)]),[nx*nz,.08]);assert.deepEqual(await model(other.p),await model(p));assert.equal(await samples(other.p),await samples(p));
 const [json,settings]=await save(p,()=>p.evaluate(()=>$('projectDownload').click()));assert.match(json,/\.json$/);assert.equal(JSON.parse(settings).externalGrid.name,'own.npy');assert.deepEqual([...errors,...other.errors],[]);await other.close();await close();
}
assert((await readFile(new URL('../CITATION.cff',import.meta.url),'utf8')).includes('\nversion: '+version+'\n'));
// What search engines and link previews read.
{const text=html.toString().slice(0,60000);for(const k of ['name="description"','rel="canonical"','property="og:image"','twitter:card'])assert(text.includes(k),k);const data=JSON.parse(text.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1]);assert.equal(data.softwareVersion,version);const social=await readFile(new URL('../docs/social.png',import.meta.url));assert.deepEqual([social.readUInt32BE(16),social.readUInt32BE(20)],[1200,630]);}
try{await Promise.all([links(),packed()]);await Promise.all([examples(),hostile()]);console.log('Links, examples, pictures, reports and project files passed')}finally{await browser.close()}

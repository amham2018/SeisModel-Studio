// Windows only. First looks into the test copy of the program, then starts the real one and watches it from outside.
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {existsSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';
const here=dirname(fileURLToPath(import.meta.url)),wait=ms=>new Promise(r=>setTimeout(r,ms)),version=readFileSync(join(here,'../src/version.txt'),'utf8').trim();
const shell=c=>{const r=spawnSync('powershell',['-NoProfile','-Command',c],{encoding:'utf8',cwd:here});if(r.stderr)console.log(r.stderr.slice(0,600));return r.stdout.trim()};
const picture=name=>shell(`Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $i=New-Object System.Drawing.Bitmap $b.Width,$b.Height; [System.Drawing.Graphics]::FromImage($i).CopyFromScreen(0,0,0,0,$i.Size); $i.Save('shots/${name}.png')`);
// The same picture, small, in the log.
const log=name=>console.log('PICTURE '+name+' '+shell(`Add-Type -AssemblyName System.Drawing; $i=[System.Drawing.Image]::FromFile((Resolve-Path 'shots/${name}.png')); $s=New-Object System.Drawing.Bitmap $i,800,([int](800*$i.Height/$i.Width)); $m=New-Object System.IO.MemoryStream; $s.Save($m,[System.Drawing.Imaging.ImageFormat]::Jpeg); [Convert]::ToBase64String($m.ToArray())`));
const quit=async child=>{const end=new Promise(r=>child.once('exit',r));spawnSync('taskkill',['/PID',String(child.pid)]);await Promise.race([end,wait(8000).then(()=>child.kill())]);await end;await wait(2500);return child.exitCode};
mkdirSync(join(here,'shots'),{recursive:true});
const room=mkdtempSync(join(here,'shots/files-'));process.env.SEISMODEL_TEST_FOLDER=room;process.env.SEISMODEL_TEST_FILE=join(room,'Untitled model.seismodel');
async function look(...files){
 const child=spawn(join(here,'inspect.exe'),files);let browser;
 for(let i=0;i<40&&!browser;i++){await wait(1000);if(child.exitCode!==null)throw Error('The program closed with code '+child.exitCode);browser=await chromium.connectOverCDP('http://127.0.0.1:9333').catch(()=>null)}
 if(!browser){picture('failed');throw Error('The window did not open')}
 let page;for(let i=0;i<40&&!page;i++){page=browser.contexts().flatMap(c=>c.pages()).find(p=>p.url().includes('seismodel-studio.invalid'));if(!page)await wait(500)}
 if(!page){picture('failed');throw Error('No page: '+browser.contexts().flatMap(c=>c.pages()).map(p=>p.url()))}
 await page.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty,null,{timeout:60000}).catch(async e=>{picture('failed');console.log(page.url(),await page.evaluate(()=>document.body?.innerText.slice(0,500)));throw e});
 return {page,stop:async()=>{await browser.close().catch(()=>{});return quit(child)}};
}
let app=await look();const errors=[];app.page.on('pageerror',e=>errors.push(e.message));app.page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
console.log(await app.page.evaluate(()=>[location.href,document.querySelector('meta[name=version]').content,D.c.nx+' traces','secure '+isSecureContext,'webgpu '+!!navigator.gpu].join(', ')));
// Storage, saving to a file, a page with every section, and the regional map work under the content policy.
await app.page.evaluate(()=>localStorage.setItem('desktop-check','kept'));
assert.equal(await app.page.evaluate(()=>new Promise((ok,no)=>{const r=indexedDB.open('desktop-check',1);r.onsuccess=()=>{r.result.close();ok('open')};r.onerror=()=>no(r.error)})),'open');
await app.page.evaluate(()=>document.getElementById('chooseRegional').click());await app.page.waitForFunction(()=>D?.c.regional&&!busy&&!liveDirty,null,{timeout:60000});
await app.page.evaluate(()=>document.getElementById('regionalExpand').click());await wait(1500);picture('regional');log('regional');console.log('View',await app.page.evaluate(async()=>{let n=0;const go=()=>{n++;requestAnimationFrame(go)};requestAnimationFrame(go);await new Promise(r=>setTimeout(r,1000));return [innerWidth,innerHeight,document.visibilityState,n+' frames in a second'].join(', ')}));await app.page.evaluate(()=>document.getElementById('regionalMapDialog').close());
const [wide,screenWide,scale]=await app.page.evaluate(()=>[innerWidth,screen.width,devicePixelRatio]);console.log('Width '+[wide,screenWide,scale]);assert(Math.abs(wide-screenWide)<30,'The page fills the maximised window');assert.equal(scale,1);
assert.deepEqual(errors,[]);
// The language model of the assistant is inside the program, and the larger one may use all cores.
assert.deepEqual(await app.page.evaluate(async()=>{await assistantOwn.load();return [assistantOwn.run('add a 30 m thick gas sand at 4 km, 1800 m deep').steps,crossOriginIsolated,(await fetch('/host/assistant/size').then(r=>r.text())),(await import('/host/assistant/wllama.js')).Wllama.name.length>0]}),[[{do:'add',rock:'gas sand',thick_m:30,depth_m:1800,at_km:4}],true,'0',true]);
// Nothing leaves the page.
const reach=await app.page.evaluate(async()=>{const out={};out.fetch=await fetch('https://example.com/',{mode:'no-cors'}).then(()=>'sent',()=>'refused');out.image=await new Promise(r=>{const i=new Image();i.onload=()=>r('sent');i.onerror=()=>r('refused');i.src='https://example.com/x.png'});out.script=await new Promise(r=>{const s=document.createElement('script');s.onload=()=>r('sent');s.onerror=()=>r('refused');s.src='https://example.com/x.js';document.head.append(s)});out.other=await fetch('/other').then(r=>r.status,()=>'refused');out.beacon=document.documentElement.innerHTML.includes('cloudflareinsights');return out});
assert.deepEqual(reach,{fetch:'refused',image:'refused',script:'refused',other:403,beacon:false});
// A project is a file: saved with its name, written again without a question, opened again, and all bytes of a large export arrive.
const caption=()=>shell(`(Get-Process inspect | Where-Object {$_.MainWindowTitle}).MainWindowTitle`);
assert(await app.page.evaluate(()=>studioProjects.save()),await app.page.evaluate(()=>document.getElementById('status').textContent));
const project=join(room,'Untitled model.seismodel'),first=readFileSync(project);assert(first.length>500);await wait(1500);assert.equal(caption(),'Untitled model - SeisModel Studio '+version);
await app.page.evaluate(async()=>{document.getElementById('projectName').value='Salt test';document.getElementById('projectRename').click()});await wait(1000);assert.equal(caption(),'Salt test* - SeisModel Studio '+version);
assert(await app.page.evaluate(()=>studioProjects.save()));assert(/Salt test/.test(readFileSync(project,'utf8')));
await app.page.evaluate(()=>{const a=new Uint8Array(40e6);for(let i=0;i<a.length;i++)a[i]=i*7+(i>>9);download('large.bin',[a]);download('large.txt',['second'])});
for(let i=0;i<40&&!existsSync(join(room,'large.txt'));i++)await wait(500);const large=readFileSync(join(room,'large.bin'));assert.equal(large.length,40e6);assert(large.every((v,i)=>v===(i*7+(i>>9)&255)),'All bytes');assert.equal(readFileSync(join(room,'large.txt'),'utf8'),'second');
assert.equal(readdirSync(room).filter(n=>n.endsWith('.part')).length,0,'No left pieces');
const back=await app.page.evaluate(async()=>{const list=await studioHost.ask('recent'),f=await studioHost.ask('open').then(l=>studioHost.read(l[0]));let bad='';for(const way of ['read/999/0/10','read/../0/10','begin/999','model/more/9','model/stop/../x'])bad+=(await fetch('/host/'+way,/^b|stop/.test(way)?{method:'POST',body:''}:{})).status+' ';await studioHost.ask('reopen',{index:0,name:'other'}).catch(e=>{bad+=e.message});return [list[0].name,f.size,bad]});
assert.deepEqual(back,['Untitled model.seismodel',readFileSync(project).length,'400 400 400 400 400 The list has changed. Open it again.']);
// 3D waves on all cores: the record in uniform rock is the exact one, w(t − r/v)/(4πr).
const waves=await app.page.evaluate(async()=>{const about=await studioNative.look(),p=volumePlan({width:1000,length:800,depth:800,dx:20,dy:25,vmin:2000,vmax:2000,freq:12,record:.8,sample:4,free:false}),n=p.nx*p.ny*p.nz,on=await studioNative.session(p,{vp:new Float32Array(n).fill(2000),rho:new Float32Array(n).fill(2)}),at=(x,y)=>[Math.round(x/p.hx),Math.round(y/p.hy)],z=Math.round(300/p.hz),[x,y]=at(300,300),receivers=[at(800,300),at(700,600)],begin=performance.now(),r=await on.shot({shot:{x,y,z},receivers,receiverZ:z}),ms=performance.now()-begin;on.close();
 const miss=receivers.map((q,i)=>{const R=Math.hypot((q[0]-x)*p.hx,(q[1]-y)*p.hy);let e=0,s=0;for(let j=0;j<p.ns;j++){const u=(Math.PI*12*(j*.004-R/2000))**2,g=(1-2*u)*Math.exp(-u)/(4*Math.PI*R);e+=(r.traces[i*p.ns+j]-g)**2;s+=g*g}return Math.sqrt(e/s)});return {about,miss,ms,way:on.way,pace:on.pace/1e6}});
console.log('3D engine',JSON.stringify(waves));assert(waves.miss.every(v=>v<.03)&&waves.about.threads>=1&&waves.about.free>1e8);
// Elastic waves in water are the same sound.
const elastic=await app.page.evaluate(async()=>{const p=volumePlan({width:600,length:500,depth:500,dx:20,dy:25,vmin:2000,vmax:2000,freq:10,record:.5,sample:4,free:false,limits:volumeElasticLimits}),n=p.nx*p.ny*p.nz,m=volumeElasticModel(n);for(let i=0;i<p.nx*p.ny;i++)volumeElasticColumn(m,i*p.nz,p.nz,p.hz,()=>[2000,0,2000]);const on=await studioNative.session(p,m),x=p.nx>>2,y=p.ny>>1,z=p.nz>>1,g=Math.round(p.nx*.75),begin=performance.now(),r=await on.shot({shot:{x,y,z,type:'explosion'},receivers:[[g,y]],receiverZ:z}),ms=performance.now()-begin;on.close();const R=(g-x)*p.hx;let e=0,s=0;for(let j=0;j<p.ns;j++){const u=(Math.PI*10*(j*.004-R/2000))**2,w=(1-2*u)*Math.exp(-u)/(4*Math.PI*R);e+=(r.traces[j]-w)**2;s+=w*w}return {miss:Math.sqrt(e/s),ms,pace:on.pace/1e6}});
console.log('3D elastic engine',JSON.stringify(elastic));assert(elastic.miss<.04);
// The text size stays for the next start.
await app.page.evaluate(()=>studioHost.ask('zoom',{value:2}));await wait(800);assert.equal(Math.round(10*await app.page.evaluate(()=>devicePixelRatio)),12);
await wait(6000);await app.stop();
assert(existsSync(join(here,'SeisModel Studio data')),'Settings are beside the program');
app=await look(project);assert.equal(Math.round(10*await app.page.evaluate(()=>devicePixelRatio)),12);await app.page.waitForFunction(()=>studioProjects.identity().projectName==='Salt test',null,{timeout:30000});await app.page.evaluate(()=>studioHost.ask('zoom',{value:0}));await wait(500);assert.equal(await app.page.evaluate(()=>localStorage.getItem('desktop-check')),'kept');await app.stop();
// The real program: finished first model, no open ports, and a normal end.
const child=spawn(join(here,'SeisModel-Studio.exe'));let name='';
for(let i=0;i<60&&!name.endsWith('SeisModel Studio '+version);i++){await wait(1000);name=shell(`(Get-Process -Id ${child.pid}).MainWindowTitle`)}
picture('program');log('program');assert.equal(name,'Untitled model - SeisModel Studio '+version);
const tree=`$all=Get-CimInstance Win32_Process; $ids=@(${child.pid}); for($i=0;$i -lt 5;$i++){$ids+=($all | Where-Object {$ids -contains $_.ParentProcessId}).ProcessId}; $ids=$ids | Sort-Object -Unique; `;
assert.equal(shell(tree+`Get-NetTCPConnection -State Listen | Where-Object {$ids -contains $_.OwningProcess} | ForEach-Object {$_.LocalPort}`),'','No open ports');
assert.equal(shell(`Get-NetTCPConnection | Where-Object {$_.OwningProcess -eq ${child.pid}} | ForEach-Object {$_.RemoteAddress}`),'','The program itself makes no connections');
console.log('WebView2 runtime connections:',shell(tree+`Get-NetTCPConnection -State Established | Where-Object {$ids -contains $_.OwningProcess} | ForEach-Object {$_.RemoteAddress+':'+$_.RemotePort}`)||'none');
assert.equal(await quit(child),0,'Closes normally');console.log('Desktop program passed');process.exit(0);

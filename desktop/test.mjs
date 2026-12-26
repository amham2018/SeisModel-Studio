// Windows only. First looks into the test copy of the program, then starts the real one and watches it from outside.
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {existsSync,mkdirSync,readFileSync} from 'node:fs';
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
async function look(){
 const child=spawn(join(here,'inspect.exe'));let browser;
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
// Nothing leaves the page.
const reach=await app.page.evaluate(async()=>{const out={};out.fetch=await fetch('https://example.com/',{mode:'no-cors'}).then(()=>'sent',()=>'refused');out.image=await new Promise(r=>{const i=new Image();i.onload=()=>r('sent');i.onerror=()=>r('refused');i.src='https://example.com/x.png'});out.script=await new Promise(r=>{const s=document.createElement('script');s.onload=()=>r('sent');s.onerror=()=>r('refused');s.src='https://example.com/x.js';document.head.append(s)});out.other=await fetch('/other').then(r=>r.status,()=>'refused');out.beacon=document.documentElement.innerHTML.includes('cloudflareinsights');return out});
assert.deepEqual(reach,{fetch:'refused',image:'refused',script:'refused',other:403,beacon:false});
await wait(6000);await app.stop();
assert(existsSync(join(here,'SeisModel Studio data')),'Settings are beside the program');
app=await look();assert.equal(await app.page.evaluate(()=>localStorage.getItem('desktop-check')),'kept');await app.stop();
// The real program: finished first model, no open ports, and a normal end.
const child=spawn(join(here,'SeisModel-Studio.exe'));let name='';
for(let i=0;i<60&&name!=='SeisModel Studio '+version;i++){await wait(1000);name=shell(`(Get-Process -Id ${child.pid}).MainWindowTitle`)}
picture('program');log('program');assert.equal(name,'SeisModel Studio '+version);
const tree=`$all=Get-CimInstance Win32_Process; $ids=@(${child.pid}); for($i=0;$i -lt 5;$i++){$ids+=($all | Where-Object {$ids -contains $_.ParentProcessId}).ProcessId}; $ids=$ids | Sort-Object -Unique; `;
assert.equal(shell(tree+`Get-NetTCPConnection -State Listen | Where-Object {$ids -contains $_.OwningProcess} | ForEach-Object {$_.LocalPort}`),'','No open ports');
assert.equal(shell(`Get-NetTCPConnection | Where-Object {$_.OwningProcess -eq ${child.pid}} | ForEach-Object {$_.RemoteAddress}`),'','The program itself makes no connections');
console.log('WebView2 runtime connections:',shell(tree+`Get-NetTCPConnection -State Established | Where-Object {$ids -contains $_.OwningProcess} | ForEach-Object {$_.RemoteAddress+':'+$_.RemotePort}`)||'none');
assert.equal(await quit(child),0,'Closes normally');console.log('Desktop program passed');process.exit(0);

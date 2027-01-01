// The online edition keeps itself and starts again after the server is gone.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const root=new URL('../',import.meta.url),types={html:'text/html',js:'text/javascript',webmanifest:'application/manifest+json',png:'image/png'};
const server=createServer(async(q,r)=>{try{const path=new URL(q.url,'http://x').pathname.slice(1),b=await readFile(new URL(path,root));r.writeHead(200,{'content-type':types[path.split('.').at(-1)]||'application/octet-stream'});r.end(b)}catch{r.writeHead(404);r.end()}});
await new Promise(g=>server.listen(0,g));const address='http://localhost:'+server.address().port+'/online.html?offline',browser=await chromium.launch(),errors=[];
try{
 const c=await browser.newContext(),p=await c.newPage();p.setDefaultTimeout(60000);p.on('pageerror',e=>errors.push(e.message));await p.goto(address);await p.waitForFunction(()=>studioInstall.ready);
 const m=JSON.parse(await readFile(new URL('app.webmanifest',root),'utf8'));for(const i of [...m.icons,...m.screenshots])await readFile(new URL(i.src,root));
 {const q=await c.newCDPSession(p),e=(await q.send('Page.getInstallabilityErrors')).installabilityErrors.filter(e=>e.errorId!=='in-incognito');assert.deepEqual(e,[],'Installs as a program');assert.equal(m.shortcuts.length,4);await p.goto(address.replace('/online.html','/index.html'));await p.waitForFunction(()=>studioInstall.ready);await p.goto(address+'&open=shoot');await p.waitForFunction(()=>document.getElementById('waveLab')?.open||document.querySelector('dialog[open]'));}
 server.closeAllConnections();await new Promise(g=>server.close(g));
 await p.goto(address);await p.waitForFunction(()=>D&&!busy&&!liveDirty);assert(await p.evaluate(()=>D.arr.some(v=>v)),'Seismic without a server');
 await p.evaluate(()=>studioMenu.run('Install and work offline'));await p.waitForFunction(()=>/starts without a connection/.test(document.getElementById('inOffline').textContent));assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Offline start passed');

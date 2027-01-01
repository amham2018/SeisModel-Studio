/* The Install button is in the top bar of every browser, tells what to do there, and starts the install where the browser offers it. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
const W='Mozilla/5.0 (Windows NT 10.0; Win64; x64) ',C='AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',agents={firefox:W.replace(') ','; rv:140.0) ')+'Gecko/20100101 Firefox/140.0',edge:W+C+' Edg/140.0.0.0',chrome:W+C};
try{
 await Promise.all(Object.entries(agents).map(async([kind,userAgent])=>{
  const p=await (await browser.newContext({userAgent,viewport:{width:1300,height:850}})).newPage(),errors=[];p.setDefaultTimeout(60000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port+'/?offline');await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);
  assert(await p.isVisible('#inTop'),kind);await p.click('#inTop');assert(await p.isVisible('#installWindow'));assert.equal(await p.isVisible('#inEdge'),kind==='firefox',kind);assert(await p.isVisible('#inExe'));assert.match(await p.getAttribute('#inExe','href'),/releases\/download\/windows\/SeisModel-Studio-Setup\.exe$/);assert.match(await p.getAttribute('#inPortable','href'),/SeisModel-Studio\.exe$/);assert.match(await p.textContent('#inText'),{firefox:/Open in Edge/,edge:/Install this site as an app/,chrome:/Install page as app/}[kind]);
  if(process.env.SHOT&&kind==='firefox')await p.screenshot({path:process.env.SHOT});
  await p.click('#installWindow .pro-win-close');
  // Where the browser offers the install, one click starts it.
  await p.evaluate(()=>{const e=new Event('beforeinstallprompt',{cancelable:true});window.asked=0;e.prompt=()=>{asked++};e.userChoice=Promise.resolve({outcome:'accepted'});dispatchEvent(e)});await p.click('#inTop');await p.click('#inGo');assert.equal(await p.evaluate(()=>asked),1);assert(await p.isVisible('#inTop'));assert.deepEqual(errors,[]);
 }));
 const p=await browser.newPage();p.setDefaultTimeout(60000);await p.goto('http://localhost:'+server.address().port+'/?open=install');await p.waitForSelector('#installWindow[open]');
 console.log('Install button passed in three browsers');
}finally{await browser.close();server.close()}

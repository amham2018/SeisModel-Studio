// Starts the desktop program on Windows, generates a model, opens the regional map, and checks that settings survive a restart.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {existsSync,readdirSync,mkdirSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';
const here=dirname(fileURLToPath(import.meta.url)),exe=join(here,readdirSync(here).find(f=>f.endsWith('.exe'))),wait=ms=>new Promise(r=>setTimeout(r,ms));
async function start(){
 const child=spawn(exe,{env:{...process.env,WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port=9333'}});let browser;
 for(let i=0;i<60&&!browser;i++){await wait(1000);if(child.exitCode!==null)throw Error('The program closed with code '+child.exitCode);browser=await chromium.connectOverCDP('http://127.0.0.1:9333').catch(()=>null)}
 assert(browser,'The window did not open');const page=browser.contexts()[0].pages()[0];await page.waitForURL(/127\.0\.0\.1:47113/);await page.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty,null,{timeout:90000});
 return {page,stop:async()=>{const end=new Promise(r=>child.once('exit',r));await browser.close().catch(()=>{});child.kill();await end;await wait(3000)}};
}
mkdirSync(join(here,'shots'),{recursive:true});
let app=await start();const errors=[];app.page.on('pageerror',e=>errors.push(e.message));
console.log(await app.page.evaluate(()=>[document.querySelector('meta[name=version]').content,D.c.nx+' traces',innerWidth+' × '+innerHeight,'secure '+isSecureContext].join(', ')));
await app.page.screenshot({path:join(here,'shots/main.png')});
await app.page.evaluate(()=>localStorage.setItem('desktop-check','kept'));
await app.page.evaluate(()=>document.getElementById('chooseRegional').click());await app.page.waitForFunction(()=>D?.c.regional&&!busy&&!liveDirty,null,{timeout:90000});
await app.page.evaluate(()=>document.getElementById('regionalExpand').click());await wait(1500);await app.page.screenshot({path:join(here,'shots/regional.png')});
assert.deepEqual(errors,[]);await wait(6000);await app.stop();
assert(existsSync(join(here,'SeisModel Studio data')),'Settings are beside the program');
app=await start();assert.equal(await app.page.evaluate(()=>localStorage.getItem('desktop-check')),'kept');await app.stop();
console.log('Desktop program passed');process.exit(0);

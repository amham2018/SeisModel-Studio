/* Open any file: every kind reaches its own tool, and unknown files say so. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright'),html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
// 24 traces of 200 samples as a line, or as 4 inlines of 6 crosslines.
function segy(volume){const n=24,ns=200,b=Buffer.alloc(3600+n*(240+4*ns));b.writeInt16BE(4000,3216);b.writeInt16BE(ns,3220);b.writeInt16BE(5,3224);for(let i=0;i<n;i++){const o=3600+i*(240+4*ns);b.writeInt32BE(i+1,o);b.writeInt16BE(ns,o+114);b.writeInt16BE(4000,o+116);const il=volume?Math.floor(i/6):0,xl=volume?i%6:i;b.writeInt32BE(1000+25*xl,o+180);b.writeInt32BE(2000+25*il,o+184);b.writeInt32BE(10+il,o+188);b.writeInt32BE(100+xl,o+192);for(let j=0;j<ns;j++)b.writeFloatBE(Math.sin(j*.4+i*.1),o+240+4*j)}return b}
try{
 const p=await browser.newPage({viewport:{width:1700,height:950}}),errors=[];p.setDefaultTimeout(30000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);await p.waitForTimeout(400);
 const drop=(name,data,type='')=>p.evaluate(async([name,b,type])=>{const t=new DataTransfer();t.items.add(new File([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],name,{type}));for(const k of ['dragenter','dragover','drop'])document.body.dispatchEvent(new DragEvent(k,{dataTransfer:t,bubbles:true,cancelable:true}))},[name,Buffer.from(data).toString('base64'),type]),ways=()=>p.waitForSelector('#oaWays button').then(()=>p.locator('#oaWays button b').allTextContents()),close=()=>p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close()}),pick=t=>p.click('#oaWays button:has-text("'+t+'")');
 await drop('line.sgy',segy(false));assert.deepEqual(await ways(),['Real section','Earth model']);await pick('Real section');await p.waitForFunction(()=>$('realWindow').open&&/24 traces/.test($('riInfo').textContent));await close();
 await drop('cube.segy',segy(true));assert.equal((await ways())[0],'Real 3D volume');await pick('Real 3D volume');await p.waitForFunction(()=>$('volumeWindow').open&&/4 inlines × 6/.test($('voSize').textContent));await close();
 await drop('top.xyz',Array.from({length:60},(_,i)=>[500*(i%10),300*Math.floor(i/10),1200+i].join(' ')).join('\n'));assert((await ways()).includes('Horizons or surfaces'));await pick('Horizons or surfaces');await p.waitForFunction(()=>$('surfaceWindow').open);await close();
 await drop('w.las','~Version\nVERS. 2.0:\nWRAP. NO:\n~Well\nSTRT.M 0:\nSTOP.M 40:\nSTEP.M 10:\nNULL. -999.25:\nWELL. Test-1:\n~Curve\nDEPT.M:\nDT.US/M:\nRHOB.G/C3:\n~A\n'+[0,10,20,30,40].map(z=>z+' 400 2.2').join('\n'));assert.deepEqual(await ways(),['Wells','Well tie']);await pick('Wells');await p.waitForFunction(()=>document.querySelector('dialog[open]'));await close();
 const net=await p.evaluate(()=>JSON.stringify({format:'seismodel-network',version:1,name:'Mine',task:'salt',w:netWeights.salt.w}));await drop('n.json',net);await p.waitForFunction(()=>$('netWindow').open&&$('nnNet').value==='own:Mine');await close();
 const project=await p.evaluate(()=>{studioProjects.flush();const q=JSON.parse(studioProjects.capture());q.freq=31;return JSON.stringify(q)});await drop('a.seismodel',project);await p.waitForFunction(()=>D?.c.freq===31&&!busy);
 await drop('notes.pdf',Buffer.from([37,80,68,70,0,1,2]));await p.waitForFunction(()=>$('openAnyWindow').open&&/not known/.test($('openAnyWindowStatus').textContent));await drop('empty.sgy','');await p.waitForFunction(()=>/is empty/.test($('openAnyWindowStatus').textContent));assert(await p.evaluate(()=>!document.querySelector('#oaVeil:popover-open')));
 assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Open any file passed');

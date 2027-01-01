/* The interactive page: one file without outside parts, values that match the model, swipe, zoom, and the lines of a volume. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';
const html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1500,height:900}}),errors=[];p.setDefaultTimeout(60000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);const calm=()=>p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);await calm();
 const save=async()=>{await p.waitForFunction(()=>studioPage.html&&!ipMake.disabled);const [f]=await Promise.all([p.waitForEvent('download'),p.click('#ipSave')]);return readFileSync(await f.path(),'utf8')};
 await p.evaluate(()=>studioPage.open());await p.waitForFunction(()=>studioPage.html);assert.match(await save(),/Open this model and change it/);await p.evaluate(()=>pageWindow.close());
 await p.evaluate(async()=>{await studioAssistant.ask('Salt dome in 400 m of water')});await calm();await p.evaluate(()=>studioPage.open());await p.fill('#ipTitle','Salt & <b>chalk</b>');await p.fill('#ipText','One </script> two');await p.click('#ipMake');const text=await save();assert(!/<(?:script|link|img)[^>]*(?:src|href)=/i.test(text),'Nothing from outside');
 if(process.env.SAVE_PAGE)writeFileSync(process.env.SAVE_PAGE,text);
 const q=await browser.newPage({viewport:{width:1300,height:800}}),bad=[];q.on('pageerror',e=>bad.push(e.message));q.on('request',r=>/^https?:/.test(r.url())&&bad.push(r.url()));await q.setContent(text);assert.equal(await q.textContent('h1'),'Salt & <b>chalk</b>');assert.match(await q.textContent('header'),/One <\/script> two/);
 const c=q.locator('canvas').first(),b=await c.boundingBox();await q.mouse.move(b.x+52+.55*(b.width-62),b.y+8+.5*(b.height-42));await q.waitForFunction(()=>document.querySelector('output').textContent.includes('km/s'));const said=await q.locator('output').first().textContent(),[,x,z,v,rock]=said.match(/^([\d.]+) km, ([\d.]+) km · ([\d.]+) km\/s · (.+)$/)||assert.fail(said),near=await p.evaluate(([x,z])=>{const g=D.c.importGrid,i=Math.round(x*1000/g.dx),j=Math.floor(z*1000/g.dz),a=[];for(let u=-2;u<=2;u++)for(let w=-2;w<=2;w++){const k=(i+u)*g.nz+j+w;a.push([g.values[k]/1000,earthModels.rocks[g.rocks[k]]])}return a},[+x,+z]);assert(near.some(([a,r])=>Math.abs(a-v)<.012&&r===rock),said);
 const shot=()=>c.evaluate(n=>n.toDataURL().length);const one=await shot();await q.mouse.wheel(0,-600);await q.waitForTimeout(150);assert.notEqual(await shot(),one);await q.click('#whole');await q.click('#swipe');await q.waitForTimeout(200);assert(!await q.locator('section').nth(1).isVisible()&&await q.locator('#over').isVisible());await q.click('#side');assert.deepEqual(bad,[]);await q.close();
 // A volume brings its lines.
 await p.evaluate(()=>{pageWindow.close();return studioEarthLibrary.build('growth-delta',{shape:'volume',detail:'Quick',section:'convolution'})});await calm();await p.evaluate(()=>studioPage.open());await p.waitForFunction(()=>studioPage.html);const d=JSON.parse((await save()).match(/id="data">(.*?)<\/script>/s)[1]);assert(d.panels.every(p=>p.lines>10&&p.lines<=60)&&d.panels.length>=3);assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Interactive page passed');

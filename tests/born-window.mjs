/* The window of Born modeling: an event picked by hand, its gather, the record without it, the way back, files, and what a change discards. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1500,height:900}}),errors=[];p.setDefaultTimeout(60000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port+'/?view=born');
 await p.waitForFunction(()=>studioBorn.grid);assert(await p.evaluate(()=>studioBorn.box.open&&!!studioBorn.box.querySelector('.pro-win')));
 const b=await p.locator('#boA').boundingBox();await p.mouse.move(b.x+b.width*.35,b.y+b.height*.4);await p.mouse.down();await p.mouse.move(b.x+b.width*.55,b.y+b.height*.6,{steps:3});await p.mouse.up();
 const mask=await p.evaluate(()=>studioBorn.grid.bounds);assert(mask[2]>mask[0]&&mask[3]>mask[1]);
 await p.click('#bornWindow [data-tab=shoot]');for(const [k,v] of [['boNodes','2'],['boSpacing','1500'],['boF','7'],['boTime','1.6'],['boOffset','1200'],['boStep','100']])await p.fill('#'+k,v);await p.selectOption('#boEvent','Subtract');await p.click('#boRun');await p.waitForFunction(()=>studioBorn.rows&&!studioBorn.working);
 const sum=await p.evaluate(()=>{const {rows,pair}=studioBorn;let e=0,m=0;rows[0].data.forEach((v,k)=>{e=Math.max(e,Math.abs(v+pair.clean[0].data[k]-pair.full[0].data[k]));m=Math.max(m,Math.abs(pair.full[0].data[k]))});return [e/m,rows[0].data.some(v=>v!==0)]});assert(sum[0]<1e-6&&sum[1]);
 const [file]=await Promise.all([p.waitForEvent('download'),p.click('#boSave')]),size=readFileSync(await file.path()).length,want=await p.evaluate(()=>{const r=studioBorn.rows[0];return 3600+studioBorn.rows.length*r.sx.length*(240+4*r.ns)});assert.equal(file.suggestedFilename(),'event-ISO.sgy');assert.equal(size,want);
 // Migration keeps the image of every node, and one node can be used alone.
 await p.click('#bornWindow [data-tab=image]');await p.click('#boRun');await p.waitForFunction(()=>studioBorn.fit&&!studioBorn.working);assert.equal(await p.evaluate(()=>studioBorn.fit.nodes.length),2);await p.selectOption('#boShow','nodes');assert(await p.isVisible('#boB'));await p.selectOption('#boShow','images');await p.selectOption('#boNode','1');
 await p.click('#bornWindow [data-tab=image]');await p.selectOption('#boUse','1');await p.click('#boRun');await p.waitForFunction(()=>studioBorn.fit?.only===1&&!studioBorn.working);assert.equal(await p.evaluate(()=>studioBorn.fit.nodes.length),1);
 await p.click('#bornWindow [data-tab=image]');await p.selectOption('#boMethod','LSRTM');await p.fill('#boIter','2');await p.click('#boRun');await p.waitForFunction(()=>studioBorn.fit&&!studioBorn.working);
 const h=await p.evaluate(()=>studioBorn.fit.history);assert(h[2]<h[1]&&h[1]<1);assert.equal(await p.evaluate(()=>studioBorn.tab),'compare');assert.match(await p.textContent('#boNote'),/LSRTM leaves/);assert(await p.isVisible('#boD'));
 // Imaging settings keep the gathers. Shooting settings discard them.
 await p.click('#bornWindow [data-tab=image]');await p.fill('#boVel','95');assert.deepEqual(await p.evaluate(()=>[!!studioBorn.rows,!!studioBorn.fit]),[true,false]);
 await p.click('#bornWindow [data-tab=shoot]');await p.fill('#boF','6');await p.dispatchEvent('#boF','change');assert.equal(await p.evaluate(()=>studioBorn.rows),null);assert(await p.isDisabled('#bornWindow [data-tab=image]'));
 await p.fill('#boTime','8');await p.click('#boRun');await p.click('#boStop');assert.deepEqual(await p.evaluate(()=>[studioBorn.working,studioBorn.rows]),[false,null]);await p.waitForTimeout(200);assert.match(await p.textContent('#bornWindowStatus'),/Stopped/);
 // Another model, with its anisotropy, leaves the project alone.
 const before=await p.evaluate(()=>D.c.structure);await p.click('#bornWindow [data-tab=pick]');await p.selectOption('#boModel','preset:TTI dipping shale flank');await p.waitForFunction(()=>studioBorn.earth.name==='TTI dipping shale flank');assert.deepEqual(await p.evaluate(()=>[boMode.value,boRock.value,studioBorn.grid.eps.some(v=>v>.1),studioBorn.grid.tilt.some(v=>v>.05),D.c.structure]),['TTI','Model',true,true,before]);
 await p.selectOption('#boView','tilt');await p.waitForTimeout(200);await p.selectOption('#boModel','earth:salt-sheets');await p.waitForFunction(()=>/Salt/.test(studioBorn.earth.name));assert(await p.isEnabled('#boRun'));
 assert.deepEqual(errors,[]);console.log('Born modeling window passed');
}finally{await browser.close();server.close()}

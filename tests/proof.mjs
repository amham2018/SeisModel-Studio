// The Proof window: every check runs in the browser and stays below its limit, and the table, the picture and the report hold the results.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch(),errors=[];
try{
 const p=await browser.newPage({viewport:{width:1500,height:900},reducedMotion:'reduce'});p.setDefaultTimeout(240000);p.on('pageerror',e=>errors.push(e.message));await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/');await p.waitForFunction(()=>D&&!busy&&!liveDirty);
 await p.evaluate(()=>studioMenu.run('Proof'));await p.waitForFunction(()=>!studioProof.running&&studioProof.results.size===studioProofs.list.length);
 const all=await p.evaluate(()=>[...studioProof.results].map(([id,r])=>({id,none:r.none||'',fault:r.fault||'',error:r.error,limit:r.limit})));
 for(const r of all){console.log(r.id.padEnd(10),r.none||r.fault||(100*r.error).toFixed(3)+' % (limit '+100*r.limit+' %)');assert(!r.fault,r.id+': '+r.fault);if(!r.none)assert(r.error<=r.limit,r.id+' '+r.error)}
 assert(all.filter(r=>!r.none).length>=12);assert.match(await p.textContent('#proofWindowStatus'),/checks passed/);assert.equal(await p.locator('#pfTable tbody tr').count(),all.length);
 const size=await p.evaluate(()=>{const c=studioProof.sheet();return [c.width,c.height]});assert(size[0]===2520&&size[1]>=2000);
 const file=p.waitForEvent('download');await p.click('#pfCsv');assert.match((await file).suggestedFilename(),/proof\.csv$/);assert(await p.evaluate(()=>studioReport.sections().some(s=>s.id==='proof')));assert.deepEqual(errors,[]);
}finally{await browser.close()}
console.log('Proof window passed');

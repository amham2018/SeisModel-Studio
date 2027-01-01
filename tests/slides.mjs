/* Slides: the parts of the file, long tables over several slides, text with its figure, and the report of a real model. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const S=createRequire(import.meta.url)('../src/slides.js'),d=S.create({title:'A & <B>',author:'N',note:'x',footer:'f'});
d.heading('One').text('First.').text('Second.').table(Array.from({length:40},(_,i)=>[i,'Row '+i]),['N','Name'],[1,3]);d.heading('Two').text('Short text').image(new Uint8Array([1,2,3]),1200,500,{caption:'C'});
const f=new Map(d.files().map(([n,b])=>[n,new TextDecoder().decode(b)]));assert.equal(f.get('ppt/media/image1.jpeg').length,3);const slides=[...f].filter(([n])=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).map(([,t])=>t);assert.equal(slides.length,d.count);assert(slides[0].includes('A &amp; &lt;B&gt;'));assert(slides[1].includes('First.')&&slides[1].includes('Second.'));assert.equal(slides.join('').match(/Row \d+</g).length,40);assert(slides.filter(s=>s.includes('<a:tbl>')).length>=3);assert(slides.at(-1).includes('Short text')&&slides.at(-1).includes('<p:pic>'));
for(const n of f.keys())if(!/rels$|Content_Types/.test(n)&&!/jpeg$/.test(n))assert(f.get('[Content_Types].xml').includes('/'+n+'"'),n);
const html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage(),errors=[];p.setDefaultTimeout(40000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);
 const bad=await p.evaluate(async parts=>{const read=(n,t)=>{const e=new DOMParser().parseFromString(t,'application/xml').querySelector('parsererror');return e?n+': '+e.textContent.slice(0,120):''};const out=parts.map(([n,t])=>read(n,t));const r=await studioReport.make({slides:true,title:'Model'});for(const [n,b] of r.files)if(/xml$|rels$/.test(n))out.push(read(n,new TextDecoder().decode(b)));return [r.count,r.missing.length,out.filter(Boolean)]},[...f].filter(([n])=>/xml$|rels$/.test(n)));
 assert(bad[0]>=4);assert.deepEqual(bad.slice(1),[0,[]]);await p.evaluate(()=>studioReport.open());await p.waitForFunction(()=>rpView.src.startsWith('blob:'));const [file]=await Promise.all([p.waitForEvent('download',d=>/pptx$/.test(d.suggestedFilename())),p.click('#rpSlides')]);assert.match(file.suggestedFilename(),/\.pptx$/);assert.equal(readFileSync(await file.path()).subarray(0,2).toString(),'PK');assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Slides passed');

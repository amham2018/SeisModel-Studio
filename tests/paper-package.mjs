// The package of a figure: every file is there, the numbers are those of the panels, and the model file opens again.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch(),errors=[];
// Files in a zip archive stored without compression.
function unzip(b){const out=new Map();for(let k=0;b.readUInt32LE(k)===0x04034b50;){const size=b.readUInt32LE(k+18),n=b.readUInt16LE(k+26),m=b.readUInt16LE(k+28),at=k+30+n+m;out.set(b.toString('utf8',k+30,k+30+n),b.subarray(at,at+size));k=at+size}return out}
try{
 const p=await browser.newPage({viewport:{width:1500,height:900}});p.setDefaultTimeout(60000);p.on('pageerror',e=>errors.push(e.message));await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/');
 await p.waitForFunction(()=>D&&!busy&&!liveDirty);await p.evaluate(()=>{studioHome.box.open&&studioHome.box.close();studioFigure.open()});await p.waitForFunction(()=>studioFigure.items.length===2);
 const asked=p.waitForEvent('download');await p.click('#pfPack');const file=await(await asked).path(),bytes=await readFile(file),z=unzip(bytes);if(process.env.KEEP)await writeFile(process.env.KEEP,bytes);
 assert.deepEqual([...z.keys()].sort(),['README.txt','caption.txt','citation.bib','data/panel_a.npy','data/panel_b.npy','figure.png','figure.svg','methods.txt','model.json','panels.json','plot.py']);
 const list=JSON.parse(z.get('panels.json')),want=await p.evaluate(()=>studioFigure.items.map(({p})=>({w:p.w,h:p.h,v:[[3,5],[p.w-1,p.h-1],[p.w>>1,p.h>>1]].map(([i,j])=>[i,j,p.get(i,j)])})));
 want.forEach((q,n)=>{const b=z.get(list[n].file),start=10+b.readUInt16LE(8),head=b.toString('latin1',10,start);assert.equal(b.toString('latin1',1,6),'NUMPY');assert.equal(start%64,0);assert(head.includes(`(${q.h}, ${q.w})`));assert.equal(b.length,start+4*q.w*q.h);for(const [i,j,v] of q.v)assert.equal(b.readFloatLE(start+4*(j*q.w+i)),Math.fround(v))});
 const words=z.get('methods.txt').toString(),c=await p.evaluate(()=>({freq:D.c.freq,dx:D.c.dx,ns:D.c.ns,n:D.c.nx*D.c.ny}));assert(words.includes(c.freq+' Hz')&&words.includes(' '+c.n+' traces every '+c.dx+' m'));assert(!/undefined|NaN|null/.test(words+z.get('README.txt')));
 // The model file gives the same seismic.
 const same=await p.evaluate(async t=>{const was=D.arr.slice();const f=document.querySelector('#freq');f.value=33;f.dispatchEvent(new Event('change',{bubbles:true}));const rest=()=>new Promise(r=>setTimeout(r,100));for(let i=0;i<300&&(busy||liveDirty||D.c.freq!==33);i++)await rest();const moved=D.arr.some((v,i)=>v!==was[i]);await studioApplyProject(t);for(let i=0;i<300&&(busy||liveDirty||D.c.freq===33);i++)await rest();return [moved,D.arr.length===was.length&&D.arr.every((v,i)=>v===was[i])]},z.get('model.json').toString());assert.deepEqual(same,[true,true]);
 assert.deepEqual(errors,[]);console.log(words);
}finally{await browser.close()}
console.log('Paper package passed');

// Runs that share the workers: ending one leaves the others alone, and nobody waits for ever.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const html=await readFile(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage();await p.goto('http://localhost:'+server.address().port);await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);
 const r=await p.evaluate(async()=>{
  const c=structuredClone(D.c);c.modelMethod='ermmig';const compute=(run,threads=3)=>{enginePool.start(threads);return forwardEngines.engineCompute(c,{workers:threads,row:0,progress:()=>{},run:(k,a,s,t)=>enginePool.call(k,a,s,t||(()=>{}),run)}).then(r=>Array.from(r.data),e=>e.message)},soon=x=>Promise.race([x,new Promise(q=>setTimeout(()=>q('waits for ever'),25000))]);
  const alone=await soon(compute(++enginePool.run)),a=++enginePool.run,A=compute(a),b=++enginePool.run,B=compute(b);await new Promise(q=>setTimeout(q,60));enginePool.cancel(a,Error(engineCancelled));const kept=await soon(B),ended=await soon(A);
  // The default method starts while an engine is at work.
  const e=compute(++enginePool.run);document.getElementById('run').click();const during=await soon(e);const off=(x,y)=>{if(!Array.isArray(x)||!Array.isArray(y)||x.length!==y.length)return x;let e=0,s=0;x.forEach((v,i)=>{e+=(v-y[i])**2;s+=y[i]**2});return Math.sqrt(e/s)},again=await soon(compute(++enginePool.run));return {alone:Array.isArray(alone)||alone,kept:off(kept,alone),again:off(again,alone),ended:typeof ended==='string'?ended:'finished',during:off(during,alone),left:enginePool.waiting.size};
 });console.log(JSON.stringify(r).slice(0,400));assert.equal(r.alone,true);assert(r.kept<1e-4&&r.again<1e-4);assert(/cancelled|finished/.test(r.ended));assert(r.during<1e-4);assert.equal(r.left,0);
}finally{await browser.close();server.close()}
console.log('Shared workers passed');

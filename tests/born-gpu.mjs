/* Born modeling on the graphics card against the processor: gathers and images in three media, also when the kept wave needs several pieces, and the way back to the processor. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch({args:['--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader','--enable-features=Vulkan']});
try{
 const p=await browser.newPage(),errors=[];p.setDefaultTimeout(60000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port+'/?view=born');await p.waitForFunction(()=>studioBorn.grid);
 if(!await p.evaluate(async()=>!!await navigator.gpu?.requestAdapter()))console.log('Born modeling on the graphics card: no adapter here, skipped');
 else{
  const r=await p.evaluate(async()=>{
   const set=(i,v)=>{const n=document.getElementById(i);n.value=v;n.dispatchEvent(new Event('change',{bubbles:true}))},far=(a,b)=>{let s=0,t=0;a.forEach((v,i)=>{s+=(v-b[i])**2;t+=b[i]**2});return Math.sqrt(s/t)},out={},say=()=>document.getElementById('bornWindowStatus').textContent;
   boModel.value='preset:TTI dipping shale flank';boTo.value=2.4;boDown.value=1.6;await studioBorn.load();for(const [k,v] of [['boNodes',1],['boF',7],['boOffset',800],['boStep',100],['boTime',1.2]])set(k,v);
   for(const m of ['ISO','VTI','TTI']){set('boMode',m);set('boEngine','cpu');await studioBorn.work(false);const a=studioBorn.rows[0].data.slice();await studioBorn.work(true);const i=studioBorn.fit.image.slice();
    // The second way through a small memory, with states saved and made again.
    if(m==='VTI'){const g=studioBorn.grid;studioBornGPU.room.shelf=4*g.nx*g.nz*41;studioBornGPU.room.states=1}set('boEngine','gpu');await studioBorn.work(false);const d=far(studioBorn.rows[0].data,a);await studioBorn.work(true);out[m]=[d,far(studioBorn.fit.image,i),/graphics card/.test(say())];studioBornGPU.room.shelf=5e8;studioBornGPU.room.states=7e8}
   studioBornGPU.room.shelf=1;set('boEngine','auto');await studioBorn.work(true);out.back=[say(),!!studioBorn.fit];return out});
  for(const m of ['ISO','VTI','TTI']){assert(r[m][0]<5e-3&&r[m][1]<5e-3&&r[m][2],m+' '+r[m])}assert(/on the processor, because the graphics card stopped/.test(r.back[0])&&r.back[1],r.back[0]);
  console.log('Born modeling on the graphics card passed',JSON.stringify(r));
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}

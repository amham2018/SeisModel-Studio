// The modelling methods inside the app: controls, workers, GPU, cancellation and output labels.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
const names=['methods','compare','kernels','limits'],only=process.argv[2];
// Parts are independent. Without an argument they run two at a time.
if(!only){
 const todo=[...names],run=name=>new Promise((ok,no)=>execFile(process.execPath,[process.argv[1],name],(e,out,err)=>{process.stdout.write(out);e?no(Error(name+'\n'+err)):ok();}));
 await Promise.all([0,1].map(async()=>{while(todo.length)await run(todo.shift());}));console.log('Forward modelling browser checks passed');process.exit(0);
}
const html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch({args:['--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1500,height:900}});page.setDefaultTimeout(90000);const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>m.text().startsWith('RUN')&&console.log(only,m.text()));
 await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await page.goto('http://localhost/');await page.evaluate(()=>window.studioShell?.parameters(true));
 await page.waitForFunction(()=>D&&!busy&&!liveDirty);
 await page.evaluate(()=>{$('liveUpdate').click();window.put=o=>{for(const [k,v] of Object.entries(o)){$(k).value=v;for(const e of ['input','change'])$(k).dispatchEvent(new Event(e,{bubbles:true}));}};
  window.go=async o=>{put(o);const t=performance.now();await generate();while(busy)await new Promise(r=>setTimeout(r,20));if(/^Error/.test($('status').textContent))throw Error($('status').textContent);console.log('RUN '+JSON.stringify(o)+' '+((performance.now()-t)/1000).toFixed(1)+' s');return D.arr.slice();};window.off=(a,b)=>{let e=0,q=0;a.forEach((v,i)=>{e+=(v-b[i])**2;q+=b[i]**2;});return Math.sqrt(e/q);};});
 assert.equal(await page.evaluate(()=>val('modelMethod')),'convolution');
 assert.equal(await page.evaluate(()=>$('enginePanel').hidden),true);
 const visible=()=>page.evaluate(()=>[...document.querySelectorAll('#enginePanel :is(select,input),#engineAdvanced :is(select,input)')].filter(n=>!n.closest('[data-for][hidden],#engineDimsBox[hidden]')).map(n=>n.id));
 await page.evaluate(()=>put({noise:0,ns:600,freq:7,engineAccuracy:'Fast'}));
 const result={};
 if(only==='methods')for(const [m,domain,stage,shown,hidden] of [['psf','Depth','Approximate migrated','psfKernel','engineOrder'],['kirchhoff','Time','Unmigrated zero-offset','kirOblique','psfKernel'],['oneway','Time','Unmigrated zero-offset','enginePad','kirOblique'],['erm','Time','Unmigrated zero-offset','engineOrder','kirSpread'],['ermmig','Depth','Depth migrated','engineMigration','engineOrder']]){
  const r=await page.evaluate(async m=>{const a=await go({modelMethod:m,engineBackend:'CPU'});await new Promise(r=>setTimeout(r,400));return {domain:D.c.domain,stage:D.c.stage,finite:a.every(Number.isFinite),peak:D.peak,info:$('engineInfo').textContent};},m),v=await visible();
  assert.equal(r.domain,domain);assert.equal(r.stage,stage);assert(r.finite&&r.peak>.01&&r.peak<2,m+' '+r.peak);assert(v.includes(shown)&&!v.includes(hidden),m+' '+v);assert.match(r.info,/Last run/);result[m]=r.info;
 }
 if(only==='compare'){
 // Wavefield engines agree with each other on the same section.
 assert(await page.evaluate(async()=>{const a=await go({modelMethod:'oneway'}),b=await go({modelMethod:'kirchhoff'});let x=0,y=0,z=0;a.forEach((v,i)=>{x+=v*b[i];y+=v*v;z+=b[i]*b[i];});return x/Math.sqrt(y*z);})>.8);
 // GPU and CPU solvers, where WebGPU exists. Without it, the CPU answers and says so.
 const gpu=await page.evaluate(async()=>{const b=await go({modelMethod:'erm',engineBackend:'CPU',ns:300,freq:4}),a=await go({engineBackend:'GPU'});const r={off:off(a,b),used:engineLast.backend,note:engineLast.notes.join(' ')};await go({engineBackend:'Automatic'});return {...r,automatic:engineLast.backend};});
 assert.equal(gpu.automatic,'CPU');
 assert(gpu.off<1e-3,JSON.stringify(gpu));assert(gpu.used==='GPU'||/CPU used/.test(gpu.note));
 // Noise comes from the usual effects.
 assert(await page.evaluate(async()=>{const a=await go({modelMethod:'psf'}),b=await go({noise:20});put({noise:0});return off(b,a);})>.01);
 }if(only==='kernels'){
 // Modelled PSFs: export, load, same section.
 const file=await page.evaluate(async()=>{window.kept=await go({modelMethod:'psf',psfKernel:'Modelled'});const k=engineKernels.kernels;return JSON.stringify({format:'seismodel-psf',...k,items:k.items.map(a=>({...a,values:Array.from(a.values)}))});});
 await page.evaluate(()=>put({psfKernel:'Loaded'}));await page.setInputFiles('#psfFile',{name:'psf.json',mimeType:'application/json',buffer:Buffer.from(file)});await page.waitForFunction(()=>engineLoaded);
 assert(await page.evaluate(async()=>off(await go({psfKernel:'Loaded'}),kept))<1e-3);
 // Velocity edits must never reuse old traveltimes, and a repeated run must reproduce the section.
 assert(await page.evaluate(async()=>{const water=val('water'),a=await go({modelMethod:'kirchhoff',psfKernel:'Band-limited'}),b=await go({water:+water+100}),d=await go({water});return off(b,a)>.1&&off(d,a)<1e-6;}));
 }if(only==='limits'){
 // Refusals and cancellation.
 assert.match(await page.evaluate(async()=>{put({modelMethod:'oneway'});put({domain:'Depth'});await generate();while(busy)await new Promise(r=>setTimeout(r,20));return $('status').textContent;}),/no depth axis/);
 assert.equal(await page.evaluate(async()=>{put({domain:'Time',modelMethod:'erm',freq:12,engineBackend:'CPU'});const run=generate();await new Promise(r=>setTimeout(r,1200));put({freq:7});await run;const t=performance.now();while(busy&&performance.now()-t<4000)await new Promise(r=>setTimeout(r,20));return busy;}),false);
 // Three dimensions, then back to convolution with its domain restored.
 assert(await page.evaluate(async()=>{const a=await go({modelMethod:'psf',dim:'3D',freq:7});return D.c.ny>1&&a.every(Number.isFinite)&&D.peak>.01;}));
 assert.equal(await page.evaluate(async()=>{await go({dim:'2D',modelMethod:'convolution'});return D.c.stage+' '+$('enginePanel').hidden;}),'Post-migration true');
 }
 assert.deepEqual(errors,[]);console.log(only,'passed',result);
}finally{await browser.close();}

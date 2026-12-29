// Ray-based gathers of VTI and TTI models in the wave-equation window.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE});
try{
 const p=await browser.newPage({storageState:{cookies:[],origins:[{origin:'http://localhost',localStorage:[{name:'studio-results-main',value:'off'}]}]},viewport:{width:1366,height:850},acceptDownloads:true}),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(200000);
 const html=await readFile(new URL('../index.html',import.meta.url));await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());
 await p.goto('http://localhost/');await p.evaluate(()=>window.studioShell?.parameters(true));const idle=()=>p.waitForFunction(()=>D&&!busy&&!liveDirty);await idle();
 const set=v=>p.evaluate(v=>{for(const [k,x] of Object.entries(v)){$(k).value=x;$(k).dispatchEvent(new Event('change',{bubbles:true}));}},v);
 const model=async v=>{await set(v);await p.waitForFunction(m=>!busy&&!liveDirty&&(D.c.anisoMode||'None')===m,v.anisoMode);};
 const run=async()=>{const t=Date.now();await p.click('#waveRun');await p.waitForFunction(()=>/^Complete/.test($('waveStatus').textContent)||$('waveStatus').hasAttribute('data-error'));assert.match(await p.textContent('#waveStatus'),/^Complete/);const [d]=await Promise.all([p.waitForEvent('download'),p.click('#waveExport')]),b=await readFile(await d.path());return {b,seconds:(Date.now()-t)/1000,text:b.subarray(0,3200).toString('latin1')};};
 const samples=b=>{const ns=b.readUInt16BE(3220),out=[];for(let o=3600;o<b.length;o+=240+4*ns)out.push(Float64Array.from({length:ns},(_,i)=>b.readFloatBE(o+240+4*i)));return out;},change=(a,b)=>{let e=0,q=0;a.forEach((t,i)=>t.forEach((v,j)=>{e+=(v-b[i][j])**2;q+=b[i][j]**2;}));return Math.sqrt(e/q);};
 if(!process.env.FULL){await set({lx:1600,dx:20});await p.waitForFunction(()=>D.c.nx===81&&!busy&&!liveDirty);}
 await p.dispatchEvent('#wsWave','click');
 const flat={anisoMode:'None'},out={};
 for(const [name,m] of [['isotropic',flat],['VTI',{anisoMode:'VTI',anisoSource:'Uniform',anisoEps:.2,anisoDelta:.08}],['TTI',{anisoMode:'TTI',anisoSource:'Uniform',anisoEps:.2,anisoDelta:.08}]]){
  await model(m);for(const physics of ['acoustic','elastic']){await set({waveMode:'rays',wavePhysics:physics,waveSpread:'moving',waveX:300,waveShots:1,waveNear:50,waveGroup:200,waveChannels:5,waveSide:100,waveFreq:8,waveRecord:1});
   const plan=await p.textContent('#wavePlanText');if(name!=='isotropic')assert.match(plan,new RegExp(name));const r=out[name+physics]=await run();r.s=samples(r.b);assert(r.s.every(t=>t.every(Number.isFinite))&&r.s.some(t=>t.some(Boolean)));
   if(name!=='isotropic')assert.match(r.text,new RegExp(name));console.log(name+' '+physics+' '+r.seconds.toFixed(1)+' s'+(name==='isotropic'?'':', changes the gather by '+(100*change(r.s,out['isotropic'+physics].s)).toFixed(0)+' %'));}
 }
 assert(change(out.VTIacoustic.s,out.isotropicacoustic.s)>.1&&change(out.TTIelastic.s,out.VTIelastic.s)>.01);
 assert.deepEqual(errors,[]);console.log('Anisotropic ray-based gathers in the window passed');
}finally{await browser.close();}

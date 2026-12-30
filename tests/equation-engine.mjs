// The equation engine: exact waves, stored Devito records, machine code against plain code, speeds, messages, and the window.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const q=createRequire(import.meta.url)('../src/equation-engine.js'),at=n=>fileURLToPath(new URL('../validation/'+n,import.meta.url)),shoot=(c,g,r,o)=>{const it=q.solve(c,g,r,o);let v;while(!(v=it.next()).done);return v.value},off=(a,b)=>{let e=0,s=0;a.forEach((v,i)=>{e+=(v-b[i])**2;s+=b[i]**2});return Math.sqrt(e/s)};
const code=id=>q.compile(q.EXAMPLES.find(e=>e.id===id).text),nx=201,nz=121,base={nx,nz,h:12.5,pad:20,hz:12,record:.8,sample:.004,top:'absorb',vmax:3600,shot:{x:706,z:503},receivers:[{x:1500,z:503},{x:1207,z:911}]},grid=f=>new Float32Array(nx*nz).map((_,k)=>f(k%nz));
{// Line source and its mirror image in uniform rock
 const line=(R,t)=>{const f=12,v=2500,U=Math.acosh(Math.max(1.0001,(t+2/f)*v/R));if((t+2/f)*v<=R)return 0;let u=0;for(let j=0;j<1500;j++){const y=(Math.PI*f*(t-R/v*Math.cosh((j+.5)*U/1500)))**2;u+=(1-2*y)*Math.exp(-y)}return u*U/1500/(2*Math.PI)};
 for(const id of ['acoustic','density'])for(const top of ['zero','absorb']){const r=shoot(code(id),{...base,top,vmax:2500},{vp:grid(()=>2500),rho:grid(()=>2.2)});base.receivers.forEach((a,i)=>{const e=off(r.traces.subarray(i*r.ns,(i+1)*r.ns),Float64Array.from({length:r.ns},(_,j)=>line(Math.hypot(a.x-706,a.z-503),j*.004)-(top==='zero'?line(Math.hypot(a.x-706,a.z+503),j*.004):0)));console.log(id,top,(100*e).toFixed(3)+' %');assert(e<.004)})}}
for(const e of q.EXAMPLES){const rock={vp:grid(k=>k>70?3500:2500),vs:grid(k=>k>70?2000:1300),rho:grid(k=>k>70?2.5:2.2)},c=q.compile(e.text),a=shoot(c,base,rock,{plain:true}),b=shoot(c,base,rock);assert(b.quick&&!a.quick);const d=off(b.traces,a.traces);assert(d<1e-4,e.id+' '+d)}
{const folder=mkdtempSync(join(tmpdir(),'equations-')),out=join(folder,'app.json');try{execFileSync(process.execPath,[at('equations.mjs'),out,'10']);const a=JSON.parse(readFileSync(out,'utf8')),b=JSON.parse(readFileSync(at('reference/equations.json'),'utf8'));assert.deepEqual(a.g,b.g);for(const [id,limit] of [['density',.003],['elastic',.003],['tti',.015]]){const e=off(a.cases[id].traces,b.cases[id].flat());console.log(id,'against Devito',(100*e).toFixed(2)+' %');assert(e<limit)}}finally{rmSync(folder,{recursive:true})}}
{const m=code('elastic').meaning,r={vp:3000,vs:1500,rho:2.3};for(const a of [0,.5,1.3])assert.deepEqual(q.speeds(m,r,a).list.map(Math.round),[3000,1500]);// Exact fronts of the leaning shale: along its axis vp, across it vp times the root of 1.4
 const t=code('tti').meaning,v=a=>q.speeds(t,{vp:2500},a).list[0];assert(Math.abs(Math.min(v(.5),v(-.5))-2500)<1);assert(Math.abs(Math.max(v(.5+Math.PI/2),v(-.5+Math.PI/2))-2500*Math.sqrt(1.4))<1);assert(q.speeds(q.compile('p.tt = source - vp^2*dx(dx(p))').meaning,r,1).grows)}
for(const [text,say] of [['p.tt = dx(p)*p + source',/linear/],['p.tt = vp^2*(dx(dx(p)) + source',/bracket/],['p.tt = vp^2*dx(dx(u)) + source',/not known/],['p.tt = dx(dx(p))',/source/],['p.tt = p/p + source',/divided/],['p.tt = 1 + source',/without a wave/],['p.tt = alert(1) + source',/not a function/],['p.tt = p + source;x',/cannot be read/],['',/at least one/]])assert.throws(()=>q.compile(text),say);
const {chromium}=await import('playwright'),{createServer}=await import('node:http'),html=readFileSync(fileURLToPath(new URL('../index.html',import.meta.url))),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1500,height:900}}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&window.studioDesign);
 await p.evaluate(()=>{studioEquations.open();eqHz.value=5;eqTime.value=1;eqFine.value='fast'});const go=async()=>{await p.click('#eqRun');await p.waitForFunction(()=>!studioEquations.going);return p.evaluate(()=>({ok:!!studioEquations.run?.quick,say:equationWindowStatus.textContent,frames:studioEquations.run?.movie.length}))};
 const a=await go();assert(a.ok&&a.frames>50,JSON.stringify(a));await p.click('#eqKeep');await p.selectOption('#eqExample','vti');const b=await go();assert(b.ok,b.say);for(const t of ['record','speed','code','wave']){await p.click('#equationWindow [data-tab='+t+']');await p.waitForTimeout(150)}await p.click('#equationWindow [data-tab=record]');assert(await p.locator('#eqOff').isVisible());
 await p.fill('#eqText','p.tt = vp^2*dx(dx(p)');await p.waitForFunction(()=>/bracket/.test(eqCheck.textContent));assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Equation engine passed');

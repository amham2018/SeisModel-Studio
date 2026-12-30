// Full-waveform inversion: the gradient is that of the misfit, the border takes waves in, and the search brings a wrong velocity back.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const X=createRequire(import.meta.url)('../src/wave-recover.js'),code=(await readFile(new URL('../src/recover-kernel.js',import.meta.url),'utf8')).match(/'([^']+)'/)[1];
{// Gradient against differences of the misfit, for a body in the middle and for cells at the edge.
 const g={...X.plan({width:1500,depth:900,vmax:3200,hz:5,shots:2,offset:1500}),every:1},v0=new Float32Array(g.nx*g.nz).map((_,i)=>1700+10*(i%g.nz)),where=k=>[Math.floor(k/g.nz)-g.nx/2,k%g.nz-g.nz/2],e=X.engine(g,code);e.speed(v0.map((v,k)=>v+(Math.hypot(...where(k))<5?300:0)));const seen=e.record(1);e.speed(v0);const s=e.shot(1,seen);
 const dv=v0.map((_,k)=>{const [x,z]=where(k);return Math.exp(-(x*x+z*z)/20)});let line=0;for(let i=0;i<dv.length;i++)line+=s.grad[i]*2*v0[i]*g.dt**2*dv[i];const J=q=>{e.speed(v0.map((v,i)=>v+q*dv[i]));return e.shot(1,seen).J},ask=(J(3)-J(-3))/6;console.log('gradient',line,'by differences',ask);assert(Math.abs(line/ask-1)<1e-3);
 // Storing every few steps changes it little.
 const f=X.engine({...g,every:4},code);f.speed(v0);const c=f.shot(1,seen).grad;let a=0,b=0,d=0;for(let i=0;i<c.length;i++){a+=c[i]*s.grad[i];b+=c[i]**2;d+=s.grad[i]**2}assert(a/Math.sqrt(b*d)>.999,'every fourth step '+a/Math.sqrt(b*d));
}
{// Border: the same shot in a much larger earth.
 const g=X.plan({width:4000,depth:4000,vmax:4500,hz:5,shots:1,offset:1e5,time:3.2});g.shots=[g.nx>>1];g.receivers=[g.nx-3];g.zs=g.zr=g.nz>>1;const G={...g,nx:3*g.nx,nz:3*g.nz,shots:[g.shots[0]+g.nx],receivers:[g.nx-3+g.nx],zs:g.zs+g.nz,zr:g.zr+g.nz},run=(q,v)=>{const e=X.engine(q,code);e.speed(new Float32Array(q.nx*q.nz).fill(v));return e.record(0)};
 for(const [v,most] of [[1500,.03],[2500,.05],[4000,.12]]){const a=run(g,v),b=run(G,v),p=Math.max(...b.map(Math.abs)),d=Math.max(...a.map((q,i)=>Math.abs(q-b[i])));console.log('border at '+v+' m/s: '+(100*d/p).toFixed(1)+' %');assert(d<most*p)}
}
{// Image: a fast bed gives a positive top and a negative base at their true depths.
 const g=X.plan({width:3000,depth:1500,vmax:3500,hz:10,shots:9,offset:1500}),t=new Float32Array(g.nx*g.nz).map((_,k)=>{const z=(k%g.nz)*g.h;return z>700&&z<950?2600:2000}),fixed=new Uint8Array(t.length),e=X.engine(g,code);e.speed(t);const seen=g.shots.map((_,s)=>e.record(s));e.speed(new Float32Array(t.length).fill(2000));const grad=new Float64Array(t.length),light=new Float32Array(t.length);seen.forEach((d,s)=>{const r=e.shot(s,d);for(let i=0;i<t.length;i++){grad[i]+=r.grad[i];light[i]+=r.light[i]}});
 const im=X.image(grad,light,g,fixed),c=(g.nx>>1)*g.nz,col=[...im.subarray(c,c+g.nz)],part=(a,b)=>col.map((v,j)=>[v,j*g.h]).filter(([,z])=>z>a&&z<b),top=part(550,850).sort((a,b)=>b[0]-a[0])[0],base=part(850,1100).sort((a,b)=>a[0]-b[0])[0];console.log('top',top,'base',base);assert(Math.abs(top[1]-700)<15&&top[0]>-part(550,850).sort((a,b)=>a[0]-b[0])[0][0]);assert(Math.abs(base[1]-(700+250*2000/2600))<25)}// The bed is faster than the velocity of the migration, so its base comes too high.
{const p={nx:9,nz:5},q={nx:17,nz:9},v=Float32Array.from({length:45},(_,k)=>1500+50*(k%5)+20*Math.floor(k/5)),b=X.regrid(X.regrid(v,p,q),q,p);assert(b.every((x,i)=>Math.abs(x-v[i])<1e-2));assert(X.smooth(new Float32Array(45).fill(2000),9,5,2).every(x=>Math.abs(x-2000)<.01))}
const html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch(),errors=[];
try{
 const p=await browser.newPage({viewport:{width:1500,height:900}});p.setDefaultTimeout(150000);p.on('pageerror',e=>errors.push(e.message));await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/');await p.waitForFunction(()=>D&&!busy&&!liveDirty);
 await p.evaluate(()=>{studioHome.box.open&&studioHome.box.close();studioRecover.open()});for(const [id,v] of [['rcTo',5],['rcDeep',2],['rcShots',6],['rcHigh',4],['rcRounds',6]]){await p.fill('#'+id,String(v));await p.locator('#'+id).dispatchEvent('change')}
 await p.click('#rcRun');await p.waitForFunction(()=>!studioRecover.going);const r=await p.evaluate(()=>{const r=studioRecover.run;return {done:r.done,a:r.err0.all,b:r.err.all,slip:r.slip,fit:r.plans.map((_,b)=>r.history.filter(h=>h.band===b).at(-1).fit),water:r.now.every((v,k)=>!r.fixed[k]||Math.abs(v-r.truth[k])<1)}});
 console.log(JSON.stringify(r));assert(r.done&&r.b<.8*r.a&&r.water&&r.slip<.15);assert(r.fit.every(f=>f<.6));for(const t of ['wrong','fit','data','model'])await p.click('#recoverWindow [data-tab='+t+']');
 await p.fill('#rcImage','6');await p.click('#rcImages');await p.waitForFunction(()=>!studioRecover.going);const like=await p.evaluate(()=>studioRecover.run.images.like);console.log('images',like);assert(like[1]>like[0]&&like[2]>.999);
 await p.click('#rcMovie');await p.waitForFunction(()=>studioMovies.film?.count===studioRecover.run.frames.length+12);assert.match(await p.evaluate(()=>[0,10].map(k=>studioMovies.film.line(k)).join()),/^Start: .+ step 8: /);await p.evaluate(()=>{studioMovies.box.close();studioRecover.open()});
 // A start that is far too fast misses by more than half a cycle, and the window says so.
 for(const [id,v] of [['rcWrong',18],['rcLow',5],['rcHigh',5],['rcRounds',1]]){await p.fill('#'+id,String(v));await p.locator('#'+id).dispatchEvent('change')}await p.click('#rcRun');await p.waitForFunction(()=>!studioRecover.going);assert.match(await p.textContent('#rcNote'),/wrong wiggle/);
 await p.click('#rcUse');await p.waitForFunction(()=>/^Inversion result/.test(D?.c.importGrid?.name||'')&&!busy);
 // Hilly land: what lies above the ground is filled with rock, and the search still helps.
 await p.evaluate(()=>studioEarthLibrary.build('thrust-belt',{detail:'Quick',section:'convolution'}));await p.waitForFunction(()=>D?.c.importGrid?.rocks&&!busy&&!liveDirty);await p.evaluate(()=>studioRecover.open());for(const [id,v] of [['rcTo',''],['rcDeep',''],['rcWrong',0],['rcSoft',300],['rcShots',8],['rcLow',2],['rcHigh',2],['rcRounds',8]]){await p.fill('#'+id,String(v));await p.locator('#'+id).dispatchEvent('change')}
 await p.click('#rcRun');await p.waitForFunction(()=>!studioRecover.going);const land=await p.evaluate(()=>{const r=studioRecover.run;return {a:r.err0.all,b:r.err.all,slow:r.truth.reduce((a,b)=>Math.min(a,b))}});console.log('land',JSON.stringify(land));assert(land.slow>1100&&land.b<.85*land.a);assert.deepEqual(errors,[]);
}finally{await browser.close()}
console.log('Full-waveform inversion passed');

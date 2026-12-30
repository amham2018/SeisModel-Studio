// 3D wave equation window: shot, zero-offset volume, 2D model, exports, stop and checks of the settings.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch(),p=await browser.newPage({reducedMotion:'reduce',storageState:{cookies:[],origins:[{origin:'http://localhost',localStorage:[{name:'studio-results-main',value:'off'}]}]},viewport:{width:1600,height:950}}),errors=[];
p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(60000);await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/');
const idle=async()=>{await p.waitForTimeout(300);await p.waitForFunction(()=>D&&!busy&&!liveDirty)},set=v=>p.evaluate(v=>{for(const [k,x] of Object.entries(v)){$(k).value=x;for(const t of ['input','change'])$(k).dispatchEvent(new Event(t,{bubbles:true}))}},v),run=async()=>{await p.click('#w3Run');await p.waitForFunction(()=>$('w3Stop').hidden)},saved=async id=>{const w=p.waitForEvent('download');await p.click(id);return readFile(await (await w).path())};
await idle();await set({dim:'3D',lx:1000,ly:800,dx:25,dy:25,structure:'Flat layers',noise:0,water:0});await idle();
await p.evaluate(()=>studioWaveVolume.open());assert.match(await p.textContent('#w3Plan'),/million cells/);
// A shot over flat layers: the direct wave has the right time and the record is symmetric about the shot.
await set({w3Freq:8,w3Record:.6,w3Accuracy:'Fast',w3Depth:900,w3GX:50,w3GY:50,w3X:500,w3Y:400});await run();assert.match(await p.textContent('#w3Status'),/3D shot with \d+ traces/);
const shot=await p.evaluate(()=>{const {s,records:[traces],frames}=studioWaveVolume.result,ns=s.plan.ns,ny=s.ry.length,a=s.rx.indexOf(s.shot.x),b=s.ry.indexOf(s.shot.y),at=(i,j)=>traces.subarray((i*ny+j)*ns,(i*ny+j+1)*ns),far=(u,v)=>{let e=0,q=0;u.forEach((x,i)=>{e+=(x-v[i])**2;q+=x*x});return Math.sqrt(e/q)};return {n:s.rx.length*ny,frames:frames.length,mirror:far(at(a+4,b),at(a-4,b)),round:far(at(a+4,b),at(a,b+4)),live:frames.every(f=>f.yz&&f.peak>0),step:s.rx[1]*s.plan.hx-s.rx[0]*s.plan.hx,free:s.free}});
assert.equal(shot.free,true);assert(shot.mirror<1e-3,'mirror '+shot.mirror);assert(shot.round<.05,'round '+shot.round);assert(shot.frames>40&&shot.live);
// The three views, picking of lines, SEG-Y and picture.
const drawn=id=>p.evaluate(id=>{const c=$(id),a=c.getContext('2d').getImageData(0,0,c.width,c.height).data,s=new Set();for(let i=0;i<a.length;i+=4*97)s.add(a[i]<<16|a[i+1]<<8|a[i+2]);return s.size},id);for(const id of ['w3Cube','w3InX','w3InY','w3Slice'])assert(await drawn(id)>30,id);
await p.locator('#w3Slice').click({position:{x:120,y:60}});assert.doesNotMatch(await p.evaluate(()=>$('w3Read').textContent),/offset 0 m/);
const box=await p.locator('#w3Cube').boundingBox(),before=await p.evaluate(()=>$('w3Cube').toDataURL().length);await p.mouse.move(box.x+200,box.y+200);await p.mouse.down();await p.mouse.move(box.x+300,box.y+230);await p.mouse.up();assert.notEqual(await p.evaluate(()=>$('w3Cube').toDataURL().length),before);
const sgy=await saved('#w3Segy'),ns=sgy.readUInt16BE(3220);assert.equal(sgy.length,3600+shot.n*(240+4*ns));assert.match(sgy.subarray(0,3200).toString('latin1'),/3D SHOT RECORD/);assert.equal(sgy.readInt32BE(3600+240+4*ns+192),2);assert((await saved('#w3Png')).length>2e4);
await p.click('#w3Play');await p.waitForTimeout(400);assert.equal(await p.textContent('#w3Play'),'Pause');await p.click('#w3Play');
if(await p.isEnabled('#w3Movie'))assert.equal((await saved('#w3Movie')).readUInt32BE(0),0x1a45dfa3);
// Settings that cannot run say why.
await set({w3X1:5000});assert(await p.isDisabled('#w3Run'));assert.match(await p.textContent('#w3Status'),/X must run/);await set({w3X1:1000,w3Freq:80});assert.match(await p.textContent('#w3Status'),/too large|limit|interval/);await set({w3Freq:8});assert(await p.isEnabled('#w3Run'));
// Stop, then a zero-offset volume. Flat layers give the same trace everywhere, at the times of the 1D section.
await set({w3Freq:18});await p.click('#w3Run');await p.waitForTimeout(500);await p.click('#w3Stop');assert.equal(await p.textContent('#w3Status'),'Stopped.');
await p.selectOption('#w3Mode','zero');await set({w3Freq:6,w3Record:.7,w3X1:600,w3Y1:500,w3Depth:900});assert(!await p.isVisible('#w3X'));await run();
const zero=await p.evaluate(()=>{const {s,records:[traces]}=studioWaveVolume.result,ns=s.plan.ns,ny=s.ry.length,at=(i,j)=>traces.subarray((i*ny+j)*ns,(i*ny+j+1)*ns),a=at(s.rx.length>>1,ny>>1),b=at((s.rx.length>>1)+2,(ny>>1)+2),e=eventList(D.c,0,0).filter(q=>q[0]>.05&&q[0]<.55);let x=0,y=0,z=0,d=0;const w=Float64Array.from({length:ns},(_,j)=>e.reduce((v,q)=>{const u=(Math.PI*6*(j*s.plan.sample/1000-q[0]))**2;return v+q[1]*(1-2*u)*Math.exp(-u)},0));for(let j=0;j<Math.round(.45/s.plan.sample*1000);j++){x+=a[j]*w[j];y+=a[j]*a[j];z+=w[j]*w[j];d+=(a[j]-b[j])**2}return {r:x/Math.sqrt(y*z),gain:Math.sqrt(y/z),same:Math.sqrt(d/y),events:e.length}});
assert(zero.events>0);assert(zero.r>.97&&Math.abs(zero.gain-1)<.12,JSON.stringify(zero));assert(zero.same<.08,'lateral '+zero.same);
// A 2D model continues across the line.
await p.click('#w3Close');await set({dim:'2D'});await idle();await p.evaluate(()=>studioWaveVolume.open());assert(await p.isVisible('#w3Width'));assert(!await p.isVisible('#w3Y0'));await p.selectOption('#w3Mode','shot');await set({w3Freq:6,w3Record:.4,w3Accuracy:'Fast',w3Width:500,w3Y:250,w3Depth:700});await run();assert.match(await p.textContent('#w3Status'),/3D shot with/);
assert.deepEqual(errors,[]);await browser.close();console.log('3D wave equation window passed');

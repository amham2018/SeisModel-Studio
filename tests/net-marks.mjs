/* A network that learns from marks: its loss and score, marks drawn by hand, and marks from a rock of a detailed earth. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const text=f=>readFileSync(new URL('../src/'+f,import.meta.url),'utf8'),load=f=>{const m={exports:{}};new Function('module',text(f))(m);return m.exports},N=load('net.js')({code:text('net-kernel.js').match(/'(.+)'/)[1]}),M=load('net-marks.js')(N);
{const r=N.random(3),n=40,y=Float32Array.from({length:n},()=>N.normal(r)),t=Uint8Array.from({length:n},(_,i)=>i%3),d=new Float32Array(n),z=new Float32Array(n),f=M.loss(t);f(y,d);for(let i=0;i<n;i++){const e=.01,a=y.slice(),b=y.slice();a[i]+=e;b[i]-=e;assert(Math.abs((f(a,z.fill(0))-f(b,z.fill(0)))/(2*e)-d[i])<1e-4);if(!t[i])assert.equal(d[i],0)}
 const nx=60,ns=8,label=new Uint8Array(nx*ns).map((_,i)=>i%ns<4?1:2);assert.deepEqual(M.score(Float32Array.from(label,v=>v===1?1:-1),label,nx,ns),[1,1]);assert.deepEqual(M.score(new Float32Array(nx*ns).fill(1),label,nx,ns),[.5,1]);assert.equal(M.count(label,nx,ns,true)[1],12*4);
 const q={a:new Float32Array(nx*ns),label,nx,ns,at:[[],[3],[5]]};for(let k=0;k<30;k++){const [a,l]=M.patch([q],r);assert.equal(a.length,M.PN*M.PM);assert(a.every(Number.isFinite)&&l.some(v=>v))}}
const html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1700,height:950}}),errors=[];p.setDefaultTimeout(110000);p.on('pageerror',e=>errors.push(e.message));p.on('framenavigated',f=>f===p.mainFrame()&&console.log('Page',f.url()));p.on('dialog',d=>d.accept());await p.goto('http://localhost:'+server.address().port);await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);await p.waitForTimeout(400);
 await p.evaluate(()=>studioNets.open('mark'));assert(await p.isDisabled('#nnTeach'));
 // By hand: two strokes, undo, and both kinds.
 const b=await p.locator('#nnIn').boundingBox(),drag=async(x0,y0,x1,y1)=>{await p.mouse.move(b.x+x0*b.width,b.y+y0*b.height);await p.mouse.down();await p.mouse.move(b.x+x1*b.width,b.y+y1*b.height,{steps:6});await p.mouse.up()},tally=()=>p.evaluate(()=>{const c=[0,0,0];for(const m of studioNets.marks.values())for(const v of m.label)c[v]++;return c});
 await drag(.2,.3,.9,.3);const one=await tally();assert(one[1]>100&&!one[2]);await p.selectOption('#nnBrush','2');await drag(.2,.6,.9,.6);const two=await tally();assert.equal(two[1],one[1]);assert(two[2]>100);await p.click('#nnUndo');assert.deepEqual(await tally(),one);await drag(.2,.6,.9,.6);assert(await p.isEnabled('#nnTeach'));
 await p.evaluate(()=>{nnWhat.value='Bed';nnTurns.value=20});const hand=await p.evaluate(()=>studioNets.teach('By hand'));assert.equal(hand.what,'Bed');assert.match(await p.textContent('#netWindowStatus'),/“By hand” is ready/);console.log(await p.textContent('#netWindowStatus'));
 if(process.env.SHOT)await p.locator('#netWindow').screenshot({path:process.env.SHOT});
 // From the rock of a detailed earth.
 await p.evaluate(()=>document.getElementById('netWindow').close());
 await p.evaluate(()=>studioEarthLibrary.build('salt-walls',{shape:'volume',detail:'Quick',section:'convolution'}));await p.waitForFunction(()=>D?.c.importGrid?.rocks&&!busy&&!liveDirty);
 const net=await p.evaluate(async()=>{const N=studioNets;N.open('mark');nnHand.value='rock';nnHand.dispatchEvent(new Event('change',{bubbles:true}));nnRock.value=10;nnLines.value=4;N.markRock();nnTurns.value=60;const n=await N.teach('Salt here');return {rock:n.rock,score:n.score,overlap:N.result.score,task:N.result.task,lines:N.marks.size,ny:D.c.ny}});console.log(net);assert(net.rock===10&&net.task==='mark'&&net.lines===Math.min(4,net.ny)&&net.score>.7);
 if(process.env.SHOT)await p.locator('#netWindow').screenshot({path:process.env.SHOT.replace('.png','2.png')});
 // The network is kept, is written as ONNX, and comes back from a file.
 assert.equal(await p.evaluate(()=>nnNet.value),'own:Salt here');await p.click('#netWindow [data-tab=use]');const [d]=await Promise.all([p.waitForEvent('download'),p.click('#nnSave')]),file=JSON.parse(readFileSync(await d.path(),'utf8'));assert.equal(file.what,'Salt');await p.setInputFiles('#nnFile',{name:'n.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...file,name:'Back'}))});await p.waitForFunction(()=>nnNet.value==='own:Back');
 await p.evaluate(()=>studioNets.run());assert((await p.evaluate(()=>studioNets.result.score))>0);await p.click('#nnLarge');await p.waitForFunction(()=>studioResults.panels?.length===2);
 assert.deepEqual(errors,[]);console.log('Teaching a network passed');
}finally{await browser.close();server.close()}

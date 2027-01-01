/* Neural networks: the gradients, the packing, the ready networks on new earths, and the window. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
const require=createRequire(import.meta.url),E=require('../src/earth-models.js'),text=f=>readFileSync(new URL('../src/'+f,import.meta.url),'utf8'),load=f=>{const m={exports:{}};new Function('module',text(f))(m);return m.exports};
const N=load('net.js')({code:text('net-kernel.js').match(/'(.+)'/)[1]}),X=load('net-examples.js')(E,N),ready=JSON.parse(text('net-weights.js').match(/=(\{.*\});/s)[1]),g=N.shape(),w=N.fresh(g),M=N.machine(g,{learn:true}),rnd=N.random(5),n=32,m=40,some=()=>Float32Array.from({length:n*m},()=>N.normal(rnd)),a=some(),t=some();
// The gradient of every layer against small changes of its weights.
M.weights=w;M.learn(a,n,m,N.losses.values(t));const q=M.take();for(const o of g.ops)if(o.k==='conv')for(const i of [o.w,o.w+9*o.ci*o.co-5,o.b]){const e=.003,f=s=>{const v=w.slice();v[i]+=s*e;M.weights=v;const l=M.learn(a,n,m,N.losses.values(t));M.take();return l},d=(f(1)-f(-1))/(2*e);if(Math.abs(q[i])>2e-4)assert(Math.abs(d-q[i])<.05*Math.abs(q[i]),'Weight '+i+': '+d+' and '+q[i])}
const u=N.unpack(g,N.pack(g,w));assert(u.every((v,i)=>Math.abs(v-w[i])<.006));assert.throws(()=>N.unpack(g,'AAAA'));
// The ready networks on earths they have not seen.
for(const [task,least,many] of [['clean',.9,6],['salt',.3,16],['impedance',.6,6]]){const net=N.machine(g);net.weights=N.unpack(g,ready[task].w);let p=0,s=0,z=0,c=0;for(let k=0;k<many;k++){const l=X.line(700000001+17*k,{task}),y=X.use(task,net,l.input,l.nx,l.ns),b=X.score(task,y,l.answer),o=X.score(task,l.input,l.answer);p+=b[0];s+=b[1];z+=o[0];c+=o[1]}console.log(task,(p/s).toFixed(3),'without',(z/c).toFixed(3));assert(p/s>least,task+': '+p/s);if(task==='clean')assert(p/s>z/c+.04)}
const {chromium}=require('playwright'),html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1700,height:950}}),errors=[];p.setDefaultTimeout(120000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);await p.waitForTimeout(500);
 await p.evaluate(()=>{for(const [k,v] of [['noise',60]]){$(k).value=v;for(const t of ['input','change'])$(k).dispatchEvent(new Event(t,{bubbles:true}))}});await p.waitForFunction(()=>D?.c.noise===60&&!busy&&!liveDirty);
 await p.evaluate(()=>{studioNets.open();return studioNets.run()});const r=await p.evaluate(()=>({task:studioNets.result.task,score:studioNets.result.score,n:studioNets.result.y.length,all:D.c.nx*D.c.ns}));assert.equal(r.task,'clean');assert.equal(r.n,r.all);const raw=await p.evaluate(()=>{const r=studioNets.result,a=r.s.a,b=r.truth;let x=0,y=0,z=0;for(let i=0;i<a.length;i++){x+=a[i]*b[i];y+=a[i]*a[i];z+=b[i]*b[i]}return x/Math.sqrt(y*z)});console.log('Strong noise: before',raw.toFixed(3),'after',r.score.toFixed(3));assert(r.score>.75&&r.score>raw+.25,'Score '+r.score+' from '+raw);
 // Measured samples in a cycle: a wave of 12 samples.
 assert(Math.abs(await p.evaluate(()=>studioNets.cycle(Float32Array.from({length:8*600},(_,i)=>Math.sin(2*Math.PI*(i%600)/12)),8,600))-12)<.6);
 assert((await p.evaluate(()=>studioNets.onnx().length))>4*104865);
 // Every line of a 3D model, kept with the data.
 await p.evaluate(()=>{for(const [k,v] of [['dim','3D'],['lx',1200],['dx',20],['ly',150],['dy',50]]){$(k).value=v;$(k).dispatchEvent(new Event('change',{bubbles:true}))}});await p.waitForFunction(()=>D?.c.ny===4&&!busy&&!liveDirty);const it=await p.evaluate(async()=>{const i=await studioNets.volume();return {lines:i.lines,folder:i.folder,n:i.n}});assert.deepEqual(it,{lines:4,folder:'network',n:61});
 await p.evaluate(()=>{window.prompt=()=>'Short';nnSteps.value=20;nnEarths.value='salt';document.querySelector('#netWindow [data-tab=train]').click();return studioNets.start()});assert.match(await p.textContent('#netWindowStatus'),/“Short” is ready/);assert.equal(await p.evaluate(()=>nnNet.value),'own:Short');
 await p.click('#netWindow [data-tab=use]');await p.evaluate(()=>studioNets.run());await p.click('#nnLarge');await p.waitForFunction(()=>studioResults.panels?.length===2);assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Neural networks passed');

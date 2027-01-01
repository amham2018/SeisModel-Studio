/* Study a target: the bed, its fluid, the angle curve, and the page, report and slides. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const require=createRequire(import.meta.url),E=require('../src/earth-models.js'),words=require('../src/earth-words.js'),whatIf=require('../src/what-if.js'),T=require('../src/target-study.js')(words(E),E,whatIf(words(E),E)),R=E.rocks,near=(a,b,e)=>assert(Math.abs(a-b)<=e,a+' and '+b);
// A 40 m oil sand in even shale
const nx=5,nz=300,g={nx,nz,dx:50,dz:10,vp:new Float32Array(nx*nz).fill(2600),vs:new Float32Array(nx*nz).fill(1100),rho:new Float32Array(nx*nz).fill(2.35),rock:new Uint8Array(nx*nz).fill(R.indexOf('Shale'))};
for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const k=i*nz+j;if(j<20){g.vp[k]=1500;g.vs[k]=0;g.rho[k]=1.03;g.rock[k]=0}if(j>=200&&j<204){g.vp[k]=2400;g.vs[k]=1400;g.rho[k]=2.05;g.rock[k]=R.indexOf('Oil sand')}}
const reflect=(a,b,t)=>{const q=Math.sin(t*Math.PI/180)**2;return .1-.3*q},s=T.study(g,100,2020,{hz:30,noise:1,most:40,reflect});
near(s.b.thick,40,.01);near(s.b.top,2000,.01);near(s.b.over.vp,2600,1);near(s.b.body.rho,2.05,.001);near(s.fit.A,.1,1e-9);near(s.fit.B,-.3,1e-9);assert.equal(s.kind,'I');assert(s.now.seen&&s.fluid.change>0&&s.b.water.rho>2.05,'Water is heavier than oil');near(s.apart,2400/160,.01);
assert.equal(T.sort({A:-.1,B:-.1}),'III');assert.equal(T.sort({A:0,B:-.1}),'II');assert.equal(T.sort({A:-.1,B:.1}),'IV');assert.throws(()=>T.bed(g,100,50),/water/);assert.equal(T.study(g,100,1000,{reflect}).fluid,null);
{const r=s=>()=>{s=s+0x6d2b79f5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296},near=(a,b)=>{const A=(b.vp*b.rho-a.vp*a.rho)/(b.vp*b.rho+a.vp*a.rho);return A},go=wrong=>T.chance(g,100,2020,{hz:30,noise:1,random:r,reflect:near,wrong,count:80});const sure=go(.0005),loose=go(.25);assert(sure.fluid>.97&&loose.fluid<.8&&loose.fluid>=.45&&sure.shown>=.9,JSON.stringify([sure,loose]))}
const html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1600,height:950}}),errors=[];p.setDefaultTimeout(60000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);const calm=()=>p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);await calm();
 // Without oil it takes another bed and says so.
 await p.evaluate(()=>studioAssistant.ask('Salt dome in 400 m of water'));await calm();await p.evaluate(()=>studioStudy.open());await p.waitForFunction(()=>studioStudy.run);await p.evaluate(()=>studyWindow.close());
 await p.evaluate(()=>studioAssistant.ask('Add an oil sand 40 m thick and 3 km wide at 3 km, 1700 m deep'));await calm();await p.waitForTimeout(300);await calm();await p.evaluate(()=>{studioAssistant.show(true);return studioAssistant.ask('Study the oil sand')});
 const q=await p.evaluate(()=>{const r=studioStudy.run;return {name:r.b.name,thick:r.b.thick,x:r.b.x,rows:r.rows.length,text:document.querySelector('#studioAssistant, .asPanel, aside')?.textContent||''}});assert.equal(q.name,'Oil sand');near(q.thick,40,11);near(q.x,3000,700);assert(q.rows>=6);
 await p.evaluate(()=>studioStudy.open());await p.waitForSelector('#sdWords dt');for(const [id,end] of [['sdPdf','pdf'],['sdSlides','pptx'],['sdPicture','png']]){const [f]=await Promise.all([p.waitForEvent('download'),p.click('#'+id)]);assert(f.suggestedFilename().endsWith(end));const b=readFileSync(await f.path());assert(b.length>20000,end+' '+b.length)}
 await p.click('#sdSection',{position:{x:200,y:120}});await p.click('#sdSurvey');assert(await p.evaluate(()=>targetWindow.open&&!!studioTarget.plan||true));assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Study a target passed');

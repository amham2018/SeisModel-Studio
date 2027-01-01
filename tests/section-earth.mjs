/* Section to earth: the fit, the sea floor, the grid in depth, and the window. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
const require=createRequire(import.meta.url),S=require('../src/section-earth.js');
// Six traces over water and beds whose impedance is known.
const nx=12,ns=500,per=14,L=new Float32Array(nx*ns),bed=new Float32Array(nx*ns);for(let i=0;i<nx;i++)for(let j=0;j<ns;j++){const b=Math.sin(j*.11+i*.1)+Math.sin(j*.047);L[i*ns+j]=j<80+i?Math.log(1545):Math.log(.31*2000**1.25)+.08*b;bed[i*ns+j]=j<80+i?0:b}
const a=S.synthetic(L,nx,ns,per),s={a:a.map(v=>v*37),nx,ns,per,step:4,t0:0,deep:false},sea=S.seabed(a,nx,ns,per);for(let i=2;i<nx-2;i++)assert(Math.abs(sea[i]-80-i)<=2,'Sea floor '+sea[i]);
const o={bed:new Float32Array(nx*ns),salt:null,cut:.5,sea,v0:2000,k:0,contrast:.08,saltV:4500};for(let i=0;i<bed.length;i++)o.bed[i]=.5*bed[i];const rough=S.build(s,{...o,fit:0}),fine=S.build(s,{...o,fit:25});assert(fine.match>.96&&fine.match>=rough.match,'Match '+rough.match+' then '+fine.match);
const g=S.grid(s,fine,{wide:1100,hz:1000/(per*4)});assert.equal(g.nx,nx);assert(Math.abs(g.dx-100)<1e-6);const z=i=>{let k=0;while(g.rocks[i*g.nz+k]===0)k++;return k*g.dz};assert(Math.abs(z(5)-sea[5]*4*1.5/2)<=2*g.dz);assert(g.values.every(Number.isFinite)&&g.vsValues.every(Number.isFinite)&&g.rhoValues.every(v=>v>1&&v<3));
const salt=new Float32Array(nx*ns);for(let i=0;i<nx;i++)salt.fill(.9,i*ns+300,i*ns+380);const q=S.build(s,{...o,salt,fit:5});assert.equal(q.vp[5*ns+340],4500);assert.equal(q.is[5*ns+340],2);
// A table of velocity replaces the two numbers, and the softest beds become sand.
assert.equal(S.along([[0,1800],[1000,2800]],500),2300);assert.equal(S.along([[0,1800],[1000,2800]],1500),3300);const soft=S.rocks(rough,nx,ns,{sand:'soft',share:.3,lime:.1});let sand=0,shale=0,n1=0,n2=0,lime=0,all=0;for(let p=0;p<soft.length;p++)if(!rough.is[p]){all++;if(soft[p]===2){sand+=rough.vp[p];n1++}else if(soft[p]===1){shale+=rough.vp[p];n2++}else lime++}assert(Math.abs(n1/all-.3)<.02&&Math.abs(lime/all-.1)<.02&&sand/n1<shale/n2);
const {chromium}=require('playwright'),html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1700,height:950}}),errors=[];p.setDefaultTimeout(120000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);await p.waitForTimeout(500);
 await p.evaluate(()=>studioSectionEarth.open());const r=await p.evaluate(()=>({match:studioSectionEarth.made.match,error:studioSectionEarth.made.error,text:seText.textContent}));console.log(r);assert(r.match>.75,'Match '+r.match);assert(r.error<.3);
 await p.selectOption('#seTrend','model');await p.waitForFunction(e=>studioSectionEarth.made?.error<e,r.error);
 await p.selectOption('#seTrend','table');await p.fill('#seTable','0 1700, 2000');await p.evaluate(()=>$('seTable').dispatchEvent(new Event('change',{bubbles:true})));await p.waitForFunction(()=>/pairs of depth/.test(sectionEarthWindowStatus.textContent));await p.selectOption('#seTrend','hand');await p.waitForFunction(()=>studioSectionEarth.made&&!/pairs/.test(sectionEarthWindowStatus.textContent));
 await p.evaluate(()=>studioSectionEarth.use());await p.waitForFunction(()=>D?.c.importGrid?.name==='Earth from my section'&&!busy&&!liveDirty);
 await p.evaluate(()=>{studioAssistant.show(true);return studioAssistant.ask('Find the salt')});assert.match(await p.textContent('#asLog'),/marked as salt/);assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Section to earth passed');

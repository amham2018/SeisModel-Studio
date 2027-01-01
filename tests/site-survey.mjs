/* Shallow site survey: stones, echoes, beds, collapse, risk, and the window with the assistant. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const S=createRequire(import.meta.url)('../src/site-survey.js'),n=201,m=241,g={nx:n,nz:m,dx:1,dz:.25,vp:new Float32Array(n*m).fill(1600),rho:new Float32Array(n*m).fill(1.9)},T=S.clock(g,30),o={L:200,B:100,from:3,to:35,many:400,least:.4,most:4,power:2.5,f:700,q:60,water:30,step:1,noise:0,texture:0,seed:1};o.level=S.level(o,60);
const all=S.stones(o);assert.equal(all.length,800);const big=all.filter(s=>s.d>1).length/800;assert(Math.abs(big-S.larger(o,1))<.03,big+' '+S.larger(o,1));assert(all.every(s=>s.d>=.4&&s.d<=4&&s.z>=3&&s.z<=35));
// One stone under the line: its curve peaks at its place and its time, and collapses there
const one=[{x:100,y:50,z:20,d:2}],bare={...g,rho:new Float32Array(n*m).fill(1500*1.02/1600)},l=S.line(bare,T,one,50,o),peak=(l,from=0,to=l.n)=>{let b=[0,0,0];for(let i=from;i<to;i++)for(let j=0;j<l.ns;j++){const v=Math.abs(l.data[i*l.ns+j]);if(v>b[0])b=[v,i,l.t0+j*l.dt]}return b},time=2*30/1500+2*20/1600,p=peak(l),c=peak(S.collapse(l,o,1550));assert(p[1]===100&&Math.abs(p[2]-time)<2e-4,p+' '+time);assert(Math.abs(c[1]-100)<=1&&Math.abs(c[2]-time)<5e-4,c+'');
const side=peak(l,120,121);assert(Math.abs(side[2]-time*Math.hypot(50,20)/50)<3e-4);
// Closer lines and larger stones are found more often; noise costs stones
const q={...o,noise:.03,texture:.1},share=(gap,d)=>{const a=S.found(all,S.rows(100,gap),q).filter(s=>s.d>=d);return a.filter(s=>s.found).length/a.length};assert(share(5,.8)>=share(50,.8));assert(share(20,1.5)>share(20,.4));assert(S.clear(one[0],50,{...q,noise:.3})<S.clear(one[0],50,q));
// The risk against counting piles in many seas
let hit=0;const k=400;for(let i=0;i<k;i++){const a=S.stones({...o,many:60,seed:i+5});for(const [x,y] of [[50,50],[100,50],[150,50]])if(a.some(s=>s.d>=.8&&s.z<=25&&Math.hypot(s.x-x,s.y-y)<4+s.d/2))hit++}const r=S.risk({...o,many:60},4,25,.8);assert(Math.abs(hit/3/k-r)<.02,hit/3/k+' '+r);
// Beds run straight between two columns that hold the same beds
const a=Array.from({length:40},(_,j)=>j<10?'a':'b'),b=a.map((_,j)=>j<20?'a':'b'),w=S.between(a,b,.5);assert.equal([...Array(40).keys()].filter(j=>(w[2*j]?b:a)[w[2*j+1]]==='a').length,15);
const cone=S.cone(Array.from({length:40},(_,j)=>j<20?'Clay':'Sand'),new Float32Array(40).fill(200),.5);assert(cone[30].q>4*cone[10].q);
const html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1600,height:950}}),errors=[];p.setDefaultTimeout(90000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);const calm=()=>p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);await calm();
 await p.evaluate(()=>studioSite.open());await p.click('#siEarth');await p.waitForFunction(()=>siteWindow.open&&/wind-site/.test(D.c.importGrid?.benchmarkId)&&/lines/.test(siNote.textContent));const s=await p.evaluate(()=>studioSite.stats());console.log(s);assert(s.found>.5*s.big&&s.left<s.whole);
 for(const k of ['line','pile','plan','map'])await p.click('#siteWindow [data-tab='+k+']');await p.check('#siBare');await p.check('#siSharp');await p.fill('#siGap','100');await p.locator('#siGap').dispatchEvent('change');await p.waitForFunction(()=>studioSite.lines.length===4||studioSite.lines.length===3);assert((await p.evaluate(()=>studioSite.stats())).found<s.found);
 for(const [id,name] of [['siCsv','stones.csv'],['siCone','cone-log.csv'],['siSegy',/^site-line-\d+\.sgy$/]]){const [d]=await Promise.all([p.waitForEvent('download'),p.click('#'+id)]);assert.match(d.suggestedFilename(),name instanceof RegExp?name:new RegExp(name))}
 await p.evaluate(()=>siteWindow.close());await p.evaluate(()=>studioAssistant.ask('Find boulders with lines 10 m apart'));await p.waitForFunction(()=>/lines, 10 m apart, find \d+ of \d+/.test(document.body.textContent));
 assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Shallow site survey passed');

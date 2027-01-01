/* Near surface from first arrivals: times, rays, first model, inversion, and the window with picks of a file. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const N=createRequire(import.meta.url)('../src/near-surface.js'),g={nx:201,nz:61,h:10},v=1000,k=3,s=N.vertical(g,v,k,1e9),t=N.times(g,s,500),drain=it=>{let r;while(!(r=it.next()).done);return r.value};
for(const d of [300,800,1400]){const exact=2/k*Math.asinh(k*d/(2*v));assert(Math.abs(N.ground(g,t,500+d)/exact-1)<.03,'Time at '+d);let time=0,deep=0;const len=N.ray(g,t,500+d,500,(q,l)=>{time+=l*s[q];deep=Math.max(deep,q%g.nz*g.h)});assert(len>d*.98&&len<1.4*d);assert(Math.abs(time/exact-1)<.05);const turn=v/k*(Math.sqrt(1+(k*d/(2*v))**2)-1);assert(Math.abs(deep-turn)<25,'Turns at '+deep+', '+turn)}
const even=N.smooth(new Float64Array(g.nx*g.nz).fill(3),g.nx,g.nz,4,2);assert(even.every(q=>Math.abs(q-3)<1e-9));
const own=[];for(let d=50;d<1500;d+=25)own.push({d,t:2/k*Math.asinh(k*d/(2*v))});const b=N.start(own);assert(Math.abs(b.v/v-1)<.1&&Math.abs(b.k/k-1)<.25);
const truth=Float64Array.from(N.weather(g,Float32Array.from(s,q=>1/q+600),{thick:30,slow:700,rough:1,seed:2}),q=>1/q),line=drain(N.shoot(g,truth,{L:2000,shots:24,every:20,far:1000,noise:.001,wild:.01})),f=N.start(line.picks),s0=N.vertical(g,f.v,f.k),r=drain(N.invert(g,line,s0,{rounds:10})),d=[truth,r.s,s0].map(q=>N.down(g,q,150)),rms=(a,b)=>{const m=a.reduce((e,q,i)=>e+q-b[i],0)/a.length;return Math.sqrt(a.reduce((e,q,i)=>e+(q-b[i]-m)**2,0)/a.length)};
console.log({fit:r.fit.map(q=>+(1000*q).toFixed(1)),left:1000*rms(d[0],d[1]),whole:1000*rms(d[0],d[2])});assert(r.best<.004&&r.best<.3*r.fit[0]);assert(rms(d[0],d[1])<.45*rms(d[0],d[2]));
const html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1600,height:950}}),errors=[];p.setDefaultTimeout(90000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);
 await p.evaluate(()=>studioNear.open());await p.waitForFunction(()=>studioNear.line&&studioNear.truth);await p.click('#nfGo');await p.waitForFunction(()=>studioNear.run&&!studioNear.run.live);const q=await p.evaluate(()=>{const d=studioNear.delays();return [d.left,d.whole]});console.log(q);assert(q[0]<.6*q[1]);
 for(const k of ['times','delay','image'])await p.click('#nearWindow [data-tab='+k+']');const before=await p.evaluate(()=>studioNear.line.picks.length);await p.selectOption('#nfCase','valley');await p.waitForFunction(()=>!studioNear.run);assert(before>100);
 const rows=line.picks.map(p=>[5000+line.sx[p.s],5000+line.rx[p.r],1000*p.t].map(v=>v.toFixed(3)).join(',')).join('\n');await p.setInputFiles('#nfFile',{name:'my-line.csv',mimeType:'text/csv',buffer:Buffer.from('sx,rx,t\n'+rows)});await p.waitForFunction(()=>/my-line/.test(nearWindowStatus.textContent));await p.click('#nfGo');await p.waitForFunction(()=>studioNear.run&&!studioNear.run.live);const own2=await p.evaluate(()=>({fit:studioNear.run.fit,deep:nfDeep.value,note:nfNote.textContent}));console.log(own2);assert(Math.min(...own2.fit)<.3*own2.fit[0]);for(const k of ['speed','delay','image'])await p.click('#nearWindow [data-tab='+k+']');await p.click('#nfMade');await p.waitForFunction(()=>studioNear.truth&&studioNear.line);assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Near surface passed');

// Inversion with any equations: the gradient against small changes of the rock, two equations for one earth, a search, and the window.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const read=n=>readFile(new URL('../src/'+n,import.meta.url),'utf8'),code=(await Promise.all(['equation-engine.js','equation-library.js','equation-inversion.js'].map(read))).map(s=>s.replace(/if\(typeof module.*/,'')).join('\n'),{E,L,V}=new Function(code+';return {E:waveEquation,L:waveEquationLibrary,V:waveInversion}')(),text=id=>L.find(e=>e.id===id).text;
const field=(nx,nz,f)=>Float32Array.from({length:nx*nz},(_,k)=>f(Math.floor(k/nz),k%nz));
{// Gradient of the energy of the records in every property, along one direction, from differences.
 const nx=48,nz=36,mk=f=>field(nx,nz,f),rock={vp:mk((i,j)=>2200+8*j),vs:mk((i,j)=>1100+5*j),rho:mk((i,j)=>2.1+.003*j),epsilon:mk(()=>.12),delta:mk(()=>.05),dip:mk(()=>.2)},unit={vp:4,vs:2,rho:4e-3,epsilon:4e-3,delta:4e-3,dip:4e-3},shots=[{x:280,z:48}];let worst=0;
 for(const id of ['acoustic','density','vtiearth','tti','ttidip','elastic','sh','q','loss','biot']){const e=L.find(e=>e.id===id),names=E.compile(e.text).used.filter(w=>rock[w]),g={nx,nz,h:12,pad:10,hz:14,vmax:3000,record:.25,sample:.002,top:e.top,x0:0,receivers:Array.from({length:12},(_,i)=>({x:30+i*42,z:36}))},first=V.shoot({text:e.text,g,rock,shots}),given=first.given;
  for(const scale of id==='elastic'?[false,true]:[false]){const other=scale&&V.shoot({text:e.text,g,rock:{...rock,vp:mk((i,j)=>2200+8*j+500*Math.exp(-((i-24)**2+(j-18)**2)/30)),vs:mk((i,j)=>1100+5*j+300*Math.exp(-((i-30)**2+(j-14)**2)/30))},shots,given}).records,seen=scale?other.map(r=>r.map((x,i)=>x-.6*(r[i-1]||0))):first.records.map(r=>new Float32Array(r.length)),a=V.shoot({text:e.text,g,rock,shots,given,seen,want:names,scale});for(const w of names){const d=mk((i,j)=>(.6+.4*Math.sin(i*.5+j*.3))*unit[w]),at=h=>V.shoot({text:e.text,g,rock:{...rock,[w]:rock[w].map((x,i)=>x+h*d[i])},shots,given,seen,scale}).misfit,D=h=>(at(h)-at(-h))/(2*h),want=(4*D(1)-D(2))/3,got=a.gradient[w].reduce((s,x,i)=>s+x*d[i],0),off=Math.abs(got/want-1);worst=Math.max(worst,off);if(off>.02)console.log(id,w,scale,got,want);assert(off<.03,id+' '+w)}}}
 console.log('Gradients within '+(100*worst).toFixed(2)+' %');
 assert.throws(()=>V.shoot({text:text('born'),g:{},rock,shots,want:['vp']}),/smooth/);
}
{// Elastic rock without S waves is what the acoustic equation describes. A wavelet is fitted between the two.
 const nx=160,nz=60,mk=f=>field(nx,nz,f),lay=(i,j)=>1900+400*Math.sin((j+8*Math.sin(i/40))/5)+8*j,vp=mk((i,j)=>j<10?1500:lay(i,j)),rho=mk((i,j)=>j<10?1:1.74*(lay(i,j)/1000)**.25),vs=mk((i,j)=>j<10?0:lay(i,j)/1.9-150),none=mk(()=>0),g={nx,nz,h:15,pad:20,hz:4,vmax:3200,record:1.4,sample:.004,top:'absorb',x0:0,receivers:Array.from({length:40},(_,i)=>({x:i*60,z:20}))},shots=[{x:1200,z:20}],left=(rock,id)=>{const seen=V.shoot({text:text('pressure'),g,rock,shots}).records,r=V.shoot({text:text(id),g,rock,shots,seen,scale:true});return 100*Math.sqrt(r.misfit/r.power)},same=left({vp,rho,vs:none},'density'),solid=left({vp,rho,vs},'density');
 console.log('Elastic against acoustic: '+same.toFixed(1)+' % without S waves, '+solid.toFixed(1)+' % with them');assert(same<2.5&&solid>10);
}
{// A search for P and S velocity together.
 const nx=71,nz=35,h=30,mk=f=>field(nx,nz,f),blob=(i,j,x,z)=>Math.exp(-((i-x)**2+(j-z)**2)/40),start={vp:mk((i,j)=>2200+18*j),vs:mk((i,j)=>1250+10*j),rho:mk(()=>2.2)},truth={...start,vp:start.vp.map((v,k)=>v+350*blob(Math.floor(k/nz),k%nz,28,16)),vs:start.vs.map((v,k)=>v+200*blob(Math.floor(k/nz),k%nz,46,18))},fixed=mk((i,j)=>j<3?1:0),g={nx,nz,h,pad:14,hz:4,vmax:3300,record:1.3,sample:.004,top:'absorb',x0:0,receivers:Array.from({length:34},(_,i)=>({x:30+i*60,z:40}))},shots=[250,1050,1850].map(x=>({x,z:40})),limits={vp:[1800,3300],vs:[900,2000]},t=text('elastic'),given=V.steps({text:t,g:{...g,shot:shots[0]},rock:{...truth,vp:mk(()=>3300)}}),seen=V.shoot({text:t,g,rock:truth,shots,given}).records;let last;for await(const s of V.search({rock:start,limits,g,fixed,rounds:5,measure:rock=>V.shoot({text:t,g,rock,shots,given,seen,want:['vp','vs']})}))last=s;
 const off=w=>{let a=0,b=0;last.rock[w].forEach((v,k)=>{a+=(v-truth[w][k])**2;b+=(start[w][k]-truth[w][k])**2});return Math.sqrt(a/b)};console.log('Search: misfit '+last.fit.toFixed(3)+', error left in vp '+off('vp').toFixed(2)+', in vs '+off('vs').toFixed(2));assert(last.fit<.25&&off('vp')<.97&&off('vs')<.99);for(let k=0;k<3;k++)assert.equal(last.rock.vp[k],start.vp[k]);
}
const html=await readFile(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1500,height:900}}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty);
 const set=o=>p.evaluate(o=>{for(const [i,v] of Object.entries(o)){$(i).value=v;$(i).dispatchEvent(new Event('change',{bubbles:true}))}},o),ended=()=>p.waitForFunction(()=>!studioTurn.going,null,{timeout:90000}),status=()=>p.textContent('#turnWindowStatus');
 await p.evaluate(()=>studioTurn.open());await set({tnFind:'acoustic',tnTo:2,tnDown:1,tnShots:3,tnLow:3,tnHigh:3,tnRounds:3});assert.equal(await p.inputValue('#tnWhat'),'vp');await p.click('#tnRun');await p.waitForFunction(()=>studioTurn.going);await ended();assert.match(await status(),/Ready in/);
 const r=await p.evaluate(()=>{const r=studioTurn.run;return {a:r.err0.vp,b:r.err.vp,fit:r.history.map(q=>q.fit),water:r.now.vp[1]}});console.log(JSON.stringify(r));assert(r.b<r.a&&r.fit.at(-1)<.8*r.fit[0]&&r.water===1500);for(const t of ['wrong','fit','data','model'])await p.click('#turnWindow [data-tab='+t+']');
 await set({tnFind:'vtiearth',tnWhat:'epsilon'});await p.click('#tnRun');await ended();assert.match(await status(),/nothing to find/);
 await set({tnFind:'acoustic',tnMake:'pressure',tnRounds:1});assert.match(await p.textContent('#tnSame'),/other physics/);await p.click('#tnRun');await ended();assert.match(await status(),/Ready in/);
 await p.click('#tnUse');await p.waitForFunction(()=>D?.c.importGrid?.name.startsWith('Inversion result')&&!busy);assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Equation inversion passed');

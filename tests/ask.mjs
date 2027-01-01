// Requests in plain English: what is read from a sentence, what is refused, and the steps in the program.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const read=f=>readFile(new URL('../'+f,import.meta.url),'utf8');
const A=new Function(await read('src/ask.js')+';return askLibrary')()({earths:[['salt-walls','Salt walls under chalk'],['growth-delta','Delta with growth faults'],['shelf-clinoforms','Prograding shelf and valleys'],['co2-store','CO₂ storage site']],presets:['Flat layers','Dome','Marmousi-inspired','Nile Delta-inspired'],methods:[['ray','Ray tracing'],['convolution','Convolution']],settings:[['freq','Peak frequency',1,600],['noise','Random noise',0,100],['lx','Length',1,null],['ghost','Source ghost strength',0,100]].map(([id,name,min,max])=>({id,name,min,max,words:name.toLowerCase()})),tools:['Equation engine','Compare methods','Spectrum','Report']});
const steps=t=>{const r=A.parse(t);assert.deepEqual([r.unknown,r.problems],[[],[]],t+' '+JSON.stringify(r));return r.steps},kinds=t=>steps(t).map(s=>s.do+(s.id?':'+s.id:'')).join();
assert.equal(kinds('Salt model in 200 m of water, 30 Hz, 10 % noise, then shoot at 2.5 km with elastic waves at 8 Hz'),'earth:salt-walls,set:freq,set:noise,shoot');
{const [e,f,n,s]=steps('Salt model in 200 m of water, 30 Hz, 10 % noise, then shoot at 2.5 km with elastic waves at 8 Hz');assert.deepEqual([e.water,f.value,n.value,s.set.x,s.set.freq,s.physics],[200,30,10,2500,8,'elastic'])}
assert.deepEqual(['solve the elastic equations in 3D at 8 Hz','solve shale','shoot the born equation','solve Love waves at 5 Hz','solve the time-lapse equation','send this to the neural networks','send the section to spectrum','send it to a figure','open the equation engine'].map(t=>{const s=steps(t);return s.length===1?s[0].id||s[0].to||s[0].tool:s.length}),['3d-elastic','vtiearth','born','love','timelapse','Neural networks','Spectrum','Figure for a paper','Equation engine']);assert.equal(A.parse('solve biot in 3d').problems.length,1);
assert.equal(kinds('make a 3 km salt model with 6 shots and compare acoustic with elastic'),'earth:salt-walls,shoot,compare');assert.equal(A.parse('make a 3 km salt model').notes.length,1);
assert.equal(kinds('Marmousi model, 6 km long, ray tracing'),'earth:Marmousi-inspired,set:lx,set:modelMethod');assert.equal(steps('nile delta model')[0].id,'Nile Delta-inspired');assert.equal(steps('use the delta')[0].id,'growth-delta');
{const [s]=steps('compare acoustic, density and elastic in the delta, the shelf and salt at 3 Hz with 4 shots');assert.deepEqual([[...s.physics].sort(),s.earths.map(p=>p.id).sort(),s.set],[['acoustic','density','pressure'],['growth-delta','salt-walls','shelf-clinoforms'],{shots:4,low:3,high:3}])}
assert.deepEqual(steps('seabed stiffness 400, 800 and 1200 m/s with acoustic at 3 Hz')[0].beds,[400,800,1200]);assert.deepEqual(steps('seabed stiffness from 400 to 1200 m/s')[0].beds,[400,600,800,1000,1200]);
{const [s]=steps('invert elastic records with acoustic, 2.5 to 5 Hz, 6 shots');assert.deepEqual([s.make,s.physics,s.set],['pressure','acoustic',{shots:6,low:2.5,high:5}])}
{const [s]=steps('what is the velocity at 3 km, 1200 m deep?');assert.deepEqual([s.do,s.x,s.z],['ask',3000,1200])}
assert.deepEqual([kinds('open the equation engine'),kinds('undo'),kinds('export the seismic as segy'),kinds('set source ghost strength to 40'),kinds('compare methods'),kinds('water depth 500 m')],['open','undo','export:segy','set:ghost','open','water']);
// From where a setting stands, over a rock, and saving in a format.
assert.deepEqual(['make the water deeper','double the frequency','reduce the noise by 5 %','less noise','increase the water by 100 m'].map(t=>{const [s]=steps(t);return [s.do,s.id,s.times??s.add]}),[['nudge','water',1.5],['nudge','freq',2],['nudge','noise',-5],['nudge','noise',1/1.5],['nudge','water',100]]);assert.deepEqual(steps('increase the frequency to 40 Hz')[0].value,40);assert.equal(steps('show me a shot over the salt')[0].over,'salt');assert.equal(steps('build a salt basin, then save it as seg-y')[1].id,'segy');assert.equal(A.parse('make the water red').steps.length,0);
// Never a guess.
assert.match(A.parse('noise 300 %').problems[0],/0 to 100/);assert.equal(A.parse('noise 300 %').steps.length,0);assert.equal(A.parse("don't shoot").steps.length,0);assert.equal(A.parse("don't shoot").problems.length,1);assert.deepEqual(A.parse('make me a coffee').steps,[]);assert.deepEqual(A.parse('build a dome with purple cows').unknown,['purple cows']);assert.deepEqual(A.parse('').steps,[]);
console.log('Sentences passed');
const html=await read('index.html'),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1500,height:900}}),errors=[];p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy&&!liveDirty&&window.studioAsk);await p.waitForTimeout(600);
 const say=async(t,wait=true)=>{await p.keyboard.press('Control+k');await p.fill('#bSearchInput',t);await p.keyboard.press('Enter');await p.waitForTimeout(100);if(wait)await p.waitForFunction(()=>!studioAsk.busy,null,{timeout:100000});return p.evaluate(()=>studioAsk.said)},state=()=>p.evaluate(()=>[D.c.importGrid?.name||D.c.structure,D.c.freq,D.c.noise,Math.round((D.c.nx-1)*D.c.dx),D.c.modelMethod]),first=await state();
 // The examples under the field are all understood.
 await p.keyboard.press('Control+k');const all=await p.locator('.askTry').allTextContents();assert.equal(all.length,5);for(const t of all){await p.fill('#bSearchInput',t);assert.equal(await p.textContent('#askGo'),'Run',t)}
 // A name still opens the tool, and an unknown word stops the Enter key.
 await p.fill('#bSearchInput','Equation engine');assert(await p.isHidden('#askPlan'));await p.fill('#bSearchInput','build a dome with purple cows');assert.match(await p.textContent('#askPlan'),/purple cows/);await p.keyboard.press('Enter');assert(await p.evaluate(()=>!studioAsk.busy));await p.keyboard.press('Escape');assert.deepEqual(await state(),first);
 assert.match(await say('What is the velocity at 3 km, 1200 m deep?'),/Vp \d+ m\/s, Vs \d+ m\/s/);assert.match(await say('What is the velocity at 300 km, 1200 m deep?'),/9\.6 km long/);
 assert.equal(await say('Flat layers model, 4 km long, 25 Hz, no noise and use ray tracing'),'Done.');assert.deepEqual(await state(),['Flat layers',25,0,4000,'ray']);
 await p.locator('#askRun button',{hasText:/^Undo/}).click();await p.waitForFunction(()=>!studioAsk.busy);assert.equal(await p.evaluate(()=>studioAsk.said),'Everything is as before.');assert.deepEqual(await state(),first);
 // A wavelet too sharp for the samples gets finer samples.
 assert.match(await say('400 hz'),/samples are now 0\.\d+ m|samples are now [\d.]+ m/);await p.locator('#askRun button',{hasText:/^Undo/}).click();await p.waitForFunction(()=>!studioAsk.busy);assert.deepEqual(await state(),first);
 assert.equal(await say('CO2 storage model in 150 m of water'),'Done.');assert.match(await p.evaluate(()=>D.c.importGrid.benchmarkId),/^earth:co2-store:.*:150:/);
 assert.equal(await say('Flat layers, 2 km long'),'Done.');assert.deepEqual((await state()).slice(0,1),['Flat layers']);
 const shot=await say('shoot two shots at 500 m every 400 m with acoustic waves at 5 Hz, 1 s');assert(!/did not work/.test(shot),shot);assert.deepEqual(await p.evaluate(()=>[waveShots.value,waveX.value,waveStep.value,waveFreq.value,waveRecord.value,wavePhysics.value,studioWaveLab.state]),['2','500','400','5','1','acoustic','current']);
 assert.match(await say('Marmousi and seabed stiffness 600, 1000 m/s with acoustic at 3 Hz, 2 shots, 1 step, down to 1 km, the first 2 km'),/Acoustic, constant density: /);assert.deepEqual(await p.evaluate(()=>studioTurn.tour.list.map(q=>q.at)),[600,1000]);
 // Stop ends the running search.
 await say('compare acoustic with elastic at 3 Hz with 4 shots',false);await p.waitForFunction(()=>studioTurn.going);await p.locator('#askRun button',{hasText:'Stop'}).click();await p.waitForFunction(()=>!studioAsk.busy&&!studioTurn.going);assert.match(await p.evaluate(()=>studioAsk.said),/Stopped/);
 assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
console.log('Requests passed');

import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE});
try{
 const p=await browser.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const html=await readFile(new URL('../index.html',import.meta.url));
 await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());
 await p.goto('http://localhost/');await p.evaluate(()=>window.studioShell?.parameters(true));
 p.setDefaultTimeout(30000);
 const idle=()=>p.waitForFunction(()=>D&&!busy&&!liveDirty,null,{timeout:60000});
 await idle();
 await p.evaluate(()=>{$('liveUpdate').checked=false;});

 const noise=await p.evaluate(()=>{
  const quiet={...config(),noise:0,ghost:0,receiverGhost:0,domain:'Time',dt:2,ns:1500},x=Math.floor(quiet.nx/3),out={};
  const run=(c,i=x)=>{const m={...quiet,...c};effectsConfig(m);return traceBlock(m,i,i+1);};
  const base=run({}),ref=Math.max(...eventList(quiet,x,0).map(e=>Math.abs(e[1])),.001);
  const add=(c,i=x)=>{const b=i===x?base:run({},i);return run(c,i).map((v,j)=>v-b[j]);};
  const rms=a=>Math.sqrt(a.reduce((s,v)=>s+v*v,0)/a.length);
  const power=(a,f)=>{let c=0,s=0;a.forEach((v,j)=>{const q=2*Math.PI*f*j*.002;c+=v*Math.cos(q);s+=v*Math.sin(q);});return Math.hypot(c,s)/a.length;};
  for(const id of noiseTypes){
   let hit=0,finite=true,same=true;
   for(let i=0;i<quiet.nx;i+=Math.ceil(quiet.nx/12)){const c={[id]:100},a=run(c,i);finite&&=a.every(Number.isFinite);same&&=run(c,i).every((v,j)=>v===a[j]);if(add(c,i).some(v=>v!==0))hit++;}
   out[id]=[finite,same,hit>0,(a=>run({[id]:100,fxSwellShare:100,fxNoiseSeed:1}).some((v,j)=>v!==a[j]))(run({[id]:100,fxSwellShare:100}))];
  }
  const band=add({bandNoise:100,fxBandLow:20,fxBandHigh:40,fxBandSlope:0}),hum=add({humNoise:100,fxHumHz:50,fxHumHarmonics:2});
  const bandPower=(a,lo,hi)=>{let s=0;for(let f=lo;f<=hi;f+=.25)s+=power(a,f)**2;return s;};
  // Ground roll at 600 m: the 6 Hz and 16 Hz groups must arrive at their own group velocities.
  const near=Math.round((quiet.nx-1)/2)+Math.round(600/quiet.dx),r=Math.hypot(near*quiet.dx-(quiet.nx-1)*quiet.dx/2),roll=add({groundRoll:100,fxRollDecay:0},near);
  const crossing=[];for(let j=1;j<roll.length;j++)if(roll[j-1]<0&&roll[j]>=0)crossing.push(j*.002);
  const rollError=crossing.slice(3,-3).map((t,i,a)=>i&&i<a.length-1?Math.abs(2/(a[i+1]-a[i-1])-(18-14*(r/t-300)/600)):0).reduce((m,v)=>Math.max(m,v),0);
  const mean=a=>a.reduce((s,v)=>s+v,0)/a.length,u=[],v=[];for(let i=0;i<60;i++){u.push(...add({noise:100,fxNoiseMix:3},i));v.push(...add({noise:100,fxNoiseMix:3},i+1));}
  const corr=mean(u.map((a,i)=>a*v[i]))/mean(u.map(a=>a*a));
  const grown=add({noise:100,fxNoiseGrowth:300}),start=add({noise:100,fxNoiseStart:50}),end=eventList(quiet,x,0).at(-1)[0];
  return {out,band:rms(band)/ref,leak:bandPower(band,60,90)/bandPower(band,20,40),hum:power(hum,50)/power(hum,100),humRms:rms(hum)/ref,rollError,crossings:crossing.length,
   mix:Math.sqrt(mean(u.map(a=>a*a)))/ref,corr,gate:rms(start.slice(0,Math.floor(.48*end/.002)))/ref,growth:rms(grown.slice(-200))/rms(add({noise:100}).slice(-200))};
 });
 for(const [id,row] of Object.entries(noise.out))assert.deepEqual(row,[true,true,true,id!=='groundRoll'],id);
 assert(Math.abs(noise.band-1)<.15,'Band RMS '+noise.band);assert(noise.leak<1e-3,'Band leakage '+noise.leak);
 assert(Math.abs(noise.hum-2)<.05,'Hum harmonics '+noise.hum);assert(Math.abs(noise.humRms-Math.sqrt(.625))<.02);
 assert(noise.crossings>8&&noise.rollError<.8,'Ground-roll dispersion '+noise.rollError);
 assert(Math.abs(noise.mix-1)<.05,'Mixed RMS '+noise.mix);assert(Math.abs(noise.corr-40/44)<.05,'Lateral correlation '+noise.corr);
 assert(noise.gate<1e-6&&noise.growth>2,'Noise envelope '+noise.growth);
 console.log('Seven added noise types: repeatable, seeded, spectra, dispersion, lateral mixing and envelope passed');

 const geology=await p.evaluate(()=>{
  const c={...config(),geoMode:'body',noise:0,domain:'Depth'},X=(c.nx-1)*c.dx/2,Z=c.water+1000,out={};
  const at=(extra,body,x=0,z=0)=>earthColumn({...c,...extra,customBodies:[{x:X,y:0,z:Z,rx:900,ry:900,rz:200,vp:4321,rho:2.5,shape:body,...extra.body}]},Math.round((X+x)/c.dx),0).bodies;
  for(const shape of geologyShapes){
   let columns=0,events=0,ok=true;
   for(let x=-1000;x<=1000;x+=50){
    const extra=shape==='hydrate'?{body:{z:400}}:{},b=at(extra,shape,x);
    if(b.length)columns++;ok&&=b.every(a=>a.base>a.top&&a.top>=c.water&&a.v>1000&&a.r>1);
    const m={...c,customBodies:[{x:X,y:0,z:extra.body?.z??Z,rx:900,ry:900,rz:200,vp:4321,rho:2.5,shape}]};
    const e=eventList(m,Math.round((X+x)/c.dx),0);ok&&=e.every((q,i)=>q.every(Number.isFinite)&&Math.abs(q[1])<1&&(!i||q[2]>e[i-1][2]));events+=e.length;
   }
   out[shape]=[columns>0,ok];
  }
  const dyke=(dip,x)=>at({body:{dip,rx:50,rz:400}},'dyke',x)[0],steep=dyke(60,100);
  const seabed=at({body:{z:400,rz:30}},'hydrate')[0],dome=at({},'laccolith')[0];
  const trend=(e,z)=>{const m={...c,geoCell:10,customBodies:[],customFaults:[],...e},col=earthColumn(m,3,0);return earthMaterial(m,col,z)[0]/earthMaterial({...m,geoCyclic:0,geoCompact:0,geoPressure:0},col,z)[0];};
  return {out,steep:[steep.top-Z,steep.base-Z],vertical:[dyke(0,0).top-Z,dyke(0,100)===undefined],bsr:[seabed.top-c.water,seabed.base-c.water],dome:[dome.top-Z,dome.base-Z],
   compact:trend({geoCompact:20},c.water+1005),pressure:[trend({geoPressure:20},c.water+500),trend({geoPressure:20},c.water+1400)],cyclic:(()=>{const v=[];for(let z=c.water+105;z<c.water+1500;z+=10)v.push(trend({geoCyclic:10,geoCyclicPeriod:80},z));return [Math.min(...v),Math.max(...v)];})()};
 });
 for(const [shape,row] of Object.entries(geology.out))assert.deepEqual(row,[true,true],shape);
 const near=(a,b,t=1e-6)=>a.forEach((v,i)=>assert(Math.abs(v-b[i])<t,a+' != '+b));
 const s=Math.sqrt(3);near(geology.steep,[50*s,150*s],5*s*5);near([geology.vertical[0]],[-400]);assert(geology.vertical[1]);
 near(geology.bsr,[370,430]);near(geology.dome,[-200,0],1);near([geology.compact,...geology.pressure],[1.201,1,.8],2e-3);near(geology.cyclic,[.9,1.1],.01);
 console.log('Twelve added bodies and three sediment trends passed');

 // Complete generation through workers with the new controls, then an identical reload from the project file.
 const round=await p.evaluate(async()=>{
  const set=(k,v)=>{$(k).value=v;};
  set('wave','Berlage');set('wavePhaseType','Minimum phase');set('wavePhase',30);set('geoMode','body');set('geoCompact',10);
  for(const id of noiseTypes)set(id,10);
  set('fxRollFast',1200);set('fxSwellShare',80);
  researchBodies=[{x:3000,y:0,z:1200,rx:900,ry:900,rz:200,vp:4400,rho:2.2,shape:'canopy',label:'Salt'}];
  updateWave();await generate();
  const first=D.arr.slice(),saved=studioProjects.capture(),single=traceBlock(D.c,7,8);
  const local=single.every((v,j)=>v===first[7*D.c.ns+j]);
  set('wave','Ricker');set('wavePhaseType','Standard');set('wavePhase',0);set('swellNoise',0);researchBodies=[];
  const ok=await studioApplyProject(saved);await generate();
  return {local,ok,wave:[D.c.wave,D.c.wavePhaseType,D.c.wavePhase,D.c.fxRollFast,D.c.customBodies[0].shape],same:first.length===D.arr.length&&first.every((v,i)=>v===D.arr[i]),finite:first.every(Number.isFinite)};
 });
 assert.deepEqual(round,{local:true,ok:true,wave:['Berlage','Minimum phase',30,1200,'canopy'],same:true,finite:true});
 // Custom wavelet file: two columns, 1 ms sampling, a delayed spike pair.
 await p.dispatchEvent('[data-step="2"]','click');
 await p.selectOption('#wave','Custom');
 assert(await p.isVisible('#waveFile'));
 const lines=['time_ms,amplitude',...Array.from({length:61},(_,i)=>i+','+Math.exp(-((i-20)**2)/50)*(1-(i-20)**2/40))];
 await p.setInputFiles('#waveFile',{name:'w.csv',mimeType:'text/csv',buffer:Buffer.from(lines.join('\n'))});
 await p.waitForFunction(()=>$('waveFileNote').textContent.includes('61 samples'));
 const custom=await p.evaluate(()=>{const c=config(true);return [0,.005,-.01].map(t=>waveValue({...c,wavePhaseType:'Standard',wavePhase:0},t));});
 [0,5,-10].forEach((t,i)=>assert(Math.abs(custom[i]-Math.exp(-t*t/50)*(1-t*t/40))<.01,'Custom wavelet '+custom));
 await p.setInputFiles('#waveFile',{name:'bad.csv',mimeType:'text/csv',buffer:Buffer.from('0,1\n1,2\n5,3')});
 await p.waitForFunction(()=>/evenly/.test($('waveFileNote').textContent));
 assert.deepEqual(errors,[]);
 console.log('Worker parity, project reload and custom wavelet import passed');
}finally{await browser.close()}

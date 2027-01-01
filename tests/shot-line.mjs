// Midpoint gathers sorted from shots: geometry, true amplitudes from both engines, direct wave, window, SEG-Y and the GPU.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const html=await readFile(new URL('../index.html',import.meta.url)),only=process.argv[2];
const browser=await chromium.launch({args:['--enable-unsafe-webgpu','--enable-features=Vulkan','--use-webgpu-adapter=swiftshader']});
const start=async()=>{
 const p=await browser.newPage({storageState:{cookies:[],origins:[{origin:'http://localhost',localStorage:[{name:'studio-results-main',value:'off'}]}]},viewport:{width:1600,height:950}});p.errors=[];p.on('pageerror',e=>p.errors.push(e.message));p.setDefaultTimeout(150000);await p.addInitScript(()=>{if(window!==top)return;delete window.showSaveFilePicker});await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/');
 p.idle=async()=>{await p.waitForTimeout(300);await p.waitForFunction(()=>D&&!busy&&!liveDirty);await p.waitForTimeout(100)};await p.idle();
 p.set=v=>p.evaluate(v=>{for(const [k,x] of Object.entries(v)){$(k).value=x;for(const t of ['input','change'])$(k).dispatchEvent(new Event(t,{bubbles:true}))}},v);
 p.run=async()=>{await p.click('#plRun');await p.waitForFunction(()=>$('plStop').hidden);return p.textContent('#plStatus')};
 p.save=async id=>{const w=p.waitForEvent('download');await p.click(id);return readFile(await (await w).path())};
 // Three layers as a grid. lean: the reflectors deepen along the line.
 await p.evaluate(()=>{window.flat=(lean=0,more={})=>{
  const nx=121,nz=101,base={...config(),water:0,geoMode:'seismic',geoHetero:0,geoCyclic:0,geoCompact:0,geoPressure:0,customBodies:[],customFaults:[],geoHistory:'',nx,ny:1,dx:25,...more};delete base.regional;
  const lay=(x,z)=>z<610+lean*x?[2000,900,2.1]:z<1210+lean*x?[2500,1250,2.2]:[3100,1700,2.35],make=q=>{const v=new Float32Array(nx*nz);for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)v[i*nz+j]=lay(i*25,j*20)[q];return v};
  return {...base,importGrid:{name:'t',nx,ny:1,nz,dx:25,dy:25,dz:20,values:make(0),vsValues:make(1),rhoValues:make(2)}}};
  // One gather at a midpoint, sorted, with what the window does to it.
  window.sorted=async(c,o,at=1500)=>{
   const s=studioShotLine.plan({c,y:0,bins:[at],spacing:100,max:1600,count:9,freq:15,ns:401,dt:.004,free:false,shotDepth:6,receiverDepth:8,margin:500,...o}),{count,max}=s.geometry,ns=401,raw=new Float32Array(count*ns).fill(NaN);
   await studioShotLine.run(s,{stopped:()=>false,say(){},take(k,a){s.geometry.shots[k].live.forEach(({k:q},i)=>raw.set(a.subarray(i*ns,(i+1)*ns),q*ns))}});
   const wave={wave:'Ricker',freq:15},w={axis:'offset',mode:'PP',count,max,dt:.004,ns,noise:0,angles:[12,24,36],mute:.5,correct:'exact',fit:36,fluid:!o.elastic},column=pre46Column(c,Math.round(at/25),0,true),g=lineModel(column,w,wave,0,raw);
   return {raw,g,p:lineProcess(raw,g.moves,w,lineTaps()),w,column,wave};
  }});
 return p;
};
// Corrected amplitudes against the exact coefficients of the two reflectors, up to 35°.
const amplitudes=async(o,limit)=>{
 const p=await start(),rows=await p.evaluate(async o=>{const {g,p,w,column,wave}=await sorted(flat(),o),out=[];column.forEach((e,k)=>{const events=pre46Gather([e],w,wave).events;for(let i=0;i<w.count;i++){const q=events[i];if(q.pp===null||q.angle>35)continue;const j=Math.round(g.moves.t0[k]/w.dt);let m=0;for(let t=j-3;t<=j+3;t++){const v=p.gather[i*w.ns+t];if(Math.abs(v)>Math.abs(m))m=v}const sine=Math.sin(q.angle*Math.PI/180);out.push([k,q.angle,m,o.elastic?q.pp:rayCoefficients([e.a.vp,0,e.a.rho],[e.b.vp,0,e.b.rho],sine/e.a.vp)[0]])}});return out},o);
 assert(rows.length>5,JSON.stringify(rows));let worst=0;for(const [k,angle,got,want] of rows){const e=Math.abs(got/want-1);worst=Math.max(worst,e);assert(e<limit,JSON.stringify({o,k,angle,got,want}))}
 console.log('Amplitudes',JSON.stringify(o),'within',(100*worst).toFixed(1)+'%');assert.deepEqual(p.errors,[]);await p.close();
};
const all={
 async geometry(){
  const p=await start(),r=await p.evaluate(()=>{const a=shotLineLayout([0,100,200,300,400],100,400,300,4),b=shotLineLayout([500,900],400,2000,900,10),seen=new Set();a.shots.forEach(s=>s.live.forEach(({bin,k})=>{const m=bin*100;if(Math.abs(s.x+k*a.half-m)>1e-9||s.x+2*k*a.half>400)throw Error('midpoint');seen.add(bin+' '+k)}));let refused='';try{shotLineLayout([0],400,2000,500,3)}catch(e){refused=e.message}const few=shotLineLayout([0],400,2000,500,3).count;return {few,a:[a.half,a.count,a.max,a.shots.length,seen.size],b:[b.half,b.count,b.max],refused}});
  // A closer grid of shots fills wide midpoints, and a gather has at least three traces.
  assert.deepEqual(r.b,[50,10,900]);assert.equal(r.refused,'');assert(r.few>=3);assert.deepEqual(r.a.slice(0,3),[50,4,300]);assert(r.a[4]===5+3+3+1||r.a[4]===12,JSON.stringify(r));await p.close();
 },
 rays:()=>amplitudes({rays:true,elastic:true},.06),
 acoustic:()=>amplitudes({rays:false,elastic:false},.06),
 elastic:()=>amplitudes({rays:false,elastic:true,freq:15,count:5},.08),
 async engines(){
  // Curved reflectors: both engines give the same record below the critical angle, up to 800 m. A free surface too.
  const p=await start();for(const free of [false,true]){const e=await p.evaluate(async free=>{const c={...config(),water:0,geoMode:'seismic',geoHetero:0,geoCyclic:0,geoCompact:0,geoPressure:0,customBodies:[],customFaults:[],geoHistory:'',nx:121,ny:1,dx:25,structure:'Dome',relief:200,layers:[[620,2000,2.1,1000],[1300,2400,2.2,1250],[1900,3000,2.3,1650]],maxDepth:2000},o={elastic:false,free,count:5,margin:300,shotDepth:25/3,receiverDepth:25/3};const a=(await sorted(c,{...o,rays:true},1000)).raw,b=(await sorted(c,{...o,rays:false},1000)).raw;let d=0,q=0;const ns=401,n=3;for(let i=0;i<n;i++)for(let j=0;j<330;j++){const x=a[i*ns+j],y=b[i*ns+j];if(j*4<150)continue;d+=(x-y)**2;q+=y*y}return Math.sqrt(d/q)},free);console.log('Rays against the wave equation, dome, free surface '+free+': '+(100*e).toFixed(1)+'%');assert(e<.12,free+' '+e)}
  assert.deepEqual(p.errors,[]);await p.close();
 },
 async gpu(){
  const p=await start();if(!await p.evaluate(async()=>!!await navigator.gpu?.requestAdapter())){assert(!process.env.REQUIRE_WEBGPU,'WebGPU is required');console.log('No WebGPU adapter, GPU case skipped');await p.close();return}
  const r=await p.evaluate(async()=>{const c=flat(.1),o={rays:false,elastic:false,count:3,max:800,spacing:200},a=(await sorted(c,o)).raw;let ran=0;const f=waveGPURun;window.waveGPURun=(...q)=>{ran++;return f(...q)};studioWaveParts.probe=async()=>true;const b=(await sorted(c,o)).raw;let d=0,q=0;a.forEach((v,i)=>{d+=(v-b[i])**2;q+=v*v});return {ran,e:Math.sqrt(d/q)}});
  console.log('GPU against the CPU',r);assert(r.ran>=3&&r.e<1e-3,JSON.stringify(r));assert.deepEqual(p.errors,[]);await p.close();
 },
 async window(){
  const p=await start();await p.set({dim:'2D',lx:3000,dx:50,ns:300,dt:4,domain:'Time',water:0,structure:'Dome',relief:150,layers:4});await p.idle();await p.evaluate(()=>studioPrestackLine.open());
  assert(!await p.isVisible('#plRock'));await p.selectOption('#plSource','rays');assert(await p.isVisible('#plRock'));assert(!await p.isVisible('#plMode')&&!await p.isVisible('#plMargin')&&!await p.isVisible('#plShotDepth'));await p.selectOption('#plSurface','free');assert(await p.isVisible('#plShotDepth'));await p.selectOption('#plSurface','off');
  await p.fill('#plFreq','12');await p.fill('#plStep','4');await p.fill('#plCount','6');await p.fill('#plMax','1200');await p.waitForFunction(()=>/shots every .* About/.test($('plPlan').textContent));
  assert.match(await p.run(),/^16 gathers in/);const l=await p.evaluate(()=>{const {o,places,run,raw}=studioPrestackLine.line;return {n:o.count,ns:o.ns,max:o.max,places:places.length,shots:run.geometry.shots.map(s=>[s.x,s.live.length]),dead:Array.from({length:places.length*o.count},(_,i)=>!Number.isFinite(raw[i*o.ns])),some:studioPrestackLine.line.stacks.full.some(v=>v)}});assert(l.some);
  // Traces missing at the ends are marked dead. Shot numbers, channels and offsets follow the shots.
  assert(l.dead.some(v=>v)&&l.dead.filter(v=>!v).length===l.shots.reduce((a,s)=>a+s[1],0));const b=await p.save('#plSegy'),stride=240+4*l.ns;assert.equal(b.length,3600+l.places*l.n*stride);let live=0;const channels=new Map();
  l.dead.forEach((dead,i)=>{const o=3600+i*stride;assert.equal(b.readInt16BE(o+28),dead?2:1);if(dead){assert.equal(b.readFloatBE(o+240+400),0);return}live++;const shot=b.readInt32BE(o+8),sx=b.readInt32BE(o+72)/100,sy=b.readInt32BE(o+76)/100,gx=b.readInt32BE(o+80)/100,gy=b.readInt32BE(o+84)/100;assert(Math.abs(Math.hypot(gx-sx,gy-sy)-b.readInt32BE(o+36))<=.55);const at=channels.get(shot)||[];if(at.length)assert(Math.hypot(at[0][0]-sx,at[0][1]-sy)<.03);at.push([sx,sy,b.readInt32BE(o+12)]);channels.set(shot,at)});
  assert.equal(channels.size,l.shots.length);for(const [k,at] of channels)assert.deepEqual(at.map(a=>a[2]).sort((x,y)=>x-y),Array.from({length:l.shots[k-1][1]},(_,i)=>i+1));assert.match(b.subarray(0,3200).toString('latin1'),/RAY-TRACED ELASTIC SHOTS SORTED TO MIDPOINTS/);
  // New angles stack the same gathers. The picture before correction still works.
  await p.fill('#plNear','15');await p.waitForFunction(()=>studioPrestackLine.line.o.angles[0]===15);await p.check('#plBefore');await p.waitForTimeout(150);
  // Wave equation: stop keeps the finished gathers, in the order of the line.
  await p.selectOption('#plSource','waves');await p.selectOption('#plRock','acoustic');await p.fill('#plFreq','14');await p.fill('#plCount','6');await p.fill('#plStep','2');await p.fill('#plMax','1200');await p.fill('#plMargin','200');await p.waitForFunction(()=>/About/.test($('plPlan').textContent));await p.click('#plRun');await p.waitForFunction(()=>studioPrestackLine.line?.done>2);await p.click('#plStop');await p.waitForFunction(()=>$('plStop').hidden);
  const cut=await p.evaluate(()=>{const {done,places,raw,o}=studioPrestackLine.line;return [done,places.length,raw.length/o.ns/o.count,Number.isFinite(raw[(done-1)*o.count*o.ns])]});assert(cut[0]>2&&cut[0]===cut[1]&&cut[1]===cut[2]&&cut[3],cut.join());assert.match(await p.textContent('#plStatus'),/^Stopped/);
  await p.selectOption('#plSource','local');assert(await p.isVisible('#plMode'));await p.fill('#plStep','10');assert.match(await p.run(),/gathers in/);assert.deepEqual(p.errors,[]);await p.close();
 },
 async survey(){
  // An inline of a 3D survey in VTI rock below water. Crosslines are refused.
  const p=await start();await p.set({dim:'3D',lx:1500,dx:50,ly:400,dy:100,ns:250,dt:4,domain:'Time',water:150,anisoMode:'VTI'});await p.idle();await p.evaluate(()=>studioPrestackLine.open());await p.selectOption('#plSource','waves');await p.selectOption('#plWay','crossline');assert.match(await p.textContent('#plPlan'),/Shots run along inlines/);assert(await p.isDisabled('#plRun'));
  await p.selectOption('#plWay','inline');const il=await p.evaluate(()=>D.c.il+2*D.c.step);await p.fill('#plAt',String(il));await p.selectOption('#plRock','acoustic');await p.fill('#plFreq','8');await p.fill('#plStep','6');await p.fill('#plCount','4');await p.fill('#plMax','900');await p.fill('#plMargin','100');await p.fill('#plLength','900');assert.match(await p.run(),/gathers in/);assert(await p.evaluate(()=>studioPrestackLine.line.stacks.full.some(v=>v)&&studioPrestackLine.line.run.y===2));assert.deepEqual(p.errors,[]);await p.close();
 }
};
try{
 // The heavy ones use every core, so they follow each other. The window runs beside none of them.
 for(const [name,f] of Object.entries(all))if(!only||only===name){const t=Date.now();await f();console.log(name,'passed in',((Date.now()-t)/1000).toFixed(0)+' s')}
}finally{await browser.close()}

// Prestack depth migration of gathers sorted from shots: positions, true amplitudes and angles on dipping beds, a wrong velocity, the window and SEG-Y.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const html=await readFile(new URL('../index.html',import.meta.url)),only=process.argv[2],browser=await chromium.launch();
const start=async()=>{
 const p=await browser.newPage({storageState:{cookies:[],origins:[{origin:'http://localhost',localStorage:[{name:'studio-results-main',value:'off'}]}]},viewport:{width:1600,height:950}});p.errors=[];p.on('pageerror',e=>p.errors.push(e.message));p.setDefaultTimeout(150000);await p.addInitScript(()=>{if(window!==top)return;delete window.showSaveFilePicker});await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/');
 p.idle=async()=>{await p.waitForTimeout(300);await p.waitForFunction(()=>D&&!busy&&!liveDirty);await p.waitForTimeout(100)};await p.idle();
 await p.evaluate(()=>{
  // Shots over a dome, migrated. Rows hold [offset number, reflector, time error in ms, amplitude over the exact one, angle found, exact angle].
  window.imaged=async({relief=300,rays=true,elastic=false,scale=1,at=[1500,2000],count=6,more={},freq=20,smooth=50})=>{
   const dx=25,step=50,ns=451,dt=.004,c={...config(),vsRule:'ratio',water:0,geoMode:'seismic',geoHetero:0,geoCyclic:0,geoCompact:0,geoPressure:0,customBodies:[],customFaults:[],geoHistory:'',nx:141,ny:1,dx,structure:relief?'Dome':'Horizontal layers',relief,layers:[[820,2000,2.1,1000],[1420,2500,2.2,1250],[2000,3100,2.35,1700]],maxDepth:2000,...more},bins=Array.from({length:71},(_,i)=>i*step),free={stopped:()=>false,say(){}};
   const s=studioShotLine.plan({c,y:0,bins,spacing:step,max:1000,count,freq,ns,dt,rays,elastic,free:false,shotDepth:6,receiverDepth:8,margin:400}),{max}=s.geometry,n=s.geometry.count,raw=new Float32Array(bins.length*n*ns).fill(NaN);
   await studioShotLine.run(s,{...free,take(k,a){s.geometry.shots[k].live.forEach(({bin,k:q},i)=>raw.set(a.subarray(i*ns,(i+1)*ns),(bin*n+q)*ns))}});
   const rock=bins.map(x=>pre46Column(c,x/dx,0,true)),reflectors=rock.map(e=>e.map(q=>({t:pre46Ray(q.layers,0,'PP').t,z:q.z,v:q.a.vp}))),strength=rock.map(e=>elastic?1/(1-(e[0].layers[0].vs/e[0].layers[0].vp)**2):1);
   const {image,sine}=await studioShotMigration.run(studioShotMigration.plan({c,y:0,geometry:s.geometry,bins,ns,dt,freq,scale,smooth,limit:60}),{raw,reflectors,strength,...free}),rows=[];
   for(const x of at){const b=x/step;pre46Gather(rock[b],{axis:'offset',mode:'PP',count:n,max,ns:2,dt},{wave:'Ricker',freq}).events.forEach(q=>{if(q.angle===null||q.interface>2)return;const k=q.interface-1,e=rock[b][k],o=(b*n+q.trace)*ns,z=reflectors[b][k].t/dt,wide=scale===1?6:25;let j=0,a=0;for(let i=Math.round(z)-wide;i<=z+wide;i++)if(Math.abs(image[o+i])>a){a=Math.abs(image[o+i]);j=i}const [u,v,w]=[-1,0,1].map(i=>image[o+j+i]),d=.5*(u-w)/(u-2*v+w),want=elastic?q.pp:rayCoefficients([e.a.vp,0,e.a.rho],[e.b.vp,0,e.b.rho],Math.sin(q.angle*Math.PI/180)/e.a.vp)[0];rows.push([q.trace,k,1000*dt*(j+d-z),(v-.25*(u-w)*d)/want,Math.asin(sine[b][k*n+q.trace])*180/Math.PI,q.angle])})}
   return rows;
  }});
 return p;
};
const check=async(name,o,{late=1.5,loss=.12,turn=2.5,most=36}={})=>{
 const p=await start(),rows=(await p.evaluate(o=>imaged(o),o)).filter(r=>r[5]<=most),worst=(f)=>Math.max(...rows.map(f)),e=[worst(r=>Math.abs(r[2])),worst(r=>Math.abs(r[3]-1)),worst(r=>Math.abs(r[4]-r[5]))];
 console.log(name+': '+rows.length+' amplitudes, time within '+e[0].toFixed(1)+' ms, amplitude '+(100*e[1]).toFixed(1)+'%, angle '+e[2].toFixed(1)+'°');assert(rows.length>6);assert(e[0]<late&&e[1]<loss&&e[2]<turn,name+' '+JSON.stringify(rows.map(r=>r.map(v=>+v.toFixed(3)))));assert.deepEqual(p.errors,[]);await p.close();
};
const all={
 flat:()=>check('Level beds, elastic rays',{relief:0,elastic:true},{loss:.05,turn:1}),
 dome:()=>check('Beds dipping up to 12°, rays',{},{loss:.05}),
 waves:()=>check('Beds dipping up to 12°, wave equation',{rays:false,count:4,freq:15},{late:2.5}),
 vti:()=>check('VTI beds, rays',{relief:0,more:{anisoMode:'VTI',anisoEps:.12,anisoDelta:.05}},{late:2.5}),
 async velocity(){
  // A slow velocity leaves the far traces early, a fast one late.
  const p=await start(),r=await p.evaluate(async()=>{const out=[];for(const scale of [.92,1.08]){const rows=(await imaged({relief:0,scale,at:[2000]})).filter(q=>q[1]===0);out.push(rows.map(q=>q[2]))}return out});
  console.log('Residual moveout at 92% and 108%',r.map(a=>a.map(v=>v.toFixed(0)).join(' ')).join(' / '),'ms');assert(Math.abs(r[0][0])<2&&Math.abs(r[1][0])<2&&r[0].at(-1)<-10&&r[1].at(-1)>10,JSON.stringify(r));assert.deepEqual(p.errors,[]);await p.close();
 },
 async window(){
  const p=await start(),set=v=>p.evaluate(v=>{for(const [k,x] of Object.entries(v)){$(k).value=x;for(const t of ['input','change'])$(k).dispatchEvent(new Event(t,{bubbles:true}))}},v);await set({dim:'2D',lx:3000,dx:50,ns:300,dt:4,domain:'Time',water:0,structure:'Dome',relief:250,layers:4});await p.idle();await p.evaluate(()=>studioPrestackLine.open());
  assert(!await p.isVisible('#plImage'));await p.selectOption('#plSource','rays');assert(await p.isVisible('#plImage')&&!await p.isVisible('#plVelocity'));await p.fill('#plFreq','12');await p.fill('#plStep','1');await p.fill('#plCount','5');await p.fill('#plMax','800');await p.selectOption('#plImage','kirchhoff');assert(await p.isVisible('#plVelocity')&&!await p.isVisible('#plCorrectRow'));
  await p.fill('#plVelocity','20');await p.waitForFunction(()=>/70 to 130/.test($('plPlan').textContent));assert(await p.isDisabled('#plRun'));await p.fill('#plVelocity','100');
  const run=async()=>{await p.click('#plRun');await p.waitForFunction(()=>$('plStop').hidden&&!/^Model/.test($('plStatus').textContent))},text=()=>p.textContent('#plStatus');await run();assert.match(await text(),/61 gathers, migrated, in/);
  // The stack puts the crest and the flanks at the times below each midpoint, where the unmigrated one does not.
  const fit=()=>p.evaluate(()=>{const {line:l,}=studioPrestackLine,{ns,dt}=l.o;let a=0,b=0;for(let i=8;i<l.places.length-8;i++){const m=l.moves[i],s=l.stacks.full;for(let k=0;k<m.t0.length;k++){const j=Math.round(m.t0[k]/dt);if(j+2>=ns||!m.A[k])continue;a+=s[i*ns+j]*m.A[k];b+=m.A[k]**2}}return a/b}),good=await fit(),shots=await p.evaluate(()=>(window.kept=studioPrestackLine.line.raw,studioPrestackLine.line.run.geometry.shots.length));
  await p.selectOption('#plImage','none');await p.waitForFunction(()=>!studioPrestackLine.line.image&&/updated/.test($('plStatus').textContent));const poor=await fit();console.log('Stack against the reflection coefficients: migrated',good.toFixed(2),'unmigrated',poor.toFixed(2));assert(good>.7&&good<1.1&&poor<good-.3,good+' '+poor);
  // Choosing the image again uses the last one. A new velocity migrates the same shots again.
  await p.selectOption('#plImage','kirchhoff');await p.waitForFunction(()=>studioPrestackLine.line.image);for(let i=0;i<100&&Math.abs(await fit()-good)>=1e-9;i++)await p.waitForTimeout(100);assert(Math.abs(await fit()-good)<1e-9);await p.fill('#plVelocity','90');await p.press('#plVelocity','Tab');await p.waitForFunction(()=>studioPrestackLine.line.image?.want.scale===.9&&/Image updated/.test($('plStatus').textContent));assert(await p.evaluate(()=>studioPrestackLine.line.raw===window.kept));
  const save=async id=>{const w=p.waitForEvent('download');await p.click(id);return readFile(await (await w).path())},b=await save('#plSegy'),head=b.subarray(0,3200).toString('latin1');assert.match(head,/PRESTACK KIRCHHOFF DEPTH MIGRATION/);assert.match(head,/VELOCITY 90 PERCENT OF MODEL/);assert.doesNotMatch(head,/UNMIGRATED/);
  const same=await p.evaluate(()=>{const {line:l}=studioPrestackLine,i=30;return [l.o.count,l.o.ns,l.image.raw[(i*l.o.count+1)*l.o.ns+150]]}),at=3600+(30*same[0]+1)*(240+4*same[1]);assert.equal(b.readFloatBE(at+240+600),Math.fround(same[2]));await p.check('#plBefore');await p.waitForTimeout(200);assert.match(await p.textContent('#plBeforeName'),/before migration/);
  // Stop leaves the image that was there.
  await p.fill('#plSmooth','120');await p.press('#plSmooth','Tab');await p.waitForFunction(()=>!$('plStop').hidden);await p.click('#plStop');await p.waitForFunction(()=>$('plStop').hidden);assert(await p.evaluate(()=>studioPrestackLine.line.image.want.smooth===50&&$('plSmooth').value==='50'));
  if(process.env.OUT){await p.fill('#plVelocity','100');await p.press('#plVelocity','Tab');await p.waitForFunction(()=>/Image updated/.test($('plStatus').textContent)&&studioPrestackLine.line.image.want.scale===1);await p.uncheck('#plBefore');await p.waitForTimeout(400);await p.screenshot({path:process.env.OUT})}
  assert(shots>10);assert.deepEqual(p.errors,[]);await p.close();
 }
};
try{for(const [name,f] of Object.entries(all))if(!only||only.split(',').includes(name)){const t=Date.now();await f();console.log(name,'passed in',((Date.now()-t)/1000).toFixed(0)+' s')}}finally{await browser.close()}

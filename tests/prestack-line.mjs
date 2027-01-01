// Prestack line: correction, mute, angle stacks and AVO against theory, then the window and its SEG-Y files.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch();
const start=async()=>{
 const p=await browser.newPage({storageState:{cookies:[],origins:[{origin:'http://localhost',localStorage:[{name:'studio-results-main',value:'off'}]}]},viewport:{width:1600,height:950}});p.errors=[];p.on('pageerror',e=>p.errors.push(e.message));p.setDefaultTimeout(60000);await p.addInitScript(()=>{if(window!==top)return;delete window.showSaveFilePicker});await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/');
 p.idle=async()=>{await p.waitForTimeout(300);await p.waitForFunction(()=>D&&!busy&&!liveDirty);await p.waitForTimeout(100)};await p.idle();
 p.set=v=>p.evaluate(v=>{for(const [k,x] of Object.entries(v)){$(k).value=x;for(const t of ['input','change'])$(k).dispatchEvent(new Event(t,{bubbles:true}))}},v);
 p.run=async()=>{await p.click('#plRun');await p.waitForFunction(()=>$('plStop').hidden)};
 p.save=async id=>{const w=p.waitForEvent('download');await p.click(id);return readFile(await (await w).path())};return p;
};
const theory=async()=>{
 const p=await start(),r=await p.evaluate(()=>{
  // Two level reflectors far apart.
  const layer=(vp,vs,rho,dz)=>({vp,vs,rho,h:dz,eps:0,delta:0,gamma:0,dip:0,phi:0}),a=layer(2000,900,2.1,800),b=layer(2600,1300,2.25,900),c=layer(3300,1800,2.4,900),rows=[{z:800,a,b,layers:[a]},{z:1700,a:b,b:c,layers:[a,b]}],wave=Object.fromEntries(['wave',...wavePreviewParameters].map(k=>[k,D.c[k]])),taps=lineTaps();Object.assign(wave,{wave:'Ricker',freq:30,phase:0});
  const o={axis:'offset',mode:'PP',count:31,max:2400,dt:.002,ns:1200,noise:0,angles:[12,24,36],mute:.3,correct:'exact',fit:36},go=(o,seed)=>{const g=lineModel(rows,o,wave,seed);return {g,p:lineProcess(g.raw,g.moves,o,taps)}},peak=waveValue(wave,0),at=(s,t)=>{const j=t/o.dt,i=Math.floor(j),f=j-i;return s[i]*(1-f)+s[i+1]*f};
  const {g,p}=go(o),out={peak,rows:[]};
  for(let k=0;k<2;k++){
   const t0=g.moves.t0[k],exact=t=>pre46Reflect(rows[k].a,rows[k].b,Math.asin(Math.sin(t*Math.PI/180))).pp;let drift=0,amp=0,live=0;const angles=[];
   for(let i=0;i<o.count;i++){const s=p.gather.subarray(i*o.ns,(i+1)*o.ns),j=Math.round(t0/o.dt);if(!Number.isFinite(s[j]))continue;live++;let m=0,w=0;for(let q=j-12;q<=j+12;q++)if(Math.abs(s[q])>m){m=Math.abs(s[q]);w=q}drift=Math.max(drift,Math.abs(w-t0/o.dt));
    const x=o.max*i/(o.count-1),angle=Math.asin(g.moves.sine[k*o.count+i])*180/Math.PI,rc=pre46Gather([rows[k]],{...o},wave).events.find(e=>e.trace===i).pp;angles.push([angle,rc]);amp=Math.max(amp,Math.abs(at(s,t0)-peak*rc)/Math.abs(rows[k]&&angles[0][1]))}
   const mean=(lo,hi)=>{const q=angles.filter(([a])=>a>=lo&&a<hi);return peak*q.reduce((s,[,r])=>s+r,0)/q.length},fit=pre46Fit(angles.filter(([a])=>a<=36).map(([angle,pp])=>({angle,pp})));
   out.rows.push({drift,amp,live,near:[at(p.near,t0),mean(0,12)],mid:[at(p.mid,t0),mean(12,24)],far:[at(p.far,t0),mean(24,36)],full:[at(p.full,t0),mean(0,90)],A:[at(p.A,t0),peak*fit.intercept],B:[at(p.B,t0),peak*fit.gradient],rock:[g.moves.A[k],fit.intercept]});
  }
  // Stretch mute: the farthest live trace of a reflector follows from its times.
  const wide=go({...o,mute:5}).p.gather,count=a=>a.reduce((n,v)=>n+Number.isFinite(v),0);out.mute=[count(p.gather),count(wide)];
  // Hyperbola is exact below one layer and not below two.
  const v=go({...o,correct:'velocity',mute:5}).g.moves;out.near=[v.near[0]*2000**2,v.near[1],v.out[o.count*2-1]];
  // An angle gather has the same coefficients.
  const ang=go({...o,axis:'angle',count:31,max:30}),one=pre46Ray([a],Math.sin(20*Math.PI/180)/2000,'PP');out.angle=[at(ang.p.gather.subarray(20*o.ns,21*o.ns),ang.g.moves.t0[0]),peak*pre46Gather([rows[0]],{...o,axis:'angle',count:2,max:20},wave).events[1].pp,at(ang.p.A,ang.g.moves.t0[0]),out.rows[0].A[0]];
  // Noise: its strength, and other noise for another gather.
  const quiet=go({...o,max:1e-3}).g.raw,n1=go({...o,noise:.02,max:1e-3},1).g.raw,n2=go({...o,noise:.02,max:1e-3},2).g.raw,d=n1.map((v,i)=>v-quiet[i]);let e=0,x=0;d.forEach((v,i)=>{e+=v*v;x+=v*(n2[i]-quiet[i])});out.noise=[Math.sqrt(e/d.length),x/e];
  out.trend=lineTrend([[1,-.8],[2,-1.6],[-1,.8],[.5,3],[.2,-.16]]);
  return out;
 });
 for(const q of r.rows){assert(q.live>8&&q.drift<=1&&q.amp<.03,JSON.stringify(q));for(const k of ['near','mid','far','full','A','B'])if(Number.isFinite(q[k][1]))assert(Math.abs(q[k][0]-q[k][1])<.03*Math.max(.05,Math.abs(q[k][1])),k+' '+JSON.stringify(q));assert(Math.abs(q.rock[0]-q.rock[1])<2e-3,JSON.stringify(q.rock))}
 assert(r.mute[0]<.9*r.mute[1],r.mute.join());assert(Math.abs(r.near[0]-1)<1e-6);assert(Math.abs(r.near[1]/r.near[2]-1)>1e-3);assert(Math.abs(r.angle[0]-r.angle[1])<2e-3&&Math.abs(r.angle[2]-r.angle[3])<5e-3,r.angle.join());assert(Math.abs(r.noise[0]-.02)<.002&&Math.abs(r.noise[1])<.05,r.noise.join());assert(Math.abs(r.trend+.8)<1e-9);
 assert.deepEqual(p.errors,[]);await p.close();
};
const window_=async()=>{
 const p=await start();await p.set({dim:'2D',lx:2000,dx:25,ns:400,dt:4,domain:'Time',water:0});await p.idle();await p.evaluate(()=>$('prestackLineOpen').click());assert(await p.isVisible('#prestackLine'));assert(!await p.isVisible('#plWay'));
 // Wrong settings are named and stop the run.
 await p.fill('#plMid','8');assert.match(await p.textContent('#plPlan'),/must increase/);assert(await p.isDisabled('#plRun'));await p.fill('#plMid','24');await p.fill('#plCount','12');await p.fill('#plMax','1800');
 await p.waitForFunction(()=>/About/.test($('plPlan').textContent));const n=await p.evaluate(()=>D.c.nx);await p.run();assert.match(await p.textContent('#plStatus'),new RegExp('^'+n+' gathers in'));
 // Sections are the stacks of the gathers. The size told before the run is the size of the file.
 const plan=await p.evaluate(()=>{const L=studioPrestackLine.line;return {ns:L.o.ns,size:3600+L.places.length*L.o.count*(240+4*L.o.ns)}}),raw=await p.save('#plSegy'),stride=240+4*plan.ns,at=(i,k)=>3600+(i*12+k)*stride;assert.equal(raw.length,plan.size);
 const h=(b,o,q)=>b.readInt32BE(o+q);assert.equal(raw.readInt16BE(3212),12);assert.equal(raw.readUInt16BE(3220),plan.ns);
 for(const [i,k] of [[0,0],[3,5],[n-1,11]]){const o=at(i,k);assert.deepEqual([0,8,12,20,36,192].map(q=>h(raw,o,q)),[i*12+k+1,i+1,k+1,await p.evaluate(i=>D.c.xl+i*D.c.step,i),Math.round(1800*k/11),await p.evaluate(i=>D.c.xl+i*D.c.step,i)]);assert(Math.abs(Math.hypot(h(raw,o,80)-h(raw,o,72),h(raw,o,84)-h(raw,o,76))/100-1800*k/11)<.03)}
 // One midpoint holds the gather of the Prestack tab.
 const same=await p.evaluate(()=>{const {c,o,wave,places}=studioPrestackLine.line;return Array.from(pre46Gather(pre46Column(c,places[3].x,0,true),{...o,mute:90},wave).arr.subarray(5*o.ns,6*o.ns))});{const top=Math.max(...same.map(Math.abs)),gap=Math.max(...same.map((v,j)=>Math.abs(raw.readFloatBE(at(3,5)+240+4*j)-v)));assert(top>.01&&gap<=1e-7*top,gap+" "+top)}
 await p.selectOption('#plFile','corrected');const nmo=await p.save('#plSegy');assert.equal(nmo.length,raw.length);assert(await p.evaluate(v=>{const L=studioPrestackLine,g=L.gather(3).gather,ns=L.line.o.ns;return v.every((x,j)=>x===(Number.isFinite(g[5*ns+j])?g[5*ns+j]:0))},Array.from({length:plan.ns},(_,j)=>nmo.readFloatBE(at(3,5)+240+4*j))));
 // Click a place, step with a key, and every section.
 const box=await p.locator('#plSection').boundingBox();await p.mouse.click(box.x+54+(box.width-64)*.25,box.y+box.height/2);assert.equal(await p.evaluate(()=>studioPrestackLine.pick.i),Math.floor(n*.25));await p.press('#plSection','ArrowRight');assert.equal(await p.evaluate(()=>studioPrestackLine.pick.i),Math.floor(n*.25)+1);assert.match(await p.textContent('#plRead'),/intercept .* from the rock/);
 // The followed reflector keeps a similar coefficient from one midpoint to the next.
 assert(await p.evaluate(()=>{const S=studioPrestackLine,l=S.follow(),a=l.map((k,i)=>k<0?NaN:S.line.moves[i].A[k]);return l[S.pick.i]===S.pick.k&&a.every((v,i)=>!i||!(Math.abs(v-a[i-1])>.02+.4*Math.max(Math.abs(v),Math.abs(a[i-1]))))}));
 for(const v of ['near','mid','far','change','A','B','fluid']){await p.click('#plViews [data-view='+v+']');await p.waitForTimeout(60);assert.equal(await p.getAttribute('#plViews [data-view='+v+']','aria-pressed'),'true')}
 const stack=await p.save('#plStack');assert.equal(stack.length,3600+n*stride);const text=stack.subarray(0,3200).toString('latin1');assert.match(text,/FLUID FACTOR/);
 const csv=(await p.save('#plCsv')).toString().trim().split('\n');assert.equal(csv.length-1,await p.evaluate(()=>studioPrestackLine.table().length));assert.equal(csv[0].split(',').length,csv[1].split(',').length);assert((await p.save('#plPng')).length>20000);
 // New angles use the same gathers.
 await p.evaluate(()=>{window.was=[studioPrestackLine.line.stacks.near,studioPrestackLine.line.raw]});await p.fill('#plNear','18');await p.waitForFunction(()=>studioPrestackLine.line.o.angles[0]===18);assert(await p.evaluate(()=>studioPrestackLine.line.raw===was[1]&&studioPrestackLine.line.stacks.near.some((v,i)=>v!==was[0][i])));
 // Stop keeps the finished part.
 await p.fill('#plCount','200');await p.fill('#plDt','0.5');await p.click('#plRun');await p.waitForFunction(()=>studioPrestackLine.line?.done>1);await p.click('#plStop');await p.waitForFunction(()=>$('plStop').hidden);const cut=await p.evaluate(()=>{const L=studioPrestackLine.line;return [L.done,L.places.length,L.stacks.full.length/L.o.ns]});assert(cut[0]<n&&cut[0]===cut[1]&&cut[1]===cut[2],cut.join());assert.match(await p.textContent('#plStatus'),/^Stopped/);
 // Converted waves have no intercept. Angle gathers need no correction.
 await p.fill('#plCount','10');await p.fill('#plDt','2');await p.selectOption('#plMode','PS');await p.selectOption('#plAxis','angle');assert(!await p.isVisible('#plMute'));assert.equal(await p.inputValue('#plMax'),'40');await p.run();assert(await p.isDisabled('#plViews [data-view=A]'));assert(await p.isDisabled('#plCsv'));assert(await p.evaluate(()=>studioPrestackLine.line.stacks.far.some(v=>v)));
 // A new model removes the line.
 await p.click('#plClose');await p.set({lx:2500});await p.idle();assert.equal(await p.evaluate(()=>studioPrestackLine.line),null);
 assert.deepEqual(p.errors,[]);await p.close();
};
const survey=async()=>{
 const p=await start();await p.set({dim:'3D',lx:1000,dx:25,ly:600,dy:50,ns:300,dt:4,domain:'Time',water:200,anisoMode:'VTI'});await p.idle();await p.evaluate(()=>studioPrestackLine.open());
 // A crossline, every second midpoint, without room for the gathers in memory.
 await p.selectOption('#plWay','crossline');const c=await p.evaluate(()=>({il:D.c.il,xl:D.c.xl,step:D.c.step,ny:D.c.ny}));await p.fill('#plAt',String(c.xl+7*c.step));await p.fill('#plStep','2');await p.fill('#plCount','8');await p.fill('#plNoise','0.01');
 await p.evaluate(()=>{const f=studioCheckAllocation;let k=0;window.studioCheckAllocation=function(...a){if(a[1]==='Prestack line'&&k++%2)throw Error('full');return f(...a)}});await p.run();assert.match(await p.textContent('#plStatus'),/modelled again/);
 const n=Math.ceil(c.ny/2),l=await p.evaluate(()=>{const L=studioPrestackLine.line;return {n:L.places.length,raw:L.raw,ns:L.o.ns,g:Array.from(studioPrestackLine.gather(2).raw.subarray(0,300))}});assert.deepEqual([l.n,l.raw],[n,null]);
 const b=await p.save('#plSegy'),stride=240+4*l.ns,o=3600+2*8*stride;assert.equal(b.length,3600+n*8*stride);assert.deepEqual([188,192,20].map(q=>b.readInt32BE(o+q)),[c.il+4*c.step,c.xl+7*c.step,c.il+4*c.step]);l.g.forEach((v,j)=>assert.equal(b.readFloatBE(o+240+4*j),v));
 assert.deepEqual(p.errors,[]);await p.close();
};
try{const all={theory,window:window_,survey},t=await Promise.allSettled(Object.entries(all).map(([,f])=>f()));t.forEach((r,i)=>{if(r.status==='rejected')console.error(Object.keys(all)[i],r.reason)});assert(t.every(r=>r.status==='fulfilled'));console.log('Prestack line passed.')}finally{await browser.close()}

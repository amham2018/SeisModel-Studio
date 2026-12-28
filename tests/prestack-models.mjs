// Prestack gathers on every kind of earth model: same reflectors as the main section, window, and SEG-Y export.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1500,height:900}}),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(60000);
 const html=await readFile(new URL('../index.html',import.meta.url));
 await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());
 await p.goto('http://localhost/');await p.evaluate(()=>window.studioShell?.parameters(true));
 const idle=()=>p.waitForFunction(()=>D&&!busy&&!liveDirty);await idle();
 const out=await p.evaluate(()=>{
  const base={...config(),water:0,geoMode:'seismic',geoHetero:0,geoCyclic:0,geoCompact:0,geoPressure:0,customBodies:[],customFaults:[],geoHistory:'',nx:61,ny:1};delete base.importGrid;delete base.regional;
  const body={x:30*base.dx,y:0,z:900,rx:600,ry:600,rz:120,vp:4500,vs:2500,rho:2.16,shape:'ellipse'};
  // A grid with a water layer, one constant bed and one fast bed. It carries no S-wave velocity.
  const nz=101,values=new Float32Array(61*nz).map((_,k)=>{const j=k%nz;return j<10?1500:j<40?2200:j<70?3000:3600;}),grid={name:'test',nx:61,ny:1,nz,dx:base.dx,dy:base.dy,dz:20,values,rho:2.2};
  const cases={dry:base,water:{...base,water:250},body:{...base,geoMode:'body',customBodies:[body]},wet:{...base,water:250,geoMode:'body',customBodies:[body]},cells:{...base,geoHetero:8,geoCell:20},cyclic:{...base,water:100,geoCyclic:10,geoCyclicPeriod:120},history:{...base,water:100,geoHistory:''},grid:{...base,importGrid:grid}};
  const result={};
  for(const [name,c] of Object.entries(cases)){
   if(name==='history'){c.geoHistory=JSON.stringify(geologyHistory.scenario('Salt basin with diapirs',c));c.maxDepth=modelBottom(c);}
   let gap=0,count=0,time=0;
   for(const x of [5,30,52]){
    const a=pre46Column(c,x,0),e=eventList(c,x,0).filter(r=>r[2]>(c.water||0)+1e-6);
    count+=a.length;if(a.length!==e.length){gap=Infinity;continue;}
    a.forEach((r,i)=>{gap=Math.max(gap,Math.abs(r.z-e[i][2]),Math.abs(pre46Reflect(r.a,r.b,0).pp-e[i][1]));time=Math.max(time,Math.abs(pre46Ray(r.layers,0,'PP').t-e[i][0]));});
   }
   const seabed=c.water>0?pre46Column(c,5,0,true).length-pre46Column(c,5,0).length:0,first=c.water>0?pre46Column(c,5,0,true)[0]:null;
   const g=pre46Gather(pre46Column(c,30,0,true),{mode:'PP',axis:'offset',max:1500,count:5,ns:1500,dt:.002},c),s=pre46Gather(pre46Column(c,30,0,true),{mode:'PS',axis:'angle',max:25,count:5,ns:1500,dt:.002},c);
   result[name]={gap,count,time,seabed,first:first&&[first.z,first.a.vp,first.a.vs],ok:[g,s].every(q=>q.arr.every(Number.isFinite)&&q.arr.some(v=>v)),normal:Math.max(...s.arr.subarray(0,1500).map(Math.abs))};
  }
  // VTI and TTI are included. Vertical times match the section, whose dispersion relation neglects shear stiffness.
  const vti={...cases.water,...anisoDefaults,anisoMode:'VTI'},v=pre46Column(vti,30,0),i=pre46Column(cases.water,30,0),far=q=>pre46OffsetRay(q.at(-1).layers,2500,'PP').t;
  const lean={...vti,anisoMode:'TTI',anisoSource:'Uniform',anisoTiltMode:'Constant',anisoTilt:30},l=pre46Column(lean,30,0),m=pre46Column(lean,30,0,false,-1),section=eventList(lean,30,0).filter(r=>r[2]>250+1e-6),same=pre46Column({...lean,anisoTilt:0},30,0),straight=pre46Column({...lean,anisoMode:'VTI'},30,0);
  const at=(q,x,mode)=>pre46OffsetRay(q.at(-1).layers,x,mode).t,tti={dip:[l.at(-1).a.dip,m.at(-1).a.dip],count:[l.length,section.length],time:Math.max(...l.map((r,i)=>Math.abs(pre46Ray(r.layers,0,'PP').t/section[i][0]-1))),rc:Math.max(...l.map((r,i)=>Math.abs(pre46Anisotropic(r.a,r.b,0).pp-section[i][1]))),pp:Math.abs(at(l,1500,'PP')-at(m,1500,'PP')),ps:Math.abs(at(l,1500,'PS')-at(m,1500,'PS')),zero:Math.abs(at(same,1500,'PS')-at(straight,1500,'PS'))};
  return {result,vti:[v.at(-1).a.eps,far(v)<far(i),v[0].layers[0].eps||0],tti};
 });
 for(const [name,r] of Object.entries(out.result)){assert(r.gap<1e-5,name+' '+JSON.stringify(r));assert(r.time<2e-3,name+' time '+r.time);assert(r.count>3&&r.ok,name+' '+JSON.stringify(r));assert(r.normal<1e-9,name+' conversion at zero angle');if(r.first){assert.equal(r.seabed,1);assert.equal(r.first[1],1500);assert.equal(r.first[2],0);}}
 assert(out.vti[0]>0&&out.vti[1]&&out.vti[2]===0,JSON.stringify(out.vti));{const t=out.tti;console.log('TTI column',JSON.stringify(t));assert(Math.abs(t.dip[0]-Math.PI/6)<1e-9&&t.dip[1]===-t.dip[0]);assert.equal(...t.count);assert(t.time<4e-3&&t.rc<5e-3&&t.pp<1e-9&&t.ps>1e-3&&t.zero<1e-9,JSON.stringify(t));}

 // In the window: salt scenario from the current model, then the SEG-Y file.
 await p.evaluate(()=>{$('water').value='200';$('water').dispatchEvent(new Event('change',{bubbles:true}));});await idle();
 await p.evaluate(()=>{$('geoHetero').value='6';$('geoHetero').dispatchEvent(new Event('change',{bubbles:true}));});await idle();
 await p.evaluate(()=>{for(const [k,v] of Object.entries({pre46Axis:'offset',pre46X:20,pre46Max:1800,pre46Count:13,pre46Ns:1200,pre46GatherCount:2})){$(k).value=v;$(k).dispatchEvent(new Event(k==='pre46Axis'?'change':'input',{bubbles:true}));}$('pre46Max').value=1800;$('pre46Run').click();});
 await p.waitForFunction(()=>!$('pre46Run').disabled);
 assert.match(await p.locator('#pre46Status').textContent(),/^PP offset gather/);
 assert.match(await p.locator('#pre46InterfaceInfo').textContent(),/^Reflector \d+ of \d+ at [\d.]+ m\. Vp \/ Vs, density/);
 const file=p.waitForEvent('download');await p.evaluate(()=>$('pre46Segy').click());
 const b=await readFile(await (await file).path()),dx=await p.evaluate(()=>num('dx')),stride=240+4800;
 assert.equal(b.length,3600+26*stride);assert.equal(b.readUInt16BE(3220),1200);assert.equal(b.readUInt16BE(3216),2000);
 const head=i=>[8,20,36,72,80].map(q=>b.readInt32BE(3600+i*stride+q)),first=head(12),second=head(25);
 assert.equal(first[2],1800);assert.equal(second[0],2);assert.equal(second[1]-first[1],1);assert.equal(Math.hypot(b.readInt32BE(3600+12*stride+80)-b.readInt32BE(3600+12*stride+72),b.readInt32BE(3600+12*stride+84)-b.readInt32BE(3600+12*stride+76)),180000);
 const same=await p.evaluate(()=>Array.from(scienceGather().arr.subarray(1200,2400)));for(let j=0;j<1200;j+=7)assert.equal(b.readFloatBE(3600+stride+240+4*j),same[j]);
 await p.evaluate(()=>{$('pre46Fit').click();});assert.match(await p.locator('#pre46Status').textContent(),/PP AVA fit|Error: /);
 // TTI in the window: converted waves differ between the two sides of the shot.
 await p.evaluate(()=>{for(const [k,v] of Object.entries({anisoMode:'TTI',anisoSource:'Uniform',anisoTiltMode:'Constant',anisoTilt:30})){$(k).value=v;$(k).dispatchEvent(new Event('change',{bubbles:true}));}});await idle();
 const gather=async(mode,side)=>{await p.evaluate(([m,s])=>{$('pre46Mode').value=m;$('pre46Mode').dispatchEvent(new Event('change',{bubbles:true}));$('pre46Side').value=s;$('pre46Run').click();},[mode,side]);await p.waitForFunction(()=>!$('pre46Run').disabled);assert.match(await p.locator('#pre46Status').textContent(),/offset gather/);assert.equal(await p.evaluate(()=>$('pre46SideBox').hidden),mode==='PP');return p.evaluate(()=>Array.from(scienceGather().arr));};
 const same2=(a,b)=>a.reduce((t,v,i)=>Math.max(t,Math.abs(v-b[i])),0),[pp,qq,ps,qs]=[await gather('PP','1'),await gather('PP','-1'),await gather('PS','1'),await gather('PS','-1')];
 assert(pp.some(v=>v)&&same2(pp,qq)===0&&ps.some(v=>v)&&same2(ps,qs)>1e-3);assert.match(await p.locator('#pre46ResultSummary').textContent(),/TTI, receivers towards smaller X/);
 const lean=p.waitForEvent('download');await p.evaluate(()=>$('pre46Segy').click());const t=await readFile(await (await lean).path());assert.equal(t.readInt32BE(3600+12*stride+36),-1800);for(const q of [0,4])assert.equal(t.readInt32BE(3600+12*stride+80+q),b.readInt32BE(3600+12*stride+72+q));
 assert(dx>0);assert.deepEqual(errors,[]);console.log('Prestack models passed',JSON.stringify(Object.fromEntries(Object.entries(out.result).map(([k,r])=>[k,r.count]))));
}finally{await browser.close();}

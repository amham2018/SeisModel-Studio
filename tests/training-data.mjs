// Labelled training data: labels against exact geometry, then complete batches in the browser.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const src=['stratigraphy','geology-history'].map(f=>readFileSync(new URL('../src/'+f+'.js',import.meta.url),'utf8')).join('\n'),G=new Function('const layerGap=()=>1,depth=(c,k)=>c.layers[k][0];'+src+';return geologyHistory')(),rad=Math.PI/180;
const layers=[[600,2300,2.1,1100],[1200,2800,2.25,1500],[1900,3400,2.4,1900],[2600,4200,2.55,2400]],base={nx:201,ny:1,dx:25,dy:25,water:100,seed:4,layers,vpvs:1.8,dz:5};
const conf=(list,o={})=>{const c={...base,...o};c.geoHistory=JSON.stringify(list.map(([t,p={}])=>G.create(t,c,p)));return c;};
// The point labels agree with the rock model in every event and scenario, in 2D and 3D.
for(const o of [{},{ny:9,nx:121}])for(const [name,list] of [...Object.keys(G.types).map(t=>[t,[['layering'],['fault',{x:35}],[t]]]),...Object.keys(G.scenarios).map(s=>[s,null])]){
 const c=list?conf(list,o):{...base,...o};if(!list)c.geoHistory=JSON.stringify(G.scenario(name,c));const faults=G.faults(c),sides=new Int16Array(faults.length);
 for(let i=0;i<14;i++){const x=Math.round(i*(c.nx-1)/13),y=o.ny?i%o.ny:0;for(let z=7;z<2500;z+=97){const l=G.label(c,x,y,z,sides),p=G.trace(G.model(c),x*c.dx,y*c.dy,z,{});assert.equal(l.k,p.k,name+' '+x+' '+z);assert(l.k===-2?l.layer>100&&l.age>0&&l.age<1:l.layer===l.k+2&&Math.floor(l.age)===l.layer,name);assert(l.n<=faults.length);}}
}
// Planes, throws and directions.
const side=(c,x,z)=>{const s=new Int16Array(G.faults(c).length);G.label(c,x,0,z,s);return s;};
{const c=conf([['fault',{x:30,dip:60,slip:200}]]),[f]=G.faults(c);assert.equal(f.type,'normal');assert(Math.abs(f.throw-200*Math.sin(60*rad))<1e-9);for(const z of [200,900,1700]){const edge=(1500+z/Math.tan(60*rad))/25;assert.deepEqual([side(c,Math.floor(edge),z)[0],side(c,Math.ceil(edge),z)[0]],[-1,1]);}}
{const a=c=>G.faults(c).map(f=>f.type+' '+Math.round(f.az));assert.deepEqual(a(conf([['fault',{dip:60,slip:-90,az:180}]])),['reverse 180']);assert.deepEqual(a(conf([['fault',{dip:25,slip:-90}]])),['thrust 0']);assert.deepEqual(a(conf([['thrust']])),['thrust 180']);assert.deepEqual(a(conf([['fault',{slip:0}]])),['strike-slip 0']);
 assert.deepEqual(a(conf([['blocks',{count:3}]])),['normal 0','normal 180','normal 0']);assert.equal(G.faults(conf([['flower',{count:3,throw:80,lateral:0}]])).length,6);assert(G.faults(conf([['flower',{throw:-80}]])).every(f=>f.type==='negative flower'&&f.throw>0||f.type==='strike-slip'));}
// Inversion: the deepest bed keeps extension minus inversion, the beds above the rift are lifted, and the beds above the tip are unbroken.
{const S=Math.sin(60*rad),c=conf([['inversion',{x:10,dip:60,slip:300,back:120,top:1000,thick:480,tip:300,fold:200,reach:0}]]),[f]=G.faults(c);assert.equal(f.type,'inversion');assert(Math.abs(f.throw-180*S)<1e-9&&Math.abs(f.upper+120*S)<1e-9);
 const left=G.column(c,0,0).bounds,right=G.column(c,190,0).bounds;assert(Math.abs(right[3]-left[3]-180*S)<.05,'Deep offset '+(right[3]-left[3]));assert(Math.abs(right[0]-left[0]+120*S)<.05,'Upper offset '+(right[0]-left[0]));
 const s=new Int16Array(1);for(const z of [350,1500,2300]){const edge=(500+z/Math.tan(60*rad))/25;assert(G.label(c,Math.floor(edge),0,z,s)&&s[0]===-1&&G.label(c,Math.ceil(edge),0,z,s)&&s[0]===1);}G.label(c,30,0,200,s);assert.equal(s[0],0);
 let jump=0,last=null;for(let x=0;x<201;x+=.1){const o=G.trace(G.model(c),x*25,0,150,{}),v=o.t;if(last!==null)jump=Math.max(jump,Math.abs(v-last));last=v;}assert(jump<6,'Fold above the tip jumps '+jump);}
// Erosion ends an older fault. Fault 1 is the youngest.
{const c=conf([['fault',{x:30,slip:100}],['unconformity',{depth:800,relief:0}],['listric',{x:60}]]);assert.deepEqual(G.faults(c).map(f=>f.type),['listric','normal']);const s=new Int16Array(2),l=G.label(c,10,0,500,s);assert.equal(l.layer,102);assert.equal(s[1],0);assert(G.label(c,10,0,1500,s).age>1&&s[1]===-1);}
console.log('Label geometry passed');

const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch(),html=readFileSync(new URL('../index.html',import.meta.url));
async function start(){
 const p=await browser.newPage({viewport:{width:1500,height:950}}),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(90000);await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/');await p.waitForFunction(()=>D&&!busy&&!liveDirty);
 await p.evaluate(()=>{window.put=(id,v)=>{const e=$(id);if(e.type==='checkbox')e.checked=v;else e.value=v;for(const t of ['input','change'])e.dispatchEvent(new Event(t,{bubbles:true}))};window.saved=[];window.zipReal=download;download=(name,parts)=>saved.push(new Blob(parts).arrayBuffer().then(b=>[name,b]));
  window.unzip=b=>{const v=new DataView(b),out={};let i=0;while(v.getUint32(i,true)===0x04034b50){const n=v.getUint16(i+26,true),s=v.getUint32(i+18,true),name=new TextDecoder().decode(new Uint8Array(b,i+30,n));out[name]=b.slice(i+30+n,i+30+n+s);i+=30+n+s}return out};
  window.npy=b=>{const n=new DataView(b).getUint16(8,true),h=new TextDecoder().decode(new Uint8Array(b,10,n)),d=b.slice(10+n);return {type:h.match(/'<(..)'/)[1],shape:h.match(/\(([^)]*)\)/)[1].split(',').map(Number),a:h.includes('<i2')?new Int16Array(d):new Float32Array(d)}};
  window.batch=async o=>{for(const [k,v] of Object.entries(o))put(k,v);saved.length=0;await $('rdML').onclick();const files={};for(const [name,b] of await Promise.all(saved))for(const [k,v] of Object.entries(unzip(b)))files[name+'|'+k]=v;return files};
 });
 return {p,errors};
}
const settle=p=>p.waitForFunction(()=>D&&!busy&&!liveDirty);
async function varied(){
 const {p,errors}=await start();
 const r=await p.evaluate(async()=>{
  put('rdGeology','varied');const files=await batch({rdCount:10}),names=Object.keys(files),at=k=>files['training_data_part_01.zip|'+k],csv=new TextDecoder().decode(at('index.csv')).trim().split('\n').map(l=>l.split(','));
  const models=csv.slice(1).map(([id])=>{const meta=JSON.parse(new TextDecoder().decode(at(id+'/metadata.json'))),f=npy(at(id+'/fault_id.npy')),l=npy(at(id+'/layer.npy')),a=npy(at(id+'/relative_age.npy')),s=npy(at(id+'/noisy.npy')),clean=npy(at(id+'/clean.npy')),v=npy(at(id+'/velocity.npy')),ns=D.c.ns;
   const seen=[...new Set(f.a)].filter(Boolean).sort((x,y)=>x-y);let bad=0,moved=0,n=0;
   // Away from faults, layers get older downwards, except where a fold is overturned at a fault tip; across a fault, the age jumps between neighbours.
   for(let x=2;x<D.c.nx-2;x++)for(let j=60;j<ns-60;j++){const i=x*ns+j;if(f.a[i]){n++;if(Math.abs(a.a[i-2*ns]-a.a[i+2*ns])>.03)moved++;}else if(!f.a[i-1]&&!f.a[i+1]&&a.a[i+1]<a.a[i]-1e-6)bad++;}
   return {id,kind:Object.entries(studioTraining.classes).find(q=>q[1]===meta.class)[0],types:meta.faults.map(q=>q.type),throws:meta.faults.map(q=>Math.abs(q.throw_m)),dips:meta.faults.map(q=>q.dip_deg),depth:meta.configuration.layers.at(-1)[0],seen,ids:meta.faults.map(q=>q.id),shapes:[f,l,a,s,clean].map(q=>q.shape.join()),same:v.shape.join(),dtype:f.type+l.type+a.type,bad,moved:n?moved/n:1,noise:meta.configuration.noise,water:l.a[0],layers:l.a.every(v=>v<100)||meta.configuration.geoHistory.includes('unconformity')}});
  return {models,names:names.length,survey:[D.c.nx,D.c.ns].join(),status:$('tdStatus').textContent};
 });
 assert.deepEqual(r.models.map(m=>m.kind).sort(),['horst and graben','listric','negative flower','normal','polygonal','positive flower','reverse','tectonic inversion','thrust','unfaulted']);assert.equal(r.names,10*16+7);
 const group={normal:'normal',reverse:'reverse',thrust:'thrust',listric:'listric','horst and graben':'normal',polygonal:'polygonal','tectonic inversion':'inversion','positive flower':'positive flower','negative flower':'negative flower'};
 for(const m of r.models){assert(m.shapes.every(s=>s===r.survey)&&m.same===r.survey,m.shapes.join(' '));assert.equal(m.dtype,'i2i2f4');assert.deepEqual(m.seen,m.ids,m.kind);assert(m.types.every(t=>t===group[m.kind]),m.kind+' '+m.types);assert.equal(m.water,0);assert(m.layers);assert(m.noise>=2&&m.noise<=15);
  if(!['thrust','reverse','unfaulted'].includes(m.kind))assert(m.bad<=(m.kind==='tectonic inversion'?40:0),m.kind+' ages '+m.bad);assert(m.kind==='unfaulted'?!m.ids.length:m.ids.length,m.kind);
  if(['normal','reverse','listric','horst and graben'].includes(m.kind)){assert(m.moved>.85,m.kind+' offset at '+m.moved);for(const t of m.throws)assert(t>=.018*m.depth&&t<=.0825*m.depth,m.kind+' throw '+t+' of '+m.depth);for(const d of m.dips)assert(d>=45&&d<=70);}}
 // Blind files hold nothing but amplitudes and the survey. The answer key matches by name.
 const b=await p.evaluate(async()=>{
  const files=await batch({rdCount:4,rdBlind:true}),names=Object.keys(files),test=names.filter(k=>k.startsWith('blind_test')),key=names.filter(k=>k.startsWith('answer_key')),ids=[...new Set(test.map(k=>k.split('|')[1].split('/')[0]))];
  const text=test.filter(k=>k.endsWith('json')).map(k=>new TextDecoder().decode(files[k])).join();return {ids,test:test.length,files:[...new Set(test.map(k=>k.split('/')[1]))].sort(),text,answers:ids.every(id=>key.some(k=>k.endsWith(id+'/fault_id.npy'))&&key.some(k=>k.endsWith(id+'/metadata.json'))),leak:key.some(k=>/seismic|noisy/.test(k)),csv:ids.every(id=>new TextDecoder().decode(files[key.find(k=>k.endsWith('index.csv'))]).includes(id))};
 });
 assert.equal(b.ids.length,4);assert.equal(b.test,8);assert.deepEqual(b.files,['seismic.npy','survey.json']);assert(b.ids.every(i=>/^S_[A-Z0-9]{7}$/.test(i)));assert(!/fault|seed|class|normal|thrust|noise|history/i.test(b.text),b.text);assert(b.answers&&b.csv&&!b.leak);
 // The preview shows faults, a bad range is explained, and Cancel keeps finished models.
 const q=await p.evaluate(async()=>{
  const out={};await $('rdPreview').onclick();const card=studioTrainingSet.cards[0];out.note=card.el.querySelector('p').textContent;out.size=[card.c.nx,card.c.ns].join();
  put('rdThrowMin',15);put('rdThrowMax',4);await $('rdML').onclick();out.range=$('tdStatus').textContent;put('rdThrowMin',2);put('rdThrowMax',8);
  $('rdClasses').querySelectorAll('input').forEach(b=>b.checked=false);await $('rdML').onclick();out.none=$('tdStatus').textContent;$('rdClasses').querySelector('input').checked=true;
  put('rdBlind',false);put('rdCount',30);saved.length=0;const run=$('rdML').onclick();while(!/Model 3 of/.test($('tdStatus').textContent))await new Promise(r=>setTimeout(r,5));$('rdCancel').onclick();await run;const csv=new TextDecoder().decode(unzip((await saved.at(-1))[1])['index.csv']).trim().split('\n').length-1;out.kept=csv;out.after=$('tdStatus').textContent;return out;
 });
 assert.match(q.note,/Hz, noise .*fault/);assert.equal(q.size,r.survey);assert.match(q.range,/range from/);assert.match(q.none,/at least one/);assert(q.kept>=2&&q.kept<30);assert.match(q.after,/Stopped/);assert.deepEqual(errors,[]);await p.close();
}
async function gallery(){
 const {p,errors}=await start(),run=n=>p.evaluate(n=>studioMenu.functions.Geology.find(a=>a[0]===n)[2](),n),drawn=()=>p.waitForFunction(()=>!$('fgSave').disabled);await run('Fault gallery');await drawn();
 const look=()=>p.evaluate(()=>[...document.querySelectorAll('.fgCard')].map(e=>({type:e.dataset.type,text:e.querySelector('p').textContent,views:[...e.querySelectorAll('canvas')].map(cv=>{const d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;let red=0,sum=0;const tones=new Set();for(let i=0;i<d.length;i+=4){if(d[i]>170&&d[i+1]<110&&d[i+3])red++;tones.add(d[i]>>4);sum=(sum*31+d[i])|0}return {red,tones:tones.size,sum}})})));
 const a=await look();assert.equal(a.length,9);for(const c of a){assert.match(c.text,/Dip \d+.*throw/,c.type);for(const v of c.views)assert(v.red>60&&v.tones>5,c.type+' '+JSON.stringify(c.views))}
 await p.click('#fgRed');const b=await look();assert(b.every(c=>c.views.every(v=>v.red===0)));await p.click('#fgRed');assert.deepEqual(await look(),a);
 await p.click('#fgNew');await p.waitForFunction(()=>$('fgSave').disabled);await drawn();const n=await look();assert(n.every((c,i)=>c.views[0].sum!==a[i].views[0].sum));
 assert.deepEqual(await p.evaluate(async()=>{saved.length=0;$('fgSave').click();while(!saved.length)await new Promise(r=>setTimeout(r,20));const [name,b]=await saved[0];return [name,new Uint8Array(b)[1]]}),['fault_gallery.png',80]);
 // The example becomes the geological history of the current model. An imported grid is kept.
 await p.click('[data-type="tectonic inversion"] button');await p.waitForFunction(()=>D&&!busy&&!liveDirty&&/inversion/.test(D.c.geoHistory));assert.deepEqual(await p.evaluate(()=>[$('faultGallery').open,D.c.structure,geologyHistory.faults(D.c).map(f=>f.type).join()]),[false,'Flat layers','inversion']);
 await run('Fault gallery');await p.evaluate(()=>{$('chooseRegional').click()});const before=await p.evaluate(()=>val('geoHistory'));await p.click('[data-type="normal"] button');assert.match(await p.textContent('#fgNote'),/Inspired models/);assert.equal(await p.evaluate(()=>val('geoHistory')),before);assert.deepEqual(errors,[]);await p.close();
}
async function current(){
 const {p,errors}=await start();
 // A drawn fault on flat layers, in depth and in time.
 await p.evaluate(()=>{put('structure','Flat layers');put('noise',0);put('rdGeology','current');labFaults.push({x:3000,y:0,strike:270,dip:60,throw:160,width:0});requestLive()});await settle(p);
 const one=()=>p.evaluate(async()=>{const files=await batch({rdCount:1}),f=k=>npy(files['training_data_part_01.zip|realization_0001/'+k]),id=f('fault_id.npy'),l=f('layer.npy'),c=D.c,meta=JSON.parse(new TextDecoder().decode(files['training_data_part_01.zip|realization_0001/metadata.json']));const at=[];for(let j=0;j<c.ns;j++){const x=[...Array(c.nx).keys()].filter(x=>id.a[x*c.ns+j]);if(x.length)at.push([j,x[0]])}
  return {at,split:meta.split,faults:meta.faults,notes:meta.notes,dx:c.dx,dz:c.dz,dt:c.dt,water:c.water,columns:[20,c.nx-20].map(x=>{const col=earthColumn(c,x,0),out=[];for(let j=1;j<c.ns;j++)if(l.a[x*c.ns+j]!==l.a[x*c.ns+j-1])out.push(j);return {rows:out,bounds:col.bounds}})}});
 const d=await one();assert.equal(d.split,'train');assert.equal(d.faults.length,1);assert.deepEqual([d.faults[0].type,d.faults[0].dip_direction_deg_from_inline,d.faults[0].throw_m],['normal',0,160]);assert.deepEqual(d.notes,[]);
 for(const [j,x] of d.at.filter((_,i)=>i%25===0)){const z=j*d.dz-d.water-160,expect=(3000+z/Math.tan(60*rad))/d.dx;assert(z<-160||Math.abs(x-expect)<1.6,'Row '+j+': '+x+' instead of '+expect);}
 for(const c of d.columns)c.rows.slice(1).forEach((j,i)=>assert(c.bounds.some(b=>Math.abs(b-j*d.dz)<=d.dz),'Layer boundary '+j+' '+i));
 await p.evaluate(()=>{put('domain','Time')});await settle(p);const t=await one();assert.equal(t.faults.length,1);
 // Two-way time of the layer boundaries.
 const times=await p.evaluate(()=>[20,D.c.nx-20].map(x=>eventList(D.c,x,0).map(e=>e[0]*1000)));t.columns.forEach((c,i)=>c.rows.slice(1).forEach(j=>assert(times[i].some(v=>Math.abs(v-j*t.dt)<=2.5*t.dt),'Time boundary '+j*t.dt+' of '+times[i].map(Math.round))));
 // The first model of a batch is the dataset on screen, lateral effects included.
 await p.evaluate(()=>{put('noise',12);put('latSmooth',9);put('latStripe',4);put('gainJitter',8)});await settle(p);
 const same=await p.evaluate(async()=>{const files=await batch({rdCount:2}),f=k=>npy(files['training_data_part_01.zip|'+k+'/noisy.npy']).a,a=f('realization_0001'),b=f('realization_0002');return [a.length===D.arr.length&&a.every((v,i)=>v===D.arr[i]),b.some((v,i)=>v!==a[i])]});assert.deepEqual(same,[true,true]);
 // A preset with faults of its own says so, and a 3D batch has all labels.
 await p.evaluate(()=>{labFaults.length=0;put('structure','Marmousi-inspired');});await settle(p);assert.match((await one()).notes[0],/built-in faults/);
 await p.evaluate(()=>{put('domain','Depth');put('structure','Flat layers');put('dim','3D');put('nx',40);put('ny',12);put('lx',3900);put('ly',1100)});await settle(p);
 const v=await p.evaluate(async()=>{put('rdGeology','varied');$('rdClasses').querySelectorAll('input').forEach(b=>b.checked=b.value==='normal');const files=await batch({rdCount:1}),a=npy(files['training_data_part_01.zip|model_0001/fault_id.npy']),c=D.c;const lines=[];for(let y=0;y<c.ny;y++)lines.push(a.a.subarray(y*c.nx*c.ns,(y+1)*c.nx*c.ns).some(Boolean));return {shape:a.shape,want:[c.ny,c.nx,c.ns],lines,status:$('tdStatus').textContent}});
 assert.deepEqual(v.shape,v.want,v.status);assert(v.want[0]>1&&v.lines.every(Boolean));assert.deepEqual(errors,[]);await p.close();
}
await Promise.all([varied(),current(),gallery()]);await browser.close();console.log('Training data checks passed');

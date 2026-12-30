// The 3D view of the main window, the geology builder and the previews.
import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {chromium} from 'playwright';
const html=await readFile(new URL('../index.html',import.meta.url),'utf8'),b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
async function open(cfg){
 const page=await b.newPage({viewport:{width:1500,height:900}}),errors=[];page.setDefaultTimeout(60000);page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await page.goto('http://localhost/');
 const ready=()=>page.waitForFunction(()=>D&&!busy&&!liveDirty&&studioSpace.view.state.fine);await ready();
 await page.evaluate(()=>{window.set3=o=>{for(const [k,v] of Object.entries(o)){$(k).value=v;for(const t of ['input','change'])$(k).dispatchEvent(new Event(t,{bubbles:true}));}};
  window.at3=q=>{const v=studioSpace.view,r=v.canvas.getBoundingClientRect(),{lo,hi}=v.scene.box;v.scene.measure();const s=v.scene.project(q.map((f,i)=>lo[i]+f*(hi[i]-lo[i])));return [r.x+s.x,r.y+s.y];};
  window.inks=c=>{const n=document.createElement('canvas');n.width=150;n.height=90;const g=n.getContext('2d');g.drawImage(c,0,0,150,90);return [...g.getImageData(0,0,150,90).data];};});
 if(cfg){await page.evaluate(o=>set3(o),cfg);await page.waitForFunction(n=>D&&!busy&&!liveDirty&&(D.c.ny>1)===n,cfg.dim==='3D');await ready();}
 return {page,errors,ready,pos:()=>page.evaluate(()=>[...studioSpace.view.state.pos]),differ:async(f)=>{const a=await page.evaluate(()=>inks(studioSpace.view.canvas));await page.evaluate(f);await page.waitForFunction(a=>inks(studioSpace.view.canvas).filter((v,i)=>Math.abs(v-a[i])>14).length>250,a);}};
}
const small={dim:'3D',lx:3000,ly:2000,dx:50,dy:50,noise:0};
const parts={
 async line(){
  const {page,errors,ready,pos,differ}=await open();
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.layout),'quad');
  assert(await page.evaluate(()=>studioSpace.view.state.frame.line));const c=await pos();assert(c[0]>0&&c[0]<await page.evaluate(()=>D.c.nx-1));
  await differ(()=>studioSpace.view.set('block',false));await differ(()=>studioSpace.view.set('block',true));
  // The spectrum window leaves the seismic free to draw on.
  await page.evaluate(()=>document.activeElement.blur());await page.keyboard.press('s');await page.waitForFunction(()=>{const a=spectrumWindow.getBoundingClientRect(),q=$('view').getBoundingClientRect();return a.width>400&&(a.right<=q.left||a.left>=q.right);});await page.keyboard.press('Escape');
  // Two-way time is drawn to its own depth.
  await page.evaluate(()=>set3({domain:'Time'}));await page.waitForFunction(()=>D&&!busy&&!liveDirty&&D.c.domain==='Time');await ready();
  assert.equal(await page.evaluate(()=>studioSpace.view.state.frame.time),true);
  // A layout chosen by hand stays.
  await page.evaluate(()=>studioShell.layout('split'));await page.reload();await page.waitForFunction(()=>window.D!==undefined||typeof D!=='undefined'&&D&&!busy);assert.equal(await page.evaluate(()=>document.documentElement.dataset.layout),'split');
  assert.deepEqual(errors,[]);
 },
 async handle(){
  const {page,errors,pos,differ}=await open(small);const start=await pos();
  const g=await page.evaluate(()=>at3([.25,(studioSpace.view.state.pos[1])/(D.c.ny-1),1])),to=await page.evaluate(()=>at3([.25,.8,1]));
  await page.mouse.move(...g);await page.mouse.down();await page.mouse.move(...to,{steps:6});await page.mouse.up();
  await page.waitForFunction(y=>num('iy')!==y&&studioSpace.view.state.pos[1]===num('iy'),start[1]);
  // The other way: the slider of the main window moves the section in space.
  await page.evaluate(()=>{$('iy').value=7;$('iy').dispatchEvent(new Event('input',{bubbles:true}));$('iy').dispatchEvent(new Event('change',{bubbles:true}));});await page.waitForFunction(()=>studioSpace.view.state.pos[1]===7);
  const p=await page.evaluate(()=>at3([.2,7/(D.c.ny-1),.5]));await page.mouse.move(...p);await page.waitForFunction(()=>/Vp [\d,]+ m\/s/.test(document.querySelector('.scene-section .es-host').shadowRoot.querySelector('.read').textContent));
  // The values under the pointer are those of the model.
  const f=await page.evaluate(([x,y])=>{const r=studioSpace.view.canvas.getBoundingClientRect(),q=studioSpace.view.facts(x-r.x,y-r.y);return q&&{x:q.x,y:q.y,depth:q.depth};},p);assert(f&&f.depth>0);
  const yaw=await page.evaluate(()=>studioSpace.view.scene.view.yaw);await page.mouse.move(p[0],p[1]);await page.keyboard.down('Shift');await page.keyboard.up('Shift');
  const e=await page.evaluate(()=>{const r=studioSpace.view.canvas.getBoundingClientRect();return [r.x+30,r.bottom-90];});await page.mouse.move(...e);await page.mouse.down();await page.mouse.move(e[0]+80,e[1],{steps:4});await page.mouse.up();assert.notEqual(await page.evaluate(()=>studioSpace.view.scene.view.yaw),yaw);
  await page.mouse.click(...e,{button:'right'});await page.keyboard.press('Enter');await page.waitForFunction(()=>[...document.querySelectorAll('*')].some(n=>n.shadowRoot?.textContent.includes('view settings')));await page.keyboard.press('Escape');
  await differ(()=>studioSpace.view.set('volume',true));assert.deepEqual(errors,[]);
 },
 async bodies(){
  const {page,errors,ready}=await open(small);await page.evaluate(()=>{const c=config(true);set3({geoHistory:JSON.stringify([geologyHistory.create('diapir',c)])});});
  await page.waitForFunction(()=>D&&!busy&&!liveDirty&&/diapir/.test(D.c.geoHistory));await ready();await page.evaluate(()=>studioSpace.view.set('block',false));
  await page.waitForFunction(()=>studioSpace.view.state.groups.some(g=>/diapir/i.test(g)));assert(await page.evaluate(()=>studioSpace.view.state.groups.filter(g=>/^Top of|^Seabed/.test(g)).length)>10);assert.deepEqual(errors,[]);
 },
 async tools(){
  const {page,errors,ready}=await open({...small,gain:1});await page.evaluate(()=>{studioSpace.open('space');for(const [k,v] of Object.entries({block:false,cut:false}))studioSpace.view.set(k,v);});await ready();
  // The picture of a section holds the amplitudes themselves. A new gain keeps it.
await page.evaluate(()=>{window.strong=(i,w,x,y)=>{const c=D.c,o=index(c,x,y,0)*c.ns,span=studioSpace.view.state.frame.nz-1;let bad=0,n=0;for(let j=0;j<i.height;j+=5){const a=Math.round(j/(i.height-1)*span),b=j<i.height-1?Math.round((j+1)/(i.height-1)*span):a+1;let top=0;for(let k=a;k<Math.min(b,c.ns);k++)top=Math.max(top,Math.abs(D.arr[o+k]));bad+=Math.abs(i.values[j*i.width+w])<top/D.peak-1e-5;n++;}return n>40?bad:1e6;};});
  assert.equal(await page.evaluate(()=>{const S=studioSpace.view,i=S.scene.items.get('il').image,y=S.state.pos[1];let bad=i.width===D.c.nx?0:1e6;for(let x=0;x<D.c.nx;x+=7)bad+=strong(i,x,x,y);return bad;}),0);
  assert(await page.evaluate(async()=>{const S=studioSpace.view,a=S.scene.items.get('il').image;set3({gain:2.5});await new Promise(r=>setTimeout(r,300));const b=S.scene.items.get('il');return a===b.image&&b.gain===2.5;}));
  // A section between points takes the nearest traces, and stays when the others move.
  await page.evaluate(()=>{const T=studioSpace.view.tools;T.along([[0,0],[3000,2000]],'Diagonal');T.keep(1);});
  assert.equal(await page.evaluate(()=>{const S=studioSpace.view,l=S.tools.added[0].legs[0],i=S.scene.items.get(l.key).image,c=D.c;let bad=0;for(const u of [0,.25,.5,1]){const [x,y]=l.at(u),w=Math.round(u*(i.width-1)),[X,Y]=l.at(w/(i.width-1));bad+=strong(i,w,X,Y);if(u===1&&(x!==c.nx-1||y!==c.ny-1))bad++;}return bad+(S.tools.added.length!==2);}),0);
  // The menu draws a section from clicks.
  await page.evaluate(()=>{studioSpace.view.tools.added.forEach(s=>s.show=false);studioSpace.view.tools.redraw();studioSpace.view.set('layers',true);});const menu=page.locator('.scene-section .es-host').locator('select[aria-label="Add sections to the view"]');await menu.selectOption({label:'Section between points…'});
  await page.mouse.click(...await page.evaluate(()=>at3([.3,.8,.03])));await page.mouse.dblclick(...await page.evaluate(()=>at3([.8,.8,.03])));await page.waitForFunction(()=>studioSpace.view.tools.added.length===3);
  // Distances are those of the model.
  await page.evaluate(()=>{const T=studioSpace.view.tools;T.measure();T.click({p:[100,200,300]});T.click({p:[400,600,1500]});});assert.match(await page.evaluate(()=>studioSpace.view.tools.ruler.text),/^1,300 m long, 500 m across, 1,200 m down, 67° from level/);await page.evaluate(()=>studioSpace.view.tools.escape());
  // The box follows its handles.
  await page.evaluate(()=>{for(const [k,v] of Object.entries({il:false,xl:false,box:[.2,.8,.2,.8,.1,.9],volume:true}))studioSpace.view.set(k,v);});await page.waitForFunction(()=>studioSpace.view.scene.items.get('volume'));
  const a=await page.evaluate(()=>at3([.8,.5,.5])),z=await page.evaluate(()=>at3([.6,.5,.5]));await page.mouse.move(...a);await page.mouse.down();await page.mouse.move(...z,{steps:5});await page.mouse.up();
  const box=await page.evaluate(()=>[studioSpace.view.state.box[1],studioSpace.view.scene.items.get('volume').hi[0]/3000]);assert(Math.abs(box[0]-.6)<.08&&Math.abs(box[1]-box[0])<1e-6,JSON.stringify(box));
  // A saved view brings everything back. Pictures and movies are files.
  await page.evaluate(()=>{const S=studioSpace.view;S.look(20,40);S.tools.saveView();S.set('volume',false);S.look(-90,10);S.tools.openView(JSON.parse(localStorage['seismodel.3d.v1']).views.at(-1));});await page.waitForFunction(()=>{const S=studioSpace.view;return S.state.volume&&Math.abs(S.scene.view.yaw-20)<.01&&Math.abs(S.scene.view.pitch-40)<.01;});
  await page.evaluate(()=>studioSpace.view.set('volume',false));const save=page.locator('.scene-section .es-host').locator('select[aria-label="Save a picture or a movie"]'),[png]=await Promise.all([page.waitForEvent('download'),save.selectOption({label:'Picture'})]);assert.match(png.suggestedFilename(),/^SeisModel-3D-.*\.png$/);
  const film=page.waitForEvent('download');await page.evaluate(()=>studioSpace.view.tools.movie('turn'));await page.waitForTimeout(1500);await page.evaluate(()=>studioSpace.view.tools.escape());assert.match((await film).suggestedFilename(),/\.(webm|mp4)$/);assert.deepEqual(errors,[]);
 },
 async maps(){
  const {page,errors,ready}=await open({...small,gain:1,structure:'Dipping layers'});await page.evaluate(()=>{studioSpace.open('space');for(const k of ['block','cut','layers'])studioSpace.view.set(k,false);});await ready();
  // A map along a bed holds the amplitudes of the traces at the depth of the bed.
  await page.evaluate(()=>studioSpace.view.maps.open('bed1'));await page.waitForFunction(()=>studioSpace.view.maps.map);
  const check=()=>page.evaluate(()=>{const m=studioSpace.view.maps.map,c=D.c,step=studioSpace.view.state.frame.step,d=m.g.data,n=d.length/8,L=[(c.nx-1)*c.dx,(c.ny-1)*c.dy],corner=(x,y)=>{for(let q=0;q<n;q++)if(Math.abs(d[q*8]-x)<1e-2&&Math.abs(d[q*8+1]-y)<1e-2)return d[q*8+2];},z0=corner(0,0),zx=corner(L[0],0),zy=corner(0,L[1]),w=m.image.width,h=m.image.height;let bad=0,used=0;
   for(let j=0;j<h;j+=5)for(let i=0;i<w;i+=5){const x=Math.round(i/(w-1)*(c.nx-1)),y=Math.round(j/(h-1)*(c.ny-1)),k=(z0+(zx-z0)*x*c.dx/L[0]+(zy-z0)*y*c.dy/L[1])/step,a=Math.floor(k),o=index(c,x,y,0)*c.ns;if(k<0||a>c.ns-2)continue;used++;bad+=Math.abs((D.arr[o+a]*(1-k+a)+D.arr[o+a+1]*(k-a))/D.peak-m.image.values[j*w+i])>2e-3;}return [used>50,Math.abs(zx-z0)>50,bad];});
  assert.deepEqual(await check(),[true,true,0]);
  // Between two beds, half way is the mean depth.
  await page.evaluate(()=>{const S=studioSpace.view;S.set('mapTo','bed3');S.set('mapAt',.5);});await page.waitForFunction(()=>/50 % from/.test(studioSpace.view.maps.map.l.name));assert.deepEqual(await check(),[true,true,0]);
  // Traces that are all alike have likeness 1, and one odd trace lowers it.
  assert(await page.evaluate(async()=>{const S=studioSpace.view,c=D.c,arr=new Float32Array(D.arr.length),keep=D;for(let n=0;n<c.nx*c.ny;n++)for(let k=0;k<c.ns;k++)arr[n*c.ns+k]=Math.sin(k/3)*(n===20*c.nx+30?-1:1);D={...D,arr,peak:1};S.set('mapTo','');S.set('mapShow','likeness');draw();const t=performance.now();while((S.maps.map?.kind!=='likeness'||S.maps.map.arr!==arr)&&performance.now()-t<15000)await new Promise(r=>setTimeout(r,50));const m=S.maps.map;D=keep;draw();return m.kind==='likeness'&&m.lo<m.hi;}));
  await page.evaluate(()=>{studioSpace.view.set('mapShow','amplitude');studioSpace.view.set('map',false);});await ready();
  // A click on a section offers what can be done there. The body holds connected cells only and gives its size.
  await page.mouse.click(...await page.evaluate(()=>{const c=D.c,x=Math.round(.25*(c.nx-1)),o=(Math.round(.5*(c.ny-1))*c.nx+x)*c.ns;let best=0;for(let j=Math.round(.3*c.ns);j<.8*c.ns;j++)if(Math.abs(D.arr[o+j])>Math.abs(D.arr[o+best]))best=j;return at3([x/(c.nx-1),.5,best/(c.ns-1)])}));const chip=page.locator('.scene-section .es-host').locator('.chip');await chip.getByRole('button',{name:'Grow a body'}).click();await page.waitForFunction(()=>studioSpace.view.maps.grown.length===1);
  const one=await page.evaluate(()=>{const {cells,reach}=studioSpace.view.maps.grown[0];return {cells,reach};});await chip.getByRole('button',{name:'Larger'}).click();await page.waitForFunction(o=>studioSpace.view.maps.grown[0].reach>o.reach,one);assert(await page.evaluate(()=>studioSpace.view.maps.grown[0].cells)>=one.cells);
  // A box of fast rock is found with its own volume.
  const box=await page.evaluate(async()=>{const S=studioSpace.view,keep=D,c=D.c,arr=new Float32Array(D.arr.length);for(let y=10;y<30;y++)for(let x=15;x<40;x++)for(let k=200;k<300;k++)arr[index(c,x,y,0)*c.ns+k]=1;for(let k=400;k<450;k++)arr[index(c,20,20,0)*c.ns+k]=1;D={...D,arr,peak:1};draw();const f=S.state.frame;await S.maps.grow([25*c.dx,20*c.dy,250*f.step]);const b=S.maps.grown[0];D=keep;draw();return [b.size/(25*c.dx*20*c.dy*100*f.step),b.lo/f.step,b.hi/f.step];});assert(Math.abs(box[0]-1)<.08&&Math.abs(box[1]-200)<9&&Math.abs(box[2]-300)<9,JSON.stringify(box));await ready();
  // Rays run from the reflector to the surface.
  assert.deepEqual(await page.evaluate(()=>{const S=studioSpace.view;S.maps.trace([1500,1000,1200]);const d=S.maps.rays.ends,n=d.length/8;let top=0;for(let i=0;i<n-1;i++)top+=Math.abs(d[i*8+2])<1;return [n>2,top===n-1];}),[true,true]);
  await page.evaluate(()=>studioSpace.view.maps.pin([800,1000,900]));await page.keyboard.type('Bright event');await page.keyboard.press('Enter');assert.equal(await page.evaluate(()=>studioSpace.view.maps.notes[0]?.text),'Bright event');
  // The 3D file: sizes that agree, valid numbers, and nothing in the open corner.
  await page.evaluate(()=>{const S=studioSpace.view;S.set('layers',true);S.set('cut',true);S.set('map',true);});await page.waitForFunction(()=>studioSpace.view.maps.map);const [glb]=await Promise.all([page.waitForEvent('download'),page.evaluate(()=>studioSpace.view.tools.solidFile())]);assert.match(glb.suggestedFilename(),/\.glb$/);
  const b=await readFile(await glb.path());assert.equal(b.readUInt32LE(0),0x46546C67);assert.equal(b.readUInt32LE(8),b.length);const len=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+len)),start=28+len;assert(j.meshes.length>=5&&j.images.length>=2);
  for(const m of j.meshes)for(const p of m.primitives){const view=a=>{const q=j.accessors[a],v=j.bufferViews[q.bufferView];return new (q.componentType===5125?Uint32Array:Float32Array)(b.buffer.slice(b.byteOffset+start+v.byteOffset,b.byteOffset+start+v.byteOffset+v.byteLength));},P=view(p.attributes.POSITION),N=view(p.attributes.NORMAL),I=view(p.indices);assert(P.every(Number.isFinite)&&I.every(i=>i<P.length/3),m.name);for(let i=0;i<N.length;i+=3)assert(Math.abs(Math.hypot(N[i],N[i+1],N[i+2])-1)<1e-4,m.name+' normal');}
  // The movie passes through the saved views.
  await page.evaluate(()=>{const S=studioSpace.view,T=S.tools;S.look(10,20);T.saveView();S.look(60,50);T.saveView();T.movie('tour');});await page.waitForFunction(()=>studioSpace.view.scene.view.yaw>58,null,{timeout:20000});const film=page.waitForEvent('download');await page.evaluate(()=>studioSpace.view.tools.escape());await film;assert.deepEqual(errors,[]);
 },
 async large(){
  // Long traces are drawn coarse from afar and from every sample close up. The volume is built without a pause.
  const {page,errors}=await open(small);assert.equal(await page.evaluate(()=>$('studioMemoryBudget').value),'16');
  await page.evaluate(()=>{studioSpace.open('space');const nx=400,ny=200,ns=4000,arr=new Float32Array(nx*ny*ns),t=Float32Array.from({length:ns},(_,k)=>k%50?0:1);for(let n=0;n<nx*ny;n++)arr.set(t,n*ns);D={...D,c:{...D.c,nx,ny,ns,dx:10,dy:10,dz:D.c.maxDepth/(ns-1)},arr,n:nx*ny,peak:1};for(const [id,v] of [['ix',nx],['iy',ny]]){$(id).max=v-1;$(id).value=v>>1}draw();studioSpace.view.set('block',false);studioSpace.view.look(0,8);});
  await page.waitForTimeout(500);assert.deepEqual(await page.evaluate(()=>studioSpace.view.detail),[]);await page.evaluate(()=>{const S=studioSpace.view;S.set('xl',false);S.scene.view.zoom=14;S.scene.draw();});await page.waitForFunction(()=>studioSpace.view.detail.includes('il'));
  assert(await page.evaluate(()=>{const S=studioSpace.view,n=S.scene.items.get('ilD').image,rows=S.scene.items.get('il').image.height;return n.height*14>1.5*rows&&Math.max(...n.values.slice(0,n.width*200))===1;}));
  const long=await page.evaluate(async()=>{let long=0,l=performance.now(),on=true;(async()=>{while(on){await new Promise(r=>setTimeout(r));const t=performance.now();long=Math.max(long,t-l);l=t}})();const S=studioSpace.view;S.scene.view.zoom=1;S.set('volume',true);const t=performance.now();while(!S.scene.items.get('volume')&&performance.now()-t<20000)await new Promise(r=>setTimeout(r,10));on=false;return S.scene.items.get('volume')?long:Infinity;});assert(long<1500,'Longest pause '+long);assert.deepEqual(errors,[]);
 },
 async windows(){
  const {page,errors}=await open(small);await page.evaluate(()=>{$('geologyOpen').click();const s=$('geoScenario');s.value=[...s.options].find(o=>/salt basin/i.test(o.text)).value;s.onchange();set3({geoViewMode:'b'});});
  await page.waitForFunction(()=>!$('geoSpace').hidden&&$('geoView').hidden&&$('geoSpace').querySelector('.es-canvas'));
  await page.waitForFunction(()=>{const a=inks($('geoSpace').querySelector('.es-canvas'));let n=0;for(let i=0;i<a.length;i+=4)n+=a[i]>150&&a[i+1]<110&&a[i+2]<90;return n>20;});
  await page.evaluate(()=>set3({geoViewMode:'x'}));await page.waitForFunction(()=>!$('geoView').hidden&&$('geoSpace').hidden);await page.locator('#geologyBuilder').evaluate(w=>w.close());
  await page.evaluate(()=>$('waveSetupOpen').click());await page.locator('#waveSetup .pro-win-show',{hasText:'3D'}).click();await page.waitForFunction(()=>{const c=document.querySelector('#waveSetup .es-canvas');return c?.clientHeight>120&&new Set(inks(c)).size>40;});assert.deepEqual(errors,[]);
 }
};
if(process.argv[2])for(const k of Object.keys(parts))if(k!==process.argv[2])parts[k]=()=>{};
// The part that measures time runs alone.
const {large,...rest}=parts,run=Object.values(rest);await Promise.all([0,1,2].map(async()=>{while(run.length)await run.shift()();}));await large();await b.close();console.log('PASS 3D view: sections pulled in space, linked sections, beds, bodies, volume, time, added sections, distances, box, saved views, files, maps on beds, grown bodies, rays, notes, 3D file, large data, geology builder and previews');

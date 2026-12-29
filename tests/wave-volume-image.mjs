// 3D imaging in the window: layers at their true depth, views and SEG-Y.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch({args:['--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader','--enable-features=Vulkan']}),p=await browser.newPage({storageState:{cookies:[],origins:[{origin:'http://localhost',localStorage:[{name:'studio-results-main',value:'off'}]}]},viewport:{width:1600,height:950}}),errors=[];
p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(90000);await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/');
const idle=async()=>{await p.waitForTimeout(300);await p.waitForFunction(()=>D&&!busy&&!liveDirty)},set=v=>p.evaluate(v=>{for(const [k,x] of Object.entries(v)){$(k).value=x;for(const t of ['input','change'])$(k).dispatchEvent(new Event(t,{bubbles:true}))}},v),press=async id=>{await p.click('#'+id);await p.waitForFunction(()=>$('w3Stop').hidden)},status=()=>p.textContent('#w3Status');
await idle();await set({dim:'3D',lx:800,ly:700,dx:25,dy:25,structure:'Dome',relief:100,noise:0,water:0});await idle();await p.evaluate(()=>studioWaveVolume.open());
await p.waitForTimeout(500);await p.uncheck('#w3Free');await set({w3Freq:8,w3Record:.8,w3Accuracy:'Fast',w3Depth:900,w3GX:50,w3GY:50,w3SZ:30,w3RZ:30,w3NX:2,w3NY:2,w3DX:200,w3DY:200});assert(!await p.isVisible('#w3Image'));
assert.match(await p.textContent('#w3Plan'),/on \d+ threads/);// Automatic does not pick a software adapter.
await press('w3Run');assert(await p.isVisible('#w3Image'));await press('w3Migrate');assert.match(await status(),/^3D image from 4 shots in [\d.]+ s\.$/);
// Strongest correlation with the reflectivity of the model within one cell of the true depth.
const fit=await p.evaluate(()=>{const {s,vp}=studioWaveVolume.live,m=studioWaveVolume.image,{nx,ny,nz,hz}=s.plan,out=[];for(let sh=-4;sh<=4;sh++){let a=0,b=0,c=0;for(let i=nx/2-6|0;i<nx/2+6;i++)for(let j=ny/2-6|0;j<ny/2+6;j++)for(let k=Math.ceil(260/hz);k<nz-7;k++){const o=(i*ny+j)*nz+k;let r=0;for(let e=-6;e<=6;e++){const q=Math.min(o+e,o-k+nz-2),f=(vp[q+1]-vp[q])/(vp[q+1]+vp[q]),t=2*(e+.5)*hz/vp[o],y=(Math.PI*s.freq*t)**2;r+=f*(1-2*y)*Math.exp(-y)}const x=m.data[o+sh];a+=r*x;b+=r*r;c+=x*x}out.push([sh,a/Math.sqrt(b*c)])}return out});
const best=fit.reduce((a,q)=>q[1]>a[1]?q:a);console.log('Image against reflectivity',fit.map(q=>q[1].toFixed(2)).join(' '));assert(Math.abs(best[0])<=1&&best[1]>.5,JSON.stringify(fit));
// Views: depth slices, position pick, back to the wavefield.
assert.equal(await p.inputValue('#w3Mode2'),'image');assert.match(await p.textContent('#w3Time'),/ m$/);assert(!await p.isVisible('#w3Choice'));const look=()=>p.evaluate(()=>['w3Cube','w3InX','w3Slice'].map(id=>{const u=$(id).toDataURL();let h=0;for(let i=0;i<u.length;i++)h=h*31+u.charCodeAt(i)|0;return h}).join()),one=await look();await p.evaluate(()=>{$('w3Frame').value=20;$('w3Frame').dispatchEvent(new Event('input'))});assert.notEqual(await look(),one);
await p.locator('#w3InX').hover({position:{x:200,y:80}});assert.match(await p.textContent('#w3Read'),/m deep, image /);const two=await look();await p.locator('#w3InX').click({position:{x:120,y:80}});assert.notEqual(await look(),two);
const wait=p.waitForEvent('download');await p.click('#w3Segy');const file=await wait,sgy=await readFile(await file.path()),dim=await p.evaluate(()=>{const q=studioWaveVolume.live.s.plan;return [q.nx,q.ny,q.nz]});assert.equal(file.suggestedFilename(),'wave3d_image_depth.sgy');assert.equal(sgy.length,3600+dim[0]*dim[1]*(240+4*dim[2]));
await p.selectOption('#w3Mode2','wave');assert.match(await p.textContent('#w3Time'),/ ms$/);assert(await p.isVisible('#w3Choice'));
assert.deepEqual(errors,[]);await browser.close();console.log('3D imaging window passed');

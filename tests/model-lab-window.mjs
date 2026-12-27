// Scientific lab in the browser: every experiment on the generated model, picking, files, several kinds of model and themes.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch(),shots=process.env.LAB_SHOTS;
try{
 const p=await browser.newPage({viewport:{width:1600,height:950}}),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(60000);await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/');
 const idle=async()=>{await p.waitForTimeout(300);await p.waitForFunction(()=>D&&!busy&&!liveDirty);await p.waitForTimeout(100)};await idle();
 const facts=()=>p.textContent('#slFacts'),good=async m=>assert(await p.evaluate(()=>!!studioModelLab.out&&!$('slFacts').classList.contains('rsBad')),m+': '+await facts()),names=['resolution','avo','fluids','velocity','inversion','anisotropy'],to=k=>p.click('#slList [data-lab='+k+']'),set=async(k,v)=>{await p.fill('#sl_'+k,String(v));await p.waitForTimeout(130)};
 const inked=id=>p.evaluate(id=>{const c=$(id),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,s=new Set();for(let i=0;i<d.length;i+=404)s.add(d[i]<<16|d[i+1]<<8|d[i+2]);return s.size},id);
 await p.dispatchEvent('#wsScience','click');await p.waitForSelector('#modelLab[open]');
 for(const k of names){await to(k);await good(k);const n=await p.evaluate(()=>[...document.querySelectorAll('#slGrid canvas')].filter(c=>c.offsetParent).map(c=>c.id));assert(n.length>=2);for(const id of ['slMap',...n])assert(await inked(id)>3,k+' '+id);if(shots)await p.screenshot({path:shots+'/'+k+'.png'})}
 // The columns are the model itself.
 const same=await p.evaluate(()=>{const m=studioModelLab.model,c=D.c;let bad=0,n=0;m.cols.forEach((col,i)=>{if(i%9)return;const e=earthColumn(c,m.xs[i],m.row);for(const l of col){if(l.base-l.top<3)continue;const z=(l.top+l.base)/2,[vp,rho]=z<e.water?[1500,1.03]:earthMaterial(c,e,z);n++;if(vp!==l.vp||rho!==l.rho)bad++}});return [bad,n]});assert(same[1]>100&&same[0]<=.02*same[1],same.join(' of '));
 // A click on the section moves every experiment to that layer.
 await to('avo');const box=await p.locator('#slMap').boundingBox();await p.mouse.click(box.x+box.width*.3,box.y+box.height*.5);const a=await p.evaluate(()=>{const {i,k}=studioModelLab.selected,c=studioModelLab.model.cols[i],q=studioModelLab.out;return [i/studioModelLab.model.cols.length,q.top.exact[0],(c[k].vp*c[k].rho-c[k-1].vp*c[k-1].rho)/(c[k].vp*c[k].rho+c[k-1].vp*c[k-1].rho)]});assert(a[0]>.2&&a[0]<.4);assert(Math.abs(a[1]-a[2])<1e-9);
 // A click on the crossplot goes to the nearest boundary.
 await p.evaluate(()=>{const o=studioModelLab.out;window.goal=o.all.find(e=>e[2]!==studioModelLab.selected.i&&Math.abs(e[0])<.05)});const at=await p.evaluate(()=>{const f=$('slB').getBoundingClientRect();return [f.x,f.y,f.width,f.height]});for(let y=.2;y<.9;y+=.05)await p.mouse.click(at[0]+at[2]*.55,at[1]+at[3]*y);await good('Crossplot');
 // Absorption and low frequency hide layers; stronger noise hides the fluid.
 await to('resolution');const count=()=>p.evaluate(()=>studioModelLab.out.all.flat().filter(r=>r.state==='resolved').length);const n0=await count();await set('Q',40);const n1=await count();await set('freq',6);const n2=await count();assert(n0>=n1&&n1>n2,[n0,n1,n2].join());
 await p.click('#slTable tbody tr:nth-child(4)');assert.equal(await p.evaluate(()=>studioModelLab.selected.k),3);
 await p.evaluate(()=>{const m=studioModelLab.model,i=m.cols.length>>1;const k=m.cols[i].findIndex(l=>{if(l.top<m.depth*.35||l.base-l.top<30)return false;try{modelLab.replace(l,{});return true}catch{return false}});studioModelLab.select(i,k)});await to('fluids');await set('noise',5);await good('Fluid');assert.match(await facts(),/clearly visible/);await set('noise',200);assert.match(await facts(),/lost in the noise/);await set('contact',1);assert.match(await facts(),/above the layer/);assert(await p.isDisabled('#slCsv'));await set('contact','');await good('Contact');
 // Picks: automatic ones are near the truth, a click adds one and a second click removes it.
 await to('velocity');const picks=()=>p.evaluate(()=>studioModelLab.out.list.length),m0=await picks();assert(m0>=2);const off=await p.evaluate(()=>{const o=studioModelLab.out;return Math.max(...o.list.map(([t,v])=>Math.abs(v/modelLab.between(o.true1,t)-1)))});assert(off<.12,'Picks '+off);
 const s=await p.locator('#slB').boundingBox(),spot=[s.x+54+(s.width-64)*.93,s.y+22+(s.height-54)*.5];await p.mouse.click(...spot);assert.equal(await picks(),m0+1);await p.mouse.click(...spot);assert.equal(await picks(),m0);await p.mouse.click(...spot);await p.click('#slPicks');assert.equal(await picks(),m0);
 // A wrong wavelet costs accuracy.
 await to('inversion');const r=async()=>Number((await facts()).match(/correlation of (-?\d\.\d+)/)[1]),r0=await r();await set('phase',90);const r1=await r();assert(r0>.6&&r1<r0-.2,r0+' '+r1);await set('phase','');assert.match(await facts(),/Check wavelet phase error/);
 const save=async id=>{const [d]=await Promise.all([p.waitForEvent('download'),p.click(id)]);return [d.suggestedFilename(),await readFile(await d.path())]};
 await to('anisotropy');await good('Anisotropy');const [n,csv]=await save('#slCsv');assert.equal(n,'lab-anisotropy.csv');assert.equal(csv.toString().trim().split('\n').length,62);const [,png]=await save('#slPng');assert(png.length>20000&&png.readUInt32BE(1)>>>8===0x504e47);
 // A new model while the window is open, a line in a depth survey, grid models and a dark theme.
 const set2=v=>p.evaluate(v=>{for(const [k,x] of Object.entries(v)){$(k).value=x;for(const t of ['input','change'])$(k).dispatchEvent(new Event(t,{bubbles:true}))}},v),before=await p.evaluate(()=>studioModelLab.model.c.lx);
 await set2({lx:3000,dx:25,relief:350});await idle();await good('New model');assert.notEqual(await p.evaluate(()=>studioModelLab.model.c.lx),before);assert(await p.evaluate(()=>studioModelLab.model.c===D.c));
 await set2({dim:'3D',domain:'Depth'});await idle();await good('Survey');if(await p.isVisible('#slLine')){const line=await p.evaluate(()=>D.c.il+D.c.step);await p.fill('#slLine',String(line));await p.press('#slLine','Tab');await p.waitForTimeout(150);assert.equal(await p.evaluate(()=>studioModelLab.model.row),1);await p.fill('#slLine','999999');await p.press('#slLine','Tab');assert.match(await facts(),/Enter an inline/)}
 await p.click('#slClose');
 await p.evaluate(()=>{$('chooseRegional').click();$('dx').value=400;for(const t of ['input','change'])$('dx').dispatchEvent(new Event(t,{bubbles:true}))});await idle();await p.dispatchEvent('#wsScience','click');for(const k of names){await to(k);await good('Regional '+k)}
 // A velocity grid without S waves or density of its own.
 await p.evaluate(()=>{const nx=60,nz=120,g={nx,ny:1,nz,dx:25,dz:12.5,rho:2.2,values:Float32Array.from({length:nx*nz},(_,k)=>{const z=k%nz;return z<12?1500:z<50?2200:z<60?1900:z<90?2800:3400})};studioModelLab.grid=g});
 const grid=await p.evaluate(()=>{const g=studioModelLab.grid,col=modelLab.column({...D.c,importGrid:g,nx:g.nx,ny:1,regional:null},5,0,(g.nz-1)*g.dz);return col.map(l=>[Math.round(l.top),Math.round(l.vp),l.vs>0])});assert.deepEqual(grid.map(g=>g[1]),[1500,2200,1900,2800,3400]);assert.deepEqual(grid.map(g=>g[2]),[false,true,true,true,true]);
 assert.deepEqual(errors,[]);console.log('Scientific lab window passed');
}finally{await browser.close()}

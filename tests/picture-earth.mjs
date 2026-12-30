// Picture to earth: colours become rocks, lines and words disappear, sizes and depths are kept, and the earth reaches the main window.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const P=createRequire(import.meta.url)('../src/picture-earth.js'),R=P.R,w=300,h=200,rgba=new Uint8ClampedArray(4*w*h),is=(x,y)=>y<60?0:y<120?1:2,tint=[[240,214,110],[110,170,215],[232,150,190]];
for(let y=0;y<h;y++)for(let x=0;x<w;x++){const line=Math.abs(y-60)<2||Math.abs(y-120)<2||x>100&&x<160&&y>20&&y<40&&x%12<3;rgba.set([...(line?[10,10,10]:tint[is(x,y)]),255],4*(y*w+x))}
const p=P.colours(rgba,w,h,6),rocks=p.list.map(P.guess);assert.equal(p.list.length,4,'Three rocks and the lines');assert.deepEqual([...new Set(rocks)].sort((a,b)=>a-b),[P.FILL,R.Sand,R.Limestone,R.Salt].sort((a,b)=>a-b));
const rock=P.rocksOf(p,rocks);let wrong=0;for(let i=0;i<w*h;i++)if(rock[i]!==[R.Sand,R.Limestone,R.Salt][is(i%w,Math.floor(i/w))])wrong++;assert(wrong<w*4,wrong+' pixels differ');
const g=P.build(p,rock,{width:6000,height:2000,top:1000,water:300});assert(Math.abs((g.nx-1)*g.dx-6000)<1);const at=z=>g.rocks[150*g.nz+Math.floor(z/g.dz)];assert.deepEqual([100,700,1300,1900,2900].map(at),[R.Water,R.Shale,R.Sand,R.Limestone,R.Salt]);
for(let i=0;i<g.values.length;i++)assert(g.values[i]>=1460&&g.values[i]<=7500&&g.vsValues[i]<=g.values[i]/1.4&&g.rhoValues[i]>=1);
// Contacts at 1600 and 2200 m are the strongest places below the seabed.
const s=P.seismic(g,20),near=z=>{let v=0;for(let j=Math.floor((z-30)/g.dz);j<(z+30)/g.dz;j++)v=Math.max(v,Math.abs(s[150*g.nz+j]));return v};assert(near(1600)>5*near(1350)&&near(2200)>5*near(1900));
const html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch(),errors=[];
try{
 const q=await browser.newPage({viewport:{width:1500,height:900}});q.setDefaultTimeout(60000);q.on('pageerror',e=>errors.push(e.message));await q.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await q.goto('http://localhost/');await q.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy);
 await q.evaluate(()=>studioMenu.run('Picture to earth'));await q.waitForFunction(()=>studioPicture.grid);
 // A picture of the person's own, as a file.
 const png=await q.evaluate(()=>{const c=document.createElement('canvas');c.width=400;c.height=200;const x=c.getContext('2d');x.fillStyle='#f0d66e';x.fillRect(0,0,400,200);x.fillStyle='#6eaad7';x.fillRect(0,100,400,100);return c.toDataURL('image/png').split(',')[1]});
 await q.setInputFiles('#piFile',{name:'my section.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});await q.waitForFunction(()=>studioPicture.split.list.length===2&&!/Reading/.test(pictureWindowStatus.textContent));assert.equal(await q.inputValue('#piHeight'),'6000');await q.waitForTimeout(400);
 const before=await q.evaluate(()=>studioPicture.grid.rocks.filter(r=>r===pictureEarth.R['Gas sand']).length);const b=await q.locator('#piEarth').boundingBox();await q.mouse.click(b.x+b.width/2,b.y+b.height*.4);await q.waitForFunction(n=>studioPicture.grid.rocks.filter(r=>r===pictureEarth.R['Gas sand']).length>n,before);
 await q.click('#piUse');await q.waitForFunction(()=>/^Earth from my section/.test(D?.c.importGrid?.name)&&!busy);assert.deepEqual(errors,[]);
}finally{await browser.close()}
console.log('Picture to earth passed');

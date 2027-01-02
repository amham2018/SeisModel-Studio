// Every function stands in the menus once, under a heading, and the guides name menus that exist.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const html=await readFile(new URL('../index.html',import.meta.url)),browser=await chromium.launch(),errors=[];
try{
 const p=await browser.newPage({viewport:{width:1500,height:900}});p.setDefaultTimeout(60000);p.on('pageerror',e=>errors.push(e.message));await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('http://localhost/');await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy);
 const menus=await p.evaluate(()=>Object.fromEntries(Object.entries(studioDesk.menus).map(([k,a])=>[k,a.map(x=>Array.isArray(x)?[x[0]]:x)]))),names=[];
 for(const [menu,list] of Object.entries(menus)){assert.equal(typeof list[0],'string',menu+' starts with a heading');for(const [i,x] of list.entries())if(Array.isArray(x))names.push(x[0]);else assert(Array.isArray(list[i+1]),x+' has functions')}
 assert.deepEqual(names.filter((x,i)=>names.indexOf(x)!==i),[],'Once only');
 for(const b of await p.locator('.dk-menus>button').all()){await b.click();const r=await p.locator('#dkMenu').boundingBox();assert(r.x>=0&&r.x+r.width<=1500&&r.y+r.height<=900,await b.textContent());await p.keyboard.press('Escape')}
 // Recent files are in the Windows program only.
 for(const f of ['README.md','docs/manual.md','docs/geology.md','docs/processing.md','docs/wave-modelling.md','docs/forward-modelling.md','docs/regional.md','docs/tutorial.md']){const t=await readFile(new URL('../'+f,import.meta.url),'utf8');for(const [,m,x] of t.matchAll(/\*\*(File|Earth|Survey|Waves|Noise|Image|Interpret|Interpretation|Modelling|Modeling|Processing|Project|Results|View|Help) → ([^*→]+?)\.?\*\*/g))assert(menus[m]?.some(a=>a[0]===x)||m==='File'&&x==='Recent files',f+' names '+m+' → '+x)}
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
console.log('Menus passed');

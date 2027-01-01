/* Every command of the menus has an icon that draws and that no other command uses. Every window has an icon of its own choice. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const html=readFileSync(new URL('../index.html',import.meta.url)),server=createServer((_,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),browser=await chromium.launch();
try{
 const p=await browser.newPage(),errors=[];p.setDefaultTimeout(40000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+server.address().port);await p.waitForFunction(()=>typeof D!=='undefined'&&D&&!busy);
 const r=await p.evaluate(()=>{
  const all=Object.values(studioFunctions).flat(),seen=new Map(),shared=[],empty=[];
  for(const [name,icon] of all){const d=document.createElement('div');d.innerHTML=studioWindows.icon(icon);const s=d.querySelector('svg'),look=s?.innerHTML||'';document.body.append(d);let size=0;for(const n of d.querySelectorAll('path')){const b=n.getBBox();size=Math.max(size,b.width,b.height)}d.remove();if(!(size>60))empty.push(name);if(seen.has(look))shared.push(seen.get(look)+' = '+name);seen.set(look,name)}
  const plain=studioWindows.icon('summary'),d=document.createElement('div');d.innerHTML=plain;
  const windows=[...document.querySelectorAll('.pro-win')].filter(b=>b.querySelector('.pro-win-icon')?.innerHTML===d.innerHTML).map(b=>b.parentElement.id);
  return {count:all.length,shared,empty,windows};
 });
 assert(r.count>150);assert.deepEqual(r.shared,[]);assert.deepEqual(r.empty,[]);assert.deepEqual(r.windows,['wsInfo']);assert.deepEqual(errors,[]);
 console.log('Menu icons passed: '+r.count+' commands, each with its own');
}finally{await browser.close();server.close()}

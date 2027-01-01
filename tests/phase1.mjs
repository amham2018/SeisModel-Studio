import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){if(/type="application\/(ld\+)?json"/.test(m[1]))JSON.parse(m[2]);else if(!/type="text\/markdown"/.test(m[1])&&!/src\s*=/.test(m[1]))new vm.Script(m[2]);}
function extract(name,next){const start=html.indexOf('function '+name+'('),end=html.indexOf('function '+next+'(',start);assert(start>=0&&end>start);return html.slice(start,end).trim();}
const slope=vm.runInNewContext('('+extract('labSlope','report').split('\n')[0]+')');
assert.equal(slope(new Float32Array(20),new Float32Array(20),20,10,4,3),0);
const seen=new Set();for(const [,id] of html.replace(/<script[\s\S]*?<\/script>/g,'').matchAll(/\sid="([^"]+)"/g)){assert(!seen.has(id),'Duplicate id '+id);seen.add(id);}
const ctx={TextEncoder,materialCells:()=>false};vm.createContext(ctx);vm.runInContext(extract('zipCapacity','zipStore'),ctx);
assert.equal(ctx.zipCapacity([['a',{byteLength:10}]]),110);
assert.throws(()=>ctx.zipCapacity([['a',{byteLength:0xffffffff-10}]]),/capacity/);
assert.throws(()=>ctx.zipCapacity(Array(65535)),/count/);
vm.runInContext(extract('rockShear','waterReverberations'),ctx);
const c={vpvs:2,layers:[[100,2500,2.2,1250]]};
assert.equal(ctx.psIntervalTime(c,{bounds:[100]},0,100,2000),.1);
assert.equal(ctx.psIntervalTime(c,{bounds:[100]},100,200,2500),.08);
assert.equal(ctx.psIntervalTime({vpvs:2,importGrid:{nx:1,ny:1,nz:3,dz:10,values:[2000,4000,4000]}},{x:0,y:0},5,15,0),.0075);
assert(Math.abs(ctx.psVerticalTime(1.4,300,1)-1.7)<1e-12);
assert(html.includes('earthColumn(c,x,y).bounds[k].toFixed(3)'));
assert(html.includes('await lateralProcess(c,a,'));
assert(html.includes("part=o.blind?'test':o.mode==='current'?'train':split[i]"));
const project = readFileSync(new URL('../src/project-controller.js',import.meta.url),'utf8');
assert.match(project,/waveValidate\(\{\.\.\.c,importGrid:nextGrid,regional:nextRegional\.enabled,customBodies:nextBodies\}\);[\s\S]*?if \(active\(\)\) throw Error/);
assert.match(project,/researchBodies = previous\.bodies/);
assert.match(project,/regionalState = previous\.regional/);
console.log('Phase 1 focused checks passed; browser integration not covered.');

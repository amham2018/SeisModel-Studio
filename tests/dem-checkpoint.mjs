import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=['dem-engine.js','dem-checkpoint.js'].map(f=>readFileSync(new URL('../src/'+f,import.meta.url),'utf8')).join('\n');
const {dem48Init,dem48Step,dem84Checkpoint,dem84Restore}=new Function(src+';return {dem48Init,dem48Step,dem84Checkpoint,dem84Restore}')();
for(const radius of [1,0.3,2.7]){
 const p={cols:4,rows:4,steps:80,seed:42,radius,density:2200,kn:1e6,kt:4e5,kb:5e5,friction:.5,strength:.001,damping:.1,gravity:9.81,extension:.03,dt:.0001};
 const s=dem48Init(p,[[2,2500,2.2,1400]]);
 for(let i=0;i<23;i++)dem48Step(s);
 const raw=dem84Checkpoint(s),restored=dem84Restore(raw);
 assert.deepEqual(restored,s);
 for(let i=23;i<p.steps;i++){dem48Step(s);dem48Step(restored);}
 assert.deepEqual(restored,s);
 for(const corrupt of [c=>c.schema='bad',c=>c.state.particles.pop(),c=>c.state.bonds[0].j=-1,c=>c.state.history.push([-1,0]),c=>c.state.particles[0].damage=2]){
  const c=JSON.parse(raw);corrupt(c);assert.throws(()=>dem84Restore(JSON.stringify(c)));
 }
}
console.log('CPU checkpoint exact restart and malformed-state rejection passed');

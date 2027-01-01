// Every detailed earth: complete, physical, repeatable, different with another seed, and the same column by column as in one piece.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const E=new Function(await readFile(new URL('../src/earth-models.js',import.meta.url),'utf8')+';return earthModelLibrary()')(),R=n=>E.rocks.indexOf(n);
const size=[121,1,100,1,20],known=Object.keys(E.recipes);assert(known.length>=29,known.length+' earths');
for(const name of known){
 const rec=E.recipes[name],s=rec.scale||1,own=[...size.slice(0,4),20*s],id=E.idOf(name,{seed:3}),g=await E.make(id,{size:own}),again=await E.make(id,{size:own}),other=await E.make(E.idOf(name,{seed:4}),{size:own}),n=g.values.length;
 assert.equal(n,g.nx*g.ny*g.nz);assert.deepEqual(g.values,again.values,name+' repeats');let differs=0,solid=0,water=0;const kinds=new Set();
 for(let i=0;i<n;i++){const v=g.values[i],q=g.vsValues[i],d=g.rhoValues[i];assert(v>=500&&v<=7200&&q>=0&&q<=v/1.4&&d>=1&&d<=4.5,`${name}: Vp ${v}, Vs ${q}, density ${d}`);if(v!==other.values[i])differs++;if(q>0)solid++;else water++;kinds.add(g.rocks[i])}
 assert(differs>.2*n,name+' changes with the seed');assert(kinds.size>3,name+' rocks '+kinds.size);if(rec.land)assert.equal(water,0,name+' is land');else assert(water>0,name+' has a sea');
 const [vp]=E.part(id,{size:own},40,43);assert.deepEqual(vp,g.values.slice(40*g.nz,43*g.nz),name+' in parts');console.log(name.padEnd(20),kinds.size+' rocks');
}
// The three newest hold what their names say.
const share=async(name,rock,o={})=>{const g=await E.make(E.idOf(name,{seed:1,...o}),{size:[241,1,50,1,10]});let k=0;for(const r of g.rocks)if(r===R(rock))k++;return k/g.rocks.length};
assert(await share('layered-salt','Salt')>.2&&await share('layered-salt','Anhydrite')>.01&&await share('layered-salt','Reef')>.01);
assert(await share('drift','Hydrate-bearing sediment')>0&&await share('drift','Hydrate-bearing sediment',{gas:false})===0);
assert(await share('shale-play','Karst limestone')>0&&await share('shale-play','Water')===0);
for(const [name,...rocks] of [['arctic-shelf','Frozen ground','Hydrate-bearing sediment','Gas cloud'],['desert-carbonates','Dune sand','Anhydrite'],['mud-volcanoes','Mud breccia','Gas cloud'],['impact-crater','Impact breccia','Impact melt','Granite'],['pull-apart','Salt','Intrusion','Basement'],['flood-basalts','Basalt','Volcanic ash','Intrusion','Coal'],['coal-basin','Coal','Glacial till','Limestone']])for(const k of rocks)assert(await share(name,k)>.001,name+' has '+k);
// The raised centre of the crater brings granite more than a kilometre up.
{const g=await E.make(E.idOf('impact-crater',{seed:1}),{size:[241,1,50,1,10]}),first=i=>{for(let j=0;j<g.nz;j++)if(g.rocks[i*g.nz+j]===R('Granite'))return j*10;return 9999};assert(first(8)-Math.min(...Array.from({length:60},(_,i)=>first(90+i)))>400)}
console.log('Detailed earths passed');

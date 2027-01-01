// Geology in words: the sentence, the events and the fluid in a real trap.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=['stratigraphy','geology-history','geology-tools','geology-words'].map(f=>readFileSync(new URL('../src/'+f+'.js',import.meta.url),'utf8')).join('\n');
const {G,T,W}=new Function('const window=globalThis,layerGap=()=>1,depth=(c,k)=>c.layers[k][0];'+src+';return {G:geologyHistory,T:geologyTools,W:geologyWords}')();
const c={nx:241,ny:1,dx:40,dy:40,water:150,seed:4,vpvs:1.8,dz:5,layers:Array.from({length:14},(_,i)=>[200*(i+1),2000+150*i,2.05+.035*i,0])},types=q=>q.found.map(a=>a.type),make=t=>{const q=W.read(t),b=W.build(q,c);return {q,b,c:{...c,geoHistory:JSON.stringify(b.events)},t:b.events.map(a=>a.type)}};
assert.deepEqual(types(W.read('a mud volcano, gas pipes and a fault')).sort(),['fault','mudvolcano','pipes']);
assert.deepEqual(types(W.read('gas chimney over a salt lake')),['lake','leak']);assert.equal(W.read('a gas chimney').fluid,'');assert.equal(W.read('stored co2').fluid,'CO₂');
assert.deepEqual(W.read('a purple cow on a reef').unknown,['purple','cow']);
for(const a of W.list)assert(G.types[a.type],a.type);
// Gas under salt: a whole reservoir below the salt, filled down to its spill point.
{const m=make('a gas reservoir under a salt dome');assert.deepEqual(m.t,['layering','dome','pillow','fluid']);const mid=G.column(m.c,120,0).parts,salt=mid.find(p=>p.v===4500),gas=m.b.events.at(-1).p;assert(salt&&salt.base<gas.contact,'The gas is below the salt');assert(mid.some(p=>p.top>=salt.base&&p.top<gas.contact&&p.r<G.column({...m.c,geoHistory:JSON.stringify(m.b.events.slice(0,-1))},120,0).parts.find(q=>q.base>p.top).r-.02),'The gas makes the rock lighter')}
// Deposits come before movement, and the fluid is last. Every name builds.
{const m=make('an oil trap in desert dunes with a fault');assert.equal(m.t[1],'erg');assert.equal(m.t.at(-1),'fluid');assert.equal(m.b.events.at(-1).p.rocks,'Simulated deposits')}
for(const a of W.list){const b=W.build({found:[a],fluid:'',unknown:[]},c);assert(G.column({...c,geoHistory:JSON.stringify(b.events)},100,0).parts.length,a.name)}
console.log('Geology in words passed');

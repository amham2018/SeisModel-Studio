import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../src/eikonal.js',import.meta.url),'utf8');
const {eikonalField,eikonalSample,eikonalPath,eikonalPairs}=new Function('earthColumn','earthMaterial',src+';return {eikonalField,eikonalSample,eikonalPath,eikonalPairs}')(()=>({}),()=>[2000,2]);
const f={nx:101,nz:81,h:10,pad:0};
const cost=new Float64Array(f.nx*f.nz).fill(.005);
const t=eikonalField(f.nx,f.nz,cost,50);
assert.ok(Math.abs(t[50+60*f.nx]-.3)<1e-10);
const target=eikonalSample(f,t,80,40);
assert.ok(Math.abs(target.time-.25)<.008);
const path=eikonalPath(f,{t,source:50},80,40,0);
assert.deepEqual(path[0],[800,0,400]);
assert.deepEqual(path.at(-1),[500,0,0]);
let time=Infinity;
for(const [x,,z] of path){
    const next=eikonalSample(f,t,x/10,z/10).time;
    assert.ok(next<time);time=next;
}
cost.fill(.0025,40*f.nx);
const layered=eikonalField(f.nx,f.nz,cost,50);
assert.ok(Math.abs(layered[50+70*f.nx]-(39*.005+31*.0025))<1e-8);
const c={nx:101,dx:10,ny:1,rayPad:0,maxDepth:800,layers:[],eikonalShots:11,eikonalStep:10,rayCount:5,rayAngle:40};
const pairs=eikonalPairs(c,500,0,{z:600,speed:2000,rc:.2},2400,0,true);
assert.ok(pairs.length>=3);
assert.ok(Math.abs(pairs[0].time-.6)<1e-9);
for(const p of pairs)assert.ok(Math.abs(p.time-Math.hypot(1200,p.offset)/2000)<.02);
console.log('Eikonal times, path descent, endpoints, layers and angle pairs passed');
const front=new Function(src+';return frontField')();
const mixed=Float64Array.from(cost,(v,i)=>v*(1+.18*Math.cos(i*.21)));
const swept=eikonalField(f.nx,f.nz,mixed,50);
const marched=front(f.nx,f.nz,mixed,50);
assert.ok(swept.every((v,i)=>Math.abs(v-marched.t[i])<1e-7));
const graph=front(f.nx,f.nz,new Float64Array(cost.length).fill(.005),50,true);
assert.ok(Math.abs(graph.t[40*101+70]-.005*20*Math.sqrt(5))<1e-10);
const nodes=eikonalPath(f,graph,70,40,0);
assert.equal(nodes.length,21);
assert.deepEqual(nodes.at(-1),[500,0,0]);
for(const modelMethod of ['fmm','dijkstra']){
    const pairs=eikonalPairs({...c,modelMethod,rayOffsetMax:420},500,0,{z:600,speed:2000,rc:.2},2400,0,true);
    assert.ok(pairs.length>=2);
    for(const pair of pairs){
        assert.ok(pair.offset<=420);
        assert.ok(Math.abs(pair.time-Math.hypot(1200,pair.offset)/2000)<.025);
        assert.equal(pair.source.at(-1)[2],0);
        assert.equal(pair.receiver.at(-1)[2],0);
    }
}
console.log('Marching/sweeping agreement, shortest paths and constrained pairs passed');

// Well paths, tables and stored records against closed forms.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const W=new Function(readFileSync(new URL('../src/wells.js',import.meta.url),'utf8')+';return wellRecords;')();
const near=(a,b,e,m='')=>assert(Math.abs(a-b)<=e,m+' '+a+' against '+b),{sin,cos,PI}=Math;
// Vertical, and straight at 60 degrees towards the east.
{const v=W.at(W.trajectory([]),1234);near(v.tvd,1234,1e-9);near(v.north,0,1e-12);
 const s=W.at(W.trajectory([[0,60,90],[1000,60,90]]),1500);near(s.tvd,750,1e-6);near(s.east,1500*sin(PI/3),1e-6);near(s.north,0,1e-6);}
// A quarter circle of radius R built from two stations only, checked along its length.
{const R=600,L=R*PI/2,p=W.trajectory([[0,0,0],[1000,0,45],[1000+L,90,45]]);
 for(const f of [.1,.37,.5,.9,1]){const a=f*PI/2,q=W.at(p,1000+f*L);near(q.tvd,1000+R*sin(a),1e-6,'arc depth');near(Math.hypot(q.north,q.east),R*(1-cos(a)),1e-6,'arc distance');near(q.north,q.east,1e-9);}
 const end=W.at(p,1000+L+200);near(end.tvd,1000+R,1e-6);near(Math.hypot(end.north,end.east),R+200,1e-6);}
// Dogleg of a published style: distance along the path is never shorter than the chord, and steps stay continuous.
{const p=W.trajectory([[300,5,350],[900,35,20],[1500,62,75],[2100,88,110]]);let last=W.at(p,0),length=0;for(let m=1;m<=2100;m++){const q=W.at(p,m),d=Math.hypot(q.north-last.north,q.east-last.east,q.tvd-last.tvd);near(d,1,2e-4,'unit step');length+=d;last=q}near(length,2100,.01);}
// Tables with titles, and refusals.
assert.deepEqual(W.survey('MD INC AZI\n0 0 0\n500, 10, 90\n'),[[0,0,0],[500,10,90]]);assert.deepEqual(W.shots('depth,time\n100;90\n200;170'),[[100,90],[200,170]]);
assert.deepEqual(W.tops('Top reservoir A, 2310.5\nSeabed 120\n# note'),[['Seabed',120],['Top reservoir A',2310.5]]);assert.deepEqual(W.survey(''),[]);
for(const bad of ['0 0','0 0 0\n0 1 1','0 200 0','x y z'])assert.throws(()=>W.survey(bad));assert.throws(()=>W.shots('100 90\n200 80'),/increase/);assert.throws(()=>W.tops('2310'),/name/);
// Logs come back sample by sample. Unsorted and repeated depths are cleaned.
const raw={depth:Float64Array.from({length:500},(_,i)=>1000+(499-i)*.5),velocity:Float64Array.from({length:500},(_,i)=>i%50?2500+i:NaN),density:null,shear:null,gamma:null},log=W.packLog(raw,'a.las'),back=W.readLog(log);
assert.equal(log.n,500);near(back.depth[0],1000,0);near(back.velocity[1],2500+498,0);assert(Number.isNaN(back.velocity[499]));assert.equal(back.density,null);
// Records: a full round trip, a reference to an open log, and damaged files.
const well={id:'a1',name:'North 1',x:5e5,y:3e6,kb:25,td:0,survey:[[0,0,0],[900,30,45]],tops:[['A',700]],shots:[[500,480]],log,tie:{shift:4,phase:-30,start:null,pairs:[[900,905]],td:[[0,0],[1000,950]],r:.8},show:false},set={list:[well],reach:250,curve:'gamma'};
assert.deepEqual(W.validate(JSON.parse(JSON.stringify(set)),()=>null),set);assert.equal(W.validate({...set,list:[{...well,log:{id:log.id}}]},id=>id===log.id?log:null).list[0].log,log);
assert.throws(()=>W.validate({...set,list:[{...well,log:{id:log.id}}]},()=>null),/not in the file.*well 1/);assert.deepEqual(W.validate(undefined,()=>null).list,[]);
for(const bad of [{x:'1'},{kb:NaN},{survey:[[0,0]]},{shots:[[1,2],[1,3]]},{log:{...log,velocity:'AAAA'}},{log:{...log,n:1e9}},{tie:{...well.tie,td:[[0,0]]}}])assert.throws(()=>W.validate({list:[{...well,...bad}]},()=>null),/well 1/);
assert.throws(()=>W.validate({list:[well,well]},()=>null),/share/);
console.log('Well paths and records passed');

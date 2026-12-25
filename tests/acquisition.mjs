import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const A=new Function(readFileSync(new URL('../src/acquisition.js',import.meta.url),'utf8')+';return {acquisitionTable,acquisitionText,acquisitionSps,acquisitionPlace,acquisitionLayout};')();
const base={first:200,step:100,count:3,shotDepth:6,receiverDepth:8,dx:25,width:1000};
// Fixed spread: a receiver at every bin, all live.
const fixed=A.acquisitionLayout({...base,kind:'fixed'});
assert.equal(fixed.stations.length,41);assert.deepEqual(fixed.live[2],fixed.stations.map((_,i)=>i));
assert.deepEqual(A.acquisitionLayout({...base,kind:'fixed',farthest:50}).live[0],[6,7,8,9,10]);
// Moving spreads: receivers off the model are dropped and counted.
const xs=(l,i)=>l.live[i].map(k=>l.stations[k].x);
const streamer=A.acquisitionLayout({...base,kind:'moving',near:50,group:62.5,channels:4,side:'behind'});
assert.deepEqual(xs(streamer,0),[25,87.5,150]);assert.deepEqual(xs(streamer,2),[162.5,225,287.5,350]);assert.equal(streamer.dead,1);
assert(streamer.stations.every((s,i,a)=>!i||s.x>a[i-1].x));
assert.deepEqual(xs(A.acquisitionLayout({...base,kind:'moving',near:0,group:100,channels:3,side:'split'}),1),[100,200,300,400,500]);
// Ocean bottom.
const nodes=A.acquisitionLayout({...base,kind:'bottom',start:0,spacing:400,nodes:3});
assert.deepEqual(nodes.stations,[{x:0,bed:true},{x:400,bed:true},{x:800,bed:true}]);
for(const [change,text] of [[{first:900},/last shot/],[{kind:'bottom',start:0,spacing:600,nodes:3},/last node/],[{kind:'moving',near:0,group:0,channels:3,side:'behind'},/channel spacing/],[{kind:'moving',near:900,group:50,channels:3,side:'behind'},/no receivers/]])assert.throws(()=>A.acquisitionLayout({kind:'fixed',...base,...change}),text);
// Tables survive a round trip, and mistakes name the line.
const table=A.acquisitionTable('Type, X, depth, live\nS, 100, 5, 1-2\nS, 333.25,, 2+4\n# note\nR, 50, seabed\nR, 60.5, 12\nR, 70\nR, 90, 0\n',{shotDepth:7,receiverDepth:9});
assert.deepEqual(table,{shots:[{x:100,z:5},{x:333.25,z:7}],stations:[{x:50,bed:true},{x:60.5,z:12},{x:70,z:9},{x:90,z:0}],live:[[0,1],[1,3]]});
assert.deepEqual(A.acquisitionTable(A.acquisitionText(table)),table);
for(const l of [fixed,streamer,nodes]){const {dead,...rest}=l;assert.deepEqual(A.acquisitionTable(A.acquisitionText(l)),rest);}
for(const [t,e] of [['S,100\nR,x',/line 2: X/],['S,100,,1-9\nR,5',/line 1: live/],['S,1\nQ,2',/line 2: start/],['S,1',/at least one/],['S,1,seabed\nR,1',/line 1: a shot/]])assert.throws(()=>A.acquisitionTable(t),e);
// SPS records, built by column position.
const put=(length,...cells)=>{const a=Array(length).fill(' ');for(const [from,to,v,left] of cells){const t=left?String(v).padEnd(to-from+1):String(v).padStart(to-from+1);assert.equal(t.length,to-from+1);[...t].forEach((q,i)=>{a[from-1+i]=q;});}return a.join('');};
const point=(k,line,p,x,depth,water)=>put(80,[1,1,k],[2,11,line.toFixed(2)],[12,21,p.toFixed(2)],[24,24,1],[25,26,'G1'],[31,34,depth],[41,46,water],[47,55,(5000+.6*x).toFixed(1)],[56,65,(8000+.8*x).toFixed(1)],[66,71,'0.0']);
const old=(k,line,p,x,depth)=>put(80,[1,1,k],[2,17,line,true],[18,25,p],[26,26,1],[33,36,depth],[47,55,(5000+.6*x).toFixed(1)],[56,65,(8000+.8*x).toFixed(1)]);
const toLine=(e,n)=>[(e-5000)*.6+(n-8000)*.8,(e-5000)*.8-(n-8000)*.6],range=n=>Array.from({length:n},(_,i)=>i);
const files=[['H00 SPS format version num.     SPS 2.1',point('S',7,101,250,'5.0',''),point('S',7,102,300,'5.0','')].join('\n'),range(9).map(i=>point('R',3,201+i,i*100,'','40.0')).join('\n'),put(80,[1,1,'X'],[8,15,1],[18,27,'7.00'],[28,37,'101.00'],[38,38,1],[39,43,1],[44,48,4],[49,49,1],[50,59,'3.00'],[60,69,'202.00'],[70,79,'205.00'],[80,80,1])];
let placed=A.acquisitionPlace(A.acquisitionSps(files),toLine,1000);
assert.deepEqual(placed.layout.shots.map(s=>[Math.round(s.x*10)/10,s.z]),[[250,5],[300,5]]);assert(placed.layout.stations.every(s=>s.bed));
assert.deepEqual(placed.layout.live,[[1,2,3,4],range(9)]);assert.match(placed.notes.join(),/1 shots have no relation/);
placed=A.acquisitionPlace(A.acquisitionSps([['H00 SPS format version num.     SPS001,10.10.90',old('S','7',101,250,'5.0')].join('\n'),range(9).map(i=>old('R','3',201+i,i*200,'2.0')).join('\n')]),toLine,1000);
assert.equal(placed.layout.stations.length,6);assert.equal(placed.layout.stations[1].z,2);assert.match(placed.notes.join(),/3 receivers beyond/);
// A line recorded elsewhere is centred on the model at true distances.
placed=A.acquisitionPlace(A.acquisitionSps(files),()=>[1e6,1e6],1000);
assert.match(placed.notes.join(),/centred/);assert(Math.abs(placed.layout.stations[0].x-100)<.2&&Math.abs(placed.layout.stations[8].x-900)<.2);
assert.throws(()=>A.acquisitionSps([files[0]]),/source \(S\) and receiver \(R\)/);
console.log('Fixed, moving and ocean-bottom layouts, tables and SPS files passed');

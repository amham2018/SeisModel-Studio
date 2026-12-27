// Horizon tracking and layer fitting against known answers.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../src/'+f,import.meta.url),'utf8'),{H,shift,readShape}=new Function(read('real-horizons.js')+read('layer-shape.js')+'return {H:realHorizons,shift:layerShift,readShape:layerShapeRead};')();
const near=(a,b,e,m='')=>assert(Math.abs(a-b)<=e,m+' '+a+' against '+b);
// Three reflections of a 25 Hz Ricker wavelet, one with a fault, plus noise.
const n=200,ns=400,step=2,t0=100,ricker=t=>{const a=(Math.PI*25*t/1000)**2;return (1-2*a)*Math.exp(-a)},line=i=>420+60*Math.sin(i/30),low=i=>600+.2*i+(i>=120?46:0),weak=i=>200+.1*i;
let seed=7;const random=()=>(seed=(seed*16807)%2147483647)/2147483647-.5,values=new Float32Array(n*ns);
for(let i=0;i<n;i++)for(let j=0;j<ns;j++){const t=t0+j*step;values[i*ns+j]=1000*ricker(t-line(i))-700*ricker(t-low(i))+500*ricker(t-weak(i))+80*random()}
const d={n,ns,step,t0,values},time=v=>t0+v*step,check=(out,f,from,to,e)=>{let worst=0;for(let i=from;i<=to;i++){assert(Number.isFinite(out[i]),'No pick at '+i);worst=Math.max(worst,Math.abs(time(out[i])-f(i)))}assert(worst<=e,'Worst pick '+worst)};
near(time(H.snap(d,50,(line(50)+7-t0)/step,'peak',12)),line(50),2,'snap');assert.equal(H.snap(d,3,20.3,'none',9),20.3);
// Two picks far apart follow a curved event; one pick reaches both ends.
let h={...H.fresh('A'),extend:false};h=H.plant(H.plant(h,10,line(10)),190,line(190));h={...h,reach:24};let out=H.track(d,h);check(out,line,10,190,3);assert(Number.isNaN(out[9])&&Number.isNaN(out[191]));
h=H.plant(H.fresh('A'),100,line(100));check(H.track(d,h),line,0,199,3);
// A trough stops at the fault. A pick on the other side and a gap keep both sides apart.
h=H.plant({...H.fresh('B'),event:'trough'},40,low(40));out=H.track(d,h);check(out,low,0,115,3);assert(!(Math.abs(time(out[150])-low(150))<4),'Did not jump the fault unaided');
h=H.erase(H.plant(h,170,low(170)),117,122);out=H.track(d,h);check(out,low,0,116,3);check(out,low,123,199,3);for(let i=117;i<=122;i++)assert(Number.isNaN(out[i]));
h=H.erase(h,100,130);assert.deepEqual(h.gaps,[[100,130]]);h=H.plant(h,110,low(110));assert.deepEqual(h.gaps,[[100,109],[111,130]]);h=H.erase(h,160,180);assert.deepEqual(h.seeds.map(s=>s[0]),[40,110]);
// Straight lines without an event.
h=H.plant(H.plant({...H.fresh('C'),event:'none'},0,200),100,300);out=H.track(d,h);near(time(out[50]),250,1e-6);assert(Number.isNaN(out[101]));
// Two picks on either side of a fault, without a gap: both sides keep their own event.
h=H.plant(H.plant({...H.fresh('B'),event:'trough'},40,low(40)),170,low(170));out=H.track(d,h);check(out,low,0,119,3);check(out,low,120,199,3);
// Files.
assert.deepEqual(H.validate([h],n),[h]);assert.deepEqual(H.validate(undefined,n),[]);assert.throws(()=>H.validate([{...h,seeds:[[n,1]]}],n),/picks in horizon 1/);assert.throws(()=>H.validate([{...h,gaps:[[5,2]]}],n),/gaps/);assert.equal(H.validate([{seeds:[],limit:9,event:'x'}],n)[0].event,'peak');
// The fitted layers give back the picked times, and layers between two linked ones keep their share of the thickness.
const rows=[[1,2000],[300,2300],[700,2600],[1000,3000],[1500,3500]],water=150,a=Float64Array.from({length:n},(_,i)=>700+50*Math.sin(i/20)),b=Float64Array.from({length:n},(_,i)=>1300+i),fit=H.depths(rows,water,[{layer:3,values:b},{layer:1,values:a}],true);
assert.equal(fit.crossing,0);for(let i=0;i<n;i+=13){const z1=fit.depths[0][i],z3=fit.depths[1][i],z2=z1+(z3-z1)*400/700;near(200+z1,a[i],1e-9,'first time');near(a[i]+2000*(z2-z1)/2300+2000*(z3-z2)/2600,b[i],1e-9,'second time')}
near(H.depths(rows,water,[{layer:1,values:[500]}],false).depths[0][0],350,1e-9);assert.equal(H.depths(rows,water,[{layer:1,values:[700]},{layer:2,values:[650]}],true).crossing,1);assert.throws(()=>H.depths(rows,water,[{layer:1,values:[1]},{layer:1,values:[2]}],true),/Two horizons/);
assert.deepEqual(H.simplify([[0,0],[1,1],[2,2],[3,9]],.1),[[0,0],[2,2],[3,9]]);assert.deepEqual([...H.bridge([NaN,2,NaN,4,NaN])],[2,2,3,4,4]);
// Shape: linear between references and points, level outside, exact on the points of a 3D survey.
const text=JSON.stringify({list:[{z:100,at:[[0,0,10],[100,0,30]]},{z:200,at:[[0,0,0]]}]}),c={nx:21,ny:1,dx:10,dy:10,layerShape:text};
near(shift(c,100,5,0),20,1e-4);near(shift(c,50,5,0),10,1e-4);near(shift(c,150,5,0),10,1e-4);near(shift(c,900,5,0),0,1e-6);near(shift(c,100,20,0),30,1e-4);
near(shift({...c,ny:11,layerShape:JSON.stringify({list:[{z:100,at:[[50,20,12],[150,80,-8]]}]})},100,5,2),12,.01);assert.throws(()=>readShape('{"list":[{"z":5,"at":[]}]}'),/Invalid/);
console.log('Horizon tracking and layer fitting passed');

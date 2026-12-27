// Real sections: SEG-Y variants, storage, placement and matching against known answers.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../src/'+f,import.meta.url),'utf8'),{realSection:R,fieldData:F}=new Function(read('spectra.js')+read('field-data.js')+read('real-section.js')+read('real-horizons.js')+'return {realSection,fieldData};')();
const near=(a,b,e,m='')=>assert(Math.abs(a-b)<=e,m+' '+a+' against '+b);
const ibm=v=>{if(!v)return 0;let e=64,m=Math.abs(v);while(m>=1){m/=16;e++}while(m<1/16){m*=16;e--}return ((v<0?0x80000000:0)|e<<24|Math.round(m*16777216))>>>0};
function segy({nx,ny=1,ns,format=5,little=false,rev=1,delay=()=>0,value,step=4000,extra=0}){
 const size={1:4,2:4,3:2,5:4,8:1}[format],stride=240+ns*size,b=new ArrayBuffer(3600+nx*ny*stride+extra),v=new DataView(b),u=(o,q)=>v.setUint16(o,q,little);u(3216,step);u(3220,ns);u(3224,format);if(rev)u(3500,256),u(3502,1);
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const k=y*nx+x,o=3600+k*stride;v.setInt16(o+70,-100,little);v.setInt32(o+180,Math.round((500000+x*12.5)*100),little);v.setInt32(o+184,Math.round((3e6+x*12.5+y*25)*100),little);v.setInt32(o+188,10+y,little);v.setInt32(o+192,100+2*x,little);v.setInt16(o+108,delay(k),little);u(o+114,ns);
  for(let j=0;j<ns;j++){const q=value(x,j,y),p=o+240+j*size;if(format===5)v.setFloat32(p,q,little);else if(format===1)v.setUint32(p,ibm(q),little);else if(format===2)v.setInt32(p,q,little);else if(format===3)v.setInt16(p,q,little);else v.setInt8(p,q)}}
 return new Blob([b]);
}
const whole=(x,j,y)=>(x*7+j*3+y*11)%101-50;
for(const format of [1,2,3,5,8])for(const little of [false,true])for(const rev of [0,1]){
 const h=await R.open(segy({nx:9,ny:5,ns:40,format,little,rev,value:whole})),s=await R.scan(h);assert.deepEqual([h.count,h.ns,h.step,h.little],[45,40,4,little]);assert.equal(s.volume,true);
 const d=await R.read(h,s,R.pick(s,{kind:'crossline',line:104}));assert.equal(d.n,5);for(let i=0;i<5;i++)for(let j=0;j<40;j++)assert.equal(d.values[i*40+j],whole(2,j,i));near(d.xy.y[3],3e6+25+75,.006);
}
// The app's own example volume reads the same through both readers.
{const f=F.example(),h=await R.open(f),s=await R.scan(h),d=await R.read(h,s,R.pick(s,{kind:'inline',line:1007,first:5,last:25,every:4}),{from:100,to:300}),g=await F.segy(f,7*64+8,false);assert.deepEqual([d.n,d.ns,d.t0],[6,101,100]);for(let j=0;j<101;j++)assert.equal(d.values[101+j],g.arr[50+j])}
// Delays, decimation, time range, prestack and damage.
{const h=await R.open(segy({nx:6,ns:50,delay:k=>k===2?40:20,value:whole})),s=await R.scan(h),d=await R.read(h,s,R.pick(s));assert.deepEqual([d.t0,d.ns],[20,55]);assert.equal(d.values[2*55+5],whole(2,0,0));assert.equal(d.values[2*55+4],0);assert.equal(s.volume,false);
 await assert.rejects(R.open(segy({nx:3,ns:50,value:whole,extra:7})),/different lengths/);await assert.rejects(R.open(new Blob(['short'])),/too short/);await assert.rejects(R.read(h,s,[0,1],{from:0,to:30}),/16 samples/);assert.throws(()=>R.pick(s,{first:3,last:9}),/between 1 and 6/)}
// Storage is exact and refuses damage.
{const n=40,ns=60,r={n,ns,step:2,t0:0,values:Float32Array.from({length:n*ns},(_,i)=>Math.sin(i)*1e-7),xy:{x:Float64Array.from({length:n},(_,i)=>612345.67+i*12.5),y:Float64Array.from({length:n},(_,i)=>5123456.78-i*3.1)}},p=R.pack(r),u=R.unpack(p);
 assert.deepEqual(u.values,r.values);for(let i=0;i<n;i++)near(u.xy.x[i],r.xy.x[i],.001);near(R.spacing(u.xy),Math.hypot(12.5,3.1),1e-3);
 const item={id:'a',name:'Line',domain:'Time',data:p,...R.fresh()},ok=R.validate({list:[item]},()=>null);assert.equal(ok.list[0].data.values,p.values);assert.equal(R.validate({list:[{...item,data:{id:p.id}}]},()=>p).list[0].data,p);
 for(const bad of [{...p,n:41},{...p,values:p.values.slice(4)},{...p,values:'*'.repeat(p.values.length)},{id:p.id},{...p,step:-1},{...p,origin:null}])assert.throws(()=>R.validate({list:[{...item,data:bad}]},()=>null),/Check real section 1/);assert.throws(()=>R.validate({list:[item,item]},()=>null),/share one identity/)}
// Placement by coordinates inverts the survey geometry.
{const c={x0:5e5,y0:3e6,az:30,dx:25,dy:50,nx:80,ny:20},a=Math.PI/6,x=[],y=[];for(let i=0;i<30;i++){const u=i*25+100,v=i*20+50;x.push(c.x0+u*Math.sin(a)+v*Math.cos(a));y.push(c.y0+u*Math.cos(a)-v*Math.sin(a))}
 const p=R.positions({n:30,xy:{x,y}},{mode:'map'},c);near(p.u[7],275,1e-6);near(p.v[7],190,1e-6);assert.equal(R.bins(p,c).at[7],4*80+11);const q=R.positions({n:5,xy:null},{mode:'line',start:-30,spacing:25,inline:2,reverse:true},c);assert.deepEqual([...q.u],[70,45,20,-5,-30]);assert.deepEqual([...R.bins(q,c).at],[163,162,161,160,-1]);const flat={...c,ny:1};assert.deepEqual([...R.bins({u:[50,50,50],v:[0,499,501]},flat).at],[2,2,-1])}
// Matching: a known shift, phase, gain and filter are recovered.
let seed=7;const random=()=>(seed=(seed*16807)%2147483647)/2147483647,ns=500,n=30,syn=new Float32Array(n*ns);
for(let i=0;i<n;i++)for(let k=0;k<25;k++){const t=60+random()*380,a=random()-.5;for(let j=0;j<ns;j++){const q=(Math.PI*.05*(j-t))**2;syn[i*ns+j]+=a*(1-2*q)*Math.exp(-q)}}
const use=Int32Array.from({length:n},(_,i)=>i===4?-1:i),make=(lag,phase,gain)=>{const out=new Float32Array(n*ns);for(let i=0;i<n;i++){const a=R.rotate(syn.subarray(i*ns,(i+1)*ns),phase);for(let j=0;j<ns;j++)out[i*ns+j]=gain*(a[j-lag]??0)}return out};
for(const [lag,phase] of [[9,60],[-14,-120],[0,0]]){const got=R.best(make(lag,phase,300),syn,ns,use,40,460,40);near(got.lag,lag,.05,'lag');near(got.phase,phase,2,'phase')}
{const real=make(0,0,300);for(const scale of ['rms','least']){const m=R.match(real,syn,ns,use,{scale});near(m.gain,300,1e-3);near(m.r,1,1e-6);near(m.nrms,0,.01);near(m.explained,1,1e-6);assert(Number.isNaN(m.traces[4])&&m.difference.subarray(4*ns,5*ns).every(v=>v===0))}
 const half=R.match(real,syn.map(v=>v*.5),ns,use,{scale:'none'});assert(half.explained<.01);const minus=R.match(real.map(v=>-v),syn,ns,use,{scale:'rms'});near(minus.r,-1,1e-6);near(minus.nrms,200,1e-3);
 const f=[.2,-.5,1,.4,-.1],true_=new Float32Array(n*ns);for(let i=0;i<n;i++)for(let j=0;j<ns;j++)f.forEach((w,k)=>{true_[i*ns+j]+=w*(syn[i*ns+j-k+2]??0)});const m=R.match(true_,syn,ns,use,{scale:'filter',half:10,from:30,to:470});assert(m.explained>.99,'filter '+m.explained)}
console.log('Real section reading, storage, placement and matching passed');

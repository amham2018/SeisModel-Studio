// Transform-domain processing against signals with known answers.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const P=new Function(readFileSync(new URL('../src/transform-processing.js',import.meta.url),'utf8')+';return panelFx')();
let seed=7;const uniform=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)+.5)/4294967296,gauss=()=>Math.sqrt(-2*Math.log(uniform()))*Math.cos(2*Math.PI*uniform());
const ricker=(t,f=30)=>{const a=(Math.PI*f*t)**2;return (1-2*a)*Math.exp(-a);},nx=96,ns=400,dt=.004,c={domain:'Time',nx,ny:1,ns,dt:4,dx:20,dy:20};
const make=(n,f,m=ns)=>{const a=new Float32Array(n*m);for(let x=0;x<n;x++)for(let j=0;j<m;j++)a[x*m+j]=f(x,j*dt);return a;};
const events=(list,hz=30)=>make(nx,(x,t)=>list.reduce((s,[t0,ms,a])=>s+a*ricker(t-t0-ms/1000*(x-nx/2),hz),0));
const add=(a,b,g=1)=>a.map((v,i)=>v+g*b[i]),noise=(n,g,s=true)=>Float32Array.from({length:n},()=>g*gauss());
const db=(a,ref,skip=0)=>{let e=0,r=0;for(let i=skip*ns;i<a.length-skip*ns;i++){e+=(a[i]-ref[i])**2;r+=ref[i]**2;}return 10*Math.log10(e/r);};
const run=(k,a,p={},cc=c)=>{const q={...P.defaults(k,cc),...p};P.check(k,q,cc);const pass=P.passes(k,q,cc)[0];return P.run(k,a,q,P.meta(cc,pass,cc.velocity));};
const said=[],say=(name,v,limit)=>{said.push(name+' '+v.toFixed(1)+' dB');assert(v<limit,name+' '+v.toFixed(2)+' dB, limit '+limit);};
const flat=events([[.4,0,1],[.8,1.5,-.8],[1.2,-2,.7]]),steep=events([[.6,14,1],[1.0,-15,.9]]),mixed=add(flat,steep);
// Exact reconstruction when nothing is rejected.
const N=noise(nx*ns,1);
{const r=P.rows(N,nx,ns,512);say('FFT rows',db(P.unrows(r,nx,ns,512),N),-120);}
say('Curvelet frame',db(run('tpCurvelet',N,{level:.5}),N)<0?db(P.curveletTile(N,nx,ns,128,512,32,()=>{}),N):0,-120);
for(const [X,Z,t] of [[32,64,16],[64,256,64],[256,128,32]]){const a=N.slice(0,24*50);say('Frame '+X+'×'+Z,db(P.curveletTile(a,24,50,X,Z,t,()=>{}),a),-120);}
say('F-K all pass',db(run('tpFk',flat,{dipLow:-400,dipHigh:400}),flat),-45);
// Dip separation: the flat events stay and the steep ones go.
// F-K needs unaliased dips, so it gets lower frequencies. High-resolution Tau-P works beyond the aliasing limit.
{const lowFlat=events([[.4,0,1],[.8,1.5,-.8],[1.2,-2,.7]],12),down=events([[.6,14,1]],12),up=events([[1.0,-15,.9]],12),all=add(add(lowFlat,down),up);say('F-K keeps',db(run('tpFk',all,{dipLow:-6,dipHigh:6}),lowFlat,10),-20);say('F-K removes',db(run('tpFk',all,{keep:1,dipLow:8,dipHigh:40}),add(lowFlat,up),10),-20);}
say('Tau-P keeps',db(run('tpTaup',mixed,{dipLow:-6,dipHigh:6,scan:24,wx:32,sparse:1}),flat,8),-17);
say('Tau-P removes',db(run('tpTaup',mixed,{keep:1,dipLow:9,dipHigh:22,scan:24,sparse:1}),add(flat,events([[1.0,-15,.9]])),8),-17);
{const one=events([[.6,8,1]],14),left=run('tpFk',one,{dipLow:-15,dipHigh:-2});say('F-K dip sign',db(add(left,one),one,8),-23);const v=P.view('taup',one,nx,ns,P.meta(c,{kind:'inline',n:nx,dx:20}),{reach:20});let k=0;v.data.forEach((q,i)=>{if(q>v.data[k])k=i;});assert(Math.abs(v.x0+(v.x1-v.x0)*Math.floor(k/v.h)/(v.w-1)-8)<.4,'Tau-P view dip');const f=P.view('fk',one,nx,ns,P.meta(c,{kind:'inline',n:nx,dx:20}));k=0;f.data.forEach((q,i)=>{if(q>f.data[k])k=i;});assert(Math.floor(k/f.h)>f.w/2,'F-K view side');}
// Random noise at 0 dB in the band of the signal: improvement over the input.
{const dirty=add(mixed,noise(nx*ns,.25)),before=db(dirty,mixed);said.push('Noisy input '+before.toFixed(1)+' dB');
 for(const [k,p,gain] of [['tpFx',{},5],['tpCadzow',{rank:5},6],['tpCurvelet',{},8],['tpTaup',{keep:2,scan:24,sparse:1,damp:100},9],['tpStructure',{scan:16,edge:0,reach:3},3]])say(k,db(run(k,dirty,p),mixed),before-gain);
 for(const [k,p,most] of [['tpFx',{white:.01},-25],['tpCadzow',{rank:5},-30],['tpCurvelet',{},-25]])say(k+' clean input',db(run(k,mixed,p),mixed),most);}
// Dead traces.
{const gaps=mixed.slice(),lost=[];for(let x=3;x<nx-3;x++)if(uniform()<.35||(x>40&&x<45)){gaps.fill(0,x*ns,(x+1)*ns);lost.push(x);}const b=run('tpPocs',gaps);say('Reconstruction of '+lost.length+' lost traces',db(b,mixed),-15);for(let x=0;x<nx;x++)if(!lost.includes(x))assert.equal(b[x*ns+99],gaps[x*ns+99]);}
// Statics.
{const s=Array.from({length:nx},()=>Math.round(8*(uniform()-.5))),shaken=make(nx,(x,t)=>[[.4,1.5],[.8,1.5],[1.2,1.5]].reduce((q,[t0,ms])=>q+ricker(t-t0-ms/1000*x-s[x]*dt/2),0)),true0=make(nx,(x,t)=>[[.4,1.5],[.8,1.5],[1.2,1.5]].reduce((q,[t0,ms])=>q+ricker(t-t0-ms/1000*x),0));
 const b=run('tpStatics',shaken,{limit:16,reach:20}),shift=P.staticShifts(b,nx,ns,{limit:16,reach:20},{step:4}),rough=P.staticShifts(shaken,nx,ns,{limit:16,reach:20},{step:4}),rms=v=>Math.sqrt(v.reduce((q,z)=>q+z*z,0)/v.length);assert(rms(shift)<.12*rms(rough),'Statics '+rms(shift)+' of '+rms(rough));assert(db(b,true0,10)<db(shaken,true0,10)-6);}
// Bursts.
{const burst=flat.slice();for(const x of [20,55,70])for(let j=150;j<230;j++)burst[x*ns+j]+=6*gauss();say('Bursts',db(run('tpTfd',burst,{frame:32,reach:6}),flat),db(burst,flat)-18);say('No bursts',db(run('tpTfd',flat),flat),-17);}
// Free-surface multiples of a layered zero-offset record: the wavelet is matched, not known.
{const r=new Float64Array(2048);r[60]=.3;r[131]=-.2;r[190]=.25;const all=r.slice();for(let j=0;j<2048;j++){let v=r[j];for(let k=1;k<j;k++)if(r[k]!==0)v-=r[k]*all[j-k];all[j]=v;}
 const wave=s=>make(nx,(x,t)=>{const j0=Math.round(t/dt);let q=0;for(let k=Math.max(0,j0-20);k<Math.min(2048,j0+21);k++)q+=s[k]*ricker(t-k*dt);return q;}),primary=wave(r),full=wave(all),b=run('tpSrme',full,{length:31,wt:300});say('Multiples',db(b,primary),db(full,primary)-8);}
// Diffractor: both migrations focus it at its apex; Stolt inverts itself.
{const v=2000,t0=.8,n=128,cc={...c,nx:n,dx:12.5},hyper=make(n,(x,t)=>{const d=(x-64)*12.5,T=Math.hypot(t0,2*d/v);return ricker(t-T,25)*t0/T;});
 for(const [k,p] of [['tpStolt',{velocity:v}],['tpPhase',{source:1,vTop:v,vBase:v,angle:80}]]){const b=run(k,hyper,p,cc);let at=0,near=0,sum=0;b.forEach((q,i)=>{if(Math.abs(q)>Math.abs(b[at]))at=i;sum+=q*q;const x=Math.floor(i/ns),j=i%ns;if(Math.abs(x-64)<=5&&Math.abs(j*dt-t0)<.04)near+=q*q;});assert(Math.abs(Math.floor(at/ns)-64)<=0&&Math.abs(at%ns*dt-t0)<=.0041,k+' apex '+at/ns);assert(near/sum>.8,k+' focus '+near/sum);said.push(k+' focus '+(100*near/sum).toFixed(0)+'%');}
 // Dipping reflector: sin(true dip) = tan(apparent dip), at the right place.
 const dips=make(n,(x,t)=>ricker(t-(.5+.004*(x-64)),25)),b=run('tpStolt',dips,{velocity:v},cc),s=.004*v/(2*12.5),tan=s/Math.sqrt(1-s*s);const peak=x=>{let k=0;for(let j=0;j<ns;j++)if(b[x*ns+j]>b[x*ns+k])k=j;return k*dt;};const slope=(peak(84)-peak(44))/40;assert(Math.abs(slope-tan*2*12.5/v)<.0002,'Migrated dip '+slope);
 const smooth=make(n,(x,t)=>Math.exp(-(((x-64)/22)**2))*(ricker(t-.6-.001*(x-64),20)+ricker(t-1,20)));say('Demigrate, migrate',db(run('tpStolt',run('tpStolt',smooth,{velocity:v,keep:1},cc),{velocity:v},cc),smooth),-28);
 const vt=Float64Array.from({length:ns},(_,j)=>1800+3*j),g1=run('tpPhase',smooth,{},{...cc,velocity:vt}),g2=run('tpPhase',smooth,{source:1,vTop:1800,vBase:1800+3*(ns-1)},cc);say('Model and linear velocity',db(g1,g2),-60);}
// Footprint: periodic stripes on a structure, and no harm without them.
{const n=48,cc={...c,nx:n,ny:n,ns:16},a=new Float32Array(n*n*16);const clean=new Float32Array(a.length);for(let j=0;j<16;j++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=j*n*n+y*n+x;clean[i]=1+.6*Math.cos((x+y)/9+j/3)+.4*Math.exp(-(((x-20)/8)**2)-((y-30)/6)**2);a[i]=clean[i]+.3*Math.cos(2*Math.PI*x/6)+.2*Math.cos(2*Math.PI*y/4);}
 const p={...P.defaults('tpKxky',cc),xPeriod:6,yPeriod:4};P.check('tpKxky',p,cc);const m=P.meta(cc,P.passes('tpKxky',p,cc)[0]),e=(u,v)=>10*Math.log10(u.reduce((s,q,i)=>s+(q-v[i])**2,0)/v.reduce((s,q)=>s+q*q,0));say('Footprint',e(P.run('tpKxky',a,p,m),clean),e(a,clean)-10);}
// Spectra: whitening flattens, blueing follows its exponent, time-variant limits act by time.
{const w=events([[.3,0,1],[.7,0,-1],[1.1,0,.8],[1.4,0,-.6]]),amp=(a,hz,from=0,to=ns)=>{let r=0,i=0;for(let j=from;j<to;j++){const q=2*Math.PI*hz*j*dt;r+=a[40*ns+j]*Math.cos(q);i-=a[40*ns+j]*Math.sin(q);}return Math.hypot(r,i);};
 const g=run('tpBlue',w,{slope:1,low:5,high:80,edges:0});assert(Math.abs(amp(g,40)/amp(w,40)/(amp(g,20)/amp(w,20))-2)<.05,'Blueing');
 const n=make(nx,(x,t)=>0).map(()=>gauss()),t=run('tpTvband',n,{lowTop:0,highTop:100,lowBase:0,highBase:30}),power=(a,from,to)=>{let s=0;for(let hz=60;hz<75;hz+=.5)s+=amp(a,hz,from,to)**2;return s;};assert(power(t,0,60)/power(n,0,60)>.5&&power(t,300,400)/power(n,300,400)<.05,'Time-variant bandpass');
 const z=run('tpGabor',w,{low:5,high:60,smooth:6}),ratio=a=>amp(a,50,60,95)/amp(a,25,60,95);assert(ratio(z)>1.4*ratio(w)&&ratio(z)<1.6,'Whitening '+ratio(w)+' '+ratio(z));}
// Diffractions: the reflector goes and the break stays.
{const broken=make(nx,(x,t)=>ricker(t-.6-(x>48?.024:0))),b=run('tpStructure',broken,{keep:1,edge:0,scan:4}),e=(x0,x1)=>{let s=0;for(let i=x0*ns;i<x1*ns;i++)s+=b[i]*b[i];return s;};assert(e(44,54)>50*e(5,35),'Break stands out');const s=run('tpStructure',broken,{scan:4,edge:60});assert(db(s,broken)<-14,'Edge kept '+db(s,broken));}
// Any order of lines gives the volume back; crossline runs match a transposed inline run; refusals.
{const cc={...c,nx:12,ny:10,ns:64},a=noise(12*10*64,1);for(const [k,p] of [['tpFx',{along:2}],['tpKxky',{}]])for(const pass of P.passes(k,{...P.defaults(k,cc),...p},cc)){const b=new Float32Array(a.length);for(let i=0;i<pass.count;i++)P.put(b,cc,pass,i,P.take(a,cc,pass,i));assert.deepEqual(b,a);}
 for(const [k,p,q,why] of [['tpStolt',{},{...c,domain:'Depth',dz:5},/time section/],['tpFk',{dipLow:9,dipHigh:3},c,/exceed/],['tpKxky',{},c,/3D/],['tpFx',{},{...c,nx:4},/at least/],['tpBlue',{low:5,high:400},c,/Nyquist/],['tpFx',{wx:9.5},c,/window width/i],['tpCurvelet',{turns:24},c,/16, 32, 64/]])assert.throws(()=>P.check(k,{...P.defaults(k,q),...p},q),why);}
for(const k of Object.keys(P.ops)){const z=run.length&&!P.ops[k].slices?P.run(k,new Float32Array(nx*ns),{...P.defaults(k,c)},P.meta(c,{kind:'inline',n:nx,dx:20})):[0];assert(z.every(v=>v===0),k+' on silence');}
{const v=P.view('curvelet',events([[.4,0,1],[.8,0,-.8]]),nx,ns,P.meta(c,{kind:'inline',n:nx,dx:20}));assert(v.data.every(Number.isFinite)&&v.data.length===v.w*v.h);let k=0;v.data.forEach((q,i)=>{if(q>v.data[k])k=i;});const at=v.x0+(Math.floor(k/v.h))/v.w*180;assert(Math.abs(at)<=12,'Flat beds at '+at);}
console.log(said.join('\n'));console.log('Transform processing checks passed');

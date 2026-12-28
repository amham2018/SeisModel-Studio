// Ray-based gathers against the wave solvers on models where primaries dominate, plus exact checks of the coefficients,
// and receivers off the grid and on the seabed.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {wave as w,misfit} from '../validation/compare.mjs';
const R=new Function(['wave-rays-rock.js','wave-rays.js'].map(f=>readFileSync(new URL('../src/'+f,import.meta.url),'utf8')).join('\n')+';return {rayGathers,rayCoefficients,raySurface,rayWorkerSource};')();
const rms=(a,b)=>100*misfit(a,b).rms,near=(a,b,e,m)=>assert(Math.abs(a-b)<=e,m+' '+a+' '+b);
// Coefficients: impedance contrast at normal incidence, total reflection, and seabed response.
{const A=[1500,0,1000],B=[2200,900,2100],C=[3400,1900,2400],Z=q=>q[0]*q[2];
 near(R.rayCoefficients(B,C,0)[0],(Z(C)-Z(B))/(Z(C)+Z(B)),1e-9,'normal incidence');
 const total=R.rayCoefficients([2000,0,2100],[3400,0,2400],.8/2000);near(Math.hypot(total[0],total[1]),1,1e-9,'total reflection');
 // Energy: reflected and converted flux stays below the incident flux.
 for(const s of [0,.2,.4,.6]){const p=s/B[0],[a,b,c,d]=R.rayCoefficients(B,C,p),f=a*a+b*b+(c*c+d*d)*B[1]*Math.sqrt(1-(p*B[1])**2)/(B[0]*Math.sqrt(1-s*s));assert(f<=1+1e-9,'energy '+f);}
 const T=2*Z(A)/(Z(A)+Z(B)),[P,V]=R.raySurface(A,B,0,'water');near(P[0]/Z(A),2-T,1e-9,'seabed pressure');near(V[0],T,1e-9,'seabed velocity');
 near(R.raySurface(null,B,0,'P')[1][0],-2,1e-9,'free surface doubles motion');}
const W=3000,D=1600,freq=12,record=1.6,hx=5,L=[[2000,1000,2100],[2600,1400,2250]],water=[1500,0,1000];
const at=(cut,l)=>(x,z)=>{const c=cut(x);let k=0;while(k<c.length&&z>=c[k])k++;return l[k];};
const model=(cut,l)=>({x0:-1500,hx,bottom:D,edge:600,columns:Array.from({length:(W+3000)/hx+1},(_,i)=>({cuts:cut(i*hx-1500),layers:l}))});
const plan=(l,elastic,seabed=0)=>w.wavePlan({width:W,depth:D,dx:10,vmin:.98*Math.min(...l.map(q=>elastic&&q[1]||q[0])),vmax:1.05*Math.max(...l.map(q=>q[0])),freq,record,sample:4,side:1200,free:false,elastic,seabed});
const solve=(p,f,shot,stations)=>{
 const o={shot:{x:p.pad+shot.x/p.h,z:Math.round(shot.z/p.hz),type:'explosion'},receivers:stations.map(s=>({x:p.pad+s.x/p.h,z:s.bed?Math.floor(s.z/p.hz):Math.round(s.z/p.hz),...(s.bed?{zv:Math.floor(s.z/p.hz)+1}:{})}))};
 if(p.elastic)return w.waveSolveElastic(p,w.elasticModel(p,(i,z)=>w.elasticMaterial(...f((i-p.pad)*p.h,z))),o).traces;
 const vp=new Float32Array(p.nx*p.nz),rho=new Float32Array(vp.length);for(let i=0;i<p.nx;i++)for(let j=0;j<p.nz;j++){let a=0,b=0;for(let q=0;q<8;q++){const m=f((i-p.pad)*p.h,Math.max(0,(j+(q-3.5)/8)*p.h));a+=1/(m[2]*m[0]**2);b+=m[2];}rho[i*p.nz+j]=b/8;vp[i*p.nz+j]=Math.sqrt(64/(a*b));}
 return w.waveSolve(p,vp,rho,o).traces;};
const only=process.argv.slice(2),wanted=n=>!only.length||only.includes(n);
// Reflections: the full solution minus a run without the reflector.
const reflections=(name,cut,elastic,xs,limits)=>{
 if(!wanted(name))return;
 const shot={x:1000,z:300},stations=xs.map(x=>({x,z:300})),p=plan(L,elastic),full=solve(p,at(cut,L),shot,stations),bare=solve(p,at(()=>[],[L[0]]),shot,stations),part={model:model(cut,L),freq,record,sample:4,free:false,elastic,direct:false};
 const g=R.rayGathers({...part,shots:[shot],stations,live:[xs.map((_,i)=>i)]}).traces,found=limits.map((limit,c)=>Math.max(...xs.map((x,i)=>{const o=(c*xs.length+i)*p.ns;return rms(g[i].data.subarray(c*p.ns,(c+1)*p.ns),full.subarray(o,o+p.ns).map((v,j)=>v-bare[o+j]));})));
 console.log(name+' '+found.map((v,c)=>['pressure','vertical','horizontal'][c]+' '+v.toFixed(1)+'%').join(', '));found.forEach((v,c)=>assert(v<limits[c],name+' '+c+' '+v));
 // Swapping shot and receiver, and splitting the work, must not change pressure.
 if(!elastic){const back=R.rayGathers({...part,shots:stations,stations:[shot],live:xs.map(()=>[0]),block:[0,1]}).traces;back.forEach(t=>assert(rms(t.data,g[t.shot].data)<1,'reciprocity '+rms(t.data,g[t.shot].data)));
  const halves=[[0,.5],[.5,1]].flatMap(block=>R.rayGathers({...part,shots:[shot],stations,live:[xs.map((_,i)=>i)],block}).traces);assert.equal(halves.length,xs.length);for(const t of halves)assert.deepEqual(t.data,g[t.channel].data);}
};
reflections('Flat reflector',()=>[800],false,[1000,1300,1700],[14]);
reflections('Dipping reflector',x=>[600+.25*x],true,[1300,1700],[12,16,20]);
reflections('Syncline with crossing rays',x=>[700+350*Math.exp(-(((x-1500)/450)**2))],false,[1000,1300,1700],[10]);
if(wanted('seabed')){
 // Ocean-bottom receivers: direct wave, reflections and conversions on three components.
 const l=[water,[2000,900,2000],[2700,1500,2250]],cut=()=>[302.5,900],shot={x:1000,z:20},stations=[1200,1500].map(x=>({x,z:302.5,bed:true})),p=plan(l,true,302.5),full=solve(p,at(cut,l),shot,stations),g=R.rayGathers({model:model(cut,l),shots:[shot],stations,live:[[0,1]],freq,record,sample:4,free:false,elastic:true}).traces;
 near(p.hz*(Math.floor(302.5/p.hz)+.5),302.5,1e-6,'seabed between nodes');
 // Primaries arrive in this window after the direct wave. Internal multiples follow and are not modelled by rays.
 const pick=(a,i)=>{const t=Math.hypot(stations[i].x-1000,282)/1500;return a.slice(Math.round((t+.4)*250),Math.round((t+.8)*250));},limits=[[12,22],[12,20]],out=[];
 for(let c=0;c<3;c++)for(let i=0;i<2;i++){const a=full.subarray((2*c+i)*p.ns,(2*c+i+1)*p.ns),b=g[i].data.subarray(c*p.ns,(c+1)*p.ns),v=rms(pick(b,i),pick(a,i));out.push(v);assert(v<(c===2?40:22),'seabed reflections '+c+' '+i+' '+v);if(!i&&c<2){const d=rms(b,a);assert(d<limits[c][0],'seabed record '+d);}}
 console.log('Seabed reflections '+out.map(v=>v.toFixed(1)+'%').join(' '));
}
if(wanted('off-grid')){
 // Shots and receivers between nodes agree with a finer grid position by position.
 const l=[water,[2000,900,2000]],cut=()=>[302.5];
 for(const elastic of [false,true]){const p=plan(l,elastic,elastic?302.5:0),h=p.h,s=[1400,1700].map(x=>({x:Math.round(x/h)*h,z:200})),shot={x:Math.round(1000/h)*h,z:100},shift=.37*h,a=solve(p,at(cut,l),shot,s),b=solve(p,at(cut,l),{...shot,x:shot.x+shift},s.map(q=>({...q,x:q.x+shift}))),v=rms(b,a);assert(v<.3,'off-grid '+v);console.log((elastic?'Elastic':'Acoustic')+' run with points between nodes '+v.toFixed(3)+'%');}
}
// The worker text holds everything it needs.
new Function('self',R.rayWorkerSource())({});
console.log('Ray-based gathers passed');

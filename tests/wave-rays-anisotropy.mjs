// Ray-based gathers in VTI and TTI rock: slowness curves, coefficients, the isotropic limit, and the elastic wave solver.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {wave as w,misfit} from '../validation/compare.mjs';
const read=f=>readFileSync(new URL('../src/'+f,import.meta.url),'utf8'),R=new Function(read('wave-rays-rock.js')+read('wave-rays.js')+';return {rayGathers,rayShape,rayCurve,rayCross,rayCoefficients,raySurface,rayRockCoefficients,rayRockSurface,rayWorkerSource}')();
const only=process.argv.slice(2),wanted=n=>!only.length||only.includes(n),rad=Math.PI/180,rms=(a,b)=>100*misfit(a,b).rms,look=(name,v,limit)=>{console.log(name.padEnd(70)+(v<.01?v.toExponential(1):v.toFixed(2)));assert(v<=limit,name+' '+v+' above '+limit);};
if(wanted('rock')){
 for(const [e,d,dip,k,shear] of [[.2,.1,0,0,false],[.25,.05,.5,.5,false],[.4,-.1,-.8,.4,false],[.2,.1,.5,.5,true],[.1,.2,.3,.5,true]]){
  const c=R.rayCurve(e,d,dip,k,shear),o=[0,0,0],lo=[0,0,0],hi=[0,0,0];let worst=0;
  for(let a=-3.1;a<3.1;a+=.037){const [v,g]=R.rayShape(e,d,k,a+dip,shear),p=Math.sin(a)/v,x=v*Math.sin(a)+g*Math.cos(a),z=v*Math.cos(a)-g*Math.sin(a);if(Math.abs(p)>.97*c.top||!R.rayCross(c,1,p,z<0,o))continue;worst=Math.max(worst,Math.abs(o[0]-Math.sign(z)*Math.cos(a)/v),Math.abs(o[1]-x/Math.abs(z)));}
  R.rayCross(c,1,.305,false,o);R.rayCross(c,1,.304,false,lo);R.rayCross(c,1,.306,false,hi);look('Slowness curve '+(shear?'S':'P')+' epsilon '+e+' delta '+d+' dip '+(dip/rad).toFixed(0)+'°',Math.max(worst,.01*Math.abs((hi[1]-lo[1])/.002-o[2])),2e-5);
 }
 const A=[2200,900,2100],B=[3400,1900,2400],W=[1500,0,1000],tiny=r=>r[1]?[...r,1e-7,0,.3]:r;let worst=0;
 for(const [a,b] of [[A,B],[B,A],[W,A],[A,W]])for(const s of [.1,.5,.8,.95]){const p=s/a[0],q=R.rayCoefficients(a,b,p),f=a[1]?Math.sqrt(a[1]*Math.sqrt(1-(p*a[1])**2)/(a[0]*Math.sqrt(1-s*s))):0;R.rayRockCoefficients(tiny(a),tiny(b),p).forEach((v,i)=>{worst=Math.max(worst,Math.abs(v-q[i]*(i<2?1:f)));});}
 look('Coefficients against the isotropic ones, also beyond critical',worst,2e-4);worst=0;
 for(const p of [-6e-4,-3e-4,1e-4,2.5e-4])for(const [water,from] of [[W,'water'],[W,'P'],[W,'S'],[null,'P'],[null,'S']]){if(from==='P'&&Math.abs(p)*A[0]>1)continue;const a=R.raySurface(water,A,p,from);R.rayRockSurface(water,tiny(A),p,from).forEach((v,i)=>v.forEach((x,j)=>{worst=Math.max(worst,Math.abs(x*(from==='S'?-1:1)-a[i][j])/(i?1:1.5e6));}));}
 look('Seabed and land response against the isotropic ones',worst,1e-5);
 // Flux of all waves balances in tilted rock.
 const C=[3000,1500,2300,.2,.08,.3],D=[2500,1200,2100,.1,.15,-.4];for(const s of [.1,.3,.5]){const p=s/3000,q=R.rayRockCoefficients(C,D,p),back=R.rayRockCoefficients(C,D,-p);look('Reversed PP path, tilted rock, '+s,Math.abs(q[0]-back[0]),1e-9);}
 // A mirrored section must give mirrored waves.
 const M=r=>r.map((v,i)=>i===5?-v:v),a=R.rayRockCoefficients(C,D,-1e-4),b=R.rayRockCoefficients(M(C),M(D),1e-4);look('Mirrored tilt and direction, PS changes sign',Math.max(Math.abs(a[0]-b[0]),Math.abs(a[2]+b[2])),1e-9);
}
const H=5,W=3000,D=1600,freq=12,record=1.6,sample=4,model=(cut,l,aniso)=>({x0:-1500,hx:H,bottom:D,edge:600,aniso,columns:Array.from({length:(W+3000)/H+1},(_,i)=>({cuts:cut(i*H-1500),layers:l}))});
if(wanted('limit')){
 const L=[[2000,1000,2100],[2600,1400,2250]],T=L.map(l=>[...l,1e-7,1e-7,.3]),xs=[1000,1300,1700];
 for(const [name,cut,z,free] of [['dip',x=>[600+.25*x],300,false],['syncline',x=>[700+350*Math.exp(-(((x-1500)/450)**2))],20,true]]){const o={shots:[{x:1000,z}],stations:xs.map(x=>({x:x+20,z})),live:[[0,1,2]],freq,record,sample,free,elastic:true},a=R.rayGathers({model:model(cut,L,false),...o}).traces,b=R.rayGathers({model:model(cut,T,true),...o}).traces;look('Vanishing anisotropy against isotropic rays, '+name+', %',Math.max(...a.map((t,i)=>rms(b[i].data,t.data))),1.5);}
}
// Rays leave out P waves that turn into S on their way through a tilted layer. Close to the shot these outweigh the faint
// horizontal motion, which is compared from 300 m.
// The deep reflection has crossed the anisotropic layer twice. An explosion in anisotropic rock would add S waves, so the source is above it.
const deep=(name,rock,cut,limits,under=false)=>{
 if(!wanted(name))return;
 const L=[[2000,1000,2100,0,0,0],rock,[2900,1550,2300,0,0,0]],shot={x:1000,z:100},xs=[1100,1300,1700],stations=xs.map(x=>({x,z:100})),p=w.wavePlan({width:W,depth:D,dx:10,vmin:900,vmax:3050,freq,record,sample,side:1200,free:false,elastic:true,tilt:!!rock[5]});
 const solve=n=>w.waveSolveElastic(p,w.elasticModel(p,(i,z)=>{const c=cut((i-p.pad)*p.h).slice(0,n);let k=0;while(k<c.length&&z>=c[k])k++;const m=L[k];return w.elasticMaterial(m[0],m[1],m[2],{eps:m[3],delta:m[4],dip:m[5]});}),{shot:{x:p.pad+shot.x/p.h,z:Math.round(shot.z/p.hz),type:'explosion'},receivers:stations.map(s=>({x:p.pad+s.x/p.h,z:Math.round(s.z/p.hz)}))}).traces,a=solve(under?1:2),b=solve(under?0:1),want=a.map((v,i)=>v-b[i]);
 const rays=(l,aniso)=>{const run=n=>R.rayGathers({model:model(x=>cut(x).slice(0,n),l.slice(0,n+1),aniso),shots:[shot],stations,live:[[0,1,2]],freq,record,sample,free:false,elastic:true,direct:false}).traces,x=run(under?1:2),y=run(under?0:1);return x.map((t,i)=>t.data.map((v,j)=>v-y[i].data[j]));},score=g=>[0,1,2].map(c=>Math.max(...xs.map((x,i)=>c===2&&x<1300?0:rms(g[i].subarray(c*p.ns,(c+1)*p.ns),want.subarray((c*3+i)*p.ns,(c*3+i+1)*p.ns)))));
 const found=score(rays(L,true)),plain=score(rays(L.map(l=>l.slice(0,3)),false));console.log(name+', largest misfit '+found.map((v,c)=>['pressure','vertical','horizontal'][c]+' '+v.toFixed(1)+'%').join(', ')+' / anisotropy ignored '+plain.map(v=>v.toFixed(0)+'%').join(', '));found.forEach((v,c)=>assert(v<limits[c],name+' '+c+' '+v));assert(found[0]<(under?1:.3)*plain[0]);
};
deep('VTI layer',[2100,1060,2100,.2,.08,0],()=>[350,920],[15,15,20]);
deep('TTI layer',[2100,1060,2100,.2,.08,25*rad],()=>[350,920],[27,27,50]);
deep('TTI rock below the reflector',[2600,1350,2200,.25,.05,25*rad],()=>[700,1500],[18,25,30],true);
deep('TTI layer above a dipping reflector',[2100,1060,2100,.2,.08,20*rad],x=>[350,700+.15*x],[15,15,35]);
new Function('self',R.rayWorkerSource())({});
console.log('Anisotropic ray-based gathers passed');

// P-wave rays and grid travel times in VTI and TTI rock against exact group times.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../src/'+f,import.meta.url),'utf8'),names='rayRock,rayGroup,raySlowness,rayLegs,rayOpen,rayPressure,eikonalRock,eikonalAngled,eikonalField,frontField,inlineFields,eikonalPairs,migratedRays';
const load=(column,material,values,vertical)=>new Function('earthColumn','earthMaterial','anisoValues','anisoVertical',read('ray-anisotropy.js')+read('eikonal.js')+read('image-rays.js')+';return {'+names+'}')(column,material,values,vertical);
const F=load(),look=(name,v,limit)=>{console.log(name.padEnd(74)+v);assert(process.env.LOOK||v<=limit,name+': '+v+' above '+limit);};
// Exact time over a distance x, z: the longest time of all plane waves, by brute force.
const phase=([e,d,dip],a)=>{const s=Math.sin(a-dip)**2,c=1-s,q=(1+2*e)*s+c;return Math.sqrt((q+Math.sqrt(q*q-8*(e-d)*s*c))/2);};
const exact=(rock,v,x,z)=>{let best=0,at=0;const f=a=>(x*Math.sin(a)+z*Math.cos(a))/(v*phase(rock,-a));for(let a=-Math.PI;a<Math.PI;a+=.01)if(f(a)>best){best=f(a);at=a;}let lo=at-.01,hi=at+.01;for(let i=0;i<60;i++){const b=lo+(hi-lo)/3,c=hi-(hi-lo)/3;if(f(b)<f(c))lo=b;else hi=c;}return f((lo+hi)/2);};
const rocks=[[.2,.1,0],[.25,.05,.5],[.1,.2,-.7],[.3,-.1,Math.PI/2]];

// The group velocity is the slope of the slowness surface, and p·g = 1.
for(const r of rocks){const m=F.rayRock(3000,r);let worst=0;for(let a=0;a<6.3;a+=.1){let p=[Math.sin(a),0,Math.cos(a)];const s=Math.sqrt(F.rayGroup(m,p)[0]);p=p.map(v=>v/s);const [w,x,,z]=F.rayGroup(m,p);worst=Math.max(worst,Math.abs(w-1),Math.abs(p[0]*x+p[2]*z-1),Math.abs(exact(r,3000,x,z)-1));}look('Group velocity, epsilon '+r[0]+', delta '+r[1]+', dip '+(r[2]*180/Math.PI).toFixed(0)+'°',worst,1e-9);}

// Uniform rock on a grid. First-order solvers have an error that halves with the interval, also without anisotropy.
const error=(r,n,kind)=>{const nx=2*n+1,nz=n+1,h=1000/n,cost=new Float64Array(nx*nz).fill(h/2500),rock=r&&F.eikonalRock(...r),grid=r&&Array(nx*nz).fill(rock),t=kind==='sweep'?F.eikonalField(nx,nz,cost,n,grid):F.frontField(nx,nz,cost,n,kind==='graph',grid).t;let sum=0,all=0;for(let i=0;i<nx;i+=n/10)for(let j=n/5;j<nz;j+=n/10){const want=exact(r||[0,0,0],2500,(i-n)*h,j*h);sum+=(t[j*nx+i]-want)**2;all+=want**2;}return {rms:100*Math.sqrt(sum/all),t};};
const plain=error(null,40,'sweep').rms;console.log('Isotropic grid error '+plain.toFixed(2)+' %');
for(const r of rocks){
 const name='epsilon '+r[0]+', delta '+r[1]+', dip '+(r[2]*180/Math.PI).toFixed(0)+'°',a=error(r,40,'sweep'),b=error(r,80,'sweep'),m=error(r,40,'march'),g=error(r,40,'graph');
 look('Fast sweeping, 25 m grid, '+name,a.rms,plain*1.15);look('  12.5 m grid',b.rms,a.rms*.68);look('  Difference from fast marching, s',m.t.reduce((s,v,i)=>Math.max(s,Math.abs(v-a.t[i])),0),1e-7);look('  Shortest paths',g.rms,2.2);
}
// The anisotropic update reduces to the isotropic one.
{const nx=81,nz=61,cost=Float64Array.from({length:nx*nz},(_,i)=>.004*(1+.3*Math.sin(i*.13))),rock=F.eikonalRock(0,0,.3),all=Array(nx*nz).fill(rock);for(const run of [q=>F.eikonalField(nx,nz,cost,40,q),q=>F.frontField(nx,nz,cost,40,false,q).t,q=>F.frontField(nx,nz,cost,40,true,q).t]){const a=run(null),b=run(all);look('Zero epsilon and delta, largest difference in s',a.reduce((s,v,i)=>Math.max(s,Math.abs(v-b[i])),0),1e-8);}}
// Rough rock: both solvers still agree.
{const nx=71,nz=51,cost=Float64Array.from({length:nx*nz},(_,i)=>.004*(1+.3*Math.sin(i*.13))),list=rocks.map(r=>F.eikonalRock(...r)),mix=cost.map((_,i)=>0),grid=Array.from(mix,(_,i)=>(i>>3)%5?list[(i>>3)%5-1]:null),a=F.eikonalField(nx,nz,cost,30,grid),b=F.frontField(nx,nz,cost,30,false,grid).t;look('Rough rock, sweeping against marching in s',a.reduce((s,v,i)=>Math.max(s,Math.abs(v-b[i])),0),1e-7);}

// Reflections from flat and dipping beds in layers.
const layers=(list,dip,r)=>{const slope=Math.tan(dip),cuts=x=>{const out=[];let z=0;for(const l of list){z+=l.h;out.push(z+slope*(x-2000));}return out;},at=(col,z)=>{let k=0;while(k<list.length-1&&z>=col.bounds[k])k++;return z>=col.bounds.at(-1)?{v:4200,rho:2.5,rock:[0,0,0]}:list[k];};
 const c={nx:201,ny:1,dx:20,maxDepth:3000,layers:[],rayPad:1000,anisoMode:'TTI',modelMethod:r,rayCount:4,rayAngle:30,eikonalStep:20,eikonalShots:101},api=load((_,x)=>({x,water:0,bounds:cuts(x*20)}),(_,col,z)=>{const l=at(col.bounds?col:{bounds:cuts(col.x*20)},z);return [l.v,l.rho];},(_,col,z)=>at(col.bounds?col:{bounds:cuts(col.x*20)},z).rock,(_,col,z)=>phase(at(col.bounds?col:{bounds:cuts(col.x*20)},z).rock,0));
 const col={x:100,y:0,water:0,bounds:cuts(2000)},vertical=l=>l.v*phase(l.rock,0),events=list.map((l,k)=>{const n=list[k+1]||{v:4200,rho:2.5,rock:[0,0,0]},a=vertical(l)*l.rho,b=vertical(n)*n.rho;return [0,(b-a)/(a+b),col.bounds[k],vertical(l)];});
 return {c,api,events,col};};
// The least time over all crossing points of the straight pieces is the ray time.
const least=(list,pick,x)=>{const n=pick;let xs=Array.from({length:n},(_,i)=>x*(i+1)/(n+1));const total=q=>{let t=0,at=0;for(let k=n;k>=0;k--){const to=k?q[n-k]:x;t+=exact(list[k].rock,list[k].v,to-at,-list[k].h);at=to;}return t;};for(let step=200;step>1e-3;step*=.6)for(let j=0;j<6;j++)for(let i=0;i<n;i++)for(const s of [-step,step]){const q=[...xs];q[i]+=s;if(total(q)<total(xs))xs=q;}return total(xs);};
for(const [name,list] of [['VTI layers',[{v:2000,rho:2,h:600,rock:[.1,.05,0]},{v:2700,rho:2.2,h:700,rock:[.25,.1,0]}]],['TTI layers',[{v:2000,rho:2,h:600,rock:[.1,.05,.3]},{v:2700,rho:2.2,h:700,rock:[.25,.1,-.5]}]]]){
 const {c,api,events,col}=layers(list,0,'ray'),pairs=api.migratedRays(c,100,0,events,col,true).get(1300).pairs;assert.equal(pairs.length,4);let worst=0;
 for(const p of pairs){const want=least(list,1,p.source.at(-1)[0]-2000)+least(list,1,p.receiver.at(-1)[0]-2000);worst=Math.max(worst,Math.abs(p.time-want));}
 look(name+', ray times against least time, s',worst,2e-6);
 for(const kind of ['eikonal','fmm','dijkstra']){const q=layers(list,0,kind),got=q.api.migratedRays(q.c,100,0,q.events,q.col,true).get(1300).pairs;assert(got.length>=3,kind+' pairs '+got.length);let far=0;for(const p of got){const want=least(list,1,p.source.at(-1)[0]-2000)+least(list,1,p.receiver.at(-1)[0]-2000);far=Math.max(far,100*Math.abs(p.time/want-1));}look('  '+kind+' pairs, largest time difference in %',far,3);console.log('   coefficients '+got.map(p=>p.angle.toFixed(1)+'° '+p.rc.toFixed(3)).join(', ')+' / rays '+pairs.map(p=>p.angle.toFixed(1)+'° '+p.rc.toFixed(3)).join(', '));}
}
// The same layers as cells of an imported grid.
{const list=[{v:2000,rho:2,h:600,rock:[.1,.05,.3]},{v:2700,rho:2.2,h:700,rock:[.25,.1,-.5]}],{c,api,events,col}=layers(list,0,'ray'),nx=201,nz=150,dz=20,at=(j)=>j*dz<600?list[0]:j*dz<1300?list[1]:{v:4200,rho:2.5,rock:[0,0,0]},g={nx,ny:1,nz,dz,values:Float32Array.from({length:nx*nz},(_,k)=>at(k%nz).v),rhoValues:Float32Array.from({length:nx*nz},(_,k)=>at(k%nz).rho)},want=api.migratedRays(c,100,0,events,col).get(1300).pairs,got=api.migratedRays({...c,importGrid:g},100,0,events,null).get(1300);
 // The stand-in column carries the cuts at every x.
 assert.equal(got.pairs.length,4);let worst=0;got.pairs.forEach((p,i)=>{worst=Math.max(worst,Math.abs(p.time-want[i].time),Math.abs(p.rc-want[i].rc),Math.abs(p.gain-want[i].gain),Math.abs(p.offset-want[i].offset)/1e3);});look('Grid cells against layers',worst,1e-6);}
// Dipping reflector under VTI rock: the reflection point must be a point of least time for the pair.
for(const rock of [[.25,.05,0],[.2,.1,.6]]){const list=[{v:2500,rho:2.1,h:1200,rock}],dip=.3,{c,api,events,col}=layers(list,dip,'ray'),pairs=api.migratedRays(c,100,0,events,col,true).get(1200).pairs;assert(pairs.length>=3);let worst=0;for(const p of pairs){const s=p.source.at(-1)[0],r=p.receiver.at(-1)[0],time=x=>{const z=1200+Math.tan(dip)*(x-2000);return exact(rock,2500,s-x,-z)+exact(rock,2500,r-x,-z);};worst=Math.max(worst,Math.abs(p.time-time(2000)),1000*Math.abs(time(2001)-time(1999))/2);}look('Dipping bed, specular reflection point',worst,1e-3);}
console.log('Rays and grid travel times in VTI and TTI rock passed');

// 3D acoustic waves in VTI and TTI rock: exact elliptical solutions, turned media, edges, rough rock, slabs, zero offset, and the model builder.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFile} from 'node:child_process';
const only=process.argv[2],parts=['exact','turned','edges','rough','slabs','zero','rock'];
if(!only){const bad=[];let next=0;await Promise.all([0,1,2].map(async()=>{while(next<parts.length){const n=parts[next++];await new Promise(ok=>execFile(process.execPath,[process.argv[1],n],(e,out,err)=>{process.stdout.write(out);if(e){bad.push(n);console.log(err)}ok()}))}}));assert.deepEqual(bad,[]);console.log('Anisotropic 3D wave equation passed');process.exit(0)}
const read=n=>readFileSync(new URL('../src/'+n,import.meta.url),'utf8'),w=new Function(read('wave-kernel.js')+read('volume-kernel.js')+read('wave-model.js')+read('wave-volume.js')+read('wave-volume-elastic.js').split('const volumeElasticShader')[0]+';return {volumePlan,volumeSlab,volumeUpright,volumeElasticAverage}')();
const freq=12,ricker=t=>{const y=(Math.PI*freq*t)**2;return (1-2*y)*Math.exp(-y)},base={width:800,length:600,depth:600,dx:20,dy:20,freq,record:.5,sample:4};
const keys=['vp','rho','eps','delta','ax','ay'],model=(p,fn)=>{const m=Object.fromEntries(keys.slice(0,p.tilt?6:4).map(k=>[k,new Float32Array(p.nx*p.ny*p.nz)]));for(let i=0,q=0;i<p.nx;i++)for(let j=0;j<p.ny;j++)for(let k=0;k<p.nz;k++,q++){const r=fn(i*p.hx,j*p.hy,k*p.hz);keys.forEach((n,e)=>{if(m[n])m[n][q]=r[e]||0})}return m};
async function solve(p,m,o){
 const plane=p.ny*p.nz,ports=Array.from({length:p.slabs-1},()=>new MessageChannel()),all=new Float32Array(o.receivers.length*p.ns);
 const got=await Promise.all(Array.from({length:p.slabs},(_,s)=>{const clip=v=>Math.max(0,Math.min(p.nx-1,v)),a=clip(p.cuts[s]-p.edge-5),b=clip(p.cuts[s+1]-p.edge+4)+1;return w.volumeSlab(p,s,{first:a,...Object.fromEntries(Object.entries(m).map(([k,v])=>[k,v.subarray(a*plane,b*plane)]))},o,{left:ports[s-1]?.port2,right:ports[s]?.port1})}));
 for(const c of ports)c.port1.close();for(const {traces,ids} of got)ids.forEach((n,i)=>all.set(traces.subarray(i*p.ns,(i+1)*p.ns),n*p.ns));return all;
}
const check=(name,value,limit)=>{console.log(name.padEnd(64),(100*value).toFixed(3)+' % (limit '+Number((100*limit).toFixed(6))+' %)');assert(value<=limit,name)},misfit=(a,b)=>{let e=0,q=0;a.forEach((v,i)=>{e+=(v-b[i])**2;q+=b[i]**2});return Math.sqrt(e/q)};
if(only==='exact')for(const [name,e,dip,az,free] of [['isotropic',0,0,0,false],['elliptical, upright axis, free surface',.15,0,0,true],['isotropic, tilted scheme',0,.6,.5,false],['elliptical, axis at 34° towards 40°',.15,.6,.7,false],['elliptical, level axis',.15,Math.PI/2,.7,false]]){
 // Stretched along the axis, an elliptical medium is isotropic.
 const v=2000,p=w.volumePlan({...base,vmin:v,vmax:v*Math.sqrt(1+2*e),free,tilt:!!dip}),axis=[Math.sin(dip)*Math.cos(az),Math.sin(dip)*Math.sin(az),Math.cos(dip)],m=model(p,()=>[v,2,e,e,axis[0],axis[1]]),s=[.4,.5,.4].map((f,i)=>Math.round(f*[p.nx,p.ny,p.nz][i])),r=[[.8,.5],[.4,.8],[.7,.7],[.2,.6]].map(([x,y])=>[Math.round(x*p.nx),Math.round(y*p.ny)]),rz=Math.round(.65*p.nz),G=Math.sqrt(1+2*e);
 const got=await solve(p,m,{shot:{x:s[0],y:s[1],z:s[2]},receivers:r,receiverZ:rz}),wave=(q,t,z)=>{const d=[(q[0]-s[0])*p.hx,(q[1]-s[1])*p.hy,rz*p.hz-z],n=d[0]*axis[0]+d[1]*axis[1]+d[2]*axis[2],R=Math.sqrt((d[0]**2+d[1]**2+d[2]**2-n*n)/G**2+n*n);return ricker(t-R/v)/(4*Math.PI*R*G*G)};
 check('Uniform rock, '+name,misfit(got,r.flatMap(q=>Array.from({length:p.ns},(_,j)=>wave(q,j*.004,s[2]*p.hz)-(free?wave(q,j*.004,-s[2]*p.hz):0)))),.012);
}
if(only==='turned'){
 // A 3-4-5 turn of the axis takes nodes to nodes, so records of the tilted rock equal those of VTI rock at the turned places.
 const go=async(ax,spots)=>{const p=w.volumePlan({...base,width:700,length:420,depth:840,freq:11,record:.4,grid:{hx:14,hy:14,nz:61},vmin:2000,vmax:2000*Math.sqrt(1.4),free:false,tilt:!!ax});assert(Math.abs(p.hx-p.hz)<1e-6&&p.hx===p.hy);const s={x:15,y:11,z:30},m=model(p,()=>[2000,2,.2,.05,ax,0]),out=[];for(const [x,y,z] of spots)out.push(...await solve(p,m,{shot:s,receivers:[[s.x+x,s.y+y]],receiverZ:s.z+z}));return out};
 const flat=[[15,8,20],[25,8,0]],turn=([a,b,n])=>[.8*a+.6*n,b,-.6*a+.8*n].map(Math.round),[a,b]=await Promise.all([go(0,flat),go(.6,flat.map(turn))]);check('Epsilon 0.2, delta 0.05: axis turned by 37° against VTI',misfit(b,a),.025);
}
if(only==='edges')for(const [e,d,dip] of [[.2,.08,0],[.2,.08,.6]]){
 // Late times hold only edge returns and the false shear wave.
 const p=w.volumePlan({...base,width:700,length:500,depth:500,vmin:2000,vmax:2000*Math.sqrt(1+2*e),record:1.2,free:false,tilt:!!dip}),c=[p.nx>>1,p.ny>>1,p.nz>>1],a=await solve(p,model(p,()=>[2000,2,e,d,Math.sin(dip)*.9,Math.sin(dip)*.4]),{shot:{x:c[0],y:c[1],z:c[2]},receivers:[[c[0]+6,c[1]],[p.nx-5,p.ny-6]],receiverZ:c[2]});
 for(const i of [0,1]){const t=a.subarray(i*p.ns,(i+1)*p.ns).map(Math.abs);check('Late energy, '+(dip?'TTI':'VTI')+', '+['centre','corner'][i],Math.max(...t.subarray(130))/Math.max(...t),.01)}
}
if(only==='rough')for(const free of [true,false]){
 // Velocity, anisotropy and axis change at random from block to block. Energy still has to die out.
 const p=w.volumePlan({...base,width:500,length:400,depth:400,vmin:1500,vmax:4000*Math.sqrt(1.8),record:1.6,accuracy:'Fast',free,tilt:true}),cells=new Map();let seed=1;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
 const a=await solve(p,model(p,(x,y,z)=>{const k=[x/80|0,y/80|0,z/60|0].join();if(!cells.has(k)){const d=rnd()*.3-.1,t=Math.sin(rnd()*3-1.5),f=rnd()*6.3;cells.set(k,[1500+2500*rnd(),1.5+rnd(),Math.min(.4,d+rnd()*.3),d,t*Math.cos(f),t*Math.sin(f)])}return cells.get(k)}),{shot:{x:p.nx>>1,y:p.ny>>1,z:3},receivers:[[5,5],[12,8]],receiverZ:3}),most=(i,j)=>Math.max(...[0,1].flatMap(r=>[...a.subarray(r*p.ns+i,r*p.ns+j)].map(Math.abs)));
 check('Random rock, '+p.nt+' steps, late against early',most(300,p.ns)/most(0,150),.25);
}
if(only==='slabs')for(const tilt of [false,true]){
 const go=async threads=>{const p=w.volumePlan({...base,width:700,length:400,depth:400,vmin:1500,vmax:3600,record:.4,threads,tilt}),m=model(p,(x,y,z)=>z<100?[1500,1]:z<230+x/8?[2200,2.1,.2,.08,.4,.3]:[3000,2.4,.1,.05,.2,-.1]);return [p.slabs,await solve(p,m,{shot:{x:p.nx>>1,y:p.ny>>1,z:2},receivers:[[5,5],[20,10],[30,15]],receiverZ:2})]},[a,b]=await Promise.all([go(1),go(3)]);
 assert.equal(b[0],3);check('Three slabs against one, '+(tilt?'TTI':'VTI'),misfit(b[1],a[1]),1e-6);
}
if(only==='zero'){
 // Vertical times of a flat bed: the velocity along the axis in VTI, the upright velocity in TTI.
 for(const [ax,ay] of [[0,0],[.5,.3]]){const tilt=!!ax,p=w.volumePlan({...base,vmin:1000,vmax:1250*Math.sqrt(1.4),width:600,length:600,depth:600,freq:12,free:false,tilt}),K=Math.round(300/p.hz),rock={eps:[.2],delta:[.08],...(tilt?{ax:[ax],ay:[ay]}:{})},up=w.volumeUpright(rock,0),c=[p.nx>>1,p.ny>>1],a=await solve(p,model(p,(x,y,z)=>[z>=K*p.hz-1e-6?2500:2000,2,.2,.08,ax,ay]),{receivers:[c],receiverZ:0});
  const T=2*(K-.5)*p.hz/2000/up;let best=0,at=0;for(let j=1;j<Math.round((T+.09)*250);j++)if(a[j]>best){best=a[j];at=j}const [l,m,r]=[a[at-1],a[at],a[at+1]],t=.004*(at+.5*(l-r)/(l-2*m+r));check('Exploding reflectors, '+(tilt?'TTI':'VTI')+', time '+(1000*t).toFixed(1)+' ms',Math.abs(t/T-1),.006);check('  its strength',Math.abs(best*9-1),.05);}
}
if(only==='rock'){
 // Backus averages: equal layers stay the same, isotropic layers agree with the short form, and averaging in two stages changes nothing.
 const near=(a,b,t=1e-9)=>a.forEach((v,i)=>assert(Math.abs(v-b[i])<=t*Math.abs(b[0]),i+': '+v+' '+b[i])),A=w.volumeElasticAverage,x=[2400,1200,2200,.2,.08,.2],c33=2200*2400**2,c55=2200*1200**2;
 near(A([x]),[1.4*c33,Math.sqrt((c33-c55)*(1.16*c33-c55))-c55,c33,1.4*c55,c55,2200]);near(A([x,x,x]),A([x]));
 const iso=[[1500,0,1000],[2000,800,2000],[3000,1600,2400]],tiny=iso.map(r=>[...r,1e-14,0,0]);near(A(tiny),A(iso),1e-7);assert.throws(()=>A([[2400,1200,2200,-.6,.4,0]]),/not physical/);console.log('Elastic layer averages passed');
}

/* The solver of Born modeling: matched pair, times, polarity, the image against the input, anisotropy from the model, selection and inversion. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {solver,segy}=require('./born.js'),S=solver(fs.readFileSync(path.join(__dirname,'src/born-kernel.js'),'utf8').match(/'([^']+)'/)[1]);
const dot=(a,b)=>{let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s},match=(a,b)=>dot(a,b)/Math.sqrt(dot(a,a)*dot(b,b));
const nx=81,nz=401,dx=25,dz=4,N=nx*nz;
function line(tilt){
 const l={nx,nz,dx,dz};for(const k of ['values','vsValues','rhoValues','epsValues','deltaValues','dipValues'])l[k]=new Float32Array(N);
 for(let x=0;x<nx;x++)for(let z=0;z<nz;z++){const k=x*nz+z,y=z*dz,wet=y<300,d=y-(y>320?Math.tan(tilt)*(x-40)*dx:0);l.values[k]=wet?1500:2000;l.vsValues[k]=wet?0:900;l.rhoValues[k]=wet?1:d<800?2:d<1200?2.3:2.05;if(!wet){l.epsValues[k]=.2;l.deltaValues[k]=.08;l.dipValues[k]=tilt}}
 return l;
}
const base={mode:'ISO',rock:'Model',field:'Downgoing',nodes:1,spacing:300,offset:800,step:25,source:10,wave:'Ricker',f:14,dt:4,time:1.8,sweep:1,velocity:100,eps:.15,del:.05,dip:0,azi:0,balance:'On',region:'Full',method:'Adjoint',iterations:3};
(async()=>{
 const part=process.argv[2]||process.env.BORN_PART||'all',want=k=>part==='all'||part===k;
 for(const mode of ['ISO','VTI','TTI'])if(want(mode)){
  const o={...base,mode},tilt=mode==='TTI'?.2:0,g=S.grid(line(tilt),o),rows=S.run(g,o),r=rows[0],c=r.sx.indexOf(r.x),trace=r.data.slice(c*r.ns,(c+1)*r.ns);
  // The node sits on the nearest point of a 12 m grid. Seabed by the mirror node: 300 m up to the surface, 300 m down and 290 m up. The reflection of a hard bed is turned over by the sea surface.
  const at=(t,w=25)=>{let b=0,k=0;for(let i=Math.round((t-w)/4);i<=(t+w)/4;i++)if(Math.abs(trace[i])>Math.abs(b)){b=trace[i];k=i}return [b,4*k]};
  const bed=at(1e3*890/1500),deep=at(1e3*(890/1500+2*500/2000));assert(bed[0]<0&&Math.abs(bed[1]-587)<=12,'seabed at '+bed);assert(deep[0]<0&&Math.abs(deep[1]-1087)<=(tilt?28:16),'bed at '+deep);
  const shape=rows.map(r=>({...r,data:r.data.map((_,i)=>Math.sin(i*.119)+Math.cos(i*.17))})),a=dot(S.run(g,o,null,()=>{},true)[0].data,shape[0].data),b=dot(g.m,S.run(g,o,shape));
  assert(Math.abs(a-b)<(mode==='ISO'?2e-4:1e-2)*Math.abs(a),mode+' pair '+a+' '+b);
  const fit=await S.migrate(g,o,rows),seen=S.seen(g,o),near=a=>{const q=[];for(let x=Math.round(g.nx*.42);x<g.nx*.58;x++)for(let z=Math.round(600/g.h);z<1400/g.h;z++)q.push(a[x*g.nz+z]);return q},k=match(near(fit.image),near(seen));
  assert(k>.9,mode+' image '+k);assert.equal(fit.nodes.length,1);console.log(mode,'bed',bed[1],deep[1],'pair',(a/b).toFixed(5),'image',k.toFixed(3));
  const view=new DataView(segy(rows,o,g));assert.equal(view.getUint16(3216),4000);assert.equal(view.getFloat32(3840+4*200),r.data[200]);
 }
 if(want('rest')){
  // Anisotropy moves far offsets only, and comes from the model or from the fields.
  const l=line(0),o={...base,mode:'VTI',time:1.4},g=S.grid(l,o),far=o=>S.run(g,o)[0].data.slice(0,351);
  const own=far(o),same=far({...o,rock:'Typed',eps:.2,del:.08}),none=far({...o,rock:'Typed',eps:0,del:0}),iso=far({...o,mode:'ISO'});assert(match(own,same)>.98,'typed '+match(own,same));assert(match(none,iso)>.999);assert(match(own,iso)<.992,'anisotropy '+match(own,iso));
  assert.throws(()=>S.run(g,{...o,rock:'Typed',del:.3}));assert.throws(()=>S.run(g,{...o,f:60}));
  for(const wave of ['Ricker','Ormsby','Klauder','Image']){const {w,n}=S.wave({...o,wave},.001,g);assert.equal(w[n],1);assert(w.every(v=>Number.isFinite(v)&&Math.abs(v)<=1.0001))}
  // The selected event and the rest add up to the whole line, and the inversion stays inside the selection.
  const h=S.grid(l,base),box=[10,Math.round(700/h.h),h.nx-10,Math.round(900/h.h)],all=h.m;h.signature=all;h.bounds=box;h.m=all.map((v,k)=>{const z=k%h.nz,x=Math.floor(k/h.nz);return x>=box[0]&&x<=box[2]&&z>=box[1]&&z<=box[3]?v:0});
  const q={...base,nodes:2,event:'Subtract',region:'Selection',method:'LSRTM'},pair=await S.model(h,q),sum=pair.rows[0].data.map((v,k)=>v+pair.clean[0].data[k]-pair.full[0].data[k]);assert(Math.sqrt(dot(sum,sum)/dot(pair.full[0].data,pair.full[0].data))<1e-6);
  const fit=await S.migrate(h,q,pair.rows);assert.equal(fit.nodes.length,2);assert(fit.history.at(-1)<.7&&fit.history.every((v,i,a)=>!i||v<=a[i-1]+1e-6),'history '+fit.history);assert(fit.image.every((v,k)=>!v||k%h.nz>=box[1]&&k%h.nz<=box[3]));console.log('inversion',fit.history.map(v=>v.toFixed(3)).join(' '));
 }
 if(want('shelf')){
  // A seabed between 120 m and half a wave deep: what the shots leave at the surface must stay below the beds.
  const l=line(0);for(let x=0;x<nx;x++)for(let z=0;z<nz;z++){const k=x*nz+z,y=z*dz,wet=y<139;l.values[k]=wet?1500:2000;l.vsValues[k]=wet?0:900;l.rhoValues[k]=wet?1:y<600?2:y<1000?2.3:2.05}
  const o={...base,f:6.2,nodes:7,spacing:250,step:60,time:1.6},g=S.grid(l,o),fit=await S.migrate(g,o,S.run(g,o)),seen=S.seen(g,o),inner=a=>a.filter((_,k)=>{const x=Math.floor(k/g.nz);return x>g.nx*.3&&x<g.nx*.7}),k=match(inner(fit.image),inner(seen)),most=(a,z0,z1)=>{let p=0;a.forEach((v,i)=>{const z=i%g.nz*g.h,x=Math.floor(i/g.nz);if(z>=z0&&z<z1&&x>g.nx*.3&&x<g.nx*.7)p=Math.max(p,Math.abs(v))});return p},sky=most(fit.image,0,60)/most(fit.image,100,200);
  console.log('shallow water, image',k.toFixed(3),'above the seabed',sky.toFixed(3));assert(k>.8,'shallow water '+k);assert(sky<.5,'footprint '+sky);
 }
 console.log('Born modeling passed: '+part);
})().catch(e=>{console.error(e);process.exit(1)});

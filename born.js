// SeisModel Studio | 2-D Born modeling. All data stay in the browser.
(function(){
'use strict';
// kernel: src/born-kernel.js, compiled from src/born-kernel.c
function solver(kernel){
 const F=n=>new Float32Array(n), clamp=(v,h)=>Math.max(0,Math.min(h,v)), LIMIT=1.6e6, NEAR=120, FADE=150;
 const bytes=Uint8Array.from(atob(kernel),c=>c.charCodeAt(0));let code=null;
 // Highest frequency that matters, and the grid that carries it: 3.6 points in its shortest wave.
 const top=o=>(o.wave==='Ricker'?2.4:o.wave==='Klauder'?1:1.25)*o.f;
 function spacing(l,o){
  let slow=1e9;for(const v of l.values)if(v<slow)slow=v;
  return Math.max(1,slow)/(3.6*top(o));
 }
 // l: one line of the earth in cells of dx by dz, as columns. Vp, Vs, density and, if it has them, epsilon, delta and dip.
 function grid(l,o){
  const width=(l.nx-1)*l.dx, depth=(l.nz-1)*l.dz;
  if(!(width>=1&&depth>=1&&Number.isFinite(width+depth)))throw Error('Choose a line with lateral and vertical extent.');
  for(let i=0;i<l.values.length;i++)if(!(l.rhoValues[i]>0&&l.values[i]>=300&&l.values[i]<=12000))throw Error('Invalid Vp or density on this line.');
  const h=l.h||spacing(l,o),nx=Math.floor(width/h+1e-6)+1,nz=Math.floor(depth/h+1e-6)+1;
  if(Math.min(nx,nz)<8)throw Error('Choose a larger part of the earth or a higher frequency.');
  if(nx*nz>LIMIT)throw Error('The grid would hold '+(nx*nz/1e6).toFixed(1)+' million points, limit '+LIMIT/1e6+'. Reduce the frequency or the part of the line.');
  const m=F(nx*nz),v=F(m.length),bed=F(nx),sea=F(l.nx),R=F(l.values.length),Z=l.nz;
  for(let x=0;x<l.nx;x++){
   const a=x*Z;let j=0;while(j<Z-1&&l.vsValues[a+j]<1)j++;
   sea[x]=j===Z-1?0:j*l.dz;
   for(let z=1;z<Z;z++){const p=l.values[a+z-1]*l.rhoValues[a+z-1],q=l.values[a+z]*l.rhoValues[a+z];R[a+z]=(q-p)/(q+p)}
  }
  const name={e:'epsValues',d:'deltaValues',t:'dipValues'},has=!!l.epsValues,own=has?{e:F(m.length),d:F(m.length),t:F(m.length)}:{};
  for(let x=0;x<nx;x++){
   const u=Math.min(l.nx-1,x*h/l.dx),i=Math.min(l.nx-2,Math.floor(u)),f=u-i,n=f>.5?i+1:i;
   bed[x]=Math.round(((1-f)*sea[i]+f*sea[i+1])/h);
   // Each contrast keeps its depth and its strength. Two points share it.
   for(const [c,w] of [[i,1-f],[i+1,f]])for(let z=1;z<Z;z++){
    const r=w*R[c*Z+z];if(!r)continue;
    const d=z*l.dz/h,j=Math.floor(d),g=d-j;if(j<nz)m[x*nz+j]+=r*(1-g);if(j+1<nz)m[x*nz+j+1]+=r*g;
   }
   for(let z=0;z<nz;z++){
    const k=x*nz+z,d=Math.min(Z-1,Math.floor(z*h/l.dz+.5)),a=i*Z+d;
    v[k]=1/((1-f)/l.values[a]+f/l.values[a+Z]);
    for(const s in own)own[s][k]=l[name[s]][n*Z+d];
   }
  }
  // The waves travel through smooth rock: about 60 m, in slowness.
  const again=Math.max(1,Math.round(60/h));
  for(const a of [v,...Object.values(own)]){const s=a===v;if(s)for(let i=0;i<a.length;i++)a[i]=1/a[i];blur(a,nx,nz,again);if(s)for(let i=0;i<a.length;i++)a[i]=1/a[i]}
  return {nx,nz,h,m,v,bed,...(has?{eps:own.e,del:own.d,tilt:own.t}:{})};
 }
 function blur(a,nx,nz,r){
  const t=F(Math.max(nx,nz));
  for(let turn=0;turn<2;turn++)for(const [n,lines,s,g] of [[nx,nz,nz,1],[nz,nx,1,nz]])for(let c=0;c<lines;c++){
   let sum=0;const o=c*g;for(let i=-r;i<=r;i++)sum+=a[o+clamp(i,n-1)*s];
   for(let i=0;i<n;i++){t[i]=sum/(2*r+1);sum+=a[o+clamp(i+r+1,n-1)*s]-a[o+clamp(i-r,n-1)*s]}
   for(let i=0;i<n;i++)a[o+i*s]=t[i];
  }
 }
 // Zero-phase wavelet, one at its middle sample.
 function wave(o,dt,G){
  const f=o.f,T=o.wave==='Klauder'?o.sweep:o.wave==='Ricker'?1.5/f:3/f,n=Math.ceil(T/dt),w=F(2*n+1);
  const sinc=x=>x?Math.sin(Math.PI*x)/(Math.PI*x):1,r=(t,a,b)=>(b*b*sinc(b*t)**2-a*a*sinc(a*t)**2)/(b-a),band=t=>(r(t,f,1.25*f)-r(t,.15*f,.3*f))*Math.cos(Math.PI*t/(2*T))**2;
  let ac=null,step=0;
  if(o.wave==='Image'){
   const {m,v,nz,h}=G;ac=F(Math.min(nz,Math.ceil(600/h)));let speed=0;
   for(let i=0;i<m.length;i++){speed+=v[i];if(m[i])for(let j=0;j<ac.length&&i%nz+j<nz;j++)ac[j]+=m[i]*m[i+j]}
   step=2*h*m.length/speed;if(!ac[0])throw Error('The image holds no contrast.');
  }
  for(let i=-n;i<=n;i++){
   const t=i*dt,u=Math.PI*f*t;let s;
   if(ac){s=band(t);for(let j=1;j<ac.length;j++)s+=ac[j]/ac[0]*(1-j/ac.length)*((Math.abs(t-j*step)<T?band(t-j*step):0)+(Math.abs(t+j*step)<T?band(t+j*step):0))}
   else s=o.wave==='Ricker'?(1-2*u*u)*Math.exp(-u*u):o.wave==='Ormsby'?band(t):Math.cos(2*Math.PI*.6*f*t)*sinc(.8*f*t*(1-Math.abs(t)/T))*Math.max(0,1-Math.abs(t)/T);
   w[n+i]=s;
  }
  const peak=w[n];for(let i=0;i<w.length;i++)w[i]/=peak;
  return {w,n};
 }
 // Spectrum of a zero-phase wavelet without its lowest part, which would stay in anisotropic rock as a slow drift, and back with a real gain and a phase of turn·90°.
 const BINS=420,freqs=o=>{const high=1.6*top(o);const l=Array.from({length:BINS},(_,i)=>(i+.5)*high/BINS);l.mid=o.wave==='Ricker'?o.f:.5*o.f;return l};
 function spectrum({w,n},dt,fs){return fs.map(f=>{let s=w[n];for(let i=1;i<=n;i++)s+=2*w[n+i]*Math.cos(2*Math.PI*f*i*dt);return Math.max(0,s*dt)*(1-Math.exp(-((f/(.22*fs.mid))**4)))})}
 function signal(a,fs,dt,n,turn=0){
  const w=F(2*n+1),df=2*(fs[1]-fs[0]),p=turn*Math.PI/2;
  for(let i=-n;i<=n;i++){let s=0;for(let k=0;k<fs.length;k++)if(a[k])s+=a[k]*Math.cos(2*Math.PI*fs[k]*i*dt+p);w[n+i]=s*df*(i===0?1:Math.cos(Math.PI*i/(2*n+2))**2)}
  return {w,n};
 }
 // The source that gives the chosen wavelet, at zero phase and with the sign of the contrast, in a gather.
 // For imaging, the gathers and the source are brought to the square root of it, so that the image holds the wavelet once.
 const whole=(w,o)=>Math.max(...w)*.015;
 function source(o,dt,G,imaging){
  const fs=freqs(o),W=spectrum(wave(o,dt,G),dt,fs),q=imaging?shape(W,fs,o):null,n=Math.ceil((o.wave==='Klauder'?Math.max(o.sweep,5/fs.mid):5/fs.mid)/dt);
  return signal(W.map((v,k)=>v*(q?q[k]:1)/Math.sqrt(2*Math.PI*fs[k])),fs,dt,n,-.5);
 }
 function shape(W,fs,o){const e=whole(W,o),b=fs.map((f,k)=>Math.sqrt(W[k]*f**POWER)/(W[k]+e)),p=Math.max(...b);return b.map(v=>v/p)}
 const POWER=0;
 // Gathers as the imaging sees them.
 function prepare(g,o,rows){
  const dt=.001*o.dt,all=freqs(o),fs=Object.assign(all.filter(f=>f<.5/dt),{mid:all.mid}),W=spectrum(wave(o,Math.min(dt,.0005),sig(g)),Math.min(dt,.0005),fs),n=Math.ceil(.6/dt),{w}=signal(shape(W,fs,o),fs,dt,n);
  return rows.map(r=>{const out=F(r.data.length);for(let a=0;a<out.length;a+=r.ns)for(let t=0;t<r.ns;t++){const v=r.data[a+t];if(v)for(let j=Math.max(0,t-n);j<=Math.min(r.ns-1,t+n);j++)out[a+j]+=v*w[n+j-t]*dt}return {...r,data:out}});
 }
 const sig=g=>g.signature?{...g,m:g.signature}:g;
 function geometry(g,o){
  const {nx,h,bed}=g,rows=[];
  if(o.step<h*.99)throw Error('Shot spacing must be at least '+Math.ceil(h)+' m for this grid.');
  for(let j=0;j<o.nodes;j++){
   const x=Math.round((nx-1)/2+(j-(o.nodes-1)/2)*o.spacing/h);
   if(x<0||x>=nx||rows.some(r=>r.x===x))throw Error('Adjust node count or spacing to fit the line.');
   const sx=[];
   for(let k=-Math.floor(o.offset/o.step);k<=Math.floor(o.offset/o.step);k++){
    const s=Math.round(x+k*o.step/h);
    if(s>=0&&s<nx&&s!==sx.at(-1))sx.push(s);
   }
   if(sx.length<2)throw Error('Increase the maximum offset or reduce shot spacing.');
   rows.push({x,sx,z:o.field==='Surface'?0:bed[x]});
  }
  return rows;
 }
 // What one node needs: a window of the line with absorbing edges, the steps, and the rock on that window.
 function plan(g,o,row,imaging){
  const {nx,nz,h,v,bed}=g,hi=top(o);
  if(hi*o.dt>=400)throw Error('Reduce the output interval or F3.');
  let slow=1e9,fast=1500;for(const q of v){if(q<slow)slow=q;if(q>fast)fast=q}
  if(hi*h*2.2>slow)throw Error('F3 is too high for this grid. Reduce F3.');
  const iso=o.mode==='ISO',scale=imaging?o.velocity/100:1,from=o.rock==='Model';let most=0;
  if(!iso){
   if(from&&!g.eps)throw Error('This model brings no anisotropy. Type epsilon and delta instead.');
   if(from)for(let i=0;i<g.eps.length;i++)most=Math.max(most,g.eps[i],g.del[i]);
   else{if(o.del>o.eps||o.del<=-.5)throw Error('This solver requires −0.5 < δ ≤ ε.');most=o.eps}
  }
  const edge=36,pad=edge+8,mirror=o.field==='Downgoing',reach=Math.max(1200,.35*o.offset)/h;
  const x0=Math.max(0,Math.floor(Math.min(row.x,row.sx[0])-reach)),x1=Math.min(nx-1,Math.ceil(Math.max(row.x,row.sx.at(-1))+reach)),wide=x1-x0+1;
  let deep=0;for(let x=x0;x<=x1;x++)deep=Math.max(deep,bed[x]);
  const up=pad+(mirror?row.z+4:0),H=nz+up+pad,W=wide+2*pad,N=W*H;
  const stride=Math.max(1,Math.ceil(.001*o.dt*fast*scale*Math.sqrt(1+2*most)/(h*.5))),dt=.001*o.dt/stride,ns=Math.floor(o.time*1000/o.dt+1e-9)+1;
  const {w,n}=source(o,dt,sig(g),imaging),steps=n+(ns-1)*stride+1;
  return {g,o,row,iso,scale,from,edge,pad,mirror,x0,wide,up,H,W,N,stride,dt,ns,w,n,steps,cells:wide*nz,tilted:o.mode==='TTI'};
 }
 function memory(p,back){
  const fields=(p.iso?2:4),area=p.N*4,part=p.cells*4,fixed=area*(2*fields+2+(p.iso?0:p.tilted?5:2))+part*4+(p.tilted?128*p.H*4:0);
  return {fields,area,part,fixed};
 }
 // Rock, edges, source and receivers of a window, in arrays from A. The graphics card starts from the same numbers.
 function medium(p,A){
  const {g,o,N,H,W,x0,wide,up,pad,edge,row,scale,dt,iso,from}=p,{nz,h,v,bed}=g;
  const d=A(N),e=A(N),E=iso?null:A(N),G=iso?null:A(N),[ax,az,mx]=p.tilted?[A(N),A(N),A(N)]:[];
  const tip=p.tilted&&!from?Math.atan(Math.tan(o.dip*Math.PI/180)*Math.cos(o.azi*Math.PI/180)):0,ang=p.tilted?F(N):null;
  for(let x=0;x<W;x++)for(let z=0;z<H;z++){
   const k=x*H+z,i=x0+clamp(x-pad,wide-1),y=z-up,j=clamp(y,nz-1),q=i*nz+j,wet=y<bed[i],c=((y<0&&bed[i]?1500:v[q])*scale*dt/h)**2;
   const out=Math.max(0,pad-Math.min(x,W-1-x,z,H-1-z))/edge;
   d[k]=Math.exp(-.11*out*out*out*Math.min(1,36/edge));e[k]=c*d[k];
   if(iso)continue;
   // Water is isotropic. Below it ε approaches δ over 150 m, which keeps the node and the shots free of false shear waves.
   let a=wet?0:from?Math.max(g.eps[q],g.del[q]):o.eps,b=wet?0:from?g.del[q]:o.del;const s=Math.min(1,Math.max(0,(y-bed[i])*h/FADE));a=b+(a-b)*s*s*(3-2*s);
   E[k]=1+2*a;G[k]=Math.sqrt(1+2*b);if(ang)ang[k]=wet?0:(from?g.tilt[q]:tip)*(1-Math.min(1,out));
  }
  if(ang)for(let k=0;k<N;k++){const a=ang[k],b=k+H<N?ang[k+H]:a,c=k+1<N?ang[k+1]:a;ax[k]=(Math.cos(a)**2+Math.cos(b)**2)/2;az[k]=(Math.cos(a)**2+Math.cos(c)**2)/2;mx[k]=Math.sin(a)*Math.cos(a)}
  const at=pad*H+up,cell=(x,z)=>(x-x0+pad)*H+up+z;
  const src=cell(row.x,p.mirror?-row.z:row.z),deepest=Math.round(o.source/h);if(deepest>=nz)throw Error('Source lies below model.');const rec=row.sx.map(x=>cell(x,deepest)),sign=p.mirror?-1:1;
  // Contrasts close to the node or the shots are left out: there a contrast is not a reflector. So is the water, half a wave above its floor.
  // Vp turns the reflectivity into a scatterer: the longer the wave in the rock, the more of it one reflector returns.
  const guard=F(p.cells);for(let i=0;i<wide;i++)for(let j=0;j<nz;j++){const a=Math.hypot(i+x0-row.x,j-(p.mirror?-row.z:row.z))*h/NEAR,b=(j-deepest)*h/NEAR,f=s=>{s=clamp(s,1);return s*s*(3-2*s)};const sea=(j-bed[i+x0])*h*top(o)/1500+2.5;guard[i*nz+j]=f(a)*(o.field==='Surface'||bed[i+x0]*h<NEAR?f(b):1)*(bed[i+x0]?f(sea):1)*f((Math.min(i,wide-1-i)-4)/16)*(j>nz-5?0:1)*v[(i+x0)*nz+j]/1500}
  return {d,e,E,G,ax,az,mx,at,src,rec,sign,guard};
 }
 // The scatterers of a contrast, for both stresses.
 function scatterers(p,s,m){
  const {wide,H,iso}=p,{nz}=p.g,part=F(p.cells);for(let i=0;i<part.length;i++)part[i]=m[p.x0*nz+i]*s.guard[i];const M=curve(part,wide,nz),two=iso?[M]:[M,F(p.cells)];
  for(let i=0;i<wide;i++)for(let j=0;j<nz;j++){const k=s.at+i*H+j,o=i*nz+j,e=s.e[k]*M[o];if(iso)M[o]=e;else{two[0][o]=e*(s.E[k]+s.G[k])/2;two[1][o]=e*(s.G[k]+1)/2}}
  return two;
 }
 function setup(p,back){
  const {N,H,W,iso}=p,need=memory(p,back);
  // Keep the wave of the source in pieces and make it again from saved states on the way back.
  const room=Math.max(24*need.part,back?180e6:0),piece=back?Math.min(p.steps,Math.max(8,Math.floor(.6*room/need.part))):1,slots=back?Math.max(12,Math.floor(.4*room/(need.fields*need.area))):0;
  const start=65536,total=start+need.fixed+(back?piece*need.part+slots*need.fields*need.area:0)+16*(piece+slots*4)+4096,mem=new WebAssembly.Memory({initial:Math.ceil(total/65536)+1});
  code=code||new WebAssembly.Module(bytes);const K=new WebAssembly.Instance(code,{env:{memory:mem}}).exports;let next=start;
  const A=n=>{const a=new Float32Array(mem.buffer,next,n);next+=4*Math.ceil(n/4)*4;return a};
  const {d,e,E,G,ax,az,mx,at,src,rec,sign,guard}=medium(p,A),ring=p.tilted?A(128*H):null;
  const state=()=>({a:Array.from({length:need.fields},()=>A(N)),t:0});
  function step(s){const [p0,q0,u,r]=iso?[s.a[0],null,s.a[1]]:s.a,b=a=>a.byteOffset;
   if(iso){K.iso(W,H,b(p0),b(u),b(d),b(e));s.a=[u,p0]}
   else{if(p.tilted)K.tti(W,H,...[p0,q0,u,r,d,e,E,G,ax,az,mx,ring].map(b));else K.vti(W,H,...[p0,q0,u,r,d,e,E,G].map(b));s.a=[u,r,p0,q0]}}
  const P=s=>s.a[0].byteOffset,Q=s=>s.a[iso?0:1].byteOffset;
  // A pressure put into both stresses, with the stiffness of the rock.
  const put=(s,k,a)=>{s.a[0][k]+=a*(iso?1:(E[k]+G[k])/2);if(!iso)s.a[1][k]+=a*(G[k]+1)/2},get=(s,k)=>iso?s.a[0][k]:.5*(s.a[0][k]+s.a[1][k]);
  const light=s=>{const t=s.t++;step(s);if(t<p.w.length)put(s,src,sign*p.w[t])};
  return {K,A,d,e,E,G,state,step,P,Q,at,rec,put,get,light,guard,piece,slots,need};
 }
 // Saved states to spend on a stretch of so many pieces. What is left serves the stretches inside it.
 const share=(pieces,free)=>{for(let deep=1;deep<=free;deep++){const k=Math.floor(free/deep);if((k+1)**deep>=pieces)return Math.min(k,pieces-1)}throw Error('Reduce time or frequency: not enough memory.')};
 const curve=(a,nx,nz)=>{const c=[-205/72,8/5,-1/5,8/315,-1/560],b=F(a.length);
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const k=i*nz+j;let s=2*c[0]*a[k];for(let n=1;n<5;n++)s+=c[n]*((i>=n?a[k-n*nz]:0)+(i<nx-n?a[k+n*nz]:0)+(j>=n?a[k-n]:0)+(j<nz-n?a[k+n]:0));b[k]=.5*s}return b};
 // One node. The contrast scatters as a change of impedance: strong back, nothing ahead. That equals half the curvature of the
 // contrast times the field of the source, so image() below is the exact transpose of it.
 function shoot(g,o,row,m,notify,imaging){
  const p=plan(g,o,row,imaging),s=setup(p,false),{wide,H,ns,n,stride,steps}=p,{nz}=g,{K}=s,a=s.state(),b=s.state(),f=s.A(p.cells),data=F(ns*row.sx.length);
  const two=scatterers(p,s,m),dip=two.map(v=>{const a=s.A(p.cells);a.set(v);return a});
  for(let t=0;t<steps;t++){
   if(t>=n&&(t-n)%stride===0)for(let j=0;j<s.rec.length;j++)data[j*ns+(t-n)/stride]=s.get(b,s.rec[j]);
   if(t===steps-1)break;
   K.keep(wide,nz,H,s.at,s.P(a),s.Q(a),f.byteOffset);s.light(a);s.step(b);
   dip.forEach((q,c)=>K.scatter(wide,nz,H,s.at,f.byteOffset,q.byteOffset,b.a[c].byteOffset));
   if(t%40===0)notify(t/steps);
  }
  for(const x of data)if(!Number.isFinite(x))throw Error('Unstable wavefield. Lower anisotropy.');
  return {...row,data,ns};
 }
 // Image and light of one node on the whole line, from their sums over time.
 function picture(p,guard,S,L){
  const {g,wide}=p,{nz}=g;
  const near=curve(S,wide,nz),image=F(g.m.length),lit=F(g.m.length);for(let i=0;i<near.length;i++){image[p.x0*nz+i]=near[i]*guard[i];lit[p.x0*nz+i]=L[i]}
  for(const x of near)if(!Number.isFinite(x))throw Error('Unstable image.');
  return {image,lit};
 }
 function migrateNode(g,o,row,data,notify){
  const p=plan(g,o,row,true),s=setup(p,true),{wide,H,ns,n,stride,steps}=p,{nz}=g,{K}=s,a=s.state(),b=s.state(),S=s.A(p.cells),L=s.A(p.cells),shelf=Array.from({length:s.piece},()=>s.A(p.cells)),saved=Array.from({length:s.slots},()=>Array.from({length:s.need.fields},()=>s.A(p.N)));
  let done=0,all=3*steps;const tell=()=>{if(++done%40===0)notify(Math.min(.99,done/all))};
  const receive=t=>{if(t>=n&&(t-n)%stride===0)for(let j=0;j<s.rec.length;j++){const k=s.rec[j];s.put(b,k,s.e[k]*data[j*ns+(t-n)/stride])}};
  const keep=(i)=>({i,t:a.t,parts:a.a.map((q,c)=>(saved[i][c].set(q),saved[i][c]))}),load=c=>{a.a.forEach((q,i)=>q.set(c.parts[i]));a.t=c.t};
  // States from..to-1 in reverse, starting from the saved state c at "from".
  function back(c,to,free){
   const from=c.t;if(a.t!==from)load(c);
   if(to-from<=s.piece){
    for(let t=from;t<to;t++){K.keep(wide,nz,H,s.at,s.P(a),s.Q(a),shelf[t-from].byteOffset);s.light(a);tell()}
    for(let t=to-1;t>=from;t--){K.image(wide,nz,H,s.at,shelf[t-from].byteOffset,s.P(b),s.Q(b),S.byteOffset,L.byteOffset);s.step(b);receive(t);tell()}
    return;
   }
   // Divide what is left among the free places, in whole pieces.
   const pieces=Math.ceil((to-from)/s.piece),use=share(pieces,free.length),each=Math.ceil(pieces/(use+1))*s.piece,list=[c];
   for(let k=1;k<=use&&from+k*each<to;k++){while(a.t<from+k*each){s.light(a);tell()}list.push(keep(free[k-1]))}
   let end=to,rest=free.slice(list.length-1);while(list.length){const q=list.pop();back(q,end,rest);end=q.t;if(q.i!==c.i)rest=[...rest,q.i]}
  }
  receive(steps-1);const first=keep(0);back(first,steps-1,Array.from({length:s.slots-1},(_,i)=>i+1));
  return picture(p,s.guard,S,L);
 }
 // One node is one job, so that several workers can share the nodes.
 const job=(g,o,t,notify)=>t.back?migrateNode(g,o,t.row,t.row.data,notify):shoot(g,o,t.row,t.m||g.m,notify,t.imaging);
 // Each job in turn. The window gives a runner that uses several workers.
 const serial=async(g,o,jobs,notify)=>jobs.map((t,i)=>job(g,o,t,v=>notify((i+v)/jobs.length)));
 const run=(g,o,records,notify=()=>{},predict=false)=>{const rows=records||geometry(g,o),out=rows.map((row,i)=>job(g,o,{back:!!records,row,imaging:predict},v=>notify((i+v)/rows.length)));return records?out.reduce((s,r)=>(s.forEach((_,i)=>s[i]+=r.image[i]),s),F(g.m.length)):out};
 const dot=(x,y)=>{let r=0;for(let i=0;i<x.length;i++)r+=x[i]*y[i];return r},power=r=>r.reduce((s,t)=>s+dot(t.data,t.data),0);
 const sum=list=>{const a=F(list[0].length);for(const b of list)for(let i=0;i<a.length;i++)a[i]+=b[i];return a};
 // Migration, or CGLS on the discrete Born pair. Only the contrast varies, the source stays.
 async function migrate(g,o,data,notify=()=>{},runner=serial){
  const it=o.method==='LSRTM'?o.iterations:0;
  if(!Number.isInteger(it)||it<0||it>20)throw Error('Use 1 to 20 iterations.');
  if(!power(data))throw Error('No energy in these gathers. Increase trace length or change the selection.');
  const seen=prepare(g,o,data),energy=power(seen),turns=2*Math.max(.5,it);let k=0;
  const all=async(rows,back,m,label)=>{const at=k++,r=await runner(g,o,rows.map(row=>({back,row,m,imaging:true})),v=>notify((at+v)/turns,label));return r};
  const bounds=o.region==='Selection'?g.bounds:null,outside=i=>{const x=Math.floor(i/g.nz),z=i%g.nz;return bounds&&(x<bounds[0]||z<bounds[1]||x>bounds[2]||z>bounds[3])};
  const parts=await all(seen,true,null,it?'Migrating the gathers':'Migrating'),lit=sum(parts.map(p=>p.lit)),balance=o.balance!=='Off';
  // The light of the source grows weak with depth and beside the nodes. Migration divides by it, the inversion by its root on either side.
  const even=(l,power)=>{const w=F(l.length);let high=0;const s=l.slice();blur(s,g.nx,g.nz,Math.max(1,Math.round(150/g.h)));for(const v of s)if(v>high)high=v;for(let i=0;i<w.length;i++)w[i]=outside(i)?0:balance?(high/(s[i]+.002*high))**power:1;return w};
  const times=(a,w)=>a.map((v,i)=>v*w[i]),nodes=parts.map(p=>times(p.image,even(p.lit,1))),first=times(sum(parts.map(p=>p.image)),even(lit,1));
  if(!it)return {image:first,nodes};
  const w=even(lit,1),b=parts.map(p=>p.image),x=F(first.length);let gradient=sum(b),p=times(gradient,w),gamma=dot(gradient,p);const residual=seen.map(r=>({...r,data:r.data.slice()})),history=[1];
  for(let j=0;j<it&&gamma>0;j++){
   const name='Iteration '+(j+1)+' of '+it,q=await all(seen,false,p,name+', modeling');
   const size=power(q);if(!(size>0))break;
   const a=gamma/size;for(let i=0;i<x.length;i++)x[i]+=a*p[i];
   residual.forEach((r,n)=>{const d=r.data,e=q[n].data;for(let i=0;i<d.length;i++)d[i]-=a*e[i]});
   const misfit=Math.sqrt(power(residual)/energy);
   if(!Number.isFinite(misfit)||misfit>history.at(-1)+1e-4)throw Error('The inversion lost precision. Use fewer iterations.');
   history.push(misfit);if(j+1===it||misfit<1e-5)break;
   gradient=sum((await all(residual,true,null,name+', migrating what is left')).map(v=>v.image));
   const z=times(gradient,w),now=dot(gradient,z),beta=now/gamma;for(let i=0;i<x.length;i++)p[i]=z[i]+beta*p[i];gamma=now;
  }
  if(history.length===1)throw Error('No recoverable energy in this model.');
  return {image:x,first,nodes,residual,seen,history};
 }
 async function model(g,o,tick=()=>{},runner=serial){
  const rows=geometry(g,o),pair=g.bounds&&o.event==='Subtract',jobs=rows.map(row=>({row}));if(pair)jobs.push(...rows.map(row=>({row,m:g.signature})));
  const out=await runner(g,o,jobs,tick);if(!pair)return {rows:out};
  // Both runs share the source and Vp of the whole image.
  const near=out.slice(0,rows.length),full=out.slice(rows.length);return {rows:near,full,clean:full.map((r,j)=>({...r,data:r.data.map((v,k)=>v-near[j].data[k])}))};
 }
 // The contrasts as the chosen wavelet shows them, in depth, for comparison.
 function seen(g,o,m=g.m){
  const dt=.0005,{w,n}=wave(o,dt,sig(g)),out=F(m.length),{nz,h,v}=g;
  for(let k=0;k<m.length;k++)if(m[k]){const s=2*h/v[k]/dt,z=k%nz,r=Math.floor(n/s);for(let j=Math.max(-r,-z);j<=Math.min(r,nz-1-z);j++)out[k+j]+=m[k]*w[n+Math.round(j*s)]}
  return out;
 }
 return {share,medium,scatterers,picture,grid,run,geometry,wave,migrate,model,job,seen,plan,memory,spacing,top,prepare};
}
function segy(rows,o,g,residual=false,kind=""){
 const ns=rows[0].ns,len=240+4*ns,total=rows.reduce((n,r)=>n+r.sx.length,0);
 const buf=new ArrayBuffer(3600+len*total),view=new DataView(buf),u=new Uint8Array(buf);
 u.fill(32,0,3200);
 [(residual?'LSRTM RESIDUAL / ':'SEISMODEL STUDIO / ')+'2D ACOUSTIC BORN '+o.mode+' / '+o.field,
  'FIELD RECORD = NODE. OFFSET = SX - RX. LOCAL METRES. RELATIVE AMPLITUDE.',
  'X GRID '+g.h.toFixed(3)+' M. SOURCE WAVELET '+o.wave+' F3 '+o.f+' HZ',
  'Y IS ZERO IN LINE COORDINATES. ELEVATIONS POSITIVE UP.',kind].forEach((s,i)=>u.set(new TextEncoder().encode('C0'+(i+1)+' '+s),80*i));
 const h=(i,x)=>view.setUint16(i,x),w=(i,x)=>view.setInt32(i,Math.round(x));
 h(3216,o.dt*1000);h(3220,ns);h(3224,5);h(3254,1);h(3500,256);h(3502,1);
 let i=0;
 rows.forEach((r,n)=>r.sx.forEach((x,j)=>{
  const k=3600+i*len;++i;
  w(k,i);w(k+4,i);w(k+8,n+1);w(k+12,j+1);w(k+16,x+1);h(k+28,1);
  w(k+36,(x-r.x)*g.h);w(k+40,-r.z*g.h);w(k+48,Math.round(o.source/g.h)*g.h);
  w(k+64,r.z*g.h);h(k+68,1);h(k+70,1);w(k+72,(g.x0||0)+x*g.h);w(k+80,(g.x0||0)+r.x*g.h);h(k+88,1);
  h(k+114,ns);h(k+116,o.dt*1000);w(k+196,x+1);
  for(let t=0;t<ns;t++)view.setFloat32(k+240+t*4,r.data[j*ns+t]);
 }));
 return buf;
}
if(typeof window==='undefined')module.exports={solver,segy};
else window.studioBornEngine={solver,segy};
})();

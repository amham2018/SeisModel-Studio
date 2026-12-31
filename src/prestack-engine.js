// Local horizontally layered elastic primary modeling, SI travel geometry.
function pre46Medium(vp,vs,rho){if(![vp,vs,rho].every(Number.isFinite)||!(vp>0&&vs>0&&rho>0&&vp*vp>4*vs*vs/3))throw Error('Invalid elastic solid');return {vp,vs,rho};}
// Vertical slowness of qP or qSV in a VTI layer and its derivative, from the Christoffel equation.
function pre46Slowness(l,p,shear){
 const a=l.vp**2,b=l.vs**2,h=a*(1+2*l.eps),m2=2*l.delta*a*(a-b)+(a-b)**2,s=p*p;
 const A=a*b,B=(h*s-1)*a+(b*s-1)*b-m2*s,C=(h*s-1)*(b*s-1),D=B*B-4*A*C;if(D<0)return null;
 const Q=(-B+(shear?1:-1)*Math.sqrt(D))/(2*A);if(!(Q>1e-18))return null;
 const slope=2*A*Q+B,q=Math.sqrt(Q);if(!slope)return null;
 return {q,dq:-p*((h*a+b*b-m2)*Q+h*(b*s-1)+b*(h*s-1))/(slope*q)};
}
// Exact qP phase velocity at an angle from the vertical.
function pre46Phase(l,angle){angle+=l.dip||0;const s=Math.sin(angle)**2,f=1-(l.vs/l.vp)**2;return l.vp*Math.sqrt(1+l.eps*s-f/2+f/2*Math.sqrt(Math.max(0,(1+2*l.eps*s/f)**2-2*(l.eps-l.delta)*Math.sin(2*angle)**2/f)));}
// Tilted rock. Along the phase angle a from straight down, horizontal slowness grows as long as energy travels down, so each
// slowness between the two turning points has one wave. An upgoing wave is the downgoing wave of the opposite slowness.
const pre46Turns=new WeakMap();
function pre46Tilted(l){return !!l.dip&&!!(l.eps||l.delta);}
function pre46Turn(l,shear){
 let known=pre46Turns.get(l);if(!known)pre46Turns.set(l,known=[]);if(known[+shear])return known[+shear];
 const v=shear?l.vs:l.vp,k=l.vs/l.vp,fall=a=>{const [c,g]=rayShape(l.eps,l.delta,k,a+l.dip,shear);return c*Math.cos(a)-g*Math.sin(a);},ends=[-1,1].map(way=>{
  let lo=0,hi=0;while(fall(way*hi)>0&&hi<3){lo=hi;hi+=.02;}for(let i=0;i<50;i++){const m=(lo+hi)/2;if(fall(way*m)>0)lo=m;else hi=m;}
  return {a:way*lo,p:Math.sin(way*lo)/rayShape(l.eps,l.delta,k,way*lo+l.dip,shear)[0]/v};});
 return known[+shear]={lo:ends[0],hi:ends[1],v,k,a:0};
}
// Phase angle, vertical slowness, distance per metre of depth and vertical group velocity of the wave with slowness p.
function pre46Wave(l,p,shear){
 const t=pre46Turn(l,shear);if(!(p>t.lo.p&&p<t.hi.p))return null;
 let lo=t.lo.a,hi=t.hi.a,a=t.a;
 for(let i=0;i<80;i++){
  const [c,g]=rayShape(l.eps,l.delta,t.k,a+l.dip,shear),sin=Math.sin(a),cos=Math.cos(a),miss=sin/c-p*t.v,down=c*cos-g*sin,step=miss*c*c/down;
  if(Math.abs(miss)<1e-15||hi-lo<1e-15){t.a=a;return {a,q:cos/(c*t.v),x:(c*sin+g*cos)/down,fall:down*t.v};}
  if(miss>0)hi=a;else lo=a;const next=a-step;if(next===a){t.a=a;return {a,q:cos/(c*t.v),x:(c*sin+g*cos)/down,fall:down*t.v};}a=next>lo&&next<hi?next:(lo+hi)/2;
 }
 t.a=a;const [c,g]=rayShape(l.eps,l.delta,t.k,a+l.dip,shear),down=c*Math.cos(a)-g*Math.sin(a);return {a,q:Math.cos(a)/(c*t.v),x:(c*Math.sin(a)+g*Math.cos(a))/down,fall:down*t.v};
}
function pre46Ray(layers,p,mode){const tilted=layers.some(pre46Tilted);if(!Number.isFinite(p)||p<0&&!tilted||!['PP','PS'].includes(mode)||!layers.length)throw Error('Invalid ray');let t=0,offset=0;for(const l of layers){if(!l.fluid)pre46Medium(l.vp,l.vs,l.rho);else if(!Number.isFinite(l.vp)||l.vp<=0)throw Error('Invalid fluid velocity');if(!Number.isFinite(l.h)||l.h<=0)throw Error('Invalid thickness');if(pre46Tilted(l)){for(const [s,shear] of [[1,false],[-1,mode==='PS']]){const w=pre46Wave(l,s*p,shear);if(!w)return null;offset+=s*l.h*w.x;t+=l.h*(w.q+s*p*w.x);}continue;}if(l.eps||l.delta){for(const shear of [false,mode==='PS']){const k=pre46Slowness(l,p,shear);if(!k)return null;offset-=l.h*k.dq;t+=l.h*(k.q-p*k.dq);}continue;}for(const v of [l.vp,mode==='PP'||l.fluid?l.vp:l.vs]){const u=p*v;if(u>=1)return null;const q=Math.sqrt(1-u*u);t+=l.h/(v*q);offset+=l.h*u/q;}}return {t,offset};}
function pre46OffsetRay(layers,offset,mode){if(!Number.isFinite(offset)||offset<0)throw Error('Invalid offset');if(layers.some(pre46Tilted))return pre46TiltedOffset(layers,offset,mode);let lo=0,hi=(1-1e-10)/Math.max(...layers.map(l=>l.eps>0?l.vp*Math.sqrt(1+2*l.eps):l.vp));if(offset===0)return {...pre46Ray(layers,0,mode),p:0};if(pre46Ray(layers,hi,mode).offset<offset)return null;for(let i=0;i<56;i++){const p=(lo+hi)/2;if(pre46Ray(layers,p,mode).offset<offset)lo=p;else hi=p;}const p=(lo+hi)/2;return {...pre46Ray(layers,p,mode),p};}
// Offset grows with slowness. A converted wave in tilted rock needs some slowness even at zero offset, so both signs count.
function pre46TiltedOffset(layers,offset,mode){
 let least=-Infinity,most=Infinity;
 for(const l of layers){const out=l.vp*(l.eps>0?Math.sqrt(1+2*l.eps):1);if(!pre46Tilted(l)){least=Math.max(least,-1/out);most=Math.min(most,1/out);continue;}
  const d=pre46Turn(l,false),u=pre46Turn(l,mode==='PS');least=Math.max(least,d.lo.p,-u.hi.p);most=Math.min(most,d.hi.p,-u.lo.p);}
 const middle=(least+most)/2,half=(most-least)/2*(1-1e-10),at=u=>{const p=middle+half*Math.sin(u);return {p,ray:pre46Ray(layers,p,mode)};};
 let lo=-Math.PI/2,hi=Math.PI/2,a=at(lo).ray?.offset-offset,b=at(hi).ray?.offset-offset;if(!(a<=0&&b>=0))return null;
 let u=0,best=null,side=0;
 for(let i=0;i<100;i++){
  best=at(u);if(!best.ray)return null;const miss=best.ray.offset-offset;if(Math.abs(miss)<1e-7||hi-lo<1e-14)break;
  if(miss<0){lo=u;a=miss;if(side<0)b/=2;side=-1;}else{hi=u;b=miss;if(side>0)a/=2;side=1;}
  u=i%4===3?(lo+hi)/2:lo-a*(hi-lo)/(b-a);
 }
 return {...best.ray,p:best.p};
}
// Exact PP and PS coefficients of anisotropic rock at a level interface. PP is scaled to energy flux, so source and receiver
// can change places. PS is a ratio of displacements, as in isotropic rock. Null once a wave is beyond critical.
function pre46Anisotropic(a,b,p){
 const rock=m=>[m.vp,m.vs,m.rho,m.eps||0,m.delta||0,m.dip||0],[pp,lag,ps,lagS]=rayRockCoefficients(rock(a),rock(b),p);if(Math.hypot(lag,lagS)>1e-6||!pp&&!ps&&(a.vp!==b.vp||a.rho!==b.rho))return null;
 if(!a.vs)return {pp,ps:0};
 const fall=(shear,s)=>{if(pre46Tilted(a))return pre46Wave(a,s*p,shear)?.fall;const v=shear?a.vs:a.vp;if(!a.eps&&!a.delta)return v*Math.sqrt(1-(p*v)**2);const w=pre46Slowness(a,p,shear);return w&&1/(w.q-p*w.dq);};
 const ratio=fall(false,1)/fall(true,-1);return ratio>0?{pp,ps:ps*Math.sqrt(ratio)}:null;
}
function pre46Reflect(a,b,angle){for(const m of [a,b])if(m.vs!==0)pre46Medium(m.vp,m.vs,m.rho);if(!Number.isFinite(angle)||angle<0||angle>=90)throw Error('Invalid incidence angle');const q=elasticCoefficients(a.vp,a.vs,a.rho,b.vp,b.vs,b.rho,angle);if(q&&(a.eps||a.delta||b.eps||b.delta))q.pp+=anisoReflection([a.eps||0,a.delta||0],[b.eps||0,b.delta||0],angle);return q;}
function pre46Fit(points){if(points.length<2)throw Error('At least two valid angles required');let sx=0,sy=0,sxx=0,sxy=0;for(const p of points){if(!Number.isFinite(p.angle)||!Number.isFinite(p.pp))throw Error('Invalid AVA point');const x=Math.sin(p.angle*Math.PI/180)**2;sx+=x;sy+=p.pp;sxx+=x*x;sxy+=x*p.pp;}const n=points.length,den=n*sxx-sx*sx;if(den<=1e-14)throw Error('Distinct angles required');const gradient=(n*sxy-sx*sy)/den,intercept=(sy-gradient*sx)/n;let ss=0,err=0;for(const p of points){ss+=(p.pp-sy/n)**2;err+=(p.pp-intercept-gradient*Math.sin(p.angle*Math.PI/180)**2)**2;}return {intercept,gradient,rmse:Math.sqrt(err/n),r2:ss>1e-20?1-err/ss:null,n};}
function pre46Fluid(p){const {vp,vs,rho,phi,km,k1,r1,k2,r2,sat0,sat1}=p;pre46Medium(vp,vs,rho);if(![phi,km,k1,r1,k2,r2,sat0,sat1].every(Number.isFinite)||!(phi>0&&phi<1&&km>0&&k1>0&&k2>0&&r1>0&&r2>0&&sat0>=0&&sat0<=1&&sat1>=0&&sat1<=1))throw Error('Invalid fluid input');const mix=s=>({k:1/((1-s)/k1+s/k2),rho:(1-s)*r1+s*r2}),f0=mix(sat0),f1=mix(sat1);return labGassmann({vp,vs,rho,phi,km,k1:f0.k,r1:f0.rho,k2:f1.k,r2:f1.rho,sat:1});}
// Any earth model sampled down one column: the reflectors of the main section, with the rock between them.
function pre46Sampled(c,x,y,seabed,side=1){
 const grid=c.importGrid,col=grid?{x,y}:earthColumn(c,x,y),water=grid?0:col.water,layers=[],out=[];
 const rock=(z,from)=>{
  const [vp,rho]=earthMaterial(c,col,z),vs=grid&&!grid.vsValues&&Math.abs(vp-1500)<30?0:earthShear(c,col,z,vp);
  if(vs&&!(vp*vp>4*vs*vs/3))throw Error('S-wave velocity is too high for the P-wave velocity at '+Math.round(z)+' m.');
  const m={vp,vs,rho};if(anisotropic(c)&&vs){const v=anisoValues(c,col,z);[m.eps,m.delta]=v;if(v[2])m.dip=side*v[2];}
  return from===undefined?m:{...m,h:2*(z-from),...(vs?{}:{fluid:true})};
 };
 let last=0;
 if(water>0){layers.push({vp:1500,vs:0,rho:1.03,h:water,fluid:true});last=water;if(seabed)out.push({z:water,a:layers[0],b:rock(water+1e-6),layers:layers.slice()});}
 for(const [,,z] of materialEvents(c,x,y)){
  if(z<=last+1e-6)continue;
  const above=rock((last+z)/2,last);layers.push(above);out.push({z,a:above,b:rock(z+1e-7),layers:layers.slice()});last=z;
 }
 if(!out.length)throw Error('This column has no reflector.');
 return out;
}
// side is −1 when receivers lie towards smaller X, which mirrors the tilt.
function pre46Column(c,x,y,seabed=false,side=1){if(c.importGrid||(!c.regional&&c.water>0)||c.geoMode!=='seismic'||materialCells(c)||(c.customBodies||[]).length||c.geoHistory)return pre46Sampled(c,x,y,seabed,side);const col=earthColumn(c,x,y),layers=[],interfaces=[];let last=0,a=pre46Medium(2000,2000/(c.vpvs||1.8),2);
if(c.regional){
 const [vp,vs,rho]=c.regional.top;
 a=pre46Medium(vp,vs,rho);
 last=col.water;
 layers.push({vp:1500,h:last,fluid:true});
 if(seabed&&last>0)interfaces.push({z:last,a:{vp:1500,vs:0,rho:1.03},b:a,layers:layers.slice()});
 if(!col.bounds.length)throw Error('Regional prestack requires at least one included geological horizon.');
}else if(!layerGap(c)){const [,vp,rho,vs]=c.layers[0];a=pre46Medium(vp,vs||plainShear(c,vp),rho);}for(let i=0;i<c.layers.length;i++){const z=col.bounds[i],row=c.layers[i],b=pre46Medium(row[1],row[3]||plainShear(c,row[1]),row[2]);if(anisotropic(c)){const v=anisoValues(c,col,(z+last)/2);a.eps=v[0];a.delta=v[1];if(v[2])a.dip=side*v[2];const w=anisoValues(c,col,i+1<col.bounds.length?(z+col.bounds[i+1])/2:z+1);b.eps=w[0];b.delta=w[1];if(w[2])b.dip=side*w[2];}
 // Beds that pinch out leave one interface between the remaining beds.
 if(!layerGap(c)&&z<=last){if(interfaces.length)interfaces.at(-1).b=b;a=b;continue;}
 layers.push({...a,h:z-last});interfaces.push({z,a,b,layers:layers.slice()});last=z;a=b;}return interfaces;}
function pre46Gather(interfaces,options,wave,first=0,end=options.count){const {mode,axis,max,count,ns,dt,mute=90,flat=false}=options;if(!['PP','PS'].includes(mode)||!['angle','offset'].includes(axis)||!Number.isInteger(count)||count<2||count>221||!Number.isInteger(ns)||ns<2||ns>65535||!Number.isFinite(dt)||dt<=0||!Number.isFinite(max)||max<=0||(axis==='angle'&&max>=90))throw Error('Invalid gather sampling');const arr=new Float32Array((end-first)*ns),events=[],coordinates=Array.from({length:end-first},(_,i)=>max*(i+first)/(count-1));let unsupported=0,clipped=0;const half=waveHalf(wave),zero=flat?interfaces.map(e=>(mode==='PS'&&e.layers.some(pre46Tilted)&&pre46OffsetRay(e.layers,0,mode)||pre46Ray(e.layers,0,mode)).t):null;for(let i=first;i<end;i++)for(let j=0;j<interfaces.length;j++){const e=interfaces[j],v=coordinates[i-first];let ray,p,angle;if(axis==='angle'){angle=v;p=Math.sin(angle*Math.PI/180)/(e.a.eps||e.a.delta?pre46Phase(e.a,angle*Math.PI/180):e.a.vp);ray=pre46Ray(e.layers,p,mode);}else{ray=pre46OffsetRay(e.layers,v,mode);if(ray){p=ray.p;angle=pre46Tilted(e.a)?pre46Wave(e.a,p,false).a*180/Math.PI:(e.a.eps||e.a.delta?Math.atan2(p,pre46Slowness(e.a,p,false).q):Math.asin(p*e.a.vp))*180/Math.PI;}}const q=!ray?null:e.a.eps||e.a.delta||e.b.eps||e.b.delta?pre46Anisotropic(e.a,e.b,p):pre46Reflect(e.a,e.b,angle);if(!q){unsupported++;events.push({trace:i,interface:j+1,coordinate:v,angle:angle??null,offset:ray?.offset??null,time:ray?.t??null,pp:null,ps:null});continue;}const amplitude=mode==='PP'?q.pp:q.ps;events.push({trace:i,interface:j+1,coordinate:v,angle,offset:ray.offset,time:ray.t,pp:q.pp,ps:q.ps});if(axis==='offset'&&Math.abs(angle)>mute)continue;const t=zero?zero[j]:ray.t;if(t>(ns-1)*dt){clipped++;continue;}const start=Math.max(0,Math.ceil((t-half)/dt)),end=Math.min(ns-1,Math.floor((t+half)/dt));for(let k=start;k<=end;k++)arr[(i-first)*ns+k]+=amplitude*waveValue(wave,k*dt-t);}return {arr,events,coordinates,unsupported,clipped,options};}
// Everything a worker needs to compute gathers.
function pre46WorkerFunctions(){
 return 'const rayShapeOut=new Float64Array(5),pre46Turns=new WeakMap(),'+Object.entries({rayMul,rayAdd,rayTimes,rayOver}).map(([k,f])=>k+'='+f).join(',')+';\n'+[elasticSolve,elasticCoefficients,anisoReflection,pre46Medium,pre46Slowness,pre46Phase,pre46Tilted,pre46Turn,pre46Wave,pre46Ray,pre46OffsetRay,pre46TiltedOffset,pre46Anisotropic,pre46Reflect,
        rayShape,rayBent,rayStiffness,rayWave,rayWaves,raySolve,rayBorn,rayRockCoefficients,
        sinc,waveSourceActive,waveBubblePeriod,waveSource,waveSourceValidate,waveStandard,waveSamples,waveSpec,waveTable,waveClosed,qFFT,waveValue,waveHalf,pre46Gather].map(f=>f.toString()).join('\n');
}

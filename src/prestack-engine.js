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
function pre46Phase(l,angle){const s=Math.sin(angle)**2,f=1-(l.vs/l.vp)**2;return l.vp*Math.sqrt(1+l.eps*s-f/2+f/2*Math.sqrt(Math.max(0,(1+2*l.eps*s/f)**2-2*(l.eps-l.delta)*Math.sin(2*angle)**2/f)));}
function pre46Ray(layers,p,mode){if(!Number.isFinite(p)||p<0||!['PP','PS'].includes(mode)||!layers.length)throw Error('Invalid ray');let t=0,offset=0;for(const l of layers){if(!l.fluid)pre46Medium(l.vp,l.vs,l.rho);else if(!Number.isFinite(l.vp)||l.vp<=0)throw Error('Invalid fluid velocity');if(!Number.isFinite(l.h)||l.h<=0)throw Error('Invalid thickness');if(l.eps||l.delta){for(const shear of [false,mode==='PS']){const k=pre46Slowness(l,p,shear);if(!k)return null;offset-=l.h*k.dq;t+=l.h*(k.q-p*k.dq);}continue;}for(const v of [l.vp,mode==='PP'||l.fluid?l.vp:l.vs]){const u=p*v;if(u>=1)return null;const q=Math.sqrt(1-u*u);t+=l.h/(v*q);offset+=l.h*u/q;}}return {t,offset};}
function pre46OffsetRay(layers,offset,mode){if(!Number.isFinite(offset)||offset<0)throw Error('Invalid offset');let lo=0,hi=(1-1e-10)/Math.max(...layers.map(l=>l.eps>0?l.vp*Math.sqrt(1+2*l.eps):l.vp));if(offset===0)return {...pre46Ray(layers,0,mode),p:0};if(pre46Ray(layers,hi,mode).offset<offset)return null;for(let i=0;i<56;i++){const p=(lo+hi)/2;if(pre46Ray(layers,p,mode).offset<offset)lo=p;else hi=p;}const p=(lo+hi)/2;return {...pre46Ray(layers,p,mode),p};}
function pre46Reflect(a,b,angle){for(const m of [a,b])if(m.vs!==0)pre46Medium(m.vp,m.vs,m.rho);if(!Number.isFinite(angle)||angle<0||angle>=90)throw Error('Invalid incidence angle');const q=elasticCoefficients(a.vp,a.vs,a.rho,b.vp,b.vs,b.rho,angle);if(q&&(a.eps||a.delta||b.eps||b.delta))q.pp+=anisoReflection([a.eps||0,a.delta||0],[b.eps||0,b.delta||0],angle);return q;}
function pre46Fit(points){if(points.length<2)throw Error('At least two valid angles required');let sx=0,sy=0,sxx=0,sxy=0;for(const p of points){if(!Number.isFinite(p.angle)||!Number.isFinite(p.pp))throw Error('Invalid AVA point');const x=Math.sin(p.angle*Math.PI/180)**2;sx+=x;sy+=p.pp;sxx+=x*x;sxy+=x*p.pp;}const n=points.length,den=n*sxx-sx*sx;if(den<=1e-14)throw Error('Distinct angles required');const gradient=(n*sxy-sx*sy)/den,intercept=(sy-gradient*sx)/n;let ss=0,err=0;for(const p of points){ss+=(p.pp-sy/n)**2;err+=(p.pp-intercept-gradient*Math.sin(p.angle*Math.PI/180)**2)**2;}return {intercept,gradient,rmse:Math.sqrt(err/n),r2:ss>1e-20?1-err/ss:null,n};}
function pre46Fluid(p){const {vp,vs,rho,phi,km,k1,r1,k2,r2,sat0,sat1}=p;pre46Medium(vp,vs,rho);if(![phi,km,k1,r1,k2,r2,sat0,sat1].every(Number.isFinite)||!(phi>0&&phi<1&&km>0&&k1>0&&k2>0&&r1>0&&r2>0&&sat0>=0&&sat0<=1&&sat1>=0&&sat1<=1))throw Error('Invalid fluid input');const mix=s=>({k:1/((1-s)/k1+s/k2),rho:(1-s)*r1+s*r2}),f0=mix(sat0),f1=mix(sat1);return labGassmann({vp,vs,rho,phi,km,k1:f0.k,r1:f0.rho,k2:f1.k,r2:f1.rho,sat:1});}
// Any earth model sampled down one column: the reflectors of the main section, with the rock between them.
function pre46Sampled(c,x,y,seabed){
 const grid=c.importGrid,col=grid?{x,y}:earthColumn(c,x,y),water=grid?0:col.water,layers=[],out=[];
 const rock=(z,from)=>{
  const [vp,rho]=earthMaterial(c,col,z),vs=grid&&!grid.vsValues&&Math.abs(vp-1500)<30?0:earthShear(c,col,z,vp);
  if(vs&&!(vp*vp>4*vs*vs/3))throw Error('S-wave velocity is too high for the P-wave velocity at '+Math.round(z)+' m.');
  const m={vp,vs,rho};if(c.anisoMode==='VTI'&&vs)[m.eps,m.delta]=anisoValues(c,col,z);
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
function pre46Column(c,x,y,seabed=false){if(c.anisoMode==='TTI')throw Error('Prestack gathers support VTI. Choose VTI, or use the wave equation for TTI.');if(c.importGrid||(!c.regional&&c.water>0)||c.geoMode!=='seismic'||materialCells(c)||(c.customBodies||[]).length||c.geoHistory)return pre46Sampled(c,x,y,seabed);const col=earthColumn(c,x,y),layers=[],interfaces=[];let last=0,a=pre46Medium(2000,2000/(c.vpvs||1.8),2);
if(c.regional){
 const [vp,vs,rho]=c.regional.top;
 a=pre46Medium(vp,vs,rho);
 last=col.water;
 layers.push({vp:1500,h:last,fluid:true});
 if(seabed&&last>0)interfaces.push({z:last,a:{vp:1500,vs:0,rho:1.03},b:a,layers:layers.slice()});
 if(!col.bounds.length)throw Error('Regional prestack requires at least one included geological horizon.');
}else if(!layerGap(c)){const [,vp,rho,vs]=c.layers[0];a=pre46Medium(vp,vs||vp/(c.vpvs||1.8),rho);}for(let i=0;i<c.layers.length;i++){const z=col.bounds[i],row=c.layers[i],b=pre46Medium(row[1],row[3]||row[1]/(c.vpvs||1.8),row[2]);if(c.anisoMode==='VTI'){const v=anisoValues(c,col,(z+last)/2);a.eps=v[0];a.delta=v[1];const w=anisoValues(c,col,i+1<col.bounds.length?(z+col.bounds[i+1])/2:z+1);b.eps=w[0];b.delta=w[1];}
 // Beds that pinch out leave one interface between the remaining beds.
 if(!layerGap(c)&&z<=last){if(interfaces.length)interfaces.at(-1).b=b;a=b;continue;}
 layers.push({...a,h:z-last});interfaces.push({z,a,b,layers:layers.slice()});last=z;a=b;}return interfaces;}
function pre46Gather(interfaces,options,wave,first=0,end=options.count){const {mode,axis,max,count,ns,dt,mute=90,flat=false}=options;if(!['PP','PS'].includes(mode)||!['angle','offset'].includes(axis)||!Number.isInteger(count)||count<2||count>221||!Number.isInteger(ns)||ns<2||ns>65535||!Number.isFinite(dt)||dt<=0||!Number.isFinite(max)||max<=0||(axis==='angle'&&max>=90))throw Error('Invalid gather sampling');const arr=new Float32Array((end-first)*ns),events=[],coordinates=Array.from({length:end-first},(_,i)=>max*(i+first)/(count-1));let unsupported=0,clipped=0;const half=waveHalf(wave),zero=flat?interfaces.map(e=>pre46Ray(e.layers,0,mode).t):null;for(let i=first;i<end;i++)for(let j=0;j<interfaces.length;j++){const e=interfaces[j],v=coordinates[i-first];let ray,p,angle;if(axis==='angle'){angle=v;p=Math.sin(angle*Math.PI/180)/(e.a.eps||e.a.delta?pre46Phase(e.a,angle*Math.PI/180):e.a.vp);ray=pre46Ray(e.layers,p,mode);}else{ray=pre46OffsetRay(e.layers,v,mode);if(ray){p=ray.p;angle=(e.a.eps||e.a.delta?Math.atan2(p,pre46Slowness(e.a,p,false).q):Math.asin(p*e.a.vp))*180/Math.PI;}}const q=ray?pre46Reflect(e.a,e.b,angle):null;if(!q){unsupported++;events.push({trace:i,interface:j+1,coordinate:v,angle:angle??null,offset:ray?.offset??null,time:ray?.t??null,pp:null,ps:null});continue;}const amplitude=mode==='PP'?q.pp:q.ps;events.push({trace:i,interface:j+1,coordinate:v,angle,offset:ray.offset,time:ray.t,pp:q.pp,ps:q.ps});if(axis==='offset'&&angle>mute)continue;const t=zero?zero[j]:ray.t;if(t>(ns-1)*dt){clipped++;continue;}const start=Math.max(0,Math.ceil((t-half)/dt)),end=Math.min(ns-1,Math.floor((t+half)/dt));for(let k=start;k<=end;k++)arr[(i-first)*ns+k]+=amplitude*waveValue(wave,k*dt-t);}return {arr,events,coordinates,unsupported,clipped,options};}

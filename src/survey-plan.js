/* A survey for one target: what frequency, offsets, spacing, aperture and time it takes, from the rocks above it.
   g is one line {nx, nz, dx, dz, vp, rho, rock}, as in well-plan.js. */
const surveyPlan=(()=>{
'use strict';
const {abs,sin,cos,tan,asin,atan2,hypot,sqrt,max,min,round,floor,ceil,PI}=Math,rad=PI/180,need=(ok,t)=>{if(!ok)throw Error(t)};
// The rock straight above the target, in steps of the grid
function column(g,x,z){const i=max(0,min(g.nx-1,round(x/g.dx))),n=max(1,min(g.nz,round(z/g.dz))),v=new Float64Array(n);let sea=0;for(let j=0;j<n;j++){v[j]=g.vp[i*g.nz+j];if(g.rock[i*g.nz+j]===0)sea=j+1}let t=0,s=0;for(const q of v){t+=g.dz/q;s+=g.dz*q}return {v,dz:g.dz,sea:sea*g.dz,t0:2*t,mean:n*g.dz/t,rms:sqrt(s/t),at:g.vp[i*g.nz+min(g.nz-1,n-1)],i}}
/* A ray that meets a flat bed at the target with an angle: half the offset, its time and its points from the target up */
function ray(c,angle){const p=sin(angle*rad)/c.v.at(-1);let x=0,t=0;const way=[[0,c.v.length*c.dz]];for(let j=c.v.length-1;j>=0;j--){const s=p*c.v[j];if(s>=.9999)return null;const q=sqrt(1-s*s);x+=c.dz*s/q;t+=c.dz/(c.v[j]*q);way.push([x,j*c.dz])}return {half:x,time:2*t,way}}
// A faster bed above the target turns wide angles away. This is the widest that still arrives, up to what is asked.
function widest(c,most){if(ray(c,most))return most;let a=0,b=most;for(let k=0;k<30;k++){const m=(a+b)/2;if(ray(c,m))a=m;else b=m}return max(.5,.97*a)}
// Largest angle at the target that an offset gives
function angleOf(c,offset){let a=0,b=89;for(let k=0;k<50;k++){const m=(a+b)/2,r=ray(c,m);if(r&&r.half*2<=offset)a=m;else b=m}return a}
/* Steepest beds around the target, from the change of impedance. Smoothing first keeps the steps of the grid from looking flat. */
function steepest(g,x,z,reach=1200){
 const I=max(2,round(reach/g.dx)),J=max(4,round(min(reach,500)/g.dz)),ci=round(x/g.dx),cj=round(z/g.dz),s=max(30,1.5*g.dx,1.5*g.dz),pad=ceil(3*s/min(g.dx,g.dz))+2,i0=max(0,ci-I-pad),i1=min(g.nx-1,ci+I+pad),j0=max(0,cj-J-pad),j1=min(g.nz-1,cj+J+pad),w=i1-i0+1,h=j1-j0+1;
 let a=new Float64Array(w*h);for(let i=0;i<w;i++)for(let j=0;j<h;j++){const k=(i+i0)*g.nz+j+j0;a[i*h+j]=Math.log(g.vp[k]*g.rho[k])}
 const smooth=(a,n,step,lines,jump,d)=>{const r=ceil(2.5*s/d),q=Array.from({length:2*r+1},(_,k)=>Math.exp(-.5*((k-r)*d/s)**2)),o=new Float64Array(a.length);for(let l=0;l<lines;l++)for(let k=0;k<n;k++){let t=0,m=0;for(let u=-r;u<=r;u++)if(k+u>=0&&k+u<n){t+=q[u+r]*a[l*jump+(k+u)*step];m+=q[u+r]}o[l*jump+k*step]=t/m}return o};
 a=smooth(smooth(a,h,1,w,h,g.dz),w,h,h,1,g.dx);const ti=max(2,round(60/g.dx)),tj=max(2,round(60/g.dz)),list=[];
 for(let i=ti+1;i<w-ti-1;i+=ti)for(let j=tj+1;j<h-tj-1;j+=tj){if(abs(i+i0-ci)>I||abs(j+j0-cj)>J)continue;let xx=0,zz=0,xz=0;for(let u=-ti;u<=ti;u++)for(let v=-tj;v<=tj;v++){const k=(i+u)*h+j+v;if(g.rock[(i+u+i0)*g.nz+j+v+j0]===0)continue;const gx=(a[k+h]-a[k-h])/(2*g.dx),gz=(a[k+1]-a[k-1])/(2*g.dz);xx+=gx*gx;zz+=gz*gz;xz+=gx*gz}const e=xx+zz;if(e>1e-11&&hypot(zz-xx,2*xz)/e>.6)list.push([min(85,abs(.5*atan2(2*xz,zz-xx))/rad),e])}
 if(!list.length)return 0;list.sort((a,b)=>a[0]-b[0]);const all=list.reduce((s,q)=>s+q[1],0);let t=0;for(const q of list){t+=q[1];if(t>=.95*all)return q[0]}return list.at(-1)[0];
}
const nice=(v,l=[1,1.25,1.5,2,2.5,3,4,5,6.25,7.5,10])=>{const e=10**floor(Math.log10(v)),k=l.filter(q=>q*e<=v*1.0001).at(-1)||1;return +(k*e).toPrecision(4)};
/* o: {x, z, thin: thinnest bed to separate, angle: largest at the target, dip: steepest bed or null, width of the target, q, fold, marine} */
function design(g,o){
 need(o.z>0&&o.z<g.nz*g.dz,'The model is '+round(g.nz*g.dz)+' m deep.');const c=column(g,o.x,o.z);need(o.z>c.sea,'The target lies in the water.');const dip=o.dip??steepest(g,o.x,o.z),v=c.at,wanted=v/(4*o.thin);
 // Rock takes the high frequencies: what is 40 dB weaker than the low ones is lost in noise. Water does not count.
 const dry=c.t0-2*c.sea/1500,limit=40/8.686*o.q/(PI*max(.05,dry)),peak=min(wanted,limit/2.2),top=min(2.2*peak,limit),angle=widest(c,o.angle),far=ray(c,angle);
 const offset=2*far.half,bin=v/(4*top*max(sin(dip*rad),sin(30*rad))),fresnel=v/2*sqrt(c.t0/peak),aperture=max(o.z*tan(min(dip,60)*rad),fresnel,.5*o.z*tan(30*rad)),group=nice(min(2*bin,50)),shot=nice(max(group,offset/(2*o.fold))),record=sqrt((c.t0/2)**2+((aperture+offset/2)/c.rms)**2)+sqrt((c.t0/2)**2+(max(0,aperture-offset/2)/c.rms)**2),sample=[4,2,1,.5,.25].find(d=>d/1000<=1/(4*top))||.25;
 return {c,o:{...o,angle},asked:o.angle,dip,v,wanted,limit,peak,top,tuned:v/(4*peak),far,offset,bin,fresnel,lateral:v/(2*peak),aperture,group,shot,fold:offset/(2*shot),channels:ceil(offset/group)+1,record:ceil(10*(record+.3))/10,sample,from:o.x-o.width/2-aperture,to:o.x+o.width/2+aperture,ghost:c.sea>20?.8*1500/(2*top):null,lost:wanted>limit/2.2};
}
return {column,ray,angleOf,steepest,design,nice};
})();
if(typeof module!=='undefined')module.exports=surveyPlan;

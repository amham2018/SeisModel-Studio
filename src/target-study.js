/* One target, all questions: is it seen, how thick, which fluid, which survey. g is a line as in well-plan.js. */
const targetStudy=((words,E,Q)=>{
const R=E.rocks,{abs,max,min,round,ceil,sqrt}=Math,PAY=/Oil|Gas|CO2/;
/* The bed at a point, in fine steps, with the same column where the bed holds other rock: what lies above it, or its sand with water. */
function bed(g,x,z){
 const i=max(0,min(g.nx-1,round(x/g.dx))),j=max(0,min(g.nz-1,Math.floor(z/g.dz))),at=i*g.nz,rock=g.rock[at+j];if(!rock)throw Error('This point lies in the water.');let a=j,b=j+1;while(a>0&&g.rock[at+a-1]===rock)a--;while(b<g.nz&&g.rock[at+b]===rock)b++;if(a<1)throw Error('Nothing lies above this bed.');
 const fine=max(1,min(ceil(g.dz/.5),Math.floor(24000/g.nz)||1)),N=g.nz*fine,dz=g.dz/fine,f=k=>{const o=new g[k].constructor(N);for(let n=0;n<N;n++)o[n]=g[k][at+Math.floor(n/fine)];return o},now={vp:f('vp'),vs:f('vs'),rho:f('rho'),rocks:f('rock')},from=a*fine,to=b*fine,copy=()=>({vp:now.vp.slice(),vs:now.vs.slice(),rho:now.rho.slice(),rocks:now.rocks.slice()}),mean=(k,p,q)=>{let s=0,n=0;for(let m=max(0,p);m<min(N,q);m++)if(now.rocks[m]){s+=now[k][m];n++}return n?s/n:now[k][from]},band=ceil(Math.min(30,.5*(to-from)*dz+5)/dz),over={},body={};
 for(const k of ['vp','vs','rho']){over[k]=mean(k,from-band,from);body[k]=mean(k,from,min(to,from+band))}const without=copy();for(let m=from;m<to;m++){without.vp[m]=over.vp;without.vs[m]=over.vs;without.rho[m]=over.rho;without.rocks[m]=now.rocks[from-1]}
 let wet=null;if(PAY.test(R[rock])){const line={nx:1,ny:1,nz:N,dx:g.dx,dy:g.dx,dz,values:now.vp.slice(),vsValues:now.vs.slice(),rhoValues:now.rho.slice(),rocks:now.rocks.slice()};words.put(line,{do:'swap',from:R[rock],to:'Sand'},0);wet=copy();for(let m=from;m<to;m++){wet.vp[m]=line.values[m];wet.vs[m]=line.vsValues[m];wet.rho[m]=line.rhoValues[m];wet.rocks[m]=line.rocks[m]}}
 const water={};if(wet)for(const k of ['vp','vs','rho']){let s=0,n=0;for(let m=from;m<min(to,from+band);m++){s+=wet[k][m];n++}water[k]=s/n}
 return {x:i*g.dx,z,i,rock,name:R[rock],top:from*dz,base:to*dz,thick:(to-from)*dz,dz,from,to,now,without,wet,over,body,water:wet?water:null};
}
const as=(b,before,after)=>({x:b.x,dz:b.dz,before,after,from:b.from,to:b.to,top:b.top,thick:b.thick,vp:after.vp[(b.from+b.to)>>1]});
// Intercept and gradient by least squares up to 30°, and the class of the sand
function slope(list){let n=0,x=0,y=0,xx=0,xy=0;for(const [a,r] of list)if(a<=30&&Number.isFinite(r)){const s=Math.sin(a*Math.PI/180)**2;n++;x+=s;y+=r;xx+=s*s;xy+=s*r}const B=(n*xy-x*y)/(n*xx-x*x);return {A:(y-B*x)/n,B}}
const sort=({A,B})=>B>0?A<0?'IV':'':A>.02?'I':A>=-.02?'II':'III';
function study(g,x,z,{hz=25,noise=0,most=40,reflect}={}){
 const b=bed(g,x,z),c=as(b,b.without,b.now),now=Q.weigh(c,hz,noise),list=[8,12,18,25,35,50,70,100].map(f=>Q.weigh(c,f,noise)),first=list.find(w=>w.seen)||null,angles=Array.from({length:round(most)+1},(_,a)=>a),curve=q=>angles.map(a=>[a,reflect(b.over,q,a)]),oil=curve(b.body),water=b.water&&curve(b.water),fit=slope(oil),wetFit=water&&slope(water);
 let fluid=null;if(b.wet){const w=Q.weigh(as(b,b.wet,b.now),hz,noise),far=water.at(-1)[1],near=abs(oil[0][1]-water[0][1]),out=abs(oil.at(-1)[1]-far);fluid={now:w,change:w.change/max(1e-9,now.around),near,far:out,ratio:abs(oil[0][1])/max(1e-4,abs(water[0][1]))}}
 return {b,c,hz,noise,now,list,first,apart:c.vp/4/c.thick,oil,water,fit,wetFit,kind:b.wet?sort(fit):'',fluid};
}
return {bed,study,slope,sort};
});
if(typeof module!=='undefined')module.exports=targetStudy;

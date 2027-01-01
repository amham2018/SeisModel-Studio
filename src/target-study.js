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
/* Every body of oil, gas or CO2 in a grid {nx, ny, nz, dx, dy, dz, rocks, rhoValues}, largest first. A line counts as one metre wide. */
function find(g,least=6){
 const {nx,ny,nz}=g,N=nx*ny*nz,pay=new Uint8Array(R.length),seen=new Uint8Array(N),out=[],col=nz,line=nx*nz;R.forEach((n,i)=>{if(PAY.test(n)&&!/cloud|Hydrate/i.test(n))pay[i]=1});let stack=new Int32Array(1024);
 for(let s=0;s<N;s++){
  const rock=g.rocks[s];if(!pay[rock]||seen[s])continue;let top=0;stack[top++]=s;seen[s]=1;const b={rock,name:R[rock],cells:0,rho:0,z0:nz,z1:0,x0:nx,x1:0,y0:ny,y1:0,columns:new Map()};
  while(top){const k=stack[--top],y=Math.floor(k/line),x=Math.floor((k-y*line)/nz),z=k%nz;b.cells++;b.rho+=g.rhoValues[k];if(z<b.z0)b.z0=z;if(z>b.z1)b.z1=z;if(x<b.x0)b.x0=x;if(x>b.x1)b.x1=x;if(y<b.y0)b.y0=y;if(y>b.y1)b.y1=y;const c=y*nx+x,q=b.columns.get(c);if(q){q[0]++;q[1]+=z}else b.columns.set(c,[1,z]);
   if(top+6>stack.length){const t=new Int32Array(stack.length*2);t.set(stack);stack=t}
   const go=m=>{if(!seen[m]&&g.rocks[m]===rock){seen[m]=1;stack[top++]=m}};if(z)go(k-1);if(z<nz-1)go(k+1);if(x)go(k-col);if(x<nx-1)go(k+col);if(y)go(k-line);if(y<ny-1)go(k+line)}
  if(b.cells<least)continue;
  // The place to look at: nearest to the middle among the columns that are as thick as the thickest
  let most=0,mx=0,my=0;for(const [c,[n]] of b.columns){most=max(most,n);mx+=c%nx;my+=Math.floor(c/nx)}mx/=b.columns.size;my/=b.columns.size;let best=null,far=1/0;for(const [c,[n,z]] of b.columns)if(n>=.9*most){const d=(c%nx-mx)**2+(Math.floor(c/nx)-my)**2;if(d<far){far=d;best=[c%nx,Math.floor(c/nx),z/n]}}
  const rho=b.rho/b.cells,gas=/Gas|CO2/.test(b.name),phi=max(.04,min(.36,(2.65-rho)/(2.65-(gas?.35:.87)))),wide=ny>1?g.dy:1,rockVolume=b.cells*g.dx*wide*g.dz;
  out.push({rock,name:b.name,cells:b.cells,x:best[0]*g.dx,row:best[1],z:(best[2]+.5)*g.dz,thick:most*g.dz,top:b.z0*g.dz,base:(b.z1+1)*g.dz,long:(b.x1-b.x0+1)*g.dx,area:b.columns.size*g.dx*wide,volume:rockVolume,phi,hold:.72*phi*rockVolume,columns:[...b.columns.keys()]});
 }
 return out.sort((a,b)=>b.volume-a.volume);
}
/* How sure the answer is: speeds, densities and thickness of bed and cover are wrong by a few percent, noise by a quarter. */
function chance(g,x,z,{hz=25,noise=0,count=60,seed=1,wrong=.03,random,reflect=null}={}){
 const b=bed(g,x,z),r=random(seed),N=b.now.vp.length,n=()=>Math.sqrt(-2*Math.log(1-r()))*Math.cos(2*Math.PI*r());let shown=0,hint=0,apart=0;const sets=[[],[]],off=s=>1+s*n();
 for(let q=0;q<count;q++){
  const long=max(2,round((b.to-b.from)*Math.exp(.2*n()))),to=min(N-2,b.from+long),now={vp:b.now.vp.slice(),rho:b.now.rho.slice(),rocks:b.now.rocks},a=1+wrong*n(),d=1+.4*wrong*n(),f=max(0,noise*(1+.25*n())),mid=(b.from+b.to)>>1,host={vp:b.over.vp*(1+wrong*n()),rho:b.over.rho*(1+.4*wrong*n())},fill=(o,vp,rho)=>{for(let m=b.from;m<to;m++){o.vp[m]=vp;o.rho[m]=rho}},without={vp:now.vp.slice(),rho:now.rho.slice(),rocks:now.rocks},vp=b.body.vp*a,rho=b.body.rho*d;
  for(let m=to;m<b.to;m++){for(const o of [now,without]){o.vp[m]=host.vp;o.rho[m]=host.rho}}fill(now,vp,rho);fill(without,host.vp,host.rho);const c={x:b.x,dz:b.dz,before:without,after:now,from:b.from,to,top:b.top,thick:(to-b.from)*b.dz,vp},w=Q.weigh(c,hz,f);if(w.seen)shown++;else if(w.hint)hint++;if(w.apart)apart++;
  // The fluid: what the top would show with oil and with water, each with its own errors
  if(b.water&&reflect){const k=w.b.length?round((w.t-w.t0)/w.dt):0,pick=t=>t[max(0,min(t.length-1,k))]+f/100*n()*w.around*3;for(const [i,v] of [b.body,b.water].entries()){const x={vp:v.vp*off(wrong),vs:v.vs*off(1.5*wrong),rho:v.rho*off(.4*wrong)},h={vp:b.over.vp*off(wrong),vs:max(1,b.over.vs)*off(1.5*wrong),rho:b.over.rho*off(.4*wrong)},p={vp:now.vp.slice(),rho:now.rho.slice(),rocks:now.rocks};fill(p,x.vp,x.rho);const s=Q.trace(Q.spikes(p.vp,p.rho,b.dz),hz,w.t0,w.n,w.dt);sets[i].push([pick(s),reflect(h,x,30)+f/100*n()*.1])}}
 }
 return {shown:shown/count,hint:hint/count,apart:apart/count,fluid:sets[0].length?told(...sets):null,count};
}
// Share of trials that the best straight line between both clouds puts on the right side. Half is a guess.
function told(A,B){const mean=s=>[0,1].map(k=>s.reduce((t,v)=>t+v[k],0)/s.length),a=mean(A),b=mean(B),c=[0,0,0];for(const [s,m] of [[A,a],[B,b]])for(const v of s){const x=v[0]-m[0],y=v[1]-m[1];c[0]+=x*x;c[1]+=x*y;c[2]+=y*y}c[0]+=1e-12;c[2]+=1e-12;const det=c[0]*c[2]-c[1]*c[1],dx=a[0]-b[0],dy=a[1]-b[1],u=(c[2]*dx-c[1]*dy)/det,v=(c[0]*dy-c[1]*dx)/det,mid=u*(a[0]+b[0])/2+v*(a[1]+b[1])/2;let ok=0;for(const p of A)if(u*p[0]+v*p[1]>mid)ok++;for(const p of B)if(u*p[0]+v*p[1]<=mid)ok++;return ok/(A.length+B.length)}
return {bed,study,slope,sort,find,chance};
});
if(typeof module!=='undefined')module.exports=targetStudy;

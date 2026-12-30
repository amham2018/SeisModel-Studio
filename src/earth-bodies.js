/* The rocks of a detailed earth as bodies in space: salt, channels, gas and oil, reefs, basalt. Each is a smooth closed surface around its cells. */
const studioRockBodies=(()=>{
'use strict';
const made=new WeakMap(),host=new Set(['Water','Shale','Siltstone','Unnamed rock','Sand']),thin=new Set(['Sand','Gas sand','Oil sand','Coal','Volcanic ash','CO2 sand','Peat']),rest=()=>new Promise(r=>setTimeout(r));
const smooth=(f,n)=>{const [a,b,c]=n;for(const [m,s,o1,s1,o2,s2] of [[c,1,a,c,b,a*c],[a,c,c,1,b,a*c],[b,a*c,c,1,a,c]]){if(m<3)continue;const t=new Float32Array(m);for(let p=0;p<o2;p++)for(let q=0;q<o1;q++){const at=p*s2+q*s1;let any=0;for(let i=0;i<m;i++)any+=t[i]=f[at+i*s];if(!any)continue;for(let i=0;i<m;i++)f[at+i*s]=.25*t[i?i-1:0]+.5*t[i]+.25*t[i<m-1?i+1:i]}}return f};
// Only pieces of sand that are wide and thick enough to be a body. Loose cells and thin beds stay out.
function pieces(rocks,id,nx,ny,nz){
 const n=nx*ny*nz,label=new Int32Array(n),stack=[],keep=[];let k0=0;for(let s=0;s<n;s++)if(rocks[s]===id&&!label[s]){const mark=++k0;let count=0;stack.push(s);label[s]=mark;while(stack.length){const k=stack.pop(),j=k%nz,i=(k-j)/nz,x=i%nx,y=(i-x)/nx,go=m=>{if(rocks[m]===id&&!label[m]){label[m]=mark;stack.push(m)}};count++;if(j)go(k-1);if(j<nz-1)go(k+1);if(x)go(k-nz);if(x<nx-1)go(k+nz);if(y)go(k-nx*nz);if(y<ny-1)go(k+nx*nz)}keep.push(count)}
 const most=[...keep].sort((a,b)=>b-a)[40]||0,few=Math.max(n*4e-5,most,12);return k=>rocks[k]===id&&keep[label[k]-1]>=few;
}
function build(g){
 if(made.has(g))return made.get(g);const job={list:[],ready:false};made.set(g,job);
 job.done=(async()=>{
  const {nx,ny,nz,rocks}=g,count=new Float64Array(256),n=nx*ny*nz;for(let i=0;i<n;i++)count[rocks[i]]++;const wet=count[0],names=earthModels.rocks;
  // Large grids are averaged first, so that a surface has no more detail than the view can show.
  const step=(m,most)=>Math.max(1,Math.ceil(m/most)),sx=step(nx,ny>1?170:480),sy=step(ny,130),sz=step(nz,150),X=Math.ceil(nx/sx),Y=Math.ceil(ny/sy),Z=Math.ceil(nz/sz);
  for(const id of [...names.keys()].filter(i=>i&&count[i]>n*3e-5).sort((a,b)=>count[a]-count[b])){
   const name=names[id],share=count[id]/(n-wet);if(name!=='Sand'&&host.has(name)||share>.45)continue;await rest();
   const test=name==='Sand'?pieces(rocks,id,nx,ny,nz):k=>rocks[k]===id;let x0=X,x1=-1,y0=Y,y1=-1,z0=Z,z1=-1,f=new Float32Array(X*Y*Z);const part=1/(sx*sy*sz);
   for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)for(let z=0,k=(y*nx+x)*nz;z<nz;z++,k++)if(test(k)){const a=x/sx|0,b=y/sy|0,c=z/sz|0;f[(b*X+a)*Z+c]+=part;if(a<x0)x0=a;if(a>x1)x1=a;if(b<y0)y0=b;if(b>y1)y1=b;if(c<z0)z0=c;if(c>z1)z1=c}
   if(x1<0)continue;await rest();
   // The box around the rock, with room for the smoothing. A line is drawn as a strip, two rows wide.
   x0=Math.max(0,x0-2);y0=Math.max(0,y0-2);z0=Math.max(0,z0-2);x1=Math.min(X-1,x1+2);y1=Math.min(Y-1,y1+2);z1=Math.min(Z-1,z1+2);const a=x1-x0+1,b=Y>1?y1-y0+1:2,c=z1-z0+1,q=new Float32Array(a*b*c);for(let y=0;y<b;y++)for(let x=0;x<a;x++){const from=((Y>1?y+y0:0)*X+x+x0)*Z+z0;q.set(f.subarray(from,from+c),(y*a+x)*c)}f=null;
   smooth(q,[a,b,c]);if(!thin.has(name))smooth(q,[a,b,c]);await rest();const s=studioScene.solid(q,a,b,c,thin.has(name)?.3:.45,p=>[(p[0]+x0+.5)*sx-.5,Y>1?(p[1]+y0+.5)*sy-.5:p[1],(p[2]+z0+.5)*sz-.5]);if(!s?.index.length)continue;
   job.list.push({id:'body'+id,rock:id,name,share,...s});
  }
  job.list.sort((p,q)=>q.share-p.share);job.ready=true;return job.list;
 })();
 return job;
}
// The horizons of an earth from the library: the top of each package of beds, straight from its recipe. Made in workers after the bodies.
const tints=[[.89,.73,.36],[.45,.72,.55],[.42,.62,.86],[.85,.52,.40],[.66,.56,.84],[.40,.74,.76],[.80,.62,.72],[.62,.68,.40],[.75,.70,.62],[.55,.60,.68]];
function horizons(g,job){
 if(job.beds)return job.beds;return job.beds=(async()=>{
  const id=earthModels.parse(g.benchmarkId)?g.benchmarkId:g.origin;if(!earthModels.parse(id))return [];const n=g.nx*g.ny,many=Math.max(1,Math.min(4,(navigator.hardwareConcurrency||2)-1)),url=URL.createObjectURL(new Blob([earthModelLibrary+';const m=earthModelLibrary();self.onmessage=e=>{const [a,b]=e.data,r=m.tops('+JSON.stringify(id)+',{},a,b);self.postMessage([a,r],[r.tops.buffer])}'],{type:'text/javascript'})),team=[],out=[];let names=[],most=1;
  try{await new Promise((good,bad)=>{let next=0,done=0;const size=Math.max(16,Math.ceil(n/many/6));for(let i=0;i<many;i++){const w=new Worker(url),give=()=>{if(next<n)w.postMessage([next,Math.min(n,next+=size)])};team.push(w);w.onerror=x=>bad(Error(x.message||'The horizons could not be made.'));w.onmessage=({data:[a,r]})=>{names=r.names.length?r.names:names;most=r.most;for(let k=0;k<most;k++){const z=out[k]??=new Float32Array(n).fill(NaN);for(let i=0;i<r.tops.length/most;i++)z[a+i]=r.tops[i*most+k]}done+=r.tops.length/most;if(done>=n)good();else give()};give()}})}
  finally{team.forEach(w=>w.terminate());URL.revokeObjectURL(url)}
  return out.map((z,k)=>({k,z,name:!k?'Seabed':'Top '+(k+1)+', '+(names[k]||'').toLowerCase(),color:k?tints[k%tints.length]:[.45,.55,.6],share:z.reduce((s,v)=>s+(v===v),0)/n})).filter(b=>b&&b.share>.04);
 })();
}
// Places a surface from cells to the metres or milliseconds of the view.
function place(s,x,y,z){const o=s.data.slice();for(let i=0;i<o.length;i+=8){const a=o[i],b=o[i+1];o[i]=x(a);o[i+1]=y(b);o[i+2]=z(a,b,o[i+2])}return o}
return {build,place,horizons};
})();

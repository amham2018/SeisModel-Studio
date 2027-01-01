/* Oil and gas in the traps of an earth. Oil rises through connected sand until it can rise no more. A cell holds oil when every way
   out of the model, or up to the sea bed, first leads down: the deepest point of the best way is its spill depth.
   g is {nx,ny,nz,dx,dy,dz,rocks,...} as in the earth editor. E is earthModels. */
const trapFill=(E=>{
const R=E.rocks,id=n=>R.indexOf(n),{min,max,floor,round}=Math;
function heap(){let key=new Float64Array(1024),val=new Int32Array(1024),n=0;return {get size(){return n},push(k,v){if(n===key.length){const a=new Float64Array(2*n),b=new Int32Array(2*n);a.set(key);b.set(val);key=a;val=b}let i=n++;while(i){const p=i-1>>1;if(key[p]<=k)break;key[i]=key[p];val[i]=val[p];i=p}key[i]=k;val[i]=v},pop(){const v=val[0],k=key[--n],u=val[n];let i=0;for(;;){let c=2*i+1;if(c>=n)break;if(c+1<n&&key[c+1]<key[c])c++;if(key[c]>=k)break;key[i]=key[c];val[i]=val[c];i=c}key[i]=k;val[i]=u;return v}}}
const around=(g,k,f)=>{const {nx,ny,nz}=g,line=nx*nz,y=floor(k/line),x=floor((k-y*line)/nz),z=k%nz;if(z)f(k-1);if(z<nz-1)f(k+1);if(x)f(k-nz);if(x<nx-1)f(k+nz);if(y)f(k-line);if(y<ny-1)f(k+line)};
const beds=g=>Int32Array.from({length:g.nx*g.ny},(_,c)=>{let j=0;while(j<g.nz&&!g.rocks[c*g.nz+j])j++;return j});
/* All traps, largest first: {cells, top, spill, thick, x, row}. Depths in cells. */
function find(g,{rocks=['Sand'],least=8,below=300}={}){
 const {nx,ny,nz,dz}=g,N=nx*ny*nz,line=nx*nz,open=new Uint8Array(R.length),out=new Float32Array(N).fill(Infinity),q=heap(),bed=beds(g);for(const n of rocks)if(id(n)>=0)open[id(n)]=1;
 for(let c=0;c<nx*ny;c++){const j=bed[c];if(j<nz&&open[g.rocks[c*nz+j]]){out[c*nz+j]=j;q.push(j,c*nz+j)}}
 // The sides let oil leave.
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){if(!(x===0||x===nx-1||ny>1&&(y===0||y===ny-1)))continue;const c=(y*nx+x)*nz;for(let j=0;j<nz;j++)if(open[g.rocks[c+j]]&&out[c+j]===Infinity){out[c+j]=j;q.push(j,c+j)}}
 while(q.size){const k=q.pop(),e=out[k];around(g,k,m=>{if(!open[g.rocks[m]])return;const v=max(e,m%nz);if(v<out[m]){out[m]=v;q.push(v,m)}})}
 const seen=new Uint8Array(N),list=[];for(let s=0;s<N;s++){if(!open[g.rocks[s]]||seen[s]||!(out[s]>s%nz))continue;const cells=[s];seen[s]=1;let top=nz,sx=0,sy=0,spill=0;
  for(let i=0;i<cells.length;i++){const k=cells[i],z=k%nz,y=floor(k/line);if(z<top)top=z;if(out[k]>spill)spill=out[k];sx+=floor((k-y*line)/nz);sy+=y;around(g,k,m=>{if(!seen[m]&&open[g.rocks[m]]&&out[m]>m%nz){seen[m]=1;cells.push(m)}})}
  const mx=round(sx/cells.length),my=round(sy/cells.length),deep=(top-bed[my*nx+mx])*dz;if(cells.length<least||deep<below)continue;let far=1/0,at=cells[0];for(const k of cells)if(k%nz<=top+1){const y=floor(k/line),x=floor((k-y*line)/nz),d=(x-mx)**2+(y-my)**2;if(d<far){far=d;at=k}}const y=floor(at/line);
  list.push({cells,top,spill,closed:spill===Infinity,x:floor((at-y*line)/nz),row:y})}
 return {list:list.sort((a,b)=>b.cells.length-a.cells.length),out,bed};
}
/* Which cells hold what. o: fluid 'Oil'|'Gas'|'Gas over oil', share (0-1) of the traps with oil, column (m) that the seal can hold. */
function plan(g,o={},found=null){
 const {fluid='Oil',share=.7,column=150,seed=1}=o,f=found||find(g,o),{nz,dz}=g,take=new Map(),traps=f.list.map((t,i)=>{let s=(seed*7919+i*104729)|0;const r=()=>{s=s+0x6d2b79f5|0;let v=Math.imul(s^s>>>15,1|s);v=v+Math.imul(v^v>>>7,61|v)^v;return ((v^v>>>14)>>>0)/4294967296};const full=r()<share,high=column/dz*(.45+.55*r()),contact=min(t.spill,t.top+max(1,high)),cap=fluid==='Gas over oil'?t.top+.35*(contact-t.top):fluid==='Gas'?Infinity:-1;let n=0;
  if(full)for(const k of t.cells){const z=k%nz;if(z>=min(contact,f.out[k]))continue;take.set(k,z<cap?1:0);n++}return {...t,full:n>0,contact,column:(min(contact,t.spill)-t.top)*dz,limited:contact<t.spill,filled:n}});
 return {traps,take,found:f};
}
// Draws the plan into the grid. Returns the number of changed cells. o.cells is a finished plan.
function fill(g,o={}){const p=o.cells?{take:o.cells,found:{bed:beds(g)}}:plan(g,o,(f=>({...f,list:f.list.slice(0,o.most||12)}))(find(g,o))),gas=id('Gas sand'),oil=id('Oil sand'),O=[0,0,0],W=[0,0,0],{nz,dz}=g;for(const [k,v] of p.take){const r=v?gas:oil,j=k%nz;const d=max(0,j-p.found.bed[(k-j)/nz])*dz;E.rock(r,d,O);if(E.rocks[g.rocks[k]]==='Sand'){E.rock(g.rocks[k],d,W);g.values[k]*=O[0]/W[0];g.vsValues[k]*=O[1]/W[1];g.rhoValues[k]+=O[2]-W[2]}else{g.values[k]=O[0];g.vsValues[k]=O[1];g.rhoValues[k]=O[2]}g.rocks[k]=r}return p.take.size}
return {find,plan,fill};
});
if(typeof module!=='undefined')module.exports=trapFill;

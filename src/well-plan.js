/* A well through the earth before it is drilled: its path, the rocks along it, pressures, strings of pipe and dangers.
   g is one line: {nx, nz, dx, dz, vp, vs, rho, rock} on cells, nz to a trace. Depths below the sea or ground level, angles in degrees. */
const wellPlanMake=(E,electric)=>{
'use strict';
const {abs,sin,cos,atan2,hypot,sqrt,max,min,round,floor,ceil,exp,PI}=Math,R=E.rocks,rad=PI/180,G=9.81e-3,id=n=>R.indexOf(n),PAY=['Gas sand','Oil sand','CO2 sand','Gas cloud'],need=(ok,t)=>{if(!ok)throw Error(t)};
/* Vertical to the kickoff, an arc, a straight part, and an arc that arrives at the target with the angle asked for (null: as it comes).
   Returns the angle of the straight part and its length. dx, dz: from the kickoff to the target. */
function shape(dx,dz,radius,arrive){
 const ends=t=>{const a=[radius*(1-cos(t)),radius*sin(t)],b=arrive===null?[0,0]:[radius*abs(cos(t)-cos(arrive)),radius*abs(sin(arrive)-sin(t))];return [a[0]+b[0],a[1]+b[1]]},rest=t=>{const e=ends(t);return [dx-e[0],dz-e[1]]};
 // The straight part must point the same way as what is left.
 const off=t=>{const r=rest(t);return r[0]*cos(t)-r[1]*sin(t)},along=t=>{const r=rest(t);return r[0]*sin(t)+r[1]*cos(t)};
 let last=null;for(let t=0;t<=PI/2+1e-9;t+=PI/1440){const v=off(t);if(last&&(last.v>=0)!==(v>=0)){let a=last.t,b=t;const s=last.v>=0;for(let k=0;k<60;k++){const m=(a+b)/2;if((off(m)>=0)===s)a=m;else b=m}if(along(a)>=-1e-6)return {angle:a,length:max(0,along(a))}}last={t,v}}
 return null;
}
/* Stations every step metres: [measured depth, inclination, 1 towards larger x or -1]. */
function path(o){
 const side=o.target.x>=o.x?1:-1,dx=abs(o.target.x-o.x),radius=30/(o.build*rad),rows=[[0,0,side]],step=10;let md=0,inc=0;const go=(length,to)=>{const n=max(1,ceil(length/step-1e-9)),from=inc;if(length<1e-6)return;for(let k=1;k<=n;k++)rows.push([md+length*k/n,from+(to-from)*k/n,side]);md+=length;inc=to},flat=o.arrive===null||o.arrive===undefined?null:o.arrive*rad;
 if(dx<1&&!flat)go(o.target.z,0);else{const s=shape(dx,o.target.z-o.kick,radius,flat);need(s,'The well cannot turn that fast. Start to turn higher, allow a sharper turn, or move the well head '+(flat?'away from the target.':'closer to it.'));go(o.kick,0);go(radius*s.angle,s.angle/rad);go(s.length,inc);if(flat!==null)go(radius*abs(flat-s.angle),o.arrive)}
 return {rows,side,hit:md};
}
// Positions by minimum curvature in the plane of the line.
function place(rows,x,z0=0){const out=[{md:0,inc:0,x,z:z0}];for(let k=1;k<rows.length;k++){const [m0,i0]=rows[k-1],[m1,i1,side]=rows[k],a=i0*rad,b=i1*rad,d=b-a,f=abs(d)<1e-9?1:2/d*Math.tan(d/2),q=out.at(-1),h=(m1-m0)/2*f;out.push({md:m1,inc:i1,x:q.x+side*h*(sin(a)+sin(b)),z:q.z+h*(cos(a)+cos(b))})}return out}
const cell=(g,x,z)=>{const i=max(0,min(g.nx-1,round(x/g.dx))),j=max(0,min(g.nz-1,floor(z/g.dz)));return i*g.nz+j};
/* Follows the pay from the end of the well: it looks ahead and steers to the middle of the same body. */
function follow(g,o,p,length){
 const want=new Set([g.rock[cell(g,o.target.x,o.target.z)]]),rows=p.rows.slice(),at=place(rows,o.x).at(-1),top=o.build;let {x,z}=at,inc=at.inc,md=at.md,left=length,seen=z,part=null;need(want.size&&!want.has(0),'The target lies in the water.');
 const middle=(x,z)=>{const i=max(0,min(g.nx-1,round(x/g.dx)))*g.nz;let j=floor(z/g.dz),d=0;for(;d*g.dz<80;d++){if(want.has(g.rock[i+j-d])){j-=d;break}if(want.has(g.rock[i+j+d])){j+=d;break}}if(d*g.dz>=80)return null;let a=j,b=j;while(a>0&&want.has(g.rock[i+a-1]))a--;while(b<g.nz-1&&want.has(g.rock[i+b+1]))b++;part??=max(.1,min(.9,(z/g.dz-a)/(b+1-a)));return (a+part*(b+1-a))*g.dz};middle(x,z);
 while(left>1){const d=min(10,left),ahead=x+p.side*50,m=ahead<0||ahead>(g.nx-1)*g.dx?null:middle(ahead,seen);if(m===null)break;seen=m;const t=atan2(50,m-z)/rad,turn=top*d/30,n=inc+max(-turn,min(turn,t-inc)),q=place([[0,inc,p.side],[d,n,p.side]],x,z).at(-1);x=q.x;z=q.z;inc=n;md+=d;left-=d;rows.push([md,inc,p.side])}
 return {...p,rows,stopped:left>1};
}
/* Samples every 2 m along the path. */
function walk(g,rows,x,step=2){const p=place(rows,x),end=p.at(-1).md,out=[];let k=0;for(let md=0;md<=end+1e-6;md+=step){while(k<p.length-2&&p[k+1].md<md)k++;const a=p[k],b=p[min(k+1,p.length-1)],t=b.md>a.md?min(1,(md-a.md)/(b.md-a.md)):0,X=a.x+t*(b.x-a.x),Z=a.z+t*(b.z-a.z),q=cell(g,X,Z);need(X>=-g.dx&&X<=g.nx*g.dx,'The well leaves the model. Move the target or the well head.');need(Z<=g.nz*g.dz+1,'The well is deeper than the model.');out.push({md,x:X,z:Z,zc:(q%g.nz+.5)*g.dz,inc:a.inc+t*(b.inc-a.inc),k:q,rock:g.rock[q],vp:g.vp[q],vs:g.vs[q],rho:g.rho[q]})}return out}
const floorAt=(g,i)=>{let j=0;while(j<g.nz&&g.rock[i*g.nz+j]===0)j++;return j};
/* Pressure on every cell, in MPa: water, all rock above, water in the pores, and where the rock breaks.
   kind 'normal', 'speed' (mud that is slower than a common mudstone of its depth holds water, after Eaton), or 'own' (from a depth below the bed to a mud weight at the base). */
function pressure(g,o={}){
 const n=g.nx*g.nz,normal=new Float32Array(n),over=new Float32Array(n),pore=new Float32Array(n),frac=new Float32Array(n),O=[0,0,0],shale=id('Shale'),mud=new Set(['Shale','Siltstone','Marl'].map(id)),W=1.03;
 for(let i=0;i<g.nx;i++){const sea=floorAt(g,i);let s=0,carry=0,mem=0;for(let j=0;j<g.nz;j++){const k=i*g.nz+j,z=(j+.5)*g.dz,d=(j-sea+.5)*g.dz;s+=(g.rock[k]?g.rho[k]:W)*G*g.dz;over[k]=s;normal[k]=W*G*z;if(j<sea){pore[k]=frac[k]=normal[k];continue}
   if(o.kind==='speed'){if(mud.has(g.rock[k])&&d>300){E.rock(g.rock[k],d,O);const q=min(1,g.vp[k]/O[0]),u=(s-normal[k])*(1-q**3);carry+=(u>.04*(s-normal[k])?u-carry:-carry)*min(1,g.dz/60)}mem=carry}
   else if(o.kind==='own'&&d>o.from){const deep=(g.nz-sea)*g.dz,t=min(1,(d-o.from)/max(g.dz,deep-o.from));mem=max(0,(W+(o.to-W)*t)*G*z-normal[k])}
   pore[k]=min(normal[k]+mem,s*.97)}}
 // Oil and gas are lighter than water, so their pressure grows from the contact upwards. Cells that touch make one body.
 const light=new Map([[id('Gas sand'),.22],[id('Oil sand'),.72],[id('CO2 sand'),.62],[id('Gas cloud'),.5]]),mark=new Int32Array(n),stack=[];let bodies=0;const list=[];
 for(let s=0;s<n;s++){if(mark[s]||!light.has(g.rock[s]))continue;bodies++;let low=0,high=1e9,cells=0,left=g.nx,right=0;const r=g.rock[s],all=[];stack.push(s);mark[s]=bodies;while(stack.length){const k=stack.pop(),i=floor(k/g.nz),j=k%g.nz;all.push(k);cells++;low=max(low,j);high=min(high,j);left=min(left,i);right=max(right,i);for(const [q,ok] of [[k-1,j>0],[k+1,j<g.nz-1],[k-g.nz,i>0],[k+g.nz,i<g.nx-1]])if(ok&&!mark[q]&&g.rock[q]===r){mark[q]=bodies;stack.push(q)}}
  const base=(low+1)*g.dz;if(r!==id('Gas cloud'))for(const k of all)pore[k]=min(pore[k]+(W-light.get(r))*G*(base-(k%g.nz+.5)*g.dz),over[k]*.99);list.push({n:bodies,rock:r,top:high*g.dz,base,left:left*g.dx,right:right*g.dx,cells})}
 for(let i=0;i<g.nx;i++){const sea=floorAt(g,i);for(let j=sea;j<g.nz;j++){const k=i*g.nz+j,d=(j-sea+.5)*g.dz,K=R[g.rock[k]]==='Salt'?1:.5+.38*(1-exp(-d/1800));frac[k]=pore[k]+K*(over[k]-pore[k])}}
 return {normal,over,pore,frac,bodies:list,mark};
}
/* The strings of pipe, from the bottom up: one mud must hold the water of every part without breaking its weakest one. */
function strings(s,ps,{margin=.06,first=90}={}){
 const w=(v,q)=>v/(q.zc*G),rows=s.filter(q=>q.rock).map(q=>({md:q.md,z:q.z,pore:w(ps.pore[q.k],q),frac:w(ps.frac[q.k],q),over:w(ps.over[q.k],q)}));if(rows.length<5)return [];const bed=rows[0].z,start=rows.findIndex(r=>r.z-bed>first+.1*(rows.at(-1).z-bed)*(bed>1500?1:.5)),out=[];let i=rows.length-1;if(start<1)return [{from:rows[0].md,to:rows.at(-1).md,mud:rows.at(-1).pore+margin,z:rows.at(-1).z}];
 while(i>=start&&out.length<9){let mud=0,low=9,j=i;for(;j>=start;j--){const m=max(mud,rows[j].pore+margin),l=min(low,rows[j].frac-margin/2);if(l<m)break;mud=m;low=l}if(j===i){out.push({from:rows[start].md,to:rows[i].md,z:rows[i].z,mud:rows[i].pore+margin/2,tight:true});break}out.push({from:j<start?rows[start].md:rows[j].md,to:rows[i].md,z:rows[i].z,mud});i=j}
 const last=out.at(-1);if(out.length>1&&last.to-last.from<.06*(rows.at(-1).md-rows[0].md)){out.pop();out.at(-1).from=last.to;out.push({from:rows[0].md,to:last.to,z:last.z,mud:max(1.03,last.mud),surface:true})}else out.push({from:rows[0].md,to:rows[start].md,z:rows[start].z,mud:1.03,surface:true});return out.reverse();
}
/* Beds along the well. Thin changes of less than 'least' metres belong to the bed around them. */
function beds(s,least=6){const out=[];for(const q of s){const b=out.at(-1);if(b&&b.rock===q.rock){b.to=q.md;b.base=q.z}else out.push({rock:q.rock,from:q.md,to:q.md,top:q.z,base:q.z})}for(let k=1;k<out.length;k++)out[k-1].to=out[k].from;for(let k=1;k<out.length-1;){const b=out[k];if(b.to-b.from<least&&!PAY.includes(R[b.rock])&&R[b.rock]!=='Coal'){out[k-1].to=b.to;out[k-1].base=b.base;out.splice(k,1);if(out[k]&&out[k].rock===out[k-1].rock){out[k-1].to=out[k].to;out[k-1].base=out[k].base;out.splice(k,1)}}else k++}return out}
/* Logs that the bit would record, with the reading errors of a tool. */
function logs(s,{seed=1,sea=0}={}){
 let q=seed>>>0;const u=()=>{q=(q*1664525+1013904223)>>>0;return (q+.5)/4294967296},gauss=()=>sqrt(-2*Math.log(u()))*cos(2*PI*u()),ray={Shale:110,Siltstone:82,Marl:62,Sand:38,'Gas sand':36,'Oil sand':37,'CO2 sand':37,Limestone:18,Chalk:12,Dolomite:16,Anhydrite:8,Salt:6,Coal:28,Basalt:22,Intrusion:30,Basement:120,'Volcanic ash':95,'Slump deposit':88,Reef:12,Granite:190,'Weathered layer':60,'Gas cloud':105,'Unnamed rock':70};let slow=0;
 return s.map(p=>{if(!p.rock)return {md:p.md,gr:NaN,res:NaN,vp:NaN,rho:NaN};slow=.93*slow+gauss()*.37;const name=R[p.rock];return {md:p.md,gr:max(2,(ray[name]??70)*(1+.07*slow)+2.2*gauss()),res:electric.resistivity(name==='Unnamed rock'?'Shale':name,p.rho,max(0,p.z-sea))*exp(.09*slow+.03*gauss()),vp:p.vp*(1+.008*slow+.006*gauss()),rho:p.rho*(1+.004*slow+.004*gauss())}});
}
/* Everything about the well. o: {x, target:{x,z}, kick, build, arrive, follow, wrong: error of velocity in %, kind, from, to, warm} */
function plan(g,o){
 const nx=g.nx*g.dx;need(o.x>=0&&o.x<=nx&&o.target.x>=0&&o.target.x<=nx,'The line is '+(nx/1000).toFixed(1)+' km long.');need(o.target.z>0&&o.target.z<g.nz*g.dz,'The model is '+round(g.nz*g.dz)+' m deep.');const sea=floorAt(g,max(0,min(g.nx-1,round(o.x/g.dx))))*g.dz;need(g.rock[cell(g,o.target.x,o.target.z)]!==0,'The target lies in the water.');
 const kick=max(o.kick??0,sea+60);need(abs(o.target.x-o.x)<1||kick<o.target.z,'The well starts to turn below the target.');let p=path({...o,kick});if(o.follow>0)p=follow(g,o,p,o.follow);if(o.past>0){const [md,inc]=p.rows.at(-1),n=ceil(o.past/10);for(let k=1;k<=n;k++)p.rows.push([md+o.past*k/n,inc,p.side])}
 const s=walk(g,p.rows,o.x),ps=pressure(g,o),pipe=strings(s,ps,o);
 // Two-way time straight above each point, and the error of depth that a wrong velocity brings.
 const times=new Map();for(const q of s){const i=floor(q.k/g.nz);let t=times.get(i);if(!t){t=new Float32Array(g.nz+1);for(let j=0;j<g.nz;j++)t[j+1]=t[j]+2000*g.dz/g.vp[i*g.nz+j];times.set(i,t)}const f=min(g.nz,q.z/g.dz),j=min(g.nz-1,floor(f));q.twt=t[j]+(f-j)*(t[j+1]-t[j]);q.off=(o.wrong??2)/100*max(0,q.z-floorAt(g,i)*g.dz);q.warm=4*(sea>0)+15*(sea<=0)+(o.warm??30)*max(0,q.z-floorAt(g,i)*g.dz)/1000;q.pore=ps.pore[q.k];q.frac=ps.frac[q.k];q.over=ps.over[q.k];q.normal=ps.normal[q.k]}
 const list=beds(s,o.least??25),hit=s.reduce((a,q)=>abs(q.md-p.hit)<abs(a.md-p.hit)?q:a),targetBody=ps.mark[cell(g,o.target.x,o.target.z)],danger=[],say=(level,md,text)=>danger.push({level,md,text}),km=v=>round(v)+' m';
 const pays=[];for(const b of list){const q=s[min(s.length-1,round((b.from+b.to)/4))],name=R[b.rock],body=ps.mark[q.k],main=body&&body===targetBody;if(['Gas sand','Oil sand','CO2 sand'].includes(name)){pays.push({name,from:b.from,to:b.to,height:b.base-b.top});if(!main&&b.from<p.hit&&name!=='Oil sand')say(b.top-sea<1000?3:2,b.from,(name==='CO2 sand'?'CO₂':'Gas')+' above the target'+(b.top-sea<1000?', at shallow depth':'')+'. Have the mud ready before '+km(b.from)+'.')}
  if(name==='Gas cloud')say(2,b.from,'Gas in the mud of a gas cloud, '+km(b.to-b.from)+' long.');if(name==='Hydrate-bearing sediment')say(2,b.from,'Gas hydrate. Keep the mud cold, or it melts and the hole collapses.');if(name==='Salt')say(1,b.from,'Salt, '+km(b.to-b.from)+' long. It creeps into the hole and the rock below it is hard to see.');if(name==='Coal')say(1,b.from,'Coal. It breaks into the hole.');if(name==='Karst limestone'||name==='Reef')say(1,b.from,name+'. Mud may be lost in its holes.');if(/Basalt|Intrusion|Granite|Basement/.test(name))say(1,b.from,name+', '+km(b.to-b.from)+'. Hard and slow to drill.')}
 const high=s.filter(q=>q.rock&&q.z>sea+200&&q.pore/(q.zc*G)>1.15&&!PAY.includes(R[q.rock]))[0];if(high)say(2,high.md,'The pressure rises above normal from here.');for(const c of pipe)if(c.tight)say(3,c.from,'No mud weight works down to '+km(c.to)+': it breaks the rock before it holds the water.');
 const steep=max(...s.map(q=>q.inc));if(steep>60&&!(o.arrive>=80))say(1,s.find(q=>q.inc>60).md,'More than 60° from vertical. Tools no longer fall by their own weight.');danger.sort((a,b)=>a.md-b.md);
 return {o:{...o,kick},g,rows:p.rows,side:p.side,hit,sea,samples:s,beds:list,pipe,danger,pays,ps,stopped:p.stopped,logs:logs(s,{sea}),steep,td:s.at(-1).md,inPay:s.filter(q=>targetBody&&ps.mark[q.k]===targetBody).length*2};
}
/* The place with the thickest oil or gas on the line, seen from above: highest column of pay, its top as the target. */
function best(g){let out=null;for(let i=0;i<g.nx;i++){let sum=0,top=-1,run=0,longest=0;for(let j=0;j<g.nz;j++){const n=R[g.rock[i*g.nz+j]];if(n==='Oil sand'||n==='Gas sand'){sum++;run++;if(run>longest){longest=run;top=j-run+1}}else run=0}if(longest&&(!out||sum>out.sum))out={sum,i,x:i*g.dx,z:(top+longest/2)*g.dz,height:sum*g.dz,rock:R[g.rock[i*g.nz+top]]}}
 // Where the sand is as thick over a distance, its middle is the better place.
 if(out){const same=i=>{let n=0;for(let j=0;j<g.nz;j++){const q=R[g.rock[i*g.nz+j]];if(q==='Oil sand'||q==='Gas sand')n++}return n>=.98*out.sum};let b=out.i;while(b<g.nx-1&&same(b+1))b++;const m=(out.i+b)>>1;let run=0,long=0,top=0;for(let j=0;j<g.nz;j++){const q=R[g.rock[m*g.nz+j]];if(q==='Oil sand'||q==='Gas sand'){if(++run>long){long=run;top=j-run+1}}else run=0}out.x=m*g.dx;out.z=(top+long/2)*g.dz;delete out.i}return out}
return {shape,path,place,follow,walk,pressure,strings,beds,logs,plan,best};
};
if(typeof module!=='undefined')module.exports=wellPlanMake;

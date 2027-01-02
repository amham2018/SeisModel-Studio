/* The volume side of the equation engine window: the box of earth, its size, and the picture of the waves as a block that turns. */
const equationVolumeView=(()=>{
'use strict';
const K=studioKit,V=waveVolumeEquation,X=waveEquation,FINE={fast:2.3,normal:2.8,fine:3.8},say=(v,d=3)=>K.fmt(v,d);
let turn=-.62,tilt=.5;
/* s: the setup of the window with across, shotY and slice. */
function plan(s,code,speeds){
 const {slow,fast}=speeds,h0=slow/(2.5*s.hz*FINE[s.fine]),g={};g.nx=Math.max(13,Math.ceil(s.width/h0)+1);g.h=s.width/(g.nx-1);g.ny=Math.max(13,Math.round(s.across/g.h)+1);g.nz=Math.max(11,Math.round(s.depth/g.h)+1);g.pad=12;const sample=[.001,.002,.004].findLast(v=>v<=1/(10*s.hz))||.001;
 Object.assign(g,{hz:s.hz,record:s.time,sample,top:s.top,vmax:fast,slow,x0:s.from,y0:s.y0,slice:s.slice});g.shot={x:s.shot,y:Math.round((g.ny-1)/2)*g.h,z:s.deep};
 // The receivers stand on nodes of the grid, as a carpet around the shot.
 let step=Math.max(1,Math.round(s.every/g.h));while((g.nx/step)*(g.ny/step)>12000)step++;const mid=Math.round(g.shot.y/g.h),xs=[],ys=[];for(let i=0;i<g.nx;i+=step)xs.push(i*g.h);for(let l=mid%step;l<g.ny;l+=step)ys.push(l*g.h);g.carpet={xs,ys,step:step*g.h};g.receivers=ys.flatMap(y=>xs.map(x=>({x,y,z:s.listen})));
 const p=V.plan(code,g);Object.assign(g,{cells:p.cells,bytes:p.bytes,steps:Math.ceil((s.time+1.35/s.hz)/Math.min(sample,.5*g.h/fast)),derivatives:p.w.memory.length});return g;
}
const line=(s,g,l)=>{const c=s.c;return c.ny>1?K.clip((s.y0+l*g.h)/c.dy,0,c.ny-1):0};
async function rocks(s,g,names,tell,gone){
 const out=Object.fromEntries(names.map(n=>[n,new Float32Array(g.nx*g.ny*g.nz)]));let last=performance.now(),one=null;for(let l=0;l<g.ny;l++){if(!one||s.c.ny>1)one=studioEquations.rocks({...s,y:line(s,g,l)},g.nx,g.nz,names);for(const n of names)for(let i=0;i<g.nx;i++)out[n].set(one[n].subarray(i*g.nz,(i+1)*g.nz),(i*g.ny+l)*g.nz);if(performance.now()-last>60){tell(l/g.ny);await K.rest();gone();last=performance.now()}}return out;
}
// A frequency that this computer shoots in a short time.
function ease(s,speeds,most=1.6e6){const {slow}=speeds,cells=h=>(s.width/h+33)*(s.across/h+33)*(s.depth/h+33);let hz=1;for(let f=1;f<=40;f+=.5)if(cells(slow/(2.5*f*FINE[s.fine]))<=most)hz=f;return hz}
const source=()=>'const X=('+waveEquationSource+')(),q=('+waveVolumeEquationSource+')(X);self.onmessage=({data:m})=>{try{const it=q.solve(q.compile(m.text),m.g,m.rock,{frames:80,prepare:m.prepare});for(;;){const r=it.next();if(r.done){self.postMessage({result:r.value});return}self.postMessage(r.value)}}catch(e){self.postMessage({error:e.message})}}';
/* Rock on the three cuts, kept for the picture */
function cuts(r,vp){const {g}=r,{mx,my,mz,thin,cut}=r,v=(i,l,j)=>vp[(i*g.ny+l)*g.nz+j],a=new Float32Array(mx*mz),b=new Float32Array(my*mz),c=new Float32Array(mx*my);for(let i=0;i<mx;i++)for(let k=0;k<mz;k++)a[i*mz+k]=v(i*thin,cut.l,k*thin);for(let l=0;l<my;l++)for(let k=0;k<mz;k++)b[l*mz+k]=v(cut.i,l*thin,k*thin);for(let i=0;i<mx;i++)for(let l=0;l<my;l++)c[i*my+l]=v(i*thin,l*thin,cut.j);return [a,b,c]}
const sheets=[0,1,2].map(()=>document.createElement('canvas'));
function block(cv,r,frame){
 const u=r.movie[frame],top=1.1*Math.max(r.levels[frame],.05*r.loud),{mx,my,mz,g}=r,sizes=[[mx,mz],[my,mz],[mx,my]];
 u.forEach((a,q)=>{const [w,h]=sizes[q],s=sheets[q];s.width=w;s.height=h;const im=new ImageData(w,h);for(let i=0;i<w;i++)for(let j=0;j<h;j++){const k=i*h+j,c=velocityColor(r.still[q][k]),v=K.clip(a[k]/top,-1,1),m=Math.min(1,Math.abs(v)**.7),t=v>0?20:255,o=4*(j*w+i);for(let n=0;n<3;n++)im.data[o+n]=(.45*c[n]+110)*(1-m)+t*m;im.data[o+3]=255}s.getContext('2d').putImageData(im,0,0)});
 const f=K.plot(cv,r.name+', '+(frame*r.gap*r.sample).toFixed(3)+' s',{x:[0,1],y:[0,1],L:8,R:8,B:30}),q=(typeof cv==='string'?$(cv):cv).getContext('2d'),Lx=(g.nx-1)*g.h,Ly=(g.ny-1)*g.h,Lz=(g.nz-1)*g.h,sx=r.cut.i*g.h,sy=r.cut.l*g.h,sz=r.cut.j*g.h,ct=Math.cos(turn),st=Math.sin(turn),sp=Math.sin(tilt),cp=Math.cos(tilt),P=(x,y,z)=>{x-=Lx/2;y-=Ly/2;z-=Lz/2;return [x*ct-y*st,(x*st+y*ct)*sp+z*cp]},near=(x,y,z)=>((x-Lx/2)*st+(y-Ly/2)*ct)*cp-(z-Lz/2)*sp;
 const corners=[0,Lx].flatMap(x=>[0,Ly].flatMap(y=>[0,Lz].map(z=>P(x,y,z)))),lo=[0,1].map(i=>Math.min(...corners.map(c=>c[i]))),hi=[0,1].map(i=>Math.max(...corners.map(c=>c[i]))),W=f.X(1)-f.X(0),T=f.Y(0)-f.Y(1)||f.Y(1)-f.Y(0),left=Math.min(f.X(0),f.X(1)),up=Math.min(f.Y(0),f.Y(1)),k=Math.min(W/(hi[0]-lo[0]),Math.abs(T)/(hi[1]-lo[1]))*.96,ox=left+W/2-k*(lo[0]+hi[0])/2,oy=up+Math.abs(T)/2-k*(lo[1]+hi[1])/2,S=(x,y,z)=>{const p=P(x,y,z);return [ox+k*p[0],oy+k*p[1]]};
 const pieces=[],add=(n,o,e1,e2,a0,a1,b0,b1,w,h,L1,L2)=>{if(a1-a0<1||b1-b0<1)return;const mid=o.map((v,i)=>v+e1[i]*(a0+a1)/2+e2[i]*(b0+b1)/2);pieces.push({n,o,e1,e2,a0,a1,b0,b1,w,h,L1,L2,d:near(...mid)})};
 for(const [a0,a1] of [[0,sx],[sx,Lx]])for(const [b0,b1] of [[0,sz],[sz,Lz]])add(0,[0,sy,0],[1,0,0],[0,0,1],a0,a1,b0,b1,mx,mz,Lx,Lz);for(const [a0,a1] of [[0,sy],[sy,Ly]])for(const [b0,b1] of [[0,sz],[sz,Lz]])add(1,[sx,0,0],[0,1,0],[0,0,1],a0,a1,b0,b1,my,mz,Ly,Lz);for(const [a0,a1] of [[0,sx],[sx,Lx]])for(const [b0,b1] of [[0,sy],[sy,Ly]])add(2,[0,0,sz],[1,0,0],[0,1,0],a0,a1,b0,b1,mx,my,Lx,Ly);
 const edge=(a,b,c)=>{q.strokeStyle=c;q.lineWidth=1;q.beginPath();q.moveTo(...S(...a));q.lineTo(...S(...b));q.stroke()},grey=K.css('--line2');q.save();for(const [a,b] of [[[0,0,0],[Lx,0,0]],[[0,Ly,0],[Lx,Ly,0]],[[0,0,0],[0,Ly,0]],[[Lx,0,0],[Lx,Ly,0]],[[0,0,Lz],[Lx,0,Lz]],[[0,Ly,Lz],[Lx,Ly,Lz]],[[0,0,Lz],[0,Ly,Lz]],[[Lx,0,Lz],[Lx,Ly,Lz]],[[0,0,0],[0,0,Lz]],[[Lx,0,0],[Lx,0,Lz]],[[0,Ly,0],[0,Ly,Lz]],[[Lx,Ly,0],[Lx,Ly,Lz]]])edge(a,b,grey);
 q.imageSmoothingEnabled=true;for(const p of pieces.sort((a,b)=>a.d-b.d)){const at=(a,b)=>S(...p.o.map((v,i)=>v+p.e1[i]*a+p.e2[i]*b)),O=at(0,0),A=at(p.L1,0),B=at(0,p.L2),c=[at(p.a0,p.b0),at(p.a1,p.b0),at(p.a1,p.b1),at(p.a0,p.b1)];q.save();q.beginPath();c.forEach((v,i)=>i?q.lineTo(...v):q.moveTo(...v));q.closePath();q.clip();q.transform((A[0]-O[0])/p.w,(A[1]-O[1])/p.w,(B[0]-O[0])/p.h,(B[1]-O[1])/p.h,O[0],O[1]);q.drawImage(sheets[p.n],0,0);q.restore()}
 const ink=K.css('--text');edge([0,sy,0],[Lx,sy,0],ink);edge([sx,0,0],[sx,Ly,0],ink);edge([sx,sy,0],[sx,sy,Lz],ink);
 q.fillStyle=ink;q.font='11px '+K.css('--font');q.textAlign='center';const word=(t,x,y,z,dy=14)=>{const [a,b]=S(x,y,z);q.fillText(t,a,b+dy)};const fy=ct>0?Ly:0,fx=st>0?Lx:0;word('Along, '+say(r.s.from/1000)+' to '+say((r.s.from+Lx)/1000)+' km',Lx/2,fy,Lz);word('Across, '+say(Ly/1000)+' km',fx,Ly/2,Lz,26);word('Map at '+say(sz)+' m',st>0?0:Lx,fy,sz,-6);
 const [a,b]=S(g.shot.x,g.shot.y,g.shot.z);q.fillStyle='#e8a33d';q.beginPath();q.arc(a,b,4.5,0,7);q.fill();q.restore();
}
function hold(cv,draw){let from=null;cv.addEventListener('pointerdown',e=>{if(!cv.dataset.turns)return;from=[e.clientX,e.clientY,turn,tilt];cv.setPointerCapture(e.pointerId)});cv.addEventListener('pointermove',e=>{if(!from)return;turn=from[2]-(e.clientX-from[0])*.008;tilt=K.clip(from[3]+(e.clientY-from[1])*.006,.08,1.5);draw()});for(const t of ['pointerup','pointercancel'])cv.addEventListener(t,()=>{from=null})}
// The loops of a step in words that a reader can follow.
function listing(code,g){const E=g.pad+code.R,w=V.write(code,{X:40+2*E,Y:40+2*E,N:40+2*E,E}),near=(s)=>s.replace(V.NAME,(t,n,i,o)=>{if(i!=='k'||!o)return n+'['+i+']';const Y=40+2*E,v=+o,a=Math.round(v/(Y*Y)),b=Math.round((v-a*Y*Y)/Y),c=v-a*Y*Y-b*Y;return n+'['+[['i',a],['l',b],['j',c]].map(([k,d])=>k+(d?(d>0?'+':'')+d:'')).join(',')+']'});return '// Cell [i,l,j]: i along x, l along y, j down. H is one over the cell size.\n// '+w.coefficients.map((q,i)=>'C'+i+' = '+X.text(q.tree)).join('\n// ')+'\n'+w.loops.map(l=>(l.m?'in the edge: ':'')+l.lines.map(([t,e])=>near(t)+' = '+near(e)).join('; ')).join('\n')}
return {plan,rocks,ease,source,cuts,block,hold,listing};
})();

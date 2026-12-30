// Calculations behind surfaces, tracking, visibility, tested models and the PDF report.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const load=(file,name)=>new Function(readFileSync(new URL('../src/'+file,import.meta.url),'utf8')+';return '+name)(),near=(a,b,t,m)=>assert(Math.abs(a-b)<=t,(m||'')+' '+a+' is not '+b);
const S=load('surfaces.js','surfaceMath'),T=load('horizon-tracker.js','horizonTracker'),V=load('visibility.js','visibility'),C=load('scenarios.js','scenarioMath'),P=load('pdf.js','studioPdf');
const c={x0:1000,y0:9000,az:90,nx:81,ny:61,dx:25,dy:25,water:0},rad=Math.PI/180;
{ // Files
 const a=S.parse('# title\nX Y Z\n10 20 1000\n11,21,1010\n12;22;1e30\n13 23 1020\n');assert.deepEqual([...a.z],[1000,1010,1020]);
 const b=S.parse('VRTX 1 10 20 -900\nVRTX 2 30 20 -910\nPVRTX 3 10 40 -920 7\n');assert.deepEqual([...b.x],[10,30,10]);
 const g=S.parse('ncols 2\nnrows 2\nxllcorner 0\nyllcorner 0\ncellsize 10\nNODATA_value -9999\n1 2\n3 -9999\n');assert.deepEqual([[...g.x],[...g.y],[...g.z]],[[5,15,5],[15,15,5],[1,2,3]]);
 const l=S.parse('100 200 1 2 3\n100 201 4 5 6\n100 202 7 8 9\n');assert.deepEqual([...l.z],[3,6,9]);assert.throws(()=>S.parse('no numbers'),/No points/);
}
const plane=(u,v)=>1200+.1*u-.05*v;
{ // Gridding keeps a plane, also across a gap, and corrections meet the wells.
 const u=[],v=[],z=[];for(let j=0;j<61;j++)for(let i=0;i<81;i++){if(i>30&&i<50&&j>20&&j<40)continue;u.push(i*25);v.push(j*25);z.push(plane(i*25,j*25));}const g=S.grid(u,v,z,c);near(S.at(g,c,500,300),plane(500,300),.5,'grid');near(S.at(g,c,1000,750),plane(1000,750),12,'gap');
 const wells=[{u:300,v:300,z:plane(300,300)+10},{u:1500,v:1100,z:plane(1500,1100)-6}],t=S.tie(g,wells,c,0);for(const w of wells)near(S.at(t.grid,c,w.u,w.v),w.z,.5,'tie');near(t.rms,Math.sqrt((100+36)/2),.6);
 const tops=[[0,0],[1800,200],[400,1300]].map(([a,b])=>({u:a,v:b,z:plane(a,b)})),s=S.tops(tops,c);near(S.at(s,c,1000,700),plane(1000,700),.5,'tops');assert.deepEqual([...S.unpack(S.pack(g.z))],[...g.z]);
}
{ // A fault from its sticks, its throw, and the layers.
 const f={x:900,y:0,strike:80,dip:60},pts=[[],[],[]],a=f.strike*rad;for(const s of [0,500,1200])for(const z of [500,900,1500]){const d=z/Math.tan(f.dip*rad),x=f.x-Math.sin(a)*d+Math.cos(a)*s,y=f.y+Math.cos(a)*d+Math.sin(a)*s;pts[0].push(x);pts[1].push(y);pts[2].push(z);near(S.side(f,x,y,z),0,1e-6);}
 const p=S.plane(...pts);near(p.dip,60,.01);near(p.rms,0,1e-3);for(let i=0;i<9;i++)near(S.side(p,pts[0][i],pts[1][i],pts[2][i]),0,1e-3,'fault');
 const g={...S.size(c)};g.z=new Float32Array(g.gx*g.gy);S.nodes(g,c,(k,u,v)=>{const z=1000+.02*u;g.z[k]=z+(S.side(p,u,v,z)>0?60:0);});const d=S.offset(p,g,c,0,500);near(d,60,4,'throw');const r=S.restore(g,[{...p,throw:60}],c,0);let bad=0;S.nodes(r,c,(k,u)=>{if(Math.abs(r.z[k]-1000-.02*u)>1)bad++;});assert(bad<.06*r.z.length,'restored '+bad);
 for(const dip of [40,60,80])for(const T of [20,60,150]){const q={x:1000+1000/Math.tan(dip*rad),y:0,strike:80,dip},h={...S.size(c)};h.z=new Float32Array(h.gx*h.gy);S.nodes(h,c,(k,u,v)=>{const z=1000+.02*u;h.z[k]=z+(S.side(q,u,v,z)>0?T:0);});near(S.offset(q,h,c,0,500),T,.05*T,'throw at '+dip);}
 const two=[1000,1500].map(z=>({...S.size(c),z:new Float32Array(81*61).fill(z)})),m=S.layers(two,0,[[2000,2.1,1100],[2500,2.2,1400],[3000,2.3,1700]],c);assert.deepEqual(m.rows.map(q=>q[0]),[1,1000,1500]);assert.equal(m.crossed,0);
 const t=S.deepen([1000,1500].map(z=>({...S.size(c),z:new Float32Array(81*61).fill(z)})),0,[2000,3000]);near(t[0].z[5],1000,.01);near(t[1].z[5],1750,.01);
}
{ // Tracking follows a dome and a trough, and stops at a jump that is too large.
 const nx=40,ny=30,ns=200,a=new Float32Array(nx*ny*ns),top=(x,y)=>100-30*Math.exp(-((x-20)**2+(y-15)**2)/120),w=t=>(1-2*(t*.35)**2)*Math.exp(-((t*.35)**2));for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)for(let j=0;j<ns;j++)a[(y*nx+x)*ns+j]=w(j-top(x,y))-.7*w(j-top(x,y)-25)+.5*w(j-160);
 const run=(event,k)=>{const it=T.track(a,{nx,ny,ns},[[2,2,k]],{event,reach:4,half:8,limit:.5});let r;do r=it.next();while(!r.done);return r.value;},r=run('peak',top(2,2)+2);assert.equal(r.count,nx*ny);for(const [x,y] of [[20,15],[35,25],[0,29]])near(r.at[y*nx+x],top(x,y),.3,'peak');near(run('trough',top(2,2)+25).at[15*nx+20],top(20,15)+25,.4,'trough');
 for(let y=0;y<ny;y++)for(let x=25;x<nx;x++)a.copyWithin((y*nx+x)*ns+30,(y*nx+x)*ns,(y*nx+x)*ns+170);const cut=run('peak',top(2,2));assert(cut.count<=25*ny+5,'crossed the jump: '+cut.count);
}
{ // Visibility
 const t={v1:2500,r1:2.3,s1:1300,v2:2800,r2:2.35,s2:1500,t0:2000,vrms:2300,v0:1800,z:2300,thick:40,q:150,pass:.9,move:0,inside:true},s={near:100,far:3500,fold:60,freq:30,aperture:3000,noise:30,level:2,angle:0,need:'detect'};near(V.reflection(t,0),.5*(300/2650+.05/2.325),1e-9);near(V.incidence({...t,v1:2300,vrms:2300},2300*2),Math.atan(2300*2/(2300*2))/1,1e-6);
 const a=V.answer(t,s);assert(a.sn>V.answer(t,{...s,fold:15}).sn*1.99);assert(a.sn>V.answer(t,{...s,noise:60}).sn);assert.equal(V.answer(t,{...s,noise:5000}).why,'noise');assert.equal(V.answer({...t,inside:false},s).why,'aperture');assert.equal(V.answer(t,{...s,angle:50}).why,'offset');assert.equal(V.answer({...t,thick:10},{...s,need:'resolve',noise:.1}).why,'thin');const q=V.table([t],{...s,noise:1},[10,30],[500,3500]);assert(q.flat().every(v=>v===0||v===1));
}
{ // Tested models
 const m={layers:[[200,2000,2.1,1100],[600,2400,2.2,1300],[1000,2900,2.3,1600]],geoHistory:JSON.stringify([{type:'dome',on:true,p:{x:50,height:100}},{type:'fluid',on:true,p:{contact:900,radius:500}}])},f={dome:{name:'Dome',keys:{height:{low:0,high:500,label:'Height (m)'},x:{low:0,high:100,label:'Position (%)'}}},fluid:{name:'Fluid',keys:{}}},o={depth:10,speed:6,rock:2,events:20,contact:20,fluid:'both',seed:1},all=Array.from({length:300},(_,j)=>C.draw(m,o,f,j));
 assert.deepEqual(C.draw(m,o,f,7),all[7]);assert(all.every(v=>v.layers.every((l,k)=>!k||l[0]>v.layers[k-1][0])&&v.layers.every(l=>l[3]<l[1]*.86)));const wet=all.filter(v=>v.fluid).length/300;near(wet,.5,.1);const d=all.map(v=>v.p['Depth of the deepest layer (%)']).sort((a,b)=>a-b);near(d[270],10,5,'P90');
 const ns=100,n=5,real=new Float32Array(n*ns),syn=real.slice();for(let i=0;i<n;i++)for(let j=0;j<ns;j++){syn[i*ns+j]=Math.exp(-((j-40-i)**2)/20);real[i*ns+j]=3*Math.exp(-((j-46-i)**2)/20);}const r=C.score(real,syn,n,ns,10);assert.equal(r.lag,6);near(r.r,1,1e-3);near(r.gain,3,.01);
 const s=C.summary(all.map(v=>({...v,r:1-Math.abs(v.p['Mean velocity (%)'])/50})),.05);assert.equal(s.rows[0].name,'Mean velocity (%)');assert.equal(s.kept.length,15);assert(s.rows[0].best[2]-s.rows[0].best[0]<.4*(s.rows[0].all[2]-s.rows[0].all[0]));
}
{ // The PDF: every object lies where the table says.
 const p=P.create({title:'A (test) — å',author:'A',footer:'F'});p.heading('One').text('Word '.repeat(900)).table(Array.from({length:80},(_,i)=>[i,'v'.repeat(90)]),['n','v'],[1,3]).image(new Uint8Array([255,216,255,217]),200,100,{caption:'c'}).heading('Two');const b=p.bytes(),t=Buffer.from(b).toString('latin1');assert(t.startsWith('%PDF-1.4'));const x=Number(t.match(/startxref\n(\d+)/)[1]),rows=t.slice(x).split('\n');assert.equal(rows[0],'xref');const n=Number(rows[1].split(' ')[1]);for(let i=1;i<n;i++)assert(t.startsWith(i+' 0 obj',Number(rows[2+i].slice(0,10))),'object '+i);assert(Number(t.match(/\/Count (\d+) \/Kids/)[1])>=4);
}
console.log('Interpretation calculations passed');

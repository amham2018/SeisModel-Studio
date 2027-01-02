// Window of the Scientific lab: experiments on the generated model, at the layer and place picked on its section.
const studioModelLab=(()=>{
'use strict';
const box=$('modelLab'),M=modelLab,CV=['slA','slB','slC','slD'],fmt=(v,d=3)=>String(Number(v.toPrecision(d))),pct=(v,d=1)=>(v>0?'+':'')+(100*v).toFixed(d)+' %',clip=(v,a,b)=>Math.max(a,Math.min(b,v)),km=v=>(v/1000).toFixed(2)+' km',m0=v=>Math.round(v)+' m';
const STATE={resolved:['Resolved',[42,120,214]],thin:['Thin: seen, thickness not resolved',[240,165,60]],hidden:['Hidden',[178,184,190]],edge:['Not assessed',[232,235,238]]},BLUE='#2a78d6',ORANGE='#d9731a',GREEN='#1d8a4e';
let owner=null,model=null,sel={i:0,k:0},which='resolution',values={},out=null,timer=0,geo={},edited=null;
const css=k=>getComputedStyle(document.documentElement).getPropertyValue(k).trim();

/* Model on one line */
function load(row){
 const c=D.c,depth=c.importGrid?(c.importGrid.nz-1)*c.importGrid.dz:c.maxDepth,n=Math.min(c.nx,220),xs=Array.from({length:n},(_,i)=>Math.round(i*(c.nx-1)/Math.max(1,n-1))),cols=xs.map(x=>M.column(c,x,row,depth));
 owner=D;edited=null;model={c,row,depth,xs,cols,x:xs.map(x=>x*c.dx),step:n>1?(xs[n-1]-xs[0])*c.dx/(n-1):c.dx};
 // Start on a soft porous layer of the middle trace, below its first quarter: the kind that can hold a fluid.
 const i=n>>1,col=cols[i];let k=Math.min(1,col.length-1),best=-Infinity;for(let q=1;q<col.length-1;q++){const l=col[q];if(!l.vs)continue;let s=-M.normal(col[q-1],l)-(l.top<depth/4||l.top>.7*depth?1:0)-(l.base-l.top<1.2*M.TUNE*l.vp/freq0()?1:0);try{M.replace(l,{})}catch{s-=2}if(s>best){best=s;k=q}}sel={i,k};
}
const freq0=()=>{const f=effectFreq(model.c);return Number.isFinite(f)&&f>0?Number(f.toPrecision(3)):25},end=()=>Math.max(...model.cols.map(c=>c.at(-1).t0));
const here=()=>model.cols[sel.i],layer=()=>here()[sel.k],name=()=>'the layer at '+m0(layer().top)+' to '+m0(layer().base);

/* Plot parts */
function frame(id,title,{L=54,R=10,T=22,B=32}={}){const {ctx:g,w,h}=studioPlotCanvas($(id));g.clearRect(0,0,w,h);g.textAlign='left';g.fillStyle=css('--text');g.font='600 11px '+css('--font');let t=title;while(t.length>4&&g.measureText(t).width>w-L-R)t=t.slice(0,-2);g.fillText(t===title?t:t+'…',L,14);return {g,L,T,W:Math.max(20,w-L-R),H:Math.max(20,h-T-B)}}
function rule(f,{x,y,xlabel,ylabel}){
 const {g,L,T,W,H}=f;g.strokeStyle=css('--line2')||css('--line');g.lineWidth=1;g.strokeRect(L+.5,T+.5,W-1,H-1);g.font='10.5px '+css('--font');g.fillStyle=css('--muted');g.textAlign='center';
 for(const t of studioTicks(x[0],x[1],Math.max(2,W/75))){const p=L+(t-x[0])/(x[1]-x[0])*W;if(p<L-1||p>L+W+1)continue;g.fillRect(p,T+H,1,4);g.fillText(t,p,T+H+15)}g.fillText(xlabel,L+W/2,T+H+28);g.textAlign='right';
 for(const t of studioTicks(Math.min(...y),Math.max(...y),Math.max(2,H/38))){const p=T+(t-y[0])/(y[1]-y[0])*H;if(p<T-1||p>T+H+1)continue;g.fillRect(L-4,p,4,1);g.fillText(t,L-7,p+4)}g.save();g.translate(11,T+H/2);g.rotate(-Math.PI/2);g.textAlign='center';g.fillText(ylabel,0,0);g.restore();
}
// Depth section coloured by layer.
function layers(id,title,cols,colour){
 const f=frame(id,title),{g,L,T,W,H}=f,{image,left,top}=studioRaster(g,L,T,W,H),w=image.width,h=image.height,px=new Uint32Array(image.data.buffer),n=cols.length;
 for(let x=0;x<w;x++){const i=Math.floor((x+.5)*n/w),col=cols[i];let k=0,v=0,last=-1;for(let y=0;y<h;y++){const z=(y+.5)*model.depth/h;while(k<col.length-1&&z>=col[k].base)k++;if(k!==last){const c=colour(col[k],i,k);v=255<<24|c[2]<<16|c[1]<<8|c[0];last=k}px[y*w+x]=v}}
 g.putImageData(image,left,top);rule(f,{x:[model.x[0]/1000,model.x.at(-1)/1000],y:[0,model.depth],xlabel:'Distance (km)',ylabel:'Depth (m)'});geo[id]=f;return f;
}
// Traces as an image. y is time in ms from t0.
const seismicLook=studioLook(()=>draw()),rockLook=studioLook(()=>draw(),{velocity:true,range:false}),kinds={};
studioDisplays.add('#slMap',{name:'Velocity model',fields:rockLook.fields});studioDisplays.add('#slA,#slB,#slC,#slD',{name:'Scientific lab',fields:cv=>(kinds[cv.id]?rockLook:seismicLook).fields()});
function image(id,title,a,{dt,t0=0,level,x=[model.x[0]/1000,model.x.at(-1)/1000],xlabel='Distance (km)',lut=paletteLUT(),mid=0,from=0,to=a[0].length}){
 const f=frame(id,title),{g,L,T,W,H}=f,{image:im,left,top}=studioRaster(g,L,T,W,H),n=a.length,ns=to-from,field=studioInterpolate((i,j)=>a[i][from+j]-mid,Array.from({length:im.width},(_,i)=>clip((i+.5)*n/im.width-.5,0,n-1)),Array.from({length:im.height},(_,j)=>clip((j+.5)*ns/im.height-.5,0,ns-1)),n,ns);
 kinds[id]=lut===ramp;const look=kinds[id]?rockLook:seismicLook;studioRecolor(im,field,look.scale/level,look.lut||lut);g.putImageData(im,left,top);f.y=[1000*(t0+from*dt),1000*(t0+(to-1)*dt)];f.x=x;rule(f,{x,y:f.y,xlabel,ylabel:'Two-way time (ms)'});geo[id]=f;return f;
}
function curves(id,title,{x,y,xlabel,ylabel,lines=[],dots=[],legend=true}){
 const f=frame(id,title),{g,L,T,W,H}=f,X=v=>L+(v-x[0])/(x[1]-x[0])*W,Y=v=>T+(v-y[0])/(y[1]-y[0])*H;f.x=x;f.y=y;rule(f,{x,y,xlabel,ylabel});g.save();g.beginPath();g.rect(L,T,W,H);g.clip();
 if(y[0]*y[1]<0){g.strokeStyle=css('--line');g.beginPath();g.moveTo(L,Y(0));g.lineTo(L+W,Y(0));g.stroke()}if(x[0]*x[1]<0){g.strokeStyle=css('--line');g.beginPath();g.moveTo(X(0),T);g.lineTo(X(0),T+H);g.stroke()}
 for(const d of dots){g.fillStyle=d.colour;g.globalAlpha=d.alpha??1;for(const [a,b] of d.points){g.beginPath();g.arc(X(a),Y(b),d.size||2.5,0,7);g.fill()}g.globalAlpha=1}
 for(const l of lines){g.strokeStyle=l.colour;g.lineWidth=l.width||2;g.setLineDash(l.dash||[]);g.beginPath();let on=false;for(const [a,b] of l.points){if(b===null||!Number.isFinite(b)){on=false;continue}on?g.lineTo(X(a),Y(b)):g.moveTo(X(a),Y(b));on=true}g.stroke()}g.setLineDash([]);g.restore();
 const named=[...lines,...dots].filter(l=>l.name);if(legend&&named.length){g.font='10.5px '+css('--font');const w=Math.max(...named.map(l=>g.measureText(l.name).width))+30,left=L+W-w-6;g.fillStyle=css('--bg')||'#fff';g.globalAlpha=.88;g.fillRect(left,T+5,w,named.length*15+6);g.globalAlpha=1;g.textAlign='left';named.forEach((l,i)=>{const y=T+17+15*i;g.strokeStyle=g.fillStyle=l.colour;if(l.size){g.beginPath();g.arc(left+13,y-3.5,3.5,0,7);g.fill()}else{g.lineWidth=2;g.setLineDash(l.dash||[]);g.beginPath();g.moveTo(left+5,y-4);g.lineTo(left+21,y-4);g.stroke();g.setLineDash([])}g.fillStyle=css('--text');g.fillText(l.name,left+26,y)})}
 geo[id]=f;return Object.assign(f,{X,Y});
}
const key=(f,list)=>{const {g,L,T,H}=f;g.font='10.5px '+css('--font');g.textAlign='left';let x=L+8;const y=T+H-10,w=list.reduce((s,[t])=>s+g.measureText(t).width+28,8);g.globalAlpha=.9;g.fillStyle=css('--bg')||'#fff';g.fillRect(x-6,y-12,w,18);g.globalAlpha=1;for(const [t,c] of list){g.fillStyle='rgb('+c+')';g.fillRect(x,y-8,10,10);g.fillStyle=css('--text');g.fillText(t,x+14,y+1);x+=g.measureText(t).width+28}};
const across=f=>{const {g,L,T,W,H}=f,x=L+(sel.i+.5)/model.cols.length*W;g.strokeStyle='#111a';g.setLineDash([5,4]);g.lineWidth=1;g.beginPath();g.moveTo(x,T);g.lineTo(x,T+H);g.stroke();g.setLineDash([])};
const strong=list=>{const a=[];for(const q of list)for(let j=0;j<q.length;j+=2)if(q[j])a.push(Math.abs(q[j]));a.sort((x,y)=>x-y);return a[Math.floor(a.length*.99)]||1};
const ramp=(()=>{const a=[[33,60,120],[52,120,180],[110,185,180],[205,220,150],[245,190,95],[205,85,50]],t=new Uint8Array(768);for(let i=0;i<256;i++){const p=i/255*5,k=Math.min(4,Math.floor(p));for(let j=0;j<3;j++)t[3*i+j]=Math.round(a[k][j]+(a[k+1][j]-a[k][j])*(p-k))}return t})();
function map(){
 let lo=Infinity,hi=0;for(const col of model.cols)for(const l of col){lo=Math.min(lo,l.vp);hi=Math.max(hi,l.vp)}const ids=M.follow(model.cols,sel.i,sel.k),f=layers('slMap','Your model: click a layer to study it. P velocity '+Math.round(lo)+' to '+Math.round(hi)+' m/s',model.cols,l=>[0,1,2].map(q=>(rockLook.lut||ramp)[3*Math.round(255*(l.vp-lo)/Math.max(1,hi-lo))+q])),{g,L,T,W,H}=f,n=model.cols.length,Y=z=>T+z/model.depth*H;
 g.save();g.beginPath();g.rect(L,T,W,H);g.clip();for(const [colour,width] of [['#fff',3.5],['#111',1.4]]){g.strokeStyle=colour;g.lineWidth=width;for(const e of ['top','base']){g.beginPath();let on=false;ids.forEach((k,i)=>{if(k<0){on=false;return}const y=Y(model.cols[i][k][e]),a=L+i/n*W,b=L+(i+1)/n*W;on?g.lineTo(a,y):g.moveTo(a,y);g.lineTo(b,y);on=true});g.stroke()}}g.restore();across(f);
}

/* Experiments: fields [key, label, default, min, max, step, title] or [key, label, options] */
const experiments={
resolution:{name:'Resolution',ask:'Which layers can this survey see?',help:'Blue layers are thicker than the tuning thickness. Orange ones give one merged reflection whose strength still changes with thickness. Grey ones fall below the weakest visible reflection.',n:2,table:[0,1,4,5,8],
 fields:()=>[['freq','Peak frequency (Hz)',freq0(),2,200,.5],['Q','Absorption, quality Q',0,0,1000,1,'0 means no absorption. Sediments: 30 to 150.'],['level','Weakest visible reflection (% of strongest)',5,0,100,.5]],
 run(v){
  const o={freq:v.freq,Q:v.Q,noise:v.level/100},all=model.cols.map(c=>M.resolution(c,o)),dt=.002,ns=Math.ceil((end()+.12)/dt),section=model.cols.map(c=>M.trace(c,{freq:v.freq,Q:v.Q,dt,ns})),r=all[sel.i],q=r[sel.k],count=s=>r.filter(e=>e.state===s).length;
  return {all,section,dt,row:sel.k,
   facts:'At '+km(model.x[sel.i])+': '+count('resolved')+' layers resolved, '+count('thin')+' thin, '+count('hidden')+' hidden. '+(q.state==='edge'?'Click an inner layer for its numbers.':name()[0].toUpperCase()+name().slice(1)+' is '+m0(q.h)+' thick and '+{resolved:'resolved',thin:'thin',hidden:'hidden'}[q.state]+': tuning thickness '+fmt(q.tuning)+' m at '+fmt(q.f)+' Hz.'+(q.h<q.tuning?' It needs a peak frequency of '+fmt(q.needed)+' Hz.':'')),
   head:['Top (m)','Thickness (m)','Vp (m/s)','Peak frequency there (Hz)','Tuning thickness (m)','Needs (Hz)','Fresnel radius, unmigrated (m)','Best lateral detail (m)','Result'],rows:r.map((e,k)=>{const l=here()[k];return [Math.round(l.top),fmt(e.h,4),Math.round(l.vp),fmt(e.f),fmt(e.tuning),fmt(e.needed),Math.round(e.fresnel),fmt(e.lateral),STATE[e.state][0].split(':')[0]]})};
 },
 paint(o){const f=layers('slA','What the seismic shows of each layer',model.cols,(l,i,k)=>STATE[o.all[i][k].state][1]);across(f);key(f,['resolved','thin','hidden'].map(s=>[STATE[s][0].split(':')[0],STATE[s][1]]));across(image('slB','The section at this frequency',o.section,{dt:o.dt,level:strong(o.section)}))}},
avo:{name:'Amplitude with angle',ask:'How will a boundary look at far offsets?',help:'Exact reflection of plane P waves (Zoeppritz). Intercept and gradient are fitted from 0 to 30°. Classes after Rutherford and Williams. Click a point in the crossplot to go to its boundary.',n:3,
 fields:()=>[['max','Largest angle (°)',45,20,70,1],['freq','Peak frequency (Hz)',freq0(),2,200,.5]],
 run(v){
  const col=here(),k=Math.max(1,sel.k);if(col.length<2)throw Error('This place has no boundary.');const top=M.angles(col[k-1],col[k],v.max),base=k<col.length-1?M.angles(col[k],col[k+1],v.max):null,all=[];
  model.cols.forEach((c,i)=>{if(i%Math.ceil(model.cols.length/60)&&i!==sel.i)return;for(let q=1;q<c.length;q++){if(!c[q].vs)continue;try{const a=M.angles(c[q-1],c[q],30);all.push([a.A,a.G,i,q,a.group])}catch{}}});
  const dt=.001,t=col[k].t0,t0=Math.max(0,t-2/v.freq),ns=Math.ceil(((base?col[k+1].t0:t)+2/v.freq-t0)/dt),wave=M.pulse(v.freq),gather=Array.from({length:v.max+1},(_,a)=>M.trace(col,{freq:v.freq,dt,ns:Math.min(ns,3000),t0,angle:a,wave})),far=top.exact.findLast(r=>r!==null),groups=['I','II','III','IV'].map(g=>[g,all.filter(e=>e[4]===g&&e[2]===sel.i).length]).filter(e=>e[1]);
  return {top,base,all,gather,t0,dt,max:v.max,facts:'Top at '+m0(col[k].top)+': intercept '+fmt(top.A)+', gradient '+fmt(top.G)+(top.group?', class '+top.group:', no class: it grows with angle')+'. Its strength goes from '+fmt(Math.abs(top.exact[0]))+' to '+fmt(Math.abs(far))+(top.critical<v.max?' before the critical angle of '+Math.round(top.critical)+'°':' at '+v.max+'°')+(top.exact[0]*far<0?', and it changes sign':'')+'. Boundaries here by class: '+(groups.map(g=>g[0]+' '+g[1]).join(', ')||'none')+'.',
   head:['Angle (°)','Top, exact','Top, two terms','Base, exact'],rows:top.exact.map((r,q)=>[q,r??'',top.fit[q],base?.exact[q]??''])};
 },
 paint(o){
  const pts=a=>a.map((r,q)=>[q,r]),shown=[...o.top.exact,...o.top.fit,...(o.base?.exact||[])].filter(r=>r!==null&&Math.abs(r)<1),hi=Math.max(...shown,.01),lo=Math.min(...shown,-.01),pad=.08*(hi-lo);
  curves('slA','Reflection of top and base',{x:[0,o.max],y:[hi+pad+.18*(hi-lo),lo-pad],xlabel:'Angle of incidence (°)',ylabel:'Reflection',lines:[{points:pts(o.top.exact),colour:BLUE,name:'Top, exact'},{points:pts(o.top.fit),colour:BLUE,dash:[5,4],width:1.4,name:'Top, two terms'},...(o.base?[{points:pts(o.base.exact),colour:ORANGE,name:'Base, exact'}]:[])]});
  const s=e=>e.map(Math.abs).sort((a,b)=>a-b)[Math.floor(.98*(e.length-1))]||.1,A=1.15*Math.max(s(o.all.map(e=>e[0])),Math.abs(o.top.A)),G=1.15*Math.max(s(o.all.map(e=>e[1])),Math.abs(o.top.G)),f=curves('slB','Every boundary of the line',{x:[-A,A],y:[G,-G],xlabel:'Intercept',ylabel:'Gradient',dots:[{points:o.all,colour:'#8895a3',alpha:.45},{points:o.all.filter(e=>e[2]===sel.i),colour:BLUE,size:3.2,name:'At this place'},{points:[[o.top.A,o.top.G]],colour:ORANGE,size:6,name:'Selected top'}]});
  f.g.font='600 11px '+css('--font');f.g.fillStyle=css('--muted');f.g.textAlign='center';for(const [t,x,y] of [['Class I',.55*A,-.88*G],['III',-.55*A,-.88*G],['IV',-.75*A,.8*G],['II',0,-.88*G]])f.g.fillText(t,f.X(x),f.Y(y));
  image('slC','Angle gather',o.gather,{dt:o.dt,t0:o.t0,level:strong(o.gather),x:[0,o.max],xlabel:'Angle of incidence (°)'});
 }},
fluids:{name:'Fluid change',ask:'Would gas, oil or CO₂ in this layer show?',help:'Gassmann replacement of brine in the selected layer, above the contact. The rock frame stays the same and the fluids mix evenly. The noise is what remains between two surveys when nothing changes.',n:3,
 fields:()=>[['fluid','New fluid',[['gas','Gas'],['oil','Oil'],['co2','CO₂, dense']]],['saturation','Saturation (%)',80,1,100,1],['porosity','Porosity (%)','',2,60,.5,'Empty: from the density of the layer'],['contact','Contact depth (m)','',0,1e5,1,'Fluid fills the layer above this depth. Empty: 60% of the way down its top.'],['noise','Noise between surveys, NRMS (%)',10,0,200,1],['freq','Peak frequency (Hz)',freq0(),2,200,.5]],
 run(v){
  const ids=M.follow(model.cols,sel.i,sel.k),o={fluid:v.fluid,saturation:v.saturation/100,porosity:(v.porosity||0)/100},l=layer(),q=M.replace(l,o),tops=model.cols.flatMap((c,i)=>ids[i]<0?[]:[c[ids[i]].top]),up=Math.min(...tops),down=Math.max(...tops),contact=v.contact??(down-up>5?up+.6*(down-up):Math.max(...model.cols.flatMap((c,i)=>ids[i]<0?[]:[c[ids[i]].base]))),after=M.fill(model.cols,ids,contact,o),filled=after.filter((c,i)=>c!==model.cols[i]).length;if(!filled)throw Error('The contact at '+m0(contact)+' lies above the layer. Its top is at '+m0(up)+'.');
  const dt=.002,times=model.cols.flatMap((c,i)=>ids[i]<0?[]:[c[ids[i]].t0,c[ids[i]].t0+2*(c[ids[i]].base-c[ids[i]].top)/c[ids[i]].vp]),t0=Math.max(0,Math.min(...times)-.12),ns=Math.ceil((Math.max(...times)+.25-t0)/dt),wave=M.pulse(v.freq),make=cs=>cs.map(c=>M.trace(c,{freq:v.freq,dt,ns,t0,wave})),a=make(model.cols),b=make(after),size=M.rms(a)*v.noise/100/Math.SQRT2,n1=M.noise(a.length,ns,dt,v.freq,1),n2=M.noise(a.length,ns,dt,v.freq,2),first=a.map((t,i)=>t.map((x,j)=>x+size*n1[i][j])),second=b.map((t,i)=>t.map((x,j)=>x+size*n2[i][j])),diff=second.map((t,i)=>t.map((x,j)=>x-first[i][j]));
  const at=after.findIndex((c,i)=>c!==model.cols[i]&&i>=sel.i),i=after[sel.i]!==model.cols[sel.i]?sel.i:at<0?after.findIndex((c,i)=>c!==model.cols[i]):at,shift=1000*(after[i].at(-1).t0-model.cols[i].at(-1).t0),inside=a.map((_,i)=>i).filter(i=>after[i]!==model.cols[i]),signal=M.nrms(inside.map(i=>a[i]),inside.map(i=>b[i])).reduce((s,x)=>s+x,0)/inside.length,level=strong(first);
  return {first,second,diff,dt,t0,level,contact,ids,facts:'Porosity '+Math.round(100*q.phi)+' %. P velocity '+pct(q.vp/l.vp-1)+', density '+pct(q.rho/l.rho-1)+', impedance '+pct(q.vp*q.rho/l.vp/l.rho-1)+'. Reflections below move by '+shift.toFixed(1)+' ms. Contact at '+m0(contact)+', '+Math.round(filled*model.step)+' m wide. Change '+Math.round(signal)+' % NRMS against '+fmt(v.noise)+' % noise: '+(signal>2*v.noise?'clearly visible.':signal>v.noise?'visible, but close to the noise.':'lost in the noise.'),
   head:['Distance (m)','NRMS of the fluid change (%)','Filled'],rows:M.nrms(a,b).map((x,i)=>[Math.round(model.x[i]),x,after[i]!==model.cols[i]?1:0])};
 },
 paint(o){for(const [id,t,a] of [['slA','Before',o.first],['slB','After',o.second],['slC','Difference, same scale',o.diff]])across(image(id,t,a,{dt:o.dt,t0:o.t0,level:o.level}))}},
velocity:{name:'Velocity analysis',ask:'Would picked velocities give the true ones?',help:'A gather over the layers below the marked place, as if they were flat. Click the semblance to add a pick, click a pick again to remove it. Interval velocities follow Dix.',n:4,
 fields:()=>[['freq','Peak frequency (Hz)',freq0(),2,200,.5],['max','Largest offset (m)',Math.round(Math.min(6000,Math.max(500,.8*model.depth))/100)*100,100,30000,50],['noise','Noise (% of signal)',20,0,500,5],['stretch','Stretch mute (%)',50,5,300,5]],
 run(v){
  const col=M.simplify(here(),70),dt=.004*Math.min(1,25/v.freq),ns=Math.ceil((col.at(-1).t0+.15)/dt);if(col.length<2)throw Error('This place has no reflection.');const g=M.gather(col,{freq:v.freq,dt,ns,max:v.max,count:49}),true1=M.rmsVelocity(col),size=M.rms(g)*v.noise/100,noise=M.noise(49,ns,dt,v.freq,3);g.forEach((a,i)=>a.forEach((x,j)=>{a[j]=x+size*noise[i][j]}));
  const speeds=true1.map(e=>e[1]),lo=Math.max(300,.75*Math.min(...speeds)),hi=1.3*Math.max(...speeds),o={dt,max:v.max,stretch:v.stretch/100},s=M.semblance(g,{...o,lo,hi,count:91,step:2}),id=[sel.i,JSON.stringify(v)].join(),auto=M.picks(s,g,dt),list=edited?.id===id?edited.list:auto,flat=list.length?M.correct(g,list,o):g.map(a=>new Float32Array(a.length)),real=list.map(([t])=>M.between(true1,t)),dix=M.dix(list),err=list.length?Math.sqrt(list.reduce((e,[,u],i)=>e+(u/real[i]-1)**2,0)/list.length):0;
  const worst=(a,b)=>{let k=0,d=-1;a.forEach(([,,u],i)=>{const e=Number.isFinite(u)?Math.abs(u/b[i][2]-1):Infinity;if(e>d){d=e;k=i}});const [t0,t1,u]=a[k];return 'The interval velocity is worst from '+Math.round(1000*t0)+' to '+Math.round(1000*t1)+' ms: '+(Number.isFinite(u)?Math.round(u)+' m/s, '+pct(u/b[k][2]-1)+'.':'the picks allow none.')};
  // True interval velocity over the same times, from the RMS velocities of the model.
  const exact=M.dix(list.map(([t],i)=>[t,real[i]]));
  return {col,g,s,flat,list,dt,true1,dix,id,max:v.max,lo,hi,facts:list.length?list.length+' picks. RMS velocities are within '+(100*err).toFixed(1)+' % of the true ones. '+worst(dix,exact):'No clear pick. Lower the noise, use longer offsets, or click the semblance.',
   head:['Time (ms)','Picked RMS (m/s)','True RMS (m/s)','Dix interval (m/s)','True interval (m/s)'],rows:list.map(([t,u],i)=>[1000*t,u,real[i],Number.isFinite(dix[i][2])?dix[i][2]:'',exact[i][2]])};
 },
 paint(o){
  const level=strong(o.g),x=[0,o.max/1000],ms=1000*(o.g[0].length-1)*o.dt,line=(f,list,colour,dash,dots)=>{const {g,L,T,W,H}=f,X=v=>L+(v-o.lo)/(o.hi-o.lo)*W,Y=t=>T+1000*t/ms*H;g.save();g.beginPath();g.rect(L,T,W,H);g.clip();g.strokeStyle=colour;g.lineWidth=2;g.setLineDash(dash);g.beginPath();list.forEach(([t,v],i)=>i?g.lineTo(X(v),Y(t)):g.moveTo(X(v),Y(t)));g.stroke();g.setLineDash([]);if(dots)for(const [t,v] of list){g.beginPath();g.arc(X(v),Y(t),4.5,0,7);g.fillStyle='#fff';g.fill();g.stroke()}g.restore()};
  image('slA','Gather',o.g,{dt:o.dt,level,x,xlabel:'Offset (km)'});
  const f=image('slB','Semblance: dashed true, dots picked',Array.from({length:o.s.count},(_,k)=>o.s.data.subarray(k*o.s.nt,(k+1)*o.s.nt)),{dt:o.dt*o.s.step,level:.5,mid:.5,x:[o.lo,o.hi],xlabel:'RMS velocity (m/s)',lut:ramp});line(f,o.true1,'#fff',[6,4]);line(f,o.list,'#111',[],true);
  image('slC','Corrected with the picks',o.flat,{dt:o.dt,level,x,xlabel:'Offset (km)'});
  const step=[],guess=[];for(const l of o.col)step.push([l.vp,1000*l.t0],[l.vp,1000*(l.t0+2*(l.base-l.top)/l.vp)]);for(const [a,b,u] of o.dix)guess.push([u,1000*a],[u,1000*b]);const all=[...step,...guess].map(e=>e[0]).filter(Number.isFinite),a=Math.min(...all),b=Math.max(...all);curves('slD','Interval velocity',{x:[a-.05*(b-a)-20,b+.05*(b-a)+20],y:[0,ms],xlabel:'Interval velocity (m/s)',ylabel:'Two-way time (ms)',lines:[{points:step.map(p=>p),colour:'#6d7a88',width:1.6,name:'Model'},{points:guess.map(([u,t])=>[Number.isFinite(u)?u:0,t]),colour:ORANGE,name:'From the picks'}]});
 }},
inversion:{name:'Impedance',ask:'How well can rock be recovered from the seismic?',help:'The section is modelled, noise is added, and every trace is inverted on its own. The low frequencies come from the model, as they would come from wells. A wrong wavelet shows what a poor well tie costs.',n:4,
 fields:()=>[['freq','Peak frequency (Hz)',freq0(),4,150,.5],['noise','Noise (% of signal)',15,0,300,5],['low','Low frequencies from wells below (Hz)',4,1,20,.5],['phase','Wavelet phase error (°)',0,-180,180,5],['shape','Wavelet frequency error (%)',0,-50,100,5]],
 run(v){
  const dt=Math.min(.004,.1/v.freq),ns=Math.min(900,Math.ceil((end()+.08)/dt)),step=Math.ceil(model.cols.length/90),ids=model.cols.map((_,i)=>i).filter(i=>i%step===0),cols=ids.map(i=>model.cols[i]),wave=M.pulse(v.freq),truth=cols.map(c=>M.logImpedance(c,dt,ns)),low=truth.map(a=>M.lowpass(a,dt,v.low));
  const clean=cols.map(c=>M.trace(c,{freq:v.freq,dt,ns,wave})),size=M.rms(clean)*v.noise/100,noise=M.noise(cols.length,ns,dt,v.freq,5),data=clean.map((a,i)=>a.map((x,j)=>x+size*noise[i][j])),used=M.pulse(v.freq*(1+v.shape/100),v.phase),damp=.002+.12*(v.noise/100)**2/(1+(v.noise/100)**2)*10,got=data.map((a,i)=>M.invert(a,low[i],{dt,wave:used,damp,steps:30})),k=ids.reduce((b,i,q)=>Math.abs(i-sel.i)<Math.abs(ids[b]-sel.i)?q:b,0);
  const detail=a=>a.map((t,i)=>t.map((x,j)=>x-low[i][j])),r=M.correlation(detail(got),detail(truth)),err=(a)=>{let e=0,n=0;a.forEach((t,i)=>t.forEach((x,j)=>{e+=Math.abs(Math.exp(x-truth[i][j])-1);n++}));return e/n},e1=err(got),e0=err(low);
  return {truth,low,got,data,dt,k,facts:'Average impedance error '+(100*e1).toFixed(1)+' %, against '+(100*e0).toFixed(1)+' % for the low frequencies alone. Detail above '+fmt(v.low)+' Hz matches the model with a correlation of '+r.toFixed(2)+'. '+(e1>=e0?'With these settings the seismic makes the estimate worse.':r>.8?'The layering is recovered well.':r>.5?'Main layers are right, fine ones are not.':'Little of the layering is reliable.'),
   head:['Time (ms)','True impedance (km/s·g/cm³)','Recovered','Low frequencies'],rows:Array.from(truth[k],(x,j)=>[1000*j*dt,Math.exp(x)/1000,Math.exp(got[k][j])/1000,Math.exp(low[k][j])/1000])};
 },
 paint(o){
  let lo=Infinity,hi=-Infinity;for(const a of o.truth)for(const x of a){lo=Math.min(lo,x);hi=Math.max(hi,x)}const mid=(lo+hi)/2,level=Math.max(.01,(hi-lo)/2),opt={dt:o.dt,lut:ramp,mid,level};across(image('slA','Seismic with noise',o.data,{dt:o.dt,level:strong(o.data)}));across(image('slB','True impedance',o.truth,opt));across(image('slC','Recovered impedance, same colours',o.got,opt));
  const pts=a=>Array.from(a[o.k],(x,j)=>[Math.exp(x)/1000,1000*j*o.dt]),all=[...pts(o.truth),...pts(o.got)].map(e=>e[0]),a=Math.min(...all),b=Math.max(...all);curves('slD','At the marked place',{x:[a-.04*(b-a),b+.04*(b-a)],y:[0,1000*o.dt*(o.truth[0].length-1)],xlabel:'Impedance (km/s·g/cm³)',ylabel:'Two-way time (ms)',lines:[{points:pts(o.truth),colour:'#6d7a88',width:1.6,name:'True'},{points:pts(o.low),colour:GREEN,dash:[5,4],width:1.4,name:'Low frequencies'},{points:pts(o.got),colour:ORANGE,name:'Recovered'}]});
 }},
anisotropy:{name:'Anisotropy',ask:'What goes wrong if shale is treated as isotropic?',help:'VTI: the same speed in every horizontal direction, another one vertically. Values start from the model where it is anisotropic. Shales: epsilon 0.1 to 0.3, delta 0 to 0.15.',n:2,
 fields:()=>{const l=layer(),on=l.eps||l.delta;return [['eps','Epsilon',on?l.eps:.15,-.2,1,.01],['delta','Delta',on?l.delta:.06,-.2,1,.01]]},
 run(v){
  const l=layer();if(!l.vs)throw Error('This layer is water. Click a rock layer.');const m={vp:l.vp,vs:l.vs,eps:v.eps,delta:v.delta},iso={...m,eps:0,delta:0},q=M.moveout(m),h=l.base-l.top,wave=(p,s)=>Array.from({length:181},(_,i)=>M.ray(p,(i-90)*Math.PI/180,s)),t=2*h/l.vp,far=q.rows.at(-1)[3]*h*1000;
  return {q,h,P:wave(m),S:wave(m,true),P0:wave(iso),S0:wave(iso,true),facts:'In '+name()+': moveout velocity '+Math.round(q.vn)+' m/s against a vertical '+Math.round(l.vp)+' m/s, so depths from seismic velocities are '+pct(q.mistie)+' off, or '+(q.mistie>0?'+':'')+fmt(q.mistie*h)+' m over this layer. Horizontal velocity '+Math.round(l.vp*Math.sqrt(1+2*v.eps))+' m/s. Eta '+fmt(q.eta)+': at an offset of 2.5 times the depth a hyperbola misses by '+far.toFixed(1)+' ms.',
   head:['Offset / thickness','Time (ms)','Hyperbola (ms)','Left over (ms)'],rows:q.rows.map(r=>[r[0],...r.slice(1).map(x=>1000*h*x)])};
 },
 paint(o){
  const r=1.08*Math.max(...[...o.P,...o.P0].map(p=>Math.hypot(...p))),c=$('slA'),w=Math.max(100,c.clientWidth-64),h=Math.max(80,c.clientHeight-54),k=Math.min(w/2,h),pts=a=>a.map(([x,z])=>[x/1000,z/1000]),X=r*w/2/k/1000,Z=r*h/k/1000;
  curves('slA','Wavefronts one second after a shot',{x:[-X,X],y:[0,Z],xlabel:'Distance (km)',ylabel:'Depth (km)',lines:[{points:pts(o.P0),colour:BLUE,dash:[5,4],width:1.3,name:'P, isotropic'},{points:pts(o.P),colour:BLUE,name:'P'},{points:pts(o.S0),colour:ORANGE,dash:[5,4],width:1.3,name:'SV, isotropic'},{points:pts(o.S),colour:ORANGE,name:'SV'}]});
  const p=o.q.rows.map(r=>[r[0],1000*o.h*r[3]]),a=Math.min(0,...p.map(e=>e[1])),b=Math.max(0,...p.map(e=>e[1])),d=Math.max(.05,b-a);curves('slB','Moveout left after a hyperbolic correction',{x:[0,2.5],y:[b+.1*d,a-.1*d],xlabel:'Offset / thickness',ylabel:'Time left (ms)',lines:[{points:p,colour:BLUE}]});
 }}
};

/* Window */
function settings(){const v={};for(const e of $('slFields').querySelectorAll('input,select')){if(e.localName==='select'){v[e.dataset.key]=e.value;continue}if(!e.value&&!e.required){v[e.dataset.key]=null;continue}if(!e.value||!e.checkValidity())throw Error('Check '+e.parentElement.firstChild.textContent.toLowerCase()+'.');v[e.dataset.key]=Number(e.value)}return v}
function fields(){
 const e=experiments[which],kept=values[which]||{};$('slFields').replaceChildren(...e.fields().map(([k,label,def,min,max,step,title])=>{const l=document.createElement('label');l.className='wide';l.append(label);if(title)l.title=title;let i;if(Array.isArray(def)){i=document.createElement('select');for(const [v,t] of def)i.add(new Option(t,v));if(kept[k])i.value=kept[k]}else{i=document.createElement('input');Object.assign(i,{type:'number',min,max,step:'any',required:def!==''});i.value=kept[k]??def;if(def==='')i.placeholder='Automatic'}i.dataset.key=k;i.id='sl_'+k;l.append(i);return l}));
 $('slHelp').textContent=e.help;for(const b of $('slList').children)b.setAttribute('aria-pressed',b.dataset.lab===which);$('slPicks').hidden=which!=='velocity';$('slGrid').dataset.n=e.n;CV.forEach((id,i)=>{$(id).hidden=i>=e.n});$('slTableBox').hidden=!e.table;$('slGrid').classList.toggle('slTabled',!!e.table);
}
function table(){const e=experiments[which],t=$('slTable');t.replaceChildren();if(!e.table||!out)return;const h=t.createTHead().insertRow();for(const s of e.table.map(k=>out.head[k])){const c=document.createElement('th');c.textContent=s;h.append(c)}const b=t.createTBody();out.rows.forEach((r,k)=>{const row=b.insertRow();row.setAttribute('aria-selected',k===out.row);for(const v of e.table.map(k=>r[k]))row.insertCell().textContent=v;row.onclick=()=>{sel.k=k;run()}});b.rows[out.row]?.scrollIntoView({block:'nearest'})}
function say(t,bad){$('slFacts').textContent=t;$('slFacts').classList.toggle('rsBad',!!bad)}
function draw(){if(!box.open||!model)return;map();if(out)experiments[which].paint(out);else for(const id of CV)if(!$(id).hidden)frame(id,'')}
function run(){
 clearTimeout(timer);out=null;$('slRead').textContent='';if(!model)return;
 try{values[which]=settings();out=experiments[which].run(values[which]);say(out.facts)}catch(e){say(e.message,true)}
 table();draw();$('slCsv').disabled=$('slPng').disabled=!out;
}
const later=()=>{clearTimeout(timer);timer=setTimeout(run,90)};
function choose(k){if(which!==k)which=k;fields();run()}
for(const [k,e] of Object.entries(experiments)){const b=document.createElement('button'),t=document.createElement('b'),q=document.createElement('span');b.type='button';b.dataset.lab=k;t.textContent=e.name;q.textContent=e.ask;b.append(t,q);b.onclick=()=>choose(k);$('slList').append(b)}
const place=(id,e)=>{const f=geo[id];if(!f)return null;const p=studioPlotPointer($(id),e),u=(p.x-f.L)/f.W,v=(p.y-f.T)/f.H;return u>=0&&u<1&&v>=0&&v<1?{u,v,f}:null};
function pick(id,p){const i=Math.floor(p.u*model.cols.length),k=M.at(model.cols[i],p.v*model.depth);return {i,k,l:model.cols[i][k]}}
$('slMap').onclick=e=>{const p=place('slMap',e);if(!p)return;const {i,k}=pick('slMap',p);sel={i,k};if(which==='anisotropy'){delete values.anisotropy;fields()}if(which==='fluids'&&$('sl_contact'))$('sl_contact').value='';run()};
$('slMap').onpointermove=$('slA').onpointermove=e=>{const id=e.currentTarget.id;if(id==='slA'&&which!=='resolution'||!model)return;const p=place(id,e);if(!p){$('slRead').textContent='';return}const {i,l}=pick(id,p);$('slRead').textContent=km(model.x[i])+', '+m0(p.v*model.depth)+': layer '+m0(l.top)+' to '+m0(l.base)+', Vp '+Math.round(l.vp)+' m/s, Vs '+Math.round(l.vs)+' m/s, density '+fmt(l.rho)+' g/cm³'};
$('slA').onclick=e=>{if(which==='resolution'){const p=place('slA',e);if(p){const {i,k}=pick('slA',p);sel={i,k};run()}}};
$('slB').onclick=e=>{
 if(which==='avo'&&out){const f=geo.slB,p=studioPlotPointer($('slB'),e);let best=null,d=14;for(const q of out.all){const r=Math.hypot(f.X(q[0])-p.x,f.Y(q[1])-p.y)-(q[2]===sel.i?3:0);if(r<d){d=r;best=q}}if(best){sel={i:best[2],k:best[3]};run()}}
 if(which==='velocity'&&out){const p=place('slB',e);if(!p)return;const T=(out.g[0].length-1)*out.dt,t=p.v*T,v=out.lo+p.u*(out.hi-out.lo),near=out.list.findIndex(([a,b])=>Math.hypot((a-t)/T*p.f.H,(b-v)/(out.hi-out.lo)*p.f.W)<9),list=out.list.map(q=>q.slice());if(near>=0)list.splice(near,1);else if(t>.02)list.push([t,v]);edited={id:out.id,list:list.sort((a,b)=>a[0]-b[0])};run()}
};
$('slPicks').onclick=()=>{edited=null;run()};$('slForm').onsubmit=e=>e.preventDefault();$('slForm').addEventListener('input',later);
$('slLine').onchange=()=>{const c=D.c,row=Math.round((num('slLine')-c.il)/c.step);if(!(row>=0&&row<c.ny))return say('Enter an inline from '+c.il+' to '+(c.il+(c.ny-1)*c.step)+'.',true);load(row);values={};fields();run()};
for(const type of ['input','change'])box.addEventListener(type,e=>e.stopPropagation());
$('slClose').onclick=()=>box.close();new ResizeObserver(()=>draw()).observe(box);
$('slCsv').onclick=()=>download('lab-'+which+'.csv',[[out.head,...out.rows].map(r=>r.map(v=>/[",]/.test(String(v))?'"'+v+'"':v).join(',')).join('\n')+'\n'],'text/csv');
// The model, the finding and the plots in one picture.
$('slPng').onclick=()=>{
 const all=[$('slMap'),...CV.map($).filter(c=>!c.hidden)],s=all[0].width/all[0].clientWidth,area=$('slMap').parentElement.getBoundingClientRect(),cv=document.createElement('canvas'),g=cv.getContext('2d');cv.width=Math.round(area.width*s);cv.height=Math.round(area.height*s);g.fillStyle=css('--bg')||'#fff';g.fillRect(0,0,cv.width,cv.height);
 for(const c of all){const r=c.getBoundingClientRect();g.drawImage(c,(r.left-area.left)*s,(r.top-area.top)*s,r.width*s,r.height*s)}const r=$('slFacts').getBoundingClientRect();g.scale(s,s);g.fillStyle=css('--text');g.font='11.5px '+css('--font');let x=12,y=r.top-area.top+20;for(const w of $('slFacts').textContent.split(' ')){const d=g.measureText(w+' ').width;if(x+d>area.width-12){x=12;y+=19}g.fillText(w,x,y);x+=d}
 cv.toBlob(b=>download('lab-'+which+'.png',[b],'image/png'));
};
document.addEventListener('seismodel-generated',()=>{if(box.open&&D&&D!==owner)start()});
function start(){
 out=null;values={};if(!D||busy){model=null;say(D?'Wait until the model is up to date, then open the lab again.':'Generate a model first.',true);return}
 try{const c=D.c,row=clip(Math.round(num('iy')||0),0,c.ny-1);$('slLineRow').parentElement.hidden=c.ny<2;$('slLine').value=c.il+row*c.step;$('slLine').step=c.step;studioCheckAllocation(220*4096,'Scientific lab');load(row);choose(which)}catch(e){model=null;say(e.message,true)}
}
return {open(k){if(k&&experiments[k])which=k;if(!box.open)box.showModal();if(owner!==D||!model)start();else choose(which)},get out(){return out},get model(){return model},get selected(){return sel},select(i,k){sel={i,k};run()}};
})();
window.studioModelLab=studioModelLab;

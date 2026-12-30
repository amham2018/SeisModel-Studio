/* Basin through time: grows a basin from a river, a sinking floor and a moving sea, shows it as a movie, and makes it the earth of the project. */
const studioBasin=(()=>{
'use strict';
const K=studioKit,F=K.field,B=earthModels.basin,R=earthModels.rocks,look=studioLook(()=>W.redraw(),{name:'Palette'});let run=null,job=0,playing=0,cache=null,made=null;
const shared=[['btTime','time',v=>v*1000,'Time span (million years)',{min:.5,max:30}],['btSupply','supply',v=>v,'Sediment (km³ per million years and km of coast)',{min:.02,max:60}],['btSand','sand',v=>v/100,'Sand in it (%)',{min:5,max:90}],['btDeep','deep',v=>v,'Depth of the basin at the start (m)',{min:50,max:3000}],['btSagL','sag0',v=>v,'Sinking at the land side (m per million years)',{min:0,max:600}],['btSagR','sag1',v=>v,'Sinking at the sea side',{min:0,max:600}]],
 seas=[['btRise','rise',v=>v,'Rise over the whole time (m)',{min:-400,max:800}],['btA1','a1',v=>v,'Long swing (m)',{min:0,max:250}],['btP1','p1',v=>v*1000,'every (million years)',{min:.1,max:20}],['btA2','a2',v=>v,'Short swing (m)',{min:0,max:150}],['btP2','p2',v=>v*1000,'every (million years)',{min:.02,max:5}],['btSalt','salt',v=>v,'Salt below the basin (m)',{min:0,max:3000,hint:'0: none'}],['btFlow','flow',v=>v,'How easily the salt flows',{min:.02,max:20,hint:'1 is a viscosity of 5·10¹⁸ Pa s'}],['btReef','carbonate',v=>v,'Growth of limestone (m per million years)',{min:0,max:600,hint:'In shallow clear water. 0: none'}]],back={time:1/1000,p1:1/1000,p2:1/1000,sand:100},all=[...shared,...seas];
const number=([id,,,label,o])=>F.number(id,label,'',o);
const W=K.dialog({id:'basinWindow',title:'Basin through time',tabs:[['section','Section'],['block','3D block'],['chart','Time chart'],['map','Map'],['seismic','Seismic']],
 side:F.head('Start from')+F.grid(F.choice('btKind','Kind of basin',Object.entries(B.recipes).map(([k,r])=>[k,r.name]),{wide:true}))+F.note('btText')+F.grid(F.choice('btShape','Shape',[['line','Line'],['volume','Volume, with a wandering river']],{wide:true}),F.number('btLength','Length (km)',40,{min:5,max:200}),F.number('btWidth','Width (km)',24,{min:4,max:200}))+
  F.head('River and basin')+F.grid(...shared.map(number))+F.head('Sea level')+F.grid(...seas.filter(v=>!/btSalt|btFlow|btReef/.test(v[0])).map(number))+F.head('Salt and limestone')+F.grid(...seas.filter(v=>/btSalt|btFlow|btReef/.test(v[0])).map(number))+F.grid(F.number('btSeed','Variation',1,{min:1,max:9999,step:1}))+F.button('btRun','Grow the basin',{main:true}),
 view:F.button('btPlay','Play')+F.slide('btAt','Time',{min:0,max:219,value:219})+'<span data-in="section block" class="btCut">'+F.choice('btFace','Show',[['rocks','Rocks'],['seismic','Seismic']])+'</span><span data-in="block" class="btCut">'+F.slide('btCut','Cut',{min:0,max:100,value:0})+'</span><span data-in="seismic"></span>',
 main:'<div data-in="section" class="btStack">'+F.plot('btSection','Section of the basin')+F.plot('btSea','Sea level through time')+'</div><div data-in="block" class="btStack">'+F.plot('btBlock','Basin as a block')+F.plot('btSeaBlock','Sea level through time')+'</div><div data-in="chart" class="skPair skOne">'+F.plot('btChart','Chart of time and distance')+'</div><div data-in="map" class="skPair skOne">'+F.plot('btMap','Map of the coast')+'</div><div data-in="seismic" class="btStack btTwo">'+F.plot('btSeis','Seismic of the basin')+F.plot('btRock','Rocks of the basin')+'</div>',
 foot:F.button('btMovie','Make a movie')+F.button('btSave','Save the chart (CSV)')+F.button('btUse','Use as my earth',{main:true})});
$('btPlay').parentNode.classList.add('btView');
const css=r=>{const v=studioEarthLibrary.color(r).map(v=>Math.round(255*v));return v[0]+v[1]+v[2]<110?v.map(q=>q+40):v},SEA=[122,168,205],AIR=()=>K.paper?[255,255,255]:document.documentElement.dataset.theme==='dark'?[30,36,40]:[240,243,241],tones=()=>{const t=R.map((_,i)=>css(i));t[0]=SEA;return t};
function show(key){const o={...B.defaults,...B.recipes[key].o};for(const [id,k] of all)$(id).value=+(o[k]*(back[k]||1)).toPrecision(5);$('btText').textContent=B.recipes[key].text;$('btWidth').closest('label').hidden=$('btShape').value!=='volume'}
function settings(){const o={...B.recipes[$('btKind').value].o};for(const [id,k,f] of all)o[k]=f(K.read(id));o.L=K.read('btLength')*1000;o.W=$('btShape').value==='volume'?K.read('btWidth')*1000:0;o.seed=K.read('btSeed');if(o.W&&(o.L/o.W>8||o.W/o.L>2))throw Error('The width must be between an eighth and twice the length.');return o}
async function start(){
 stop();const o=settings(),me=++job,alive=()=>me===job&&W.box.open;$('btRun').disabled=true;
 try{W.say('The basin fills…');const b=await K.slices(B.grow(o),{alive,tell:v=>W.say('The basin fills, '+Math.round(100*v)+' %')});if(!alive())return;run=b;cache=null;made=null;$('btAt').max=b.nt-1;$('btAt').value=b.nt-1;W.say(sum());if(W.tab==='seismic')await sound()}finally{if(me===job)$('btRun').disabled=false;W.redraw()}
}
const now=()=>Math.min(run.nt-1,Number($('btAt').value)),row=()=>run.ny>1?Math.round((run.ny-1)/2):0,Myr=k=>(k+1)*run.dt/1000;
function sum(){const b=run,c=b.shore,far=Math.max(...c)/1000,end=c.at(-1)/1000,m=new Float64Array(b.nt+1);let thick=0;for(let i=0;i<b.nx;i++){B.column(b,row()*b.nx+i,b.nt-1,m);thick=Math.max(thick,m[b.nt]-m[0])}return 'Up to '+Math.round(thick)+' m of sediment. The coast ends '+K.fmt(end)+' km from the land side and was out at '+K.fmt(far)+' km.'}
/* Section after a step. The rows of pixels are cells. */
function section(to,w,h){
 const b=run;if(cache&&cache.b===b&&cache.w===w&&cache.h===h&&cache.to===to)return cache;
 const deep=cache?.b===b&&cache.span||(()=>{let t=-1e9,l=1e9;for(let k=0;k<b.nt;k+=Math.ceil(b.nt/12)){const f=B.frame(b,k);t=Math.max(t,f.top);l=Math.min(l,f.base)}const f=B.frame(b,b.nt-1);return {top:Math.max(t,f.top)+15,base:Math.min(l,f.base)-60}})();
 const m=new Float64Array(b.nt+1),rock=new Uint8Array(w*h),layer=new Int16Array(w*h),dz=(deep.top-deep.base)/h;for(let x=0;x<w;x++)B.fill(b,x/(w-1)*(b.nx-1),row(),to,deep.top,dz,h,m,rock.subarray(x*h,(x+1)*h),layer.subarray(x*h,(x+1)*h));
 return cache={b,w,h,to,rock,layer,span:deep,top:deep.top,base:deep.base};
}
function drawSection(cv='btSection',to=now()){
 const b=run,q=section(to,520,300),t=tones(),air=AIR(),f=K.plot(cv,(echoes()?'Seismic at '+tuned()+' Hz after ':'After ')+Myr(to).toFixed(2)+' million years',{x:[0,b.o.L/1000],y:[q.top,q.base],xlabel:'Distance from the land side (km)',ylabel:'Height above the first sea level (m)',R:14,L:64});
 const old=v=>v.map((c,i)=>Math.round(.55*c+.45*[110,115,118][i]));let sound=null;if(echoes()){sound=new Uint8Array(3*q.w*q.h);const say=voice(),dz=(q.top-q.base)/q.h;for(let x=0;x<q.w;x++)sound.set(say(q.rock.subarray(x*q.h,(x+1)*q.h),q.layer.subarray(x*q.h,(x+1)*q.h),dz,q.h,!x),3*x*q.h)}K.cells(f,q.w,q.h,(i,j)=>{const k=i*q.h+q.h-1-j,l=q.layer[k];if(sound&&l!==-2&&l!==-1)return sound.subarray(3*k,3*k+3);return l===-2?air:l===-3?old(t[q.rock[k]]):t[q.rock[k]]},true);
 // Lines of equal age, one for every tenth of the run, and the level of the sea.
 const m=new Float64Array(b.nt+1),cols=[];for(let i=0;i<b.nx;i+=1){B.column(b,row()*b.nx+i,to,m);cols.push(Float32Array.from(m))}
 f.inside(c=>{c.strokeStyle='#1118';c.lineWidth=.8;if(!sound)for(let k=Math.round(b.nt/12);k<=to;k+=Math.round(b.nt/12)){c.beginPath();cols.forEach((v,i)=>c[i?'lineTo':'moveTo'](f.X(i*b.dx/1000),f.Y(v[k])));c.stroke()}
  c.strokeStyle='#1f6fb5';c.lineWidth=1.6;c.setLineDash([7,4]);c.beginPath();c.moveTo(f.L,f.Y(b.level[to]));c.lineTo(f.L+f.W,f.Y(b.level[to]));c.stroke();c.setLineDash([]);c.strokeStyle='#111';c.lineWidth=1.4;c.beginPath();cols.forEach((v,i)=>c[i?'lineTo':'moveTo'](f.X(i*b.dx/1000),f.Y(v[to+1])));c.stroke()});
 f.axes();if(sound)K.names(f,[['Harder below','rgb(190,25,15)'],['Softer below','rgb(15,25,190)']]);else legend(f,q.rock,q.layer);
}
function legend(f,rock,layer){const n=new Map(),salt=R.indexOf('Salt');for(let i=0;i<rock.length;i+=5)if(layer[i]>=0||layer[i]===-3&&rock[i]===salt)n.set(rock[i],(n.get(rock[i])||0)+1);const t=tones();K.names(f,[...n].filter(([,c])=>c>20).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([r])=>[R[r],'rgb('+t[r]+')']))}
/* Seismic of the moment. Three columns are averaged, and one level serves the whole run, so bright stays bright. */
const echoes=()=>$('btFace').value==='seismic',tuned=()=>Math.round(K.clip(60000/(spanOf(run).top-spanOf(run).base),12,60));
function voice(raw){const hz=tuned(),past=[],rgb=[];let loud=run.loud;if(!raw&&!loud){const s=spanOf(run),h=220,dz=(s.top-s.base)/h,m=new Float64Array(run.nt+1),all=new Float32Array(60*h),k=new Uint8Array(h),l=new Int16Array(h);for(let x=0;x<60;x++){B.fill(run,(x+.5)/60*(run.nx-1),row(),run.nt-1,s.top,dz,h,m,k,l);B.echo(run,k,l,dz,h,hz,all.subarray(x*h,(x+1)*h))}loud=run.loud=K.strong(all)*.8}
 return (rock,layer,dz,n,first)=>{if(first)past.length=0;const now=past.length<3?new Float32Array(n):past.shift();B.echo(run,rock,layer,dz,n,hz,now);past.push(now);if(raw){const o=new Float32Array(n);for(const p of past)for(let j=0;j<n;j++)o[j]+=p[j]/past.length;return o}const o=new Uint8Array(3*n);for(let j=0;j<n;j++){let v=0;for(const p of past)v+=p[j];v=K.clip(v/past.length/loud,-1,1);const a=Math.abs(v);o[3*j]=v>0?250-60*a*a:250-235*a;o[3*j+1]=250-225*a;o[3*j+2]=v>0?250-235*a:250-60*a*a}return o}}
/* The whole height that the run needs, so that the block keeps its place while time goes by. */
const spanOf=b=>b.span||=(()=>{let t=-1e9,l=1e9;for(let k=0;k<b.nt;k+=Math.ceil(b.nt/10)){const f=B.frame(b,k);t=Math.max(t,f.top);l=Math.min(l,f.base)}const f=B.frame(b,b.nt-1);t=Math.max(t,f.top);l=Math.min(l,f.base);return {top:t+20,base:l-.06*(t-l)-60}})();
const eye={az:32,tilt:27};
function drawBlock(cv='btBlock',to=now(),turn=0){
 const b=run,f=K.plot(cv,(echoes()?'Seismic at '+tuned()+' Hz after ':'After ')+Myr(to).toFixed(2)+' million years',{x:[0,1],y:[1,0],L:8,R:8,B:8}),s=Math.min(f.c.getTransform().a||1,Math.sqrt((playing?5e5:1.5e6)/(f.W*f.H))),w=Math.round(f.W*s),h=Math.round(f.H*s),t=tones(),q=basinBlock.draw(B,b,to,{w,h,az:eye.az+turn,tilt:eye.tilt,cut:Number($('btCut').value)/100,tones:t,span:spanOf(b),salt:R.indexOf('Salt'),skin:echoes()?voice():null});
 const sheet=drawBlock.sheet||=document.createElement('canvas');sheet.width=w;sheet.height=h;sheet.getContext('2d').putImageData(new ImageData(q.px,w,h),0,0);const c=f.c,P=(x,y,z)=>{const p=q.at(x,y,z);return [f.L+p[0]/s,f.T+p[1]/s]},L=b.o.L,span=spanOf(b);c.imageSmoothingQuality='high';c.drawImage(sheet,f.L,f.T,f.W,f.H);
 // The river winds over the plain to its mouth at the coast.
 const mouth=b.rivers[to]*b.o.W,sea=b.level[to];c.save();c.beginPath();let on=false;for(let i=0;i<=160;i++){const x=i/160*L,y=mouth+b.o.W*.05*Math.sin(x/2600+to*.05)*Math.min(1,x/4000);if(y<q.Y0||y>q.Y1){on=false;continue}const z=q.surface(x,y);if(z<sea-1)break;c[on?'lineTo':'moveTo'](...P(x,y,z+2));on=true}c.strokeStyle='#2f79b8';c.lineWidth=2;c.lineJoin='round';c.stroke();
 c.fillStyle=K.css('--muted');c.font='12px '+K.css('--font');c.textAlign='center';const y=q.near?q.Y0:q.Y1,x=q.right?L:0;const along=(a,b,s)=>{const t=Math.atan2(b[1]-a[1],b[0]-a[0]),flip=Math.abs(t)>Math.PI/2;if(Math.hypot(b[0]-a[0],b[1]-a[1])<c.measureText(s).width+10)return;c.save();c.translate((a[0]+b[0])/2,(a[1]+b[1])/2);c.rotate(flip?t+Math.PI:t);c.fillText(s,0,16);c.restore()};along(P(0,y,span.base),P(L,y,span.base),'From land to sea, '+K.fmt(L/1000,3)+' km');along(P(x,q.Y0,span.base),P(x,q.Y1,span.base),K.fmt((q.Y1-q.Y0)/1000,3)+' km');c.textAlign='left';c.fillText('Height × '+K.fmt(q.times,2),f.L+2,f.T+f.H-2);c.restore();
 K.names(f,echoes()?[['Land','rgb(150,170,95)'],['Sea','rgb(96,158,206)'],['Harder below','rgb(190,25,15)'],['Softer below','rgb(15,25,190)']]:[['Land','rgb(150,170,95)'],['Sea','rgb(96,158,206)'],...(b.o.salt?[['Salt','rgb('+t[R.indexOf('Salt')]+')']]:[]),...(b.o.carbonate?[['Limestone','rgb('+t[R.indexOf('Limestone')]+')']]:[]),['Sand','rgb('+t[R.indexOf('Sand')]+')'],['Shale','rgb('+t[R.indexOf('Shale')]+')']]);
}
{let hold=null;const cv=$('btBlock');cv.style.cursor='grab';cv.style.touchAction='none';cv.addEventListener('pointerdown',e=>{hold=[e.clientX,e.clientY,eye.az,eye.tilt];cv.setPointerCapture(e.pointerId);cv.style.cursor='grabbing'});cv.addEventListener('pointermove',e=>{if(!hold)return;eye.az=((hold[2]-(e.clientX-hold[0])*.4+540)%360)-180;eye.tilt=K.clip(hold[3]+(e.clientY-hold[1])*.25,8,75);W.redraw()});for(const k of ['pointerup','pointercancel'])cv.addEventListener(k,()=>{hold=null;cv.style.cursor='grab'})}
function drawSea(cv='btSea',to=now()){
 const b=run,lo=Math.min(...b.level),hi=Math.max(...b.level),pad=(hi-lo||1)*.12,f=K.plot(cv,'Sea level, and the place of the coast',{x:[0,b.o.time/1000],y:[hi+pad,lo-pad],xlabel:'Time (million years)',ylabel:'Sea level (m)',R:14,L:64}),far=b.o.L;
 f.inside(c=>{const g=c.createLinearGradient(0,f.T,0,f.T+f.H);c.fillStyle='#d9a441';c.globalAlpha=.32;c.beginPath();c.moveTo(f.L,f.T+f.H);for(let k=0;k<b.nt;k++)c.lineTo(f.X(Myr(k)),f.T+f.H*(1-b.shore[k]/far));c.lineTo(f.L+f.W,f.T+f.H);c.fill();c.globalAlpha=1});
 K.curve(f,b.nt,Myr,k=>b.level[k],'#2a7fc4',2.2);f.inside(c=>{c.strokeStyle=K.css('--text');c.setLineDash([4,3]);c.beginPath();c.moveTo(f.X(Myr(to)),f.T);c.lineTo(f.X(Myr(to)),f.T+f.H);c.stroke();c.setLineDash([])});f.axes();K.names(f,[['Sea level','#2a7fc4'],['How far out the coast is','#d9a441']]);
}
/* Time against distance. Blank: nothing was laid down, or it was washed away later. */
function chart(){
 if(chart.b===run)return chart.q;const b=run,w=420,h=b.nt,rock=new Uint8Array(w*h),kept=new Uint8Array(w*h),m=new Float64Array(b.nt+1),thick=.004*b.dt;for(let x=0;x<w;x++){const u=x/(w-1)*(b.nx-1);B.blend(b,u,row(),b.nt-1,m);for(let k=0;k<h;k++){rock[x*h+k]=B.rockOf(b,k,u,row());kept[x*h+k]=m[k+1]-m[k]>thick?1:0}}chart.b=b;return chart.q={w,h,rock,kept};
}
function drawChart(){
 const b=run,q=chart(),t=tones(),f=K.plot('btChart','When and where rock was laid down and kept',{x:[0,b.o.L/1000],y:[b.o.time/1000,0],xlabel:'Distance from the land side (km)',ylabel:'Time (million years)',L:58,R:90}),blank=AIR();K.cells(f,q.w,q.h,(i,j)=>q.kept[i*q.h+j]?t[q.rock[i*q.h+j]]:blank);
 f.inside(c=>{c.strokeStyle='#111';c.lineWidth=1.5;c.beginPath();for(let k=0;k<b.nt;k++)c[k?'lineTo':'moveTo'](f.X(b.shore[k]/1000),f.Y(Myr(k)));c.stroke();const y=f.Y(Myr(now()));c.strokeStyle='#d9660b';c.setLineDash([5,4]);c.beginPath();c.moveTo(f.L,y);c.lineTo(f.L+f.W,y);c.stroke();c.setLineDash([])});f.axes();legend(f,q.rock,q.kept.map(v=>v-1));
 // The sea level stands beside the chart.
 const c=f.c,lo=Math.min(...b.level),hi=Math.max(...b.level),x0=f.L+f.W+16;c.strokeStyle='#2a7fc4';c.lineWidth=2;c.beginPath();for(let k=0;k<b.nt;k++)c[k?'lineTo':'moveTo'](x0+(b.level[k]-lo)/(hi-lo||1)*58,f.Y(Myr(k)));c.stroke();c.fillStyle=K.css('--muted');c.font='11px '+K.css('--font');c.textAlign='center';c.fillText('Sea level',x0+29,f.T+f.H+16);c.textAlign='left';
}
function drawMap(){
 const b=run;if(b.ny<2){K.message(K.plot('btMap','',{x:[0,1],y:[1,0]}),'A line has no map. Choose Volume and grow the basin again.');return}
 const k=now(),d=b.depth[k],g=B.grow,f=K.plot('btMap','Land and sea after '+Myr(k).toFixed(2)+' million years',{x:[0,b.o.L/1000],y:[b.o.W/1000,0],xlabel:'Distance from the land side (km)',ylabel:'Along the coast (km)',R:14}),land=K.ramp([226,205,150],[150,170,95],[95,130,75]),water=K.ramp([190,226,232],[88,160,196],[24,62,110]);
 const nx=360,ny=220;K.cells(f,nx,ny,(i,j)=>{const x=i/(nx-1)*(b.nx-1),y=j/(ny-1)*(b.ny-1),a=Math.min(b.nx-2,x|0),e=Math.min(b.ny-2,y|0),p=x-a,q=y-e,v=(r,s)=>d[r*b.nx+s],z=(v(e,a)*(1-p)+v(e,a+1)*p)*(1-q)+(v(e+1,a)*(1-p)+v(e+1,a+1)*p)*q,D=(v(e,a+1)-v(e,a)+.8*(v(e+1,a)-v(e,a)))/b.dx,shade=K.clip(1+9*D,.72,1.22),c=z<=0?land(-z/14):water(Math.sqrt(z/700));return c.map(t=>K.clip(Math.round(t*shade),0,255))},true);
 f.inside(c=>{c.strokeStyle='#fff';c.setLineDash([5,4]);c.beginPath();c.moveTo(f.L,f.Y(row()*b.dy/1000));c.lineTo(f.L+f.W,f.Y(row()*b.dy/1000));c.stroke();c.setLineDash([])});f.axes();K.names(f,[['Land','rgb(150,170,95)'],['Shallow sea','rgb(150,205,220)'],['Deep sea','rgb(24,62,110)']]);
}
/* Seismic of the finished basin, in depth, with the reflections of the real cells. */
async function grid(){if(made?.b===run)return made.g;const me=job,g=await K.slices(B.earth(run),{alive:()=>me===job&&W.box.open,tell:v=>W.say('Rocks of the basin, '+Math.round(100*v)+' %')});made={b:run,g};return g}
const freq=()=>{const h=made.g.nz*made.g.dz;return Math.round(K.clip(60000/h,12,60))};
async function sound(){
 if(!run)return;const g=await grid();if(made.arr)return W.redraw();W.say('');const y=(g.ny>>1)*g.nx,n=g.nx,arr=new Float32Array(n*g.nz),hz=made.hz=freq();
 for(let i=0;i<n;i++){const o=(y+i)*g.nz;for(let j=1;j<g.nz;j++){const a=g.values[o+j-1]*g.rhoValues[o+j-1],b=g.values[o+j]*g.rhoValues[o+j],r=(b-a)/(a+b);if(!r)continue;const v=(g.values[o+j]+g.values[o+j-1])/2,s=Math.PI*hz*2/v*g.dz,half=Math.ceil(1.6/(s/Math.PI));for(let k=Math.max(0,j-half);k<=Math.min(g.nz-1,j+half);k++){const q=(s*(k-j+.5))**2;arr[i*g.nz+k]+=r*(1-2*q)*Math.exp(-q)}}}
 // A trace carries the mean of its neighbours, about as wide as a migrated wave.
 const w=Math.max(1,Math.round(2200/hz/4/g.dx)),out=new Float32Array(arr.length);for(let j=0;j<g.nz;j++)for(let i=0;i<n;i++){let s=0,k=0;for(let q=-w;q<=w;q++)if(i+q>=0&&i+q<n){s+=arr[(i+q)*g.nz+j];k++}out[i*g.nz+j]=s/k}made.arr=out;W.redraw();
}
function drawSeismic(){
 const g=made?.b===run&&made.arr?made.g:null,ax=g?{x:[0,(g.nx-1)*g.dx/1000],y:[0,g.nz*g.dz/1000],xlabel:'Distance from the land side (km)',ylabel:'Depth (km)',R:14}:{x:[0,1],y:[1,0]},f=K.plot('btSeis',g?'Seismic at '+made.hz+' Hz':'',ax),r=K.plot('btRock',g?'Its rocks':'',ax);if(!g){K.message(f,'Calculating…');return}
 K.seismic(f,(i,j)=>made.arr[i*g.nz+j],g.nx,g.nz,{level:K.strong(made.arr)*.7,look});f.axes();const t=tones(),y=(g.ny>>1)*g.nx*g.nz;K.cells(r,g.nx,g.nz,(i,j)=>t[g.rocks[y+i*g.nz+g.nz-1-j]],true);r.axes();
}
W.hooks.draw=()=>{
 for(const i of ['btUse','btMovie','btSave','btPlay','btAt'])$(i).disabled=!run;$('btPlay').parentNode.querySelector('label').hidden=$('btPlay').hidden=$('btAtAt').hidden=W.tab==='seismic';$('btPlay').textContent=playing?'Stop':'Play';
 const ids={section:['btSection','btSea'],block:['btBlock','btSeaBlock'],chart:['btChart'],map:['btMap'],seismic:['btSeis','btRock']}[W.tab];if(!run){for(const id of ids)K.message(K.plot(id,'',{x:[0,1],y:[1,0]}),$('btRun').disabled?'The basin fills…':'Press Grow the basin.');return}
 $('btAtAt').textContent=Myr(now()).toFixed(2)+' My';if(W.tab==='section'){drawSection();drawSea()}else if(W.tab==='block'){if(run.ny<2)K.message(K.plot('btBlock','',{x:[0,1],y:[1,0]}),'The volume grows…');else drawBlock();drawSea('btSeaBlock')}else if(W.tab==='chart')drawChart();else if(W.tab==='map')drawMap();else drawSeismic();
};
function stop(){playing=0;W.redraw()}
function play(){if(playing){stop();return}const me=playing=Date.now();if(now()>=run.nt-1)$('btAt').value=0;let last=0;const step=t=>{if(playing!==me||!W.box.open)return;if(t-last>55){last=t;const k=now()+1;if(k>=run.nt){stop();return}$('btAt').value=k;W.redraw()}requestAnimationFrame(step)};requestAnimationFrame(step)}
let wait=0;W.hooks.input=e=>{if(e.target.id==='btAt'){playing=0;W.redraw()}else if(e.target.id==='btCut')W.redraw()};
W.hooks.change=e=>{const id=e.target.id;if(id==='btAt'||id==='btCut')return;if(id==='btFace'){W.redraw();return}if(id==='btKind'||id==='btShape')show($('btKind').value);clearTimeout(wait);wait=setTimeout(W.guard(start),60)};W.hooks.tab=t=>{W.redraw();if(t==='seismic')W.guard(sound)();if((t==='block'||t==='map')&&run?.ny<2&&!$('btRun').disabled){$('btShape').value='volume';show($('btKind').value);W.guard(start)()}};
W.hooks.open=()=>{if(!run&&!$('btRun').disabled)W.guard(start)()};W.hooks.close=()=>{playing=0;if($('btRun').disabled){job++;$('btRun').disabled=false}};
W.click('btRun',start);W.click('btPlay',play);
W.click('btSave',()=>{const b=run,q=chart(),rows=[['time_myr','sea_level_m','coast_km',...Array.from({length:21},(_,i)=>'rock_at_'+(b.o.L/20000*i).toFixed(1)+'_km')]];for(let k=0;k<b.nt;k++)rows.push([Myr(k).toFixed(4),b.level[k].toFixed(1),(b.shore[k]/1000).toFixed(2),...Array.from({length:21},(_,i)=>{const x=Math.round(i/20*(q.w-1))*q.h+k;return q.kept[x]?R[q.rock[x]]:''})]);K.csv('basin-through-time.csv',rows)});
async function use(){
 if(!run)throw Error('Grow a basin first.');stop();if(busy)throw Error('Wait until the present calculation is ready, or press Stop.');const g=await grid(),hz=freq(),out={...g,name:B.recipes[$('btKind').value].name,units:'m/s',size:g.values.byteLength};if(crypto.subtle)out.sha256=[...new Uint8Array(await crypto.subtle.digest('SHA-256',out.values))].map(b=>b.toString(16).padStart(2,'0')).join('');
 W.say('Making the seismic…');if(!$('chooseInspired').disabled&&$('chooseInspired').getAttribute('aria-pressed')==='false')$('chooseInspired').click();$('freq').value=hz;$('engineDensity').value='Model';if($('noise').value===$('noise').defaultValue)$('noise').value=1;studioUseGrid(out);await K.rest();W.close();await K.ready();if(D?.c.importGrid!==out)throw Error($('status').textContent||'The model was not built.');$('status').textContent=out.name+' is in the project. Click the earth model to see the rock at any point.';return out;
}
W.click('btUse',use);W.click('btMovie',()=>{stop();studioMovies.open(W.tab==='block'?'block':'basin')});studioDisplays.add('#btSeis',{name:'Seismic of the basin',fields:look.fields});show('shelf');
// Grows a kind of basin and plays it.
async function demo(kind,tab='section'){$('btKind').value=kind;$('btShape').value=tab==='block'?'volume':'line';show(kind);run=null;W.pick(tab);if(W.box.open)await start();else{W.open();await K.rest();for(let i=0;i<600&&!run;i++)await new Promise(r=>setTimeout(r,50))}if(run&&waveMotion()){$('btAt').value=0;play()}}
return {open:W.open,demo,start,use,pick:W.pick,box:W.box,section:drawSection,block:drawBlock,sea:drawSea,get run(){return run}};
})();
window.studioBasin=studioBasin;

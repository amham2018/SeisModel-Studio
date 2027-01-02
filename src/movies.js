/* Movies for a talk or a post: the wave of a shot, a sweep through a volume, a growing bandwidth or a basin that fills, with a title, as a video or a GIF. */
const studioMovies=(()=>{
'use strict';
const K=studioKit,F=K.field,SIZES={wide:[960,540],square:[540,540],tall:[540,675]};let film=null,at=0,playing=0,job=0,typed=false;
const W=K.dialog({id:'moviesWindow',title:'Movie for a talk or post',
 side:F.head('Movie')+F.grid(F.choice('mvScene','What it shows',[['waves','Waves through the earth'],['bands','From low to high frequency'],['lines','Through the volume'],['basin','A basin that fills'],['block','A basin that fills, in 3D'],['oil','Oil and gas on their way'],['pressure','Pressure that builds up'],['recover','The velocity that comes back']],{wide:true}))+F.note('mvNote')+
  F.head('Words')+F.grid(F.text('mvTitle','Title','',{wide:true,max:70}),F.text('mvBy','Name or company','',{wide:true,max:70}),F.tick('mvLink','Name the program',true,{wide:true}))+
  F.head('Picture')+F.grid(F.choice('mvShape','Shape',[['wide','Wide, 1920 × 1080'],['square','Square, 1080 × 1080'],['tall','Tall, 1080 × 1350']],{wide:true}),F.choice('mvLook','Colours',[['screen','As on the screen'],['paper','White']]),F.number('mvRate','Pictures per second',12,{min:4,max:30,step:1})),
 view:F.button('mvPlay','Play')+F.slide('mvAt','Picture',{min:0,max:1,value:0}),main:'<div class="skPair skOne mvStage"><canvas id="mvView" role="img" aria-label="Picture of the movie"></canvas></div>',
 foot:F.button('mvStop','Stop')+F.button('mvStill','Save this picture')+F.button('mvGif','Save as GIF')+F.button('mvSave','Save as video',{main:true})});
$('mvPlay').parentNode.classList.add('btView');
const hue=(p,v)=>velocityColor(1500+4000*K.clip((v-p.lo)/((p.hi-p.lo)||1),0,1)).slice(0,3);
/* A panel of a figure as a plot. Its picture is painted once. */
function show(cv,p,title=p.title,opt={}){
 const kx=p.ux==='m'?1e-3:1,ky=p.uy==='m'||p.uy==='ms'?1e-3:1,ux=p.ux==='m'?'km':p.ux,uy=p.uy==='m'?'km':p.uy==='ms'?'s':p.uy,f=K.plot(cv,title,{x:[p.x0*kx,p.x1*kx],y:[p.y0*ky,p.y1*ky],xlabel:p.xl+(ux?' ('+ux+')':''),ylabel:p.yl+(uy?' ('+uy+')':''),L:50,R:12});f.kx=kx;f.ky=ky;
 if(p.kind==='section')K.seismic(f,p.get,p.w,p.h,{level:p.hi*(opt.level||.8)});
 else{if(!p.sheet){const s=p.sheet=document.createElement('canvas'),im=new ImageData(p.w,p.h);s.width=p.w;s.height=p.h;for(let i=0;i<p.w;i++)for(let j=0;j<p.h;j++)im.data.set([...(p.pixel?p.pixel(i,j).slice(0,3):hue(p,p.get(i,j))),255],4*(j*p.w+i));s.getContext('2d').putImageData(im,0,0)}f.c.imageSmoothingQuality='high';f.c.drawImage(p.sheet,f.L,f.T,f.W,f.H);if(p.kind==='earth')K.scale(f,p.lo,p.hi,t=>velocityColor(1500+4000*t).slice(0,3),' '+p.unit)}
 opt.over?.(f);f.axes();return f;
}
const need=(v,t)=>{if(!v)throw Error(t);return v},steady=()=>{need(D,'Make a model first.');if(busy||liveDirty)throw Error('Wait until the model is up to date.')};
/* Each scene gives its title, the number of pictures, the panels and the line below the title. */
const scenes={
 async waves(){
  steady();const lab=window.studioWaveLab,three=window.studioWaveVolume,from=[['wave',lab],['waves3',three]].find(([,w])=>w?.state==='current'&&w.film?.());need(from,'Shoot the model first: Waves › Wave equation. The last shot becomes the movie.');
  const q=from[1].film(),base=studioFigure.earth(0),sheet=document.createElement('canvas'),list=from[1].panels?.(),rec=list?.length?studioFigure.result(list[0]):null,down=rec&&/ms|^s$/.test(rec.uy)?rec.uy==='s'?1e-3:1:0;sheet.width=q.nx;sheet.height=q.nz;for(const f of q.frames)if(!(f.peak>0)){let m=0;for(const v of f.data)m=Math.max(m,Math.abs(v));f.peak=m}
  const wave=k=>f=>{const a=q.frames[k],s=sheet.getContext('2d'),im=s.createImageData(q.nx,q.nz),g=1/Math.max(1e-30,.35*a.peak);for(let i=0;i<q.nx;i++)for(let j=0;j<q.nz;j++){const v=a.data[i*q.nz+j]*g,o=4*(j*q.nx+i);im.data[o]=im.data[o+1]=im.data[o+2]=v>0?255:0;im.data[o+3]=255*Math.min(1,Math.abs(v))}s.putImageData(im,0,0);f.inside(c=>{const x=f.X((q.x0-q.dx/2)*f.kx),y=f.Y(-q.dz/2*f.ky);c.drawImage(sheet,x,y,f.X((q.x0+(q.nx-.5)*q.dx)*f.kx)-x,f.Y((q.nz-.5)*q.dz*f.ky)-y)})};
  const record=k=>f=>{if(!down)return;const y=f.Y(q.frames[k].time*down*f.ky);f.inside(c=>{c.fillStyle=K.css('--panel');c.fillRect(f.L,y,f.W,f.T+f.H-y);c.fillStyle='#d9660b';c.fillRect(f.L,y-1,f.W,2)})};
  return {title:(D.c.importGrid?.name||D.c.structure||'My earth')+': one shot',count:q.frames.length,line:k=>Math.round(q.frames[k].time)+' ms after the shot',panels:[[(cv,k)=>show(cv,base,'Wave in the earth',{over:wave(k)}),.62],...(rec?[[(cv,k)=>show(cv,rec,'What the receivers record',{over:record(k)}),.38]]:[])]};
 },
 async bands(){
  steady();const z=studioFigure.earth(3),v=studioFigure.earth(0),dz=(z.y1-z.y0)/z.h,n=48,f0=5,f1=Math.min(120,Math.max(40,450/dz)),freq=k=>f0*(f1/f0)**(k/(n-1)),R=new Float32Array(z.w*z.h);for(let i=0;i<z.w;i++)for(let j=1;j<z.h;j++){const a=z.get(i,j-1),b=z.get(i,j);R[i*z.h+j]=(b-a)/(b+a||1)}let own=-1,arr=null,level=1;
  const make=k=>{if(own===k)return;own=k;arr=new Float32Array(R.length);const hz=freq(k);for(let i=0;i<z.w;i++)for(let j=1;j<z.h;j++){const r=R[i*z.h+j];if(!r)continue;const s=2*Math.PI*hz*dz/(1000*v.get(i,j)),h=Math.ceil(5/s);for(let q=Math.max(0,j-h);q<=Math.min(z.h-1,j+h);q++){const u=(s*(q-j+.5))**2;arr[i*z.h+q]+=r*(1-2*u)*Math.exp(-u)}}level=K.strong(arr)};
  const mean=(()=>{let s=0,c=0;for(let i=0;i<v.w;i+=7)for(let j=v.h>>2;j<v.h;j+=5){s+=v.get(i,j);c++}return 1000*s/c})(),p={...z,kind:'section',title:'Seismic',get:(i,j)=>arr[i*z.h+j]};
  return {title:(D.c.importGrid?.name||D.c.structure||'My earth')+': what bandwidth shows',count:n,line:k=>Math.round(freq(k))+' Hz: a bed must be about '+K.fmt(mean/freq(k)/4,2)+' m thick to show its top and base',panels:[[(cv,k)=>{make(k);p.hi=level;p.lo=-level;show(cv,p,'Seismic at '+Math.round(freq(k))+' Hz')},.5],[cv=>show(cv,z,'Impedance of the earth'),.5]]};
 },
 async lines(){
  steady();const c=D.c;need(c.ny>4,'This model is one line. Choose a volume, for example a detailed earth with Shape: 3D volume.');const n=Math.min(72,c.ny),line=k=>Math.round(k*(c.ny-1)/(n-1)),kept=new Map(),get=k=>{let p=kept.get(k);if(!p){p=[studioFigure.earth(0,line(k)),studioFigure.seismic(line(k))];kept.set(k,p);if(kept.size>80)kept.delete(kept.keys().next().value)}return p};let lo=1/0,hi=-1/0,top=0;for(let i=0;i<5;i++){const [e,s]=get(Math.round(i*(n-1)/4));lo=Math.min(lo,e.lo);hi=Math.max(hi,e.hi);top=Math.max(top,s.hi);await K.rest()}
  return {title:c.importGrid?.name||c.structure||'My earth',count:n,line:k=>'Line '+(line(k)+1)+' of '+c.ny+', '+K.fmt(line(k)*c.dy/1000,3)+' km across',panels:[[(cv,k)=>{const p=get(k)[0];if(p.lo!==lo||p.hi!==hi){p.lo=lo;p.hi=hi;p.sheet=null}show(cv,p)},.5],[(cv,k)=>{const p=get(k)[1];p.hi=top;p.lo=-top;show(cv,p,'Seismic')},.5]]};
 },
 async basin(){
  const b=need(window.studioBasin?.run,'Grow a basin first: Earth › Basin through time.'),n=Math.min(110,b.nt),step=k=>Math.round((k+1)*b.nt/n)-1;return {title:$('btKind').selectedOptions[0].textContent,count:n,line:k=>((step(k)+1)*b.dt/1000).toFixed(2)+' million years',stack:true,panels:[[(cv,k)=>studioBasin.section(cv,step(k)),.7],[(cv,k)=>studioBasin.sea(cv,step(k)),.3]]};
 },
 async oil(){
  const b=need(window.studioBasin?.made?.past&&studioBasin.run,'Calculate oil and gas first: Earth › Basin through time › Oil and gas.'),n=Math.min(110,b.nt),step=k=>Math.round((k+1)*b.nt/n)-1;return {title:$('btKind').selectedOptions[0].textContent,count:n,line:k=>((step(k)+1)*b.dt/1000).toFixed(1)+' million years',stack:true,panels:[[(cv,k)=>studioBasin.oil(cv,step(k)),.68],[(cv,k)=>studioBasin.books(cv,step(k)),.32]]};
 },
 async pressure(){
  const p=need(window.studioBasin?.squeeze?.result,'Calculate the pressure first: Earth › Basin through time › Pressure.'),b=p.b,n=Math.min(110,b.nt),step=k=>Math.round((k+1)*b.nt/n)-1;return {title:$('btKind').selectedOptions[0].textContent,count:n,line:k=>((step(k)+1)*b.dt/1000).toFixed(2)+' million years',stack:true,panels:[[(cv,k)=>studioBasin.squeeze.map(cv,step(k)),.7],[(cv,k)=>studioBasin.sea(cv,step(k)),.3]]};
 },
 async recover(){
  const r=need(window.studioRecover?.run?.now&&!studioRecover.going&&studioRecover.run,'Run it first: Waves › Full-waveform inversion.'),n=r.frames.length,hold=10,at=k=>r.frames[Math.min(n-1,Math.max(0,k-2))];
  return {title:'Full-waveform inversion: '+(r.model.c.importGrid?.name||r.model.c.structure||'my earth'),count:n+2+hold,line:k=>{const q=at(k);return q.round||q.band?'Up to '+q.hz.toFixed(1)+' Hz, step '+q.step+': the velocity is wrong by '+q.err.toFixed(1)+' %':'Start: the velocity is wrong by '+q.err.toFixed(1)+' %'},panels:[[(cv,k)=>{const q=at(k);studioRecover.velocity(cv,'Recovered from the waves',q.v,q.g,false)},.5],[cv=>studioRecover.velocity(cv,'True velocity',r.truth,r.g,false),.5]]};
 },
 async block(){
  const b=need(window.studioBasin?.run?.ny>1&&studioBasin.run,'Grow a volume first: Earth › Basin through time › 3D block.'),n=Math.min(110,b.nt),step=k=>Math.round((k+1)*b.nt/n)-1;return {title:$('btKind').selectedOptions[0].textContent,count:n,line:k=>((step(k)+1)*b.dt/1000).toFixed(2)+' million years',stack:true,panels:[[(cv,k)=>studioBasin.block(cv,step(k),-14+28*k/n),.7],[(cv,k)=>studioBasin.sea(cv,step(k)),.3]]};
 }
};
const master=document.createElement('canvas'),sheets=[];
/* One picture, two pixels to a unit. */
function paint(k){
 const [w,h]=SIZES[$('mvShape').value],plain=$('mvLook').value==='paper',name=$('mvBy').value.trim(),foot=name||$('mvLink').checked?24:8,head=54;if(master.width!==2*w||master.height!==2*h){master.width=2*w;master.height=2*h}
 const down=film.stack||h>=w,room=h-head-foot,parts=film.panels.map(([f,share],i)=>{const cv=sheets[i]||=document.createElement('canvas'),s=film.panels.length>1?down&&!film.stack?.5:share:1,pw=down?w-16:(w-16)*s,ph=down?room*s:room;K.stage(cv,Math.round(pw),Math.round(ph),plain,cv=>f(cv,k));return {cv,pw,ph}});
 K.stage(master,w,h,plain,()=>{const g=master.getContext('2d');g.setTransform(2,0,0,2,0,0);g.fillStyle=plain?'#ffffff':K.css('--panel');g.fillRect(0,0,w,h);let x=8,y=head;for(const {cv,pw,ph} of parts){g.drawImage(cv,x,y,pw,ph);if(down)y+=ph;else x+=pw}
  const font=K.css('--font');let size=20;const title=$('mvTitle').value||film.title;do g.font='600 '+size+'px '+font;while(g.measureText(title).width>w-32&&--size>11);g.fillStyle=K.css('--text');g.textAlign='left';g.fillText(title,16,25);g.font='11.5px '+font;g.fillStyle=K.css('--muted');g.fillText(film.line(k),16,44);
  g.font='10.5px '+font;if(name)g.fillText(name,16,h-9);if($('mvLink').checked){g.textAlign='right';g.fillText('Made with SeisModel Studio',w-16,h-9);g.textAlign='left'}});
 return master;
}
W.hooks.draw=()=>{
 const cv=$('mvView'),r=window.devicePixelRatio||1,w=cv.clientWidth,h=cv.clientHeight;cv.width=Math.round(w*r);cv.height=Math.round(h*r);const g=cv.getContext('2d'),on=!!film;for(const i of ['mvPlay','mvAt','mvStill','mvGif','mvSave'])$(i).disabled=!on||saving;$('mvStop').hidden=!saving;$('mvPlay').textContent=playing?'Pause':'Play';if(!on)return;
 if(!saving)paint(at);const k=Math.min(cv.width/master.width,cv.height/master.height);g.imageSmoothingQuality='high';g.drawImage(master,(cv.width-k*master.width)/2,(cv.height-k*master.height)/2,k*master.width,k*master.height);$('mvAtAt').textContent=(at+1)+' of '+film.count;
};
async function load(){
 const me=++job;playing=0;film=null;W.redraw();$('mvNote').textContent='';try{await K.rest();const f=await scenes[$('mvScene').value]();if(me!==job)return;film=f;at=Math.floor(f.count/2);$('mvAt').max=f.count-1;$('mvAt').value=at;if(!typed)$('mvTitle').value=f.title;say();W.redraw();if(waveMotion())play()}catch(e){if(me===job){$('mvNote').textContent=e.message;W.say('')}}
}
const rate=()=>K.read('mvRate'),say=()=>{const v=Number($('mvRate').value);W.say(film&&v>0?film.count+' pictures, '+K.fmt(film.count/v,2)+' s.':'')};
function play(){const me=playing=Date.now();let last=0;const step=t=>{if(playing!==me||!W.box.open||saving||!film)return;if(t-last>=1000/Math.max(1,Number($('mvRate').value)||12)-4){last=t;at=(at+1)%film.count;$('mvAt').value=at;W.redraw()}requestAnimationFrame(step)};requestAnimationFrame(step)}
let saving=false,halt=false;const file=ext=>($('mvTitle').value||film.title).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60)+'.'+ext;
async function busyWith(f){if(!film||saving)return;playing=0;saving=true;halt=false;W.redraw();try{await f()}finally{saving=false;W.redraw()}}
/* The video is recorded while it plays, so it takes as long as it lasts. */
const video=()=>busyWith(async()=>{
 if(!master.captureStream||!window.MediaRecorder)throw Error('This browser cannot record a video. Save a GIF.');const hz=rate(),type=['video/mp4;codecs=avc1.640028','video/webm;codecs=vp9','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));if(!type)throw Error('This browser cannot record a video. Save a GIF.');
 paint(0);const rec=new MediaRecorder(master.captureStream(30),{mimeType:type,videoBitsPerSecond:12e6}),bits=[],done=new Promise(r=>rec.onstop=r);rec.ondataavailable=e=>{if(e.data.size)bits.push(e.data)};rec.start(500);let due=performance.now();
 for(let k=0;k<film.count&&!halt;k++){at=k;paint(k);W.redraw();W.say('Recording, '+(k+1)+' of '+film.count);due=Math.max(due+1000/hz,performance.now()+10);await new Promise(r=>setTimeout(r,due-performance.now()))}
 if(!halt)await new Promise(r=>setTimeout(r,1200));rec.stop();rec.stream.getTracks().forEach(t=>t.stop());await done;if(halt){W.say('Stopped.');return}const plain=type.split(';')[0];download(file(plain.split('/')[1]),bits,plain);W.say('The video is in your downloads.');
});
const gif=()=>busyWith(async()=>{
 const [w,h]=SIZES[$('mvShape').value],small=document.createElement('canvas');small.width=w;small.height=h;const g=small.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';
 const parts=await studioGif.make({w,h,count:film.count,delay:Math.max(2,Math.round(100/rate())),get:k=>{at=k;g.drawImage(paint(k),0,0,w,h);return g.getImageData(0,0,w,h).data},tell:async v=>{W.say('Writing the GIF, '+Math.round(100*v)+' %');W.redraw();await K.rest();return !halt}});
 if(!parts){W.say('Stopped.');return}download(file('gif'),parts,'image/gif');W.say('The GIF is in your downloads, '+(parts.reduce((s,p)=>s+p.length,0)/1e6).toFixed(1)+' MB.');
});
W.click('mvSave',video);W.click('mvGif',gif);W.click('mvStill',()=>{paint(at).toBlob(b=>download(file('png'),[b],'image/png'))});W.click('mvPlay',()=>{if(playing){playing=0;W.redraw()}else play()});W.click('mvStop',()=>{halt=true});
W.hooks.input=e=>{if(e.target.id==='mvAt'){playing=0;at=Number(e.target.value)}if(e.target.id==='mvTitle')typed=!!e.target.value;if(e.target.id==='mvRate')say();W.redraw()};W.hooks.change=e=>{if(e.target.id==='mvScene'){typed=false;load()}else W.redraw()};
W.hooks.open=()=>{if(!film||film.of!==D)load()};W.hooks.close=()=>{playing=0;halt=true};
function open(scene){if(!scene&&!film)scene=window.studioWaveLab?.state==='current'?'waves':D?.c.ny>4?'lines':'bands';if(scene){$('mvScene').value=scene;typed=false;film=null}W.open()}
return {open,scenes,show,paint,video,gif,box:W.box,get film(){return film}};
})();
window.studioMovies=studioMovies;

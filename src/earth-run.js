/* Earth to image: shoots a line over one or several earths, adds noise to the shots, migrates them, and draws the outcome as one figure. */
const studioEarthRun=(()=>{
'use strict';
const E=earthModels,box=$('earthRun'),rest=ms=>new Promise(r=>setTimeout(r,ms||0)),runs=[],say=(t,bad)=>{$('erStatus').textContent=t;$('erStatus').classList.toggle('skBad',!!bad)};
let shown=null,turn=0,working=false;
const levels={Draft:{fast:[.6,150,30],slow:[.42,80,17]},Standard:{fast:[.8,240,40],slow:[.55,120,24]},Fine:{fast:[1,360,60],slow:[.75,180,34]}};
const most={Draft:120,Standard:480,Fine:3600};
const db=v=>Number.isFinite(v)?(v<0?'−':'')+Math.abs(v).toFixed(1)+' dB':'–',percent=v=>Math.round(100*v)+' %';
/* The line */
const set=(i,v)=>{const n=$(i);n.value=v;for(const t of ['input','change'])n.dispatchEvent(new Event(t,{bubbles:true}))};
// Shoots and migrates the present model with the prestack line. Resolves when the line is complete.
async function shoot({quality='Draft',far=4000,surface='off',rock='acoustic',velocity=100,tell=()=>{},begun=()=>{},stopped=()=>false}={}){
 if(!D)throw Error('Generate a model first.');if(busy||largeProcessing||labJobActive)throw Error('Wait until the other tasks are finished.');
 const c=D.c,L=(c.nx-1)*c.dx,fast=await studioWaveParts.probe(),[share,places,count]=levels[quality][fast?'fast':'slow'];
 studioPrestackLine.open();await rest(60);if(c.ny>1)set('plWay','inline');set('plSource','waves');set('plRock',rock);set('plSurface',surface);set('plImage','kirchhoff');set('plFreq',Math.max(4,Math.round(share*c.freq)));set('plDt',c.freq*share>18?3:4);set('plLength','');set('plStep',Math.max(1,Math.round((c.nx-1)/places)));set('plCount',count);set('plMax',Math.round(Math.min(far,.45*L)/50)*50);set('plMute',45);set('plVelocity',velocity);if(!$('plDirect').checked)$('plDirect').click();await rest(60);
 // A long or deep earth takes a lower frequency, so that a run ends in good time.
 const large=()=>/too large/.test($('plPlan').textContent)||studioPrestackLine.seconds>3*most[quality];
 for(let i=0;i<40&&(large()||studioPrestackLine.seconds>most[quality]);i++){const f=Number($('plFreq').value);if(f>4)set('plFreq',f-1);else if(large()&&i<39){const n=Number($('plStep').value),k=Number($('plCount').value);if(n>(c.nx-1)/20)break;set('plStep',Math.ceil(1.25*n));if(k>8)set('plCount',k-1)}else break;await rest(20)}
 if(studioPrestackLine.seconds>8*most[quality])throw Error('This run would take about '+Math.round(studioPrestackLine.seconds/60)+' min. '+(rock==='elastic'?fast?'Use acoustic waves or a smaller earth.':'Elastic shots of a whole line need a graphics processor. Use acoustic waves here.':'Use a smaller earth.'));
 if($('plRun').disabled)throw Error($('plPlan').textContent||'The line cannot be shot.');const before=studioPrestackLine.line;$('plRun').click();begun();
 for(let i=0;;i++){await rest(100);if(stopped()){$('plStop').click()}const now=studioPrestackLine.line,q=studioPrestackLine.records();if(q&&now!==before&&now.done===now.places.length&&now.image&&!largeProcessing)return q;
  tell($('plStatus').textContent);if(i>20&&!largeProcessing&&!(now&&now!==before&&now.done<now.places.length&&!stopped())){await rest(400);const q=studioPrestackLine.records();if(q&&studioPrestackLine.line!==before&&studioPrestackLine.line.image)return q;if(stopped())return null;throw Error($('plStatus').textContent||'The line was not shot.')}}
}
/* What the earth would look like in a perfect image: its reflection coefficients in two-way time, with the pulse of the shots. */
function ideal(c,places,ns,dt,freq){
 const n=places.length,out=new Float32Array(n*ns),half=Math.ceil(1.5/(freq*dt));
 for(let i=0;i<n;i++){const {z,v,r}=forwardEngines.engineColumn(c,places[i].x,places[i].y);let t=0,last=0;for(let k=0;k<z.length;k++){t+=2*(z[k]-last)/v[k];last=z[k];let R=r[k];
  // The layered models leave the seabed out of their own section. The waves do not.
  if(!R&&!k&&v[0]===1500&&!c.importGrid){const b=earthMaterial(c,earthColumn(c,places[i].x,places[i].y),z[k]+1e-6);R=(b[0]*b[1]-1500*1.03)/(b[0]*b[1]+1500*1.03)}if(!R)continue;const at=t/dt,m=Math.floor(at);for(let j=Math.max(0,m-half);j<=Math.min(ns-1,m+half);j++){const q=(Math.PI*freq*(j-at)*dt)**2;out[i*ns+j]+=R*(1-2*q)*Math.exp(-q)}}}
 return out;
}
// Vp on a regular grid along the line.
function earth(c,places,depth,nz=360){const n=places.length,out=new Float32Array(n*nz);for(let i=0;i<n;i++){const {z,v}=forwardEngines.engineColumn(c,places[i].x,places[i].y);for(let j=0,k=0;j<nz;j++){const d=(j+.5)*depth/nz;while(k<z.length&&z[k]<=d)k++;out[i*nz+j]=v[k]}}return {data:out,nz,depth}}
// Correlation of two sections after each trace is brought to the same level in windows, so strong beds do not decide alone. Small shifts are allowed.
function match(a,b,n,ns,dt,to){
 const w=Math.max(8,Math.round(.25/dt)),even=s=>{const o=new Float32Array(n*ns);for(let i=0;i<n;i++){let e=0;const p=j=>j<0||j>=ns?0:s[i*ns+j]**2;for(let j=0;j<w;j++)e+=p(j);for(let j=0;j<ns;j++){e+=p(j+w)-p(j-w-1);o[i*ns+j]=e>1e-30?s[i*ns+j]/Math.sqrt(Math.max(e,1e-30)):0}}return o},A=even(a),B=even(b),edge=Math.round(.08*n),end=Math.min(ns,Math.round(to/dt));let best=0;
 for(let lag=-Math.round(.02/dt);lag<=Math.round(.02/dt);lag++){let x=0,p=0,q=0;for(let i=edge;i<n-edge;i++)for(let j=Math.max(w,-lag);j<Math.min(end,ns-Math.max(0,lag));j++){const u=A[i*ns+j],v=B[i*ns+j+lag];x+=u*v;p+=u*u;q+=v*v}best=Math.max(best,x/Math.sqrt(p*q||1))}return best;
}
const level=(a,p=.985)=>{const s=[];for(let k=0;k<a.length;k+=Math.max(1,Math.floor(a.length/40000)))if(a[k])s.push(Math.abs(a[k]));s.sort((x,y)=>x-y);return s[Math.floor(p*(s.length-1))]||1};
async function one(name,o,part=()=>{}){
 // Shots take most of the time, so they fill most of the bar and tell how long the rest takes.
 let first=0;const tell=t=>{const m=/(\d+) of (\d+)/.exec(t);let left='';if(m){const a=+m[1],b=+m[2],at=performance.now();if(a<=1||!first)first=at;else if(a>2){const s=(at-first)/1000/(a-1)*(b-a+1);left=', about '+(s>90?Math.round(s/60)+' min':Math.max(1,Math.round(s/5)*5)+' s')+' left'}part(.05+.75*(a-1)/b)}say(label+t+left)};
 const id=turn,stopped=()=>id!==turn,began=performance.now();
 if(name){say('Building '+E.recipes[name].name+'…');await studioEarthLibrary.build(name,{seed:o.seed,section:'convolution'});if(!box.open)box.showModal()}
 const c=D.c,title=name?E.recipes[name].name:c.importGrid?.name||c.structure||'Present model';let q;const label=title+': ';
 q=await shoot({...o,stopped,tell,begun:()=>{if(o.front)o.front();else if(!box.open)box.showModal()}});if(!q||stopped())return null;if(!o.front&&!box.open)box.showModal();
 const run=q.line,{ns,dt}=run.o,n=run.places.length,noisy=await studioNoiseLab.forLine(q,o.noise,o.seed,f=>say(label+'noise in shot '+Math.round(f*q.list.length)+' of '+q.list.length),stopped);if(!noisy||stopped())return null;
 part(.88);say(label+'imaging the noise…');largeProcessing=true;let extra;try{extra=o.noise==='None'?{data:new Float32Array(n*ns)}:await studioPrestackLine.imageOf(noisy.all,stopped)}finally{largeProcessing=false}if(!extra||stopped())return null;
 const clean=run.stacks.full.slice(),with_=clean.map((v,i)=>v+extra.data[i]),freq=run.o.freq0||run.wave?.freq||Number($('plFreq').value),target=ideal(c,run.places,ns,dt,freq),model=earth(c,run.places,c.importGrid?(c.importGrid.nz-1)*c.importGrid.dz:c.maxDepth),k=q.list.length>>1,s=q.list[k],shot=new Float32Array(s.n*ns);for(let i=0;i<s.n;i++)shot.set(s.trace(i),i*ns);
 let end=0;for(const p of run.places){const {z,v}=forwardEngines.engineColumn(c,p.x,p.y);let t=0,l=0;for(let i=0;i<z.length;i++){t+=2*(z[i]-l)/v[i];l=z[i]}end=Math.max(end,t)}
 const sum=(a,b)=>a.reduce((x,v)=>x+v,0)/b;let signal=0,rough=0;q.list.forEach((r,i)=>{for(let j=0;j<r.n;j+=3)for(const v of r.trace(j))signal+=v*v;const b=noisy.shots[i];for(let j=0;j<r.n;j+=3)for(let m=j*ns;m<(j+1)*ns;m++)rough+=b[m]**2});
 const e={name:title,id:c.importGrid?.benchmarkId||'',n,ns,dt,x:run.places.map(p=>p.x*c.dx/1000),end:Math.min(ns*dt,end+.1),model,target,clean,noisy:with_,shot:{x:Array.from(s.x,v=>v/1000),sx:s.sx/1000,n:s.n,clean:shot,noise:noisy.shots[k]},freq,shots:q.list.length,offsets:run.o.count,far:run.o.max,surface:o.surface,rock:o.rock,velocity:o.velocity,noise:o.noise,seed:o.seed,quality:o.quality,
  ratio:rough?10*Math.log10(signal/rough):Infinity,imageRatio:shotNoise.ratio(clean,extra.data),seconds:(performance.now()-began)/1000,when:new Date().toISOString()};
 const to=end;e.match=match(target,clean,n,ns,dt,to);e.matchNoisy=match(target,with_,n,ns,dt,to);runs.push(e);
 if(o.files)await save(e,q,noisy);return e;
}
/* The figure */
function draw(cv,e,wide,look){
 const g=cv.getContext('2d',{alpha:false}),u=wide/1000,high=Math.round(wide*.6),dark=look==='slide',ink=dark?'#e6ecef':'#111',soft=dark?'#9fb0b8':'#444',back=dark?'#14191d':'#fff';cv.width=wide;cv.height=high;g.fillStyle=back;g.fillRect(0,0,wide,high);g.lineWidth=Math.max(1,u*.8);
 const font=(s,b)=>g.font=(b?'600 ':'')+s*u+'px Inter,Arial,Helvetica,sans-serif',cols=[62,383,704],W=268,H=[30,318].map(y=>y),h=226,lut=paletteLUT(dark?undefined:'Grayscale'),grey=new Uint8Array(768);for(let i=0;i<256;i++)grey[i*3]=grey[i*3+1]=grey[i*3+2]=255-i;const wave=dark?lut:grey;
 const nice=(a,b,n)=>{const raw=(b-a)/n,p=10**Math.floor(Math.log10(raw)),s=[1,2,2.5,5,10].find(v=>v*p>=raw)*p,out=[];for(let v=Math.ceil(a/s-1e-6)*s;v<=b+1e-6;v+=s)out.push(+v.toFixed(6));return out};
 const plot=(col,row,letter,title,{n,m,get,color,x0,x1,y0=0,y1,xl,yl,marks,wiggle})=>{
  const X=cols[col]*u,Y=H[row]*u,w=Math.round(W*u),hh=Math.round(h*u);
  if(wiggle){
   // Few traces are drawn one by one, with their peaks filled.
   g.save();g.beginPath();g.rect(X,Y,w,hh);g.clip();g.lineWidth=u*.55;g.strokeStyle=g.fillStyle=ink;const gap=w/n;for(let i=0;i<n;i++){const x=X+(i+.5)*gap,at=j=>Math.max(-1.1,Math.min(1.6,get(i,j)/wiggle))*gap*.95;g.beginPath();for(let j=0;j<m;j++)g.lineTo(x+at(j),Y+j/(m-1)*hh);g.stroke();g.beginPath();g.moveTo(x,Y);for(let j=0;j<m;j++)g.lineTo(x+Math.max(0,at(j)),Y+j/(m-1)*hh);g.lineTo(x,Y+hh);g.fill()}g.restore();
  }else{const im=g.createImageData(w,hh),d=im.data,xs=Array.from({length:w},(_,i)=>Math.max(0,Math.min(n-1,(i+.5)*n/w-.5))),ys=Array.from({length:hh},(_,j)=>Math.max(0,Math.min(m-1,(j+.5)*m/hh-.5))),f=studioInterpolate(get,xs,ys,n,m);
  for(let k=0;k<f.length;k++){const c=color(f[k]);d[k*4]=c[0];d[k*4+1]=c[1];d[k*4+2]=c[2];d[k*4+3]=255}g.putImageData(im,Math.round(X),Math.round(Y))}g.lineWidth=Math.max(1,u*.8);g.strokeStyle=ink;g.strokeRect(Math.round(X)-.5,Math.round(Y)-.5,w+1,hh+1);
  g.fillStyle=ink;g.textBaseline='alphabetic';g.textAlign='left';font(12.5,true);g.fillText(letter+')',X,Y-8*u);font(12.5);g.fillText(title,X+20*u,Y-8*u);font(10.5);g.fillStyle=soft;g.strokeStyle=ink;g.textAlign='center';
  for(const v of nice(x0,x1,5)){const x=X+(v-x0)/(x1-x0)*w;g.beginPath();g.moveTo(x,Y+hh);g.lineTo(x,Y+hh+4*u);g.stroke();g.fillText(String(v),x,Y+hh+15*u)}g.textAlign='right';g.textBaseline='middle';for(const v of nice(y0,y1,5)){const y=Y+(v-y0)/(y1-y0)*hh;g.beginPath();g.moveTo(X,y);g.lineTo(X-4*u,y);g.stroke();g.fillText(String(v),X-7*u,y)}
  g.textBaseline='alphabetic';g.textAlign='center';g.fillText(xl,X+w/2,Y+hh+28*u);g.save();g.translate(X-31*u,Y+hh/2);g.rotate(-Math.PI/2);g.fillText(yl,0,0);g.restore();marks?.(X,Y,w,hh);
 };
 const {model,shot}=e,x0=e.x[0],x1=e.x.at(-1),vp=model.data;let lo=Infinity,hi=0;for(const v of vp){if(v<lo)lo=v;if(v>hi)hi=v}const speed=v=>velocityColor(1500+4000*(v-lo)/(hi-lo||1)),amp=a=>v=>{const q=Math.max(0,Math.min(255,Math.round(127.5*(1+v/a))))*3;return [wave[q],wave[q+1],wave[q+2]]};
 plot(0,0,'a','Earth: '+e.name,{n:e.n,m:model.nz,get:(i,j)=>vp[i*model.nz+j],color:speed,x0,x1,y1:model.depth/1000,xl:'Distance (km)',yl:'Depth (km)',marks:(X,Y,w,hh)=>{const x=X+(shot.sx-x0)/(x1-x0)*w;g.fillStyle=dark?'#fff':'#d22';g.beginPath();g.moveTo(x,Y);g.lineTo(x-5*u,Y-7*u);g.lineTo(x+5*u,Y-7*u);g.fill();
  const bx=X+w-86*u,by=Y+hh-20*u;g.fillStyle=back;g.globalAlpha=.86;g.fillRect(bx-5*u,by-5*u,86*u,22*u);g.globalAlpha=1;for(let i=0;i<76*u;i++){const c=speed(lo+(hi-lo)*i/(76*u));g.fillStyle='rgb('+c.slice(0,3)+')';g.fillRect(bx+i,by,1.5,6*u)}g.fillStyle=ink;font(8.5);g.textAlign='left';g.fillText((lo/1000).toFixed(1),bx,by+14*u);g.textAlign='right';g.fillText((hi/1000).toFixed(1)+' km/s',bx+77*u,by+14*u)}});
 const ns=e.ns,end=e.end,m=Math.min(ns,Math.round(end/e.dt)),gain=Float32Array.from({length:ns},(_,j)=>((j+1)*e.dt)**1.2),sa=level(shot.clean.map((v,k)=>v*gain[k%ns]),.95),near=shot.x.map(v=>v-shot.sx),edges=a=>{const d=(a.at(-1)-a[0])/(a.length-1||1)/2;return {x0:a[0]-d,x1:a.at(-1)+d}},pic=(noise)=>({n:shot.n,m:ns,get:(i,j)=>(shot.clean[i*ns+j]+(noise?shot.noise[i*ns+j]:0))*gain[j],color:amp(sa),...edges(near),y1:ns*e.dt,xl:'Offset (km)',yl:'Time (s)',wiggle:shot.n<=64?sa*1.3:0});
 plot(1,0,'b','Shot at '+shot.sx.toFixed(1)+' km',pic(false));plot(2,0,'c','The shot with noise',pic(true));
 const sec=(a,l)=>({n:e.n,m,get:(i,j)=>a[i*ns+j],color:amp(l),x0,x1,y1:m*e.dt,xl:'Distance (km)',yl:'Two-way time (s)'}),cl=level(e.clean.filter((_,k)=>k%ns<m));
 plot(0,1,'d','Ideal section, '+e.freq+' Hz',sec(e.target,level(e.target,.96)));plot(1,1,'e','Image, clean shots',sec(e.clean,cl));plot(2,1,'f','Image, shots with noise',sec(e.noisy,cl));
 return cv;
}
const words=e=>e.name+'. '+e.shots+' shots with the '+(e.rock||'acoustic')+' wave equation, Ricker pulse of '+e.freq+' Hz, '+e.offsets+' offsets to '+Math.round(e.far)+' m'+(e.surface==='free'?', free surface with ghosts and multiples':', absorbing surface')+'. Noise: '+e.noise.toLowerCase()+(e.noise==='None'?'':', signal to noise '+db(e.ratio)+' in the shots and '+db(e.imageRatio)+' in the image')+'. Kirchhoff prestack depth migration with '+(e.velocity===100?'':e.velocity+' % of ')+'the velocity of the model, shown in vertical two-way time. The ideal section is the reflectivity of the earth with the same pulse. Match with it: '+percent(e.match)+' clean, '+percent(e.matchNoisy)+' with noise.';
/* Files */
const file=e=>e.name.toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'')+'_'+e.freq+'hz'+(e.rock==='elastic'?'_elastic':'')+(e.velocity===100?'':'_v'+e.velocity),picture=(e,wide,type,q)=>new Promise(r=>draw(document.createElement('canvas'),e,wide,$('erLook').value).toBlob(async b=>r(new Uint8Array(await b.arrayBuffer())),type,q));
const facts=e=>({software:'SeisModel Studio '+document.querySelector('meta[name=version]').content,when:e.when,earth:e.name,earthId:e.id,peakFrequencyHz:e.freq,shots:e.shots,offsets:e.offsets,farthestOffsetM:e.far,surface:e.surface,waves:e.rock,migrationVelocityPercent:e.velocity,noise:e.noise,seed:e.seed,quality:e.quality,sampleIntervalS:e.dt,samples:e.ns,traces:e.n,signalToNoiseShotsDb:Number.isFinite(e.ratio)?+e.ratio.toFixed(2):null,signalToNoiseImageDb:Number.isFinite(e.imageRatio)?+e.imageRatio.toFixed(2):null,matchClean:+e.match.toFixed(4),matchNoisy:+e.matchNoisy.toFixed(4),seconds:+e.seconds.toFixed(1),caption:words(e)});
function section(e,a,text){const c=D.c,k=e.x.length;return waveSegy(Array.from({length:k},(_,i)=>{const x=e.x[i]*1000,q=geom(c,x/c.dx,0,0);return {id:1,ffid:1,channel:i+1,offset:0,sx:q.mx,sy:q.my,gx:q.mx,gy:q.my,sourceDepth:0,receiverDepth:0,cdp:Math.round(x/c.dx)+1,il:c.il,data:a.subarray(i*e.ns,(i+1)*e.ns)}}),e.ns,e.dt*1000,[text+' / '+e.name.toUpperCase()])}
async function save(e,q,noise){
 say(e.name+': writing the files…');await rest();const bytes=v=>v instanceof Uint8Array?v.buffer.slice(v.byteOffset,v.byteOffset+v.byteLength):v,all=[['figure.png',await picture(e,2400,'image/png')],['settings.json',new TextEncoder().encode(JSON.stringify(facts(e),null,1))],['image_clean.sgy',section(e,e.clean,'IMAGE OF THE CLEAN SHOTS')],['image_noisy.sgy',section(e,e.noisy,'IMAGE OF THE SHOTS WITH NOISE')],['ideal.sgy',section(e,e.target,'IDEAL SECTION')],['shots_clean.sgy',studioNoiseLab.shotFile(q.list,'clean')],...(e.noise==='None'?[]:[['shots_noisy.sgy',studioNoiseLab.shotFile(q.list,'noisy',noise.shots,noise.layers)]])];
 download(file(e)+'.zip',[zipStore(all.map(([k,v])=>[file(e)+'/'+k,bytes(v)]))].flat(),'application/zip');
}
/* Window */
function list(){
 $('erList').hidden=!runs.length;$('erNone').hidden=!!runs.length;if(!runs.length)requestAnimationFrame(()=>studioFirst.pair('erFirst'));$('erPaper').hidden=!runs.length;for(const i of ['erMain','erPng','erPdf','erTable'])$(i).disabled=!shown;
 $('erList').querySelector('tbody').replaceChildren(...runs.map(e=>{const r=document.createElement('tr');r.setAttribute('aria-selected',String(e===shown));r.tabIndex=0;r.append(...[e.name,e.shots+' at '+e.freq+' Hz',e.rock==='elastic'?'Elastic':'Acoustic',e.velocity+' %',e.noise,db(e.ratio),db(e.imageRatio),percent(e.match),percent(e.matchNoisy),e.seconds<100?Math.round(e.seconds)+' s':(e.seconds/60).toFixed(1)+' min'].map(t=>Object.assign(document.createElement('td'),{textContent:t})));r.onclick=()=>{shown=e;list()};r.onkeydown=k=>{if(k.key==='Enter')r.onclick()};return r}));
 if(shown)draw($('erFigure'),shown,1800,$('erLook').value);
}
const chosen=()=>[...$('erEarths').querySelectorAll('input:checked')].map(n=>n.value);
async function plan(){const n=chosen().length,fast=await studioWaveParts.probe();$('erGo').disabled=!n||working;$('erGo').textContent=n>1?'Run '+n+' earths':'Run';const [share,places,count]=levels[$('erQuality').value][fast?'fast':'slow'];$('erPlan').textContent='About '+places+' image traces and '+count+' offsets, at '+Math.round(share*100)+' % of the frequency of the model, '+(fast?'on the graphics processor.':'on the processor. A graphics processor allows higher quality.')}
$('erGo').onclick=async()=>{
 const names=chosen(),id=++turn,o={quality:$('erQuality').value,far:Number($('erFar').value)||4000,surface:$('erSurface').value,rock:$('erRock').value,velocity:Math.max(70,Math.min(130,Number($('erVelocity').value)||100)),noise:$('erNoise').value,seed:Math.max(1,Math.floor(Number($('erSeed').value)||1)),files:$('erFiles').checked};working=true;$('erGo').disabled=true;$('erStop').hidden=$('erProgress').hidden=false;const failed=[];
 try{for(let i=0;i<names.length;i++){$('erProgress').value=(i+.05)/names.length;try{const e=await one(names[i],o,f=>{$('erProgress').value=(i+f)/names.length});if(id!==turn)break;if(e){shown=e;list()}}catch(x){failed.push((E.recipes[names[i]]?.name||'Present model')+': '+x.message)}$('erProgress').value=(i+1)/names.length}
  if(!box.open)box.showModal();say(id!==turn?'Stopped.':failed.length?failed.join(' '):names.length>1?names.length+' earths are ready.':words(shown),failed.length>0)}
 finally{working=false;$('erStop').hidden=$('erProgress').hidden=true;plan();list()}
};
$('erStop').onclick=()=>{turn++;$('plStop').click();say('Stopping…')};
$('erPng').onclick=async()=>download(file(shown)+'.png',[await picture(shown,4000,'image/png')],'image/png');
$('erPdf').onclick=async()=>{const p=studioPdf.create({title:shown.name,footer:'SeisModel Studio '+document.querySelector('meta[name=version]').content}),e=shown;p.heading(e.name,1).image(await picture(e,3000,'image/jpeg',.94),3000,1800,{most:320}).text(words(e));const f=facts(e);p.table(Object.entries(f).filter(([k])=>k!=='caption').map(([k,v])=>[k.replace(/([A-Z])/g,' $1').toLowerCase(),String(v??'none')]),['Setting','Value'],[1,1.6]);download(file(e)+'.pdf',[p.bytes()],'application/pdf')};
$('erTable').onclick=()=>{const rows=runs.map(facts).map(({caption,...f})=>f),keys=Object.keys(rows[0]);download('earth_to_image.csv',[[keys.join(','),...rows.map(r=>keys.map(k=>{const v=String(r[k]??'');return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}).join(','))].join('\n')+'\n'],'text/csv')};
$('erMain').onclick=()=>{const e=shown,lut=paletteLUT(),pan=(title,a)=>{const l=level(a);return {w:e.n,h:e.ns,get:(i,j)=>a[i*e.ns+j],title,lo:-l,hi:l,color:t=>{const q=Math.round(Math.max(0,Math.min(1,t))*255)*3;return [lut[q],lut[q+1],lut[q+2]]},xlabel:'Distance (km)',ylabel:'Two-way time (s)',x:i=>e.x[i],y:j=>j*e.dt,sx:e.x[1]-e.x[0],ux:'km',sy:e.dt,uy:'s',unit:'relative amplitude'}};studioResults.send(e.name,[pan('Ideal section',e.target),pan('Image, clean shots',e.clean),pan('Image, shots with noise',e.noisy)])};
$('erNoise').replaceChildren(new Option('None','None'),...studioNoiseLab.presets.map(k=>new Option(k,k)),new Option('As set in Noise in the shots','Your own'));$('erNoise').value='Rough sea';
{const add=(value,text,on)=>{const l=document.createElement('label'),n=Object.assign(document.createElement('input'),{type:'checkbox',value,checked:on}),cv=document.createElement('canvas'),t=document.createElement('span');cv.width=104;cv.height=48;cv.setAttribute('aria-hidden','true');cv.dataset.earth=value;t.textContent=text;l.append(n,cv,t);n.onchange=plan;$('erEarths').append(l)};add('','Present model',true);for(const k of E.ids)add(k,E.recipes[k].name,false)}
for(const i of ['erQuality','erSurface'])$(i).onchange=plan;$('erLook').onchange=()=>shown&&draw($('erFigure'),shown,1800,$('erLook').value);$('erClose').onclick=()=>box.close();for(const t of ['input','change','keydown'])box.addEventListener(t,e=>e.stopPropagation());
let painted=false;async function pictures(){if(painted)return;painted=true;for(const cv of $('erEarths').querySelectorAll('canvas'))if(cv.dataset.earth){await rest(6);await studioEarthLibrary.picture(cv,cv.dataset.earth)}}
function own(){const cv=$('erEarths').querySelector('canvas'),g=cv.getContext('2d'),from=$('model')||null;g.clearRect(0,0,104,48);if(from?.getContext)try{g.drawImage(from,60,20,from.width-140,from.height-60,0,0,104,48)}catch{}}
function open(earths){if(!box.open)box.showModal();if(earths)for(const n of $('erEarths').querySelectorAll('input'))n.checked=earths.includes(n.value);own();plan();list();pictures()}
// The present model without this window. front(): brings the caller's window to the front. stopped(): true ends the run.
async function quiet({front,stopped=()=>false,part=()=>{},...o}){const id=++turn,watch=setInterval(()=>{if(stopped()&&turn===id){turn++;$('plStop').click()}},150);try{return await one('',{quality:'Draft',far:4000,surface:'off',rock:'acoustic',velocity:100,noise:'None',seed:1,...o,front},part)}finally{clearInterval(watch);if($('prestackLine').open)$('prestackLine').close()}}
return {open,shoot,quiet,runs,draw,ideal,match,words};
})();
window.studioEarthRun=studioEarthRun;

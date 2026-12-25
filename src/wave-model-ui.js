(()=>{
 const lab=$('waveLab'),fields=['waveLine','waveFreq','waveRecord','waveSide'],shotFields=['waveX','waveSZ','waveShots','waveStep','waveRZ'];
 let result=null,job=0,workers=[],timer=0,known=null;const rate={false:5,true:12};
 const n=id=>{const el=$(id);if(!el.value||!el.checkValidity())throw Error('Check '+el.labels[0].firstChild.textContent.trim().toLowerCase()+'.');return Number(el.value);};
 const fmt=(v,d=3)=>Number(v.toPrecision(d));
 const status=(text,error)=>{$('waveStatus').textContent=text;$('waveStatus').toggleAttribute('data-error',!!error);};
 function dataset(){if(!D||busy||liveDirty)throw Error('Generate an up-to-date model first.');return D.c;}
 function extents(c){return {width:(c.nx-1)*c.dx,depth:c.importGrid?(c.importGrid.nz-1)*c.importGrid.dz:c.maxDepth};}
 // Column sampler at any distance along the inline, clamped to the survey.
 function column(c,x,y){const i=Math.max(0,Math.min(c.nx-1,x/c.dx));return c.importGrid?{x:i,y}:earthColumn(c,i,y);}
 // Velocity range on a coarse scan fixes the grid before the fine model is built.
 function range(c,y){
  if(known?.c===c&&known.y===y)return known;
  const {width,depth}=extents(c),cols=Math.min(c.nx,160),aniso=anisotropic(c);let vmin=Infinity,vmax=0;
  for(let i=0;i<cols;i++){
   const col=column(c,cols>1?i*width/(cols-1):0,y);
   for(let z=0;z<=depth;z+=Math.max(2,depth/1500)){const v=earthMaterial(c,col,z)[0],a=aniso?anisoValues(c,col,z):null,fast=a?v*Math.sqrt(1+2*Math.max(0,a[0],a[1])):v,slow=a?v*Math.sqrt(1+2*Math.min(0,a[1])):v;if(slow<vmin)vmin=slow;if(fast>vmax)vmax=fast;}
  }
  return known={c,y,vmin,vmax};
 }
 function settings(){
  const c=dataset(),zero=$('waveMode').value==='zero',line=n('waveLine'),y=c.ny>1?(line-c.il)/c.step:0;
  if(!Number.isInteger(y)||y<0||y>=c.ny)throw Error('Choose an inline on the survey grid.');
  if(c.nx<2)throw Error('At least two crosslines are required.');
  const s={c,y,line:c.il+y*c.step,zero,freq:n('waveFreq'),record:n('waveRecord'),sample:Number($('waveSample').value),side:n('waveSide'),free:!zero&&$('waveFree').checked,shots:1};
  if(!zero)Object.assign(s,{x:n('waveX'),sz:n('waveSZ'),shots:n('waveShots'),step:n('waveStep'),rz:n('waveRZ')});
  const {width,depth}=extents(c),{vmin,vmax}=range(c,y),k=zero?.5:1;
  // A margin covers thin extremes missed by the coarse scan.
  s.plan=wavePlan({width,depth,dx:c.dx,vmin:vmin*k*.98,vmax:vmax*k*1.05,freq:s.freq,record:s.record,sample:s.sample,side:s.side,free:s.free,shots:s.shots,aniso:anisotropic(c)});
  s.width=width;s.depth=depth;
  if(!zero){
   const low=s.free?1:0,h=s.plan.h,node=z=>Math.max(low,Math.round(z/h));
   s.srcNode=node(s.sz);s.recNode=node(s.rz);
   if(s.x+(s.shots-1)*s.step>width+1e-6)throw Error('The last shot is beyond the survey ('+fmt(width,5)+' m).');
   if(Math.max(s.srcNode,s.recNode)>=s.plan.nz)throw Error('Source or receiver is below the model.');
  }
  return s;
 }
 const threads=s=>Math.max(1,Math.min(s.shots,cpuCount()));
 function describe(){
  if(workers.length)return;
  try{
   const s=settings(),p=s.plan,seconds=p.cells*p.nt*s.shots*rate[p.aniso]*1e-9/threads(s);
   $('wavePlanText').textContent='Grid '+p.nx+' × '+p.nz+' at '+fmt(p.h)+' m / '+fmt(p.points,2)+' points per shortest wavelength / '+(p.aniso?s.c.anisoMode+' / ':'')+p.nt+' steps of '+fmt(p.dt*1000)+' ms'+(s.zero?'':' / Source '+fmt(s.srcNode*p.h)+' m, receivers '+fmt(s.recNode*p.h)+' m deep')+' / About '+(seconds<90?Math.max(1,Math.round(seconds))+' s':Math.round(seconds/60)+' min');
   $('waveRun').disabled=false;status('');
  }catch(e){$('wavePlanText').textContent='';$('waveRun').disabled=true;status(e.message,true);}
 }
 // Average four sub-samples per cell: slowness of the layered medium uses
 // harmonic bulk modulus and mean density, so thin beds keep correct timing.
 async function build(s,id){
  const {plan:p,c,y}=s,vp=new Float32Array(p.nx*p.nz),rho=new Float32Array(vp.length),extra=p.aniso?Array.from({length:3},()=>new Float32Array(vp.length)):null;let raised=0;
  studioCheckAllocation(vp.length*(p.aniso?20:8)+p.cells*4*(p.aniso?17:11)+p.nx*p.ns*4*s.shots+48*1048576,'Wave-equation modelling',[]);
  let stamp=performance.now();
  for(let i=0;i<p.nx;i++){
   const col=column(c,(i-p.pad)*p.h,y);
   for(let j=0;j<p.nz;j++){
    let compliance=0,mass=0,e=0,d=0,dip=0;
    for(let q=0;q<4;q++){const z=Math.max(0,Math.min(s.depth,(j+(q-1.5)/4)*p.h)),[v,r]=earthMaterial(c,col,z);compliance+=1/(r*v*v);mass+=r;if(extra){const a=anisoValues(c,col,z);e+=a[0]/4;d+=a[1]/4;dip+=a[2]/4;}}
    // The pseudo-acoustic equations need epsilon at or above delta.
    if(extra){const k=i*p.nz+j;if(e<d-1e-6)raised++;extra[0][k]=Math.max(e,d);extra[1][k]=d;extra[2][k]=dip;}
    rho[i*p.nz+j]=mass/4;vp[i*p.nz+j]=Math.sqrt(16/(compliance*mass));
   }
   if(performance.now()-stamp>14){
    status('Building model '+Math.round(100*i/p.nx)+'%');$('waveProgress').value=.05*i/p.nx;
    await new Promise(r=>setTimeout(r,0));stamp=performance.now();
    if(id!==job)throw Error('Cancelled');
   }
  }
  return {vp,rho,aniso:extra&&{eps:extra[0],delta:extra[1],dip:s.c.anisoMode==='TTI'?extra[2]:null},raised:raised/vp.length};
 }
 function stop(){job++;workers.forEach(w=>w.terminate());workers=[];$('waveFields').disabled=$('waveShotFields').disabled=false;$('waveRun').textContent='Run';$('waveProgress').hidden=true;}
 async function run(){
  if($('waveProgress').hidden===false){stop();describe();status('Cancelled');return;}
  let s;try{s=settings();}catch(e){status(e.message,true);return;}
  const id=++job,started=performance.now();let url;
  $('waveFields').disabled=$('waveShotFields').disabled=true;$('waveRun').textContent='Cancel';$('waveProgress').hidden=false;$('waveProgress').value=0;
  try{
   const {vp,rho,aniso,raised}=await build(s,id),p=s.plan,shots=Array(s.shots),part=new Float64Array(s.shots);
   const zero=s.zero?waveReflectors(vp,rho,p.nx,p.nz,aniso?.dip&&aniso.dip.map((a,k)=>{const q=1+2*aniso.eps[k]*Math.sin(a)**2;return Math.sqrt(.5*q+.5*Math.sqrt(Math.max(0,q*q-2*(aniso.eps[k]-aniso.delta[k])*Math.sin(2*a)**2)));})):null;
   url=URL.createObjectURL(new Blob([waveWorkerSource()],{type:'text/javascript'}));
   let next=0;const begun=performance.now(),count=threads(s);
   await Promise.all(Array.from({length:count},()=>new Promise((resolve,reject)=>{
    const w=new Worker(url);workers.push(w);let current;
    const go=()=>{
     if(next>=s.shots){resolve();return;}
     current=next++;
     const x=s.x+current*s.step;
     w.postMessage({plan:p,vp:zero?.vp||vp,rho:zero?.rho||rho,options:{...aniso,...(zero?{reflect:zero.reflect,receiverZ:0,frames:60}:{shot:{x:p.pad+Math.round(x/p.h),z:s.srcNode},receiverZ:s.recNode,frames:current?0:60})}});
    };
    w.onerror=e=>reject(Error(e.message||'Worker failed'));
    w.onmessage=({data:m})=>{
     if(id!==job)return;
     if(m.error){reject(Error(m.error));return;}
     if(m.progress!==undefined){part[current]=m.progress;const f=part.reduce((a,b)=>a+b,0)/s.shots;$('waveProgress').value=.05+.95*f;status('Propagating waves '+Math.round(100*f)+'%'+(s.shots>1?' / '+s.shots+' shots':''));return;}
     part[current]=1;shots[current]=m;go();
    };
    go();
   })));
   if(id!==job)return;
   rate[p.aniso]=Math.max(2,(performance.now()-begun)*1e6*count/(p.cells*p.nt*s.shots));
   result={s,vp,rho,shots};known=null;
   stop();describe();
   $('waveShot').replaceChildren(...shots.map((_,i)=>new Option(s.zero?'Section':(i+1)+' / X '+fmt(sourceX(s,i),5)+' m',String(i))));
   $('waveShot').disabled=s.shots<2;$('waveExport').disabled=false;
   const frames=shots[0].movie.length;$('waveFrame').max=frames-1;$('waveFrame').value=Math.floor(frames/3);$('waveFrame').disabled=$('wavePlay').disabled=!frames;
   paint();status('Complete in '+fmt((performance.now()-started)/1000)+' s / '+s.shots*columns(s).length+' traces'+(raised>5e-5?' / Epsilon raised to delta in '+fmt(100*raised,2)+'% of cells':''));
  }catch(e){if(id===job){stop();describe();status(e.message,true);}}
  finally{if(url)URL.revokeObjectURL(url);}
 }
 const sourceX=(s,i)=>Math.round((s.x+i*s.step)/s.plan.h)*s.plan.h;
 // Trace positions inside the survey. Grid nodes at bins, or every node if the grid is coarser.
 function columns(s){const every=Math.max(1,Math.round(s.c.dx/s.plan.h)),out=[];for(let i=0;i*every*s.plan.h<=s.width+1e-6;i++)out.push(i*every);return out;}
 function frame(cv,xMax,yMax,xLabel,yLabel){
  const w=cv.clientWidth,h=cv.clientHeight,d=Math.min(devicePixelRatio||1,3);cv.width=w*d;cv.height=h*d;
  const g=cv.getContext('2d'),L=46,T=10,R=w-10,B=h-32;g.scale(d,d);g.fillStyle='#ceddea';g.strokeStyle='#607387';g.font='10px monospace';
  for(let k=0;k<=4;k++){const x=L+(R-L)*k/4,y=T+(B-T)*k/4;g.textAlign='right';g.fillText(String(fmt(yMax*k/4)),L-5,y+3);g.textAlign=k===4?'right':'center';g.fillText(String(fmt(xMax*k/4,4)),x,B+13);g.beginPath();g.moveTo(L-3,y);g.lineTo(L,y);g.moveTo(x,B);g.lineTo(x,B+3);g.stroke();}
  g.textAlign='center';g.fillText(xLabel,(L+R)/2,h-5);g.save();g.translate(9,(T+B)/2);g.rotate(-Math.PI/2);g.fillText(yLabel,0,0);g.restore();
  return {g,L,T,R,B,d};
 }
 function image(box,fn){
  const {g,L,T,R,B,d}=box,w=Math.round((R-L)*d),h=Math.round((B-T)*d),im=g.createImageData(w,h);
  for(let x=0;x<w;x++)for(let y=0;y<h;y++)fn((x+.5)/w,(y+.5)/h,im.data,(y*w+x)*4);
  g.putImageData(im,Math.round(L*d),Math.round(T*d));
 }
 function paintGather(){
  const {s,shots}=result,p=s.plan,a=shots[Number($('waveShot').value)||0].traces,cols=columns(s),power=Number($('waveTGain').value);
  const weight=Float64Array.from({length:p.ns},(_,j)=>((j+1)/p.ns)**power),pool=[];
  const get=(i,j)=>a[(cols[i]+p.pad)*p.ns+j]*weight[j];
  for(let i=0;i<cols.length;i+=Math.ceil(cols.length/80))for(let j=0;j<p.ns;j+=3)pool.push(Math.abs(get(i,j)));
  pool.sort((x,y)=>x-y);
  const clip=(pool[Math.floor(pool.length*.98)]||1e-30)/10**(Number($('waveGain').value)-.6),lut=paletteLUT();
  image(frame($('waveGather'),s.width,(p.ns-1)*p.sample/1000,s.zero?'Distance (m)':'Receiver X (m)',s.zero?'Two-way time (s)':'Time (s)'),(u,v,data,k)=>{
   const x=u*(cols.length-1),y=v*(p.ns-1),i=Math.min(cols.length-2,Math.floor(x)),j=Math.min(p.ns-2,Math.floor(y)),fx=x-i,fy=y-j;
   const z=(get(i,j)*(1-fy)+get(i,j+1)*fy)*(1-fx)+(get(i+1,j)*(1-fy)+get(i+1,j+1)*fy)*fx,q=Math.max(0,Math.min(255,Math.round(127.5+127.5*z/clip)))*3;
   data[k]=lut[q];data[k+1]=lut[q+1];data[k+2]=lut[q+2];data[k+3]=255;
  });
  $('waveGatherTitle').textContent=s.zero?'Zero-offset section / Inline '+s.line+' / unmigrated':'Shot gather / Inline '+s.line+' / Source X '+fmt(sourceX(s,Number($('waveShot').value)||0),5)+' m';
 }
 function paintMovie(){
  const {s,shots,vp}=result,p=s.plan,{movie,mx,mz,step}=shots[0],f=movie[Number($('waveFrame').value)];if(!f)return;
  let max=0,lo=Infinity,hi=0;for(const v of f.data)max=Math.max(max,Math.abs(v));for(const v of vp){if(v<lo)lo=v;if(v>hi)hi=v;}
  const span=Math.max(1,hi-lo),clip=Math.max(1e-30,max*.35)/10**(Number($('waveGain').value)-.6),width=s.width;
  const box=frame($('waveMovie'),width,(p.nz-1)*p.h,'Distance (m)','Depth (m)');
  image(box,(u,v,data,k)=>{
   const i=p.pad+u*width/p.h,j=v*(p.nz-1),shade=70+150*(vp[Math.min(p.nx-1,Math.round(i))*p.nz+Math.round(j)]-lo)/span;
   const x=Math.min(mx-1.001,i/step),y=Math.min(mz-1.001,j/step),a=Math.floor(x),b=Math.floor(y),fx=x-a,fy=y-b,A=Math.min(mx-1,a+1),B=Math.min(mz-1,b+1);
   const z=Math.max(-1,Math.min(1,((f.data[a*mz+b]*(1-fy)+f.data[a*mz+B]*fy)*(1-fx)+(f.data[A*mz+b]*(1-fy)+f.data[A*mz+B]*fy)*fx)/clip)),m=Math.abs(z),c=z>0?[230,40,40]:[30,80,235];
   for(let q=0;q<3;q++)data[k+q]=shade*(1-m)+c[q]*m;data[k+3]=255;
  });
  if(!s.zero){const {g,L,T,R,B}=box;g.fillStyle='#ffe14d';g.beginPath();g.arc(L+(R-L)*sourceX(s,0)/width,T+(B-T)*s.srcNode/(p.nz-1),4,0,7);g.fill();}
  $('waveTime').textContent=Math.round(f.time)+' ms';
  $('waveMovieTitle').textContent=s.zero?'Upgoing field / half-velocity experiment':'Wavefield over velocity model'+(s.shots>1?' / first shot':'');
 }
 function paint(){if(result&&lab.open){paintGather();paintMovie();}}
 function play(on){clearInterval(timer);timer=0;$('wavePlay').textContent=on?'Pause':'Play';if(on)timer=setInterval(()=>{const f=$('waveFrame');f.value=(Number(f.value)+1)%(Number(f.max)+1);paintMovie();},110);}
 function exportSegy(){
  const {s,shots}=result,{c,plan:p}=s,cols=columns(s),traces=[],at=x=>{const q=geom(c,x/c.dx,s.y,0);return [q.mx,q.my];};
  shots.forEach((shot,k)=>cols.forEach((col,i)=>{
   const x=col*p.h,[gx,gy]=at(x),X=s.zero?x:sourceX(s,k),[sx,sy]=at(X);
   traces.push({data:shot.traces.subarray((col+p.pad)*p.ns,(col+p.pad+1)*p.ns),ffid:s.zero?1:k+1,channel:i+1,offset:x-X,sx,sy,gx,gy,sourceDepth:s.zero?0:s.srcNode*p.h,receiverDepth:s.zero?0:s.recNode*p.h,cdp:s.zero?i+1:Math.round((x+X)/c.dx)+1,il:s.line});
  }));
  const text=[(s.zero?'ZERO-OFFSET SECTION, EXPLODING REFLECTORS, UNMIGRATED':'SHOT GATHERS'),'SEISMODEL STUDIO '+document.querySelector('meta[name=version]').content,'2D VARIABLE-DENSITY '+(p.aniso?'PSEUDO-ACOUSTIC '+c.anisoMode:'ACOUSTIC')+' FINITE DIFFERENCE / INLINE '+s.line,'RICKER '+s.freq+' HZ / ZERO TIME AT WAVELET PEAK / RELATIVE PRESSURE','GRID '+fmt(p.h,6)+' M / STEP '+fmt(p.dt*1000,6)+' MS / '+(s.free?'FREE SURFACE':'ABSORBING SURFACE'),'FFID BYTE 9 / CHANNEL 13 / CDP 21 / OFFSET 37 / COORDINATES 73-88'];
  download(s.zero?'wave_zero_offset.sgy':'wave_shots.sgy',[waveSegy(traces,p.ns,p.sample,text)]);
 }
 function mode(){const zero=$('waveMode').value==='zero';
  $('waveNote').textContent=(zero?'Reflectors radiate together at time zero through half the model velocity. Shows unmigrated diffractions and bow ties. Multiples, transmission loss and vertical fault-plane reflections are not modelled.':'Acoustic variable-density waves in the vertical plane of the inline. Includes diffractions, refractions, internal multiples and, with a free surface, ghosts and surface multiples.')+(D&&anisotropic(D.c)?' '+D.c.anisoMode+' anisotropy from the earth model is included. A weak slow shear event can follow the P wave where epsilon exceeds delta.':' For VTI or TTI, turn on anisotropy in the earth model.')+' Shear waves, attenuation and out-of-plane energy are not included. Effects & correction settings do not apply. Display gains do not change exported samples.';
  $('waveShotFields').hidden=zero;$('waveShotFields').style.display=zero?'none':'';$('waveFree').closest('label').hidden=zero;$('waveFree').closest('label').style.display=zero?'none':'';describe();}
 function reset(c){
  const {width}=extents(c);$('waveLine').value=c.il+Math.floor(c.ny/2)*c.step;$('waveLine').min=c.il;$('waveLine').max=c.il+(c.ny-1)*c.step;$('waveLineBox').hidden=c.ny<2;
  $('waveX').value=Math.round(width/2/c.dx)*c.dx;$('waveX').max=width;
 }
 let seen=null;
 function open(){lab.showModal();if(D&&!liveDirty&&!busy&&seen!==D.c){seen=D.c;reset(D.c);}mode();paint();}
 $('wsWave').addEventListener('click',open);
 $('waveClose').onclick=()=>lab.close();
 lab.addEventListener('close',()=>play(false));
 $('waveForm').onsubmit=e=>{e.preventDefault();run();};
 $('waveForm').addEventListener('input',e=>{e.stopPropagation();if(e.target===$('waveMode'))mode();else describe();});
 $('waveForm').addEventListener('change',e=>e.stopPropagation());
 $('waveShot').onchange=e=>{e.stopPropagation();paintGather();};
 for(const id of ['waveGain','waveTGain'])$(id).oninput=e=>{e.stopPropagation();paint();};
 $('waveFrame').oninput=e=>{e.stopPropagation();play(false);if(result)paintMovie();};
 $('wavePlay').onclick=()=>play(!timer);
 $('waveExport').onclick=()=>{try{exportSegy();}catch(e){status(e.message,true);}};
 new ResizeObserver(paint).observe($('waveGather'));
 document.addEventListener('seismodel-generated',()=>{if(lab.open&&!workers.length)mode();});
})();

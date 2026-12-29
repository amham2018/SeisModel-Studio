// Method window: checks of the settings against the model, each with a fix where one exists, and the map of what the survey illuminates.
const methodRound=(v,list=[1,1.25,2,2.5,4,5,8])=>{const p=10**Math.floor(Math.log10(v));return +([...list].reverse().find(a=>a*p<=v+1e-9)*p||p).toPrecision(3);};
// Dips, thin beds and lateral velocity change of the present model, on the middle line.
function methodModel(c){
 const store=methodModel.store??={key:null,value:null},key=[D,c.engineDensity].map(v=>v===D?(D.checkId??=Math.random()):v).join();if(store.key===key)return store.value;
 const y=(c.ny-1)>>1,n=Math.min(c.nx-1,96),dips=[],gaps=[],mean=[],constant=c.engineDensity!=='Model',q={...c,modelMethod:'psf',angleStack:'Off'};let deepest=0;
 for(let i=0;i<n;i++){
  const x=Math.round(i*(c.nx-2)/Math.max(1,n-1)),a=engineColumnOf(q,x,y,constant),t=forwardEngines.engineClock(a).time(c.maxDepth*.8);mean.push(c.maxDepth*.8/t);deepest=Math.max(deepest,forwardEngines.engineClock(a).time(c.maxDepth));
  for(let k=1;k<a.z.length;k++)if(a.r[k]&&a.r[k-1])gaps.push([a.z[k]-a.z[k-1],a.v[k]]);
  if(c.importGrid||c.nx<3)continue;const b=engineColumnOf(q,x+1,y,constant);if(b.z.length===a.z.length)for(let k=0;k<a.z.length;k++)if(Math.abs(a.r[k])>.005)dips.push(Math.atan(Math.abs(b.z[k]-a.z[k])/c.dx)*180/Math.PI);
 }
 const at=(l,p)=>l.length?l.sort((a,b)=>a-b)[Math.floor(p*(l.length-1))]:0;gaps.sort((a,b)=>a[0]/a[1]-b[0]/b[1]);const thin=gaps[Math.floor(gaps.length*.25)]||null;
 store.key=key;return store.value={dip:at(dips,.96),thin,lateral:(Math.max(...mean)-Math.min(...mean))/mean.reduce((s,v)=>s+v/mean.length,0),time:deepest};
}
const engineColumnOf=(c,x,y,constant)=>forwardEngines.engineColumn(c,x,y,constant);
function methodChecks(c){
 const out=[],m=c.modelMethod,engine=!!engineNames[m],depth=c.domain==='Depth',add=(ok,text,fix)=>out.push({ok,text,fix});if(['ray','eikonal','fmm','dijkstra'].includes(m))return out;
 const q=methodModel(c),s=forwardEngines.engineSurvey(c,{constant:c.engineDensity!=='Model'}),high=forwardEngines.engineWavelet(c,.05,0).high,column=m==='convolution'||m==='reflectivity'||m==='elastic'&&(c.elDiffraction||'Off')==='Off',layered=m==='reflectivity'||m==='elastic';
 // Vertical sampling. In depth the slowest layer has the shortest wavelength.
 if(depth){const most=s.vmin/(4*high);if(c.dz>most*1.02)add(false,'Depth samples of '+c.dz+' m are too coarse for '+high.toFixed(0)+' Hz.',{label:'Use '+methodRound(most*.8)+' m',set:{dz:methodRound(most*.8)}});else add(true,'Depth interval of '+c.dz+' m resolves '+high.toFixed(0)+' Hz.');}
 else{const most=500/high,end=(c.ns-1)*c.dt/1000;if(c.dt>most*1.02)add(false,'Time samples of '+c.dt+' ms are too coarse for '+high.toFixed(0)+' Hz.',{label:'Use '+methodRound(most*.8,[1,2,4,5])+' ms',set:{dt:methodRound(most*.8,[1,2,4,5])}});else add(true,'Time interval of '+c.dt+' ms resolves '+high.toFixed(0)+' Hz.');
  if(q.time>end+.02&&!c.regional){const ns=Math.ceil((q.time+.1)*1000/c.dt/10)*10+1;add(false,'The record ends at '+(1000*end).toFixed(0)+' ms, but the model reaches '+(1000*q.time).toFixed(0)+' ms.',ns<=Number($('ns').max||1e9)?{label:'Record it all',set:{ns}}:null);}}
 if(q.dip>1){
  const most=Math.asin(Math.min(1,s.vmin/(6*effectFreq(c)*c.dx)))*180/Math.PI,limit=m==='ermmig'&&c.migAngle?Math.min(c.engineAngle,c.migAngle):c.engineAngle,deg=q.dip.toFixed(0)+'°';
  if(column&&(q.dip>20||q.lateral>.12)&&!layered)add(false,'Beds dip up to '+deg+'. Convolution keeps every edge sharp, which a migrated section does not.',{label:'Use adaptive PSF',set:{modelMethod:'psf'}});
  else if(layered&&column&&q.dip>20)add(false,'Beds dip up to '+deg+', but each trace treats its layers as flat.',m==='elastic'&&c.elWave!=='PS'?{label:depth?'Migrated response':'Add diffractions',set:{elDiffraction:depth?'Migrated':'Unmigrated'}}:null);
  if(engine&&!column){if(q.dip+5>limit&&limit<80){const v=Math.min(80,Math.ceil((q.dip+12)/5)*5);add(false,'The aperture of '+limit+'° cuts beds that dip up to '+deg+'.',{label:'Use '+v+'°',set:{engineAngle:v,...(m==='ermmig'&&c.migAngle?{migAngle:0}:{})}});}else add(true,'The aperture of '+limit+'° holds beds that dip up to '+deg+'.');}
  if(most<q.dip)add(false,'In the slowest layers, dips above '+most.toFixed(0)+'° look stepped at '+c.dx+' m between traces. Set a smaller trace interval in Survey.');
 }
 if(m==='ermmig'&&q.lateral>.06&&['phaseshift'].includes(c.engineMigration))add(false,'Velocity changes by '+(100*q.lateral).toFixed(0)+'% along the line. Phase shift assumes one velocity per depth.',{label:'Use PSPI',set:{engineMigration:'oneway'}});
 if(engine&&c.engineDensity!=='Model')add(false,'Density is constant, so reflections come from velocity alone.',{label:'Use model density',set:{engineDensity:'Model'}});
 if(q.thin){const [h,v]=q.thin,t=v/(4*effectFreq(c));if(h<t)add(null,'A quarter of the beds are thinner than '+Math.ceil(h)+' m, below tuning at '+t.toFixed(0)+' m for '+effectFreq(c).toFixed(0)+' Hz. Their top and base merge.');}
 if(layered&&c.domain!=='Depth'&&c.rfSurface>0&&c.rfSeabed!=='On'&&c.water>0)add(false,'Free-surface multiples need the seabed reflection.',{label:'Turn it on',set:{rfSeabed:'On'}});
 if(engine)try{const p=forwardEngines.enginePlan(c,undefined,cpuCount());if(p.seconds>60&&c.engineAccuracy!=='Fast')add(false,'This run takes about '+Math.round(p.seconds/60)+' min.',{label:'Use Fast',set:{engineAccuracy:'Fast'}});}catch{}
 return out;
}
function paintMethodChecks(c,refresh){
 const box=$('methodChecks');let list=[];try{if(c&&D)list=methodChecks(c);}catch{}list.sort((a,b)=>(a.ok===false?0:a.ok===null?1:2)-(b.ok===false?0:b.ok===null?1:2));box.hidden=!list.length;
 $('methodChecksList').replaceChildren(...list.map(({ok,text,fix})=>{const n=document.createElement('li'),t=document.createElement('span');t.textContent=text;n.className=ok===false?'warn':ok?'good':'note';n.append(t);if(fix){const b=document.createElement('button');b.type='button';b.textContent=fix.label;b.onclick=()=>{for(const [k,v] of Object.entries(fix.set))$(k).value=String(v);if(fix.set.modelMethod)$('modelMethod').dispatchEvent(new Event('change'));engineUI();refresh();b.dispatchEvent(new Event('change',{bubbles:true}));};n.append(b);}return n;}));
}

// Map of the recorded share of beds with one dip, below the middle line or the displayed inline.
const methodLight=(()=>{
 let map=null,key='',wait=0,turn=0;const lut=()=>paletteLUT('viridis');
 function draw(){
  const cv=$('illMap');if(!cv.getClientRects().length)return;const {ctx:g,w,h}=studioPlotCanvas(cv),css=getComputedStyle(cv),v=n=>css.getPropertyValue(n).trim(),L=38,B=18,T=2,W=w-L-4,H=h-T-B;g.clearRect(0,0,w,h);g.font='10.5px '+v('--font');g.fillStyle=v('--muted');if(!map){g.fillText('Tracing rays…',L,20);return;}
  const {nx,nt,dips,fold,best,z,step,top,depth}=map,dip=num('illDip');$('illDipOut').textContent=dip+'°';const p=(dip+top)/step,d=Math.min(dips-2,Math.floor(p)),u=p-d,at=a=>fold[a*dips+d]*(1-u)+fold[a*dips+d+1]*u,RW=160,RH=90,im=new ImageData(RW,RH),t=lut();let sum=0,n=0;
  for(let i=0;i<RW;i++){const x=i/(RW-1)*(nx-1),a=Math.min(nx-2,Math.floor(x)),f=x-a;for(let j=0;j<RH;j++){const zz=j/(RH-1)*depth,one=c=>{let k=0;while(k<nt-2&&z[c*nt+k+1]<zz)k++;const z0=z[c*nt+k],z1=z[c*nt+k+1],s=z1>z0?Math.max(0,Math.min(1,(zz-z0)/(z1-z0))):0;return (1-s)*at(c*nt+k)/Math.max(.02,best[k])+s*at(c*nt+k+1)/Math.max(.02,best[k+1]);},q=Math.max(0,Math.min(1,(1-f)*one(a)+f*one(a+1))),e=3*Math.round(255*q);if(j>RH*.5){sum+=q;n++;}im.data.set([t[e],t[e+1],t[e+2],255],4*(j*RW+i));}}
  const off=document.createElement('canvas');off.width=RW;off.height=RH;off.getContext('2d').putImageData(im,0,0);g.imageSmoothingEnabled=true;g.drawImage(off,L,T,W,H);g.textAlign='right';for(const q of studioTicks(0,depth,4))g.fillText(studioShort(q),L-4,Math.max(9,T+q/depth*H+3));g.textAlign='center';for(const q of studioTicks(0,map.W/1000,5))if(q)g.fillText(studioShort(q)+' km',Math.min(w-16,L+q*1000/map.W*W),h-4);g.textAlign='left';g.fillText('m',2,h-4);
  $('illText').textContent='On average '+Math.round(100*sum/n)+'% of the best flat bed in the lower half. Yellow is fully recorded, dark is a shadow.';
 }
 async function trace(c,k){
  const id=++turn;
  for(let n=0;n<4;n++)try{enginePool.start(cpuCount());const y=(c.ny-1)>>1,r=await enginePool.call('illumination',{c,p:null,y},n,()=>{},++enginePool.run);if(id!==turn)return;map=r;key=k;draw();return;}catch(e){if(id!==turn)return;await new Promise(q=>setTimeout(q,500));if(id!==turn)return;if(n===3)$('illText').textContent=e.message;}
 }
 return {draw,paint(c){
  const box=$('methodIllumination');box.hidden=!c||c.modelMethod!=='psf'||c.psfKernel!=='Survey';clearTimeout(wait);if(box.hidden||!D)return;
  const k=JSON.stringify([forwardEngines.engineOptions(c).lit,c.freq,D.checkId??=Math.random()]);if(k===key){draw();return;}map=null;key='';$('illText').textContent='';draw();wait=setTimeout(()=>trace(c,k),350);
 }};
})();
$('illDip').addEventListener('input',e=>{e.stopPropagation();methodLight.draw();});$('illDip').addEventListener('change',e=>e.stopPropagation());

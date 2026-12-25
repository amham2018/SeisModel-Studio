(()=>{
 const dlg=$('geoQC'),plot=$('geoPlot'),names=['Background','Physical','Selected','Residual'];
 const colors=['#afbdd0','#ffbf69','#59e8d0','#ef94cb'];
 let data,spectral=false,cursor=.5;
 function options(){
   const custom=val('geoMode')==='custom';
   $('geoOptions').hidden=!custom;
   $('geoHint').textContent=regionalState.enabled&&!custom?'Regional models use seismic effects only. Select Custom to include bodies between seabed and deepest horizon.':
    custom?'Set feature strengths or add bodies in Body editor. Regenerate before comparing.':'Feature strength zero disables that feature. Independent bodies are managed in Body editor.';
 }
 $('geoMode').addEventListener('change',options);
 document.addEventListener('seismodel-project-load',options);
 $('geologicalBodies').addEventListener('toggle',options);
 options();
 function spectrum(a){
   const n=labFFTSize(a.length),r=new Float64Array(n),i=new Float64Array(n);
   for(let j=0;j<a.length;j++)r[j]=a[j]*(.5-.5*Math.cos(2*Math.PI*j/Math.max(1,a.length-1)));
   labFFT(r,i);
   return Float64Array.from({length:n/2+1},(_,k)=>Math.hypot(r[k],i[k])/a.length);
 }
 const fmt=n=>Number(n.toPrecision(4));
 function paint(){
   if(!data||!dlg.open)return;
   const {c}=data,series=spectral?data.spectra:data.traces;
   const w=plot.clientWidth,h=plot.clientHeight,d=window.devicePixelRatio||1;
   plot.width=w*d;plot.height=h*d;
   const g=plot.getContext('2d');g.scale(d,d);g.font='12px system-ui';
   const n=series[0].length,step=verticalStep(c),depth=c.domain==='Depth';
   const max=spectral?(depth?.5:500)/step:(n-1)*step,unit=spectral?(depth?'cycles/m':'Hz'):(depth?'m':'ms');
   const peak=series.reduce((p,a)=>a.reduce((m,v)=>Math.max(m,Math.abs(v)),p),1e-15);
   const X=i=>8+i*(w-16)/Math.max(1,n-1);
   g.strokeStyle='#35505b';
   for(let y of [62,137,212,252,290]){g.beginPath();g.moveTo(8,y);g.lineTo(w-8,y);g.stroke()}
   series.forEach((a,j)=>{
     g.fillStyle=g.strokeStyle=colors[j];
     g.fillText(names[j],8+(j%2)*w/2,17+17*Math.floor(j/2));
     g.beginPath();
     a.forEach((v,i)=>g.lineTo(X(i),(j===3?252:137)-v/peak*36));
     g.stroke();
   });
   const i=Math.round(cursor*(n-1));
   g.strokeStyle=g.fillStyle='#fff';g.beginPath();g.moveTo(X(i),45);g.lineTo(X(i),290);g.stroke();
   g.fillText('0',8,309);g.textAlign='right';g.fillText(fmt(max)+' '+unit,w-8,309);
   $('geoRead').textContent=fmt(i*max/Math.max(1,n-1))+' '+unit+' / '+series.map((a,j)=>names[j]+' '+fmt(a[i])).join(' / ');
 }
 function compare(){
   data=null;
   $('geoColumn').disabled=$('geoCSV').disabled=$('geoSpectrum').disabled=true;
   plot.width=plot.width;$('geoRead').textContent='';
   try{
     if(!D||liveDirty||busy)throw Error('Regenerate the model first to compare current settings.');
     const c=D.c,x=num('geoBinX'),y=num('geoBinY');
     if(c.importGrid)throw Error('A layered model is required.');
     if(!['geoBinX','geoBinY'].every(id=>$(id).value&&$(id).checkValidity()))throw Error('Choose bins inside the survey.');
     const bg={...c,geoHistory:'',customBodies:[],gasStrength:0,diffStrength:0,karstStrength:0,impStrength:0,geoMode:'body'};
     const physical=c.geoMode==='seismic'?{...bg,geoHistory:c.geoHistory,customBodies:c.customBodies}:{...c,geoMode:'body'};
     // Regional body geometry is enabled only for custom runs.
     if(c.regional&&c.geoMode==='custom')Object.assign(physical,{geoMode:'custom',geoPhysicalOnly:true,geoScatter:'off',geoCavity:'off',geoShadow:'off'});
     const index=y*c.nx+x;
     const traces=[bg,physical,c].map(model=>traceBlock(model,index,index+1));
     traces.push(traces[2].map((v,i)=>v-traces[1][i]));
     const col=earthColumn(c,x,y),base=earthColumn(bg,x,y);
     const dt=1000*(eventList(c,x,y).at(-1)[0]-eventList(bg,x,y).at(-1)[0]);
     const rms=Math.sqrt(traces[3].reduce((s,v)=>s+v*v,0)/c.ns);
     $('geoSummary').textContent=col.bodies.length+' body intervals / Bottom ΔTWT '+fmt(dt)+' ms / Residual RMS '+fmt(rms)+(col.bodies.some(b=>b.base-b.top<(c.domain==='Depth'?c.dz:c.dt*earthMaterial(c,col,(b.top+b.base)/2)[0]/2000))?' / Thin body below one sample':'');
     data={c,x,y,bg,col,base,traces,spectra:traces.map(spectrum)};
     $('geoColumn').disabled=$('geoCSV').disabled=$('geoSpectrum').disabled=false;
     paint();
   }catch(e){$('geoSummary').textContent=e.message}
 }
 $('geoCompare').onclick=()=>{
   const c=D?.c;
   for(const axis of ['X','Y']){
     const input=$('geoBin'+axis),max=(c?.['n'+axis.toLowerCase()]||1)-1;
     input.max=max;input.value=Math.round(max*(c?.['geo'+axis]??50)/100);
     input.oninput=()=>{data=null;plot.width=plot.width;$('geoRead').textContent='';$('geoSummary').textContent='Press Compare to update.';$('geoCSV').disabled=$('geoColumn').disabled=$('geoSpectrum').disabled=true};
   }
   $('geoDescription').textContent=c?('Generated mode / '+c.geoMode+' / '+c.domain+' / Seed '+c.seed):'';
   dlg.showModal();compare();
 };
 $('geoRefresh').onclick=compare;
 $('geoClose').onclick=()=>dlg.close();
 dlg.onclose=()=>{data=null};
 $('geoSpectrum').onclick=()=>{spectral=!spectral;$('geoSpectrum').textContent=spectral?'Show traces':'Show spectra';paint()};
 plot.onpointermove=e=>{cursor=Math.min(1,Math.max(0,(e.clientX-plot.getBoundingClientRect().left-8)/(plot.clientWidth-16)));paint()};
 new ResizeObserver(paint).observe(plot);
 $('geoCSV').onclick=()=>{
   const {traces,c,x,y}=data;
   const rows=[(c.domain==='Depth'?'depth_m':'time_ms')+',background,physical,selected,residual'];
   for(let i=0;i<c.ns;i++)rows.push([i*verticalStep(c),...traces.map(a=>a[i])].join(','));
   download('response-'+x+'-'+y+'.csv',[rows.join('\n')],'text/csv');
 };
 $('geoColumn').onclick=()=>{
   const {col,c,base,bg,x,y}=data;
   const rows=['depth_m,background_vp_m_s,vp_m_s,delta_vp_m_s,vs_m_s,rho_g_cm3,ai_MRayl,si_MRayl,vp_vs,mask,editor_id'];
   const depths=new Set([...col.bounds,...col.bodies.flatMap(b=>[b.top,b.base])].filter(z=>z<=col.bottom));
   const dz=Math.max(1,col.bottom/50000);
   for(let z=0;z<col.bottom;z+=dz)depths.add(z);
   for(const z of [...depths].sort((a,b)=>a-b)){
     const [v,r]=earthMaterial(c,col,z),v0=earthMaterial(bg,base,z)[0];
     const vs=z<col.water?0:elasticVs(c,v,col.bounds.filter(d=>d<=z).length-1,col,z);
     const body=col.bodies.findLast(b=>z>=b.top&&z<b.base);
     rows.push([z,v0,v,v-v0,vs,r,v*r/1000,vs*r/1000,vs?v/vs:'',+!!body,c.customBodies.indexOf(body?.owner)+1].join(','));
   }
   download('properties-'+x+'-'+y+'.csv',[rows.join('\n')],'text/csv');
 };
})();

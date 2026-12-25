
function tuningStudy(p){
const {vp,rho,hostVp,hostRho,fmin,fmax,nf,dtMs,hmax,nh}=p,dt=dtMs/1000;
if(!Object.values(p).every(Number.isFinite)||!(vp>=500&&vp<=9000&&hostVp>=500&&hostVp<=9000&&rho>=.5&&rho<=5&&hostRho>=.5&&hostRho<=5&&fmin>=5&&fmax<=120&&fmax>=fmin&&Number.isInteger(nf)&&nf>=1&&nf<=12&&dtMs>=.25&&dtMs<=8&&hmax>=1&&hmax<=500&&Number.isInteger(nh)&&nh>=21&&nh<=401))throw Error('Parameters outside supported range');
if(nf>1&&fmin===fmax)throw Error('Use one frequency or specify a frequency range');
if(fmax*dt>.2)throw Error('Sampling too coarse: use at least five samples per dominant period');
const rc=(vp*rho-hostVp*hostRho)/(vp*rho+hostVp*hostRho);if(Math.abs(rc)<1e-12)throw Error('Bed and host impedances are identical');
const pad=Math.ceil(2/fmin/dt),ns=2*pad+Math.ceil(2*hmax/vp/dt)+1;if(ns*nh*nf>4000000)throw Error('Experiment exceeds sample budget; reduce thickness or frequency count, or increase sampling interval');
const times=Float64Array.from({length:ns},(_,i)=>(i-pad)*dt),hs=Float64Array.from({length:nh},(_,i)=>hmax*i/(nh-1)),freqs=Array.from({length:nf},(_,i)=>nf===1?fmin:fmin+(fmax-fmin)*i/(nf-1));
const wave=(f,t)=>{const q=(Math.PI*f*t)**2;return (1-2*q)*Math.exp(-q);};
const series=freqs.map(f=>{const traces=new Float32Array(ns*nh),rows=[];let peak=-1,peakH=0,peakIndex=0;for(let i=0;i<nh;i++){const h=hs[i],delay=2*h/vp;let lo=Infinity,hi=-Infinity;for(let j=0;j<ns;j++){const a=rc*(wave(f,times[j])-wave(f,times[j]-delay));traces[i*ns+j]=a;lo=Math.min(lo,a);hi=Math.max(hi,a);}const pp=hi-lo,norm=pp/(2*Math.abs(rc));rows.push({f,h,delay,pp,norm,quarter:vp/(4*f)});if(norm>peak){peak=norm;peakH=h;peakIndex=i;}}return {f,traces,rows,peak,peakH,peakIndex,quarter:vp/(4*f)};});
return {p,rc,dt,ns,nh,times,hs,series};
}

(()=>{const e=id=>document.getElementById(id);let result=null;studioPerf.tuningRoots=()=>[result];const keys=['vp','rho','hostVp','hostRho','fmin','fmax','nf','dtMs','hmax','nh'],ids=["tunVp","tunRho","tunHostVp","tunHostRho","tunFmin","tunFmax","tunFn","tunDt","tunHmax","tunNh"];const read=()=>Object.fromEntries(keys.map((k,i)=>[k,Number(e(ids[i]).value)]));const exports=['tunCSV','tunTraces','tunMeta','tunPNG'];
let viewer=null,tint='';
function section(r){
 viewer??=studioResultView({name:'Wedge section',canvases:['tunSection'],ratio:'1000 / 420',onChange:v=>{if(v.palette!==tint){tint=v.palette;if(result)render(result);}}});e('tunResults').hidden=false;
 const scale=Math.max(...r.series.map(s=>s.peak))*Math.abs(r.rc)||1e-12,p=r.p;
 viewer.show([r.series.map(s=>({w:r.nh,h:r.ns,get:(i,j)=>s.traces[i*r.ns+j],title:'Synthetic wedge / '+s.f.toFixed(1)+' Hz',short:s.f.toFixed(1)+' Hz',lo:-scale,hi:scale,color:studioSeismicColor,unit:'reflection coefficient',
  xlabel:'Bed thickness (m)',ylabel:'Two-way time (ms)',x:i=>r.hs[i],y:j=>r.times[j]*1000,sx:p.hmax/(r.nh-1),ux:'m',sy:r.dt*1000,uy:'ms',
  marks:(c,b)=>{const y=t=>b.py((t-r.times[0])/r.dt);c.strokeStyle='#172c42';c.setLineDash([6,4]);c.beginPath();c.moveTo(b.px(0),y(0));c.lineTo(b.px(r.nh-1),y(0));c.moveTo(b.px(0),y(0));c.lineTo(b.px(r.nh-1),y(2*p.hmax/p.vp));c.stroke();}}))]);
 if(r.series.length>3&&viewer.state.only<0){viewer.state.only=0;viewer.sync();}
}
function render(r){const cv=e('tunFigure'),{ctx,w:W,h:H}=studioFixedPlot(cv,1200,780),s=r.series[0],p=r.p;ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);ctx.font='16px system-ui';ctx.fillStyle='#172c42';ctx.fillText('Wedge geometry and synthetic section / '+s.f.toFixed(1)+' Hz',70,25);
const x0=75,y0=47,w=1050,h=320,scale=Math.max(...r.series.map(s=>s.peak))*Math.abs(r.rc)*2;const {image:im,left,top}=studioRaster(ctx,x0,y0,w,h),norm=Math.max(scale*.5,1e-12);
for(let y=0;y<im.height;y++)for(let x=0;x<im.width;x++){
 const value=studioSampleGrid(s.traces,r.ns,r.nh,(x+.5)/im.width*(r.nh-1),(y+.5)/im.height*(r.ns-1));
 const a=Math.max(-1,Math.min(1,value/norm)),k=4*(y*im.width+x);
 im.data[k]=255*(1-Math.max(0,-a));im.data[k+1]=255*(1-Math.abs(a));im.data[k+2]=255*(1-Math.max(0,a));im.data[k+3]=255;
}
if(tint){const lut=paletteLUT(tint);for(let y=0,k=0;y<im.height;y++)for(let x=0;x<im.width;x++,k+=4){const a=Math.max(-1,Math.min(1,studioSampleGrid(s.traces,r.ns,r.nh,(x+.5)/im.width*(r.nh-1),(y+.5)/im.height*(r.ns-1))/norm)),q=Math.round(127.5+127.5*a)*3;im.data[k]=lut[q];im.data[k+1]=lut[q+1];im.data[k+2]=lut[q+2];}}
ctx.putImageData(im,left,top);const ty=t=>y0+(t-r.times[0])/(r.times[r.ns-1]-r.times[0])*h;ctx.strokeStyle='#172c42';ctx.setLineDash([6,4]);ctx.beginPath();ctx.moveTo(x0,ty(0));ctx.lineTo(x0+w,ty(0));ctx.moveTo(x0,ty(0));ctx.lineTo(x0+w,ty(2*p.hmax/p.vp));ctx.stroke();ctx.setLineDash([]);ctx.font='12px system-ui';for(let i=0;i<=5;i++){const t=r.times[0]+(r.times[r.ns-1]-r.times[0])*i/5;ctx.fillText((t*1000).toFixed(0),15,y0+h*i/5+4);}ctx.fillText('TWT (ms)',8,40);
const y1=445,h1=250,max=Math.max(1.1,...r.series.map(s=>s.peak))*1.08;ctx.fillStyle='#172c42';ctx.font='16px system-ui';ctx.fillText('Peak-to-peak tuning response / normalized to 2|R|',75,420);ctx.font='12px system-ui';for(let i=0;i<=5;i++){const v=max*i/5,y=y1+h1-i*h1/5;ctx.strokeStyle='#e5e7eb';ctx.beginPath();ctx.moveTo(x0,y);ctx.lineTo(x0+w,y);ctx.stroke();ctx.fillStyle='#172c42';ctx.fillText(v.toFixed(2),25,y+4);}for(let i=0;i<=5;i++){const x=x0+w*i/5;ctx.fillText((p.hmax*i/5).toFixed(1),x-10,y1+h1+20);ctx.fillText((p.hmax*i/5).toFixed(1),x-10,y0+h+20);}ctx.fillText('Bed thickness (m)',W/2-55,y1+h1+38);ctx.fillText('Bed thickness (m)',W/2-55,y0+h+38);
const colors=['#1769aa','#b44b37','#008577','#7449a8','#9a6b16','#326d81'];r.series.forEach((s,i)=>{ctx.strokeStyle=colors[i%colors.length];ctx.lineWidth=1.8;ctx.beginPath();s.rows.forEach((q,j)=>{const x=x0+w*q.h/p.hmax,y=y1+h1-h1*q.norm/max;j?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.stroke();if(s.quarter<=p.hmax){const x=x0+w*s.quarter/p.hmax;ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(x,y1);ctx.lineTo(x,y1+h1);ctx.stroke();ctx.setLineDash([]);}ctx.fillStyle=colors[i%colors.length];ctx.fillText(s.f.toFixed(1)+' Hz',x0+(i%6)*175,745+Math.floor(i/6)*18);});ctx.lineWidth=1;
section(r);
e('tunTable').innerHTML='<table><thead><tr><th>Frequency (Hz)</th><th>Quarter wavelength (m)</th><th>Measured peak thickness (m)</th><th>Normalized peak</th><th>Peak at sweep limit</th></tr></thead><tbody>'+r.series.map(s=>'<tr><td>'+s.f.toFixed(2)+'</td><td>'+s.quarter.toFixed(2)+'</td><td>'+s.peakH.toFixed(2)+'</td><td>'+s.peak.toFixed(4)+'</td><td>'+(s.peakIndex===r.nh-1?'Yes':'No')+'</td></tr>').join('')+'</tbody></table>';e('tunResults').hidden=false;}
studioWatchPlots(['tunFigure'],()=>{if(result)render(result);});
e('tunRun').onclick=async()=>{if(!labJobBegin('Resolution and tuning'))return;try{await labJobTick(0,'Preparing wedge experiment');const r=tuningStudy(read());await labJobTick(.85,'Rendering tuning curves');render(r);result=r;exports.forEach(id=>e(id).disabled=false);e('tunStatus').textContent='Complete / reflection coefficient '+r.rc.toFixed(5)+' / '+r.nh+' thickness samples';labJobEnd();e('tunResults').scrollIntoView({block:'nearest'});}catch(err){e('tunStatus').textContent=err.message;labJobEnd(err);}};
ids.forEach(id=>e(id).addEventListener('input',()=>{if(result){e('tunStatus').textContent='Parameters changed; rerun to update results.';exports.forEach(id=>e(id).disabled=true);}}));
e('tunCSV').onclick=()=>{if(!result)return;const rows=['frequency_hz,thickness_m,bed_twt_ms,peak_to_peak,normalized_peak_to_peak,quarter_wavelength_m'];for(const s of result.series)for(const q of s.rows)rows.push([q.f,q.h,q.delay*1000,q.pp,q.norm,q.quarter].join(','));download('tuning-metrics.csv',[rows.join('\n')],'text/csv');};
e('tunTraces').onclick=()=>{if(!result)return;const r=result,parts=['frequency_hz,thickness_m,twt_ms,amplitude\n'];for(const s of r.series)for(let i=0;i<r.nh;i++){const rows=[];for(let j=0;j<r.ns;j++)rows.push([s.f,r.hs[i],r.times[j]*1000,s.traces[i*r.ns+j]].join(','));parts.push(rows.join('\n')+'\n');}download('tuning-traces.csv',parts,'text/csv');};
e('tunMeta').onclick=()=>{if(!result)return;const r=result;download('tuning-parameters.json',[JSON.stringify({parameters:r.p,reflectionCoefficient:r.rc,model:'Symmetric host, normal-incidence primary-only convolution with zero-phase Ricker wavelet',normalization:'peak-to-peak / (2 * abs(R))',samplingSeconds:r.dt,summary:r.series.map(({f,peak,peakH,quarter,peakIndex})=>({f,peak,peakH,quarter,peakAtSweepLimit:peakIndex===r.nh-1}))},null,2)],'application/json');};
e('tunPNG').onclick=()=>{if(result)e('tunFigure').toBlob(b=>{if(b)download('tuning-study.png',[b],'image/png');});};
})();

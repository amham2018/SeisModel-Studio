(()=>{
const lab=$('qStudy'),chart=$('studyGraph'),g=chart.getContext('2d'),mode=$('studyMode'),note=$('studyNote');
const groups={
    'Source ghost':'ghost','Receiver ghost':'receiverGhost','Absorption':'qFactor freqDecay divergence gainDecay',
    'Random noise':'noise coloredNoise spikeNoise burstNoise bandNoise swellNoise','Coherent noise':'linearNoise surfaceNoise blendNoise stripeNoise rdLowNoise humNoise groundRoll interferenceNoise scatterNoise machineNoise',
    'Multiples':'multiples internalMultiples waterMultiple','Conversions':'converted','Imaging':'smiles swings geoMigNoise geoEdgeDiff psfSigma',
    'Trace defects':'staticJitter gainJitter deadTraces polarityFlip clipLevel dcBias','Spatial variation':'rdQVar rdWaveVar rdPhase rdFoot rdMissingIL rdMissingXL rdShift rdIllum rdPolarity geoPhaseVar geoAlias geoLineMistie geoFaultShadow geoSaltShadow',
    'Amplitude field':'latSmooth latPatch latStripe latTrend'
};
for(const key in groups)$('studyEffect').add(new Option(key,key));
const vec=n=>new Float64Array(n);
const sum=a=>a.reduce((x,y)=>x+y,0);
const rms=a=>Math.sqrt(sum(a.map(v=>v*v))/a.length);
const peak=a=>a.reduce((x,y)=>Math.max(x,Math.abs(y)),1e-15);
const corr=(a,b)=>sum(a.map((x,i)=>x*b[i]))/(a.length*rms(a)*rms(b)||1);
let csv,job,revision=0;
function bandwidth(b,hz,k){
    if(!b.angle){note.textContent='No angular aperture. Select an illuminated target.';return}
    const n=401,dx=b.vp/hz/40,x=vec(n).map((_,i)=>(i-200)*dx);
    const lateral=x.map(d=>point(b,hz,d,0,k)),vertical=x.map(d=>point(b,hz,0,d,k));
    function metrics(a){
        const edge=a.findIndex((v,i)=>i>=200&&v<.5);
        const zero=a.findIndex((v,i)=>i>=200&&v<=0);
        const outside=a.map((v,i)=>zero>=0&&Math.abs(i-200)>=zero-200?v:0);
        return 'FWHM '+(edge<0?'outside window':fmt(2*x[edge])+' m')+' / sidelobe energy '+(zero<0?'no zero in window':fmt(100*(rms(outside)/rms(a))**2)+'%');
    }
    const mtf=vec(n).map((_,j)=>{
        let re=0,im=0;
        for(let i=0;i<n;i++){const a=Math.PI*i*j/n;re+=lateral[i]*Math.cos(a);im+=lateral[i]*Math.sin(a)}
        return Math.hypot(re,im);
    });
    const norm=peak(mtf);
    profiles(['Lateral','Vertical','Lateral MTF'],[lateral,vertical,mtf.map(v=>v/norm)],x,'m');
    table(['distance_m','lateral','vertical','cycles_per_m','mtf'],[x,lateral,vertical,x.map((_,j)=>j/(2*n*dx)),mtf.map(v=>v/norm)]);
    note.textContent='Lateral '+metrics(lateral)+' / vertical '+metrics(vertical)+'. First two tracks use distance from the target. MTF uses spatial frequency 0 to '+(1/(2*dx)).toPrecision(3)+' cycles/m, downward. Sidelobes are measured beyond the first zero. Symmetry and zero displacement are imposed by these local kernels.';
}
function detect(b,hz,th){
    const times=vec(301).map((_,i)=>(i-100)*.01/hz),dt=2*th/b.vp;
    const w=t=>{const a=(Math.PI*hz*t)**2;return (1-2*a)*Math.exp(-a)};
    const top=times.map(t=>b.rc*w(t)),base=times.map(t=>-b.rc*w(t-dt));
    const sumTrace=top.map((a,i)=>a+base[i]),scaled=sumTrace.map(a=>a*Math.sqrt(b.energy));
    profiles(['Top','Base','Interference','Illumination scaled'],[top,base,sumTrace,scaled],times.map(t=>t*1000),'ms');
    note.textContent='Trial bed '+th+' m / tuning '+fmt(b.vp/(4*hz))+' m / '+(th<b.vp/(4*hz)?'likely interference':'above nominal tuning')+' / two-way separation '+fmt(dt*1000)+' ms / relative peak '+fmt(100*peak(scaled)/peak(top))+'%. Equal and opposite interfaces, independently scaled tracks, energy at model frequency. A deep base may fall outside this three-period window. This is a sensitivity test, not a detection probability.';
}
function azimuth(b,col){
    const {c,y,expected}=state;
    if(c.ny===1){note.textContent='Azimuth coverage requires a 3D survey.';return}
    const az=vec(12).map((_,i)=>15*i),coverage=vec(12),energy=vec(12);
    az.forEach((a,i)=>{
        const cc={...c,rayAzimuth:a},events=eventList(cc,col.x,y);
        const ray=migratedRays(cc,col.x,y,events,cc.importGrid?null:col.material,false,b.z).get(b.z);
        coverage[i]=100*(ray?.fold||0)/expected;
        energy[i]=100*sum((ray?.pairs||[]).map(p=>p.gain**2))/expected;
    });
    profiles(['Coverage %','Transmission energy %'],[coverage,energy],az,'deg');
    note.textContent='12 reciprocal PP directions sampled every 15°. Full interfaces at the selected bin. Directional coverage mean '+fmt(sum(coverage)/12)+'% / spread '+fmt(Math.max(...coverage)-Math.min(...coverage))+' percentage points.';
}
function table(names,series){
    csv=[names.join(',')];
    for(let i=0;i<series[0].length;i++)csv.push(series.map(a=>a[i]??'').join(','));
}
function clear(){
    g.fillStyle='#081725';g.fillRect(0,0,1152,456);g.font='16px system-ui';g.textAlign='left';
}
function profiles(labels,series,axis,unit){
    clear();
    const w=1070/labels.length;
    g.fillStyle='#add2ec';g.fillText(unit,8,24);
    for(let j=0;j<=5;j++){
        const y=54+74*j;
        g.fillText(fmt(axis[Math.round(j*(axis.length-1)/5)]),4,y+4);
        g.fillStyle='#203950';g.fillRect(73,y,1070,1);g.fillStyle='#add2ec';
    }
    series.forEach((a,i)=>{
        const x=76+i*w,min=a.reduce((m,t)=>Math.min(m,t),Infinity),max=a.reduce((m,t)=>Math.max(m,t),-Infinity);
        const lo=min<0?-peak(a):min,hi=min<0?peak(a):max;
        g.fillStyle=i%2?'#ffc283':'#78e0d2';g.strokeStyle=g.fillStyle;
        g.fillText(labels[i],x+4,24,w-8);g.fillText(fmt(lo)+' … '+fmt(hi),x+4,449,w-6);
        g.beginPath();a.forEach((t,j)=>g.lineTo(x+4+(w-10)*(t-lo)/(hi-lo||1),54+370*j/(a.length-1)));g.stroke();
    });
    table([unit,...labels],[axis,...series]);
}
function well(col){
    const {c,h,depth,y,time}=state,dz=depth/(h-1),z=vec(h),vp=vec(h),rho=vec(h),ip=vec(h),rc=vec(h),t=vec(h),syn=vec(h),obs=vec(h);
    for(let i=0;i<h;i++){
        z[i]=i*dz;
        [vp[i],rho[i]]=earthMaterial(c,col.material,z[i]);
        ip[i]=vp[i]*rho[i];
        if(i){rc[i]=(ip[i]-ip[i-1])/(ip[i]+ip[i-1]);t[i]=t[i-1]+2000*dz/vp[i-1]}
        obs[i]=col.trace[Math.round(time?t[i]/c.dt:z[i]/c.dz)]||0;
    }
    for(let i=1;i<h;i++)if(rc[i]){
        const r=Math.min(h,Math.ceil(waveHalf(c)*vp[i-1]/(2*dz)));
        for(let j=Math.max(0,i-r);j<=Math.min(h-1,i+r);j++)syn[j]+=rc[i]*waveValue(c,2*(j-i)*dz/vp[i-1]);
    }
    return {z,vp,rho,ip,rc,t,syn,obs,dz};
}
function invert(log,b,hz){
    const {obs,ip,z,dz}=log,n=z.length,method=$('studyInv').selectedIndex;
    const radius=Math.max(1,Math.min(80,Math.ceil(b.vp/(hz*dz))));
    const wave=vec(2*radius+1).map((_,k)=>{
        const a=(Math.PI*hz*2*(k-radius)*dz/b.vp)**2;return (1-2*a)*Math.exp(-a)
    });
    const filter=a=>a.map((_,i)=>{
        let y=0;for(let j=-radius;j<=radius;j++)y+=(a[i+j]||0)*wave[j+radius];return y;
    });
    const smooth=a=>a.map((_,i)=>{
        const low=Math.max(0,i-radius),high=Math.min(n,i+radius+1);return sum(a.subarray(low,high))/(high-low);
    });
    const base=smooth(ip),alpha=.88/sum(wave.map(Math.abs))**2;
    let r=method===0?obs.slice():vec(n);
    if(method===4){
        // Match the observed spectrum to the model log-impedance spectrum in octave bands.
        const logIp=ip.map(Math.log),reference=logIp.map((v,i)=>v-smoothLog(i));
        function smoothLog(i){const a=logIp.subarray(Math.max(0,i-radius),Math.min(n,i+radius+1));return sum(a)/a.length}
        let last=obs;
        for(let stride=1;stride<=radius;stride*=2){
            const blur=a=>a.map((v,i)=>(2*v+(a[i-stride]??v)+(a[i+stride]??v))/4);
            const next=blur(last),band=last.map((v,i)=>v-next[i]),model=blur(reference);
            const target=rms(reference.map((v,i)=>v-model[i]));
            let integral=0;const shape=band.map(v=>integral+=v),scale=target/(rms(shape)||1);
            r=r.map((v,i)=>v+scale*shape[i]);last=next;
        }
        profiles(['True Δln Z','Colored Δln Z','Error'],[reference,r,r.map((v,i)=>v-reference[i])],z,'m');
        note.textContent='Relative log impedance. Octave-scale integrated trace bands are scaled to the known well spectrum. This synthetic calibration uses the target well and is optimistic.';return;
    }
    if(method)for(let k=0;k<24;k++){
        const pred=filter(r),grad=filter(obs.map((v,i)=>v-pred[i]));
        r=r.map((v,i)=>{
            const w=v+alpha*(grad[i]-.01*v);
            return method===2?Math.sign(w)*Math.max(0,Math.abs(w)-.002*alpha):w;
        });
    }
    let integral=0;
    const logR=r.map(v=>integral+=2*Math.atanh(Math.max(-.95,Math.min(.95,v))));
    const low=smooth(logR),estimate=logR.map((v,i)=>(method===1?base[i]:ip[0])*Math.exp(Math.max(-5,Math.min(5,v-(method===1?low[i]:0)))));
    const pred=filter(r),res=obs.map((v,i)=>v-pred[i]);
    profiles(['True Ip','Prior','Inverted Ip','Observed','Predicted','Residual'],[ip,method===1?base:ip.map(()=>ip[0]),estimate,obs,pred,res],z,'m');
    note.textContent='Ip RMSE '+fmt(rms(ip.map((v,i)=>v-estimate[i])))+' kRayl / residual RMS '+rms(res).toPrecision(4)+'. Recursive mode treats amplitudes as reflectivity. Iterative modes use 24 damped gradient steps with a stationary Ricker wavelet at target velocity. Model constrained restores the smoothed true log trend. Absolute scale uses known surface impedance. Use clean, amplitude-preserved data.';
}
function isolate(col,token){
    const {c,y}=state,key=val('studyEffect'),ids=groups[key].split(' ');
    const clean={...c};for(const k of Object.values(groups).join(' ').split(' '))clean[k]=0;
    const single={...clean},without={...c};
    for(const k of ids){single[k]=c[k];without[k]=0}
    const src=workerSource()+'\n'+lateralGain.toString()+'\nonmessage=({data:{configs,x,y}})=>{postMessage(configs.map(c=>{const i=y*c.nx+x,g=lateralGain(c,x,y);return traceBlock(c,i,i+1).map(v=>v*g)}))}';
    const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));
    job=new Worker(url);URL.revokeObjectURL(url);
    job.onerror=e=>note.textContent=e.message;
    job.onmessage=e=>{
        if(token!==revision)return;
        const [base,one,all,minus]=e.data,diff=all.map((v,i)=>v-minus[i]);
        const axis=vec(c.ns).map((_,i)=>i*verticalStep(c));
        const labels=['Clean','Single','Combined','Without','Difference'],series=[base,one,all,minus,diff];
        if($('studySpectrum').checked){
            const n=Math.min(4096,c.ns);
            const spectra=series.map(samples=>{

                // Power-of-two zero padding and Hann taper.
                const size=2**Math.ceil(Math.log2(n)),a=vec(size),b=vec(size);
                for(let i=0;i<n;i++)a[i]=samples[i]*(.5-.5*Math.cos(2*Math.PI*i/(n-1)));
                for(let i=1,j=0;i<size;i++){
                    let bit=size>>1;
                    while(j&bit){j^=bit;bit>>=1}j^=bit;
                    if(i<j)[a[i],a[j]]=[a[j],a[i]];
                }
                for(let span=2;span<=size;span*=2)for(let i=0;i<size;i+=span)for(let j=0;j<span/2;j++){
                    const k=i+j,l=k+span/2,phi=-2*Math.PI*j/span;
                    const u=a[l]*Math.cos(phi)-b[l]*Math.sin(phi),v=a[l]*Math.sin(phi)+b[l]*Math.cos(phi);
                    a[l]=a[k]-u;b[l]=b[k]-v;a[k]+=u;b[k]+=v;
                }
                return vec(size/2+1).map((_,i)=>2*Math.hypot(a[i],b[i])/n);
            });
            const freq=vec(spectra[0].length).map((_,i)=>i/((spectra[0].length-1)*2*verticalStep(c))*(c.domain==='Depth'?1:1000));
            profiles(labels,spectra,freq,c.domain==='Depth'?'cyc/m':'Hz');
        }else profiles(labels,series,axis,c.domain==='Depth'?'m':'ms');
        note.textContent=key+' / '+(ids.some(k=>+c[k])?'enabled':'off in model')+' / removed RMS '+rms(diff).toPrecision(4)+' / correlation '+corr(all,minus).toFixed(3)+'. Same seed and geometry, before survey-wide compensation. Difference = combined minus run without group. Random draws and nonlinear interactions can change.';
        job.terminate();$('studyCSV').disabled=false;
    };
    job.postMessage({configs:[clean,single,c,without],x:col.x,y});
}
function point(b,hz,x,z,kind){
    const lambda=b.vp/hz;
    if(!b.angle)return 0;
    const w=lambda/(4*Math.sin(b.angle*Math.PI/180));
    const ricker=t=>(1-2*t*t)*Math.exp(-t*t);
    if(kind===1)return Math.exp(-4*Math.LN2*(x/w)**2)*ricker(2*Math.PI*z/lambda);
    let sum=0,weight=0;
    for(const pair of b.pairs){
        const a=pair.angle*Math.PI/180;
        for(const sign of [-1,1]){
            const station=sign*b.z*Math.tan(a);
            const delay=kind===2?Math.hypot(x-station,b.z+z)-Math.hypot(station,b.z):z*Math.cos(a)+sign*x*Math.sin(a);
            sum+=pair.gain*ricker(2*Math.PI*delay/lambda);weight+=pair.gain;
        }
    }
    return sum/(weight||1);
}
function spatial(b,hz){
    const {cols,n,depth,c}=state,k=$('studyKernel').selectedIndex;
    const nx=Math.min(321,n),nz=360,dz=depth/(nz-1),dx=Math.max(1,(cols.at(-1).x-cols[0].x)*c.dx/Math.max(1,nx-1));
    const field=vec(nx*nz),truth=vec(nx*nz);
    let skipped=0;
    for(let i=0;i<nx;i++){
        const col=cols[Math.round(i*(n-1)/Math.max(1,nx-1))];
        for(const e of selected(col)){
            const row=Math.round(e.z/dz);truth[row*nx+i]+=e.rc;
            if(!e.angle){skipped++;continue}
            const lambda=e.vp/hz,rx=Math.min(12,Math.ceil(lambda/(2*dx*Math.sin(e.angle*Math.PI/180)))),rz=Math.min(16,Math.ceil(lambda/dz));
            for(let x=Math.max(0,i-rx);x<=Math.min(nx-1,i+rx);x++)
                for(let z=Math.max(0,row-rz);z<=Math.min(nz-1,row+rz);z++)
                    field[z*nx+x]+=e.rc*Math.sqrt(e.energy)*point(e,hz,(x-i)*dx,z*dz-e.z,k);
        }
    }
    clear();csv=['x_m,z_m,reflectivity,psf_response'];
    for(let i=0;i<field.length;i++)csv.push([cols[0].x*c.dx+(i%nx)*dx,Math.floor(i/nx)*dz,truth[i],field[i]].join(','));
    [truth,field].forEach((a,j)=>{
        const max=Math.max(rms(a)*4,1e-12);
        g.fillStyle='#fff';g.fillText(j?'Spatially varying response':'Reflectivity',12+570*j,24);
        for(let i=0;i<a.length;i++){
            const v=a[i]/max;
            g.fillStyle='hsl('+(v<0?210:8)+' 75% '+(95-60*bound(Math.abs(v)))+'%)';
            g.fillRect(12+570*j+i%nx*555/nx,38+Math.floor(i/nx),Math.ceil(555/nx),1);
        }
    });
    g.fillStyle='#ffca5b';g.fillText('Target response',12,433);g.beginPath();g.strokeStyle='#ffca5b';
    for(let i=-200;i<=200;i++)g.lineTo(690+i*2,427-24*point(b,hz,i*b.vp/hz/60,0,k));g.stroke();
    note.textContent='X '+fmt(cols[0].x*c.dx)+'–'+fmt(cols.at(-1).x*c.dx)+' m / depth 0–'+fmt(depth)+' m / independent 4 RMS clipping. '+skipped+' targets lack angular aperture. Response uses local amplitude and nominal model energy. Finite kernel ±12 bins / ±16 rows. Angle spectrum uses symmetric plane waves. Point migration sums homogeneous zero-offset diffraction times over inferred stations. Neither represents a measured survey PSF.';
}
function runStudy(){
    if(!state)return;
    const token=++revision;job?.terminate();clear();csv=null;
    const i=num('studyBin'),col=state.cols[i],hz=num('studyHz'),th=num('studyThickness'),m=mode.selectedIndex;
    const b=selected(col).reduce((a,b)=>!a||Math.abs(b.z-v*state.depth)<Math.abs(a.z-v*state.depth)?b:a,null);
    $('studyCSV').disabled=true;note.textContent='';
    $('studySpectrum').parentElement.style.display=m===2?'flex':'none';
    $('studyThickness').parentElement.style.display=m===5||m===6?'flex':'none';
    $('studyHz').parentElement.style.display=[1,3,4,5,6].includes(m)?'flex':'none';
    $('studyInv').hidden=m!==1;$('studyEffect').hidden=m!==2;$('studyKernel').hidden=m!==3&&m!==4;
    if(!b||hz<1||hz>250||th<1||th>1000){$('studyInfo').textContent='Select a bin with a target, 1–250 Hz and thickness 1–1000 m.';return}
    $('studyInfo').textContent='Bin '+col.x+' / Z '+fmt(b.z)+' m / Vp '+fmt(b.vp)+' m/s / '+b.flag+' / reference '+fmt(state.f)+' Hz';
    if(m===2){note.textContent='Synthesizing controlled comparison…';isolate(col,token);return}
    if(m===3)spatial(b,hz);
    else if(m===4)bandwidth(b,hz,$('studyKernel').selectedIndex);
    else if(m===6)detect(b,hz,th);
    else if(m===7)azimuth(b,col);
    else if(m===5){
        const freq=vec(120).map((_,i)=>i+1);
        const tune=freq.map(f=>b.vp/(4*f)),width=tune.map(t=>b.angle?t/Math.sin(b.angle*Math.PI/180):0);
        const energy=freq.map(f=>sum(b.pairs.map(p=>(p.gain*Math.exp(-Math.PI*f*p.time/(state.c.qFactor||Infinity))*(1+p.time/.3)**(-state.c.divergence))**2))/state.expected);
        profiles(['Tuning m','Width m','Energy %','Thickness / tuning'],[tune,width,energy.map(x=>100*x),tune.map(t=>th/t)],freq,'Hz');
        const q=b.vp/(4*hz);
        note.textContent='At '+hz+' Hz, '+fmt(th)+' m is '+fmt(th/q)+' × tuning ('+fmt(q)+' m). '+(th<q?'Likely top/base interference.':'Above the tuning estimate.')+' Coverage '+fmt(100*(1-b.deficit))+'% / |RC| '+Math.abs(b.rc).toFixed(3)+' / '+(b.angle?'lateral width '+fmt(q/Math.sin(b.angle*Math.PI/180))+' m':'width unavailable, zero plotted')+'. Frequency increases downward. Nominal path energy includes transmission, Q and spreading. These indicators cannot guarantee detection.';
    }else{
        const log=well(col);
        if(m===1)invert(log,b,hz);
        else{
            const {vp,rho,ip,z,rc,t,syn,obs}=log;
            profiles(['Vp m/s','ρ g/cm³','Ip kRayl','TWT ms','RC','Well','Trace'],[vp,rho,ip,t,rc,syn,obs],z,'m');
            note.textContent='Zero-lag normalized correlation '+corr(obs,syn).toFixed(3)+' / modeled well uses sampled normal-incidence reflectivity and the configured source wavelet. The trace includes enabled modeling effects. Vertical time is integrated from sampled Vp.';
        }
    }
    $('studyCSV').disabled=!csv;
}
$('qStudyOpen').onclick=()=>{
    if(!state)return;
    $('studyBin').max=state.n-1;$('studyBin').value=Math.round(u*(state.n-1));$('studyHz').value=state.f;
    lab.showModal();runStudy();
};
$('studyRun').onclick=mode.onchange=$('studySpectrum').onchange=$('studyBin').onchange=$('studyInv').onchange=$('studyEffect').onchange=$('studyKernel').onchange=runStudy;
$('studyCSV').onclick=()=>{if(csv)download('study-'+mode.selectedIndex+'.csv',[csv.join('\n')],'text/csv')};
$('studyPNG').onclick=()=>chart.toBlob(blob=>download('study.png',[blob],'image/png'));
$('studyClose').onclick=()=>lab.close();
lab.onclose=()=>{revision++;job?.terminate();csv=null};
})();

function updateWave(){
    const wave=val('wave');
    $('ormsbyControls').hidden=wave!=='Ormsby';
    $('klauderControls').hidden=wave!=='Klauder';
    for(const box of document.querySelectorAll('[data-wave]'))box.hidden=box.dataset.wave!==wave;
    $('freq').disabled=['Ormsby','Klauder','Butterworth','Custom'].includes(wave);
    if(wavePreview)renderWavePreview();
}

// Theme initialization can call updateWave before this preview is mounted.
var wavePreview=$('wavePreview');
const wavePreviewButtons=[...document.querySelectorAll('[data-wave-preview]')];
let wavePreviewMode='time', wavePreviewCursor=null, waveSpectrumCache=null;
const wavePreviewParameters=['freq','f1','f2','f3','f4','sweepLow','sweepHigh','sweepDuration',
    'wavePhaseType','wavePhase','waveCycles','waveOrder','bandLow','bandHigh','bandLowSlope','bandHighSlope','waveRise','waveDecay','waveLobes','gunPeriod','gunBubble','waveSamples',...Object.keys(sourceDefaults)];
const wavePreviewInsets={left:43,right:15,top:23,bottom:35};

function wavePreviewConfig(){
    const c={wave:val('wave'),...Object.fromEntries(wavePreviewParameters.map(id=>[id,$(id).type==='number'?num(id):val(id)]))};
    try{waveValidate({...c,domain:'Time',dt:.02,layers:[]});}catch{return null;}
    const high=waveHigh(c);
    const half=waveHalf(c);
    if(!Number.isFinite(high)||high<=0||!Number.isFinite(half)||half<=0)return null;
    if(c.wave==='Ormsby'&&!(c.f1<c.f2&&c.f2<c.f3&&c.f3<c.f4))return null;
    if(c.wave==='Klauder'&&!(c.sweepLow>0&&c.sweepLow<c.sweepHigh&&half>=.05&&half<=10))return null;
    return {c,high,half:Math.min(10,Math.max(.04,half))};
}

function wavePreviewSpectrum(c,high,half){
    const key=JSON.stringify([c,high,half]);
    if(waveSpectrumCache?.key===key)return waveSpectrumCache;
    // Sample the source function above the displayed frequency range, independently of model sampling.
    // Keep Nyquist at or above 3× the upper frequency, even for long sweeps.
    // Reduce zero padding first to bound FFT memory without folding the passband.
    const maxSize=262144;
    const cycles=2*half*high;
    if(!Number.isFinite(cycles)||cycles<=0||6*cycles>maxSize-1)return null;
    const samples=Math.min(maxSize,Math.max(1024,Math.ceil(cycles*12)+1));
    const dt=2*half/(samples-1);
    const size=Math.min(maxSize,labFFTSize(samples*4));
    const real=new Float64Array(size), imaginary=new Float64Array(size);
    for(let index=0;index<samples;index++)real[index]=waveValue(c,index*dt-half);
    labFFT(real,imaginary);
    const df=1/(size*dt);
    const end=Math.min(size/2,Math.ceil(3*high/df));
    const amplitudes=new Float64Array(end+1);
    let peak=0,peakIndex=0;
    for(let index=0;index<=end;index++){
        const magnitude=Math.hypot(real[index],imaginary[index]);
        amplitudes[index]=magnitude;
        if(magnitude>peak){peak=magnitude;peakIndex=index;}
    }
    if(peak>0)for(let index=0;index<=end;index++)amplitudes[index]/=peak;
    waveSpectrumCache={key,amplitudes,df,peakHz:peakIndex*df,maxHz:end*df};
    return waveSpectrumCache;
}

const waveIntegerFormat=new Intl.NumberFormat(undefined,{maximumFractionDigits:0});
const waveDecimalFormat=new Intl.NumberFormat(undefined,{maximumFractionDigits:1});

function wavePlotNumber(value){
    return (Math.abs(value)<10?waveDecimalFormat:waveIntegerFormat).format(value);
}

function renderWavePreview(){
    const {ctx,w,h}=studioPlotCanvas(wavePreview);
    const theme=getComputedStyle(wavePreview);
    const color=(name,fallback)=>theme.getPropertyValue(name).trim()||fallback;
    const ink=color('--ink','#172c42'), muted=color('--muted','#4b6175');
    const accent=color('--accent','#126580'), grid=color('--line','#d3dfe8');
    ctx.fillStyle=color('--panel','#ffffff');
    ctx.fillRect(0,0,w,h);
    const setup=wavePreviewConfig();
    const note=$('waveletNote'), readout=$('waveReadout');
    readout.textContent='';
    if(!setup){
        note.textContent='Enter valid wavelet parameters to show the preview.';
        return;
    }

    const {c,high,half}=setup, frequency=wavePreviewMode==='frequency';
    const spectrum=frequency?wavePreviewSpectrum(c,high,half):null;
    if(frequency&&!spectrum){
        note.textContent='Spectrum exceeds the preview sampling limit. Reduce the frequency range or duration.';
        return;
    }
    const {left,right,top,bottom}=wavePreviewInsets, width=w-left-right, height=h-top-bottom;
    // A signature with ghosts and bubbles trails far behind its pulse.
    const span=!frequency&&waveSourceActive(c)?signatureData(c):null;
    const lowX=frequency?0:span?Math.min(-10,span.from*1050):-half*1000;
    const highX=frequency?Math.min(spectrum.maxHz,Math.ceil(2.5*high/10)*10):span?Math.max(10,span.to*1050):half*1000;
    const highY=span?Math.max(1,span.size)*1.1:1.1, lowY=frequency?0:-highY;
    const xPixel=value=>left+(value-lowX)/(highX-lowX)*width;
    const yPixel=value=>top+(highY-value)/(highY-lowY)*height;
    const valueAt=frequency?value=>{
        const index=value/spectrum.df, i=Math.min(spectrum.amplitudes.length-1,Math.floor(index));
        return spectrum.amplitudes[i]+(index-i)*((spectrum.amplitudes[i+1]??spectrum.amplitudes[i])-spectrum.amplitudes[i]);
    }:value=>waveValue(c,value/1000);

    ctx.font='10.5px system-ui, sans-serif';
    ctx.fillStyle=muted;
    ctx.textAlign='left';
    ctx.fillText(frequency?'Relative amplitude':'Normalized amplitude',left,15);
    ctx.strokeStyle=grid;
    ctx.lineWidth=1;
    ctx.textAlign='right';
    for(const value of frequency?[0,.5,1]:[-1,0,1]){
        const y=yPixel(value);
        ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(w-right,y);ctx.stroke();
        ctx.fillText(String(value),left-7,y+4);
    }
    ctx.textAlign='center';
    for(let index=0;index<5;index++){
        const value=lowX+(highX-lowX)*index/4,x=xPixel(value);
        ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,h-bottom);ctx.stroke();
        ctx.fillText(wavePlotNumber(value),x,h-bottom+15);
    }
    ctx.fillText(frequency?'Frequency (Hz)':'Time lag (ms)',left+width/2,h-4);

    const count=Math.max(200,Math.ceil(width)), zero=yPixel(0);
    const curve=new Path2D();
    for(let index=0;index<=count;index++){
        const fraction=index/count;
        const x=left+fraction*width,y=yPixel(valueAt(lowX+fraction*(highX-lowX)));
        if(index===0)curve.moveTo(x,y);
        else curve.lineTo(x,y);
    }
    const area=new Path2D(curve);
    area.lineTo(w-right,zero);area.lineTo(left,zero);area.closePath();
    ctx.save();
    ctx.beginPath();ctx.rect(left,top,width,height);ctx.clip();
    ctx.save();
    ctx.beginPath();ctx.rect(left,top,width,zero-top);ctx.clip();
    ctx.globalAlpha=.18;ctx.fillStyle=accent;ctx.fill(area);
    ctx.restore();
    if(!frequency){
        ctx.save();
        ctx.beginPath();ctx.rect(left,zero,width,h-bottom-zero);ctx.clip();
        ctx.fillStyle='#d47d38';ctx.globalAlpha=.26;ctx.fill(area);
        ctx.restore();
    }
    ctx.strokeStyle=accent;ctx.lineWidth=2;ctx.stroke(curve);
    const nominalDt=num('dt');
    const nyquist=val('domain')==='Time'&&nominalDt>0?500/nominalDt:null;
    if(frequency&&nyquist&&nyquist<=highX){
        const marker=xPixel(nyquist);
        ctx.strokeStyle='#b7652c';ctx.lineWidth=1;ctx.setLineDash([4,3]);
        ctx.beginPath();ctx.moveTo(marker,top);ctx.lineTo(marker,h-bottom);ctx.stroke();
        ctx.setLineDash([]);
    }

    if(wavePreviewCursor!==null){
        const value=lowX+wavePreviewCursor*(highX-lowX);
        const x=xPixel(value), amplitude=valueAt(value), y=yPixel(amplitude);
        ctx.strokeStyle=muted;ctx.lineWidth=1;
        ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,h-bottom);ctx.stroke();
        ctx.fillStyle=ink;ctx.beginPath();ctx.arc(x,y,3.2,0,2*Math.PI);ctx.fill();
        readout.textContent=wavePlotNumber(value)+(frequency?' Hz':' ms')+' / amplitude '+amplitude.toFixed(3);
    }
    ctx.restore();

    note.textContent=frequency?c.wave+' / peak '+wavePlotNumber(spectrum.peakHz)+' Hz'
        +(nyquist?' / model Nyquist '+wavePlotNumber(nyquist)+' Hz':'')
        :c.wave+(span?' / '+wavePlotNumber(span.from*1000)+' to '+wavePlotNumber(span.to*1000)+' ms':' / ±'+wavePlotNumber(half*1000)+' ms');
}

for(const button of wavePreviewButtons)button.addEventListener('click',()=>{
    wavePreviewMode=button.dataset.wavePreview;
    wavePreviewCursor=null;
    for(const item of wavePreviewButtons)item.setAttribute('aria-pressed',String(item===button));
    wavePreview.setAttribute('aria-label',(wavePreviewMode==='time'?'Normalized wavelet waveform':'Wavelet amplitude spectrum')
        +'. Use arrow keys to inspect values.');
    renderWavePreview();
});
wavePreview.addEventListener('pointermove',event=>{
    const {x}=studioPlotPointer(wavePreview,event), {left,right}=wavePreviewInsets;
    const width=studioPlotSizes.get(wavePreview).w-left-right;
    wavePreviewCursor=Math.max(0,Math.min(1,(x-left)/width));
    renderWavePreview();
});
wavePreview.addEventListener('pointerleave',()=>{wavePreviewCursor=null;renderWavePreview();});
wavePreview.addEventListener('blur',()=>{wavePreviewCursor=null;renderWavePreview();});
wavePreview.addEventListener('keydown',event=>{
    const {key}=event;
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(key))return;
    event.preventDefault();
    const current=wavePreviewCursor??.5;
    wavePreviewCursor=key==='Home'?0:key==='End'?1:Math.max(0,Math.min(1,current+(key==='ArrowLeft'?-.02:.02)));
    renderWavePreview();
});
for(const id of ['domain','dt'])$(id).addEventListener('input',renderWavePreview);
studioWatchPlots(['wavePreview'],renderWavePreview);
// One amplitude per line at a chosen interval, or two columns with time in milliseconds.
$('waveFile').onchange=async()=>{
    const file=$('waveFile').files[0],report=$('waveFileNote');if(!file)return;
    try{
        if(file.size>1048576)throw Error('Wavelet file exceeds 1 MiB.');
        const rows=(await file.text()).split(/\r?\n/).map(line=>line.trim()).filter(line=>line&&!/^[#!%A-Za-z]/.test(line)).map(line=>line.split(/[\s,;]+/).filter(Boolean).map(Number));
        const columns=rows[0]?.length;
        if(!(columns===1||columns===2)||rows.some(row=>row.length!==columns||!row.every(Number.isFinite)))throw Error('Use one amplitude per line, or time in ms and amplitude.');
        const dt=columns===2?(rows.at(-1)[0]-rows[0][0])/(rows.length-1):num('waveFileInterval');
        if(columns===2&&rows.some((row,i)=>Math.abs(row[0]-rows[0][0]-i*dt)>.01*dt+1e-6))throw Error('Time samples must be evenly spaced.');
        const text=dt/1000+'|'+rows.map(row=>+row.at(-1).toPrecision(7)).join(',');
        waveSamples(text);
        $('waveSamples').value=text;
        report.textContent=file.name+' / '+rows.length+' samples / '+wavePlotNumber(dt)+' ms';
        $('waveSamples').dispatchEvent(new Event('input',{bubbles:true}));
        $('waveSamples').dispatchEvent(new Event('change',{bubbles:true}));
    }catch(error){report.textContent=error.message;}
    $('waveFile').value='';
};

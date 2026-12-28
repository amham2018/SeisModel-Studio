(()=>{'use strict';let result=null,batch=[],pendingBatch=null,batchInfo=null;studioPerf.prestackRoots=()=>[batch,pendingBatch];const e=$,n=id=>Number(e(id).value),status=t=>e('pre46Status').textContent=t;
window.scienceGather=()=>result;
let view={selected:0},peak=0,viewer=null,echo=false;
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
// The older controls above the plot and the shared viewer drive the same display state.
const prestackStyles={color:['density',''],gray:['density','gray (reversed)'],wiggle:['wigglePositive',''],wiggleNeg:['wiggleNegative','']};
function render(g){
 viewer??=studioResultView({name:'Prestack gather',canvases:['pre46Canvas'],watch:false,onPick:i=>{view.selected=i;e('pre46Pick').value=i;redraw();},onChange:s=>{
  if(echo)return;e('pre46Gain').value=s.gain;e('pre46ZoomX').value=s.zx;e('pre46ZoomT').value=s.zy;
  const kind=Object.keys(prestackStyles).find(k=>prestackStyles[k][0]===s.style&&(s.style!=='density'||prestackStyles[k][1]===s.palette));if(kind)e('pre46Display').value=kind;info();
 }});
 const {count,ns,dt,axis,max}=g.options,angle=axis==='angle',boost=e('pre46Boost').checked,sel=view.selected,name='Selected '+g.coordinates[sel].toFixed(angle?1:0)+(angle?'°':' m');
 viewer.show([[{w:count,h:ns,get:(i,j)=>g.arr[i*ns+j],title:'',short:g.options.mode,lo:-(peak||1),hi:peak||1,unit:'relative amplitude',
  color:t=>{const v=2*t-1,a=Math.abs(v),c=v>=0?[23,76,131]:[180,75,42];return c.map(k=>255+(k-255)*a);},map:boost?a=>Math.asinh(6*a)/Math.asinh(6):null,
  xlabel:angle?'Incident P angle (°)':'Full source–receiver offset (m)',ylabel:'Time (s)',x:i=>i*max/(count-1),y:j=>j*dt,sx:max/(count-1),ux:angle?'°':'m',sy:dt,uy:'s',
  marks:(c,b)=>{c.strokeStyle='#008b79';c.setLineDash([4,4]);c.beginPath();c.moveTo(b.px(sel),b.T);c.lineTo(b.px(sel),b.B);c.stroke();},
  selected:b=>{const x=b.px(sel);return x>=b.L&&x<=b.R?{selectedLabel:name,selectedX:x}:{};}}]]);
 info();
}
function info(){
 const s=viewer.state;
 e('pre46DisplayInfo').textContent='Gain '+s.gain.toFixed(2)+'× / horizontal '+s.zx.toFixed(2)+'× / time '+s.zy.toFixed(2)+'× / common peak '+peak.toExponential(3)+' / '+(e('pre46Boost').checked?'compressed display':'linear display');
 const lut=s.palette?paletteLUT(s.palette):null;
 e('pre46Legend').style.background=!['density','relief','surface'].includes(s.style)?'#172c42':lut?'linear-gradient(90deg,'+[0,64,128,192,255].map(k=>'rgb('+lut.slice(3*k,3*k+3).join(',')+')').join(',')+')':'linear-gradient(90deg,#b44b2a,#fff,#174c83)';
}
// Copy one of the older controls into the viewer.
function control(id){
 if(!viewer)return;const s=viewer.state;
 if(id==='pre46Display')[s.style,s.palette]=prestackStyles[e(id).value];
 if(id==='pre46Gain')s.gain=n(id);
 for(const [box,z,at] of [['pre46ZoomX','zx','x'],['pre46ZoomT','zy','y']])if(id===box){const c=s[at]+.5/s[z];s[z]=n(id);s[at]=c-.5/s[z];}
 echo=true;try{viewer.sync();}finally{echo=false;}info();
}
function selected(g){const i=view.selected,cv=e('pre46Trace'),{ctx,w,h}=studioPlotCanvas(cv),{ns,dt}=g.options,L=42,R=w-18,T=12,B=h-27;ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#b8cad6';ctx.strokeRect(L,T,R-L,B-T);const a=g.arr.subarray(i*ns,(i+1)*ns),mid=(T+B)/2,scale=(B-T)*.45/(peak||1);ctx.beginPath();ctx.moveTo(L,mid);ctx.lineTo(R,mid);ctx.stroke();ctx.strokeStyle='#174c83';ctx.beginPath();for(let x=0;x<=R-L;x++){const j=Math.round(x/(R-L)*(ns-1)),y=mid-a[j]*scale;x?ctx.lineTo(L+x,y):ctx.moveTo(L+x,y);}ctx.stroke();ctx.fillStyle='#334155';ctx.font='10px Arial';ctx.textAlign='center';for(let k=0;k<=4;k++)ctx.fillText((k/4*(ns-1)*dt).toFixed(2),L+k/4*(R-L),B+15);ctx.fillText('Time (s)',(L+R)/2,h-2);e('pre46Selected').textContent='Trace '+(i+1)+' / '+g.options.count+' / '+g.coordinates[i].toFixed(2)+(g.options.axis==='angle'?'°':' m');const body=e('pre46EventRows');body.replaceChildren();for(const v of g.events.filter(v=>v.trace===i)){const row=document.createElement('tr');for(const value of [v.interface,v.time,v.angle,v.offset,v.pp,v.ps]){const cell=document.createElement('td');cell.textContent=value===null?'—':Number(value).toFixed(4);row.append(cell);}body.append(row);}}
function redraw(){if(result){render(result);selected(result);}}
studioWatchPlots(['pre46Canvas','pre46Trace'],redraw);
function showGather(i){result=batch[i];if(!result)return;peak=0;for(const v of result.arr)peak=Math.max(peak,Math.abs(v));view={selected:0};e('pre46Pick').max=result.options.count-1;e('pre46Pick').value=0;e('pre46GatherSelect').value=i;e('pre46Results').hidden=false;document.querySelector('[data-result="pre46Results"]')?.click();redraw();reflector();const {count,ns,dt,mode,axis}=result.options;e('pre46ResultSummary').textContent=(batchInfo.reference?'Dry background reference (water and body effects omitted)':batchInfo.regional?'Current regional model':'Current earth model')+(anisotropic(batchInfo.c)?' / '+batchInfo.c.anisoMode+(result.options.side?', receivers towards smaller X':''):'')+' / '+mode+' '+axis+' / '+count+' traces per gather / '+batch.length+' gathers / '+(batch.length*count)+' total traces / viewing '+(i+1)+' / '+batch.length+' (inline bin '+(batchInfo.x+i)+', crossline bin '+batchInfo.y+') / '+((ns-1)*dt).toFixed(3)+' s / '+result.unsupported+' rays past the critical angle / '+result.clipped+' arrivals outside window';}
e('pre46GatherSelect').onchange=()=>showGather(n('pre46GatherSelect'));
e('pre46ToolbarTraces').oninput=()=>{e('pre46Count').value=e('pre46ToolbarTraces').value;e('pre46CountRange').value=e('pre46Count').value;spacing();};
e('pre46ApplySampling').onclick=()=>e('pre46Run').click();
for(const id of ['pre46Display','pre46Gain','pre46Boost','pre46ZoomX','pre46ZoomT'])e(id).addEventListener('input',()=>{control(id);redraw();});
e('pre46ResetView').onclick=()=>{e('pre46ZoomX').value=e('pre46ZoomT').value=1;e('pre46Gain').value=1;e('pre46Boost').checked=false;e('pre46Display').value='color';viewer?.reset();redraw();};
e('pre46Pick').oninput=()=>{if(result){view.selected=clamp(n('pre46Pick'),0,result.options.count-1);redraw();}};
const limits={angle:{max:80,step:.5,initial:35},offset:{max:20000,step:25,initial:2000}};function axisUI(reset){const a=e('pre46Axis').value;e('pre46MuteBox').hidden=a==='angle';const q=limits[a];e('pre46MaxLabel').textContent=a==='angle'?'Maximum angle (°)':'Maximum full offset (m)';const m=e('pre46Max'),s=e('pre46MaxRange');m.max=s.max=q.max;m.step=s.step=q.step;m.min=s.min=q.step;if(reset)m.value=q.initial;s.value=m.value;spacing();}function spacing(){const count=n('pre46Count'),max=n('pre46Max');e('pre46ToolbarTraces').value=count;e('pre46Spacing').textContent=count>1?(max/(count-1)).toFixed(2)+(e('pre46Axis').value==='angle'?'° angle interval':' m offset interval'):'';e('pre46Duration').textContent=((n('pre46Ns')-1)*n('pre46Dt')/1000).toFixed(3)+' s record length';}
e('pre46Axis').addEventListener('change',()=>axisUI(true));for(const id of ['pre46Max','pre46Count','pre46Ns','pre46Dt']){const a=e(id),s=e(id+'Range');a.addEventListener('input',()=>{s.value=a.value;spacing();});s.addEventListener('input',()=>{a.value=s.value;spacing();});}axisUI(false);
const sideUI=()=>{e('pre46SideBox').hidden=e('pre46Mode').value!=='PS';};e('pre46Mode').addEventListener('change',sideUI);sideUI();

let controller = null;
const exportable=on=>{e('pre46Export').disabled=e('pre46Segy').disabled=e('pre46Fit').disabled=!on;};
// The reflector chosen for the AVA fit, described by its depth and the rock on both sides.
function reflector(){
 const list=batchInfo?.columns[batch.indexOf(result)],v=list?.[n('pre46Interface')-1],show=m=>m.vp.toFixed(0)+' / '+m.vs.toFixed(0)+' m/s, '+m.rho.toFixed(2)+' g/cm³';
 e('pre46Interface').max=list?.length||1;
 e('pre46InterfaceInfo').textContent=v?'Reflector '+n('pre46Interface')+' of '+list.length+' at '+v.z.toFixed(1)+' m. Vp / Vs, density: '+show(v.a)+' over '+show(v.b)+'.':list?'Choose a reflector from 1 to '+list.length+'.':'';
}
function strongest(){
 let best=0,at=1;for(const v of batch[0].events)if(v.trace===0&&Math.abs(v.pp||0)>best){best=Math.abs(v.pp);at=v.interface;}
 e('pre46Interface').value=at;
}
e('pre46Interface').addEventListener('input',reflector);
function pre46WorkerSource() {
    return 'const rayShapeOut=new Float64Array(5),pre46Turns=new WeakMap(),'+Object.entries({rayMul,rayAdd,rayTimes,rayOver}).map(([k,f])=>k+'='+f).join(',')+';\n'+[elasticSolve,elasticCoefficients,anisoReflection,pre46Medium,pre46Slowness,pre46Phase,pre46Tilted,pre46Turn,pre46Wave,pre46Ray,pre46OffsetRay,pre46TiltedOffset,pre46Anisotropic,pre46Reflect,
        rayShape,rayBent,rayStiffness,rayWave,rayWaves,raySolve,rayBorn,rayRockCoefficients,
        sinc,waveSourceActive,waveBubblePeriod,waveSource,waveSourceValidate,waveStandard,waveSamples,waveSpec,waveTable,waveClosed,qFFT,waveValue,waveHalf,pre46Gather].map(f=>f.toString()).join('\n') +
        "\nself.onmessage=e=>{const {interfaces,opts,wave,first,end}=e.data;" +
        "try{const g=pre46Gather(interfaces,opts,wave,first,end);self.postMessage({g},[g.arr.buffer]);}" +
        "catch(err){self.postMessage({error:err.message});}};";
}

function pre46WorkerTask(worker, data, signal) {
    return new Promise((resolve,reject) => {
        const finish = (error,result) => {
            clearTimeout(timer);
            signal.removeEventListener('abort',abort);
            worker.onmessage = worker.onerror = worker.onmessageerror = null;
            error ? reject(error) : resolve(result);
        };
        const abort = () => finish(signal.reason);
        const timer = setTimeout(()=>finish(Error('Prestack worker response timed out')),60000);
        signal.addEventListener('abort',abort,{once:true});
        if (signal.aborted) return abort();
        worker.onerror = ev => finish(Error(ev.message||'Prestack worker failed'));
        worker.onmessageerror = () => finish(Error('Prestack worker response could not be decoded'));
        worker.onmessage = ({data:response}) => {
            const g = response?.g;
            if (response?.error) return finish(Error(response.error));
            const samples = (data.end-data.first)*data.opts.ns;
            if (!(g?.arr instanceof Float32Array) || g.arr.length !== samples || !Array.isArray(g.events)
                || !Number.isInteger(g.unsupported) || !Number.isInteger(g.clipped)) {
                return finish(Error('Invalid prestack worker response'));
            }
            finish(null,g);
        };
        try {worker.postMessage(data);} catch (error) {finish(error);}
    });
}

async function pre46Compute(columns,opts,c,onProgress,signal) {
    const wave = Object.fromEntries(['wave',...wavePreviewParameters].map(k=>[k,c[k]]));
    const tasks = [], total = columns.length*opts.count, workers = [];
    const out = columns.map(()=>({arr:new Float32Array(opts.count*opts.ns),events:[],coordinates:Array.from({length:opts.count},(_,i)=>opts.max*i/(opts.count-1)),unsupported:0,clipped:0,options:opts}));
    pendingBatch = out;
    for(let g=0;g<columns.length;g++)for(let first=0;first<opts.count;first+=4)tasks.push({g,first,end:Math.min(opts.count,first+4)});
    let cursor=0,done=0,url=null;
    const workerAbort = new AbortController();
    const abort = () => workerAbort.abort(signal.reason);
    signal.addEventListener('abort',abort,{once:true});
    function merge(t,r) {
        const a=out[t.g];
        a.arr.set(r.arr,t.first*opts.ns);
        for(const event of r.events)a.events.push(event);
        a.unsupported+=r.unsupported;
        a.clipped+=r.clipped;
        done+=t.end-t.first;
        onProgress(done,total);
    }
    try {
        signal.throwIfAborted();
        if (typeof Worker==='function' && cpuCount()>1) {
            try {
                url = URL.createObjectURL(new Blob([pre46WorkerSource()],{type:'text/javascript'}));
                const count = Math.min(8,cpuCount(),tasks.length);
                for(let i=0;i<count;i++)workers.push(new Worker(url));
            } catch {
                for(const worker of workers)worker.terminate();
                workers.length=0;
            }
        }
        if (workers.length) {
            studioPerf.workerLimit = workers.length;
            studioPerf.workerBytes = workers.length*4*opts.ns*4;
            await Promise.all(workers.map(async worker => {
                while(cursor<tasks.length){
                    signal.throwIfAborted();
                    const t=tasks[cursor++];
                    studioPerf.workers++;
                    let result;
                    try {
                        result=await pre46WorkerTask(worker,{interfaces:columns[t.g],opts,wave,first:t.first,end:t.end},workerAbort.signal);
                    } finally {
                        if (!workerAbort.signal.aborted) studioPerf.workers--;
                    }
                    signal.throwIfAborted();
                    merge(t,result);
                }
            }));
        } else {
            for(const t of tasks){
                signal.throwIfAborted();
                merge(t,pre46Gather(columns[t.g],opts,wave,t.first,t.end));
                await new Promise(r=>setTimeout(r,0));
            }
        }
        signal.throwIfAborted();
        for(const a of out)a.events.sort((a,b)=>a.trace-b.trace||a.interface-b.interface);
        return out;
    } finally {
        workerAbort.abort();
        signal.removeEventListener('abort',abort);
        for(const worker of workers)worker.terminate();
        if(url)URL.revokeObjectURL(url);
        studioPerf.workers=studioPerf.workerLimit=studioPerf.workerBytes=0;
        pendingBatch=null;
    }
}

e('pre46Cancel').onclick = () => {
    controller?.abort();
    status('Cancelling prestack…');
};
e('pre46Run').onclick = async () => {
    if(controller)return;
    const progress=e('pre46Progress'), previous=batch;
    let locked=false;
    try {
        if(busy||labJobActive||traceExportBusy||largeProcessing)throw Error('Finish active operations first');
        const reference=e('pre46Model').value==='reference';
        if(researchGrid&&reference)throw Error('The dry reference needs a layered model. Choose Current earth model.');
        const current=config(true,!reference);
        const c=reference?{...current,water:0,geoMode:'seismic',geoHistory:'',geoHetero:0,geoCyclic:0,geoCompact:0,geoPressure:0,customBodies:[]}:current;
        const x=n('pre46X'),y=n('pre46Y');
        if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=c.nx||y>=c.ny)throw Error('Column index out of range');
        const opts={mode:e('pre46Mode').value,axis:e('pre46Axis').value,max:n('pre46Max'),count:n('pre46Count'),ns:n('pre46Ns'),dt:n('pre46Dt')/1000,mute:n('pre46Mute'),flat:e('pre46Flat').checked,...(c.anisoMode==='TTI'&&e('pre46Mode').value==='PS'&&e('pre46Side').value==='-1'?{side:-1}:{})};
        if(!(opts.mute>0&&opts.mute<=90))throw Error('The angle limit must be above 0 and at most 90 degrees');
        if(!Number.isInteger(opts.count)||opts.count<2||opts.count>221||!Number.isInteger(opts.ns)||opts.ns<2||opts.ns>65535)
            throw Error('Gather dimensions require 2–221 traces and 2–65535 time samples');
        validate({...c,domain:'Time',ns:opts.ns,dt:opts.dt*1000});
        waveValidate({...c,domain:'Time',dt:opts.dt*1000});
        const ng=n('pre46GatherCount');
        if(!Number.isInteger(ng)||ng<1||ng>16||x+ng>c.nx)throw Error('Number of gathers must be 1–16 and fit within remaining inline bins');
        const columns=Array.from({length:ng},(_,i)=>pre46Column(c,x+i,y,e('pre46Seabed').checked,opts.side));
        const eventCount=columns.reduce((a,v)=>a+v.length,0)*opts.count;
        if(eventCount>200000)throw Error('This batch has '+eventCount.toLocaleString()+' reflections and the limit is 200,000. Use fewer gathers or traces.');
        const workerSamples=Math.min(8,cpuCount(),ng*Math.ceil(opts.count/4))*4*opts.ns;
        studioCheckAllocation((ng*opts.count*opts.ns+workerSamples)*4+eventCount*1024,'Prestack gathers');
        locked=largeProcessing=true;
        controller=new AbortController();
        e('pre46Run').disabled=e('pre46ApplySampling').disabled=true;
        e('pre46Cancel').disabled=false;
        exportable(false);
        const revision=liveRevision,started=performance.now();
        progress.hidden=false;
        progress.value=0;
        status('Preparing prestack computation…');
        await new Promise(r=>setTimeout(r,0));
        const next=await pre46Compute(columns,opts,c,(done,total)=>{
            progress.value=done/total;
            status('Computing prestack / '+done+' / '+total+' traces / '+((performance.now()-started)/1000).toFixed(1)+' s');
        },controller.signal);
        controller.signal.throwIfAborted();
        for(const [i,g] of next.entries())g.origin={revision,reference,x:x+i,y,wave:c.wave,freq:c.freq,created:new Date().toISOString()};
        batch=next;
        batchInfo={reference,x,y,regional:!!c.regional,c,columns};
        e('pre46GatherSelect').replaceChildren(...batch.map((_,i)=>new Option('Gather '+(i+1)+' — inline '+(x+i),i)));
        e('pre46ToolbarTraces').value=opts.count;
        strongest();
        showGather(0);
        exportable(true);
        status(opts.mode+' '+opts.axis+' gather / '+result.unsupported+' rays past the critical angle / '+result.clipped+' arrivals beyond window'
            +(result.arr.some(v=>Math.abs(v)>1e-12)?'':' / No nonzero amplitudes in window; increase time samples or check reflectivity.'));
        // A floating window would cover the gather, so the settings move beside it.
        if(window.studioShell&&!studioShell.docked())studioShell.parameters(true);
        e('pre46Results').scrollIntoView({block:'nearest'});
    } catch(error) {
        if(controller?.signal.aborted){
            batch=previous;
            exportable(!!result);
            status('Prestack canceled'+(result?' / previous gather retained':''));
        } else {
            result=null;
            batch=[];
            batchInfo=null;
            e('pre46Results').hidden=true;
            exportable(false);
            status('Error: '+error.message);
        }
    } finally {
        if(locked){
            controller=null;
            largeProcessing=false;
            e('pre46Run').disabled=e('pre46ApplySampling').disabled=false;
            e('pre46Cancel').disabled=true;
            progress.hidden=true;
        }
    }
};
e('pre46Fit').onclick=()=>{try{if(!result)throw Error('Generate gather first');const k=n('pre46Interface'),p=result.events.filter(v=>v.interface===k&&v.pp!==null&&v.angle<=40);const f=pre46Fit(p);status('PP AVA fit (≤40°): intercept '+f.intercept.toFixed(5)+' / gradient '+f.gradient.toFixed(5)+' / RMSE '+f.rmse.toExponential(3)+' / n='+f.n);}catch(err){status('Error: '+err.message);}};
e('pre46Export').onclick=()=>{if(!result)return;const rows=['trace,interface,coordinate,angle_deg,offset_m,time_s,pp,ps'];for(const v of result.events)rows.push([v.trace,v.interface,v.coordinate,v.angle,v.offset,v.time,v.pp,v.ps].join(','));download('prestack_events.csv',[rows.join('\n')],'text/csv');const c={dim:'2D',nx:result.options.count,ny:1,ns:result.options.ns};download('prestack_gather.npy',numpyParts({c,arr:result.arr}));};
e('pre46FluidRun').onclick=()=>{try{const p=Object.fromEntries(['vp','vs','rho','phi','km','k1','r1','k2','r2','sat0','sat1'].map(k=>[k,n('pre46_'+k)]));for(const k of ['km','k1','k2'])p[k]*=1e6;const a=pre46Fluid(p);e('pre46FluidStatus').textContent='Vp '+a.vp.toFixed(1)+' m/s / Vs '+a.vs.toFixed(1)+' m/s / density '+a.rho.toFixed(4)+' g/cm³ / dry K '+(a.kdry/1e6).toFixed(3)+' GPa';}catch(err){e('pre46FluidStatus').textContent='Error: '+err.message;}};
e('pre46Segy').onclick=()=>{
 if(!result)return;
 const {c,x,y}=batchInfo,{count,ns,dt,mode,axis,flat,side=1}=result.options,offset=axis==='offset',traces=[];
 if(ns>32767)status('Note: some programs read at most 32,767 samples per trace.');
 batch.forEach((g,k)=>{
  // The gather belongs to one surface point. Source and receiver lie on both sides of it along the inline.
  const at=d=>{const q=geom(c,x+k+d/c.dx,y,0);return [q.mx,q.my];},line=geom(c,x+k,y,0);
  for(let i=0;i<count;i++){const v=side*g.coordinates[i],[sx,sy]=at(offset?-v/2:0),[gx,gy]=at(offset?v/2:0);traces.push({data:g.arr.subarray(i*ns,(i+1)*ns),ffid:k+1,channel:i+1,offset:v,sx,sy,gx,gy,sourceDepth:0,receiverDepth:0,cdp:line.xl,il:line.il});}
 });
 const text=['PRESTACK '+mode+' GATHERS / '+(offset?'OFFSET IN METRES':'ANGLE IN DEGREES')+' IN BYTES 37-40','SEISMODEL STUDIO '+document.querySelector('meta[name=version]').content,'LOCAL 1D COLUMN PRIMARIES, EXACT PLANE-WAVE REFLECTION COEFFICIENTS',...(anisotropic(c)?[c.anisoMode+' ROCK WITH LEVEL INTERFACES'+(side<0?' / RECEIVERS TOWARDS SMALLER X':'')]:[]),batch.length+' GATHERS OF '+count+' TRACES / CDP IN BYTES 21-24 AND 193-196, INLINE IN 189-192','WAVELET '+String(c.wave).toUpperCase()+' '+c.freq+' HZ / '+(flat?'FLATTENED TO ZERO-OFFSET TIME WITHOUT STRETCH':'NOT CORRECTED FOR MOVEOUT')];
 download('prestack_gathers.sgy',[waveSegy(traces,ns,dt*1000,text)]);
};
})();

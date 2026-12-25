(()=>{'use strict';let result=null,batch=[],pendingBatch=null,batchInfo=null;studioPerf.prestackRoots=()=>[batch,pendingBatch];const e=$,n=id=>Number(e(id).value),status=t=>e('pre46Status').textContent=t;
window.scienceGather=()=>result;
let view={x:.5,t:.5,selected:0},peak=0,drag=null,plot=null;
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function bounds(g){const zx=n('pre46ZoomX'),zt=n('pre46ZoomT'),{count,ns}=g.options;const a=1/zx,b=1/zt;return {x0:clamp(view.x-a/2,0,1-a)*(count-1),x1:(clamp(view.x-a/2,0,1-a)+a)*(count-1),t0:clamp(view.t-b/2,0,1-b)*(ns-1),t1:(clamp(view.t-b/2,0,1-b)+b)*(ns-1)};}
function interp(g,x,y){const {count,ns}=g.options;x=clamp(x,0,count-1);y=clamp(y,0,ns-1);const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,k=Math.min(count-1,i+1),l=Math.min(ns-1,j+1);return (1-a)*((1-b)*g.arr[i*ns+j]+b*g.arr[i*ns+l])+a*((1-b)*g.arr[k*ns+j]+b*g.arr[k*ns+l]);}
function render(g){const cv=e('pre46Canvas'),{ctx,w,h}=studioPlotCanvas(cv),{count,ns,dt,axis,max}=g.options,L=STUDIO_PLOT_LEFT,R=w-22,T=24,B=h-29,W=R-L,H=B-T,q=bounds(g),style=e('pre46Display').value,gain=n('pre46Gain'),boost=e('pre46Boost').checked;plot={L,R,T,B,q};const amp=v=>{const z=v/(peak||1)*gain;return clamp(boost?Math.asinh(6*z)/Math.asinh(6):z,-1,1);};ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.font='13px Arial Narrow, Arial, sans-serif';ctx.fillStyle='#526879';ctx.textAlign='center';ctx.fillText(axis==='angle'?'Incident P angle (°)':'Full source–receiver offset (m)',(L+R)/2,h-8);
if(style==='color'||style==='gray'){if(W<2||H<2)return;const {image:im,left,top}=studioRaster(ctx,L,T,W,H),rw=im.width,rh=im.height;
for(let y=0;y<rh;y++)for(let x=0;x<rw;x++){
 const v=amp(interp(g,q.x0+(x+.5)/rw*(q.x1-q.x0),q.t0+(y+.5)/rh*(q.t1-q.t0))),k=(y*rw+x)*4;
 if(style==='gray'){im.data[k]=im.data[k+1]=im.data[k+2]=127.5*(1-v);}
 else{
  const a=Math.abs(v),c=v>=0?[23,76,131]:[180,75,42];
  for(let j=0;j<3;j++)im.data[k+j]=255+(c[j]-255)*a;
 }
 im.data[k+3]=255;
}
ctx.putImageData(im,left,top);}else{ctx.save();ctx.beginPath();ctx.rect(L,T,W,H);ctx.clip();const dx=W/Math.max(1,q.x1-q.x0);for(let i=Math.ceil(q.x0);i<=Math.floor(q.x1);i++){const x=L+(i-q.x0)*dx;ctx.strokeStyle='#a4b1bb';ctx.lineWidth=.55;ctx.beginPath();ctx.moveTo(x,T);ctx.lineTo(x,B);ctx.stroke();ctx.fillStyle='#172c42';ctx.beginPath();ctx.moveTo(x,T);for(let y=0;y<=H;y++){const v=amp(interp(g,i,q.t0+y/H*(q.t1-q.t0))),a=style==='wiggleNeg'?Math.min(0,v):Math.max(0,v);ctx.lineTo(x+a*dx*.75,T+y);}ctx.lineTo(x,B);ctx.closePath();ctx.fill();ctx.strokeStyle='#354858';ctx.lineWidth=.7;ctx.beginPath();for(let y=0;y<=H;y++){const v=amp(interp(g,i,q.t0+y/H*(q.t1-q.t0)));if(!y)ctx.moveTo(x+v*dx*.75,T+y);else ctx.lineTo(x+v*dx*.75,T+y);}ctx.stroke();}ctx.restore();}
ctx.strokeStyle='#a4b1bb';ctx.lineWidth=1;ctx.strokeRect(L,T,W,H);for(let i=0;i<=5;i++){const x=L+i*W/5,y=T+i*H/5;ctx.fillStyle='#526879';ctx.textAlign='center';ctx.fillText(((q.x0+(q.x1-q.x0)*i/5)*max/(count-1)).toFixed(axis==='angle'?1:0),x,B+16);ctx.textAlign='right';ctx.fillText(((q.t0+(q.t1-q.t0)*i/5)*dt).toFixed(3),L-7,y+4);ctx.strokeStyle='#94a3b8';ctx.beginPath();ctx.moveTo(L-4,y);ctx.lineTo(L,y);ctx.moveTo(x,B);ctx.lineTo(x,B+4);ctx.stroke();}ctx.save();ctx.translate(15,(T+B)/2);ctx.rotate(-Math.PI/2);ctx.textAlign='center';ctx.fillText('Time (s)',0,0);ctx.restore();const sel=view.selected;if(sel>=q.x0&&sel<=q.x1){const x=L+(sel-q.x0)/(q.x1-q.x0)*W;ctx.fillStyle='#16746d';ctx.textAlign='center';ctx.fillText('Selected '+g.coordinates[sel].toFixed(axis==='angle'?1:0)+(axis==='angle'?'°':' m'),clamp(x,L+65,R-65),T-12);ctx.strokeStyle='#008b79';ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(x,T);ctx.lineTo(x,B);ctx.stroke();ctx.setLineDash([]);}studioNativeAxes(cv,w,h,{L,T,R,B,selectedLabel:sel>=q.x0&&sel<=q.x1?'Selected '+g.coordinates[sel].toFixed(axis==='angle'?1:0)+(axis==='angle'?'°':' m'):'',selectedX:L+(sel-q.x0)/(q.x1-q.x0)*W,xlabel:axis==='angle'?'Incident P angle (°)':'Full source–receiver offset (m)',ylabel:'Time (s)',xTicks:studioTickList(5,u=>((q.x0+(q.x1-q.x0)*u)*max/(count-1)).toFixed(axis==='angle'?1:0)),yTicks:studioTickList(5,u=>((q.t0+(q.t1-q.t0)*u)*dt).toFixed(3))});e('pre46DisplayInfo').textContent='Gain '+gain.toFixed(2)+'× / horizontal '+n('pre46ZoomX').toFixed(2)+'× / time '+n('pre46ZoomT').toFixed(2)+'× / common peak '+peak.toExponential(3)+' / '+(boost?'compressed display':'linear display');e('pre46Legend').style.background=style==='gray'?'linear-gradient(90deg,#fff,#808080,#000)':style==='color'?'linear-gradient(90deg,#b44b2a,#fff,#174c83)':'#172c42';}
function selected(g){const i=view.selected,cv=e('pre46Trace'),{ctx,w,h}=studioPlotCanvas(cv),{ns,dt}=g.options,L=42,R=w-18,T=12,B=h-27;ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#b8cad6';ctx.strokeRect(L,T,R-L,B-T);const a=g.arr.subarray(i*ns,(i+1)*ns),mid=(T+B)/2,scale=(B-T)*.45/(peak||1);ctx.beginPath();ctx.moveTo(L,mid);ctx.lineTo(R,mid);ctx.stroke();ctx.strokeStyle='#174c83';ctx.beginPath();for(let x=0;x<=R-L;x++){const j=Math.round(x/(R-L)*(ns-1)),y=mid-a[j]*scale;x?ctx.lineTo(L+x,y):ctx.moveTo(L+x,y);}ctx.stroke();ctx.fillStyle='#334155';ctx.font='10px Arial';ctx.textAlign='center';for(let k=0;k<=4;k++)ctx.fillText((k/4*(ns-1)*dt).toFixed(2),L+k/4*(R-L),B+15);ctx.fillText('Time (s)',(L+R)/2,h-2);e('pre46Selected').textContent='Trace '+(i+1)+' / '+g.options.count+' / '+g.coordinates[i].toFixed(2)+(g.options.axis==='angle'?'°':' m');const body=e('pre46EventRows');body.replaceChildren();for(const v of g.events.filter(v=>v.trace===i)){const row=document.createElement('tr');for(const value of [v.interface,v.time,v.angle,v.offset,v.pp,v.ps]){const cell=document.createElement('td');cell.textContent=value===null?'—':Number(value).toFixed(4);row.append(cell);}body.append(row);}}
function redraw(){if(result){render(result);selected(result);}}
studioWatchPlots(['pre46Canvas','pre46Trace'],redraw);
function showGather(i){result=batch[i];if(!result)return;peak=0;for(const v of result.arr)peak=Math.max(peak,Math.abs(v));view={x:.5,t:.5,selected:0};e('pre46Pick').max=result.options.count-1;e('pre46Pick').value=0;e('pre46GatherSelect').value=i;e('pre46Results').hidden=false;document.querySelector('[data-result="pre46Results"]')?.click();redraw();const {count,ns,dt,mode,axis}=result.options;e('pre46ResultSummary').textContent=(batchInfo.reference?'Dry background reference (water and body effects omitted)':batchInfo.regional?'Current regional model':'Current dry model')+' / '+mode+' '+axis+' / '+count+' traces per gather / '+batch.length+' gathers / '+(batch.length*count)+' total traces / viewing '+(i+1)+' / '+batch.length+' (inline bin '+(batchInfo.x+i)+', crossline bin '+batchInfo.y+') / '+((ns-1)*dt).toFixed(3)+' s / '+result.unsupported+' unsupported rays / '+result.clipped+' arrivals outside window';}
e('pre46GatherSelect').onchange=()=>showGather(n('pre46GatherSelect'));
e('pre46ToolbarTraces').oninput=()=>{e('pre46Count').value=e('pre46ToolbarTraces').value;e('pre46CountRange').value=e('pre46Count').value;spacing();};
e('pre46ApplySampling').onclick=()=>e('pre46Run').click();
for(const id of ['pre46Display','pre46Gain','pre46Boost','pre46ZoomX','pre46ZoomT'])e(id).addEventListener('input',redraw);
e('pre46ResetView').onclick=()=>{view={x:.5,t:.5,selected:view.selected};e('pre46ZoomX').value=e('pre46ZoomT').value=1;e('pre46Gain').value=1;e('pre46Boost').checked=false;redraw();};
e('pre46Pick').oninput=()=>{if(result){view.selected=clamp(n('pre46Pick'),0,result.options.count-1);redraw();}};
const cv=e('pre46Canvas');function pos(ev){return studioPlotPointer(cv,ev);}
cv.onpointerdown=ev=>{if(!result||!plot)return;const p=pos(ev);if(p.x<plot.L||p.x>plot.R||p.y<plot.T||p.y>plot.B)return;drag={...p,cx:view.x,ct:view.t,moved:false};cv.setPointerCapture(ev.pointerId);};
cv.onpointermove=ev=>{if(!drag||!result)return;const p=pos(ev),dx=p.x-drag.x,dy=p.y-drag.y;if(Math.hypot(dx,dy)>4)drag.moved=true;if(drag.moved){view.x=clamp(drag.cx-dx/(plot.R-plot.L)/n('pre46ZoomX'),0,1);view.t=clamp(drag.ct-dy/(plot.B-plot.T)/n('pre46ZoomT'),0,1);render(result);}};
cv.onpointerup=ev=>{if(!drag||!result)return;if(!drag.moved){const p=pos(ev),q=plot.q;view.selected=clamp(Math.round(q.x0+(p.x-plot.L)/(plot.R-plot.L)*(q.x1-q.x0)),0,result.options.count-1);e('pre46Pick').value=view.selected;redraw();}drag=null;};cv.onpointercancel=()=>{drag=null;};
const limits={angle:{max:80,step:.5,initial:35},offset:{max:20000,step:25,initial:2000}};function axisUI(reset){const a=e('pre46Axis').value,q=limits[a];e('pre46MaxLabel').textContent=a==='angle'?'Maximum angle (°)':'Maximum full offset (m)';const m=e('pre46Max'),s=e('pre46MaxRange');m.max=s.max=q.max;m.step=s.step=q.step;m.min=s.min=q.step;if(reset)m.value=q.initial;s.value=m.value;spacing();}function spacing(){const count=n('pre46Count'),max=n('pre46Max');e('pre46ToolbarTraces').value=count;e('pre46Spacing').textContent=count>1?(max/(count-1)).toFixed(2)+(e('pre46Axis').value==='angle'?'° angle interval':' m offset interval'):'';e('pre46Duration').textContent=((n('pre46Ns')-1)*n('pre46Dt')/1000).toFixed(3)+' s record length';}
e('pre46Axis').addEventListener('change',()=>axisUI(true));for(const id of ['pre46Max','pre46Count','pre46Ns','pre46Dt']){const a=e(id),s=e(id+'Range');a.addEventListener('input',()=>{s.value=a.value;spacing();});s.addEventListener('input',()=>{a.value=s.value;spacing();});}axisUI(false);

let controller = null;
function pre46WorkerSource() {
    return [elasticSolve,elasticCoefficients,anisoReflection,pre46Medium,pre46Slowness,pre46Phase,pre46Ray,pre46OffsetRay,pre46Reflect,
        sinc,waveStandard,waveSamples,waveSpec,waveTable,waveClosed,qFFT,waveValue,waveHalf,pre46Gather].map(f=>f.toString()).join('\n') +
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
        if(researchGrid)throw Error('Imported grids are not supported by prestack; clear the import first.');
        const current=config(true,!reference);
        const c=reference?{...current,water:0,geoMode:'seismic',geoHetero:0,geoCyclic:0,geoCompact:0,geoPressure:0,customBodies:[]}:current;
        const x=n('pre46X'),y=n('pre46Y');
        if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=c.nx||y>=c.ny)throw Error('Column index out of range');
        const opts={mode:e('pre46Mode').value,axis:e('pre46Axis').value,max:n('pre46Max'),count:n('pre46Count'),ns:n('pre46Ns'),dt:n('pre46Dt')/1000};
        if(!Number.isInteger(opts.count)||opts.count<2||opts.count>221||!Number.isInteger(opts.ns)||opts.ns<2||opts.ns>65535)
            throw Error('Gather dimensions require 2–221 traces and 2–65535 time samples');
        validate({...c,domain:'Time',ns:opts.ns,dt:opts.dt*1000});
        waveValidate({...c,domain:'Time',dt:opts.dt*1000});
        const ng=n('pre46GatherCount');
        if(!Number.isInteger(ng)||ng<1||ng>16||x+ng>c.nx)throw Error('Number of gathers must be 1–16 and fit within remaining inline bins');
        const eventCount=ng*c.layers.length*opts.count;
        if(eventCount>40000)throw Error('Gather batch exceeds 40,000 interface events; reduce gathers or traces');
        const workerSamples=Math.min(8,cpuCount(),ng*Math.ceil(opts.count/4))*4*opts.ns;
        studioCheckAllocation((ng*opts.count*opts.ns+workerSamples)*4+eventCount*1024,'Prestack gathers');
        const columns=Array.from({length:ng},(_,i)=>pre46Column(c,x+i,y));
        locked=largeProcessing=true;
        controller=new AbortController();
        e('pre46Run').disabled=e('pre46ApplySampling').disabled=true;
        e('pre46Cancel').disabled=false;
        e('pre46Export').disabled=e('pre46Fit').disabled=true;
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
        batchInfo={reference,x,y,regional:!!c.regional};
        e('pre46GatherSelect').replaceChildren(...batch.map((_,i)=>new Option('Gather '+(i+1)+' — inline '+(x+i),i)));
        e('pre46ToolbarTraces').value=opts.count;
        showGather(0);
        e('pre46Export').disabled=e('pre46Fit').disabled=false;
        status(opts.mode+' '+opts.axis+' gather / '+result.unsupported+' unsupported rays / '+result.clipped+' arrivals beyond window'
            +(result.arr.some(v=>Math.abs(v)>1e-12)?'':' / No nonzero amplitudes in window; increase time samples or check reflectivity.'));
        e('pre46Results').scrollIntoView({block:'nearest'});
    } catch(error) {
        if(controller?.signal.aborted){
            batch=previous;
            e('pre46Export').disabled=e('pre46Fit').disabled=!result;
            status('Prestack canceled'+(result?' / previous gather retained':''));
        } else {
            result=null;
            batch=[];
            batchInfo=null;
            e('pre46Results').hidden=true;
            e('pre46Export').disabled=e('pre46Fit').disabled=true;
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
})();

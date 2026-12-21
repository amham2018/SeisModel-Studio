(()=>{
const box=$('quality'), status=$('qStatus'), bed=$('qBed'), metric=$('qMetric');
const maps=Array.from({length:7},()=>{
    const fig=document.createElement('figure'),title=document.createElement('figcaption'),cv=document.createElement('canvas');
    cv.width=720;cv.height=330;
    const caption=document.createElement('span'),open=document.createElement('button');
    open.type='button';open.textContent='3D';open.onclick=()=>openRelief(maps.findIndex(m=>m.cv===cv));
    const flat=document.createElement('button');
    flat.type='button';flat.textContent='2D';
    title.append(caption,flat,open);
    fig.append(title,cv);$('qMaps').append(fig);
    return {cv,title,caption,layer:document.createElement('canvas')};
});
const bound=(v,m=1)=>Math.max(0,Math.min(m,v)), fmt=v=>Number.isFinite(v)?v.toFixed(1):'—';
@@SEIS_INCLUDE:src/qc-science.js@@
let run=0, state, zoom=1,left=0,top=0,u=.5,v=.5,drag;
@@SEIS_INCLUDE:src/qc-state.js@@
$('qClose').onclick=()=>box.close();
box.onclose=()=>{
    if(box.open)return;
    run++;stopQC?.();state=null;drag=null;runningQC(false);
};
$('openQuality').onclick=async()=>{
    if(!box.open)box.showModal();
    stopQC?.();state=null;drag=null;resetMeasureQC(false);arrangeQC();
    $('qMaps').hidden=true;
    $('qRead').textContent=$('qLine').textContent=$('qInspector').textContent='';
    $('qPSF').hidden=true;bed.replaceChildren();diagnostic.replaceChildren();
    if(overlay.checked)updateOverlay();
    runningQC(true);
    const id=++run;
    try{
        if(!D||liveDirty||busy)throw Error('Finish generating the seismic section, then reopen QC.');
        const {arr,c:original}=D,c={...original,modelMethod:'ray'};
        const y=bound(Math.round(num('iy')),c.ny-1),o=bound(Math.round(num('io')),c.nout-1);
        const f=effectFreq(c),time=c.domain!=='Depth',cols=[];
        const line=geom(c,0,y,o).il, key=traceKey();
        $('qLine').textContent='Inline '+line+' / '+c.domain+' / '+fmt(f)+' Hz';
        if(!Number.isInteger(c.rayCount)||c.rayCount<1||c.rayCount>31||!(c.rayAngle>=0&&c.rayAngle<=75))throw Error('Check ray angle and sample count under Wavelet & sampling.');
        const mode=val('qAccuracy'),edge=val('qEdge'),limit=num('qLimit');
        if(edge==='physical')c.rayPad=0;
        const focused=mode==='target',mid=Math.round((c.nx-1)*(focused?num('qCenter')/100:.5));
        const first=focused?Math.max(0,mid-60):0,end=focused?Math.min(c.nx-1,mid+60):c.nx-1;
        const layers=Math.min(limit,eventList(c,mid,y).length);
        const adaptive=Math.min(181,Math.max(5,Math.floor(900000/(Math.max(1,layers**2)*(c.rayCount||1)))));
        const n=Math.min(end-first+1,mode==='preview'?61:mode==='balanced'?adaptive:Infinity);
        const xs=Array.from({length:n},(_,i)=>first+Math.round(i*(end-first)/Math.max(1,n-1)));
        const h=Math.max(2,Math.min(8192,c.ns,Math.floor(2500000/n)));
        if(n>16384||n*h>2500000)throw Error('Use Target mode to inspect a smaller interval.');
        status.textContent='Tracing '+n+' bins in background…';
        const rows=await traceQC({c,xs,ys:[y],limit,compare:edge==='compare'},(j,total,sec)=>{
            status.textContent='Tracing '+j+' / '+total+' / about '+Math.ceil(sec)+' s left';
        });
        if(id!==run||!box.open)return;
        if(D?.c!==original||busy||liveDirty)throw Error('Model changed. Finish generating and recalculate QC.');
        let depth=c.maxDepth||1,count=0,dropped=0;
        for(const {x,beds,dropped:skip} of rows){
            dropped+=skip;
            const base=index(c,x,y,o)*c.ns,trace=arr.subarray(base,base+c.ns);
            for(const b of beds){
                const lambda=b.vp/f;
                b.scales=[lambda/4,lambda,Math.sqrt(b.z*lambda/2),b.angle?lambda/(4*Math.sin(b.angle*Math.PI/180)):null];
                depth=Math.max(depth,b.z);
            }
            pickQC(trace,beds,c,f);
            count=Math.max(count,beds.length);
            cols.push({x,trace,beds,material:c.importGrid?{x,y}:earthColumn(c,x,y)});
        }
        if(!count)throw Error('No reflectors found on this inline.');
        state={cols,c,y,f,n,h,first,end,depth,time,dropped,edge,limit,mode,line,key,o,source:original,expected:c.rayAngle?c.rayCount:1};
        prepareLoss();bed.add(new Option('All reflectors','-1'));
        for(let j=0;j<count;j++)bed.add(new Option('Reflector '+(j+1),j));
        $('qMaps').hidden=false;$('qMaps').style.display='';$('qPSF').hidden=false;
        u=v=.5;zoom=1;left=top=0;build();
    }catch(e){
        if(id===run){state=null;status.textContent=e.message}
    }finally{
        if(id===run)runningQC(false);
    }
};
@@SEIS_INCLUDE:src/deficiency.js@@
$('qRun').onclick=$('openQuality').onclick;
$('qStop').onclick=()=>stopQC?.();
function selected(col){return +bed.value<0?col.beds:col.beds.slice(+bed.value,+bed.value+1)}
const ramp=a=>'hsl('+(208-169*bound(a))+' 78% '+(23+39*bound(a))+'%)';
function build(){
    if(!state)return;
    const {cols,c,y,f,n,depth,time,expected,h}=state;
    const events=cols.flatMap(selected),k=metric.selectedIndex;
    const max=events.reduce((a,b)=>Math.max(a,b.scales[k]||0),1);
    const picks=events.filter(b=>b.shift!=null),mae=picks.reduce((a,b)=>a+Math.abs(b.shift),0)/picks.length;
    for(const map of maps)map.values=new Float32Array(n*h).fill(NaN);
    const density=new Uint32Array(n*h);
    const ctx=maps.map(({layer})=>{layer.width=n;layer.height=h;return layer.getContext('2d')});
    const scale=(h-1)/depth,dx=(n-1)/Math.max(1,(state.end-state.first)*c.dx);
    let high=0;
    for(const b of events)for(const pair of b.pairs)for(const path of [pair.source,pair.receiver]){
        let prev=-1;
        for(let j=2;j<path.length;j+=2){
            const x=path[j-2]-state.first*c.dx,z=path[j-1],X=path[j]-path[j-2],Z=path[j+1]-z;
            const steps=Math.ceil(Math.max(Math.abs(X*dx),Math.abs(Z*scale),1));
            for(let a=0;a<=steps;a++){
                const i=Math.round((x+X*a/steps)*dx),r=Math.floor((z+Z*a/steps)*scale),idx=r*n+i;
                if(i>=0&&i<n&&r>=0&&r<h&&idx!==prev){high=Math.max(high,++density[idx]);prev=idx}
            }
        }
    }
    state.density=density;state.high=high;state.max=max;
    const amp=Math.max(1e-10,4*D.rms);
    cols.forEach((col,i)=>{
        let last=0,t=0;
        const cuts=[...new Set([col.material.water,...eventList(c,col.x,y).map(e=>e[2])].filter(z=>z>0))].sort((a,b)=>a-b);
        let j=0;
        for(let r=0;r<h;r++){
            const z=r/scale;
            while(j<cuts.length&&cuts[j]<=z){
                const cut=cuts[j++];
                t+=2*(cut-last)/earthMaterial(c,col.material,(last+cut)/2)[0];last=cut;
            }
            const vp=earthMaterial(c,col.material,z)[0];
            const sample=time?(t+2*(z-last)/vp)*1000/c.dt:z/c.dz;
            const val=col.trace[Math.round(sample)];
            maps[0].values[r*n+i]=bound((vp-1400)/4100);
            if(val!=null)maps[1].values[r*n+i]=Math.max(-1,Math.min(1,val/amp));
            const colors=[ramp((vp-1400)/4100),val==null?'#132335':'hsl('+(val<0?207:14)+' 70% '+(96-64*bound(Math.abs(val)/amp))+'%)'];
            for(let m=0;m<2;m++){ctx[m].fillStyle=colors[m];ctx[m].fillRect(i,r,1,1)}
            const hits=density[r*n+i];
            maps[4].values[r*n+i]=high?Math.log1p(hits)/Math.log1p(high):0;
            if(hits){ctx[4].fillStyle=ramp(Math.log1p(hits)/Math.log1p(high));ctx[4].fillRect(i,r,1,1)}
        }
        for(const b of selected(col)){
            const line=(m,color,w=3)=>{ctx[m].fillStyle=color;ctx[m].fillRect(i,Math.round(b.z*scale)-w/2,1,w)};
            const row=Math.round(b.z*scale);
            for(let j=Math.max(0,row-1);j<Math.min(h,row+2);j++){
                const idx=j*n+i;
                maps[6].values[idx]=loss(b)??NaN;
                maps[2].values[idx]=b.pairs.length/expected;
                maps[3].values[idx]=b.scales[k]==null?NaN:b.scales[k]/max;
                maps[5].values[idx]=b.shift==null?NaN:Math.max(-1,Math.min(1,b.shift/b.scales[0]));
            }
            if(!b.pairs.length){line(0,'#fff',7);line(0,'#000',5)}else line(0,'#fff',2);
            if(loss(b)!=null)line(6,lossColor(loss(b)),3);
            if(+bed.value>=0)line(1,'#16aa7a',2);
            line(2,b.pairs.length?ramp(b.pairs.length/expected):'#ff5555');
            if(b.scales[k])line(3,ramp(b.scales[k]/max));
            if(b.shift!=null)line(5,'hsl('+(b.shift<0?208:24)+' 90% '+(98-51*bound(Math.abs(b.shift)/b.scales[0]))+'%)');
        }
    });
    ['Earth / Vp 1,400–5,500 m/s','Synthetic / blue − / red +','Illumination / 0–'+expected+' pairs',metric.value+' / 0–'+fmt(max)+' m','Ray density / 0–'+high+' crossings (log)','Peak shift / ±¼ wavelength',lossName()+' / %'].forEach((s,i)=>maps[i].caption.textContent=s);
    status.textContent='Inline '+state.line+' / '+({full:'Full',preview:'Preview',target:'Target',balanced:'Adaptive'})[state.mode]+' / '+n+' / '+c.nx+' bins ('+fmt(100*n/c.nx)+'%) / '+h+' rows / '+state.edge+' / '+state.dropped+' interfaces omitted / '+fmt(f)+' Hz / '+(c.rayAzimuth||0)+'° azimuth / '+events.filter(b=>!b.pairs.length).length+' shadowed / '+events.length+' targets / '+picks.length+' picks / mean absolute shift '+fmt(mae)+' m';
    const valid=events.map(loss).filter(t=>t!=null);
    status.textContent+=' / '+lossName()+' mean '+fmt(100*valid.reduce((a,b)=>a+b,0)/valid.length)+'% ('+valid.length+' targets)';
    if(overlay.checked)updateOverlay();
    draw();
}
function draw(){
    if(!state)return;
    const {cols,c,n,depth}=state;
    const {col,b,z,xRatio}=pickPositionQC();
    for(const {cv,layer} of maps){
        const g=cv.getContext('2d');
        g.fillStyle='#081420';g.fillRect(0,0,720,330);
        g.drawImage(layer,left*n,top*state.h,n/zoom,state.h/zoom,0,0,720,330);
        const x=(xRatio-left)*zoom*720,y=(z/depth-top)*zoom*330;
        g.fillStyle='#ffcd4b';g.fillRect(x,0,2,330);g.fillRect(0,y,720,2);
        paintMeasurementQC(g);
        g.fillStyle='#081420d9';g.fillRect(0,301,720,29);
        g.fillStyle='#fff';g.font='19px system-ui';
        const w=(state.end-state.first)*c.dx;
        g.fillText('X '+Math.round(state.first*c.dx+w*left)+'–'+Math.round(state.first*c.dx+w*(left+1/zoom))+' m     Z '+Math.round(depth*top)+'–'+Math.round(depth*(top+1/zoom))+' m',10,323);
    }
    inspectorQC(col,z);state.target=b;state.bin=col.x;$('psExplain').disabled=!b;
    const p=$('qPSF').getContext('2d');
    p.fillStyle='#081420';p.fillRect(0,0,300,160);
    const read=$('qRead');
    if(!b){read.textContent='No selected reflector at this bin.';return}
    const [tuning,wave,fresnel,lateral]=b.scales;
    if(lateral){
        const img=p.createImageData(300,160);
        for(let i=0;i<300*160;i++){
            const a=(i%300-150)*wave/80/lateral,r=Math.PI*(Math.floor(i/300)-80)/40;
            const s=Math.exp(-2.773*a*a-r*r)*(1-2*r*r);
            img.data.set([16+230*Math.max(0,s),32+130*Math.abs(s),48+200*Math.max(0,-s),255],4*i);
        }
        p.putImageData(img,0,0);
    }
    p.fillStyle='#fff';p.font='19px system-ui';p.fillText(lateral?'PSF / '+fmt(3.75*wave)+' m wide':'PSF unavailable',8,23);
    read.textContent='XL '+geom(c,col.x,state.y,state.o).xl+' / X '+fmt(col.x*c.dx)+' m / nearest reflector '+(col.beds.indexOf(b)+1)+' at '+fmt(b.z)+' m / '+fmt(b.t*1000)+' ms / Vp '+fmt(b.vp)+' m/s / '+b.pairs.length+' pairs / RC '+b.rc.toFixed(4)+' / energy '+fmt(100*b.energy)+'% / '+b.flag+' (correlation '+(Number.isFinite(b.confidence)?b.confidence.toFixed(3):'—')+') / deficiency '+fmt(100*b.deficit)+'% / missing angles '+(b.missing.map(fmt).join('°, ')+(b.missing.length?'°':'none'))+' / transmission loss '+(b.pairs.length?fmt(100*(1-b.gain))+'%':'—')+' / max angle '+fmt(b.angle)+'° / mean offset '+fmt(b.offset)+' m / transmission '+b.gain.toFixed(3)+' / wavelength '+fmt(wave)+' m / tuning '+fmt(tuning)+' m / Fresnel radius '+fmt(fresnel)+' m / lateral '+fmt(lateral)+' m / peak shift '+fmt(b.shift)+' m';
}
for(const {cv} of maps){
    function point(e){
        const r=cv.getBoundingClientRect();
        return [bound((e.clientX-r.left)/r.width),bound((e.clientY-r.top)/r.height)];
    }
    cv.onpointerdown=e=>{
        if(e.button!==0||!qcReady())return;
        cv.setPointerCapture(e.pointerId);
        drag={start:point(e),x:e.clientX,y:e.clientY,left,top,moved:false};
    };
    cv.onlostpointercapture=()=>drag=null;
    cv.onpointermove=e=>{
        if(!drag||!qcReady())return;
        if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>4)drag.moved=true;
        if(!drag.moved)return;
        const [x,y]=point(e);
        left=bound(drag.left+(drag.start[0]-x)/zoom,1-1/zoom);
        top=bound(drag.top+(drag.start[1]-y)/zoom,1-1/zoom);draw();
    };
    cv.onpointerup=e=>{
        if(!drag||!qcReady())return;
        const moved=drag.moved;
        drag=null;
        if(moved)return;
        const [x,y]=point(e);
        u=bound(left+x/zoom);v=bound(top+y/zoom);
        if($('qMeasure').ariaPressed==='true')measureQC();
        draw();
    };
    cv.onwheel=e=>{
        if(!qcReady())return;
        e.preventDefault();
        const [x,y]=point(e);
        zoomAtQC(e.deltaY<0?1.25:.8,x,y);
        draw();
    };
}
@@SEIS_INCLUDE:src/qc-tools.js@@
@@SEIS_INCLUDE:src/qc-link.js@@
@@SEIS_INCLUDE:src/qc-cube.js@@
@@SEIS_INCLUDE:src/study.js@@
@@SEIS_INCLUDE:src/analysis-nav.js@@
@@SEIS_INCLUDE:src/quality-relief.js@@
@@SEIS_INCLUDE:src/quality-section.js@@
bed.onchange=()=>{resetMeasureQC();build()};
metric.onchange=build;
$('qFit').onclick=()=>{zoom=1;left=top=0;draw()};
$('qSummaryJSON').onclick=()=>{
    if(!qcReady())return;
    const {c,cols,line,y,o,expected,source}=state;
    const picks={matched:0,ambiguous:0,unresolved:0,missing:0};
    const shifts=qcShiftStatistics();
    let targets=0,pairs=0;
    for(const col of cols){
        for(const b of selected(col)){
            targets++;
            pairs+=b.pairs.length;
            picks[b.flag]++;
            shifts.add(b);
        }
    }
    const requested=targets*expected;
    const report={
        schema:'seismodel.inline-qc/1',applicationVersion:'@@SEIS_VERSION@@',
        model:{method:source.modelMethod,structure:c.structure,seed:c.seed,domain:c.domain,
            sampleInterval:state.time?c.dt:c.dz,sampleUnit:state.time?'ms':'m',
            wavelet:c.wave,frequencyHz:state.f},
        inline:line,inlineIndex:y,offsetIndex:o,reflector:+bed.value<0?'all':+bed.value+1,
        sampling:{mode:state.mode,totalBins:c.nx,sampledBins:cols.length,
            crosslines:cols.map(col=>geom(c,col.x,y,o).xl),
            targetLimitPerBin:state.limit,omittedInterfacesAllReflectors:state.dropped},
        rayTracing:{boundary:state.edge,paddingM:c.rayPad,maxAngleDeg:c.rayAngle,
            azimuthDeg:c.rayAzimuth||0,requestedPairsPerTarget:expected},
        selectedTargets:targets,requestedPairs:requested,tracedPairs:pairs,
        coveragePercent:requested?100*pairs/requested:null,picks,
        ...shifts.report(),
        interpretation:'Positive shifts indicate deeper or later peaks. Sample standard deviation uses n−1 and requires two matched shifts. Spatially correlated picks describe observed spread only. Correlation scores are uncalibrated waveform similarities.',
        scope:'Synthetic inline diagnostic. Coverage counts traced pairs for selected targets in sampled bins. Peak shifts use matched picks only. Null indicates insufficient eligible observations.'
    };
    download('inline-'+line+'-quality.json',[JSON.stringify(report,null,2)],'application/json');
};
$('qSave').onclick=()=>{
    if(!qcReady())return;
    const rows=['inline,bin,x_m,reflector,z_m,twt_ms,vp_m_s,frequency_hz,pairs,max_angle_deg,mean_offset_m,transmission,tuning_m,wavelength_m,fresnel_m,lateral_m,peak_shift_m,requested_pairs,deficiency_pct,missing_angles_deg,transmission_loss_pct,pick_status,correlation,physical_pairs,energy_pct,edge_dependence_pct,inline_index,crossline,midpoint_x_m,midpoint_y_m,offset_index,sampling_mode,sampled_bins,total_bins,depth_rows,boundary,padding_m,targets_per_bin,omitted_interfaces,azimuth_deg'];
    for(const col of state.cols){
        const g=geom(state.c,col.x,state.y,state.o);
        for(const b of selected(col))rows.push([
            g.il,col.x,col.x*state.c.dx,col.beds.indexOf(b)+1,b.z,b.t*1000,b.vp,state.f,
            b.pairs.length,b.angle,b.offset,b.gain,...b.scales,b.shift,state.expected,100*b.deficit,
            b.missing.join('|'),b.pairs.length?100*(1-b.gain):null,b.flag,b.confidence,
            state.edge==='extended'?null:b.physical,b.energy*100,
            state.edge==='compare'?100*(b.pairs.length-b.physical)/state.expected:null,
            state.y,g.xl,g.mx,g.my,state.o,state.mode,state.n,state.c.nx,state.h,
            state.edge,state.c.rayPad,state.limit,state.dropped,state.c.rayAzimuth||0
        ].join(','));
    }
    download('inline-'+state.line+'-quality.csv',[rows.join('\n')],'text/csv');
};
})();

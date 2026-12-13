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
let run=0, state, zoom=1,left=0,top=0,u=.5,v=.5,drag;
$('qClose').onclick=()=>box.close();
box.onclose=()=>{run++;state=null;drag=null};
$('openQuality').onclick=async()=>{
    if(box.open)return;
    box.showModal();
    $('qMaps').hidden=true;$('qMaps').style.display='none';
    $('qRead').textContent='';$('qPSF').hidden=true;bed.replaceChildren();
    $('qSave').disabled=true;
    const id=++run;
    try{
        if(!D||liveDirty||busy)throw Error('Finish generating the seismic section, then reopen QC.');
        const {arr,c:original}=D,c={...original,modelMethod:'ray'};
        const y=bound(Math.round(num('iy')),c.ny-1),o=bound(Math.round(num('io')),c.nout-1);
        const f=effectFreq(c),time=c.domain!=='Depth',cols=[];
        if(!Number.isInteger(c.rayCount)||c.rayCount<1||c.rayCount>31||!(c.rayAngle>=0&&c.rayAngle<=75))throw Error('Check ray angle and sample count under Wavelet & sampling.');
        const layers=Math.max(1,eventList(c,Math.floor(c.nx/2),y).length);
        const work=layers*(c.importGrid?.nz||layers)*(c.rayAngle?c.rayCount:1);
        const n=Math.min(181,c.nx,Math.max(2,Math.floor(900000/work)));
        let depth=1,count=0,last=0,vertices=0;
        for(let i=0;i<n;i++){
            if(performance.now()-last>24||!i){
                status.textContent='Tracing inline '+y+' · '+i+' / '+n+' bins';
                await new Promise(r=>requestAnimationFrame(r));
                if(id!==run||!box.open)return;
                last=performance.now();
            }
            const x=Math.round(i*(c.nx-1)/Math.max(1,n-1)),events=eventList(c,x,y);
            if(events.length>128)throw Error('QC supports up to 128 interfaces per column. Use a coarser model or reduce heterogeneity.');
            const rays=migratedRays(c,x,y,events,c.importGrid?null:earthColumn(c,x,y),true);
            const base=index(c,x,y,o)*c.ns,trace=arr.subarray(base,base+c.ns);
            const beds=events.filter(e=>e[2]>0).map(([t,rc,z,vp])=>{
                const ray=rays.get(z),pairs=ray?.pairs||[],angle=Math.max(0,...pairs.map(p=>p.angle));
                for(const pair of pairs)vertices+=pair.source.length+pair.receiver.length;
                if(vertices>1800000)throw Error('Ray path budget reached. Reduce angle samples or grid density.');
                const lambda=vp/f,step=time?vp*c.dt/2000:c.dz,sample=time?t*1000/c.dt:z/c.dz;
                let peak=0,shift=null;
                if(rc&&sample<=c.ns-1){
                    const radius=lambda/4/step;
                    for(let j=Math.max(0,Math.ceil(sample-radius));j<=Math.min(c.ns-1,sample+radius);j++){
                        if(Math.abs(trace[j])>peak){peak=Math.abs(trace[j]);shift=(j-sample)*step}
                    }
                }
                depth=Math.max(depth,z);
                return {z,t,rc,vp,pairs,angle,shift,peak,gain:ray?.gain??0,offset:ray?.offset??0,
                    scales:[lambda/4,lambda,Math.sqrt(z*lambda/2),angle>0?lambda/(4*Math.sin(angle*Math.PI/180)):null]};
            });
            count=Math.max(count,beds.length);
            cols.push({x,trace,beds});
        }
        if(!count)throw Error('No reflectors found on this inline.');
        state={cols,c,y,f,n,depth:depth*1.06,time,expected:c.rayAngle?c.rayCount:1};
        prepareLoss();bed.add(new Option('All reflectors','-1'));
        for(let j=0;j<count;j++)bed.add(new Option('Reflector '+(j+1),j));
        $('qMaps').hidden=false;$('qMaps').style.display='';$('qPSF').hidden=false;
        $('qSave').disabled=false;
        u=v=.5;zoom=1;left=top=0;build();
    }catch(e){status.textContent=e.message}
};
@@SEIS_INCLUDE:src/deficiency.js@@
function selected(col){return +bed.value<0?col.beds:col.beds.slice(+bed.value,+bed.value+1)}
const ramp=a=>'hsl('+(208-169*bound(a))+' 78% '+(23+39*bound(a))+'%)';
function build(){
    if(!state)return;
    const {cols,c,y,f,n,depth,time,expected}=state,h=360;
    const events=cols.flatMap(selected),k=metric.selectedIndex;
    const max=events.reduce((a,b)=>Math.max(a,b.scales[k]||0),1);
    const picks=events.filter(b=>b.shift!=null),mae=picks.reduce((a,b)=>a+Math.abs(b.shift),0)/picks.length;
    for(const map of maps)map.values=new Float32Array(n*h).fill(NaN);
    const density=new Uint32Array(n*h);
    const ctx=maps.map(({layer})=>{layer.width=n;layer.height=h;return layer.getContext('2d')});
    const scale=h/depth,dx=(n-1)/Math.max(1,(c.nx-1)*c.dx);
    let high=0;
    for(const b of events)for(const pair of b.pairs)for(const path of [pair.source,pair.receiver]){
        let prev=-1;
        for(let j=1;j<path.length;j++){
            const [x,,z]=path[j-1],X=path[j][0]-x,Z=path[j][2]-z;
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
        let j=0;
        for(let r=0;r<h;r++){
            const z=r/scale;
            while(j<col.beds.length&&col.beds[j].z<z)j++;
            const a=col.beds[j-1],b=col.beds[j],vp=b?.vp??a?.vp??1500;
            const t=b?(a?.t||0)+(b.t-(a?.t||0))*(z-(a?.z||0))/(b.z-(a?.z||0)): (a?.t||0)+2*(z-(a?.z||0))/vp;
            const val=col.trace[Math.round(time?t*1000/c.dt:z/c.dz)];
            maps[0].values[r*n+i]=bound((vp-1400)/4100);
            if(val!=null)maps[1].values[r*n+i]=Math.max(-1,Math.min(1,val/amp));
            const colors=[ramp((vp-1400)/4100),val==null?'#132335':'hsl('+(val<0?207:14)+' 70% '+(96-64*bound(Math.abs(val)/amp))+'%)'];
            for(let m=0;m<2;m++){ctx[m].fillStyle=colors[m];ctx[m].fillRect(i,r,1,1)}
            const hits=density[r*n+i];
            maps[4].values[r*n+i]=high?Math.log1p(hits)/Math.log1p(high):0;
            if(hits){ctx[4].fillStyle=ramp(Math.log1p(hits)/Math.log1p(high));ctx[4].fillRect(i,r,1,1)}
        }
        for(const b of selected(col)){
            const line=(m,color,w=6)=>{ctx[m].fillStyle=color;ctx[m].fillRect(i,Math.round(b.z*scale)-w/2,1,w)};
            const row=Math.round(b.z*scale);
            for(let j=Math.max(0,row-2);j<Math.min(h,row+3);j++){
                const idx=j*n+i;
                maps[6].values[idx]=loss(b)??NaN;
                maps[2].values[idx]=b.pairs.length/expected;
                maps[3].values[idx]=b.scales[k]==null?NaN:b.scales[k]/max;
                maps[5].values[idx]=b.shift==null?NaN:Math.max(-1,Math.min(1,b.shift/b.scales[0]));
            }
            if(!b.pairs.length){line(0,'#fff',7);line(0,'#000',5)}else line(0,'#fff',2);
            if(loss(b)!=null)line(6,lossColor(loss(b)),5);
            if(+bed.value>=0)line(1,'#16aa7a',2);
            line(2,b.pairs.length?ramp(b.pairs.length/expected):'#ff5555');
            if(b.scales[k])line(3,ramp(b.scales[k]/max));
            if(b.shift!=null)line(5,'hsl('+(b.shift<0?208:24)+' 90% '+(98-51*bound(Math.abs(b.shift)/b.scales[0]))+'%)');
        }
    });
    ['Earth · Vp 1,400–5,500 m/s','Synthetic · blue − / red +','Illumination · 0–'+expected+' pairs',metric.value+' · 0–'+fmt(max)+' m','Ray density · 0–'+high+' crossings (log)','Peak shift · ±¼ wavelength',lossName()+' · %'].forEach((s,i)=>maps[i].caption.textContent=s);
    status.textContent='Inline '+y+' · '+n+' bins · '+fmt(f)+' Hz · '+(c.rayAzimuth||0)+'° azimuth · '+events.filter(b=>!b.pairs.length).length+' shadowed / '+events.length+' targets · '+picks.length+' picks · mean absolute shift '+fmt(mae)+' m';
    const valid=events.map(loss).filter(t=>t!=null);
    status.textContent+=' · '+lossName()+' mean '+fmt(100*valid.reduce((a,b)=>a+b,0)/valid.length)+'% ('+valid.length+' targets)';
    if(overlay.checked)updateOverlay();
    draw();
}
function draw(){
    if(!state)return;
    const {cols,c,n,depth}=state;
    const col=cols[Math.round(u*(n-1))],z=v*depth;
    const b=selected(col).reduce((a,t)=>!a||Math.abs(t.z-z)<Math.abs(a.z-z)?t:a,null);
    for(const {cv,layer} of maps){
        const g=cv.getContext('2d');
        g.fillStyle='#081420';g.fillRect(0,0,720,330);
        g.drawImage(layer,left*n,top*360,n/zoom,360/zoom,0,0,720,330);
        const x=(u-left)*zoom*720,y=((b?.z??z)/depth-top)*zoom*330;
        g.fillStyle='#ffcd4b';g.fillRect(x,0,2,330);g.fillRect(0,y,720,2);
        g.fillStyle='#081420d9';g.fillRect(0,301,720,29);
        g.fillStyle='#fff';g.font='19px system-ui';
        const w=(c.nx-1)*c.dx;
        g.fillText('X '+Math.round(w*left)+'–'+Math.round(w*(left+1/zoom))+' m     Z '+Math.round(depth*top)+'–'+Math.round(depth*(top+1/zoom))+' m',10,323);
    }
    state.target=b;state.bin=col.x;$('psExplain').disabled=!b;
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
    p.fillStyle='#fff';p.font='19px system-ui';p.fillText(lateral?'PSF · '+fmt(3.75*wave)+' m wide':'PSF unavailable',8,23);
    read.textContent='Bin '+col.x+' · X '+fmt(col.x*c.dx)+' m · reflector '+(col.beds.indexOf(b)+1)+' at '+fmt(b.z)+' m · '+fmt(b.t*1000)+' ms · Vp '+fmt(b.vp)+' m/s · '+b.pairs.length+' pairs · deficiency '+fmt(100*b.deficit)+'% · missing angles '+(b.missing.map(fmt).join('°, ')+(b.missing.length?'°':'none'))+' · transmission loss '+(b.pairs.length?fmt(100*(1-b.gain))+'%':'—')+' · max angle '+fmt(b.angle)+'° · mean offset '+fmt(b.offset)+' m · transmission '+b.gain.toFixed(3)+' · wavelength '+fmt(wave)+' m · tuning '+fmt(tuning)+' m · Fresnel radius '+fmt(fresnel)+' m · lateral '+fmt(lateral)+' m · peak shift '+fmt(b.shift)+' m';
}
for(const {cv} of maps){
    function point(e){
        const r=cv.getBoundingClientRect();
        return [bound((e.clientX-r.left)/r.width),bound((e.clientY-r.top)/r.height)];
    }
    cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);drag=[...point(e),left,top];cv.onpointermove(e)};
    cv.onlostpointercapture=()=>drag=null;
    cv.onpointermove=e=>{
        const [x,y]=point(e);
        if(drag){left=bound(drag[2]+(drag[0]-x)/zoom,1-1/zoom);top=bound(drag[3]+(drag[1]-y)/zoom,1-1/zoom)}
        u=bound(left+x/zoom);v=bound(top+y/zoom);draw();
    };
    cv.onwheel=e=>{
        e.preventDefault();
        const [x,y]=point(e);
        u=bound(left+x/zoom);v=bound(top+y/zoom);
        zoom=Math.min(12,Math.max(1,zoom*(e.deltaY<0?1.25:.8)));
        left=bound(u-x/zoom,1-1/zoom);top=bound(v-y/zoom,1-1/zoom);draw();
    };
}
@@SEIS_INCLUDE:src/quality-relief.js@@
@@SEIS_INCLUDE:src/quality-section.js@@
bed.onchange=metric.onchange=build;
$('qFit').onclick=()=>{zoom=1;left=top=0;draw()};
$('qSave').onclick=()=>{
    if(!state)return;
    const rows=['inline,bin,x_m,reflector,z_m,twt_ms,vp_m_s,frequency_hz,pairs,max_angle_deg,mean_offset_m,transmission,tuning_m,wavelength_m,fresnel_m,lateral_m,peak_shift_m,requested_pairs,deficiency_pct,missing_angles_deg,transmission_loss_pct'];
    for(const col of state.cols)for(const b of selected(col))rows.push([state.y,col.x,col.x*state.c.dx,col.beds.indexOf(b)+1,b.z,b.t*1000,b.vp,state.f,b.pairs.length,b.angle,b.offset,b.gain,...b.scales,b.shift,state.expected,100*b.deficit,b.missing.join('|'),b.pairs.length?100*(1-b.gain):null].join(','));
    download('inline-'+state.y+'-quality.csv',[rows.join('\n')],'text/csv');
};
})();

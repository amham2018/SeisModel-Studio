// Independent matching score, not a calibrated probability.
function pickQC(trace,beds,c,f){
    const used=new Map();
    let variance=0,mean=0;
    for(const a of trace)mean+=a/trace.length;
    for(const a of trace)variance+=(a-mean)**2;
    const floor=Math.max(1e-12,.15*Math.sqrt(variance/trace.length));
    for(const b of beds){
        b.shift=null;b.confidence=null;b.flag='missing';
        if(!b.rc)continue;
        const dt=c.domain==='Depth'?2*c.dz/b.vp:c.dt/1000;
        const center=c.domain==='Depth'?b.z/c.dz:b.t*1000/c.dt;
        if(center>trace.length-1)continue;
        const half=Math.min(256,Math.max(2,Math.ceil(.65/f/dt)));
        let winner,score=0;
        for(let j=Math.max(1,Math.ceil(center-.25/f/dt));j<=Math.min(trace.length-2,center+.25/f/dt);j++){
            const sign=Math.sign(b.rc),y=sign*(trace[j]-mean),a=sign*(trace[j-1]-mean),d=sign*(trace[j+1]-mean);
            if(y<=floor||y<=a||y<d)continue;
            const delta=.5*(a-d)/(a-2*y+d);
            let dot=0,p=0,q=0,lo=y;
            for(let k=Math.max(0,j-half);k<=Math.min(trace.length-1,j+half);k++){
                const val=sign*(trace[k]-mean),w=waveValue(c,(k-j-delta)*dt);
                dot+=w*val;p+=val*val;q+=w*w;lo=Math.min(lo,val);
            }
            const corr=dot/Math.sqrt(p*q||1);
            if(y-lo<floor||corr<.25)continue;
            const rank=corr/(1+Math.abs(j+delta-center)*dt*f);
            if(rank>score){score=rank;winner={j,shift:(j+delta-center)*dt*b.vp/2,confidence:corr,peak:y}}
        }
        if(!winner)continue;
        Object.assign(b,winner);
        b.flag=b.confidence>=.55?'matched':'ambiguous';
        const prev=used.get(b.j);
        if(prev){prev.flag=b.flag='unresolved';prev.shift=null}
        used.set(b.j,b);
        if(b.flag!=='matched')b.shift=null;
    }
}
// Executed in a worker using the exact same geological and ray kernels as generation.
function qcColumn(c,x,y,limit,paths=true){
    const col=c.importGrid?{x,y}:earthColumn(c,x,y);
    const raw=eventList(c,x,y).filter(e=>e[2]>0);
    const structural=new Set(col.bounds||[]);
    let events=raw;
    if(raw.length>limit){
        const ranked=raw.slice().sort((a,b)=>Number(structural.has(b[2]))-Number(structural.has(a[2]))||Math.abs(b[1])-Math.abs(a[1]));
        events=ranked.slice(0,limit).sort((a,b)=>a[2]-b[2]);
    }
    const rays=migratedRays(c,x,y,events,c.importGrid?null:col,paths);
    const beds=events.map(([t,rc,z,vp])=>{
        const ray=rays.get(z),pairs=ray?.pairs||[];
        return {z,t,rc,vp,pairs,angle:Math.max(0,...pairs.map(p=>p.angle)),gain:ray?.gain||0,offset:ray?.offset||0};
    });
    return {x,y,beds,dropped:raw.length-events.length};
}
function qcWorker(){
    self.onmessage=({data})=>{
        const {c,xs,ys,limit,cube,compare,angle}=data,physical={...c,rayPad:0};
        let n=0,vertices=0;
        try{
            for(const y of ys)for(const x of xs){
                const col=qcColumn(c,x,y,limit,!cube);
                const ref=compare&&c.rayPad?qcColumn(physical,x,y,limit,false):col;
                col.beds.forEach((b,i)=>{
                    b.physical=ref.beds[i].pairs.length;
                    if(cube){
                        b.count=b.pairs.length;
                        b.energy=b.pairs.reduce((s,p)=>s+p.gain**2,0);
                        delete b.pairs;
                    }else for(const p of b.pairs){
                        for(const key of ['source','receiver']){
                            const path=p[key];
                            vertices+=path.length;
                            if(vertices>6000000)throw Error('Path memory limit reached. Narrow the target interval or reduce angle samples.');
                            const packed=new Float32Array(path.length*2);
                            path.forEach(([x,,z],j)=>{packed[2*j]=x;packed[2*j+1]=z});
                            p[key]=packed;
                        }
                    }
                });
                postMessage({col,done:++n});
            }
        }catch(e){postMessage({error:e.message})}
    };
}
let stopQC,cacheQC;
function traceQC(data,progress){
    stopQC?.();
    const key=JSON.stringify([data.xs,data.ys,data.limit,data.c.rayPad,data.compare,data.c.rayAzimuth,data.cube]);
    if(cacheQC?.dataset===D&&cacheQC.key===key)return Promise.resolve(cacheQC.rows);
    if(cacheQC?.dataset!==D)cacheQC=null;
    return new Promise((resolve,reject)=>{
        const code=workerSource()+'\n'+qcColumn.toString()+'\n('+qcWorker.toString()+')()';
        const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
        const worker=new Worker(url),rows=[],start=performance.now();
        URL.revokeObjectURL(url);
        const finish=err=>{worker.terminate();stopQC=null;if(err)reject(Error(err));else resolve(rows)};
        stopQC=()=>finish('Calculation stopped.');
        worker.onerror=e=>finish(e.message);
        worker.onmessage=({data:{error,col,done}})=>{
            if(error)return finish(error);
            rows.push(col);
            const total=data.xs.length*data.ys.length;
            if(done%4===0||done===total)progress(done,total,(performance.now()-start)/done*(total-done)/1000);
            if(done===total){
                if(!data.cube)cacheQC={dataset:D,key,rows};
                finish();
            }
        };
        worker.postMessage(data);
    });
}

// Welford's recurrence keeps the shift summary independent of survey size in memory.
function qcShiftStatistics(){
    let count=0,mean=0,m2=0,absolute=0;
    return {
        add({flag,shift}){
            if(flag!=='matched'||!Number.isFinite(shift))return;
            count++;
            const delta=shift-mean;
            mean+=delta/count;
            m2+=delta*(shift-mean);
            absolute+=Math.abs(shift);
        },
        report(){
            return {
                matchedShiftCount:count,
                meanAbsolutePeakShiftM:count?absolute/count:null,
                meanSignedPeakShiftM:count?mean:null,
                peakShiftSampleStdDevM:count>1?Math.sqrt(Math.max(0,m2)/(count-1)):null
            };
        }
    };
}

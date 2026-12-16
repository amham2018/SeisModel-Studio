// Sample independent real survey columns. Empty depth cells carry no observations.
let cubeRun=0;
$('qCube').onclick=async()=>{
    if(!qcReady())return;
    const {c,depth,expected}=state;
    if(c.ny===1){status.textContent='Survey cube needs multiple inlines. Choose 3D in Survey geometry and regenerate.';return}
    const id=++cubeRun,source=state;
    const size=num('qCubeSize'),channel=val('qChannel'),rows=256,which=+bed.value;
    const axis=count=>Array.from({length:Math.min(size,count)},(_,i)=>Math.round(i*(count-1)/(Math.min(size,count)-1)));
    const xs=axis(c.nx),ys=axis(c.ny),nx=xs.length,ny=ys.length;
    const arr=new Float32Array(nx*ny*rows),limit=state.limit;
    if(!$('qIso').checkValidity())return $('qIso').reportValidity();
    runningQC(true);
    const threshold=num('qIso')/100;
    status.textContent='Tracing '+nx*ny+' survey columns…';
    try{
        const all=await traceQC({c,xs,ys,limit,cube:true},(i,n,t)=>status.textContent='Survey · '+i+' / '+n+' · '+Math.ceil(t)+' s left');
        if(!box.open||!state||id!==cubeRun)return;
        let maxDepth=depth,omitted=0;
        for(const col of all){
            omitted+=col.dropped;
            for(const b of col.beds)maxDepth=Math.max(maxDepth,b.z);
        }
        all.forEach(({beds},i)=>beds.forEach((b,j)=>{
            if(which>=0&&which!==j)return;
            const a=channel==='Deficiency'?1-b.count/expected:channel==='Coverage'?b.count/expected:b.energy/expected;
            if(a<threshold)return;
            const k=i*rows+Math.round((rows-1)*b.z/maxDepth);
            arr[k]=Math.max(arr[k],a);
        }));
        const info=channel+' · ≥'+fmt(threshold*100)+'% · max per depth cell · '+fmt(maxDepth)+' m · '+omitted+' omitted targets · white = zero or unsampled · ';
        window.openQCCube({arr,peak:1,qc:info,c:{nx,ny,ns:rows,nout:1,domain:'Depth',dx:c.dx*(c.nx-1)/(nx-1),dy:c.dy*(c.ny-1)/(ny-1),dz:maxDepth/(rows-1)}});
        status.textContent=info+'Change the metric or threshold and rerun Survey cube.';
    }catch(e){
        if(id===cubeRun&&state===source)status.textContent=e.message;
    }finally{
        if(id===cubeRun&&state===source)runningQC(false);
    }
};

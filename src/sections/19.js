
(function(){
const read=(x,y,s)=>{if(!D)return;const c=D.c,ev=modeledArrivals(c,x,y,eventList(c,x,y)),coord=e=>c.domain==='Depth'?e.z:e.t*1000;ev.sort((a,b)=>s==null?a.t-b.t:Math.abs(coord(a)-s)-Math.abs(coord(b)-s));$('eventReadout').textContent='Bin '+(x+1)+', '+(y+1)+'\n'+ev.slice(0,20).map(e=>e.kind+' | '+e.parent+' | '+(e.t*1000).toFixed(1)+' ms | '+e.z.toFixed(1)+' m apparent | coefficient '+e.a.toFixed(4)).join('\n');};
$('eventView').addEventListener('change',()=>draw());$('eventComponent').addEventListener('change',()=>{if(val('eventView')==='isolated')draw();});$('eventHelp').onclick=()=>{const details=$('displayEventHelp');details.open=!details.open;};
$('inspectEvents').onclick=()=>{if(D)read(clamp(num('ix'),D.c.nx-1),clamp(num('iy'),D.c.ny-1));};
$('view').addEventListener('click',e=>{if(!D||val('display')==='Time slice')return;const cv=$('view'),p=studioPlotPointer(cv,e),{w,h}=studioPlotSizes.get(cv)||{w:cv.clientWidth,h:cv.clientHeight},u=(p.x-STUDIO_PLOT_LEFT)/(w-STUDIO_PLOT_LEFT-20),v=(p.y-STUDIO_PLOT_TOP)/(h-STUDIO_PLOT_TOP-STUDIO_PLOT_BOTTOM);if(u<0||u>1||v<0||v>1)return;const c=D.c,cross=val('display')==='Crossline section',i=clamp(Math.floor((zoom.x+u/zoom.zx)*(cross?c.ny:c.nx)),(cross?c.ny:c.nx)-1),j=clamp(Math.floor((zoom.y+v/zoom.zy)*c.ns),c.ns-1);read(cross?clamp(num('ix'),c.nx-1):i,cross?i:clamp(num('iy'),c.ny-1),j*verticalStep(c));});
$('physicsTests').onclick=()=>{
    const output=$('physicsResults'), save=$('physicsReport'), rows=[];
    save.disabled=true;
    const record=(name,actual,expected,tolerance)=>{
        const error=Math.abs(actual-expected);
        const status=Number.isFinite(error)&&error<=tolerance?'PASS':'FAIL';
        rows.push([name,actual,expected,error,tolerance,status]);
    };
    try{
        analyticalPhysicsTests(record);
        // 10 m cells at 2000 m/s. The oblique path is a 3-4-5 triangle.
        const cost=new Float64Array(101*81).fill(10/2000);
        for(const [name,t] of [
            ['Fast sweeping',eikonalField(101,81,cost,50)],
            ['Fast marching',frontField(101,81,cost,50).t],
            ['Dijkstra',frontField(101,81,cost,50,true).t]
        ]){
            record(name+' vertical 600 m (s)',t[60*101+50],0.300,1e-10);
            record(name+' oblique 500 m (s)',t[40*101+80],0.250,0.008);
        }
        const passed=rows.filter(row=>row[5]==='PASS').length;
        const stamp=new Date().toISOString();
        output.textContent=[
            passed+'/'+rows.length+' passed / v@@SEIS_VERSION@@',
            'Reference cases only. The current survey is excluded.',
            'Travel times use 10 m cells at 2000 m/s. Oblique paths allow 8 ms of grid error.',
            ...rows.map(([name,value,target,error,tol,status])=>
                '\n'+status+' / '+name+'\nMeasured '+value.toPrecision(7)+' / expected '+target.toPrecision(7)+
                '\nAbsolute error '+error.toExponential(2)+' / limit '+tol)
        ].join('\n');
        const csv=['Version,UTC,Check,Measured,Expected,Absolute error,Tolerance,Status',
            ...rows.map(row=>['@@SEIS_VERSION@@',stamp,...row].join(','))].join('\r\n');
        save.onclick=()=>download('SeisModel-validation-@@SEIS_VERSION@@.csv',[csv],'text/csv;charset=utf-8');
        save.disabled=false;
    }catch(e){output.textContent='Validation interrupted / '+e.message}
};
$('eventExport').onclick=requireData(async d=>{const kind=val('eventComponent'),c={...d.c,component:kind},n=d.n;if(n*c.ns*4>128*1048576)throw Error('Isolated component export limited to 128 MiB; reduce survey.');const arr=new Float32Array(n*c.ns);for(let i=0;i<n;i+=16){arr.set(traceBlock(c,i,Math.min(n,i+16)),i*c.ns);await new Promise(r=>setTimeout(r,0));}await exportTraceChunks({c,n,arr,attribute:'isolated '+kind},false,'seismic','isolated-'+kind.replace(/ /g,'-')+'.sgy');});
})();

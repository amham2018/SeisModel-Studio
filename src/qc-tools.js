const titles=['Velocity','Synthetic','Illumination','Resolution','Ray density','Peak shift','Deficiency'];
const byGroup=[[0,1,2,3,4,5,6],[2,4,6,0],[3,1,0],[1,5,6,0]];
const group=$('qGroup'),layout=$('qLayout'),mainMap=$('qMain'),grid=$('qMaps');
let anchorQC=null, measuredQC=null;
titles.forEach((name,i)=>{
    mainMap.add(new Option(name,i));
    const label=document.createElement('label'),input=document.createElement('input');
    input.type='checkbox';input.checked=true;label.append(input,name);$('qCustom').append(label);
    const {cv,title}=maps[i];
    cv.tabIndex=0;cv.setAttribute('aria-label',name+' section. Arrow keys move the pick.');
    for(const btn of title.querySelectorAll('button'))btn.setAttribute('aria-label',name+' '+btn.textContent);
    cv.setAttribute('aria-describedby','qKeyGuide qInspector');
});
function arrangeQC(){
    const custom=group.value==='Custom';
    $('qCustom').style.display=custom?'flex':'none';$('qCustom').hidden=!custom;
    const ids=custom?[...$('qCustom').querySelectorAll('input')].flatMap((el,i)=>el.checked?[i]:[]):byGroup[group.selectedIndex];
    const count=[7,1,2,2,4,6][layout.selectedIndex];
    const order=[+mainMap.value,...ids.filter(i=>i!==+mainMap.value)].slice(0,count);
    maps.forEach(({cv},i)=>{cv.parentNode.hidden=!order.includes(i)});
    // Match the focus order to the visual order, including custom comparisons.
    order.forEach((i,j)=>{
        const fig=maps[i].cv.parentNode;
        if(grid.children[j]!==fig)grid.insertBefore(fig,grid.children[j]);
    });
    const dual=['Side by side','Four','Six'].includes(layout.value);
    grid.style.gridTemplateColumns=innerWidth<740||['Vertical','Single'].includes(layout.value)?'1fr':
        dual?num('qSplit')+'fr '+(100-num('qSplit'))+'fr':'';
    $('qSplit').parentElement.hidden=!dual||innerWidth<740;
    try{localStorage.setItem('qcLayout',JSON.stringify([group.selectedIndex,layout.selectedIndex,mainMap.selectedIndex,num('qSplit'),[...$('qCustom').querySelectorAll('input')].map(el=>el.checked)]))}catch{}
}
try{
    const [a,b,d,s,checks]=JSON.parse(localStorage.getItem('qcLayout'));
    group.selectedIndex=a;layout.selectedIndex=b;mainMap.selectedIndex=d;$('qSplit').value=s;
    $('qCustom').querySelectorAll('input').forEach((e,i)=>e.checked=checks[i]);
}catch{}
group.onchange=()=>{mainMap.value=byGroup[group.selectedIndex]?.[0]??0;arrangeQC()};
mainMap.onchange=layout.onchange=$('qSplit').oninput=$('qCustom').onchange=arrangeQC;
window.addEventListener('resize',()=>{if(box.open)arrangeQC()});
arrangeQC();
$('qScreen').onclick=()=>{
    const on=box.classList.toggle('qcMax');
    box.style.cssText=on?'width:100vw;max-width:100vw;height:100dvh;max-height:100dvh;border-radius:0':'';
    $('qScreen').textContent=on?'Restore':'Fullscreen';
};
// One coordinate model for the crosshair, inspector, measurement and 2D section.
function pickPositionQC(){
    const {cols,n,depth}=state;
    const index=Math.round(u*(n-1)),col=cols[index],raw=v*depth;
    const b=selected(col).reduce((a,t)=>!a||Math.abs(t.z-raw)<Math.abs(a.z-raw)?t:a,null);
    const z=val('qSnap')==='snap'&&b?b.z:raw;
    return {index,col,b,z,xRatio:(index+.5)/n};
}
function inspectorQC(col,z){
    const {c,y}=state,[vp,rho]=earthMaterial(c,col.material,z);
    const layer=c.importGrid?-1:col.material.bounds.filter(t=>t<=z).length-1;
    const vs=z<col.material.water?0:c.importGrid?vp/(c.vpvs||1.8):elasticVs(c,vp,layer);
    const {il,xl}=geom(c,col.x,y,state.o);
    const snap=val('qSnap')==='snap'&&!selected(col).length?'No reflector · free depth · ':'';
    $('qInspector').textContent=snap+'IL '+il+' · XL '+xl+' · X '+fmt(col.x*c.dx)+' m · Y '+fmt(y*c.dy)+' m · Z '+fmt(z)+' m · Vp '+fmt(vp)+' m/s · Vs estimate '+fmt(vs)+' m/s · ρ '+rho.toFixed(3)+' g/cm³ · Ip '+fmt(vp*rho)+' kRayl';
}
function resetMeasureQC(active=$('qMeasure').ariaPressed==='true'){
    anchorQC=measuredQC=null;
    $('qMeasure').ariaPressed=String(active);
    $('qMeasurements').textContent=active?'Click two locations or move with arrows and press Enter at each endpoint.':'';
}
function measureQC(){
    const {c,depth}=state,{col,z,xRatio}=pickPositionQC();
    const x=col.x*c.dx;
    const t=col.beds.find(e=>e.z>=z);
    const twt=t?1000*t.t-2000*(t.z-z)/t.vp:null;
    const point={x,z,twt,xRatio,yRatio:z/depth};
    if(!anchorQC){
        measuredQC=null;
        anchorQC=point;
        $('qMeasurements').textContent='Start · X '+fmt(x)+' m · Z '+fmt(z)+' m · click or press Enter for endpoint';
        return;
    }
    const dx=x-anchorQC.x,dz=z-anchorQC.z;
    $('qMeasurements').textContent='ΔX '+fmt(dx)+' m · ΔZ '+fmt(dz)+' m · distance '+fmt(Math.hypot(dx,dz))+' m · apparent dip '+fmt(Math.atan2(dz,Math.abs(dx))*180/Math.PI)+'° · ΔTWT '+(twt!=null&&anchorQC.twt!=null?fmt(twt-anchorQC.twt)+' ms (approx.)':'—');
    measuredQC=[anchorQC,point];
    anchorQC=null;
}
function paintMeasurementQC(g){
    if(!measuredQC&&!anchorQC)return;
    const points=(measuredQC||[anchorQC]).map(p=>[(p.xRatio-left)*zoom*720,(p.yRatio-top)*zoom*330]);
    g.save();
    g.beginPath();
    points.forEach(p=>g.lineTo(...p));
    g.lineWidth=5;g.strokeStyle='#082038';g.stroke();
    g.lineWidth=2;g.strokeStyle='#f9ffff';g.stroke();
    for(const point of points){
        g.beginPath();g.arc(...point,6,0,Math.PI*2);g.fillStyle='#082038';g.fill();g.stroke();
    }
    g.restore();
}
function zoomAtQC(factor,x,y){
    const a=left+x/zoom,b=top+y/zoom;
    zoom=Math.max(1,Math.min(12,zoom*factor));
    left=bound(a-x/zoom,1-1/zoom);top=bound(b-y/zoom,1-1/zoom);
}
function movePickQC(e){
    if(!qcReady()||e.ctrlKey||e.metaKey||e.altKey)return false;
    const {index,col,b,z,xRatio}=pickPositionQC();
    const dy=e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0;
    const dx=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
    if(dx)u=bound((index+dx)/Math.max(1,state.n-1));
    else if(dy){
        if(val('qSnap')==='snap'&&b){
            const beds=selected(col),next=beds[beds.indexOf(b)+dy];
            if(next)v=next.z/state.depth;
        }else v=bound(v+dy/Math.max(1,state.h-1));
    }else if(['+','=','-'].includes(e.key)){
        zoomAtQC(e.key==='-'?.8:1.25,bound((xRatio-left)*zoom),bound((z/state.depth-top)*zoom));
    }else if(e.key==='Home'||e.key==='End')u=e.key==='Home'?0:1;
    else return false;
    e.preventDefault();
    const next=pickPositionQC(),margin=.02/zoom;
    const show=(old,p)=>bound(Math.max(p-1/zoom+margin,Math.min(p-margin,old)),1-1/zoom);
    left=show(left,next.xRatio);top=show(top,next.z/state.depth);
    return true;
}
$('qSnap').onchange=()=>{resetMeasureQC();draw()};
$('qMeasure').onclick=()=>{resetMeasureQC($('qMeasure').ariaPressed!=='true');draw()};
box.addEventListener('keydown',e=>{
    if(!qcReady()||e.target.closest('dialog')!==box||e.target.matches('input,select,textarea')||e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.target.tagName==='CANVAS'){
        if(movePickQC(e))draw();
        if(e.key==='Enter'&&!e.repeat&&$('qMeasure').ariaPressed==='true'){e.preventDefault();measureQC();draw()}
    }
    if(e.key==='f')$('qFit').click();
    if(e.key==='m')$('qMeasure').click();
    if(e.key==='i'){group.selectedIndex=1;group.onchange()}
    if(e.key==='p')$('psExplain').click();
});
for(const input of document.querySelectorAll('#parameterScroll :is(input,select,textarea)')){
    if(input.id&&!input.labels?.length&&!input.hasAttribute('aria-label')&&!input.hasAttribute('aria-labelledby')){
        const l=input.previousElementSibling;
        if(l?.matches('label:not([for])'))l.htmlFor=input.id;
        else input.setAttribute('aria-label',input.title||input.placeholder||input.id.replace(/([A-Z])/g,' $1'));
    }
}

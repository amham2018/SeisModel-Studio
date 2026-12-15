const titles=['Velocity','Synthetic','Illumination','Resolution','Ray density','Peak shift','Deficiency'];
const byGroup=[[0,1,2,3,4,5,6],[2,4,6,0],[3,1,0],[1,5,6,0]];
const group=$('qGroup'),layout=$('qLayout'),mainMap=$('qMain'),grid=$('qMaps');
let anchorQC=null;
titles.forEach((name,i)=>{
    mainMap.add(new Option(name,i));
    const label=document.createElement('label'),input=document.createElement('input');
    input.type='checkbox';input.checked=true;label.append(input,name);$('qCustom').append(label);
    const {cv,title}=maps[i];
    cv.tabIndex=0;cv.setAttribute('aria-label',name+' section. Arrow keys move the pick.');
    for(const btn of title.querySelectorAll('button'))btn.setAttribute('aria-label',name+' '+btn.textContent);
    cv.addEventListener('click',()=>{if(state&&$('qMeasure').ariaPressed==='true')measureQC()});
});
function arrangeQC(){
    const custom=group.value==='Custom';
    $('qCustom').style.display=custom?'flex':'none';$('qCustom').hidden=!custom;
    const ids=custom?[...$('qCustom').querySelectorAll('input')].flatMap((el,i)=>el.checked?[i]:[]):byGroup[group.selectedIndex];
    const count=[7,1,2,2,4,6][layout.selectedIndex];
    const order=[+mainMap.value,...ids.filter(i=>i!==+mainMap.value)].slice(0,count);
    maps.forEach(({cv},i)=>{cv.parentNode.hidden=!order.includes(i);cv.parentNode.style.order=order.indexOf(i)});
    const dual=['Side by side','Four','Six'].includes(layout.value);
    grid.style.gridTemplateColumns=innerWidth<740||['Vertical','Single'].includes(layout.value)?'1fr':
        dual?num('qSplit')+'fr '+(100-num('qSplit'))+'fr':'';
    $('qSplit').disabled=!dual;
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
function inspectorQC(col,z){
    const {c,y}=state,[vp,rho]=earthMaterial(c,col.material,z);
    const layer=c.importGrid?-1:col.material.bounds.filter(t=>t<=z).length-1;
    const vs=z<col.material.water?0:c.importGrid?vp/(c.vpvs||1.8):elasticVs(c,vp,layer);
    $('qInspector').textContent='Inline '+y+' · X '+fmt(col.x*c.dx)+' m · Y '+fmt(y*c.dy)+' m · Z '+fmt(z)+' m · Vp '+fmt(vp)+' m/s · Vs estimate '+fmt(vs)+' m/s · ρ '+rho.toFixed(3)+' g/cm³ · Ip '+fmt(vp*rho)+' kRayl';
}
function measureQC(){
    const {c,cols,n,depth}=state,col=cols[Math.round(u*(n-1))];
    const x=col.x*c.dx,z=depth*v;
    const t=col.beds.find(e=>e.z>=z);
    const twt=t?1000*t.t-2000*(t.z-z)/t.vp:null;
    if(!anchorQC){
        anchorQC={x,z,twt};$('qMeasurements').textContent='Start '+fmt(x)+', '+fmt(z)+' m · click endpoint';return;
    }
    const dx=x-anchorQC.x,dz=z-anchorQC.z;
    $('qMeasurements').textContent='ΔX '+fmt(dx)+' m · ΔZ '+fmt(dz)+' m · distance '+fmt(Math.hypot(dx,dz))+' m · apparent dip '+fmt(Math.atan2(dz,Math.abs(dx))*180/Math.PI)+'° · ΔTWT '+(twt!=null&&anchorQC.twt!=null?fmt(twt-anchorQC.twt)+' ms (approx.)':'—');
    anchorQC=null;
}
$('qMeasure').onclick=()=>{
    anchorQC=null;const on=$('qMeasure').ariaPressed!=='true';$('qMeasure').ariaPressed=String(on);
    $('qMeasurements').textContent=on?'Click two locations to measure.':'';
};
box.addEventListener('keydown',e=>{
    if(!state||e.target.closest('dialog')!==box||e.target.matches('input,select,textarea')||e.ctrlKey||e.metaKey)return;
    const move={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(move){
        e.preventDefault();u=bound(u+move[0]/Math.max(1,state.n-1));v=bound(v+move[1]/state.h);
        left=bound(Math.max(u-1/zoom,Math.min(u,left)),1-1/zoom);
        top=bound(Math.max(v-1/zoom,Math.min(v,top)),1-1/zoom);draw();
    }
    if(e.key==='Enter'&&e.target.tagName==='CANVAS')measureQC();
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

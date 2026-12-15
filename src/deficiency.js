const diagnostic=$('qLoss'),overlay=$('qOverlay');
const bands=['#169957','#a1de56','#ffdb3b','#ff8828','#ef3546','#000000'];
const lossColor=t=>bands[t>=1?5:t>=.75?4:t>=.5?3:t>=.25?2:t>=.1?1:0];
const lossName=()=>diagnostic.selectedOptions[0]?.textContent||'Illumination deficiency';
function loss(b){
    if(!b)return null;
    if(diagnostic.value==='energy')return 1-b.energy;
    if(diagnostic.value==='edge')return bound((b.pairs.length-b.physical)/state.expected);
    if(diagnostic.value==='transmission')return b.pairs.length?bound(1-b.gain):null;
    if(diagnostic.value==='all')return b.deficit;
    return b.missing.includes(+diagnostic.value)?1:0;
}
function prepareLoss(){
    const {expected,c,cols}=state;
    const angles=Array.from({length:expected},(_,i)=>c.rayAngle*i/Math.max(1,expected-1));
    diagnostic.replaceChildren(new Option('Illumination deficiency','all'),new Option('Transmission loss','transmission'));
    diagnostic.add(new Option('Energy deficit','energy'));
    if(state.edge==='compare')diagnostic.add(new Option('Padding dependence','edge'));
    for(const a of angles)diagnostic.add(new Option('Missing '+fmt(a)+'° pair',String(a)));
    for(const col of cols)for(const b of col.beds){
        b.energy=b.pairs.reduce((sum,p)=>sum+(p.gain*Math.exp(-Math.PI*state.f*p.time/(c.qFactor||Infinity))*(1+p.time/.3)**(-c.divergence))**2,0)/expected;
        b.deficit=(expected-b.pairs.length)/expected;
        b.missing=angles.filter(a=>!b.pairs.some(p=>Math.abs(p.angle-a)<1e-6));
    }
}
let snapshot;
function updateOverlay(){
    snapshot=null;
    if(state&&overlay.checked){
        snapshot={c:D.c,y:state.y,points:state.cols.flatMap(col=>selected(col).map(b=>[col.x,b.z,b.t,b.deficit]))};
    }
    window.draw();
}
window.paintDeficiency=(c,ctx,W,H,x0,y0,nx,ny,y)=>{
    if(!snapshot||snapshot.c!==c||snapshot.y!==y||!overlay.checked)return;
    ctx.save();ctx.beginPath();ctx.rect(STUDIO_PLOT_LEFT,STUDIO_PLOT_TOP,W,H);ctx.clip();
    ctx.globalAlpha=num('qAlpha')/100;
    const width=Math.max(2,W/nx);
    for(const [x,z,t,d] of snapshot.points){
        const j=c.domain==='Depth'?z/c.dz:t*1000/c.dt;
        const px=STUDIO_PLOT_LEFT+(x+.5-x0)*W/nx,py=STUDIO_PLOT_TOP+(j+.5-y0)*H/ny;
        ctx.fillStyle=lossColor(d);ctx.fillRect(px-width/2,py-2,width,4);
        if(d===1){ctx.strokeStyle='white';ctx.strokeRect(px-width/2,py-2,width,4)}
    }
    ctx.restore();
};
overlay.onchange=updateOverlay;
$('qAlpha').oninput=()=>window.draw();
diagnostic.onchange=build;

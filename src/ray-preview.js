$('rayPreview').addEventListener('click',()=>{
    const canvas=$('rayPlot'),stats=$('rayStats');
    canvas.hidden=true;
    try{
        const c=config(),x=Math.round(num('rayBin')*(c.nx-1)/100);
        const y=Math.min(c.ny-1,Math.max(0,Math.round(num('iy')||0)));
        const events=eventList(c,x,y),col=c.importGrid?null:earthColumn(c,x,y);
        const depths=events.map(e=>e[2]);
        const target=num('rayDepth');
        const z=depths.sort((a,b)=>Math.abs(a-target)-Math.abs(b-target))[0];
        if(!z)throw Error('No reflector at this bin.');
        const ray=migratedRays(c,x,y,events,col,true,z).get(z),mesh=rayMesh(c),ctx=canvas.getContext('2d');
        const span=mesh.width+2*mesh.pad,base=Math.max(events.at(-1)[2],z)*1.05;
        const px=a=>24+752*(a+mesh.pad)/span,pz=b=>42+366*b/base;
        ctx.fillStyle='#102338';ctx.fillRect(0,0,800,440);
        ctx.fillStyle='#1e3952';ctx.fillRect(px(0),42,px(mesh.width)-px(0),366);
        ctx.strokeStyle='#66819c';ctx.lineWidth=1;
        if(col)for(const index of col.bounds.keys()){
            ctx.beginPath();
            for(let i=0;i<=360;i++){
                const a=i*span/360-mesh.pad;
                ctx.lineTo(px(a),pz(mesh.depth({index,z},a,y*mesh.dy)));
            }
            ctx.stroke();
        }
        ctx.lineWidth=3;
        for(const pair of ray.pairs)for(const key of ['source','receiver']){
            ctx.beginPath();ctx.strokeStyle=key==='source'?'#ffbd69':'#5ae2e0';
            for(const [a,,b] of pair[key])ctx.lineTo(px(a),pz(b));
            ctx.stroke();
        }
        ctx.fillStyle='white';ctx.font='22px sans-serif';
        ctx.fillText('X projection   ·   Source / receiver   ·   Depth (m)',24,29);
        ctx.fillText(Math.round(base)+' m',24,433);
        ctx.beginPath();ctx.arc(px(x*c.dx),pz(z),6,0,Math.PI*2);ctx.fill();
        canvas.hidden=false;
        stats.textContent='Bin '+x+', '+y+' · '+z.toFixed(0)+' m · '+ray.fold+'/'+(c.rayAngle?c.rayCount:1)+' paths. '+
            (ray.fold?ray.pairs.map(p=>p.angle.toFixed(1)+'° · '+p.offset.toFixed(0)+' m offset · '+(1000*p.time).toFixed(1)+' ms').join(' / '):'No pair reaches the selected aperture.');
    }catch(error){stats.textContent=error.message;}
});

// Project traced vertices onto the same sample centres as the seismic raster.
function rayVertical(c,x,y,z){
    if(c.domain==='Depth')return z/c.dz;
    const i=Math.max(0,Math.min(c.nx-1,Math.round(x/c.dx)));
    const j=c.ny>1?Math.max(0,Math.min(c.ny-1,Math.round(y/c.dy))):0;
    const events=eventList(c,i,j);
    const water=c.regional?regionalColumn(c,i,j).water:c.importGrid?0:c.water;
    if(z<=water)return 2000*z/(1500*c.dt);
    for(const [t,,depth,v] of events)if(z<=depth)return (t-2*(depth-z)/v)*1000/c.dt;
    const [t,,depth,v]=events.at(-1);
    return (t+2*(z-depth)/v)*1000/c.dt;
}
function overlayPaths(c,x,y){
    const key=[x,y,num('rayDepth')].join('/');
    const cached=overlayPaths.last;
    if(cached?.c===c&&cached.key===key)return cached;
    const events=eventList(c,x,y),col=c.importGrid?null:earthColumn(c,x,y);
    const z=events.reduce((best,e)=>Math.abs(e[2]-num('rayDepth'))<Math.abs(best-num('rayDepth'))?e[2]:best,events[0][2]);
    const ray=migratedRays(c,x,y,events,col,true,z).get(z);
    const project=([a,b,d])=>[a/c.dx,rayVertical(c,a,b,d)];
    const pairs=(ray?.pairs||[]).map(p=>({source:p.source.map(project),receiver:p.receiver.map(project)}));
    return overlayPaths.last={key,c,pairs,z,point:project([x*c.dx,y*c.dy,z])};
}
function paintRayOverlay(c,ctx,W,H,x0,y0,nx,ny,y){
    if(!$('rayVisible').checked||!['ray','eikonal'].includes(c.modelMethod))return;
    const x=Math.round(num('rayBin')*(c.nx-1)/100);
    const L=STUDIO_PLOT_LEFT,T=STUDIO_PLOT_TOP;
    const point=([a,b])=>[L+(a+.5-x0)*W/nx,T+(b+.5-y0)*H/ny];
    ctx.save();
    try{
        const result=overlayPaths(c,x,y);
        ctx.beginPath();ctx.rect(L,T,W,H);ctx.clip();ctx.lineJoin='round';
        for(const pair of result.pairs)for(const side of ['source','receiver']){
            ctx.beginPath();
            for(const p of pair[side])ctx.lineTo(...point(p));
            ctx.strokeStyle='#102338';ctx.lineWidth=3.6;ctx.stroke();
            ctx.strokeStyle=side==='source'?'#ffab32':'#23e5cf';ctx.lineWidth=1.9;ctx.stroke();
            const [sx,sy]=point(pair[side].at(-1));
            ctx.fillStyle=ctx.strokeStyle;ctx.fillRect(sx-3,sy,6,7);
        }
        ctx.beginPath();ctx.arc(...point(result.point),5,0,Math.PI*2);
        ctx.fillStyle='#ffda43';ctx.fill();ctx.strokeStyle='#102338';ctx.stroke();
        const label=(c.modelMethod==='ray'?'PP':'Eikonal')+' · '+result.pairs.length+' pairs · '+Math.round(result.z)+' m';
        ctx.font='bold 12px sans-serif';ctx.fillStyle='#102338ee';
        ctx.fillRect(L+6,T+H-28,ctx.measureText(label).width+16,22);
        ctx.fillStyle='white';ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillText(label,L+14,T+H-17);
    }catch(error){$('rayStats').textContent=error.message;}
    finally{ctx.restore();}
}
for(const id of ['rayBin','rayDepth','rayVisible'])$(id).addEventListener('change',()=>draw());
let rayStart;
$('view').addEventListener('pointerdown',e=>{rayStart=[e.clientX,e.clientY];});
$('view').addEventListener('click',e=>{
    if(!D||!rayStart||Math.hypot(e.clientX-rayStart[0],e.clientY-rayStart[1])>4||
       !['ray','eikonal'].includes(D.c.modelMethod)||!$('rayVisible').checked||viewInfo?.mode!=='Inline section')return;
    const [u,v]=cursorUV(e),{W,H,xi,yi}=viewInfo;
    if(u<0||v<0||u>W||v>H)return;
    const c=D.c,x=xi(u/W),y=clamp(num('iy'),c.ny-1),sample=yi(v/H);
    const events=eventList(c,x,y);
    const distance=e=>Math.abs(sample-(c.domain==='Depth'?e[2]/c.dz:e[0]*1000/c.dt));
    const picked=events.reduce((a,b)=>distance(a)<distance(b)?a:b);
    $('rayBin').value=100*x/(c.nx-1);$('rayDepth').value=picked[2];draw();
});

$('rayPreview').addEventListener('click',()=>{
    const canvas=$('rayPlot'),stats=$('rayStats');
    canvas.hidden=true;
    try{
        const c=config(),x=Math.round(num('rayBin')*(c.nx-1)/100);
        const y=Math.min(c.ny-1,Math.max(0,Math.round(num('iy')||0)));
        const events=eventList(c,x,y),col=c.importGrid?null:earthColumn(c,x,y);
        const rays=migratedRays(c,x,y,events,col,true);
        const target=num('rayDepth');
        const z=[...rays.keys()].sort((a,b)=>Math.abs(a-target)-Math.abs(b-target))[0];
        if(!z)throw Error('No reflector at this bin.');
        const ray=rays.get(z),mesh=rayMesh(c),ctx=canvas.getContext('2d');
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

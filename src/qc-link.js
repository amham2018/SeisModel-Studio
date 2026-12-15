// Link the main inline and property panels using the modeled vertical time curve.
(()=>{
const toggle=document.createElement('button');
toggle.type='button';toggle.textContent='↔';toggle.title='Link seismic and Earth cursors';
toggle.setAttribute('aria-label',toggle.title);toggle.ariaPressed='false';
$('openQuality').after(toggle);
const marker=document.createElement('span'),label=document.createElement('span');
marker.style.cssText='position:fixed;pointer-events:none;z-index:90;width:15px;height:15px;transform:translate(-50%,-50%);border:2px solid #ffce45;box-shadow:0 0 0 1px #112033;border-radius:50%';
label.style.cssText='position:fixed;pointer-events:none;z-index:91;padding:5px;background:#091623;color:white;font:12px system-ui;border-radius:5px';
function hide(){marker.hidden=label.hidden=true}
document.body.append(marker,label);hide();
toggle.onclick=()=>{toggle.ariaPressed=String(toggle.ariaPressed!=='true');toggle.style.outline=toggle.ariaPressed==='true'?'2px solid var(--accent)':'';hide()};
document.addEventListener('scroll',hide,true);document.addEventListener('studio-draw',hide);
for(const cv of [$('model'),$('view')]){
    cv.addEventListener('pointerleave',hide);
    cv.addEventListener('pointermove',e=>{
        hide();
        if(!D||liveDirty||e.buttons||toggle.ariaPressed!=='true'||val('display')!=='Inline section'||val('renderStyle')==='orbitRelief')return;
        const {c}=D,isModel=cv.id==='model',other=isModel?$('view'):$('model');
        const s=studioPlotSizes.get(cv),d=studioPlotSizes.get(other);
        if(!s||!d||!other.clientWidth)return;
        const pos=studioPlotPointer(cv,e),x=(pos.x-STUDIO_PLOT_LEFT)/(s.w-STUDIO_PLOT_LEFT-(isModel?STUDIO_MODEL_RIGHT:20)),y=(pos.y-STUDIO_PLOT_TOP)/(s.h-STUDIO_PLOT_TOP-STUDIO_PLOT_BOTTOM);
        if(x<0||x>1||y<0||y>1)return;
        const bin=bound(Math.round(isModel?(vpZoom.x+x/vpZoom.zx)*(c.nx-1):(zoom.x+x/zoom.zx)*c.nx-.5),c.nx-1);
        const line=bound(Math.round(num('iy')),c.ny-1),col=c.importGrid?{x:bin,y:line}:earthColumn(c,bin,line);
        const sample=(zoom.y+y/zoom.zy)*c.ns-.5;
        const time=!isModel&&c.domain==='Time',target=isModel?(vpZoom.y+y/vpZoom.zy)*c.maxDepth:sample*verticalStep(c);
        const cuts=[...new Set([col.water,...eventList(c,bin,line).map(e=>e[2]),c.maxDepth].filter(z=>z>0))].sort((a,b)=>a-b);
        let z=0,t=0;
        for(const end of cuts){
            const speed=earthMaterial(c,col,(z+end)/2)[0];
            const dz=Math.min(end-z,time?(target-t)*speed/2000:target-z);
            if(dz<=0)break;
            z+=dz;t+=2000*dz/speed;
            if(z<end)break;
        }
        if(time&&t+1e-4<target)return;
        const j=c.domain==='Time'?t/c.dt:z/c.dz;
        const a=isModel?((bin+.5)/c.nx-zoom.x)*zoom.zx:(bin/Math.max(1,c.nx-1)-vpZoom.x)*vpZoom.zx;
        const b=isModel?((j+.5)/c.ns-zoom.y)*zoom.zy:(z/c.maxDepth-vpZoom.y)*vpZoom.zy;
        if(a<0||a>1||b<0||b>1)return;
        const r=other.getBoundingClientRect();
        marker.style.left=r.left+STUDIO_PLOT_LEFT+a*(d.w-STUDIO_PLOT_LEFT-(isModel?20:STUDIO_MODEL_RIGHT))+'px';
        marker.style.top=r.top+STUDIO_PLOT_TOP+b*(d.h-STUDIO_PLOT_TOP-STUDIO_PLOT_BOTTOM)+'px';
        label.style.left=Math.max(0,Math.min(innerWidth-300,e.clientX+10))+'px';label.style.top=Math.max(0,e.clientY-30)+'px';
        label.textContent='X '+fmt(bin*c.dx)+' m · Z '+fmt(z)+' m · '+fmt(t)+' ms · Vp '+fmt(earthMaterial(c,col,z)[0]);
        marker.hidden=label.hidden=false;
    });
}
})();

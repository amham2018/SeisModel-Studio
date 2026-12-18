// Inspect scientific rasters on a separate overlay. Markers never enter an export.
(()=>{
    const seismic=$('view'),earth=$('model'),linkButton=$('wsLink'),plots=[seismic,earth];
    const inspect=document.createElement('button'),panel=document.createElement('div');
    inspect.type='button';inspect.id='wsInspect';
    inspect.title='Measure and bookmarks (M, B)';
    inspect.setAttribute('aria-label','Measure and bookmarks');
    inspect.setAttribute('aria-controls','wsProbePanel');
    inspect.setAttribute('aria-expanded','false');
    inspect.innerHTML='<svg class="workspace-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M2 15L15 2l7 7L9 22zM6 11l3 3M9 8l2 2M12 5l3 3"/></svg>';
    linkButton.after(inspect);
    panel.id='wsProbePanel';panel.setAttribute('role','group');panel.setAttribute('aria-label','Inspection tools');
    panel.innerHTML=`
        <div class="ws-probe-row"><strong>Inspect section</strong><button id="wsProbeClose" type="button" aria-label="Close inspection tools">×</button></div>
        <div class="ws-probe-row"><button type="button" id="wsMeasure" aria-pressed="false">Measure / M</button>
        <button type="button" id="wsFitBoth">Fit both</button></div>
        <label><input type="checkbox" id="wsSyncZoom">Sync pan and zoom</label>
        <p>Inline views link by distance. Depth sections also link vertically. Time sections use modeled two-way time for the cursor.</p>
        <hr>
        <strong>Bookmarks for this run</strong>
        <p>Save the section, cursor and zoom with the project.</p>
        <div class="ws-probe-row"><input id="wsProbeName" aria-label="Bookmark name" maxlength="40" placeholder="Optional name"><button type="button" id="wsProbeSave">Add / B</button></div>
        <div id="wsBookmarks"></div>
        <p>Use arrow keys to inspect samples. Hold Shift for ten steps. Press Enter for a measurement point or Escape to finish.</p>`;
    document.body.append(panel);
    const nativePopover=typeof panel.showPopover==='function';
    if(nativePopover)panel.popover='auto';else panel.hidden=true;
    function close(){
        if(nativePopover)panel.hidePopover();else panel.hidden=true;
        inspect.setAttribute('aria-expanded','false');
    }
    function open(){
        if(inspect.getAttribute('aria-expanded')==='true'){close();return}
        if(nativePopover)panel.showPopover();else panel.hidden=false;
        inspect.setAttribute('aria-expanded','true');
        const r=inspect.getBoundingClientRect();
        panel.style.left=Math.max(8,Math.min(innerWidth-panel.offsetWidth-8,r.right-panel.offsetWidth))+'px';
        panel.style.top=Math.max(8,Math.min(innerHeight-panel.offsetHeight-8,r.bottom+6))+'px';
        $('wsMeasure').focus();
    }
    if(nativePopover){
        inspect.popoverTargetElement=panel;
        panel.addEventListener('toggle',()=>inspect.setAttribute('aria-expanded',String(panel.matches(':popover-open'))));
    }else document.addEventListener('pointerdown',e=>{if(!panel.contains(e.target)&&!inspect.contains(e.target))close()});
    inspect.onclick=e=>{e.preventDefault();open()};
    $('wsProbeClose').onclick=()=>{close();inspect.focus()};
    window.addEventListener('resize',close);
    const sync=$('wsSyncZoom'),coordinates=$('wsCoordinates');
    const overlays=new Map();
    let active=seismic,measuring=false,start=null,end=null,point=null,marks=[];
    const linked=()=>linkButton.getAttribute('aria-pressed')==='true';
    const ready=()=>D&&!busy&&!liveDirty&&viewInfo;
    const available=cv=>ready()&&cv.clientWidth&&(cv===earth||$('reliefOrbit').hidden);
    const inline=()=>val('display')==='Inline section';
    const fmt=v=>Number.isFinite(v)?Number(v.toFixed(2)):'—';
    const maxIndex=(v,n)=>Math.max(0,Math.min(n-1,Math.round(v)));
    function status(s){if(coordinates)coordinates.textContent=s}
    function clear(){
        for(const {svg,tip} of overlays.values()){svg.replaceChildren();tip.textContent=''}
    }
    function frame(cv){
        const {w,h}=studioPlotSizes.get(cv);
        return {w,h,W:w-STUDIO_PLOT_LEFT-(cv===earth?STUDIO_MODEL_RIGHT:20),H:h-STUDIO_PLOT_TOP-STUDIO_PLOT_BOTTOM};
    }
    // A cursor uses a trace and a native sample, never a distorted pixel distance.
    function limits(cv){
        const c=D.c;
        if(cv===earth)return [c.nx,Math.max(2,Math.round(c.maxDepth/(c.domain==='Depth'?c.dz:1))+1)];
        return [viewInfo.cols,viewInfo.rows];
    }
    function position(cv,u,v){
        const [nx,ny]=limits(cv);
        return cv===earth?[maxIndex((vpZoom.x+u/vpZoom.zx)*(nx-1),nx),maxIndex((vpZoom.y+v/vpZoom.zy)*(ny-1),ny)]:[viewInfo.xi(u),viewInfo.yi(v)];
    }
    function fromPointer(cv,e){
        const {W,H}=frame(cv),p=studioPlotPointer(cv,e);
        const u=(p.x-STUDIO_PLOT_LEFT)/W,v=(p.y-STUDIO_PLOT_TOP)/H;
        if(u<0||u>1||v<0||v>1)return null;
        return sample(cv,...position(cv,u,v));
    }
    function sample(cv,i,j){
        const c=D.c,isEarth=cv===earth,mode=val('display');
        const map=!isEarth&&mode==='Time slice',cross=!isEarth&&mode==='Crossline section';
        const x=cross?maxIndex(num('ix'),c.nx):i;
        const y=map?j:cross?i:maxIndex(num('iy'),c.ny);
        const depth=isEarth||c.domain==='Depth';
        const vertical=isEarth?j*c.maxDepth/(limits(cv)[1]-1):map?num('slice'):j*verticalStep(c);
        const {il,xl,mx,my}=geom(c,x,y,0);
        const label='IL '+il+' / XL '+xl+' / '+(depth?'Z ':'TWT ')+fmt(vertical)+(depth?' m':' ms');
        let readout;
        if(isEarth){
            const [vp,rho]=earthMaterial(c,c.importGrid?{x,y}:earthColumn(c,x,y),vertical);
            readout=val('earthProperty')==='density'?fmt(rho)+' g/cm³':val('earthProperty')==='impedance'?fmt(vp*rho/1000)+' MRayl':'Vp '+fmt(vp)+' m/s';
        }else readout='Amp '+viewInfo.at(i,j).toExponential(3);
        return {cv,i,j,x,y,map,depth,vertical,label,readout,mx,my};
    }
    function xy(p,cv){
        let u,v;
        if(cv===earth){
            u=p.x/Math.max(1,D.c.nx-1);v=p.vertical/D.c.maxDepth;
        }else{
            u=(p.i+.5)/viewInfo.cols;v=(p.j+.5)/viewInfo.rows;
        }
        const z=cv===earth?vpZoom:zoom,{W,H}=frame(cv);
        return [STUDIO_PLOT_LEFT+(u-z.x)*z.zx*W,STUDIO_PLOT_TOP+(v-z.y)*z.zy*H];
    }
    // Convert through the same velocity intervals the display overlay uses.
    function partner(p){
        const c=D.c,other=p.cv===earth?seismic:earth;
        if(!linked()||!inline()||!available(other))return null;
        let v=p.vertical;
        if(c.domain==='Time'){
            const column=overlayVelocityColumn(c,p.x,p.y);
            const [from,to]=p.depth?[column.cuts,column.times]:[column.times,column.cuts];
            const target=p.depth?v:v/1000;
            if(target>from.at(-1)||from.length<2)return null;
            let lo=0,hi=from.length-1;
            while(hi-lo>1){const mid=(lo+hi)>>1;if(from[mid]<=target)lo=mid;else hi=mid}
            v=(to[lo]+(to[hi]-to[lo])*(target-from[lo])/(from[hi]-from[lo]))*(p.depth?1000:1);
        }
        const row=other===earth?v/c.maxDepth*(limits(other)[1]-1):v/verticalStep(c);
        if(row>limits(other)[1]-1)return null;
        return sample(other,p.x,Math.round(row));
    }
    function delta(a,b){
        const h=Math.hypot((b.x-a.x)*D.c.dx,(b.y-a.y)*D.c.dy),v=b.vertical-a.vertical;
        if(a.map){
            const bearing=(Math.atan2(b.mx-a.mx,b.my-a.my)*180/Math.PI+360)%360;
            return 'Plan distance '+fmt(h)+' m'+(h?' / Grid azimuth '+fmt(bearing)+'°':'');
        }
        if(!a.depth)return 'Horizontal '+fmt(h)+' m / ΔTWT '+fmt(v)+' ms';
        return 'Horizontal '+fmt(h)+' m / ΔZ '+fmt(v)+' m / Distance '+fmt(Math.hypot(h,v))+' m / Apparent dip '+fmt(Math.atan2(Math.abs(v),h)*180/Math.PI)+'°';
    }
    function paint(p,tipText,marker=false){
        const {cv}=p,{svg,tip}=overlays.get(cv),{W,H,w,h}=frame(cv);
        const L=STUDIO_PLOT_LEFT,T=STUDIO_PLOT_TOP,[x,y]=xy(p,cv);
        svg.setAttribute('viewBox','0 0 '+w+' '+h);
        if(x<L||x>L+W||y<T||y>T+H)return;
        let body='<path stroke-width="1.25" stroke="#ffce45" d="M'+L+' '+y+'h'+W+'M'+x+' '+T+'v'+H+'"/>';
        if(!marker&&start&&start.cv===cv){
            const [a,b]=xy(start,cv);
            body+='<path d="M'+a+' '+b+'L'+x+' '+y+'" stroke="#ffce45" stroke-width="2"/><circle cx="'+a+'" cy="'+b+'" r="4" fill="#ffce45"/>';
        }
        svg.innerHTML=body+'<circle cx="'+x+'" cy="'+y+'" r="4" fill="#ffce45" stroke="#162943"/>';
        tip.textContent=tipText;
        tip.style.bottom=y>T+H*.67?'auto':'32px';
        tip.style.top=y>T+H*.67?'27px':'auto';
    }
    function show(p,keyboard=false){
        clear();
        if(!p)return;
        point=p;active=p.cv;
        const current=end||p;
        let message=current.label+' / '+current.readout;
        if(current.cv===seismic){
            $('cursor').textContent=message;
            $('cursor').title=message+' / X '+fmt(current.mx)+' m / Y '+fmt(current.my)+' m';
        }
        if(measuring){
            if(start&&start.cv===p.cv)message=delta(start,current)+(end?'':' / Set endpoint');
            else message+=' / Set start';
        }
        status(message);
        if(keyboard||linked()||measuring)paint(current,message);
        const q=partner(current);if(q)paint(q,q.label+' / '+q.readout,true);
        if(keyboard)overlays.get(current.cv).announcer.textContent=message;
    }
    function select(p){
        if(!p)return;
        if(!start||end||start.cv!==p.cv){start=p;end=null}else end=p;
        show(p,true);
    }
    function measure(){
        close();clear();
        measuring=!measuring;
        start=end=null;
        for(const cv of plots)cv.classList.toggle('ws-probing',measuring);
        for(const btn of [$('wsMeasure'),inspect])btn.setAttribute('aria-pressed',String(measuring));
        $('wsMeasure').textContent=measuring?'End measurement':'Measure / M';
        if(measuring){
            if(!available(active))active=available(earth)?earth:seismic;
            if(available(active))show(point?.cv===active?point:sample(active,...position(active,.5,.5)),true);
            else status('Generate a flat section to measure');
        }else status('');
    }
    function link(){
        linkButton.setAttribute('aria-pressed',String(!linked()));
        clear();
        status(linked()?(inline()?'Linked cursors':'Cursors link on inline views'):'Independent cursors');
    }
    linkButton.onclick=link;$('wsMeasure').onclick=measure;
    function writeEarthZoom(){
        for(const [axis,key] of [['X','zx'],['Y','zy']]){
            $('vpZoom'+axis).value=vpZoom[key];
            $('vp'+axis+'Value').textContent=fmt(vpZoom[key])+'×';
        }
        model();
    }
    function synchronize(source){
        if(!sync.checked||!ready()||!inline())return;
        const [from,to]=source===seismic?[zoom,vpZoom]:[vpZoom,zoom];
        const keys=D.c.domain==='Depth'?['x','zx','y','zy']:['x','zx'];
        if(keys.every(k=>to[k]===from[k]))return;
        for(const k of keys)to[k]=from[k];
        if(source===seismic)writeEarthZoom();else{zoomSync();draw()}
    }
    sync.onchange=()=>synchronize(active);
    for(const id of ['vpZoomX','vpZoomY','zoomX','zoomY','vpPlus','vpMinus','vpReset']){
        $(id).addEventListener(id.includes('Zoom')||id.startsWith('zoom')?'input':'click',()=>{
            clear();synchronize(id.startsWith('vp')?earth:seismic);
        });
    }
    function fit(){
        close();clear();
        if(!$('reliefOrbit').hidden){$('orbitReset')?.click();return}
        $('zoomReset').click();$('vpReset').click();
    }
    $('wsFitBoth').onclick=fit;
    const geometry=c=>JSON.stringify([c.nx,c.ny,c.ns,c.nout,c.il,c.xl,c.step,c.dx,c.dy,c.az,c.x0,c.y0,c.domain,verticalStep(c),c.regional?.zone,c.regional?.south]);
    function showBookmarks(){
        $('wsBookmarks').replaceChildren();
        for(const mark of marks){
            const row=document.createElement('div'),go=document.createElement('button'),remove=document.createElement('button');
            row.className='ws-probe-row';go.type=remove.type='button';
            go.disabled=!D||geometry(D.c)!==mark.geometry;
            go.textContent=mark.name+(go.disabled?' / different geometry':'');go.title=mark.point?.label||mark.mode;
            go.onclick=()=>{
                if(!ready())return;
                close();start=end=point=null;
                for(const [id,value] of Object.entries(mark.inputs)){
                    if($(id).value===value)continue;
                    $(id).value=value;
                    $(id).dispatchEvent(new Event('input',{bubbles:true}));
                }
                Object.assign(zoom,mark.zoom);Object.assign(vpZoom,mark.earthZoom);
                zoomSync();draw();writeEarthZoom();
                if(mark.point&&available(mark.point.cv)){
                    const {cv,i,j}=mark.point;
                    cv.focus({preventScroll:true});
                    show(sample(cv,i,j),true);
                }
            };
            remove.textContent='×';remove.setAttribute('aria-label','Remove '+mark.name);
            remove.onclick=()=>{marks=marks.filter(x=>x!==mark);showBookmarks();window.studioProjects.changed();$('wsProbeName').focus()};
            row.append(go,remove);$('wsBookmarks').append(row);
        }
    }
    function bookmark(){
        if(!ready()||!$('reliefOrbit').hidden){status('Generate a flat section to bookmark');return}
        const name=$('wsProbeName').value.trim()||point?.label||val('display')+' '+(marks.length+1);
        const inputs=Object.fromEntries(['display','iy','ix','slice','io'].map(id=>[id,val(id)]));
        marks.push({geometry:geometry(D.c),name,point,mode:val('display'),inputs,zoom:{...zoom},earthZoom:{...vpZoom}});
        $('wsProbeName').value='';
        showBookmarks();window.studioProjects.changed();status('Saved / '+name);
    }
    $('wsProbeSave').onclick=bookmark;
    $('wsProbeName').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();bookmark()}};
    function resetMarkers(){
        start=end=point=null;clear();status('');
        $('cursor').textContent='Hover to inspect / M to measure';$('cursor').title='';
    }
    document.addEventListener('seismodel-generated',()=>{showBookmarks();resetMarkers()});
    for(const id of ['iy','ix','slice','display','io','earthProperty','renderStyle'])$(id).addEventListener('input',resetMarkers);
    document.addEventListener('studio-draw',()=>{
        clear();
        if(sync.checked)queueMicrotask(()=>synchronize(seismic));
    });
    function navigate(cv,e){
        if(!available(cv)||e.altKey||e.ctrlKey||e.metaKey)return;
        const move={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
        if(e.key==='Escape'){
            if(measuring)measure();else resetMarkers();
        }else if(e.key==='Enter'){
            if(!measuring)measure();
            select(point?.cv===cv?point:sample(cv,...position(cv,.5,.5)));
        }else if(move||e.key==='Home'){
            if(end)start=end=null;
            const [nx,ny]=limits(cv),step=e.shiftKey?10:1;
            const [i,j]=point?.cv===cv&&move?[point.i,point.j]:position(cv,.5,.5);
            const p=sample(cv,maxIndex(i+(move?.[0]||0)*step,nx),maxIndex(j+(move?.[1]||0)*step,ny));
            const [x,y]=xy(p,cv),{W,H}=frame(cv),z=cv===earth?vpZoom:zoom;
            // Follow keyboard navigation past the visible edge.
            if(x<STUDIO_PLOT_LEFT||y<STUDIO_PLOT_TOP||x>STUDIO_PLOT_LEFT+W||y>STUDIO_PLOT_TOP+H){
                const center=(pos,n,scale)=>Math.max(0,Math.min(1-1/scale,(cv===earth?pos/Math.max(1,n-1):(pos+.5)/n)-.5/scale));
                z.x=center(p.i,nx,z.zx);z.y=center(p.j,ny,z.zy);
                if(cv===earth)model();else draw();
                synchronize(cv);
            }
            show(p,true);
        }else return;
        e.preventDefault();e.stopPropagation();
    }
    for(const cv of plots){
        const root=document.createElement('div');
        root.className='ws-probe-overlay';
        root.innerHTML='<svg aria-hidden="true" preserveAspectRatio="none"></svg><span class="ws-probe-tip" aria-hidden="true"></span><span role="status" style="position:absolute;width:1px;height:1px;clip-path:inset(50%)"></span>';
        cv.parentElement.append(root);
        overlays.set(cv,{svg:root.firstElementChild,tip:root.children[1],announcer:root.lastElementChild});
        cv.tabIndex=0;
        cv.setAttribute('aria-label',(cv===earth?'Earth properties':'Seismic section')+'. Arrows inspect samples. Enter measures. Escape clears.');
        cv.addEventListener('keydown',e=>navigate(cv,e));
        cv.addEventListener('focus',()=>{active=cv});
        cv.addEventListener('pointermove',e=>{
            if(!available(cv))return;
            if(e.buttons&&!measuring){clear();synchronize(cv);return}
            if(end)return;
            show(fromPointer(cv,e));
        });
        cv.addEventListener('pointerleave',()=>{
            if(!end){clear();if(!measuring)status('')}
        });
        cv.addEventListener('pointerdown',e=>{
            if(!measuring||!available(cv)||e.button!==0)return;
            const p=fromPointer(cv,e);if(!p)return;
            e.stopImmediatePropagation();e.preventDefault();
            cv.focus({preventScroll:true});select(p);
        },true);
        for(const name of ['click','dblclick'])cv.addEventListener(name,e=>{
            if(measuring){e.preventDefault();e.stopImmediatePropagation()}
        },true);
        for(const name of ['wheel','dblclick'])cv.addEventListener(name,()=>{clear();synchronize(cv)});
    }
    window.studioViews={fit,measure,link,open,bookmark,
        tracePoint(){
            const p=point?.cv===seismic?point:sample(seismic,...position(seismic,.5,.5));
            return {x:p.x,y:p.y,z:p.map?maxIndex(num('slice')/verticalStep(D.c),D.c.ns):p.j};
        },
        locate({x,y,z}){
            if(!ready())return;
            if(measuring)measure();
            if(!$('reliefOrbit').hidden)chooseSeismicStyle('interpolated');
            const map=val('display')==='Time slice',cross=val('display')==='Crossline section';
            const control=$(map?'slice':cross?'ix':'iy');
            control.value=map?z*verticalStep(D.c):cross?x:y;
            control.dispatchEvent(new Event('input',{bubbles:true}));
            const i=cross?y:x,j=map?y:z;
            zoom.x=(i+.5)/viewInfo.cols-.5/zoom.zx;
            zoom.y=(j+.5)/viewInfo.rows-.5/zoom.zy;
            boundZoom();zoomSync();draw();synchronize(seismic);
            seismic.focus({preventScroll:true});show(sample(seismic,i,j),true);
        },
        record:()=>marks.map(({point,...m})=>({...m,point:point?{i:point.i,j:point.j,earth:point.cv===earth}:null})),
        restore(list){
            marks=[];
            for(const m of Array.isArray(list)?list:[]){
                if(!m||typeof m.name!=='string'||typeof m.geometry!=='string'||!m.inputs)continue;
                const inputs={};
                for(const id of ['display','iy','ix','slice','io'])inputs[id]=String(m.inputs[id]??'0');
                if(!Array.from($('display').options).some(o=>o.value===inputs.display))continue;
                const view=v=>Object.fromEntries(['x','y','zx','zy'].filter(k=>Number.isFinite(v?.[k])&&v[k]>=0&&v[k]<=1e6&&(!k.startsWith('z')||v[k]>=1)).map(k=>[k,v[k]]));
                const pt=m.point;
                marks.push({name:m.name,geometry:m.geometry,inputs,mode:inputs.display,zoom:view(m.zoom),earthZoom:view(m.earthZoom),
                    point:pt&&[pt.i,pt.j].every(n=>Number.isInteger(n)&&n>=0&&n<1e7)?{cv:pt.earth?earth:seismic,i:pt.i,j:pt.j}:null});
            }
            showBookmarks();
        }
    };
})();

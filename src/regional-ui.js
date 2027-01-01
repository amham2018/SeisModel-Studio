(() => {
    const map = $('regionalMap');
    const fields = ['regionalWest','regionalSouth','regionalEast','regionalNorth'];
    const endpointFields=['regionalStartLongitude','regionalStartLatitude','regionalEndLongitude','regionalEndLatitude'];
    const starterRegion = 'santos';
    const regionSelect = $('regionalRegion'), optionGroups = new Map();
    for (const [id,region] of Object.entries(regionalRegions)) {
        if (!optionGroups.has(region.group)) {
            const group = document.createElement('optgroup');
            group.label = region.group;
            optionGroups.set(region.group,group);
            regionSelect.append(group);
        }
        optionGroups.get(region.group).append(new Option(region.name,id));
    }
    for(const [code,surface] of Object.entries(regionalDgmSurfaces)){
        $('regionalDgmSurface').append(new Option(surface.name,code));
    }
    const selectedRegion = () => regionalGet(regionSelect.value);
    const catalogueRegion = () => regionalState.enabled ? regionalState.survey.regionId : regionSelect.value;
    const report = (id, message) => { $(id).textContent = message; };
    let drag = null, autoLine = false, importing = false, addingPublished = false;

    const stages=['regionalSurvey','regionalSeabed','regionalCatalogue','regionalIntervalStage','regionalSyntheticStage'];
    const controls = ['dim','dx','dy','lx','ly','az','x0','y0','domain','dz','ns','dt','wave','freq',
        'f1','f2','f3','f4','sweepLow','sweepHigh','sweepDuration',
        'wavePhaseType','wavePhase','waveCycles','waveOrder','bandLow','bandHigh','bandLowSlope','bandHighSlope','waveRise','waveDecay','waveLobes','gunPeriod','gunBubble','waveSamples',...Object.keys(sourceDefaults),
        'rdX','rdY','rdZ','rdRX','rdRY','rdRZ','labFaultX','labFaultY','labFaultThrow'];
    const moves=[
        ...['dim','dx','dy'].map(id=>[$(id).parentElement,$('regionalGeometryControls')]),
        [$('step2'),$('regionalSamplingMount')],[$('step4'),$('regionalExportMount')],[$('save'),$('regionalProjectActions')],
        [$('liveUpdate').closest('label'),$('regionalLiveMount')]
    ].map(([element,mount])=>{
        const marker=document.createComment('Inspired workflow position');
        element.before(marker);
        return {element,mount,marker};
    });
    const tabs=[...$('regionalSteps').querySelectorAll('button')];
    // The regional steps borrow the Wavelet, Export and geology controls. A tool page gives them back while it is shown.
    const picker = $('workspaceTab');
    const geologySlots=['geologicalBodies','bodyEffects'].map(id=>{
        const panel=$(id),slot=document.createComment(id);
        panel.before(slot);
        return {panel,slot};
    });
    const selectedPage=id=>document.querySelector('[data-step="'+id.slice(4)+'"]').getAttribute('aria-selected')==='true';
    let toolPage=false;
    function showToolPage(on) {
        toolPage=on;
        document.body.dataset.regionalView=on?'tool':'region';
        $('regionalWorkspace').hidden=on||!regionalWorkspaceActive;
        for(const {element,mount,marker} of moves)if(element.id==='step2'||element.id==='step4'){
            if(on)marker.after(element);else mount.append(element);
            element.hidden=on&&!selectedPage(element.id);
        }
        scopeTools(true);
    }
    function scopeTools(regional) {
        const borrow=regional&&!toolPage;
        for(const {panel,slot} of geologySlots){
            if(borrow)$('regionalGeology').append(panel);
            else slot.after(panel);
        }
        const step = document.querySelector('#workspaceNavigation [aria-selected=true]')?.dataset.step;
        picker.value = !borrow && Number(step)>=5 ? step : '';
        if(borrow) $('step2').hidden=$('step4').hidden=false;
    }
    picker.addEventListener('change',event=>{
        if(!regionalWorkspaceActive||picker.value!=='qc')return;
        event.stopImmediatePropagation();
        scopeTools(true);
        $('openQuality').click();
    },true);
    $('workspaceNavigation').addEventListener('click',event=>{
        const step=regionalWorkspaceActive && event.target.closest('.step-button');
        if(!step)return;
        // The regional survey and its intervals replace the two pages of the layered model.
        if(step.dataset.step==='0'){event.stopImmediatePropagation();showPanel(0);}
        else showToolPage(true);
    },true);
    const active=()=>busy||largeProcessing||labJobActive||traceExportBusy;
    let currentStep=0, inspiredControls=null, regionalControls=null;
    let surveyRevision=0, committedGeometry=null;
    const initializedRegions=new Set();
    // Each workspace keeps its own bodies and faults.
    let parked={bodies:[],faults:[]};
    // New bodies and faults start inside the sediment of the line, at a size that can be seen on it.
    let placed='';
    document.addEventListener('seismodel-generated',()=>{
        const c=D?.c;
        if(!c?.regional||researchBodies.length||labFaults.length)return;
        const key=[c.x0,c.y0,c.az,c.nx,c.ny,c.dx,c.regional.regionId].join();
        if(key===placed)return;
        placed=key;
        const x=Math.floor(c.nx/2),y=Math.floor(c.ny/2),col=regionalColumn(c,x,y),thick=col.bottom-col.water,wide=(c.nx-1)*c.dx;
        const set=(id,value)=>{$(id).value=Math.round(value);};
        set('rdX',x*c.dx);set('rdY',y*c.dy);set('labFaultX',x*c.dx);set('labFaultY',y*c.dy);
        if(thick<=0)return;
        set('rdZ',col.water+thick*.4);set('rdRX',Math.max(c.dx,wide*.05));set('rdRY',Math.max(c.dy,wide*.05));
        set('rdRZ',Math.max(20,thick*.06));set('labFaultThrow',Math.max(20,thick*.05));
    });
    const geometryIds=['dim','dx','dy'];
    let checking=false;
    let inspiredLive=$('liveUpdate').checked, regionalLive=true, resumeRegional=false;
    const snapshot=()=>controls.map(id=>[id,$(id).value]);
    const restore=values=>{for(const [id,value] of values??[])$(id).value=value;};

    function resultHint() {
        const generated=regionalWorkspaceActive&&!!D?.c.regional;
        $('regionalViewResult').hidden=!generated;
        report('regionalResultHint',!generated?'':liveDirty
            ?'The viewer still shows your last run. '+($('liveUpdate').checked
                ?'Live updates will apply valid changes.':'Select Create synthetics to apply the current settings.')
            :'Synthetics are ready to view or export.');
    }

    function showPanel(index, focus=false) {
        if(regionalWorkspaceActive)showToolPage(false);
        currentStep=index;
        stages.forEach((id,i)=>{$(id).hidden=i!==index;
            if(i===index)tabs[i].setAttribute('aria-current','true');else tabs[i].removeAttribute('aria-current');
        });
        $('parameterScroll').scrollTop=0;
        if(index===0)showMap();
        if(index===4){updateWave();summarize();}
        if(focus){const heading=$(stages[index]).querySelector('h3');heading.tabIndex=-1;heading.focus();}
    }

    function summarize() {
        try{
            const c=config(true),count=c.regional.horizons.length;
            report('regionalSyntheticSummary',regionalGet(c.regional.regionId).name+' / '+c.dim+' / '
                +c.nx.toLocaleString()+' × '+c.ny.toLocaleString()+' bins / '+count+' '+(count===1?'horizon':'horizons')
                +' / '+c.regional.source.title);
        }catch(error){report('regionalSyntheticSummary',error.message);}
    }

    function validateIntervals(){
        for(const group of $('regionalIntervals').querySelectorAll('fieldset')){
            regionalInterval([...group.querySelectorAll('input')].map(input=>input.valueAsNumber));
        }
        config(true);
    }

    function resultState() {
        const empty=$('regionalEmpty');
        empty.hidden=regionalWorkspaceActive?!!D?.c.regional:!document.body.dataset.modelingWorkflow||!!D;
        if(!empty.hidden){
            empty.querySelector('strong').textContent=regionalWorkspaceActive?'No regional synthetics yet':'No inspired synthetics yet';
            empty.querySelector('p').textContent=regionalWorkspaceActive
                ?'The seismic section appears here after the first model run.'
                :'Choose a preset and regenerate the model to populate this viewer.';
        }
        $('regionalCreate').disabled=busy||checking||regionalSurveyPending||!regionalState.enabled;
        $('regionalCheck').disabled=busy||checking||regionalSurveyPending||!regionalState.enabled;
        $('regionalOpenDgm').disabled=regionalSurveyPending;
        resultHint();
    }

    function setWorkflow(regional, loading=false, previousValues=null) {
        if(!loading&&active()){$('status').textContent='Finish active operations before switching modeling tools.';return;}
        if(regional===regionalWorkspaceActive&&!loading)return;
        surveyRevision++;
        regionalSurveyPending=false;
        if(regional){
            if(!regionalWorkspaceActive){
                inspiredControls=previousValues?.filter(([id])=>controls.includes(id))??snapshot();
                inspiredLive=$('liveUpdate').checked;
                if(!loading)restore(regionalControls);
                for(const {element,mount} of moves){mount.append(element);element.hidden=false;}
            }
            if(!loading)regionalState={...regionalState,enabled:resumeRegional};
            $('liveUpdate').checked=regionalLive;
            if(loading&&regionalState.enabled){
                committedGeometry=snapshot().filter(([id])=>geometryIds.includes(id));
                initializedRegions.clear();
                for(const horizon of regionalState.horizons)initializedRegions.add(horizon.regionId);
                initializedRegions.add(regionalState.survey.regionId);
            }
        }else{
            if(regionalWorkspaceActive){
                if(!loading){
                    regionalControls=snapshot();
                    regionalLive=$('liveUpdate').checked;
                    resumeRegional=regionalState.enabled;
                    restore(inspiredControls);
                }else{
                    regionalControls=null;
                    resumeRegional=false;
                    committedGeometry=null;
                    initializedRegions.clear();
                }
                for(const {element,marker} of moves){
                    marker.after(element);
                    if(element.id==='step2'||element.id==='step4')element.hidden=!selectedPage(element.id);
                }
                $('liveUpdate').checked=inspiredLive;
            }
            regionalState={...regionalState,enabled:false};
        }
        if(!loading){
            const other=parked;
            parked={bodies:researchBodies,faults:labFaults};
            researchBodies=other.bodies;labFaults=other.faults;
        }else parked={bodies:[],faults:[]};
        regionalWorkspaceActive=regional;
        toolPage=false;
        scopeTools(regional);
        report('liveUpdateState',$('liveUpdate').checked?'On':'Off');
        document.body.dataset.modelingWorkflow=regional?'regional':'inspired';
        $('regionalWorkspace').hidden=!regional;
        $('chooseRegional').setAttribute('aria-pressed',String(regional));
        $('chooseInspired').setAttribute('aria-pressed',String(!regional));
        document.dispatchEvent(new Event('seismodel-objects'));
        if(!loading)D=null;
        dimensionUI();
        updateDomain();
        if(regional)showPanel(currentStep);
        else updateWave();
        refresh();
        resultState();
        if(!loading)changed();
    }

    // A grid belongs to the other workspace. It waits there and comes back with it.
    let heldGrid=null;
    $('chooseRegional').onclick=()=>{
        if(!regionalWorkspaceActive&&researchGrid&&!busy){heldGrid=researchGrid;$('rdClearImport').click()}
        setWorkflow(true);
        if(regionalWorkspaceActive&&!regionalState.survey&&!regionalSurveyPending)startRegional();
    };
    $('liveUpdate').addEventListener('change',()=>{
        if(regionalWorkspaceActive)regionalLive=$('liveUpdate').checked;
        resultHint();
    });
    $('chooseInspired').onclick=()=>{
        setWorkflow(false);
        if(!regionalWorkspaceActive&&heldGrid){const grid=heldGrid;heldGrid=null;if(!researchGrid)document.dispatchEvent(new CustomEvent('studio-grid-back',{detail:grid}))}
        if(!regionalWorkspaceActive)document.querySelector('[data-step="1"]').click();
    };
    $('workflowLoad').onclick=()=>studioHost.here?studioHost.choose():$('file').click();
    tabs.forEach((tab,i)=>{
        tab.onclick=()=>showPanel(i,true);
        tab.onkeydown=event=>{
            const index={Home:0,End:tabs.length-1,ArrowLeft:(i+tabs.length-1)%tabs.length,ArrowRight:(i+1)%tabs.length}[event.key];
            if(index===undefined)return;
            event.preventDefault();
            tabs[index].focus();
            showPanel(index);
        };
    });

    // Reuse the actual map so large-view edits use the same geographic transform.
    const mapButton=document.createElement('button'), largeMap=document.createElement('dialog');
    mapButton.type='button';
    mapButton.id='regionalExpand';
    mapButton.textContent='Open map and geology';
    map.after(mapButton);
    largeMap.id='regionalMapDialog';
    largeMap.setAttribute('aria-labelledby','regionalMapTitle');
    largeMap.innerHTML='<div><strong id="regionalMapTitle"></strong><button type="button">Close</button></div><p></p><div class="map-frame"></div><output></output>';
    document.body.append(largeMap);
    mapButton.onclick=()=>{
        $('regionalMapTitle').textContent='Regional map and geology';
        largeMap.querySelector('p').textContent=val('dim')==='2D'
            ?'Drag a line on the map to set the survey. Changes apply at once. Use the wheel to zoom.'
            :'Drag a rectangle on the map to set the survey. Changes apply at once. Use the wheel to zoom.';
        largeMap.querySelector('output').textContent=$('regionalSurveyStatus').textContent;
        largeMap.querySelector('.map-frame').append(map);
        regionalAtlas.open(true);
        largeMap.showModal();
        showMap().then(()=>regionalAtlas.refresh());
    };
    new MutationObserver(()=>{
        if(largeMap.open)largeMap.querySelector('output').textContent=$('regionalSurveyStatus').textContent;
    }).observe($('regionalSurveyStatus'),{childList:true});
    largeMap.querySelector('button').onclick=()=>largeMap.close();
    largeMap.onclose=()=>{
        regionalAtlas.open(false);
        mapButton.before(map);
        drawMap();
        mapButton.focus();
    };
    regionalAtlas.init({map,dialog:largeMap,draw:drawMap,at:geographic,id:()=>regionSelect.value,line:currentEndpoints,
        changed:()=>{if(regionalState.enabled)changed();},
        choose:id=>{regionSelect.value=id;regionSelect.dispatchEvent(new Event('change'));},
        setLine:points=>{setEndpoints(points);drawMap();applySurvey();}});
    $('regionalSeabedMode').onchange=()=>{
        $('regionalSeabedDepthField').hidden=val('regionalSeabedMode')!=='constant';
    };

    function currentBounds() {
        return fields.map(id => $(id).valueAsNumber);
    }

    function setBounds(bounds) {
        fields.forEach((id, i) => { $(id).value = bounds[i]; });
    }

    function currentEndpoints() {
        return endpointFields.map(id=>$(id).valueAsNumber);
    }

    function setEndpoints(endpoints) {
        endpointFields.forEach((id,index)=>{$(id).value=endpoints[index];});
    }

    function showCoordinateMode() {
        const is2D=val('dim')==='2D';
        $('regionalLineCoordinates').hidden=!is2D;
        $('regionalAreaCoordinates').hidden=is2D;
        report('regionalResetBounds',is2D?'Reset to default line':'Reset to default survey area');
    }

    function setSurveyFields(bounds, survey) {
        setBounds(bounds);
        const [w,s,e,n]=bounds, mid=(s+n)/2;
        setEndpoints(survey?.endpoints??(survey?.line==='centerline'?[w,mid,e,mid]:[w,n,e,s]));
        showCoordinateMode();
    }

    function coordinates(x,y) {
        const [west,south,east,north] = regionalAtlas.bounds(regionSelect.value), {w,h} = regionalAtlas.size;
        return [(x-west)/(east-west)*w, (north-y)/(north-south)*h];
    }

    function geographic(ev) {
        const [west,south,east,north] = regionalAtlas.bounds(regionSelect.value);
        const r = map.getBoundingClientRect();
        const f = t => Math.max(.001, Math.min(.999,t));
        return [west+(east-west)*f((ev.clientX-r.left)/r.width), north-(north-south)*f((ev.clientY-r.top)/r.height)];
    }

    function drawMap() {
        showCoordinateMode();
        const id = regionSelect.value, g = regionalBathymetryCache.get(id);
        if (!g) {
            map.getContext('2d').clearRect(0,0,600,500);
            return;
        }
        const {ctx} = regionalAtlas.base(map,id);
        drawSurvey(ctx,id);
        regionalAtlas.after(ctx,id);
    }

    function drawSurvey(ctx,id) {
        const [westBound,southBound,eastBound,northBound] = currentBounds();
        if (val('dim')==='2D'||[westBound,southBound,eastBound,northBound].every(Number.isFinite)) {
            const [x,y] = coordinates(westBound,northBound), [xx,yy] = coordinates(eastBound,southBound);
            ctx.strokeStyle = '#ffd458';
            ctx.lineWidth = 3;
            ctx.shadowColor = '#000c';
            ctx.shadowBlur = 4;
            if (val('dim') === '2D') {
                const survey=regionalState.survey;
                const line=currentEndpoints();
                if(!line.every(Number.isFinite))return;
                const [startX,startY,endX,endY]=line;
                const [w,s,e,n]=survey?.bounds??[];
                const mid=(s+n)/2;
                const saved=survey?.endpoints??(survey?.line==='centerline'?[w,mid,e,mid]:[w,n,e,s]);
                const applied=regionalState.enabled&&val('dim')===Object.fromEntries(committedGeometry??[]).dim
                    &&survey?.regionId===id&&!drag&&saved.every((value,index)=>Math.abs(value-line[index])<1e-7);
                let start=coordinates(startX,startY), end=coordinates(endX,endY);
                if(applied){
                    const origin=[num('x0'),num('y0')], az=num('az')*Math.PI/180;
                    const dx=num('dx'), length=dx>0?Math.floor(num('lx')/dx+1e-9)*dx:0;
                    const final=[origin[0]+length*Math.sin(az),origin[1]+length*Math.cos(az)];
                    start=coordinates(...regionalLonLat(...origin,survey.zone,survey.south));
                    end=coordinates(...regionalLonLat(...final,survey.zone,survey.south));
                }
                ctx.beginPath(); ctx.moveTo(...start); ctx.lineTo(...end); ctx.stroke();
                ctx.fillStyle=ctx.strokeStyle;
                ctx.beginPath();ctx.arc(...start,3,0,2*Math.PI);ctx.fill();
                const angle=Math.atan2(end[1]-start[1],end[0]-start[0]);
                ctx.beginPath();ctx.moveTo(...end);
                for(const side of [-1,1]){
                    const bearing=angle+side*.5;
                    ctx.lineTo(end[0]-11*Math.cos(bearing),end[1]-11*Math.sin(bearing));
                }
                ctx.closePath();ctx.fill();
                ctx.font='700 14px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff';
                ctx.fillText('A',start[0]-16*Math.cos(angle),start[1]-16*Math.sin(angle));
                ctx.fillText('A′',end[0]+17*Math.cos(angle),end[1]+17*Math.sin(angle));
            } else ctx.strokeRect(x,y,xx-x,yy-y);
            ctx.shadowBlur=0;
        }
    }

    studioWatchPlots(['regionalMap'],()=>{if(regionalBathymetryCache.has(regionSelect.value))drawMap();});

    async function showMap() {
        const id = regionSelect.value;
        try {
            await Promise.all([regionalLoadBathymetry(id),regionalAtlas.load(id)]);
            if (id === regionSelect.value) drawMap();
        } catch (error) {
            if (id === regionSelect.value) report('regionalSurveyStatus',error.message);
        }
    }

    function describeRegion() {
        const id=regionSelect.value, source=regionalSource(id), region=selectedRegion();
        map.setAttribute('aria-label',region.name+' bathymetry map. Exact coordinates are available below.');
        map.width=id===regionalDefaultId?600:480;
        map.height=id===regionalDefaultId?500:480;
        report('regionalSurveySummary',region.name+' survey');
        report('regionalDepthLegend','Water depth below '+source.datum+' ·');
        $('regionalDataSource').href=source.url;
        report('regionalDataSource',id===regionalDefaultId?'EMODnet DTM 2024':'NOAA ETOPO 2022');
        $('regionalDataLicense').href=source.licenseUrl;
        report('regionalDataLicense',source.license);
        if (regionalWorkspaceActive&&currentStep===0) showMap();
    }

    regionSelect.addEventListener('change',()=>{
        setSurveyFields(selectedRegion().survey);
        drag=null;
        autoLine=true;
        describeRegion();
        if(largeMap.open)showMap();
        applySurvey();
    });
    $('regionalResetBounds').onclick=()=>{
        setSurveyFields(selectedRegion().survey);
        autoLine=true;
        drawMap();
        applySurvey();
    };
    for (const id of [...fields,...endpointFields,'dim','dx']) $(id).addEventListener('input',drawMap);
    map.addEventListener('pointerdown', ev => {
        if (!regionalAtlas.drawing() || !regionalBathymetryCache.has(regionSelect.value) || ev.button !== 0) return;
        drag = geographic(ev);
        map.setPointerCapture(ev.pointerId);
    });
    map.addEventListener('pointermove', ev => {
        if (!drag) return;
        const [x,y] = geographic(ev);
        if(val('dim')==='2D')setEndpoints([...drag,x,y].map(value=>Number(value.toFixed(5))));
        else setBounds([Math.min(x,drag[0]),Math.min(y,drag[1]),Math.max(x,drag[0]),Math.max(y,drag[1])]
            .map(value=>Number(value.toFixed(5))));
        drawMap();
    });
    map.addEventListener('pointerup',ev=>{
        if(!drag)return;
        const end=geographic(ev);
        const moved=Math.hypot(end[0]-drag[0],end[1]-drag[1])>=.0001;
        if(moved&&val('dim')==='2D')setEndpoints([...drag,...end].map(value=>Number(value.toFixed(5))));
        drag=null;
        if(moved)applySurvey();
    });
    map.addEventListener('lostpointercapture', () => { drag = null; });
    for(const id of [...fields,...endpointFields,...geometryIds])$(id).addEventListener('change',()=>applySurvey());
    for(const id of ['regionalSeabedMode','regionalSeabedDepth']) {
        $(id).addEventListener('change',()=>applySurvey(false,'regionalSeabedStatus'));
    }

    function clearQc() {
        $('regionalQcDetails').hidden=true;
        report('regionalSyntheticQc','');
    }

    function showQc(c, windowLabel) {
        const {bins,minWater,maxWater,maxPrimaryTwt,intervals}=c.regional.qc;
        report('regionalSyntheticQc',bins.toLocaleString()+' bins checked / Water depth '
            +minWater.toFixed(1)+'–'+maxWater.toFixed(1)+' m / Latest primary '
            +maxPrimaryTwt.toFixed(3)+' s TWT'+windowLabel);
        $('regionalQcIntervals').replaceChildren(...intervals.map(interval=>{
            const row=document.createElement('tr');
            const label=document.createElement('th');
            label.scope='row';
            label.textContent=interval.base;
            row.append(label);
            for (const value of [interval.minThickness.toFixed(1),interval.meanThickness.toFixed(1),
                interval.maxThickness.toFixed(1),interval.normalIncidenceRc.toFixed(3)]) {
                row.insertCell().textContent=value;
            }
            return row;
        }));
        $('regionalQcDetails').hidden=!intervals.length;
    }

    function changed() {
        clearQc();
        requestLive();
        resultHint();
        studioEstimateSurvey();
    }

    const starterControls={dim:'2D',dx:100,dy:100,domain:'Time',dt:2,ns:2001,
        wave:'Ricker',freq:30};

    function startRegional() {
        regionSelect.value=starterRegion;
        setSurveyFields(selectedRegion().survey);
        describeRegion();
        report('regionalSurveyStatus','Loading the Santos Basin starter…');
        autoLine=true;
        return applySurvey(true);
    }

    async function applySurvey(starter=false, statusId='regionalSurveyStatus') {
        if(!regionalWorkspaceActive)return;
        const revision=++surveyRevision;
        regionalSurveyPending=true;
        requestLive();
        resultState();
        try {
            if(researchGrid)throw Error('Clear the imported Vp grid in Inspired models before using a regional survey.');
            if(largeProcessing||labJobActive||traceExportBusy)throw Error('Finish the active operation and try again.');
            const is2D=(starter?starterControls.dim:val('dim'))==='2D';
            if(autoLine&&is2D){
                const id=regionSelect.value;
                await Promise.all([regionalLoadBathymetry(id),regionalAtlas.load(id)]);
                if(revision!==surveyRevision||!regionalWorkspaceActive)return;
                const line=regionalAtlas.line(id);
                if(line)setEndpoints(line);
                // The time window grows with the new region, so start again from four seconds.
                if(val('domain')==='Time'&&num('dt')>0)$('ns').value=Math.min(num('ns'),Math.ceil(4000/num('dt'))+1);
            }
            autoLine=false;
            const survey=is2D?regionalLineSelection(currentEndpoints(),regionSelect.value)
                :regionalSelection(currentBounds(),regionSelect.value);
            const [w,s,e,n]=survey.bounds;
            const mode=starter?'published':val('regionalSeabedMode');
            const seabed=regionalSeabed({mode,depth:num('regionalSeabedDepth')});
            const first=!initializedRegions.has(survey.regionId);
            report(statusId,'Updating the regional survey…');
            const [bathymetry,horizon]=await Promise.all([
                regionalLoadBathymetry(survey.regionId),
                first&&Object.hasOwn(globSedRegions,survey.regionId)
                    ?regionalPublishedHorizon(survey.regionId).catch(()=>null):null
            ]);
            if(revision!==surveyRevision||!regionalWorkspaceActive)return;
            const lat=(s+n)/2, lon=(w+e)/2;
            const centreDepth = -regionalSample(bathymetry,lon,lat,true);
            if (!(centreDepth>0)) throw Error('Select a survey centred on offshore bathymetry coverage.');
            const [startLon,startLat,endLon,endLat]=survey.endpoints??[w,lat,e,lat];
            const [startX,startY]=regionalUtm(startLon,startLat,survey.zone,survey.south);
            const [endX,endY]=regionalUtm(endLon,endLat,survey.zone,survey.south);
            const [,topY]=regionalUtm(lon,is2D?lat:n,survey.zone,survey.south);
            const [,bottomY]=regionalUtm(lon,s,survey.zone,survey.south);
            const x0=startX, y0=is2D?startY:topY;
            const lx=is2D?Math.hypot(endX-x0,endY-y0):Math.round(endX-x0);
            const dx=starter?starterControls.dx:num('dx'), dy=starter?starterControls.dy:num('dy');
            if(!(dx>0&&dy>0))throw Error('Enter positive bin spacing.');
            const ly=Math.round(topY-bottomY);
            const az=is2D?(Math.atan2(endX-x0,endY-y0)*180/Math.PI+360)%360:90;
            if (lx < dx || (!is2D && ly < dy)) throw Error('Increase survey extent or reduce bin size.');
            const footprint=is2D?[[x0,y0],[endX,endY]]
                :[[x0,y0],[endX,y0],[x0,bottomY],[endX,bottomY]];
            const depths = footprint.map(([x,y])=>-regionalSample(bathymetry,...regionalLonLat(x,y,survey.zone,survey.south),true));
            if (depths.some(depth=>!(depth>0))) throw Error(is2D?'Both line endpoints must be offshore. Move or shrink the survey.':'The survey corners must have offshore bathymetry coverage.');
            if(starter){
                restore(Object.entries(starterControls));
                $('regionalSeabedMode').value='published';
                $('regionalSeabedMode').onchange();
                updateDomain();
                updateWave();
            }
            const dt=num('dt');
            const requiredSamples=dt>0?Math.ceil((2000*(seabed.mode==='constant'?seabed.depth:Math.max(centreDepth,...depths))/1500+350)/dt)+1:0;
            const extended=val('domain')==='Time'&&requiredSamples>num('ns')&&requiredSamples<=65535;
            if(extended)$('ns').value=requiredSamples;
            for (const [id,value] of Object.entries({x0: x0.toFixed(3),y0:y0.toFixed(3),az,lx,ly:is2D ? num('ly') : ly})) {
                $(id).value = value;
            }
            const existing=regionalState.horizons;
            const covered=horizon&&[...footprint,regionalUtm(lon,lat,survey.zone,survey.south)]
                .every(xy=>Number.isFinite(regionalSample(horizon.grid,...regionalLonLat(...xy,survey.zone,survey.south))));
            const horizons=covered&&!existing.some(h=>h.regionId===survey.regionId)&&existing.length<12
                ?[...existing,horizon]:existing;
            if(horizons!==existing&&regionalStrataOn(regionalState))horizon.below=regionalBasements[regionalStrataOf(regionalState,survey.regionId).basement].slice();
            regionalState = {...regionalState, enabled:true, survey, bathymetry, seabed,horizons};
            initializedRegions.add(survey.regionId);
            committedGeometry=snapshot().filter(([id])=>geometryIds.includes(id));
            resumeRegional=true;
            dimensionUI();
            if(currentStep===0)drawMap();
            if(currentStep===4)summarize();
            refresh();
            if(statusId==='regionalSeabedStatus')report(statusId,seabed.mode==='constant'?'Constant seabed applied.':'Published seabed applied.');
            changed();
        }catch(error){
            if(revision!==surveyRevision)return;
            restore(committedGeometry);
            const previous=regionalSeabed(regionalState.seabed);
            $('regionalSeabedMode').value=previous.mode;
            if(previous.mode==='constant')$('regionalSeabedDepth').value=previous.depth;
            $('regionalSeabedMode').onchange();
            dimensionUI();
            report(statusId,error.message+(regionalState.enabled?' The last valid model settings are retained.':''));
        }finally{
            if(revision===surveyRevision){
                regionalSurveyPending=false;
                resultState();
                if(canLiveUpdate()&&liveDirty)armLive();
            }
        }
    }

    $('regionalViewResult').onclick=()=>{
        const plot=$('reliefOrbit').hidden?$('view'):$('reliefOrbitCanvas');
        if(plot.id==='view')plot.tabIndex=-1;
        plot.focus();
        plot.scrollIntoView({block:'nearest'});
    };

    for(const id of controls) {
        $(id).addEventListener('input',clearQc);
        $(id).addEventListener('change',()=>{clearQc();queueMicrotask(resultHint);});
    }

    $('regionalCheck').onclick=async()=>{
        if(checking||active()||regionalSurveyPending||!regionalState.enabled)return;
        checking=true;
        resultState();
        clearQc();
        try {
            validateIntervals();
            const c=config(true);
            validate({...c,ns:c.domain==='Depth'?1:c.ns});
            waveValidate(c);
            const revision=liveRevision;
            const isCurrent=()=>regionalWorkspaceActive&&revision===liveRevision&&!active();
            report('regionalSyntheticQc','Checking every survey bin…');
            const bottom=await regionalScan(c,isCurrent,fraction=>{
                report('regionalSyntheticQc','Checking survey bins / '+Math.floor(fraction*100)+'%');
            });
            if(bottom===null||!isCurrent())return;
            const ns=c.domain==='Time'?regionalTimeSamples(c):Math.round(bottom/c.dz)+1;
            validate({...c,ns});
            const label=c.domain==='Time'
                ?' / Time window '+((ns-1)*c.dt/1000).toFixed(3)+' s'
                    +(ns>c.ns?' after automatic extension':'')
                :' / Depth window 0–'+bottom+' m';
            showQc(c,label);
        } catch(error) {
            report('regionalSyntheticQc',error.message);
        } finally {
            checking=false;
            resultState();
        }
    };

    $('regionalCreate').onclick=async()=>{
        if(!regionalState.enabled||active()||regionalSurveyPending)return;
        try{validateIntervals();}
        catch(error){report('regionalIntervalStatus',error.message);showPanel(3,true);return;}
        $('regionalCreate').disabled=true;
        clearQc();
        report('regionalSyntheticQc','Checking every survey bin…');
        try{await generate();}
        finally{resultState();}
    };

    document.addEventListener('seismodel-generated',()=>{
        const wasHidden=!$('regionalEmpty').hidden;
        resultState();
        if (regionalWorkspaceActive) {
            const qc=D?.c.regional?.qc;
            if (studioPerf.modelTask?.state==='Complete' && qc) {
                showQc(D.c,D.c.domain==='Time'
                    ?' / Time window '+((D.c.ns-1)*D.c.dt/1000).toFixed(3)+' s':'');
            } else {
                report('regionalSyntheticQc',studioPerf.modelTask?.state==='Superseded'?'':$('status').textContent);
            }
        }
        if(wasHidden&&D)requestAnimationFrame(()=>{draw();model();});
    });

    function properties(title, values, update) {
        const group = document.createElement('fieldset');
        const legend = document.createElement('legend');
        legend.textContent = title;
        const grid = document.createElement('div');
        grid.className = 'regional-properties';
        const inputs = ['Vp (m/s)','Vs (m/s)','Density (g/cm³)'].map((label,i) => {
            const wrapper = document.createElement('label');
            wrapper.textContent = label;
            const input = document.createElement('input');
            input.type = 'number';
            input.step = 'any';
            input.value = values[i];
            wrapper.append(input);
            grid.append(wrapper);
            input.addEventListener('change', () => {
                try {
                    values=regionalInterval(inputs.map((el,index)=>el.value===''?values[index]:el.valueAsNumber));
                    update(values);
                    inputs.forEach((el,index)=>{el.value=values[index];});
                    report('regionalIntervalStatus','Interval properties applied.');
                    if (regionalState.enabled) changed();
                } catch (error) {
                    inputs.forEach((el,index)=>{el.value=values[index];});
                    report('regionalIntervalStatus',error.message+' The previous interval is still active.');
                }
            });
            return input;
        });
        group.append(legend,grid);
        return group;
    }

    function modify(index, operation) {
        const items = regionalState.horizons.slice();
        if (operation === 'remove') items.splice(index,1);
        else if (operation === 'toggle') items[index] = {...items[index],included:!items[index].included};
        else [items[index],items[operation]] = [items[operation],items[index]];
        regionalState = {...regionalState,horizons:items};
        if (regionalState.enabled) changed();
        refresh();
    }

    function publishedControls(id, enabled, horizons) {
        const available=Object.hasOwn(globSedRegions,id);
        const added=horizons.find(h=>h.regionId===id&&h.name===regionalPublishedName);
        const useMean=val('regionalPublishedMode')==='mean';
        const alreadyGrid=added?.included&&added.source.kind!=='analogue'&&!useMean;
        const select=$('regionalPublishedMode');
        select.disabled=!enabled||!available||addingPublished;
        $('regionalAddPublished').disabled=select.disabled||alreadyGrid;
        report('regionalAddPublished',alreadyGrid?'Published grid is active':useMean
            ?(added?.source.kind==='analogue'?'Recalculate survey mean':'Use survey mean')
            :(added?'Use published grid':'Add published grid'));
        report('regionalPublishedStatus',available
            ?(added?.source.kind==='analogue'?'Current horizon uses the last calculated survey mean. '
                :added?'Current horizon uses the published grid. ':'')
                +'The grid varies by location. The survey mean uses one thickness below the local seabed.'
            :'No GlobSed subset is bundled for this region. Import a local grid to add a horizon.');
    }

    function refresh() {
        const {enabled,survey,horizons,top} = regionalState;
        $('regionalProvenance').disabled = !enabled;
        const id=catalogueRegion(), region=regionalGet(id);
        report('regionalMode',region.name+' horizons / '+(enabled?'assigned Vp, Vs and density':'apply a geographic survey to use this catalogue.'));
        const dutch=enabled&&id===regionalDefaultId;
        $('regionalDgmControls').hidden=!dutch;
        $('regionalAddDgm').disabled=!dutch||addingPublished;
        publishedControls(id,enabled,horizons);
        if(survey){
            const source=regionalSource(survey.regionId);
            report('regionalSeabedRegion',regionalGet(survey.regionId).name+' / '+source.title+' / '+source.datum+' datum');
        }
        const active=enabled?'Active / '+regionalGet(survey.regionId).name+' / WGS 84 / UTM '+survey.zone+(survey.south?'S':'N')
            +' / '+regionalCrs(survey.zone,survey.south)+' / '+regionalSource(survey.regionId).datum+' datum. Seismic output is synthetic.'
            :'Synthetic model active.';
        report('regionalSurveyStatus',active+(enabled&&survey.regionId!==regionSelect.value?' Apply the new survey to switch regions.':''));
        const list=$('regionalHorizonList'), intervals=$('regionalIntervals');
        list.replaceChildren();
        intervals.replaceChildren(properties('Below seabed',top,value=>{regionalState={...regionalState,top:value};}));
        const indexes = horizons.map((h,i)=>h.regionId===id?i:-1).filter(i=>i>=0);
        indexes.forEach((i,position) => {
            const h=horizons[i];
            const entry = document.createElement('details'), summary = document.createElement('summary'), meta = document.createElement('p');
            summary.textContent = h.name + (h.source.kind==='analogue'?' (survey mean)':'') + (h.included ? '' : ' (excluded)');
            meta.className = 'note';
            meta.textContent = [h.source.kind+' / '+h.crs+' / '+h.reference+' / '+h.unit,h.source.provider,h.source.reference,
                h.source.license,h.source.processing].join(' / ');
            const controls = document.createElement('div');
            controls.className = 'regional-actions';
            for (const [label,op,disabled] of [[h.included?'Exclude':'Include','toggle',false],['Move up',indexes[position-1],position===0],
                ['Move down',indexes[position+1],position===indexes.length-1],['Remove','remove',false]]) {
                const button = document.createElement('button');
                button.type = 'button';
                button.textContent = label;
                button.disabled = disabled;
                button.onclick = ()=>modify(i,op);
                controls.append(button);
            }
            if(h.included)intervals.append(properties('Below '+h.name,h.below,below=>{
                regionalState={...regionalState,horizons:regionalState.horizons.map((item,j)=>j===i?{...item,below}:item)};
            }));
            entry.append(summary,meta,controls);
            list.append(entry);
        });
        if(regionalWorkspaceActive&&currentStep===0)drawMap();
        regionalAtlas.refresh();
        resultState();
    }

    $('regionalOpenDgm').onclick=()=>{
        const example=regionalLineSelection([4.015,53.025,4.105,52.975],regionalDefaultId);
        regionSelect.value=regionalDefaultId;
        $('dim').value='2D';
        setSurveyFields(example.bounds,example);
        describeRegion();
        applySurvey();
    };

    function publishedPlacement(c, catalogue, horizon) {
        const x=Math.floor((c.nx-1)/2), y=Math.floor((c.ny-1)/2);
        const {mx,my}=geom(c,x,y,0);
        const xy=regionalLonLat(mx,my,c.regional.zone,c.regional.south);
        const value=regionalSample(horizon.grid,...xy);
        if(!Number.isFinite(value))throw Error('This horizon has no coverage at the survey midpoint.');
        const existing=catalogue.filter(h=>h.regionId===c.regional.regionId&&h.included);
        c.regional.horizons=existing;
        const midpoint=regionalColumn(c,x,y);
        const z=horizon.reference==='below-seabed'?midpoint.water+value:value;
        const next=existing[midpoint.bounds.findIndex(depth=>depth>z)];
        catalogue.splice(next?catalogue.indexOf(next):catalogue.length,0,horizon);
        c.regional.horizons=catalogue.filter(h=>h.regionId===c.regional.regionId&&h.included);
    }

    async function insertPublished(load, replaceName) {
        if(addingPublished||regionalSurveyPending||!regionalState.enabled)return;
        const before=regionalState, regionId=before.survey.regionId;
        const revision=liveRevision;
        const current=()=>regionalWorkspaceActive&&regionalState===before&&!regionalSurveyPending&&revision===liveRevision;
        addingPublished=true;
        refresh();
        report('regionalCatalogueStatus','Checking horizon coverage and order…');
        try{
            const previous=replaceName&&before.horizons.find(h=>h.regionId===regionId&&h.name===replaceName);
            if(!previous&&before.horizons.length>=12)throw Error('The catalogue holds up to 12 horizons.');
            const c=config(true);
            validate({...c,ns:c.domain==='Depth'?1:c.ns});
            const result=await load(c,current);
            if(!result||!current())return;
            const {horizon,mean,covered,bins}=result;
            if(!previous&&before.horizons.some(h=>h.regionId===regionId&&h.name===horizon.name)){
                throw Error('This horizon is already in the catalogue.');
            }
            if(previous)horizon.below=previous.below;
            const horizons=before.horizons.filter(h=>h!==previous);
            publishedPlacement(c,horizons,horizon);
            const maxDepth=await regionalScan(c,current,()=>{});
            if(maxDepth===null||!current())return;
            regionalState={...before,horizons};
            changed();
            report('regionalCatalogueStatus',mean===undefined
                ?horizon.name+' applied. Every survey bin passed the coverage and horizon order checks.'
                :'Applied '+mean.toFixed(1)+' m of sediment below the seabed, averaged from '+covered.toLocaleString()
                    +' of '+bins.toLocaleString()+' survey bins with valid GlobSed data.');
        }catch(error){
            if(current())report('regionalCatalogueStatus',error.message);
        }finally{
            addingPublished=false;
            refresh();
        }
    }

    $('regionalAddDgm').onclick=()=>{
        if(catalogueRegion()!==regionalDefaultId)return;
        const code=val('regionalDgmSurface'), offset=$('regionalDgmOffset').valueAsNumber;
        return insertPublished(async()=>({horizon:await regionalDgmHorizon(code,offset)}));
    };

    $('regionalPublishedMode').onchange=()=>publishedControls(catalogueRegion(),regionalState.enabled,regionalState.horizons);
    $('regionalAddPublished').onclick=()=>{
        const mean=val('regionalPublishedMode')==='mean';
        return insertPublished(async(c,current)=>{
            const published=await regionalPublishedHorizon(c.regional.regionId);
            if(!current())return null;
            return mean?regionalMeanHorizon(c,published,current):{horizon:published};
        },regionalPublishedName);
    };

    $('regionalImport').onchange = async ev => {
        const file = ev.target.files[0];
        if (!file || importing) return;
        const regionId=catalogueRegion();
        importing = true;
        ev.target.disabled = true;
        try {
            if (file.size > 4*1048576) throw Error('Horizon files are limited to 4 MiB.');
            studioCheckAllocation(file.size*8,'Horizon import');
            const input = JSON.parse(await file.text());
            if(!regionalState.enabled || regionalState.survey.regionId!==regionId) throw Error('The active survey changed.');
            if (input?.normalized !== undefined) throw Error('Standalone horizon files must contain values in the declared unit.');
            const horizon = {...regionalHorizon(input),regionId};
            const datum=regionalSource(regionId).datum;
            if(horizon.reference!=='below-seabed'&&!horizon.reference.startsWith(datum+'-')) {
                throw Error('Use '+datum+' or below-seabed depths for this region.');
            }
            if (regionalState.horizons.length >= 12) throw Error('The catalogue holds up to 12 horizons.');
            if (regionalState.horizons.some(h=>h.regionId===regionId&&h.name===horizon.name)) throw Error('A horizon with that name is already in the catalogue.');
            regionalState = {...regionalState,horizons:[...regionalState.horizons,horizon]};
            if (regionalState.enabled) changed();
            refresh();
            report('regionalCatalogueStatus',horizon.name+' imported. Generate to validate survey coverage and stratigraphic order.');
        } catch (error) {
            report('regionalCatalogueStatus','Import failed. '+error.message);
        } finally {
            importing = false;
            ev.target.disabled = false;
            ev.target.value = '';
        }
    };

    $('regionalExample').onclick = () => {
        const id=catalogueRegion(), survey=regionalState.survey?.regionId===id?regionalState.survey.bounds:regionalGet(id).survey;
        const [w,s,e,n]=survey;
        const example = {name:'Synthetic example horizon',crs:'EPSG:4326',reference:'below-seabed',unit:'m',
            source:{kind:'synthetic',provider:'SeisModel Studio',reference:'Generated example grid',license:'CC0-1.0',
                processing:'Four manually assigned example depths for the regional survey.'},
            grid:{x0:w-.02,y0:s-.02,dx:e-w+.04,dy:n-s+.04,nx:2,ny:2,values:[250,310,280,350]},below:[2800,1500,2.25]};
        download('synthetic_horizon_example.json',[JSON.stringify(example,null,2)],'application/json');
    };

    $('regionalProvenance').onclick = () => {
        try {
            const c = D && !liveDirty ? D.c : config(true);
            if (!c.regional) throw Error('Apply a regional survey first.');
            download('regional_model_provenance.json',[JSON.stringify(regionalManifest(c),null,2)],'application/json');
        } catch (error) {
            report('regionalCatalogueStatus',error.message);
        }
    };

    document.addEventListener('seismodel-workflow-project', ev => {
        clearQc();
        regionSelect.value=regionalState.survey?.regionId??starterRegion;
        setSurveyFields(regionalState.survey?.bounds??selectedRegion().survey,regionalState.survey);
        $('regionalPublishedMode').value=regionalState.horizons.some(h=>h.regionId===catalogueRegion()
            &&h.name===regionalPublishedName&&h.source.kind==='analogue')?'mean':'grid';
        const seabed=regionalSeabed(regionalState.seabed);
        $('regionalSeabedMode').value=seabed.mode;
        if(seabed.mode==='constant')$('regionalSeabedDepth').value=seabed.depth;
        $('regionalSeabedMode').onchange();
        setWorkflow(regionalState.enabled,true,ev.detail.previousValues);
        describeRegion();
        refresh();
    });
    regionSelect.value=starterRegion;
    setSurveyFields(selectedRegion().survey);
    describeRegion();
    refresh();
})();

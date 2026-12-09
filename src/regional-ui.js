(() => {
    const map = $('regionalMap');
    const fields = ['regionalWest','regionalSouth','regionalEast','regionalNorth'];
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
    const selectedRegion = () => regionalGet(regionSelect.value);
    const catalogueRegion = () => regionalState.enabled ? regionalState.survey.regionId : regionSelect.value;
    const report = (id, message) => { $(id).textContent = message; };
    let drag = null, image = null, applying = false, importing = false, addingPublished = false;

    const stages=['regionalSurvey','regionalSeabed','regionalCatalogue','regionalIntervalStage','regionalSyntheticStage'];
    const controls = ['dim','dx','dy','lx','ly','az','x0','y0','domain','dz','ns','dt','wave','freq',
        'f1','f2','f3','f4','sweepLow','sweepHigh','sweepDuration'];
    const moves=[
        ...['dim','dx','dy'].map(id=>[$(id).parentElement,$('regionalGeometryControls')]),
        [$('step2'),$('regionalSamplingMount')],[$('step4'),$('regionalExportMount')],[$('save'),$('regionalProjectActions')]
    ].map(([element,mount])=>{
        const marker=document.createComment('Inspired workflow position');
        element.before(marker);
        return {element,mount,marker};
    });
    const tabs=[...$('regionalSteps').querySelectorAll('button')];
    const active=()=>busy||largeProcessing||labJobActive||traceExportBusy;
    let currentStep=0, unlocked=0, pendingSurvey=null, inspiredControls=null, regionalControls=null;
    let inspiredLive=$('liveUpdate').checked, resumeRegional=false;
    const snapshot=()=>controls.map(id=>[id,$(id).value]);
    const restore=values=>{for(const [id,value] of values??[])$(id).value=value;};

    function showStep(index, advance=false, focus=false) {
        if(advance)unlocked=Math.max(unlocked,index);
        if(index>unlocked)return;
        currentStep=index;
        stages.forEach((id,i)=>{$(id).hidden=i!==index;tabs[i].disabled=i>unlocked;
            if(i===index)tabs[i].setAttribute('aria-current','step');else tabs[i].removeAttribute('aria-current');
        });
        $('parameterScroll').scrollTop=0;
        if(index===0)showMap();
        if(index===4){updateWave();summarize();}
        if(focus){const heading=$(stages[index]).querySelector('h3');heading.tabIndex=-1;heading.focus();}
    }

    function summarize() {
        try{
            const c=config(true),count=c.regional.horizons.length;
            report('regionalSyntheticSummary',regionalGet(c.regional.regionId).name+' · '+c.dim+' · '
                +c.nx.toLocaleString()+' × '+c.ny.toLocaleString()+' bins · '+count+' '+(count===1?'horizon':'horizons')
                +' · '+c.regional.source.title);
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
                ?'Complete the modeling steps and select Create synthetics to populate this viewer.'
                :'Choose a preset and regenerate the model to populate this viewer.';
        }
        $('regionalCreate').disabled=busy||!regionalState.enabled;
    }

    function setWorkflow(regional, loading=false, previousValues=null) {
        if(!loading&&active()){$('status').textContent='Finish active operations before switching modeling tools.';return;}
        if(regional===regionalWorkspaceActive&&!loading)return;
        if(regional){
            if(!regionalWorkspaceActive){
                inspiredControls=previousValues?.filter(([id])=>controls.includes(id))??snapshot();
                inspiredLive=$('liveUpdate').checked;
                if(!loading)restore(regionalControls);
                for(const {element,mount} of moves){mount.append(element);element.hidden=false;}
            }
            if(!loading)regionalState={...regionalState,enabled:resumeRegional};
            $('liveUpdate').checked=false;
            if(loading||regionalState.enabled){
                pendingSurvey=regionalState.survey;
                unlocked=regionalState.enabled?4:0;
            }
        }else{
            if(regionalWorkspaceActive){
                if(!loading){
                    regionalControls=snapshot();
                    resumeRegional=regionalState.enabled;
                    restore(inspiredControls);
                }else{
                    regionalControls=null;
                    resumeRegional=false;
                    pendingSurvey=null;
                    unlocked=0;
                }
                for(const {element,marker} of moves){
                    marker.after(element);
                    if(element.id==='step2'||element.id==='step4'){
                        element.hidden=document.querySelector('[data-step="'+element.id.slice(4)+'"]').getAttribute('aria-selected')!=='true';
                    }
                }
                $('liveUpdate').checked=inspiredLive;
            }
            regionalState={...regionalState,enabled:false};
        }
        regionalWorkspaceActive=regional;
        document.body.dataset.modelingWorkflow=regional?'regional':'inspired';
        $('regionalWorkspace').hidden=!regional;
        $('chooseRegional').setAttribute('aria-pressed',String(regional));
        $('chooseInspired').setAttribute('aria-pressed',String(!regional));
        if(!loading)D=null;
        dimensionUI();
        updateDomain();
        if(regional)showStep(loading&&regionalState.enabled?3:Math.min(currentStep,unlocked));
        else updateWave();
        refresh();
        resultState();
        if(!loading)changed();
    }

    $('chooseRegional').onclick=()=>setWorkflow(true);
    $('chooseInspired').onclick=()=>{
        setWorkflow(false);
        if(!regionalWorkspaceActive)document.querySelector('[data-step="1"]').click();
    };
    $('workflowLoad').onclick=()=>$('file').click();
    tabs.forEach((tab,i)=>{tab.onclick=()=>showStep(i,false,true);});
    $('regionalSeabedMode').onchange=()=>{
        $('regionalSeabedDepthField').hidden=val('regionalSeabedMode')!=='constant';
    };

    function currentBounds() {
        return fields.map(id => $(id).valueAsNumber);
    }

    function setBounds(bounds) {
        fields.forEach((id, i) => { $(id).value = bounds[i]; });
    }

    function coordinates(x,y) {
        const [west,south,east,north] = selectedRegion().extent;
        return [(x-west)/(east-west)*600, (north-y)/(north-south)*500];
    }

    function geographic(ev) {
        const [west,south,east,north] = selectedRegion().extent;
        const r = map.getBoundingClientRect();
        const f = t => Math.max(.001, Math.min(.999,t));
        return [west+(east-west)*f((ev.clientX-r.left)/r.width), north-(north-south)*f((ev.clientY-r.top)/r.height)];
    }

    function drawMap() {
        const id = regionSelect.value, g = regionalBathymetryCache.get(id);
        if (!g) {
            map.getContext('2d').clearRect(0,0,600,500);
            return;
        }
        const [west,south,east,north] = selectedRegion().extent;
        const {ctx,w,h} = studioFixedPlot(map,600,500);
        ctx.imageSmoothingQuality='high';
        if (image?.id !== id) {
            const raster = document.createElement('canvas');
            raster.width = g.nx;
            raster.height = g.ny;
            const rc = raster.getContext('2d'), pixels = rc.createImageData(g.nx,g.ny);
            const depthScale = id === regionalDefaultId ? 95 : 4800;
            for (let j=0;j<g.ny;j++) for (let i=0;i<g.nx;i++) {
                const value=g.values[(g.ny-1-j)*g.nx+i], p=(j*g.nx+i)*4;
                const f=Math.sqrt(Math.min(1,Math.max(0,-value/depthScale)));
                const rgb=!Number.isFinite(value)?[132,142,149]
                    : value>=0?[213,220,198]:[38-24*f,146-94*f,151-43*f];
                pixels.data.set([...rgb,255],p);
            }
            rc.putImageData(pixels,0,0);
            image={id,raster};
        }
        ctx.drawImage(image.raster,0,0,w,h);
        ctx.font = '15px system-ui';
        ctx.textBaseline = 'top';
        ctx.lineWidth = 1;
        ctx.strokeStyle = '#fff6';
        ctx.fillStyle = 'white';
        for (let x=Math.floor(west)+1;x<east;x++) {
            const [p]=coordinates(x,north);
            ctx.beginPath();ctx.moveTo(p,0);ctx.lineTo(p,h);ctx.stroke();
            ctx.fillText(Math.abs(x)+'°'+(x<0?'W':'E'),p+4,4);
        }
        for (let y=Math.floor(south)+1;y<north;y++) {
            const [,p]=coordinates(west,y);
            ctx.beginPath();ctx.moveTo(0,p);ctx.lineTo(w,p);ctx.stroke();
            ctx.fillText(Math.abs(y)+'°'+(y<0?'S':'N'),4,p+4);
        }
        const [westBound,southBound,eastBound,northBound] = currentBounds();
        if ([westBound,southBound,eastBound,northBound].every(Number.isFinite)) {
            const [x,y] = coordinates(westBound,northBound), [xx,yy] = coordinates(eastBound,southBound);
            ctx.strokeStyle = '#ffd458';
            ctx.lineWidth = 3;
            if (val('dim') === '2D') {
                ctx.beginPath(); ctx.moveTo(x,(y+yy)/2); ctx.lineTo(xx,(y+yy)/2); ctx.stroke();
            } else ctx.strokeRect(x,y,xx-x,yy-y);
        }
    }

    studioWatchPlots(['regionalMap'],()=>{if(regionalBathymetryCache.has(regionSelect.value))drawMap();});

    async function showMap() {
        const id = regionSelect.value;
        try {
            await regionalLoadBathymetry(id);
            if (id === regionSelect.value) drawMap();
        } catch (error) {
            if (id === regionSelect.value) report('regionalSurveyStatus',error.message);
        }
    }

    function describeRegion() {
        const id=regionSelect.value, source=regionalSource(id), region=selectedRegion();
        map.setAttribute('aria-label',region.name+' bathymetry map. Numeric survey bounds are available below.');
        map.width=id===regionalDefaultId?600:480;
        map.height=id===regionalDefaultId?500:480;
        report('regionalSurveySummary','Select a region · '+region.name);
        report('regionalDepthLegend','Water depth below '+source.datum+' ·');
        $('regionalDataSource').href=source.url;
        report('regionalDataSource',id===regionalDefaultId?'EMODnet DTM 2024':'NOAA ETOPO 2022');
        $('regionalDataLicense').href=source.licenseUrl;
        report('regionalDataLicense',source.license);
        if (regionalWorkspaceActive&&currentStep===0) showMap();
    }

    regionSelect.addEventListener('change',()=>{
        setBounds(selectedRegion().survey);
        drag=null;
        describeRegion();
        refresh();
    });
    for (const id of [...fields,'dim']) $(id).addEventListener('input',drawMap);
    map.addEventListener('pointerdown', ev => {
        if (!regionalBathymetryCache.has(regionSelect.value) || ev.button !== 0) return;
        drag = geographic(ev);
        map.setPointerCapture(ev.pointerId);
    });
    map.addEventListener('pointermove', ev => {
        if (!drag) return;
        const [x,y] = geographic(ev);
        setBounds([Math.min(x,drag[0]),Math.min(y,drag[1]),Math.max(x,drag[0]),Math.max(y,drag[1])].map(v=>Number(v.toFixed(4))));
        drawMap();
    });
    map.addEventListener('lostpointercapture', () => { drag = null; });

    function changed() {
        requestLive();
        studioEstimateSurvey();
    }

    $('regionalApply').onclick=()=>{
        try{
            if(active())throw Error('Finish active operations before selecting a survey.');
            pendingSurvey=regionalSelection(currentBounds(),regionSelect.value);
            regionalState={...regionalState,enabled:false};
            resumeRegional=false;
            unlocked=1;
            changed();
            report('regionalSeabedRegion',selectedRegion().name+' · '+regionalSource(pendingSurvey.regionId).title
                +' · '+regionalSource(pendingSurvey.regionId).datum+' datum');
            report('regionalSeabedStatus','');
            showStep(1,true,true);
            refresh();
        }catch(error){report('regionalSurveyStatus',error.message);}
    };

    $('regionalInsertSeabed').onclick=async()=>{
        if(applying||!pendingSurvey)return;
        applying=true;
        const button=$('regionalInsertSeabed');
        button.disabled=true;
        try {
            if(active())throw Error('Finish active operations before inserting the seabed.');
            if(researchGrid)throw Error('Clear the imported Vp grid in Inspired models before using a regional survey.');
            const survey=pendingSurvey,[w,s,e,n]=survey.bounds;
            const seabed=regionalSeabed({mode:val('regionalSeabedMode'),depth:num('regionalSeabedDepth')});
            const bathymetry = await regionalLoadBathymetry(survey.regionId);
            if (!regionalWorkspaceActive || pendingSurvey!==survey || busy || largeProcessing || labJobActive || traceExportBusy || researchGrid) throw Error('The current workspace is busy or has an imported Vp grid.');
            const is2D = val('dim') === '2D', lat = (s+n)/2, lon = (w+e)/2;
            const centreDepth = -regionalSample(bathymetry,lon,lat,true);
            if (!(centreDepth>0)) throw Error('Select a survey centred on offshore bathymetry coverage.');
            const [x0] = regionalUtm(w,lat,survey.zone), [x1] = regionalUtm(e,lat,survey.zone);
            const [,y0] = regionalUtm(lon,is2D ? lat : n,survey.zone), [,y1] = regionalUtm(lon,s,survey.zone);
            const lx = Math.round(x1-x0), ly = Math.round(y0-y1);
            if (lx < num('dx') || (!is2D && ly < num('dy'))) throw Error('Increase survey extent or reduce bin size.');
            const footprint = [[x0,y0],[x1,y0],...(is2D?[]:[[x0,y1],[x1,y1]])];
            const depths = footprint.map(([x,y])=>-regionalSample(bathymetry,...regionalLonLat(x,y,survey.zone,survey.south),true));
            if (depths.some(depth=>!(depth>0))) throw Error('The survey corners must have offshore bathymetry coverage.');
            const dt=num('dt');
            const requiredSamples=dt>0?Math.ceil((2000*(seabed.mode==='constant'?seabed.depth:Math.max(centreDepth,...depths))/1500+350)/dt)+1:0;
            const extended=val('domain')==='Time'&&requiredSamples>num('ns')&&requiredSamples<=65535;
            if(extended)$('ns').value=requiredSamples;
            for (const [id,value] of Object.entries({x0: x0.toFixed(3),y0:y0.toFixed(3),az:90,lx,ly:is2D ? num('ly') : ly})) {
                $(id).value = value;
            }
            regionalState = {...regionalState, enabled:true, survey, bathymetry, seabed};
            resumeRegional=true;
            unlocked=2;
            dimensionUI();
            changed();
            showStep(2,true,true);
            refresh();
            report('regionalCatalogueStatus',seabed.mode==='constant'?'Assigned seabed inserted.':'Published seabed inserted.');
        }catch(error){report('regionalSeabedStatus',error.message);}
        finally{applying=false;button.disabled=false;}
    };

    $('regionalConfirmHorizons').onclick=()=>{
        if(!regionalState.enabled)return;
        showStep(3,true,true);
    };

    $('regionalConfirmIntervals').onclick=()=>{
        try{validateIntervals();showStep(4,true,true);}
        catch(error){report('regionalIntervalStatus',error.message);}
    };

    $('regionalCreate').onclick=async()=>{
        if(!regionalState.enabled||active())return;
        try{validateIntervals();}
        catch(error){report('regionalIntervalStatus',error.message);showStep(3,false,true);return;}
        $('regionalCreate').disabled=true;
        try{await generate();}
        finally{resultState();}
    };

    document.addEventListener('seismodel-generated',()=>{
        const wasHidden=!$('regionalEmpty').hidden;
        resultState();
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
                    update(regionalInterval(inputs.map(el=>el.valueAsNumber)));
                    inputs.forEach(el => el.removeAttribute('aria-invalid'));
                    report('regionalIntervalStatus','Interval properties applied.');
                    if (regionalState.enabled) changed();
                } catch (error) {
                    input.setAttribute('aria-invalid','true');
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

    const dgmSelect=$('regionalDgmSelect');
    for (const [code,{name}] of Object.entries(regionalDgmHorizons)) dgmSelect.add(new Option(name,code));

    function dgmName(code) {
        return regionalDgmHorizons[code].name+' · DGM-deep v5';
    }

    function syntheticCapacity(state,regionId) {
        const local=state.horizons.filter(h=>h.regionId===regionId);
        const base=local.find(h=>h.name===regionalPublishedName&&h.source.kind==='estimated'
            &&h.reference==='below-seabed'&&h.source.reference==='https://doi.org/10.25921/xs0z-z845');
        const conflict=local.some(h=>h!==base&&(h.included||h.name===regionalPublishedName||h.name.startsWith(regionalSyntheticPrefix)));
        return {base,conflict,capacity:regionalHorizonLimit-state.horizons.length-(base?0:1)};
    }

    function refresh() {
        const {enabled,survey,horizons,top} = regionalState;
        $('regionalProvenance').disabled = !enabled;
        const id=catalogueRegion(), region=regionalGet(id);
        report('regionalMode',region.name+' horizons · '+(enabled?'assigned Vp, Vs and density':'apply a geographic survey to use this catalogue.'));
        const available=Object.hasOwn(globSedRegions,id);
        const added=horizons.some(h=>h.regionId===id&&h.name===regionalPublishedName);
        const add=$('regionalAddPublished');
        add.disabled=!enabled||!available||added||addingPublished;
        add.textContent=added?'GlobSed base of sediment added':'Add GlobSed base of sediment';
        report('regionalPublishedStatus',available
            ?'GlobSed estimates the base of sediment below the seabed. The supplied interval properties are editable modeling defaults.'
            :'GlobSed has incomplete coverage at this region’s default survey. You can import a local grid.');
        const {base,conflict,capacity}=syntheticCapacity(regionalState,id),count=$('regionalSyntheticCount');
        $('regionalSynthetic').hidden=!available;
        count.max=Math.max(1,capacity);
        if(num('regionalSyntheticCount')>Number(count.max))count.value=count.max;
        $('regionalAddSynthetic').disabled=!enabled||!available||addingPublished||conflict||capacity<1;
        report('regionalSyntheticStatus',conflict
            ?'Use a GlobSed-only stack. Remove existing synthetic sediment horizons or exclude other active surfaces first.'
            :'Subdivide GlobSed thickness into synthetic modeling surfaces. '+Math.max(0,capacity)
                +' slots available.'+(base?.included?'':base?' GlobSed will be enabled with the stack.':' GlobSed will be inserted with the stack.'));
        $('regionalDgm').hidden=id!==regionalDefaultId;
        const dgmNames=new Set(horizons.filter(h=>h.regionId===id).map(h=>h.name));
        for(const option of dgmSelect.options)option.disabled=dgmNames.has(dgmName(option.value));
        if(dgmSelect.selectedIndex<0||dgmSelect.selectedOptions[0].disabled){
            dgmSelect.selectedIndex=Array.from(dgmSelect.options).findIndex(option=>!option.disabled);
        }
        const dgmUnavailable=!enabled||addingPublished||horizons.length>=regionalHorizonLimit||dgmSelect.selectedIndex<0;
        $('regionalAddDgm').disabled=dgmUnavailable;
        $('regionalAddDgmStack').disabled=dgmUnavailable;
        if(pendingSurvey){
            const source=regionalSource(pendingSurvey.regionId);
            report('regionalSeabedRegion',regionalGet(pendingSurvey.regionId).name+' · '+source.title+' · '+source.datum+' datum');
        }
        const active=enabled?'Active · '+regionalGet(survey.regionId).name+' · WGS 84 / UTM '+survey.zone+(survey.south?'S':'N')
            +' · '+regionalCrs(survey.zone,survey.south)+' · '+regionalSource(survey.regionId).datum+' datum. Seismic output is synthetic.'
            :'Synthetic model active.';
        report('regionalSurveyStatus',active+(enabled&&survey.regionId!==regionSelect.value?' Apply the new survey to switch regions.':''));
        const list=$('regionalHorizonList'), intervals=$('regionalIntervals');
        list.replaceChildren();
        intervals.replaceChildren(properties('Below seabed',top,value=>{regionalState={...regionalState,top:value};}));
        const indexes = horizons.map((h,i)=>h.regionId===id?i:-1).filter(i=>i>=0);
        indexes.forEach((i,position) => {
            const h=horizons[i];
            const entry = document.createElement('details'), summary = document.createElement('summary'), meta = document.createElement('p');
            summary.textContent = h.name + (h.included ? '' : ' (excluded)');
            meta.className = 'note';
            meta.textContent = [h.source.kind+' · '+h.crs+' · '+h.reference+' · '+h.unit,h.source.provider,h.source.reference,
                h.source.license,h.source.processing].join(' · ');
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
        $('regionalConfirmHorizons').textContent=indexes.some(i=>horizons[i].included)
            ?'Continue to interval velocities':'Continue with seabed only';
        if(regionalWorkspaceActive&&currentStep===0)drawMap();
        resultState();
    }

    function horizonProbe(c,horizons) {
        const model={...c,regional:{...c.regional,horizons}};
        let maxMs=0;
        for(const x of new Set([0,Math.floor((c.nx-1)/2),c.nx-1])) {
            for(const y of new Set([0,Math.floor((c.ny-1)/2),c.ny-1])) {
                const events=regionalEvents(model,regionalColumn(model,x,y));
                maxMs=Math.max(maxMs,1000*events.at(-1)[0]);
            }
        }
        return maxMs;
    }

    function extendHorizonTime(c,maxMs) {
        const required=c.dt>0?Math.ceil((maxMs+350)/c.dt)+1:0;
        if(c.domain!=='Time'||required<=num('ns')||required>65535)return '';
        $('ns').value=required;
        return ' Time sampling extended to '+required.toLocaleString()+' samples.';
    }

    $('regionalAddSynthetic').onclick=async()=>{
        if(addingPublished||!regionalState.enabled)return;
        const before=regionalState,id=before.survey.regionId,count=num('regionalSyntheticCount');
        const {base:existing,conflict,capacity}=syntheticCapacity(before,id);
        if(conflict||!Number.isInteger(count)||count<1||count>capacity){
            report('regionalCatalogueStatus','Choose 1–'+Math.max(0,capacity)+' horizons for a GlobSed-only stack.');
            return;
        }
        addingPublished=true;
        refresh();
        try{
            const c=config(true),base={...(existing||await regionalPublishedHorizon(id)),included:true};
            const stack=regionalSyntheticStack(base,count,before.top);
            const maxMs=horizonProbe(c,[...stack,base]);
            if(regionalState!==before)throw Error('The regional catalogue or survey changed. Select the stack again.');
            const items=before.horizons.slice();
            items.splice(existing?items.indexOf(existing):items.length,existing?1:0,...stack,base);
            const extension=extendHorizonTime(c,maxMs);
            regionalState={...before,horizons:items};
            changed();
            report('regionalCatalogueStatus',count+' synthetic horizons inserted above GlobSed. Generate to check every survey bin.'+extension);
        }catch(error){
            report('regionalCatalogueStatus','Unable to insert synthetic horizons. '+error.message);
        }finally{
            addingPublished=false;
            refresh();
        }
    };

    async function addPublished(codes) {
        if(addingPublished||!regionalState.enabled)return;
        const before=regionalState;
        addingPublished=true;
        refresh();
        try {
            const c=config(true),available=regionalHorizonLimit-before.horizons.length;
            if(available<=0)throw Error('The catalogue holds up to '+regionalHorizonLimit+' horizons.');
            let items=before.horizons.slice(),maxMs=0;
            const added=[],skipped=[];
            for(const code of codes) {
                if(added.length===available)break;
                const name=code?dgmName(code):regionalPublishedName;
                if(items.some(h=>h.regionId===before.survey.regionId&&h.name===name))continue;
                const horizon=await (code?regionalDgmHorizon(code):regionalPublishedHorizon(before.survey.regionId));
                const active=items.filter(h=>h.regionId===horizon.regionId&&h.included);
                // Check coverage first, then locate an insertion that preserves the existing stack.
                let index=code?0:active.length,reason;
                try {
                    if(code)horizonProbe(c,[horizon]);
                    for(;index<=active.length;index++){
                        try {
                            maxMs=horizonProbe(c,[...active.slice(0,index),horizon,...active.slice(index)]);
                            reason=undefined;
                            break;
                        }catch(error){reason=error;}
                    }
                    if(reason)throw reason;
                }catch(error){
                    if(codes.length===1)throw error;
                    skipped.push(name+' ('+error.message+')');
                    continue;
                }
                items.splice(index===active.length?items.length:items.indexOf(active[index]),0,horizon);
                added.push(name);
            }
            if(regionalState!==before)throw Error('The regional catalogue or survey changed. Select the horizons again.');
            if(!added.length)throw Error(skipped.length?'No compatible horizons. '+skipped.join(' '):'These horizons are already in the catalogue.');
            const extension=extendHorizonTime(c,maxMs);
            regionalState={...before,horizons:items};
            changed();
            report('regionalCatalogueStatus',added.length+' published '+(added.length===1?'horizon':'horizons')+' added. Generate to check every survey bin.'
                +extension
                +(skipped.length?' Skipped: '+skipped.join(' '):''));
        }catch(error){
            report('regionalCatalogueStatus','Unable to add published horizons. '+error.message);
        }finally{
            addingPublished=false;
            refresh();
        }
    }

    $('regionalAddPublished').onclick=()=>addPublished([null]);
    $('regionalAddDgm').onclick=()=>addPublished([dgmSelect.value]);
    $('regionalAddDgmStack').onclick=()=>addPublished(Object.keys(regionalDgmHorizons));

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
            if (regionalState.horizons.length >= regionalHorizonLimit) throw Error('The catalogue holds up to '+regionalHorizonLimit+' horizons.');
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
        regionSelect.value=regionalState.survey?.regionId??regionalDefaultId;
        setBounds(regionalState.survey?.bounds??selectedRegion().survey);
        const seabed=regionalSeabed(regionalState.seabed);
        $('regionalSeabedMode').value=seabed.mode;
        if(seabed.mode==='constant')$('regionalSeabedDepth').value=seabed.depth;
        $('regionalSeabedMode').onchange();
        setWorkflow(regionalState.enabled,true,ev.detail.previousValues);
        describeRegion();
        refresh();
    });
    describeRegion();
    refresh();
})();

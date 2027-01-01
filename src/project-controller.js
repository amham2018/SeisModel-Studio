// File import, local recovery and undo use the same validation and rollback path.
let studioProjectLoading = false;
async function studioApplyProject(source, options = {}) {
    const revision = liveRevision;
    const projects = window.studioProjects;
    let previous = null;
    const ownsLoad = !studioProjectLoading;
    if (ownsLoad) studioProjectLoading = true;
    try {
        if (!ownsLoad) throw Error('A project load is already in progress. Wait for it to finish and retry.');
        const active = () => busy || labJobActive || traceExportBusy || largeProcessing;
        if (active()) throw Error('Finish active operations before loading a project');
        if (source instanceof File) {
            options.filename=source.name;
            options.hostFile=source.hostFile;
            const packed=new Uint8Array(await source.slice(0,2).arrayBuffer());
            if (packed[0]===31 && packed[1]===139) {
                const {text,grid}=await studioProjectPack.read(source);
                source=text;
                options.grid=grid;
            } else {
                if (source.size > 45*1048576) throw Error('Project file exceeds 45 MiB');
                studioCheckAllocation(source.size*6,'Project import');
                source=await source.text();
            }
        }
        const {c,nextBodies,nextFaults} = normalizeProject(JSON.parse(source));
        const picks=window.studioInterpretation.validate(c.interpretation);
        const wells=window.studioWells.validate(c.wells);
        const sections=window.studioSections.validate(c.realSections);
        const surfaces=window.studioSurfaces?.validate(c.surfaces);
        const mapping=window.studioMapping?.validate(c.mapping);
        const notes=window.studioNotes?.validate(c.notes);
        if (c.externalGrid && c.benchmarkGrid!==undefined) throw Error('Project contains conflicting grid sources');
        const nextRegional = regionalReadProject(c.regionalProject);
        // Before 10.4.2 a regional model ignored these settings. Older projects keep the result they had.
        if (nextRegional.enabled && !c.regionalProject.rock) {
            nextFaults.length = 0;
            c.geoHetero = c.geoCyclic = c.geoCompact = c.geoPressure = 0;
        }
        const nextGrid = c.externalGrid ? await projects.relink(c.externalGrid,options.grid) :
            c.benchmarkGrid === undefined ? null : await readBenchmarkGrid(c.benchmarkGrid);
        if (nextGrid && (nextRegional.enabled || c.dim !== (nextGrid.ny === 1 ? '2D' : '3D') ||
            (nextGrid.dx!==undefined && c.dx !== nextGrid.dx) || c.nx !== nextGrid.nx || c.ny !== nextGrid.ny ||
            Math.floor(c.lx/c.dx+1e-9)+1 !== nextGrid.nx ||
            (nextGrid.ny > 1 && ((nextGrid.dy!==undefined && c.dy !== nextGrid.dy) || Math.floor(c.ly/c.dy+1e-9)+1 !== nextGrid.ny)))) {
            throw Error('Project geometry does not match its grid');
        }
        validate(c);
        effectsConfig(c);
        waveValidate({...c,importGrid:nextGrid,regional:nextRegional.enabled,customBodies:nextBodies});
        if (nextRegional.enabled) nextRegional.bathymetry = await regionalLoadBathymetry(nextRegional.survey.regionId);
        if (active()) throw Error('Finish active operations before loading a project');
        if (revision!==liveRevision) throw Error('The model changed while loading. Retry the project.');
        if (!options.history) projects.flush();
        previous = {values:ids.map(k=>[k,$(k).value]),override:$('overridePreset').checked,rows:[...$('layers').rows],
            bodies:researchBodies,faults:labFaults,grid:researchGrid,data:D,regional:regionalState};
        researchBodies = nextBodies;
        researchGrid = nextGrid;
        labFaults = nextFaults;
        regionalState = nextRegional;
        for (const k of ids) if (k in c) {
            // A slider keeps a setting between its steps
            const n=$(k);if(n.type==='range'&&Number.isFinite(Number(c[k]))){const u=(c[k]-n.min)/n.step;if(Math.abs(u-Math.round(u))>1e-6)n.step=Math.min(n.step,Math.abs(c[k])<1?.01:.1)}
            n.value = c[k];
        }
        $('overridePreset').checked = !!earthPresets[c.structure] && !!c.overridePreset;
        if (!earthPresets[c.structure] || overriding()) {
            $('layers').replaceChildren();
            c.layers.forEach(row);
        }
        presetInfo();
        D = null;
        updateDomain();
        dimensionUI();
        updateWave();
        model();
        document.dispatchEvent(new CustomEvent('seismodel-workflow-project',{detail:{previousValues:previous.values}}));
        document.dispatchEvent(new Event('change'));
        $('status').textContent = regionalWorkspaceActive ? ($('liveUpdate').checked?'Regional project loaded. Automatic generation queued.':'Regional project loaded. Create synthetics to apply.')
            : $('liveUpdate').checked ? 'Project loaded. Automatic generation queued.' : 'Project loaded. Generate to apply.';
        window.studioInterpretation.restore(picks, !!options.history);
        window.studioWells.restore(wells);
        window.studioSections.restore(sections);
        if (surfaces) window.studioSurfaces?.restore(surfaces);
        if (mapping) window.studioMapping?.restore(mapping);
        if (notes) window.studioNotes?.restore(notes);
        window.studioViews?.restore(c.bookmarks);
        window.studioLabSources.restoreRecipe(c.processing);
        projects.loaded(c,options);
        document.dispatchEvent(new CustomEvent('seismodel-project-load',{detail:{ok:true,history:!!options.history}}));
        return true;
    } catch (error) {
        if (previous) {
            researchBodies = previous.bodies;
            labFaults = previous.faults;
            researchGrid = previous.grid;
            regionalState = previous.regional;
            D = previous.data;
            for (const [k,v] of previous.values) $(k).value = v;
            $('overridePreset').checked = previous.override;
            $('layers').replaceChildren(...previous.rows);
            try {
                presetInfo();
                updateDomain();
                dimensionUI();
                updateWave();
                if (D) draw();
                model();
            } catch {}
        }
        $('status').textContent = 'Project load error: '+error.message;
        document.dispatchEvent(new CustomEvent('seismodel-project-load',{detail:{ok:false,error:error.message}}));
        return false;
    } finally {
        if (ownsLoad) studioProjectLoading = false;
    }
}
$('file').onchange = async () => {
    const file=$('file').files[0];
    if (!file) return;
    try { await studioApplyProject(file); }
    finally { $('file').value=''; }
};

$('file').onchange = async () => {
    let previous = null;
    try {
        const active = () => busy || labJobActive || traceExportBusy || largeProcessing;
        if (active()) throw Error('Finish active operations before loading a project');
        const file = $('file').files[0];
        if (!file) return;
        if (file.size > 45*1048576) throw Error('Project file exceeds 45 MiB');
        studioCheckAllocation(file.size*6,'Project import');
        const {c,nextBodies,nextFaults} = normalizeProject(JSON.parse(await file.text()));
        const nextRegional = regionalReadProject(c.regionalProject);
        const nextGrid = c.benchmarkGrid === undefined ? null : await readBenchmarkGrid(c.benchmarkGrid);
        if (nextGrid && (nextRegional.enabled || c.dim !== (nextGrid.ny === 1 ? '2D' : '3D') ||
            c.dx !== nextGrid.dx || c.nx !== nextGrid.nx || c.ny !== nextGrid.ny ||
            Math.floor(c.lx/c.dx+1e-9)+1 !== nextGrid.nx ||
            (nextGrid.ny > 1 && (c.dy !== nextGrid.dy || Math.floor(c.ly/c.dy+1e-9)+1 !== nextGrid.ny)))) {
            throw Error('Project geometry does not match its benchmark grid');
        }
        validate(c);
        effectsConfig(c);
        waveValidate(c);
        if (nextRegional.enabled) nextRegional.bathymetry = await regionalLoadBathymetry(nextRegional.survey.regionId);
        if (active()) throw Error('Finish active operations before loading a project');
        previous = {values:ids.map(k=>[k,$(k).value]),override:$('overridePreset').checked,rows:[...$('layers').rows],
            bodies:researchBodies,faults:labFaults,grid:researchGrid,data:D,regional:regionalState};
        researchBodies = nextBodies;
        researchGrid = nextGrid;
        labFaults = nextFaults;
        regionalState = nextRegional;
        for (const k of ids) if (k in c) $(k).value = c[k];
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
        document.dispatchEvent(new CustomEvent('seismodel-project-load',{detail:{ok:true}}));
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
    } finally {
        $('file').value = '';
    }
};

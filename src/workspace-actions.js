(() => {
    const picker = $('advancedToolsPicker');
    $('modelingWorkflow').append(picker);
    // All paths use the same 24-unit grid and inherit the control foreground.
    const paths={
        grid:'M3 3h18v18H3z M9 3v18M15 3v18M3 9h18M3 15h18',
        layers:'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5M2 17l10 5 10-5',
        wave:'M1 12h4c3 0 2-9 5-9s1 18 5 18c3 0 2-9 5-9h3',
        sliders:'M3 6h4m4 0h10M3 12h11m4 0h3M3 18h6m4 0h8M7 4h4v4H7zM14 10h4v4h-4zM9 16h4v4H9z',
        export:'M12 2v13m-5-5 5 5 5-5M3 15v6h18v-6',
        screen:'M2 3h20v14H2zM12 17v4M7 21h10M5 10h3l2-4 4 8 2-4h3',
        tools:'M14 6l4 4 4-4a6 6 0 0 1-8 8l-7 7a3 3 0 0 1-4-4l7-7a6 6 0 0 1 8-8z',
        play:'M6 3l14 9-14 9z',stop:'M5 5h14v14H5z',
        search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
        folder:'M3 19V5h7l3 3h8v3M3 19l3-8h16l-3 8z',
        focus:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
        fit:'M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6',
        plus:'M5 12h14M12 5v14',minus:'M5 12h14',
        zoom:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6M7 10h6M10 7v6',
        events:'M5 3v18M5 4h14l-4 5 4 5H5',
        velocity:'M3 18a10 10 0 1 1 18 0M12 14l5-6M11 14a1 1 0 1 0 2 0 1 1 0 1 0-2 0',
        bars:'M4 19V9h3v10zM11 19V4h3v15zM18 19v-6h3v6z',
        chevron:'M6 9l6 6 6-6',rays:'M2 4l10 16L22 4M8 4l4 16 4-16M1 4h22'
    };
    function symbol(name){
        const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
        svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
        svg.setAttribute('class','workspace-icon');svg.dataset.icon=name;
        path.setAttribute('d',paths[name]);svg.append(path);return svg;
    }
    function decorate(el,name){
        if(el&&!el.querySelector('.workspace-icon'))el.prepend(symbol(name));
    }
    const icons={
        '#workspace .desktop-controls-label':'sliders','.workspace-heading h1':'screen',
        'label[for="workspaceTab"]':'tools','#run':'play','#studioCancelModel':'stop',
        '#bFind':'search','#workflowLoad':'folder','#bFocus':'focus',
        '.seismic-section h2':'wave','.model-section h2':'layers',
        '#tabStyle':'sliders','#tabVelocity':'velocity','#tabEvents':'events','#tabZoom':'zoom',
        '#rayPreview':'rays','#zoomReset':'fit','#vpReset':'fit'
    };
    for(const [selector,name] of Object.entries(icons))decorate(document.querySelector(selector),name);
    ['grid','layers','wave','sliders','export'].forEach((name,i)=>
        decorate(document.querySelector('#workspaceNavigation [data-step="'+i+'"] span'),name));
    for(const id of ['zoomIn','zoomOut','orbitZoomIn','orbitZoomOut','vpPlus','vpMinus']){
        const button=$(id),out=/Out|Minus/.test(id);
        button.textContent=out?'Zoom out':'Zoom in';
        decorate(button,out?'minus':'plus');
    }
    const summary=document.createElement('strong');
    summary.className='metric-heading';summary.textContent='Model summary';decorate(summary,'bars');
    document.querySelector('#workspace .desktop-dashboard').prepend(summary);
    function refreshToggles(){
        decorate($('bFocus'),document.documentElement.dataset.focus?'fit':'focus');
        decorate($('workspaceMenuToggle'),'chevron');
    }
    refreshToggles();
    new MutationObserver(refreshToggles).observe($('bFocus'),{childList:true});
    for(const id of ['bFocus','workspaceMenuToggle'])$(id).addEventListener('click',()=>queueMicrotask(refreshToggles));
    const jump=document.createElement('button');
    jump.id='jumpToSection';jump.type='button';jump.textContent='View results';
    decorate(jump,'screen');
    jump.addEventListener('click',()=>document.querySelector('#workspace .studio-result-tabs').scrollIntoView({block:'start'}));
    document.querySelector('#workspace .desktop-controls-label').append(jump);
    const tools=document.createElement('div');
    tools.className='plot-actions';tools.setAttribute('role','group');tools.setAttribute('aria-label','Seismic view controls');
    const method=document.createElement('span');method.className='plot-method';tools.append(method);
    const level=document.createElement('output');level.setAttribute('aria-label','Display gain');
    function action(name,label,run){
        const button=document.createElement('button');button.type='button';
        button.title=label;button.setAttribute('aria-label',label);
        button.append(symbol(name));button.addEventListener('click',run);tools.append(button);
        return button;
    }
    function gain(delta){
        const slider=$('gain');slider.value=Number(slider.value)+delta;
        for(const type of ['input','change'])slider.dispatchEvent(new Event(type,{bubbles:true}));
    }
    action('minus','Decrease display gain',()=>gain(-.1));
    tools.append(level);
    action('plus','Increase display gain',()=>gain(.1));
    action('fit','Fit seismic section',()=>$('zoomReset').click());
    const focusButton=action('focus','Toggle focus mode',()=>$('bFocus').click());
    const volumeButton=document.createElement("button");
    volumeButton.type="button";volumeButton.textContent="3D";volumeButton.id="openVolume";
    volumeButton.title="Explore 3D seismic volume";volumeButton.setAttribute("aria-label",volumeButton.title);
    tools.append(volumeButton);
    const qc=document.createElement("button");qc.type="button";qc.id="openQuality";qc.textContent="QC";qc.title="Illumination, resolution and image quality";qc.setAttribute("aria-label",qc.title);tools.append(qc);
    const rayButton=action('rays','Toggle ray paths',()=>$('rayVisible').click());
    function readout(){
        const m=D?.c.modelMethod;
        method.textContent=({ray:'PP rays',fmm:'Fast marching',eikonal:'Fast sweeping',dijkstra:'Dijkstra',convolution:'Convolution',...Object.fromEntries(Object.entries(engineNames).map(([k,v])=>[k,v+(k==='elastic'&&engineUnmigrated(k,D?.c)?' / unmigrated':engineUnmigrated(k)?' / unmigrated zero-offset':' / migrated')]))})[m]||'Seismic';
        level.value='Gain '+num('gain').toFixed(1)+'×';
        rayButton.hidden=!m||m==='convolution'||!!engineNames[m];
        rayButton.setAttribute('aria-pressed',String($('rayVisible').checked));
        focusButton.setAttribute('aria-pressed',String(!!document.documentElement.dataset.focus));
    }
    $('advancedDisplay').before(tools);
    $('gain').addEventListener('input',readout);$('rayVisible').addEventListener('change',readout);
    document.addEventListener('studio-draw',readout);readout();
    function showStates(){
        $('liveUpdateState').textContent = $('liveUpdate').checked ? 'On' : 'Off';
        $('seisVpState').textContent = $('seisVpOverlay').checked ? 'On' : 'Off';
    }
    for (const id of ['liveUpdate','seisVpOverlay']) $(id).addEventListener('change',showStates);
    showStates();
})();

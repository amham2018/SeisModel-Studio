(() => {
    const picker = $('advancedToolsPicker');
    $('modelingWorkflow').append(picker);
    const controls = [
        ['#workspaceNavigation .step-button[data-step="0"] span','▦'],
        ['#workspaceNavigation .step-button[data-step="1"] span','◇'],
        ['#workspaceNavigation .step-button[data-step="2"] span','∿'],
        ['#workspaceNavigation .step-button[data-step="3"] span','◫'],
        ['#workspaceNavigation .step-button[data-step="4"] span','⇩'],
        ['#workspace .desktop-controls-label','☷'],
        ['#workspace .workspace-heading h1','▤'],
        ['label[for="workspaceTab"]','⚙'],
        ['#run','▶'],
        ['#studioCancelModel','■'],
    ];
    for (const [selector, glyph] of controls) {
        const control = document.querySelector(selector);
        if (!control) continue;
        const icon = document.createElement('span');
        icon.className = 'workspace-icon';
        icon.setAttribute('aria-hidden','true');
        icon.textContent = glyph;
        control.prepend(icon);
    }
    function showStates(){
        $('liveUpdateState').textContent = $('liveUpdate').checked ? 'On' : 'Off';
        $('seisVpState').textContent = $('seisVpOverlay').checked ? 'On' : 'Off';
    }
    for (const id of ['liveUpdate','seisVpOverlay']) $(id).addEventListener('change',showStates);
    showStates();
})();

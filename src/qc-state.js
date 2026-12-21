// Inputs that affect the trace are separate from instantaneous display controls.
const traceFields=['qAccuracy','qCenter','qEdge','qLimit'];
let qcWorking=false;
function traceKey(){
    return [val('qAccuracy'),val('qAccuracy')==='target'?num('qCenter'):null,val('qEdge'),num('qLimit')].join('|');
}
function qcReady(){
    return !!state&&!qcWorking&&state.key===traceKey()&&D?.c===state.source&&!busy&&!liveDirty;
}
function refreshQC(){
    const ready=qcReady(),outdated=state&&!qcWorking&&!ready;
    const pending=$('qPending');
    pending.hidden=!outdated;
    pending.textContent=outdated?'Settings changed. Maps show the previous calculation. Recalculate before measuring, analyzing or exporting.':'';
    $('qCenterField').hidden=val('qAccuracy')!=='target';
    $('qCenterValue').value=val('qCenter')+'%';
    $('qStop').disabled=!qcWorking;
    $('qRun').disabled=qcWorking;
    for(const id of traceFields)$(id).disabled=qcWorking;
    for(const id of ['qBed','qMetric','qLoss','qSave','qSummaryJSON','qStudyOpen','qMeasure','qSnap','qFit','qOverlay','qAlpha']){
        $(id).disabled=!ready;
    }
    $('qCube').disabled=!ready||state.c.ny===1;
    $('psExplain').disabled=!ready||!state.target;
    $('qMaps').inert=!ready;
    $('qMaps').classList.toggle('pending',!!outdated);
    $('qMaps').setAttribute('aria-busy',String(qcWorking));
}
for(const id of traceFields)$(id).addEventListener('input',refreshQC);
function runningQC(active){
    qcWorking=active;
    refreshQC();
}

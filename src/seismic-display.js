// The rendering select retains the exact wiggle and variable-area variants.
const displayModes=[...document.querySelectorAll('input[name="seismicMode"]')];
const displayTabs=[...$('advancedDisplay').querySelectorAll('[role=tab]')];
let lastWiggleStyle='wigglePositive', previousDisplayLayout='', previousSectionStyle='interpolated';
$('toggleWiggle').onclick=()=>{
    const enabled=$('toggleWiggle').getAttribute('aria-pressed')==='true';
    reliefOrbitMessage('');
    chooseSeismicStyle(enabled?previousSectionStyle:lastWiggleStyle);
};
$('spreadTraces').onclick=()=>{
    if(!D||!viewInfo)return;
    const interval=Math.max(1,Math.round(num('traceSkip'))||1);
    const target=10*viewInfo.cols/(viewInfo.W*interval);
    $('zoomX').value=Math.max(zoom.zx,target);
    $('zoomX').dispatchEvent(new Event('input',{bubbles:true}));
};
$('wiggleBackground').addEventListener('input',draw);

function showDisplayTab(tab){
    for(const item of displayTabs){
        const selected=item===tab;
        item.setAttribute('aria-selected',String(selected));
        item.tabIndex=selected?0:-1;
        $(item.getAttribute('aria-controls')).hidden=!selected;
    }
}
for(const [i,tab] of displayTabs.entries()){
    tab.addEventListener('click',()=>showDisplayTab(tab));
    tab.addEventListener('keydown',event=>{
        const count=displayTabs.length;
        const next={ArrowLeft:(i+count-1)%count,ArrowRight:(i+1)%count,Home:0,End:count-1}[event.key];
        if(next===undefined)return;
        event.preventDefault();
        showDisplayTab(displayTabs[next]);
        displayTabs[next].focus();
    });
}

function chooseSeismicStyle(style){
    const select=$('renderStyle');
    select.value=style;
    select.dispatchEvent(new Event('input',{bubbles:true}));
    select.dispatchEvent(new Event('change',{bubbles:true}));
}
for(const radio of displayModes){
    radio.addEventListener('change',()=>{
        reliefOrbitMessage('');
        chooseSeismicStyle(radio.value==='wiggle'?lastWiggleStyle:radio.value);
    });
}
$('velocityFlatView').addEventListener('click',()=>chooseSeismicStyle('pseudoRelief'));

function syncSeismicDisplay(style,map,reliefMode,orbit){
    const selector=val('display'), fixedLine=D?.c.dim==='2D'?D.c.il:null;
    const layout=[selector,style,orbit,fixedLine,val('wiggleBackground')].join('|');
    const output=$('displayGainValue'), gain=val('gain')+'×';
    if(output.value!==gain)output.value=gain;
    if(layout===previousDisplayLayout)return;
    previousDisplayLayout=layout;
    const fixed=$('fixedSectionPosition');
    fixed.hidden=fixedLine===null;
    if(!fixed.hidden)fixed.textContent='2D · Inline '+fixedLine;
    $('displayPosition').hidden=!fixed.hidden;
    const wiggle=!map&&!reliefMode&&style!=='interpolated';
    if(wiggle)lastWiggleStyle=style;
    else if(!map)previousSectionStyle=style;
    $('toggleWiggle').disabled=map;
    $('toggleWiggle').setAttribute('aria-pressed',String(wiggle));
    $('toggleWiggle').title=map?'Wiggles require an inline or crossline section':wiggle?'Return to previous rendering':'Show wiggle traces';
    const mode=map?'interpolated':wiggle?'wiggle':style;
    for(const radio of displayModes){
        radio.checked=radio.value===mode;
        radio.disabled=map&&radio.value!=='interpolated';
        if(radio.checked)$('displayModeSummary').textContent=radio.nextElementSibling.textContent;
    }
    const activeSlice=map?'slice':selector==='Crossline section'?'ix':'iy';
    for(const id of ['ix','iy','slice'])$(id).parentElement.hidden=id!==activeSlice;
    $('displayMapHint').hidden=!map;
    $('wiggleStyleField').hidden=$('wiggleFields').hidden=!wiggle;
    $('reliefSetup').hidden=!reliefMode;
    $('flatReliefStrength').hidden=orbit;
    $('orbitHeightControl').hidden=!orbit;
    $('displayPaletteField').hidden=reliefMode||(wiggle&&val('wiggleBackground')==='paper');
    if(wiggle){
        $('positiveColor').parentElement.hidden=!['positive','both','wigglePositive','wiggleBoth'].includes(style);
        $('negativeColor').parentElement.hidden=!['negative','both','wiggleNegative','wiggleBoth'].includes(style);
        $('traceColor').parentElement.hidden=!style.startsWith('wiggle');
    }
    $('sectionZoomTools').hidden=orbit;
    $('orbitZoomTools').hidden=!orbit;
    $('velocityFlatHint').hidden=!orbit;
    $('velocityFlatTools').hidden=orbit;
    $('reliefOrbit').hidden=!orbit;
    $('seismicFlatFrame').hidden=$('cursor').hidden=orbit;
}

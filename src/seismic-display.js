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
    $('seismicFlatFrame').hidden=$('sectionFooter').hidden=orbit;
}

for(const id of ['surveyAxes','surveyGrid']){
 const field=$(id),key='seismodel.'+id;
 try{
  const saved=localStorage.getItem(key);
  if(id==='surveyGrid')field.checked=saved==='true';
  else if(['survey','distance','bins'].includes(saved))field.value=saved;
 }catch{}
 field.oninput=()=>{
  try{localStorage.setItem(key,id==='surveyGrid'?field.checked:field.value)}catch{}
  draw();
 };
}
// Tick marks represent the centers of actual bins and samples, even after zoom.
function surveyTicks(origin,extent,count,length,format,spacing){
 const ticks=[],n=Math.max(1,Math.min(8,Math.floor(length/spacing)));
 const first=Math.max(0,Math.ceil(origin-.5)),last=Math.min(count-1,Math.floor(origin+extent-.5));
 for(let k=0;k<=n&&last>=first;k++){
  const i=Math.round(first+(last-first)*k/n);
  if(i===ticks.at(-1)?.index)continue;
  ticks.push({index:i,f:(i+.5-origin)/extent,label:String(format(i))});
 }
 return ticks;
}
function sectionAxes(c,mode,x0,y0,nx,ny,cols,rows,W,H){
 const cross=mode==='Crossline section',map=mode==='Time slice',units=val('surveyAxes');
 const axis=il=>units==='survey'?(il?'Inline (IL)':'Crossline (XL)'):units==='distance'?'Distance (m)':'Bin index';
 const label=(i,il)=>units==='survey'?(il?c.il:c.xl)+i*c.step:units==='distance'?Number((i*(il?c.dy:c.dx)).toFixed(3)):i;
 return {xlabel:axis(cross),ylabel:map?axis(true):c.domain==='Depth'?'Depth (m)':'TWT (ms)',
  xTicks:surveyTicks(x0,nx,cols,W,i=>label(i,cross),68),
  yTicks:surveyTicks(y0,ny,rows,H,j=>map?label(j,true):Number((j*verticalStep(c)).toFixed(4)),56)};
}
function sectionScale(peak,gain,pol,paper,relief){
 const bar=$('sectionBar'),readout=$('sectionScale');
 readout.hidden=relief;
 if(relief)return;
 bar.hidden=paper;
 const limit=peak/gain,sign=pol<0?'−':'+';
 $('scaleValue').textContent='±'+Number(limit.toPrecision(4))+(pol<0?' REV':'');
 readout.title='Display saturation at ±'+limit.toPrecision(6)+' · '+(pol<0?'Reverse':'Normal')+' polarity. Trace QC reports original samples.';
 if(paper)return;
 const key=val('palette')+sign;
 if(bar.dataset.key===key)return;
 bar.dataset.key=key;
 const g=bar.getContext('2d'),lut=paletteLUT();
 for(let i=0;i<256;i++){
  const j=3*(pol<0?255-i:i);
  g.fillStyle='rgb('+lut[j]+','+lut[j+1]+','+lut[j+2]+')';
  g.fillRect(i,0,1,12);
 }
}

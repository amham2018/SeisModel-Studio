(()=>{
const lab=$('qStudy'),mode=$('studyMode');
const tabs=[
 ['Illumination',null,'Compare physical and extended surveys. Choose Energy deficit or Padding dependence in the deficiency menu. Use CSV for reflector data.'],
 ['Resolution & PSF','Spatial PSF','Choose a kernel and frequency. PSF metrics measures the point response. Use Resolution maps to pick a different reflector.'],
 ['Inversion','Inversion','Select a method and bin to estimate impedance from the synthetic trace. Some methods use known model information.'],
 ['Well Analysis','Well tie','Move the bin slider to compare synthetic logs, a modeled well trace and the seismic trace.'],
 ['Detectability','Detectability','Set bed thickness and frequency. Frequency sweep shows how the response changes across frequencies.'],
 ['Effect Analysis','Effect isolation','Select an effect group and toggle Spectrum to compare frequency content. Enable the effects in the model first.'],
 ['3D Diagnostics',null,'Choose a metric, sample grid and minimum percentage, then run Survey cube. Azimuth coverage evaluates the picked location.']
];
const bars=[];
function selectTab(i){
 $("qChannel").closest(".qcbar").classList.remove("surveyFocus");
 for(const bar of bars){
    Array.from(bar.children).forEach((button,j)=>button.setAttribute('aria-pressed',String(i===j)));
    bar.nextElementSibling.hidden=true;
 }
}
function openMode(value){
 mode.value=value;
 if(lab.open)mode.dispatchEvent(new Event("change"));
 else $('qStudyOpen').click();
}
function showMaps(groupName){
 if(lab.open)lab.close();
 $('qGroup').value=groupName;
 $('qGroup').onchange();
 box.scrollTop=0;
}
async function navigate(i){
 const [,value]=tabs[i];
 if(!box.open){
    const pending=$('openQuality').onclick();
    const token=run;
    await pending;
    if(token!==run||!box.open)return;
 }
 if(!state)return;
 if(value)return openMode(value);
 showMaps('Illumination');
 selectTab(i);
 if(i===6){
    $('qChannel').focus();
    $('qChannel').closest('.qcbar').classList.add('surveyFocus');
 }else $('qLoss').focus();
}
function mount(parent,before){
 const bar=document.createElement('div'),hint=document.createElement('div');
 bar.className='analysisNav';bar.setAttribute('role','group');bar.setAttribute('aria-label','Seismic analysis');
 hint.className='analysisHint';hint.hidden=true;
 tabs.forEach(([name,,help],i)=>{
    const button=document.createElement('button');
    button.type='button';button.textContent=name;button.title=help;
    button.onclick=()=>navigate(i);bar.append(button);
 });
 const help=document.createElement('button');
 help.type='button';help.textContent='?';help.setAttribute('aria-label','Analysis help');
 help.onclick=()=>{
    const i=Array.from(bar.children).findIndex(b=>b.getAttribute('aria-pressed')==='true');
    hint.textContent=tabs[i]?.[2]||'Generate a seismic section, then choose an analysis. Use QC to pick a reflector first. Survey cubes and azimuth coverage require a 3D survey.';
    hint.hidden=!hint.hidden;
 };
 bar.append(help);bars.push(bar);parent.insertBefore(bar,before);bar.after(hint);
}
const results=document.querySelector('#workspace .studio-result-tabs');
const strip=document.createElement("div");strip.className="analysisStrip";
results.before(strip);strip.append(results);mount(strip,null);
mount(box,$('qTitle').parentNode.nextSibling);
mount(lab,$('studyName').parentNode.nextSibling);
function shortcut(id,label,action){
 const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;
 $(id).after(b);return b;
}
const az=shortcut('qCube','Azimuth coverage',()=>openMode('Azimuth coverage'));
const requirement=document.createElement('span');
requirement.textContent='For cubes and azimuth, choose 3D in Survey geometry and regenerate.';
requirement.style.color='#ffce79';az.after(requirement);
const resolution=shortcut('studyMode','Resolution maps',()=>showMaps('Resolution'));
const related=shortcut('studyMode','',()=>openMode(related.textContent));
function sync(){
 const i=[3,2,5,1,1,4,4,6][mode.selectedIndex];
 selectTab(i);
 $('studyName').textContent=tabs[i][0];
 resolution.hidden=i!==1;
 const next=['','','','PSF metrics','Spatial PSF','Detectability','Frequency sweep',''][mode.selectedIndex];
 related.hidden=!next;related.textContent=next;
}
mode.addEventListener('change',sync);
$('qStudyOpen').addEventListener('click',sync);
lab.addEventListener("close",()=>{if(!lab.open&&!document.querySelector(".surveyFocus"))selectTab(-1)});
box.addEventListener('close',()=>selectTab(-1));
function refresh(){
 const ready=!!state&&!$('qStudyOpen').disabled;
 az.disabled=!ready||state.c.ny===1;
 requirement.hidden=!ready||state.c.ny!==1;
 bars[1].querySelectorAll('button').forEach(b=>b.disabled=!ready);
}
new MutationObserver(refresh).observe($('qStudyOpen'),{attributes:true,attributeFilter:['disabled']});
refresh();
})();

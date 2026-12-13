(()=>{const tabs=[...document.querySelectorAll('.step-button')];function show(i){tabs.forEach((b,j)=>{b.setAttribute('aria-selected',String(i===j));document.getElementById('step'+j).hidden=i!==j;});}tabs.forEach((b,i)=>b.addEventListener('click',()=>show(i)));const panels=[...document.querySelectorAll('#effectsPanel details, #geologicalBodies')];const strengthIds=new Set('qFactor freqDecay divergence gainDecay waterMultiple psfSigma ghost receiverGhost noise linearNoise surfaceNoise blendNoise burstNoise spikeNoise stripeNoise coloredNoise multiples internalMultiples converted smiles swings staticJitter gainJitter deadTraces polarityFlip clipLevel dcBias latSmooth latPatch latStripe latTrend surfAmpComp latOracle diffStrength gasStrength karstStrength impStrength rdQVar rdWaveVar rdPhase rdFoot rdMissingIL rdMissingXL rdLowNoise rdShift rdIllum rdPolarity geoHetero geoFaultShadow geoSaltShadow geoPhaseVar geoAlias geoLineMistie geoMigNoise geoEdgeDiff'.split(' '));const switches=['ghost','receiverGhost'];
for(const id of switches){
 const slider=$(id);
 let previous=50;
 $(id+'Switch').onclick=()=>{
   if(+slider.value) previous=+slider.value;
   slider.value=+slider.value?0:previous;
   slider.dispatchEvent(new Event('input',{bubbles:true}));
 };
}
function counts(){
 for(const id of switches){
   const active=+$(id).value>0, button=$(id+'Switch');
   button.setAttribute('aria-pressed',String(active));
   button.textContent=(id==='ghost'?'Source':'Receiver')+' ghost · '+(active?'On':'Off');
 }
document.querySelectorAll("[data-effect-value]").forEach(o=>{const e=document.getElementById(o.dataset.effectValue);o.value=strengthIds.has(e.id)&&!Number(e.value)?'Off':e.value;});panels.forEach(p=>{let n=[...p.querySelectorAll('input')].filter(e=>strengthIds.has(e.id)&&Number(e.value)!==0).length;let a=p.querySelector('.effect-count');if(!a){a=document.createElement('span');a.className='effect-count';p.querySelector('summary').append(a)}a.textContent=n?n+' active':'Off';});}document.addEventListener('input',counts);document.addEventListener('change',counts);document.addEventListener('click',()=>setTimeout(counts,0));document.addEventListener('studio-draw',counts);counts();})();
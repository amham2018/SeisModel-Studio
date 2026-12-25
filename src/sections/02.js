(()=>{const tabs=[...document.querySelectorAll('.step-button')];function show(i){tabs.forEach((b,j)=>{b.setAttribute('aria-selected',String(i===j));document.getElementById('step'+j).hidden=i!==j;});}tabs.forEach((b,i)=>b.addEventListener('click',()=>show(i)));const panels=[...document.querySelectorAll('#effectsPanel details')];const strengthIds=new Set('bandNoise swellNoise humNoise groundRoll interferenceNoise scatterNoise machineNoise geoCyclic geoCompact geoPressure qFactor freqDecay divergence gainDecay waterMultiple psfSigma ghost receiverGhost noise linearNoise surfaceNoise blendNoise burstNoise spikeNoise stripeNoise coloredNoise multiples internalMultiples converted smiles swings staticJitter gainJitter deadTraces polarityFlip clipLevel dcBias latSmooth latPatch latStripe latTrend surfAmpComp latOracle diffStrength gasStrength karstStrength impStrength rdQVar rdWaveVar rdPhase rdFoot rdMissingIL rdMissingXL rdLowNoise rdShift rdIllum rdPolarity geoHetero geoFaultShadow geoSaltShadow geoPhaseVar geoAlias geoLineMistie geoMigNoise geoEdgeDiff'.split(' '));const switches=['ghost','receiverGhost'];
for(const id of switches){
 const slider=$(id);
 let previous=50;
 $(id+'Switch').onclick=()=>{
   if(+slider.value) previous=+slider.value;
   slider.value=+slider.value?0:previous;
   slider.dispatchEvent(new Event('input',{bubbles:true}));
 };
}
function ghostTiming(){
 const geometry=Number($('ghostGeometry').value);
 $('ghostDepths').hidden=!geometry;
 for(const key of ['ghostDelay','receiverDelay'])$(key).closest('.effect-slider').hidden=!!geometry;
 if(!geometry)return;
 const c={fxGhostAngle:num("fxGhostAngle"),ghostGeometry:geometry,ghostWaterVelocity:num('ghostWaterVelocity'),gunDepth:num('gunDepth'),receiverDepth:num('receiverDepth')};
 let text;
 try{
  ghostDelays(c);
  text='Source delay '+c.ghostDelay.toFixed(3)+' ms / Receiver delay '+c.receiverDelay.toFixed(3)+' ms';
 }catch(e){text=e.message}
 if($('ghostTiming').value!==text)$('ghostTiming').value=text;
}
function counts(){
 ghostTiming();
 for(const id of switches){
   const active=+$(id).value>0, button=$(id+'Switch');
   button.setAttribute('aria-pressed',String(active));
   button.textContent=(id==='ghost'?'Source':'Receiver')+' ghost / '+(active?'On':'Off');
 }
 const overridden=!!researchGrid;
 const faults=overridden?0:labFaults.filter(f=>Number(f.throw)!==0).length;
 const bodies=overridden?0:researchBodies.filter(b=>!b.hidden).length;
 const on=e=>strengthIds.has(e.id)&&Number(e.value)!==0&&!(overridden&&['geoHetero','geoCyclic','geoCompact','geoPressure'].includes(e.id));
 function badge(label,text){
   let tag=label.querySelector('.effect-count');
   if(!tag){tag=document.createElement('span');tag.className='effect-count';label.append(tag)}
   if(tag.textContent!==text)tag.textContent=text;
 }
 for(const [id,n] of [['labFaultList',faults],['rdBody',bodies]]){
   badge($(id).previousElementSibling,n?n+' active':'Off');
 }
 for(const o of document.querySelectorAll('#effectsPanel [data-effect-value]')){
   const e=$(o.dataset.effectValue);
   const value=strengthIds.has(e.id)&&!on(e)?'Off':e.value;
   if(o.value!==value)o.value=value;
 }
 for(const p of panels){
   const inputs=[...p.querySelectorAll('input')];
   const n=inputs.filter(on).length+(p.id==='faultEffects'?faults:p.id==='bodyEffects'?bodies:p.id==='geologyPanel'?(overridden?0:geologyEvents().filter(a=>a.on!==false).length):0);
   badge(p.querySelector('summary'),n?n+' active':'Off');
   for(const g of p.querySelectorAll('.slider-group')){
     const title=g.querySelector('.slider-group-title');
     if(!title||title.querySelector('button'))continue;
     const controls=inputs.filter(e=>g.contains(e)&&strengthIds.has(e.id));
     if(controls.length)badge(title,controls.some(on)?'':'Off');
   }
 }
}
const watcher=new MutationObserver(counts);
for(const id of ['labFaultList','rdBody'])watcher.observe($(id),{childList:true});
document.addEventListener('input',counts);document.addEventListener('change',counts);document.addEventListener('click',()=>setTimeout(counts,0));document.addEventListener('studio-draw',counts);counts();})();
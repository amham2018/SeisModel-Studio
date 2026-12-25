(()=>{
 const dlg=$('tuneDialog'),form=$('tuneForm');
 const groups=[
 ['Two-way transmission','geoTransmission','geoTxScale geoTxFloor geoTxThreshold geoTxPower','Applies two-way loss below each crossed body boundary. Default loss is R². The floor bounds cumulative transmission, independent of Q.'],
 ['Body Qp','geoPathQ','geoQReference geoQScale geoQBandwidth geoQFloor','Vertical two-way time inside bodies controls absorption and wavelet narrowing. Editor Qp overrides the common value. Global attenuation also applies.'],
 ['Diffraction','geoScatter diffStrength diffCount diffSpan','geoDiffVelocity geoDiffTaper geoDiffBand geoDiffGain','Controls residual hyperbolas. Count and strength also control the physical bodies. Residual amplitude changes only the added signal.'],
 ['Karst scattering','geoCavity karstStrength karstCount karstWidth karstRelief','geoKarstRough geoKarstCycles geoKarstBase geoKarstScatter geoKarstSpacing','The collapse, base reflection and scattered pulse share a seeded location. Additional parameters shape the synthetic events.'],
 ['Gas shadow','geoShadow gasStrength gasShadow gasWidth gasThickness','geoGasRadius geoGasTaper geoGasRamp geoGasRecovery','Taper sets lateral falloff. The ramp builds shadow below the gas and the exponential recovery restores amplitude with depth. Physical modes keep the velocity-derived delay.'],
 ['Scattering coda','geoTail geoCoda','geoTailCount geoTailInterval geoTailJitter geoTailDecay geoTailBand geoTailSeed','Adds a seeded, exponentially decaying wavetrain after body reflections. Spacing follows the reference wavelet period.'],
 ['Impedance events','impStrength impPolarity impWidth impThickness','geoImpBase geoImpBand geoImpTaper','Extra controls affect synthetic paired events in Seismic effects only. Other modes use physical properties.'],
 ['Heterogeneity','geoHetero geoCorrX geoCorrZ geoCell','geoHeteroFine geoHeteroSeed','Perturbs material properties on the procedural depth grid. Choose cell spacing fine enough to resolve the vertical correlation length.'],
 ['Attenuation','qFactor freqDecay divergence gainDecay','fxQReference fxSpreadTime fxDecayPower','Q removes high frequencies and adds dispersion. Energy at the reference frequency keeps its travel time. The exponent shapes amplitude and bandwidth decay with normalized travel time.'],
 ['Marine ghosts','ghostGeometry ghostWaterVelocity gunDepth receiverDepth ghost ghostDelay receiverGhost receiverDelay','fxGhostAngle fxGunBand fxReceiverBand','Depth geometry uses 2d cos(θ) / Vwater. Incidence does not alter fixed delays. The combined ghost uses both bandwidth factors.'],
 ['Multiples','multiples multipleOrder internalMultiples waterMultiple','fxMultipleDecay fxInternalGap','Decay acts on each surface proxy repeat. Internal events closer than the selected travel-time gap are omitted. Water reverberation uses its own strength.'],
 ['Conversion & imaging','converted convertedMinRC elasticMode','convertedInterfaces elasticAngle vpvs psfSigma','Select conversion interfaces by number. Leave blank for all. The elastic solver uses body Vs where available. Spatial smoothing applies to the full image.'],
 ['Migration smiles','smiles smileCount smileSpan','smileDepthMin smileDepthMax smileCurvature smilePolarity smileBandwidth smileVelocityError','Configure the depth window and curvature of the synthetic migration response.'],
 ['Swings','swings artifactCount artifactSpan','fxSwingSlope fxSwingRelief','Controls slope and sinusoidal relief of seeded coherent events.'],
 ['Random noise','noise coloredNoise burstNoise spikeNoise','fxNoiseColor fxBurstWidth fxSpikeRate fxSpikeGain','AR(1) persistence shapes the colored component. Burst width is one standard deviation. Spike probability applies independently at each sample.'],
 ['Coherent noise','surfaceNoise linearNoise blendNoise stripeNoise','surfaceFreq linearDip blendDelay fxSurfaceVelocity fxSurfaceDuration fxLinearCount fxLinearStep fxStripeBins fxBlendOffset','Arrival times and packet envelopes use seconds. Stripe wavelength and source displacement are indexed along the inline direction.'],
 ['Trace defects','staticJitter gainJitter deadTraces polarityFlip clipLevel dcBias','fxJitterLimit fxGainLimit','Caps apply to the random deviations before coherent spatial effects. Zero leaves the Gaussian distribution unbounded.'],
 ['Amplitude field','latSmooth latPatch latStripe latTrend surfAmpComp latOracle','latLength latAngle latWindow latLimit fxStripeFraction fxPatchAcross','Control spatial gain wavelengths, orientation and the compensation window. Correction is applied after trace synthesis.'],
 ['Spatial variation','rdQVar rdWaveVar rdPhase rdFoot rdMissingIL rdMissingXL rdLowNoise rdShift rdIllum rdPolarity','fxSpatialX fxSpatialY fxFootBins fxLowHz','Phase steps set a shared spatial pattern across bins. Footprint and low-frequency noise have separate periods.'],
 ['Imaging artifacts','geoFaultShadow geoSaltShadow geoPhaseVar geoAlias geoLineMistie geoMigNoise geoEdgeDiff','fxFaultWidth fxSaltCut fxEdgeWidth fxEdgeDepth fxAliasRate fxMigRate','Fault effects require modeled faults. Salt shadow tests absolute body velocity. Phase steps are measured in radians per sample.']
 ];
 const tools=new Map(),buttons=[];
 let current;
 const fieldName=k=>tuningFields[k]?.[0]||$(k).labels?.[0]?.textContent.trim()||k;
 function refresh(){
   for(const [button,title,keys,inline] of buttons){
     const changed=keys.some(k=>effectDefaults[k]!==undefined?num(k)!==effectDefaults[k]:val(k)!==($(k).defaultValue??val(k)));
     button.dataset.edited=String(changed);
     button.textContent=(inline?'Advanced':title+' / Advanced')+(changed?' •':'');
   }
 }
 function controls(host,keys){
   host.replaceChildren();
   for(const k of keys){
     const src=$(k),label=document.createElement('label'),control=src.cloneNode(true);
     control.id='tune_'+k;control.dataset.source=k;
     control.removeAttribute('aria-describedby');control.removeAttribute('aria-labelledby');
     control.disabled=false;
     if(src.type==='range')control.type='number';
     control.value=src.value;
     control.required=control.type==='number';
     label.append(fieldName(k),control);
     const hint=document.createElement('small');
     if(control.type==='number'){
       hint.textContent=[control.min!==''&&control.max!==''?control.min+' – '+control.max:'',control.step&&control.step!=='any'?'Step '+control.step:''].filter(Boolean).join(' / ');
       label.append(hint);
     }
     host.append(label);
   }
 }
 function info(){
   $('tuneError').textContent='';
   const v=k=>Number($('tune_'+k).value);
   let note='';
   if(current==='Marine ghosts'){
     const geometry=v('ghostGeometry')===1;
     for(const k of ['ghostDelay','receiverDelay'])$('tune_'+k).disabled=geometry;
     for(const k of ['ghostWaterVelocity','gunDepth','receiverDepth','fxGhostAngle'])$('tune_'+k).disabled=!geometry;
     note=['gunDepth','receiverDepth'].map((k,i)=>{
       const ms=geometry?2000*v(k)*Math.cos(v('fxGhostAngle')*Math.PI/180)/v('ghostWaterVelocity'):v(i?'receiverDelay':'ghostDelay');
       return (i?'Receiver':'Source')+' '+(ms>0&&isFinite(ms)?ms.toFixed(2)+' ms / first notch '+(1000/ms).toFixed(1)+' Hz':'—');
     }).join('  /  ');
   }else if(current==='Scattering coda'){
     note='Maximum delay '+((v('geoTailCount')+v('geoTailJitter')/100)*v('geoTailInterval')).toFixed(2)+' wavelet periods';
   }
   $('tuneInfo').textContent=note;
 }
 function open(title,basic,extra,note){
   current=title;
   $('tuneTitle').textContent=title;
   $('tuneNote').textContent=note;
   controls($('tuneBasic'),basic);controls($('tuneExtra'),extra);
   info();dlg.showModal();dlg.querySelector('.tuneMain').scrollTop=0;
 }
 for(const [title,main,more,note] of groups){
   const basic=main.split(' '),extra=more.split(' '),key=basic[0],src=$(key);
   const inline=!!src.closest('#geoOptions');
   const panel=src.closest('details'),button=document.createElement('button');
   button.type='button';button.className='tuneOpen';button.dataset.tune=key;
   button.setAttribute('aria-label',title+' advanced parameters');button.setAttribute('aria-haspopup','dialog');
   button.onclick=()=>open(title,basic,extra,note);
   buttons.push([button,title,extra,inline]);
   if(inline)src.after(button);
   else{
     if(!tools.has(panel)){
       const row=document.createElement('div');row.className='tuneTools';
       panel.querySelector('summary').after(row);tools.set(panel,row);
     }
     tools.get(panel).append(button);
   }
   if(['geoScatter','geoCavity','geoShadow'].includes(key)){
     const link=button.cloneNode(false);
     link.dataset.tune=basic[1];link.onclick=()=>open(title,basic.slice(1),extra,note+' Residual controls apply in seismic, combined or enabled custom response modes.');
     buttons.push([link,title,extra,false]);
     const container=$(basic[1]).closest('.slider-group')||$(basic[1]).closest('.effect-slider');
     container.before(link);
   }
 }
 $('tuneReset').onclick=()=>{
   for(const el of $('tuneExtra').querySelectorAll('[data-source]')){
     const k=el.dataset.source;
     el.value=effectDefaults[k]??$(k).defaultValue??$(k).value;
   }
   info();
 };
 $('tuneCancel').onclick=$('tuneClose').onclick=()=>dlg.close();
 form.oninput=info;
 form.onsubmit=ev=>{
   ev.preventDefault();
   const draft={};
   for(const el of form.querySelectorAll('[data-source]')){
     if(!el.disabled)draft[el.dataset.source]=el.type==='number'?el.valueAsNumber:el.value;
   }
   if(draft.geoDiffVelocity>0&&draft.geoDiffVelocity<300){$('tuneError').textContent='Set diffraction velocity to zero or at least 300 m/s.';return}
   if(draft.geoPathQ<0||draft.geoPathQ>5000){$('tuneError').textContent='Body Qp must be between 0 and 5000.';return}
   if(draft.smileDepthMin>draft.smileDepthMax){$('tuneError').textContent='Minimum depth exceeds maximum depth.';return}
   if(draft.convertedInterfaces&&!/^\s*\d+(\s*,\s*\d+)*\s*$/.test(draft.convertedInterfaces)){$('tuneError').textContent='Use comma-separated interface numbers.';return}
   const changed=Object.keys(draft).filter(k=>$(k).value!==String(draft[k]));
   for(const k of changed)$(k).value=draft[k];
   dlg.close();
   if(changed.length)$(changed[0]).dispatchEvent(new Event('input',{bubbles:true}));
   refresh();
 };
 document.addEventListener('seismodel-project-load',refresh);
 document.addEventListener('change',e=>{if(e.target.closest?.('#effectsPanel,#regionalGeology'))refresh()});
 for(const k of ['cleanEffects','demoEffects'])$(k).addEventListener('click',refresh);
 refresh();
})();

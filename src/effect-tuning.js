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
 ['Separate positions','geoDepth geoX geoY','geoDiffMoveX geoDiffMoveY geoDiffMoveZ geoGasMoveX geoGasMoveY geoGasMoveZ geoKarstMoveX geoKarstMoveY geoKarstMoveZ geoImpMoveX geoImpMoveY geoImpMoveZ','Each feature is shifted from the shared position. Dragging a feature on a section with Move features sets these values.'],
 ['Heterogeneity','geoHetero geoCorrX geoCorrZ geoCell','geoHeteroFine geoHeteroSeed','Perturbs material properties on the procedural depth grid. Choose cell spacing fine enough to resolve the vertical correlation length.'],
 ['Sediment trends','geoCyclic geoCompact geoPressure geoCell','geoCyclicPeriod geoCyclicSquare geoCompactLimit geoPressureTop geoPressureRamp','Changes Vp, and density by 35% of the Vp change, on the material cell grid. Use cells no thicker than a quarter of the bed cycle. Bed cycles follow the top of each layer.'],
 ['Attenuation','qFactor freqDecay divergence gainDecay','fxQReference fxSpreadTime fxDecayPower','Q removes high frequencies and adds dispersion. Energy at the reference frequency keeps its travel time. The exponent shapes amplitude and bandwidth decay with normalized travel time.'],
 ['Marine ghosts','ghostGeometry ghostWaterVelocity gunDepth receiverDepth ghost ghostDelay receiverGhost receiverDelay','fxGhostAngle fxGunBand fxReceiverBand','Depth geometry uses 2d cos(θ) / Vwater. Incidence does not alter fixed delays. The combined ghost uses both bandwidth factors.'],
 ['Multiples','multiples multipleOrder internalMultiples waterMultiple','fxMultipleDecay fxInternalGap','Decay acts on each surface proxy repeat. Internal events closer than the selected travel-time gap are omitted. Water reverberation uses its own strength.'],
 ['Conversion & imaging','converted convertedMinRC elasticMode','convertedInterfaces elasticAngle vsRule vpvs psfSigma','Select conversion interfaces by number. Leave blank for all. The elastic solver uses body Vs where available. Spatial smoothing applies to the full image.'],
 ['Migration smiles','smiles smileCount smileSpan','smileDepthMin smileDepthMax smileCurvature smilePolarity smileBandwidth smileVelocityError','Configure the depth window and curvature of the synthetic migration response.'],
 ['Swings','swings artifactCount artifactSpan','fxSwingSlope fxSwingRelief','Controls slope and sinusoidal relief of seeded coherent events.'],
 ['Random noise','noise coloredNoise burstNoise spikeNoise','fxNoiseMix fxNoiseColor fxNoiseGrowth fxNoiseStart fxNoiseSeed fxBurstWidth fxBurstCount fxBurstShare fxBurstHz fxSpikeRate fxSpikeGain fxSpikeWidth','AR(1) persistence shapes the colored component. Lateral mixing correlates white noise between bins at constant RMS. Growth, start and realization apply to all trace noise. Realization changes the seeded noise types, mixing and extra bursts.'],
 ['Band-limited noise','bandNoise','fxBandLow fxBandHigh fxBandSlope','Gaussian noise with unit RMS inside the band. Strength is the RMS relative to the strongest reflection.'],
 ['Swell noise','swellNoise','fxSwellHz fxSwellShare fxSwellWidth','Low-frequency noise in patches of neighbouring traces, as on streamers in rough weather.'],
 ['Power-line hum','humNoise','fxHumHz fxHumHarmonics fxHumDrift','Harmonic n has 1/n of the fundamental amplitude. Harmonics above Nyquist are omitted.'],
 ['Ground roll','groundRoll','fxRollX fxRollY fxRollFast fxRollSlow fxRollLow fxRollHigh fxRollDecay','Low frequencies travel at the fastest group velocity and high frequencies at the slowest.'],
 ['Seismic interference','interferenceNoise','fxShipCount fxShipDistance fxShipVelocity fxShipTrain fxShipPeriod fxShipBand','Arrivals from distant vessels. Firing time changes from line to line and bearing follows the seed.'],
 ['Near-surface scatter','scatterNoise','fxScatterCount fxScatterVelocity fxScatterReach fxScatterBand','Random diffraction hyperbolas with slow moveout.'],
 ['Machinery noise','machineNoise','fxMachineX fxMachineY fxMachinePeriod fxMachineVelocity fxMachineReach fxMachineBand','Repeated pulses from a fixed pump, rig or platform.'],
 ['Coherent noise','surfaceNoise linearNoise blendNoise stripeNoise','surfaceFreq linearDip blendDelay fxSurfaceVelocity fxSurfaceDuration fxSurfaceChirp fxSurfaceStart fxSurfaceX fxSurfaceY fxSurfaceDecay fxLinearCount fxLinearStep fxLinearStart fxLinearSpread fxLinearCross fxLinearBand fxStripeBins fxStripeFreq fxBlendOffset fxBlendCount fxBlendJitter fxBlendDecay','Arrival times and packet envelopes use seconds. Stripe wavelength and source displacement are indexed along the inline direction.'],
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
     if(button.classList.contains('tuneRow')){button.textContent='…';button.title='More settings for '+title.toLowerCase()+(changed?', changed':'');button.setAttribute('aria-label',button.title);}
     else button.textContent=(inline?'Advanced':title+' / Advanced')+(changed?' •':'');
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
   else if(panel.id==='effectsPanel'||panel.closest('#effectsPanel')||panel.querySelector('.effect-slider')){
     // The settings of an effect sit on its own row, and on the first row of every further group it shapes.
     const rows=[],groupsSeen=new Set();
     for(const k of basic){const row=$(k)?.closest('.effect-slider'),g=row?.closest('.slider-group')||row;if(row&&panel.contains(row)&&!groupsSeen.has(g)){groupsSeen.add(g);rows.push(row);}}
     if(rows.length){
       button.classList.add('tuneRow');rows[0].append(button);rows[0].classList.add('has-more');
       for(const row of rows.slice(1)){const more=document.createElement('button');more.type='button';more.className='tuneRow';more.onclick=()=>button.click();row.append(more);row.classList.add('has-more');buttons.push([more,title,extra,false]);}
     }else place();
   }else place();
   function place(){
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
   if(draft.fxRollFast<=draft.fxRollSlow||draft.fxRollHigh<=draft.fxRollLow){$('tuneError').textContent='The fastest velocity and highest frequency must exceed the slowest and lowest.';return}
   if(draft.fxBandHigh<=draft.fxBandLow){$('tuneError').textContent='The high cut must exceed the low cut.';return}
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

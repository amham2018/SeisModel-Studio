const effectDefaults={"ghostGeometry":0,"ghostWaterVelocity":1500,"gunDepth":18,"receiverDepth":9,"qFactor": 0, "freqDecay": 0, "divergence": 0, "gainDecay": 0, "ghost": 0, "ghostDelay": 24, "receiverGhost": 0, "receiverDelay": 12, "noise": 5, "linearNoise": 0, "linearDip": 0.15, "surfaceNoise": 0, "surfaceFreq": 8, "blendNoise": 0, "blendDelay": 180, "burstNoise": 0, "spikeNoise": 0, "stripeNoise": 0, "coloredNoise": 0, "multiples": 0, "multipleOrder": 2, "internalMultiples": 0, "converted": 0, "convertedMinRC": 0.15, "vpvs": 1.8, "elasticAngle": 0, "waterMultiple": 0, "psfSigma": 0, "smiles": 0, "swings": 0, "artifactCount": 6, "artifactSpan": 900, "staticJitter": 0, "gainJitter": 0, "deadTraces": 0, "polarityFlip": 0, "clipLevel": 0, "dcBias": 0},effectBounds={"ghostGeometry":[0,1],"ghostWaterVelocity":[1000,2000],"gunDepth":[1,250],"receiverDepth":[1,250],"qFactor": [0, 1000], "freqDecay": [0, 85], "divergence": [0, 3], "gainDecay": [0, 100], "ghost": [0, 100], "ghostDelay": [1, 500], "receiverGhost": [0, 100], "receiverDelay": [1, 500], "noise": [0, 100], "linearNoise": [0, 100], "linearDip": [-2, 2], "surfaceNoise": [0, 100], "surfaceFreq": [1, 60], "blendNoise": [0, 100], "blendDelay": [1, 2000], "burstNoise": [0, 100], "spikeNoise": [0, 100], "stripeNoise": [0, 100], "coloredNoise": [0, 100], "multiples": [0, 100], "multipleOrder": [1, 4], "internalMultiples": [0, 100], "converted": [0, 100], "convertedMinRC": [0, 0.5], "vpvs": [1.1, 3], "elasticAngle": [0, 45], "waterMultiple": [0, 100], "psfSigma": [0, 2], "smiles": [0, 200], "swings": [0, 100], "artifactCount": [1, 20], "artifactSpan": [50, 10000], "staticJitter": [0, 100], "gainJitter": [0, 100], "deadTraces": [0, 50], "polarityFlip": [0, 50], "clipLevel": [0, 100], "dcBias": [-100, 100]};
Object.assign(effectDefaults,{"latSmooth": 0, "latPatch": 0, "latStripe": 0, "latTrend": 0, "latLength": 800, "latAngle": 0, "surfAmpComp": 0, "latOracle": 0, "latWindow": 500, "latLimit": 12});Object.assign(effectBounds,{"latSmooth": [0, 30], "latPatch": [0, 30], "latStripe": [0, 30], "latTrend": [0, 30], "latLength": [10, 100000], "latAngle": [-360, 360], "surfAmpComp": [0, 100], "latOracle": [0, 100], "latWindow": [10, 100000], "latLimit": [0, 40]});
Object.assign(effectDefaults,{"diffStrength":0,"diffCount":6,"diffSpan":500,"gasStrength":0,"gasShadow":50,"gasDelay":30,"gasWidth":500,"gasThickness":60,"karstStrength":0,"karstCount":4,"karstWidth":250,"karstRelief":50,"impStrength":0,"impPolarity":1,"impWidth":700,"impThickness":40,"geoDepth":45,"geoX":50,"geoY":50});Object.assign(effectBounds,{"diffStrength":[0,200],"diffCount":[1,30],"diffSpan":[25,5000],"gasStrength":[0,200],"gasShadow":[0,95],"gasDelay":[0,150],"gasWidth":[25,5000],"gasThickness":[5,500],"karstStrength":[0,200],"karstCount":[1,20],"karstWidth":[25,3000],"karstRelief":[5,300],"impStrength":[0,300],"impPolarity":[-1,1],"impWidth":[25,5000],"impThickness":[5,500],"geoDepth":[10,90],"geoX":[0,100],"geoY":[0,100]});
Object.assign(effectDefaults,{"diffBodySize":35,"diffVp":45,"diffRho":15,"gasVp":30,"gasRho":15,"gasChimney":0,"karstVp":1500,"karstRho":1,"impVp":60,"impRho":20});Object.assign(effectBounds,{"diffBodySize":[5,300],"diffVp":[-70,150],"diffRho":[-60,60],"gasVp":[0,70],"gasRho":[0,60],"gasChimney":[0,1000],"karstVp":[340,6500],"karstRho":[0.1,3.5],"impVp":[-70,150],"impRho":[-60,60]});
Object.assign(effectDefaults,{"rdQVar":0,"rdWaveVar":0,"rdPhase":0,"rdFoot":0,"rdMissingIL":0,"rdMissingXL":0,"rdLowNoise":0,"rdShift":0,"rdIllum":0,"rdPolarity":0});Object.assign(effectBounds,{"rdQVar":[0,90],"rdWaveVar":[0,75],"rdPhase":[-180,180],"rdFoot":[0,100],"rdMissingIL":[0,100],"rdMissingXL":[0,100],"rdLowNoise":[0,100],"rdShift":[0,100],"rdIllum":[0,100],"rdPolarity":[0,100]});
Object.assign(effectDefaults,{"smileCount":6,"smileSpan":900,"smileDepthMin":12,"smileDepthMax":82,"smileCurvature":100,"smilePolarity":1,"smileBandwidth":1,"smileVelocityError":0});Object.assign(effectBounds,{"smileCount":[1,40],"smileSpan":[50,10000],"smileDepthMin":[0,100],"smileDepthMax":[0,100],"smileCurvature":[-300,300],"smilePolarity":[-1,1],"smileBandwidth":[0.25,2],"smileVelocityError":[-50,100]});
Object.assign(effectDefaults,{"geoHetero":0,"geoCorrX":500,"geoCorrZ":80,"geoCell":20,"geoNTG":100,"geoFaultShadow":0,"geoSaltShadow":0,"geoPhaseVar":0,"geoAlias":0,"geoLineMistie":0,"geoMigNoise":0,"geoEdgeDiff":0});Object.assign(effectBounds,{"geoHetero":[0,30],"geoCorrX":[50,3000],"geoCorrZ":[10,500],"geoCell":[5,100],"geoNTG":[0,100],"geoFaultShadow":[0,100],"geoSaltShadow":[0,100],"geoPhaseVar":[0,180],"geoAlias":[0,100],"geoLineMistie":[0,100],"geoMigNoise":[0,100],"geoEdgeDiff":[0,200]});

// [Label, legacy value, minimum, maximum, optional integer step]
const tuningFields={
 geoTxScale:['Interface loss weight (%)',100,0,100],
 geoTxFloor:['Minimum transmitted amplitude (%)',0,0,100],
 geoTxThreshold:['Minimum |reflection coefficient|',0,0,1],
 geoTxPower:['Reflectivity exponent',2,1,6],
 geoQScale:['Absorption weight (%)',100,0,300],
 geoQBandwidth:['Bandwidth loss weight (%)',100,0,300],
 geoQFloor:['Minimum bandwidth (%)',25,5,100],
 geoQReference:['Reference frequency (Hz, 0 = wavelet)',0,0,500],
 geoDiffVelocity:['Moveout velocity (m/s, 0 = RMS)',0,0,10000],
 geoDiffTaper:['Aperture taper exponent',2,.25,12],
 geoDiffBand:['Wavelet bandwidth (%)',100,10,200],
 geoDiffGain:['Residual amplitude (%)',100,0,300],
 geoKarstRough:['Relief modulation (%)',25,0,100],
 geoKarstCycles:['Relief phase across radius (rad)',13,0,80],
 geoKarstBase:['Base amplitude (%)',65,0,200],
 geoKarstScatter:['Scattered amplitude (%)',30,0,200],
 geoKarstSpacing:['Base separation (% relief)',60,1,250],
 geoGasRadius:['Shadow radius (% of gas width)',100,10,500],
 geoGasTaper:['Lateral taper exponent',2,.25,12],
 geoGasRamp:['Shadow onset ramp (m)',0,0,2000],
 geoGasRecovery:['Recovery length (m, 0 = persistent)',0,0,10000],
 geoTailCount:['Wavelet count',6,1,48,1],
 geoTailInterval:['Spacing (wavelet periods)',.5,.05,5],
 geoTailJitter:['Timing jitter (%)',100,0,100],
 geoTailDecay:['Decay length (wavelets)',3,.25,48],
 geoTailBand:['Coda bandwidth (%)',100,10,200],
 geoTailSeed:['Seed offset',0,0,999999,1],
 geoImpBase:['Base reflection (%)',100,0,200],
 geoImpBand:['Event bandwidth (%)',100,10,200],
 geoImpTaper:['Lateral taper exponent',2,.25,12],
 geoHeteroFine:['Fine-scale component weight (%)',100,0,200],
 geoHeteroSeed:['Spatial phase offset (°)',0,-180,180],
 fxQReference:['Global Q reference (Hz, 0 = wavelet)',0,0,500],
 fxSpreadTime:['Spreading reference time (s)',.3,.01,10],
 fxDecayPower:['Decay curve exponent',1,.1,5],
 fxGunBand:['Source ghost bandwidth (%)',100,10,200],
 fxReceiverBand:['Receiver ghost bandwidth (%)',100,10,200],
 fxGhostAngle:['Incidence from vertical (°)',0,0,80],
 fxMultipleDecay:['Extra decay per repeat (%)',0,0,100],
 fxInternalGap:['Minimum internal separation (ms)',0,0,2000],
 fxSwingSlope:['Swing slope (ms per aperture)',-240,-1500,1500],
 fxSwingRelief:['Swing relief (ms)',80,0,1000],
 fxNoiseColor:['AR(1) coefficient',.94,-.99,.99],
 fxBurstWidth:['Burst σ (% of record)',2.5,.1,50],
 fxSpikeRate:['Spike probability per sample (%)',.8,0,100],
 fxSpikeGain:['Spike multiplier',4,.1,30],
 fxStripeBins:['Stripe wavelength (bins)',9,2,500],
 fxSurfaceVelocity:['Surface velocity (m/s)',650,100,6000],
 fxSurfaceDuration:['Packet envelope width (s)',.3,.01,5],
 fxLinearCount:['Linear arrivals',3,1,24,1],
 fxLinearStep:['Arrival spacing (% record)',22,0,100],
 fxBlendOffset:['Interfering source shift (% line)',19,1,99],
 fxJitterLimit:['Random static cap (ms, 0 = none)',0,0,1000],
 fxGainLimit:['Gain jitter cap (% deviation, 0 = none)',0,0,500],
 fxStripeFraction:['Stripe scale (% correlation length)',12,1,200],
 fxPatchAcross:['Crossline patch wavenumber factor',.83,.05,5],
 fxSpatialX:['Inline phase step (rad/bin)',.13,0,3.14],
 fxSpatialY:['Crossline phase step (rad/bin)',.19,0,3.14],
 fxFootBins:['Footprint period (bins)',8,2,500],
 fxLowHz:['Low-frequency noise (Hz)',2,.1,100],
 fxFaultWidth:['Fault shadow decay (m)',250,1,5000],
 fxSaltCut:['Salt Vp threshold (m/s)',4000,1000,10000],
 fxEdgeWidth:['Edge aperture σ (m)',300,1,5000],
 fxEdgeDepth:['Edge depth (% model)',45,1,99],
 fxAliasRate:['Alias phase step (rad/sample)',.6,0,3.14],
 fxMigRate:['Migration noise phase (rad/sample)',.17,0,3.14]
};
for(const [key,[,value,min,max]] of Object.entries(tuningFields)){
 effectDefaults[key]=value;
 effectBounds[key]=[min,max];
}

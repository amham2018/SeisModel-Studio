/* Every function of the program, once, in the order of the work: earth, survey, waves, noise, image, results.
   A command is [label, icon, action, state]. State makes it a tick. Text starts a new part of the menu and names it. */
const effect=text=>()=>[...by('effectsPanel').children].find(d=>d.localName==='details'&&d.querySelector('summary').textContent.trim().startsWith(text));
const detail=(i,text)=>()=>[...by('step'+i).querySelectorAll('details')].find(d=>d.querySelector('summary').textContent.trim().startsWith(text));
const fx=(text,ic,label=text)=>[label,ic,()=>openTool(3,effect(text),label,ic)];
const plane=(key,label,ic)=>[label,ic,()=>['trio','space','quad'].includes(key)?layoutSpace(key):shell.layout(key),()=>root.dataset.layout===key];
const menus={
 File:[
  'Begin',['Start page','inspired',()=>studioHome.open()],['New model','inspired',()=>studioStart.open()],['Studies','check',()=>studioStart.open()],['Guided work','guide',()=>studioGuides.open()],['Find the oil','well',()=>studioProspect.open()],
  'Project',['Open','open',press('workflowLoad')],['Open any file','importing',()=>studioOpenAny.open()],['Projects','projects',press('wsModelName')],['Datasets','library',named('#wsResults','Dataset library')],['Save','save',press('wsSave')],['Save as','saveas',()=>window.studioProjects.saveAs()],
  'Give away',['Export files','export',page(4)],['Report','notes',()=>studioReport.open()],['Share and cite','link',()=>studioShare.open()],
  'Program',['Preferences','gear',press('wsPreferences')]],
 Earth:[
  'Ready earths',['Detailed earth models','geology',()=>studioEarthLibrary.open()],['Inspired models','inspired',press('chooseInspired'),()=>!regional()],['Regional model','regional',press('chooseRegional'),regional],['Regional map and geology','mapping',()=>{if(!regional())by('chooseRegional').click();setTimeout(()=>by('regionalExpand').click(),60)}],
  'Build your own',['Compose a basin','geology',()=>studioEarthLibrary.compose()],['Basin through time','time',()=>studioBasin.open()],['Geology builder','geology',press('geologyOpen')],['Earth editor','pick',()=>studioEarthEdit.open()],['Fill the traps','body',()=>studioTraps.open()],['Picture to earth','camera',()=>studioPicture.open()],['Model from data','importing',()=>studioSurfaces.open()],['Import grid','importing',importGrid],
  'Change it',['Earth model','earth',page(1)],['Structural geology','rock',page(14)],['Faults, texture','fault',part(3,'labFaultList','Faults and texture')],['Fault gallery','faultset',()=>studioFaultGallery.open()],['Bodies','body',part(3,'rdBody','Bodies')],['Features','inspired',part(3,'geoMode','Features')],['Land surface','geology',()=>studioLand.open()],
  'Rocks',['Rock physics','rock',page(7)],['Anisotropy','earth',part(1,'anisoPanel','Anisotropy')],['Geomechanics','grains',page(15)],['Reservoir model','grains',()=>studioReservoirModel.open()],
  'Wells',['Wells','well',()=>studioWells.open()],['Plan a well','well',()=>studioWellPlan.open()],['Well panel','well',()=>studioWellPanel.open()],['Well log','well',()=>logging(),()=>root.classList.contains('pro-log')],['Save log (LAS)','export',()=>saveLog()]],
 Survey:[
  'Plan',['Survey geometry','survey',page(0)],['Survey for a target','designer',()=>studioTarget.open()],['Survey designer','designer',designer],['Field survey','vessel',()=>studioFieldSurvey.open()],['Shallow site survey','survey',()=>studioSite.open()],['Map and units','ruler',()=>studioMapping.open()],
  'Is it good enough?',['Earth to decision','inspired',()=>studioDecide.open()],['Study a target','inspired',()=>studioStudy.open()],['Volumes and risk','seismic',()=>studioVolumes.open()],['How sure is the depth?','check',()=>studioDoubt.open()],['Worth of the seismic','compare',()=>studioVolumes.value()],['Can it be seen?','check',()=>studioVisibility.open()],['CO₂ monitoring','time',()=>studioPlume.open()]],
 Waves:[
  'Seismic of the model',['Method','method',press('methodSetupOpen')],['Wavelet','wavelet',press('waveSetupOpen')],['Compare methods','compare',()=>studioMethodCompare.open()],['Outcrop to seismic','geology',()=>studioOutcrop.open()],fx('Ghosts','wave'),fx('Secondary events','multiple','Multiples'),fx('Attenuation','spectrum'),
  'Shoot',['Wave equation','seismic',()=>studioWaves.open()],['A shot in its parts','partsof',()=>studioParts.open()],['Which physics matters','compare',()=>studioPhysics.open()],['Energy from beside the line','beside',()=>studioBeside.open()],['What the rock above takes','spectrum',()=>studioOverburden.open()],['Prestack line, 3D','gather',()=>studioPrestackLine.open()],['Sweeps and shots at once','wave',()=>studioBlend.open()],['Borehole seismic','well',()=>studioBorehole.open()],['Small quakes','quake',()=>studioQuakes.open()],['Reservoir, 4D','time',()=>studioReservoirWindow.open()],['Ray paths','mig',press('rayVisible'),()=>by('rayVisible').checked],
  'Angles and fields',['Prestack, AVO','prestack',page(13)],['Rocks and angles','prestack',()=>studioAngles.open()],['Fractures and azimuth','prestack',()=>studioFractures.open()],['Gravity and magnetics','spectrum',()=>studioFields.open()],['Electrical surveys','spectrum',()=>studioElectric.open()],
  'Study',['Equation engine','fx',()=>studioEquations.open()],['Full-waveform inversion','earth',()=>studioRecover.open()],['Near surface from first arrivals','earth',()=>studioNear.open()],['Inversion with your equations','earth',()=>studioTurn.open()],['Automate','repeat',()=>studioAutomate.open()],['Test many models','grains',()=>studioScenarios.open()],['Scientific lab','lab',press('wsScience')],['Compute','compute',page(16)]],
 Noise:[
  'As it is recorded',['Kind of data','seismic',()=>studioDataKinds.open()],['Like my data','compare',()=>studioLike.open()],['Noise in the shots','trace',()=>studioNoiseLab.open()],['Which noise hurts most','compare',()=>studioNoiseRank.open()],
  'On the section',fx('Noise','trace'),fx('Trace defects','wiggle'),fx('Amplitude','fx'),fx('Spatial effects','grains'),fx('Imaging artifacts','mig'),
  'All settings',['All effects','effects',page(3)],['Corrections','effects',press('openFxLab')]],
 Image:[
  'Workflow',['Workflow','flow',page(6)],['Transform lab','display',lab()],
  'Take noise away',['F-K filter','fk',lab('tpFk')],['Tau-P filter','taup',lab('tpTaup')],['Curvelet','curvelet',lab('tpCurvelet')],['F-X prediction','fx',lab('tpFx')],['Cadzow','summary',lab('tpCadzow')],['Multiple prediction','multiple',lab('tpSrme')],['Reconstruction','wiggle',lab('tpPocs')],
  'Follow the beds',['Structural smoothing','pick',lab('tpSmooth3')],['Structure filter','fk',lab('tpStructure')],['RNA prediction','fx',lab('tpRna')],['Rank reduction','summary',lab('tpRank3')],['Diffusion','smooth',lab('tpDiffuse')],['Non-local means','compare',lab('tpNlm')],
  'Migrate',['Phase-shift migration','mig',lab('tpPhase')],['Stolt migration','mig',lab('tpStolt')]],
 Interpret:[
  'Horizons',['Horizon tracking','pick',()=>studioTracker.open()],['Horizons','pick',page(9)],['Attributes','fx',page(10)],['RGB spectrum','display',()=>openTool(10,detail(10,'RGB spectrum'),'RGB spectrum','display')],
  'Measure',['Tuning','wavelet',page(12)],['Time-lapse','time',()=>openTool(8,detail(8,'Time-lapse'),'Time-lapse seismic','time')],['Uncertainty','quality',()=>openTool(8,detail(8,'Uncertainty'),'Uncertainty','quality')],
  'Real data',['Section to earth','earth',()=>studioSectionEarth.open()],['Well tie','tie',()=>studioWellTie.open()],['Real sections','seismic',()=>studioSections.open()],['Real volume','cube',()=>studioVolume.open()],['Project lab','notes',page(11)]],
 Results:[
  'Show',['Figure for a paper','camera',()=>studioFigure.open()],['Movie for a talk or post','film',()=>studioMovies.open()],['Interactive page','link',()=>studioPage.open()],['Earth to image','toimage',()=>studioEarthRun.open()],
  'Data',['Project map','network',()=>studioMap.open()],['Saved data','projects',()=>studioGallery.open()],['Output set','export',()=>studioOutputs.open()],['Training data','library',()=>studioTrainingSet.open()],['Neural networks','grains',()=>studioNets.open()],['Your own functions','code',()=>studioOwn.open()],['SEG-Y tools','seismic',press('wsSegy')],
  'Compare',['Compare runs','compare',press('wsCompare')],['Linked sections','link',named('#wsResults','Linked sections')],['Capture baseline','camera',press('wsBaseline')],
  'Check',['Proof','check',()=>studioProof.open()],['Benchmarks','check',()=>openTool(5,detail(5,'Validation & speed'),'Benchmarks','check')],['Image quality','quality',press('openQuality')],['Spectrum','spectrum',()=>studioSpectrum.open()],['Trace QC','trace',press('traceQC')],['Attribute QC','fx',()=>openTool(5,detail(5,'Attribute QC'),'Attribute QC','fx')],['Model summary','summary',press('wsSummary')]],
 View:[
  'Layout',plane('quad','Four views','quad'),plane('trio','3D and sections','trio'),plane('space','3D only','space'),plane('split','Side by side','split'),plane('stack','Stacked','stack'),plane('seismic','Seismic only','seismic'),plane('earth','Earth only','earth'),
  'Panels',['Project tree','pane',treePane,treeShown],['Settings','gear',settingsPane,settingsShown],['History','time',()=>studioHistory.toggle(),()=>!!window.studioHistory?.shown],['Display settings','display',()=>displayPanel(),()=>displayShown()],['Focus mode','focus',press('bFocus')],['Dark colours','theme',dark,()=>root.dataset.theme==='dark'],
  'Design',...[['desk','Workspace','quad'],['original','Original','split'],['chain','Signal chain','flow'],['sheet','Single sheet','notes'],['block','Earth block','cube']].map(([k,t,ic])=>[t,ic,()=>changeDesign(k),()=>designs.now===k]),
  'Sections',['Move features','move',()=>choose(tool==='move'?'select':'move'),()=>tool==='move'],['Fit views','fit',fit],['Wiggle traces','wiggle',press('toggleWiggle'),toggled('toggleWiggle')],['Velocity overlay','earth',press('seisVpOverlay'),()=>by('seisVpOverlay').checked],['Reference grid','all',press('surveyGrid'),()=>by('surveyGrid').checked]],
 Help:[
  'Learn',['Assistant','chat',()=>studioAssistant.show(true)],['Help','help',press('studioHelpTab')],['All commands','all',press('wsCommands')],['A tour','help',()=>open('https://amham2018.github.io/SeisModel-Studio/tour.html','_blank','noopener')],['Privacy','check',()=>open('https://amham2018.github.io/SeisModel-Studio/privacy.html','_blank','noopener')],
  'Program',['Install and work offline','save',()=>studioInstall.open()],['Activity log','log',press('wsActivity')],['About','about',press('wsAbout')]]
};
const functions=window.studioFunctions=Object.fromEntries(Object.entries(menus).map(([k,a])=>[k,a.filter(Array.isArray)]));
// Noise that is added to the seismic: control, name.
const noiseKinds=[['noise','Random'],['bandNoise','Band-limited'],['swellNoise','Swell'],['interferenceNoise','Other vessels'],['surfaceNoise','Surface waves'],['groundRoll','Ground roll'],['scatterNoise','Scattered'],['machineNoise','Machinery'],['blendNoise','Blending'],['humNoise','Power line'],['coloredNoise','Coloured'],['linearNoise','Linear'],['burstNoise','Bursts'],['spikeNoise','Spikes'],['stripeNoise','Stripes']].filter(([id])=>by(id));

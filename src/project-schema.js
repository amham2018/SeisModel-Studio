// Source and recording settings of the wavelet.
const sourceDefaults={srcDepth:6,srcGhostR:95,srcRecDepth:8,srcRecDeep:0,srcRecR:95,srcVolume:250,srcPressure:2000,srcPeriod:100,srcBubbleAmp:15,srcBubbleCount:3,srcBubbleDecay:45,srcBubbleHigh:60,srcGuns:6,srcGunStep:3,srcLines:3,srcLineStep:8,srcSync:0.5,srcGroup:12.5,srcNatural:10,srcDamping:70,srcLowCut:3,srcLowSlope:18,srcHighCut:200,srcHighSlope:72,srcAngle:0,srcAzimuth:0,srcVelocity:1500,srcSea:0,srcGhost:'Off',srcRecGhost:'Off',srcReceiver:'Pressure',srcBubble:'Off',srcPeriodFrom:'Air gun',srcArray:'Off',srcSensor:'Off',srcFilter:'Off',srcFilterPhase:'Minimum phase',srcFinal:'As recorded',srcScale:'Peak = 1'};
// Forward modelling settings for projects saved without them.
const engineDefaults={engineAccuracy:'Balanced',engineDensity:'Constant',engineHigh:0,engineAngle:60,engineSmooth:0,enginePad:600,engineDims:'Each inline',engineOrder:'8',enginePML:'20',engineBackend:'Automatic',engineBase:'oneway',engineMigration:'oneway',psfKernel:'Band-limited',psfTilt:0,psfEdge:'Off',psfSize:6,psfBlur:0,illSpread:'Streamer, trailing left',illNear:150,illFar:6000,illMute:40,illExtra:3000,illGap:0,illGapAt:0,illAmp:'As recorded',engineThreshold:0,engineLateral:0,engineVertical:0,enginePeriod:0,engineRatio:0,engineStations:0,enginePoints:0,engineCourant:0,kirOblique:'On',kirSpread:'None',elDiffraction:'Off',elWave:'PP',elTime:'PP',elConversions:'On',rfMultiples:'All',rfTransmission:'On',rfSurface:0,rfSeabed:'Off',migVelocity:100,migSmooth:0,migAngle:0,migSpacing:0,migNoise:0,migRecord:'Padded',angleStack:'Off',angleFrom:5,angleTo:15};
// Isotropic defaults. Projects saved before anisotropy was added use them.
const anisoDefaults={anisoMode:'None',anisoSource:'Velocity range',anisoEps:.2,anisoDelta:.1,anisoVmin:1700,anisoVmax:4200,anisoLayers:'',anisoTiltMode:'Follow bedding',anisoTilt:30};
function normalizeProject(c){if(!c||typeof c!=='object'||Array.isArray(c))throw Error('Invalid project object');if(!Array.isArray(c.layers)||!c.layers.length||c.layers.some(a=>!Array.isArray(a)||![3,4].includes(a.length)))throw Error('Invalid layer schema');if(!['2D','3D'].includes(c.dim)||!['Time','Depth',undefined].includes(c.domain))throw Error('Invalid project domain or dimension');
 if(c.projectSchema!==undefined&&c.projectSchema!==1)throw Error('Unsupported project schema '+c.projectSchema+'. Open with a compatible release.');
 const issues=[];
 function collection(key,label,fields,valid){
  const values=c[key];
  if(values===undefined)return [];
  if(!Array.isArray(values))throw Error('Invalid '+key+' collection');
  values.forEach((o,i)=>{
   if(!o||!fields.every(k=>Number.isFinite(o[k]))||!valid(o))issues.push(label+' '+(i+1));
  });
  return values;
 }
 const nextBodies=collection('customBodies','Body',['x','y','z','rx','ry','rz','vp','rho'],b=>b.rx>0&&b.ry>0&&b.rz>0&&b.vp>0&&b.rho>0);
 const nextFaults=collection('customFaults','Fault',['x','y','strike','dip','throw','width'],b=>b.dip>=10&&b.dip<=90&&b.width>=0);
 if(issues.length)throw Error('Project unchanged. Invalid geometry or properties in '+issues.join(', '));
 if(c.objectCounts?.layers!==undefined&&c.objectCounts.layers!==c.layers.length)throw Error('Project layer count mismatch. Check the original file.');
 if(c.objectCounts&&(c.objectCounts.bodies!==nextBodies.length||c.objectCounts.faults!==nextFaults.length))throw Error('Project object count mismatch. Check the original file.');
 c.projectSchema=1;c.geoHistory??='';if(typeof c.geoHistory!=='string'||c.geoHistory.length>2000000)throw Error('Invalid geological history');c.layerShape??='';if(typeof c.layerShape!=='string'||c.layerShape.length>2000000)throw Error('Invalid layer shape');if(c.layerShape)layerShapeRead(c.layerShape);
 c.modelMethod??='convolution';c.eikonalStep??=40;c.eikonalShots??=41;c.rayCount??=5;c.rayAngle??=25;c.rayPad??=1500;c.rayOffsetMax??=0;c.rayAzimuth??=0;for(const [k,v] of Object.entries({...engineDefaults,...sourceDefaults}))c[k]??=v;c.stack='Post-stack';c.stage='Post-migration';c.nout=1;if(!c.domain)c.domain='Time';if(!c.geoMode)c.geoMode='seismic';for(const k of ['geoTransmission','geoTail','geoShadow','geoScatter','geoCavity'])c[k]??='off';c.geoPathQ??=0;c.wavePhaseType??='Standard';c.wavePhase??=0;for(const [k,v] of Object.entries(anisoDefaults))c[k]??=v;if(!['None','VTI','TTI'].includes(c.anisoMode)||!['Velocity range','By rock','Uniform','By layer','From grid'].includes(c.anisoSource)||!['Follow bedding','Constant'].includes(c.anisoTiltMode)||typeof c.anisoLayers!=='string')throw Error('Invalid anisotropy settings');c.geoCoda??=10;if(!c.dz)c.dz=5;c.lx??=(c.nx-1)*c.dx;c.ly??=Math.max(c.dy,(c.ny-1)*c.dy);c.x0??=500000;c.y0??=3000000;if(c.acq==='Land')c.water=0;return {c,nextBodies,nextFaults};}

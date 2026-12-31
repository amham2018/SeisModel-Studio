function ghostDelays(c){
 if(c.ghostGeometry!==1)return;
 if(!(c.ghostWaterVelocity>=1000&&c.ghostWaterVelocity<=2000))throw Error('Enter a ghost water velocity of 1000–2000 m/s.');
 for(const [key,label] of [['gunDepth','Gun'],['receiverDepth','Receiver']]){
  if(!(c[key]>=1&&c[key]<=250))throw Error(label+' depth must be 1–250 m.');
 }
 c.ghostDelay=2000*c.gunDepth/c.ghostWaterVelocity*Math.cos((c.fxGhostAngle||0)*Math.PI/180);
 c.receiverDelay=2000*c.receiverDepth/c.ghostWaterVelocity*Math.cos((c.fxGhostAngle||0)*Math.PI/180);
}
function effectsConfig(c){
 if(c.ghostGeometry!==undefined&&![0,1].includes(c.ghostGeometry))throw Error('Invalid ghost timing mode.');
 ghostDelays(c);
 for(const k of Object.keys(tuningFields).filter(k=>tuningFields[k][4]===1))if(c[k]!=null&&!Number.isInteger(c[k]))throw Error(k+" requires an integer");
 if(c.groundRoll&&!(c.fxRollFast>c.fxRollSlow&&c.fxRollHigh>c.fxRollLow))throw Error("Ground roll needs a fastest velocity above the slowest and a highest frequency above the lowest.");
 if(c.bandNoise&&!(c.fxBandHigh>c.fxBandLow))throw Error("Band noise needs a high cut above the low cut.");
 if(c.geoDiffVelocity>0&&c.geoDiffVelocity<300)throw Error("Diffraction velocity must be zero or at least 300 m/s.");
 c.elasticMode??="proxy";c.vsRule??="ratio";if(!["rock","ratio"].includes(c.vsRule))throw Error("Unknown S velocity rule");c.convertedInterfaces??="";if(c.surfAmpComp===undefined)c.surfAmpComp=Math.max(0,Math.min(100,Number(c.latBalance)||0),Math.min(100,Number(c.latLineBalance)||0));delete c.latBalance;delete c.latLineBalance;if(c.smileCount===undefined)c.smileCount=c.artifactCount??6;if(c.smileSpan===undefined)c.smileSpan=c.artifactSpan??900;for(let [k,d] of Object.entries(effectDefaults)){if(c[k]===undefined)c[k]=d;let [lo,hi]=effectBounds[k];if(!Number.isFinite(c[k])||c[k]<lo||c[k]>hi)throw Error('Invalid effect '+k+' (range '+lo+'–'+hi+')');}for(let k of ['multipleOrder','artifactCount','diffCount','karstCount','smileCount'])if(!Number.isInteger(c[k]))throw Error(k+' must be an integer');if(c.smilePolarity!==1&&c.smilePolarity!==-1)throw Error('Smile polarity must be +1 or −1');return c;}
function effectSettings(c){return {geoMode:c.geoMode??'seismic',...(c.geoMode==='custom'?Object.fromEntries(['geoTransmission','geoTail','geoShadow','geoScatter','geoCavity','geoPathQ','geoCoda'].map(k=>[k,c[k]])):{}),...Object.fromEntries(Object.keys(effectDefaults).map(k=>[k,c[k]??effectDefaults[k]]))};}

// Source and recording effects of the wavelet against closed forms.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=n=>readFileSync(new URL('../src/'+n,import.meta.url),'utf8');
const w=new Function(read('wavelets.js')+read('project-schema.js')+';return {waveValue,waveTable,waveHalf,waveSource,waveBubblePeriod,waveSourceActive,waveValidate,sourceDefaults}')();
const base={...w.sourceDefaults,wave:'Ricker',freq:40,srcScale:'Relative to pulse',domain:'Time',dt:1,layers:[]},ricker=t=>w.waveValue({wave:'Ricker',freq:40},t);
const off=(c,ref,label,limit=3e-3)=>{w.waveValidate(c);let e=0;for(let t=-.1;t<.5;t+=.0007)e=Math.max(e,Math.abs(w.waveValue(c,t)-ref(t)));assert(e<limit,label+' '+e);console.log(label.padEnd(44),e.toExponential(1));};
// Off means untouched.
assert.equal(w.waveSourceActive(base),false);assert.equal(w.waveValue(base,.003),ricker(.003));
// Ghosts are delayed, scaled copies.
off({...base,srcGhost:'On',srcDepth:9,srcGhostR:80},t=>ricker(t)-.8*ricker(t-.012),'Source ghost');
off({...base,srcGhost:'On',srcDepth:9,srcGhostR:80,srcAngle:60},t=>ricker(t)-.8*ricker(t-.006),'Source ghost at 60°');
off({...base,srcRecGhost:'On',srcRecDepth:15,srcRecR:100},t=>ricker(t)-ricker(t-.02),'Receiver ghost, pressure');
off({...base,srcRecGhost:'On',srcRecDepth:15,srcRecR:100,srcReceiver:'Vertical velocity'},t=>ricker(t)+ricker(t-.02),'Receiver ghost, velocity');
off({...base,srcRecGhost:'On',srcRecDepth:15,srcReceiver:'Dual sensor'},ricker,'Dual sensor has no ghost');
off({...base,srcGhost:'On',srcDepth:6,srcGhostR:90,srcRecGhost:'On',srcRecDepth:12,srcRecR:70},t=>ricker(t)-.9*ricker(t-.008)-.7*ricker(t-.016)+.63*ricker(t-.024),'Both ghosts');
{const n=400;off({...base,srcRecGhost:'On',srcRecDepth:6,srcRecDeep:30,srcRecR:100},t=>{let s=0;for(let k=0;k<n;k++)s+=ricker(t-(.008+.032*(k+.5)/n));return ricker(t)-s/n;},'Slanted cable averages depths');}
// Notches at n·v/(2d).
{const s=w.waveSource({...base,srcGhost:'On',srcDepth:7.5,srcGhostR:100});for(const f of [100,200])assert(Math.hypot(...s.at(f))<1e-9);assert(Math.abs(Math.hypot(...s.at(50))-2)<1e-9);}
{const s=w.waveSource({...base,srcGhost:'On',srcDepth:7.5,srcGhostR:100,srcSea:1}),r=Math.exp(-2*(2*Math.PI*100/1500)**2);assert(Math.abs(Math.hypot(...s.at(100))-(1-r))<1e-9,'Rough sea fills the notch');}
// Bubble: delayed pulses at multiples of the period, broadband limit.
{const c={...base,srcBubble:'On',srcPeriodFrom:'Entered',srcPeriod:90,srcBubbleAmp:40,srcBubbleCount:2,srcBubbleDecay:50,srcBubbleHigh:500};
 off(c,t=>ricker(t)+.4*ricker(t-.09)+.2*ricker(t-.18),'Bubble train',.03);
 const T=(v,d)=>w.waveBubblePeriod({...c,srcPeriodFrom:'Air gun',srcVolume:v,srcPressure:2000,srcDepth:d});assert(Math.abs(T(800,6)/T(100,6)-2)<1e-9);assert(T(100,12)<T(100,6));
 // Rayleigh-Willis with E = PV/(γ − 1): 250 in³, 2000 psi, 6 m.
 const E=2000*6894.757*250*1.6387064e-5/.4,P=101325+1025*9.81*6;assert(Math.abs(T(250,6)-1.14*1025**.5*E**(1/3)/P**(5/6))<1e-12);console.log('Bubble period of 250 in³ at 6 m'.padEnd(44),(1000*T(250,6)).toFixed(0)+' ms');}
// Arrays: direct sum over elements, and no effect at vertical take-off.
{const c={...base,srcArray:'On',srcGuns:5,srcGunStep:4,srcLines:2,srcLineStep:10,srcSync:0,srcGroup:0,srcAngle:35,srcAzimuth:30},s=w.waveSource(c);
 for(const f of [10,45,130]){let re=0;for(let i=0;i<5;i++)for(let j=0;j<2;j++)re+=Math.cos(2*Math.PI*f*Math.sin(35*Math.PI/180)*((i-2)*4*Math.cos(Math.PI/6)+(j-.5)*10*Math.sin(Math.PI/6))/1500)/10;assert(Math.abs(s.at(f)[0]-re)<1e-9);}
 off({...c,srcAngle:0},ricker,'Array at vertical take-off');}
// Sensor and filter: levels, slopes and causality.
{const s=w.waveSource({...base,srcSensor:'On',srcNatural:10,srcDamping:70});assert(Math.abs(Math.hypot(...s.at(10))-1/1.4)<1e-9);assert(Math.abs(Math.hypot(...s.at(1000))-1)<.01);assert(Math.abs(Math.hypot(...s.at(1))/Math.hypot(...s.at(2))-.25)<.02);}
{const c={...base,srcFilter:'On',srcLowCut:5,srcLowSlope:18,srcHighCut:80,srcHighSlope:48},s=w.waveSource(c);for(const f of [5,80])assert(Math.abs(Math.hypot(...s.at(f))-Math.SQRT1_2)<.01);assert(Math.abs(20*Math.log10(Math.hypot(...s.at(.5))/Math.hypot(...s.at(1)))+18)<.2);
 for(const extra of [{srcFilter:'On'},{srcFilter:'Off',srcSensor:'On'}]){const q={...c,...extra,wave:'Berlage',freq:30,waveRise:2,waveDecay:5};let early=0,all=0;for(let t=-1;t<1;t+=.0005){const v=w.waveValue(q,t)**2;all+=v;if(t<-.003)early+=v;}assert(early/all<1e-3,'Causal '+early/all);}
 const z={...c,srcFilterPhase:'Zero phase'};for(const t of [.005,.02])assert(Math.abs(w.waveValue(z,t)-w.waveValue(z,-t))<1e-3);console.log('Filter and sensor are causal');}
// Final phase, amplitude and rotation.
{const c={...base,srcGhost:'On',srcRecGhost:'On',srcBubble:'On'},peak=q=>{let p=0,at=0;for(let t=-.3;t<.6;t+=.0002){const v=Math.abs(w.waveValue(q,t));if(v>p){p=v;at=t;}}return [p,at];};
 assert(peak(c)[0]>1.2);const one=peak({...c,srcScale:'Peak = 1'});assert(Math.abs(one[0]-1)<.01);
 const zero={...c,srcFinal:'Zero phase',srcScale:'Peak = 1'};assert(Math.abs(peak(zero)[1])<3e-4);for(const t of [.004,.015])assert(Math.abs(w.waveValue(zero,t)-w.waveValue(zero,-t))<2e-3);
 assert(Math.abs(peak({...c,srcFinal:'Peak at zero time'})[1])<1.2e-3);}
for(const bad of [{srcGhost:'On',srcDepth:0},{srcBubble:'On',srcBubbleCount:2.5},{srcFilter:'On',srcHighCut:5,srcLowCut:9},{srcRecGhost:'On',srcRecDepth:5000}])assert.throws(()=>w.waveValidate({...base,...bad}),/Wavelet setup/);
console.log('Source signature checks passed');

import {readFileSync} from 'node:fs';
function phase2Run(html){
const lines=html.split('\n');
const line=n=>{const v=lines.find(x=>x.startsWith('function '+n+'('));if(!v)throw Error('Missing '+n);return v;};
const block=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);if(i<0||j<=i)throw Error('Missing block '+a);return html.slice(i,j);};
const code=[block('function elasticSolve(', 'function synth('),block('function sinc(', 'function updateWave('),block('function labFFT(', '/* Experimental bounded WebGPU'),line('labFFTSize'),block('function saAnalytic(', 'function labGassmann('),line('labGassmann'),line('labPercentile'),lines.find(x=>x.startsWith('const saGroups='))].join('\n');
const api=new Function(code+'\nreturn {earthShear,analyticalPhysicsTests,elasticCoefficients,psIntervalTime,psVerticalTime,waveValue,waveValidate,labGassmann,saComputeTrace,saGroups};')();
const passed=[];const near=(name,a,b,t=1e-9)=>{if(!Number.isFinite(a)||Math.abs(a-b)>t)throw Error(name+': '+a+' != '+b);passed.push(name);};
const rejects=(name,f)=>{let ok=false;try{f()}catch{ok=true}near(name,+ok,1);};
for(const name of api.analyticalPhysicsTests())passed.push(name);
near('Critical angle returns unsupported',+(api.elasticCoefficients(2000,1000,2,4000,2000,2.4,40)===null),1);
const grid={vpvs:2,importGrid:{nx:1,ny:1,nz:4,dz:100,values:[2000,3000,3000,4000]}};
const shear=api.psIntervalTime(grid,{x:0,y:0},0,300,0),pp=2*(100/2000+200/3000);
near('Multilayer PS',api.psVerticalTime(pp,0,shear),.35);
near('Multilayer OBN PS',api.psVerticalTime(pp+.4,300,shear),.55);
const marine={converted:1,importGrid:{nx:1,ny:1,nz:4,dz:100,values:[1500,2000,3000,3000],vsValues:[0,800,1500,1500]}};
near('Published Vs with water path',api.psIntervalTime(marine,{x:0,y:0},0,300,0),100/1500+100/800+100/1500);
near('Water shear velocity',api.earthShear(marine,{x:0,y:0},50,1500),0);near('Published shear velocity',api.earthShear(marine,{x:0,y:0},150,2000),800);
{const p=Math.sin(25*Math.PI/180)/1500,flux=(v,r)=>v?v*r*Math.sqrt(1-(p*v)**2):0;
 for(const [name,m] of [['Water over solid',[1500,0,1,1900,700,2]],['Solid over fluid',[2600,1200,2.2,1500,0,1]],['Fluid over fluid',[1500,0,1,1800,0,1.2]]]){
  const [v1,s1,r1,v2,s2,r2]=m,angle=Math.asin(p*v1)*180/Math.PI,q=api.elasticCoefficients(...m,angle),n=api.elasticCoefficients(...m,0);
  near(name+' energy',(q.pp**2*flux(v1,r1)+q.ps**2*flux(s1,r1)+q.tp**2*flux(v2,r2)+q.ts**2*flux(s2,r2))/flux(v1,r1),1,1e-8);
  near(name+' normal incidence',n.pp,(v2*r2-v1*r1)/(v2*r2+v1*r1));}}
const wave={wave:'Ricker',freq:25,domain:'Time',dt:2,layers:[[100,2500,2.2]]};
near('Ricker peak',api.waveValue(wave,0),1);
near('Ricker zero',api.waveValue(wave,1/(Math.sqrt(2)*Math.PI*25)),0);
near('Ricker symmetry',api.waveValue(wave,.01),api.waveValue(wave,-.01));
const ormsby={...wave,wave:'Ormsby',f1:5,f2:10,f3:40,f4:60};near('Ormsby normalization',api.waveValue(ormsby,0),1);
const klauder={...wave,wave:'Klauder',sweepLow:10,sweepHigh:60,sweepDuration:1};near('Klauder normalization',api.waveValue(klauder,0),1);near('Klauder support',api.waveValue(klauder,1.1),0);
near('Gaussian derivative antisymmetry',api.waveValue({...wave,wave:'Gaussian derivative'},.01),-api.waveValue({...wave,wave:'Gaussian derivative'},-.01));
api.waveValidate(wave);passed.push('Valid sampling');rejects('Nyquist rejection',()=>api.waveValidate({...wave,dt:20}));rejects('Invalid Ormsby order',()=>api.waveValidate({...ormsby,f2:2}));
const kd=10,km=37,phi=.2,k1=2.2,k2=.1,r1=1,r2=.2,rho=2.3,mu=8;
const bulk=kf=>kd+(1-kd/km)**2/(phi/kf+(1-phi)/km-kd/km**2);
const p={vp:Math.sqrt((bulk(k1)+4*mu/3)/rho),vs:Math.sqrt(mu/rho),rho,phi,km,k1,k2,r1,r2,sat:0};
let g=api.labGassmann(p);near('Gassmann identity Vp',g.vp,p.vp);near('Gassmann dry modulus',g.kdry,kd);
g=api.labGassmann({...p,sat:1});near('Gassmann gas bulk',g.bulk,bulk(k2));near('Gassmann gas density',g.rho,rho+phi*(r2-r1));near('Gassmann shear invariant',g.mu,mu);rejects('Invalid porosity',()=>api.labGassmann({...p,phi:0}));
const ns=64,c={nx:3,ny:3,ns,dx:10,dy:10,dt:4,domain:'Time'},arr=Float32Array.from({length:9*ns},(_,i)=>Math.sin(2*Math.PI*(i%ns)/16)),d={c,arr},o={w:8,lat:1,lag:3,freq:15.625,threshold:50};
const kinds=api.saGroups.flatMap(g=>g.items.map(a=>a.id));near('Catalog count',kinds.length,89);
for(const kind of kinds){const out=new Float32Array(arr.length);for(let y=0;y<3;y++)for(let x=0;x<3;x++)api.saComputeTrace(d,x,y,kind,o,out);near('Finite '+kind,+out.every(Number.isFinite),1);}
const val=(kind,a=arr)=>{const out=new Float32Array(a.length);api.saComputeTrace({...d,arr:a},1,1,kind,o,out);return out[4*ns+32];};
const flat=new Float32Array(arr.length).fill(2);near('Constant RMS',val('rms',flat),2);near('Constant mean',val('mean',flat),2);near('Constant variance',val('variance',flat),0);near('Identical semblance',val('coherence'),1,1e-6);near('Identical dip',val('dip'),0);near('Zero amplitude derivative',val('vertical',flat),0);
// Changing amplitude units must preserve phase and frequency, including with noise.
const quiet=new Float32Array(arr.length);
const noisy=arr.map((v,i)=>v+.04*Math.sin(i*1.713));
for(const kind of ['instfreq','weightedfreq','phase','cosphase','sinphase','instband','instq','polarity','tuning']){
 near('Silent '+kind,val(kind,quiet),0);
 for(const signal of [arr,noisy]){
  near('Amplitude scaling '+kind,val(kind,signal.map(v=>v*2**-50)),val(kind,signal),1e-6);
 }
}
const impulse=new Float32Array(arr.length);impulse[4*ns+29]=1;
near("No phase difference across a null",val("instfreq",impulse),0);
// Missing comparisons must not look like orthogonal traces.
near('Silent discontinuity',val('discontinuity',quiet),0);
const weak=arr.map(v=>v*2**-50);
for(const kind of ['corr','coherence','eigcoh','continuity'])near('Weak identical '+kind,val(kind,weak),1,1e-6);
const partial=weak.slice();
partial.fill(0,0,ns);
near('Skip silent neighbor',val('corr',partial),1);
near('Skip silent neighbor discontinuity',val('discontinuity',partial),0);
const spike=(delay,amp=1)=>Float32Array.from(arr,(_,i)=>i%ns===32+(Math.floor(i/ns)===4?0:delay)?amp:0);
near('Orthogonal discontinuity',val('discontinuity',spike(2)),.5);
near('Aligned two-sample offset',val('continuity',spike(2,2**-50)),1,1e-6);
near('Unaligned fault proxy',val('fault',spike(2,2**-50)),16/81,1e-6);
const reversed=weak.map((x,i)=>Math.floor(i/ns)===4?-x:x);
near('Reversed polarity discontinuity',val('discontinuity',reversed),1);
const dipping=Float32Array.from(arr,(_,i)=>i%ns===32+2*(Math.floor(i/ns)%3-1)?2**-50:0);
near("Low-amplitude inline dip",val("dip",dipping),2);
near("No crossline dip",val("crossdip",dipping),0);
// Eight aligned traces have energy 8, the isolated central event has energy 4.
// A seed on the strongest individual trace misses the dominant group entirely.
const boundary=(center,scale=1)=>Float32Array.from(arr,(_,i)=>{
 const t=Math.floor(i/ns);
 return t===center?(i%ns===30?2*scale:0):(i%ns===34?(t%2?-scale:scale):0);
});
near('Dominant group with isolated central reflection',val('eigcoh',boundary(4)),2/3,1e-6);
near('Dominant group after reordering and rescaling',val('eigcoh',boundary(0,2**-50)),2/3,1e-6);
near('Eigenstructure is polarity insensitive',val('eigcoh',reversed),1,1e-6);
near('Silent eigenstructure',val('eigcoh',quiet),0);
const surface=lagAt=>Float32Array.from(arr,(_,i)=>i%ns===32+lagAt(Math.floor(i/ns)%3-1,Math.floor(i/ns/3)-1)?1:0);
const flatEvent=surface(()=>0),angles=new Float32Array(arr.length);
for(let y=0;y<3;y++)for(let x=0;x<3;x++){
  api.saComputeTrace({...d,arr:flatEvent},x,y,'azimuth',o,angles);
  near('Flat azimuth '+x+','+y,angles[(y*3+x)*ns+32],0);
}
const plane=surface((x,y)=>-x+y);
near('Plane direction',val('azimuth',plane),135);
near('Plane slope',val('dipmag',plane),Math.SQRT2*.0004);
const saddle=surface((x,y)=>x*y);
near('Mixed curvature maximum',val('maxcurv',saddle),4e-5,1e-11);
near('Mixed curvature minimum',val('mincurv',saddle),-4e-5,1e-11);
near('Saddle determinant',val('gausscurv',saddle),-1.6e-9,1e-15);
// Depth samples are 2 m apart on 10 m by 20 m bins.
// z = -0.2 X + 0.1 Y and z = 0.01 X Y respectively (relative to center).
const depthCenter=(kind,samples)=>{
  const out=new Float32Array(samples.length);
  api.saComputeTrace({c:{...c,domain:'Depth',dz:2,dy:20},arr:samples},1,1,kind,o,out);
  return out[4*ns+32];
};
near('Depth plane slope',depthCenter('dipmag',plane),Math.sqrt(.05),1e-7);
near('Depth plane azimuth',depthCenter('azimuth',plane),153.434948823,1e-5);
near('Depth saddle maximum',depthCenter('maxcurv',saddle),.01);
near('Depth saddle minimum',depthCenter('mincurv',saddle),-.01);
near('Depth saddle Gaussian curvature',depthCenter('gausscurv',saddle),-.0001);
return passed;
}
const passed=phase2Run(readFileSync(new URL('../index.html',import.meta.url),'utf8'));
console.log(passed.join('\n'));console.log(passed.length+' checks passed');

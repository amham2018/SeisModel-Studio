/* Kind of data: gives a section the character of a real survey in one step. Every setting stays open for editing afterwards. */
const studioDataKinds=(()=>{
'use strict';
const K=studioKit,T=studioTraining,F=K.field,look=studioLook(()=>W.redraw(),{name:'Palette'});
// f: factor on the frequency of the earth. set: fixed settings. add: amounts that follow the strength. share: strength of an effect as a share of the signal, set by a measurement on the model. deep: depths in metres for a 25 Hz survey, smaller at higher frequency.
const marine={srcArray:'On',srcFilter:'On'},kinds=[
 ['clean','Clean synthetic','The wavelet and nothing else.',{}],
 ['modern','Modern marine, broadband','Slanted cable, ghosts and multiples largely removed, wide band, little noise.',{f:1.1,set:{...marine,srcGhost:'On',srcGhostR:35,srcFinal:'Zero phase',qFactor:900},deep:{srcDepth:7},share:{bandNoise:.18,multiples:.05,swellNoise:.06,stripeNoise:.04}}],
 ['old','Marine line of the 1980s','Narrow band, ghosts and bubble left in, multiples, migration swings and uneven gain.',{f:.75,set:{...marine,srcGhost:'On',srcRecGhost:'On',srcBubble:'On',srcBubbleAmp:22,qFactor:450,artifactCount:16},deep:{srcDepth:8,srcRecDepth:14},add:{gainJitter:12,latStripe:3},share:{bandNoise:.45,coloredNoise:.2,multiples:.3,internalMultiples:.12,swings:.1}}],
 ['shallow','Shallow water','Reverberations from a hard seabed, swell and another vessel.',{set:{...marine,srcGhost:'On',srcRecGhost:'On',qFactor:600},deep:{srcDepth:5,srcRecDepth:7},share:{waterMultiple:.45,multiples:.35,swellNoise:.15,interferenceNoise:.13,bandNoise:.2}}],
 ['salt','Deep water below salt','Patchy illumination, migration smiles, imaging noise and residual multiples.',{f:.9,set:{...marine,srcGhost:'On',srcGhostR:35,srcFinal:'Zero phase',qFactor:700,latLength:2500,smileCount:18,smileCurvature:-100},deep:{srcDepth:8},add:{latPatch:16,rdIllum:35},share:{smiles:.13,geoMigNoise:.22,multiples:.2,bandNoise:.12}}],
 ['nodes','Ocean-bottom nodes','Low frequencies, no receiver ghost, a light footprint of the sparse nodes.',{f:.95,set:{...marine,srcGhost:'On',srcFinal:'Zero phase',qFactor:900},deep:{srcDepth:6},add:{rdFoot:12},share:{bandNoise:.12,geoMigNoise:.14,multiples:.08,stripeNoise:.06}}],
 ['desert','Desert land, vibrators','Remains of ground roll and scattering, small statics and changing coupling.',{set:{srcArray:'On',srcGuns:4,srcGunStep:12.5,srcSensor:'On',srcFilter:'On',srcVelocity:1800,qFactor:500},add:{staticJitter:3,gainJitter:14},share:{linearNoise:.16,coloredNoise:.15,scatterNoise:.2,bandNoise:.4,internalMultiples:.2}}],
 ['mountain','Mountain front, dynamite','Large statics, patchy signal, dead traces and strong noise.',{f:.85,set:{srcSensor:'On',srcFilter:'On',qFactor:400,latLength:1500},add:{staticJitter:7,latPatch:14,deadTraces:3},share:{linearNoise:.18,coloredNoise:.3,scatterNoise:.28,bandNoise:.75,geoMigNoise:.3}}],
 ['site','Site survey, sparker','Bubble and ghosts, tow heave, machine noise and seabed multiples.',{f:1.2,set:{srcGhost:'On',srcRecGhost:'On',srcBubble:'On',srcBubbleAmp:30,srcFilter:'On'},deep:{srcDepth:2.5,srcRecDepth:2.5},add:{staticJitter:1.6},share:{swellNoise:.2,machineNoise:.25,multiples:.35,bandNoise:.3}}],
 ['merged','Old surveys merged','Line misties, stripes, phase and gain that change from place to place.',{f:.85,set:{...marine,srcGhost:'On',srcRecGhost:'On',qFactor:600,latLength:2000},deep:{srcDepth:7,srcRecDepth:10},add:{geoLineMistie:7,latStripe:8,latPatch:10,geoPhaseVar:70,rdFoot:12},share:{stripeNoise:.12,bandNoise:.3,multiples:.15}}]
];
const shared=[...new Set(kinds.flatMap(k=>Object.keys(k[3].share||{})))];
// Everything that any kind can set, switched off.
const off={noise:0,qFactor:0};for(const [,,,k] of kinds){for(const q in {...k.add,...k.share})off[q]=0;for(const q in {...k.set,...k.deep})if(!(q in off)&&typeof sourceDefaults[q]==='string')off[q]=sourceDefaults[q];else if(!(q in off)&&q in sourceDefaults)off[q]=sourceDefaults[q]}Object.assign(off,{latLength:800,smileCount:6,smileCurvature:100,artifactCount:6});
const base=c=>earthModels.recipes[earthModels.parse(c.importGrid?.benchmarkId)?.name]?.freq||base.of?.get(c.structure)||c.freq;
// Percent of each effect that gives as much energy as the signal, measured on 24 traces of the model.
const gauges=new WeakMap();
function gauge(c){
 let m=gauges.get(c);if(m)return m;m={};gauges.set(c,m);const n=24,f=base(c),clean={...c,modelMethod:'convolution',angleStack:'Off',...off,freq:f},at=Array.from({length:n},(_,i)=>Math.round((i+.5)/n*(c.nx-1))),a=at.map(i=>traceBlock(clean,i,i+1));let s=0,k=0;for(const t of a)for(const v of t)if(v){s+=v*v;k++}s=Math.sqrt(s/(k||1));
 for(const q of shared){const w={...clean,[q]:20};let e=0;at.forEach((i,j)=>{const t=traceBlock(w,i,i+1);for(let z=0;z<t.length;z++)e+=(t[z]-a[j][z])**2});e=Math.sqrt(e/(n*c.ns));m[q]=e>1e-9*s?20*s/e:0}return m;
}
function patch(key,strength,c,freq){const k=kinds.find(q=>q[0]===key)[3],s=strength/100,f=Number((freq||base(c)*(k.f||1)).toPrecision(3)),small=Math.min(1,25/f),p={...off,freq:f,...k.set};for(const [q,v] of Object.entries(k.add||{}))p[q]=Number((q==='staticJitter'||q==='geoLineMistie'?v*s*small:v*s).toFixed(2));for(const [q,v] of Object.entries(k.share||{}))p[q]=Number(Math.min(100,v*s*(gauge(c)[q]||0)).toFixed(2));for(const [q,v] of Object.entries(k.deep||{}))p[q]=Number(Math.max(.5,v*small).toFixed(2));if(p.srcFilter==='On'){p.srcLowCut=Number(Math.max(1,f*.12).toFixed(1));p.srcHighCut=Math.round(f*(key==='old'?2.2:3.2))}if(p.staticJitter||p.geoLineMistie)for(const q of ['staticJitter','geoLineMistie'])if(q in p)p[q]=Math.round(p[q]*10)/10;return p}
const W=K.dialog({id:'kindsWindow',title:'Kind of data',
 side:F.head('Make the section look like')+'<div id="dkList" class="dkKinds" role="listbox" aria-label="Kinds of data"></div>',
 view:F.slide('dkStrength','Strength (%)',{min:20,max:200,step:10,value:100}),
 main:'<div class="skPair skRow">'+F.plot('dkClean','Clean synthetic')+F.plot('dkKind','With the chosen character')+'</div><p id="dkText" class="skPlan" role="status"></p>',
 foot:F.button('dkApply','Use for my model',{main:true})+F.button('dkLike','Like my own data')});
let picked='modern',job=0,made=null,small=new Map();
// Up to 200 traces of the present line, by convolution with all effects of the kind.
function* traces(c,row,most){const step=Math.max(1,Math.ceil(c.nx/most)),n=Math.floor((c.nx-1)/step)+1,arr=new Float32Array(n*c.ns);for(let i=0;i<n;i++){const k=row*c.nx+i*step;arr.set(traceBlock(c,k,k+1),i*c.ns);yield (i+1)/n}return {arr,n,ns:c.ns,step}}
const alone=(key,strength)=>({...D.c,modelMethod:'convolution',angleStack:'Off',...patch(key,strength,D.c)});
const why=()=>!D?'Generate a model first.':'';
async function fill(){
 const me=++job,alive=()=>me===job&&W.box.open,c0=D.c,row=Math.min(c0.ny-1,num('iy')||0);if(made?.c!==c0){made={c:c0,row};small=new Map()}
 const want=async(key,strength,most)=>K.slices(traces(alone(key,strength),row,most),{alive});
 try{
  if(!gauges.has(c0)){W.say('Measuring the effects on this model…');await K.rest();gauge(c0)}
  if(!made.clean)made.clean=await want('clean',100,241);W.redraw();const s=Number($('dkStrength').value);if(made.at!==picked+s){made.kind=await want(picked,s,241);made.at=picked+s;W.redraw()}
  for(const [key] of kinds){if(small.has(key))continue;small.set(key,await want(key,100,84));thumb(key)}W.say('A quick view by convolution. The model keeps its own method.');
 }catch(e){if(e)W.say(e.message,true)}
}
function thumb(key){const v=small.get(key),cv=$('dkPic_'+key);if(!cv||!v)return;cv.width=v.n;cv.height=120;const g=cv.getContext('2d'),a=new ImageData(v.n,120),lut=paletteLUT(),l=K.strong(v.arr);for(let i=0;i<v.n;i++)for(let j=0;j<120;j++){const from=Math.floor(j*v.ns/120),to=Math.max(from+1,Math.floor((j+1)*v.ns/120));let m=0;for(let k=from;k<to;k++){const q=v.arr[i*v.ns+k];if(Math.abs(q)>Math.abs(m))m=q}const t=3*K.clip(Math.round(127.5+90*m/l),0,255),o=4*(j*v.n+i);a.data[o]=lut[t];a.data[o+1]=lut[t+1];a.data[o+2]=lut[t+2];a.data[o+3]=255}g.putImageData(a,0,0)}
$('dkList').replaceChildren(...kinds.map(([key,name,text])=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','option');b.dataset.kind=key;b.innerHTML='<canvas id="dkPic_'+key+'"></canvas><span></span>';b.lastChild.textContent=name;b.title=text;b.onclick=()=>{picked=key;W.redraw();fill()};b.ondblclick=()=>$('dkApply').click();return b}));
W.hooks.draw=()=>{
 $('dkStrengthAt').textContent=$('dkStrength').value+' %';for(const b of $('dkList').children)b.setAttribute('aria-selected',String(b.dataset.kind===picked));$('dkApply').disabled=!!why();const k=kinds.find(q=>q[0]===picked);$('dkText').textContent=why()||k[2]+' '+Math.round(patch(picked,100,D.c).freq*10)/10+' Hz.';
 const put=(id,title,v)=>{const c=made?.c,depth=c?.domain!=='Time',end=c?(c.ns-1)*(depth?c.dz:c.dt):1,f=K.plot(id,title,{x:[0,c?(c.nx-1)*c.dx/1000:1],y:[0,depth?end/1000:end],xlabel:'Distance (km)',ylabel:depth?'Depth (km)':'Two-way time (ms)',R:8});if(v)K.seismic(f,(i,j)=>v.arr[i*v.ns+j],v.n,v.ns,{level:K.strong(v.arr),look});else K.message(f,why()||'Calculating…');f.axes()};
 put('dkClean','Clean synthetic',made?.clean);put('dkKind',k[1],made?.at?.startsWith(picked)?made.kind:null);
};
let wait=0;W.hooks.input=e=>{if(e.target.id==='dkStrength'){W.redraw();clearTimeout(wait);wait=setTimeout(fill,250)}};W.hooks.open=()=>{if(!why())fill()};W.hooks.close=()=>{job++};
for(const id of ['dkClean','dkKind'])studioDisplays.add('#'+id,{name:'Kind of data',fields:look.fields});
async function use(key=picked,strength=Number($('dkStrength').value)){if(why())throw Error(why());const p=patch(key,strength,D.c);job++;W.say('Changing the model…');await K.apply(p);W.say(kinds.find(q=>q[0]===key)[1]+' is in the model. The Noise stage shows every setting.');return p}
W.click('dkLike',()=>{W.close();studioLike.open()});W.click('dkApply',async()=>{await use();W.close()});
// A kind for one training model. The seed settles it, and a frequency that already varies is kept.
function random(c,seed){const R=T.random(seed^0x51ed27),k=kinds[1+Math.floor(R()*(kinds.length-1))],own=(k[3].f||1)*c.freq,set=patch(k[0],50+80*R(),c,own*(.9+.2*R()));return {name:k[1],set}}
return {open:W.open,clean:()=>({...off}),use,patch,random,kinds:kinds.map(k=>k.slice(0,3)),box:W.box};
})();
window.studioDataKinds=studioDataKinds;

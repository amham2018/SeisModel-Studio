/* One place for wave-equation modelling: a line in 2D or a volume in 3D. Both windows share their settings and bring the model up to date before a run. */
const studioModelCurrent=()=>!!D&&!busy&&!liveDirty;
// Waits for the model, and generates it when nothing else will.
async function studioModelReady(cancelled){
 const wait=()=>new Promise(r=>setTimeout(r,60));let tries=0;
 while(!studioModelCurrent()){
  if(cancelled())return false;
  if(busy||largeProcessing||labJobActive||traceExportBusy){await wait();continue}
  if(regionalWorkspaceActive&&!regionalState.enabled)throw Error('Insert a regional seabed first.');
  if(tries++>2)throw Error('The model could not be generated. '+$('status').textContent);
  await generate();
 }
 return !cancelled();
}
const studioWaves=(()=>{
'use strict';
const by=id=>document.getElementById(id),windows={line:by('waveLab'),volume:by('waveVolume')},names={line:'2D line',volume:'3D volume'};let last='line';
// The same setting in both windows.
const pairs=[['waveMode','w3Mode'],['wavePhysics','w3Physics'],['waveSource','w3Source'],['waveQ','w3Q'],['waveSoft','w3Soft'],['waveQp','w3Qp'],['waveQs','w3Qs'],['waveSample','w3Sample'],['waveSZ','w3SZ'],['waveRZ','w3RZ']];
const tell=(id,type='input')=>by(id).dispatchEvent(new Event(type,{bubbles:true}));
function carry(way){
 const to=way==='volume'?1:0;
 for(const pair of pairs){const a=by(pair[1-to]),b=by(pair[to]);if(a.value===''||b.localName==='select'&&![...b.options].some(o=>o.value===a.value||o.textContent===a.value))continue;b.value=a.value}
 const free=['waveFree','w3Free'];by(free[to]).checked=by(free[1-to]).checked;
 if(to){tell('w3Mode')}else{tell('waveMode')}
}
function show(way){(way==='volume'?studioWaveVolume:studioWaveLab).open();last=way}
function change(way){const from=way==='volume'?'line':'volume';if(!windows[from].open){show(way);return}windows[from].close();show(way);if(!(way==='volume'?studioWaveVolume:studioWaveLab).busy)carry(way)}
function toggle(way){
 const row=document.createElement('div');row.className='wavesWay';row.setAttribute('role','group');row.setAttribute('aria-label','Line or volume');
 for(const k in names){const b=document.createElement('button');b.type='button';b.textContent=names[k];b.setAttribute('aria-pressed',String(k===way));b.onclick=()=>{if(k!==way)change(k)};row.append(b)}
 return row;
}
by('waveForm').before(Object.assign(document.createElement('div'),{id:'waveSide1'}));by('waveSide1').append(toggle('line'),by('waveForm'));by('w3Form').before(toggle('volume'));
by('waveLab').addEventListener('close',()=>{last='line'});by('waveVolume').addEventListener('close',()=>{last='volume'});
// Elastic waves without a fast GPU: the same shot on the line below it, with 3D amplitudes.
by('w3Line').onclick=async()=>{
 const x=by('w3X').value,y=Number(by('w3Y').value)||0,f=by('w3Freq').value,t=by('w3Record').value;change('line');by('waveShape').value='point';
 if(studioModelCurrent()&&D.c.ny>1)by('waveLine').value=D.c.il+D.c.step*Math.max(0,Math.min(D.c.ny-1,Math.round(y/D.c.dy)));
 for(const [id,v] of [['waveX',x],['waveFreq',f],['waveRecord',t]])if(v)by(id).value=v;
 tell('waveMode');
};
return {open(){show(last)},change};
})();
window.studioWaves=studioWaves;

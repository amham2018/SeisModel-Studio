/* Open any file: dropped on the program, chosen in File, or double-clicked on the computer. The content decides where it goes. */
const studioOpenAny=window.studioOpenAny=(()=>{
'use strict';
const K=studioKit,make=(t,o={},...k)=>{const n=Object.assign(document.createElement(t),o);n.append(...k);return n},wait=()=>new Promise(r=>setTimeout(r,60));
// Hands files to the import that already exists for them, in its own window.
async function hand(id,files,open){await open?.();await wait();const n=$(id),box=new DataTransfer();for(const f of n.multiple?files:files.slice(0,1))box.items.add(f);n.files=box.files;n.dispatchEvent(new Event('change',{bubbles:true}))}
const go={
 project:f=>hand('file',f),network:f=>hand('nnFile',f,()=>studioNets.open()),recipe:f=>hand('tdFile',f,()=>studioTrainingSet.open()),regional:f=>hand('regionalImport',f),
 section:f=>hand('rsFile',f,()=>studioSections.open()),volume:f=>hand('voFile',f,()=>studioVolume.open()),grid:f=>hand('rdImport',f,()=>studioMenu.run('Import grid')),
 wells:f=>hand('wlFiles',f,()=>studioWells.open()),tie:f=>hand('wtFile',f,()=>studioWellTie.open()),picture:f=>hand('piFile',f,()=>studioPicture.open()),
 surface:f=>hand('sfFile',f,()=>studioSurfaces.open()),faults:f=>hand('sfFaultFile',f,()=>studioSurfaces.open()),land:f=>hand('ldFile',f,()=>studioLand.open()),equation:f=>hand('eqFile',f,()=>studioEquations.open()),wavelet:f=>hand('waveFile',f)
};
const ways={
 project:['Open the project','The model, its settings and its data'],network:['Load the network','A neural network that was saved here'],recipe:['Load the recipe','The settings of a training set'],regional:['Regional horizon','Add it to the regional model'],
 section:['Real section','Compare it with the synthetic, pick horizons, use a network'],volume:['Real 3D volume','Compare every trace with the synthetic'],grid:['Earth model','The samples are velocities or properties'],
 wells:['Wells','Logs beside the model and in 3D'],tie:['Well tie','Find the wavelet and the time of this well'],picture:['Picture to earth','The colours become rocks'],
 surface:['Horizons or surfaces','Build layers between them'],faults:['Faults','Cut the layers with them'],land:['Land or sea floor','The height of the ground'],equation:['Wave equations','Text for the equation engine'],wavelet:['Wavelet','One number, or time and number, in each line']
};
/* What a file is: the ways it may be used, the likely one first. */
async function look(f){
 const n=f.name.toLowerCase(),end=n.slice(n.lastIndexOf('.')+1);if(!f.size)throw Error(f.name+' is empty.');
 if(['sgy','segy'].includes(end)){const h=await realSection.open(f);let volume=false;try{volume=(await realSection.scan(h,{il:189,xl:193,x:181,y:185},()=>{})).volume}catch{}const note=h.count.toLocaleString('en')+' traces of '+h.ns+' samples';return {ways:volume?['volume','section','grid']:['section','grid'],note,ask:true}}
 if(['npy','bin'].includes(end))return {ways:['grid']};if(end==='las')return {ways:['wells','tie'],ask:true};
 if(/^image\//.test(f.type)||['png','jpg','jpeg','webp','gif','bmp','svg'].includes(end))return {ways:['picture']};
 if(['ts','pl'].includes(end))return {ways:['surface','faults'],ask:true};if(end==='grd')return {ways:['surface','land'],ask:true};
 if(end==='seismodel')return {ways:['project']};
 if(f.size>3e8)throw Error(f.name+': this kind of file is not known.');
 if(end==='json'){if(f.size>6e7)return {ways:['project']};let q;try{q=JSON.parse(await f.text())}catch{throw Error(f.name+' is damaged. It is not complete JSON.')}if(q?.format==='seismodel-network')return {ways:['network']};if(q?.reference&&q.unit)return {ways:['regional']};if(q?.training_set)return {ways:['recipe']};return {ways:['project']}}
 const head=(await f.slice(0,20000).text()).replace(/^\uFEFF/,'');if(/\u0000/.test(head))throw Error(f.name+': this kind of file is not known. SEG-Y files end in .sgy or .segy.');
 if(/^\s*~\s*V/im.test(head.slice(0,2000)))return {ways:['wells','tie'],ask:true};
 if(/d[xzt]\s*\(|^\s*\w+\s*'{1,2}\s*=|∂|dt2|laplace/im.test(head)&&/=/.test(head))return {ways:['equation']};
 const rows=head.split(/\r?\n/).slice(0,-1).map(l=>l.trim()).filter(l=>l&&!/^[#!@*\/%]/.test(l)).map(l=>l.split(/[\s,;]+/).map(Number)).filter(l=>l.length&&l.every(Number.isFinite)),most=rows.length?rows.map(r=>r.length).sort((a,b)=>a-b)[rows.length>>1]:0;
 if(most>=3)return {ways:['surface','land','faults'],ask:true,note:'Columns of numbers'};if(most)return {ways:['wavelet','land'],ask:true,note:'One or two numbers in each line'};
 throw Error(f.name+': no import knows this file. Known are projects, SEG-Y, NumPy, LAS wells, pictures, points and surfaces, wavelets and equations.');
}
const W=K.dialog({id:'openAnyWindow',title:'Open a file',main:'<div id="oaFiles"></div><div id="oaWays"></div>',foot:K.field.button('oaChoose','Choose files…',{main:true})+K.field.file('oaFile','')});
$('oaFile').removeAttribute('accept');
function offer(files,d){$('oaFiles').replaceChildren(make('h3',{textContent:files.length>1?files.length+' files':files[0].name}),make('p',{textContent:(d.note?d.note+'. ':'')+'What is it for?'}));$('oaWays').replaceChildren(...d.ways.map((k,i)=>make('button',{type:'button',className:i?'':'oaFirst',onclick:W.guard(async()=>{W.close();await go[k](files)})},make('b',{textContent:ways[k][0]}),make('span',{textContent:ways[k][1]}))));W.open();$('oaWays').firstChild.focus()}
const empty=()=>{$('oaFiles').replaceChildren(make('h3',{textContent:'Drop a file here, or anywhere in the program'}),make('p',{textContent:'The program looks at the content and takes it to the right place.'}));$('oaWays').replaceChildren(...[['project'],['section'],['volume'],['grid'],['wells'],['picture'],['surface'],['equation'],['network']].map(([k])=>make('div',{className:'oaKind'},make('b',{textContent:ways[k][0].replace(/^(Open|Load) the (.)/,(_,a,b)=>b.toUpperCase())}),make('span',{textContent:{project:'.seismodel, .json',section:'.sgy, .segy',volume:'.sgy, .segy',grid:'.sgy, .npy, .bin',wells:'.las',picture:'.png, .jpg and other pictures',surface:'.txt, .dat, .xyz, .csv, .ts, .grd',equation:'.txt',network:'.json'}[k]}))))};
async function take(list){
 const files=[...list];if(!files.length)return;const d=await look(files[0]);if(files.length>1){const same=files[0].name.split('.').pop().toLowerCase();if(files.some(f=>f.name.split('.').pop().toLowerCase()!==same))throw Error('Drop files of one kind at a time.')}
 W.say('');if(d.ask&&d.ways.length>1)return offer(files,d);if(W.box.open)W.close();await go[d.ways[0]](files);$('status').textContent=files[0].name+': '+ways[d.ways[0]][0].toLowerCase()+'.';
}
const safe=async l=>{try{await take(l)}catch(e){empty();W.open();W.say(e.message,true)}};
W.files('oaChoose','oaFile',take);W.hooks.close=()=>{};
/* Dropping */
const veil=make('div',{id:'oaVeil',hidden:true,textContent:'Drop it. The program knows where it belongs.'});document.body.append(veil);let depth=0;const files=e=>[...e.dataTransfer?.types||[]].includes('Files'),hide=()=>{depth=0;veil.hidden=true;veil.matches(':popover-open')&&veil.hidePopover()};veil.setAttribute('popover','manual');
addEventListener('dragenter',e=>{if(!files(e))return;depth++;veil.hidden=false;if(!veil.matches(':popover-open'))veil.showPopover()});addEventListener('dragleave',e=>{if(files(e)&&--depth<=0)hide()});
addEventListener('dragover',e=>{if(files(e)){e.preventDefault();e.dataTransfer.dropEffect='copy'}});addEventListener('drop',e=>{const on=files(e);hide();if(!on||e.defaultPrevented)return;e.preventDefault();safe(e.dataTransfer.files)},false);document.addEventListener('drop',hide,true);
/* A double click on a file, when the program is installed */
window.launchQueue?.setConsumer(async p=>{if(!p.files?.length)return;const l=await Promise.all(p.files.map(h=>h.getFile()));await K.ready();safe(l)});
return {open(){empty();W.say('');W.open()},take,look,box:W.box};
})();

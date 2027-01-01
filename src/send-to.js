/* Send to: any section or velocity the program holds goes straight into another tool. */
const studioSend=window.studioSend=(()=>{
'use strict';
const K=studioKit,T=studioStore,make=(t,o={},...k)=>{const n=Object.assign(document.createElement(t),o);n.append(...k);return n};
const W=K.dialog({id:'sendWindow',title:'Send to',main:'<div id="snWhat"></div><div id="snWays" class="snWays"></div>'});let held=null;
/* One form for everything: {name, n, rows, x:[from,to] in m, z:[from,to], unit:'m'|'ms', rock, a} */
async function stored(it){return {id:it.id,it,name:it.name,n:it.n,rows:it.rows,lines:it.lines,x:it.x,y:it.y,z:it.z,unit:it.unit,rock:!!it.rock,lo:it.lo,hi:it.hi,a:await T.section(it,Math.round((it.place??.5)*(it.lines-1)))}}
function shown(){
 const r=window.studioResults?.shown,own=r&&studioResults.of(r),it=own?.stored&&T.list.find(i=>i.id===own.stored);if(it)return stored(it);
 const p=r&&studioResults.panels?.find(q=>!q.pixel&&q.w>1&&q.h>=16);
 if(!p){if(!D)throw Error('Generate a model first.');const s=studioNets.section('model');return {id:'model',name:'Seismic of the model',n:s.nx,rows:s.ns,lines:1,x:[0,s.wide],z:[0,(s.ns-1)*s.step],unit:s.deep?'m':'ms',a:s.a}}
 const a=new Float32Array(p.w*p.h);for(let i=0;i<p.w;i++)for(let j=0;j<p.h;j++){const v=p.get(i,j);a[i*p.h+j]=Number.isFinite(v)?v:0}
 const km=/\(km\)/,scale=km.test(p.xlabel||'')?1000:1,down=km.test(p.ylabel||'')||/\(s\)/.test(p.ylabel||'')?1000:1;let x=[p.x?.(0)*scale,p.x?.(p.w-1)*scale],z=[p.y?.(0)*down,p.y?.(p.h-1)*down];if(!(x[1]>x[0])||!/\((m|km)\)/.test(p.xlabel||''))x=[0,(p.w-1)*(p.sx>0?p.sx:25)];if(!(z[1]>z[0]))throw Error('This picture has no even vertical axis.');
 return {id:r,panel:p,name:own?.name||p.title||'Result',n:p.w,rows:p.h,lines:1,x,z,unit:/depth|\(k?m\)/i.test(p.ylabel||'')?'m':'ms',a};
}
// As a real section of the project: horizons, well tie, networks and the comparison with the synthetic all read those.
function real(q){
 const source='Made here: '+q.name+', '+q.id,old=studioSections.list.find(s=>s.source===source.slice(0,200));if(old)return old;const step=(q.z[1]-q.z[0])/(q.rows-1),s=studioSections.add({n:q.n,ns:q.rows,step,t0:q.z[0],values:q.a,xy:null},{name:q.name,source,domain:q.unit==='m'?'Depth':'Time'});
 const c=D?.c;if(c){s.place.start=q.x[0];s.place.spacing=Number(((q.x[1]-q.x[0])/(q.n-1)).toFixed(3))}return s;
}
/* A velocity becomes the model. Density follows Gardner, and the S velocity the rule of the earth editor. */
async function earth(q){
 if(busy)throw Error('Wait until the present calculation is ready.');if(q.unit!=='m')throw Error('A velocity in time cannot be used as an earth.');if(!(q.lo>=300&&q.hi<=9000))throw Error('These values are no velocities in m/s.');
 const ny=q.lines||1,n=q.n*ny*q.rows,values=q.it?new Float32Array(await q.it.blob.arrayBuffer()):q.a.slice(),dz=Number(((q.z[1]-q.z[0])/(q.rows-1)).toFixed(6)),dx=Number(((q.x[1]-q.x[0])/(q.n-1)).toFixed(6)),dy=ny>1?Number(((q.y[1]-q.y[0])/(ny-1)).toFixed(6)):dx;
 const rhoValues=new Float32Array(n);for(let i=0;i<n;i++)rhoValues[i]=Math.abs(values[i]-1500)<30?1:Math.max(1.6,Math.min(3.2,.31*values[i]**.25));const g={name:q.name.slice(0,80),nx:q.n,ny,nz:q.rows,dx,dy,dz,rho:2.2,units:'m/s',values,rhoValues,size:values.byteLength};
 if(crypto.subtle)g.sha256=[...new Uint8Array(await crypto.subtle.digest('SHA-256',values))].map(b=>b.toString(16).padStart(2,'0')).join('');
 if(regionalWorkspaceActive){$('chooseInspired').click();await new Promise(r=>setTimeout(r,200))}studioUseGrid(g);for(let k=0;k<2400&&(!D||busy||liveDirty||D.c.importGrid!==g);k++)await new Promise(r=>setTimeout(r,50));if(D?.c.importGrid!==g)throw Error($('status').textContent||'The model was not built.');window.studioResults?.show?.(null);$('status').textContent=g.name+' is the model now. Undo returns to the one before.';
}
const figure=async q=>studioFigure.open([q.panel||await T.panel({...q,place:0,lines:1,lo:q.lo??0,hi:q.hi??1,peak:K.strong(q.a),blob:new Blob([q.a]),title:q.name})]);
studioSpectrum.register('sendWindow',()=>held&&!held.rock?[{name:held.name,data:held.a,w:held.n,h:held.rows,step:(held.z[1]-held.z[0])/(held.rows-1),depth:held.unit==='m',section:true,velocity:D?studioSpectrum.speed?.(D.c):undefined}]:[]);
const ways=q=>q.rock?[
 ['My model','The velocity becomes the earth. Make seismic from it, shoot it, change it',()=>earth(q)],['Model and wave equation','Use it, then shoot it',async()=>{await earth(q);studioWaves.open()}],['Model and earth editor','Use it, then draw on it',async()=>{await earth(q);studioEarthEdit.open()}],['Figure for a paper','Beside other panels, as PNG, PDF or SVG',()=>figure(q)]]
 :[['Neural networks','Clean it, find the salt, or see soft and hard beds',()=>{const s=real(q);studioNets.open();studioNets.choose('real:'+s.id)}],['Section to earth','Build an earth that gives this section',()=>{const s=real(q);return studioSectionEarth.open({...studioNets.section('real:'+s.id)})}],
 ['Real sections','Pick horizons, tie a well, compare it with the synthetic',()=>{studioSections.open(real(q).id)}],['Spectrum','Frequencies, over windows that you draw',()=>studioSpectrum.open(W.box),true],['Figure for a paper','Beside other panels, as PNG, PDF or SVG',()=>figure(q)],...(q.it?[['Compare','Beside other saved results',()=>{studioGallery.open('');studioGallery.choose([q.id]);}]]:[])];
function offer(q){
 held=q;$('snWhat').replaceChildren(make('h3',{textContent:q.name}),make('p',{textContent:q.n+' traces of '+q.rows+' samples, '+(q.rock?'velocity':'seismic')+' in '+(q.unit==='m'?'depth':'time')+(q.lines>1?'. Of a volume, its line on view is sent'+(q.rock?', and the whole volume as a model.':'.'):'.')}));
 $('snWays').replaceChildren(...ways(q).map(([t,d,run,stay],i)=>make('button',{type:'button',className:i?'':'oaFirst',onclick:W.guard(async()=>{if(!stay)W.close();await run()})},make('b',{textContent:t}),make('span',{textContent:d}))));W.open();$('snWays').firstChild.focus();
}
async function straight(q,to){const w=ways(q).find(([t])=>t===to);if(!w)throw Error('A '+(q.rock?'velocity':'section')+' cannot be sent there.');held=q;if(w[3]){offer(q);await w[2]()}else await w[2]()}
const safe=f=>async(...a)=>{try{await f(...a)}catch(e){$('status').textContent=e.message}};
return {stored:safe(async it=>offer(await stored(it))),shown:async to=>{if(to)return straight(await shown(),to);await safe(async()=>offer(await shown()))()},real,earth,box:W.box,get held(){return held}};
})();

/* Section to earth: a real line, a result or the line of a model becomes a new earth that can be shot. */
const studioSectionEarth=window.studioSectionEarth=(()=>{
'use strict';
const S=sectionEarth,K=studioKit,F=K.field,fmt=K.fmt;let s=null,net=null,made=null,sea=null,job=0,timer=0;
const W=K.dialog({id:'sectionEarthWindow',title:'Section to earth',
 side:F.grid(F.choice('seFrom','Section',[['model','This line of my model']],{wide:true}),F.number('seWide','Length of the line (km)',5,{min:.1,max:500}))+F.head('Velocity')+F.grid(F.number('seTop','At the sea floor or surface (m/s)',1900,{min:1450,max:5000}),F.number('seGrow','More with every metre (1/s)',.6,{min:0,max:2}),F.number('seBeds','Strength of the beds (%)',8,{min:1,max:40}))+F.tick('seWet','Water above the first strong reflection',true)+F.tick('seSalt','Salt where the network finds it',true)+F.grid(F.number('seCut','Sure of salt by (%)',60,{min:5,max:95}),F.number('seSaltV','Velocity of salt (m/s)',4500,{min:3000,max:6000}))+F.head('Fit')+F.grid(F.number('seFit','Steps to fit the section',15,{min:0,max:60}))+'<p>A section has no slow trend of velocity, so the trend is yours. Wells or a velocity analysis tell it.</p>',
 main:'<div id="sePics">'+F.plot('seIn','The section')+F.plot('seVp','Velocity of the new earth')+F.plot('seSyn','Synthetic of the new earth')+'</div><p id="seText" class="skPlan" role="status"></p>',
 foot:F.button('seUse','Use as my model',{main:true})+F.button('seShoot','Use and shoot waves')+F.button('seEdit','Use and edit')+F.button('seCompare','Use and compare with the section')});
const num=id=>K.read(id),clean=()=>{made=null;buttons()},buttons=()=>{for(const k of ['seUse','seShoot','seEdit'])$(k).disabled=!made;$('seCompare').hidden=!s?.real;$('seCompare').disabled=!made};
function inputs(v){const old=v||$('seFrom').value;$('seFrom').replaceChildren(...studioNets.inputs().map(([k,t])=>new Option(t,k)));$('seFrom').value=old;if(!$('seFrom').value)$('seFrom').value='model'}
async function read(given){
 const me=++job;clean();net=null;s=given||studioNets.section($('seFrom').value);if(s.step===undefined)Object.assign(s,{step:s.y(1)-s.y(0),t0:s.y(0),deep:/depth/i.test(s.ylabel),wide:/km/.test(s.xlabel)?1000*(s.x(s.nx-1)-s.x(0)):25*(s.nx-1)});if(!(s.step>0))throw Error('This section has no even vertical axis.');if(/\(km\)/.test(s.ylabel)||/\(s\)/.test(s.ylabel))Object.assign(s,{step:1000*s.step,t0:1000*s.t0});
 $('seWide').value=+(s.wide/1000).toFixed(3);W.say('The network looks for soft and hard beds…');W.redraw();const bed=await studioNets.answer('impedance',s);if(me!==job)return;W.say('The network looks for salt…');const salt=await studioNets.answer('salt',s);if(me!==job)return;
 const k=1/S.rms(bed.y);net={bed:bed.y.map(v=>v*k),salt:salt.y,per:bed.per};s.per=bed.per;sea=S.seabed(s.a,s.nx,s.ns,s.per);await make();
}
async function make(){
 if(!net)return;const o={bed:net.bed,salt:$('seSalt').checked?net.salt:null,cut:num('seCut')/100,sea:$('seWet').checked?sea:null,v0:num('seTop'),k:num('seGrow'),contrast:num('seBeds')/100,saltV:num('seSaltV'),fit:num('seFit')};W.say('Building the earth…');await K.rest();const t=performance.now();made=S.build(s,o);made.hz=hz();made.grid=S.grid(s,made,{wide:1000*num('seWide'),hz:made.hz});made.error=check();W.say('Built in '+fmt((performance.now()-t)/1000,2)+' s.');buttons();W.redraw();
}
// Frequency of the waves, from the samples in a cycle.
function hz(){if(!s.deep)return 1000/(s.per*s.step);let v=0;for(const q of made.vp)v+=q;return v/made.vp.length/(2*s.per*s.step)}
// With a model as input the true velocity is known.
function check(){const c=s.model;if(!c)return null;const g=made.grid,q=studioEquations.rocks({c,y:s.row,from:0,width:(c.nx-1)*c.dx,depth:(g.nz-1)*g.dz},g.nx,g.nz,['vp']).vp;let e=0;for(let i=0;i<q.length;i++)e+=Math.abs(g.values[i]-q[i])/q[i];return e/q.length}
const later=()=>{clearTimeout(timer);timer=setTimeout(W.guard(make),200)};
W.hooks.draw=()=>{
 const ax=s&&{x:[0,num('seWide')],y:[s.t0,s.t0+(s.ns-1)*s.step],xlabel:'Distance (km)',ylabel:s.deep?'Depth (m)':'Two-way time (ms)'},none={x:[0,1],y:[0,1]};
 const pic=(id,t,a)=>{const f=K.plot(id,t,ax||none);if(!a)return K.message(f,s?'':'Choose a section.');K.seismic(f,(i,j)=>a[i*s.ns+j],s.nx,s.ns,{level:K.strong(a)});return f};
 const f=pic('seIn','The section: '+(s?.name||''),s?.a);if(f&&sea&&$('seWet').checked)K.curve(f,s.nx,i=>i*ax.x[1]/(s.nx-1),i=>s.t0+sea[i]*s.step,'#0a8a5b',2);f?.axes();pic('seSyn','Synthetic of the new earth',made?.syn)?.axes();
 const g=made?.grid,v=K.plot('seVp','Velocity of the new earth (m/s)',g?{x:[0,num('seWide')],y:[0,(g.nz-1)*g.dz],xlabel:'Distance (km)',ylabel:'Depth (m)'}:none);if(g){const [lo,hi]=K.range(g.values);K.cells(v,g.nx,g.nz,(i,j)=>K.earthy((g.values[i*g.nz+g.nz-1-j]-lo)/(hi-lo||1)),true);v.axes();K.scale(v,lo,hi,K.earthy)}else K.message(v,s?'Calculating…':'');
 $('seText').textContent=made?'The synthetic of this earth agrees with the section by '+Math.round(100*made.match)+' %. '+(made.error!==null&&made.error!==undefined?'The true earth is known here: the velocity is off by '+fmt(100*made.error,2)+' % on average. ':'')+'Waves of about '+fmt(made.hz,2)+' Hz. The trend of velocity and the strength of the beds are your choice, so depths follow them.':'';
};
async function use(then){if(!made)return;if(busy)throw Error('Wait until the present calculation is ready, or press Stop.');const id=s.real,out={...made.grid,name:'Earth from '+(s.model?'my section':s.name),units:'m/s',size:made.grid.values.byteLength};if(crypto.subtle)out.sha256=[...new Uint8Array(await crypto.subtle.digest('SHA-256',out.values))].map(b=>b.toString(16).padStart(2,'0')).join('');
 if(!$('chooseInspired').disabled&&$('chooseInspired').getAttribute('aria-pressed')==='false')$('chooseInspired').click();$('freq').value=Math.max(Number($('freq').min)||1,Math.min(Number($('freq').max)||200,Math.round(made.hz)));$('engineDensity').value='Model';studioUseGrid(out);await K.rest();W.close();await K.ready();if(then==='shoot')studioWaves.open();if(then==='edit')await studioEarthEdit.open();if(then==='compare'){studioSections.choose(id);studioSections.open()}}
W.click('seUse',()=>use());W.click('seShoot',()=>use('shoot'));W.click('seEdit',()=>use('edit'));W.click('seCompare',()=>use('compare'));
W.hooks.change=e=>{if(e.target.id==='seFrom')W.guard(()=>read())();else later()};W.hooks.close=()=>{job++};
async function open(given){inputs(given?given.real?'real:'+given.real:given.model?'model':'view':null);W.open();await W.guard(()=>read(given))()}
return {open,use,read,make,get made(){return made},get section(){return s},box:W.box};
})();

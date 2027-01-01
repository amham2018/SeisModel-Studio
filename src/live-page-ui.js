/* Interactive page window: choose what goes in, see it work, save one file to mail, to put on a site or beside a paper. */
const studioPage=window.studioPage=(()=>{
'use strict';
const K=studioKit,F=K.field,R=earthModels.rocks;let url='',text='',job=0;
const W=K.dialog({id:'pageWindow',title:'Interactive page',
 side:F.head('Page')+F.grid(F.text('ipTitle','Title','',{max:120,wide:true}),F.text('ipAuthor','Authors','',{max:160,wide:true}))+'<label class="wide">Text<textarea id="ipText" rows="4" maxlength="3000"></textarea></label>'+F.head('What it holds')+'<div id="ipList"></div>'+F.tick('ipAll','Every line of the volume',true,{hint:'Up to 60 lines, a little coarser'})+F.head('Look')+F.grid(F.choice('ipLook','Colours',[['light','Light'],['dark','Dark']]),F.choice('ipMode','Opens with',[['side','Two panels'],['swipe','Swipe']]))+F.tick('ipLink','Link that opens this model',true,{hint:'Readers can open your model in the program and change it'})+F.button('ipMake','Show the page',{main:true})+F.note('ipNote'),
 main:'<iframe id="ipView" title="The page" sandbox="allow-scripts"></iframe>',foot:F.button('ipSave','Save the page (HTML)',{main:true})});
const signed=()=>paletteLUT(),earthLut=()=>Array.from({length:256},(_,i)=>[...velocityColor(1500+4000*i/255)].slice(0,3)).flat(),own=f=>Array.from({length:256},(_,i)=>f(i/255)).flat().map(Math.round);
function contents(){
 const c=D?.c,l=[];if(c){l.push(['vp','P velocity',true],['rho','Density',false],['vs','S velocity',false],['ai','Impedance',false]);if(c.importGrid?.rocks)l.push(['rock','Rocks',true]);l.push(['seismic','Seismic of the model',true])}
 studioResults.all().forEach((r,i)=>{if(r.panels().some(p=>!p.pixel))l.push(['result:'+i,r.name,r.id===studioResults.shown])});return l;
}
function list(){const had=new Map([...$('ipList').querySelectorAll('input')].map(n=>[n.value,n.checked]));$('ipList').replaceChildren(...contents().map(([v,t,on])=>{const a=document.createElement('label'),n=document.createElement('input');a.className='rsTick';n.type='checkbox';n.value=v;n.checked=had.get(v)??on;a.append(n,' '+t);return a}));$('ipAll').closest('label').hidden=!(D?.c.ny>1)}
async function build(){
 if(!D||busy||liveDirty)throw Error('Wait until the model is up to date.');const me=++job,c=D.c,on=[...$('ipList').querySelectorAll('input:checked')].map(n=>n.value);if(!on.length)throw Error('Choose at least one thing to show.');const row=c.ny>1?K.clip(Math.round(num('iy')||0),0,c.ny-1):0,all=c.ny>1&&$('ipAll').checked,n=all?Math.min(60,c.ny):1,rowOf=l=>n>1?Math.round(l*(c.ny-1)/(n-1)):row,line=n>1?Math.round(row/(c.ny-1)*(n-1)):0,panels=[];let rocks;$('ipMake').disabled=true;
 try{
  for(const k of on){W.say('Packing '+(panels.length+1)+' of '+on.length+'…');await K.rest();if(me!==job)return;const i=['vp','vs','rho','ai'].indexOf(k);
   if(i>=0)panels.push(await livePage.panel({vp:'P velocity',vs:'S velocity',rho:'Density',ai:'Impedance'}[k],n,l=>studioFigure.earth(i,rowOf(l)),{lut:earthLut(),earth:true}));
   else if(k==='rock'){const g=c.importGrid,w=Math.min(c.nx,1400),names=[...R].map(r=>r==='Unnamed rock'?'':r.replace('CO2','CO₂'));rocks=panels.length;panels.push(await livePage.panel('Rocks',n,l=>({w,h:g.nz,get:(x,j)=>g.rocks[(Math.min(g.ny-1,rowOf(l))*g.nx+Math.round(x*(g.nx-1)/Math.max(1,w-1)))*g.nz+j],x0:0,x1:(c.nx-1)*c.dx,y0:0,y1:g.nz*g.dz,ux:'m',uy:'m',xl:'Distance',yl:'Depth'}),{lut:R.flatMap((_,r)=>studioEarthLibrary.color(r).map(v=>Math.round(255*v))).concat(new Array(768).fill(0)).slice(0,768),names,earth:true}))}
   else if(k==='seismic')panels.push(await livePage.panel('Seismic',n,l=>studioFigure.seismic(rowOf(l)),{lut:signed(),signed:true}));
   else{const r=studioResults.all()[+k.split(':')[1]];for(const q of (r?.panels()||[]).filter(p=>!p.pixel).slice(0,6)){const f=studioFigure.result(q),s=q.lo===-q.hi;panels.push(await livePage.panel((r.name+(q.title&&q.title!==r.name?': '+q.title:'')).slice(0,90),1,()=>f,{lut:s?signed():f.color?own(f.color):paletteLUT('viridis'),signed:s}))}}}
  // Wells near the line on view
  const wells=[];if(!all||c.ny===1)for(const w of studioWells.list){if(w.show===false)continue;const end=studioWells.endOf(w),p=Array.from({length:61},(_,i)=>studioWells.spot(w,end*i/60,c)).filter(q=>c.ny===1||Math.abs(q.v-row*c.dy)<=studioWells.reach);if(p.length>1)wells.push({name:w.name,points:p.map(q=>[+q.u.toFixed(1),+q.z.toFixed(1),+(studioWells.twt(w,q)||0).toFixed(1)])})}
  let link='';if($('ipLink').checked)try{link=await studioShare.link()}catch{}if(me!==job)return;
  text=livePage.html({title:$('ipTitle').value.trim()||'Seismic model',author:$('ipAuthor').value.trim(),text:$('ipText').value.trim(),link,site:'https://amham2018.github.io/SeisModel-Studio/',look:$('ipLook').value,swipe:$('ipMode').value==='swipe',panels,rocks,line,wells,second:panels.length>1?Math.max(1,panels.findIndex(p=>p.signed)):0});
  if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(new Blob([text],{type:'text/html'}));$('ipView').src=url;W.say('');$('ipNote').textContent='One file of '+K.fmt(new Blob([text]).size/1e6,2)+' MB. It opens in any browser, also without the internet.'+($('ipLink').checked&&!link?' This model is too large for a link.':'');
 }finally{if(me===job){$('ipMake').disabled=false;$('ipSave').disabled=!text}}
}
W.click('ipMake',build);W.click('ipSave',async()=>{if(!text)await build();download(($('ipTitle').value.trim()||'model').replace(/[^\w-]+/g,'-').slice(0,60).toLowerCase()+'.html',[text],'text/html')});
W.hooks.change=e=>{if(e.target.id.startsWith('ip')||$('ipList').contains(e.target))W.guard(build)()};
W.hooks.open=()=>{if(!$('ipTitle').value||build.of!==D?.c.importGrid?.name)$('ipTitle').value=(D?.c.importGrid?.name||D?.c.structure||'Seismic model').replace(/, changed$/,'');build.of=D?.c.importGrid?.name;text='';$('ipSave').disabled=true;list();W.guard(build)()};W.hooks.close=()=>{job++;$('ipMake').disabled=false;$('ipView').removeAttribute('src')};
return {open:W.open,build,box:W.box,get html(){return text}};
})();

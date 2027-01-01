/* Right click on a section: what can be done at that point, then every function by group. */
const menu=make('div',{id:'proMenu'}),menuFind=make('input',{type:'search',placeholder:'Find a function'}),menuHead=make('strong'),menuList=make('div'),menuSub=make('div',{id:'proMenuSub',hidden:true});
menu.setAttribute('popover','auto');menu.setAttribute('aria-label','Section menu');menuFind.setAttribute('aria-label','Find a function');menuList.setAttribute('role','menu');menuSub.setAttribute('role','menu');
menu.append(menuHead,menuFind,menuList,menuSub);document.body.append(menu);
let menuItems=[],subFor=null;
const run=f=>()=>{menu.hidePopover();f();setTimeout(states)};
function entry([label,ic,f,on]){const b=make('button',{type:'button',innerHTML:icon(ic),onclick:run(f)},make('span',{textContent:label}));b.tabIndex=-1;if(on){b.setAttribute('role','menuitemcheckbox');b.setAttribute('aria-checked',String(!!on()))}else b.setAttribute('role','menuitem');b.addEventListener('pointerenter',()=>{if(b.parentElement===menuList)closeSub()});return b}
function closeSub(){menuSub.hidden=true;menuSub.replaceChildren();subFor?.setAttribute('aria-expanded','false');subFor=null}
function openSub(b,name,focus){
 if(subFor!==b){closeSub();subFor=b;b.setAttribute('aria-expanded','true');menuSub.setAttribute('aria-label',name);menuSub.replaceChildren(...functions[name].map(entry));menuSub.hidden=false;
  const m=menu.getBoundingClientRect(),r=b.getBoundingClientRect(),s=menuSub.getBoundingClientRect();menuSub.style.left=(m.right+s.width<innerWidth-4?m.right-3:Math.max(4,m.left-s.width+3))+'px';menuSub.style.top=Math.max(4,Math.min(innerHeight-s.height-4,r.top-5))+'px'}
 if(focus)menuSub.firstChild.focus();
}
function fillMenu(){
 const q=menuFind.value.trim().toLowerCase();closeSub();
 if(q){const seen=new Set(),all=[...menuItems,...Object.values(functions).flat()].filter(([l])=>l.toLowerCase().includes(q)&&!seen.has(l)&&seen.add(l));menuList.replaceChildren(...(all.length?all.map(entry):[make('p',{textContent:'No function has this name.'})]));return}
 menuList.replaceChildren(...menuItems.map(entry),...(menuItems.length?[make('hr')]:[]),...Object.keys(functions).map(name=>{const b=make('button',{type:'button',className:'more'},make('span',{textContent:name}));b.tabIndex=-1;b.setAttribute('role','menuitem');b.setAttribute('aria-haspopup','menu');b.setAttribute('aria-expanded','false');b.addEventListener('pointerenter',()=>openSub(b,name));b.onclick=()=>openSub(b,name,true);b.dataset.group=name;return b}));
}
menuFind.oninput=fillMenu;
menu.addEventListener('keydown',e=>{
 e.stopPropagation();const list=menuSub.contains(e.target)?menuSub:menuList,all=[...list.querySelectorAll('button')],i=all.indexOf(e.target),go=b=>{e.preventDefault();b?.focus()};
 if(e.key==='ArrowDown')go(all[(i+1)%all.length]);else if(e.key==='ArrowUp')go(all[(i-1+all.length)%all.length]);
 else if(e.key==='ArrowRight'&&e.target.dataset?.group){e.preventDefault();openSub(e.target,e.target.dataset.group,true)}
 else if(e.key==='ArrowLeft'&&list===menuSub){const b=subFor;closeSub();go(b)}
 else if(e.key==='Enter'&&e.target===menuFind)go(all[0]),all[0]?.click();
});
menu.addEventListener('toggle',e=>{if(e.newState==='closed'){closeSub();menuItems=[]}});
menu.addEventListener('contextmenu',e=>e.preventDefault());
// The strip above a main section, or the same settings above its preview in a window.
function viewSettings(cv){
 // The earth block takes its colours from the sections.
 if(cv.id==='dsCanvas'){showBlock('sections');cv=blockAt.show==='seismic'?seismic:earth}
 if(cv.matches('.pro-preview-plot'))return studioDisplays.settings(cv);
 const n=strips[cv===earth?1:0];if(paired())foldDisplay(true);else{n.open=true;states()}n.scrollIntoView({block:'nearest'});n.querySelector('summary').focus({preventScroll:true});
}
// at: position on the section, {x, y} in bins, z in m on a depth section or the model, s the sample on the seismic.
function openMenu(e,at){
 e.preventDefault();const c=D?.c;menuItems=[['View settings','display',()=>viewSettings(e.target)]];if(e.target===seismic)menuItems.push(['Send this section to…','toimage',()=>studioSend.shown()]);menuHead.textContent='Section';
 if(at&&c){
  const {x,y,z,j,cross}=at,m=Math.round(x*c.dx),unit=c.domain==='Depth'?'m':'ms',pos=j===undefined?null:j*verticalStep(c);
  menuHead.textContent=(cross?'Inline '+(c.il+y*c.step):'Crossline '+(c.xl+x*c.step))+', '+(pos===null?Math.round(z)+' m':studioShort(pos)+' '+unit);
  const spot={x,y,z:depthAt(at)},f=factsAt(spot);menuItems.push(['What is here: '+f.name,'inspired',()=>showPoint(spot,e)]);if(spot.z!==null&&Number.isFinite(spot.z))menuItems.push(['Put rock here…','body',()=>studioAssistant.write('Add a gas sand 60 m thick at '+(x*c.dx/1000).toFixed(2)+' km, '+Math.round(spot.z)+' m deep')]);if(spot.z!==null&&Number.isFinite(spot.z))menuItems.push(['Explain this point','help',()=>studioAssistant.point(x*c.dx,spot.z,y)],['Can a sand be seen here?','inspired',()=>{studioAssistant.show(true);studioAssistant.ask('Can I see a 20 m gas sand at '+(x*c.dx/1000).toFixed(2)+' km, '+Math.round(spot.z)+' m deep?')}],['Plan a well to this point','well',()=>studioWellPlan.to(x*c.dx,spot.z)],['Study this bed','inspired',()=>studioStudy.to(x*c.dx,spot.z)],['Survey for this point','designer',()=>studioTarget.to(x*c.dx,spot.z)]);menuItems.push(...pointActions(spot,f));
  menuItems.push(['Trace QC here','trace',()=>{by('traceQC').click();if(!by('qcData').hidden){by('qcIL').value=c.il+y*c.step;by('qcXL').value=c.xl+x*c.step;by('qcLocate').requestSubmit()}}]);
  if(!cross)menuItems.push(['Place well here','well',()=>{wellAt=x/Math.max(1,c.nx-1);hover=null;if(!root.classList.contains('pro-log'))logging(true);queueLog()}]);
  if(j!==undefined)menuItems.push(['Spectrum around here','spectrum',()=>{const w=studioSpectrum.windows,q=w.extent(),i=cross?y:x,half=Math.max(4,Math.round(q.w*.08)),span=Math.max(16,Math.round(q.h*.08))*q.step;w.start();if(w.add({from:pos-span,to:pos+span,first:i-half,last:i+half})<0)by('spNote').textContent='Four windows at most. Remove one first.';choose('select')}]);
  if(!c.importGrid){
   const set=(id,v)=>{by(id).value=Math.round(v)};
   menuItems.push(['Add fault here…','fault',()=>{set('labFaultX',m);set('labFaultY',y*c.dy);part(3,'labFaultList','Faults and texture')()}]);
   if(z!==null)menuItems.push(['Add body here…','body',()=>{set('rdX',m);set('rdY',y*c.dy);set('rdZ',z);part(3,'rdBody','Bodies')()}]);
  }
  if(at.zoomIn)menuItems.push(['Zoom in here','zoomin',at.zoomIn]);
 }
 menuFind.value='';fillMenu();menu.hidePopover();const box=e.target.getBoundingClientRect(),x=(e.clientX||box.left+box.width/2)-2,y=(e.clientY||box.top+box.height/2)-2;
 // The pointer is inside the menu, so letting go of the button does not close it.
 menu.showPopover();const r=menu.getBoundingClientRect();studioWindows.place(menu,{left:Math.max(4,Math.min(innerWidth-r.width-4,x))+'px',top:Math.max(4,Math.min(innerHeight-r.height-4,y))+'px'});(menuList.querySelector('button')||menuFind).focus({preventScroll:true});
}
const zoomTo=(z,u,v,redrawPlot)=>()=>{const x=z.x+u/z.zx,y=z.y+v/z.zy;z.zx=Math.min(20,z.zx*3);z.zy=Math.min(20,z.zy*3);z.x=Math.max(0,Math.min(1-1/z.zx,x-.5/z.zx));z.y=Math.max(0,Math.min(1-1/z.zy,y-.5/z.zy));redrawPlot()};
function pointAt(cv,e){
 const {w,h}=studioPlotSizes.get(cv)||{};if(!D||!w)return null;const c=D.c,p=studioPlotPointer(cv,e),right=cv===earth?STUDIO_MODEL_RIGHT:20,u=(p.x-STUDIO_PLOT_LEFT)/(w-STUDIO_PLOT_LEFT-right),v=(p.y-STUDIO_PLOT_TOP)/(h-STUDIO_PLOT_TOP-STUDIO_PLOT_BOTTOM);
 if(u<0||u>1||v<0||v>1)return null;
 if(cv===earth){const f=vpZoom.x+u/vpZoom.zx;return {x:clamp(f*(c.nx-1),c.nx-1),y:clamp(num('iy'),c.ny-1),z:(vpZoom.y+v/vpZoom.zy)*c.maxDepth,cross:false,zoomIn:zoomTo(vpZoom,u,v,()=>model())}}
 const mode=val('display');if(mode==='Time slice'||!by('reliefOrbit').hidden)return null;const cross=mode==='Crossline section',n=cross?c.ny:c.nx,i=clamp(Math.floor((zoom.x+u/zoom.zx)*n),n-1),j=clamp(Math.floor((zoom.y+v/zoom.zy)*c.ns),c.ns-1);
 return {x:cross?clamp(num('ix'),c.nx-1):i,y:cross?i:clamp(num('iy'),c.ny-1),j,z:c.domain==='Depth'?j*c.dz:null,cross,zoomIn:zoomTo(zoom,u,v,()=>draw())};
}
for(const cv of [seismic,earth])cv.addEventListener('contextmenu',e=>openMenu(e,pointAt(cv,e)));
by('reliefOrbit').addEventListener('contextmenu',e=>openMenu(e,null));
window.studioMenu={functions,run:name=>{const a=Object.values(functions).flat().find(a=>a[0]===name);if(!a)throw Error('Unknown command '+name);return a[2]()},open:openMenu,close:()=>menu.matches(':popover-open')&&menu.hidePopover()};

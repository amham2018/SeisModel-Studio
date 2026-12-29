/* The model in space, beside the sections or alone. It follows the sections, the sliders and the well, and moves them. */
const spaceKey='seismodel.space.v1',spaceBox=make('section',{className:'scene-section'}),spaceTitle=make('strong',{textContent:'3D model'});spaceBox.setAttribute('aria-label','3D model');
let spaceAuto={first:true,wide:true};try{Object.assign(spaceAuto,JSON.parse(localStorage.getItem(spaceKey))||{})}catch{}
const keepSpace=()=>{try{localStorage.setItem(spaceKey,JSON.stringify(spaceAuto))}catch{}};
function inSpace(){return root.dataset.layout==='trio'||root.dataset.layout==='space'}
const tell=(id,v)=>{const n=by(id);if(Number(n.value)===v)return;n.value=v;for(const t of ['input','change'])n.dispatchEvent(new Event(t,{bubbles:true}))};
const placeWell=f=>{if(D)window.studioFrame.place(f.x/Math.max(1,D.c.nx-1))};
const space=studioEarthScene.create({name:'main',title:'3D model',live:true,
 move:(a,i,v)=>tell(['ix','iy','slice'][a],a===2?v:i),pick:placeWell,centre:placeWell,
 extras:()=>{if(!D)return {};const c=D.c,f=root.classList.contains('pro-log')?wellX():null,r=resultOn&&resultOf(resultOn);let marks=null;try{marks=r&&!r.kept&&r.state()==='current'?r.marks?.():null}catch{}return {well:f===null?null:[f*c.dx,clamp(num('iy')||0,c.ny-1)*c.dy],marks}}});
const spaceFull=make('button',{type:'button',className:'space-full',title:'The 3D view alone, or beside the sections',innerHTML:icon('enlarge'),onclick:()=>layoutSpace(root.dataset.layout==='space'?'trio':'space')});spaceFull.setAttribute('aria-label','3D view alone');
spaceBox.append(make('div',{className:'pro-head'},spaceTitle,spaceFull),space.host);one('#workspace>article').append(spaceBox);
function layoutSpace(key='trio'){if(root.dataset.focus)by('bFocus').click();if(designOn==='block'&&blockView==='block')showBlock('sections');shell.layout(key);syncSpace()}
let spaceLine='';
function syncSpace(){
 if(!inSpace()||!space.canvas.clientWidth)return;
 if(D){
  const c=D.c,line=[c.nx,c.ny,c.dx,c.dy].join(),x=num('ix'),y=num('iy'),step=verticalStep(c);let pos=[x,y,(num('slice')||0)/step];
  // A new survey opens in its middle, where the sections cut the model.
  if(c.ny<2)pos[0]=line===spaceLine?null:c.nx>>1;if(line!==spaceLine){spaceLine=line;if(c.ny>1&&(y<=0||x<=0||x>=c.nx-1)){pos=[c.nx>>1,c.ny>>1,(num('slice')||0)/step];tell('ix',pos[0]);tell('iy',pos[1])}}
  space.show({c,arr:D.arr?.length>=c.nx*c.ny*c.ns?D.arr:null,peak:Math.abs(D.peak)||0,pos});space.place(pos);spaceTitle.textContent=c.ny>1?'3D model':'3D model, 2D line drawn as a strip';
 }else space.show(null);
}
document.addEventListener('studio-draw',()=>{if(!inSpace())return;syncSpace();space.refresh()});
document.addEventListener('studio-wells',()=>{if(inSpace())space.wells()});
new MutationObserver(()=>requestAnimationFrame(syncSpace)).observe(root,{attributes:true,attributeFilter:['data-layout','data-focus','data-design','data-block-view']});new ResizeObserver(()=>syncSpace()).observe(space.host);
// The first visit opens with the 3D view, and so does the first 3D survey. A layout that is chosen by hand stays.
document.addEventListener('seismodel-generated',()=>{
 if(!D||shell.narrow())return syncSpace();const wide=D.c.ny>1;
 if(!inSpace()&&(spaceAuto.first||wide&&spaceAuto.wide)&&studioScene.gpu()&&['split','stack'].includes(root.dataset.layout)&&!resultOn&&designOn==='original')layoutSpace('trio');
 if(spaceAuto.first){spaceAuto.first=false;keepSpace()}syncSpace();
});
function flatLayout(){if(D?.c.ny>1&&spaceAuto.wide){spaceAuto.wide=false;keepSpace()}}
{const v=window.studioViews,old=v?.fit;if(old)v.fit=()=>{old();if(inSpace())space.fit()}}
window.studioSpace={open:layoutSpace,get on(){return inSpace()},view:space};

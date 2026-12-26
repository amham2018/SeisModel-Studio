// Move the Properties, Earth model and Seismic panels. Included in the shell closure.
// Order is stored as the Properties position and the plot order, so saved layouts keep working.
const movable={
 properties:{el:inspector,head:one('.desktop-controls-label'),name:'Properties'},
 earth:{el:one('#workspace article>.model-section'),head:one('.model-section>h2'),name:'Earth model'},
 seismic:{el:one('#workspace article>.seismic-section'),head:one('.seismic-section>h2'),name:'Seismic section'},
};
function panelOrder(){
 const plots=preferences.plotOrder==='earth'?['earth','seismic']:['seismic','earth'];
 plots.splice(preferences.side==='left'?0:preferences.side==='middle'?1:2,0,'properties');
 return plots;
}
function setPanelOrder(order){
 preferences.side=['left','middle','right'][order.indexOf('properties')];
 preferences.plotOrder=order.indexOf('earth')<order.indexOf('seismic')?'earth':'seismic';
 placementSettings();persist();resize();
 say('Order: '+order.map(k=>movable[k].name).join(', '));
}
const orderStatus=node('span','wsOrderStatus',document.body);orderStatus.setAttribute('role','status');
const say=text=>{orderStatus.textContent=text};
const dropLine=node('div','wsDropLine',document.body);dropLine.hidden=true;
const stacked=()=>root.dataset.layout==='stack';
const visiblePanels=()=>panelOrder().filter(k=>movable[k].el.checkVisibility());
// Stacked plots move up and down. Properties always moves between columns.
const vertical=key=>stacked()&&key!=='properties';
function shift(key,step){
 const order=panelOrder(),shown=visiblePanels().filter(k=>!stacked()||(key==='properties')===(k==='properties')||key==='properties');
 if(key==='properties'&&stacked()){setPanelOrder(step<0?[key,...order.filter(k=>k!==key)]:[...order.filter(k=>k!==key),key]);return}
 const target=shown[shown.indexOf(key)+step];if(!target)return;
 order.splice(order.indexOf(key),1);order.splice(order.indexOf(target)+(step>0?1:0),0,key);setPanelOrder(order);
}
// Find the panel edge nearest the pointer.
function dropPlace(key,e){
 const down=vertical(key),whole=main.getBoundingClientRect();
 if(key==='properties'&&stacked()){
  const after=e.clientX>whole.left+whole.width/2;
  return {order:after?['seismic','earth',key]:[key,'seismic','earth'],line:[after?whole.right-3:whole.left,whole.top,3,whole.height],plots:true};
 }
 let best=null;
 for(const k of visiblePanels()){
  if(k===key||down&&k==='properties')continue;
  const r=movable[k].el.getBoundingClientRect();
  for(const after of [false,true]){
   const edge=down?(after?r.bottom:r.top):(after?r.right:r.left),d=Math.abs((down?e.clientY:e.clientX)-edge);
   if(!best||d<best.d)best={d,k,after,line:down?[r.left,edge-2,r.width,3]:[edge-2,r.top,3,r.height]};
  }
 }
 if(!best)return null;
 const order=panelOrder().filter(k=>k!==key);order.splice(order.indexOf(best.k)+(best.after?1:0),0,key);
 return {order,line:best.line};
}
for(const [key,{el,head,name}] of Object.entries(movable)){
 const handle=node('button',null,null,'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01"/></svg>');
 handle.type='button';handle.className='ws-move';handle.dataset.panel=key;
 handle.title='Move '+name+'. Drag, or use the arrow keys';handle.setAttribute('aria-label',handle.title);
 head.prepend(handle);head.classList.add('ws-movable');
 handle.onkeydown=e=>{
  const step={ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1}[e.key];if(!step||narrow.matches)return;
  e.preventDefault();shift(key,step);handle.focus();
 };
 handle.grab=e=>{
  if(e.button!==0||narrow.matches||root.dataset.focus||e.target.closest('button,input,select,a,summary')&&!handle.contains(e.target))return;
  if(e.pointerType==='touch'&&!handle.contains(e.target))return;
  const from=[e.clientX,e.clientY];let place=null,active=false;
  const move=m=>{
   if(!active){if(Math.hypot(m.clientX-from[0],m.clientY-from[1])<6)return;active=true;el.classList.add('ws-moving');root.classList.add('ws-dragging')}
   place=dropPlace(key,m);dropLine.hidden=!place;
   if(place)['left','top','width','height'].forEach((p,i)=>{dropLine.style[p]=place.line[i]+'px'});
  };
  const finish=apply=>{
   removeEventListener('pointermove',move);removeEventListener('pointerup',up);removeEventListener('pointercancel',cancel);removeEventListener('keydown',escape,true);
   el.classList.remove('ws-moving');root.classList.remove('ws-dragging');dropLine.hidden=true;
   if(!apply||!active||!place)return;
   const now=panelOrder();
   // Stacked view only moves Properties sideways, so keep the plot order.
   const next=place.plots?place.order[0]===key?[key,...now.filter(k=>k!==key)]:[...now.filter(k=>k!==key),key]:place.order;
   if(next.join()!==now.join())setPanelOrder(next);
  };
  const up=()=>finish(true),cancel=()=>finish(false),escape=k=>{if(k.key==='Escape'){k.preventDefault();k.stopPropagation();finish(false)}};
  addEventListener('pointermove',move);addEventListener('pointerup',up);addEventListener('pointercancel',cancel);addEventListener('keydown',escape,true);
 };
 head.addEventListener('pointerdown',handle.grab);
}
